# Arsenal AutoCatch (Personal Account)

A private desktop helper for one Arsenal membership. It tells you in under a second
whether a block is one of your six accepted categories, checks a ticket against your
rules (any of the six categories, Lower or Upper tier, £100 maximum, 1 seat, any row),
and opens the official Ticket Exchange in your own browser.

**It never touches the Exchange.** No scraping, no page monitoring, no browser control,
no cart or checkout automation. You log in and buy yourself. An automatic test
(`src/shared/compliance.test.ts`) fails if anyone adds code that breaks this rule.

![Dashboard](docs/screenshots/dashboard.png)

## What Phase 1 includes

- **Dashboard**: block lookup (type a block, optionally a price, see the category and ELIGIBLE / REJECTED / NEEDS VERIFICATION), your preferences, your profile, and the big **OPEN ARSENAL TICKET EXCHANGE** button.
- **Block Map**: all 76 general-admission blocks (lower 1 to 32, upper 91 to 134) with a draft category each. You check them against the official seating plan and tick **Verified**.
- **Preferences**: maximum price, tiers, the six categories on/off, sound, profile.
- Everything is stored in one file on your Mac. No password or payment details, ever.

## What Phase 2 adds

- **Matches**: add fixtures (opponent, competition, stadium, kick-off, optional budget for that match, notes) and their **sale dates** (Ticket Exchange, ballot, general sale) as Arsenal publishes them.
- **Reminders**: a desktop notification, with sound if you want it, **30 minutes before, 5 minutes before and when** each sale window opens. Each reminder fires once, even if you restart the app. If the Mac was asleep, you still get the most urgent one if it is less than 10 minutes late.
- **Check a ticket** on the dashboard: block, price, row, seat and match. **Save to log** keeps a record; the same ticket is never saved or alerted twice. An eligible ticket gives an "ARSENAL TICKET MATCH" notification.
- **Dashboard**: next sale windows with a countdown, upcoming fixtures, recent tickets, notification history.
- **Preferences → Reminders**: open the app automatically when you log in, and a test notification button.

Reminders only work while the app is running. Closing the window keeps it running; Cmd+Q quits it.

Coming next: paste and screenshot reading (Phase 3).

## Install and run on your Mac (first time, about 10 minutes)

1. Install **Node.js 22 or newer** from https://nodejs.org (the "LTS" button). Accept all defaults.
2. Get this folder onto your Mac (download the ZIP and unzip it, or clone the repository).
3. Open the **Terminal** app, type `cd ` (with a space), drag the folder onto the Terminal window, press Enter.
4. Type `npm install` and press Enter. Wait until it finishes.
5. Type `npm run dev` and press Enter. The app opens.

To open it again later: repeat steps 3 and 5.

To make a normal Mac app you can keep in Applications: run `npm run dist:mac`. The app appears in the `dist` folder.
The first time you open it, macOS may say it is from an unidentified developer: open **System Settings → Privacy & Security** and click **Open Anyway**. This happens because the app is not signed with a paid Apple developer account; it is safe for personal use.

## First thing to do: check the block map

The six category names are not printed on Arsenal's seating plan, so the map is a draft:

- **Shortside** = North Bank and Clock End. **Longside** = East and West Stands.
- **Central** = the blocks between the two penalty-area lines (lower 15 to 18 and 1, 2, 31, 32; upper 111 to 114 and 91, 92, 133, 134).
- **Corner blocks have no category yet.** Until you assign one, they show NEEDS VERIFICATION.
- Club Level (B41 to B84) is not one of your six categories and always shows UNKNOWN.

Open **Block Map**, click **Official seating plan ↗**, and go through the "Not yet verified" list.

## Where your data lives

`~/Library/Application Support/arsenal-autocatch/autocatch.db` (shown at the bottom of Preferences).
To back up, copy that file.

## For developers

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app with live reload |
| `npm test` | Rule, database and compliance tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run build && npm run smoke` | Starts the built app and clicks through every screen (Playwright) |
| `npm run dist:mac` | Build the macOS app |

Stack: Electron 45, React 19, TypeScript, Vite (electron-vite), Tailwind 4, SQLite via Electron's built-in `node:sqlite`, Drizzle ORM.

Layout:

- `src/shared/rules/` pure business rules (block classification, eligibility, prices) with tests
- `src/shared/blockMapSeed.ts` the draft block map
- `src/main/` background process: database, allowed links, nothing else
- `src/preload/` the fixed list of requests the screens may make
- `src/renderer/` the screens
