/* EarnVille Hall: the game. Walk around the Dolci Hall with your friends, chat, and play games at the card tables. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = window.esc;
const H = window.HALL, GAMES = window.GAMES;
const FRESH = 45000, SEND_GAP = 500, BEAT = 15000;
const qs = new URLSearchParams(location.search);

/* ---------- little helpers ---------- */
let toastT = 0;
function toast(t, kind = ''){ const el = $('toast'); el.innerHTML = t; el.className = 'toast show ' + kind; clearTimeout(toastT); toastT = setTimeout(() => { el.className = 'toast'; }, 3600); }
let actx = null;
function chime(kind = 'pop'){
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (kind === 'turn') {   // your turn: one soft, low ping
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = 'sine'; o.frequency.value = 523; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + .45);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .5); return;
    }
    const notes = kind === 'invite' ? [523, 659, 784, 1047] : kind === 'msg' ? [880] : [660, 880];
    notes.forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, actx.currentTime + i * .1); g.gain.linearRampToValueAtTime(.12, actx.currentTime + i * .1 + .02); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + i * .1 + .35); o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + i * .1); o.stop(actx.currentTime + i * .1 + .4); });
  } catch (e) {}
}
let titleT = 0;
function notifyAway(title, body){
  if (!document.hidden) return;
  clearInterval(titleT); let on = false; titleT = setInterval(() => { document.title = (on = !on) ? '🔔 ' + title : hallName() + ' · EarnVille'; }, 1000);
  try { if (window.Notification && Notification.permission === 'granted') new Notification(title, {body, icon: '/icons/icon-192.png', tag: 'evhall'}); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { clearInterval(titleT); document.title = hallName() + ' · EarnVille'; } });
const fresh = d => d && Date.now() - (d.at || 0) < FRESH;
const short = email => String(email || '').split('@')[0];
const nice = email => { const w = short(email).split(/[._\-+0-9]+/).filter(Boolean)[0] || short(email) || 'A friend'; return w.charAt(0).toUpperCase() + w.slice(1); };   // vito.dolci@… → Vito

/* ---------- who I am ---------- */
const me = {pid: '', name: '', look: null, x: H.SPAWN[0], y: H.SPAWN[1], path: [], phase: 0, walking: false, flip: false, back: false,
  game: null,          // {t: table, g: game id, s: my seat (-1 = watching), c: chair}
  msgs: [], msgN: 0, act: null, score: null, wave: 0};
let host = '', hallUnsub = null, docs = {}, view = {}, lastSent = 0, sentStr = '', kids = [], friends = [], looks = {};
const HOSTNAME = {};

/* ---------- start: sign in, pick who's playing, walk in ---------- */
async function boot(){
  show('load');
  const user = await NET.start();
  if (!user) { show('sign'); return; }
  if (!NET.mock && !user.verified) { $('verifyEmail').textContent = user.email; show('verify'); return; }
  $('who').textContent = user.email;
  if (NET.solo) { document.body.classList.add('solo'); setTimeout(() => toast(navigator.onLine === false ? '📴 No internet: you\'re playing by yourself with computer players. Friends come back when you\'re online.' : '🙂 You\'re playing by yourself with computer players. A grown-up can save your town to play with friends.', 'good'), 2500); }
  const fr = NET.friends().catch(() => []);   // all at the same time, not one after another
  try { [kids, looks] = await Promise.all([NET.kids(), NET.hallLooks()]); } catch (e) { console.warn(e); kids = []; }
  friends = await fr;
  friends.forEach(f => { HOSTNAME[f.uid] = nice(f.email) + "'s"; }); HOSTNAME[user.uid] = 'Your';
  if (!kids.length) kids = [{id: user.uid.slice(0, 12) + '-guest', name: short(user.email).slice(0, 20) || 'Player', guest: true}];
  let saved = qs.get('kid') || localStorage.getItem('evhall-kid:' + user.uid), pick = kids.find(k => k.id === saved);
  if (!pick && qs.get('kid') && qs.get('pick') == null) {   // the town you came from may still be saving to your account: look again before asking who's playing
    for (let i = 0; i < 4 && !pick; i++) { await new Promise(ok => setTimeout(ok, 1500)); try { kids = await NET.kids(); } catch (e) {} pick = kids.find(k => k.id === saved); }
    if (!pick) { saved = localStorage.getItem('evhall-kid:' + user.uid); pick = kids.find(k => k.id === saved); }
  }
  if (kids.length === 1) enterAs(kids[0]);
  else if (pick && qs.get('pick') == null) enterAs(pick);   // ?kid= comes from tapping Go inside in EarnVille Town
  else pickKid();
}
function show(id){ for (const s of ['load', 'sign', 'verify', 'kids']) $('scr-' + s).hidden = s !== id; $('gate').hidden = !id; }
async function pickKid(){
  show('kids');
  $('kidList').innerHTML = kids.map(k => `<button type="button" class="kidbtn" data-kid="${esc(k.id)}"><canvas width="180" height="220"></canvas><b>${esc(k.name)}</b></button>`).join('');
  const btns = [...$('kidList').querySelectorAll('[data-kid]')], Ls = await Promise.all(btns.map(b => lookFor(kids.find(x => x.id === b.dataset.kid))));
  for (const [i, b] of btns.entries()) {
    const k = kids.find(x => x.id === b.dataset.kid), L = Ls[i];
    const cv = b.querySelector('canvas'), c = cv.getContext('2d'); c.clearRect(0, 0, 180, 220); drawPerson(c, 90, 205, L, {s: 1.35});
    b.onclick = () => enterAs(k);
  }
}
async function lookFor(k){
  if (looks[k.id]) return cleanLook(looks[k.id]);
  if (k.guest) return lookDefault(false);
  if (!k._town) { const t = await NET.kidLook(k); k._town = t ? (t.hlook ? cleanLook(t.hlook) : lookFromTown(t.person, t.look)) : lookDefault(false); }   // a look made in Town's Me comes along
  return k._town;
}
async function enterAs(k){
  show('load');
  me.pid = k.id; me.name = k.name; me.look = cleanLook(await lookFor(k));
  try { const info = k.guest ? null : await NET.kidLook(k); me.canType = canType(info && info.kid); } catch (e) { me.canType = false; }   // ✍️ typing is for 13 and up (a parent can turn it off)
  $('chatForm').hidden = !me.canType; $('chatNote').textContent = me.canType ? 'Be kind! Some players only see that you sent a message.' : 'Tap a message to send it.';
  if (innerWidth < 700) { cam.zoom = 2.2; centerOn(me.x, me.y); }
  localStorage.setItem('evhall-kid:' + NET.user.uid, k.id);
  $('gate').hidden = true; $('app').hidden = false;
  if (!looks[k.id]) { looks[k.id] = me.look; NET.saveHallLook(k.id, me.look); setTimeout(() => { toast(`👋 Welcome to the ${hallName()}, ${esc(me.name)}! Change how you look in the 👕 closet in your house.`, 'good'); }, 900); }
  // go to the hall where friends are; if nobody is around, your own
  let best = NET.hostFor(), most = 0;
  const want = qs.get('host'), wanted = want && !NET.mock && (want === NET.user.uid || friends.some(f => f.uid === want));   // the hall you walked into from a town
  if (wanted) { best = want; most = 1e9; }
  if (!NET.mock && !wanted) { const ns = await Promise.all(friends.map(f => NET.hallPeek(f.uid).then(l => l.length).catch(() => 0))); friends.forEach((f, i) => { if (ns[i] > most) { most = ns[i]; best = f.uid; } }); }   // look in every friend's hall at once
  const back = resumeAfterUpdate(k.id, best);
  joinHall(back ? back.host : best);
  if (back) restoreAfterUpdate(back); else welcomeSong();
  watchInvites();
  requestAnimationFrame(frame);
  setInterval(() => send(true), BEAT);
  setInterval(driver, 600);
  setInterval(lookAround, 30000); setTimeout(lookAround, 8000);
}
function joinHall(h){
  if (hallUnsub) { try { hallUnsub(); } catch (e) {} NET.hallLeave(host, me.pid); }
  host = h; docs = {}; view = {}; seenAct = {}; seenMsg = {}; firstLoad = true; me.game = null; me.score = null; me.act = null; me.path = []; me.x = H.SPAWN[0] + Math.random() * .6; me.y = H.SPAWN[1] - Math.random() * .6;
  closeGame();
  watchStyle();
  watchTrophies();
  hallUnsub = NET.hallListen(host, gotDocs, e => { toast('The hall could not load' + (e && e.code ? ` (${String(e.code).replace(/^.*\//, '')})` : '') + '. Check your internet and try again.', 'warn'); });
  send(true);
}
/* ---------- the hall's style: Italian club (default) or Polish hall ---------- */
let styleUnsub = null, styleSet = undefined;
const S = window.EVStyle;
const hallName = () => S.hallName(H.style);
const myHall = () => NET.mock || host === NET.user.uid;
function applyStyle(st){
  H.setStyle(st || S.DEFAULT); document.body.classList.toggle('polish', H.style === 'polish');
  const vn = qs.get('vf') === host && qs.get('vn');   // came from the friend's town: say whose it is by their town's name too
  const mine = HOSTNAME[host] === 'Your' || (myHall() && !qs.get('vf')), tn = mine ? qs.get('tn') : vn;   // 🏡 the town's name goes first, so you always know whose hall this is
  $('hallName').textContent = tn ? '🏡 ' + tn : (mine ? '🏡 My Town' : '🏡 ' + (HOSTNAME[host] && HOSTNAME[host] !== 'Your' ? HOSTNAME[host] + ' Town' : 'Friend\'s Town'));   // the same Town box as outside
  document.title = hallName() + ' · EarnVille';
  const q = document.querySelector('#quick button:last-child'); if (q) q.textContent = H.style === 'polish' ? 'Na zdrowie! 🥳' : 'Salute! 🥳';
  $('styleBtn').hidden = !myHall();
}
function watchStyle(){
  if (styleUnsub) { try { styleUnsub(); } catch (e) {} }
  styleSet = undefined;
  applyStyle(S.cached ? S.cached(host) : null);
  const h = host;
  styleUnsub = NET.watchStyle(host, st => { if (h !== host) return; const first = styleSet === undefined; styleSet = st; applyStyle(st);
    if (first && st === null && myHall() && !NET.mock) setTimeout(() => pickStyle(true), 1200); });   // your own hall, never picked: choose now
}
/* pick how your hall looks (the first time, or with 🎨 Hall style) */
function pickStyle(first){
  if (!myHall()) return;
  let pick = H.style;   // tap back and forth between the two, then confirm
  const card = k => { const t = S.STYLES[k]; return `<button type="button" class="stylepick" data-st="${k}"><img src="${t.pic}" alt=""><b>${t.icon} ${t.name}</b><small>${t.blurb}</small></button>`; };
  pop(`<div class="bigic">🏛️</div><h2>${first ? 'Pick your hall' : 'Change your hall'}</h2><p>Tap each one to look, then confirm. Friends see it when they visit, and you can change it any time with 🎨 Hall style.</p>
    <div class="stylepicks">${card('italian')}${card('polish')}</div><div class="btns"><button type="button" class="go" data-ok="1"></button>${first ? '' : '<button type="button" data-no="1">Cancel</button>'}</div>`, b => {
    const paint = () => { b.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x.dataset.st === pick)); b.querySelector('[data-ok]').textContent = `✅ Yes, make it the ${S.STYLES[pick].name}`; };
    for (const x of b.querySelectorAll('[data-st]')) x.onclick = () => { pick = x.dataset.st; paint(); };
    const no = b.querySelector('[data-no]'); if (no) no.onclick = () => closePop();
    b.querySelector('[data-ok]').onclick = async () => { const st = pick; closePop(); applyStyle(st); styleSet = st;
      try { await NET.setStyle(st); toast(`${S.STYLES[st].icon} Your hall is now the ${S.STYLES[st].name}!`, 'good'); } catch (e) { toast('That did not save. Check your internet and try again.', 'warn'); } };
    paint();
  });
}

/* every 30 seconds: are more friends in another hall? */
async function lookAround(){
  if (NET.mock || !friends.length) return;
  const here = others().length;
  for (const f of friends) if (f.uid !== host) { const list = await NET.hallPeek(f.uid); if (list.length > Math.max(0, here) && !me.game) { const names = list.map(d => d.name).slice(0, 3).join(', ');
    toast(`🏛️ ${esc(names)} ${list.length === 1 ? 'is' : 'are'} in ${esc(short(f.email))}'s hall. <button type="button" class="tbtn" id="goHall">Go there</button>`, 'good');
    const b = $('goHall'); if (b) b.onclick = () => joinHall(f.uid); return; } }
}
window.addEventListener('pagehide', () => { if (host && me.pid && !updating) NET.hallLeave(host, me.pid); });

/* ---------- what everyone in the hall sends ---------- */
let seenAct = {}, seenMsg = {}, firstLoad = true;
function gotDocs(all){
  const now = Date.now();
  for (const [id, d] of Object.entries(all)) {
    if (id === me.pid) continue;
    if (window.EVSafe && d && EVSafe.isBlocked(d.uid)) { delete all[id]; continue; }   // 🚫 someone you blocked: not seen, not heard
    const was = docs[id];
    docs[id] = d;
    if (!fresh(d)) continue;
    if (!view[id]) view[id] = {x: +d.x || 0, y: +d.y || 0, phase: 0, flip: false, back: false, walking: false};
    if ((!was || !fresh(was)) && !firstLoad) { toast(`👫 ${esc(d.name)} came into the hall!`, 'good'); chime(); }
    // invites
    if (d.act && d.act.k === 'inv' && d.actAt && seenAct[id] !== d.actAt) { seenAct[id] = d.actAt; if (now - d.actAt < 90000 && !firstLoad) gotInvite(id, d); }
    // chat
    if (Array.isArray(d.msg)) for (const m of d.msg) { const k = id + ':' + m.i; if (seenMsg[k]) continue; seenMsg[k] = 1; if (!firstLoad && (m.to === 'all' || (me.game && m.to === me.game.g))) newMsg(id, d.name, m); }
  }
  for (const id of Object.keys(docs)) if (!all[id]) { if (fresh(docs[id])) toast(`👋 ${esc(docs[id].name)} left the hall.`); delete docs[id]; delete view[id]; }
  firstLoad = false;
  renderChat(); updateTables(); renderPeople();
}
/* the games I've written: the one I'm in, plus the last one I left (so my last move there isn't lost) */
function putScore(sc){
  const keep = {[sc.g]: sc};
  if (me.score) for (const [g, x] of Object.entries(me.score)) if (g !== sc.g && Date.now() - x.at < 600000 && Object.keys(keep).length < 3) keep[g] = x;
  me.score = keep;
}
const others = () => Object.entries(docs).filter(([id, d]) => fresh(d)).map(([id, d]) => ({id, d}));
function myDoc(){
  return {uid: NET.user.uid, name: String(me.name).slice(0, 40), role: 'hall', look: me.look, x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, moving: !!me.path.length, ride: me.dance ? 'dance' : null,
    msg: me.msgs.slice(-15), msgAt: me.msgs.length ? me.msgs[me.msgs.length - 1].at : 0, act: me.act, actAt: me.act ? me.act.at : 0,
    game: me.game, gameAt: me.game ? Date.now() : 0, score: me.score, at: Date.now()};
}
function send(force){
  if (!host || !me.pid) return;
  const now = Date.now();
  if (!force && now - lastSent < SEND_GAP) { clearTimeout(send.t); send.t = setTimeout(() => send(), SEND_GAP - (now - lastSent)); return; }
  const d = myDoc(), str = JSON.stringify({...d, at: 0, gameAt: 0});
  if (!force && str === sentStr) return;
  sentStr = str; lastSent = now;
  NET.hallWrite(host, me.pid, d).catch(e => { console.warn('send', e); if (!send.told) { send.told = 1; toast('Could not reach the hall. Check your internet.', 'warn'); } });
}

