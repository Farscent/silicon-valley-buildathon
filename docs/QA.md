# FinCheck verification evidence

Verified on 2026-12-01 (Asia/Jakarta) with Node 22.15.0, React 19, Vite 6, Express 5, SQLite, and Chrome through Playwright. Tests use invented accounts and separate disposable databases.

## Commands actually executed

| Check | Result |
|---|---|
| `npm install` | Completed; reported 0 vulnerabilities |
| `npm run typecheck` | Passed |
| `npm test` | 31 tests passed |
| `npm run build` | Passed |
| Prettier source check | Passed; no lint script exists |
| `npm run dev` with PORT=3101, FRONTEND_PORT=5180 | Both services remained active; readiness and proxied JSON health/authentication responses passed |
| `npm run dev` using the workspace's ignored `.env` | Started cleanly with frontend 5180 and API 3001; both listeners and readiness verified |
| `npm start` with PORT=3002 and a QA database | Production frontend and API remained active |
| Missing backend behind standalone Vite on 5190 | Valid JSON HTTP 502 `BACKEND_UNAVAILABLE`, replacing the original empty 500 |
| Occupied backend port | Explicit diagnostic and nonzero exit |
| Invalid PORT | Explicit validation diagnostic and nonzero exit |
| Missing production build, tested from an empty QA directory | Explicit instruction to build or use development mode; nonzero exit |

Unexplained immediate termination did not reproduce with valid settings and available ports. The new supervisor identifies child/configuration failures. Another process already occupied 5173 in this environment; verified development used explicit free ports rather than stopping an unrelated process.

## Automated coverage

The original financial tests still pass, including 2,000 scenarios proving integer, nonnegative, conserved rupiah allocations. Additional checks cover:

- Success envelopes, 204, empty/malformed/HTML responses, incorrect MIME types, incompatible contracts, network failures, and timeouts.
- Correct status/Content-Type, parser errors, oversized bodies, authentication, missing resources, unexpected database exceptions, localized codes, request IDs, and safe error bodies.
- Password hashing, user isolation, atomic persistence, idempotency, stale-preview rejection, insufficient balances, and database reopen.
- Migration from a pre-preferences schema with existing sessions, balances, goal savings, and lesson progress, preserving every financial field.
- Dictionary/placeholder parity, static translation references, IDR/date formatting, default Indonesian, stable lesson IDs/answers, and identical arithmetic across languages.
- Preference writes without financial revisions, read-only simulations, and goal edits that preserve savings and atomically reject targets below saved funds.
- Qwen locale instructions, cross-language drafts, consent, empty/HTML/provider failures, ambiguous input, unsupported tools, deterministic simulations, and identifier/name exclusion in initial context and tool responses.

Expected error logs appear during intentional failure tests. They are exercised paths, not failed assertions.

## Browser coverage

`scripts/bilingual-qa.mjs` passes the complete workflow starting once in Indonesian and once in English: registration, onboarding, unsaved-input preservation during switching, account/device preference persistence, goals and edits, income preview/confirmation, spending and emergency withdrawals, lessons and answer explanations, unchanged learning progress, local assistant, read-only simulations, settings, export, reload, logout, and login. Financial snapshots are compared before/after language changes and simulations.

Layout checks pass at 320, 390, 768, and 1440px with no horizontal overflow or raw translation keys. No page-level JavaScript errors were observed. Offline checks cover disabled writes, a private-data-free public shell, retained locale, API-cache exclusion, both manifests, and authenticated recovery after reconnection.

`scripts/dev-browser-qa.mjs` also passed in Chrome against the running development frontend: proxied health, language persistence after reload, and correctly localized unavailable-backend errors. It exercised both the healthy development service and a deliberately disconnected proxy target.

`scripts/provider-browser-qa.mjs` passes in both languages against `tests/browser-server.ts`, an explicitly mocked provider fixture: natural-language income and expense interpretation, editable review, no writes before confirmation, confirmed records, and Qwen-requested deterministic simulations without mutations. This verifies integration/UI behavior, not live Qwen outputs.

Screenshots and result JSON are in ignored `output/playwright/`: `fincheck-auth-{locale}.png`, `fincheck-plan-{locale}.png`, `fincheck-desktop-{locale}.png`, `fincheck-mobile-{locale}.png`, `fincheck-offline-{locale}.png`, and `fincheck-qwen-fixture-{locale}.png`. Both-language desktop/mobile renders were visually inspected.

## Reproduce browser checks

Build and start a separate QA server:

```powershell
npm run build
$env:PORT = '3002'
$env:DATABASE_PATH = './output/fincheck-browser-qa.sqlite'
npm start
```

In another terminal, point `PLAYWRIGHT_MODULE` at an installed `playwright/index.mjs` (Chrome is required):

```powershell
$env:PLAYWRIGHT_MODULE = 'C:/path/to/node_modules/playwright/index.mjs'
node scripts/bilingual-qa.mjs
```

For the provider fixture, run `node --import tsx tests/browser-server.ts` separately, then `node scripts/provider-browser-qa.mjs`. The fixture uses port 3003 and an ignored QA database and makes no external AI requests. `scripts/browser-qa.mjs` remains an alias for the bilingual workflow. Never run these account-creating scripts against a production database.

## External limits

No DashScope key was supplied. Provider transport, language propagation, schemas, privacy, tools, and failures were tested with mocks; real answer quality, regional availability, billing, and model language adherence were not verified. OS-level PWA install dialogs, formal accessibility certification, penetration testing, and financial impact were not verified. Manifests/icons, service-worker activation, offline shell, and private-cache exclusion were exercised in Chrome. Existing local-demo deployment limitations remain in README.

## V2 verification — 2026-12-01

The current V2 evidence supersedes the pre-V2 external-limit statement above. `npm install`, `npm run typecheck`, `npm test` (50/50), `npm run build`, `npm start`, and `npm run dev` were executed successfully. No lint script is configured. Chrome checks passed in both languages for baseline authentication/onboarding/goals/income/expenses/learning/simulations/export/offline privacy and new month browsing, correction preview/confirmation, bill reservation/payment and linked-payment correction, budget exercise and locale-preserved learning progress. Viewports: 320, 390, 768 and 1440 pixels; no horizontal overflow or page errors in those runs.

Scripts: `bilingual-qa.mjs`, `v2-browser-qa.mjs`, `dev-browser-qa.mjs`, and opt-in `live-ai-browser.mjs`. Supply `PLAYWRIGHT_MODULE` as an installed Playwright `index.mjs`; use `QA_BASE_URL` for a separate QA server. The development script also takes `QA_UNAVAILABLE_URL` for a separate Vite instance pointing at an intentionally stopped API, and verifies bilingual proxy errors. Do not run account-creating scripts on production.

Production-build QA used API 3017 and a disposable `output/v2-browser-qa.sqlite`; live provider UI used 3018 and another QA database. Development stayed active on frontend 5193/API 3120; an isolated Vite frontend on 5194 deliberately used absent API 3130. The clean-start optimizer permission failure was reproduced and repaired with a workspace dependency reader. Existing unrelated processes were not terminated.

Live local `qwen3:4b` inference and a real browser purchase simulation succeeded. Full technical evaluation: 20/20 scenario gates, 22 calls, with manual narrative limitations and subsequent safeguards documented in QWEN_EVALUATION.md. Hosted DashScope, actual email delivery, Docker build/public hosting, scheduled backups/alerts, OS install dialogs and formal security/accessibility certification remain unverified. Consistent backup restoration and legacy ledger migration were verified only in disposable test environments.
