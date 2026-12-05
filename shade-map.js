// The hand-drawn map at the top of a red or pink shade page (build-shade-pages.js): the guide's
// kinds as a blended field (depth down, cool to warm across, rows and columns equal), a hatched
// loop where the page's wheel colors measure, an arrow and a handwritten label.
// Red kinds are the red guide's (redKind in lipstick-utils.js), pink kinds the pink guide's (pinkKind).

const ESP = '#2A1A14', MID = '#5C3D30', CREAM = '#FAF6F1';
const HAND = 'font-family:Caveat,cursive';
const W = 574, X0 = 70, Y0 = 40, SIZE = 276;

// Lab (D65) to a hex code, clipped to sRGB
function labToHex([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
  const [X, Y, Z] = [0.95047 * inv(fx), inv(fy), 1.08883 * inv(fz)];
  const lin = [3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z, -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z, 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z];
  return '#' + lin.map(c => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  }).join('');
}
const lch = (L, C, h) => labToHex([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);

// Each family's grid: the lightness limits of its rows (top to bottom), the hue limits of its
// columns (cool to warm), the words for both, and the color of each cell
const FAMILIES = {
  Red: {
    noun: 'red', rows: [55, 45, 35, 20], cols: [18, 26, 34, 42],
    depth: ['bright', 'medium', 'deep'],
    // the red guide's nine kind colors
    cells: [['#d5394e', '#d43c3f', '#d1422e'], ['#b4233c', '#b3272e', '#b12d1e'], ['#801628', '#7f181d', '#7e1c11']],
  },
  Pink: {
    noun: 'pink', rows: [85, 72, 62, 52, 40], cols: [-15, 0, 15, 30],
    depth: ['pale', 'light', 'medium', 'deep'],
    cells: [[78, 24], [67, 34], [57, 42], [46, 46]].map(([L, C]) => [-8, 8, 22].map(h => lch(L, C, h))),
  },
};
const TONE = ['cool', 'neutral', 'warm'];

// A small seeded random, so a page's drawing is the same on every build
function rng(seed) {
  let s = [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return (a = 1) => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1) * a;
  };
}
const f1 = n => n.toFixed(1);

function wobblyRect(j, x, y, w, h, a = 2.2) {
  const p = [[x + j(a), y + j(a)], [x + w + j(a), y + j(a)], [x + w + j(a), y + h + j(a)], [x + j(a), y + h + j(a)]];
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 1; i <= 4; i++) {
    const s = p[i - 1], e = p[i % 4];
    d += ` Q${f1((s[0] + e[0]) / 2 + j(a * 1.2))} ${f1((s[1] + e[1]) / 2 + j(a * 1.2))} ${f1(e[0])} ${f1(e[1])}`;
  }
  return d;
}
function loop(j, cx, cy, rx, ry) {
  const pts = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 24 * 2 * Math.PI * 1.08 - 0.4, k = 1 + j(0.06);
    pts.push([cx + rx * k * Math.cos(t), cy + ry * k * Math.sin(t)]);
  }
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i += 2) d += ` Q${f1(pts[i][0])} ${f1(pts[i][1])} ${f1(pts[i + 1][0])} ${f1(pts[i + 1][1])}`;
  return d;
}
const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
function arrow(x1, y1, x2, y2, bend) {
  const mx = (x1 + x2) / 2 + bend, my = (y1 + y2) / 2 - bend * 0.4;
  const ang = Math.atan2(y2 - my, x2 - mx);
  const tip = s => `${f1(x2 - 13 * Math.cos(ang + s))} ${f1(y2 - 13 * Math.sin(ang + s))}`;
  const d = `M${f1(x1)} ${f1(y1)} Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}`, head = `M${tip(-0.45)} L${f1(x2)} ${f1(y2)} L${tip(0.45)}`;
  // a cream edge keeps the arrow readable where it crosses deep reds
  return line(d, CREAM, 5).replace('/>', ' opacity=".7"/>') + line(head, CREAM, 5).replace('/>', ' opacity=".7"/>') + line(d, ESP, 2) + line(head, ESP, 2);
}

// Where a measured color falls on its family's grid: the cell, and its place on the drawing
// (each row and column spans the same space, whatever range of lightness or hue it covers)
function place(fam, [L, a, b]) {
  const h = Math.atan2(b, a) * 180 / Math.PI;
  const along = (v, lims, down) => {
    for (let i = 0; i < lims.length - 1; i++) {
      const [p, q] = [lims[i], lims[i + 1]];
      if (down ? v >= q : v < q) return [i, i + (down ? p - v : v - p) / Math.abs(q - p)];
    }
    return [lims.length - 2, lims.length - 1];
  };
  const [row, ry] = along(Math.min(L, fam.rows[0]), fam.rows, true);
  const [col, cx] = along(Math.max(h, fam.cols[0]), fam.cols, false);
  const nr = fam.rows.length - 1, nc = fam.cols.length - 1;
  return { row, col, x: X0 + Math.min(Math.max(cx, 0), nc) / nc * SIZE, y: Y0 + Math.min(Math.max(ry, 0), nr) / nr * SIZE };
}

