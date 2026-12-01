# FinCheck V2 implementation audit

Audit date: 2026-12-01. The upgrade preserves React/Vite/TypeScript, Express, SQLite, scrypt sessions, FinCheck branding, numeric IDR, legacy database/cookie names, original financial allocator, per-user isolation, demo simulation and PWA privacy. No framework/database-provider migration, database reset, model download, paid resource, or public deployment was performed. The unrelated `end` file is preserved.

## Phase outcomes

| Phase | Delivered and verified | Boundary |
|---|---|---|
| 1 Monthly transactions | Continuous ledger; month/year navigation, summaries, opening/closing reconciliation, internal transfer distinction, comparison, categories, search/date/amount/type filters, sorting and pagination | Legacy/incomplete history disclosed; record balances are not bank balances |
| 2 Dates and corrections | Date-only actual dates, Jakarta grouping, UTC creation/update timestamps, backdated entries, future-entry rejection, preview savepoint, explicit versioned confirmation, audited soft voids, description/date/category/amount/type/envelope correction controls | Invalid reversal requires explicit transfers/reservation changes; no automatic reconciliation wizard |
| 3 Planning | Anchored recurring bills, separate funding/payment states, linked partial payments, protected reserves, current-period and income-event planning, preferences, expected-income disclosure, immutable historical plans | Inclusive monthly-essential estimate and proration remain planning assumptions; bill definition changes use end/recreate |
| 4 Education | Ten bilingual complete lessons in four paths, stable IDs, three questions each, saved results/completions, contextual recommendations, five relevant exercise calculators, expandable attribution | Three direct sources verified; two OJK candidate documents pending access verification |
| 5 Qwen | Local Ollama, hosted DashScope configuration, fallback, structured multi-record drafts, numeric-evidence checks, read-only tools, scoped context, limits, live evaluation and browser call | Hosted needs real workspace credentials; AI numerical prose is withheld rather than treated as verified financial data |
| 6 Interface | Existing green/neutral design preserved, modular bilingual archive/planning/education views, actual dates, responsive controls, numerical source disclosure, accessible labels | OS install dialogs and formal accessibility certification not asserted |
| 7 Operations | Optional verification/reset with expiring hashed tokens and session revocation; health/DB check, sanitized errors/latency, backup CLI, safe restore/migration test, Docker and durable-volume deployment docs | Actual email, container build, hosted persistence, HTTPS, scheduled backups, alerts and public hosting still need operator configuration |
| 8 Regression | 50 automated tests, typecheck/build, complete bilingual Chrome workflows, V2 flows at four widths, real local AI browser simulation, development/proxy checks | No paid hosting, destructive restore, penetration-test or product-impact claim |

## JSON and startup root causes

The original JSON failure was reproduced in the prior repair: Vite proxied `/api` to hardcoded 3001 while the backend listened on another configured port, yielding an empty proxy error; the client unconditionally parsed it. Shared port configuration, consistent JSON envelopes, proxy JSON errors and the centralized body/status/content-type/timeout client remain intact.

V2 clean startup exposed a separate restricted-Windows issue after dependency optimization: esbuild attempted parent-directory enumeration and failed to resolve otherwise readable React/Lucide files. The Vite optimizer now resolves/reads only workspace dependencies through Node, without broadening filesystem permissions. Both services remained attached and healthy, and Chrome verified live API proxying plus localized unavailable-backend errors. Moving `tsx` to runtime dependencies preserves production TypeScript startup when dev dependencies are omitted.

## Data/accounting integrity

Backward-compatible additions: transactions, ledger origins, transaction revisions, command fingerprints, bill definitions/reservations, planning preferences/windows, learning results, account verification and token tables. Existing on-disk databases receive a consistent pre-V2 backup before ledger conversion. Legacy event dates are inferred in Jakarta and labeled estimated; residual opening adjustments preserve all envelope/goal balances. A disposable legacy database was migrated, checked, reopened without duplicates and restored from its backup. The user's actual database was not reset or destructively migrated for QA; migrations run on the configured file at normal startup.

Monthly totals use actual event dates. External income minus expenses is cash flow; transfers and reserve allocations do not create external flow. Corrections conserve exact deltas atomically or fail without changes. Future bill reservations cannot masquerade as current available funds. Old arrears add to current needs; payments for future/old bills do not incorrectly consume the current living estimate. Already-paid current obligations count once. Linked-payment corrections reverse the exact tracked reservation consumption before applying replacements, and preview the bill impact. Income simulations and safe discretionary estimates use these obligations too. See FINANCIAL_ACCOUNTING.md for formulas and assumptions.

## Education and research

Completed catalog: cashflow, needs, buffer, irregular, bills, goals, inflation, growth, debt, safety. Paths: foundations, resilience, wealth, responsible decisions. Existing buffer/irregular/debt/safety completion IDs and legacy endpoints are retained. Progress and numeric exercises are language-independent. Calculators cover budget cash flow, emergency targets, goal contributions, illustrative inflation and compound growth.

Verified direct sources: World Bank Financial Capability (general framework only), Bank Indonesia Inflasi, and OJK/Satgas PASTI's 2024-02-13 Legal/Logical fraud warning article. OJK household planning PDF returned 403; OJK pocket-book retrieval exceeded the tool size limit. Both remain pending and are labeled accordingly. No LPS direct source or supplied research statistic is claimed independently verified. Original research qualifications remain preserved.

## Actual verification

