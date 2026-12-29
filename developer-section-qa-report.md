# BriefResolve — Developer Section End-to-End QA Report

**Production URL:** `https://aadhishsaini.cv` (active session on `https://www.aadhishsaini.cv`)  
**Repository:** `https://github.com/aadhish-saini/brief-resolve`  
**Audit Date:** 2026-12-29  
**Mode:** Strictly testing-only (zero source code, database schema, environment variable, or deployment modifications made during this audit; existing uncommitted local Client QA changes from the prior task were left untouched).

---

## A. Executive Summary

- **Overall Result:** **NOT READY FOR PRODUCTION** (core Developer auth, RBAC, IDOR protection, Dashboard, Help, and responsive shell work cleanly, **but** multiple visible pages are empty stubs, Developer profile links accept `javascript:` and invalid URLs, notification preferences and file metadata logging are local-only, and two-account workflows remain blocked for live verification).
- **Total Tests Attempted:** **40**
  - **PASS:** 19
  - **PARTIAL:** 5
  - **FAIL:** 5
  - **NOT IMPLEMENTED:** 4
  - **BLOCKED:** 6
  - **NOT TESTED:** 1
- **Critical / High Issues:**
  1. `javascript:alert(1)` and `not-a-url` accepted & persisted to Supabase `developer_profiles` (`BUG-DEV-001`, High — mitigated at click time only by React).
  2. `/developer/change-requests` and `/developer/packets` are 14-line empty stub pages (`BUG-DEV-002`, High).
  3. `/developer/files` `"Log File Metadata"` (`addDeveloperFile`) is local React state only with zero API call (`BUG-DEV-003`, High).
  4. `/developer/settings` notification preference toggles are ephemeral `useState` only and reset on reload (`BUG-DEV-004`, Medium).
  5. High live API latency (`1.2 s – 4.5 s` per endpoint) and redundant 9-call bootstrap on every Developer page load (`BUG-DEV-005`, Medium).
- **Production Readiness:** **NOT READY FOR PRODUCTION** until P0/P1 defects are fixed and a full two-account Client–Developer live run completes.

---

## B. Environment Verification

- **Production URL:** `https://www.aadhishsaini.cv` (primary apex `https://aadhishsaini.cv` also live; note no canonical `308` redirect between `www` and apex).
- **Developer Authentication:** Logged in via Supabase Auth (`aadhishsainiii@gmail.com`, user ID `76134a9c-19f2-404e-b9cf-5015e08299f7`).
- **Role Verification (Backend/DB):** `GET /api/auth/session` returned `200`:
  - `authenticated: true`
  - `role: "developer"`
  - `roleSource: "profile"`
  - `profileTableReady: true`
  - `redirectPath: "/developer/dashboard"`
- **Backend & Database Connectivity:** `GET /api/health` returned `200` (`4,543 ms`):
  - `status: "ok"`, `auth: "supabase"`, `supabase: "up"`, `workspace: "ready"`, `ai: "configured"`.
- **Test Conditions:** Fresh Developer QA account with **0** assigned projects, **0** pending invitations, **0** files, **0** conversations, **0** notifications. Existing `QA Bakery Test Project` (`3045979f-a8f1-4d44-b033-384df89c873b`) was preserved and used read-only for RBAC/IDOR checks.

> **Cleanup note:** During Profile validation testing, `QA Test Developer`, `Remote, QA`, `QA testing bio <script>alert(1)</script>`, `JavaScript, javascript, TypeScript`, `javascript:alert(1)`, and `not-a-url` were saved to the QA developer account (`76134a9c-...`) to prove backend acceptance & reload persistence. No other users' data was touched. Clearing those test values in `/developer/profile` via manual edit is recommended after reviewing the bug reproduction.

---

## C. Feature-by-Feature Results

