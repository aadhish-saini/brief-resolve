import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import {
  applyReceiptPatch,
  createClientMessageId,
  getMessageStatus,
  mergeChatMessages,
  normalizeChatMessage,
} from '../src/lib/chat/messages.ts';

test('createClientMessageId returns unique non-empty strings', () => {
  const a = createClientMessageId();
  const b = createClientMessageId();
  assert.ok(a.length > 8);
  assert.notEqual(a, b);
});

test('getMessageStatus computes exact WhatsApp-like states', () => {
  assert.equal(getMessageStatus({ localStatus: 'sending' }), 'sending');
  assert.equal(getMessageStatus({ localStatus: 'failed' }), 'failed');
  assert.equal(getMessageStatus({ deliveredAt: null, readAt: null }), 'sent');
  assert.equal(
    getMessageStatus({ deliveredAt: '2026-12-25T10:00:00Z', readAt: null }),
    'delivered'
  );
  assert.equal(
    getMessageStatus({ deliveredAt: '2026-12-25T10:00:00Z', readAt: '2026-12-25T10:01:00Z' }),
    'read'
  );
  // readAt implies read even if deliveredAt is missing on legacy rows
  assert.equal(
    getMessageStatus({ deliveredAt: null, readAt: '2026-12-25T10:01:00Z' }),
    'read'
  );
});

test('normalizeChatMessage maps snake_case DB rows and preserves legacy deliveredAt inference', () => {
  const msg = normalizeChatMessage(
    {
      id: 'srv-1',
      conversation_id: 'conv-1',
      sender_id: 'user-a',
      client_msg_id: 'cli-1',
      body: 'Hello!',
      read_at: '2026-12-25T10:05:00Z',
      created_at: '2026-12-25T10:00:00Z',
    },
    'user-a'
  );

  assert.equal(msg.isMine, true);
  assert.equal(msg.clientMessageId, 'cli-1');
  assert.equal(msg.sentAt, '2026-12-25T10:00:00Z');
  assert.equal(msg.deliveredAt, '2026-12-25T10:05:00Z');
  assert.equal(msg.readAt, '2026-12-25T10:05:00Z');
  assert.equal(getMessageStatus(msg), 'read');
});

test('mergeChatMessages reconciles optimistic message with Realtime arrival before POST response (no duplicates)', () => {
  const optimistic = {
    id: 'tmp-cli-123',
    conversationId: 'conv-1',
    clientMessageId: 'cli-123',
    senderId: 'user-a',
    isMine: true,
    text: 'Instant message',
    sentAt: null,
    deliveredAt: null,
    readAt: null,
    createdAt: '2026-12-25T10:00:00.100Z',
    localStatus: 'sending',
  };

  const realtimeArrival = normalizeChatMessage(
    {
      id: 'db-uuid-999',
      conversation_id: 'conv-1',
      client_msg_id: 'cli-123',
      sender_id: 'user-a',
      body: 'Instant message',
      sent_at: '2026-12-25T10:00:00.250Z',
      delivered_at: null,
      read_at: null,
      created_at: '2026-12-25T10:00:00.250Z',
    },
    'user-a'
  );

  // Realtime arrives first
  const afterRealtime = mergeChatMessages([optimistic], [realtimeArrival]);
  assert.equal(afterRealtime.length, 1);
  assert.equal(afterRealtime[0].id, 'db-uuid-999');
  assert.equal(afterRealtime[0].localStatus, undefined);
  assert.equal(getMessageStatus(afterRealtime[0]), 'sent');

  // HTTP POST response arrives afterwards with the exact same row
  const afterPost = mergeChatMessages(afterRealtime, [realtimeArrival]);
  assert.equal(afterPost.length, 1);
  assert.equal(afterPost[0].id, 'db-uuid-999');
});

test('mergeChatMessages never downgrades delivered or read receipts when stale snapshots arrive', () => {
  const readMsg = {
    id: 'm1',
    senderId: 'user-a',
    isMine: true,
    text: 'Hey',
    sentAt: '2026-12-25T10:00:00Z',
    deliveredAt: '2026-12-25T10:00:02Z',
    readAt: '2026-12-25T10:00:05Z',
    createdAt: '2026-12-25T10:00:00Z',
  };

  const staleMsg = {
    id: 'm1',
    senderId: 'user-a',
    isMine: true,
    text: 'Hey',
    sentAt: '2026-12-25T10:00:00Z',
    deliveredAt: null,
    readAt: null,
    createdAt: '2026-12-25T10:00:00Z',
  };

  const merged = mergeChatMessages([readMsg], [staleMsg]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].deliveredAt, '2026-12-25T10:00:02Z');
  assert.equal(merged[0].readAt, '2026-12-25T10:00:05Z');
  assert.equal(getMessageStatus(merged[0]), 'read');
});

