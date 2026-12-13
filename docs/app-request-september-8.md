# Trusted development notes

These notes track changes across earlier versions. Later entries may supersede earlier details.

Implemented:
- Full-page profile, context, story, upload and circle-privacy views with URL navigation and Back; no member/circle modal overlays.
- Member/Trusted Circle role links and requested subtitles removed from the top.
- City-only profile display; old saved neighbourhood strings normalized on read.
- Image luminance sampling strengthens photo scrims for readable white text.
- Device-local light/dark appearance choice available in both apps.
- Member age range and gender preferences saved server-side and applied to the circle-approved candidate queue.
- Circle settings and privacy, without member preview navigation.
- Owner feature controls moved to owner-gated /admin/settings; ordinary member API calls cannot modify flags.
- Trusted wordmark in the admin rail.
- Overlapping-card For you icon, circular Circle icon and persisted unread badges in chats and beside age.
- Matched chat tiles name the circle person who selected them. Chats require mutual member interest; pre-match profiles are labelled chosen profiles.
- Separate For you overview and full-height swiping view, no dock while swiping, back restores overview/navigation.
- Accessible Add photos or videos labels replace native file-picker text. Test media limits apply (450k encoded total, four items, JPEG/PNG/WebP/MP4/WebM; videos <=300 KB).
- Premium test activation, €20/month presentation, five daily free swipes per member and circle invitation, unlimited test Premium swipes, complete chosen-profile gallery for test Premium.
- Verified circle can activate test Premium for its associated account; practice circle remains isolated. Priority flags are saved with outgoing positive selections for future delivery.

Not live:
- No payment provider, checkout, billing webhooks, recurring subscription or charges.
- No priority delivery to other real accounts: the app's profiles and reciprocation remain fictional. Priority metadata is ready for that future matching service.
- Email delivery still requires provider configuration. No emails sent during this work.
- Product feature switches retain the existing per-owner demo workspace scope; not a newly implemented global rollout system.

Verification:
- Browser checked actual shared components in a temporary, fictional-data-only fixture: full-page profile open and Back; controlled story page open and successful return; light theme; upload label; exact full-viewport swipe dimensions and absent dock. Fixture removed before build.
- These checks did not authenticate real member/circle accounts or verify physical iPhone behavior.
- Server tests exercise preferences persistence/validation, read receipts, admin-only flags, verified-circle test sponsorship/account isolation, existing invitation/session/privacy rules, and free/Premium swipe behavior.

## Follow-up: photo cards, circle navigation, and daily allowances

Source implementation adds a shared 18–100 two-thumb age slider; settings icons toggle closed; removes the Circle dock; uses black initials on white-mode Circle cards; shows photo-led For You cards (four at a time for free, all for Premium), top-right unread dots, and fullscreen story media with private in-frame replies and likes.

Server domain now permits ten member decisions daily and ten positive votes per circle invitation daily; passes do not consume circle likes. UTC day reset and existing circle approval/private chat gates remain. Legacy mixed circle swipe counts are not migrated into likes; circle counters restart once with this release. Added quota boundary and independent-circle tests.

Validation pending: dependency installation was blocked by environment network approval cancellation on 2026-09-08. Domain test startup failed because zod was unavailable. No new build, browser QA, or deployment was completed for this follow-up. Last published version remains v15. Run install, type check, domain/security tests, browser interaction checks, and production build before publication.

Follow-up validation completed: dependency installation recovered; TypeScript check and production build pass. All 35 domain and isolated security integration tests pass. Browser checks on shared components verified 18/100 handles adjusting to 19/99, light-mode black/white Circle initials, full-viewport story image, inline reply/like state, and settings icon closing to the member app. Fixed a double-back navigation in page-view discovered during story close checks; retest returned to the originating view. Browser fixture used fictional local callbacks and was removed before building; authenticated live-account and physical-iPhone testing was not performed.

## Trusted Circle continuity and story/profile fixes

