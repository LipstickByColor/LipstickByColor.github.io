// Writes the tool pages (/color-wheel/, /dupe-finder/, /photo-match/, /lipstick-color-chart/) from
// index.html: the same app, opened in that mode (see MODE_PAGES in app.jsx),
// with its own title, description, intro, and a write-up under the tool.
// Edit the copy here, then `npm run build`. Don't edit the generated pages.
const fs = require('fs');
const path = require('path');
const { SHADES, pageUrl: dupePageUrl } = require('./dupe-shades');
// The dupe pages, as linked from the write-ups: alphabetical, as in the pages' own "other cult shades" row
const DUPE_SHADES = [...SHADES].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
const { shadePageFor, pageUrl: shadePageUrl } = require('./shade-pages');

const SITE = 'https://lipstickcolorfinder.com';
const HOME_TITLE = 'Lipstick Color Finder: 24,000+ Lipsticks, Glosses & Balms';
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// The wheel's colors as small cards (swatch, name, lipstick count, hex), grouped by family
// (WHEEL_FAMILIES in lipstick-utils.js) and ordered light to deep. The counts come from
// wheel-counts.json, which `npm run build:counts` writes from the catalogue file. A color with a shade
// page (shade-pages.js) links to it; the others open the color on the wheel.
const wheel = require('vm').runInNewContext(
  fs.readFileSync(path.join(__dirname, 'lipstick-utils.js'), 'utf8') + '\n;({ LIPSTICK_DATA, WHEEL_FAMILIES, hexToLab })', {});
// The line under a card's name: its shade page's name (or the wheel's tag), left off when it only repeats the name
const cardTag = c => { const page = shadePageFor(c.name); const t = (page && page.name.toLowerCase() !== c.name.toLowerCase() ? page.name : c.tag).toLowerCase(); return t === c.name.toLowerCase() ? '' : t; };  // the shade page's name, or the wheel tag when the page is named like the color
const wheelCounts = JSON.parse(fs.readFileSync(path.join(__dirname, 'wheel-counts.json'), 'utf8'));
function wheelCards() {
  const left = new Map(wheel.LIPSTICK_DATA.map(c => [c.name, c]));
  const html = wheel.WHEEL_FAMILIES.map(([family, names]) => {
    const colors = names.map(n => {
      if (!left.has(n)) throw new Error(`build-pages: "${n}" is not a wheel color, or is listed twice`);
      if (!Number.isInteger(wheelCounts[n])) throw new Error(`build-pages: no count for "${n}" in wheel-counts.json. Run npm run build:counts.`);
      const c = left.get(n); left.delete(n); return c;
    }).sort((a, b) => wheel.hexToLab(b.hex)[0] - wheel.hexToLab(a.hex)[0]);
    return `
    <p class="wheel-family">${family} lipstick shades</p>
    <div class="wheel-cards">${colors.map(c => `
      <a href="${shadePageFor(c.name) ? shadePageUrl(shadePageFor(c.name)) : `/color-wheel/?wheel=${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}"><span class="wheel-card-swatch" style="background:${c.hex}"></span><span class="wheel-card-name">${c.name}</span>${cardTag(c) ? `<span class="wheel-card-tag">${cardTag(c)}</span>` : ''}<span class="wheel-card-count">${wheelCounts[c.name].toLocaleString('en-US')} ${wheelCounts[c.name] === 1 ? 'lip product' : 'lip products'}</span><span class="wheel-card-hex">${c.hex.toUpperCase()}</span></a>`).join('')}
    </div>`;
  }).join('');
  if (left.size) throw new Error(`build-pages: wheel colors missing from WHEEL_FAMILIES: ${[...left.keys()].join(', ')}`);
  return html;
}

