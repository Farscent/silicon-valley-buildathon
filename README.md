# FinCheck - Financial Check

**Check your finances. Build your future.**

**Kelola keuanganmu. Siapkan masa depanmu.**

FinCheck is a bilingual adaptive financial copilot for Indonesia. Every income event becomes a reviewed plan: cover essentials first, build emergency resilience, then fund goals and flexible spending. It supports irregular income and makes funding shortfalls explicit.

Built with **React 19, Vite 6, TypeScript, Express 5 and SQLite**, with optional server-side Qwen inference. This repository contains both the frontend and backend. Financial records are user-entered planning records, not verified bank balances.

## Handover and feature count

Start with the [engineering handover](docs/HANDOVER.md) for architecture, accounting logic, configuration, verification and remaining work.

There are **30 major capability groups across five product pillars**; see the numbered [feature inventory](docs/FEATURE_INVENTORY.md) for the counting rule, implementation references and conditional features. This is a documentation count, not 30 independently deployed services. Education contains **10 bilingual lessons, four paths, 30 quiz questions and five calculator types**. These are included in the capability count, not added to it.

The five pillars are adaptive planning, financial resilience, goal-based saving, contextual education and Qwen-powered assistance. Transactions, authentication and operations support those pillars.

## Run locally

Requires **Node.js 22.15+** and npm.

```powershell
git clone https://github.com/Farscent/silicon-valley-buildathon.git
cd silicon-valley-buildathon
npm install
# Fresh checkout only; preserve an existing .env:
Copy-Item .env.example .env
npm run dev
```

Default frontend: **http://127.0.0.1:5173**. Default API: **http://127.0.0.1:3001**. The launcher prints the actual URLs, starts both services and rejects occupied ports. Set distinct free `FRONTEND_PORT` and `PORT` values if needed. Vite proxies `/api` to the configured backend. Server/shared source edits trigger supervised backend reloads; environment changes require restarting the launcher.

Create your own account and complete onboarding. New accounts start empty. The public illustrative demo is unsaved. No seeded production password is provided.

For a built application served by one process:

```powershell
npm run build
npm start
```

Open the printed API/application URL (default port 3001). `npm start` requires a built `dist`; deploying only the static frontend does not provide authentication or persistence.

## How the logic works

1. Profile inputs define essential needs, income pattern, emergency target and planning horizon.
2. A deterministic backend computes outstanding essentials using existing funds, bill due dates, reservations and paid expenses. Expected income is only an estimate.
3. Received income is allocated to essentials, emergency reserves, goals and flexible spending, in that order. The first month's emergency buffer takes priority over goals. Shortfalls are shown without automatically withdrawing reserves.
4. The user previews and confirms. An atomic, revision-checked, idempotent operation records the receipt and allocations once.
5. One continuous ledger supports monthly reports. Switching months never resets funds or goals. Internal allocations do not count as external income or expenses.
6. Qwen interprets language, requests read-only tools and explains results. Trusted code calculates the numbers; users confirm financial changes.

See [accounting rules](docs/FINANCIAL_ACCOUNTING.md) and the worked example in the [handover](docs/HANDOVER.md).

## Qwen configuration

Fresh checkouts use `QWEN_PROVIDER=fallback`: manual entry and deterministic planning work without an API key. Fallback responses are labeled.

For local Qwen, install Ollama separately, then deliberately download/run a model:

```powershell
ollama run qwen3:4b
# Optional larger model: ollama run qwen3:8b
```

Set server-only `.env` values and restart FinCheck:

```dotenv
QWEN_PROVIDER=ollama
QWEN_BASE_URL=http://127.0.0.1:11434/v1
QWEN_MODEL=qwen3:4b
QWEN_API_KEY=ollama
```

The adapter derives Ollama's native structured `/api/chat` endpoint. The local key is a placeholder; no hosted subscription is required. Keep Ollama on loopback. A cloud backend cannot reach your laptop through its own localhost.

Hosted Alibaba Cloud Model Studio uses `QWEN_PROVIDER=dashscope`, your exact workspace-compatible `QWEN_BASE_URL`, permitted `QWEN_MODEL` and real `QWEN_API_KEY`. Legacy `DASHSCOPE_API_KEY` is supported. Never put credentials in `VITE_` variables. Hosted inference still requires real credentials and live validation.

