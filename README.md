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

Run `npm test` and `npm run type-check` from `frontend/`. Use the [Round 3 walkthrough](docs/round3-verification.md) to verify the three commitments with separate client and developer accounts. The post-event roadmap prioritizes event notifications for integration partners, organization-owned keys, and a revision export for agency records.
