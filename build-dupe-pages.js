// Writes one page per popular shade at /dupe-finder/<brand>/<shade>/: the shade, five close color
// matches, five close ones under $15, and links into the dupe finder's filters. Reads the catalogue
// file in data-build/ (readCatalogue); -- --live reads the Supabase table instead, for a run right
// after the catalogue changed. Fetches photos, so it is run on its own:
//   npm run dupes:pick    pick each page's matches out of its 10 closest, save, and rebuild
//   npm run build:dupes   write the pages that are new or whose selection changed: the saved picks
//                         (dupe-picks.json), or the closest 5 where none are saved
//                         (-- --only mac/ruby-woo,dior/670-rose-blues for just those pages,
//                          -- --all for every page, after a change to the page template or the shade list)
// Product photos (or ones chosen in the picker, see PHOTO_DIR) are saved as small WebP thumbnails in /dupe-finder/assets/, so the pages
// don't depend on retailer image links. Ones already saved are reused; unused ones are removed.
// Each page also gets a share image (<page>-share.jpg) for Pinterest and link previews.
// The shades are listed in dupe-shades.js. Don't edit the generated pages.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');
const { SHADES, BRAND_PAGES, slug, pageUrl, brandUrl, brandPageOf } = require('./dupe-shades');
const { SITE, esc, nt, titleCase, brandName, FINISHES, TEXT_MID, contrast, pageColors, inkOn, readCatalogue, fetchImage, writeWebp, updateSitemap, FORMATS } = require('./page-utils');
const { DETAIL_CSS, detailDialog, detailJson } = require('./detail-dialog');
const { labToHex } = require('./shade-map');

const IMG_DIR = path.join(__dirname, 'dupe-finder', 'assets');
// Saved at about twice the size they are shown at, for sharp screens
const THUMB = 144, SOURCE_IMG = 240;
// The dupe finder lists matches up to this far past the closest one (DUPE_DELTA_E in app.jsx);
// the page only offers filters that leave something in that range
const FINDER_MARGIN = 4;
// The color chart's reach for a pick (CHART_RADIUS and CHART_SPARSE in app.jsx)
const CHART_RADIUS = 2.5, CHART_SPARSE = 1;

// Never listed as a match. Liners aren't a stand-in for a lipstick; SKIP is for single
// products the catalogue has as a lipstick but aren't one, as 'brand|product|shade'.
const SKIP_FORMATS = ['Lip Liner & Pencil'];
const SKIP = [
  'buxom|plump shot™ peptide lip serum|lingerie', // a near-clear balm
];


// The finder's filter values and their short names (FINISHES, FORMATS) are in page-utils.js
// What to call a product of each format in a sentence
const FORMAT_NOUNS = { 'Lip Crayon':'lip crayon', 'Liquid Lipstick':'liquid lipstick', 'Lip Gloss':'gloss', 'Lip Stain & Tint':'stain', 'Lip Oil':'lip oil', 'Lip Balm & Care':'balm' };
// The page's two lists only show lipsticks that can stand in for the original: these formats
// (no glosses, oils, balms or pencils), in the original's finish or one close to it
const LISTED_FORMATS = ['Bullet Lipstick', 'Lip Crayon', 'Liquid Lipstick', 'Lip Stain & Tint'];
const SIMILAR_FINISHES = {
  'Matte': ['Matte', 'Semi-Matte'],
  'Semi-Matte': ['Semi-Matte', 'Matte', 'Satin'],
  'Satin': ['Satin', 'Cream', 'Semi-Matte'],
  'Cream': ['Cream', 'Satin'],
  'Glossy': ['Glossy', 'Sheer', 'Shimmer'],
  'Sheer': ['Sheer', 'Glossy'],
  'Shimmer': ['Shimmer', 'Glossy'],
};
// " in a similar finish (matte or semi-matte)", from the finishes the lists allow
// A shade's own finishes (dupe-shades.js) replace the map's
const allowedFinishes = (s, src) => s.finishes || SIMILAR_FINISHES[src.finish];
// 'Unlisted' in a shade's finishes lets in products with no finish (most balms and oils)
const finishOk = (finishes, p) => !finishes || finishes.includes(p.finish || 'Unlisted');
// A shade's own formats (dupe-shades.js) replace LISTED_FORMATS
const listedFormats = s => s.formats || LISTED_FORMATS;
const finishNote = (s, src) => {
  const f = allowedFinishes(s, src)?.filter(x => x !== 'Unlisted');
  if (!f || s.noFinishNote) return '';
  const names = f.map(x => x.toLowerCase());
  return ` in a similar finish (${names.length > 1 ? names.slice(0, -1).join(', ') + ' or ' + names[names.length - 1] : names[0]})`;
};
// ΔE bands, as the finder names them (MATCH_TIERS in app.jsx), on a scale that runs 0 to 4
const SCALE_MAX = 4;
const BANDS = [[0, 1, 'Very close'], [1, 2, 'Close'], [2, 3.5, 'Similar'], [3.5, SCALE_MAX, 'Same family']];

// The drugstore brands people search for with a shade ("mac alone time dupe revlon"), in the order the
// questions name them. Each page names the first few that have matches beyond its two lists.
const DRUGSTORE = ['revlon', 'maybelline', 'l oreal', 'nyx professional makeup', 'covergirl', 'e.l.f. cosmetics', 'milani', 'wet n wild'];
const DRUGSTORE_NAMED = 5;
const listOf = (names, word) => names.length > 1 ? `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}` : names[0];

const finderUrl = (p, filters = []) => `/dupe-finder/?brand=${encodeURIComponent(p.brand)}&amp;dupe=${encodeURIComponent(p.shade)}`
  + filters.map(([k, v]) => `&amp;${k}=${encodeURIComponent(v)}`).join('');
// Every match for the shade (the hero button and the questions' links): the dupe finder, or the color chart at the shade's chartHex
const allUrl = (s, src, filters = []) => !s.chartHex ? finderUrl(src, filters)
  : `/lipstick-color-chart/?color=${s.chartHex.slice(1).toLowerCase()}` + filters.map(([k, v]) => `&amp;${k}=${encodeURIComponent(v)}`).join('');
const fullName = p => `${brandName(p.brand)} ${titleCase(p.shade)} ${titleCase(p.product)}`.trim();
// The color chart at a color, and in its close-up (view=nearby, as the shade pages' "Nearby shades")
const chartUrl = hex => `/lipstick-color-chart/?color=${hex.slice(1).toLowerCase()}`;
// The box under the lists, as on the shade pages: the shade in five depths (the wheel's tone strip,
// generateToneSteps in app.jsx), and the lipsticks around it, across (along the hue) and up (lighter)
const toneRamp = ([L0, a0, b0]) => {
  const C0 = Math.hypot(a0, b0), h0 = Math.atan2(b0, a0);
  return [-2, -1, 0, 1, 2].map(d => {
    const L = Math.max(14, Math.min(90, L0 - d * 13)), C = C0 * (1 - 0.12 * Math.abs(d));
    return labToHex([L, Math.cos(h0) * C, Math.sin(h0) * C]);
  });
};
const nearbyDots = ([L0, a0, b0], ranked) => {
  const h0 = Math.atan2(b0, a0);
  return ranked.filter(p => p.d < 9).slice(0, 60)
    .map(p => [(p.lab[1] - a0) * -Math.sin(h0) + (p.lab[2] - b0) * Math.cos(h0), p.lab[0] - L0, p.hex]);
};

const utils = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, 'lipstick-utils.js'), 'utf8') + '\n;({ deltaE, hexToLab })', {});

// Page colors (pageColors, the tint and the accent on "dupes") are worked out in page-utils.js

