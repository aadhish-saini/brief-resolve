'use client';

import React, { useMemo, useState } from 'react';
import {
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Info,
  Link2,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import type { DevFileItem } from '@/types/developer-workspace';
import { ListSkeleton } from '@/components/ui/LoadingPrimitives';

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
  const { files, projects, loading, searchQuery, setSearchQuery, addDeveloperFile } =
    useDeveloperWorkspace();

  const [originFilter, setOriginFilter] = useState<'all' | 'client' | 'developer'>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<DevFileItem['type'] | 'ALL'>('ALL');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'name'>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<DevFileItem['type']>('PDF');
  const [newProjectId, setNewProjectId] = useState(projects[0]?.id ?? '');
  const [newUrl, setNewUrl] = useState('');
  const [newSize, setNewSize] = useState('1.2 MB');
  const [formError, setFormError] = useState<string | null>(null);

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

  function handleAddFile(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter a file name.');
      return;
    }
    const proj = projects.find((p) => p.id === newProjectId) ?? projects[0];
    if (!proj) {
      setFormError('Please select a project.');
      return;
    }
    addDeveloperFile({
      name: newName.trim(),
      type: newType,
      sizeLabel: newSize.trim() || 'Metadata only',
      projectId: proj.id,
      projectName: proj.title,
      url: newUrl.trim() || null,
    });
    setNewName('');
    setNewUrl('');
    setNewSize('1.2 MB');
    setFormError(null);
    setModalOpen(false);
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
            setModalOpen(true);
          }}
          className="dev-btn dev-blue h-[38px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log File Metadata
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="shrink-0 dev-box p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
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
                className={`dev-btn h-[32px] px-3 text-[12.5px] font-medium ${
                  originFilter === id ? 'dev-blue' : 'dev-soft'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#475467]">
            <Info className="w-3.5 h-3.5 text-[#1457e6]" />
            Direct downloads activate when a storage URL is attached.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#475467] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files..."
              className="w-full dev-input !h-[36px] !pl-9 text-[13px]"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className="dev-select !h-[36px] text-[13px]"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DevFileItem['type'] | 'ALL')}
            aria-label="Filter by file type"
            className="dev-select !h-[36px] text-[13px]"
          >
            {FILE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL' ? 'All File Types' : t}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'name')}
            aria-label="Sort files"
            className="dev-select !h-[36px] text-[13px]"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="name">Sort: Name (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Scrollable Table / List */}
      <div className="flex-1 min-h-0 dev-box overflow-hidden flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto dev-scroll">
          {loading && files.length === 0 ? (
            <ListSkeleton rows={6} />
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="w-8 h-8 text-[#667085] mx-auto mb-2" />
              <h2 className="text-[15px] font-semibold text-[#101828]">No files found</h2>
              <p className="text-[13px] text-[#475467] mt-1">
                Try adjusting your filters or log metadata for a deliverable file.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[720px]">
              <thead className="sticky top-0 bg-[#f8fbff] border-b border-[#dbe8f6] z-10">
                <tr className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#667085]">
                  <th className="px-4 py-3">File Name</th>
                  <th className="px-4 py-3">Origin</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dbe8f6] text-[13px]">
                {filtered.map((file) => (
                  <tr key={file.id} className="hover:bg-[#eef6fe]/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-[8px] bg-[#e1eefe] grid place-items-center shrink-0">
                          <FileTypeIcon type={file.type} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#101828] truncate max-w-[260px]">
                            {file.name}
                          </p>
                          <p className="text-[11.5px] text-[#667085]">
                            {file.type} · {file.sizeLabel}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          file.origin === 'client'
                            ? 'bg-[#d6ecfa] text-[#1457e6]'
                            : 'bg-[#e6f9ed] text-[#15803d]'
                        }`}
                      >
                        {file.origin === 'client' ? 'Received from Client' : 'Uploaded by Me'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#344054] font-medium">{file.projectName}</td>
                    <td className="px-4 py-3 text-[#475467]">{file.uploadedBy}</td>
                    <td className="px-4 py-3 text-[#475467]">{file.uploadDate}</td>
                    <td className="px-4 py-3 text-right">
                      {file.url ? (
                        <a
                          href={file.url}
                          download={file.name}
                          target="_blank"
                          rel="noreferrer"
                          className="dev-btn dev-soft h-[30px] px-2.5 text-[12px] font-medium inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </a>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[#f1f5f9] text-[#64748b] px-2.5 py-1 text-[11.5px] font-medium">
                          Storage URL pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Add File Metadata Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0b2545]/45 backdrop-blur-[3px] grid place-items-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleAddFile}
            onClick={(e) => e.stopPropagation()}
            className="dev-modal w-full max-w-[480px] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#dbe8f6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#2f6bff]" />
                <h2 className="text-[16px] font-bold text-[#101828]">Log File Metadata</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="dev-btn w-8 h-8 grid place-items-center"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-[13px]">
              {formError && (
                <p className="rounded-[8px] border border-[#f5c2c7] bg-[#fdf0f2] px-3 py-2 text-[#b42318]">
                  {formError}
                </p>
              )}

              <div>
                <label className="block font-medium text-[#101828] mb-1">File Name *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. API_Integration_Notes_v2.pdf"
                  className="w-full dev-input !h-[38px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#101828] mb-1">File Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as DevFileItem['type'])}
                    className="w-full dev-select !h-[38px]"
                  >
                    {FILE_TYPES.filter((t) => t !== 'ALL').map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Size Label</label>
                  <input
                    type="text"
                    value={newSize}
                    onChange={(e) => setNewSize(e.target.value)}
                    placeholder="e.g. 2.4 MB"
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#101828] mb-1">Project *</label>
                <select
                  value={newProjectId}
                  onChange={(e) => setNewProjectId(e.target.value)}
                  className="w-full dev-select !h-[38px]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#101828] mb-1">
                  External / Storage URL (optional)
                </label>
                <input
                  type="url"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full dev-input !h-[38px]"
                />
                <p className="text-[11.5px] text-[#667085] mt-1">
                  Leave empty to save as metadata only until Supabase Storage buckets are enabled.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#dbe8f6] bg-[#f8fbff] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="dev-btn dev-soft h-[36px] px-4 text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="dev-btn dev-blue h-[36px] px-4 text-[13px] font-medium"
              >
                Save Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
