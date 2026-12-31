# Stride (React) v17.38.0

## v17.38.0 Profile icon only
- Home top profile control is now an icon/avatar button only, with no “Profile” text or name label; accessible label kept and tap still opens Profile.

## v17.37.0 Buddy greetings, no countdown, flat colours
- New Year countdown banner, fireworks and confetti removed entirely.
- Buddy greetings fixed: Lagos time-of-day heading, rotating mood/time lines instead of the same hello, bubble wraps without clipping/overlap, auto-dismisses, manual dismiss button, tap Buddy for a new greeting; hold still opens his full page.
- Gradients removed app-wide: flat solid colours for background shapes, dock/lens/plus, payment/admin/AI surfaces, login peach, charts, streak flame, Buddy body and colour swatches. Dot grid/select chevron/resume ring now use SVG shapes, not gradient functions.
- Profile out of dock, payment lifetime/premium screens, notifications and Buddy-spark AI logo kept.

## v17.36.0 Dock/UI/payment/notifications
- Profile icon removed from dock: big dock Home, Notes, News, Stats + plus=Practice; Profile is the clear avatar button at top of Home.
- Modern fine-tune of original Home (structure kept): alignment/offset-text audit, flat solid surfaces, smooth critically-damped dock spring, cheaper glass (scene texture cached, DPR cap 1.25, panel blur cut, lite mode no blur).
- Payment revamp: Lifetime ₦1,500 once prominent, copy buttons bank/account/name/reference, numbered steps, pending state. Premium/lifetime users get a different thank-you screen with benefits, no payment form.
- Notifications: first 4h slot checked shortly after open (was after 4h), wakes on 4h boundaries + visibility, SW registered before OneSignal with root scope, Profile Test notification button + clear enable/blocked copy. Closed-app delivery still depends on periodic sync/OneSignal/installed PWA.

## v17.35.0 Mega fix + questions v2
AI local fallback (walai/7-day plan), flat Practice subject rows, streak divider removed, dock hidden in AI, test submit local grading for extra/custom ids, KaTeX everywhere, admin gate role/is_super/is_admin + sql/RUN_THIS_v13_admin_restore.sql, hold Buddy full sheet, floating Notes cards. New original JAMB-style 8,800 bank v2 in sql/ (JSON, csv-by-year-v2, RUN_THIS_restart_questions_v2.sql): 27/27/26 difficulty per group, English comprehension->novel->cloze/lexis order, 567 SVG diagrams. Run SQL v13 + questions v2 restart, then ship so qbank cache v2 downloads new bank.

## v17.34.0 Buddy items removed
- Buddy Customisations is colour only again; items UI/rendering/premium locks removed (Nadia will drop her own). Moods/cry, smooth animation, dev mode, admin, 4-hour notifications and note-submit fix kept.

## v17.33.0 Buddy items/moods, admin+dev, note submit fix
- Buddy: smoother/cuter animation; Premium items (cap, glasses, beanie, bow, headphones, crown) in Profile > Buddy Customisations > Items, worn on Home/Profile/AI; cry mood on low score/streak lost/challenge failed.
- Admin: Edit user now course/school/subjects/plan/points/streak; run `sql/RUN_THIS_v12_admin_dev.sql` in Supabase SQL Editor (re-runnable).
- Dev mode (admins): Profile/Admin Dev console toggle; Practice see/fill/skip/all answers + points, Home complete plan/challenge.
- Questions cache count-check weekly; notifications every 4 hours daytime; note questions submit graded locally (custom ids no longer sent to submit_test).

## v17.32.0 Original homepage back, slight polish
- Home restored to the original structure: Buddy + greeting + AI/bell, tall orange Today (exactly 3 plans) beside yellow Day Streak, blue Weekly challenge, cream Study, green Full mock, orange JAMB Simulator, countdown, one-line notes, leaderboard (empty state / max 5). Reference hero/minis/progress-performance/my-subjects sections removed; no Stats button on Home (Stats stays in the dock).
- Slight polish only: greeting eyebrow, softer card shadows/inner highlight, tidier grid spacing. Big dock (74px mobile: Home, Notes, News, Stats, Profile + plus = Practice), Practice/Stats reference pages, tutorial and school/course search unchanged. No database changes.

