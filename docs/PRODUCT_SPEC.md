# FinCheck — Adaptive Financial Copilot

## Vision
“Turn every income event into an adaptive financial plan: cover essentials first, build resilience second, then fund the goals that matter.”

Help everyday Indonesians translate financial access into decisions, emergency preparedness, and sustainable habits. This is a planning tool, not a wallet, bank, investment broker, or substitute for adequate income.

## Five questions
1. Can I afford essential expenses?
2. How much should I reserve for emergencies?
3. How much can I allocate to financial goals?
4. How much can I safely spend?
5. Why does this decision fit my situation?

## Scope and acceptance criteria
- Email/password registration and login, logout, session expiry, isolated persistent financial records.
- Onboarding is optional and replayable. It asks only for known starting funds, income frequency and estimated essentials; it includes optional goal ideas, an illustrative split and a first-action shortcut. Completion is saved. A dismissible seven-feature tour and Help are available in both languages.
- Home and Transactions share Add transaction. Record a category, amount and actual Jakarta date with an optional note. Ordinary expenses save in one action; income includes a preview that can be accepted, customized or left unallocated. One confirmation writes the income and split atomically.
- Expense categories suggest a funding source; users can override it. Using emergency or goal funds requires explicit approval; an expense that exceeds selected funding can still be recorded with a disclosed uncovered amount.
- The selected month shows income, expenses and net cash flow, with rows grouped by date and direct Edit/Delete actions. Account-wide financial history remains continuous. Internal activity is secondary; advanced filters and standalone transfers are absent from the main UI.
- Financial Plan distinguishes current amounts, a calculated recommendation, proposed input and actual cash flow. Users can redistribute real funds and cover prior uncovered spending; essential bill reservations cannot be double-spent. Explain risk instead of requiring the recommended split.
- Goals support optional descriptions and dates, editing, contributions and releases, completion, archiving and deletion. Deletion releases savings to unallocated funds while preserving the financial history; archiving retains the reservation. Target-date estimates are directional, not forecasts.
- Home prioritizes recorded balance, safe-to-spend and one transaction action, with current allocations, bills, emergency savings, goals and a contextual learning suggestion. The mobile nav shows Home, Transactions, Plan, Goals and More.
- Learning modules explain emergency funds, irregular income, debt, and account safety; quiz completion persists.
- Copilot sends a minimized aggregate snapshot to Qwen only on consent. Server computes figures; deterministic fallback is visibly labeled. AI text is educational, cannot mutate records, and carries no guaranteed investment outcome.
- Settings update the profile and planning assumptions, export user data, and support logout.
- Installable manifest and icons; public app shell available offline after a visit. Offline writes and AI calls are disabled; sensitive responses are never cached by the service worker.

## Non-goals
Payments, bank aggregation, credit scoring, regulated individualized investment advice, fabricated impact metrics, and automatic financial transactions.

## Important assumptions
The supplied prompt contains sections 1–3, with no later technical stack or phase definitions. Implementation phases are defined in IMPLEMENTATION_PLAN.md. App name, precise allocation policy, and visual design are implementation choices, not externally validated research findings. Financial records are manual planning envelopes and must be reconciled with real balances by the user.

## Validation
Engine tests cover conservation, low/no income, existing reserves, goals, irregular horizons, and rounding. API tests cover authentication, ownership, validation, idempotency, atomicity, and persisted history. Browser verification covers registration/onboarding, income preview and confirmation, goals, learning, settings, offline behavior, and mobile layout. Live Qwen verification requires a user-supplied credential.

## FinCheck bilingual release

FinCheck means Financial Check. Taglines: “Kelola keuanganmu. Siapkan masa depanmu.” and “Check your finances. Build your future.” Both languages cover every implemented user-facing workflow, lesson, validation, empty/offline state, and deterministic explanation. Currency remains IDR. Locale preferences are separate from financial state and learning progress.

Read-only what-if simulations, contextual lesson selection and optional Qwen natural-language drafts remain available. Drafts open the same editable transaction form. AI-requested simulations and drafts cannot save records; users explicitly confirm through validated APIs. Recognized questions about using FinCheck use the same localized guidance as Help.

## V2 implemented scope
Continuous month/year history and atomic edits; recurring bills with reservations and linked payments; current and income-event planning; ten bilingual lessons in four learning paths; local/hosted/fallback Qwen with read-only tools; optional account recovery and deployment/backup assets. See [accounting rules](FINANCIAL_ACCOUNTING.md), [UX audit](UX_AUDIT.md) and [implementation report](UX_IMPLEMENTATION_REPORT.md) for rules and evidence.
