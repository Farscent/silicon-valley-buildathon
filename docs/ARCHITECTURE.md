# FinCheck V1 architecture

FinCheck is a bilingual hybrid retrieval-based financial intelligence system combining authenticated financial data retrieval, deterministic calculations, curated financial knowledge, and localized response construction.

```mermaid
flowchart LR
    Browser["React PWA"] --> API["Same-origin Express · API v4"]
    API --> Secure["Session, consent and schema validation"]
    Secure --> Engine["Deterministic financial engine"]
    Engine --> Ledger["Private SQLite ledger"]
    Secure --> Demo["Isolated temporary demo SQLite"]
    Secure --> Ask["Typed Ask FinCheck queries"]
    Ask --> Engine
    Ask --> Index["Public SQLite vectors · bilingual TF-IDF and cosine fusion"]
    Index --> Answer["Localized text, exact amounts, and cited sources"]
    Engine --> Answer
```

API v4 retains the preexisting financial database and session cookie. Its legacy Assistant endpoint returns local plan/help responses. Legacy inference and draft endpoints return HTTP 410. Ask FinCheck holds only the validated spending or cash-flow parameters in server memory for 15 minutes. Every request rechecks consent and the authenticated session. Demo workspaces use separate in-memory databases with a two-hour expiry and no access to registered accounts.

The following architecture notes include historical context. Consult the [accounting rules](FINANCIAL_ACCOUNTING.md) and [security and privacy](SECURITY_AND_PRIVACY.md) for V1 release boundaries.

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
- Ask FinCheck and simulations are read-only. User-entered text stays within the server. Education sources contain public original FinCheck explanations.
- Database files contain unencrypted financial data. OS-level protection and encrypted storage/backups are a deployment responsibility. This is not a compliance-certified fintech platform.

## PWA privacy
Service worker installation fetches the public HTML, hashed JS/CSS, referenced local fonts, manifest, and icons. API requests bypass the service worker. Navigation is network-first with the public shell as fallback. Private financial records stay on the server and in the currently open page's memory. A full offline reload cannot reconstruct private records. Reconnection refreshes server state. Cache version must be changed when the precache policy changes.

## Known model limits
The current essential envelope is a rolling reserve, not a calendar ledger. Needs are pro-rated on 30 days; it does not model exact due dates or earmark obligations individually. Goal feasibility is a clearly qualified comparison against the latest plan's normalized contribution pace. No earnings prediction, investment growth, or inflation assumption is fabricated. All amounts are manual records and must be reconciled by the user against actual accounts.

## JSON and startup repair

The former client parsed every response immediately with `response.json()`. A reproduced development configuration (`PORT=3101`) exposed a hardcoded Vite target of 3001: the backend was healthy on 3101, but the proxy returned an empty HTTP 500 from failed connections to 3001. This caused the reported end-of-JSON error. Backend routes themselves were not observed sending empty JSON successes.

Both services now share validated PORT/FRONTEND_PORT configuration; proxy connection failures produce JSON 502 responses. The client reads and validates the body once, handles 204 explicitly, rejects HTML/wrong content types and malformed contracts, and distinguishes network/timeout failures. API middleware consistently wraps all JSON success/error responses; the client unwraps successful data so existing financial consumers keep their shape.

The development supervisor keeps both children attached, verifies API readiness, and stops the pair with an explicit diagnostic if one exits. Production startup checks for the built frontend and handles invalid settings and occupied ports. Immediate unexplained termination could not be reproduced with valid settings and free ports; conflict/invalid configuration paths were reproduced and now produce meaningful nonzero exits. The server does not require Supabase; persistence remains SQLite. The default database path and authentication cookie are compatibility identifiers and remain unchanged.
