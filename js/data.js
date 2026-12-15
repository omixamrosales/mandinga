// ─────────────────────────────────────────────────────────────
//  Datos del juego: combinaciones, amuletos, cábalas, apariciones
// ─────────────────────────────────────────────────────────────

const COMBOS = {
  suelto:     { name: 'Dado suelto', chips: 5,   mult: 1,  lvChips: 5,  lvMult: 0.5 },
  par:        { name: 'Par',         chips: 10,  mult: 2,  lvChips: 10, lvMult: 0.5 },
  doblepar:   { name: 'Doble par',   chips: 20,  mult: 2,  lvChips: 10, lvMult: 0.5 },
  trio:       { name: 'Trío',        chips: 30,  mult: 3,  lvChips: 15, lvMult: 1 },
  escalerita: { name: 'Escalerita',  chips: 30,  mult: 4,  lvChips: 15, lvMult: 1 },
  escalera:   { name: 'Escalera',    chips: 40,  mult: 4,  lvChips: 20, lvMult: 1.5 },
  full:       { name: 'Full',        chips: 40,  mult: 4,  lvChips: 20, lvMult: 1 },
  poker:      { name: 'Póker',       chips: 60,  mult: 7,  lvChips: 20, lvMult: 1.5 },
  generala:   { name: 'Generala',    chips: 100, mult: 10, lvChips: 30, lvMult: 2 },
};
const COMBO_KEYS = Object.keys(COMBOS);
const PAIR_COMBOS = new Set(['par', 'doblepar', 'trio', 'full', 'poker', 'generala']);
const SERVIDA_COMBOS = new Set(['escalera', 'full', 'poker', 'generala']);

