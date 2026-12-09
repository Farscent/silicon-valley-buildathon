# FinCheck V1 financial engine

FinCheck records integer rupiah and Jakarta transaction dates. The continuous ledger is authoritative for historical external income and expenses. Materialized envelopes reconcile to ledger deltas. Bills, goals, and emergency reserves are allocations of recorded funds. Monthly reports use transaction dates and exclude internal allocations from external cash flow.

Income suggestions cover outstanding essentials first, including eligible bill obligations, then consider emergency reserves, goals and flexible funds. The user can adjust or leave an allocation unassigned. Confirmation checks the revision and records one atomic, idempotent income command. Expense entry can record a genuine uncovered amount after the user acknowledges it. Protected reserve use requires explicit approval. Deleting a goal releases its reserved amount into unallocated funds while preserving history.

Ask FinCheck has read-only access to deterministic calculations. It scopes each query to the active session and requires personal-record consent again for follow-ups. Cash purchase estimates use current flexible funds after relevant essential shortfalls and uncovered spending. A historical savings illustration needs three complete months containing recorded income and uses the middle monthly income-minus-expenses value. Historical records do not establish financing eligibility or future savings.

[Accounting rules](FINANCIAL_ACCOUNTING.md) · [Pure calculations](../shared/finance.ts) · [Ledger](../server/ledger.ts) · [Obligations](../server/obligations.ts)
