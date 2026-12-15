/* EarnVille Hall: everything that talks to the account (Firebase), in one place.
   Uses the same Firebase project, sign-in, friends and Play Together rules as EarnVille Town:
   - live/<host family>/towns/hall/players/<kid>   who is in a family's hall (only that family and its friends can see it)
   - data/users/<family>/hall/looks                 each kid's hall look
   - invites, friends/<family>/with/<friend>         the same friend invites as the town game
   Add ?mock=Name to the address to try the hall without an account (players in other tabs of this browser show up). */
(() => {
'use strict';
const QS = new URLSearchParams(location.search), SOLO = QS.get('solo');   // ?solo=Name: a town not saved to an account yet plays in the hall by itself (computer players, no friends)
const MOCK = QS.get('mock') || SOLO;
const NET = window.NET = {mock: !!MOCK, solo: !!SOLO, user: null};
const FRESH = 45000;
NET.FRESH = FRESH;
NET.fresh = d => d && Date.now() - (d.at || 0) < FRESH;

if (MOCK) {
  /* ---------- Pretend account: everything is kept in this browser and shared between its tabs ---------- */
  const PRE = SOLO ? 'evhs:' : 'evhm:', ls = window.localStorage, ch = new BroadcastChannel(SOLO ? 'ev-hall-solo' : 'ev-hall-mock');
  const get = k => { try { return JSON.parse(ls.getItem(PRE + k)); } catch (e) { return null; } };
  const put = (k, v) => { ls.setItem(PRE + k, JSON.stringify(v)); ch.postMessage(k); };
  const uid = SOLO ? 'u-solo' : 'u-' + MOCK.toLowerCase().replace(/[^a-z0-9]/g, '');
  const users = get('users') || {}; users[uid] = {email: MOCK.toLowerCase() + '@example.com'}; put('users', users);
  NET.start = async () => (NET.user = {uid, email: users[uid].email});
  NET.signIn = async () => NET.user; NET.signOut = async () => {};
  NET.kids = async () => [{id: 'k-' + uid, name: MOCK}];
  NET.kidLook = async () => {   // by yourself: look like the person you made in your town
    if (!SOLO) return null;
    try { const st = JSON.parse(ls.getItem('allowance-avenue-v1')), t = st && st.list && st.list[st.cur]; return t ? {person: t.person || 'boy', look: t.look || null, hlook: t.hlook || null, kid: null} : null; } catch (e) { return null; }
  };
  NET.hallLooks = async () => get('looks:' + uid) || {};
  NET.saveHallLook = async (kid, look) => { const l = get('looks:' + uid) || {}; l[kid] = look; put('looks:' + uid, l); };
  NET.friends = async () => SOLO ? [] : Object.entries(get('users') || {}).filter(([u]) => u !== uid).map(([u, v]) => ({uid: u, email: v.email}));
  NET.invites = async () => ({sent: [], got: []});
  NET.sendInvite = async () => {}; NET.answerInvite = async () => {}; NET.cancelInvite = async () => {}; NET.unfriend = async () => {};
  const HOST = SOLO ? 'u-solohall' : 'u-hallmock';
  NET.hostFor = () => HOST;
  const hallKey = host => 'hall:' + host;
  const readHall = host => get(hallKey(host)) || {};
  NET.hallListen = (host, cb) => {
    const fire = () => cb(readHall(host));
    const on = e => { if (e.data === hallKey(host)) fire(); };
    ch.addEventListener('message', on); setTimeout(fire, 50);
    const t = setInterval(fire, 3000);
    return () => { ch.removeEventListener('message', on); clearInterval(t); };
  };
  NET.hallWrite = async (host, pid, doc) => { const h = readHall(host); h[pid] = JSON.parse(JSON.stringify(doc)); put(hallKey(host), h); };
  NET.hallLeave = async (host, pid) => { const h = readHall(host); delete h[pid]; put(hallKey(host), h); };
  NET.hallPeek = async host => Object.values(readHall(host)).filter(NET.fresh);
  NET.getStyle = async host => { const v = get('style:' + host); return v || null; };
  NET.watchStyle = (host, cb) => { const on = e => { if (e.data === 'style:' + host) cb(get('style:' + host) || null); }; ch.addEventListener('message', on); cb(get('style:' + host) || null); return () => ch.removeEventListener('message', on); };
  NET.setStyle = async st => put('style:' + HOST, st);   // in practice mode everyone shares one hall, so anyone may pick
  NET.friendKids = async f => [{name: f.email.split('@')[0].replace(/^./, c => c.toUpperCase())}];
  NET.sendHallInvite = async (to, inv) => { if (SOLO) return; const l = get('hallinv:' + to) || {}; l[uid] = {uid, ...inv, actAt: Date.now(), at: Date.now()}; put('hallinv:' + to, l); };
  NET.watchHallInvites = cb => { const fire = () => cb(Object.entries(get('hallinv:' + uid) || {}).map(([id, d]) => ({id, ...d}))); const on = e => { if (e.data === 'hallinv:' + uid) fire(); }; ch.addEventListener('message', on); setTimeout(fire, 50); return () => ch.removeEventListener('message', on); };
  NET.clearHallInvite = async id => { const l = get('hallinv:' + uid) || {}; delete l[id]; put('hallinv:' + uid, l); };
  return;
}

/* ---------- The real account (Firebase) ---------- */
let auth = null, db = null;
NET.start = () => new Promise(res => {
  const cfg = window.EV_FIREBASE_CONFIG;
  if (!window.firebase || !cfg) { res(null); return; }
  if (!firebase.apps.length) firebase.initializeApp(cfg);
  auth = firebase.auth(); db = firebase.firestore();
  let done = false;
  auth.onAuthStateChanged(u => {
    NET.user = u ? {uid: u.uid, email: (u.email || '').toLowerCase(), verified: !!u.emailVerified} : null;
    if (!done) { done = true; res(NET.user); }
    else if (window.onNetUser) window.onNetUser(NET.user);
  });
});
NET.signIn = async (email, pass) => { await auth.signInWithEmailAndPassword(email, pass); return NET.user; };
NET.signOut = () => auth.signOut();
NET.resendVerify = () => auth.currentUser && auth.currentUser.sendEmailVerification();
NET.reloadUser = async () => { const u = auth.currentUser; if (!u) return null; await u.reload(); await u.getIdToken(true); NET.user = {uid: u.uid, email: (u.email || '').toLowerCase(), verified: !!u.emailVerified}; return NET.user; };

/* The kids of this family: each EarnVille town is one kid */
NET.kids = async () => {
  const snap = await db.collection('data/users/' + NET.user.uid + '/sync/towns').get();
  return snap.docs.filter(d => !d.id.startsWith('_') && !d.data().deleted && !d.data().archived && d.data().parts)
    .map(d => ({id: d.id, name: String(d.data().name || 'Player').slice(0, 40), parts: d.data().parts, updatedAt: d.data().updatedAt}));
};
/* The person a kid made in EarnVille Town, so they start out looking the same */
const kidLookMemo = {};
NET.kidLook = kid => kidLookMemo[kid.id + ':' + kid.updatedAt] = kidLookMemo[kid.id + ':' + kid.updatedAt] || (async () => {   // read once per visit, all pieces at the same time
  try {
    const parts = await Promise.all(Array.from({length: kid.parts}, (_, i) => db.doc(`data/users/${NET.user.uid}/sync/towns/${kid.id}/parts/${kid.updatedAt}_${i}`).get()));
    if (parts.some(p => !p.exists)) return null;
    const t = JSON.parse(parts.map(p => p.data().d).join(''));
    return {person: t.person || 'boy', look: t.look || null, hlook: t.hlook || null, kid: t.kid || null};
  } catch (e) { console.warn('kid look', e); return null; }
})();
const looksRef = () => db.doc('data/users/' + NET.user.uid + '/hall/looks/all');
NET.hallLooks = async () => { try { const s = await looksRef().get(); return s.exists ? s.data() : {}; } catch (e) { console.warn(e); return {}; } };
NET.saveHallLook = async (kid, look) => { try { await looksRef().set({[kid]: look}, {merge: true}); } catch (e) { console.warn('save look', e); } };

/* Friends: exactly the same invites and friend lines as EarnVille Town */
NET.friends = async () => { const s = await db.collection('friends/' + NET.user.uid + '/with').get(); return s.docs.map(d => ({uid: d.id, email: d.data().email || 'Friend'})); };
NET.invites = async () => {
  const [a, b] = await Promise.all([
    db.collection('invites').where('fromUid', '==', NET.user.uid).get(),
    db.collection('invites').where('toEmail', '==', NET.user.email).where('status', '==', 'pending').get()]);
  return {sent: a.docs.map(d => ({id: d.id, ...d.data()})).sort((x, y) => (y.at || 0) - (x.at || 0)), got: b.docs.map(d => ({id: d.id, ...d.data()}))};
};
NET.sendInvite = to => db.collection('invites').add({fromUid: NET.user.uid, fromEmail: NET.user.email, toEmail: to, status: 'pending', at: Date.now()});
NET.cancelInvite = id => db.collection('invites').doc(id).delete();
async function linkFriend(inv){
  const me = NET.user, other = inv.fromUid === me.uid ? inv.toUid : inv.fromUid, otherEmail = inv.fromUid === me.uid ? inv.toEmail : inv.fromEmail, at = Date.now();
  const line = async (a, b, email) => { const ref = db.collection('friends/' + a + '/with').doc(b); try { await ref.set({invite: inv.id, email, at}); } catch (e) { if (a === me.uid) { try { if ((await ref.get()).exists) return; } catch (e2) {} } throw e; } };
  await line(me.uid, other, otherEmail);
  await line(other, me.uid, me.email).catch(e => { if (!(e && e.code === 'permission-denied')) throw e; });
}
NET.linkFriend = linkFriend;
NET.answerInvite = async (inv, yes) => {
  await NET.reloadUser();
  await db.collection('invites').doc(inv.id).update({status: yes ? 'accepted' : 'declined', toUid: NET.user.uid, answeredAt: Date.now()});
  if (yes) await linkFriend(inv);
};
NET.unfriend = other => Promise.all([db.collection('friends/' + NET.user.uid + '/with').doc(other).delete(), db.collection('friends/' + other + '/with').doc(NET.user.uid).delete()]);

/* The hall: one per family. Friends of that family can come in. */
const hallCol = host => db.collection('live/' + host + '/towns/hall/players');
NET.hostFor = () => NET.user.uid;
NET.hallListen = (host, cb, onErr) => hallCol(host).onSnapshot(snap => { const out = {}; snap.docs.forEach(d => { out[d.id] = d.data(); }); cb(out); }, e => { console.warn('hall', e); onErr && onErr(e); });
NET.hallWrite = (host, pid, doc) => hallCol(host).doc(pid).set(doc);
NET.hallLeave = (host, pid) => hallCol(host).doc(pid).delete().catch(() => {});
NET.getStyle = host => window.EVStyle.get(host);
NET.watchStyle = (host, cb) => window.EVStyle.watch(host, cb);
NET.setStyle = st => window.EVStyle.set(st);
/* 📨 Hall invites: "come to my hall!" goes to the friend's family (they see it in the hall or in EarnVille Town) */
const invCol = fam => db.collection('live/' + fam + '/towns/hallinv/players');
NET.friendKids = async f => { try { const s = await db.collection('data/users/' + f.uid + '/sync/towns').get();
  return s.docs.filter(d => !d.id.startsWith('_') && !d.data().deleted && !d.data().archived && d.data().parts).map(d => ({name: String(d.data().name || 'Player').slice(0, 40)})); } catch (e) { return []; } };
NET.sendHallInvite = (to, inv) => invCol(to).doc(NET.user.uid).set({uid: NET.user.uid, name: String(inv.name || 'A friend').slice(0, 40), act: inv.act, actAt: Date.now(), at: Date.now()});
NET.watchHallInvites = cb => invCol(NET.user.uid).onSnapshot(s => cb(s.docs.map(d => ({id: d.id, ...d.data()}))), e => console.warn('hall invites', e));
NET.clearHallInvite = id => invCol(NET.user.uid).doc(id).delete().catch(() => {});
NET.hallPeek = async host => { try { const s = await hallCol(host).get(); return s.docs.map(d => d.data()).filter(NET.fresh); } catch (e) { return []; } };
})();
