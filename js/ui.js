// ─────────────────────────────────────────────────────────────
//  Interfaz: render, animaciones, modales y eventos
// ─────────────────────────────────────────────────────────────

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Math.round(n).toLocaleString('es-AR');

// Atributos del tooltip con el texto escapado: si una descripción tiene comillas (ej: "1 en N")
// no puede romper el HTML (pasaba con la Pata de conejo: el texto aparecía suelto encima de los amuletos)
const escAttr = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function tipAttrs(title, body) { return `data-tip-title="${escAttr(title)}" data-tip="${escAttr(body)}"`; }

// ── Pantallas ──
// La pantalla de inicio se achica hasta entrar entera en la ventana (si no, los botones quedaban afuera)
function fitTitle() {
  const box = document.querySelector('.title-box');
  if (!box) return;
  box.style.transform = '';
  const s = Math.min(1, (innerHeight - 24) / box.offsetHeight, (innerWidth - 16) / box.offsetWidth);
  if (s < 1) box.style.transform = `scale(${s})`;
}
// En pantallas grandes los dados se dibujan a escala 6 (108px) para que el pixel art no se estire borroso
const BIG_SCREEN = matchMedia('(min-width: 1600px) and (min-height: 950px)');
function updateDieScale() {
  const s = BIG_SCREEN.matches ? 6 : 5;
  if (s === DIE_SCALE) return;
  DIE_SCALE = s;
  if (document.body.dataset.screen === 'game' && typeof G !== 'undefined' && G && G.hand) renderTable();
}
updateDieScale();
// Mandinga ocupa el alto que deja la mesa: se mete un quinto detrás del paño y crece de a 24px
// (el ancho del sprite) para que los píxeles queden parejos
function updateRivalSize() {
  const rv = $('#rival');
  if (!rv || !rv.offsetParent) return;
  const size = Math.max(120, Math.min(384, Math.floor(rv.clientHeight * 1.2 / 24) * 24)); // un quinto queda detrás del paño
  $('#main').style.setProperty('--rv', size + 'px');
}
if (window.ResizeObserver) new ResizeObserver(updateRivalSize).observe($('#rival'));
// Las fuentes llegan después (no frenan la carga): cuando terminan, la pantalla de inicio se vuelve a acomodar
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (document.body.dataset.screen === 'title') fitTitle(); });
window.addEventListener('resize', () => { if (document.body.dataset.screen === 'title') fitTitle(); updateDieScale(); });

function showScreen(name) {
  $('#title-screen').classList.toggle('hidden', name !== 'title');
  $('#game-screen').classList.toggle('hidden', name !== 'game');
  document.body.dataset.screen = name;
  if (name === 'title') fitTitle();
}

// ── Render del juego ──
function render() {
  const r = G.run, h = G.hand;
  if (!r || !h) return;

  const bossPanel = $('.boss-panel');
  bossPanel.classList.toggle('is-boss', !!h.boss);
  // En la pizarra, el retrato de la aparición de esta mano
  const retrato = h.boss ? h.boss.id : 'none';
  if (bossPanel.dataset.retrato !== retrato) {
    bossPanel.dataset.retrato = retrato;
    $('#side-mandinga').innerHTML = h.boss ? bossImg(h.boss.id, 3) : spriteImg('mandinga', 3);
  }
  $('#rival').classList.toggle('is-boss', !!h.boss && !hasContra());
  $('#hand-name').textContent = h.boss ? h.boss.name : HAND_NAMES[r.handIdx];
  $('#boss-rule').textContent = h.boss
    ? (hasContra() ? 'La Contra te protege: esta aparición no tiene ningún efecto.' : h.boss.desc + (h.cursed ? ` Se quedó con ${h.stolen} dado${h.stolen === 1 ? '' : 's'} de ${h.cursed}.` : ''))
    : `Noche ${r.night}: llegá al objetivo antes de quedarte sin jugadas.`;
  $('#target').textContent = fmt(h.target);
  $('#score').textContent = fmt(h.score);
  $('#jugadas').textContent = h.jugadas;
  $('#cambios').textContent = h.cambios;
  $('#jugadas-palitos').innerHTML = palitosHTML(h.jugadas);
  $('#cambios-palitos').innerHTML = palitosHTML(h.cambios);
  // Avance hacia el objetivo, como una raya de tiza
  const pct = Math.min(100, (h.score / h.target) * 100);
  $('#avance').style.width = pct + '%';
  $('#avance').classList.toggle('lleno', pct >= 100);
  // Consejo de primera vez: al tener el primer amuleto, Mandinga avisa que el orden importa
  if (r.amuletos.length && !G.busy && document.body.dataset.screen === 'game' && $('#modal').classList.contains('hidden') && PROGRESS.tip('armado')) {
    setTimeout(() => rivalSay('Los amuletos se activan de izquierda a derecha: el orden importa. Con la A ves tu armado.', 'normal', 7000), 1500);
  }
  // Última jugada: la pizarra late y Mandinga se arrima a la mesa (y te lo dice, una vez por mano)
  const ultima = h.jugadas === 1 && h.score < h.target;
  $('.cuenta').classList.toggle('ultima', ultima);
  $('#rival').classList.toggle('acecha', ultima);
  document.body.classList.toggle('ultima-jugada', ultima);
  if (ultima && !h.avisoUltima) {
    h.avisoUltima = true;
    setTimeout(() => rivalSay(pick(RIVAL_DICE.ultima), 'risa', 3200), 700);
  }
  $('#mangos').textContent = '$' + r.mangos;
  $('#noche').textContent = r.endless ? `${r.night} ∞` : `${r.night}/${NIGHTS}`;
  $('#apuesta').textContent = `Apuesta: ${APUESTAS[r.stake].name}`;

  renderAmuletos($('#amuletos'));
  renderConsumibles();
  renderTragos();
  renderTable();
  renderPreview();

  $('#btn-reroll').disabled = G.busy || !canReroll();
  $('#btn-play').disabled = G.busy || !canPlay();
  $('#btn-reroll').textContent = isBoss('viuda') ? 'Cambiar ($1)' : 'Cambiar';
}

// Palitos de tiza, como se cuenta en la pulpería: de a cinco, el quinto tachando los otros cuatro
function palitosHTML(n) {
  n = Math.max(0, Math.min(n, 15));
  let html = '';
  for (let g = 0; g < Math.floor(n / 5); g++) html += '<span class="grupo"><i></i><i></i><i></i><i></i><b></b></span>';
  if (n % 5) html += '<span class="grupo">' + '<i></i>'.repeat(n % 5) + '</span>';
  return html;
}

function renderAmuletos(container) {
  const r = G.run;
  let html = '';
  for (let i = 0; i < maxAmuletos(); i++) {
    const am = r.amuletos[i];
    if (!am) { html += '<div class="slot"></div>'; continue; }
    const off = isBoss('familiar') && i === 0;
    html += `<div class="item ${amuletoCls(am)} ${off ? 'disabled' : ''}" data-idx="${i}" data-amu="${i}" ${amuletoTip(am, off ? ' (anulado por El Familiar)' : '')}>${spriteImg(am.id, 4)}${edBadge(am.ed)}${flagBadge(am)}${copyBadge(am)}</div>`;
  }
  container.innerHTML = html;
  hacerEnfocables(container);
  container.classList.toggle('muchos', maxAmuletos() > MAX_AMULETOS);
}

// am = { id, ed }
function amuletoCls(am) { return `r-${AMULETO[am.id].rarity}${am.ed ? ' ed-' + am.ed : ''}${am.fiado === 0 ? ' disabled' : ''}`; }

// Clavado / fiado / alquilado (según la apuesta). En la pulpería fiado = true; ya comprado, son las manos que le quedan.
function flagBadge(am) {
  if (am.clavado) return '<span class="flag-badge f-clavado">Clavado</span>';
  if (am.fiado === 0) return '<span class="flag-badge f-fiado">Vencido</span>';
  if (am.fiado) return `<span class="flag-badge f-fiado">Fiado ${am.fiado === true ? FIADO_MANOS : am.fiado}</span>`;
  if (am.alquilado) return '<span class="flag-badge f-alquilado">Alquilado</span>';
  return '';
}
function flagLine(am) {
  if (am.clavado) return `<span class='red'>Clavado: no se puede vender.</span><br>`;
  if (am.fiado === 0) return `<span class='red'>Fiado vencido: ya no anda.</span><br>`;
  if (am.fiado) return `<span class='red'>Fiado: anda ${am.fiado === true ? FIADO_MANOS : 'unas ' + am.fiado} manos más y después deja de andar.</span><br>`;
  if (am.alquilado) return `<span class='red'>Alquilado: te cobran $${ALQUILER} por cada mano que ganás.</span><br>`;
  return '';
}

function edBadge(ed) { return ed ? `<span class="ed-badge ed-b-${ed}">${EDICIONES[ed].name}</span>` : ''; }

function edLine(ed) { return ed ? `<span class='edl ed-t-${ed}'>${EDICIONES[ed].name}: ${EDICIONES[ed].desc}</span><br>` : ''; }

// Eco / Loro: qué están copiando ahora (o por qué no copian nada). Sólo para amuletos que ya tenés.
function copyEntry(am) {
  if (!G.run || !['eco', 'loro'].includes(am.id) || !G.run.amuletos.includes(am)) return null;
  const act = activeAmuletos(), a = act.find(x => x.am === am);
  return a ? copyInfo(a, act) : { ok: false, why: 'Ahora no anda.' };
}
function copyLine(am) {
  const c = copyEntry(am);
  if (!c) return '';
  return c.ok ? `<br><span class='copia-si'>Ahora copia: ${c.target.def.name}.</span>` : `<br><span class='copia-no'>No copia nada: ${c.why}</span>`;
}
function copyBadge(am) {
  const c = copyEntry(am);
  if (!c) return '';
  return `<span class="copia-badge ${c.ok ? 'si' : 'no'}">${c.ok ? 'Copia' : 'No copia'}</span>`;
}

function amuletoTip(am, extra = '') {
  const a = AMULETO[am.id];
  const now = a.info && G.run ? `<br><span class='gold'>Ahora: ${a.info(G.run, am)}</span>` : '';
  return tipAttrs(a.name, `<span class='rar r-${a.rarity}'>${RAREZAS[a.rarity].name}</span><br>${flagLine(am)}${edLine(am.ed)}${a.desc}${now}${copyLine(am)}${extra}<br><i>Arrastralo para cambiarlo de lugar.</i>`);
}

// Cuánta plata te daría un trago "al toque" si lo tomás ahora (con el whisky servido, viene doble)
function tragoAhora(id) {
  const r = G.run;
  if (!r || !['sidra', 'vermu', 'amargo'].includes(id)) return '';
  const veces = r.tragos.includes('whisky') ? 2 : 1;
  let m = r.mangos;
  for (let i = 0; i < veces; i++) {
    if (id === 'sidra') m += 8;
    if (id === 'vermu') m += Math.min(Math.max(m, 0), VERMU_TOPE);
    if (id === 'amargo') m += Math.min(AMARGO_POR * r.amuletos.length, AMARGO_TOPE);
  }
  const extra = id === 'amargo' ? `, con ${r.amuletos.length} amuleto${r.amuletos.length === 1 ? '' : 's'}` : '';
  return `Ahora: +$${m - r.mangos}${veces > 1 ? ' (doble, por el whisky)' : ''}. Tenés $${r.mangos}${extra}: te quedarías con $${m}.`;
}

// Lo que el trago está haciendo ahora: los servidos esperan su momento, el porrón muestra cuánto paga
function tragoNota(id) {
  const t = TRAGO[id];
  if (t.pendiente) return t.pulperia ? 'Servido: se usa en la próxima pulpería.' : 'Servido: se usa en el próximo salteo.';
  if (id === 'cerveza') { const n = tragoCount('cerveza'); return `Ahora: +$${n} por mano ganada${n > 1 ? ` (tenés ${n} porrones)` : ''}.`; }
  return '';
}
function tragoTip(id) {
  const nota = tragoNota(id);
  return tipAttrs(TRAGO[id].name, TRAGO[id].desc + (nota ? `<br><span class='gold'>${nota}</span>` : ''));
}

function renderTragos() {
  const tr = G.run.tragos;
  let html = '';
  for (let i = 0; i < Math.max(1, tr.length); i++) {
    const id = tr[i];
    if (!id) { html += '<div class="slot"></div>'; continue; }
    const servido = TRAGO[id].pendiente;
    html += `<div class="item trago ${servido ? 'servido' : ''}" data-idx="${i}" ${tragoTip(id)}>${spriteImg(id, 4)}${servido ? '<span class="servido-badge">Servido</span>' : ''}</div>`;
  }
  const box = $('#tragos');
  box.innerHTML = html;
  hacerEnfocables(box);
  // Con muchos tragos se apilan encimados (como cartas en la mano) para no agrandar la fila de arriba
  box.classList.toggle('apilados', tr.length > 2);
  box.style.setProperty('--n', tr.length);
}

