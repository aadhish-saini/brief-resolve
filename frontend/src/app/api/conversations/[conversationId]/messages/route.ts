import { after, NextResponse, type NextRequest } from 'next/server';
import { createServerNotification, requireApiAuth } from '@/lib/supabase/api-auth';
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from '@/lib/supabase/admin';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import {
  formatZodErrors,
  messageCreateSchema,
  messageReceiptSchema,
  uuidSchema,
} from '@/lib/validation/api-schemas';
import {
  isMissingColumnError,
  normalizeChatMessage,
  type RawMessageRow,
} from '@/lib/chat/messages';

const MESSAGE_SELECT_V2 =
  'id, conversation_id, sender_id, body, message_type, attachment_id, attachment_name, attachment_mime, attachment_size, client_msg_id, sent_at, delivered_at, read_at, created_at';
const MESSAGE_SELECT_LEGACY =
  'id, conversation_id, sender_id, body, message_type, attachment_id, attachment_name, attachment_mime, attachment_size, read_at, created_at';

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

/**
 * GET /api/conversations/[conversationId]/messages
 *   - Supports cursor pagination: `?limit=50&before=<ISO>` (older messages)
 *   - Supports incremental sync: `?after=<ISO>` (catch-up after reconnect)
 *   - Enforces participant access via both conversation lookup (in parallel) and RLS.
 *
 * POST /api/conversations/[conversationId]/messages
 *   - Persists immediately (RLS enforces sender_id = auth.uid() & participant membership).
 *   - Supports idempotent `clientMessageId` so retries never duplicate messages.
 *   - Dispatches notification asynchronously via Next.js `after()` so response returns fast.
 *
 * PATCH /api/conversations/[conversationId]/messages
 *   - Batches recipient-only `delivered` or `read` receipt acknowledgements.
 *   - Never allows senders to acknowledge their own messages (enforced in query + RLS + trigger).
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError(400, 'BAD_REQUEST', 'Invalid conversation ID.');
  }

  const sp = request.nextUrl.searchParams;
  const rawLimit = parseInt(sp.get('limit') || String(DEFAULT_PAGE_SIZE), 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(MAX_PAGE_SIZE, Math.max(1, rawLimit))
    : DEFAULT_PAGE_SIZE;
  const before = sp.get('before');
  const afterCursor = sp.get('after');

  const fetchMessages = async (selectCols: string) => {
    let query = auth.supabase
      .from('messages')
      .select(selectCols)
      .eq('conversation_id', conversationId);

    if (afterCursor) {
      query = query
        .gte('created_at', afterCursor)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(MAX_PAGE_SIZE);
    } else {
      if (before) {
        query = query.lt('created_at', before);
      }
      query = query
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(limit + 1);
    }

    return query;
  };

  // Run participant verification and RLS-protected message query in parallel (1 round-trip)
  const [convRes, msgRes] = await Promise.all([
    auth.supabase
      .from('conversations')
      .select('id, client_id, developer_id')
      .eq('id', conversationId)
      .maybeSingle(),
    fetchMessages(MESSAGE_SELECT_V2),
  ]);

  if (convRes.error) {
    return NextResponse.json({ ok: false, error: convRes.error.message }, { status: 500 });
  }

  const conv = convRes.data;
  if (!conv || (conv.client_id !== auth.user.id && conv.developer_id !== auth.user.id)) {
    return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
  }

  let rows: RawMessageRow[] = [];
  let receiptsSupported = true;

  if (msgRes.error && isMissingColumnError(msgRes.error)) {
    receiptsSupported = false;
    const legacyRes = await fetchMessages(MESSAGE_SELECT_LEGACY);
    if (legacyRes.error) {
      return NextResponse.json({ ok: false, error: legacyRes.error.message }, { status: 500 });
    }
    rows = (legacyRes.data ?? []) as unknown as RawMessageRow[];
  } else if (msgRes.error) {
    return NextResponse.json({ ok: false, error: msgRes.error.message }, { status: 500 });
  } else {
    rows = (msgRes.data ?? []) as unknown as RawMessageRow[];
  }

  let hasMore = false;
  if (!afterCursor) {
    if (rows.length > limit) {
      hasMore = true;
      rows = rows.slice(0, limit);
    }
    rows.reverse(); // chronological ascending order for rendering
  }

  const messages = rows.map((m) => normalizeChatMessage(m, auth.user.id));
  const oldestCursor = messages.length > 0 ? messages[0].createdAt : null;

  return NextResponse.json(
    {
      ok: true,
      receiptsSupported,
      hasMore,
      oldestCursor,
      messages,
    },
    { status: 200 }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.messaging, auth.user.id);
  if (limited) return limited;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError(400, 'BAD_REQUEST', 'Invalid conversation ID.');
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid request body.');
  }

  const parsed = messageCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(422, 'VALIDATION_ERROR', 'Invalid message payload.', {
      details: formatZodErrors(parsed.error),
    });
  }

  const text = parsed.data.text;
  const clientMessageId = parsed.data.clientMessageId ?? null;
  const attachmentId = parsed.data.attachmentId ?? null;
  const attachmentName = parsed.data.attachmentName ?? null;
  const bodyText = text || `Shared file: ${attachmentName}`;

  const basePayload = {
    conversation_id: conversationId,
    sender_id: auth.user.id,
    body: bodyText,
    message_type: attachmentId || attachmentName ? 'file' : 'text',
    attachment_id: attachmentId,
    attachment_name: attachmentName,
    attachment_mime:
      typeof parsed.data.attachmentMime === 'string' ? parsed.data.attachmentMime : null,
    attachment_size:
      typeof parsed.data.attachmentSize === 'number' ? parsed.data.attachmentSize : null,
  };

  let receiptsSupported = true;
  let savedRow: RawMessageRow | null = null;
  let deduplicated = false;

  // Insert directly — RLS strictly enforces sender_id = auth.uid() AND can_access_conversation()
  const v2Payload = clientMessageId
    ? { ...basePayload, client_msg_id: clientMessageId }
    : basePayload;

  let insertRes = await auth.supabase
    .from('messages')
    .insert(v2Payload)
    .select(MESSAGE_SELECT_V2)
    .single();

  if (insertRes.error && isMissingColumnError(insertRes.error)) {
    receiptsSupported = false;
    insertRes = await auth.supabase
      .from('messages')
      .insert(basePayload)
      .select(MESSAGE_SELECT_LEGACY)
      .single();
  }

  if (insertRes.error) {
    // Handle idempotent retry of the same client_msg_id without creating a duplicate row
    if (insertRes.error.code === '23505' && clientMessageId) {
      const existingRes = await auth.supabase
        .from('messages')
        .select(receiptsSupported ? MESSAGE_SELECT_V2 : MESSAGE_SELECT_LEGACY)
        .eq('conversation_id', conversationId)
        .eq('sender_id', auth.user.id)
        .eq('client_msg_id', clientMessageId)
        .maybeSingle();

      if (existingRes.data) {
        savedRow = existingRes.data as unknown as RawMessageRow;
        deduplicated = true;
      }
    }

    if (!savedRow) {
      if (insertRes.error.code === '42501') {
        return apiError(404, 'NOT_FOUND', 'Conversation not found.');
      }
      return NextResponse.json(
        { ok: false, error: insertRes.error.message || 'Unable to send message.' },
        { status: 500 }
      );
    }
  } else {
    savedRow = insertRes.data as unknown as RawMessageRow;
  }

  // Send recipient notification asynchronously so message persistence responds immediately
  if (!deduplicated) {
    const senderId = auth.user.id;
    const senderRole = auth.role;
    const notifDesc = text.slice(0, 90) || `Sent attachment: ${attachmentName}`;
    const supabaseClient = auth.supabase;

    after(async () => {
      try {
        // Use the admin client inside `after()` when configured so Clerk request context
        // teardown after the response is sent cannot silently drop message notifications.
        const reader = isSupabaseAdminConfigured() ? createSupabaseAdminClient() : supabaseClient;
        const [{ data: conv }, { data: senderProf }] = await Promise.all([
          reader
            .from('conversations')
            .select('project_id, client_id, developer_id')
            .eq('id', conversationId)
            .maybeSingle(),
          reader
            .from('profiles')
            .select('full_name')
            .eq('user_id', senderId)
            .maybeSingle(),
        ]);

        if (!conv) return;
        const recipientId = conv.client_id === senderId ? conv.developer_id : conv.client_id;
        if (!recipientId) return;

        const senderName =
          senderProf?.full_name?.trim() || (senderRole === 'client' ? 'Client' : 'Developer');
        const preview = notifDesc.length > 72 ? `${notifDesc.slice(0, 72)}…` : notifDesc;

        await createServerNotification({
          userId: recipientId,
          type: 'new_message',
          title: 'New Message',
          description: `You have received a new message from ${senderName}: ${preview}`,
          href:
            senderRole === 'client'
              ? `/developer/messages?conversationId=${conversationId}`
              : `/client/messages?conversationId=${conversationId}`,
          projectId: conv.project_id,
          conversationId,
        });
      } catch {
        // Non-fatal background notification failure
      }
    });
  }

  const normalized = normalizeChatMessage(savedRow, auth.user.id);
  if (clientMessageId && !normalized.clientMessageId) {
    normalized.clientMessageId = clientMessageId;
  }

  return NextResponse.json(
    {
      ok: true,
      receiptsSupported,
      deduplicated,
      message: {
        ...normalized,
        isMine: true,
      },
    },
    { status: deduplicated ? 200 : 201 }
  );
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ conversationId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { conversationId } = await context.params;
  if (!uuidSchema.safeParse(conversationId).success) {
    return apiError(400, 'BAD_REQUEST', 'Invalid conversation ID.');
  }

  let parsedBody: { action: 'delivered' | 'read'; messageIds?: string[] } = { action: 'read' };
  const rawText = await request.text().catch(() => '');
  if (rawText.trim()) {
    try {
      const json = JSON.parse(rawText);
      const parsed = messageReceiptSchema.safeParse(json);
      if (!parsed.success) {
        return apiError(422, 'VALIDATION_ERROR', 'Invalid receipt payload.', {
          details: formatZodErrors(parsed.error),
        });
      }
      parsedBody = parsed.data;
    } catch {
      return apiError(400, 'BAD_REQUEST', 'Invalid request body.');
    }
  }

  const nowIso = new Date().toISOString();
  const { action, messageIds } = parsedBody;

  const runUpdate = async (includeDelivered: boolean) => {
    const patch =
      action === 'delivered'
        ? { delivered_at: nowIso }
        : includeDelivered
        ? { read_at: nowIso, delivered_at: nowIso }
        : { read_at: nowIso };

    let query = auth.supabase
      .from('messages')
      .update(patch)
      .eq('conversation_id', conversationId)
      .neq('sender_id', auth.user.id);

    if (action === 'delivered') {
      query = query.is('delivered_at', null);
    } else {
      query = query.is('read_at', null);
    }

    if (messageIds && messageIds.length > 0) {
      query = query.in('id', messageIds);
    }

    return query.select(includeDelivered ? 'id, delivered_at, read_at' : 'id, read_at');
  };

  let res = await runUpdate(true);
  let receiptsSupported = true;

  if (res.error && isMissingColumnError(res.error)) {
    receiptsSupported = false;
    if (action === 'delivered') {
      // Pre-migration schema has no delivered_at column — return no-op cleanly
      return NextResponse.json(
        { ok: true, receiptsSupported: false, action, updatedIds: [], timestamp: nowIso },
        { status: 200 }
      );
    }
    res = await runUpdate(false);
  }

  if (res.error) {
    if (res.error.code === '42501') {
      return apiError(404, 'NOT_FOUND', 'Conversation not found.');
    }
    return NextResponse.json({ ok: false, error: res.error.message }, { status: 500 });
  }

  const rows = (res.data ?? []) as unknown as Array<{
    id: string;
    delivered_at?: string | null;
    read_at?: string | null;
  }>;

  return NextResponse.json(
    {
      ok: true,
      receiptsSupported,
      action,
      updatedIds: rows.map((r) => r.id),
      updates: rows.map((r) => ({
        id: r.id,
        deliveredAt: r.delivered_at ?? null,
        readAt: r.read_at ?? null,
      })),
      timestamp: nowIso,
    },
    { status: 200 }
  );
}
