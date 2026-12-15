// ─────────────────────────────────────────────────────────────
//  Lógica del juego (sin DOM)
// ─────────────────────────────────────────────────────────────

const rnd = n => Math.floor(Math.random() * n);
const pick = arr => arr[rnd(arr.length)];
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const roll = () => 1 + rnd(6);

// "1 en n" — con la Pata de conejo el número se divide a la mitad por cada pata (1 en 6 → 1 en 3)
function chance(n) {
  const patas = G.run ? G.run.amuletos.filter(a => a.id === 'patadeconejo' && a.fiado !== 0).length : 0;
  if (G.previewing) return false; // la proyección no cuenta con la suerte
  return Math.random() < Math.min(1, Math.pow(2, patas) / n);
}

const G = { run: null, hand: null, shop: null, busy: false };

// ── Combinaciones ──
// Recibe los valores en el orden jugado. Devuelve { key, scoring: [posiciones que puntúan] }.
function detectCombo(vals) {
  const n = vals.length;
  if (n === 0) return null;
  const byVal = {};
  vals.forEach((v, i) => (byVal[v] = byVal[v] || []).push(i));
  const groups = Object.entries(byVal)
    .map(([v, idx]) => ({ v: +v, idx }))
    .sort((a, b) => b.idx.length - a.idx.length || b.v - a.v);
  const g0 = groups[0], g1 = groups[1];
  const all = vals.map((_, i) => i);

  if (n === 5 && g0.idx.length === 5) return { key: 'generala', scoring: all };
  if (g0.idx.length >= 4) return { key: 'poker', scoring: g0.idx.slice(0, 4) };
  if (g0.idx.length === 3 && g1 && g1.idx.length >= 2) return { key: 'full', scoring: [...g0.idx, ...g1.idx.slice(0, 2)].sort((a, b) => a - b) };
  const distinct = groups.map(g => g.v);
  if (n === 5 && distinct.length === 5 && Math.max(...distinct) - Math.min(...distinct) === 4) return { key: 'escalera', scoring: all };
  for (let s = 3; s >= 1; s--) {
    if ([s, s + 1, s + 2, s + 3].every(v => byVal[v])) {
      return { key: 'escalerita', scoring: [s, s + 1, s + 2, s + 3].map(v => byVal[v][0]).sort((a, b) => a - b) };
    }
  }
  if (g0.idx.length === 3) return { key: 'trio', scoring: g0.idx };
  if (g0.idx.length === 2 && g1 && g1.idx.length === 2) return { key: 'doblepar', scoring: [...g0.idx, ...g1.idx].sort((a, b) => a - b) };
  if (g0.idx.length === 2) return { key: 'par', scoring: g0.idx };
  const maxV = Math.max(...vals);
  return { key: 'suelto', scoring: [vals.indexOf(maxV)] };
}

function comboBase(key) {
  const c = COMBOS[key], lv = G.run.levels[key];
  return { chips: c.chips + c.lvChips * (lv - 1), mult: c.mult + c.lvMult * (lv - 1), lv };
}

// Como detectCombo pero con dados reales: resuelve los comodines (Dado de Mandinga)
// probando todos los valores y quedándose con la jugada que más puntúa.
function evaluate(dice) {
  const base = dice.map(d => d.value);
  const wild = dice.map((d, i) => (d.type === 'mandinga' ? i : -1)).filter(i => i >= 0);
  if (!wild.length) return { ...detectCombo(base), vals: base };
  let best = null;
  for (let m = 0; m < 6 ** wild.length; m++) {
    const vals = [...base];
    let x = m;
    wild.forEach(i => { vals[i] = 1 + (x % 6); x = Math.floor(x / 6); });
    const det = detectCombo(vals);
    const b = comboBase(det.key);
    const est = (b.chips + det.scoring.reduce((s, p) => s + vals[p], 0)) * b.mult;
    if (!best || est > best.est) best = { ...det, vals, est };
  }
  return best;
}

// ── Partida ──
// Dados cargados: cada dado de la bolsa siempre cae en su número (value) y puede tener una mejora (type)
function newDie(type, value) { return { uid: G.run.nextUid++, type, value }; }

// stake = nivel de apuesta (0 = a los porotos). Ver APUESTAS en data.js.
function newRun(stake = 0) {
  const pool = shuffle(APARICIONES.filter(a => a.id !== 'mandinga'));
  // La primera noche no tenés amuletos: El Familiar no tendría gracia
  if (pool[0].id === 'familiar') pool.push(pool.shift());
  const bosses = [];
  for (let i = 0; i < NIGHTS - 1; i++) bosses.push(pool[i % pool.length]);
  bosses.push(APARICIONES.find(a => a.id === 'mandinga'));
  G.run = {
    night: 1, handIdx: 0, mangos: 4, stake,
    amuletos: [], consumibles: [],
    levels: Object.fromEntries(COMBO_KEYS.map(k => [k, 1])),
    bosses,
    bag: [], nextUid: 0,
    tragos: [], counters: {},
    flags: {},        // cosas que pasaron en la partida (ej: te comiste la empanada)
    skipOffers: {},   // qué trago da saltear cada mano ("noche-mano" → id)
    endless: false,   // modo infinito: se activa después de ganarle a Mandinga
    stats: { best: 0, bestName: '', plays: 0, manos: 0, combos: {} },
  };
  for (let v = 1; v <= 6; v++) for (let i = 0; i < PER_VALUE; i++) G.run.bag.push(newDie('comun', v));
  G.hand = null;
  G.shop = null;
}

