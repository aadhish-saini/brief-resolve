# BriefResolve

BriefResolve turns a vague client request into a brief with source evidence, recorded scope decisions, and an assigned developer's kickoff review.

[Production site](https://frontend-kappa-beryl-61.vercel.app/)

## Run locally

Use Node.js 22 or later and a test Supabase project. Enable Clerk's native Supabase integration in both dashboards. On a new project, apply [the base schema](backend/supabase/schema.sql), then apply [the migrations](backend/supabase/migrations) in filename order. On an existing project, apply pending migrations in order.

```sh
cd frontend
npm ci --ignore-scripts
cp .env.example .env.local
npm run dev -- --hostname localhost --port 3002
```

Fill in the two Clerk keys, Supabase URL, Supabase publishable key, and server-only Supabase secret in `.env.local`. Add `GEMINI_API_KEY` for AI analysis. Standard questions work without a Gemini key. Start or restart the server after setting the variables and open [localhost:3002](http://localhost:3002). [Frontend setup](frontend/README.md)

For Vercel, set the project root to `frontend/`, add the same variables to the deployment environment, and redeploy. The application's `/api/health` reports whether the database is reachable and the workflow migration and server key are configured. Verify the main client and developer journeys using separate accounts after deploying.

The workspaces also include developer profiles, project invitations, project-specific messaging with delivery and read receipts, and notification preferences.

## Round 3 improvements

1. **BriefResolve API.** A client issues a revocable token from **My Projects → BriefResolve API**. The integration submits a raw request, receives quoted requirements and Yes/No questions, and posts decisions to obtain the finalized brief as JSON. The result also appears in the client's workspace. [OpenAPI spec](frontend/public/briefresolve.openapi.json) · [Postman collection](frontend/public/briefresolve.postman_collection.json)
2. **Scope Change Tracker.** The client edits the source in an existing project. The tracker compares source excerpts, records additions, removals, changes, and contradictions, and retains answers whose scope still applies. The affected decisions return to clarification before the client publishes the revised brief.
3. **Developer Review Before Kickoff.** After accepting the invitation, the assigned developer flags a specific requirement with a Yes/No question. The client records the answer and resolution. Both see the decision in Kickoff Review and the project brief records it.

## Architecture

The Next.js workspace and versioned API share the same TypeScript service and PostgreSQL brief. Clerk verifies user identity, and Supabase maps it to a stable client or developer profile. The integration token is scoped to its issuing client and stored as a hash. AI and standard analysis both return source-backed requirements and questions. PostgreSQL transactions persist briefs, revisions, packet versions, and kickoff decisions. Ownership, row locks, and request fingerprints protect writes against cross-account access, duplicates, and concurrent edits.

## Verification and roadmap

<<<<<<< HEAD
## O. Environment Variables

Create `frontend/.env.local` using these placeholders (do **not** commit real keys):

```env
# --- Supabase (Required) ---
# Obtain from Supabase Dashboard -> Project Settings -> API
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY

# --- Supabase Server-Only (Required for account deletion, server notifications & admin actions) ---
# NEVER prefix with NEXT_PUBLIC_
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SERVICE_ROLE_OR_SECRET_KEY
SUPABASE_JWKS_URL=https://YOUR_PROJECT_REF.supabase.co/auth/v1/.well-known/jwks.json

# --- AI Provider (Required for live AI mode; optional if using Standard checklist) ---
# Default provider is Gemini (Google AI Studio)
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
# Optional overrides:
# AI_PROVIDER=gemini
# GEMINI_MODEL=gemini-3.5-flash-lite
# GROQ_API_KEY=YOUR_GROQ_API_KEY

# --- hCaptcha (Optional) ---
NEXT_PUBLIC_HCAPTCHA_SITE_KEY=YOUR_HCAPTCHA_SITE_KEY

# --- Distributed Rate Limiting via Upstash Redis REST (Optional; falls back to memory) ---
# UPSTASH_REDIS_REST_URL=https://YOUR_UPSTASH_URL.upstash.io
# UPSTASH_REDIS_REST_TOKEN=YOUR_UPSTASH_REDIS_REST_TOKEN

# --- Optional Rate-Limit Overrides (requests per 60s window) ---
# RL_AUTH_LIMIT=15
# RL_AI_LIMIT=8
# RL_SEARCH_LIMIT=60
# RL_CHAT_LIMIT=45
# RL_MUTATION_LIMIT=30
# RL_UPLOAD_LIMIT=15
```

| Variable | Required | Scope | Where Obtained |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Client + Server | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Client + Server | Supabase → Settings → API (anon/publishable key only) |
| `SUPABASE_URL` | Yes (server admin) | Server only | Supabase → Settings → API |
| `SUPABASE_SECRET_KEY` | Yes (account delete / admin ops) | Server only | Supabase → Settings → API (secret/service_role key) |
| `SUPABASE_JWKS_URL` | Optional (auto-derived) | Server only | `<SUPABASE_URL>/auth/v1/.well-known/jwks.json` |
| `GEMINI_API_KEY` | Yes for live AI | Server only | Google AI Studio |
| `AI_PROVIDER` | Optional (`gemini` default) | Server only | Manual (`gemini` or `groq`) |
| `GEMINI_MODEL` | Optional | Server only | Manual override |
| `GROQ_API_KEY` | Only if `AI_PROVIDER=groq` | Server only | Groq Console |
| `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` | Optional | Client | hCaptcha Dashboard |
| `UPSTASH_REDIS_REST_URL` / `TOKEN` | Optional | Server only | Upstash Console |
| `RL_*_LIMIT` | Optional | Server only | Manual numeric overrides |

---

## P. Deployment Guide (Vercel)

1. Push the clean repository root to GitHub (ensure `frontend/` contains only frontend source files and no nested `.git` folder).
2. Import the repository in **Vercel**.
3. Set **Root Directory** to `frontend`.
4. Keep default Next.js build settings:
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build`
   - **Output Directory:** `.next` (handled automatically by Next.js)
5. Add all required environment variables from [Section O](#o-environment-variables) under **Settings → Environment Variables** for Production (and Preview as needed).
6. Update **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://your-production-domain.vercel.app`
   - **Redirect URLs:**
     - `https://your-production-domain.vercel.app/auth/callback`
     - `https://your-production-domain.vercel.app/reset-password`
7. Update Google/GitHub OAuth authorized origins if you restrict domains.
8. Verify deployment by visiting:
   - `https://your-production-domain.vercel.app/api/health` → expect `status: "ok"`, `services.supabase: "up"`, `services.ai: "configured"`.
   - Test signup/login, OAuth callback, project creation, AI clarification, and chat between two separate accounts.

**Common Production Troubleshooting:**
- `PGRST205` / missing table errors → execute `schema.sql` and migrations in Supabase SQL Editor.
- OAuth loops back to login → verify exact `/auth/callback` redirect URL in Supabase URL Configuration.
- Account deletion fails with `503` → ensure valid server-only `SUPABASE_SECRET_KEY` is configured in Vercel.
- Live AI returns `503` → confirm `GEMINI_API_KEY` is set (without quotes) and redeploy.

---

## Q. Testing and Validation

### Automated Tests (`frontend/tests/`)
Run from `frontend/`:
```bash
npm test
npm run type-check
npm run build
```

Existing automated test files (24 unit tests verified passing via `node --test tests/*.test.mjs`):
- `ai-workflow.test.mjs` — Gemini default mode + follow-up batch, standard offline mode, missing API key `503` behavior, 30-question cap.
- `chat.test.mjs` — unique client message IDs, WhatsApp status transitions, snake_case normalization, optimistic/Realtime deduplication, monotonic receipts, retry recovery, pagination ordering, receipt Zod validation.
- `invitations.test.mjs` — team credits (`CritCodes`) and UUID validation rejecting local `proj-*` IDs.
- `notifications.test.mjs` — role-based notification filtering (client = messages only; developer = messages + requests) and audio path check.
- `security.test.mjs` — magic-byte file checks (PDF/PNG/JPEG), filename sanitization, open-redirect blocking, Zod URL/length validation, in-memory rate limiter with `Retry-After`.

### Manual End-to-End Verification Checklist
Run manually against a live Supabase project with migrations applied:
- [ ] Email registration and login for both Client and Developer accounts.
- [ ] Google and GitHub OAuth sign-in and one-time `/auth/select-role` assignment.
- [ ] Cross-role route blocking (Client cannot access `/developer/*` and vice versa).
- [ ] Password recovery flow (no current-password prompt) and authenticated password change.
- [ ] Project creation using both AI mode and Standard mode.
- [ ] Answering partial clarification questions, refreshing, and resuming at the first unanswered question.
- [ ] Generating and exporting (Markdown / Print PDF) the final Project Report.
- [ ] Packet version history viewing *(note: automated diff comparison UI is not yet built)*.
- [ ] Sending a project invitation (real UUID) and verifying instant developer notification + sound.
- [ ] Accepting/declining an invitation and confirming live status sync across both dashboards.
- [ ] Real-time client–developer messaging: optimistic send, ticks (`sent` → `delivered` → `read`), retry on failure, pagination, and mobile WhatsApp full-screen navigation + Back button.
- [ ] Responsive visual verification at `320px–430px` mobile and `1280px–1920px` desktop widths.
- [ ] Unauthorized access attempts (`401`/`403`) and duplicate submit prevention.

---

## R. Known Limitations

- **Database Setup Required Manually:** The SQL schema (`backend/supabase/schema.sql`) and 5 migrations must be executed manually in the Supabase SQL Editor before live database features function.
- **Automated Brief Version Diff UI Not Built:** `packet_versions` stores immutable snapshots, but side-by-side visual diffing between two versions is not yet implemented.
- **Automated Multi-Message Conflict Detection Not Built:** The schema and demo UI support a `'conflicting'` category, but automated contradiction detection across separate client messages in live `analysis.mjs` is not yet implemented.
- **Placeholder Routes Still Present:** `/reply/[token]`, `/developer/packets`, `/developer/change-requests`, and legacy `(app)/*` routes (`/dashboard`, `/projects/new`, `/projects/[id]/*`) currently display placeholder or redirect views rather than full live pages.
- **ESLint Not Installed:** `npm run lint` is defined in `frontend/package.json`, but `eslint` is not currently installed in `devDependencies`.
- **Single-Node Rate Limit Fallback:** Without `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, rate limiting uses an in-memory map (per instance, resets on restart).
- **Legal Placeholders:** `/terms` and `/privacy` contain placeholders (`[Company Legal Name]`, `[Contact Email]`, etc.) that must be replaced before public commercial launch.
- **No `LICENSE` File:** Repository licensing has not yet been formally specified.

---

## S. Future Roadmap

*(Planned enhancements — not currently implemented)*

- Automated side-by-side requirement diff viewer for `packet_versions`.
- Multi-message contradiction / conflict detection engine in live AI analysis.
- Complete public expiring `/reply/[token]` client response portal (no login required).
- Full live developer views for `/developer/packets` and `/developer/change-requests`.
- Expanded project categories and industry-specific brief templates.
- Integrations with external issue/project trackers (Linear, Jira, GitHub Issues).
- Automated AI evaluation benchmarks and scope risk analytics.
- ESLint configuration and CI workflow (GitHub Actions) plus Playwright end-to-end tests.

---

## T. Team and Contributions

- **Team Name:** CritCodes
- **Event:** CodeWarriors India 2026

Verified from `frontend/src/lib/team-credits.mjs`:

| Member | Role | Contributions |
|---|---|---|
| Kashvi | Team Lead | *[Add verified contribution summary]* |
| Swasti Gupta | Member | *[Add verified contribution summary]* |
| Yuvraj Singla | Member | *[Add verified contribution summary]* |
| Aadhish Saini | Member | *[Add verified contribution summary]* |
| Vineet Singh Saini | Member | *[Add verified contribution summary]* |

---

## U. Project Links

- **Live Application:** `[Insert Vercel Production URL]`
- **GitHub Repository:** `[Insert Public GitHub Repository URL]`
- **Product Documentation:** `[Insert Documentation / Demo Video URL]`

---

## V. License and Acknowledgements

- **License:** No `LICENSE` file is currently present in the repository. Add a license (e.g., MIT) before public distribution if desired.
- **Acknowledgements:** Built with Next.js, React, TypeScript, Tailwind CSS, Supabase (Auth, PostgreSQL, Storage, Realtime), Google Gemini API, Zod, Lucide Icons, Framer Motion, Lottie React, and hCaptcha.


---

## Round 3 Features & Dual-Mode Clerk Authentication Integration

The following features have been selectively integrated while preserving all existing BriefResolve functionality, legal pages, help guides, team credits (`CritCodes`), chat receipts, notifications, hCaptcha, and rate limiting:

1. **BriefResolve Public API (`/api/v1/briefs`)** — Bearer `br_...` token auth (SHA-256 hashed in `brief_api_keys`), `POST /api/v1/briefs`, `GET /api/v1/briefs/[id]`, `POST /api/v1/briefs/[id]/answers`, `POST /api/v1/briefs/[id]/finalize`, key management UI at `/client/integrations`, OpenAPI 3.1 spec, Postman collection, and `/docs/api`.
2. **Scope Change Tracker** — `GET/POST /api/ai/clarify/[projectId]/scope`, deterministic regex + Jaccard reconciliation (`brief-workflow.mjs`), `brief_scope_revisions` history table, and `ScopeRevisionPanel.tsx` in the client project workspace.
3. **Developer Review Before Kickoff** — `GET/POST/PATCH /api/projects/[projectId]/kickoff`, `brief_kickoff_blockers` table, atomic invitation/blocker RPCs, and shared `KickoffReviewPanel.tsx` in both client and developer project workspaces.
4. **Dual-Mode Clerk Authentication (`usesClerk()`)** — Enabled only when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set; leaves Supabase Auth untouched when blank. Includes password-verified existing-account linking (`POST /api/auth/link-existing-account` + `briefresolve_link_clerk_to_existing_profile`) and Clerk-compatible account deletion (`DELETE /api/account/delete`).

### Manual Migration Order (Do Not Run Against Prod Automatically)

1. Apply `backend/supabase/migrations/20261227_clerk_identity.sql` (only needed when enabling Clerk; preserves existing `profiles.user_id` UUIDs).
2. Apply `backend/supabase/migrations/20261228_brief_workflow.sql` **coordinated with deploying the updated frontend/API routes** (revokes direct `authenticated` write grants on `ai_clarification_projects` and `project_invitations` in favor of `service_role` RPCs).
3. Ensure `SUPABASE_SECRET_KEY` (server-only) is configured in `.env.local` and Vercel.
4. See [docs/round3-verification.md](docs/round3-verification.md) for the QA walkthrough and `frontend/scripts/verify-release.mjs` for deployment probing.
=======
Run `npm test` and `npm run type-check` from `frontend/`. Use the [Round 3 walkthrough](docs/round3-verification.md) to verify the three commitments with separate client and developer accounts. The post-event roadmap prioritizes event notifications for integration partners, organization-owned keys, and a revision export for agency records.
>>>>>>> 91f843f928edc5716c95893dbadff00ac6517836
