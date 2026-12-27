import { UserProfile } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { getActiveClerkUserId } from '@/lib/auth/identity';

export default async function Account() {
  const clerkUserId = await getActiveClerkUserId();
  if (!clerkUserId) redirect('/?auth=login&auth_error=Please+sign+in+to+manage+your+account.');

  return (
    <main className="min-h-screen bg-[#f6f9fc] px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <BrandLogo href="/auth/select-role" />
      </div>
      <div className="flex justify-center py-10">
        <UserProfile routing="hash" />
      </div>
    </main>
  );
}
