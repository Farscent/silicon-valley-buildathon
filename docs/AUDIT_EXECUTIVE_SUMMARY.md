# FinCheck audit executive summary

## Product

FinCheck is a bilingual Indonesian financial planning PWA. It helps people record money they actually received or spent, see how much is available, cover essential expenses and set aside money for emergencies and goals. The finance engine works with irregular income and can record spending that exceeds available funds. Its recommendation is editable. The ledger preserves historical corrections and reserved funds. The problem to validate with users is whether those safeguards and distinctions help them make a better next decision.

The audit verified the main entry, correction and planning flows, dated history, language switching and navigation against a disposable database. Automated checks also covered protected funds, bills and linked payments, goal lifecycle, read-only simulations, authentication and isolation, course progress, recovery and migration behavior. Other current features include yearly analytics, optional setup and guided tours, contextual education, data export, a public demo and a public offline shell.

Keep dashboard summaries and detailed history serving distinct purposes. Keep emergencies specifically reserved and goals separately managed. Retain internal transfers as backend accounting/secondary history. Avoid duplicating allocation editors, manual and AI calculation logic, or adding an opaque financial-health score. Bank sync and payments sit outside the proposed scope. Forecasting future earnings, robust date/category assistant analysis and validated knowledge citations are current gaps.

Highest-value UX improvements are explaining recorded balance versus spendable funds, making consequential correction and reserve effects predictable, clarifying a bill reservation versus a payment, and returning a question-specific local answer when Qwen is unavailable. Preserve the existing route structure and the four visual references. The audit is a heuristic and smoke-test assessment. Target cohorts, comprehension and product impact still require participant research. [Product inventory](PRODUCT_FEATURE_AUDIT.md) · [Journey audit](USER_FLOW_AUDIT.md)

## Existing assistant

An authenticated, consented request can return rule-based product help, a learning suggestion or a deterministic plan fallback. With inference enabled, the backend provides Qwen with summarized personal context, exposes selected read-only tools and can render backend-verified results separately. Natural-language entry yields editable drafts. Existing local Qwen is Ollama `qwen3:4b`. Hosted DashScope uses a workspace-selected model, with `qwen-plus` as the legacy default. The earlier local run exercised real inference and documented slow cases and wrong prose. This audit ran in fallback and fixtures. Hosted inference remains unverified.

The assistant has current financial tools and a narrow curated lesson lookup. It lacks a general query-to-passage knowledge index, embeddings, semantic retrieval and claim-level citations. Its present weaknesses are regex intent selection, broad initial context, missing freshness/coverage cues and fallback relevance. The backend should keep control of amounts and treat Qwen as an optional language layer. [AI pipeline and historical verification](CURRENT_AI_ARCHITECTURE.md)

## Smallest useful retrieval release

Use three sources in one existing Node service. Query consented personal financial facts and obligations from SQLite under session ownership. Run exact calculations through existing deterministic tools. Search a separate versioned public corpus of reviewed, source-linked passages about budgeting and emergency savings. The first index should run in-process using TS keyword ranking and bilingual topic aliases because the repository's local Node 22.15 SQLite build lacks FTS5. Add explicit missing-data states and resolve source IDs to links server-side. Keep ordinary finances available during provider outages.

Start with OJK Book 9 planning and emergency concepts and BI Budgeting educational concepts, subject to rights review. Money and Transactions are useful subsequent topics. OECD informs the learning objectives and World Bank Findex the research context. The OJK household PDF, BI digital services and risk PDFs, current LPS material and the exact original deposit distribution remain pending. Verified availability or metadata does not grant corpus reuse. [Source registry](FINANCIAL_KNOWLEDGE_SOURCES.md)

Use existing local Qwen as the development generation baseline, retaining deterministic fallback. If keyword results miss bilingual intent, bench-test Qwen3-Embedding-0.6B against BGE-M3 and try hybrid ranking on identical queries. Keep embeddings public and optional. Avoid a vector database, migration, new agent framework and open-ended document ingestion until a measured need emerges. [Architecture](RAG_ARCHITECTURE_PROPOSAL.md)

| Priority | Implement                                                                            | Gate                                                                                          |
| -------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| P0       | Clarify balances/shortfalls and verify ledger, permissions and guided review         | Exact values, preserved reserves/revisions and successful manual flows                        |
| P0/P1    | Route personal facts and one purchase simulation through bounded authenticated tools | Exact inputs/results, prompt minimization, unchanged account and useful provider-down answers |
| P1       | Approve a small bilingual corpus and source-ID mapping, then ship cited education    | Valid per-request source IDs, vetted rights and passage support, no outdated advice           |
| P2       | Compare multilingual semantic retrieval against the keyword baseline                 | Demonstrable retrieval and comprehension gains at acceptable runtime cost                     |

Major risks are misleading advice on incomplete records, unauthorized data sharing, scope or revision errors, weak/modality-specific source rights, slow inference and overcomplicated navigation. Before release, assign editorial and privacy owners, agree on source rights and provider budget/retention, and measure performance, citation support and participant comprehension. [Evaluation plan](RAG_EVALUATION_PLAN.md) · [Phased roadmap](RAG_IMPLEMENTATION_ROADMAP.md)

## Audit evidence

Audited checkout `547140e` on 2026-12-08 using Node 22.15.0. Read the handover, product specification, architecture, accounting and prior research/implementation reports, then traced React routes/components, Express endpoints, SQLite schema and migrations, provider adapters, tools, bilingual content, tests, PWA and deployment configuration. `npm run typecheck`, `npm test` (64 passed), `npm run build`, `npm run dev` and a local `npm start` succeeded. Current browser smoke passed at 1440 px in English and 390 px in Indonesian using installed Chrome. Targeted production-shaped probes verified both public locales, bills, quiz completion and the public offline shell. Two older browser scripts stopped on stale selectors. No paid or fresh model inference was run. Only the eight audit documents were added. The existing lockfile change was preserved.
