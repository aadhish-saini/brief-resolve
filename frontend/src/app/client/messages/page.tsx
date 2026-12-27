'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';

interface LiveChatMessage {
  id: string;
  senderId: string | null;
  isMine: boolean;
  text: string;
  createdAt: string;
  attachmentName?: string;
}

interface LiveConversation {
  id: string;
  otherUserId: string | null;
  otherName: string;
  otherInitials: string;
  otherAvatarUrl?: string | null;
  projectId: string | null;
  projectName: string | null;
  unreadCount: number;
  lastMessagePreview: string;
  lastTimestamp: string;
  messages: LiveChatMessage[];
}

function formatTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function ClientChatContent() {
  const searchParams = useSearchParams();
  const requestedConvId = searchParams.get('conversationId') || '';

  const [loading, setLoading] = useState(true);
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [threads, setThreads] = useState<LiveConversation[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string>(requestedConvId);
  const [search, setSearch] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'project' | 'general'>('all');
  const [showDetails, setShowDetails] = useState(false);

  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<string | undefined>();
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef<string>(requestedConvId);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadConversations = useCallback(async (preferredId?: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/conversations', { cache: 'no-store' });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        schemaReady?: boolean;
        conversations?: LiveConversation[];
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setLiveError(payload.error || 'Unable to load conversations from server.');
        setThreads([]);
        return;
      }

      const list = Array.isArray(payload.conversations) ? payload.conversations : [];
      setThreads(list);
      setLiveError(payload.schemaReady === false ? payload.error || null : null);

      const targetId = preferredId || selectedIdRef.current;
      if (targetId && list.some((t) => t.id === targetId)) {
        setSelectedId(targetId);
      } else if (!selectedIdRef.current && list[0]) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Network error loading conversations.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load authenticated user ID + real conversations
  useEffect(() => {
    let active = true;
    async function init() {
      if (isSupabaseConfigured()) {
        try {
          const supabase = createSupabaseBrowserClient();
          const {
            data: { user },
          } = await getBrowserWorkspaceUser(supabase);
          if (active && user) setLiveUserId(user.id);
        } catch {
          // Handled by API 401 response
        }
      }
      if (active) await loadConversations(requestedConvId);
    }
    init();
    return () => {
      active = false;
    };
  }, [requestedConvId, loadConversations]);

  // Sync selection whenever URL ?conversationId= changes after load
  useEffect(() => {
    if (requestedConvId && threads.some((t) => t.id === requestedConvId)) {
      setSelectedId(requestedConvId);
      fetch(`/api/conversations/${requestedConvId}/messages`, { method: 'PATCH' }).catch(() => {});
      setThreads((prev) =>
        prev.map((t) => (t.id === requestedConvId ? { ...t, unreadCount: 0 } : t))
      );
    }
  }, [requestedConvId, threads.length]);

  // Supabase Realtime subscription for incoming messages across ALL caller threads
  useEffect(() => {
    if (!isSupabaseConfigured() || !liveUserId) return;
    const supabase = createSupabaseBrowserClient();

    const channel = supabase
      .channel(`client-messages-${liveUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as {
            id: string;
            conversation_id: string;
            sender_id: string | null;
            body: string;
            attachment_name?: string | null;
            created_at: string;
          };

          setThreads((prev) => {
            const exists = prev.some((t) => t.id === row.conversation_id);
            if (!exists) {
              // New conversation started externally — refresh list from server
              loadConversations();
              return prev;
            }

            const isActive = selectedIdRef.current === row.conversation_id;
            const isMine = row.sender_id === liveUserId;

            const updated = prev.map((t) => {
              if (t.id !== row.conversation_id) return t;
              if (t.messages.some((m) => m.id === row.id)) return t;

              return {
                ...t,
                lastMessagePreview: row.body,
                lastTimestamp: row.created_at,
                unreadCount: isActive || isMine ? t.unreadCount : t.unreadCount + 1,
                messages: [
                  ...t.messages,
                  {
                    id: row.id,
                    senderId: row.sender_id,
                    isMine,
                    text: row.body,
                    createdAt: row.created_at,
                    attachmentName: row.attachment_name ?? undefined,
                  },
                ],
              };
            });

            return [...updated].sort(
              (a, b) =>
                new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
            );
          });

          // Mark read immediately if incoming message belongs to the currently open thread
          if (selectedIdRef.current === row.conversation_id && row.sender_id !== liveUserId) {
            fetch(`/api/conversations/${row.conversation_id}/messages`, {
              method: 'PATCH',
            }).catch(() => {});
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [liveUserId, loadConversations]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      const scopeOk =
        filterScope === 'all' ||
        (filterScope === 'project' ? Boolean(t.projectId) : !t.projectId);
      const qOk =
        !q ||
        t.otherName.toLowerCase().includes(q) ||
        (t.projectName?.toLowerCase().includes(q) ?? false);
      return scopeOk && qOk;
    });
  }, [threads, search, filterScope]);

  const activeThread =
    threads.find((t) => t.id === selectedId) ?? filteredThreads[0] ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread?.id, activeThread?.messages.length]);

  function handleSelect(id: string) {
    setSelectedId(id);
    setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)));
    fetch(`/api/conversations/${id}/messages`, { method: 'PATCH' }).catch(() => {});
  }

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeThread || (!draft.trim() && !attachment) || sending) return;

    const messageText = draft.trim() || `Shared file: ${attachment}`;
    setSending(true);
    setLiveError(null);

    try {
      const res = await fetch(`/api/conversations/${activeThread.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: messageText,
          attachmentName: attachment ?? null,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: {
          id: string;
          sender_id: string | null;
          body: string;
          attachment_name?: string | null;
          created_at: string;
        };
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.message) {
        setLiveError(payload.error || 'Unable to send message.');
        return;
      }

      const saved = payload.message;
      setThreads((prev) =>
        [
          ...prev.map((t) => {
            if (t.id !== activeThread.id) return t;
            if (t.messages.some((m) => m.id === saved.id)) return t;
            return {
              ...t,
              lastMessagePreview: saved.body,
              lastTimestamp: saved.created_at,
              messages: [
                ...t.messages,
                {
                  id: saved.id,
                  senderId: saved.sender_id,
                  isMine: true,
                  text: saved.body,
                  createdAt: saved.created_at,
                  attachmentName: saved.attachment_name ?? undefined,
                },
              ],
            };
          }),
        ].sort(
          (a, b) => new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
        )
      );

      setDraft('');
      setAttachment(undefined);
    } catch (err) {
      setLiveError(err instanceof Error ? err.message : 'Unable to send message.');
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
            Chat
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Discuss requirements, updates, and project changes directly with developers.
          </p>
        </div>

        <span className="dev-ui-noselect inline-flex items-center gap-1.5 rounded-full bg-[#e6f9ed] border border-[#22C55E]/40 text-[#15803d] px-3 py-1 text-[11.5px] font-medium">
          <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
          Supabase Realtime connected
        </span>
      </div>

      {liveError && (
        <div
          role="alert"
          className="shrink-0 rounded-[10px] border border-[#f5c2c7] bg-[#fdf0f2] px-3.5 py-2 text-[12.5px] text-[#b42318] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="truncate">{liveError}</span>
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
                  Message a developer from the Developers marketplace to start chatting.
                </p>
              </div>
            ) : (
              filteredThreads.map((conv) => {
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
                      {conv.otherAvatarUrl ? (
                        <img
                          src={conv.otherAvatarUrl}
                          alt={conv.otherName}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <span className="w-10 h-10 rounded-full bg-[#2f6bff] text-white text-[12px] font-semibold grid place-items-center">
                          {conv.otherInitials}
                        </span>
                      )}
                      <span
                        className="absolute right-0 bottom-0 w-2.5 h-2.5 rounded-full border-2 border-[#f4f9fe]"
                        style={{ backgroundColor: '#12b76a' }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[#101828] truncate">
                          {conv.otherName}
                        </span>
                        <span className="text-[11px] text-[#667085] shrink-0">
                          {formatTime(conv.lastTimestamp)}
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
                          {conv.lastMessagePreview || 'No messages yet.'}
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
                  Pick a project thread or general chat from the left panel.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Pinned Chat Header */}
              <div className="shrink-0 h-[62px] px-4 sm:px-5 border-b border-[#dbe8f6] bg-[#f8fbff] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {activeThread.otherAvatarUrl ? (
                    <img
                      src={activeThread.otherAvatarUrl}
                      alt={activeThread.otherName}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-[#a445dc] text-white text-[12px] font-semibold grid place-items-center shrink-0">
                      {activeThread.otherInitials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-[#101828] truncate leading-tight">
                      {activeThread.otherName}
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
                      href={`/client/projects/${activeThread.projectId}`}
                      className="hidden sm:inline-flex items-center h-8 px-3 rounded-[8px] dev-soft text-[12px] font-medium whitespace-nowrap"
                    >
                      Open Project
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
                      No messages yet. Say hello to start collaborating.
                    </p>
                  ) : (
                    activeThread.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col max-w-[82%] ${
                          msg.isMine ? 'self-end items-end' : 'self-start items-start'
                        }`}
                      >
                        <div
                          className={`rounded-[14px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                            msg.isMine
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
                          {formatTime(msg.createdAt)}
                          {msg.isMine && <CheckCheck className="w-3 h-3 text-[#14B8A6]" />}
                        </span>
                      </div>
                    ))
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
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[12.5px] text-[#344054] space-y-2.5">
                      <div>
                        <span className="block text-[11px] text-[#667085] uppercase">
                          Developer
                        </span>
                        <span className="font-semibold text-[#101828]">
                          {activeThread.otherName}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[#667085] uppercase">
                          Conversation Type
                        </span>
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
                            href={`/client/projects/${activeThread.projectId}`}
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

              {/* Pinned Message Input */}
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
                  aria-label="Attach file"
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
                      : 'Write a message...'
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

export default function ClientChatPage() {
  return (
    <Suspense
      fallback={
        <div className="h-full dev-box grid place-items-center p-8 text-[13.5px] text-[#475467]">
          Loading chat...
        </div>
      }
    >
      <ClientChatContent />
    </Suspense>
  );
}