// Objetivo base de una noche. Después de la 8 (modo infinito) crece ×1.8 por noche.
function nightTarget(night) {
  if (night <= TARGETS.length) return TARGETS[night - 1];
  const v = TARGETS[TARGETS.length - 1] * Math.pow(1.8, night - TARGETS.length);
  const mag = Math.pow(10, Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
}

function handTarget(night, idx) {
  let t = nightTarget(night) * HAND_MULT[idx];
  const st = G.run ? G.run.stake : 0;
  if (st >= 2) t *= 1.2; // Real envido
  if (st >= 5) t *= 1.2; // Retruco
  return t >= 1000 ? Math.round(t / 50) * 50 : Math.round(t / 10) * 10;
}

// En el modo infinito las apariciones se sortean; Mandinga vuelve cada 8 noches
function bossFor(night, idx) {
  if (idx !== 2) return null;
  const r = G.run;
  while (r.bosses.length < night) {
    const n = r.bosses.length + 1;
    r.bosses.push(n % NIGHTS === 0
      ? APARICIONES.find(a => a.id === 'mandinga')
      : pick(APARICIONES.filter(a => a.id !== 'mandinga' && a !== r.bosses[r.bosses.length - 1])));
  }
  return r.bosses[night - 1];
}

function maxPlay() { return isBoss('basilisco') ? 4 : MAX_PLAY; }
function maxConsumibles() { return MAX_CONSUMIBLES + tragoCount('licor'); }

// La Contra (legendario) anula todas las apariciones
function hasContra() { return !!G.run && G.run.amuletos.some(a => a.id === 'contra'); }

function isBoss(id) { return !!(G.hand && G.hand.boss && G.hand.boss.id === id) && !hasContra(); }

// Cada amuleto que tenés es { id, ed, st }: ed es la edición (null, plateado, guarda, fileteado, embrujado)
// y st el estado de los que cambian con el tiempo (helado, ñandú, cementerio).
function activeAmuletos() {
  return G.run.amuletos
    .map((a, idx) => ({ def: AMULETO[a.id], ed: a.ed, idx, am: a }))
    .filter(a => !(isBoss('familiar') && a.idx === 0) && a.am.fiado !== 0); // un fiado vencido no anda
}

// ── Copiones: el Eco de la quebrada copia al de más a la izquierda; el Loro, al de su derecha ──
// Se pueden copiar los efectos de puntaje: los que miran cada dado puntuado y los que actúan al final de la jugada.
// No se copian los que cambian reglas (lugares, cambios, chances), dan plata entre manos o reaccionan a cambios.
const COPIABLES_POR_DADO = new Set(['cinta', 'bombilla', 'taba', 'chuspa', 'caracol', 'cuero', 'boleadoras', 'panuelo', 'chamame', 'sifon', 'alba', 'estrella']);
function isCopion(def) { return def.id === 'eco' || def.id === 'loro'; }
function canBeCopied(def) { return !isCopion(def) && (!!def.post || COPIABLES_POR_DADO.has(def.id)); }
// a = entrada de activeAmuletos(). Devuelve { ok, target, why }
function copyInfo(a, act = activeAmuletos()) {
  if (!isCopion(a.def)) return { ok: false, target: null, why: '' };
  const target = a.def.id === 'eco' ? act[0] : act.find(x => x.idx === a.idx + 1);
  if (!target || target.idx === a.idx) {
    return { ok: false, target: null, why: a.def.id === 'eco' ? 'Está en la punta: no tiene a nadie a su izquierda para copiar.' : 'No tiene ningún amuleto a su derecha.' };
  }
  const name = target.def.name;
  if (isCopion(target.def)) return { ok: false, target, why: `${name} es otro copión: no se copian entre ellos.` };
  if (!canBeCopied(target.def)) return { ok: false, target, why: `${name} no se puede copiar: su efecto no es de puntaje.` };
  return { ok: true, target, why: '' };
}

// Sacar dados de la bolsa alimenta al Cementerio de dados
function onDiceRemoved(n) {
  G.run.amuletos.filter(a => a.id === 'cementerio').forEach(a => (a.st += 0.5 * n));
}

// Agregar dados a la bolsa alimenta al Coleccionista
function onDiceAdded(n) {
  G.run.amuletos.filter(a => a.id === 'coleccionista').forEach(a => (a.st += 0.25 * n));
}

// Saca un amuleto (porque se lo comieron o se derritió)
function loseAmuleto(am) { G.run.amuletos = G.run.amuletos.filter(x => x !== am); }

// Lugares para amuletos: 5 + 1 por cada amuleto embrujado
function maxAmuletos() {
  return MAX_AMULETOS + G.run.amuletos.filter(a => a.ed === 'embrujado').length;
}

function hasAmuleto(id) { return activeAmuletos().find(a => a.def.id === id); }

function hasTrago(id) { return G.run.tragos.includes(id); }
// Cuántas veces lo tomaste (el whisky doble te puede servir dos del mismo)
function tragoCount(id) { return G.run.tragos.filter(t => t === id).length; }

// Saca dados de la bolsa hasta llenar la mesa. Devuelve los dados nuevos.
// fresh = cuentan para la servida (los de la primera tirada de la mano).
// d.bag apunta al dado de la bolsa: las cábalas lo cambian para siempre; d.value puede
// cambiar sólo por esta mano (por ejemplo, el Lobizón).
function drawToTable(fresh) {
  const h = G.hand;
  const drawn = [];
  while (h.dice.length < h.tableSize && h.draw.length) {
    const b = h.draw.pop();
    const d = { id: b.uid, bag: b, type: b.type, value: b.value, fresh, hidden: false, blocked: false };
    h.dice.push(d);
    drawn.push(d);
  }
  return drawn;
}

function startHand() {
  const r = G.run;
  const h = {
    target: handTarget(r.night, r.handIdx),
    score: 0, jugadas: 4, cambios: 3, tableSize: DICE_ON_TABLE,
    dice: [], selected: [], used: [],
    draw: shuffle(r.bag),
    boss: bossFor(r.night, r.handIdx), playsMade: 0,
    usedCombos: [],   // para El Duende y Mandinga
    cursed: null,     // número maldito de La Salamanca
  };
  G.hand = h;
  if (h.boss) PROGRESS.add('apariciones', h.boss.id);
  h.startNotes = [];
  activeAmuletos().forEach(a => a.def.onHandStart && a.def.onHandStart(h, a.am));
  h.cambios += tragoCount('pomelo');
  h.jugadas += tragoCount('cana');
  if (isBoss('salamanca')) {
    // Se queda con la mitad de los dados del número que más tenés: no salen en esta mano
    h.cursed = mostCommonValue();
    const mine = h.draw.filter(b => b.value === h.cursed);
    h.stolen = Math.floor(mine.length / 2);
    const gone = new Set(mine.slice(0, h.stolen).map(b => b.uid));
    h.draw = h.draw.filter(b => !gone.has(b.uid));
  }
  if (r.stake >= 4) h.cambios--; // Truco
  h.cambios = Math.max(0, h.cambios);
  const drawn = drawToTable(true);
  afterThrow(drawn);
  return drawn;
}

// El número que más se repite en la bolsa (si empatan, el más alto)
function mostCommonValue() {
  const c = [0, 0, 0, 0, 0, 0, 0];
  G.run.bag.forEach(b => c[b.value]++);
  let best = 6;
  for (let v = 6; v >= 1; v--) if (c[v] > c[best]) best = v;
  return best;
}

// El Duende y Mandinga no te dejan repetir combinación
function noRepeat() { return isBoss('duende') || isBoss('mandinga'); }

// Efectos de las apariciones después de cada tirada
function afterThrow(thrown) {
  const h = G.hand;
  if (isBoss('pombero')) {
    h.dice.forEach(d => (d.blocked = false));
    const cand = h.dice.filter(d => !h.selected.includes(d.id));
    if (cand.length) pick(cand).blocked = true;
  }
  if (isBoss('luzmala')) {
    thrown.forEach(d => (d.hidden = false));
    let hiddenCount = h.dice.filter(d => d.hidden).length;
    for (const d of shuffle(thrown)) {
      if (hiddenCount >= 2) break;
      d.hidden = true; hiddenCount++;
    }
  }
}

function dieById(id) { return G.hand.dice.find(d => d.id === id); }
function selectedDice() { return G.hand.selected.map(dieById); }
function tableDice() { return G.hand.dice.filter(d => !G.hand.selected.includes(d.id)); }

function toggleSelect(id) {
  const h = G.hand;
  const d = dieById(id);
  if (!d || d.blocked) return false;
  const i = h.selected.indexOf(id);
  if (i >= 0) { h.selected.splice(i, 1); return true; }
  if (h.selected.length >= maxPlay()) return false;
  h.selected.push(id);
  return true;
}

// Arrastrar: mueve un dado a la jugada o a la mesa, en la posición idx.
function moveDie(id, zone, idx) {
  const h = G.hand;
  const d = dieById(id);
  if (!d || d.blocked) return false;
  const wasSel = h.selected.indexOf(id);
  if (zone === 'tray') {
    if (wasSel < 0 && h.selected.length >= maxPlay()) return false;
    if (wasSel >= 0) { h.selected.splice(wasSel, 1); if (wasSel < idx) idx--; }
    h.selected.splice(Math.max(0, Math.min(idx, h.selected.length)), 0, id);
    return true;
  }
  // zona mesa
  if (wasSel >= 0) h.selected.splice(wasSel, 1);
  const others = tableDice().filter(x => x.id !== id);
  h.dice.splice(h.dice.indexOf(d), 1);
  const before = others[idx];
  if (before) h.dice.splice(h.dice.indexOf(before), 0, d);
  else h.dice.push(d);
  return true;
}

// "Cambiar": los dados elegidos se descartan
// y se sacan otros de la bolsa, como los descartes de Balatro.
function canReroll() {
  const h = G.hand;
  if (!h || !h.selected.length || h.cambios <= 0) return false;
  if (isBoss('viuda') && G.run.mangos < 1) return false;
  return true;
}

function discardSelected() {
  const h = G.hand;
  const dice = selectedDice();
  h.dice = h.dice.filter(d => !dice.includes(d));
  h.used.push(...dice);
  h.selected = [];
  const drawn = drawToTable(hasTrago('ginebra'));
  afterThrow(drawn);
  return drawn;
}

function doReroll() {
  const h = G.hand;
  h.cambios--;
  if (isBoss('viuda')) G.run.mangos--;
  const nCambiados = h.selected.length;
  activeAmuletos().forEach(a => a.def.onCambio && a.def.onCambio(a.am, nCambiados));
  return discardSelected();
}

function canPlay() {
  const h = G.hand;
  return !!h && h.selected.length > 0 && h.jugadas > 0;
}

// Calcula el puntaje y la secuencia de eventos para animar
function scorePlay(played) {
  const h = G.hand, r = G.run;
  const det = evaluate(played);
  const vals = det.vals;
  const base = comboBase(det.key);
  let chips = base.chips, mult = base.mult, money = 0;
  const broken = [];
  const events = [{ kind: 'combo', key: det.key, lv: base.lv, chips, mult }];

  const dead = (isBoss('mandinga') && (det.key === 'par' || det.key === 'doblepar'))
    || (noRepeat() && h.usedCombos.includes(det.key));
  if (dead) {
    events.push({ kind: 'boss', text: isBoss('duende') ? '¡El Duende ya la vio!' : '¡Mandinga se ríe!', chips: 0, mult: 0 });
    return { key: det.key, events, score: 0, chips: 0, mult: 0, money: 0, broken, grow: {} };
  }

  // Cada copia de un amuleto cuenta (con el Cambalache podés tener repetidos)
  const act0 = activeAmuletos();
  // Los copiones cuentan como una copia más del amuleto que copian (con el estado del original y el lugar del copión)
  const copias = act0.map(a => ({ a, c: copyInfo(a, act0) })).filter(x => x.c.ok);
  const all = id => [
    ...act0.filter(a => a.def.id === id),
    ...copias.filter(x => x.c.target.def.id === id).map(x => ({ ...x.c.target, idx: x.a.idx })),
  ];
  const cinta = all('cinta'), bomb = all('bombilla'), taba = all('taba'), chuspa = all('chuspa');
  const caracol = all('caracol'), cuero = all('cuero');
  const chamame = all('chamame'), sifon = all('sifon').filter(a => a.am.st > 0);
  const gatos = act0.filter(a => a.def.id === 'gatonegro'); // el gato crece una sola vez aunque lo copien
  const amGrow = []; // [amuleto, cuánto le suma a su estado] — se aplica al confirmar la jugada
  const bol = all('boleadoras'), panuelo = all('panuelo'), alba = all('alba');
  const poncho = all('poncho').length > 0;
  const lastPlay = h.jugadas === 1;
  // Boleadoras: el primero y el último de los dados QUE PUNTÚAN (los que metiste para descartar no cuentan)
  const primeroPunt = Math.min(...det.scoring), ultimoPunt = Math.max(...det.scoring);

  det.scoring.forEach(pos => {
    const d = played[pos];
    const val = vals[pos];
    // Cuántas veces puntúa este dado (las repeticiones se suman)
    const again = [];
    if (pos === primeroPunt || pos === ultimoPunt) again.push(...bol);
    if (val === 6) again.push(...panuelo);
    if (val >= 2 && val <= 5) again.push(...chamame);
    again.push(...sifon);
    if (lastPlay) again.push(...alba);
    const times = 1 + again.length;
    for (let t = 0; t < times; t++) {
      const v = (poncho && val === 1) ? 7 : val;
      chips += v;
      events.push({ kind: 'die', pos, text: (t > 0 ? '¡Otra vez! ' : '') + '+' + v, cls: 'chips', chips, mult });
      if (t > 0) events.push({ kind: 'amuleto', idx: again[t - 1].idx, text: '¡Otra vez!', cls: 'gold', chips, mult });
      // Efectos del tipo de dado
      if (d.type === 'asta') { chips += 20; events.push({ kind: 'die', pos, text: '+20 fichas', cls: 'chips', chips, mult }); }
      if (d.type === 'quebracho') { mult += 4; events.push({ kind: 'die', pos, text: '+4 multi', cls: 'mult', chips, mult }); }
      if (d.type === 'vidrio') { mult *= 2; events.push({ kind: 'die', pos, text: '×2 multi', cls: 'mult', chips, mult }); }
      if (d.type === 'oro') { money += 2; events.push({ kind: 'die', pos, text: '+$2', cls: 'gold', chips, mult }); }
      if (d.type === 'suerte') {
        if (chance(5)) { mult += 20; events.push({ kind: 'die', pos, text: '¡Suerte! +20 multi', cls: 'mult', chips, mult }); gatos.forEach(g => amGrow.push([g.am, 0.25])); }
        if (chance(15)) { money += 20; events.push({ kind: 'die', pos, text: '¡Suerte! +$20', cls: 'gold', chips, mult }); }
      }
      // Amuletos que miran cada dado
      if (val === 6) cinta.forEach(a => { mult += 3; events.push({ kind: 'amuleto', idx: a.idx, text: '+3 multi', cls: 'mult', chips, mult }); });
      if (val % 2 === 0) bomb.forEach(a => { mult += 1; events.push({ kind: 'amuleto', idx: a.idx, text: '+1 multi', cls: 'mult', chips, mult }); });
      if (val === 1) taba.forEach(a => { chips += 20; mult += 4; events.push({ kind: 'amuleto', idx: a.idx, text: '+20 fichas +4 multi', cls: 'mult', chips, mult }); });
      if (val % 2 === 1) chuspa.forEach(a => { chips += 15; events.push({ kind: 'amuleto', idx: a.idx, text: '+15 fichas', cls: 'chips', chips, mult }); });
      if ([1, 2, 3, 5].includes(val)) caracol.forEach(a => { mult += 5; events.push({ kind: 'amuleto', idx: a.idx, text: '+5 multi', cls: 'mult', chips, mult }); });
      if (val === 6) cuero.forEach(a => { mult *= 1.5; events.push({ kind: 'amuleto', idx: a.idx, text: '×1.5 multi', cls: 'mult', chips, mult }); });
    }
  });

  // Dados de plata que quedaron en la mesa (como el acero de Balatro)
  h.dice.filter(d => !played.includes(d) && d.type === 'plata').forEach(d => {
    mult *= 1.5;
    events.push({ kind: 'held', id: d.id, text: '×1.5 multi', cls: 'mult', chips, mult });
  });

  const ctx = { combo: det.key, played, vals, hand: h, run: r, grow: {}, amGrow, levelUp: null };
  const act = activeAmuletos();
  act.forEach(a => {
    let res = a.def.post ? a.def.post(ctx, a.am) : null;
    // Eco y Loro: repiten el efecto de final de jugada del que copian (los efectos por dado ya se sumaron arriba)
    if (isCopion(a.def)) {
      const c = copyInfo(a, act);
      res = c.ok && c.target.def.post ? c.target.def.post(ctx, c.target.am) : null;
    }
    if (res) {
      if (res.chips) { chips += res.chips; events.push({ kind: 'amuleto', idx: a.idx, text: `+${res.chips} fichas`, cls: 'chips', chips, mult }); }
      if (res.mult) { mult += res.mult; events.push({ kind: 'amuleto', idx: a.idx, text: `+${res.mult} multi`, cls: 'mult', chips, mult }); }
      if (res.xmult) { mult *= res.xmult; events.push({ kind: 'amuleto', idx: a.idx, text: `×${res.xmult} multi`, cls: 'mult', chips, mult }); }
    }
    // La edición se activa siempre, aunque el efecto del amuleto no aplique
    const ed = a.ed && EDICIONES[a.ed];
    if (ed && ed.chips) { chips += ed.chips; events.push({ kind: 'amuleto', idx: a.idx, text: `+${ed.chips} fichas`, cls: 'chips', chips, mult }); }
    if (ed && ed.mult) { mult += ed.mult; events.push({ kind: 'amuleto', idx: a.idx, text: `+${ed.mult} multi`, cls: 'mult', chips, mult }); }
    if (ed && ed.xmult) { mult *= ed.xmult; events.push({ kind: 'amuleto', idx: a.idx, text: `×${ed.xmult} multi`, cls: 'mult', chips, mult }); }
  });

  r.tragos.forEach((t, idx) => {
    if (t === 'fernet') { mult += 3; events.push({ kind: 'trago', idx, text: '+3 multi', cls: 'mult', chips, mult }); }
    if (t === 'tinto') { chips += 15; events.push({ kind: 'trago', idx, text: '+15 fichas', cls: 'chips', chips, mult }); }
    if (t === 'gancia' && h.playsMade === 0) { mult *= 1.5; events.push({ kind: 'trago', idx, text: '×1.5 multi', cls: 'mult', chips, mult }); }
  });

  if (SERVIDA_COMBOS.has(det.key) && played.length === 5 && played.every(d => d.fresh)) {
    mult *= 2;
    events.push({ kind: 'bonus', text: '¡SERVIDA! ×2', cls: 'gold', chips, mult });
  }

  // Los dados de damajuana se pueden romper
  det.scoring.forEach(pos => {
    const d = played[pos];
    if (d.type === 'vidrio' && chance(4)) {
      broken.push(d.id);
      events.push({ kind: 'die', pos, text: '¡Se rompió!', cls: 'mult', chips, mult, broken: true });
    }
  });

  const score = Math.floor(chips * mult);
  // Estrella fugaz: 1 en 4 de subir de nivel la combinación que jugaste
  all('estrella').forEach(a => {
    if (chance(4)) { ctx.levelUp = det.key; events.push({ kind: 'amuleto', idx: a.idx, text: `¡${COMBOS[det.key].name} sube de nivel!`, cls: 'gold', chips, mult }); }
  });
  return { key: det.key, events, score, chips, mult, money, broken, grow: ctx.grow, amGrow, levelUp: ctx.levelUp };
}

// Aplica una jugada ya puntuada. Devuelve qué pasó.
function commitPlay(played, result) {
  const h = G.hand, r = G.run;
  h.score += result.score;
  h.jugadas--;
  h.playsMade++;
  h.usedCombos.push(result.key);
  h.selected = [];
  r.mangos += result.money;
  Object.entries(result.grow).forEach(([k, v]) => (r.counters[k] = (r.counters[k] || 0) + v));
  (result.amGrow || []).forEach(([am, add]) => (am.st = (am.st || 0) + add));
  if (result.levelUp) r.levels[result.levelUp]++;
  if (result.broken.length) { r.bag = r.bag.filter(b => !result.broken.includes(b.uid)); onDiceRemoved(result.broken.length); }
  // Amuletos que cambian con cada jugada (ñandú crece, el helado se derrite)
  const notes = [];
  activeAmuletos().forEach(a => {
    const msg = a.def.afterPlay && a.def.afterPlay(a.am);
    if (msg) { notes.push(msg); loseAmuleto(a.am); }
  });
  if (result.score > r.stats.best) { r.stats.best = result.score; r.stats.bestName = COMBOS[result.key].name; }
  r.stats.plays = (r.stats.plays || 0) + 1;
  r.stats.combos = r.stats.combos || {};
  r.stats.combos[result.key] = (r.stats.combos[result.key] || 0) + 1;

  // Los dados jugados se van de la mesa
  h.dice = h.dice.filter(d => !played.includes(d));
  played.forEach(d => { if (!result.broken.includes(d.id)) h.used.push(d); });

  if (h.score >= h.target) {
    // Al terminar la mano: la empanada y el choclo se pueden comer
    activeAmuletos().forEach(a => {
      const msg = a.def.afterHand && a.def.afterHand(a.am, r);
      if (msg) { notes.push(msg); loseAmuleto(a.am); }
    });
    // Quiero vale cuatro: a los fiados les queda una mano menos
    r.amuletos.forEach(a => {
      if (a.fiado > 0 && --a.fiado === 0) notes.push(`Se venció el fiado: ${AMULETO[a.id].name} dejó de andar.`);
    });
    r.stats.manos = (r.stats.manos || 0) + 1;
    return { won: true, notes };
  }
  if (h.jugadas <= 0) return { lost: true, notes };

  let lobizon = false;
  if (isBoss('lobizon')) {
    // sólo por esta mano: en la bolsa el dado sigue siendo el mismo
    h.dice.forEach(d => { d.value = 7 - d.value; d.fresh = false; });
    lobizon = true;
  }
  const drawn = drawToTable(false);
  if (!h.dice.length) return { lost: true, empty: true, notes };
  afterThrow(drawn);
  return { rolled: drawn, lobizon, notes };
}

function handReward() {
  const r = G.run, h = G.hand;
  const lines = [
  ];
  // Envido: la Primera mano no da premio
  if (!(r.stake >= 1 && r.handIdx === 0)) lines.push({ text: `Ganaste la ${HAND_NAMES[r.handIdx].toLowerCase()}`, amount: HAND_REWARD[r.handIdx] });
  if (h.jugadas > 0) lines.push({ text: `Jugadas sin usar (${h.jugadas})`, amount: h.jugadas });
  const birras = r.tragos.filter(t => t === 'cerveza').length;
  if (birras) lines.push({ text: `Porrón de cerveza${birras > 1 ? ' ×' + birras : ''}`, amount: birras });
  const chanchos = activeAmuletos().filter(x => x.def.id === 'alcancia').length;
  if (chanchos) lines.push({ text: `Alcancía de chancho${chanchos > 1 ? ' ×' + chanchos : ''}`, amount: 4 * chanchos });
  const interest = Math.min(Math.floor(r.mangos / 5), hasAmuleto('plazofijo') ? 10 : 5);
  if (interest > 0) lines.push({ text: 'Intereses (1 cada 5 mangos)', amount: interest });
  // Contraflor al resto: el alquiler de los amuletos alquilados
  const alq = r.amuletos.filter(a => a.alquilado).length;
  if (alq) lines.push({ text: `Alquiler de amuletos (${alq})`, amount: -ALQUILER * alq });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0) };
}

