// Copyright (c) 2025-2026 Constanza Schibber. All rights reserved. See LICENSE.
// Runs the dupe finder's search (search-utils.js) on a fixed list of queries
// and compares the first results with the ones saved in search-check.json, so
// a change to the search shows everything it changes, not just the case being
// fixed. `npm run search:check` compares; `-- --save` saves the current results
// (after checking the differences are the ones meant, or after the catalogue
// changed). Reads the catalogue file in data-build/.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readCatalogue } = require('./page-utils.js');

const { shadeSearchIndex, matchBrands, findShades } = vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, 'search-utils.js'), 'utf8') + '\n;({ shadeSearchIndex, matchBrands, findShades })', {});

// Searches people type, and ones the search's comments and fixes were written for
const QUERIES = [
  'velvet t', 'velvet te', 'velvet ted', 'velvet teddy', 'velvet concepts', 'velvet concepts n', 'velvet concepts t',
  'pillow ta', 'pillow talk', 'ruby w', 'ruby woo', 'lady d', 'dolce vi', 'mac ruby', 'mac ruby woo', 'mac rub',
  'nars gols', "rimmel's 136 balistic", 'dior addi', 'dior addict', 'dior 999', 'dior 999 forever matte',
  'revlon naughty plum 045', 'naughty plum 045', 'kiss kiss', 'afterglow lip balm', 'rouge coco', '999 chanel',
  'ruby woo pillow talk', 'mac ruby woo dior 999', 'pillow talk mac', 'rebel mac', 'rebel for my wedding',
  'lipstick like pillow talk', 'fenty fussy', 'm.a.cximal', '174 nu insouciant', 'pirate',
  'creamy lip color blue raspberry 5', 'soft matte lipstick m94', 'armani lip power in shade 104',
  'ysl', 'kat von d', 'smash box', 'loreal', 'elf', 'charlotte tilbury', 'charlotte tilbury pillow', 'tilbury',
  'colorbar', 'mac', 'nars', 'nars dolce vita', 'maybelline', 'maybelline super stay', 'fenty', 'red', 'nude',
  'pillow', 'velvet', 'teddy', 'whirl', 'mac whirl', 'mac velvet teddy', 'mac velvet', 'mac velvet te',
  'maybelline190', 'maybelline 190', 'dior999', 'loreal 703', 'revlon+super+lustrous+674', 'mac/ruby woo', 'mac-ruby-woo',
  'superstay190', 'covergirloutstain', 'cls607', 'nyx lippe mals01 rose',
];
const TOP = 5;

const products = readCatalogue();
const catalogue = fs.readFileSync(path.join(__dirname, 'supabase-data.js'), 'utf8').match(/CATALOGUE_FILE = '([^']+)'/)[1];
const index = shadeSearchIndex(products);
const run = q => {
  const brands = matchBrands(q, index);
  const found = findShades(q, index, brands);
  const shades = [...new Set((found?.list || []).map(p => `${p.brand} / ${p.shade}`))].slice(0, TOP);
  return { route: found?.route || null, brands: brands.slice(0, 3), shades };
};
const now = Object.fromEntries(QUERIES.map(q => [q, run(q)]));

const file = path.join(__dirname, 'search-check.json');
if (process.argv.includes('--save')) {
  fs.writeFileSync(file, JSON.stringify({ catalogue, results: now }, null, 1) + '\n');
  console.log(`Saved ${QUERIES.length} searches to search-check.json`);
  process.exit(0);
}
if (!fs.existsSync(file)) { console.log('No search-check.json yet: run with --save first'); process.exit(1); }
const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
if (saved.catalogue !== catalogue) console.log(`Note: saved with ${saved.catalogue}, now ${catalogue}; some changes may come from the catalogue\n`);
const show = r => `${r.route || 'nothing'}${r.brands.length ? ` [brands: ${r.brands.join(', ')}]` : ''}\n      ${r.shades.join('; ') || '(no shades)'}`;
let changed = 0;
for (const q of QUERIES) {
  const was = saved.results[q];
  if (was && JSON.stringify(was) === JSON.stringify(now[q])) continue;
  changed++;
  console.log(`"${q}"`);
  console.log(`  was ${was ? show(was) : '(new query)'}`);
  console.log(`  now ${show(now[q])}\n`);
}
console.log(changed ? `${changed} of ${QUERIES.length} searches changed` : `All ${QUERIES.length} searches unchanged`);
process.exit(changed ? 1 : 0);
