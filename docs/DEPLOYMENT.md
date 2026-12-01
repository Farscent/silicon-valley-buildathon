# Deployment and operations

## Actual architecture
React/Vite build and standalone Express/TypeScript API, served by one Node 22.15+ process in production. SQLite is the persistent database; this repository has no Supabase integration. Do not deploy only `dist` and expect authentication or the ledger to work. Do not place SQLite on an ephemeral host or a multi-writer network filesystem.

A single Render/Railway/VPS/container service with a durable volume mounted at `/app/data` and an HTTPS reverse proxy is the supported deployment design. `Dockerfile` builds both parts and runs as the node user. Container build/deployment has not been verified in this environment. No infrastructure was purchased, provisioned or published. A separate Vercel frontend would require a reviewed same-origin API reverse proxy, session routing and deployment configuration; permissive cross-origin credentials were deliberately not added.

## Configuration
- `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT` supplied by the host, durable `DATABASE_PATH=/app/data/ruang.sqlite`.
- `COOKIE_SECURE=true` behind HTTPS. `TRUST_PROXY=true` only when exactly one trusted proxy sits in front of the service and direct public access is blocked. Never blindly trust arbitrary proxy headers.
- `PUBLIC_ORIGIN=https://your-domain` for email links. Keep browser/API on that origin. CORS remains closed; writes enforce JSON, same-site cookies, origin and fetch metadata.
- Hosted Qwen requires `QWEN_PROVIDER=dashscope`, the exact workspace-compatible HTTPS base URL, a permitted `QWEN_MODEL`, and `QWEN_API_KEY` or legacy `DASHSCOPE_API_KEY`. Credentials remain server-only.
- Email uses a verified Resend sender: `MAIL_API_KEY`, `MAIL_FROM`, `PUBLIC_ORIGIN`. Set `REQUIRE_EMAIL_VERIFICATION=true` only with delivery configured. Without mail configuration the app returns localized `MAIL_UNAVAILABLE`; it does not claim to send links. Sender verification, actual delivery, spam handling and DNS have not been verified.
- Demo simulations remain unsaved illustrative inputs, not production records.

Build/run: `npm ci --include=dev`, `npm run build`, `npm start`. Build dependencies must be installed even if the host sets NODE_ENV=production. After building, `npm prune --omit=dev` is optional; the runtime tsx dependency remains installed. `npm run dev` starts Vite and API together for development, not public production use. Health: `GET /api/health` returns a consistent JSON envelope and checks SQLite responsiveness. No hardcoded localhost API URL enters the production client; requests use `/api` on the current origin.

## Authentication
Passwords use scrypt with unique salts. Random session tokens are hashed in SQLite, expire after seven days and use HttpOnly/SameSite=Strict cookies. Email verification and password reset use hashed single-use 30-minute tokens. Reset revokes all sessions and account tokens. The request flow does not return the token or expose whether an address exists. Delivery errors expose no mail credentials. Enabling required verification applies to existing accounts too; arrange communication and recovery before enabling it. In-memory rate limiting supports one process; multiple replicas need a shared limiter and a different persistence architecture.

## Backup and recovery
`npm run backup -- ./secure-backups/fincheck-<timestamp>.sqlite` creates a consistent SQLite `VACUUM INTO` snapshot and verifies its integrity. It refuses to overwrite an existing file. WAL contents are included; do not copy just the live main SQLite file. New V2 migrations back up existing on-disk accounts before ledger conversion.

Operator policy to configure: nightly backups; retain 7 daily, 4 weekly and 3 monthly copies, encrypted off-host with restricted access. This schedule and retention are documented, not an active hosted backup job. A local backup alone does not protect against disk loss. Target recovery-point objective 24 hours if nightly jobs succeed; recovery time depends on deployment and must be measured.

Restore procedure: stop all writers, preserve the current database plus WAL/SHM as an incident snapshot, inspect the backup using SQLite `PRAGMA integrity_check`, restore to a new test path, start an isolated server with that DATABASE_PATH, verify account isolation and monthly reconciliation, then explicitly schedule a production cutover. Never merge arbitrary live WAL/SHM files with a restored main file. Tests restore and inspect only disposable databases. No destructive production restore was attempted.

## Monitoring
Configure an external HTTPS uptime probe for `/api/health`, log collection and alerts on 5xx rates, request latency, restart loops, storage usage and backup failures. API errors log JSON request ID, status and latency. AI failure logs contain codes/status, not conversations or financial histories; in-process counters track request/error/latency totals and AI failures. Those counters are not an authenticated production metrics service. Provider connectivity probe is authenticated (`/api/ai/status`) and does not establish inference correctness. No hosted monitoring or alert delivery is claimed operational.

Do not log request bodies, reset links, tokens, financial amounts or conversation text. Restrict database and backup permissions; storage encryption and retention are operator responsibilities. A cloud backend's localhost cannot reach a developer laptop's Ollama. Keep local inference loopback-only; use hosted Qwen for public deployment unless a separately secured inference service has been reviewed.

Mail API format was checked against https://resend.com/docs/api-reference/emails/send-email on 2026-12-01. This verifies the documented request shape, not delivery or a configured sender. `tsx` is a runtime dependency because the production server runs TypeScript; production dependency installation must retain it.

Public recovery-link requests acknowledge generically before mail transport work, preventing transport timing/outage responses from identifying registered addresses. Delivery tasks are currently in-process and can be lost on a restart; use a durable mail queue and delivery monitoring for public production. No live delivery is claimed.