Local `qwen3:4b` inference was exercised; this does not guarantee every AI explanation is correct. Numerical AI prose is conservatively withheld in favor of verified tool results or labeled deterministic explanations. See [measured evaluation](docs/QWEN_EVALUATION.md).

## Language and app installation

Indonesian is the default. **ID | EN** switches the interface without changing records, IDR currency, lesson IDs or learning progress. The device stores only the non-sensitive locale; signed-in preferences also persist on the account.

**Install app** adds a PWA shortcut/window to your device. It uses the same account and database as the website. Public assets can load offline; private API responses are never service-worker cached. Financial writes and live AI require connectivity. Offline financial synchronization and push notifications are not implemented.

## Account recovery

Email verification/recovery requires a verified Resend sender, `MAIL_API_KEY`, `MAIL_FROM` and `PUBLIC_ORIGIN`. Without configuration the interface explains that email recovery is unavailable.

The filesystem owner of a local installation can generate a private single-use, 30-minute reset link:

```powershell
npm run account:recover -- your-email@example.com
```

Open the terminal's printed link and choose a new password. This does not reveal the previous password or send email. Reset revokes old sessions and preserves financial records. This maintenance command is disabled in production. Never share or commit reset links.

If the app reports an incompatible server or missing recovery endpoint, stop old FinCheck processes and restart `npm run dev`. API contract version 2 distinguishes stale servers from ordinary authentication failures. See [runtime diagnosis](docs/RUNTIME_RECOVERY_FIX.md).

## Verification

```powershell
npm run typecheck
npm test
npm run build
```

Recorded verification on 2026-12-01: **52 tests passed**, typecheck and production build passed. Development and built servers, bilingual browser flows and responsive layouts were exercised. This is a dated verification record; rerun checks after changes. Normal tests use disposable databases and mocked provider/mail transports, without paid calls.

Optional bounded synthetic live AI evaluation (makes actual inference requests):

```powershell
$env:FINCHECK_LIVE_AI='1'
npm run test:ai:live
```

Maximum 32 requests, 500 output tokens per request and 120,000 cumulative input characters per run. Previously measured local results: 20 technical scenario gates passed with 22 inference calls; qualitative/numerical limitations remain documented. Browser setup and scripts are described in [QA](docs/QA.md).

## Deployment and remaining work

Use a single Node service with HTTPS and a **persistent SQLite volume**. The provided Docker definition has not been built/deployed in this environment. Hosted Qwen credentials, actual email delivery, production hosting, scheduled off-host backups and operational monitoring still require configuration and verification. SQLite on an ephemeral filesystem is not production persistence.

Three direct educational references were verified; two OJK candidate documents remain explicitly pending. No institutional endorsement or product-impact claim is implied. See [education sources](docs/FINANCIAL_EDUCATION_SOURCES.md).

## Documentation

- [Engineering handover](docs/HANDOVER.md) and [30-feature inventory](docs/FEATURE_INVENTORY.md)
- [Architecture](docs/ARCHITECTURE.md), [financial accounting](docs/FINANCIAL_ACCOUNTING.md), [internationalization](docs/INTERNATIONALIZATION.md)
- [Product specification](docs/PRODUCT_SPEC.md), [research context](docs/RESEARCH_CONTEXT.md)
- [V2 implementation plan](docs/V2_IMPLEMENTATION_PLAN.md), [implementation audit](docs/V2_IMPLEMENTATION_AUDIT.md), [runtime recovery repair](docs/RUNTIME_RECOVERY_FIX.md)
- [Education sources](docs/FINANCIAL_EDUCATION_SOURCES.md), [Qwen evaluation](docs/QWEN_EVALUATION.md), [QA](docs/QA.md)
- [Deployment, backups and operations](docs/DEPLOYMENT.md)
- [Contributor architecture and safety rules](AGENTS.md)

Keep `.env`, databases, backups, generated QA output and recovery links out of Git. Compatibility names `data/ruang.sqlite` and `ruang_session` are intentional; renaming them casually can disconnect existing users from their data.
