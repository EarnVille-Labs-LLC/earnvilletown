/* EarnVille Hall: the four table games. Each game is plain data (st) that the players pass around:
   whoever makes a move writes the new st with a higher number n, and everyone at the table draws the newest one.
   A "driver" (the first real person in a seat) also moves the computer players and deals the next hand. */
(() => {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[ch]);
const rnd = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const BOT_NAMES = ['Babcia Bot', 'Dziadek Bot', 'Robo Rosie', 'Captain Chip', 'Polka Pete', 'Sir Deals-a-lot'];
const SUIT = {s: '♠', h: '♥', d: '♦', c: '♣'}, SUITNAME = {s: 'Spades', h: 'Hearts', d: 'Diamonds', c: 'Clubs'};
const RANKNAME = {T: '10'};
const red = s => s === 'h' || s === 'd';
const cardHTML = (cd, cls = '', attrs = '') => cd ? `<span class="card${red(cd[1]) ? ' red' : ''}${cls ? ' ' + cls : ''}" ${attrs}><b>${RANKNAME[cd[0]] || cd[0]}</b><i>${SUIT[cd[1]]}</i></span>` : `<span class="card back${cls ? ' ' + cls : ''}"></span>`;
const seatName = (st, i) => st.seats[i] ? st.seats[i].name : 'Open seat';
const isBot = (st, i) => !!(st.seats[i] && st.seats[i].bot);
const G = {};

/* ======================= CHESS ======================= */
const CHESS_START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const CG = {k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'};
const CN = {k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn'};
const side = pc => !pc || pc === '.' ? '' : pc === pc.toUpperCase() ? 'w' : 'b';
const opp = s => s === 'w' ? 'b' : 'w';
function attacked(b, sq, by){
  const r = sq >> 3, c = sq & 7, at = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr * 8 + cc] : '', own = (p, t) => p && p !== '.' && side(p) === by && p.toLowerCase() === t;
  const pr = by === 'w' ? r + 1 : r - 1;
  if (own(at(pr, c - 1), 'p') || own(at(pr, c + 1), 'p')) return true;
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (own(at(r + dr, c + dc), 'n')) return true;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && own(at(r + dr, c + dc), 'k')) return true;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr * 8 + cc]; if (p !== '.') { if (side(p) === by) { const t = p.toLowerCase(); if (t === 'q' || (dr && dc ? t === 'b' : t === 'r')) return true; } break; } rr += dr; cc += dc; }
  }
  return false;
}
const inCheck = (b, s) => attacked(b, b.indexOf(s === 'w' ? 'K' : 'k'), opp(s));
function pseudo(g, sd){
  const b = g.b, out = [], c8 = g.c || '';
  for (let i = 0; i < 64; i++) {
    const pc = b[i]; if (side(pc) !== sd) continue;
    const t = pc.toLowerCase(), r = i >> 3, c = i & 7, add = (j, o) => out.push(Object.assign({f: i, t: j}, o || {}));
    const slide = (dirs, one) => { for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const j = rr * 8 + cc, q = b[j]; if (q === '.') add(j); else { if (side(q) !== sd) add(j, {x: j}); break; } if (one) break; rr += dr; cc += dc; } } };
    const ALL = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    if (t === 'p') {
      const d = sd === 'w' ? -1 : 1, r1 = r + d, last = sd === 'w' ? 0 : 7, prom = r1 === last ? {p: 1} : {};
      if (r1 < 0 || r1 > 7) continue;
      if (b[r1 * 8 + c] === '.') { add(r1 * 8 + c, prom); const r2 = r + 2 * d; if (r === (sd === 'w' ? 6 : 1) && b[r2 * 8 + c] === '.') add(r2 * 8 + c, {ep: r1 * 8 + c}); }
      for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const j = r1 * 8 + cc;
        if (b[j] !== '.' && side(b[j]) !== sd) add(j, Object.assign({x: j}, prom)); else if (j === g.e && b[j] === '.') add(j, {x: r * 8 + cc}); }
    } else if (t === 'n') slide([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], true);
    else if (t === 'b') slide(ALL.slice(0, 4));
    else if (t === 'r') slide(ALL.slice(4));
    else if (t === 'q') slide(ALL);
    else if (t === 'k') {
      slide(ALL, true);
      const home = sd === 'w' ? 60 : 4, o = opp(sd), R = sd === 'w' ? 'R' : 'r';
      if (i === home && !attacked(b, i, o)) {
        if (c8.includes(sd === 'w' ? 'K' : 'k') && b[i + 1] === '.' && b[i + 2] === '.' && b[i + 3] === R && !attacked(b, i + 1, o)) add(i + 2, {cs: 1});
        if (c8.includes(sd === 'w' ? 'Q' : 'q') && b[i - 1] === '.' && b[i - 2] === '.' && b[i - 3] === '.' && b[i - 4] === R && !attacked(b, i - 1, o)) add(i - 2, {cs: -1});
      }
    }
  }
  return out;
}
function chessApply(g, m, promo){
  const a = g.b.split(''), sd = side(a[m.f]); let pc = a[m.f];
  if (m.x != null) a[m.x] = '.';
  a[m.f] = '.'; if (m.p) pc = sd === 'w' ? (promo || 'q').toUpperCase() : (promo || 'q').toLowerCase();
  a[m.t] = pc;
  if (m.cs) { const rf = m.cs > 0 ? m.f + 3 : m.f - 4, rt = m.cs > 0 ? m.f + 1 : m.f - 1; a[rt] = a[rf]; a[rf] = '.'; }
  let c = g.c || ''; const drop = s => { c = c.replace(s, ''); };
  if (g.b[m.f] === 'K') { drop('K'); drop('Q'); } if (g.b[m.f] === 'k') { drop('k'); drop('q'); }
  for (const sq of [m.f, m.t]) { if (sq === 63) drop('K'); if (sq === 56) drop('Q'); if (sq === 7) drop('k'); if (sq === 0) drop('q'); }
  return {b: a.join(''), t: opp(sd), c, e: m.ep != null ? m.ep : -1};
}
const chessMoves = (g, sd) => pseudo(g, sd).filter(m => !inCheck(chessApply(g, m).b, sd));
function chessResult(g){
  if (!/[^kK.]/.test(g.b)) return 'd';
  if (chessMoves(g, g.t).length) return '';
  return inCheck(g.b, g.t) ? opp(g.t) : 'd';
}
/* The three computer players from EarnVille Town, with the same brains */
const BOTS = [
  {lvl: 0, name: 'Rookie Robo', face: '🐣', d: 'Just learning', st: '★☆☆'},
  {lvl: 1, name: 'Buddy Bot', face: '🤖', d: 'Pretty good', st: '★★☆'},
  {lvl: 2, name: 'Mega Brain', face: '🦾', d: 'Very tricky', st: '★★★'}];
const pickOf = a => a[rnd(a.length)];
const CH_VAL = {p: 100, n: 320, b: 330, r: 500, q: 900, k: 0};
function chEval(b, sd){
  let s = 0;
  for (let i = 0; i < 64; i++) { const pc = b[i]; if (pc === '.') continue;
    const t = pc.toLowerCase(), r = i >> 3, c = i & 7, w = side(pc) === 'w'; let v = CH_VAL[t];
    if (t === 'n' || t === 'b') v += 12 - (Math.abs(3.5 - c) + Math.abs(3.5 - r)) * 3;
    else if (t === 'p') v += (w ? 6 - r : r - 1) * 7 + (c > 1 && c < 6 ? 6 : 0);
    s += side(pc) === sd ? v : -v; }
  return s;
}
function chSearch(g, depth, alpha, beta){
  if (depth === 0) return chEval(g.b, g.t);
  const moves = chessMoves(g, g.t);
  if (!moves.length) return inCheck(g.b, g.t) ? -100000 - depth : 0;
  moves.sort((a, b) => (b.x != null) - (a.x != null));
  let best = -Infinity;
  for (const m of moves) { const v = -chSearch(chessApply(g, m, 'q'), depth - 1, -beta, -alpha); if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break; }
  return best;
}
function chBotPick(g, lvl){
  const moves = shuffle(chessMoves(g, g.t)); if (!moves.length) return null;
  if (lvl === 0 && Math.random() < .55) return moves.find(m => m.x != null && Math.random() < .5) || pickOf(moves);
  const depth = lvl === 0 ? 1 : lvl === 1 ? 2 : 3, noise = lvl === 1 ? 40 : 0;
  let best = null, bv = -Infinity;
  for (const m of moves) { const v = -chSearch(chessApply(g, m, 'q'), depth - 1, -Infinity, Infinity) + (noise ? (Math.random() - .5) * noise : 0); if (v > bv) { bv = v; best = m; } }
  return best;
}
function chessTaken(b, sd){
  const left = {}; for (const pc of b) if (side(pc) === sd) left[pc.toLowerCase()] = (left[pc.toLowerCase()] || 0) + 1;
  return ['q', 'r', 'b', 'n', 'p'].map(t => t.repeat(Math.max(0, ({q: 1, r: 2, b: 2, n: 2, p: 8})[t] - (left[t] || 0)))).join('');
}
const CHESS_HOW = {p: 'Pawns step 1 forward (2 on their first move) and take pieces on a slant.', n: 'Knights jump in an L shape, even over other pieces.', b: 'Bishops slide on slants as far as they want.',
  r: 'Rooks slide in straight lines as far as they want.', q: 'The queen slides any way: straight or on a slant.', k: 'The king steps 1 square any way. Keep him safe!'};
