# NBS SmartData Hub — Frontend

Angular 21 SPA for browsing, searching, and exploring official Tanzania statistics.

## What it covers

| Route | Feature |
| ----- | ------- |
| `/datasets`, `/datasets/:id`, `/topics/:slug` | Catalog, dataset detail, and topic pages |
| `/search` | Smart search over the hub catalog and TISP census data. Matching census hits open the hub dataset. |
| `/explore` | Indicator charts with census geography filters |
| `/developers` | API usage and API keys for developers |
| `/about` | About NBS: historical background, mandate, vision, and mission |
| `/contact` | NBS postal address, email, phone, mobile, and fax |
| `/admin` | Publishing workspace, topics & tags & places, and platform activity |
| `/users` | User administration |
| `/account` | Signed-in account |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/github/callback` | Email auth plus Google and GitHub sign-in |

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

Open `http://127.0.0.1:4200/`. [`proxy.conf.json`](proxy.conf.json) forwards `/api` to `http://127.0.0.1:8000`. Census search uses the backend cache at `/v1/search/tisp-cache/` and does not call the TISP API from the browser.

Google and GitHub login stay off until `googleClientId` and `githubClientId` are set in [`src/environments/environment.development.ts`](src/environments/environment.development.ts). The GitHub redirect is the current page origin plus `/auth/github/callback`. `npm start` listens on `127.0.0.1:4200`, so register `http://127.0.0.1:4200/auth/github/callback` on the OAuth app.

### Environments

| File | Use |
| ---- | --- |
| `src/environments/environment.ts` | Production build. API `https://api.smartdata.nbs.go.tz/api`. Mocks off. |
| `src/environments/environment.development.ts` | `ng serve`. API `/api` through the proxy. Mocks off. |
| `src/environments/environment.e2e.ts` | Playwright. Mock catalog and explore. |
| `src/environments/environment.staging.ts` | Separate staging build. Not the production target. |

`npm run build` writes the production bundle and copies [`deploy/nginx/nbs-smartdata.conf`](deploy/nginx/nbs-smartdata.conf) and `security-headers.conf` into `dist/nbs-smartdata-frontend/nginx/`. The host must serve those headers with the app.

## Scripts

| Command | Description |
| ------- | ----------- |
| `npm start` | Dev server |
| `npm run build` | Production build and nginx config copy |
| `npm run lint` | ESLint |
| `npm run format:check` | Prettier check |
| `npm run check:architecture` | Feature boundary rules |
| `npm test` | Unit tests (watch) |
| `npm run test:ci` | Unit tests (headless) |
| `npm run e2e` | Playwright smoke and accessibility tests |
| `npm run e2e:chrome` | E2E using installed Chrome |
| `npm run e2e:ui` | Playwright UI mode |
| `npm run e2e:install` | Install the Playwright Chromium browser |

## Testing

```bash
npm run test:ci
npm run e2e:chrome   # local; CI uses bundled Chromium
```

Specs live in `e2e/smoke/` and `e2e/a11y/`. Playwright starts the e2e dev server itself. That server does not proxy to a local API.

## CI

GitHub Actions workflow [`.github/workflows/frontend-ci.yml`](.github/workflows/frontend-ci.yml) runs on push and pull request to `main` and `development`:

1. **Lint, Test, And Build** — lint, format check, production dependency audit (`npm audit --omit=dev --audit-level=high`, fails the job), architecture check, unit tests, production build
2. **Playwright Smoke Tests** — install Chromium, run the e2e suite

## Project structure

```
src/app/
  core/       auth, guards, interceptors, ApiService
  features/   home, auth, datasets, search, explore, admin, users, account, developers, not-found
  layout/     site shell, header, footer, profile menu
  shared/     UI kit, charts, geo, utilities
```

Path aliases: `@app/*`, `@shared/*`, `@env/*`

## Design system

UI tokens, primitives, and patterns: [`docs/design-system/README.md`](docs/design-system/README.md).

Full notes live in the Obsidian vault under `NBS/SmartData/`.

## Auth note

The access token stays in memory. Refresh uses an HttpOnly cookie. A signed-in profile is cached in `localStorage` under `nbs_user`. See [`docs/auth-storage.md`](docs/auth-storage.md).
