import { NextResponse, type NextRequest } from 'next/server';
import { getInitials, isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import { conversationCreateSchema, formatZodErrors } from '@/lib/validation/api-schemas';

/**
 * GET /api/conversations — Returns conversations for the authenticated participant only.
 *   - Client: rows where `client_id = auth.uid()`
 *   - Developer: rows where `developer_id = auth.uid()`
 *
 * POST /api/conversations — Finds or creates a deduplicated conversation using auth UUIDs.
 *   - Handles unique constraint races (`23505`) gracefully by returning the existing row.
 *   - Validates target user role and active status.
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  try {
    const col = auth.role === 'developer' ? 'developer_id' : 'client_id';
    const { data: rows, error } = await auth.supabase
      .from('conversations')
      .select('id, project_id, client_id, developer_id, last_message_at, updated_at, created_at')
      .eq(col, auth.user.id)
      .order('last_message_at', { ascending: false });

    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json(
          {
            ok: true,
            schemaReady: false,
            conversations: [],
            error: 'Database schema is not deployed yet.',
          },
          { status: 200 }
        );
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const convs = rows ?? [];
    if (convs.length === 0) {
      return NextResponse.json({ ok: true, schemaReady: true, conversations: [] }, { status: 200 });
    }

    const otherIds = Array.from(
      new Set(
        convs
          .map((c) => (auth.role === 'developer' ? c.client_id : c.developer_id))
          .filter(Boolean) as string[]
      )
    );
    const projIds = Array.from(
      new Set(convs.map((c) => c.project_id).filter(Boolean) as string[])
    );

    const [{ data: profiles }, { data: projects }, { data: msgRows }] = await Promise.all([
      otherIds.length
        ? auth.supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url')
            .in('user_id', otherIds)
        : Promise.resolve({ data: [] }),
      projIds.length
        ? auth.supabase.from('projects').select('id, name').in('id', projIds)
        : Promise.resolve({ data: [] }),
      auth.supabase
        .from('messages')
        .select(
          'id, conversation_id, sender_id, body, message_type, attachment_name, read_at, created_at'
        )
        .in(
          'conversation_id',
          convs.map((c) => c.id)
        )
        .order('created_at', { ascending: true }),
    ]);

    const profMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));
    const projMap = new Map((projects ?? []).map((p) => [p.id, p.name]));

    const enriched = convs.map((c) => {
      const otherId = auth.role === 'developer' ? c.client_id : c.developer_id;
      const other = otherId ? profMap.get(otherId) : null;
      const otherName =
        other?.full_name?.trim() || (auth.role === 'developer' ? 'Client' : 'Developer');
      const threadMsgs = (msgRows ?? []).filter((m) => m.conversation_id === c.id);
      const unreadCount = threadMsgs.filter(
        (m) => m.sender_id !== auth.user.id && !m.read_at
      ).length;
      const lastMsg = threadMsgs[threadMsgs.length - 1];

      return {
        id: c.id,
        projectId: c.project_id,
        projectName: c.project_id ? projMap.get(c.project_id) ?? 'Project' : null,
        otherUserId: otherId,
        otherName,
        otherInitials: getInitials(otherName),
        otherAvatarUrl: other?.avatar_url ?? null,
        unreadCount,
        lastMessagePreview: lastMsg?.body ?? '',
        lastTimestamp: lastMsg?.created_at ?? c.last_message_at ?? c.updated_at ?? c.created_at,
        messages: threadMsgs.map((m) => ({
          id: m.id,
          senderId: m.sender_id,
          isMine: m.sender_id === auth.user.id,
          text: m.body,
          messageType: m.message_type,
          attachmentName: m.attachment_name ?? undefined,
          readAt: m.read_at,
          createdAt: m.created_at,
        })),
      };
    });

    return NextResponse.json(
      { ok: true, schemaReady: true, conversations: enriched },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load conversations.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid request body.');
  }

  const parsed = conversationCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(422, 'VALIDATION_ERROR', 'Invalid conversation request.', {
      details: formatZodErrors(parsed.error),
    });
  }

  const recipientId = parsed.data.recipientId;
  const projectId = parsed.data.projectId ?? null;

  if (recipientId === auth.user.id) {
    return apiError(400, 'BAD_REQUEST', 'You cannot start a conversation with yourself.');
  }

  // Never trust caller-supplied client_id/developer_id — derive caller slot from auth.user.id
  const expectedRecipientRole = auth.role === 'client' ? 'developer' : 'client';
  const clientId = auth.role === 'client' ? auth.user.id : recipientId;
  const developerId = auth.role === 'developer' ? auth.user.id : recipientId;

  try {
    // 1. Verify recipient exists, has expected role, and is active
    const { data: recipientProfile, error: recErr } = await auth.supabase
      .from('profiles')
      .select('user_id, role, account_status')
      .eq('user_id', recipientId)
      .maybeSingle();

    if (recErr) {
      return NextResponse.json({ ok: false, error: recErr.message }, { status: 500 });
    }

    if (!recipientProfile || recipientProfile.role !== expectedRecipientRole) {
      return NextResponse.json(
        { ok: false, error: `Selected ${expectedRecipientRole} account was not found.` },
        { status: 404 }
      );
    }

    if (recipientProfile.account_status !== 'active') {
      return NextResponse.json(
        { ok: false, error: 'This user account is currently unavailable for messaging.' },
        { status: 403 }
      );
    }

    // 2. If project-scoped, confirm the caller has access to that project
    if (projectId) {
      const { data: proj } = await auth.supabase
        .from('projects')
        .select('id')
        .eq('id', projectId)
        .maybeSingle();

      if (!proj) {
        return NextResponse.json(
          { ok: false, error: 'Project not found or access denied.' },
          { status: 403 }
        );
      }
    }

    const findExisting = async () => {
      let query = auth.supabase
        .from('conversations')
        .select('id, project_id, client_id, developer_id')
        .eq('client_id', clientId)
        .eq('developer_id', developerId);

      query = projectId ? query.eq('project_id', projectId) : query.is('project_id', null);
      return query.maybeSingle();
    };

    // 3. Reuse existing conversation if one already exists
    const { data: existing, error: findErr } = await findExisting();
    if (findErr) {
      return NextResponse.json({ ok: false, error: findErr.message }, { status: 500 });
    }
    if (existing) {
      return NextResponse.json({ ok: true, conversation: existing, reused: true }, { status: 200 });
    }

    // 4. Create new conversation
    const { data: created, error: insertErr } = await auth.supabase
      .from('conversations')
      .insert({
        project_id: projectId,
        client_id: clientId,
        developer_id: developerId,
      })
      .select('id, project_id, client_id, developer_id')
      .single();

    if (insertErr) {
      // Handle simultaneous Start Chat race gracefully (unique index conflict `23505`)
      if (insertErr.code === '23505') {
        const { data: winner } = await findExisting();
        if (winner) {
          return NextResponse.json(
            { ok: true, conversation: winner, reused: true },
            { status: 200 }
          );
        }
      }
      return NextResponse.json(
        { ok: false, error: insertErr.message || 'Unable to create conversation.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, conversation: created, reused: false }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to start conversation.' },
      { status: 500 }
    );
  }
}
