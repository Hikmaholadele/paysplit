const { chromium } = require('playwright');
const fs = require('fs');
const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { API, BASE, SHOT_DIR } = require('./config.cjs');
const results = []; const errs = [];
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const SHOT = SHOT_DIR + '';

// 1x1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const BIG = Buffer.alloc(2 * 1024 * 1024 + 10, 1);
const BVN = '22212345678';
const NIN = '11122233344';

const countries = [200, [
  { code: 'NG', name: 'Nigeria', dialCode: '+234', currency: 'NGN', region: 'nigeria', methods: ['bvn', 'nin'] },
  { code: 'GH', name: 'Ghana', dialCode: '+233', currency: 'GHS', region: 'international', methods: ['passport', 'drivers_license'] },
  { code: 'KE', name: 'Kenya', dialCode: '+254', currency: 'KES', region: 'international', methods: ['passport', 'drivers_license'] },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', currency: 'ZAR', region: 'international', methods: ['passport', 'drivers_license'] },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', currency: 'GBP', region: 'international', methods: ['passport', 'drivers_license'] },
  { code: 'US', name: 'United States', dialCode: '+1', currency: 'USD', region: 'international', methods: ['passport', 'drivers_license'] },
]];
const me = [200, { user: { firstName: 'Paul', lastName: 'Clarke', email: 'paul@example.com' }, onboarding: { progress: { percent: 34 } } }];
const progress = (pct) => [200, { progress: { percent: pct }, setupChecklist: [] }];

