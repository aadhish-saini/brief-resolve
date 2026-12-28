# Frontend (`frontend/`)

Next.js App Router frontend for **BriefResolve**, with React, TypeScript, and Tailwind CSS.

## Local Setup

Use Node.js 22 or later. Copy `.env.example` to `.env.local`, then add values for a test project.

1. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY` for the same Supabase project.
2. Enable the Supabase Email provider and leave email confirmation enabled. Set a six-digit email OTP length. Apply `../backend/supabase/schema.sql` on a new database and the pending migrations in order, through `20261231_email_jwt_auth.sql`.
3. Configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Use `onboarding@resend.dev` only for testing with the Resend account owner's inbox. Production requires a sender on a verified domain.
4. Run `npm ci --ignore-scripts` and `npm run dev -- --hostname localhost`, then open [localhost:3000](http://localhost:3000). Set `GEMINI_API_KEY` for live AI analysis.

For Vercel and existing accounts, follow the [JWT authentication deployment guide](../docs/jwt-auth-deployment.md). The health endpoint reports `auth: supabase_jwt`, the workspace migration status, and whether a sender is configured. Use the [Round 3 walkthrough](../docs/round3-verification.md) to verify project workflows.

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
