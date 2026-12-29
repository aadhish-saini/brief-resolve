'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  FolderKanban,
  Info,
  Loader2,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { MessageStatusTicks } from '@/components/chat/MessageStatusTicks';
import { getMessageStatus } from '@/lib/chat/messages';

function DeveloperMessagesContent() {
  const searchParams = useSearchParams();
  const requestedConvId = searchParams.get('conversationId') || '';

  const {
    conversations,
    loading,
    realtimeStatus,
    messagesLoadingId,
    loadConversationMessages,
    sendMessage,
    retryMessage,
    markConversationRead,
  } = useDeveloperWorkspace();

  const [selectedId, setSelectedId] = useState<string>(requestedConvId);
  // Mobile WhatsApp-style navigation: start on chat list unless opened directly via ?conversationId=
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(Boolean(requestedConvId));
  const [mobileViewport, setMobileViewport] = useState<{ height: number; top: number } | null>(
    null
  );
  const [search, setSearch] = useState('');
  const [filterScope, setFilterScope] = useState<'all' | 'project' | 'general'>('all');
  const [showDetails, setShowDetails] = useState(false);

  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<string | undefined>();
  const [sendError, setSendError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastReadBatchRef = useRef<string>('');
  const prevThreadIdRef = useRef<string>('');
  const prevMsgCountRef = useRef<number>(0);

  // Pick initial or URL-requested thread without re-marking read on every render
  useEffect(() => {
    if (requestedConvId && conversations.some((c) => c.id === requestedConvId)) {
      setSelectedId(requestedConvId);
      setMobileChatOpen(true);
    } else if (!selectedId && conversations[0]) {
      setSelectedId(conversations[0].id);
    }
  }, [requestedConvId, conversations, selectedId]);

  // Keep mobile full-screen conversation sized to visualViewport so soft keyboard never hides composer
  useEffect(() => {
    if (!mobileChatOpen || typeof window === 'undefined' || !window.visualViewport) {
      setMobileViewport(null);
      return;
    }

    const vv = window.visualViewport;
    const sync = () => {
      if (window.innerWidth >= 1024) {
        setMobileViewport(null);
        return;
      }
      setMobileViewport({ height: vv.height, top: vv.offsetTop });
    };

    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [mobileChatOpen]);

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

  // Fetch recent message page whenever active conversation changes (never reloads whole chat)
  useEffect(() => {
    if (!activeThread?.id) return;
    void loadConversationMessages(activeThread.id);
  }, [activeThread?.id, loadConversationMessages]);

  // Batch & mark incoming messages as read ONLY when conversation is active AND tab is visible
  const flushVisibleReadReceipts = useCallback(() => {
    if (!activeThread) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && !mobileChatOpen) {
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }

    const unreadIds = activeThread.messages
      .filter((m) => m.sender !== 'developer' && !m.readAt && !m.id.startsWith('tmp-'))
      .map((m) => m.id);

    if (unreadIds.length === 0) {
      if (activeThread.unreadCount > 0 && activeThread.messagesLoaded) {
        void markConversationRead(activeThread.id);
      }
      return;
    }

    const batchKey = `${activeThread.id}:${unreadIds.join(',')}`;
    if (lastReadBatchRef.current === batchKey) return;
    lastReadBatchRef.current = batchKey;

    void markConversationRead(activeThread.id, unreadIds);
  }, [activeThread, markConversationRead, mobileChatOpen]);

  useEffect(() => {
    flushVisibleReadReceipts();
    const handleVisibilityOrFocus = () => flushVisibleReadReceipts();
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [flushVisibleReadReceipts]);

  // Scroll to bottom when switching threads or when a new message arrives at the end
  useEffect(() => {
    if (!activeThread) return;
    const isNewThread = prevThreadIdRef.current !== activeThread.id;
    const msgCount = activeThread.messages.length;
    const container = scrollContainerRef.current;
    const nearBottom = container
      ? container.scrollHeight - container.scrollTop - container.clientHeight < 180
      : true;

    if (isNewThread || (msgCount > prevMsgCountRef.current && nearBottom)) {
      bottomRef.current?.scrollIntoView({
        behavior: isNewThread ? 'auto' : 'smooth',
        block: 'end',
      });
    }

    prevThreadIdRef.current = activeThread.id;
    prevMsgCountRef.current = msgCount;
  }, [activeThread?.id, activeThread?.messages.length]);

  function handleSelect(id: string) {
    lastReadBatchRef.current = '';
    setSelectedId(id);
    setMobileChatOpen(true);
    setSendError(null);
  }

  function handleMobileBack() {
    setMobileChatOpen(false);
    setShowDetails(false);
  }

  async function handleLoadEarlier() {
    if (!activeThread?.oldestCursor || messagesLoadingId === activeThread.id) return;
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;

    await loadConversationMessages(activeThread.id, { before: activeThread.oldestCursor });

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop = container.scrollHeight - prevScrollHeight;
      }
    });
  }

  function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeThread || (!draft.trim() && !attachment)) return;

    const textToSend = draft;
    const attachmentToSend = attachment;

    // Clear composer immediately for instant WhatsApp-like feel
    setDraft('');
    setAttachment(undefined);
    setSendError(null);
    if (fileRef.current) fileRef.current.value = '';

    // Optimistically renders synchronously; persists asynchronously
    void sendMessage(activeThread.id, textToSend, attachmentToSend).then(() => {
      // Errors are surfaced inline on the message bubble with a Retry action
    });

    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }

  const statusMeta =
    realtimeStatus === 'connected'
      ? {
          label: 'Supabase Realtime connected',
          className: 'bg-[#e6f9ed] border-[#22C55E]/40 text-[#15803d]',
          dot: 'bg-[#22C55E]',
        }
      : realtimeStatus === 'offline'
      ? {
          label: 'Offline — messages will retry',
          className: 'bg-[#fdf0f2] border-[#f5c2c7] text-[#b42318]',
          dot: 'bg-[#f04438]',
        }
      : {
          label: realtimeStatus === 'reconnecting' ? 'Reconnecting...' : 'Connecting...',
          className: 'bg-[#fef6e6] border-[#f7d794] text-[#b54708]',
          dot: 'bg-[#f79009]',
        };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 xl:gap-[14px] overflow-hidden">
      {/* Compact Header (hidden on mobile when a conversation is open full-screen) */}
      <div
        className={`shrink-0 flex-wrap items-end justify-between gap-2 px-0.5 ${
          mobileChatOpen ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="dev-ui-noselect">
          <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
            Messages
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Collaborate with clients on requirements, deliverables, and change requests.
          </p>
        </div>

        <span
          className={`dev-ui-noselect inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium ${statusMeta.className}`}
        >
          <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
          {statusMeta.label}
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
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 dev-box overflow-hidden">
        {/* Left Conversation List (full height on mobile when no chat is open; hidden when chat is open) */}
        <aside
          className={`lg:col-span-4 min-h-0 lg:border-r border-[#dbe8f6] flex-col overflow-hidden ${
            mobileChatOpen ? 'hidden lg:flex' : 'flex flex-1 lg:flex-none'
          }`}
        >
          <div className="shrink-0 p-3 border-b border-[#dbe8f6] flex flex-col gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#475467] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="dev-chat-search"
                name="conversationSearch"
                type="search"
                aria-label="Search conversations"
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
            {loading && conversations.length === 0 ? (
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
                const previewText = lastMsg?.text ?? conv.lastMessagePreview ?? 'No messages yet.';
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
                        <p className="text-[12px] text-[#475467] truncate">{previewText}</p>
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

        {/* Right Conversation Panel (full-screen overlay on mobile when active; unchanged split-pane on lg+) */}
        <section
          style={
            mobileChatOpen && mobileViewport
              ? { height: `${mobileViewport.height}px`, top: `${mobileViewport.top}px` }
              : undefined
          }
          className={`lg:col-span-8 min-h-0 flex-col overflow-hidden relative ${
            mobileChatOpen
              ? 'flex max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:z-50 max-lg:h-[100dvh] max-lg:w-full max-lg:bg-[#f4f9fe] lg:h-full'
              : 'hidden lg:flex lg:h-full'
          }`}
        >
          {loading && conversations.length === 0 && requestedConvId ? (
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
              <div className="shrink-0 h-[62px] px-3 sm:px-5 border-b border-[#dbe8f6] bg-[#f8fbff] flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={handleMobileBack}
                    aria-label="Back to conversations"
                    className="lg:hidden dev-btn dev-soft w-9 h-9 grid place-items-center shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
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
                    className={`hidden md:inline-flex dev-btn h-8 px-2.5 text-[12px] font-medium items-center gap-1 ${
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
                <div
                  ref={scrollContainerRef}
                  className="flex-1 min-h-0 overflow-y-auto dev-scroll p-4 sm:p-5 flex flex-col gap-3"
                >
                  {activeThread.hasMore && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={handleLoadEarlier}
                        disabled={messagesLoadingId === activeThread.id}
                        className="h-7 px-3 rounded-full bg-[#e8f4fc] hover:bg-[#d6ecfa] border border-[#d3e2f3] text-[11.5px] font-medium text-[#1457e6] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {messagesLoadingId === activeThread.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : null}
                        Load earlier messages
                      </button>
                    </div>
                  )}

                  {!activeThread.messagesLoaded &&
                  messagesLoadingId === activeThread.id &&
                  activeThread.messages.length === 0 ? (
                    <div className="my-auto flex items-center justify-center gap-2 text-[13px] text-[#475467]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#2f6bff]" />
                      Loading messages...
                    </div>
                  ) : activeThread.messages.length === 0 ? (
                    <p className="text-[13.5px] text-[#667085] text-center my-auto">
                      No messages yet. Start the discussion below.
                    </p>
                  ) : (
                    activeThread.messages.map((msg) => {
                      const isDev = msg.sender === 'developer';
                      const status = getMessageStatus(msg);
                      return (
                        <div
                          key={msg.clientMessageId || msg.id}
                          className={`flex flex-col max-w-[82%] ${
                            isDev ? 'self-end items-end' : 'self-start items-start'
                          }`}
                        >
                          <div
                            className={`rounded-[14px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                              isDev
                                ? status === 'failed'
                                  ? 'bg-[#b42318] text-white'
                                  : status === 'sending'
                                  ? 'bg-[#2f6bff]/85 text-white'
                                  : 'bg-[#2f6bff] text-white'
                                : 'bg-[#e8f4fc] border border-[#d3e2f3] text-[#101828]'
                            }`}
                          >
                            <p className="break-words">{msg.text}</p>
                            {msg.attachmentName && (
                              <p className="mt-1.5 text-[11.5px] opacity-90 inline-flex items-center gap-1">
                                <Paperclip className="w-3 h-3" />
                                {msg.attachmentName}
                              </p>
                            )}
                          </div>
                          <span className="mt-1 text-[11px] text-[#667085] inline-flex items-center gap-1">
                            {status === 'failed' ? (
                              <>
                                <span className="text-[#b42318]">
                                  {msg.errorMessage || 'Failed to send'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void retryMessage(
                                      activeThread.id,
                                      msg.clientMessageId || msg.id
                                    )
                                  }
                                  className="inline-flex items-center gap-0.5 text-[#2f6bff] font-medium hover:underline cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Retry
                                </button>
                              </>
                            ) : (
                              <>
                                {msg.timestamp}
                                {isDev && <MessageStatusTicks status={status} />}
                              </>
                            )}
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
                        <span>{activeThread.messages.length} loaded</span>
                      </div>
                    </div>
                  </aside>
                )}
              </div>

              {/* Pinned Composer */}
              <form
                onSubmit={handleSend}
                className="shrink-0 p-2.5 sm:p-3 max-lg:pb-[max(0.625rem,env(safe-area-inset-bottom))] border-t border-[#dbe8f6] bg-[#f8fbff] flex items-center gap-2"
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
                  onFocus={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      window.setTimeout(() => {
                        bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
                      }, 150);
                    }
                  }}
                  placeholder={
                    attachment
                      ? `Attached: ${attachment} — add a message...`
                      : 'Write a message to client...'
                  }
                  className="flex-1 min-w-0 dev-input !h-[40px] max-sm:!text-[16px]"
                />
                <button
                  type="submit"
                  className="dev-btn dev-blue h-10 px-4 text-[13px] font-medium inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-4 h-4" />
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