// Hooks de amuletos:
//   onHandStart(hand)  → al empezar la mano
//   post(ctx)          → después de puntuar los dados; devuelve {chips, mult, xmult} o null
//   (cinta, bombilla, poncho, boleadoras se resuelven dado por dado en game.js)
const AMULETOS = [
  { id: 'herradura', name: 'Herradura', price: 4, desc: '+4 multi.',
    post: () => ({ mult: 4 }) },
  { id: 'ruda', name: 'Ruda macho', price: 4, desc: '+30 fichas si la jugada tiene al menos un par.',
    post: c => PAIR_COMBOS.has(c.combo) ? { chips: 30 } : null },
  { id: 'cinta', name: 'Cinta roja', price: 5, desc: 'Cada 6 puntuado da +3 multi.' },
  { id: 'facon', name: 'Facón', price: 6, desc: '×2 multi si jugás exactamente 3 dados.',
    post: c => c.played.length === 3 ? { xmult: 2 } : null },
  { id: 'mate', name: 'Mate del abuelo', price: 5, desc: '+1 cambio en cada mano.',
    onHandStart: h => { h.cambios++; } },
  { id: 'poncho', name: 'Poncho salteño', price: 5, desc: 'Los 1 puntúan como 7.' },
  { id: 'boleadoras', name: 'Boleadoras', price: 6, desc: 'De los dados que puntúan, el primero y el último cuentan dos veces (los que metés para descartar no cuentan).' },
  { id: 'guitarra', name: 'Guitarra criolla', price: 5, desc: '+8 multi si la jugada es Escalera o Escalerita.',
    post: c => (c.combo === 'escalera' || c.combo === 'escalerita') ? { mult: 8 } : null },
  { id: 'pava', name: 'Pava', price: 4, desc: '+10 fichas por cada cambio que te quede.',
    post: c => c.hand.cambios > 0 ? { chips: 10 * c.hand.cambios } : null },
  { id: 'cuchillo', name: 'Cuchillo de plata', price: 7, desc: '×3 multi si la jugada es Póker o Generala.',
    post: c => (c.combo === 'poker' || c.combo === 'generala') ? { xmult: 3 } : null },
  { id: 'alpargatas', name: 'Alpargatas', price: 6, desc: '+1 jugada por mano, pero −1 cambio.',
    onHandStart: h => { h.jugadas++; h.cambios--; } },
  { id: 'paye', name: 'Payé', price: 5, desc: '+1 multi por cada 5 mangos que tengas.',
    ahora: r => `+${Math.floor(Math.max(r.mangos, 0) / 5)} multi (te quedarían $${r.mangos})`,
    post: c => { const m = Math.floor(c.run.mangos / 5); return m > 0 ? { mult: m } : null; } },
  { id: 'bombilla', name: 'Bombilla', price: 5, desc: 'Cada dado par (2, 4, 6) puntuado da +1 multi.' },
  { id: 'guampa', name: 'Guampa', price: 5, desc: '+3 multi por cada jugada que ya hiciste en esta mano.',
    post: c => c.hand.playsMade > 0 ? { mult: 3 * c.hand.playsMade } : null },
  { id: 'espuelas', name: 'Espuelas', price: 6, desc: '×2 multi si los dados jugados van en orden creciente (mínimo 3).',
    post: c => {
      const v = c.vals;
      if (v.length < 3) return null;
      for (let i = 1; i < v.length; i++) if (v[i] <= v[i - 1]) return null;
      return { xmult: 2 };
    } },
  // ── Nuevos ──
  { id: 'lazo', name: 'Lazo', price: 6, desc: 'Suma a las fichas el valor de todos los dados que quedaron en la mesa.',
    post: c => {
      const s = c.hand.dice.filter(d => !c.played.includes(d)).reduce((a, d) => a + d.value, 0);
      return s > 0 ? { chips: s } : null;
    } },
  { id: 'ombu', name: 'Ombú', price: 9, desc: 'Crece: gana +2 multi para siempre cada vez que jugás Full o Escalera.',
    info: r => `+${r.counters.ombu || 0} multi`,
    post: c => {
      const grows = c.combo === 'full' || c.combo === 'escalera';
      if (grows) c.grow.ombu = 2;
      const m = (c.run.counters.ombu || 0) + (grows ? 2 : 0);
      return m > 0 ? { mult: m } : null;
    } },
  { id: 'sombrero', name: 'Sombrero de Mandinga', price: 9, desc: '×3 multi. Pero tenés un cambio menos por mano.',
    onHandStart: h => { h.cambios--; },
    post: () => ({ xmult: 3 }) },
  // ── Más lugar en la mesa ──
  { id: 'cubilete', name: 'Cubilete de cuero', price: 6, desc: '+1 dado en la mesa.',
    onHandStart: h => { h.tableSize++; } },
  { id: 'alforja', name: 'Alforja', price: 4, desc: '+1 dado en la mesa, pero −1 cambio por mano.',
    onHandStart: h => { h.tableSize++; h.cambios--; } },

  // ── Tanda inspirada en los comodines de Balatro (mecánicas parecidas, todo criollo) ──
  // am.st guarda el estado de los amuletos que cambian con el tiempo (init = valor inicial).
  // Los efectos "por dado" (taba, chuspa, caracol, pañuelo, alba, cuero) se resuelven en game.js.
  { id: 'chuspa', name: 'Chuspa', price: 4, desc: 'Cada dado impar (1, 3, 5) puntuado da +15 fichas.' },
  { id: 'taba', name: 'Taba', price: 5, desc: 'Cada 1 puntuado da +20 fichas y +4 multi.' },
  { id: 'siesta', name: 'Siesta', price: 5, desc: '+15 multi si no te queda ningún cambio.',
    post: c => c.hand.cambios === 0 ? { mult: 15 } : null },
  { id: 'helado', name: 'Helado de dulce de leche', price: 5, init: 100,
    desc: '+100 fichas, pero se derrite: pierde 5 con cada jugada.',
    info: (r, am) => `+${am.st} fichas`,
    post: (c, am) => am.st > 0 ? { chips: am.st } : null,
    afterPlay: am => { am.st -= 5; return am.st <= 0 ? '¡Se derritió el helado!' : null; } },
  { id: 'empanada', name: 'Empanada', price: 4, desc: '+15 multi. Al terminar cada mano, 1 en 6 de que te la comas.',
    available: r => !r.flags.empanadaComida, // una vez que te la comiste, no sale más
    post: () => ({ mult: 15 }),
    afterHand: (am, r) => {
      if (!chance(6)) return null;
      r.flags.empanadaComida = true;
      return '¡Te comiste la empanada! Ahora en la pulpería puede aparecer el Mondongo.';
    } },
  // Sólo aparece después de comerte una empanada (como el Cavendish después del Gros Michel)
  { id: 'mondongo', name: 'Mondongo', price: 4, desc: '×3 multi. Es tan feo que casi nadie se lo come: al terminar cada mano, 1 en 1000 de que te lo comas.',
    available: r => !!r.flags.empanadaComida,
    post: () => ({ xmult: 3 }),
    afterHand: () => chance(1000) ? '¡Alguien se comió el mondongo! (1 en 1000, qué estómago)' : null },
  { id: 'alcancia', name: 'Alcancía de chancho', price: 5, desc: 'Ganás $4 extra al ganar cada mano.' },

  { id: 'caracol', name: 'Caracol', price: 6, desc: 'Cada 1, 2, 3 o 5 puntuado da +5 multi (la espiral de Fibonacci).' },
  { id: 'nandu', name: 'Ñandú', price: 6, init: 0, desc: 'Gana +1 multi por cada jugada y pierde 1 por cada cambio.',
    info: (r, am) => `+${am.st} multi`,
    post: (c, am) => am.st > 0 ? { mult: am.st } : null,
    afterPlay: am => { am.st++; return null; },
    onCambio: am => { am.st = Math.max(0, am.st - 1); } },
  { id: 'tropilla', name: 'Tropilla', price: 6, desc: '+2 fichas por cada dado que queda por salir de la bolsa.',
    ahora: r => `hasta +${2 * r.bag.length} fichas (tenés ${r.bag.length} dados en la bolsa)`,
    post: c => c.hand.draw.length > 0 ? { chips: 2 * c.hand.draw.length } : null },
  { id: 'plazofijo', name: 'Plazo fijo', price: 6, desc: 'El interés máximo sube de $5 a $10.' },
  { id: 'panuelo', name: 'Pañuelo colorado', price: 6, desc: 'Los 6 puntúan dos veces.' },
  { id: 'choclo', name: 'Choclo', price: 6, desc: '×3 multi. Al terminar cada mano, 1 en 6 de que se lo coman.',
    post: () => ({ xmult: 3 }),
    afterHand: () => chance(6) ? '¡Se comieron el choclo!' : null },

  { id: 'pena', name: 'Peña folklórica', price: 8, desc: '×3 multi si la jugada tiene un trío (Trío, Full, Póker o Generala).',
    post: c => ['trio', 'full', 'poker', 'generala'].includes(c.combo) ? { xmult: 3 } : null },
  { id: 'payada', name: 'Payada', price: 8, desc: '×2 multi si la jugada tiene al menos un par.',
    post: c => PAIR_COMBOS.has(c.combo) ? { xmult: 2 } : null },
  { id: 'malambo', name: 'Malambo', price: 8, desc: '×3 multi si la jugada es Escalera o Escalerita.',
    post: c => (c.combo === 'escalera' || c.combo === 'escalerita') ? { xmult: 3 } : null },
  { id: 'alba', name: 'Hora del alba', price: 8, desc: 'En la última jugada de cada mano, los dados puntúan dos veces.' },
  { id: 'tapera', name: 'Tapera', price: 8, desc: '×1 multi por cada lugar de amuleto vacío (contándose a sí misma).',
    ahora: r => { const v = Math.max(0, maxAmuletos() - r.amuletos.length); return `×${1 + v} multi (${v ? v + ' lugar' + (v === 1 ? '' : 'es') + ' vacío' + (v === 1 ? '' : 's') : 'no te quedan lugares vacíos'})`; },
    post: c => { const x = 1 + Math.max(0, maxAmuletos() - c.run.amuletos.length); return x > 1 ? { xmult: x } : null; } },
  { id: 'loro', name: 'Loro barranquero', price: 9, desc: 'Repite el efecto de puntaje del amuleto de su derecha (no copia los que cambian reglas o dan plata).' },

  { id: 'patadeconejo', name: 'Pata de conejo', price: 6,
    desc: 'Las chances "1 en N" pasan a la mitad del número: 1 en 6 → 1 en 3. Vale para todo: el dado de la suerte, la damajuana, la empanada, el choclo...' },
  { id: 'cambalache', name: 'Cambalache', price: 5,
    desc: 'Todo es igual, nada es mejor: pueden salir amuletos repetidos en la pulpería y en los paquetes (y cada copia funciona).' },

  // ── Segunda tanda inspirada en Balatro ──
  // Comunes
  { id: 'toro', name: 'Toro', price: 5, desc: '+2 fichas por cada mango que tengas.',
    ahora: r => `+${2 * Math.max(r.mangos, 0)} fichas (te quedarían $${r.mangos})`,
    post: c => c.run.mangos > 0 ? { chips: 2 * c.run.mangos } : null },
  { id: 'rancho', name: 'Rancho', price: 4, desc: '+3 multi por cada amuleto que tengas.',
    ahora: r => `+${3 * r.amuletos.length} multi (con ${r.amuletos.length} amuletos)`,
    post: c => ({ mult: 3 * c.run.amuletos.length }) },
  { id: 'garrapinada', name: 'Garrapiñada', price: 5, init: 20, desc: '+20 multi, pero pierde 4 al terminar cada mano.',
    info: (r, am) => `+${am.st} multi`,
    post: (c, am) => am.st > 0 ? { mult: am.st } : null,
    afterHand: am => { am.st -= 4; return am.st <= 0 ? '¡Se terminó la garrapiñada!' : null; } },
  { id: 'puno', name: 'Puño cerrado', price: 5, desc: 'Suma a multi el doble del dado más bajo que quede en la mesa.',
    post: c => {
      const quedan = c.hand.dice.filter(d => !c.played.includes(d) && !d.hidden);
      if (!quedan.length) return null;
      return { mult: 2 * Math.min(...quedan.map(d => d.value)) };
    } },
  { id: 'adivina', name: 'Adivina', price: 5, desc: '+1 multi por cada cábala que usaste en la partida.',
    info: r => `+${r.counters.cabalas || 0} multi`,
    post: c => (c.run.counters.cabalas || 0) > 0 ? { mult: c.run.counters.cabalas } : null },
  // Raros
  { id: 'volatinero', name: 'Volatinero', price: 6, desc: '×3 multi en la última jugada de cada mano.',
    post: c => c.hand.jugadas === 1 ? { xmult: 3 } : null },
  { id: 'chamame', name: 'Chamamé', price: 6, desc: 'Los 2, 3, 4 y 5 puntúan dos veces.' },
  { id: 'estrella', name: 'Estrella fugaz', price: 6, desc: 'Al jugar: 1 en 4 de subir de nivel la combinación que jugaste.' },
  { id: 'tahur', name: 'Tahúr', price: 6, desc: '×3 multi si ya jugaste esa misma combinación en esta mano.',
    post: c => c.hand.usedCombos.includes(c.combo) ? { xmult: 3 } : null },
  { id: 'corral', name: 'Corral', price: 6, init: 0, desc: 'Crece: gana +4 fichas cada vez que jugás exactamente 4 dados.',
    info: (r, am) => `+${am.st} fichas`,
    post: (c, am) => {
      const add = c.played.length === 4 ? 4 : 0;
      if (add) c.amGrow.push([am, add]);
      return am.st + add > 0 ? { chips: am.st + add } : null;
    } },
  { id: 'bombachas', name: 'Bombachas de campo', price: 6, init: 0, desc: 'Crece: gana +2 multi cada vez que la jugada tiene un doble par (Doble par o Full).',
    info: (r, am) => `+${am.st} multi`,
    post: (c, am) => {
      const add = (c.combo === 'doblepar' || c.combo === 'full') ? 2 : 0;
      if (add) c.amGrow.push([am, add]);
      return am.st + add > 0 ? { mult: am.st + add } : null;
    } },
  { id: 'coleccionista', name: 'Coleccionista', price: 6, init: 1,
    desc: 'Gana ×0.25 multi cada vez que agregás un dado a tu bolsa.',
    info: (r, am) => `×${am.st} multi`,
    post: (c, am) => am.st > 1 ? { xmult: am.st } : null },
  { id: 'gatonegro', name: 'Gato negro', price: 6, init: 1, desc: 'Gana ×0.25 multi cada vez que salta un dado de la suerte.',
    info: (r, am) => `×${am.st} multi`,
    post: (c, am) => am.st > 1 ? { xmult: am.st } : null },
  { id: 'guiso', name: 'Guiso de lentejas', price: 6, init: 2, desc: '×2 multi, pero pierde ×0.05 por cada dado que cambiás.',
    info: (r, am) => `×${(Math.round(am.st * 100) / 100).toLocaleString('es-AR')} multi`,
    post: (c, am) => am.st > 1 ? { xmult: Math.round(am.st * 100) / 100 } : null,
    onCambio: (am, n) => { am.st = Math.max(1, am.st - 0.05 * n); } },
  { id: 'sifon', name: 'Sifón de soda', price: 6, init: 10, desc: 'Los dados puntúan dos veces durante las próximas 10 jugadas.',
    info: (r, am) => `le quedan ${am.st} jugadas`,
    afterPlay: am => { am.st--; return am.st <= 0 ? '¡Se quedó sin soda el sifón!' : null; } },
  { id: 'medano', name: 'Médano', price: 6, desc: '+3 multi por cada dado de menos que tu bolsa inicial (60).',
    ahora: r => `+${3 * Math.max(0, PER_VALUE * 6 - r.bag.length)} multi (tenés ${r.bag.length} dados)`,
    post: c => { const menos = PER_VALUE * 6 - c.run.bag.length; return menos > 0 ? { mult: 3 * menos } : null; } },
  { id: 'curandera', name: 'Curandera', price: 6, desc: 'Al empezar cada mano te da una cábala al azar (si tenés lugar).',
    onHandStart: h => {
      const r = G.run;
      if (r.consumibles.length >= maxConsumibles()) return;
      const c = pick(CABALAS);
      r.consumibles.push(c.id);
      PROGRESS.add('cabalas', c.id);
      h.startNotes.push(`La Curandera te dio: ${c.name}`);
    } },
  // Épicos
  { id: 'figurita', name: 'Figurita difícil', price: 8, desc: 'Cada amuleto raro que tengas da ×1.5 multi.',
    ahora: r => { const n = r.amuletos.filter(a => AMULETO[a.id].rarity === 'raro').length; return `×${(Math.round(Math.pow(1.5, n) * 100) / 100).toLocaleString('es-AR')} multi (con ${n} raro${n === 1 ? '' : 's'})`; },
    post: c => {
      const n = c.run.amuletos.filter(a => AMULETO[a.id].rarity === 'raro').length;
      return n ? { xmult: Math.round(Math.pow(1.5, n) * 100) / 100 } : null;
    } },
  { id: 'rateado', name: 'Rateado', price: 8, desc: '×0.25 multi extra por cada mano que salteaste en la partida.',
    info: r => `×${(1 + 0.25 * (r.counters.salteadas || 0)).toLocaleString('es-AR')} multi`,
    post: c => (c.run.counters.salteadas || 0) > 0 ? { xmult: 1 + 0.25 * c.run.counters.salteadas } : null },
  { id: 'cuatrero', name: 'Cuatrero', price: 8, desc: 'Suma a multi lo que valen tus otros amuletos si los vendieras.',
    ahora: (r, yo) => `+${r.amuletos.filter(a => a !== yo).reduce((s, a) => s + sellPrice(a), 0)} multi`,
    post: (c, am) => {
      const v = c.run.amuletos.filter(a => a !== am).reduce((s, a) => s + sellPrice(a), 0);
      return v > 0 ? { mult: v } : null;
    } },
  { id: 'eco', name: 'Eco de la quebrada', price: 9, desc: 'Repite el efecto de puntaje del amuleto de más a la izquierda (no copia los que cambian reglas o dan plata).' },

  // ── Legendarios: muy muy difíciles de encontrar ──
  { id: 'vizcacha', name: 'Viejo Vizcacha', price: 12, init: 0,
    desc: 'Gana ×1 multi por cada 20 dados que cambiás. "Hacete amigo del juez..."',
    info: (r, am) => `×${1 + Math.floor(am.st / 20)} multi (cambiaste ${am.st})`,
    post: (c, am) => am.st >= 20 ? { xmult: 1 + Math.floor(am.st / 20) } : null,
    onCambio: (am, n) => { am.st += n; } },
  { id: 'contra', name: 'La Contra', price: 12, desc: 'Te protege del daño: las apariciones no tienen ningún efecto.' },
  { id: 'cuero', name: 'Cuero de lobizón', price: 12, desc: 'Cada 6 puntuado da ×1.5 multi.' },
  { id: 'cementerio', name: 'Cementerio de dados', price: 12, init: 1,
    desc: 'Gana ×0.5 multi cada vez que sacás un dado de la bolsa (pozo, pulpería o damajuana rota).',
    info: (r, am) => `×${am.st} multi`,
    post: (c, am) => am.st > 1 ? { xmult: am.st } : null },
];
const AMULETO = Object.fromEntries(AMULETOS.map(a => [a.id, a]));

