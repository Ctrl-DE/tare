# TaréParts pictures

## Studio pictures (made for TaréParts, no stock photos)

| Folder | What it holds | Used by |
|---|---|---|
| `parts/rig-*.webp` | The wheel pulled apart (hub, disc, caliper, rim, tyre). `-s` is the light copy for phones | Top of the home page |
| `parts/*.webp` | One part each. `-l` is a larger copy | "Know the part?" shelf, yellow seller band, sign-up box, empty states |
| `vehicles/*.webp` | Two wheeler, keke, car, truck. `_ev` is the green electric version, `-day` the daylight version for Day mode, `-s` the light copy. The `-day` pictures are painted on the card colour (`--tint` in `index.html`), so change both together | "What do you drive?" and listings with no photo yet |

These were drawn in Blender (free 3D software) by Claude, so TaréParts owns them.
If you replace one, keep the same name and size, and change `VERSION` in `sw.js` so phones fetch the new one.

## Your photos and adverts

Put photos and advert banners in this folder, then set their paths in `index.html`.
Search for `const MEDIA` and `const ADS`. A place with no photo or advert stays hidden from visitors.

| Slot | Where it shows | Best size |
|---|---|---|
| MEDIA[0] | "Inside the market" on the home page, the large photo | 1200 x 900 |
| MEDIA[1] to [6] | The smaller photos beside it | 1200 x 900 |
| ADS home-top | Banner under "What do you drive?" | 1200 x 200 (phone 640 x 240) |
| ADS home-bottom | Banner above the yellow band | 1200 x 200 (phone 640 x 240) |
| ADS catalogue-top | Banner above search results | 1200 x 200 (phone 640 x 240) |
| ADS feed | Sponsored card after the 6th listing | 800 x 500 |
| ADS listing | Banner inside a listing's details | 1200 x 200 (phone 640 x 240) |

Use JPG or WebP, each under 250 KB, so pages stay fast on mobile data.
Add `#slots` to the end of the site address to see every slot outlined with its name.
