# PaySplit

PaySplit is an automated salary allocation platform. This repository is the **customer-facing web app**. Once PaySplit confirms a salary credit, the backend splits it into savings wallets and beneficiary transfers, following rules the customer sets up. The app only consumes the existing PaySplit backend API. It has no backend of its own, and it does not include the admin portal.

## What customers can do

| Area | Routes | What it covers |
|---|---|---|
| Authentication | `/signup`, `/verify-email`, `/set-password`, `/login`, `/forgot-password`, `/welcome` | Sign up with an emailed 6-digit code, set a password, sign in (optionally "Remember me"), reset a forgotten password, sign out on all devices |
| KYC onboarding | `/onboarding` | Profile (country and phone), identity (BVN or NIN in Nigeria, passport or driver's licence elsewhere), selfie liveness check, salary account status |
| Dashboard | `/` | Balance and salary totals, split allocation, wallets, cash-flow chart, upcoming salary, recent activity, verification banner |
| Wallets | `/destinations`, `/destinations/wallets/:id` | Create, edit and delete savings wallets, move money back to the salary account, wallet history |
| Beneficiaries | `/destinations?tab=beneficiaries`, `/destinations/beneficiaries/:id` | Add a bank beneficiary (with account name lookup), edit, pause or resume, delete, transfer history |
| Split rules | `/split-rules`, `/split-rules/:id` | Allocation summary, create fixed or percentage rules for a wallet or beneficiary, edit, pause or resume, delete |
| Transactions | `/transactions`, `/transactions/:id` | Filtered, paginated history (type, direction, status, search, dates), printable receipt, CSV statement export |
| Settings | `/settings/profile`, `/settings/income`, `/settings/notifications`, `/settings/security` | Personal details (names lock after KYC), profile photo, salary income source, notification preferences, password change |
| Notifications | `/notifications` | Notification centre with an unread badge on the header bell, mark as read, mark all as read |

## Technology stack

| Technology | Purpose |
|---|---|
| React 19 + TypeScript | UI and type safety |
| Vite 8 | Dev server and production build |
| Tailwind CSS v4 (`@tailwindcss/vite`) | Styling; design tokens are in `src/index.css` |
| React Router 8 (`react-router`) | Client-side routing, route guards, URL state for filters and pagination |
| Axios | HTTP client with one shared instance and interceptors |
| Lucide React | Icons |
| Oxlint | Linting |

The app has no state-management, form or validation libraries. It uses React state and small custom hooks (`useResource`, `useDebouncedValue`) instead.

## Requirements

- **Node.js 22.22 or newer.** `react-router@8` requires `>=22.22.0`, and this is declared in `package.json` `engines`.
- **npm**. The repository ships a `package-lock.json`, so use `npm ci` for reproducible installs.

## Local setup

```bash
npm ci                         # install exact locked dependencies
cp .env.example .env.local     # then edit VITE_API_BASE_URL if needed
npm run dev                    # http://localhost:5173
```

## Environment variables

Vite exposes only variables prefixed with `VITE_` to the browser, and their values are **embedded in the public JavaScript bundle**. Never put secrets, API keys or admin credentials in them.

| Variable | Required | Purpose | Example |
|---|---|---|---|
| `VITE_API_BASE_URL` | Yes | Backend origin, **without** a trailing slash and **without** `/api/v1` (the app adds the prefix). | `https://api.example.com` |
| `VITE_KYC_DEMO` | No | `true` turns on the simulated KYC demo at `/demo/kyc`, in `npm run dev` only. Production builds ignore it. See [KYC demo mode](#kyc-demo-mode). | `true` |

- `.env.example` is the only committed env file. It points at the provided development backend. `.env`, `.env.local` and every other `.env.*` file are git-ignored.
- `npm run build` **fails** if `VITE_API_BASE_URL` is missing or is not an absolute `http(s)` URL (checked in `vite.config.ts`). This stops a broken build from being deployed.
- The API URL is read in one place, `src/config/env.ts`. No feature code contains a backend URL.

## Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Type-checks (`tsc -b`) and builds for production into `dist/` |
| `npm run preview` | Serves the production build from `dist/` locally (port 4173) |
| `npm run typecheck` | TypeScript check only |
| `npm run lint` | Oxlint |

## Project structure

```
src/
  api/            Axios client (auth header, 401 handling) and error normalisation
  app/            Router, 404 and route error pages, dev-only design system gallery
  components/     Shared components (Logo, PageHeader)
    ui/           Design system: Button, inputs, Select, Modal, Tabs, DataTable,
                  Pagination, Badge, Amount, states (Loading/Empty/Error/Alert)
  config/         Environment configuration (VITE_API_BASE_URL)
  features/       One folder per product area; each has api.ts, normalise.ts
                  (tolerant response readers), types.ts, components/ and pages/
    auth/ onboarding/ dashboard/ wallets/ beneficiaries/ splitRules/
    transactions/ settings/ notifications/
  hooks/          useResource (load/reload/setData), useDebouncedValue, useDocumentTitle
  layouts/        AppLayout (signed-in shell) and AuthLayout
  types/          Shared types (ApiError)
  utils/          Money (kobo/naira), token storage, JSON readers, pagination, cn
tests/e2e/        Mocked Playwright UI suites (see Testing)
vercel.json       Vercel build, SPA rewrites and security headers
```

## API integration

- **Base URL:** `VITE_API_BASE_URL` + `/api/v1`. The Swagger UI for the development backend is at `<VITE_API_BASE_URL>/docs`.
- **Client:** `src/api/client.ts` exports one Axios instance. Feature modules call relative paths (`apiClient.get('/wallets')`).
- **Authentication:** bearer JWT. After sign in, the access token is kept in `localStorage` if the customer chose "Remember me", otherwise in `sessionStorage`. The request interceptor adds `Authorization: Bearer <token>`. The short-lived setup token used between email verification and password creation stays in memory only.
- **401 handling:** any 401 on a request made with the session token clears the session and sends the customer to sign in, with a "session expired" message. The password-change call opts out with `skipUnauthorizedHandler`, because a 401 there means a wrong current password. A successful password change replaces the token in the same storage.
- **Errors:** every failure becomes an `ApiError` (`status`, `code`, `message`). Screens map known backend codes (e.g. `DESTINATION_HAS_RULE`, `NAME_LOCKED`, `INVALID_PHONE`) to friendly messages.
- **Money:** the API works in **kobo** (integers). `src/utils/money.ts` converts at the edges (`formatNaira`, and `nairaToKobo` with string maths, no floating point).
- **Dates:** the backend works in Lagos time (WAT, UTC+1). Date filters, "today" and displayed dates use `Africa/Lagos` (`src/features/dashboard/dates.ts`).
- **Undocumented responses:** Swagger documents request bodies but almost no response schemas. Each feature's `normalise.ts` reads responses tolerantly, and a missing field shows as "Not provided". Values are never invented.

## Testing

There are **no unit tests** and no test dependencies in `package.json`. The UI is covered by Playwright scripts in `tests/e2e/`. They need Playwright and axe-core, which you install **without saving** them to the project:

```bash
npm install --no-save playwright axe-core
npx playwright install chromium
npm run dev                         # in one terminal (uses VITE_API_BASE_URL from .env.local)
node tests/e2e/run-all.cjs          # in another terminal: every suite
node tests/e2e/run-all.cjs wallets  # or named suites
BASE_URL=http://localhost:4173 node tests/e2e/run-all.cjs full-app-sweep   # against `npm run preview`
```

Suites: `auth`, `kyc-onboarding`, `dashboard`, `wallets`, `beneficiaries`, `split-rules`, `transactions`, `settings-notifications` and `full-app-sweep`. The sweep covers every route at 1440 px and 375 px, route guards, keyboard navigation, axe-core WCAG 2.2 AA checks, horizontal overflow, Lagos dates and kobo formatting. Screenshots go to `tests/e2e/screenshots/` (git-ignored).

> **These are mocked tests.** Every request to `${VITE_API_BASE_URL}/api/v1/**` is answered by `page.route` with sample data, so the dev server must use the same `VITE_API_BASE_URL` the suites expect (the default from `.env.example`, or set the variable for both). They prove UI behaviour, validation, request shapes and error handling against the documented contract. They **do not** prove live integration. There is no live integration test suite. Verify against the real backend manually, using a test account (see `docs/DEMO.md`).

## KYC demo mode

A **simulated** walkthrough of the KYC journey (profile, identity, liveness, completion) for recording a demo. It exists because the development API offers no sandbox or test identities, so genuine KYC cannot be completed without a real identity.

**It is not identity verification.** Nothing is checked, nothing is sent to the PaySplit API or Dojah, and no account becomes verified.

How to run it locally:

```bash
echo "VITE_KYC_DEMO=true" >> .env.local   # alongside VITE_API_BASE_URL
npm run dev
# open http://localhost:5173/demo/kyc
```

To turn it off, remove the line, or set it to anything other than `true`, and restart `npm run dev`.

Use the **Demo outcome** menu to play a run where every step succeeds, where identity fails once with a name mismatch, or where the selfie fails once with no face found. The full happy path takes about a minute.

Safeguards:

- **Off by default, and never in a build.** The route only exists when the dev server runs with `VITE_KYC_DEMO=true`. `import.meta.env.DEV` is false in every `vite build`, so production bundles contain no demo code even if the flag is set on the host.
- **Isolated.**
  - The page lives in `src/features/kycDemo/` and is mounted outside the auth provider.
  - It never imports the API client, the real KYC service, auth or token storage. State is held in React memory only.
- **Fictional data, read-only.** The data is "Ada Demo", a fictional phone number and an all-zero NIN or BVN. Real identity numbers cannot be typed in, and the camera is never opened.
- **Labelled throughout.**
  - A fixed "DEMO MODE" banner appears on every screen, and "Simulated" tags appear on each step.
  - The last screen says the real account is not verified.
- **Cannot unlock anything.** Real KYC status still comes only from `GET /kyc/status`, and the backend enforces `KYC_REQUIRED` on money actions.

`tests/e2e/kyc-demo.cjs` proves these safeguards. It needs a second dev server with the flag:

```bash
npm run dev                                       # terminal 1, port 5173, flag off
VITE_KYC_DEMO=true npm run dev -- --port 5174     # terminal 2, port 5174, flag on
node tests/e2e/kyc-demo.cjs                       # terminal 3
```

It checks the following:

- No request reaches the API, and nothing is stored, during any demo run.
- The demo's import graph excludes the API, auth and token code.
- The real KYC, auth and API files are unchanged.
- Both production builds, with and without the flag, contain no demo code.
- `/demo/kyc` doesn't exist without the flag.
- After the demo, the real app in the same browser still shows KYC not started and keeps moving money locked.

## Deployment (Vercel)

`vercel.json` holds the build settings, so a Vercel project needs only the environment variable:

| Setting | Value |
|---|---|
| Framework preset | Vite |
| Root directory | repository root |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js version | 22.x (or newer, matching `engines`) |
| Environment variable | `VITE_API_BASE_URL` = backend origin, set for Production and Preview |

- **SPA routing:** `vercel.json` rewrites every path except `/assets/*` to `/index.html`, so direct links and page refreshes on routes like `/split-rules/123` work. A missing asset still returns 404 instead of the HTML page.
- **Headers:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, a `Permissions-Policy` that allows the camera only for this site (used by the selfie step), and long-term caching for the hashed files in `/assets`.
- **Changing the API URL needs a redeploy**, because Vite embeds it at build time.

**Backend requirements outside this repository**

- The backend's **CORS** settings must allow the Vercel origin(s) (production domain and, if used, preview domains) for `GET, POST, PUT, PATCH, DELETE`, with the `Authorization` and `Content-Type` request headers. `Content-Disposition` must be exposed if CSV exports should keep the server's filename. This could not be verified from this repository.
- Production should use a production backend URL served over HTTPS.

## Known limitations and API discrepancies

- **Live API not verified end to end.** The development backend is reachable for public reads (`/api/v1/health`, `/api/v1/categories`, `/api/v1/kyc/countries`), but authenticated flows were tested only against mocks.
- **Split rule priority:** the PRD says 1–10, the API accepts 1–100. The UI follows the API.
- **Percentage basis:** the create-rule DTO says "percent of salary", the split-run endpoint says "current balance", and the PRD says the confirmed salary. The UI does not state a basis.
- **Draft rules:** the PRD mentions drafts before KYC, but the API has only `active` and `paused`. The UI says rules can be set up before approval but only run after approval and a confirmed salary credit.
- **Run Now:** `POST /split-runs` runs immediately and there is no preview endpoint, so "Run Now" with a preview is not implemented. Split-run history (`GET /split-runs`) is also not shown.
- **Setup checklist:** `GET /setup/progress` drives the onboarding progress ring only. The 4-step setup checklist modal from the design is not built. Each step is available from its own page (income under Settings).
- **Notifications:** there is no unread-count endpoint. The bell reads `unreadCount` from `GET /notifications?limit=1`, and refreshes on page load and tab focus (no polling or push).
- **Security notes:** a token in `localStorage` ("Remember me") can be read by any script on the page. httpOnly cookies would need backend changes. There is no two-factor authentication or session/device management, because the API has none. There is no Content-Security-Policy yet: it needs the final API origin.
- **Bundle:** one JavaScript chunk of about 671 kB (about 199 kB gzipped). Vite warns above 500 kB. Route-level code splitting is a possible follow-up, not done here.
- Email address and the KYC country cannot be changed in the app.

## Further documentation

- [`docs/DEMO.md`](docs/DEMO.md): a 3–5 minute product demonstration script
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): frontend architecture and main technical decisions
- 

## Demo Video

- Watch the PaySplit project walkthrough:
https://drive.google.com/file/d/1LlMNZrdyhdmjHKyPnlxiKMp53PjrGdLO/view?usp=drivesdk

