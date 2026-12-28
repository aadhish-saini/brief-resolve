import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutActionButton } from '@/components/auth/SignOutActionButton';
import { readWorkspaceIdentity } from '@/lib/auth/identity';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRoleHomePath } from '@/lib/supabase/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account — BriefResolve' };

export default async function AccountPage() {
  const identity = await readWorkspaceIdentity(await createSupabaseServerClient());
  if (!identity.signedIn || !identity.verified || !identity.role) redirect('/auth/select-role');
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <div className="grid w-full max-w-md gap-4 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="font-display text-3xl font-bold tracking-tight">Your account</h1>
      <p className="text-sm text-slate-600">{identity.email}</p>
      <Link href="/reset-password" className="font-semibold text-blue-800">Update password</Link>
      <Link href={getRoleHomePath(identity.role)} className="font-semibold text-blue-800">Back to workspace</Link>
      <SignOutActionButton />
    </div>
  </main>;
}
