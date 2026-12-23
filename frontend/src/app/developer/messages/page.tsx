'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCheck,
  FolderKanban,
  Info,
  Loader2,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';

function DeveloperMessagesContent() {
  const searchParams = useSearchParams();
  const requestedConvId = searchParams.get('conversationId') || '';

  const { conversations, loading, sendMessage, markConversationRead } =
    useDeveloperWorkspace();

  const [selectedId, setSelectedId] = useState<string>(requestedConvId);
  const [search, setSearch] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'project' | 'general'>('all');
  const [showDetails, setShowDetails] = useState(false);

  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (requestedConvId && conversations.some((c) => c.id === requestedConvId)) {
      setSelectedId(requestedConvId);
      markConversationRead(requestedConvId);
    } else if (!selectedId && conversations[0]) {
      setSelectedId(conversations[0].id);
    }
  }, [requestedConvId, conversations, selectedId, markConversationRead]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      const scopeOk =
        filterScope === 'all' ||
        (filterScope === 'project' ? Boolean(c.projectId) : !c.projectId);
      const qOk =
        !q ||
        c.clientName.toLowerCase().includes(q) ||
        (c.projectName?.toLowerCase().includes(q) ?? false);
      return scopeOk && qOk;
    });
  }, [conversations, search, filterScope]);

  const activeThread =
    conversations.find((c) => c.id === selectedId) ?? filteredThreads[0] ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread?.id, activeThread?.messages.length]);

  function handleSelect(id: string) {
    setSelectedId(id);
    markConversationRead(id);
  }

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeThread || (!draft.trim() && !attachment) || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await sendMessage(activeThread.id, draft, attachment);
      setDraft('');
      setAttachment(undefined);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 xl:gap-[14px] overflow-hidden">
      {/* Compact Header */}
      <div className="shrink-0 flex flex-wrap items-end justify-between gap-2 px-0.5">
        <div className="dev-ui-noselect">
          <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
            Messages
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Collaborate with clients on requirements, deliverables, and change requests.
          </p>
        </div>

        <span className="dev-ui-noselect inline-flex items-center gap-1.5 rounded-full bg-[#e6f9ed] border border-[#22C55E]/40 text-[#15803d] px-3 py-1 text-[11.5px] font-medium">
          <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
          Supabase Realtime connected
        </span>
      </div>

      {sendError && (
        <div
          role="alert"
          className="shrink-0 rounded-[10px] border border-[#f5c2c7] bg-[#fdf0f2] px-3.5 py-2 text-[12.5px] text-[#b42318] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="truncate">{sendError}</span>
        </div>
      )}

      {/* Main Fixed-Viewport Chat Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 dev-box overflow-hidden">
        {/* Left Conversation List */}
        <aside className="lg:col-span-4 min-h-0 max-h-[220px] lg:max-h-none border-b lg:border-b-0 lg:border-r border-[#dbe8f6] flex flex-col overflow-hidden">
          <div className="shrink-0 p-3 border-b border-[#dbe8f6] flex flex-col gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#475467] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full dev-input !h-[36px] !pl-9"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['project', 'Project Chats'],
                  ['general', 'General'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterScope(id)}
                  className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                    filterScope === id
                      ? 'bg-[#2f6bff] text-white'
                      : 'bg-[#e1eefe] text-[#344054] hover:bg-[#d3e6fd]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto dev-scroll divide-y divide-[#dbe8f6]">
            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-[13px] text-[#475467]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2f6bff]" />
                Loading conversations...
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="p-8 text-center">
                <MessageSquare className="w-6 h-6 text-[#667085] mx-auto mb-1.5" />
                <p className="text-[13px] font-medium text-[#101828]">No conversations found</p>
                <p className="text-[12px] text-[#475467] mt-0.5">
                  Client conversations will appear here when a client messages you.
                </p>
              </div>
            ) : (
              filteredThreads.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1];
                const isSelected = activeThread?.id === conv.id;
                const isProjectChat = Boolean(conv.projectId);

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelect(conv.id)}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#e1eefe]' : 'hover:bg-[#eef6fe]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <span className="w-10 h-10 rounded-full bg-[#2f6bff] text-white text-[12px] font-semibold grid place-items-center">
                        {conv.clientInitials}
                      </span>
                      <span
                        className="absolute right-0 bottom-0 w-2.5 h-2.5 rounded-full border-2 border-[#f4f9fe]"
                        style={{ backgroundColor: '#12b76a' }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[#101828] truncate">
                          {conv.clientName}
                        </span>
                        <span className="text-[11px] text-[#667085] shrink-0">
                          {conv.lastTimestamp}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-[1px] text-[10.5px] font-medium truncate max-w-full ${
                            isProjectChat
                              ? 'bg-[#d6ecfa] text-[#1457e6]'
                              : 'bg-[#e6f9ed] text-[#079455]'
                          }`}
                        >
                          {isProjectChat ? (
                            <>
                              <FolderKanban className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{conv.projectName}</span>
                            </>
                          ) : (
                            'General Chat'
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-[12px] text-[#475467] truncate">
                          {lastMsg?.text ?? 'No messages yet.'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#f0282d] text-white text-[10px] font-semibold grid place-items-center shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Conversation Panel */}
        <section className="lg:col-span-8 h-full min-h-0 flex flex-col overflow-hidden relative">
          {loading && requestedConvId ? (
            <div className="flex-1 grid place-items-center p-8 text-center">
              <div className="inline-flex items-center gap-2 text-[13.5px] text-[#475467]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2f6bff]" />
                Opening conversation...
              </div>
            </div>
          ) : !activeThread ? (
            <div className="flex-1 grid place-items-center p-8 text-center">
              <div>
                <MessageSquare className="w-9 h-9 text-[#98a2b3] mx-auto mb-2" />
                <p className="text-[15px] font-semibold text-[#101828]">
                  Select a conversation
                </p>
                <p className="text-[13px] text-[#475467] mt-1">
                  Pick a client thread from the left panel to view messages.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Pinned Chat Header */}
              <div className="shrink-0 h-[62px] px-4 sm:px-5 border-b border-[#dbe8f6] bg-[#f8fbff] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-[#a445dc] text-white text-[12px] font-semibold grid place-items-center shrink-0">
                    {activeThread.clientInitials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-[#101828] truncate leading-tight">
                      {activeThread.clientName}
                    </p>
                    <p className="text-[12px] text-[#475467] truncate">
                      {activeThread.projectId
                        ? `Project: ${activeThread.projectName}`
                        : 'General conversation'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {activeThread.projectId && (
                    <Link
                      href={`/developer/projects/${activeThread.projectId}`}
                      className="hidden sm:inline-flex items-center h-8 px-3 rounded-[8px] dev-soft text-[12px] font-medium whitespace-nowrap"
                    >
                      Open Workspace
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowDetails((d) => !d)}
                    aria-label="Conversation details"
                    className={`dev-btn h-8 px-2.5 text-[12px] font-medium inline-flex items-center gap-1 ${
                      showDetails ? 'dev-blue' : 'dev-soft'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Details</span>
                  </button>
                </div>
              </div>

              {/* Message History + optional Details Pane */}
              <div className="flex-1 min-h-0 flex overflow-hidden">
                <div className="flex-1 min-h-0 overflow-y-auto dev-scroll p-4 sm:p-5 flex flex-col gap-3">
                  {activeThread.messages.length === 0 ? (
                    <p className="text-[13.5px] text-[#667085] text-center my-auto">
                      No messages yet. Start the discussion below.
                    </p>
                  ) : (
                    activeThread.messages.map((msg) => {
                      const isDev = msg.sender === 'developer';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col max-w-[82%] ${
                            isDev ? 'self-end items-end' : 'self-start items-start'
                          }`}
                        >
                          <div
                            className={`rounded-[14px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                              isDev
                                ? 'bg-[#2f6bff] text-white'
                                : 'bg-[#e8f4fc] border border-[#d3e2f3] text-[#101828]'
                            }`}
                          >
                            <p>{msg.text}</p>
                            {msg.attachmentName && (
                              <p className="mt-1.5 text-[11.5px] opacity-90 inline-flex items-center gap-1">
                                <Paperclip className="w-3 h-3" />
                                {msg.attachmentName}
                              </p>
                            )}
                          </div>
                          <span className="mt-1 text-[11px] text-[#667085] inline-flex items-center gap-1">
                            {msg.timestamp}
                            {isDev && <CheckCheck className="w-3 h-3 text-[#14B8A6]" />}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {showDetails && (
                  <aside className="hidden md:flex w-[240px] shrink-0 border-l border-[#dbe8f6] bg-[#f8fbff] p-4 flex-col gap-3 overflow-y-auto dev-scroll">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[13px] font-bold text-[#101828]">
                        Conversation Details
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowDetails(false)}
                        className="dev-btn w-6 h-6 grid place-items-center"
                        aria-label="Close details"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[12.5px] text-[#344054] space-y-2.5">
                      <div>
                        <span className="block text-[11px] text-[#667085] uppercase">Client</span>
                        <span className="font-semibold text-[#101828]">
                          {activeThread.clientName}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#667085] uppercase">Type</span>
                        <span>
                          {activeThread.projectId ? 'Project-Specific' : 'General Chat'}
                        </span>
                      </div>
                      {activeThread.projectId && (
                        <div>
                          <span className="block text-[11px] text-[#667085] uppercase">
                            Associated Project
                          </span>
                          <Link
                            href={`/developer/projects/${activeThread.projectId}`}
                            className="font-medium text-[#1457e6] hover:underline"
                          >
                            {activeThread.projectName}
                          </Link>
                        </div>
                      )}
                      <div>
                        <span className="block text-[11px] text-[#667085] uppercase">
                          Messages
                        </span>
                        <span>{activeThread.messages.length} total</span>
                      </div>
                    </div>
                  </aside>
                )}
              </div>

              {/* Pinned Composer */}
              <form
                onSubmit={handleSend}
                className="shrink-0 p-3 border-t border-[#dbe8f6] bg-[#f8fbff] flex items-center gap-2"
              >
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setAttachment(file.name);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Attach file metadata"
                  className="dev-btn dev-soft w-10 h-10 grid place-items-center shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    attachment
                      ? `Attached: ${attachment} — add a message...`
                      : 'Write a message to client...'
                  }
                  className="flex-1 min-w-0 dev-input !h-[40px]"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="dev-btn dev-blue h-10 px-4 text-[13px] font-medium inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function DeveloperMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-full dev-box grid place-items-center p-8 text-[13.5px] text-[#475467]">
          Loading messages...
        </div>
      }
    >
      <DeveloperMessagesContent />
    </Suspense>
  );
}
