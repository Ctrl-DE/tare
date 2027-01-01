# TaréParts pictures

## Our drawings (made for TaréParts, no stock pictures)

The site is white and blue, like a clean parts manual. Everything we draw is blue and white, so the sellers' photos are the only other colours.

| File in `lines/` | What it holds | Used by |
|---|---|---|
| `wheel.webp` | The front wheel, seen straight on | The first screen of the home page |
| `two_wheeler`, `three_wheeler`, `four_wheeler`, `truck` (`two_wheeler_ev` and `three_wheeler_ev` are the electric ones) | The four vehicles | "What do you drive?", the vehicle buttons under the search box, "Stuck on the road?" and listings with no photo |
| `battery`, `brakes`, `engine`, `filters`, `gears`, `plug`, `suspension`, `tyre` | One part each | "Stuck on the road?", log in, empty screens, and listings with no photo when the title names that part |

They are drawn by our own script from our own 3D models (Blender, free 3D software), so TaréParts owns them.
If you replace one, keep the same name and size, and change `VERSION` in `sw.js` so phones fetch the new one.

## Your photos

Put photos in this folder, then set their paths in `index.html` (search for `const MEDIA`).
A photo place with no photo stays hidden from visitors.

| Slot | Where it shows | Best size |
|---|---|---|
| MEDIA[0] | "Inside the market" on the home page, the large photo | 1200 x 900 |
| MEDIA[1] to [6] | The smaller photos beside it | 1200 x 900 |

## Advert places

Search for `const ADS` in `index.html`. Each place holds a list.
The easiest advert is a photo plus a few words: the site lays it out by itself. An advertiser with a finished banner can send that instead.

| Place | Where it shows | Photo with words | Finished banner | Who sees it while it is empty |
|---|---|---|---|---|
| `home-billboard` | Home page, under "Just listed" | 1200 x 675 | 1600 x 460 (phone 800 x 500) | Everyone |
| `home-shops` | Home page, "Featured shops", three at once | 800 x 600 | not used | Everyone |
| `results-top` | Above the search results | 600 x 450 | 1200 x 200 (phone 640 x 240) | Sellers and the admin |
| `results-card` | After the 6th listing | 800 x 600 | not used | Sellers and the admin |
| `listing` | Inside a listing: under the photos on a laptop, at the end on a phone | 600 x 450 | 1200 x 200 (phone 640 x 240) | Sellers and the admin |
| `breakdown` | Breakdown help, under the towing numbers | 600 x 450 | 1200 x 200 (phone 640 x 240) | Sellers and the admin |

Rules for every booked advert:

- **ARCON approval first.** Adverts in Nigeria, online ones too, need a certificate from ARCON's Advertising Standards Panel. Put its number in `approval`. Without it the advert stays hidden.
- **Fair to sellers.** `listing` is only for things that do not compete with the seller, such as insurance, delivery or road cover.
- It is marked "Sponsored". Give it a first and last day, and it goes away by itself afterwards.
- A finished banner needs a phone version (`imgMobile`) and its words in `alt`. Without a phone version, phones show the words instead.
- A tall phone photo is fine. The billboard shows it whole, and the other places keep the top, where a shop sign usually is.
- Keep names under 45 letters and the message under 90, so nothing is cut short on a phone.

An empty place is one quiet line until somebody books it. To change who sees it, change one word in `EMPTY_FOR`. To show a price, fill in `AD_PRICES`.
Put advert pictures in a new folder called `img/spots/`. Do not use the word "ad" or "ads" in a file, folder or class name: phones with an ad blocker (Brave has one built in) would hide it.

Use JPG or WebP, each under 250 KB, so pages stay fast on mobile data.
Add `#slots` to the end of the site address to see every photo and advert place outlined with its name.
