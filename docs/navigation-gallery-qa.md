# Navigation and profile galleries — 7 September 2026

## Completed changes
- Member and circle UI no longer links to the public landing page. Application and invitation return links lead to /member.
- Member sign-in preserves the requested page and query parameters.
- /circle restores an existing browser session without requiring an invite query string; Profiles no longer links to invite=null.
- Ten fictional profiles each have two photos. Shared gallery controls appear in member/circle swipe cards and full-profile dialogs.

## Browser checks performed
Checked the internal supervised preview with the supported browser, not production. Clicked the landing waitlist button and dialog close; member Circle, Chats, Profile and Settings links; circle preview, Privacy and Member preview; application entry and Back to app. Verified destination URLs and rendered page states. Checked admin sign-in gate. On a temporary fixture using only the fictional Oliver profile, clicked next/previous photos, opened full profile, changed its photo, and opened introduction context. Fixture was removed before build. The viewport navigation reported position: fixed and bottom equal to viewport height (936 px).

## Limits and pending work
- Protected member, circle and admin actions require an authenticated browser session. The preview browser was anonymous, so these flows reached sign-in gates; do not claim end-to-end authenticated verification.
- No production email or test messages sent.
- Email registration and repeat circle login are NOT implemented. Existing invite codes still create a temporary session. Supabase integration suggested; connection is required to configure managed email authentication. Do not substitute a collected email for a verified identity or reuse invitation codes as passwords.
- Existing admin dashboard intentionally retains explicit marketing-page navigation; member/circle app does not.
- Gallery checks were desktop browser checks. Mobile CSS remains responsive; no mobile browser run performed.

## Automated verification
TypeScript check, production build and 17 domain/privacy/admin tests passed. New asset files exist for all ten profiles.

## Email account update — 2026-09-07

- Browser: `/circle` now renders the returning email login form without an initial error, with Profiles linking to `/circle`.
- Clicked Privacy and Close successfully; private-access explanation is visible.
- Clicked Try the example circle; reached the correct preview route and ChatGPT authentication gate.
- Clicked Member preview; returned to `/member`, with app-only header and bottom navigation.
- Source audit found obsolete “no account creation” and four-profile wording in the member invitation panel; corrected to email registration and ten profiles.
- 20 domain/privacy/admin tests passed; TypeScript passed; production build passed.
- Supabase read-only connection test passed. Public Auth settings confirmed email authentication, signup, and email verification enabled.
- Email sending, OTP confirmation, returning account login, multiple memberships and authenticated swipes still need a real authorized inbox plus configured SMTP/code template. They have not been manually verified end to end. No real test emails were sent.