// ── Rarezas ──
// weight: % de que salga esa rareza cada vez que aparece un amuleto (pulpería o atado)
const RAREZAS = {
  comun:      { name: 'Común',      plural: 'Comunes',     weight: 62 },
  raro:       { name: 'Raro',       plural: 'Raros',       weight: 29 },
  epico:      { name: 'Épico',      plural: 'Épicos',      weight: 8.6 },
  legendario: { name: 'Legendario', plural: 'Legendarios', weight: 0.4 },
};
const RAREZA_DE = {
  herradura: 'comun', ruda: 'comun', pava: 'comun', paye: 'comun', guampa: 'comun',
  bombilla: 'comun', guitarra: 'comun', mate: 'comun', alforja: 'comun',
  chuspa: 'comun', taba: 'comun', siesta: 'comun', helado: 'comun', empanada: 'comun', alcancia: 'comun', mondongo: 'comun', patadeconejo: 'raro',
  cinta: 'raro', facon: 'raro', poncho: 'raro', boleadoras: 'raro', alpargatas: 'raro',
  espuelas: 'raro', lazo: 'raro', cubilete: 'raro',
  caracol: 'raro', nandu: 'raro', tropilla: 'raro', plazofijo: 'raro', panuelo: 'raro', choclo: 'raro', cambalache: 'raro',
  cuchillo: 'epico', ombu: 'epico', sombrero: 'epico',
  pena: 'epico', payada: 'epico', malambo: 'epico', alba: 'epico', tapera: 'epico', loro: 'epico',
  toro: 'comun', rancho: 'comun', garrapinada: 'comun', puno: 'comun', adivina: 'comun',
  volatinero: 'raro', chamame: 'raro', estrella: 'raro', tahur: 'raro', corral: 'raro', bombachas: 'raro',
  coleccionista: 'raro', gatonegro: 'raro', guiso: 'raro', sifon: 'raro', medano: 'raro', curandera: 'raro',
  figurita: 'epico', rateado: 'epico', cuatrero: 'epico', eco: 'epico',
  contra: 'legendario', cuero: 'legendario', cementerio: 'legendario', vizcacha: 'legendario',
};
AMULETOS.forEach(a => (a.rarity = RAREZA_DE[a.id] || 'comun'));

