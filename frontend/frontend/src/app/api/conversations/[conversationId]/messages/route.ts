import { NextResponse, type NextRequest } from 'next/server';
import { createServerNotification, requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import { formatZodErrors, messageCreateSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/conversations/[conversationId]/messages — Fetches messages (participants only).
 * POST /api/conversations/[conversationId]/messages — Persists a message & notifies the other participant.
 * PATCH /api/conversations/[conversationId]/messages — Marks incoming unread messages as read (called ONLY when user views the thread).
 */
async function verifyParticipant(
  supabase: Parameters<typeof requireApiAuth> extends never ? never : any,
  conversationId: string,
  userId: string
) {
  const { data } = await supabase
    .from('conversations')
    .select('id, project_id, client_id, developer_id')
    .eq('id', conversationId)
    .maybeSingle();

  if (!data) return null;
  if (data.client_id !== userId && data.developer_id !== userId) return null;
  return data as {
    id: string;
    project_id: string | null;
    client_id: string | null;
    developer_id: string | null;
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ conversationId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { conversationId } = await context.params;
  const conv = await verifyParticipant(auth.supabase, conversationId, auth.user.id);
  if (!conv) {
    return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
  }

  const { data, error } = await auth.supabase
    .from('messages')
    .select(
      'id, conversation_id, sender_id, body, message_type, attachment_id, attachment_name, attachment_mime, attachment_size, read_at, created_at'
    )
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      messages: (data ?? []).map((m) => ({
        ...m,
        isMine: m.sender_id === auth.user.id,
      })),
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
  const conv = await verifyParticipant(auth.supabase, conversationId, auth.user.id);
  if (!conv) {
    return apiError(404, 'NOT_FOUND', 'Conversation not found.');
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
  const attachmentId = parsed.data.attachmentId ?? null;
  const attachmentName = parsed.data.attachmentName ?? null;
  const body = parsed.data;

  const { data: msg, error } = await auth.supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: auth.user.id,
      body: text || `Shared file: ${attachmentName}`,
      message_type: attachmentId || attachmentName ? 'file' : 'text',
      attachment_id: attachmentId,
      attachment_name: attachmentName,
      attachment_mime: typeof body.attachmentMime === 'string' ? body.attachmentMime : null,
      attachment_size: typeof body.attachmentSize === 'number' ? body.attachmentSize : null,
    })
    .select()
    .single();

  if (error || !msg) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'Unable to send message.' },
      { status: 500 }
    );
  }

  const recipientId = conv.client_id === auth.user.id ? conv.developer_id : conv.client_id;
  if (recipientId) {
    await createServerNotification({
      userId: recipientId,
      type: 'new_message',
      title: 'New Message',
      description: text.slice(0, 90) || `Sent attachment: ${attachmentName}`,
      href: auth.role === 'client' ? '/developer/messages' : '/client/messages',
      projectId: conv.project_id,
      conversationId,
    });
  }

  return NextResponse.json(
    { ok: true, message: { ...msg, isMine: true } },
    { status: 201 }
  );
}

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ conversationId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { conversationId } = await context.params;
  const conv = await verifyParticipant(auth.supabase, conversationId, auth.user.id);
  if (!conv) {
    return NextResponse.json({ ok: false, error: 'Conversation not found.' }, { status: 404 });
  }

  const { error } = await auth.supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .neq('sender_id', auth.user.id)
    .is('read_at', null);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