const CHESS_SHORT = {p: '1 step forward (2 the first time). Takes on a slant.', n: 'Jumps in an L, even over pieces.', b: 'Slides on slants.', r: 'Slides in straight lines.', q: 'Slides any way: straight or slants.', k: '1 step any way. Keep him safe!'};
const czp = pc => `<span class="czp ${side(pc)}">${CG[pc.toLowerCase()]}︎</span>`;
const faceOf = (st, i) => st.seats[i] ? (st.seats[i].bot ? st.seats[i].face || '🤖' : '🧒') : '🪑';
const helpOn = () => { try { return localStorage.getItem('evhall-chesshelp') !== '0'; } catch (e) { return true; } };
function chessFinish(s, m, promo){ s.g = chessApply(s.g, m, promo || 'q'); s.last = [m.f, m.t]; s.win = chessResult(s.g); if (s.win) s.phase = 'over'; }
G.chess = {
  name: 'Chess', icon: '♟️', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Trap the other king to win.',
  init(seats){ return {g: {b: CHESS_START, t: 'w', c: 'KQkq', e: -1}, last: null, win: ''}; },
  turnSeat(st){ return st.phase !== 'play' ? -1 : st.g.t === 'w' ? 0 : 1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    const pn = i => esc(seatName(st, i));
    if (st.win) { const mate = st.win !== 'd' && inCheck(st.g.b, opp(st.win)), w = st.win === 'w' ? 0 : 1;
      return st.win === 'd' ? '🤝 It\'s a tie! Nobody can win this one.' : w === me ? (mate ? '🏆 Checkmate! You win!' : '🏆 You win! Great game!') : `🎉 ${mate ? 'Checkmate! ' : ''}${pn(w)} wins${me >= 0 ? ' this time. Good game!' : '!'}`; }
    const ts = this.turnSeat(st), chk = inCheck(st.g.b, st.g.t);
    if (ts === me) return chk ? '⚠️ Check! Keep your king safe.' : '👉 Your turn!';
    return chk ? `⏳ ${pn(ts)}'s king is in check!` : isBot(st, ts) ? `🤔 ${pn(ts)} is thinking…` : `⏳ Waiting for ${pn(ts)}…`;
  },
  warn(st, me){ return st.phase === 'play' && !st.win && this.turnSeat(st) === me && inCheck(st.g.b, st.g.t); },
  view(st, me, ui){
    const g = st.g, myS = me === 1 ? 'b' : 'w', flip = me === 1, help = helpOn();
    const myTurn = me >= 0 && this.turnSeat(st) === me, moves = myTurn ? chessMoves(g, myS) : [];
    const selMoves = ui.sel != null ? moves.filter(m => m.f === ui.sel) : [];
    const dots = new Set(help ? selMoves.filter(m => m.x == null).map(m => m.t) : []), caps = new Set(help ? selMoves.filter(m => m.x != null).map(m => m.t) : []);
    const chk = st.phase === 'play' && inCheck(g.b, g.t), myCheck = chk && myTurn;
    const canGo = new Set(myCheck && help && ui.sel == null ? moves.map(m => m.f) : []);
    const mate = st.win && st.win !== 'd' && inCheck(g.b, opp(st.win));
    const kingSq = chk || mate ? g.b.indexOf(g.t === 'w' ? 'K' : 'k') : -1;
    const topSeat = flip ? 0 : 1, botSeat = flip ? 1 : 0, topSide = flip ? 'w' : 'b', botSide = flip ? 'b' : 'w';
    const taken = sd => chessTaken(g.b, sd).split('').map(t => czp(sd === 'w' ? t.toUpperCase() : t)).join('');
    const tray = (i, sd) => `<div class="cztray"><span class="czwho"><span class="czface">${faceOf(st, i)}</span>${i === me ? 'You' : esc(seatName(st, i))} (${sd === 'w' ? 'white' : 'black'})</span><span class="cztook">${chessTaken(g.b, opp(sd)) ? 'took: ' + taken(opp(sd)) : ''}</span></div>`;
    let h = tray(topSeat, topSide) + '<div class="czwrap"><div class="czboard">';
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, r = i >> 3, c = i & 7, pc = g.b[i];
      const cls = [(r + c) % 2 ? 'zd' : 'zl', st.last && st.last.includes(i) ? 'zlast' : '', ui.sel === i ? 'zsel' : '', dots.has(i) ? 'zdot' : '', caps.has(i) ? 'zcap' : '', i === kingSq ? 'zchk' : '', canGo.has(i) ? 'zsave' : ''].filter(Boolean).join(' ');
      const lab = (k & 7) === 0 ? `<i class="czr">${8 - r}</i>` : '', fil = k >= 56 ? `<i class="czf">${'abcdefgh'[c]}</i>` : '';
      h += `<button type="button" class="${cls}" data-i="${i}" aria-label="${'abcdefgh'[c]}${8 - r}${pc !== '.' ? ' ' + (side(pc) === 'w' ? 'white ' : 'black ') + CN[pc.toLowerCase()] : ''}">${lab}${fil}${pc !== '.' ? czp(pc) : ''}</button>`;
    }
    h += '</div>';
    if (ui.promo) h += `<div class="czpromobox"><b>🎉 Your pawn made it across!</b><small>Pick what it turns into:</small><div class="czpromo">${['q', 'r', 'b', 'n'].map(t => `<button type="button" data-pr="${t}"${t === 'q' ? ' class="best"' : ''}>${czp(myS === 'w' ? t.toUpperCase() : t)}<small>${CN[t]}</small></button>`).join('')}</div><button type="button" data-pr="" class="czpcancel">✖ Pick a different move</button></div>`;
    h += '</div>' + tray(botSeat, botSide);
    let tip = '';
    if (myTurn && help) {
      if (ui.sel != null && g.b[ui.sel] !== '.') tip = '💡 ' + CHESS_HOW[g.b[ui.sel].toLowerCase()] + (caps.size ? ' The red ring means you can take that piece!' : '');
      else if (myCheck) tip = '💡 Glowing pieces can save your king. Tap one!';
      else tip = moves.some(m => m.x != null) ? '💡 You can take a piece! Tap your pieces to find the red ring.' : '💡 Tap one of your pieces to see where it can go.';
    }
    if (me >= 0) h += `<p class="czhint${tip ? '' : ' off'}">${tip || '.'}</p><div class="cztools"><button type="button" class="czhelp${help ? ' on' : ''}" data-help="1"><span>🔰 Show where I can move</span><i></i></button><button type="button" class="czhelp${ui.guide ? ' on' : ''}" data-guide="1"><span>📖 How pieces move</span><i></i></button></div>`;
    return h;
  },
  guide(st, me, ui){ const sel = ui.sel != null && st.g.b[ui.sel] !== '.' ? st.g.b[ui.sel].toLowerCase() : '', w = me !== 1;
    return `<b class="czsh">📖 How pieces move</b>${['p', 'n', 'b', 'r', 'q', 'k'].map(t => `<div class="czsrow${t === sel ? ' on' : ''}">${czp(w ? t.toUpperCase() : t)}<span><b>${CN[t]}</b><small>${CHESS_SHORT[t]}</small></span></div>`).join('')}<p class="czswin">🏆 Trap the other king so it can't get away to win!</p>`; },
  click(st, me, ui, el){
    if (el.dataset.help) { try { localStorage.setItem('evhall-chesshelp', helpOn() ? '0' : '1'); } catch (e) {} ui.redraw(); return null; }
    if (el.dataset.guide) { ui.guide = !ui.guide; ui.redraw(); return null; }
    if (el.dataset.pr != null) { const m = ui.promo; ui.promo = null; if (!el.dataset.pr || !m) { ui.sel = null; ui.redraw(); return null; } ui.sel = null; return s => chessFinish(s, m, el.dataset.pr); }
    const sq = el.dataset.i; if (sq == null || st.phase !== 'play' || st.win) return null;
    const i = +sq, myS = me === 0 ? 'w' : 'b';
    if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    const moves = chessMoves(st.g, myS);
    if (ui.sel != null) {
      const m = moves.find(m => m.f === ui.sel && m.t === i);
      if (m && m.p) { ui.promo = m; ui.redraw(); return null; }
      if (m) { ui.sel = null; return s => chessFinish(s, m); }
    }
    const pc = st.g.b[i];
    if (side(pc) === myS) { if (!moves.some(m => m.f === i)) { ui.sel = null; ui.toast(inCheck(st.g.b, myS) ? 'That piece can\'t save your king. Try another one!' : `That ${CN[pc.toLowerCase()].toLowerCase()} can't move right now.`); } else ui.sel = ui.sel === i ? null : i; }
    else ui.sel = null;
    ui.redraw(); return null;
  },
  bot(st, seat){ const m = chBotPick(st.g, st.seats[seat].lvl == null ? 1 : st.seats[seat].lvl); if (!m) return null; return s => chessFinish(s, m); },
  mini(st){ const out = []; for (let i = 0; i < 64; i++) if (st.g.b[i] !== '.' && (i * 7) % 3 === 0) out.push([i & 7, i >> 3, side(st.g.b[i]) === 'w' ? '#fff' : '#222']); return out; }
};