// ── Ediciones de amuletos (como las de Balatro) ──
// chance: sobre 100, al aparecer en la pulpería. price: lo que se suma al precio.
const EDICIONES = {
  plateado:  { name: 'Plateado',  chance: 8, price: 2, chips: 50, desc: '+50 fichas.' },
  guarda:    { name: 'Con guarda pampa', chance: 5, price: 3, mult: 10, desc: '+10 multi.' },
  fileteado: { name: 'Fileteado', chance: 3, price: 5, xmult: 1.5, desc: '×1.5 multi.' },
  embrujado: { name: 'Embrujado', chance: 2, price: 5, desc: '+1 lugar para amuletos.' },
};

// ── Tragos: te los dan por saltear una mano. ──
// La mayoría valen PARA TODA LA PARTIDA y se toman una sola vez, salvo los "stack" (el porrón), que se acumulan.
// "alToque": se toman y listo (plata en el momento); pueden volver a salir.
// "pendiente": quedan servidos hasta que se usan (la grapa en la próxima pulpería, el whisky en el próximo salteo).
const TRAGOS = [
  { id: 'fernet',   name: 'Fernet con coca',  desc: '+3 multi en todas las jugadas.' },
  { id: 'tinto',    name: 'Vino en pingüino', desc: '+15 fichas en todas las jugadas.' },
  { id: 'pomelo',   name: 'Vino con pomelo',  desc: '+1 cambio en cada mano.' },
  { id: 'cana',     name: 'Caña',             desc: '+1 jugada en cada mano.' },
  { id: 'gancia',   name: 'Gancia con limón', desc: 'La primera jugada de cada mano tiene ×1.5 multi.' },
  { id: 'ginebra',  name: 'Ginebra',          desc: 'Los dados que sacás al cambiar también cuentan para la servida.' },
  { id: 'clerico',  name: 'Clericó',          desc: 'La pulpería ofrece un amuleto más.' },
  { id: 'licor',    name: 'Licor de chañar',  desc: '+1 lugar para cábalas.' },
  { id: 'cerveza',  name: 'Porrón de cerveza', stack: true, desc: '+$1 cada vez que ganás una mano (se acumula).' },
  { id: 'sidra',    name: 'Sidra',            alToque: true, desc: 'Te da $8 en el momento.' },
  { id: 'vermu',    name: 'Vermú con soda',   alToque: true, desc: 'Duplica tus mangos en el momento (hasta $15 más).' },
  { id: 'grapa',    name: 'Grapa',            pendiente: true, pulperia: true, desc: 'En la próxima pulpería, un amuleto de la vidriera te sale gratis: el que tiene la etiqueta “Gratis”. Si pedís otra mercadería, se pierde.' },
  { id: 'whisky',   name: 'Whisky doble',     pendiente: true, desc: 'El próximo trago que te den por saltear viene doble.' },
  { id: 'ajenjo',   name: 'Ajenjo',           pendiente: true, pulperia: true, desc: 'En la próxima pulpería aparece un amuleto Embrujado (+1 lugar para amuletos), y te sale gratis. Si pedís otra mercadería, se pierde.' },
  { id: 'conac',    name: 'Coñac',            pendiente: true, pulperia: true, desc: 'En la próxima pulpería aparece un amuleto raro, y te sale gratis. Si pedís otra mercadería, se pierde.' },
  { id: 'hesperidina', name: 'Hesperidina',   pendiente: true, pulperia: true, desc: 'En la próxima pulpería, las dos primeras veces que pedís otra mercadería son gratis.' },
  { id: 'champana', name: 'Champaña',         alToque: true, desc: 'Una combinación al azar sube 2 niveles en el momento.' },
  { id: 'amargo',   name: 'Amargo serrano',   alToque: true, desc: 'Te da $3 por cada amuleto que tengas (hasta $15) en el momento.' },
];
const VERMU_TOPE = 15;
const AMARGO_POR = 3, AMARGO_TOPE = 15;
const TRAGO = Object.fromEntries(TRAGOS.map(t => [t.id, t]));