| Module | Test Case | Status | Evidence | API / Backend Verification | Issue |
| --- | --- | --- | --- | --- | --- |
| Auth & Account | Developer session & DB role | PASS | Logged in on `/developer/dashboard` | `GET /api/auth/session` `200`, `role: "developer"`, `roleSource: "profile"` | None |
| Auth & Account | `/api/health` connectivity | PASS | Healthy JSON payload | `GET /api/health` `200` (`4,543 ms`), `supabase: "up"`, `ai: "configured"` | High latency (4.5 s) |
| Auth & Account | Developer blocked from `/client/dashboard` | PASS | Redirect response returned | `fetch('/client/dashboard', { redirect: 'manual' })` → `opaqueredirect` | None |
| Auth & Account | Developer RBAC on Client-only APIs | PASS | Properly denied | `GET /api/ai/clarify?projects=1` `403`; `POST /api/ai/clarify` `403`; `GET /api/integrations/keys` `403`; `POST /api/change-requests` unrelated `403` | None |
| Auth & Account | API validation on bad UUIDs / JSON | PASS | Rejects malformed payloads cleanly | `GET /api/change-requests?projectId=not-a-uuid` `400`; `GET /api/deliverables?projectId=not-a-uuid` `400`; `GET /api/files/not-a-uuid/download` `400`; malformed CR POST `400` | None |
| Auth & Account | Logout flow | NOT TESTED | Button present in menu & Settings | Not clicked to preserve active Developer session | Preserved session |
| Dashboard | Load stats & empty states | PASS | Shows 0% profile, 0 active, 0 requests, 0 deliverables, 0 messages | All 9 live Supabase/API requests returned `200` | No dummy/hardcoded data |
| Dashboard | Console errors & image checks | PASS | 0 JS console errors, 3/3 images loaded with `alt` | Only DevTools a11y issue (`id`/`name` on search input) | Minor a11y |
| Profile | Edit & persist profile fields across reload | PASS | Title, location, bio, languages persisted after full reload | `PATCH /rest/v1/profiles` `204`; `POST /rest/v1/developer_profiles` `201` | None |
| Profile | Bio XSS `<script>alert(1)</script>` escaping | PASS | Rendered as plain text; no script execution | Saved in `profiles.bio` and safely escaped by React | None |
| Profile | Link URL validation (`javascript:` & invalid URL) | FAIL | Both `javascript:alert(1)` and `not-a-url` saved to DB | `POST /rest/v1/developer_profiles` `201`; rendered broken relative link `/developer/not-a-url` | `BUG-DEV-001` |
| Profile | Duplicate case-insensitive skills (`JavaScript`, `javascript`) | FAIL | Both saved and rendered separately | No deduplication on save | `BUG-DEV-006` |
| Profile | Profile picture upload | NOT IMPLEMENTED | Only initials/OAuth avatar shown in Edit Profile | No upload input present | Missing feature |
| Profile | Education input, heading spacing & empty `()` | PARTIAL | `04. Experience ()`, blank values under `PRICING`/`DURATION`/`WORK TYPES`, no Education input | Heading formatting inconsistent (`01.Personal` vs `02. Technical`) | `BUG-DEV-007` |
| Project Marketplace | Developer Discover Projects page | NOT IMPLEMENTED | No browse/marketplace route exists for Developers | Invite-only via `/developer/requests` | Missing feature |
| Invitations | `/developer/requests` listing & empty state | PASS | Tabs (`Pending`/`Accepted`/`Declined`/`All Requests`) show `0` | `GET /api/requests` `200` (`2,130 ms`) | Copy says `"No matching"` even when total is `0` |
| Invitations | Invalid UUID on `PATCH /api/requests/[id]` | PARTIAL | Returned `404` `"Invitation not found."` | `PATCH /api/requests/not-a-uuid` `404` | Should return `400` for invalid UUID |
| Invitations | Accept / Decline / Duplicate / Expired lifecycle | BLOCKED | No pending invitations on QA Developer account | Backend RPC `briefresolve_reply_to_invite` verified in code | Needs Client account invite |
| My Projects | `/developer/projects` listing & filters | PASS | Empty state & status filter tabs render | `GET /api/projects` `200` (`1,896 ms`) | None |
| My Projects | IDOR: open unrelated `QA Bakery Test Project` | PASS | Renders `"Project not found"` with link back | `GET /api/projects/<bakery-id>/kickoff` `404` | None |
| Project Packets | `/developer/packets` page | NOT IMPLEMENTED | Heading & subtitle only; blank body | Zero API calls (`packets/page.tsx` is a 14-line stub) | `BUG-DEV-002` |
| Project Packets | Project Brief, version history & export inside project | BLOCKED | No assigned project on QA Developer account | Client QA previously found empty Version History modal | Needs accepted project |
| Kickoff Review | Unrelated project kickoff RBAC | PASS | Denied cleanly | `GET /api/projects/<bakery-id>/kickoff` `404` | None |
| Kickoff Review | Submit / view / resolve kickoff blockers | BLOCKED | No assigned project on QA Developer account | Code inspected (`kickoff/route.ts` enforces role + Yes/No regex) | Needs accepted project |
| Messaging | `/developer/messages` empty state & Realtime | PASS | `"Supabase Realtime connected"`, no dummy `RD`/`EM` shortcuts | `GET /api/conversations` `200` (`1,525 ms`) | Clean vs Client rail bug |
| Messaging | Two-account chat send/receive & WhatsApp ticks | BLOCKED | No conversations on QA Developer account | `MessageStatusTicks` & `getMessageStatus` wired in `/developer/messages` | Needs Client account |
| Messaging | Project-detail `Messages` tab receipt ticks | NOT IMPLEMENTED | `developer/projects/[projectId]/page.tsx:362` renders text + timestamp only | Omits `MessageStatusTicks` component | `BUG-DEV-008` |
| Change Requests | `/developer/change-requests` page | FAIL | Blank body below subtitle; zero API calls | `change-requests/page.tsx` is a 14-line stub; claims auto packet versioning | `BUG-DEV-002` |
| Change Requests | Project-detail `Change Requests` tab & API | PARTIAL | Calls `PATCH /api/change-requests` | No error check/rollback on failure; Approve/Decline buttons stay visible after decision | `BUG-DEV-009` |
| Deliverables & Files | `/developer/files` listing & filters | PASS | Filters & empty state render cleanly | `GET /api/files` `200` (`1,698 ms`) | 5 inputs lack `id`/`name` |
| Deliverables & Files | `"Log File Metadata"` (`addDeveloperFile`) persistence | FAIL | Updates React state only; zero network request | `useDeveloperWorkspace.tsx:1372–1386` generates local `file-${Date.now()}` ID | `BUG-DEV-003` |
| Deliverables & Files | Deliverable submission (upload/link) & review | BLOCKED | No assigned project; `POST /api/deliverables` missing `uuidSchema` on `projectId` | Project-detail tab has only `"Mark Submitted"` with no file/URL UI or error rollback | Needs assigned project |
| Notifications | List load & read/mark-all API wiring | PASS | Dropdown shows 0 unread cleanly | `GET /api/notifications` `200` (`1,561 ms`), `PATCH` wired in hook | Live delivery blocked |
| Settings | Profile fields (`Full Name`, `Headline`, `Short Bio`) persist | PASS | `QA Test Developer` & bio reflected immediately from DB on `/developer/settings` | Saved in `profiles` & `developer_profiles` | Raw `profiles.role` text exposed |
| Settings | All 5 Notification preference toggles persist | FAIL | Toggling `Email Notifications` OFF showed `"Notification preferences updated."` with zero API call; **reverted to checked on reload** | `developer/settings/page.tsx:23–29` uses ephemeral `useState` | `BUG-DEV-004` |
| Settings | Account deletion modal safeguards | PASS | Requires typing `DELETE`, button disabled until matched, labeled Close & Cancel | Stopped before destructive confirmation | None |
| Help & Support | Guides, FAQs, GitHub tracker, Kickoff review guide | PASS | Renders cleanly, 0 JS errors, 3/3 images loaded | Static/support links valid | None |
| Email Integration | Resend / SMTP developer notifications | BLOCKED | Server-side `sendUserNotificationEmail` hooks present in API routes | Rotated Resend key not yet saved in Supabase SMTP (Tab 11) | Needs SMTP/Resend setup |
| Responsiveness | Overflow across 6 viewports (`375`–`1920`) | PASS | `scrollWidth === innerWidth` at `375`, `390`, `768`, `1024`, `1366`, `1920` | Measured via DevTools `emulate` on `/developer/dashboard` | None |
| Accessibility | Form labels & `id`/`name` attributes | PARTIAL | DevTools reports missing `id`/`name` (`1` on Dashboard/Requests/Projects/Settings, `2` on Messages, `5` on Files); unlabeled Edit Profile inputs | Confirmed in DevTools console issues & a11y snapshot | `BUG-DEV-010` |

