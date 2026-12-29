'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Link2,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import type { DevFileItem } from '@/types/developer-workspace';
import { ButtonSpinner, ListSkeleton } from '@/components/ui/LoadingPrimitives';

const FILE_TYPES: Array<DevFileItem['type'] | 'ALL'> = [
  'ALL',
  'PDF',
  'DOCX',
  'IMAGE',
  'SPREADSHEET',
  'LINK',
  'OTHER',
];

function FileTypeIcon({ type }: { type: DevFileItem['type'] }) {
  switch (type) {
    case 'IMAGE':
      return <FileImage className="w-4 h-4 text-[#14B8A6]" />;
    case 'SPREADSHEET':
      return <FileSpreadsheet className="w-4 h-4 text-[#15803d]" />;
    case 'LINK':
      return <Link2 className="w-4 h-4 text-[#1457e6]" />;
    default:
      return <FileText className="w-4 h-4 text-[#2f6bff]" />;
  }
}

export default function DeveloperFilesPage() {
  const {
    files,
    projects,
    loading,
    searchQuery,
    setSearchQuery,
    uploadDeveloperFile,
    deleteDeveloperFile,
  } = useDeveloperWorkspace();

  const [originFilter, setOriginFilter] = useState<'all' | 'client' | 'developer'>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<DevFileItem['type'] | 'ALL'>('ALL');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'name'>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [newProjectId, setNewProjectId] = useState(projects[0]?.id ?? '');
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = files.filter((f) => {
      const originOk = originFilter === 'all' || f.origin === originFilter;
      const projOk = projectFilter === 'all' || f.projectId === projectFilter;
      const typeOk = typeFilter === 'ALL' || f.type === typeFilter;
      const qOk =
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.projectName.toLowerCase().includes(q) ||
        f.uploadedBy.toLowerCase().includes(q);
      return originOk && projOk && typeOk && qOk;
    });

    if (sortOrder === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortOrder === 'oldest') {
      return [...list].reverse();
    }
    return list;
  }, [files, searchQuery, originFilter, projectFilter, typeFilter, sortOrder]);

  function showToast(text: string, tone: 'ok' | 'err' = 'ok') {
    setToast({ tone, text });
    if (tone === 'ok') window.setTimeout(() => setToast(null), 2800);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (uploading) return;
    if (!selectedFile) {
      setFormError('Choose a file to upload.');
      return;
    }
    const targetProjectId = newProjectId || projects[0]?.id || '';
    if (!targetProjectId) {
      setFormError('Accept a project invitation before uploading deliverables.');
      return;
    }
    setUploading(true);
    setFormError(null);
    try {
      const res = await uploadDeveloperFile(selectedFile, targetProjectId);
      if (!res.ok) {
        setFormError(res.error || 'Could not upload file.');
        return;
      }
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setModalOpen(false);
      showToast('File uploaded and saved to Supabase Storage.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(fileId: string, fileName: string) {
    if (deletingId) return;
    setDeletingId(fileId);
    try {
      const res = await deleteDeveloperFile(fileId);
      if (!res.ok) {
        showToast(res.error || 'Could not delete file.', 'err');
      } else {
        showToast(`Deleted "${fileName}".`);
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-[14px] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-2.5 px-0.5">
        <div className="min-w-0">
          <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
            My Files
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Access client briefs, assets, and deliverables shared across your assigned projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewProjectId(projects[0]?.id ?? '');
            setFormError(null);
            setModalOpen(true);
          }}
          className="dev-btn dev-blue h-[38px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          Upload File
        </button>
      </div>

      {toast && (
        <div
          role={toast.tone === 'err' ? 'alert' : 'status'}
          className={`shrink-0 rounded-[12px] border px-4 py-2.5 text-[13px] flex items-center gap-2 ${
            toast.tone === 'err'
              ? 'border-[#f5332f]/50 bg-[#fdf0f2] text-[#b91c1c]'
              : 'border-[#22C55E]/40 bg-[#e6f9ed] text-[#15803d]'
          }`}
        >
          {toast.tone === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Filters Bar */}
      <div className="shrink-0 dev-box p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', 'All Files'],
              ['client', 'Received from Clients'],
              ['developer', 'Uploaded by Me'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setOriginFilter(id)}
              className={`h-8 px-3 rounded-[8px] text-[12.5px] border transition-colors cursor-pointer ${
                originFilter === id
                  ? 'bg-[#2f6bff] border-[#2f6bff] text-white font-medium'
                  : 'bg-[#f8fbff] border-[#d3e2f3] text-[#344054] hover:border-[#2f6bff]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="dev-files-search"
              name="fileSearch"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files..."
              aria-label="Filter files"
              className="w-full dev-input !h-[36px] !pl-9"
            />
          </div>

          <select
            id="dev-files-project"
            name="projectFilter"
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="dev-select !h-[36px]"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            id="dev-files-type"
            name="typeFilter"
            aria-label="Filter by file type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DevFileItem['type'] | 'ALL')}
            className="dev-select !h-[36px]"
          >
            {FILE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL' ? 'All File Types' : t}
              </option>
            ))}
          </select>

          <select
            id="dev-files-sort"
            name="sortOrder"
            aria-label="Sort files"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'name')}
            className="dev-select !h-[36px]"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* File List */}
      <div className="flex-1 min-h-0 overflow-y-auto dev-scroll pr-1 pb-4">
        {loading ? (
          <div className="dev-box p-5">
            <ListSkeleton rows={4} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="dev-box border border-dashed border-[#c3dceb] p-12 text-center">
            <FileText className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <h2 className="text-[15.5px] font-semibold text-[#101828]">No files found</h2>
            <p className="mt-1 text-[13.5px] text-[#475467]">
              {files.length === 0
                ? 'Upload a project deliverable or wait for a client to share files.'
                : 'Try adjusting your filters or search term.'}
            </p>
          </div>
        ) : (
          <div className="dev-box overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[#dbe8f6] text-[12.5px] text-[#667085]">
                  <th className="py-3 px-4 font-medium">File</th>
                  <th className="py-3 px-4 font-medium">Project</th>
                  <th className="py-3 px-4 font-medium">Uploaded By</th>
                  <th className="py-3 px-4 font-medium">Size</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3f8] text-[13.5px]">
                {filtered.map((file) => (
                  <tr key={file.id} className="hover:bg-[#f8fbff]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileTypeIcon type={file.type} />
                        <span className="font-medium text-[#101828] truncate max-w-[260px]">
                          {file.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#475467]">{file.projectName}</td>
                    <td className="py-3 px-4 text-[#475467]">{file.uploadedBy}</td>
                    <td className="py-3 px-4 text-[#475467] tabular-nums">{file.sizeLabel}</td>
                    <td className="py-3 px-4 text-[#667085] whitespace-nowrap">{file.uploadDate}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {file.url && (
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Download ${file.name}`}
                            className="dev-btn dev-soft h-8 px-2.5 text-[12px] inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </a>
                        )}
                        {file.origin === 'developer' && (
                          <button
                            type="button"
                            disabled={deletingId === file.id}
                            onClick={() => void handleDelete(file.id, file.name)}
                            aria-label={`Delete ${file.name}`}
                            className="dev-btn h-8 w-8 grid place-items-center disabled:opacity-50 cursor-pointer"
                            style={{ color: '#d92d20', background: '#fdf0f2', borderColor: '#f7caca' }}
                          >
                            {deletingId === file.id ? (
                              <ButtonSpinner className="w-3.5 h-3.5" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload File Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-upload-file-title"
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-[900] flex items-center justify-center p-4 bg-[#0b2940]/35 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[18px] bg-white border border-[#dbe8f6] p-6 shadow-xl"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 id="dev-upload-file-title" className="text-[17px] font-bold text-[#101828]">
                  Upload Project File
                </h2>
                <p className="text-[12.5px] text-[#475467]">
                  Files are validated and stored securely in private Supabase Storage (max 20 MB).
                </p>
              </div>
              <button
                type="button"
                aria-label="Close upload dialog"
                onClick={() => setModalOpen(false)}
                className="dev-btn w-8 h-8 grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-3 rounded-[10px] border border-[#f5332f]/50 bg-[#fdf0f2] px-3 py-2 text-[12.5px] text-[#b91c1c]"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleUpload} className="flex flex-col gap-3.5">
              <div>
                <label htmlFor="upload-project" className="block text-[12.5px] font-medium text-[#101828] mb-1">
                  Project
                </label>
                <select
                  id="upload-project"
                  name="projectId"
                  required
                  value={newProjectId}
                  onChange={(e) => setNewProjectId(e.target.value)}
                  className="w-full dev-select !h-[38px]"
                >
                  {projects.length === 0 ? (
                    <option value="">No assigned projects</option>
                  ) : (
                    projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="upload-file-input" className="block text-[12.5px] font-medium text-[#101828] mb-1">
                  File (PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, ZIP)
                </label>
                <input
                  id="upload-file-input"
                  ref={fileInputRef}
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[13px] text-[#344054]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="dev-btn dev-soft h-9 px-4 text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || projects.length === 0}
                  className="dev-btn dev-blue h-9 min-w-[118px] px-4 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {uploading ? <ButtonSpinner className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
                  <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
