/* Dolci Hall: more table games (Four in a Row, Crazy Eights, Go Fish, War, Superhero Match, Bingo; Trivia and Bocce are kept only so old tables still open).
   Same rules as hall/games.js: each game is plain data (st) passed around the table; whoever moves writes the next st.
   The table's driver (the first real person) moves the computer players and runs the timers through bot() and between(). */
(() => {
'use strict';
const G = window.GAMES, esc = window.esc, cardHTML = window.cardHTML;
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const seatName = (st, i) => st.seats[i] ? st.seats[i].name : 'Open seat';
const isBot = (st, i) => !!(st.seats[i] && st.seats[i].bot);
const lvlOf = (st, i) => (st.seats[i] && st.seats[i].lvl != null) ? st.seats[i].lvl : 1;
const pn = (st, i) => esc(seatName(st, i));
const seated = st => st.seats.map((s, i) => s ? i : -1).filter(i => i >= 0);
const RANKS = '23456789TJQKA', SUITS = 'shdc', SUIT = {s: '♠', h: '♥', d: '♦', c: '♣'}, SUITNAME = {s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs'};
const RNAME = {T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace'}, RPLURAL = r => (RNAME[r] || r) + (r === '6' ? 'es' : 's');
const newDeck = () => shuffle([...RANKS].flatMap(r => [...SUITS].map(s => r + s)));
const csv = a => a.join(','), uncsv = s => s ? s.split(',').filter(Boolean) : [];
const hand = (st, i) => uncsv(st.hands[i]), setHand = (st, i, h) => { st.hands[i] = csv(h); };
const sortHand = h => h.slice().sort((a, b) => RANKS.indexOf(a[0]) - RANKS.indexOf(b[0]) || SUITS.indexOf(a[1]) - SUITS.indexOf(b[1]));
const nextIn = (st, i) => { const o = st.order, k = o.indexOf(i); return o[(k + 1) % o.length]; };
const bestSeats = (st, score) => { const top = Math.max(...st.order.map(i => score[i] || 0)); return st.order.filter(i => (score[i] || 0) === top); };
const winText = (st, me, what) => { const w = st.winners || []; if (!w.length) return '🤝 Nobody won this time.';
  if (w.length > 1) return w.includes(me) ? `🤝 You tied for the win${what ? ' with ' + what : ''}!` : `🤝 It's a tie: ${w.map(i => pn(st, i)).join(' and ')}!`;
  return w[0] === me ? `🏆 You win${what ? ' with ' + what : ''}!` : `🎉 ${pn(st, w[0])} wins${what ? ' with ' + what : ''}!`; };
const waitMsg = (st, ts, me, verb = 'Your turn!') => ts === me ? `👉 ${verb}` : isBot(st, ts) ? `🤔 ${pn(st, ts)} is thinking…` : `⏳ Waiting for ${pn(st, ts)}…`;
const timer = (at, limit) => `<div class="ptimer" data-turnat="${at}" data-limit="${limit}" data-mine="0"><i></i><span>⏱️ <b>${Math.ceil(limit / 1000)}</b> seconds</span></div>`;
const others = (st, me, fn) => `<div class="g2others">${st.order.filter(i => i !== me).map(i => `<div class="g2op${st.turnSeat === i ? ' on' : ''}"><b>${st.seats[i] && st.seats[i].bot ? (st.seats[i].face || '🤖') : '🧒'} ${pn(st, i)}</b>${fn(i)}</div>`).join('')}</div>`;
const twoLeave = (s, seat) => { s.winners = [1 - seat]; s.phase = 'over'; };
const botLeave = (s, seat, nm) => { if (s.phase === 'play') s.seats[seat] = {bot: true, lvl: 1, face: '🤖', name: 'Bot for ' + nm}; else s.seats[seat] = null; };

/* ======================= CONNECT FOUR ======================= */
const C4W = 7, C4H = 6;
const c4Drop = (b, c) => { for (let r = C4H - 1; r >= 0; r--) if (b[r * C4W + c] === '.') return r * C4W + c; return -1; };
function c4Win(b){
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < C4H; r++) for (let c = 0; c < C4W; c++) { const v = b[r * C4W + c]; if (v === '.') continue;
    for (const [dr, dc] of dirs) { const line = []; for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= C4H || cc < 0 || cc >= C4W || b[rr * C4W + cc] !== v) break; line.push(rr * C4W + cc); }
      if (line.length === 4) return {w: v, line}; } }
  return b.includes('.') ? null : {w: 'd', line: []};
}
const c4Put = (b, i, v) => b.slice(0, i) + v + b.slice(i + 1);
function c4Score(b, me){
  const them = me === 'r' ? 'y' : 'r'; let s = 0;
  for (let r = 0; r < C4H; r++) if (b[r * C4W + 3] === me) s += 3;
  const lines = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < C4H; r++) for (let c = 0; c < C4W; c++) for (const [dr, dc] of lines) {
    const er = r + dr * 3, ec = c + dc * 3; if (er < 0 || er >= C4H || ec < 0 || ec >= C4W) continue;
    let m = 0, t = 0; for (let k = 0; k < 4; k++) { const v = b[(r + dr * k) * C4W + c + dc * k]; if (v === me) m++; else if (v === them) t++; }
    if (m && !t) s += m === 3 ? 6 : m === 2 ? 2 : 0; if (t && !m) s -= t === 3 ? 8 : t === 2 ? 2 : 0;
  }
  return s;
}
function c4Search(b, turn, me, depth, alpha, beta){
  const w = c4Win(b); if (w) return w.w === 'd' ? 0 : w.w === me ? 10000 + depth : -10000 - depth;
  if (!depth) return c4Score(b, me);
  const order = [3, 2, 4, 1, 5, 0, 6], nxt = turn === 'r' ? 'y' : 'r';
  if (turn === me) { let v = -1e9; for (const c of order) { const i = c4Drop(b, c); if (i < 0) continue; v = Math.max(v, c4Search(c4Put(b, i, turn), nxt, me, depth - 1, alpha, beta)); alpha = Math.max(alpha, v); if (alpha >= beta) break; } return v; }
  let v = 1e9; for (const c of order) { const i = c4Drop(b, c); if (i < 0) continue; v = Math.min(v, c4Search(c4Put(b, i, turn), nxt, me, depth - 1, alpha, beta)); beta = Math.min(beta, v); if (alpha >= beta) break; } return v;
}
function c4Bot(b, me, lvl){
  const cols = [0, 1, 2, 3, 4, 5, 6].filter(c => c4Drop(b, c) >= 0), them = me === 'r' ? 'y' : 'r';
  if (!cols.length) return -1;
  if (lvl === 0 && rnd(2)) return cols[rnd(cols.length)];
  for (const v of [me, them]) for (const c of cols) { const w = c4Win(c4Put(b, c4Drop(b, c), v)); if (w && w.w === v) return c; }   // win, else block
  if (lvl === 0) return cols[rnd(cols.length)];
  const depth = lvl === 1 ? 2 : 5; let best = cols[0], bv = -1e10;
  for (const c of [3, 2, 4, 1, 5, 0, 6].filter(x => cols.includes(x))) { const v = c4Search(c4Put(b, c4Drop(b, c), me), them, me, depth, -1e9, 1e9) + rnd(3); if (v > bv) { bv = v; best = c; } }
  return best;
}
function c4Play(s, c){
  const i = c4Drop(s.b, c); if (i < 0 || s.win) return;
  s.b = c4Put(s.b, i, s.turn); s.last = i;
  const w = c4Win(s.b);
  if (w) { s.win = w.w; s.line = w.line; s.phase = 'over'; s.winners = w.w === 'd' ? [] : [w.w === 'r' ? 0 : 1]; } else s.turn = s.turn === 'r' ? 'y' : 'r';
}
G.four = {
  name: 'Four in a Row', icon: '🔵', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Drop discs. Get 4 in a row to win.',
  init(){ return {b: '.'.repeat(C4W * C4H), turn: 'r', last: -1, win: '', line: []}; },
  turnSeat(st){ return st.phase !== 'play' ? -1 : st.turn === 'r' ? 0 : 1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    if (st.win === 'd') return '🤝 The board is full. It\'s a tie!';
    if (st.phase === 'over') return winText(st, me, st.win ? '4 in a row' : '');
    const ts = this.turnSeat(st); return waitMsg(st, ts, me, `Your turn! Tap a column to drop your ${me === 0 ? '🔴 red' : '🟡 yellow'} disc.`);
  },
  view(st, me){
    const my = me >= 0 && this.turnSeat(st) === me;
    let h = `<div class="c4board${my ? ' can' : ''}">`;
    for (let i = 0; i < C4W * C4H; i++) { const v = st.b[i]; h += `<button type="button" data-c="${i % C4W}" aria-label="column ${i % C4W + 1}" class="${st.line && st.line.includes(i) ? 'won' : ''}${st.last === i ? ' last' : ''}">${v === '.' ? '' : `<i class="d${v}"></i>`}</button>`; }
    if (st.line && st.line.length === 4) {   // ✏️ a line through the winning four
      const W = 414, cw = (W - 6 * 5) / 7, H = C4H * cw + (C4H - 1) * 5, at = i => [(i % C4W) * (cw + 5) + cw / 2, Math.floor(i / C4W) * (cw + 5) + cw / 2];
      const [x1, y1] = at(st.line[0]), [x2, y2] = at(st.line[3]), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ex = dx / L * cw * .42, ey = dy / L * cw * .42;
      h += `<svg class="c4line" viewBox="0 0 ${W} ${H.toFixed(1)}" preserveAspectRatio="none">${(() => { const xy = `x1="${(x1 - ex).toFixed(1)}" y1="${(y1 - ey).toFixed(1)}" x2="${(x2 + ex).toFixed(1)}" y2="${(y2 + ey).toFixed(1)}"`;
        return `<defs><linearGradient id="c4rb" gradientUnits="userSpaceOnUse" ${xy}><stop offset="0" stop-color="#ff3b6b"/><stop offset=".25" stop-color="#ff9f1a"/><stop offset=".5" stop-color="#2fd06b"/><stop offset=".75" stop-color="#2fa8ff"/><stop offset="1" stop-color="#a34fff"/></linearGradient></defs><line class="c4out" ${xy}/><line class="c4rb" ${xy}/>`; })()}</svg>`;   // 🌈 a rainbow line with a white edge
    }
    return h + `</div><p class="ckcount">🔴 ${pn(st, 0)} · 🟡 ${pn(st, 1)}</p>`;
  },
  click(st, me, ui, el){
    if (el.dataset.c == null || st.phase !== 'play') return null;
    if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    const c = +el.dataset.c; if (c4Drop(st.b, c) < 0) { ui.toast('That column is full. Pick another one!'); return null; }
    return s => c4Play(s, c);
  },
  bot(st, seat){ const c = c4Bot(st.b, st.turn, lvlOf(st, seat)); return c < 0 ? null : s => c4Play(s, c); },
  leave: twoLeave
};

