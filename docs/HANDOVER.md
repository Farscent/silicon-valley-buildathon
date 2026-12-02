# FinCheck engineering handover

Handover date: **2026-12-01**. Target repository: https://github.com/Farscent/silicon-valley-buildathon. This document describes the implementation on disk and dated verification, not a claim of public deployment. Read [AGENTS.md](../AGENTS.md) before modifying the application.

Start with [handover 3](handover3.md) for the Learn and assistant sprints. [Handover 2](handover2.md) is the baseline those sprints started from. The [product specification](PRODUCT_SPEC.md), [accounting rules](FINANCIAL_ACCOUNTING.md) and [UX implementation report](UX_IMPLEMENTATION_REPORT.md) explain current behavior. The original workflow descriptions and verification below are kept as baseline evidence.

## Product and feature scope

FinCheck helps users turn received income into an essentials-first financial plan. Its five pillars are adaptive planning, resilience, goals, contextual education and AI assistance. The [numbered inventory](FEATURE_INVENTORY.md) defines **30 major capability groups**, including conditional email and AI capabilities. Ten bilingual lessons, four paths, 30 questions and five calculator types are content within that count.

The application records planning funds; it does not connect to bank accounts, hold money or execute transfers. Insufficient income remains a real constraint; the interface must disclose shortfalls rather than promise budgeting can eliminate them.

## Architecture and ownership map

| Area                   | Main files                                                                         | Responsibility                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| UI                     | `src/App.tsx`, `src/components/`                                                   | Authentication, onboarding, dashboard, goals, forms and navigation              |
| V2 views               | `TransactionsV2.tsx`, `BillsV2.tsx`, `EducationV2.tsx`                             | Archive/corrections, planning/bills and learning                                |
| HTTP client            | `src/api.ts`, `shared/api-version.ts`                                              | JSON/status/body validation, timeouts, localized errors, API contract version 3 |
| API and authentication | `server/app.ts`, `server/account-recovery.ts`                                      | Sessions, authorization, validated routes, reset/verification                   |
| Persistence            | `server/db.ts`, `server/domain.ts`, `server/ledger.ts`                             | SQLite schema/migrations, atomic commands, continuous ledger and audit          |
| Deterministic finance  | `shared/finance.ts`, `server/obligations.ts`, `server/v2.ts`                       | Allocation, obligations, protected reservations and reporting                   |
| AI                     | `server/provider.ts`, `server/qwen.ts`, `server/ai-tools.ts`                       | Provider abstraction, orchestration, validation and read-only tools             |
| Education              | `shared/education.ts`, `shared/locales/*/education-v2.json`, `server/education.ts` | Stable content IDs, sources, recommendations and saved quiz results             |
| Localization           | `src/i18n/`, `shared/locale.ts`, `shared/locales/`                                 | Matched ID/EN dictionaries and locale-aware IDR/dates                           |
| Operations             | `scripts/dev.mjs`, `server/index.ts`, `scripts/backup.ts`, `Dockerfile`            | Service supervision, production serving, health and backups                     |

Runtime is Node 22.15+ using `node:sqlite`, Express 5 and runtime `tsx`. Frontend is React 19/Vite 6/TypeScript. There is **no Supabase integration**. Development has two supervised processes; production serves built `dist` and `/api` from one process/origin.

## Financial logic

### Receiving income

A profile provides essential estimates, target emergency months and horizon. The backend builds the obligation-aware planning context using current envelopes, paid needs, overdue bills and due dates. Named bills are included in the monthly essential estimate; they are not blindly added a second time.

The essential funding formula is:

```text
max(0,
  max(period essential estimate - already paid current-period needs,
      unpaid bills due in the period)
  + overdue unpaid obligations before the period
  - (existing essential funds - reservations outside the period))
```

Payments for bills outside the horizon do not reduce the current living estimate. Prepaid bills due inside the horizon are counted once. Expected income is never treated as cash on hand. Use the next expected income date when known; otherwise use the configured horizon. The 30-day proration is an assumption disclosed in the accounting documentation.

Allocation order:

1. Fund outstanding essential requirements from the receipt.
2. Build the first month's emergency buffer before goals. After that, the default emergency contribution is 40% of surplus, capped by the reserve target.
3. Direct the default 70% of the remaining surplus toward goals, ordered by priority, deadline and stable ID, capped by remaining targets.
4. Put the remaining receipt in flexible funds. Configurable surplus percentages do not remove essential priority or the starter-buffer policy.

A shortfall stops optional allocations; the application does not automatically raid emergency or goal reserves. Identical inputs produce identical integer-IDR allocations.

### Worked example

Assume a 30-day horizon, monthly essentials IDR 1,000,000, no existing essential funds, no extra outstanding bills, emergency funds already IDR 1,000,000 toward a three-month target, and an active goal with at least IDR 840,000 remaining. For **IDR 3,000,000 received**, default allocation is:

| Envelope   |  Added amount |
| ---------- | ------------: |
| Essentials | IDR 1,000,000 |
| Emergency  |   IDR 800,000 |
| Goal       |   IDR 840,000 |
| Flexible   |   IDR 360,000 |
| Total      | IDR 3,000,000 |

