const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';

const cats = [['c-emg', 'Emergency', 'emergency'], ['c-sav', 'Savings', 'savings'], ['c-vac', 'Vacation', 'vacation'], ['c-edu', 'Education', 'education'], ['c-oth', 'Other', 'other']].map(([id, name, slug]) => ({ id, name, slug }));
const me = [200, { user: { firstName: 'Paul' }, onboarding: { progress: { percent: 100 } } }];

function backend(initial, opts = {}) {
  const state = { wallets: JSON.parse(JSON.stringify(initial)), seq: 10 };
  const find = (id) => state.wallets.find((w) => w.id === id);
  const tx = (w) => Array.from({ length: w.balance > 0 ? 12 : 0 }, (_, i) => ({ id: `${w.id}-t${i}`, narration: i % 3 === 2 ? 'Moved to salary' : 'Salary split allocation', walletName: w.name, type: i % 3 === 2 ? 'move' : 'allocation', direction: i % 3 === 2 ? 'out' : 'in', amount: 1000000 * (i + 1), status: i === 0 ? 'pending' : 'success', createdAt: `2026-11-${String(25 - i).padStart(2, '0')}T09:00:00Z` }));
  return {
    state,
    handlers: {
      'GET /auth/me': () => me,
      'GET /kyc/status': () => [200, { status: opts.kyc ?? 'approved', currentStep: 'done' }],
      'GET /categories': () => (opts.catsFail ? [500, {}] : [200, cats]),
      'GET /wallets/accent-colors': () => (opts.coloursFail ? [500, {}] : [200, ['green', 'orange', 'purple', 'blue', 'red', 'yellow', 'teal', 'pink'].map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))]),
      'GET /wallets': () => (opts.listFail ? [500, { message: 'boom' }] : [200, state.wallets]),
      'POST /wallets': (req) => {
        const b = req.postDataJSON();
        if (state.wallets.some((w) => w.name.toLowerCase() === b.name.toLowerCase())) return [409, { code: 'WALLET_NAME_TAKEN', message: 'Wallet name already exists' }];
        const cat = cats.find((c) => c.id === b.categoryId);
        if (!cat) return [422, { code: 'INVALID_CATEGORY', message: 'Invalid category' }];
        const w = { id: `w${++state.seq}`, name: b.name, category: cat, accentColor: b.accentColor, balance: 0, targetAmount: b.targetAmount ?? null, createdAt: '2026-12-13T20:00:00Z', updatedAt: '2026-12-13T20:00:00Z' };
        state.wallets.push(w);
        return [201, w];
      },
      'GET /wallets/activity': (req) => {
        const u = new URL(req.url()); const dir = u.searchParams.get('direction'); const page = Number(u.searchParams.get('page'));
        let all = state.wallets.flatMap(tx); if (dir !== 'all') all = all.filter((t) => t.direction === dir);
        return [200, { items: all.slice((page - 1) * 10, page * 10), meta: { page, limit: 10, total: all.length } }];
      },
    },
    dynamic: (method, path, req) => {
      const m = /^\/wallets\/([^/]+)(\/(transactions|move))?$/.exec(path);
      if (!m || m[1] === 'activity' || m[1] === 'accent-colors') return null;
      const w = find(m[1]);
      if (!w) return [404, { message: 'Wallet not found' }];
      if (method === 'GET' && !m[2]) return [200, { ...w, totalAllocated: 50000000, totalMovedBack: 5000000, linkedRule: w.ruleName ? { id: 'r1', name: w.ruleName, status: 'active', allocationType: 'percentage', allocationValue: 20 } : null }];
      if (method === 'PATCH') { const b = req.postDataJSON(); if (b.name && state.wallets.some((x) => x !== w && x.name === b.name)) return [409, { code: 'WALLET_NAME_TAKEN', message: 'taken' }]; if (b.categoryId) w.category = cats.find((c) => c.id === b.categoryId); Object.assign(w, { ...b, categoryId: undefined }); w.updatedAt = '2026-12-13T21:00:00Z'; return [200, w]; }
      if (method === 'DELETE') { if (opts.deleteConflict || w.balance > 0) return [409, { code: 'WALLET_NOT_EMPTY', message: 'Wallet not empty' }]; state.wallets = state.wallets.filter((x) => x !== w); return [200, { success: true }]; }
      if (method === 'POST' && m[3] === 'move') { const { amount } = req.postDataJSON(); if (opts.moveFail) return [422, { code: 'INSUFFICIENT_BALANCE', message: 'Insufficient balance' }]; if (amount > w.balance) return [422, { code: 'INSUFFICIENT_BALANCE', message: 'x' }]; w.balance -= amount; return [200, { balance: w.balance }]; }
      if (method === 'GET' && m[3] === 'transactions') {
        const u = new URL(req.url()); const f = u.searchParams.get('filter'); const page = Number(u.searchParams.get('page'));
        let all = tx(w); if (f === 'allocated') all = all.filter((t) => t.direction === 'in'); if (f === 'moved') all = all.filter((t) => t.direction === 'out');
        return [200, { items: all.slice((page - 1) * 10, page * 10), meta: { page, limit: 10, total: all.length } }];
      }
      return null;
    },
  };
}

