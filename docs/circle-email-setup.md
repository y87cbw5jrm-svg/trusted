# Trusted Circle email accounts

Use a separate Supabase project for each environment. Member and admin authentication remain on ChatGPT sign-in. Circle users do not need ChatGPT accounts.

## Flow

1. Member shares invitation link and six-digit invitation code.
2. Circle participant verifies the code. This creates a one-hour, HttpOnly enrollment proof; it does not grant profile access.
3. Participant enters email and verifies the code delivered by Supabase.
4. The server verifies the Supabase user and binds their immutable Auth user ID to that invitation. The invitation can be claimed only once.
5. Returning users visit `/circle` and sign in with email. Multiple linked circles produce a selector. Sign-out clears the local session.

Sessions last up to one hour, bounded by Supabase access-token validity. Every profile request rechecks the Supabase identity and D1 membership. Registered memberships remain valid after the original invitation code expires, while unregistered invitations expire normally. Workspace resets revoke access because the underlying invitation no longer exists. Circle responses remain an explicit allowlist and never include messages, matches, member decisions, stories, applications, or invite codes.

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

After configuring email, verify with an authorized test inbox: invitation → code → email → email code → profiles → swipe → sign out → email login → same saved progress. Verify a different email cannot see that circle and that expired/unclaimed invitation codes fail. Repeat multi-circle selection and logout. These live email checks remain outstanding.

References: https://supabase.com/docs/guides/auth/auth-email-passwordless and https://supabase.com/docs/guides/auth/auth-smtp.