- `npm install`: successful; runtime dependencies updated without changing the selected stack.
- `npm run typecheck`: successful.
- `npm test`: **50 passed, 0 failed**. Baseline tests retained; additions cover month/leap recurrence, ledger/date/corrections, reserves/payments, overdue/prepaid obligations, safe spending/simulations, ownership/divergence, education, provider configuration, local tool transport, invented-amount/narrative guards, recovery, backups and migrations.
- `npm run build`: successful Vite production bundle.
- `npm start`: production frontend/API stayed active on isolated QA ports with valid health JSON.
- `npm run dev`: frontend/API stayed active; Chrome verified rendered development UI and proxy health. Missing backend returned a localized JSON-backed error in both languages.
- Baseline and V2 browser scripts passed in ID/EN; new controls tested at 320/390/768/1440 widths with no reported page errors/overflow. Budget calculator did not mutate funds. Offline cache excluded private API data.
- Live local Qwen: full technical gates **20/20**, 22 actual inference requests, 11,624 measured total tokens. Separate post-safeguard Chrome simulation: real Qwen tool use, numerical prose withheld, verified purchase shortfall displayed and balances/revision unchanged. See QWEN_EVALUATION.md for measured latency, earlier failures and the distinction between structural gates and prose quality.
- Backup/restore, mail-token and provider transport tests use disposable data/injected mail or mock providers as explicitly labeled; no real email delivery or hosted inference claim is made.
- No lint script is configured; `git diff --check` reports no whitespace errors. Prettier formatting was applied to changed source.

## Configuration and remaining limits

The ignored local `.env` now selects the already-installed loopback `qwen3:4b` model; existing frontend/API ports and database path are preserved. No real provider credential was overwritten. Restart existing FinCheck backend processes to load new schema/configuration. `QWEN_PROVIDER=fallback` remains a supported offline-provider mode for fresh checkouts; manual entry/planning do not depend on AI.

Hosted Qwen still requires a valid Alibaba workspace key, model permission and matching URL. Email requires a verified Resend sender, MAIL_API_KEY, MAIL_FROM and PUBLIC_ORIGIN. HTTPS hosting requires durable SQLite storage, secure cookies, correct trusted proxy configuration and real operational backup/monitoring jobs. These external operations are not claimed active. Docker definition is provided but its build/deployment has not been executed. No bank integrations, offline private-data synchronization, automatic money movement or customizable timezone UI exists. Large-scale traffic, formal compliance, accessibility certification and independent financial advice auditing are outside this verification.

AI can still give imperfect qualitative explanations; no production advisory guarantee is made. Financial numerical narratives are withheld/fallback-labeled rather than presented as Qwen-verified arithmetic. API correction/void flows reject impossible reversals and require explicit user reallocation; bill edits use end/recreate. Historical data may be incomplete, and forecasts depend on user-entered assumptions.

## Local start

```powershell
npm install
npm run dev
```

This workspace's configured frontend is http://127.0.0.1:5180 (fresh-checkout default 5173), API default 3001. Stop old FinCheck terminal processes first if a port is occupied; unrelated processes were not killed. For a build demo: `npm run build` then `npm start`, browse the printed API/application URL. Keep Ollama running for local AI; no hosted API key is needed for it. Production credentials and deployment details are in DEPLOYMENT.md.

## File inventory

Created files:

- `.dockerignore`
- `Dockerfile`
- `docs/DEPLOYMENT.md`
- `docs/FINANCIAL_ACCOUNTING.md`
- `docs/FINANCIAL_EDUCATION_SOURCES.md`
- `docs/QWEN_EVALUATION.md`
- `docs/V2_IMPLEMENTATION_AUDIT.md`
- `docs/V2_IMPLEMENTATION_PLAN.md`
- `scripts/backup.ts`
- `scripts/live-ai-browser.mjs`
- `scripts/live-ai.ts`
- `scripts/v2-browser-qa.mjs`
- `server/account-recovery.ts`
- `server/ai-tools.ts`
- `server/backups.ts`
- `server/domain.ts`
- `server/education.ts`
- `server/ledger.ts`
- `server/obligations.ts`
- `server/provider.ts`
- `server/v2.ts`
- `shared/dates.ts`
- `shared/education.ts`
- `shared/locales/en/education-v2.json`
- `shared/locales/id/education-v2.json`
- `shared/natural-money.ts`
- `src/components/AccountRecovery.tsx`
- `src/components/BillsV2.tsx`
- `src/components/EducationV2.tsx`
- `src/components/TransactionsV2.tsx`
- `tests/v2-education-provider.test.ts`
- `tests/v2-finance.test.ts`
- `tests/v2-qwen.test.ts`

Modified files:

- `.env.example`
- `.gitignore`
- `AGENTS.md`
- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/INTERNATIONALIZATION.md`
- `docs/PRODUCT_SPEC.md`
- `docs/QA.md`
- `package-lock.json`
- `package.json`
- `public/sw.js`
- `scripts/bilingual-qa.mjs`
- `scripts/dev-browser-qa.mjs`
- `server/app.ts`
- `server/db.ts`
- `server/index.ts`
- `server/qwen.ts`
- `shared/errors.ts`
- `shared/finance.ts`
- `shared/locale.ts`
- `src/App.tsx`
- `src/api.ts`
- `src/components/NaturalEntry.tsx`
- `src/i18n/locales/en/ui.json`
- `src/i18n/locales/id/ui.json`
- `src/style.css`
- `vite.config.ts`

The ignored `.env` was updated only for local inference configuration. The skill hook cache may change automatically; it is not application functionality. Local raw reports/screenshots/databases are under ignored `output/`.
