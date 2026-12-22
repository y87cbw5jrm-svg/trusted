<h1 align="center">
  <a href="https://trusted-circle.vanawesome.chatgpt.site/member">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/trusted-wordmark-dark.svg">
      <img src="public/images/trusted-wordmark.png" width="260" alt="Trusted">
    </picture>
  </a>
</h1>

<p align="center">
  <a href="https://trusted-circle.vanawesome.chatgpt.site/member"><strong>Member app</strong></a> &nbsp;·&nbsp;
  <a href="https://trusted-circle.vanawesome.chatgpt.site/admin"><strong>Admin dashboard</strong></a>
</p>

Trusted is a relationship app for Amsterdam and Utrecht. Friends introduce someone they think you should meet. You decide whether to reciprocate. A conversation opens only after both people express interest.

If the member app asks you to sign in, select **Open private preview** and use your ChatGPT account. The dashboard requires the site administrator’s account. Invited friends can [open Trusted Circle](https://trusted-circle.vanawesome.chatgpt.site/circle) and sign in by email.

## What the preview includes

- A [public waitlist](https://trusted-circle.vanawesome.chatgpt.site/), application flow, and invitations to join a trusted circle.
- Separate views for a member and the friends who suggest introductions. Circle members can review profiles without seeing the member’s conversations.
- Profile galleries, preferences, mutual introductions, chats, temporary stories, Focus Mode, and controls for reporting or ending a match.
- An example match walkthrough and [administrator controls](https://trusted-circle.vanawesome.chatgpt.site/admin/settings).

The preview uses fictional profiles and simulated reciprocal interest. Premium controls demonstrate the experience without charging anyone. The repository contains application code, assets, and database migrations. Live accounts, waitlist entries, messages, uploaded media, and service credentials stay outside Git.

## Run locally

Use Node.js 22.13 or newer with npm. The build scripts use Bash and GNU `timeout` on Linux. On Windows, use WSL.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Only your own computer can open it, because the local server hands out source files and believes any identity header. If a preview has to open it from another computer, start it with `DEV_HOST=0.0.0.0 npm run dev`, on a network you trust.

The landing page can be previewed without a user account. Protected routes depend on the host’s identity service, and writes require an initialized D1 database. The automated tests run with an isolated local database, fictional identities, and a simulated email provider.

## Test and build

```sh
npm test
npx tsc --noEmit
```

`npm test` builds the Worker and browser assets, checks the rendered page, and runs the domain, privacy, integration, and component tests. Use `npm run test:security` for the focused suite or `npm run build` for the build alone. The generated `dist/` directory is ignored.

## Runtime configuration

| Setting | Purpose |
| --- | --- |
| `DB` | Cloudflare D1 binding for workspaces, circle sessions, sign-in limits and the waitlist |
| `ADMIN_EMAILS` | Comma-separated allowlist for administrator routes |
| `SUPABASE_URL` | Supabase project URL for circle sign-in |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key for Supabase Auth |

Keep environment-specific values in the host’s runtime configuration. Member and administrator identity comes from the trusted ChatGPT sign-in integration. A separate deployment needs an equivalent trusted identity boundary. Do not expose the Worker directly to unverified identity headers.

The [binding configuration](.openai/hosting.json) supplies local binding names. To deploy a separate instance, use its own hosting project, database and authentication configuration. Apply the [schema migrations](drizzle/) to a fresh database in order. Entry 0005 retains its place in the sequence with a harmless query because the original action was specific to a test account.

Changes to this repository do not deploy the hosted site. A separate deployment is required, including new migrations: circle sign-in needs entry 0006. Test email delivery with a dedicated inbox after configuring the [email provider](docs/circle-email-setup.md).

## Source map

| Path | Contents |
| --- | --- |
| [app/](app/) | Landing, member, circle, settings, and administrator pages |
| [app/api/](app/api/) | Server endpoints for account state, circle access, moderation, and the waitlist |
| [lib/domain.ts](lib/domain.ts) | Rules governing introductions, matches, preferences, and stories |
| [db/schema.ts](db/schema.ts) | Drizzle table definitions |
| [components/](components/) and [public/](public/) | Interface components, brand assets, and fictional profile imagery |
| [worker/](worker/) and [vite.config.ts](vite.config.ts) | Cloudflare Worker entry point and Vinext build configuration |
| [tests/](tests/) | Local fixtures, integration tests, and rendering checks |

All 73 automated tests and the TypeScript checks passed on Node 22.23.5 for this version. The suite uses a simulated email provider. See [test coverage](docs/security-test-results.md) for what it checks and which steps still need a live inbox.

The [development notes](docs/app-request-september-8.md) and [gallery checks](docs/navigation-gallery-qa.md) describe earlier revisions. Refer to the current source and test suite for present behavior.