// ── Catalogue ─────────────────────────────────────────────────────────────────
async function fetchCatalogue() {
  const src = fs.readFileSync(path.join(__dirname, 'supabase-data.js'), 'utf8');
  const url = src.match(/_SUPABASE_URL = '([^']+)'/)[1], key = src.match(/_SUPABASE_KEY = '([^']+)'/)[1];
  const table = src.match(/_client\.from\('([^']+)'\)/)[1];
  const rows = [];
  for (let i = 0; ; i++) {
    const res = await fetch(`${url}/rest/v1/${table}?select=brand,product,shade,finish,type,lab_l,lab_a,lab_b,hex,price_tier,discontinued,image_url&order=id`,
      { headers: { apikey: key, Range: `${i * 1000}-${i * 1000 + 999}` } });
    if (!res.ok) throw new Error(`catalogue fetch failed: ${res.status}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows.map(r => ({
    brand: r.brand, product: r.product || '', shade: r.shade || '', finish: (r.finish || '').trim(), format: r.type || '',
    lab: [r.lab_l, r.lab_a, r.lab_b], hex: (r.hex || '').toLowerCase(), tier: r.price_tier || '$$',
    discontinued: r.discontinued === '1' || r.discontinued === 1, imageUrl: r.image_url || '',
  }));
}

// Saves a product's photo as a square WebP and returns its address, or null when there is none
// Saves a product's photo as a square WebP in dir and returns its file name, or null when there is
// none. One already saved in either folder is reused (copied over when it is in the other one).
// The picker's candidates go in CANDIDATE_DIR, outside the site, so they aren't committed.
const CANDIDATE_DIR = path.join(__dirname, 'data-build', 'dupe-candidates');
// A photo chosen in the picker replaces the catalogue's (p.photo): an image link, or a file
// uploaded there and kept in PHOTO_DIR. Its saved photos carry a short hash of it in their name.
const PHOTO_DIR = path.join(__dirname, 'dupe-photos');
const hash = s => require('crypto').createHash('sha1').update(s).digest('hex').slice(0, 8);
async function photoBytes(source) {
  if (source.startsWith('dupe-photos/')) return fs.readFileSync(path.join(PHOTO_DIR, path.basename(source)));
  return fetchImage(source);
}
const saving = new Map();
function savePhoto(p, px, dir, quiet) {
  const source = p.photo || p.imageUrl;
  if (!source) return null;
  const name = `${slug(`${p.brand} ${p.product} ${p.shade}`)}${p.photo ? `-${hash(p.photo)}` : ''}-${px}.webp`;
  const file = path.join(dir, name);
  if (!saving.has(file)) saving.set(file, (async () => {
    if (fs.existsSync(file)) return name;
    const other = path.join(dir === IMG_DIR ? CANDIDATE_DIR : IMG_DIR, name);
    if (fs.existsSync(other)) { fs.copyFileSync(other, file); return name; }
    try {
      await writeWebp(await photoBytes(source), file, px);
      return name;
    } catch (err) {
      if (quiet) { saving.delete(file); throw err; }
      console.warn(`no image for ${p.brand} / ${p.shade}: ${err.message}`);
      return null;
    }
  })());
  return saving.get(file);
}
// A photo a page shows: its address on the site. used lists them, so unused ones can be removed.
const used = new Set();
async function image(p, px) {
  const name = await savePhoto(p, px, IMG_DIR);
  if (!name) return null;
  used.add(name);
  return `/dupe-finder/assets/${name}`;
}

// ── Share image ───────────────────────────────────────────────────────────────
// The photo at the top of the page, saved large (its own size, up to 1200px) for the share image and
// as the main image named for Google
const LARGE_IMG = 1200;
async function largePhoto(p) {
  const name = `${slug(`${p.brand} ${p.product} ${p.shade}`)}${p.photo ? `-${hash(p.photo)}` : ''}-large.webp`;
  const file = path.join(IMG_DIR, name);
  if (!fs.existsSync(file)) {
    try {
      await sharp(await photoBytes(p.photo || p.imageUrl)).flatten({ background: '#fff' })
        .resize(LARGE_IMG, LARGE_IMG, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toFile(file);
    } catch (err) {
      console.warn(`no large image for ${p.brand} / ${p.shade}: ${err.message}`);
      return null;
    }
  }
  used.add(name);
  const { width, height } = await sharp(file).metadata();
  return { url: `/dupe-finder/assets/${name}`, width, height };
}
const shareName = s => `${slug(pageUrl(s).replace('/dupe-finder/', ''))}-share.jpg`;
let shareBrowser;
// The photo on the right, the name and what the page offers on the left
async function shareImage(s, photo, colors) {
  const brandLine = s.name.slice(0, s.name.length - s.short.length).trim();
  const bytes = fs.readFileSync(path.join(__dirname, photo));
  const html = `<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@500;600&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:${colors.tint};font-family:'Hanken Grotesk',sans-serif;color:${TEXT_MID}}
img{position:absolute;right:0;top:0;width:630px;height:630px;object-fit:cover;background:#fff}
.t{position:absolute;left:50px;top:0;width:490px;height:630px;display:flex;flex-direction:column;justify-content:center}
.b{font:400 62px/1.08 Gloock,serif;color:#2A1A14;white-space:nowrap}
.n{margin-top:4px;font:400 76px/1.04 Gloock,serif;color:#2A1A14}.n em{display:block;font-style:normal;color:${colors.accent}}
.d{margin-top:24px;font:500 28px/1.3 'Hanken Grotesk',sans-serif;color:#2A1A14;text-wrap:pretty}
.s{margin-top:26px;font:600 44px/1.1 'Hanken Grotesk',sans-serif;letter-spacing:-.01em;color:${colors.accent};white-space:nowrap}
</style></head><body><div class="t"><div class="b">${esc(brandLine)}</div><div class="n">${esc(s.short)}<em>dupes</em></div>
<div class="d">We measured the color of 24,000+ lipsticks and found the closest matches</div><div class="s">Lipstick Color Finder</div></div>
<img src="data:image/webp;base64,${bytes.toString('base64')}"></body></html>`;
  shareBrowser ||= await require('playwright').chromium.launch();
  const tab = await shareBrowser.newPage({ viewport: { width: 1200, height: 630 } });
  await tab.setContent(html, { waitUntil: 'networkidle' });
  await tab.evaluate(async () => {
    await document.fonts.ready;
    // Long names shrink until they fit
    const shrink = (el, px, maxH) => { for (; px > 36 && (el.scrollWidth > el.clientWidth || el.offsetHeight > maxH); px -= 2) el.style.fontSize = `${px}px`; };
    shrink(document.querySelector('.b'), 62, 80);
    shrink(document.querySelector('.n'), 76, 250);
    shrink(document.querySelector('.s'), 44, 60);
  });
  await tab.screenshot({ path: path.join(IMG_DIR, shareName(s)), type: 'jpeg', quality: 88 });
  await tab.close();
  return `/dupe-finder/assets/${shareName(s)}`;
}

// ── Shared by the shade pages and the brand pages ─────────────────────────────
const pageHead = ({ title, description, url, shareImg, shareAlt, jsonLd }) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon-96x96.png" type="image/png" sizes="96x96" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Lipstick Color Finder">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${shareImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(shareAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}${shareImg}">
<script type="application/ld+json">${jsonLd}</script>
<script src="/consent.js"></script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">`;
const baseCss = colors => `*,*::before,*::after{box-sizing:border-box}
body{margin:0;background:#FAF6F1;color:#2A1A14;font-family:'Hanken Grotesk',system-ui,sans-serif;--tint:${colors.tint};--tint-border:${colors.border};--accent:${colors.accent}}
a{color:#2A1A14;text-decoration:none}a:hover{color:#96455C}
:focus-visible{outline:2px solid #2A1A14;outline-offset:3px;border-radius:4px}
h1,h2,h3{margin:0;font-family:'Gloock',serif;font-weight:400}
p{margin:0}
.u{text-decoration:underline;text-decoration-color:#C87890;text-underline-offset:3px}
.in{max-width:1200px;margin:0 auto;padding-left:56px;padding-right:56px}
.eyebrow{font-size:12px;letter-spacing:.18em;text-transform:uppercase;font-weight:500}
[data-lip]{-webkit-mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%2070%22%3E%3Cpath%20d%3D%22M1%2034C8%2020%2020%203%2034%203C42%203%2046%209%2050%2012C54%209%2058%203%2066%203C80%203%2092%2020%2099%2034C82%2033%2066%2030%2050%2032C34%2030%2018%2033%201%2034Z%20M2%2037C18%2038%2034%2037%2050%2038C66%2037%2082%2038%2098%2037C90%2056%2072%2068%2050%2068C28%2068%2010%2056%202%2037Z%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20100%2070%22%3E%3Cpath%20d%3D%22M1%2034C8%2020%2020%203%2034%203C42%203%2046%209%2050%2012C54%209%2058%203%2066%203C80%203%2092%2020%2099%2034C82%2033%2066%2030%2050%2032C34%2030%2018%2033%201%2034Z%20M2%2037C18%2038%2034%2037%2050%2038C66%2037%2082%2038%2098%2037C90%2056%2072%2068%2050%2068C28%2068%2010%2056%202%2037Z%22%2F%3E%3C%2Fsvg%3E") center/contain no-repeat}

.tinted{background:var(--tint)}
.site-head{display:flex;align-items:center;flex-wrap:wrap;gap:12px 28px;padding-top:20px;padding-bottom:20px}
.tinted:first-child{border-bottom:1px solid var(--tint-border)}
.logo{font-size:13px;font-weight:500;letter-spacing:.16em;text-transform:uppercase}
.site-nav{margin-left:auto;display:flex;gap:28px;font-size:12px;letter-spacing:.06em;text-transform:uppercase}
.site-nav a{color:#5C3D30}.site-nav a:hover{color:#96455C}
.site-nav a[aria-current]{color:#2A1A14;border-bottom:1.5px solid #2A1A14;padding-bottom:2px}`;
const MORE_CSS = `.more{display:flex;flex-direction:column;gap:18px;padding-top:64px;padding-bottom:56px}
.more-head{display:flex;align-items:center;gap:16px}
.more-head .eyebrow{color:#8C6858;font-weight:400;white-space:nowrap}
.more-head hr{flex:1;height:1px;border:0;margin:0;background:#E0D0C4}
.more-head a{font-size:13px;white-space:nowrap}
.shades{display:flex;flex-wrap:wrap;gap:10px}
.shades a{display:flex;align-items:center;gap:10px;padding:6px 16px 6px 6px;border-radius:30px;border:1.5px solid #E0D0C4;background:#fff;font-size:14px;transition:border-color .15s}
.shades a:hover{color:#2A1A14;border-color:#C87890}
.shades i{width:26px;height:26px;border-radius:50%}
.site-foot{border-top:1px solid #E0D0C4}
.site-foot .in{display:flex;flex-wrap:wrap;gap:8px 20px;padding-top:20px;padding-bottom:20px;font-size:13px;color:#5C3D30}
.site-foot a{color:#5C3D30}.site-foot a:first-child{margin-right:auto}`;
const SITE_HEAD = `<div class="tinted">
  <header class="in site-head">
    <a class="logo" href="/">Lipstick Color Finder</a>
    <nav class="site-nav" aria-label="Main"><a href="/dupe-finder/" aria-current="true">Dupe finder</a><a href="/guides/">Guides</a><a href="/about/">How it works</a></nav>
  </header>
</div>`;
const SITE_FOOT = `<footer class="site-foot">
  <div class="in"><a href="/">Lipstick Color Finder</a><a href="/privacy/">Privacy</a><a href="https://www.pinterest.com/lipstickbycolor/" target="_blank" rel="noopener noreferrer">Pinterest</a><a href="https://www.instagram.com/lipstick.color.finder/" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://forms.gle/EeCaetrPGkz3TTxU8" target="_blank" rel="noopener noreferrer">Feedback &amp; requests</a><a href="/privacy/#contact" onclick="this.href='mailto:hello'+'@'+'lipstickcolorfinder.com'">Contact</a></div>
</footer>`;
// The links to the other dupe pages at the end of a page (keep says which)
const otherShades = keep => `    <nav class="more" aria-label="Dupes for other cult shades">
      <div class="more-head"><span class="eyebrow">Dupes for other cult shades</span><hr><a class="u" href="/dupe-finder/">Search any lipstick →</a><a class="u" href="/photo-match/">Match from a photo →</a></div>
      <div class="shades">${SHADES.filter(keep).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map(o => `
        <a href="${pageUrl(o)}"><i aria-hidden="true" style="background:${o.hex}"></i>${nt(esc(o.name))}</a>`).join('')}
      </div>
    </nav>`;

// ── Page ──────────────────────────────────────────────────────────────────────
// A card links to the finder, but the page's script opens it in place as a detail view (like a
// result card in the app); matchData is what that view shows, keyed by matchKey
const matchKey = p => slug(`${p.brand} ${p.shade}`);
const tierName = d => BANDS.find(([, hi], i) => d <= hi || i === BANDS.length - 1)[2];
const dedupe = list => list.filter((p, i) => list.findIndex(q => matchKey(q) === matchKey(p)) === i);
function matchData(matches) {
  const out = {};
  for (const p of matches) out[matchKey(p)] = {
    brand: brandName(p.brand), shade: titleCase(p.shade), product: titleCase(p.product),
    img: p.big || p.img || '', alt: fullName(p), hex: p.hex, ink: inkOn(p.hex), tier: tierName(p.d),
    facts: [['Finish', p.finish || 'Unlisted'], ['Type', p.format], ['Price', p.tier]].filter(f => f[1]),
    dupes: finderUrl(p).replace(/&amp;/g, '&'),
    // as My Favorites in the app saves it
    save: { brand: p.brand, product: p.product, shade: p.shade, finish: p.finish, hex: p.hex },
  };
  return detailJson(out);
}
const card = (s, src) => (p, i) => `
          <li><a class="card" href="${finderUrl(p)}" data-match="${matchKey(p)}">
            <span class="card-img">${p.img ? `<img src="${p.img}" alt="${esc(fullName(p))}" width="112" height="112" loading="lazy" decoding="async">` : ''}<span class="rank">${String(i + 1).padStart(2, '0')}</span></span>
            <span class="pair" role="img" aria-label="${esc(s.short)} color beside ${esc(titleCase(p.shade))} color"><span style="background:${src.hex}"></span><span style="background:${p.hex}"></span></span>
            <span class="card-body">
              <span class="card-brand" translate="no">${esc(brandName(p.brand))}</span>
              <span class="card-shade" translate="no">${esc(titleCase(p.shade))}</span>
              <span class="card-meta">${[p.product && nt(esc(titleCase(p.product))), ...[p.finish, FORMATS[p.format] || p.format, p.tier].filter(Boolean).map(esc)].filter(Boolean).join(' · ')}</span>
              <span class="card-de">${tierName(p.d)}</span>
            </span>
          </a></li>`;

// One dot per match on the ΔE scale; a dot too close to the one before it moves up a row
function scaleDots(matches) {
  const rows = [];
  const dots = [...matches].sort((a, b) => a.d - b.d).map(p => {
    const d = Math.min(p.d, SCALE_MAX);
    let r = rows.findIndex(last => d - last >= 0.2);
    if (r < 0) { r = rows.length; rows.push(d); } else rows[r] = d;
    return { p, d, r };
  });
  return { dots, rows: rows.length };
}

function page(s, src, srcImg, top, budget, listed, band, colors, shareImg, mainImg, near) {
  const url = `${SITE}${pageUrl(s)}`;
  const title = `${s.name} Dupes & Closest Color Matches`;
  const description = `The lipsticks closest in color to ${s.name}, out of over 24,000, and the closest affordable matches under $15.`;
  const now = new Date(), today = now.toISOString().slice(0, 10);
  const updated = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const productLine = titleCase(src.product).replace(/\s+Lipstick$/, '');


  const first = top[0];
  const cheaper = first && first.tier.length < src.tier.length;
  // Drugstore brands and other finishes with matches past the ones listed here (band is what "See all" shows)
  const shown = new Set([...top, ...budget].map(productKey));
  const more = band.filter(p => !shown.has(productKey(p)));
  const drugstore = DRUGSTORE.filter(b => b !== src.brand && more.some(p => p.brand === b)).slice(0, DRUGSTORE_NAMED);
  const finishes = FINISHES.filter(f => !(allowedFinishes(s, src) || []).includes(f) && more.some(p => p.finish === f)).slice(0, 3);
  // As plain text for the structured data, or with each brand and finish linked to its matches
  const drugstoreAnswer = link => `Yes. This page lists only a few of the closest matches. The ${s.chartHex ? 'Color chart' : 'Dupe Finder'} also has close colors from ${
    listOf(drugstore.map(b => link(brandName(b), 'fbrand', b)), 'and')}${
    finishes.length ? `, and in other finishes like ${listOf(finishes.map(f => link(f.toLowerCase(), 'finish', f)), 'or')}` : ''}.`;
  // [question, answer, answer as HTML when it has links]
  const faq = [
    drugstore.length && [`Are there ${s.short} dupes from ${listOf([...drugstore.slice(0, 2).map(brandName), ...(drugstore.length > 2 ? ['other drugstore brands'] : [])], 'or')}?`,
      drugstoreAnswer(name => name),
      drugstoreAnswer((name, k, v) => `<a class="u" href="${allUrl(s, src, [[k, v]])}">${esc(name)}</a>`)],
    ['Will a dupe look the same on me?', 'Color is only part of it. Finish and formula change how a shade reads on your lips, so a matte and a gloss in the same color can look different. Every match lists its finish and format so you can compare like with like.'],
    cheaper && [`Why is ${first.tier === '$' ? 'an under $15' : 'a cheaper'} ${FORMAT_NOUNS[first.format] || 'lipstick'} the top match?`,
      `Ranking uses measured color only, never price or brand. A ${first.tier} product can be the closest match to a ${src.tier} one.`],
    ['Is anything sponsored?', 'No. Nothing here is sponsored, and discontinued shades are left out.'],
  ].filter(Boolean);

  const seen = new Set();
  const { dots, rows } = scaleDots([...top, ...budget].filter(p => { const k = `${p.brand}|${p.shade}`; return !seen.has(k) && seen.add(k); }));

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url, url, name: title, description, dateModified: today, inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Lipstick Color Finder', url: `${SITE}/` },
        primaryImageOfPage: mainImg && { '@type': 'ImageObject', url: `${SITE}${mainImg.url}`, width: mainImg.width, height: mainImg.height, caption: fullName(src) } },
      { '@type': 'BreadcrumbList',
        itemListElement: [['Lipstick Color Finder', `${SITE}/`], ['Dupe finder', `${SITE}/dupe-finder/`],
          ...(brandPageOf(s) ? [[`${brandPageOf(s).name} lipstick dupes`, `${SITE}${brandUrl(brandPageOf(s))}`]] : []), [`${s.name} dupes`, url]]
          .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
      { '@type': 'ItemList', name: `Closest color matches to ${s.name}`, itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: listed.slice(0, 12).map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: fullName(p), url: `${SITE}${finderUrl(p).replace(/&amp;/g, '&')}` })) },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }).replace(/</g, '\\u003c');

  // The last card in each list: the rest in the Dupe Finder, always on the shade itself
  // (even with a chartHex), in the finishes the page's lists allow. The finder reaches less far than the
  // lists do, so the finishes are left off when it has nothing in them (sheer under $15 for Alone Time).
  const finishFilters = found => found.some(p => finishOk(allowedFinishes(s, src), p)) ? (allowedFinishes(s, src) || []).map(f => ['finish', f]) : [];
  const moreCard = (base, title) => `
          <li><div class="card card-more">
            <span class="more-eyebrow">In the Dupe Finder</span>
            <a class="more-title" href="${finderUrl(src, base)}">${title}</a>
            <p class="more-text">Filter by brand, format (e.g. liquid, pencil), finish (e.g. satin, matte), and more</p>
            <a class="more-all" href="${finderUrl(src, base)}">See all →</a>
          </div></li>`;
  // The box under the lists: each square of the ramp opens the color chart at that depth; the dots are
  // the lipsticks around the shade, spread to fill the box, the shade itself ringed
  const STEP_NAMES = ['Lightest', 'Lighter', 'This color', 'Deeper', 'Deepest'];
  const ramp = `<span class="ramp">${near.ramp.map((h, i) =>
    `<a href="${chartUrl(i === 2 ? src.hex : h)}" style="background:${h}" title="${STEP_NAMES[i]}" aria-label="${esc(s.short)}, ${STEP_NAMES[i].toLowerCase()}, on the color chart"></a>`).join('')}</span>`;
  const sx = 130 / Math.max(2, ...near.dots.map(([x]) => Math.abs(x))), sy = 50 / Math.max(1.5, ...near.dots.map(([, y]) => Math.abs(y)));
  const nearDots = `<svg class="dots" viewBox="0 0 300 120" aria-hidden="true">${near.dots.map(([x, y, h]) =>
    `<circle cx="${(150 + x * sx).toFixed(1)}" cy="${(60 - y * sy).toFixed(1)}" r="6.5" fill="${h}" stroke="#F4ECE6" stroke-width="1.5"/>`).join('')}<circle cx="150" cy="60" r="12" fill="none" stroke="#2A1A14" stroke-width="2.5"/></svg>`;
  const grid = (heading, intro, items, more) => !items.length ? '' : `
    <section class="matches">
      <h2>${heading}</h2>${intro ? `
      <p class="sub">${intro}</p>` : ''}
      <ol class="grid">${items.map(card(s, src)).join('')}${more}
      </ol>
    </section>`;

  return `<!DOCTYPE html>
<!-- Generated by build-dupe-pages.js. Do not edit. -->
<html lang="en">
<head>
${pageHead({ title, description, url, shareImg, shareAlt: fullName(src), jsonLd })}
<style>
${baseCss(colors)}

.hero{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:56px;align-items:center;padding-top:48px;padding-bottom:64px}
.hero-text{display:flex;flex-direction:column;gap:22px}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#5C3D30}
.crumbs a{color:#5C3D30}.crumbs [aria-current]{color:#2A1A14}
h1{font-size:64px;line-height:1;letter-spacing:-.01em;text-wrap:balance}
.lede{font-size:17px;line-height:1.6;color:#5C3D30;max-width:520px;text-wrap:pretty}
.trust{display:flex;flex-wrap:wrap;align-items:center;gap:12px;font-size:12px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#5C3D30}
.trust i{width:4px;height:4px;border-radius:50%;background:var(--accent)}
.original{background:#FAF6F1;border-radius:20px;padding:28px;display:flex;flex-direction:column;gap:20px;box-shadow:0 14px 40px rgba(110,50,40,.14)}
.original-img{position:relative;display:flex;align-items:center;justify-content:center;height:220px;background:#fff;border-radius:14px}
.original-img img{height:190px;width:auto;display:block}
.original-img [data-lip]{position:absolute;right:18px;bottom:16px;width:110px;aspect-ratio:10/7}
.has-swatch{justify-content:space-evenly;gap:8px;padding:0 12px}
.has-swatch img{height:170px;min-width:0}
.has-swatch .swatch{height:auto;width:52%;max-width:220px}
.swatch-box{position:relative;width:52%;max-width:220px}.swatch-box .swatch{display:block;width:100%;max-width:none}
.original-img .swatch-box [data-lip]{right:6%;bottom:5%;width:36%}
.original-text{display:flex;flex-direction:column;gap:6px}
.original-label{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8C6858}
.original-name{font-family:'Gloock',serif;font-size:25px;line-height:1.1}
.original-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-size:13px;color:#5C3D30}
.original-meta span{display:flex;align-items:center;gap:6px}
.chip{width:12px;height:12px;border-radius:3px}

.method{display:grid;grid-template-columns:220px repeat(3,minmax(0,1fr));gap:32px;align-items:start;padding-top:36px;padding-bottom:36px;border-bottom:1px solid #E0D0C4}
.method>div{display:flex;flex-direction:column;gap:6px}
.method .eyebrow{color:#96455C}
.method a{font-size:13px;margin-top:2px}
.num{font-size:14px;font-weight:600;color:#8C6858}
.step{font-size:15px;font-weight:500}
.method p{font-size:14px;line-height:1.55;color:#5C3D30;text-wrap:pretty}

.matches{display:flex;flex-direction:column;gap:20px;padding-top:56px}
.matches+.matches{padding-top:64px}
.matches h2{font-size:36px;line-height:1.05}
.sub{font-size:14px;color:#5C3D30;margin-top:-12px}
.grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px}
/* The last card in a list: the rest in the finder, with filter links */
.card.card-more{position:relative;background:#3A261E;border-color:#3A261E;color:#FAF6F1;padding:16px 14px;gap:12px;cursor:pointer}
.card.card-more:hover{border-color:#3A261E;box-shadow:0 10px 28px rgba(42,26,20,.18)}
/* See all covers the whole card, so a click anywhere on it opens every match; the title sits above it */
.more-all::after{content:'';position:absolute;inset:0;border-radius:inherit}
.more-title{position:relative;z-index:1}
.card-more:hover .more-all{color:#E8B4C0}
.more-eyebrow{font-size:11px;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:#E8B4C0}
.more-title{font-family:'Gloock',serif;font-size:19px;line-height:1.15;color:#FAF6F1}
.more-title:hover,.more-all:hover{color:#E8B4C0}
.more-text{font-size:13px;line-height:1.5;color:#E6D6CC}
.more-all{margin-top:auto;align-self:flex-end;font-size:14px;font-weight:600;color:#FAF6F1}
.card{display:flex;flex-direction:column;height:100%;background:#fff;border:1px solid #E0D0C4;border-radius:14px;overflow:hidden;transition:border-color .15s,box-shadow .15s}
.card:hover{color:#2A1A14;border-color:#C87890;box-shadow:0 10px 28px rgba(42,26,20,.08)}
.card-img{position:relative;height:140px;display:flex;align-items:center;justify-content:center}
.card-img img{height:112px;width:auto;display:block}
.rank{position:absolute;left:12px;top:10px;font-size:13px;font-weight:600;color:#8C6858}
.pair{display:flex;height:44px}.pair span{flex:1}
.card-body{display:flex;flex-direction:column;gap:6px;padding:14px 16px 16px;flex:1}
.card-brand{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#2A1A14}
.card-shade{font-size:16px;line-height:1.3;color:#5C3D30}
.card-meta{font-size:13px;line-height:1.5;color:#5C3D30}
.card-de{margin-top:auto;padding-top:6px;font-size:13px;font-weight:600;color:#B54A6A}

.cta-wrap{padding-top:56px}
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
.tile .go{margin-top:auto;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.ramp{position:relative;z-index:1;display:flex;height:120px;border-radius:12px;overflow:hidden}
.ramp a{flex:1;transition:flex .15s,box-shadow .15s}.ramp a:hover,.ramp a:focus-visible{flex:1.35;box-shadow:inset 0 0 0 3px #FAF6F1;outline:none}
.dots{display:block;width:100%;height:120px;background:#F4ECE6;border-radius:12px}
/* The hero's way into the tools: the Dupe Finder, then the other tools */
.hero-cta{display:flex;flex-direction:column;align-items:flex-start;gap:14px}
.button{background:#2A1A14;color:#FAF6F1;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;padding:15px 26px;border-radius:40px;transition:background .15s}
.button:hover{background:#96455C;color:#FAF6F1}
.tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:14px;color:#5C3D30}
.tools a{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 14px;border-radius:20px;border:1.5px solid #2A1A14;color:#2A1A14;font-size:13px;font-weight:500;transition:background .15s,color .15s}
.tools a:hover{background:#2A1A14;color:#FAF6F1}
.tools i{width:12px;height:12px;border-radius:50%}

.explain{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:56px;padding-top:64px}
.scale-col{display:flex;flex-direction:column;gap:18px}
.explain h2{font-size:30px;line-height:1.05}
.scale-col>p{font-size:14px;line-height:1.6;color:#5C3D30;text-wrap:pretty}
.scale{position:relative}
.bar{display:flex;height:14px;border-radius:8px;overflow:hidden}
.dot{position:absolute;width:16px;height:16px;margin-left:-8px;border-radius:50%;border:2px solid #FAF6F1;box-shadow:0 0 0 1px #8C6858}
.bands{display:flex;margin-top:10px;font-size:12px;line-height:1.4;color:#5C3D30}
.bands b{font-weight:600;color:#2A1A14}
.faq{list-style:none;margin:0;padding:0;border-top:1px solid #2A1A14}
.faq li{display:flex;flex-direction:column;gap:8px;padding:20px 0;border-bottom:1px solid #E0D0C4}
.faq h3{font-weight:400;font-size:21px;line-height:1.15}
.faq p{font-size:14px;line-height:1.6;color:#5C3D30;text-wrap:pretty}

${MORE_CSS}

${DETAIL_CSS}

@media (prefers-reduced-motion:reduce){*{transition:none!important}}
@media (max-width:1100px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:900px){
  .hero{grid-template-columns:minmax(0,1fr);gap:36px;padding-top:32px;padding-bottom:48px}
  h1{font-size:40px}
  .method{grid-template-columns:minmax(0,1fr);gap:22px}
  .near{padding:28px 22px}
  .tiles{grid-template-columns:minmax(0,1fr)}
  .explain{grid-template-columns:minmax(0,1fr);gap:40px}
}
@media (max-width:640px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}
@media (max-width:540px){
  .in{padding-left:20px;padding-right:20px}
  .site-head{gap:10px 20px}
  .site-nav{margin-left:0;gap:20px}
  .original{padding:18px}
  .matches h2,.near h2{font-size:29px}
  .card-img{height:120px}.card-img img{height:96px}
  .card-body{padding:12px 12px 14px}
  .card-shade{font-size:15px}
  .more-head{flex-wrap:wrap}.more-head hr{display:none}
}
</style>
</head>
<body>
${SITE_HEAD}
<main>
  <div class="tinted">
    <div class="in hero">
      <div class="hero-text">
        <nav class="crumbs" aria-label="Breadcrumb"><a class="u" href="/dupe-finder/">Dupe finder</a><span aria-hidden="true">/</span>${brandPageOf(s) ? `<a class="u" href="${brandUrl(brandPageOf(s))}" translate="no">${esc(brandPageOf(s).name)}</a>` : `<span translate="no">${esc(brandName(src.brand))}</span>`}<span aria-hidden="true">/</span><span aria-current="page" translate="no">${esc(s.short)}</span></nav>
        <h1>${nt(esc(s.name))} dupes</h1>
        <p class="lede">The lipsticks that look most like ${nt(esc(s.short))}, out of over 24,000 we've measured. Ranked by color alone, from drugstore to luxury.</p>
        <div class="hero-cta">
          <a class="button" href="${allUrl(s, src)}">${s.chartHex ? 'Open on the Color chart' : 'Open in the Dupe Finder'} →</a>
          <p class="tools"><span>Or try</span><a href="${chartUrl(src.hex)}"><i aria-hidden="true" style="background:${src.hex}"></i>Color chart</a><a href="/photo-match/">Photo match</a></p>
        </div>
        <p class="trust"><span>Not sponsored</span><i aria-hidden="true"></i><span>Measured from product photos</span><i aria-hidden="true"></i><span>Updated ${updated}</span></p>
      </div>
      <div class="original">
        <div class="original-img${s.swatch ? ' has-swatch' : ''}">${srcImg ? `
          <img src="${srcImg}" alt="${esc(fullName(src))}" width="190" height="190" fetchpriority="high">` : ''}${s.swatch ? (img => s.swatchLip ? `
          <div class="swatch-box">${img}<div data-lip aria-hidden="true" style="background:${src.hex}"></div></div>` : `
          ${img}`)(`<img class="swatch" src="${s.swatch}" alt="${esc(`${s.name} swatch`)}" width="${s.swatchSize.width}" height="${s.swatchSize.height}">`) : `
          <div data-lip aria-hidden="true" style="background:${src.hex}"></div>`}
        </div>
        <div class="original-text">
          <span class="original-label">The original</span>
          <span class="original-name" translate="no">${esc([s.short, productLine].filter(Boolean).join(' · '))}</span>
          <div class="original-meta">${[src.finish, FORMATS[src.format] || src.format, src.tier, src.discontinued && 'Discontinued'].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}<span><i class="chip" aria-hidden="true" style="background:${src.hex}"></i>Measured ${nt(src.hex.toUpperCase())}</span></div>
        </div>
      </div>
    </div>
  </div>

  <section class="in method" aria-label="How we find dupes">
    <div><span class="eyebrow">How we find dupes</span><a class="u" href="/color-science/">Read the color science →</a></div>
    <div><span class="num" aria-hidden="true">01</span><span class="step">Measure</span><p>We isolate the lipstick in each product photo and measure its visible color. Lighting and your natural lip color can affect how a shade appears in real life.</p></div>
    <div><span class="num" aria-hidden="true">02</span><span class="step">Compare</span><p>Every shade is scored against ${nt(esc(s.short))} by how different the two colors look to the eye.</p></div>
    <div><span class="num" aria-hidden="true">03</span><span class="step">Rank</span><p>Closest color matches first. Filter by finish, brand, or other preferences to narrow the results.</p></div>
  </section>

  <div class="in">
${grid(`Closest shades to ${nt(esc(s.short))}`, `The 5 closest shades${finishNote(s, src)}, any brand, any price.`, top, moreCard(finishFilters(band), `More ${nt(esc(s.short))} dupes`))}
${grid(`Closest shades to ${nt(esc(s.short))} under $15`, finishNote(s, src).replace(/^ in/, 'In') + (finishNote(s, src) ? '.' : ''), budget, moreCard([['price', '1'], ...finishFilters(band.filter(p => p.tier === '$'))], 'More under $15'))}

    <div class="cta-wrap"><section class="near">
      <div class="near-head"><span class="eyebrow">Not quite the one?</span><h2>Try a shade next to it</h2></div>
      <div class="tiles">
        <div class="tile tile-link">
          ${ramp}
          <h3><a class="stretch" href="${chartUrl(src.hex)}">Lighter or deeper</a></h3>
          <p>${nt(esc(s.short))} in five depths, from lightest to deepest.</p>
          <span class="go">Color chart →</span>
        </div>
        <a class="tile" href="${chartUrl(src.hex)}&amp;view=nearby">
          ${nearDots}
          <h3>Nearby shades</h3>
          <p>Every lipstick close to ${nt(esc(s.short))}, a touch cooler, warmer, lighter or deeper.</p>
          <span class="go">Color chart →</span>
        </a>
      </div>
    </section></div>

    <div class="explain">
      <section class="scale-col">
        <h2>How close is close?</h2>
        <p>Each dot is one match on this page, placed by how close its color is to ${esc(s.short)}.</p>
        <div class="scale" style="padding-top:${rows * 14 + 6}px">
          <div class="bar" aria-hidden="true">${BANDS.map(([lo, hi], i) => `<span style="flex:${hi - lo};background:${['#D9B7AE', '#E6CBC3', '#EFDDD7', '#F5ECE8'][i]}"></span>`).join('')}</div>${dots.map(({ p, d, r }) => `
          <span class="dot" aria-hidden="true" title="${esc(`${brandName(p.brand)} ${titleCase(p.shade)} · ${tierName(p.d)}`)}" style="left:${(d / SCALE_MAX * 100).toFixed(1)}%;top:${(rows - 1 - r) * 14}px;background:${p.hex}"></span>`).join('')}
          <div class="bands">${BANDS.map(([lo, hi, name]) => { const n = dots.filter(({ p }) => tierName(p.d) === name).length;
            return `<span style="flex:${hi - lo}"><b>${name}</b><br>${n ? `${n} ${n === 1 ? 'match' : 'matches'}` : 'None'}</span>`; }).join('')}</div>
        </div>
      </section>
      <section aria-label="Questions">
        <ul class="faq">${faq.map(([q, a, html]) => `
          <li><h3>${esc(q)}</h3><p>${html || esc(a)}</p></li>`).join('')}
        </ul>
      </section>
    </div>

${otherShades(o => o !== s)}
  </div>
</main>
${SITE_FOOT}

${detailDialog({ ref: { name: s.short, hex: src.hex }, data: matchData(dedupe([...top, ...budget])), uiSource: 'dupe_page' })}
</body>
</html>
`;
}

// ── Brand pages ───────────────────────────────────────────────────────────────
// /dupe-finder/<brandSlug>/ (BRAND_PAGES in dupe-shades.js): a card for each of the brand's dupe pages,
// with the photo from the top of that page, then links that open other shades of the brand in the
// Dupe Finder. Built from the pages as written, so it runs after them, and only rewritten (with its
// share image) when its HTML changes.
const brandShareName = b => `${b.brandSlug}-dupes-share.jpg`;
// The photo at the top of a written dupe page, and the large one it names for Google
function pagePhotos(s) {
  const file = path.join(__dirname, pageUrl(s), 'index.html');
  if (!fs.existsSync(file)) return {};
  const html = fs.readFileSync(file, 'utf8');
  const hero = (html.match(/<img src="([^"]+)"[^>]*fetchpriority="high">/) || [])[1];
  const large = (html.match(/"primaryImageOfPage":\{[^}]*"url":"https:\/\/[^/"]+([^"]+)"/) || [])[1];
  return { hero, large: large || hero };
}

// "Devoted to Chili": short words stay lowercase after the first
const shadeTitle = shade => titleCase(shade).replace(/(?<=. )(To|Of|In|And|The|A|On)(?= )/g, w => w.toLowerCase());
function brandPage(b, cards, others, shareImg, count) {
  const url = `${SITE}${brandUrl(b)}`;
  const named = cards.slice(0, 3).map(({ s }) => s.short);
  const title = `${b.name} Lipstick Dupes: ${named.join(', ')} and More`;
  const description = `Dupes for ${b.name} lipsticks like ${listOf(named, 'and')}: the closest color matches out of over 24,000 lipsticks, and the closest under $15.`;
  const colors = pageColors(cards[0].src.hex);
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', '@id': url, url, name: title, description, inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', name: 'Lipstick Color Finder', url: `${SITE}/` } },
      { '@type': 'BreadcrumbList',
        itemListElement: [['Lipstick Color Finder', `${SITE}/`], ['Dupe finder', `${SITE}/dupe-finder/`], [`${b.name} lipstick dupes`, url]]
          .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
      { '@type': 'ItemList', name: `${b.name} lipstick dupes`,
        itemListElement: cards.map(({ s }, i) => ({ '@type': 'ListItem', position: i + 1, name: `${s.name} dupes`, url: `${SITE}${pageUrl(s)}` })) },
    ],
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<!-- Generated by build-dupe-pages.js from BRAND_PAGES in dupe-shades.js. Do not edit. -->
<html lang="en">
<head>
${pageHead({ title, description, url, shareImg, shareAlt: `${b.name} lipstick dupes`, jsonLd })}
<style>
${baseCss(colors)}
.hero{display:flex;flex-direction:column;gap:20px;padding-top:48px;padding-bottom:56px}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#5C3D30}
.crumbs a{color:#5C3D30}.crumbs [aria-current]{color:#2A1A14}
h1{font-size:64px;line-height:1;letter-spacing:-.01em;text-wrap:balance}
.lede{font-size:17px;line-height:1.6;color:#5C3D30;max-width:680px;text-wrap:pretty}
.block{display:flex;flex-direction:column;gap:20px;padding-top:56px}
.block h2{font-size:36px;line-height:1.05}
.sub{font-size:14px;line-height:1.6;color:#5C3D30;margin-top:-8px;max-width:640px}
.bgrid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.bcard{display:flex;flex-direction:column;height:100%;background:#fff;border:1px solid #E0D0C4;border-radius:14px;overflow:hidden;transition:border-color .15s,box-shadow .15s}
.bcard:hover{color:#2A1A14;border-color:#C87890;box-shadow:0 10px 28px rgba(42,26,20,.08)}
.bcard-img{display:flex;align-items:center;justify-content:center;height:180px}
.bcard-img img{height:150px;width:auto;display:block}
.bcard-strip{height:12px}
.bcard-body{display:flex;flex-direction:column;gap:4px;padding:14px 16px 16px;flex:1}
.bcard-name{font-family:'Gloock',serif;font-size:22px;line-height:1.15}
.bcard-meta{font-size:13px;color:#5C3D30}
.bcard-go{margin-top:auto;padding-top:10px;font-size:13px;font-weight:600;color:#96455C}
.bcard:hover .bcard-go{color:#2A1A14}
.hero-cta{display:flex;flex-wrap:wrap;align-items:center;gap:14px 20px;margin-top:4px}
.button{background:#2A1A14;color:#FAF6F1;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;padding:15px 26px;border-radius:40px;transition:background .15s}
.button:hover{background:#96455C;color:#FAF6F1}
.all{align-self:flex-start;margin-top:4px}
${MORE_CSS}

@media (prefers-reduced-motion:reduce){*{transition:none!important}}
@media (max-width:1100px){.bgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:900px){.hero{padding-top:32px;padding-bottom:44px}h1{font-size:40px}}
@media (max-width:640px){.bgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}
@media (max-width:540px){
  .in{padding-left:20px;padding-right:20px}
  .site-head{gap:10px 20px}
  .site-nav{margin-left:0;gap:20px}
  .block h2{font-size:29px}
  .bcard-img{height:140px}.bcard-img img{height:112px}
  .bcard-body{padding:12px 12px 14px}
  .bcard-name{font-size:19px}
  .button{padding:15px 20px;letter-spacing:.05em}
  .more-head{flex-wrap:wrap}.more-head hr{display:none}
}
</style>
</head>
<body>
${SITE_HEAD}
<main>
  <div class="tinted">
    <div class="in hero">
      <nav class="crumbs" aria-label="Breadcrumb"><a class="u" href="/dupe-finder/">Dupe finder</a><span aria-hidden="true">/</span><span aria-current="page" translate="no">${esc(b.name)}</span></nav>
      <h1>${nt(esc(b.name))} lipstick dupes</h1>
      <p class="lede">We collected over 24,000 lip products and estimated the color from images. This way we can find which shades are similar to each other. We have ${count.toLocaleString('en-US')} ${nt(esc(b.name))} products, discontinued ones included, so you can find similar shades from other brands by price, finish, format and undertone.</p>
      <div class="hero-cta">
        <a class="button" href="/dupe-finder/">Open in the Dupe Finder&nbsp;→</a>
      </div>
    </div>
  </div>
  <div class="in">
    <section class="block">
      <h2>Popular ${nt(esc(b.name))} shades</h2>
      <ul class="bgrid">${cards.map(({ s, src, hero }) => `
        <li><a class="bcard" href="${pageUrl(s)}">
          <span class="bcard-img"><img src="${hero}" alt="${esc(fullName(src))}" width="150" height="150" loading="lazy"></span>
          <span class="bcard-strip" aria-hidden="true" style="background:${src.hex}"></span>
          <span class="bcard-body"><span class="bcard-name" translate="no">${esc(s.short)}</span>${src.finish ? `<span class="bcard-meta">${esc(src.finish)}</span>` : ''}<span class="bcard-go">See dupes →</span></span>
        </a></li>`).join('')}
      </ul>
    </section>
${others.length ? `
    <section class="block">
      <h2>Other Popular ${nt(esc(b.name))} shades</h2>
      <p class="sub">The Dupe Finder has the closest matches for any ${nt(esc(b.name))} lipstick, including:</p>
      <div class="shades">${others.map(p => `
        <a href="${finderUrl(p)}"><i aria-hidden="true" style="background:${p.hex}"></i><span translate="no">${esc(shadeTitle(p.shade))}</span></a>`).join('')}
      </div>
      <a class="button all" href="/dupe-finder/">Search any ${nt(esc(b.name))} shade in the Dupe Finder&nbsp;→</a>
    </section>` : ''}

${otherShades(o => brandPageOf(o) !== b)}
  </div>
</main>
${SITE_FOOT}
</body>
</html>
`;
}

// The share image: the brand and "lipstick dupes" on the left, the first four pages' photos on the right
async function brandShare(b, cards, colors) {
  const photos = cards.slice(0, 4).map(c => `data:image/webp;base64,${fs.readFileSync(path.join(__dirname, c.large)).toString('base64')}`);
  const html = `<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Gloock&family=Hanken+Grotesk:wght@500;600&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:${colors.tint};font-family:'Hanken Grotesk',sans-serif;color:${TEXT_MID}}
.g{position:absolute;right:0;top:0;width:630px;height:630px;display:grid;grid-template-columns:1fr 1fr;gap:4px;background:${colors.tint}}
.g img{width:100%;height:100%;object-fit:contain;background:#fff;padding:24px}
.t{position:absolute;left:50px;top:0;width:490px;height:630px;display:flex;flex-direction:column;justify-content:center}
.n{font:400 96px/1.02 Gloock,serif;color:#2A1A14}.n em{display:block;font-style:normal;font-size:76px;color:${colors.accent}}
.d{margin-top:24px;font:500 28px/1.3 'Hanken Grotesk',sans-serif;color:#2A1A14;text-wrap:pretty}
.s{margin-top:26px;font:600 44px/1.1 'Hanken Grotesk',sans-serif;letter-spacing:-.01em;color:${colors.accent};white-space:nowrap}
</style></head><body><div class="t"><div class="n">${esc(b.name)}<em>lipstick dupes</em></div>
<div class="d">We measured the color of 24,000+ lipsticks and found the closest matches</div><div class="s">Lipstick Color Finder</div></div>
<div class="g">${photos.map(src => `<img src="${src}">`).join('')}</div></body></html>`;
  shareBrowser ||= await require('playwright').chromium.launch();
  const tab = await shareBrowser.newPage({ viewport: { width: 1200, height: 630 } });
  await tab.setContent(html, { waitUntil: 'networkidle' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(IMG_DIR, brandShareName(b)), type: 'jpeg', quality: 88 });
  await tab.close();
}

async function writeBrandPages(shades) {
  const written = [];
  for (const b of BRAND_PAGES) {
    const cards = shades.filter(({ s }) => brandPageOf(s) === b).map(({ s, src }) => ({ s, src, ...pagePhotos(s) })).filter(c => c.hero);
    if (!cards.length) { console.warn(`${b.name}: none of its dupe pages are written yet, brand page skipped`); continue; }
    const others = b.others.map(shade => {
      const p = catalogue.find(p => p.brand === b.brand && p.shade === shade && !p.discontinued && p.hex && !SKIP_FORMATS.includes(p.format));
      if (!p) console.warn(`${b.name} brand page: "${shade}" isn't on sale in the catalogue, left out`);
      return p;
    }).filter(Boolean);
    const file = path.join(__dirname, brandUrl(b), 'index.html');
    const shareImg = `/dupe-finder/assets/${brandShareName(b)}`;
    const count = catalogue.filter(p => p.brand === b.brand).length; // what the Dupe Finder can look up
    const html = brandPage(b, cards, others, shareImg, count);
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === html && fs.existsSync(path.join(__dirname, shareImg))) continue;
    await brandShare(b, cards, pageColors(cards[0].src.hex));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    written.push(brandUrl(b));
    console.log(`wrote ${brandUrl(b).slice(1)}index.html (${cards.length} pages, ${others.length} other shades)`);
  }
  if (shareBrowser) { await shareBrowser.close(); shareBrowser = null; }
  if (written.length) updateSitemap(written);
  updateLlms();
}

// ── Picks ─────────────────────────────────────────────────────────────────────
// Which matches each page lists is chosen in the picker (npm run dupes:pick) and kept in
// dupe-picks.json, as 'brand|shade' per page and list. A page with no picks lists its 5 closest.
const PICKS_FILE = path.join(__dirname, 'dupe-picks.json');
const LISTED = 5, CANDIDATES = 10, PICK_PORT = 8081;
const pageKey = s => pageUrl(s).replace('/dupe-finder/', '').replace(/\/$/, '');
const productKey = p => `${p.brand}|${p.shade}`;
function readPicks() {
  try { return JSON.parse(fs.readFileSync(PICKS_FILE, 'utf8')); } catch { return {}; }
}
// The picked matches, closest first. A pick no longer in the catalogue (or no longer a match after
// a new dataset) is replaced by the closest one not picked, so the list keeps its length.
function choose(list, keys, where) {
  if (!keys) return list.slice(0, LISTED);
  const chosen = keys.map(k => list.find(p => productKey(p) === k)).filter(Boolean);
  if (chosen.length < keys.length) {
    console.warn(`${where}: ${keys.length - chosen.length} pick(s) no longer match; filled from the closest. Run npm run dupes:pick to check.`);
    for (const p of list) { if (chosen.length >= keys.length) break; if (!chosen.includes(p)) chosen.push(p); }
  }
  return chosen.sort((a, b) => a.d - b.d);
}

// ── Build ─────────────────────────────────────────────────────────────────────
// Everything about each shade that doesn't depend on the picks
let catalogue; // every product, for the brand pages' links
async function prepare() {
  const products = catalogue = process.argv.includes('--live') ? await fetchCatalogue() : readCatalogue();
  const tidy = p => p.shade && p.shade.length <= 40 && !p.shade.includes('|') && p.hex
    && !SKIP_FORMATS.includes(p.format) && !SKIP.includes(`${p.brand}|${p.product}|${p.shade}`);

  // Find every original first: each page links the others with their measured color
  // A shade with chartHex uses that color instead of the catalogue's
  const found = SHADES.map(s => {
    let src = products.find(p => p.brand === s.brand && p.shade === s.shade && (!s.product || p.product === s.product));
    if (!src) console.warn(`skipped ${s.name}: not in the catalogue as "${s.brand}" / "${s.shade}"`);
    else {
      if (s.chartHex) src = { ...src, hex: s.chartHex.toLowerCase(), lab: utils.hexToLab(s.chartHex) };
      s.hex = src.hex;
    }
    return [s, src];
  }).filter(([, src]) => src);

  return found.map(([s, src]) => {
    // Nearest first; the same shade sold in several product lines counts once
    const seen = new Set([productKey(src)]);
    // The brand's own variants of the shade ("Pillow Talk Medium", kits) aren't dupes of it
    const ranked = products.filter(p => !p.discontinued && tidy(p) && !(p.brand === src.brand && p.shade.includes(src.shade)))
      .map(p => ({ ...p, d: utils.deltaE(src.lab, p.lab) })).sort((a, b) => a.d - b.d)
      .filter(p => { const k = productKey(p); if (seen.has(k)) return false; seen.add(k); return true; });
    // What the page's two lists can show
    const finishes = allowedFinishes(s, src);
    const listed = ranked.filter(p => listedFormats(s).includes(p.format) && finishOk(finishes, p)
      && !(s.skip || []).includes(productKey(p)));
    const budgetAll = listed.filter(p => p.tier === '$');
    // Where the "filter all" links lead, and how far from the shade that page's results reach.
    // The finder measures its margin from the closest of every other lipstick, discontinued ones and
    // the brand's own variants included, so its cut-off can sit lower than this page's closest match.
    // The color chart (for a chartHex) reaches a fixed distance, or a little past the closest lipstick.
    // Both measure from a rounded color, so a match right at the edge is left out here.
    const closest = Math.min(...products.filter(p => s.chartHex || productKey(p) !== productKey(src)).map(p => utils.deltaE(src.lab, p.lab)));
    const cut = s.chartHex ? Math.max(CHART_RADIUS, closest + CHART_SPARSE) : closest + FINDER_MARGIN;
    const band = ranked.filter(p => p.d <= cut - 0.1);
    const near = { ramp: toneRamp(src.lab), dots: nearbyDots(src.lab, ranked) };
    return { s, src, listed, budgetAll, band, near };
  });
}

async function writePages(shades, picks) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  used.clear();
  const written = [];
  for (const { s, src, listed, budgetAll, band, near } of shades) {
    const pick = picks[pageKey(s)] || {};
    const top = choose(listed, pick.top, `${s.name}, closest`), budget = choose(budgetAll, pick.budget, `${s.name}, under $15`);
    // The cards' photos, and larger ones for the detail view (a photo chosen in the picker first)
    await Promise.all([...top, ...budget].map(async p => { p.photo = (picks.photos || {})[productKey(p)]; p.img = await image(p, THUMB); p.big = await image(p, SOURCE_IMG); }));
    // The swatch photo's own size, so the hero keeps its shape while it loads
    if (s.swatch) s.swatchSize = await sharp(path.join(__dirname, s.swatch)).metadata();
    const colors = pageColors(src.hex);
    const srcImg = await image(src, SOURCE_IMG), mainImg = await largePhoto(src);
    const shareImg = await shareImage(s, mainImg ? mainImg.url : srcImg, colors);
    const html = page(s, src, srcImg, top, budget, listed, band, colors, shareImg, mainImg, near);
    const dir = path.join(__dirname, pageUrl(s));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    written.push(s);
    console.log(`wrote ${pageUrl(s).slice(1)}index.html (${src.finish || 'no finish'}, closest ΔE ${top[0] ? top[0].d.toFixed(1) : '–'}, ${budget.length} under $15)`);
  }

  if (shareBrowser) await shareBrowser.close();
  shareBrowser = null;

  // Drop thumbnails and share images no page shows any more. When only some pages were rewritten,
  // the others' photos are found in their HTML.
  if (written.length < SHADES.length) {
    for (const s of SHADES) {
      if (written.includes(s)) continue;
      const file = path.join(__dirname, pageUrl(s), 'index.html');
      if (!fs.existsSync(file)) continue;
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/\/dupe-finder\/assets\/([^"'\s)?#]+\.webp)/g)) used.add(m[1]);
    }
  }
  const shares = new Set([...SHADES.map(shareName), ...BRAND_PAGES.map(brandShareName)]);
  SHADES.forEach(s => s.swatch && used.add(path.basename(s.swatch)));
  for (const f of fs.readdirSync(IMG_DIR)) {
    if ((f.endsWith('.webp') && !used.has(f)) || (/-share\.(png|jpg)$/.test(f) && !shares.has(f))) fs.unlinkSync(path.join(IMG_DIR, f));
  }

  // List the pages in the sitemap, with today as the date they last changed
  updateSitemap(written.map(pageUrl));
  updateLlms();
}

// Adds any dupe page or brand page missing from llms.txt to the end of its "Lipstick dupe pages" list,
// as "- [<name> dupes](<address>)". Lines already there are left as they are.
function updateLlms() {
  const file = path.join(__dirname, 'llms.txt');
  const text = fs.readFileSync(file, 'utf8');
  const section = text.match(/## Lipstick dupe pages\n[\s\S]*?(?=\n## |$)/);
  if (!section) { console.warn('llms.txt: no "## Lipstick dupe pages" section, dupe pages not listed'); return; }
  const lines = [...SHADES.map(s => [pageUrl(s), `${s.name} dupes`]), ...BRAND_PAGES.map(b => [brandUrl(b), `${b.name} lipstick dupes`])];
  const missing = lines.filter(([u]) => fs.existsSync(path.join(__dirname, u, 'index.html')) && !text.includes(`(${SITE}${u})`))
    .map(([u, name]) => `- [${name}](${SITE}${u})`);
  if (!missing.length) return;
  const body = section[0].replace(/\n+$/, ''), trail = section[0].slice(body.length);
  fs.writeFileSync(file, text.replace(section[0], `${body}\n${missing.join('\n')}${trail}`));
  console.log(`llms.txt: added ${missing.join(', ')}`);
}

// ── Picker ────────────────────────────────────────────────────────────────────
// npm run dupes:pick serves a page at localhost:8081 with each shade's 10 closest candidates for
// both lists. Pick up to 5 in each and save: the picks go in dupe-picks.json and the pages whose picks changed are rebuilt.
function pickerPage(cands, picks) {
  const photos = picks.photos || {};
  const cardHtml = (src, list, keys) => (p, i) => `
        <div class="cw" data-key="${esc(productKey(p))}" data-orig="${p.origThumb || ''}">
        <button type="button" class="c" data-list="${list}" data-key="${esc(productKey(p))}" aria-pressed="${keys.includes(productKey(p))}">
          <span class="ci">${p.thumb ? `<img src="/img/${p.thumb}" alt="" width="96" height="96">` : '<span class="none">No photo</span>'}<span class="r">${String(i + 1).padStart(2, '0')}</span><span class="tick" aria-hidden="true">✓</span></span>
          <span class="pr"><span style="background:${src.hex}"></span><span style="background:${p.hex}"></span></span>
          <span class="cb"><span class="b">${esc(brandName(p.brand))}</span><span class="s">${esc(titleCase(p.shade))}</span>
          <span class="m">${esc([titleCase(p.product), p.finish, FORMATS[p.format] || p.format, p.tier].filter(Boolean).join(' · '))}</span>
          <span class="d">ΔE ${p.d.toFixed(1)}</span></span>
        </button>
        <div class="ph">
          <button type="button" class="phl" data-act="open">Change photo</button>${photos[productKey(p)] ? '<button type="button" class="phl" data-act="reset">Reset photo</button>' : ''}
          <div class="pp" hidden>
            <input type="url" placeholder="Paste an image link" aria-label="Image link">
            <div class="pa"><button type="button" class="pb" data-act="use">Use link</button><label class="pb">Choose file<input type="file" accept="image/*" hidden></label><button type="button" class="phl" data-act="close">Cancel</button></div>
            <p class="pe" role="status"></p>
          </div>
        </div>
        </div>`;
  const block = (src, list, title, items, keys) => `
      <div class="list" data-list="${list}">
        <h3>${title} <span class="count"></span></h3>
        ${items.length ? `<div class="grid">${items.map(cardHtml(src, list, keys)).join('')}</div>` : '<p class="empty">No candidates.</p>'}
      </div>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dupe picks</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;background:#FAF6F1;color:#2A1A14;font-family:'DM Sans',system-ui,sans-serif;padding-bottom:90px}
.in{max-width:1240px;margin:0 auto;padding:0 32px}
header{padding:32px 0 8px}h1{margin:0;font-family:'Cormorant Garamond',serif;font-weight:400;font-size:44px}
header p{margin:8px 0 0;font-size:15px;line-height:1.6;color:#5C3D30;max-width:760px}
.jump{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.jump a{font-size:13px;color:#2A1A14;padding:6px 12px;border:1px solid #E0D0C4;border-radius:30px;background:#fff;text-decoration:none}
section{padding-top:40px;border-bottom:1px solid #E0D0C4;padding-bottom:32px}
h2{display:flex;align-items:center;gap:12px;margin:0;font-family:'Cormorant Garamond',serif;font-weight:400;font-size:32px}
h2 i{width:28px;height:28px;border-radius:50%}h2 a{margin-left:auto;font:500 13px 'DM Sans',sans-serif;color:#96455C}
h3{margin:24px 0 10px;font-size:15px;font-weight:600}.count{font-weight:400;color:#5C3D30;margin-left:6px}.count.full{color:#2A1A14;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.c{display:flex;flex-direction:column;padding:0;text-align:left;background:#fff;border:2px solid #E0D0C4;border-radius:12px;overflow:hidden;cursor:pointer;font:inherit;color:inherit}
.c:hover{border-color:#C87890}.c[aria-pressed=true]{border-color:#2A1A14;box-shadow:0 0 0 2px #2A1A14}
.c:disabled{cursor:not-allowed;opacity:.45}
.ci{position:relative;height:104px;display:flex;align-items:center;justify-content:center}.ci img{height:96px;width:auto}
.none{font-size:12px;color:#8C6858}
.r{position:absolute;left:8px;top:6px;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:18px;color:#8C6858}
.tick{position:absolute;right:8px;top:8px;width:24px;height:24px;border-radius:50%;background:#2A1A14;color:#fff;font-size:14px;display:none;align-items:center;justify-content:center}
.c[aria-pressed=true] .tick{display:flex}
.pr{display:flex;height:22px}.pr span{flex:1}
.cb{display:flex;flex-direction:column;gap:3px;padding:8px 10px 10px}
.b{font-size:12px;color:#5C3D30}.s{font-family:'Cormorant Garamond',serif;font-size:19px;line-height:1.1}.m{font-size:12px;line-height:1.4;color:#5C3D30}.d{font-size:12px;font-weight:600;margin-top:2px}
.empty{font-size:14px;color:#5C3D30}
.cw{display:flex;flex-direction:column;min-width:0}.cw .c{flex:1}
.ph{padding:6px 2px 0;display:flex;flex-wrap:wrap;gap:4px 12px}
.phl{padding:0;border:0;background:none;font:500 12px 'DM Sans',sans-serif;color:#96455C;text-decoration:underline;cursor:pointer}
.pp{flex-basis:100%;display:flex;flex-direction:column;gap:6px;margin-top:4px}.pp[hidden]{display:none}
.pp input[type=url]{width:100%;font:13px 'DM Sans',sans-serif;padding:6px 8px;border:1px solid #E0D0C4;border-radius:6px}
.pa{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
.pb{font:500 12px 'DM Sans',sans-serif;padding:5px 10px;border:1px solid #2A1A14;border-radius:30px;background:#fff;color:#2A1A14;cursor:pointer}
.pe{margin:0;font-size:12px;line-height:1.4;color:#5C3D30}.pe:empty{display:none}
.bar{position:fixed;left:0;right:0;bottom:0;background:#2A1A14;color:#FAF6F1}
.bar .in{display:flex;align-items:center;gap:16px;padding-top:14px;padding-bottom:14px}
#status{font-size:14px;margin-right:auto}
#save{background:#FAF6F1;color:#2A1A14;border:0;border-radius:30px;padding:13px 24px;font:600 13px 'DM Sans',sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}
#save:disabled{opacity:.6;cursor:wait}
@media (max-width:900px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.in{padding:0 16px}}
</style></head><body>
<div class="in">
  <header>
    <h1>Dupe picks</h1>
    <p>Each shade's 10 closest matches, for each list on its page. Pick up to ${LISTED} in each list (use "Change photo" to swap a photo for a pasted image link or a file), then save: the picks go in dupe-picks.json and the pages whose picks changed are rebuilt. Look at them on <a href="http://localhost:8080/dupe-finder/" target="_blank">localhost:8080</a>. Lists without picks show the ${LISTED} closest.</p>
    <nav class="jump">${cands.map(({ s }) => `<a href="#${pageKey(s).replace('/', '-')}">${esc(s.name)}</a>`).join('')}</nav>
  </header>
${cands.map(({ s, src, top, budget }) => {
    const pick = picks[pageKey(s)] || {};
    const keys = (list, saved) => saved || list.slice(0, LISTED).map(productKey);
    return `  <section id="${pageKey(s).replace('/', '-')}" data-page="${pageKey(s)}">
    <h2><i style="background:${src.hex}"></i>${esc(s.name)}<a href="http://localhost:8080${pageUrl(s)}" target="_blank">Open page →</a></h2>${block(src, 'top', 'Closest color matches', top, keys(top, pick.top))}${block(src, 'budget', 'Under $15', budget, keys(budget, pick.budget))}
  </section>`;
  }).join('\n')}
</div>
<div class="bar"><div class="in"><span id="status">Pick up to ${LISTED} in each list.</span><button type="button" id="save">Save picks and rebuild</button></div></div>
<script>
const MAX = ${LISTED};
const photos = ${JSON.stringify(photos).replace(/</g, '\\u003c')};
// Shows a product's photo on every card of it (it can be on several pages and in both lists)
function showPhoto(key, thumb) {
  document.querySelectorAll('.cw').forEach(w => {
    if (w.dataset.key !== key) return;
    const ci = w.querySelector('.ci'), old = ci.querySelector('img, .none');
    const el = thumb ? Object.assign(document.createElement('img'), { src: '/img/' + thumb, alt: '', width: 96, height: 96 }) : Object.assign(document.createElement('span'), { className: 'none', textContent: 'No photo' });
    old.replaceWith(el);
    let reset = w.querySelector('[data-act=reset]');
    if (photos[key] && !reset) { reset = Object.assign(document.createElement('button'), { type: 'button', className: 'phl', textContent: 'Reset photo' }); reset.dataset.act = 'reset'; w.querySelector('[data-act=open]').after(reset); }
    if (!photos[key] && reset) reset.remove();
  });
}
async function sendPhoto(w, body) {
  const msg = w.querySelector('.pe');
  msg.textContent = 'Loading the photo…';
  try {
    const res = await fetch('/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: w.dataset.key, ...body }) });
    const out = await res.json();
    if (!res.ok) { msg.textContent = 'Not used: ' + out.error; return; }
    photos[w.dataset.key] = out.source;
    showPhoto(w.dataset.key, out.thumb);
    msg.textContent = '';
    w.querySelector('.pp').hidden = true;
    document.getElementById('status').textContent = 'Not saved yet.';
  } catch (e) { msg.textContent = 'Not used: ' + e.message; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('.ph [data-act]'); if (!b) return;
  const w = b.closest('.cw'), pp = w.querySelector('.pp');
  if (b.dataset.act === 'open') { pp.hidden = !pp.hidden; if (!pp.hidden) pp.querySelector('input[type=url]').focus(); }
  if (b.dataset.act === 'close') { pp.hidden = true; pp.querySelector('.pe').textContent = ''; }
  if (b.dataset.act === 'use') sendPhoto(w, { url: pp.querySelector('input[type=url]').value });
  if (b.dataset.act === 'reset') { delete photos[w.dataset.key]; showPhoto(w.dataset.key, w.dataset.orig); document.getElementById('status').textContent = 'Not saved yet.'; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('.pp input[type=url]')) sendPhoto(e.target.closest('.cw'), { url: e.target.value });
});
document.addEventListener('change', e => {
  if (!e.target.matches('.pp input[type=file]') || !e.target.files[0]) return;
  const w = e.target.closest('.cw'), r = new FileReader();
  r.onload = () => sendPhoto(w, { file: r.result });
  r.readAsDataURL(e.target.files[0]);
  e.target.value = '';
});
function update(list) {
  const on = list.querySelectorAll('.c[aria-pressed=true]').length, total = list.querySelectorAll('.c').length;
  const count = list.querySelector('.count');
  if (count) { count.textContent = on + ' of ' + Math.min(MAX, total) + ' picked'; count.classList.toggle('full', on === Math.min(MAX, total)); }
  list.querySelectorAll('.c').forEach(c => { c.disabled = on >= MAX && c.getAttribute('aria-pressed') !== 'true'; });
}
document.querySelectorAll('.list').forEach(list => {
  update(list);
  list.addEventListener('click', e => {
    const c = e.target.closest('.c'); if (!c || c.disabled) return;
    c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true');
    update(list);
    document.getElementById('status').textContent = 'Not saved yet.';
  });
});
document.getElementById('save').addEventListener('click', async () => {
  const picks = {};
  document.querySelectorAll('section[data-page]').forEach(sec => {
    const keys = list => [...sec.querySelectorAll('.list[data-list=' + list + '] .c[aria-pressed=true]')].map(c => c.dataset.key);
    picks[sec.dataset.page] = { top: keys('top'), budget: keys('budget') };
  });
  const btn = document.getElementById('save'), status = document.getElementById('status');
  btn.disabled = true; status.textContent = 'Saving and rebuilding the pages…';
  try {
    const res = await fetch('/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ picks, photos }) });
    const out = await res.json();
    status.textContent = res.ok ? 'Saved. ' + out.pages + (out.pages === 1 ? ' page' : ' pages') + ' rebuilt.' : 'Not saved: ' + out.error;
  } catch (e) { status.textContent = 'Not saved: ' + e.message; }
  btn.disabled = false;
});
</script>
</body></html>`;
}

async function pickServer(shades) {
  fs.mkdirSync(CANDIDATE_DIR, { recursive: true });
  const cands = shades.map(sh => ({ ...sh, top: sh.listed.slice(0, CANDIDATES), budget: sh.budgetAll.slice(0, CANDIDATES) }));
  const photos = readPicks().photos || {};
  console.log('saving candidate photos…');
  // Each card keeps the catalogue's photo too (origThumb), for "Reset photo"
  await Promise.all(cands.flatMap(c => [...c.top, ...c.budget]).map(async p => {
    p.origThumb = await savePhoto(p, THUMB, CANDIDATE_DIR);
    p.thumb = photos[productKey(p)] ? await savePhoto({ ...p, photo: photos[productKey(p)] }, THUMB, CANDIDATE_DIR) : p.origThumb;
  }));
  const products = new Map(cands.flatMap(c => [...c.top, ...c.budget]).map(p => [productKey(p), p]));
  const http = require('http');
  let busy = false;
  const readBody = async (req, max) => {
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > max) throw new Error('too large'); }
    return JSON.parse(body);
  };
  http.createServer(async (req, res) => {
    const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(pickerPage(cands, readPicks()));
    }
    if (req.method === 'GET' && req.url.startsWith('/img/')) {
      const name = path.basename(decodeURIComponent(req.url.slice(5)));
      const file = [CANDIDATE_DIR, IMG_DIR].map(d => path.join(d, name)).find(f => fs.existsSync(f));
      if (!file) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/webp' });
      return fs.createReadStream(file).pipe(res);
    }
    // A new photo for a product: { key, url } or { key, file: data URL }. Returns the source to
    // save with the picks, and its thumbnail.
    if (req.method === 'POST' && req.url === '/photo') {
      try {
        const { key, url, file } = await readBody(req, 40e6);
        const p = products.get(key);
        if (!p) return json(400, { error: 'unknown lipstick' });
        let source;
        if (typeof file === 'string' && file.startsWith('data:image/')) {
          const bytes = Buffer.from(file.slice(file.indexOf(',') + 1), 'base64');
          const name = `${slug(`${p.brand} ${p.product} ${p.shade}`)}-${hash(file)}.webp`;
          fs.mkdirSync(PHOTO_DIR, { recursive: true });
          await sharp(bytes).rotate().resize(600, 600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(path.join(PHOTO_DIR, name));
          source = `dupe-photos/${name}`;
        } else if (typeof url === 'string' && /^https?:\/\//.test(url.trim())) source = url.trim();
        else return json(400, { error: 'paste an image link starting with http' });
        const thumb = await savePhoto({ ...p, photo: source }, THUMB, CANDIDATE_DIR, true);
        return json(200, { source, thumb });
      } catch (err) {
        return json(400, { error: `couldn't use that image (${err.message})` });
      }
    }
    if (req.method === 'POST' && req.url === '/save') {
      if (busy) return json(409, { error: 'still saving the last picks' });
      busy = true;
      try {
        const sent = await readBody(req, 1e6), picks = {};
        for (const { s } of cands) {
          const p = (sent.picks || {})[pageKey(s)];
          if (!p) continue;
          const keys = v => (Array.isArray(v) ? v : []).filter(k => typeof k === 'string').slice(0, LISTED);
          picks[pageKey(s)] = { top: keys(p.top), budget: keys(p.budget) };
        }
        const old = readPicks(), oldPhotos = old.photos || {}, newPhotos = {};
        for (const [k, v] of Object.entries(sent.photos || {})) if (typeof v === 'string' && v) newPhotos[k] = v;
        if (Object.keys(newPhotos).length) picks.photos = newPhotos;
        // Only rebuild the pages whose picks changed, or that list a product whose photo changed
        const photoChanged = new Set([...Object.keys(oldPhotos), ...Object.keys(newPhotos)].filter(k => oldPhotos[k] !== newPhotos[k]));
        const listedKeys = ({ s, listed, budgetAll }) => {
          const pick = picks[pageKey(s)] || {};
          const pickedOr5 = (list, keys) => keys ? keys : list.slice(0, LISTED).map(productKey);
          return [...pickedOr5(listed, pick.top), ...pickedOr5(budgetAll, pick.budget)];
        };
        const changed = shades.filter(sh => JSON.stringify(old[pageKey(sh.s)] || null) !== JSON.stringify(picks[pageKey(sh.s)] || null)
          || listedKeys(sh).some(k => photoChanged.has(k)));
        fs.writeFileSync(PICKS_FILE, JSON.stringify(picks, null, 2) + '\n');
        // Uploaded photos no product uses any more
        if (fs.existsSync(PHOTO_DIR)) {
          const kept = new Set(Object.values(newPhotos).filter(v => v.startsWith('dupe-photos/')).map(v => path.basename(v)));
          for (const f of fs.readdirSync(PHOTO_DIR)) if (!kept.has(f)) fs.unlinkSync(path.join(PHOTO_DIR, f));
        }
        if (changed.length) { await writePages(changed, picks); await writeBrandPages(shades); }
        console.log(changed.length ? `rebuilt ${changed.map(({ s }) => s.name).join(', ')}` : 'nothing changed');
        json(200, { pages: changed.length });
      } catch (err) {
        console.error(err);
        json(500, { error: err.message });
      } finally { busy = false; }
      return;
    }
    res.writeHead(404); res.end();
  }).listen(PICK_PORT, () => console.log(`Pick the matches at http://localhost:${PICK_PORT} (Ctrl+C to stop)`));
}

// The matches a page lists, top list then under $15, as its cards name them (data-match)
const selection = ({ s, listed, budgetAll }, picks) => {
  const pick = picks[pageKey(s)] || {};
  return [...choose(listed, pick.top, `${s.name}, closest`), ...choose(budgetAll, pick.budget, `${s.name}, under $15`)].map(matchKey);
};
const pageSelection = s => {
  const file = path.join(__dirname, pageUrl(s), 'index.html');
  return fs.existsSync(file) ? [...fs.readFileSync(file, 'utf8').matchAll(/ data-match="([^"]+)"/g)].map(m => m[1]) : null;
};

(async () => {
  const shades = await prepare();
  if (process.argv.includes('--pick')) await pickServer(shades);
  else {
    const picks = readPicks();
    // --only mac/ruby-woo,dior/670-rose-blues rebuilds just those pages, --all every page
    const i = process.argv.indexOf('--only'), only = i > 0 && process.argv[i + 1].split(',');
    if (only) { const missing = only.filter(k => !shades.some(({ s }) => pageKey(s) === k)); if (missing.length) throw new Error(`no page ${missing.join(', ')}`); }
    const todo = only ? shades.filter(({ s }) => only.includes(pageKey(s)))
      : process.argv.includes('--all') ? shades
      // Otherwise only pages that are new or would list different matches
      : shades.filter(sh => JSON.stringify(pageSelection(sh.s)) !== JSON.stringify(selection(sh, picks)));
    if (!todo.length) console.log('no page has a new selection (-- --all rewrites every page)');
    else await writePages(todo, picks);
    await writeBrandPages(shades);
  }
})().catch(err => { console.error(err); process.exit(1); });
