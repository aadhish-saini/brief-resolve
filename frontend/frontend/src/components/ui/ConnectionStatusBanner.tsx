'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Non-intrusive connectivity pill displayed only while the browser is offline.
 */
export function ConnectionStatusBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[1200] rounded-full bg-[#172B4D] text-white px-4 py-2 text-[12.5px] font-medium shadow-lg flex items-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FBBF24]" />
      <span>You appear to be offline. Drafts stay on this device until reconnected.</span>
    </div>
  );
}