/* ======================= CRAZY EIGHTS ======================= */
const e8Top = st => st.pile[st.pile.length - 1];
const e8Ok = (st, cd) => cd[0] === '8' || cd[1] === st.suit || cd[0] === e8Top(st)[0];
function e8Refill(s){ if (s.deck.length) return; const top = s.pile.pop(); s.deck = shuffle(s.pile); s.pile = [top]; }
function e8Next(s){ s.turnSeat = nextIn(s, s.turnSeat); s.drawn = false; }
function e8Play(s, seat, cd, suit){
  const h = hand(s, seat), k = h.indexOf(cd); if (k < 0 || s.turnSeat !== seat || !e8Ok(s, cd)) return;
  h.splice(k, 1); setHand(s, seat, h); s.pile.push(cd); s.suit = cd[0] === '8' ? (suit || cd[1]) : cd[1];
  s.note = cd[0] === '8' ? `${seatName(s, seat)} played a crazy 8 and picked ${SUIT[s.suit]} ${SUITNAME[s.suit]}!` : `${seatName(s, seat)} played ${RNAME[cd[0]] || cd[0]}${SUIT[cd[1]]}.`;
  if (!h.length) { s.winners = [seat]; s.phase = 'over'; return; }
  if (h.length === 1) s.note += ' Last card!';
  e8Next(s);
}
function e8Draw(s, seat){
  if (s.turnSeat !== seat || s.drawn) return;
  e8Refill(s);
  if (!s.deck.length) { s.note = `${seatName(s, seat)} couldn't draw (no cards left) and passed.`; e8Next(s); return; }
  const cd = s.deck.pop(), h = hand(s, seat); h.push(cd); setHand(s, seat, h);
  if (e8Ok(s, cd)) { s.drawn = cd; s.note = `${seatName(s, seat)} drew a card.`; }
  else { s.note = `${seatName(s, seat)} drew a card and passed.`; e8Next(s); }
}
G.eights = {
  name: 'Crazy Eights', icon: '🎴', min: 2, max: 4, bots: true, noLate: true, prefer: 'round', blurb: 'Match the suit or number. 8s are wild! First to play all their cards wins.',
  init(){ return {hands: [], deck: [], pile: [], suit: 's', order: [], turnSeat: -1, drawn: false, note: ''}; },
  start(s){
    s.order = seated(s); const d = newDeck(), n = s.order.length === 2 ? 7 : 5;
    s.hands = s.seats.map(() => ''); for (const i of s.order) setHand(s, i, d.splice(0, n));
    let k = d.findIndex(cd => cd[0] !== '8'); const top = d.splice(k, 1)[0];
    s.deck = d; s.pile = [top]; s.suit = top[1]; s.turnSeat = s.order[0]; s.drawn = false; s.note = 'Match the suit or the number. 8s are wild!';
  },
  turnSeat(st){ return st.phase === 'play' ? st.turnSeat : -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for players…';
    if (st.phase === 'over') return winText(st, me, 'no cards left');
    const ts = st.turnSeat; if (ts !== me) return waitMsg(st, ts, me);
    return st.drawn ? '👉 You can play the card you drew, or pass.' : hand(st, me).some(cd => e8Ok(st, cd)) ? `👉 Your turn! Play a ${SUIT[st.suit]} ${SUITNAME[st.suit].replace(/s$/, '')}, a ${RNAME[e8Top(st)[0]] || e8Top(st)[0]}, or an 8.` : '👉 No card fits. Tap Draw.';
  },
  view(st, me, ui){
    const my = me >= 0 && st.turnSeat === me, top = e8Top(st);
    let h = others(st, me, i => `<small>${hand(st, i).length} cards</small>`);
    h += `<div class="g2mid"><div class="g2stack"><span class="card back"></span><small>${st.deck.length} left</small></div>${cardHTML(top, 'big')}<div class="g2suit ${st.suit === 'h' || st.suit === 'd' ? 'red' : ''}"><small>Play</small><b>${SUIT[st.suit]}</b><small>${SUITNAME[st.suit]}</small></div></div>`;
    if (st.note) h += `<p class="g2note">${esc(st.note)}</p>`;
    if (me >= 0) {
      if (ui.e8pick && my) h += `<div class="g2suits"><b>🎱 Crazy 8! Pick the new suit:</b>${[...SUITS].map(su => `<button type="button" data-suit="${su}" class="${su === 'h' || su === 'd' ? 'red' : ''}">${SUIT[su]} ${SUITNAME[su]}</button>`).join('')}</div>`;
      h += `<div class="hand g2hand">${sortHand(hand(st, me)).map(cd => cardHTML(cd, my && e8Ok(st, cd) && (!st.drawn || st.drawn === cd) ? 'can' : my ? 'dim' : '', `data-cd="${cd}" role="button" tabindex="0"`)).join('')}</div>`;
      if (my) h += `<div class="btns">${st.drawn ? '<button type="button" data-g2="pass">⏭️ Pass</button>' : '<button type="button" class="go" data-g2="draw">🂠 Draw a card</button>'}</div>`;
    }
    return h;
  },
  click(st, me, ui, el){
    if (st.phase !== 'play' || st.turnSeat !== me) { if (el.dataset.cd || el.dataset.g2) ui.toast('Wait for your turn!'); return null; }
    if (el.dataset.suit && ui.e8pick) { const cd = ui.e8pick, su = el.dataset.suit; ui.e8pick = null; return s => e8Play(s, me, cd, su); }
    if (el.dataset.g2 === 'draw') return s => e8Draw(s, me);
    if (el.dataset.g2 === 'pass') { if (!st.drawn) return null; return s => { if (s.turnSeat === me) { s.note = `${seatName(s, me)} passed.`; e8Next(s); } }; }
    const cd = el.dataset.cd; if (!cd) return null;
    if (st.drawn && st.drawn !== cd) { ui.toast('You can only play the card you just drew, or pass.'); return null; }
    if (!e8Ok(st, cd)) { ui.toast(`That doesn't match. Play ${SUIT[st.suit]}, a ${RNAME[e8Top(st)[0]] || e8Top(st)[0]}, or an 8.`); return null; }
    if (cd[0] === '8') { ui.e8pick = cd; ui.redraw(); return null; }
    return s => e8Play(s, me, cd);
  },
  bot(st, seat){
    const h = hand(st, seat), lvl = lvlOf(st, seat);
    let ok = h.filter(cd => e8Ok(st, cd) && (!st.drawn || cd === st.drawn));
    if (!ok.length) return st.drawn ? s => { s.note = `${seatName(s, seat)} passed.`; e8Next(s); } : s => e8Draw(s, seat);
    const most = () => { const n = {}; for (const cd of h) if (cd[0] !== '8') n[cd[1]] = (n[cd[1]] || 0) + 1; return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || st.suit; };
    let pick = lvl === 0 ? ok[rnd(ok.length)] : (ok.find(cd => cd[0] !== '8' && cd[1] === most()) || ok.find(cd => cd[0] !== '8') || ok[0]);
    return s => e8Play(s, seat, pick, most());
  },
  leave: botLeave
};

