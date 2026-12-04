// The shade landing pages at /shades/<slug>/ (build-shade-pages.js writes them).
// Each page covers one or more wheel colors (names as in LIPSTICK_DATA in lipstick-utils.js)
// and lists the lipsticks nearest those colors. The page's name is the one people search for;
// the wheel keeps its own names. A wheel color can be on one page only.
//   name   the H1 and the start of the title, in sentence case
//   also   a second way to say it, used in the title and description (optional)
//   intro  a sentence or two under the H1
const PAGES = [
  // Red
  { slug: 'bright-orange-red', family: 'Red', colors: ['Poppy', 'Vermilion'], name: 'Bright orange-red',
    intro: 'A vivid red with a strong orange lean. It reads warmer and louder than a classic red.' },
  { slug: 'bright-red', family: 'Red', colors: ['Signal Red'], name: 'Bright red',
    intro: 'A light, vivid true red, neither orange nor blue. One of the brightest reds there is.' },
  { slug: 'raspberry-red', family: 'Red', colors: ['Raspberry Red'], name: 'Raspberry red', also: 'bright blue-red',
    intro: 'A bright red with a blue lean, between a true red and a pink.' },
  { slug: 'classic-red', family: 'Red', colors: ['Classic Red', 'Ruby'], name: 'Classic red', also: 'true red',
    intro: 'The balanced red in the middle: neither orange nor blue, at a medium depth.' },
  { slug: 'orange-red', family: 'Red', colors: ['Tomato'], name: 'Orange-red',
    intro: 'A medium red with an orange lean, warmer than a classic red.' },
  { slug: 'cherry-red', family: 'Red', colors: ['Cherry'], name: 'Cherry red', also: 'blue-red',
    intro: 'A medium red with a blue lean. Cooler than a classic red.' },
  { slug: 'deep-red', family: 'Red', colors: ['Scarlet'], name: 'Deep red',
    intro: 'A dark, saturated true red, deeper than a classic red without turning brown or purple.' },
  { slug: 'oxblood', family: 'Red', colors: ['Oxblood'], name: 'Oxblood', also: 'dark red-brown',
    intro: 'A deep red with a brown cast. Darker and more muted than a deep red.' },
  { slug: 'black-cherry', family: 'Red', colors: ['Black Cherry'], name: 'Black cherry', also: 'deep blue-red',
    intro: 'A deep red with a blue lean, close to wine.' },
  { slug: 'brick-red', family: 'Red', colors: ['Brick'], name: 'Brick red', also: 'warm deep red-brown',
    intro: 'A deep red with an orange-brown lean, warmer than oxblood.' },
  // Pink
  { slug: 'pale-nude-pink', family: 'Pink', colors: ['Ballet'], name: 'Pale nude pink',
    intro: 'A very light pink with a beige lean, close to a nude.' },
  { slug: 'lilac-pink', family: 'Pink', colors: ['Lilac Pink'], name: 'Lilac pink', also: 'pale cool pink',
    intro: 'A pale pink with a cool, slightly purple lean.' },
  { slug: 'pale-pink', family: 'Pink', colors: ['Ballet Pink'], name: 'Pale pink',
    intro: 'A light, clear pink, neither warm nor cool.' },
  { slug: 'light-pink', family: 'Pink', colors: ['Bright Pink'], name: 'Light pink', also: 'bright light pink',
    intro: 'A light pink with more color than a pale pink.' },
  { slug: 'peachy-pink', family: 'Pink', colors: ['Peachy Pink'], name: 'Peachy pink', also: 'light warm pink',
    intro: 'A light pink with a warm, peach lean.' },
  { slug: 'rose-pink', family: 'Pink', colors: ['Rose'], name: 'Rose pink',
    intro: 'A medium pink with a warm lean, brighter than a dusty rose.' },
  { slug: 'medium-warm-pink', family: 'Pink', colors: ['Rosy Pink'], name: 'Medium warm pink',
    intro: 'A medium pink with a warm lean, softer than rose pink.' },
  { slug: 'medium-pink', family: 'Pink', colors: ['Classic Pink'], name: 'Medium pink', also: 'medium true pink',
    intro: 'A medium pink, neither warm nor cool.' },
  { slug: 'hot-pink', family: 'Pink', colors: ['Hot Pink'], name: 'Hot pink', also: 'vivid pink',
    intro: 'A vivid, saturated pink.' },
  { slug: 'deep-rose', family: 'Pink', colors: ['Deep Rose'], name: 'Deep rose', also: 'deep warm pink',
    intro: 'A deep pink with a warm lean, between a rose and a berry.' },
  { slug: 'magenta', family: 'Pink', colors: ['Magenta'], name: 'Magenta', also: 'deep cool pink',
    intro: 'A deep pink with a cool, purple lean.' },
  { slug: 'dusty-rose', family: 'Pink', colors: ['Faded Rose'], name: 'Dusty rose',
    intro: 'A muted medium pink with a warm, brownish lean.' },
  { slug: 'pink-nude', family: 'Pink', colors: ['Dusty Cedar'], name: 'Pink nude',
    intro: 'A muted pink with a brown lean, deeper than a dusty rose.' },
  // Black
  { slug: 'black', family: 'Black', colors: ['Onyx'], name: 'Black',
    intro: 'Black and near-black lipsticks.' },
];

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
  }
}

module.exports = { PAGES, pageUrl, shadePageFor };
