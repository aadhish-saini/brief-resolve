import { UserProfile } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { usesClerk } from '@/lib/auth/provider';

export default async function Account() {
  if (!usesClerk()) redirect('/reset-password');
  if (!(await auth()).userId) redirect('/login');

  return <main className="min-h-screen bg-[#f6f9fc] px-5 py-8">
    <div className="mx-auto max-w-5xl"><BrandLogo href="/auth/select-role" /></div>
    <div className="flex justify-center py-10"><UserProfile routing="hash" /></div>
  </main>;
}
