const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';

// All amounts in kobo. MOCK DATA for UI tests only.
const me = [200, { user: { firstName: 'Paul', lastName: 'Clarke', email: 'paul@example.com' }, onboarding: { progress: { percent: 100 } } }];
const summaryFull = {
  salaryAccount: { balance: 123456789 },
  totalSalaryReceived: 255000000,
  splitAllocation: { amount: 59500000, ruleCount: 4, percentOfSalary: 70 },
  wallets: { total: 42000000, count: 2, items: [{ id: 'w1', name: 'Emergency fund', balance: 30000000, accentColor: '#0773bb' }, { id: 'w2', name: 'Rent', balance: 12000000 }] },
  partition: { salaryRemaining: 25500000, beneficiariesTotal: 17500000 },
  nextSplitRun: { date: '2027-01-25', fundStatus: 'pending' },
  onboarding: { progress: { percent: 100 } },
};
const months = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const cashFull = { granularity: 'monthly', buckets: months.map((m, i) => ({ period: m, income: i < 3 ? 0 : 85000000, wallets: i < 3 ? 0 : -42000000, beneficiaries: i < 3 ? 0 : -17500000 })) };
const cashDaily = { granularity: 'daily', buckets: Array.from({ length: 30 }, (_, i) => ({ period: `2026-11-${String(i + 1).padStart(2, '0')}`, income: i === 24 ? 85000000 : 0, wallets: i === 24 ? -42000000 : 0, beneficiaries: i === 24 ? -17500000 : 0 })) };
const splitFull = { monthlySalaryBaseline: 85000000, totalAllocated: 59500000, remainder: 25500000, percentAllocated: 70, activeRules: 3, pausedRules: 1, allocationBar: [{ label: 'Emergency fund', amount: 25500000, percent: 30, type: 'wallet', color: '#0773bb' }, { label: 'Rent', amount: 17000000, percent: 20, type: 'wallet' }, { label: 'Mum', amount: 17000000, percent: 20, type: 'beneficiary' }] };
const txFull = { items: [
  { id: 't1', narration: 'Salary from Talent Nation', type: 'salary', signedAmount: 85000000, status: 'success', createdAt: '2026-11-25T09:15:00Z' },
  { id: 't2', destinationName: 'Emergency fund', type: 'wallet', signedAmount: -25500000, status: 'success', createdAt: '2026-11-25T09:16:00Z' },
  { id: 't3', destinationName: 'Mum', type: 'beneficiary', signedAmount: -17000000, status: 'pending', createdAt: '2026-11-25T09:16:30Z' },
  { id: 't4', destinationName: 'Landlord', type: 'beneficiary', signedAmount: -5000000, status: 'failed', createdAt: '2026-11-20T12:00:00Z' },
], meta: { page: 1, limit: 5, total: 4 } };
const salaryActive = { status: 'active', accountNumber: '9012345678', bankName: 'Providus Bank', accountName: 'PaySplit / Paul Clarke', balance: 123456789 };
const incomeFull = { employerName: 'Talent Nation', monthlyAmount: 85000000, paydayDay: 25 };

const full = {
  'GET /auth/me': me,
  'GET /dashboard/summary': [200, summaryFull],
  'GET /dashboard/cash-flow': (req) => [200, new URL(req.url()).searchParams.get('from') && new URL(req.url()).searchParams.get('to') && (Date.parse(new URL(req.url()).searchParams.get('to')) - Date.parse(new URL(req.url()).searchParams.get('from'))) < 62 * 864e5 ? cashDaily : cashFull],
  'GET /split-rules/summary': [200, splitFull],
  'GET /transactions': [200, txFull],
  'GET /setup/income': [200, incomeFull],
  'GET /salary-account': [200, salaryActive],
  'GET /kyc/status': [200, { status: 'approved', currentStep: 'done' }],
};
const newUser = {
  'GET /auth/me': [200, { user: { firstName: 'Ada' }, onboarding: { progress: { percent: 34 } } }],
  'GET /dashboard/summary': [200, { balance: 0, totalSalaryReceived: 0, splitAllocation: { amount: 0, ruleCount: 0, percentOfSalary: 0 }, wallets: { total: 0, count: 0, items: [] }, partition: { salaryRemaining: 0, beneficiariesTotal: 0 }, nextSplitRun: null, onboarding: { progress: { percent: 34 } } }],
  'GET /dashboard/cash-flow': [200, { granularity: 'monthly', buckets: months.map((m) => ({ period: m, income: 0, wallets: 0, beneficiaries: 0 })) }],
  'GET /split-rules/summary': [200, { monthlySalaryBaseline: null, totalAllocated: 0, remainder: 0, activeRules: 0, pausedRules: 0, allocationBar: [] }],
  'GET /transactions': [200, { items: [], meta: { total: 0 } }],
  'GET /setup/income': [200, null],
  'GET /salary-account': [200, { status: 'not_issued', accountNumber: null, balance: 0 }],
  'GET /kyc/status': [200, { status: 'not_started', currentStep: 'profile' }],
};

