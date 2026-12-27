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
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import { MessageStatusTicks } from '@/components/chat/MessageStatusTicks';
import {
  applyReceiptPatch,
  createClientMessageId,
  formatChatTime,
  getMessageStatus,
  mergeChatMessages,
  normalizeChatMessage,
  type ChatMessageRecord,
  type RawMessageRow,
} from '@/lib/chat/messages';

type RealtimeState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

interface LiveConversation {
  id: string;
  otherUserId: string | null;
  otherName: string;
  otherInitials: string;
  otherAvatarUrl?: string | null;
  projectId: string | null;
  projectName: string | null;
  unreadCount: number;
  undeliveredCount?: number;
  lastMessagePreview: string;
  lastTimestamp: string;
  messagesLoaded?: boolean;
  hasMore?: boolean;
  oldestCursor?: string | null;
  messages: ChatMessageRecord[];
}

function sortThreads(list: LiveConversation[]): LiveConversation[] {
  return [...list].sort(
    (a, b) => (Date.parse(b.lastTimestamp) || 0) - (Date.parse(a.lastTimestamp) || 0)
  );
}

function ClientChatContent() {
  const searchParams = useSearchParams();
  const requestedConvId = searchParams.get('conversationId') || '';

  const [loading, setLoading] = useState(true);
  const [messagesLoadingId, setMessagesLoadingId] = useState<string | null>(null);
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [threads, setThreads] = useState<LiveConversation[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeState>('connecting');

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
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const selectedIdRef = useRef<string>(requestedConvId);
  const threadsRef = useRef<LiveConversation[]>([]);
  const pendingDeliveredRef = useRef<Map<string, Set<string>>>(new Map());
  const deliveredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReadBatchRef = useRef<string>('');
  const hadConnectedRef = useRef(false);
  const prevThreadIdRef = useRef<string>('');
  const prevMsgCountRef = useRef<number>(0);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  const flushDeliveredAcks = useCallback(async () => {
    if (deliveredTimerRef.current) {
      clearTimeout(deliveredTimerRef.current);
      deliveredTimerRef.current = null;
    }

    const snapshot = Array.from(pendingDeliveredRef.current.entries());
    pendingDeliveredRef.current.clear();

    await Promise.all(
      snapshot.map(async ([convId, idSet]) => {
        const messageIds = Array.from(idSet);
        if (messageIds.length === 0) return;
        try {
          await fetch(`/api/conversations/${convId}/messages`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delivered', messageIds }),
          });
        } catch {
          // Will be retried on next reconnect/sync
        }
      })
    );
  }, []);

  const acknowledgeDelivered = useCallback(
    async (conversationId: string, messageIds?: string[]) => {
      if (!conversationId) return;
      if (!messageIds || messageIds.length === 0) {
        try {
          await fetch(`/api/conversations/${conversationId}/messages`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delivered' }),
          });
        } catch {
          // Non-fatal
        }
        return;
      }

      const existing = pendingDeliveredRef.current.get(conversationId) ?? new Set<string>();
      for (const id of messageIds) {
        if (!id.startsWith('tmp-')) existing.add(id);
      }
      pendingDeliveredRef.current.set(conversationId, existing);

      if (!deliveredTimerRef.current) {
        deliveredTimerRef.current = setTimeout(() => {
          void flushDeliveredAcks();
        }, 80);
      }
    },
    [flushDeliveredAcks]
  );

  useEffect(() => {
    return () => {
      if (deliveredTimerRef.current) clearTimeout(deliveredTimerRef.current);
    };
  }, []);

  const loadConversations = useCallback(
    async (preferredId?: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch('/api/conversations', { cache: 'no-store' });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          schemaReady?: boolean;
          conversations?: Array<Partial<LiveConversation> & { id: string }>;
          error?: string;
        };

        if (!res.ok || !payload.ok) {
          if (!silent) {
            setLiveError(payload.error || 'Unable to load conversations from server.');
            setThreads([]);
          }
          return;
        }

        const rawList = Array.isArray(payload.conversations) ? payload.conversations : [];
        setLiveError(payload.schemaReady === false ? payload.error || null : null);

        // Preserve any loaded thread messages & optimistic pending messages
        setThreads((prev) => {
          const prevMap = new Map(prev.map((t) => [t.id, t]));
          const next = rawList.map((c) => {
            const existing = prevMap.get(c.id);
            const undeliveredCount = Number(c.undeliveredCount ?? 0);
            if (undeliveredCount > 0) {
              void acknowledgeDelivered(c.id);
            }
            return {
              id: c.id,
              otherUserId: c.otherUserId ?? existing?.otherUserId ?? null,
              otherName: c.otherName ?? existing?.otherName ?? 'Developer',
              otherInitials: c.otherInitials ?? existing?.otherInitials ?? 'DV',
              otherAvatarUrl: c.otherAvatarUrl ?? existing?.otherAvatarUrl ?? null,
              projectId: c.projectId ?? null,
              projectName: c.projectName ?? null,
              unreadCount: Number(c.unreadCount ?? 0),
              undeliveredCount,
              lastMessagePreview: c.lastMessagePreview ?? existing?.lastMessagePreview ?? '',
              lastTimestamp: c.lastTimestamp ?? existing?.lastTimestamp ?? '',
              messagesLoaded: existing?.messagesLoaded ?? false,
              hasMore: existing?.hasMore ?? false,
              oldestCursor: existing?.oldestCursor ?? null,
              messages: existing?.messages ?? [],
            };
          });
          return sortThreads(next);
        });

        const targetId = preferredId || selectedIdRef.current;
        if (targetId && rawList.some((t) => t.id === targetId)) {
          setSelectedId(targetId);
        } else if (!selectedIdRef.current && rawList[0]) {
          setSelectedId(rawList[0].id);
        }
      } catch (err) {
        if (!silent) {
          setLiveError(err instanceof Error ? err.message : 'Network error loading conversations.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [acknowledgeDelivered]
  );

  const loadConversationMessages = useCallback(
    async (
      conversationId: string,
      opts?: { before?: string; after?: string; force?: boolean }
    ) => {
      if (!conversationId) return;
      const existing = threadsRef.current.find((t) => t.id === conversationId);
      if (!opts?.before && !opts?.after && !opts?.force && existing?.messagesLoaded) {
        return;
      }

      if (!opts?.after) setMessagesLoadingId(conversationId);

      try {
        const params = new URLSearchParams({ limit: '50' });
        if (opts?.before) params.set('before', opts.before);
        if (opts?.after) params.set('after', opts.after);

        const res = await fetch(
          `/api/conversations/${conversationId}/messages?${params.toString()}`,
          { cache: 'no-store' }
        );
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          hasMore?: boolean;
          oldestCursor?: string | null;
          messages?: RawMessageRow[];
        };
        if (!res.ok || !payload.ok || !Array.isArray(payload.messages)) return;

        const normalized = payload.messages.map((m) =>
          normalizeChatMessage(m, liveUserId)
        );

        const undeliveredIds = normalized
          .filter((m) => !m.isMine && !m.deliveredAt)
          .map((m) => m.id);
        if (undeliveredIds.length > 0) {
          void acknowledgeDelivered(conversationId, undeliveredIds);
        }

        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== conversationId) return t;
            const merged = mergeChatMessages(t.messages, normalized);
            const lastMsg = merged[merged.length - 1];
            return {
              ...t,
              messagesLoaded: true,
              hasMore: opts?.after ? t.hasMore : Boolean(payload.hasMore),
              oldestCursor: opts?.after
                ? t.oldestCursor
                : payload.oldestCursor ?? t.oldestCursor ?? null,
              lastMessagePreview: lastMsg?.text ?? t.lastMessagePreview,
              lastTimestamp: lastMsg?.createdAt ?? t.lastTimestamp,
              messages: merged,
            };
          })
        );
      } finally {
        setMessagesLoadingId((cur) => (cur === conversationId ? null : cur));
      }
    },
    [liveUserId, acknowledgeDelivered]
  );

  const markConversationRead = useCallback(async (conversationId: string, messageIds?: string[]) => {
    const nowIso = new Date().toISOString();
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== conversationId) return t;
        const targetIds =
          messageIds && messageIds.length > 0
            ? messageIds
            : t.messages.filter((m) => !m.isMine && !m.readAt).map((m) => m.id);
        const updatedMessages =
          targetIds.length > 0
            ? applyReceiptPatch(t.messages, targetIds, {
                readAt: nowIso,
                deliveredAt: nowIso,
              })
            : t.messages;
        const remainingUnread =
          messageIds && messageIds.length > 0
            ? Math.max(0, t.unreadCount - messageIds.length)
            : 0;
        return {
          ...t,
          unreadCount: remainingUnread,
          messages: updatedMessages,
        };
      })
    );

    await fetch(`/api/conversations/${conversationId}/messages`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        messageIds && messageIds.length > 0
          ? { action: 'read', messageIds }
          : { action: 'read' }
      ),
    }).catch(() => {});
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
    void init();
    return () => {
      active = false;
    };
  }, [requestedConvId, loadConversations]);

  // Sync selection when URL ?conversationId= changes after load
  useEffect(() => {
    if (requestedConvId && threads.some((t) => t.id === requestedConvId)) {
      setSelectedId(requestedConvId);
      setMobileChatOpen(true);
    }
  }, [requestedConvId, threads]);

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

  // Supabase Realtime subscription for messages (INSERT + UPDATE receipts) with reconnect sync
  useEffect(() => {
    if (!isSupabaseConfigured() || !liveUserId) return;
    const supabase = createSupabaseBrowserClient();

    const channel = supabase
      .channel(`client-messages-${liveUserId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as RawMessageRow;
          const convId = row.conversation_id;
          if (!convId) return;

          const normalized = normalizeChatMessage(row, liveUserId);
          const known = threadsRef.current.some((t) => t.id === convId);

          if (!known) {
            void loadConversations(undefined, true);
            if (!normalized.isMine) {
              void acknowledgeDelivered(convId, [normalized.id]);
            }
            return;
          }

          // Acknowledge delivery immediately upon receiving message on client
          if (!normalized.isMine) {
            void acknowledgeDelivered(convId, [normalized.id]);
          }

          setThreads((prev) => {
            const isActiveAndVisible =
              selectedIdRef.current === convId &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'visible';

            const updated = prev.map((t) => {
              if (t.id !== convId) return t;
              const alreadyExists = t.messages.some(
                (m) =>
                  m.id === normalized.id ||
                  (Boolean(normalized.clientMessageId) &&
                    m.clientMessageId === normalized.clientMessageId)
              );
              const merged = mergeChatMessages(t.messages, [normalized]);
              const lastMsg = merged[merged.length - 1];

              return {
                ...t,
                lastMessagePreview: lastMsg?.text ?? normalized.text,
                lastTimestamp: lastMsg?.createdAt ?? normalized.createdAt,
                unreadCount:
                  !normalized.isMine && !alreadyExists && !isActiveAndVisible
                    ? t.unreadCount + 1
                    : t.unreadCount,
                messages: merged,
              };
            });

            return sortThreads(updated);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as RawMessageRow;
          const convId = row.conversation_id;
          if (!convId || !row.id) return;

          setThreads((prev) =>
            prev.map((t) => {
              if (t.id !== convId) return t;
              const updatedMessages = applyReceiptPatch(t.messages, [row.id], {
                deliveredAt: row.delivered_at ?? null,
                readAt: row.read_at ?? null,
              });
              if (updatedMessages === t.messages) return t;
              return { ...t, messages: updatedMessages };
            })
          );
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
          if (hadConnectedRef.current) {
            void loadConversations(undefined, true);
            if (selectedIdRef.current) {
              void loadConversationMessages(selectedIdRef.current, { force: true });
            }
          }
          hadConnectedRef.current = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('reconnecting');
        } else if (status === 'CLOSED') {
          setRealtimeStatus('offline');
        }
      });

    const handleOnline = () => {
      setRealtimeStatus('reconnecting');
      void loadConversations(undefined, true);
      if (selectedIdRef.current) {
        void loadConversationMessages(selectedIdRef.current, { force: true });
      }
    };
    const handleOffline = () => setRealtimeStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      supabase.removeChannel(channel);
    };
  }, [liveUserId, acknowledgeDelivered, loadConversations, loadConversationMessages]);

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

  // Load recent page when switching conversation
  useEffect(() => {
    if (!activeThread?.id) return;
    void loadConversationMessages(activeThread.id);
  }, [activeThread?.id, loadConversationMessages]);

  // Mark incoming messages read ONLY when conversation is active AND tab is visible
  const flushVisibleReadReceipts = useCallback(() => {
    if (!activeThread) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && !mobileChatOpen) {
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }

    const unreadIds = activeThread.messages
      .filter((m) => !m.isMine && !m.readAt && !m.id.startsWith('tmp-'))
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

  // Scroll to bottom when switching threads or when a new message arrives near bottom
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
    setLiveError(null);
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

  const persistMessage = useCallback(
    async (
      conversationId: string,
      rawText: string,
      attachmentName?: string,
      existingClientMessageId?: string
    ) => {
      const trimmed = rawText.trim();
      if (!trimmed && !attachmentName) return;

      const bodyText = trimmed || `Shared file: ${attachmentName}`;
      const clientMessageId = existingClientMessageId || createClientMessageId();
      const tempId = `tmp-${clientMessageId}`;
      const nowIso = new Date().toISOString();

      const optimistic: ChatMessageRecord = {
        id: tempId,
        conversationId,
        clientMessageId,
        senderId: liveUserId,
        isMine: true,
        text: bodyText,
        attachmentName,
        sentAt: null,
        deliveredAt: null,
        readAt: null,
        createdAt: nowIso,
        localStatus: 'sending',
      };

      // 1. Optimistic UI update immediately
      setThreads((prev) =>
        sortThreads(
          prev.map((t) => {
            if (t.id !== conversationId) return t;
            return {
              ...t,
              messagesLoaded: true,
              lastMessagePreview: bodyText,
              lastTimestamp: nowIso,
              messages: mergeChatMessages(t.messages, [optimistic]),
            };
          })
        )
      );

      requestAnimationFrame(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      });

      // 2. Persist asynchronously without blocking composer
      try {
        const res = await fetch(`/api/conversations/${conversationId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            clientMessageId,
            attachmentName: attachmentName ?? null,
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: RawMessageRow;
          error?: string;
        };

        if (!res.ok || !payload.ok || !payload.message) {
          throw new Error(payload.error || 'Unable to send message.');
        }

        const persisted = normalizeChatMessage(payload.message, liveUserId);
        if (!persisted.clientMessageId) {
          persisted.clientMessageId = clientMessageId;
        }

        setThreads((prev) =>
          sortThreads(
            prev.map((t) => {
              if (t.id !== conversationId) return t;
              const merged = mergeChatMessages(t.messages, [persisted]);
              const lastMsg = merged[merged.length - 1];
              return {
                ...t,
                lastMessagePreview: lastMsg?.text ?? persisted.text,
                lastTimestamp: lastMsg?.createdAt ?? persisted.createdAt,
                messages: merged,
              };
            })
          )
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Failed to send';
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== conversationId) return t;
            return {
              ...t,
              messages: t.messages.map((m) =>
                m.clientMessageId === clientMessageId || m.id === tempId
                  ? { ...m, localStatus: 'failed' as const, errorMessage: errMsg }
                  : m
              ),
            };
          })
        );
      }
    },
    [liveUserId]
  );

  function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeThread || (!draft.trim() && !attachment)) return;

    const textToSend = draft;
    const attachmentToSend = attachment;

    setDraft('');
    setAttachment(undefined);
    setLiveError(null);
    if (fileRef.current) fileRef.current.value = '';

    void persistMessage(activeThread.id, textToSend, attachmentToSend);
  }

  function handleRetry(msg: ChatMessageRecord) {
    if (!activeThread) return;
    const textToSend =
      msg.attachmentName && msg.text.startsWith('Shared file: ') ? '' : msg.text;
    void persistMessage(
      activeThread.id,
      textToSend,
      msg.attachmentName,
      msg.clientMessageId ?? undefined
    );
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
            Chat
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Discuss requirements, updates, and project changes directly with developers.
          </p>
        </div>

        <span
          className={`dev-ui-noselect inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium ${statusMeta.className}`}
        >
          <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
          {statusMeta.label}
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
            {loading && threads.length === 0 ? (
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
                          {formatChatTime(conv.lastTimestamp)}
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
          {loading && threads.length === 0 && requestedConvId ? (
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
                      No messages yet. Say hello to start collaborating.
                    </p>
                  ) : (
                    activeThread.messages.map((msg) => {
                      const status = getMessageStatus(msg);
                      return (
                        <div
                          key={msg.clientMessageId || msg.id}
                          className={`flex flex-col max-w-[82%] ${
                            msg.isMine ? 'self-end items-end' : 'self-start items-start'
                          }`}
                        >
                          <div
                            className={`rounded-[14px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                              msg.isMine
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
                                  onClick={() => handleRetry(msg)}
                                  className="inline-flex items-center gap-0.5 text-[#2f6bff] font-medium hover:underline cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Retry
                                </button>
                              </>
                            ) : (
                              <>
                                {formatChatTime(msg.createdAt)}
                                {msg.isMine && <MessageStatusTicks status={status} />}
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
                        <span>{activeThread.messages.length} loaded</span>
                      </div>
                    </div>
                  </aside>
                )}
              </div>

              {/* Pinned Message Input */}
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
                  aria-label="Attach file"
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
                      : 'Write a message...'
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
