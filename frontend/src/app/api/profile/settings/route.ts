import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth } from '@/lib/supabase/api-auth';

export const runtime = 'nodejs';

const DEFAULT_PREFS = {
  emailNotifications: true,
  projectUpdates: true,
  projectRequests: true,
  messages: true,
  aiClarifications: true,
  deliverableFeedback: true,
  changeRequests: true,
};

const prefsSchema = z
  .object({
    emailNotifications: z.boolean().optional(),
    projectUpdates: z.boolean().optional(),
    projectRequests: z.boolean().optional(),
    messages: z.boolean().optional(),
    aiClarifications: z.boolean().optional(),
    deliverableFeedback: z.boolean().optional(),
    changeRequests: z.boolean().optional(),
  })
  .strict();

const updateSettingsSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required.').max(120).optional(),
    bio: z.string().trim().max(1000).optional(),
    notificationPreferences: prefsSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.bio !== undefined ||
      data.notificationPreferences !== undefined,
    { message: 'Provide profile fields or notification preferences to update.' }
  );

function extractPrefs(metadata: Record<string, unknown> | null | undefined) {
  const raw = metadata?.notification_preferences;
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  const candidate = raw as Record<string, unknown>;
  return {
    emailNotifications:
      typeof candidate.emailNotifications === 'boolean'
        ? candidate.emailNotifications
        : DEFAULT_PREFS.emailNotifications,
    projectUpdates:
      typeof candidate.projectUpdates === 'boolean'
        ? candidate.projectUpdates
        : DEFAULT_PREFS.projectUpdates,
    projectRequests:
      typeof candidate.projectRequests === 'boolean'
        ? candidate.projectRequests
        : DEFAULT_PREFS.projectRequests,
    messages:
      typeof candidate.messages === 'boolean' ? candidate.messages : DEFAULT_PREFS.messages,
    aiClarifications:
      typeof candidate.aiClarifications === 'boolean'
        ? candidate.aiClarifications
        : DEFAULT_PREFS.aiClarifications,
    deliverableFeedback:
      typeof candidate.deliverableFeedback === 'boolean'
        ? candidate.deliverableFeedback
        : DEFAULT_PREFS.deliverableFeedback,
    changeRequests:
      typeof candidate.changeRequests === 'boolean'
        ? candidate.changeRequests
        : DEFAULT_PREFS.changeRequests,
  };
}

/**
 * GET /api/profile/settings
 * Returns the authenticated user's profile fields (from `profiles`) and
 * notification preferences (from Supabase Auth `user_metadata`).
 */
export async function GET() {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { data: profile, error } = await auth.supabase
    .from('profiles')
    .select('full_name, bio, email, role, avatar_url')
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: 'Could not load profile settings.' }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      profile: {
        fullName:
          profile?.full_name ||
          (auth.user.user_metadata?.full_name as string | undefined) ||
          auth.user.email?.split('@')[0] ||
          'Client User',
        bio: profile?.bio ?? '',
        email: profile?.email ?? auth.user.email ?? '',
        role: auth.role,
        avatarUrl: profile?.avatar_url ?? null,
      },
      notificationPreferences: extractPrefs(
        auth.user.user_metadata as Record<string, unknown> | undefined
      ),
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}

/**
 * PUT /api/profile/settings
 * Persists profile updates to `profiles` (enforced by RLS & role trigger) and
 * notification preferences to Supabase Auth `user_metadata` (no schema change).
 */
export async function PUT(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message || 'Invalid settings payload.' },
      { status: 400 }
    );
  }

  const { fullName, bio, notificationPreferences } = parsed.data;
  let updatedFullName: string | undefined;
  let updatedBio: string | undefined;

  if (fullName !== undefined || bio !== undefined) {
    const patch: { full_name?: string; bio?: string } = {};
    if (fullName !== undefined) patch.full_name = fullName;
    if (bio !== undefined) patch.bio = bio;

    const { data: updatedProfile, error: profileErr } = await auth.supabase
      .from('profiles')
      .update(patch)
      .eq('user_id', auth.user.id)
      .select('full_name, bio')
      .single();

    if (profileErr || !updatedProfile) {
      return NextResponse.json(
        { ok: false, error: profileErr?.message || 'Could not save profile changes.' },
        { status: 500 }
      );
    }
    updatedFullName = updatedProfile.full_name;
    updatedBio = updatedProfile.bio ?? '';
  }

  let updatedPrefs = extractPrefs(
    auth.user.user_metadata as Record<string, unknown> | undefined
  );

  if (notificationPreferences !== undefined || fullName !== undefined) {
    const mergedPrefs =
      notificationPreferences !== undefined
        ? {
            ...extractPrefs(auth.user.user_metadata as Record<string, unknown> | undefined),
            ...notificationPreferences,
          }
        : undefined;
    const metadataPatch: Record<string, unknown> = {
      ...(fullName !== undefined ? { full_name: fullName } : {}),
      ...(mergedPrefs !== undefined ? { notification_preferences: mergedPrefs } : {}),
    };
    const { data: userData, error: userErr } = await auth.supabase.auth.updateUser({
      data: metadataPatch,
    });
    if (userErr) {
      return NextResponse.json(
        { ok: false, error: 'Could not save notification preferences.' },
        { status: 500 }
      );
    }
    updatedPrefs = extractPrefs(
      userData.user?.user_metadata as Record<string, unknown> | undefined
    );
  }

  return NextResponse.json(
    {
      ok: true,
      ...(updatedFullName !== undefined || updatedBio !== undefined
        ? { profile: { fullName: updatedFullName, bio: updatedBio } }
        : {}),
      notificationPreferences: updatedPrefs,
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
