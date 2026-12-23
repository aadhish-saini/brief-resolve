'use client';

import { useEffect, useRef, useState } from 'react';

interface UseRevealOptions {
  threshold?: number;
  replay?: boolean;
}

export function useReveal<T extends HTMLElement = HTMLElement>({
  threshold = 0.16,
  replay = false,
}: UseRevealOptions = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setInView(true);
            if (!replay) {
              observer.unobserve(entry.target);
            }
          } else if (replay) {
            setInView(false);
          }
        });
      },
      { threshold, rootMargin: '0px 0px -30px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, replay]);

  return { ref, inView };
}
