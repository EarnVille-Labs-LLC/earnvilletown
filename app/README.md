# EarnVille Town for iPhone and iPad

This folder turns earnvilletown.com into an App Store app with **Capacitor**.
The app opens the live game, so game updates you push to the website show up in the app right away. You only send Apple a new build when the app itself changes (icon, name, settings).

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
