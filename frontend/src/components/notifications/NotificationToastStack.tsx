'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Inbox, Info, MessageSquare, X } from 'lucide-react';

export interface NotificationToastItem {
  id: string;
  type: 'new_message' | 'project_request' | string;
  title: string;
  description: string;
  href: string;
  createdAt: number;
}

interface NotificationToastStackProps {
  toasts: NotificationToastItem[];
  onDismiss: (id: string) => void;
  onRead?: (id: string) => void;
}

function ToastCard({
  toast,
  onDismiss,
  onRead,
}: {
  toast: NotificationToastItem;
  onDismiss: (id: string) => void;
  onRead?: (id: string) => void;
}) {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  const dismiss = () => {
    setExiting(true);
    window.setTimeout(() => onDismiss(toast.id), 200);
  };

  useEffect(() => {
    const timer = window.setTimeout(dismiss, 6200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  const isMessage = toast.type === 'new_message';
  const Icon = isMessage ? MessageSquare : toast.type === 'project_request' ? Inbox : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => {
        onRead?.(toast.id);
        onDismiss(toast.id);
        if (toast.href) router.push(toast.href);
      }}
      className={`br-glass-toast w-full max-w-[340px] p-3.5 flex items-start gap-3 cursor-pointer pointer-events-auto ${
        exiting ? 'br-glass-toast-exit' : 'br-glass-toast-enter'
      }`}
    >
      <span
        className={`w-9 h-9 rounded-[11px] grid place-items-center shrink-0 mt-0.5 ${
          isMessage
            ? 'bg-[#14B8A6]/15 text-[#0f766e] dark:bg-[#14B8A6]/20 dark:text-[#2dd4bf]'
            : 'bg-[#2563EB]/14 text-[#2563EB] dark:bg-[#2563EB]/25 dark:text-[#60a5fa]'
        }`}
      >
        <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
      </span>

      <div className="min-w-0 flex-1 pr-1">
        <p className="text-[13.5px] font-semibold leading-snug br-glass-title truncate">
          {toast.title}
        </p>
        <p className="text-[12.5px] leading-relaxed br-glass-muted mt-0.5 line-clamp-2">
          {toast.description}
        </p>
      </div>

      <button
        type="button"
        aria-label="Close notification"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className="w-6 h-6 rounded-[7px] grid place-items-center shrink-0 br-glass-close cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function NotificationToastStack({
  toasts,
  onDismiss,
  onRead,
}: NotificationToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Live notifications"
      className="fixed top-[72px] sm:top-[78px] inset-x-2 sm:left-auto sm:right-4 z-[950] flex flex-col items-center sm:items-end gap-2.5 pointer-events-none"
    >
      {toasts.slice(0, 4).map((toast) => (
        <ToastCard
          key={toast.id}
          toast={toast}
          onDismiss={onDismiss}
          onRead={onRead}
        />
      ))}
    </div>
  );
}
