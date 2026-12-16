// Writes the shade landing pages listed in shade-pages.js: one page per shade at /shades/<slug>/,
// with the lipsticks nearest its wheel color(s), and the /shades/ index of all of them. Also fills
// the shade cards at the end of the red and pink guides (between the shade-cards markers).
//   npm run build:shades
// Reads the catalogue file in data-build/ (readCatalogue in page-utils.js), not the Supabase table.
// Product photos are saved as small WebP thumbnails in /shades/assets/; ones already saved (here or
// in /dupe-finder/assets/) are reused, and ones no page shows any more are removed.
// Each page also gets a share image (<slug>-share.jpg). Don't edit the generated pages.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');
const { PAGES, MOVED, pageUrl } = require('./shade-pages');
const { shadeMap, labToHex } = require('./shade-map');
const { slug, SHADES: DUPE_SHADES, pageUrl: dupePageUrl } = require('./dupe-shades');
const { DETAIL_CSS, detailDialog, detailJson } = require('./detail-dialog');
const { SITE, esc, nt, titleCase, brandName, FINISHES, FORMATS, CREAM, TEXT_MID, pageColors, inkOn,
  readCatalogue, fetchImage, writeWebp, updateSitemap } = require('./page-utils');

const ROOT = __dirname;
const IMG_DIR = path.join(ROOT, 'shades', 'assets');
const DUPE_IMG_DIR = path.join(ROOT, 'dupe-finder', 'assets');
// Saved at about twice the size they are shown at, for sharp screens
// Each wheel color's first row can be picked by hand (npm run shades:pick): CANDIDATES to choose from,
// saved in shade-picks.json as 'brand|shade' keys under '<page slug>|<wheel color>'. A row with no picks lists its closest.
const PICKS_FILE = path.join(ROOT, 'shade-picks.json'), CANDIDATES = 15, PICK_PORT = 8082;
const picking = process.argv.includes('--pick');
// --only <slug,slug>: write just these pages (the picker's save uses it for the pages whose picks changed)
const onlyArg = process.argv.indexOf('--only');
const ONLY = onlyArg > 0 ? new Set((process.argv[onlyArg + 1] || '').split(',').filter(Boolean)) : null;
// A page is only rewritten when more than its dates changed, so a rebuild leaves unchanged pages (and their
// sitemap dates) alone. Returns whether it wrote.
const undated = s => s.replace(/\d{4}-\d{2}-\d{2}/g, '').replace(/Updated [A-Z][a-z]+ \d{4}/g, '');
function writeIfChanged(file, text) {
  if (fs.existsSync(file) && undated(fs.readFileSync(file, 'utf8')) === undated(text)) return false;
  fs.writeFileSync(file, text);
  return true;
}
// What each share image was drawn from (a hash of its HTML), so an unchanged one isn't redrawn: a redraw
// comes out a few pixels different and would show up as a change
const SHARE_INPUTS = path.join(ROOT, 'shades', 'assets', 'share-inputs.json');
const readPicks = () => { try { return JSON.parse(fs.readFileSync(PICKS_FILE, 'utf8')); } catch { return {}; } };
// The closest row is keyed '<slug>|<color>', the under-$15 row '<slug>|<color>|under $15'
const pickKey = (pg, c, list = 'top') => `${pg.slug}|${c.name}${list === 'budget' ? '|under $15' : ''}`;
// Each color's two picked rows: the list, its label and where its candidates are kept
const PICK_LISTS = [['top', 'Closest', 'cands'], ['budget', 'Under $15', 'cheapCands']];
const THUMB = 144, BIG = 240; // card photos, and the larger one in a card's detail view
// The top few of each on the page, then a card that opens the rest on the color wheel (one full row of 6)
const TOP = 5, BUDGET = 5;
// What the lists show: lipsticks, liquids, stains and glosses (no liners, oils or balms)
const LISTED_FORMATS = ['Bullet Lipstick', 'Lip Crayon', 'Liquid Lipstick', 'Lip Stain & Tint', 'Lip Gloss'];
// The color wheel's results for a color: everything this close to it (WHEEL_RADIUS in app.jsx), at least
// twenty on sale (WHEEL_MIN), and every black lipstick for Onyx (blackMatches). The filter links only offer values found there.
const WHEEL_RADIUS = 3.5;
// The guides whose end gets the shade cards, and the family they show first
const GUIDES = [['guides/red-lipstick/index.html', 'Red'], ['guides/pink-lipstick/index.html', 'Pink']];
const FAMILY_HEADS = { Red: 'Reds', Pink: 'Pinks', Black: 'Black' };
const GUIDE_LINKS = { Red: ['/guides/red-lipstick/', 'red lipstick guide'], Pink: ['/guides/pink-lipstick/', 'pink lipstick guide'] };

const utils = vm.runInNewContext(
  fs.readFileSync(path.join(ROOT, 'lipstick-utils.js'), 'utf8') + '\n;({ LIPSTICK_DATA, deltaE, hexToLab })', {});
const wheelSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const wheelColor = name => {
  const c = utils.LIPSTICK_DATA.find(c => c.name === name);
  if (!c) throw new Error(`shade-pages: "${name}" is not a wheel color`);
  return { ...c, lab: utils.hexToLab(c.hex) };
};
// Black as the app tells it (colorFamily in app.jsx): very dark and nearly colorless
const isBlackLab = ([L, a, b]) => Math.hypot(a, b) < 12 && L < 22;

const fullName = p => `${brandName(p.brand)} ${titleCase(p.shade)} ${titleCase(p.product)}`.trim();
const finderUrl = p => `/dupe-finder/?brand=${encodeURIComponent(p.brand)}&amp;dupe=${encodeURIComponent(p.shade)}`;
const wheelUrl = (c, filters = []) => `/color-wheel/?wheel=${wheelSlug(c.name)}` + filters.map(([k, v]) => `&amp;${k}=${encodeURIComponent(v)}`).join('');
// The color chart with a color's hex code in it
const nearbyUrl = c => `${chartUrl(c)}&amp;view=nearby`;
const chartUrl = c => `/lipstick-color-chart/?color=${c.hex.slice(1).toLowerCase()}`;
const productKey = p => `${p.brand}|${p.shade}`;
const fmt = n => n.toLocaleString('en-US');
const pct = (n, total) => Math.round(n / total * 100);
const capFirst = s => s[0].toUpperCase() + s.slice(1);
const titleWords = s => s.replace(/(^|[\s-])([a-z])/g, (m, sep, c) => sep + c.toUpperCase());
// A count rounded down, so it stays true as the catalogue grows: 1,000+, 500+, 150+
const roughly = n => `${fmt(n >= 1000 ? Math.floor(n / 1000) * 1000 : n >= 200 ? Math.floor(n / 100) * 100 : Math.floor(n / 50) * 50)}+`;
const listWords = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
// The page's title and description (titles under 60 characters, descriptions 140 to 158, so search results show them whole)
function pageMeta(pg) {
  const N = roughly(pg.count);
  const title = `${titleWords(pg.name)} Lipstick Shades: ${N} ${pg.more || 'Across Brands'}`;
  const color = pg.desc || pg.name.toLowerCase();
  // keepAka: the bracketed other name stays even if it makes the description run a little long
  const start = [`${N} ${color} lip products${pg.aka ? ` (${pg.aka})` : ''}, `, ...(pg.keepAka ? [] : [`${N} ${color} lip products, `])];
  const middle = `including ${listWords(pg.known.map(([label]) => label))}. `;
  // Pages naming fewer lipsticks take a longer ending
  const ends = ['Ranked by color, with options under $15.', 'Ranked by measured color, with options under $15.', 'Ranked by color, with options under $15 and more on the color wheel.'];
  const options = start.flatMap(a => ends.map(e => a + middle + e));
  // A page's own description (metaDesc, {N} for the rounded count) is used as written
  const description = pg.metaDesc ? pg.metaDesc.replace('{N}', N) : options.find(d => d.length >= 140 && d.length <= 158) || options.find(d => d.length <= 158) || options.reduce((a, b) => b.length < a.length ? b : a);
  if (title.length > 60 || description.length < 140 || description.length > 158) console.warn(`${pg.slug}: title ${title.length} characters, description ${description.length}`);
  return { title, description };
}

// ── Photos ────────────────────────────────────────────────────────────────────
// Saved under the same name the dupe pages use, so a photo either builder already has is copied over
const used = new Set();
const saving = new Map();
async function image(p, px = THUMB) {
  if (!p.imageUrl) return null;
  const name = `${slug(`${p.brand} ${p.product} ${p.shade}`)}-${px}.webp`;
  const file = path.join(IMG_DIR, name);
  if (!saving.has(file)) saving.set(file, (async () => {
    if (fs.existsSync(file)) return name;
    const other = path.join(DUPE_IMG_DIR, name);
    if (fs.existsSync(other)) { fs.copyFileSync(other, file); return name; }
    try { await writeWebp(await fetchImage(p.imageUrl), file, px); return name; }
    catch (err) { console.warn(`no image for ${p.brand} / ${p.shade}: ${err.message}`); return null; }
  })());
  const saved = await saving.get(file);
  if (saved) used.add(saved);
  return saved && `/shades/assets/${saved}`;
}
// Runs fn over items a few at a time, so retailer sites aren't hit with hundreds of requests at once
async function eachLimited(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); }));
}
// The first n of a list (closest first) that have a photo; one whose photo can't be had is passed over
async function withPhotos(list, n) {
  const out = [];
  for (let i = 0; i < list.length && out.length < n;) {
    const batch = list.slice(i, i + n - out.length);
    i += batch.length;
    await eachLimited(batch, 8, async p => { p.img = await image(p); });
    out.push(...batch.filter(p => p.img));
  }
  return out;
}

