// The shade landing pages at /shades/<slug>/ (build-shade-pages.js writes them).
// Each page covers one or more wheel colors (names as in LIPSTICK_DATA in lipstick-utils.js)
// and lists the lipsticks nearest those colors. The page's name is the one people search for;
// the wheel keeps its own names. A wheel color can be on one page only.
//   name   the H1 and the start of the title, in sentence case: the phrase people search most
//   more   a second searched phrase for the end of the title, plural ("Orange-Reds"); "Across Brands" if none
//   aka    another name for the color, in brackets in the description (dropped if it makes it too long)
//   desc   how the description names the color, if not the name ("pale nude pink")
//   known  one to four well-known lipsticks in this color (only ones people know by name): [shown as, brand, part of the shade name], as in the
//          catalogue. Named in the description and shown at the top of the page, so each must be on the page.
//   intro  a sentence or two under the H1
//   split  for a page with two wheel colors: a sentence on how they differ, and a word or two for each
//          (shown beside its swatch and on its links)
const PAGES = [
  // Red
  { slug: 'bright-orange-red', family: 'Red', colors: ['Poppy', 'Vermilion'], name: 'Bright orange-red',
    split: ["Both shades belong to the bright orange-red family, but they have noticeably different orange-to-red balances. We keep them separate so you can find the particular kind of orange-red you're looking for.",
      { Poppy: 'More orange, slightly lighter', Vermilion: 'More red, deeper and more vivid' }],
    known: [['MAC Lady Danger', 'mac cosmetics', 'lady danger'], ['Revlon Fire & Ice', 'revlon', 'fire & ice'], ['YSL Le Orange', 'yves saint laurent', 'le orange']],
    intro: 'A vivid, warm red-orange family, ranging from more orange-leaning shades to brighter, redder tones.' },
  { slug: 'bright-red', family: 'Red', colors: ['Signal Red'], name: 'Bright red',
    known: [['Revlon Really Red', 'revlon', 'really red'], ['Dior Red Smile', 'dior', 'red smile']],
    intro: 'A light, vivid red with no orange or blue lean.' },
  { slug: 'bright-cool-red', family: 'Red', colors: ['Raspberry Red'], name: 'Bright cool red', more: 'Raspberry Reds', aka: 'raspberry',
    known: [['MAC All Fired Up', 'mac cosmetics', 'all fired up'], ['Revlon Electric Melon', 'revlon', 'electric melon'], ['Dior Rouge Rose', 'dior', 'rouge rose']],
    intro: 'A bright, vivid red with a blue lean.' },
  { slug: 'true-red', family: 'Red', colors: ['Classic Red', 'Ruby'], name: 'True red', more: 'Classic Reds', aka: 'classic red, not orange or blue',
    split: ["Both shades belong to the true red family, but they have noticeably different depths. We keep them separate so you can find the particular kind of true red you're looking for.",
      { 'Classic Red': 'Brighter, slightly cooler', Ruby: 'Deeper, slightly warmer' }],
    known: [['Dior 999', 'dior', '999'], ['MAC Russian Red', 'mac cosmetics', 'russian red'], ['NARS Dragon Girl', 'nars', 'dragon girl']],
    intro: 'A balanced red family, neither orange nor blue, ranging from brighter classic reds to deeper, richer tones.' },
  { slug: 'warm-red', family: 'Red', colors: ['Tomato'], name: 'Warm red', more: 'Orange-Reds', aka: 'medium orange-red',
    known: [['MAC Chili', 'mac cosmetics', 'chili'], ['Dior Fahrenheit', 'dior', 'fahrenheit']],
    intro: 'A medium red with an orange lean.' },
  { slug: 'cherry-red', family: 'Red', colors: ['Cherry'], name: 'Medium cool red', more: 'Cherry Reds', aka: 'cherry red',
    known: [['Revlon Cherries in the Snow', 'revlon', 'cherries in the snow'], ['Maybelline Ruler', 'maybelline', 'ruler']],
    intro: 'A medium red with a blue lean, a little muted, often called cherry red.' },
  { slug: 'deep-red', family: 'Red', colors: ['Scarlet'], name: 'Deep red',
    known: [['Chanel Ever Red', 'chanel', 'ever red'], ['Maybelline Rich Ruby', 'maybelline', 'rich ruby'], ["L'Oréal Le Rouge Paris", 'l oreal', 'le rouge paris']],
    intro: 'A deep, saturated red with no orange or blue lean.' },
  { slug: 'oxblood', family: 'Red', colors: ['Oxblood'], name: 'Deep muted red', more: 'Oxblood Reds', aka: 'oxblood',
    known: [['MAC Dubonnet', 'mac cosmetics', 'dubonnet'], ['Charlotte Tilbury Red Carpet Red', 'charlotte tilbury', 'red carpet red'], ['Dior Red Shock', 'dior', 'red shock']],
    intro: 'A deep, muted red with a slight brown lean, often called oxblood.' },
  { slug: 'black-cherry', family: 'Red', colors: ['Black Cherry'], name: 'Deep cool red', more: 'Black Cherry Reds', aka: 'black cherry',
    known: [['Charlotte Tilbury Love Liberty', 'charlotte tilbury', 'love liberty']],
    intro: 'A deep red with a blue lean, often called black cherry.' },
  { slug: 'brick-red', family: 'Red', colors: ['Brick'], name: 'Deep warm red', more: 'Brick Reds', aka: 'brick red',
    known: [['MAC Paramount', 'mac cosmetics', 'paramount'], ["Charlotte Tilbury So 90's", 'charlotte tilbury', "so 90's"]],
    intro: 'A deep warm red with an orange-brown lean, often called brick red.' },
  // Pink
  { slug: 'nude-pink', family: 'Pink', colors: ['Ballet'], name: 'Nude pink', more: 'Light Nudes', desc: 'pale nude pink',
    known: [['MAC Oyster Girl', 'mac cosmetics', 'oyster girl'], ['Charlotte Tilbury Crystal Happikiss', 'charlotte tilbury', 'crystal happikiss'], ['Dior Diornatural', 'dior', 'diornatural']],
    intro: 'A very light, muted pink with a beige lean.' },
  { slug: 'lilac-pink', family: 'Pink', colors: ['Lilac Pink'], name: 'Pale cool pink', more: 'Lilac Pinks', aka: 'lilac pink',
    known: [['Huda Beauty Baby Pink', 'huda beauty', 'baby pink'], ['Dior Pink Lilac', 'dior', 'pink lilac'], ['NARS Wishing Star', 'nars', 'wishing star']],
    intro: 'A very light pink with a cool, slightly purple lean, often called lilac pink.' },
  { slug: 'soft-pink', family: 'Pink', colors: ['Ballet Pink'], name: 'Soft pink', more: 'Baby Pinks', aka: 'baby pink',
    known: [['Fresh Peony', 'fresh', 'peony'], ['NYX Pale Pink', 'nyx professional makeup', 'pale pink'], ['Charlotte Tilbury Kim K.W', 'charlotte tilbury', 'kim k w']],
    intro: 'A very light, clear pink, neither warm nor cool, often called baby pink.' },
  { slug: 'light-pink', family: 'Pink', colors: ['Bright Pink'], name: 'Light pink',
    known: [['Revlon Gentlemen Prefer Pink', 'revlon', 'gentlemen prefer pink'], ["L'Oréal Rosy Utopia", 'l oreal', 'rosy utopia'], ['Pat McGrath Prima Donna', 'pat mcgrath labs', 'prima donna']],
    intro: 'A light, clear pink with more color than the palest pinks, neither warm nor cool.' },
  { slug: 'peachy-pink', family: 'Pink', colors: ['Peachy Pink'], name: 'Peachy pink', aka: 'light warm pink',
    known: [['MAC Angel', 'mac cosmetics', 'angel'], ['Charlotte Tilbury Pillow Talk', 'charlotte tilbury', 'pillow talk'], ['NARS Orgasm', 'nars', 'orgasm']],
    intro: 'A light pink with a warm, peach lean.' },
  { slug: 'rose-pink', family: 'Pink', colors: ['Rose'], name: 'Medium warm pink', more: 'Rose Pinks', aka: 'rose pink',
    known: [['Revlon Pink in the Afternoon', 'revlon', 'pink in the afternoon'], ['Clinique Peony Pop', 'clinique', 'peony pop'], ['e.l.f. Pinkies Up', 'e.l.f. cosmetics', 'pinkies up']],
    intro: 'A medium pink with a warm lean, often called rose pink.' },
  { slug: 'warm-pink', family: 'Pink', colors: ['Rosy Pink'], name: 'Soft warm pink',
    known: [['Dior Iconic Rose', 'dior', 'iconic rose'], ['Rare Beauty Confident', 'rare beauty', 'confident'], ['MAC Pink Peppermint', 'mac cosmetics', 'pink peppermint']],
    intro: 'A medium pink with a warm lean, a little muted.' },
  { slug: 'classic-pink', family: 'Pink', colors: ['Classic Pink'], name: 'Classic pink', aka: 'medium neutral pink',
    known: [['Maybelline Kneehigh', 'maybelline', 'kneehigh'], ['Revlon Primrose', 'revlon', 'primrose'], ['MAC Love Child', 'mac cosmetics', 'love child']],
    intro: 'A medium pink, neither warm nor cool.' },
  { slug: 'hot-pink', family: 'Pink', colors: ['Hot Pink'], name: 'Hot pink', more: 'Bright Pinks', aka: 'bright pink',
    known: [['Dior Rose Blues', 'dior', 'rose blues'], ['MAC Lipstick Snob', 'mac cosmetics', 'lipstick snob'], ['MAC No Photos', 'mac cosmetics', 'no photos']],
    intro: 'A vivid, saturated pink, neither warm nor cool.' },
  { slug: 'dark-pink', family: 'Pink', colors: ['Deep Rose'], name: 'Deep warm pink', more: 'Deep Rose Pinks', aka: 'deep rose',
    known: [['Charlotte Tilbury Secret Salma', 'charlotte tilbury', 'secret salma'], ['Dior Rose Harpers', 'dior', 'rose harpers'], ['Maybelline Pink Wink', 'maybelline', 'pink wink']],
    intro: 'A deep pink with a warm lean, often called deep rose.' },
  { slug: 'magenta', family: 'Pink', colors: ['Magenta'], name: 'Magenta', more: 'Fuchsia Pinks', aka: 'fuchsia',
    known: [['MAC Flat Out Fabulous', 'mac cosmetics', 'flat out fabulous'], ['Revlon Wild Orchid', 'revlon', 'wild orchid'], ['Pat McGrath Extravaganza', 'pat mcgrath labs', 'extravaganza']],
    intro: 'A deep pink with a cool, purple lean.' },
  { slug: 'dusty-rose', family: 'Pink', colors: ['Faded Rose'], name: 'Muted warm pink', more: 'Dusty Roses', aka: 'dusty rose',
    known: [["MAC Thanks, It's MAC!", 'mac cosmetics', 'thanks its mac'], ['Dior Nude Look', 'dior', 'nude look'], ['Revlon Gut Instinct', 'revlon', 'gut instinct']],
    intro: 'A muted medium pink with a warm, brownish lean, often called dusty rose.' },
  { slug: 'mauve-pink', family: 'Pink', colors: ['Dusty Cedar'], name: 'Deep muted pink', more: 'Mauve Pinks', aka: 'mauve',
    known: [["L'Oréal Mica", 'l oreal', 'mica'], ['Dior Rose des Vents', 'dior', 'rose des vents'], ['MAC Mehr', 'mac cosmetics', 'mehr']],
    intro: 'A muted, medium-deep pink with a slight brown lean, often called mauve.' },
  // Black
  { slug: 'black', family: 'Black', colors: ['Onyx'], name: 'Black', desc: 'black and near-black',
    known: [['NYX Alien', 'nyx professional makeup', 'alien'], ['KVD Beauty Black Briar', 'kvd beauty', 'black briar'], ['Maybelline Explorer', 'maybelline', 'explorer']],
    intro: 'Black and near-black lipsticks.' },
];

// Pages that were renamed after going live: old slug → new. The old address gets a page that sends visitors on.
const MOVED = { 'deep-cool-red': 'black-cherry', 'dark-red': 'deep-red', 'baby-pink': 'soft-pink' };

const pageUrl = p => `/shades/${p.slug}/`;
// The page a wheel color is on, if any
const shadePageFor = wheelName => PAGES.find(p => p.colors.includes(wheelName)) || null;

{
  const slugs = new Set(), colors = new Set();
  for (const p of PAGES) {
    if (slugs.has(p.slug)) throw new Error(`shade-pages: slug "${p.slug}" is used twice`);
    slugs.add(p.slug);
    for (const c of p.colors) {
      if (colors.has(c)) throw new Error(`shade-pages: "${c}" is on two pages`);
      colors.add(c);
    }
    if (p.colors.length > 1 && !(p.split && p.colors.every(c => p.split[1][c]))) throw new Error(`shade-pages: "${p.slug}" has two colors, so it needs split`);
    if (!p.known || !p.known.length || p.known.length > 4) throw new Error(`shade-pages: "${p.slug}" needs one to four known lipsticks`);
  }
}

module.exports = { PAGES, MOVED, pageUrl, shadePageFor };
