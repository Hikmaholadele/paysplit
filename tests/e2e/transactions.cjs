const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';
const me = [200, { user: { firstName: 'Paul' }, onboarding: { progress: { percent: 100 } } }];
const kinds = ['salary', 'wallet', 'beneficiary'];
const statuses = ['success', 'success', 'pending', 'failed', 'reversed'];
const TX = Array.from({ length: 45 }, (_, i) => {
  const type = kinds[i % 3];
  const out = type !== 'salary';
  const amt = (i + 1) * 1000000;
  return { id: `t${i + 1}`, reference: `PSX${String(1000 + i)}`, description: type === 'salary' ? 'Salary credit — Acme Ltd' : type === 'wallet' ? `Allocation to Wallet ${i}` : `Transfer to Funke ${i}`, type, category: type === 'beneficiary' ? 'Family Support' : type === 'wallet' ? 'Savings' : null, amount: amt, signedAmount: out ? -amt : amt, direction: out ? 'out' : 'in', status: statuses[i % 5], createdAt: new Date(Date.UTC(2026, 11, 13 - Math.floor(i / 2), 9, 30)).toISOString() };
});
const lagosDate = (iso) => new Date(new Date(iso).getTime() + 3600e3).toISOString().slice(0, 10);
function filterTx(u) {
  const type = u.searchParams.get('type') || 'all'; const dir = u.searchParams.get('direction') || 'all'; const st = u.searchParams.get('status'); const s = (u.searchParams.get('search') || '').toLowerCase(); const from = u.searchParams.get('from'); const to = u.searchParams.get('to');
  return TX.filter((t) => (type === 'all' || t.type === type) && (dir === 'all' || t.direction === dir) && (!st || t.status === st) && (!s || t.description.toLowerCase().includes(s) || t.reference.toLowerCase().includes(s)) && (!from || lagosDate(t.createdAt) >= from) && (!to || lagosDate(t.createdAt) <= to));
}
function backend(opts = {}) {
  return {
    handlers: {
      'GET /auth/me': () => me,
      'GET /kyc/status': () => [200, { status: 'approved', currentStep: 'done' }],
      'GET /transactions': (req) => {
        if (opts.listFail && opts.listFail-- > 0) return [500, { message: 'x' }];
        const u = new URL(req.url()); const page = Number(u.searchParams.get('page')); const limit = Number(u.searchParams.get('limit'));
        const all = opts.empty ? [] : filterTx(u);
        return [200, { items: all.slice((page - 1) * limit, page * limit), meta: { page, limit, total: all.length } }];
      },
      'GET /transactions/export': (req) => {
        if (opts.exportFail) return opts.exportFail;
        const u = new URL(req.url());
        const rows = filterTx(u).map((t) => [t.reference, t.type, t.direction, t.status, t.signedAmount].join(','));
        return { raw: ['reference,type,direction,status,amount', ...rows].join('\n'), contentType: 'text/csv', headers: opts.disposition ? { 'content-disposition': 'attachment; filename="statement-from-api.csv"', 'access-control-expose-headers': 'Content-Disposition' } : {} };
      },
      'GET /wallets/w1': () => [200, { id: 'w1', name: 'Emergency fund', balance: 1000000 }],
      'GET /wallets/w1/transactions': () => [200, { items: [{ id: 'wt1', transactionId: 't2', narration: 'Allocation to Wallet 1', amount: 2000000, direction: 'in', status: 'success', createdAt: '2026-12-12T08:30:00Z' }], meta: { total: 1 } }],
      'GET /dashboard/summary': () => [200, {}],
      'GET /dashboard/cash-flow': () => [200, { items: [] }],
      'GET /split-rules/summary': () => [200, {}],
      'GET /setup/income': () => [200, {}],
      'GET /salary-account': () => [200, {}],
    },
    dynamic: (method, path) => {
      const m = /^\/transactions\/([^/]+)$/.exec(path);
      if (!m || m[1] === 'export') return null;
      const t = TX.find((x) => x.id === m[1]);
      if (!t) return [404, { code: 'TRANSACTION_NOT_FOUND', message: 'Not found' }];
      return [200, { ...t, narration: 'November upkeep', fee: 5000, currency: 'NGN', source: { name: 'Salary account', accountNumber: '9876543210', bankName: 'PaySplit MFB' }, destination: { name: 'Funke Adebayo', accountNumber: '0123456789', bankName: 'Access Bank' }, beneficiary: { id: 'b1', accountName: 'Funke Adebayo' }, ruleName: 'Mum upkeep', providerReference: 'NIP-998877', sessionId: 'should-not-show' }];
    },
  };
}
async function setup(b, be, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp, acceptDownloads: true });
  await ctx.addInitScript(() => sessionStorage.setItem('paysplit.accessToken', 'ACCESS'));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  p._calls = [];
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname.replace('/api/v1', ''); const key = `${req.method()} ${path}`;
    p._calls.push({ key, url: req.url(), headers: req.headers() });
    const h = be.handlers[key];
    const res = h ? h(req) : be.dynamic(req.method(), path, req);
    if (!res) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'not mocked' }) });
    if (res.raw !== undefined) return route.fulfill({ status: 200, contentType: res.contentType, headers: { 'access-control-allow-origin': '*', ...res.headers }, body: res.raw });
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
const lastQ = (p, key = 'GET /transactions') => Object.fromEntries(new URL(calls(p, key).pop().url).searchParams);
const urlQ = (p) => Object.fromEntries(new URL(p.url()).searchParams);
const settle = (p) => p.waitForTimeout(600);

