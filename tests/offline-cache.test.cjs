// Run with: node tests/offline-cache.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
async function run() {
  const handlers = {}, removed = [];
  let claimed = false;
  const keys = ['led-frame-calc-v2.14', 'led-frame-calc-v2.15', 'led-frame-calc-v2.16', 'unrelated-app-v1'];
  const caches = { keys: async () => keys, delete: async k => { removed.push(k); return true; } };
  const self = { addEventListener: (name, fn) => handlers[name] = fn, clients: { claim: async () => { claimed = true; } } };
  const source = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  new Function('self', 'caches', source)(self, caches);
  let pending;
  handlers.activate({ waitUntil: p => pending = p });
  await pending;
  assert.deepEqual(removed, ['led-frame-calc-v2.14', 'led-frame-calc-v2.15']);
  assert.equal(claimed, true);
  console.log('PASS: old calculator cache removed; unrelated cache preserved');
}
run().catch(e => { console.error(e); process.exitCode = 1; });

