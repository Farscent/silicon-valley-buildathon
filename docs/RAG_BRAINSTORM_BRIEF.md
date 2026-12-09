# FinCheck RAG capability brief

This is the pre-release snapshot. V1 removed inference and expanded the live query experience. See the [current V1 architecture](ARCHITECTURE.md).

Workspace snapshot as of 2026-12-09. FinCheck is a bilingual Indonesian personal-finance app. Its current Assistant can answer public education questions from a curated index and answer supported personal questions from the signed-in account’s SQLite ledger. Both paths work without Qwen. A separate feature uses Qwen to turn descriptions into editable transaction drafts.

## How a question becomes an answer

```mermaid
flowchart TD
    UI["Assistant sends question, locale and per-question consent"] --> R["Bilingual intent rules"]
    R --> E["Education · keyword cues plus local query encoder"]
    E --> V["Versioned SQLite index · public passages and vectors"]
    V --> F["Evidence eligibility plus cosine and keyword rank fusion"]
    F --> Q["Optional local Qwen · reorder retrieved IDs"]
    F --> A["Localized passage text and source links"]
    Q --> A
    R --> P["Personal query · requires account-record consent"]
    P --> L["Signed-in SQLite ledger or deterministic finance calculator"]
    L --> M["Recorded facts, exact metrics, limitations and app links"]
    R --> H["App guide, manual entry link or unsupported response"]
```

- **Router and reply language.** `POST /api/copilot/answer` accepts one question per call. Rules match supported English and Indonesian wording in either app locale. The selected UI locale supplies the reply language unless the user explicitly requests English or Indonesian. The interface can display previous answers from the page session. The API receives only the current question, so follow-ups such as “what about the month before?” have no conversational context.
- **Public sources.** The index contains 22 original bilingual passages, comprising 20 OJK Book 9 financial-planning summaries, one OJK task-scam advisory and one Bank Indonesia inflation definition. These 44 localized records carry stable IDs, source metadata and internal Learn references. Book 9 links identify supporting pages. The index covers budgeting, cash flow, emergency funds, irregular income, savings habits and goals, debt affordability, investment concepts and scams, insurance and digital planning. Coverage comes from selected sections and the two short source additions. There is no full-book ingestion pipeline in the default app.
- **Encoder and vector storage.** `fincheck-bilingual-tfidf` runs in Node and uses TF-IDF over words and two-word phrases plus weighted, hand-reviewed bilingual concept features. The current vocabulary produces 2,540 dimensions. A separate SQLite file under `data/knowledge` stores the public text, metadata and normalized vectors as JSON. Its filename changes with the corpus or encoder digest. At runtime Node scores eligible vectors in memory with exact cosine similarity, collapses both language versions to one score per passage and fuses vector rank with weighted keyword rank. Exact keyword cues or reviewed concepts establish eligibility. Query vectors are ephemeral. If startup cannot open the vector index, keyword lookup is the fallback.
- **Answer construction.** Retrieval returns up to three passages. The education answer displays up to two original passages with evidence IDs and links. Personal answers use application-owned text and exact values from the ledger or calculator. They can attach public guidance for some intents. Unknown information, unsupported questions and incomplete periods have explicit responses.

## What users can ask today

| Example or task                               | Current behavior                                                                                                                                                                                             | Scope and limits                                                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| “Apa transaksi bulanan pertama saya?”         | Finds the first recorded income or expense within the current Jakarta month. It also supports latest, a named month and year, specific dates and description matches such as `Find my transaction "coffee"`. | Uses only the signed-in account’s active entries, after consent. General lists show up to five rows, with a history link. No open-ended merchant or category-by-date analytics. |
| “Where did most of my money go this month?”   | Shows recorded income, expenses, net cash flow and up to three leading categories for supported spending questions.                                                                                          | One month at a time, plus a previous-month comparison when both periods support it. Current or incomplete periods are flagged.                                                  |
| “Can I afford a car of 1 billion?”            | Parses Rp1,000,000,000, checks recorded spending room using the purchase calculator and shows the shortfall.                                                                                                 | Cash purchase only. Financing, insurance and running costs require their own checked inputs and calculations.                                                                   |
| “How to save money?” or “Gimana cara nabung?” | Returns practical saving steps linked to OJK guidance. Also handles supported questions on needs versus wants, emergency savings and similar topics.                                                         | Public education requires no account-record access. Personal savings estimates require a supported personal intent and sufficient recorded data.                                |
| Balances, emergency coverage, bills and goals | Reports recorded balance and spendable funds, emergency coverage, aggregate outstanding and unfunded bills, or progress for a recognized active goal.                                                        | Each intent has a defined output. Bill amounts are aggregates through the stated date. Goal answers can require the saved name.                                                 |
| Irregular income and income allocation        | Shows available complete monthly income observations or simulates a stated hypothetical receipt using the normal allocation engine.                                                                          | Insufficient history or ambiguous amounts cause an explicit limitation. Simulations never post money.                                                                           |
| Product help or next steps                    | Links to relevant app flows or offers a supported learning suggestion.                                                                                                                                       | Live inflation rates, current investment picks, and broad cross-topic or multi-step planning are outside the current capability.                                                |

