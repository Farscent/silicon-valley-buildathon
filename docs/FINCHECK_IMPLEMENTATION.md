# FinCheck repair and localization plan

## Inspection
Existing stack: React 19 + Vite 6, Express 5 on TypeScript/tsx, Node SQLite, scrypt cookie authentication, shared deterministic allocation engine, four persistent lessons, optional server-side DashScope/Qwen. No Supabase dependency, configuration, client, or database connection exists. Preserve SQLite, existing database path and session cookie, lesson IDs, categories, history, and financial arithmetic.

The centralized client unconditionally calls `response.json()` before inspecting status/content type. Vite's proxy is hardcoded to 3001 while the backend honors PORT; Vite also silently chooses another frontend port when busy. Reproduction and exact observations will be recorded below. Startup lacks a listen-error handler and a missing-production-build diagnostic. No `.env` is currently present.

## Sequence
1. Reproduce routing/startup behavior. Introduce consistent API envelopes, machine error codes, safe development diagnostics, a defensive tested response decoder, timeout handling, health checks, and shared port configuration.
2. Add centralized bilingual resources and reactive language utilities; persist non-sensitive preference locally and per account without changing financial revisions. Translate all UI, errors, education, plans, and Qwen orchestration.
3. Rebrand visible product surfaces, metadata, vector logo/icons, package and documentation while preserving compatibility identifiers.
4. Audit claimed existing features. Preserve actual flows; document discrepancies. Add bounded improvements required for goal editing, contextual learning, and editable what-if scenarios without changing allocation arithmetic or allowing AI to mutate money.
5. Run automated response/i18n/financial/API regressions, production build, startup checks, and real browser flows in both languages at desktop/mobile widths. Record evidence and remaining external limitations.

## Findings and evidence
### Reproduced root cause and exact repair

With `PORT=3101`, the backend was healthy on 3101 while Vite still proxied `/api` to hardcoded 3001. A frontend `/api/state` request returned an empty HTTP 500; Vite logged `ECONNREFUSED 127.0.0.1:3001`. The client then unconditionally called `response.json()`, causing the reported end-of-JSON error. No backend empty-success response or Supabase failure was observed.

Both services now use shared validated port configuration, with explicit launcher environment values. The proxy produces JSON 502 errors. API middleware normalizes JSON successes/errors, status codes, localized error codes, and request IDs. The centralized client checks body presence, status, MIME type, JSON syntax/contract, network failures, and timeout, and handles 204 without parsing. It never invents replacement data; existing consumers receive the same unwrapped success-data shape.

Production startup detects missing builds, invalid settings, and occupied ports. Development keeps both children attached, checks readiness, identifies child failures, and stops the pair coherently. Unexplained immediate termination did not reproduce with valid settings and free ports; conflict, invalid configuration, and missing-build paths now have verified actionable diagnostics and nonzero exits.

### Branding, bilingual scope, and integrity

FinCheck (Financial Check) branding now covers the interface, loading/offline screens, metadata, manifests, wallet/checkmark SVG and PNG icons, package, exports, and documentation. Existing green/neutral styling and typography remain.

Matching ID/EN resources cover every implemented page, form, validation, notice, accessibility label, empty/pending/offline state, lesson, and deterministic explanation. Switching preserves pages and unsaved inputs. Only the device language preference enters local storage; authenticated preferences use a separate table and never change financial revisions, events, balances, or learning progress. IDR remains the currency in both languages.

All four lessons include translated objectives, content, questions/options, correct-answer explanations, and financial terms. Contextual selection uses stable lesson IDs. Qwen receives the selected reply language while accepting input in either language and allowing explicit user-requested response-language overrides. Rules-based fallback explanations remain clearly labeled and bilingual.

### Original specification discrepancies

The previous app had manual transaction entry and a fixed example, without natural-language interpretation, editable what-if scenarios, Qwen simulation tools, or goal editing. Bounded additions now fill those gaps: read-only deterministic scenarios, one allowlisted AI simulation tool, validated drafts requiring review/confirmation, and goal edits that preserve savings. No bank integration or Supabase migration was introduced. Exact bill schedules, calendar-based obligations, and reliable income prediction remain outside this model.

The existing `data/ruang.sqlite` filename and `ruang_session` cookie are intentionally preserved. A legacy-schema/session test proves the added preferences table preserves all financial records and completed lessons. Research sources and their qualifications remain intact.

### Files created

| Area | Files |
|---|---|
| Shared infrastructure | `shared/config.ts`, `shared/errors.ts`, `shared/http.ts`, `shared/locale.ts` |
| UI localization | `src/i18n/index.ts`, `src/i18n/validation.ts`, `src/i18n/locales/id/ui.json`, `src/i18n/locales/en/ui.json` |
| Shared localized content | `shared/locales/id/education.json`, `shared/locales/en/education.json`, `shared/locales/id/finance.json`, `shared/locales/en/finance.json` |
| Components | `src/components/Logo.tsx`, `src/components/LanguageSwitcher.tsx`, `src/components/NaturalEntry.tsx` |
| AI and PWA | `server/qwen.ts`, `public/manifest-en.webmanifest` |
| Tests | `tests/http.test.ts`, `tests/i18n.test.ts`, `tests/regression.test.ts`, `tests/compatibility.test.ts`, `tests/browser-server.ts` |
| Startup and browser QA | `scripts/dev.mjs`, `scripts/bilingual-qa.mjs`, `scripts/provider-browser-qa.mjs`, `scripts/dev-browser-qa.mjs`, `scripts/startup-qa.mjs` |
| Documentation | This report and `docs/INTERNATIONALIZATION.md` |

### Files modified

`src/App.tsx`, `src/api.ts`, `src/main.tsx`, `src/style.css`; `server/app.ts`, `server/db.ts`, `server/index.ts`; `shared/finance.ts` (explanations only; allocation arithmetic retained), `shared/lessons.ts`; `vite.config.ts`, package/lock files, `.env.example`, `index.html`; default manifest, service worker, SVG/PNG icons; existing browser-QA alias and API tests; README, AGENTS, PRODUCT, DESIGN, implementation plan, product specification, architecture/QA documentation, and design-system metadata.

### Actual verification and remaining configuration

`npm install`, TypeScript, all **31 automated tests**, production build, and formatting checks passed. Full browser workflows passed in both languages, including 320/390/768/1440px layouts, data invariants, and offline recovery. Natural-entry and AI-tool workflows passed against the explicit provider fixture in both languages. Detailed evidence/reproduction is in `docs/QA.md`.

No critical failure remains observed in the verified workflows. A real DashScope key is still required for live Qwen; fixture tests do not prove real answer quality or language adherence. OS install dialogs and public production hosting were not exercised. The original rolling-envelope/30-day estimate remains a financial-model limitation.

### Start locally

Run `npm install`, then `npm run dev`. Defaults are frontend `http://127.0.0.1:5173` and API `http://127.0.0.1:3001`. If occupied, configure free PORT/FRONTEND_PORT values in `.env`; verification used 3101/5180. For the production PWA demo, run `npm run build`, then `npm start`, and open the configured application port (default 3001). Without a Qwen key, manual flows and labeled local explanations remain available.

This workspace also has an ignored, non-secret local `.env` created from the example with FRONTEND_PORT=5180, PORT=3001, the existing database filename, and an empty Qwen key. A fresh unmodified `npm run dev` was verified with this configuration. Local URL: http://127.0.0.1:5180. No existing `.env` was overwritten.