// Avanza a la próxima mano. Devuelve true si se terminó la partida (ganada).
function advanceHand() {
  const r = G.run;
  if (r.night === NIGHTS && r.handIdx === 2 && !r.endless) return true;
  r.handIdx++;
  if (r.handIdx > 2) { r.handIdx = 0; r.night++; }
  return false;
}

// ── Bolsa ──
// Por número: cuántos hay en la bolsa y cuántos quedan por salir en esta mano.
function bagSummary() {
  const r = G.run, h = G.hand;
  const left = new Set((h ? h.draw : r.bag).map(b => b.uid));
  const rows = [1, 2, 3, 4, 5, 6].map(value => ({ value, total: 0, left: 0, dice: [] }));
  r.bag.forEach(b => {
    const row = rows[b.value - 1];
    row.total++;
    row.dice.push(b);
    if (left.has(b.uid)) row.left++;
  });
  const typeOrder = Object.keys(DIE_TYPES);
  rows.forEach(row => row.dice.sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type)));
  return rows;
}

// ── Cábalas ──
// Las que cambian un dado lo cambian también en la bolsa: queda así para siempre.
function makePermanent(d) {
  d.bag.value = d.value;
  d.bag.type = d.type;
  d.fresh = false;
  d.hidden = false;
}

function useCabala(slot) {
  const h = G.hand, r = G.run;
  const id = r.consumibles[slot];
  const cab = CABALA[id];
  const sel = selectedDice();
  if (sel.length < cab.min || sel.length > cab.max) {
    if (cab.min === cab.max) return { msg: cab.min === 1 ? 'Elegí exactamente 1 dado.' : `Elegí exactamente ${cab.min} dados.` };
    return { msg: `Elegí entre ${cab.min} y ${cab.max} dados.` };
  }
  let rolled = null, changed = sel;
  switch (id) {
    case 'soplar':
      rolled = discardSelected();
      changed = [];
      break;
    case 'pasar': sel[0].value = sel[0].value % 6 + 1; makePermanent(sel[0]); break;
    case 'bajar': sel[0].value = (sel[0].value + 4) % 6 + 1; makePermanent(sel[0]); break;
    case 'vuelta': sel[0].value = 7 - sel[0].value; makePermanent(sel[0]); break;
    case 'espejo':
      sel[1].value = sel[0].value;
      sel[1].type = sel[0].type;
      makePermanent(sel[1]);
      changed = [sel[1]];
      break;
    case 'gualicho':
      sel[0].type = pick(SPECIAL_TYPES.filter(t => t !== sel[0].type));
      sel[0].bag.type = sel[0].type; // sólo la mejora: el número de la bolsa no se toca
      PROGRESS.add('dados', sel[0].type);
      break;
    case 'mellizo': {
      const copy = newDie(sel[0].bag.type, sel[0].bag.value);
      r.bag.push(copy);
      onDiceAdded(1);
      h.draw.splice(rnd(h.draw.length + 1), 0, copy); // también puede salir en esta mano
      break;
    }
    case 'quemar': {
      if (r.bag.length - sel.length < MIN_BAG) return { msg: `La bolsa no puede tener menos de ${MIN_BAG} dados.` };
      const uids = sel.map(d => d.id);
      r.bag = r.bag.filter(b => !uids.includes(b.uid));
      onDiceRemoved(uids.length);
      h.dice = h.dice.filter(d => !sel.includes(d));
      h.selected = [];
      rolled = drawToTable(false);
      afterThrow(rolled);
      changed = [];
      break;
    }
    case 'madera': h.jugadas++; changed = []; break;
  }
  r.consumibles.splice(slot, 1);
  r.counters.cabalas = (r.counters.cabalas || 0) + 1;
  return { ok: true, rolled, changed, name: cab.name };
}

