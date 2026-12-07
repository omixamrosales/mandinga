// ─────────────────────────────────────────────────────────────
//  Descubrimientos del almanaque (como la Colección de Balatro).
//  Se guardan en el navegador y duran entre partidas.
//  Categorías: amuletos, ediciones, dados, cabalas, tragos, paquetes, apariciones.
// ─────────────────────────────────────────────────────────────

const PROGRESS = (() => {
  const KEY = 'mandinga-descubiertos';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* sin storage: dura sólo esta sesión */ }
  };

  // Lo que se conoce desde el principio
  const ALWAYS = { dados: ['comun'] };

  const api = {
    onNew: null, // la interfaz lo usa para avisar "¡nuevo en el almanaque!"
    has(cat, id) {
      return (ALWAYS[cat] || []).includes(id) || !!(data[cat] && data[cat].includes(id));
    },
    add(cat, id) {
      if (!id || api.has(cat, id)) return false;
      (data[cat] = data[cat] || []).push(id);
      save();
      if (api.onNew) api.onNew(cat, id);
      return true;
    },
    count(cat, ids) { return ids.filter(id => api.has(cat, id)).length; },

    // Consejos de primera vez: devuelve true sólo la primera vez que se pide cada uno
    tip(id) {
      if (/demo=/.test(location.hash)) return false; // el modo demo no gasta los consejos
      const seen = data.tips = data.tips || [];
      if (seen.includes(id)) return false;
      seen.push(id);
      save();
      return true;
    },

    // Apuestas: la más alta en la que le ganaste a Mandinga (-1 = ninguna todavía)
    stakeWon() { return typeof data.stakeWon === 'number' ? data.stakeWon : -1; },
    winStake(level) {
      if (level <= api.stakeWon()) return false;
      data.stakeWon = level;
      save();
      return true;
    },
  };
  return api;
})();
