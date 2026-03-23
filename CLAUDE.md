# Phase6 Dashboard — Claude Code Instructions

See `README.md` for project overview, setup, tech stack, API documentation, and deployment.

## Code Conventions

- Use Svelte 5 runes (`$props`, `$state`, `$derived`) — no legacy Svelte 4 syntax (`export let`, `$:`, stores)
- All server-side code lives in `$lib/server/` — never import from there in `.svelte` files or other client code
- UI text is in German (error messages, labels, button text)
- Styles are inline `<style>` blocks in Svelte components — no external CSS files, no CSS framework
- Forms use SvelteKit `use:enhance` for progressive enhancement
- Use `defaultValue` (not `value`) on form inputs to preserve password manager auto-fill during SSR hydration

## Architecture Decisions

- **Credential caching, not token caching** — user credentials are encrypted and stored in the session cookie; the app re-authenticates against the Phase6 API on every page load rather than caching session tokens
- **Authentication retry** — the dashboard loader retries authentication once on `AuthenticationError` before clearing credentials and redirecting to login, to handle transient Phase6 API failures
- **Stateful API client** — `Phase6Client` generates a unique `clientId` (UUID) in its constructor and holds mutable session state; create a fresh instance per request
- **No runtime dependencies** — the project has zero production dependencies; everything is a dev dependency bundled by Vite

## Deployment

- Always build before deploying: `pnpm build && wrangler deploy`
- Run `pnpm check` before deploying to catch type errors