/* ======================= CHECKERS ======================= */
const CK_START = (() => { let b = ''; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) b += (r + c) % 2 ? (r < 3 ? 'b' : r > 4 ? 'r' : '.') : ' '; return b; })();
const ckOwn = (pc, sd) => pc !== '.' && pc !== ' ' && pc.toLowerCase() === sd;
function ckMoves(b, sd, from){
  const out = [], caps = [];
  for (let i = 0; i < 64; i++) {
    if (from != null && i !== from) continue;
    const pc = b[i]; if (!ckOwn(pc, sd)) continue;
    const r = i >> 3, c = i & 7, king = pc === pc.toUpperCase(), dirs = king ? [-1, 1] : [sd === 'r' ? -1 : 1];
    for (const dr of dirs) for (const dc of [-1, 1]) {
      const r1 = r + dr, c1 = c + dc; if (r1 < 0 || r1 > 7 || c1 < 0 || c1 > 7) continue;
      const j = r1 * 8 + c1;
      if (b[j] === '.') { if (from == null) out.push([i, j]); continue; }
      if (!ckOwn(b[j], sd)) { const r2 = r1 + dr, c2 = c1 + dc; if (r2 >= 0 && r2 <= 7 && c2 >= 0 && c2 <= 7 && b[r2 * 8 + c2] === '.') caps.push([i, r2 * 8 + c2, j]); }
    }
  }
  return caps.length ? caps : out;
}
function ckApplyB(b, mv){
  const a = b.split(''); let pc = a[mv[0]]; a[mv[0]] = '.'; if (mv[2] != null) a[mv[2]] = '.';
  const r = mv[1] >> 3, crowned = (pc === 'r' && r === 0) || (pc === 'b' && r === 7); if (crowned) pc = pc.toUpperCase();
  a[mv[1]] = pc; return {b: a.join(''), crowned};
}
function ckApply(s, mv){
  const res = ckApplyB(s.b, mv); s.b = res.b; s.last = [mv[0], mv[1]];
  const more = mv[2] != null && !res.crowned ? ckMoves(s.b, s.turn, mv[1]).filter(m => m[2] != null) : [];
  if (more.length) s.chain = mv[1]; else { s.chain = null; s.turn = s.turn === 'r' ? 'b' : 'r'; }
  if (!s.chain && !ckMoves(s.b, s.turn).length) { s.win = s.turn === 'r' ? 'b' : 'r'; s.phase = 'over'; }
}
function ckTurns(b, sd, from){
  const out = [];
  for (const mv of ckMoves(b, sd, from)) {
    const res = ckApplyB(b, mv);
    if (mv[2] != null && !res.crowned && ckMoves(res.b, sd, mv[1]).some(x => x[2] != null)) for (const t of ckTurns(res.b, sd, mv[1])) out.push({path: [mv, ...t.path], b: t.b});
    else out.push({path: [mv], b: res.b});
  }
  return out;
}
function ckEval(b, sd){ let s = 0; for (let i = 0; i < 64; i++) { const pc = b[i]; if (pc === '.' || pc === ' ') continue; const own = pc.toLowerCase() === sd, king = pc !== pc.toLowerCase(), r = i >> 3;
  let v = king ? 165 : 100 + (pc === 'r' ? 7 - r : r) * 4; if (!king && (i & 7) % 7 === 0) v += 4; s += own ? v : -v; } return s; }
function ckSearch(b, sd, depth, alpha, beta){
  const o = sd === 'r' ? 'b' : 'r', turns = ckTurns(b, sd, null);
  if (!turns.length) return -100000 - depth;
  if (depth === 0) return ckEval(b, sd);
  let best = -Infinity;
  for (const t of turns) { const v = -ckSearch(t.b, o, depth - 1, -beta, -alpha); if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break; }
  return best;
}
function ckBotPick(b, sd, lvl, from){
  const turns = shuffle(ckTurns(b, sd, from)); if (!turns.length) return null;
  if (lvl === 0 && Math.random() < .5) return pickOf(turns);
  const depth = lvl === 0 ? 1 : lvl === 1 ? 3 : 6, o = sd === 'r' ? 'b' : 'r';
  let best = null, bv = -Infinity;
  for (const t of turns) { const v = -ckSearch(t.b, o, depth - 1, -Infinity, Infinity) + (lvl === 1 ? (Math.random() - .5) * 30 : 0); if (v > bv) { bv = v; best = t; } }
  return best;
}
G.checkers = {
  name: 'Checkers', icon: '🔴', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Jump over pieces to win them.',
  init(){ return {b: CK_START, turn: 'r', chain: null, last: null, win: ''}; },
  turnSeat(st){ return st.phase !== 'play' ? -1 : st.turn === 'r' ? 0 : 1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    const pn = i => esc(seatName(st, i));
    if (st.win) { const w = st.win === 'r' ? 0 : 1; return w === me ? '🏆 You win! Great game!' : `🎉 ${pn(w)} wins${me >= 0 ? ' this time. Good game!' : '!'}`; }
    const ts = this.turnSeat(st);
    if (ts === me) { const mv = ckMoves(st.b, st.turn, st.chain); return st.chain != null ? '🔥 Your turn: jump again!' : mv[0] && mv[0][2] != null ? '👉 Your turn: you have to jump!' : '👉 Your turn!'; }
    return isBot(st, ts) ? `🤔 ${pn(ts)} is thinking…` : `⏳ Waiting for ${pn(ts)}…`;
  },
  view(st, me, ui){
    const myS = me === 1 ? 'b' : 'r', flip = me === 1, myTurn = me >= 0 && this.turnSeat(st) === me;
    const moves = myTurn ? ckMoves(st.b, myS, st.chain) : [];
    const fromSet = new Set(moves.map(m => m[0])), toSet = new Set(moves.filter(m => m[0] === ui.sel).map(m => m[1]));
    const mustJump = moves.length && moves[0][2] != null, prey = new Set(mustJump ? moves.filter(m => ui.sel == null || m[0] === ui.sel).map(m => m[2]) : []);
    let h = '<div class="ckboard">';
    for (let k = 0; k < 64; k++) {
      const i = flip ? 63 - k : k, pc = st.b[i], dk = pc !== ' ';
      const cls = [dk ? 'dk' : '', st.last && st.last.includes(i) ? 'last' : '', toSet.has(i) ? 'can' : '', toSet.has(i) && mustJump ? 'jmp' : ''].filter(Boolean).join(' ');
      const piece = pc !== '.' && pc !== ' ' ? `<span class="ckp ${pc.toLowerCase()}${ui.sel === i ? ' sel' : ''}${fromSet.has(i) && ui.sel == null && !mustJump ? ' mov' : ''}${fromSet.has(i) && mustJump ? ' jump' : ''}${prey.has(i) ? ' prey' : ''}">${pc === pc.toUpperCase() ? '👑' : ''}</span>` : '';
      h += `<button type="button" class="${cls}" data-i="${i}" aria-label="square">${piece}</button>`;
    }
    const cnt = sd => [...st.b].filter(ch => ch.toLowerCase() === sd).length;
    return h + `</div><p class="ckcount">🔴 Red: ${cnt('r')} pieces · ⚫ Black: ${cnt('b')} pieces</p>`;
  },
  click(st, me, ui, el){
    const sq = el.dataset.i; if (sq == null || st.phase !== 'play' || st.win) return null;
    const i = +sq, myS = me === 0 ? 'r' : 'b';
    if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    const moves = ckMoves(st.b, myS, st.chain);
    if (moves.some(m => m[0] === i)) { ui.sel = i; ui.redraw(); return null; }
    const mv = moves.find(m => m[0] === ui.sel && m[1] === i);
    if (!mv) { if (ckOwn(st.b[i], myS) && moves.length && moves[0][2] != null) ui.toast('You have to jump when you can!'); return null; }
    ui.sel = null;
    return s => { ckApply(s, mv); if (s.chain != null) ui.sel = s.chain; };
  },
  bot(st, seat){
    const lvl = st.seats[seat].lvl == null ? 1 : st.seats[seat].lvl, t = ckBotPick(st.b, st.turn, lvl, st.chain);
    if (!t) return null; const mv = t.path[0];
    return s => ckApply(s, mv);
  },
  mini(st){ const out = []; for (let i = 0; i < 64; i++) { const pc = st.b[i]; if (ckOwn(pc, 'r') || ckOwn(pc, 'b')) out.push([i & 7, i >> 3, pc.toLowerCase() === 'r' ? '#d9381e' : '#222']); } return out; }
};

