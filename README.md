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

   Start `tonalli-api` on port 3000 (see its README). In development Vite forwards the API routes (`/health`, `/auth`, `/body`, `/report`, `/stages` and the rest, listed in `vite.config.ts`) to it, so `VITE_API_URL` can stay empty.

3. Tests, lint, types and build:

   ```bash
   pnpm test
   pnpm lint
   pnpm typecheck
   pnpm build
   ```

   `pnpm test:e2e` runs the end-to-end tests; see "End to end" below.

## Screens

| Address | Screen |
|---|---|
| `/` | Inicio: the six indicators, the weekly weight, the weight limit alert, and a mark when Health or Hevy is behind |
| `/cuerpo` | Weight, body fat and body composition (fat mass and muscle mass) by period, with the stages in a row under the weight and muscle charts, and "Último análisis": the latest value of the 7 metrics of the scale |
| `/actividad` | Energy, steps, sleep and fitness by period |
| `/entrenos` | Workouts per month, sets per muscle group and the sessions |
| `/entrenos/ejercicios/:templateId` | One exercise by period, with its records |
| `/informe` | The report: the 13 indicators, before and now, by periods or by two stages |
| `/ajustes` | "Fuentes" (the state of each source and the upload of the scale CSV), the Hevy key, the goals with the weight limit and the weeks of its alert, the stages (add, edit, delete, and solve an overlap), and the deletion of the health data |

The profile menu, on every screen, holds the summary of the stored data, the theme and "Cerrar sesión".

Cuerpo, Actividad and Entrenos have the period selector, the calendar button for two dates, the "Comparar" switch and "Ver informe". Ejercicio and Informe have the selector and the calendar, without the switch.

## The scale, the alert and the deletion

- **Upload.** "Subir CSV", in "Fuentes", sends the file exported from the scale's app to the API as it is. The API reads it; the web only says in words what was stored, or why it was not. Before the first upload, "Composición" is an invitation with a link to Ajustes, and "Último análisis" is not there.
- **State of the sources.** The API decides it: "Al día", "Atrasada", "Con error" or "Sin datos todavía". The scale is behind after 45 days without an upload. It shows in Ajustes and in Cuerpo, never in Inicio.
- **Weight limit alert.** Inicio shows it first when the weekly average has been above the limit for the chosen weeks in a row. Closing it is remembered in this browser until Monday, Mexico City time.
- **Deletion.** "Borrar datos de salud" asks to type `BORRAR TODO`. The dialog says what is deleted, what stays, and what does not come back on its own.

## The address

The period lives in the address, so a link or a reload keeps it. Nothing is saved on the server or in the browser.

| Parameter | Values | Without it |
|---|---|---|
| `periodo` | `7d`, `30d`, `90d`, `anio`, `todo`, `fechas` | `90d` |
| `desde`, `hasta` | `YYYY-MM-DD`, only with `periodo=fechas` | — |
| `comparar` | `si` | Off |
| `vista` (Informe) | `etapas` | By periods |
| `ahora`, `antes` (Informe, `vista=etapas`) | The id of a stage; `antes` also takes `inicio`, the stage's own first week | The default stages |
| `de` (Informe) | `actividad`, `entrenos` | Cuerpo: where the link at the top goes back to |
| `sesion` (Entrenos) | The id of the open workout; Ejercicio keeps it for its way back | The newest one |

- A default is never written: `/cuerpo` alone is 90 days without comparison.
- An unknown value, or dates that are missing, impossible or out of order, are read as if the parameter were not there, and the address is corrected. The API, by contrast, refuses them.
- Every internal link keeps `periodo`, `desde`, `hasta` and `comparar` (`src/period.ts`).

## End to end (local only)

`pnpm test:e2e` runs Playwright against the real API and its Postgres, on this machine. It checks that the period follows from screen to screen and changes without the skeleton, that the profile menu shows what is stored, keeps the theme and signs out, and that a made-up scale CSV goes from Ajustes to Cuerpo. It never runs in CI.

