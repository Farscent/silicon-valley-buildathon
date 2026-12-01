# FinCheck feature inventory

Inventory date: 2026-12-01. **30 major capability groups** are listed below. A group is a distinct user workflow or cross-cutting product capability, not every button, endpoint, lesson or test. Related controls are grouped to avoid inflating the count. This is an explicit product inventory, not a claim that all external services are deployed.

**28 groups have a usable local implementation without external credentials; two have additional configuration requirements:** email recovery/verification (2) and live AI assistance (25). Group 25 also provides a usable deterministic fallback without credentials. Local AI needs a separately installed/running model; hosted AI needs credentials. Source verification and production limitations remain explicit below.

| # | Capability | Scope and implementation evidence |
|---|---|---|
| 1 | Account authentication | Registration, login, logout, expiring sessions and user isolation; `server/app.ts`, `server/db.ts` |
| 2 | Account recovery and email verification | Expiring single-use tokens, password reset and session revocation; local maintenance CLI works without mail, email delivery requires configuration; `server/account-recovery.ts`, `scripts/recover-account.ts` |
| 3 | Personalized onboarding | Regular/irregular income, essential estimates, emergency months and horizon; `src/App.tsx`, `shared/finance.ts` |
| 4 | Financial dashboard | Recorded envelopes, resilience, safe-to-spend and shortfall visibility; `src/App.tsx`, `server/v2.ts` |
| 5 | Income recording | Preview receipt, review plan and explicitly confirm allocations; `server/app.ts`, `server/ledger.ts` |
| 6 | Expense recording | Validated category/envelope spending, emergency/goal use where permitted; `server/app.ts`, `server/ledger.ts` |
| 7 | Actual transaction dates | Backdated income/expenses, Jakarta date grouping, future-posting rejection; `shared/dates.ts`, `server/ledger.ts` |
| 8 | Month/year transaction archive | Previous/next/current month and arbitrary month/year selection; `src/components/TransactionsV2.tsx` |
| 9 | Transaction search and filtering | Type/category/date/amount/description, sorting and pagination; `server/v2.ts`, `src/components/TransactionsV2.tsx` |
| 10 | Monthly financial reporting | Opening/closing reconciliation, external income/expenses, net flow, reserve contributions, categories and preceding-month comparison; `server/ledger.ts` |
| 11 | Safe corrections and voids | Rolled-back preview, version checks, exact reversal and revision audit; UI edits description/date/category/amount, API also supports type/envelope; `server/v2.ts` |
| 12 | Internal fund transfers | Envelope/goal reallocation without double-counting external cash flow; `server/v2.ts`, `server/ledger.ts` |
| 13 | Income-event adaptive planning | Deterministic essentials-first allocations using actual funds; `shared/finance.ts`, `server/obligations.ts` |
| 14 | Monthly planning overview | Actual versus estimated income, obligations, reserves and current period; `server/v2.ts`, `src/components/BillsV2.tsx` |
| 15 | Planning preferences and periods | Next expected income, fallback horizon and surplus contribution preferences; `server/obligations.ts`, `server/v2.ts` |
| 16 | Recurring obligation schedules | Once/weekly/monthly/yearly, anchored short-month/leap-year dates, priorities and end/recreate workflow; `server/obligations.ts` |
| 17 | Bill funding reservations | Protected essential funds with separate unfunded/partial/funded states; `server/obligations.ts`, `src/components/BillsV2.tsx` |
| 18 | Bill payment tracking | Linked partial/full expense payments, overdue state, no double-counting; `server/ledger.ts`, `server/obligations.ts` |
| 19 | Emergency fund management | Target, progress, starter buffer and controlled reserve use; `shared/finance.ts`, `src/App.tsx` |
| 20 | Financial goals | Create/edit targets, priorities/deadlines, contributions and persistent progress; `server/app.ts`, `src/App.tsx` |
| 21 | What-if simulations | Read-only income scenarios and purchase affordability using trusted calculations; `server/app.ts`, `server/ai-tools.ts` |
| 22 | Structured bilingual education | Ten lessons/four paths, objectives, worked examples, exercises and attributed sources; `shared/education.ts`, `shared/locales/*/education-v2.json` |
| 23 | Quizzes and learning progress | Three questions per lesson, explanations, saved results/completion and path progress; `server/education.ts`, `src/components/EducationV2.tsx` |
| 24 | Contextual education and calculators | Deterministic recommendations plus budget, emergency, goal, inflation and compound-growth exercises; `shared/education.ts`, `src/components/EducationV2.tsx` |
| 25 | Financial AI assistance | One Ollama/DashScope/fallback orchestration, selected language, read-only tools and guarded numerical output; local inference exercised, hosted pending credentials; `server/provider.ts`, `server/qwen.ts`, `server/ai-tools.ts` |
| 26 | Natural-language transaction proposals | Bilingual shorthand, multi-record extraction, dates, amount-evidence validation and user confirmation; `shared/natural-money.ts`, `src/components/NaturalEntry.tsx` |
| 27 | Indonesian/English interface | Immediate switching, device/account preference, IDR/date formatting and stable financial/learning IDs; `src/i18n`, `shared/locale.ts` |
| 28 | Installable PWA | App window/home-screen installation and public offline shell; no private API caching or offline writes; `public/manifest.webmanifest`, `public/manifest-en.webmanifest`, `public/sw.js` |
| 29 | Illustrative demo | Public, editable unsaved scenario isolated from real account records; `src/App.tsx` |
| 30 | Account data export | Authenticated export of recorded account data; `/api/export` in `server/app.ts` |

## Included content and operational support

The 10 lesson IDs are `cashflow`, `needs`, `buffer`, `irregular`, `bills`, `goals`, `inflation`, `growth`, `debt`, `safety`. Both languages refer to the same lessons and quiz answers. There are 30 quiz questions in each localized catalog, representing 30 shared questions rather than 60 different questions.

There are nine allowlisted read-only AI tool operations: financial summary, monthly summary, upcoming bills, emergency progress, goal progress, purchase simulation, income simulation, verified plan and curated education. These support groups 21 and 25; they are not nine extra user features.

API response/version guards, atomic commands, idempotency, authorization, health checks, development supervision, migration backups, backup CLI, tests and deployment definitions are engineering support, excluded from the 30 product groups.

## Boundaries

- Verified educational references: three direct sources; two candidates pending. Lesson content is original FinCheck material, not institutional endorsement.
- No bank synchronization, payment execution, investment trading, push notifications or offline private-data synchronization.
- No configured production hosting, real mail delivery, hosted Qwen verification, scheduled off-host backup or operational alert service is implied.
- Corrections that cannot safely reverse dependent allocations are rejected; users must explicitly reallocate. No automatic reconciliation wizard exists.
- One SQLite writer service is the intended deployment. Multi-replica scaling needs architectural work.

See [handover](HANDOVER.md), [accounting](FINANCIAL_ACCOUNTING.md) and [evaluation](QWEN_EVALUATION.md) for limitations and verification evidence.