/* ======================= GO FISH ======================= */
function fishBooks(s, i){
  const h = hand(s, i), n = {}; for (const cd of h) n[cd[0]] = (n[cd[0]] || 0) + 1;
  for (const r of Object.keys(n)) if (n[r] === 4) { setHand(s, i, hand(s, i).filter(cd => cd[0] !== r)); s.books[i] = (s.books[i] || '') + r; s.note += ` ${seatName(s, i)} made a book of 4 ${RPLURAL(r)}! 📚`; }
}
function fishEnd(s){ return s.order.reduce((n, i) => n + (s.books[i] || '').length, 0) === 13; }
function fishTurnStart(s){   // whoever's turn it is needs cards: draw one, or skip them
  for (let k = 0; k < s.order.length; k++) {
    if (fishEnd(s)) { s.phase = 'over'; s.winners = bestSeats(s, Object.fromEntries(s.order.map(i => [i, (s.books[i] || '').length]))); return; }
    const i = s.turnSeat; if (hand(s, i).length) return;
    if (s.deck.length) { const h = hand(s, i); h.push(s.deck.pop()); setHand(s, i, h); fishBooks(s, i); if (hand(s, i).length) return; }
    s.turnSeat = nextIn(s, i);
  }
  s.phase = 'over'; s.winners = bestSeats(s, Object.fromEntries(s.order.map(i => [i, (s.books[i] || '').length])));
}
function fishAsk(s, seat, target, r){
  if (s.turnSeat !== seat || target === seat || !hand(s, seat).some(cd => cd[0] === r)) return;
  const th = hand(s, target), got = th.filter(cd => cd[0] === r);
  s.asked = s.asked || {}; s.asked[seat] = (s.asked[seat] || '').replace(r, '') + r;   // computer players remember who asked for what
  if (got.length) {
    setHand(s, target, th.filter(cd => cd[0] !== r)); setHand(s, seat, hand(s, seat).concat(got));
    s.note = `${seatName(s, seat)} asked ${seatName(s, target)} for ${RPLURAL(r)} and got ${got.length === 1 ? 'one' : got.length}! Go again.`;
    fishBooks(s, seat); fishTurnStart(s); return;
  }
  s.note = `${seatName(s, seat)} asked ${seatName(s, target)} for ${RPLURAL(r)}. Go fish! 🎣`;
  if (s.deck.length) { const cd = s.deck.pop(); setHand(s, seat, hand(s, seat).concat([cd]));
    if (cd[0] === r) { s.note += ` They fished up a ${RNAME[r] || r}! Go again.`; fishBooks(s, seat); fishTurnStart(s); return; }
    fishBooks(s, seat); }
  s.turnSeat = nextIn(s, seat); fishTurnStart(s);
}
G.fish = {
  name: 'Go Fish', icon: '🎣', min: 2, max: 4, bots: true, noLate: true, prefer: 'round', blurb: 'Ask for cards to make books of 4. Most books wins.',
  init(){ return {hands: [], deck: [], books: [], order: [], turnSeat: -1, note: ''}; },
  start(s){
    s.order = seated(s); const d = newDeck(), n = s.order.length === 4 ? 5 : 7;
    s.hands = s.seats.map(() => ''); s.books = s.seats.map(() => ''); for (const i of s.order) setHand(s, i, d.splice(0, n));
    s.deck = d; s.turnSeat = s.order[0]; s.note = '';
    for (const i of s.order) fishBooks(s, i);
    if (!s.note) s.note = 'Pick a card from your hand, then pick who to ask.';
    fishTurnStart(s);
  },
  turnSeat(st){ return st.phase === 'play' ? st.turnSeat : -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for players…';
    if (st.phase === 'over') { const w = st.winners || []; return winText(st, me, w.length === 1 ? `${(st.books[w[0]] || '').length} books` : ''); }
    return waitMsg(st, st.turnSeat, me, 'Your turn! Tap a card, then who to ask.');
  },
  view(st, me, ui){
    const my = me >= 0 && st.turnSeat === me, bk = i => [...(st.books[i] || '')].map(r => RNAME[r] ? RNAME[r][0] === '1' ? '10' : RNAME[r][0] : r).join(' ');
    let h = others(st, me, i => `<small>${hand(st, i).length} cards · 📚 ${(st.books[i] || '').length}</small>${my && ui.fishR ? `<button type="button" class="go" data-ask="${i}">Ask for ${RPLURAL(ui.fishR)}</button>` : ''}`);
    h += `<div class="g2mid"><div class="g2stack"><span class="card back"></span><small>🌊 ${st.deck.length} in the pond</small></div></div>`;
    if (st.note) h += `<p class="g2note">${esc(st.note)}</p>`;
    if (me >= 0) {
      h += `<p class="g2books">📚 Your books: <b>${(st.books[me] || '').length}</b> ${bk(me) ? `<small>(${bk(me)})</small>` : ''}</p>`;
      h += `<div class="hand g2hand">${sortHand(hand(st, me)).map(cd => cardHTML(cd, my ? (ui.fishR === cd[0] ? 'can sel' : 'can') : '', `data-cd="${cd}" role="button" tabindex="0"`)).join('')}</div>`;
      if (my && ui.fishR) h += `<p class="gnote">Now tap <b>Ask for ${RPLURAL(ui.fishR)}</b> next to a player above.</p>`;
    }
    return h;
  },
  click(st, me, ui, el){
    if (st.phase !== 'play') return null;
    if (st.turnSeat !== me) { if (el.dataset.cd || el.dataset.ask) ui.toast('Wait for your turn!'); return null; }
    if (el.dataset.cd) { const r = el.dataset.cd[0]; ui.fishR = ui.fishR === r ? null : r;
      const opp = st.order.filter(i => i !== me); if (ui.fishR && opp.length === 1) { const t = opp[0]; ui.fishR = null; return s => fishAsk(s, me, t, r); }
      ui.redraw(); return null; }
    if (el.dataset.ask && ui.fishR) { const t = +el.dataset.ask, r = ui.fishR; ui.fishR = null; return s => fishAsk(s, me, t, r); }
    return null;
  },
  bot(st, seat){
    const h = hand(st, seat), lvl = lvlOf(st, seat), opp = st.order.filter(i => i !== seat && hand(st, i).length);
    if (!h.length || !opp.length) return s => { s.turnSeat = nextIn(s, seat); fishTurnStart(s); };
    const n = {}; for (const cd of h) n[cd[0]] = (n[cd[0]] || 0) + 1;
    let r = lvl === 0 ? h[rnd(h.length)][0] : Object.keys(n).sort((a, b) => n[b] - n[a])[0], t = opp[rnd(opp.length)];
    if (lvl >= 1) for (const i of opp) { const a = (st.asked || {})[i] || ''; const hit = [...a].find(x => n[x]); if (hit && (lvl === 2 || rnd(2))) { r = hit; t = i; break; } }   // someone asked for a card I have: they're holding that number
    return s => fishAsk(s, seat, t, r);
  },
  leave: botLeave
};