const PAGES = [
  {
    dir: 'color-wheel',
    image: 'share-card-color-wheel.png',
    mainImage: 'main-color-wheel.png',
    imageAlt: 'The color wheel: tap a shade on the wheel and see the lipsticks that look like it',
    name: 'Lipstick Color Wheel',
    title: 'Lipstick Color Wheel: Browse over 24,000 Lipsticks by Shade',
    description: 'Find lipsticks by color using the interactive color wheel. Browse lighter, deeper, warmer, or cooler shades, and filter by price, finish, type.',
    h1: 'Lipstick color wheel',
    intro: 'Not sure what you want yet? Start with a color and see real lipsticks in it, then go lighter, deeper, warmer or cooler until it feels right.',
    copy: `
    <h2>How the lipstick color wheel works</h2>
    <p>Explore 46 lipstick colors, from pale pinks to deep wines. Select a color to see real lipstick shades that match, then refine your search by depth, brand, finish, or price.</p>
    <p>Browse 24,000+ lip products from 520+ brands, from drugstore to luxury, K-beauty and J-beauty.</p>
    <h3>Why search by color instead of shade name?</h3>
    <p>Shade names like "Velvet Plum" or "Spiced Rosewood" say little about the color itself, and retailer filters like "Pink" or "Nude" each cover hundreds of very different shades. Here every product is placed by its measured color, so what you click is what you get. <a href="/about/">How I built it</a> explains how the colors are measured.</p>
    <h3>What if I want an exact shade?</h3>
    <p>If you have a picture of it, use <a href="/photo-match/">photo match</a>. If you already own a lipstick in that color, the <a href="/dupe-finder/">dupe finder</a> starts from that shade. The <a href="/lipstick-color-chart/">lipstick color chart</a> takes a hex code.</p>
    <h3>Does it include lip liner, gloss, and liquid lipstick?</h3>
    <p>Yes. Results cover bullet and liquid lipsticks, crayons, glosses, balms, stains and tints, liners and pencils, and lip oils. After picking a color, narrow by format, or by finish such as matte, satin, or sheer.</p>
    <h3>The 46 lipstick shades on the wheel</h3>
    <p>Each shade is shown with its hex code and the number of lipsticks nearest to it. The names are only labels for the wheel; click one to open it.</p>${wheelCards()}
    <p class="wheel-after">To pick any color, not only these 46, use the <a href="/lipstick-color-chart/">lipstick color chart</a>. For reds in depth, see the <a href="/guides/red-lipstick/">red lipstick guide</a>.</p>`,
  },
  {
    dir: 'dupe-finder',
    image: 'share-card-dupe-finder.png',
    mainImage: 'main-dupe-finder.png',
    imageAlt: 'The dupe finder: two lipsticks side by side, yours and its twin',
    name: 'Lipstick Dupe Finder',
    title: 'Lipstick Dupe Finder: Find Similar Shades at Any Price',
    description: 'Find lipstick dupes across over 24,000 lip products and 520+ brands. Compare shades from drugstore to luxury, including alternatives to discontinued lipsticks.',
    h1: 'Lipstick dupe finder',
    intro: 'Name a lipstick you love and find shades with similar colors, from drugstore to luxury, across over 500 brands.',
    copy: `
    <h2>How the lipstick dupe finder works</h2>
    <p>Search the brand, then the shade. The finder takes that lipstick's measured color and ranks every other product in the catalogue by how close its color is, closest first. Narrow the list by price, brand, format, finish, or undertone to find a cheaper alternative with a similar color, even in a different finish, or a stand-in for a shade you can no longer buy.</p>
    <h3>What counts as a dupe?</h3>
    <p>Two lipsticks are dupes when their colors are close enough to be hard to tell apart. Closeness is measured as ΔE (Delta E), a standard measure of how different two colors look to the eye: the lower the number, the closer the match. The <a href="/color-science/">color science page</a> explains how ΔE works.</p>
    <p>Color is only part of a dupe. Finish and formula also change how a shade looks on your lips, so use the finish and format filters to keep the comparison fair.</p>
    <h3>Where do the colors come from?</h3>
    <p>Each shade's color is measured from its product images, not taken from the brand's shade name or a retailer's color filter. <a href="/about/">How I built it</a> explains the method.</p>
    <h3>Does it include lip liner, gloss, and liquid lipstick?</h3>
    <p>Yes. Results cover bullet and liquid lipsticks, crayons, glosses, balms, stains and tints, liners and pencils, and lip oils. After picking a color, narrow by format, or by finish such as matte, satin, or sheer.</p>
    <p>To find a lip liner that matches your lipstick, search your lipstick, then filter the results to liners and pencils.</p>
    <h3>What if my lipstick isn't listed?</h3>
    <p>Use <a href="/photo-match/">photo match</a>: upload a picture of it, tap the color, and search from there. Or find the closest color on the <a href="/color-wheel/">color wheel</a> or the <a href="/lipstick-color-chart/">lipstick color chart</a>.</p>
    <h3>Popular shades to start from</h3>
    <p class="page-copy-links">${DUPE_SHADES.map(s => `
      <a href="${dupePageUrl(s)}">${esc(s.name)} dupes</a>`).join('')}
    </p>`,
  },
  {
    dir: 'photo-match',
    image: 'share-card-photo-match.png',
    mainImage: 'main-photo-match.png',
    imageAlt: 'Photo match: red lips in a camera frame, with a picker on the color',
    name: 'Lipstick Photo Match',
    title: 'Find a Lipstick Shade from a Picture: Lip Color Match',
    description: 'Upload a picture or take one with your camera, tap the lips, and identify the closest of 24,000+ lip products from 520+ brands. Filter by price and finish.',
    h1: 'Find a lipstick shade from a picture',
    intro: 'Upload a picture or screenshot, tap the lips, and see which lipsticks come closest. Your photo stays on your device.',
    copy: `
    <h2>How lipstick photo match works</h2>
    <p>Upload any photo or screenshot: a celebrity's red-carpet look, a selfie, a swatch, a product shot. On a phone, you can also take a picture with the camera. Tap the spot whose color you want. The finder reads that color and ranks lipsticks by how close their measured color is, closest first. You can take up to 3 samples from the same photo. Their matches show together, from lightest to darkest, or one sample at a time. Then narrow the list by price, brand, format, finish, or undertone.</p>
    <h3>What shade is the lipstick in this photo?</h3>
    <p>It finds the lipsticks closest in color, not the exact product someone wore. Upload a screenshot from a video, post or ad, tap the lips, and the results give the brand and shade of each match, across 24,000+ lipsticks from 520+ brands, including MAC, NARS, Dior, Chanel, Charlotte Tilbury, Maybelline, NYX and e.l.f. Use it to find a lipstick you can't name, or one in a similar color.</p>
    <h3>Matching a celebrity's, influencer's or your own lip color</h3>
    <p>The photo can be of anyone: a celebrity, an influencer, or you wearing a lipstick that ran out, was discontinued or costs more than you want to spend. Pick a clear, well-lit shot where the lips fill a good part of the frame.</p>
    <p>A color on lips can look different from the same lipstick in its product photo, which is where each shade's color is measured. Sheer and glossy formulas let the natural lip color show through, so they can look softer or deeper once worn. This makes them harder to match from a photo than a matte or cream lipstick. Filtering by the finish and format you see in the photo, such as sheer, gloss or matte, can matter as much as the color itself.</p>
    <h3>Save colors from several photos</h3>
    <p>The same lipstick can look different from one photo to the next. Try a few photos, and tap the heart on a sample to keep it in My Favorites under a name you choose. Seeing the saved colors side by side shows the range the shade falls in, so you can choose lipsticks from the middle of that range.</p>
    <h3>Is my photo uploaded anywhere?</h3>
    <p>No. The image is read by your browser. It is never uploaded or stored. Copy link shares the colors you sampled and their matches, not the photo. See the <a href="/privacy/">privacy page</a>.</p>
    <h3>How do I get a better match?</h3>
    <p>Lighting, filters, and screens all shift color in a photo. Tap a part of the lip in even light, away from glossy highlights and shadows. Zoom in if the lips are small. A bigger circle takes in more of the shades on the lips, so it can find more matches. Lips are rarely one even color, so take up to 3 samples. When they are close in color, the results also include lipsticks that fall between them.</p>
    <h3>Does it include lip liner, gloss, and liquid lipstick?</h3>
    <p>Yes. Results cover bullet and liquid lipsticks, crayons, glosses, balms, stains and tints, liners and pencils, and lip oils. After picking a color, filter by price, brand, format, undertone, or finish: cream, glossy, matte, satin, semi-matte, sheer or shimmer.</p>
    <h3>Already know which lipstick it is?</h3>
    <p>The <a href="/dupe-finder/">dupe finder</a> starts from the lipstick's own measured color, which is more reliable than a photo. To browse by color family, use the <a href="/color-wheel/">color wheel</a>. To pick any color, use the <a href="/lipstick-color-chart/">lipstick color chart</a>.</p>`,
  },
  {
    dir: 'lipstick-color-chart',
    image: 'share-card-color-chart.png',
    mainImage: 'main-color-chart.png',
    imageAlt: 'The color chart: hundreds of shades on one chart, with one picked',
    name: 'Lipstick Color Chart',
    title: 'Lipstick Color Chart: Find 24,000+ Lipsticks by Color',
    description: 'Explore lipsticks by color on an interactive chart. Tap a color or enter a hex code to find matching shades from 24,000+ lipsticks across 520+ brands.',
    h1: 'Lipstick color chart: find any shade',
    intro: 'Hundreds of shades on one map, from pale pinks to deep blue-reds, matched against over 24,000 lipsticks from 520+ brands. Tap a color to see the closest matches, then go lighter or deeper.',
    copy: `
    <h2>How to find the right lipstick color</h2>
    <p>The best way to find a lipstick shade depends on how much you already know about the color you want. A lipstick color chart lets you explore shades visually instead of relying only on brand names, which can describe similar colors differently.</p>
    <p>Search 520+ brands by color or hex code, including MAC, Maybelline, L'Oréal, Chanel, NARS and Clinique.</p>
    <p><strong>If you know the color family:</strong> start with red, pink, rose-brown, mauve, berry, coral, brown, purple, blue, or black under "Or browse", then adjust the tone and depth.</p>
    <p><strong>If you know the exact color you want:</strong> enter a hex color code to find lipsticks with the closest measured colors.</p>
    <p><strong>If you have a lipstick or a photo:</strong> search the lipstick by name, or use the camera button to pick a color from a photo of a swatch or a product, and the chart moves to that color. A color from a photo is also saved in My Favorites. For a color on lips, use <a href="/photo-match/">photo match</a>.</p>
    <p><strong>If you want a lighter or darker shade:</strong> keep the hue and move the depth bar to compare lighter and deeper lipsticks.</p>
    <p><strong>If you want a softer or brighter shade:</strong> keep the hue and depth and move the vividness bar between muted and vivid.</p>
    <p><strong>If you are choosing between similar shades:</strong> use "Explore nearby shades" to zoom in and compare colors that differ only slightly.</p>
    <p><strong>If you have a lipstick you love:</strong> use the <a href="/dupe-finder/">lipstick dupe finder</a> to look for similar shades in other products.</p>
    <h3>Colors to start from</h3>
    <p class="page-copy-links">
      <a href="/lipstick-color-chart/?color=a3172e"><span class="chart-chip-swatch" style="background:#a3172e"></span>Blue red lipsticks</a>
      <a href="/lipstick-color-chart/?color=d03a26"><span class="chart-chip-swatch" style="background:#d03a26"></span>Orange red lipsticks</a>
      <a href="/lipstick-color-chart/?color=d77749"><span class="chart-chip-swatch" style="background:#d77749"></span>Coral lipsticks</a>
      <a href="/lipstick-color-chart/?color=c96b84"><span class="chart-chip-swatch" style="background:#c96b84"></span>Rose pink lipsticks</a>
      <a href="/lipstick-color-chart/?color=9c6b7a"><span class="chart-chip-swatch" style="background:#9c6b7a"></span>Mauve lipsticks</a>
      <a href="/lipstick-color-chart/?color=8a5545"><span class="chart-chip-swatch" style="background:#8a5545"></span>Brown lipsticks</a>
      <a href="/lipstick-color-chart/?color=7d2349"><span class="chart-chip-swatch" style="background:#7d2349"></span>Berry lipsticks</a>
      <a href="/lipstick-color-chart/?color=986da3"><span class="chart-chip-swatch" style="background:#986da3"></span>Purple lipsticks</a>
      <a href="/lipstick-color-chart/?color=5c3069"><span class="chart-chip-swatch" style="background:#5c3069"></span>Plum lipsticks</a>
      <a href="/lipstick-color-chart/?color=1f1f1f"><span class="chart-chip-swatch" style="background:#1f1f1f"></span>Black lipsticks</a>
    </p>
    <h3>How to choose between warm and cool lipstick shades</h3>
    <p>Warm and cool lipstick shades can look similar at first, but small differences in undertone change their overall appearance. Warm reds lean toward orange, while blue-reds lean toward cooler, pinker or bluer tones. Coral shades combine red and orange, while berry and plum shades move toward purple.</p>
    <p>Use the chart to compare these differences directly: warmer shades sit toward the top of the map and cooler ones toward the bottom. Move between neighboring shades to find a red that is more orange or more blue, a pink that is warmer or cooler, or a brown that is more peachy or more rosy.</p>
    <h3>How to find a lipstick in a specific color</h3>
    <p>If you have a color in mind but don't know which brands sell it, select that color on the chart. The results show lip products whose measured colors fall within the chart's matching distance, ordered from closest to farthest. If there are very few results, the chart adds more nearby results to explore, which can be helpful for rare shades.</p>
    <p>You can then narrow the results by brand, price, product format, finish, or undertone, and compare products across brands without relying on shade names.</p>
    <h3>Does it include lip liner, gloss, and liquid lipstick?</h3>
    <p>Yes. Results cover bullet and liquid lipsticks, crayons, glosses, balms, stains and tints, liners and pencils, and lip oils. After picking a color, narrow by format, or by finish such as matte, satin, or sheer.</p>
    <h3>Can you find a lipstick using a hex color code?</h3>
    <p>Yes. If you have a hex color code from a website, an image, or a design tool, enter it into the lipstick color chart. The chart uses that color as the target and finds the lipsticks in its catalogue with the closest measured colors.</p>
    <p>A hex match is a starting point for comparison, not a guarantee that the lipstick will look identical on your lips. Product photography, lighting, skin tone, and the lipstick's formula all affect the final look.</p>
    <h3>Why use measured color instead of lipstick shade names?</h3>
    <p>Lipstick shade names are not standardized across brands. One brand's rose, mauve, or brick red may look quite different from another brand's version of the same name, and retailer color filters group products into broad categories.</p>
    <p>This chart compares products by color measured from their product images, using the same method for every brand. That helps you discover visually similar shades across brands, including colors you might not find by searching for a shade name. <a href="/about/">How I built it</a> explains the method, and the <a href="/color-science/">color science page</a> explains how closeness is measured.</p>
    <h3>Prefer to browse named lipstick colors?</h3>
    <p>Explore 46 named shades on the <a href="/color-wheel/">lipstick color wheel</a>. If you want to find a similar shade to a lipstick you already own, try the <a href="/dupe-finder/">lipstick dupe finder</a>.</p>`,
  },
];

