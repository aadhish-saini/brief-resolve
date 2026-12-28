# JWT authentication deployment

Supabase Auth issues and refreshes session JWTs. BriefResolve sends sign-up, sign-in, and password recovery codes through Resend. Existing projects and roles stay attached to the original workspace profile IDs. The database requires a verified session and a workspace role before granting access to protected data.

## Prepare and verify a preview

1. Enable the Email provider and email confirmation in Supabase. Keep the email OTP length at six digits. Set the Auth email OTP expiry to ten minutes when available.
2. In the Supabase SQL Editor, apply [20261231_email_jwt_auth.sql](../backend/supabase/migrations/20261231_email_jwt_auth.sql). This prepares native sessions and keeps the previous sign-in provider usable during deployment.
3. Add `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to the Vercel preview environment. The test sender `onboarding@resend.dev` can deliver only to the Resend account owner's address. Use an address on a verified sending domain for production. Vercel can keep serving the app on its existing URL. [Resend sender requirements](https://resend.com/docs/guides/neon-integration)
4. Set the Supabase URL, publishable key and server-only secret key for the chosen preview database. `EMAIL_MFA_SECRET` is optional and separates the short-code digest key from other server credentials when provided. Set Upstash variables for distributed rate limits on public signup and recovery requests if available.
5. On the preview, confirm `/api/health` shows `auth: supabase_jwt`, `authEmail: configured`, and `workspace: ready`. Create a test account, verify its email, select a role, and open the workspace. Sign out and sign in with its password. Check that direct dashboard and private API requests stay gated before the email code, a wrong code is rejected, and a valid code opens the workspace. Test another user's project visibility and password recovery separately.

## Switch production

1. Confirm the verified production sender can deliver to an inbox outside the Resend account. Add the two Resend variables to Vercel Production.
2. Deploy the tested release on `main`. Repeat the preview smoke test and verify that an existing account can still open its original projects.
3. Users who previously only signed in through Clerk should register with their original email address, verify the code, and set a password. Users who already had a Supabase email account can sign in with their password or request a reset. If an email matches multiple profiles or a profile already belongs to a different native identity, contact support.
4. Run [retire_clerk.sql](../backend/supabase/cutovers/retire_clerk.sql), remove the Clerk entry under Supabase **Authentication → Third-Party Auth**, and remove the Clerk variables from Vercel. Run the cutover after verifying both a new account and a migrated account.

For a rollback before step 4, redeploy the previous production build. The migration retains the existing legacy identity rows and leaves the legacy path available until it is explicitly retired.
