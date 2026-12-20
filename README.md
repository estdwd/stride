# Stride (React) v17

**Run:** open `index.html` in the project folder. It is already built (`stride.js`, `stride.css`). No install, no JSX in the browser.

**Rebuild after editing `src/`:** `npm install && npm run build` (esbuild; rewrites `index.html`, `stride.js`, `stride.css`, `sw.js`, `manifest.webmanifest`).
The build stamps `stride.js?v=…` and `stride.css?v=…` into `index.html` and the service worker from the real file contents, so the page can never load an old bundle with a new `index.html`. If the build fails it says so and leaves the previous files untouched. Supabase is bundled (no runtime download from esm.sh, which the CSP in `_headers` did not allow).

## Everything is in React
Sign-up and sign-in, Home, Practice, the test runner (timer, autosave, resume, review, retry), Notes, Announcements,
Analytics, Profile, Premium receipts, AI tutor, and the **admin console** (Profile › Admin panel, admins only).

Admin console tabs: Overview (live stats, charts, export), Users (search, filters, plan, stats, admin role, suspend, reset, delete),
Questions (list, edit, bulk upload with the same parser as before, delete by filter), Content (notes, challenges,
announcements, daily plan, dashboard), Payments (receipts, approve, reject, revoke), Settings (payment details, admins).

## SQL to run in Supabase (in this order, once)
0. `sql/supabase_v7.sql` goes **after** v6 (below). Run v6 first if you have not.
1. `sql/supabase_v6.sql`: streak fixes (server-side `record_streak`, a 0 streak can't be "done today", repairs
   accounts stuck at "locked in" with 0), `subjects_with_questions`, and the corrected `admin_set_profile`.
2. **`sql/supabase_v7.sql`**: price control (`pricing()`, `admin_set_settings()`), the server stamps every receipt with the live price, and indexes that lower database load. Safe to re-run.
3. The admin setup SQL you already ran for the classic admin page is still required (it defines the `admin_*` functions).
   Earlier SQL (`supabase_v2`–`v5`, the stride-v6 activity SQL) stays as it was.

## Subjects without questions
Only subjects that have questions are selectable. Other subjects show as "(soon)" and cannot be started, in Practice,
Home, or the mock. Start is blocked if no usable subject is picked.

## Gemini key
Encrypted with AES-256-GCM in `src/lib/secret.js` and decrypted in memory on first use. To change it: `npm run encrypt-key -- NEW_KEY`.
This is obfuscation, not protection: restrict the key to your domain and set a quota cap in Google AI Studio.

## Changing the price (v17)
Admin › **Payments** has a Price card at the top (price, premium days, free-trial days). Admin › Settings has the same plus bank details.
Saving writes through `admin_set_settings()` (admins only, numbers checked on the server). Students get the new price the next time they open
the upgrade screen; it is also cached for 5 minutes on their phone. Receipts already sent keep the price they were sent at.

## Lower usage (v17)
- Admin Payments no longer reloads every user and 62 days of activity each time; it only refreshes the pending count.
- Receipt images load 12 at a time, only for the filter on screen; old receipts are cleared once a day, not on every visit.
- Admin Questions keeps the list for the session instead of downloading up to 5,000 questions on every tab switch.
- Returning to the app refreshes at most every 2 minutes (was 30 seconds). A refresh requested right after a test is no longer dropped.
- The service worker serves the app files from the saved copy and only downloads them again when a new build is published.
- Receipt screenshots are compressed a little more (1280px).
- Database indexes for tests, payments, profiles and questions (v7).

## Streak (v17)
- The week row and "locked in today" use Lagos calendar days with plain date math, so they are right on a phone set to any time zone.
- The card rolls over at midnight (Lagos) while the app is open, and when the app comes back to the foreground.
- A streak that could not be saved (offline) is sent as soon as the phone is back online, and the result screen says so instead of showing nothing.
- `record_streak` and `admin_set_profile` now refuse non-admins even if `is_admin()` ever returns NULL.

## Glass rules (v17)
- **Liquid glass is for the dock only** (the refracting lens, `.dock` / `.lens` in `styles.css`).
- **Frosted glass is for pop-ups only**: bottom sheets, modals, toasts, the offline pill and the dim layer behind them (`src/glass.css`, tokens `--frost-fill`, `--frost-line`, `--frost-blur`).
- Everything else (cards, panels, rows, buttons, backgrounds) keeps its normal solid look.
- Phones with 2 GB of memory or less, or Data Saver on, get `<html class="lite">`, and `prefers-reduced-transparency` does the same: pop-ups turn solid, no blur.

## Any screen (v17.1)
`src/responsive.css` is loaded last. Phone is the base layout and is unchanged; the rest only applies above it.
- **Tablet ≥ 700px:** 4-column home cards (two per row), 3-column notes, 4-column stat tiles, pop-ups become centred dialogs.
- **Laptop ≥ 1024px:** wider pages (home/notes 1080px, others 840px), 4-column notes, wider admin console.
- **Large monitor ≥ 1440px / ≥ 1900px:** base font steps up to 17px / 18px.
- **Small phones ≤ 360px** and **landscape phones** get tighter spacing. Mouse users get hover feedback.
- Each page has `data-page` on `.page`, so a page's width can be set from CSS.
- **Dock:** the lens refraction map is desktop Chromium only (Android ignores `backdrop-filter: url()`). Phones get a stronger blur, a rim light and a highlight on the lens instead.
