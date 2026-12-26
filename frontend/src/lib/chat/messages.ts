export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

export interface ChatMessageRecord {
  id: string;
  conversationId?: string;
  clientMessageId?: string | null;
  senderId: string | null;
  isMine: boolean;
  text: string;
  messageType?: string;
  attachmentName?: string;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  createdAt: string;
  localStatus?: 'sending' | 'failed';
  errorMessage?: string;
}

export interface RawMessageRow {
  id: string;
  conversation_id?: string | null;
  conversationId?: string | null;
  client_msg_id?: string | null;
  clientMessageId?: string | null;
  sender_id?: string | null;
  senderId?: string | null;
  isMine?: boolean;
  body?: string | null;
  text?: string | null;
  message_type?: string | null;
  messageType?: string | null;
  attachment_name?: string | null;
  attachmentName?: string | null;
  attachment_mime?: string | null;
  attachmentMime?: string | null;
  attachment_size?: number | null;
  attachmentSize?: number | null;
  sent_at?: string | null;
  sentAt?: string | null;
  delivered_at?: string | null;
  deliveredAt?: string | null;
  read_at?: string | null;
  readAt?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
}

export function createClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getMessageStatus(
  msg: Pick<ChatMessageRecord, 'localStatus' | 'readAt' | 'deliveredAt'>
): MessageDeliveryStatus {
  if (msg.localStatus === 'failed') return 'failed';
  if (msg.localStatus === 'sending') return 'sending';
  if (msg.readAt) return 'read';
  if (msg.deliveredAt) return 'delivered';
  return 'sent';
}

export function normalizeChatMessage(
  row: RawMessageRow,
  currentUserId: string | null
): ChatMessageRecord {
  const senderId = row.sender_id ?? row.senderId ?? null;
  const createdAt = row.created_at ?? row.createdAt ?? new Date().toISOString();
  const sentAt = row.sent_at ?? row.sentAt ?? createdAt;
  const readAt = row.read_at ?? row.readAt ?? null;
  const deliveredAt = row.delivered_at ?? row.deliveredAt ?? readAt ?? null;

  return {
    id: row.id,
    conversationId: row.conversation_id ?? row.conversationId ?? undefined,
    clientMessageId: row.client_msg_id ?? row.clientMessageId ?? null,
    senderId,
    isMine:
      typeof row.isMine === 'boolean'
        ? row.isMine
        : Boolean(currentUserId && senderId === currentUserId),
    text: row.body ?? row.text ?? '',
    messageType: row.message_type ?? row.messageType ?? 'text',
    attachmentName: row.attachment_name ?? row.attachmentName ?? undefined,
    attachmentMime: row.attachment_mime ?? row.attachmentMime ?? null,
    attachmentSize: row.attachment_size ?? row.attachmentSize ?? null,
    sentAt,
    deliveredAt,
    readAt,
    createdAt,
  };
}

function compareMessages(a: ChatMessageRecord, b: ChatMessageRecord): number {
  const ta = Date.parse(a.createdAt) || 0;
  const tb = Date.parse(b.createdAt) || 0;
  if (ta !== tb) return ta - tb;
  // Keep optimistic unsent messages at the bottom if timestamps tie
  if (a.localStatus && !b.localStatus) return 1;
  if (!a.localStatus && b.localStatus) return -1;
  return a.id.localeCompare(b.id);
}

/**
 * Merges incoming persisted or realtime messages into an existing thread list:
 * - Deduplicates by both server `id` and `clientMessageId`.
 * - Replaces optimistic temporary messages cleanly when confirmed.
 * - Never downgrades `deliveredAt` or `readAt` timestamps.
 * - Keeps chronological ordering deterministic.
 */
export function mergeChatMessages(
  existing: ChatMessageRecord[],
  incoming: ChatMessageRecord[]
): ChatMessageRecord[] {
  if (incoming.length === 0) return existing;

  const next = [...existing];

  for (const inc of incoming) {
    const matchIdx = next.findIndex(
      (item) =>
        item.id === inc.id ||
        (Boolean(inc.clientMessageId) &&
          item.clientMessageId === inc.clientMessageId)
    );

    if (matchIdx === -1) {
      next.push(inc);
      continue;
    }

    const prev = next[matchIdx];
    const readAt = prev.readAt ?? inc.readAt ?? null;
    const deliveredAt = prev.deliveredAt ?? inc.deliveredAt ?? readAt ?? null;
    const isPersisted = !inc.localStatus;

    next[matchIdx] = {
      ...prev,
      ...inc,
      // Once persisted, never revert to sending/failed
      id: isPersisted ? inc.id : prev.id,
      clientMessageId: inc.clientMessageId ?? prev.clientMessageId ?? null,
      sentAt: inc.sentAt ?? prev.sentAt ?? inc.createdAt,
      deliveredAt,
      readAt,
      localStatus: isPersisted ? undefined : inc.localStatus,
      errorMessage: isPersisted ? undefined : inc.errorMessage,
    };
  }

  return next.sort(compareMessages);
}

/**
 * Monotonically advances receipt timestamps for a set of message IDs.
 */
export function applyReceiptPatch(
  existing: ChatMessageRecord[],
  messageIds: string[],
  patch: { deliveredAt?: string | null; readAt?: string | null }
): ChatMessageRecord[] {
  if (messageIds.length === 0) return existing;
  const idSet = new Set(messageIds);
  let changed = false;

  const next = existing.map((msg) => {
    if (!idSet.has(msg.id)) return msg;
    const nextRead = msg.readAt ?? patch.readAt ?? null;
    const nextDelivered = msg.deliveredAt ?? patch.deliveredAt ?? nextRead ?? null;
    if (nextRead === msg.readAt && nextDelivered === msg.deliveredAt) {
      return msg;
    }
    changed = true;
    return {
      ...msg,
      deliveredAt: nextDelivered,
      readAt: nextRead,
    };
  });

  return changed ? next : existing;
}

export function isMissingColumnError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === '42703' || err.code === 'PGRST204';
}

export function isMissingRpcError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === 'PGRST202' || err.code === '42883';
}

export function formatChatTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatChatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
