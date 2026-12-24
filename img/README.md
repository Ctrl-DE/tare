# TaréParts pictures

## Studio pictures (made for TaréParts, no stock photos)

| Folder | What it holds | Used by |
|---|---|---|
| `parts/rig-*.webp` | The wheel pulled apart (hub, disc, caliper, rim, tyre). `-s` is the light copy for phones | Top of the home page |
| `parts/*.webp` | One part each. `-l` is a larger copy | "Know the part?" shelf, yellow seller band, sign-up box, empty states |
| `vehicles/*.webp` | Two wheeler, keke, car, truck. `_ev` is the green electric version, `-day` the daylight version for Day mode, `-s` the light copy. The `-day` pictures are painted on the card colour (`--tint` in `index.html`), so change both together | "What do you drive?" and listings with no photo yet |

These were drawn in Blender (free 3D software) by Claude, so TaréParts owns them.
If you replace one, keep the same name and size, and change `VERSION` in `sw.js` so phones fetch the new one.

## Your photos

Put photos in this folder, then set their paths in `index.html` (search for `const MEDIA`).
A photo place with no photo stays hidden from visitors.

| Slot | Where it shows | Best size |
|---|---|---|
| MEDIA[0] | "Inside the market" on the home page, the large photo | 1200 x 900 |
| MEDIA[1] to [6] | The smaller photos beside it | 1200 x 900 |

## Advert places

Search for `const ADS` in `index.html`. Each place holds a list. An empty list shows a finished placeholder that offers the space.
The easiest advert is a photo plus a few words: the site lays it out by itself. An advertiser with a finished banner can send that instead.

| Place | Where it shows | Photo with words | Finished banner |
|---|---|---|---|
| `home-billboard` | Home page, under the vehicles | 1200 x 675 | 1600 x 460 (phone 800 x 500) |
| `home-shops` | Home page, "Featured shops", three at once | 800 x 600 | not used |
| `home-strip` | Home page, above the yellow band. Hidden until it is booked | 600 x 450 | 1200 x 200 (phone 640 x 240) |
| `results-top` | Above the search results | 600 x 450 | 1200 x 200 (phone 640 x 240) |
| `results-card` | After the 6th listing | 800 x 600 | not used |
| `listing` | Inside a listing: under the photos on a laptop, at the end on a phone | 600 x 450 | 1200 x 200 (phone 640 x 240) |
| `breakdown` | Breakdown help, under the towing numbers | 600 x 450 | 1200 x 200 (phone 640 x 240) |

Every booked advert is marked "Sponsored". Give each one a first and last day, and the placeholder comes back by itself afterwards.
Put advert pictures in `img/spots/`. Do not use the word "ad" or "ads" in a file, folder or class name: phones with an ad blocker (Brave has one built in) would hide it.

The placeholder pictures in `spots/` (a billboard and three shops, each with a `-day` copy) were drawn in Blender by Claude, like the parts.

Use JPG or WebP, each under 250 KB, so pages stay fast on mobile data.
Add `#slots` to the end of the site address to see every photo and advert place outlined with its name.