- Example Trusted Circle sessions now belong to the signed-in member workspace, reuse a verified example invitation per persona, retain review progress, and rotate the previous browser proof. The authenticated preview route alone may create these example invitations; member action requests cannot forge them. Existing real invitations and private projections remain enforced. New selections enter the member queue subject to existing decisions, preferences and Focus Mode. Previously isolated practice selections are not migrated.
- Profile name and age are read-only and server-enforced; city is constrained to Amsterdam, Utrecht, or Elsewhere. Personal photo/bio editing remains available.
- Story seen receipts are durable member-private state, validated against active/unexpired stories. Seen story rings are neutral; story names are dark in light mode.
- Removed redundant header back buttons; standardized Trusted Circle navigation/copy. For You card previews require active Premium; free members keep Start swiping and the daily allowance.
- Validation: 37 domain/integration tests passed, including cross-owner isolation, linked example selections, returning-persona progress, immutable identity, allowed cities, and private seen receipts. TypeScript passed. Browser shared-component check confirmed light-mode story name rgb(23,23,25), unread red ring changing to neutral rgb(170,170,170), and Trusted Circle navigation label. Temporary fixture removed before build. No physical-iPhone or live-authenticated account test was performed.

## Light detail surfaces and swipe exit

Fixed the local dark theme variables on detail pages so profile views and the story composer follow light mode, including headings, Back controls and secondary text. The Your story add icon now has a light surface. Fullscreen photo/video story overlays remain media-appropriate. Restored a visible, 44px minimum Back control specifically on the member swipe screen, linking to For you; ordinary page headers keep their uncluttered layout.

Validation: TypeScript passed; browser checks on shared profile/detail/composer components confirmed light surfaces rgb(250,250,250) with dark text rgb(24,24,26), and the swipe Back link returned to /member?view=home. Temporary fixture removed. No data or authorization logic changed.


## September 9 — introductions, reciprocity and notifications

For you now marks waiting introductions; newly created empty chats are unread until opened. The workspace refreshes on return and every ten seconds while visible, rejecting stale revisions. Circle candidates exclude profiles already considered by their member. Pending likes and preference/Focus exclusions are explained.

An authenticated fictional example at /example-match simulates the other member’s circle approval, like back and reply. Both circle approvals and both member likes are required for chat. The example uses the signed-in member workspace and contacts nobody. Circle credentials cannot invoke peer or message actions or read private conversation data.

Manual internal-preview checks used the production UI and domain reducer with isolated state: Maya/Sam, David/Theo and Nina/Ben introductions entered For you; Sam reciprocity created chat; reading cleared the dot and an example reply restored it. Backend route tests independently cover all three circle identities, persistence, reciprocal ordering and account isolation. Temporary QA route removed before release.


## September 9 — match safety and dashboard controls

Match conversation menus now provide confirmed unmatching and a report form with constrained reasons and optional details. Reporting also unmatches. Removed matches lose conversations/stories/read indicators, release Focus Mode, and cannot be reintroduced or recreated by the reciprocal example. Safety actions remain available with chat or stories disabled. Reports and removal records survive a preview reset. Reports appear only in the administrator report list and the reporting member’s own state; conversation bodies are not copied into reports. Existing Circle response allowlists exclude all safety records. No external report notification/email is sent.

Product Controls now shares the dashboard sidebar, white frame, black lead card and blue controls. Navigation dots retain their 8px size and photo dots retain 14px; both overlap the upper-right edge, with solid red fill and no count.

Security review: reviewed member identity binding, exact admin allowlist, Circle session expiry/revocation and provider validation, action allowlists, input validation, report rendering and removal persistence. Tightened admin mutations to reject explicit cross-site fetches as well as mismatched origins. Manual internal-browser checks verified the anonymous administrator gate, unmatch cancel/confirm, report submit/removal, Product Controls toggles and badge geometry. Browser direct API navigation was blocked by the browser client, so API authorization and hostile request checks ran against real route handlers with isolated D1 and simulated identity/email boundaries. No production identities or real messages were used. Temporary UI fixture and its endpoint were removed before release.

Review dependency advisories and provider security settings as part of each deployment.

This is a scoped review of the fictional MVP, not a penetration-test certification or proof of real multi-member matching. Real admission/identity linking, live reciprocal accounts and staffed moderation remain launch prerequisites.


## Invitation expiry and badge overlap

Expired unused invitations are removed when loading state and before mutations, so they disappear on automatic refresh and stop consuming invitation slots. Cleanup is saved with the next workspace mutation. Verified circle records stay intact so registered people can return; expired code values are blanked and accepted codes are not displayed in the member UI. The navigation badge stays 8px solid red and now sits inside the upper-right icon area (top 2px, right 1px, no outward transform). Three targeted real-handler tests passed for expiry, registration continuity and invitation verification.