async function setup(b, be, vp = { width: 1440, height: 900 }, delay = 0) {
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
    if (delay) await new Promise((r) => setTimeout(r, delay));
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
const W = [
  { id: 'w1', name: 'Emergency fund', category: cats[0], accentColor: 'blue', balance: 30000000, targetAmount: 100000000, goalProgress: 30, ruleName: 'Emergency 20%', linkedRule: { name: 'Emergency 20%', status: 'active' }, createdAt: '2026-09-01T10:00:00Z', updatedAt: '2026-11-25T10:00:00Z' },
  { id: 'w2', name: 'Dec Trip Fund', category: cats[2], accentColor: 'orange', balance: 0, targetAmount: null, createdAt: '2026-10-01T10:00:00Z' },
];

(async () => {
  const b = await chromium.launch();

  // A. List, create (validation, duplicate, success), desktop
  {
    const be = backend(W);
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations');
    await p.getByRole('heading', { name: 'Emergency fund' }).waitFor();
    const t = await main(p);
    ok('A lists wallets with balance, category, target, rule', t.includes('₦300,000') && t.includes('Emergency') && t.includes('Target: ₦1,000,000') && t.includes('30%') && t.includes('Created: 1 Sept 2026'));
    ok('A wallet without target says so', t.includes('No target set'));
    ok('A total in wallets', t.includes('₦300,000.00') && t.includes('Your wallets (2)'));
    await p.locator('main table tbody tr').first().waitFor();
    ok('A all wallet activity listed with wallet column', (await main(p)).includes('All Wallet Activity') && (await main(p)).includes('Emergency fund Wallet'));
    await p.screenshot({ path: SHOT + 't7-wallets-desktop.png', fullPage: true });
    await axeCheck(p, 'wallet list');
    // activity filter + paging
    await p.getByRole('tab', { name: 'Money out' }).click();
    await p.waitForTimeout(400);
    const outCall = p._calls.filter((c) => c.key === 'GET /wallets/activity').pop();
    ok('A activity direction filter sends direction=out', new URL(outCall.url).searchParams.get('direction') === 'out');
    await p.getByRole('tab', { name: 'All', exact: true }).click();
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 2"]').waitFor();
    ok('A activity pagination', true);
    // create
    await p.getByRole('button', { name: 'Create wallet' }).first().click();
    const dlg = p.getByRole('dialog', { name: 'Create new wallet' });
    await dlg.waitFor();
    await dlg.getByRole('button', { name: 'Create wallet' }).click();
    ok('A create validation', await dlg.getByText('Enter a wallet name.').isVisible() && await dlg.getByText('Choose a category.').isVisible() && await dlg.getByText('Choose an accent colour.').isVisible());
    await dlg.getByLabel('Wallet name').fill('Emergency fund');
    await dlg.getByLabel('Category').selectOption({ label: 'Savings' });
    await dlg.getByText('Purple', { exact: true }).click({ force: true });
    await dlg.getByLabel('No targeted amount').uncheck();
    await dlg.getByLabel('Target amount (optional)').fill('abc');
    await dlg.getByRole('button', { name: 'Create wallet' }).click();
    ok('A invalid target rejected', await dlg.getByText(/Enter an amount in naira/).isVisible());
    await dlg.getByLabel('Target amount (optional)').fill('1,500,000.50');
    await p.screenshot({ path: SHOT + 't7-create-desktop.png' });
    await axeCheck(p, 'create dialog');
    await dlg.getByRole('button', { name: 'Create wallet' }).click();
    await dlg.getByText('You already have a wallet with this name').waitFor();
    ok('A duplicate name (409 WALLET_NAME_TAKEN) shown on the name field', true);
    await dlg.getByLabel('Wallet name').fill('School fees');
    await dlg.getByRole('button', { name: 'Create wallet' }).click();
    await p.getByText('"School fees" was created.').waitFor();
    const post = p._calls.filter((c) => c.key === 'POST /wallets').pop().body;
    ok('A create body: name, categoryId, accentColor, target in kobo', JSON.stringify(post) === JSON.stringify({ name: 'School fees', categoryId: 'c-sav', accentColor: 'purple', targetAmount: 150000050 }), JSON.stringify(post));
    await p.getByRole('heading', { name: 'School fees' }).waitFor();
    ok('A list refreshed after create', (await main(p)).includes('Your wallets (3)'));
    await p.context().close();
  }

  // B. Detail, edit, move funds (validation, confirm, insufficient), delete restrictions
  {
    const be = backend(W);
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations');
    await p.getByRole('link', { name: /View wallet.*Emergency fund/ }).click();
    await p.waitForURL('**/destinations/wallets/w1');
    await p.getByRole('heading', { name: 'Emergency fund', level: 1 }).waitFor();
    await p.locator('main table tbody tr').first().waitFor();
    let t = await main(p);
    ok('B detail: balance, target progress, totals, rule', t.includes('₦300,000') && t.includes('Target: ₦1,000,000') && t.includes('₦500,000') && t.includes('₦50,000') && t.includes('Emergency 20%') && t.includes('20% of salary'));
    ok('B detail: transactions with direction and status', t.includes('Money in') && t.includes('Money out') && t.includes('Pending'));
    await p.screenshot({ path: SHOT + 't7-detail-desktop.png', fullPage: true });
    await axeCheck(p, 'wallet detail');
    await p.getByRole('tab', { name: 'Moved' }).click();
    await p.waitForTimeout(400);
    ok('B transactions filter=moved', new URL(p._calls.filter((c) => c.key === 'GET /wallets/w1/transactions').pop().url).searchParams.get('filter') === 'moved');
    // edit
    await p.getByRole('button', { name: 'Edit' }).click();
    const ed = p.getByRole('dialog', { name: 'Edit wallet' });
    ok('B edit form prefilled', (await ed.getByLabel('Wallet name').inputValue()) === 'Emergency fund' && (await ed.getByLabel('Target amount (optional)').inputValue()) === '1000000');
    await ed.getByLabel('Wallet name').fill('Emergency savings');
    await ed.getByLabel('No targeted amount').check();
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('Wallet updated.').waitFor();
    const patch = p._calls.filter((c) => c.key === 'PATCH /wallets/w1').pop().body;
    ok('B PATCH sends only changed fields (name, targetAmount null)', JSON.stringify(patch) === JSON.stringify({ name: 'Emergency savings', targetAmount: null }), JSON.stringify(patch));
    await p.getByRole('heading', { name: 'Emergency savings', level: 1 }).waitFor();
    ok('B detail refreshed after edit', (await main(p)).includes('No target set.'));
    // move funds
    await p.getByRole('button', { name: 'Move to salary account' }).click();
    const mv = p.getByRole('dialog', { name: 'Move money to salary account' });
    await mv.getByRole('button', { name: 'Review move' }).click();
    ok('B move requires amount', await mv.getByText('Enter an amount.').isVisible());
    await mv.getByLabel('Amount to move').fill('300000.01');
    await mv.getByRole('button', { name: 'Review move' }).click();
    ok('B move cannot exceed available balance', await mv.getByText('You can move up to ₦300,000.00, the available balance.').isVisible());
    await mv.getByLabel('Amount to move').fill('50,000.50');
    await mv.getByRole('button', { name: 'Review move' }).click();
    await mv.getByRole('button', { name: 'Confirm move of ₦50,000.50' }).waitFor();
    ok('B confirmation step shows amount and balance after', (await mv.innerText()).includes('₦249,999.50'));
    await p.screenshot({ path: SHOT + 't7-move-confirm-desktop.png' });
    await axeCheck(p, 'move confirm');
    ok('B nothing sent before confirmation', !p._calls.some((c) => c.key === 'POST /wallets/w1/move'));
    await mv.getByRole('button', { name: 'Confirm move of ₦50,000.50' }).click();
    await p.getByText('₦50,000.50 was moved to your salary account.').waitFor();
    ok('B move body in kobo', p._calls.find((c) => c.key === 'POST /wallets/w1/move').body.amount === 5000050);
    await p.getByText('₦249,999.50').first().waitFor();
    ok('B balance refreshed from backend after move', true);
    // delete with balance
    await p.getByRole('button', { name: 'Delete' }).click();
    const del = p.getByRole('dialog', { name: /Delete Emergency savings/ });
    t = await del.innerText();
    ok('B delete blocked for wallet with balance, explains rule deletion', t.includes('This wallet is not empty') && t.includes('Only empty wallets can be deleted') && t.includes('will be deleted too') && !(await del.getByRole('button', { name: 'Delete wallet' }).isVisible()));
    await p.screenshot({ path: SHOT + 't7-delete-blocked-desktop.png' });
    await axeCheck(p, 'delete dialog');
    await del.getByRole('button', { name: 'Move funds first' }).click();
    await p.getByRole('dialog', { name: 'Move money to salary account' }).waitFor();
    ok('B "Move funds first" opens move dialog', true);
    await p.context().close();
  }

  // C. Insufficient funds from backend; delete 409 conflict; delete success
  {
    const be = backend(W, { moveFail: true, deleteConflict: true });
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations/wallets/w1');
    await p.getByRole('button', { name: 'Move to salary account' }).click();
    const mv = p.getByRole('dialog', { name: 'Move money to salary account' });
    await mv.getByRole('button', { name: 'Use full balance' }).click();
    await mv.getByRole('button', { name: 'Review move' }).click();
    await mv.getByRole('button', { name: /Confirm move/ }).click();
    await mv.getByText(/does not have enough available balance/).waitFor();
    ok('C INSUFFICIENT_BALANCE message, no success shown', !(await main(p)).includes('was moved'));
    await mv.getByRole('button', { name: 'Close' }).click();
    await p.goto(BASE + '/destinations/wallets/w2');
    await p.getByRole('heading', { name: 'Dec Trip Fund', level: 1 }).waitFor();
    ok('C empty wallet: move disabled with reason', await p.getByRole('button', { name: 'Move to salary account' }).isDisabled() && (await main(p)).includes('This wallet is empty'));
    ok('C empty wallet transactions empty state', (await main(p)).includes('No activity yet'));
    await p.getByRole('button', { name: 'Delete' }).click();
    const del = p.getByRole('dialog', { name: /Delete Dec Trip Fund/ });
    await del.getByRole('button', { name: 'Delete wallet' }).click();
    await del.getByText(/still has money in it/).waitFor();
    ok('C 409 WALLET_NOT_EMPTY handled, wallet kept', p.url().endsWith('/destinations/wallets/w2'));
    await p.context().close();
  }
  {
    const be = backend(W);
    const p = await setup(b, be, { width: 390, height: 844 });
    await p.goto(BASE + '/destinations/wallets/w2');
    await p.getByRole('heading', { name: 'Dec Trip Fund', level: 1 }).waitFor();
    await p.screenshot({ path: SHOT + 't7-detail-empty-mobile.png', fullPage: true });
    await axeCheck(p, 'detail mobile');
    await p.getByRole('button', { name: 'Delete' }).click();
    await p.getByRole('dialog', { name: /Delete Dec Trip Fund/ }).getByRole('button', { name: 'Delete wallet' }).click();
    await p.waitForURL('**/destinations');
    await p.getByText('"Dec Trip Fund" was deleted.').waitFor();
    ok('C delete success only after backend confirms, list refreshed', !(await main(p)).includes('Dec Trip Fund was') && (await main(p)).includes('Your wallets (1)'));
    await p.screenshot({ path: SHOT + 't7-wallets-mobile.png', fullPage: true });
    await axeCheck(p, 'wallets mobile');
    // mobile create dialog
    await p.getByRole('button', { name: 'Create wallet' }).first().click();
    await p.getByRole('dialog', { name: 'Create new wallet' }).waitFor();
    await p.screenshot({ path: SHOT + 't7-create-mobile.png' });
    await p.context().close();
  }

  // D. KYC not approved: move disabled
  {
    const p = await setup(b, backend(W, { kyc: 'pending_review' }));
    await p.goto(BASE + '/destinations/wallets/w1');
    await p.getByText('unlocks once your identity is verified').waitFor();
    ok('D move disabled before KYC approval with reason', await p.getByRole('button', { name: 'Move to salary account' }).isDisabled());
    await p.context().close();
  }

  // E. Empty, error, loading, not found, colour/category fallbacks
  {
    const p = await setup(b, backend([]));
    await p.goto(BASE + '/destinations');
    await p.getByText('No wallet yet').waitFor();
    ok('E empty wallets state with create action', await p.getByRole('button', { name: 'Create a wallet' }).isVisible());
    await p.screenshot({ path: SHOT + 't7-empty-desktop.png', fullPage: true });
    await axeCheck(p, 'empty');
    await p.context().close();
  }
  {
    const p = await setup(b, backend(W, { listFail: true }));
    await p.goto(BASE + '/destinations');
    await p.getByText('We could not load your wallets').waitFor();
    ok('E list error state with retry', await p.getByRole('button', { name: 'Try again' }).isVisible());
    await p.context().close();
  }
  {
    const p = await setup(b, backend(W), { width: 1440, height: 900 }, 2500);
    await p.goto(BASE + '/destinations');
    await p.getByRole('status', { name: 'Loading wallets' }).waitFor();
    ok('E loading skeleton', true);
    await p.context().close();
  }
  {
    const p = await setup(b, backend(W));
    await p.goto(BASE + '/destinations/wallets/nope');
    await p.getByText('Wallet not found').waitFor();
    ok('E unknown wallet shows not found', true);
    await p.context().close();
  }
  {
    const p = await setup(b, backend(W, { coloursFail: true, catsFail: true }));
    await p.goto(BASE + '/destinations');
    await p.getByRole('button', { name: 'Create wallet' }).first().click();
    const dlg = p.getByRole('dialog', { name: 'Create new wallet' });
    await dlg.getByText('Categories could not be loaded').waitFor();
    ok('E categories failure shown in form with retry', await dlg.getByRole('button', { name: 'Try again' }).isVisible());
    ok('E colours fall back to the documented enum (8 options)', (await dlg.locator('input[type=radio]').count()) === 8);
    await p.context().close();
  }

  await b.close();
  const fails = results.filter((r) => r.startsWith('FAIL'));
  console.log(results.join('\n'));
  console.log(`\n${results.length - fails.length}/${results.length} passed; page errors: ${errs.length}`);
  if (errs.length) console.log([...new Set(errs)].slice(0, 10).join('\n'));
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
