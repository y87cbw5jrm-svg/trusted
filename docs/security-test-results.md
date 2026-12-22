# Trusted security checks with test data

This report documents an earlier revision. The current build and test commands are in the [project README](../README.md).

This is an engineering test report, not a security certification or approval to use real dating data. All new workflow tests use fictional `example.test` identities and a disposable local D1 database. No emails were sent and no live member, circle or waitlist records were created or changed.

Changed since then, with tests for each:

- Asking for a sign-in code gives the same answer for every address, before the email provider is asked.
- Requesting and entering codes is limited per network and per address. See [circle email accounts](circle-email-setup.md).
- The local servers only listen on your own computer, and packages with known holes were updated. `npm audit` still lists zod 3, which is fixed only in version 4, and satori, which this app doesn't load.

## Results

- Complete suite: **46 passed, 0 failed**; includes 19 server workflow/security integration tests.
- TypeScript: passed.
- Production build and built-Worker rendering/access smoke test: passed.
- Complete npm dependency audit (including development/build dependencies): **0 known advisories** after updates.
- Supabase's project security advisor returned no findings. This does not assess the separate D1 application's authorization or prove safe configuration of every Auth setting.
- Database generation compatibility check: passed, no schema changes required for this hardening update.

The framework and runtime dependencies were updated to remove flagged versions. A narrowly scoped esbuild override patches Drizzle's old configuration-loader dependency; database generation was verified with it. The local test harness uses the updated Cloudflare runtime's supported compatibility converter. No test fixtures or simulated auth provider are imported by the application.

These automated results are evidence for the tested cases, not proof that no vulnerabilities remain. The changes are saved for review and are not yet deployed to the public demo.

## Confirmed defects fixed

1. **Sign-out replay:** a copied Supabase token could reopen a circle through the selection endpoint after local logout. Every selection now requires an unexpired, server-stored account-session proof matching the provider identity. Logout deletes that proof, selection rotates it, and pending enrollment proofs are revoked on logout too. Regression tests cover selected and unselected multi-circle sessions.
2. **Private data in errors:** circle and member API error handlers returned arbitrary exception messages. Database errors can contain SQL parameters, including private workspace data. Only explicitly authored public errors can now cross those API boundaries. An injected database-failure test verifies that private sentinel text is absent from the response.
3. **Oversized request buffering:** body-size checks previously happened after the entire request was loaded into memory. The updated reader enforces byte limits while streaming, including requests without Content-Length and multibyte text.
4. **Cross-site request checks:** mutation routes reject missing/foreign origins; circle/member and waitlist checks also reject an explicit cross-site Fetch Metadata header.

## Workflow coverage

| Area | Checked behavior | Test environment |
|---|---|---|
| Signup | Invitation code then verified email, with no profile access in between | Real handlers and D1; simulated email provider |
| Returning login | Saved circle and review progress restored | Real handlers and D1; simulated email provider |
| Code misuse | Wrong, expired, reused and concurrent code claims rejected | Real handlers and D1 |
| Circle isolation | Another member's invitation/context cannot be selected or mutated | Real handlers and D1 |
| Account isolation | Circle identity cannot call member or admin APIs | Real handlers and D1 |
| Private data | Messages, stories, matches, applications and codes omitted from circle responses | Real handlers and D1; failure injection |
| Sessions | Expired, mismatched, revoked and signed-out sessions rejected | Real handlers and D1; simulated identity verification |
| Multiple circles | Explicit selection; no access to another identity's memberships | Real handlers and D1 |
| Practice preview | Member sign-in required; practice swipes do not change member workspace | Real handlers and D1; simulated platform identity |
| Matching | Circle approval required; duplicate swipes rejected | Domain and server route tests |
| Focus and features | Focus pauses swiping; disabling Focus Mode restores access | Domain and server route tests |
| Waitlist/admin | Consent, duplicate entries, restricted dashboard and review actions | Real handlers and local D1 |
| Rendering | Built landing renders; private APIs reject anonymous requests | Local Cloudflare runtime |
| UI components | Pinned navigation/gallery CSS, progress semantics, chart themes and deterministic rendering | Built CSS and component rendering |

The test-only email provider is under `tests/helpers`. It is not an app route, production flag, universal code or deployed authentication bypass. It intercepts the real Supabase SDK's requests only inside the test process; unexpected network destinations fail the tests.

## How to repeat

- `npm run test:security` runs the isolated workflow/privacy/security suite.
- `npm test` rebuilds and runs the complete suite, including the built Worker smoke test.
- `npx tsc --noEmit` checks types.
- `npm audit --json` checks the complete dependency graph. Checking only `--omit=dev` is insufficient because the framework includes server code from build dependencies.

Two obsolete starter tests were corrected: the built Worker now runs in Cloudflare's local runtime instead of Node's unsupported `cloudflare:` ESM loader; CSS checks target Trusted's actual navigation/gallery styling instead of unused catalog utilities.

## Before using real dating data

- Real Supabase OTP delivery, expiry, rate limits, templates and cross-device login still need a test inbox and configured email delivery. Provider behavior in the suite is simulated, not independently proven.
- Recheck actual deployed platform authentication, HTTPS/cookie behavior, direct API access and private-route access with separate authorized test accounts. Local platform identities are simulated in handler tests.
- Complete mobile/touch/keyboard testing of authenticated flows on real devices. Existing browser navigation checks do not cover every authenticated interaction.
- Test abuse controls at the provider/platform boundary, including CAPTCHA or equivalent signup protection and public waitlist rate limits. Sign-in has limits of its own; the waitlist does not yet. Origin checks do not stop bots that can call HTTP directly.
- Verify deletion/revocation, backup restoration and operational monitoring before collecting sensitive profiles or conversations.
- This MVP still uses fictional candidates and example match replies. Genuine member-to-member matching and messaging are not validated by demo tests.

Remain on fictional data until these gates are completed. No external security assessment has been performed.
