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
- Onboarding captures display name, income regularity, planning horizon, monthly essential expenses including minimum debt payments, existing emergency savings, and a reserve target in months.
- Each income event collects amount, source, and the days it must cover. Preview calculates allocations from saved state; confirmation recalculates under a transaction and stores immutable allocation history.
- Essentials are a pro-rated estimate for the event horizon, less the current essential envelope. Emergency allocation targets a small initial buffer, then the chosen number of months. Remaining surplus funds goals by deadline; discretionary money is the remainder. All assumptions and shortfalls are visible.
- Track actual essential/discretionary spending and emergency withdrawals; these reduce the relevant envelope. Goals support target, deadline, priority, contributions, and withdrawing saved funds. No bank balance is implied.
- Dashboard answers the five questions with plan details and plain-language next steps. Goals indicate monthly saving needed and deadline feasibility relative to recent income plans, without guaranteed forecasts.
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

The current implementation adds editable goals (without reducing recorded savings), read-only what-if simulations, contextual lesson selection, and optional Qwen natural-language drafts. Draft interpretation and AI-requested simulations cannot save transactions; users must review and explicitly confirm through the existing validated APIs. These fill gaps identified in the earlier implementation rather than representing previously available features. Supabase was not present and has not been introduced.

## V2 implemented scope
Continuous month/year transaction management and reviewed corrections; explicit recurring obligations with protected reservations and linked payments; monthly plus income-event planning; ten bilingual lessons in four learning paths with saved multi-question results; configurable local/hosted/fallback Qwen with read-only tools and proposals; optional recovery/verification and production deployment/backup assets. Detailed current rules and limits are in FINANCIAL_ACCOUNTING.md, DEPLOYMENT.md and V2_IMPLEMENTATION_AUDIT.md. No monthly reset or automatic bank transfer is introduced. Public operations and AI quality require the verification evidence recorded in those documents.
