// Checks worker.js (share preview cards) without touching the real database.
import assert from 'node:assert/strict';
import worker from '../worker.js';

const store = new Map();
globalThis.caches = { default: { match: async k => store.get(k.url)?.clone(), put: async (k, r) => { store.set(k.url, r); } } };
let mode = 'ok';
globalThis.fetch = async (u) => {
  if (mode === 'down') throw new Error('network down');
  if (String(u).includes('/rest/v1/listings')) {
    return new Response(JSON.stringify(mode === 'none' ? [] : [{
      title: 'Brake pads <script>alert(1)</script>', price: 15000, type: 'part', vehicle_category: 'four_wheeler',
      city: 'Mowe', provider_name: 'Dad "Shop"', description: 'Genuine', photos: ['https://x.supabase.co/a.jpg'], image_url: null
    }]), { status: 200 });
  }
  if (String(u).includes('get_provider_page')) return new Response(JSON.stringify([{ name: 'Mowe Auto', city: 'Mowe' }]), { status: 200 });
  return new Response('[]', { status: 404 });
};
const env = { ASSETS: { fetch: async r => new Response('ASSET ' + new URL(r.url).pathname) } };
const ctx = { waitUntil: p => p };
const get = async path => { const r = await worker.fetch(new Request('https://tareparts.com' + path), env, ctx); return { status: r.status, text: await r.text() }; };
const meta = (t, prop) => (t.match(new RegExp(`${prop}" content="([^"]*)`)) || [])[1];
const id = n => `11111111-2222-4333-8444-55555555555${n}`;

let r = await get('/l/' + id(1));
assert.equal(r.status, 200);
assert.ok(!r.text.includes('<script>alert'), 'listing title must be escaped');
assert.match(meta(r.text, 'og:title'), /Brake pads &lt;script&gt;/);
assert.match(meta(r.text, 'og:description'), /₦15,000/);
assert.equal(meta(r.text, 'og:image'), 'https://x.supabase.co/a.jpg');
assert.ok(r.text.includes(`location.replace("/#listing/${id(1)}")`));

r = await get('/p/' + id(2));
assert.equal(meta(r.text, 'og:title'), 'Mowe Auto | TaréParts');

mode = 'down';
r = await get('/l/' + id(3));
assert.equal(r.status, 200, 'database down still gives a working page');
assert.match(meta(r.text, 'og:title'), /^TaréParts \|/);

assert.equal((await get('/')).text, 'ASSET /');
assert.equal((await get('/l/not-an-id')).text, 'ASSET /l/not-an-id');
console.log('worker.js: all checks passed');