## v17.31.0 Reference layout in Stride colours, big dock, Stats back in dock
- Dock BIG again (74px mobile / 76px desktop, bigger icons and labels): Home, Notes, News, Stats, Profile in the pill, plus outside = Practice. No Stats button on Home.
- Home copies Nadia's reference in Stride orange/yellow/green/blue/cream: Buddy + Hello, name + Progress %, bell; orange Today's plan hero with trophy, exactly 3 plans, progress bar and arrow; Streak and Stride Points minis; weekly challenge; Progress performance (last 3 months, real tests, empty state); My subjects study/mock/simulator cards with arrows; countdown, notes, leaderboard kept. Long-press info kept, no extra buddies.
- Practice is My subjects: orange header with graduation cap, subject/question pills, subject chips, dark/cream subject cards with mastery and arrows (tap to pick). Session setup, drills, simulator and mastery kept.
- Stats is Progress: All subjects picker, Weekly/Month toggle, tests + questions, bar chart from real tests, your rating card; countdown, ring, heatmap, focus/strongest/recent kept below. No database changes; tutorial and school/course search unchanged.

## v17.30.0 Stats button, search only in school/course pickers

- Home search bar removed. Search now lives only where you find a school or course: signup step 2, Profile school/course, and the target-course picker all filter as you type.
- Dock is Home, Notes, News, Profile + plus (Practice). Stats is a clear button under the Home greeting and a Profile row.

## v17.29.0 Old dock back, tutorial for new users, tidy top menu
- Dock: the old five links return (Home, Notes, News, Stats, Profile) with the expanding lens; the Practice button is gone and the plus outside the pill takes you to Practice (active ring while there). Hold-plus 6s angry Buddy, glass/flat, dark shadow and plus outline kept. The v17.28 Home Stats/News link row and Profile Stats/News rows are removed as duplicates.
- Tutorial: there was no tutorial in the app at all, which is why new users never saw one. Now a short 5-step tutorial shows once per new account (keyed by user id, only for accounts created in the last 7 days so existing users are not interrupted), after sign-up/first login, before the subject/goal pickers. It explains the day (3 plans, 5 notes, search), the plus-is-Practice dock, and the Buddy: colour in Profile > Buddy Customisations, tap reactions, mood from streak/score, tap a question 5 times for 500-point help, hold the plus 6 seconds for the angry Buddy. Replay any time from Profile > Tutorial.
- Top menu arranged: Buddy, greeting and AI/bell on one aligned row (name truncates instead of pushing buttons), search full-width below; v17.28 mobile scale kept. No database changes.

**Run:** open `index.html` in the project folder. It is already built (`stride.js`, `stride.css`). No install, no JSX in the browser.

**Rebuild after editing `src/`:** `npm install && npm run build` (esbuild; rewrites `index.html`, `stride.js`, `stride.css`, `sw.js`, `manifest.webmanifest`).
The build stamps `stride.js?v=…` and `stride.css?v=…` into `index.html` and the service worker from the real file contents, so the page can never load an old bundle with a new `index.html`. If the build fails it says so and leaves the previous files untouched. Supabase is bundled (no runtime download from esm.sh, which the CSP in `_headers` did not allow).

## v17.28.0 Search bar, mobile scale, 4-link dock
- Home search under the greeting: subjects, note topics (all 220), today's plan and pages, local only (no database call). Tap a subject to land in Practice with it picked; tap a topic to open that note; empty search shows jump-to links and your subjects.
- Mobile has its own scale at 480px and below: 15px base type, smaller headings, cards (tall 320 to 248px, wide rows 98 to 72px), buttons, panels and dock (64 to 58px). Desktop and tablet unchanged.
- Dock is 4 links (Home, Practice, Notes, Profile) with the plus outside it; hold-plus angry Buddy, glass/flat, dark shadow and plus outline kept. News and Stats are compact links on Home and rows in Profile; on those pages no dock item is highlighted. No database changes.

## v17.27.0 Smooth motion + forgot password fixed
- Buddy: shake/jump/flip removed or halved; critically-damped face/gaze springs, gentle bob, smooth cubic-bezier(.22,1,.36,1) everywhere, angry buddy slides without shaking.
- Forgot password: reset-link tokens in the URL hash are now parsed (setSession / code exchange) and the New password screen shows even with a session; confirm password, resend with 30s cooldown, expired-link message. No database changes.

## v17.26.0 Living buddy + softer UI
- `src/lib/buddyEngine.js`: all buddy movement (expressions, idle fidgets, tap/hold/rub/flick reactions). Stops fully when off screen, covered, tab hidden, or idle 30s.
- `src/lib/buddy.js`: mood from streak + overall score, hello once per Lagos day, news once each.
- Profile > Buddy holds the colour picker. `LoginBuddy.jsx`: big buddy on the sign-in form that follows typing.
- `src/round.css`: softer corners (Simulator untouched). No database changes.

