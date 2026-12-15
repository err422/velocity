// Serverless WebRTC + Firestore Signaling & Arena Match Coordinator (Host-Authoritative Star Topology)
// Supports CoD-style Team Deathmatch 5v5 (tdm_5v5) and 4-Player Free-For-All (ffa_4p)
// with dynamic SBMM bot auto-fill, CoD spawn-flip logic, and Career XP tracking.
(function (root) {
  'use strict';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ];

  const POSE_SEND_INTERVAL = 1 / 30;
  const HEARTBEAT_INTERVAL_MS = 10000;
  const TDM_WIN_KILLS = 30;
  const TDM_TEAM_SIZE = 5;
  const TDM_TARGET_PLAYERS = TDM_TEAM_SIZE * 2;
  const TDM_MAX_HUMANS = 4;
  const TDM_RESPAWN_SEC = 4.2;
  const FFA_WIN_KILLS = 15;
  const GUN_GAME_LADDER = Object.freeze([
    'pistol', 'usps', 'g18', 'akimbo', 'deagle', 'revolver',
    'smg', 'mp7', 'shotgun', 'sawedoff', 'leverslug',
    'rifle', 'famas', 'honeybadger', 'scar', 'dmr', 'scout', 'katana'
  ]);
  const GUN_GAME_WIN_TIERS = GUN_GAME_LADDER.length;

  function applyGunGameLocalWeapon(tierIdx) {
    if (!root.CombatSystem || typeof root.CombatSystem.applyLoadout !== 'function') return;
    const clamped = Math.max(0, Math.min(GUN_GAME_LADDER.length - 1, Math.floor(Number(tierIdx) || 0)));
    const wepId = GUN_GAME_LADDER[clamped];
    const syntheticLoadout = {
      name: `GUN GAME TIER ${clamped + 1}`,
      primary: { weaponId: wepId, attachments: {} },
      secondary: { weaponId: 'pistol', attachments: {} },
      scorestreak: 'uav'
    };
    try {
      root.CombatSystem.applyLoadout(syntheticLoadout, root.activeInventory || null);
      if (typeof root.CombatSystem.switchSlot === 'function') {
        root.CombatSystem.switchSlot('primary', true);
      }
      if (typeof root.CombatSystem.resetAmmo === 'function') {
        root.CombatSystem.resetAmmo();
      }
    } catch (_) {}
  }
  const FFA_TARGET_PLAYERS = 4;
  const FFA_MAX_HUMANS = 4;
  const FFA_RESPAWN_SEC = 4.2;
  const WARMUP_RESPAWN_SEC = 3.6;
  const MIN_KILLCAM_SKIP_MS = 650;
  const HP_REGEN_DELAY_MS = 4200;
  const HP_REGEN_RATE = 26;
  const MAP_VOTE_DURATION_SEC = 12;
  const VOID_ASSIST_WINDOW_MS = 5000;
  const CHAT_MAX_LENGTH = 160;
  const CHAT_RATE_LIMIT_MS = 650;
  const FALLBACK_ARENA_IDS = [
    'arena_nuketown',
    'arena_rust',
    'arena_mirage',
    'arena_shoothouse',
    'arena_highrise',
    'arena_terminal',
    'arena_summit',
    'arena_cargo'
  ];

  function getValidArenaIds() {
    if (root.ArenaCatalog && Array.isArray(root.ArenaCatalog.ARENA_IDS) && root.ArenaCatalog.ARENA_IDS.length) {
      return root.ArenaCatalog.ARENA_IDS;
    }
    return FALLBACK_ARENA_IDS;
  }

  function normalizeArenaMapId(mapId, allowSandbox) {
    if (allowSandbox && mapId === 'sandbox') return 'sandbox';
    const ids = getValidArenaIds();
    return ids.includes(mapId) ? mapId : 'arena_nuketown';
  }

  function normalizeMode(mode) {
    if (mode === 'gun_game') return 'gun_game';
    return mode === 'ffa_4p' ? 'ffa_4p' : 'tdm_5v5';
  }

  function computeVoteTally(options, votes, currentMapId) {
    const opts = Array.isArray(options) && options.length ? options.slice() : getValidArenaIds().slice(0, 3);
    const counts = {};
    for (const id of opts) counts[id] = 0;
    let totalVotes = 0;
    const voteMap = votes && typeof votes === 'object' ? votes : {};
    for (const uid of Object.keys(voteMap)) {
      const choice = voteMap[uid];
      if (Object.prototype.hasOwnProperty.call(counts, choice)) {
        counts[choice] += 1;
        totalVotes += 1;
      }
    }
    let winnerMapId = opts[0] || normalizeArenaMapId(currentMapId, false);
    let bestCount = -1;
    for (const id of opts) {
      if (counts[id] > bestCount) {
        bestCount = counts[id];
        winnerMapId = id;
      }
    }
    return { counts, totalVotes, winnerMapId };
  }

  // ---------- Pure Testable Helpers (SBMM Auto-Fill & CoD Spawn-Flip) ----------
  function getCareerModule() {
    if (root.CareerStatsSystem) return root.CareerStatsSystem;
    if (typeof require === 'function') {
      try { return require('../progression/careerStats.js'); } catch (_) { return null; }
    }
    return null;
  }

  function getBotCosmeticsModule() {
    if (root.BotCosmetics) return root.BotCosmetics;
    if (typeof require === 'function') {
      try { return require('../bots/botCosmetics.js'); } catch (_) { return null; }
    }
    return null;
  }

  function planLobbyAutoFill(mode, currentPlayers, lobbyTargetSr, options) {
    const cleanMode = normalizeMode(mode);
    const list = Array.isArray(currentPlayers) ? currentPlayers.filter(Boolean) : [];
    const opts = options || {};
    const CS = getCareerModule();
    const weapons = ['rifle', 'smg', 'awp', 'shotgun', 'scar', 'mp7', 'dmr'];

    const humans = list.filter((p) => !p.isBot);
    const bots = list.filter((p) => p.isBot);
    const humanSrs = humans.map((h) => Number(h.skillRating) || 1000);
    const targetSr = Number.isFinite(Number(lobbyTargetSr))
      ? Number(lobbyTargetSr)
      : (CS && typeof CS.computeLobbyTargetSr === 'function' ? CS.computeLobbyTargetSr(humanSrs) : 1000);

    const usedNames = list.map((p) => String(p.name || ''));
    const genName = typeof opts.nameGenerator === 'function'
      ? opts.nameGenerator
      : (used) => {
          if (root.BotAISystem && typeof root.BotAISystem.generatePlayerName === 'function') {
            return root.BotAISystem.generatePlayerName(used);
          }
          return 'bot_' + (used.length + 1);
        };
    const idPrefix = opts.idPrefix || 'ai_sbmm';
    let idCounter = Number(opts.idStart) || 1;

    const makeBotSpec = (team, slotIdx, totalToBuild) => {
      const botName = genName(usedNames);
      usedNames.push(botName);
      const sbmm = CS && typeof CS.buildSbmmBotProfile === 'function'
        ? CS.buildSbmmBotProfile(targetSr, slotIdx, Math.max(1, totalToBuild))
        : {
            skillRating: Math.round(targetSr),
            tier: 'solid',
            tierLabel: 'PEER',
            level: 12,
            prestige: 0,
            reactionSec: 0.42,
            aimTurnRate: 4.5,
            hsChance: 0.14,
            stationarySpread: 0.036,
            movingSlipPerSpeed: 0.012,
            aimSwayAmp: 0.016,
            leadFactor: 0.50,
            abilityRate: 0.42,
            burstTempoMult: 1.0,
            chronoAggression: 0.35
          };
      const botType = (slotIdx + idCounter) % 4;
      const uid = `${idPrefix}_${Date.now()}_${idCounter++}_${Math.floor(Math.random() * 999)}`;
      const slotWep = weapons[(slotIdx + botType) % weapons.length];
      const BC = getBotCosmeticsModule();
      const cos = BC && typeof BC.buildBotIdentity === 'function'
        ? BC.buildBotIdentity({
            uid,
            name: botName,
            level: sbmm.level,
            prestige: sbmm.prestige,
            weaponId: slotWep,
            skillRating: sbmm.skillRating
          })
        : { camoId: 'factory', callingCardId: 'cc_tactical_grid', clanTag: '', sweatFactor: 0.35, earlyFlex: false };
      return {
        uid,
        name: botName,
        isBot: true,
        botType,
        team: cleanMode === 'tdm_5v5' ? team : '',
        slot: slotWep,
        skillTier: sbmm.tier || 'solid',
        skillRating: sbmm.skillRating,
        level: sbmm.level,
        prestige: sbmm.prestige,
        skillProfile: sbmm,
        camoId: cos.camoId,
        callingCardId: cos.callingCardId,
        clanTag: cos.clanTag,
        sweatFactor: cos.sweatFactor,
        earlyFlex: Boolean(cos.earlyFlex)
      };
    };

    const removeBotUids = [];
    const addBots = [];

    if (cleanMode === 'ffa_4p') {
      const targetTotal = FFA_TARGET_PLAYERS;
      const desiredBots = Math.max(0, targetTotal - humans.length);
      if (bots.length > desiredBots) {
        const excess = bots.length - desiredBots;
        for (let i = bots.length - 1; i >= bots.length - excess; i--) {
          removeBotUids.push(bots[i].uid);
        }
      } else if (bots.length < desiredBots) {
        const toAdd = desiredBots - bots.length;
        for (let i = 0; i < toAdd; i++) {
          addBots.push(makeBotSpec('', bots.length + i, desiredBots));
        }
      }
      return {
        mode: cleanMode,
        targetTotal,
        lobbyTargetSr: targetSr,
        removeBotUids,
        addBots,
        teamCounts: { alpha: 0, bravo: 0 }
      };
    }

    // TDM 5v5: maintain exactly 5 Alpha + 5 Bravo
    const alphaHumans = humans.filter((h) => h.team === 'alpha');
    const bravoHumans = humans.filter((h) => h.team === 'bravo');
    const alphaBots = bots.filter((b) => b.team === 'alpha');
    const bravoBots = bots.filter((b) => b.team === 'bravo');
    const strayBots = bots.filter((b) => b.team !== 'alpha' && b.team !== 'bravo');
    for (const sb of strayBots) removeBotUids.push(sb.uid);

    const desiredAlphaBots = Math.max(0, TDM_TEAM_SIZE - alphaHumans.length);
    const desiredBravoBots = Math.max(0, TDM_TEAM_SIZE - bravoHumans.length);
    const totalDesiredBots = desiredAlphaBots + desiredBravoBots;

    if (alphaBots.length > desiredAlphaBots) {
      const ex = alphaBots.length - desiredAlphaBots;
      for (let i = alphaBots.length - 1; i >= alphaBots.length - ex; i--) {
        removeBotUids.push(alphaBots[i].uid);
      }
    }
    if (bravoBots.length > desiredBravoBots) {
      const ex = bravoBots.length - desiredBravoBots;
      for (let i = bravoBots.length - 1; i >= bravoBots.length - ex; i--) {
        removeBotUids.push(bravoBots[i].uid);
      }
    }

    let buildIdx = Math.min(alphaBots.length, desiredAlphaBots) + Math.min(bravoBots.length, desiredBravoBots);
    for (let i = alphaBots.length; i < desiredAlphaBots; i++) {
      addBots.push(makeBotSpec('alpha', buildIdx++, totalDesiredBots));
    }
    for (let i = bravoBots.length; i < desiredBravoBots; i++) {
      addBots.push(makeBotSpec('bravo', buildIdx++, totalDesiredBots));
    }

    return {
      mode: cleanMode,
      targetTotal: TDM_TARGET_PLAYERS,
      lobbyTargetSr: targetSr,
      removeBotUids,
      addBots,
      teamCounts: {
        alpha: alphaHumans.length + desiredAlphaBots,
        bravo: bravoHumans.length + desiredBravoBots
      }
    };
  }

  function resolveTdmSpawnPools(levelData, fallbackSpawns) {
    if (levelData && levelData.tdmSpawns &&
        Array.isArray(levelData.tdmSpawns.alpha) && levelData.tdmSpawns.alpha.length &&
        Array.isArray(levelData.tdmSpawns.bravo) && levelData.tdmSpawns.bravo.length) {
      return {
        alpha: levelData.tdmSpawns.alpha,
        bravo: levelData.tdmSpawns.bravo
      };
    }
    const base = (levelData && Array.isArray(levelData.arenaSpawns) && levelData.arenaSpawns.length)
      ? levelData.arenaSpawns
      : (Array.isArray(fallbackSpawns) && fallbackSpawns.length ? fallbackSpawns : [{ x: -12, y: 0.4, z: 0, yaw: 0 }, { x: 12, y: 0.4, z: 0, yaw: Math.PI }]);
    const mid = Math.max(1, Math.ceil(base.length / 2));
    const alpha = base.slice(0, mid);
    const bravo = base.slice(mid);
    return {
      alpha: alpha.length ? alpha : base,
      bravo: bravo.length ? bravo : base
    };
  }

  function pickTdmSpawn(team, levelData, playersList, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const cleanTeam = team === 'bravo' ? 'bravo' : 'alpha';
    const pools = resolveTdmSpawnPools(levelData, arenaSpawns);
    const homePool = cleanTeam === 'bravo' ? pools.bravo : pools.alpha;
    const awayPool = cleanTeam === 'bravo' ? pools.alpha : pools.bravo;
    const list = Array.isArray(playersList) ? playersList : [];

    const enemies = list.filter((p) => p && p.alive !== false && p.team && p.team !== cleanTeam && Number.isFinite(p.x) && Number.isFinite(p.z));
    const scorePool = (pool) => {
      const scored = pool.map((sp, idx) => {
        let minEnemyDist = 999;
        for (const e of enemies) {
          const d = Math.hypot((sp.x || 0) - e.x, (sp.z || 0) - e.z);
          if (d < minEnemyDist) minEnemyDist = d;
        }
        return { sp, idx, minEnemyDist };
      });
      scored.sort((a, b) => b.minEnemyDist - a.minEnemyDist);
      const bestDist = scored.length ? scored[0].minEnemyDist : 999;
      return { scored, bestDist };
    };

    const homeEval = scorePool(homePool);
    const awayEval = scorePool(awayPool);

    // Classic CoD Spawn-Flip: if enemies push deep into home spawn (< 18m from best home spot)
    // and the opposite yard/corner is clearly safer, flip spawn cluster!
    const shouldFlip = enemies.length > 0 && homeEval.bestDist < 18 && awayEval.bestDist > homeEval.bestDist + 4;
    const chosenEval = shouldFlip ? awayEval : homeEval;
    const topCount = Math.min(2, chosenEval.scored.length);
    const pick = chosenEval.scored[Math.floor(rand() * topCount) % Math.max(1, topCount)] || { sp: { x: 0, y: 0.4, z: 0, yaw: 0 }, idx: 0 };

    return {
      x: pick.sp.x,
      y: pick.sp.y,
      z: pick.sp.z,
      yaw: pick.sp.yaw || 0,
      spawnIdx: pick.idx,
      flipped: shouldFlip,
      cluster: shouldFlip ? (cleanTeam === 'bravo' ? 'alpha' : 'bravo') : cleanTeam
    };
  }

  // ---------- Session Runtime State ----------
  const state = {
    role: 'none', // 'none' | 'warmup' | 'host' | 'client'
    mapId: 'arena_nuketown',
    mode: 'tdm_5v5', // 'tdm_5v5' | 'ffa_4p'
    lobby: null,
    localUid: '',
    localName: 'Runner',
    statusText: 'IDLE',
    phase: 'warmup', // 'warmup' | 'live' | 'match_over'
    round: 1,
    freezeTimer: 0,
    respawnTimer: 0,
    localHp: 100,
    localAlive: true,
    matchWinnerUid: null,
    matchWinnerName: '',
    matchWinnerTeam: '',
    teamScores: { alpha: 0, bravo: 0 },
    matchElapsedSec: 0,
    lobbyTargetSr: 1000,
    finalKill: null, // { killerUid, killerName, victimName, weapon, headshot, team }
    lastMatchXpReport: null,
    lastWarmupAttacker: null,
    localMatchStats: {
      kills: 0,
      deaths: 0,
      headshots: 0,
      currentStreak: 0,
      bestStreak: 0
    },
    mapVote: {
      active: false,
      options: [],
      votes: {},
      remainingSec: 0,
      resolvedMapId: null
    },
    players: new Map(), // uid -> { uid, name, hp, alive, score, kills, deaths, spawnIdx, slot, isBot, botType, team, skillTier, skillRating, level, prestige, skillProfile, x, y, z, yaw, ct, ... }
    killFeed: []
  };

  let arenaLevelData = null;
  let hpSyncAccum = 0;
  let scoreSyncAccum = 0;
  const chatLastSentAt = new Map();
  let chatSeq = 1;

  // WebRTC handles
  const hostPeers = new Map();
  let clientPc = null;
  let clientPoseCh = null;
  let clientGameCh = null;
  let clientAnswerApplied = false;
  let clientOfferWritten = false;
  let clientConnected = false;
  let clientJoinTimeout = null;
  const clientCandSet = new Set();

  let unsubPeers = null;
  let unsubMyPeer = null;
  let heartbeatTimer = null;
  let roundTimeout = null;
  let botVoteTimers = [];
  let pendingBotVotes = [];
  let poseAccum = 0;
  let feedSeq = 1;
  let arenaSpawns = [];
  let lastLocalWarmupDamagedMs = 0;

  const callbacks = {
    onStateChange: null,
    onKillFeed: null,
    onBanner: null,
    onMatchEnd: null,
    onMapChange: null,
    onLocalKill: null,
    onLocalDamage: null,
    onLocalRespawn: null,
    onRemoteTracer: null,
    onChatMessage: null,
    onBotEvent: null,
    onLeave: null
  };

  function emitState() {
    if (typeof callbacks.onStateChange === 'function') {
      callbacks.onStateChange(getPublicState());
    }
  }

  const KILLFEED_WEAPON_NAMES = {
    rifle: 'V-47',
    famas: 'F-33',
    scar: 'SC-20',
    honeybadger: 'HB-7',
    smg: 'VX-9',
    mp7: 'MP-7',
    shotgun: 'M870',
    sawedoff: 'DB-12',
    leverslug: 'LV-45',
    awp: 'AWP',
    dmr: 'MK-14',
    scout: 'SSG-08',
    katana: 'KATANA',
    revolver: 'R-88',
    deagle: 'DEAGLE',
    pistol: 'USP-9',
    g18: 'G-18',
    akimbo: 'AKIMBO',
    usps: 'USP-S',
    rpg: 'RPG-7',
    minigun: 'M-134',
    railcannon: 'RAIL',
    grenadelauncher: 'MGL-6',
    nuke: 'NUKE',
    frag: 'FRAG',
    semtex: 'SEMTEX',
    throwing_knife: 'T-KNIFE',
    c4: 'C4',
    thermite: 'THERMITE',
    claymore: 'CLAYMORE',
    melee: 'MELEE',
    knife: 'MELEE',
    void: 'VOID'
  };

  function pushKillFeed(killer, victim, weapon, headshot, killerTeam) {
    const rawWep = String(weapon || 'rifle').toLowerCase();
    const label = KILLFEED_WEAPON_NAMES[rawWep] || rawWep.toUpperCase();
    const entry = {
      id: feedSeq++,
      killer: String(killer || 'Unknown').slice(0, 24),
      victim: String(victim || 'Unknown').slice(0, 24),
      weapon: label,
      headshot: Boolean(headshot),
      killerTeam: killerTeam || '',
      ts: performance.now()
    };
    state.killFeed.unshift(entry);
    if (state.killFeed.length > 5) state.killFeed.length = 5;
    if (typeof callbacks.onKillFeed === 'function') {
      callbacks.onKillFeed(state.killFeed.slice());
    }
  }

  function showBanner(text, subtext, durationMs) {
    if (typeof callbacks.onBanner === 'function') {
      callbacks.onBanner({ text, subtext: subtext || '', durationMs: durationMs || 2000 });
    }
  }

  function getLocalCareerStatsObj() {
    const CS = getCareerModule();
    if (root.activeCareerStats && typeof root.activeCareerStats === 'object') {
      return root.activeCareerStats;
    }
    if (CS && typeof CS.loadLocal === 'function') {
      const loaded = CS.loadLocal();
      root.activeCareerStats = loaded;
      return loaded;
    }
    return { level: 1, prestige: 0, skillRating: 1000, xp: 0 };
  }

  function getLocalIdentity() {
    const st = root.DailyBackend ? root.DailyBackend.getState() : { user: null };
    const user = st && st.user ? st.user : null;
    const uid = user ? user.uid : 'local_' + Math.random().toString(36).slice(2, 8);
    const name = root.VelocitySettings
      ? root.VelocitySettings.resolveEffectiveDisplayName(root.activeSettings, user)
      : ((user && user.displayName) || 'Runner');
    const cs = getLocalCareerStatsObj();
    return {
      uid,
      name: String(name || 'Runner').slice(0, 24),
      user,
      level: Number(cs.level) || 1,
      prestige: Number(cs.prestige) || 0,
      skillRating: Number(cs.skillRating) || 1000
    };
  }

  function getSpawnForIndex(idx) {
    if (Array.isArray(arenaSpawns) && arenaSpawns.length > 0) {
      return arenaSpawns[((idx % arenaSpawns.length) + arenaSpawns.length) % arenaSpawns.length];
    }
    return { x: 0, y: 0.4, z: 0, yaw: 0 };
  }

  function setArenaSpawns(spawns) {
    arenaSpawns = Array.isArray(spawns) ? spawns.slice() : [];
  }

  function setArenaLevelData(built) {
    arenaLevelData = built || null;
    if (built && Array.isArray(built.arenaSpawns) && built.arenaSpawns.length) {
      setArenaSpawns(built.arenaSpawns);
    }
  }

  function getArenaLevelData() {
    return arenaLevelData;
  }

  function clearTimersAndSubs() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (roundTimeout) {
      clearTimeout(roundTimeout);
      roundTimeout = null;
    }
    if (unsubPeers) {
      try { unsubPeers(); } catch (_) {}
      unsubPeers = null;
    }
    if (unsubMyPeer) {
      try { unsubMyPeer(); } catch (_) {}
      unsubMyPeer = null;
    }
  }

  function closeAllPeerConnections() {
    for (const [, p] of hostPeers) {
      try { p.poseCh && p.poseCh.close(); } catch (_) {}
      try { p.gameCh && p.gameCh.close(); } catch (_) {}
      try { p.pc && p.pc.close(); } catch (_) {}
    }
    hostPeers.clear();

    try { clientPoseCh && clientPoseCh.close(); } catch (_) {}
    try { clientGameCh && clientGameCh.close(); } catch (_) {}
    try { clientPc && clientPc.close(); } catch (_) {}
    clientPoseCh = null;
    clientGameCh = null;
    clientPc = null;
    clientAnswerApplied = false;
    clientOfferWritten = false;
    clientConnected = false;
    if (clientJoinTimeout) {
      clearTimeout(clientJoinTimeout);
      clientJoinTimeout = null;
    }
    clientCandSet.clear();
  }

  function clearBotVoteTimers() {
    for (const id of botVoteTimers) {
      clearTimeout(id);
    }
    botVoteTimers = [];
    pendingBotVotes = [];
  }

  function resetMapVoteState() {
    clearBotVoteTimers();
    state.mapVote = {
      active: false,
      options: [],
      votes: {},
      remainingSec: 0,
      resolvedMapId: null
    };
  }

  function resetLocalMatchStats() {
    state.localMatchStats = {
      kills: 0,
      deaths: 0,
      headshots: 0,
      currentStreak: 0,
      bestStreak: 0
    };
    state.lastMatchXpReport = null;
    state.finalKill = null;
  }

  function resetMatchStructures() {
    state.players.clear();
    state.killFeed = [];
    state.round = 1;
    state.freezeTimer = 0;
    state.respawnTimer = 0;
    state.localHp = 100;
    state.localAlive = true;
    state.matchWinnerUid = null;
    state.matchWinnerName = '';
    state.matchWinnerTeam = '';
    state.teamScores = { alpha: 0, bravo: 0 };
    state.matchElapsedSec = 0;
    state.lastWarmupAttacker = null;
    hpSyncAccum = 0;
    scoreSyncAccum = 0;
    state.matchFirstBloodAwarded = false;
    state._closeMatchEmitted = false;
    resetLocalMatchStats();
    resetMapVoteState();
  }

  let cloudStatsSaveTimer = null;
  function scheduleCloudCareerStatsSave(immediate) {
    if (!root.DailyBackend || typeof root.DailyBackend.saveCloudStats !== 'function') return;
    const stats = getLocalCareerStatsObj();
    if (!stats) return;
    if (immediate) {
      if (cloudStatsSaveTimer) {
        clearTimeout(cloudStatsSaveTimer);
        cloudStatsSaveTimer = null;
      }
      root.DailyBackend.saveCloudStats(stats).catch(() => {});
      return;
    }
    if (cloudStatsSaveTimer) return;
    cloudStatsSaveTimer = setTimeout(() => {
      cloudStatsSaveTimer = null;
      const latest = getLocalCareerStatsObj();
      if (latest && root.DailyBackend && typeof root.DailyBackend.saveCloudStats === 'function') {
        root.DailyBackend.saveCloudStats(latest).catch(() => {});
      }
    }, 3500);
  }

  function ensurePlayerRecord(uid, name, spawnIdx, meta) {
    let rec = state.players.get(uid);
    const m = meta || {};
    if (!rec) {
      rec = {
        uid,
        name: String(name || 'Player').slice(0, 24),
        hp: 100,
        alive: true,
        score: 0,
        kills: 0,
        deaths: 0,
        currentStreak: 0,
        deathsSinceLastKill: 0,
        lastKilledByUid: null,
        lastKillVictimTeam: '',
        lastKillAtMs: 0,
        spawnIdx: typeof spawnIdx === 'number' ? spawnIdx : state.players.size,
        slot: m.slot || 'rifle',
        isBot: Boolean(m.isBot),
        botType: Number.isFinite(m.botType) ? m.botType : null,
        team: m.team || '',
        skillTier: m.skillTier || 'solid',
        skillRating: Number(m.skillRating) || 1000,
        level: Number(m.level) || 1,
        prestige: Number(m.prestige) || 0,
        skillProfile: m.skillProfile || null,
        camoId: m.camoId || '',
        callingCardId: m.callingCardId || '',
        clanTag: typeof m.clanTag === 'string' ? m.clanTag : '',
        sweatFactor: Number.isFinite(m.sweatFactor) ? m.sweatFactor : 0.35,
        earlyFlex: Boolean(m.earlyFlex),
        attachments: m.attachments || null,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        ct: 0,
        lastAttackerUid: null,
        lastAttackerName: '',
        lastAttackerSlot: 'void',
        lastDamagedAtMs: 0
      };
      if (rec.isBot && !rec.camoId) {
        const BC = getBotCosmeticsModule();
        if (BC && typeof BC.buildBotIdentity === 'function') {
          const cos = BC.buildBotIdentity({
            uid: rec.uid,
            name: rec.name,
            level: rec.level,
            prestige: rec.prestige,
            weaponId: rec.slot,
            skillRating: rec.skillRating
          });
          rec.camoId = cos.camoId;
          rec.callingCardId = rec.callingCardId || cos.callingCardId;
          rec.clanTag = rec.clanTag || cos.clanTag;
          rec.sweatFactor = cos.sweatFactor;
          rec.earlyFlex = Boolean(cos.earlyFlex);
        }
      }
      state.players.set(uid, rec);
    } else {
      if (name) rec.name = String(name).slice(0, 24);
      if (Number.isFinite(m.level)) rec.level = m.level;
      if (Number.isFinite(m.prestige)) rec.prestige = m.prestige;
      if (Number.isFinite(m.skillRating)) rec.skillRating = m.skillRating;
      if (typeof m.team === 'string' && m.team) rec.team = m.team;
      if (m.skillProfile) rec.skillProfile = m.skillProfile;
      if (typeof m.skillTier === 'string' && m.skillTier) rec.skillTier = m.skillTier;
      if (typeof m.camoId === 'string' && m.camoId) rec.camoId = m.camoId;
      if (typeof m.callingCardId === 'string' && m.callingCardId) rec.callingCardId = m.callingCardId;
      if (typeof m.clanTag === 'string') rec.clanTag = m.clanTag;
      if (Number.isFinite(m.sweatFactor)) rec.sweatFactor = m.sweatFactor;
      if (typeof m.earlyFlex === 'boolean') rec.earlyFlex = m.earlyFlex;
      if (m.attachments) rec.attachments = m.attachments;
    }
    return rec;
  }

  function serializePlayersList() {
    const arr = [];
    for (const [, p] of state.players) {
      arr.push({
        uid: p.uid,
        name: p.name,
        hp: Math.round(p.hp),
        alive: p.alive,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        spawnIdx: p.spawnIdx,
        slot: p.slot,
        isBot: Boolean(p.isBot),
        botType: Number.isFinite(p.botType) ? p.botType : null,
        team: p.team || '',
        skillTier: p.skillTier || 'solid',
        skillRating: Number(p.skillRating) || 1000,
        level: Number(p.level) || 1,
        prestige: Number(p.prestige) || 0,
        skillProfile: p.isBot && p.skillProfile ? p.skillProfile : null,
        camoId: p.camoId || 'factory',
        callingCardId: p.callingCardId || 'cc_tactical_grid',
        clanTag: p.clanTag || '',
        sweatFactor: Number.isFinite(p.sweatFactor) ? p.sweatFactor : 0.35,
        earlyFlex: Boolean(p.earlyFlex),
        attachments: p.attachments || null,
        x: Number.isFinite(p.x) ? p.x : 0,
        y: Number.isFinite(p.y) ? p.y : 0,
        z: Number.isFinite(p.z) ? p.z : 0,
        yaw: Number.isFinite(p.yaw) ? p.yaw : 0,
        ct: Number(p.ct) || 0
      });
    }
    return arr;
  }

  function broadcastGame(msg, excludeUid) {
    if (state.role !== 'host') return;
    const raw = JSON.stringify(msg);
    for (const [uid, p] of hostPeers) {
      if (uid === excludeUid) continue;
      if (p.gameCh && p.gameCh.readyState === 'open') {
        try { p.gameCh.send(raw); } catch (_) {}
      }
    }
  }

  function broadcastPose(msg, excludeUid) {
    if (state.role !== 'host') return;
    const raw = JSON.stringify(msg);
    for (const [uid, p] of hostPeers) {
      if (uid === excludeUid) continue;
      if (p.poseCh && p.poseCh.readyState === 'open') {
        try { p.poseCh.send(raw); } catch (_) {}
      }
    }
  }

  function sendToHostGame(msg) {
    if (state.role !== 'client') return;
    if (clientGameCh && clientGameCh.readyState === 'open') {
      try { clientGameCh.send(JSON.stringify(msg)); } catch (_) {}
    }
  }

  function sendToHostPose(msg) {
    if (state.role !== 'client') return;
    if (clientPoseCh && clientPoseCh.readyState === 'open') {
      try { clientPoseCh.send(JSON.stringify(msg)); } catch (_) {}
    }
  }

  // ---------- Chat ----------
  function isChatEnabled() {
    return state.role !== 'none' && getValidArenaIds().includes(state.mapId);
  }

  function sanitizeChatText(value) {
    return String(value == null ? '' : value)
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, CHAT_MAX_LENGTH);
  }

  function emitChatMessage(uid, name, text, isBot) {
    const message = {
      t: 'chat_message',
      id: 'chat_' + (chatSeq++),
      uid: String(uid || 'unknown'),
      name: String(name || (isBot ? 'Player' : 'Runner')).slice(0, 24),
      text: sanitizeChatText(text),
      isBot: Boolean(isBot),
      ts: Date.now()
    };
    if (!message.text) return false;
    if (state.role === 'host') broadcastGame(message);
    if (typeof callbacks.onChatMessage === 'function') callbacks.onChatMessage(message);
    return true;
  }

  function canSendChatNow(uid) {
    const now = Date.now();
    const key = String(uid || state.localUid || 'local');
    const last = chatLastSentAt.get(key) || 0;
    if (now - last < CHAT_RATE_LIMIT_MS) return false;
    chatLastSentAt.set(key, now);
    return true;
  }

  function sendChatMessage(rawText) {
    if (!isChatEnabled()) return false;
    const text = sanitizeChatText(rawText);
    if (!text || !canSendChatNow(state.localUid)) return false;
    if (state.role === 'warmup' || state.role === 'host') {
      return emitChatMessage(state.localUid, state.localName, text, false);
    }
    if (state.role === 'client') {
      if (!clientGameCh || clientGameCh.readyState !== 'open') return false;
      sendToHostGame({ t: 'chat', text });
      return true;
    }
    return false;
  }

  function sendBotChatMessage(botUid, botName, rawText) {
    if (!isChatEnabled()) return false;
    const text = sanitizeChatText(rawText);
    if (!text) return false;
    if (state.role === 'warmup') {
      return emitChatMessage(botUid || 'warmup_bot', botName, text, true);
    }
    if (state.role === 'host') {
      const bot = state.players.get(botUid);
      if (!bot || !bot.isBot || (botName && bot.name !== botName)) return false;
      return emitChatMessage(bot.uid, bot.name, text, true);
    }
    return false;
  }

  function hostRelayChat(peerUid, rawText) {
    if (state.role !== 'host' || !isChatEnabled()) return false;
    const peer = hostPeers.get(peerUid);
    const player = state.players.get(peerUid);
    if (!peer || !peer.joined || !player || player.isBot || !canSendChatNow(peerUid)) return false;
    const text = sanitizeChatText(rawText);
    if (!text) return false;
    return emitChatMessage(peerUid, player.name, text, false);
  }

  function reportWeaponFire() {
    // No-op kept for caller compatibility.
  }

  // ---------- Lobby Sync & Dynamic SBMM Bot Auto-Fill ----------
  function countHumanPlayers() {
    let total = 0;
    for (const player of state.players.values()) {
      if (!player.isBot) total += 1;
    }
    return total;
  }

  function pickBalancedTeamForHuman() {
    let alphaH = 0;
    let bravoH = 0;
    for (const p of state.players.values()) {
      if (p.isBot) continue;
      if (p.team === 'alpha') alphaH++;
      else if (p.team === 'bravo') bravoH++;
    }
    return bravoH < alphaH ? 'bravo' : 'alpha';
  }

  function syncLobbyMetaNow() {
    if (state.role !== 'host' || !state.lobby || !root.DailyBackend) return;
    // Public lobby list reports ONLY human seats so other real players can always join and replace bots!
    const humanCount = countHumanPlayers();
    const maxHumans = state.mode === 'tdm_5v5' ? TDM_MAX_HUMANS : FFA_MAX_HUMANS;
    const count = Math.max(1, Math.min(state.lobby.maxPlayers || maxHumans, humanCount));
    const status = state.phase === 'live' ? 'in_progress' : 'open';
    const mapId = normalizeArenaMapId(state.mapId, false);
    state.lobby.mapId = mapId;
    root.DailyBackend.updateLobby(state.lobby.lobbyId, { playerCount: count, status, mapId }).catch(() => {});
  }

  function reconcileLobbyBots(opts) {
    if (state.role !== 'host') return { added: 0, removed: 0, lobbyTargetSr: state.lobbyTargetSr };
    const options = opts || {};
    const list = Array.from(state.players.values());
    const plan = planLobbyAutoFill(state.mode, list, undefined, {
      idPrefix: state.lobby ? `ai_${state.lobby.lobbyId}` : 'ai_solo'
    });
    state.lobbyTargetSr = plan.lobbyTargetSr;

    let removed = 0;
    for (const uid of plan.removeBotUids) {
      if (state.players.has(uid)) {
        state.players.delete(uid);
        if (root.CombatSystem) root.CombatSystem.removeRemoteAvatar(uid);
        removed++;
      }
    }

    let added = 0;
    for (const spec of plan.addBots) {
      const sp = state.mode === 'tdm_5v5'
        ? pickTdmSpawn(spec.team, arenaLevelData, Array.from(state.players.values()))
        : getSpawnForIndex(Math.floor(Math.random() * Math.max(1, arenaSpawns.length)));
      const rec = ensurePlayerRecord(spec.uid, spec.name, sp.spawnIdx != null ? sp.spawnIdx : state.players.size, {
        isBot: true,
        botType: spec.botType,
        team: spec.team,
        slot: spec.slot,
        skillTier: spec.skillTier,
        skillRating: spec.skillRating,
        level: spec.level,
        prestige: spec.prestige,
        skillProfile: spec.skillProfile,
        camoId: spec.camoId,
        callingCardId: spec.callingCardId,
        clanTag: spec.clanTag,
        sweatFactor: spec.sweatFactor,
        earlyFlex: spec.earlyFlex
      });
      rec.hp = 100;
      rec.alive = true;
      rec.x = sp.x;
      rec.y = sp.y;
      rec.z = sp.z;
      rec.yaw = sp.yaw || 0;
      if (root.CombatSystem) {
        root.CombatSystem.upsertRemoteAvatar(rec.uid, {
          name: rec.name,
          isBot: true,
          botType: rec.botType,
          team: rec.team,
          x: rec.x,
          y: rec.y,
          z: rec.z,
          yaw: rec.yaw,
          hp: 100,
          alive: true,
          slot: rec.slot,
          camoId: rec.camoId,
          callingCardId: rec.callingCardId,
          clanTag: rec.clanTag,
          attachments: rec.attachments,
          snap: true
        });
      }
      added++;
    }

    if ((added > 0 || removed > 0 || options.forceSync) && root.CombatSystem) {
      root.CombatSystem.setWarmupBotsVisible(false);
      root.CombatSystem.syncArenaBots(serializePlayersList(), Boolean(options.resetBrains));
    }
    return { added, removed, lobbyTargetSr: state.lobbyTargetSr };
  }

  function broadcastFullSnapshot() {
    if (state.role !== 'host') return;
    const votePayload = state.mapVote.active
      ? {
          options: state.mapVote.options.slice(),
          votes: Object.assign({}, state.mapVote.votes),
          remainingSec: Math.max(0, state.mapVote.remainingSec)
        }
      : null;
    broadcastGame({
      t: 'snapshot',
      mode: state.mode,
      mapId: state.mapId,
      phase: state.phase,
      round: state.round,
      freezeTimer: state.freezeTimer,
      teamScores: { ...state.teamScores },
      matchElapsedSec: Number(state.matchElapsedSec.toFixed(1)),
      lobbyTargetSr: state.lobbyTargetSr,
      matchWinnerUid: state.matchWinnerUid,
      matchWinnerName: state.matchWinnerName,
      matchWinnerTeam: state.matchWinnerTeam,
      finalKill: state.finalKill,
      players: serializePlayersList(),
      vote: votePayload
    });
  }

  // ---------- Host-Authoritative Match Loop ----------
  function hostStartRoundOrMatch(resetScores) {
    if (state.role !== 'host') return;
    if (roundTimeout) {
      clearTimeout(roundTimeout);
      roundTimeout = null;
    }

    // Always auto-fill lobby with SBMM bots up to target capacity (10 for TDM 5v5, 4 for FFA 4P)
    reconcileLobbyBots({ resetBrains: Boolean(resetScores), forceSync: true });

    if (resetScores) {
      state.round = 1;
      state.matchWinnerUid = null;
      state.matchWinnerName = '';
      state.matchWinnerTeam = '';
      state.teamScores = { alpha: 0, bravo: 0 };
      state.matchElapsedSec = 0;
      resetLocalMatchStats();
      resetMapVoteState();
      for (const [, p] of state.players) {
        p.score = 0;
        p.kills = 0;
        p.deaths = 0;
        p.lastAttackerUid = null;
        p.lastDamagedAtMs = 0;
      }
      if (root.CombatSystem && typeof root.CombatSystem.resetMatchStreaks === 'function') {
        root.CombatSystem.resetMatchStreaks();
      }
    }

    if (root.CombatSystem) {
      root.CombatSystem.setWarmupBotsVisible(false);
      root.CombatSystem.resetAmmo();
    }

    const pools = resolveTdmSpawnPools(arenaLevelData, arenaSpawns);
    let alphaIdx = 0;
    let bravoIdx = 0;
    let ffaIdx = 0;
    const spawnAssignments = {};

    for (const [uid, p] of state.players) {
      p.hp = 100;
      p.alive = true;
      p.lastAttackerUid = null;
      p.lastDamagedAtMs = 0;
      let sp;
      if (state.mode === 'tdm_5v5') {
        const pool = p.team === 'bravo' ? pools.bravo : pools.alpha;
        const idx = p.team === 'bravo' ? (bravoIdx++) : (alphaIdx++);
        p.spawnIdx = idx % Math.max(1, pool.length);
        sp = pool[p.spawnIdx] || getSpawnForIndex(idx);
      } else {
        p.spawnIdx = (ffaIdx++) % Math.max(2, arenaSpawns.length);
        sp = getSpawnForIndex(p.spawnIdx);
      }
      spawnAssignments[uid] = { x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw || 0, spawnIdx: p.spawnIdx };
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw || 0;
      if (uid !== state.localUid && root.CombatSystem) {
        root.CombatSystem.upsertRemoteAvatar(uid, {
          name: p.name,
          isBot: Boolean(p.isBot),
          botType: p.botType,
          team: p.team,
          x: sp.x,
          y: sp.y,
          z: sp.z,
          yaw: p.yaw,
          hp: 100,
          alive: true,
          slot: p.slot,
          snap: true
        });
      }
    }
    if (root.CombatSystem) root.CombatSystem.syncArenaBots(serializePlayersList(), true);

    const mySpawn = spawnAssignments[state.localUid] || getSpawnForIndex(0);
    state.localHp = 100;
    state.localAlive = true;
    state.respawnTimer = 0;
    state.phase = 'live';
    state.freezeTimer = 0;
    state.statusText = state.mode === 'tdm_5v5'
      ? `TEAM DEATHMATCH 5V5 · FIRST TO ${TDM_WIN_KILLS}`
      : state.mode === 'gun_game'
        ? `GUN GAME · ${GUN_GAME_WIN_TIERS}-WEAPON LADDER`
        : `FFA ARENA · FIRST TO ${FFA_WIN_KILLS}`;

    if (state.mode === 'gun_game') {
      for (const pl of state.players.values()) {
        pl.gunTier = 0;
        pl.score = 0;
      }
      applyGunGameLocalWeapon(0);
    }

    if (typeof callbacks.onLocalRespawn === 'function') {
      callbacks.onLocalRespawn(mySpawn, false);
    }

    if (state.mode === 'tdm_5v5') {
      const localRec = state.players.get(state.localUid);
      const teamLabel = localRec && localRec.team === 'bravo' ? 'BRAVO SQUAD' : 'ALPHA SQUAD';
      showBanner('TEAM DEATHMATCH', `${teamLabel} · FIRST TO ${TDM_WIN_KILLS} KILLS`, 2200);
    } else if (state.mode === 'gun_game') {
      showBanner('GUN GAME LIVE', `18-WEAPON LADDER · TIER 1/${GUN_GAME_WIN_TIERS} · MELEE DEMOTES`, 2400);
    } else {
      showBanner('FREE-FOR-ALL LIVE', `FIRST TO ${FFA_WIN_KILLS} KILLS WINS`, 2200);
    }
    if (root.WeaponAudio) root.WeaponAudio.roundHorn(false);

    broadcastGame({
      t: 'round_begin',
      mode: state.mode,
      round: state.round,
      phase: state.phase,
      freezeTimer: 0,
      teamScores: { ...state.teamScores },
      lobbyTargetSr: state.lobbyTargetSr,
      spawns: spawnAssignments,
      players: serializePlayersList()
    });
    syncLobbyMetaNow();
    if (typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'round_start',
        round: state.round,
        mapId: state.mapId,
        mode: state.mode,
        resetScores: Boolean(resetScores)
      });
    }
    emitState();
  }

  // ---------- Warmup / Sandbox Damage ----------
  function applyWarmupDamage(damage, botName, weapon, isHeadshot, opts) {
    const isWarmup = state.role === 'warmup' ||
      ((state.role === 'host' || state.role === 'client') && state.phase === 'warmup');
    if (!isWarmup || !state.localAlive || state.localHp <= 0) return false;
    if (root.DevMode && typeof root.DevMode.isCombatCheatActive === 'function' && root.DevMode.isCombatCheatActive('godMode')) {
      return false;
    }

    const previousHp = state.localHp;
    const rawDmg = Math.max(1, Math.min(260, Math.round(Number(damage) || 0)));
    let cleanDmg = rawDmg;
    if (root.CombatSystem && typeof root.CombatSystem.absorbLocalPlayerDamage === 'function') {
      const armRes = root.CombatSystem.absorbLocalPlayerDamage(rawDmg, opts || {});
      cleanDmg = armRes.hpDamage;
    }
    lastLocalWarmupDamagedMs = Date.now();
    state.lastWarmupAttacker = {
      name: String(botName || 'AI BOT').slice(0, 24),
      weapon: weapon || 'rifle',
      atMs: lastLocalWarmupDamagedMs
    };
    state.localHp = Math.max(0, state.localHp - cleanDmg);
    const killed = state.localHp <= 0;
    if (!killed && previousHp > 35 && state.localHp <= 35 && typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'player_low_health',
        botName: botName || '',
        playerName: state.localName || 'Runner',
        mapId: state.mapId,
        mode: state.mode
      });
    }
    if (killed) {
      state.localAlive = false;
      state.respawnTimer = WARMUP_RESPAWN_SEC;
      if (root.CombatSystem && typeof root.CombatSystem.resetLifeStreak === 'function') {
        root.CombatSystem.resetLifeStreak();
      }
      const attackerName = String(botName || 'AI BOT').slice(0, 24);
      if (root.BotAISystem && typeof root.BotAISystem.recordPlayerDeath === 'function') {
        root.BotAISystem.recordPlayerDeath();
      }
      if (typeof callbacks.onBotEvent === 'function') {
        callbacks.onBotEvent({
          type: 'bot_killed_player',
          botName: attackerName,
          playerName: state.localName || 'Runner',
          weapon: weapon || 'rifle',
          headshot: Boolean(isHeadshot),
          mapId: state.mapId,
          mode: state.mode
        });
      }
      pushKillFeed(attackerName, state.localName || 'Runner', weapon || 'rifle', isHeadshot);
      showBanner('ELIMINATED', (isHeadshot ? 'HEADSHOT BY ' : 'OUTPLAYED BY ') + attackerName.toUpperCase() + ' · RESPAWNING', 1900);
    }

    const localRecord = state.players.get(state.localUid);
    if (localRecord) {
      localRecord.hp = state.localHp;
      localRecord.alive = state.localAlive;
    }
    if (root.CombatSystem) root.CombatSystem.triggerDamageFlash();
    if (typeof callbacks.onLocalDamage === 'function') {
      const localRec = state.players.get(state.localUid);
      let botPos = null;
      if (root.CombatSystem && typeof root.CombatSystem.getAllRemoteAvatars === 'function') {
        const allAv = root.CombatSystem.getAllRemoteAvatars();
        const matchAv = allAv.find((a) => a && a.name === botName);
        if (matchAv && matchAv.group) {
          botPos = { x: matchAv.group.position.x, y: matchAv.group.position.y, z: matchAv.group.position.z, yaw: matchAv.group.rotation.y || 0 };
        }
      }
      callbacks.onLocalDamage({
        attackerUid: botName ? ('warmup_' + botName) : 'warmup_bot',
        attackerName: botName || 'HOLOGRAM',
        attackerTeam: 'bravo',
        attackerLevel: 12,
        attackerPrestige: 0,
        victimUid: state.localUid,
        damage: cleanDmg,
        hp: state.localHp,
        alive: state.localAlive,
        killed,
        slot: weapon || 'rifle',
        headshot: Boolean(isHeadshot),
        killerPos: botPos,
        victimPos: localRec ? { x: localRec.x, y: localRec.y, z: localRec.z, yaw: localRec.yaw || 0 } : null
      });
    }
    emitState();
    return true;
  }

  // ---------- Map Voting ----------
  function pickBotVoteChoice(bot, options, winnerUid) {
    const opts = Array.isArray(options) && options.length ? options : getValidArenaIds().slice(0, 3);
    const engine = root.BotBanterEngine || (typeof require === 'function' ? (() => {
      try { return require('../chat/botBanterEngine.js'); } catch (_) { return null; }
    })() : null);
    if (engine && typeof engine.chooseBotMapVote === 'function') {
      return engine.chooseBotMapVote(bot, opts, state.mapId, {
        winnerUid,
        votes: state.mapVote.votes
      });
    }
    const fresh = opts.filter((id) => id !== state.mapId);
    const pool = fresh.length ? fresh : opts;
    return pool[Math.floor(Math.random() * pool.length) % pool.length];
  }

  function executeBotMapVote(entry) {
    if (!entry || entry.voted) return;
    if (state.role !== 'host' || state.phase !== 'match_over' || !state.mapVote.active) return;
    const bot = state.players.get(entry.botUid);
    if (!bot || !bot.isBot) return;
    entry.voted = true;
    const chosenMapId = pickBotVoteChoice(bot, state.mapVote.options, entry.winnerUid);
    if (!state.mapVote.options.includes(chosenMapId)) return;
    hostRecordMapVote(bot.uid, chosenMapId);
    if (typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'map_vote_cast',
        voterUid: bot.uid,
        voterName: bot.name,
        voterIsBot: true,
        botUid: bot.uid,
        botName: bot.name,
        botType: bot.botType,
        mapId: chosenMapId,
        options: state.mapVote.options.slice(),
        votes: { ...state.mapVote.votes }
      });
    }
  }

  function scheduleBotMapVotes(winnerUid) {
    clearBotVoteTimers();
    if (state.role !== 'host' || state.phase !== 'match_over' || !state.mapVote.active) return;
    const bots = Array.from(state.players.values()).filter((p) => p && p.isBot);
    if (!bots.length) return;
    for (let i = bots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bots[i];
      bots[i] = bots[j];
      bots[j] = tmp;
    }
    // Cap active bot voters to 4 so chat & tally updates feel snappy
    bots.slice(0, 4).forEach((bot, idx) => {
      const entry = {
        botUid: bot.uid,
        botName: bot.name,
        botType: bot.botType,
        winnerUid,
        voted: false,
        timerId: null
      };
      const delayMs = Math.round(1350 + idx * 1250 + Math.random() * 650);
      entry.timerId = setTimeout(() => {
        executeBotMapVote(entry);
      }, delayMs);
      botVoteTimers.push(entry.timerId);
      pendingBotVotes.push(entry);
    });
  }

  function acceleratePendingBotVotes() {
    const remaining = pendingBotVotes.filter((e) => e && !e.voted);
    if (!remaining.length) return;
    for (const id of botVoteTimers) clearTimeout(id);
    botVoteTimers = [];
    remaining.forEach((entry, idx) => {
      const fastDelayMs = Math.round(480 + idx * 380 + Math.random() * 200);
      entry.timerId = setTimeout(() => {
        executeBotMapVote(entry);
      }, fastDelayMs);
      botVoteTimers.push(entry.timerId);
    });
  }

  function hostBeginMapVote(winnerUid, winnerName, winnerTeam) {
    clearBotVoteTimers();
    const options = (root.ArenaCatalog && typeof root.ArenaCatalog.pickVoteOptions === 'function')
      ? root.ArenaCatalog.pickVoteOptions(state.mapId, Math.random, state.mode)
      : [
          ...getValidArenaIds().filter((id) => id !== state.mapId).slice(0, 2),
          normalizeArenaMapId(state.mapId, false)
        ];
    state.phase = 'match_over';
    state.matchWinnerUid = winnerUid;
    state.matchWinnerName = winnerName;
    state.matchWinnerTeam = winnerTeam || '';
    state.mapVote = {
      active: true,
      options: options.slice(),
      votes: {},
      remainingSec: MAP_VOTE_DURATION_SEC,
      resolvedMapId: null
    };
    broadcastGame({
      t: 'match_over',
      winnerUid,
      winnerName,
      winnerTeam: state.matchWinnerTeam,
      mode: state.mode,
      teamScores: { ...state.teamScores },
      finalKill: state.finalKill,
      vote: {
        options: state.mapVote.options.slice(),
        votes: {},
        remainingSec: MAP_VOTE_DURATION_SEC
      },
      players: serializePlayersList()
    });
    handleMatchOverLocally(winnerUid, winnerName, state.mapVote, state.matchWinnerTeam, state.finalKill);
    if (typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'match_over',
        winnerUid,
        winnerName,
        winnerTeam: state.matchWinnerTeam,
        mapId: state.mapId,
        mode: state.mode,
        options: state.mapVote.options.slice(),
        players: serializePlayersList()
      });
    }
    scheduleBotMapVotes(winnerUid);
  }

  function hostRecordMapVote(voterUid, mapId) {
    if (state.role !== 'host' || state.phase !== 'match_over' || !state.mapVote.active) return;
    if (!state.mapVote.options.includes(mapId)) return;
    state.mapVote.votes[voterUid] = mapId;

    const voter = state.players.get(voterUid);
    const isBotVoter = Boolean(voter && voter.isBot);
    if (isBotVoter) {
      const pending = pendingBotVotes.find((e) => e && e.botUid === voterUid);
      if (pending) pending.voted = true;
    } else if (typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'map_vote_cast',
        voterUid,
        voterName: (voter && voter.name) || state.localName || 'Player',
        voterIsBot: false,
        mapId,
        options: state.mapVote.options.slice(),
        votes: { ...state.mapVote.votes }
      });
    }

    const humanUids = Array.from(state.players.values())
      .filter((p) => !p.isBot)
      .map((p) => p.uid);
    const pendingBotsLeft = pendingBotVotes.some((e) => e && !e.voted);
    const allHumansVoted = humanUids.length > 0 && humanUids.every((uid) => Boolean(state.mapVote.votes[uid]));

    if (allHumansVoted && !pendingBotsLeft) {
      if (state.mapVote.remainingSec > 2.2) state.mapVote.remainingSec = 2.2;
    } else if (allHumansVoted && pendingBotsLeft) {
      if (!isBotVoter) acceleratePendingBotVotes();
      if (state.mapVote.remainingSec > 3.8) state.mapVote.remainingSec = 3.8;
    }

    broadcastGame({
      t: 'vote_update',
      options: state.mapVote.options.slice(),
      votes: { ...state.mapVote.votes },
      remainingSec: state.mapVote.remainingSec
    });
    emitState();
  }

  function hostFinalizeMapVote(forcedMapId) {
    if (state.role !== 'host') return;
    const tally = computeVoteTally(state.mapVote.options, state.mapVote.votes, state.mapId);
    const nextMapId = forcedMapId && getValidArenaIds().includes(forcedMapId)
      ? forcedMapId
      : tally.winnerMapId;
    state.mapId = nextMapId;
    if (state.lobby) state.lobby.mapId = nextMapId;
    resetMapVoteState();

    broadcastGame({
      t: 'map_change',
      mapId: nextMapId
    });
    if (typeof callbacks.onMapChange === 'function') {
      callbacks.onMapChange(nextMapId);
    }
    syncLobbyMetaNow();
    setTimeout(() => {
      if (state.role === 'host') {
        hostStartRoundOrMatch(true);
      }
    }, 120);
  }

  function castMapVote(mapId) {
    const cleanId = normalizeArenaMapId(mapId, false);
    if (state.role === 'warmup') {
      state.mapId = cleanId;
      if (typeof callbacks.onMapChange === 'function') callbacks.onMapChange(cleanId);
      emitState();
      return;
    }
    if (state.phase !== 'match_over' || !state.mapVote.active) return;
    if (!state.mapVote.options.includes(cleanId)) return;
    if (state.role === 'host') {
      hostRecordMapVote(state.localUid, cleanId);
    } else if (state.role === 'client') {
      state.mapVote.votes[state.localUid] = cleanId;
      sendToHostGame({ t: 'map_vote', mapId: cleanId });
      emitState();
    }
  }

  // ---------- Host Damage, Scoring, Respawns & Spawn-Flip ----------
  function canBotDamageTarget(role, phase, botUid, attacker, victim) {
    if (role !== 'host' || phase !== 'live') return false;
    if (!attacker || !attacker.isBot || !victim || !victim.alive) return false;
    if (attacker.uid !== botUid || botUid === victim.uid) return false;
    if (state.mode === 'tdm_5v5' && attacker.team && victim.team && attacker.team === victim.team) return false;
    return true;
  }

  const pendingRespawnTimers = new Map();

  function clearPendingRespawnTimer(uid) {
    const t = pendingRespawnTimers.get(uid);
    if (t) {
      clearTimeout(t);
      pendingRespawnTimers.delete(uid);
    }
  }

  function clearAllPendingRespawnTimers() {
    for (const t of pendingRespawnTimers.values()) {
      clearTimeout(t);
    }
    pendingRespawnTimers.clear();
  }

  function hostRespawnPlayerNow(victimUid) {
    clearPendingRespawnTimer(victimUid);
    if (state.role !== 'host' || state.phase !== 'live') return false;
    const v = state.players.get(victimUid);
    if (!v || v.alive) return false;
    v.hp = 100;
    v.armor = 100;
    v.alive = true;
    v.killedAtMs = 0;
    v.lastAttackerUid = null;
    v.lastDamagedAtMs = 0;

    let sp;
    if (state.mode === 'tdm_5v5') {
      sp = pickTdmSpawn(v.team, arenaLevelData, Array.from(state.players.values()));
      v.spawnIdx = sp.spawnIdx || 0;
    } else {
      v.spawnIdx = Math.floor(Math.random() * Math.max(1, arenaSpawns.length));
      sp = getSpawnForIndex(v.spawnIdx);
    }
    v.x = sp.x;
    v.y = sp.y;
    v.z = sp.z;
    v.yaw = sp.yaw || 0;

    broadcastGame({
      t: 'respawn_player',
      uid: victimUid,
      spawnIdx: v.spawnIdx,
      spawnPos: { x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw || 0 },
      players: serializePlayersList()
    });
    if (victimUid === state.localUid) {
      state.localHp = 100;
      state.localAlive = true;
      state.respawnTimer = 0;
      if (root.CombatSystem && typeof root.CombatSystem.resetLifeEquipmentAndArmor === 'function') {
        root.CombatSystem.resetLifeEquipmentAndArmor();
      }
      if (typeof callbacks.onLocalRespawn === 'function') callbacks.onLocalRespawn(sp, false);
      if (sp.flipped) {
        showBanner('SPAWNS FLIPPED', 'ENGAGING FROM OPPOSITE SIDE', 1500);
      }
    } else if (root.CombatSystem) {
      root.CombatSystem.upsertRemoteAvatar(victimUid, {
        isBot: Boolean(v.isBot),
        botType: v.botType,
        team: v.team,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw || 0,
        hp: 100,
        armor: 100,
        alive: true,
        slot: v.slot,
        snap: true
      });
    }
    if (v.isBot && root.CombatSystem) root.CombatSystem.syncArenaBots(serializePlayersList());
    emitState();
    return true;
  }

  function hostScheduleRespawn(victimUid) {
    clearPendingRespawnTimer(victimUid);
    const v = state.players.get(victimUid);
    if (v) v.killedAtMs = Date.now();
    const delaySec = state.mode === 'tdm_5v5' ? TDM_RESPAWN_SEC : FFA_RESPAWN_SEC;
    const timer = setTimeout(() => {
      pendingRespawnTimers.delete(victimUid);
      hostRespawnPlayerNow(victimUid);
    }, Math.round(delaySec * 1000));
    pendingRespawnTimers.set(victimUid, timer);
  }

  function requestImmediateRespawn() {
    if (state.localAlive) return false;
    const isWarmup = state.role === 'warmup' || state.phase === 'warmup';
    if (isWarmup) {
      state.respawnTimer = 0.01;
      emitState();
      return true;
    }
    if (state.phase !== 'live') return false;
    if (state.role === 'host') {
      const v = state.players.get(state.localUid);
      if (v && v.killedAtMs && (Date.now() - v.killedAtMs) < MIN_KILLCAM_SKIP_MS) return false;
      return hostRespawnPlayerNow(state.localUid);
    }
    if (state.role === 'client') {
      sendToHostGame({ t: 'skip_killcam' });
      return true;
    }
    return false;
  }

  function hostAdvanceAfterKill(roundWinnerUid, victimUid, killInfo) {
    const roundWinner = roundWinnerUid ? state.players.get(roundWinnerUid) : null;
    if (state.mode === 'tdm_5v5') {
      const alphaScore = state.teamScores.alpha || 0;
      const bravoScore = state.teamScores.bravo || 0;
      if (alphaScore >= TDM_WIN_KILLS || bravoScore >= TDM_WIN_KILLS) {
        const winTeam = alphaScore >= TDM_WIN_KILLS ? 'alpha' : 'bravo';
        state.finalKill = killInfo || state.finalKill;
        const winLabel = winTeam === 'alpha' ? 'ALPHA SQUAD' : 'BRAVO SQUAD';
        hostBeginMapVote(roundWinner ? roundWinner.uid : ('team_' + winTeam), winLabel, winTeam);
        return;
      }
      hostScheduleRespawn(victimUid);
      return;
    }

    if (state.mode === 'gun_game') {
      if (roundWinner && (roundWinner.gunTier || 0) >= GUN_GAME_WIN_TIERS) {
        state.finalKill = killInfo || state.finalKill;
        hostBeginMapVote(roundWinner.uid, roundWinner.name, '');
      } else {
        hostScheduleRespawn(victimUid);
      }
      return;
    }

    // FFA 4P: first to 15 kills
    const ffaEval = root.CombatSystem
      ? root.CombatSystem.evaluateFfaScoreboard(Object.fromEntries(state.players), FFA_WIN_KILLS)
      : { isMatchOver: Boolean(roundWinner && roundWinner.kills >= FFA_WIN_KILLS) };
    if (ffaEval.isMatchOver && roundWinner) {
      state.finalKill = killInfo || state.finalKill;
      hostBeginMapVote(roundWinner.uid, roundWinner.name, '');
    } else {
      hostScheduleRespawn(victimUid);
    }
  }

  function hostResolveDamage(attackerUid, victimUid, damage, slot, isHeadshot, allowSelf, hitMeta) {
    if (state.role !== 'host' || state.phase !== 'live') return;
    const attacker = state.players.get(attackerUid);
    const victim = state.players.get(victimUid);
    if (!victim || !victim.alive) return;
    if (!allowSelf && (!attacker || attackerUid === victimUid)) return;
    // No friendly fire in Team Deathmatch 5v5
    if (state.mode === 'tdm_5v5' && attacker && attackerUid !== victimUid && attacker.team && victim.team && attacker.team === victim.team) {
      return;
    }
    // Katana deflect reflection for local host player
    if (victimUid === state.localUid &&
        root.CombatSystem && typeof root.CombatSystem.isLocalKatanaDeflecting === 'function' && root.CombatSystem.isLocalKatanaDeflecting()) {
      root.CombatSystem.tryInterceptDeflect(null, null, null, null);
      return;
    }

    const meta = (hitMeta && typeof hitMeta === 'object') ? hitMeta : {};
    const rawDmg = Math.max(1, Math.min(260, Math.round(Number(damage) || 0)));
    let cleanDmg = rawDmg;
    let hitArmor = false;
    let armorCracked = false;
    const isExplosiveHit = Boolean(meta.isExplosive || slot === 'frag' || slot === 'semtex' || slot === 'c4' || slot === 'thermite' || slot === 'claymore' || slot === 'rpg' || slot === 'grenadelauncher');
    const bypassArmor = slot === 'throwing_knife';
    if (victimUid === state.localUid) {
      if (root.CombatSystem && typeof root.CombatSystem.absorbLocalPlayerDamage === 'function') {
        const armRes = root.CombatSystem.absorbLocalPlayerDamage(rawDmg, { isExplosive: isExplosiveHit, bypassArmor });
        cleanDmg = armRes.hpDamage;
        hitArmor = armRes.hitArmor;
        armorCracked = armRes.armorCracked;
      }
    } else {
      if (!Number.isFinite(victim.armor)) victim.armor = 100;
      if (victim.armor > 0 && !bypassArmor && root.EquipmentSystem && typeof root.EquipmentSystem.computeArmorDamage === 'function') {
        const armRes = root.EquipmentSystem.computeArmorDamage(rawDmg, victim.armor, victim.hp, {});
        victim.armor = armRes.armor;
        cleanDmg = armRes.hpDamage;
        hitArmor = armRes.hitArmor;
        armorCracked = armRes.armorCracked;
      }
      if (root.CombatSystem && typeof root.CombatSystem.upsertRemoteAvatar === 'function') {
        root.CombatSystem.upsertRemoteAvatar(victimUid, { armor: Math.round(victim.armor || 0) });
      }
      if (attackerUid === state.localUid && hitArmor && root.CombatSystem && typeof root.CombatSystem.triggerHitmarker === 'function') {
        root.CombatSystem.triggerHitmarker(Boolean(isHeadshot), victim.hp - cleanDmg <= 0, { hitArmor, armorCracked });
      }
    }

    const now = Date.now();
    victim.lastDamagedAtMs = now;
    if (attacker && attackerUid !== victimUid) {
      victim.lastAttackerUid = attackerUid;
      victim.lastAttackerName = attacker.name;
      victim.lastAttackerSlot = slot || 'rifle';
    }

    const previousHp = victim.hp;
    victim.hp = Math.max(0, victim.hp - cleanDmg);
    const killed = victim.hp <= 0;
    if (killed && victimUid !== state.localUid) {
      if (root.EquipmentSystem && typeof root.EquipmentSystem.spawnEnemyDeathDrops === 'function') {
        root.EquipmentSystem.spawnEnemyDeathDrops({ x: victim.x || 0, y: victim.y || 0, z: victim.z || 0 }, { armorEnabled: true });
      }
      if (attackerUid === state.localUid && root.CombatSystem && typeof root.CombatSystem.hasPerk === 'function' && root.CombatSystem.hasPerk('quick_fix')) {
        healLocalPlayer(45);
      }
    }
    let killInfo = null;

    // Compute authentic CoD Kill Badge context on lethal elimination
    let killDist = Number.isFinite(Number(meta.distance)) && Number(meta.distance) > 0 ? Number(meta.distance) : 0;
    if (!killDist && attacker && victim) {
      killDist = Math.hypot((attacker.x || 0) - (victim.x || 0), (attacker.y || 0) - (victim.y || 0), (attacker.z || 0) - (victim.z || 0));
    }
    const oneShot = Boolean(killed && previousHp >= 95 && !meta.isScorestreakKill);
    let isFirstBlood = false;
    let isAvenger = false;
    let isRevenge = false;
    let isBuzzkill = false;
    let isComeback = false;
    let isSurvivor = false;

    if (killed) {
      const victimPrevStreak = Number(victim.currentStreak) || 0;
      const victimRecentTeamKill = Boolean(
        state.mode === 'tdm_5v5' &&
        attacker &&
        attacker.team &&
        victim.lastKillVictimTeam === attacker.team &&
        victim.lastKillAtMs > 0 &&
        (now - victim.lastKillAtMs) <= 5500
      );

      victim.alive = false;
      victim.deaths += 1;
      victim.currentStreak = 0;
      victim.deathsSinceLastKill = (Number(victim.deathsSinceLastKill) || 0) + 1;
      if (attacker && attackerUid !== victimUid) {
        victim.lastKilledByUid = attackerUid;

        isFirstBlood = !state.matchFirstBloodAwarded;
        state.matchFirstBloodAwarded = true;
        isAvenger = victimRecentTeamKill;
        isRevenge = Boolean(attacker.lastKilledByUid && attacker.lastKilledByUid === victimUid);
        isBuzzkill = victimPrevStreak >= 3;
        isComeback = (Number(attacker.deathsSinceLastKill) || 0) >= 2;
        isSurvivor = attacker.hp > 0 && attacker.hp <= 30;

        attacker.kills += 1;
        if (state.mode === 'gun_game') {
          const rawSlot = String(slot || '').toLowerCase();
          const isHumiliationMelee = (rawSlot === 'knife' || rawSlot === 'melee') && (attacker.gunTier || 0) < (GUN_GAME_WIN_TIERS - 1);
          if (isHumiliationMelee && victim && (victim.gunTier || 0) > 0) {
            victim.gunTier = Math.max(0, (victim.gunTier || 0) - 1);
            victim.score = victim.gunTier;
            if (victim.uid === state.localUid) {
              applyGunGameLocalWeapon(victim.gunTier);
              showBanner('HUMILIATED!', `DEMOTED TO TIER ${victim.gunTier + 1}/${GUN_GAME_WIN_TIERS}`, 1800);
            }
          }
          attacker.gunTier = (attacker.gunTier || 0) + 1;
          attacker.score = attacker.gunTier;
          if (attacker.uid === state.localUid && attacker.gunTier < GUN_GAME_WIN_TIERS) {
            applyGunGameLocalWeapon(attacker.gunTier);
            const nextId = GUN_GAME_LADDER[attacker.gunTier];
            const nextLabel = KILLFEED_WEAPON_NAMES[nextId] || nextId.toUpperCase();
            showBanner(`TIER ${attacker.gunTier + 1} / ${GUN_GAME_WIN_TIERS}`, `NEXT WEAPON: ${nextLabel}`, 1400);
          }
        } else {
          attacker.score = attacker.kills;
        }
        attacker.currentStreak = (Number(attacker.currentStreak) || 0) + 1;
        attacker.deathsSinceLastKill = 0;
        attacker.lastKillVictimTeam = victim.team || '';
        attacker.lastKillAtMs = now;
        if (isRevenge) attacker.lastKilledByUid = null;

        if (state.mode === 'tdm_5v5' && (attacker.team === 'alpha' || attacker.team === 'bravo')) {
          state.teamScores[attacker.team] = (state.teamScores[attacker.team] || 0) + 1;
        }
        const localEquip = (attacker.uid === state.localUid && root.CombatSystem && typeof root.CombatSystem.getLocalEquippedBuild === 'function')
          ? root.CombatSystem.getLocalEquippedBuild()
          : null;
        const killerCamoId = (localEquip && localEquip.camoId) || attacker.camoId || 'factory';
        const killerAttachments = (localEquip && localEquip.attachments) || attacker.attachments || null;
        const killerCallingCardId = attacker.callingCardId || (attacker.isBot ? 'cc_tactical_grid' : 'cc_velocity_prime');
        const killerClanTag = attacker.clanTag || (attacker.isBot ? '' : 'VELO');

        killInfo = {
          killerUid: attacker.uid,
          killerName: attacker.name,
          killerTeam: attacker.team || '',
          killerLevel: Number(attacker.level) || 1,
          killerPrestige: Number(attacker.prestige) || 0,
          killerCamoId,
          killerCallingCardId,
          killerClanTag,
          killerAttachments,
          killerPos: { x: attacker.x || 0, y: attacker.y || 0, z: attacker.z || 0, yaw: attacker.yaw || 0 },
          victimUid,
          victimName: victim.name,
          victimPos: { x: victim.x || 0, y: victim.y || 0, z: victim.z || 0, yaw: victim.yaw || 0 },
          slot: slot || 'rifle',
          weapon: KILLFEED_WEAPON_NAMES[String(slot || 'rifle').toLowerCase()] || String(slot || 'RIFLE').toUpperCase(),
          headshot: Boolean(isHeadshot),
          distance: Number(killDist.toFixed(1)),
          damage: cleanDmg,
          team: attacker.team || ''
        };
      }
      if (root.BotAISystem && attacker) {
        if (!attacker.isBot && victim.isBot && typeof root.BotAISystem.recordPlayerKill === 'function') {
          root.BotAISystem.recordPlayerKill();
        } else if (attacker.isBot && !victim.isBot && typeof root.BotAISystem.recordPlayerDeath === 'function') {
          root.BotAISystem.recordPlayerDeath();
        }
      }
    }

    const attackerLocalBuild = (attacker && attacker.uid === state.localUid && root.CombatSystem && typeof root.CombatSystem.getLocalEquippedBuild === 'function')
      ? root.CombatSystem.getLocalEquippedBuild()
      : null;
    const resolvedAttackerCamoId = (attackerLocalBuild && attackerLocalBuild.camoId) || (attacker && attacker.camoId) || 'factory';
    const resolvedAttackerAttachments = (attackerLocalBuild && attackerLocalBuild.attachments) || (attacker && attacker.attachments) || null;
    const resolvedAttackerCallingCardId = (attacker && attacker.callingCardId) || 'cc_tactical_grid';
    const resolvedAttackerClanTag = (attacker && attacker.clanTag) || '';

    const dmgPacket = {
      t: 'damage_event',
      attackerUid: attacker ? attacker.uid : 'env',
      attackerName: attacker ? attacker.name : 'HAZARD',
      attackerTeam: attacker ? (attacker.team || '') : '',
      attackerLevel: attacker ? (Number(attacker.level) || 1) : 1,
      attackerPrestige: attacker ? (Number(attacker.prestige) || 0) : 0,
      attackerCamoId: resolvedAttackerCamoId,
      attackerCallingCardId: resolvedAttackerCallingCardId,
      attackerClanTag: resolvedAttackerClanTag,
      attackerAttachments: resolvedAttackerAttachments,
      killerPos: attacker ? { x: attacker.x, y: attacker.y, z: attacker.z, yaw: attacker.yaw || 0 } : null,
      victimPos: { x: victim.x, y: victim.y, z: victim.z, yaw: victim.yaw || 0 },
      victimUid,
      victimName: victim.name,
      damage: cleanDmg,
      hp: Math.round(victim.hp),
      alive: victim.alive,
      killed,
      slot: slot || 'rifle',
      headshot: Boolean(isHeadshot),
      distance: Number(killDist.toFixed(1)),
      oneShot,
      isFirstBlood,
      isAvenger,
      isRevenge,
      isBuzzkill,
      isComeback,
      isSurvivor,
      isDashKill: Boolean(meta.isDashKill),
      isDeflectKill: Boolean(meta.isDeflectKill),
      isScorestreakKill: Boolean(meta.isScorestreakKill),
      attackerIsBot: Boolean(attacker && attacker.isBot),
      victimIsBot: Boolean(victim.isBot),
      teamScores: { ...state.teamScores },
      players: serializePlayersList()
    };
    broadcastGame(dmgPacket);
    applyDamageEventLocally(dmgPacket, true);

    if (!killed && !victim.isBot && previousHp > 35 && victim.hp <= 35 && typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'player_low_health',
        botUid: attacker && attacker.isBot ? attacker.uid : null,
        botName: attacker && attacker.isBot ? attacker.name : '',
        botType: attacker && attacker.isBot ? attacker.botType : null,
        playerName: victim.name,
        mapId: state.mapId,
        mode: state.mode
      });
    }
    if (killed && attacker && typeof callbacks.onBotEvent === 'function') {
      if (!attacker.isBot && attacker.kills >= 3 && attacker.kills % 3 === 0) {
        callbacks.onBotEvent({
          type: 'player_kill_streak',
          playerName: attacker.name,
          totalKills: attacker.kills,
          mapId: state.mapId,
          mode: state.mode
        });
      }
      if (attacker.isBot && !victim.isBot) {
        callbacks.onBotEvent({
          type: 'bot_killed_player',
          botUid: attacker.uid,
          botName: attacker.name,
          botType: attacker.botType,
          attackerUid: attacker.uid,
          victimUid: victim.uid,
          playerName: victim.name,
          weapon: slot || 'rifle',
          headshot: Boolean(isHeadshot),
          mapId: state.mapId,
          mode: state.mode
        });
      } else if (!attacker.isBot && victim.isBot) {
        callbacks.onBotEvent({
          type: 'player_killed_bot',
          botUid: victim.uid,
          botName: victim.name,
          botType: victim.botType,
          attackerUid: attacker.uid,
          victimUid: victim.uid,
          playerName: attacker.name,
          weapon: slot || 'rifle',
          headshot: Boolean(isHeadshot),
          mapId: state.mapId,
          mode: state.mode
        });
      } else if (attacker.isBot && victim.isBot) {
        callbacks.onBotEvent({
          type: 'bot_killed_bot',
          botUid: attacker.uid,
          botName: attacker.name,
          botType: attacker.botType,
          attackerUid: attacker.uid,
          victimUid: victim.uid,
          victimName: victim.name,
          killerName: attacker.name,
          weapon: slot || 'rifle',
          camoId: resolvedAttackerCamoId,
          headshot: Boolean(isHeadshot),
          mapId: state.mapId,
          mode: state.mode
        });
      }

      // Rare / Mastery camo callout trigger for BO2 lobby reactions
      const BC = getBotCosmeticsModule();
      const camoMeta = BC && typeof BC.getCamoMeta === 'function' ? BC.getCamoMeta(resolvedAttackerCamoId) : null;
      if (camoMeta && (camoMeta.tier === 'mastery' || camoMeta.tier === 'signature')) {
        callbacks.onBotEvent({
          type: 'camo_flex',
          attackerUid: attacker.uid,
          attackerName: attacker.name,
          victimUid: victim.uid,
          victimName: victim.name,
          camoId: resolvedAttackerCamoId,
          camoName: camoMeta.name,
          weapon: slot || 'rifle',
          mapId: state.mapId,
          mode: state.mode
        });
      }

      // Close-match tension callout (TDM >= 26 within 3, or FFA >= 13)
      const isCloseTdm = state.mode === 'tdm_5v5' &&
        Math.max(state.teamScores.alpha || 0, state.teamScores.bravo || 0) >= (TDM_WIN_KILLS - 4) &&
        Math.max(state.teamScores.alpha || 0, state.teamScores.bravo || 0) < TDM_WIN_KILLS &&
        Math.abs((state.teamScores.alpha || 0) - (state.teamScores.bravo || 0)) <= 4;
      const isCloseFfa = state.mode !== 'tdm_5v5' && attacker.kills >= (FFA_WIN_KILLS - 2) && attacker.kills < FFA_WIN_KILLS;
      if ((isCloseTdm || isCloseFfa) && !state._closeMatchEmitted) {
        state._closeMatchEmitted = true;
        callbacks.onBotEvent({
          type: 'close_match',
          alphaScore: state.teamScores.alpha || 0,
          bravoScore: state.teamScores.bravo || 0,
          leaderName: attacker.name,
          leaderKills: attacker.kills,
          mapId: state.mapId,
          mode: state.mode
        });
      }
    }
    if (killed && victim.isBot && root.CombatSystem && typeof root.CombatSystem.syncArenaBots === 'function') {
      root.CombatSystem.syncArenaBots(serializePlayersList());
    }

    if (!killed) return;
    hostAdvanceAfterKill(attackerUid, victimUid, killInfo);
  }

  function hostResolveVoidFall(victimUid) {
    if (state.role !== 'host' || state.phase !== 'live') return;
    const victim = state.players.get(victimUid);
    if (!victim || !victim.alive) return;

    const now = Date.now();
    const recentAttacker = (victim.lastAttackerUid && (now - (victim.lastDamagedAtMs || 0)) <= VOID_ASSIST_WINDOW_MS)
      ? state.players.get(victim.lastAttackerUid)
      : null;

    victim.hp = 0;
    victim.alive = false;
    victim.deaths += 1;

    let creditUid = null;
    let creditName = 'VOID';
    let creditSlot = 'void';
    let attackerIsBot = false;
    let killInfo = null;

    if (recentAttacker && recentAttacker.uid !== victimUid) {
      creditUid = recentAttacker.uid;
      creditName = recentAttacker.name;
      creditSlot = victim.lastAttackerSlot || 'void';
      attackerIsBot = Boolean(recentAttacker.isBot);
      recentAttacker.kills += 1;
      recentAttacker.score = recentAttacker.kills;
      if (state.mode === 'tdm_5v5' && (recentAttacker.team === 'alpha' || recentAttacker.team === 'bravo')) {
        state.teamScores[recentAttacker.team] = (state.teamScores[recentAttacker.team] || 0) + 1;
      }
      killInfo = {
        killerUid: recentAttacker.uid,
        killerName: recentAttacker.name,
        victimName: victim.name,
        weapon: 'VOID',
        headshot: false,
        team: recentAttacker.team || ''
      };
    }

    const dmgPacket = {
      t: 'damage_event',
      attackerUid: recentAttacker ? recentAttacker.uid : 'void',
      attackerName: creditName,
      attackerTeam: recentAttacker ? (recentAttacker.team || '') : '',
      victimUid,
      victimName: victim.name,
      damage: 100,
      hp: 0,
      alive: false,
      killed: true,
      slot: creditSlot,
      headshot: false,
      attackerIsBot,
      victimIsBot: Boolean(victim.isBot),
      teamScores: { ...state.teamScores },
      players: serializePlayersList()
    };
    broadcastGame(dmgPacket);
    applyDamageEventLocally(dmgPacket, true);
    if (typeof callbacks.onBotEvent === 'function') {
      callbacks.onBotEvent({
        type: 'void_fall',
        victimUid,
        victimName: victim.name,
        victimIsBot: Boolean(victim.isBot),
        attackerUid: recentAttacker ? recentAttacker.uid : null,
        attackerName: recentAttacker ? recentAttacker.name : '',
        attackerIsBot: Boolean(recentAttacker && recentAttacker.isBot),
        mapId: state.mapId,
        mode: state.mode
      });
    }
    if (victim.isBot && root.CombatSystem && typeof root.CombatSystem.syncArenaBots === 'function') {
      root.CombatSystem.syncArenaBots(serializePlayersList());
    }
    hostAdvanceAfterKill(creditUid, victimUid, killInfo);
  }

  function reportVoidFall() {
    if (state.role === 'none') return false;
    if (!state.localAlive) return true;
    const isWarmup = state.role === 'warmup' || state.phase === 'warmup';
    if (isWarmup) {
      const now = Date.now();
      const recent = state.lastWarmupAttacker && (now - state.lastWarmupAttacker.atMs <= VOID_ASSIST_WINDOW_MS)
        ? state.lastWarmupAttacker
        : null;
      state.localHp = 0;
      state.localAlive = false;
      state.respawnTimer = WARMUP_RESPAWN_SEC;
      const localRecord = state.players.get(state.localUid);
      if (localRecord) { localRecord.hp = 0; localRecord.alive = false; }
      pushKillFeed(recent ? recent.name : 'VOID', state.localName || 'Runner', 'void', false);
      showBanner('VOID ELIMINATION', recent ? `KNOCKED OFF BY ${recent.name.toUpperCase()} · RESPAWNING` : 'FELL INTO THE ABYSS · RESPAWNING', 1700);
      if (root.CombatSystem) root.CombatSystem.triggerDamageFlash();
      emitState();
      return true;
    }
    if (state.phase !== 'live') return false;
    if (state.role === 'host') {
      hostResolveVoidFall(state.localUid);
      return true;
    }
    if (state.role === 'client') {
      state.localHp = 0;
      state.localAlive = false;
      sendToHostGame({ t: 'void_fall' });
      emitState();
      return true;
    }
    return false;
  }

  function applyDamageEventLocally(pkt, skipPlayersSnapshot) {
    if (!skipPlayersSnapshot && Array.isArray(pkt.players)) {
      applyPlayersSnapshot(pkt.players);
    }
    if (pkt.teamScores && typeof pkt.teamScores === 'object') {
      state.teamScores.alpha = Number(pkt.teamScores.alpha) || 0;
      state.teamScores.bravo = Number(pkt.teamScores.bravo) || 0;
    }

    const CS = getCareerModule();

    if (pkt.victimUid === state.localUid) {
      state.localHp = pkt.hp;
      state.localAlive = pkt.alive;
      if (pkt.killed) {
        state.localMatchStats.deaths += 1;
        state.localMatchStats.currentStreak = 0;
        if (CS && typeof CS.recordLiveDeathDelta === 'function') {
          const stats = getLocalCareerStatsObj();
          const nextStats = CS.recordLiveDeathDelta(stats);
          root.activeCareerStats = CS.saveLocal(nextStats);
          const localRec = state.players.get(state.localUid);
          if (localRec && root.activeCareerStats) {
            localRec.skillRating = root.activeCareerStats.skillRating;
          }
          scheduleCloudCareerStatsSave(false);
          if (root.CombatRecordUI && typeof root.CombatRecordUI.refreshMenuRankBadge === 'function') {
            root.CombatRecordUI.refreshMenuRankBadge();
          }
        }
        if (root.CombatSystem && typeof root.CombatSystem.resetLifeStreak === 'function') {
          root.CombatSystem.resetLifeStreak();
        }
        state.respawnTimer = state.mode === 'tdm_5v5' ? TDM_RESPAWN_SEC : FFA_RESPAWN_SEC;
      }
      if (root.CombatSystem) root.CombatSystem.triggerDamageFlash();
      if (typeof callbacks.onLocalDamage === 'function') {
        callbacks.onLocalDamage(pkt);
      }
    } else if (root.CombatSystem) {
      root.CombatSystem.upsertRemoteAvatar(pkt.victimUid, {
        hp: pkt.hp,
        alive: pkt.alive
      });
    }

    if (pkt.attackerUid === state.localUid && pkt.killed && pkt.victimUid !== state.localUid) {
      state.localMatchStats.kills += 1;
      if (pkt.headshot) state.localMatchStats.headshots += 1;
      state.localMatchStats.currentStreak += 1;
      if (state.localMatchStats.currentStreak > state.localMatchStats.bestStreak) {
        state.localMatchStats.bestStreak = state.localMatchStats.currentStreak;
      }

      // 1. Evaluate Call of Duty Kill Badges & route to Camo Challenges + StatTrak first
      let richKillEv = null;
      if (root.CombatSystem) {
        root.CombatSystem.triggerHitmarker(pkt.headshot, true);
        if (typeof root.CombatSystem.recordPvpKill === 'function') {
          richKillEv = root.CombatSystem.recordPvpKill({
            weaponId: pkt.slot,
            slot: pkt.slot,
            mode: state.mode,
            isHeadshot: Boolean(pkt.headshot),
            victimIsBot: Boolean(pkt.victimIsBot),
            distance: Number(pkt.distance) || 0,
            oneShot: Boolean(pkt.oneShot),
            isFirstBlood: Boolean(pkt.isFirstBlood),
            isAvenger: Boolean(pkt.isAvenger),
            isRevenge: Boolean(pkt.isRevenge),
            isBuzzkill: Boolean(pkt.isBuzzkill),
            isComeback: Boolean(pkt.isComeback),
            isSurvivor: Boolean(pkt.isSurvivor),
            isDashKill: Boolean(pkt.isDashKill),
            isDeflectKill: Boolean(pkt.isDeflectKill),
            isScorestreakKill: Boolean(pkt.isScorestreakKill)
          });
        }
      }

      // 2. Route Kill + Earned Medal Bonus XP into Career Profile Stats (immutable return value MUST be saved!)
      if (CS && typeof CS.recordLiveKillDelta === 'function') {
        const stats = getLocalCareerStatsObj();
        const medalBonusXp = richKillEv ? (Number(richKillEv.medalBonusXp) || 0) : 0;
        const delta = CS.recordLiveKillDelta(stats, {
          mode: state.mode,
          headshot: Boolean(pkt.headshot),
          streak: state.localMatchStats.currentStreak,
          bonusXp: medalBonusXp
        });
        if (delta && delta.stats) {
          root.activeCareerStats = CS.saveLocal(delta.stats);
          const localRec = state.players.get(state.localUid);
          if (localRec) {
            localRec.level = root.activeCareerStats.level;
            localRec.prestige = root.activeCareerStats.prestige;
            localRec.skillRating = root.activeCareerStats.skillRating;
          }
          scheduleCloudCareerStatsSave(false);
        }
        if (delta && delta.leveledUp) {
          const rankName = CS.getRankTitle ? CS.getRankTitle(delta.newLevel) : `LEVEL ${delta.newLevel}`;
          showBanner(`RANK UP · LV ${delta.newLevel}`, rankName.toUpperCase(), 2600);
          if (root.WeaponAudio) root.WeaponAudio.roundHorn(true);
        }
        if (root.CombatRecordUI && typeof root.CombatRecordUI.refreshMenuRankBadge === 'function') {
          root.CombatRecordUI.refreshMenuRankBadge();
        }
      }

      const isOnline = state.role === 'host' || state.role === 'client';
      if (isOnline && typeof callbacks.onLocalKill === 'function') {
        callbacks.onLocalKill({
          victimUid: pkt.victimUid,
          victimName: pkt.victimName,
          slot: pkt.slot,
          weaponId: (richKillEv && richKillEv.weaponId) || pkt.slot,
          headshot: Boolean(pkt.headshot),
          isHeadshot: Boolean(pkt.headshot),
          victimIsBot: Boolean(pkt.victimIsBot),
          medals: (richKillEv && richKillEv.medals) || [],
          medalBonusXp: (richKillEv && richKillEv.medalBonusXp) || 0,
          mode: state.mode
        });
      }
    }

    if (pkt.killed) {
      pushKillFeed(pkt.attackerName, pkt.victimName, pkt.slot, pkt.headshot, pkt.attackerTeam);
    }
    emitState();
  }

  function handleMatchOverLocally(winnerUid, winnerName, votePayload, winnerTeam, finalKill) {
    if (root.KillcamSystem && typeof root.KillcamSystem.stop === 'function') {
      root.KillcamSystem.stop();
    }
    state.phase = 'match_over';
    state.matchWinnerUid = winnerUid;
    state.matchWinnerName = winnerName;
    state.matchWinnerTeam = winnerTeam || state.matchWinnerTeam || '';
    if (finalKill) state.finalKill = finalKill;
    if (votePayload && Array.isArray(votePayload.options) && votePayload.options.length) {
      state.mapVote = {
        active: true,
        options: votePayload.options.slice(),
        votes: { ...(votePayload.votes || {}) },
        remainingSec: Number(votePayload.remainingSec) || MAP_VOTE_DURATION_SEC,
        resolvedMapId: null
      };
    }

    const localRec = state.players.get(state.localUid);
    const isLocalWinner = state.mode === 'tdm_5v5'
      ? Boolean(localRec && state.matchWinnerTeam && localRec.team === state.matchWinnerTeam)
      : winnerUid === state.localUid;

    // Record match completion XP + W/L + Skill Rating update (without double-counting live kills)
    const CS = getCareerModule();
    if (CS && typeof CS.recordMatchResult === 'function') {
      const stats = getLocalCareerStatsObj();
      const report = CS.recordMatchResult(stats, {
        mode: state.mode,
        won: isLocalWinner,
        kills: state.localMatchStats.kills,
        deaths: state.localMatchStats.deaths,
        headshots: state.localMatchStats.headshots,
        bestStreak: state.localMatchStats.bestStreak,
        alreadyCreditedLive: true
      });
      const updatedStats = (report && report.stats) ? CS.saveLocal(report.stats) : CS.saveLocal(stats);
      root.activeCareerStats = updatedStats;
      state.lastMatchXpReport = report;
      if (localRec && updatedStats) {
        localRec.level = updatedStats.level;
        localRec.prestige = updatedStats.prestige;
        localRec.skillRating = updatedStats.skillRating;
      }
      scheduleCloudCareerStatsSave(true);
      if (root.CombatRecordUI) {
        if (typeof root.CombatRecordUI.refreshMenuRankBadge === 'function') {
          root.CombatRecordUI.refreshMenuRankBadge();
        }
        if (typeof root.CombatRecordUI.isOpen === 'function' && root.CombatRecordUI.isOpen() && typeof root.CombatRecordUI.renderModal === 'function') {
          root.CombatRecordUI.renderModal();
        }
      }
    }

    const title = isLocalWinner
      ? 'VICTORY'
      : (state.mode === 'tdm_5v5' ? 'DEFEAT' : `${String(winnerName || 'WINNER').toUpperCase()} WINS`);
    const sub = state.mode === 'tdm_5v5'
      ? `ALPHA ${state.teamScores.alpha} — ${state.teamScores.bravo} BRAVO · VOTE FOR NEXT ARENA`
      : 'VOTE FOR THE NEXT ARENA';
    showBanner(title, sub, 4500);
    if (root.WeaponAudio) root.WeaponAudio.roundHorn(true);
    if (typeof callbacks.onMatchEnd === 'function') {
      callbacks.onMatchEnd({
        winnerUid,
        winnerName,
        winnerTeam: state.matchWinnerTeam,
        isLocalWinner,
        mode: state.mode,
        mapId: state.mapId,
        teamScores: { ...state.teamScores },
        finalKill: state.finalKill,
        xpReport: state.lastMatchXpReport,
        players: serializePlayersList()
      });
    }
    emitState();
  }

  function applyPlayersSnapshot(list) {
    const incomingIds = new Set();
    for (const item of list) {
      incomingIds.add(item.uid);
      const rec = ensurePlayerRecord(item.uid, item.name, item.spawnIdx, {
        isBot: Boolean(item.isBot),
        botType: Number.isFinite(item.botType) ? item.botType : null,
        team: item.team || '',
        skillTier: item.skillTier || 'solid',
        skillRating: Number(item.skillRating) || 1000,
        level: Number(item.level) || 1,
        prestige: Number(item.prestige) || 0,
        skillProfile: item.skillProfile || null,
        camoId: item.camoId || '',
        callingCardId: item.callingCardId || '',
        clanTag: item.clanTag || '',
        sweatFactor: Number.isFinite(item.sweatFactor) ? item.sweatFactor : 0.35,
        earlyFlex: Boolean(item.earlyFlex),
        attachments: item.attachments || null
      });
      rec.hp = item.hp;
      rec.alive = item.alive;
      rec.score = item.score;
      rec.kills = item.kills;
      rec.deaths = item.deaths;
      rec.spawnIdx = item.spawnIdx;
      rec.slot = item.slot || 'rifle';
      rec.isBot = Boolean(item.isBot);
      rec.botType = Number.isFinite(item.botType) ? item.botType : null;
      if (typeof item.team === 'string') rec.team = item.team;
      if (Number.isFinite(item.x)) rec.x = item.x;
      if (Number.isFinite(item.y)) rec.y = item.y;
      if (Number.isFinite(item.z)) rec.z = item.z;
      if (Number.isFinite(item.yaw)) rec.yaw = item.yaw;
      rec.ct = Number(item.ct) || 0;

      if (item.uid === state.localUid) {
        state.localHp = item.hp;
        state.localAlive = item.alive;
      } else if (root.CombatSystem) {
        root.CombatSystem.upsertRemoteAvatar(item.uid, {
          name: item.name,
          isBot: Boolean(item.isBot),
          botType: item.botType,
          team: rec.team,
          x: item.x,
          y: item.y,
          z: item.z,
          yaw: item.yaw,
          hp: item.hp,
          alive: item.alive,
          slot: item.slot,
          camoId: rec.camoId,
          callingCardId: rec.callingCardId,
          clanTag: rec.clanTag,
          attachments: rec.attachments,
          ct: rec.ct
        });
      }
    }
    for (const uid of Array.from(state.players.keys())) {
      if (!incomingIds.has(uid)) {
        state.players.delete(uid);
        if (root.CombatSystem) root.CombatSystem.removeRemoteAvatar(uid);
      }
    }
    if (root.CombatSystem) root.CombatSystem.syncArenaBots(list);
  }

  // ---------- Host Handling of Incoming Peer Messages ----------
  function hostAdmitHumanPeer(peerUid, displayName, meta) {
    const peerEntry = hostPeers.get(peerUid);
    const maxHumans = state.mode === 'tdm_5v5' ? TDM_MAX_HUMANS : FFA_MAX_HUMANS;
    if (!state.players.has(peerUid) && countHumanPlayers() >= maxHumans) {
      hostRemovePeer(peerUid);
      return null;
    }
    const existing = state.players.get(peerUid);
    const assignedTeam = state.mode === 'tdm_5v5'
      ? ((existing && existing.team) || pickBalancedTeamForHuman())
      : '';
    const sp = state.mode === 'tdm_5v5'
      ? pickTdmSpawn(assignedTeam, arenaLevelData, Array.from(state.players.values()))
      : getSpawnForIndex(Math.floor(Math.random() * Math.max(1, arenaSpawns.length)));

    const rec = ensurePlayerRecord(peerUid, displayName || 'Runner', sp.spawnIdx || 0, {
      isBot: false,
      botType: null,
      team: assignedTeam,
      level: meta && Number.isFinite(meta.level) ? meta.level : 1,
      prestige: meta && Number.isFinite(meta.prestige) ? meta.prestige : 0,
      skillRating: meta && Number.isFinite(meta.skillRating) ? meta.skillRating : 1000
    });
    rec.isBot = false;
    rec.team = assignedTeam;
    if (!existing) {
      rec.hp = 100;
      rec.alive = true;
      rec.x = sp.x;
      rec.y = sp.y;
      rec.z = sp.z;
      rec.yaw = sp.yaw || 0;
    }
    if (peerEntry) peerEntry.joined = true;

    // Auto-reconcile bots so the joining human seamlessly replaces 1 bot on their team (or in FFA)
    reconcileLobbyBots({ forceSync: true });

    if (root.CombatSystem) {
      root.CombatSystem.upsertRemoteAvatar(peerUid, {
        name: rec.name,
        isBot: false,
        team: rec.team,
        x: rec.x,
        y: rec.y,
        z: rec.z,
        yaw: rec.yaw,
        hp: rec.hp,
        alive: rec.alive,
        snap: true
      });
    }
    if (state.phase === 'warmup') {
      hostStartRoundOrMatch(true);
    } else {
      broadcastGame({
        t: 'player_joined',
        uid: peerUid,
        name: rec.name,
        team: rec.team,
        spawnIdx: rec.spawnIdx,
        spawnPos: { x: rec.x, y: rec.y, z: rec.z, yaw: rec.yaw },
        phase: state.phase,
        round: state.round,
        teamScores: { ...state.teamScores },
        lobbyTargetSr: state.lobbyTargetSr,
        players: serializePlayersList()
      });
      broadcastFullSnapshot();
      syncLobbyMetaNow();
      emitState();
    }
    return rec;
  }

  function onHostGameMessage(peerUid, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    if (!msg || !msg.t) return;

    if (msg.t === 'chat') {
      hostRelayChat(peerUid, msg.text);
      return;
    }

    if (msg.t === 'hello') {
      const rec = state.players.get(peerUid);
      if (rec) {
        if (msg.name) rec.name = String(msg.name).slice(0, 24);
        if (Number.isFinite(msg.level)) rec.level = Math.max(1, Math.min(55, Math.floor(msg.level)));
        if (Number.isFinite(msg.prestige)) rec.prestige = Math.max(0, Math.min(10, Math.floor(msg.prestige)));
        if (Number.isFinite(msg.skillRating)) rec.skillRating = Math.max(400, Math.min(2400, Math.round(msg.skillRating)));
        reconcileLobbyBots({ forceSync: true });
        broadcastFullSnapshot();
        emitState();
      } else {
        hostAdmitHumanPeer(peerUid, msg.name || 'Runner', msg);
      }
      return;
    }

    if (msg.t === 'shot') {
      const shooter = state.players.get(peerUid);
      const tracerMsg = {
        t: 'remote_tracer',
        fromUid: peerUid,
        sx: msg.sx, sy: msg.sy, sz: msg.sz,
        ex: msg.ex, ey: msg.ey, ez: msg.ez,
        slot: msg.slot
      };
      broadcastGame(tracerMsg, peerUid);
      if (typeof callbacks.onRemoteTracer === 'function') callbacks.onRemoteTracer(tracerMsg);
      if (!msg.suppressed && shooter) {
        reportWeaponFire(peerUid, { x: msg.sx, z: msg.sz }, shooter.team, false);
      }
      if (msg.hitKind === 'player' && msg.hitId && msg.damage > 0) {
        const shotDist = Number.isFinite(Number(msg.distance)) && Number(msg.distance) > 0
          ? Number(msg.distance)
          : Math.hypot((Number(msg.ex) || 0) - (Number(msg.sx) || 0), (Number(msg.ey) || 0) - (Number(msg.sy) || 0), (Number(msg.ez) || 0) - (Number(msg.sz) || 0));
        hostResolveDamage(peerUid, msg.hitId, msg.damage, msg.slot, msg.isHeadshot, false, {
          distance: shotDist,
          isDashKill: Boolean(msg.isDashKill),
          isDeflectKill: Boolean(msg.isDeflectKill),
          isScorestreakKill: Boolean(msg.isScorestreakKill)
        });
      }
      return;
    }

    if (msg.t === 'void_fall') {
      hostResolveVoidFall(peerUid);
      return;
    }

    if (msg.t === 'skip_killcam' && state.phase === 'live') {
      const v = state.players.get(peerUid);
      if (v && !v.alive && (!v.killedAtMs || (Date.now() - v.killedAtMs) >= MIN_KILLCAM_SKIP_MS)) {
        hostRespawnPlayerNow(peerUid);
      }
      return;
    }

    if (msg.t === 'map_vote' && typeof msg.mapId === 'string') {
      hostRecordMapVote(peerUid, msg.mapId);
      return;
    }

    if (msg.t === 'nuke_launch') {
      const sender = state.players.get(peerUid);
      const ownerName = (sender && sender.name) || msg.ownerName || 'RUNNER';
      const ownerTeam = (sender && sender.team) || msg.ownerTeam || '';
      broadcastGame({ t: 'nuke_launch', ownerName, ownerUid: peerUid, ownerTeam }, peerUid);
      if (root.CombatSystem && typeof root.CombatSystem.triggerRemoteNuke === 'function') {
        root.CombatSystem.triggerRemoteNuke(ownerName, { ownerUid: peerUid, ownerTeam });
      }
      return;
    }

    if (msg.t === 'nuke_detonate' && state.phase === 'live') {
      hostResolveNukeDetonate(peerUid, msg.ownerName);
      return;
    }

    if (msg.t === 'rematch_request' && state.phase === 'match_over') {
      if (state.mapVote.active) {
        hostFinalizeMapVote();
      } else {
        hostStartRoundOrMatch(true);
      }
    }
  }

  function onHostPoseMessage(peerUid, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    if (!msg || typeof msg.x !== 'number') return;
    const rec = state.players.get(peerUid);
    if (!rec) return;
    const ct = Number(msg.ct) || 0;
    if (msg.slot) rec.slot = msg.slot;
    rec.x = msg.x;
    rec.y = msg.y;
    rec.z = msg.z;
    rec.yaw = msg.yaw || 0;
    rec.ct = ct;
    if (root.CombatSystem) {
      root.CombatSystem.upsertRemoteAvatar(peerUid, {
        name: rec.name,
        isBot: Boolean(rec.isBot),
        botType: rec.botType,
        team: rec.team,
        x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw || 0, slot: msg.slot || 'rifle', ct
      });
    }
    broadcastPose({
      t: 'p',
      uid: peerUid,
      x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw || 0, slot: msg.slot || 'rifle', ct
    }, peerUid);
  }

  // ---------- Client Handling of Host Messages ----------
  function onClientGameMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    if (!msg || !msg.t) return;

    if (msg.t === 'snapshot') {
      if (msg.mapId && getValidArenaIds().includes(msg.mapId) && msg.mapId !== state.mapId) {
        state.mapId = msg.mapId;
        if (state.lobby) state.lobby.mapId = msg.mapId;
        if (typeof callbacks.onMapChange === 'function') callbacks.onMapChange(msg.mapId);
      }
      state.mode = normalizeMode(msg.mode || state.mode);
      state.phase = msg.phase || 'live';
      state.round = msg.round || 1;
      state.freezeTimer = msg.freezeTimer || 0;
      if (msg.teamScores) {
        state.teamScores.alpha = Number(msg.teamScores.alpha) || 0;
        state.teamScores.bravo = Number(msg.teamScores.bravo) || 0;
      }
      if (Number.isFinite(msg.matchElapsedSec)) state.matchElapsedSec = msg.matchElapsedSec;
      if (Number.isFinite(msg.lobbyTargetSr)) state.lobbyTargetSr = msg.lobbyTargetSr;
      state.matchWinnerUid = msg.matchWinnerUid || null;
      state.matchWinnerName = msg.matchWinnerName || '';
      state.matchWinnerTeam = msg.matchWinnerTeam || '';
      if (msg.finalKill) state.finalKill = msg.finalKill;
      if (msg.vote && Array.isArray(msg.vote.options)) {
        state.mapVote = {
          active: true,
          options: msg.vote.options.slice(),
          votes: { ...(msg.vote.votes || {}) },
          remainingSec: Number(msg.vote.remainingSec) || MAP_VOTE_DURATION_SEC,
          resolvedMapId: null
        };
      } else {
        resetMapVoteState();
      }
      if (Array.isArray(msg.players)) applyPlayersSnapshot(msg.players);
      if (root.CombatSystem) root.CombatSystem.setWarmupBotsVisible(false);
      emitState();
      return;
    }

    if (msg.t === 'round_begin') {
      state.mode = normalizeMode(msg.mode || state.mode);
      state.round = msg.round || 1;
      state.phase = msg.phase || 'live';
      state.freezeTimer = 0;
      state.localHp = 100;
      state.localAlive = true;
      state.respawnTimer = 0;
      state.teamScores = msg.teamScores ? { alpha: Number(msg.teamScores.alpha) || 0, bravo: Number(msg.teamScores.bravo) || 0 } : { alpha: 0, bravo: 0 };
      state.matchElapsedSec = 0;
      if (Number.isFinite(msg.lobbyTargetSr)) state.lobbyTargetSr = msg.lobbyTargetSr;
      resetLocalMatchStats();
      resetMapVoteState();
      if (root.CombatSystem) {
        root.CombatSystem.setWarmupBotsVisible(false);
        root.CombatSystem.resetAmmo();
        if (typeof root.CombatSystem.resetMatchStreaks === 'function') root.CombatSystem.resetMatchStreaks();
      }
      if (Array.isArray(msg.players)) applyPlayersSnapshot(msg.players);
      const mySp = msg.spawns && msg.spawns[state.localUid];
      const sp = mySp && typeof mySp === 'object' ? mySp : getSpawnForIndex(typeof mySp === 'number' ? mySp : 0);
      if (typeof callbacks.onLocalRespawn === 'function') {
        callbacks.onLocalRespawn(sp, false);
      }
      if (state.mode === 'tdm_5v5') {
        const localRec = state.players.get(state.localUid);
        const teamLabel = localRec && localRec.team === 'bravo' ? 'BRAVO SQUAD' : 'ALPHA SQUAD';
        showBanner('TEAM DEATHMATCH', `${teamLabel} · FIRST TO ${TDM_WIN_KILLS} KILLS`, 2200);
      } else if (state.mode === 'gun_game') {
        applyGunGameLocalWeapon(0);
        showBanner('GUN GAME LIVE', `18-WEAPON LADDER · TIER 1/${GUN_GAME_WIN_TIERS}`, 2400);
      } else {
        showBanner('FREE-FOR-ALL LIVE', `FIRST TO ${FFA_WIN_KILLS} KILLS WINS`, 2200);
      }
      if (root.WeaponAudio) root.WeaponAudio.roundHorn(false);
      emitState();
      return;
    }

    if (msg.t === 'player_joined') {
      state.phase = msg.phase || state.phase;
      state.round = msg.round || state.round;
      if (msg.teamScores) {
        state.teamScores.alpha = Number(msg.teamScores.alpha) || 0;
        state.teamScores.bravo = Number(msg.teamScores.bravo) || 0;
      }
      if (Number.isFinite(msg.lobbyTargetSr)) state.lobbyTargetSr = msg.lobbyTargetSr;
      if (Array.isArray(msg.players)) applyPlayersSnapshot(msg.players);
      if (msg.uid === state.localUid) {
        state.localHp = 100;
        state.localAlive = true;
        state.respawnTimer = 0;
        const sp = msg.spawnPos || getSpawnForIndex(msg.spawnIdx || 0);
        if (typeof callbacks.onLocalRespawn === 'function') callbacks.onLocalRespawn(sp, false);
        const teamSub = state.mode === 'tdm_5v5'
          ? (msg.team === 'bravo' ? 'ASSIGNED TO BRAVO SQUAD' : 'ASSIGNED TO ALPHA SQUAD')
          : 'REPLACED AN AI OPPONENT';
        showBanner('JOINED THE MATCH', teamSub, 1800);
      }
      emitState();
      return;
    }

    if (msg.t === 'hp_sync') {
      if (msg.teamScores) {
        state.teamScores.alpha = Number(msg.teamScores.alpha) || 0;
        state.teamScores.bravo = Number(msg.teamScores.bravo) || 0;
      }
      if (Number.isFinite(msg.matchElapsedSec)) state.matchElapsedSec = msg.matchElapsedSec;
      if (Array.isArray(msg.hpList)) {
        for (const row of msg.hpList) {
          const rec = state.players.get(row.uid);
          if (rec && rec.alive) {
            rec.hp = row.hp;
            if (row.uid === state.localUid) state.localHp = row.hp;
            else if (root.CombatSystem) root.CombatSystem.upsertRemoteAvatar(row.uid, { hp: row.hp });
          }
        }
      }
      return;
    }

    if (msg.t === 'chat_message') {
      if (typeof callbacks.onChatMessage === 'function') callbacks.onChatMessage(msg);
      return;
    }

    if (msg.t === 'damage_event') {
      applyDamageEventLocally(msg);
      return;
    }

    if (msg.t === 'respawn_player') {
      if (Array.isArray(msg.players)) applyPlayersSnapshot(msg.players);
      const sp = msg.spawnPos || getSpawnForIndex(msg.spawnIdx || 0);
      if (msg.uid === state.localUid) {
        state.localHp = 100;
        state.localAlive = true;
        state.respawnTimer = 0;
        if (typeof callbacks.onLocalRespawn === 'function') callbacks.onLocalRespawn(sp, false);
      } else if (root.CombatSystem) {
        root.CombatSystem.upsertRemoteAvatar(msg.uid, {
          x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw || 0, hp: 100, alive: true, snap: true
        });
      }
      emitState();
      return;
    }

    if (msg.t === 'match_over') {
      if (msg.teamScores) {
        state.teamScores.alpha = Number(msg.teamScores.alpha) || 0;
        state.teamScores.bravo = Number(msg.teamScores.bravo) || 0;
      }
      if (Array.isArray(msg.players)) applyPlayersSnapshot(msg.players);
      handleMatchOverLocally(msg.winnerUid, msg.winnerName, msg.vote || null, msg.winnerTeam || '', msg.finalKill || null);
      return;
    }

    if (msg.t === 'vote_update') {
      if (Array.isArray(msg.options)) state.mapVote.options = msg.options.slice();
      state.mapVote.active = true;
      state.mapVote.votes = { ...(msg.votes || {}) };
      if (typeof msg.remainingSec === 'number') state.mapVote.remainingSec = Math.max(0, msg.remainingSec);
      emitState();
      return;
    }

    if (msg.t === 'map_change' && typeof msg.mapId === 'string') {
      const nextId = normalizeArenaMapId(msg.mapId, false);
      state.mapId = nextId;
      if (state.lobby) state.lobby.mapId = nextId;
      resetMapVoteState();
      if (typeof callbacks.onMapChange === 'function') callbacks.onMapChange(nextId);
      emitState();
      return;
    }

    if (msg.t === 'nuke_launch') {
      if (root.CombatSystem && typeof root.CombatSystem.triggerRemoteNuke === 'function') {
        root.CombatSystem.triggerRemoteNuke(msg.ownerName || 'ENEMY', { ownerUid: msg.ownerUid, ownerTeam: msg.ownerTeam });
      }
      return;
    }

    if (msg.t === 'remote_tracer') {
      if (typeof callbacks.onRemoteTracer === 'function') callbacks.onRemoteTracer(msg);
    }
  }

  function onClientPoseMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (_) { return; }
    if (!msg || !msg.uid || msg.uid === state.localUid || typeof msg.x !== 'number') return;
    const rec = state.players.get(msg.uid);
    if (!rec) return;
    const ct = Number(msg.ct) || 0;
    rec.x = msg.x;
    rec.y = msg.y;
    rec.z = msg.z;
    rec.yaw = msg.yaw || 0;
    rec.ct = ct;
    if (root.CombatSystem) {
      const payload = {
        name: rec.name,
        isBot: Boolean(rec.isBot),
        botType: rec.botType,
        team: rec.team,
        x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw || 0, slot: msg.slot || 'rifle', ct
      };
      if (typeof msg.gx === 'number' && typeof msg.gy === 'number' && typeof msg.gz === 'number') {
        payload.gx = msg.gx; payload.gy = msg.gy; payload.gz = msg.gz;
      } else {
        payload.clearGrapple = true;
      }
      root.CombatSystem.upsertRemoteAvatar(msg.uid, payload);
    }
  }

  // ---------- Host Peer Negotiation ----------
  async function hostHandlePeerDoc(peerDoc) {
    if (state.role !== 'host' || !state.lobby || !peerDoc || !peerDoc.peerUid) return;
    const peerUid = peerDoc.peerUid;
    if (peerUid === state.localUid) return;

    let entry = hostPeers.get(peerUid);
    if (!entry) {
      const maxHumans = state.mode === 'tdm_5v5' ? TDM_MAX_HUMANS : FFA_MAX_HUMANS;
      if (!state.players.has(peerUid) && countHumanPlayers() >= maxHumans) {
        return;
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      entry = {
        pc,
        poseCh: null,
        gameCh: null,
        displayName: peerDoc.displayName || 'Player',
        joined: false,
        offerApplied: false,
        candSet: new Set(),
        answerCandidates: [],
        answerStarted: false,
        answerWriteChain: Promise.resolve(),
        remoteDescriptionSet: false,
        disconnectTimer: null
      };
      hostPeers.set(peerUid, entry);

      pc.ondatachannel = (ev) => {
        const ch = ev.channel;
        if (ch.label === 'pose') {
          entry.poseCh = ch;
          ch.onmessage = (m) => onHostPoseMessage(peerUid, m.data);
        } else if (ch.label === 'game') {
          entry.gameCh = ch;
          ch.onopen = () => {
            hostAdmitHumanPeer(peerUid, entry.displayName, {});
          };
          ch.onmessage = (m) => onHostGameMessage(peerUid, m.data);
          ch.onclose = () => hostRemovePeer(peerUid);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected' || pc.connectionState === 'completed') {
          if (entry.disconnectTimer) {
            clearTimeout(entry.disconnectTimer);
            entry.disconnectTimer = null;
          }
          return;
        }
        if (pc.connectionState === 'disconnected') {
          if (!entry.disconnectTimer) {
            entry.disconnectTimer = setTimeout(() => {
              entry.disconnectTimer = null;
              if (pc.connectionState === 'disconnected') hostRemovePeer(peerUid);
            }, 12000);
          }
          return;
        }
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          hostRemovePeer(peerUid);
        }
      };

      pc.onicecandidate = (ev) => {
        if (!ev.candidate || entry.answerCandidates.length >= 30) return;
        entry.answerCandidates.push(JSON.stringify(ev.candidate.toJSON()));
        if (entry.answerStarted) {
          entry.answerWriteChain = entry.answerWriteChain.then(() =>
            root.DailyBackend.writePeerAnswer(
              state.lobby.lobbyId,
              peerUid,
              entry.pc.localDescription ? entry.pc.localDescription.sdp : '',
              entry.answerCandidates.slice()
            )
          ).catch((err) => console.warn('Host ICE candidate update failed:', err));
        }
      };
    }

    if (!entry.offerApplied && peerDoc.offerSdp) {
      entry.offerApplied = true;
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: peerDoc.offerSdp }));
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);

        await new Promise((resolve) => {
          let done = false;
          const finish = () => { if (!done) { done = true; resolve(); } };
          const timer = setTimeout(finish, 1100);
          entry.pc.onicegatheringstatechange = () => {
            if (entry.pc.iceGatheringState === 'complete') {
              clearTimeout(timer);
              finish();
            }
          };
        });

        entry.answerStarted = true;
        entry.answerWriteChain = entry.answerWriteChain.then(() =>
          root.DailyBackend.writePeerAnswer(
            state.lobby.lobbyId,
            peerUid,
            entry.pc.localDescription ? entry.pc.localDescription.sdp : answer.sdp,
            entry.answerCandidates.slice()
          )
        );
        await entry.answerWriteChain;
        entry.remoteDescriptionSet = true;
      } catch (err) {
        console.warn('Host WebRTC answer error:', err);
        hostRemovePeer(peerUid);
        return;
      }
    }

    if (entry.offerApplied && entry.remoteDescriptionSet && Array.isArray(peerDoc.offerCandidates)) {
      for (const rawC of peerDoc.offerCandidates) {
        if (entry.candSet.has(rawC)) continue;
        entry.candSet.add(rawC);
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(JSON.parse(rawC)));
        } catch (err) {
          entry.candSet.delete(rawC);
          console.warn('Host ICE candidate error:', err);
        }
      }
    }
  }

  function hostRemovePeer(peerUid) {
    const entry = hostPeers.get(peerUid);
    if (!entry) return;
    if (entry.disconnectTimer) {
      clearTimeout(entry.disconnectTimer);
      entry.disconnectTimer = null;
    }
    try { entry.poseCh && entry.poseCh.close(); } catch (_) {}
    try { entry.gameCh && entry.gameCh.close(); } catch (_) {}
    try { entry.pc && entry.pc.close(); } catch (_) {}
    hostPeers.delete(peerUid);
    state.players.delete(peerUid);
    if (root.CombatSystem) root.CombatSystem.removeRemoteAvatar(peerUid);
    if (state.lobby && root.DailyBackend) {
      root.DailyBackend.deletePeerDoc(state.lobby.lobbyId, peerUid).catch(() => {});
    }
    if (state.role === 'host') {
      // Backfill the vacated human seat with an SBMM bot immediately so TDM stays 5v5 and FFA stays 4P!
      reconcileLobbyBots({ forceSync: true });
      broadcastFullSnapshot();
      syncLobbyMetaNow();
      emitState();
    }
  }

  // ---------- Public Session Starters ----------
  function startSoloArena(mapId, mode) {
    const cleanMode = normalizeMode(mode);
    const cleanMap = normalizeArenaMapId(mapId, true);
    if (cleanMap === 'sandbox') {
      return startSandboxWarmup();
    }
    leaveSession(true);
    const id = getLocalIdentity();
    state.role = 'host';
    state.mapId = cleanMap;
    state.mode = cleanMode;
    state.lobby = null;
    state.localUid = id.uid;
    state.localName = id.name;
    resetMatchStructures();

    ensurePlayerRecord(id.uid, id.name, 0, {
      isBot: false,
      team: cleanMode === 'tdm_5v5' ? 'alpha' : '',
      level: id.level,
      prestige: id.prestige,
      skillRating: id.skillRating
    });
    hostStartRoundOrMatch(true);
    return getPublicState();
  }

  function startSandboxWarmup() {
    leaveSession(true);
    const id = getLocalIdentity();
    state.role = 'warmup';
    state.mapId = 'sandbox';
    state.mode = 'ffa_4p';
    state.lobby = null;
    state.localUid = id.uid;
    state.localName = id.name;
    state.phase = 'warmup';
    state.statusText = 'SANDBOX SPARRING · ADAPTIVE AI';
    resetMatchStructures();
    ensurePlayerRecord(id.uid, id.name, 0, {
      isBot: false,
      level: id.level,
      prestige: id.prestige,
      skillRating: id.skillRating
    });
    emitState();
    return getPublicState();
  }

  function startSoloTdm(mapId) {
    return startSoloArena(mapId || 'arena_nuketown', 'tdm_5v5');
  }

  function startSoloFfa(mapId) {
    return startSoloArena(mapId || 'arena_nuketown', 'ffa_4p');
  }

  function startSoloWarmup(mapId, mode) {
    if (mapId === 'sandbox') return startSandboxWarmup();
    return startSoloArena(mapId || 'arena_nuketown', mode || 'tdm_5v5');
  }

  async function hostLobby(opts) {
    if (!root.DailyBackend) throw new Error('Cloud backend unavailable.');
    leaveSession(true);
    const id = getLocalIdentity();
    const lobby = await root.DailyBackend.createLobby(opts);
    const cleanMode = normalizeMode(lobby.mode);
    state.role = 'host';
    state.mapId = normalizeArenaMapId(lobby.mapId, false);
    state.mode = cleanMode;
    state.lobby = lobby;
    state.localUid = id.uid;
    state.localName = id.name;
    state.phase = 'warmup';
    state.statusText = lobby.isPrivate
      ? `HOSTING PRIVATE · CODE ${lobby.joinCode}`
      : `HOSTING PUBLIC · ${lobby.roomName.toUpperCase()}`;
    resetMatchStructures();

    ensurePlayerRecord(id.uid, id.name, 0, {
      isBot: false,
      team: cleanMode === 'tdm_5v5' ? 'alpha' : '',
      level: id.level,
      prestige: id.prestige,
      skillRating: id.skillRating
    });

    unsubPeers = root.DailyBackend.subscribeLobbyPeers(lobby.lobbyId, (peers) => {
      for (const pDoc of peers) {
        hostHandlePeerDoc(pDoc);
      }
    });

    heartbeatTimer = setInterval(() => {
      syncLobbyMetaNow();
    }, HEARTBEAT_INTERVAL_MS);

    // Immediately auto-populate empty seats with SBMM bots & launch live match!
    // Joining real humans seamlessly replace bots via reconcileLobbyBots().
    setTimeout(() => {
      if (state.role === 'host' && state.lobby && state.lobby.lobbyId === lobby.lobbyId) {
        hostStartRoundOrMatch(true);
      }
    }, 140);

    emitState();
    return lobby;
  }

  async function joinLobby(lobby) {
    if (!root.DailyBackend) throw new Error('Cloud backend unavailable.');
    if (!lobby || !lobby.lobbyId || !lobby.hostUid) throw new Error('Invalid server room.');
    const id = getLocalIdentity();
    if (lobby.hostUid === id.uid) {
      throw new Error('You are already the host of this server.');
    }

    leaveSession(true);
    state.role = 'client';
    state.mapId = normalizeArenaMapId(lobby.mapId, false);
    state.mode = normalizeMode(lobby.mode);
    state.lobby = lobby;
    state.localUid = id.uid;
    state.localName = id.name;
    state.phase = 'warmup';
    state.statusText = `CONNECTING TO ${lobby.roomName.toUpperCase()}...`;
    resetMatchStructures();
    ensurePlayerRecord(id.uid, id.name, 1, {
      isBot: false,
      level: id.level,
      prestige: id.prestige,
      skillRating: id.skillRating
    });
    emitState();

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    clientPc = pc;
    const offerCandidates = [];
    let connectionSettled = false;
    let resolveConnection;
    let rejectConnection;
    const connectionPromise = new Promise((resolve, reject) => {
      resolveConnection = resolve;
      rejectConnection = reject;
    });
    const settleConnection = (err) => {
      if (connectionSettled) return;
      connectionSettled = true;
      if (clientJoinTimeout) {
        clearTimeout(clientJoinTimeout);
        clientJoinTimeout = null;
      }
      if (err) rejectConnection(err);
      else resolveConnection();
    };
    clientJoinTimeout = setTimeout(() => {
      settleConnection(new Error('Could not connect to that lobby. The host may be offline or the connection was blocked.'));
    }, 20000);

    clientPoseCh = pc.createDataChannel('pose', { ordered: false, maxRetransmits: 0 });
    clientGameCh = pc.createDataChannel('game', { ordered: true });
    const gameChannel = clientGameCh;

    clientPoseCh.onmessage = (m) => onClientPoseMessage(m.data);
    clientGameCh.onopen = () => {
      if (state.role !== 'client' || clientGameCh !== gameChannel) return;
      clientConnected = true;
      state.statusText = `CONNECTED · ${lobby.roomName.toUpperCase()}`;
      const me = getLocalIdentity();
      sendToHostGame({
        t: 'hello',
        uid: state.localUid,
        name: state.localName,
        level: me.level,
        prestige: me.prestige,
        skillRating: me.skillRating
      });
      emitState();
      settleConnection();
    };
    clientGameCh.onmessage = (m) => onClientGameMessage(m.data);
    clientGameCh.onclose = () => {
      if (state.role !== 'client' || clientGameCh !== gameChannel) return;
      if (!clientConnected) {
        settleConnection(new Error('The host closed the connection before you joined.'));
        return;
      }
      showBanner('HOST DISCONNECTED', 'RETURN TO SERVERS TO REJOIN', 3000);
      leaveSession(true);
    };

    pc.onconnectionstatechange = () => {
      if (state.role !== 'client' || clientPc !== pc) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        settleConnection(new Error('Connection to the host failed. Please try another lobby.'));
      }
    };

    pc.onicecandidate = (ev) => {
      if (!ev.candidate || offerCandidates.length >= 30) return;
      offerCandidates.push(JSON.stringify(ev.candidate.toJSON()));
      if (clientOfferWritten && !clientAnswerApplied) {
        root.DailyBackend.updatePeerOfferCandidates(lobby.lobbyId, offerCandidates.slice()).catch((err) => {
          console.warn('Client ICE candidate update failed:', err);
        });
      }
    };

    try {
      unsubMyPeer = root.DailyBackend.subscribePeerDoc(lobby.lobbyId, state.localUid, async (peerDoc) => {
        if (!peerDoc || state.role !== 'client' || !clientPc) return;
        if (!clientAnswerApplied && peerDoc.answerSdp) {
          try {
            await clientPc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: peerDoc.answerSdp }));
            clientAnswerApplied = true;
          } catch (err) {
            console.warn('Client setRemoteDescription error:', err);
            settleConnection(new Error('The host sent an invalid connection response.'));
            return;
          }
        }
        if (clientAnswerApplied && Array.isArray(peerDoc.answerCandidates)) {
          for (const rawC of peerDoc.answerCandidates) {
            if (clientCandSet.has(rawC)) continue;
            clientCandSet.add(rawC);
            try {
              await clientPc.addIceCandidate(new RTCIceCandidate(JSON.parse(rawC)));
            } catch (err) {
              clientCandSet.delete(rawC);
              console.warn('Client ICE candidate error:', err);
            }
          }
        }
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await root.DailyBackend.writePeerOffer(
        lobby.lobbyId,
        lobby.hostUid,
        pc.localDescription ? pc.localDescription.sdp : offer.sdp,
        offerCandidates.slice()
      );
      clientOfferWritten = true;
      await root.DailyBackend.updatePeerOfferCandidates(lobby.lobbyId, offerCandidates.slice());

      await connectionPromise;
      return lobby;
    } catch (err) {
      if (state.role === 'client' && state.lobby && state.lobby.lobbyId === lobby.lobbyId) {
        leaveSession(true);
      }
      throw err;
    }
  }

  async function joinByCode(code) {
    if (!root.DailyBackend) throw new Error('Cloud backend unavailable.');
    const found = await root.DailyBackend.findLobbyByCode(code);
    if (!found) throw new Error('No active private room found for that 4-letter code.');
    return joinLobby(found);
  }

  function leaveSession(silent) {
    const prevRole = state.role;
    const prevLobby = state.lobby;
    chatLastSentAt.clear();
    const prevUid = state.localUid;

    clearTimersAndSubs();
    clearAllPendingRespawnTimers();
    if (root.KillcamSystem && typeof root.KillcamSystem.stop === 'function') {
      root.KillcamSystem.stop();
    }
    closeAllPeerConnections();
    if (root.CombatSystem) {
      root.CombatSystem.clearRemoteAvatars();
    }

    if (prevLobby && root.DailyBackend) {
      if (prevRole === 'host') {
        root.DailyBackend.closeLobby(prevLobby.lobbyId).catch(() => {});
      } else if (prevRole === 'client' && prevUid) {
        root.DailyBackend.deletePeerDoc(prevLobby.lobbyId, prevUid).catch(() => {});
      }
    }

    state.role = 'none';
    state.lobby = null;
    state.phase = 'warmup';
    state.statusText = 'IDLE';
    resetMatchStructures();

    if (!silent) {
      if (typeof callbacks.onLeave === 'function') callbacks.onLeave();
      emitState();
    }
  }

  function requestRematch() {
    if (state.role === 'host') {
      if (state.mapVote.active) {
        hostFinalizeMapVote();
      } else {
        hostStartRoundOrMatch(true);
      }
    } else if (state.role === 'client') {
      sendToHostGame({ t: 'rematch_request' });
    }
  }

  // ---------- Gameplay Hooks ----------
  function applyBotDamage(botUid, victimUid, damage, weapon, isHeadshot) {
    if (state.role !== 'host' || state.phase !== 'live') return false;
    const attacker = state.players.get(botUid);
    const victim = state.players.get(victimUid);
    if (!canBotDamageTarget(state.role, state.phase, botUid, attacker, victim)) return false;
    hostResolveDamage(botUid, victimUid, damage, weapon, isHeadshot);
    return true;
  }

  function reportBotPose(uid, pose) {
    if (state.role !== 'host' || !pose) return;
    const rec = state.players.get(uid);
    if (!rec || !rec.isBot) return;
    rec.x = Number(pose.x) || 0;
    rec.y = Number(pose.y) || 0;
    rec.z = Number(pose.z) || 0;
    rec.yaw = Number(pose.yaw) || 0;
    rec.slot = pose.slot || rec.slot || 'rifle';
    rec.ct = Number(pose.ct) || 0;
    const pkt = {
      t: 'p',
      uid,
      x: Number(rec.x.toFixed(2)),
      y: Number(rec.y.toFixed(2)),
      z: Number(rec.z.toFixed(2)),
      yaw: Number(rec.yaw.toFixed(3)),
      slot: rec.slot,
      ct: rec.ct
    };
    if (typeof pose.gx === 'number' && typeof pose.gy === 'number' && typeof pose.gz === 'number') {
      pkt.gx = Number(pose.gx.toFixed(2));
      pkt.gy = Number(pose.gy.toFixed(2));
      pkt.gz = Number(pose.gz.toFixed(2));
    }
    broadcastPose(pkt);
  }

  function reportBotShot(uid, origin, endPoint, weapon) {
    if (state.role !== 'host' || !origin || !endPoint) return;
    const bot = state.players.get(uid);
    reportWeaponFire(uid, origin, bot ? bot.team : '', false);
    broadcastGame({
      t: 'remote_tracer',
      fromUid: uid,
      sx: Number(origin.x.toFixed(2)),
      sy: Number(origin.y.toFixed(2)),
      sz: Number(origin.z.toFixed(2)),
      ex: Number(endPoint.x.toFixed(2)),
      ey: Number(endPoint.y.toFixed(2)),
      ez: Number(endPoint.z.toFixed(2)),
      slot: weapon || 'rifle'
    });
  }

  function reportShot(shotResult) {
    if (!shotResult || !shotResult.fired) return;
    if (state.role !== 'host' && state.role !== 'client') return;

    const localRec = state.players.get(state.localUid);
    const suppressed = Boolean(shotResult.suppressed);
    if (!suppressed && shotResult.slot !== 'knife' && shotResult.slot !== 'melee' && shotResult.slot !== 'katana') {
      reportWeaponFire(state.localUid, shotResult.origin, localRec ? localRec.team : '', false);
    }

    const shotDist = Number.isFinite(Number(shotResult.distance)) && Number(shotResult.distance) > 0
      ? Number(shotResult.distance)
      : Math.hypot(
          shotResult.endPoint.x - shotResult.origin.x,
          shotResult.endPoint.y - shotResult.origin.y,
          shotResult.endPoint.z - shotResult.origin.z
        );

    const pkt = {
      t: 'shot',
      sx: Number(shotResult.origin.x.toFixed(2)),
      sy: Number(shotResult.origin.y.toFixed(2)),
      sz: Number(shotResult.origin.z.toFixed(2)),
      ex: Number(shotResult.endPoint.x.toFixed(2)),
      ey: Number(shotResult.endPoint.y.toFixed(2)),
      ez: Number(shotResult.endPoint.z.toFixed(2)),
      slot: shotResult.weaponId || shotResult.slot,
      suppressed,
      hitKind: shotResult.hitKind,
      hitId: shotResult.hitId,
      damage: shotResult.damage,
      isHeadshot: shotResult.isHeadshot,
      distance: Number(shotDist.toFixed(1)),
      isDashKill: Boolean(shotResult.isDashKill || shotResult.isKatanaDash),
      isDeflectKill: Boolean(shotResult.isDeflectKill),
      isScorestreakKill: Boolean(shotResult.isScorestreakKill)
    };

    if (state.role === 'host') {
      broadcastGame({
        t: 'remote_tracer',
        fromUid: state.localUid,
        sx: pkt.sx, sy: pkt.sy, sz: pkt.sz,
        ex: pkt.ex, ey: pkt.ey, ez: pkt.ez,
        slot: pkt.slot
      });
      if (pkt.hitKind === 'player' && pkt.hitId && pkt.damage > 0) {
        hostResolveDamage(state.localUid, pkt.hitId, pkt.damage, pkt.slot, pkt.isHeadshot, false, {
          distance: pkt.distance,
          isDashKill: pkt.isDashKill,
          isDeflectKill: pkt.isDeflectKill,
          isScorestreakKill: pkt.isScorestreakKill
        });
      }
    } else {
      sendToHostGame(pkt);
    }
  }

  function sendLocalPose(pose) {
    if (state.role !== 'host' && state.role !== 'client') return;
    const msg = {
      t: 'p',
      uid: state.localUid,
      x: Number(pose.x.toFixed(2)),
      y: Number(pose.y.toFixed(2)),
      z: Number(pose.z.toFixed(2)),
      yaw: Number(pose.yaw.toFixed(3)),
      slot: pose.slot || 'rifle',
      ct: Number(pose.ct) || 0
    };
    if (state.role === 'host') {
      broadcastPose(msg);
    } else {
      sendToHostPose(msg);
    }
  }

  function update(dt, playerPose) {
    if (state.role === 'none') return;

    // Match clock
    if (state.phase === 'live') {
      state.matchElapsedSec += dt;
    }

    // Standard CoD Health Regeneration (after 4.2s out of combat)
    const now = Date.now();
    if (state.role === 'warmup' && state.localAlive && state.localHp > 0 && state.localHp < 100) {
      if (now - lastLocalWarmupDamagedMs >= HP_REGEN_DELAY_MS) {
        state.localHp = Math.min(100, state.localHp + HP_REGEN_RATE * dt);
        const localRec = state.players.get(state.localUid);
        if (localRec) localRec.hp = state.localHp;
      }
    } else if (state.role === 'host' && state.phase === 'live') {
      const hpList = [];
      for (const [uid, p] of state.players) {
        if (!p.alive || p.hp <= 0 || p.hp >= 100) continue;
        if (now - (p.lastDamagedAtMs || 0) >= HP_REGEN_DELAY_MS) {
          p.hp = Math.min(100, p.hp + HP_REGEN_RATE * dt);
          if (uid === state.localUid) {
            state.localHp = Math.round(p.hp);
          } else if (root.CombatSystem) {
            root.CombatSystem.upsertRemoteAvatar(uid, { hp: Math.round(p.hp) });
          }
          hpList.push({ uid, hp: Math.round(p.hp) });
        }
      }
      hpSyncAccum += dt;
      if (hpSyncAccum >= 0.35 && hostPeers.size > 0 && hpList.length > 0) {
        hpSyncAccum = 0;
        broadcastGame({
          t: 'hp_sync',
          hpList,
          teamScores: { ...state.teamScores },
          matchElapsedSec: Number(state.matchElapsedSec.toFixed(1))
        });
      }
      scoreSyncAccum += dt;
      if (scoreSyncAccum >= 2.0 && hostPeers.size > 0) {
        scoreSyncAccum = 0;
        broadcastGame({
          t: 'hp_sync',
          hpList: [],
          teamScores: { ...state.teamScores },
          matchElapsedSec: Number(state.matchElapsedSec.toFixed(1))
        });
      }
    }

    if (state.respawnTimer > 0) {
      state.respawnTimer = Math.max(0, state.respawnTimer - dt);
      if (state.respawnTimer === 0 && !state.localAlive && state.phase === 'warmup' &&
          (state.role === 'warmup' || state.role === 'host' || state.role === 'client')) {
        state.localHp = 100;
        state.localAlive = true;
        const spawn = getSpawnForIndex(Math.floor(Math.random() * Math.max(1, arenaSpawns.length)));
        const localRecord = state.players.get(state.localUid);
        if (localRecord) {
          localRecord.hp = 100;
          localRecord.alive = true;
        }
        if (root.CombatSystem) root.CombatSystem.resetAmmo();
        if (typeof callbacks.onLocalRespawn === 'function') callbacks.onLocalRespawn(spawn, true);
        showBanner('BACK IN THE FIGHT', 'WARMUP RESPAWNED', 1000);
        emitState();
      }
    }

    if (state.phase === 'match_over' && state.mapVote.active && state.mapVote.remainingSec > 0) {
      state.mapVote.remainingSec = Math.max(0, state.mapVote.remainingSec - dt);
      if (state.mapVote.remainingSec === 0 && state.role === 'host') {
        hostFinalizeMapVote();
      }
    }

    if (state.role === 'host' && playerPose) {
      const local = state.players.get(state.localUid);
      if (local) {
        local.x = playerPose.x;
        local.y = playerPose.y;
        local.z = playerPose.z;
        local.yaw = playerPose.yaw || 0;
        local.ct = Number(playerPose.ct) || 0;
      }
    }

    if (state.role === 'host' || state.role === 'client') {
      poseAccum += dt;
      if (poseAccum >= POSE_SEND_INTERVAL && playerPose) {
        poseAccum = 0;
        sendLocalPose(playerPose);
      }
    }
  }

  function getPublicState() {
    const playersArr = serializePlayersList().sort((a, b) => (b.kills - a.kills) || (a.deaths - b.deaths));
    const localRec = state.players.get(state.localUid);
    const tally = state.mapVote.active
      ? computeVoteTally(state.mapVote.options, state.mapVote.votes, state.mapId)
      : { counts: {}, totalVotes: 0, winnerMapId: state.mapId };
    return {
      role: state.role,
      isArena: state.role !== 'none',
      isOnline: state.role === 'host' || state.role === 'client',
      chatEnabled: isChatEnabled(),
      mapId: state.mapId,
      mode: state.mode,
      lobby: state.lobby,
      localUid: state.localUid,
      localName: state.localName,
      localTeam: (localRec && localRec.team) || '',
      statusText: state.statusText,
      phase: state.phase,
      round: state.round,
      freezeTimer: state.freezeTimer,
      respawnTimer: state.respawnTimer,
      localHp: Math.round(state.localHp),
      localAlive: state.localAlive,
      teamScores: { ...state.teamScores },
      winTarget: state.mode === 'tdm_5v5' ? TDM_WIN_KILLS : (state.mode === 'gun_game' ? GUN_GAME_WIN_TIERS : FFA_WIN_KILLS),
      matchElapsedSec: state.matchElapsedSec,
      lobbyTargetSr: state.lobbyTargetSr,
      matchWinnerUid: state.matchWinnerUid,
      matchWinnerName: state.matchWinnerName,
      matchWinnerTeam: state.matchWinnerTeam,
      finalKill: state.finalKill,
      lastMatchXpReport: state.lastMatchXpReport,
      mapVote: {
        active: Boolean(state.mapVote.active),
        options: state.mapVote.options.slice(),
        votes: { ...state.mapVote.votes },
        counts: tally.counts,
        totalVotes: tally.totalVotes,
        leadingMapId: tally.winnerMapId,
        winnerMapId: tally.winnerMapId,
        localVote: state.mapVote.votes[state.localUid] || null,
        remainingSec: state.mapVote.remainingSec
      },
      players: playersArr,
      killFeed: state.killFeed.slice()
    };
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('beforeunload', () => {
      if (state.role === 'host' || state.role === 'client') {
        leaveSession(true);
      }
    });
  }

  function hostResolveNukeDetonate(ownerUid, fallbackName) {
    const caster = state.players.get(ownerUid);
    const ownerName = String((caster && caster.name) || fallbackName || 'RUNNER').slice(0, 24);
    const ownerTeam = (caster && caster.team) || '';
    const allPlayers = [];
    for (const [uid, p] of state.players) {
      allPlayers.push({ uid, alive: p.alive !== false, team: p.team || '', rec: p });
    }
    const filterFn = root.CombatSystem && typeof root.CombatSystem.filterNukeTargets === 'function'
      ? root.CombatSystem.filterNukeTargets
      : (list, oUid, oTeam) => list.filter((t) => t && t.alive !== false && t.uid !== oUid && !(oTeam && t.team && t.team === oTeam));
    const victims = filterFn(allPlayers, ownerUid, ownerTeam);

    for (const v of victims) {
      const p = v.rec;
      p.hp = 0;
      p.alive = false;
      p.deaths = (p.deaths || 0) + 1;
      if (caster) {
        caster.kills = (caster.kills || 0) + 1;
        caster.score = caster.kills;
      }
      if (state.mode === 'tdm_5v5' && (ownerTeam === 'alpha' || ownerTeam === 'bravo')) {
        state.teamScores[ownerTeam] = (state.teamScores[ownerTeam] || 0) + 1;
      }
      if (v.uid === state.localUid) {
        state.localHp = 0;
        state.localAlive = false;
      } else if (root.CombatSystem) {
        root.CombatSystem.upsertRemoteAvatar(v.uid, { alive: false, hp: 0 });
      }
      pushKillFeed(ownerName, p.name || 'RUNNER', 'nuke', false, ownerTeam);
    }
    if (victims.length === 0) {
      pushKillFeed(ownerName, 'HOSTILES', 'nuke', false, ownerTeam);
    }
    state.finalKill = {
      killerUid: ownerUid,
      killerName: ownerName,
      victimName: victims.length > 1 ? `${victims.length} HOSTILES` : ((victims[0] && victims[0].rec.name) || 'HOSTILES'),
      weapon: 'TACTICAL NUKE',
      headshot: false,
      team: ownerTeam
    };
    showBanner('TACTICAL NUKE DETONATED', `${ownerName.toUpperCase()} ELIMINATED ALL HOSTILES`, 3600);
    if (state.phase === 'live') {
      setTimeout(() => {
        if (state.role === 'host' && state.phase === 'live') {
          const winName = state.mode === 'tdm_5v5'
            ? (ownerTeam === 'bravo' ? 'BRAVO SQUAD' : 'ALPHA SQUAD')
            : ownerName;
          hostBeginMapVote(ownerUid, winName, state.mode === 'tdm_5v5' ? ownerTeam : '');
        }
      }, 3600);
    }
    emitState();
  }

  function reportNukeLaunch(ownerName) {
    const cleanName = String(ownerName || state.localName || 'RUNNER').slice(0, 24);
    const localRec = state.players.get(state.localUid);
    const ownerTeam = (localRec && localRec.team) || '';
    if (state.role === 'host') {
      broadcastGame({ t: 'nuke_launch', ownerName: cleanName, ownerUid: state.localUid, ownerTeam });
    } else if (state.role === 'client') {
      sendToHostGame({ t: 'nuke_launch', ownerName: cleanName, ownerTeam });
    }
  }

  function reportNukeDetonate(ownerName) {
    const cleanName = String(ownerName || state.localName || 'RUNNER').slice(0, 24);
    if (state.role === 'host') {
      hostResolveNukeDetonate(state.localUid, cleanName);
    } else if (state.role === 'client') {
      sendToHostGame({ t: 'nuke_detonate', ownerName: cleanName });
    } else {
      pushKillFeed(cleanName, 'HOSTILES', 'nuke', false);
      showBanner('TACTICAL NUKE DETONATED', `${cleanName.toUpperCase()} ELIMINATED ALL HOSTILES`, 3600);
    }
  }

  function healLocalPlayer(amount) {
    const add = Math.max(0, Number(amount) || 0);
    if (!state.localAlive || add <= 0) return false;
    state.localHp = Math.min(100, Math.round(state.localHp + add));
    const localRecord = state.players.get(state.localUid);
    if (localRecord) {
      localRecord.hp = state.localHp;
    }
    emitState();
    return true;
  }

  const exported = {
    TDM_WIN_KILLS,
    TDM_TEAM_SIZE,
    TDM_TARGET_PLAYERS,
    TDM_MAX_HUMANS,
    FFA_WIN_KILLS,
    GUN_GAME_LADDER,
    GUN_GAME_WIN_TIERS,
    FFA_TARGET_PLAYERS,
    setCallbacks: (cbs) => Object.assign(callbacks, cbs || {}),
    setArenaSpawns,
    setArenaLevelData,
    getArenaLevelData,
    startSoloArena,
    startSoloTdm,
    startSoloFfa,
    startSoloWarmup,
    hostLobby,
    joinLobby,
    joinByCode,
    leaveSession,
    requestRematch,
    castMapVote,
    computeVoteTally,
    planLobbyAutoFill,
    reconcileLobbyBots,
    pickTdmSpawn,
    reportWeaponFire,
    reportVoidFall,
    requestImmediateRespawn,
    reportShot,
    reportNukeLaunch,
    reportNukeDetonate,
    applyWarmupDamage,
    applyBotDamage,
    canBotDamageTarget,
    reportBotPose,
    reportBotShot,
    sendChatMessage,
    sendBotChatMessage,
    update,
    healLocalPlayer,
    devHealLocal: () => {
      if (state.role === 'host' || state.role === 'client') return false;
      state.localHp = 100;
      state.localAlive = true;
      state.respawnTimer = 0;
      const localRecord = state.players.get(state.localUid);
      if (localRecord) {
        localRecord.hp = 100;
        localRecord.alive = true;
      }
      emitState();
      return true;
    },
    pushWarmupKill: (botName, weapon, headshot) => pushKillFeed(state.localName || 'You', botName, weapon, headshot),
    getState: getPublicState
  };

  root.NetcodeSystem = exported;
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
