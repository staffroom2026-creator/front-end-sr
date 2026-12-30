import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEAM_PREVIEW_HOSTS, LIVE_API_ORIGIN, TEST_API_ORIGIN, resolveApiOrigin } from '../src/services/apiEnvironment.js';

assert.equal(resolveApiOrigin({ development: true }), TEST_API_ORIGIN);
assert.equal(resolveApiOrigin({ vercelEnvironment: 'preview', configured: LIVE_API_ORIGIN }), TEST_API_ORIGIN);
assert.equal(resolveApiOrigin({ vercelEnvironment: 'production', configured: TEST_API_ORIGIN }), LIVE_API_ORIGIN);
assert.equal(resolveApiOrigin({ hostname: 'staffroomng.com' }), LIVE_API_ORIGIN);
assert.equal(resolveApiOrigin({ development: true, configured: 'http://127.0.0.1:8199/' }), 'http://127.0.0.1:8199');
const rewrites = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).rewrites;
for (const host of TEAM_PREVIEW_HOSTS) {
 assert.equal(resolveApiOrigin({ hostname: host, configured: LIVE_API_ORIGIN }), TEST_API_ORIGIN);
 for (const path of ['/api/:path*','/teachers/:path*','/auth/:path*','/health','/uploads/:path*']) {
  const rule = rewrites.find(r => r.source === path && r.has?.some(h => h.type === 'host' && h.value === host));
  assert.equal(rule?.destination, TEST_API_ORIGIN + path, host + ' ' + path);
 }
}
assert.equal(rewrites.find(r=>r.source==='/api/:path*'&&!r.has).destination,LIVE_API_ORIGIN+'/api/:path*');
console.log('PASS: team preview/local API uses APIV1; production routing stays live.');