These are internal reservations of the same receipt, not additional spending. If the emergency balance started at zero, the starter-buffer rule would change this result. This is an illustrative calculation, not a universal recommended budget.

### Confirmation and integrity

Preview does not commit money changes. Confirmation checks the current account revision and command fingerprint, validates ownership and reconciliation, then uses one SQLite transaction to persist state, ledger deltas and the immutable event. Repeated identical confirmation is idempotent; stale or conflicting requests fail instead of duplicating income.

All money is validated integer IDR, capped per input/envelope at IDR 1 trillion. Formatted strings and translated category labels are never financial identifiers. User identity comes from the session, never from the model or supplied user ID.

### Monthly history and corrections

There is one continuous ledger. Reports filter `transaction_date` (Jakarta date-only), while creation/update timestamps remain UTC. Month changes never reset reserves, goals or funds. Future transactions do not post; future obligations belong to bills.

```text
opening balance + external income - external expenses
  + opening adjustments = closing balance
```

Internal transfers and reserve allocations are excluded from external cash flow. Incomplete history and inferred legacy dates are disclosed. Comparison percentages are suppressed for unsuitable baselines.

Corrections run under a rolled-back savepoint for preview, then require explicit versioned confirmation. They reverse exact stored deltas, preserve an audit trail and soft-void incorrect transactions. Impossible reversals fail without mutation; users explicitly reallocate dependent funds first. Linked bill payments track the exact reservation consumed so corrections restore it correctly. Historical plan snapshots remain historical; current plans recalculate from current inputs.

### Bills and reserves

Definitions produce stable occurrence IDs using the original recurrence anchor. Monthly/yearly schedules clamp short months and recover leap-year dates without duplicate occurrence generation. A reservation is a protected subset of essential funds, not extra money. Funding status differs from payment status: fully reserved does not mean paid. Linked expenses reduce unpaid bills once. Definition corrections currently use end-and-recreate, retaining old payment links.

See [complete accounting rules](FINANCIAL_ACCOUNTING.md) before changing financial logic.

## AI boundaries

The server selects Ollama, DashScope or deterministic fallback. It sends scoped context after the in-app disclosure/consent, validates structured drafts and permits only allowlisted read-only tools. The nine tool operations cover summaries, bills, reserves/goals, simulations, verified plans and curated education. No model tool directly mutates records.

Natural-language drafts support Indonesian/English and shorthand such as `1,5 juta`, `500rb` and `2jt`. Amount evidence and schemas constrain extraction; ambiguous details require review. Users confirm proposals through the same deterministic mutation routes as manual forms.

AI-generated numerical prose is withheld conservatively rather than presented as verified arithmetic. Trusted tool values appear separately; provider failures produce labeled fallback behavior. A valid JSON response does not prove financial correctness.

## Setup and configuration

See the [root README](../README.md) for clone/install commands. Copy `.env.example` only for a fresh checkout. Do not overwrite an existing environment or database.

| Configuration                                 | Purpose                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------- |
| `PORT`, `FRONTEND_PORT`, `HOST`               | API/frontend ports and server bind host; fresh defaults 3001/5173/127.0.0.1 |
| `DATABASE_PATH`                               | Persistent SQLite file, default `./data/ruang.sqlite`                       |
| `QWEN_PROVIDER`                               | `fallback`, `ollama` or `dashscope`                                         |
| `QWEN_BASE_URL`, `QWEN_MODEL`, `QWEN_API_KEY` | Server-only provider settings; hosted URL/model must match the workspace    |
| `PUBLIC_ORIGIN`, `MAIL_API_KEY`, `MAIL_FROM`  | Recovery/verification links and verified Resend sender                      |
| `REQUIRE_EMAIL_VERIFICATION`                  | Enable only after real email delivery is configured                         |
| `COOKIE_SECURE`, `TRUST_PROXY`                | Production HTTPS/proxy controls; match the actual trusted topology          |

Local Qwen requires a separately running Ollama model. Use the README's `qwen3:4b` instructions; no real API key is needed locally. Hosted DashScope requires a real workspace key, model permission and exact endpoint. No credentials belong in frontend `VITE_` variables.

The originating workstation used frontend 5180 because 5173 was occupied; that is local configuration, not a clone requirement. Always follow printed URLs. Do not terminate unrelated apps to free a default port.

## Recovery and known runtime traps

The original JSON parsing failure came from a hardcoded proxy port targeting the wrong backend and unconditional `response.json()` parsing. Centralized decoding now checks status, body, content type, malformed JSON, 204 responses and timeouts; API handlers use consistent success/error JSON envelopes.

A later incompatible-response/missing-recovery-route error came from pre-upgrade Node processes still running old code. Contract version 2, public recovery availability, port preflight and supervised direct child reloads address this. Stop old FinCheck terminals, restart the launcher, then refresh. See [runtime repair evidence](RUNTIME_RECOVERY_FIX.md).

With no mail configuration, email recovery is explicitly unavailable. For a local filesystem administrator:

```powershell
npm run account:recover -- your-email@example.com
```

The command prints a private single-use 30-minute localhost reset link. It does not print the old password or send email. It is disabled in production and uses the configured database. Positional email avoids npm versions swallowing the `--email` option. Never publish terminal output containing tokens.

## Education and language maintenance

Maintain both dictionaries for every UI/content change; identifiers, correct answers and progress stay language-independent. The selected locale persists locally and on authenticated accounts, while currency remains IDR.

Ten lessons cover cash flow, needs/wants, emergency reserves, irregular income, bills, goals, inflation, compound growth, debt and fraud. Three direct references were inspected: World Bank Financial Capability, BI Inflasi and OJK/Satgas PASTI's 2024-02-13 warning. Two OJK document references remain pending access verification. The World Bank page supports the general capability framework, not every lesson's calculation. Source attribution does not imply institutional endorsement. The [source register](FINANCIAL_EDUCATION_SOURCES.md) contains direct links/status.

## Verification record and how to rerun

Latest recorded checks on 2026-12-01: **52 tests passed, zero failed**, typecheck and production build passed. The earlier V2 audit's 50-test checkpoint preceded the additional runtime-recovery tests.

```powershell
npm run typecheck
npm test
npm run build
npm run dev
# After stopping development, to exercise the built single-service app:
npm start
```

Normal tests use disposable databases and injected/mocked external services. Coverage includes conservation, backdates, corrections, recurring dates, reservations/payments, user isolation, migrations/backups, localization, AI guards and recovery/session revocation.

Bilingual Chrome flows and 320/390/768/1440 layouts were exercised. Browser scripts and optional `PLAYWRIGHT_MODULE` setup are documented in [QA](QA.md); an external local Playwright path is not a repository dependency. There is no lint script.

Real local Qwen evaluation used `qwen3:4b`: 20 technical gates passed, 22 inference calls and 11,624 reported tokens. These are not 20 independently live inference successes; some gates validate deterministic configuration/guards. Narrative limitations triggered the numerical safeguards. Hosted inference and actual email delivery have **not** been verified. See [full evaluation](QWEN_EVALUATION.md). Do not run paid live evaluation as part of ordinary tests.

## Data preservation and operations

Keep `data/ruang.sqlite` and `ruang_session` as compatibility identifiers. Migration adds ledger/audit/bill/learning/token structures without resetting accounts. Existing on-disk data receives a pre-V2 snapshot; inferred dates and residual opening adjustments preserve known funds. Do not run an old server against migrated data.

```powershell
npm run backup -- ./secure-backups/fincheck-manual.sqlite
```

Use a new backup filename each time. This creates a consistent SQLite snapshot; copying only a live SQLite main file can omit WAL changes. Restore only into a disposable test path first. The test suite exercised disposable migration/restore, not destructive recovery on production data.

Production requires one Node service, HTTPS, persistent volume, secured cookies, correctly scoped proxy trust, hosted AI if desired, verified mail, encrypted off-host backups and uptime/error alerts. The Docker definition is provided but unverified here. See [deployment procedures](DEPLOYMENT.md). Scheduled backups and alerts are operator tasks, not services activated by this repository.

## Remaining work in priority order

1. Configure the intended public host and persistent volume, build/test the container, validate HTTPS/session behavior and perform a safe restore rehearsal.
2. Configure Resend credentials/sender and test real verification/recovery delivery. Public production should replace in-process mail dispatch with durable queued delivery and monitoring.
3. If hosted AI is needed, configure workspace credentials and run bounded synthetic live tests. Local Qwen has already been exercised; do not treat its prose as authoritative.
4. Finish verification of the two pending OJK documents and seek more lesson-specific direct sources. Preserve pending labels until inspected.
5. Establish off-host backup retention, external uptime/error alerts and measured recovery expectations.
6. Validate with actual target users, including constrained and irregular-income households. No measured product-impact claim currently exists.

Known limits: no bank sync, real payments, offline private-data sync, push notifications, per-user timezone settings, automatic correction reconciliation or multi-replica storage/limiting. Bill definition edits use end/recreate. Historical reports depend on supplied data. Formal accessibility/security/compliance certification and scale testing are not claimed.

## GitHub publication handoff

The configured `origin` already points to the requested repository. This handover does not itself commit or push. Existing implementation changes must be included when publishing; the README alone does not deliver them.

Review locally before staging:

```powershell
git status --short
git diff --stat
git diff --check
git remote -v
```

Stage the intended application and documentation paths after review; do not blindly stage unrelated files. The existing untracked `end` file and generated `.impeccable/hook.cache.json` are outside the product handover. Keep `.env`, SQLite/WAL/SHM files, backups, logs, reset links and generated QA reports excluded. `.env.example` contains placeholders and should be included. Existing tracked sensitive-path review found only `.env.example` among environment/database/output paths; this is not a full Git-history secret audit.

Before pushing, inspect `git diff --cached --stat` and the staged diff locally for sensitive data, rerun the checks above, commit the intended changes and push your current branch to `origin`. Do not publish private runtime configuration or QA recovery evidence.