// ── Pulpería ──
function makeOffer() {
  const r = G.run;
  const pool = AMULETOS.filter(a => amuletoAvailable(a) && (allowRepeats() || !ownsAmuleto(a.id)));
  const amul = [];
  const nAmul = 2 + tragoCount('clerico');
  for (let i = 0; i < nAmul && pool.length; i++) amul.push(rollAmuletoItem(pool));
  const dice = [0, 1].map(() => rollDadoItem(0.6));
  const cons = [0, 1].map(() => {
    // Las velas (promesas) salen más que las cábalas: 2 de cada 3
    if (Math.random() < 0.35) { const c = pick(CABALAS); return { type: 'cabala', id: c.id, price: c.price, sold: false }; }
    return { type: 'promesa', id: pick(COMBO_KEYS), price: 2, sold: false };
  });
  const packs = shuffle(PACKS).slice(0, 2).map(p => ({ type: 'pack', id: p.id, price: p.price, sold: false }));
  return [...amul, ...dice, ...cons, ...packs];
}

// Amuleto al azar: primero se sortea la rareza (70/25/5) y después uno de esa rareza. Lo saca del pool.
function rollAmuletoItem(pool) {
  let roll100 = Math.random() * 100, rarity = 'comun';
  for (const [k, v] of Object.entries(RAREZAS)) { if (roll100 < v.weight) { rarity = k; break; } roll100 -= v.weight; }
  const ofRarity = pool.filter(a => a.rarity === rarity);
  const a = pick(ofRarity.length ? ofRarity : pool);
  pool.splice(pool.indexOf(a), 1);
  const ed = rollEdicion();
  const item = { type: 'amuleto', id: a.id, ed, price: a.price + (ed ? EDICIONES[ed].price : 0), sold: false };
  // Según la apuesta, algunos salen clavados, fiados o alquilados (uno solo de los tres)
  const st = G.run.stake;
  if (st >= 3 && Math.random() < FLAG_CHANCE) item.clavado = true;
  else if (st >= 6 && Math.random() < FLAG_CHANCE) item.fiado = true;
  else if (st >= 7 && Math.random() < FLAG_CHANCE) { item.alquilado = true; item.price = 1; }
  return item;
}

