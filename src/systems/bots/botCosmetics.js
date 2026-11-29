// =====================================================================
// VELOCITY — Bot Rank-Tier Gun Skins, Calling Cards & Clan Tag System
// Maps each bot's career Level (1-55) & Prestige (0-10) to authentic
// VELOCITY weapon camos (with ~10% early mastery flex), BO6/MW3-style
// procedural SVG calling cards, and classic CoD clan tags.
// =====================================================================
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BotCosmetics = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const CAMO_META = Object.freeze({
    factory: { id: 'factory', name: 'Factory Issue', accent: '#94a3b8', tier: 'STOCK', isMastery: false },
    tactical_carbon: { id: 'tactical_carbon', name: 'Tactical Carbon', accent: '#6fa8c8', tier: 'BASE', isMastery: false },
    cyber_wireframe: { id: 'cyber_wireframe', name: 'Cyber Wireframe', accent: '#38f6ff', tier: 'BASE', isMastery: false },
    holo_prism: { id: 'holo_prism', name: 'Holo Prism', accent: '#7bf0ff', tier: 'BASE', isMastery: false },
    damascus: { id: 'damascus', name: 'Damascus Steel', accent: '#c8d6e2', tier: 'BASE', isMastery: false },
    molten_magma: { id: 'molten_magma', name: 'Molten Magma', accent: '#ff5e1a', tier: 'BASE', isMastery: false },
    ronin_sakura: { id: 'ronin_sakura', name: 'Ronin Sakura', accent: '#ff8ec7', tier: 'BASE', isMastery: false },
    cod_mercury: { id: 'cod_mercury', name: 'Mercury', accent: '#dbe8f4', tier: 'PRESTIGE', isMastery: false },
    cod_molten_obsidian: { id: 'cod_molten_obsidian', name: 'Molten Obsidian', accent: '#ff7b24', tier: 'PRESTIGE', isMastery: false },
    cod_constellation: { id: 'cod_constellation', name: "Constellation's End", accent: '#f6cb64', tier: 'PRESTIGE', isMastery: false },
    cod_orion: { id: 'cod_orion', name: 'Orion', accent: '#63a8ff', tier: 'SIGNATURE', isMastery: true },
    cod_retro_grid: { id: 'cod_retro_grid', name: 'Retro Grid', accent: '#ff49c4', tier: 'SIGNATURE', isMastery: true },
    cod_forged_titanium: { id: 'cod_forged_titanium', name: 'Forged Titanium', accent: '#9cb8cc', tier: 'SIGNATURE', isMastery: true },
    cod_stained_glass: { id: 'cod_stained_glass', name: 'Stained Glass', accent: '#f5b841', tier: 'SIGNATURE', isMastery: true },
    cod_polyatomic: { id: 'cod_polyatomic', name: 'Polyatomic', accent: '#b45cff', tier: 'SIGNATURE', isMastery: true },
    camo_gold: { id: 'camo_gold', name: 'Gold', accent: '#ffd84d', tier: 'MASTERY', isMastery: true },
    cod_opal: { id: 'cod_opal', name: 'Opal', accent: '#e8f4ff', tier: 'MASTERY', isMastery: true },
    camo_diamond: { id: 'camo_diamond', name: 'Diamond', accent: '#e6f7ff', tier: 'MASTERY', isMastery: true },
    cod_dark_spine: { id: 'cod_dark_spine', name: 'Dark Spine', accent: '#d946ff', tier: 'MASTERY', isMastery: true },
    cod_borealis: { id: 'cod_borealis', name: 'Borealis', accent: '#34f5c5', tier: 'MASTERY', isMastery: true },
    cod_interstellar: { id: 'cod_interstellar', name: 'Interstellar', accent: '#9d7bff', tier: 'MASTERY', isMastery: true },
    camo_dark_matter: { id: 'camo_dark_matter', name: 'Dark Matter', accent: '#c06bff', tier: 'FINAL MASTERY', isMastery: true },
    cod_nebula: { id: 'cod_nebula', name: 'Nebula', accent: '#c95bff', tier: 'FINAL MASTERY', isMastery: true }
  });

  const WEAPON_CLASS_SIGNATURE = Object.freeze({
    rifle: 'cod_orion',
    burst: 'cod_orion',
    dmr: 'cod_orion',
    smg: 'cod_retro_grid',
    mp7: 'cod_retro_grid',
    shotgun: 'cod_forged_titanium',
    awp: 'cod_stained_glass',
    scout: 'cod_stained_glass',
    deagle: 'cod_polyatomic',
    revolver: 'cod_polyatomic',
    pistol: 'cod_polyatomic',
    g18: 'cod_polyatomic',
    usps: 'cod_polyatomic'
  });

  const CALLING_CARDS = Object.freeze([
    { id: 'recon_grid', name: 'Night Recon', bgA: '#0b1523', bgB: '#162c46', accent: '#38bdf8', tierMin: 0 },
    { id: 'crimson_ops', name: 'Crimson Ops', bgA: '#1c090d', bgB: '#4a111a', accent: '#ef4444', tierMin: 0 },
    { id: 'desert_strike', name: 'Desert Strike', bgA: '#23170b', bgB: '#4c3214', accent: '#f59e0b', tierMin: 0 },
    { id: 'urban_wolf', name: 'Urban Wolf', bgA: '#111827', bgB: '#263244', accent: '#94a3b8', tierMin: 0 },
    { id: 'cyber_vector', name: 'Vector Pulse', bgA: '#0a1820', bgB: '#123e4e', accent: '#22d3ee', tierMin: 1 },
    { id: 'molten_breach', name: 'Molten Breach', bgA: '#240c08', bgB: '#5c1d0d', accent: '#fb923c', tierMin: 1 },
    { id: 'gold_division', name: 'Gold Division', bgA: '#1f1705', bgB: '#4d3909', accent: '#facc15', tierMin: 2 },
    { id: 'obsidian_nuke', name: 'Tactical Nuke', bgA: '#140c1f', bgB: '#38154e', accent: '#e879f9', tierMin: 2 },
    { id: 'interstellar_ops', name: 'Interstellar', bgA: '#0b0a22', bgB: '#221754', accent: '#a78bfa', tierMin: 3 },
    { id: 'dark_matter_apex', name: 'Dark Matter', bgA: '#12061c', bgB: '#3c0b5c', accent: '#c084fc', tierMin: 3 }
  ]);

  const CLAN_TAGS_CASUAL = Object.freeze(['', '', '', '', '404', 'EZ', 'TDM', 'BO2', 'VEL', 'GG', '1V1', 'RIP']);
  const CLAN_TAGS_SWEAT = Object.freeze(['OPTIC', 'FAZE', 'APEX', 'BO2', '1V1', 'MLG', 'RAW', 'VEL', 'NUK', 'SWEAT', 'COD', 'PRO', '']);

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let s = hashString(seedStr) || 0x9e3779b9;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function resolveRng(seedOrRng) {
    if (typeof seedOrRng === 'function') return seedOrRng;
    if (typeof seedOrRng === 'string' || typeof seedOrRng === 'number') {
      return createSeededRng(String(seedOrRng));
    }
    return Math.random;
  }

  function pickFrom(arr, rng) {
    if (!Array.isArray(arr) || !arr.length) return '';
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }

  function computeRankTier(level, prestige) {
    const p = Math.max(0, Math.floor(Number(prestige) || 0));
    const lv = Math.max(1, Math.min(55, Math.floor(Number(level) || 1)));
    if (p >= 4) return 'prestige_apex';
    if (p >= 1) return 'prestige_sweat';
    if (lv >= 46) return 'commander';
    if (lv >= 30) return 'veteran';
    if (lv >= 15) return 'regular';
    return 'recruit';
  }

  // Computes a 0..1 normalized sweat factor from career level, prestige, and SR
  function computeSweatFactor(level, prestige, skillRating) {
    const p = Math.max(0, Math.floor(Number(prestige) || 0));
    const lv = Math.max(1, Math.min(55, Math.floor(Number(level) || 1)));
    const sr = Number.isFinite(Number(skillRating)) ? Number(skillRating) : 1000;
    const rankScore = Math.min(1, ((p * 55 + lv) - 1) / 140);
    const srScore = Math.max(0, Math.min(1, (sr - 650) / 1350));
    return Number(Math.max(0, Math.min(1, rankScore * 0.62 + srScore * 0.38)).toFixed(3));
  }

  // Strict rank-tier camo assignment + ~10% early mastery camo flex on regular/veteran/commander/prestige bots
  function pickBotCamoForRank(level, prestige, weaponId, seedOrRng) {
    const rng = resolveRng(seedOrRng);
    const p = Math.max(0, Math.floor(Number(prestige) || 0));
    const lv = Math.max(1, Math.min(55, Math.floor(Number(level) || 1)));
    const sigCamo = WEAPON_CLASS_SIGNATURE[String(weaponId || 'rifle').toLowerCase()] || 'cod_orion';

    // Early mastery flex (~10% chance for camo grinders below the normal unlock bracket)
    const flexRoll = rng();

    if (p >= 4) {
      return pickFrom(['camo_dark_matter', 'cod_nebula', 'cod_interstellar', 'camo_diamond', 'cod_borealis', 'cod_dark_spine'], rng);
    }
    if (p >= 1) {
      if (flexRoll < 0.12) {
        return pickFrom(['camo_dark_matter', 'cod_nebula', 'cod_interstellar'], rng);
      }
      return pickFrom(['cod_opal', 'camo_diamond', 'cod_dark_spine', 'cod_borealis', 'camo_gold', sigCamo], rng);
    }
    if (lv >= 46) {
      if (flexRoll < 0.11) {
        return pickFrom(['cod_opal', 'camo_diamond', 'camo_dark_matter'], rng);
      }
      return pickFrom(['camo_gold', sigCamo, 'cod_constellation', 'cod_molten_obsidian', 'molten_magma'], rng);
    }
    if (lv >= 30) {
      if (flexRoll < 0.10) {
        return pickFrom(['camo_gold', 'cod_opal'], rng);
      }
      return pickFrom(['damascus', 'molten_magma', 'ronin_sakura', 'cod_mercury', 'cod_molten_obsidian', 'holo_prism'], rng);
    }
    if (lv >= 15) {
      if (flexRoll < 0.08) {
        return 'camo_gold';
      }
      return pickFrom(['tactical_carbon', 'cyber_wireframe', 'holo_prism', 'damascus', 'factory'], rng);
    }
    // Lv 1-14 Recruit: mostly Factory or early Tactical Carbon (tiny 4% sweat-smurf Gold flex)
    if (flexRoll < 0.04) return 'camo_gold';
    return pickFrom(['factory', 'factory', 'tactical_carbon', 'cyber_wireframe'], rng);
  }

  function getCamoMeta(camoId) {
    const id = String(camoId || 'factory');
    return CAMO_META[id] || CAMO_META.factory;
  }

  function pickBotCallingCard(level, prestige, seedOrRng) {
    const rng = resolveRng(seedOrRng);
    const p = Math.max(0, Math.floor(Number(prestige) || 0));
    const lv = Math.max(1, Math.min(55, Math.floor(Number(level) || 1)));
    const maxTier = p >= 1 ? 3 : (lv >= 42 ? 2 : (lv >= 20 ? 1 : 0));
    const eligible = CALLING_CARDS.filter((c) => c.tierMin <= maxTier);
    // Bias slightly toward higher-tier calling cards for higher-rank players
    if (maxTier >= 2 && rng() < 0.65) {
      const top = eligible.filter((c) => c.tierMin >= maxTier - 1);
      if (top.length) return pickFrom(top, rng);
    }
    return pickFrom(eligible, rng) || CALLING_CARDS[0];
  }

  function pickBotClanTag(level, prestige, seedOrRng) {
    const rng = resolveRng(seedOrRng);
    const p = Math.max(0, Math.floor(Number(prestige) || 0));
    const lv = Math.max(1, Math.min(55, Math.floor(Number(level) || 1)));
    if (p >= 1 || lv >= 36) {
      return pickFrom(CLAN_TAGS_SWEAT, rng);
    }
    return pickFrom(CLAN_TAGS_CASUAL, rng);
  }

  function buildBotIdentity(opts) {
    const o = opts || {};
    const level = Math.max(1, Math.min(55, Math.floor(Number(o.level) || 1)));
    const prestige = Math.max(0, Math.floor(Number(o.prestige) || 0));
    const weaponId = String(o.weaponId || 'rifle');
    const seed = o.seed || `${o.uid || o.name || 'bot'}:${level}:${prestige}:${weaponId}`;
    const rng = resolveRng(o.rng || seed);
    const camoId = pickBotCamoForRank(level, prestige, weaponId, rng);
    const camo = getCamoMeta(camoId);
    const card = pickBotCallingCard(level, prestige, rng);
    const clanTag = pickBotClanTag(level, prestige, rng);
    const rankTier = computeRankTier(level, prestige);
    const sweatFactor = computeSweatFactor(level, prestige, o.skillRating);
    return {
      camoId: camo.id,
      camoName: camo.name,
      camoAccent: camo.accent,
      camoTier: camo.tier,
      camoIsMastery: Boolean(camo.isMastery),
      callingCardId: card.id,
      callingCardName: card.name,
      clanTag,
      rankTier,
      sweatFactor
    };
  }

  function buildCallingCardSvg(cardId, overrideAccent, width, height) {
    const card = CALLING_CARDS.find((c) => c.id === cardId) || CALLING_CARDS[0];
    const w = Math.max(120, Math.round(Number(width) || 320));
    const h = Math.max(40, Math.round(Number(height) || 74));
    const acc = overrideAccent || card.accent;
    const gradId = `cc_${card.id}_${w}`;
    let motif = '';
    if (card.id === 'dark_matter_apex' || card.id === 'interstellar_ops' || card.id === 'obsidian_nuke') {
      motif = `
        <polygon points="${w * 0.62},0 ${w},0 ${w},${h} ${w * 0.48},${h}" fill="${acc}" opacity="0.16"/>
        <circle cx="${w * 0.78}" cy="${h * 0.5}" r="${h * 0.56}" fill="none" stroke="${acc}" stroke-width="1.5" opacity="0.55"/>
        <circle cx="${w * 0.78}" cy="${h * 0.5}" r="${h * 0.30}" fill="${acc}" opacity="0.22"/>
        <line x1="0" y1="${h * 0.76}" x2="${w}" y2="${h * 0.22}" stroke="${acc}" stroke-width="1.2" opacity="0.35"/>
      `;
    } else if (card.id === 'gold_division' || card.id === 'molten_breach') {
      motif = `
        <polygon points="${w * 0.54},0 ${w * 0.74},0 ${w * 0.62},${h} ${w * 0.42},${h}" fill="${acc}" opacity="0.18"/>
        <polygon points="${w * 0.78},0 ${w * 0.90},0 ${w * 0.78},${h} ${w * 0.66},${h}" fill="${acc}" opacity="0.28"/>
        <path d="M0 ${h - 6} L${w} ${h - 6}" stroke="${acc}" stroke-width="2" opacity="0.5"/>
      `;
    } else {
      motif = `
        <path d="M${w * 0.55} 0 L${w} 0 L${w} ${h} L${w * 0.40} ${h} Z" fill="${acc}" opacity="0.14"/>
        <path d="M${w * 0.65} ${h * 0.18} L${w * 0.92} ${h * 0.18} L${w * 0.86} ${h * 0.82} L${w * 0.59} ${h * 0.82} Z" fill="none" stroke="${acc}" stroke-width="1.3" opacity="0.45"/>
        <line x1="${w * 0.68}" y1="${h * 0.5}" x2="${w * 0.88}" y2="${h * 0.5}" stroke="${acc}" stroke-width="1.5" opacity="0.6"/>
      `;
    }
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${card.bgA}"/>
          <stop offset="100%" stop-color="${card.bgB}"/>
        </linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${gradId})"/>
      ${motif}
      <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${acc}" stroke-opacity="0.35"/>
    </svg>`;
  }

  return {
    CAMO_META,
    CALLING_CARDS,
    computeRankTier,
    computeSweatFactor,
    pickBotCamoForRank,
    getCamoMeta,
    pickBotCallingCard,
    pickBotClanTag,
    buildBotIdentity,
    buildCallingCardSvg
  };
});