const PAGE_CSS = `<style>
  /* Write-up under the tool; app.js seats it above the footer once mounted */
  .page-copy { position: relative; z-index: 1; border-top: 1px solid var(--border); padding: 44px 24px 52px; }
  .page-copy-inner { max-width: 680px; margin: 0 auto; }
  .page-copy h2 { font-family: 'Gloock', serif; font-weight: 400; font-size: 27px; line-height: 1.2; color: var(--espresso); margin-bottom: 14px; }
  .page-copy h3 { font-family: 'Gloock', serif; font-weight: 400; font-size: 19px; line-height: 1.3; color: var(--espresso); margin: 28px 0 8px; }
  .page-copy p { font-size: 15px; line-height: 1.7; color: var(--text-body); margin-bottom: 12px; }
  .page-copy a { color: var(--blush-deep); text-decoration: underline; text-underline-offset: 3px; }
  .page-copy-links { display: flex; flex-wrap: wrap; gap: 10px; }
  .page-copy-links a { padding: 7px 14px; border: 1px solid var(--border); border-radius: 20px; background: #fff; color: var(--espresso); text-decoration: none; font-size: 13px; }
  .page-copy-links a:hover { border-color: var(--blush); }
  .page-copy-links a:has(.chart-chip-swatch) { display: inline-flex; align-items: center; gap: 8px; padding-left: 8px; }
  .chart-chip-swatch { width: 16px; height: 16px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(42,26,20,0.12); }
  .page-copy .wheel-family { font-size: 11px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: var(--espresso); margin: 22px 0 8px; }
  .wheel-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 8px; }
  .page-copy .wheel-cards a { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 10px; background: #fff; overflow: hidden; text-decoration: none; color: var(--espresso); }
  .page-copy .wheel-cards a:hover { border-color: var(--blush); }
  .wheel-card-swatch { height: 44px; }
  .wheel-card-name { padding: 7px 9px 0; font-size: 13px; font-weight: 500; line-height: 1.25; color: var(--blush-deep); }
  .wheel-card-tag { padding: 2px 9px 0; font-size: 12px; font-weight: 600; line-height: 1.3; color: var(--espresso); }
  .wheel-card-count { padding: 2px 9px 0; font-size: 11px; color: var(--text-body); white-space: nowrap; }
  .wheel-card-hex { padding: 2px 9px 8px; font-family: ui-monospace, Menlo, monospace; font-size: 11px; color: var(--text-body); }
  .page-copy .wheel-after { margin-top: 24px; }
  @media (max-width: 540px) { .page-copy { padding: 32px 16px 40px; } .page-copy h2 { font-size: 26px; } }
</style>`;