## v17.25.0 Buddy colour only + login composition
- Buddy customisation removed for now: colour picker only in Profile, saved per user; Home buddy wears the colour. Tap reactions, moods, entrance, gaze/blink animations kept and strengthened.
- Login landing follows Nadia's screenshot: white stage, orange S top centre, blue buddy cropped top-left, huge orange buddy cropped right, white rounded panel, peach/cream bottom, black Continue with email pill. Email form clean, back to landing.

## v17.23.0 Stride Buddy
- Buddy customizer in Profile: 9 skins, 8 accessories (cap/beanie/glasses/bow/headphones/crown/star clip); free, streak/badge unlocks, premium bought once with Stride Points; saved per user.
- Expressions happy/wink/surprised/sleepy/proud/worried; tap = blink + squash + haptic + reaction cycle; entrance happy bounce + "Happy to see you!"; Home mood from streak/score.
- Login background professional: subtle gradient + dot grid, neutral panel, tidy buddy guys with accessories.

## v17.22.0 mascot guys
- Reusable Mascot (SVG gradient blob, dot eyes look around + follow pointer, blink, happy/wink/sleepy, bob/squash, reduced-motion safe). Orange main guy in Home greeting, coloured peeks on plan/streak/challenge/notes, login hero guys replace maths blobs, leaderboard/notes empty states, offline pill, CEO Floyd sheet.

## v17.21.2 login + home redesign
Home: greeting avatar/name/level% + bell, orange Plan hero (exactly 3 plans), streak/points/challenge mini cards, progress performance monthly bars (real tests, empty state), My subjects chips + study/mock/simulator course cards, notes one-line, leaderboard empty state. Long-press info preserved, no fake data.

## v17.20.2 login: floating maths symbols
Moimoi-style landing: huge stride wordmark, floating coloured maths-symbol blobs (π √ ∑ ∞ Δ x² θ %) with faces, Hello~ bubble, cream panel, Google pill + black Continue with email pill revealing sign-in-first form. Auth logic unchanged.

## v17.20.1 login redo (superseded)
- Orange header (gold/green shapes) + overlapping card, pill Google/inputs,
  First/Last signup, password eye, black pill button. Sign-in first.
  Auth logic unchanged.

## v17.20.0 long-press info, fewer DB requests, preview liquid glass
- Hold any Home card/plan task (450ms, haptic) for an info sheet with the
  detail removed in the declutter (level/cut-off/weekly goal, full task
  label + points, challenge/mock/simulator/notes detail). Tap unchanged.
- DB requests: TTL cache + in-flight dedupe + stale-while-revalidate.
  dyn/leaderboard/tests 10min, profile/access/pricing 5min (invalidated on
  admin/payment save), cfg/avail 30min, meta 6h. Focus/visibility/tab
  switch = 0 requests while fresh. Dropped unused user_challenges fetch
  and subjects_with_questions when question_meta is cached.
- Glass mode = Nadia's approved preview shader ported exactly
  (strength 30, frost 3, bezel 26, bend pow 2.2, chromatic 1.07/0.93,
  specular rim) on dock/lens/plus only; v17.18 shader removed.
  Scene texture is Stride colours (canvas cannot sample the DOM).

## v17.18.0 shader glass + decluttered Home
- Interface=Glass: dock is a real WebGL2 shader lens (SDF rounded box,
  refract 1/1.5 in/out, rim highlight, blur less at rim, draw-on-demand,
  DPR cap 1.5, auto lower res if slow). Canvas cannot sample the DOM, so
  the backdrop it bends is Stride's gradient/card colours, not page pixels.
  No WebGL2 = previous frosted dock. Flat mode unchanged solid.
- Leaderboard: zero-score rows hidden; empty state instead.
- Home decluttered: countdown one line, notes one line, short plan labels.

## Question bank restart + tailored courses (v17.8)
- Three courses only, tailored: Sciences = English, Mathematics, Physics,
  Chemistry, Biology. Arts = English, Literature, Government, CRS / IRS.
  Commerce = English, Mathematics, Economics, Accounting, Commerce.
  Non-JAMB subjects removed from pickers and admin.
- New bank: 8,800 original questions, 80 per subject per year, 2016-2025,
  English with comprehension/cloze passages and yearly novel questions,
  KaTeX in maths/physics/chemistry, SVG diagrams in maths/physics.
  Ships separately: RUN_THIS_restart_questions_2016_2025.sql (WARNING:
  deletes the old bank first) or the per-year split SQL zip, run in order.
- SVG diagram images (data URI) now render in tests and the simulator.