/* ======================= WAR ======================= */
const WAR_ROUNDS = 30;
const warVal = cd => RANKS.indexOf(cd[0]);
function warFlip(s, seat){
  if (s.phase !== 'play') return;
  if (s.flip[0] && s.flip[1]) { s.flip = [false, false]; s.up = ['', '']; s.res = ''; }
  if (s.flip[seat]) return;
  const d = uncsv(s.d[seat]);
  if (!d.length) { s.winners = [1 - seat]; s.phase = 'over'; s.res = `${seatName(s, seat)} ran out of cards!`; return; }
  s.up[seat] = d.shift(); s.d[seat] = csv(d); s.flip[seat] = true;
  if (!(s.flip[0] && s.flip[1])) return;
  const a = warVal(s.up[0]), b = warVal(s.up[1]); s.pot = s.pot.concat([s.up[0], s.up[1]]);
  if (a === b) {   // WAR: each puts up to 3 cards face down, then flips again
    for (const i of [0, 1]) { const dd = uncsv(s.d[i]); const k = Math.min(3, Math.max(0, dd.length - 1)); s.pot = s.pot.concat(dd.splice(0, k)); s.d[i] = csv(dd); }
    s.res = `⚔️ It's WAR! ${s.pot.length} cards are waiting. Flip again!`; s.war = (s.war || 0) + 1;
    s.flip = [false, false]; s.keep = [s.up[0], s.up[1]]; return;
  }
  const w = a > b ? 0 : 1; s.d[w] = csv(uncsv(s.d[w]).concat(shuffle(s.pot))); s.res = `${seatName(s, w)} wins ${s.pot.length} cards!`; s.pot = []; s.keep = null; s.round++;
  const n0 = uncsv(s.d[0]).length, n1 = uncsv(s.d[1]).length;
  if (!n0 || !n1) { s.winners = [n0 ? 0 : 1]; s.phase = 'over'; }
  else if (s.round >= WAR_ROUNDS) { s.winners = n0 === n1 ? [0, 1] : [n0 > n1 ? 0 : 1]; s.phase = 'over'; s.res += ` That was round ${WAR_ROUNDS}: whoever has the most cards wins.`; }
}
G.war = {
  name: 'War', icon: '⚔️', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Flip cards. The higher card takes both!',
  init(){ return {d: ['', ''], up: ['', ''], flip: [false, false], pot: [], res: '', round: 0}; },
  start(s){ const d = newDeck(); s.d = [csv(d.slice(0, 26)), csv(d.slice(26))]; },
  turnSeat(st){ if (st.phase !== 'play') return -1; if (st.flip[0] && st.flip[1]) return 0; return st.flip[0] ? 1 : 0; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    if (st.phase === 'over') return winText(st, me, 'the most cards');
    return waitMsg(st, this.turnSeat(st), me, 'Your turn! Flip your card.');
  },
  view(st, me){
    const my = me >= 0 && this.turnSeat(st) === me, side = i => `<div class="warside"><b>${i === me ? 'You' : pn(st, i)}</b><div class="g2stack"><span class="card back"></span><small>${uncsv(st.d[i]).length} cards</small></div>${st.up[i] ? cardHTML(st.up[i], 'big') : st.keep && st.keep[i] ? cardHTML(st.keep[i], 'big dim') : '<span class="card empty"></span>'}</div>`;
    let h = `<div class="warboard">${side(me === 1 ? 1 : 0)}<div class="warvs">VS</div>${side(me === 1 ? 0 : 1)}</div>`;
    if (st.res) h += `<p class="g2note">${esc(st.res)}</p>`;
    if (st.pot.length) h += `<p class="gnote">🃏 ${st.pot.length} cards in the middle</p>`;
    h += `<p class="gnote">Round ${Math.min(st.round + 1, WAR_ROUNDS)} of ${WAR_ROUNDS}</p>`;
    if (my) h += '<div class="btns"><button type="button" class="go big" data-g2="flip">🃏 Flip my card</button></div>';
    return h;
  },
  click(st, me, ui, el){
    if (el.dataset.g2 !== 'flip' || st.phase !== 'play') return null;
    if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    return s => warFlip(s, me);
  },
  bot(st, seat){ return s => warFlip(s, seat); },
  leave: twoLeave
};

/* ======================= SUPERHERO MATCH (memory) =======================
   Made-up EarnVille superheroes (nobody from comics or movies). Find each hero's twin card. */
const MM = [
  {k: 'piggy', n: 'Piggy Power', suit: '#e5487f', cape: '#ffd34d', mask: '#8a1f4a', e: '🐷', skin: '#f2c9a0', hair: '#6b3f22'},
  {k: 'turtle', n: 'Thunder Turtle', suit: '#1f9a5a', cape: '#2f6fd0', mask: '#0f5a33', e: '⚡', skin: '#c68c5a', hair: '#1f1f1f'},
  {k: 'zippy', n: 'Zippy Zebra', suit: '#2b2f36', cape: '#e5372a', mask: '#4a4f57', e: '💨', skin: '#e0b48a', hair: '#c9a050'},
  {k: 'bubble', n: 'Bubble Blaze', suit: '#7b4bd0', cape: '#4fd1e0', mask: '#3d1f80', e: '🫧', skin: '#f7d7b8', hair: '#e8762c'},
  {k: 'rocket', n: 'Rocket Rosa', suit: '#e5372a', cape: '#2b3a55', mask: '#ffd34d', e: '🚀', skin: '#8d5a36', hair: '#1f1f1f'},
  {k: 'maple', n: 'Maple Mighty', suit: '#ef6c2f', cape: '#7a3d12', mask: '#5a2a08', e: '🍁', skin: '#f2c9a0', hair: '#a0522d'},
  {k: 'sunny', n: 'Sunny Sparks', suit: '#f4b400', cape: '#e5372a', mask: '#b37a00', e: '☀️', skin: '#e0b48a', hair: '#3a2a1a'},
  {k: 'frosty', n: 'Frosty Fox', suit: '#5fb4e8', cape: '#ffffff', mask: '#1f5f8a', e: '❄️', skin: '#f7d7b8', hair: '#e8d8b0'}];
