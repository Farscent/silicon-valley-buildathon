# FinCheck UX implementation report

**Verified 2026-12-01** · React, Express and SQLite in the existing repository.

## What changed

| Workflow | Result |
|---|---|
| New transaction | Home and Transactions open the same sheet. A routine expense uses the suggested source and saves from that sheet. Income has a recommendation step in the same sheet, with exact editable amounts and a leave-unallocated option. |
| Edit / delete | A dated history row exposes Edit and Delete through its three-dot menu. Edit is prefilled and normally saves in one submission. Delete shows a concise confirmation and the actual balance/bill consequences; consequential edits require acknowledgment. Month changes update the corresponding archives based on the actual date. |
| Adjust money | The plan shows current balances. The editor compares current, recommended and proposed amounts and updates what remains as the user types. It explains bill, emergency and goal trade-offs. It can open from an expense shortfall and return to the unsaved expense. |
| Manage goals | Create, edit, contribute, release, complete, archive, reopen and delete from Goals. Deletion returns its saved amount to unallocated funds. Archive keeps the reservation. Optional target-date estimates remain available under an expandable control. |
| Discover features | Five short setup steps can be skipped or replayed. Help includes concise product instructions and a restartable, seven-stop walkthrough anchored to real Home controls. The walkthrough persists completion or dismissal. The existing education center and source register remain available. |
| Home and navigation | Recorded balance and safe-to-spend lead, followed by current allocations, upcoming bills, emergency savings, goals and a contextual learning link. Mobile has four main destinations and More. Unslop informed the spacing, quiet surfaces, typography and allocation strip. |
| Assistant | Drafts open the same transaction sheet and cannot write records. Common how-to answers use the bilingual Help content. The provider can still explain plans and request deterministic read-only simulations. |

### Interaction changes observed

- A routine expense took **two action clicks** from Home (Add transaction → Save), excluding field entry. It did not navigate to another page or add a confirmation. An uncovered expense required an additional review with the amount and an explicit acknowledgment.
- Editing took **menu → Edit → Save** for the routine backdate/amount scenario. The old correction review step is no longer shown for routine changes. Deleting took **menu → Delete → confirm**.
- A receipt used **Add transaction → Income → Preview → Save** in one sheet. The recommended split can be accepted immediately or tailored before saving. No separate plan page is required.
- The transaction page has one month control, three totals and a date-grouped list. Advanced filters, sort controls and the standalone transfer form are removed from ordinary use. Allocation history remains available under a disclosure.

These are observed interaction counts, not measurements of task time, financial literacy or user satisfaction.

## Files and safeguards

- **UI:** `src/App.tsx`, `src/components/{TransactionsV2,MoneyPlan,GoalView,Guide,NaturalEntry,UX}.tsx`, `src/style.css`, and `src/i18n/locales/{id,en}/ui.json`.
- **Accounting and provider:** `server/{app,autonomy,ledger,v2,obligations,product-help,qwen,ai-tools}.ts`, `shared/{finance,errors,api-version}.ts`. The server validates integer amounts, revisions, version/ownership, conservation and bill reservations inside SQLite transactions. Request fingerprints preserve idempotency. Preview uses a rolled-back savepoint; confirmed edits preserve before/after audit records. Internal reallocations net to zero.
- **Data:** no SQLite schema migration was required. Optional account fields extend the existing snapshot. Deleted goals keep their historical identity with zero savings; original receipts and transactions are retained. Existing databases, sessions, lesson progress and IDs use their existing storage. API version **3** signals the new required frontend endpoints; deploy frontend and backend together.
- **Checks:** `tests/v2-finance.test.ts`, `tests/browser-server.ts`, `scripts/ux-browser-qa.mjs`.
- **Documentation:** `README.md`, `AGENTS.md`, `PRODUCT.md`, `docs/{HANDOVER,PRODUCT_SPEC,FINANCIAL_ACCOUNTING,UX_AUDIT,UX_IMPLEMENTATION_REPORT}.md`.

## What was actually tested

| Check | Result |
|---|---|
| Original MVP, before modifications | `npm run typecheck` and `npm run build` passed. `npm run dev` served the frontend and proxied API from a disposable SQLite database. Chromium displayed the authenticated dashboard after test registration, profile setup and confirmed income. **52/52** automated tests passed using upstream Node 22.23.5. |
| `npm run typecheck` | Passed after the overhaul. |
| `npm test` | **56/56** passed using upstream Node 22.23.5 (`npm exec --yes --package=node@22 -- npm test`). The host's Node 22.22.2 package failed before running tests due to a missing internal brace-expansion module. |
| `npm run build` | Passed. |
| `npm run dev` | Both processes stayed running; API health via the frontend proxy returned contract v3. |
| Source formatting and diff | Prettier and `git diff --check` passed. |
| Chromium, development | New flow script passed in English at **1440px** and Indonesian at **390px**. Both sessions checked Home for overflow at **320, 390, 768 and 1440px**. Included setup completion/skip/replay, language and tour persistence, customized income, a one-save expense, backdated edit, delete and balance restoration, protected reserve consent, uncovered spending, cancelling an inline allocation editor without losing the draft, goal edit and savings release on delete, Help, and Education. Dashboard screenshots were visually reviewed. |
| Chromium, built UI with injected provider | Same bilingual flows passed, with additional natural-language expense draft → manual review → save, and a read-only simulated income call. This was a **mocked provider integration test**, not live Qwen inference. |

Regression tests cover idempotent and invalid allocation writes, explicit essential warnings, reserved bill funds, backdating, insufficient funds, restoring fully and partially funded expenses, reconciling a previously spent receipt, goal lifecycle and tombstones, immutable plans, stale pending allocations, account isolation and guide preference persistence. The pre-existing suite continues to verify legacy migration, account recovery, provider failure handling, learning progress and both catalogs. There is no lint script.

### Reproduce browser checks

Install Playwright and Chromium in your preferred test tool directory and point `PLAYWRIGHT_MODULE` to its `playwright/index.mjs`. Use a local **disposable** database, never your personal or production database.

```bash
DATABASE_PATH=/tmp/fincheck-ux-qa.sqlite PORT=3311 FRONTEND_PORT=5311 QWEN_PROVIDER=fallback npm run dev
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node scripts/ux-browser-qa.mjs
```

For the provider fixture, build first, then start `DATABASE_PATH=/tmp/fincheck-fixture.sqlite PORT=3312 node --import tsx tests/browser-server.ts`. Run the same script with `QA_BASE_URL=http://127.0.0.1:3312 QA_PROVIDER_FIXTURE=1`. Screenshots are written under ignored `output/playwright` by default. The dated browser scripts referenced by older QA notes use selectors from the original flows; `ux-browser-qa.mjs` is the current walkthrough.

## Remaining validation

- Validate comprehension of “unallocated funds” and “uncovered spending” with people who manage irregular income. The latter is a planning deficit, not a new account or inferred debt. Test whether users understand the difference between recorded balance and safe-to-spend.
- Observe whether first-time users discover Adjust allocation and goal Edit/Delete without coaching, and when they choose to replay the tour. The browser tests verify discoverability in the UI structure, not usability with participants.
- Test with physical mobile devices, Safari/Firefox, assistive technologies and very long histories. Current browser evidence is Chromium-only; no formal accessibility certification is claimed.
- Real Ollama and hosted DashScope inference were not rerun: no local Ollama endpoint or hosted credential was available. The existing providers remain supported. Verify live answer quality and feature guidance with a configured provider before launch.