/* ======================= TIC-TAC-TOE ======================= */
const TT_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const ttWin = b => { for (const [a, c, d] of TT_LINES) if (b[a] !== '.' && b[a] === b[c] && b[a] === b[d]) return {w: b[a], line: [a, c, d]}; return [...b].includes('.') ? null : {w: 'd', line: []}; };
function ttBest(b, me, lvl){   // 0: random, 1: wins and blocks, 2: never loses
  const free = [...b].map((v, i) => v === '.' ? i : -1).filter(i => i >= 0), them = me === 'x' ? 'o' : 'x';
  const put = (bb, i, v) => bb.slice(0, i) + v + bb.slice(i + 1);
  if (lvl === 0 && rnd(3)) return free[rnd(free.length)];
  for (const v of [me, them]) for (const i of free) { const w = ttWin(put(b, i, v)); if (w && w.w === v) return i; }   // win, else block
  if (lvl < 2) return free.includes(4) && rnd(2) ? 4 : free[rnd(free.length)];
  const mm = (bb, turn) => { const w = ttWin(bb); if (w) return w.w === me ? 1 : w.w === 'd' ? 0 : -1;
    let best = turn === me ? -2 : 2; for (let i = 0; i < 9; i++) if (bb[i] === '.') { const v = mm(put(bb, i, turn), turn === 'x' ? 'o' : 'x'); best = turn === me ? Math.max(best, v) : Math.min(best, v); } return best; };
  let bi = free[0], bv = -3; for (const i of free) { const v = mm(put(b, i, me), them); if (v > bv || (v === bv && rnd(2))) { bv = v; bi = i; } } return bi;
}
G.tictac = {
  name: 'Tic-Tac-Toe', icon: '❌', min: 2, max: 2, twoP: true, prefer: 'sq', blurb: 'Get 3 in a row to win.',
  init(){ return {b: '.........', turn: 'x', last: -1, win: '', line: []}; },
  turnSeat(st){ return st.phase !== 'play' ? -1 : st.turn === 'x' ? 0 : 1; },
  status(st, me){
    if (st.phase === 'wait') return '⏳ Waiting for a second player…';
    const pn = i => esc(seatName(st, i));
    if (st.win === 'd') return '🤝 It\'s a tie! Nobody got 3 in a row.';
    if (st.win) { const w = st.win === 'x' ? 0 : 1; return w === me ? '🏆 You got 3 in a row! You win!' : `🎉 ${pn(w)} wins${me >= 0 ? ' this time. Good game!' : '!'}`; }
    const ts = this.turnSeat(st);
    if (ts === me) return `👉 Your turn! You're ${me === 0 ? '❌' : '⭕'}`;
    return isBot(st, ts) ? `🤔 ${pn(ts)} is thinking…` : `⏳ Waiting for ${pn(ts)}…`;
  },
  view(st, me){
    const myTurn = me >= 0 && this.turnSeat(st) === me;
    let h = '<div class="ttboard">';
    for (let i = 0; i < 9; i++) { const v = st.b[i]; h += `<button type="button" data-i="${i}" class="${v === '.' && myTurn ? 'can' : ''}${st.line && st.line.includes(i) ? ' won' : ''}${st.last === i ? ' last' : ''}" aria-label="square ${i + 1}">${v === 'x' ? '<svg class="tx" viewBox="0 0 100 100" aria-hidden="true"><path d="M24 24L76 76M76 24L24 76" stroke="currentColor" stroke-width="13" stroke-linecap="round"/></svg>' : v === 'o' ? '<svg class="to" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="27" fill="none" stroke="currentColor" stroke-width="13"/></svg>' : ''}</button>`; }
    return h + `</div><p class="ckcount">❌ ${esc(seatName(st, 0))} · ⭕ ${esc(seatName(st, 1))}</p>`;
  },
  click(st, me, ui, el){
    const sq = el.dataset.i; if (sq == null || st.phase !== 'play' || st.win) return null;
    const i = +sq; if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
    if (st.b[i] !== '.') return null;
    return s => ttPlay(s, i);
  },
  bot(st, seat){ const lvl = st.seats[seat].lvl == null ? 1 : st.seats[seat].lvl, i = ttBest(st.b, st.turn, lvl); return i == null ? null : s => ttPlay(s, i); },
  mini(st){ const out = []; for (let i = 0; i < 9; i++) if (st.b[i] !== '.') out.push([i % 3, Math.floor(i / 3), st.b[i] === 'x' ? '#d9381e' : '#2f6fd0']); return out; }
};
function ttPlay(s, i){
  if (s.b[i] !== '.' || s.win) return;
  s.b = s.b.slice(0, i) + s.turn + s.b.slice(i + 1); s.last = i;
  const w = ttWin(s.b);
  if (w) { s.win = w.w; s.line = w.line; s.phase = 'over'; } else s.turn = s.turn === 'x' ? 'o' : 'x';
}