function renderConsumibles() {
  const r = G.run;
  let html = '';
  for (let i = 0; i < maxConsumibles(); i++) {
    const id = r.consumibles[i];
    if (!id) { html += '<div class="slot"></div>'; continue; }
    const c = CABALA[id];
    html += `<div class="item cabala" data-slot="${i}" ${tipAttrs(c.name, c.desc + '<br><i>Click (o Enter) para usar.</i>')}>${spriteImg(id, 4)}</div>`;
  }
  $('#consumibles').innerHTML = html;
  hacerEnfocables($('#consumibles'));
}

function dieHTML(d) {
  const src = dieURL(d.value, d.hidden, d.type);
  const T = DIE_TYPES[d.type];
  let tip = '';
  if (d.blocked) tip = 'data-tip-title="Escondido" data-tip="El Pombero se lo llevó. No lo podés usar en esta tirada."';
  else if (d.type !== 'comun') tip = tipAttrs(T.name, T.desc);
  // El numerito de tiza: la tecla que elige (o saca) este dado
  const n = G.hand ? G.hand.dice.indexOf(d) + 1 : 0;
  const tecla = n >= 1 && n <= 9 ? `<span class="die-n" aria-hidden="true">${n}</span>` : '';
  return `<button class="die ${d.blocked ? 'blocked' : ''} t-${d.type}" data-id="${d.id}" ${tip} aria-label="Dado ${d.hidden || d.type === 'mandinga' ? 'sorpresa' : d.value}${n ? ', tecla ' + n : ''}"><img class="px" src="${src}" alt="" draggable="false">${tecla}</button>`;
}

function renderTable() {
  const h = G.hand;
  const sel = selectedDice();
  let tray = sel.map(dieHTML).join('');
  for (let i = sel.length; i < maxPlay(); i++) tray += '<div class="die-slot"></div>';
  $('#tray').innerHTML = tray;
  const mesa = tableDice();
  $('#mesa').innerHTML = mesa.map(dieHTML).join('') || '<div class="hint">No quedan dados en la mesa.</div>';
  $('#bag-left').textContent = `${h.draw.length} por salir`;
}

// Cuánto haría la jugada elegida, con todos los amuletos y tragos (sin contar los golpes de suerte)
function projectScore(sel) {
  G.previewing = true;
  try { return scorePlay(sel); } finally { G.previewing = false; }
}
// El desglose de la jugada (para el tooltip de la pizarra): de dónde sale cada ficha y cada multi
function desgloseHTML(res) {
  const r = G.run, lines = [];
  let dados = 0;
  res.events.forEach(ev => {
    if (ev.kind === 'combo') lines.push(`${COMBOS[ev.key].name} nv.${ev.lv}: ${fmt(ev.chips)} × ${fmtMult(ev.mult)}`);
    else if (ev.kind === 'die' && /^(¡Otra vez! )?\+\d+$/.test(ev.text)) dados += +ev.text.replace(/\D/g, '');
    else if (ev.kind === 'die') lines.push(`Dado: ${ev.text}`);
    else if (ev.kind === 'amuleto' && r.amuletos[ev.idx]) lines.push(`${AMULETO[r.amuletos[ev.idx].id].name}: ${ev.text}`);
    else if (ev.kind === 'trago') lines.push(`${TRAGO[r.tragos[ev.idx]].name}: ${ev.text}`);
    else if (ev.kind === 'held') lines.push(`Dado de plata en la mesa: ${ev.text}`);
    else if (ev.text) lines.push(ev.text);
  });
  if (dados) lines.splice(1, 0, `Dados puntuados: +${dados} fichas`);
  const extra = lines.length > 14 ? `<br>…y ${lines.length - 14} más` : '';
  return lines.slice(0, 14).join('<br>') + extra + `<br><b>= ${fmt(res.chips)} × ${fmtMult(res.mult)} = ${fmt(res.score)}</b>`;
}

// La pizarra muestra la jugada elegida ya calculada con todo tu armado: fichas × multi = puntaje
function renderPreview() {
  const sel = selectedDice(), h = G.hand, el = $('#proyeccion'), panel = $('#combo-panel');
  el.className = 'proyeccion';
  panel.removeAttribute('data-tip-title'); panel.removeAttribute('data-tip');
  if (!sel.length) { setCM(0, 0, '—', false); el.innerHTML = '<span class="proy-nota">Elegí dados para ver cuánto hacés.</span>'; return; }
  if (sel.some(d => d.hidden)) { setCM('?', '?', '¿¿¿???', false); el.innerHTML = '<span class="proy-nota">Hay dados boca abajo: no se sabe cuánto hacés.</span>'; return; }
  const det = evaluate(sel), b = comboBase(det.key);
  const servida = SERVIDA_COMBOS.has(det.key) && sel.length === 5 && sel.every(d => d.fresh);
  const repeated = noRepeat() && h.usedCombos.includes(det.key);
  const res = projectScore(sel);
  setCM(res.chips, res.mult, `${COMBOS[det.key].name} <small>nv.${b.lv}</small>${servida ? ' · <span class="gold">¡servida!</span>' : ''}${repeated ? ' · <span class="red">¡ya la jugaste!</span>' : ''}`, false);
  if (res.score === 0) { el.classList.add('no'); el.innerHTML = '<span class="proy-nota">Esta jugada no puntúa.</span>'; return; }
  const falta = h.target - h.score - res.score;
  const suerte = sel.some(d => d.type === 'suerte' || d.type === 'vidrio') || hasAmuleto('estrella') ? ' <small>(sin contar la suerte)</small>' : '';
  const nota = falta <= 0 ? '¡alcanza!' : `te faltarían ${fmt(falta)}`;
  if (falta <= 0) el.classList.add('alcanza'); else if (h.jugadas === 1) el.classList.add('no');
  el.innerHTML = `<span class="proy-igual">=</span> <b class="proy-num">${fmt(res.score)}</b>${suerte}<span class="proy-nota">${nota}</span>`;
  panel.dataset.tipTitle = 'De dónde sale';
  panel.dataset.tip = desgloseHTML(res);
}

const fmtMult = n => Number.isInteger(n) ? fmt(n) : n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

function setCM(chips, mult, name, bump = true) {
  const c = $('#chips'), m = $('#mult');
  const cs = typeof chips === 'number' ? fmt(chips) : chips;
  const ms = typeof mult === 'number' ? fmtMult(mult) : mult;
  if (bump && c.textContent !== cs) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  if (bump && m.textContent !== ms) { m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); }
  c.textContent = cs;
  m.textContent = ms;
  if (name !== undefined) $('#combo-name').innerHTML = name;
}

// ── Animaciones ──
function floatText(el, text, cls = '') {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const s = document.createElement('div');
  s.className = 'float ' + cls;
  s.textContent = text;
  s.style.left = r.left + r.width / 2 + 'px';
  s.style.top = r.top + 'px';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 950);
}

function retrigger(el, cls) {
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
}

// Tirada: los dados saltan, giran en el aire cambiando de cara y rebotan al caer.
// fromBag = true: los dados vienen de la bolsa (caen desde más arriba).
async function animateRoll(dice, fromBag = false) {
  G.busy = true;
  render();
  const items = dice
    .map((d, i) => ({ d, el: $(`.die[data-id="${d.id}"]`), i }))
    .filter(x => x.el);
  if (!items.length) { G.busy = false; render(); return; }

  SFX.rattle(items.length);
  // Con "reducir movimiento" en la compu: los dados aparecen directo, sin volar ni girar
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await wait(150);
    SFX.land(0);
    G.busy = false;
    render();
    return;
  }
  const FLIGHT = 520;
  let maxEnd = 0;
  items.forEach(({ el, i }) => {
    const delay = i * 55 + Math.random() * 40;
    const rot = (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 360);
    el.style.setProperty('--delay', delay + 'ms');
    el.style.setProperty('--dur', FLIGHT + 'ms');
    el.style.setProperty('--rot', rot + 'deg');
    el.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
    el.style.setProperty('--dy', (fromBag ? -140 : -70) - Math.random() * 30 + 'px');
    el.classList.add('tumble');
    // sonido al tocar la mesa (≈60% del vuelo); el primero hace temblar la mesa
    setTimeout(() => { SFX.land(i); if (i === 0) retrigger($('#table'), 'thud'); }, delay + FLIGHT * 0.58);
    maxEnd = Math.max(maxEnd, delay + FLIGHT);
  });

  // Mientras vuelan, las caras van cambiando
  const faceTimer = setInterval(() => {
    items.forEach(({ d, el }) => {
      if (el.classList.contains('settled')) return;
      const img = el.querySelector('img');
      if (img) img.src = dieURL(1 + rnd(6), false, d.type === 'mandinga' ? 'comun' : d.type);
    });
  }, 60);
  // Cada dado muestra su cara final justo antes de caer
  items.forEach(({ d, el }) => {
    const delay = parseFloat(el.style.getPropertyValue('--delay'));
    setTimeout(() => {
      el.classList.add('settled');
      const img = el.querySelector('img');
      if (img) img.src = dieURL(d.value, d.hidden, d.type);
    }, delay + FLIGHT * 0.55);
  });
  await wait(maxEnd + 30);
  clearInterval(faceTimer);
  G.busy = false;
  render();
}

// Sonido de cada evento del puntaje; step hace que cada uno suene un poco más agudo
function eventSound(ev, step) {
  if (ev.broken) return SFX.glass();
  if (ev.cls === 'gold' && ev.text.startsWith('+$')) return SFX.coin();
  if (ev.text && ev.text.startsWith('×')) return SFX.xmult();
  if (ev.cls === 'mult') return SFX.mult(step);
  if (ev.kind === 'amuleto' || ev.kind === 'trago') return ev.cls === 'chips' ? SFX.chip(step) : SFX.amuleto();
  return SFX.chip(step);
}

// La cuenta se puede apurar: click, espacio o Enter mientras suma la hace ir de un saque (sigue mostrando todo)
let apurando = false, contando = false;
const paso = ms => wait(apurando ? ms * 0.12 : ms);
function apurarCuenta(e) {
  if (!contando || apurando) return;
  if (e.type === 'keydown' && ![' ', 'Enter', 'Escape'].includes(e.key)) return;
  if (e.type === 'keydown') e.preventDefault();
  apurando = true;
}
document.addEventListener('pointerdown', apurarCuenta, true);
document.addEventListener('keydown', apurarCuenta, true);

async function animateScore(result) {
  apurando = false; contando = true;
  try { await animarCuenta(result); } finally { contando = false; apurando = false; }
}

async function animarCuenta(result) {
  const trayDice = $$('#tray .die');
  let step = 0;
  for (const ev of result.events) {
    if (ev.kind === 'combo') {
      SFX.click();
      setCM(ev.chips, ev.mult, `${COMBOS[ev.key].name} <small>nv.${ev.lv}</small>`);
      await paso(380);
      continue;
    }
    eventSound(ev, step++);
    if (ev.kind === 'die') {
      const el = trayDice[ev.pos];
      retrigger(el, 'pulse');
      if (ev.broken && el) el.classList.add('broken');
      floatText(el, ev.text, ev.cls);
      setCM(ev.chips, ev.mult);
      await paso(260);
    } else if (ev.kind === 'amuleto') {
      const el = $(`#amuletos .item[data-idx="${ev.idx}"]`);
      retrigger(el, 'shake');
      floatText(el, ev.text, ev.cls);
      setCM(ev.chips, ev.mult);
      await paso(320);
    } else if (ev.kind === 'held') {
      const el = $(`#mesa .die[data-id="${ev.id}"]`);
      retrigger(el, 'pulse');
      floatText(el, ev.text, ev.cls);
      setCM(ev.chips, ev.mult);
      await paso(320);
    } else if (ev.kind === 'trago') {
      const el = $(`#tragos .item[data-idx="${ev.idx}"]`);
      retrigger(el, 'shake');
      floatText(el, ev.text, ev.cls);
      setCM(ev.chips, ev.mult);
      await paso(320);
    } else {
      if (ev.kind === 'bonus') SFX.servida();
      if (ev.kind === 'boss') SFX.boss();
      floatText($('#combo-panel'), ev.text, ev.cls || 'gold');
      setCM(ev.chips, ev.mult);
      await paso(500);
    }
  }
  // Total
  SFX.total();
  // Jugadas enormes: el número crece, la mesa golpea y el farol tiembla (más fuerte en la humillación)
  const esc = escalonJugada(result.score, G.hand.target);
  const pop = document.createElement('div');
  pop.className = 'total-pop' + (esc === 2 ? ' humillacion' : esc === 1 ? ' paliza' : '');
  pop.innerHTML = fmt(result.score) + (esc ? `<small>${esc === 2 ? '¡Humillación!' : '¡Paliza!'} ×${Math.floor(result.score / G.hand.target)}</small>` : '');
  $('#combo-panel').appendChild(pop);
  if (esc) {
    retrigger($('#table'), 'thud');
    document.body.classList.remove('festejo-1', 'festejo-2');
    void document.body.offsetWidth;
    document.body.classList.add('festejo-' + esc);
    setTimeout(() => document.body.classList.remove('festejo-' + esc), 1400);
    esc === 2 ? SFX.servida() : SFX.xmult();
    G.hand.festejo = Math.max(G.hand.festejo || 0, esc);
  }
  await paso(esc ? 900 : 450);
  const from = G.hand.score, to = from + result.score;
  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    $('#score').textContent = fmt(from + (to - from) * (i / steps));
    if (i % 2 === 0) SFX.tick(i);
    await paso(28);
  }
  retrigger($('#score'), 'bump');
  await paso(250);
  pop.remove();
}