## JAMB Simulator + new logo (v17.7)
- **JAMB Simulator (premium only)**, from Home or Practice: full UTME structure
  (60 Use of English + 40 x 3 = 180 questions, one 2-hour timer, subject tabs,
  numbered palette with answered = green, calculator, keyboard A-D/N/P/S,
  submit confirmation, auto-submit at zero, each subject /100, total /400,
  no negative marking). CBT-style interface like the real exam; labelled
  "Simulator by Stride, not affiliated with JAMB". Questions come from the
  existing bank via pick_questions; if a subject is short it uses what is
  available and scales the score. Progress autosaves on the device.
- **New logo** (orange rounded square, white S): all PWA icons, maskable,
  apple-touch, badge, icon.svg and favicon regenerated.
- **Intro animation** on app open: logo springs in, brief, tap to skip,
  once per session, off with reduced-motion.
- **Notifications**: notification click now focuses and navigates the open
  app to the target URL; push payload parsing hardened; daily streak
  reminder nudges at most once per day; Periodic Background Sync reminder
  armed where supported (installed PWA). OneSignal kept.
- Practice year picker is now an in-app sheet (no brown native dropdown).
- 120 new original questions ship separately as
  RUN_THIS_stride_120_questions.sql (paste in Supabase, dedupes, keeps bank).

## Screenshot bug round (v17.6.3)
- JAMB countdown calendar now starts on a Monday, so rows match the
  Mon/Wed/Fri labels and today sits in the right row.
- Loading questions can no longer hang forever: 25s timeout, then a
  "Try again" button (saved questions still load offline first).
- Home "No notes here" no longer repeats "Practice now" as text + button.
- Admin forms: spacing before the submit button, taller selects so text
  is not clipped.
- Stats/Profile streak now shows the effective (alive) streak, same as Home.
- `sql/supabase_v8_domain_and_streak.sql`: re-asserts function grants, sets
  the price to the admin value, backfills streaks from real test history,
  and ends with a check. The new domain itself is not SQL: Supabase ›
  Authentication › URL Configuration must list stridecbt.cv (see file header).

## Pricing match + admin card (v17.6.2)
- Upgrade screen bank header now follows the admin bank setting (it was
  hardcoded "Moniepoint" even when the account was OPay).
- Saving price/bank details in admin now writes the new values into this
  device's pricing cache and re-reads access immediately, so the upgrade
  screen matches the admin panel at once instead of showing the old cached
  price/account. Other students get it on their next upgrade-screen open
  (pricing() is asked fresh there).
- Admin panel entry on Profile is now its own glass gradient card, so the
  glowing background shows through it like the rest of the app.
- Streak heatmap: today's marker is an inset ring (the old outline was
  clipped at the grid edge) and the rest of the current week is padded with
  invisible cells so the grid stays a clean rectangle.

## Custom domain + login (v17.6.1)
- "Free trial · NaN days left" fixed: when `my_access` has no trial end date
  (admin accounts, or before the first access check lands) the banner now says
  "Free trial active" instead of NaN.
- Sign-up confirmation emails now redirect back to whatever domain the app is
  opened on (`emailRedirectTo` = current origin). Supabase still has to allow
  that domain: Authentication › URL Configuration › Site URL
  `https://stridecbt.cv`, Redirect URLs `https://stridecbt.cv/**`.
  The app is designed for "Confirm email" OFF (Authentication › Providers › Email);
  with it on, new sign-ups get no session until they click the email link.
- A new domain is a new origin: saved sign-ins, device binding and cached data
  from the old Vercel domain do not carry over, so everyone signs in once more.

## Dock material (v17.6)
Liquid glass is out of the main app — the backdrop blur lagged on phones.
The dock keeps the v17.5 style and animation (expanding active label, spring
lens, drag-to-preview, separate + circle) in a standard solid material:
solid pill and lens, glossy top rim, no side borders, no blur to repaint
while scrolling. A standalone real-refraction experiment lives outside the
app as a preview file, so it can be judged without costing the app any lag.

## New dock + automatic build (v17.5)
- **Dock, finance-app style:** a glass pill holding all six destinations, the active one
  expanding into a white liquid-glass lens with its label (Home / Practice / Notes / News /
  Stats / Profile), and the **+** as its own orange circle beside the pill. Same Stride icons,
  same springy liquid animation — drag across the pill and the lens stretches to the item
  under your finger, release to go there. Tap works as before.
- **The build runs itself at deploy time.** A browser opening `index.html` cannot run
  `build.mjs` (that is Node, not browser code), so the host does it before serving:
  `netlify.toml` and `vercel.json` both set the build command to `npm run build`.
  Deploying the folder (or pushing it) rebuilds `index.html`, `stride.js`, `stride.css`
  and `sw.js` fresh, so the liquid glass in `src/` is always what ships.
  Drag-and-drop deploys that skip the build step still work: the zip already contains
  a built bundle, and the service worker (v17.4) makes phones pick it up on next open.
