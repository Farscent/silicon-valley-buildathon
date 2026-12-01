# Implementation plan

## FinCheck repair and bilingual release — 2026-12-01
The current revision follows [docs/FINCHECK_IMPLEMENTATION.md](docs/FINCHECK_IMPLEMENTATION.md). It repairs the reproduced proxy/empty-JSON failure, adds consistent API envelopes and startup diagnostics, rebrands/localizes the app, preserves SQLite data and sessions, and adds bounded simulation/draft/goal-edit workflows absent from the baseline. TypeScript, 31 tests, production build, formatting, and both-language browser workflows passed. Current evidence is in [docs/QA.md](docs/QA.md). The original implementation record below is historical.

## Inspection — 2026-11-30
The workspace is empty (including hidden files) and is not a Git repository. There is no existing application, dependency manifest, selected stack, configuration, or working functionality to preserve. Node 22.15.0 and npm 11.3.0 are installed. No Qwen credentials have been supplied. The supplied prompt ends after section 3; it references implementation phases that are not supplied.

## Proposed implementation phases
1. **Project foundation:** record product requirements, supplied research with qualifications, architectural rules, and local setup. Use React/TypeScript + Vite, Express, and SQLite unless the user supplies another stack before implementation.
2. **Deterministic financial engine:** integer rupiah; essentials and minimum debt obligations first, emergency reserve second, goals third, safe discretionary allocation last. Handle irregular income, existing reserves, shortfalls, oversaving, deadlines, and conservation of money. Verify with unit and property-style scenario tests before wiring workflows.
3. **Authenticated persistence:** scrypt password hashes, random expiring cookie sessions, per-user SQLite data, schema validation, rate limits, same-origin mutation checks, atomic income confirmation, idempotent commands, and audit history. Verify API isolation, validation, and persistence.
4. **Product experience:** Indonesian onboarding, editable obligations, income preview/confirmation, allocation dashboard, goals, emergency preparedness, learning modules, settings/export, and copilot. No seeded financial records in real accounts; an explicitly labeled example scenario is separate.
5. **Qwen integration:** server-only OpenAI-compatible DashScope client, validated environment configuration, explicit disclosure before sending minimized financial context, request timeout and constrained output. Calculations remain deterministic; fallback explanations are labeled and work without an API key. Verify fallback and mocked provider contract; report that live Qwen requires credentials.
6. **PWA and quality:** manifest, install icons, service worker for public application shell only, safe offline read/disabled write behavior, responsive and keyboard-accessible UI. Run engine/API tests, TypeScript checks, production build, and browser flows including narrow viewport. Fix failures before completion.
7. **Handoff:** document commands, architecture, algorithm assumptions, data model, external configuration, threat boundaries, evidence of tests, and limitations. Record actual verification outcomes here.

## Completion evidence
- Foundation: all required project documents written; no existing code overwritten.
- Engine: six domain tests pass, including 2,000 conservation scenarios.
- Persistence/auth/API: two integration tests pass, including complete workflows, isolation, persistence after reopening SQLite, stale previews, idempotency, consent, and mocked Qwen.
- Product: onboarding, income planning, balances, spending/withdrawals, goals and feasibility indicators, learning/quiz progress, settings, JSON export, and copilot implemented.
- PWA/browser: real Chrome workflow passed 15 flows with zero page-level JavaScript errors. Layout checks passed at 320, 390, 768, and 1440px. Shortfall, offline disabled writes, public shell fallback, font cache, API cache exclusion, reconnection, logout, and login verified. Captures in ignored output/playwright were visually inspected.
- TypeScript and production build pass. Zod advisory addressed with 4.6.7. A fresh online audit is unavailable due endpoint restrictions; no comprehensive security clearance claimed.
- README, architecture, QA evidence, demo guide, and design tokens recorded. Live Qwen awaits a DashScope key; OS-level PWA installation and public hosting were not exercised.

## Scope decisions
No reply was received to optional audience/stack questions during implementation. The recommended stack was used, supporting both monthly and irregular income. The visual direction was chosen in-session without external catalog challengers; the catalog service and browser-host tool were unavailable. Browser QA used an already installed Playwright library and a separate QA database. No user-impact study is claimed.
