import { NextResponse, type NextRequest } from 'next/server';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { STORAGE_BUCKET, requireApiAuth } from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

export const runtime = 'nodejs';

/**
 * DELETE /api/files/[fileId]
 * Deletes a file only if the caller uploaded it or owns the associated project.
 * Deletes DB metadata only after checking authorization, and cleans up the storage object.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.mutation, auth.user.id);
  if (limited) return limited;

  const { fileId } = await context.params;
  if (!uuidSchema.safeParse(fileId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid file ID.' }, { status: 400 });
  }

  const { data: doc, error: fetchErr } = await auth.supabase
    .from('project_documents')
    .select('id, project_id, uploaded_by, storage_path')
    .eq('id', fileId)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json({ ok: false, error: 'Could not look up file.' }, { status: 500 });
  }
  if (!doc) {
    return NextResponse.json({ ok: false, error: 'File not found.' }, { status: 404 });
  }

  let isProjectOwner = false;
  if (doc.project_id) {
    const { data: proj } = await auth.supabase
      .from('projects')
      .select('client_id')
      .eq('id', doc.project_id)
      .maybeSingle();
    isProjectOwner = proj?.client_id === auth.user.id;
  }

  if (doc.uploaded_by !== auth.user.id && !isProjectOwner) {
    return NextResponse.json(
      { ok: false, error: 'You do not have permission to delete this file.' },
      { status: 403 }
    );
  }

  const { error: deleteErr } = await auth.supabase
    .from('project_documents')
    .delete()
    .eq('id', fileId);

  if (deleteErr) {
    return NextResponse.json({ ok: false, error: 'Could not delete file record.' }, { status: 500 });
  }

  if (doc.storage_path) {
    await auth.supabase.storage.from(STORAGE_BUCKET).remove([doc.storage_path]).catch(() => {});
  }

  return NextResponse.json({ ok: true, id: fileId }, { status: 200 });
}
