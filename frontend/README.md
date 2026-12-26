<<<<<<< HEAD
# Frontend (`frontend/`)

Next.js (App Router) + React + TypeScript + Tailwind CSS frontend for **BriefResolve**, built from the landing page foundation in `../BriefResolve_Landing_Page/`.

## Local Setup
=======
# BriefResolve

**BriefResolve** is an AI-assisted, two-sided SaaS platform designed to convert unclear client messages into structured, verified, and actionable project briefs, then connect **Clients** with registered **Developers** inside shared project workspaces.

> **Audit Status (Verified against current codebase & live Supabase project):**
> Supabase **Auth is live and connected** (`email`, `google`, and `github` providers enabled). However, the **PostgreSQL database schema (`backend/supabase/schema.sql`) has not yet been executed** in the Supabase SQL Editor — all 13 checked database tables currently return `HTTP 404 (PGRST205)`. That is the exact reason registered Developer accounts do not yet appear in Client Developer Discovery.

---

## 1. Project Overview

BriefResolve serves two authenticated account roles:

- **Client** — Creates projects, submits raw client inputs, runs AI brief analysis (requires `GEMINI_API_KEY`), discovers active registered developers, sends project requests, shares files, communicates via chat, reviews deliverables, and manages change requests.
- **Developer** — Completes a discoverable professional profile, reviews and accepts/declines project requests, accesses approved briefs and client files, communicates via chat, submits deliverables, and responds to change requests.

**Does a separate backend server exist?**
**No.** There is no standalone Express, Fastify, or Python server inside `backend/`. All server-side logic runs inside **Next.js 15 App Router Route Handlers** (`frontend/src/app/api/**`), backed by **Supabase** as the managed backend (Auth, PostgreSQL, Row Level Security, Storage, and Realtime).

---

## 2. Technology Stack

Verified from [frontend/package.json](frontend/package.json) and the local runtime environment:

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js / npm | `v24.14.1` / `11.11.0` |
| Framework | Next.js (App Router) | `^15.3.3` |
| UI Library | React / React DOM | `^19.1.0` |
| Language | TypeScript | `^5.8.3` |
| Styling | Tailwind CSS + PostCSS | `^4.1.8` |
| Icons & Motion | `lucide-react` / `lottie-react` | `^0.511.0` / `^3.1.2` |
| Auth & Database | Supabase (`@supabase/ssr` / `@supabase/supabase-js`) | `^0.12.7` / `^2.121.0` |
| File Storage | Supabase Storage (private bucket `briefresolve-files`) | Defined in `schema.sql` |
| Realtime | Supabase Realtime (`postgres_changes`) | Defined in `schema.sql` |
| AI Integration | Google Gemini REST API (`gemini-2.0-flash` default) | Server-side `fetch` in `/api/ai/analyze-brief` |

> Note: `eslint` is listed as a script (`"lint": "next lint"`) in `frontend/package.json`, but is **not** installed as a dependency yet.

---

## 3. Project Architecture

```text
Browser (React 19 / Next.js Client Components)
   │
   ├── Auth & Role Guards ──▶ Next.js Middleware (src/middleware.ts)
   │                          + Server Layout Guards (src/lib/supabase/server-auth.ts)
   │
   ├── REST API Calls ──────▶ Next.js Route Handlers (src/app/api/**)
   │                          ├── Supabase Server Client (@supabase/ssr)
   │                          ├── Supabase Admin Client (server-only SUPABASE_SECRET_KEY)
   │                          └── Gemini API (server-only GEMINI_API_KEY)
   │
   └── Live Subscriptions ──▶ Supabase Managed Backend
                              ├── Auth (auth.users — Email, Google, GitHub)
                              ├── PostgreSQL + RLS (backend/supabase/schema.sql)
                              ├── Private Storage (briefresolve-files)
                              └── Realtime (public.messages, public.notifications)
```

---

## 4. Folder Structure

Actual repository layout (excluding `node_modules/` and `.next/`):