/* ---------- tables: which game is at each one ---------- */
let tableGames = {};   // T1 -> {st, n, players: [...], watchers: [...]}
function allDocs(){ const out = others().map(o => [o.id, o.d]); out.push([me.pid, myDoc()]); return out; }
function latestState(gid){
  let best = null;
  for (const [id, d] of allDocs()) { const sc = d.score && d.score[gid]; if (!sc || sc.g !== gid) continue; if (!best || sc.n > best.n || (sc.n === best.n && (sc.at > best.at || (sc.at === best.at && id > best.id)))) best = {n: sc.n, at: sc.at, id, raw: sc.st}; }
  if (!best) return null;
  if (!best.st) { try { best.st = JSON.parse(best.raw); } catch (e) { return null; } }
  return best;
}
const stCache = {};
function updateTables(){
  const tg = {};
  const byGid = {};
  for (const [id, d] of allDocs()) { const g = d.game; if (g && g.g && g.t) { (byGid[g.g] = byGid[g.g] || {t: g.t, ids: []}).ids.push(id); } }
  for (const [gid, info] of Object.entries(byGid)) {
    const L = latestState(gid); if (!L) continue;
    const cache = stCache[gid]; let st;
    if (cache && cache.n === L.n && cache.at === L.at) st = cache.st; else { st = JSON.parse(L.raw); stCache[gid] = {n: L.n, at: L.at, st}; }
    if (tg[info.t] && tg[info.t].made > (st.made || 0)) continue;   // two games on one table: the older one stays
    const watchers = info.ids.filter(id => { const d = id === me.pid ? myDoc() : docs[id]; return d && d.game && d.game.s === -1; });
    tg[info.t] = {gid, st, n: L.n, at: L.at, made: st.made || 0, watchers, ids: info.ids, kind: st.kind};
  }
  const prev = tableGames; tableGames = tg;
  // my game changed?
  if (me.game) {
    const T = tg[me.game.t];
    if (!T || T.gid !== me.game.g) { if (me.game.s >= 0 && !(prev[me.game.t] && prev[me.game.t].gid === me.game.g && Date.now() - me.game.since < 4000)) {} }
    else onMyGame(T, prev[me.game.t]);
  }
  if (openTable && !$('tblDlg').hidden) renderTableCard(openTable);
}
function nameOf(id){ return id === me.pid ? me.name : docs[id] ? docs[id].name : 'Someone'; }
function commit(gid, fn){   // change the game and tell everyone
  const T = Object.values(tableGames).find(x => x.gid === gid) || null;
  let st = T ? JSON.parse(JSON.stringify(T.st)) : null, n = T ? T.n : 0;
  if (!st) return false;
  const gm0 = GAMES[st.kind], beforeTurn = gm0.turnSeat(st), beforeHand = st.hand, beforePhase = st.phase;
  fn(st);
  const afterTurn = gm0.turnSeat(st);
  if (afterTurn !== beforeTurn || st.hand !== beforeHand || st.phase !== beforePhase || !st.turnAt) st.turnAt = Date.now();
  putScore({t: st.table, g: gid, n: n + 1, at: Date.now(), st: JSON.stringify(st)});
  send(true); updateTables(); return true;
}

/* ---------- walking ---------- */
function walkTo(x, y, then){
  if (me.game && !then && playingNow()) { askQuit(() => walkTo(x, y, then)); return; }
  me.path = H.path(me.x, me.y, x, y); me.onArrive = then || null;
  if (me.game && !then) standUp();
  send();
}
/* in the middle of a game? then getting up needs a yes */
function playingNow(){
  if (!me.game || me.game.s < 0) return false;
  const T = tableGames[me.game.t]; if (!T || T.gid !== me.game.g) return false;
  const s = T.st.seats[me.game.s]; if (!s || s.pid !== me.pid) return false;
  return !['wait', 'over'].includes(T.st.phase);
}
function askQuit(then){
  const T = tableGames[me.game.t], gm = T && GAMES[T.kind];
  pop(`<div class="bigic">${gm ? gm.icon : '🎲'}</div><h2>Do you want to quit the game?</h2><p>You're still playing ${gm ? gm.name : 'a game'}${T && T.kind === 'euchre' ? '. A computer player will take your cards if you go.' : T && T.kind === 'holdem' ? '. Your hand gets folded if you go.' : '. If you leave, the other player wins.'}</p>
    <div class="btns"><button type="button" class="go" data-q="no" autofocus>No, keep playing</button><button type="button" class="quitbtn" data-q="yes">Yes, quit</button></div>`, b => {
    b.querySelector('[data-q=no]').onclick = () => { closePop(); openGame(); };
    b.querySelector('[data-q=yes]').onclick = () => { closePop(); standUp(); if (then) then(); };
    setTimeout(() => { const n = b.querySelector('[data-q=no]'); if (n) n.focus(); }, 30);
  });
}
const guardQuit = fn => (...a) => { if (playingNow()) { askQuit(() => fn(...a)); return; } return fn(...a); };
addEventListener('beforeunload', e => { if (playingNow() && !updating) { e.preventDefault(); e.returnValue = ''; } });
function standUp(){
  if (!me.game) return;
  const g = me.game, T = tableGames[g.t];
  if (g.s >= 0 && T && T.gid === g.g) leaveSeat(T, g.s);
  me.game = null; closeGame(); send(true);
}
function stepMe(dt){
  if (!me.path.length) { me.walking = false; return; }
  const [tx, ty] = me.path[0], dx = tx - me.x, dy = ty - me.y, dist = Math.hypot(dx, dy), sp = WALK * dt;
  me.walking = true; me.phase += Math.min(dist, sp) * STRIDE; if (me.dance) stopDance(); if ((!$('danceBtn').hidden && !H.onStage(me.x, me.y)) || !$('doorBtn').hidden) danceBtn();
  if (dist <= sp) { me.x = tx; me.y = ty; me.path.shift(); if (!me.path.length) { me.walking = false; me.back = false; danceBtn(); const f = me.onArrive; me.onArrive = null; if (f) f(); send(true); } }
  else { me.x += dx / dist * sp; me.y += dy / dist * sp; }
  send();
}

const WALK = 2.2, STRIDE = 9;   // the same walking speed as EarnVille Town

/* ---------- dancing on the stage, to a little polka ---------- */
const BPM = 132;
const danceBeat = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 997; return Date.now() / 1000 * Math.PI * BPM / 60 / 2 + (h % 7) * .3; };
let music = null;
function polka(hold = 2.2){
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const A = actx, q = 60 / 126 / 2, t0 = A.currentTime + .35;   // a polka: 2/4 time, quick eighth notes
    const out = A.createGain(); out.gain.value = .9; out.connect(A.destination);
    const f = n => 440 * Math.pow(2, (n - 69) / 12);   // note number to pitch
    // 🪗 accordion: two reeds a little out of tune with each other (that wobble is the accordion sound), softened
    const acc = (n, at, len, vol = .05) => {
      const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(out);
      const g = A.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .02); g.gain.setValueAtTime(vol, at + len * .7); g.gain.linearRampToValueAtTime(0, at + len); g.connect(lp);
      for (const det of [-7, 7]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(n); o.detune.value = det; o.connect(g); o.start(at); o.stop(at + len + .02); }
    };
    // 🎺 tuba: the OOM
    const tuba = (n, at) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f(n); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.22, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + q * 1.6); o.connect(g); g.connect(out); o.start(at); o.stop(at + q * 1.7); };
    // the PAH: a short chord on the off-beat
    const pah = (ns, at) => ns.forEach(n => acc(n, at, q * .55, .022));
    // 🥁 drums: kick on the beat, snare (a burst of noise) on the off-beat
    const noise = A.createBuffer(1, A.sampleRate * .2, A.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const kick = at => { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(45, at + .12); g.gain.setValueAtTime(.25, at); g.gain.exponentialRampToValueAtTime(.001, at + .15); o.connect(g); g.connect(out); o.start(at); o.stop(at + .16); };
    const snare = at => { const b = A.createBufferSource(), hp = A.createBiquadFilter(), g = A.createGain(); b.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 1500; g.gain.setValueAtTime(.07, at); g.gain.exponentialRampToValueAtTime(.001, at + .1); b.connect(hp); hp.connect(g); g.connect(out); b.start(at); b.stop(at + .12); };
    // 4 bars: C, G7, G7, C, then a big finish. Each bar is 4 eighth notes: OOM pah OOM pah.
    const bars = [{bass: [48, 43], chord: [64, 67, 72]}, {bass: [43, 50], chord: [62, 65, 71]}, {bass: [43, 47], chord: [62, 65, 71]}, {bass: [48, 43], chord: [64, 67, 72]}];
    const tune = [[67, -1, .9]].concat([   // [note, eighth, length in eighths]
      [72, 0, 1], [76, 1, 1], [79, 2, 1], [76, 3, 1],
      [77, 4, 1], [74, 5, 1], [71, 6, 1], [74, 7, 1],
      [77, 8, .5], [77, 8.5, .5], [76, 9, 1], [74, 10, 1], [71, 11, 1],
      [72, 12, 1], [67, 13, 1], [72, 14, 1.8]]);
    bars.forEach((bar, k) => { for (let e = 0; e < 4; e++) { const at = t0 + (k * 4 + e) * q;
      if (e % 2 === 0) { tuba(bar.bass[e / 2], at); kick(at); } else { if (k < 3 || e === 1) pah(bar.chord, at); snare(at); } } });
    for (const [n, e, len] of tune) acc(n, t0 + e * q, len * q * .92, .05);
    // the big finish: everyone hits the last chord together
    const end = t0 + 16 * q; tuba(36, end); kick(end); acc(60, end, q * hold, .03); acc(64, end, q * hold, .03); acc(67, end, q * hold, .03); acc(72, end, q * hold, .05);
    return end + q * hold;
  } catch (e) { return 0; }
}
/* 🇮🇹 a little tarantella: fast 6/8 in A minor, accordion, mandolin-ish plucks, bass and a tambourine */
function tarantella(hold = 2.2){
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const A = actx, q = 60 / 138 / 3 * 1.5, t0 = A.currentTime + .35;   // quick eighth notes, six to a bar
    const out = A.createGain(); out.gain.value = .9; out.connect(A.destination);
    const f = n => 440 * Math.pow(2, (n - 69) / 12);
    const acc = (n, at, len, vol = .05) => {
      const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(out);
      const g = A.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .015); g.gain.setValueAtTime(vol, at + len * .7); g.gain.linearRampToValueAtTime(0, at + len); g.connect(lp);
      for (const det of [-8, 8]) { const o = A.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(n); o.detune.value = det; o.connect(g); o.start(at); o.stop(at + len + .02); }
    };
    const pluck = (n, at, vol = .045) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f(n); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + q * 1.2); o.connect(g); g.connect(out); o.start(at); o.stop(at + q * 1.3); };
    const bass = (n, at) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = f(n); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.2, at + .015); g.gain.exponentialRampToValueAtTime(.001, at + q * 2.4); o.connect(g); g.connect(out); o.start(at); o.stop(at + q * 2.5); };
    const noise = A.createBuffer(1, A.sampleRate * .2, A.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const tamb = (at, v) => { const b = A.createBufferSource(), hp = A.createBiquadFilter(), g = A.createGain(); b.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 6500; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.001, at + .09); b.connect(hp); hp.connect(g); g.connect(out); b.start(at); b.stop(at + .1); };
    // 4 bars: Am, E7, E7, Am. Bass on 1 and 4, chord plucks in between, tambourine on every eighth.
    const bars = [{bass: [45, 52], chord: [57, 60, 64]}, {bass: [40, 47], chord: [56, 59, 62]}, {bass: [40, 44], chord: [56, 59, 62]}, {bass: [45, 52], chord: [57, 60, 64]}];
    const tune = [[64, -1, .9],   // [note, eighth, length in eighths]
      [69, 0, 1], [69, 2, 1], [72, 3, 1], [71, 4, 1], [69, 5, 1],
      [68, 6, 1], [68, 8, 1], [71, 9, 1], [69, 10, 1], [68, 11, 1],
      [64, 12, 1], [68, 13, 1], [71, 14, 1], [74, 15, 1], [72, 16, 1], [71, 17, 1],
      [72, 18, 1], [71, 19, 1], [68, 20, 1], [69, 21, 1.8]];
    bars.forEach((bar, k) => { for (let e = 0; e < 6; e++) { const at = t0 + (k * 6 + e) * q;
      tamb(at, e % 3 === 0 ? .06 : .025);
      if (e % 3 === 0) bass(bar.bass[e / 3], at); else bar.chord.forEach(n => pluck(n, at, .018)); } });
    for (const [n, e, len] of tune) { acc(n, t0 + e * q, len * q * .9, .045); pluck(n + 12, t0 + e * q, .02); }
    const end = t0 + 24 * q; bass(33, end); tamb(end, .08); acc(57, end, q * hold, .03); acc(60, end, q * hold, .03); acc(64, end, q * hold, .03); acc(69, end, q * hold, .05);
    return end + q * hold;
  } catch (e) { return 0; }
}
/* walking into the hall: the band plays the hall's song (tarantella or polka) for about 5 seconds.
   Browsers only allow sound after a tap, so if the hall opened by itself it plays on your first tap. */
const song = hold => H.style === 'polish' ? polka(hold) : tarantella(hold);   // the band plays the hall's own music
/* Phones and iPads only allow sound once a tap is finished (the finger lifts), and an iPhone or iPad on silent mutes web sounds
   unless the page asks to play like music. unlockAudio does both, and it runs on every tap until the sound is on. */