- **Locally:** `npm run dev` runs `build.mjs` immediately, serves on http://localhost:5173,
  and rebuilds on every `src/` change.

## Deploys actually showing up (v17.4)
The liquid glass dock was in the bundle all along — phones were stuck on the old build.
The service worker served the saved `index.html` cache-first, so a deploy never replaced it,
and nothing reloaded the page when a new worker took over. Fixed:
- Pages are **network-first** (saved copy only offline or after a 3s slow-network wait, refreshed in the background).
- Install fetches the shell with `cache:'reload'`, so the new cache can never contain the old build's files.
- When a new worker replaces an older one it reloads open app pages **once** onto the new build
  (first install never reloads; test progress is autosaved, so a reload mid-test resumes).
- The page checks for a new worker on open, on reconnect, and when the app comes back to the foreground;
  `sw.js` itself is fetched bypassing the HTTP cache (`updateViaCache:'none'`).
- `_headers` (Netlify/Cloudflare Pages) and `vercel.json` (Vercel) now mark `index.html`, `sw.js`,
  the manifest and the bundle `no-cache`/`must-revalidate`, so the host/CDN cannot pin an old build either.
- Dock fallback: browsers/WebViews without `backdrop-filter` get a solid glass pill instead of a faint outline.

**Deploying this version:** upload the whole folder (including `sw.js`, `_headers`/`vercel.json`).
Phones on the old build pick it up on their next open and reload themselves onto it once — no hard refresh,
no clearing site data. After that, every future deploy shows on the next open.

## SQL status (checked 2026-12-20)
`sql/supabase_v7.sql` was in the zip, but **neither v6 nor v7 had run on the live database**
(`record_streak`, `subjects_with_questions`, `pricing`, `admin_set_settings` all missing).
Run **`sql/RUN_THIS_v6_then_v7.sql`** once in Supabase › SQL Editor (v6 then v7, one paste, safe to re-run);
it ends with a check that should list 5 rows. `sql/CHECK_sql_versions.sql` is that check on its own.
Until it runs, streaks queue instead of counting and the price stays at the built-in default.

## Everything is in React
Sign-up and sign-in, Home, Practice, the test runner (timer, autosave, resume, review, retry), Notes, Announcements,
Analytics, Profile, Premium receipts, AI tutor, and the **admin console** (Profile › Admin panel, admins only).

Admin console tabs: Overview (live stats, charts, export), Users (search, filters, plan, stats, admin role, suspend, reset, delete),
Questions (list, edit, bulk upload with the same parser as before, delete by filter), Content (notes, challenges,
announcements, daily plan, dashboard), Payments (receipts, approve, reject, revoke), Settings (payment details, admins).

## SQL to run in Supabase (in this order, once)
0. Easiest: run `sql/RUN_THIS_v6_then_v7.sql` once — it is v6 then v7 in one paste, safe to re-run.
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


## v17.17.5 mega-update
- 1,000 auto daily plans, 500 weekly challenges, 6,000 simple notes (auto-rotate daily, merged with admin content)
- Stride Points: earn from plans/challenges/tests/notes, spend in Profile shop; badges open as a menu
- Liquid glass: real refraction on dock only, frosted panels (lag fix)
- Streak number cut-off fix, responsive tablet/desktop, revamped login
- AI corrects wrong answers from results; notes have Take to AI

## v17.20.0 finalise
- Notes pool 6,000 (220 topic cores x 30 angles), still exactly 5 long/day.
- +2,154 supplementary original questions generated locally (fact MCQs from topic cores + computed Maths/Physics/Chemistry), merged into cached 8,800 DB bank = 10,954 total. Extra year tag 'extra', included in all-years practice/simulator.
- 24 notification variants, smart timing (morning/night/streak-at-risk).
- Easter eggs: tap greeting name or Profile footer 7x = CEO Floyd was here; Konami code.
- PWA: full manifest (id/scope/display_override/shortcuts/screenshots/categories/maskable), install prompt, offline SW shell.
- Animations: staggered entrance, press squish, points float, confetti on plan-complete/challenge claim, page transitions, skeleton shimmer class; reduced-motion respected.
- Login: sign-in first, small create-account switch, forgot password, resend verification, Google OAuth button, recovery set-password form.
- NEEDS NADIA (Supabase dashboard): enable Google provider + paste Google OAuth client ID/secret; add redirect URLs https://www.stridecbt.cv/** and https://stridecbt.cv/**; confirm email templates for reset/verify.
