import { NextResponse, type NextRequest } from 'next/server';
import { requireApiAuth } from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { apiError } from '@/lib/security/errors';
import {
  formatZodErrors,
  portfolioCreateSchema,
  portfolioUpdateSchema,
  uuidSchema,
} from '@/lib/validation/api-schemas';

/**
 * Hardened CRUD API for the authenticated Developer's own `public.portfolio_projects`.
 * Developers may ONLY create, update, or delete projects where `developer_id = auth.uid()`.
 */
export async function GET() {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from('portfolio_projects')
    .select('*')
    .eq('developer_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error) return apiError(500, 'INTERNAL_ERROR', error.message);

  return NextResponse.json({ ok: true, projects: data ?? [] }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
  }

  const parsed = portfolioCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(422, 'VALIDATION_ERROR', 'Invalid portfolio project data.', {
      details: formatZodErrors(parsed.error),
    });
  }

  const p = parsed.data;
  const { data, error } = await auth.supabase
    .from('portfolio_projects')
    .insert({
      developer_id: auth.user.id,
      title: p.title,
      category: p.category,
      short_description: p.description,
      overview: p.overview ?? p.description,
      contribution: p.contribution,
      technologies: p.technologies,
      cover_image_url: p.coverImageUrl || null,
      live_url: p.liveUrl || null,
      github_url: p.githubUrl || null,
    })
    .select()
    .single();

  if (error || !data) {
    return apiError(500, 'INTERNAL_ERROR', error?.message || 'Unable to create project.');
  }

  return NextResponse.json({ ok: true, project: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, 'BAD_REQUEST', 'Invalid JSON request body.');
  }

  const parsed = portfolioUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(422, 'VALIDATION_ERROR', 'Invalid portfolio project update.', {
      details: formatZodErrors(parsed.error),
    });
  }

  const p = parsed.data;
  const { data, error } = await auth.supabase
    .from('portfolio_projects')
    .update({
      title: p.title,
      category: p.category,
      short_description: p.description,
      overview: p.overview ?? p.description,
      contribution: p.contribution,
      technologies: p.technologies,
      cover_image_url: p.coverImageUrl || null,
      live_url: p.liveUrl || null,
      github_url: p.githubUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', p.id)
    .eq('developer_id', auth.user.id)
    .select()
    .single();

  if (error || !data) {
    return apiError(404, 'NOT_FOUND', 'Portfolio project not found or access denied.');
  }

  return NextResponse.json({ ok: true, project: data }, { status: 200 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAuth(['developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  const idParsed = uuidSchema.safeParse(new URL(request.url).searchParams.get('id') ?? '');
  if (!idParsed.success) {
    return apiError(400, 'BAD_REQUEST', 'A valid portfolio project ID is required.');
  }

  const { error } = await auth.supabase
    .from('portfolio_projects')
    .delete()
    .eq('id', idParsed.data)
    .eq('developer_id', auth.user.id);

  if (error) return apiError(500, 'INTERNAL_ERROR', error.message);

  return NextResponse.json({ ok: true }, { status: 200 });
}