const AC = window.AudioContext || window.webkitAudioContext;
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function silentWav(){   // half a second of silence, made here
  const n = 4000, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o, s) => { for (let k = 0; k < s.length; k++) v.setUint8(o + k, s.charCodeAt(k)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let k = 0; k < n; k++) v.setUint8(44 + k, 128);
  return URL.createObjectURL(new Blob([b], {type: 'audio/wav'}));
}
function unlockAudio(){
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // newer iPhones: play even on silent
  try { actx = actx || new AC(); if (actx.state !== 'running') actx.resume().catch(() => {}); } catch (e) {}
  if (IOS) try { if (!unlockAudio.el) { const el = unlockAudio.el = new Audio(silentWav()); el.loop = true; el.setAttribute('playsinline', ''); } if (unlockAudio.el.paused) unlockAudio.el.play().catch(() => {}); } catch (e) {}   // older iPhones: a silent sound keeps the music on
}
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { if (!actx || actx.state !== 'running' || (IOS && unlockAudio.el && unlockAudio.el.paused)) unlockAudio(); }, true);
function welcomeSong(){
  // the band plays the hall's own song: wait (up to 3 seconds) until we know if it's the Italian club or the Polish hall
  const playStyled = (n = 0) => { if (styleSet === undefined && n < 12) { setTimeout(() => playStyled(n + 1), 250); return; } song(); };
  const start = () => setTimeout(playStyled, 900);
  let ok = false; try { actx = actx || new AC(); ok = actx.state === 'running'; } catch (e) {}
  if (ok) { start(); return; }
  // no sound allowed yet: say hello with a Come in button (a tap anywhere works too), and start the band as soon as sound is on
  let done = false, shown = false;
  const evs = ['pointerup', 'touchend', 'click', 'keydown'];
  const check = () => { if (done || !actx || actx.state !== 'running') return; done = true; evs.forEach(e => removeEventListener(e, once, true));
    if (shown && !$('pop').hidden && $('popBody').querySelector('[data-in]')) closePop(); start(); };
  const once = () => { if (done) return; unlockAudio(); check(); if (actx) actx.resume().then(check).catch(() => {}); };
  evs.forEach(e => addEventListener(e, once, true));
  // (no Welcome pop-up: the band just starts with your first tap)
}
function startDance(){
  if (me.game) { toast('Get up from the table first, then come dance!'); return; }
  me.dance = true; me.path = []; send(true); danceBtn();
  const end = song(), len = end && actx ? (end - actx.currentTime) * 1000 : 3800;
  clearTimeout(music); music = setTimeout(() => { if (me.dance) stopDance(); }, len + 150);   // the dance ends with the song; tap Dance to go again
}
function stopDance(){ me.dance = false; clearTimeout(music); send(true); danceBtn(); }
/* standing on the welcome rug by the door: a button to go back outside to the town */
const nearDoor = () => me.x < 2.9 && me.y > 12.1;
function danceBtn(){
  $('doorBtn').hidden = !(nearDoor() && !me.game && !me.walking);
  const on = H.onStage(me.x, me.y) && !me.game;
  $('danceBtn').hidden = !on && !me.dance;
  $('danceBtn').innerHTML = me.dance ? '⏹️ Stop dancing' : '💃 Dance!';
  $('danceBtn').classList.toggle('on', !!me.dance);
}
$('danceBtn').onclick = () => { if (me.dance) stopDance(); else startDance(); };

/* ---------- drawing ---------- */
const cv = $('cv'), ctx = cv.getContext('2d');
let cw = 300, ch = 300, dpr = 1, SC = 1, OX = 0, OY = 0, heads = [];
const cam = {zoom: 1, px: 0, py: 0};
function resize(){ const r = $('stage').getBoundingClientRect(); cw = r.width; ch = r.height; dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); }
new ResizeObserver(resize).observe($('stage')); resize();
function camera(){
  const B = H.bounds(), fit = Math.min(cw / (B.x1 - B.x0), ch / (B.y1 - B.y0));
  SC = fit * cam.zoom;
  // keep at least part of the hall on screen
  const hw = (B.x1 - B.x0) * SC / 2, hh = (B.y1 - B.y0) * SC / 2;
  cam.px = Math.max(-hw - cw / 2 + 80, Math.min(hw + cw / 2 - 80, cam.px)); cam.py = Math.max(-hh - ch / 2 + 80, Math.min(hh + ch / 2 - 80, cam.py));
  OX = cw / 2 + cam.px - (B.x0 + B.x1) / 2 * SC; OY = ch / 2 + cam.py - (B.y0 + B.y1) / 2 * SC;
}
function zoomBy(f, ax = cw / 2, ay = ch / 2){
  const nz = Math.max(.8, Math.min(4, cam.zoom * f)); f = nz / cam.zoom;
  cam.px = ax - cw / 2 - (ax - cw / 2 - cam.px) * f;
  cam.py = ay - ch / 2 - (ay - ch / 2 - cam.py) * f;
  cam.zoom = nz;
}
function centerOn(x, y){ camera(); const p = H.P(x, y, 30), B = H.bounds(); cam.px = ((B.x0 + B.x1) / 2 - p[0]) * SC; cam.py = ((B.y0 + B.y1) / 2 - p[1]) * SC; }
const toScreen = (X, Y) => [OX + X * SC, OY + Y * SC];
const PS = .5;   // how big people are in the hall
function personItem(id, L, x, y, o){
  const T = o.game && tableGames[o.game.t];
  let sit = null;
  if (o.game && o.game.c != null && T && T.gid === o.game.g) { const tb = H.TABLES.find(t => t.id === o.game.t), s = tb && tb.seats[o.game.c]; if (s && Math.hypot(s.x - x, s.y - y) < .35) sit = s; }
  const px = sit ? sit.x : x, py = sit ? sit.y : y, z = H.onStage(px, py) ? H.STAGE.z : 0;
  const d = sit ? px + py + (sit.behind ? -.1 : .2) : px + py + .05;
  return {x: px, y: py, d, draw: () => {
    const p = H.P(px, py, sit ? 5 : z);
    const top = drawPerson(ctx, p[0], p[1], L, {s: PS, walking: !sit && o.walking, phase: o.phase, flip: sit ? sit.flip : o.flip, back: sit ? sit.back : o.back, sit: !!sit, wave: o.wave, talk: o.talk, dance: o.dance && !o.walking, beat: o.beat});
    heads.push({id, x: p[0], y: top, name: o.name, me: id === me.pid, bubble: o.bubble, game: T && o.game, sit: !!sit});
  }};
}
function frame(t){
  const now = performance.now(), dt = Math.min(.05, (now - (frame.last || now)) / 1000); frame.last = now;
  stepMe(dt);
  for (const {id, d} of others()) { const v = view[id]; if (!v) continue; const dx = (+d.x || 0) - v.x, dy = (+d.y || 0) - v.y, dist = Math.hypot(dx, dy);
    if (dist > 4) { v.x = +d.x; v.y = +d.y; } else if (dist > .001) { const st = Math.min(dist, WALK * (dist > 1.2 ? 1.6 : 1.1) * dt); v.x += dx / dist * st; v.y += dy / dist * st; }
    const moved = dist > 4 ? 0 : Math.min(dist, WALK * 1.1 * dt);
    v.walking = dist > .03 || d.moving; if (v.walking) { v.phase += Math.max(moved, d.moving ? WALK * dt * .6 : 0) * STRIDE;  } else v.back = false; }
  camera();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * SC, 0, 0, dpr * SC, dpr * OX, dpr * OY);
  heads = [];
  const nowMs = Date.now();
  const people = [];
  for (const {id, d} of others()) { const v = view[id]; if (!v) continue; const L = cleanLook(d.look);
    const lastMsg = Array.isArray(d.msg) && d.msg.length ? d.msg[d.msg.length - 1] : null, bub = lastMsg && nowMs - lastMsg.at < 7000 && (lastMsg.to === 'all' || (me.game && lastMsg.to === me.game.g)) ? showMsg(lastMsg.t) : '';   // (the bubble follows chat-by-age too: under 13 never sees typed words)
    people.push(personItem(id, L, v.x, v.y, {dance: d.ride === 'dance', beat: danceBeat(id), walking: v.walking, phase: v.phase, flip: v.flip, back: v.back, name: d.name, game: d.game, bubble: bub, wave: lastMsg && /^👋/.test(lastMsg.t) && nowMs - lastMsg.at < 2500, talk: bub && nowMs - lastMsg.at < 1500})); }
  // computer players sit at their tables too
  for (const T of Object.values(tableGames)) { const tb = H.TABLES.find(t => t.id === T.st.table); if (!tb) continue;
    T.st.seats.forEach((s, i) => { if (!s || !s.bot) return; const ch = tb.seats[T.st.chairs[i]]; people.push(personItem('bot' + i, botLook(s.name), ch.x, ch.y, {name: '🤖 ' + s.name, game: {t: tb.id, g: T.gid, c: T.st.chairs[i]}})); }); }
  const myLast = me.msgs[me.msgs.length - 1], myBubble = myLast && nowMs - myLast.at < 7000 ? myLast.t : '';
  people.push(personItem(me.pid, me.look, me.x, me.y, {dance: me.dance, beat: danceBeat(me.pid), walking: me.walking, phase: me.phase, flip: me.flip, back: me.back, name: me.name, game: me.game, bubble: myBubble, wave: myLast && /^👋/.test(myLast.t) && nowMs - myLast.at < 2500, talk: myBubble && nowMs - myLast.at < 1500}));
  const tg = {}; for (const [tid, T] of Object.entries(tableGames)) { const gm = GAMES[T.kind]; tg[tid] = Object.assign({kind: T.kind}, gm.info ? gm.info(T.st) : {}, gm.mini ? {mini: gm.mini(T.st)} : {}); }
  H.draw(ctx, people, tg);
  // labels on top, in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTableSigns(); placeBackBtn();
  for (const h of heads) {
    const [sx, sy] = toScreen(h.x, h.y);
    ctx.font = '700 12px Fredoka, "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(h.name).width + 14, ny = sy - 10;
    ctx.fillStyle = h.me ? '#2f6fd0' : '#ffffffee'; rrect(ctx, sx - w / 2, ny - 9, w, 18, 9); ctx.fill();
    ctx.fillStyle = h.me ? '#fff' : '#17283a'; ctx.fillText(h.name, sx, ny + .5);
    if (h.bubble) bubble(sx, ny - 14, h.bubble);
  }
  if (me.path.length) { const tgt = me.path[me.path.length - 1], p = H.P(tgt[0], tgt[1], 0), [sx, sy] = toScreen(p[0], p[1]); ctx.strokeStyle = '#2f6fd0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(sx, sy, 12 + Math.sin(now / 150) * 2, 6 + Math.sin(now / 150), 0, 0, 7); ctx.stroke(); }
  requestAnimationFrame(frame);
}
const botLooks = {};
function botLook(name){
  if (botLooks[name]) return botLooks[name];
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const p = a => a[(h = (h * 1103515245 + 12345) >>> 0) % a.length], O = LOOK_OPTS;
  const grand = /Babcia|Dziadek/.test(name);
  return (botLooks[name] = cleanLook({size: 'big', skin: p(O.skin), hs: /Babcia|Rosie/.test(name) ? 'bun' : grand ? 'short' : p(['short', 'curly', 'spiky']), hair: grand ? '#d9d9d9' : p(O.hair.slice(0, 6)), eyes: grand ? 'glasses' : p(['dots', 'big', 'happy']), mouth: 'smile', fr: false,
    fh: /Dziadek|Pete/.test(name) ? 'stache' : 'none', top: /Babcia|Rosie/.test(name) ? 'dress' : p(['vest', 'sweater', 'suit', 'stripes']), tc: p(O.cloth), tc2: '#ffffff', bot: 'pants', bc: '#2b3a55', shoe: '#2b2b2b',
    hat: /Captain/.test(name) ? 'cap' : /Polka/.test(name) ? 'gorale' : /Deals/.test(name) ? 'tophat' : 'none', hc: '#d9381e', bow: false, neck: /Deals/.test(name) ? 'bowtie' : 'none', nc: '#d9381e'}));
}
function bubble(x, y, text){
  ctx.font = '700 13px Nunito, "Trebuchet MS", sans-serif';
  const words = String(text).split(' '), lines = []; let cur = '';
  for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > 180 && cur) { lines.push(cur); cur = w; } else cur = nx; }
  if (cur) lines.push(cur); lines.splice(3);
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 20, h = lines.length * 17 + 10;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#17283a'; ctx.lineWidth = 2;
  rrect(ctx, x - w / 2, y - h, w, h, 11); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x, y + 7); ctx.lineTo(x + 6, y - 1); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x, y + 7); ctx.lineTo(x + 6, y); ctx.stroke();
  ctx.fillStyle = '#17283a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, x, y - h + 13 + i * 17));
}
let signBoxes = [];
function drawTableSigns(){
  signBoxes = [];
  { const p = H.P(19.25, .45, 118), [sx, sy] = toScreen(p[0], p[1]), n = Object.keys(H.champs || {}).length, l1 = '🏆 Champions of the week', l2 = n ? 'Tap to see who\'s winning' : 'Win a game to get your name here!';
    ctx.font = '700 12.5px Fredoka, "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 10.5px Nunito, sans-serif'; const w2 = ctx.measureText(l2).width; ctx.font = '700 12.5px Fredoka, sans-serif'; const w = Math.max(ctx.measureText(l1).width, w2) + 20, h = 38;
    ctx.fillStyle = '#1f3550'; rrect(ctx, sx - w / 2, sy - h, w, h, 11); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx - 6, sy); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx + 6, sy); ctx.fill();
    ctx.fillStyle = '#f4c430'; ctx.fillText(l1, sx, sy - h + 13); ctx.font = '600 10.5px Nunito, sans-serif'; ctx.fillStyle = '#ffffffcc'; ctx.fillText(l2, sx, sy - h + 28);
    signBoxes.push({t: 'trophy', x0: sx - w / 2, x1: sx + w / 2, y0: sy - h, y1: sy + 8}); }
  for (const t of H.TABLES) {
    const T = tableGames[t.id], p = H.P(t.x, t.y, 95), [sx, sy] = toScreen(p[0], p[1]);
    ctx.font = '700 12px Fredoka, "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!T) continue;
    const gm = GAMES[T.kind], st = T.st, names = st.seats.filter(Boolean).map(s => s.name), open = openSeat(st);
    const l1 = `${gm.icon} ${gm.name}`, l2 = names.length ? (gm.max === 2 ? names.join(' vs ') : names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : '')) : '';
    const l3 = [T.watchers.length ? `👀 ${T.watchers.length} watching` : '', st.phase === 'wait' ? 'Getting ready' : st.phase === 'over' ? 'Game over' : 'Playing'].filter(Boolean).join(' · ');
    ctx.font = '600 11px Nunito, sans-serif'; const w2 = Math.max(ctx.measureText(l2).width, ctx.measureText(l3).width); ctx.font = '700 13px Fredoka, sans-serif';
    const w = Math.max(ctx.measureText(l1).width, w2) + 22, h = 52 + (open >= 0 ? 20 : 0);
    const mine = me.game && me.game.g === T.gid;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = mine ? '#2f6fd0' : '#17283a33'; ctx.lineWidth = mine ? 3 : 1.5;
    rrect(ctx, sx - w / 2, sy - h, w, h, 12); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx + 7, sy); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#17283a'; ctx.fillText(l1, sx, sy - h + 13);
    ctx.font = '700 11px Nunito, sans-serif'; ctx.fillStyle = '#2b3a55'; ctx.fillText(l2, sx, sy - h + 29);
    ctx.font = '600 10.5px Nunito, sans-serif'; ctx.fillStyle = '#53677b'; ctx.fillText(l3, sx, sy - h + 43);
    if (open >= 0) { ctx.fillStyle = '#1f9a5a'; rrect(ctx, sx - 32, sy - 21, 64, 16, 8); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 10.5px Nunito, sans-serif'; ctx.fillText('JOIN ME!', sx, sy - 13); }
    signBoxes.push({t: t.id, x0: sx - w / 2, x1: sx + w / 2, y0: sy - h, y1: sy + 8});
  }
}
/* when the game window is hidden, a "Back to my game" button sits right by your table */
function placeBackBtn(){
  const b = $('backBtn'), T = me.game && tableGames[me.game.t];
  const show = T && T.gid === me.game.g && $('game').hidden;
  if (!show) { if (!b.hidden) b.hidden = true; return; }
  const t = H.TABLES.find(x => x.id === me.game.t), p = H.P(t.x + t.r * .7, t.y + t.r * .7, 0);
  let [sx, sy] = toScreen(p[0], p[1]);
  const w = b.offsetWidth || 170, h = b.offsetHeight || 40;
  sx = Math.max(8 + w / 2, Math.min(cw - 8 - w / 2, sx)); sy = Math.max(70, Math.min(ch - 96 - h, sy + 14));   // stays on screen even if the table isn't
  b.style.left = sx + 'px'; b.style.top = sy + 'px';
  const gm = GAMES[T.kind], myTurn = me.game.s >= 0 && gm.turnSeat(T.st) === me.game.s;
  const html = `${gm.icon} Back to my game${myTurn ? '<span class="bdot">Your turn!</span>' : ''}`;
  if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
  b.classList.toggle('myturn', !!myTurn);
  if (b.hidden) b.hidden = false;
}
function renderPeople(){
  const list = others();
  $('count').textContent = list.length + 1;
  $('peopleList').innerHTML = [{id: me.pid, d: {name: me.name, game: me.game}}].concat(list).map(({id, d}) => {
    const T = d.game && tableGames[d.game.t], gm = T && GAMES[T.kind];
    return `<li${id === me.pid ? ' class="me"' : ''}>${id !== me.pid && d.uid && d.uid !== NET.user.uid ? `<button type="button" class="cmsafe" data-safe="${esc(id)}" title="Report or block" aria-label="Report or block ${esc(d.name)}">🛡️</button>` : ''}<b>${esc(d.name)}${id === me.pid ? ' (you)' : ''}</b><small>${T && T.gid === d.game.g ? `${d.game.s >= 0 ? 'Playing' : 'Watching'} ${gm.icon} ${gm.name}` : 'Walking around'}</small></li>`; }).join('');
}

