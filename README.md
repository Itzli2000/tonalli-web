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

3. Tests, lint, types and build:

   ```bash
   pnpm test
   pnpm lint
   pnpm typecheck
   pnpm build
   ```

## Theme

`src/styles/theme.css` is generated from the Código Obsidiana shadcn preset (`@codigo-obsidiana/themes`). Do not edit it by hand: after updating that package, run `pnpm theme:generate` and commit the result. CI fails if the file is out of date.

The app follows the system's light or dark preference.

## CI

GitHub Actions runs on every PR and every push to `main`: `.env` check, install, theme check, typecheck, lint, tests and build. It needs one repository secret:

- **`PACKAGES_READ_TOKEN`**: a classic GitHub personal access token with only the `read:packages` scope, so CI can install the private `@codigo-obsidiana` packages.

## Language

Everything in this repository is in English, except the app's user-facing text, which is in Spanish (Mexico).

## License

MIT. See [`LICENSE`](LICENSE).