---

## D. Critical Bugs

| Bug ID | Module | Severity | Category | Repro & Evidence |
| --- | --- | --- | --- | --- |
| **BUG-DEV-001** | Developer Profile (`/developer/profile`) | **High** | Frontend / Backend / Security | Enter `javascript:alert(1)` in GitHub URL and `not-a-url` in Portfolio URL → click `Save Changes`. **Expected:** rejected with inline/server validation error. **Actual:** `POST /rest/v1/developer_profiles` returned `201` and saved both. React blocked executing `javascript:` on click, while `not-a-url` rendered broken link `https://www.aadhishsaini.cv/developer/not-a-url`. |
| **BUG-DEV-002** | `/developer/change-requests` & `/developer/packets` | **High** | Frontend | Open either route directly. **Expected:** real list or empty state from Supabase. **Actual:** both are 14-line static stubs showing only a heading and subtitle (`0` API calls). `/developer/change-requests` also claims approved requests automatically spawn new Project Packet versions, which `PATCH /api/change-requests` does not do. |
| **BUG-DEV-003** | My Files (`/developer/files`) | **High** | Frontend / Backend | Click `"Log File Metadata"` (`useDeveloperWorkspace.tsx:1372–1386`). **Expected:** `POST /api/files` persistence. **Actual:** local `setFiles()` only with synthetic `file-${Date.now()}` ID — disappears on refresh. |
| **BUG-DEV-004** | Developer Settings (`/developer/settings`) | **Medium** | Frontend / Backend | Toggle `Email Notifications` OFF → toast says `"Notification preferences updated."` with **0 network requests** → reload → checkbox reverts to **checked**. All 5 toggles are ephemeral `useState` (`developer/settings/page.tsx:23–29`). Also leaks raw `profiles.role` text. |
| **BUG-DEV-005** | Performance / Shell Bootstrap | **Medium** | Frontend / Backend | Every Developer page load re-fetches all 9 endpoints (`auth/v1/user`, `profiles`, `developer_profiles`, `portfolio_projects`, `/api/projects`, `/api/requests`, `/api/files`, `/api/conversations`, `/api/notifications`). Single API calls take `1.2 s – 4.5 s` (`/api/health`: `4,543 ms`). |
| **BUG-DEV-006** | Developer Profile Skills | **Low** | Frontend | Entering `JavaScript, javascript, TypeScript` saves and displays both `JavaScript` and `javascript` without case-insensitive deduplication. |
| **BUG-DEV-007** | Developer Profile UI | **Low** | Frontend | `04. Experience ()` shows empty parentheses; headings mix spacing (`01.Personal` vs `02. Technical`); blank values beside `PRICING`, `DURATION`, `WORK TYPES`; no Education editor input. |
| **BUG-DEV-008** | Project-detail Messages tab | **Low** | Frontend | `developer/projects/[projectId]/page.tsx` renders messages without `MessageStatusTicks`, unlike `/developer/messages`. |
| **BUG-DEV-009** | Project-detail CR & Deliverables tabs | **Medium** | Frontend / Backend | `respondToChangeRequest` & `submitDeliverable` optimistically mutate state with no error check/rollback (`useDeveloperWorkspace.tsx:1312–1369`); CR Approve/Decline buttons stay visible regardless of status; `POST /api/deliverables` omits `uuidSchema` check on `projectId`. |
| **BUG-DEV-010** | Accessibility | **Low** | Frontend | Edit Profile fields lack `<label htmlFor>` associations; header search, `/developer/files` filters (`5`), and `/developer/messages` search (`2`) lack `id`/`name` attributes. |