// Dado al azar: un número cualquiera, con mejora según la chance
function rollDadoItem(chance) {
  const mejora = Math.random() < chance ? pick(SPECIAL_TYPES) : 'comun';
  return { type: 'dado', id: mejora, value: roll(), price: DIE_TYPES[mejora].price, sold: false };
}

// ── Paquetes ──
// ── Amuletos repetidos: sin el Cambalache no salen en la pulpería ni en los paquetes. Lo que ya está a la venta se puede comprar igual (aunque hayas vendido el Cambalache) ──
// Algunos amuletos sólo aparecen en ciertos momentos (el Mondongo, después de comerte la empanada)
function amuletoAvailable(def) { return !def.available || def.available(G.run); }

function ownsAmuleto(id) { return G.run.amuletos.some(a => a.id === id); }
function allowRepeats() { return G.run.amuletos.some(a => a.id === 'cambalache'); }
function inShopWindow(id) { return !!G.shop && G.shop.items.some(i => i.type === 'amuleto' && !i.sold && i.id === id); }

function openPack(packId) {
  const r = G.run, p = PACK[packId];
  let choices = [];
  if (p.kind === 'amuleto') {
    const pool = AMULETOS.filter(a => amuletoAvailable(a) && (allowRepeats() || (!ownsAmuleto(a.id) && !inShopWindow(a.id))));
    for (let i = 0; i < p.show && pool.length; i++) choices.push(rollAmuletoItem(pool));
  }
  if (p.kind === 'cabala') choices = shuffle(CABALAS).slice(0, p.show).map(c => ({ type: 'cabala', id: c.id }));
  if (p.kind === 'promesa') choices = shuffle(COMBO_KEYS).slice(0, p.show).map(k => ({ type: 'promesa', id: k }));
  if (p.kind === 'dado') choices = Array.from({ length: p.show }, () => rollDadoItem(0.85));
  choices.forEach(c => { c.price = 0; c.sold = false; });
  G.pack = { id: packId, choices };
}

