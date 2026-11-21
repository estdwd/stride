# stride


## PWA
- `manifest.webmanifest`, `sw.js`, `icons/` — install via Chrome > "Install app" (must be served over HTTPS).
- Streak only counts after a submitted test (updated in `test.html`).
- Notifications: local 7 PM streak reminder works out of the box. For true background push, set `ONESIGNAL_APP_ID` in `app.html`.

## v2
- Run `supabase_v2.sql` once in the Supabase SQL editor (explanations, dashboard settings, leaderboard options, target course).
- Admin > Plan tab > "Dashboard settings": exam countdown, target score, weekly goal, reminder hour/text, leaderboard period/subject/group.
- Missed-question bank and test resume are stored on the device (localStorage).
- OneSignal App ID is set in `app.html`; `sw.js` imports the OneSignal worker. Serve over HTTPS on the exact site URL registered in OneSignal.

## v7
- Run `supabase_v3.sql` once (subjects column, security hardening, indexes). Then run the AUDIT queries at the bottom of it.
- `app.css`, `test.css`, `index.css`, `theme.css`, `theme.js`, `subjects.js` are now separate cached files. Light/dark/auto: Profile > Appearance (or the round button on the login page).
- Data cache: question list (6 h), settings (10 min), tests (10 min, refreshed right after a test), leaderboard (5 min). Admin setting changes can take up to 10 minutes to reach students.
- Pages load from the saved copy first and update in the background, so a new version shows on the second open.
- `_headers` adds basic security headers on Netlify / Cloudflare Pages.

## v8
- New logo + transparent icons (`icons/`), white badge for Android notifications. Reinstall the PWA (or clear site data) to see the new home-screen icon.
- Run `supabase_v4.sql`: 7-day trial and the push scheduler (every 2 h, 7am to 9pm Lagos, only to students who have not studied today). Needs your OneSignal REST key saved in Vault and `site_url` set.
- Push needs: Android Chrome / installed PWA, notifications allowed, then Profile > Notifications > Enable once. iPhone: only works after Add to Home Screen (iOS 16.4+).

## v9
- New flat design (no gradients, glow, blur or glossy shadows). All styling tokens and animations live in `ui.css` (loaded last); `theme.css` is now empty. Light and dark share the same tokens.
- Login page is much lighter: the animated blurred glows, backdrop blur and halftone overlay are gone.
- Practice: your 4 JAMB subjects come first, then the rest of your stream (Sciences / Arts / Commerce), then everything else.
- Sign-up now also stores course + subjects in the account metadata, so a profile that failed to save can heal itself on first open (also when an old profile still says Sciences).
- Free trial is 7 days (run `supabase_v4.sql` once if you have not; the app reads `trial_days` from settings).
- Asset versions bumped to `?v=9` and service worker to `stride-v9` so phones fetch the new files.

## v13
- Login page is now `login.html`. `index.html` is a tiny front door: signed in goes straight to `app.html`, signed out goes to `login.html`.
- Subjects are hardcoded per course in `subjects.js` (`STRIDE_GROUPS`, `STRIDE_LOCKED`). Arts never sees science subjects. English is compulsory for everyone; Mathematics is compulsory for Sciences and Commerce.
- Faster start: database calls run in parallel, notes/plan/challenges/access are saved for reuse, the splash ends as soon as data is ready, and Lucide/marked/DOMPurify no longer block the page.
- Offline: the app opens from the saved sign-in and saved data. A test still needs a connection to be graded and saved.
- Browser console (F12) logs every stat change with before and after values, and every database pull.
- Assets bumped to `?v=13`, service worker `stride-v13`.

## v14
- AI tutor page (sparkles button in the home header). Premium only, 15 messages a day, counted and enforced on the server.
- The AI runs in the `ai-chat` Supabase Edge Function. Your OpenRouter key lives only in Supabase secrets, never in the app.
- Subject fix: subjects are rebuilt before the home and drills read them, so Arts/Commerce no longer see Physics or Chemistry in weak-area drills, review or focus lists.
- Assets bumped to `?v=14`, service worker `stride-v14`.

### Setup (once)
1. Run `supabase_v5.sql` in the Supabase SQL editor.
2. Create a new OpenRouter key (the old one was shared in chat, so revoke it).
3. `supabase secrets set OPENROUTER_API_KEY=your-new-key`
   Optional: `supabase secrets set AI_MODEL=nvidia/nemotron-3.5-super-vl:free AI_DAILY_LIMIT=15`
4. `supabase functions deploy ai-chat`

## v15
- AI tutor runs on Google Gemini (default `gemini-2.5-flash`). The key lives only in Supabase secrets.
- Chat UI (`ai.js`, `ai.css`): "Thinking..." label, limit message in the thread, copy confirmation, Enter sends on phone keyboards, and the stale v14 chat CSS removed.
- The OpenRouter key from v14 is no longer used. Delete `OPENROUTER_API_KEY` from Supabase secrets.

### Setup
1. Run `supabase_v5.sql` once (already done if you ran it for v14).
2. Create a Gemini key in Google AI Studio. Revoke the keys that were shared in chat.
3. `supabase secrets set GEMINI_API_KEY=your-new-key`
   Optional: `supabase secrets set GEMINI_MODEL=gemini-2.5-flash AI_DAILY_LIMIT=15`
4. `supabase functions deploy ai-chat`