```text
BriefResolve/
├── README.md                          # This document
├── .gitignore                         # Ignores .env*, node_modules, .next
├── ai/
│   └── README.md                      # Placeholder directory for future standalone AI tooling
├── backend/
│   ├── README.md                      # Placeholder docs (no separate backend server runs here)
│   └── supabase/
│       └── schema.sql                 # Complete PostgreSQL schema, triggers, RLS, Realtime & Storage SQL
├── docs/
│   └── README.md                      # Documentation placeholder
└── frontend/                          # Next.js 15 application (UI + API Route Handlers)
    ├── .env.local                     # Local environment variables (gitignored — NEVER commit)
    ├── next.config.ts
    ├── package.json
    ├── tsconfig.json
    ├── public/                        # Brand logos, icons, Lottie animation, images
    └── src/
        ├── middleware.ts              # Edge auth & role-based route protection
        ├── app/
        │   ├── (marketing)/page.tsx   # Public landing page
        │   ├── login/page.tsx         # Canonical login page
        │   ├── register/page.tsx      # Canonical registration page
        │   ├── reset-password/page.tsx
        │   ├── privacy/page.tsx & terms/page.tsx
        │   ├── auth/
        │   │   ├── callback/route.ts  # OAuth & email-verification callback handler
        │   │   └── select-role/page.tsx # First-time role selection for unset accounts
        │   ├── api/                   # Backend Route Handlers (see Section 11)
        │   ├── client/                # Protected Client Dashboard routes
        │   │   ├── layout.tsx         # Server-side requireRole('client') guard
        │   │   ├── dashboard/page.tsx # Developer Discovery marketplace homepage
        │   │   ├── developers/        # Redirects to /client/dashboard + [developerId] profile page
        │   │   ├── projects/          # Client project list & [projectId] workspace
        │   │   ├── packets/page.tsx
        │   │   ├── messages/page.tsx  # Client–Developer chat (Realtime + preview fallback)
        │   │   ├── settings/page.tsx
        │   │   └── help/page.tsx
        │   ├── developer/             # Protected Developer Dashboard routes
        │   │   ├── layout.tsx         # Server-side requireRole('developer') guard
        │   │   ├── dashboard/page.tsx # Overview + stats + ProfileCompletionBanner
        │   │   ├── projects/          # Assigned projects + [projectId] 6-tab workspace
        │   │   ├── requests/page.tsx  # Incoming project invitations (review before accept)
        │   │   ├── files/page.tsx     # Received client files & uploaded deliverables
        │   │   ├── messages/page.tsx  # Developer–Client chat
        │   │   ├── profile/page.tsx   # 8-section editable developer profile
        │   │   ├── settings/page.tsx
        │   │   ├── help/page.tsx
        │   │   ├── packets/page.tsx   # Existing route stub
        │   │   └── change-requests/page.tsx # Existing route stub
        │   ├── (app)/                 # Legacy/shared route stubs (redirected by middleware)
        │   └── reply/[token]/page.tsx # Token reply route stub
        ├── components/
        │   ├── auth/                  # LoginForm, RegisterForm, AuthenticationModal, RoleSelector, SelectRoleCard, DeleteAccountModal
        │   ├── client/                # ClientDashboardShell, DeveloperMarketplace, CreateProjectModal
        │   ├── developer/             # DeveloperDashboardShell, ProfileCompletionBanner
        │   ├── landing/               # Public marketing sections & navbar
        │   ├── layout/                # Shared app shell helpers
        │   └── ui/                    # FormField, PasswordField, BrandLogo, AnimatedLogo, StatusBadge
        ├── data/                      # Local/preview datasets (NOT used by live DeveloperMarketplace)
        ├── hooks/
        │   ├── useClientWorkspace.tsx # Client state (still holds local/mock data for some client tabs)
        │   └── useDeveloperWorkspace.tsx # Live API-backed Developer state + Realtime subscriptions
        ├── lib/
        │   ├── supabase/              # client, server, admin, env, middleware, roles, server-auth, api-auth, auth-service
        │   └── validation/            # login.ts & register.ts form validators
        ├── styles/                    # developers-page.css, client-dashboard.css
        └── types/                     # workspace.ts & developer-workspace.ts
```

---

## 5. Prerequisites

- **Node.js** 20+ (verified locally on `v24.14.1`)
- **npm** 10+ (verified locally on `11.11.0`)
- A **Supabase** project with Auth enabled
- *(Optional, for AI brief analysis)* A **Google Gemini API key**
- *(Optional, for Google/GitHub login)* OAuth app credentials configured in the Supabase Dashboard

