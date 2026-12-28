# BriefResolve — Clerk-Only Authentication Migration & Deployment Guide

This guide describes the previous release. Use the [JWT authentication deployment guide](jwt-auth-deployment.md) for the current setup and cutover.

BriefResolve uses **Clerk** as its sole authentication and identity provider (email/password, Google OAuth, GitHub OAuth, sessions, password resets, and account management) and **Supabase** strictly for PostgreSQL database, Row Level Security (RLS), Storage (`briefresolve-files`), and Realtime.

---

## 1. Architecture Overview

- **Browser & Server Auth:** Clerk (`@clerk/nextjs` v7) handles login, signup, 6-digit email verification, password reset (`reset_password_email_code`), Google OAuth (`oauth_google`), GitHub OAuth (`oauth_github`), sign-out, and `/account` (`<UserProfile />`).
- **Identity Mapping:** Every Clerk user (`iss` + `sub` matching `user_...`) is mapped to a canonical `public.profiles.user_id` UUID in `briefresolve_auth.clerk_identities`. All existing foreign keys (`projects`, `conversations`, `messages`, `project_invitations`, `notifications`, `developer_profiles`, `portfolio_projects`, `brief_api_keys`) remain unchanged UUIDs.
- **Database, Storage & Realtime Auth:** Both `createSupabaseBrowserClient()` and `createSupabaseServerClient()` pass Clerk's active session JWT via Supabase's `accessToken` option. PostgreSQL RLS resolves the caller via `public.briefresolve_actor_id()`.
- **Middleware:** `frontend/src/middleware.ts` runs Clerk's `clerkMiddleware()` only. Protected workspace routes (`/client/*`, `/developer/*`, `/dashboard/*`, `/projects/*`, `/account/*`, `/auth/select-role/*`) fail closed if signed out or if Clerk keys are missing.
- **Role Enforcement:** Client vs Developer roles live in `public.profiles.role`, assigned once via `POST /api/auth/assign-role` (`briefresolve_bind_clerk_profile` RPC) and enforced server-side in `requireRole()` and `requireApiAuth()`.

---

## 2. Clerk Dashboard Setup