/* ======================= EUCHRE ======================= */
const ER = '9TJQKA';
const sameColor = s => ({s: 'c', c: 's', h: 'd', d: 'h'})[s];
const effSuit = (cd, tr) => tr && cd[0] === 'J' && cd[1] === sameColor(tr) ? tr : cd[1];
function eRank(cd, tr, led){
  const s = effSuit(cd, tr);
  if (tr && s === tr) { if (cd[0] === 'J') return cd[1] === tr ? 200 : 190; return 100 + ER.indexOf(cd[0]); }
  if (s === led) return 10 + ER.indexOf(cd[0]);
  return 0;
}
const eLegal = (hand, st) => { if (!st.trick.length) return hand; const led = effSuit(st.trick[0].c, st.trump), f = hand.filter(cd => effSuit(cd, st.trump) === led); return f.length ? f : hand; };
function eDeal(st){
  const deck = shuffle([...'shdc'].flatMap(s => [...ER].map(r => r + s)));
  st.hands = [0, 1, 2, 3].map(i => deck.slice(i * 5, i * 5 + 5).join(','));
  st.up = deck[20]; st.kitty = deck.slice(21).join(',');
  st.trump = null; st.maker = -1; st.phase = 'bid1'; st.turn = (st.dealer + 1) % 4; st.passes = 0;
  st.trick = []; st.tricks = [0, 0]; st.lastTrick = null; st.note = `${seatName(st, st.dealer)} dealt. Turned up: ${SUIT[st.up[1]]}`;
}
const handOf = (st, i) => st.hands[i] ? st.hands[i].split(',').filter(Boolean) : [];
const setHand = (st, i, h) => { st.hands[i] = h.join(','); };
function eStrength(hand, tr){ let s = 0; for (const cd of hand) { if (cd[0] === 'J' && cd[1] === tr) s += 3; else if (cd[0] === 'J' && cd[1] === sameColor(tr)) s += 2.5; else if (cd[1] === tr) s += 1 + ER.indexOf(cd[0]) * .15; else if (cd[0] === 'A') s += .7; } return s; }
function eAfterTrick(s){
  if (s.trick.length < 4) { s.turn = (s.turn + 1) % 4; return; }
  const led = effSuit(s.trick[0].c, s.trump); let best = s.trick[0];
  for (const t of s.trick) if (eRank(t.c, s.trump, led) > eRank(best.c, s.trump, led)) best = t;
  s.tricks[best.s % 2]++; s.lastTrick = {cards: s.trick.slice(), w: best.s}; s.trick = []; s.turn = best.s;
  s.note = `${seatName(s, best.s)} took the trick.`;
  if (s.tricks[0] + s.tricks[1] === 5) {
    const mk = s.maker % 2, mt = s.tricks[mk];
    if (mt >= 3) { s.score[mk] += mt === 5 ? 2 : 1; s.note = mt === 5 ? `Team ${mk + 1} took all 5 tricks! +2` : `Team ${mk + 1} made it! +1`; }
    else { s.score[1 - mk] += 2; s.note = `Euchred! Team ${2 - mk} gets +2`; }
    if (s.score[0] >= 10 || s.score[1] >= 10) { s.phase = 'over'; s.win = s.score[0] >= 10 ? 0 : 1; }
    else { s.phase = 'handover'; s.turn = -1; s.handAt = Date.now(); }
  }
}
G.euchre = {
  name: 'Euchre', icon: '🃏', min: 4, max: 4, prefer: 'sq', bots: true, blurb: '4 players, 2 teams. First team to 10 points wins.',
  init(){ const st = {dealer: rnd(4), score: [0, 0], hands: ['', '', '', ''], trick: [], tricks: [0, 0], turn: -1}; return st; },
  start(st){ eDeal(st); },
  turnSeat(st){ return ['bid1', 'bid2', 'discard', 'play'].includes(st.phase) ? st.turn : -1; },
  team(st, i){ return `Team ${i % 2 + 1}`; },
  status(st, me){
    if (st.phase === 'wait') return 'Waiting for 4 players. Empty seats can be computer players.';
    if (st.phase === 'over') return `🏆 Team ${st.win + 1} wins the game! (${seatName(st, st.win)} & ${seatName(st, st.win + 2)})`;
    if (st.phase === 'handover') return esc(st.note) + ' Next hand coming…';
    const ts = st.turn, you = ts === me;
    const who = you ? 'You' : esc(seatName(st, ts));
    if (st.phase === 'bid1') return `${who}: order up ${SUIT[st.up[1]]} ${SUITNAME[st.up[1]]} or pass?`;
    if (st.phase === 'bid2') return `${who}: pick trump or pass?${ts === st.dealer ? ' (The dealer has to pick.)' : ''}`;
    if (st.phase === 'discard') return `${who}: ${you ? 'pick a card to throw away' : 'is throwing away a card'}.`;
    return you ? 'Your turn: play a card.' : `${who}'s turn.`;
  },
  view(st, me, ui){
    const tr = st.trump, seatAt = k => (Math.max(me, 0) + k) % 4;   // 0 = you (bottom), 1 = left, 2 = across, 3 = right
    // the dealer gets a big gold D chip, like the dealer button in poker
    const nameTag = i => `<div class="enmrow${i === st.dealer ? ' isdealer' : ''}"><div class="enm${st.turn === i && this.turnSeat(st) === i ? ' turn' : ''}${i % 2 ? ' t2' : ' t1'}">${esc(seatName(st, i))}${i === st.maker ? ' <small>called it</small>' : ''}</div>${i === st.dealer ? '<span class="edeal" title="Dealer"><b>D</b>Dealer</span>' : ''}</div>`;
    const played = i => { const t = st.trick.find(t => t.s === i); return t ? cardHTML(t.c, 'played') : ''; };
    const backs = i => { const n = handOf(st, i).length; return `<div class="backs">${'<span class="card back mini"></span>'.repeat(n)}</div>`; };
    let h = `<div class="etable">
      <div class="escore"><span class="t1">Team 1: <b>${st.score[0]}</b></span><span class="t2">Team 2: <b>${st.score[1]}</b></span>${tr ? `<span>Trump: <b class="${red(tr) ? 'redt' : ''}">${SUIT[tr]} ${SUITNAME[tr]}</b></span>` : ''}${st.phase === 'play' ? `<span>Tricks ${st.tricks[0]}–${st.tricks[1]}</span>` : ''}</div>
      <div class="epos top">${nameTag(seatAt(2))}${backs(seatAt(2))}</div>
      <div class="epos left">${nameTag(seatAt(1))}${backs(seatAt(1))}</div>
      <div class="epos right">${nameTag(seatAt(3))}${backs(seatAt(3))}</div>
      <div class="ecenter">
        ${['bid1', 'bid2'].includes(st.phase) || (st.phase === 'discard') ? `<div class="eup">${st.phase === 'bid1' || st.phase === 'discard' ? cardHTML(st.up) : '<span class="card back"></span>'}<small>${st.phase === 'bid2' ? 'turned down' : 'turned up'}</small></div>` : ''}
        <div class="etrick"><div class="p2">${played(seatAt(2))}</div><div class="p1">${played(seatAt(1))}</div><div class="p3">${played(seatAt(3))}</div><div class="p0">${played(seatAt(0))}</div></div>
      </div>
      <div class="epos bottom">${nameTag(seatAt(0))}</div></div>`;
    if (me >= 0) {
      const hand = handOf(st, me), myTurn = this.turnSeat(st) === me, legal = st.phase === 'play' && myTurn ? eLegal(hand, st) : st.phase === 'discard' && myTurn ? hand : [];
      const sorted = hand.slice().sort((a, b) => { const sa = effSuit(a, tr), sb = effSuit(b, tr); if (sa !== sb) return (sa === tr) - (sb === tr) || 'shdc'.indexOf(sa) - 'shdc'.indexOf(sb); return eRank(a, tr, sa) - eRank(b, tr, sb); });
      h += `<div class="hand">${sorted.map(cd => cardHTML(cd, legal.includes(cd) ? 'can' : (legal.length ? 'dim' : ''), `data-card="${cd}"`)).join('')}</div>`;
      if (myTurn && st.phase === 'bid1') h += `<div class="acts"><button type="button" class="go" data-act="order">${me === st.dealer ? 'Pick it up' : 'Order it up'} ${SUIT[st.up[1]]}</button><button type="button" data-act="pass">Pass</button></div>`;
      if (myTurn && st.phase === 'bid2') h += `<div class="acts">${[...'shdc'].filter(s => s !== st.up[1]).map(s => `<button type="button" class="go${red(s) ? ' redt' : ''}" data-act="call:${s}">${SUIT[s]} ${SUITNAME[s]}</button>`).join('')}${me !== st.dealer ? '<button type="button" data-act="pass">Pass</button>' : ''}</div>`;
    }
    if (st.lastTrick && st.phase === 'play' && !st.trick.length) h += `<div class="elast">Last trick: ${st.lastTrick.cards.map(t => cardHTML(t.c, 'mini')).join('')} → ${esc(seatName(st, st.lastTrick.w))}</div>`;
    return h;
  },
  act(st, me, a){
    if (this.turnSeat(st) !== me) return null;
    return s => this.doAct(s, me, a);
  },
  doAct(s, me, a){
    if (s.phase === 'bid1') {
      if (a === 'order') { s.trump = s.up[1]; s.maker = me; const h = handOf(s, s.dealer); h.push(s.up); setHand(s, s.dealer, h); s.phase = 'discard'; s.turn = s.dealer; s.note = `${seatName(s, me)} ordered up ${SUIT[s.trump]}.`; }
      else { s.passes++; s.note = `${seatName(s, me)} passed.`; if (s.passes >= 4) { s.phase = 'bid2'; s.passes = 0; } s.turn = (s.turn + 1) % 4; }
    } else if (s.phase === 'bid2') {
      if (a.startsWith('call:')) { s.trump = a.slice(5); s.maker = me; s.phase = 'play'; s.turn = (s.dealer + 1) % 4; s.note = `${seatName(s, me)} picked ${SUIT[s.trump]} ${SUITNAME[s.trump]}.`; }
      else if (me !== s.dealer) { s.turn = (s.turn + 1) % 4; s.note = `${seatName(s, me)} passed.`; }
    } else if (s.phase === 'discard' && a.startsWith('card:')) {
      const cd = a.slice(5), h = handOf(s, me).filter(x => x !== cd); setHand(s, me, h); s.phase = 'play'; s.turn = (s.dealer + 1) % 4;
    } else if (s.phase === 'play' && a.startsWith('card:')) {
      const cd = a.slice(5), h = handOf(s, me); if (!eLegal(h, s).includes(cd)) return;
      setHand(s, me, h.filter(x => x !== cd)); s.trick.push({s: me, c: cd}); eAfterTrick(s);
    }
  },
  click(st, me, ui, el){
    const cd = el.dataset.card, a = el.dataset.act;
    if (a) return this.act(st, me, a);
    if (cd) { if (this.turnSeat(st) !== me) { ui.toast('Wait for your turn!'); return null; }
      if (st.phase === 'play' && !eLegal(handOf(st, me), st).includes(cd)) { ui.toast('You have to follow the suit that was led!'); return null; }
      if (st.phase === 'play' || st.phase === 'discard') return this.act(st, me, 'card:' + cd); }
    return null;
  },
  bot(st, i){
    const h = handOf(st, i), lvl = st.seats[i].lvl == null ? 1 : st.seats[i].lvl, tr = st.trump;
    const partnerDeals = (st.dealer + 2) % 4 === i, iDeal = st.dealer === i, oppDeals = st.dealer % 2 !== i % 2;
    if (st.phase === 'bid1') {
      const sc = eStrength(h.concat(iDeal ? [st.up] : []), st.up[1]) + (lvl === 2 ? (partnerDeals ? .6 : oppDeals ? -.4 : 0) : 0);
      const go = lvl === 0 ? sc >= 5.2 || Math.random() < .08 : sc >= 4.2;
      return x => this.doAct(x, i, go ? 'order' : 'pass'); }
    if (st.phase === 'bid2') {
      let best = null, bs = -1; for (const su of 'shdc') if (su !== st.up[1]) { const v = eStrength(h, su); if (v > bs) { bs = v; best = su; } }
      const go = iDeal || (lvl === 0 ? bs >= 5 || Math.random() < .08 : lvl === 1 ? bs >= 4 : bs >= 3.8);
      return x => this.doAct(x, i, go ? 'call:' + best : 'pass'); }
    if (st.phase === 'discard') {
      let c;
      if (lvl === 0) c = pickOf(h);
      else {
        const offs = h.filter(cd => effSuit(cd, tr) !== tr && cd[0] !== 'A');
        const count = su => h.filter(cd => effSuit(cd, tr) === su).length;
        const lone = lvl === 2 ? offs.filter(cd => count(effSuit(cd, tr)) === 1) : [];   // throw away a lone card to run out of that suit
        const pool = (lone.length ? lone : offs.length ? offs : h).slice().sort((a, b) => eRank(a, tr, effSuit(a, tr)) - eRank(b, tr, effSuit(b, tr)));
        c = pool[0];
      }
      return x => this.doAct(x, i, 'card:' + c); }
    if (st.phase === 'play') {
      const legal = eLegal(h, st); let pick;
      if (lvl === 0) pick = pickOf(legal);
      else if (!st.trick.length) {
        const trumps = legal.filter(cd => effSuit(cd, tr) === tr).sort((a, b) => eRank(b, tr, tr) - eRank(a, tr, tr));
        const aces = legal.filter(cd => cd[0] === 'A' && effSuit(cd, tr) !== tr);
        if (lvl === 2 && st.maker % 2 === i % 2 && trumps.length && trumps[0][0] === 'J' && trumps[0][1] === tr) pick = trumps[0];   // the makers pull trump with the right bower
        else if (lvl === 2 && aces.length) pick = aces[0];
        else pick = legal.slice().sort((a, b) => eRank(b, tr, effSuit(b, tr)) - eRank(a, tr, effSuit(a, tr)))[0];
      } else {
        const led = effSuit(st.trick[0].c, tr); let win = st.trick[0]; for (const t of st.trick) if (eRank(t.c, tr, led) > eRank(win.c, tr, led)) win = t;
        const byRank = legal.slice().sort((a, b) => eRank(a, tr, led) - eRank(b, tr, led) || ER.indexOf(a[0]) - ER.indexOf(b[0]));
        const winners = byRank.filter(cd => eRank(cd, tr, led) > eRank(win.c, tr, led));
        const last = st.trick.length === 3;
        if (win.s % 2 === i % 2 && (lvl === 1 || last || eRank(win.c, tr, led) >= 100 + 4)) pick = byRank[0];   // partner has it
        else pick = winners[0] || byRank[0];
      }
      return x => this.doAct(x, i, 'card:' + pick);
    }
    return null;
  },
  between(st){ if (st.phase === 'handover' && Date.now() - (st.handAt || 0) > 3500) return s => { s.dealer = (s.dealer + 1) % 4; eDeal(s); }; return null; },
  mini(st){ return null; }, info(st){ return {trick: st.trick.length}; }
};

