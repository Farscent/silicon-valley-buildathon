# FinCheck - Financial Check

**Track. Understand. Grow.**

**Catat. Pahami. Bertumbuh.**

FinCheck is a bilingual adaptive financial copilot for Indonesia. Every income event becomes a reviewed plan: cover essentials first, build emergency resilience, then fund goals and flexible spending. It supports irregular income and makes funding shortfalls explicit.

Built with **React 19, Vite, TypeScript, Tailwind CSS v4, Radix UI, Express and SQLite**. Shared shadcn-style components and theme tokens are in `src/components/ui` and `src/finance-ui.css`. Financial records are user-entered planning records, not verified bank balances.

## Handover and feature count

Start with [handover 2](docs/handover2.md) for what shipped in the UX overhaul, the Learn-first roadmap and current verification. The [original engineering handover](docs/HANDOVER.md) covers the baseline architecture, accounting logic and configuration.

There are **30 major capability groups across five product pillars**; see the numbered [feature inventory](docs/FEATURE_INVENTORY.md) for the counting rule, implementation references and conditional features. This is a documentation count, not 30 independently deployed services. Education contains **10 bilingual lessons, four paths, 30 quiz questions and five calculator types**. These are included in the capability count, not added to it.

The five pillars are adaptive planning, financial resilience, goal-based saving, contextual education and Ask FinCheck. Transactions, authentication and operations support those pillars.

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

Create an account, then use or skip the short setup. New accounts start empty unless you enter opening funds. Choose **Try demo** to open an isolated synthetic workspace without registration. It accepts changes for up to two hours and can be reset or exited. Starting a demo signs out any account in the current browser. Production closes new registration by default.

**Local student demo:** `npm run demo:student` uses `FINCHECK_DEMO_PASSWORD` from your environment to create **Test** (`test@gmail.com`) in the configured local SQLite database. The labeled example has 4,593 transactions, 73–78 per completed month from December 2021 through November 2026, with Rp3,000,000 monthly allowance. December 2026 is empty. The records include daily meals, Rp12,000–15,000 Gojek rides, weekly laundry, outings, internet bills, emergency savings, and a laptop goal. For an existing labeled demo, `npm run demo:student -- --refresh-demo` backs up the local database and replaces only that demo’s financial history in one transaction, retaining its sign-in credentials. No password or session token is bundled in the frontend.

Pages have their own URLs: `/login`, `/register`, `/dashboard`, `/transactions`, `/plan`, `/bills`, `/goals`, `/analytics`, `/learn`, `/assistant`, and `/settings`. Opening a private link before signing in takes you back to the requested page afterward. Analytics summarizes recorded income and expenses by transaction date; opening balances, internal allocations and voided records do not count as cash flow. See [DESIGN.md](DESIGN.md) for the four visual references and the full customer flow.

For a built application served by one process:

```powershell
npm run build
npm start
```

Open the printed API/application URL (default port 3001). `npm start` requires a built `dist`; deploying only the static frontend does not provide authentication or persistence.

## How the logic works

1. Profile inputs define essential needs, income pattern, emergency target and planning horizon.
2. A deterministic backend computes outstanding essentials using existing funds, bill due dates, reservations and paid expenses. Expected income is only an estimate.
3. FinCheck recommends funding essentials, emergency reserves, goals and flexible spending in that order. A user can accept the recommendation, customize amounts or leave the receipt unallocated. Shortfalls are shown without automatically withdrawing reserves.
4. **Add transaction** handles income and expenses. Income saves once with its approved split. Transactions shows a month at a time; each entry’s three-dot menu has Edit and Delete. If funds are short on a real expense, you can change the source or confirm an uncovered amount.
5. One continuous ledger supports monthly reports. Switching months never resets funds or goals. Internal allocations do not count as external income or expenses.
6. Ask FinCheck routes supported financial questions to the signed-in ledger or deterministic finance engine. Public educational answers use a versioned SQLite index of original bilingual explanations.

See [accounting rules](docs/FINANCIAL_ACCOUNTING.md) and the worked example in the [handover](docs/HANDOVER.md).

- **Financial Plan → Adjust allocation:** change precise amounts and review the impact before saving. Set aside money for unpaid bills or cover earlier uncovered spending. Allocating money does not move it.
- **Financial Goals:** add, edit, contribute, release, complete, archive or delete. Deleting releases goal savings into unallocated funds; archiving keeps them reserved.
- **Help:** replay setup, restart the feature tour or see instructions. Education and Ask FinCheck are available under More on mobile. Home also links to the Assistant.

## Server configuration

Use Node 22.15 or newer. Set the server-only variables in [.env.example](.env.example) as needed. Use DATABASE_PATH for the private SQLite file and FINCHECK_KNOWLEDGE_DIR for the independent public vector index. Both are created on startup. FinCheck requires no inference service, model, or AI credential.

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

If the app reports an incompatible server, stop old FinCheck processes, restart `npm run dev`, then refresh. API contract version 3 requires the matching frontend and backend. See [runtime diagnosis](docs/RUNTIME_RECOVERY_FIX.md).

## Verification

```powershell
npm run typecheck
npm test
npm run build
```

See the [UX implementation report](docs/UX_IMPLEMENTATION_REPORT.md) for current checks and instructions for `scripts/ux-browser-qa.mjs`. Normal tests use disposable databases and mocked mail transports. If a distro Node build reports `Missing internal module 'internal/deps/brace-expansion'`, rerun with an official Node release (e.g. `npm exec --yes --package=node@22 -- npm test`).

The V1 demo browser smoke test uses Chrome with a disposable server. See [V1 release verification](docs/V1_RELEASE_REPORT.md) and [retrieval evaluation](docs/RETRIEVAL_EVALUATION.md).

## Deployment and remaining work

Use a single Node service with HTTPS and a **persistent SQLite volume**. The provided Docker definition has not been built/deployed in this environment. Actual email delivery, production hosting, scheduled off-host backups and operational monitoring still require configuration and verification. SQLite on an ephemeral filesystem is not production persistence.

The public education corpus uses original bilingual passages with verified OJK, Bank Indonesia and LPS references. See [the source registry](docs/FINANCIAL_KNOWLEDGE_SOURCES.md).

## Documentation

- [Latest engineering handover](docs/handover2.md) with the Learn-first roadmap
- [Original engineering handover](docs/HANDOVER.md) and [30-feature inventory](docs/FEATURE_INVENTORY.md)
- [Architecture](docs/ARCHITECTURE.md), [financial accounting](docs/FINANCIAL_ACCOUNTING.md), [internationalization](docs/INTERNATIONALIZATION.md)
- [Product specification](docs/PRODUCT_SPEC.md), [research context](docs/RESEARCH_CONTEXT.md)
- [UX audit](docs/UX_AUDIT.md) and [UX implementation report](docs/UX_IMPLEMENTATION_REPORT.md)
- [V2 implementation plan](docs/V2_IMPLEMENTATION_PLAN.md), [implementation audit](docs/V2_IMPLEMENTATION_AUDIT.md), [runtime recovery repair](docs/RUNTIME_RECOVERY_FIX.md)
- [Education sources](docs/FINANCIAL_EDUCATION_SOURCES.md), [V1 release report](docs/V1_RELEASE_REPORT.md), [QA](docs/QA.md)
- [Deployment, backups and operations](docs/DEPLOYMENT.md)
- [Contributor architecture and safety rules](AGENTS.md)

Keep `.env`, databases, backups, generated QA output and recovery links out of Git. Compatibility names `data/ruang.sqlite` and `ruang_session` are intentional; renaming them casually can disconnect existing users from their data.
