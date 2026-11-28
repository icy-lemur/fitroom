# Fit Room

A planner for a 12-week summer internship wardrobe. It plans Monday to Friday from clean clothes, scores each outfit, tracks laundry, and keeps a report of everything you wore. Plain HTML, CSS and JavaScript with no build step.

## What's in it

- **Today**: the day's outfit as a color stack, with a quarter-zip picker, score, and buttons to log it, swap it, or add it to your calendar. On WFH days only the top is scored. Tap a day in the week strip (phone) or the week list (laptop), or use the arrows, to see any other day the same way.
- **Logging**: tap **Wore it** to log the plan. If you wore something different, tap **Wore something else**, pick the polo, pants and quarter-zip, and tap **Log this outfit**; the rest of the week re-plans around it. On a logged day, **Change** fixes it and **Undo** removes it.
- **Plan**: two weeks at a time, with arrows to move a week. Tap a day to open it, swap the outfit, flag a big meeting, mark a day off, or log it. Tap **Re-plan** on a week as many times as you like: each tap gives a different week that still follows the rules (swapped and logged days stay put), and **Undo** brings back the last one. Each week can also be downloaded as a calendar file.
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

You wear a quarter-zip over a tucked polo every day, so the layer and pants carry the look and the polo mostly shows as a collar. Office days are scored out of 100 in five parts: quarter-zip and pants (35), the polo collar inside the quarter-zip's V (25), polo and pants for when the layer comes off (15), light and dark balance (15), and details like the belt, white sneakers and tucking (10). WFH days score only the top: the collar against the layer (65) and how the layer reads on camera (35). Tap the score stamp to see the breakdown.

Grades are straight letters: A is 90 and up, B is 80 to 89, C is 70 to 79, D is 60 to 69, F is below 60.

The planner plans each week as a whole, office days first, and trades a little score for variety. Office days need 80+ unless nothing else works, and a polo is never worn twice at the office before laundry. Repeating an exact outfit costs more the sooner it comes back, and each earlier use makes an outfit a little less likely to be picked again, so the summer spreads across as many good outfits as it can. WFH days need 75+ and can repeat and re-wear freely, since only the top is on camera, except they never re-wear a piece you still need for the office later that week. It keeps this week and the next two planned.
