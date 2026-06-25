# Handoff: Migrate session auth from JWT-in-localStorage to httpOnly cookies

## 1. Metadata & how to resume

- Generated: 2026-06-25 14:32 (local, author tz Europe/Bucharest)
- Model: Claude Opus 4.8 (1M context)
- Repo path: `/Users/dev/work/acme-web`
- Git branch: `sec/audit-httponly-cookies`
- Last commit: `a1f4c9e — feat(auth): add /api/auth/refresh cookie rotation (WIP, 3 specs red)`
- Base branch: `main` (branched at `7e0b21d`)

> You are a fresh agent resuming this work. Read this file top-to-bottom, then start at "## 4. Next actions".
> Nothing here is a dump — paths point you at the real code; open them before editing.

## 2. Objective

Remove all browser-readable storage of session tokens so the app passes the Q3 external security audit (finding SEC-2025-014: "session JWT readable from `localStorage`, exploitable via any XSS"). The north-star is: access + refresh tokens live ONLY in `Secure; HttpOnly; SameSite=Strict` cookies set by the server, the SPA never touches token strings, and refresh/rotation happens server-side. This matters because the audit blocks the enterprise contract renewal due 2026-07-15; failing it delays go-live and contractually exposes us to the customer's infosec sign-off gate.

## 3. Current state

**Done**
- Server can issue cookies: `src/auth/cookies.ts` — `setAuthCookies()` / `clearAuthCookies()` emit `access_token` (15m) and `refresh_token` (7d) with `HttpOnly; Secure; SameSite=Strict; Path=/`.
- Login path migrated: `src/routes/auth/login.ts:42` now calls `setAuthCookies(res, …)` and no longer returns tokens in the JSON body.
- Logout clears cookies: `src/routes/auth/logout.ts:18`.
- CSRF double-submit token middleware added: `src/middleware/csrf.ts` (issues `csrf_token` non-HttpOnly cookie + checks `X-CSRF-Token` header on mutations).
- Client reads CSRF token and stops reading `localStorage`: `web/src/api/client.ts:55`.

**In-progress**
- Refresh rotation endpoint `src/routes/auth/refresh.ts` — handler written but rotation edge cases failing. Stopped exactly at `src/auth/refresh.ts:88`, inside `rotateRefreshToken()`: the old-token reuse-detection branch is half-written (the `if (storedHash !== incomingHash)` block returns 401 but does NOT yet revoke the whole token family — see failing spec `refresh.spec.ts › detects reuse and revokes family`).
- Client 401 -> silent refresh retry interceptor: `web/src/api/client.ts:120` drafted but currently double-fires on concurrent requests (no single-flight lock yet).

**Blocked**
- E2E suite (`pnpm test:e2e`) cannot validate cookie flow until staging is redeployed behind HTTPS — Playwright config points at `http://localhost:5173`, and `Secure` cookies are dropped on plain HTTP. See "## 9".

**Not started**
- Remove the legacy `Authorization: Bearer` acceptance path on the server (`src/middleware/auth.ts:30` still accepts header tokens for backward compat).
- Delete dead client token store `web/src/auth/tokenStore.ts` (still imported in 2 places).
- Update `docs/auth.md` + the audit response doc.

## 4. Next actions

1. **PRIMARY — finish `rotateRefreshToken()` reuse detection** in `src/auth/refresh.ts:88`. When `storedHash !== incomingHash` for a refresh token whose family is known, revoke the entire family via `revokeTokenFamily(familyId)` (already exists at `src/auth/store.ts:140`) and return 401. This makes `refresh.spec.ts › detects reuse and revokes family` and the two dependent specs go green.
2. Add single-flight lock to the client refresh interceptor at `web/src/api/client.ts:120`: queue concurrent 401s behind one in-flight refresh promise; resolve all once the new `access_token` cookie is set. Add a spec in `web/src/api/__tests__/client.refresh.test.ts`.
3. Flip the server to cookie-only: in `src/middleware/auth.ts:30`, gate the `Authorization` header path behind `process.env.AUTH_ALLOW_BEARER === 'true'` (default off), so we can roll back fast. Then run `pnpm test:unit`.
4. Remove dead client store: delete `web/src/auth/tokenStore.ts`, fix the 2 importers (`web/src/api/client.ts:7`, `web/src/auth/AuthProvider.tsx:12`).
5. Unblock E2E: set Playwright `baseURL` to the HTTPS staging URL OR enable local TLS (see "## 10"); then run `pnpm test:e2e`.
6. Update `docs/auth.md` and append the SEC-2025-014 remediation note referenced in "## 8".

