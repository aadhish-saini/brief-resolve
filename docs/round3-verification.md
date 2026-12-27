# Round 3 verification

Use the configured test deployment, one client account, and one developer account with a published profile. Verify that `/api/health` shows Supabase online and workspace storage ready. Use standard analysis for the bakery exercise, or run an additional Gemini smoke check if `GEMINI_API_KEY` is configured.

From `frontend/`, run `node scripts/verify-release.mjs https://frontend-kappa-beryl-61.vercel.app` to check public pages, protected routes, and production readiness. Set `BRIEFRESOLVE_EXPECT_AUTH=clerk` in the command environment to require Clerk. With `BRIEFRESOLVE_QA_API_KEY` set for a dedicated client account, the same command creates two QA briefs and checks both checkout outcomes, validation and replay. Keep the key local and revoke it after testing.

| Judging criterion | Evidence to capture |
| --- | --- |
| Completeness · 25 | One saved project from intake to a finalized packet, accepted developer invitation, and a recorded kickoff decision. |
| Three improvements · 20 | The Postman JSON response, scope history with exact old and new excerpts, and the same blocker resolution visible to client and developer. |
| Reliability · 20 | Duplicate intake returns the same ID, changed payload with the same key returns `409`, unknown question and incomplete finalization return `422`, and a different account cannot view the brief. Reload the project midway and confirm the answers persist. |
| Usability · 20 | Complete the workflow in a private browser with only the repository instructions. Check the narrow layout and keyboard access to tabs, choice buttons, and forms. |
| Documentation and roadmap · 15 | A second teammate runs the project from the README. Include the tested scenarios, their outcomes, the architecture, and the roadmap in the final PDF. |

## Bakery walkthrough

1. Open **My Projects → BriefResolve API**, create a key, and import the Postman collection. Set the base URL and API key in the local Postman environment. Run **Create bakery brief**, **Answer and finalize**, **Fetch the saved brief**, and **Replay creation without a duplicate**. Change `onlinePayment` to `no` and run the collection again to compare checkout scope in both final reports.
2. Open the first project in **My Projects**, then **Scope Tracker**. Change “Customers will order on WhatsApp.” to “Customers must pay online.” and remove “We might add online payments.” Save the revision. The history links the exact excerpts, retains unrelated answers, and invalidates the prior launch checkout answer. Answer the reopened checkout question and finalize the revised brief.
3. Use **Choose a developer** on the Project Packet and invite a published developer profile. In a second account, accept the invitation, open the project, and select **Kickoff Review**. Flag the pickup requirement with “Should we allow same-day pickup?” Return to the client account and resolve **Yes** with “Pickup is available for orders placed before noon.” Verify the decision in the Project Packet and in the developer's Kickoff Review after refresh.

## Failure cases

- Empty requests, malformed JSON, and oversized requests should receive actionable validation responses without creating projects.
- Revoking the API key should make subsequent API calls return `401`. An active token from another client should receive `404` when accessing the first client's brief ID.
- Concurrent answer edits should preserve the latest persisted revision. The stale writer should receive `409` and can reload the brief.
- Open Scope Tracker in two tabs. Save a revision in the first, then submit stale edits in the second. Reload the saved scope and confirm the second tab shows the current source while keeping the unsaved edit available to restore.
- Open Kickoff Review with a requirement selected. After the client publishes a revised brief, reload the review and check that the developer must select a requirement from the new revision before sending a blocker.
- Repeat invitation acceptance and blocker resolution. The original assignment and resolution should remain singular.
- An unassigned developer should receive `404` for kickoff review. The assigned developer can create blockers, and the client who owns the brief can resolve them.
