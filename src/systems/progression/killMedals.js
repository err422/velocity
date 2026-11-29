// =====================================================================
// VELOCITY — Call of Duty-Style Kill Badges (Medals) Engine
// Evaluates rich combat kill telemetry into authentic CoD medals,
// renders crisp ribbon + laurel-wreath medallion SVGs, routes medal
// signals into Camo Challenges & Career XP, and persists medal counts.
// =====================================================================
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.KillMedalsSystem = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const STORAGE_KEY = 'velocity_career_medals_v1';
  const BACKUP_KEY = 'velocity_career_medals_backup_v1';
  const MULTI_KILL_WINDOW_MS = 4500;

  // Authentic military ribbon stripe palettes + metallic medallion palettes
  const MEDAL_CATALOG = Object.freeze([
    {
      id: 'first_blood',
      name: 'FIRST BLOOD',
      category: 'tactical',
      desc: 'Scored the first elimination of the match.',
      xp: 100,
      ribbon: ['#7f1d1d', '#dc2626', '#f8fafc', '#dc2626', '#7f1d1d'],
      metal: 'gold',
      icon: 'blades',
      camoRoutes: []
    },
    {
      id: 'headshot',
      name: 'HEADSHOT',
      category: 'precision',
      desc: 'Eliminated an enemy with a lethal precision shot to the head.',
      xp: 50,
      ribbon: ['#991b1b', '#f59e0b', '#fef3c7', '#f59e0b', '#991b1b'],
      metal: 'gold',
      icon: 'crosshair',
      camoRoutes: ['headshots']
    },
    {
      id: 'point_blank',
      name: 'POINT BLANK',
      category: 'precision',
      desc: 'Eliminated an enemy at extreme close range (<= 10m).',
      xp: 50,
      ribbon: ['#8f1d1d', '#1e3a8a', '#f8fafc', '#1e3a8a', '#8f1d1d'],
      metal: 'antique_gold',
      icon: 'point_blank',
      camoRoutes: ['rangeKills']
    },
    {
      id: 'longshot',
      name: 'LONGSHOT',
      category: 'precision',
      desc: 'Eliminated an enemy from long distance (>= 38m).',
      xp: 75,
      ribbon: ['#1e3a8a', '#38bdf8', '#f8fafc', '#38bdf8', '#1e3a8a'],
      metal: 'silver',
      icon: 'scope',
      camoRoutes: ['rangeKills']
    },
    {
      id: 'one_shot',
      name: 'ONE SHOT, ONE KILL',
      category: 'precision',
      desc: 'Eliminated a full-health target with a single lethal hit.',
      xp: 50,
      ribbon: ['#334155', '#d97706', '#fef3c7', '#d97706', '#334155'],
      metal: 'silver',
      icon: 'bullet',
      camoRoutes: ['signature']
    },
    {
      id: 'death_from_above',
      name: 'DEATH FROM ABOVE',
      category: 'movement',
      desc: 'Eliminated an enemy while airborne or surfing.',
      xp: 50,
      ribbon: ['#0c4a6e', '#38bdf8', '#e0f2fe', '#38bdf8', '#0c4a6e'],
      metal: 'cyan_steel',
      icon: 'wings',
      camoRoutes: ['airKills']
    },
    {
      id: 'low_blow',
      name: 'LOW BLOW',
      category: 'movement',
      desc: 'Eliminated an enemy while power-sliding.',
      xp: 50,
      ribbon: ['#78350f', '#f59e0b', '#fef3c7', '#f59e0b', '#78350f'],
      metal: 'bronze',
      icon: 'slide',
      camoRoutes: ['airKills']
    },
    {
      id: 'wallrunner',
      name: 'WALLRUNNER',
      category: 'movement',
      desc: 'Eliminated an enemy while running along a vertical wall.',
      xp: 60,
      ribbon: ['#134e4a', '#2dd4bf', '#f0fdfa', '#2dd4bf', '#134e4a'],
      metal: 'cyan_steel',
      icon: 'wallrun',
      camoRoutes: ['airKills']
    },
    {
      id: 'high_velocity',
      name: 'HIGH VELOCITY',
      category: 'movement',
      desc: 'Eliminated an enemy while moving at high speed (>= 13 m/s).',
      xp: 40,
      ribbon: ['#1e293b', '#06b6d4', '#ecfeff', '#06b6d4', '#1e293b'],
      metal: 'silver',
      icon: 'bolt',
      camoRoutes: ['airKills']
    },
    {
      id: 'katana_dash',
      name: 'SHADOW DASH',
      category: 'movement',
      desc: 'Cut down a target mid-Katana Dash.',
      xp: 75,
      ribbon: ['#4c1d95', '#c084fc', '#faf5ff', '#c084fc', '#4c1d95'],
      metal: 'amethyst',
      icon: 'katana',
      camoRoutes: ['signature', 'headshots']
    },
    {
      id: 'deflect_kill',
      name: 'DEFLECTOR',
      category: 'tactical',
      desc: 'Eliminated an enemy by deflecting incoming gunfire.',
      xp: 100,
      ribbon: ['#1e1b4b', '#38bdf8', '#fde047', '#38bdf8', '#1e1b4b'],
      metal: 'gold',
      icon: 'deflect',
      camoRoutes: ['signature', 'headshots']
    },
    {
      id: 'avenger',
      name: 'AVENGER',
      category: 'tactical',
      desc: 'Eliminated an enemy who recently killed a teammate.',
      xp: 50,
      ribbon: ['#8f1d1d', '#1e3a8a', '#f8fafc', '#1e3a8a', '#8f1d1d'],
      metal: 'antique_gold',
      icon: 'avenger',
      camoRoutes: []
    },
    {
      id: 'revenge',
      name: 'REVENGE',
      category: 'tactical',
      desc: 'Eliminated the enemy who killed you last.',
      xp: 50,
      ribbon: ['#7f1d1d', '#1f2937', '#ef4444', '#1f2937', '#7f1d1d'],
      metal: 'crimson',
      icon: 'skull',
      camoRoutes: []
    },
    {
      id: 'buzzkill',
      name: 'BUZZKILL',
      category: 'tactical',
      desc: 'Ended an enemy player\'s 3+ killstreak.',
      xp: 75,
      ribbon: ['#9a3412', '#1c1917', '#fb923c', '#1c1917', '#9a3412'],
      metal: 'bronze',
      icon: 'crown_break',
      camoRoutes: []
    },
    {
      id: 'comeback',
      name: 'COMEBACK',
      category: 'tactical',
      desc: 'Scored an elimination after 2+ deaths without a kill.',
      xp: 50,
      ribbon: ['#065f46', '#10b981', '#ecfdf5', '#10b981', '#065f46'],
      metal: 'gold',
      icon: 'phoenix',
      camoRoutes: []
    },
    {
      id: 'survivor',
      name: 'SURVIVOR',
      category: 'tactical',
      desc: 'Eliminated an enemy while critically injured (<= 30 HP).',
      xp: 50,
      ribbon: ['#374151', '#dc2626', '#f3f4f6', '#dc2626', '#374151'],
      metal: 'silver',
      icon: 'shield',
      camoRoutes: []
    },
    {
      id: 'double_kill',
      name: 'DOUBLE KILL',
      category: 'multikill',
      desc: 'Eliminated 2 enemies in rapid succession.',
      xp: 50,
      ribbon: ['#1e3a8a', '#f59e0b', '#fef3c7', '#f59e0b', '#1e3a8a'],
      metal: 'gold',
      icon: 'star2',
      camoRoutes: ['signature']
    },
    {
      id: 'triple_kill',
      name: 'TRIPLE KILL',
      category: 'multikill',
      desc: 'Eliminated 3 enemies in rapid succession.',
      xp: 100,
      ribbon: ['#7c2d12', '#f59e0b', '#fde047', '#f59e0b', '#7c2d12'],
      metal: 'gold',
      icon: 'star3',
      camoRoutes: ['signature']
    },
    {
      id: 'fury_kill',
      name: 'FURY KILL',
      category: 'multikill',
      desc: 'Eliminated 4 enemies in rapid succession.',
      xp: 150,
      ribbon: ['#7f1d1d', '#f97316', '#fde047', '#f97316', '#7f1d1d'],
      metal: 'crimson',
      icon: 'flame',
      camoRoutes: ['signature']
    },
    {
      id: 'frenzy_kill',
      name: 'FRENZY KILL',
      category: 'multikill',
      desc: 'Eliminated 5 or more enemies in rapid succession.',
      xp: 200,
      ribbon: ['#581c87', '#d946ef', '#fde047', '#d946ef', '#581c87'],
      metal: 'amethyst',
      icon: 'flame',
      camoRoutes: ['signature']
    },
    {
      id: 'triple_streak',
      name: 'TRIPLE STREAK',
      category: 'streak',
      desc: 'Eliminated 3 enemies without dying.',
      xp: 75,
      ribbon: ['#1e293b', '#eab308', '#fef9c3', '#eab308', '#1e293b'],
      metal: 'bronze',
      icon: 'chevron3',
      camoRoutes: ['streaks']
    },
    {
      id: 'bloodthirsty',
      name: 'BLOODTHIRSTY',
      category: 'streak',
      desc: 'Eliminated 5 enemies without dying.',
      xp: 150,
      ribbon: ['#7f1d1d', '#b91c1c', '#fde047', '#b91c1c', '#7f1d1d'],
      metal: 'crimson',
      icon: 'skull',
      camoRoutes: ['streaks']
    },
    {
      id: 'merciless',
      name: 'MERCILESS',
      category: 'streak',
      desc: 'Eliminated 10 enemies without dying.',
      xp: 250,
      ribbon: ['#450a0a', '#dc2626', '#facc15', '#dc2626', '#450a0a'],
      metal: 'gold',
      icon: 'blades',
      camoRoutes: ['streaks']
    },
    {
      id: 'ruthless',
      name: 'RUTHLESS',
      category: 'streak',
      desc: 'Eliminated 15 enemies without dying.',
      xp: 400,
      ribbon: ['#3b0764', '#9333ea', '#fde047', '#9333ea', '#3b0764'],
      metal: 'amethyst',
      icon: 'skull',
      camoRoutes: ['streaks']
    },
    {
      id: 'unstoppable',
      name: 'UNSTOPPABLE',
      category: 'streak',
      desc: 'Eliminated 20 or more enemies without dying.',
      xp: 500,
      ribbon: ['#171717', '#eab308', '#ffffff', '#eab308', '#171717'],
      metal: 'gold',
      icon: 'crown',
      camoRoutes: ['streaks']
    }
  ]);

  const MEDAL_BY_ID = Object.freeze(
    MEDAL_CATALOG.reduce((acc, m) => {
      acc[m.id] = m;
      return acc;
    }, {})
  );

  const METAL_PALETTES = Object.freeze({
    antique_gold: { outer: '#b8a468', rim: '#f0df9e', dark: '#3e3722', plate: '#4a4a46', accent: '#f3e5ab' },
    gold:         { outer: '#d4a334', rim: '#fde68a', dark: '#4c3408', plate: '#3f341b', accent: '#fde047' },
    silver:       { outer: '#94a3b8', rim: '#f1f5f9', dark: '#1e293b', plate: '#334155', accent: '#e2e8f0' },
    bronze:       { outer: '#b46936', rim: '#fdba74', dark: '#431e08', plate: '#3b2416', accent: '#fb923c' },
    crimson:      { outer: '#b91c1c', rim: '#fca5a5', dark: '#450a0a', plate: '#3b1215', accent: '#f87171' },
    cyan_steel:   { outer: '#38bdf8', rim: '#bae6fd', dark: '#082f49', plate: '#172c3c', accent: '#67e8f9' },
    amethyst:     { outer: '#a855f7', rim: '#e9d5ff', dark: '#2e1065', plate: '#2a1842', accent: '#d8b4fe' }
  });

  function getMedalDef(id) {
    return MEDAL_BY_ID[id] || null;
  }

  /**
   * Evaluate a rich combat kill event into authentic Call of Duty Kill Badges
   * plus unified camo routing signals and bonus XP.
   */
  function evaluateKillMedals(event) {
    const ev = event || {};
    const ids = [];
    const push = (id) => {
      if (MEDAL_BY_ID[id] && !ids.includes(id)) ids.push(id);
    };

    const dist = Number(ev.distance);
    const speed = Number(ev.speed) || 0;
    const streak = Math.max(0, Math.floor(Number(ev.streakCount) || 0));
    const multi = Math.max(1, Math.floor(Number(ev.multiKillCount) || 1));

    // 1. Precision & Range
    if (ev.isHeadshot || ev.headshot) push('headshot');
    if (Number.isFinite(dist) && dist > 0) {
      if (dist <= 10) push('point_blank');
      else if (dist >= 38) push('longshot');
    }
    if (ev.oneShot && !ev.isScorestreakKill) push('one_shot');

    // 2. VELOCITY Movement & Katana Specialty
    if (ev.isKatanaDash || ev.isDashKill) push('katana_dash');
    if (ev.isDeflectKill) push('deflect_kill');
    if (ev.isWallrunning) {
      push('wallrunner');
    } else if (ev.isSliding) {
      push('low_blow');
    } else if (ev.isAirborne || ev.isAirOrSurf) {
      push('death_from_above');
    } else if (speed >= 13 || ev.isHighSpeed) {
      push('high_velocity');
    }

    // 3. Tactical CoD Badges
    if (ev.isFirstBlood) push('first_blood');
    if (ev.isAvenger) push('avenger');
    if (ev.isRevenge) push('revenge');
    if (ev.isBuzzkill) push('buzzkill');
    if (ev.isComeback) push('comeback');
    if (ev.isSurvivor) push('survivor');

    // 4. Multi-Kills
    if (multi >= 5) push('frenzy_kill');
    else if (multi === 4) push('fury_kill');
    else if (multi === 3) push('triple_kill');
    else if (multi === 2) push('double_kill');

    // 5. Unbroken Killstreaks
    if (streak >= 20 && streak % 5 === 0) push('unstoppable');
    else if (streak === 15) push('ruthless');
    else if (streak === 10) push('merciless');
    else if (streak === 5) push('bloodthirsty');
    else if (streak === 3) push('triple_streak');

    const medals = ids.map((id) => MEDAL_BY_ID[id]);
    const camoSignals = {
      headshots: false,
      airKills: false,
      rangeKills: false,
      streaks: false,
      signature: false
    };
    let totalBonusXp = 0;

    for (const m of medals) {
      totalBonusXp += m.xp;
      for (const route of m.camoRoutes) {
        if (Object.prototype.hasOwnProperty.call(camoSignals, route)) {
          camoSignals[route] = true;
        }
      }
    }

    return {
      medals,
      medalIds: ids,
      totalBonusXp,
      camoSignals
    };
  }

  // ---------- Crisp CoD Ribbon + Laurel-Wreath Medallion SVG ----------
  function iconPathSvg(icon, strokeColor) {
    switch (icon) {
      case 'point_blank':
        return `
          <circle cx="32" cy="43" r="6.5" fill="none" stroke="${strokeColor}" stroke-width="2"/>
          <circle cx="32" cy="43" r="2.2" fill="${strokeColor}"/>
          <path d="M21 43h4M39 43h4M32 32v4M32 50v4" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round"/>
          <path d="M24 35l3 3M40 35l-3 3M24 51l3-3M40 51l-3-3" stroke="${strokeColor}" stroke-width="1.4" stroke-linecap="round"/>`;
      case 'avenger':
        return `
          <path d="M20 39c5 1 9 4 12 8 3-4 7-7 12-8-2 5-5 8-9 10l-3 5-3-5c-4-2-7-5-9-10z" fill="${strokeColor}" opacity="0.92"/>
          <path d="M32 33v13" stroke="#1b1b18" stroke-width="1.6"/>`;
      case 'crosshair':
        return `
          <circle cx="32" cy="43" r="8" fill="none" stroke="${strokeColor}" stroke-width="2"/>
          <path d="M32 31v6M32 49v6M20 43h6M38 43h6" stroke="${strokeColor}" stroke-width="2.1" stroke-linecap="round"/>
          <circle cx="32" cy="43" r="2.2" fill="#ef4444"/>`;
      case 'scope':
        return `
          <circle cx="32" cy="43" r="9" fill="none" stroke="${strokeColor}" stroke-width="1.8"/>
          <circle cx="32" cy="43" r="4" fill="none" stroke="${strokeColor}" stroke-width="1.3"/>
          <path d="M21 43h22M32 32v22" stroke="${strokeColor}" stroke-width="1.4"/>`;
      case 'bullet':
        return `
          <path d="M32 33c2.8 0 4.5 3.6 4.5 7.5V52h-9V40.5C27.5 36.6 29.2 33 32 33z" fill="${strokeColor}"/>
          <path d="M27.5 47h9" stroke="#1b1b18" stroke-width="1.6"/>`;
      case 'wings':
        return `
          <path d="M19 41l10 3 3-8 3 8 10-3-7 8-6-2-6 2-7-8z" fill="${strokeColor}"/>
          <path d="M32 45v7" stroke="${strokeColor}" stroke-width="2.2" stroke-linecap="round"/>`;
      case 'slide':
        return `
          <path d="M21 48l16-9 5 2-11 9H21z" fill="${strokeColor}"/>
          <path d="M20 42h9M18 45h7" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round"/>`;
      case 'wallrun':
        return `
          <path d="M22 34v18M27 46l13-9M34 36l6 1-2 6" fill="none" stroke="${strokeColor}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'bolt':
        return `<polygon points="34,32 23,44 31,44 29,54 41,41 33,41" fill="${strokeColor}"/>`;
      case 'katana':
        return `
          <path d="M22 51l18-17 3 2-18 17-3-2z" fill="${strokeColor}"/>
          <path d="M24 46l4 4" stroke="${strokeColor}" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'deflect':
        return `
          <path d="M24 35h16v8c0 5-8 9-8 9s-8-4-8-9v-8z" fill="none" stroke="${strokeColor}" stroke-width="2"/>
          <path d="M28 45l8-7m0 0h-5m5 0v5" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round"/>`;
      case 'skull':
        return `
          <path d="M25 42a7 7 0 1 1 14 0c0 2.8-1.4 4.8-3 5.7V51h-8v-3.3c-1.6-.9-3-2.9-3-5.7z" fill="${strokeColor}"/>
          <circle cx="29.4" cy="42" r="1.7" fill="#1b1b18"/>
          <circle cx="34.6" cy="42" r="1.7" fill="#1b1b18"/>
          <path d="M30 49v2M32 49v2M34 49v2" stroke="#1b1b18" stroke-width="1.1"/>`;
      case 'blades':
        return `
          <path d="M23 35l18 16M41 35L23 51" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="32" cy="43" r="3" fill="${strokeColor}"/>`;
      case 'crown_break':
        return `
          <path d="M22 49l2-11 6 5 2-7 2 7 6-5 2 11H22z" fill="${strokeColor}"/>
          <path d="M24 36l16 14" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/>`;
      case 'crown':
        return `<path d="M21 50l2-12 6 5 3-8 3 8 6-5 2 12H21z" fill="${strokeColor}"/>`;
      case 'phoenix':
        return `<path d="M21 47c2-7 6-10 11-13 5 3 9 6 11 13-4-2-7-2-11 2-4-4-7-4-11-2z" fill="${strokeColor}"/>`;
      case 'shield':
        return `
          <path d="M24 35h16v8c0 5.2-8 9.2-8 9.2S24 48.2 24 43v-8z" fill="${strokeColor}" opacity="0.9"/>
          <path d="M32 37v12M27 42h10" stroke="#1b1b18" stroke-width="2"/>`;
      case 'star2':
        return `
          <polygon points="27,37 28.6,41 33,41.3 29.6,44 30.6,48.3 27,46 23.4,48.3 24.4,44 21,41.3 25.4,41" fill="${strokeColor}"/>
          <polygon points="37,37 38.6,41 43,41.3 39.6,44 40.6,48.3 37,46 33.4,48.3 34.4,44 31,41.3 35.4,41" fill="${strokeColor}"/>`;
      case 'star3':
        return `
          <polygon points="32,33 33.6,37 38,37.3 34.6,40 35.6,44 32,41.8 28.4,44 29.4,40 26,37.3 30.4,37" fill="${strokeColor}"/>
          <polygon points="25,43 26.2,46 29.4,46.2 27,48.2 27.7,51.2 25,49.5 22.3,51.2 23,48.2 20.6,46.2 23.8,46" fill="${strokeColor}"/>
          <polygon points="39,43 40.2,46 43.4,46.2 41,48.2 41.7,51.2 39,49.5 36.3,51.2 37,48.2 34.6,46.2 37.8,46" fill="${strokeColor}"/>`;
      case 'flame':
        return `<path d="M32 32c4 4 7 7.5 7 12.2a7 7 0 1 1-14 0c0-3.2 1.6-6 3.5-8.2-.2 2.2.8 3.6 2 4.2-.6-3 .2-5.6 1.5-8.2z" fill="${strokeColor}"/>`;
      case 'chevron3':
      default:
        return `
          <polyline points="23,41 32,34 41,41" fill="none" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <polyline points="23,46.5 32,39.5 41,46.5" fill="none" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          <polyline points="23,52 32,45 41,52" fill="none" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }

  function buildMedalSvg(medalId, sizePx) {
    const def = MEDAL_BY_ID[medalId] || MEDAL_CATALOG[0];
    const pal = METAL_PALETTES[def.metal] || METAL_PALETTES.antique_gold;
    const sz = Math.max(28, Math.round(Number(sizePx) || 72));
    const h = Math.round(sz * 1.12);
    const stripes = def.ribbon || ['#8f1d1d', '#1e3a8a', '#f8fafc', '#1e3a8a', '#8f1d1d'];
    const stripeW = 28 / stripes.length;
    let ribbonRects = '';
    for (let i = 0; i < stripes.length; i++) {
      ribbonRects += `<rect x="${(18 + i * stripeW).toFixed(2)}" y="3" width="${(stripeW + 0.3).toFixed(2)}" height="18" fill="${stripes[i]}"/>`;
    }
    const uid = `m_${def.id}_${sz}`;
    return `
      <svg viewBox="0 0 64 72" width="${sz}" height="${h}" aria-hidden="true" style="display:block;overflow:visible;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.68))">
        <defs>
          <linearGradient id="${uid}_rib" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#000000" stop-opacity="0.34"/>
            <stop offset="22%" stop-color="#ffffff" stop-opacity="0.14"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="0.22"/>
            <stop offset="78%" stop-color="#ffffff" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.38"/>
          </linearGradient>
          <linearGradient id="${uid}_rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${pal.rim}"/>
            <stop offset="48%" stop-color="${pal.outer}"/>
            <stop offset="100%" stop-color="${pal.dark}"/>
          </linearGradient>
          <radialGradient id="${uid}_plate" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stop-color="#6b6e68"/>
            <stop offset="55%" stop-color="${pal.plate}"/>
            <stop offset="100%" stop-color="#191c20"/>
          </radialGradient>
        </defs>
        <!-- Military Ribbon -->
        <g>
          ${ribbonRects}
          <rect x="18" y="3" width="28" height="18" fill="url(#${uid}_rib)"/>
          <polygon points="18,21 32,26 46,21" fill="${stripes[0]}" opacity="0.88"/>
          <rect x="17" y="2" width="30" height="2.4" rx="1" fill="${pal.outer}" stroke="${pal.dark}" stroke-width="0.6"/>
        </g>
        <!-- Suspension Clasp Ring -->
        <circle cx="32" cy="24.5" r="3.4" fill="none" stroke="${pal.rim}" stroke-width="2"/>
        <!-- Ornate Laurel Wreath Ring -->
        <g fill="none" stroke="url(#${uid}_rim)" stroke-linecap="round">
          <path d="M16 32c-5 6-5 17 1 24 4 5 9 7 15 8" stroke-width="4.2"/>
          <path d="M48 32c5 6 5 17-1 24-4 5-9 7-15 8" stroke-width="4.2"/>
        </g>
        <!-- Wreath Leaf Accents -->
        <g fill="${pal.rim}" opacity="0.82">
          <ellipse cx="13" cy="39" rx="3.2" ry="1.5" transform="rotate(-35 13 39)"/>
          <ellipse cx="12.5" cy="46" rx="3.2" ry="1.5" transform="rotate(-10 12.5 46)"/>
          <ellipse cx="15.5" cy="53" rx="3.2" ry="1.5" transform="rotate(24 15.5 53)"/>
          <ellipse cx="22" cy="59" rx="3.2" ry="1.5" transform="rotate(42 22 59)"/>
          <ellipse cx="51" cy="39" rx="3.2" ry="1.5" transform="rotate(35 51 39)"/>
          <ellipse cx="51.5" cy="46" rx="3.2" ry="1.5" transform="rotate(10 51.5 46)"/>
          <ellipse cx="48.5" cy="53" rx="3.2" ry="1.5" transform="rotate(-24 48.5 53)"/>
          <ellipse cx="42" cy="59" rx="3.2" ry="1.5" transform="rotate(-42 42 59)"/>
        </g>
        <!-- Pentagon Beveled Medallion Plate -->
        <polygon points="32,26 48,37 42,57 22,57 16,37" fill="url(#${uid}_plate)" stroke="url(#${uid}_rim)" stroke-width="2.4" stroke-linejoin="round"/>
        <polygon points="32,29.5 44.5,38.4 39.8,54.2 24.2,54.2 19.5,38.4" fill="none" stroke="${pal.rim}" stroke-opacity="0.38" stroke-width="1"/>
        <!-- Emblem Icon -->
        ${iconPathSvg(def.icon, pal.accent)}
      </svg>`;
  }

  // ---------- Persistent Career Medal Ledger ----------
  function createDefaultLedger() {
    return {
      counts: {},
      totalEarned: 0,
      lastUpdatedAt: 0
    };
  }

  function sanitizeLedger(raw) {
    const base = createDefaultLedger();
    if (!raw || typeof raw !== 'object') return base;
    const rawCounts = (raw.counts && typeof raw.counts === 'object') ? raw.counts : {};
    let total = 0;
    for (const m of MEDAL_CATALOG) {
      const n = Math.max(0, Math.min(999999, Math.floor(Number(rawCounts[m.id]) || 0)));
      if (n > 0) {
        base.counts[m.id] = n;
        total += n;
      }
    }
    base.totalEarned = total;
    base.lastUpdatedAt = Math.max(0, Math.floor(Number(raw.lastUpdatedAt) || 0));
    return base;
  }

  function loadLocal(storageOverride) {
    const st = storageOverride || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
    if (!st) return createDefaultLedger();
    for (const key of [STORAGE_KEY, BACKUP_KEY]) {
      try {
        const raw = st.getItem(key);
        if (raw) {
          const clean = sanitizeLedger(JSON.parse(raw));
          if (key === BACKUP_KEY) {
            try { st.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch (_) {}
          }
          return clean;
        }
      } catch (_) {}
    }
    return createDefaultLedger();
  }

  function saveLocal(ledger, storageOverride) {
    const clean = sanitizeLedger(ledger);
    const st = storageOverride || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
    if (!st) return clean;
    const json = JSON.stringify(clean);
    try { st.setItem(STORAGE_KEY, json); } catch (_) {}
    try { st.setItem(BACKUP_KEY, json); } catch (_) {}
    return clean;
  }

  function recordMedals(currentLedger, medalsOrIds) {
    const next = sanitizeLedger(currentLedger);
    if (!Array.isArray(medalsOrIds) || medalsOrIds.length === 0) return next;
    let added = 0;
    for (const item of medalsOrIds) {
      const id = typeof item === 'string' ? item : (item && item.id);
      if (!id || !MEDAL_BY_ID[id]) continue;
      next.counts[id] = (next.counts[id] || 0) + 1;
      added += 1;
    }
    if (added > 0) {
      next.totalEarned += added;
      next.lastUpdatedAt = Date.now();
    }
    return next;
  }

  function getTopMedals(ledger, limit) {
    const clean = sanitizeLedger(ledger);
    const max = Math.max(1, Math.floor(Number(limit) || 12));
    return MEDAL_CATALOG
      .map((def) => ({ def, count: clean.counts[def.id] || 0 }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count || b.def.xp - a.def.xp)
      .slice(0, max);
  }

  const MEDAL_IDS = Object.freeze(MEDAL_CATALOG.map((m) => m.id));

  function toCloudMedalsMap(ledgerOrMap) {
    const out = {};
    if (!ledgerOrMap || typeof ledgerOrMap !== 'object') return out;
    const src = (ledgerOrMap.counts && typeof ledgerOrMap.counts === 'object') ? ledgerOrMap.counts : ledgerOrMap;
    for (const m of MEDAL_CATALOG) {
      const n = Math.max(0, Math.min(999999, Math.floor(Number(src[m.id]) || 0)));
      if (n > 0) out[m.id] = n;
    }
    return out;
  }

  function fromCloudMedalsMap(rawMap) {
    if (!rawMap || typeof rawMap !== 'object') return createDefaultLedger();
    if (rawMap.counts && typeof rawMap.counts === 'object') {
      return sanitizeLedger(rawMap);
    }
    return sanitizeLedger({ counts: rawMap, lastUpdatedAt: Date.now() });
  }

  function mergeLedgers(localLedger, cloudLedgerOrMap) {
    const local = sanitizeLedger(localLedger);
    const cloud = fromCloudMedalsMap(cloudLedgerOrMap);
    const counts = {};
    let total = 0;
    for (const m of MEDAL_CATALOG) {
      const n = Math.max(local.counts[m.id] || 0, cloud.counts[m.id] || 0);
      if (n > 0) {
        counts[m.id] = n;
        total += n;
      }
    }
    return {
      counts,
      totalEarned: total,
      lastUpdatedAt: Math.max(local.lastUpdatedAt || 0, cloud.lastUpdatedAt || 0)
    };
  }

  return {
    MULTI_KILL_WINDOW_MS,
    MEDAL_CATALOG,
    MEDAL_IDS,
    MEDAL_BY_ID,
    getMedalDef,
    evaluateKillMedals,
    buildMedalSvg,
    createDefaultLedger,
    sanitizeLedger,
    toCloudMedalsMap,
    fromCloudMedalsMap,
    mergeLedgers,
    loadLocal,
    saveLocal,
    recordMedals,
    getTopMedals
  };
});