const LIP_PATH = 'M1 34C8 20 20 3 34 3C42 3 46 9 50 12C54 9 58 3 66 3C80 3 92 20 99 34C82 33 66 30 50 32C34 30 18 33 1 34Z M2 37C18 38 34 37 50 38C66 37 82 38 98 37C90 56 72 68 50 68C28 68 10 56 2 37Z';
// ── Share image ───────────────────────────────────────────────────────────────
// The page's color name on the left and, on the right, a grid of swatches of its lipsticks on white,
// like the shade grid pins. Only photos of a single smear on a white background are used (no tubes,
// packaging or lips), all turned to the same slant. The grid alone is also saved as a square
// (<slug>-swatches.jpg), named as the page's main image for Google.
// Photos are kept in data-build/share-photos/ (not committed), so reruns don't fetch them again.
const SHARE_DIR = path.join(ROOT, 'data-build', 'share-photos');
const GRID = 5, SHARE_POOL = 400;
// Photos the checks let through that don't belong in the grid: brands that lay the tube over the
// swatch or print text beside it, and single ones ('brand|shade') with text, a tube, or a shape that isn't a smear
const SHARE_SKIP_BRANDS = ['tonymoly', 'peripera', 'fwee', 'blk cosmetics', 'braye', 'amuse', 'joocyee', 'milktouch', '3ce', 'meloway', 'danessa myricks beauty'];
const SHARE_SKIP = [
  'pat mcgrath labs|elson 5', 'sarah creal|red v wade', 'sorme cosmetics|omg 274', 'rose inc|demure', // text
  'colourpop|fruit punch', 'colourpop|mantra', // a heart with text on it
  'essence|03 rosy blossom', 'essence|04 classy red', // lips
  'nyx professional makeup|cherry spice', 'nyx professional makeup|strike a rose', // a duck
  'nyx professional makeup|cherry drenched', 'nyx professional makeup|cranberry splash', 'nyx professional makeup|blush rush', // droplets
  'j.cat beauty|amc112 self-love', 'j.cat beauty|amc101 always impressed', 'milani|170 good side', 'w7|tongue & cheek', 'maybelline|know no limits', 'soshe beauty|rewind',
  'natasha denona|lush lila', 'palladio|dainty - blt03', 'too faced|grape soda', 'too faced|birthday kiss',
  'il makiage|eggplant', 'il makiage|coca cola', 'the lip bar|back to black', 'wet n wild|high shine midnight sky', 'lh cosmetics|selkie', // tubes and pencils
  'milk makeup|flip - true red', 'milk makeup|quirk - spiced rose', 'max factor|post pink', // a filled square
  'kimchi chic beauty|mpll-13 to the gawds - bold grape purple', // purple, on the magenta page
  'kaleidos|scorpion fruit', // the same photo as de07 scorpion fruit
  'too faced|bubblegum', 'too faced|raspberry', 'dhc|pink', 'jeffree star cosmetics|c*nt', 'polite society|bumbleberry', // tubes and bottles
  'stila|yuri', // a scribble with text
];
const srgbToLab = (r, g, b) => {
  const lin = v => (v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = f(R * 0.2126 + G * 0.7152 + B * 0.0722), z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const median = a => a.sort((x, y) => x - y)[a.length >> 1];
// A lipstick's photo if it is a clean smear on white: its file, the angle the smear lies at, and how
// far its color is from the page's. null for anything else.
async function swatchPhoto(p, target) {
  if (!p.imageUrl || SHARE_SKIP_BRANDS.includes(p.brand) || SHARE_SKIP.includes(productKey(p))) return null;
  const file = path.join(SHARE_DIR, `${slug(`${p.brand} ${p.product} ${p.shade}`)}.webp`);
  if (!fs.existsSync(file)) {
    try { await sharp(await fetchImage(p.imageUrl)).flatten({ background: '#fff' }).resize(480, 480, { fit: 'inside' }).webp({ quality: 85 }).toFile(file); }
    catch { return null; }
  }
  const N = 96, data = await sharp(file).flatten({ background: '#fff' }).resize(N, N, { fit: 'contain', background: '#fff' }).removeAlpha().raw().toBuffer();
  const ink = new Uint8Array(N * N), labs = [];
  let count = 0, edge = 0;
  for (let i = 0; i < N * N; i++) {
    if (Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) > 232) continue;
    const x = i % N, y = (i / N) | 0;
    ink[i] = 1; count++;
    labs.push(srgbToLab(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]));
    if (x < 1 || y < 1 || x > N - 2 || y > N - 2) edge++;
  }
  // a white background, not cream or gray
  for (const i of [N + 1, 2 * N - 2, N * (N - 2) + 1, N * (N - 1) - 2]) if (Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) < 247) return null;
  // big enough to see, small enough to have white around it, and not running off the photo
  if (count < N * N * 0.07 || count > N * N * 0.62 || edge > 8) return null;
  // one piece: the largest connected part is nearly all of it (text and second objects are not)
  const seen = new Uint8Array(N * N);
  let largest = [];
  for (let s = 0; s < N * N; s++) {
    if (!ink[s] || seen[s]) continue;
    const part = [s]; seen[s] = 1;
    for (let k = 0; k < part.length; k++) {
      const i = part[k], x = i % N;
      for (const j of [x && i - 1, x < N - 1 && i + 1, i - N, i + N]) if (j > 0 && j < N * N && ink[j] && !seen[j]) { seen[j] = 1; part.push(j); }
    }
    if (part.length > largest.length) largest = part;
  }
  if (largest.length < count * 0.96) return null;
  // one color: nearly every pixel has the hue of the middle one (a tube brings in gold, black, gray)
  const mid = [0, 1, 2].map(c => median(labs.map(l => l[c]))), chroma = Math.hypot(mid[1], mid[2]);
  const same = labs.filter(([L, a, b]) => {
    const C = Math.hypot(a, b);
    if (chroma < 12) return C < 18 && L < 55;
    return (a * mid[1] + b * mid[2]) / (C * chroma || 1) > 0.9 && C > chroma * 0.3 && Math.abs(L - mid[0]) < 38;
  }).length / labs.length;
  if (same < 0.86) return null;
  const off = Math.hypot(...mid.map((v, i) => v - target[i]));
  // the direction it lies in
  let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (const i of largest) { mx += i % N; my += (i / N) | 0; }
  mx /= largest.length; my /= largest.length;
  for (const i of largest) { const dx = i % N - mx, dy = ((i / N) | 0) - my; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
  const angle = Math.atan2(2 * xy, xx - yy) / 2, root = Math.hypot(xx - yy, 2 * xy);
  return { p, file, off, score: same - off * 0.012, L: mid[0], angle: angle * 180 / Math.PI, long: (xx + yy + root) / (xx + yy - root) };
}
// The smear cut out of its photo, turned to the grid's slant (low on the left, high on the right)
const SLANT = -38;
async function swatchTile({ file, angle, long }) {
  const turn = long > 1.5 ? ((SLANT - angle + 90) % 180 + 180) % 180 - 90 : 0;
  const { data, info } = await sharp(file).flatten({ background: '#fff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) if (Math.min(data[i], data[i + 1], data[i + 2]) > 236) data[i] = data[i + 1] = data[i + 2] = 255;
  const turned = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).rotate(turn, { background: '#fff' }).png().toBuffer();
  return sharp(turned).trim({ background: '#fff', threshold: 20 }).png().toBuffer();
}
let shareBrowser;
async function shareImage(pg, colors, pool) {
  fs.mkdirSync(SHARE_DIR, { recursive: true });
  // The nearest lipsticks, one per brand first, then the brands' others; the cleanest smears nearest
  // the page's color fill the grid, lightest first. A page with two wheel colors shows both.
  const first = new Set(), ones = pool.filter(p => p.imageUrl && !first.has(p.brand) && first.add(p.brand));
  const cands = [...ones, ...pool.filter(p => p.imageUrl && !ones.includes(p))].slice(0, SHARE_POOL);
  const found = [];
  await eachLimited(cands, 8, async p => { const s = await swatchPhoto(p, (p.color || pg.wheel[0]).lab); if (s) found.push(s); });
  const brands = new Set(), ranked = found.sort((a, b) => b.score - a.score);
  // one per brand; a brand's second only when there aren't enough brands with one near the page's color
  const best = ranked.filter(s => s.off < 24 && !brands.has(s.p.brand) && brands.add(s.p.brand));
  // fewer swatches (black) get a smaller grid, always full
  const size = Math.min(GRID, Math.floor(Math.sqrt(ranked.length))), n = size * size;
  const chosen = [...best, ...ranked.filter(s => !best.includes(s))].slice(0, n);
  console.log(`${pg.slug}: ${found.length} swatch photos (${brands.size} brands) out of ${cands.length}`);
  if (size < 3) throw new Error(`${pg.slug}: too few swatch photos for a share image`);
  if (process.env.SHARE_LIST) console.log(chosen.sort((a, b) => b.L - a.L).map((s, i) => `  ${i + 1} ${productKey(s.p)} (${s.off.toFixed(0)})`).join('\n'));
  const tiles = await Promise.all(chosen.sort((a, b) => b.L - a.L).map(swatchTile));
  const cells = tiles.map(t => `<i><img src="data:image/png;base64,${t.toString('base64')}"></i>`).join('');
  const html = `<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@500;600&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:${colors.tint}}
.g{position:absolute;right:0;top:0;width:630px;height:630px;padding:12px;background:#fff;display:grid;grid-template:repeat(${size},1fr)/repeat(${size},1fr)}
.g i{min-width:0;min-height:0;padding:5px;display:flex}.g img{width:100%;height:100%;object-fit:contain}
.t{position:absolute;left:50px;top:0;width:490px;height:630px;display:flex;flex-direction:column;justify-content:center}
.n{font:400 80px/1.04 Gloock,serif;color:#2A1A14;text-wrap:balance}.n em{font-style:normal;color:${colors.accent}}
.d{margin-top:26px;font:500 30px/1.3 'Hanken Grotesk',sans-serif;color:#2A1A14;white-space:nowrap}
.s{margin-top:28px;font:600 44px/1.1 'Hanken Grotesk',sans-serif;letter-spacing:-.01em;color:${colors.accent};white-space:nowrap}
</style></head><body><div class="t"><div class="n">${esc(capFirst(pg.name)).replace(/\S+-\S+/g, '<span style="white-space:nowrap">$&</span>')} <em>lipstick</em></div><div class="d">${roughly(pg.count)} lip products, ranked by color</div><div class="s">Lipstick Color Finder</div></div>
<div class="g">${cells}</div></body></html>`;
  const card = `${pg.slug}-share.jpg`, square = `${pg.slug}-swatches.jpg`;
  const inputs = fs.existsSync(SHARE_INPUTS) ? JSON.parse(fs.readFileSync(SHARE_INPUTS, 'utf8')) : {};
  const hash = require('crypto').createHash('sha1').update(html).digest('hex');
  const have = fs.existsSync(path.join(IMG_DIR, card)) && fs.existsSync(path.join(IMG_DIR, square));
  const drawn = { card: `/shades/assets/${card}`, square: `/shades/assets/${square}` };
  if (inputs[pg.slug] === hash && have) return drawn;
  // SHARE_SEED=1 records the current images as drawn from these inputs, without redrawing them
  if (process.env.SHARE_SEED && have) {
    inputs[pg.slug] = hash;
    fs.writeFileSync(SHARE_INPUTS, JSON.stringify(Object.fromEntries(Object.entries(inputs).sort()), null, 2) + '\n');
    return drawn;
  }
  shareBrowser ||= await require('playwright').chromium.launch();
  const tab = await shareBrowser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await tab.setContent(html, { waitUntil: 'networkidle' });
  await tab.evaluate(async () => {
    await document.fonts.ready;
    const n = document.querySelector('.n');
    for (let px = 80; px > 40 && (n.scrollWidth > n.clientWidth || n.offsetHeight > 340); px -= 2) n.style.fontSize = `${px}px`;
  });
  await sharp(await tab.screenshot()).resize(1200, 630).jpeg({ quality: 88 }).toFile(path.join(IMG_DIR, card));
  await sharp(await tab.screenshot({ clip: { x: 570, y: 0, width: 630, height: 630 } })).resize(1200, 1200).jpeg({ quality: 86 }).toFile(path.join(IMG_DIR, square));
  await tab.close();
  inputs[pg.slug] = hash;
  fs.writeFileSync(SHARE_INPUTS, JSON.stringify(Object.fromEntries(Object.entries(inputs).sort()), null, 2) + '\n');
  return { card: `/shades/assets/${card}`, square: `/shades/assets/${square}` };
}

// ── Shared markup ─────────────────────────────────────────────────────────────
const HEAD = (title, description, url, shareImg, shareAlt, jsonLd) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon-96x96.png" type="image/png" sizes="96x96" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Lipstick Color Finder">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">${shareImg ? `
<meta name="robots" content="max-image-preview:large">
<meta property="og:image" content="${SITE}${shareImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(shareAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}${shareImg}">` : ''}
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
<script src="/consent.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@400;500;600;700&family=Caveat:wght@400;600&display=swap" rel="stylesheet">`;

const BASE_CSS = `*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#FAF6F1;color:#2A1A14;font-family:'Hanken Grotesk',system-ui,sans-serif}
a{color:#2A1A14;text-decoration:none}a:hover{color:#96455C}
:focus-visible{outline:2px solid #2A1A14;outline-offset:3px;border-radius:4px}
h1,h2,h3{margin:0;font-family:'Gloock',serif;font-weight:400}
p{margin:0}
.u{text-decoration:underline;text-decoration-color:#C87890;text-underline-offset:3px}
.in{max-width:1200px;margin:0 auto;padding-left:56px;padding-right:56px}
.eyebrow{font-size:12px;letter-spacing:.18em;text-transform:uppercase;font-weight:500}
.tinted{background:var(--tint,#F6E2E8)}
.site-head{display:flex;align-items:center;flex-wrap:wrap;gap:12px 28px;padding-top:20px;padding-bottom:20px}
.tinted:first-child{border-bottom:1px solid var(--tint-border,#EBCFD7)}
.logo{font-size:13px;font-weight:500;letter-spacing:.16em;text-transform:uppercase}
.site-nav{margin-left:auto;display:flex;gap:28px;font-size:12px;letter-spacing:.06em;text-transform:uppercase}
.site-nav a{color:#5C3D30}.site-nav a:hover{color:#96455C}
.site-nav a[aria-current]{color:#2A1A14;border-bottom:1.5px solid #2A1A14;padding-bottom:2px}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#5C3D30}
.crumbs a{color:#5C3D30}.crumbs [aria-current]{color:#2A1A14}
h1{font-size:64px;line-height:1;letter-spacing:-.01em;text-wrap:balance}
.lede{font-size:17px;line-height:1.6;color:#5C3D30;max-width:560px;text-wrap:pretty}
.family{display:flex;flex-direction:column;gap:12px;padding-top:36px}
.family h2{font-size:26px;line-height:1.1}
.shade-cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}
.shade-cards a{display:flex;flex-direction:column;height:100%;border:1px solid #E0D0C4;border-radius:12px;background:#fff;overflow:hidden;transition:border-color .15s}
.shade-cards a:hover{color:#2A1A14;border-color:#C87890}
.shade-cards i{display:block;height:52px}
.shade-cards b{padding:9px 12px 0;font-size:14px;font-weight:600;line-height:1.25}
.shade-cards span{padding:2px 12px 10px;font-size:12px;color:#5C3D30}
.site-foot{border-top:1px solid #E0D0C4}
.site-foot .in{display:flex;flex-wrap:wrap;gap:8px 20px;padding-top:20px;padding-bottom:20px;font-size:13px;color:#5C3D30}
.site-foot a{color:#5C3D30}.site-foot a:first-child{margin-right:auto}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
@media (max-width:900px){h1{font-size:40px}}
@media (max-width:540px){
  .in{padding-left:20px;padding-right:20px}
  .site-head{gap:10px 20px}
  .site-nav{margin-left:0;gap:20px}
}`;

const siteHead = current => `<div class="tinted">
  <header class="in site-head">
    <a class="logo" href="/">Lipstick Color Finder</a>
    <nav class="site-nav" aria-label="Main"><a href="/color-wheel/">Color wheel</a><a href="/shades/"${current ? ' aria-current="true"' : ''}>Shades</a><a href="/dupe-finder/">Dupe finder</a><a href="/guides/">Guides</a></nav>
  </header>
</div>`;
const siteFoot = `<footer class="site-foot">
  <div class="in"><a href="/">Lipstick Color Finder</a><a href="/about/">How it works</a><a href="/privacy/">Privacy</a><a href="https://www.pinterest.com/lipstickbycolor/" target="_blank" rel="noopener noreferrer">Pinterest</a><a href="https://www.instagram.com/lipstick.color.finder/" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://forms.gle/EeCaetrPGkz3TTxU8" target="_blank" rel="noopener noreferrer">Feedback &amp; requests</a><a href="/privacy/#contact" onclick="this.href='mailto:hello'+'@'+'lipstickcolorfinder.com'">Contact</a></div>
</footer>`;

// A shade card: swatch, name and (on the site's own pages) the count
const cardSwatch = pg => pg.wheel.length > 1
  ? `linear-gradient(90deg,${pg.wheel.map((c, i) => `${c.hex} ${i / pg.wheel.length * 100}% ${(i + 1) / pg.wheel.length * 100}%`).join(',')})`
  : pg.wheel[0].hex;
const shadeCard = (pg, withCount) => `<li><a href="${pageUrl(pg)}"><i aria-hidden="true" style="background:${cardSwatch(pg)}"></i><b>${esc(capFirst(pg.name))}</b>${withCount ? `<span>${fmt(pg.count)} lip products</span>` : ''}</a></li>`;
// The pages by family, in shade-pages.js order, with first's family leading
function byFamily(pages, first) {
  const families = [...new Set(pages.map(p => p.family))];
  if (first) families.sort((a, b) => (b === first) - (a === first));
  return families.map(f => [f, pages.filter(p => p.family === f)]);
}

// ── Shade page ────────────────────────────────────────────────────────────────
// A card opens in place as a detail view (detail-dialog.js, as on the dupe pages): the lipstick beside the
// page color it's nearest, how close it is, and "See similar", which goes to its dupe page if it has one,
// otherwise to the dupe finder
const matchKey = p => slug(`${p.brand} ${p.shade}`);
// How close, in the dupe pages' words (BANDS in build-dupe-pages.js)
const closeness = d => d <= 1 ? 'Very close' : d <= 2 ? 'Close' : d <= 3.5 ? 'Similar' : 'Same family';
const dupesUrl = p => {
  const s = DUPE_SHADES.find(s => s.brand === p.brand && s.shade === p.shade && (!s.product || s.product === p.product));
  return s && fs.existsSync(path.join(ROOT, dupePageUrl(s), 'index.html')) ? dupePageUrl(s) : finderUrl(p).replace(/&amp;/g, '&');
};
function matchData(pg, list) {
  const out = {};
  for (const p of list) {
    const ref = p.color || pg.wheel.reduce((m, c) => utils.deltaE(c.lab, p.lab) < utils.deltaE(m.lab, p.lab) ? c : m);
    out[matchKey(p)] = {
      brand: brandName(p.brand), shade: titleCase(p.shade), product: titleCase(p.product),
      img: p.big || p.img || '', alt: fullName(p), hex: p.hex, ink: inkOn(p.hex),
      // every black page lipstick is black (the wheel's Onyx shows them all), however far it measures from Onyx
      tier: pg.family === 'Black' ? 'Black' : closeness(utils.deltaE(ref.lab, p.lab)),
      facts: [['Finish', p.finish || 'Unlisted'], ['Type', p.format], ['Price', p.tier]].filter(f => f[1]),
      dupes: dupesUrl(p), ref: [ref.name, ref.hex, inkOn(ref.hex)],
      // as My Favorites in the app saves it
      save: { brand: p.brand, product: p.product, shade: p.shade, finish: p.finish, hex: p.hex },
    };
  }
  return detailJson(out);
}

function shadePage(pg, known, top, budget, colors, shareImg) {
  const url = `${SITE}${pageUrl(pg)}`;
  const Name = capFirst(pg.name), lc = pg.name.toLowerCase();
  const { title, description } = pageMeta(pg);
  const today = new Date().toISOString().slice(0, 10);
  const updated = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const primary = pg.wheel[0];
  const guide = GUIDE_LINKS[pg.family];
  const family = PAGES.filter(p => p.family === pg.family && p !== pg);
  const others = PAGES.filter(p => p.family !== pg.family);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: title, description, dateModified: today, inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Lipstick Color Finder', url: `${SITE}/` },
        primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}${shareImg.square}`, width: 1200, height: 1200 } },
      { '@type': 'BreadcrumbList',
        itemListElement: [['Lipstick Color Finder', `${SITE}/`], ['Shades', `${SITE}/shades/`], [`${Name} lipstick`, url]]
          .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
      { '@type': 'ItemList', name: `${Name} lipsticks, closest first`, itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: top.slice(0, 12).map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${SITE}${finderUrl(p).replace(/&amp;/g, '&')}` })) },
    ],
  };

  const card = (p, i, ranked = true) => `
        <li><a class="card" href="${finderUrl(p)}" data-match="${matchKey(p)}">
          <span class="card-img">${p.img ? `<img src="${p.img}" alt="${esc(fullName(p))}" width="112" height="112" loading="lazy" decoding="async">` : ''}${ranked ? `<span class="rank">${String(i + 1).padStart(2, '0')}</span>` : ''}</span>
          <span class="card-color" style="background:${p.hex}"></span>
          <span class="card-body">
            <span class="card-brand" translate="no">${esc(brandName(p.brand))}</span>
            <span class="card-shade" translate="no">${esc(titleCase(p.shade))}</span>
            <span class="card-meta">${[p.product && nt(esc(titleCase(p.product))), ...[p.finish, FORMATS[p.format] || p.format, p.tier].filter(Boolean).map(esc)].filter(Boolean).join(' · ')}</span>
          </span>
        </a></li>`;
  // The big box's pictures: the wheel's tone strip, and the lipsticks around the color as dots (this one ringed)
  // Each square opens the color wheel on that step of its tone strip (step=-2..2, 0 is the color itself)
  const STEP_NAMES = ['Lightest', 'Lighter', 'This color', 'Deeper', 'Deepest'];
  const ramp = c => `<span class="ramp">${c.ramp.map((h, i) =>
    `<a href="${wheelUrl(c)}${i === 2 ? '' : `&amp;step=${i - 2}`}" style="background:${h}" title="${STEP_NAMES[i]}" aria-label="${esc(c.name)}, ${STEP_NAMES[i].toLowerCase()}, on the color wheel"></a>`).join('')}</span>`;
  // Spread to fill the box (each axis scaled to its widest lipstick), so the neighbors read as a cloud around the color
  const dots = c => {
    const sx = 130 / Math.max(2, ...c.dots.map(([x]) => Math.abs(x))), sy = 50 / Math.max(1.5, ...c.dots.map(([, y]) => Math.abs(y)));
    return `<svg class="dots" viewBox="0 0 300 120" aria-hidden="true">${c.dots.map(([x, y, h]) =>
      `<circle cx="${(150 + x * sx).toFixed(1)}" cy="${(60 - y * sy).toFixed(1)}" r="6.5" fill="${h}" stroke="#F4ECE6" stroke-width="1.5"/>`).join('')}<circle cx="150" cy="60" r="12" fill="none" stroke="#2A1A14" stroke-width="2.5"/></svg>`;
  };
  // The last card in a row: the rest on the color wheel, with links that open it filtered by finish or format
  const moreCard = (c, base, title) => `
        <li><div class="card card-more">
          <span class="more-eyebrow">On the color wheel</span>
          <a class="more-title" href="${wheelUrl(c, base)}">${title}</a>
          <p class="more-text">Filter by brand, format (e.g. liquid, pencil), finish (e.g. satin, matte), and more</p>
          <a class="more-all" href="${wheelUrl(c, base)}">See all →</a>
        </div></li>`;
  const grid = (heading, sub, items, more = '', after = '') => !items.length ? '' : `
    <section class="matches">
      <h2>${heading}</h2>
      ${sub ? `<p class="sub">${sub}</p>` : ''}
      <ol class="grid">${items.map((p, i) => card(p, i, false)).join('')}${more}
      </ol>${after ? `
      <p class="chart-line">${after}</p>` : ''}
    </section>`;
  const seeMore = (href, text) => `<a class="pill" href="${href}">${text} →</a>`;
  const dual = pg.wheel.length > 1;
  // How many the color wheel shows for the page's colors (what "See more" opens), rounded down like
  // the page's other counts, exact under 50
  const wheelShown = new Set(pg.wheel.flatMap(c => c.shown)).size;
  const onWheel = wheelShown < 50 ? fmt(wheelShown) : roughly(wheelShown);
  const map = shadeMap(pg.family, pg.wheel, pg.slug);
  // A list with a row per wheel color (one row on most pages), each ending in a see-more card for its color;
  // on a two-color page each row is labeled with its color
  const rows = (heading, sub, key, after = '') => `
    <section class="matches">
      <h2>${heading}</h2>
      ${sub ? `<p class="sub">${sub}</p>` : ''}${pg.wheel.map(c => `${dual ? `
      <p class="row-head"><i aria-hidden="true" style="background:${c.hex}"></i><b>${esc(c.name)}</b>${key === 'top' ? `<span>${esc(c.lean)}</span>` : ''}</p>` : ''}
      <ol class="grid${dual ? ' grid-row' : ''}"${dual ? ` aria-label="${esc(c.name)}"` : ''}>${c[key].map(card).join('')}${key === 'top'
        ? moreCard(c, [], dual ? `More like ${esc(c.name)}` : `More ${esc(lc)} lipsticks`)
        : moreCard(c, c.cheap ? [['price', '1']] : [], dual ? `More like ${esc(c.name)} under $15` : 'More under $15')}
      </ol>`).join('')}${after ? `
      <p class="chart-line">${after}</p>` : ''}
    </section>`;
  const bars = rows => `<ul class="bars">${rows.map(([label, n]) => `
          <li><span class="bar-label">${esc(label)}</span><span class="bar"><span style="width:${n}%"></span></span><span class="bar-n">${n}%</span></li>`).join('')}
        </ul>`;

  return `<!DOCTYPE html>
<!-- Generated by build-shade-pages.js from shade-pages.js. Do not edit. -->
<html lang="en">
<head>
${HEAD(title, description, url, shareImg.card, `Swatches of ${lc} lipsticks from different brands`, jsonLd)}
<style>
${BASE_CSS}
body{--tint:${colors.tint};--tint-border:${colors.border};--accent:${colors.accent}}
.hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:56px;align-items:center;padding-top:48px;padding-bottom:64px}
.hero-text{display:flex;flex-direction:column;gap:22px}
.trust{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:12px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#5C3D30}
.trust i{width:4px;height:4px;border-radius:50%;background:var(--accent)}
.swatches{background:#FAF6F1;border-radius:20px;padding:20px 22px;display:flex;flex-direction:column;gap:12px;box-shadow:0 14px 40px rgba(110,50,40,.14)}
.title{display:flex;align-items:center;gap:20px}
.lips{display:flex;flex:none}.lips .lip+.lip{margin-left:-46px}
.map-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 12px}
.map{display:block;width:100%;height:auto}
.map-cap{font-size:13px;color:#5C3D30}
.map-head h2{font-family:'Hanken Grotesk',system-ui,sans-serif;font-weight:500;line-height:1.4}
.pair .swatch-name{font-size:20px}
.pair{display:flex;gap:12px;align-items:baseline}.pair i{flex:none;width:12px;height:12px;border-radius:50%;transform:translateY(1px)}
.lip{flex:none;width:96px;aspect-ratio:10/7;-webkit-mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%2070%22%3E%3Cpath%20d%3D%22${encodeURIComponent(LIP_PATH)}%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%2070%22%3E%3Cpath%20d%3D%22${encodeURIComponent(LIP_PATH)}%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat}
.swatch-text{display:flex;flex-direction:column;gap:4px}
.swatch-label{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8C6858}
.swatch-name{font-family:'Gloock',serif;font-size:25px;line-height:1.1}
.swatch-meta{font-size:13px;color:#5C3D30}
.swatch-meta code{font-family:ui-monospace,Menlo,monospace}
.nowrap{white-space:nowrap}
.swatches-head{font-size:22px;line-height:1.15}
.swatch-note{font-size:14px;line-height:1.55;color:#5C3D30;border-top:1px solid #E0D0C4;padding-top:14px;text-wrap:pretty}
${DETAIL_CSS}

.matches{display:flex;flex-direction:column;gap:20px;padding-top:56px}
.matches+.matches{padding-top:64px}
/* The last card in a row: the rest on the color wheel */
.card.card-more{position:relative;background:#3A261E;border-color:#3A261E;color:#FAF6F1;padding:16px 14px;gap:12px;cursor:pointer}
.card.card-more:hover{border-color:#3A261E;box-shadow:0 10px 28px rgba(42,26,20,.18)}
/* See all covers the whole card, so a click anywhere on it opens the rest on the wheel; the title sits above it */
.more-all::after{content:'';position:absolute;inset:0;border-radius:inherit}
.more-title{position:relative;z-index:1}
.card-more:hover .more-all{color:#E8B4C0}
.more-eyebrow{font-size:11px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#E8B4C0}
.more-title{font-family:'Gloock',serif;font-size:19px;line-height:1.15;color:#FAF6F1}
.more-title:hover,.more-all:hover{color:#E8B4C0}
.more-text{font-size:13px;line-height:1.5;color:#E6D6CC}
.more-all{margin-top:auto;align-self:flex-end;font-size:14px;font-weight:600;color:#FAF6F1}
.row-head{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;font-size:14px;color:#5C3D30;margin-bottom:-6px}
.grid+.row-head{margin-top:14px}
.row-head i{width:18px;height:18px;border-radius:50%}
.row-head b{font-family:'Gloock',serif;font-weight:400;font-size:20px;color:#2A1A14}
.chart-line{font-size:14px;color:#5C3D30}
.hero-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 22px;font-size:14px}
.pill{display:inline-block;background:#2A1A14;color:#FAF6F1;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;padding:13px 22px;border-radius:40px;transition:background .15s}
.pill:hover{background:var(--accent);color:#FAF6F1}
.matches h2{font-size:36px;line-height:1.05}
.sub{font-size:14px;line-height:1.5;color:#5C3D30;margin-top:-12px}
.grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px}
.card{display:flex;flex-direction:column;height:100%;background:#fff;border:1px solid #E0D0C4;border-radius:14px;overflow:hidden;transition:border-color .15s,box-shadow .15s}
.card:hover{color:#2A1A14;border-color:#C87890;box-shadow:0 10px 28px rgba(42,26,20,.08)}
/* Cards match the dupe pages' (build-dupe-pages.js) */
.card-img{position:relative;height:140px;display:flex;align-items:center;justify-content:center}
.card-img img{height:112px;width:auto;display:block}
.rank{position:absolute;left:12px;top:10px;font-size:13px;font-weight:600;color:#8C6858}
.card-color{display:block;height:44px}
.card-body{display:flex;flex-direction:column;gap:6px;padding:14px 16px 16px;flex:1}
.card-brand{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#2A1A14}
.card-shade{font-size:16px;line-height:1.3;color:#5C3D30}
.card-meta{font-size:13px;line-height:1.5;color:#5C3D30}

.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:56px;padding-top:64px}
.facts section{display:flex;flex-direction:column;gap:14px}
.facts h2{font-size:24px;line-height:1.1}
.bars{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px}
.bars li{display:grid;grid-template-columns:96px minmax(0,1fr) 40px;align-items:center;gap:10px;font-size:13px;color:#5C3D30}
.bar{height:10px;border-radius:6px;background:#EFE4DC;overflow:hidden}
.bar span{display:block;height:100%;background:var(--accent)}
.bar-n{text-align:right;font-variant-numeric:tabular-nums}
.note{font-size:13px;line-height:1.6;color:#5C3D30}

.cta-wrap{padding-top:64px}
/* The big box: lighter or deeper on the wheel, nearby on the chart */
.near{background:#2A1A14;color:#FAF6F1;border-radius:20px;padding:40px 44px;display:flex;flex-direction:column;gap:24px}
.near-head{display:flex;flex-direction:column;gap:10px}
.near .eyebrow{color:#E8B4C0;font-weight:400}
.near h2{font-size:36px;line-height:1.05;text-wrap:balance}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.tile{background:#3A261E;border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:12px;color:#FAF6F1;transition:background .15s}
a.tile:hover,.tile-link:has(.stretch:hover){background:#4A3329;color:#FAF6F1}
.tile-link{position:relative}.tile-link h3 a{color:inherit}.stretch::after{content:'';position:absolute;inset:0;border-radius:18px}
.tile h3{font-family:'Gloock',serif;font-weight:400;font-size:24px;line-height:1.15}
.tile p{font-size:14px;line-height:1.55;color:#E6D6CC;text-wrap:pretty}
.tile .go{margin-top:auto;display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.tile .go a{color:#FAF6F1}.tile .go a:hover{color:#E8B4C0}
.ramp{position:relative;z-index:1;display:flex;height:120px;border-radius:12px;overflow:hidden}
.ramp a{flex:1;transition:flex .15s,box-shadow .15s}.ramp a:hover,.ramp a:focus-visible{flex:1.35;box-shadow:inset 0 0 0 3px #FAF6F1;outline:none}
.ramp-link{display:flex;flex-direction:column;gap:8px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.ramp-link>a{color:#FAF6F1;align-self:flex-start}.ramp-link>a:hover{color:#E8B4C0}.ramp-link .ramp{height:56px}
.dots{display:block;width:100%;height:120px;background:#F4ECE6;border-radius:12px}
.button{align-self:flex-start;margin-top:8px;background:#FAF6F1;color:#2A1A14;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;padding:15px 26px;border-radius:40px;transition:background .15s}
.button:hover{background:#E8B4C0;color:#2A1A14}

.more{display:flex;flex-direction:column;gap:18px;padding-top:64px;padding-bottom:56px}
.more-head{display:flex;align-items:center;gap:16px}
.more-head .eyebrow{color:#8C6858;font-weight:400;white-space:nowrap}
.more-head hr{flex:1;height:1px;border:0;margin:0;background:#E0D0C4}
.more-head a{font-size:13px;white-space:nowrap}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chips a{display:flex;align-items:center;gap:10px;padding:6px 16px 6px 6px;border-radius:30px;border:1.5px solid #E0D0C4;background:#fff;font-size:14px;transition:border-color .15s}
.chips a:hover{color:#2A1A14;border-color:#C87890}
.chips i{width:26px;height:26px;border-radius:50%}

@media (max-width:1100px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:900px){
  .hero{grid-template-columns:minmax(0,1fr);gap:36px;padding-top:32px;padding-bottom:48px}
  .facts{grid-template-columns:minmax(0,1fr);gap:40px}
  .near{padding:28px 22px}
  .tiles{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:640px){
  .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  /* A two-color page's rows scroll sideways on phones, so both colors stay near the top */
  .grid-row{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -20px;padding:0 20px 6px;scroll-padding:0 20px;scrollbar-width:none}
  .grid-row::-webkit-scrollbar{display:none}
  .grid-row>li{flex:0 0 42%;scroll-snap-align:start}
}
@media (max-width:540px){
  .swatches{padding:14px}
  .lip{width:64px}.lips .lip+.lip{margin-left:-30px}
  .matches h2,.near h2{font-size:29px}
  .card-img{height:120px}.card-img img{height:96px}
  .card-body{padding:12px 12px 14px}
  .card-shade{font-size:15px}
  .more-head{flex-wrap:wrap}.more-head hr{display:none}
}
</style>
</head>
<body>
${siteHead(false)}
<main>
  <div class="tinted">
    <div class="in hero">
      <div class="hero-text">
        <nav class="crumbs" aria-label="Breadcrumb"><a class="u" href="/shades/">Shades</a><span aria-hidden="true">/</span><span aria-current="page">${esc(Name)}</span></nav>
        <div class="title"><span class="lips" aria-hidden="true">${pg.wheel.map(c => `<span class="lip" style="background:${c.hex}"></span>`).join('')}</span><h1>${esc(Name)} lipstick</h1></div>
        <p class="lede">${esc(pg.intro)} We found ${roughly(pg.count)} lip products in this color from ${fmt(pg.brandCount)} brands, out of over 24,000 we've measured.</p>
        <p class="hero-links">${dual
          ? pg.wheel.map(c => seeMore(wheelUrl(c), `${esc(c.name)} on the color wheel`)).join('')
          : seeMore(wheelUrl(primary), 'Open on the color wheel')}</p>
        <p class="trust"><span>Not sponsored</span><i aria-hidden="true"></i><span>Updated ${updated}</span></p>
      </div>
      <div class="swatches">${map ? `
        <div class="map-head"><h2 class="swatch-label">Where it sits among ${pg.family.toLowerCase()}s</h2>${dual ? '' : `<span class="swatch-meta"><a class="u" href="${wheelUrl(primary)}">${esc(primary.name)}</a> on the color wheel <span class="nowrap">· <code translate="no">${primary.hex.toUpperCase()}</code></span></span>`}</div>
        ${map}` : ''}${dual ? `
        <h2 class="swatches-head">Two shades on the color wheel</h2>${pg.wheel.map(c => `
        <p class="pair"><i style="background:${c.hex}" aria-hidden="true"></i><span><a class="swatch-name u" href="${wheelUrl(c)}">${esc(c.name)}</a> <span class="swatch-meta">${esc(c.lean)} <span class="nowrap">· <code translate="no">${c.hex.toUpperCase()}</code></span></span></span></p>`).join('')}
        <p class="swatch-note">${esc(pg.split[0])}</p>` : ''}${map ? `
        <p class="map-cap">Read the <a class="u" href="${guide[0]}">${guide[1]}</a>.</p>` : `${pg.wheel.map(c => `
        <div class="swatch-text"><span class="swatch-label">On the color wheel</span>
          <a class="swatch-name u" href="${wheelUrl(c)}">${esc(c.name)}</a>
          <span class="swatch-meta"><code translate="no">${c.hex.toUpperCase()}</code></span>
        </div>`).join('')}`}
      </div>
    </div>
  </div>

  <div class="in">
${grid(`Popular ${esc(lc)} lipsticks`, '', known)}
${rows(`${onWheel} ${esc(lc)} lipsticks`, '', 'top')}
${budget.length ? rows(`${esc(Name)} lipsticks under $15`, '', 'budget') : ''}

    <div class="cta-wrap"><section class="near">
      <div class="near-head"><span class="eyebrow">Next to this color</span><h2>Try a shade next to it</h2></div>
      <div class="tiles">${dual ? `
        <div class="tile">
          <h3>Lighter or deeper</h3>
          <p>The same color in five depths, from lightest to deepest, on the color wheel.</p>${pg.wheel.map(c => `
          <div class="ramp-link"><a href="${wheelUrl(c)}">${esc(c.name)} →</a>${ramp(c)}</div>`).join('')}
        </div>
        <div class="tile">
          ${dots(primary)}
          <h3>Nearby shades</h3>
          <p>Every lipstick close to this color, a touch cooler, warmer, lighter or deeper.</p>
          <span class="go">${pg.wheel.map(c => `<a href="${nearbyUrl(c)}">${esc(c.name)} on the color chart →</a>`).join('')}</span>
        </div>` : `
        <div class="tile tile-link">
          ${ramp(primary)}
          <h3><a class="stretch" href="${wheelUrl(primary)}">Lighter or deeper</a></h3>
          <p>The same color in five depths, from lightest to deepest.</p>
          <span class="go">Color wheel →</span>
        </div>
        <a class="tile" href="${nearbyUrl(primary)}">
          ${dots(primary)}
          <h3>Nearby shades</h3>
          <p>Every lipstick close to this color, a touch cooler, warmer, lighter or deeper.</p>
          <span class="go">Color chart →</span>
        </a>`}
      </div>
    </section></div>

    <div class="facts">
      <section>
        <h2>By finish</h2>
        ${bars(pg.finishes)}
      </section>
      <section>
        <h2>By price</h2>
        ${bars(pg.prices)}
      </section>
    </div>
    <p class="note" style="margin-top:20px">Out of the ${fmt(pg.current)} still on sale. <a class="u" href="/color-science/">How we measure color</a></p>

    <nav class="more" aria-label="Other shades">
      <div class="more-head"><span class="eyebrow">More ${esc(FAMILY_HEADS[pg.family].toLowerCase())}</span><hr>${guide ? `<a class="u" href="${guide[0]}">Read the ${guide[1]} →</a>` : ''}<a class="u" href="/shades/">All shades →</a></div>
      <div class="chips">${(family.length ? family : others).map(o => `
        <a href="${pageUrl(o)}"><i aria-hidden="true" style="background:${cardSwatch(o)}"></i>${esc(capFirst(o.name))}</a>`).join('')}
      </div>${family.length ? `
      <div class="more-head" style="margin-top:12px"><span class="eyebrow">Other shades</span><hr></div>
      <div class="chips">${others.map(o => `
        <a href="${pageUrl(o)}"><i aria-hidden="true" style="background:${cardSwatch(o)}"></i>${esc(capFirst(o.name))}</a>`).join('')}
      </div>` : ''}
    </nav>
  </div>
</main>
${siteFoot}
${detailDialog({ ref: null, data: matchData(pg, [...known, ...top, ...budget]), uiSource: 'shade_page', dupesLabel: 'See similar' })}
</body>
</html>
`;
}