// ── Apuestas (como las de Balatro), con los cantos del truco ──
// Son acumulativas: cada una trae su regla más todas las anteriores.
// Se destraban ganándole a Mandinga en la apuesta anterior.
const APUESTAS = [
  { name: 'A los porotos',       desc: 'Partida normal, sin plata en juego.' },
  { name: 'Envido',              desc: 'La Primera mano no da premio.' },
  { name: 'Real envido',         desc: 'Los objetivos son un 20% más altos.' },
  { name: 'Falta envido',        desc: 'Algunos amuletos salen clavados: no se pueden vender.' },
  { name: 'Truco',               desc: 'Un cambio menos por mano.' },
  { name: 'Retruco',             desc: 'Los objetivos suben otro 20%.' },
  { name: 'Quiero vale cuatro',  desc: 'Algunos amuletos salen fiados: dejan de andar después de 5 manos.' },
  { name: 'Contraflor al resto', desc: 'Algunos amuletos salen alquilados: cuestan $1, pero te cobran $3 por cada mano que ganás.' },
];
const FLAG_CHANCE = 0.3;  // chance de que un amuleto salga clavado / fiado / alquilado
const FIADO_MANOS = 5;
const ALQUILER = 3;

// ── Paquetes de la pulpería (como los sobres de Balatro): abrís y elegís 1 ──
const PACKS = [
  { id: 'atado',  name: 'Atado de amuletos', price: 6, kind: 'amuleto', show: 3, icon: 'herradura', desc: 'Elegí 1 de 3 amuletos.' },
  { id: 'sobre',  name: 'Sobre de cábalas',  price: 4, kind: 'cabala',  show: 3, icon: 'espejo',    desc: 'Elegí 1 de 3 cábalas.' },
  { id: 'velas',  name: 'Ristra de velas',   price: 3, kind: 'promesa', show: 3, icon: 'vela',      desc: 'Elegí 1 de 3 promesas.' },
  { id: 'dados',  name: 'Cubilete de dados', price: 4, kind: 'dado',    show: 4, icon: null,        desc: 'Elegí 1 de 4 dados (casi todos con mejora).' },
];
const PACK = Object.fromEntries(PACKS.map(p => [p.id, p]));

