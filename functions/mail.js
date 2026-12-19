/* The 3 EarnVille emails. Tables and inline styles, so they look right in Gmail, Outlook and Apple Mail. */
const LOGO = 'https://earnvilletown.com/icons/icon-192.png';
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const KINDS = {
  verify: {subject: 'Confirm your email for EarnVille Town', title: 'Confirm your email ✉️',
    text: 'Thanks for making an EarnVille Town account. Tap the button below to confirm this is your email. Then your family\'s towns are saved and safe.',
    btn: '✅ Confirm my email', after: 'If you didn\'t make an account, you can ignore this email.'},
  remind: {subject: 'Please confirm your EarnVille Town email', title: 'One quick step ✉️',
    text: 'We\'ve made our emails better! Your EarnVille Town account still needs its email confirmed. If our first email didn\'t reach you (it may be in Spam), here is a fresh one. Tap the button below, and your family\'s towns are saved and safe.',
    btn: '✅ Confirm my email', after: 'If you didn\'t make an EarnVille Town account, you can ignore this email.'},
  signin: {subject: 'Your EarnVille Town sign-in link', title: 'Sign in 🏡',
    text: 'Tap the button below to sign in. No password needed.',
    btn: '▶ Sign in and play', after: 'This link works one time. If you didn\'t ask to sign in, you can ignore this email.'},
  reset: {subject: 'Reset your EarnVille Town password', title: 'Make a new password 🔑',
    text: 'Someone asked to reset the password for your EarnVille Town account. Tap the button below to pick a new one.',
    btn: '🔑 Make a new password', after: 'This link only works for a short time. If you didn\'t ask for this, you can ignore this email. Your password stays the same.'},
};
function render(kind, link){
  const e = KINDS[kind], href = esc(link);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(e.subject)}</title></head>
<body style="margin:0;padding:0;background:#eef6fb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef6fb;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<tr><td align="center">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:18px;overflow:hidden">
  <tr><td style="background:#13906f;padding:22px 24px" align="center">
   <img src="${LOGO}" width="56" height="56" alt="" style="border-radius:14px;display:block;margin:0 auto 8px;border:0">
   <div style="font-size:22px;font-weight:bold;color:#ffffff">EarnVille Town</div>
  </td></tr>
  <tr><td style="padding:28px 28px 8px">
   <div style="font-size:24px;font-weight:bold;color:#1f3550;margin-bottom:12px">${e.title}</div>
   <div style="font-size:16px;line-height:24px;color:#4a5a70">Hi there!<br><br>${esc(e.text)}</div>
  </td></tr>
  <tr><td align="center" style="padding:22px 28px 10px">
   <a href="${href}" style="display:block;background:#f4b400;color:#1f3550;font-size:20px;font-weight:bold;text-decoration:none;padding:18px 20px;border-radius:14px;text-align:center">${e.btn}</a>
  </td></tr>
  <tr><td style="padding:10px 28px 6px;font-size:13px;line-height:20px;color:#7a8aa0">${esc(e.after)}</td></tr>
  <tr><td style="padding:4px 28px 24px;font-size:12px;line-height:18px;color:#94a3b2">Button not working? Copy this link into your browser:<br><a href="${href}" style="color:#13906f;word-break:break-all">${href}</a></td></tr>
  <tr><td style="background:#f6f8fa;padding:16px 28px;font-size:12px;line-height:18px;color:#94a3b2" align="center">
   EarnVille Labs LLC · earnvilletown.com<br>Questions? Just reply to this email.
  </td></tr>
 </table>
</td></tr></table></body></html>`;
  const text = `EarnVille Town\n\n${e.title}\n\nHi there!\n\n${e.text}\n\n${e.btn.replace(/^\S+\s/, '')}: ${link}\n\n${e.after}\n\nEarnVille Labs LLC · earnvilletown.com`;
  return {subject: e.subject, html, text};
}
/* Firebase makes its links point to its own page. Send them to ours instead:
   sign-in links go straight back to the game, the others to earnvilletown.com/action.html */
function ourLink(fbLink, kind){
  const u = new URL(fbLink), q = u.searchParams, out = new URLSearchParams();
  for (const k of ['mode', 'oobCode', 'apiKey', 'lang']) if (q.get(k)) out.set(k, q.get(k));
  const cont = q.get('continueUrl');
  if (kind === 'signin' && cont) { const c = new URL(cont); for (const [k, v] of out) c.searchParams.set(k, v); return c.toString(); }
  if (cont) out.set('continueUrl', cont);
  return 'https://earnvilletown.com/action.html?' + out.toString();
}
module.exports = {render, ourLink, KINDS};
