// KYC demo mode: proves the simulated demo is isolated from real KYC.
//
// Needs two dev servers with the same VITE_API_BASE_URL:
//   BASE      (default http://localhost:5173): `npm run dev` (demo flag off)
//   DEMO_BASE (default http://localhost:5174): `VITE_KYC_DEMO=true npm run dev -- --port 5174`
// It also runs two production builds into a temporary folder.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');

const DEMO_BASE = (process.env.DEMO_BASE_URL || 'http://localhost:5174').replace(/\/+$/, '');
const ROOT = path.join(__dirname, '..', '..');
const API_ORIGIN = new URL(API).origin;
const BANNER = 'DEMO MODE: simulated verification';
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };

async function axeCheck(p, name) {
  await p.addScriptTag({ content: axe });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`));
  ok(`axe ${name}`, v.length === 0, v.join('; '));
}

/** Every request the page makes, so tests can prove nothing left the browser. */
function trackRequests(p) {
  const seen = [];
  p.on('request', (r) => seen.push(r.url()));
  return seen;
}
const external = (urls, base) => urls.filter((u) => !u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:'));

async function bannerVisible(p) {
  return p.getByRole('note', { name: 'Demo mode' }).getByText(BANNER).isVisible();
}

async function storageDump(p) {
  return p.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, c: document.cookie }));
}

/** Walks the demo's relative imports and returns every source file it can reach. */
function importGraph(entry) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      const spec = m[1] || m[2];
      const base = path.resolve(path.dirname(file), spec);
      const hit = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => base + e).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
      if (hit) visit(hit);
    }
  };
  visit(entry);
  return [...seen].map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
}

function build(env) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'paysplit-build-'));
  const run = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: ROOT, encoding: 'utf8', env: { ...process.env, VITE_API_BASE_URL: API_ORIGIN, ...env },
  });
  const files = run.status === 0 ? fs.readdirSync(path.join(outDir, 'assets')).map((f) => path.join(outDir, 'assets', f)) : [];
  const text = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n') + (run.status === 0 ? fs.readFileSync(path.join(outDir, 'index.html'), 'utf8') : '');
  fs.rmSync(outDir, { recursive: true, force: true });
  return { ok: run.status === 0, text, files: files.length, log: `${run.stdout}${run.stderr}` };
}

async function newContext(b, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp });
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  });
  return ctx;
}

/** Plays the demo from step 1 to the end, retrying once where the scenario fails. */
async function playDemo(p, label, { shots = false, a11y = false } = {}) {
  const shot = (n) => (shots ? p.screenshot({ path: SHOT_DIR + n }) : null);
  await p.getByRole('heading', { name: 'Profile basics', level: 2 }).waitFor();
  ok(`${label}: banner on profile step`, await bannerVisible(p));
  ok(`${label}: profile values are fictional and read-only`, (await p.getByLabel('Full name (fictional)').inputValue()) === 'Ada Demo' && (await p.getByLabel('Mobile number (fictional)').getAttribute('readonly')) !== null);
  await shot('demo-profile-desktop.png');
  if (a11y) await axeCheck(p, `${label} profile`);
  await p.getByRole('button', { name: 'Save profile (simulated)' }).click();

  await p.getByRole('heading', { name: 'Identity verification', level: 2 }).waitFor();
  ok(`${label}: banner on identity step`, await bannerVisible(p));
  const idField = p.getByLabel('NIN (fictional demo number)');
  ok(`${label}: ID number is the all-zero fictional value and read-only`, (await idField.inputValue()) === '00000000000' && (await idField.getAttribute('readonly')) !== null);
  await idField.pressSequentially('12345', { timeout: 2000 }).catch(() => undefined);
  ok(`${label}: typing cannot change the ID number`, (await idField.inputValue()) === '00000000000');
  await shot('demo-identity-desktop.png');
  if (a11y) await axeCheck(p, `${label} identity`);
  await p.getByRole('button', { name: 'Verify NIN (simulated)' }).click();
  ok(`${label}: loading state says simulating`, await p.getByRole('button', { name: /Simulating/ }).isVisible().catch(() => false));
  if (label.includes('mismatch')) {
    await p.getByText('Simulated failure: name mismatch').waitFor();
    ok(`${label}: identity failure shown, labelled simulated`, true);
    await shot('demo-identity-error-desktop.png');
    await p.getByRole('button', { name: 'Verify NIN (simulated)' }).click();
  }

  await p.getByRole('heading', { name: 'Biometric liveness', level: 2 }).waitFor();
  ok(`${label}: banner on liveness step`, await bannerVisible(p));
  await p.getByRole('button', { name: 'Take simulated shot' }).click();
  await shot('demo-liveness-desktop.png');
  if (a11y) await axeCheck(p, `${label} liveness`);
  await p.getByRole('button', { name: 'Submit selfie (simulated)' }).click();
  if (label.includes('no face')) {
    await p.getByText('Simulated failure: no face found').waitFor();
    ok(`${label}: liveness failure shown and capture reset`, await p.getByRole('button', { name: 'Take simulated shot' }).isVisible());
    await p.getByRole('button', { name: 'Take simulated shot' }).click();
    await p.getByRole('button', { name: 'Submit selfie (simulated)' }).click();
  }

  await p.getByRole('heading', { name: 'Simulated verification complete' }).waitFor();
  ok(`${label}: completion says simulated and real account not verified`, await p.getByText('Your real PaySplit account is not verified').isVisible());
  ok(`${label}: banner on completion`, await bannerVisible(p));
  ok(`${label}: completion never says "Identity approved"`, !(await p.getByText('Identity approved').count()));
  await shot('demo-complete-desktop.png');
  if (a11y) await axeCheck(p, `${label} complete`);
}

(async () => {
  // 1. Static isolation: the demo's import graph never reaches the API, auth or token code.
  {
    const graph = importGraph(path.join(ROOT, 'src/features/kycDemo/KycDemoPage.tsx'));
    const forbidden = graph.filter((f) => /src\/api\/|src\/config\/env|features\/onboarding\/api|utils\/tokenStorage|features\/auth\//.test(f));
    ok('static: demo import graph excludes API client, KYC service, auth and token storage', forbidden.length === 0, forbidden.join(', '));
    const demoSrc = fs.readdirSync(path.join(ROOT, 'src/features/kycDemo')).map((f) => fs.readFileSync(path.join(ROOT, 'src/features/kycDemo', f), 'utf8')).join('\n');
    ok('static: demo code has no fetch, axios, XHR or storage calls', !/\bfetch\(|axios|XMLHttpRequest|localStorage|sessionStorage|document\.cookie/.test(demoSrc.replace(/^\s*(\*|\/\/).*$/gm, '')));
    const real = ['src/features/onboarding', 'src/features/auth', 'src/api'];
    const touched = spawnSync('git', ['diff', '--name-only', 'origin/feature/figma-design-alignment', '--', ...real], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
    ok('static: real KYC, auth and API files are unchanged', touched === '', touched);
  }

  // 2. Production builds contain no demo code, with or without the flag.
  for (const [label, env] of [['without flag', {}], ['with VITE_KYC_DEMO=true', { VITE_KYC_DEMO: 'true' }]]) {
    const out = build(env);
    ok(`build ${label}: succeeds`, out.ok, out.ok ? '' : out.log.slice(0, 300));
    const leaks = ['DEMO MODE', 'Simulated verification complete', '/demo/kyc', 'Take simulated shot', 'createKycSimulator'].filter((s) => out.text.includes(s));
    ok(`build ${label}: no demo route or text in the bundle`, out.ok && leaks.length === 0, leaks.join(', '));
  }

  const b = await chromium.launch();

  // 3. Flag off: /demo/kyc does not exist on the normal dev server.
  {
    const ctx = await newContext(b);
    const p = await ctx.newPage();
    await p.route(API + '/**', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"Unauthorized"}' }));
    await p.goto(BASE + '/demo/kyc');
    await p.waitForTimeout(800);
    ok('flag off: no demo banner at /demo/kyc', !(await p.getByText(BANNER).count()));
    ok('flag off: /demo/kyc is not the demo page', !(await p.getByRole('heading', { name: /demo walkthrough/ }).count()), p.url());
    await ctx.close();
  }

  // 4. Full journeys on the flagged server: no request leaves the browser, nothing is stored.
  for (const [scenario, label, extra] of [
    ['success', 'demo success', { shots: true, a11y: true }],
    ['identity_name_mismatch', 'demo name mismatch', { shots: true }],
    ['liveness_no_face', 'demo no face', {}],
  ]) {
    const ctx = await newContext(b);
    const p = await ctx.newPage();
    const requests = trackRequests(p);
    await p.goto(DEMO_BASE + '/demo/kyc');
    if (scenario !== 'success') await p.getByLabel('Demo outcome').selectOption(scenario);
    await playDemo(p, label, extra);
    const api = requests.filter((u) => u.startsWith(API_ORIGIN));
    ok(`${label}: zero requests to the PaySplit API`, api.length === 0, api.join(', '));
    const outside = external(requests, DEMO_BASE);
    ok(`${label}: zero requests outside the local dev server`, outside.length === 0, outside.slice(0, 5).join(', '));
    const dump = await storageDump(p);
    ok(`${label}: nothing in localStorage, sessionStorage or cookies`, dump === '{"l":{},"s":{},"c":""}', dump);
    await ctx.close();
  }

  // 5. Mobile layout and banner.
  {
    const ctx = await newContext(b, { width: 375, height: 812 });
    const p = await ctx.newPage();
    await p.goto(DEMO_BASE + '/demo/kyc');
    await p.getByRole('heading', { name: 'Profile basics', level: 2 }).waitFor();
    ok('mobile: banner visible', await bannerVisible(p));
    ok('mobile: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await p.screenshot({ path: SHOT_DIR + 'demo-profile-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile profile');
    await ctx.close();
  }

  // 6. After finishing the demo, the real app in the same browser is still unverified and locked.
  {
    const ctx = await newContext(b);
    const p = await ctx.newPage();
    const calls = [];
    await p.route(API + '/**', (route) => {
      const req = route.request();
      const key = `${req.method()} ${req.url().replace(API, '').split('?')[0]}`;
      calls.push(key);
      const replies = {
        'GET /auth/me': [200, { user: { firstName: 'Paul', lastName: 'Clarke', email: 'paul@example.com' }, onboarding: { progress: { percent: 20 } } }],
        'GET /kyc/status': [200, { status: 'not_started', currentStep: 'profile', steps: { profile: 'pending', identity: 'pending', liveness: 'pending' } }],
        'GET /kyc/countries': [200, [{ code: 'NG', name: 'Nigeria', dialCode: '+234', currency: 'NGN', region: 'nigeria', methods: ['bvn', 'nin'] }]],
        'GET /setup/progress': [200, { progress: { percent: 20 }, setupChecklist: [] }],
        'GET /wallets/w1': [200, { id: 'w1', name: 'Rent', category: { id: 'c1', name: 'Housing', slug: 'housing' }, accentColor: 'green', balance: 5000000, targetAmount: null, totalAllocated: 5000000, totalMovedBack: 0, linkedRule: null, createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z' }],
        'GET /wallets/w1/transactions': [200, { items: [], meta: { page: 1, limit: 10, total: 0 } }],
        'GET /categories': [200, [{ id: 'c1', name: 'Housing', slug: 'housing' }]],
      };
      const [status, body] = replies[key] || [404, { message: 'not mocked' }];
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await p.goto(DEMO_BASE + '/demo/kyc');
    await playDemo(p, 'isolation run');
    ok('isolation: the demo made no API calls', calls.length === 0, calls.join(', '));

    // Now sign in to the real app in the same tab (token set as the real app does).
    await p.evaluate(() => sessionStorage.setItem('paysplit.accessToken', 'ACCESS'));
    await p.goto(DEMO_BASE + '/');
    await p.getByText('Verify your account to unlock splitting').waitFor();
    ok('isolation: dashboard still shows the unverified onboarding prompt', await p.getByText('Verify your account to unlock splitting').isVisible());
    ok('isolation: real KYC status was read from the API', calls.includes('GET /kyc/status'));

    await p.goto(DEMO_BASE + '/onboarding');
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    ok('isolation: real onboarding starts at step 1', await p.getByText('Step 1 of 3', { exact: true }).isVisible());
    ok('isolation: no demo banner in the real app', !(await p.getByText(BANNER).count()));

    await p.goto(DEMO_BASE + '/destinations/wallets/w1');
    await p.getByText('Moving money back to salary unlocks once your identity is verified.').waitFor();
    ok('isolation: moving money stays locked', await p.getByRole('button', { name: 'Move to salary account' }).first().isDisabled());
    ok('isolation: no move request was sent', !calls.some((c) => c.startsWith('POST /wallets/w1/move')));
    await ctx.close();
  }

  await b.close();
  const fails = results.filter((r) => r.startsWith('FAIL'));
  console.log(results.join('\n'));
  console.log(`\n${results.length - fails.length}/${results.length} passed; page errors: ${errs.length}`);
  if (errs.length) console.log(errs.slice(0, 10).join('\n'));
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
