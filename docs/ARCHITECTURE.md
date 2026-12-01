# Current V2 architecture

React/Vite + Express/TypeScript + Node SQLite remain the stack. Authoritative financial rules are shared pure functions plus server ledger/obligation services, not AI output. See [financial accounting](FINANCIAL_ACCOUNTING.md) for the current rules and migration details.

New tables: `transactions`, `ledger_origins`, `transaction_revisions`, `command_fingerprints`, `bills`, `bill_reservations`, `planning_preferences`, `planning_windows`, `learning_results`, `account_security`, `account_tokens`. Existing tables and identifiers remain. Every private route scopes to the authenticated session. Financial commands are atomic; V2 quiz completion updates use their own transaction without incrementing financial revisions. Preferences never change balances.

Modules: `server/ledger.ts`, `obligations.ts`, `v2.ts`, `education.ts`, `provider.ts`, `qwen.ts`, `ai-tools.ts`, `account-recovery.ts`, `backups.ts`. Modular React V2 screens extend the original app. One centralized API client handles JSON envelopes, response validation, timeouts and network errors. Uniform error codes are bilingual.

Qwen provider settings are server-only. Hosted uses OpenAI-compatible completion APIs; local uses documented Ollama native chat/structured formats. Selected read-only tool schemas minimize model context; authoritative tools validate arguments and close over authenticated identity. No mutation tool exists. Local JSON tool selection and hosted function calls normalize to the same allowlisted orchestration contract. A provider can fail or misinterpret; manual/deterministic functions remain available. See QWEN_EVALUATION.md for actual verification limits.

Deployment is one process with a durable SQLite volume and HTTPS proxy; Docker definition is supplied, public deployment is not operational. Old architecture notes below describe the pre-V2 baseline and are retained as history, not the current feature boundary.

---

# Architecture and invariants

## Request path
Browser → same-origin Express `/api` → cookie session lookup → Zod validation → per-user SQLite state. The React frontend uses a shared pure financial module only for the labeled example; real previews and confirmations use server calculations.

## Tables
| Table | Ownership and purpose |
|---|---|
| users | UUID, unique normalized email, scrypt salt/hash, display name, created timestamp |
| sessions | Hashed random token, user foreign key, expiry |
| accounts | One JSON financial state per user: profile, balances, goals, revision, lesson completion |
| events | UUID, user foreign key, kind, JSON payload, timestamp, command UUID; unique `(user_id, command_id)` |
| preferences | User foreign key and locale; separate from financial state and revisions |

Schema creation is idempotent. This initial version has no historical migration chain because no previous database schema existed. Profile display name is authoritative in account state after edits; login identity uses the users table's email.

## Transactions
All state mutation uses `BEGIN IMMEDIATE`. A repeat command returns the prior stored payload. A fresh command loads current state, applies validation and mutation, increments revision, updates state, inserts the event, and commits. Exceptions roll back the entire transaction. No provider calls occur while a database transaction is held.

Income confirmation requires the preview revision. Goal additions, lesson completions, and expenditures also increment revision, so any state change forces a new income preview. An idempotent repeat is checked before revision comparison, allowing safe income retries after a lost response. Command UUIDs represent operation identity; clients must not reuse a UUID for unrelated payloads.

## Threat boundaries
- No bank credentials, OTPs, or payment capability.
- SQL statements are parameterized; user IDs are obtained only from the session.
- Session tokens are random and hashed at rest; passwords use asynchronous scrypt. Secure cookie transport depends on deployment configuration.
- CSP restricts scripts, fonts, images, and connections to self. Helmet adds standard response hardening. API responses carry `Cache-Control: no-store`.
- JSON-only mutations, SameSite cookies, `Origin` checks, and Fetch Metadata reject cross-site writes. Local API clients can omit Origin; browser requests remain protected by the combination of JSON and cookie policies. There is no permissive CORS middleware.
- Authentication/call limits are in-memory and appropriate to a single local process. Multiple production instances require a shared rate-limit store, network/proxy configuration, and operational monitoring.
- Qwen has one allowlisted read-only simulation tool and no mutation permissions. Draft interpretation and simulations never create transactions. It gets only aggregate financial context plus consented free text; both initial context and tool results omit personal and goal names. Text is not executed as HTML. Advice may still be wrong; prompting does not guarantee correctness.
- Database files contain unencrypted financial data. OS-level protection and encrypted storage/backups are a deployment responsibility. This is not a compliance-certified fintech platform.

## PWA privacy
Service worker installation fetches the public HTML, hashed JS/CSS, referenced local fonts, manifest, and icons. API requests bypass the service worker. Navigation is network-first with the public shell as fallback. Private financial records stay on the server and in the currently open page's memory. A full offline reload cannot reconstruct private records. Reconnection refreshes server state. Cache version must be changed when the precache policy changes.

## Known model limits
The current essential envelope is a rolling reserve, not a calendar ledger. Needs are pro-rated on 30 days; it does not model exact due dates or earmark obligations individually. Goal feasibility is a clearly qualified comparison against the latest plan's normalized contribution pace. No earnings prediction, investment growth, or inflation assumption is fabricated. All amounts are manual records and must be reconciled by the user against actual accounts.

## JSON and startup repair

The former client parsed every response immediately with `response.json()`. A reproduced development configuration (`PORT=3101`) exposed a hardcoded Vite target of 3001: the backend was healthy on 3101, but the proxy returned an empty HTTP 500 from failed connections to 3001. This caused the reported end-of-JSON error. Backend routes themselves were not observed sending empty JSON successes.

Both services now share validated PORT/FRONTEND_PORT configuration; proxy connection failures produce JSON 502 responses. The client reads and validates the body once, handles 204 explicitly, rejects HTML/wrong content types and malformed contracts, and distinguishes network/timeout failures. API middleware consistently wraps all JSON success/error responses; the client unwraps successful data so existing financial consumers keep their shape.

The development supervisor keeps both children attached, verifies API readiness, and stops the pair with an explicit diagnostic if one exits. Production startup checks for the built frontend and handles invalid settings and occupied ports. Immediate unexplained termination could not be reproduced with valid settings and free ports; conflict/invalid configuration paths were reproduced and now produce meaningful nonzero exits. The server does not require Supabase; persistence remains SQLite. The default database path and authentication cookie are compatibility identifiers and remain unchanged.
