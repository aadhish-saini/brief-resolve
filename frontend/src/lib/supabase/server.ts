import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabasePublicConfig } from './env';

export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error('Supabase is not configured.');
  const store = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (records) => {
        try {
          for (const { name, value, options } of records) store.set(name, value, options);
        } catch {
          // Protected page middleware refreshes cookies before a Server Component renders.
        }
      },
    },
  });
}