// min/max: cuántos dados hay que tener elegidos.
// Las que cambian un dado lo cambian PARA SIEMPRE (también en la bolsa).
const CABALAS = [
  { id: 'soplar',   name: 'Soplar los dados', price: 3, min: 1, max: 5, desc: 'Cambiá gratis los dados elegidos.' },
  { id: 'pasar',    name: 'Pasar la mano',    price: 3, min: 1, max: 1, desc: '+1 al dado elegido, para siempre (el 6 pasa a 1).' },
  { id: 'bajar',    name: 'Bajar la mano',    price: 3, min: 1, max: 1, desc: '−1 al dado elegido, para siempre (el 1 pasa a 6).' },
  { id: 'vuelta',   name: 'Dar vuelta',       price: 3, min: 1, max: 1, desc: 'El dado elegido pasa a su cara opuesta, para siempre (suman 7).' },
  { id: 'espejo',   name: 'Espejo',           price: 4, min: 2, max: 2, desc: 'Elegí 2 dados: el segundo se convierte en el primero, para siempre.' },
  { id: 'madera',   name: 'Tocar madera',     price: 4, min: 0, max: 5, desc: '+1 jugada en esta mano.' },
  { id: 'quemar',   name: 'Tirar al pozo',    price: 3, min: 1, max: 2, desc: 'Saca hasta 2 dados elegidos de tu bolsa, para siempre.' },
  { id: 'mellizo',  name: 'Mellizo',          price: 4, min: 1, max: 1, desc: 'Agrega a tu bolsa una copia del dado elegido.' },
  { id: 'gualicho', name: 'Gualicho',         price: 4, min: 1, max: 1, desc: 'Le pone una mejora al azar al dado elegido, para siempre.' },
];
const CABALA = Object.fromEntries(CABALAS.map(c => [c.id, c]));