---

## 6. Environment Variables

Create or edit `frontend/.env.local` (never commit real secrets):

```env
# --- Public Supabase Config (safe for browser bundles) ---
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY

# --- Server-Only Supabase Config (NEVER prefix with NEXT_PUBLIC_) ---
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=YOUR_ROTATED_SERVICE_ROLE_OR_SECRET_KEY
SUPABASE_JWKS_URL=https://YOUR_PROJECT_REF.supabase.co/auth/v1/.well-known/jwks.json

# --- Server-Only AI Config (optional — needed for /api/ai/analyze-brief) ---
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-2.0-flash
```

**Verified current status in local `frontend/.env.local` (values omitted):**

| Variable | Current Status |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Configured |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Configured |
| `SUPABASE_URL` | Configured |
| `SUPABASE_JWKS_URL` | Configured |
| `SUPABASE_SECRET_KEY` | **Placeholder / Empty** — required for account deletion, server-side notifications, and immutable `app_metadata.role` updates |
| `GEMINI_API_KEY` | **Missing** — required for live AI brief analysis |

**Where to get values:**
- Supabase Dashboard → **Project Settings → API** (Project URL, Publishable/Anon key, Secret/Service Role key).
- Google AI Studio → API Keys (for `GEMINI_API_KEY`).

---

## 7. Supabase Configuration

Live audit results against the configured Supabase project:

- **Auth Endpoint:** `HTTP 200` (reachable and configured correctly)
- **Email/Password Auth:** Enabled (`mailer_autoconfirm = false`, so email verification is required)
- **Google OAuth:** Enabled (`google = true`)
- **GitHub OAuth:** Enabled (`github = true`)
- **Required Redirect URL Allowlist:** Add these under **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://YOUR_PRODUCTION_DOMAIN/auth/callback`
- **Database Schema Status (all checked tables):** `HTTP 404 (PGRST205)` — `profiles`, `developer_profiles`, `portfolio_projects`, `projects`, `project_invitations`, `conversations`, `messages`, `notifications`, `project_documents`, `deliverables`, `change_requests`, `project_packets`, and `packet_versions` **do not exist yet** in the live database.

### Required Manual Setup Steps in Supabase

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the entire contents of [backend/supabase/schema.sql](backend/supabase/schema.sql) and click **Run**.
   - Creates all tables, enums, foreign keys, indexes, RLS policies, Realtime publications (`public.messages`, `public.notifications`), and the private `briefresolve-files` storage bucket (20 MB limit).
   - Creates the `on_auth_user_created` trigger (`handle_new_user()`) and `trg_prevent_role_self_change` trigger.
   - Automatically **backfills existing `auth.users` accounts** whose `raw_app_meta_data.role` or `raw_user_meta_data.intended_role` is explicitly `'client'` or `'developer'`.
3. Paste your rotated **Secret / Service Role Key** into `SUPABASE_SECRET_KEY` inside `frontend/.env.local`.
4. *(Optional)* Add `GEMINI_API_KEY` to `frontend/.env.local`.
5. Restart `npm run dev` inside `frontend/`.

---

## 8. Database Schema

Defined in [backend/supabase/schema.sql](backend/supabase/schema.sql):

