/* Adds iCloud sync for Play now towns to the Xcode project (run once: npm run icloud).
   1) copies native/EVCloud.swift into ios/App/App
   2) points the app's main screen (Main.storyboard) at EVBridgeViewController, which loads EVCloud
   Then in Xcode: make sure EVCloud.swift is in the App folder (drag it in if not, tick "App"),
   and under Signing & Capabilities add + Capability > iCloud and tick Key-value storage.
   Needs the paid Apple Developer account: the free Personal Team can't use iCloud. */
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, 'ios', 'App', 'App');
if (!fs.existsSync(APP)) { console.error('No ios/App/App folder yet. Run npm run setup first.'); process.exit(1); }
fs.copyFileSync(path.join(__dirname, 'native', 'EVCloud.swift'), path.join(APP, 'EVCloud.swift'));
const sb = path.join(APP, 'Base.lproj', 'Main.storyboard');
let s = fs.readFileSync(sb, 'utf8');
if (!s.includes('EVBridgeViewController')) {
  s = s.replace(/customClass="CAPBridgeViewController" customModule="Capacitor"/, 'customClass="EVBridgeViewController" customModule="App" customModuleProvider="target"');
  if (!s.includes('EVBridgeViewController')) { console.error('Could not find the main screen in Main.storyboard. In Xcode, set its class to EVBridgeViewController (module App).'); }
  else fs.writeFileSync(sb, s);
}
console.log('iCloud sync is added. Next, in Xcode: 1) check EVCloud.swift is under App (drag it in if not), 2) Signing & Capabilities > + Capability > iCloud, and tick Key-value storage.');