function canTake(item) {
  const r = G.run;
  if (item.type === 'amuleto' && item.ed !== 'embrujado' && r.amuletos.length >= maxAmuletos()) return false;
  if (item.type === 'cabala' && r.consumibles.length >= maxConsumibles()) return false;
  return true;
}

function takeItem(item) {
  const r = G.run;
  discoverItem(item);
  if (item.type === 'amuleto') {
    const init = AMULETO[item.id].init;
    r.amuletos.push({
      id: item.id, ed: item.ed || null, st: init === undefined ? null : init,
      clavado: !!item.clavado, fiado: item.fiado ? FIADO_MANOS : null, alquilado: !!item.alquilado,
    });
  }
  if (item.type === 'cabala') r.consumibles.push(item.id);
  if (item.type === 'promesa') r.levels[item.id]++;
  if (item.type === 'dado') { r.bag.push(newDie(item.id, item.value)); onDiceAdded(1); }
}

function discoverItem(item) {
  if (item.type === 'amuleto') { PROGRESS.add('amuletos', item.id); if (item.ed) PROGRESS.add('ediciones', item.ed); }
  if (item.type === 'cabala') PROGRESS.add('cabalas', item.id);
  if (item.type === 'dado') PROGRESS.add('dados', item.id);
}

function choosePackItem(i) {
  const item = G.pack && G.pack.choices[i];
  if (!item || !canTake(item)) return false;
  takeItem(item);
  G.pack = null;
  return true;
}