// ── Acciones del jugador ──
function onDieClick(id) {
  if (G.busy) return;
  const wasSel = G.hand.selected.includes(id);
  if (toggleSelect(id)) {
    wasSel ? SFX.deselect() : SFX.select();
    render();
  }
}

async function onReroll() {
  if (G.busy || !canReroll()) return;
  const dice = doReroll();
  if (Math.random() < 0.5) rivalSay(pick(RIVAL_DICE.cambio), 'risa');
  await animateRoll(dice, true);
}

async function onPlay() {
  if (G.busy || !canPlay()) return;
  G.busy = true;
  const played = selectedDice();
  played.forEach(d => (d.hidden = false));
  render();
  $('#btn-reroll').disabled = $('#btn-play').disabled = true;
  await wait(150);
  const mejor = mejorEnMesa(played);
  const result = scorePlay(played);
  await animateScore(result);
  const target = G.hand.target;
  const out = commitPlay(played, result);
  rivalReact(result, target, out, mejor);
  (out.notes || []).forEach(n => { toast(n); SFX.glug(); });
  if (out.won) {
    render();
    await wait(400);
    G.busy = false;
    showCobro();
    return;
  }
  if (out.lost) {
    render();
    if (out.empty) toast('¡Se vació la bolsa y no quedan dados en la mesa!');
    await wait(400);
    G.busy = false;
    showGameOver(out.empty);
    return;
  }
  if (out.lobizon) { toast('¡El Lobizón da vuelta los dados que quedaron en la mesa!'); SFX.boss(); }
  G.busy = false;
  await animateRoll(out.rolled, true);
}

async function onCabala(slot) {
  if (G.busy || !G.hand) return;
  const res = useCabala(slot);
  if (!res.ok) { toast(res.msg); SFX.deselect(); return; }
  toast(res.name);
  SFX.amuleto();
  if (res.rolled) { await animateRoll(res.rolled, true); return; }
  render();
  (res.changed || []).forEach(d => retrigger($(`.die[data-id="${d.id}"]`), 'pulse'));
}

// ── Modales ──
// Son diálogos de verdad: el foco entra al cartel, la mesa de atrás queda inerte (Tab no se escapa
// a los dados escondidos) y al cerrar el foco vuelve adonde estabas.
let modalOpener = null;
// Para redibujar el mismo cartel (ej: comprar en la pulpería) sin perder el lugar del teclado
function focusKey(el) {
  if (!el || el === document.body) return null;
  if (el.id) return '#' + CSS.escape(el.id);
  const data = [...el.attributes].filter(a => a.name.startsWith('data-'));
  return data.length ? el.tagName.toLowerCase() + data.map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : null;
}
function setFondoInerte(on) {
  ['#title-screen', '#game-screen'].forEach(s => { const el = $(s); if (el) el.inert = on; });
}
function openModal(html) {
  const box = $('#modal-box'), modal = $('#modal');
  const yaAbierto = !modal.classList.contains('hidden');
  if (!yaAbierto) modalOpener = document.activeElement;
  // Se anotan el elemento enfocado y sus contenedores: si el botón quedó deshabilitado (ej: ya lo compraste),
  // el foco cae en su tarjeta en vez de irse al principio del cartel
  const prevKeys = [];
  if (yaAbierto && box.contains(document.activeElement)) {
    for (let el = document.activeElement; el && el !== box; el = el.parentElement) { const k = focusKey(el); if (k) prevKeys.push(k); }
  }
  box.className = ''; // cada pantalla elige su propio formato (ej: la pulpería)
  box.innerHTML = html;
  box.scrollTop = 0;
  // El título del cartel es su nombre para el lector de pantalla
  const h = box.querySelector('h1, h2');
  if (h) { h.id = h.id || 'modal-titulo'; box.setAttribute('aria-labelledby', h.id); }
  else box.removeAttribute('aria-labelledby');
  modal.classList.remove('hidden');
  setFondoInerte(true);
  hideTip();
  hideUndo();
  // Foco: donde estabas (si el cartel se redibujó), si no el paso obvio (¡A jugar!, Cobrar), si no el cartel mismo.
  // En la pulpería y los paquetes no se enfoca un botón: un Enter de más no te tiene que sacar de la tienda.
  const vuelta = prevKeys.map(k => box.querySelector(k)).find(el => el && !el.disabled && el.tabIndex >= 0);
  const destino = vuelta || box.querySelector('#m-go:not([disabled]), #m-cobrar:not([disabled])') || box;
  destino.focus({ preventScroll: destino === box });
}
function closeModal() {
  $('#modal').classList.add('hidden');
  setFondoInerte(false);
  hideUndo();
  const o = modalOpener;
  modalOpener = null;
  if (o && o.isConnected && o !== document.body && o.offsetParent !== null) o.focus({ preventScroll: true });
}

function blindsHTML() {
  const r = G.run;
  return '<div class="blinds">' + [0, 1, 2].map(i => {
    const boss = bossFor(r.night, i);
    const cls = ['blind', i === r.handIdx ? 'current' : '', i < r.handIdx ? 'done' : '', boss ? 'boss' : ''].join(' ');
    let skip = '';
    if (!boss) {
      const t = TRAGO[skipOffer(r.night, i)];
      const isCur = i === r.handIdx;
      skip = `<div class="skip ${i < r.handIdx ? 'gone' : ''}" ${tipAttrs(t.name, t.desc + (tragoAhora(t.id) ? `<br><span class='gold'>${tragoAhora(t.id)}</span>` : ''))}>
        <div class="bdesc">o salteala y tomate:</div>
        ${spriteImg(t.id, 3)}
        <div class="bdesc trago-nombre">${t.name}</div>
        <div class="bdesc trago-desc">${t.desc}${tragoAhora(t.id) ? `<br><span class="gold">${tragoAhora(t.id)}</span>` : ""}</div>
        ${isCur ? `<button class="btn btn-small" id="m-skip" ${canSkip() ? '' : 'disabled'}>Saltear</button>` : ''}
      </div>`;
    }
    // Envido: la Primera mano no paga
    const premio = r.stake >= 1 && i === 0 ? 'Sin premio: con la apuesta Envido, la Primera mano no paga' : `Premio: $${HAND_REWARD[i]}`;
    return `<div class="${cls}">
      ${boss ? `<div class="b-retrato">${bossImg(boss.id, 3)}</div>` : ''}
      <div class="bname">${boss ? boss.name : HAND_NAMES[i]}</div>
      <div class="btarget">${fmt(handTarget(r.night, i))}</div>
      <div class="bdesc">${boss ? boss.desc : 'Sin reglas raras.'}</div>
      <div class="bdesc ${premio.startsWith('Sin') ? 'sin-premio' : 'gold'}">${premio}</div>
      ${skip}
    </div>`;
  }).join('') + '</div>';
}

function showIntro() {
  const r = G.run;
  const served = r.tragos.length
    ? `<p>Tus tragos: ${r.tragos.map(id => `<b class="gold">${TRAGO[id].name}</b>${TRAGO[id].pendiente ? ' (servido)' : ''}`).join(', ')}.</p>` : '';
  openModal(`
    <h2>Noche ${r.night} de ${NIGHTS}</h2>
    <p>${r.night === 1 && r.handIdx === 0 ? 'Mandinga baraja el cubilete y sonríe. "¿Una generalita, paisano?"' : 'La luna sigue alta. Mandinga te sirve otra caña.'}</p>
    ${blindsHTML()}
    ${served}
    <p class="hint">Saltear una mano: no cobrás ni pasás por la pulpería, pero te tomás el trago. Casi todos duran toda la partida; algunos te dan plata en el momento.</p>
    <div class="modal-actions"><button class="btn btn-gold" id="m-go">¡A jugar!</button></div>`);
  const sk = $('#m-skip');
  if (sk) sk.onclick = () => {
    const id = skipHand();
    if (!id) return;
    SFX.glug();
    const ut = G.ultimoTrago || {};
    const doble = ut.doble ? ' ¡Doble, por el whisky!' : '';
    const subidas = (ut.subidas || []).map(k => `${COMBOS[k].name} sube al nivel ${G.run.levels[k]}`);
    toast(id === 'champana'
      ? `${TRAGO[id].name}: ${[...new Set(subidas)].join('; ')}.${doble}`
      : TRAGO[id].alToque
      ? `${TRAGO[id].name}: +$${ut.plata}.${doble}`
      : `${TRAGO[id].name}: ${TRAGO[id].desc}${doble}`);
    showIntro();
  };
  $('#m-go').onclick = async () => {
    closeModal();
    showScreen('game');
    const dice = startHand();
    SFX.setMood(G.hand.boss ? 'boss' : 'normal');
    if (G.hand.boss) { toast(`${G.hand.boss.name}: ${G.hand.boss.desc}`); SFX.boss(); }
    // La primera vez, Mandinga explica (una sola vez en la vida del jugador); después, provoca
    const consejo = G.hand.boss && !hasContra()
      ? PROGRESS.tip('aparicion') && `${G.hand.boss.name} cambia las reglas de esta mano. Leé la pizarra, paisano.`
      : PROGRESS.tip('inicio') && 'Elegí hasta 5 dados y tocá Jugar. Si no te gustan, Cambiar los tira y saca otros de la bolsa.';
    if (consejo) rivalSay(consejo, 'normal', 7000);
    else rivalSay(G.hand.boss && !hasContra() ? pick(RIVAL_DICE.boss(G.hand.boss)) : pick(RIVAL_DICE.start));
    (G.hand.startNotes || []).forEach(n => toast(n));
    await animateRoll(dice, true);
  };
}

function showCobro() {
  SFX.win();
  const rw = handReward();
  openModal(`
    <h2>${G.hand.festejo === 2 ? '¡Humillaste a Mandinga!' : G.hand.festejo === 1 ? '¡Le diste una paliza!' : '¡Ganaste la mano!'}</h2>
    <p>Hiciste ${fmt(G.hand.score)} de ${fmt(G.hand.target)}${G.hand.score >= G.hand.target * 2 ? `: <b class="gold">${fmtMult(Math.floor(G.hand.score / G.hand.target * 10) / 10)} veces</b> lo que pedía` : ''}.</p>
    ${rw.lines.map(l => `<div class="cobro-line"><span>${l.text}</span>${l.amount < 0 ? `<span class="red">−$${-l.amount}</span>` : `<span class="gold">+$${l.amount}</span>`}</div>`).join('')}
    <div class="cobro-line"><span>Total</span><span class="cobro-total">$${rw.total}</span></div>
    <div class="modal-actions"><button class="btn btn-gold" id="m-cobrar">Cobrar</button></div>`);
  $('#m-cobrar').onclick = () => {
    SFX.coin();
    G.run.mangos = Math.max(0, G.run.mangos + rw.total);
    if (advanceHand()) { showVictory(); return; }
    openShop();
    showShop();
  };
}

function dieImg(type, value = 6) {
  return `<img class="px" src="${dieURL(value, false, type)}" width="64" height="64" alt="" draggable="false">`;
}

// Cuánto daría un amuleto si te lo llevás ahora: se calcula como si ya lo hubieras comprado
// (con la plata que te quedaría y contándolo entre tus amuletos). Null si su efecto no depende de la partida.
function cuantoDaAhora(item, a, am) {
  const r = G.run;
  if (!r || item.sold) return null;
  const yo = { ...am, st: a.init };
  const yaEsMio = r.amuletos.some(x => x === item);
  const despues = { ...r, mangos: r.mangos - (yaEsMio ? 0 : item.price || 0), amuletos: yaEsMio ? r.amuletos : [...r.amuletos, yo] };
  if (a.ahora) return a.ahora(despues, yo);
  if (a.info) return a.info.length < 2 ? a.info(despues) : a.info(despues, yo);
  return null;
}

