// Writes wheel-counts.json: how many catalogue lipsticks sit nearest to each wheel
// color. build-pages.js shows these on the color wheel page's shade cards, and build-shade-pages.js
// on the shade pages. Reads the catalogue file in data-build/ (readCatalogue in page-utils.js), the
// same one the live site loads. Run it after the catalogue or the wheel colors change:
//   npm run build:counts
// then `npm run build` so the page picks the counts up.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readCatalogue } = require('./page-utils');

// Color math and the wheel palette come straight from the site's own script
const utils = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, 'lipstick-utils.js'), 'utf8') + '\n;({ LIPSTICK_DATA, hexToLab, deltaE })', {});

(async () => {
  const labs = readCatalogue().map(p => p.lab);
  const colors = utils.LIPSTICK_DATA.map(c => ({ name: c.name, lab: utils.hexToLab(c.hex), count: 0 }));
  // Each lipstick counts toward the wheel color it sits nearest to
  for (const lab of labs) {
    let best = null, bestD = Infinity;
    for (const c of colors) { const d = utils.deltaE(c.lab, lab); if (d < bestD) { bestD = d; best = c; } }
    best.count++;
  }
  fs.writeFileSync(path.join(__dirname, 'wheel-counts.json'), JSON.stringify(Object.fromEntries(colors.map(c => [c.name, c.count])), null, 2) + '\n');
  console.log(`wrote wheel-counts.json (${colors.length} colors, ${labs.length.toLocaleString('en-US')} lipsticks)`);
})().catch(err => { console.error(err); process.exit(1); });
