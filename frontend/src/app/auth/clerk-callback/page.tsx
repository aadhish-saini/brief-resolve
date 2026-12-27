import { redirect } from 'next/navigation';
import { isClerkConfigured } from '@/lib/auth/provider';
import { ClerkCallbackClient } from './ClerkCallbackClient';

export const dynamic = 'force-dynamic';

/**
 * Server wrapper ensures `<AuthenticateWithRedirectCallback />` is never rendered
 * outside `<ClerkProvider />` when Clerk env keys are absent.
 */
export default function ClerkCallbackPage() {
  if (!isClerkConfigured()) {
    redirect(
      '/?auth=login&auth_error=Google+authentication+via+Clerk+is+not+configured+yet.'
    );
  }
  return <ClerkCallbackClient />;
}