function itemInfo(item) {
  if (item.type === 'amuleto') {
    const a = AMULETO[item.id];
    const am = { id: item.id, ed: item.ed, clavado: item.clavado, fiado: item.fiado, alquilado: item.alquilado };
    const ahora = cuantoDaAhora(item, a, am);
    return {
      img: `<div class="item ${amuletoCls(am)}">${spriteImg(item.id, 4)}${edBadge(item.ed)}${flagBadge(am)}</div>`,
      name: a.name, desc: flagLine(am) + edLine(item.ed) + a.desc + (ahora ? `<br><span class="gold">Si lo llevás ahora: ${ahora}</span>` : ''),
      type: `Amuleto · <span class="rar r-${a.rarity}">${RAREZAS[a.rarity].name}</span>`, rarity: a.rarity,
    };
  }
  if (item.type === 'cabala') { const c = CABALA[item.id]; return { img: spriteImg(item.id, 4), name: c.name, desc: c.desc, type: 'Cábala' }; }
  if (item.type === 'pack') {
    const p = PACK[item.id];
    const icon = p.icon ? spriteImg(p.icon, 2, 'pack-icon') : `<img class="px pack-icon" src="${dieURL(6, false, 'quebracho', 2)}">`;
    return { img: `<div class="pack-img">${spriteImg('paquete', 4)}${icon}</div>`, name: p.name, desc: p.desc, type: 'Paquete' };
  }
  if (item.type === 'dado') {
    const t = DIE_TYPES[item.id];
    const name = item.id === 'comun' ? `Un ${item.value} común` : `${t.name.replace('Dado', 'Un ' + item.value)}`;
    return { img: dieImg(item.id, item.value), name, desc: (item.id === 'comun' ? 'Siempre cae en ' + item.value + '.' : t.desc) + ' Va a tu bolsa.', type: 'Dado' };
  }
  const c = COMBOS[item.id], lv = G.run.levels[item.id];
  return { img: spriteImg('vela', 4), name: `Promesa: ${c.name}`, desc: `Sube ${c.name} del nivel ${lv} al ${lv + 1}: +${c.lvChips} fichas y +${fmtMult(c.lvMult)} multi.`, type: 'Promesa' };
}

// Lo que ya tenés, con botón de vender (se usa en la pulpería y adentro de los paquetes)
function ownedAmuletosHTML() {
  const r = G.run;
  return r.amuletos.map((am, i) => `<div class="card r-${AMULETO[am.id].rarity}" data-amu="${i}" ${amuletoTip(am)}>
      <div class="item ${amuletoCls(am)}">${spriteImg(am.id, 4)}${edBadge(am.ed)}${flagBadge(am)}${copyBadge(am)}</div>
      <div class="cname">${AMULETO[am.id].name}</div>
      <button class="btn btn-small btn-vender" data-sell="${i}">Vender $${sellPrice(am)}</button>
    </div>`).join('') || '<p class="hint">Todavía no tenés amuletos.</p>';
}

function ownedCabalasHTML() {
  const r = G.run;
  return r.consumibles.map((id, i) => `<div class="card" ${tipAttrs(CABALA[id].name, CABALA[id].desc)}>
      ${spriteImg(id, 3)}
      <div class="cname">${CABALA[id].name}</div>
      <button class="btn btn-small btn-vender" data-sell-cab="${i}">Vender $${sellCabalaPrice(id)}</button>
    </div>`).join('') || '<p class="hint">No tenés cábalas.</p>';
}

// Engancha los botones de vender; after() vuelve a dibujar la pantalla donde estás
function bindSellButtons(after) {
  $$('[data-sell]').forEach(b => b.onclick = () => {
    const i = +b.dataset.sell, am = G.run.amuletos[i], price = sellPrice(am);
    const res = sellAmuleto(i);
    if (res === true) { SFX.coin(); offerUndo(`Vendiste ${AMULETO[am.id].name} por $${price}.`, () => { if (G.run.amuletos.length >= maxAmuletos()) return false; G.run.amuletos.splice(Math.min(i, G.run.amuletos.length), 0, am); }, price, after); }
    else toast(res === 'clavado' ? 'Está clavado: no se puede vender.' : 'No podés vender ese amuleto embrujado: te quedarías sin lugar para los demás.');
    after();
  });
  $$('[data-sell-cab]').forEach(b => b.onclick = () => {
    const i = +b.dataset.sellCab, id = G.run.consumibles[i], price = sellCabalaPrice(id);
    if (sellCabala(i)) { SFX.coin(); offerUndo(`Vendiste ${CABALA[id].name} por $${price}.`, () => { if (G.run.consumibles.length >= maxConsumibles()) return false; G.run.consumibles.splice(Math.min(i, G.run.consumibles.length), 0, id); }, price, after); }
    after();
  });
}

// Deshacer la última venta (un click de más no te cuesta un amuleto). Dura unos segundos
// y se cancela si ya gastaste la plata de la venta.
let undoTimer = null;
// Se muestra después de redibujar la pantalla (openModal esconde el deshacer de antes)
function offerUndo(...args) { queueMicrotask(() => showUndo(...args)); }
function showUndo(msg, restore, price, after) {
  let bar = $('#deshacer');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'deshacer';
    bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
  }
  bar.innerHTML = `<span>${msg}</span><button class="btn btn-small">Deshacer (Z)</button>`;
  bar.classList.remove('hidden');
  const undo = () => {
    hideUndo();
    if (G.run.mangos < price) { toast('Ya gastaste esa plata: no se puede deshacer.'); return; }
    if (restore() === false) { toast('Ya ocupaste ese lugar: no se puede deshacer.'); return; }
    G.run.mangos -= price;
    SFX.click();
    after();
  };
  bar.querySelector('button').onclick = undo;
  bar._undo = undo;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, 6000);
}
function hideUndo() {
  clearTimeout(undoTimer);
  const bar = $('#deshacer');
  if (bar) { bar.classList.add('hidden'); bar._undo = null; }
}

// Abrir un paquete: elegís uno (o lo salteás) y volvés a la pulpería.
// Abajo se ve lo que ya tenés y lo podés vender para hacerle lugar al nuevo.
function showPack(first = false) {
  const r = G.run, pk = G.pack, p = PACK[pk.id];
  const cards = pk.choices.map((it, i) => {
    const inf = itemInfo(it);
    const ok = canTake(it);
    return `<div class="card ${first ? 'pack-card' : ''} ${inf.rarity ? 'r-' + inf.rarity : ''}" style="animation-delay:${i * 90}ms">
      <div class="ctype">${inf.type}</div>
      ${inf.img}
      <div class="cname">${inf.name}</div>
      <div class="cdesc">${inf.desc}</div>
      <button class="btn btn-small btn-gold" data-pick="${i}" ${ok ? '' : 'disabled'}>${ok ? 'Elegir' : 'No hay lugar'}</button>
    </div>`;
  }).join('');
  let mine = '';
  if (p.kind === 'amuleto') {
    const full = r.amuletos.length >= maxAmuletos();
    mine = `<div class="label" style="margin-top:14px">Tus amuletos (${r.amuletos.length}/${maxAmuletos()})${full ? ' — <span class="red">estás lleno: vendé uno para elegir</span>' : ''}</div>
      <div class="owned">${ownedAmuletosHTML()}</div>`;
  }
  if (p.kind === 'cabala') {
    const full = r.consumibles.length >= maxConsumibles();
    mine = `<div class="label" style="margin-top:14px">Tus cábalas (${r.consumibles.length}/${maxConsumibles()})${full ? ' — <span class="red">estás lleno: vendé una para elegir</span>' : ''}</div>
      <div class="owned">${ownedCabalasHTML()}</div>`;
  }
  openModal(`
    <h2>${p.name}</h2>
    <p>Elegí uno. ${p.kind === 'promesa' ? 'La promesa se cumple al toque.' : p.kind === 'dado' ? 'El dado va a tu bolsa.' : ''} Tenés <b class="gold">$${r.mangos}</b>.</p>
    <div class="shop-grid">${cards}</div>
    ${mine}
    <div class="modal-actions"><button class="btn" id="m-skip-pack">No quiero ninguno</button></div>`);
  $$('[data-pick]').forEach(b => b.onclick = () => {
    if (!choosePackItem(+b.dataset.pick)) return;
    SFX.amuleto();
    showShop();
  });
  bindSellButtons(() => showPack());
  $('#m-skip-pack').onclick = () => { G.pack = null; SFX.deselect(); showShop(); };
}

// La bolsa por número. mode 'hand': marca los que ya salieron. mode 'shop': se pueden sacar con un click.
function bagHTML(mode) {
  const inHand = mode === 'hand' && G.hand;
  const left = inHand ? new Set(G.hand.draw.map(b => b.uid)) : null;
  const rows = bagSummary().map(row => {
    const minis = row.dice.map(b => {
      const t = DIE_TYPES[b.type];
      const out = inHand && !left.has(b.uid);
      const tip = tipAttrs(b.type === 'comun' ? 'Un ' + b.value + ' común' : t.name.replace('Dado', 'Un ' + b.value),
        (b.type === 'comun' ? '' : t.desc) + (mode === 'shop' ? '<br><i>Click para sacarlo de la bolsa ($' + REMOVE_DIE_PRICE + ').</i>' : out ? '<br><i>Ya salió en esta mano.</i>' : ''));
      return `<img class="px mini-die ${out ? 'out' : ''} ${mode === 'shop' ? 'removable' : ''}" ${mode === 'shop' ? `data-uid="${b.uid}"` : ''} src="${dieURL(b.value, false, b.type)}" ${tip} draggable="false">`;
    }).join('');
    const count = inHand
      ? `<div class="bag-count"><b>${row.left}</b><small> de ${row.total}</small></div>`
      : `<div class="bag-count"><b>${row.total}</b></div>`;
    return `<div class="bag-row">${dieImg('comun', row.value)}${count}<div class="bag-minis">${minis || '<span class="hint">ninguno</span>'}</div></div>`;
  }).join('');
  return `<div class="bag-list">${rows}</div>`;
}

function showBag() {
  const h = G.hand, r = G.run;
  openModal(`
    <h2>La bolsa</h2>
    <p>Tenés <b>${r.bag.length}</b> dados cargados. En esta mano quedan <b class="gold">${h.draw.length}</b> por salir
       (${h.dice.length} en la mesa, ${h.used.length} ya usados). Los apagados ya salieron.</p>
    <div class="label" style="margin-top:12px">Por salir / total, por número</div>
    ${bagHTML('hand')}
    <div class="modal-actions"><button class="btn" id="m-back">Volver</button></div>`);
  $('#m-back').onclick = closeModal;
}

// ── La pulpería ──
// El pulpero detrás de la reja arriba, la mercadería sobre el mostrador agrupada por tipo,
// una pizarra con lo que hace cada cosa (lo que estás mirando) y "lo tuyo" abajo.
// Sin pie fijo: nada tapa los precios.
const PULPERO_DICE = [
  '¿Qué va a llevar, paisano?',
  'Hay de todo, como en botica.',
  'Fiado no, que después me llora.',
  'Ojo con lo que comprás, que Mandinga mira.',
  'Lo que no ve en el mostrador, no lo tengo.',
  'Mercadería fresca, recién bajada de la carreta.',
];
const ESTANTES = [
  { kind: 'amuleto', name: 'Amuletos', types: ['amuleto'] },
  { kind: 'dado', name: 'Dados', types: ['dado'] },
  { kind: 'consumible', name: 'Cábalas y promesas', types: ['cabala', 'promesa'] },
  { kind: 'pack', name: 'Paquetes', types: ['pack'] },
];

// Por qué no se puede comprar algo (para la etiqueta y la pizarra)
function whyNotBuy(it) {
  const r = G.run;
  if (it.sold) return 'Vendido';
  if (it.type === 'amuleto' && it.ed !== 'embrujado' && r.amuletos.length >= maxAmuletos()) return 'No hay lugar';
  if (it.type === 'cabala' && r.consumibles.length >= maxConsumibles()) return 'No hay lugar';
  if (r.mangos < it.price) return 'No te alcanza';
  return null;
}

function pizarraHTML(it) {
  const r = G.run;
  if (!it) {
    const boss = bossFor(r.night, 2);
    return `<div class="piz-titulo">La pizarra del pulpero</div>
      <div class="piz-texto">Pasá el mouse por la mercadería y te anoto qué hace.</div>
      <div class="piz-nota">Esta noche: <b>${boss.name}</b>. ${boss.desc}</div>`;
  }
  const inf = itemInfo(it);
  const no = whyNotBuy(it);
  return `<div class="piz-tipo">${inf.type}</div>
    <div class="piz-titulo">${inf.name}</div>
    <div class="piz-texto">${inf.desc}</div>
    <div class="piz-nota">${no ? `<span class="piz-no">${no}</span>` : it.gratis ? `<b>Gratis</b>, por ${({ ajenjo: 'el ajenjo', conac: 'el coñac' })[it.regalo] || 'la grapa'}. Tocá la tarjeta para llevarlo.` : `Cuesta <b>$${it.price}</b>. Tocá la tarjeta para llevarlo.`}</div>`;
}

// El motivo corto, escrito en la tarjeta misma (la pizarra da el largo)
function whyNotCorto(it) {
  const no = whyNotBuy(it);
  if (!no || no === 'Vendido') return '';
  return no === 'No te alcanza' ? `Te faltan $${it.price - G.run.mangos}` : 'Sin lugar';
}

function shopTile(it, i) {
  const inf = itemInfo(it);
  const no = whyNotBuy(it);
  const corto = whyNotCorto(it);
  const label = it.sold ? 'Vendido' : it.gratis ? 'Gratis' : `$${it.price}`;
  const precio = it.gratis ? 'gratis' : '$' + it.price;
  // Toda la tarjeta compra (click o Enter); la etiqueta de papel es el precio
  return `<div class="merca ${it.sold ? 'vendido' : ''} ${no ? 'no-alcanza' : 'comprable'} ${inf.rarity ? 'r-' + inf.rarity : ''}" data-i="${i}" tabindex="0" role="button"
      aria-disabled="${no ? 'true' : 'false'}"
      aria-label="${escAttr(no ? `${inf.name}, ${precio}: ${no}` : `Llevar ${inf.name}, ${precio}`)}">
    <div class="merca-art">${inf.img}</div>
    <div class="merca-nombre">${inf.name}</div>
    <button class="etiqueta" data-buy="${i}" tabindex="-1" ${no ? 'disabled' : ''} title="${escAttr(no || 'Llevar')}">${label}</button>
    ${corto ? `<span class="merca-no">${corto}</span>` : ''}
    ${it.sold ? '<span class="sello">Vendido</span>' : ''}
  </div>`;
}

