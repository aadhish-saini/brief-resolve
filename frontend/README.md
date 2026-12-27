# Frontend (`frontend/`)

Next.js App Router frontend for **BriefResolve**, with React, TypeScript, and Tailwind CSS.

## Local Setup

Use Node.js 22 or later. Copy `.env.example` to `.env.local`, then add values for a test project.

1. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from the same Clerk instance.
2. Enable the native Supabase integration in Clerk. In Supabase, add the Clerk instance under Authentication → Third-Party Auth and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY`.
3. On a new Supabase database, apply `../backend/supabase/schema.sql` once, then apply the SQL files under `../backend/supabase/migrations/` in order. On an existing database, apply the pending migrations in order. The Clerk migration preserves existing profile IDs, project ownership, and access policies.
4. From `frontend/`, run `npm ci --ignore-scripts`, then `npm run dev -- --hostname localhost`. Open [http://localhost:3000](http://localhost:3000). Use the exact hostname `localhost` with Clerk development keys. Restart after editing `.env.local`.
5. To test live AI clarification, set `GEMINI_API_KEY`. Standard questions work with the database and auth configured.

Clerk handles sign-in and verified email. BriefResolve assigns the Client or Developer role once and stores it with a stable profile ID in Supabase. An existing Supabase Auth account with the same email requires a separate account-linking migration before moving that user to Clerk. Use fresh test addresses to verify the Clerk flow. Leaving both Clerk variables blank selects the legacy Supabase Auth flow.

On Vercel, use `frontend/` as the project root, configure the production environment variables, and redeploy. The health endpoint at `/api/health` reports the active auth provider and workflow readiness.

- `workspace: migration_required` means the live database needs the pending migrations. Apply them in order, including `20261227_clerk_identity.sql` and `20261228_brief_workflow.sql`.
- `workspace: server_key_required` means Vercel is missing the server-only `SUPABASE_SECRET_KEY`.
- `auth: supabase` means the live build is using Supabase Auth. For Clerk, configure both Clerk keys for production and enable the Supabase integration for the same Clerk instance.

After setup, test sign-in, role selection, opening the other role's workspace, and signing out with separate client and developer accounts. See the [Round 3 walkthrough](../docs/round3-verification.md) for workflow verification.

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run type-check` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run the automated workflow, messaging, and validation tests

## Architecture (Public vs. Authenticated Routes)

```text
src/
├── app/
│   ├── (marketing)/          # Public landing page (/)
│   ├── login/                # Canonical Sign In route (/login)
│   ├── register/             # Canonical Registration route (/register)
│   ├── terms/                # Terms & Conditions
│   ├── privacy/              # Privacy Policy
│   ├── help/                 # Product support
│   ├── docs/api/             # Public API guide
│   ├── client/               # Client workspace
│   ├── developer/            # Developer workspace
│   ├── (app)/                # Redirects for previous workspace URLs
│   └── api/                  # Workspace routes and the versioned brief API
├── components/
│   ├── landing/              # Full-screen landing page sections & floating cards
│   ├── layout/               # Shared navigation and workspace views
│   └── ui/                   # Shared interface components
├── lib/                      # Auth, workspace, and API services
└── types/                    # Shared TypeScript interfaces
```