---

## E. Security Findings

### Confirmed
- **Missing URL scheme validation on Developer Profile (`BUG-DEV-001`):** `javascript:` and relative strings are persisted directly into `developer_profiles` via client-side Supabase REST insert/update (mitigated only by React's runtime anchor sanitizer). Should validate `http:`/`https:` strictly on both client and DB/API.
- **Unvalidated UUID in `POST /api/deliverables` (`route.ts:61`):** Checks `if (!projectId || !title)` instead of `uuidSchema.safeParse(projectId)`.
- **Minor error consistency:** `PATCH /api/requests/not-a-uuid` returns `404` instead of `400`; `GET /api/change-requests?projectId=<unrelated-uuid>` and `GET /api/deliverables?projectId=<unrelated-uuid>` return `200 []` (RLS blocks leakage safely, zero unauthorized rows returned, though `403`/`404` is clearer).

### Verified Secure (PASS)
- Server-side Developer role strictly resolved from `profiles.role` (`roleSource: "profile"`).
- Client routes (`/client/dashboard`) redirect Developer sessions server-side (`opaqueredirect`).
- Client-only APIs return `403` (`/api/ai/clarify` GET/POST, `/api/integrations/keys`).
- Cross-project IDOR blocked (`/developer/projects/<bakery-id>` → `"Project not found"`, `GET .../kickoff` → `404`, `POST /api/change-requests` → `403`).
- Bio `<script>alert(1)</script>` properly escaped as plain text.
- Account deletion requires typing exact `DELETE` confirmation; destructive button disabled until matched.

### Untested (Require Second Account / Live Credentials)
- Cross-developer `profiles` / `developer_profiles` write attempt (avoided mutating real user rows).
- Live file upload MIME/magic-byte rejection on `POST /api/files` (no assigned project).
- Two-account chat authorization & receipt patching.

---

## F. Client–Developer Integration Results

| Workflow Stage | Status | Notes |
| --- | --- | --- |
| 1–3. Client creates project, clarifies, finalizes packet | PASS *(prior Client QA)* | `QA Bakery Test Project` persisted (`v3`) via Standard mode; Gemini AI `mode: "ai"` failed `502` |
| 4–6. Client invites developer → Developer accepts | BLOCKED | Requires coordinated Client → Developer test invitation |
| 7–13. Developer workspace, brief review, kickoff blockers | BLOCKED | Requires accepted project on Developer QA account |
| 14. Real-time chat + WhatsApp read receipts | BLOCKED | Requires active thread between Client & Developer accounts |
| 15–16. Change Request roundtrip | FAIL *(prior Client QA)* + BLOCKED *(live Dev)* | Client `ChangeRequestsTab` is local-only on production; `/developer/change-requests` is a stub |
| 17–19. Deliverable submission & Client review | BLOCKED | Requires accepted project + Client approval account |

---

## G. Performance Results (Live Production Measurements)

| Endpoint / Metric | Status | Measured Time |
| --- | --- | --- |
| `/developer/help` navigation TTFB / DCL / Load | `200` | `146 ms` / `1,213 ms` / `1,531 ms` |
| `GET /api/health` | `200` | `4,543 ms` |
| `GET /api/auth/session` | `200` | `1,931 ms` |
| `GET /api/projects` | `200` | `1,896 ms` |
| `GET /api/requests` | `200` | `2,130 ms` |
| `GET /api/files` | `200` | `1,698 ms` |
| `GET /api/conversations` | `200` | `1,525 ms` |
| `GET /api/notifications` | `200` | `1,561 ms` |
| `GET /api/developers` | `200` | `2,003 ms` |
| `GET /api/change-requests` | `200` | `1,459 ms` |
| `GET /api/deliverables` | `200` | `1,225 ms` |

---

## H. Responsive UI Findings (`/developer/dashboard`)

| Viewport | `innerWidth` | `scrollWidth` | Horizontal Overflow |
| --- | --- | --- | --- |
| `375×812` (mobile) | `375` | `375` | None (**PASS**) |
| `390×844` (mobile) | `390` | `390` | None (**PASS**) |
| `768×1024` (tablet) | `768` | `768` | None (**PASS**) |
| `1024×768` (laptop) | `1024` | `1024` | None (**PASS**) |
| `1366×768` (desktop) | `1366` | `1366` | None (**PASS**) |
| `1920×1080` (wide) | `1920` | `1920` | None (**PASS**) |

---

## I. Not Implemented Features

- `/developer/packets` (14-line stub)
- `/developer/change-requests` (14-line stub)
- Developer Project Marketplace / Discover Projects page
- Developer profile picture upload & Education editor input
- File metadata persistence for `"Log File Metadata"` (`addDeveloperFile`)
- `MessageStatusTicks` on the project-detail `Messages` tab
- File upload / URL input on the project-detail `Deliverables` tab

---

## J. Blocked Tests (Require Second Account / Config)

1. **Invitation accept/decline, duplicate/expired handling** — requires Client account sending an invitation to `76134a9c-19f2-404e-b9cf-5015e08299f7`.
2. **Project Brief, Packet Version History & Export** — requires an accepted project assigned to this Developer.
3. **Kickoff Review & Blocker flag/resolve gate** — requires an accepted project assigned to this Developer.
4. **Two-account Chat & Sent/Delivered/Read ticks** — requires active conversation with Client account.
5. **Change Request & Deliverable full roundtrip + File upload MIME tests** — requires accepted project + Client account.
6. **Transactional email delivery (Resend / Supabase SMTP)** — awaiting rotated Resend API key configuration in Supabase SMTP.

---

## K. Recommended Fix Priority

- **P0 (Security / Data Integrity):** Enforce `http:`/`https:` URL validation on Developer Profile (`BUG-DEV-001`) both client-side and in DB constraint/API; add `uuidSchema` check to `POST /api/deliverables`.
- **P1 (Core Workflow Blockers):** Implement or remove stub pages `/developer/change-requests` and `/developer/packets` (`BUG-DEV-002`); persist `addDeveloperFile` via `POST /api/files` (`BUG-DEV-003`); add real error rollback on `submitDeliverable` / `respondToChangeRequest` (`BUG-DEV-009`).
- **P2 (Important Functional & Performance):** Wire `/developer/settings` notification toggles to `/api/profile/settings` (`BUG-DEV-004`); reduce redundant 9-call Developer bootstrap & investigate `1.2 s – 4.5 s` API latency (`BUG-DEV-005`).
- **P3 (UI Polish & A11y):** Deduplicate skills (`BUG-DEV-006`); fix `04. Experience ()` & heading spacing (`BUG-DEV-007`); add `MessageStatusTicks` to project-detail `Messages` tab (`BUG-DEV-008`); fix missing `id`/`name`/`htmlFor` attributes (`BUG-DEV-010`); improve empty-state copy on `/developer/requests` and remove raw `profiles.role` text.

---

## L. Final Recommendation

**NOT READY FOR PRODUCTION**

While authentication, RBAC, IDOR isolation, dashboard data accuracy, XSS escaping, account deletion safeguards, and responsive layout all pass cleanly, **two visible routes (`/developer/change-requests` and `/developer/packets`) are unimplemented stubs**, **unsafe/invalid URLs are persisted to `developer_profiles`**, **file metadata logging and settings notification toggles do not persist**, and **live two-account collaboration workflows have not yet passed end-to-end verification**.
