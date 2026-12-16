/* 🛡️ EarnVille safety: a word filter for typed messages, 🚩 Report and 🚫 Block.
   Used by the town (play.html) and the Dolci Hall (hall.html).
   - Typed messages (13 and up) go through EVSafe.check(): bad words become ★★★, and phone numbers, emails, web links and
     addresses aren't sent at all (kids shouldn't share those).
   - 🚩 Report saves the report on the reporter's own account (accounts/{uid}.reports, which the admin page reads) and emails the office.
   - 🚫 Block ends the friendship (both friend lines are deleted, so the database stops them seeing your towns and hall),
     remembers the family in data/users/{uid}/prefs/blocked, hides anything they still send, and hides invites from them. */
(() => {
  'use strict';
  const BAD = ['fuck', 'fuk', 'fck', 'shit', 'sh1t', 'bitch', 'b1tch', 'bastard', 'asshole', 'ass', 'arse', 'dick', 'd1ck', 'cock', 'pussy', 'cunt', 'twat', 'wanker',
    'damn', 'goddamn', 'hell', 'crap', 'piss', 'slut', 'whore', 'hoe', 'fag', 'faggot', 'retard', 'retarded', 'nigger', 'nigga', 'spic', 'chink', 'kike', 'tranny',
    'sex', 'sexy', 'porn', 'nude', 'nudes', 'boobs', 'boob', 'tits', 'penis', 'vagina', 'horny', 'rape', 'kys', 'stfu', 'wtf', 'omfg', 'idiot', 'stupid', 'dumb', 'loser', 'shut up', 'kill yourself', 'hate you', 'ugly'];
  const norm = s => String(s).toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's').replace(/7/g, 't');
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const BAD_RE = new RegExp('(^|[^a-z])(' + BAD.map(w => [...w].map(ch => ch === ' ' ? '[^a-z]*' : '[' + esc(ch) + '*#]').join('')).join('|') + ')(e?s|ed|ing|er|y)?(?=[^a-z]|$)', 'gi');
  const PRIVATE = [
    [/\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/i, 'an email address'],
    [/(\+?\d[\s().-]*){7,}/, 'a phone number'],
    [/\b(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|tv|me|co|app|us|ly)\b/i, 'a web link'],
    [/\b\d{1,5}\s+\w+(\s\w+)?\s+(st|street|ave|avenue|rd|road|dr|drive|ln|lane|ct|court|blvd|way|cir|circle)\b/i, 'an address'],
    [/\b(snap(chat)?|insta(gram)?|tiktok|discord|whatsapp|kik|telegram|my number|my address|where do you live|what school)\b/i, 'how to find you somewhere else']];
  /* check a typed message: {ok, text, why}. ok false means don't send it. */
  function check(text){
    let t = String(text || '').replace(/\s+/g, ' ').trim();
    for (const [re, what] of PRIVATE) if (re.test(t) || re.test(norm(t))) return {ok: false, text: t, why: `For safety, messages can't include ${what}.`};
    let out = '', n = norm(t), last = 0, hit = false; BAD_RE.lastIndex = 0; let m;
    while ((m = BAD_RE.exec(n))) { const start = m.index + m[1].length, end = m.index + m[0].length; out += t.slice(last, start) + '★'.repeat(Math.min(5, Math.max(3, end - start))); last = end; hit = true; }
    out += t.slice(last);
    return {ok: true, text: out, hit};
  }
  const mask = t => check(t).text;   // for showing a message someone else typed

  /* 🏷️ names (towns and kids) are checked harder than chat: words hidden inside other words ("Fatassville"), spaces, dots,
     repeated letters and look-alike numbers are all caught, plus slurs and hate words. */
  const NAME_HIDDEN = ['fuck', 'phuck', 'phuk', 'fuk', 'fck', 'shit', 'sht', 'bitch', 'btch', 'biatch', 'cunt', 'nigg', 'nigga', 'niga', 'negro', 'faggot', 'fagg', 'whore', 'slut', 'rapist', 'raping', 'retard', 'pussy', 'penis', 'vagina', 'porn', 'boob', 'titty', 'tits', 'asshole', 'dumbass', 'fatass', 'jackass', 'badass', 'smartass', 'kissass', 'bastard', 'dickhead', 'dickface', 'cock', 'wanker', 'twat', 'nazi', 'hitler', 'kkk', 'swastika', 'kike', 'spic', 'chink', 'gook', 'wetback', 'beaner', 'raghead', 'towelhead', 'sandnigg', 'coon', 'jigaboo', 'porchmonkey', 'tranny', 'dyke', 'queer', 'lesbo', 'molest', 'sexy', 'horny', 'nude', 'naked', 'jizz', 'dildo', 'orgasm', 'killyourself', 'suicide', 'killall', 'gasthe', 'buttface', 'butthead', 'butthole', 'chingchong', 'jewtown', 'jewville', 'jewland', 'whitepower', 'whitepride', 'blacklivesdont', 'goddam', 'piss', 'douche', 'skank', 'milf', 'incel', 'stfu', 'wtf', 'omfg', 'lmfao'];
  const NAME_WORDS = ['pedo', 'pedophile', 'nga', 'homo', 'cum', 'anal', 'damn', 'crap', 'hoe', 'hoes', 'thot', 'simp', 'heil', 'kys', 'ass', 'arse', 'fag', 'gay', 'hell', 'sex', 'nig', 'jew', 'jap', 'paki', 'gyp', 'gypsy', 'tard', 'moron', 'idiot', 'stupid', 'dumb', 'loser', 'ugly', 'fat', 'fatty', 'hate', 'kill', 'die', 'dead', 'murder', 'trash', 'poop', 'butt', 'fart', 'pee', 'sucks', 'suck', 'weirdo', 'freak', 'slave', 'slaves', 'ghetto', 'thug'];
  const OK_INSIDE = ['class', 'pass', 'mass', 'bass', 'grass', 'glass', 'brass', 'assess', 'assist', 'cassid', 'hello', 'shell', 'michelle', 'scunthorpe', 'cocktail', 'peacock', 'hancock', 'woodcock', 'shitake', 'hoedown', 'shoe', 'documen', 'cumber', 'cucumber', 'circum', 'cockatoo', 'cockatiel', 'pussycat', 'pussywillow', 'peniston', 'scrap', 'jewel', 'jewish', 'scum', 'analys', 'canal', 'banal', 'anale', 'penistone', 'homer', 'homemade', 'homes', 'homey', 'homework', 'cockroach', 'cockpit', 'peacock', 'dickens', 'craps', 'pissarro', 'boobook', 'butte', 'button', 'butter', 'buttercup', 'kunta', 'nigeria', 'niger', 'snigger', 'spice', 'spick', 'spicy', 'coonhound', 'raccoon', 'cocoon', 'tycoon', 'damnation'];
  const squash = s => norm(s).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');   // "F.u u u-c k" → "fuck"
  function badName(name){
    const raw = String(name || ''); if (!raw.trim()) return '';
    const c = check(raw); if (!c.ok) return c.why.replace('messages', 'names');
    if (c.hit) return 'That name has a word we don\'t use in EarnVille. Please pick a kind name.';
    let sq = squash(raw), sq2 = norm(raw).replace(/[^a-z]/g, '');
    for (const ok of OK_INSIDE) { sq = sq.split(squash(ok)).join('_'); sq2 = sq2.split(ok).join('_'); }
    for (const w of NAME_HIDDEN) { const q = squash(w); if ((q === w && q.length >= 4 && sq.includes(q)) || sq2.includes(w)) return 'That name has a word we don\'t use in EarnVille. Please pick a kind name.'; }
    const words = norm(raw).split(/[^a-z]+/).filter(Boolean);
    for (const w of words) if (NAME_WORDS.includes(w) || NAME_WORDS.includes(w.replace(/(.)\1+/g, '$1')) || NAME_WORDS.some(b => ['s', 'y', 'ies', 'ville', 'vill', 'town', 'land', 'city', 'face', 'head', 'hole', 'burg', 'ton', 'opolis', 'ford', 'field', 'wood', 'berg'].some(x => w === b + x) && !['butte', 'deady', 'feet'].includes(w))) return 'That name has a word we don\'t use in EarnVille. Please pick a kind name.';
    return '';
  }

  /* who I've blocked: family uid → {email, name, at} */
  let blocked = {}, loaded = false, loading = null;
  const fb = () => (window.firebase && firebase.auth && firebase.auth().currentUser) ? {u: firebase.auth().currentUser, db: firebase.firestore()} : null;
  const ref = f => f.db.doc('data/users/' + f.u.uid + '/prefs/blocked/all');
  try { blocked = JSON.parse(localStorage.getItem('ev-blocked') || '{}') || {}; } catch (e) { blocked = {}; }
  function load(){
    if (loaded) return Promise.resolve(blocked); if (loading) return loading;
    const f = fb(); if (!f) return Promise.resolve(blocked);
    return (loading = ref(f).get().then(g => { if (g.exists && g.data().list) blocked = g.data().list; loaded = true; try { localStorage.setItem('ev-blocked', JSON.stringify(blocked)); } catch (e) {} return blocked; }).catch(() => blocked));
  }
  const isBlocked = uid => !!(uid && blocked[uid]);
  async function saveBlocked(){ try { localStorage.setItem('ev-blocked', JSON.stringify(blocked)); } catch (e) {} const f = fb(); if (f) await ref(f).set({list: blocked, at: Date.now()}); }
  async function block(p){
    const f = fb(); if (!p || !p.uid || (f && p.uid === f.u.uid)) return false;
    blocked[p.uid] = {name: String(p.name || '').slice(0, 40), email: String(p.email || '').slice(0, 120), at: Date.now()};
    await saveBlocked();
    if (f) { try { await Promise.all([f.db.collection('friends/' + f.u.uid + '/with').doc(p.uid).delete(), f.db.collection('friends/' + p.uid + '/with').doc(f.u.uid).delete()]); } catch (e) { console.warn('unfriend', e); } }
    report({...p, why: 'Blocked', auto: true}).catch(() => {});
    return true;
  }
  async function unblock(uid){ delete blocked[uid]; await saveBlocked(); }

  /* 🚩 a report: who, why, and the last few things they said */
  async function report(p){
    const f = fb(), at = Date.now(), test = !/(^|\.)earnvilletown\.com$/.test(location.hostname);
    const r = {at, aboutUid: String(p.uid || ''), aboutName: String(p.name || '').slice(0, 40), aboutEmail: String(p.email || '').slice(0, 120), why: String(p.why || '').slice(0, 60),
      said: (p.msgs || []).slice(-5).map(m => String(m).slice(0, 160)), where: String(p.where || '').slice(0, 60), by: String(p.by || '').slice(0, 40), page: location.pathname};
    if (f) await f.db.collection('accounts').doc(f.u.uid).set({reports: firebase.firestore.FieldValue.arrayUnion(r), reportAt: at}, {merge: true});
    if (!p.auto) try {
      fetch('https://formsubmit.co/ajax/office@earnvillelabs.com', {method: 'POST', headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        body: JSON.stringify({_subject: `${test ? '[TEST] ' : ''}🚩 EarnVille report: ${r.why} — ${r.aboutName || 'a player'}`, _template: 'table', _captcha: 'false',
          'Reported player': `${r.aboutName} (${r.aboutEmail || r.aboutUid})`, 'Reason': r.why, 'What they said': r.said.join(' | ') || '(nothing saved)', 'Where': r.where,
          'Reported by': `${r.by} (${f ? f.u.email : '?'})`, 'When': new Date(at).toLocaleString('en-US', {timeZone: 'America/Detroit'}) + ' (Detroit time)'})}).catch(() => {});
    } catch (e) {}
    return true;
  }

  /* the little window: 🚩 Report or 🚫 Block someone */
  const css = `.evsf[hidden]{display:none!important}.evsf{position:fixed;inset:0;z-index:100000;background:rgba(15,30,50,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Nunito,system-ui,sans-serif}
  .evsf .sfbox{background:#fff;border-radius:20px;max-width:380px;width:100%;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.3);color:#17283a;text-align:center}
  .evsf h3{margin:4px 0 6px;font-size:20px}.evsf p{margin:6px 0;font-size:14px;color:#3d4b5a}.evsf .sfbig{font-size:40px}
  .evsf .sfbtns{display:flex;flex-direction:column;gap:8px;margin-top:12px}.evsf button{border:0;border-radius:14px;padding:12px;font:800 16px Nunito,system-ui,sans-serif;cursor:pointer}
  .evsf .sfrep{background:#fff1e0;color:#8a4b00}.evsf .sfblk{background:#fde8e8;color:#a32020}.evsf .sfno{background:#eef2f6;color:#1f3550}.evsf .sfgo{background:#c8202f;color:#fff}.evsf .sfok{background:#1f9a5a;color:#fff}
  .evsf .sfwhy{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.evsf .sfwhy button{background:#f3f6fa;color:#1f3550;font-size:14px;padding:12px 8px}.evsf .sfwhy button.on{background:#fff1e0;box-shadow:inset 0 0 0 2px #f4b400}
  .evsf .sfsaid{background:#f7f8fa;border-radius:10px;padding:6px 10px;font-size:13px;text-align:left;max-height:90px;overflow:auto;margin:8px 0}`;
  function pop(html, wire){
    if (!document.getElementById('evsfCss')) { const s = document.createElement('style'); s.id = 'evsfCss'; s.textContent = css; document.head.appendChild(s); }
    let el = document.getElementById('evsf'); if (!el) { el = document.createElement('div'); el.id = 'evsf'; el.className = 'evsf'; document.body.appendChild(el); el.addEventListener('click', e => { if (e.target === el) close(); }); }
    el.innerHTML = `<div class="sfbox" role="dialog" aria-modal="true">${html}</div>`; el.hidden = false; wire(el);
  }
  const close = () => { const el = document.getElementById('evsf'); if (el) el.hidden = true; };
  const h = s => String(s || '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  /* p: {uid (their family), name, email?, msgs: [what they said], where, by (my name)}; done(kind) after reporting or blocking */
  function menu(p, done){
    const f = fb(); if (!p || !p.uid || (f && p.uid === f.u.uid)) return;
    pop(`<div class="sfbig">🛡️</div><h3>${h(p.name || 'This player')}</h3><p>Is someone being mean, using bad words, or asking where you live? Tell a grown-up, and you can report or block them.</p>
      <div class="sfbtns"><button type="button" class="sfrep" data-a="rep">🚩 Report</button><button type="button" class="sfblk" data-a="blk">🚫 Block</button><button type="button" class="sfno" data-a="x">Cancel</button></div>`, el => {
      el.querySelector('[data-a=x]').onclick = close;
      el.querySelector('[data-a=rep]').onclick = () => reportMenu(p, done);
      el.querySelector('[data-a=blk]').onclick = () => blockMenu(p, done);
    });
  }
  function reportMenu(p, done){
    let why = '';
    const said = (p.msgs || []).slice(-5);
    pop(`<div class="sfbig">🚩</div><h3>Report ${h(p.name || 'this player')}</h3><p>What happened?</p>
      <div class="sfwhy">${['😠 Mean or bullying', '🤬 Bad words', '🏠 Asked where I live', '🙁 Something else'].map(w => `<button type="button" data-w="${h(w)}">${w}</button>`).join('')}</div>
      ${said.length ? `<p style="margin-top:10px">These messages go with the report:</p><div class="sfsaid">${said.map(m => `• ${h(m)}`).join('<br>')}</div>` : ''}
      <div class="sfbtns"><button type="button" class="sfgo" data-a="send" disabled style="opacity:.5">🚩 Send report</button><button type="button" class="sfno" data-a="x">Cancel</button></div>`, el => {
      const send = el.querySelector('[data-a=send]');
      el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { why = b.dataset.w; el.querySelectorAll('[data-w]').forEach(x => x.classList.toggle('on', x === b)); send.disabled = false; send.style.opacity = 1; });
      el.querySelector('[data-a=x]').onclick = close;
      send.onclick = async () => { send.disabled = true; send.textContent = 'Sending…';
        try { await report({...p, why}); } catch (e) { console.warn('report', e); }
        pop(`<div class="sfbig">✅</div><h3>Thanks for telling us</h3><p>We'll look at it. Want to stop playing with ${h(p.name || 'them')} too?</p>
          <div class="sfbtns"><button type="button" class="sfblk" data-a="blk">🚫 Block ${h(p.name || 'them')}</button><button type="button" class="sfok" data-a="x">Done</button></div>`, el2 => {
          el2.querySelector('[data-a=x]').onclick = () => { close(); if (done) done('report'); };
          el2.querySelector('[data-a=blk]').onclick = () => blockMenu(p, done); }); };
    });
  }
  function blockMenu(p, done){
    pop(`<div class="sfbig">🚫</div><h3>Block ${h(p.name || 'this player')}?</h3><p>You won't be friends anymore. You won't see their messages, they can't visit your towns or your hall, and they can't join your games or send you invites.</p><p>A parent can unblock them later in 👫 Friends.</p>
      <div class="sfbtns"><button type="button" class="sfgo" data-a="ok">🚫 Yes, block</button><button type="button" class="sfno" data-a="x">Cancel</button></div>`, el => {
      el.querySelector('[data-a=x]').onclick = close;
      el.querySelector('[data-a=ok]').onclick = async () => { const b = el.querySelector('[data-a=ok]'); b.disabled = true; b.textContent = 'Blocking…';
        try { await block(p); } catch (e) { console.warn('block', e); }
        pop(`<div class="sfbig">✅</div><h3>${h(p.name || 'They')} ${p.name ? 'is' : 'are'} blocked</h3><p>You won't see them anymore.</p><div class="sfbtns"><button type="button" class="sfok" data-a="x">OK</button></div>`, el2 => {
          el2.querySelector('[data-a=x]').onclick = () => { close(); if (done) done('block'); }; }); };
    });
  }
  window.EVSafe = {check, mask, badName, load, isBlocked, blocked: () => blocked, block, unblock, report, menu};
  setTimeout(() => { load(); }, 3000);
})();