// The map for a page: family 'Red' or 'Pink', its wheel colors ({ name, lab }), and the seed
function shadeMap(family, colors, seed) {
  const fam = FAMILIES[family];
  if (!fam) return '';
  const j = rng(seed);
  const nr = fam.rows.length - 1, nc = fam.cols.length - 1, cw = SIZE / nc, ch = SIZE / nr;
  const field = wobblyRect(j, X0, Y0, SIZE, SIZE, 1.5);
  const o = [`<defs><filter id="map-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter>`
    + `<clipPath id="map-field"><path d="${field}"/></clipPath>`
    + `<pattern id="map-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)"><line x1="0" y1="0" x2="0" y2="6" stroke="${CREAM}" stroke-width="1.8" opacity=".9"/></pattern></defs>`];
  o.push('<g clip-path="url(#map-field)"><g filter="url(#map-blur)">');
  fam.cells.forEach((r, ri) => r.forEach((fill, ci) => o.push(`<rect x="${f1(X0 + ci * cw - 20)}" y="${f1(Y0 + ri * ch - 20)}" width="${f1(cw + 40)}" height="${f1(ch + 40)}" fill="${fill}"/>`)));
  o.push('</g></g>');
  o.push(line(field, MID, 1.3).replace('/>', ' opacity=".6"/>') + line(wobblyRect(j, X0, Y0, SIZE, SIZE, 2.5), MID, 0.8).replace('/>', ' opacity=".36"/>'));

  // The loops, kept inside the field
  const rx = 42, ry = Math.min(38, ch * 0.5);
  const spots = colors.map(c => {
    const p = place(fam, c.lab);
    return { ...p, x: Math.min(Math.max(p.x, X0 + rx + 4), X0 + SIZE - rx - 4), y: Math.min(Math.max(p.y, Y0 + ry + 4), Y0 + SIZE - ry - 4) };
  });
  for (const s of spots) {
    const blob = loop(j, s.x, s.y, rx, ry);
    o.push(`<path d="${blob}" fill="url(#map-hatch)"/>` + line(blob, CREAM, 2.4));
  }

  // Axes
  const bot = Y0 + SIZE;
  o.push(line(`M34 ${Y0 + 12} Q31 ${Y0 + SIZE / 2} 35 ${bot - 10}`, MID, 1.6) + line(`M28 ${bot - 22} L35 ${bot - 9} L42 ${bot - 21}`, MID, 1.6));
  const hand = (x, y, t, size = 23, fill = MID, extra = '') => `<text x="${f1(x)}" y="${f1(y)}"${extra} style="${HAND};font-size:${size}px" fill="${fill}">${t}</text>`;
  o.push(hand(34, Y0 - 8, 'lighter', 23, MID, ' text-anchor="middle"') + hand(34, bot + 24, 'deeper', 23, MID, ' text-anchor="middle"'));
  ['cooler', 'neutral', 'warmer'].forEach((t, c) => o.push(hand(X0 + c * cw + cw / 2, bot + 24, t, 23, MID, ' text-anchor="middle"')));
  o.push(line(`M${X0 + 14} ${bot + 34} Q${X0 + SIZE / 2} ${bot + 30} ${X0 + SIZE - 12} ${bot + 35}`, MID, 1.4)
    + line(`M${X0 + SIZE - 24} ${bot + 29} L${X0 + SIZE - 11} ${bot + 35} L${X0 + SIZE - 23} ${bot + 42}`, MID, 1.4));

  // The label, in the gutter right of the field at the height of the loops, with an arrow to them
  // the pink guide's vivid pinks (pinkKind) are too saturated for its depth scale
  const [L0, a0, b0] = colors[0].lab;
  const words = fam.noun === 'pink' && Math.hypot(a0, b0) >= 59 && L0 >= 48 ? 'vivid pink' : `${fam.depth[spots[0].row]} ${TONE[spots[0].col]} ${fam.noun}`;
  const names = `(${colors.map(c => c.name.toLowerCase()).join(', ')})`;
  const mx = spots.reduce((t, s) => t + s.x, 0) / spots.length, my = spots.reduce((t, s) => t + s.y, 0) / spots.length;
  const lx = X0 + SIZE + 14;
  // Beside the loop, or above or below it when the loop is right against the label's side
  const side = mx < X0 + SIZE - cw;
  const below = !side && my < Y0 + SIZE / 2;
  const ly = side ? Math.min(Math.max(my - 6, Y0 + 24), bot - 40) : below ? my + ry + 46 : my - ry - 40;
  o.push(`<g transform="rotate(-5 ${lx} ${f1(ly)})">${hand(lx, ly, words, 31, ESP, ' font-weight="600"')}${hand(lx + 10, ly + 31, names, 25)}</g>`);
  if (side) o.push(arrow(lx - 6, ly - 4, mx + rx + 2, my, my > ly ? -18 : 18));
  else if (below) o.push(arrow(lx + 24, ly - 28, mx + rx * 0.6, my + ry * 0.75, 16));
  else o.push(arrow(lx + 24, ly + 38, mx + rx * 0.6, my - ry * 0.75, -16));

  const label = `${words.replace(/^./, m => m.toUpperCase())}: a map of ${fam.noun}s from lighter to deeper and cooler to warmer, with ${colors.map(c => c.name).join(' and ')} marked`;
  return `<svg class="map" viewBox="0 10 ${W} 356" role="img" aria-label="${label}">${o.join('')}</svg>`;
}

module.exports = { shadeMap, labToHex };
