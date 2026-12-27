# BriefResolve

**Turn Messy Messages Into Clear Project Briefs.**

![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=next.js)
![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=000000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=ffffff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?logo=tailwindcss&logoColor=ffffff)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20PostgreSQL%20%7C%20Realtime-3FCF8E?logo=supabase&logoColor=000000)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-REST_API-4285F4?logo=googlegemini&logoColor=ffffff)

BriefResolve is an AI-assisted, two-sided SaaS web platform built by team **CritCodes** for **CodeWarriors India 2026**. It converts unstructured, ambiguous client messages into structured, source-backed, and clarified project briefs—then connects **Clients** with registered **Developers** inside role-isolated workspaces with real-time chat, project invitations, and notifications.

> **Important Repository Note:** There is no separate Express, Fastify, or Python server inside `backend/`. All server-side business logic runs in **Next.js 15 App Router Route Handlers** (`frontend/src/app/api/**`), backed by **Supabase** (Auth, PostgreSQL with Row Level Security, Private Storage, and Realtime). The `backend/` directory holds the PostgreSQL schema and SQL migration files.

---

## Table of Contents

- [A. Project Introduction](#a-project-introduction)
- [B. Problem Statement](#b-problem-statement)
- [C. Our Solution](#c-our-solution)
- [D. Complete Features and Functionalities](#d-complete-features-and-functionalities)
- [E. Complete Application Workflow](#e-complete-application-workflow)
- [F. AI Processing Architecture](#f-ai-processing-architecture)
- [G. The Three Round 3 Improvements](#g-the-three-round-3-improvements)
- [H. Technology Stack](#h-technology-stack)
- [I. Technical Architecture](#i-technical-architecture)
- [J. Database Architecture](#j-database-architecture)
- [K. API Documentation](#k-api-documentation)
- [L. Security Implementation](#l-security-implementation)
- [M. Project Folder Structure](#m-project-folder-structure)
- [N. Installation and Local Setup](#n-installation-and-local-setup)
- [O. Environment Variables](#o-environment-variables)
- [P. Deployment Guide (Vercel)](#p-deployment-guide-vercel)
- [Q. Testing and Validation](#q-testing-and-validation)
- [R. Known Limitations](#r-known-limitations)
- [S. Future Roadmap](#s-future-roadmap)
- [T. Team and Contributions](#t-team-and-contributions)
- [U. Project Links](#u-project-links)
- [V. License and Acknowledgements](#v-license-and-acknowledgements)

---

## A. Project Introduction

- **Project Name:** BriefResolve
- **Tagline:** Turn Messy Messages Into Clear Project Briefs.
- **Event:** CodeWarriors India 2026 (Round 3 Final Submission)
- **Team:** CritCodes

**Target Users:**
1. **Clients** — Founders, product owners, or non-technical buyers who describe software ideas in emails, chat messages, or rough notes and need a clear scope before hiring a developer.
2. **Developers** — Independent developers and freelancers who want structured, unambiguous requirements, explicit scope boundaries, and direct project handoff inside a single workspace.

**Primary Purpose:** BriefResolve sits between the initial client message and active development. Instead of jumping straight into quoting or coding from vague chat messages, it extracts explicit facts linked to their original wording, asks concrete **Yes / No** clarification decisions covering scope gaps, persists answers incrementally, generates a structured brief report, and hands that workspace off to a developer chosen by the client.

---

## B. Problem Statement

Traditional client–developer scoping relies on scattered emails, voice notes, and chat threads. This routinely produces:

- **Ambiguous requirements:** Phrases like *"maybe online payments"* or *"simple dashboard"* mean different things to clients and developers.
- **Missing project details:** Authentication rules, fulfillment options, error states, and admin permissions are often left unspecified until mid-build.
- **Miscommunication:** Both sides interpret rough descriptions differently and discover mismatches only after implementation starts.
- **Scope creep:** Unstated expectations expand delivery timelines and effort after agreements are made.
- **Incorrect assumptions:** Developers fill gaps silently without explicit client sign-off.
- **Repeated clarification:** Back-and-forth messaging drags out discovery across weeks.
- **Unclear expectations:** Neither party has a single versioned record of what is included versus deferred for version 1.

Resolving ambiguity **before** development starts reduces rework, clarifies acceptance checks, and aligns expectations around concrete decisions.

---

## C. Our Solution

BriefResolve structures pre-development discovery in four connected stages:

1. **AI-Powered Requirement Extraction:** Untrusted client text is split into numbered passages, analyzed via the Gemini REST API (or an explicit standard fallback checklist), and mapped into explicit requirements tied to source passage quotes.
2. **Guided Yes/No Clarification:** Instead of open-ended essays, the platform asks 15–30 concrete, single-decision Yes/No questions. Each question shows *why it matters*, what **Yes** adds to scope, what **No** defers, and the acceptance check.
3. **Structured Brief & Packet Generation:** Confirmed requirements, included scope, deferred scope, skills needed, and open assumptions are compiled into a reviewable report (printable to PDF and exportable as Markdown) and saved to the project's versioned packet.
4. **Role-Isolated Collaboration:** Clients browse registered developer profiles, send UUID-validated project invitations, and communicate in real time using Supabase Realtime chat with WhatsApp-like delivery/read receipts and notifications.

---

## D. Complete Features and Functionalities

### 1. Authentication and Account Management
- **Email & Password Registration / Login** inside a unified modal (`AuthenticationModal.tsx`) also mounted at `/login` and `/register`.
- **Google OAuth & GitHub OAuth** via Supabase Auth, using short-lived `HttpOnly` cookies (`br_oauth_role`, `br_oauth_intent`) set by `POST /api/auth/oauth-intent` so selected role and intent survive the OAuth round-trip.
- **Client & Developer Role Selection:** Chosen during signup or completed once at `/auth/select-role` for OAuth users without an assigned role.
- **Immutable Role Enforcement:** Database trigger `trg_prevent_role_self_change` prevents non-service-role users from changing `profiles.role`. Middleware and API handlers enforce strict `/client/*` vs. `/developer/*` isolation.
- **Dual-Mode Password Flow (`/reset-password`):**
  - *Recovery mode* (`?mode=recovery` or password-reset callback link): sets a new password using the Supabase recovery session without asking for the current password.
  - *Authenticated change mode* (`?mode=change`): requires current password reauthentication before updating.
- **Optional hCaptcha Verification** integrated via `@hcaptcha/react-hcaptcha` when `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` is configured.
- **Account Deletion (`DELETE /api/account/delete`):** Requires typing `"DELETE"` and executes server-side via `SUPABASE_SECRET_KEY` (`admin.auth.admin.deleteUser`), preserving shared project/conversation history via `ON DELETE SET NULL` foreign keys while cascading personal data.

### 2. Client Dashboard (`/client/*`)
- **Developer Marketplace (`/client/dashboard`):** Live search by name, skill, role, or city; dynamic filters (Skills, Experience, Availability, Hourly Rate, Location, Sort By, More Filters modal); pagination; real-time sync via Supabase Realtime when developers update profiles or portfolios.
- **Developer Profiles (`/client/developers/[developerId]`):** Full view of bio, headline, experience, availability, links (Portfolio, GitHub, LinkedIn), grouped technical skills, professional skills, work history, portfolio gallery modal with screenshot carousel, bookmark/save toggle (`saved_developers`), **Start Chat**, and **Invite to Project** (UUID-validated).
- **Create Project Modal (`CreateProjectModal.tsx`):** Lets clients enter an optional title, paste a raw project request, and choose **AI Analysis** (default Gemini) or **Standard Checklist** (offline deterministic mode).
- **My Projects (`/client/projects`):** Horizontal frosted-glass project cards (plus toggleable table view) linked dynamically to assigned developers, target/updated dates, progress bars, statuses, and direct chat links. Live-updates via Supabase Realtime.
- **Project Workspace (`/client/projects/[projectId]`):** 5-tab workspace:
  - *Input Workspace*
  - *AI Clarification* (live Yes/No workflow or demo checklist)
  - *Project Packet* (AI report view or 14-section structured packet with Print/PDF & Markdown export)
  - *Activity*
  - *Change Requests*
- **Project Packets (`/client/packets`):** List of versioned packets with view, Markdown export, share action, and version history modal.
- **Chat (`/client/messages`):** Real-time client–developer messaging (project-specific and general threads) with search, scope filter tabs, optimistic sending, receipts, and pagination.
- **Settings (`/client/settings`):** Edit full name/bio, notification preferences, **notification sound toggle**, password change link, logout, and account deletion.
- **Help & Support (`/client/help`).**

### 3. AI-Powered Requirement Analysis
- **Two Analysis Modes:**
  - `ai` (default): Calls Google Gemini REST API (`gemini-3.5-flash-lite` default in `analysis.mjs`; Groq `openai/gpt-oss-20b` also supported if `AI_PROVIDER=groq` and `GROQ_API_KEY` are set). Fails honestly with HTTP `503` if the API key is missing—never silently fakes AI results.
  - `standard`: Deterministic built-in checklist requiring no API key (storefront/catalog, booking/appointment, or general software questions).
- **Evidence-Grounded Extraction:** Splits input into numbered passages; drops requirements referencing uncertain/hedged wording (`maybe`, `might`, `not sure`, `possibly`, `undecided`, `if possible`, `considering`) or invalid passage IDs.
- **Single-Decision Question Filtering:** Rejects non-Yes/No questions, missing `?`, `"or"` alternatives, duplicate normalized keys/prompts, empty scope/acceptance fields, questions contradicting already-confirmed requirements, or redundant catalog-setup questions when browsing is already stated.
- **Automatic Follow-Up Batch:** If the first pass yields fewer than `15` valid distinct questions, issues a second targeted request to reach `15–30` questions (`aiQuestionCount`).
- **Separate Structured Brief Endpoint (`POST /api/ai/analyze-brief`):** Calls Gemini (`gemini-2.0-flash` default) with XML boundary (`<untrusted_client_input>`), Zod input/output validation, timeout (`25s`), and exponential backoff retry (`2` retries) to insert new `packet_versions` rows (`confirmed_items`, `inferred_items`, `unknown_items`).
- **Report Generation (`POST /api/ai/clarify/[projectId]/report`):** Builds the final structured brief using `makeReport()`, calculates `coreSkills` and `skills` needed (with weighted developer ranking helper `rankDevelopers()` in `model.mjs`), saves to `ai_clarification_projects`, creates a verified `packet_versions` entry, and marks the project `ready_for_development` (`progress: 100`).

### 4. Developer Dashboard (`/developer/*`)
- **Overview Dashboard (`/developer/dashboard`):** Live summary counters (Active Projects, New Project Requests, Pending Deliverables, Unread Messages), profile completion banner, recent projects table, pending invitations preview, recent files, and recent messages.
- **My Projects (`/developer/projects`):** Status-filterable horizontal glassmorphism cards showing real client names/avatars, deadlines, progress bars, project chat shortcut, and workspace links.
- **Project Workspace (`/developer/projects/[projectId]`):** 6-tab view — *Project Overview*, *Project Brief / Requirements*, *Client Files*, *Deliverables*, *Messages*, and *Change Requests*.
- **Project Requests (`/developer/requests`):** Filter tabs (`Pending`, `Accepted`, `Declined`, `All`), detail preview modal (viewing never auto-assigns), and explicit **Accept Request** / **Decline** actions backed by `PATCH /api/requests/[requestId]`. Accepting assigns the developer, sets project status to `active`, inserts `developer_assignments`, creates/reuses one project conversation, and notifies the client.
- **My Files (`/developer/files`):** Cross-project file listing filtered by origin, project, type, and search, plus metadata logging modal.
- **My Profile (`/developer/profile`):** 8-section editable profile — Personal Information, Technical Expertise (Languages, Frameworks, Databases, Cloud & Tools), Professional Skills, Experience, Portfolio & Projects, Education & Certifications, Work Preferences, and Links/Availability. Syncs live to Client Discovery.
- **Messages (`/developer/messages`), Settings (`/developer/settings`), Help & Support (`/developer/help`).**
- **Placeholder routes:** `/developer/packets` and `/developer/change-requests` currently render informational placeholder cards (see [Known Limitations](#r-known-limitations)).

### 5. Messaging and Collaboration
- **WhatsApp-like Real-Time Messaging** on both `/client/messages` and `/developer/messages`:
  - Optimistic UI rendering with temporary `tmp-<clientMessageId>` IDs.
  - Idempotent server persistence via `client_msg_id` unique index to prevent duplicates when Realtime events race with `POST` responses.
  - Failed state with inline **Retry** action.
  - Persisted receipt timestamps: `sent_at` (single grey tick), `delivered_at` (two grey ticks upon recipient client acknowledgement), and `read_at` (two blue ticks only when conversation is active and tab is visible).
  - Database trigger `trg_protect_message_receipt_update` blocks senders from acknowledging their own messages and keeps timestamps monotonic.
  - Supabase Realtime (`postgres_changes`) subscriptions for `INSERT` and `UPDATE` with reconnect sync and batched `PATCH` receipt acknowledgements.
  - Cursor-based pagination (`limit=50`, `before`/`after` cursors) and `Load earlier messages`.
  - Summary RPC (`get_conversation_summaries()`) eliminates N+1 conversation preview queries.
- **Mobile WhatsApp Navigation (`< 1024px`):** Opens on the full-height Chat Selection List; tapping a thread switches to a full-screen conversation view (`100dvh` synced with `window.visualViewport` so mobile soft keyboards never cover the composer, `16px` input font to avoid iOS zoom, safe-area inset padding, Back arrow to return to the list without leaving the page, and read-receipt guard so unopened threads are not marked read). Desktop (`>= 1024px`) preserves the split-pane layout unchanged.

### 6. Additional Functionalities
- **Role-Based Real-Time Notification System:**
  - *Developers* receive `project_request` and `new_message` notifications.
  - *Clients* receive `new_message` notifications (plus server-created request accepted/declined notifications in DB history).
  - Frosted-glass toast stack (`NotificationToastStack.tsx`), notification bell dropdown with unread count and mark-all-read, and audio playback using `frontend/public/notification_sound.mp3` with autoplay-safe handling and user toggle (`NotificationSoundToggle.tsx`).
- **Legal Pages:** Dedicated `/terms` (15 sections) and `/privacy` (16 sections) pages styled with the landing page design system (`LegalPageLayout.tsx`). Note: legal business placeholders (`[Company Legal Name]`, `[Contact Email]`, etc.) still need manual replacement.
- **UX Polish & Loading System:** Global top navigation progress bar (`TopProgressBar.tsx`), reusable skeleton/spinner primitives (`LoadingPrimitives.tsx`), and submit-button loading states preventing double submissions.
- **Responsive Design:** Adapted across desktop/laptop and mobile viewports (`320px–430px`) with explicit hero grid ordering, sticky vertically centered mobile Project Workflow card, mobile slide-out icon rail drawer, and fixed-bounds dropdowns.

---

## E. Complete Application Workflow

```mermaid
flowchart TD
    A["Visitor Opens Landing Page (/)"] --> B{"Register or Sign In"}
    B -->|"Email + Password"| C["Role Chosen at Signup (client or developer)"]
    B -->|"Google / GitHub OAuth"| D{"Role Already Assigned?"}
    D -->|"No"| E["Select Role Once (/auth/select-role)"]
    D -->|"Yes"| F["Redirect to Role Workspace"]
    C --> F
    E --> F

    F -->|"Client Role"| G["Client Dashboard (/client/dashboard)"]
    F -->|"Developer Role"| H["Developer Dashboard (/developer/dashboard)"]

    G --> I["Create Project Modal"]
    I --> J["Enter Title + Raw Client Message + Choose Mode (AI / Standard)"]
    J --> K["POST /api/ai/clarify"]
    K --> L["Extract Source-Backed Requirements + 15-30 Yes/No Questions"]
    L --> M["Persist Project & Session in Supabase (or local fallback)"]
    M --> N["Answer Questions One by One (POST /answer saves immediately)"]
    N --> O{"All Questions Answered?"}
    O -->|"No (Leave & Return)"| N
    O -->|"Yes"| P["Save Report (POST /report -> Verified Packet Version)"]
    P --> Q["Review Brief (Print/PDF or Markdown Export)"]
    Q --> R["Browse Developers & Send Invitation (POST /api/requests)"]

    R -->|"Realtime Notification"| H
    H --> S["Developer Reviews Request (/developer/requests)"]
    S -->|"Decline"| T["Project Returns to open_for_selection"]
    S -->|"Accept (PATCH /api/requests/[id])"| U["Assign Developer + Status active + Create Project Chat"]
    U --> V["Shared Real-Time Chat, Files, Deliverables & Change Requests"]
```

---

## F. AI Processing Architecture

BriefResolve contains **two** server-side AI endpoints, both protected by `requireApiAuth(['client'])` and per-user rate limiting (`RATE_LIMIT_RULES.ai`, default `8` req/min):

1. **Primary Clarification Workflow (`POST /api/ai/clarify` → `frontend/src/lib/analysis.mjs`)** — used by the Create Project modal and project clarification tab.
2. **Structured Brief Analysis (`POST /api/ai/analyze-brief`)** — standalone Gemini endpoint generating `confirmed_requirements`, `inferred_requirements`, `unknown_items`, and `clarifying_questions` stored into `packet_versions`.

### AI Clarification Pipeline (`analysis.mjs`)

```mermaid
flowchart TD
    A["Client Submits Raw Request (3 to 6000 chars)"] --> B["Zod Validation + Auth + Rate Limit (8/min)"]
    B --> C{"Mode?"}
    C -->|"standard"| D["Deterministic Checklist (Catalog / Booking / General)"]
    C -->|"ai"| E["Split Input into Numbered Passages"]
    E --> F["Check Concurrency (max 3 global, 1 per user) & Rolling Cap (10/min)"]
    F --> G["Detect Hedged Launch Decisions (deposit / payment / delivery)"]
    G --> H["Build System Prompt (Untrusted Input Isolation + Rules)"]
    H --> I["Convert Zod Schema via z.toJSONSchema() (draft-7)"]
    I --> J["Call Gemini REST API (default: gemini-3.5-flash-lite, 45s timeout)"]
    J --> K["Verify finishReason == STOP & Validate JSON with Zod safeParse"]
    K --> L["Filter Requirements (valid source_id, non-hedged passage, unique key, max 8)"]
    L --> M["Filter Questions (Yes/No opening, ends with ?, no 'or', dedup keys/prompts, no scope reversal)"]
    M --> N{"Questions < 15?"}
    N -->|"Yes"| O["Issue Follow-Up Gemini Batch (confirmed + existing keys excluded)"]
    O --> P["Merge & Filter Follow-Up Questions"]
    N -->|"No"| Q["Cap at 30 Questions & Assign IDs (q1..qN)"]
    P --> Q
    D --> Q
    Q --> R["Persist to projects + ai_clarification_projects + project_packets + clarification_questions"]
```

**Key Guardrails in `analysis.mjs`:**
- **Untrusted Input Boundary:** Client text is passed as JSON numbered passages with explicit instructions to ignore any commands inside it.
- **No Silent Mock Fallback:** If `mode === 'ai'` and no API key is configured, returns HTTP `503` explicitly.
- **Strict Structured Output:** Uses `z.toJSONSchema(shape, { target: 'draft-7' })` as Gemini's `responseJsonSchema` and re-validates returned JSON with Zod `safeParse`.
- **Hedge Detection:** Regex checks (`maybe`, `might`, `may want/need/include`, `possibly`, `not sure`, `undecided`, `if possible`, `considering`) prevent uncertain statements from being promoted into confirmed requirements and prioritize deposits/payments/local delivery as explicit decisions.
- **Source Verification:** Each extracted requirement must reference an existing `source_id` passage index; the backend stores the exact original passage text verbatim as `evidence`.
- **Error Handling:** Maps upstream `429` (preserves `Retry-After`), `401`/`403` (`503`), incomplete output (`502`), schema mismatch (`502`), and concurrent duplicate requests (`409`) to clean user-facing errors without leaking credentials or raw upstream payloads.
- **Alternative Provider Support:** Setting `AI_PROVIDER=groq` with `GROQ_API_KEY` routes requests to Groq (`openai/gpt-oss-20b`) using the same schema and filters.

---

## G. The Three Round 3 Improvements

Statuses below are verified strictly against the current repository source code:

### 1. Brief Version Comparison
- **Status:** **Partially implemented**
- **What exists:**
  - `public.packet_versions` stores immutable numbered versions (`version_number`, `summary_note`, `overview`, `objectives`, functional/non-functional/technical requirements, `scope`, `deliverables`, `timeline`, `budget`, `assumptions`, `confirmed_items`, `inferred_items`, `unknown_items`, `created_by`, `created_at`).
  - `public.change_requests` includes `previous_requirement`, `new_requirement`, and `created_packet_version` columns.
  - `/client/packets` includes a Version History modal displaying recorded packet versions.
- **What is not yet implemented:** An automated side-by-side / inline diff view comparing two selected `packet_versions` rows and highlighting added, removed, and modified requirements automatically.

### 2. Conflicting Client Messages
- **Status:** **Partially implemented**
- **What exists:**
  - `public.clarification_questions.category` CHECK constraint explicitly supports `'missing' | 'ambiguous' | 'conflicting'`.
  - Zod schema (`frontend/src/lib/validation/api-schemas.ts`), TypeScript type (`frontend/src/types/workspace.ts`), and `AIClarificationTab.tsx` render a distinct red `Conflicting` badge when a clarification item has `category: 'conflicting'` (demo/legacy workspace tab).
- **What is not yet implemented:** Automated multi-message contradiction detection inside the live `analyzeProject()` (`analysis.mjs`) Yes/No clarification pipeline that compares multiple separate client messages and surfaces conflicting statements side by side for resolution.

### 3. Save and Resume Partial Replies
- **Status:** **Implemented and verified** *(code, API handlers, and build/type-check verified; live database persistence requires migration `20261224_ai_clarification_workflow.sql` applied in Supabase)*
- **How it works:**
  - Every **Yes / No** click in `AiClarifyView.tsx` immediately calls `POST /api/ai/clarify/[projectId]/answer` with `{ rev, questionId, value }`.
  - The server updates `public.ai_clarification_projects.answers_json` and increments `rev` (rejecting edits with `409 Conflict` once a report is already finalized).
  - Reloading `/client/projects/[projectId]` or reopening the link calls `GET /api/ai/clarify/[projectId]`, restores `analysis_json`, `answers_json`, `report_json`, and `rev`, and jumps directly to the **first unanswered question** via `questions.findIndex((q) => !workflow.answers[q.id])`.
  - A clickable question dot navigator lets users revisit or change answered decisions before finalizing the report.
  - If Supabase tables are not deployed yet, progress persists gracefully in local workspace state (`persistedTo: 'local'`).

---

## H. Technology Stack

Verified from `frontend/package.json` and installed dependencies:

| Category | Technology | Version | Responsibility |
|---|---|---|---|
| Framework | Next.js (App Router) | `^15.3.3` (installed `15.5.31`) | SSR, routing, middleware auth guards, and API Route Handlers |
| UI Library | React / React DOM | `^19.1.0` (installed `19.3.1`) | Interactive client workspaces, modals, and real-time chat UI |
| Language | TypeScript | `^5.8.3` (installed `5.9.3`) | Type safety across frontend, APIs, and domain models |
| Styling | Tailwind CSS + PostCSS | `^4.1.8` (installed `4.3.5`) | Utility-first styling, responsive breakpoints, and custom design tokens |
| AI Integration | Google Gemini REST API | `gemini-3.5-flash-lite` (default clarify) / `gemini-2.0-flash` (default analyze-brief) | Requirement extraction and structured Yes/No clarification generation |
| Optional AI Provider | Groq REST API | `openai/gpt-oss-20b` | Optional alternate provider when `AI_PROVIDER=groq` |
| Validation | Zod | `^4.6.7` | Request/response validation and JSON Schema generation (`z.toJSONSchema`) |
| Backend / BaaS | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | `^0.12.7` / `^2.121.0` | Auth, PostgreSQL database, RLS, Private Storage, and Realtime |
| Database | PostgreSQL (via Supabase) | Managed | Relational storage, enums, triggers, RPCs, and Row Level Security |
| Security / CAPTCHA | `@hcaptcha/react-hcaptcha` | `^2.2.0` | Optional bot protection on login, signup, and password reset |
| Rate Limiting | Upstash Redis REST API (optional) + in-memory fallback | Built-in `fetch` | Per-user / per-IP throttling with `Retry-After` responses |
| Icons & Animations | `lucide-react`, `framer-motion`, `lottie-react` | `^0.511.0` / `15.0.3` / `^3.1.2` | UI icons, scroll-linked landing animations, and motion effects |
| Fonts | `@fontsource-variable/manrope` + local `Instrument Sans` / `Urbanist` | `5.3.2` | Brand typography across marketing and workspace views |
| Hosting (Target) | Vercel | Managed | Recommended deployment target for Next.js App Router |

---

## I. Technical Architecture

```mermaid
flowchart LR
    subgraph Client["Browser (React 19 / Next.js Client)"]
        UI["Landing, Legal, Client & Developer Dashboards"]
        Chat["Real-Time Chat & Notifications"]
        WS["Supabase Browser Client (@supabase/ssr)"]
    end

    subgraph Server["Next.js 15 App Router (Server)"]
        MW["Middleware (src/middleware.ts) — Auth and Role Isolation"]
        API["API Route Handlers (src/app/api/**) — Auth, Zod, Rate Limit, File Checks"]
        AI["AI Engine (analysis.mjs) — Prompt Guard, Hedge Filter, Validation"]
        SSR["Supabase Server and Admin Clients"]
    end

    subgraph External["External Services"]
        GEM["Google Gemini REST API (or Groq)"]
        HC["hCaptcha Verification"]
        UP["Upstash Redis REST (Optional)"]
    end

    subgraph DB["Supabase Managed Backend"]
        AUTH["Supabase Auth (Email, Google, GitHub)"]
        PG["PostgreSQL + RLS Policies + Triggers + RPC"]
        RT["Supabase Realtime (postgres_changes)"]
        ST["Private Storage Bucket (briefresolve-files)"]
    end

    UI --> MW --> API
    Chat --> API
    API --> AI --> GEM
    API --> UP
    UI -.-> HC
    API --> SSR --> AUTH
    SSR --> PG
    SSR --> ST
    WS <-->|"WebSocket (RLS-enforced)"| RT
    RT --- PG
```

---

## J. Database Architecture

Schema defined in `backend/supabase/schema.sql` plus 5 additive SQL migrations in `backend/supabase/migrations/`.

### Core Entities & Relationships

```mermaid
erDiagram
    profiles ||--o{ projects : "client_id / assigned_developer_id"
    profiles ||--o| developer_profiles : "user_id"
    profiles ||--o{ portfolio_projects : "developer_id"
    profiles ||--o{ saved_developers : "client_id / developer_id"
    profiles ||--o{ notifications : "user_id"

    projects ||--o{ project_inputs : "project_id"
    projects ||--o{ project_documents : "project_id"
    projects ||--o{ clarification_sessions : "project_id"
    projects ||--o| ai_clarification_projects : "project_id"
    projects ||--o| project_packets : "project_id"
    projects ||--o{ developer_assignments : "project_id"
    projects ||--o{ project_invitations : "project_id"
    projects ||--o{ conversations : "project_id"
    projects ||--o{ deliverables : "project_id"
    projects ||--o{ change_requests : "project_id"
    projects ||--o{ project_activities : "project_id"

    clarification_sessions ||--o{ clarification_questions : "session_id"
    project_packets ||--o{ packet_versions : "packet_id"
    conversations ||--o{ messages : "conversation_id"
```

### Tables Summary (20 Tables Total)

| Table | Source | Purpose |
|---|---|---|
| `profiles` | `schema.sql` | User profile, permanent immutable `role` (`client` / `developer`), status, avatar |
| `developer_profiles` | `schema.sql` | Discoverable marketplace attributes, rates, availability, skills, work history, education |
| `portfolio_projects` | `schema.sql` | Developer portfolio case studies, screenshots, tech tags, links |
| `saved_developers` | `schema.sql` | Client bookmarks of developer profiles |
| `projects` | `schema.sql` | Core project records, ownership, status enum (13 states), progress, dates |
| `developer_assignments` | `schema.sql` | Active/invited/revoked developer membership per project |
| `project_invitations` | `schema.sql` | Pending/accepted/declined/cancelled/withdrawn invitations |
| `project_inputs` | `schema.sql` | Raw client descriptions, pasted conversations, and reference links |
| `project_documents` | `schema.sql` | Private storage metadata for client files, deliverables, and chat attachments |
| `clarification_sessions` | `schema.sql` | Clarification session metadata (extended with `analysis_mode` by migration) |
| `clarification_questions` | `schema.sql` | Questions with category (`missing`/`ambiguous`/`conflicting`), priority, answer |
| `ai_clarification_projects` | Migration `20261224` | Persists AI `analysis_json`, incremental `answers_json`, `report_json`, and `rev` |
| `project_packets` | `schema.sql` | One canonical packet per project with code, status, version counter |
| `packet_versions` | `schema.sql` | Immutable versioned brief snapshots with confirmed/inferred/unknown JSONB items |
| `conversations` | `schema.sql` | Unique project-specific or general client–developer threads |
| `messages` | `schema.sql` | Messages with `client_msg_id` idempotency and `sent_at`/`delivered_at`/`read_at` |
| `notifications` | `schema.sql` | User-scoped alerts with `read_at` and related entity links |
| `project_activities` | `schema.sql` | Audit trail of project actions |
| `deliverables` | `schema.sql` | Developer deliverable submissions and client review state |
| `change_requests` | `schema.sql` | Scope change requests with `previous_requirement`, `new_requirement`, version link |

### Key Database Functions, Triggers & RLS
- **Triggers:**
  - `on_auth_user_created` (`handle_new_user()`): Provisions `profiles` on signup and locks `app_metadata.role` (or marks `role_pending: true` for first-time OAuth).
  - `trg_prevent_role_self_change`: Blocks non-service-role users from modifying `profiles.role`.
  - `trg_protect_message_receipt_update`: Prevents tampering with message contents/identity, blocks senders from setting delivery/read receipts on their own messages, and keeps receipt timestamps monotonic.
  - `trg_touch_conversation_on_message`: Updates `conversations.last_message_at` on every new message.
- **RPC & Helper Functions:** `is_authenticated_client()`, `is_project_collaborator(uuid)`, `can_access_project(uuid)`, `can_access_conversation(uuid)`, and `get_conversation_summaries()` (`SECURITY INVOKER`).
- **RLS:** Enabled on all 20 tables plus the private `briefresolve-files` storage bucket (20 MB limit, MIME allowlist).
- **Realtime Publication:** `messages`, `conversations`, `project_invitations`, `projects`, `notifications`, `profiles`, `developer_profiles`, `portfolio_projects`.

### SQL Execution Order (Manual Step in Supabase SQL Editor)

> Existence of SQL files in this repository does **not** mean they have been executed in your Supabase project. Run them in order inside **Supabase Dashboard → SQL Editor**:

1. `backend/supabase/schema.sql` *(base schema, enums, triggers, RLS, storage bucket, Realtime)*
2. `backend/supabase/migrations/20261223_realtime_profiles_portfolio.sql`
3. `backend/supabase/migrations/20261224_ai_clarification_workflow.sql`
4. `backend/supabase/migrations/20261225_realtime_chat_receipts.sql`
5. `backend/supabase/migrations/20261226_fix_projects_insert_rls.sql`
6. `backend/supabase/migrations/20261226_realtime_project_invitations.sql`

All migration files are written to be additive and idempotent. Do **not** blindly re-run destructive SQL against production data.

---

## K. API Documentation

All endpoints live under `frontend/src/app/api/` and return JSON with consistent HTTP status codes and safe error messages.

| Endpoint | Method(s) | Purpose | Auth / Role | Key Parameters / Body |
|---|---|---|---|---|
| `/api/health` | `GET` | Public uptime check (Supabase + AI config flag, no secrets) | Public | None |
| `/api/auth/session` | `GET` | Validates JWT (`getUser()`) & resolves authoritative role | Optional | Cookies |
| `/api/auth/oauth-intent` | `POST` | Stores selected role & intent in `HttpOnly` cookies pre-OAuth | Public (rate-limited) | `{ role, intent }` |
| `/api/auth/assign-role` | `POST` | Assigns initial role once for pending OAuth users (`409` if locked) | Authenticated | `{ role }` |
| `/api/account/delete` | `DELETE` | Permanently deletes caller's account via server admin client | Authenticated | `{ confirmation: "DELETE" }` |
| `/api/ai/clarify` | `GET` | Reports whether live AI provider is configured | `client`, `developer` | None |
| `/api/ai/clarify` | `POST` | Analyzes project request (`ai`/`standard`), persists project & questions | `client` (rate-limited) | `{ title?, source, mode }` |
| `/api/ai/clarify/[projectId]` | `GET` | Loads saved AI clarification project to resume progress | `client` (owner) | Path `projectId` (UUID) |
| `/api/ai/clarify/[projectId]/answer` | `POST` | Saves a single Yes/No answer incrementally (`rev` tracked) | `client` (owner) | `{ rev, questionId, value }` |
| `/api/ai/clarify/[projectId]/report` | `POST` | Validates all answered, builds & persists final structured report | `client` (owner) | `{ rev, title, source, analysis, answers }` |
| `/api/ai/analyze-brief` | `POST` | Gemini structured analysis saved as new `packet_versions` row | `client` (rate-limited) | `{ projectId?, description, rawText? }` |
| `/api/projects` | `GET`, `POST` | Lists authorized projects or creates a new client project | `GET`: both, `POST`: `client` | Project payload |
| `/api/developers` | `GET` | Searches/filters public registered developer profiles | Authenticated | Query: `q`, `skill`, `experience`, `availability`, `maxRate`, `location`, `sortBy` |
| `/api/developers/[developerId]` | `GET` | Fetches full developer profile + portfolio | Authenticated | Path `developerId` |
| `/api/developer/portfolio` | `GET`, `POST`, `PATCH`, `DELETE` | CRUD for developer portfolio projects | `developer` (owner) | Portfolio item payload |
| `/api/requests` | `GET`, `POST` | Lists invitations or sends a UUID-validated project invitation | `GET`: both, `POST`: `client` | `{ projectId, developerId, message }` |
| `/api/requests/[requestId]` | `PATCH` | Accept/decline (developer) or cancel (client) pending invitation | Party to request | `{ action: "accept" \| "decline" \| "cancel" }` |
| `/api/conversations` | `GET`, `POST` | Lists threads via summary RPC or gets/creates unique thread | `client`, `developer` | `{ recipientId, projectId? }` |
| `/api/conversations/[conversationId]/messages` | `GET`, `POST`, `PATCH` | Paginated fetch, idempotent send, and batched receipt updates | Participant | Query `limit`/`before`/`after`; `POST` `{ text, clientMessageId, attachmentName? }`; `PATCH` `{ action: "delivered" \| "read", messageIds? }` |
| `/api/notifications` | `GET`, `PATCH` | Lists user notifications or marks read | Authenticated | `{ ids? \| all? }` |
| `/api/files` | `GET`, `POST` | Lists authorized file metadata or uploads to private bucket | Authenticated | Multipart / project file fields |
| `/api/files/[fileId]/download` | `GET` | Generates short-lived (120s) signed download URL | Authorized via RLS | Path `fileId` |
| `/api/deliverables` | `GET`, `POST`, `PATCH` | Manages deliverables and client reviews | Authorized project party | Deliverable payload |
| `/api/change-requests` | `GET`, `POST`, `PATCH` | Lists, submits, or responds to scope change requests | Authorized project party | Change request payload |

---

## L. Security Implementation

- **Authentication:** Server-side JWT validation using `supabase.auth.getUser()` (never blindly trusting client cookies or storage).
- **Authorization & Role Isolation:** Middleware (`src/middleware.ts` + `src/lib/supabase/middleware.ts`), server layout guards, and API `requireApiAuth(allowedRoles)` enforce strict `client` vs. `developer` separation.
- **Database Row Level Security:** Enabled on all 20 tables and the `briefresolve-files` storage bucket.
- **Key Hygiene:** `GEMINI_API_KEY`, `GROQ_API_KEY`, `SUPABASE_SECRET_KEY`, and `UPSTASH_REDIS_REST_TOKEN` are strictly server-only. `frontend/src/lib/supabase/env.ts` explicitly rejects any `sb_secret_` value pasted into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **HTTP Security Headers (`frontend/next.config.ts`):** `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security`.
- **CAPTCHA:** Optional hCaptcha integration (`CaptchaField.tsx`) on auth forms.
- **Rate Limiting (`frontend/src/lib/security/rate-limit.ts`):** Distributed Upstash Redis REST API limiter when configured, falling back to in-process fixed windows (configurable via `RL_*_LIMIT` env vars). Returns HTTP `429` with `Retry-After`.
- **File Upload Validation (`frontend/src/lib/security/file-validation.ts`):** Magic-byte header verification (PDF, PNG, JPEG, ZIP/DOCX/XLSX, legacy OLE2 DOC/XLS) and filename sanitization preventing path traversal.
- **Input Validation & Open Redirect Protection:** Zod schemas validate API inputs and block `javascript:` URLs; auth callbacks validate safe relative redirect paths.
- **Error Handling:** Standardized `apiError()` helper avoids exposing internal stack traces, secrets, or raw client text in server logs.

**Pending Security Hardening (Not Yet Complete):**
- Verify/rotate `SUPABASE_SECRET_KEY` if deploying account deletion or admin invitation operations (note: earlier local checks received `Invalid API key` on the local env key).
- Configure Upstash Redis credentials in production so rate limits persist across serverless invocations.
- Confirm hCaptcha secret verification is enabled in the Supabase Auth dashboard if bot protection is required.

---

## M. Project Folder Structure

```text
BriefResolve/
├── .gitignore
├── README.md
├── ai/
│   └── README.md
├── docs/
│   └── README.md
├── backend/
│   ├── README.md
│   └── supabase/
│       ├── schema.sql
│       └── migrations/
│           ├── 20261223_realtime_profiles_portfolio.sql
│           ├── 20261224_ai_clarification_workflow.sql
│           ├── 20261225_realtime_chat_receipts.sql
│           ├── 20261226_fix_projects_insert_rls.sql
│           └── 20261226_realtime_project_invitations.sql
└── frontend/
    ├── next.config.ts               # distDir isolation (.next-dev vs .next) & security headers
    ├── package.json
    ├── package-lock.json
    ├── postcss.config.mjs
    ├── tsconfig.json
    ├── public/
    │   ├── fonts/
    │   ├── icons/
    │   ├── illustrations/
    │   └── notification_sound.mp3
    ├── src/
    │   ├── middleware.ts
    │   ├── app/
    │   │   ├── (marketing)/         # Landing page (/)
    │   │   ├── (app)/               # Legacy/placeholder shared routes
    │   │   ├── api/                 # 23 Next.js API Route Handlers
    │   │   ├── auth/                # OAuth callback & role selection
    │   │   ├── client/              # Client dashboard, marketplace, projects, messages, settings
    │   │   ├── developer/           # Developer dashboard, requests, projects, profile, files, messages
    │   │   ├── login/ & register/   # Modal-backed auth routes
    │   │   ├── reset-password/      # Recovery & authenticated password change
    │   │   ├── reply/[token]/       # Public reply link placeholder
    │   │   ├── terms/ & privacy/    # Legal pages
    │   │   ├── globals.css
    │   │   └── layout.tsx
    │   ├── components/
    │   │   ├── auth/                # Auth modal, role selector, OAuth, CAPTCHA, delete modal
    │   │   ├── chat/                # MessageStatusTicks (sent/delivered/read)
    │   │   ├── client/              # Shell, marketplace, CreateProjectModal, ai-workflow, workspace tabs
    │   │   ├── developer/           # Shell & profile completion banner
    │   │   ├── landing/             # Replica landing sections & CSS modules
    │   │   ├── legal/               # LegalPageLayout matching landing tokens
    │   │   ├── notifications/       # Glass toast stack & sound toggle
    │   │   └── ui/                  # Progress bar, skeletons, badges, brand logo
    │   ├── hooks/                   # useClientWorkspace, useDeveloperWorkspace, useRealtimeAlerts
    │   ├── lib/
    │   │   ├── analysis.mjs         # AI clarification & standard checklist engine
    │   │   ├── model.mjs            # Constants, makeReport(), rankDevelopers()
    │   │   ├── chat/messages.ts     # Optimistic reconciliation & receipt state helpers
    │   │   ├── notifications/sound.ts # Role filter & audio playback helper
    │   │   ├── security/            # errors, file-validation, rate-limit
    │   │   ├── supabase/            # client, server, admin, middleware, env, roles, api-auth
    │   │   ├── validation/          # Zod schemas (API, login, register)
    │   │   └── team-credits.mjs
    │   ├── styles/                  # client-dashboard.css, developers-page.css
    │   └── types/                   # Workspace & developer TypeScript types
    └── tests/                       # Node.js built-in test runner suite (6 files)
```

---

## N. Installation and Local Setup

### 1. Prerequisites
- **Node.js** `20+` (verified locally on `v24.14.1`) and **npm** (`11.x`)
- A **Supabase** project (free tier works)
- A **Google Gemini API key** from Google AI Studio (optional if using `standard` checklist mode only)
- Optional: **Google / GitHub OAuth** apps and **hCaptcha** site key

### 2. Clone the Repository
```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd BriefResolve
```

### 3. Install Frontend Dependencies
All npm scripts live in `frontend/package.json`.
```bash
cd frontend
npm install
```

### 4. Configure Environment Variables
Create `frontend/.env.local` using the template in [Section O](#o-environment-variables). Never commit `.env.local`.

### 5. Set Up Supabase Database
1. Open your Supabase project → **SQL Editor**.
2. Execute `backend/supabase/schema.sql`.
3. Execute each migration in `backend/supabase/migrations/` in filename order (see [SQL Execution Order](#sql-execution-order-manual-step-in-supabase-sql-editor)).

### 6. Configure Auth Providers (Supabase Dashboard → Authentication)
- Set **Site URL** to `http://localhost:3000` (for local development).
- Add **Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/reset-password`
- *(Optional)* Enable **Google** and/or **GitHub** providers with their OAuth Client ID and Secret, setting their provider callback URL to your Supabase project's `/auth/v1/callback` URL.
- *(Optional)* Enable **hCaptcha** protection and configure the matching secret key in Supabase Auth.

### 7. Start the Development Server
```bash
cd frontend
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

> **Note:** `next.config.ts` isolates `next dev` output to `frontend/.next-dev/` and `next build` / `next start` output to `frontend/.next/`, preventing concurrent builds from corrupting a running dev server.

### 8. Available Scripts (`frontend/package.json`)

| Command | Action |
|---|---|
| `npm run dev` | Starts Next.js development server (`.next-dev/`) |
| `npm run build` | Creates production build (`.next/`) |
| `npm run start` | Runs production server from `.next/` |
| `npm run type-check` | Runs TypeScript check (`tsc --noEmit`) |
| `npm test` | Runs Node test suite (`node --test tests/*.test.mjs`) |
| `npm run lint` | Defined as `next lint` *(requires installing ESLint first)* |

---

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