const mmInfo = k => MM.find(m => m.k === k);
/* each hero has their own body shape, so every pair looks different at a glance (not just a new color) */
function heroSVG(m){
  const eyes = (x1, x2, y, c = '#fff') => `<circle cx="${x1}" cy="${y}" r="1.7" fill="${c}"/><circle cx="${x2}" cy="${y}" r="1.7" fill="${c}"/>`;
  const smile = (x, y, w = 4) => `<path d="M${x - w} ${y} Q${x} ${y + 3} ${x + w} ${y}" stroke="#5a2a1a" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  const badge = (x, y, r = 5.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${m.mask}" stroke-width="1.4"/><text x="${x}" y="${y + 2.6}" font-size="${r * 1.25}" text-anchor="middle">${m.e}</text>`;
  const body = {
    piggy: () => `<path d="M14 30 L6 64 Q30 70 54 64 L46 30 Z" fill="${m.cape}"/>
      <ellipse cx="30" cy="44" rx="17" ry="15" fill="${m.suit}"/><rect x="18" y="55" width="7" height="10" rx="3" fill="${m.suit}"/><rect x="35" y="55" width="7" height="10" rx="3" fill="${m.suit}"/>
      <circle cx="30" cy="20" r="13" fill="#f7b3c8"/><path d="M19 11 L17 3 L25 9 Z M41 11 L43 3 L35 9 Z" fill="#f08fb0"/>
      <rect x="18" y="15" width="24" height="5.5" rx="2.7" fill="${m.mask}"/>${eyes(24, 36, 17.7)}<ellipse cx="30" cy="25" rx="5.5" ry="4" fill="#f08fb0"/><circle cx="28" cy="25" r="1" fill="#8a1f4a"/><circle cx="32" cy="25" r="1" fill="#8a1f4a"/>${badge(30, 45, 6)}`,
    turtle: () => `<ellipse cx="30" cy="44" rx="22" ry="17" fill="#2c7a46"/><path d="M14 44 Q30 22 46 44 Q30 60 14 44Z" fill="${m.suit}" stroke="#0f5a33" stroke-width="1.5"/>
      <path d="M22 40 L30 34 L38 40 L34 50 L26 50Z" fill="none" stroke="#0f5a33" stroke-width="1.3"/>
      <ellipse cx="14" cy="60" rx="6" ry="4" fill="#7cc864"/><ellipse cx="46" cy="60" rx="6" ry="4" fill="#7cc864"/>
      <path d="M6 30 L16 32 L11 38 L20 39" stroke="${m.cape}" stroke-width="3" fill="none" stroke-linejoin="round"/>
      <ellipse cx="30" cy="20" rx="12" ry="10" fill="#7cc864"/><rect x="19" y="15" width="22" height="5" rx="2.5" fill="${m.mask}"/>${eyes(25, 35, 17.5)}${smile(30, 23)}<text x="30" y="48" font-size="9" text-anchor="middle">${m.e}</text>`,
    zippy: () => `<path d="M20 22 L12 66 L30 60 L48 66 L40 22 Z" fill="${m.cape}"/>
      <rect x="22" y="24" width="16" height="26" rx="4" fill="#fff"/><path d="M22 29 h16 M22 35 h16 M22 41 h16 M22 47 h16" stroke="${m.suit}" stroke-width="2.6"/>
      <rect x="23" y="48" width="5" height="17" rx="2" fill="#fff" stroke="${m.suit}"/><rect x="32" y="48" width="5" height="17" rx="2" fill="#fff" stroke="${m.suit}"/>
      <ellipse cx="30" cy="13" rx="7" ry="10" fill="#fff" stroke="${m.suit}" stroke-width="1.2"/><path d="M27 4 v18 M33 4 v18" stroke="${m.suit}" stroke-width="1.6"/>
      <path d="M24 5 L22 -1 L27 3 Z M36 5 L38 -1 L33 3 Z" fill="${m.suit}"/><path d="M30 2 Q36 6 31 10" stroke="${m.suit}" stroke-width="3" fill="none"/>
      <rect x="22.5" y="9.5" width="15" height="4.5" rx="2.2" fill="${m.mask}"/>${eyes(26.5, 33.5, 11.7)}<ellipse cx="30" cy="19.5" rx="4" ry="2.6" fill="#d9d9d9"/>${badge(30, 37, 4.8)}`,
    bubble: () => `<circle cx="30" cy="22" r="17" fill="#bff0f7" opacity=".6" stroke="${m.cape}" stroke-width="1.5"/><path d="M19 13 Q23 8 28 8" stroke="#fff" stroke-width="2" fill="none"/>
      <path d="M17 38 Q30 30 43 38 L47 62 Q30 68 13 62 Z" fill="${m.cape}" opacity=".9"/><circle cx="30" cy="48" r="12" fill="${m.suit}"/>
      <rect x="22" y="57" width="6" height="9" rx="3" fill="${m.suit}"/><rect x="32" y="57" width="6" height="9" rx="3" fill="${m.suit}"/>
      <circle cx="30" cy="22" r="10" fill="${m.skin}"/><path d="M20 20 Q30 8 40 20 Q35 13 30 13 Q25 13 20 20Z" fill="${m.hair}"/>
      <rect x="21" y="19" width="18" height="5" rx="2.5" fill="${m.mask}"/>${eyes(26, 34, 21.5)}${smile(30, 27, 3.5)}${badge(30, 48, 5)}
      <circle cx="8" cy="20" r="3" fill="none" stroke="${m.cape}"/><circle cx="52" cy="14" r="4" fill="none" stroke="${m.cape}"/><circle cx="50" cy="30" r="2" fill="none" stroke="${m.cape}"/>`,
    rocket: () => `<rect x="38" y="28" width="9" height="22" rx="4" fill="#9aa4b0"/><path d="M38 50 L42.5 62 L47 50 Z" fill="#ffb020"/><path d="M40 50 L42.5 57 L45 50 Z" fill="#ffe27a"/>
      <path d="M24 24 L16 56 L28 52 Z" fill="${m.cape}"/>
      <path d="M24 24 h12 l2 26 h-16 Z" fill="${m.suit}"/><rect x="24" y="49" width="5" height="16" rx="2" fill="${m.suit}"/><rect x="31" y="49" width="5" height="16" rx="2" fill="${m.suit}"/>
      <path d="M36 28 L46 20" stroke="${m.suit}" stroke-width="4" stroke-linecap="round"/><circle cx="47" cy="19" r="2.5" fill="${m.skin}"/>
      <path d="M21 15 Q30 -3 39 15 Z" fill="${m.suit}"/><path d="M30 0 L32 6 L28 6 Z" fill="${m.mask}"/><circle cx="30" cy="16" r="8.5" fill="${m.skin}"/><path d="M22 14 Q30 4 38 14Z" fill="${m.suit}"/>
      <rect x="22.5" y="13" width="15" height="4.5" rx="2.2" fill="${m.mask}"/>${eyes(26.5, 33.5, 15.2, '#2b3a55')}${smile(30, 20, 3)}${badge(30, 33, 4.6)}`,
    maple: () => `<path d="M12 26 L6 62 L54 62 L48 26 Z" fill="${m.cape}"/>
      <rect x="15" y="26" width="30" height="28" rx="5" fill="${m.suit}"/><rect x="16" y="52" width="11" height="13" rx="3" fill="${m.suit}"/><rect x="33" y="52" width="11" height="13" rx="3" fill="${m.suit}"/>
      <rect x="7" y="28" width="9" height="18" rx="4" fill="${m.suit}"/><rect x="44" y="28" width="9" height="18" rx="4" fill="${m.suit}"/><circle cx="11.5" cy="47" r="4" fill="${m.skin}"/><circle cx="48.5" cy="47" r="4" fill="${m.skin}"/>
      <rect x="19" y="8" width="22" height="19" rx="6" fill="${m.skin}"/><path d="M30 -1 L33 5 L39 3 L36 9 L24 9 L21 3 L27 5 Z" fill="#e5372a"/>
      <rect x="19" y="13" width="22" height="5" rx="2.5" fill="${m.mask}"/>${eyes(25, 35, 15.5)}<path d="M24 22 h12" stroke="#5a2a1a" stroke-width="1.6" stroke-linecap="round"/>${badge(30, 38, 6.5)}`,
    sunny: () => `${Array.from({length: 12}, (_, i) => { const a = i * Math.PI / 6, x1 = 30 + Math.cos(a) * 17, y1 = 38 + Math.sin(a) * 17, x2 = 30 + Math.cos(a) * 25, y2 = 38 + Math.sin(a) * 25; return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${m.cape}" stroke-width="3" stroke-linecap="round"/>`; }).join('')}
      <circle cx="30" cy="38" r="16" fill="${m.suit}"/><rect x="22" y="52" width="6" height="13" rx="3" fill="${m.mask}"/><rect x="32" y="52" width="6" height="13" rx="3" fill="${m.mask}"/>
      <circle cx="30" cy="33" r="9.5" fill="${m.skin}"/><path d="M21 31 Q30 20 39 31 Q35 26 30 26 Q25 26 21 31Z" fill="${m.hair}"/>
      <rect x="21" y="30" width="18" height="5" rx="2.5" fill="${m.mask}"/>${eyes(26, 34, 32.5)}${smile(30, 38, 3.5)}<text x="30" y="50.5" font-size="6" text-anchor="middle">${m.e}</text>`,
    frosty: () => `<path d="M40 52 Q58 44 54 26 Q50 40 40 44 Z" fill="#ef8a3c"/><path d="M54 26 Q56 34 50 38 Q52 30 54 26Z" fill="#fff"/>
      <path d="M18 28 L12 60 Q30 66 46 58 L42 28 Z" fill="${m.cape}" stroke="#cfe3f0"/>
      <ellipse cx="30" cy="42" rx="11" ry="13" fill="${m.suit}"/><ellipse cx="30" cy="45" rx="6" ry="8" fill="#fff"/><rect x="22" y="52" width="6" height="13" rx="3" fill="#ef8a3c"/><rect x="32" y="52" width="6" height="13" rx="3" fill="#ef8a3c"/>
      <path d="M17 12 L19 -2 L27 8 Z M43 12 L41 -2 L33 8 Z" fill="#ef8a3c"/><path d="M20 9 L20.5 2 L25 8 Z M40 9 L39.5 2 L35 8 Z" fill="#fff"/>
      <path d="M16 12 Q30 4 44 12 L36 26 Q30 30 24 26 Z" fill="#ef8a3c"/><path d="M24 26 Q30 30 36 26 L33 20 L27 20 Z" fill="#fff"/><circle cx="30" cy="27" r="1.6" fill="#2b2b2b"/>
      <rect x="18" y="13" width="24" height="5" rx="2.5" fill="${m.mask}"/>${eyes(24.5, 35.5, 15.5)}${badge(30, 40, 4.6)}`
  };
  return `<svg viewBox="0 -3 60 73" aria-hidden="true">${(body[m.k] || body.piggy)()}</svg>`;
}
function mmFace(id){ const m = mmInfo(id.split(':')[0]); return m ? `${heroSVG(m)}<small>${m.n}</small>` : ''; }
function mmFlip(s, seat, i){
  if (s.turnSeat !== seat || s.show || s.got[i] != null || s.up.includes(i)) return;
  s.up.push(i); s.seen[i] = s.cards[i].split(':')[0];
  if (s.up.length < 2) return;
  const [a, b] = s.up, ka = s.cards[a].split(':')[0], kb = s.cards[b].split(':')[0];
  if (ka === kb) {
    s.got[a] = s.got[b] = seat; s.score[seat] = (s.score[seat] || 0) + 1; s.up = []; const m = mmInfo(ka);
    s.note = `✅ ${seatName(s, seat)} found ${m.n}! Go again.`;
    if (Object.keys(s.got).length === s.cards.length) { s.phase = 'over'; s.winners = bestSeats(s, s.score); }
  } else { s.show = Date.now(); s.note = `❌ Not a match. ${seatName(s, seat)}'s turn is over.`; }
}
G.match = {
  name: 'Superhero Match', icon: '🦸', min: 2, max: 4, bots: true, noLate: true, prefer: 'round', blurb: 'Flip 2 cards. Find each superhero\'s twin!',
  init(){ return {cards: [], up: [], got: {}, seen: {}, score: {}, order: [], turnSeat: -1, show: 0, note: ''}; },
  start(s){ s.order = seated(s); s.cards = shuffle(MM.flatMap(m => [m.k + ':1', m.k + ':2'])); s.turnSeat = s.order[0]; s.note = 'Flip 2 cards. Find the two cards with the same superhero!'; },
  turnSeat(st){ return st.phase === 'play' && !st.show ? st.turnSeat : -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for players…';
    if (st.phase === 'over') { const w = st.winners || []; return winText(st, me, w.length === 1 ? `${st.score[w[0]]} matches` : ''); }
    if (st.show) return '👀 Look closely! The cards flip back in a moment…';
    return waitMsg(st, st.turnSeat, me, st.up.length ? 'Now flip one more card.' : 'Your turn! Flip 2 cards.');
  },
  view(st, me){
    const my = me >= 0 && this.turnSeat(st) === me;
    let h = others(st, me, i => `<small>⭐ ${st.score[i] || 0} matches</small>`);
    if (me >= 0) h += `<p class="g2books">⭐ Your matches: <b>${st.score[me] || 0}</b></p>`;
    h += `<div class="mmgrid">${st.cards.map((id, i) => { const open = st.up.includes(i) || st.got[i] != null;
      return `<button type="button" data-mm="${i}" class="mmcard${open ? ' open' : ''}${st.got[i] != null ? ' got' : ''}${my && !open ? ' can' : ''}" aria-label="${open ? 'card' : 'face-down card'}">${open ? mmFace(id) : '<span class="mmback">🦸</span>'}</button>`; }).join('')}</div>`;
    if (st.note) h += `<p class="g2note">${esc(st.note)}</p>`;
    return h;
  },
  click(st, me, ui, el){
    if (el.dataset.mm == null || st.phase !== 'play') return null;
    if (this.turnSeat(st) !== me) { ui.toast(st.show ? 'Wait for the cards to flip back.' : 'Wait for your turn!'); return null; }
    const i = +el.dataset.mm; if (st.got[i] != null || st.up.includes(i)) return null;
    return s => mmFlip(s, me, i);
  },
  between(st){ if (st.phase === 'play' && st.show && Date.now() - st.show > 1800) return s => { if (!s.show) return; s.show = 0; s.up = []; s.turnSeat = nextIn(s, s.turnSeat); s.note = ''; }; return null; },
  bot(st, seat){
    const lvl = lvlOf(st, seat), left = st.cards.map((_, i) => i).filter(i => st.got[i] == null && !st.up.includes(i));
    const known = i => (lvl === 2 || (lvl === 1 && rnd(10) < 6)) && st.seen[i] != null;
    let pick;
    if (st.up.length === 1) { const k = st.cards[st.up[0]].split(':')[0]; pick = left.find(i => known(i) && st.seen[i] === k); }
    else { const byK = {}; for (const i of left) if (known(i)) (byK[st.seen[i]] = byK[st.seen[i]] || []).push(i); const pair = Object.values(byK).find(a => a.length >= 2); if (pair) pick = pair[0]; }
    if (pick == null) { const fresh = left.filter(i => st.seen[i] == null); const pool = fresh.length ? fresh : left; pick = pool[rnd(pool.length)]; }
    return pick == null ? null : s => mmFlip(s, seat, pick);
  },
  leave: botLeave
};

