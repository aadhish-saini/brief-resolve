# Frontend (`frontend/`)

Next.js (App Router) + React + TypeScript + Tailwind CSS frontend for **BriefResolve**, built from the landing page foundation in `../BriefResolve_Landing_Page/`.

## Local Setup

Use Node.js 22 or later. Copy `.env.example` to `.env.local`, then add values for a test project.

1. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from the same Clerk instance.
2. Enable the native Supabase integration in Clerk. In Supabase, add the Clerk instance under Authentication → Third-Party Auth and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY`.
3. On a new Supabase database, apply `../backend/supabase/schema.sql` once, then apply the SQL files under `../backend/supabase/migrations/` in order. On an existing database, apply the pending migrations in order. The Clerk migration preserves existing profile IDs, project ownership, and access policies.
4. From `frontend/`, run `npm ci --ignore-scripts`, then `npm run dev -- --hostname localhost`. Open [http://localhost:3000](http://localhost:3000). Use the exact hostname `localhost` with Clerk development keys. Restart after editing `.env.local`.
5. To test live AI clarification, set `GEMINI_API_KEY`. Standard questions work with the database and auth configured.

Clerk handles sign-in and verified email. BriefResolve assigns the Client or Developer role once and stores it with a stable profile ID in Supabase. An existing Supabase Auth account with the same email requires a separate account-linking migration before moving that user to Clerk. Use fresh test addresses to verify the Clerk flow. Leaving both Clerk variables blank selects the legacy Supabase Auth flow.

On Vercel, use `frontend/` as the project root, configure the environment variables for the intended deployment environment, and redeploy. Test sign-in, role selection, a direct visit to the other role's workspace, and sign-out with both roles.

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run type-check` — Run TypeScript type checking (`tsc --noEmit`)

## Architecture (Public vs. Authenticated Routes)

```text
src/
├── app/
│   ├── (marketing)/          # Public landing page (/)
│   ├── login/                # Canonical Sign In route (/login)
│   ├── register/             # Canonical Registration route (/register)
│   ├── terms/                # Terms of Service placeholder (/terms)
│   ├── privacy/              # Privacy Policy placeholder (/privacy)
│   ├── (app)/                # Authenticated app workspace scaffolds
│   │   ├── dashboard/
│   │   └── projects/
│   │       ├── new/
│   │       └── [id]/
│   │           ├── analysis/
│   │           ├── review/
│   │           ├── questions/
│   │           └── brief/
│   └── reply/[token]/        # Public client reply link scaffold
├── components/
│   ├── landing/              # Full-screen landing page sections & floating cards
│   ├── layout/               # Authenticated app route shell
│   └── ui/                   # Shared BrandLogo & RoutePlaceholder components
├── lib/constants/            # Landing page content data
└── types/                    # Shared TypeScript interfaces
```
