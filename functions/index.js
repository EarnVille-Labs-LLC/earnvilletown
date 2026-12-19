/* EarnVille Town's own emails.
   The game asks this function to send an email. It makes the secure link with Firebase,
   puts it in our designed email and sends it with Postmark, from noreply@earnvillelabs.com.
   If this isn't set up (or fails), the game sends Firebase's plain email instead. */
const {onRequest} = require('firebase-functions/v2/https');
const {defineSecret, defineString} = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');
const {render, ourLink} = require('./mail');

admin.initializeApp();
const MAIL_FROM = defineString('MAIL_FROM', {default: 'noreply@earnvillelabs.com'});   // any address on the domain verified in Postmark
const POSTMARK_TOKEN = defineSecret('POSTMARK_TOKEN');                                 // the Postmark server's API token (the owner types it in, never in this file)

const ORIGINS = ['https://earnvilletown.com', 'https://www.earnvilletown.com', 'https://earnvilletown-test.onrender.com', 'capacitor://localhost'];
const PER_EMAIL = 5, PER_IP = 30, HOUR = 3600e3;   // at most 5 emails an hour to one address, 30 an hour from one place

async function underLimit(key, max){   // a simple counter in Firestore, so nobody can use this to spam
  const ref = admin.firestore().collection('mailLimits').doc(crypto.createHash('sha256').update(key).digest('hex').slice(0, 40));
  return admin.firestore().runTransaction(async t => {
    const d = (await t.get(ref)).data() || {}, now = Date.now(), times = (d.t || []).filter(x => now - x < HOUR);
    if (times.length >= max) return false;
    times.push(now); t.set(ref, {t: times, exp: new Date(now + HOUR)}); return true;
  });
}
async function postmark(msg){
  const r = await fetch('https://api.postmarkapp.com/email', {method: 'POST', headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-Postmark-Server-Token': POSTMARK_TOKEN.value()}, body: JSON.stringify(msg)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ErrorCode) throw Object.assign(new Error('Postmark: ' + (j.Message || r.status)), {code: 'postmark/' + (j.ErrorCode || r.status)});
}

async function handle(req, res){
  if (req.method !== 'POST') { res.status(405).json({ok: false}); return; }
  try {
    const {kind, url} = req.body || {};
    let email = String((req.body || {}).email || '').trim().toLowerCase();
    if (!['verify', 'signin', 'reset'].includes(kind)) { res.status(400).json({ok: false}); return; }
    const back = ORIGINS.some(o => String(url || '').startsWith(o + '/')) ? url : 'https://earnvilletown.com/play.html';
    if (kind === 'verify') {   // only for the person signed in, to their own email
      const tok = String(req.get('Authorization') || '').replace(/^Bearer /, '');
      const who = await admin.auth().verifyIdToken(tok);
      email = String(who.email || '').toLowerCase();
      if (!email || who.email_verified) { res.json({ok: !!email}); return; }
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) { res.status(400).json({ok: false}); return; }
    if (!(await underLimit('ip:' + (req.ip || ''), PER_IP)) || !(await underLimit('to:' + email, PER_EMAIL))) { res.status(429).json({ok: false, why: 'too many'}); return; }
    let link;
    if (kind === 'verify') link = await admin.auth().generateEmailVerificationLink(email, {url: back});
    else if (kind === 'signin') link = await admin.auth().generateSignInWithEmailLink(email, {url: back, handleCodeInApp: true});
    else {
      try { link = await admin.auth().generatePasswordResetLink(email, {url: back}); }
      catch (e) { if (e.code === 'auth/user-not-found' || e.code === 'auth/email-not-found') { res.json({ok: true}); return; } throw e; }   // don't tell anyone which emails have accounts
    }
    const m = render(kind, ourLink(link, kind));
    await postmark({From: `EarnVille Town <${MAIL_FROM.value()}>`, ReplyTo: 'office@earnvillelabs.com', To: email, Subject: m.subject, HtmlBody: m.html, TextBody: m.text,
      MessageStream: 'outbound', Tag: kind, TrackOpens: false, TrackLinks: 'None'});   // no tracking: these are for families
    res.json({ok: true});
  } catch (e) {
    console.error('evMail', e && e.code, e && e.message);
    res.status(500).json({ok: false});   // the game falls back to Firebase's own email
  }
}
exports.evMail = onRequest({secrets: [POSTMARK_TOKEN], cors: ORIGINS, maxInstances: 5, memory: '256MiB'}, handle);
if (process.env.EV_MAIL_TEST) module.exports.__handle = handle;   // only for the local test
