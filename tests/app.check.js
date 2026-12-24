// Automatic app check (D-052). GitHub runs this on every pull request and push to main.
// It opens the app in a real browser at phone and laptop sizes, in dark and Day mode, visits the
// main screens, and fails if any screen throws a script error or breaks an accessibility rule
// (WCAG 2.1 AA, checked by axe-core). The database is replaced by a fake answer, so nothing is
// written to the real Supabase project and results do not depend on live data.
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const now = new Date().toISOString();
const listing = (id, kind, extra) => Object.assign({
  id, title: kind === 'engineer' ? 'Keke engine overhaul' : 'Corolla brake pads', price: 15000,
  type: kind === 'engineer' ? 'repair' : 'part', vehicle_category: kind === 'engineer' ? 'three_wheeler' : 'four_wheeler',
  city: 'Mowe', state: 'Ogun', provider_name: 'Test Shop', provider_id: '22222222-2222-4333-8444-555555555555',
  photos: [], image_url: null, is_active: true, description: 'Test listing', created_at: now, total_count: 3,
  provider_kind: kind, provider_verified: true, provider_rating: 4.5, provider_reviews: 2, stock: 3
}, extra);
const L1 = listing('11111111-2222-4333-8444-555555555551', 'merchant');
const L2 = listing('11111111-2222-4333-8444-555555555552', 'engineer');
const PHOTO = 'https://mypfvwjsqrsiqcgqvrvc.supabase.co/storage/v1/object/public/listing-photos/test/1-1.jpg';
const L3 = listing('11111111-2222-4333-8444-555555555553', 'merchant', { vehicle_category: 'ev_two_wheeler', title: 'EV bike battery', photos: [PHOTO, PHOTO], image_url: PHOTO });

const SCENES = {
  home: '',
  login: "openAuth('login')",
  signup: "openAuth('login'); switchTab('signup')",
  catalogue: "go('catalogue')",
  'listing (merchant)': `go('catalogue'); setTimeout(() => openList('${L1.id}'), 600)`,
  'listing (engineer)': `go('catalogue'); setTimeout(() => openList('${L2.id}'), 600)`,
  'data saver': `toggleDataSaver(); go('catalogue'); setTimeout(() => openList('${L3.id}'), 600)`,
  terms: "go('terms')",
  privacy: "go('privacy')",
  assistant: 'toggleVA()',
  'assistant (AI answer)': `toggleVA(); askAI = async () => ({ reply: 'Dad Shop has pads.\\nOpen one below.', listings: [${JSON.stringify(L1)}] }); $('va-inp').value = 'brake pads'; sendVA()`,
  advertise: 'openAdvertise()'
};

(async () => {
  const browser = await chromium.launch();
  const problems = [];
  for (const theme of ['dark', 'day']) {
    for (const width of [360, 1280]) {
      for (const [name, js] of Object.entries(SCENES)) {
        const ctx = await browser.newContext({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
        const page = await ctx.newPage();
        await page.route('**/*.supabase.co/**', r => {
          const u = r.request().url();
          const body = /search_listings|\/listings/.test(u) ? [L1, L2, L3] : [];
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        });
        if (process.env.SUPABASE_LIB_FILE) { // local runs without internet access to jsDelivr
          await page.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ path: process.env.SUPABASE_LIB_FILE, contentType: 'application/javascript' }));
        }
        const errs = [];
        page.on('pageerror', e => errs.push(e.message));
        await page.goto(BASE);
        await page.waitForTimeout(1200);
        if (theme === 'day') await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'day'));
        if (js) { try { await page.evaluate(js); } catch (e) { errs.push('could not open screen: ' + e.message); } }
        await page.waitForTimeout(1200);
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        const label = `${name} | ${theme} | ${width}px`;
        errs.forEach(e => problems.push(`${label}: script error: ${e}`));
        res.violations.forEach(v => v.nodes.forEach(n =>
          problems.push(`${label}: ${v.id} (${v.impact}) at ${n.target.join(' ')}: ${(n.failureSummary || '').split('\n').slice(1).join(' ').trim()}`)));
        console.log(`${errs.length || res.violations.length ? 'FAIL' : 'ok  '} ${label}`);
        await ctx.close();
      }
    }
  }
  await browser.close();
  if (problems.length) {
    console.log('\nProblems found:\n' + problems.map(p => ' - ' + p).join('\n'));
    process.exit(1);
  }
  console.log('\nAll screens passed.');
})().catch(e => { console.error(e); process.exit(1); });