1. Create or open your Clerk application in the [Clerk Dashboard](https://dashboard.clerk.com/).
2. **Paths / Domains:**
   - Sign-in URL: `/login`
   - Sign-up URL: `/register`
   - After sign-out URL: `/`
   - Add your local origin (`http://localhost:3000`) and production Vercel domain to Allowed Origins / Domains.
3. **Email & Password Settings:**
   - Enable **Email address** and **Password**.
   - Keep **Verify at sign-up** enabled (`email_code` — supported inline in BriefResolve's modal and `/register`).
   - Enable **Reset password** (`reset_password_email_code` — supported inline in the modal and `/reset-password`).
4. **Bot Protection:**
   - Enable Clerk's built-in **Bot Protection** (Cloudflare Turnstile) in Clerk Dashboard → User & Authentication → Attack Protection. (Legacy hCaptcha widget is no longer used on Clerk auth forms.)

---

## 3. Google OAuth Configuration (via Clerk)

1. In **Clerk Dashboard** → **Configure** → **SSO connections** → **Add connection** → **Google**.
2. Copy the **exact Authorized Redirect URI / Callback URL** shown inside your Clerk Dashboard (do not guess or hardcode a URL).
3. In **Google Cloud Console** → **APIs & Services** → **Credentials** → **OAuth 2.0 Client IDs**:
   - Paste the exact Clerk-provided Authorized Redirect URI.
   - Add your local and production origins under Authorized JavaScript Origins if requested.
4. Paste your Google OAuth **Client ID** and **Client Secret** back into Clerk's Google connection settings (never into `frontend/.env.local` or frontend code).
5. Enable the Google connection in Clerk.
6. Keep URLs out of the Scopes field. For `400 invalid_scope` with `http://localhost:3000`, remove that value from the Google connection's additional scopes. Keep local URLs under Authorized JavaScript Origins in Google Cloud when needed.

---

## 4. GitHub OAuth Configuration (via Clerk)

1. In **Clerk Dashboard** → **Configure** → **SSO connections** → **Add connection** → **GitHub**.
2. Copy the **exact Authorization Callback URL** displayed inside your Clerk Dashboard (do not guess or hardcode a URL).
3. In **GitHub** → **Settings** → **Developer settings** → **OAuth Apps** → your app (or New OAuth App):
   - Set **Homepage URL** to your BriefResolve origin (e.g., your production Vercel URL or `http://localhost:3000` for dev).
   - Set **Authorization callback URL** to the exact URL copied from your Clerk Dashboard.
4. Paste your GitHub **Client ID** and **Client Secret** into Clerk's GitHub connection settings (never into frontend code).
5. Enable the GitHub connection in Clerk.

---

## 5. Supabase Third-Party Auth & SQL Migrations

### A. Enable Clerk in Supabase Dashboard
1. In the Clerk instance used by the deployment, open **Integrations → Supabase** and activate the native integration. New Clerk sessions will include `role: authenticated`.
2. In the Supabase project used by the same deployment, open **Authentication → Third-Party Auth**, add **Clerk**, and enter the issuer domain as shown in the Clerk integration setup. For a proxied deployment, use the actual session issuer rather than inferring it from the Google callback URL. Confirm the issuer's public `/.well-known/jwks.json` endpoint responds over HTTPS so Supabase can retrieve the signing keys.
3. Sign out and sign in again to refresh the Clerk session. Disable unused Supabase Auth providers once all legacy users have migrated.

If Clerk session tokens use an issuer such as `https://your-app.vercel.app/__clerk`, use **Add provider → Custom OIDC** in Supabase and paste the full HTTPS issuer, including the path. Supabase's Clerk form requires a Clerk-domain hostname. Custom OIDC uses the same issuer configuration and retrieves the signing keys from the issuer's `/.well-known/openid-configuration` metadata. Keep Clerk's Supabase integration active so sessions still carry `role: authenticated`. See [Supabase's Custom OIDC setup guide](https://supabase.com/docs/guides/auth/third-party/custom-oidc).

### B. SQL Migrations Order (`backend/supabase/migrations/`)
Run only any unapplied migrations in the **Supabase SQL Editor**:
1. `20261223_realtime_profiles_portfolio.sql`
2. `20261224_ai_clarification_workflow.sql`
3. `20261225_realtime_chat_receipts.sql`
4. `20261226_fix_projects_insert_rls.sql`
5. `20261226_realtime_project_invitations.sql`
6. `20261227_clerk_identity.sql` *(Required — creates `briefresolve_auth.clerk_identities`, `briefresolve_actor_id()`, updates RLS & Realtime functions)*
7. `20261228_brief_workflow.sql`
8. `20261228_clerk_account_link.sql` *(Required for linking existing accounts and looking up their workspace during account deletion)*
9. `20261229_clerk_only_auth_hardening.sql` *(Optional post-cutover — restricts `briefresolve_actor_id()` strictly to Clerk JWTs once all legacy users are linked)*
10. `20261230_clerk_identity_resilience.sql` *(Current issuer normalization and authenticated workspace grants)*

If you already applied the Clerk identity and brief workflow migrations, apply `20261228_clerk_account_link.sql` to install the corrected server-only account lookup and linking functions.

---

## 6. Environment Variables

### `frontend/.env.local` (Local) and Vercel Project Settings (Production)

| Variable | Action | Scope | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | **ADD** | Public | Clerk frontend SDK (`pk_test_...` / `pk_live_...`) |
| `CLERK_SECRET_KEY` | **ADD** | Server-only | Clerk server SDK (`sk_test_...` / `sk_live_...`) |
| `NEXT_PUBLIC_SUPABASE_URL` | **KEEP** | Public | Supabase PostgreSQL / Realtime / Storage URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **KEEP** | Public | Supabase publishable anon key (DB/Realtime/Storage) |
| `SUPABASE_URL` | **KEEP** | Server-only | Supabase server URL |
| `SUPABASE_SECRET_KEY` | **KEEP** | Server-only | Supabase service-role/secret key for RPCs & deletion |
| `AI_PROVIDER` / `GEMINI_API_KEY` / `GEMINI_MODEL` / `GROQ_API_KEY` | **KEEP** | Server-only | AI brief analysis |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **KEEP** | Server-only | Optional distributed rate limiting |
| `SUPABASE_JWKS_URL` | **REMOVE (optional)** | Server-only | Legacy Supabase Auth JWKS slot (no longer required) |
| `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` | **REMOVE (optional)** | Public | Superseded by Clerk Bot Protection |

> **Security reminder:** Rotate any previously exposed `SUPABASE_SECRET_KEY`, `CLERK_SECRET_KEY`, and `GEMINI_API_KEY` before deploying to production.

The server also accepts `SUPABASE_SERVICE_ROLE_KEY` when `SUPABASE_SECRET_KEY` is unset. A health result of `server_key_required` means the deployment has no usable server credential configured. `server_key_invalid` means Supabase rejected the configured credential. Set the key from the same Supabase project as the public URL, then redeploy Vercel Production.

---

## 7. Existing Supabase Auth User Migration

BriefResolve **never** auto-links accounts by email alone (to prevent account takeover):

- **Legacy Email/Password users:** When signing up or signing in through Clerk with the same verified email as an existing `public.profiles` row, `briefresolve_bind_clerk_profile` returns `PT409` (`EXISTING_PROFILE_LINK_REQUIRED`). BriefResolve displays the **Link Existing Account** screen (`/auth/select-role?link=required`), which calls `POST /api/auth/link-existing-account`. The server verifies ownership of the legacy Supabase password via an ephemeral, non-persisted check and permanently binds the Clerk identity to the existing canonical `profile_id` UUID (preserving role, projects, briefs, messages, and notifications).
- **Legacy OAuth-only Supabase users:** Manually verify identity out-of-band, then insert their `(issuer, subject, profile_id)` row into `briefresolve_auth.clerk_identities` using the Supabase SQL Editor (service role).
- Once every active user has a row in `briefresolve_auth.clerk_identities`, run `20261229_clerk_only_auth_hardening.sql`.

---

## 8. Post-Deployment Verification Checklist

### Troubleshoot the signed-in workspace

The public health endpoint checks the database and server key. Sign in and open `/api/auth/session` on the same deployment to check the Clerk-to-Supabase connection. A linked account should report `authenticated: true`, `workspaceReady: true`, and the saved role. The recovery screen shows a reference code when this check fails. For a rejected signed-in session, compare the endpoint's `sessionIssuer`, when present, to the issuer registered in Supabase.

| Reference | Check |
| --- | --- |
| `AUTH_ROLE_CLAIM_MISSING` | Enable the native Supabase integration in the production Clerk instance. Sign out and sign in again to get a session with `role: authenticated`. |
| `AUTH_JWT_REJECTED` | In Supabase **Authentication → Third-Party Auth**, verify the Clerk entry matches the issuer of the active session and that the issuer's signing keys are publicly reachable over HTTPS. |
| `AUTH_ISSUER_MISSING` | Sign out and sign in again. If the issuer is still missing, check the production Clerk instance serving this deployment. |
| `AUTH_RPC_MISSING` or `AUTH_ACTOR_NULL_LINKED` | Apply the pending identity migrations, including `20261230_clerk_identity_resilience.sql` for issuer normalization. |
| `AUTH_RLS_DENIED` | Verify the workspace grants in `20261230_clerk_identity_resilience.sql`. |
| `AUTH_TOKEN_MISSING` or `AUTH_TOKEN_EXPIRED` | Sign out and sign in again, then retry. |

1. `GET /api/health` returns `200 OK` with `"auth": "clerk"`, `"supabase": "up"`, and `"workspace": "ready"`. When Vercel exposes its system environment variables, `release` shows the deployed Git commit's seven-character prefix.
2. Sign up with a brand-new email + 6-digit verification code → role binds in `public.profiles` → lands on `/client/dashboard` or `/developer/dashboard`.
3. Sign in with **Google OAuth** via Clerk → redirects through `/auth/clerk-callback` → `/auth/clerk-complete` → correct dashboard.
4. Sign in with **GitHub OAuth** via Clerk → redirects through `/auth/clerk-callback` → `/auth/clerk-complete` → correct dashboard.
5. Refresh protected pages & verify wrong-role redirects (`/client/*` blocked for developers and vice versa).
6. Test Client ↔ Developer Realtime chat, delivery/read receipts, project invitations, and live notifications using Clerk JWTs.
7. Test Forgot Password (`reset_password_email_code`) and `/account` (`<UserProfile />`).
8. Test `DELETE /api/account/delete` on a disposable test user (removes profile + Clerk user).
9. Test legacy account linking flow on a disposable pre-migration account (if applicable).