| Table | Purpose | Key Security / Relationships |
|---|---|---|
| `public.profiles` | User profile & permanent role (`client` \| `developer`) | PK `user_id` → `auth.users.id`; `account_status` (`active`/`suspended`/`deleted`); role locked via `trg_prevent_role_self_change`; Clients can read only active developer profiles |
| `public.developer_profiles` | Discoverable developer skills, bio, availability, rates, links | PK `user_id` → `profiles.user_id`; `is_public` flag; developer-only write policy |
| `public.portfolio_projects` | Developer portfolio entries & screenshots | FK `developer_id` → `profiles.user_id` |
| `public.saved_developers` | Client bookmarked developers | Composite PK `(client_id, developer_id)` |
| `public.projects` | Shared client/developer projects & status lifecycle | `client_id` / `assigned_developer_id` use `on delete set null` to preserve shared projects |
| `public.developer_assignments` | Assignment audit history | Unique `(project_id, developer_id)` |
| `public.project_inputs` | Raw client descriptions, pasted messages, links | Scoped via `can_access_project()` |
| `public.project_documents` | Metadata for private storage files (`client_file`, `deliverable`, `chat_attachment`) | Scoped via project/conversation membership or uploader |
| `public.clarification_sessions` / `clarification_questions` | Missing/ambiguous/conflicting AI follow-up questions | Scoped via `can_access_project()` |
| `public.project_packets` / `packet_versions` | Structured brief packets & immutable version history | Includes `confirmed_items`, `inferred_items`, `unknown_items` |
| `public.project_invitations` | Client → Developer project requests | Status: `pending`/`accepted`/`declined`/`cancelled`/`withdrawn` |
| `public.conversations` / `messages` | Project-specific & general messaging | Unique partial indexes prevent duplicate threads; Realtime enabled |
| `public.notifications` | Per-user unread alerts | Realtime enabled; read/update scoped to `user_id = auth.uid()` |
| `public.deliverables` | Developer milestone submissions & client reviews | Scoped via `can_access_project()` |
| `public.change_requests` | Post-approval scope change tracking | Tracks previous/new requirement, status, developer response |
| `public.project_activities` | Project audit trail | Scoped via `can_access_project()` |

**Storage Bucket:** `briefresolve-files` (`public = false`, 20 MB max, allowed MIME types: PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG, ZIP). Downloads use short-lived signed URLs via `GET /api/files/[fileId]/download`.

---

## 9. Authentication and Role Management

Implemented across:
- [roles.ts](frontend/src/lib/supabase/roles.ts) — `resolveAuthoritativeRole()`
- [auth-service.ts](frontend/src/lib/supabase/auth-service.ts) — browser auth actions
- [server-auth.ts](frontend/src/lib/supabase/server-auth.ts) — `requireRole()` & `persistInitialRoleForUser()`
- [middleware.ts](frontend/src/lib/supabase/middleware.ts) — edge route guards
- [callback/route.ts](frontend/src/app/auth/callback/route.ts) — OAuth & email callback

### Role Resolution Precedence
1. If `app_metadata.role_pending === true` → treat as `unset` (brand-new OAuth signup waiting to bind role).
2. `public.profiles.role` — authoritative database column (cannot be modified by the user).
3. `user.app_metadata.role` — immutable server-side JWT claim.
4. `user.user_metadata.intended_role` — fallback **only** when `public.profiles` row/table does not exist yet.
5. Otherwise `null` (`unset`) → user is directed to `/auth/select-role` (never silently assigned `'client'`).

