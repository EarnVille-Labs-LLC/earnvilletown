/* Copies the game into www/, so it ships inside the app and plays the very first time, even with no internet.
   Run before each App Store build (npm run setup and npm run build do it for you). The live game at
   earnvilletown.com still gets every update right away; this copy is only used when the app can't reach it. */
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..'), OUT = path.join(__dirname, 'www');
const FILES = ['play.html', 'hall.html', 'firebase-config.js', 'demo-town.json', 'apple-touch-icon.png', 'privacy.html', 'manifest.webmanifest'];
const DIRS = ['hall', 'icons', 'whatsnew'];
const copyDir = (a, b) => { fs.mkdirSync(b, {recursive: true}); for (const f of fs.readdirSync(a)) { const s = path.join(a, f), d = path.join(b, f); fs.statSync(s).isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d); } };
let n = 0;
for (const f of FILES) if (fs.existsSync(path.join(SRC, f))) { fs.copyFileSync(path.join(SRC, f), path.join(OUT, f)); n++; }
for (const d of DIRS) if (fs.existsSync(path.join(SRC, d))) { copyDir(path.join(SRC, d), path.join(OUT, d)); n++; }
console.log(`Copied the game into www/ (${n} files and folders). The app now plays even with no internet.`);
