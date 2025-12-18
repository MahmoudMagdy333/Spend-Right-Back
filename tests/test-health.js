const axios = require('axios');

// Usage:
//   node tests/test-health.js                    # defaults to http://localhost:3000
//   HEALTH_URL=https://myapp.vercel.app node tests/test-health.js
//   node tests/test-health.js https://myapp.vercel.app

const DEFAULT_BASE = 'http://localhost:3000';
const arg = process.argv[2];
const envUrl = process.env.HEALTH_URL || process.env.BASE_URL || process.env.URL;
let base = arg || envUrl || DEFAULT_BASE;

if (base === '--help' || base === '-h') {
  console.log('Usage: node tests/test-health.js [baseUrl]');
  console.log('You can also set HEALTH_URL env var. Examples:');
  console.log('  HEALTH_URL=https://myapp.vercel.app node tests/test-health.js');
  console.log('  node tests/test-health.js https://myapp.vercel.app');
  process.exit(0);
}

function makeHealthUrl(input) {
  try {
    const url = new URL(input);
    if ((url.pathname || '').endsWith('/health')) return url.toString();
    url.pathname = (url.pathname && url.pathname !== '/' ? url.pathname.replace(/\/$/, '') : '') + '/health';
    return url.toString();
  } catch (e) {
    // If input isn't a full URL, assume http and build one
    let host = input;
    if (!/^https?:\/\//i.test(host)) host = 'http://' + host;
    const url = new URL(host);
    url.pathname = (url.pathname && url.pathname !== '/' ? url.pathname.replace(/\/$/, '') : '') + '/health';
    return url.toString();
  }
}

const url = makeHealthUrl(base);

async function testHealth() {
  try {
    const res = await axios.get(url, { timeout: 5000 });
    console.log('URL:', url);
    console.log('Status:', res.status);
    console.log('Body:', res.data);
    if (res.status === 200) process.exit(0);
    process.exit(2);
  } catch (err) {
    console.error('Request failed:', err.message);
    if (err.response) console.error('Response:', err.response.status, err.response.data);
    process.exit(1);
  }
}

testHealth();
