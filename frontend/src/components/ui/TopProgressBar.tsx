'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

type ProgressListener = () => void;

const listeners = new Set<ProgressListener>();
let activeCount = 0;

/**
 * Trigger the global top loading progress bar manually for custom async operations.
 */
export function startTopProgress() {
  activeCount += 1;
  listeners.forEach((fn) => fn());
}

/**
 * Mark an operation started with `startTopProgress()` as complete.
 */
export function doneTopProgress() {
  activeCount = Math.max(0, activeCount - 1);
  listeners.forEach((fn) => fn());
}

function shouldTrackFetch(input: RequestInfo | URL, init?: RequestInit): boolean {
  const method = (
    init?.method ||
    (input instanceof Request ? input.method : 'GET')
  ).toUpperCase();

  // Only show the top bar on API mutations (POST/PATCH/PUT/DELETE) so silent
  // background GET polls and Realtime catch-up fetches never flash annoyingly.
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return false;

  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
      ? input.pathname
      : input.url;

  return url.includes('/api/') && !url.includes('/api/conversations/');
}

function TopProgressBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const navPendingRef = useRef(false);
  const trickleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const begin = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setVisible(true);
    setProgress((prev) => (prev > 12 && prev < 90 ? prev : 18));

    if (!trickleTimerRef.current) {
      trickleTimerRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          const step = prev < 45 ? 10 : prev < 70 ? 5 : 2;
          return Math.min(90, prev + step);
        });
      }, 220);
    }

    // Never allow the progress bar to stay stuck indefinitely
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    safetyTimerRef.current = setTimeout(() => {
      navPendingRef.current = false;
      activeCount = 0;
      clearTimers();
      setProgress(100);
      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    }, 12000);
  }, [clearTimers]);

  const finish = useCallback(() => {
    if (activeCount > 0 || navPendingRef.current) return;
    clearTimers();
    setProgress(100);
    hideTimerRef.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 220);
  }, [clearTimers]);

  // Complete navigation progress whenever route/query changes
  useEffect(() => {
    if (navPendingRef.current) {
      navPendingRef.current = false;
      finish();
    }
  }, [routeKey, finish]);

  // Subscribe to explicit start/done calls and patch fetch for API mutations
  useEffect(() => {
    const sync = () => {
      if (activeCount > 0 || navPendingRef.current) begin();
      else finish();
    };
    listeners.add(sync);

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const track = shouldTrackFetch(input, init);
      if (track) startTopProgress();
      try {
        return await originalFetch(input, init);
      } finally {
        if (track) doneTopProgress();
      }
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const current = new URL(window.location.href);
        if (dest.pathname === current.pathname && dest.search === current.search) return;

        navPendingRef.current = true;
        begin();
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener('click', handleClick, { capture: true });

    return () => {
      listeners.delete(sync);
      window.fetch = originalFetch;
      document.removeEventListener('click', handleClick, { capture: true });
      clearTimers();
    };
  }, [begin, finish, clearTimers]);

  if (!visible && progress === 0) return null;

  return (
    <div
      role="progressbar"
      aria-label="Page loading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      className="fixed top-0 left-0 right-0 z-[9999] h-[2.5px] pointer-events-none"
    >
      <div
        className="h-full bg-gradient-to-r from-[#2563EB] via-[#3b82f6] to-[#14B8A6] shadow-[0_0_8px_rgba(37,99,235,0.45)] transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}

export function TopProgressBar() {
  return (
    <Suspense fallback={null}>
      <TopProgressBarInner />
    </Suspense>
  );
}
