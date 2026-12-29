import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { requireApiAuth } from '@/lib/supabase/api-auth';
import { normalizeSafeHttpUrl, normalizeSkillsList } from '@/lib/validation/profile-validation';

export const runtime = 'nodejs';

const optionalSafeUrl = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .superRefine((val, ctx) => {
    const res = normalizeSafeHttpUrl(val);
    if (!res.ok) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: res.error });
    }
  })
  .transform((val) => {
    const res = normalizeSafeHttpUrl(val);
    return res.ok ? res.value : null;
  });

const skillArraySchema = z.array(z.string().max(60)).max(50).optional();

const workEntrySchema = z.object({
  id: z.string().max(100),
  company: z.string().trim().max(140),
  role: z.string().trim().max(140),
  duration: z.string().trim().max(80),
  responsibilities: z.string().trim().max(2000),
});

const educationEntrySchema = z.object({
  id: z.string().max(100),
  institution: z.string().trim().max(160),
  degree: z.string().trim().max(160),
  year: z.string().trim().max(40),
});

const profileUpdateSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required.').max(120).optional(),
    title: z.string().trim().max(160).optional(),
    bio: z.string().trim().max(2500).optional(),
    location: z.string().trim().max(160).optional(),
    totalExperience: z.string().trim().max(40).optional(),
    availability: z.enum(['Available', 'Busy', 'Not Available']).optional(),
    pricingPreference: z.string().trim().max(120).optional(),
    preferredDuration: z.string().trim().max(120).optional(),
    technicalSkills: z
      .object({
        languages: skillArraySchema,
        frameworks: skillArraySchema,
        databases: skillArraySchema,
        tools: skillArraySchema,
      })
      .optional(),
    professionalSkills: skillArraySchema,
    workTypes: skillArraySchema,
    certifications: skillArraySchema,
    experience: z.array(workEntrySchema).max(30).optional(),
    education: z.array(educationEntrySchema).max(20).optional(),
    githubUrl: optionalSafeUrl,
    linkedinUrl: optionalSafeUrl,
    portfolioUrl: optionalSafeUrl,
  })
  .strict();

/**
 * PUT /api/developer/profile
 * Server-validated Developer profile save endpoint.
 * Enforces strict HTTP/HTTPS URL validation, case-insensitive skill normalization,
 * and authenticated self-ownership (never trusts client-supplied user IDs).
 */
export async function PUT(request: NextRequest) {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.') || 'profile';
      fieldErrors[key] = [...(fieldErrors[key] || []), issue.message];
    }
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || 'Please check your profile fields and try again.',
        details: fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const languages = normalizeSkillsList(data.technicalSkills?.languages);
  const frameworks = normalizeSkillsList(data.technicalSkills?.frameworks);
  const databases = normalizeSkillsList(data.technicalSkills?.databases);
  const tools = normalizeSkillsList(data.technicalSkills?.tools);
  const professionalSkills = normalizeSkillsList(data.professionalSkills);
  const workTypes = normalizeSkillsList(data.workTypes);
  const certifications = normalizeSkillsList(data.certifications);

  const techJson = [
    { category: 'Languages', skills: languages },
    { category: 'Frameworks', skills: frameworks },
    { category: 'Databases', skills: databases },
    { category: 'Tools', skills: tools },
  ].filter((g) => g.skills.length > 0);

  const yearsMatch = (data.totalExperience || '').match(/\d+/);
  const yearsNum = yearsMatch ? Math.min(80, parseInt(yearsMatch[0], 10)) : 0;

  const workHistoryJson = (data.experience || []).map((e) => ({
    id: e.id,
    company: e.company,
    role: e.role,
    duration: e.duration,
    responsibilities: e.responsibilities,
    description: e.responsibilities,
  }));

  const profilePatch: Record<string, unknown> = {};
  if (data.fullName !== undefined) profilePatch.full_name = data.fullName;
  if (data.bio !== undefined) profilePatch.bio = data.bio;
  if (data.title !== undefined) profilePatch.professional_title = data.title;
  if (data.location !== undefined) profilePatch.location = data.location;
  profilePatch.profile_completed = Boolean(
    data.title?.trim() && data.bio?.trim() && techJson.length > 0
  );

  const { error: profileErr } = await auth.supabase
    .from('profiles')
    .update(profilePatch)
    .eq('user_id', auth.user.id);

  if (profileErr) {
    return NextResponse.json(
      { ok: false, error: 'Could not save account profile.' },
      { status: 500 }
    );
  }

  const devPatch: Record<string, unknown> = {
    user_id: auth.user.id,
    is_public: true,
    updated_at: new Date().toISOString(),
  };
  if (data.title !== undefined) devPatch.headline = data.title;
  if (data.location !== undefined) devPatch.location = data.location;
  if (data.totalExperience !== undefined) devPatch.years_experience = yearsNum;
  if (data.availability !== undefined) devPatch.availability = data.availability;
  if (data.bio !== undefined) devPatch.about_bio = data.bio;
  if (data.portfolioUrl !== undefined) devPatch.portfolio_url = data.portfolioUrl;
  if (data.githubUrl !== undefined) devPatch.github_url = data.githubUrl;
  if (data.linkedinUrl !== undefined) devPatch.linkedin_url = data.linkedinUrl;
  if (data.technicalSkills !== undefined) devPatch.technical_skills = techJson;
  if (data.professionalSkills !== undefined) devPatch.professional_skills = professionalSkills;
  if (data.experience !== undefined) devPatch.work_history = workHistoryJson;
  if (data.education !== undefined) devPatch.education = data.education;
  if (data.certifications !== undefined) devPatch.certifications = certifications;
  if (data.pricingPreference !== undefined) {
    devPatch.pricing_models = data.pricingPreference ? [data.pricingPreference] : [];
  }
  if (data.workTypes !== undefined) devPatch.work_types = workTypes;
  if (data.preferredDuration !== undefined) {
    devPatch.preferred_project_duration = data.preferredDuration || null;
  }

  const { error: devErr } = await auth.supabase
    .from('developer_profiles')
    .upsert(devPatch);

  if (devErr) {
    return NextResponse.json(
      { ok: false, error: 'Could not save developer profile details.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      normalized: {
        technicalSkills: { languages, frameworks, databases, tools },
        professionalSkills,
        workTypes,
        certifications,
        githubUrl: data.githubUrl ?? null,
        linkedinUrl: data.linkedinUrl ?? null,
        portfolioUrl: data.portfolioUrl ?? null,
      },
    },
    { status: 200, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
