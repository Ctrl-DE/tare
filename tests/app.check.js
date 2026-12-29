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
  photos: [], image_url: null, is_active: true, part_condition: kind === 'engineer' ? null : 'tokunbo', description: 'Test listing', created_at: now, total_count: 3,
  provider_kind: kind, provider_verified: true, provider_rating: 4.5, provider_reviews: 2, stock: 3
}, extra);
const L1 = listing('11111111-2222-4333-8444-555555555551', 'merchant');
const L2 = listing('11111111-2222-4333-8444-555555555552', 'engineer');
const PHOTO = 'https://mypfvwjsqrsiqcgqvrvc.supabase.co/storage/v1/object/public/listing-photos/test/1-1.jpg';
const L3 = listing('11111111-2222-4333-8444-555555555553', 'merchant', { vehicle_category: 'ev_two_wheeler', title: 'EV bike battery', part_condition: null, photos: [PHOTO, PHOTO], image_url: PHOTO });

const USER = '33333333-2222-4333-8444-555555555555';
// Made-up adverts, so the check also covers places that are booked (words and photo, every colour, and a finished banner)
const BOOKED = `(() => { const a = (tone, x) => Object.assign({ by: 'Test Tyres', title: 'New tyres, fitted today', text: 'Car, keke and okada sizes.', cta: 'Chat', href: 'https://example.com', img: 'img/stickers/tyres-l.webp', approval: 'TEST', tone }, x);
  ADS['home-billboard'] = [a('yellow')]; ADS['home-shops'] = [a('', { href: 'shop:${L1.provider_id}' })];
  ADS['results-top'] = [a('blue')]; ADS.breakdown = [a('green', { title: 'Olorunwa and Sons Motor Spare Parts Ventures' })]; ADS['results-card'] = [a('')]; ADS.listing = [{ by: 'Test Cover', alt: 'Test Cover banner', href: 'https://example.com', img: 'img/stickers/truck.webp', imgMobile: 'img/stickers/truck.webp', approval: 'TEST' }]; })()`;
const SCENES = {
  home: '',
  'home (electric)': 'setFuel(true)',
  'filters': "go('catalogue').then(() => innerWidth < 960 && showFilters(true))",
  'nothing found': "$('cat-q').value = 'zzz'; go('catalogue'); setTimeout(() => { CAT.items = []; CAT.total = 0; $('cat-grid').innerHTML = catEmpty(); }, 500)",
  'customer dashboard': { role: 'customer', js: "go('dashboard')" },
  'provider dashboard': { role: 'provider', js: "go('dashboard')" },
  'seller: my listings': { role: 'provider', js: "openDash('listings')" },
  'seller: add a listing': { role: 'provider', js: "openDash('add').then(() => { document.getElementById('nl-cond-tokunbo').click(); scrollTo(0, 500); })" },
  'seller: edit a listing': { role: 'provider', js: `openDash('listings').then(() => openEdit('${L1.id}'))` },
  'seller: add a listing, step 2': { role: 'provider', js: "openDash('add').then(() => nlStep(2))" },
  'seller: my shop': { role: 'provider', js: "openDash('shop')" },
  'admin: to review': { role: 'customer', admin: true, js: "openDash('atodo')" },
  'admin: numbers': { role: 'customer', admin: true, js: "openDash('anum')" },
  'admin: places': { role: 'customer', admin: true, js: "openDash('alist')" },
  'provider: shop pin': { role: 'provider', js: "go('dashboard').then(() => openDash('shop'))" },
  'provider page': "openProvider('22222222-2222-4333-8444-555555555555')",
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
  advertise: 'openAdvertise()',
  'advertise (one place chosen)': "openAdvertise('breakdown')",
  'home (adverts booked)': `${BOOKED}; renderAds(); $('spot-home-billboard').scrollIntoView()`,
  'results (adverts booked)': `${BOOKED}; renderAds(); go('catalogue')`,
  'listing (advert booked)': `${BOOKED}; go('catalogue'); setTimeout(() => openList('${L1.id}'), 600)`,
  'breakdown help (advert booked)': `${BOOKED}; renderAds(); go('breakdown')`,
  'results (seller sees empty places)': { role: 'provider', js: "go('catalogue')" },
  'listing (seller sees empty place)': { role: 'provider', js: `go('catalogue'); setTimeout(() => openList('${L1.id}'), 600)` },
  'breakdown help': "go('breakdown')",
  'breakdown map': "go('breakdown').then(() => togglePlaceMap())",
  'report a place': { role: 'customer', js: "go('breakdown').then(() => openPlaceReport(null))" },
  'order with map pin': { role: 'customer', js: `go('catalogue'); setTimeout(() => { openOrder('${L1.id}'); $('or-map').hidden = false; pinMap($('or-map'), { lat: 6.83, lng: 3.43 }, () => {}); }, 600)` }
};
const RESCUE_ROW = { id: L2.id, provider_id: L2.provider_id, title: 'Keke towing, 24 hours', rescue_service: 'tow', price: 20000, provider_name: 'Test Shop', state: 'Ogun', lga: 'Obafemi Owode', place: 'Mowe', photos: [], provider_verified: true, provider_rating: 4.5, provider_reviews: 2, km: 1.5 };
const PLACES = [
  { id: 1, kind: 'tow_hotline', name: 'Mowe Towing', phone: '0803 000 0000', state: 'Ogun', area: 'Mowe junction', note: null, lat: null, lng: null, checked_at: '2026-12-24', km: null },
  { id: 2, kind: 'petrol', name: 'Test Filling Station', phone: null, state: 'Ogun', area: 'Lagos-Ibadan Expressway', note: '24 hours', lat: 6.83, lng: 3.43, checked_at: '2026-12-24', km: 0.4 },
  { id: 3, kind: 'cng', name: 'Test CNG', phone: '0802 000 0000', state: 'Ogun', area: 'Ibafo', note: 'Keke only', lat: 6.80, lng: 3.40, checked_at: null, km: 4 }
];

