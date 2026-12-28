import { NextResponse, type NextRequest } from 'next/server';
import { STORAGE_BUCKET, requireApiAuth } from '@/lib/supabase/api-auth';
import { uuidSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/files/[fileId]/download
 * Verifies the caller is authorized via RLS and redirects to a short-lived signed URL
 * (private storage bucket — never exposes public URLs).
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { fileId } = await context.params;
  if (!uuidSchema.safeParse(fileId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid file ID.' }, { status: 400 });
  }
  const { data: doc, error } = await auth.supabase
    .from('project_documents')
    .select('id, storage_path, file_name')
    .eq('id', fileId)
    .maybeSingle();

  if (error || !doc) {
    return NextResponse.json(
      { ok: false, error: 'File not found or access denied.' },
      { status: 404 }
    );
  }

  const { data: signed, error: signErr } = await auth.supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(doc.storage_path, 120, { download: doc.file_name });

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json(
      { ok: false, error: signErr?.message || 'Unable to generate download link.' },
      { status: 500 }
    );
  }

  return NextResponse.redirect(signed.signedUrl);
}
