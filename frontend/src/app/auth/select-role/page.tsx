import { redirect } from 'next/navigation';
import Link from 'next/link';
import { SelectRoleCard } from '@/components/auth/SelectRoleCard';
import { SignOutActionButton } from '@/components/auth/SignOutActionButton';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { getRoleHomePath } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Choose your workspace — BriefResolve' };

export default async function SelectRolePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const identity = isSupabaseConfigured() ? await readWorkspaceIdentity(await createSupabaseServerClient()) : null;
  if (!identity || identity.unavailable) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
      <div className="grid max-w-md gap-4 rounded-3xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-2xl font-bold">Workspace temporarily unavailable</h1>
        <p className="text-sm text-slate-600">BriefResolve couldn’t verify this workspace. Please try again in a moment.</p>
        <a href="/auth/select-role" className="font-semibold text-blue-800">Retry workspace</a>
        <Link href="/help" className="text-sm text-blue-800">Get help</Link>
        <SignOutActionButton />
      </div>
    </main>;
  }
  if (!identity.signedIn) redirect('/login');
  if (!identity.verified) redirect('/auth/verify-email');
  if (identity.role) redirect(getRoleHomePath(identity.role));
  const { role } = await searchParams;
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <SelectRoleCard email={identity.email ?? 'your email address'} initialRole={role === 'developer' ? 'developer' : 'client'} />
  </main>;
}
