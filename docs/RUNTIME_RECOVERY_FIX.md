# Runtime version mismatch and account recovery repair

Observed on 2026-12-01: frontend 5180 proxied to API 3001, but both running Node processes dated from before V2. The old API health response lacked the new contract version, financial state lacked safeToSpend, and recovery routes were absent (401 before authentication or 404 after authentication). This caused the incompatible-response error and missing-endpoint message. The code on disk had the routes; the running server had never loaded them.

The old processes required the user's own Windows session to stop because termination from the agent session returned Access denied. After the user stopped them, the current frontend and API were started on the same ports. Both health endpoints return version 2, the public recovery status responds 200, and invalid recovery input returns a valid JSON 400 instead of a missing endpoint. A private checksum of all existing account and financial-event records was identical before and after the runtime upgrade.

## Changes
- Version 2 response header and health metadata, frontend compatibility guard and a bilingual actionable mismatch message. Authentication is blocked against an incompatible server; Try again clears a stale mismatch after a legitimate unauthenticated response.
- Development launcher preflights ports, watches server/shared files, supervises direct child restarts over IPC, and gracefully closes both services. A first watcher-wrapper approach orphaned a Windows child process and was replaced; the final supervisor recovered after a watched source touch in approximately 1.5 seconds.
- Public non-sensitive recovery-availability endpoint. The UI clearly disables email-link requests when mail delivery is not configured.
- Local filesystem-admin recovery command using the same hashed, expiring, one-use token mechanism as email recovery. No public reset-link issuance bypass was introduced.
- Dedicated reset/verification page, usable even with a still-valid login session; success removes the token from the URL and returns to sign-in. A reset revokes previous sessions and leaves financial records untouched.

## Verification
`npm run typecheck`, `npm test` (52 passing tests) and `npm run build` passed. New tests cover stale-version discrimination, public recovery availability, local CLI token creation, hashing/single use, new-password login, session revocation and unchanged financial data.

Actual Chrome verification on frontend 5180 simulated the old contract, confirmed the actionable error and disabled sign-up, restored the current endpoint, and confirmed Try again clears the error. It verified the unconfigured-email notice. Separate disposable-account browser flows passed in Indonesian and English: open a CLI-generated reset link while signed in, set a new password, invalidate the old session, sign in using the new password, and preserve account financial state. Evidence: ignored output/playwright/recovery-report.json. No real recovery email was sent and no actual user's password was reset during testing.

## Remaining configuration
Email delivery is not configured in the local environment. Use the local maintenance command from README for this installation, or configure the mail provider for actual emailed links. The current development services are left running at http://127.0.0.1:5180 and API 3001; refresh the browser to load them.
