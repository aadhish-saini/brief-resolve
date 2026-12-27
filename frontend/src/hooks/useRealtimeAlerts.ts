'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createSupabaseBrowserClient, getBrowserWorkspaceUser, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  isNotificationAllowedForRole,
  playNotificationSound,
  registerNotificationAudioUnlock,
} from '@/lib/notifications/sound';
import type { NotificationToastItem } from '@/components/notifications/NotificationToastStack';

export interface LiveNotificationEntry {
  id: string;
  type: string;
  title: string;
  description: string;
  href: string;
  unread: boolean;
  createdAt: string;
}

function isActivelyViewingConversation(role: 'client' | 'developer', conversationId: string | null): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (document.visibilityState !== 'visible') return false;
  const expectedPath = role === 'client' ? '/client/messages' : '/developer/messages';
  if (!window.location.pathname.startsWith(expectedPath)) return false;
  if (!conversationId) return false;
  const params = new URLSearchParams(window.location.search);
  const current = params.get('conversationId');
  return current === conversationId;
}

/**
 * Shared role-filtered real-time notification hook used by ClientDashboardShell.
 * - Strictly enforces role filtering (`client` => `new_message` ONLY).
 * - Seeds seen IDs from initial load so historical rows never trigger sound or toasts.
 * - Never notifies the sender about their own messages.
 * - Suppresses toast pop-ups when the user is actively viewing that exact conversation.
 */
export function useClientRealtimeAlerts() {
  const [userId, setUserId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<LiveNotificationEntry[]>([]);
  const [toasts, setToasts] = useState<NotificationToastItem[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const recentToastAtRef = useRef<Map<string, number>>(new Map());
  const initializedRef = useRef(false);

  const shouldSuppressDuplicateToast = useCallback((bucketKey: string): boolean => {
    const now = Date.now();
    const last = recentToastAtRef.current.get(bucketKey) ?? 0;
    if (now - last < 3500) return true;
    recentToastAtRef.current.set(bucketKey, now);
    return false;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((item: NotificationToastItem) => {
    setToasts((prev) => {
      if (prev.some((t) => t.id === item.id)) return prev;
      return [item, ...prev].slice(0, 4);
    });
  }, []);

  const loadNotifications = useCallback(async (isInitial = false) => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        notifications?: LiveNotificationEntry[];
      };
      if (!res.ok || !json.ok || !Array.isArray(json.notifications)) return;

      const filtered = json.notifications.filter((n) =>
        isNotificationAllowedForRole('client', n.type)
      );

      if (isInitial || !initializedRef.current) {
        for (const n of filtered) seenIdsRef.current.add(n.id);
        initializedRef.current = true;
      }

      setNotifications(filtered);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadUnreadCount = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as {
        conversations?: Array<{ unreadCount?: number }>;
      };
      if (Array.isArray(json.conversations)) {
        const sum = json.conversations.reduce(
          (acc, c) => acc + Number(c.unreadCount ?? 0),
          0
        );
        setUnreadMessages(sum);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    const cleanupAudio = registerNotificationAudioUnlock();
    if (!isSupabaseConfigured()) return cleanupAudio;

    let active = true;
    const supabase = createSupabaseBrowserClient();

    getBrowserWorkspaceUser(supabase).then(({ data }) => {
      if (!active || !data.user) return;
      setUserId(data.user.id);
    });

    void loadNotifications(true);
    void loadUnreadCount();

    return () => {
      active = false;
      cleanupAudio();
    };
  }, [loadNotifications, loadUnreadCount]);

  useEffect(() => {
    if (!isSupabaseConfigured() || !userId) return;
    const supabase = createSupabaseBrowserClient();
    const senderNameCache = new Map<string, string>();

    const resolveSenderName = async (senderId: string | null): Promise<string> => {
      if (!senderId) return 'Developer';
      const cached = senderNameCache.get(senderId);
      if (cached) return cached;
      try {
        const { data } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('user_id', senderId)
          .maybeSingle();
        const name = data?.full_name?.trim() || 'Developer';
        senderNameCache.set(senderId, name);
        return name;
      } catch {
        return 'Developer';
      }
    };

    const channel = supabase
      .channel(`client-alerts-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            notification_type?: string;
            title?: string;
            description?: string;
            href?: string;
            related_conversation_id?: string | null;
            read_at?: string | null;
            created_at?: string;
          };
          if (!row.id) return;
          // Clients ONLY receive new_message notifications (never project_request)
          if (!isNotificationAllowedForRole('client', row.notification_type)) return;
          if (seenIdsRef.current.has(row.id)) return;
          seenIdsRef.current.add(row.id);

          const entry: LiveNotificationEntry = {
            id: row.id,
            type: row.notification_type || 'new_message',
            title: row.title || 'New Message',
            description: row.description || '',
            href: row.href || '/client/messages',
            unread: !row.read_at,
            createdAt: row.created_at || new Date().toISOString(),
          };

          setNotifications((prev) => {
            if (prev.some((n) => n.id === entry.id)) return prev;
            return [entry, ...prev].slice(0, 40);
          });

          if (
            !isActivelyViewingConversation('client', row.related_conversation_id ?? null) &&
            !shouldSuppressDuplicateToast(`msg-conv:${row.related_conversation_id ?? row.id}`)
          ) {
            pushToast({
              id: entry.id,
              type: entry.type,
              title: entry.title,
              description: entry.description,
              href: entry.href,
              createdAt: Date.now(),
            });
            playNotificationSound(`notif:${entry.id}`);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const row = payload.new as {
            id?: string;
            conversation_id?: string;
            sender_id?: string | null;
            body?: string;
          };
          if (!row.id || !row.conversation_id) return;
          // Never notify sender about their own message
          if (row.sender_id === userId) return;

          const dedupeKey = `msg:${row.id}`;
          if (seenIdsRef.current.has(dedupeKey)) return;
          seenIdsRef.current.add(dedupeKey);

          void loadUnreadCount();

          if (isActivelyViewingConversation('client', row.conversation_id)) {
            return;
          }

          if (shouldSuppressDuplicateToast(`msg-conv:${row.conversation_id}`)) {
            return;
          }

          const senderName = await resolveSenderName(row.sender_id ?? null);
          const preview = (row.body || '').slice(0, 72);
          pushToast({
            id: dedupeKey,
            type: 'new_message',
            title: 'New Message',
            description: `You have received a new message from ${senderName}: ${preview}`,
            href: `/client/messages?conversationId=${encodeURIComponent(row.conversation_id)}`,
            createdAt: Date.now(),
          });
          playNotificationSound(dedupeKey);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        () => {
          void loadUnreadCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, pushToast, loadUnreadCount, shouldSuppressDuplicateToast]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
    if (!id.startsWith('msg:')) {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      }).catch(() => {});
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  }, []);

  return {
    userId,
    notifications,
    unreadNotifs: notifications.filter((n) => n.unread).length,
    unreadMessages,
    toasts,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
  };
}