/* ======================= MONEY TRIVIA ======================= */
const TQ = [
  ['How many pennies make a dime?', ['5', '10', '25', '100'], 1], ['How many nickels make a quarter?', ['2', '4', '5', '10'], 2],
  ['How many quarters make a dollar?', ['2', '3', '4', '10'], 2], ['Which coin is worth the most?', ['Penny', 'Nickel', 'Dime', 'Quarter'], 3],
  ['Which coin is the smallest, but worth more than a nickel?', ['Penny', 'Dime', 'Quarter', 'Half dollar'], 1],
  ['If you save 50¢ every week, how much do you have after 4 weeks?', ['$1', '$2', '$4', '50¢'], 1],
  ['You have $10 and buy a toy for $7. How much is left?', ['$2', '$3', '$4', '$17'], 1],
  ['What is a budget?', ['A plan for your money', 'A kind of coin', 'A store', 'A bank robber'], 0],
  ['Where is a safe place to keep money you are saving?', ['Under a rock', 'In a bank', 'In your shoe', 'In the trash'], 1],
  ['What does "interest" at a bank mean?', ['A fee for walking in', 'Extra money the bank pays you for saving', 'A type of check', 'A free toy'], 1],
  ['What is a "need"?', ['Something you must have, like food', 'A new video game', 'Candy', 'A second bike'], 0],
  ['What is a "want"?', ['Water', 'A home', 'A toy you would like', 'Medicine'], 2],
  ['Taxes help pay for…', ['Roads, schools and parks', 'Your own toys', 'Candy for the mayor', 'Nothing'], 0],
  ['How many cents are in one dollar?', ['10', '50', '100', '1,000'], 2], ['Two quarters and a dime make…', ['35¢', '50¢', '60¢', '75¢'], 2],
  ['What do you call money you earn from a job?', ['Allowance', 'Income', 'A loan', 'A tax'], 1],
  ['Giving money to help others is called…', ['Spending', 'Donating', 'Borrowing', 'Losing'], 1],
  ['If a lemonade costs 25¢, how many can you buy with $1?', ['2', '3', '4', '5'], 2],
  ['What is a loan?', ['Money you borrow and pay back', 'Free money', 'A coin', 'A piggy bank'], 0],
  ['Whose face is on the $1 bill?', ['Abraham Lincoln', 'George Washington', 'Ben Franklin', 'Thomas Jefferson'], 1],
  ['Whose face is on the penny?', ['George Washington', 'Abraham Lincoln', 'Thomas Jefferson', 'Teddy Roosevelt'], 1],
  ['3 dimes and 2 nickels make…', ['30¢', '35¢', '40¢', '50¢'], 2],
  ['A toy costs $12. You have $8. How much more do you need?', ['$2', '$3', '$4', '$20'], 2],
  ['What is "profit" for a business?', ['Money left after paying costs', 'All the money customers pay', 'A kind of tax', 'A loan'], 0],
  ['Saving a little every week helps you…', ['Reach a big goal', 'Lose money', 'Pay more taxes', 'Nothing'], 0],
  ['Which is the best choice before buying something big?', ['Buy it right away', 'Compare prices and think it over', 'Borrow from a friend', 'Close your eyes'], 1],
  ['How many dimes make a dollar?', ['5', '10', '20', '100'], 1], ['Half of $10 is…', ['$2', '$4', '$5', '$20'], 2],
  ['What is a "price"?', ['How much something costs', 'A prize you win', 'A kind of store', 'A coin'], 0],
  ['A piggy bank is used for…', ['Feeding pigs', 'Saving money', 'Paying taxes', 'Mailing letters'], 1]];