## Where Qwen is still used

| Surface                                                                                                 | What Qwen does when enabled                                                                                                                                                                                                                                                                                                                                                            | What happens with `QWEN_PROVIDER=fallback`                                                                                                                     |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Education selection** in the current Assistant                                                        | With separate provider consent and **Ollama** configured, receives the locale, canonical topic and up to two public passages. The system prompt asks for one allowed evidence ID as JSON. The server validates the ID and can put that passage first. The original passages and links are rendered. The raw question, account identity and private ledger data stay on the app’s side. | The deterministic retrieval order is used. Education and citations remain available.                                                                           |
| **Natural-language transaction drafts** via `/api/entries/interpret` and `/api/entries/interpret-batch` | Accepts explicitly consented free text through a configured provider, then proposes draft transactions. Amount evidence and schemas constrain the draft. Users review and post through the existing transaction form.                                                                                                                                                                  | The draft feature shows unavailable and the endpoints return `AI_UNAVAILABLE`. Manual transactions, corrections and normal income allocation remain available. |
| **Compatibility Assistant** via `/api/copilot`                                                          | Supports older provider-backed financial explanations and allowlisted read-only tools. The current Assistant UI calls `/api/copilot/answer`.                                                                                                                                                                                                                                           | Legacy callers receive the compatibility endpoint’s deterministic fallback. Check actual consumers before retiring the route.                                  |

The project supports a config-only no-inference trial in PowerShell. Qwen remains present in the checkout during this trial.

```powershell
$env:QWEN_PROVIDER = 'fallback'
npm run dev
```

## Options to brainstorm

1. **Ship the Assistant with Qwen off by default.** Keep hybrid education search, typed ledger queries and deterministic finance calculations. This is the lowest-cost trial and preserves manual entry. Measure whether users miss natural-language drafts and whether removing education reordering affects source relevance.
2. **Remove Qwen from education only.** Drop the provider selector and related consent UI from the current Assistant. Keep a separate opt-in draft provider if users value it. This requires a smaller compatibility review than removing all provider code.
3. **Remove inference from the product.** Retain manual entry or add a deterministic draft parser for supported single-entry phrasing with explicit amount, date and category confirmation. Preserve the current session boundaries and mutation endpoints. Inventory the legacy route, draft endpoints, provider status, environment settings, documentation and compatibility tests before deleting them. Version any breaking API changes.

**I’d start with option 1** and treat transaction drafts as their own product decision. The biggest gaps in the current Assistant are intent routing, missing query parameters and limited source coverage. Qwen’s education selector can reorder the evidence already found. Broader ledger queries, sources and calculators each need their own implementation.

## Prompts to give a brainstorming AI

Use this document as the current-state specification. Assume the default release runs without Qwen. Keep exact rupiah calculations in deterministic code, keep private ledger queries session-scoped and preserve review before a transaction is posted.

1. Propose the three most valuable query families to add next. For each, give natural English and Indonesian examples, the needed parameters, an example clarification, the source of truth and an expected answer.
2. Design a single clarification step for requests such as “How much did I spend on food last month?” or “Can I finance a car for 1 billion?” Identify the facts the app can retrieve and the inputs the user must supply. Explain how the output shows assumptions and uncertainty.
3. Prioritize gaps in the education corpus for irregular-income and constrained households. Describe how to add a source, preserve a page reference and check whether every displayed claim is supported.
4. Compare manual entry, a deterministic draft parser and an optional model for batch drafts. Include privacy, failure cases, user effort and evaluation criteria.
5. Create a bilingual holdout set covering intent, named dates, amount ambiguity, paraphrases, empty records, unsupported questions and account isolation. Distinguish retrieval relevance from answer correctness and transaction-draft quality.

## Verification and source files

The current retrieval regression run contains **40 supported prompts and 12 out-of-scope prompts**. The SQLite vector-plus-keyword path achieved 100% Recall@3 on those 40 prompts versus 85% for keyword only. Both paths returned no passage for all 12 negatives. The fixtures were developed alongside the corpus and rules. This measures known-case retrieval, with separate endpoint and browser checks for consent, ledger lookups, cash purchase, links and public citations.

```powershell
node --import tsx scripts/evaluate-knowledge.ts --live-index
npm test
```

- [Intent, money and period parsing](../server/copilot/intent.ts)
- [Answer routing, supported calculators and prompt](../server/copilot/answer.ts)
- [Transaction lookup](../server/copilot/transaction-lookup.ts)
- [Public passage catalog](../server/copilot/knowledge.ts) and [OJK Book 9 summaries](../server/copilot/ojk-book9.ts)
- [Encoder](../server/copilot/local-encoder.ts), [rank fusion](../server/copilot/knowledge-search.ts) and [SQLite vector storage](../server/copilot/knowledge-vectors.ts)
- [Compatibility and entry routes](../server/app.ts) and [provider configuration](../server/provider.ts)
- [Grounded Assistant regression tests](../tests/grounded-copilot.test.ts) and [retrieval evaluator](../scripts/evaluate-knowledge.ts)

The older [AI architecture audit](CURRENT_AI_ARCHITECTURE.md) describes the compatibility Assistant before the current public vector index.
