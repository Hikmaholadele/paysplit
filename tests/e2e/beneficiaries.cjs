const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';
const cats = [['c-fam', 'Family Support', 'family-support'], ['c-edu', 'Education', 'education'], ['c-oth', 'Other', 'other']].map(([id, name, slug]) => ({ id, name, slug }));
const banks = [{ code: '044', name: 'Access Bank' }, { code: '058', name: 'Guaranty Trust Bank' }, { code: '057', name: 'Zenith Bank' }, { code: '50211', name: 'Kuda Microfinance Bank' }];
const me = [200, { user: { firstName: 'Paul' }, onboarding: { progress: { percent: 100 } } }];
const names = ['Funke Adebayo', 'Tunde Bakare', 'Ngozi Okafor', 'Emeka Obi', 'Aisha Bello', 'Chidi Nwosu', 'Kemi Ade', 'Bola Tinubu Jr', 'Sade Ola', 'Yemi Alade', 'Uche Eze', 'Halima Musa', 'Dayo Amusan'];
const initial = names.map((n, i) => ({
  id: `b${i + 1}`, accountName: n, bankCode: banks[i % 4].code, bankName: banks[i % 4].name, accountNumber: `01234567${String(i).padStart(2, '0')}`,
  category: cats[i % 3], status: i % 4 === 3 ? 'paused' : 'active', narration: i === 0 ? 'Mum monthly upkeep' : null,
  linkedRule: i === 0 ? { id: 'r1', name: 'Mum 10%', status: 'active', allocationType: 'percentage', allocationValue: 10 } : null, createdAt: '2026-10-01T10:00:00Z',
}));

