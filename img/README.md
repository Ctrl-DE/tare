# TaréParts photos and adverts

Put photos and advert banners in this folder, then set their paths in `index.html`.
Search for `const MEDIA` and `const ADS`.

| Slot | Where it shows | Best size |
|---|---|---|
| MEDIA.hero[0] | Big photo under the home search bar | 1600 x 1000 |
| MEDIA.hero[1], [2] | Two smaller photos beside it | 800 x 600 |
| MEDIA.market[0-3] | "Inside the market" section | 1200 x 900 |
| ADS home-top | Banner under "Browse by vehicle" | 1200 x 200 (phone 640 x 240) |
| ADS home-bottom | Banner under "Latest listings" | 1200 x 200 (phone 640 x 240) |
| ADS catalogue-top | Banner above search results | 1200 x 200 (phone 640 x 240) |
| ADS feed | Sponsored card after the 6th listing | 800 x 500 |
| ADS listing | Banner inside a listing's details | 1200 x 200 (phone 640 x 240) |

Use JPG or WebP, each under 250 KB, so pages stay fast on mobile data.
Add `#slots` to the end of the site address to see every slot outlined with its name.