// ── The /shades/ index ────────────────────────────────────────────────────────
function hubPage(pages) {
  const url = `${SITE}/shades/`;
  const title = 'Lipstick Shades with Names: Red, Pink and Black';
  const description = 'Lipstick shades by name, from brick red and oxblood to hot pink and dusty rose, each with the closest lipsticks across brands and prices.';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: title, description, inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Lipstick Color Finder', url: `${SITE}/` } },
      { '@type': 'BreadcrumbList',
        itemListElement: [['Lipstick Color Finder', `${SITE}/`], ['Shades', url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ],
  };
  return `<!DOCTYPE html>
<!-- Generated by build-shade-pages.js from shade-pages.js. Do not edit. -->
<html lang="en">
<head>
${HEAD(title, description, url, null, '', jsonLd)}
<style>
${BASE_CSS}
.hero{display:flex;flex-direction:column;gap:20px;padding-top:48px;padding-bottom:48px}
.links{font-size:15px;line-height:1.6;color:#5C3D30;padding-top:40px;padding-bottom:56px}
</style>
</head>
<body>
${siteHead(true)}
<main>
  <div class="tinted">
    <div class="in hero">
      <h1>Lipstick shades</h1>
      <p class="lede">Each shade lists the lipsticks nearest it in color, across brands and prices. Colors are measured from product photos.</p>
    </div>
  </div>
  <div class="in">${byFamily(pages).map(([f, list]) => `
    <section class="family">
      <h2>${FAMILY_HEADS[f]}</h2>
      <ul class="shade-cards">${list.map(pg => `
        ${shadeCard(pg, true)}`).join('')}
      </ul>
    </section>`).join('')}
    <p class="links">For any other color, use the <a class="u" href="/color-wheel/">color wheel</a> or the <a class="u" href="/lipstick-color-chart/">lipstick color chart</a>. For reds and pinks in depth, read the <a class="u" href="/guides/red-lipstick/">red</a> and <a class="u" href="/guides/pink-lipstick/">pink</a> lipstick guides.</p>
  </div>
</main>
${siteFoot}
</body>
</html>
`;
}

// ── Guide cards ───────────────────────────────────────────────────────────────
// The section at the end of each guide, between these markers. No counts: the guides are
// snapshots of the catalogue as it was when they were written.
const START = '<!-- shade-cards: written by build-shade-pages.js -->', END = '<!-- /shade-cards -->';
function guideCards(pages, first) {
  return `${START}
  <section style="max-width:1120px;margin:0 auto;padding:8px var(--gutter) 64px">
    <style>
      .guide-shades h2{margin:0;font-family:'Gloock',serif;font-weight:400;font-size:clamp(22px,2.8vw,30px);line-height:1.08}
      .guide-shades h3{margin:28px 0 10px;font-family:'Hanken Grotesk',sans-serif;font-size:11px;font-weight:500;letter-spacing:.14em;text-transform:uppercase;color:#5C3D30}
      .guide-shades ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:8px}
      .guide-shades a{display:flex;flex-direction:column;height:100%;border:1px solid #E0D0C4;border-radius:10px;background:#fff;overflow:hidden;text-decoration:none;color:#2A1A14}
      .guide-shades a:hover{border-color:#C87890}
      .guide-shades i{display:block;height:44px}
      .guide-shades b{padding:8px 10px 10px;font-family:'Hanken Grotesk',sans-serif;font-size:13px;font-weight:500;line-height:1.25}
    </style>
    <div class="guide-shades">
      <h2>Lipsticks by shade</h2>
      <p style="margin:12px 0 0;font-size:16px;line-height:1.6;color:#5C3D30;max-width:560px">Each shade lists the lipsticks nearest it in color, across brands and prices.</p>${byFamily(pages, first).map(([f, list]) => `
      <h3>${FAMILY_HEADS[f]}</h3>
      <ul>${list.map(pg => `
        <li><a href="${pageUrl(pg)}"><i aria-hidden="true" style="background:${cardSwatch(pg)}"></i><b>${esc(capFirst(pg.name))}</b></a></li>`).join('')}
      </ul>`).join('')}
    </div>
  </section>
${END}`;
}
function writeGuideCards(pages) {
  for (const [file, first] of GUIDES) {
    const full = path.join(ROOT, file);
    let html = fs.readFileSync(full, 'utf8');
    const block = guideCards(pages, first);
    if (html.includes(START)) html = html.slice(0, html.indexOf(START)) + block + html.slice(html.indexOf(END) + END.length);
    else {
      // First run: the cards go after the guide's last section, before the footer
      const at = html.search(/\n<\/div>\n<footer class="site-foot">/);
      if (at < 0) throw new Error(`${file}: can't find where the guide ends`);
      html = html.slice(0, at) + '\n' + block + html.slice(at);
    }
    fs.writeFileSync(full, html);
  }
}

// ── Build ─────────────────────────────────────────────────────────────────────
// ── Picker (npm run shades:pick) ──────────────────────────────────────────────
// A local page listing each wheel color's CANDIDATES (closest first, one per brand), with the row's
// current TOP ticked. Saving writes shade-picks.json (only rows that differ from the closest) and rebuilds.
function pickerPage(picks) {
  const rowsHtml = PAGES.map(pg => `
  <section id="${pg.slug}">
    <h2>${esc(capFirst(pg.name))} <a href="${pageUrl(pg)}" target="_blank" rel="noopener">page ↗</a></h2>${pg.wheel.flatMap(c => PICK_LISTS.map(([list, label, from]) => {
      const cands = c[from], need = Math.min(TOP, cands.length);
      const def = cands.slice(0, need).map(productKey), on = picks[pickKey(pg, c, list)] || def;
      return `
    <div class="row" data-key="${esc(pickKey(pg, c, list))}" data-color="${esc(pg.slug + '|' + c.name)}" data-need="${need}" data-default="${esc(JSON.stringify(def))}">
      <h3><i style="background:${c.hex}"></i>${esc(c.name)} · ${label} <span class="count"></span> <button type="button" class="reset">Closest ${need}</button></h3>
      <div class="grid">${cands.map((p, i) => `
        <button type="button" class="c" data-key="${esc(productKey(p))}" aria-pressed="${on.includes(productKey(p))}">
          <span class="ci"><img src="${p.img}" alt="" width="96" height="96"><span class="r">${String(i + 1).padStart(2, '0')}</span><span class="tick" aria-hidden="true">✓</span></span>
          <span class="pr"><span style="background:${c.hex}"></span><span style="background:${p.hex}"></span></span>
          <span class="cb"><span class="b">${esc(brandName(p.brand))}</span><span class="s">${esc(titleCase(p.shade))}</span>
          <span class="m">${esc([titleCase(p.product), p.finish, FORMATS[p.format] || p.format, p.tier].filter(Boolean).join(' · '))}</span>
          <span class="d">ΔE ${p.d.toFixed(1)}</span></span>
        </button>`).join('')}
      </div>
    </div>`; })).join('')}
  </section>`).join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shade page picks</title>
<link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:#FAF6F1;color:#2A1A14;font-family:'Hanken Grotesk',system-ui,sans-serif;padding:0 32px 100px}
header,section{max-width:1240px;margin:0 auto}header{padding:32px 0 8px}
h1,h2{font-family:'Gloock',serif;font-weight:400;margin:0}h1{font-size:40px}
header p{margin:8px 0 0;font-size:15px;line-height:1.6;color:#5C3D30;max-width:760px}
.jump{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.jump a{font-size:13px;color:#2A1A14;padding:6px 12px;border:1px solid #E0D0C4;border-radius:30px;background:#fff;text-decoration:none}
section{padding:36px 0 28px;border-bottom:1px solid #E0D0C4}h2{font-size:30px}h2 a{font:500 13px 'Hanken Grotesk',sans-serif;color:#5C3D30;margin-left:8px}
h3{display:flex;align-items:center;gap:10px;margin:20px 0 12px;font-size:15px;font-weight:600}h3 i{width:16px;height:16px;border-radius:50%}
.count{font-weight:500;color:#5C3D30}.count.bad{color:#B54A6A}
.reset{margin-left:auto;font:500 13px 'Hanken Grotesk',sans-serif;background:none;border:1px solid #E0D0C4;border-radius:20px;padding:5px 12px;cursor:pointer;color:#2A1A14}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.c{all:unset;box-sizing:border-box;display:flex;flex-direction:column;background:#fff;border:1px solid #E0D0C4;border-radius:12px;overflow:hidden;cursor:pointer}
.c[aria-pressed=true]{border:2px solid #2A1A14;box-shadow:0 0 0 2px #2A1A14}.c:focus-visible{outline:3px solid #C87890}
.ci{position:relative;height:110px;display:flex;align-items:center;justify-content:center}.ci img{width:96px;height:96px;object-fit:contain}
.r{position:absolute;left:8px;top:6px;font-size:11px;color:#5C3D30}
.tick{position:absolute;right:8px;top:6px;width:22px;height:22px;border-radius:50%;background:#2A1A14;color:#fff;font-size:13px;display:none;align-items:center;justify-content:center}
.c[aria-pressed=true] .tick{display:flex}
.c.twice{border-color:#B54A6A;box-shadow:0 0 0 2px #B54A6A}
.pr{display:flex;height:18px}.pr span{flex:1}
.cb{display:flex;flex-direction:column;gap:2px;padding:8px 10px 10px}
.b{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.s{font-size:14px}.m{font-size:11px;color:#5C3D30;line-height:1.35}.d{font-size:11px;color:#5C3D30}
.bar{position:fixed;left:0;right:0;bottom:0;background:#2A1A14;color:#FAF6F1;padding:14px 32px;display:flex;align-items:center;gap:16px;font-size:14px}
.bar button{font:600 14px 'Hanken Grotesk',sans-serif;background:#FAF6F1;color:#2A1A14;border:0;border-radius:24px;padding:11px 24px;cursor:pointer}.bar button:disabled{opacity:.5;cursor:default}
</style></head><body>
<header><h1>Shade page picks</h1>
<p>Each wheel color has two rows: its ${CANDIDATES} closest lipsticks, and its ${CANDIDATES} closest under $15 that aren't in the first row's saved picks (one per brand, closest first). The ticked ${TOP} are listed on the page; click to change them. "Closest ${TOP}" puts a row back to the nearest ones. Save rebuilds the shade pages.</p>
<nav class="jump">${PAGES.map(pg => `<a href="#${pg.slug}">${esc(capFirst(pg.name))}</a>`).join('')}</nav></header>
${rowsHtml}
<div class="bar"><span id="status">No changes.</span><button type="button" id="save" disabled>Save and rebuild</button></div>
<script>
(() => {
  const rows = [...document.querySelectorAll('.row')], status = document.getElementById('status'), save = document.getElementById('save');
  const picked = row => [...row.querySelectorAll('.c[aria-pressed=true]')].map(b => b.dataset.key);
  const saved = JSON.stringify(rows.map(picked));
  function update() {
    let ok = true;
    for (const row of rows) {
      const n = picked(row).length, need = +row.dataset.need, count = row.querySelector('.count');
      count.textContent = n + ' of ' + need; count.classList.toggle('bad', n !== need);
      if (n !== need) ok = false;
    }
    // A lipstick can't be in both of a color's rows
    const twice = new Set();
    for (const row of rows) for (const other of rows)
      if (row !== other && row.dataset.color === other.dataset.color) picked(row).filter(k => picked(other).includes(k)).forEach(k => twice.add(k));
    rows.forEach(row => row.querySelectorAll('.c').forEach(b => b.classList.toggle('twice', twice.has(b.dataset.key))));
    const changed = JSON.stringify(rows.map(picked)) !== saved;
    save.disabled = !changed || !ok || twice.size > 0;
    status.textContent = !ok ? 'Each row needs 5 ticked.' : twice.size ? 'A lipstick is ticked in both rows of one color (marked in pink).' : changed ? 'Unsaved changes.' : 'No changes.';
  }
  for (const row of rows) {
    row.addEventListener('click', e => {
      const c = e.target.closest('.c');
      if (c) {
        const on = c.getAttribute('aria-pressed') === 'true';
        if (!on && picked(row).length >= +row.dataset.need) { status.textContent = 'Untick one first: a row lists ' + row.dataset.need + '.'; return; }
        c.setAttribute('aria-pressed', !on);
      }
      if (e.target.closest('.reset')) {
        const def = JSON.parse(row.dataset.default);
        row.querySelectorAll('.c').forEach(b => b.setAttribute('aria-pressed', def.includes(b.dataset.key)));
      }
      update();
    });
  }
  save.addEventListener('click', async () => {
    save.disabled = true; status.textContent = 'Saving and rebuilding the shade pages…';
    const picks = {};
    for (const row of rows) picks[row.dataset.key] = picked(row);
    try {
      const res = await fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(picks) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      location.reload();
    } catch (err) { status.textContent = 'Not saved: ' + err.message; save.disabled = false; }
  });
  update();
})();
</script>
</body></html>`;
}
function pickServer() {
  const http = require('http');
  const { execFile } = require('child_process');
  let busy = false;
  http.createServer(async (req, res) => {
    const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(pickerPage(readPicks()));
    }
    // Photos and the pages themselves, from the site folder
    if (req.method === 'GET' && (req.url.startsWith('/shades/') || req.url.startsWith('/dupe-finder/assets/'))) {
      const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]), req.url.endsWith('/') ? 'index.html' : '');
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': file.endsWith('.webp') ? 'image/webp' : file.endsWith('.png') ? 'image/png' : 'text/html; charset=utf-8' });
      return fs.createReadStream(file).pipe(res);
    }
    if (req.method === 'POST' && req.url === '/save') {
      if (busy) return json(409, { error: 'still saving the last picks' });
      busy = true;
      try {
        let body = '';
        for await (const chunk of req) { body += chunk; if (body.length > 1e6) throw new Error('too large'); }
        const sent = JSON.parse(body), picks = {};
        for (const pg of PAGES) for (const c of pg.wheel) for (const [list, , from] of PICK_LISTS) {
          const key = pickKey(pg, c, list), cands = c[from], need = Math.min(TOP, cands.length);
          const keys = (Array.isArray(sent[key]) ? sent[key] : [])
            .filter(k => typeof k === 'string' && cands.some(p => productKey(p) === k)).slice(0, need);
          // a row left at its closest isn't saved, so it keeps following the catalogue
          const def = cands.slice(0, need).map(productKey);
          if (keys.length === need && !keys.every(k => def.includes(k))) picks[key] = keys;
        }
        // Only the pages whose rows changed are rebuilt
        const before = readPicks(), slugs = [...new Set([...Object.keys(before), ...Object.keys(picks)]
          .filter(k => JSON.stringify(before[k]) !== JSON.stringify(picks[k])).map(k => k.split('|')[0]))]
          .filter(slug => PAGES.some(pg => pg.slug === slug));
        fs.writeFileSync(PICKS_FILE, JSON.stringify(picks, null, 2) + '\n');
        if (!slugs.length) { console.log('saved; no page changed'); return json(200, { rows: Object.keys(picks).length }); }
        console.log(`saved ${Object.keys(picks).length} picked row(s); rebuilding ${slugs.join(', ')}…`);
        await new Promise((ok, fail) => execFile(process.execPath, [__filename, '--only', slugs.join(',')], { cwd: ROOT, maxBuffer: 1e7 },
          (err, out, errOut) => { if (errOut) process.stderr.write(errOut); err ? fail(err) : ok(); }));
        console.log('rebuilt. Run npm run build too, then commit.');
        json(200, { rows: Object.keys(picks).length });
      } catch (err) {
        console.error(err);
        json(500, { error: err.message });
      } finally { busy = false; }
      return;
    }
    res.writeHead(404); res.end();
  }).listen(PICK_PORT, () => console.log(`Pick the cards at http://localhost:${PICK_PORT} (Ctrl+C to stop)`));
}

(async () => {
  const products = readCatalogue();
  const wheel = utils.LIPSTICK_DATA.map(c => ({ name: c.name, lab: utils.hexToLab(c.hex) }));
  // Each lipstick goes with the wheel color it is nearest to (as wheel-counts.json counts them)
  for (const p of products) {
    let best = null, bestD = Infinity;
    for (const c of wheel) { const d = utils.deltaE(c.lab, p.lab); if (d < bestD) { bestD = d; best = c.name; } }
    p.nearest = best;
  }
  const tidy = p => p.shade && p.shade.length <= 40 && !p.shade.includes('|') && p.hex;

  for (const pg of PAGES) {
    pg.wheel = pg.colors.map(wheelColor);
    // The black page takes what measures as black, as the wheel's Onyx does: navy, deep purple and dark
    // green lipsticks are nearest Onyx too (the wheel has no blue, green or near-black purple) but aren't black
    const members = pg.wheel.some(c => isBlackLab(c.lab)) ? products.filter(p => isBlackLab(p.lab)) : products.filter(p => pg.colors.includes(p.nearest));
    pg.members = members; // the black share image picks its lip photos from these
    const current = members.filter(p => !p.discontinued);
    pg.count = members.length;
    pg.current = current.length;
    pg.brandCount = new Set(members.map(p => p.brand)).size;
    // Closest first (to whichever of the page's colors is nearer); the same shade in several product lines counts once
    const seen = new Set();
    pg.listed = current.filter(p => tidy(p) && LISTED_FORMATS.includes(p.format))
      .map(p => ({ ...p, d: Math.min(...pg.wheel.map(c => utils.deltaE(c.lab, p.lab))) }))
      .sort((a, b) => a.d - b.d)
      .filter(p => { const k = productKey(p); if (seen.has(k)) return false; seen.add(k); return true; });
    // The well-known lipsticks named in the description: on sale, on this page and not a liner.
    // An exact shade name (after any number) wins over one that only contains it, then the closest.
    const bare = s => s.toLowerCase().replace(/^[\d\s/]+/, '').trim();
    pg.knownProducts = pg.known.map(([label, brand, part]) => {
      const hits = current.filter(p => p.brand === brand && p.shade.toLowerCase().includes(part) && !/Liner/.test(p.format))
        .map(p => ({ ...p, d: Math.min(...pg.wheel.map(c => utils.deltaE(c.lab, p.lab))), exact: bare(p.shade) === part }))
        .sort((a, b) => b.exact - a.exact || LISTED_FORMATS.includes(b.format) - LISTED_FORMATS.includes(a.format) || a.d - b.d);
      if (!hits.length) throw new Error(`${pg.slug}: ${label} (${brand} / ${part}) isn't on this page`);
      return hits;
    });
    // Shares of the lipsticks still on sale, by finish and price
    const share = (key, values, label = v => v) => values.map(v => [label(v), pct(current.filter(p => key(p) === v).length, current.length)]).filter(([, n]) => n > 0);
    pg.finishes = share(p => p.finish, FINISHES, f => f === 'Shimmer' ? 'Shimmer & Metallic' : f).sort((a, b) => b[1] - a[1]).slice(0, 5);
    pg.prices = share(p => p.tier, ['$', '$$', '$$$', '$$$$'], t => ({ '$': '$ (under $15)', '$$': '$$', '$$$': '$$$', '$$$$': '$$$$' })[t]);
    // Links open the wheel on one of the page's colors, so they only offer values its results have
    const live = products.filter(p => !p.discontinued);
    for (const c of pg.wheel) {
      c.lean = pg.split ? pg.split[1][c.name] : '';
      const ranked = isBlackLab(c.lab) ? null : live.map(p => ({ p, d: utils.deltaE(c.lab, p.lab) })).sort((a, b) => a.d - b.d);
      // The wheel's results for the color (wheelMatches in app.jsx: those within its radius, at least 20 on sale, at most 500;
      // every black for Onyx), less a hair at the edge for the filter links, so a value offered is surely there
      const within = cut => { const inBand = ranked.filter(x => x.d <= cut); return (inBand.length >= 20 ? inBand : ranked.slice(0, 20)).slice(0, 500).map(x => x.p); };
      const radius = c.radius || WHEEL_RADIUS; // a wheel color's own radius (radius in LIPSTICK_DATA), as the wheel uses it
      c.shown = ranked ? within(radius) : live.filter(p => isBlackLab(p.lab));
      c.band = ranked ? within(radius - 0.1) : c.shown;
      // How many a filter leaves; one is only offered when it leaves at least three
      c.left = test => c.band.filter(test).length;
      const has = test => c.left(test) >= 3;
      // The under-$15 links only filter by price when the wheel has some under $15 for this color
      c.cheap = has(p => p.tier === '$');
      // The tone strip the wheel shows for the color (generateToneSteps in app.jsx): two lighter, the color, two deeper
      const [L0, a0, b0] = c.lab, C0 = Math.hypot(a0, b0), h0 = Math.atan2(b0, a0);
      c.ramp = [-2, -1, 0, 1, 2].map(d => {
        const L = Math.max(14, Math.min(90, L0 - d * 13)), C = C0 * (1 - 0.12 * Math.abs(d));
        return labToHex([L, Math.cos(h0) * C, Math.sin(h0) * C]);
      });
      // The lipsticks around it, for the nearby picture: across (along the hue) and up (lighter), within ΔE 9
      c.dots = (ranked || live.map(p => ({ p, d: utils.deltaE(c.lab, p.lab) })).sort((x, y) => x.d - y.d))
        .filter(x => x.d < 9).slice(0, 60)
        .map(({ p }) => [(p.lab[1] - a0) * -Math.sin(h0) + (p.lab[2] - b0) * Math.cos(h0), p.lab[0] - L0, p.hex]);
    }
    // Which of the page's colors each listed lipstick is nearest (for the see-more cards of a two-color page)
    for (const p of pg.listed) p.color = pg.wheel.reduce((m, c) => utils.deltaE(c.lab, p.lab) < utils.deltaE(m.lab, p.lab) ? c : m);
  }

  fs.mkdirSync(IMG_DIR, { recursive: true });
  const picks = readPicks();
  const changed = []; // pages written this run, for the sitemap's dates
  for (const pg of PAGES) {
    const known = [];
    for (const hits of pg.knownProducts) {
      // Shown without a photo if none of its listings has one
      const [p] = await withPhotos(hits, 1);
      if (!p) console.warn(`${pg.slug}: no photo for ${hits[0].brand} / ${hits[0].shade}`);
      known.push(p || hits[0]);
    }
    // The lists below leave out the well-known ones shown above them
    const knownKeys = new Set(known.map(productKey));
    pg.listed = pg.listed.filter(p => !knownKeys.has(productKey(p)));
    // Each of the page's wheel colors gets its own row: the nearest to it, then the nearest under $15
    // not already in the row above
    for (const c of pg.wheel) {
      const mine = pg.listed.filter(p => p.color === c);
      // One lipstick per brand in a row, so one brand's near-identical shades don't fill it
      const oneEach = list => { const seen = new Set(); return list.filter(p => !seen.has(p.brand) && seen.add(p.brand)); };
      // A row's picks (shade-picks.json), closest first; one no longer in the pool is replaced by the
      // closest not picked. With no picks, the row's closest.
      const row = async (list, pool, n) => {
        const ranked = oneEach(pool), keys = picks[pickKey(pg, c, list)];
        if (!keys) return withPhotos(ranked, n);
        const chosen = await withPhotos(keys.map(k => pool.find(p => productKey(p) === k)).filter(Boolean), n);
        if (chosen.length < keys.length) {
          console.warn(`${pg.slug} / ${c.name}${list === 'budget' ? ' under $15' : ''}: ${keys.length - chosen.length} pick(s) no longer listed; filled from the closest. Run npm run shades:pick to check.`);
          for (const p of await withPhotos(ranked.filter(p => !chosen.includes(p)), keys.length - chosen.length)) chosen.push(p);
        }
        return chosen.sort((a, b) => a.d - b.d);
      };
      if (picking) c.cands = await withPhotos(oneEach(mine), CANDIDATES);
      c.top = await row('top', mine, TOP);
      const cheap = mine.filter(p => p.tier === '$' && !c.top.includes(p));
      if (picking) c.cheapCands = await withPhotos(oneEach(cheap), CANDIDATES);
      c.budget = await row('budget', cheap, BUDGET);
    }
    if (picking) continue;
    if (ONLY && !ONLY.has(pg.slug)) continue;
    // the larger photo for each card's detail view
    await eachLimited([...known, ...pg.wheel.flatMap(c => [...c.top, ...c.budget])], 8, async p => { p.big = await image(p, BIG); });
    const byDistance = list => list.sort((a, b) => a.d - b.d);
    const top = byDistance(pg.wheel.flatMap(c => c.top)), budget = byDistance(pg.wheel.flatMap(c => c.budget));
    const colors = pageColors(pg.wheel[0].hex);
    const shareImg = await shareImage(pg, colors, [...pg.listed].sort((a, b) => a.d - b.d));
    const dir = path.join(ROOT, pageUrl(pg));
    fs.mkdirSync(dir, { recursive: true });
    if (!writeIfChanged(path.join(dir, 'index.html'), shadePage(pg, known, top, budget, colors, shareImg))) continue;
    changed.push(pageUrl(pg));
    console.log(`wrote ${pageUrl(pg).slice(1)}index.html (${fmt(pg.count)} lipsticks, ${top.length} listed, ${budget.length} under $15, ${[...top, ...budget].filter(p => !p.img).length} without a photo)`);
  }
  if (shareBrowser) await shareBrowser.close();
  if (picking) return pickServer();
  if (writeIfChanged(path.join(ROOT, 'shades', 'index.html'), hubPage(PAGES))) { changed.push('/shades/'); console.log('wrote shades/index.html'); }
  writeGuideCards(PAGES);
  console.log(`wrote the shade cards in ${GUIDES.map(([f]) => f).join(' and ')}`);

  // Drop photos and share images no page shows any more (not with --only: the pages skipped didn't mark theirs)
  const shares = new Set(PAGES.flatMap(pg => [`${pg.slug}-share.jpg`, `${pg.slug}-swatches.jpg`]));
  for (const f of fs.readdirSync(IMG_DIR)) {
    if ((f.endsWith('.webp') && !used.has(f) && !ONLY) || (/-(share|swatches)\.(png|jpg)$/.test(f) && !shares.has(f))) fs.unlinkSync(path.join(IMG_DIR, f));
  }
  // Pages no longer in shade-pages.js: their folders and sitemap entries go
  const slugs = new Set(PAGES.map(pg => pg.slug));
  for (const d of fs.readdirSync(path.join(ROOT, 'shades'), { withFileTypes: true })) {
    if (d.isDirectory() && d.name !== 'assets' && !slugs.has(d.name) && !MOVED[d.name]) {
      fs.rmSync(path.join(ROOT, 'shades', d.name), { recursive: true });
      console.log(`removed shades/${d.name}/`);
    }
  }
  // A renamed page's old address sends visitors (and search engines) to the new one. GitHub Pages can't
  // redirect, so it's a page with a canonical link and an instant refresh, kept out of the sitemap.
  for (const [from, to] of Object.entries(MOVED)) {
    const url = `${SITE}/shades/${to}/`;
    fs.mkdirSync(path.join(ROOT, 'shades', from), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'shades', from, 'index.html'), `<!DOCTYPE html>
<!-- Generated by build-shade-pages.js (MOVED in shade-pages.js). Do not edit. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=/shades/${to}/">
</head>
<body><p>This page has moved to <a href="/shades/${to}/">/shades/${to}/</a>.</p></body>
</html>
`);
  }
  const sitemapPath = path.join(ROOT, 'sitemap.xml');
  fs.writeFileSync(sitemapPath, fs.readFileSync(sitemapPath, 'utf8').replace(/  <url>\n    <loc>[^<]*\/shades\/([^<\/]+)\/<\/loc>[\s\S]*?<\/url>\n/g, (m, s) => slugs.has(s) ? m : ''));
  if (changed.length) updateSitemap(changed);
  console.log(changed.length ? `${changed.length} page(s) changed` : 'no pages changed');
})().catch(err => { console.error(err); process.exit(1); });