// Sortea la edición de un amuleto (la mayoría sale sin edición)
function rollEdicion() {
  let x = rnd(100);
  for (const [k, e] of Object.entries(EDICIONES)) { if (x < e.chance) return k; x -= e.chance; }
  return null;
}

// Grapa: los primeros amuletos de la vidriera salen gratis (uno por grapa).
// Si refrescás la mercadería sin usarla, la grapa sigue valiendo en la nueva.
function aplicarGratis(items) {
  let n = G.shop ? G.shop.gratis : 0;
  for (const it of items) {
    if (n <= 0) break;
    if (it.type === 'amuleto' && !it.sold) { it.price = 0; it.gratis = true; n--; }
  }
  return items;
}

// Ajenjo y Coñac: un amuleto de regalo (Embrujado o raro) que se agrega a la vidriera, gratis.
// No se va al pedir otra mercadería: queda hasta que te lo llevás o te vas.
function regalosDeTragos(nAjenjo, nConac, ofrecidos) {
  const pool = AMULETOS.filter(a => amuletoAvailable(a) && (allowRepeats() || !ownsAmuleto(a.id)) && !ofrecidos.includes(a.id));
  const regalos = [];
  const regalar = (desde, trago) => {
    if (!desde.length) return;
    const it = rollAmuletoItem(desde);
    pool.splice(pool.indexOf(AMULETO[it.id]), 1);
    delete it.clavado; delete it.fiado; delete it.alquilado;
    if (trago === 'ajenjo') it.ed = 'embrujado';
    Object.assign(it, { price: 0, gratis: true, regalo: trago });
    regalos.push(it);
  };
  for (let i = 0; i < nConac; i++) regalar(pool.filter(a => a.rarity === 'raro'), 'conac');
  for (let i = 0; i < nAjenjo; i++) regalar(pool.slice(), 'ajenjo');
  return regalos;
}

function openShop() {
  const r = G.run, cuenta = id => tragoCount(id);
  const grapas = cuenta('grapa'), ajenjos = cuenta('ajenjo'), conacs = cuenta('conac'), hesp = cuenta('hesperidina');
  r.tragos = r.tragos.filter(t => !TRAGO[t].pulperia);
  G.shop = { items: [], refreshCost: 3, gratis: grapas, refrescosGratis: 2 * hesp };
  const oferta = aplicarGratis(makeOffer());
  const ofrecidos = oferta.filter(i => i.type === 'amuleto').map(i => i.id);
  G.shop.items = [...regalosDeTragos(ajenjos, conacs, ofrecidos), ...oferta];
}

function canBuy(item) {
  const r = G.run;
  if (item.sold || r.mangos < item.price) return false;
  if (item.type === 'pack') return true;
  // Uno embrujado trae su propio lugar, así que entra aunque estés lleno
  return canTake(item);
}

