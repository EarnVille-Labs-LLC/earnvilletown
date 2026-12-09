/* Dolci Hall style: each family picks how their hall looks, the Italian club (the default) or the Polish hall.
   Used by both EarnVille Town (the building outside) and the hall itself (inside).

   The choice is kept at live/<family>/towns/hallstyle/players/style, next to the hall's live players,
   so the family and its friends can read it. Only a doc written by the family itself counts. */
(() => {
'use strict';
const S = window.EVStyle = {};
S.DEFAULT = 'italian';
S.STYLES = {
  italian: {name: 'Italian Club', hall: 'Dolci Hall', sign: 'CLUB ITALIANO', icon: '🇮🇹', pic: '/hall/style-italian.png?v=2', blurb: 'Pizza, bocce and tarantella music'},
  polish: {name: 'Polish Hall', hall: 'Dolski Hall', sign: 'DOLSKI HALL', icon: '🇵🇱', pic: '/hall/style-polish.png?v=2', blurb: 'Pierogi, polka music and dancing'}
};
S.valid = st => st === 'italian' || st === 'polish';
S.hallName = st => S.STYLES[S.valid(st) ? st : S.DEFAULT].hall;
const db = () => firebase.firestore();
const ref = host => db().doc('live/' + host + '/towns/hallstyle/players/style');
const read = (d, host) => d && d.uid === host && d.look && S.valid(d.look.style) ? d.look.style : null;
const cacheKey = host => 'evhall-style:' + host;
/* the last style seen for a family on this device, so the right look shows before the internet answers */
S.cached = host => { try { const v = localStorage.getItem(cacheKey(host)); return S.valid(v) ? v : null; } catch (e) { return null; } };
const remember = (host, st) => { try { if (st) localStorage.setItem(cacheKey(host), st); } catch (e) {} };
/* null: never picked. undefined: couldn't check (offline) */
S.get = async host => { try { const s = await ref(host).get(); const st = s.exists ? read(s.data(), host) : null; remember(host, st); return st; } catch (e) { return undefined; } };
S.watch = (host, cb) => { try { return ref(host).onSnapshot(s => { const st = s.exists ? read(s.data(), host) : null; remember(host, st); cb(st); }, () => {}); } catch (e) { return () => {}; } };
S.set = async st => {
  const u = firebase.auth().currentUser; if (!u || !S.valid(st)) return;
  remember(u.uid, st);
  await ref(u.uid).set({uid: u.uid, name: 'Dolci Hall', role: 'style', look: {style: st}, at: Date.now()});
};
})();