function showShop() {
  const r = G.run, s = G.shop;
  if (!s.frase) s.frase = pick(PULPERO_DICE);

  const estantes = ESTANTES.map(e => {
    const tiles = s.items.map((it, i) => (e.types.includes(it.type) ? shopTile(it, i) : '')).join('');
    return tiles ? `<div class="estante estante-${e.kind}"><div class="estante-nombre">${e.name}</div><div class="estante-items">${tiles}</div></div>` : '';
  }).join('');

  const tragos = r.tragos.length
    ? r.tragos.map(id => `<div class="item trago mini ${TRAGO[id].pendiente ? 'servido' : ''}" ${tragoTip(id)}>${spriteImg(id, 3)}</div>`).join('')
    : '<span class="hint">Se consiguen salteando manos.</span>';

  openModal(`
    <div class="pulperia">
      <header class="pul-head">
        <div class="pul-reja" aria-hidden="true">${spriteImg('pulpero', 4)}</div>
        <div class="pul-dice">
          <h2>La pulpería</h2>
          <p class="pul-habla">“${s.frase}”</p>
        </div>
        <div class="pul-plata"><span class="label">Tenés</span><b class="gold">$${r.mangos}</b></div>
        <div class="pul-salir">
          <button class="btn btn-gold" id="m-next">Seguir</button>
          <small>Próxima: ${HAND_NAMES[r.handIdx]} · objetivo ${fmt(handTarget(r.night, r.handIdx))}</small>
        </div>
      </header>

      <section class="pul-mostrador" aria-label="Mercadería">${estantes}
        <div class="estante estante-otra">
          <button class="btn btn-small" id="m-refresh" ${r.mangos < precioRefresco() ? 'disabled' : ''} title="El pulpero guarda todo y saca mercadería nueva">Otra mercadería<br><b>${precioRefresco() ? '$' + precioRefresco() : 'Gratis'}</b></button>
        </div>
      </section>

      <aside class="pizarra" aria-live="polite">${pizarraHTML(null)}</aside>

      <section class="lo-tuyo" aria-label="Lo tuyo">
        <div class="tuyo-grupo tuyo-amuletos">
          <div class="label">Tus amuletos ${r.amuletos.length}/${maxAmuletos()} <span class="hint">· se activan de izquierda a derecha</span></div>
          <div class="owned amu-sort">${ownedAmuletosHTML()}</div>
        </div>
        <div class="tuyo-grupo">
          <div class="label">Cábalas ${r.consumibles.length}/${maxConsumibles()}</div>
          <div class="owned">${ownedCabalasHTML()}</div>
        </div>
        <div class="tuyo-grupo">
          <div class="label">Tragos</div>
          <div class="owned tuyo-tragos">${tragos}</div>
        </div>
        <div class="tuyo-grupo">
          <div class="label">Bolsa</div>
          <button class="btn btn-small" id="m-bag">Ver la bolsa (${r.bag.length})</button>
        </div>
      </section>

      <footer class="pul-pie">
        <button class="btn btn-small" id="m-combos">Combinaciones</button>
        <button class="btn btn-small" id="m-alm">Almanaque</button>
      </footer>
    </div>`);
  $('#modal-box').classList.add('modal-pulperia');

  // La pizarra muestra lo que estás mirando (mouse o teclado)
  const piz = $('.pizarra');
  $$('.merca').forEach(el => {
    const show = () => { piz.innerHTML = pizarraHTML(s.items[+el.dataset.i]); };
    el.addEventListener('mouseenter', show);
    el.addEventListener('focus', show);
    // Toda la tarjeta compra: click en cualquier parte, Enter o espacio
    const comprar = () => { const tag = el.querySelector('.etiqueta'); if (!tag.disabled) tag.click(); };
    el.addEventListener('click', comprar);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); comprar(); }
    });
  });

  $$('[data-buy]').forEach(b => b.onclick = e => {
    e.stopPropagation();
    if (!buy(+b.dataset.buy)) return;
    SFX.coin();
    if (G.pack) { SFX.rattle(4, 0.3); showPack(true); } else showShop();
  });
  bindSellButtons(showShop);
  $('#m-refresh').onclick = () => { if (refreshShop()) { SFX.rattle(3, 0.2); s.frase = pick(PULPERO_DICE); showShop(); } };
  $('#m-bag').onclick = () => showShopBag();
  $('#m-combos').onclick = () => showCombos(showShop);
  $('#m-alm').onclick = () => showAlmanaque('amuletos', showShop);
  $('#m-next').onclick = () => showIntro();
}

// La bolsa, desde la pulpería: se pueden sacar dados
function showShopBag() {
  const r = G.run;
  openModal(`
    <h2>Tu bolsa (${r.bag.length} dados)</h2>
    <p class="hint">Hacé click en un dado para sacarlo de la bolsa ($${REMOVE_DIE_PRICE}). Mínimo ${MIN_BAG} dados. Tenés <b class="gold">$${r.mangos}</b>.</p>
    ${bagHTML('shop')}
    <div class="modal-actions"><button class="btn btn-gold" id="m-back">Volver a la pulpería</button></div>`);
  $$('[data-uid]').forEach(img => img.onclick = () => {
    if (!canRemoveDie()) { toast(r.bag.length <= MIN_BAG ? `La bolsa no puede tener menos de ${MIN_BAG} dados.` : 'No te alcanza.'); return; }
    if (removeDie(+img.dataset.uid)) { SFX.click(); showShopBag(); }
  });
  $('#m-back').onclick = () => showShop();
}

// ── Tu armado: todo lo que tenés, con su efecto a la vista (sin depender del mouse) ──
function showArmado(seccion) {
  const r = G.run;
  const fila = (img, nombre, etiquetas, texto) => `<li class="arm-fila">${img}<div><div class="arm-nombre">${nombre}${etiquetas}</div><div class="arm-texto">${texto}</div></div></li>`;
  const amus = r.amuletos.map((am, i) => {
    const a = AMULETO[am.id];
    const off = isBoss('familiar') && i === 0 ? `<br><span class='red'>Anulado por El Familiar en esta mano.</span>` : '';
    const now = a.info ? `<br><span class="gold">Ahora: ${a.info(r, am)}</span>` : '';
    return fila(spriteImg(am.id, 4), a.name, ` <span class="rar r-${a.rarity}">${RAREZAS[a.rarity].name}</span>`, flagLine(am) + edLine(am.ed) + a.desc + now + copyLine(am) + off);
  }).join('');
  const tragos = r.tragos.map(id => fila(spriteImg(id, 4), TRAGO[id].name, '', TRAGO[id].desc + (tragoNota(id) ? ` <span class='gold'>${tragoNota(id)}</span>` : ''))).join('');
  const cabalas = r.consumibles.filter(Boolean).map(id => fila(spriteImg(id, 4), CABALA[id].name, '', CABALA[id].desc)).join('');
  const seccionHTML = (key, titulo, cupo, items, vacio) => `
    <section class="arm-seccion" id="arm-${key}"><h3>${titulo} <span class="arm-cupo">${cupo}</span></h3>
    ${items ? `<ul class="arm-lista">${items}</ul>` : `<p class="arm-vacio">${vacio}</p>`}</section>`;
  openModal(`
    <h2>Tu armado</h2>
    <p class="hint">Los amuletos se activan de izquierda a derecha: el orden de la fila importa. Arrastralos en la mesa para cambiarlo.</p>
    ${seccionHTML('amuletos', 'Amuletos', `${r.amuletos.length} de ${maxAmuletos()}`, amus, 'Todavía no tenés amuletos. Se compran en la pulpería.')}
    ${seccionHTML('tragos', 'Tragos', r.tragos.length ? `${r.tragos.length}` : '', tragos, 'Sin tragos. Se consiguen salteando una mano antes de jugarla.')}
    ${seccionHTML('cabalas', 'Cábalas', `${r.consumibles.filter(Boolean).length} de ${maxConsumibles()}`, cabalas, 'Sin cábalas. Se usan de un saque haciendo click en la fila de arriba.')}
    <div class="modal-actions"><button class="btn" id="m-back">Volver a la mesa</button></div>`);
  $('#modal-box').classList.add('armado');
  $('#m-back').onclick = closeModal;
  if (seccion && seccion !== 'amuletos') { const el = $('#arm-' + seccion); if (el) el.scrollIntoView({ block: 'start' }); }
  $('#m-back').focus();
}

function showCombos(back) {
  const rows = COMBO_KEYS.slice().reverse().map(k => {
    const c = COMBOS[k], b = comboBase(k);
    return `<tr><td>${c.name}</td><td>nv.${b.lv}</td><td class="c">${b.chips}</td><td class="m">×${b.mult}</td></tr>`;
  }).join('');
  openModal(`
    <h2>Combinaciones</h2>
    <p class="hint">Puntaje = (fichas + valor de los dados que forman la combinación) × multi. Si jugás Escalera, Full, Póker o Generala con 5 dados de la primera tirada de la mano (sin cambiar ninguno), es <b class="gold">servida</b>: ×2 multi.</p>
    <table class="combos"><tr><th>Combinación</th><th>Nivel</th><th>Fichas</th><th>Multi</th></tr>${rows}</table>
    <div class="modal-actions"><button class="btn" id="m-back">Volver</button></div>`);
  $('#m-back').onclick = () => (back ? back() : closeModal());
}

// ── Almanaque: todo lo que existe en el juego (como la Colección de Balatro) ──
const ALMANAQUE_TABS = [
  ['amuletos', 'Amuletos'], ['ediciones', 'Ediciones'], ['dados', 'Dados'], ['cabalas', 'Cábalas'],
  ['combos', 'Combinaciones'], ['tragos', 'Tragos'], ['paquetes', 'Paquetes'], ['apariciones', 'Apariciones'],
];

// Qué categoría de descubrimientos usa cada pestaña y qué ids tiene
const ALM_CAT = {
  amuletos: ['amuletos', () => AMULETOS.map(a => a.id)],
  ediciones: ['ediciones', () => Object.keys(EDICIONES)],
  dados: ['dados', () => Object.keys(DIE_TYPES)],
  cabalas: ['cabalas', () => CABALAS.map(c => c.id)],
  tragos: ['tragos', () => TRAGOS.map(t => t.id)],
  paquetes: ['paquetes', () => PACKS.map(p => p.id)],
  apariciones: ['apariciones', () => APARICIONES.map(a => a.id)],
};