/* ======================= TEXAS HOLD'EM ======================= */
const PR = '23456789TJQKA';
function score5(cs){   // bigger is better: [category, ...tiebreak ranks]
  const r = cs.map(c => PR.indexOf(c[0])).sort((a, b) => b - a), su = cs.map(c => c[1]);
  const flush = su.every(s => s === su[0]);
  let uniq = [...new Set(r)], straight = 0;
  if (uniq.length === 5) { if (r[0] - r[4] === 4) straight = r[0]; else if (r[0] === 12 && r[1] === 3) straight = 3; }
  const cnt = {}; for (const x of r) cnt[x] = (cnt[x] || 0) + 1;
  const groups = Object.entries(cnt).map(([k, v]) => [v, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const g = groups.map(x => x[1]);
  if (straight && flush) return [8, straight];
  if (groups[0][0] === 4) return [7, ...g];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...g];
  if (flush) return [5, ...r];
  if (straight) return [4, straight];
  if (groups[0][0] === 3) return [3, ...g];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...g];
  if (groups[0][0] === 2) return [1, ...g];
  return [0, ...r];
}
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
function best7(cs){   // the best 5-card hand out of 5, 6 or 7 cards
  let best = null; const n = cs.length;
  const pick = (start, chosen) => { if (chosen.length === 5) { const sc = score5(chosen); if (!best || cmp(sc, best) > 0) best = sc; return; } for (let i = start; i <= n - (5 - chosen.length); i++) pick(i + 1, chosen.concat([cs[i]])); };
  pick(0, []); return best;
}
const HANDNAME = ['High card', 'Pair', 'Two pairs', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
const BB = 20, START = 1000;
const BLINDS = [20, 40, 60, 100, 150, 200, 300, 400, 600, 800, 1000, 1500, 2000];   // big blinds; the small blind is half
const hOpts = s => Object.assign({rebuy: true, late: true, mins: 0}, s.opts || {});
function hLevel(s, now = Date.now()){ const o = hOpts(s); return o.mins && s.startedAt ? Math.min(BLINDS.length - 1, Math.floor((now - s.startedAt) / (o.mins * 60000))) : 0; }
const hBB = s => s.bb || BB;
/* how long the player whose turn it is gets: 30 seconds, or a minute when the pot is big or the bet is a big part of their chips */
function hLimit(s){
  const i = s.turn; if (i < 0) return 0;
  const pot = s.put.reduce((a, b) => a + b, 0), toCall = s.curBet - s.bet[i];
  return pot >= hBB(s) * 10 || toCall >= Math.max(1, s.chips[i]) * .25 ? 60000 : 30000;
}
const hp = (st, i) => st.cards[i] ? st.cards[i].split(',') : [];
const inHand = (st, i) => !!st.cards[i] && !st.folded[i];
const canAct = (st, i) => inHand(st, i) && st.chips[i] > 0;
function hNext(st, i){ const n = st.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (canAct(st, j)) return j; } return -1; }
function hDeal(s){
  const n = s.seats.length;
  for (let i = 0; i < n; i++) { if (s.seats[i] && s.seats[i].leaving) s.seats[i] = null; if (!s.seats[i]) s.chips[i] = 0; else if (s.seats[i].fresh) { s.chips[i] = START; delete s.seats[i].fresh; } }
  const live = [...Array(n).keys()].filter(i => s.seats[i] && s.chips[i] > 0);
  if (live.length < 2) {
    if (!hOpts(s).rebuy && s.hand && live.length === 1) { s.phase = 'over'; s.champ = live[0]; s.turn = -1; s.note = `${seatName(s, live[0])} won all the chips!`; return; }   // no buying back in: last one with chips wins
    s.phase = 'wait'; s.note = 'Waiting for at least 2 players with chips.'; return;
  }
  const lv = hLevel(s), bigB = BLINDS[lv], up = s.bb && bigB > s.bb; s.bb = bigB; s.level = lv;
  const deck = shuffle([...'shdc'].flatMap(su => [...PR].map(r => r + su)));
  s.deck = deck.join(','); s.board = ''; s.cards = Array(n).fill(''); s.folded = Array(n).fill(false); s.bet = Array(n).fill(0); s.put = Array(n).fill(0); s.acted = Array(n).fill(false); s.win = null; s.shown = null;
  let k = 0; for (const i of live) { s.cards[i] = deck[k] + ',' + deck[k + 1]; k += 2; } s.deck = deck.slice(k).join(',');
  let d = s.dealer; do { d = (d + 1) % n; } while (!live.includes(d)); s.dealer = d;
  const nextLive = i => { do { i = (i + 1) % n; } while (!live.includes(i)); return i; };
  const sb = live.length === 2 ? d : nextLive(d), bb = nextLive(sb);
  const post = (i, amt) => { const a = Math.min(amt, s.chips[i]); s.chips[i] -= a; s.bet[i] += a; s.put[i] += a; };
  post(sb, bigB / 2); post(bb, bigB); s.curBet = bigB; s.minRaise = bigB; s.phase = 'pre'; s.hand = (s.hand || 0) + 1;
  s.turn = hNext(s, bb); s.note = up ? `⬆️ Blinds went up to ${bigB / 2}/${bigB}!` : `Hand ${s.hand}. ${seatName(s, sb)} and ${seatName(s, bb)} put in the blinds.`;
  if (s.turn < 0 || hDone(s)) hAdvance(s);
}
function hDone(s){   // betting round over?
  const live = s.seats.map((_, i) => i).filter(i => inHand(s, i));
  if (live.length <= 1) return true;
  const acting = live.filter(i => s.chips[i] > 0);
  if (!acting.length) return true;
  if (acting.length === 1 && s.bet[acting[0]] >= s.curBet) return true;
  return acting.every(i => s.acted[i] && s.bet[i] === s.curBet);
}
function hAdvance(s){
  const live = s.seats.map((_, i) => i).filter(i => inHand(s, i));
  if (live.length === 1) { const w = live[0], pot = s.put.reduce((a, b) => a + b, 0); s.chips[w] += pot; s.win = [{s: w, amt: pot}]; s.phase = 'show'; s.showAt = Date.now(); s.note = `${seatName(s, w)} wins ${pot} chips!`; s.turn = -1; return; }
  const deck = s.deck.split(','), board = s.board ? s.board.split(',') : [];
  if (s.phase === 'river') return hShowdown(s);
  const take = s.phase === 'pre' ? 3 : 1; board.push(...deck.splice(0, take)); s.board = board.join(','); s.deck = deck.join(',');
  s.phase = {pre: 'flop', flop: 'turn', turn: 'river'}[s.phase];
  s.bet = s.bet.map(() => 0); s.acted = s.acted.map(() => false); s.curBet = 0; s.minRaise = hBB(s);
  s.turn = hNext(s, s.dealer);
  if (s.turn < 0 || live.filter(i => s.chips[i] > 0).length <= 1) { s.turn = -1; s.runout = true; }   // everyone is all in: just deal the rest
}
function hShowdown(s){
  const n = s.seats.length, live = [...Array(n).keys()].filter(i => inHand(s, i)), board = s.board.split(',');
  const sc = {}; for (const i of live) sc[i] = best7(hp(s, i).concat(board));
  const levels = [...new Set(s.put.filter(x => x > 0))].sort((a, b) => a - b);
  let prev = 0; const won = {};
  for (const lv of levels) {
    const pot = s.put.reduce((t, p) => t + Math.max(0, Math.min(p, lv) - prev), 0);
    const elig = live.filter(i => s.put[i] >= lv);
    if (elig.length && pot) { let best = null; for (const i of elig) if (!best || cmp(sc[i], sc[best[0]]) > 0) best = [i]; else if (cmp(sc[i], sc[best[0]]) === 0) best.push(i);
      const share = Math.floor(pot / best.length); best.forEach((i, k) => { won[i] = (won[i] || 0) + share + (k === 0 ? pot - share * best.length : 0); }); }
    prev = lv;
  }
  for (const [i, a] of Object.entries(won)) s.chips[i] += a;
  s.win = Object.entries(won).map(([i, a]) => ({s: +i, amt: a, h: HANDNAME[sc[i][0]]}));
  s.shown = live; s.phase = 'show'; s.showAt = Date.now(); s.turn = -1; s.runout = false;
  s.note = s.win.map(w => `${seatName(s, w.s)} wins ${w.amt} with ${w.h}`).join(' · ');
}
function hAct(s, i, a, amt){
  if (s.turn !== i) return;
  const toCall = s.curBet - s.bet[i];
  const put = x => { x = Math.min(x, s.chips[i]); s.chips[i] -= x; s.bet[i] += x; s.put[i] += x; };
  if (a === 'fold') { s.folded[i] = true; s.note = `${seatName(s, i)} folded.`; }
  else if (a === 'call') { put(toCall); s.note = toCall > 0 ? `${seatName(s, i)} called ${toCall}.` : `${seatName(s, i)} checked.`; }
  else if (a === 'raise' || a === 'allin') {
    const target = a === 'allin' ? s.bet[i] + s.chips[i] : Math.max(amt, s.curBet + s.minRaise);
    const before = s.curBet; put(target - s.bet[i]);
    if (s.bet[i] > before) { if (s.bet[i] - before >= s.minRaise) s.minRaise = s.bet[i] - before; s.curBet = s.bet[i]; s.acted = s.acted.map((v, j) => j === i ? v : false); }
    s.note = s.chips[i] === 0 ? `${seatName(s, i)} is ALL IN!` : `${seatName(s, i)} raised to ${s.bet[i]}.`;
  }
  s.acted[i] = true;
  if (hDone(s)) hAdvance(s); else s.turn = hNext(s, i);
}
function hBotStrength(s, i){
  const h = hp(s, i), board = s.board ? s.board.split(',') : [];
  if (!board.length) { const a = PR.indexOf(h[0][0]), b = PR.indexOf(h[1][0]); let v = (a + b) / 24; if (a === b) v += .45; if (h[0][1] === h[1][1]) v += .08; return Math.min(1, v); }
  const sc = best7(h.concat(board)); return Math.min(1, sc[0] / 5 + (sc[1] || 0) / 60);
}
/* Mega Brain plays out the rest of the hand many times to see how often it wins */
function hEquity(s, i, sims = 220){
  const n = s.seats.length, mine = hp(s, i), board = s.board ? s.board.split(',') : [];
  const opps = [...Array(n).keys()].filter(j => j !== i && inHand(s, j)).length || 1;
  const seen = new Set(mine.concat(board)), deck = [...'shdc'].flatMap(su => [...PR].map(r => r + su)).filter(c => !seen.has(c));
  let wins = 0;
  for (let k = 0; k < sims; k++) {
    const d = shuffle(deck.slice()); let p = 0;
    const full = board.concat(d.slice(p, p + 5 - board.length)); p += 5 - board.length;
    const me = best7(mine.concat(full)); let res = 1;
    for (let o = 0; o < opps; o++) { const sc = best7([d[p], d[p + 1]].concat(full)); p += 2; const c = cmp(me, sc); if (c < 0) { res = 0; break; } if (c === 0) res = Math.min(res, .5); }
    wins += res;
  }
  return wins / sims;
}
function hBot(s, i){
  const lvl = s.seats[i].lvl == null ? 1 : s.seats[i].lvl, toCall = s.curBet - s.bet[i], r = Math.random(), pot = s.put.reduce((a, b) => a + b, 0);
  if (lvl === 0) {   // Rookie Robo: calls most bets, sometimes gets scared, raises once in a while
    if (toCall > hBB(s) * 3 && r < .25) return ['fold'];
    if (r > .92) return ['raise', s.curBet + s.minRaise];
    return ['call'];
  }
  if (lvl === 1) {
    const v = hBotStrength(s, i);
    if (toCall > 0 && v < .35 && toCall > hBB(s) && r > .2) return ['fold'];
    if (v > .7 && r > .4) return ['raise', s.curBet + Math.max(s.minRaise, hBB(s) * (2 + rnd(3)))];
    if (toCall > s.chips[i] * .5 && v < .6) return ['fold'];
    return ['call'];
  }
  const eq = hEquity(s, i), odds = toCall > 0 ? toCall / (pot + toCall) : 0;   // Mega Brain: thinks about its chances and the pot
  if (eq > .62 || (eq > .45 && r < .25) || (toCall === 0 && r < .08)) { const size = Math.max(s.curBet + s.minRaise, s.curBet + Math.round(pot * (eq > .75 ? .9 : .6) / 10) * 10); return ['raise', size]; }
  if (toCall === 0) return ['call'];
  if (eq >= odds + .05) return ['call'];
  return ['fold'];
}
const HAND_EX = [['Straight flush', 'Five in a row, all one suit', 'Ts,Js,Qs,Ks,As'], ['Four of a kind', 'Four cards the same', '9h,9d,9s,9c,4h'], ['Full house', 'Three the same plus a pair', 'Kh,Kd,Ks,5c,5h'],
  ['Flush', 'Five cards of one suit', '2d,7d,9d,Jd,Kd'], ['Straight', 'Five in a row', '5c,6h,7d,8s,9c'], ['Three of a kind', 'Three cards the same', '7s,7h,7d,Kc,2h'],
  ['Two pairs', 'Two different pairs', 'Jh,Jc,4s,4d,Ah'], ['Pair', 'Two cards the same', 'Qs,Qd,8h,5c,2s'], ['High card', 'Nothing else? Your biggest card counts', 'As,Jd,8c,6h,3s']];