/* ---------- tapping the hall ---------- */
/* Like EarnVille Town: drag to move around the hall, pinch or scroll to zoom, tap to walk */
let down = null, pinch = null;
const touchPts = new Map();
const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => {
  const [x, y] = local(e);
  if (e.pointerType !== 'mouse') { touchPts.set(e.pointerId, [x, y]); if (touchPts.size === 2) { const [a, b] = [...touchPts.values()]; pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, z: cam.zoom, px: cam.px, py: cam.py}; down = null; return; } }
  down = {x, y, px: cam.px, py: cam.py, moved: false, id: e.pointerId};
});
cv.addEventListener('pointermove', e => {
  const [x, y] = local(e);
  if (touchPts.has(e.pointerId)) touchPts.set(e.pointerId, [x, y]);
  if (pinch && touchPts.size >= 2) { const [a, b] = [...touchPts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    cam.zoom = pinch.z; cam.px = pinch.px; cam.py = pinch.py; zoomBy(d / pinch.d, pinch.mx, pinch.my); cam.px += mx - pinch.mx; cam.py += my - pinch.my; return; }
  if (!down || down.id !== e.pointerId) { cv.style.cursor = 'grab'; return; }
  if (!down.moved && Math.hypot(x - down.x, y - down.y) > 7) { down.moved = true; try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
  if (down.moved) { cam.px = down.px + x - down.x; cam.py = down.py + y - down.y; cv.style.cursor = 'grabbing'; }
});
const endTouch = e => { touchPts.delete(e.pointerId); if (pinch && touchPts.size < 2) { pinch = null; down = null; } };
cv.addEventListener('pointercancel', e => { endTouch(e); down = null; });
cv.addEventListener('pointerup', e => {
  const wasPinch = !!pinch; endTouch(e);
  if (wasPinch || !down || down.moved || down.id !== e.pointerId) { down = null; cv.style.cursor = 'grab'; return; } down = null;
  const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
  for (const b of signBoxes) if (sx > b.x0 && sx < b.x1 && sy > b.y0 && sy < b.y1) { if (b.t === 'trophy') openTrophies(); else tapTable(b.t); return; }
  const X = (sx - OX) / SC, Y = (sy - OY) / SC;
  // a person?
  for (const h of heads) { const [hx, hy] = toScreen(h.x, h.y); if (!h.me && Math.abs(sx - hx) < 20 * Math.max(1, SC) && sy > hy - 10 && sy < hy + 80 * SC) { tapPerson(h.id); return; } }
  // a table?
  for (const t of H.TABLES) { const p = H.P(t.x, t.y, 25), [tx, ty] = toScreen(p[0], p[1]); if (Math.hypot((sx - tx) / 2, sy - ty) < (t.r + .2) * 32 * SC * .75) { tapTable(t.id); return; } }
  if (playingNow()) { toast('🎲 You\'re playing! To quit, tap 🚪 Leave the table.'); openGame(); return; }
  let [fx, fy] = H.toFloor(X, Y);
  if (fx < .3 && fy > 11.6 && fy < 15.2) { walkTo(1.5, 13.4); askOutside(); return; }   // the door itself (or the wall right by it)
  if (fx < 0 || fy < 0 || fx > H.W || fy > H.D) { const [sfx, sfy] = H.toFloor(X, Y + H.STAGE.z); if (H.onStage(sfx, sfy)) { fx = sfx; fy = sfy; } else return; }
  if (H.onStage(...H.toFloor(X, Y + H.STAGE.z))) { [fx, fy] = H.toFloor(X, Y + H.STAGE.z); }
  walkTo(fx, fy);
  if (fx < 2.9 && fy > 12.1) askOutside();   // the welcome rug: ask right away, and keep walking there
});
cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12, ...local(e)); }, {passive: false});
$('zin').onclick = () => zoomBy(1.3); $('zout').onclick = () => zoomBy(1 / 1.3);
// arrow keys walk too (when you're not typing)
const keys = {};
window.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,textarea')) return;
  if (e.key === 'Enter') { openChat(true); e.preventDefault(); return; }
  const k = {ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1], w: [-1, -1], s: [1, 1], a: [-1, 1], d: [1, -1]}[e.key];
  if (k && playingNow()) { e.preventDefault(); return; }
  if (k) { e.preventDefault(); const nx = me.x + k[0] * .9, ny = me.y + k[1] * .9; if (H.free(nx, ny) || H.onStage(nx, ny)) walkTo(nx, ny); }
});
function tapPerson(id){
  const d = docs[id]; if (!d) return;
  const T = d.game && tableGames[d.game.t];
  pop(`<div class="pophead"><canvas id="popCv" width="120" height="150"></canvas><div><h2>${esc(d.name)}</h2><p>${T && T.gid === d.game.g ? `${d.game.s >= 0 ? 'Playing' : 'Watching'} ${GAMES[T.kind].icon} ${GAMES[T.kind].name}` : 'Walking around the hall'}</p></div></div>
    <div class="btns"><button type="button" class="go" data-p="hi">👋 Say hi</button>${T && T.gid === d.game.g ? '<button type="button" class="go" data-p="go">Go to their table</button>' : '<button type="button" class="go" data-p="walk">Walk over</button>'}<button type="button" data-p="x">Close</button></div>`, b => {
    const c = $('popCv').getContext('2d'); drawPerson(c, 60, 140, cleanLook(d.look), {s: .95});
    b.querySelectorAll('[data-p]').forEach(x => x.onclick = () => { closePop(); const a = x.dataset.p;
      if (a === 'hi') say(`👋 Hi ${d.name}!`, 'all');
      if (a === 'walk') { const v = view[id]; if (v) walkTo(v.x + .6, v.y + .4); }
      if (a === 'go') tapTable(d.game.t); });
  });
}

/* ---------- chat ---------- */
let chatTab = 'all', unread = 0;
/* ✍️ chat by age: under 13 sends the ready-made messages; 13 and up can also type. Typed messages start with ✍️, and players who can't type see that someone typed, not what. */
const TYPED = '✍️ ';
function canType(k){ if (!k || !k.born || k.noType) return false; const [y, m] = String(k.born).split('-').map(Number), d = new Date(); let a = d.getFullYear() - y; if (d.getMonth() + 1 < (m || 1)) a--; return a >= 13; }
const showMsg = t => String(t).startsWith('✍️') ? (me.canType ? (window.EVSafe ? EVSafe.mask(t) : t) : '💬 sent a message') : t;
/* 🛡️ report or block the family of someone in the hall */
function safeMenu(id){
  const m = allMsgs.filter(x => x.id === id), d = docs[id] || {}, uid = d.uid || (m[0] && m[0].uid); if (!uid || !window.EVSafe) return;
  EVSafe.menu({uid, name: d.name || (m[0] && m[0].name) || 'Player', msgs: m.map(x => x.t), where: 'Dolci Hall', by: me.name}, kind => { if (kind === 'block') { for (const [k, x] of Object.entries(docs)) if (x && x.uid === uid) { delete docs[k]; delete view[k]; } friends = friends.filter(f => f.uid !== uid); renderChat(); renderPeople(); updateTables(); if (host === uid) { toast('🚫 Blocked. Taking you to your own hall.', 'good'); joinHall(NET.user.uid); } } });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-safe]'); if (b) safeMenu(b.dataset.safe); });
