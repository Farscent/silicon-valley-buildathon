# FinCheck — Adaptive Financial Copilot

A local full-stack PWA for deciding what to do when income arrives. **FinCheck means Financial Check.** Cover essentials first, build resilience second, then fund the goals that matter.

“Kelola keuanganmu. Siapkan masa depanmu.” / “Check your finances. Build your future.”

Complete Indonesian (`id-ID`, default) and English (`en-US`) interfaces, IDR accounting in both languages, essential-needs-first allocation, emergency reserves, goals, financial education, editable simulations, and optional Qwen explanations and natural-language drafts.

The ID | EN switch is available at account entry, onboarding, the app header, and Settings. Switching keeps the current page and unsaved form inputs. Only the non-sensitive preference is stored in local storage; authenticated preferences are also stored per account. Financial records and lesson progress never change with language.

See [the FinCheck implementation report](docs/FINCHECK_IMPLEMENTATION.md) for the reproduced JSON error, startup repair, changed files, and verification evidence, and [internationalization maintenance](docs/INTERNATIONALIZATION.md) for translation rules.

## Run locally

Requires Node **22.15+** and npm. SQLite is provided by `node:sqlite`; Node 22 may print its experimental-feature warning.

```powershell
npm install
npm run dev
```

Open **http://127.0.0.1:5173**. The launcher keeps both services attached to the terminal and prints their URLs. The Vite proxy uses the same `PORT` value as the API (default 3001); `FRONTEND_PORT` defaults to 5173. Ports are validated and Vite no longer silently chooses a different port. If either port is occupied, stop the conflicting process or choose unused values in `.env`. Missing Qwen credentials explicitly select the supported local explanation mode. Frontend edits reload through Vite; restart `npm run dev` after backend/configuration changes.

**This workspace already has an ignored local `.env` selecting frontend 5180 and API 3001 because 5173 is occupied. Open http://127.0.0.1:5180 after `npm run dev`.** The committed example retains conventional defaults for fresh installations.

No sample users or financial transactions are created automatically. Create your account, or use the editable, explicitly labeled demo simulation on the sign-up page. Demo calculations do not save into user history.

For a production-build local demo with install/offline support:

```powershell
npm run build
npm start
```

Open **http://127.0.0.1:3001**. The server serves the production frontend and API together. The service worker is enabled in production builds only. Use the same hostname consistently: `localhost` and `127.0.0.1` have separate cookies and service workers. Vite's runner config loader avoids restricted Windows parent-directory access during config bundling.

## Configure Qwen

```powershell
Copy-Item .env.example .env
```

Set `QWEN_API_KEY` in `.env` using your DashScope key, then restart the API. The default is the international endpoint and `qwen-plus`. Set `QWEN_BASE_URL` to the official endpoint matching your key's region; supported hosts are `dashscope-intl.aliyuncs.com`, `dashscope.aliyuncs.com`, and `dashscope-us.aliyuncs.com`, with `/compatible-mode/v1`. HTTPS is required. Provider access, model availability, billing, and regional configuration belong to your account.

Without a key, the copilot clearly offers a **rules-based explanation of the last plan**, not a conversational AI response. Provider errors/timeouts return the same labeled fallback. The integration is verified with a mocked provider; a real Qwen response has **not** been verified because no credential was supplied.

Before each conversation, the user must agree to send their question and a minimized aggregate snapshot. The app omits email, display name, goal names, transaction notes, and income-source descriptions, including in simulation tool results sent back to Qwen. The selected locale controls replies; explicit requests for another response language are allowed. Qwen can request only a read-only `simulate_income` calculation, validated and executed by the shared engine. It has no mutation tools.

Income and Transactions also offer optional natural-language drafts. After separate consent, Qwen interprets Indonesian or English text into validated integer-IDR fields. Users review/edit the draft and explicitly confirm it through the normal income or expense APIs. Interpretation alone never saves a record. Without Qwen, manual forms remain available. Free text can contain personal information; avoid sensitive details. Provider retention is outside this app's control. Conversations live only in page memory.

## Product flows

- Register/login → onboarding with income regularity, monthly essentials, planning horizon, initial emergency reserve, and target months.
- Record income → review deterministic allocation and any shortfall → confirm once into persistent envelopes.
- Add and edit goals with targets, priorities, and deadlines; existing goal savings are preserved, and a target cannot be reduced below them. Compare needed monthly savings with the latest allocation pace; one event is not a reliable forecast.
- Record essential/discretionary spending, emergency withdrawals, and goal usage. These reduce tracked reserves.
- Read short lessons and pass comprehension checks; progress persists.
- Update planning assumptions and export all history as JSON.
- Run editable what-if scenarios without changing balances, goals, or financial revisions. Authenticated simulations use the deterministic backend; the public demo uses the same pure engine with illustrative inputs.
- Install as a PWA in supporting browsers. Offline, an already open page retains its in-memory display and disables writes. A full offline reload shows the public account-entry shell; private financial data is not cached.