G.holdem = {
  name: "Texas Hold'em", icon: '🎰', min: 2, max: 6, prefer: 'round', bots: true, chips: true, blurb: 'Everyone starts with 1,000 chips. Best hand wins the pot!',
  init(seats){ const n = seats; return {chips: Array(n).fill(START), cards: Array(n).fill(''), folded: Array(n).fill(false), bet: Array(n).fill(0), put: Array(n).fill(0), acted: Array(n).fill(false), board: '', deck: '', dealer: rnd(n), turn: -1, curBet: 0, minRaise: BB, hand: 0}; },
  limit: hLimit,
  timeUp(st){ const i = st.turn, toCall = st.curBet - st.bet[i]; return s => { hAct(s, i, toCall > 0 ? 'fold' : 'call'); s.note = `⏱️ ${seatName(s, i)} ran out of time and ${toCall > 0 ? 'folded' : 'checked'}.`; }; },
  start(st){ for (let i = 0; i < st.seats.length; i++) if (st.seats[i]) { st.chips[i] = START; delete st.seats[i].fresh; } st.startedAt = Date.now(); hDeal(st); },
  opts: hOpts, level: hLevel, blinds: BLINDS,
  turnSeat(st){ return ['pre', 'flop', 'turn', 'river'].includes(st.phase) ? st.turn : -1; },
  status(st, me){
    if (st.phase === 'wait') return st.hand ? esc(st.note || 'Waiting for players…') : 'Waiting for players. Start when everyone is sitting down.';
    if (st.phase === 'show') return '🏆 ' + esc(st.note);
    if (st.phase === 'over') return st.champ === me ? '🏆 You won all the chips! Great game!' : `🏆 ${esc(seatName(st, st.champ))} won the game!`;
    const ts = st.turn; if (ts < 0) return 'Dealing…';
    const toCall = st.curBet - st.bet[ts];
    return ts === me ? `Your turn. ${toCall > 0 ? `${toCall} to call.` : 'You can check.'}` : `${esc(seatName(st, ts))} is thinking…`;
  },
  view(st, me, ui){
    const n = st.seats.length, board = st.board ? st.board.split(',') : [], pot = st.put.reduce((a, b) => a + b, 0);
    const o = hOpts(st), lv = hLevel(st), nextIn = o.mins && st.startedAt && lv < BLINDS.length - 1 ? st.startedAt + (lv + 1) * o.mins * 60000 - Date.now() : 0;
    const clock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    let h = `<div class="pinfo"><span>Blinds <b>${hBB(st) / 2}/${hBB(st)}</b></span>${nextIn > 0 ? `<span>⬆️ Go up in <b class="bclock" data-until="${Date.now() + nextIn}">${clock(nextIn)}</b></span>` : ''}<span>${o.rebuy ? '🪙 Buy back in: on' : '🚫 No buying back in'}</span></div>`;
    if (st.phase === 'over' && st.champ != null) h += `<div class="pchamp">🏆 ${esc(seatName(st, st.champ))} won all the chips!</div>`;
    h += `<div class="ptable"><div class="pboard">${[0, 1, 2, 3, 4].map(k => board[k] ? cardHTML(board[k]) : '<span class="card slot"></span>').join('')}</div><div class="ppot">Pot: <b>${pot}</b></div></div><div class="pseats">`;
    for (let k = 0; k < n; k++) {
      const i = (Math.max(me, 0) + k) % n, s = st.seats[i]; if (!s) continue;
      const showCards = i === me || (st.shown && st.shown.includes(i));
      const won = st.win && st.win.find(w => w.s === i);
      h += `<div class="pseat${st.turn === i && this.turnSeat(st) === i ? ' turn' : ''}${st.folded[i] ? ' folded' : ''}${won ? ' won' : ''}${i === me ? ' me' : ''}">
        <div class="pn">${esc(s.name)}${i === st.dealer ? ' <span class="dbtn">D</span>' : ''}</div>
        <div class="pc">${st.cards[i] ? (showCards ? hp(st, i).map(cd => cardHTML(cd, 'mini')).join('') : '<span class="card back mini"></span><span class="card back mini"></span>') : '<small>sitting out</small>'}</div>
        <div class="pch">🪙 ${st.chips[i]}${st.bet[i] ? ` <span class="pbet">bet ${st.bet[i]}</span>` : ''}${st.folded[i] ? ' <small>folded</small>' : ''}${won ? ` <b class="pwon">+${won.amt}</b>` : ''}</div></div>`;
    }
    h += '</div>';
    const ts = this.turnSeat(st);
    /* the clock and the buttons always sit in the same place, so nothing jumps around: they just grey out when it isn't your turn */
    if (ts >= 0 && !isBot(st, ts) && st.turnAt) { const lim = hLimit(st); h += `<div class="ptimer" data-turnat="${st.turnAt}" data-limit="${lim}" data-mine="${ts === me ? 1 : 0}"><i></i><span>⏱️ ${esc(ts === me ? 'You have' : seatName(st, ts) + ' has')} <b>${Math.round(lim / 1000)}</b> seconds${lim > 30000 ? ' (big pot: 1 minute)' : ''}</span></div>`; }
    else h += `<div class="ptimer idle"><i></i><span>⏱️ ${ts >= 0 ? `${esc(seatName(st, ts))} is thinking…` : st.phase === 'show' ? 'Next hand coming…' : st.phase === 'over' ? 'Game over' : 'Waiting…'}</span></div>`;
    if (me >= 0 && st.seats[me]) {
      const inIt = st.cards[me] && !st.folded[me] && ['pre', 'flop', 'turn', 'river'].includes(st.phase) && st.chips[me] > 0;
      const mine = inIt && ts === me, dis = mine ? '' : ' disabled';
      const toCall = inIt ? st.curBet - st.bet[me] : 0, chips = st.chips[me] || 0, minTo = st.curBet + st.minRaise, maxTo = (st.bet[me] || 0) + chips;
      const r = Math.min(Math.max(maxTo, minTo), Math.max(minTo, ui.raise || minTo)), canRaise = mine && maxTo > minTo, canAll = mine && maxTo > st.curBet;
      h += `<div class="acts poker${mine ? '' : ' off'}"><button type="button" data-act="fold"${dis}>Fold</button><button type="button" class="go" data-act="call"${dis}>${toCall > 0 ? `Call ${Math.min(toCall, chips)}` : 'Check'}</button>`
        + `<span class="rz"><button type="button" data-rz="-1"${canRaise ? '' : ' disabled'}>−</button><b>${r}</b><button type="button" data-rz="1"${canRaise ? '' : ' disabled'}>+</button></span><button type="button" class="go raise" data-act="raise"${canRaise ? '' : ' disabled'}>${st.curBet ? `Raise to ${r}` : `Bet ${r}`}</button><button type="button" class="allin" data-act="allin"${canAll ? '' : ' disabled'}>All in (${maxTo})</button></div>`;
    }
    if (me >= 0 && st.seats[me] && st.chips[me] <= 0 && ['wait', 'show'].includes(st.phase)) h += hOpts(st).rebuy ? '<div class="acts"><button type="button" class="go" data-act="rebuy">🪙 Buy back in: 1,000 more chips</button></div>' : '<p class="gnote">You\'re out of chips. No buying back in this game, so you can watch the rest!</p>';
    h += `<div class="cztools"><button type="button" class="czhelp${ui.guide ? ' on' : ''}" data-guide="1"><span>📖 Poker rules</span><i></i></button></div>`;
    return h;
  },
  click(st, me, ui, el){
    if (el.dataset.guide) { ui.guide = !ui.guide; ui.redraw(); return null; }
    if (el.dataset.rz) { const minTo = st.curBet + st.minRaise, maxTo = st.bet[me] + st.chips[me]; ui.raise = Math.min(maxTo, Math.max(minTo, (ui.raise || minTo) + (+el.dataset.rz) * (st.curBet >= 200 ? 50 : 20))); ui.redraw(); return null; }
    const a = el.dataset.act; if (!a) return null;
    if (a === 'rebuy') { if (!hOpts(st).rebuy) return null; } if (a === 'rebuy') return s => { s.chips[me] = START; s.note = `${seatName(s, me)} got 1,000 more chips.`; };
    if (this.turnSeat(st) !== me) return null;
    const amt = ui.raise; ui.raise = 0;
    return s => hAct(s, me, a, Math.max(amt || 0, s.curBet + s.minRaise));
  },
  bot(st, i){ const [a, amt] = hBot(st, i); return s => hAct(s, i, a, amt || 0); },
  guide(){ return `<b class="czsh">📖 Texas Hold'em rules</b>
    <div class="rulesteps"><p><b>1.</b> Everyone gets 2 secret cards.</p><p><b>2.</b> 5 cards go face up in the middle, a few at a time. Everyone shares them.</p><p><b>3.</b> Make your best hand of 5 cards from your 2 and the 5 in the middle.</p><p><b>4.</b> Each round you can <b>Check</b> (pass), <b>Call</b> (match the bet), <b>Raise</b> (bet more) or <b>Fold</b> (give up this hand).</p><p><b>5.</b> The best hand at the end wins the pot. If everyone else folds, you win it!</p></div>
    <b class="czsh" style="margin-top:4px">🏆 Best hands, from top to bottom</b>
    <div class="hranks">${HAND_EX.map(([n, d, c]) => `<div class="hrank"><b>${n}</b><small>${d}</small><span>${c.split(',').map(x => cardHTML(x, 'tiny')).join('')}</span></div>`).join('')}</div>`; },
  between(st){
    if (st.runout && st.phase !== 'show') return s => { hAdvance(s); };
    if (st.phase === 'show' && Date.now() - (st.showAt || 0) > 5000) return s => { if (hOpts(s).rebuy) s.seats.forEach((x, i) => { if (x && x.bot && s.chips[i] <= 0) s.chips[i] = START; }); hDeal(s); };
    return null;
  },
  info(st){ return {board: st.board ? st.board.split(',').length : 0}; }
};