// Home's write-up, under the landing cards. Written into index.html between the home-copy
// comments; the tool pages are made from index.html without it.
const HOME_COPY = `
    <h2>How the lipstick color finder works</h2>
    <p>Choose a color and see the lipsticks closest to it, from over 24,000 lip products. Start from the color wheel, a lipstick you know, a photo, or a hex code.</p>
    <h3>Four ways to find a lipstick color</h3>
    <p><a href="/color-wheel/">Color wheel</a>: browse 46 shades. <a href="/dupe-finder/">Dupe finder</a>: search a lipstick by brand and shade. <a href="/photo-match/">Photo match</a>: tap a color in a photo. <a href="/lipstick-color-chart/">Color chart</a>: choose any color or enter a hex code.</p>
    <h3>Where the colors come from</h3>
    <p>Each color is measured from product photos, then compared with ΔE, a measure of how different two colors look. Lighting and your natural lip color can change how a shade looks in real life. Read more in <a href="/color-science/">Color science</a> and <a href="/about/">How it works</a>.</p>
    <h3>Lipstick, lip gloss, lip balm and more</h3>
    <p class="home-brands"><strong>Types:</strong> bullet lipstick, liquid lipstick, lip gloss, lip balm, lip oil, lip stain, lip tint, lip liner, lip pencil, lip crayon</p>
    <p class="home-brands"><strong>Finishes:</strong> matte, semi-matte, satin, cream, glossy, shimmer, sheer</p>
    <h3>Lipstick brands you can search</h3>
    <p>Search 520+ brands at every price, including:</p>
    <p class="home-brands"><strong>Drugstore:</strong> Maybelline, NYX Professional Makeup, L'Oréal, Revlon, e.l.f., CoverGirl, Milani, Wet n Wild</p>
    <p class="home-brands"><strong>Prestige:</strong> MAC, NARS, Clinique, Lancôme, Estée Lauder, Huda Beauty, Too Faced, Urban Decay, Anastasia Beverly Hills</p>
    <p class="home-brands"><strong>Luxury:</strong> Chanel, Dior, Yves Saint Laurent, Tom Ford, Armani Beauty, Givenchy, Gucci, Valentino, Prada</p>
    <p class="home-brands"><strong>Makeup artist:</strong> Charlotte Tilbury, Makeup by Mario, Patrick Ta, Bobbi Brown, Laura Mercier, Lisa Eldridge</p>
    <p class="home-brands"><strong>K-beauty:</strong> rom&amp;nd, Peripera, 3CE, fwee, Dinto, Amuse, Hera, TirTir</p>
    <p class="home-brands"><strong>Newer brands:</strong> Rare Beauty, Rhode, Summer Fridays, Glossier, Milk Makeup, Sacheu, Wonderskin, Refy, Kylie Cosmetics, Haus Labs, r.e.m. beauty, Florence by Mills</p>
    <p class="home-brands"><strong>Black-founded:</strong> Fenty Beauty, Pat McGrath Labs, Juvia's Place, The Lip Bar, Danessa Myricks Beauty, Mented Cosmetics</p>
    <p class="home-brands"><strong>Indie:</strong> ColourPop, Lime Crime, Melt Cosmetics, Half Magic, About-Face, Sugarpill</p>
    <p class="home-brands"><strong>C-beauty:</strong> Joocyee, Judydoll, Florasis, Girlcult, Flower Knows</p>
    <p class="home-brands"><strong>J-beauty:</strong> Shiseido, Shu Uemura, SUQQU, Addiction Tokyo, Decorté, RMK, Canmake, Clé de Peau Beauté</p>
    <p class="home-brands"><strong>Clean:</strong> ILIA, Kosas, Saie, Merit, Tower 28, RMS Beauty, Jones Road</p>
    <h3>Color guides and popular dupe pages</h3>
    <p class="page-copy-links">
      <a href="/guides/red-lipstick/">Red lipstick guide</a>
      <a href="/guides/pink-lipstick/">Pink lipstick guide</a>${DUPE_SHADES.map(s => `
      <a href="${dupePageUrl(s)}">${esc(s.name)} dupes</a>`).join('')}
    </p>`;

