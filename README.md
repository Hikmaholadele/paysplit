# PaySplit

PaySplit – Automated Salary Allocation Platform.

This is the customer-facing web app for PaySplit. It automatically distributes a user's confirmed salary into savings wallets and beneficiary transfers, based on split rules the user configures. The app consumes the existing PaySplit backend API; it does not include its own backend.

## Tech stack

- [React 19](https://react.dev) with TypeScript
- [Vite](https://vite.dev) for the dev server and build
- [Tailwind CSS v4](https://tailwindcss.com) for styling
- [React Router](https://reactrouter.com) for routing
- [Axios](https://axios-http.com) for HTTP requests
- [Lucide React](https://lucide.dev) for icons
- [Oxlint](https://oxc.rs/docs/guide/usage/linter) for linting

## Requirements

- Node.js 20.19+ or 22.12+ (developed on Node 22)
- npm 10+

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file
cp .env.example .env.local

# 3. Start the dev server (http://localhost:5173)
npm run dev
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload. |
| `npm run build` | Type-checks the project, then builds for production into `dist/`. |
| `npm run preview` | Serves the production build locally. |
| `npm run typecheck` | Runs the TypeScript compiler without emitting files. |
| `npm run lint` | Lints the source code with Oxlint. |

## Environment variables

Vite only exposes variables prefixed with `VITE_` to the browser. Never put secrets in these files: everything in them ends up in the client bundle.

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Backend origin without a trailing slash and without `/api/v1`, e.g. `https://paysplit-be-dev-14573850302.europe-west1.run.app`. |

`.env.example` is committed as a template. `.env.local` and other `.env*` files are git-ignored.

The API documentation (Swagger) for the development backend is at `<VITE_API_BASE_URL>/docs`.

## API client

`src/api/client.ts` exports a single Axios instance, `apiClient`:

- Its base URL is `VITE_API_BASE_URL` + `/api/v1`, so feature code calls relative paths such as `apiClient.get('/wallets')`.
- It attaches `Authorization: Bearer <token>` automatically when an access token is stored (see `src/utils/tokenStorage.ts`).
- It rejects with a normalised `ApiError` (`status`, `code`, `message`, `details`) from `src/types/api.ts`, so screens never handle raw Axios errors.
- `setUnauthorizedHandler()` lets the app react to any `401` response, for example by clearing the session and redirecting to sign in.

All amounts from the backend are in **kobo** (integers). Use `formatNaira()` and `nairaToKobo()` from `src/utils/money.ts` to convert at the edges.

## Project structure

```
src/
  api/            Axios client and error normalisation
  app/            Router, 404 and route error pages
  components/     Shared components (Logo, PageHeader, placeholders)
    ui/           Basic UI building blocks (Button, Card, Badge)
  config/         Environment configuration
  features/       One folder per product feature (pages, components,
                  hooks and API calls for that feature live together)
    auth/  onboarding/  dashboard/  wallets/  beneficiaries/
    split-rules/  transactions/  notifications/  settings/
  hooks/          Shared React hooks
  layouts/        AppLayout (signed in) and AuthLayout (signed out)
  types/          Shared TypeScript types
  utils/          Helpers (money formatting, token storage, class names)
  index.css       Tailwind entry and theme colours
  main.tsx        App entry point
```

Feature folders are empty for now. Each feature is added in its own task and replaces its placeholder route in `src/app/router.tsx`.

## Styling

Colours are defined as semantic Tailwind theme variables in `src/index.css` (`primary`, `canvas`, `surface`, `border`, `ink`, `muted`, `success`, `danger`). They follow the PaySplit design direction (bright blue actions, light grey background, white rounded cards, green for success, red for outgoing or failed items) and currently map to Tailwind's default palette. Replace them with the exact values from the Figma style guide when those are confirmed.

## Current status

Project setup only. The app shell, navigation and placeholder screens are in place; authentication, KYC, dashboard, wallets, beneficiaries, split rules and transactions are not implemented yet.
