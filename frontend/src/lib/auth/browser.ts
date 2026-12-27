import type { useClerk } from '@clerk/nextjs';

type BrowserClerk = ReturnType<typeof useClerk>;

export async function getBrowserClerk(): Promise<BrowserClerk | null> {
  if (typeof window === 'undefined') return null;
  const browser = window as Window & { Clerk?: BrowserClerk };
  for (let attempts = 0; attempts < 80; attempts++) {
    if (browser.Clerk?.loaded) return browser.Clerk;
    await new Promise(resolve => setTimeout(resolve, 75));
  }
  return null;
}
