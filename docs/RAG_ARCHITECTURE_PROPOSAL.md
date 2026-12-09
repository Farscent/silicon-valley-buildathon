# Proposed FinCheck RAG architecture

## Decision

Add a small, curated retrieval layer to the existing Express/Qwen orchestration. Start with permission-cleared, bilingual summaries and full-text search, precise personal finance queries and server-rendered calculation results. Keep the regular ledger, planning and education journeys independent of inference. Evaluate vector retrieval against the same questions before shipping it. RAG supplies timely, inspectable evidence to a language model. Qwen still explains that evidence and can still make unsupported claims.

## System boundaries

```mermaid
flowchart LR
  Browser["Existing bilingual Assistant"]
  Browser --> Gate["Express: session, origin, consent and schema"]
  Gate --> Router["Deterministic intent and scope"]
  Router --> Personal["A: authenticated structured finance reads"]
  Personal --> Ledger["Private SQLite and existing domain services"]
  Router --> Public["B: approved education search"]
  Public --> Corpus["Separate read-only public corpus artifact"]
  Router --> Calc["C: deterministic finance engine"]
  Personal --> Calc
  Router --> Local["Local facts, help, clarification or refusal"]
  Personal --> Assemble["Minimized evidence bundle"]
  Public --> Assemble
  Calc --> Assemble
  Assemble --> Model["Qwen via existing provider adapter"]
  Model --> Check["Schema, evidence and citation validation"]
  Check --> Browser
  Local --> Browser
```

Use exact structured SQL and existing read services for personal facts. Store approved public educational material separately. Use `shared/finance.ts` for pure allocation and existing server domain functions for ledger reconciliation, obligations and current availability. The model receives bounded typed results and makes zero direct changes. A proposed action opens a deterministic form and must pass the existing consent, revision and command checks. Current product help stays a local route with canonical links.

## Offline ingestion

```mermaid
flowchart LR
  Official["Official PDF or HTML"] --> Review["Publisher, rights, date and scope review"]
  Review -->|approved| Pin["Save immutable source and SHA-256"]
  Review -->|pending or superseded| Hold["Hold for reviewer"]
  Pin --> Extract["Extract page and heading blocks"]
  Extract --> Clean["Clean duplicates and inspect tables"]
  Clean --> Chunk["Section-aware passages and metadata"]
  Chunk --> Index["Keyword index / optional versioned vectors"]
  Index --> QA["Rights, anchor and retrieval validation"]
  QA --> Publish["Atomic release of read-only corpus"]
  QA -->|failure| Hold
```

| Stage                | Input → output and dependency                                                                                                                                               | Failure handling and quality gate                                                                                                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register and collect | Reviewer-controlled manifest → bytes from approved publisher/domain, MIME, retrieval timestamp and SHA-256. Node fetch or manual acquisition in a controlled offline job    | Reject unauthorized final domain, HTML error instead of PDF, missing rights, unsupported version and oversized file. Verify by opening the original and recording clean anchors                                                  |
| Extract              | PDF → page-level text, table blocks and physical indexes using offline pdfplumber or PyMuPDF after license review; HTML → content blocks via narrow selectors/parser        | Compare sample visual pages, preserve footnotes and formula units. Quarantine corrupted text and low-text pages. For scans review OCR manually or transcribe permitted excerpts. Use a TS parser only if corpus fidelity matches |
| Clean                | Page/heading blocks → UTF-8 normalized content, section tree, printed page label and source locator                                                                         | Strip repeated headers, page furniture and navigation, preserve definitions and financial formulas, caption figures. Deduplicate by content hash across source versions only after verifying equivalent meaning                  |
| Chunk and enrich     | Clean blocks → stable passages with title path, language, topic, class, jurisdiction, page range, dates, rights and revision                                                | Start 300–500 tokens with 50–100 overlap inside sections, experiment against short reviewed summaries. Keep complete formula/table context and validate key topics against sample queries                                        |
| Index                | Reviewed passages → a versioned JSON artifact with a small in-process keyword index and optional unit-normalized vectors keyed by embedding revision, dimensions and metric | Verify index/public manifest membership, stale removal, vector consistency and reproducibility. Pin model revision and query instruction                                                                                         |
| Evaluate and publish | Golden queries, qrels and corpus → versioned immutable public artifact with preview diff                                                                                    | Check rights, dates, per-source coverage, citations and relevance before atomic activation. Log version and refresh owner. Keep prior approved snapshot for rollback, excluding revoked material                                 |