## Financial policy

All amounts are nonnegative safe integer rupiah, capped at Rp1 trillion per input/envelope. No bank balance is inferred.

1. Estimate essential needs as `ceil(monthly essentials × days / 30)`, minus the current essential envelope, floored at zero. Fund this first. Insufficient income generates an explicit shortfall and consumes no savings allocations.
2. Fund emergency reserves up to their target. A first month's essentials is the starter buffer. Allocate the larger of the unfunded starter buffer (limited by surplus) or 40% of surplus, capped by surplus and the full emergency gap.
3. Allocate up to 70% of the remaining surplus to unfinished goals, sorted by priority, then deadline, then ID. Cap each at its remaining target.
4. The remainder is discretionary. With no unfinished goals, unused goal budget also becomes discretionary.

The sum of essential, emergency, goal, and discretionary allocations equals the income amount exactly. Existing envelope balances are respected. Financial calculations happen on the server again inside the confirmation transaction. The preview's revision prevents silently applying a plan after state changes. The command UUID prevents repeated confirmations from crediting income twice.

The 40%/70% policy and 30-day estimate are initial product assumptions requiring user validation, **not universal financial advice**. Actual bill due dates may require a longer selected horizon. Income regularity changes the recorded context, but does not invent a prediction of future earnings. Existing essential/flexible balances must be entered through income events; only emergency savings have an onboarding opening balance. Goal opening balances and bank synchronization are not implemented.

## Architecture and persistence

```text
src/                 React UI, typed API client, styles
shared/finance.ts    Pure deterministic allocation engine
shared/lessons.ts    Educational modules and quiz keys
server/app.ts       Express API, validation, authentication, Qwen adapter
server/db.ts        SQLite schema and connection
server/index.ts     Configuration and production asset serving
public/             Manifest, icons, public-only service worker
tests/              Financial and API integration tests
scripts/            Browser verification workflow
docs/               Product, research, architecture, demo and QA notes
```

Default data file: `data/ruang.sqlite` (ignored by Git). Override `DATABASE_PATH` for a separate environment. Back up the SQLite database using a consistent SQLite backup or stop the server before copying it; WAL files can contain recent writes. Do not commit the database or `.env`.

The legacy filename and `ruang_session` cookie are deliberately retained to preserve existing users and sessions. Rebranding does not rename tables or replace records. The only schema addition is an idempotent `preferences(user_id,locale)` table; older accounts default to Indonesian until changed. There is no Supabase connection in this repository.

JSON API responses use a uniform envelope. The centralized client unwraps successes and checks HTTP status, content type, empty bodies, malformed JSON, timeouts, and network failures. Errors contain stable localized codes; development logs include request IDs without secrets or response bodies. `/api/health` is a public readiness endpoint.

Users have scrypt password hashes with unique salts. Sessions are random tokens, hashed in SQLite, expire after seven days, and use HttpOnly/SameSite=Strict cookies. Auth and copilot calls are rate limited. Writes require JSON and reject cross-origin requests. Zod validates inputs. Every API query is scoped to the authenticated user. SQLite transactions cover state and event history together. No secrets are returned to the browser. AI responses render as text.

## Checks

```powershell
npm test
npm run typecheck
npm run build
```

See [docs/QA.md](docs/QA.md) for exact verification evidence and browser reproduction instructions. Tests use temporary databases; the browser workflow must run against a separate QA database.

## Deployment boundary

This implementation is configured for a **local hackathon demonstration**, bound to loopback. Public deployment requires a persistent Node host with a durable filesystem, TLS, `COOKIE_SECURE=true`, a correctly configured same-origin reverse proxy, backups, and operational controls. It is not compatible with ephemeral/static-only hosting as-is. Email verification, password recovery, MFA, account deletion UI, bank APIs, and audited production operations are outside this version. Do not use real sensitive household records for a public demo.

Research figures are attributed supplied context, not independently verified statistics or claims of product impact. See [docs/RESEARCH_CONTEXT.md](docs/RESEARCH_CONTEXT.md). Financial literacy does not remove income constraints.