const APARICIONES = [
  { id: 'pombero',  name: 'El Pombero',  desc: 'En cada tirada esconde un dado: no lo podés usar.' },
  { id: 'luzmala',  name: 'La Luz Mala', desc: 'Dos dados quedan boca abajo hasta que los jugás.' },
  { id: 'lobizon',  name: 'El Lobizón',  desc: 'Después de cada jugada, los dados que quedaron en la mesa se dan vuelta.' },
  { id: 'viuda',    name: 'La Viuda',    desc: 'Cada cambio te cuesta 1 mango.' },
  { id: 'familiar', name: 'El Familiar', desc: 'Tu amuleto de más a la izquierda no funciona.' },
  // Las que castigan las bolsas de un solo número
  { id: 'duende',    name: 'El Duende',    desc: 'No podés repetir combinación: si la repetís, no puntúa.' },
  { id: 'basilisco', name: 'El Basilisco', desc: 'Te mira y te paraliza: jugás 4 dados como mucho.' },
  { id: 'salamanca', name: 'La Salamanca', desc: 'Se queda con la mitad de los dados del número que más tenés en la bolsa: no salen en esta mano.' },
  { id: 'mandinga', name: 'Mandinga',    desc: 'El Par y el Doble par no puntúan, y no podés repetir combinación. Jugate el alma.' },
];

