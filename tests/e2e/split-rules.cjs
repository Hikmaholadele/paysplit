const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = []; let splitRunCalls = 0;
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';
const me = [200, { user: { firstName: 'Paul' }, onboarding: { progress: { percent: 100 } } }];
const wallets = [
  { id: 'w1', name: 'Emergency fund', balance: 30000000, accentColor: 'blue' },
  { id: 'w2', name: 'Dec Trip Fund', balance: 0, accentColor: 'orange' },
  { id: 'w3', name: 'School fees', balance: 12000000, accentColor: 'green' },
];
const bens = [
  { id: 'b1', accountName: 'Funke Adebayo', bankName: 'Access Bank', accountNumber: '0123456789', status: 'active' },
  { id: 'b2', accountName: 'Tunde Bakare', bankName: 'Zenith Bank', accountNumber: '0123451111', status: 'paused' },
];
function mkRules() {
  const base = [
    { id: 'r1', name: 'Emergency savings', priority: 1, destinationType: 'wallet', walletId: 'w1', destination: { name: 'Emergency fund' }, method: 'percentage', value: 20, status: 'active', allocatedThisMonth: 17000000, createdAt: '2026-10-01T10:00:00Z', updatedAt: '2026-11-01T10:00:00Z' },
    { id: 'r2', name: 'Mum upkeep', priority: 2, destinationType: 'beneficiary', beneficiaryId: 'b1', destination: { name: 'Funke Adebayo' }, method: 'fixed', value: 5000000, status: 'active', allocatedThisMonth: 5000000, createdAt: '2026-10-02T10:00:00Z' },
  ];
  for (let i = 3; i <= 13; i++) base.push({ id: `r${i}`, name: `Extra rule ${i}`, priority: i + 2, destinationType: 'wallet', walletId: `wx${i}`, destination: { name: `Extra wallet ${i}` }, method: 'fixed', value: 100000 * i, status: i % 3 === 0 ? 'paused' : 'active', createdAt: '2026-11-0' + (i % 9 + 1) + 'T10:00:00Z' });
  return base;
}
function backend(opts = {}) {
  const state = { rules: opts.empty ? [] : mkRules(), seq: 100 };
  const find = (id) => state.rules.find((r) => r.id === id);
  return {
    state,
    handlers: {
      'GET /auth/me': () => me,
      'GET /kyc/status': () => [200, { status: opts.kyc ?? 'approved', currentStep: 'done' }],
      'GET /categories': () => [200, []],
      'GET /split-rules/summary': () => (opts.summaryFail ? [500, {}] : [200, { monthlySalaryBaseline: 85000000, totalAllocated: 22000000, remainder: 63000000, activeRules: 10, pausedRules: 3, allocationBar: [{ label: 'Emergency savings', amount: 17000000, type: 'wallet' }, { label: 'Mum upkeep', amount: 5000000, type: 'beneficiary' }] }]),
      'GET /wallets': () => [200, wallets],
      'GET /beneficiaries': (req) => { const u = new URL(req.url()); return [200, { items: bens, meta: { page: 1, limit: Number(u.searchParams.get('limit')), total: bens.length } }]; },
      'GET /split-rules': (req) => {
        if (opts.listFail) return [500, { message: 'x' }];
        const u = new URL(req.url()); const page = Number(u.searchParams.get('page')); const limit = Number(u.searchParams.get('limit')); const st = u.searchParams.get('status'); const s = (u.searchParams.get('search') || '').toLowerCase();
        let all = [...state.rules].sort((a, b) => a.priority - b.priority);
        if (st !== 'all') all = all.filter((r) => r.status === st);
        if (s) all = all.filter((r) => r.name.toLowerCase().includes(s) || r.destination.name.toLowerCase().includes(s));
        const items = all.slice((page - 1) * limit, page * limit);
        // Return the page out of order to prove the UI sorts by priority.
        return [200, { items: [...items].reverse(), meta: { page, limit, total: all.length } }];
      },
      'POST /split-rules': (req) => {
        const b = req.postDataJSON();
        if (opts.createError) return opts.createError;
        const destId = b.walletId ?? b.beneficiaryId;
        if (state.rules.some((r) => (r.walletId ?? r.beneficiaryId) === destId)) return [409, { code: 'DESTINATION_HAS_RULE', message: 'has rule' }];
        const name = b.walletId ? wallets.find((w) => w.id === b.walletId).name : bens.find((x) => x.id === b.beneficiaryId).accountName;
        const r = { id: `r${++state.seq}`, ...b, destination: { name }, createdAt: '2026-12-13T21:00:00Z' };
        state.rules.push(r);
        return [201, { rule: r, onboarding: { progress: { percent: 100 } } }];
      },
      'POST /split-runs': () => { splitRunCalls++; return [500, {}]; },
    },
    dynamic: (method, path, req) => {
      const m = /^\/split-rules\/([^/]+)$/.exec(path);
      if (!m || m[1] === 'summary') return null;
      const r = find(m[1]);
      if (!r) return [404, { message: 'Rule not found' }];
      if (method === 'GET') return [200, r];
      if (method === 'PATCH') { const b = req.postDataJSON(); if (opts.patchError) return opts.patchError; Object.assign(r, b); r.updatedAt = '2026-12-13T21:30:00Z'; return [200, r]; }
      if (method === 'DELETE') { if (opts.deleteFail) return [500, {}]; state.rules = state.rules.filter((x) => x !== r); return [200, { success: true }]; }
      return null;
    },
  };
}
async function setup(b, be, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp });
  await ctx.addInitScript(() => sessionStorage.setItem('paysplit.accessToken', 'ACCESS'));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  p._calls = [];
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname.replace('/api/v1', ''); const key = `${req.method()} ${path}`;
    let body = null; try { body = req.postDataJSON(); } catch {}
    p._calls.push({ key, url: req.url(), body });
    const h = be.handlers[key];
    const res = h ? h(req) : be.dynamic(req.method(), path, req);
    if (!res) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'not mocked' }) });
    return route.fulfill({ status: res[0], contentType: 'application/json', body: JSON.stringify(res[1]) });
  });
  return p;
}
async function axeCheck(p, name) {
  await p.addScriptTag({ content: axe });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`));
  ok(`axe ${name}`, v.length === 0, v.join('; '));
}
const main = (p) => p.locator('main').innerText();
const calls = (p, key) => p._calls.filter((c) => c.key === key);
const lastParams = (p, key) => new URL(calls(p, key).pop().url).searchParams;
const lastBody = (p, key) => JSON.stringify(calls(p, key).pop()?.body);

async function walkCreate(p, { name, priority, type, dest, method, value, paused }) {
  const dlg = p.getByRole('dialog', { name: 'Create split rule' });
  await dlg.waitFor();
  await dlg.getByRole('textbox', { name: 'Rule name' }).fill(name);
  if (priority !== undefined) await dlg.getByRole('textbox', { name: 'Priority' }).fill(priority);
  await dlg.getByRole('button', { name: 'Continue' }).click();
  await dlg.getByText('Step 2 of 4: Destination').waitFor();
  await dlg.getByRole('radio', { name: type === 'wallet' ? /Move to wallet/ : /Send to beneficiary/ }).check();
  await dlg.getByRole('radio', { name: new RegExp(dest) }).check();
  await dlg.getByRole('button', { name: 'Continue' }).click();
  await dlg.getByText('Step 3 of 4: Allocation').waitFor();
  await dlg.getByRole('radio', { name: method === 'fixed' ? 'Fixed amount (₦)' : 'Percentage (%)' }).check();
  await dlg.getByRole('textbox', { name: method === 'fixed' ? 'Amount' : 'Percentage' }).fill(value);
  await dlg.getByRole('button', { name: 'Continue' }).click();
  await dlg.getByText('Step 4 of 4: Review').waitFor();
  if (paused) await dlg.getByRole('checkbox').check();
  return dlg;
}

(async () => {
  const b = await chromium.launch();

  // A. Overview
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('link', { name: 'Emergency savings', exact: true }).waitFor();
    const t = await main(p);
    ok('A placeholder replaced', !t.includes('Task 9'));
    ok('A summary cards', t.includes('₦850,000.00') && t.includes('₦220,000.00') && t.includes('26% of baseline') && t.includes('₦630,000.00') && t.includes('10 active · 3 paused'));
    ok('A allocation bar legend', t.includes('Allocation by rule') && t.includes('₦170,000.00'));
    ok('A row shows priority, destination, method/value, status', t.includes('Funke Adebayo') && t.includes('Beneficiary') && t.includes('₦50,000.00') && t.includes('Fixed amount') && t.includes('20%') && t.includes('Percentage'));
    const firstRow = await p.locator('table tbody tr').first().innerText();
    const secondRow = await p.locator('table tbody tr').nth(1).innerText();
    ok('A rules displayed in priority order (1 first) even if API page is unordered', firstRow.startsWith('1') && firstRow.includes('Emergency savings') && secondRow.startsWith('2'), firstRow.slice(0, 30).replace(/\n/g, ' '));
    ok('A list request params', (() => { const s = lastParams(p, 'GET /split-rules'); return s.get('page') === '1' && s.get('limit') === '10' && s.get('status') === 'all'; })());
    ok('A no Run Now control', !(await p.getByRole('button', { name: /run now/i }).count()));
    await p.screenshot({ path: SHOT + 't9-list-desktop.png', fullPage: true });
    await axeCheck(p, 'rules page');
    await p.getByRole('button', { name: 'Next' }).click();
    await p.getByText('Page 2 of 2').waitFor();
    ok('A pagination', lastParams(p, 'GET /split-rules').get('page') === '2');
    await p.getByRole('searchbox', { name: 'Search rules' }).fill('mum');
    await p.getByRole('link', { name: 'Mum upkeep', exact: true }).waitFor();
    await p.waitForTimeout(300);
    const s = lastParams(p, 'GET /split-rules');
    ok('A search sends search, resets page', s.get('search') === 'mum' && s.get('page') === '1');
    await p.getByRole('searchbox', { name: 'Search rules' }).fill('zzz');
    await p.getByText('No rule matches').waitFor();
    ok('A no-match state', true);
    await p.getByRole('button', { name: 'Clear search and filter' }).click();
    await p.getByRole('tab', { name: 'Paused' }).click();
    await p.getByRole('link', { name: 'Extra rule 3', exact: true }).waitFor();
    ok('A paused filter', lastParams(p, 'GET /split-rules').get('status') === 'paused' && !(await p.locator('table').innerText()).includes('Emergency savings'));
    await p.getByRole('tab', { name: 'Active' }).click();
    await p.getByRole('link', { name: 'Emergency savings', exact: true }).waitFor();
    ok('A active filter', lastParams(p, 'GET /split-rules').get('status') === 'active');
    await p.context().close();
  }

  // B. Create wallet rule, fixed amount, with validation and duplicate prevention
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('link', { name: 'Emergency savings', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Add new rule' }).click();
    const dlg = p.getByRole('dialog', { name: 'Create split rule' });
    await dlg.waitFor();
    await dlg.getByRole('textbox', { name: 'Priority' }).fill('');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B step 1 validation', await dlg.getByText('Enter a rule name.').isVisible() && await dlg.getByText('Enter a priority.').isVisible());
    await dlg.getByRole('textbox', { name: 'Priority' }).fill('101');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B priority range 1-100 enforced', await dlg.getByText('Use a whole number from 1 to 100.', { exact: true }).isVisible());
    await dlg.getByRole('textbox', { name: 'Priority' }).fill('0');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B priority 0 rejected', await dlg.getByText('Use a whole number from 1 to 100.', { exact: true }).isVisible());
    await dlg.getByRole('textbox', { name: 'Priority' }).fill('1');
    ok('B shared priority noted', (await dlg.innerText()).includes('"Emergency savings" also has priority 1.'));
    await dlg.getByRole('textbox', { name: 'Rule name' }).fill('School fees');
    await dlg.getByRole('textbox', { name: 'Priority' }).fill('3');
    await axeCheck(p, 'create step 1');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByText('Step 2 of 4: Destination').waitFor();
    ok('B loads wallets, beneficiaries and all rules (limit 100)', calls(p, 'GET /wallets').length > 0 && calls(p, 'GET /split-rules').some((c) => new URL(c.url).searchParams.get('limit') === '100') && calls(p, 'GET /beneficiaries').some((c) => new URL(c.url).searchParams.get('limit') === '100'));
    const taken = dlg.getByRole('radio', { name: /Emergency fund/ });
    ok('B destination with a rule is disabled and labelled', await taken.isDisabled() && (await dlg.innerText()).includes('Already has a rule: "Emergency savings"'));
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B destination required', await dlg.getByText('Choose a wallet.').isVisible());
    await dlg.getByRole('radio', { name: /School fees/ }).check();
    ok('B wallet picker shows balance', (await dlg.innerText()).includes('Balance ₦120,000.00'));
    await axeCheck(p, 'create step 2');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByRole('radio', { name: 'Fixed amount (₦)' }).check();
    await dlg.getByRole('textbox', { name: 'Amount' }).fill('0');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B fixed amount must be > 0', await dlg.getByText('The amount must be more than ₦0.').isVisible());
    await dlg.getByRole('textbox', { name: 'Amount' }).fill('30,000.505');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    ok('B fixed amount max 2 decimals', await dlg.getByText(/Enter an amount in naira with up to two decimals/).isVisible());
    await dlg.getByRole('textbox', { name: 'Amount' }).fill('30,000.50');
    ok('B explainer while typing', (await dlg.innerText()).includes('₦30,000.50 goes to School fees'));
    await axeCheck(p, 'create step 3');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByText('Step 4 of 4: Review').waitFor();
    const rv = await dlg.innerText();
    ok('B review shows all choices and explanation', rv.includes('School fees') && rv.includes('Priority') && rv.includes('3') && rv.includes('₦30,000.50') && rv.includes('Rules run in priority order'));
    ok('B no request before confirmation', calls(p, 'POST /split-rules').length === 0);
    await p.screenshot({ path: SHOT + 't9-create-review-desktop.png' });
    await axeCheck(p, 'create review');
    await dlg.getByRole('button', { name: 'Activate split rule' }).click();
    await p.getByText('"School fees" was created.').waitFor();
    ok('B create body: kobo, walletId only, status active', lastBody(p, 'POST /split-rules') === JSON.stringify({ name: 'School fees', priority: 3, destinationType: 'wallet', walletId: 'w3', method: 'fixed', value: 3000050, status: 'active' }), lastBody(p, 'POST /split-rules'));
    await p.getByRole('link', { name: 'School fees', exact: true }).waitFor();
    ok('B list and summary refreshed', calls(p, 'GET /split-rules/summary').length >= 2);
    await p.context().close();
  }

  // C. Beneficiary percentage rule, paused, keyboard
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('link', { name: 'Emergency savings', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Add new rule' }).focus();
    await p.keyboard.press('Enter');
    const dlg = p.getByRole('dialog', { name: 'Create split rule' });
    await dlg.waitFor();
    ok('C dialog opened by keyboard, focus inside', await p.evaluate(() => !!document.activeElement?.closest('dialog')));
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    ok('C Escape closes and focus returns to opener', !(await dlg.isVisible()) && (await p.evaluate(() => document.activeElement?.textContent?.trim())) === 'Add new rule');
    await p.getByRole('button', { name: 'Add new rule' }).click();
    await dlg.getByRole('textbox', { name: 'Rule name' }).fill('Brother');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByRole('radio', { name: /Send to beneficiary/ }).check();
    ok('C beneficiary with rule disabled', await dlg.getByRole('radio', { name: /Funke Adebayo/ }).isDisabled());
    ok('C paused beneficiary flagged', (await dlg.innerText()).includes('Paused beneficiary'));
    await dlg.getByRole('radio', { name: /Tunde Bakare/ }).check();
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByRole('radio', { name: 'Percentage (%)' }).check();
    for (const [v, msg] of [['12.345', /Enter a percentage with up to two decimals/], ['0', /more than 0 and at most 100/], ['100.01', /more than 0 and at most 100/]]) {
      await dlg.getByRole('textbox', { name: 'Percentage' }).fill(v);
      await dlg.getByRole('button', { name: 'Continue' }).click();
      ok(`C percentage ${v} rejected`, await dlg.getByText(msg).isVisible());
    }
    await dlg.getByRole('textbox', { name: 'Percentage' }).fill('12.5');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByText('Step 4 of 4: Review').waitFor();
    ok('C review warns about paused beneficiary', (await dlg.innerText()).includes('This beneficiary is paused'));
    ok('C percentage explainer makes no base claim', (await dlg.innerText()).includes('12.5% goes to Tunde Bakare') && !/of your salary|current balance/.test(await dlg.innerText()));
    await dlg.getByRole('button', { name: 'Back' }).click();
    await dlg.getByText('Step 3 of 4: Allocation').waitFor();
    ok('C back keeps values', (await dlg.getByRole('textbox', { name: 'Percentage' }).inputValue()) === '12.5');
    await dlg.getByRole('button', { name: 'Continue' }).click();
    await dlg.getByRole('checkbox').check();
    await dlg.getByRole('button', { name: 'Create paused rule' }).click();
    await p.getByText('"Brother" was created.').waitFor();
    ok('C body: beneficiaryId only, percentage, paused, suggested priority 16', lastBody(p, 'POST /split-rules') === JSON.stringify({ name: 'Brother', priority: 16, destinationType: 'beneficiary', beneficiaryId: 'b2', method: 'percentage', value: 12.5, status: 'paused' }), lastBody(p, 'POST /split-rules'));
    await p.context().close();
  }

  // D. Backend errors on create
  for (const [code, status, step, text] of [
    ['DESTINATION_HAS_RULE', 409, 'Step 2 of 4: Destination', 'This destination already has a split rule.'],
    ['DESTINATION_NOT_FOUND', 422, 'Step 2 of 4: Destination', 'This wallet or beneficiary no longer exists.'],
    ['ALLOCATION_EXCEEDS_SALARY', 422, 'Step 3 of 4: Allocation', 'Together with your other rules, this allocation is more than your salary.'],
    ['INVALID_RULE_VALUE', 422, 'Step 3 of 4: Allocation', 'This allocation value is not accepted.'],
  ]) {
    const be = backend({ createError: [status, { code, message: code }] });
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('button', { name: 'Add new rule' }).click();
    const dlg = await walkCreate(p, { name: 'X', type: 'wallet', dest: 'School fees', method: 'fixed', value: '1000' });
    await dlg.getByRole('button', { name: 'Activate split rule' }).click();
    await dlg.getByText(step).waitFor();
    ok(`D ${code} shown on the right step`, (await dlg.innerText()).includes(text) && !(await p.getByText('was created').count()));
    await p.context().close();
  }

  // E. Detail, edit, pause, delete
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('link', { name: 'Mum upkeep', exact: true }).click();
    await p.getByRole('heading', { name: 'Mum upkeep', level: 1 }).waitFor();
    const t = await main(p);
    ok('E detail fields', t.includes('Priority 2') && t.includes('Funke Adebayo') && t.includes('Beneficiary') && t.includes('Fixed amount') && t.includes('₦50,000.00') && t.includes('Active'));
    ok('E destination links to beneficiary', (await p.getByRole('link', { name: 'Funke Adebayo' }).getAttribute('href')) === '/destinations/beneficiaries/b1');
    await p.screenshot({ path: SHOT + 't9-detail-desktop.png', fullPage: true });
    await axeCheck(p, 'rule detail');
    await p.getByRole('button', { name: 'Edit' }).click();
    const ed = p.getByRole('dialog', { name: 'Edit split rule' });
    await ed.waitFor();
    ok('E edit prefilled (kobo back to naira)', (await ed.getByRole('textbox', { name: 'Amount' }).inputValue()) === '50000' && (await ed.getByRole('textbox', { name: 'Priority' }).inputValue()) === '2');
    await ed.getByRole('textbox', { name: 'Rule name' }).fill('Mum monthly');
    await axeCheck(p, 'edit modal');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('Rule updated.').waitFor();
    ok('E name-only edit sends only name', lastBody(p, 'PATCH /split-rules/r2') === JSON.stringify({ name: 'Mum monthly' }), lastBody(p, 'PATCH /split-rules/r2'));
    await p.getByRole('button', { name: 'Edit' }).click();
    await ed.getByRole('textbox', { name: 'Amount' }).fill('60000');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('₦60,000.00').first().waitFor();
    ok('E value change sends method and value together', lastBody(p, 'PATCH /split-rules/r2') === JSON.stringify({ method: 'fixed', value: 6000000 }), lastBody(p, 'PATCH /split-rules/r2'));
    await p.getByRole('button', { name: 'Edit' }).click();
    await ed.getByRole('radio', { name: 'Percentage (%)' }).check();
    await ed.getByRole('textbox', { name: 'Percentage' }).fill('7.25');
    await ed.getByRole('textbox', { name: 'Priority' }).fill('4');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('7.25%').first().waitFor();
    ok('E method change sends method+value (+priority)', lastBody(p, 'PATCH /split-rules/r2') === JSON.stringify({ priority: 4, method: 'percentage', value: 7.25 }), lastBody(p, 'PATCH /split-rules/r2'));
    await p.getByRole('button', { name: 'Pause' }).click();
    await p.getByText('This rule is paused. Splits will skip it').waitFor();
    ok('E pause sends status only', lastBody(p, 'PATCH /split-rules/r2') === JSON.stringify({ status: 'paused' }));
    await p.getByRole('button', { name: 'Resume' }).click();
    await p.getByText('This rule is active again.').waitFor();
    ok('E resume', lastBody(p, 'PATCH /split-rules/r2') === JSON.stringify({ status: 'active' }));
    await p.getByRole('button', { name: 'Delete' }).click();
    const del = p.getByRole('dialog', { name: 'Delete "Mum monthly"?' });
    await del.waitFor();
    await axeCheck(p, 'delete modal');
    await del.getByRole('button', { name: 'Delete rule' }).click();
    await p.getByText('"Mum monthly" was deleted.').waitFor();
    ok('E delete redirects to list after confirmation', p.url().endsWith('/split-rules') && calls(p, 'DELETE /split-rules/r2').length === 1 && !(await p.getByRole('link', { name: 'Mum monthly', exact: true }).count()));
    await p.goto(BASE + '/split-rules/nope');
    await p.getByText('Rule not found').waitFor();
    ok('E 404', true);
    await p.context().close();
  }

  // F. List-level actions and failures
  {
    const be = backend({ deleteFail: true });
    const p = await setup(b, be);
    await p.goto(BASE + '/split-rules');
    await p.getByRole('link', { name: 'Emergency savings', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Pause Emergency savings' }).click();
    await p.getByText('"Emergency savings" is paused. Splits will skip it.').waitFor();
    await p.locator('table').getByRole('button', { name: 'Resume Emergency savings' }).waitFor();
    ok('F list pause', lastBody(p, 'PATCH /split-rules/r1') === JSON.stringify({ status: 'paused' }));
    await p.getByRole('button', { name: 'Edit Mum upkeep' }).click();
    ok('F list edit opens dialog', await p.getByRole('dialog', { name: 'Edit split rule' }).isVisible());
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Delete Mum upkeep' }).click();
    const del = p.getByRole('dialog', { name: 'Delete "Mum upkeep"?' });
    await del.getByRole('button', { name: 'Delete rule' }).click();
    await del.getByText('PaySplit is having trouble right now').waitFor();
    ok('F delete failure keeps rule listed', await p.getByRole('link', { name: 'Mum upkeep', exact: true }).count() === 1);
    await p.context().close();
  }

  // G. Empty, errors, KYC
  {
    const p = await setup(b, backend({ empty: true, kyc: 'pending' }));
    await p.goto(BASE + '/split-rules');
    await p.getByText('No split rules yet').waitFor();
    ok('G empty state with create action', await p.getByRole('button', { name: 'Create your first rule' }).isVisible());
    ok('G KYC not approved banner', (await main(p)).includes('Splits are on hold until your identity is verified'));
    await p.getByRole('button', { name: 'Create your first rule' }).click();
    const dlg = p.getByRole('dialog', { name: 'Create split rule' });
    await p.waitForFunction(() => document.querySelector('dialog[open] input[inputmode=numeric]')?.value !== '', null, { timeout: 5000 }).catch(() => {});
    ok('G suggested priority 1 when no rules', (await dlg.getByRole('textbox', { name: 'Priority' }).inputValue()) === '1');
    await p.context().close();
    const p2 = await setup(b, backend({ listFail: true, summaryFail: true }));
    await p2.goto(BASE + '/split-rules');
    await p2.getByText('We could not load your rules').waitFor();
    ok('G list + summary error states with retry', (await main(p2)).includes('The summary could not be loaded') && (await p2.getByRole('button', { name: 'Try again' }).count()) === 2);
    await p2.context().close();
  }

  // H. Mobile
  {
    const be = backend();
    const p = await setup(b, be, { width: 390, height: 844 });
    await p.goto(BASE + '/split-rules');
    await p.locator('a:has-text("Emergency savings") >> visible=true').waitFor();
    ok('H mobile list no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't9-list-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile list');
    await p.getByRole('button', { name: 'Add new rule' }).click();
    const dlg = await walkCreate(p, { name: 'Trip', type: 'wallet', dest: 'Dec Trip Fund', method: 'percentage', value: '5' });
    await p.screenshot({ path: SHOT + 't9-create-review-mobile.png' });
    await axeCheck(p, 'mobile create review');
    await dlg.getByRole('button', { name: 'Back' }).click();
    await dlg.getByRole('button', { name: 'Back' }).click();
    await p.screenshot({ path: SHOT + 't9-create-destination-mobile.png' });
    await p.keyboard.press('Escape');
    await p.locator('a:has-text("Mum upkeep") >> visible=true').click();
    await p.getByRole('heading', { name: 'Mum upkeep', level: 1 }).waitFor();
    ok('H mobile detail no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't9-detail-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile detail');
    await p.context().close();
  }

  await b.close();
  ok('No split run was ever triggered (POST /split-runs)', splitRunCalls === 0);
  results.push(`Console/page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  console.log(results.join('\n'));
  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - 1 - fails}/${results.length - 1} passed`);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