### Flows
- **Email/Password Registration:** Saves chosen role into `intended_role` metadata (`handle_new_user()` copies it into `public.profiles.role` and `raw_app_meta_data.role`). Duplicate emails (including Supabase's empty-`identities` response) return a clear error.
- **Email/Password Login:** Authenticates, reads the **saved** account role, and **always** redirects to that role's dashboard regardless of which toggle is selected on the login form.
- **Google / GitHub OAuth:** Before redirecting to Google/GitHub, `POST /api/auth/oauth-intent` saves the chosen role & intent in short-lived `HttpOnly` cookies (`br_oauth_role`, `br_oauth_intent`). On callback, existing accounts keep their saved role permanently; brand-new/unset accounts bind their role once (or land on `/auth/select-role` if no role cookie exists).
- **Protected Routes & Zero Wrong-Role Flash:** Both Next.js middleware **and** server layouts ([client/layout.tsx](frontend/src/app/client/layout.tsx), [developer/layout.tsx](frontend/src/app/developer/layout.tsx)) verify `getUser()` and role before rendering any dashboard HTML.
- **Logout:** Calls `supabase.auth.signOut()` and redirects to `/`.
- **Delete Account:** Available as the final menu item in both Client and Developer profile dropdowns (`DeleteAccountModal` → `DELETE /api/account/delete`). Requires typing `DELETE` and requires a valid `SUPABASE_SECRET_KEY`.

---

## 10. How to Run Locally

There is **no separate backend process** to start. Run only the Next.js app in `frontend/`:
>>>>>>> 9466ab80236ae96883723f15385e021891a19697

```bash
cd frontend
npm install
npm run dev
```

<<<<<<< HEAD
Visit [http://localhost:3000](http://localhost:3000).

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
=======
Open [http://localhost:3000](http://localhost:3000).

### Other Useful Commands

```bash
# Type-check TypeScript (from repository root)
npm --prefix frontend run type-check

# Production build & start (stop `npm run dev` first so .next is not locked)
cd frontend
npm run build
npm run start
```

---

## 11. Backend API Architecture

All API endpoints are implemented as Next.js Route Handlers under `frontend/src/app/api/`:

| Route | Methods | Purpose | Auth / Role |
|---|---|---|---|
| `/api/auth/session` | `GET` | Validates JWT and returns resolved role + `profileTableReady` | Public (returns `authenticated: false` if signed out) |
| `/api/auth/oauth-intent` | `POST` | Sets `HttpOnly` `br_oauth_role` & `br_oauth_intent` cookies pre-OAuth | Public |
| `/api/auth/assign-role` | `POST` | One-time role binding for accounts with no assigned role yet | Authenticated (refuses overwrite) |
| `/api/account/delete` | `DELETE` | Permanently deletes caller's account (`{ confirmation: "DELETE" }`) | Authenticated + `SUPABASE_SECRET_KEY` |
| `/api/developers` | `GET` | Lists active, public registered developers with search/filters | Client or Developer |
| `/api/developers/[developerId]` | `GET` | Fetches single public developer profile & portfolio | Client or Developer |
| `/api/projects` | `GET`, `POST` | Lists authorized projects; Clients create projects + initial draft packet | Authenticated (`POST`: Client) |
| `/api/requests` | `GET`, `POST` | Lists invitations; Clients send requests (sets `awaiting_response`) | Authenticated (`POST`: Client) |
| `/api/requests/[requestId]` | `PATCH` | Accept (activates project + assignment + chat thread), decline, or cancel | Participant only |
| `/api/conversations` | `GET`, `POST` | Lists authorized threads; creates/reuses deduplicated conversations | Participant only |
| `/api/conversations/[conversationId]/messages` | `GET`, `POST`, `PATCH` | Fetches history, sends persisted message, marks incoming read on view | Participant only |
| `/api/files` | `GET`, `POST` | Lists authorized file metadata; uploads validated file (≤20 MB) to private bucket | Authenticated |
| `/api/files/[fileId]/download` | `GET` | Redirects to short-lived signed Storage URL | Authorized participant (RLS) |
| `/api/notifications` | `GET`, `PATCH` | Lists caller's notifications; marks one or all as read | Authenticated (self only) |
| `/api/deliverables` | `GET`, `POST`, `PATCH` | Creates/submits deliverables; Client approves or requests revisions | Project participant |
| `/api/change-requests` | `GET`, `POST`, `PATCH` | Creates and responds to scope change requests | Project participant |
| `/api/ai/analyze-brief` | `POST` | Calls Gemini API to generate Confirmed/Inferred/Unknown brief draft | Client + `GEMINI_API_KEY` |

---

## 12. Feature Implementation Status

Status reflects **actual live backend connectivity** verified during this audit:

| Feature | Status | Implementation Details |
|---|---|---|
| Supabase connection | Implemented | `NEXT_PUBLIC_SUPABASE_URL` & publishable key reach live Supabase Auth (`HTTP 200`) |
| Email/password authentication | Implemented | Real Supabase Auth (`signUp`, `signInWithPassword`, email verification required, password reset) |
| Google OAuth | Implemented | Enabled in live Supabase; `HttpOnly` cookie role preservation + `/auth/callback` + `/auth/select-role` |
| Role persistence | Partially Implemented | Code & triggers complete; falls back to `user_metadata.intended_role` until `schema.sql` & `SUPABASE_SECRET_KEY` are applied |
| Client dashboard | Partially Implemented | Full UI + server role guard + live Developer Discovery; several tabs in `useClientWorkspace.tsx` still use local/mock state |
| Developer dashboard | Partially Implemented | Full UI + server role guard + `useDeveloperWorkspace.tsx` wired to live APIs; awaiting `schema.sql` execution |
| Developer discovery | Requires Configuration | `DeveloperMarketplace.tsx` queries `/api/developers` (real DB only, no fake profiles), currently returns `[]` because `public.profiles` returns `404 PGRST205` |
| Developer profiles | Requires Configuration | `/api/developers/[developerId]` & `/developer/profile` upsert wired; awaiting `schema.sql` (`profiles`, `developer_profiles`, `portfolio_projects`) |
| Project creation | Partially Implemented | `POST /api/projects` implemented & ready; Client modal/workspace (`useClientWorkspace.tsx`) still stores local state until migrated |
| Project requests | Requires Configuration | `/api/requests` & `/api/requests/[requestId]` wired; awaiting `schema.sql` (`project_invitations`) |
| Project assignment | Requires Configuration | Atomic accept flow in `PATCH /api/requests/[requestId]` assigns developer, sets `active`, creates chat; awaiting `schema.sql` |
| Real-time messaging | Requires Configuration | API routes + Supabase Realtime subscriptions wired; Client chat falls back to local preview mode because `conversations`/`messages` return `404 PGRST205` |
| File uploads | Requires Configuration | `POST /api/files` & signed download route wired to private `briefresolve-files` bucket; awaiting `schema.sql` |
| Notifications | Requires Configuration | `/api/notifications` + Realtime wired; server-side creation requires both `schema.sql` and `SUPABASE_SECRET_KEY` |
| AI project brief generation | Requires Configuration | `POST /api/ai/analyze-brief` uses Gemini REST API; returns `503` until `GEMINI_API_KEY` is added to `frontend/.env.local` |
| Deliverables | Requires Configuration | `/api/deliverables` implemented; awaiting `schema.sql` (`deliverables` table) |
| Change requests | Requires Configuration | `/api/change-requests` implemented; awaiting `schema.sql` (`change_requests` table) |
| Account deletion | Requires Configuration | Dropdown + confirmation modal + `DELETE /api/account/delete` implemented; returns `503` until `SUPABASE_SECRET_KEY` is set |

---

## 13. Current Known Issues

1. **Database schema not deployed (`PGRST205`):** All 13 checked `public.*` tables return `HTTP 404` on the live Supabase project.
2. **`SUPABASE_SECRET_KEY` is still a placeholder:** Blocks `DELETE /api/account/delete`, server-generated notifications, and server-side immutable `app_metadata.role` writes.
3. **`GEMINI_API_KEY` is not set:** `POST /api/ai/analyze-brief` returns `503` honestly until configured.
4. **Partial Client-side legacy state:** `frontend/src/hooks/useClientWorkspace.tsx` and the Client project detail tabs / `CreateProjectModal` still keep local/demo state for some flows (while `DeveloperMarketplace.tsx` and `useDeveloperWorkspace.tsx` are already wired to live APIs).
5. **Existing routes with stubs:** `/developer/packets`, `/developer/change-requests`, `/reply/[token]`, and legacy `/(app)/*` routes remain stubs/redirects.
6. **ESLint not installed:** Running `npm run lint` in `frontend/` prompts for setup because `eslint` is absent from `devDependencies`.

---

## 14. Developer Discovery Troubleshooting (Why Your Registered Developer Is Not Appearing)

### Verified Data Flow Trace

```text
Developer registers ──▶ Supabase Auth (`auth.users`)               [WORKING ✅]
                    ──▶ DB trigger `on_auth_user_created`          [MISSING ❌]
                    ──▶ `public.profiles` row (`role='developer'`) [404 PGRST205 ❌]
                    ──▶ `public.developer_profiles` row            [404 PGRST205 ❌]
Client opens page   ──▶ `DeveloperMarketplace.tsx` calls `/api/developers`
                    ──▶ API catches `PGRST205`, returns `schemaReady: false, developers: []`
                    ──▶ UI shows empty state ("No developers have joined BriefResolve yet.")
```

**Root Cause (Confirmed Live):**
When you registered your Developer and Client accounts, Supabase Auth stored them in `auth.users`. Because **`backend/supabase/schema.sql` has not been run yet**, neither `public.profiles` nor `public.developer_profiles` exists (`HTTP 404 PGRST205`), and the `handle_new_user()` trigger was never installed. `GET /api/developers` correctly refuses to return hardcoded mock profiles or client accounts, so it returns an empty array.

### Exact Fix

1. Run the full SQL script [backend/supabase/schema.sql](backend/supabase/schema.sql) in **Supabase Dashboard → SQL Editor**.
2. Verify your existing accounts were backfilled into `public.profiles` by running this query in the SQL Editor:
   ```sql
   select user_id, email, role, account_status, profile_completed
   from public.profiles;
   ```
3. If your Developer account was created via Google OAuth before `intended_role` was saved (so it doesn't appear or shows as `client`), inspect `auth.users` and set the intended role explicitly:
   ```sql
   select id, email, raw_app_meta_data, raw_user_meta_data
   from auth.users;
   ```
   *(If you need to update a specific user's role manually in SQL Editor, do it as `postgres`/service role in Supabase SQL Editor — users cannot change their own role via the browser API.)*
4. Log in as the **Developer**, open **My Profile** (`/developer/profile`), add your headline, bio, skills, and location, and click **Save Changes**. That upserts `public.developer_profiles` with `is_public = true`.
5. Refresh the **Client** dashboard (`/client/dashboard`). Your registered Developer account will now appear via `GET /api/developers`.

---

## 15. Common Errors and Solutions

| Symptom / Error | Likely Cause | Where to Check | Fix |
|---|---|---|---|
| `HTTP 404 (PGRST205): Could not find the table 'public.profiles'` | `schema.sql` was not executed in Supabase | Supabase SQL Editor / Table Editor | Run [backend/supabase/schema.sql](backend/supabase/schema.sql) |
| Developer missing in Client Discovery | Missing tables, `account_status !== 'active'`, `is_public = false`, or `role !== 'developer'` | `public.profiles`, `public.developer_profiles`, `GET /api/developers` | Deploy `schema.sql`, confirm `role = 'developer'` & `account_status = 'active'`, save developer profile |
| Google OAuth redirects to login error or wrong URL | Redirect URL missing in Supabase allowlist | Supabase → Auth → URL Configuration | Add `http://localhost:3000/auth/callback` (and production URL) |
| Account lands on `/auth/select-role` | Account has no saved role (e.g., pre-fix Google account) | `public.profiles` & `auth.users.raw_app_meta_data` | Select Client or Developer once on `/auth/select-role` |
| `503: Account deletion requires SUPABASE_SECRET_KEY` | Placeholder key in `frontend/.env.local` | `frontend/.env.local` | Replace placeholder with rotated Supabase Secret / Service Role key and restart dev server |
| `503: GEMINI_API_KEY is not configured` | Missing Gemini key | `frontend/.env.local` | Add `GEMINI_API_KEY=...` and restart dev server |
| `401 / 403` on API routes or empty RLS results | Session expired or user is not a project/conversation participant | `src/lib/supabase/api-auth.ts`, RLS policies in `schema.sql` | Sign in again; verify `client_id` / `assigned_developer_id` membership |
| File upload fails (`400` or storage error) | File > 20 MB, disallowed MIME type, or bucket missing | `src/app/api/files/route.ts`, Supabase Storage | Check bucket `briefresolve-files` exists (`schema.sql` Section 18) and file type is allowed |
| Realtime chat does not push new messages | Tables not added to `supabase_realtime` publication | Supabase → Database → Publications | Run `schema.sql` Section 17 (`messages` & `notifications`) |
| `TS6053` or `.next` lock errors on Windows | Sandbox type path or `next build` run while `next dev` is running | Terminal / `frontend/.next` | Stop `next dev` before running `next build`; run `type-check` with full local `@types` access |

---

## 16. Production Deployment Notes

- Host `frontend/` on a Next.js 15-compatible platform (e.g., Vercel) with root directory set to `frontend`.
- Configure **all** environment variables from Section 6 in your host's secret manager (never commit `.env.local`).
- Add your production domain callback (`https://YOUR_DOMAIN/auth/callback`) to **Supabase → Authentication → URL Configuration** and set **Site URL** to your production domain.
- Ensure `backend/supabase/schema.sql` is applied on your production Supabase project and RLS remains **enabled** on every table and storage bucket.
- Do **not** expose `SUPABASE_SECRET_KEY` or `GEMINI_API_KEY` with a `NEXT_PUBLIC_` prefix.
- Note that `br_oauth_role` and `br_oauth_intent` cookies are automatically marked `Secure` when `NODE_ENV === 'production'`.
>>>>>>> 9466ab80236ae96883723f15385e021891a19697