function say(text, to){
  text = String(text || '').trim().slice(0, 160); if (!text) return;
  me.msgs.push({i: ++me.msgN, t: text, to: to || 'all', at: Date.now()}); if (me.msgs.length > 15) me.msgs.shift();
  allMsgs.push({id: me.pid, name: me.name, t: text, to: to || 'all', at: Date.now(), mine: true});
  send(true); renderChat();
}
const allMsgs = [];
function newMsg(id, name, m){
  allMsgs.push({id, name, uid: docs[id] && docs[id].uid, t: String(m.t).slice(0, 160), to: m.to, at: m.at});
  if (allMsgs.length > 200) allMsgs.shift();
  if ($('chat').hidden || (chatTab !== m.to && !(chatTab === 'table' && me.game && m.to === me.game.g) && !(chatTab === 'all' && m.to === 'all'))) { unread++; $('chatN').textContent = unread; $('chatN').hidden = false; }
  chime('msg'); notifyAway(`💬 ${name}`, showMsg(m.t));
}
function renderChat(){
  const atTable = !!me.game;
  $('tabTable').hidden = !atTable;
  if (!atTable && chatTab === 'table') chatTab = 'all';
  $('tabAll').classList.toggle('on', chatTab === 'all'); $('tabTable').classList.toggle('on', chatTab === 'table');
  if (atTable) { const T = tableGames[me.game.t]; $('tabTable').textContent = T ? `${GAMES[T.kind].icon} My table` : 'My table'; }
  const want = chatTab === 'all' ? 'all' : me.game && me.game.g;
  const list = allMsgs.filter(m => m.to === want).slice(-80);
  const box = $('chatLog'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = list.length ? list.map(m => `<div class="cm${m.id === me.pid ? ' mine' : ''}"><b>${esc(m.id === me.pid ? 'You' : m.name)}</b><span>${esc(m.id === me.pid ? m.t : showMsg(m.t))}</span>${m.id !== me.pid && m.uid && m.uid !== NET.user.uid ? `<button type="button" class="cmsafe" data-safe="${esc(m.id)}" title="Report or block" aria-label="Report or block ${esc(m.name)}">🛡️</button>` : ''}</div>`).join('') : `<p class="cmempty">${chatTab === 'all' ? 'Say hi to everyone in the hall! 👋' : 'Only the people at your table see this.'}</p>`;
  if (atEnd || list.length && list[list.length - 1].id === me.pid) box.scrollTop = box.scrollHeight;
  $('chatIn').placeholder = chatTab === 'all' ? 'Message everyone in the hall…' : 'Message just your table…';
}
function openChat(focus){ $('chat').hidden = false; document.body.classList.add('chaton'); unread = 0; $('chatN').hidden = true; renderChat(); if (focus) setTimeout(() => $('chatIn').focus(), 30); }
$('chatBtn').onclick = () => { if ($('chat').hidden) openChat(true); else { $('chat').hidden = true; document.body.classList.remove('chaton'); } };
$('chatX').onclick = () => { $('chat').hidden = true; document.body.classList.remove('chaton'); };
$('tabAll').onclick = () => { chatTab = 'all'; renderChat(); };
$('tabTable').onclick = () => { chatTab = 'table'; renderChat(); };
$('chatForm').onsubmit = e => { e.preventDefault(); if (!me.canType) return; const t = String($('chatIn').value || '').trim(); if (!t) return;
  const c = window.EVSafe ? EVSafe.check(t) : {ok: true, text: t}; if (!c.ok) { toast('🛡️ ' + c.why, 'warn'); return; }   // the word filter: no bad words, no phone numbers, emails, links or addresses
  $('chatIn').value = ''; say(TYPED + c.text, chatTab === 'table' && me.game ? me.game.g : 'all'); if (c.hit) toast('🛡️ Some words were hidden. Please be kind!', 'warn'); };
$('quick').addEventListener('click', e => { const b = e.target.closest('button'); if (b) say(b.textContent, chatTab === 'table' && me.game ? me.game.g : 'all'); });

/* ---------- pop-ups ---------- */
function pop(html, wire){ $('popBody').innerHTML = html; $('pop').hidden = false; if (wire) wire($('popBody')); }
function closePop(){ $('pop').hidden = true; $('pop').classList.remove('menupop'); }
$('pop').addEventListener('click', e => { if (e.target === $('pop')) closePop(); });

/* the big game cards with pictures: the same ones as EarnVille Town's Games screen. Used by Play a game and by tapping an empty table */
function gameCards(){
  return `<div class="lwgames">${GAME_KINDS.map(k => { const g = GAMES[k], art = (window.EVGames || []).find(x => x.k === k) || {};
    return `<button type="button" data-g="${k}" style="--gc:${art.c || '#2f8f5a'}"><span class="lwart">${art.art || `<span style="font-size:40px;line-height:1.4">${g.icon}</span>`}</span><b>${g.name}</b><small>${g.min === g.max ? g.min + ' players' : g.min + '–' + g.max + ' players'} · or the computer</small></button>`; }).join('')}</div>`;
}
/* ---------- play a game: pick a game, then invite everyone ---------- */
$('playBtn').onclick = () => {
  if (me.game && me.game.s >= 0) { const T = tableGames[me.game.t]; if (T && T.st.phase !== 'over') { openGame(); toast('Finish or leave your game first.'); return; } }
  const free = H.TABLES.filter(t => !tableGames[t.id]);
  pop(`<h2>🎲 Play a game</h2><p>Pick a game. Everyone in the hall gets an invite to come play or watch.</p>
    ${gameCards()}
    ${free.length ? '' : '<p class="warn">Every table is busy right now. Watch a game until one opens up!</p>'}
    <div class="btns"><button type="button" data-x>Close</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closePop;
    b.querySelectorAll('[data-g]').forEach(x => x.onclick = () => { closePop(); startNew(x.dataset.g); });
  });
};
function startNew(kind){
  const gm = GAMES[kind], free = H.TABLES.filter(t => !tableGames[t.id] && (gm.max <= t.seats.length || kind === 'holdem' || gm.flex));
  if (!free.length) { toast('Every table is busy. Watch a game until one opens up!', 'warn'); return; }
  free.sort((a, b) => ((a.kind === gm.prefer ? 0 : 1) - (b.kind === gm.prefer ? 0 : 1)) || Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  const t = free[0], gid = me.pid.slice(0, 10) + '-' + Date.now().toString(36);
  const st = newGame(kind, t, me, gid);
  if (me.game) standUp();
  putScore({t: t.id, g: gid, n: 1, at: Date.now(), st: JSON.stringify(st)});
  me.game = {t: t.id, g: gid, s: 0, c: st.chairs[0], since: Date.now()};
  me.act = {k: 'inv', g: gid, kind, t: t.id, at: Date.now()};
  const ch = t.seats[st.chairs[0]];
  me.path = H.path(me.x, me.y, ch.x, ch.y); me.onArrive = null;
  send(true); updateTables(); openGame();
  toast(`${gm.icon} You started ${gm.name}. Everyone in the hall got an invite!`, 'good');
}
function gotInvite(id, d){
  const a = d.act, gm = GAMES[a.kind]; if (!gm) return;
  chime('invite'); notifyAway(`${gm.icon} ${d.name} wants to play ${gm.name}!`, `Come to the ${hallName()} to join or watch.`);
  if (me.game && me.game.s >= 0) { const T = tableGames[me.game.t]; if (T && !['wait', 'over'].includes(T.st.phase)) { toast(`${gm.icon} ${esc(d.name)} started ${gm.name}.`); return; } }
  pop(`<div class="bigic">${gm.icon}</div><h2>${esc(d.name)} wants to play ${gm.name}!</h2><p>${esc(gm.blurb)}</p>
    <div class="btns"><button type="button" class="go" data-i="join">🙋 Join the game</button><button type="button" class="alt" data-i="watch">👀 Sit and watch</button><button type="button" data-i="no">No thanks</button></div>`, b => {
    b.querySelectorAll('[data-i]').forEach(x => x.onclick = () => { closePop(); const k = x.dataset.i;
      const T = tableGames[a.t]; if (k === 'no') return;
      if (!T || T.gid !== a.g) { toast('That game already ended.', 'warn'); return; }
      if (k === 'join') joinTable(a.t); else watchTable(a.t); });
  });
}

/* ---------- a table: watch or join ---------- */
let openTable = null;
function tapTable(tid){
  openTable = tid; renderTableCard(tid); $('tblDlg').hidden = false;
}
function renderTableCard(tid){
  const t = H.TABLES.find(x => x.id === tid), T = tableGames[tid];
  if (!T) {
    $('tblBody').innerHTML = `<h2>Empty table</h2><p>Nobody is playing here. Start a game and everyone in the hall gets an invite!</p>
      ${gameCards()}<div class="btns"><button type="button" data-x>Close</button></div>`;
    $('tblBody').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { $('tblDlg').hidden = true; startNewAt(b.dataset.g, t); });
  } else {
    const gm = GAMES[T.kind], st = T.st, open = openSeat(st), mineHere = me.game && me.game.g === T.gid;
    $('tblBody').innerHTML = `<h2>${gm.icon} ${gm.name}</h2>
      <ul class="tplayers">${st.seats.map((s, i) => `<li>${s ? `${s.bot ? '🤖' : '🙂'} <b>${esc(s.name)}</b>${T.kind === 'euchre' ? ` <small>Team ${i % 2 + 1}</small>` : ''}${T.kind === 'holdem' ? ` <small>🪙 ${st.chips[i]}</small>` : ''}` : '<i>Open seat</i>'}</li>`).join('')}</ul>
      ${T.watchers.length ? `<p>👀 Watching: ${T.watchers.map(id => esc(nameOf(id))).join(', ')}</p>` : ''}
      <p class="tstatus">${gm.status.call(gm, st, -1)}</p>
      <div class="btns">${mineHere ? '<button type="button" class="go" data-t="open">Open the game</button>' : ''}${!mineHere && open >= 0 ? `<button type="button" class="go" data-t="join">🙋 ${st.seats[open] && st.seats[open].bot ? 'Take a computer player\'s seat' : 'Join game'}</button>` : ''}${!mineHere ? '<button type="button" class="alt" data-t="watch">👀 Sit down and watch</button>' : ''}<button type="button" data-x>Close</button></div>`;
    $('tblBody').querySelectorAll('[data-t]').forEach(b => b.onclick = () => { $('tblDlg').hidden = true; const k = b.dataset.t; if (k === 'join') joinTable(tid); else if (k === 'watch') watchTable(tid); else openGame(); });
  }
  $('tblBody').querySelector('[data-x]').onclick = () => { $('tblDlg').hidden = true; openTable = null; };
}
function startNewAt(kind, t){
  if (playingNow()) { askQuit(() => startNewAt(kind, t)); return; }
  if (tableGames[t.id]) return;
  const gid = me.pid.slice(0, 10) + '-' + Date.now().toString(36), st = newGame(kind, t, me, gid), gm = GAMES[kind];
  if (me.game) standUp();
  putScore({t: t.id, g: gid, n: 1, at: Date.now(), st: JSON.stringify(st)});
  me.game = {t: t.id, g: gid, s: 0, c: st.chairs[0], since: Date.now()};
  me.act = {k: 'inv', g: gid, kind, t: t.id, at: Date.now()};
  const ch = t.seats[st.chairs[0]]; me.path = H.path(me.x, me.y, ch.x, ch.y); me.onArrive = null;
  send(true); updateTables(); openGame();
  toast(`${gm.icon} You started ${gm.name}. Everyone in the hall got an invite!`, 'good');
}
function joinTable(tid){
  if (playingNow() && me.game.t !== tid) { askQuit(() => joinTable(tid)); return; }
  const T = tableGames[tid]; if (!T) return;
  const seat = openSeat(T.st); if (seat < 0) { toast('That game is full. You can watch!', 'warn'); watchTable(tid); return; }
  if (me.game && me.game.g !== T.gid) standUp();
  const t = H.TABLES.find(x => x.id === tid), chair = T.st.chairs[seat], ch = t.seats[chair], gid = T.gid;
  me.game = {t: tid, g: gid, s: seat, c: chair, since: Date.now()};
  commit(gid, s => { const gm = GAMES[s.kind]; s.seats[seat] = {pid: me.pid, name: me.name, fresh: true}; s.note = `${me.name} sat down.`; if (gm.twoP && s.seats.every(Boolean) && s.phase === 'wait') startGame(s); });
  me.path = H.path(me.x, me.y, ch.x, ch.y); me.onArrive = null;
  send(true); openGame(); chime();
}
function watchTable(tid){
  if (playingNow() && me.game.t !== tid) { askQuit(() => watchTable(tid)); return; }
  const T = tableGames[tid]; if (!T) return;
  if (me.game && me.game.g !== T.gid) standUp();
  const t = H.TABLES.find(x => x.id === tid);
  // stand near the table, a little way back, at a spot nobody else is in
  const taken = T.watchers.map(id => { const v = id === me.pid ? me : view[id]; return v ? [v.x, v.y] : null; }).filter(Boolean);
  let spot = null;
  for (let k = 0; k < 12 && !spot; k++) { const a = Math.PI * .25 + k * Math.PI / 6, x = t.x + Math.cos(a) * 2.05, y = t.y + Math.sin(a) * 2.05;
    if (H.free(x, y) && !taken.some(([px, py]) => Math.hypot(px - x, py - y) < .6)) spot = [x, y]; }
  spot = spot || [t.x + 2, t.y + 1];
  me.game = {t: tid, g: T.gid, s: -1, c: null, since: Date.now()};
  me.path = H.path(me.x, me.y, spot[0], spot[1]); me.onArrive = null;
  send(true); openGame();
}
function leaveSeat(T, seat){
  commit(T.gid, s => leaveGame(s, seat));
}

/* ---------- the game window ---------- */
const ui = {sel: null, raise: 0, guides: {}, kind: '', toast: t => toast(t, 'warn'), redraw: () => renderGame()};
Object.defineProperty(ui, 'guide', {get(){ return !!this.guides[this.kind]; }, set(v){ this.guides[this.kind] = !!v; }});   // each game remembers its own rules switch
let lastTurnN = 0;
function openGame(){ if (!me.game) return; $('game').hidden = false; document.body.classList.add('gameon'); ui.sel = null; ui.promo = null; ui.pickSeat = null; renderGame(); }
function closeGame(){ $('game').hidden = true; $('gside').hidden = true; document.body.classList.remove('gameon'); }
function placeSide(){   // to the left of the game window if there's room, otherwise to the right, otherwise on top of it
  const side = $('gside'), r = $('game').getBoundingClientRect(), w = side.offsetWidth || 250;
  let x = r.left - w - 10; if (x < 6) x = r.right + 10 < innerWidth - w - 6 ? r.right + 10 : Math.max(6, r.right - w - 6);
  side.style.left = x + 'px'; side.style.top = Math.max(6, Math.min(innerHeight - side.offsetHeight - 6, r.top)) + 'px';
}
function onMyGame(T, before){
  checkTrophy(T);
  if (!$('game').hidden) renderGame();
  const gm = GAMES[T.kind], seat = me.game.s;
  // my seat was taken by someone else at the same moment: find another
  if (seat >= 0 && T.st.phase !== 'over' && (!T.st.seats[seat] || T.st.seats[seat].pid !== me.pid) && Date.now() - me.game.since > 2500) {
    const open = openSeat(T.st);
    if (open >= 0 && T.st.seats.every(s => !s || s.pid !== me.pid)) { toast('Someone grabbed that seat, so you got another one.'); joinTable(me.game.t); }
    else if (T.st.seats.every(s => !s || s.pid !== me.pid)) { toast('That game filled up. You can watch!'); me.game.s = -1; me.game.c = null; send(true); }
    return;
  }
  if (seat >= 0 && gm.turnSeat(T.st) === seat && T.n !== lastTurnN && (!before || before.n !== T.n)) { lastTurnN = T.n; chime('turn'); notifyAway(`${gm.icon} Your turn!`, `It's your turn in ${gm.name}.`); if ($('game').hidden) toast(`${gm.icon} It's your turn! <button type="button" class="tbtn" id="goTurn">Open the game</button>`, 'good'); const b = $('goTurn'); if (b) b.onclick = openGame; }
}
function renderGame(){
  if (!me.game) { closeGame(); return; }
  const T = tableGames[me.game.t];
  if (!T || T.gid !== me.game.g) { $('gameBody').innerHTML = '<p class="gwait">Getting the table ready…</p>'; $('gameTitle').textContent = 'Table'; return; }
  const gm = GAMES[T.kind], st = T.st, seat = me.game.s >= 0 && st.seats[me.game.s] && st.seats[me.game.s].pid === me.pid ? me.game.s : -1;
  $('gameTitle').innerHTML = `${gm.icon} ${gm.name} ${seat < 0 ? '<small>watching</small>' : ''}`;
  const humans = st.seats.filter(s => s && !s.bot).length, filled = st.seats.filter(Boolean).length, host = me.pid === hostPid(st);
  let top = `<p class="gstatus${gm.turnSeat(st) === seat && seat >= 0 ? ' myturn' : ''}${gm.warn && gm.warn.call(gm, st, seat) ? ' warn' : ''}">${gm.status.call(gm, st, seat)}</p>`;
  if (st.phase === 'wait') {
    const canPick = seat >= 0;   // people at the table pick the computer players: tap an open seat to add one, tap a computer player to take it away
    top += `<div class="gwaitbox"><ul class="tplayers seats">${st.seats.map((s, i) => {
      const team = T.kind === 'euchre' ? ` <small>Team ${i % 2 + 1}</small>` : '';
      if (s && !s.bot) return `<li>🙂 <b>${esc(s.name)}</b>${team}</li>`;
      const lv = s && s.bot ? (BOTS[s.lvl == null ? 1 : s.lvl] || BOTS[1]) : null;
      if (s && s.bot) return canPick ? `<li><button type="button" class="seatbtn bot" data-seat="${i}" title="Take this computer player away">${lv.face} <b>${esc(s.name)}</b> <small class="stars">${lv.st}</small>${team}<span>✕ Remove</span></button></li>` : `<li>${lv.face} <b>${esc(s.name)}</b> <small class="stars">${lv.st}</small>${team}</li>`;
      if (canPick && ui.pickSeat === i) return `<li class="botpick"><b>Who sits here?${team}</b>${BOTS.map(b => `<button type="button" data-addbot="${i}:${b.lvl}"><span class="bf">${b.face}</span><span><b>${b.name}</b><small>${b.st} ${b.d}</small></span></button>`).join('')}<button type="button" class="bpx" data-seat="${i}">Cancel</button></li>`;
      return canPick ? `<li><button type="button" class="seatbtn" data-seat="${i}"><i>Open seat</i>${team}<span>➕ Add a computer player</span></button></li>` : `<li><i>Open seat</i>${team}</li>`;
    }).join('')}</ul>`;
    if (T.kind === 'holdem') {
      const o = gm.opts(st), canSet = seat >= 0 && host, sw = (k, on, label) => canSet ? `<button type="button" class="czhelp${on ? ' on' : ''}" data-opt="${k}"><span>${label}</span><i></i></button>` : `<span class="optro">${label}: <b>${on ? 'Yes' : 'No'}</b></span>`;
      top += `<div class="hsetup"><b class="czsh">⚙️ Before you start</b>
        <div class="hq"><span>🪙 Can players buy back in when they run out of chips?</span>${sw('rebuy', o.rebuy, o.rebuy ? 'Yes' : 'No')}</div>
        <div class="hq"><span>🙋 Can someone join the game after it starts?</span>${sw('late', o.late, o.late ? 'Yes' : 'No')}</div>
        <div class="hq"><span>⬆️ Should the blinds go up? <small>They start at 10/20 and get bigger.</small></span>${canSet ? `<div class="mins">${[0, 5, 10, 15, 20, 30].map(m => `<button type="button" data-mins="${m}" class="${o.mins === m ? 'on' : ''}">${m ? 'Every ' + m + ' min' : 'Never'}</button>`).join('')}</div>` : `<span class="optro"><b>${o.mins ? 'Every ' + o.mins + ' minutes' : 'Never'}</b></span>`}</div>
        ${canSet ? '' : `<p class="gnote">${esc(nameOf(hostPid(st)))} picks these.</p>`}</div>`;
    }
    if (canPick) top += `<p class="gnote">${gm.twoP ? (NET.solo ? 'Tap the open seat to play the computer.' : 'Wait for a friend, or tap the open seat to play the computer.') : `Tap an open seat to add a computer player.${gm.min === gm.max ? ` ${gm.name} needs ${gm.min} players.` : ''}`}</p>`;
    if (seat >= 0 && !gm.twoP) {
      const ready = gm.min === gm.max ? filled === gm.min : filled >= gm.min;
      if (host) top += `<div class="btns">${ready ? '<button type="button" class="go" data-g="start">▶️ Start the game</button>' : ''}<button type="button" data-g="invite">📨 Invite friends</button><button type="button" data-g="ring">🔔 Ask everyone again</button></div>`;
      else top += `<p class="gnote">Waiting for ${esc(nameOf(hostPid(st)))} to start the game.</p>`;
    } else if (seat >= 0) top += `<div class="btns"><button type="button" data-g="invite">📨 Invite friends</button><button type="button" data-g="ring">🔔 Ask everyone again</button></div>`;
    top += '</div>';
  }
  let body = '';
  if (st.phase !== 'wait') body = gm.view.call(gm, st, seat, ui);
  let foot = '';
  if (st.phase === 'over' && seat >= 0) foot = `<div class="btns"><button type="button" class="go" data-g="again">🔁 Play again</button></div>`;
  const open = openSeat(st);
  if (seat < 0 && open >= 0) foot += `<div class="btns"><button type="button" class="go" data-g="join">🙋 Join this game</button></div>`;
  foot += `<div class="btns gfoot"><button type="button" data-g="chat">💬 Table chat</button><button type="button" class="leave" data-g="leave">${seat >= 0 ? '🚪 Leave the table' : '🚶 Stop watching'}</button></div>`;
  ui.kind = T.kind;
  const side = $('gside');
  if (ui.guide && gm.guide) { side.innerHTML = gm.guide.call(gm, st, seat, ui); side.classList.toggle('wide', T.kind === 'holdem'); side.hidden = false; placeSide(); } else side.hidden = true;
  const myTurn = seat >= 0 && gm.turnSeat(st) === seat, waiting = seat >= 0 && !myTurn && !['wait', 'over'].includes(st.phase) && st.phase !== 'show' && st.phase !== 'handover';
  $('gameBody').innerHTML = '<div id="gfit">' + top + `<div class="gview${myTurn ? ' myturn' : waiting ? ' wait' : ''}">${body}</div>` + foot + '</div>';
  fitGame();
}
/* Size the game to the window ONCE: each game has room set aside for its tallest moment (measured: the bidding buttons, a full poker table,
   the chess trays and tips…), so the game never grows or shrinks while you play. It only changes when you resize the window. */
const GAME_H = {chess: 845, checkers: 700, tictac: 500, euchre: 660, holdem: 790, four: 620, eights: 640, fish: 660, war: 560, match: 700, trivia: 600, bingo: 760, bocce: 720};
function fitGame(){
  const body = $('gameBody'), inner = $('gfit'); if (!inner || $('game').hidden || !me.game) return;
  const T = tableGames[me.game.t], kind = T ? T.kind : '';
  const cs = getComputedStyle(body), availH = body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), availW = body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if (availH < 50 || availW < 50) return;
  const z = Math.max(.4, Math.min(1.8, availW / 560, availH / (GAME_H[kind] || 800))).toFixed(3);
  if (inner.style.zoom !== z) inner.style.zoom = z;
}
addEventListener('resize', () => fitGame());
function hostPid(st){
  const pres = st.seats.filter(s => s && !s.bot && (s.pid === me.pid || fresh(docs[s.pid])));
  return st.seats.find(s => s && s.pid === st.host && pres.includes(s)) ? st.host : pres[0] ? pres[0].pid : st.host;
}
$('gameBody').addEventListener('click', e => {
  const el = e.target.closest('button,[data-card]'); if (!el || !me.game) return;
  const T = tableGames[me.game.t]; if (!T) return;
  const gm = GAMES[T.kind], st = T.st, seat = me.game.s;
  const g = el.dataset.g;
  if (el.dataset.seat != null && st.phase === 'wait' && seat >= 0) {
    const i = +el.dataset.seat;
    if (st.seats[i] && st.seats[i].bot) { commit(T.gid, s => { if (s.phase === 'wait' && s.seats[i] && s.seats[i].bot) s.seats[i] = null; }); return; }
    ui.pickSeat = ui.pickSeat === i ? null : i; renderGame(); return;
  }
  if ((el.dataset.opt || el.dataset.mins != null) && st.phase === 'wait' && seat >= 0 && T.kind === 'holdem' && me.pid === hostPid(st)) {
    commit(T.gid, s => { const o = gm.opts(s); if (el.dataset.opt) o[el.dataset.opt] = !o[el.dataset.opt]; else o.mins = +el.dataset.mins; s.opts = o; });
    return;
  }
  if (el.dataset.addbot && st.phase === 'wait' && seat >= 0) {
    const [i, lvl] = el.dataset.addbot.split(':').map(Number), b = BOTS[lvl]; ui.pickSeat = null;
    commit(T.gid, s => {
      if (s.phase !== 'wait' || s.seats[i]) return;
      const same = s.seats.filter(x => x && x.bot && x.lvl === lvl).length;
      s.seats[i] = {bot: true, lvl, face: b.face, name: b.name + (same ? ' ' + (same + 1) : '')};
      if (GAMES[s.kind].twoP && s.seats.every(Boolean)) startGame(s, false);
    });
    return;
  }
  if (g === 'leave') { if (playingNow()) askQuit(null); else standUp(); return; }
  if (g === 'chat') { chatTab = 'table'; openChat(true); return; }
  if (g === 'join') { joinTable(me.game.t); return; }
  if (g === 'invite') { openInvite({t: T.st.table, g: T.gid, kind: T.kind}); return; }
  if (g === 'ring') { me.act = {k: 'inv', g: T.gid, kind: T.kind, t: T.st.table, at: Date.now()}; send(true); toast('🔔 Everyone in the hall got the invite again!', 'good'); return; }
  if (g === 'start') { commit(T.gid, s => { startGame(s, false); }); return; }
  if (g === 'bots' || g === 'bot2') { commit(T.gid, s => { startGame(s, true); }); return; }
  if (g === 'again') {
    const t = H.TABLES.find(x => x.id === st.table), gid = me.pid.slice(0, 10) + '-' + Date.now().toString(36);
    const ns = newGame(T.kind, t, me, gid);
    // everyone who was playing keeps their seat
    st.seats.forEach((s, i) => { if (s && i !== 0) ns.seats[i] = s.bot ? s : {pid: s.pid, name: s.name, fresh: true}; });
    if (seat !== 0) { ns.seats[seat] = {pid: me.pid, name: me.name}; ns.seats[0] = st.seats[0] && st.seats[0].pid !== me.pid ? (st.seats[0].bot ? st.seats[0] : {pid: st.seats[0].pid, name: st.seats[0].name}) : null; }
    ns.again = T.gid;
    if (ns.seats.filter(Boolean).length >= gm.min && (gm.twoP || ns.seats.every(Boolean))) startGame(ns, false);
    putScore({t: t.id, g: gid, n: 1, at: Date.now(), st: JSON.stringify(ns)}); me.game = {t: t.id, g: gid, s: seat, c: me.game.c, since: Date.now()};
    send(true); updateTables(); renderGame(); return;
  }
  if (seat < 0 && !el.dataset.guide) return;
  ui.kind = T.kind;
  const fn = gm.click.call(gm, st, seat, ui, el);
  if (fn) commit(T.gid, fn);
});
$('gameX').onclick = closeGame;
$('backBtn').onclick = () => openGame();
let warned = 0;
setInterval(() => {   // the turn clock: counts down, turns red for the last 10 seconds, and chimes once if it's you
  for (const el of document.querySelectorAll('.ptimer:not(.idle)')) {
    const left = Math.max(0, +el.dataset.turnat + +el.dataset.limit - Date.now()), sec = Math.ceil(left / 1000);
    el.querySelector('i').style.width = (100 * left / +el.dataset.limit) + '%'; el.querySelector('b').textContent = sec;
    const hot = sec <= 10; el.classList.toggle('hot', hot);
    if (hot && el.dataset.mine === '1' && warned !== +el.dataset.turnat) { warned = +el.dataset.turnat; chime('turn'); toast('⏱️ Hurry! 10 seconds left, then you ' + (/Call /.test($('gameBody').textContent) ? 'fold' : 'check') + '.', 'warn'); notifyAway('⏱️ 10 seconds left!', 'Make your move in Texas Hold\'em.'); }
  }
}, 250);
setInterval(() => { for (const b of document.querySelectorAll('.bclock')) { const t = Math.max(0, Math.ceil((+b.dataset.until - Date.now()) / 1000)); b.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); } }, 1000);
/* drag the game window by its top bar and put it wherever you like (remembered on this device) */
{
  const box = $('game'), head = $('gameHead'), KEYP = 'evhall-gamepos';
  const place = (x, y) => { const w = box.offsetWidth, h = box.offsetHeight; x = Math.max(4 - w + 90, Math.min(innerWidth - 90, x)); y = Math.max(4, Math.min(innerHeight - 50, y)); box.classList.add('moved'); box.style.left = x + 'px'; box.style.top = y + 'px'; return [x, y]; };
  let g = null;
  head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = box.getBoundingClientRect(); g = {dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId}; head.classList.add('dragging'); try { head.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault(); });
  head.addEventListener('pointermove', e => { if (g && g.id === e.pointerId) { place(e.clientX - g.dx, e.clientY - g.dy); if (!$('gside').hidden) placeSide(); } });
  const end = e => { if (!g || g.id !== e.pointerId) return; g = null; head.classList.remove('dragging'); try { localStorage.setItem(KEYP, JSON.stringify([parseFloat(box.style.left), parseFloat(box.style.top)])); } catch (err) {} };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  try { const v = JSON.parse(localStorage.getItem(KEYP) || 'null'); if (v) new MutationObserver(() => { if (!box.hidden && !box.classList.contains('moved')) place(v[0], v[1]); }).observe(box, {attributes: true, attributeFilter: ['hidden']}); } catch (e) {}
  addEventListener('resize', () => { if (box.classList.contains('moved')) place(parseFloat(box.style.left), parseFloat(box.style.top)); fitSize(); });
  /* the resize corner: drag it to make the game window bigger or smaller (remembered on this device).
     Everything inside grows or shrinks with the window, so the whole game always fits. */
  const KEYS = 'evhall-gamesize', grip = $('gameSize'), BASE = 560;
  const phone = () => innerWidth <= 760;
  const scaleTo = () => fitGame();
  const setSize = (w, h) => {
    if (phone()) { h = Math.max(260, Math.min(innerHeight - 120, h)); box.style.height = h + 'px'; box.classList.add('sized'); return [box.offsetWidth, h]; }
    w = Math.max(340, Math.min(innerWidth - 16, w)); h = Math.max(Math.min(440, innerHeight - 16), Math.min(innerHeight - 16, h));
    const r = box.getBoundingClientRect();   // never past the edge of the screen: slide the window over to make room
    if (r.left + w > innerWidth - 8 || r.top + h > innerHeight - 8) place(Math.min(r.left, innerWidth - 8 - w), Math.min(r.top, innerHeight - 8 - h));
    box.style.width = w + 'px'; box.style.height = h + 'px'; box.classList.add('sized'); scaleTo(); if (!$('gside').hidden) placeSide(); return [w, h];
  };
  function fitSize(){ if (box.classList.contains('sized')) setSize(box.offsetWidth, box.offsetHeight); else scaleTo(); }
  let rs = null;
  grip.addEventListener('pointerdown', e => {
    const r = box.getBoundingClientRect();
    if (!phone() && !box.classList.contains('moved')) place(r.left, r.top);   // pin the top-left corner so only the bottom-right moves
    rs = {x: e.clientX, y: e.clientY, w: r.width, h: r.height, id: e.pointerId}; try { grip.setPointerCapture(e.pointerId); } catch (err) {} e.preventDefault(); e.stopPropagation();
  });
  grip.addEventListener('pointermove', e => { if (rs && rs.id === e.pointerId) setSize(rs.w + e.clientX - rs.x, phone() ? rs.h - (e.clientY - rs.y) : rs.h + e.clientY - rs.y); });
  const endRs = e => { if (!rs || rs.id !== e.pointerId) return; rs = null; try { localStorage.setItem(KEYS, JSON.stringify([box.offsetWidth, box.offsetHeight, phone() ? 1 : 0])); } catch (err) {} };
  grip.addEventListener('pointerup', endRs); grip.addEventListener('pointercancel', endRs);
  try { const v = JSON.parse(localStorage.getItem(KEYS) || 'null'); new MutationObserver(() => { if (box.hidden) return; if (v && !box.classList.contains('sized') && !!v[2] === phone()) setSize(v[0], v[1]); else scaleTo(); }).observe(box, {attributes: true, attributeFilter: ['hidden']}); } catch (e) {}
}
$('gameMin').onclick = closeGame;
/* someone pressed Play again: everyone who was at the old game follows to the new one */
setInterval(() => {
  if (!me.game) return;
  for (const T of Object.values(tableGames)) if (T.st.again === me.game.g && T.gid !== me.game.g) {
    const seat = T.st.seats.findIndex(s => s && s.pid === me.pid);
    me.game = {t: T.st.table, g: T.gid, s: seat, c: seat >= 0 ? T.st.chairs[seat] : null, since: Date.now()}; send(true); renderGame(); toast(`🔁 New game!`, 'good'); return;
  }
}, 700);

/* ---------- trophies: count my wins against real people, in this hall and in my family's hall ---------- */
function checkTrophy(T){
  if (!me.game || me.game.s < 0 || !window.EVTrophy) return;
  const st = T.st, s = me.game.s, k = T.kind; if (!st.seats[s] || st.seats[s].pid !== me.pid) return;
  const human = i => i !== s && st.seats[i] && !st.seats[i].bot;
  let won = false, key = T.gid;
  if (k === 'chess' || k === 'checkers' || k === 'tictac') { const mine = {chess: ['w', 'b'], checkers: ['r', 'b'], tictac: ['x', 'o']}[k][s]; won = !!st.win && st.win === mine && human(1 - s); }
  else if (k === 'euchre') won = st.phase === 'over' && st.win === s % 2 && [0, 1, 2, 3].some(i => i % 2 !== s % 2 && human(i));
  else if (k === 'holdem') { won = st.phase === 'show' && Array.isArray(st.win) && st.win.some(w => w.s === s) && st.seats.some((x, i) => human(i) && st.cards[i]); key += ':' + st.hand; }
  if (won) EVTrophy.record(k, me.pid, me.name, [host, NET.user.uid], key);
}
let trophyUnsub = null, trophyList = [];
function watchTrophies(){
  if (trophyUnsub) { try { trophyUnsub(); } catch (e) {} } trophyList = []; H.champs = {};
  if (!window.EVTrophy) return;
  trophyUnsub = EVTrophy.listen(host, list => { trophyList = list; const ch = {}; for (const k of EVTrophy.KINDS) { const t = EVTrophy.top(list, k, 1)[0]; if (t) ch[k] = t; } H.champs = ch; if (!$('pop').hidden && $('popBody').querySelector('.champs')) openTrophies(); });
}
function openTrophies(){
  const medal = ['🥇', '🥈', '🥉'];
  pop(`<div class="bigic">🏆</div><h2>Champions of the week</h2><p>Wins against real people this week, in this hall or anywhere in EarnVille. It starts over every Monday.</p>
    <div class="champs">${EVTrophy.KINDS.map(k => { const top = EVTrophy.top(trophyList, k, 3), what = EVTrophy.WHAT[k] || 'wins';
      return `<div class="champ"><b>${EVTrophy.ICONS[k]} ${EVTrophy.NAMES[k]}</b>${top.length ? top.map((t, i) => `<span>${medal[i]} ${esc(t.name)} <i>${t.n} ${t.n === 1 ? what.replace(/s$/, '').replace('wins', 'win') : what}</i></span>`).join('') : '<span class="none">No winner yet. Be the first!</span>'}</div>`; }).join('')}</div>
    <div class="btns"><button type="button" class="go" data-x>Close</button></div>`, b => { b.querySelector('[data-x]').onclick = closePop; });
}

/* ---------- the driver moves computer players and deals ---------- */
function driver(){
  if (!me.game || me.game.s < 0) return;
  const T = tableGames[me.game.t]; if (!T || T.gid !== me.game.g) return;
  const st = T.st, gm = GAMES[T.kind];
  if (gm.limit && st.turnAt) { const ts = gm.turnSeat(st);
    if (ts >= 0 && st.seats[ts] && !st.seats[ts].bot) { const over = Date.now() - st.turnAt - gm.limit(st);
      if (over > (ts === me.game.s ? 0 : 3000)) { commit(T.gid, gm.timeUp(st)); return; } } }
  if (hostPid(st) !== me.pid) return;
  if (Date.now() - T.at < 900) return;
  if (gm.between) { const f = gm.between(st); if (f) { commit(T.gid, f); return; } }
  const ts = gm.turnSeat(st);
  if (ts >= 0 && st.seats[ts] && st.seats[ts].bot) { const f = gm.bot.call(gm, st, ts); if (f) commit(T.gid, f); return; }
  // someone whose turn it is has left the hall
  if (ts >= 0 && st.seats[ts] && !st.seats[ts].bot && st.seats[ts].pid !== me.pid) {
    const d = docs[st.seats[ts].pid], gone = !d || !fresh(d) || !d.game || d.game.g !== T.gid;
    if (gone && Date.now() - T.at > 20000) leaveSeat(T, ts);
  }
}

/* ---------- Me: make your person ---------- */
let meTab = 'body';
function openMe(){ $('meDlg').hidden = false; renderMe(); }
function renderMe(){
  const L = me.look, O = LOOK_OPTS;
  const sw = (k, list) => `<div class="sw">${list.map(c => `<button type="button" data-k="${k}" data-v="${c}" class="${L[k] === c ? 'on' : ''}" style="background:${c}" aria-label="${k} color"></button>`).join('')}</div>`;
  const ch = (k, list) => `<div class="chips">${list.map(o => { const [v, a, b] = o; const label = b ? `<span>${a}</span>${b}` : a; return `<button type="button" data-k="${k}" data-v="${v}" class="${String(L[k]) === String(v) ? 'on' : ''}">${label}</button>`; }).join('')}</div>`;
  const TABS = [['body', '🧍', 'Body'], ['hair', '💇', 'Hair'], ['face', '😀', 'Face'], ['top', '👕', 'Top'], ['bottom', '👖', 'Bottom'], ['hat', '🎩', 'Hat'], ['extra', '🧣', 'Extras']];
  const pane = {
    body: `<label>Size</label>${ch('size', O.size)}<label>Skin</label>${sw('skin', O.skin)}`,
    hair: `<label>Hair style</label>${ch('hs', O.hs)}<label>Hair color</label>${sw('hair', O.hair)}`,
    face: `<label>Eyes</label>${ch('eyes', O.eyes)}<label>Mouth</label>${ch('mouth', O.mouth)}<label>Freckles</label>${ch('fr', [[false, 'No'], [true, 'Yes']])}<label>Mustache or beard</label>${ch('fh', O.fh)}`,
    top: `<label>Top</label>${ch('top', O.top)}<label>Color</label>${sw('tc', O.cloth)}<label>${{stripes: 'Stripe color', vest: 'Flower color', sweater: 'Star color', jersey: 'Side color', dress: 'Trim color', hoodie: 'String color'}[L.top] || 'Second color'}</label>${sw('tc2', O.cloth)}`,
    bottom: `${L.top === 'dress' ? '' : `<label>Bottom</label>${ch('bot', O.bot)}<label>Color</label>${sw('bc', O.cloth)}`}<label>Shoes</label>${sw('shoe', O.shoe)}`,
    hat: `<label>Hat</label>${ch('hat', O.hat)}${['cap', 'sunhat', 'beanie', 'headband', 'cowboy', 'tophat', 'beret', 'party', 'gorale'].includes(L.hat) ? `<label>Hat color</label>${sw('hc', O.cloth)}` : ''}${L.hat === 'none' ? `<label>Hair bow</label>${ch('bow', O.bow)}` : ''}`,
    extra: `<label>Around your neck</label>${ch('neck', O.neck)}${L.neck !== 'none' ? `<label>Color</label>${sw('nc', O.cloth)}` : ''}`}[meTab];
  $('meTabs').innerHTML = TABS.map(([k, e, n]) => `<button type="button" data-tab="${k}" class="${k === meTab ? 'on' : ''}"><span>${e}</span>${n}</button>`).join('');
  $('mePane').innerHTML = pane;
  const c = $('meCv').getContext('2d'); c.clearRect(0, 0, 360, 440);
  const g = c.createLinearGradient(0, 0, 0, 440); g.addColorStop(0, '#f6ead2'); g.addColorStop(1, '#c99a63'); c.fillStyle = g; rrect(c, 0, 0, 360, 440, 28); c.fill();
  c.fillStyle = '#d4213d'; c.fillRect(0, 30, 360, 10); c.fillStyle = '#fff'; c.fillRect(0, 20, 360, 10);
  drawPerson(c, 180, 405, L, {s: 2.75});
  $('meName').textContent = me.name;
}
$('meTabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { meTab = b.dataset.tab; renderMe(); } });
$('mePane').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; me.look = Object.assign({}, me.look, {[b.dataset.k]: v}); if (b.dataset.k === 'top' && v === 'dress') me.look.bot = 'skirt'; renderMe(); saveLook(); });
$('meRand').onclick = () => { me.look = lookRandom(); renderMe(); saveLook(); };
$('meX').onclick = () => { $('meDlg').hidden = true; };
if ($('meBtn')) $('meBtn').onclick = openMe;   // (Me left the bottom bar: change your look in the 👕 closet in your house)
let lookT = 0;
function saveLook(){ clearTimeout(lookT); lookT = setTimeout(() => { looks[me.pid] = me.look; NET.saveHallLook(me.pid, me.look); send(true); }, 600); }

/* ---------- Friends ---------- */
if ($('frBtn')) $('frBtn').onclick = openFriends;   // (Friends left the bottom bar: it opens from 📨 Invite friends now)
$('frX').onclick = () => { $('frDlg').hidden = true; };
async function openFriends(){
  $('frDlg').hidden = false; $('frBody').innerHTML = '<p class="gnote">Loading…</p>';
  let inv = {sent: [], got: []};
  try { [inv, friends] = await Promise.all([NET.invites(), NET.friends()]); } catch (e) { console.warn(e); toast('Friends could not load. Check your internet and try again.', 'warn'); }
  friends.forEach(f => { HOSTNAME[f.uid] = nice(f.email) + "'s"; });
  const counts = {}; await Promise.all(friends.map(async f => { counts[f.uid] = (await NET.hallPeek(f.uid)).length; }));
  const status = s => s.status === 'accepted' ? '✓ Said yes' : s.status === 'declined' ? 'Said no' : 'Waiting';
  $('frBody').innerHTML = `
    ${inv.got.length ? `<section class="hi"><h4>📨 Invites for you</h4>${inv.got.map(g => `<div class="row"><span><b>${esc(g.fromEmail)}</b> wants to be friends (play together in EarnVille Town and the Dolci Hall)</span><span class="rb"><button type="button" class="go" data-yes="${esc(g.id)}">Yes</button><button type="button" data-no="${esc(g.id)}">No thanks</button></span></div>`).join('')}</section>` : ''}
    ${NET.mock ? '' : `<section><h4>🏛️ Halls</h4>
      <div class="row"><span><b>Your family's hall</b>${host === NET.user.uid ? ' <i>· you are here</i>' : ''}</span>${host !== NET.user.uid ? '<button type="button" class="go" data-hall="me">Go</button>' : ''}</div>
      ${friends.map(f => `<div class="row"><span><b>${esc(short(f.email))}'s hall</b> <small>${counts[f.uid] ? `${counts[f.uid]} here now` : 'empty'}</small>${host === f.uid ? ' <i>· you are here</i>' : ''}</span>${host !== f.uid ? `<button type="button" class="${counts[f.uid] ? 'go' : ''}" data-hall="${esc(f.uid)}">Go</button>` : ''}</div>`).join('')}</section>`}
    <section><h4>✉️ Invite a friend's family</h4>
      <p class="gnote">Parents: type the other parent's email. When they sign in to EarnVille, they'll see your invite and can say yes. It's the same friends list as EarnVille Town.</p>
      <form id="invForm" class="inv"><input id="invEmail" type="email" placeholder="parent@email.com" autocomplete="off" required><button class="go" type="submit">Send invite</button></form></section>
    <section><h4>🫂 Friends</h4>${friends.length ? friends.map(f => `<div class="row"><span>${esc(f.email)}</span><button type="button" data-unf="${esc(f.uid)}">Remove</button></div>`).join('') : '<p class="gnote">No friends yet.</p>'}</section>
    ${inv.sent.length ? `<section><h4>📤 Invites you sent</h4>${inv.sent.map(s => `<div class="row"><span>${esc(s.toEmail)} · <i>${status(s)}</i></span>${s.status === 'accepted' && !friends.some(f => f.uid === s.toUid) ? `<button type="button" class="go" data-link="${esc(s.id)}">Finish</button>` : `<button type="button" data-cancel="${esc(s.id)}">${s.status === 'pending' ? 'Cancel' : 'Clear'}</button>`}</div>`).join('')}</section>` : ''}
    ${NET.mock ? '' : `<p class="gnote">Signed in as <b>${esc(NET.user.email)}</b>. <a href="/play.html">Open EarnVille Town</a></p>`}`;
  const B = $('frBody');
  B.querySelectorAll('[data-hall]').forEach(b => b.onclick = guardQuit(() => { $('frDlg').hidden = true; joinHall(b.dataset.hall === 'me' ? NET.user.uid : b.dataset.hall); toast('🏛️ Welcome to ' + $('hallName').textContent + '!', 'good'); }));
  $('invForm').onsubmit = async e => { e.preventDefault(); const to = $('invEmail').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) { toast('Type a full email address.', 'warn'); return; }
    if (to === NET.user.email) { toast("That's your own email.", 'warn'); return; }
    try { await NET.sendInvite(to); toast(`Invite sent to ${esc(to)}!`, 'good'); openFriends(); } catch (err) { console.warn(err); toast('The invite could not be sent. Try again in a moment.', 'warn'); } };
  B.querySelectorAll('[data-yes],[data-no]').forEach(b => b.onclick = async () => { const yes = !!b.dataset.yes, g = inv.got.find(x => x.id === (b.dataset.yes || b.dataset.no)); b.disabled = true;
    try { await NET.answerInvite(g, yes); toast(yes ? `You're friends with ${esc(g.fromEmail)}!` : 'Invite declined.', 'good'); } catch (e) { console.warn(e); toast('That did not work. Try again in a moment.', 'warn'); } openFriends(); });
  B.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => { try { await NET.cancelInvite(b.dataset.cancel); } catch (e) {} openFriends(); });
  B.querySelectorAll('[data-link]').forEach(b => b.onclick = async () => { try { await NET.linkFriend(inv.sent.find(s => s.id === b.dataset.link)); toast('Friends!', 'good'); } catch (e) { toast('That did not work. Try again.', 'warn'); } openFriends(); });
  B.querySelectorAll('[data-unf]').forEach(b => b.onclick = async () => { if (!confirm('Remove this friend? Your families will stop playing together.')) return; try { await NET.unfriend(b.dataset.unf); toast('Friend removed.', 'good'); } catch (e) {} openFriends(); });
}
/* ---------- 📨 Invite friends: tap a friend and they get "come to my hall!" (in the hall or in EarnVille Town) ---------- */
const invSent = {};
$('invBtn').onclick = () => openInvite(null);
/* game: {t, g, kind} when you invite from your table: they come to your hall and sit right down in your game */
function soloNote(){ pop(`<div class="bigic">👫</div><h2>Play with friends</h2><p>${navigator.onLine === false ? 'There\'s no internet right now, so you\'re playing by yourself with computer players. Friends come back when you\'re online.' : 'Right now you\'re playing by yourself, with computer players. To play with friends, ask a grown-up to save your town: go outside and tap <b>💾 Save town</b> at the top.'}</p><div class="btns"><button type="button" class="go" data-x>OK</button></div>`, el => { el.querySelector('[data-x]').onclick = closePop; }); }
async function openInvite(game){
  if (NET.solo) { soloNote(); return; }
  const gm = game && GAMES[game.kind];
  pop('<div class="bigic">📨</div><h2>Invite friends</h2><p class="gnote">Loading your friends…</p>');
  try { friends = await NET.friends(); friends.forEach(f => { HOSTNAME[f.uid] = HOSTNAME[f.uid] || nice(f.email) + "'s"; }); } catch (e) { console.warn(e); }
  if (!friends.length) {
    pop(`<div class="bigic">📨</div><h2>Invite friends</h2><p>You don't have any friends yet. A grown-up can add a friend's family in <b>👫 Friends</b>.</p>
      <div class="btns"><button type="button" class="go" data-f="1">👫 Open Friends</button><button type="button" data-x="1">Close</button></div>`, b => {
      b.querySelector('[data-f]').onclick = () => { closePop(); openFriends(); }; b.querySelector('[data-x]').onclick = closePop; });
    return;
  }
  const fams = await Promise.all(friends.map(async f => ({f, kids: await NET.friendKids(f)})));
  const hereNames = new Set(others().map(o => String(o.d.name || '').toLowerCase()));
  const kidBtn = (fi, ki, name) => { const key = friends[fi].uid + ':' + name + (game ? ':' + game.g : ''), sent = invSent[key] && Date.now() - invSent[key] < 120000, here = !game && hereNames.has(name.toLowerCase());   // in the hall already? they can still be asked to your table
    return `<button type="button" class="invkid${sent ? ' sent' : ''}" data-inv="${fi}:${ki}"${here ? ' disabled' : ''}><span>👤</span><b>${esc(name)}</b><i>${here ? '✅ Here now' : sent ? '✓ Invited' : '📨 Invite'}</i></button>`; };
  pop(`<div class="bigic">${gm ? gm.icon : '📨'}</div><h2>Invite friends${gm ? ' to ' + esc(gm.name) : ''}</h2><p>${gm ? `Tap a friend to invite them to your ${esc(gm.name)} game. If they say yes, they come to your hall and sit right down at your table.` : `Tap a friend to invite them into your ${hallName()}. They get the invite right away.`}</p>
    <div class="invlist">${fams.map(({f, kids}, fi) => `<div class="invfam"><h4>${esc(nice(f.email))}'s family</h4><div class="invkids">${(kids.length ? kids : [{name: nice(f.email)}]).map((k, ki) => kidBtn(fi, ki, k.name)).join('')}</div></div>`).join('')}</div>
    <div class="btns"><button type="button" data-x="1">Done</button><button type="button" data-f="1">👫 Add or change friends</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closePop; b.querySelector('[data-f]').onclick = () => { closePop(); openFriends(); };
    b.querySelectorAll('[data-inv]').forEach(x => x.onclick = async () => {
      const [fi, ki] = x.dataset.inv.split(':').map(Number), {f, kids} = fams[fi], to = (kids[ki] || {name: nice(f.email)}).name;
      x.disabled = true; x.querySelector('i').textContent = 'Sending…';
      try {
        await NET.sendHallInvite(f.uid, {name: me.name, act: {k: 'hallinv', host, hall: hallName(), to, from: me.name, ...(game ? {game: {t: game.t, g: game.g, kind: game.kind, n: gm ? gm.name : ''}} : {})}});
        invSent[f.uid + ':' + to + (game ? ':' + game.g : '')] = Date.now(); x.classList.add('sent'); x.querySelector('i').textContent = '✓ Invited'; chime('pop');
        toast(gm ? `${gm.icon} ${esc(to)} got your invite to play ${esc(gm.name)}!` : `📨 ${esc(to)} got your invite to the ${hallName()}!`, 'good');
      } catch (e) { console.warn(e); x.disabled = false; x.querySelector('i').textContent = '📨 Invite'; toast('The invite could not be sent. Check your internet and try again.', 'warn'); }
    });
  });
};
/* invited to a game: once the hall's tables have loaded, sit down in that game's open seat */
let seatWant = null;
function seatMe(g){ seatWant = {t: g.t, g: g.g, until: Date.now() + 15000}; trySeat(); }
function trySeat(){
  if (!seatWant) return;
  const w = seatWant, T = tableGames[w.t];
  if (T && T.gid === w.g) { seatWant = null; if (!(me.game && me.game.g === w.g)) joinTable(w.t); return; }
  if (Date.now() > w.until) { seatWant = null; toast('That game already ended. Start a new one, or ask for another invite!', 'warn'); return; }
  setTimeout(trySeat, 500);
}
{ const j = qs.get('join'); if (j && j.includes(':')) { const [t, g] = j.split(':'); setTimeout(() => seatMe({t, g}), 1500); } }   // came from EarnVille Town with a game invite
/* someone invited you: go to their hall? */
const seenInv = {};
function watchInvites(){
  NET.watchHallInvites(list => {
    for (const d of list) {
      const a = d.act || {}; if (a.k !== 'hallinv' || seenInv[d.id + ':' + d.actAt]) continue;
      seenInv[d.id + ':' + d.actAt] = 1;
      if (Date.now() - (d.actAt || 0) > 180000) continue;   // an old invite
      if (window.EVSafe && EVSafe.isBlocked && EVSafe.isBlocked(d.uid)) continue;
      const gi = a.game && GAMES[a.game.kind];
      if (a.host === host && !gi) { NET.clearHallInvite(d.id); toast(`📨 ${esc(d.name)} invited you, and you're already here! 👋`, 'good'); continue; }
      chime('invite'); notifyAway(gi ? `${gi.icon} ${d.name} invited you to play ${gi.name}!` : `📨 ${d.name} invited you to their hall!`, 'Come play in the ' + (a.hall || 'hall') + '.');
      pop(`<div class="bigic">${gi ? gi.icon : '📨'}</div><h2>${esc(d.name)} invited ${a.to ? esc(a.to) : 'you'}${gi ? ' to play ' + esc(gi.name) : ''}!</h2><p>${gi ? `Come to ${esc(d.name)}'s table in the ${esc(a.hall || 'hall')}? You'll sit right down in the game.` : `Come to ${esc(HOSTNAME[a.host] && HOSTNAME[a.host] !== 'Your' ? HOSTNAME[a.host] : d.name + "'s")} ${esc(a.hall || 'hall')} and play together?`}</p>
        <div class="btns"><button type="button" class="go" data-y="1">🏛️ Yes, let's go!</button><button type="button" data-n="1">No thanks</button></div>`, b => {
        b.querySelector('[data-n]').onclick = () => { closePop(); NET.clearHallInvite(d.id); };
        b.querySelector('[data-y]').onclick = guardQuit(() => { closePop(); NET.clearHallInvite(d.id); if (!HOSTNAME[a.host]) HOSTNAME[a.host] = d.name + "'s";
          if (a.host !== host) { joinHall(a.host); toast('🏛️ Welcome to ' + $('hallName').textContent + '!', 'good'); }
          if (gi) seatMe(a.game); });
      });
    }
  });
}
$('peopleBtn').onclick = () => { $('people').hidden = !$('people').hidden; };
$('bellBtn').onclick = async () => {
  if (!window.Notification) { toast('This browser can\'t show notifications.', 'warn'); return; }
  const p = await Notification.requestPermission(); toast(p === 'granted' ? '🔔 You\'ll get a notification when someone invites you or it\'s your turn.' : 'Notifications are off. You can turn them on in your browser settings.', p === 'granted' ? 'good' : 'warn');
};
$('styleBtn').onclick = () => pickStyle(false);
const goOutside = guardQuit(open => { if (host && me.pid) NET.hallLeave(host, me.pid); location.href = '/play.html?from=hall' + (typeof open === 'string' ? '&open=' + encodeURIComponent(open) : '') + (me.pid ? '&town=' + encodeURIComponent(me.pid) : '') + (qs.get('vf') === host || NET.mock || host === NET.user.uid ? ['vf', 'vt', 'vn', 'vw', 'vm'].map(k => qs.get(k) ? '&' + k + '=' + encodeURIComponent(qs.get(k)) : '').join('') : '&vf=' + encodeURIComponent(host)); });   // a friend's hall: go out into THEIR town   // back out the hall's front door, in the same town
$('doorBtn').onclick = goOutside;
function askOutside(){
  if (me.game) return;
  pop(`<div class="bigic">🚪</div><h2>Go outside to the town?</h2><p>You'll leave the ${hallName()} and go back to your town.</p>
    <div class="btns"><button type="button" class="go" data-o="yes">Yes, go outside</button><button type="button" data-o="no">No, stay inside</button></div>`, b => {
    b.querySelector('[data-o=yes]').onclick = () => { closePop(); goOutside(); };
    b.querySelector('[data-o=no]').onclick = () => closePop();
  });
}
$('townBtn').onclick = goOutside;
/* 🔀 Switch halls: hop into a friend's hall (or back to yours) */
async function switchHalls(){
  if (NET.solo) { soloNote(); return; }
  pop('<div class="bigic">🔀</div><h2>Switch halls</h2><p class="gnote">Loading…</p>');
  try { if (!NET.mock) friends = await NET.friends(); } catch (e) {}
  friends.forEach(f => { HOSTNAME[f.uid] = nice(f.email) + "'s"; });
  const counts = {}; await Promise.all(friends.map(async f => { try { counts[f.uid] = (await NET.hallPeek(f.uid)).length; } catch (e) { counts[f.uid] = 0; } }));
  const mineHere = NET.mock || host === NET.user.uid;
  const row = (id, name, n, here) => `<button type="button" data-sw="${esc(id)}"${here ? ' disabled' : ''}><span>🏛️</span><b>${esc(name)}<small>${here ? 'You are here' : n ? `🟢 ${n} playing now` : 'Nobody there right now'}</small></b></button>`;
  pop(`<div class="bigic">🔀</div><h2>Switch halls</h2><p>Tap a hall to go there.</p><div class="hmenu">${row('me', 'My hall', 0, mineHere)}${friends.map(f => row(f.uid, nice(f.email) + '\'s hall', counts[f.uid], host === f.uid)).join('')}</div>
    ${friends.length ? '' : '<p class="gnote">You don\'t have any friends yet. Add them with 👫 Add or change friends in the ☰ menu.</p>'}<div class="btns"><button type="button" data-x="1">Done</button></div>`, b => {
    b.querySelector('[data-x]').onclick = closePop;
    b.querySelectorAll('[data-sw]').forEach(x => x.onclick = guardQuit(() => { closePop(); joinHall(x.dataset.sw === 'me' ? NET.user.uid : x.dataset.sw); toast('🏛️ Welcome to ' + $('hallName').textContent + '!', 'good'); }));
  });
}
$('hallSwitch').onclick = () => switchHalls();
/* ☰ the menu (top left, like in the town) */
const TOWN_MENU = [['me', '🙂', 'Me', 'Your name, your look and your clothes'], ['towns', '🏡', 'My Towns', 'Switch towns, start a new one, rename'], ['parents', '👨‍👩‍👧', 'Parents', 'Budget percents, job limit, friends'],
  ['live', '👫', 'Play Together Friends', 'Parents: invite a family by email, or answer an invite'], ['how', '📖', 'How to Play', 'Take the tour again'], ['stmt', '📄', 'Statement', 'Where your money went'],
  ['backup', '💾', 'Back Up', 'Save or restore your towns'], ['out', '🚪', 'Sign out', 'Switch to another account']];
$('menuBtn').onclick = () => {   // ☰ the same menu as outside in the town (those open back in the town), plus the hall's own buttons
  const hallItems = [['halls', '🔀', 'Switch halls', 'Go to a friend\'s hall'], ...(myHall() ? [['style', '🎨', 'Hall style', 'Italian Club or Polish Hall']] : []), ['inv', '📨', 'Invite friends', 'Ask a friend to come to your hall'], ['bell', '🔔', 'Notifications', 'Hear when friends invite you'], ['door', '🚪', 'Go outside', 'Back to your town']];
  const btn = ([k, e, t, d], h) => `<button type="button" data-${h ? 'hm' : 'tm'}="${k}"${!h && k === 'out' ? ' class="out"' : ''}><span>${e}</span><b>${t}</b><small>${d}</small></button>`;
  pop(`<div class="menuhead"><h2>☰ Menu</h2><button type="button" class="menudone" data-x="1">Done ✓</button></div>
    <div class="menugrid">${TOWN_MENU.map(x => btn(x)).join('')}</div>
    <h4 class="menusub">🏛️ In the hall</h4><div class="menugrid">${hallItems.map(x => btn(x, 1)).join('')}</div>`, b => {
    $('pop').classList.add('menupop');
    b.querySelector('[data-x]').onclick = closePop;
    b.querySelectorAll('[data-hm]').forEach(x => x.onclick = () => { const k = x.dataset.hm; closePop();
      ({halls: () => switchHalls(), style: () => $('styleBtn').click(), inv: () => $('invBtn').click(), bell: () => $('bellBtn').click(), door: () => goOutside()})[k](); });
    b.querySelectorAll('[data-tm]').forEach(x => x.onclick = () => { closePop(); goOutside(x.dataset.tm); });   // walk out to the town and open it there
  });
};
$('kidSwitch').onclick = guardQuit(() => { if (kids.length > 1) { NET.hallLeave(host, me.pid); location.href = location.pathname + '?pick' + (NET.mock ? '&mock=' + encodeURIComponent(qs.get('mock')) : ''); } else toast('Your family has one player. Make another town in EarnVille Town to add a player.'); });

/* ---------- sign in ---------- */
$('signForm').onsubmit = async e => {
  e.preventDefault(); $('signMsg').textContent = '';
  try { await NET.signIn($('signEmail').value.trim(), $('signPass').value); location.reload(); }
  catch (err) { $('signMsg').textContent = ({'auth/invalid-credential': 'That email and password don\'t match.', 'auth/wrong-password': 'That email and password don\'t match.', 'auth/user-not-found': 'That email and password don\'t match.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes.', 'auth/network-request-failed': 'No internet connection.'})[err && err.code] || 'Something went wrong. Please try again.'; }
};
$('verifyAgain').onclick = async () => { try { await NET.resendVerify(); $('verifyMsg').textContent = 'Sent! Check your inbox.'; } catch (e) { $('verifyMsg').textContent = 'Could not send. Try again in a minute.'; } };
$('verifyDone').onclick = async () => { const u = await NET.reloadUser(); if (u && u.verified) location.reload(); else $('verifyMsg').textContent = 'Not yet. Tap the link in the email first.'; };

/* ---------- Updates, like EarnVille Town: look for a new version every minute, show a "tap to update" button,
   and update by itself once nobody has touched the game for 90 seconds and nothing is going on.
   You come back to the same hall, the same spot and the same game seat. ---------- */
let updating = false;
const upd = {ready: false, tags: null, last: 0};
const updFiles = () => [location.pathname].concat([...document.scripts].map(x => x.src).filter(u => u && u.startsWith(location.origin)).map(u => new URL(u).pathname + new URL(u).search));
async function tagOf(u){
  const url = u + (u.includes('?') ? '&' : '?') + 'h=' + Date.now();
  try { const r = await fetch(url, {method: 'HEAD', cache: 'no-store'}); if (!r.ok) return null; const t = r.headers.get('etag') || r.headers.get('last-modified'); if (t) return t; } catch (e) { return null; }
  try { const t = await (await fetch(url, {cache: 'no-store'})).text(); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return 'h' + h + ':' + t.length; } catch (e) { return null; }
}
async function checkUpdate(){
  if (document.visibilityState !== 'visible' || upd.ready || NET.mock) return;
  upd.last = Date.now();
  const files = updFiles(), tags = await Promise.all(files.map(tagOf));
  if (tags.some(t => t == null)) return;   // offline: try again later
  if (!upd.tags) { upd.tags = tags; return; }
  if (tags.some((t, i) => t !== upd.tags[i])) { upd.ready = true; showUpdate(); }
}
function showUpdate(){
  let b = $('updBtn');
  if (!b) { b = document.createElement('button'); b.id = 'updBtn'; b.type = 'button'; b.className = 'evupd'; b.textContent = '✨ New version ready · tap to update'; b.onclick = () => updateNow(); document.body.appendChild(b); }
  b.hidden = false;
}
const isApp = () => { try { return navigator.standalone || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } };
function hallBusy(){
  const open = id => $(id) && !$(id).hidden, T = me.game && tableGames[me.game.t];
  const playing = me.game && me.game.s >= 0 && T && T.gid === me.game.g && !['wait', 'over'].includes(T.st.phase);
  return playing || me.dance || me.path.length > 0 || open('meDlg') || open('pop') || open('tblDlg') || open('frDlg') || document.activeElement === $('chatIn') || !!$('chatIn').value;
}
let lastInput = Date.now();
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, {capture: true, passive: true}));
async function updateNow(){
  if (updating) return; updating = true;
  const b = $('updBtn'); if (b) b.textContent = '✨ Updating…';
  try { sessionStorage.setItem('evhall-resume', JSON.stringify({pid: me.pid, host, x: me.x, y: me.y, cam: {...cam}, game: me.game, score: me.score, msgs: me.msgs, msgN: me.msgN, at: Date.now()})); } catch (e) {}
  send(true);
  await Promise.all(updFiles().map(u => fetch(u, {cache: 'reload'}).catch(() => {})));   // make sure the new files are the ones that load
  location.reload();
}
function resumeAfterUpdate(pid, fallback){
  try { const r = JSON.parse(sessionStorage.getItem('evhall-resume') || 'null'); sessionStorage.removeItem('evhall-resume');
    if (r && r.pid === pid && Date.now() - r.at < 60000) return Object.assign(r, {host: r.host || fallback}); } catch (e) {}
  return null;
}
function restoreAfterUpdate(r){
  me.x = r.x; me.y = r.y; Object.assign(cam, r.cam || {}); me.score = r.score || null; me.msgs = r.msgs || []; me.msgN = r.msgN || 0;
  for (const m of me.msgs) allMsgs.push({id: me.pid, name: me.name, t: m.t, to: m.to, at: m.at, mine: true});
  if (r.game) { me.game = r.game; setTimeout(() => { updateTables(); if (tableGames[me.game.t]) openGame(); }, 1500); }
  send(true); toast('✨ Updated to the newest version!', 'good');
}
setTimeout(checkUpdate, 15000);
setInterval(() => { if (!upd.ready && Date.now() - upd.last > 55000) checkUpdate(); }, 15000);
setInterval(() => { if (upd.ready && !updating && !hallBusy() && (isApp() || Date.now() - lastInput > 90000)) updateNow(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (upd.ready) showUpdate(); else checkUpdate(); } });