(async () => {
  const b = await chromium.launch();

  // A-E: list, search, filters, dates, pagination
  {
    const p = await setup(b, backend());
    await p.goto(BASE + '/transactions');
    await p.getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().waitFor();
    const t = await main(p);
    ok('A placeholder replaced', !t.includes('Task 10'));
    ok('A rows: description, reference, type, category, status, signed amounts', t.includes('PSX1000') && t.includes('Salary') && t.includes('Family Support') && t.includes('Success') && t.includes('Pending') && /\+\s*(Received\s*)?₦10,000\.00/.test(t) && /−\s*(Sent\s*)?₦20,000\.00/.test(t));
    ok('A default query', JSON.stringify(lastQ(p)) === JSON.stringify({ page: '1', limit: '20', type: 'all', direction: 'all' }), JSON.stringify(lastQ(p)));
    ok('A total shown', t.includes('Showing 20 of 45 activity entries'));
    await p.screenshot({ path: SHOT + 't10-list-desktop.png', fullPage: true });
    await axeCheck(p, 'transactions page');
    // pagination
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 3"]').waitFor();
    await settle(p);
    ok('E page 2 in URL and request', urlQ(p).page === '2' && lastQ(p).page === '2', JSON.stringify([urlQ(p), lastQ(p)]));
    // search resets page
    await p.getByRole('searchbox', { name: 'Search transactions' }).fill('funke');
    await settle(p);
    ok('B search debounced into URL + request, page reset', urlQ(p).search === 'funke' && !urlQ(p).page && lastQ(p).search === 'funke' && lastQ(p).page === '1');
    ok('B search results', (await p.locator('table').innerText()).includes('Transfer to Funke') && !(await p.locator('table').innerText()).includes('Salary credit'));
    await p.getByRole('searchbox', { name: 'Search transactions' }).fill('');
    await settle(p);
    // type tab via keyboard
    await p.getByRole('tab', { name: 'All', exact: true }).focus();
    await p.keyboard.press('ArrowRight');
    await settle(p);
    ok('C type tab by keyboard (wallet)', lastQ(p).type === 'wallet' && urlQ(p).type === 'wallet');
    await p.getByRole('tab', { name: 'Salary' }).click();
    await settle(p);
    ok('C type salary only incoming', lastQ(p).type === 'salary' && !(await p.locator('table').innerText()).includes('−₦'));
    await p.getByRole('tab', { name: 'All', exact: true }).click();
    if (!(await p.getByRole('combobox', { name: 'Direction' }).isVisible())) await p.getByRole('button', { name: /^Filters/ }).click();
    await p.getByRole('combobox', { name: 'Direction' }).selectOption('out');
    await settle(p);
    ok('C direction out', lastQ(p).direction === 'out' && !(await p.locator('table').innerText()).includes('+₦'));
    await p.getByRole('combobox', { name: 'Direction' }).selectOption('all');
    await p.getByRole('combobox', { name: 'Status' }).selectOption('failed');
    await settle(p);
    ok('C status failed', lastQ(p).status === 'failed' && (await p.locator('table').innerText()).includes('Failed') && !(await p.locator('table').innerText()).includes('Success'));
    // combination + page reset
    await p.getByRole('combobox', { name: 'Status' }).selectOption('success');
    await p.getByRole('tab', { name: 'Beneficiary' }).click();
    await p.getByRole('combobox', { name: 'Direction' }).selectOption('out');
    await settle(p);
    const q = lastQ(p);
    ok('C combined filters', q.type === 'beneficiary' && q.direction === 'out' && q.status === 'success' && q.page === '1', JSON.stringify(q));
    // dates
    await p.getByRole('button', { name: 'Clear filters' }).first().click();
    await settle(p);
    ok('D clear filters resets URL', p.url().endsWith('/transactions'));
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 3"]').waitFor();
    await p.getByLabel('From', { exact: true }).fill('2026-12-10');
    await settle(p);
    const before = calls(p, 'GET /transactions').length;
    await p.getByLabel('To', { exact: true }).fill('2026-12-05');
    await settle(p);
    ok('D to-before-from rejected, no new request', (await main(p)).includes('The end date must be on or after the start date.') && calls(p, 'GET /transactions').length === before);
    await p.getByLabel('To', { exact: true }).fill('2026-12-12');
    await settle(p);
    const dq = lastQ(p);
    ok('D valid range sent as YYYY-MM-DD, page reset', dq.from === '2026-12-10' && dq.to === '2026-12-12' && dq.page === '1' && !urlQ(p).page, JSON.stringify(dq));
    ok('D range results', (await main(p)).includes('Showing 6 of 6 activity entries matching your filters'), (await main(p)).match(/Showing[^\n]*/)?.[0]);
    await p.getByLabel('From', { exact: true }).fill('2099-01-01');
    await settle(p);
    ok('D future start rejected', (await main(p)).includes('The start date cannot be in the future.') && urlQ(p).from === '2026-12-10');
    await axeCheck(p, 'filters with errors');
    await p.context().close();
  }

  // F: detail + back with filters
  {
    const p = await setup(b, backend());
    await p.goto(BASE + '/transactions?direction=out&search=to&page=2');
    await p.locator('[aria-current="page"][aria-label^="Page 2 of"]').waitFor();
    const link = p.locator('table').getByRole('link').first();
    const name = (await link.innerText()).trim();
    await link.click();
    await p.getByRole('button', { name: 'Print receipt' }).waitFor();
    const t = await main(p);
    ok('F detail shows API fields', t.includes(name) && t.includes('Reference') && t.includes('Mum upkeep') && t.includes('November upkeep') && t.includes('₦50.00') && t.includes('Access Bank') && t.includes('•••• 6789') && t.includes('Provider reference') && t.includes('NIP-998877'), name);
    ok('F full account numbers and ids hidden', !(await p.content()).includes('0123456789') && !(await p.content()).includes('9876543210') && !t.includes('should-not-show'));
    ok('F print receipt control', await p.getByRole('button', { name: 'Print receipt' }).isVisible());
    await p.screenshot({ path: SHOT + 't10-detail-desktop.png', fullPage: true });
    await axeCheck(p, 'transaction detail');
    await p.emulateMedia({ media: 'print' });
    ok('F print hides header and controls', !(await p.locator('header').isVisible()) && !(await p.getByRole('button', { name: 'Print receipt' }).isVisible()));
    await p.screenshot({ path: SHOT + 't10-receipt-print.png', fullPage: true });
    await p.emulateMedia({ media: 'screen' });
    await p.getByRole('link', { name: 'Back to transactions' }).click();
    await p.locator('[aria-current="page"][aria-label^="Page 2 of"]').waitFor();
    const u = urlQ(p);
    ok('F back keeps filters and page', u.direction === 'out' && u.search === 'to' && u.page === '2' && (await p.getByRole('combobox', { name: 'Direction' }).inputValue()) === 'out' && (await p.getByRole('searchbox').inputValue()) === 'to');
    await p.goto(BASE + '/transactions/nope');
    await p.getByText('Transaction not found').waitFor();
    ok('F 404 handled', true);
    await p.context().close();
  }

  // G: export
  {
    const p = await setup(b, backend());
    await p.goto(BASE + '/transactions');
    await p.getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().waitFor();
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export Statement CSV' }).click()]);
    const body = fs.readFileSync(await dl.path(), 'utf8');
    ok('G export without filters: only documented params', JSON.stringify(lastQ(p, 'GET /transactions/export')) === JSON.stringify({ type: 'all', direction: 'all' }), JSON.stringify(lastQ(p, 'GET /transactions/export')));
    ok('G CSV saved as returned (46 lines) with fallback filename', body.split('\n').length === 46 && body.startsWith('reference,type') && /^paysplit-transactions-\d{4}-\d{2}-\d{2}\.csv$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    ok('G export uses auth header', calls(p, 'GET /transactions/export').pop().headers.authorization === 'Bearer ACCESS');
    await p.getByText(/Your statement was downloaded as/).waitFor();
    await p.goto(BASE + '/transactions?type=wallet&status=failed&from=2026-11-20&to=2026-12-13&search=wallet');
    await p.getByText('matching your filters').waitFor();
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Export Statement CSV' }).click()]);
    const q = lastQ(p, 'GET /transactions/export');
    ok('G export keeps active filters, no page/limit', q.type === 'wallet' && q.status === 'failed' && q.from === '2026-11-20' && q.to === '2026-12-13' && q.search === 'wallet' && !q.page && !q.limit, JSON.stringify(q));
    ok('G filename reflects dates', dl2.suggestedFilename() === 'paysplit-transactions-2026-11-20-to-2026-12-13.csv', dl2.suggestedFilename());
    await p.context().close();
    const p2 = await setup(b, backend({ disposition: true }));
    await p2.goto(BASE + '/transactions');
    await p2.getByRole('button', { name: 'Export Statement CSV' }).waitFor();
    const [dl3] = await Promise.all([p2.waitForEvent('download'), p2.getByRole('button', { name: 'Export Statement CSV' }).click()]);
    ok('G API filename used when exposed', dl3.suggestedFilename() === 'statement-from-api.csv', dl3.suggestedFilename());
    await p2.context().close();
    for (const [label, fail, text] of [['500', [500, { message: 'boom' }], 'PaySplit is having trouble right now'], ['422 with code', [422, { code: 'INVALID_RANGE', message: 'Date range too large.' }], 'Date range too large.']]) {
      const p3 = await setup(b, backend({ exportFail: fail }));
      await p3.goto(BASE + '/transactions');
      await p3.getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().waitFor();
      let downloaded = false; p3.on('download', () => { downloaded = true; });
      await p3.getByRole('button', { name: 'Export Statement CSV' }).click();
      await p3.getByText(text, { exact: false }).waitFor();
      ok(`G export failure (${label}) shows error, no file`, !downloaded && (await p3.getByRole('alert').count()) > 0);
      if (label === '500') await p3.screenshot({ path: SHOT + 't10-export-error-desktop.png' });
      await p3.context().close();
    }
  }

  // H: empty, no-match, error/retry
  {
    const p = await setup(b, backend({ empty: true }));
    await p.goto(BASE + '/transactions');
    await p.getByText('No Transaction Yet').waitFor();
    ok('H empty state', true);
    await p.goto(BASE + '/transactions?search=nothing');
    await p.getByText('No transactions match').waitFor();
    await p.getByRole('button', { name: 'Clear filters' }).last().click();
    await p.getByText('No Transaction Yet').waitFor();
    ok('H no-match with clear', p.url().endsWith('/transactions') && (await p.getByRole('searchbox').inputValue()) === '');
    await p.context().close();
    const p2 = await setup(b, backend({ listFail: 2 }));
    await p2.goto(BASE + '/transactions');
    await p2.getByText('We could not load your transactions').waitFor();
    await p2.getByRole('button', { name: 'Try again' }).click();
    await p2.getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().waitFor();
    ok('H error then retry', true);
    await p2.context().close();
  }

  // I: integration (dashboard + wallet history -> detail -> back)
  {
    const p = await setup(b, backend());
    await p.goto(BASE + '/');
    await p.locator('main').getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().waitFor();
    await p.locator('main').getByRole('link', { name: 'Salary credit — Acme Ltd' }).first().click();
    await p.getByRole('link', { name: 'Back to dashboard' }).waitFor();
    ok('I dashboard row opens detail with back to dashboard', /\/transactions\/t1$/.test(p.url()));
    await p.getByRole('link', { name: 'Back to dashboard' }).click();
    await p.waitForURL(BASE + '/');
    await p.goto(BASE + '/destinations/wallets/w1');
    await p.getByRole('link', { name: 'Allocation to Wallet 1' }).first().click();
    await p.getByRole('link', { name: 'Back to wallet' }).waitFor();
    ok('I wallet history opens GET /transactions/{transactionId}', /\/transactions\/t2$/.test(p.url()) && calls(p, 'GET /transactions/t2').length > 0);
    await p.getByRole('link', { name: 'Back to wallet' }).click();
    await p.waitForURL(/\/destinations\/wallets\/w1$/);
    ok('I back to wallet', true);
    await p.context().close();
  }

  // J: mobile (rows open the details drawer; receipt page from there)
  {
    const p = await setup(b, backend(), { width: 390, height: 844 });
    await p.goto(BASE + '/transactions');
    await p.locator('button:has-text("Salary credit") >> visible=true').first().waitFor();
    ok('J mobile list stacked, no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) && !(await p.locator('table').isVisible()));
    await p.screenshot({ path: SHOT + 't10-list-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile list');
    await p.locator('button:has-text("Transfer to Funke") >> visible=true').first().click();
    const dr = p.getByRole('dialog', { name: 'Transaction Details' });
    await dr.getByText('Total Disbursed Amount').waitFor();
    ok('J drawer shows amount and details', (await dr.innerText()).includes('Settlement Reference'));
    ok('J mobile drawer no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't10-drawer-mobile.png' });
    await axeCheck(p, 'mobile drawer');
    await dr.getByRole('link', { name: 'Open receipt' }).click();
    await p.getByRole('button', { name: 'Print receipt' }).waitFor();
    ok('J mobile detail no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't10-detail-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile detail');
    await p.context().close();
  }

  // K: desktop drawer from the row chevron, closes with Escape
  {
    const p = await setup(b, backend());
    await p.goto(BASE + '/transactions');
    await p.getByRole('button', { name: 'View details of Salary credit — Acme Ltd' }).first().click();
    const dr = p.getByRole('dialog', { name: 'Transaction Details' });
    await dr.getByText('Total Amount Received').waitFor();
    ok('K drawer loads GET /transactions/{id}', calls(p, 'GET /transactions/t1').length > 0 && p.url().endsWith('/transactions'));
    await p.screenshot({ path: SHOT + 't10-drawer-desktop.png' });
    await axeCheck(p, 'desktop drawer');
    await p.keyboard.press('Escape');
    await dr.waitFor({ state: 'hidden' });
    ok('K drawer closes with Escape', true);
    await p.context().close();
  }

  await b.close();
  results.push(`Console/page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  console.log(results.join('\n'));
  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - 1 - fails}/${results.length - 1} passed`);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