1. Start `tonalli-api` on port 3000 with the Postgres of its `docker-compose.yml` (port 5433), as its README says.
2. Create a made-up local user there: `pnpm user:create --email e2e@example.com`, with a password you invent. Never a real account.
3. Copy `e2e/example.env` to `.env.e2e` (git ignores it) and write that password in it.
4. Install a browser once with `pnpm exec playwright install chromium`, or set `E2E_CHROMIUM` to one you already have.
5. Run `pnpm test:e2e`. Before each run `e2e/seed.sql` loads three made-up years of days, Hevy workouts and three stages for that user. It refuses any database that is not that local one. It runs again on every run because a rebuild of the API replaces the rows of `daily_summary`; it also removes what was uploaded from the scale, so `e2e/fixtures/renpho.csv` (made up) uploads as new each time. The API takes 5 sign-ins a minute and one run makes 3, because most tests share a session: wait a minute before running again.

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

The theme is light, dark or the one of the system. It is saved in the API (`theme` in `/settings`), so it follows the user, and copied to the browser:

- **First frame.** A script in the `<head>` of `index.html` reads the copy before anything is painted. Without a copy, the app follows the system.
- **With a session,** the value of the API wins and refreshes the copy, unless the last choice could not be saved: then the copy wins and is saved again.
- **Signing out** keeps the copy.

`src/theme/theme.ts` has the rule. The script repeats it, and `theme.test.ts` checks that both give the same result. Both also set `theme-color`, so the browser bar has the color of the app's theme, not of the system's.

## Installed app

`public/manifest.webmanifest` and the icons make the app installable from the browser. There is no service worker: it does not work offline.

The PNG icons are drawn from `public/favicon.svg`. Do not edit them by hand: change `VARIANT` in `scripts/generate-icons.mjs` (`light`, `dark` or `primary`), run `pnpm icons:generate` and commit the result. It uses the browser of the end-to-end tests, so `E2E_CHROMIUM` works here too, but with a full Chromium: a headless shell draws the edges slightly differently.

## CI

GitHub Actions runs on every PR and every push to `main`: `.env` check, install, theme check, contract check, typecheck, lint, tests and build. It needs one repository secret:

- **`PACKAGES_READ_TOKEN`**: a classic GitHub personal access token with only the `read:packages` scope, so CI can install the private `@codigo-obsidiana` packages.

## Deployment (Vercel)

Vercel deploys `main` to `tonalli.codigo-obsidiana.dev`, following `vercel.json`. The project needs these environment variables in Vercel:

- **`GITHUB_TOKEN`**: a token with `read:packages`. The install command writes it to the build machine's user-level `~/.npmrc`, because pnpm 11 does not read tokens from this repo's `.npmrc`.
- **`ENABLE_EXPERIMENTAL_COREPACK=1`**: makes Vercel use the pnpm version in `packageManager` (11) instead of its own default.
- **`VITE_API_URL`**: the API's public URL. It is baked into the bundle at build time.

## Versions

The repository uses [semantic versioning](https://semver.org), on its own numbers: `tonalli-api` and `tonalli-web` do not have to match.

| Change | Number |
|---|---|
| A fix that adds nothing new | patch: 1.0.**1** |
| Something new that does not break what exists | minor: 1.**1**.0 |
| A redesign or a removal that changes how the app is used | major: **2**.0.0 |

The pull request that reaches `main` raises the version in `package.json`. As the last step of the branch, with everything committed:

```bash
release-cli release --type minor     # preview
release-cli release --type minor -x  # version, changelog, commit, push and pull request
```

After the merge, [`release.yml`](.github/workflows/release.yml) creates the tag and the GitHub release (`v1.0.0`) on that commit, with the notes from `CHANGELOG.md`. Changes to documentation alone do not need a version.

## Language

Everything in this repository is in English, except the app's user-facing text, which is in Spanish (Mexico).

## License

MIT. See [`LICENSE`](LICENSE).
