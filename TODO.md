# To do

## More dupe pages (once I have time)

- Bobbi Brown Blue Raspberry
- Clinique Black Honey
- Chanel 54 Boy
- A set of MAC pages (maybe go with some that are discontinued):
  - Paramount
  - Syrup
  - Alone Time
  - Velvet Teddy
  - Crème in Your Coffee
  - Angel
  - Russian Red

## Pillow Talk

- Add the other Pillow Talk versions to the same Pillow Talk page. No new page for Pillow Talk Fair and Medium.
- Use the AI Overview API to straighten out Pillow Talk: it probably appears multiple times in the catalogue, and there are so many versions.

## Color chart on phones: results follow the dot

- Desktop already does this (results beside the map update a moment after the dot stops, no "See N" press). On phones, keep the "See N" bar but show the first row of matches inside it, so a tap on the map visibly gives lipsticks. Test on a real phone: the bar sits over the page, so check it doesn't cover the map or shift it mid-drag.

## Color chart: other ideas from the usage review (Nov 21 to Dec 15 baseline)

Baseline: 410 fresh visitors; 49% did nothing on the chart (112 left in under 10 seconds, mostly from Google or Direct); 38% got results; hex-only users got results 93% of the time in a median of 3 clicks; map-only users 53%; desktop 29% against mobile 42%. 21% of results requests were for Mauve (13%) and Rose-brown (8%).

- **Make the first screen read as a chart.** Search visitors probably expect a grid of swatches, not a dot map. Idea: a compact grid of the color groups (Red, Pink, Mauve, Rose-brown, Brown, Berry…) by depth, each square drawn from real lipsticks and opening its results; the map stays for refining. Before building: check Search Console queries for /lipstick-color-chart/, and run a 5-second test with 5 to 8 people ("what can you do on this page?").
- **Order the Start from chips by demand:** Red, Pink, Mauve, Brown, Berry, Rose-brown, then the rest.
- **Help people without a hex code.** 15 of 95 who opened the Hex row left without entering one. Add a plain line in the row (e.g. where to copy a hex code) or a link to Photo match.
- **Pinch to zoom the map,** with two fingers on a trackpad or a touch screen, in addition to the "Explore nearby shades" button. Explore how it fits with the close-up (zoom levels, where it centers, getting back out) and with the page scrolling over the map on phones.
- **Recheck the desktop layout** once live results have been out a while: if desktop still trails phones, look at the layout (results start below the fold).
- **Explain depth and vividness in the color guide, and link to it from the chart.** An "i" next to the Lighter/Deeper and Muted/Vivid bars ("Want to know more?") that opens the guide at that section. The section covers how the two relate: colors sit in a 3D shape (depth up and down, vividness out from gray, hue around), narrow at the light and deep ends, so very light or very deep colors can't be as vivid, and that's why the vividness marker moves when depth changes but not the other way round. To work out: which guide it goes in (none covers this yet), the wording, whether the map's blob shape gets a picture, and what the "i" looks like on phones.

### Measurement, before comparing to the baseline

- The chart now opens with Rose-brown results on desktop and sends no event for them: add an event for using those results (detail opened, filter changed, scrolled into the results), or "got results" will look like it dropped.
- Desktop results now update on their own (`select_color` with `ui_source: 'live'`), so compare details opened or shop clicks, not results requests.
- Chip taps recorded as "Plum" are now "Purple": add the two together.
- Compare from the deploy date and leave out localhost visits.
- Map and depth-bar moves are only recorded once per page load: a counter per stop of the dot would give real click counts.
- Groups are small (410 visitors split by device and route): read changes over 3 to 4 weeks.
