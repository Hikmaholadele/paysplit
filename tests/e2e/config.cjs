// Shared settings for the mocked UI suites.
// The suites intercept every request to `${VITE_API_BASE_URL}/api/v1/**` with
// page.route, so the dev server must be started with the same base URL.
const path = require('path');
const fs = require('fs');

const apiBase = (process.env.VITE_API_BASE_URL || 'https://paysplit-be-dev-14573850302.europe-west1.run.app').replace(/\/+$/, '');
const SHOT_DIR = path.join(__dirname, 'screenshots') + path.sep;
fs.mkdirSync(SHOT_DIR, { recursive: true });

module.exports = {
  API: `${apiBase}/api/v1`,
  BASE: (process.env.BASE_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  SHOT_DIR,
};