test('mergeChatMessages converts failed message back to persisted on retry success', () => {
  const failed = {
    id: 'tmp-retry-1',
    clientMessageId: 'retry-1',
    senderId: 'user-a',
    isMine: true,
    text: 'Try again',
    createdAt: '2026-12-25T10:00:00Z',
    localStatus: 'failed',
    errorMessage: 'Network error',
  };

  const succeeded = normalizeChatMessage(
    {
      id: 'srv-retry-1',
      client_msg_id: 'retry-1',
      sender_id: 'user-a',
      body: 'Try again',
      sent_at: '2026-12-25T10:00:10Z',
      created_at: '2026-12-25T10:00:10Z',
    },
    'user-a'
  );

  const merged = mergeChatMessages([failed], [succeeded]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'srv-retry-1');
  assert.equal(merged[0].localStatus, undefined);
  assert.equal(merged[0].errorMessage, undefined);
  assert.equal(getMessageStatus(merged[0]), 'sent');
});

test('applyReceiptPatch advances only target messages monotonically and preserves reference when unchanged', () => {
  const list = [
    {
      id: 'm1',
      senderId: 'u1',
      isMine: true,
      text: 'One',
      createdAt: '2026-12-25T10:00:00Z',
      deliveredAt: '2026-12-25T10:00:01Z',
      readAt: null,
    },
    {
      id: 'm2',
      senderId: 'u1',
      isMine: true,
      text: 'Two',
      createdAt: '2026-12-25T10:00:02Z',
      deliveredAt: null,
      readAt: null,
    },
  ];

  // Marking m1 read keeps original deliveredAt and advances readAt
  const afterRead = applyReceiptPatch(list, ['m1'], {
    deliveredAt: '2026-12-25T10:00:09Z',
    readAt: '2026-12-25T10:00:09Z',
  });
  assert.equal(afterRead[0].deliveredAt, '2026-12-25T10:00:01Z');
  assert.equal(afterRead[0].readAt, '2026-12-25T10:00:09Z');
  assert.equal(afterRead[1].deliveredAt, null);
  assert.equal(afterRead[1].readAt, null);

  // Applying same/earlier patch again is a strict no-op (returns same array ref)
  const noOp = applyReceiptPatch(afterRead, ['m1'], {
    deliveredAt: '2026-12-25T10:00:50Z',
    readAt: '2026-12-25T10:00:50Z',
  });
  assert.equal(noOp, afterRead);
});

test('mergeChatMessages maintains chronological order across paginated older loads and newer realtime messages', () => {
  const current = [
    { id: 'm3', senderId: 'u1', isMine: true, text: 'Three', createdAt: '2026-12-25T10:03:00Z' },
    { id: 'm4', senderId: 'u2', isMine: false, text: 'Four', createdAt: '2026-12-25T10:04:00Z' },
  ];
  const olderPage = [
    { id: 'm1', senderId: 'u2', isMine: false, text: 'One', createdAt: '2026-12-25T10:01:00Z' },
    { id: 'm2', senderId: 'u1', isMine: true, text: 'Two', createdAt: '2026-12-25T10:02:00Z' },
  ];
  const merged = mergeChatMessages(current, olderPage);
  assert.deepEqual(
    merged.map((m) => m.id),
    ['m1', 'm2', 'm3', 'm4']
  );
});

test('messageReceiptSchema strictly validates delivered/read actions and UUID batches', () => {
  const messageReceiptSchema = z
    .object({
      action: z.enum(['delivered', 'read']).optional().default('read'),
      messageIds: z.array(z.string().uuid()).max(200).optional(),
    })
    .strict();

  assert.equal(messageReceiptSchema.safeParse({ action: 'delivered' }).success, true);
  assert.equal(
    messageReceiptSchema.safeParse({
      action: 'read',
      messageIds: ['550e8400-e29b-41d4-a716-446655440000'],
    }).success,
    true
  );
  assert.equal(messageReceiptSchema.safeParse({ action: 'tamper' }).success, false);
  assert.equal(
    messageReceiptSchema.safeParse({ action: 'read', senderId: 'spoof' }).success,
    false
  );
  assert.equal(
    messageReceiptSchema.safeParse({ action: 'read', messageIds: ['not-a-uuid'] }).success,
    false
  );
});
