# NBS SmartData Hub — Frontend

Angular 17 SPA for browsing, searching, and exploring official Tanzania statistics.

## What it covers

| Route | Feature |
| ----- | ------- |
| `/datasets`, `/datasets/:id`, `/topics/:slug` | Catalog, dataset detail, and topic pages |
| `/search` | Smart search over the hub catalog and TISP census data. Matching census hits open the hub dataset. |
| `/explore` | Indicator charts with census geography filters |
| `/developers` | API usage for developers |
| `/admin` | Publishing workspace, topics & tags & places, and platform activity |
| `/users` | User administration |
| `/account` | Signed-in account |
| `/login`, `/register`, `/auth/github/callback` | Email auth plus Google and GitHub sign-in |

## Prerequisites

- Node.js 22.13+
- npm 10+
- Local API on `http://127.0.0.1:8000` for `npm start`

## Setup

```bash
npm ci
```

## Development

```bash
npm start
```

Open `http://127.0.0.1:4200/`. [`proxy.conf.json`](proxy.conf.json) forwards `/api` to `http://127.0.0.1:8000` and `/tisp-api` to the NBS TISP census API.

Google and GitHub login stay off until `googleClientId` and `githubClientId` are set in [`src/environments/environment.development.ts`](src/environments/environment.development.ts). The GitHub callback is `http://127.0.0.1:4200/auth/github/callback`.

### Environments

| File                                          | Use                                              |
| --------------------------------------------- | ------------------------------------------------ |
| `src/environments/environment.ts`             | Production build (live API, mocks off)           |
| `src/environments/environment.development.ts` | `ng serve` (live API via proxy, mocks off)       |
| `src/environments/environment.e2e.ts`         | Playwright (mock discovery and explore)          |

## Scripts

| Command                      | Description                |
| ---------------------------- | -------------------------- |
| `npm start`                  | Dev server                 |
| `npm run build`              | Production build           |
| `npm run lint`               | ESLint                     |
| `npm run format:check`       | Prettier check             |
| `npm run check:architecture` | Feature boundary rules     |
| `npm test`                   | Unit tests (watch)         |
| `npm run test:ci`            | Unit tests (headless)      |
| `npm run e2e`                | Playwright smoke tests     |
| `npm run e2e:chrome`         | E2E using installed Chrome |
| `npm run e2e:ui`             | Playwright UI mode         |

## Testing

```bash
npm run test:ci
npm run e2e:chrome   # local; CI uses bundled Chromium
```

E2E specs live in `e2e/smoke/`. The dev server starts automatically via `playwright.config.ts`.

## CI

GitHub Actions workflow [`.github/workflows/frontend-ci.yml`](.github/workflows/frontend-ci.yml) runs on push/PR to `main` and `development`:

1. **Lint, Test, And Build** — lint, architecture check, unit tests, production build
2. **Playwright Smoke Tests** — install Chromium, run e2e suite

## Project structure

```
src/app/
  core/       auth, guards, interceptors, ApiService
  features/   home, auth, discovery, search, explore, admin, users, account, developers
  layout/     shell, header, footer
  shared/     UI kit, page-state, utilities
```

Path aliases: `@app/*`, `@shared/*`, `@env/*`

## Design system

UI tokens, primitives, and patterns: [`docs/design-system/README.md`](docs/design-system/README.md).

Full notes live in the Obsidian vault under `NBS/SmartData/` (linked from that README). Cursor applies [`.cursor/rules/nbs-design-system.mdc`](../.cursor/rules/nbs-design-system.mdc) when editing `src/**`.

## Auth note

JWT tokens are stored in `localStorage`. See [`docs/auth-storage.md`](docs/auth-storage.md) for the threat model and HttpOnly cookie migration path.
