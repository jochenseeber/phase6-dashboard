# Phase6 Dashboard

A web dashboard that displays an overview of [Phase6](https://www.phase-6.de) vocabulary training results. Parents can see at a glance whether their children have completed their daily vocabulary practice across all books.

## Features

- **Login** with Phase6 parent account credentials
- **Dashboard** showing all children and their vocabulary books as color-coded tiles
  - Green: daily practice completed (or nothing due)
  - Red: words still due for today
  - Gray: inactive subjects (no cards)
  - Each tile shows learned/due counts and total cards in practice
- **Time-range views** — switch between last 7 days, today, and yesterday
- **Encrypted session cookie** — credentials stored with AES-256-GCM encryption (30-day lifetime, auto-refreshed)
- **Server-side rendering** — credentials never reach the browser
- **Resilient authentication** — automatic retry on transient Phase6 API failures

## Tech Stack

- [SvelteKit](https://svelte.dev/) 2 with [Svelte](https://svelte.dev/) 5
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) 7
- [Cloudflare Workers](https://workers.cloudflare.com/) via `@sveltejs/adapter-cloudflare`

## Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- [pnpm](https://pnpm.io/)

## Getting Started

Install dependencies:

```sh
pnpm install
```

Generate a cookie encryption secret:

```sh
openssl rand -hex 32
```

Create `.work/secrets.env` with the generated secret:

```sh
COOKIE_SECRET=<generated hex string>
```

Start the development server:

```sh
COOKIE_SECRET=$(cat .work/secrets.env | grep COOKIE_SECRET | cut -d= -f2) pnpm dev
```

The app is available at `http://localhost:5173`. Log in with your Phase6 parent account credentials.

## Development

### Available Scripts

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `pnpm dev` | Start the Vite development server with hot reload |
| `build` | `pnpm build` | Build the production bundle for Cloudflare Workers |
| `preview` | `pnpm preview` | Preview the production build locally |
| `check` | `pnpm check` | Run `svelte-kit sync` and TypeScript/Svelte type checking |
| `check:watch` | `pnpm check:watch` | Same as `check`, but in watch mode |

### Type Checking

TypeScript strict mode is enabled. Run type checks before committing:

```sh
pnpm check
```

## Configuration

The application requires a single environment variable:

| Variable | Required | Description |
| --- | --- | --- |
| `COOKIE_SECRET` | Yes | 32-byte hex string used to derive the AES-256 encryption key for session cookies |

For local development, pass the secret as an environment variable (see [Getting Started](#getting-started)).

For Cloudflare Workers, store the secret using Wrangler:

```sh
wrangler secret put COOKIE_SECRET
```

If no `COOKIE_SECRET` is provided, the app generates one at runtime and logs a warning. This is acceptable for development but must not be used in production, as restarting the worker invalidates all existing sessions.

## Deployment

Build and deploy to Cloudflare Workers:

```sh
pnpm build
wrangler deploy
```

The custom domain is configured in `wrangler.toml`. To change it, update the `routes` section:

```toml
routes = [
  { pattern = "your-domain.example.com", custom_domain = true }
]
```

## Project Structure

```text
src/
├── app.d.ts                        # Cloudflare platform type declarations
├── app.html                        # HTML template
├── hooks.server.ts                 # HTTPS redirect, session refresh, security headers
├── lib/
│   └── server/
│       ├── crypto.ts               # AES-256-GCM encryption and decryption
│       ├── env.ts                  # Cookie secret retrieval from environment
│       ├── session.ts              # Encrypted cookie management
│       └── phase6/
│           ├── client.ts           # Phase6 API client (authentication, data fetching)
│           └── types.ts            # TypeScript interfaces for API data
└── routes/
    ├── +error.svelte               # Error page
    ├── +page.server.ts             # Dashboard data loader
    ├── +page.svelte                # Dashboard UI with color-coded book tiles
    ├── login/
    │   ├── +page.server.ts         # Login form action
    │   └── +page.svelte            # Login form UI
    └── logout/
        └── +page.server.ts         # Logout action (clears session cookie)
```

## Phase6 API

The Phase6 API was reverse-engineered by inspecting browser traffic on the parent portal at `https://www.phase-6.de/classic/service/user/parent/`.

### Authentication Flow

1. POST form data to `https://www.phase-6.de/session/login-web` with fields:
   - `josso_cmd=login`
   - `josso_username` (email)
   - `josso_password`
   - `josso_back_to` (redirect URL)
2. Response sets a `JOSSO_SESSIONID` cookie
3. The session ID is used as `X-JAUTHTOKEN` header for subsequent API calls

### API Endpoints

All endpoints are on `https://lernen.phase-6.de/server.integration/`.

Required headers for all requests:

| Header | Value |
| --- | --- |
| `X-JAUTHTOKEN` | JOSSO session ID |
| `X-CLIENTID` | Random UUID (generated per client instance) |
| `X-LBTOKEN` | User email address |

#### `GET /jossoInfo`

Returns authenticated user information including `userDnsId` (user ID), email, display name, and roles.

#### `GET /{userId}/usergroups`

Returns family group with all members. Each member has an `id`, `name`, `login` (email), `roles`, and `isAdmin` flag. Children have `isAdmin: false`.

#### `GET /userSubjectsFromGroupData/{childId}/true/foreign`

Returns all vocabulary books (subjects) for a child. Each subject contains:

- `subjectContent` — book metadata (name, discipline, image ID)
- `subjectMetadata` — purchase and last practice dates
- `groupedCardCount.cardCounts` — card counts by category:
  - `SHOULD_PRACTICE_TODAY` — words due for practice today
  - `LEARNED_TODAY` — words practiced today
  - `PRACTICE` — total words currently in active practice
  - `LIBRARY` — total words in the book
  - `LAST_PHASE` — words in the final learning phase (mastered)
  - `ACTIVE_NOT_LEARNED` — activated but not yet practiced
  - `LEARN_NEW` — new words to learn

The response is an array of tuples `[{id, ownerId}, {subjectContent, subjectMetadata, groupedCardCount, isExpired}]`.

#### `POST /report/activity`

Returns daily activity history for a subject. Request body:

```json
{ "userId": "<childId>", "subjectId": { "id": "<subjectId>", "ownerId": "<ownerId>" } }
```

Response contains a `dayActivityList` with entries for each day: `date`, `dueCards`, `totalDueCards`, and `tthLimit`.

## Security

- **Encrypted credentials** — Phase6 credentials are encrypted with AES-256-GCM before being stored in the session cookie
- **Key derivation** — the encryption key is derived from `COOKIE_SECRET` using PBKDF2 (100,000 iterations, SHA-256)
- **Cookie protection** — the session cookie is `HttpOnly`, `Secure`, and `SameSite=Lax`
- **Server-side only** — all Phase6 API calls happen server-side; credentials never reach the browser
- **HTTPS enforcement** — HTTP requests are redirected to HTTPS
- **Security headers** — `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`
- **Session refresh** — the 30-day cookie expiry is reset on every request, keeping active sessions alive

## License

This project is licensed under the MIT License. See [LICENSE.txt](LICENSE.txt) for details.
