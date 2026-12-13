const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra='') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };

// Mock backend: records calls, never logs secrets.
function mock(page, handlers) {
  const calls = [];
  return page.route(API + '/**', async (route) => {
    const req = route.request();
    const path = req.url().replace(API, '').split('?')[0];
    const key = `${req.method()} ${path}`;
    calls.push({ key, auth: req.headers()['authorization'] || null, body: req.postDataJSON?.() ?? null });
    page._calls = calls;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204 });
    const h = handlers[key];
    if (!h) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'not mocked' }) });
    const [status, body] = typeof h === 'function' ? h(req) : h;
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}
async function newPage(b, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  return p;
}
async function axeCheck(p, name) {
  await p.addScriptTag({ content: axe });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a','wcag2aa','wcag21aa','wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0,3).join(' | ')}`));
  ok(`axe ${name}`, v.length === 0, v.join('; '));
}
const me = [200, { user: { firstName: 'Paul', lastName: 'Clarke', email: 'paul@example.com' }, onboarding: { progress: { percent: 34 } } }];

(async () => {
  const b = await chromium.launch();

  // 1. Signup -> verify -> set password -> welcome
  {
    const p = await newPage(b);
    await mock(p, {
      'POST /auth/signup': [201, { message: 'Account created' }],
      'POST /auth/email/resend': [200, { resendAvailableInSeconds: 42 }],
      'POST /auth/email/verify': (req) => req.postDataJSON().code === '123456' ? [200, { setupToken: 'SETUP' }] : [401, { message: 'Invalid or expired code' }],
      'POST /auth/password/set': [200, { accessToken: 'ACCESS1', user: { firstName: 'Paul' }, onboarding: {} }],
      'GET /auth/me': me,
    });
    await p.goto(BASE + '/signup'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: SHOT_DIR + 't4-signup-desktop.png' });
    await axeCheck(p, 'signup');
    await p.getByRole('button', { name: 'Continue' }).click();
    ok('signup shows validation errors', await p.getByText('Enter your first name.').isVisible() && await p.getByText('Enter your email address.').isVisible());
    await p.getByLabel('First name').fill('Paul'); await p.getByLabel('Last name').fill('Clarke'); await p.getByLabel('Email').fill(' Paul@Example.com ');
    await p.getByRole('button', { name: 'Continue' }).click();
    await p.waitForURL('**/verify-email');
    ok('signup posts trimmed lowercase email', JSON.stringify(p._calls.find(c => c.key === 'POST /auth/signup').body) === JSON.stringify({ firstName: 'Paul', lastName: 'Clarke', email: 'paul@example.com' }));
    await p.screenshot({ path: SHOT_DIR + 't4-verify-desktop.png' });
    await axeCheck(p, 'verify-email');
    await p.getByRole('button', { name: 'Resend code' }).click();
    await p.getByText(/request a new one in 4[12]s/).waitFor();
    ok('resend shows backend cooldown', true);
    await p.getByLabel('Digit 1 of 6').fill('999999');
    await p.getByRole('button', { name: 'Verify email' }).click();
    await p.getByText(/invalid, expired or already used/).waitFor();
    ok('invalid code message shown and boxes cleared', (await p.getByLabel('Digit 1 of 6').inputValue()) === '');
    // paste a code
    await p.getByLabel('Digit 1 of 6').focus();
    await p.evaluate(() => { const dt = new DataTransfer(); dt.setData('text', '123456'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    ok('paste fills all 6 boxes', (await p.getByLabel('Digit 6 of 6').inputValue()) === '6');
    await p.getByRole('button', { name: 'Verify email' }).click();
    await p.waitForURL('**/set-password');
    await p.screenshot({ path: SHOT_DIR + 't4-set-password-desktop.png' });
    await axeCheck(p, 'set-password');
    await p.getByPlaceholder('Create a password').fill('weak');
    await p.getByLabel('Confirm password').fill('weak2');
    await p.getByRole('button', { name: 'Create password' }).click();
    ok('weak password rejected client-side', await p.getByText('does not meet all the requirements').isVisible() && await p.getByText('Passwords do not match.').isVisible());
    await p.getByPlaceholder('Create a password').fill('Str0ng!Pass');
    await p.getByLabel('Confirm password').fill('Str0ng!Pass');
    await p.getByRole('button', { name: 'Create password' }).click();
    await p.waitForURL('**/welcome');
    const setCall = p._calls.find(c => c.key === 'POST /auth/password/set');
    ok('password set uses setup token as bearer', setCall.auth === 'Bearer SETUP');
    ok('session token in sessionStorage (not remembered)', await p.evaluate(() => sessionStorage.getItem('paysplit.accessToken') === 'ACCESS1' && !localStorage.getItem('paysplit.accessToken')));
    ok('no password/code/setup token in storage', await p.evaluate(() => !JSON.stringify({ ...localStorage, ...sessionStorage }).match(/Str0ng|123456|SETUP/)));
    ok('/auth/me called after password set with session token', p._calls.some(c => c.key === 'GET /auth/me' && c.auth === 'Bearer ACCESS1'));
    await p.getByRole('heading', { name: /Welcome to PaySplit, Paul/ }).waitFor();
    await p.screenshot({ path: SHOT_DIR + 't4-welcome-desktop.png' });
    await axeCheck(p, 'welcome');
    // set-password after refresh with no pending token
    await p.goto(BASE + '/login'); await p.waitForURL(u => !u.pathname.startsWith('/login'));
    ok('signed-in user visiting /login is redirected', new URL(p.url()).pathname === '/');
    await p.context().close();
  }

  // 2. Login: invalid, setup incomplete, success with remember me + onboarding redirect, `token` field variant
  {
    const p = await newPage(b);
    let mode = 'invalid';
    await mock(p, {
      'POST /auth/login': () => mode === 'invalid' ? [401, { message: 'Invalid credentials' }]
        : mode === 'incomplete' ? [401, { code: 'ACCOUNT_SETUP_INCOMPLETE', message: 'Account setup incomplete' }]
        : [200, { token: 'ACCESS2', user: { firstName: 'Paul' }, onboarding: { progress: { percent: 34 } } }],
      'GET /auth/me': me,
      'POST /auth/logout': [200, {}],
    });
    await p.goto(BASE + '/login'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: SHOT_DIR + 't4-login-desktop.png' });
    await axeCheck(p, 'login');
    await p.getByLabel('Email').fill('paul@example.com'); await p.getByPlaceholder('Enter your password').fill('Wrong1!x');
    await p.getByRole('button', { name: 'Show password' }).click();
    ok('show password toggles type', (await p.getByPlaceholder('Enter your password').getAttribute('type')) === 'text');
    await p.getByRole('button', { name: 'Sign in' }).click();
    await p.getByText('Incorrect email or password.').waitFor();
    ok('invalid credentials message, stays on login', new URL(p.url()).pathname === '/login');
    mode = 'incomplete';
    await p.getByRole('button', { name: 'Sign in' }).click();
    await p.waitForURL('**/verify-email');
    await p.getByText('Your account setup is not finished').waitFor();
    ok('ACCOUNT_SETUP_INCOMPLETE goes to verify email', true);
    await p.goto(BASE + '/login');
    mode = 'ok';
    await p.getByLabel('Email').fill('paul@example.com'); await p.getByPlaceholder('Enter your password').fill('Str0ng!Pass');
    await p.getByLabel('Remember for 30 days').check();
    await p.getByRole('button', { name: 'Sign in' }).click();
    await p.waitForURL('**/onboarding');
    ok('login with onboarding 34% redirects to /onboarding', true);
    ok('login body has rememberMe true', p._calls.find(c => c.key === 'POST /auth/login' && c.body.rememberMe === true) !== undefined);
    ok('`token` response field accepted; remembered token in localStorage', await p.evaluate(() => localStorage.getItem('paysplit.accessToken') === 'ACCESS2' && !sessionStorage.getItem('paysplit.accessToken')));
    // refresh restores session
    await p.goto(BASE + '/transactions'); await p.getByRole('heading', { name: 'Transactions' }).waitFor();
    ok('session restored after reload (protected page shown)', new URL(p.url()).pathname === '/transactions');
    await p.screenshot({ path: SHOT_DIR + 't4-app-signed-in.png' });
    // logout
    await p.getByRole('button', { name: 'Account' }).click();
    await p.getByRole('dialog', { name: 'Paul Clarke' }).waitFor();
    await axeCheck(p, 'account modal');
    await p.getByRole('button', { name: 'Log out' }).click();
    await p.getByRole('dialog', { name: 'Sign out of PaySplit?' }).waitFor();
    await p.getByRole('button', { name: 'Sign out', exact: true }).click();
    await p.waitForURL('**/login');
    ok('logout calls backend with bearer and clears storage', p._calls.some(c => c.key === 'POST /auth/logout' && c.auth === 'Bearer ACCESS2') && await p.evaluate(() => !localStorage.getItem('paysplit.accessToken')));
    await p.getByText('You have been signed out.').waitFor({ timeout: 5000 }).catch(() => {});
    ok('signed out notice', await p.getByText('You have been signed out.').isVisible());
    await p.goto(BASE + '/split-rules'); await p.waitForURL('**/login');
    ok('protected route redirects to login when signed out', true);
    // returns to "from" after login
    await p.getByLabel('Email').fill('paul@example.com'); await p.getByPlaceholder('Enter your password').fill('Str0ng!Pass');
    await p.getByRole('button', { name: 'Sign in' }).click();
    await p.waitForURL('**/split-rules');
    ok('after login returns to originally requested page', true);
    await p.context().close();
  }

  // 3. Expired session: stored token, /auth/me 401 on load; and 401 mid-session
  {
    const p = await newPage(b);
    let meStatus = 200;
    await mock(p, { 'GET /auth/me': () => meStatus === 200 ? me : [401, { message: 'Unauthorized' }] });
    await p.goto(BASE + '/login');
    await p.evaluate(() => localStorage.setItem('paysplit.accessToken', 'OLD'));
    meStatus = 401;
    await p.goto(BASE + '/'); await p.waitForURL('**/login');
    ok('invalid stored token on load -> login, token cleared', await p.evaluate(() => !localStorage.getItem('paysplit.accessToken')));
    await p.getByText('Your session has expired').waitFor({ timeout: 5000 }).catch(() => {});
    ok('expired session notice shown', await p.getByText('Your session has expired').isVisible());
    await p.context().close();
  }

  // 4. Forgot password
  {
    const p = await newPage(b, { width: 390, height: 844 });
    await mock(p, {
      'POST /auth/password/forgot': [200, {}],
      'POST /auth/password/verify-code': (req) => req.postDataJSON().code === '654321' ? [200, {}] : [401, { message: 'Invalid or expired code' }],
      'POST /auth/password/reset': [200, {}],
    });
    await p.goto(BASE + '/login'); await p.waitForLoadState('networkidle');
    await p.screenshot({ path: SHOT_DIR + 't4-login-mobile.png', fullPage: true });
    await axeCheck(p, 'login mobile');
    await p.getByRole('link', { name: 'Forgot password?' }).click();
    await p.getByRole('heading', { name: 'Reset your password' }).waitFor();
    await p.getByLabel('Email').fill('paul@example.com');
    await p.getByRole('button', { name: 'Send reset code' }).click();
    await p.getByLabel('Digit 1 of 6').waitFor({ timeout: 5000 }).catch(async () => { console.log('DEBUG', p.url(), await p.locator('body').innerText()); throw new Error('no code step'); });
    await p.screenshot({ path: SHOT_DIR + 't4-reset-code-mobile.png', fullPage: true });
    await axeCheck(p, 'reset code mobile');
    await p.getByLabel('Digit 1 of 6').fill('111111');
    await p.getByRole('button', { name: 'Verify code' }).click();
    await p.getByText(/invalid, expired or already used/).waitFor();
    ok('invalid reset code handled', true);
    await p.getByLabel('Digit 1 of 6').fill('654321');
    await p.getByRole('button', { name: 'Verify code' }).click();
    await p.getByPlaceholder('Create a new password').fill('N3w!Password');
    await p.getByLabel('Confirm new password').fill('N3w!Password');
    await p.screenshot({ path: SHOT_DIR + 't4-reset-password-mobile.png', fullPage: true });
    await p.getByRole('button', { name: 'Reset password' }).click();
    await p.waitForURL('**/login');
    ok('reset body is {email,newPassword}', JSON.stringify(p._calls.find(c => c.key === 'POST /auth/password/reset').body) === JSON.stringify({ email: 'paul@example.com', newPassword: 'N3w!Password' }));
    await p.getByText('Your password has been reset').waitFor({ timeout: 5000 }).catch(() => {});
    ok('back on login with success notice and email prefilled', await p.getByText('Your password has been reset').isVisible() && (await p.getByLabel('Email').inputValue()) === 'paul@example.com');
    await p.context().close();
  }

  // 5. Network failure message
  {
    const p = await newPage(b, { width: 390, height: 844 });
    await p.route(API + '/**', r => r.abort());
    await p.goto(BASE + '/signup');
    await p.screenshot({ path: SHOT_DIR + 't4-signup-mobile.png', fullPage: true });
    await p.getByLabel('First name').fill('A'); await p.getByLabel('Last name').fill('B'); await p.getByLabel('Email').fill('a@b.co');
    await p.getByRole('button', { name: 'Continue' }).click();
    await p.getByText(/could not reach PaySplit/).waitFor();
    ok('network failure shows friendly message', true);
    await p.context().close();
  }

  console.log(results.join('\n'));
  console.log('page errors:', errs.length ? errs : 'none');
  await b.close();
})().catch(e => { console.log(results.join('\n')); console.error('SCRIPT ERROR', e.message); process.exit(1); });
