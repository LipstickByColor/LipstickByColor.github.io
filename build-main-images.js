// Draws the square pictures (assets/main-*.png, 1200 × 1200, no text) that the home page, the four tool
// pages, the guides and About name as their main image for Google (primaryImageOfPage). Google shows
// search thumbnails as squares, and the wide share cards lose their picture when cropped to one.
// The art is the same as on the share cards. Run `npm run build:main-images` after changing it here or
// the landing pictures in app.jsx (the wheel's colors and the chart's dots are read from there).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SIZE = 1200;
const CREAM = '#FAF6F1', ESPRESSO = '#2A1A14', BLUSH = '#C87890', MUTED = '#8C6858', LINE = '#D8C8BC';
const LIPS = 'M1 34C8 20 20 3 34 3C42 3 46 9 50 12C54 9 58 3 66 3C80 3 92 20 99 34C82 33 66 30 50 32C34 30 18 33 1 34Z M2 37C18 38 34 37 50 38C66 37 82 38 98 37C90 56 72 68 50 68C28 68 10 56 2 37Z';

const app = fs.readFileSync(path.join(__dirname, 'app.jsx'), 'utf8');
function fromApp(name, end) {
  const start = app.indexOf(`const ${name} = `), stop = app.indexOf(end, start);
  if (start < 0 || stop < 0) throw new Error(`build-main-images: no ${name} in app.jsx`);
  return require('vm').runInNewContext(`${app.slice(start, stop + end.length)}\n;${name}`);
}

const lips = (cx, cy, width, color) =>
  `<path transform="translate(${cx - width / 2} ${cy - width * 0.355}) scale(${width / 100})" fill="${color}" d="${LIPS}"/>`;

const pick = (x, y, r, color) =>
  `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="${ESPRESSO}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.78}" fill="${color}"/>`;

// Rows of lips, light to deep, filling the square
function lipRows(rows, margin) {
  const grid = rows.map(r => r.split(' ')), cols = grid[0].length;
  const cw = (SIZE - 2 * margin) / cols, ch = (SIZE - 2 * margin) / grid.length, width = Math.min(cw * 0.88, ch * 1.3);
  return grid.map((r, i) => r.map((c, j) => lips(margin + (j + 0.5) * cw, margin + (i + 0.5) * ch, width, c)).join('')).join('');
}

function wheel() {
  const R = 540, at = (r, deg) => { const t = deg * Math.PI / 180; return `${(600 + r * Math.sin(t)).toFixed(2)} ${(600 - r * Math.cos(t)).toFixed(2)}`; };
  return fromApp('LANDING_WHEEL_RINGS', '\n];').map(({ inner, outer, colors }) => colors.map((c, i) => {
    const a = -15 + i * 30, b = a + 28.5, o = R * outer / 100, n = R * inner / 100;
    return `<path fill="${c}" d="M${at(o, a)}A${o} ${o} 0 0 1 ${at(o, b)}L${at(n, b)}A${n} ${n} 0 0 0 ${at(n, a)}Z"/>`;
  }).join('')).join('');
}

function bullet(cx, tilt, color, sleeve, base) {
  return `<g transform="translate(${cx} 1080) rotate(${tilt}) scale(6.5)">
    <path fill="${color}" d="M-14 -100V-106C-14 -127 -2.4 -144 12 -144Q14 -144 14 -141V-100Z"/>
    <path fill="${sleeve}" d="M-18 -70V-97Q-18 -100 -15 -100H15Q18 -100 18 -97V-70Z"/>
    <path fill="${base}" d="M-22 -70H22V-10Q22 0 12 0H-12Q-22 0 -22 -10Z"/></g>`;
}
const wave = y => `<path d="M548 ${y}C566 ${y - 34} 588 ${y - 26} 602 ${y - 10}S638 ${y + 14} 656 ${y - 20}" fill="none" stroke="${MUTED}" stroke-width="15" stroke-linecap="round"/>`;
const dupe = () => bullet(335, -6, '#B5263A', '#D9B98A', ESPRESSO) + wave(600) + wave(652) + bullet(865, 6, '#BA2A3C', '#E6CFC2', BLUSH);

function photo() {
  const corner = (x, y, sx, sy) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="M0 150V24Q0 0 24 0H150" fill="none" stroke="${ESPRESSO}" stroke-width="20" stroke-linecap="round"/>`;
  return corner(110, 170, 1, 1) + corner(1090, 170, -1, 1) + corner(110, 1030, 1, -1) + corner(1090, 1030, -1, -1)
    + lips(600, 600, 820, '#C41E3A') + pick(720, 715, 78, '#C41E3A');
}

function chart() {
  // Moved and scaled so the dots, not the chart's empty corners, fill the square
  const dots = fromApp('LANDING_CHART_DOTS', '\n})();').map(d => ({ x: parseFloat(d.x), y: parseFloat(d.y), c: d.c }));
  const span = k => { const v = dots.map(d => d[k]); return [Math.min(...v), Math.max(...v)]; };
  const [x0, x1] = span('x'), [y0, y1] = span('y'), k = 1020 / Math.max(x1 - x0, y1 - y0);
  const X = x => 600 + (x - (x0 + x1) / 2) * k, Y = y => 600 + (y - (y0 + y1) / 2) * k;
  return `<path d="M${X(50)} 0V1200M0 ${Y(50)}H1200" stroke="${LINE}" stroke-width="4"/>`
    + dots.map(d => `<circle cx="${X(d.x).toFixed(1)}" cy="${Y(d.y).toFixed(1)}" r="${(2.3 * k).toFixed(1)}" fill="${d.c}"/>`).join('')
    + pick(X(78), Y(34), 62, '#B0243A');
}

const IMAGES = {
  'main-home': () => lipRows([
    '#FFB2A7 #FEB98B #9BDDA8 #92D2FF #D4BCFF #FDB0D4',
    '#FF8578 #FD923E #58CD78 #46B9FF #C197FF #FB83BF',
    '#FC5048 #F16500 #00B646 #009BFF #AB6EFF #ED50A7',
    '#E3121E #D83C00 #009C14 #007CF6 #9249EB #D31A8D',
    '#BB0007 #B22400 #007D00 #0061CD #7632C2 #AD0071',
    '#8D0005 #861A00 #005E00 #00489B #582493 #830054',
    '#620003 #5D1000 #004000 #00316C #3C1766 #5B0039',
  ], 50),
  'main-color-wheel': wheel,
  'main-dupe-finder': dupe,
  'main-photo-match': photo,
  'main-color-chart': chart,
  'main-red': () => lipRows([
    '#ED3572 #F1383E #EE4700',
    '#DB1C64 #DF202E #DB3300',
    '#C10054 #C50220 #C22000',
    '#AC0047 #B00014 #AD0D00',
    '#910039 #94000B #910000',
  ], 50),
  'main-pink': () => lipRows([
    '#EFB5CD #F1ABB7 #F2ADAC',
    '#E381A9 #E58297 #E48385',
    '#C46891 #CB6C7E #D3676D',
    '#B73E78 #BC4262 #C14D5D',
  ], 50),
};

(async () => {
  for (const [name, art] of Object.entries(IMAGES)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${CREAM}"/>${art()}</svg>`;
    await sharp(Buffer.from(svg)).removeAlpha().png({ compressionLevel: 9 }).toFile(path.join(__dirname, 'assets', `${name}.png`));
    console.log(`wrote assets/${name}.png`);
  }
})();