function almanaqueBody(tab) {
  const r = G.run;
  const cat = ALM_CAT[tab] && ALM_CAT[tab][0];
  // Si no lo descubriste se ve la silueta y "???"
  const card = (img, name, desc, extra = '', cls = '', id = null) => (cat && id && !PROGRESS.has(cat, id))
    ? `<div class="card alm-card undisc"><div class="sil">${img}</div><div class="cname">???</div><div class="cdesc">Todavía no lo descubriste.</div></div>`
    : `<div class="card alm-card ${cls}">${img}<div class="cname">${name}</div><div class="cdesc">${desc}</div>${extra}</div>`;
  const tengo = txt => `<div class="alm-own">${txt}</div>`;

  if (tab === 'amuletos') {
    return Object.keys(RAREZAS).map(rar => {
      const list = AMULETOS.filter(a => a.rarity === rar).map(a => {
        const own = r && r.amuletos.some(x => x.id === a.id);
        return card(`<div class="item r-${rar}">${spriteImg(a.id, 4)}</div>`, a.name, a.desc,
          `<div class="ctype">$${a.price}</div>${own ? tengo('Lo tenés') : ''}`, `r-${rar}`, a.id);
      }).join('');
      return `<div class="label alm-sub"><span class="rar r-${rar}">${RAREZAS[rar].plural}</span> · ${rar === 'legendario' ? 'casi nunca salen' : 'salen el ' + RAREZAS[rar].weight + '% de las veces'}</div><div class="alm-grid">${list}</div>`;
    }).join('');
  }
  if (tab === 'ediciones') {
    const list = Object.entries(EDICIONES).map(([k, e]) =>
      card(`<div class="item ed-${k}">${spriteImg('herradura', 4)}${edBadge(k)}</div>`, e.name, e.desc,
        `<div class="ctype">${e.chance}% · +$${e.price}</div>`, '', k)).join('');
    return `<p class="hint">Cualquier amuleto puede salir con edición en la pulpería. La edición se activa siempre, aunque el efecto del amuleto no aplique.</p><div class="alm-grid">${list}</div>`;
  }
  if (tab === 'dados') {
    const list = Object.entries(DIE_TYPES).map(([k, t]) => {
      const n = r ? r.bag.filter(b => b.type === k).length : 0;
      return card(dieImg(k, k === 'comun' ? 5 : 6), t.name, t.desc, n ? tengo(`Tenés ${n}`) : '', '', k);
    }).join('');
    return `<p class="hint">Cada dado es cargado: siempre cae en su número. Además puede tener una de estas mejoras.</p><div class="alm-grid">${list}</div>`;
  }
  if (tab === 'cabalas') {
    const list = CABALAS.map(c => card(spriteImg(c.id, 4), c.name, c.desc, `<div class="ctype">$${c.price}</div>`, '', c.id)).join('');
    return `<p class="hint">Se usan durante la mano, con los dados elegidos. Las que cambian un dado lo cambian para siempre.</p><div class="alm-grid">${list}</div>`;
  }
  if (tab === 'combos') {
    const rows = COMBO_KEYS.slice().reverse().map(k => {
      const c = COMBOS[k], lv = r ? r.levels[k] : 1;
      const chips = c.chips + c.lvChips * (lv - 1), mult = c.mult + c.lvMult * (lv - 1);
      return `<tr><td>${c.name}</td><td>nv.${lv}</td><td class="c">${chips}</td><td class="m">×${fmtMult(mult)}</td><td class="hint">+${c.lvChips} / +${fmtMult(c.lvMult)} por promesa</td></tr>`;
    }).join('');
    return `<p class="hint">Puntaje = (fichas + valor de los dados que forman la combinación) × multi. Escalera, Full, Póker o Generala con 5 dados de la primera tirada: <b class="gold">servida</b>, ×2 multi.</p>
      <table class="combos"><tr><th>Combinación</th><th>Nivel</th><th>Fichas</th><th>Multi</th><th>Promesa</th></tr>${rows}</table>`;
  }
  if (tab === 'tragos') {
    const list = TRAGOS.map(t => {
      const n = r ? r.tragos.filter(x => x === t.id).length : 0;
      return card(spriteImg(t.id, 4), t.name, t.desc, n ? tengo(n > 1 ? `Tomaste ${n}` : 'Lo tomaste') : '', '', t.id);
    }).join('');
    return `<p class="hint">No se compran: te los dan por saltear la Primera o la Segunda mano. Casi todos duran toda la partida; algunos (sidra, vermú, amargo, champaña) se toman en el momento, y otros (grapa, ajenjo, coñac, hesperidina, whisky) quedan servidos hasta que se usan.</p><div class="alm-grid">${list}</div>`;
  }
  if (tab === 'paquetes') {
    const list = PACKS.map(p => card(itemInfo({ type: 'pack', id: p.id }).img, p.name, p.desc, `<div class="ctype">$${p.price}</div>`, '', p.id)).join('');
    return `<p class="hint">Salen en la pulpería. Los abrís y te quedás con uno de lo que traen (o con ninguno).</p><div class="alm-grid">${list}</div>`;
  }
  // apariciones
  const list = APARICIONES.map(a => card(bossImg(a.id, 4),
    a.name, a.desc, a.id === 'mandinga' ? '<div class="ctype">Noche 8 (y cada 8 en el infinito)</div>' : '', 'alm-boss-card', a.id)).join('');
  return `<p class="hint">Aparecen en la tercera mano de cada noche y cambian las reglas.</p><div class="alm-grid">${list}</div>`;
}

function showAlmanaque(tab = 'amuletos', back = null) {
  let found = 0, total = 0;
  const tabs = ALMANAQUE_TABS.map(([k, name]) => {
    let count = '';
    if (ALM_CAT[k]) {
      const [cat, ids] = ALM_CAT[k];
      const all = ids(), n = PROGRESS.count(cat, all);
      found += n; total += all.length;
      count = ` <small>${n}/${all.length}</small>`;
    }
    return `<button class="btn btn-small alm-tab ${k === tab ? 'active' : ''}" data-tab="${k}">${name}${count}</button>`;
  }).join('');
  openModal(`
    <h2>Almanaque <small class="alm-total">${found}/${total} descubiertos</small></h2>
    <div class="alm-tabs">${tabs}</div>
    <div class="alm-body">${almanaqueBody(tab)}</div>
    <div class="modal-actions"><button class="btn" id="m-back">Volver</button></div>`);
  $$('.alm-tab').forEach(b => b.onclick = () => { SFX.click(); showAlmanaque(b.dataset.tab, back); });
  $('#m-back').onclick = () => (back ? back() : closeModal());
}

function showHowTo() {
  openModal(`
    <h2>Cómo se juega</h2>
    <p>Mandinga te desafía a la generala durante <b>${NIGHTS} noches</b>. Cada noche tiene 3 manos y en cada una tenés que llegar a un puntaje.</p>
    <ol class="howto-basico">
      <li><b>Elegí hasta 5 dados</b> de la mesa (click, arrastre o el número de tecla de cada dado) y tocá <b>Jugar</b>: puntúa la mejor combinación de generala que formen.</li>
      <li><b>Cambiar</b> tira los dados elegidos y saca otros de tu bolsa. Tenés pocas jugadas y pocos cambios por mano.</li>
      <li>Puntaje = <span class="blue">fichas</span> × <span class="red">multi</span>. La pizarra te dice cuánto hacés antes de jugar.</li>
      <li>Entre manos pasás por la <b>pulpería</b>: comprás amuletos, dados y cábalas para armar tu jugada.</li>
    </ol>
    <details class="howto-mas">
      <summary>Más detalles</summary>
      <p>• Los dados son <b>cargados</b>: cada uno siempre cae en su número. Tu bolsa empieza con ${PER_VALUE} de cada número; en la pulpería comprás dados (algunos con mejora) y sacás los que no querés.</p>
      <p>• Los que no jugaste <b>se quedan en la mesa</b>: podés ir armando la próxima jugada. Los dados se puntúan en el orden en que los elegiste.</p>
      <p>• Los <b>amuletos</b> se activan de izquierda a derecha (arrastralos para ordenarlos). Son comunes, <span class="rar r-raro">raros</span>, <span class="rar r-epico">épicos</span> o <span class="gold">legendarios</span>, y a veces traen edición: plateado, con guarda pampa, fileteado o embrujado.</p>
      <p>• Las <b>cábalas</b> cambian dados; las <b>promesas</b> suben de nivel una combinación; los <b>paquetes</b> traen varias cosas y te quedás con una.</p>
      <p>• Podés <b>saltear</b> la Primera o la Segunda mano: no cobrás ni pasás por la pulpería, pero te tomás un <b>trago</b> que te dura toda la partida.</p>
      <p>• La tercera mano de cada noche es una <b>Aparición</b> del folklore que cambia las reglas.</p>
      <p>• Si te quedás sin jugadas antes de llegar al objetivo, Mandinga se queda con tu alma.</p>
    </details>
    <div class="modal-actions"><button class="btn" id="m-back">Entendido</button></div>`);
  $('#m-back').onclick = closeModal;
}

// La burla depende de cómo perdiste
function burlaFinal(empty) {
  const r = G.run, h = G.hand, pct = h.score / h.target;
  if (empty) return 'Te quedaste sin dados, paisano. La bolsa también tiene fondo.';
  if (pct >= 0.85) return `¡Por ${fmt(h.target - h.score)}! Casi me hacés transpirar... casi.`;
  if (h.boss && h.boss.id !== 'mandinga') return `${h.boss.name} te dio una mano. A mí, digo.`;
  if (r.night === 1) return '¿Ya? Ni se enfrió la caña. ¡Qué burro!';
  if (pct < 0.4) return 'Ni la mitad hiciste, burro. Volvé cuando sepas contar los porotos.';
  return pick(RIVAL_DICE.lose);
}

// Algo para volver: lo que descubriste y lo que falta destrabar
function ganchoFinal() {
  const r = G.run, n = r.stats.nuevos || 0, partes = [];
  if (n) partes.push(`Sumaste <b>${n}</b> ${n === 1 ? 'cosa nueva' : 'cosas nuevas'} al almanaque.`);
  const won = PROGRESS.stakeWon();
  if (won + 2 < APUESTAS.length) partes.push(`Ganale una partida ${won < 0 ? '' : `en ${APUESTAS[won + 1].name} `}y se destraba <b>${APUESTAS[won + 2].name}</b>.`.replace(/ +/g, ' '));
  return partes.join(' ');
}

function showGameOver(empty = false) {
  const r = G.run, h = G.hand, st = r.stats;
  SFX.lose();
  rivalFace('risa');
  document.body.classList.remove('ultima-jugada');
  const fav = Object.entries(st.combos || {}).sort((a, b) => b[1] - a[1])[0];
  const lugar = h.boss ? h.boss.name : HAND_NAMES[r.handIdx].toLowerCase();
  const amus = r.amuletos.map(am => `<span ${tipAttrs(AMULETO[am.id].name, AMULETO[am.id].desc)}>${spriteImg(am.id, 3)}</span>`).join('');
  const fila = (k, v) => `<div class="cierre-fila"><span>${k}</span><b>${v}</b></div>`;
  openModal(`
    <div class="cierre">
      <div class="cierre-mandinga">${spriteImg('mandinga_risa', 4)}</div>
      <div class="cierre-burla">“${burlaFinal(empty)}”</div>
      <h2>Mandinga se quedó con tu alma</h2>
      <p class="cierre-donde">Noche ${r.night} de ${NIGHTS}, ${lugar}: hiciste <b>${fmt(h.score)}</b> de <b>${fmt(h.target)}</b>.</p>
      <div class="cierre-cuenta">
        ${fila('Manos ganadas', st.manos || 0)}
        ${fila('Jugadas', st.plays || 0)}
        ${fila('Mejor jugada', fmt(st.best) + (st.bestName ? ` <small>(${st.bestName})</small>` : ''))}
        ${fila('La que más jugaste', fav ? `${COMBOS[fav[0]].name} <small>×${fav[1]}</small>` : '—')}
        ${fila('Apuesta', APUESTAS[r.stake].name)}
      </div>
      ${amus ? `<div class="cierre-amus"><div class="tiza-label">Tu armado</div><div class="cierre-amus-fila">${amus}</div></div>` : ''}
      <p class="cierre-gancho">${ganchoFinal()}</p>
      <div class="modal-actions" style="justify-content:center">
        <button class="btn" id="m-title">Volver al título</button>
        <button class="btn btn-gold" id="m-again">Otra partida</button>
      </div>
    </div>`);
  $('#modal-box').classList.add('cierre-box');
  $('#m-again').onclick = () => nuevaPartida();
  $('#m-title').onclick = () => { closeModal(); rivalFace('normal'); showScreen('title'); };
  $('#m-again').focus();
}

function showVictory() {
  const r = G.run;
  // Destrabar la apuesta siguiente
  const unlocked = PROGRESS.winStake(r.stake) && r.stake + 1 < APUESTAS.length ? APUESTAS[r.stake + 1].name : null;
  if (unlocked) setTimeout(() => toast(`Destrabaste la apuesta: ${unlocked}`), 600);
  SFX.win();
  setTimeout(() => SFX.win(), 1300);
  openModal(`
    <div style="text-align:center">
      ${spriteImg('luna', 8, 'center-img')}
      <h2>¡Le ganaste a Mandinga!</h2>
      <p>Amanece en la pampa. El diablo patea el cubilete y se va al galope. Tu alma es tuya otra vez.</p>
      <p>Mejor jugada: <b class="gold">${fmt(r.stats.best)}</b> ${r.stats.bestName ? '(' + r.stats.bestName + ')' : ''}</p>
      <p class="hint">¿Te quedaste con ganas? En el modo infinito las noches siguen y los objetivos se van al cielo.</p>
      <div class="modal-actions" style="justify-content:center">
        <button class="btn" id="m-again">Jugar de nuevo</button>
        <button class="btn btn-gold" id="m-endless">Seguir: modo infinito</button>
      </div>
    </div>`);
  $('#m-again').onclick = () => nuevaPartida();
  $('#m-endless').onclick = () => {
    startEndless();
    advanceHand();
    SFX.boss();
    toast('Modo infinito: Mandinga pide revancha.');
    openShop();
    showShop();
  };
}

// Elegir apuesta antes de empezar. Se destraba de a una, ganándole a Mandinga.
function showApuestas() {
  const won = PROGRESS.stakeWon();
  const maxPlayable = Math.min(won + 1, APUESTAS.length - 1);
  const rows = APUESTAS.map((ap, i) => {
    const locked = i > maxPlayable;
    const done = i <= won;
    return `<button class="apuesta ${locked ? 'locked' : ''} ${done ? 'done' : ''}" data-stake="${i}" ${locked ? 'disabled' : ''}>
      <span class="ap-n">${i}</span>
      <span class="ap-body"><b>${locked ? '???' : ap.name}</b><small>${locked ? 'Ganale a Mandinga en la apuesta anterior para destrabarla.' : (i === 0 ? ap.desc : '+ ' + ap.desc)}</small></span>
      <span class="ap-state">${done ? 'Ganada' : locked ? 'Cerrada' : ''}</span>
    </button>`;
  }).join('');
  openModal(`
    <h2>¿Qué nos jugamos?</h2>
    <p>Mandinga sonríe y pone la apuesta sobre la mesa. Cada apuesta suma su regla a las anteriores.</p>
    <div class="apuestas">${rows}</div>
    <div class="modal-actions"><button class="btn" id="m-back">Volver</button></div>`);
  $$('[data-stake]').forEach(b => b.onclick = () => { if (!b.disabled) startRun(+b.dataset.stake); });
  $('#m-back').onclick = closeModal;
}