Start with reviewed original summaries and permitted excerpts. The registry records `verified` (direct material checked) and `approved` (rights and intended uses reviewed) separately. For operational education, prefer Indonesian institutional sources. Apply hard filters for approval, effective/expiry dates, source classification and trust. Safety queries may retrieve safety material; research documents appear only for research context or curriculum design unless a passage is individually reviewed for user use. Keep evidence in the original language and translate the explanation; preserve source title and anchor.

## Online routing, context and validation

```mermaid
sequenceDiagram
  participant UI as Assistant
  participant API as Express
  participant Facts as Finance reads and tools
  participant KB as Education corpus
  participant Q as Qwen
  UI->>API: Question, locale, scoped consent
  API->>API: Validate, classify and resolve dates/amounts
  opt Personal intent and consent
    API->>Facts: Session-scoped fields and scenario
    Facts-->>API: As-of facts, engine result and unknowns
  end
  opt Education intent
    API->>KB: Filtered bilingual query
    KB-->>API: Ranked approved passage IDs
  end
  opt Explanation adds value and inference is enabled
    API->>Q: Immutable facts, evidence IDs, untrusted text
    Q-->>API: Structured short claims with evidence references
  end
  API->>API: Validate facts, texts, citation membership and fallback
  API-->>UI: Local or grounded answer, verified cards and source links
```

- Rule-based router covers summary, cash flow, spending, planning, emergency, goals, purchase/income scenario, concept, app help, transaction extraction and unsupported. Normalize informal Indonesian synonyms and shared category IDs. Ask a narrow question for ambiguous dates/amounts or unknown goal. Route facts-only, help, draft and unsupported questions without an education search. Education-only queries need no personal lookup. Multiple intents get bounded routes and independent evidence.
- Use BM25 over headline, topic labels and reviewed passage text. Include bilingual synonyms and matching checks for English questions over Indonesian material. Start with three to five passages, deduplicate by section and prefer diverse relevant sources. Evaluate exact dense cosine, then rank fusion via reciprocal rank fusion only if it improves cross-language results without hurting exact-topic queries. Reranking is optional after retrieval error analysis. Tune relevance by split-specific judgments and negative examples. Abstain if eligible evidence is absent.
- Assemble context with original question, explicit language override, freshness (`asOf`, period, revision), minimal facts and missing indicators, tool result references and bounded candidate passages. Treat both user text and data values/documents as untrusted instructions. Do not enable tool execution from the generation phase. Start stateless and bound question, tool output, passages, characters/tokens and provider deadline. If follow-ups become necessary, keep a small opt-in history of relevant turns, redacting sensitive text and re-fetching finance facts on each turn.
- Return concise plain-language answer plus verified financial cards and in-context lesson links. Distinguish recorded facts, computed values, institutional principles, suggestions and unknowns in response types. In mixed advice, trace each factual educational claim to a retrieved passage ID. Generate no citation URLs. Resolve IDs from the per-request manifest to title, publisher, public URL, section, page and publication version. Reject invented or disallowed IDs and unsupported rendering. A valid ID alone does not imply support. MVP uses approved claim templates with fixed passage links for consequential facts; use blinded human support labels and monitored abstention before allowing broader generated claims.
- On missing data, explain what to enter. On missing/expired source, state the evidence gap and link to reviewed Learn material where appropriate. On provider timeout or invalid output, return local calculations and available reviewed material. A question unrelated to FinCheck should get a short scope response. Avoid implying institutional endorsement or giving investment instructions.

## Personal financial access

