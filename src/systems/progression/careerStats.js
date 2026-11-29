// =====================================================================
// VELOCITY — CoD-Style Career Levels (Lv 1-55 + Prestige I-X),
// Persistent Combat Record Stats & SBMM Skill Rating / Bot Scaler (UMD)
// =====================================================================
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.CareerStatsSystem = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const STORAGE_KEY = 'velocity_career_stats_v1';
  const BACKUP_KEY = 'velocity_career_stats_backup_v1';
  const MAX_LEVEL = 55;
  const MAX_PRESTIGE = 10;
  const DEFAULT_SR = 950;
  const MIN_SR = 400;
  const MAX_SR = 2400;
  const PRESTIGE_COIN_BONUS = 2500;

  const XP_REWARDS = Object.freeze({
    KILL: 100,
    HEADSHOT: 50,
    ASSIST: 50,
    STREAK_BONUS: 75,
    MATCH_COMPLETE: 350,
    MATCH_WIN: 500
  });

  // CoD-inspired military rank ladder from Lv 1 (Private) to Lv 55 (Commander)
  const RANK_TIERS = Object.freeze([
    { minLv: 1,  title: 'Private',            short: 'PVT',  accent: '#94a3b8', shape: 'chevron1' },
    { minLv: 4,  title: 'Private First Class', short: 'PFC',  accent: '#94a3b8', shape: 'chevron2' },
    { minLv: 8,  title: 'Corporal',           short: 'CPL',  accent: '#cbd5e1', shape: 'chevron3' },
    { minLv: 13, title: 'Sergeant',           short: 'SGT',  accent: '#38bdf8', shape: 'sergeant' },
    { minLv: 19, title: 'Staff Sergeant',     short: 'SSG',  accent: '#38bdf8', shape: 'staff_sgt' },
    { minLv: 25, title: 'Master Sergeant',    short: 'MSG',  accent: '#22d3ee', shape: 'master_sgt' },
    { minLv: 31, title: 'Lieutenant',         short: 'LT',   accent: '#34d399', shape: 'bar' },
    { minLv: 37, title: 'Captain',            short: 'CPT',  accent: '#34d399', shape: 'bars2' },
    { minLv: 43, title: 'Major',              short: 'MAJ',  accent: '#facc15', shape: 'leaf' },
    { minLv: 48, title: 'Colonel',            short: 'COL',  accent: '#fb923c', shape: 'eagle' },
    { minLv: 52, title: 'Brigadier General',  short: 'GEN',  accent: '#f59e0b', shape: 'star1' },
    { minLv: 55, title: 'Commander',          short: 'CMD',  accent: '#fde047', shape: 'star5' }
  ]);

  const PRESTIGE_META = Object.freeze([
    null,
    { roman: 'I',    name: 'Prestige I — Vanguard',   accent: '#38bdf8', bg: '#0c2740' },
    { roman: 'II',   name: 'Prestige II — Striker',   accent: '#22d3ee', bg: '#082c38' },
    { roman: 'III',  name: 'Prestige III — Phantom',  accent: '#34d399', bg: '#0b2f24' },
    { roman: 'IV',   name: 'Prestige IV — Sentinel',  accent: '#a3e635', bg: '#1c2d0b' },
    { roman: 'V',    name: 'Prestige V — Apex',       accent: '#facc15', bg: '#332607' },
    { roman: 'VI',   name: 'Prestige VI — Warlord',   accent: '#fb923c', bg: '#381c09' },
    { roman: 'VII',  name: 'Prestige VII — Crimson',  accent: '#f87171', bg: '#381014' },
    { roman: 'VIII', name: 'Prestige VIII — Eclipse', accent: '#c084fc', bg: '#26123b' },
    { roman: 'IX',   name: 'Prestige IX — Sovereign', accent: '#f472b6', bg: '#381028' },
    { roman: 'X',    name: 'Prestige Master',         accent: '#fde047', bg: '#2e1d04' }
  ]);

  const SKILL_BRACKETS = Object.freeze([
    { minSr: 0,    id: 'recruit',   label: 'Recruit',    color: '#94a3b8' },
    { minSr: 850,  id: 'contender', label: 'Contender',  color: '#38bdf8' },
    { minSr: 1150, id: 'veteran',   label: 'Veteran',    color: '#34d399' },
    { minSr: 1450, id: 'elite',     label: 'Elite',      color: '#facc15' },
    { minSr: 1750, id: 'master',    label: 'Master',     color: '#fb923c' },
    { minSr: 2050, id: 'apex',      label: 'Apex',       color: '#f43f5e' }
  ]);

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // Cumulative XP required to reach a given level (1..55).
  // Level 1 = 0 XP; smooth CoD ramp reaching ~120,000 XP at Level 55.
  function xpForLevel(level) {
    const lv = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL);
    if (lv <= 1) return 0;
    let total = 0;
    for (let i = 1; i < lv; i++) {
      total += xpNeededForStep(i);
    }
    return total;
  }

  function xpNeededForStep(level) {
    const lv = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL - 1);
    // Lv 1->2: 400 XP (~3-4 kills / 1 match); Lv 54->55: ~4,350 XP
    return Math.round(320 + lv * 55 + lv * lv * 0.42);
  }

  function levelFromXp(xp) {
    const cleanXp = Math.max(0, Math.floor(Number(xp) || 0));
    let lv = 1;
    let spent = 0;
    while (lv < MAX_LEVEL) {
      const need = xpNeededForStep(lv);
      if (cleanXp < spent + need) {
        return {
          level: lv,
          xpIntoLevel: cleanXp - spent,
          xpForNextLevel: need,
          progress: clamp((cleanXp - spent) / need, 0, 1),
          isMaxLevel: false
        };
      }
      spent += need;
      lv += 1;
    }
    return {
      level: MAX_LEVEL,
      xpIntoLevel: 0,
      xpForNextLevel: 0,
      progress: 1,
      isMaxLevel: true
    };
  }

  function getRankMeta(level, prestige) {
    const lv = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL);
    const pr = clamp(Math.floor(Number(prestige) || 0), 0, MAX_PRESTIGE);
    let tier = RANK_TIERS[0];
    for (const t of RANK_TIERS) {
      if (lv >= t.minLv) tier = t;
    }
    const pMeta = pr > 0 ? PRESTIGE_META[pr] : null;
    return {
      level: lv,
      prestige: pr,
      title: pMeta ? `${pMeta.name}` : tier.title,
      shortTitle: pMeta ? `P${pMeta.roman}` : tier.short,
      accent: pMeta ? pMeta.accent : tier.accent,
      shape: pMeta ? 'prestige' : tier.shape,
      roman: pMeta ? pMeta.roman : ''
    };
  }

  function getSkillBracket(sr) {
    const val = clamp(Math.round(Number(sr) || DEFAULT_SR), MIN_SR, MAX_SR);
    let out = SKILL_BRACKETS[0];
    for (const b of SKILL_BRACKETS) {
      if (val >= b.minSr) out = b;
    }
    return out;
  }

  const VALID_MEDAL_IDS = Object.freeze([
    'first_blood', 'headshot', 'point_blank', 'longshot', 'one_shot',
    'death_from_above', 'low_blow', 'wallrunner', 'high_velocity', 'katana_dash',
    'deflect_kill', 'avenger', 'revenge', 'buzzkill', 'comeback', 'survivor',
    'double_kill', 'triple_kill', 'fury_kill', 'frenzy_kill',
    'triple_streak', 'bloodthirsty', 'merciless', 'ruthless', 'unstoppable'
  ]);

  function sanitizeMedalsMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    const src = (raw.counts && typeof raw.counts === 'object') ? raw.counts : raw;
    for (const id of VALID_MEDAL_IDS) {
      const n = clamp(Math.floor(Number(src[id]) || 0), 0, 999999);
      if (n > 0) out[id] = n;
    }
    return out;
  }

  function createDefaultStats() {
    return {
      xp: 0,
      level: 1,
      prestige: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      bestStreak: 0,
      tdmWins: 0,
      tdmKills: 0,
      ffaWins: 0,
      ffaKills: 0,
      skillRating: DEFAULT_SR,
      recentForm: [],
      medals: {}
    };
  }

  function sanitizeStats(raw) {
    const base = createDefaultStats();
    const s = (raw && typeof raw === 'object') ? raw : {};
    const xp = clamp(Math.floor(Number(s.xp) || 0), 0, 5000000);
    const lvInfo = levelFromXp(xp);
    const prestige = clamp(Math.floor(Number(s.prestige) || 0), 0, MAX_PRESTIGE);
    const kills = clamp(Math.floor(Number(s.kills) || 0), 0, 9999999);
    const deaths = clamp(Math.floor(Number(s.deaths) || 0), 0, 9999999);
    const assists = clamp(Math.floor(Number(s.assists) || 0), 0, 9999999);
    const headshots = clamp(Math.floor(Number(s.headshots) || 0), 0, kills);
    const wins = clamp(Math.floor(Number(s.wins) || 0), 0, 999999);
    const losses = clamp(Math.floor(Number(s.losses) || 0), 0, 999999);
    const matchesPlayed = clamp(Math.max(wins + losses, Math.floor(Number(s.matchesPlayed) || 0)), 0, 999999);
    const bestStreak = clamp(Math.floor(Number(s.bestStreak) || 0), 0, 999);
    const tdmWins = clamp(Math.floor(Number(s.tdmWins) || 0), 0, wins);
    const tdmKills = clamp(Math.floor(Number(s.tdmKills) || 0), 0, kills);
    const ffaWins = clamp(Math.floor(Number(s.ffaWins) || 0), 0, wins);
    const ffaKills = clamp(Math.floor(Number(s.ffaKills) || 0), 0, kills);
    const rawForm = Array.isArray(s.recentForm) ? s.recentForm : [];
    const recentForm = rawForm
      .slice(-10)
      .map((v) => clamp(Math.round(Number(v) || DEFAULT_SR), MIN_SR, MAX_SR));
    const medals = sanitizeMedalsMap(s.medals);

    const out = Object.assign(base, {
      xp,
      level: lvInfo.level,
      prestige,
      kills,
      deaths,
      assists,
      headshots,
      wins,
      losses,
      matchesPlayed,
      bestStreak,
      tdmWins,
      tdmKills,
      ffaWins,
      ffaKills,
      recentForm,
      medals
    });
    out.skillRating = Number.isFinite(Number(s.skillRating))
      ? clamp(Math.round(Number(s.skillRating)), MIN_SR, MAX_SR)
      : computeSkillRating(out);
    return out;
  }

  // Compute live SBMM Skill Rating (400..2400) from Career Stats + Recent 10-match form
  function computeSkillRating(stats) {
    const s = stats || createDefaultStats();
    const kills = Math.max(0, Number(s.kills) || 0);
    const deaths = Math.max(0, Number(s.deaths) || 0);
    const matches = Math.max(0, Number(s.matchesPlayed) || 0);
    const wins = Math.max(0, Number(s.wins) || 0);
    const headshots = Math.max(0, Number(s.headshots) || 0);
    const bestStreak = Math.max(0, Number(s.bestStreak) || 0);

    // Smoothly blend from starter baseline (950 SR) into real performance over first 6 matches / 30 kills
    const sampleWeight = clamp(Math.max(matches / 6, kills / 35), 0, 1);

    const kd = kills / Math.max(1, deaths);
    const winRate = matches > 0 ? (wins / matches) : 0.5;
    const hsRate = kills > 0 ? (headshots / kills) : 0.18;
    const kpm = matches > 0 ? (kills / matches) : 8;

    // Performance SR formula:
    // 1.0 KD, 50% WR, 20% HS, 10 K/match -> ~1120 SR
    // 2.0 KD, 65% WR, 32% HS, 16 K/match -> ~1660 SR
    // 3.5+ KD, 80% WR, 45% HS, 22+ K/match -> ~2200+ SR
    const kdScore = clamp((Math.min(kd, 4.5) - 1.0) * 340, -420, 900);
    const wrScore = clamp((winRate - 0.5) * 380, -180, 220);
    const hsScore = clamp((hsRate - 0.18) * 520, -80, 210);
    const volumeScore = clamp((kpm - 8) * 18, -110, 240);
    const streakScore = clamp((bestStreak - 4) * 12, 0, 160);
    const careerSr = clamp(1060 + kdScore + wrScore + hsScore + volumeScore + streakScore, MIN_SR, MAX_SR);

    const blendedCareer = DEFAULT_SR * (1 - sampleWeight) + careerSr * sampleWeight;
    const formArr = Array.isArray(s.recentForm) && s.recentForm.length > 0 ? s.recentForm : null;
    if (formArr) {
      const formAvg = formArr.reduce((acc, v) => acc + v, 0) / formArr.length;
      return clamp(Math.round(blendedCareer * 0.62 + formAvg * 0.38), MIN_SR, MAX_SR);
    }
    return clamp(Math.round(blendedCareer), MIN_SR, MAX_SR);
  }

  // Record a completed match (TDM or FFA) and return XP delta + rank-up summary
  function recordMatchResult(currentStats, matchSummary) {
    const prev = sanitizeStats(currentStats);
    const m = matchSummary || {};
    const mode = m.mode === 'ffa_4p' ? 'ffa_4p' : 'tdm_5v5';
    const kills = Math.max(0, Math.floor(Number(m.kills) || 0));
    const deaths = Math.max(0, Math.floor(Number(m.deaths) || 0));
    const assists = Math.max(0, Math.floor(Number(m.assists) || 0));
    const headshots = clamp(Math.floor(Number(m.headshots) || 0), 0, kills);
    const bestMatchStreak = Math.max(0, Math.floor(Number(m.bestStreak) || 0));
    const won = Boolean(m.won);
    const streakMilestones = Math.floor(bestMatchStreak / 4);

    const alreadyCredited = Boolean(m.alreadyCreditedLive);
    const completionXp = XP_REWARDS.MATCH_COMPLETE + (won ? XP_REWARDS.MATCH_WIN : 0);
    const totalMatchXp =
      kills * XP_REWARDS.KILL +
      headshots * XP_REWARDS.HEADSHOT +
      assists * XP_REWARDS.ASSIST +
      streakMilestones * XP_REWARDS.STREAK_BONUS +
      completionXp;
    const xpDelta = alreadyCredited ? completionXp : totalMatchXp;

    // Match performance SR for rolling recentForm window
    const matchKd = kills / Math.max(1, deaths);
    const matchHs = kills > 0 ? headshots / kills : 0.15;
    const matchPerfSr = clamp(
      Math.round(920 + (Math.min(matchKd, 4.0) - 1.0) * 360 + (won ? 120 : -65) + matchHs * 260 + Math.min(kills, 25) * 8),
      MIN_SR,
      MAX_SR
    );

    const next = Object.assign({}, prev, {
      xp: prev.xp + xpDelta,
      kills: prev.kills + (alreadyCredited ? 0 : kills),
      deaths: prev.deaths + (alreadyCredited ? 0 : deaths),
      assists: prev.assists + assists,
      headshots: prev.headshots + (alreadyCredited ? 0 : headshots),
      wins: prev.wins + (won ? 1 : 0),
      losses: prev.losses + (won ? 0 : 1),
      matchesPlayed: prev.matchesPlayed + 1,
      bestStreak: Math.max(prev.bestStreak, bestMatchStreak),
      tdmWins: prev.tdmWins + (mode === 'tdm_5v5' && won ? 1 : 0),
      tdmKills: prev.tdmKills + (alreadyCredited ? 0 : (mode === 'tdm_5v5' ? kills : 0)),
      ffaWins: prev.ffaWins + (mode === 'ffa_4p' && won ? 1 : 0),
      ffaKills: prev.ffaKills + (alreadyCredited ? 0 : (mode === 'ffa_4p' ? kills : 0)),
      recentForm: prev.recentForm.concat([matchPerfSr]).slice(-10)
    });

    const lvInfo = levelFromXp(next.xp);
    next.level = lvInfo.level;
    next.skillRating = computeSkillRating(next);

    return {
      stats: next,
      xpEarned: totalMatchXp,
      completionXp,
      prevLevel: prev.level,
      newLevel: next.level,
      leveledUp: next.level > prev.level,
      canPrestigeNow: canPrestige(next),
      prevSr: prev.skillRating,
      newSr: next.skillRating
    };
  }

  // Live kill/assist XP award during a match (instant XP + stats feedback without inflating match count)
  function recordLiveKillDelta(currentStats, opts) {
    const prev = sanitizeStats(currentStats);
    const o = opts || {};
    const hs = Boolean(o.headshot || o.isHeadshot);
    const mode = o.mode === 'ffa_4p' ? 'ffa_4p' : 'tdm_5v5';
    const streak = Math.max(0, Math.floor(Number(o.streak || o.streakCount || (o.isStreak3 ? 3 : 0)) || 0));
    const medalBonus = clamp(Math.floor(Number(o.bonusXp) || 0), 0, 600);
    const baseXpGain = XP_REWARDS.KILL + (hs ? XP_REWARDS.HEADSHOT : 0) + (streak >= 3 && streak % 3 === 0 ? XP_REWARDS.STREAK_BONUS : 0);
    // Avoid double-counting headshot/streak XP if already included in medalBonus:
    // Kill base XP (100) + higher of standard bonus or medal bonus XP
    const xpGain = medalBonus > 0 ? (XP_REWARDS.KILL + medalBonus) : baseXpGain;
    const next = Object.assign({}, prev, {
      xp: prev.xp + xpGain,
      kills: prev.kills + 1,
      headshots: prev.headshots + (hs ? 1 : 0),
      bestStreak: Math.max(prev.bestStreak, streak),
      tdmKills: prev.tdmKills + (mode === 'tdm_5v5' ? 1 : 0),
      ffaKills: prev.ffaKills + (mode === 'ffa_4p' ? 1 : 0)
    });
    const lvInfo = levelFromXp(next.xp);
    next.level = lvInfo.level;
    next.skillRating = computeSkillRating(next);
    return {
      stats: next,
      xpGain,
      leveledUp: next.level > prev.level,
      newLevel: next.level
    };
  }

  function recordLiveDeathDelta(currentStats) {
    const prev = sanitizeStats(currentStats);
    const next = Object.assign({}, prev, {
      deaths: prev.deaths + 1
    });
    next.skillRating = computeSkillRating(next);
    return next;
  }

  function canPrestige(stats) {
    const s = sanitizeStats(stats);
    return s.level >= MAX_LEVEL && s.prestige < MAX_PRESTIGE;
  }

  // Enter Prestige: increments Prestige I->X, resets Lv to 1 & XP to 0, keeps ALL lifetime stats & Gunsmith unlocks!
  function enterPrestige(stats) {
    const s = sanitizeStats(stats);
    if (!canPrestige(s)) {
      return { ok: false, reason: s.prestige >= MAX_PRESTIGE ? 'Max Prestige reached' : 'Reach Level 55 first', stats: s };
    }
    const next = Object.assign({}, s, {
      prestige: s.prestige + 1,
      level: 1,
      xp: 0
    });
    return {
      ok: true,
      prestige: next.prestige,
      coinBonus: PRESTIGE_COIN_BONUS,
      stats: next
    };
  }

  // =====================================================================
  // SBMM BOT SCALING WITH NATURAL LOBBY VARIANCE
  // =====================================================================
  // Given the average SR of human players in the lobby + a seat index / total bots,
  // computes a smooth skill profile centered on human SR with authentic lobby spread:
  // 1 slightly stronger "Lobby Rival", solid peers around target SR, and 1 looser flanker.
  function computeLobbyTargetSr(humanSkillRatings) {
    if (!Array.isArray(humanSkillRatings) || humanSkillRatings.length === 0) return DEFAULT_SR;
    const valid = humanSkillRatings.map((v) => clamp(Number(v) || DEFAULT_SR, MIN_SR, MAX_SR));
    return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  }

  function buildSbmmBotProfile(lobbyTargetSr, slotIndex, totalBots, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const baseSr = clamp(Math.round(Number(lobbyTargetSr) || DEFAULT_SR), MIN_SR, MAX_SR);

    // Organic CoD lobby spread around the player's SR:
    // seat 0: Rival (+110..+185 SR), middle seats: Core (-55..+65 SR), last seat: Casual (-180..-85 SR)
    let variance = 0;
    let role = 'core';
    if (slotIndex === 0) {
      role = 'rival';
      variance = 110 + Math.round(rand() * 75);
    } else if (totalBots >= 3 && slotIndex === totalBots - 1) {
      role = 'casual';
      variance = -(95 + Math.round(rand() * 85));
    } else {
      role = 'core';
      variance = Math.round((rand() - 0.5) * 120);
    }

    const botSr = clamp(baseSr + variance, MIN_SR, MAX_SR);
    // Normalized skill factor t in [0..1] across [400..2250]
    const t = clamp((botSr - MIN_SR) / (2250 - MIN_SR), 0, 1);

    // Smoothly map t to BotAISystem tuning fields
    const reaction = Number((0.46 - t * 0.30).toFixed(3));       // 0.46s (Recruit) -> 0.16s (Apex)
    const spreadMult = Number((1.95 - t * 1.18).toFixed(3));     // 1.95x spread -> 0.77x tight aim
    const burstScale = Number((0.58 + t * 0.56).toFixed(3));     // 0.58 -> 1.14 fire cadence
    const moveSkill = Number((0.42 + t * 0.55).toFixed(3));      // 0.42 -> 0.97 strafe/slide agility
    const hsChance = Number((0.06 + t * 0.24).toFixed(3));       // 6% -> 30% headshot likelihood
    const aimLerp = Number((4.4 + t * 7.8).toFixed(2));          // 4.4 -> 12.2 tracking speed
    const aggro = Number((0.48 + t * 0.42).toFixed(3));

    // Realistic display Level & Prestige matching the bot's SR bracket
    const approxTotalLevels = clamp(Math.round(2 + t * 155 + (rand() - 0.5) * 24), 1, MAX_LEVEL * 5);
    const botPrestige = clamp(Math.floor((approxTotalLevels - 1) / MAX_LEVEL), 0, 5);
    const botLevel = clamp(((approxTotalLevels - 1) % MAX_LEVEL) + 1, 1, MAX_LEVEL);

    return {
      sr: botSr,
      role,
      bracket: getSkillBracket(botSr).id,
      level: botLevel,
      prestige: botPrestige,
      reaction,
      spreadMult,
      burstScale,
      moveSkill,
      hsChance,
      aimLerp,
      aggro
    };
  }

  // =====================================================================
  // CRISP INLINE SVG RANK / PRESTIGE EMBLEM RENDERER
  // =====================================================================
  function buildRankEmblemSvg(level, prestige, sizePx) {
    const meta = getRankMeta(level, prestige);
    const sz = Math.max(16, Math.round(Number(sizePx) || 28));
    const acc = meta.accent;
    let inner = '';
    if (meta.prestige > 0) {
      // Hexagonal military prestige medallion with star & roman numeral
      const pBg = (PRESTIGE_META[meta.prestige] && PRESTIGE_META[meta.prestige].bg) || '#111827';
      inner = `
        <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="${pBg}" stroke="${acc}" stroke-width="2.2"/>
        <polygon points="16,6 24,10.8 24,21.2 16,26 8,21.2 8,10.8" fill="none" stroke="${acc}" stroke-opacity="0.45" stroke-width="1"/>
        <text x="16" y="19.5" text-anchor="middle" fill="${acc}" font-family="Oxanium,sans-serif" font-weight="800" font-size="${meta.roman.length > 2 ? 8.5 : 10.5}">${meta.roman}</text>
      `;
    } else if (meta.shape === 'chevron1' || meta.shape === 'chevron2' || meta.shape === 'chevron3') {
      const count = meta.shape === 'chevron1' ? 1 : (meta.shape === 'chevron2' ? 2 : 3);
      let paths = '';
      for (let i = 0; i < count; i++) {
        const y = 19 - i * 4.5;
        paths += `<polyline points="8,${y} 16,${y - 5.5} 24,${y}" fill="none" stroke="${acc}" stroke-width="2.6" stroke-linecap="square"/>`;
      }
      inner = `<rect x="3" y="3" width="26" height="26" rx="4" fill="#0f172a" stroke="${acc}" stroke-opacity="0.45" stroke-width="1.4"/>${paths}`;
    } else if (meta.shape === 'sergeant' || meta.shape === 'staff_sgt' || meta.shape === 'master_sgt') {
      const rockers = meta.shape === 'sergeant' ? 0 : (meta.shape === 'staff_sgt' ? 1 : 2);
      let rPaths = '';
      for (let i = 0; i < rockers; i++) {
        const y = 21 + i * 3.4;
        rPaths += `<path d="M9,${y} Q16,${y + 3.2} 23,${y}" fill="none" stroke="${acc}" stroke-width="2"/>`;
      }
      inner = `
        <rect x="3" y="3" width="26" height="26" rx="4" fill="#0c1d30" stroke="${acc}" stroke-width="1.6"/>
        <polyline points="8,14 16,8 24,14" fill="none" stroke="${acc}" stroke-width="2.3"/>
        <polyline points="8,18.5 16,12.5 24,18.5" fill="none" stroke="${acc}" stroke-width="2.3"/>
        ${rPaths}
      `;
    } else if (meta.shape === 'bar' || meta.shape === 'bars2') {
      const bars = meta.shape === 'bar'
        ? `<rect x="13" y="8" width="6" height="16" rx="1" fill="${acc}"/>`
        : `<rect x="9.5" y="8" width="5" height="16" rx="1" fill="${acc}"/><rect x="17.5" y="8" width="5" height="16" rx="1" fill="${acc}"/>`;
      inner = `<rect x="3" y="3" width="26" height="26" rx="4" fill="#0a241d" stroke="${acc}" stroke-width="1.6"/>${bars}`;
    } else if (meta.shape === 'leaf' || meta.shape === 'eagle') {
      inner = `
        <polygon points="16,3 28,10 25,27 7,27 4,10" fill="#231c08" stroke="${acc}" stroke-width="1.8"/>
        <polygon points="16,8 21,15 16,23 11,15" fill="${acc}"/>
      `;
    } else {
      // General / Commander gold star crest
      inner = `
        <polygon points="16,2 28,10 24,28 8,28 4,10" fill="#291c05" stroke="${acc}" stroke-width="2"/>
        <polygon points="16,7.5 18.4,13 24.4,13.5 19.8,17.4 21.2,23.2 16,20.1 10.8,23.2 12.2,17.4 7.6,13.5 13.6,13" fill="${acc}"/>
      `;
    }
    return `<svg viewBox="0 0 32 32" width="${sz}" height="${sz}" aria-hidden="true" style="display:block;flex-shrink:0">${inner}</svg>`;
  }

  function formatRankLabel(level, prestige) {
    const lv = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL);
    const pr = clamp(Math.floor(Number(prestige) || 0), 0, MAX_PRESTIGE);
    if (pr > 0) {
      const rom = (PRESTIGE_META[pr] && PRESTIGE_META[pr].roman) || String(pr);
      return `P${rom} · ${lv}`;
    }
    return `LV ${lv}`;
  }

  // =====================================================================
  // PERSISTENCE (LocalStorage + Cloud Firestore Merge)
  // =====================================================================
  function loadLocal(storageOverride) {
    const st = storageOverride || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
    if (!st) return createDefaultStats();
    for (const key of [STORAGE_KEY, BACKUP_KEY]) {
      try {
        const raw = st.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          const clean = sanitizeStats(parsed);
          if (key === BACKUP_KEY) {
            try { st.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch (_) {}
          }
          return clean;
        }
      } catch (_) {}
    }
    return createDefaultStats();
  }

  function saveLocal(stats, storageOverride) {
    const clean = sanitizeStats(stats);
    const st = storageOverride || (typeof root.localStorage !== 'undefined' ? root.localStorage : null);
    if (!st) return clean;
    const json = JSON.stringify(clean);
    try { st.setItem(STORAGE_KEY, json); } catch (_) {}
    try { st.setItem(BACKUP_KEY, json); } catch (_) {}
    return clean;
  }

  function toCloudStatsPayload(stats, uid) {
    const s = sanitizeStats(stats);
    return {
      uid: String(uid || ''),
      xp: s.xp,
      level: s.level,
      prestige: s.prestige,
      kills: s.kills,
      deaths: s.deaths,
      assists: s.assists,
      headshots: s.headshots,
      wins: s.wins,
      losses: s.losses,
      matchesPlayed: s.matchesPlayed,
      bestStreak: s.bestStreak,
      tdmWins: s.tdmWins,
      tdmKills: s.tdmKills,
      ffaWins: s.ffaWins,
      ffaKills: s.ffaKills,
      skillRating: s.skillRating,
      recentForm: s.recentForm.slice(-10),
      medals: sanitizeMedalsMap(s.medals)
    };
  }

  function mergeStats(localStats, cloudStats) {
    const a = sanitizeStats(localStats);
    const b = sanitizeStats(cloudStats);
    // Keep whichever prestige is higher; if same prestige, keep higher XP
    let prestige = a.prestige;
    let xp = a.xp;
    if (b.prestige > a.prestige) {
      prestige = b.prestige;
      xp = b.xp;
    } else if (b.prestige === a.prestige) {
      xp = Math.max(a.xp, b.xp);
    }
    const mergedMedals = {};
    for (const id of VALID_MEDAL_IDS) {
      const n = Math.max((a.medals && a.medals[id]) || 0, (b.medals && b.medals[id]) || 0);
      if (n > 0) mergedMedals[id] = n;
    }
    const merged = sanitizeStats({
      xp,
      prestige,
      kills: Math.max(a.kills, b.kills),
      deaths: Math.max(a.deaths, b.deaths),
      assists: Math.max(a.assists, b.assists),
      headshots: Math.max(a.headshots, b.headshots),
      wins: Math.max(a.wins, b.wins),
      losses: Math.max(a.losses, b.losses),
      matchesPlayed: Math.max(a.matchesPlayed, b.matchesPlayed),
      bestStreak: Math.max(a.bestStreak, b.bestStreak),
      tdmWins: Math.max(a.tdmWins, b.tdmWins),
      tdmKills: Math.max(a.tdmKills, b.tdmKills),
      ffaWins: Math.max(a.ffaWins, b.ffaWins),
      ffaKills: Math.max(a.ffaKills, b.ffaKills),
      recentForm: (b.matchesPlayed > a.matchesPlayed ? b.recentForm : a.recentForm),
      medals: mergedMedals
    });
    merged.skillRating = computeSkillRating(merged);
    return merged;
  }

  function getRankTitle(level) {
    const meta = getRankMeta(level, 0);
    return meta ? meta.title : 'Private';
  }

  function formatPrestigeRoman(prestige) {
    const pr = clamp(Math.floor(Number(prestige) || 0), 0, MAX_PRESTIGE);
    return (PRESTIGE_META[pr] && PRESTIGE_META[pr].roman) || '';
  }

  function getXpProgress(stats) {
    const s = sanitizeStats(stats);
    const lv = levelFromXp(s.xp);
    return {
      level: lv.level,
      prestige: s.prestige,
      curr: lv.xpIntoLevel,
      needed: lv.xpForNextLevel,
      pct: lv.progress,
      isMaxRank: lv.isMaxLevel
    };
  }

  function computeDerivedSummary(stats) {
    const s = sanitizeStats(stats);
    const lvInfo = levelFromXp(s.xp);
    const rank = getRankMeta(s.level, s.prestige);
    const bracket = getSkillBracket(s.skillRating);
    const kd = s.deaths > 0 ? (s.kills / s.deaths) : s.kills;
    const winPct = s.matchesPlayed > 0 ? (s.wins / s.matchesPlayed) * 100 : 0;
    const hsPct = s.kills > 0 ? (s.headshots / s.kills) * 100 : 0;
    return {
      stats: s,
      lvInfo,
      xpProgress: {
        level: lvInfo.level,
        prestige: s.prestige,
        curr: lvInfo.xpIntoLevel,
        needed: lvInfo.xpForNextLevel,
        pct: lvInfo.progress,
        isMaxRank: lvInfo.isMaxLevel
      },
      rank,
      bracket,
      skillRating: s.skillRating,
      kd: Number(kd.toFixed(2)),
      winPct: Math.round(winPct),
      winRatePct: Number(winPct.toFixed(1)),
      hsPct: Number(hsPct.toFixed(1)),
      canPrestige: canPrestige(s)
    };
  }

  return {
    MAX_LEVEL,
    MAX_PRESTIGE,
    DEFAULT_SR,
    MIN_SR,
    MAX_SR,
    PRESTIGE_COIN_BONUS,
    XP_REWARDS,
    RANK_TIERS,
    PRESTIGE_META,
    SKILL_BRACKETS,
    xpForLevel,
    xpNeededForStep,
    levelFromXp,
    getRankMeta,
    getRankTitle,
    formatPrestigeRoman,
    getXpProgress,
    getSkillBracket,
    createDefaultStats,
    sanitizeStats,
    sanitizeMedalsMap,
    VALID_MEDAL_IDS,
    computeSkillRating,
    recordMatchResult,
    recordLiveKillDelta,
    recordLiveDeathDelta,
    canPrestige,
    enterPrestige,
    computeLobbyTargetSr,
    buildSbmmBotProfile,
    buildRankEmblemSvg,
    formatRankLabel,
    loadLocal,
    saveLocal,
    toCloudStatsPayload,
    mergeStats,
    computeDerivedSummary
  };
});