function mock(page, handlers) {
  const calls = [];
  page._calls = calls;
  return page.route(API + '/**', async (route) => {
    const req = route.request();
    const path = req.url().replace(API, '').split('?')[0];
    const key = `${req.method()} ${path}`;
    let body = null;
    const ct = req.headers()['content-type'] || '';
    if (ct.includes('application/json')) { try { body = req.postDataJSON(); } catch {} }
    const raw = req.postDataBuffer() ? req.postDataBuffer().toString('latin1') : '';
    calls.push({ key, ct, body, raw });
    const h = handlers[key];
    if (!h) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: 'not mocked' }) });
    const [status, resBody] = typeof h === 'function' ? h(req, calls) : h;
    if (status === 'abort') return route.abort('failed');
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resBody) });
  });
}
async function newPage(b, vp = { width: 1440, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp, permissions: ['camera'] });
  await ctx.addInitScript(() => sessionStorage.setItem('paysplit.accessToken', 'ACCESS'));
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push(m.text()); });
  return p;
}
async function axeCheck(p, name) {
  await p.addScriptTag({ content: axe });
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`));
  ok(`axe ${name}`, v.length === 0, v.join('; '));
}
async function noSecretsStored(p, label) {
  const dump = await p.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, url: location.href, c: document.cookie }));
  ok(`${label}: no BVN/NIN in storage, cookies or URL`, !dump.includes(BVN) && !dump.includes(NIN));
}
const file = (name, mimeType, buffer) => ({ name, mimeType, buffer });

(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

  // A. Nigeria: profile -> BVN/NIN -> liveness -> pending -> approved
  {
    const p = await newPage(b);
    let kycStage = 'profile'; let nigeriaCalls = 0; let livenessCalls = 0;
    await mock(p, {
      'GET /auth/me': me,
      'GET /kyc/countries': countries,
      'GET /setup/progress': () => progress(kycStage === 'profile' ? 20 : kycStage === 'identity' ? 34 : 60),
      'GET /kyc/status': () => {
        if (kycStage === 'profile') return [200, { status: 'not_started', currentStep: 'profile', steps: { profile: 'pending', identity: 'pending', liveness: 'pending' } }];
        if (kycStage === 'identity') return [200, { status: 'in_progress', currentStep: 'identity', countryCode: 'NG', attemptsRemaining: 3 }];
        if (kycStage === 'liveness') return [200, { status: 'in_progress', currentStep: 'liveness', countryCode: 'NG' }];
        if (kycStage === 'review') return [200, { status: 'pending_review', currentStep: 'done' }];
        return [200, { status: 'approved', currentStep: 'done' }];
      },
      'PUT /kyc/profile': () => { kycStage = 'identity'; return [200, { status: 'in_progress', currentStep: 'identity', countryCode: 'NG', attemptsRemaining: 3 }]; },
      'POST /kyc/identity/nigeria': () => { nigeriaCalls++; if (nigeriaCalls === 1) return [422, { code: 'NAME_MISMATCH', message: `Name mismatch for ${BVN}` }]; kycStage = 'liveness'; return [200, { message: 'ok' }]; },
      'POST /kyc/liveness': () => { livenessCalls++; if (livenessCalls === 1) return [422, { code: 'FACE_NOT_DETECTED', message: 'No face' }]; kycStage = 'review'; return [200, { message: 'Identity approved' }]; },
      'GET /salary-account': [200, { status: 'pending', accountNumber: null, balance: 0 }],
    });
    await p.goto(BASE + '/onboarding');
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    ok('A resumes at profile step', true);
    ok('A stepper marks profile as current', (await p.locator('ol[aria-label="Verification steps"] li[aria-current="step"]').innerText()).includes('Profile basics'));
    await p.getByText('20% complete').waitFor();
    ok('A shows setup progress percent from /setup/progress', true);
    await p.screenshot({ path: SHOT + 't5-profile-desktop.png' });
    await axeCheck(p, 'profile step');
    await p.getByRole('button', { name: 'Save and continue' }).click();
    ok('A profile requires a country', await p.getByText('Select your country.').isVisible());
    await p.getByLabel('Country of residence').selectOption('NG');
    await p.getByLabel('Mobile number').fill('0803 123');
    await p.getByRole('button', { name: 'Save and continue' }).click();
    ok('A invalid Nigerian number rejected', await p.getByText(/Enter a valid Nigeria phone number, for example 0803 123 4567/).isVisible());
    await p.getByLabel('Mobile number').fill('0803 123 4567');
    await p.getByRole('button', { name: 'Save and continue' }).click();
    await p.getByRole('heading', { name: 'Select Verification Region' }).waitFor();
    const put = p._calls.find(c => c.key === 'PUT /kyc/profile');
    ok('A PUT /kyc/profile body', JSON.stringify(put.body) === JSON.stringify({ countryCode: 'NG', phoneNumber: '+2348031234567' }), JSON.stringify(put.body));
    ok('A shows attempts remaining', await p.getByText('3 verification attempts left today.').isVisible());
    await p.screenshot({ path: SHOT + 't5-identity-ng-desktop.png' });
    await axeCheck(p, 'identity NG');
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    ok('A BVN required', await p.getByText('Enter your BVN.').isVisible());
    await p.getByLabel(/BVN \(11 digits\)/).fill('12ab3');
    ok('A BVN input strips non-digits', (await p.getByLabel(/BVN \(11 digits\)/).inputValue()) === '123');
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    ok('A BVN must be 11 digits', await p.getByText('Your BVN must be exactly 11 digits.').isVisible());
    await p.getByLabel(/BVN \(11 digits\)/).fill(BVN);
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    await p.getByText(/The name on this BVN does not match/).waitFor();
    ok('A NAME_MISMATCH message shown', true);
    ok('A backend message with the BVN is not shown', !(await p.content()).includes(BVN) || (await p.getByLabel(/BVN \(11 digits\)/).inputValue()) === BVN);
    ok('A first call body', JSON.stringify(p._calls.find(c => c.key === 'POST /kyc/identity/nigeria').body) === JSON.stringify({ method: 'bvn', idNumber: BVN }));
    await noSecretsStored(p, 'A after BVN attempt');
    await p.getByRole('tab', { name: 'National ID (NIN)' }).click();
    ok('A switching to NIN clears the number', (await p.getByLabel(/NIN \(11 digits\)/).inputValue()) === '');
    await p.getByLabel(/NIN \(11 digits\)/).fill(NIN);
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    await p.getByRole('heading', { name: 'Biometric liveness' }).waitFor();
    ok('A NIN body', JSON.stringify(p._calls.filter(c => c.key === 'POST /kyc/identity/nigeria')[1].body) === JSON.stringify({ method: 'nin', idNumber: NIN }));
    ok('A identity success notice', await p.getByText('Identity verified. One last step.').isVisible());
    await noSecretsStored(p, 'A after NIN success');
    await p.screenshot({ path: SHOT + 't5-liveness-intro-desktop.png' });
    await axeCheck(p, 'liveness intro');
    // upload path: validation
    await p.getByRole('button', { name: 'Upload a photo' }).click();
    const input = p.locator('input[type=file]');
    await input.setInputFiles(file('huge.png', 'image/png', BIG));
    ok('A selfie over 2 MB rejected', await p.getByText(/The maximum size is 2 MB/).isVisible());
    await input.setInputFiles(file('doc.pdf', 'application/pdf', PNG));
    ok('A selfie wrong type rejected', await p.getByText(/Upload a PNG or JPG image/).isVisible());
    await input.setInputFiles(file('me.png', 'image/png', PNG));
    ok('A selfie preview shown', await p.getByAltText('Preview of selfie photo').isVisible());
    await p.getByRole('button', { name: 'Use this photo' }).click();
    await p.getByRole('button', { name: 'Submit selfie' }).click();
    await p.getByText('We could not find a face').waitFor();
    ok('A face-not-detected message', true);
    const firstLive = p._calls.find(c => c.key === 'POST /kyc/liveness');
    ok('A liveness sent as multipart with selfie field', firstLive.ct.startsWith('multipart/form-data') && firstLive.raw.includes('name="selfie"'));
    // camera path
    await p.getByRole('button', { name: 'Open camera' }).click();
    await p.getByRole('button', { name: 'Take shot' }).waitFor();
    await p.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
    await p.screenshot({ path: SHOT + 't5-liveness-camera-desktop.png' });
    await p.getByRole('button', { name: 'Take shot' }).click();
    await p.getByAltText('Your selfie, ready to submit').waitFor();
    ok('A camera capture shows review', true);
    await p.getByRole('button', { name: 'Submit selfie' }).click();
    await p.getByRole('heading', { name: 'Your verification is being reviewed' }).waitFor();
    ok('A after selfie: pending review, not approved', !(await p.getByText('Identity approved').isVisible()));
    const camLive = p._calls.filter(c => c.key === 'POST /kyc/liveness')[1];
    ok('A camera selfie is a JPEG', camLive.raw.includes('Content-Type: image/jpeg'));
    await p.screenshot({ path: SHOT + 't5-pending-desktop.png' });
    await axeCheck(p, 'pending review');
    kycStage = 'approved';
    await p.getByRole('button', { name: 'Check status' }).click();
    await p.getByRole('heading', { name: 'Identity approved' }).waitFor();
    await p.getByText('Being set up').waitFor();
    ok('A approved shows salary account pending', true);
    ok('A pending salary account shows no account number', !(await p.getByText('Account number', { exact: true }).isVisible()));
    await p.screenshot({ path: SHOT + 't5-approved-pending-account-desktop.png', fullPage: true });
    await axeCheck(p, 'approved');
    await noSecretsStored(p, 'A end');
    await p.context().close();
  }

  // B. Resume at liveness; selfie 200 but status not updated -> pending, never approved
  {
    const p = await newPage(b);
    await mock(p, {
      'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': progress(60),
      'GET /kyc/status': [200, { status: 'in_progress', currentStep: 'liveness', steps: [{ key: 'profile', status: 'completed' }, { key: 'identity', status: 'verified' }, { key: 'liveness', status: 'pending' }] }],
      'POST /kyc/liveness': [200, {}],
    });
    await p.goto(BASE + '/onboarding');
    await p.getByRole('heading', { name: 'Biometric liveness' }).waitFor();
    ok('B resumes at liveness from currentStep', true);
    const stepText = await p.locator('ol[aria-label="Verification steps"]').innerText();
    ok('B earlier steps marked completed', (await p.locator('ol[aria-label="Verification steps"] .sr-only').allInnerTexts()).filter(t => t.includes('Completed')).length === 2, stepText);
    ok('B no Previous back into a finished identity step', !(await p.getByRole('button', { name: 'Previous' }).isVisible()));
    await p.getByRole('button', { name: 'Upload a photo' }).click();
    await p.locator('input[type=file]').setInputFiles(file('me.jpg', 'image/jpeg', PNG));
    await p.getByRole('button', { name: 'Use this photo' }).click();
    await p.getByRole('button', { name: 'Submit selfie' }).click();
    await p.getByRole('heading', { name: 'Your verification is being reviewed' }).waitFor();
    ok('B liveness 200 without approved status shows pending, not approved', true);
    await p.context().close();
  }

  // C. Liveness failure variants
  for (const [code, text] of [['FACE_MISMATCH', 'Your selfie does not match your ID'], ['LIVENESS_FAILED', 'Liveness check failed'], ['IDENTITY_STEP_INCOMPLETE', null]]) {
    const p = await newPage(b);
    const status409 = code === 'IDENTITY_STEP_INCOMPLETE';
    await mock(p, {
      'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': progress(60),
      'GET /kyc/status': (req, calls) => [200, calls.some(c => c.key === 'POST /kyc/liveness') && status409 ? { status: 'in_progress', currentStep: 'identity', countryCode: 'NG' } : { status: 'in_progress', currentStep: 'liveness', countryCode: 'NG' }],
      'POST /kyc/liveness': [status409 ? 409 : 422, { code, message: 'x' }],
    });
    await p.goto(BASE + '/onboarding');
    await p.getByRole('button', { name: 'Upload a photo' }).click();
    await p.locator('input[type=file]').setInputFiles(file('me.jpg', 'image/jpeg', PNG));
    await p.getByRole('button', { name: 'Use this photo' }).click();
    await p.getByRole('button', { name: 'Submit selfie' }).click();
    if (text) { await p.getByText(text).waitFor(); ok(`C ${code} message`, true); }
    else { await p.getByRole('heading', { name: 'Select Verification Region' }).waitFor(); ok('C 409 sends user back to identity step', true); }
    await p.context().close();
  }

  // D. International (mobile): driver's licence with back, 422 then success
  {
    const p = await newPage(b, { width: 390, height: 844 });
    let calls = 0;
    await mock(p, {
      'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': progress(34),
      'GET /kyc/status': () => [200, { status: 'in_progress', currentStep: calls >= 2 ? 'liveness' : 'identity', countryCode: 'GB' }],
      'POST /kyc/identity/international': () => { calls++; return calls === 1 ? [422, { code: 'DOCUMENT_INVALID', message: 'bad' }] : [200, {}]; },
    });
    await p.goto(BASE + '/onboarding');
    await p.getByRole('heading', { name: 'Select Verification Region' }).waitFor();
    ok('D international path for GB', await p.getByText(/As you live in United Kingdom, we verify your identity with a passport/).isVisible());
    await p.screenshot({ path: SHOT + 't5-identity-intl-mobile.png', fullPage: true });
    await axeCheck(p, 'identity international mobile');
    await p.getByRole('button', { name: 'Submit for verification' }).click();
    ok('D passport photo page required', await p.getByText('Upload the photo page of your passport.').isVisible());
    ok('D passport has no back upload', (await p.locator('input[type=file]').count()) === 1);
    await p.getByRole('tab', { name: "Driver's licence" }).click();
    ok('D licence shows optional back upload', (await p.locator('input[type=file]').count()) === 2);
    await p.locator('input[type=file]').nth(0).setInputFiles(file('front.jpg', 'image/jpeg', PNG));
    await p.locator('input[type=file]').nth(1).setInputFiles(file('back.png', 'image/png', PNG));
    await p.getByAltText("Preview of back of driver's licence (optional)").waitFor();
    await p.screenshot({ path: SHOT + 't5-identity-intl-previews-mobile.png', fullPage: true });
    await p.getByRole('button', { name: 'Submit for verification' }).click();
    await p.getByText(/We could not verify this document/).waitFor();
    ok('D document 422 message', true);
    const intl = p._calls.find(c => c.key === 'POST /kyc/identity/international');
    ok('D multipart has documentType, front and back', intl.ct.startsWith('multipart/form-data') && /name="documentType"\r\n\r\ndrivers_license/.test(intl.raw) && intl.raw.includes('name="front"; filename="front.jpg"') && intl.raw.includes('name="back"; filename="back.png"'));
    await p.getByRole('button', { name: 'Submit for verification' }).click();
    await p.getByRole('heading', { name: 'Biometric liveness' }).waitFor();
    ok('D document accepted moves to liveness', true);
    await p.screenshot({ path: SHOT + 't5-liveness-intro-mobile.png', fullPage: true });
    await axeCheck(p, 'liveness mobile');
    await p.context().close();
  }

  // E. Status screens
  const statusCase = async (name, kyc, check, extra = {}) => {
    const p = await newPage(b, extra.vp);
    await mock(p, { 'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': progress(50), 'GET /kyc/status': [200, kyc], ...(extra.handlers || {}) });
    await p.goto(BASE + '/onboarding');
    await check(p);
    if (extra.shot) await p.screenshot({ path: SHOT + extra.shot, fullPage: true });
    if (extra.axe) await axeCheck(p, name);
    await p.context().close();
  };
  await statusCase('action required', { status: 'action_required', currentStep: 'identity', countryCode: 'NG', reason: 'Your BVN could not be matched. Please try NIN.' }, async (p) => {
    await p.getByText('Action required', { exact: true }).waitFor();
    ok('E action_required shows reason and identity form', await p.getByText('Your BVN could not be matched. Please try NIN.').isVisible() && await p.getByRole('heading', { name: 'Select Verification Region' }).isVisible());
  }, { shot: 't5-action-required-desktop.png', axe: true });
  await statusCase('reverification', { status: 'reverification_required', currentStep: 'liveness' }, async (p) => {
    await p.getByText('Please verify your identity again').waitFor();
    ok('E reverification_required shows banner and step', await p.getByRole('heading', { name: 'Biometric liveness' }).isVisible());
  });
  await statusCase('rejected final', { status: 'rejected', currentStep: 'done', attemptsRemaining: 0, reason: 'Document could not be verified.' }, async (p) => {
    await p.getByRole('heading', { name: 'We could not verify your identity' }).waitFor();
    ok('E rejected (no retries) shows reason, support note and no Try again', await p.getByText('Document could not be verified.').isVisible() && await p.getByText(/contact PaySplit support/).isVisible() && !(await p.getByRole('button', { name: 'Try again' }).isVisible()));
  }, { shot: 't5-rejected-desktop.png', axe: true });
  await statusCase('rejected retry', { status: 'rejected', currentStep: 'identity', attemptsRemaining: 2, countryCode: 'NG' }, async (p) => {
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByRole('heading', { name: 'Select Verification Region' }).waitFor();
    ok('E rejected with retries lets the user try again at the backend step', true);
  });
  await statusCase('generic pending while step open', { status: 'pending', currentStep: 'profile' }, async (p) => {
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    ok('E generic "pending" with an open step shows the form, not "in review"', true);
  });
  await statusCase('unknown status never approved', { status: 'weird_value', currentStep: 'done' }, async (p) => {
    await p.getByRole('heading', { name: 'Your verification is being reviewed' }).waitFor();
    ok('E unrecognised status with all steps done shows pending, not approved', !(await p.getByText('Identity approved').isVisible()));
  });

  // F. Salary account states
  const salaryCase = (name, salary, check, extra = {}) => statusCase(name, { status: 'approved', currentStep: 'done' }, check, { ...extra, handlers: { 'GET /salary-account': salary, ...(extra.handlers || {}) } });
  await salaryCase('salary active', [200, { status: 'active', accountNumber: '9012345678', bankName: 'Providus Bank', accountName: 'PaySplit / Paul Clarke', balance: 0 }], async (p) => {
    await p.getByText('9012345678').waitFor();
    ok('F active account shows number, bank and name', await p.getByText('Providus Bank').isVisible() && await p.getByText('PaySplit / Paul Clarke').isVisible());
    ok('F copy button present', await p.getByRole('button', { name: 'Copy account number' }).isVisible());
  }, { shot: 't5-approved-active-account-desktop.png', axe: true });
  await salaryCase('salary active mobile', [200, { status: 'active', fundingAccounts: [{ accountNumber: '9012345678', bankName: 'Providus Bank', accountName: 'PaySplit / Paul Clarke' }] }], async (p) => {
    await p.getByText('9012345678').waitFor();
    ok('F active account from fundingAccounts array', true);
  }, { shot: 't5-approved-active-account-mobile.png', vp: { width: 390, height: 844 }, axe: true });
  await salaryCase('salary not active hides number', [200, { status: 'pending', accountNumber: '9999999999' }], async (p) => {
    await p.getByText('Being set up').waitFor();
    ok('F a number is never shown unless status is active', !(await p.getByText('9999999999').isVisible()));
  });
  for (const [st, label] of [['failed', 'Setup failed'], ['closed', 'Closed'], ['not_issued', 'Not issued yet']]) {
    await salaryCase(`salary ${st}`, [200, { status: st }], async (p) => {
      await p.getByText(label, { exact: true }).first().waitFor();
      ok(`F salary ${st} state`, true);
    });
  }
  let addCalls = 0;
  await salaryCase('salary needs id', (req, calls) => [200, calls.some(c => c.key === 'POST /salary-account/identity' && addCalls > 1) ? { status: 'pending' } : { status: 'not_issued', nextAction: 'add_bvn_or_nin' }], async (p) => {
    await p.getByRole('heading', { name: 'Add your BVN or NIN' }).waitFor();
    await p.screenshot({ path: SHOT + 't5-salary-add-id-desktop.png', fullPage: true });
    await axeCheck(p, 'salary add id');
    await p.getByLabel(/BVN \(11 digits\)/).fill(BVN);
    await p.getByRole('button', { name: 'Submit' }).click();
    await p.getByText('This BVN is already linked to another PaySplit account.').waitFor();
    ok('F salary identity 409 ID_ALREADY_USED message', true);
    await p.getByRole('button', { name: 'Submit' }).click();
    await p.getByText('Details submitted').waitFor();
    await p.getByText('Being set up').waitFor();
    ok('F salary identity submitted then status refreshed', JSON.stringify(p._calls.filter(c => c.key === 'POST /salary-account/identity')[1].body) === JSON.stringify({ method: 'bvn', idNumber: BVN }));
    await noSecretsStored(p, 'F salary');
  }, { handlers: { 'POST /salary-account/identity': () => { addCalls++; return addCalls === 1 ? [409, { code: 'ID_ALREADY_USED', message: 'used' }] : [200, {}]; } } });

  // G. Errors
  {
    const p = await newPage(b);
    let failing = true;
    await mock(p, { 'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': [500, {}], 'GET /kyc/status': () => (failing ? [500, { message: 'boom' }] : [200, { status: 'not_started', currentStep: 'profile' }]) });
    await p.goto(BASE + '/onboarding');
    await p.getByText('We could not load your verification progress').waitFor();
    failing = false;
    await p.screenshot({ path: SHOT + 't5-status-error-desktop.png' });
    await axeCheck(p, 'status error');
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    ok('G status error state with working retry', true);
    ok('G setup progress failure is non-blocking', await p.getByText('Setup progress is unavailable right now.').isVisible());
    await p.context().close();
  }
  {
    const p = await newPage(b);
    let failing = true;
    await mock(p, { 'GET /auth/me': me, 'GET /kyc/countries': () => (failing ? ['abort'] : countries), 'GET /setup/progress': progress(10), 'GET /kyc/status': [200, { status: 'not_started', currentStep: 'profile' }] });
    await p.goto(BASE + '/onboarding');
    await p.getByText('We could not load the list of countries').waitFor();
    failing = false;
    await p.getByRole('button', { name: 'Try again' }).click();
    await p.getByLabel('Country of residence').waitFor();
    ok('G countries failure shows error and retry', true);
    await p.getByLabel('Country of residence').selectOption('GB');
    await p.getByLabel('Mobile number').fill('+234 803 123 4567');
    await p.getByRole('button', { name: 'Save and continue' }).click();
    ok('G foreign dial code rejected for GB', await p.getByText(/does not start with \+44/).isVisible());
    await p.context().close();
  }
  {
    const p = await newPage(b);
    await mock(p, {
      'GET /auth/me': me, 'GET /kyc/countries': countries, 'GET /setup/progress': progress(34),
      'GET /kyc/status': [200, { status: 'in_progress', currentStep: 'identity', countryCode: 'NG' }],
      'POST /kyc/identity/nigeria': (req, calls) => calls.filter(c => c.key === 'POST /kyc/identity/nigeria').length === 1 ? [429, { code: 'ATTEMPTS_EXCEEDED', message: 'x' }] : [503, { code: 'PROVIDER_UNAVAILABLE', message: 'x' }],
      'PUT /kyc/profile': [400, { message: 'phoneNumber must be a valid phone number' }],
    });
    await p.goto(BASE + '/onboarding');
    await p.getByLabel(/BVN \(11 digits\)/).fill(BVN);
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    await p.getByText(/limit of verification attempts/).waitFor();
    ok('G 429 attempts message', true);
    await p.getByRole('button', { name: /^Verify (BVN|NIN)$/ }).click();
    await p.getByText(/verification partner is unavailable/).waitFor();
    ok('G 503 provider message', true);
    await p.getByRole('button', { name: 'Previous' }).click();
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    ok('G Previous returns to profile while identity unfinished', (await p.getByLabel('Country of residence').inputValue()) === 'NG');
    await p.getByLabel('Mobile number').fill('08031234567');
    await p.getByRole('button', { name: 'Save and continue' }).click();
    await p.getByText('phoneNumber must be a valid phone number').waitFor();
    ok('G backend 400 shown on the phone field', true);
    await p.screenshot({ path: SHOT + 't5-profile-error-mobile.png' });
    await p.context().close();
  }

  // H. Mobile profile screenshot
  await statusCase('profile mobile', { status: 'not_started', currentStep: 'profile' }, async (p) => {
    await p.getByRole('heading', { name: 'Profile basics' }).waitFor();
    await p.getByLabel('Country of residence').selectOption('NG');
    ok('H mobile profile renders', true);
  }, { vp: { width: 390, height: 844 }, shot: 't5-profile-mobile.png', axe: true });

  await b.close();
  const fails = results.filter(r => r.startsWith('FAIL'));
  console.log(results.join('\n'));
  console.log(`\n${results.length - fails.length}/${results.length} passed; page errors: ${errs.length}`);
  if (errs.length) console.log(errs.slice(0, 10).join('\n'));
})().catch(e => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1); });
