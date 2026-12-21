# tonalli-web

Web app for **Tonalli**, a personal health app that brings Apple Health, Hevy and Renpho data together and lets you explore it by period, stage and exercise. Built with React, Vite and Tailwind, styled with the Código Obsidiana design tokens.

The API and all project documentation (design, PRD, tech spec, ADRs, roadmap) live in [`tonalli-api`](https://github.com/Itzli2000/tonalli-api).

## Running locally

Requirements: Node 24 (`nvm use` reads `.nvmrc`) and pnpm.

1. **Access to the design packages.** `@codigo-obsidiana/design-tokens` and `@codigo-obsidiana/themes` are private packages on GitHub Packages. Your user-level `~/.npmrc` (not this repo's) needs a token with `read:packages`:

   ```
   //npm.pkg.github.com/:_authToken=YOUR_TOKEN
   ```

   This repo's `.npmrc` only says where `@codigo-obsidiana` packages come from; it never holds a token.

2. Install and start the dev server:

   ```bash
   pnpm install
   pnpm dev
   ```

   To see the API status, start `tonalli-api` on port 3000 (see its README). In development Vite forwards `/health` to it, so `VITE_API_URL` can stay empty.

3. Tests, lint, types and build:

   ```bash
   pnpm test
   pnpm lint
   pnpm typecheck
   pnpm build
   ```

## End to end (local only)

`pnpm test:e2e` runs Playwright against the real API and its Postgres, on this machine. It never runs in CI.

1. Start `tonalli-api` on port 3000 with the Postgres of its `docker-compose.yml` (port 5433), as its README says.
2. Create a made-up local user there: `pnpm user:create --email e2e@example.com`, with a password you invent. Never a real account.
3. Copy `.env.e2e.example` to `.env.e2e` (git ignores it) and write that password in it.
4. Install a browser once with `pnpm exec playwright install chromium`, or set `E2E_CHROMIUM` to one you already have.
5. Run `pnpm test:e2e`. Before each run `e2e/seed.sql` loads three made-up years of days, Hevy workouts and three stages for that user. It refuses any database that is not that local one. It runs again on every run because a rebuild of the API replaces the rows of `daily_summary`.

## API contract

The web app never writes API types by hand. They come from the API's OpenAPI contract:

1. `contract/openapi.json` is a copy of `tonalli-api`'s `openapi.json`. Update it by hand when the API changes, and review the diff:

   ```bash
   cp ../tonalli-api/openapi.json contract/openapi.json
   ```

2. Generate the TypeScript types into `src/api/contract.d.ts` (committed):

   ```bash
   pnpm gen:contract
   ```

If the API renames or removes a field, `pnpm typecheck` fails wherever the web app used it. CI also fails if `contract.d.ts` does not match `contract/openapi.json`.

## Theme

`src/styles/theme.css` is generated from the Código Obsidiana shadcn preset (`@codigo-obsidiana/themes`). Do not edit it by hand: after updating that package, run `pnpm theme:generate` and commit the result. CI fails if the file is out of date.

The app follows the system's light or dark preference.

## CI

GitHub Actions runs on every PR and every push to `main`: `.env` check, install, theme check, contract check, typecheck, lint, tests and build. It needs one repository secret:

- **`PACKAGES_READ_TOKEN`**: a classic GitHub personal access token with only the `read:packages` scope, so CI can install the private `@codigo-obsidiana` packages.

## Deployment (Vercel)

Vercel deploys `main` to `tonalli.codigo-obsidiana.dev`, following `vercel.json`. The project needs these environment variables in Vercel:

- **`GITHUB_TOKEN`**: a token with `read:packages`. The install command writes it to the build machine's user-level `~/.npmrc`, because pnpm 11 does not read tokens from this repo's `.npmrc`.
- **`ENABLE_EXPERIMENTAL_COREPACK=1`**: makes Vercel use the pnpm version in `packageManager` (11) instead of its own default.
- **`VITE_API_URL`**: the API's public URL. It is baked into the bundle at build time.

## Language

Everything in this repository is in English, except the app's user-facing text, which is in Spanish (Mexico).

## License

MIT. See [`LICENSE`](LICENSE).