function buy(i) {
  const r = G.run, item = G.shop.items[i];
  if (!canBuy(item)) return false;
  r.mangos -= item.price;
  item.sold = true;
  if (item.gratis && !item.regalo) G.shop.gratis--;
  if (item.type === 'pack') { PROGRESS.add('paquetes', item.id); openPack(item.id); }
  else takeItem(item);
  return true;
}

// Sacar un dado elegido de la bolsa (en la pulpería)
function canRemoveDie() {
  const r = G.run;
  return r.mangos >= REMOVE_DIE_PRICE && r.bag.length > MIN_BAG;
}

function removeDie(uid) {
  const r = G.run;
  if (!canRemoveDie()) return false;
  const i = r.bag.findIndex(b => b.uid === uid);
  if (i < 0) return false;
  r.mangos -= REMOVE_DIE_PRICE;
  onDiceRemoved(1);
  r.bag.splice(i, 1);
  return true;
}

function sellPrice(a) {
  if (a.alquilado) return 1; // lo pagaste $1, no es negocio
  const base = AMULETO[a.id].price + (a.ed ? EDICIONES[a.ed].price : 0);
  return Math.max(1, Math.floor(base / 2));
}

function sellCabalaPrice(id) { return Math.max(1, Math.floor(CABALA[id].price / 2)); }

function sellCabala(slot) {
  const r = G.run;
  const id = r.consumibles[slot];
  if (!id) return false;
  r.mangos += sellCabalaPrice(id);
  r.consumibles.splice(slot, 1);
  return true;
}

function sellAmuleto(idx) {
  const r = G.run;
  // No se puede vender uno embrujado si eso te deja con más amuletos que lugares
  const a = r.amuletos[idx];
  if (a.clavado) return 'clavado';
  if (a.ed === 'embrujado' && r.amuletos.length - 1 > maxAmuletos() - 1) return false;
  r.mangos += sellPrice(a);
  r.amuletos.splice(idx, 1);
  return true;
}

// ── Saltear manos: te dan un trago (como las etiquetas de Balatro) ──
// Qué trago da saltear una mano. Se sortea entre los que todavía no tomaste
// (el porrón se acumula y los "al toque" se pueden repetir, así que siempre pueden salir).
// Con el whisky servido no sale la ginebra: doble no le agrega nada.
function tragoOfrecible(t) {
  const r = G.run;
  if (t.stack || t.alToque) return true;
  if (r.tragos.includes(t.id)) return false;
  return !(t.id === 'ginebra' && r.tragos.includes('whisky'));
}

function skipOffer(night, idx) {
  const r = G.run, key = night + '-' + idx;
  const cur = r.skipOffers[key];
  if (cur && tragoOfrecible(TRAGO[cur])) return cur;
  const other = r.skipOffers[night + '-' + (1 - idx)];
  const pool = TRAGOS.filter(t => tragoOfrecible(t) && t.id !== other);
  return (r.skipOffers[key] = pick(pool).id);
}

function canSkip() { return G.run.handIdx < 2; }

// Tomarse un trago: los "al toque" pagan en el momento y no quedan; el resto queda en la lista.
// Devuelve la plata que dio (para el cartelito).
function tomarTrago(id) {
  const r = G.run;
  if (id === 'sidra') { r.mangos += 8; return 8; }
  if (id === 'vermu') { const g = Math.min(Math.max(r.mangos, 0), VERMU_TOPE); r.mangos += g; return g; }
  if (id === 'amargo') { const g = Math.min(AMARGO_POR * r.amuletos.length, AMARGO_TOPE); r.mangos += g; return g; }
  if (id === 'champana') {
    const key = pick(COMBO_KEYS);
    r.levels[key] += 2;
    (G.ultimasSubidas = G.ultimasSubidas || []).push(key);
    return 0;
  }
  r.tragos.push(id);
  return 0;
}

function skipHand() {
  const r = G.run;
  if (!canSkip()) return null;
  const id = skipOffer(r.night, r.handIdx);
  // Whisky doble: el próximo trago (que no sea otro whisky) viene dos veces
  const doble = id !== 'whisky' && r.tragos.includes('whisky');
  if (doble) r.tragos.splice(r.tragos.indexOf('whisky'), 1);
  G.ultimasSubidas = [];
  let plata = tomarTrago(id);
  if (doble) plata += tomarTrago(id);
  G.ultimoTrago = { id, doble, plata, subidas: G.ultimasSubidas };
  r.counters.salteadas = (r.counters.salteadas || 0) + 1;
  PROGRESS.add('tragos', id);
  r.handIdx++;
  return id;
}

function startEndless() { G.run.endless = true; }

// ── Ordenar la mesa ──
function sortTable(mode) {
  const h = G.hand;
  const key = d => (d.hidden ? 99 : d.type === 'mandinga' ? 7 : d.value);
  const typeOrder = Object.keys(DIE_TYPES);
  const table = tableDice().sort((a, b) => mode === 'tipo'
    ? typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type) || key(a) - key(b)
    : key(a) - key(b) || typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
  h.dice = [...table, ...selectedDice()];
}

// Reordenar amuletos arrastrando: saca el de 'from' y lo mete en 'to' (índice ya sin él)
function moveAmuleto(from, to) {
  const a = G.run.amuletos;
  if (from < 0 || from >= a.length) return;
  const [id] = a.splice(from, 1);
  a.splice(Math.max(0, Math.min(to, a.length)), 0, id);
}

// Lo que cuesta pedir otra mercadería ahora (con la Hesperidina, las primeras salen gratis)
function precioRefresco() { return G.shop.refrescosGratis > 0 ? 0 : G.shop.refreshCost; }

function refreshShop() {
  const r = G.run, s = G.shop;
  const precio = precioRefresco();
  if (r.mangos < precio) return false;
  r.mangos -= precio;
  if (s.refrescosGratis > 0) s.refrescosGratis--;
  else s.refreshCost++;
  // Los regalos del Ajenjo y el Coñac que no te llevaste se quedan en la vidriera
  const regalos = s.items.filter(i => i.regalo && !i.sold);
  s.items = [...regalos, ...aplicarGratis(makeOffer())];
  return true;
}