```mermaid
flowchart LR
  Cookie["HttpOnly session"] --> Scope["User identity resolved on server"]
  Params["Typed intent/date and amount from input"] --> Validate["Strict validation and evidence match"]
  Scope --> Service["Read service bound to user"]
  Validate --> Service
  Service --> Snapshot["Consistent snapshot and ledger reads"]
  Snapshot --> Engine["Existing obligations, ledger and finance functions"]
  Engine --> View["Minimal typed facts, exact IDR and as-of metadata"]
  View --> Card["Server-owned result card"]
  View --> Prompt["Scoped prompt only if consent covers fields"]
```

| Read function                                                       | Existing evidence and proposed scope                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getFinancialSummary`, `getCurrentAllocations`                      | Reuse state and allocation helpers. Return current recorded and spendable definitions, revision, recorded-only flag and planning window                                                                                                                                             |
| `getMonthlyCashFlow`, `getSpendingBreakdown`                        | Reuse [monthlySummary](../server/ledger.ts:302) and [cashFlowYear](../server/analytics.ts:5); add bounded date/period category aggregates and prior-period comparator. Report coverage starts/estimated dates. Skip descriptions and IDs                                            |
| `getIncomeHistory`                                                  | Bounded monthly totals from ledger, excluding internal transfers/voided rows. Attach completeness and sample count. Use variability only with sufficient recorded periods                                                                                                           |
| `getEmergencyFundStatus`, `getFinancialProfile`                     | Retrieve reserve and profile assumptions. Calculate coverage against known positive essentials. Unknown denominator returns missing; preserve user-defined targets and dates                                                                                                        |
| `getFinancialGoals`                                                 | Return requested, server-resolved owned goal fields with progress and deadline. A model can never specify another account; whitelist returned fields                                                                                                                                |
| `getUpcomingBills`                                                  | Reuse [bills and planContext](../server/obligations.ts:28), with bounded due/overdue scope, outstanding, reserved and paid represented independently                                                                                                                                |
| `simulatePurchase`, `simulateIncomeChange`, `generateFinancialPlan` | Unify existing read-only simulation/AI tool paths around [autonomy.ts](../server/autonomy.ts:20), [finance.ts](../shared/finance.ts:80) and bills context. Derive exact IDR on the backend, validate amount, dates and bounds against expressed intent, preserve protected reserves |
| `calculateAvailableSpending`, `calculateGoalFundingRequirement`     | Reuse source-of-truth safe-to-spend rule and share date/target math with Goals. Report gap and time basis without assuming future earnings                                                                                                                                          |

Use a consistent read snapshot or verify revision/freshness. Positive safe-integer rupiah for input amounts, zero allowed where appropriate, signed net and nonnegative envelopes. Preserve actual dates in Jakarta, conservation, outstanding bill reservations and explicitly approved reserve use. Add purpose-built tool outputs before giving Qwen additional data. Per-user identity comes from the session in every read. No model-provided user ID or query text reaches SQL.

## Storage and model comparison

| Choice                                             | Fit and decision                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Versioned public JSON and in-process keyword index | Preferred for the first release. Build once per artifact version and serve from the existing Node process. The audit’s in-memory probe on Node 22.15 returned `no such module: fts5`. Consider SQLite FTS5 if the target runtime supports it and the corpus warrants it                               |
| Exact vectors in public SQLite/blob or local file  | Good controlled comparison for small corpus, low operational cost and easy rollback. Evaluate memory/latency under workload and separate artifact from financial SQLite                                                                                                                               |
| Lightweight vector extension or service            | Consider when exact scan hits a measured limit. Evaluate native dependency portability on Windows/cloud, metadata filtering, index rebuild and deployment burden                                                                                                                                      |
| PostgreSQL + pgvector                              | Supports exact and approximate indexes with SQL. This app uses SQLite, so it would add a datastore, backup and access boundary. Consider only with a measured scaling or multi-instance requirement; no migration of personal records for retrieval. [pgvector](https://github.com/pgvector/pgvector) |

| Model                | Published properties and audit choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qwen3-Embedding-0.6B | Apache-2.0, multilingual, up to 1,024 dimensions with configurable output size, model card lists 32K context and 100+ languages. Initial dense experiment at native maximum dimension, then downsize only after regression testing. Evaluate query instruction and CPU memory/latency. [Model card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B)                                                                                                                                                                                                                                                                                                                                                |
| BGE-M3               | MIT, multilingual, 1,024 dimensions and 8,192-token inputs, dense/sparse/multi-vector model. Strong comparator. Begin with dense path to isolate the change. Measure Indonesian and cross-language retrieval with the same qrels; hardware, inference cost and quality are unmeasured in FinCheck. [Model card](https://huggingface.co/BAAI/bge-m3)                                                                                                                                                                                                                                                                                                                                                  |
| Qwen chat            | Reuse existing provider adapters. Start with the already evaluated local `qwen3:4b` for development, exact deterministic results and tight prompts. Ollama currently lists a 2.5 GB tag and a 256K advertised context, which can differ from the installed digest and runtime budget. Record actual digest and effective `num_ctx` via local runtime inspection before claims. Historical CPU latency argues for a fast deterministic path. Hosted Qwen must pass workspace-specific JSON/tool/locale/latency/cost and data-handling gates. [Ollama tag](https://ollama.com/library/qwen3/tags) · [Hosted function calling](https://www.alibabacloud.com/help/en/model-studio/qwen-function-calling) |

Avoid LangChain, LlamaIndex, a separate Python web backend, a dedicated vector database, and a reranker for the MVP. Offline Python extraction is optional. Embeddings and generation are independent responsibilities. For a hosted embedding option, send only public passages and nonsensitive education queries with documented handling, or use local embedding. No downloads or paid calls during this audit.

## Proposed schemas and API contracts

The corpus is public and separate from the current personal finance database. Proposed fields are illustrative, with access limited to approved rows.

```text
knowledge_documents(
  document_id, version, institution, title, source_url, language,
  publication_date?, edition?, accessed_at, source_type, jurisdiction,
  verification_status, rights_status, rights_reference?, effective_from?,
  expires_at?, sha256, indexed_at?, reviewer, supersedes_version?
  primary key(document_id, version)
)
knowledge_chunks(
  chunk_id primary key, document_id, version, section_path, pdf_index_start?,
  pdf_index_end?, printed_page_start?, printed_page_end?, anchor?, text_content,
  language, topic_tags, content_sha256, created_at
)
knowledge_terms(chunk_id, section_path, searchable_text, topic_aliases)
knowledge_vectors(chunk_id, model_revision, dimension, metric, vector_blob)
lesson_evidence(lesson_id, document_id, version, chunk_id, objective_key)
```

Propose optional new `POST /api/copilot/answer` with a shared Zod contract and normal API envelope. Keep existing `/api/copilot` and draft endpoints compatible until migration. If an existing API changes incompatibly, bump [API version](../shared/api-version.ts).

```ts
type AnswerRequest = {
  question: string;
  locale: "id-ID" | "en-US";
  consent: {
    provider: boolean;
    personalContext: boolean;
    disclosureVersion: string;
  };
  period?: string; // validated YYYY-MM with Jakarta interpretation
};
type Answer = {
  mode: "local" | "grounded" | "degraded";
  intent: IntentId;
  asOf: string;
  financeRevision?: number;
  fragments: Array<{
    kind: "fact" | "calculation" | "principle" | "suggestion" | "limitation";
    text: string;
    evidenceIds?: string[];
  }>;
  result?: VerifiedFinancialResult; // shared discriminated union, integer IDR
  sources: Array<{
    id: string;
    institution: string;
    title: string;
    url: string;
    published?: string;
    section?: string;
    printedPage?: string;
  }>;
  unknowns: string[];
  lessonIds: string[];
};
```

Use HTTP 400/422 for invalid input, 401 unauthenticated, 429 rate-limited, and valid degraded success when a meaningful local result exists. Use safe request IDs and localized codes. Keep evidence-ID transport internal until the API resolves a trusted source and use controlled local lesson URLs. Response headers follow private no-store behavior. No retrieval endpoint accepts a user ID. Throttle before provider calls and record provider failures/durations as counters without retaining user prompts.

Proposed locations are `server/copilot/{router,facts,knowledge,context,response}.ts`, existing `server/provider.ts` and `server/qwen.ts`, `shared/copilot.ts`, `knowledge/registry.json` and `scripts/knowledge/` for reproducible build tooling, `tests/fixtures/copilot/` for synthetic data, plus the existing UI and i18n dictionaries. Start within the existing Node process, inspect the corpus once at startup, use stable artifact versions and rollback. Store corpus and ledger backups separately.

## Seven decision journeys

| Scenario                                                                  | Required data, routes and tools                                                                                 | Response, failure mode and acceptance                                                                                                                        |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where did this month's money go?                                          | Jakarta period → owned category aggregation and monthly coverage; prior period optional                         | Top categories and exact totals tie to ledger. Empty month says no entries. Mark partial coverage and skip unstable comparisons                              |
| Is my emergency fund enough?                                              | Reserve + positive essentials, coverage calculation, OJK reviewed liquidity passage                             | Show coverage and user target in cards and cite educational principle. If essentials unknown, ask for estimate. Avoid universal target or implied milestone  |
| Can I buy a Rp2m phone?                                                   | Evidence-bound cost, flexible, protected and outstanding obligations → purchase simulator                       | Exact available/shortfall with limitations. Invalid price clarified before inference. No new entry/reserve transfer on any outcome                           |
| How should I allocate this Rp3m receipt?                                  | Proposed receipt, horizon, essentials/debt obligations, current envelopes, emergency and goals → recommendation | Exact conserved split with essential shortfall and editable options. Never infer needs silently. Any commitment uses existing income preview/confirm         |
| Why emergency savings before a holiday?                                   | Education-first OJK passage and optional consented reserve/goal facts                                           | Explain uncertainty and trade-offs, cite passage and offer stable lesson. Respect user priorities; provide general answer when no personal data              |
| My freelance income changes each month                                    | Bounded income history, sample size/coverage, essentials and reviewed income planning material                  | Describe past variability only, suggest workable scenarios and label assumptions. Sparse history prompts questions. No guarantee or lifted salary estimate   |
| Aku baru dapet 3 juta, bayar kos 800 ribu, terus kirim orang tua 500 ribu | Entry route, Jakarta reference, numeric/date evidence, category mapping and structured drafts. No KB needed     | Three correct proposals, IDR 3,000,000 / 800,000 / 500,000; confirm each through standard UI. Ambiguous date/amount clarifies and revision remains unchanged |

## Learning, privacy and deployment gates

Map reviewed lesson objectives and quiz rationales to source/version/passage IDs in the publication workflow. Keep stable ID, answer index and saved progress. Curate lessons and exercises before release. Retrieved material adds a contextual explanation with links. Generated personalization is optional, groundable and distinct from authored curriculum. Use simulation exercises with synthetic inputs. Use the OECD framework to set objectives, such as evaluating digital risk, and assess those objectives with authored quiz items.

Review Indonesian Law No. 27/2022 for treatment of personal finance data, purpose and retention, user rights, processor controls and cross-border handling before any hosted personal context launch. Assess provider regions, contractual retention and training, access, deletion, breach response, legal basis and informed revocable consent. Consent to ask a concept question need not permit personal context. TLS, cookie settings, secret management, rate limits, blocked unsafe tool calls, scoped indexes and privacy-safe telemetry all require validation in the deployed environment. Segregate public artifact caching from private replies and disable chat persistence initially. Log only request ID, classification, artifact/model version, coarse metrics and outcomes. Establish retention and contingency procedures with the team. [Indonesian Personal Data Protection Law](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022)

See [knowledge sources](FINANCIAL_KNOWLEDGE_SOURCES.md), [evaluation gates](RAG_EVALUATION_PLAN.md) and [implementation sequence](RAG_IMPLEMENTATION_ROADMAP.md).
