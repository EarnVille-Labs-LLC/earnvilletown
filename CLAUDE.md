# EarnVille Town: notes for Claude

EarnVille Town is a kids' money game (earn, budget, save, spend) at **earnvilletown.com**, owned by **EarnVille Labs LLC**.
Repository: **EarnVille-Labs-LLC/earnvilletown** (moved from vitodolci/earnvilletown).

## Sites (Render static sites, auto-deploy on push)
- **Live:** earnvilletown.com, Render service `srv-dc61qe97lnhs73dnrgp0`, branch `main`.
- **Test:** https://earnvilletown-test.onrender.com, Render service `srv-dccbsqlbedkc73dk89tg`, branch `test`.

## How the owner works
- "put it on test" / "create on test" means push to the `test` branch only. "push it live" means copy that change to `main`.
- Otherwise the default is **live**: commit to `main`, push, then cherry-pick the same commit onto `test`:
  `git fetch origin test && git checkout -B test FETCH_HEAD && git cherry-pick -x <hash>` (fix conflicts by hand), check, `git push origin HEAD:test`, `git checkout main`.
  The `app/` folder differs on `test`; if only play.html matters there, apply just that file's diff.
- After every change: push, say plainly what changed, and send screenshots.
- The owner is not a programmer: plain words, short answers, no jargon. Explain Mac/Xcode/Terminal steps one at a time.
- Add each new player-facing feature to What's New (`WN_RELEASES` in play.html) with a 640x444 jpg in `/whatsnew`. Hall items stay at the top of the list.

## Rules
- Admin data and the admin page are only for **vito@dolcigroup.com** (in firestore.rules and the code). Do not change it.
- Never type passwords for the owner.
- The Firebase config (firebase-config.js) is not secret.
- `firestore.rules` is published by the owner in the Firebase console, not by Claude: give the owner the file to paste.
- All emails (FormSubmit) go to office@earnvillelabs.com.
- No copyrighted characters.
- Kids' privacy: under 13 = no location, no personal info. Play now (guest) players get an anonymous ID only, no location.
- Do not modify the separate Dolci portal repository.

## Checking changes
- play.html is one big file: pull out each inline `<script>` and run `node --check` on it before committing. Also `node --check` hall/*.js and sw.js.
- Test in a headless browser with a stand-in for Firebase (gstatic is blocked in the sandbox), and screenshot what changed.

## Main parts
- `play.html`: the game (sign-in screen, Play now guest play, towns, jobs/mini-games, kids setup, chat by age, friends/invites).
- `hall.html` + `hall/`: the Dolci Hall (board games, computer players; `?solo=Name` = by yourself, used for Play now and offline).
- `admin.html`: owner's admin page (Today, Families, Safety, What they play; Play now players shown with no location).
- `sw.js`: offline saver (keeps the game, hall and Firebase files on the device).
- `privacy.html`, `index.html`, `action.html`.
- `functions/` (evMail): our own emails (confirm email, sign-in link, new password), sent with Postmark (server "EarnVille Town") from noreply@earnvillelabs.com, replies to office@. play.html calls it through `evMail()` and falls back to Firebase's plain email if it fails. Firebase Blaze plan is on. The owner deploys it from their Windows PC: download the repo zip, open Command Prompt in that folder, `firebase deploy --only functions` (token saved with `firebase functions:secrets:set POSTMARK_TOKEN`). Logs: `firebase functions:log --only evMail`. Admin page "📧 Email them again" (on the unconfirmed-email row) calls evMail kind `remindAll` (owner only): counts, asks, then sends a fresh confirm email to every unconfirmed email/password account, at most once a week each (`mailRemind` in Firestore).
- `app/`: the iPhone/iPad app (Capacitor 8, Swift Package Manager). The game ships inside the app (`npm run bundle` copies it into `app/www`); with internet the app opens the live site; towns played offline carry over (`#evimport=`). `npm run setup` (first time), `npm run build` (before each App Store build), `npm run icloud` (iCloud sync for Play now towns, needs the paid Apple Developer account). See app/README.md.

## Where things stand (Dec 2026)
- Apple Developer: waiting on a D-U-N-S number to enroll as EarnVille Labs LLC (organization). Until then Xcode uses the free Personal Team (7-day installs, no iCloud, no TestFlight).
- Firebase email templates are locked for this project (Support or the Blaze plan could unlock); action.html is ready for it.
- Monetization plan: launch free, later a one-time "EarnVille Plus" unlock through Apple in-app purchase (website could use Stripe).
