// TaréParts share-preview worker (Cloudflare Workers, free plan).
//
// Why this exists: WhatsApp, Facebook, X and Google do not run the app's JavaScript,
// and they never see the part of a link after "#". So a link like
// tareparts.com/#listing/<id> always showed the same generic preview.
//
// Share links now look like tareparts.com/l/<id> (a listing) or tareparts.com/p/<id>
// (a provider). For those two paths only, this worker reads the PUBLIC listing or
// provider details from Supabase with the publishable key (the same key the app uses,
// limited by RLS) and returns a tiny page with the right title, price and photo for the
// preview card. People are sent straight on to the app at /#listing/<id>.
//
// Contact details are never read or shown here. Every other path is served as a
// plain static file by Cloudflare without running this code (see wrangler.jsonc).

const SUPABASE_URL = 'https://mypfvwjsqrsiqcgqvrvc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1eqrpiqD0bRUAPtOQxxM5w_bgbdy_7z'; // publishable, safe in public code
const SITE = 'https://tareparts.com';
const DEFAULT_IMAGE = SITE + '/icons/og-image.jpg';
const DEFAULT_DESC = 'Find spare parts and trusted mechanics for bikes, keke, cars and trucks, including electric vehicles, across Nigeria.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATS = {
  two_wheeler: 'Two wheeler', three_wheeler: 'Keke', four_wheeler: 'Car', truck: 'Truck',
  ev_two_wheeler: 'Electric two wheeler', ev_three_wheeler: 'Electric keke', ev_four_wheeler: 'Electric car', ev_truck: 'Electric truck'
};

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const money = p => (p == null || p === '') ? 'Ask for price' : '₦' + Number(p).toLocaleString('en-NG');

async function supa(path, init) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 2500); // never keep a preview bot waiting long
  try {
    const r = await fetch(SUPABASE_URL + path, {
      ...init,
      signal: ctrl.signal,
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY, 'Content-Type': 'application/json', ...(init && init.headers) }
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function listingMeta(id) {
  const rows = await supa('/rest/v1/listings?select=title,price,type,vehicle_category,city,provider_name,description,image_url,photos'
    + '&is_active=eq.true&id=eq.' + id + '&limit=1');
  const l = rows && rows[0];
  if (!l) return null;
  const photo = (Array.isArray(l.photos) && l.photos[0]) || l.image_url || '';
  const bits = [money(l.price), l.type === 'repair' ? 'Repair service' : 'Spare part', CATS[l.vehicle_category], l.city].filter(Boolean);
  return {
    title: clip(l.title, 70) + ' | TaréParts',
    desc: clip(bits.join(' · ') + (l.provider_name ? ' · from ' + l.provider_name : '') + (l.description ? '. ' + l.description : ''), 200),
    image: /^https:\/\//.test(photo) ? photo : DEFAULT_IMAGE,
    large: !!photo
  };
}

async function providerMeta(id) {
  const rows = await supa('/rest/v1/rpc/get_provider_page', { method: 'POST', body: JSON.stringify({ p_provider_id: id }) });
  const p = Array.isArray(rows) ? rows[0] : rows;
  if (!p || !p.name) return null;
  return {
    title: clip(p.name, 60) + ' | TaréParts',
    desc: clip('See parts and repair services from ' + p.name + (p.city ? ' in ' + p.city : '') + ' on TaréParts.', 200),
    image: DEFAULT_IMAGE,
    large: true
  };
}

function page(meta, canonical, appUrl) {
  const m = meta || { title: 'TaréParts | Vehicle Parts and Repairs in Nigeria', desc: DEFAULT_DESC, image: DEFAULT_IMAGE, large: true };
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TaréParts">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(m.title)}">
<meta property="og:description" content="${esc(m.desc)}">
<meta property="og:image" content="${esc(m.image)}">
<meta property="og:locale" content="en_NG">
<meta name="twitter:card" content="${m.large ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(m.title)}">
<meta name="twitter:description" content="${esc(m.desc)}">
<meta name="twitter:image" content="${esc(m.image)}">
<meta name="theme-color" content="#050A14">
<meta http-equiv="refresh" content="0; url=${esc(appUrl)}">
<style>body{background:#050A14;color:#F2F7FF;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#3D8BFF}</style>
</head><body>
<p>Opening TaréParts… <a href="${esc(appUrl)}">Tap here if nothing happens</a>.</p>
<script>location.replace(${JSON.stringify(appUrl)});</script>
</body></html>`;
}

const SEC_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000',
  'Cache-Control': 'public, max-age=300'
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const m = /^\/(l|p)\/([^/]+)\/?$/.exec(url.pathname);
    if (!m || !UUID.test(m[2]) || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return env.ASSETS.fetch(request); // anything else: the normal static site
    }
    const kind = m[1];
    const id = m[2].toLowerCase();

    // Cache each preview for 5 minutes so a busy WhatsApp group does not hit the database.
    const cache = caches.default;
    const key = new Request(SITE + '/' + kind + '/' + id, { method: 'GET' });
    const hit = await cache.match(key);
    if (hit) return request.method === 'HEAD' ? new Response(null, hit) : hit;

    const meta = kind === 'l' ? await listingMeta(id) : await providerMeta(id);
    const canonical = SITE + '/' + kind + '/' + id;
    const appUrl = '/#' + (kind === 'l' ? 'listing' : 'provider') + '/' + id;
    const res = new Response(page(meta, canonical, appUrl), { status: 200, headers: SEC_HEADERS });
    if (meta) ctx.waitUntil(cache.put(key, res.clone()));
    return request.method === 'HEAD' ? new Response(null, res) : res;
  }
};