// Home only: the landing cards fill the first screen, so the write-up starts below it.
// 64px is under the header's shortest height (71px, on tablets). lvh is the screen with a phone's toolbars hidden.
const HOME_CSS = `<style>
  .landing-main { flex: none; min-height: calc(100vh - 64px); min-height: calc(100lvh - 64px); }
  .page-copy .home-brands { margin-bottom: 6px; }
  .page-copy .home-brands strong { font-weight: 600; color: var(--espresso); }
</style>`;

const indexFile = path.join(__dirname, 'index.html');
const template = fs.readFileSync(indexFile, 'utf8')
  .replace(/<!-- home-copy -->[\s\S]*?<!-- \/home-copy -->\n/g, '');
const homeBlock = html => `<!-- home-copy -->\n${html}\n<!-- /home-copy -->\n`;
const homeDescription = template.match(/<meta name="description" content="([^"]*)"/)[1];
const homeImageAlt = template.match(/<meta property="og:image:alt" content="([^"]*)"/)[1];

// Replace every occurrence, and fail loudly if index.html no longer has it
function swap(html, from, to) {
  if (!html.includes(from)) throw new Error(`build-pages: index.html is missing "${String(from).slice(0, 60)}"`);
  return html.split(from).join(to);
}
function swapRe(html, re, to) {
  if (!re.test(html)) throw new Error(`build-pages: index.html does not match ${re}`);
  return html.replace(re, to);
}

