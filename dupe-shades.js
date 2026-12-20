// The popular shades that get their own dupe page at /dupe-finder/<brand>/<shade>/.
// build-dupe-pages.js writes the pages; build-pages.js links them from the dupe finder's write-up.
// brand and shade exactly as the catalogue has them (lowercase); name is how to print it and
// short is the shade alone, for headings. product picks one line when a shade is sold in
// several; brandSlug shortens the address. chartHex overrides the catalogue's color: the page
// ranks matches from it the way the color chart does, and its hero button and question links open the chart ("See all" still opens the dupe finder).
// swatch is a photo of the shade swatched, shown beside the product in the page's hero;
// swatchLip:true draws the lip in the shade's color over its bottom-right corner.
// finishes lists the finishes the page's matches may have, in place of the usual similar ones
// ('Unlisted' lets in products with no finish). formats lists the formats they may have, in place
// of bullets, crayons, liquids and stains.
// noFinishNote:true leaves out the lists' "in a similar finish (…)" line.
// skip lists matches never to offer for that page, as 'brand|shade' the way the catalogue has them.
// Which matches a page lists is picked with npm run dupes:pick (kept in dupe-picks.json). Keep the list short and hand-picked: each page
// should be a shade people really search for.
const SHADES = [
  { brand:'mac cosmetics', shade:'ruby woo', product:'retro matte lipstick', name:'MAC Ruby Woo', short:'Ruby Woo', brandSlug:'mac',
    swatch:'/dupe-finder/assets/mac-ruby-woo-swatch.webp',
    skip:['l oreal|le rouge avant-garde'] }, // the same lipstick as 203 Le Rouge Avant-Garde
  // chartHex: the catalogue's color for Pillow Talk is off until the next dataset, so its page
  // ranks from this color instead and links to the color chart. Remove it once the data is fixed.
  { brand:'charlotte tilbury', shade:'pillow talk', product:'matte revolution lipstick', name:'Charlotte Tilbury Pillow Talk', short:'Pillow Talk', chartHex:'#dc7b77',
    swatch:'/dupe-finder/assets/charlotte-tilbury-pillow-talk-swatch.webp', skip:['palladio|nude lwl50'] },
  { brand:'pat mcgrath labs', shade:'elson 4', name:'Pat McGrath Labs Elson 4', short:'Elson 4', brandSlug:'pat-mcgrath',
    swatch:'/dupe-finder/assets/pat-mcgrath-elson-4-swatch.webp' },
  { brand:'chanel', shade:'99 pirate', name:'Chanel 99 Pirate', short:'99 Pirate' },
  { brand:'chanel', shade:'49 ever red', name:'Chanel 49 Ever Red', short:'49 Ever Red',
    skip:['armani beauty|01 summer adventure'] }, // no photo: the retailer blocks the download
  { brand:'dior', shade:'100 forever nude look', name:'Dior 100 Forever Nude Look', short:'100 Forever Nude Look',
    swatch:'/dupe-finder/assets/dior-100-forever-nude-look-swatch.webp' },
  { brand:'dior', shade:'422 rose des vents', name:'Dior 422 Rose des Vents', short:'422 Rose des Vents',
    swatch:'/dupe-finder/assets/dior-422-rose-des-vents-swatch.webp' },
  { brand:'dior', shade:'670 rose blues', name:'Dior 670 Rose Blues', short:'670 Rose Blues',
    swatch:'/dupe-finder/assets/dior-670-rose-blues-swatch.webp', swatchLip:true },
  { brand:'bobbi brown', shade:'blue raspberry', product:'crushed lip color', name:'Bobbi Brown Blue Raspberry', short:'Blue Raspberry',
    swatch:'/dupe-finder/assets/bobbi-brown-blue-raspberry-swatch.webp' },
  { brand:'mac cosmetics', shade:'velvet teddy', product:'m·a·cximal silky matte lipstick', name:'MAC Velvet Teddy', short:'Velvet Teddy', brandSlug:'mac',
    swatch:'/dupe-finder/assets/mac-velvet-teddy-swatch.webp' },
  { brand:'mac cosmetics', shade:'chili', product:'m·a·cximal silky matte lipstick', name:'MAC Chili', short:'Chili', brandSlug:'mac',
    swatch:'/dupe-finder/assets/mac-chili-swatch.webp' },
  { brand:'mac cosmetics', shade:'paramount', product:'m·a·cximal sleek satin lipstick', name:'MAC Paramount', short:'Paramount', brandSlug:'mac', finishes:['Satin', 'Cream'],
    swatch:'/dupe-finder/assets/mac-paramount-swatch.webp' },
  { brand:'mac cosmetics', shade:'crème in your coffee', product:'m·a·cximal sleek satin lipstick', name:'MAC Crème in Your Coffee', short:'Crème in Your Coffee', brandSlug:'mac', finishes:['Satin', 'Cream'],
    swatch:'/dupe-finder/assets/mac-creme-in-your-coffee-swatch.webp' },
  { brand:'mac cosmetics', shade:'syrup', product:'lustreglass sheer-shine lipstick', name:'MAC Syrup', short:'Syrup', brandSlug:'mac', finishes:['Sheer'],
    swatch:'/dupe-finder/assets/mac-syrup-swatch.webp' },
  { brand:'mac cosmetics', shade:'alone time', product:'lustreglass sheer-shine lipstick', name:'MAC Alone Time', short:'Alone Time', brandSlug:'mac', finishes:['Sheer', 'Glossy'],
    swatch:'/dupe-finder/assets/mac-alone-time-swatch.webp' },
  // Sheer on the lip (the catalogue says Cream): its matches are tinted balms and oils
  { brand:'clinique', shade:'black honey', product:'almost lipstick in black and pink honey', name:'Clinique Black Honey', short:'Black Honey',
    formats:['Lip Balm & Care', 'Lip Oil'],
    finishes:['Cream', 'Satin', 'Sheer', 'Glossy', 'Unlisted'], noFinishNote:true },
];

// Brand pages at /dupe-finder/<brandSlug>/: a card for each of the brand's pages above, then links
// that open other shades of the brand in the Dupe Finder (others: shade names exactly as the
// catalogue has them, each on sale as a lipstick). build-dupe-pages.js writes them.
const BRAND_PAGES = [
  { brand:'mac cosmetics', brandSlug:'mac', name:'MAC',
    others:['whirl', 'mehr', 'taupe', 'lady danger', 'russian red', 'diva', 'marrakesh', 'kinda sexy', 'brave', 'candy yum yum', 'devoted to chili', 'del rio'] },
];

const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pageUrl = s => `/dupe-finder/${s.brandSlug || slug(s.brand)}/${slug(s.shade)}/`;
const brandUrl = b => `/dupe-finder/${b.brandSlug}/`;
// The brand page a dupe page belongs to, if its brand has one
const brandPageOf = s => BRAND_PAGES.find(b => b.brand === s.brand);

module.exports = { SHADES, BRAND_PAGES, slug, pageUrl, brandUrl, brandPageOf };
