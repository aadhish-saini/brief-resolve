'use client';

import React, { useEffect, useState } from 'react';
import {
  isNotificationSoundEnabled,
  setNotificationSoundEnabled,
} from '@/lib/notifications/sound';

export function NotificationSoundToggle({
  onChange,
}: {
  onChange?: (enabled: boolean) => void;
}) {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(isNotificationSoundEnabled());
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') setEnabled(detail);
    };
    window.addEventListener('br-sound-pref-changed', handler);
    return () => window.removeEventListener('br-sound-pref-changed', handler);
  }, []);

  return (
    <label className="flex items-center justify-between gap-3 py-3 cursor-pointer min-w-0">
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-medium text-[#101828] break-words">
          Notification Sound
        </span>
        <span className="block text-[12px] text-[#667085] break-words">
          Play alert chime for incoming real-time notifications
        </span>
      </span>

      <span className="relative inline-flex items-center shrink-0">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            const next = e.target.checked;
            setEnabled(next);
            setNotificationSoundEnabled(next);
            onChange?.(next);
          }}
          className="sr-only peer"
        />
        <span
          className={`w-10 h-6 rounded-full transition-colors duration-200 ${
            enabled ? 'bg-[#2f6bff]' : 'bg-[#cbd5e1]'
          }`}
        />
        <span
          className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
            enabled ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </label>
  );
}