const TRI_N = 10, TRI_T = 20000, TRI_SHOW = 3500;
function triNext(s){ s.qi++; s.ans = {}; s.qAt = Date.now(); s.reveal = 0; if (s.qi >= s.qs.length) { s.phase = 'over'; s.winners = bestSeats(s, s.score); } }
G.trivia = {
  name: 'Money Trivia', icon: '❓', min: 2, max: 6, bots: true, noLate: true, flex: true, prefer: 'round', blurb: '10 money questions. Everyone answers at once!',
  init(){ return {qs: [], qi: 0, ans: {}, score: {}, qAt: 0, reveal: 0, order: [], botAt: {}}; },
  start(s){ s.order = seated(s); s.qs = shuffle(TQ.map((_, i) => i)).slice(0, TRI_N); s.qi = -1; triNext(s); },
  turnSeat(){ return -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for players…';
    if (st.phase === 'over') { const w = st.winners || []; return winText(st, me, w.length === 1 ? `${st.score[w[0]] || 0} right` : ''); }
    if (st.reveal) return '📣 Here\'s the answer!';
    return me >= 0 && st.ans[me] == null ? '👉 Pick your answer!' : '⏳ Waiting for everyone to answer…';
  },
  view(st, me){
    if (st.phase === 'over') return `<div class="trscore">${st.order.slice().sort((a, b) => (st.score[b] || 0) - (st.score[a] || 0)).map(i => `<div><b>${pn(st, i)}</b><span>${st.score[i] || 0} / ${TRI_N}</span></div>`).join('')}</div>`;
    const [q, opts, ok] = TQ[st.qs[st.qi]];
    let h = `<p class="trnum">Question ${st.qi + 1} of ${TRI_N}</p><h3 class="trq">${esc(q)}</h3>`;
    if (!st.reveal) h += timer(st.qAt, TRI_T);
    h += `<div class="tropts">${opts.map((o, k) => `<button type="button" data-a="${k}" class="${st.ans[me] === k ? 'sel' : ''}${st.reveal ? k === ok ? ' right' : st.ans[me] === k ? ' wrong' : '' : ''}">${esc(o)}</button>`).join('')}</div>`;
    h += `<div class="trwho">${st.order.map(i => `<span class="${st.ans[i] != null ? 'done' : ''}${st.reveal && st.ans[i] === ok ? ' right' : ''}">${i === me ? 'You' : pn(st, i)} <b>${st.score[i] || 0}</b>${st.ans[i] != null ? (st.reveal ? st.ans[i] === ok ? ' ✅' : ' ❌' : ' ✔️') : ''}</span>`).join('')}</div>`;
    return h;
  },
  click(st, me, ui, el){
    if (el.dataset.a == null || st.phase !== 'play' || st.reveal || me < 0) return null;
    if (st.ans[me] != null) { ui.toast('You already answered. Wait for everyone else!'); return null; }
    const k = +el.dataset.a, qi = st.qi; return s => { if (s.qi === qi && !s.reveal && s.ans[me] == null) s.ans[me] = k; };
  },
  between(st){
    if (st.phase !== 'play') return null;
    const now = Date.now();
    if (st.reveal) return now - st.reveal > TRI_SHOW ? s => { if (s.reveal) triNext(s); } : null;
    const ok = TQ[st.qs[st.qi]][2], qi = st.qi;
    const bots = st.order.filter(i => isBot(st, i) && st.ans[i] == null && now - st.qAt > 2500 + ((i * 1700 + st.qi * 900) % 7000));
    const all = st.order.every(i => st.ans[i] != null);
    if (bots.length) return s => { if (s.qi !== qi) return; for (const i of bots) { const good = rnd(10) < [5, 7, 9][lvlOf(s, i)]; s.ans[i] = good ? ok : (ok + 1 + rnd(3)) % 4; } };
    if (all || now - st.qAt > TRI_T) return s => { if (s.qi !== qi || s.reveal) return; for (const i of s.order) if (s.ans[i] === ok) s.score[i] = (s.score[i] || 0) + 1; s.reveal = Date.now(); };
    return null;
  },
  bot(){ return null; },
  leave: botLeave
};

/* ======================= BINGO ======================= */
const BL = 'BINGO', BINGO_EVERY = 4500;
function bingoCard(){ const cols = [0, 1, 2, 3, 4].map(c => shuffle([...Array(15).keys()].map(k => c * 15 + k + 1)).slice(0, 5)); const out = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) out.push(r === 2 && c === 2 ? 0 : cols[c][r]); return out; }
const bLetter = n => BL[Math.floor((n - 1) / 15)];
function bingoLine(card, dab){
  const on = i => dab[i] === '1', L = [];
  for (let r = 0; r < 5; r++) L.push([0, 1, 2, 3, 4].map(c => r * 5 + c));
  for (let c = 0; c < 5; c++) L.push([0, 1, 2, 3, 4].map(r => r * 5 + c));
  L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  return L.find(l => l.every(on)) || null;
}
const bCard = (st, i) => uncsv(st.card[i]).map(Number);
G.bingo = {
  name: 'Bingo', icon: '🎱', min: 2, max: 6, bots: true, noLate: true, flex: true, prefer: 'round', blurb: 'Dab the numbers that get called. 5 in a row? Shout BINGO!',
  init(){ return {card: [], dab: [], calls: [], bag: '', callAt: 0, order: [], note: ''}; },
  start(s){ s.order = seated(s); s.card = s.seats.map(() => ''); s.dab = s.seats.map(() => ''); for (const i of s.order) { s.card[i] = csv(bingoCard()); s.dab[i] = '0'.repeat(12) + '1' + '0'.repeat(12); }
    s.bag = csv(shuffle([...Array(75).keys()].map(k => k + 1))); s.calls = []; s.callAt = Date.now() - BINGO_EVERY + 1500; s.note = 'Listen for the numbers. Tap them on your card!'; },
  turnSeat(){ return -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for players…';
    if (st.phase === 'over') return winText(st, me, '5 in a row');
    if (!st.calls.length) return '🎱 Get ready! The first ball is coming…';
    const n = st.calls[st.calls.length - 1]; return `📣 ${bLetter(n)} ${n}!`;
  },
  view(st, me){
    const last = st.calls[st.calls.length - 1];
    let h = `<div class="bgtop"><div class="bgball">${last ? `<small>${bLetter(last)}</small><b>${last}</b>` : '<b>?</b>'}</div><div class="bgrecent"><small>Called before:</small>${st.calls.slice(-6, -1).reverse().map(n => `<span>${bLetter(n)}${n}</span>`).join('') || '<i>none yet</i>'}<small>${st.calls.length} of 75 called</small></div></div>`;
    if (st.note) h += `<p class="g2note">${esc(st.note)}</p>`;
    if (me >= 0 && st.card[me]) {
      const card = bCard(st, me), dab = st.dab[me], line = st.phase === 'over' && (st.winners || []).includes(me) ? bingoLine(card, dab) || [] : [];
      h += `<div class="bgcard"><div class="bghead">${[...BL].map(l => `<b>${l}</b>`).join('')}</div><div class="bggrid">${card.map((n, i) => `<button type="button" data-bn="${i}" class="${dab[i] === '1' ? 'dab' : ''}${line.includes(i) ? ' won' : ''}">${n || '⭐'}</button>`).join('')}</div></div>`;
      if (st.phase === 'play') h += '<div class="btns"><button type="button" class="go big bingo" data-g2="bingo">🎉 BINGO!</button></div>';
    }
    h += others(st, me, i => `<small>${(st.dab[i] || '').split('1').length - 2} dabs</small>`);
    return h;
  },
  click(st, me, ui, el){
    if (st.phase !== 'play' || me < 0) return null;
    if (el.dataset.bn != null) {
      const i = +el.dataset.bn, n = bCard(st, me)[i]; if (!n) return null;
      if (st.dab[me][i] === '1') return null;
      if (!st.calls.includes(n)) { ui.toast(`${bLetter(n)} ${n} hasn't been called yet!`); return null; }
      return s => { const d = s.dab[me]; s.dab[me] = d.slice(0, i) + '1' + d.slice(i + 1); };
    }
    if (el.dataset.g2 === 'bingo') {
      if (!bingoLine(bCard(st, me), st.dab[me])) { ui.toast('Not yet! You need 5 dabs in a row: across, down, or corner to corner.'); return null; }
      return s => { if (s.phase !== 'play') return; if (bingoLine(bCard(s, me), s.dab[me])) { s.winners = [me]; s.phase = 'over'; s.note = `🎉 ${seatName(s, me)} shouted BINGO!`; } };
    }
    return null;
  },
  between(st){
    if (st.phase !== 'play') return null;
    const winBot = st.order.find(i => isBot(st, i) && bingoLine(bCard(st, i), st.dab[i]));
    if (winBot != null && Date.now() - st.callAt > 2500) return s => { if (s.phase === 'play') { s.winners = [winBot]; s.phase = 'over'; s.note = `🎉 ${seatName(s, winBot)} shouted BINGO!`; } };
    if (Date.now() - st.callAt < BINGO_EVERY) return null;
    return s => {
      const bag = uncsv(s.bag); if (!bag.length) { s.phase = 'over'; s.winners = []; s.note = 'All 75 balls were called!'; return; }
      const n = +bag.shift(); s.bag = csv(bag); s.calls.push(n); s.callAt = Date.now(); s.note = '';
      for (const i of s.order) if (isBot(s, i)) { const k = bCard(s, i).indexOf(n); if (k >= 0 && rnd(10) < [6, 9, 10][lvlOf(s, i)]) s.dab[i] = s.dab[i].slice(0, k) + '1' + s.dab[i].slice(k + 1); }
    };
  },
  bot(){ return null; },
  leave: botLeave
};