function nuevaPartida() { return PROGRESS.stakeWon() < 0 ? startRun(0) : showApuestas(); }

function startRun(stake = 0) {
  SFX.unlock();
  SFX.rattle(5);
  newRun(stake);
  showIntro();
}

// ── Toast y tooltip ──
// Los avisos se encolan: si llegan varios juntos se muestran uno atrás del otro
const toastQueue = [];
let toastBusy = false;
function toast(msg) {
  toastQueue.push(msg);
  if (!toastBusy) nextToast();
}
function nextToast() {
  const t = $('#toast');
  const msg = toastQueue.shift();
  if (msg === undefined) { toastBusy = false; t.classList.add('hidden'); return; }
  toastBusy = true;
  t.textContent = msg;
  t.classList.remove('hidden');
  retrigger(t, 'toast-in');
  setTimeout(nextToast, toastQueue.length ? 1500 : 2600);
}

function hideTip() { $('#tooltip').classList.add('hidden'); }

// Retrato de una aparición (Mandinga es más grande, así que va a la mitad de escala)
function bossImg(id, scale = 3) {
  return id === 'mandinga' ? spriteImg('mandinga', Math.max(1, Math.round(scale * 0.6))) : spriteImg('ap_' + id, scale);
}

// Con el teclado (Tab) el tooltip aparece pegado al elemento enfocado
document.addEventListener('focusin', e => {
  const el = e.target.closest && e.target.closest('[data-tip-title]');
  if (!el || !el.matches(':focus-visible')) return;
  const tip = $('#tooltip');
  tip.innerHTML = `<b>${el.dataset.tipTitle}</b>${el.dataset.tip || ''}`;
  tip.classList.remove('hidden');
  const b = el.getBoundingClientRect(), w = tip.offsetWidth, hgt = tip.offsetHeight;
  let x = Math.min(b.left, innerWidth - w - 8), y = b.bottom + 8;
  if (y + hgt > innerHeight - 8) y = b.top - hgt - 8;
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = Math.max(8, y) + 'px';
});
document.addEventListener('focusout', hideTip);
// Amuletos, tragos y cábalas se pueden recorrer con Tab
function hacerEnfocables(box) {
  box.querySelectorAll('.item').forEach(el => {
    el.tabIndex = 0;
    if (el.dataset.tipTitle) el.setAttribute('aria-label', el.dataset.tipTitle);
    if (el.classList.contains('cabala')) el.setAttribute('role', 'button');
  });
}

document.addEventListener('mousemove', e => {
  const el = e.target.closest('[data-tip-title]');
  const tip = $('#tooltip');
  if (!el) { tip.classList.add('hidden'); return; }
  tip.innerHTML = `<b>${el.dataset.tipTitle}</b>${el.dataset.tip || ''}`;
  tip.classList.remove('hidden');
  const w = tip.offsetWidth, hgt = tip.offsetHeight;
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + w > innerWidth - 8) x = e.clientX - w - 14;
  if (y + hgt > innerHeight - 8) y = e.clientY - hgt - 14;
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
});

// ── Mandinga del otro lado de la mesa: cara, frases y reacciones ──
const RIVAL_DICE = {
  start: ['¿Una generalita, paisano?', 'Tirá nomás, que la noche es larga.', 'Dale, que no muerdo... mucho.', 'A ver qué traés en esa bolsa.',
    '¿Otra vez vos? No aprendés más, ¿eh?', 'Sentate, burrito, que te voy a enseñar.', 'Traé el alma envuelta, que me la llevo.',
    'Tengo la caña servida y el rato largo.', '¿Sabés contar hasta seis, o te ayudo?', 'Ya te veo la cara de perdedor.'],
  boss: b => [`Te presento a ${b.name}.`, `${b.name} quería jugar también.`, 'Ahora se pone lindo...', `Con ${b.name} acá, ni rezando.`, 'Te traje compañía, burro.'],
  big: ['¡Mirá vos!', 'Hmm... tuviste suerte.', 'No te agrandes, chango.', '¡Epa! ¿Quién te enseñó eso?',
    'Hasta un burro acierta una vez.', 'No te creas que sabés, eh.', 'Gallina ciega también pica.', 'Bah, los dados te tienen lástima.'],
  mid: ['Va, va...', 'Mmm.', 'Ni fu ni fa.', '¿Eso pensaste un rato largo?', 'Tibio, tibio...', 'Así no llegás ni a la tranquera.',
    'Mi abuela tira mejor, y está muerta.', 'Le estás poniendo ganas, ¿no? Se nota poco.'],
  small: ['¡Ja! ¿Eso es todo?', 'Jejeje...', 'Con eso no me ganás ni a la taba.', 'Seguí participando.',
    '¡Burro! ¿Quién te enseñó a jugar?', 'Más perdido que perro en cancha de bochas.', '¡Qué burro, por Dios!', 'Con esos porotos no hacés ni un guiso.',
    '¿Estás jugando o rezando?', 'Ni el caballo del comisario juega tan mal.'],
  dead: ['¡JA! Esa no vale.', 'Jejeje, ni la mires.', '¡Cero! ¡Burro y medio!', '¿Leíste la regla, o se te cayeron los ojos?', 'Tirá con los ojos abiertos, burro.'],
  // Cuando juega algo peor de lo que tenía en la mesa
  burrada: [c => `¡Tenías ${c} en la mesa, burro!`, c => `¿Y ${c} que te quedó ahí? ¡Burro!`, c => `¡Burro! Te dejaste ${c} sin jugar.`,
    c => `Mirá la mesa, burro: había ${c}.`, c => `¡Ja! ${c[0].toUpperCase() + c.slice(1)} tenías, y jugaste eso. Burro.`],
  cambio: ['¿No te gustaban?', 'Cambiá, cambiá nomás...', 'La bolsa no perdona.', 'Cambiá todo, burro, total...',
    '¿Y si mejor cambiás de juego?', 'Peor no te pueden salir.', 'Revolvé, revolvé, que de ahí no sale nada.'],
  win: ['La próxima no te la dejo.', 'Bueh... esta va por la casa.', 'Ganaste la mano, no la noche.',
    'Ni te emociones, que te dejé ganar.', 'Hacé la tuya, que la noche es mía.', 'Te salió de pedo, paisano.'],
  lose: ['Tu alma es mía, paisano.', '¡JA JA JA!', 'Te dije que la casa siempre gana.', '¡Burro! ¡Burro y medio!',
    'Andá a jugar a la bolita, burro.', 'Ni con un pacto te salvabas.', 'Gracias por el alma, burrito.', 'Volvé cuando aprendas a contar.'],
  ultima: ['Última, paisano. Pensala bien.', 'Se te acaba la noche...', 'Una más y el alma es mía.', 'Andá rezando, que ya no te queda otra.',
    'Última, burro. No la embarres.', 'Tic, tac... ya huelo tu alma.', 'Dale, que la caña se me enfría.'],
  // Cuando una sola jugada le pasa el doble (o cinco veces) del objetivo
  paliza: ['¡¿QUÉ?! ¿Y eso de dónde salió?', '¡Me estás cargando!', 'Eso no es suerte, eso es brujería.', '¡Pará, pará, que se me cae el sombrero!'],
  humillacion: ['¡NO PUEDE SER! ¡Ni el Familiar hace eso!', '¡Me incendiaste la Salamanca entera!', '¡Esto lo charlamos con el pulpero!', '¿Vos tenés pacto con otro, paisano?'],
};
// Escalón de festejo según cuántas veces el objetivo hizo UNA jugada: 0 normal, 1 paliza (×2), 2 humillación (×5)
function escalonJugada(score, target) { return score >= target * 5 ? 2 : score >= target * 2 ? 1 : 0; }
let rivalTimer = null;

function rivalFace(mood) {
  const spr = { risa: 'mandinga_risa', enojo: 'mandinga_enojo' }[mood] || 'mandinga_mesa';
  $('#rival-img').innerHTML = spriteImg(spr, 7);
}

// mood: 'normal', 'risa' o 'enojo'
function rivalSay(text, mood = 'normal', ms = 2800) {
  const rival = $('#rival'), bubble = $('#rival-bubble');
  rivalFace(mood);
  rival.classList.remove('laugh', 'angry');
  void rival.offsetWidth;
  if (mood === 'risa') rival.classList.add('laugh');
  if (mood === 'enojo') rival.classList.add('angry');
  bubble.textContent = text;
  bubble.classList.remove('hidden');
  retrigger(bubble, 'pop');
  clearTimeout(rivalTimer);
  rivalTimer = setTimeout(() => {
    bubble.classList.add('hidden');
    rivalFace('normal');
    rival.classList.remove('laugh', 'angry');
  }, ms);
}

// Cómo reacciona a una jugada, según cuánto del objetivo hiciste
// Si en la mesa (a la vista) había una combinación mejor que la que jugó, devuelve cómo nombrarla
const COMBO_CON_ARTICULO = { par: 'un par', doblepar: 'un doble par', trio: 'un trío', escalerita: 'una escalerita',
  escalera: 'una escalera', full: 'un full', poker: 'un póker', generala: 'una generala' };
function mejorEnMesa(played) {
  const orden = Object.keys(COMBOS);
  const jugada = detectCombo(played.map(d => d.value));
  if (!jugada) return null;
  const vistos = G.hand.dice.filter(d => !d.hidden || played.includes(d)).map(d => d.value);
  const max = Math.min(maxPlay(), vistos.length);
  let best = orden.indexOf(jugada.key);
  const base = best;
  // Probar todas las combinaciones de hasta `max` dados (la mano es chica: son pocas)
  const rec = (start, elegidos) => {
    if (elegidos.length) {
      const det = detectCombo(elegidos);
      if (det) best = Math.max(best, orden.indexOf(det.key));
    }
    if (elegidos.length === max) return;
    for (let i = start; i < vistos.length; i++) rec(i + 1, [...elegidos, vistos[i]]);
  };
  rec(0, []);
  return best > base ? COMBO_CON_ARTICULO[orden[best]] : null;
}

function rivalReact(result, target, out, mejor = null) {
  const esc = escalonJugada(result.score, target);
  if (esc === 2) return rivalSay(pick(RIVAL_DICE.humillacion), 'enojo', 4200);
  if (esc === 1) return rivalSay(pick(RIVAL_DICE.paliza), 'enojo', 3600);
  if (out.won) return rivalSay(pick(RIVAL_DICE.win), 'enojo');
  if (out.lost) return rivalSay(pick(RIVAL_DICE.lose), 'risa', 4000);
  if (result.score === 0) return rivalSay(pick(RIVAL_DICE.dead), 'risa');
  const frac = result.score / target;
  if (mejor && frac < 0.35) return rivalSay(pick(RIVAL_DICE.burrada)(mejor), 'risa', 3600);
  if (frac >= 0.35) return rivalSay(pick(RIVAL_DICE.big), 'enojo');
  if (frac < 0.12) return rivalSay(pick(RIVAL_DICE.small), 'risa');
  rivalSay(pick(RIVAL_DICE.mid), 'risa');
}

// ── Arrastrar dados ──
// Click corto = elegir/soltar. Arrastrar = llevar a la jugada o a la mesa, en la posición que quieras.
function dropIndex(zone, x, y, dragId) {
  const dice = [...zone.querySelectorAll('.die')].filter(el => +el.dataset.id !== dragId);
  let idx = 0;
  for (const el of dice) {
    const r = el.getBoundingClientRect();
    const sameRow = y >= r.top && y <= r.bottom;
    if (y > r.bottom || (sameRow && x > r.left + r.width / 2)) idx++;
  }
  return idx;
}

function clearDropMarks() {
  $$('.drop-zone').forEach(z => z.classList.remove('drop-zone'));
  $$('.drop-before, .drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after'));
}

