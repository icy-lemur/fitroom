# Fit Room

A planner for a 12-week summer internship wardrobe. It plans Monday to Friday from clean clothes, scores each outfit, tracks laundry, and keeps a report of everything you wore. Plain HTML, CSS and JavaScript with no build step.

## What's in it

- **Today**: the day's outfit as a color stack, with a quarter-zip picker, score, and buttons to log it, swap it, or add it to your calendar. On WFH days only the top is scored.
- **Plan**: one row per day. Tap a day to swap the outfit, flag a big meeting, mark a day off, or log it. Re-plan the week or download the whole week as a calendar file.
- **Laundry**: whether your clean clothes last until wash day, with each item's wears left. Tap an item to move a wear between clean and the hamper.
- **Report**: wears per item, which polo and pants pairs you've tried, and a 12-week calendar of every outfit.
- **Closet**: every piece with its color. Set how many you own and how many wears it gets per wash, mark to-buy pieces as bought, or add new ones.
- **Settings**: start date, WFH days, laundry day, calendar time, days off, outfit rules, and sync.

## Put it online with GitHub Pages

1. Create a repo for the site, for example `fit-room`, and upload everything in this folder (keep the `.nojekyll` file).
2. In the repo, go to **Settings › Pages**, set the source to **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute the site is live at `https://<your-username>.github.io/fit-room/`.

Publishing Pages from a **private** repo needs GitHub Pro (the GitHub Student Developer Pack includes it). Even then the page itself is reachable by anyone with the link. Your data stays private because it lives in a separate private repo (below), and the page shows nothing from it without your token.

## Sync between your iPhone and laptop

1. Create a second, **private** repo for your data, for example `fit-room-data`. Check "Add a README" so it isn't empty.
2. Make a token: **GitHub Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token**.
   - Repository access: **Only select repositories**, then pick `fit-room-data`.
   - Permissions: **Contents: Read and write**.
   - Expiration: pick a date after the internship ends (August 2027).
3. Open the site on each device, go to **Settings › Sync**, enter `your-username/fit-room-data` and the token, then tap **Test and save**.

The app saves one file, `fitroom.json`, to that repo a couple of seconds after each change. When it opens, it keeps whichever copy is newer. The token is stored only in that browser's local storage and is never written to the repo. Without sync, everything is saved on the device, and **Settings › Sync › Export backup** downloads a copy.

## Trying it before May 24

Add `?today=2027-06-01` to the URL to see the app as if it were that date, for example `https://<you>.github.io/fit-room/?today=2027-06-01`. Anything you log while testing is real data, so use **Settings › Sync › Reset everything** afterward if you don't want to keep it (do this before connecting sync, or the test data syncs too).

## Changing the defaults

- Starting wardrobe, dates and holidays: `js/data.js`
- Score tables: `js/score.js`
- Planner rules: `js/planner.js`

## How scoring works

Office days start at 60. Points are added or subtracted for the polo and pants pairing, the quarter-zip against the pants, contrast at the collar, the belt, polish (always tucked), and the shoes. WFH days score only the polo and quarter-zip, by how much the collar stands out against the layer. Tap the score stamp on Today to see the breakdown.