/* ======================= BOCCE ======================= */
/* The court is 100 wide and 200 long, seen from above. Players roll from the bottom. Tap where you want your ball to go:
   it lands near there (never exactly), and can bump other balls. After 8 balls, the team closest to the little white ball (the pallino) scores. */
const BC_W = 100, BC_L = 200, BC_TO = 5, BC_R = 4.2, BC_COLS = 7, BC_ROWS = 10;
const bDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clampB = b => { b.x = Math.max(BC_R, Math.min(BC_W - BC_R, b.x)); b.y = Math.max(BC_R, Math.min(BC_L - BC_R, b.y)); };
function bocceFrame(s){ s.pal = {x: 30 + rnd(41), y: 40 + rnd(60)}; s.balls = []; s.thrown = [0, 0]; s.turnSeat = s.frameStart; s.frameMsg = ''; s.frameAt = 0; }
function bocceRoll(s, seat, tx, ty, spread){
  if (s.turnSeat !== seat || s.frameAt) return;
  const ang = rnd(360) * Math.PI / 180, r = (rnd(100) / 100) * spread;
  const b = {x: tx + Math.cos(ang) * r, y: ty + Math.sin(ang) * r, s: seat}; clampB(b);
  for (const o of [...s.balls, s.pal]) { const d = bDist(b, o); if (d < BC_R * 2) { const k = (BC_R * 2 - d) + 3, ux = d ? (o.x - b.x) / d : 0, uy = d ? (o.y - b.y) / d : -1; o.x += ux * k; o.y += uy * k; clampB(o); } }
  s.balls.push(b); s.thrown[seat]++; s.last = s.balls.length - 1;
  if (s.thrown[0] + s.thrown[1] >= 8) { bocceScore(s); return; }
  // whoever is farther from the pallino rolls next (if they still have balls)
  const best = i => Math.min(...s.balls.filter(x => x.s === i).map(x => bDist(x, s.pal)), 999);
  let nxt = best(0) <= best(1) ? 1 : 0; if (s.thrown[nxt] >= 4) nxt = 1 - nxt; s.turnSeat = nxt;
}
function bocceScore(s){
  const d = s.balls.map(b => ({s: b.s, d: bDist(b, s.pal)})).sort((a, b) => a.d - b.d), w = d[0].s, theirs = Math.min(...d.filter(x => x.s !== w).map(x => x.d), 999);
  const pts = d.filter(x => x.s === w && x.d < theirs).length; s.score[w] += pts;
  s.frameMsg = `${seatName(s, w)} scores ${pts} point${pts === 1 ? '' : 's'} this round!`; s.frameAt = Date.now(); s.turnSeat = -1; s.frameStart = w;
  if (s.score[w] >= BC_TO) { s.phase = 'over'; s.winners = [w]; }
}
G.bocce = {
  name: 'Bocce', icon: '🎳', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Roll your balls closest to the little white ball. First to 5 points wins.',
  init(){ return {pal: {x: 50, y: 60}, balls: [], thrown: [0, 0], score: [0, 0], turnSeat: 0, frameStart: 0, frameMsg: '', frameAt: 0, last: -1}; },
  start(s){ s.frameStart = 0; bocceFrame(s); },
  turnSeat(st){ return st.phase === 'play' && !st.frameAt ? st.turnSeat : -1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    if (st.phase === 'over') return winText(st, me, `${BC_TO} points`);
    if (st.frameAt) return `🎳 ${esc(st.frameMsg)} Next round coming…`;
    return waitMsg(st, st.turnSeat, me, 'Your turn! Tap where you want your ball to roll.');
  },
  view(st, me){
    const my = me >= 0 && this.turnSeat(st) === me, col = i => i === 0 ? '#d9381e' : '#2f6fd0';
    const sx = x => x, sy = y => y;
    let svg = `<svg class="bcsvg" viewBox="-6 -6 ${BC_W + 12} ${BC_L + 12}" aria-hidden="true"><rect x="-6" y="-6" width="${BC_W + 12}" height="${BC_L + 12}" rx="6" fill="#7a4a24"/><rect x="0" y="0" width="${BC_W}" height="${BC_L}" fill="#e9d3a1"/><line x1="0" y1="${BC_L * .75}" x2="${BC_W}" y2="${BC_L * .75}" stroke="#fff8" stroke-width="1" stroke-dasharray="3 3"/>`;
    svg += `<circle cx="${sx(st.pal.x)}" cy="${sy(st.pal.y)}" r="2.2" fill="#fff" stroke="#0004" stroke-width=".8"/>`;
    st.balls.forEach((b, k) => { svg += `<circle cx="${sx(b.x)}" cy="${sy(b.y)}" r="${BC_R}" fill="${col(b.s)}" stroke="${k === st.last ? '#ffd34d' : '#0005'}" stroke-width="${k === st.last ? 1.6 : .8}"/>`; });
    svg += '</svg>';
    let grid = ''; if (my) { for (let r = 0; r < BC_ROWS; r++) for (let c = 0; c < BC_COLS; c++) grid += `<button type="button" data-bx="${((c + .5) * BC_W / BC_COLS).toFixed(1)}" data-by="${((r + .5) * BC_L * .75 / BC_ROWS).toFixed(1)}" aria-label="roll here"></button>`; }
    const left = i => '●'.repeat(4 - st.thrown[i]) + '○'.repeat(st.thrown[i]);
    let h = `<div class="bcwrap"><div class="bccourt">${svg}${my ? `<div class="bcgrid" style="grid-template-columns:repeat(${BC_COLS},1fr);grid-template-rows:repeat(${BC_ROWS},1fr)">${grid}</div>` : ''}</div>`;
    h += `<div class="bcside">${[0, 1].map(i => `<div class="bcp" style="--bc:${col(i)}"><b>${i === me ? 'You' : pn(st, i)}</b><span class="bcs">${st.score[i]}</span><small>${left(i)}</small></div>`).join('')}<p class="gnote">⚪ = the pallino<br>First to ${BC_TO} wins</p></div></div>`;
    if (st.frameMsg && st.phase !== 'over') h += `<p class="g2note">${esc(st.frameMsg)}</p>`;
    return h;
  },
  click(st, me, ui, el){
    if (el.dataset.bx == null || st.phase !== 'play') return null;
    if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    const x = +el.dataset.bx, y = +el.dataset.by; return s => bocceRoll(s, me, x, y, 9);
  },
  between(st){ if (st.phase === 'play' && st.frameAt && Date.now() - st.frameAt > 3500) return s => { if (s.frameAt && s.phase === 'play') bocceFrame(s); }; return null; },
  bot(st, seat){
    const lvl = lvlOf(st, seat), spread = [18, 11, 6][lvl];
    // aim at the pallino; the best player sometimes aims to knock away the other team's closest ball
    let tx = st.pal.x, ty = st.pal.y + 2;
    const theirs = st.balls.filter(b => b.s !== seat).sort((a, b) => bDist(a, st.pal) - bDist(b, st.pal))[0];
    if (lvl === 2 && theirs && bDist(theirs, st.pal) < 6 && rnd(2)) { tx = theirs.x; ty = theirs.y; }
    return s => bocceRoll(s, seat, tx, ty, spread);
  },
  leave: twoLeave
};

window.GAME_KINDS.push('four', 'eights', 'fish', 'war', 'match', 'bingo');   // Money Trivia and Bocce were taken out
})();
