// Copyright (c) 2025-2026 Constanza Schibber. All rights reserved. See LICENSE.
// ── Forgiving brand and shade search, shared by the dupe finder (app.jsx) and the red guide ──

// Lowercase without accents, with stylized letters spelled out, so the
// catalogue's spellings match plain typing: "$" reads as "s" ("fu$$y", "sa$$y"),
// "œ" as "oe" ("cœur"), "я" as "r" ("redяum"), full-width signs as normal
// ones ("hug＆kiss"), and dots between letters join them ("m·a·cximal",
// "re•mark•able", "k.i.s.s.i.n.g", "m.a.cximal"; a dot only after a single
// letter, since most are decimals like "teddy 2.0").
const foldSearch = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  .replace(/\$/g, 's').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/я/g, 'r')
  .replace(/(?<=[a-z])[·•](?=[a-z])/g, '')
  .replace(/\b[a-z](?:\.[a-z]\b)*\.(?=[a-z])/g, m => m.replace(/\./g, ''));

// Lowercase with accents, spaces and punctuation removed, for forgiving search.
const normSearch = s => foldSearch(s).replace(/[^a-z0-9]/g, '');

// Fewest typing slips (wrong, missing, extra or swapped letter) to turn `q`
// into the start of `key`, so "jefr" is 1 away from "jeffreestar"; with
// `whole`, into all of `key`. Gives up (Infinity) once it's past `max`, so
// scanning every shade stays quick.
function typoDistance(q, key, whole = false, max = Infinity) {
  if (whole && Math.abs(q.length - key.length) > max) return Infinity;
  // A start of `key` longer than this is already more than `max` away
  const n = whole ? key.length : Math.min(key.length, q.length + max);
  let prev2 = null, prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= n; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (q[i - 1] === key[j - 1] ? 0 : 1));
      if (prev2 && j > 1 && q[i - 1] === key[j - 2] && q[i - 2] === key[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row.push(d);
      if (d < low) low = d;
    }
    if (low > max) return Infinity;
    prev2 = prev; prev = row;
  }
  return whole ? prev[n] : Math.min(...prev);
}
// Slips allowed in a search that matches nothing as typed: none under 4
// letters, one ("rimmell", "naes"), or two from 6 letters ("limectim").
const typoLimit = q => q.length < 4 ? -1 : q.length >= 6 ? 2 : 1;

// Other names people search a brand by (old names, initials, founders, full
// names), keyed by the catalogue's brand name. "&" also matches "and" without
// being listed here.
const BRAND_ALIASES = {
  'kvd beauty': ['kat von d', 'kvd vegan beauty'],
  'yves saint laurent': ['ysl', 'saint laurent'],
  'armani beauty': ['giorgio armani'],
  'anastasia beverly hills': ['abh'],
  'make up for ever': ['mufe'],
  'dior': ['christian dior'],
  'pat mcgrath labs': ['pmg'],
  'kylie cosmetics': ['kylie jenner'],
  'kkw beauty': ['kim kardashian'],
  'skkn by kim': ['kim kardashian'],
  'r.e.m. beauty': ['ariana grande'],
  'maybelline': ['maybelline new york'],
  'nyx professional makeup': ['nyx cosmetics'],
  'l oreal': ['loreal paris'],
  'rare beauty': ['selena gomez'],
  'haus labs': ['lady gaga'],
  'prada': ['prada beauty'],
};
const brandAliases = b => [...(BRAND_ALIASES[b] || []), ...(b.includes('&') ? [b.replace(/&/g, ' and ')] : [])].map(normSearch);

// ── Display names, shared by the app, the guides and the dupe pages ──────────
// The catalogue stores brands, shades and product names in lowercase; these
// write them the same way everywhere they're shown. Search and saved keys keep
// the stored name.