function backend(opts = {}) {
  const state = { list: JSON.parse(JSON.stringify(initial)), seq: 100 };
  if (opts.empty) state.list = [];
  const find = (id) => state.list.find((b) => b.id === id);
  const tx = (b) => Array.from({ length: b.id === 'b1' ? 12 : 0 }, (_, i) => ({ id: `${b.id}-t${i}`, narration: i === 1 ? 'December upkeep' : 'Salary split transfer', reference: `PSX${1000 + i}`, type: 'transfer', amount: 2500000 + i * 100000, status: i === 0 ? 'pending' : i === 4 ? 'failed' : 'success', createdAt: `2026-11-${String(25 - i).padStart(2, '0')}T09:00:00Z` }));
  return {
    state,
    handlers: {
      'GET /auth/me': () => me,
      'GET /kyc/status': () => [200, { status: 'approved', currentStep: 'done' }],
      'GET /categories': () => [200, cats],
      'GET /wallets': () => [200, []],
      'GET /wallets/accent-colors': () => [200, ['green']],
      'GET /wallets/activity': () => [200, { items: [], meta: { total: 0 } }],
      'GET /banks': () => (opts.banksFail && opts.banksFail-- > 0 ? [503, { code: 'BANK_LOOKUP_UNAVAILABLE', message: 'down' }] : [200, banks]),
      'GET /beneficiaries': (req) => {
        if (opts.listFail) return [500, { message: 'boom' }];
        const u = new URL(req.url()); const page = Number(u.searchParams.get('page')); const status = u.searchParams.get('status'); const s = (u.searchParams.get('search') || '').toLowerCase();
        let all = state.list; if (status !== 'all') all = all.filter((b) => b.status === status);
        if (s) all = all.filter((b) => b.accountName.toLowerCase().includes(s) || b.bankName.toLowerCase().includes(s) || b.accountNumber.endsWith(s));
        return [200, { items: all.slice((page - 1) * 10, page * 10), meta: { page, limit: 10, total: all.length } }];
      },
      'POST /beneficiaries/resolve': (req) => {
        const { bankCode, accountNumber } = req.postDataJSON();
        if (opts.resolve503) return [503, { code: 'BANK_LOOKUP_UNAVAILABLE', message: 'down' }];
        if (accountNumber === '9999999999') return [422, { code: 'ACCOUNT_NOT_FOUND', message: 'Account not found' }];
        return [200, { bankCode, bankName: banks.find((b) => b.code === bankCode).name, accountNumber, accountName: 'ADEOLA GRACE OKONKWO' }];
      },
      'POST /beneficiaries': (req) => {
        const b = req.postDataJSON();
        if (state.list.some((x) => x.accountNumber === b.accountNumber && x.bankCode === b.bankCode)) return [409, { code: 'BENEFICIARY_EXISTS', message: 'exists' }];
        const n = { id: `b${++state.seq}`, accountName: 'ADEOLA GRACE OKONKWO', bankCode: b.bankCode, bankName: banks.find((x) => x.code === b.bankCode).name, accountNumber: b.accountNumber, category: cats.find((c) => c.id === b.categoryId), status: 'active', narration: b.narration ?? null, createdAt: '2026-12-13T21:00:00Z' };
        state.list.unshift(n); return [201, n];
      },
    },
    dynamic: (method, path, req) => {
      const m = /^\/beneficiaries\/([^/]+)(\/transactions)?$/.exec(path);
      if (!m) return null;
      const b = find(m[1]);
      if (!b) return [404, { message: 'Beneficiary not found' }];
      if (method === 'GET' && !m[2]) return [200, { ...b, totalAllocated: 30000000 }];
      if (method === 'PATCH') { const body = req.postDataJSON(); if (body.categoryId) b.category = cats.find((c) => c.id === body.categoryId); if ('narration' in body) b.narration = body.narration; if (body.status) b.status = body.status; return [200, b]; }
      if (method === 'DELETE') { if (opts.deleteFail) return [500, { message: 'x' }]; state.list = state.list.filter((x) => x !== b); return [200, { success: true }]; }
      if (method === 'GET' && m[2]) {
        const u = new URL(req.url()); const page = Number(u.searchParams.get('page')); const s = (u.searchParams.get('search') || '').toLowerCase();
        let all = tx(b); if (s) all = all.filter((t) => t.narration.toLowerCase().includes(s) || t.reference.toLowerCase().includes(s));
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
const calls = (p, key) => p._calls.filter((c) => c.key === key);
const lastParams = (p, key) => new URL(calls(p, key).pop().url).searchParams;

(async () => {
  const b = await chromium.launch();

  // A. List, search, filter, pagination (desktop)
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations?tab=beneficiaries');
    await p.getByRole('link', { name: 'Funke Adebayo', exact: true }).waitFor();
    const t = await main(p);
    ok('A placeholder replaced', !t.includes('coming soon'));
    ok('A shows name, bank, masked account, category, rule, paused status', t.includes('Funke Adebayo') && t.includes('Access Bank') && t.includes('•••• 6700') && t.includes('Family Support') && t.includes('Mum 10% · 10% of salary') && t.includes('No split rule') && t.includes('Paused'));
    const html = await p.content();
    ok('A full account number is never rendered', !html.includes('0123456700'));
    ok('A total count from API', t.includes('Showing 10 of 13 beneficiaries'));
    ok('A first request params', (() => { const s = lastParams(p, 'GET /beneficiaries'); return s.get('page') === '1' && s.get('limit') === '10' && s.get('status') === 'all' && !s.has('search'); })());
    await p.screenshot({ path: SHOT + 't8-list-desktop.png', fullPage: true });
    await axeCheck(p, 'beneficiary list');
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 2"]').waitFor();
    ok('A pagination requests page 2', lastParams(p, 'GET /beneficiaries').get('page') === '2' && (await main(p)).includes('Uche Eze'));
    await p.getByRole('searchbox', { name: 'Search beneficiaries' }).fill('ngozi');
    await p.getByRole('link', { name: 'Ngozi Okafor', exact: true }).waitFor();
    await p.waitForTimeout(200);
    const s = lastParams(p, 'GET /beneficiaries');
    ok('A search sends search and resets to page 1', s.get('search') === 'ngozi' && s.get('page') === '1');
    ok('A search debounced (one request for the term)', calls(p, 'GET /beneficiaries').filter((c) => new URL(c.url).searchParams.get('search')).length <= 2);
    await p.getByRole('searchbox', { name: 'Search beneficiaries' }).fill('zzz');
    await p.getByText('No beneficiary matches').waitFor();
    ok('A no-match state', true);
    await p.getByRole('button', { name: 'Clear search and filter' }).click();
    await p.getByRole('tab', { name: 'Paused' }).click();
    await p.getByRole('link', { name: 'Emeka Obi', exact: true }).waitFor();
    await p.waitForTimeout(400);
    const ps = lastParams(p, 'GET /beneficiaries');
    ok('A status filter sends status=paused', ps.get('status') === 'paused' && !(await main(p)).includes('Funke Adebayo'));
    await p.getByRole('tab', { name: 'Wallets' }).click();
    ok('A tab in URL: wallets clears it', !p.url().includes('tab='));
    await p.getByRole('tab', { name: 'Beneficiary', exact: true }).click();
    ok('A tab in URL: beneficiaries', p.url().includes('tab=beneficiaries'));
    await p.context().close();
  }

  // B. Add beneficiary: banks, search, resolve, create
  {
    const be = backend();
    const p = await setup(b, be, undefined, 150);
    await p.goto(BASE + '/destinations?tab=beneficiaries');
    await p.getByRole('link', { name: 'Funke Adebayo', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Add beneficiary' }).click();
    const dlg = p.getByRole('dialog', { name: 'Add beneficiary' });
    await dlg.waitFor();
    await dlg.getByRole('combobox', { name: 'Bank' }).locator('option', { hasText: 'Zenith Bank' }).waitFor({ state: 'attached' });
    ok('B banks loaded from GET /banks', calls(p, 'GET /banks').length >= 1);
    await dlg.getByRole('button', { name: 'Add beneficiary' }).click();
    ok('B validation', await dlg.getByText('Choose the bank.').isVisible() && await dlg.getByText('Enter the 10-digit account number.').isVisible() && await dlg.getByText('Choose a category.').isVisible());
    await dlg.getByRole('searchbox', { name: 'Search banks' }).fill('guar');
    const opts = await dlg.getByRole('combobox', { name: 'Bank' }).locator('option').allInnerTexts();
    ok('B bank search filters options', opts.length === 2 && opts[1] === 'Guaranty Trust Bank', JSON.stringify(opts));
    await dlg.getByRole('combobox', { name: 'Bank' }).selectOption({ label: 'Guaranty Trust Bank' });
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('012345');
    await p.waitForTimeout(300);
    ok('B no resolve before 10 digits', calls(p, 'POST /beneficiaries/resolve').length === 0);
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('01a2345678');
    ok('B non-digits stripped', (await dlg.getByRole('textbox', { name: 'Account number' }).inputValue()) === '012345678');
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('0987654321');
    await dlg.getByText('Confirming account name…').waitFor();
    await dlg.getByText('ADEOLA GRACE OKONKWO').waitFor();
    const rc = calls(p, 'POST /beneficiaries/resolve').pop();
    ok('B resolve sends API bank code + account', JSON.stringify(rc.body) === JSON.stringify({ bankCode: '058', accountNumber: '0987654321' }), JSON.stringify(rc.body));
    await dlg.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Family Support' });
    await dlg.getByRole('textbox', { name: 'Narration (optional)' }).fill('Sister allowance');
    await p.screenshot({ path: SHOT + 't8-add-desktop.png' });
    await axeCheck(p, 'add beneficiary modal');
    const before = calls(p, 'GET /beneficiaries').length;
    await dlg.getByRole('button', { name: 'Add beneficiary' }).click();
    await p.getByText('ADEOLA GRACE OKONKWO was added as a beneficiary.').waitFor();
    const post = calls(p, 'POST /beneficiaries').pop();
    ok('B create body (no accountName)', JSON.stringify(post.body) === JSON.stringify({ bankCode: '058', accountNumber: '0987654321', categoryId: 'c-fam', narration: 'Sister allowance' }), JSON.stringify(post.body));
    await p.getByRole('link', { name: 'ADEOLA GRACE OKONKWO', exact: true }).waitFor();
    ok('B list refreshed after create', calls(p, 'GET /beneficiaries').length > before && !(await dlg.isVisible()));
    // Duplicate
    await p.getByRole('button', { name: 'Add beneficiary' }).click();
    await dlg.getByRole('combobox', { name: 'Bank' }).locator('option', { hasText: 'Zenith Bank' }).waitFor({ state: 'attached' });
    await dlg.getByRole('combobox', { name: 'Bank' }).selectOption({ label: 'Guaranty Trust Bank' });
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('0987654321');
    await dlg.getByText('ADEOLA GRACE OKONKWO').waitFor();
    await dlg.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Other' });
    await dlg.getByRole('button', { name: 'Add beneficiary' }).click();
    await dlg.getByText('This account is already one of your beneficiaries.').waitFor();
    ok('B duplicate (409 BENEFICIARY_EXISTS) shown on account field', true);
    // Invalid account
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('9999999999');
    await dlg.getByText('We could not find this account at the selected bank. Check the number and bank.').waitFor();
    const postsBefore = calls(p, 'POST /beneficiaries').length;
    await dlg.getByRole('button', { name: 'Add beneficiary' }).click();
    await p.waitForTimeout(300);
    ok('B invalid account (422 ACCOUNT_NOT_FOUND) blocks create', calls(p, 'POST /beneficiaries').length === postsBefore && !(await dlg.getByText('ADEOLA GRACE OKONKWO').isVisible()));
    await p.screenshot({ path: SHOT + 't8-add-invalid-desktop.png' });
    // Changing bank clears the stale name and re-resolves
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('1111111111');
    await dlg.getByText('ADEOLA GRACE OKONKWO').waitFor();
    await dlg.getByRole('searchbox', { name: 'Search banks' }).fill('');
    await dlg.getByRole('combobox', { name: 'Bank' }).selectOption({ label: 'Zenith Bank' });
    await p.waitForTimeout(500);
    ok('B bank change re-resolves', JSON.stringify(calls(p, 'POST /beneficiaries/resolve').pop().body) === JSON.stringify({ bankCode: '057', accountNumber: '1111111111' }));
    await p.context().close();
  }

  // C. Bank list failure + retry, resolve unavailable
  {
    const be = backend({ banksFail: 2, resolve503: true });
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations?tab=beneficiaries');
    await p.getByRole('button', { name: 'Add beneficiary' }).click();
    const dlg = p.getByRole('dialog', { name: 'Add beneficiary' });
    await dlg.getByText('Banks could not be loaded').waitFor();
    ok('C bank load error explained', (await dlg.innerText()).includes('Bank lookup is unavailable right now'));
    await dlg.getByRole('button', { name: 'Try again' }).click();
    await dlg.getByRole('combobox', { name: 'Bank' }).locator('option', { hasText: 'Zenith Bank' }).waitFor({ state: 'attached' });
    ok('C bank retry works', true);
    await dlg.getByRole('combobox', { name: 'Bank' }).selectOption({ label: 'Access Bank' });
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('0987654321');
    await dlg.getByText('Bank lookup is unavailable right now. Please try again in a few minutes.').waitFor();
    ok('C resolve 503 explained, no name shown', !(await dlg.innerText()).includes('ADEOLA'));
    await p.context().close();
  }

  // D. Detail, transactions, edit, pause, delete
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations?tab=beneficiaries');
    await p.getByRole('link', { name: 'Funke Adebayo', exact: true }).click();
    await p.getByRole('heading', { name: 'Funke Adebayo', level: 1 }).waitFor();
    await p.getByText('Salary split transfer').first().waitFor();
    const t = await main(p);
    ok('D detail shows bank, masked account, category, narration, rule, total', t.includes('Access Bank') && t.includes('•••• 6700') && t.includes('Family Support') && t.includes('Mum monthly upkeep') && t.includes('Mum 10%') && t.includes('₦300,000'));
    ok('D full account hidden on detail', !(await p.content()).includes('0123456700'));
    ok('D transfers listed as money out with status', /Money out/.test(t) && t.includes('Pending') && t.includes('Failed') && t.includes('Transfer'));
    await p.screenshot({ path: SHOT + 't8-detail-desktop.png', fullPage: true });
    await axeCheck(p, 'beneficiary detail');
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 2"]').waitFor();
    ok('D transactions paginate', lastParams(p, 'GET /beneficiaries/b1/transactions').get('page') === '2');
    await p.getByRole('searchbox', { name: 'Search transfers' }).fill('december');
    await p.waitForTimeout(700);
    const ts = lastParams(p, 'GET /beneficiaries/b1/transactions');
    ok('D transaction search', ts.get('search') === 'december' && ts.get('page') === '1' && (await main(p)).includes('December upkeep'));
    // Edit
    await p.getByRole('button', { name: 'Edit' }).click();
    const ed = p.getByRole('dialog', { name: 'Edit beneficiary' });
    await ed.waitFor();
    ok('D edit cannot change bank/account', (await ed.innerText()).includes('cannot be changed') && (await ed.getByRole('textbox', { name: 'Account number' }).count()) === 0);
    await ed.getByRole('textbox', { name: 'Narration (optional)' }).fill('');
    await ed.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Education' });
    await axeCheck(p, 'edit beneficiary modal');
    await ed.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('Beneficiary updated.').waitFor();
    const patch = calls(p, 'PATCH /beneficiaries/b1').pop();
    ok('D edit sends only changed fields (narration null clears)', JSON.stringify(patch.body) === JSON.stringify({ categoryId: 'c-edu', narration: null }), JSON.stringify(patch.body));
    await p.locator('main').getByText('No narration').waitFor({ timeout: 5000 }).catch(() => {});
    ok('D detail refreshed', (await main(p)).includes('Education') && (await main(p)).includes('No narration'));
    // Pause
    await p.getByRole('button', { name: 'Pause' }).click();
    await p.getByText('Funke Adebayo is paused.').waitFor();
    ok('D pause sends status paused', JSON.stringify(calls(p, 'PATCH /beneficiaries/b1').pop().body) === JSON.stringify({ status: 'paused' }));
    await p.getByRole('button', { name: 'Resume' }).waitFor();
    ok('D paused banner + resume', (await main(p)).includes('This beneficiary is paused'));
    // Delete
    await p.getByRole('button', { name: 'Delete' }).click();
    const del = p.getByRole('dialog', { name: 'Delete Funke Adebayo?' });
    await del.waitFor();
    ok('D delete explains rule deletion', (await del.innerText()).includes('"Mum 10%", will be deleted too'));
    await axeCheck(p, 'delete modal');
    await del.getByRole('button', { name: 'Delete beneficiary' }).click();
    await p.getByText('Funke Adebayo was deleted.').waitFor();
    ok('D delete redirects to beneficiaries tab after confirmation', p.url().endsWith('/destinations?tab=beneficiaries') && calls(p, 'DELETE /beneficiaries/b1').length === 1);
    ok('D deleted beneficiary gone from list', !(await p.getByRole('link', { name: 'Funke Adebayo', exact: true }).count()));
    await p.getByRole('button', { name: 'Dismiss' }).click();
    ok('D dismiss keeps tab', p.url().includes('tab=beneficiaries'));
    await p.context().close();
  }

  // E. Delete failure, not found, list error, empty
  {
    const be = backend({ deleteFail: true });
    const p = await setup(b, be);
    await p.goto(BASE + '/destinations/beneficiaries/b2');
    await p.getByRole('heading', { name: 'Tunde Bakare', level: 1 }).waitFor();
    await p.getByRole('button', { name: 'Delete' }).click();
    const del = p.getByRole('dialog', { name: 'Delete Tunde Bakare?' });
    await del.getByRole('button', { name: 'Delete beneficiary' }).click();
    await del.getByText('PaySplit is having trouble right now').waitFor();
    ok('E delete failure shows error, stays on page', p.url().endsWith('/destinations/beneficiaries/b2'));
    await p.goto(BASE + '/destinations/beneficiaries/nope');
    await p.getByText('Beneficiary not found').waitFor();
    ok('E 404 detail', true);
    await p.context().close();
    const p2 = await setup(b, backend({ listFail: true }));
    await p2.goto(BASE + '/destinations?tab=beneficiaries');
    await p2.getByText('We could not load your beneficiaries').waitFor();
    ok('E list error state with retry', await p2.getByRole('button', { name: 'Try again' }).isVisible());
    await p2.context().close();
    const p3 = await setup(b, backend({ empty: true }));
    await p3.goto(BASE + '/destinations?tab=beneficiaries');
    await p3.getByText('No beneficiary yet').waitFor();
    ok('E empty state with add action', await p3.getByRole('button', { name: 'Add a beneficiary' }).isVisible());
    await p3.context().close();
  }

  // F. Mobile
  {
    const be = backend();
    const p = await setup(b, be, { width: 390, height: 844 });
    await p.goto(BASE + '/destinations?tab=beneficiaries');
    await p.locator('text=Funke Adebayo >> visible=true').waitFor();
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    ok('F mobile list no horizontal overflow', !overflow);
    await p.screenshot({ path: SHOT + 't8-list-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile list');
    await p.getByRole('button', { name: 'Add beneficiary' }).click();
    const dlg = p.getByRole('dialog', { name: 'Add beneficiary' });
    await dlg.getByRole('combobox', { name: 'Bank' }).locator('option', { hasText: 'Zenith Bank' }).waitFor({ state: 'attached' });
    await dlg.getByRole('combobox', { name: 'Bank' }).selectOption({ label: 'Kuda Microfinance Bank' });
    await dlg.getByRole('textbox', { name: 'Account number' }).fill('0987654321');
    await dlg.getByText('ADEOLA GRACE OKONKWO').waitFor();
    await p.screenshot({ path: SHOT + 't8-add-mobile.png' });
    await axeCheck(p, 'mobile add modal');
    await p.keyboard.press('Escape');
    await p.locator('a:has-text("Funke Adebayo") >> visible=true').click();
    await p.getByRole('heading', { name: 'Funke Adebayo', level: 1 }).waitFor();
    await p.locator('text=Salary split transfer >> visible=true').first().waitFor();
    ok('F mobile detail no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't8-detail-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile detail');
    await p.context().close();
  }

  await b.close();
  results.push(`Console/page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  console.log(results.join('\n'));
  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - 1 - fails}/${results.length - 1} passed`);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
