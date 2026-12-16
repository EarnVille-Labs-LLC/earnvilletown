# EarnVille Town for iPhone and iPad

This folder turns EarnVille Town into an App Store app with **Capacitor**.

**How it works**
- **The whole game is inside the app.** `npm run bundle` copies it into `www/`, so the app plays the very first time it's opened, even in Airplane Mode (▶ Play now; signing in waits for the internet).
- **Updates are free and automatic.** When it has internet, the app opens the live game at earnvilletown.com, so every update shows up right away (with the "A new version is ready" banner), and the live game keeps its own offline copy after that.
- **A town played in the copy inside the app is carried over** to the live game the next time the app opens with internet (newest copy of each town wins; nothing is lost).
- You only send Apple a new build when the app itself changes (icon, name, settings). Run `npm run build` before each one, so the copy inside the app is up to date.

- **App name:** EarnVille Town
- **Bundle ID:** `com.earnvillelabs.earnvilletown`
- **Seller:** EarnVille Labs LLC

## What you need

- A Mac with **Xcode** (free in the Mac App Store). Open it once after installing so it finishes setting up.
- **Node.js** (free, the "LTS" download from nodejs.org).
- Your Apple Developer account, signed in to Xcode under **Xcode → Settings → Accounts**.

## One-time setup (about 20 minutes)

1. Download this repository to the Mac (on github.com/vitodolci/earnvilletown, click **Code → Download ZIP** and unzip it).
2. Open the **Terminal** app, type `cd ` (with a space), drag the `app` folder into the Terminal window, and press Return.
3. Type `npm install` and press Return. Wait for it to finish.
4. Type `npm run setup` and press Return. This makes the Xcode project, the app icons and the splash screen, hides the clock and battery bar so the game fills the screen, and lets the game work offline (App-Bound Domains, so the game's offline saver works inside the app).
5. Type `npm run open` and press Return. Xcode opens.

## In Xcode

1. In the left column, click **App** (the blue icon at the top).
2. Click the **Signing & Capabilities** tab. Check **Automatically manage signing** and pick your team (EarnVille Labs LLC) under **Team**.
3. Click the **General** tab. Set **Version** to `1.0` and **Build** to `1`. Under **Supported Destinations**, keep iPhone and iPad.
4. To try it on your own iPad: plug it in, pick it at the top of Xcode, and press the ▶ Play button.

## Send it to Apple

1. At the top of Xcode, choose **Any iOS Device (arm64)** as the device.
2. Menu **Product → Archive**. When it finishes, the Organizer window opens.
3. Click **Distribute App → App Store Connect → Upload**, then Next through the screens.
4. About 15 minutes later the build appears in **App Store Connect → your app → TestFlight**. Install it with the TestFlight app on your iPad to try it.
5. When it looks right, add the build on the App Store page and press **Submit for Review**.

Each new upload needs a higher **Build** number (2, 3, 4 …).

## iCloud sync for Play now towns (after the paid Apple Developer account is ready)

Play now towns (not saved to an account) can be kept in the family's own iCloud, so every iPad and iPhone on the same Apple ID has them. Nothing is sent to EarnVille. The free Personal Team can't use iCloud, so do this once your paid account is set up:

1. In Terminal, in the `app` folder: `npm run icloud`
2. In Xcode, in the left column under **App**, check that **EVCloud.swift** is there. If not, drag it in from the `ios/App/App` folder and tick **App**.
3. **Signing & Capabilities → + Capability → iCloud**, then tick **Key-value storage**.
4. Press ▶. The game finds iCloud by itself; nothing else to turn on.

## Before each new App Store build

In Terminal, in the `app` folder: `npm run build`. This copies the latest game into the app and updates the Xcode project. Then Archive and upload as above.
