// Runs every mocked UI suite in order and prints a summary.
// Usage: node tests/e2e/run-all.cjs [suite-name ...]
const { spawnSync } = require('child_process');
const path = require('path');

const ALL = ['auth', 'kyc-onboarding', 'dashboard', 'wallets', 'beneficiaries', 'split-rules', 'transactions', 'settings-notifications', 'full-app-sweep'];
const suites = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
let failed = 0;
for (const name of suites) {
  const run = spawnSync(process.execPath, [path.join(__dirname, `${name}.cjs`)], { encoding: 'utf8' });
  const out = `${run.stdout}${run.stderr}`;
  const pass = (out.match(/^PASS /gm) || []).length;
  const fail = (out.match(/^FAIL /gm) || []).length;
  const crashed = run.status !== 0 || /CRASH/.test(out);
  if (fail || crashed) failed++;
  console.log(`${name.padEnd(24)} ${pass} passed, ${fail} failed${crashed ? ', CRASHED' : ''}`);
  if (fail || crashed) console.log(out.split('\n').filter((l) => l.startsWith('FAIL') || l.includes('CRASH')).join('\n'));
}
process.exit(failed ? 1 : 0);
