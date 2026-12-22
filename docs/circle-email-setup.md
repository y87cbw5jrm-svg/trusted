# Trusted Circle email accounts

Use a separate Supabase project for each environment. Member and admin authentication remain on ChatGPT sign-in. Circle users do not need ChatGPT accounts.

## Flow

1. Member shares invitation link and six-digit invitation code.
2. Circle participant verifies the code. This creates a one-hour, HttpOnly enrollment proof; it does not grant profile access.
3. Participant enters email and verifies the code delivered by Supabase.
4. The server verifies the Supabase user and binds their immutable Auth user ID to that invitation. The invitation can be claimed only once.
5. Returning users visit `/circle` and sign in with email. Multiple linked circles produce a selector. Sign-out clears the local session.

Sessions last up to one hour, bounded by Supabase access-token validity. Every profile request rechecks the Supabase identity and D1 membership. Registered memberships remain valid after the original invitation code expires, while unregistered invitations expire normally. Workspace resets revoke access because the underlying invitation no longer exists. Circle responses remain an explicit allowlist and never include messages, matches, member decisions, stories, applications, or invite codes.

## Who has an account stays private

Anyone who asks for a sign-in code without an invitation gets the same answer at the same speed: "If this email is registered, a code is on its way." Whether the address has an account, and whether an email went out, only shows in that inbox. When an email could not be sent, the Worker logs the reason without the address. Someone with a valid invitation does see why.

Attempts are limited in [lib/sign-in-limits.ts](../lib/sign-in-limits.ts):

| Attempt | Per network | Per email address |
| --- | --- | --- |
| Requesting a code | 20 in 15 minutes | 1 in 70 seconds, and 5 in 15 minutes |
| Entering a wrong code | 10 in an hour | 25 in an hour |

- A network over its limit is told how long to wait. An address over its limit gets the usual answer, because a different one would show that others tried it.
- One network can't use up the wrong codes of an address, so it can't lock someone else out. Several networks together can, for an hour at most.
- The counts are in the D1 table `sign_in_attempts` (migration 0006), under a hash instead of the address or the network. They expire within an hour and are removed at the next attempt.
- The network comes from Cloudflare's `cf-connecting-ip` header. If the host doesn't pass that on, only the limits per address work, and the Worker logs that once.
- Keep codes valid for at least 15 minutes in Supabase (the default is an hour). Then the newest code still works while an address has to wait for another.
- Keep the minimum interval between two emails to one address in Supabase at 60 seconds (the default) or less. Supabase applies it only to addresses with an account, so the limit of 70 seconds has to come first.
- Use the Supabase key only in the Worker. Calling Supabase from the browser skips these limits and shows who has an account.

## Configure email delivery

Configure SMTP and the email template on the Supabase project you use for testing.

In the Supabase dashboard for this project:

- Authentication → Email → SMTP: configure your transactional email provider and verified sender. Supabase's default mail service only delivers to organization team addresses; it is not suitable for invited friends.
- Authentication → Email → Templates → Magic Link: use the following template so the app receives a code rather than a link:

```html
<h2>Your Trusted sign-in code</h2>
<p>Enter this code in Trusted:</p>
<p><strong>{{ .Token }}</strong></p>
<p>If you did not request this code, you can ignore this email.</p>
```

Enable email confirmation and signup. Test delivery and expiry using an authorized test inbox.

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the Worker environment. The circle API uses the Supabase publishable key. Keep service-role credentials out of the application.

After configuring email, verify with an authorized test inbox: invitation → code → email → email code → profiles → swipe → sign out → email login → same saved progress. Leave more than a minute between two codes for the same address: Supabase sends no second one within a minute, and the page doesn't say so. Verify a different email cannot see that circle and that expired/unclaimed invitation codes fail. Repeat multi-circle selection and logout. These live email checks remain outstanding.

References: https://supabase.com/docs/guides/auth/auth-email-passwordless and https://supabase.com/docs/guides/auth/auth-smtp.
