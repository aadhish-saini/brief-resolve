import { NextResponse, type NextRequest } from 'next/server';
import { isSchemaMissingError, requireApiAuth, getInitials } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';

/**
 * GET /api/developers
 * Returns ONLY real, active, public registered developer accounts (`role = 'developer'`).
 * Never returns client accounts, suspended/deleted accounts, or hardcoded mock profiles.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.search, auth.user.id);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') ?? '24', 10) || 24));
  const q = (searchParams.get('q') ?? '').trim().toLowerCase();
  const skillFilter = (searchParams.get('skill') ?? '').trim().toLowerCase();
  const experienceMin = parseInt(searchParams.get('experience') ?? '', 10);
  const availability = (searchParams.get('availability') ?? '').trim().toLowerCase();
  const maxRate = parseFloat(searchParams.get('maxRate') ?? '');
  const location = (searchParams.get('location') ?? '').trim().toLowerCase();
  const sortBy = (searchParams.get('sortBy') ?? '').trim();

  try {
    const { data: profiles, error: profilesErr } = await auth.supabase
      .from('profiles')
      .select('user_id, full_name, avatar_url, bio, professional_title, location, account_status')
      .eq('role', 'developer')
      .eq('account_status', 'active');

    if (profilesErr) {
      if (isSchemaMissingError(profilesErr)) {
        return NextResponse.json(
          {
            ok: true,
            schemaReady: false,
            developers: [],
            message: 'Run backend/supabase/schema.sql in Supabase SQL Editor to enable live developer discovery.',
          },
          { status: 200 }
        );
      }
      return NextResponse.json({ ok: false, error: profilesErr.message }, { status: 500 });
    }

    const activeProfiles = profiles ?? [];
    if (activeProfiles.length === 0) {
      return NextResponse.json({ ok: true, schemaReady: true, developers: [] }, { status: 200 });
    }

    const devIds = activeProfiles.map((p) => p.user_id);
    const { data: detailsRows } = await auth.supabase
      .from('developer_profiles')
      .select(
        'user_id, headline, location, years_experience, completed_projects_count, availability, work_types, pricing_models, hourly_rate_min, hourly_rate_max, about_bio, technical_skills, professional_skills, portfolio_url, github_url, linkedin_url, is_public'
      )
      .in('user_id', devIds);

    const detailsMap = new Map((detailsRows ?? []).map((d) => [d.user_id, d]));

    const mapped = activeProfiles
      .filter((p) => {
        const d = detailsMap.get(p.user_id);
        // Respect explicit visibility opt-out
        return d ? d.is_public !== false : true;
      })
      .map((p) => {
        const d = detailsMap.get(p.user_id);
        const fullName = p.full_name?.trim() || 'BriefResolve Developer';
        const rawTech = Array.isArray(d?.technical_skills) ? d.technical_skills : [];
        const skillNames: string[] = [];
        for (const item of rawTech) {
          if (typeof item === 'string' && item.trim()) {
            skillNames.push(item.trim());
          } else if (item && typeof item === 'object') {
            const obj = item as { name?: unknown; skills?: unknown };
            if (Array.isArray(obj.skills)) {
              for (const s of obj.skills) {
                if (typeof s === 'string' && s.trim()) skillNames.push(s.trim());
                else if (s && typeof s === 'object' && 'name' in s) {
                  const n = String((s as { name: unknown }).name ?? '').trim();
                  if (n) skillNames.push(n);
                }
              }
            } else if (obj.name) {
              const n = String(obj.name).trim();
              if (n) skillNames.push(n);
            }
          }
        }

        return {
          id: p.user_id,
          name: fullName,
          initials: getInitials(fullName),
          role: d?.headline?.trim() || p.professional_title?.trim() || 'Developer',
          location: d?.location?.trim() || p.location?.trim() || 'Remote',
          bio:
            d?.about_bio?.trim() ||
            p.bio?.trim() ||
            'Registered BriefResolve developer.',
          skills: skillNames,
          extraCount: 0,
          experienceYears: typeof d?.years_experience === 'number' ? d.years_experience : 0,
          completedProjects:
            typeof d?.completed_projects_count === 'number' ? d.completed_projects_count : 0,
          hourlyMin: d?.hourly_rate_min !== null && d?.hourly_rate_min !== undefined ? Number(d.hourly_rate_min) : null,
          hourlyMax: d?.hourly_rate_max !== null && d?.hourly_rate_max !== undefined ? Number(d.hourly_rate_max) : null,
          availability: (d?.availability as string | undefined) || 'Available',
          available: ((d?.availability as string | undefined) || 'Available') === 'Available',
          workTypes: Array.isArray(d?.work_types) ? d.work_types : [],
          avatarUrl: p.avatar_url ?? null,
          rating: null,
          reviews: null,
          accentBg: '#cfe0fb',
        };
      });

    const filtered = mapped.filter((dev) => {
      if (q) {
        const hay = `${dev.name} ${dev.role} ${dev.location} ${dev.bio} ${dev.skills.join(' ')} ${dev.experienceYears} years`.toLowerCase();
        const tokens = q.split(/\s+/).filter(Boolean);
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      if (skillFilter && !dev.skills.some((s) => s.toLowerCase() === skillFilter)) {
        return false;
      }
      if (!Number.isNaN(experienceMin) && dev.experienceYears < experienceMin) {
        return false;
      }
      if (availability) {
        if (availability === 'available now' && !dev.available) return false;
        if (availability !== 'available now' && dev.availability.toLowerCase() !== availability) {
          return false;
        }
      }
      if (!Number.isNaN(maxRate) && dev.hourlyMax !== null && dev.hourlyMax > maxRate) {
        return false;
      }
      if (location && !dev.location.toLowerCase().includes(location)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'Lowest Rate') {
      filtered.sort(
        (a, b) =>
          (a.hourlyMin ?? Number.MAX_SAFE_INTEGER) - (b.hourlyMin ?? Number.MAX_SAFE_INTEGER)
      );
    } else if (sortBy === 'Most Projects') {
      filtered.sort((a, b) => b.completedProjects - a.completedProjects);
    } else if (sortBy === 'Most Experienced') {
      filtered.sort((a, b) => b.experienceYears - a.experienceYears);
    }

    const total = filtered.length;
    const offset = (page - 1) * limit;
    const paginated = filtered.slice(offset, offset + limit);

    return NextResponse.json(
      { ok: true, schemaReady: true, developers: paginated, page, limit, total },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load developers.' },
      { status: 500 }
    );
  }
}