function initDrag() {
  let drag = null;
  const zones = [$('#tray'), $('#mesa')];

  const zoneAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el && (el.closest('#tray') || el.closest('#mesa'));
  };

  zones.forEach(z => z.addEventListener('pointerdown', e => {
    const el = e.target.closest('.die');
    if (!el || G.busy || e.button !== 0) return;
    e.preventDefault();
    drag = { id: +el.dataset.id, el, x0: e.clientX, y0: e.clientY, started: false, ghost: null };
  }));

  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      if (drag.el.classList.contains('blocked')) { drag = null; return; }
      drag.started = true;
      const r = drag.el.getBoundingClientRect();
      drag.ghost = drag.el.cloneNode(true);
      drag.ghost.classList.add('ghost');
      drag.ghost.style.width = r.width + 'px';
      drag.ghost.style.height = r.height + 'px';
      drag.offX = drag.x0 - r.left;
      drag.offY = drag.y0 - r.top;
      document.body.appendChild(drag.ghost);
      drag.el.classList.add('dragging');
      hideTip();
    }
    drag.ghost.style.left = e.clientX - drag.offX + 'px';
    drag.ghost.style.top = e.clientY - drag.offY + 'px';
    clearDropMarks();
    const zone = zoneAt(e.clientX, e.clientY);
    if (zone) {
      zone.classList.add('drop-zone');
      const others = [...zone.querySelectorAll('.die')].filter(el => +el.dataset.id !== drag.id);
      const idx = dropIndex(zone, e.clientX, e.clientY, drag.id);
      if (others[idx]) others[idx].classList.add('drop-before');
      else if (others.length) others[others.length - 1].classList.add('drop-after');
    }
  });

  document.addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.started) { onDieClick(d.id); return; }
    d.ghost.remove();
    clearDropMarks();
    const zone = zoneAt(e.clientX, e.clientY);
    if (zone) {
      const idx = dropIndex(zone, e.clientX, e.clientY, d.id);
      if (!moveDie(d.id, zone.id === 'tray' ? 'tray' : 'mesa', idx)) { toast('La jugada es de 5 dados como mucho.'); SFX.deselect(); }
      else zone.id === 'tray' ? SFX.select() : SFX.deselect();
    }
    render();
  });
}

// ── Arrastrar amuletos (en la mesa y en la pulpería) ──
function initAmuletoDrag() {
  let s = null;
  const items = box => [...box.querySelectorAll('[data-amu]')];
  // Posición donde caería: cuántos de los otros amuletos quedan a la izquierda del puntero
  const indexAt = (st, x) => items(st.box).filter(el => el !== st.el)
    .filter(el => { const r = el.getBoundingClientRect(); return x > r.left + r.width / 2; }).length;

  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-amu]');
    if (!el || e.button !== 0 || G.busy || e.target.closest('button')) return;
    const box = el.closest('.amu-sort');
    if (!box) return;
    e.preventDefault();
    s = { el, box, from: +el.dataset.amu, x0: e.clientX, y0: e.clientY, started: false };
  });

  document.addEventListener('pointermove', e => {
    if (!s) return;
    if (!s.started) {
      if (Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 6) return;
      s.started = true;
      const r = s.el.getBoundingClientRect();
      s.ghost = s.el.cloneNode(true);
      s.ghost.classList.add('ghost');
      s.ghost.style.width = r.width + 'px';
      s.ghost.style.height = r.height + 'px';
      s.offX = s.x0 - r.left;
      s.offY = s.y0 - r.top;
      document.body.appendChild(s.ghost);
      s.el.classList.add('dragging');
      hideTip();
    }
    s.ghost.style.left = e.clientX - s.offX + 'px';
    s.ghost.style.top = e.clientY - s.offY + 'px';
    clearDropMarks();
    const others = items(s.box).filter(el => el !== s.el);
    const idx = indexAt(s, e.clientX);
    if (others[idx]) others[idx].classList.add('drop-before');
    else if (others.length) others[others.length - 1].classList.add('drop-after');
  });

  document.addEventListener('pointerup', e => {
    if (!s) return;
    const st = s;
    s = null;
    if (!st.started) return;
    st.ghost.remove();
    clearDropMarks();
    moveAmuleto(st.from, indexAt(st, e.clientX));
    if (!$('#modal').classList.contains('hidden') && G.shop) showShop();
    else render();
  });
}

// ── Inicio ──
function initScenery() {
  const sky = $('#sky');
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    s.style.left = Math.random() * 100 + '%';
    s.style.top = Math.random() * 100 + '%';
    s.style.opacity = 0.3 + Math.random() * 0.7;
    sky.appendChild(s);
  }
  const moon = document.createElement('img');
  moon.className = 'px moon';
  moon.src = spriteURL('luna', 5);
  sky.appendChild(moon);
  $('#title-mandinga').innerHTML = spriteImg('mandinga', 10);
  $('#side-mandinga').innerHTML = spriteImg('mandinga', 3);
  rivalFace('normal');
  $('#rival-hands').innerHTML = spriteImg('mano', 7) + spriteImg('mano', 7);
  $('#title-candil').innerHTML = spriteImg('candil', 5);
  $('#title-vela').innerHTML = spriteImg('vela', 4);
  $('#title-dados').innerHTML = [6, 1, 5].map(v => `<img class="px" src="${dieURL(v)}" alt="">`).join('');
  // Los estantes con botellas se repiten de fondo
  document.documentElement.style.setProperty('--shelf-img', `url(${spriteURL('estante', 4)})`);
  // Polvito flotando en la luz del candil
  const motes = $('#motes');
  for (let i = 0; i < 22; i++) {
    const m = document.createElement('div');
    m.className = 'mote';
    m.style.left = 10 + Math.random() * 80 + '%';
    m.style.top = 20 + Math.random() * 70 + '%';
    m.style.animationDuration = 9 + Math.random() * 12 + 's';
    m.style.animationDelay = -Math.random() * 20 + 's';
    m.style.setProperty('--drift', (Math.random() * 80 - 40) + 'px');
    motes.appendChild(m);
  }
}

// "¡Nuevo en el almanaque!" cuando descubrís algo
const ALM_NAMES = {
  amuletos: id => AMULETO[id].name, ediciones: id => 'Edición ' + EDICIONES[id].name.toLowerCase(),
  dados: id => DIE_TYPES[id].name, cabalas: id => CABALA[id].name, tragos: id => TRAGO[id].name,
  paquetes: id => PACK[id].name, apariciones: id => APARICIONES.find(a => a.id === id).name,
};
PROGRESS.onNew = (cat, id) => {
  if (G.run && G.run.stats) G.run.stats.nuevos = (G.run.stats.nuevos || 0) + 1;
  // los tragos y las apariciones ya muestran su propio aviso; éste va un poco después
  setTimeout(() => toast(`Nuevo en el almanaque: ${ALM_NAMES[cat](id)}`), cat === 'tragos' || cat === 'apariciones' ? 2700 : 0);
};

function initEvents() {
  // Mientras no hay ninguna apuesta destrabada no hay nada que elegir: se arranca directo a los porotos
  $('#btn-start').onclick = () => (PROGRESS.stakeWon() < 0 ? startRun(0) : showApuestas());
  $('#btn-howto').onclick = showHowTo;
  $('#btn-alm-title').onclick = () => showAlmanaque();
  $('#btn-alm').onclick = () => { if (!G.busy) showAlmanaque(); };
  $('#btn-reroll').onclick = onReroll;
  $('#btn-play').onclick = onPlay;
  $('#btn-combos').onclick = () => showCombos();
  $('#btn-armado').onclick = () => { if (G.run) showArmado(); };
  $$('[data-armado]').forEach(b => (b.onclick = () => { if (G.run) showArmado(b.dataset.armado); }));

  $('#btn-bag').onclick = () => { if (G.hand && !G.busy) showBag(); };
  const syncSound = () => {
    // Texto, no emojis: apagado se ve tachado
    $$('.sound-btn').forEach(b => {
      b.textContent = 'Efectos';
      b.classList.toggle('apagado', SFX.muted);
      b.setAttribute('aria-pressed', String(!SFX.muted));
      b.title = SFX.muted ? 'Efectos apagados (M)' : 'Efectos prendidos (M)';
    });
    $$('.music-btn').forEach(b => {
      b.textContent = 'Música';
      b.classList.toggle('apagado', !SFX.musicOn);
      b.setAttribute('aria-pressed', String(SFX.musicOn));
      b.title = SFX.musicOn ? 'Música prendida (N)' : 'Música apagada (N)';
    });
  };
  const toggleSound = () => { SFX.toggleMute(); syncSound(); SFX.select(); };
  const toggleMusic = () => { SFX.toggleMusic(); syncSound(); };
  $$('.sound-btn').forEach(b => (b.onclick = toggleSound));
  $$('.music-btn').forEach(b => (b.onclick = toggleMusic));
  syncSound();

  // Pantalla completa (botón ⛶ o tecla F)
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const syncFs = () => $$('.fs-btn').forEach(b => {
    b.textContent = isFs() ? (b.dataset.short ? 'Ventana' : 'Salir de pantalla completa') : (b.dataset.short ? 'Pantalla' : 'Pantalla completa');
    b.title = isFs() ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)';
  });
  const toggleFs = () => {
    const el = document.documentElement;
    if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) { toast('Este navegador no tiene pantalla completa. Probá con F11.'); return; }
      const p = req.call(el);
      if (p && p.catch) p.catch(() => toast('El navegador no dejó entrar en pantalla completa. Probá con F11.'));
    }
    SFX.click();
  };
  $$('.fs-btn').forEach(b => (b.onclick = toggleFs));
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  syncFs();

  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'm' || e.key === 'M') toggleSound();
    if (e.key === 'n' || e.key === 'N') toggleMusic();
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey) toggleFs();
    // Z: deshacer la última venta
    if ((e.key === 'z' || e.key === 'Z') && $('#deshacer') && $('#deshacer')._undo) { e.preventDefault(); $('#deshacer')._undo(); }
    if ($('#modal').classList.contains('hidden')) return;
    // Esc: "Volver" en cualquier cartel que lo tenga (los que te obligan a decidir no se cierran)
    if (e.key === 'Escape') { const back = $('#m-back'); if (back) { e.preventDefault(); back.click(); } }
    // Enter: el único paso posible en el cartel de la noche y en el cobro (si no estás parado en otro botón)
    if (e.key === 'Enter' && !e.target.closest('button, .merca, [tabindex]:not(#modal-box)')) {
      const go = $('#m-go') || $('#m-cobrar');
      if (go && !go.disabled) { e.preventDefault(); go.click(); }
    }
  });
  // El navegador sólo deja sonar audio después de un click: arranca la música con el primero
  document.addEventListener('pointerdown', () => SFX.startMusic(), { once: true });

  $('#btn-sort-num').onclick = () => { if (G.hand && !G.busy) { sortTable('numero'); render(); } };
  $('#btn-sort-tipo').onclick = () => { if (G.hand && !G.busy) { sortTable('tipo'); render(); } };
  $('#consumibles').addEventListener('click', e => { const c = e.target.closest('.cabala'); if (c) onCabala(+c.dataset.slot); });
  initDrag();
  initAmuletoDrag();

  document.addEventListener('keydown', e => {
    if (e.defaultPrevented) return; // ya lo usó un cartel (ej: Enter en "¡A jugar!")
    if (!G.hand || !$('#modal').classList.contains('hidden') || $('#game-screen').classList.contains('hidden')) return;
    // Enter sobre algo enfocado (una cábala, un botón) usa eso, no juega la mano
    if (e.key === 'Enter' && e.target.closest('.cabala')) { e.preventDefault(); e.target.closest('.cabala').click(); return; }
    if (e.key === 'Enter' && e.target.closest('#top-row, #side')) return;
    if (e.key === 'a' || e.key === 'A') { showArmado(); return; }
    // Cada dado tiene su número fijo (el que tiene anotado abajo): la misma tecla lo pone en la jugada y lo saca
    if (e.key >= '1' && e.key <= '9') { const d = G.hand.dice[+e.key - 1]; if (d) onDieClick(d.id); }
    else if (e.key === 'Backspace') { e.preventDefault(); const last = G.hand.selected[G.hand.selected.length - 1]; if (last !== undefined) onDieClick(last); }
    else if (e.key === 'r' || e.key === 'R') onReroll();
    else if (e.key === 'Enter') { e.preventDefault(); onPlay(); }
  });
}

initScenery();
initEvents();
showScreen('title');

// ── Modo demo para revisar el diseño: abrí la página con #demo=mesa, #demo=pulperia, #demo=paquete o #demo=noche ──
// No guarda nada; sólo arma una partida de muestra.
(function demo() {
  const m = location.hash.match(/demo=(\w+)/);
  if (!m) return;
  newRun(1);
  const r = G.run;
  r.mangos = 23;
  r.amuletos = [
    { id: 'herradura', ed: 'plateado', st: null }, { id: 'ombu', ed: null, st: null },
    { id: 'cinta', ed: 'fileteado', st: null }, { id: 'taba', ed: null, st: null, clavado: true },
  ];
  r.consumibles = ['espejo', 'gualicho'];
  r.tragos = location.hash.includes('tragos') ? ['fernet', 'tinto', 'pomelo', 'cana', 'gancia'] : ['fernet', 'cerveza'];
  r.counters.ombu = 6;
  if (m[1] === 'noche') { showIntro(); return; }
  showScreen('game');
  startHand();
  G.hand.score = 180;
  G.hand.selected = G.hand.dice.slice(0, 3).map(d => d.id);
  G.hand.dice[0].value = G.hand.dice[1].value = G.hand.dice[2].value = 5;
  render();
  if (m[1] === 'mesa') rivalSay('¡Ja! ¿Eso es todo?', 'risa', 60000);
  if (m[1] === 'pulperia') { openShop(); showShop(); }
  if (m[1] === 'paquete') { openShop(); openPack('atado'); showPack(); }
  if (m[1] === 'final') { G.hand.score = Math.floor(G.hand.target * 0.87); r.stats = { best: 2137, bestName: 'Trío', plays: 9, manos: 3, combos: { trio: 4, full: 2 } }; showGameOver(); }
})();
