import { redirect } from 'next/navigation';
import { readNativeSession } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { EmailChallengeForm } from './EmailChallengeForm';

export const metadata = { title: 'Verify your sign-in — BriefResolve' };
export const dynamic = 'force-dynamic';

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ delivery?: string }> }) {
  if (!isSupabaseConfigured()) redirect('/login');
  const supabase = await createSupabaseServerClient();
  const session = await readNativeSession(supabase);
  if (!session) redirect('/login');
  const { data } = await supabase.rpc('briefresolve_current_session_verified');
  if (data === true) redirect('/auth/select-role');
  const { delivery } = await searchParams;
  const deliveryMessage = delivery === 'unavailable' ? 'The code couldn’t be sent. Try sending it again in a moment.'
    : delivery === 'rate_limited' ? 'A code was requested recently. If you need a new one, wait a minute and resend it.' : undefined;
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <EmailChallengeForm email={session.email} canVerify={session.usedPassword} initialError={deliveryMessage} />
  </main>;
}
