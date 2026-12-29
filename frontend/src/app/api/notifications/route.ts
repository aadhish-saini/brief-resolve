import { NextResponse, type NextRequest } from 'next/server';
import { isNotificationAllowedForRole } from '@/lib/notifications/sound';
import { isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';

/**
 * GET /api/notifications — Caller's own notifications only.
 * PATCH /api/notifications — Marks one or all notifications as read.
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from('notifications')
    .select('id, notification_type, title, description, href, read_at, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) {
    if (isSchemaMissingError(error)) {
      return NextResponse.json(
        { ok: true, schemaReady: false, notifications: [] },
        { status: 200 }
      );
    }
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const rawRows = data ?? [];
  // Strict role-based filtering: clients receive incoming messages and kickoff blockers;
  // developers receive incoming messages, project requests, kickoff resolutions, and general updates.
  const filtered = rawRows.filter(
    (n) =>
      isNotificationAllowedForRole(auth.role, n.notification_type) ||
      (auth.role === 'developer' && n.notification_type === 'general')
  );

  return NextResponse.json(
    {
      ok: true,
      schemaReady: true,
      notifications: filtered.map((n) => ({
        id: n.id,
        type: n.notification_type,
        title: n.title,
        description: n.description,
        href: n.href || (auth.role === 'developer' ? '/developer/dashboard' : '/client/dashboard'),
        unread: !n.read_at,
        createdAt: n.created_at,
      })),
    },
    { status: 200 }
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  let body: { id?: unknown; markAll?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  if (body.markAll === true) {
    const { error } = await auth.supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('user_id', auth.user.id)
      .is('read_at', null);

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  if (typeof body.id === 'string' && body.id) {
    const { error } = await auth.supabase
      .from('notifications')
      .update({ read_at: now })
      .eq('id', body.id)
      .eq('user_id', auth.user.id);

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  return NextResponse.json({ ok: false, error: 'Provide id or markAll: true.' }, { status: 400 });
}
