import { SignIn, SignUp } from '@clerk/nextjs';
import { BrandLogo } from '@/components/ui/BrandLogo';
import type { UserRole } from '@/lib/supabase/roles';

export function ClerkAuthScreen({ register = false, role }: { register?: boolean; role?: UserRole }) {
  const destination = role ? `/auth/select-role?role=${role}` : '/auth/select-role';
  return <main className="min-h-screen bg-[#f6f9fc] px-5 py-8">
    <div className="mx-auto max-w-5xl"><BrandLogo href="/" /></div>
    <div className="flex justify-center py-12 sm:py-20">
      {register ? <SignUp routing="hash" signInUrl="/login" forceRedirectUrl={destination} /> :
        <SignIn routing="hash" signUpUrl="/register" forceRedirectUrl={destination} />}
    </div>
  </main>;
}
