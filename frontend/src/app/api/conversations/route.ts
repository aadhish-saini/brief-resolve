import { NextResponse, type NextRequest } from 'next/server';
import { getInitials, isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import { conversationCreateSchema, formatZodErrors } from '@/lib/validation/api-schemas';
import {
  isMissingColumnError,
  isMissingRpcError,
  normalizeChatMessage,
  type RawMessageRow,
} from '@/lib/chat/messages';

interface SummaryRow {
  conversation_id: string;
  last_message_id: string | null;
  last_message_sender_id: string | null;
  last_message_body: string | null;
  last_message_type: string | null;
  last_message_attachment_name: string | null;
  last_message_created_at: string | null;
  last_message_sent_at: string | null;
  last_message_delivered_at: string | null;
  last_message_read_at: string | null;
  last_message_client_msg_id: string | null;
  unread_count: number | string | null;
  undelivered_count: number | string | null;
}

/**
 * GET /api/conversations — Returns lightweight conversation summaries for the authenticated participant.
 *   - Uses `get_conversation_summaries()` RPC when migrated (single lateral query, no unbounded message dumps).
 *   - Falls back cleanly to a bounded recent-messages query when the RPC migration has not been applied yet.
 *
 * POST /api/conversations — Finds or creates a deduplicated conversation using auth UUIDs.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const includeMessages = request.nextUrl.searchParams.get('includeMessages') === '1';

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
    const convIds = convs.map((c) => c.id);

    const [{ data: profiles }, { data: projects }, rpcRes] = await Promise.all([
      otherIds.length
        ? auth.supabase
            .from('profiles')
            .select('user_id, full_name, avatar_url')
            .in('user_id', otherIds)
        : Promise.resolve({ data: [] }),
      projIds.length
        ? auth.supabase.from('projects').select('id, name').in('id', projIds)
        : Promise.resolve({ data: [] }),
      includeMessages
        ? Promise.resolve({ data: null, error: { code: 'SKIP_RPC' } })
        : auth.supabase.rpc('get_conversation_summaries'),
    ]);

    const profMap = new Map((profiles ?? []).map((p) => [p.user_id, p]));
    const projMap = new Map((projects ?? []).map((p) => [p.id, p.name]));

    let receiptsSupported = true;
    const summaryMap = new Map<string, SummaryRow>();
    const fallbackMsgsByConv = new Map<string, RawMessageRow[]>();

    if (!includeMessages && !rpcRes.error && Array.isArray(rpcRes.data)) {
      for (const s of rpcRes.data as SummaryRow[]) {
        summaryMap.set(s.conversation_id, s);
      }
    } else {
      // Fallback for pre-migration deployments or callers explicitly requesting inline recent messages
      if (!includeMessages && rpcRes.error && !isMissingRpcError(rpcRes.error)) {
        // Non-fatal fallback
      }
      const msgQuery = await auth.supabase
        .from('messages')
        .select(
          'id, conversation_id, sender_id, body, message_type, attachment_name, client_msg_id, sent_at, delivered_at, read_at, created_at'
        )
        .in('conversation_id', convIds)
        .order('created_at', { ascending: false })
        .limit(includeMessages ? 500 : 250);

      let msgRows: RawMessageRow[] = [];
      if (msgQuery.error && isMissingColumnError(msgQuery.error)) {
        receiptsSupported = false;
        const legacy = await auth.supabase
          .from('messages')
          .select('id, conversation_id, sender_id, body, message_type, attachment_name, read_at, created_at')
          .in('conversation_id', convIds)
          .order('created_at', { ascending: false })
          .limit(includeMessages ? 500 : 250);
        msgRows = (legacy.data ?? []) as RawMessageRow[];
      } else {
        msgRows = (msgQuery.data ?? []) as RawMessageRow[];
      }

      // Restore ascending order per conversation
      for (let i = msgRows.length - 1; i >= 0; i -= 1) {
        const m = msgRows[i];
        const cid = m.conversation_id;
        if (!cid) continue;
        const bucket = fallbackMsgsByConv.get(cid);
        if (bucket) bucket.push(m);
        else fallbackMsgsByConv.set(cid, [m]);
      }
    }

    const enriched = convs.map((c) => {
      const otherId = auth.role === 'developer' ? c.client_id : c.developer_id;
      const other = otherId ? profMap.get(otherId) : null;
      const otherName =
        other?.full_name?.trim() || (auth.role === 'developer' ? 'Client' : 'Developer');

      const summary = summaryMap.get(c.id);
      if (summary) {
        const lastMsg = summary.last_message_id
          ? normalizeChatMessage(
              {
                id: summary.last_message_id,
                conversation_id: c.id,
                sender_id: summary.last_message_sender_id,
                body: summary.last_message_body,
                message_type: summary.last_message_type,
                attachment_name: summary.last_message_attachment_name,
                created_at: summary.last_message_created_at,
                sent_at: summary.last_message_sent_at,
                delivered_at: summary.last_message_delivered_at,
                read_at: summary.last_message_read_at,
                client_msg_id: summary.last_message_client_msg_id,
              },
              auth.user.id
            )
          : null;

        return {
          id: c.id,
          projectId: c.project_id,
          projectName: c.project_id ? projMap.get(c.project_id) ?? 'Project' : null,
          otherUserId: otherId,
          otherName,
          otherInitials: getInitials(otherName),
          otherAvatarUrl: other?.avatar_url ?? null,
          unreadCount: Number(summary.unread_count ?? 0),
          undeliveredCount: Number(summary.undelivered_count ?? 0),
          lastMessagePreview: lastMsg?.text ?? '',
          lastMessage: lastMsg,
          lastTimestamp: lastMsg?.createdAt ?? c.last_message_at ?? c.updated_at ?? c.created_at,
          messages: [],
        };
      }

      const threadRows = fallbackMsgsByConv.get(c.id) ?? [];
      const threadMsgs = threadRows.map((m) => normalizeChatMessage(m, auth.user.id));
      const unreadCount = threadMsgs.filter((m) => !m.isMine && !m.readAt).length;
      const undeliveredCount = threadMsgs.filter((m) => !m.isMine && !m.deliveredAt).length;
      const lastMsg = threadMsgs[threadMsgs.length - 1] ?? null;

      return {
        id: c.id,
        projectId: c.project_id,
        projectName: c.project_id ? projMap.get(c.project_id) ?? 'Project' : null,
        otherUserId: otherId,
        otherName,
        otherInitials: getInitials(otherName),
        otherAvatarUrl: other?.avatar_url ?? null,
        unreadCount,
        undeliveredCount,
        lastMessagePreview: lastMsg?.text ?? '',
        lastMessage: lastMsg,
        lastTimestamp: lastMsg?.createdAt ?? c.last_message_at ?? c.updated_at ?? c.created_at,
        messages: includeMessages ? threadMsgs : [],
      };
    });

    return NextResponse.json(
      { ok: true, schemaReady: true, receiptsSupported, conversations: enriched },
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
    // Verify recipient and optional project access in parallel
    const [{ data: recipientProfile, error: recErr }, projCheck] = await Promise.all([
      auth.supabase
        .from('profiles')
        .select('user_id, role, account_status')
        .eq('user_id', recipientId)
        .maybeSingle(),
      projectId
        ? auth.supabase.from('projects').select('id').eq('id', projectId).maybeSingle()
        : Promise.resolve({ data: { id: null } }),
    ]);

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

    if (projectId && !projCheck.data) {
      return NextResponse.json(
        { ok: false, error: 'Project not found or access denied.' },
        { status: 403 }
      );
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

    const { data: existing, error: findErr } = await findExisting();
    if (findErr) {
      return NextResponse.json({ ok: false, error: findErr.message }, { status: 500 });
    }
    if (existing) {
      return NextResponse.json({ ok: true, conversation: existing, reused: true }, { status: 200 });
    }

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
