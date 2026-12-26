import { redirect } from 'next/navigation';

/**
 * The Developer Marketplace is now the canonical Client Dashboard homepage (`/client/dashboard`).
 * Redirect legacy `/client/developers` bookmarks cleanly with zero duplicate routes.
 */
export default function ClientDevelopersRedirectPage() {
  redirect('/client/dashboard');
}
