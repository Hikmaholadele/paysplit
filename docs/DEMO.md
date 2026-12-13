# PaySplit demo guide (3–5 minutes)

This walkthrough uses the **real backend**. Do not stage fake transactions or balances. If a step needs data that the demo account does not have, show the empty state and explain what fills it.

## Before the demo

| Need | Why |
|---|---|
| Deployed app (or `npm run dev`) with `VITE_API_BASE_URL` set to the backend | Every screen loads live data |
| Backend CORS allows the app's origin | Otherwise every request fails in the browser |
| **Account A, KYC approved**, with a salary account issued, at least one salary credit already received, and a wallet, a beneficiary and a split rule | Steps 3 to 8 show real balances, history and CSV rows |
| A fresh email inbox you can open during the demo | Step 1 sends a real 6-digit code |
| Optional: Account B, new and not yet verified | Shows the KYC flow and the locked states without waiting for review |

Salary credits come only from the backend. Its `POST /salary-account/simulate-credit` endpoint is marked dev/QA only and is **not** part of this app. If a QA team uses it to prepare Account A, say so in the demo: do not present those credits as real salary.

## Script

**1. Sign up and authentication (45 s). Needs: backend, email inbox.**
Open `/signup` and enter a name and email. Enter the emailed 6-digit code on `/verify-email` (show the resend countdown). Set a password and point out the live requirements checklist. You land on `/welcome`. Mention: the setup token stays in memory only. "Remember me" decides between localStorage and sessionStorage. Sign out ends every session.

**2. KYC and onboarding (45 s). Needs: Account B; approval needs backend review.**
On `/onboarding`: step 1, country and phone. Step 2, BVN/NIN (Nigeria) or document upload. Step 3, selfie liveness with the camera or an upload. Show the progress ring and status panel. Identity numbers and images are sent once and never stored by the app. Then switch to Account A.

**3. Dashboard (30 s). Needs: Account A (approved, credited).**
Balance and total salary received (kobo shown as naira), split allocation, wallets, the cash-flow chart (switch 9 months, 6 months, 30 days), upcoming salary from the saved income, recent activity. Mention that the payday is an estimate, not a confirmation.

**4. Create a wallet (20 s). Needs: Account A.**
Destinations → Create wallet: name, category, colour, optional target. Open it to show the empty history and the "Move to salary account" action.

**5. Add a beneficiary (30 s). Needs: a real bank account you may show.**
Destinations → Add beneficiary: pick a bank, enter a 10-digit account number, and the account name is resolved by the bank lookup. Save. Point out the masked account number (`•••• 1234`) and the pause/resume action.

**6. Create and review a split rule (40 s). Needs: Account A with salary income saved.**
Split Rules → Add new rule. Step through details (name, priority), destination, and allocation (fixed amount or percentage), then review and create. Show the allocation summary bar and the remainder. Mention that rules check against the monthly salary set in Settings → Salary income, and that splits run only after a confirmed salary credit. There is no "Run Now", because the API runs a split immediately with no preview.

**7. Transactions and CSV export (30 s). Needs: Account A with history.**
Filter by type, direction and status, search, set a Lagos date range, and show that the filters live in the URL. Open a receipt and click Print. Back on the list, Export CSV downloads the same filters, up to 5,000 rows.

**8. Profile and notification settings (30 s). Needs: Account A.**
Settings → Profile: names are locked after KYC, the phone can change, upload a photo (preview, then progress) and the header avatar updates. Notification preferences: only email is delivered today, push and SMS are saved for later, and Save sends only the changes. Click the bell to open the notification centre and mark one notification as read: the badge count updates after the API confirms.

## Architecture in one minute (for the presentation)

- **Feature folders.** Each product area (`src/features/*`) owns its API calls, response readers, types, components and pages. Shared UI lives in `components/ui`.
- **One API client.** Axios adds the bearer token, turns every failure into one `ApiError`, and signs the user out on a 401 from an expired session.
- **Tolerant response readers.** Swagger has almost no response schemas, so `normalise.ts` per feature reads fields defensively and never invents values. Where the PRD and API disagree, the UI follows the API, and the README documents each discrepancy.
- **Kept small.** The stack is React state plus small hooks (`useResource`), with no query, form or validation libraries. Filters and pagination live in the URL, so links and refreshes keep state.
- **Accessibility and mobile first.** Real labels and errors on every input, dialogs with focus management, keyboard tabs, and visible focus. axe-core WCAG 2.2 AA checks run on every screen at 1440 px and 375 px.
- **Security.** Tokens are not logged. Passwords, codes and KYC data are never persisted or put in URLs. Account numbers are masked. Photos stay in memory only. The build fails without an API URL.
- **Testing.** Mocked Playwright suites cover every feature (UI behaviour and request shapes). Live integration is checked manually with demo accounts.

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for more detail.