## 5. Decisions & rationale

- **Cookies are `SameSite=Strict` + double-submit CSRF token.** WHY: Strict eliminates cross-site sending entirely; the non-HttpOnly `csrf_token` cookie echoed in the `X-CSRF-Token` header defends the one same-site form-post vector. Rejected: `SameSite=Lax` (still sends on top-level GET navigations — auditor explicitly flagged Lax as insufficient for this finding); rejected synchronizer-token-pattern server session store (adds stateful session storage we don't currently run).
- **Refresh-token rotation with reuse detection (token family).** WHY: short-lived 15m access + rotating refresh limits blast radius; reuse of a rotated refresh token signals theft, so we revoke the whole family. Rejected: long-lived static refresh token (a stolen refresh = permanent access, defeats the audit); rejected sliding-session-only with no rotation (no theft signal).
- **Keep tokens as JWTs, just move the transport.** WHY: minimal change — existing verification in `src/auth/verify.ts` is unchanged; the audit finding is about STORAGE/transport, not the token format. Rejected: switching to opaque server-side sessions (larger migration, new session table, out of scope for the audit deadline).

CONSTRAINT (verbatim from audit ticket SEC-2025-014): "No session credential may be readable by client-side JavaScript. Cookies must set Secure, HttpOnly, and SameSite. Token lifetime ≤ 15 minutes for access credentials."

## 6. Failed approaches

- **Storing the access token in a JS-readable cookie + sending it via header (to keep the existing axios interceptor unchanged).** Failed: a JS-readable cookie is identical to `localStorage` for XSS purposes — the auditor's finding is specifically "readable by client-side JavaScript", so this does not remediate SEC-2025-014. Abandoned; do not retry.
- **`SameSite=Lax` to make the OAuth Google redirect callback "just work".** Failed: re-flagged as insufficient (see "## 5"). The redirect callback was instead fixed by setting the cookie on the server-side callback handler (`src/routes/auth/oauth-callback.ts`) AFTER the redirect, so SameSite=Strict is fine. Do not downgrade to Lax.

## 7. Constraints & do-not-touch

- Do NOT reintroduce any `localStorage`/`sessionStorage` read or write of tokens anywhere under `web/src`.
- Do NOT change the JWT signing key handling or `src/auth/verify.ts` — token format/verification is out of scope and audited separately.
- Cookie attributes are invariant: `HttpOnly; Secure; SameSite=Strict; Path=/`. Never drop `Secure` even for local dev — use local TLS instead (see "## 10").
- Keep the rollback flag `AUTH_ALLOW_BEARER` (default `false`); do not delete the header code path until after staging soak.
- Naming: cookie names are `access_token`, `refresh_token`, `csrf_token` — do not rename (Playwright specs and the gateway WAF rule match on these literals).
- Do NOT commit `.env*` files or any token/secret values.

## 8. File & artifact map

- `src/auth/cookies.ts` — issues/clears auth cookies (single source of cookie attributes).
- `src/auth/refresh.ts` — refresh rotation + reuse detection (current edit point, line 88).
- `src/auth/store.ts` — token family persistence; `revokeTokenFamily()` at line 140.
- `src/auth/verify.ts` — JWT verification (DO NOT TOUCH).
- `src/middleware/auth.ts` — request auth; legacy Bearer path at line 30.
- `src/middleware/csrf.ts` — double-submit CSRF check.
- `src/routes/auth/{login,logout,refresh,oauth-callback}.ts` — auth endpoints.
- `web/src/api/client.ts` — fetch wrapper; CSRF header + 401 refresh interceptor.
- `web/src/auth/tokenStore.ts` — DEAD, slated for deletion.
- `tests/integration/auth/refresh.spec.ts` — rotation/reuse specs (3 currently red).
- `docs/auth.md` — auth architecture doc (needs update).
- Audit finding: `docs/security/SEC-2025-014.md` (ticket text + remediation checklist) — reference, do not paste.
- Design decision record: `docs/adr/0042-httponly-cookie-sessions.md` — rationale of record.
- PR: https://github.com/acme/acme-web/pull/812 (draft) — do not paste the diff, read it there.

## 9. Open questions & blockers

- **Staging is HTTP-only.** Unblocks when DevOps fronts staging with the existing TLS LB (ticket OPS-3391) OR we enable local TLS for E2E. Until then E2E cannot exercise `Secure` cookies.
- **Mobile webview clients** — do they honor `SameSite=Strict` for the OAuth redirect? Unblocks via a manual smoke on the iOS/Android webview build, or confirmation from the mobile team in #mobile.
- **Refresh-token storage TTL vs. Redis eviction** — should the token-family record outlive the 7d refresh cookie? Unblocks by confirming the Redis `maxmemory-policy` is `noeviction` for the auth keyspace (ask platform team).

## 10. Environment & verify

- Toolchain: Node 20.11, pnpm 9.x. Install: `pnpm install`.
- Run dev: `pnpm dev` (API on :3000, web on :5173).
- Local TLS for cookie testing: `pnpm dev:tls` (uses mkcert certs in `certs/`; certs are gitignored — regenerate with `pnpm certs:make` if missing).
- Build: `pnpm build` — currently PASSES (tsc clean, no type errors).
- Unit/integration: `pnpm test:unit` — **142 pass / 3 fail**. The 3 failures are all the WIP refresh specs in `tests/integration/auth/refresh.spec.ts` (reuse-detection family revocation, and its 2 dependents). They are EXPECTED to be red until Next action #1 lands.
- E2E: `pnpm test:e2e` — currently BLOCKED (see "## 9"), not a real failure.
- Lint: `pnpm lint` — PASSES.
- Env gotchas: requires `JWT_SECRET`, `REFRESH_SECRET`, `REDIS_URL` in `.env.local` (NOT committed — copy `.env.example` and fill from the team vault). `AUTH_ALLOW_BEARER` defaults unset/false.
- Uncommitted changes: working tree has modified `web/src/api/client.ts` (the drafted single-flight interceptor) and `src/auth/refresh.ts` (half-written reuse branch) NOT yet committed; everything else is in commit `a1f4c9e`. Run `git status` first.

## 11. Glossary

- **Token family**: the chain of refresh tokens descending from one login; identified by `familyId`. Reuse of any rotated member revokes the whole family.
- **Reuse detection**: presenting an already-rotated (superseded) refresh token — treated as theft signal.
- **Double-submit CSRF**: CSRF defense where a non-HttpOnly cookie value must be echoed back in a request header; server compares the two.
- **Single-flight refresh**: coalescing multiple concurrent 401s into one in-flight refresh request so the token rotates exactly once.
- **SEC-2025-014**: the audit finding driving this work (token readable from `localStorage`).

## 12. Confidence & freshness

- §1 Metadata: HIGH (regenerate the commit hash/branch if you have pulled since 2026-06-25).
- §2 Objective: HIGH.
- §3 Current state: HIGH for Done/Blocked; MEDIUM for In-progress (the exact line at `refresh.ts:88` may shift once you edit — re-grep `rotateRefreshToken`).
- §4 Next actions: HIGH.
- §5 Decisions: HIGH (constraint quoted verbatim from the ticket).
- §6 Failed approaches: HIGH.
- §7 Constraints: HIGH.
- §8 File map: MEDIUM — line numbers drift; treat them as anchors, confirm by opening.
- §9 Open questions: MEDIUM — OPS-3391 status may have changed; check the ticket.
- §10 Environment & verify: HIGH at generation time; rerun `pnpm test:unit` to refresh the 142/3 baseline before trusting it.
- §11 Glossary: HIGH.
