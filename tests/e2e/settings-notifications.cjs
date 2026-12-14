const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = []; const consoleAll = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const IMG_URL = 'https://cdn.example.com/u1/avatar.png';

function prefs() {
  const ch = () => ({ salaryReceived: true, splitCompleted: true, transferUpdates: false, accountUpdates: true });
  return { push: ch(), sms: ch(), email: ch() };
}
function notes(n = 25, unread = 3) {
  return Array.from({ length: n }, (_, i) => ({
    id: `n${i + 1}`, title: i === 0 ? 'Salary received' : i === 1 ? 'Partner offer' : `Split completed ${i}`,
    body: i === 0 ? '₦850,000.00 arrived in your salary account.' : i === 1 ? 'Visit our partner site.' : 'Your split run finished.',
    type: i === 0 ? 'salary_received' : 'split_completed', isRead: i >= unread,
    createdAt: new Date(Date.UTC(2026, 11, 13, 9, 30 - i)).toISOString(),
    data: i === 0 ? { transactionId: 't1' } : i === 1 ? { link: 'https://evil.example.com/phish' } : {},
  }));
}
function backend(o = {}) {
  const s = { me: { firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com' }, profile: { user: { firstName: 'Ada', lastName: 'Obi', email: 'ada@example.com', phoneNumber: '+2348031234567', profileImageUrl: o.image ?? null, ...(o.locked !== undefined ? { nameLocked: o.locked } : {}) }, accountId: 'PS-000123', memberSince: '2026-01-15T10:00:00Z', tier: 'tier_1' }, prefs: o.prefs ?? prefs(), notes: o.notes ?? notes(), kyc: o.kyc ?? 'in_progress' };
  const unreadCount = () => s.notes.filter((n) => !n.isRead).length;
  return {
    s,
    handlers: {
      'GET /auth/me': () => [200, { user: s.me, onboarding: { progress: { percent: 100 } } }],
      'POST /auth/logout': () => [200, {}],
      'GET /kyc/status': () => [200, { status: s.kyc, currentStep: 'done' }],
      'GET /users/me/profile': () => (o.profileFail && o.profileFail-- > 0 ? [500, {}] : [200, s.profile]),
      'PATCH /users/me': async (req) => {
        const body = req.postDataJSON(); await sleep(o.delay ?? 0);
        if (o.patchError) return o.patchError;
        Object.assign(s.profile.user, body); Object.assign(s.me, body);
        return [200, s.profile.user];
      },
      'PUT /users/me/profile-image': async () => {
        await sleep(o.delay ?? 0);
        if (o.imageError) return o.imageError;
        s.profile.user.profileImageUrl = IMG_URL; return [200, { profileImageUrl: IMG_URL }];
      },
      'DELETE /users/me/profile-image': () => { s.profile.user.profileImageUrl = null; return [200, {}]; },
      'GET /users/me/notification-preferences': () => (o.prefsFail && o.prefsFail-- > 0 ? [500, {}] : [200, s.prefs]),
      'PUT /users/me/notification-preferences': async (req) => {
        const body = req.postDataJSON(); await sleep(o.delay ?? 0);
        if (o.prefsSaveFail && o.prefsSaveFail-- > 0) return [500, { message: 'x' }];
        for (const [c, v] of Object.entries(body)) Object.assign(s.prefs[c], v);
        return [200, s.prefs];
      },
      'POST /auth/password/change': async () => {
        await sleep(o.delay ?? 0);
        if (o.pwError) return o.pwError;
        return [200, { accessToken: 'NEWTOKEN' }];
      },
      'GET /notifications': (req) => {
        const u = new URL(req.url());
        if (o.notesFail && (o.notesFailStatus === 401 || u.searchParams.get('limit') !== '1') && o.notesFail-- > 0) return [o.notesFailStatus ?? 500, { message: 'x' }]; const page = Number(u.searchParams.get('page')); const limit = Number(u.searchParams.get('limit'));
        const all = u.searchParams.get('unreadOnly') === 'true' ? s.notes.filter((n) => !n.isRead) : s.notes;
        return [200, { items: all.slice((page - 1) * limit, page * limit), meta: { page, limit, total: all.length }, unreadCount: unreadCount() }];
      },
      'POST /notifications/read-all': async () => { await sleep(o.delay ?? 0); if (o.readFail) return [500, { message: 'Could not update notifications.' }]; s.notes.forEach((n) => (n.isRead = true)); return [200, {}]; },
      'GET /transactions/t1': () => [200, { id: 't1', reference: 'PSX1', description: 'Salary credit', type: 'salary', amount: 85000000, signedAmount: 85000000, direction: 'in', status: 'success', createdAt: '2026-12-13T08:30:00Z' }],
      'GET /dashboard/summary': () => [200, {}],
      'GET /dashboard/cash-flow': () => [200, { items: [] }],
      'GET /split-rules/summary': () => [200, {}],
      'GET /transactions': () => [200, { items: [] }],
      'GET /setup/income': () => [200, {}],
      'GET /salary-account': () => [200, {}],
    },
    dynamic: async (method, path) => {
      const m = /^\/notifications\/([^/]+)\/read$/.exec(path);
      if (method === 'POST' && m) {
        await sleep(o.delay ?? 0);
        if (o.readFail) return [500, { message: 'Could not update the notification.' }];
        const n = s.notes.find((x) => x.id === m[1]); if (n) n.isRead = true; return [200, {}];
      }
      return null;
    },
  };
}
async function setup(b, be, vp = { width: 1440, height: 900 }, remember = false) {
  const ctx = await b.newContext({ viewport: vp });
  await ctx.addInitScript((r) => { if (!localStorage.getItem('paysplit.accessToken') && !sessionStorage.getItem('paysplit.accessToken') && !sessionStorage.getItem('seeded')) { (r ? localStorage : sessionStorage).setItem('paysplit.accessToken', 'ACCESS'); sessionStorage.setItem('seeded', '1'); } }, remember);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { consoleAll.push(m.text()); if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  p._calls = [];
  await p.route('https://cdn.example.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname.replace('/api/v1', ''); const key = `${req.method()} ${path}`;
    p._calls.push({ key, url: req.url(), headers: req.headers(), body: req.postData(), ct: req.headers()['content-type'] });
    const h = be.handlers[key];
    const res = h ? await h(req) : await be.dynamic(req.method(), path, req);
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
const storageDump = (p) => p.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));

(async () => {
  const b = await chromium.launch();

  // A + B: settings shell, profile load, edit (unlocked)
  {
    const be = backend({ delay: 700 });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings');
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    ok('A /settings redirects to /settings/profile', p.url().endsWith('/settings/profile'));
    ok('A one Profile & Setting page with all sections', (await p.getByRole('heading', { level: 1, name: 'Profile & Setting' }).isVisible()) && (await p.getByRole('heading', { name: 'Salary Income Source' }).isVisible()) && (await p.getByRole('heading', { name: 'Notifications', exact: true }).isVisible()) && (await p.getByRole('heading', { name: 'Security' }).isVisible()));
    const t = await main(p);
    ok('A placeholder replaced', !t.includes('Task 11'));
    ok('B profile values shown', (await p.getByLabel('First name').inputValue()) === 'Ada' && (await p.getByLabel('Email address').inputValue()) === 'ada@example.com' && (await p.getByLabel('Phone number').inputValue()) === '+2348031234567');
    ok('B email read-only, names editable when KYC not approved', (await p.getByLabel('Email address').getAttribute('readonly')) !== null && (await p.getByLabel('First name').getAttribute('readonly')) === null);
    ok('B account details shown', t.includes('PS-000123') && t.includes('Tier 1') && t.includes('Member since'));
    ok('B save disabled until changed', await p.getByRole('button', { name: 'Save changes' }).isDisabled());
    await p.screenshot({ path: SHOT + 't11-profile-desktop.png', fullPage: true });
    await axeCheck(p, 'profile page');

    // C: phone validation
    await p.getByLabel('Phone number').fill('080-abc');
    await p.getByRole('button', { name: 'Save changes' }).click();
    ok('C invalid characters rejected client-side', (await main(p)).includes('Use digits, with an optional +') && calls(p, 'PATCH /users/me').length === 0);
    await p.getByLabel('Phone number').fill('+1 23');
    await p.getByRole('button', { name: 'Save changes' }).click();
    ok('C too short rejected', (await main(p)).includes('7 to 15 digits') && calls(p, 'PATCH /users/me').length === 0);
    ok('C phone marked invalid', (await p.getByLabel('Phone number').getAttribute('aria-invalid')) === 'true');

    // B: valid save, non-Nigerian number allowed
    await p.getByLabel('First name').fill('Adaeze');
    await p.getByLabel('Phone number').fill('+44 7400 123456');
    const meBefore = calls(p, 'GET /auth/me').length;
    await p.getByRole('button', { name: 'Save changes' }).click();
    await sleep(250);
    ok('B no success before API confirms', !(await main(p)).includes('have been saved'));
    await p.getByText('Your personal details have been saved.').waitFor();
    const body = JSON.parse(calls(p, 'PATCH /users/me')[0].body);
    ok('B PATCH sends only changed fields, phone normalised', JSON.stringify(body) === JSON.stringify({ firstName: 'Adaeze', phoneNumber: '+447400123456' }), JSON.stringify(body));
    await sleep(300);
    ok('B /auth/me refreshed so shell updates', calls(p, 'GET /auth/me').length > meBefore);
    await p.getByRole('button', { name: 'Account' }).click();
    ok('B account panel shows new name', await p.getByRole('dialog').getByText('Adaeze Obi').isVisible());
    await p.keyboard.press('Escape');

    await p.context().close();
  }

  // C2: server phone error + D locked names
  {
    const be = backend({ locked: true, patchError: [422, { code: 'INVALID_PHONE', message: 'Invalid phone' }] });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    const t = await main(p);
    ok('D locked: banner and read-only names', t.includes('Your name is locked') && (await p.getByLabel('First name').getAttribute('readonly')) !== null && (await p.getByLabel('Last name').getAttribute('readonly')) !== null);
    await p.getByLabel('First name').fill('Changed').catch(() => {});
    ok('D locked name cannot be typed into', (await p.getByLabel('First name').inputValue()) === 'Ada');
    await p.getByLabel('Phone number').fill('+234 803 999 0000');
    await p.getByRole('button', { name: 'Save changes' }).click();
    await p.getByText('That phone number is not valid').waitFor();
    const body = JSON.parse(calls(p, 'PATCH /users/me')[0].body);
    ok('D PATCH excludes names when locked', JSON.stringify(body) === JSON.stringify({ phoneNumber: '+2348039990000' }), JSON.stringify(body));
    ok('C 422 INVALID_PHONE shown on the field', (await p.getByLabel('Phone number').getAttribute('aria-invalid')) === 'true' && !(await main(p)).includes('have been saved'));
    await p.waitForTimeout(300); // let the Save button finish its colour transition back from the saving state
    await axeCheck(p, 'profile locked');
    await p.context().close();
  }
  {
    // D2: lock from KYC status, 409 NAME_LOCKED message
    const be = backend({ kyc: 'approved' });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    ok('D lock inferred from KYC approved', (await p.getByLabel('First name').getAttribute('readonly')) !== null);
    await p.context().close();
    const be2 = backend({ kyc: 'in_progress', patchError: [409, { code: 'NAME_LOCKED', message: 'Name locked' }] });
    const p2 = await setup(b, be2);
    await p2.goto(BASE + '/settings/profile');
    await p2.getByLabel('Last name').fill('Obi-Okafor');
    await p2.getByRole('button', { name: 'Save changes' }).click();
    await p2.getByText('Your name is locked because your identity has been verified').waitFor();
    ok('D 409 NAME_LOCKED handled', true);
    await p2.context().close();
  }
  {
    // A2: profile load error + retry
    const be = backend({ profileFail: 2 });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('button', { name: 'Try again' }).waitFor();
    ok('A profile error state', (await main(p)).includes('We could not load your profile'));
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    ok('A retry loads profile', true);
    await p.context().close();
  }

  // E: profile image
  {
    const be = backend({ delay: 600 });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('button', { name: 'Add profile photo' }).waitFor();
    const input = p.locator('input[type=file]');
    ok('E file input accepts PNG/JPG/WebP', (await input.getAttribute('accept')) === 'image/png,image/jpeg,image/webp');
    await input.setInputFiles({ name: 'doc.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    ok('E wrong type rejected, no upload', (await main(p)).includes('Choose a PNG, JPG or WebP image.') && calls(p, 'PUT /users/me/profile-image').length === 0);
    await input.setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 1) });
    ok('E over 5 MB rejected, no upload', (await main(p)).includes('larger than 5 MB') && calls(p, 'PUT /users/me/profile-image').length === 0);
    await input.setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await p.getByRole('button', { name: 'Upload photo' }).waitFor();
    const t = await main(p);
    ok('E preview shown before upload', t.includes('Preview of me.png') && (await p.locator('main img').first().getAttribute('src')).startsWith('blob:'));
    ok('E nothing uploaded on pick', calls(p, 'PUT /users/me/profile-image').length === 0);
    await p.screenshot({ path: SHOT + 't11-photo-preview.png', fullPage: false });
    await p.getByRole('button', { name: 'Upload photo' }).click();
    await sleep(200);
    ok('E progress shown during upload', (await p.getByRole('progressbar').count()) === 1 && !(await main(p)).includes('has been updated'));
    await p.getByText('Your profile photo has been updated.').waitFor();
    const c = calls(p, 'PUT /users/me/profile-image')[0];
    ok('E multipart with field "image"', c.ct.startsWith('multipart/form-data') && c.body.includes('name="image"; filename="me.png"'));
    ok('E header avatar uses returned URL', (await p.locator('header button[aria-label="Account"] img').getAttribute('src')) === IMG_URL);
    ok('E image not stored in browser storage', !(await storageDump(p)).includes('avatar') && !(await storageDump(p)).includes('blob:'));
    await p.getByRole('button', { name: 'Remove photo' }).click();
    await p.getByRole('dialog', { name: 'Remove your profile photo?' }).getByRole('button', { name: 'Remove photo' }).click();
    await p.getByText('Your profile photo has been removed.').waitFor();
    ok('E DELETE called, header avatar cleared', calls(p, 'DELETE /users/me/profile-image').length === 1 && (await p.locator('header button[aria-label="Account"] img').count()) === 0);
    await p.context().close();
  }
  {
    const be = backend({ imageError: [413, { message: 'Payload too large' }] });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.locator('input[type=file]').setInputFiles({ name: 'me.webp', mimeType: 'image/webp', buffer: PNG });
    await p.getByRole('button', { name: 'Upload photo' }).click();
    await p.getByText('This image is larger than 5 MB').waitFor();
    ok('E 413 from API handled', !(await main(p)).includes('has been updated'));
    await p.context().close();
  }

  // F: notification preferences
  {
    const be = backend({ delay: 600, prefsSaveFail: 1 });
    be.s.prefs.sms.accountUpdates = undefined; delete be.s.prefs.sms.accountUpdates;
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/notifications');
    await p.getByRole('switch', { name: 'Email: Salary received' }).waitFor();
    const t = await main(p);
    ok('F email delivered today, push/SMS stored for later', t.includes('Only email is sent today') && t.includes('nothing is sent by push or SMS yet') && (t.match(/Not sent yet/g) || []).length === 2);
    ok('F 12 categories x channels, only API categories', (await p.getByRole('switch').count()) === 11 && t.includes('Salary received') && t.includes('Split completed') && t.includes('Transfer updates') && t.includes('Account updates'));
    ok('F missing toggle shown as not available', (await p.getByText('SMS, Account updates: not available').count()) === 1);
    ok('F values from API', (await p.getByRole('switch', { name: 'Email: Transfer updates' }).isChecked()) === false && (await p.getByRole('switch', { name: 'Push: Salary received' }).isChecked()) === true);
    await p.screenshot({ path: SHOT + 't11-preferences-desktop.png', fullPage: true });
    // The deep link scrolls this section under the sticky header's edge, so the previous section's Save
    // button sits behind the header, which axe's target-size rule reports. Check from the top.
    await p.evaluate(() => window.scrollTo(0, 0));
    await axeCheck(p, 'preferences page');
    await p.getByRole('switch', { name: 'Email: Salary received' }).click();
    await p.getByRole('switch', { name: 'SMS: Transfer updates' }).click();
    ok('F unsaved changes counted', (await main(p)).includes('2 unsaved changes') && calls(p, 'PUT /users/me/notification-preferences').length === 0);
    await p.getByRole('button', { name: 'Save preferences' }).click();
    await p.getByRole('alert').waitFor();
    ok('F failed save keeps draft unsaved, no success', (await main(p)).includes('2 unsaved changes') && !(await main(p)).includes('have been saved'));
    await p.getByRole('button', { name: 'Save preferences' }).click();
    await sleep(250);
    ok('F no success while saving', !(await main(p)).includes('have been saved'));
    await p.getByText('Your notification preferences have been saved.').waitFor();
    const body = JSON.parse(calls(p, 'PUT /users/me/notification-preferences').pop().body);
    ok('F partial PUT with only changed toggles', JSON.stringify(body) === JSON.stringify({ email: { salaryReceived: false }, sms: { transferUpdates: true } }), JSON.stringify(body));
    ok('F saved state reflects API', !(await main(p)).includes('unsaved') && (await p.getByRole('switch', { name: 'Email: Salary received' }).isChecked()) === false);
    await p.getByRole('switch', { name: 'Push: Split completed' }).click();
    await p.getByRole('button', { name: 'Discard changes' }).click();
    ok('F discard restores saved', (await p.getByRole('switch', { name: 'Push: Split completed' }).isChecked()) === true);
    await p.context().close();
  }
  {
    const be = backend({ prefsFail: 2 });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/notifications');
    await p.getByRole('button', { name: 'Try again' }).waitFor();
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByRole('switch', { name: 'Email: Salary received' }).waitFor();
    ok('F load error + retry', true);
    await p.context().close();
  }

  // G: password change
  const PW_OLD = 'OldPass#2026'; const PW_NEW = 'NewPass#2027';
  {
    const be = backend({ pwError: [401, { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect' }] });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/security');
    await p.getByRole('heading', { name: 'Security' }).waitFor();
    const t0 = await main(p);
    ok('G no 2FA/session/device management claims', !/two-factor|2FA|active sessions|devices you|manage devices/i.test(t0));
    await axeCheck(p, 'security page');
    await p.getByRole('button', { name: 'Change password' }).click();
    let t = await main(p);
    ok('G empty submit errors', t.includes('Enter your current password.') && t.includes('Create a password.') && t.includes('Confirm your password.') && calls(p, 'POST /auth/password/change').length === 0);
    await p.getByLabel('Current password').fill(PW_OLD);
    await p.getByLabel('New password', { exact: true }).fill('weakpass');
    await p.getByLabel('Confirm new password').fill('weakpass2');
    await p.getByRole('button', { name: 'Change password' }).click();
    t = await main(p);
    ok('G weak password + mismatch rejected', t.includes('does not meet all the requirements') && t.includes('Passwords do not match.') && calls(p, 'POST /auth/password/change').length === 0);
    await p.getByLabel('New password', { exact: true }).fill(PW_OLD);
    await p.getByLabel('Confirm new password').fill(PW_OLD);
    await p.getByRole('button', { name: 'Change password' }).click();
    ok('G same as current rejected client-side', (await main(p)).includes('must be different') && calls(p, 'POST /auth/password/change').length === 0);
    await p.getByLabel('New password', { exact: true }).fill(PW_NEW);
    await p.getByLabel('Confirm new password').fill(PW_NEW);
    const toggle = p.getByRole('button', { name: 'Show password' }).first();
    await toggle.click();
    ok('G visibility toggle', (await p.getByLabel('Current password').getAttribute('type')) === 'text');
    await p.getByRole('button', { name: 'Hide password' }).first().click();
    await p.getByRole('button', { name: 'Change password' }).click();
    await p.getByText('Your current password is incorrect.').waitFor();
    await sleep(300);
    const c = calls(p, 'POST /auth/password/change')[0];
    ok('G body has the three documented fields', JSON.stringify(Object.keys(JSON.parse(c.body))) === JSON.stringify(['currentPassword', 'newPassword', 'confirmPassword']));
    ok('G 401 INVALID_CURRENT_PASSWORD does not sign out', p.url().endsWith('/settings/security') && (await p.evaluate(() => sessionStorage.getItem('paysplit.accessToken'))) === 'ACCESS');
    ok('G passwords not in URL', !p.url().includes('Pass'));
    await p.context().close();
  }
  {
    const be = backend({ pwError: [409, { code: 'PASSWORD_UNCHANGED', message: 'Unchanged' }] });
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/security');
    await p.getByLabel('Current password').fill(PW_OLD);
    await p.getByLabel('New password', { exact: true }).fill(PW_NEW);
    await p.getByLabel('Confirm new password').fill(PW_NEW);
    await p.getByRole('button', { name: 'Change password' }).click();
    await p.getByText('must be different from your current password').waitFor();
    ok('G 409 PASSWORD_UNCHANGED on new password field', (await p.getByLabel('New password', { exact: true }).getAttribute('aria-invalid')) === 'true');
    await p.context().close();
  }
  for (const remember of [false, true]) {
    const be = backend({ delay: 600 });
    const p = await setup(b, be, undefined, remember);
    await p.goto(BASE + '/settings/security');
    await p.getByLabel('Current password').fill(PW_OLD);
    await p.getByLabel('New password', { exact: true }).fill(PW_NEW);
    await p.getByLabel('Confirm new password').fill(PW_NEW);
    await p.getByRole('button', { name: 'Change password' }).click();
    await sleep(250);
    ok(`G (${remember ? 'remembered' : 'session'}) no success before API confirms`, !(await main(p)).includes('has been changed'));
    await p.getByText('Your password has been changed.').waitFor();
    ok(`G (${remember ? 'remembered' : 'session'}) fields cleared`, (await p.getByLabel('Current password').inputValue()) === '' && (await p.getByLabel('New password', { exact: true }).inputValue()) === '' && (await p.getByLabel('Confirm new password').inputValue()) === '');
    const store = await p.evaluate(() => ({ l: localStorage.getItem('paysplit.accessToken'), s: sessionStorage.getItem('paysplit.accessToken') }));
    ok(`G (${remember ? 'remembered' : 'session'}) token replaced in same storage`, remember ? store.l === 'NEWTOKEN' && store.s === null : store.s === 'NEWTOKEN' && store.l === null, JSON.stringify(store));
    const dump = await storageDump(p);
    ok(`G (${remember ? 'remembered' : 'session'}) passwords not stored or logged`, !dump.includes(PW_OLD) && !dump.includes(PW_NEW) && !consoleAll.some((m) => m.includes(PW_OLD) || m.includes(PW_NEW)));
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    ok(`G (${remember ? 'remembered' : 'session'}) next request uses new token`, calls(p, 'GET /users/me/profile').pop().headers.authorization === 'Bearer NEWTOKEN');
    if (!remember) await p.screenshot({ path: SHOT + 't11-security-desktop.png', fullPage: true });
    await p.context().close();
  }

  // H: notification centre
  {
    const be = backend({ delay: 500 });
    const p = await setup(b, be);
    await p.goto(BASE + '/');
    const bell = p.locator('header a[href="/notifications"]');
    await p.getByRole('link', { name: 'Notifications, 3 unread' }).waitFor();
    ok('H bell shows unread count from API', (await bell.innerText()).trim() === '3');
    const countCall = calls(p, 'GET /notifications')[0].url;
    ok('H badge uses smallest page', new URL(countCall).searchParams.get('limit') === '1');
    await bell.click();
    await p.getByRole('heading', { name: 'Notifications', level: 1 }).waitFor();
    await p.getByText('Salary received').first().waitFor();
    let t = await main(p);
    ok('H list shows titles, bodies, dates', t.includes('Salary received') && t.includes('₦850,000.00 arrived') && /Dec 2026|13 Dec/.test(t));
    ok('H unread marked (visual dot + sr text)', (await p.locator('main li:has-text("Unread:")').count()) === 3 && t.includes('You have 3 unread notifications'));
    ok('H supported internal link only', (await p.getByRole('link', { name: 'Salary received' }).getAttribute('href')) === '/transactions/t1' && (await p.locator('main a[href*="evil"]').count()) === 0 && (await p.getByRole('link', { name: 'Partner offer' }).count()) === 0);
    ok('H paginated (20 per page)', (await p.locator('main ul > li:not(nav li)').count()) === 20 && (await p.locator('[aria-current="page"][aria-label="Page 1 of 2"]').count()) === 1);
    await p.screenshot({ path: SHOT + 't11-notifications-desktop.png', fullPage: true });
    await axeCheck(p, 'notifications page');
    await p.getByRole('button', { name: 'Next' }).click();
    await p.locator('[aria-current="page"][aria-label="Page 2 of 2"]').waitFor();
    ok('H page 2 in URL', new URL(p.url()).searchParams.get('page') === '2');
    await p.getByRole('tab', { name: 'Unread' }).click();
    await p.waitForURL(/filter=unread/);
    await p.locator('[aria-current="page"][aria-label="Page 2 of 2"]').waitFor({ state: 'detached' });
    const q = new URL(calls(p, 'GET /notifications').pop().url).searchParams;
    ok('H unread filter: unreadOnly=true, page reset', q.get('unreadOnly') === 'true' && q.get('page') === '1' && !new URL(p.url()).searchParams.get('page'));
    await p.locator('main li').nth(2).waitFor();
    ok('H unread view lists 3', (await p.locator('main ul > li:not(nav li)').count()) === 3);
    // mark one read
    await p.getByRole('button', { name: 'Mark as read: Split completed 2' }).click();
    await sleep(200);
    ok('H no UI change before API confirms', (await p.locator('main ul > li:not(nav li)').count()) === 3 && (await bell.innerText()).trim() === '3');
    await p.getByRole('button', { name: 'Mark as read: Split completed 2' }).waitFor({ state: 'detached' });
    await sleep(300);
    ok('H mark read: POST, removed from unread view, badge 2', calls(p, 'POST /notifications/n3/read').length === 1 && (await p.locator('main ul > li:not(nav li)').count()) === 2 && (await bell.innerText()).trim() === '2');
    await p.getByRole('tab', { name: 'All' }).click();
    await p.waitForURL((u) => !u.search.includes('unread'));
    await p.locator('[aria-current="page"][aria-label="Page 1 of 2"]').waitFor();
    await p.getByRole('button', { name: 'Mark all as read' }).click();
    await sleep(200);
    ok('H mark all: nothing changes before API confirms', (await p.locator('main li:has-text("Unread:")').count()) === 2);
    await p.getByText('Unread:').first().waitFor({ state: 'detached' });
    ok('H mark all: POST read-all, all read, badge cleared', calls(p, 'POST /notifications/read-all').length === 1 && (await p.locator('main li:has-text("Unread:")').count()) === 0 && (await bell.getAttribute('aria-label')) === 'Notifications' && (await p.getByRole('button', { name: 'Mark all as read' }).isDisabled()));
    await p.getByRole('tab', { name: 'Unread' }).click();
    await p.getByText('You are all caught up').waitFor();
    ok('H empty unread state', true);
    await p.context().close();
  }
  {
    // open linked notification marks it read and navigates
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/notifications');
    await p.getByRole('link', { name: 'Salary received' }).click();
    await p.waitForURL(/\/transactions\/t1$/);
    await sleep(400);
    ok('H opening a linked item navigates and marks read', calls(p, 'POST /notifications/n1/read').length === 1);
    ok('H badge refreshed after open', (await p.locator('header a[href="/notifications"]').innerText()).trim() === '2');
    await p.context().close();
  }
  {
    // failures
    const be = backend({ readFail: true, notesFail: 2 });
    const p = await setup(b, be);
    await p.goto(BASE + '/notifications');
    await p.getByRole('button', { name: 'Try again' }).waitFor();
    ok('H error state', (await main(p)).includes('We could not load your notifications'));
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByRole('button', { name: 'Mark as read: Salary received' }).waitFor();
    await p.getByRole('button', { name: 'Mark as read: Salary received' }).click();
    await p.getByText('Could not update the notification.').waitFor();
    ok('H failed mark read keeps item unread', (await p.locator('main li:has-text("Unread:")').count()) === 3);
    await p.getByRole('button', { name: 'Mark all as read' }).click();
    await p.getByText('Could not update notifications.').waitFor();
    ok('H failed mark all keeps items unread', (await p.locator('main li:has-text("Unread:")').count()) === 3);
    await p.context().close();
  }
  {
    const be = backend({ notes: [] });
    const p = await setup(b, be);
    await p.goto(BASE + '/notifications');
    await p.getByText('No notifications yet').waitFor();
    ok('H empty state, no badge', (await p.locator('header a[href="/notifications"]').getAttribute('aria-label')) === 'Notifications');
    await p.context().close();
  }

  // I: auth behaviour preserved
  {
    const be = backend({ notesFail: 5, notesFailStatus: 401 });
    const p = await setup(b, be);
    await p.goto(BASE + '/notifications');
    await p.waitForURL(/\/login/);
    ok('I a 401 on a normal request still signs out', true);
    await p.context().close();
  }
  {
    const be = backend();
    const p = await setup(b, be);
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('button', { name: 'Account' }).click();
    await p.getByRole('dialog').getByRole('link', { name: 'View profile' }).waitFor();
    ok('I account menu links to profile settings', (await p.getByRole('dialog').getByRole('link', { name: 'View profile' }).getAttribute('href')) === '/settings/profile');
    await p.getByRole('button', { name: 'Log out' }).click();
    await p.getByRole('button', { name: 'Sign out' }).click();
    await p.waitForURL(/\/login/);
    ok('I logout still works', calls(p, 'POST /auth/logout').length === 1 && (await p.evaluate(() => sessionStorage.getItem('paysplit.accessToken'))) === null);
    await p.context().close();
  }

  // J: mobile
  {
    const be = backend({ image: IMG_URL });
    const p = await setup(b, be, { width: 375, height: 812 });
    await p.goto(BASE + '/settings/profile');
    await p.getByRole('heading', { name: 'Personal details' }).waitFor();
    ok('J mobile sections stacked', await p.getByRole('heading', { name: 'Security' }).count() === 1);
    ok('J mobile page no horizontal overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    ok('J header avatar from profile', (await p.locator('header button[aria-label="Account"] img').getAttribute('src')) === IMG_URL);
    await p.screenshot({ path: SHOT + 't11-profile-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile profile');
    await p.goto(BASE + '/settings/notifications');
    await p.getByRole('switch', { name: 'Email: Salary received' }).waitFor();
    ok('J mobile preferences no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't11-preferences-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile preferences');
    await p.goto(BASE + '/settings/security');
    await p.getByRole('heading', { name: 'Security' }).waitFor();
    await p.screenshot({ path: SHOT + 't11-security-mobile.png', fullPage: true });
    await p.locator('header a[href="/notifications"]').click();
    await p.getByText('Salary received').first().waitFor();
    ok('J mobile notifications no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    await p.screenshot({ path: SHOT + 't11-notifications-mobile.png', fullPage: true });
    await axeCheck(p, 'mobile notifications');
    await p.context().close();
  }

  await b.close();
  results.push(`Console/page errors: ${errs.length ? errs.join(' | ') : 'none'}`);
  console.log(results.join('\n'));
  const fails = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(`\n${results.length - 1 - fails}/${results.length - 1} passed`);
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
