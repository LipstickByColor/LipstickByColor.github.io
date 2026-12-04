// Helpers shared by the scripts that write static pages (build-dupe-pages.js, build-shade-pages.js):
// escaping, display names, page tint colors, product photos and the sitemap.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const sharp = require('sharp');

const SITE = 'https://lipstickcolorfinder.com';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// Names and hex codes are kept as written when a browser translates the page
const nt = t => `<span translate="no">${t}</span>`;
// Display names, the same rule the app and guides use (search-utils.js)
const { titleCase, brandName } = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, 'search-utils.js'), 'utf8') + '\n;({ titleCase, brandName })', {});

// The finder's filter values (FINISH_ORDER and FORMAT_ORDER in app.jsx), with the short names shown on pages
const FINISHES = ['Matte', 'Semi-Matte', 'Satin', 'Cream', 'Glossy', 'Sheer', 'Shimmer'];
const FORMATS = { 'Bullet Lipstick':'Bullet', 'Lip Crayon':'Crayon', 'Liquid Lipstick':'Liquid', 'Lip Gloss':'Gloss', 'Lip Stain & Tint':'Stain', 'Lip Oil':'Oil', 'Lip Balm & Care':'Balm' };
// The finder filters crayons with bullets (formatGroup in app.jsx), under one option
const formatGroup = f => f === 'Lip Crayon' ? 'Bullet Lipstick' : f;

// ── Page colors ───────────────────────────────────────────────────────────────
// Each page is tinted with a pale wash of its shade, worked out here (in OKLab) rather than
// with CSS color-mix, so every page's text contrast can be checked before it is written.
const CREAM = '#faf6f1', TEXT_MID = '#5c3d30';
const toLin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const fromLin = c => Math.round(Math.max(0, Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)) * 255);
const rgbOf = hex => [1, 3, 5].map(i => toLin(parseInt(hex.slice(i, i + 2), 16)));
function hexToOklab(hex) {
  const [r, g, b] = rgbOf(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function oklabToHex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
    .map(c => fromLin(c).toString(16).padStart(2, '0')).join('');
}
const luminance = hex => { const [r, g, b] = rgbOf(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (x, y) => { const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };
// share of the shade mixed into cream, with its chroma capped so deep reds still give a soft tint
function wash(hex, share, maxChroma) {
  const c = hexToOklab(CREAM), o = hexToOklab(hex);
  const [L, a, b] = c.map((v, i) => v + (o[i] - v) * share);
  const k = Math.min(1, maxChroma / (Math.hypot(a, b) || 1));
  return oklabToHex([L, a * k, b * k]);
}
function pageColors(hex) {
  const tint = wash(hex, 0.18, 0.03), border = wash(hex, 0.30, 0.05);
  // The accent is a darker version of the shade, darkened further until it reads on the tint
  const [L, a, b] = hexToOklab(hex);
  let accent, dl = 0.12;
  do { accent = oklabToHex([Math.max(0, L - dl), a, b]); dl += 0.02; } while (contrast(accent, tint) < 4.5 && dl < 1);
  if (contrast(accent, tint) < 4.5 || contrast(TEXT_MID, tint) < 4.5) throw new Error(`text on the ${hex} tint (${tint}) is too faint`);
  return { tint, border, accent };
}
// Dark or white text, whichever reads better on a color
const inkOn = hex => contrast(hex, '#2a1a14') >= contrast(hex, '#ffffff') ? '#2A1A14' : '#FFFFFF';

// ── Catalogue ─────────────────────────────────────────────────────────────────
// The catalogue file the live site loads (CATALOGUE_FILE in supabase-data.js), from data-build/
// (written by npm run build:catalogue), so a build doesn't read the Supabase table. Photo links
// aren't in that file; they come from the products CSV saved beside it, matched by id.
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}
function readCatalogue() {
  const file = fs.readFileSync(path.join(__dirname, 'supabase-data.js'), 'utf8').match(/CATALOGUE_FILE = '([^']+)'/)[1];
  const dir = path.join(__dirname, 'data-build');
  const catPath = path.join(dir, file);
  if (!fs.existsSync(catPath)) throw new Error(`${catPath} is missing: run npm run build:catalogue first`);
  const { brands, products, rows } = JSON.parse(fs.readFileSync(catPath, 'utf8'));
  // The newest products CSV
  const csvName = fs.readdirSync(dir).filter(f => /^products-\d+\.csv$/.test(f)).sort().pop();
  const images = new Map();
  if (csvName) {
    const [head, ...lines] = parseCsv(fs.readFileSync(path.join(dir, csvName), 'utf8'));
    const id = head.indexOf('id'), img = head.indexOf('image_url');
    for (const l of lines) if (l[img]) images.set(Number(l[id]), l[img]);
  } else console.warn('no products CSV in data-build/: pages will have no photos');
  return rows.map(([id, b, p, shade, finish, type, l, a, bb, hex, tier, discontinued]) => ({
    id, brand: brands[b], product: products[p] || '', shade: shade || '', finish: (finish || '').trim(), format: type || '',
    lab: [l, a, bb], hex: (hex || '').toLowerCase(), tier: tier || '$$',
    discontinued: discontinued === '1' || discontinued === 1, imageUrl: images.get(id) || '',
  }));
}

// ── Photos ────────────────────────────────────────────────────────────────────
// A product photo from its image link
async function fetchImage(url) {
  const res = await fetch(url.replace(/^\/\//, 'https://'), { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36', Accept: 'image/avif,image/webp,image/*,*/*;q=0.8' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
// Saved as a square WebP on white, px wide
const writeWebp = async (bytes, file, px) => sharp(bytes).flatten({ background: '#fff' })
  .resize(px, px, { fit: 'contain', background: '#fff' }).webp({ quality: 80 }).toFile(file);

// ── Sitemap ───────────────────────────────────────────────────────────────────
// Lists the pages (site paths) in the sitemap, with today as the date they last changed
function updateSitemap(paths) {
  const sitemapPath = path.join(__dirname, 'sitemap.xml');
  let sitemap = fs.readFileSync(sitemapPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  for (const p of paths) {
    const loc = `${SITE}${p}`;
    if (sitemap.includes(`<loc>${loc}</loc>`)) {
      sitemap = sitemap.replace(new RegExp(`(<loc>${loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</loc>\\s*<lastmod>)[^<]*`), `$1${today}`);
      continue;
    }
    sitemap = sitemap.replace('</urlset>', `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>`);
  }
  fs.writeFileSync(sitemapPath, sitemap);
}

module.exports = { SITE, esc, nt, titleCase, brandName, FINISHES, FORMATS, formatGroup, CREAM, TEXT_MID, contrast, pageColors, inkOn, readCatalogue, fetchImage, writeWebp, updateSitemap };