if (NET.mock && window.EVTrophy) {
  const K = h => 'evhm-trophy:' + h, rd = h => { try { return JSON.parse(localStorage.getItem(K(h)) || '{}'); } catch (e) { return {}; } };
  const seenT = new Set();
  EVTrophy.record = async (kind, kid, name, hosts, key) => { if (key) { if (seenT.has(key)) return; seenT.add(key); } for (const h of [...new Set(hosts)]) { const all = rd(h), wk = EVTrophy.week(), o = all[kid] && all[kid].wk === wk ? all[kid] : {wk, w: {}}; o.name = name; o.w[kind] = (o.w[kind] || 0) + 1; all[kid] = o; localStorage.setItem(K(h), JSON.stringify(all)); } };
  EVTrophy.listen = (h, cb) => { const fire = () => cb(Object.entries(rd(h)).filter(([, o]) => o.wk === EVTrophy.week()).map(([kid, o]) => ({kid, name: o.name, w: o.w}))); fire(); const t = setInterval(fire, 1500); return () => clearInterval(t); };
}
window.__hall = {song: h => song(h), polka: h => polka(h), tarantella: h => tarantella(h), openTrophies, walkTo, playingNow, updateNow, checkUpdate, upd, me, docs, tableGames: () => tableGames, commit, say, joinTable, watchTable, startNew};   // for testing
boot();
})();