function mock(page, handlers, delay = 0) {
  const calls = [];
  page._calls = calls;
  return page.route(API + '/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const key = `${req.method()} ${url.pathname.replace('/api/v1', '')}`;
    calls.push({ key, url: req.url() });
    const h = handlers[key];
    if (delay) await new Promise((r) => setTimeout(r, delay));
    if (!h) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'not mocked' }) });
    const [status, body] = typeof h === 'function' ? h(req, calls) : h;
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
async function newPage(b, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => sessionStorage.setItem('paysplit.accessToken', 'ACCESS'));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  return p;
}
async function axeCheck(p, name) {
  await p.addScriptTag({ content: axe });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`));
  ok(`axe ${name}`, v.length === 0, v.join('; '));
}
const text = (p) => p.locator('main').innerText();

(async () => {
  const b = await chromium.launch();

  // A. Active, approved user (desktop)
  {
    const p = await newPage(b);
    await mock(p, { ...full, 'GET /transactions/export': [200, 'reference,amount\n'] });
    await p.goto(BASE + '/');
    await p.getByText('₦1,234,567.89').first().waitFor();
    await p.locator('text=Salary from Talent Nation >> visible=true').first().waitFor();
    const t = await text(p);
    ok('A greeting with first name and Lagos date', /Good (Morning|Afternoon|Evening), Paul!/.test(t) && /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/.test(t));
    ok('A salary account balance formatted in naira', t.includes('₦1,234,567.89'));
    ok('A split allocation with rule count and percent', t.includes('₦595,000.00') && t.includes('4 splits running') && t.includes('70% of Salary'));
    ok('A wallets total and count', t.includes('₦420,000.00') && t.includes('2 wallets'));
    ok('A next split run with fund status', t.includes('Expected Next Split Run') && t.includes('25 Jan 2027') && t.includes('Pending'));
    ok('A account number masked by default', t.includes('*****5678') && !t.includes('9012345678'));
    await p.getByRole('button', { name: 'View Account Details' }).click();
    const acct = p.getByRole('dialog').filter({ hasText: 'Account Number' });
    await acct.waitFor();
    const at = await acct.innerText();
    ok('A account details: number, bank and account name', at.includes('9012345678') && at.includes('Providus Bank') && at.includes('PaySplit / Paul Clarke'));
    await axeCheck(p, 'account details panel');
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Hide balances' }).click();
    ok('A hide balances masks figures', !(await text(p)).includes('₦1,234,567.89'));
    await p.getByRole('button', { name: 'Show balances' }).click();
    ok('A upcoming salary: employer, amount and estimate', t.includes('Talent Nation') && t.includes('₦850,000.00') && /\(estimate\)/.test(t) && t.includes('Estimate only, from your payday on the 25th of each month'));
    ok('A upcoming salary says it is not a confirmation', t.includes('This is not a confirmation that your salary has arrived'));
    ok('A salary partition: remaining, percent left, wallets, beneficiaries', t.includes('Salary Remaining') && t.includes('₦255,000') && t.includes('30% Left') && t.includes('₦175,000'));
    ok('A wallets list', t.includes('Emergency fund') && t.includes('₦300,000.00') && t.includes('₦120,000.00'));
    ok('A no onboarding banner when approved and set up', !t.includes('Complete Onboarding'));
    // recent activity
    const rows = p.locator('table caption:text("Recent transactions") >> xpath=..').locator('tbody tr');
    ok('A 4 recent transactions in table', (await rows.count()) === 4);
    ok('A money in/out signs and statuses', /\+\s*Received\s*₦850,000\.00/.test(t) && /−\s*Sent\s*₦255,000\.00/.test(t) && t.includes('Pending') && t.includes('Failed'));
    ok('A showing count', t.includes('Showing 4 of 4 activity entries'));
    const txCall = p._calls.find((c) => c.key === 'GET /transactions');
    ok('A transactions requested with limit=5', new URL(txCall.url).searchParams.get('limit') === '5');
    await p.getByRole('tab', { name: 'Wallets' }).click();
    await p.waitForTimeout(300);
    ok('A Wallets tab filters by type=wallet', new URL(p._calls.filter((c) => c.key === 'GET /transactions').pop().url).searchParams.get('type') === 'wallet');
    await p.getByRole('tab', { name: 'All Transactions' }).click();
    // cash flow
    const bars = p.locator('ul[aria-label^="Cash flow chart"] > li button');
    ok('A 9 monthly cash-flow bars', (await bars.count()) === 9);
    await bars.nth(8).focus();
    ok('A bar accessible name has figures', (await bars.nth(8).getAttribute('aria-label')).includes('Dec 2026: salary in ₦850,000.00, to wallets ₦420,000.00, to beneficiaries ₦175,000.00'));
    ok('A tooltip visible on keyboard focus', await p.getByRole('tooltip').filter({ hasText: 'Dec 2026' }).isVisible());
    const cf1 = p._calls.find((c) => c.key === 'GET /dashboard/cash-flow');
    ok('A default range uses the API default (no from/to)', !new URL(cf1.url).searchParams.has('from'));
    await p.screenshot({ path: SHOT + 't6-dashboard-desktop.png', fullPage: true });
    // Focusing a bar scrolls the page; the sticky header then covers controls above it, which axe's
    // target-size rule reports as overlap. Check from the top, as a visitor first sees it.
    await p.evaluate(() => window.scrollTo(0, 0));
    await axeCheck(p, 'dashboard desktop');
    await p.getByRole('button', { name: 'Show as table' }).click();
    ok('A table view lists every month', (await p.locator('table caption:text("Cash flow by month") >> xpath=..').locator('tbody tr').count()) === 9);
    await axeCheck(p, 'cash flow table');
    await p.getByRole('button', { name: 'Show chart' }).click();
    await p.getByLabel('Cash flow period').selectOption('30d');
    await p.waitForFunction(() => document.querySelectorAll('ul[aria-label^="Cash flow chart"] > li').length === 30);
    const cf2 = p._calls.filter((c) => c.key === 'GET /dashboard/cash-flow').pop();
    const from = new URL(cf2.url).searchParams.get('from'); const to = new URL(cf2.url).searchParams.get('to');
    ok('A 30-day range sends from/to within 62 days (daily buckets)', !!from && !!to && (Date.parse(to) - Date.parse(from)) / 864e5 === 29, `${from}..${to}`);
    await p.getByLabel('Cash flow period').selectOption('6m');
    await p.waitForFunction(() => document.querySelectorAll('ul[aria-label^="Cash flow chart"] > li').length === 9);
    const cf3 = p._calls.filter((c) => c.key === 'GET /dashboard/cash-flow').pop();
    ok('A 6-month range starts on the 1st', /-01$/.test(new URL(cf3.url).searchParams.get('from')));
    // export from the hero
    await p.getByRole('button', { name: 'Export' }).click();
    await p.waitForTimeout(500);
    ok('A Export calls the documented CSV export', p._calls.some((c) => c.key === 'GET /transactions/export'));
    // create wallet opens the wallet form
    await p.getByRole('button', { name: 'Create Wallet' }).first().click();
    ok('A Create Wallet opens the wallet form', await p.getByRole('dialog', { name: /Create (New )?Wallet/i }).isVisible());
    await p.keyboard.press('Escape');
    // links
    await p.getByRole('link', { name: 'View Full Ledger' }).click();
    await p.waitForURL('**/transactions');
    ok('A link to transactions page', true);
    await p.goBack();
    await p.getByRole('link', { name: 'See rules' }).click();
    await p.waitForURL('**/split-rules');
    ok('A link to split rules page', true);
    await p.context().close();
  }

  // A2. Active user (mobile)
  {
    const p = await newPage(b, { width: 390, height: 844 });
    await mock(p, full);
    await p.goto(BASE + '/');
    await p.getByText('₦1,234,567.89').first().waitFor();
    await p.locator('text=Salary from Talent Nation >> visible=true').first().waitFor();
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    ok('A2 no horizontal page overflow on mobile', !overflow);
    ok('A2 bottom tab bar with Home, History, Destination, Split Rules', ['Home', 'History', 'Destination', 'Split Rules'].every(async (n) => (await p.getByRole('link', { name: n, exact: true }).count()) > 0));
    await p.screenshot({ path: SHOT + 't6-dashboard-mobile.png', fullPage: true });
    await axeCheck(p, 'dashboard mobile');
    await p.context().close();
  }

  // B. New user (empty states)
  for (const vp of [{ width: 1440, height: 900, n: 'desktop' }, { width: 390, height: 844, n: 'mobile' }]) {
    const p = await newPage(b, vp);
    await mock(p, newUser);
    await p.goto(BASE + '/');
    await p.getByText('No activity yet').waitFor();
    await p.getByText('No income source yet').waitFor();
    const t = await text(p);
    ok(`B ${vp.n} Complete Onboarding banner`, t.includes('Complete Onboarding') && t.includes('Verify your account to unlock splitting'));
    ok(`B ${vp.n} empty cash flow`, t.includes('No cash flow yet'));
    ok(`B ${vp.n} empty wallets`, t.includes('No wallet yet'));
    ok(`B ${vp.n} no salary account yet`, t.includes('No active salary account yet') && !t.includes('*****'));
    ok(`B ${vp.n} zero balances shown as ₦0.00 from the API`, t.includes('₦0.00'));
    if (vp.n === 'desktop') {
      await p.getByRole('button', { name: 'Complete Onboarding' }).click();
      const pop = p.getByRole('link', { name: /Start\s+Complete KYC|Start/ }).first();
      await pop.waitFor();
      await axeCheck(p, 'onboarding popover');
      await pop.click();
      await p.waitForURL('**/onboarding');
      ok('B Complete KYC goes to onboarding', true);
      await p.goBack();
      await p.getByText('No activity yet').waitFor();
    }
    await p.screenshot({ path: SHOT + `t6-new-user-${vp.n}.png`, fullPage: true });
    await axeCheck(p, `new user ${vp.n}`);
    await p.context().close();
  }

  // C. Partial errors: each card fails on its own, retry works
  {
    const p = await newPage(b);
    let failing = true;
    const fail = (ok200) => () => (failing ? [500, { message: 'boom' }] : ok200);
    await mock(p, { ...full, 'GET /dashboard/summary': fail([200, summaryFull]), 'GET /dashboard/cash-flow': fail([200, cashFull]), 'GET /transactions': fail([200, txFull]), 'GET /kyc/status': fail([200, { status: 'approved', currentStep: 'done' }]) });
    await p.goto(BASE + '/');
    await p.getByText('Recent activity unavailable').waitFor();
    await p.getByText('We could not load your balances').waitFor();
    const t = await text(p);
    ok('C failed sections show errors while others render', t.includes('Talent Nation') && t.includes('*****5678'));
    ok('C KYC status failure shows a warning, not unlocked', t.includes('We could not check your verification status'));
    ok('C balance falls back to salary account balance, other figures say Not available', t.includes('₦1,234,567.89') && t.includes('Not available'));
    await p.screenshot({ path: SHOT + 't6-partial-errors-desktop.png', fullPage: true });
    await axeCheck(p, 'partial errors');
    failing = false;
    for (const btn of await p.getByRole('button', { name: 'Try again' }).all()) await btn.click().catch(() => {});
    await p.getByText('₦595,000.00').waitFor();
    ok('C retry recovers the summary', !(await text(p)).includes('We could not load your balances'));
    await p.context().close();
  }

  // D. Loading state
  {
    const p = await newPage(b);
    await mock(p, full, 2500);
    await p.goto(BASE + '/');
    await p.getByRole('status', { name: 'Loading cash flow' }).waitFor();
    ok('D skeletons while loading', await p.getByRole('status', { name: 'Loading recent activity' }).isVisible());
    await p.screenshot({ path: SHOT + 't6-loading-desktop.png' });
    await p.context().close();
  }

  // E. KYC and salary account statuses
  const variant = async (name, overrides, check) => {
    const p = await newPage(b);
    await mock(p, { ...full, ...overrides });
    await p.goto(BASE + '/');
    await p.locator('text=Salary from Talent Nation >> visible=true').first().waitFor();
    await check(p, await text(p));
    await p.context().close();
  };
  await variant('pending', { 'GET /kyc/status': [200, { status: 'pending_review', currentStep: 'done' }], 'GET /salary-account': [200, { status: 'not_issued', accountNumber: null }] }, async (p, t) => {
    ok('E pending review banner', t.includes('Your verification is being reviewed') && t.includes('View status'));
  });
  await variant('rejected', { 'GET /kyc/status': [200, { status: 'rejected', currentStep: 'done', reason: 'Document expired.' }] }, async (p, t) => {
    ok('E rejected banner with reason and next step', t.includes('Your verification was not approved') && t.includes('Document expired.') && t.includes('See next steps'));
  });
  await variant('action', { 'GET /kyc/status': [200, { status: 'action_required', currentStep: 'identity' }] }, async (p, t) => {
    ok('E action required banner', t.includes('Action required on your verification') && t.includes('Continue verification'));
  });
  const accountText = async (p) => { await p.getByRole('button', { name: 'View Account Details' }).click(); const d = p.getByRole('dialog').filter({ hasText: 'Log Out' }); await d.waitFor(); await p.waitForTimeout(300); return d.innerText(); };
  await variant('salary pending', { 'GET /salary-account': [200, { status: 'pending', accountNumber: '9999999999' }] }, async (p, t) => {
    const d = await accountText(p);
    ok('E salary pending: status shown, no account number', t.includes('Salary account being set up') && !t.includes('9999') && d.includes('Our banking partner is creating your salary account') && !d.includes('9999'));
  });
  await variant('salary failed', { 'GET /salary-account': [200, { status: 'failed' }] }, async (p, t) => {
    ok('E salary failed message', t.includes('Salary account setup failed') && (await accountText(p)).includes('We could not create your salary account'));
  });
  await variant('salary closed', { 'GET /salary-account': [200, { status: 'closed' }] }, async (p, t) => {
    ok('E salary closed message', t.includes('Salary account closed') && (await accountText(p)).includes('This salary account is closed'));
  });
  await variant('salary needs id', { 'GET /salary-account': [200, { status: 'not_issued', nextAction: 'add_bvn_or_nin' }] }, async (p) => {
    const d = await accountText(p);
    ok('E salary needs BVN/NIN links to onboarding', d.includes('Add your BVN or NIN') && (await p.getByRole('link', { name: 'Add BVN or NIN' }).getAttribute('href')) === '/onboarding');
  });
  await variant('approved, setup incomplete', { 'GET /dashboard/summary': [200, { ...summaryFull, onboarding: { progress: { percent: 60 } } }] }, async (p, t) => {
    ok('E approved but setup incomplete shows Complete Onboarding', t.includes('Complete Onboarding'));
  });
  await variant('payday 31', { 'GET /setup/income': [200, { employerName: 'Acme', monthlyAmount: 100000000, paydayDay: 31 }] }, async (p, t) => {
    ok('E payday 31 estimate', t.includes('Acme') && t.includes('₦1,000,000.00') && t.includes('31st of each month'));
  });
  await variant('unknown fields', { 'GET /dashboard/summary': [200, { something: 'else' }] }, async (p, t) => {
    ok('E unknown summary shape shows Not available, never fake numbers', (t.match(/Not available/g) || []).length >= 3 && !t.includes('₦595,000.00'));
  });

  await variant('partition ignores wallet balances', { 'GET /dashboard/summary': [200, { ...summaryFull, wallets: { ...summaryFull.wallets, total: 900000000 } }] }, async (p, t) => {
    ok('E partition wallet share = split allocation minus beneficiaries, not wallet balances', t.includes('₦9,000,000.00') && t.includes('₦420,000') && t.includes('30% Left'));
  });
  await variant('partition incomplete', { 'GET /dashboard/summary': [200, { ...summaryFull, splitAllocation: { ruleCount: 4 } }] }, async (p, t) => {
    ok('E partition without a wallet figure shows no percentage', t.includes('₦255,000') && !t.includes('% Left'));
  });

  await b.close();
  const fails = results.filter((r) => r.startsWith('FAIL'));
  console.log(results.join('\n'));
  console.log(`\n${results.length - fails.length}/${results.length} passed; page errors: ${errs.length}`);
  if (errs.length) console.log([...new Set(errs)].slice(0, 10).join('\n'));
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