// Brands whose names plain title-casing gets wrong, keyed by the catalogue's name
const BRAND_NAMES = {
  'mac cosmetics':'MAC', 'l.a. colors':'L.A. Colors', 'l.a. girl':'L.A. Girl', 'nars':'NARS', 'nyx':'NYX', 'nyx professional makeup':'NYX Professional Makeup', 'l oreal':"L'Oréal",
  'lancome':'Lancôme', 'estee lauder':'Estée Lauder', 'hermes':'Hermès', 'e.l.f. cosmetics':'e.l.f.', 'e l f':'e.l.f.',
  'fenty beauty by rihanna':'Fenty Beauty', 'covergirl':'CoverGirl', 'colourpop':'ColourPop', 'kvd beauty':'KVD Beauty',
  'rms beauty':'RMS Beauty', 'bh cosmetics':'BH Cosmetics', 'it cosmetics':'IT Cosmetics', 'pat mcgrath labs':'Pat McGrath Labs',
  '3ce':'3CE', 'dhc':'DHC', 'mua cosmetics':'MUA Cosmetics', 'mua makeup academy':'MUA Makeup Academy', 'lys beauty':'LYS Beauty', 'pyt beauty':'PYT Beauty',
  'rom&nd':'rom&nd', 'rom nd':'rom&nd', 'yves saint laurent':'Yves Saint Laurent', 'bareminerals':'bareMinerals',
  'cle de peau beaute':'Clé de Peau Beauté', 'tonymoly':'TonyMoly', 'olehenriksen':'Olehenriksen',
  'ctzn cosmetics':'CTZN Cosmetics', 'xx revolution':'XX Revolution', 'cover fx':'Cover FX', 'kkw beauty':'KKW Beauty',
  'lh cosmetics':'LH Cosmetics', 'perricone md':'Perricone MD', 'skkn by kim':'SKKN by Kim', 'w3ll people':'W3LL People',
  'w7':'W7', 'hnb cosmetics':'HNB Cosmetics', 'blk cosmetics':'BLK Cosmetics', 'rmk':'RMK', 'j.cat beauty':'J.Cat Beauty',
  'kjh brand by katie jane hughes':'KJH Brand by Katie Jane Hughes', 'r.e.m. beauty':'r.e.m. beauty', 'make up for ever':'Make Up For Ever',
};
// Words in shade and product names with a fixed spelling: "ysl loveshine" → "YSL Loveshine", "ph lip balm" → "pH Lip Balm"
const NAME_WORDS = {
  spf:'SPF', hd:'HD', xl:'XL', xxl:'XXL', ysl:'YSL', nyx:'NYX', nars:'NARS', blk:'BLK', pdrn:'PDRN', bh:'BH', cc:'CC', bb:'BB', bbf:'BBF',
  mvp:'MVP', bff:'BFF', vip:'VIP', xoxo:'XOXO', fx:'FX', uv:'UV', ph:'pH', ii:'II', iii:'III', iv:'IV',
};
const NAME_WORD_RE = new RegExp(`(^|[^a-z0-9])(${Object.keys(NAME_WORDS).join('|')})(?=[^a-z0-9]|$)`, 'gi');
// First letter of each word in capitals: "ruby woo" → "Ruby Woo", "kiss 'n' tell" → "Kiss 'n' Tell"
const titleCase = s => (s || '')
  .replace(/(^|[\s\-/(])([a-zà-ÿ])/g, (m, pre, ch) => pre + ch.toUpperCase())
  .replace(NAME_WORD_RE, (m, pre, w) => pre + NAME_WORDS[w.toLowerCase()])
  .replace(/m·a·c/gi, 'M·A·C'); // "m·a·cximal" → "M·A·Cximal": the dots aren't word gaps
// Small joining words stay lowercase: "Makeup by Mario", "Dose of Colors"
const brandName = b => BRAND_NAMES[(b || '').toLowerCase()] || titleCase(b).replace(/(\s)(Of|By|De|And|The|For)(?=\s)/g, (m, space, w) => space + w.toLowerCase());

// ── Shade search, shared by the dupe finder (app.jsx) and the red guide ──────
// Shade names keep their word gaps, so a search can't join two words ("colorbar"
// shouldn't match "lip color | bare it all").
const normShade = s => foldSearch(s).replace(/[^a-z0-9]+/g, ' ').trim();
// How close `q` comes to a name, given the name from each word on ("tilbury"
// for "charlotte tilbury"); a match from a later word ranks after the start
// and is allowed one slip ("dior mysti" for "737 mystere", but not "colorbar"
// for "multi-colored reflects"). Infinity when none is within `max`.
const typoScore = (q, tails, max) => Math.min(...tails.map((t, i) => {
  const d = typoDistance(q, t, false, max);
  return d <= (i ? Math.min(max, 1) : max) ? d + (i ? 0.5 : 0) : Infinity;
}));
// (not from a one-letter word: "it's personal" isn't "super" with a slip)
const wordTails = s => {
  const words = s.split(/\s+/);
  return words.map((w, i) => i && w.length < 2 ? '' : normSearch(words.slice(i).join(' '))).filter(Boolean);
};
// Words people add around a shade name ("armani lip power in shade 104")
const SHADE_FILLER = new Set(['lipstick', 'lip', 'in', 'shade', 'the', 'dupe']);
// Every word of `rest` appears in `full` (product line and shade, normShade'd)
// in any order, so "naughty plum 045" finds "045 naughty plum" and "rouge coco"
// finds the Rouge Coco line. The last word only has to start a word, for
// searches still being typed ("dior addi").
const wordsHit = (rest, full) => {
  const all = rest.split(' ').filter(Boolean);
  const words = all.some(w => !SHADE_FILLER.has(w)) ? all.filter(w => !SHADE_FILLER.has(w)) : all;
  if (!words.length) return false;
  const have = full.split(' ');
  return words.every((w, i) => i === words.length - 1 ? have.some(h => h.startsWith(w)) : have.includes(w));
};

// Puts back the spaces missing from a search: signs typed in their place
// ("revlon+super+lustrous+674", "mac/ruby woo", and hyphens when there are no
// spaces at all, "mac-ruby-woo"), and a number typed right after a word
// ("maybelline190", "dior#999"). Color codes and shade codes stay whole: ones
// in the catalogue ("cls607", also half typed), and any that starts with a few
// letters that aren't a word there ("mals01").
function spaceSearch(query, { codes, wordSet }) {
  const text = query.trim();
  if (/^#?[0-9a-f]{6}$/i.test(text)) return text;
  return (/\s/.test(text) ? text : text.replace(/[-–—]+/g, ' ')).replace(/[+_/|\\,;:]+/g, ' ')
    .split(/\s+/).filter(Boolean)
    .map(w => {
      const typed = normSearch(w);
      if (codes.some(c => c.startsWith(typed))) return w;
      return w.replace(/(\p{L}{3,})[#-]?(?=\d)/u, (m, letters) => letters.length >= 5 || wordSet.has(normSearch(letters)) ? `${letters} ` : m);
    }).join(' ');
}

// What the searches below read, built once per catalogue (products with brand,
// product and shade). `heads` are the ways a brand can start a brand + shade
// search: its first word (3+ letters, or the whole name: "w7"), first two
// words and so on ("pat mcgrath"), or an alias.
function shadeSearchIndex(products) {
  const brands = [...new Set(products.map(p => p.brand))].sort((a, b) => a.localeCompare(b));
  const brandCounts = {};
  for (const p of products) brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
  const brandKeys = brands.map(b => {
    const words = b.split(' '), aliases = brandAliases(b);
    const heads = [...words.map((_, i) => normSearch(words.slice(0, i + 1).join(' '))).filter((h, i) => h && (i > 0 || h.length >= 3 || words.length === 1)), ...aliases];
    return { b, key: normSearch(b), aliases, heads, tails: [...wordTails(b), ...aliases] };
  });
  const shadeIndex = products.map(p => ({ p, key: normShade(p.shade), full: normShade(`${p.product || ''} ${p.shade}`), tails: wordTails(normShade(p.shade)) }));
  // Products by exact shade name, with and without its numbers ("99 pirate", "pirate")
  const shadeNames = new Map();
  for (const x of shadeIndex) {
    const letters = x.key.split(' ').filter(w => !/^\d+$/.test(w)).join(' ');
    for (const name of new Set([x.key, letters])) {
      if (!name) continue;
      if (!shadeNames.has(name)) shadeNames.set(name, []);
      shadeNames.get(name).push(x);
    }
  }
  // Words that are letters then a number ("cls607", "spf15"), which spaceSearch leaves whole
  const wordSet = new Set(brandKeys.flatMap(x => x.heads));
  for (const x of shadeIndex) for (const w of x.full.split(' ')) wordSet.add(w);
  const codes = [...wordSet].filter(w => /[a-z]{3}\d/.test(w));
  return { brands, brandCounts, brandKeys, shadeIndex, shadeNames, wordSet, codes };
}

// Shades several brands use that people search for meaning one brand's: that
// brand is listed first. Other shared names go alphabetically by brand.
const SHADE_FIRST_BRAND = { 'ruby woo': 'mac cosmetics' };
// By shade name, then brand
const byShade = (a, b) => {
  const first = SHADE_FIRST_BRAND[a.shade];
  return a.shade.localeCompare(b.shade) || (first ? (b.brand === first) - (a.brand === first) : 0) || a.brand.localeCompare(b.brand);
};

// Shades in the order a search for `rest` names them: the whole name first
// ("bare" before "almost bare"), then names that start with it, then the rest,
// each by shade name. Numbers before a name don't count ("105 le nude" starts
// with "le nude").
const byTyped = rest => {
  const rank = ({ key }) => {
    const letters = key.replace(/^(\S*\d\S*\s)+/, '');
    return key === rest || letters === rest ? 0 : key.startsWith(rest) || letters.startsWith(rest) ? 1 : 2;
  };
  return (a, b) => rank(a) - rank(b) || byShade(a.p, b.p);
};

// Shades `q` is a typo or two away from, closest first
function nearShades(q, items) {
  const max = typoLimit(q), near = [];
  if (max < 0) return near;
  for (const { p, tails } of items) {
    const d = typoScore(q, tails, max);
    if (d < Infinity) near.push({ p, d });
  }
  return near.sort((x, y) => x.d - y.d || byShade(x.p, y.p))
    .slice(0, 40).map(x => x.p);
}

// Words that describe a lipstick rather than name its shade ("999 matte")
const SHADE_GENERIC = new Set([...SHADE_FILLER, 'matte', 'satin', 'satiny', 'velvet', 'metallic', 'cream', 'creamy', 'creme', 'gloss', 'glossy',
  'sheer', 'shimmer', 'shine', 'liquid', 'finish', 'color', 'colour', 'balm', 'stain', 'limited', 'edition', 'new', 'mini', 'refill']);
// One-word names too common to list on their own when other words don't match
const SHADE_COMMON = new Set(['red', 'pink', 'nude', 'rose', 'beige', 'brown', 'coral', 'natural', 'honey', 'bare', 'be', 'berry', 'plum',
  'peach', 'orange', 'purple', 'mauve', 'black', 'white', 'clear', 'cocoa', 'kiss', 'paris', 'love', 'me', 'my', 'a', 'no', 'and', 'of', 'de', 'n', 's']);
// Shades among `items` (one or more brands) whose own name is fully typed in
// `words`, whatever else was typed: "creamy lip color blue raspberry 5" finds
// "blue raspberry". Numbers in a name are optional ("pirate" finds "99
// pirate") unless they are the whole name ("999"). The other words set the
// order: rarer words in the brand count more.
function looseShades(words, items) {
  const want = new Set(normShade(words.join(' ')).split(' ').filter(w => w && !SHADE_FILLER.has(w)));
  if (want.size < 2) return [];
  const uses = {}, hits = [];
  for (const { p, key, full } of items) {
    const have = new Set(full.split(' '));
    const matched = [...want].filter(w => have.has(w));
    for (const w of matched) uses[w] = (uses[w] || 0) + 1;
    if (!matched.length) continue;
    const brand = normShade(p.brand).split(' ');
    const own = [...new Set(key.split(' '))].filter(w => !SHADE_GENERIC.has(w) && !brand.includes(w));
    const letters = own.filter(w => !/^\d+$/.test(w));
    const name = letters.length ? letters : own.filter(w => w.length > 1);
    if (!name.length || !name.every(w => want.has(w))) continue;
    if (name.length === 1 && SHADE_COMMON.has(name[0])) continue;
    hits.push({ p, name, matched, unmatched: have.size - matched.length });
  }
  // Drop "raspberry" when "blue raspberry" was found
  const names = [...new Map(hits.map(h => [h.name.join(' '), h.name])).values()];
  const best = hits.filter(h => !names.some(n => n.length > h.name.length && h.name.every(w => n.includes(w))));
  for (const h of best) h.score = h.matched.reduce((t, w) => t + Math.log(1 + items.length / uses[w]), 0);
  return best.sort((x, y) => y.score - x.score || x.unmatched - y.unmatched || x.p.shade.localeCompare(y.p.shade))
    .slice(0, 40).map(h => h.p);
}

// Brands a search names. Ignores case, accents, spaces and punctuation, so
// "smash box", "loreal" and "elf" still find their brands; other names ("ysl")
// count too.
function matchBrands(query, { brandKeys, brandCounts }) {
  const q = normSearch(query);
  if (!q) return [];
  const starts = [], incl = [];
  for (const { b, key, aliases } of brandKeys) {
    if (key.startsWith(q) || aliases.some(a => a.startsWith(q))) starts.push(b);
    else if (key.includes(q)) incl.push(b);
  }
  if (starts.length || incl.length || q.length < 4) return [...starts, ...incl].slice(0, 12);
  // Nothing matches as typed: list brands a typo or two away, then bigger brands first
  const max = typoLimit(q);
  const near = [];
  for (const { b, tails } of brandKeys) {
    const d = typoScore(q, tails, max);
    if (d < Infinity) near.push({ b, d });
  }
  return near.sort((x, y) => x.d - y.d || brandCounts[y.b] - brandCounts[x.b]).slice(0, 5).map(x => x.b);
}

// Shades a search for one lipstick names: "mac ruby woo" (a brand, or its first word, then a
// shade) lists that brand's shades; a shade name on its own ("pillow talk")
// lists that shade across brands. The brand can also come last ("rebel mac"),
// and may be cut short ("lilac revl"), listed after shades named by the whole
// search. When neither matches as typed and no
// brand does either (`brandMatches`, from matchBrands), typos are allowed in
// both parts ("nars gols", "rimmel's 136 balistic"). The shade part can also
// name the product line ("dior addict") or put the words in another order
// ("revlon naughty plum 045"). When none of that matches, a brand anywhere in
// the search plus a shade's full name is enough (looseShades; `noExtra` skips it). A brand found with no shade to match gives
// { route: 'brand_only' } and an empty list. Otherwise { route, list }, or null.
function findOneShade(query, { brandKeys, brandCounts, shadeIndex }, brandMatches, noExtra = false) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // Brand found with no shade to match: as typed, and with typos allowed
  const missed = { exact: null, typos: null };
  const brandShade = (typos, brandLast) => {
    for (let k = words.length - 1; k >= 1; k--) {
      const brandWords = brandLast ? words.slice(words.length - k) : words.slice(0, k);
      const shadeWords = brandLast ? words.slice(0, words.length - k) : words.slice(k);
      const head = normSearch(brandWords.join(' '));
      const rest = normShade(shadeWords.join(' '));
      if (!rest) continue;
      const heads = brandKeys.filter(x => x.heads.includes(head));
      const hit = new Set(heads.map(x => x.b));
      // A brand typed last may still be being typed ("lilac revl", "mulberry
      // cover" for CoverGirl as well as Cover FX)
      if (brandLast && !typos && head.length >= 3) {
        for (const x of brandKeys) {
          if (x.heads.some(n => n.startsWith(head)) || x.key.startsWith(head)) hit.add(x.b);
        }
      }
      // Only part of a brand's name typed ("velvet" for Velvet Concepts)
      const partial = !heads.some(x => x.key === head || x.aliases.includes(head));
      if (typos && !hit.size) {
        const max = typoLimit(head);
        for (const x of brandKeys) {
          if (x.heads.some(n => typoDistance(head, n, true, max) <= max)) hit.add(x.b);
        }
      }
      if (!hit.size) continue;
      const items = shadeIndex.filter(x => hit.has(x.p.brand));
      // The shade typed starts a word of the name ("te" isn't "noisette");
      // inside a word only for 3+ letters when nothing starts with it
      const wordStart = items.filter(x => ` ${x.key}`.includes(` ${rest}`));
      const inShade = wordStart.length || rest.length < 3 ? wordStart : items.filter(x => x.key.includes(rest));
      const shown = new Set(inShade);
      const inWords = items.filter(x => !shown.has(x) && wordsHit(rest, x.full));
      let list = [...inShade.sort(byTyped(rest)).map(x => x.p), ...inWords.map(x => x.p).sort(byShade)].slice(0, 40);
      // (`guess`: the shade is only a typo or two from what was typed)
      const guess = typos && !list.length;
      if (guess) list = nearShades(normSearch(rest), items);
      // Part of a brand's name that also starts a shade name ("velvet te" is
      // Velvet Teddy as well as Velvet Concepts): those shades first
      if (list.length && partial && !typos && !brandLast) {
        const q = normShade(words.join(' '));
        const starts = [], within = [];
        for (const x of shadeIndex) {
          if (x.key.startsWith(q)) starts.push(x.p);
          else if (` ${x.key}`.includes(` ${q}`)) within.push(x.p);
        }
        if (starts.length || within.length) return { route: 'shade', list: [...new Set([...starts.sort(byShade), ...within.sort(byShade), ...list])].slice(0, 40) };
      }
      if (list.length) return { route: 'brand_shade', list, ...(guess ? { guess } : {}) };
      const tier = typos ? 'typos' : 'exact';
      if (!missed[tier] && !brandLast) {
        const brand = [...hit].sort((a, b) => brandCounts[b] - brandCounts[a])[0];
        missed[tier] = { route: 'brand_only', brand, rest: shadeWords.join(' '), list: [] };
      }
    }
    return null;
  };
  // Extra words ("dior 999 forever matte"), tried once nothing else matches
  const extraWords = () => {
    if (noExtra) return null;
    for (let k = words.length - 1; k >= 1; k--) {
      for (let at = 0; at + k <= words.length; at++) {
        const head = normSearch(words.slice(at, at + k).join(' '));
        const hit = new Set(brandKeys.filter(x => x.heads.includes(head)).map(x => x.b));
        if (!hit.size) continue;
        const loose = looseShades([...words.slice(0, at), ...words.slice(at + k)], shadeIndex.filter(x => hit.has(x.p.brand)));
        if (loose.length) return { route: 'brand_shade', list: loose };
      }
    }
    return null;
  };
  const exact = brandShade(false, false);
  if (exact) return exact;
  const q = normShade(query);
  if (q.length < 3) return null;
  const starts = [], incl = [];
  for (const { p, key } of shadeIndex) {
    if (key.startsWith(q)) starts.push(p);
    else if (key.includes(q)) incl.push(p);
  }
  // A product line without its brand ("kiss kiss", "afterglow lip balm"): every
  // word in the product line and shade, in any order, listed after shade names
  const named = new Set([...starts, ...incl]);
  // (the words as typed, together, first: "kiss kiss" before "shoko kiss")
  const lineHits = q.includes(' ') || q.length >= 5 ? shadeIndex.filter(x => !named.has(x.p) && wordsHit(q, x.full)) : [];
  const phrase = lineHits.filter(x => ` ${x.full} `.includes(` ${q}`));
  // A shade then its brand ("rebel mac", "lilac revl") comes after the words
  // as typed in a name and before words scattered through one ("force nat" is
  // Natasha Denona's Force before Bobbi Brown's Force of Nature)
  const last = brandShade(false, true)?.list || [];
  const shown = [...starts.sort(byShade), ...incl.sort(byShade), ...phrase.map(x => x.p).sort(byShade)];
  const list = [...new Set([...shown, ...last, ...lineHits.filter(x => !phrase.includes(x)).map(x => x.p).sort(byShade)])].slice(0, 40);
  if (list.length) return { route: named.size ? 'shade' : shown.length || !last.length ? 'line' : 'brand_shade', list };
  // Shade numbers differ between markets and retailers ("174 nu insouciant" is
  // "nu insouciant" here): try again without words that have digits in them
  const noNumbers = words.filter(w => !/\d/.test(w));
  // (not when only a brand is left: "maybelline 190" isn't every product with
  // "maybelline" in its name)
  const onlyBrand = brandKeys.some(x => x.heads.includes(normSearch(noNumbers.join(' '))));
  if (!onlyBrand && noNumbers.length && noNumbers.length < words.length && noNumbers.some(w => w.replace(/[^a-z]/g, '').length >= 3)) {
    const again = findOneShade(noNumbers.join(' '), { brandKeys, brandCounts, shadeIndex }, brandMatches, true);
    if (again?.list.length) return again;
  }
  if (brandMatches.length) return extraWords();
  const near = brandShade(true, false) || brandShade(true, true);
  if (near) return near;
  const extra = extraWords();
  if (extra) return extra;
  // A brand typed as such but none of its shades: say so rather than guess
  // shades of other brands from the whole search. A brand only found with
  // typos ("pillow" for Mellow) comes after that guess.
  if (missed.exact) return missed.exact;
  const nearList = nearShades(normSearch(query), shadeIndex);
  return nearList.length ? { route: 'shade', list: nearList, guess: true } : missed.typos;
}

// Words of a request rather than a lipstick ("lipstick like pillow talk"); each
// is also a shade or starts a brand's name, so on its own it names neither
const REQUEST_WORDS = new Set([...SHADE_FILLER, 'like', 'for', 'similar', 'best', 'cheap', 'cheaper', 'price', 'buy', 'find', 'please', 'the', 'what', 'where', 'want', 'need', 'same', 'look', 'looks']);

// The brands and full shade names typed anywhere in a search, longest first at
// each word: "mac ruby woo dior 999" gives mac, ruby woo, dior, 999
function searchMentions(query, { brandKeys, brandCounts, shadeNames }) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = [];
  for (let at = 0; at < words.length;) {
    let hit = null;
    for (let k = Math.min(words.length - at, 6); k >= 1 && !hit; k--) {
      const typed = words.slice(at, at + k).join(' ');
      const head = normSearch(typed), name = normShade(typed);
      if (k === 1 && REQUEST_WORDS.has(name)) continue;
      const brands = brandKeys.filter(x => x.heads.includes(head)).sort((x, y) => brandCounts[y.b] - brandCounts[x.b]);
      const items = shadeNames.get(name);
      const number = /^\d+$/.test(name);
      const usable = items && (name.includes(' ') || (name.length >= 3 && !SHADE_GENERIC.has(name) && !SHADE_COMMON.has(name)));
      // A word that is both goes to the brand when it's the brand's whole name
      const whole = brands.some(x => x.key === head || x.aliases.includes(head));
      if (brands.length && (whole || !usable)) hit = { brands: brands.map(x => x.b), k };
      else if (usable) hit = { name, number, items, k };
    }
    if (hit) found.push(hit);
    at += hit ? hit.k : 1;
  }
  // A number just before a name is part of it ("174 nu insouciant")
  return found.filter((m, i) => !(m.number && found[i + 1]?.name && !found[i + 1].number));
}

// Shades a search names, as { route, list, brands }, or null. Most searches
// name one lipstick (findOneShade). When one names more than that finds, because
// it holds two lipsticks ("ruby woo pillow talk") or a brand that doesn't make
// the shade ("999 chanel"), all of them are listed: each shade from the brands
// typed, or from every brand when none of those make it. `brands` are the
// typed ones with no shade in the list, to offer for browsing.
// Words that name nothing are ignored ("rebel for my wedding").
function findShades(typedQuery, index, brandMatches) {
  // No lipstick has "dupe" in its name, and the word upsets the order of results
  const spaced = spaceSearch(typedQuery, index);
  const query = spaced.replace(/(^|\s)dupes?(?=\s|$)/gi, ' ').trim() || spaced;
  if (spaced !== typedQuery.trim()) brandMatches = matchBrands(spaced, index);
  const one = findOneShade(query, index, brandMatches);
  // Nothing at all: the first word may be a brand (5+ letters) run into the
  // next word ("covergirloutstain", "revlonimo")
  if (!one && !brandMatches.length) {
    const [, start, rest] = query.toLowerCase().match(/^(\S+)(.*)$/) || [];
    const head = index.brandKeys.flatMap(x => x.heads).filter(h => h.length >= 5 && start?.length > h.length && start.startsWith(h))
      .sort((a, b) => b.length - a.length)[0];
    if (head) return findShades(`${head} ${start.slice(head.length)}${rest}`, index, []);
  }
  // A lipstick with every word typed is the one meant: product names can hold
  // words that are also shades or brands ("soft matte lipstick m94")
  const all = normShade(query).split(' ');
  if (one?.list.some(p => {
    const have = new Set(normShade(`${p.brand} ${p.product || ''} ${p.shade}`).split(' '));
    return all.every(w => have.has(w));
  })) return one;
  const mentions = searchMentions(query, index);
  if (!mentions.some(m => m.name) || (mentions.length < 2 && one?.list.length)) return one;
  const typedBrands = new Set(mentions.flatMap(m => m.brands || []));
  // Only a brand is left once the numbers are dropped ("999 chanel"): what
  // was found is any product with the brand in its name, so leave it out
  const left = normSearch(query.split(/\s+/).filter(w => !/\d/.test(w)).join(' '));
  const brandLeft = index.brandKeys.some(x => x.heads.includes(left));
  const numbers = mentions.filter(m => m.number);
  const fullOf = p => ` ${normShade(`${p.product || ''} ${p.shade}`)} `;
  let first = one?.list || [];
  // (a number only has to start a word: "valentino 104" is its "104r rosa carezza")
  if (brandLeft && numbers.length && !first.some(p => numbers.some(m => fullOf(p).includes(` ${m.name}`)))) first = [];
  // A guess that leaves out the brand typed ("pillow talk mac"): use the names as typed
  if (typedBrands.size && !first.some(p => typedBrands.has(p.brand))) first = [];
  // What the search for one lipstick already covers
  const texts = first.map(fullOf);
  const missing = mentions.filter(m => m.name && !texts.some(t => m.name.split(' ').every(w => t.includes(m.number ? ` ${w}` : ` ${w} `))));
  if (!missing.length) return one;
  const groups = [];
  for (const m of missing) {
    const own = m.items.filter(x => typedBrands.has(x.p.brand));
    groups.push((own.length ? own : m.items).map(x => x.p).sort(byShade));
  }
  // When the brand typed doesn't make a shade by the name typed, other brands'
  // shades of that name come before a typo guess among its own ("mac touch":
  // other brands' Touch before MAC's Devoted to Chili)
  if (first.length) one?.guess && typedBrands.size ? groups.push(first) : groups.unshift(first);
  // The first three of each, so every lipstick typed shows without scrolling
  const list = [...new Set([...groups.flatMap(g => g.slice(0, 3)), ...groups.flatMap(g => g.slice(3))])].slice(0, 40);
  const listed = new Set(list.map(p => p.brand));
  const brands = mentions.filter(m => m.brands && !m.brands.some(b => listed.has(b))).map(m => m.brands[0]);
  return { route: 'several', list, brands: [...new Set(brands)] };
}