{
  let home = swap(template, '</head>\n<body>', `${homeBlock(`${PAGE_CSS}\n${HOME_CSS}`)}</head>\n<body>`);
  home = swap(home, '</div>\n</body>',
    `</div>\n${homeBlock(`<section id="page-copy" class="page-copy">\n  <div class="page-copy-inner">${HOME_COPY}\n  </div>\n</section>`)}</body>`);
  fs.writeFileSync(indexFile, home);
  console.log('wrote the write-up in index.html');
}

for (const page of PAGES) {
  const url = `${SITE}/${page.dir}/`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: page.name,
    url,
    description: page.description,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    isPartOf: { '@type': 'WebSite', name: 'Lipstick Color Finder', url: `${SITE}/` },
  }, null, 2);

  // The square picture for Google's search thumbnails (build-main-images.js)
  const pageLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url,
    primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}/assets/${page.mainImage}`, width: 1200, height: 1200 },
  });

  let html = template;
  html = swap(html, esc(HOME_TITLE), esc(page.title));
  html = swap(html, homeDescription, esc(page.description));
  html = swap(html, `content="${SITE}/"`, `content="${url}"`);
  html = swap(html, `<link rel="canonical" href="${SITE}/"`, `<link rel="canonical" href="${url}"`);
  // Each tool has its own share card (assets/share-card-*.png, drawn from its landing-page picture)
  html = swap(html, `${SITE}/assets/share-card.png`, `${SITE}/assets/${page.image}`);
  html = swap(html, homeImageAlt, esc(page.imageAlt));
  html = swapRe(html, /<script type="application\/ld\+json">[\s\S]*<\/script>\n(?=<\/head>)/,
    `<script type="application/ld+json">${pageLd}</script>\n<script type="application/ld+json">\n${jsonLd}\n</script>\n${PAGE_CSS}\n`);
  html = swapRe(html, /<h1>[\s\S]*?(?=\s*<div class="preload-spinner")/, `<h1>${page.h1}</h1>\n    <p>${page.intro}</p>`);
  html = swap(html, '</div>\n</body>',
    `</div>\n<section id="page-copy" class="page-copy">\n  <div class="page-copy-inner">${page.copy}\n  </div>\n</section>\n</body>`);
  html = swap(html, '<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Generated from index.html by build-pages.js. Do not edit. -->');

  fs.mkdirSync(path.join(__dirname, page.dir), { recursive: true });
  fs.writeFileSync(path.join(__dirname, page.dir, 'index.html'), html);
  console.log(`wrote ${page.dir}/index.html`);
}

// The red guide's search loads the catalogue file itself, so keep its file name
// the one supabase-data.js loads (build-catalogue.js sets both; this catches a hand edit).
{
  const name = fs.readFileSync(path.join(__dirname, 'supabase-data.js'), 'utf8').match(/const CATALOGUE_FILE = '([^']+)';/)[1];
  const file = path.join(__dirname, 'guides/red-lipstick/red-lipstick.js');
  const src = fs.readFileSync(file, 'utf8');
  if (!/const CATALOGUE_FILE = '[^']*';/.test(src)) throw new Error('build-pages: no CATALOGUE_FILE in red-lipstick.js');
  const out = src.replace(/const CATALOGUE_FILE = '[^']*';/, `const CATALOGUE_FILE = '${name}';`);
  if (out !== src) { fs.writeFileSync(file, out); console.log(`red guide search now loads ${name}`); }
}