// ── Mejoras de dado (cada dado de la bolsa tiene un número fijo y una de estas) ──
// body/shade/pip/one: colores del sprite
const DIE_TYPES = {
  comun:     { name: 'Dado común',        price: 2, body: '#f4ead5', shade: '#e3c08f', pip: '#1a1020', one: '#c0392b',
               desc: 'Un dado de hueso, cargado para caer siempre en su número.' },
  plata:     { name: 'Dado de plata',     price: 5, body: '#c8ced6', shade: '#8a909a', pip: '#1a1020', one: '#1a1020',
               desc: '×1.5 multi si queda en la mesa cuando jugás (no hay que jugarlo).' },
  asta:      { name: 'Dado de asta',      price: 4, body: '#d8c3a0', shade: '#a88a60', pip: '#4a2c18', one: '#7a1c1c',
               desc: '+20 fichas cuando puntúa.' },
  quebracho: { name: 'Dado de quebracho', price: 5, body: '#9a4a2a', shade: '#6b2e18', pip: '#f4ead5', one: '#f2c14e',
               desc: '+4 multi cuando puntúa.' },
  vidrio:    { name: 'Dado de damajuana', price: 5, body: '#9fd3c7', shade: '#5fa597', pip: '#1a3a34', one: '#1a3a34',
               desc: '×2 multi cuando puntúa, pero tiene 1 en 4 de romperse para siempre.' },
  suerte:    { name: 'Dado de la suerte', price: 5, body: '#7fbf5a', shade: '#4e8a3a', pip: '#1a3a1a', one: '#f2c14e',
               desc: 'Cuando puntúa: 1 en 5 de dar +20 multi y 1 en 15 de darte $20.' },
  oro:       { name: 'Dado de oro',       price: 5, body: '#f2c14e', shade: '#c08a2a', pip: '#5a3a1a', one: '#7a1c1c',
               desc: 'Te da $2 cuando puntúa.' },
  mandinga:  { name: 'Dado de Mandinga',  price: 8, body: '#c0392b', shade: '#7a1c1c', pip: '#f2c14e', one: '#f2c14e',
               desc: 'Comodín: cuenta como el valor que más te convenga.' },
};
const SPECIAL_TYPES = Object.keys(DIE_TYPES).filter(t => t !== 'comun');
const PER_VALUE = 10;  // bolsa inicial: 10 unos, 10 dos, ... 10 seis (60 dados)
const MIN_BAG = 12;
const REMOVE_DIE_PRICE = 1;

const TARGETS = [300, 700, 1800, 4500, 11000, 25000, 55000, 120000];
const HAND_MULT = [1, 1.5, 2];
const HAND_NAMES = ['Primera mano', 'Segunda mano', 'Aparición'];
const HAND_REWARD = [3, 4, 5];
const NIGHTS = 8;
const MAX_AMULETOS = 5;
const MAX_CONSUMIBLES = 2;
const DICE_ON_TABLE = 6;
const MAX_PLAY = 5;
