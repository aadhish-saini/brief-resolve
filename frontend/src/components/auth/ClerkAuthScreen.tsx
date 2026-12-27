import { SignIn, SignUp } from '@clerk/nextjs';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { UserRole } from '@/lib/supabase/roles';

export function ClerkAuthScreen({ register = false, role }: { register?: boolean; role?: UserRole }) {
  const destination = role ? `/auth/select-role?role=${role}` : '/auth/select-role';
  return <main className="min-h-screen bg-[#f6f9fc] px-5 py-8">
    <div className="mx-auto max-w-5xl"><BrandLogo href="/" /></div>
    <div className="flex justify-center py-10 sm:py-16">
      {register ? <SignUp routing="hash" signInUrl="/login" forceRedirectUrl={destination} /> :
        <SignIn routing="hash" signUpUrl="/register" forceRedirectUrl={destination} />}
    </div>
    <nav aria-label="Account help and legal" className="mx-auto flex flex-wrap justify-center gap-x-5 text-sm text-slate-600">
      <Link className="inline-flex min-h-11 items-center hover:underline" href="/terms">Terms &amp; Conditions</Link>
      <Link className="inline-flex min-h-11 items-center hover:underline" href="/privacy">Privacy Policy</Link>
      <Link className="inline-flex min-h-11 items-center hover:underline" href="/help">Help</Link>
    </nav>
  </main>;
}
