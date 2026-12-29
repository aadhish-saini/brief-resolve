import { NextResponse, type NextRequest } from 'next/server';
import {
  ALLOWED_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  STORAGE_BUCKET,
  createServerNotification,
  isSchemaMissingError,
  requireApiAuth,
} from '@/lib/supabase/api-auth';
import { enforceRateLimit, RATE_LIMIT_RULES } from '@/lib/security/rate-limit';
import { sanitizeUploadFileName, verifyFileSignature } from '@/lib/security/file-validation';
import { uuidSchema } from '@/lib/validation/api-schemas';

/**
 * GET /api/files — Lists authorized file metadata for the caller (RLS enforced).
 * POST /api/files — Uploads a validated file (<=20MB, allowlisted MIME types) to private
 *                   Supabase Storage and records metadata in `public.project_documents`.
 */
export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get('projectId');
  const category = searchParams.get('category');

  if (projectId && !uuidSchema.safeParse(projectId).success) {
    return NextResponse.json({ ok: false, error: 'Invalid project ID.' }, { status: 400 });
  }

  try {
    let query = auth.supabase
      .from('project_documents')
      .select(
        'id, project_id, conversation_id, message_id, file_name, mime_type, size_bytes, file_category, uploaded_by, created_at'
      )
      .order('created_at', { ascending: false });

    if (projectId) query = query.eq('project_id', projectId);
    if (category) query = query.eq('file_category', category);

    const { data, error } = await query;
    if (error) {
      if (isSchemaMissingError(error)) {
        return NextResponse.json({ ok: true, schemaReady: false, files: [] }, { status: 200 });
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    const projIds = Array.from(new Set(rows.map((r) => r.project_id).filter(Boolean) as string[]));
    const uploaderIds = Array.from(
      new Set(rows.map((r) => r.uploaded_by).filter(Boolean) as string[])
    );

    const [{ data: projects }, { data: uploaders }] = await Promise.all([
      projIds.length
        ? auth.supabase.from('projects').select('id, name').in('id', projIds)
        : Promise.resolve({ data: [] }),
      uploaderIds.length
        ? auth.supabase.from('profiles').select('user_id, full_name').in('user_id', uploaderIds)
        : Promise.resolve({ data: [] }),
    ]);

    const projMap = new Map((projects ?? []).map((p) => [p.id, p.name]));
    const profMap = new Map((uploaders ?? []).map((p) => [p.user_id, p.full_name]));

    return NextResponse.json(
      {
        ok: true,
        schemaReady: true,
        files: rows.map((f) => ({
          ...f,
          projectName: f.project_id ? projMap.get(f.project_id) ?? 'Project' : 'Chat Attachment',
          uploadedByName: f.uploaded_by ? profMap.get(f.uploaded_by) ?? 'User' : 'Former User',
          downloadUrl: `/api/files/${f.id}/download`,
        })),
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to load files.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(['client', 'developer']);
  if (!auth.ok) return auth.response;

  const limited = await enforceRateLimit(request, RATE_LIMIT_RULES.upload, auth.user.id);
  if (limited) return limited;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const projectId = String(formData.get('projectId') ?? '').trim() || null;
    const conversationId = String(formData.get('conversationId') ?? '').trim() || null;
    const rawCategory = String(formData.get('category') ?? 'client_file');
    const fileCategory = ['client_file', 'deliverable', 'chat_attachment'].includes(rawCategory)
      ? rawCategory
      : auth.role === 'developer'
      ? 'deliverable'
      : 'client_file';

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: 'File is required.' }, { status: 400 });
    }

    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'File must be between 1 byte and 20 MB.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Unsupported file type. Allowed: PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG, and ZIP.',
        },
        { status: 400 }
      );
    }

    if (projectId && !uuidSchema.safeParse(projectId).success) {
      return NextResponse.json({ ok: false, error: 'Invalid project ID.' }, { status: 400 });
    }
    if (conversationId && !uuidSchema.safeParse(conversationId).success) {
      return NextResponse.json({ ok: false, error: 'Invalid conversation ID.' }, { status: 400 });
    }

    // Authorize project/conversation target before uploading
    let notifyRecipientId: string | null = null;
    let projectTitle = 'your project';

    if (projectId) {
      const { data: proj } = await auth.supabase
        .from('projects')
        .select('id, name, client_id, assigned_developer_id')
        .eq('id', projectId)
        .maybeSingle();
      if (!proj) {
        return NextResponse.json({ ok: false, error: 'Project not authorized.' }, { status: 403 });
      }
      projectTitle = proj.name;
      notifyRecipientId =
        proj.client_id === auth.user.id ? proj.assigned_developer_id : proj.client_id;
    } else if (conversationId) {
      const { data: conv } = await auth.supabase
        .from('conversations')
        .select('id, client_id, developer_id')
        .eq('id', conversationId)
        .maybeSingle();
      if (!conv || (conv.client_id !== auth.user.id && conv.developer_id !== auth.user.id)) {
        return NextResponse.json(
          { ok: false, error: 'Conversation not authorized.' },
          { status: 403 }
        );
      }
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!verifyFileSignature(bytes, file.type)) {
      return NextResponse.json(
        {
          ok: false,
          error: 'File contents do not match the declared file type.',
        },
        { status: 400 }
      );
    }

    const safeName = sanitizeUploadFileName(file.name);
    const folder = projectId ? `projects/${projectId}` : `conversations/${conversationId ?? 'misc'}`;
    const storagePath = `${folder}/${Date.now()}_${safeName}`;

    const { error: uploadErr } = await auth.supabase.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, bytes, { contentType: file.type, upsert: false });

    if (uploadErr) {
      return NextResponse.json({ ok: false, error: uploadErr.message }, { status: 500 });
    }

    const { data: doc, error: dbErr } = await auth.supabase
      .from('project_documents')
      .insert({
        project_id: projectId,
        conversation_id: conversationId,
        file_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        storage_path: storagePath,
        file_category: fileCategory,
        uploaded_by: auth.user.id,
      })
      .select()
      .single();

    if (dbErr || !doc) {
      // Remove orphaned storage object if metadata insert fails
      await auth.supabase.storage.from(STORAGE_BUCKET).remove([storagePath]).catch(() => {});
      return NextResponse.json(
        { ok: false, error: dbErr?.message || 'Unable to save file metadata.' },
        { status: 500 }
      );
    }

    if (notifyRecipientId) {
      await createServerNotification({
        userId: notifyRecipientId,
        type: 'file_uploaded',
        title: 'New File Uploaded',
        description: `${file.name} was added to "${projectTitle}".`,
        href:
          auth.role === 'client'
            ? '/developer/files'
            : projectId
            ? `/client/projects/${projectId}`
            : '/client/dashboard',
        projectId,
      });
    }

    return NextResponse.json(
      { ok: true, file: { ...doc, downloadUrl: `/api/files/${doc.id}/download` } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Unable to upload file.' },
      { status: 500 }
    );
  }
}
