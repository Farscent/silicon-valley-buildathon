# FinCheck V2 implementation plan

## Audit and preserved baseline
Verified stack: React 19/Vite 6/TypeScript, Express 5 standalone API, Node 22 SQLite, scrypt/password cookie sessions, per-user financial JSON plus immutable command events, separate locale preferences, deterministic integer-IDR allocation, four bilingual single-question lessons, DashScope-compatible Qwen adapter and read-only income simulation. Existing 31 tests cover JSON contracts, allocation invariants, isolation, idempotency, migration/session compatibility, and bilingual behavior. Prior browser evidence is recorded in docs/QA.md. Git now exists; unrelated untracked `end` is preserved.

## Deficiencies
Events have creation timestamps but no actual date, revisions, ledger, categories, monthly reporting, corrections, or transfers. Essential estimates lack named bills/due dates. Education has only four short lessons and no verified references or durable multi-question quiz results. Qwen only supports hosted inference and one tool, no live evaluation; Ollama is not on PATH at audit. Authentication has no verification/recovery delivery flow. Hosting is local-only; no tested backup tooling or deployment definition.

## Ordered work
1. Add backward-compatible ledger migration derived from immutable financial events and an explicit opening adjustment that reconciles to existing balances. Actual date (Jakarta) and estimated-date provenance; continuous ledger with monthly summaries/filtering/comparison. Keep financial state, event IDs, DB path and session cookie.
2. Atomic dated income/expense/transfer recording and correction preview/confirmation. Reverse stored envelope deltas and apply reviewed replacement deltas; reject negative envelopes/reservations and require explicit reallocation before retry. Preserve audit events and stale revisions/idempotency. Never rewrite historical plan snapshots.
3. Deterministic recurring obligations, idempotent instances, separate funding/payment statuses, expense links, due-date-aware essential requirements and historical plan contexts. Estimated income never enters balances. Existing allocator remains the core.
4. At least eight complete bilingual lessons across four paths: objectives, examples, exercises, 3+ questions, explanations, next lesson, references/provenance and persisted results. Verify official direct sources where accessible; label pending sources honestly. Recommendations use actual financial conditions.
5. Single provider adapter for local Ollama/hosted DashScope/fallback, validated endpoints, bounded tool registry and structured proposals. Consult official docs, probe available local inference without downloading models, implement opt-in bounded live evaluation, record truthful results.
6. Extend existing visual system with modular bilingual transaction, bills/planning, education and AI views. Preserve accessible navigation, forms, IDR and offline privacy.
7. Single-service persistent-volume deployment assets, secure sessions/origin, verification/reset token flows with configurable mail transport, consistent backups and safe restore test, sanitized operational metrics/logs. No paid deployment or public exposure.
8. Run domain/API/migration/security/i18n tests after phases, then typecheck/build/dev readiness and actual Chrome regressions in both languages. Write final audit with implemented scope, evidence, external blockers and limits.

## Accounting decisions to verify
- Income and expenses are external flows. Envelope/goal allocations and transfers are internal. Opening balances are adjustments, not earned income.
- Record-date views use transaction_date, never created_at. Legacy inferred dates remain labeled estimated. Only received/past events post to balances.
- Monthly opening + income − expenses + explicit opening adjustments = closing; internal transfers sum to zero. Historical incompleteness remains disclosed.
- Corrections never silently re-run a past income plan against current state; exact old deltas are reversed, a new reviewed plan or expense is applied atomically, and dependent spend/bill reservations can block the correction.
- Bill reserves are subsets of the essential envelope, never additional funds. Paid amounts reduce outstanding bills exactly once. Recurrence clamps month-end dates and enforces unique occurrence IDs.

## Progress
Implementation delivered across the eight phases. Ledger, dated corrections, monthly reporting, recurring obligations, planning, ten bilingual lessons, provider abstraction, recovery tokens and deployment/backup assets are implemented. Automated and browser evidence is recorded in V2_IMPLEMENTATION_AUDIT.md. Live local qwen3:4b calls succeeded, including both multi-record examples after amount-enum hardening; the full evaluation had failures and is not claimed universally passing. Hosted credentials, real mail delivery, public hosting and operational backup/monitoring remain external configuration requirements. Pending OJK documents stay labeled pending.

Additional audit findings resolved: a clean dependency optimization triggered esbuild parent-directory permission failures in restricted Windows development; a workspace-only Node resolver/reader now permits the Vite optimizer to operate without widening filesystem permissions. Future bill reservations no longer falsely cover current-period essentials. Numeric proposal values are constrained to input evidence. The original deterministic engine and all baseline tests are preserved.