// axe cannot judge words on top of a gradient, so we measure: every text colour against the lightest
// and the darkest point of the page backdrop. The light moves with the clock, so four hours are measured,
// and once more with the green light of "Electric". Painted panels and the headline are measured as pairs.
async function backdropCheck(page) {
  const out = [];
  await page.addStyleTag({ content: '.band { transition: none !important }' });
  const pairs = await page.evaluate(() => {
    const box = (e, q) => getComputedStyle(e.closest(q)).backgroundColor;
    const of = (sel, q) => [...document.querySelectorAll(sel)].map(e => [e.textContent.trim(), getComputedStyle(e).color, box(e, q)]);
    return { 'vehicle panel': of('.vc-nm, .vc-ds', '.band'), 'headline': of('#page-home h1 .cut', '.bus').map(x => [...x, 3]) };   // big letters need 3 to 1
  });
  await page.addStyleTag({ content: 'body > * { display: none !important }' });
  for (const [when, js] of [['at dawn', 'setLight(6)'], ['at noon', 'setLight(12)'], ['at dusk', 'setLight(19)'], ['at night', 'setLight(1)'], ['with Electric chosen', "document.body.classList.add('ev-on')"]]) {
    await page.evaluate(js);
    await page.waitForTimeout(when.startsWith('with') ? 900 : 60);
    const shot = (await page.screenshot()).toString('base64');
    out.push(...(await page.evaluate(measureBackdrop, shot)).map(m => `${m}, ${when}`));
  }
  const part = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const light = c => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return .2126 * part(r) + .7152 * part(g) + .0722 * part(b); };
  for (const [kind, list] of Object.entries(pairs)) {
    if (!list.length) out.push(`no ${kind} on the home page`);
    for (const [text, ink, box, need = 4.5] of list) {
      const a = light(ink), b = light(box);
      if ((Math.max(a, b) + .05) / (Math.min(a, b) + .05) < need) out.push(`the ${kind} "${text}" cannot be read`);
    }
  }
  return out;
}
// New, Tokunbo or Fairly used (D-076): asked when selling, shown to buyers, searched and never lost
async function conditionCheck(page) {
  return page.evaluate(async () => {
    const out = [], $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms)), sent = [], real = sb.rpc.bind(sb);
    if (!document.querySelector('.lg.mine .t-cond.k-tokunbo')) out.push('the label is missing on My listings');
    if (document.querySelectorAll('.cond-ask').length !== 1) out.push('a part with no label should ask the seller once');
    await openDash('add'); $('nl-title').value = 'Test part'; draftClear(); await wait(500); $('nl-title').value = 'Test part';
    if ((nlMissing(1) || [])[1] !== 'nl-cond-new') out.push('a part can be published without saying its condition');
    $('nl-type').value = 'repair'; typeSwap('nl');
    if (nlMissing(1) || $('nl-cond-box').offsetHeight || !$('nl-rescue-box').offsetHeight) out.push('a repair service is asked for the condition of a part');
    $('nl-type').value = 'part'; typeSwap('nl'); $('nl-cond-used').click();
    if (condField('nl').p_condition !== 'used' || JSON.parse(localStorage.getItem('tare-draft')).cond !== 'used') out.push('the chosen condition is not kept');
    sb.rpc = (fn, o) => { sent.push(o); return Promise.resolve('p_condition' in o ? { error: { code: 'PGRST202', message: 'x' } } : { data: 'ok' }); };
    const r = await db.createListing({ p_title: 'x', p_condition: 'new' });
    if (r.error || sent.length !== 2 || 'p_condition' in sent[1]) out.push('before sql/016 has run, a listing cannot be published');
    sb.rpc = real;
    clearChecks(); document.querySelector('.filters input[value="tokunbo"]').checked = true;
    if (String(catQuery().p_conditions) !== 'tokunbo') out.push('the condition filter is not sent');
    clearChecks();
    if ('p_conditions' in catQuery()) out.push('the condition filter is sent when nobody chose it');
    if (/Tokunbo/.test(card({ ...LISTINGS[0], type: 'repair' })) || /undefined/.test(card({ ...LISTINGS[0], part_condition: 'constructor' }))) out.push('the label shows where it should not');
    return out;
  });
}
// Runs inside the page
async function measureBackdrop(shot) {
  const part = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const light = c => .2126 * part(c[0]) + .7152 * part(c[1]) + .0722 * part(c[2]);
  const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, cv.width, cv.height).data;
  let lo = 1, hi = 0;
  for (let i = 0; i < px.length; i += 28) { const l = light([px[i], px[i + 1], px[i + 2]]); lo = Math.min(lo, l); hi = Math.max(hi, l); }
  const out = [], css = getComputedStyle(document.documentElement);
  if (hi - lo < .01) out.push('the page backdrop is one flat colour');
  for (const name of ['text', 'muted', 'link', 'green', 'yellow', 'ok', 'danger']) {
    const h = css.getPropertyValue('--' + name).trim(), l = light([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    const worst = Math.min(ratio(l, lo), ratio(l, hi));
    if (!(worst >= 4.5)) out.push(`--${name} is hard to read on the backdrop (${worst.toFixed(2)} to 1, needs 4.5)`);
  }
  return out;
}

// The moving parts of the home page must also work: the tape peels, the shop name reaches the bus and the form,
// the top bar never hides the button a keyboard is on, and one badly filled listing cannot break the page
async function homeCheck(page) {
  return page.evaluate(async () => {
    const out = [], wait = ms => new Promise(r => setTimeout(r, ms)), el = id => document.getElementById(id);
    const help = [...document.querySelectorAll('.hlp button')].find(e => e.offsetHeight).getBoundingClientRect(), bar = el('tabbar').getBoundingClientRect();
    if (help.bottom > (bar.height ? bar.top : innerHeight)) out.push('"Get help now" is not on the first screen');
    el('hcd').scrollIntoView(); el('peel').click(); await wait(60);
    if (!el('hcd').classList.contains('open') || !/^\d{4}$/.test(el('hcd-n').textContent) || el('hcd-n').getAttribute('aria-hidden')) out.push('peeling the tape does not show a 4-digit code');
    if (document.activeElement !== el('hcd-t')) out.push('the keyboard loses its place after the tape is peeled');
    scrollTo(0, 400); await wait(120); scrollTo(0, 1600); await wait(350);
    el('theme-btn').focus({ preventScroll: true }); await wait(450);
    if (el('top').getBoundingClientRect().top < -1) out.push('the top bar stays hidden while a keyboard is on it');
    document.activeElement.blur(); scrollTo(0, 0);
    const good = LISTINGS;
    LISTINGS = ['call', 0, null, 1e9].map((price, i) => ({ ...good[0], id: good[0].id.slice(0, -1) + i, price, vehicle_category: i % 2 ? 'boat' : null, city: null, photos: null, title: i ? 'Anything at all with a very long name that never seems to end' : null, provider_name: null }));
    try { renderHome(); LISTINGS.forEach(card); } catch (e) { out.push('one bad listing breaks the home page: ' + e.message); }
    if (/NaN|undefined|null/.test(el('featured-grid').innerText)) out.push('a bad listing shows NaN, null or undefined');
    if (document.documentElement.scrollWidth > innerWidth) out.push('a long listing name makes the page too wide');
    LISTINGS = []; renderHome();
    if (!/first shop here/i.test(el('featured-grid').innerText)) out.push('an empty market shows nothing under "Just listed"');
    LISTINGS = good; renderHome();
    // The road between the four steps: it is drawn, and it never runs over the words
    const path = document.querySelector('#route .road path'), long = path && path.getAttribute('d') ? path.getTotalLength() : 0;
    if (long < 300) out.push('the road between the steps is not drawn');
    else {
      const m = path.getScreenCTM(), half = parseFloat(getComputedStyle(path).strokeWidth) / 2;
      const dots = Array.from({ length: 400 }, (_, i) => path.getPointAtLength(long * i / 399).matrixTransform(m));
      document.querySelectorAll('#route li').forEach(li => {
        const words = document.createTreeWalker(li, NodeFilter.SHOW_TEXT), r = document.createRange();
        let hit = false;
        while (words.nextNode()) { r.selectNodeContents(words.currentNode); for (const b of r.getClientRects()) hit = hit || dots.some(q => Math.hypot(Math.max(b.left - q.x, 0, q.x - b.right), Math.max(b.top - q.y, 0, q.y - b.bottom)) < half); }
        if (hit) out.push('the road runs over the words "' + li.textContent.trim().slice(0, 30) + '"');
      });
    }
    const box = document.getElementById('sign-in');
    box.value = 'Mama <b>T</b> & Sons Spares'; box.dispatchEvent(new Event('input', { bubbles: true })); await wait(60);
    const board = document.getElementById('sign-t');
    if (board.textContent.replace(/\s+/g, ' ') !== box.value || board.children.length) out.push('the shop name on the bus is wrong');
    const b = board.getBoundingClientRect(), space = board.parentNode.getBoundingClientRect();
    if (b.left < space.left - 1 || b.right > space.right + 1 || b.top < space.top - 1 || b.bottom > space.bottom + 1) out.push('a long shop name runs off the bus');
    sellStart('merchant'); await wait(300);
    if (document.getElementById('sn').value !== box.value) out.push('the shop name is not carried into the sign-up form');
    closeAuth();
    // Search keeps the words and the vehicle, petrol and electric
    el('hero-q').value = 'brake'; el('hero-cat').value = 'three_wheeler'; await heroSearch();
    const ticked = [...document.querySelectorAll('.filters input[data-g="cat"]:checked')].map(x => x.value).join();
    if (el('cat-q').value !== 'brake' || ticked !== 'three_wheeler,ev_three_wheeler') out.push('the search box on the home page loses the words or the vehicle');
    clearChecks(); el('cat-q').value = ''; await go('home');
    return out;
  });
}

(async () => {
  const browser = await chromium.launch();
  const problems = [];
  // THEME=day, WIDTH=360 or SCENE='home|login' checks only that part, so parts can run side by side
  for (const theme of ['dark', 'day'].filter(t => !process.env.THEME || t === process.env.THEME)) {
    for (const width of [360, 1280].filter(w => !process.env.WIDTH || w === Number(process.env.WIDTH))) {
      for (const [name, scene] of Object.entries(SCENES).filter(([n]) => !process.env.SCENE || process.env.SCENE.split('|').includes(n))) {
        const js = scene.js || (typeof scene === 'string' ? scene : ''), role = scene.role;
        const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: theme === 'day' ? 'light' : 'dark', serviceWorkers: 'block' });
        const page = await ctx.newPage();
        await page.route('**/*.supabase.co/**', r => {
          const u = r.request().url();
          let body = /search_listings|\/listings/.test(u) ? [L1, L2, L3]
            : role && /\/profiles/.test(u) ? [{ id: USER, full_name: 'Test Person', role, provider_kind: role === 'provider' ? 'merchant' : null, terms_accepted_at: now, is_admin: !!scene.admin }]
            : /breakdown_providers/.test(u) ? [RESCUE_ROW]
            : /list_places/.test(u) ? PLACES.filter(x => (r.request().postData() || '').includes(x.kind) || !/p_kinds/.test(r.request().postData() || ''))
            : /get_provider_page/.test(u) ? [{ provider_id: L1.provider_id, name: 'Test Shop', city: 'Mowe', member_since: now, provider_kind: 'merchant', review_count: 0, active_listings: 3, total_views: 9, people_contacted: 2 }] : [];
          if ((r.request().headers().accept || '').includes('vnd.pgrst.object')) body = body[0] || null;
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
        });
        if (process.env.SUPABASE_LIB_FILE) { // local runs without internet access to jsDelivr
          await page.route('**/cdn.jsdelivr.net/**', r => r.fulfill({ path: process.env.SUPABASE_LIB_FILE, contentType: 'application/javascript' }));
        }
        if (role) { // a made-up login, only inside this test browser
          await page.addInitScript(([id, role]) => localStorage.setItem('sb-mypfvwjsqrsiqcgqvrvc-auth-token', JSON.stringify({
            access_token: 'e30.eyJleHAiOjk5OTk5OTk5OTl9.x', refresh_token: 'x', token_type: 'bearer', expires_in: 9999999, expires_at: 9999999999,
            user: { id, email: 'test@example.com', user_metadata: { role } } })), [USER, role]);
        }
        const errs = [];
        page.on('pageerror', e => errs.push(e.message));
        page.on('response', r => { if (r.status() === 404 && r.url().startsWith(BASE)) errs.push('missing file ' + r.url()); });
        await page.goto(BASE);
        await page.waitForTimeout(1200);
        // Day and night follow the phone until somebody taps the moon
        if (await page.evaluate(() => document.documentElement.getAttribute('data-theme')) !== (theme === 'day' ? 'day' : 'dark')) errs.push('the page does not follow the phone for day and night');
        if (js) { try { await page.evaluate(js); } catch (e) { errs.push('could not open screen: ' + e.message); } }
        await page.waitForTimeout(1200);
        const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push('the screen is wider than the phone');
        if (name === 'seller: my listings') errs.push(...await conditionCheck(page));
        errs.push(...await page.evaluate(async () => { // bars that stay on the screen must be readable over what passes under them
          const out = [], bar = document.querySelector('.dbar'), list = document.getElementById('filters');
          if (list.classList.contains('show') && list.getBoundingClientRect().height > innerHeight) out.push('the filter list cannot be scrolled on a phone');
          if (bar && bar.offsetHeight) { scrollTo(0, document.documentElement.scrollHeight / 2); await new Promise(r => setTimeout(r, 500)); if (bar.getBoundingClientRect().top < 120 && bar.classList.contains('free')) out.push('the dashboard tabs are see-through while stuck'); }
          return out;
        }));
        if (name === 'home') errs.push(...await homeCheck(page), ...await backdropCheck(page));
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
