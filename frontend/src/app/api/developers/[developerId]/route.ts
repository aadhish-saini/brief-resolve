import { NextResponse, type NextRequest } from 'next/server';
import { getInitials, isSchemaMissingError, requireApiAuth } from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/developers/[developerId]
 * Returns a single public, active registered developer profile and portfolio.
 * Never exposes emails of unrelated users, tokens, passwords, or non-developer records.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ developerId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { developerId } = await context.params;
  if (!developerId || !uuidSchema.safeParse(developerId).success) {
    return NextResponse.json({ ok: false, error: 'Valid developer ID is required.' }, { status: 400 });
  }

  try {
    const { data: profile, error: pErr } = await auth.supabase
      .from('profiles')
      .select('user_id, full_name, avatar_url, bio, professional_title, location, role, account_status')
      .eq('user_id', developerId)
      .eq('role', 'developer')
      .eq('account_status', 'active')
      .maybeSingle();

    if (pErr) {
      if (isSchemaMissingError(pErr)) {
        return NextResponse.json(
          { ok: false, schemaReady: false, error: 'Database schema is not deployed yet.' },
          { status: 503 }
        );
      }
      return NextResponse.json({ ok: false, error: pErr.message }, { status: 500 });
    }

    if (!profile) {
      return NextResponse.json(
        { ok: false, error: 'Developer profile not found.' },
        { status: 404 }
      );
    }

    const [{ data: devDetails }, { data: portfolio }] = await Promise.all([
      auth.supabase
        .from('developer_profiles')
        .select('*')
        .eq('user_id', developerId)
        .maybeSingle(),
      auth.supabase
        .from('portfolio_projects')
        .select(
          'id, title, category, short_description, overview, problem_solved, technical_implementation, contribution, technologies, cover_image_url, screenshots, live_url, github_url'
        )
        .eq('developer_id', developerId)
        .order('created_at', { ascending: false }),
    ]);

    if (devDetails && devDetails.is_public === false && auth.user.id !== developerId) {
      return NextResponse.json(
        { ok: false, error: 'This developer profile is currently private.' },
        { status: 403 }
      );
    }

    const rawTech: unknown[] = Array.isArray(devDetails?.technical_skills)
      ? devDetails.technical_skills
      : [];
    const normalizedTech = rawTech
      .map((group: unknown) => {
        if (!group || typeof group !== 'object') return null;
        const g = group as { category?: unknown; skills?: unknown };
        const rawSkills: unknown[] = Array.isArray(g.skills) ? g.skills : [];
        const skills = rawSkills
          .map((s: unknown) => {
            if (typeof s === 'string' && s.trim()) return { name: s.trim() };
            if (s && typeof s === 'object' && 'name' in s) {
              const obj = s as { name: unknown; level?: unknown };
              return {
                name: String(obj.name ?? '').trim(),
                level: typeof obj.level === 'string' ? obj.level : undefined,
              };
            }
            return null;
          })
          .filter((x): x is { name: string; level?: string } => Boolean(x && x.name));
        if (skills.length === 0) return null;
        return {
          category: typeof g.category === 'string' && g.category.trim() ? g.category : 'Skills',
          skills,
        };
      })
      .filter(Boolean);

    const rawHistory: unknown[] = Array.isArray(devDetails?.work_history)
      ? devDetails.work_history
      : [];
    const normalizedHistory = rawHistory
      .filter((item: unknown): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
      )
      .map((item: Record<string, unknown>) => ({
        company: String(item.company ?? ''),
        role: String(item.role ?? ''),
        duration: String(item.duration ?? ''),
        description: String(item.description ?? item.responsibilities ?? ''),
      }));

    const fullName = profile.full_name?.trim() || 'BriefResolve Developer';
    return NextResponse.json(
      {
        ok: true,
        developer: {
          id: profile.user_id,
          name: fullName,
          initials: getInitials(fullName),
          avatarUrl: profile.avatar_url ?? null,
          headline: devDetails?.headline || profile.professional_title || 'Developer',
          location: devDetails?.location || profile.location || 'Remote',
          aboutBio: devDetails?.about_bio || profile.bio || '',
          yearsExperience: devDetails?.years_experience ?? 0,
          completedProjects: devDetails?.completed_projects_count ?? 0,
          availability: devDetails?.availability || 'Available',
          workTypes: devDetails?.work_types ?? [],
          pricingModels: devDetails?.pricing_models ?? [],
          hourlyRateMin: devDetails?.hourly_rate_min ?? null,
          hourlyRateMax: devDetails?.hourly_rate_max ?? null,
          preferredDuration: devDetails?.preferred_project_duration ?? null,
          preferredSize: devDetails?.preferred_project_size ?? null,
          preferredTechnologies: devDetails?.preferred_technologies ?? [],
          preferredCommunication: devDetails?.preferred_communication ?? null,
          timezone: devDetails?.timezone ?? null,
          portfolioUrl: devDetails?.portfolio_url ?? null,
          githubUrl: devDetails?.github_url ?? null,
          linkedinUrl: devDetails?.linkedin_url ?? null,
          technicalSkills: normalizedTech,
          professionalSkills: devDetails?.professional_skills ?? [],
          workHistory: normalizedHistory,
          education: devDetails?.education ?? [],
          certifications: devDetails?.certifications ?? [],
          portfolio: portfolio ?? [],
        },
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load profile.' },
      { status: 500 }
    );
  }
}