/* ======================= shared table rules ======================= */
window.GAMES = G;
window.GAME_KINDS = ['chess', 'checkers', 'tictac', 'euchre', 'holdem'];
window.BOT_NAMES = BOT_NAMES; window.BOTS = BOTS;
window.cardHTML = cardHTML;
/* how many game seats a table gives this game, and which chair each one uses */
window.gameSeats = (kind, table) => {
  const n = table.seats.length, gm = G[kind];
  if (gm.max === 2) return n === 6 ? [0, 3] : [0, 2];
  if (kind === 'euchre') return n === 6 ? [0, 1, 3, 4] : [0, 1, 2, 3];
  return [...Array(Math.min(n, gm.max)).keys()];
};
/* can someone sit down in this game now? returns the seat number or -1 */
window.openSeat = st => {
  const gm = G[st.kind];
  if (st.phase === 'over') return -1;
  if (st.kind === 'holdem' && st.phase !== 'wait' && !hOpts(st).late) return -1;   // the table chose: nobody joins after it starts
  for (let i = 0; i < st.seats.length; i++) if (!st.seats[i]) { if ((gm.max === 2 || gm.noLate) && st.phase !== 'wait') return -1; return i; }
  if (gm.bots) for (let i = 0; i < st.seats.length; i++) if (st.seats[i] && st.seats[i].bot) return i;   // a person can take a computer player's seat
  return -1;
};
window.newGame = (kind, table, me, gid) => {
  const gm = G[kind], chairs = window.gameSeats(kind, table);
  const st = Object.assign(gm.init(chairs.length), {kind, gid, table: table.id, chairs, seats: chairs.map(() => null), phase: 'wait', host: me.pid, made: Date.now()});
  st.seats[0] = {pid: me.pid, name: me.name};
  return st;
};
window.startGame = (st, withBots) => {
  const gm = G[st.kind];
  if (withBots) { let k = 0; st.seats = st.seats.map(s => s || Object.assign({bot: true}, BOTS[1], {name: BOTS[1].name + (k++ ? ' ' + (k) : '')})); }
  if (st.seats.filter(Boolean).length < gm.min) return false;
  st.phase = 'play';
  if (gm.start) gm.start(st);
  return true;
};
/* a person gets up from the table */
window.leaveGame = (s, seat) => {
  const nm = s.seats[seat] ? s.seats[seat].name : 'Someone';
  if (s.phase === 'wait' || s.phase === 'over') s.seats[seat] = null;
  else if (G[s.kind] && G[s.kind].leave) G[s.kind].leave(s, seat, nm);   // the newer games (hall/games2.js) say what happens themselves
  else if (s.kind === 'euchre') s.seats[seat] = {bot: true, name: 'Bot for ' + nm};
  else if (s.kind === 'holdem') { if (s.cards[seat] && !s.folded[seat]) { if (s.turn === seat && ['pre', 'flop', 'turn', 'river'].includes(s.phase)) hAct(s, seat, 'fold'); else s.folded[seat] = true; } s.seats[seat] = Object.assign({}, s.seats[seat], {leaving: true});
    if (['pre', 'flop', 'turn', 'river'].includes(s.phase) && hDone(s)) hAdvance(s); }
  else { s.win = s.kind === 'chess' ? (seat === 0 ? 'b' : 'w') : s.kind === 'tictac' ? (seat === 0 ? 'o' : 'x') : (seat === 0 ? 'b' : 'r'); s.phase = 'over'; }
  s.note = `${nm} left the table.`;
};
window.esc = esc;
})();
