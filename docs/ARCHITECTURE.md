# Frontend architecture

## Overview

```
Browser ──> React app (Vite build, static files on Vercel)
              │  React Router: AuthRoot → RequireGuest / RequireAuth → layouts → pages
              │  Feature modules: api.ts → apiClient (Axios) ──HTTPS + Bearer JWT──> PaySplit API /api/v1
              └  Shared UI kit, hooks and utils
```

The app is a static single-page application with no server of its own. All data comes from the PaySplit backend.

## Routing and access control

- `src/app/router.tsx` defines every route.
- `RequireGuest` wraps the sign-in pages, and `RequireAuth` wraps everything else. A signed-out visit to a protected route redirects to `/login` and remembers the page.
- Signed-in pages render inside `AppLayout`: top navigation, notification bell, account menu, and a mobile menu.
- List state (filters, tabs, page numbers) is kept in the URL, so refreshes, shared links and the back button keep it.
- On Vercel, `vercel.json` rewrites deep links to `index.html`.

## Data layer

- **One Axios instance** (`src/api/client.ts`):
  - adds the bearer token;
  - normalises every error to `ApiError`;
  - calls a registered handler on a 401 from the session token, which clears the session and redirects to sign in.
- **Per-feature `api.ts`** files are thin functions, one per endpoint, with comments naming the endpoint.
- **Per-feature `normalise.ts`** files read the responses. Swagger documents request bodies but not responses, so readers check several plausible field names and envelopes (`data`, `items`, `meta`) and return `null` for anything missing. The UI then shows "Not provided" instead of inventing data.
- **`useResource(load)`** handles loading, error, `reload` and `setData` without a query library. A screen updates only after the API confirms a change, never optimistically. That matters for money and preferences.
- **Small shared stores** (`useSyncExternalStore`) hold the bell's unread count and the header avatar. They are in memory only and reset on sign out.

## Money, dates and identifiers

- **Money.** The API uses integer kobo. Input is parsed with string maths (`nairaToKobo`) and output is formatted with `Intl.NumberFormat('en-NG')`.
- **Dates.** The backend works in Lagos time. Date filters, "today" and every displayed date use `Africa/Lagos`, whatever the device's time zone.
- **Account numbers.** These are masked to the last four digits wherever they are shown, and full numbers are never put in URLs.

## Security decisions

| Topic | Decision |
|---|---|
| Access token | `localStorage` only with "Remember me", otherwise `sessionStorage`. It is never logged and never in URLs. Replaced after a password change. |
| Setup token | Held in memory between email verification and password creation. |
| Passwords and OTP codes | Held in component state only, and cleared after success. They are never stored, logged or put in URLs. |
| KYC data (BVN, NIN, documents, selfie) | Sent directly to the API. Never stored, cached, logged or put in URLs. Previews use object URLs that are revoked afterwards. |
| Profile photo | Validated (type and 5 MB limit) before upload. Kept in memory only. Shown only from `http(s)` URLs. |
| Notification links | Only a whitelist of internal routes can be opened. External URLs are ignored. |
| Configuration | `VITE_API_BASE_URL` is the only setting, and the build fails without it. No secrets are in the client. |
| Logging | No `console` calls in application code. |

## UI and accessibility

- **Design system.** The shared components are in `src/components/ui`, with design tokens in `src/index.css` (Tailwind v4 `@theme`). Colours were adjusted to meet WCAG AA contrast.
- **Forms.** Every control has a label. Errors are linked with `aria-describedby` and announced, and validation mirrors the backend's documented rules.
- **Dialogs.** These use the native `<dialog>`, with focus moved in and returned on close. Tabs support arrow-key navigation, and there are skip links and visible focus outlines.
- **Mobile.** Layouts are responsive down to 375 px. Tables become lists on small screens.

## Testing strategy

- Mocked Playwright suites live in `tests/e2e`, one per feature plus a full-app sweep. They check UI behaviour, validation, request payloads, error and retry paths, and accessibility (axe-core, WCAG 2.2 AA) at desktop and mobile widths.
- These tests do not cover live integration. Real request and response shapes are verified manually against the backend with demo accounts.

## Main trade-offs

- **No query, form or validation libraries.** The stack is fixed for a two-day assessment. Custom hooks cover the needs and keep the bundle and the concepts small.
- **No route-level code splitting yet.** The bundle is one chunk (about 199 kB gzipped). Splitting by route is the next optimisation if load time on slow networks becomes a concern.
- **The API wins over the PRD.** Where the API and PRD disagree (rule priority range, percentage basis, draft rules, Run Now preview), the UI follows the API and the README records the gap.
