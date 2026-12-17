# Stride (React) v16

**Run:** open `index.html` in the project folder. It is already built (`stride.js`, `stride.css`). No install, no JSX in the browser.

**Rebuild after editing `src/`:** `npm install && npm run build` (esbuild; rewrites `index.html`, `stride.js`, `stride.css`, `sw.js`, `manifest.webmanifest`).

## Everything is in React
Sign-up and sign-in, Home, Practice, the test runner (timer, autosave, resume, review, retry), Notes, Announcements,
Analytics, Profile, Premium receipts, AI tutor, and the **admin console** (Profile › Admin panel, admins only).

Admin console tabs: Overview (live stats, charts, export), Users (search, filters, plan, stats, admin role, suspend, reset, delete),
Questions (list, edit, bulk upload with the same parser as before, delete by filter), Content (notes, challenges,
announcements, daily plan, dashboard), Payments (receipts, approve, reject, revoke), Settings (payment details, admins).

## SQL to run in Supabase (in this order, once)
1. `sql/supabase_v6.sql`: streak fixes (server-side `record_streak`, a 0 streak can't be "done today", repairs
   accounts stuck at "locked in" with 0), `subjects_with_questions`, and the corrected `admin_set_profile`.
2. The admin setup SQL you already ran for the classic admin page is still required (it defines the `admin_*` functions).
   Earlier SQL (`supabase_v2`–`v5`, the stride-v6 activity SQL) stays as it was.

## Subjects without questions
Only subjects that have questions are selectable. Other subjects show as "(soon)" and cannot be started, in Practice,
Home, or the mock. Start is blocked if no usable subject is picked.

## Gemini key
Encrypted with AES-256-GCM in `src/lib/secret.js` and decrypted in memory on first use. To change it: `npm run encrypt-key -- NEW_KEY`.
This is obfuscation, not protection: restrict the key to your domain and set a quota cap in Google AI Studio.
