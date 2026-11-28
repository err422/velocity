// Unified 8-Map Competitive FPS Arena Catalog for TDM 5v5 and 4P FFA.
// Combines rebuilt CoD classics (Nuketown, Rust) from codMaps.js with the 6 brand-new
// Valorant-styled 3-lane FPS maps (Mirage Citadel, Shoot House, Highrise, Terminal, Summit, Cargo Port)
// from tacticalMaps.js.
(function (root) {
  'use strict';

  const codMod = (root.CodMapCatalog && Array.isArray(root.CodMapCatalog.COD_MAPS))
    ? root.CodMapCatalog
    : (typeof require === 'function' ? (() => {
        try { return require('./codMaps.js'); } catch (_) { return null; }
      })() : null);

  const tacMod = (root.TacticalMapCatalog && Array.isArray(root.TacticalMapCatalog.TACTICAL_MAPS))
    ? root.TacticalMapCatalog
    : (typeof require === 'function' ? (() => {
        try { return require('./tacticalMaps.js'); } catch (_) { return null; }
      })() : null);

  const codList = codMod && Array.isArray(codMod.COD_MAPS) ? codMod.COD_MAPS : [];
  const tacList = tacMod && Array.isArray(tacMod.TACTICAL_MAPS) ? tacMod.TACTICAL_MAPS : [];

  const UNIFIED_ARENA_CATALOG = Object.freeze([...codList, ...tacList]);
  const ARENA_IDS = Object.freeze(UNIFIED_ARENA_CATALOG.map((a) => a.id));
  const ARENA_BY_ID = Object.create(null);
  for (const a of UNIFIED_ARENA_CATALOG) ARENA_BY_ID[a.id] = a;

  function isValidArenaId(id) {
    return typeof id === 'string' && Boolean(ARENA_BY_ID[id]);
  }

  function normalizeArenaId(id, fallback) {
    if (isValidArenaId(id)) return id;
    if (isValidArenaId(fallback)) return fallback;
    return ARENA_IDS[0] || 'arena_nuketown';
  }

  function getArenaMeta(id) {
    return ARENA_BY_ID[id] || null;
  }

  function getArenaName(id) {
    const meta = ARENA_BY_ID[id];
    return meta ? meta.name : 'Arena';
  }

  function getCatalogForMode(_mode) {
    return UNIFIED_ARENA_CATALOG;
  }

  function pickVoteOptions(currentMapId, rng) {
    const poolIds = ARENA_IDS;
    const cur = poolIds.includes(currentMapId) ? currentMapId : poolIds[0];
    const rand = typeof rng === 'function' ? rng : Math.random;
    const others = poolIds.filter((id) => id !== cur);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = others[i];
      others[i] = others[j];
      others[j] = tmp;
    }
    return [others[0], others[1], cur].filter(Boolean);
  }

  const api = {
    ARENA_CATALOG: UNIFIED_ARENA_CATALOG,
    ARENA_IDS,
    ARENA_BY_ID,
    isValidArenaId,
    normalizeArenaId,
    getArenaMeta,
    getArenaName,
    getCatalogForMode,
    pickVoteOptions,
    buildArenaNuketown: codMod ? codMod.buildArenaNuketown : null,
    buildArenaRust: codMod ? codMod.buildArenaRust : null,
    buildArenaMirage: tacMod ? tacMod.buildArenaMirage : null,
    buildArenaShootHouse: tacMod ? tacMod.buildArenaShootHouse : null,
    buildArenaHighrise: tacMod ? tacMod.buildArenaHighrise : null,
    buildArenaTerminal: tacMod ? tacMod.buildArenaTerminal : null,
    buildArenaSummit: tacMod ? tacMod.buildArenaSummit : null,
    buildArenaCargo: tacMod ? tacMod.buildArenaCargo : null
  };

  root.ArenaCatalog = api;
  if (codMod) {
    root.buildArenaNuketown = codMod.buildArenaNuketown;
    root.buildArenaRust = codMod.buildArenaRust;
  }
  if (tacMod) {
    root.buildArenaMirage = tacMod.buildArenaMirage;
    root.buildArenaShootHouse = tacMod.buildArenaShootHouse;
    root.buildArenaHighrise = tacMod.buildArenaHighrise;
    root.buildArenaTerminal = tacMod.buildArenaTerminal;
    root.buildArenaSummit = tacMod.buildArenaSummit;
    root.buildArenaCargo = tacMod.buildArenaCargo;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
