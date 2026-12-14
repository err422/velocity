// First-person combat engine: weapon firing/recoil/reload/scope, hitscan occlusion,
// pooled tracers & shatter bursts, holographic targets (Sandbox Range + Gauntlet courses),
// Solo Arena Warmup hologram bots, and interpolated remote WebRTC player avatars.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.CombatSystem = factory(root);
  }
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';

  const MISSED_TARGET_PENALTY_SEC = 1.0;
  const DUEL_WIN_ROUNDS = 5;
  const FFA_WIN_KILLS = 15;
  const SLOTS = Object.freeze(['primary', 'secondary', 'melee']);
  const AVATAR_HITBOX = Object.freeze({
    bodyRadiusTop: 0.58,
    bodyRadiusBottom: 0.52,
    bodyHeight: 1.52,
    bodyCenterY: 0.76,
    headRadius: 0.36,
    headCenterY: 1.78
  });

  // ---------- Pure Testable Helpers ----------
  function pickBestDynamicHit(dynHits, closestWorldDist) {
    if (!Array.isArray(dynHits) || dynHits.length === 0) return null;
    const maxDist = (typeof closestWorldDist === 'number' ? closestWorldDist : Infinity) + 0.05;
    let firstValid = null;
    for (let i = 0; i < dynHits.length; i++) {
      const h = dynHits[i];
      if (h && h.distance <= maxDist) {
        firstValid = h;
        break;
      }
    }
    if (!firstValid) return null;
    const ud0 = (firstValid.object && firstValid.object.userData) || {};
    if (ud0.hitbox === 'body') {
      const targetKey = ud0.remoteUid != null
        ? ('p:' + ud0.remoteUid)
        : (typeof ud0.botIndex === 'number' ? ('b:' + ud0.botIndex) : null);
      if (targetKey) {
        for (let i = 0; i < dynHits.length; i++) {
          const h = dynHits[i];
          if (!h || h.distance > maxDist || h.distance > firstValid.distance + 0.65) continue;
          const ud = (h.object && h.object.userData) || {};
          if (ud.hitbox !== 'head') continue;
          const key = ud.remoteUid != null
            ? ('p:' + ud.remoteUid)
            : (typeof ud.botIndex === 'number' ? ('b:' + ud.botIndex) : null);
          if (key === targetKey) return h;
        }
      }
    }
    return firstValid;
  }

  function pointToSegmentDistanceSq(px, py, pz, ax, ay, az, bx, by, bz) {
    const abx = bx - ax;
    const aby = by - ay;
    const abz = bz - az;
    const apx = px - ax;
    const apy = py - ay;
    const apz = pz - az;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let t = abLenSq > 1e-8 ? (apx * abx + apy * aby + apz * abz) / abLenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + abx * t - px;
    const cy = ay + aby * t - py;
    const cz = az + abz * t - pz;
    return cx * cx + cy * cy + cz * cz;
  }

  function filterNukeTargets(targetsList, ownerUid, ownerTeam) {
    if (!Array.isArray(targetsList)) return [];
    const cleanOwner = ownerUid != null ? String(ownerUid) : '';
    const cleanTeam = ownerTeam ? String(ownerTeam) : '';
    return targetsList.filter((t) => {
      if (!t || t.alive === false) return false;
      if (cleanOwner && String(t.uid) === cleanOwner) return false;
      if (cleanTeam && t.team && String(t.team) === cleanTeam) return false;
      return true;
    });
  }

  function shouldUnscopeOnFire(weaponId, build) {
    if (build && build.stayScopedOnFire) return false;
    if (weaponId === 'scout') return false;
    return weaponId === 'awp';
  }

  function canFireWithCooldown(fireCooldown, isBurstFollowup) {
    if (isBurstFollowup) return true;
    return !(Number(fireCooldown) > 0);
  }

  function advanceAdsProgress(progress, adsTarget, dt, duration) {
    const current = Math.max(0, Math.min(1, Number(progress) || 0));
    const deltaTime = Math.max(0, Number(dt) || 0);
    const transitionTime = Math.max(0.08, Number(duration) || 0.20);
    const step = deltaTime / transitionTime;
    return adsTarget
      ? Math.min(1, current + step)
      : Math.max(0, current - step * 1.25);
  }

  function advanceChronoState(weight, targetActive, dt, rampIn, rampOut) {
    const current = Math.max(0, Math.min(1, Number(weight) || 0));
    const deltaTime = Math.max(0, Number(dt) || 0);
    const inDur = Math.max(0.04, Number(rampIn) || 0.14);
    const outDur = Math.max(0.04, Number(rampOut) || 0.14);
    return targetActive
      ? Math.min(1, current + deltaTime / inDur)
      : Math.max(0, current - deltaTime / outDur);
  }

  function computeGauntletSummary(rawTime, targetsHit, targetsTotal) {
    const cleanRaw = Math.max(0, Number(rawTime) || 0);
    const total = Math.max(0, Math.floor(Number(targetsTotal) || 0));
    const hit = Math.max(0, Math.min(total, Math.floor(Number(targetsHit) || 0)));
    const missed = total - hit;
    const penaltySec = missed * MISSED_TARGET_PENALTY_SEC;
    const finalTime = Math.round((cleanRaw + penaltySec) * 1000) / 1000;
    return {
      rawTime: Math.round(cleanRaw * 1000) / 1000,
      targetsHit: hit,
      targetsTotal: total,
      missed,
      penaltySec,
      finalTime,
      cleanRun: total > 0 && missed === 0
    };
  }

  function evaluateDuelRoundResult(scores, winnerUid, winRounds) {
    const target = winRounds || DUEL_WIN_ROUNDS;
    const next = { ...(scores || {}) };
    if (winnerUid) {
      next[winnerUid] = (next[winnerUid] || 0) + 1;
    }
    let matchWinner = null;
    for (const uid of Object.keys(next)) {
      if (next[uid] >= target) {
        matchWinner = uid;
        break;
      }
    }
    return { scores: next, matchWinner, isMatchOver: matchWinner !== null };
  }

  function evaluateFfaScoreboard(playersMap, winKills) {
    const target = winKills || FFA_WIN_KILLS;
    const list = Object.values(playersMap || {}).map((p) => ({
      uid: p.uid,
      name: p.name || 'Runner',
      kills: Number(p.kills) || 0,
      deaths: Number(p.deaths) || 0
    }));
    list.sort((a, b) => (b.kills - a.kills) || (a.deaths - b.deaths) || a.name.localeCompare(b.name));
    const leader = list[0] || null;
    const matchWinner = leader && leader.kills >= target ? leader.uid : null;
    return { scoreboard: list, matchWinner, isMatchOver: matchWinner !== null };
  }

  function chooseBotMovementIntent(distance, preferredRange, lowAmmo, roll) {
    if (root.BotAISystem && typeof root.BotAISystem.chooseBotMovementIntent === 'function') {
      return root.BotAISystem.chooseBotMovementIntent(distance, preferredRange, lowAmmo, roll);
    }
    const d = Math.max(0, Number(distance) || 0);
    const preferred = Math.max(1, Number(preferredRange) || 1);
    const r = Math.max(0, Math.min(0.999999, Number(roll) || 0));
    if (lowAmmo) return 'reload';
    if (d > preferred * 1.25) return 'advance';
    if (d < preferred * 0.62) return 'disengage';
    if (r < 0.14) return 'hold';
    if (r < 0.62) return 'strafe';
    if (r < 0.84) return 'reposition';
    return 'advance';
  }

  function advanceTriggerCharge(progress, held, dt, chargeTimeSec) {
    const cur = Math.max(0, Math.min(1, Number(progress) || 0));
    const delta = Math.max(0, Number(dt) || 0);
    const dur = Math.max(0.05, Number(chargeTimeSec) || 0.20);
    if (held) {
      const next = Math.min(1, cur + delta / dur);
      return { progress: next, readyToFire: next >= 1 };
    }
    const next = Math.max(0, cur - (delta / dur) * 2.6);
    return { progress: next, readyToFire: false };
  }

  function stepShellReload(reloadState, dt, build, ammo) {
    const delta = Math.max(0, Number(dt) || 0);
    const magSize = Math.max(1, (build && build.magSize) || 6);
    const insertTime = Math.max(0.12, (build && build.shellInsertTime) || 0.36);
    const closeTime = Math.max(0.12, (build && build.shellCloseTime) || 0.32);
    let phase = (reloadState && reloadState.phase) || 'none';
    let timer = Math.max(0, Number(reloadState && reloadState.timer) || 0);
    let duration = Math.max(0.01, Number(reloadState && reloadState.duration) || 0.32);
    const interruptQueued = Boolean(reloadState && reloadState.interruptQueued);
    let curAmmo = Math.max(0, Math.min(magSize, Number(ammo) || 0));
    let shellInserted = false;
    let done = false;
    let event = 'none';

    if (phase === 'open') {
      if (interruptQueued && curAmmo > 0) {
        phase = 'close';
        duration = closeTime * 0.65;
        timer = duration;
        event = 'close_start';
      } else {
        timer -= delta;
        if (timer <= 0) {
          if (curAmmo >= magSize || (interruptQueued && curAmmo > 0)) {
            phase = 'close';
            duration = closeTime;
            timer = duration;
            event = 'close_start';
          } else {
            phase = 'insert';
            duration = insertTime;
            timer = insertTime;
            event = 'insert_start';
          }
        }
      }
    } else if (phase === 'insert') {
      timer -= delta;
      if (timer <= 0) {
        curAmmo = Math.min(magSize, curAmmo + 1);
        shellInserted = true;
        if (curAmmo >= magSize || interruptQueued) {
          phase = 'close';
          duration = closeTime;
          timer = closeTime;
          event = 'close_start';
        } else {
          phase = 'insert';
          duration = insertTime;
          timer = insertTime;
          event = 'insert_next';
        }
      }
    } else if (phase === 'close') {
      timer -= delta;
      if (timer <= 0) {
        phase = 'none';
        timer = 0;
        duration = 0;
        done = true;
        event = 'done';
      }
    }

    return {
      phase,
      timer: Math.max(0, timer),
      duration,
      interruptQueued,
      ammo: curAmmo,
      shellInserted,
      done,
      event
    };
  }

  function chooseReloadVariant(weaponId, curAmmo, build) {
    const ammo = Math.max(0, Math.floor(Number(curAmmo) || 0));
    const reloadMode = (build && build.reloadMode) || 'mag';
    if (weaponId === 'revolver') {
      return ammo <= 0 ? 'speedloader' : 'shell';
    }
    if (reloadMode === 'shell') {
      return 'shell';
    }
    if (weaponId === 'sawedoff' || weaponId === 'akimbo') {
      return 'standard';
    }
    return ammo > 0 ? 'tactical' : 'standard';
  }

  function advanceKatanaDeflect(energy, active, held, dt, cfg) {
    const c = cfg || {};
    const maxSec = Math.max(0.25, Number(c.deflectMaxSec ?? c.deflectMaxDurationSec) || 4.0);
    const rechargeSec = Math.max(0.5, Number(c.deflectRechargeSec) || 3.5);
    const minPct = Math.max(0.05, Math.min(0.95, Number(c.deflectMinCharge ?? c.deflectMinChargePct) || 0.30));
    let nextEnergy = Math.max(0, Math.min(1, Number(energy)));
    if (!Number.isFinite(nextEnergy)) nextEnergy = 1;
    const delta = Math.max(0, Number(dt) || 0);
    const canEngage = Boolean(held) && (active ? nextEnergy > 0.0005 : nextEnergy >= minPct);
    let nextActive = false;
    let depleted = false;
    if (canEngage) {
      nextActive = true;
      nextEnergy = Math.max(0, nextEnergy - delta / maxSec);
      if (nextEnergy <= 0.0001) {
        nextEnergy = 0;
        nextActive = false;
        depleted = true;
      }
    } else {
      nextActive = false;
      nextEnergy = Math.min(1, nextEnergy + delta / rechargeSec);
    }
    return {
      energy: nextEnergy,
      active: nextActive,
      depleted,
      canEngage: nextActive || nextEnergy >= minPct
    };
  }

  // If running in Node unit tests without THREE, return pure helpers
  if (!root.THREE || typeof document === 'undefined') {
    return {
      MISSED_TARGET_PENALTY_SEC,
      DUEL_WIN_ROUNDS,
      FFA_WIN_KILLS,
      SLOTS,
      AVATAR_HITBOX,
      pickBestDynamicHit,
      pointToSegmentDistanceSq,
      filterNukeTargets,
      shouldUnscopeOnFire,
      canFireWithCooldown,
      advanceAdsProgress,
      advanceChronoState,
      advanceTriggerCharge,
      stepShellReload,
      chooseReloadVariant,
      advanceKatanaDeflect,
      computeGauntletSummary,
      evaluateDuelRoundResult,
      evaluateFfaScoreboard,
      chooseBotMovementIntent
    };
  }

  const THREE = root.THREE;
  const KS = root.KnivesSystem;
  const LS = root.LoadoutsSystem;

  // ---------- Runtime State ----------
  let worldScene = null;
  let fxGroup = null;
  let targetGroup = null;
  let avatarGroup = null;

  function makeFallbackBuild(weaponId) {
    if (LS && typeof LS.resolveWeaponBuild === 'function') {
      return LS.resolveWeaponBuild(weaponId, {});
    }
    const base = (KS && KS.WEAPON_TYPES && KS.WEAPON_TYPES[weaponId]) || {
      id: weaponId, name: weaponId.toUpperCase(), shortName: weaponId.toUpperCase(),
      magSize: 30, rpm: 600, fireInterval: 0.1, damageBody: 34, damageHead: 100,
      reloadTime: 1.75, auto: weaponId === 'rifle' || weaponId === 'smg', range: 240,
      spreadHip: 0.011, spreadAds: 0.002, spreadMove: 0.011, recoilPitch: 0.014, recoilYaw: 0.007
    };
    return {
      weaponId: base.id || weaponId,
      name: base.name,
      shortName: base.shortName || base.name,
      auto: !!base.auto,
      attachments: {},
      damageBody: base.damageBody || 34,
      damageHead: base.damageHead || 100,
      pellets: 1,
      pelletSpread: 0,
      falloffStart: 50,
      falloffEnd: 160,
      minFalloffMul: 0.72,
      armorPen: 1.0,
      rpm: base.rpm || 600,
      fireInterval: base.fireInterval || 0.1,
      magSize: base.magSize || 30,
      reloadTime: base.reloadTime || 1.75,
      range: base.range || 240,
      spreadHip: base.spreadHip || 0.011,
      spreadAds: base.spreadBase || 0.002,
      spreadMove: base.spreadMove || 0.011,
      recoilPitch: base.recoilPitch || 0.014,
      recoilYaw: base.recoilYaw || 0.007,
      adsTimeSec: 0.20,
      weightKg: 3.0,
      mobilityMult: 0.94,
      surfAirMult: 0.96,
      adsMoveMult: 0.65,
      opticType: weaponId === 'awp' ? 'sniper_var' : 'iron',
      adsZoom: weaponId === 'awp' ? 4.0 : 1.15,
      adsZoomAlt: weaponId === 'awp' ? 8.0 : 0,
      adsFovMul: weaponId === 'awp' ? 0.32 : 0.86,
      adsFovMulAlt: weaponId === 'awp' ? 0.17 : 0,
      adsSensMul: weaponId === 'awp' ? 0.40 : 0.88,
      adsSensMulAlt: weaponId === 'awp' ? 0.22 : 0,
      suppressed: false,
      tracerStyle: 'standard',
      ammoType: 'standard',
      isScopedOptic: weaponId === 'awp',
      hasChronoKit: false,
      chronoTimeScale: 1.0,
      chronoTier: 0,
      chronoRampIn: 0.14,
      chronoRampOut: 0.14,
      chronoAirSpreadMul: 1.0,
      chronoLabel: '',
      chargeTimeSec: weaponId === 'revolver' ? 0.20 : 0,
      altFireMode: weaponId === 'revolver' ? 'fan' : 'ads',
      fanDamageBody: weaponId === 'revolver' ? 68 : 0,
      fanDamageHead: weaponId === 'revolver' ? 118 : 0,
      fanFalloffStart: 12,
      fanFalloffEnd: 38,
      fanMinFalloffMul: 0.45,
      fanSpread: weaponId === 'revolver' ? 0.042 : 0,
      fanFireInterval: weaponId === 'revolver' ? 0.21 : 0.21,
      reloadMode: (weaponId === 'revolver' || weaponId === 'shotgun' || weaponId === 'leverslug') ? 'shell' : 'mag',
      speedloaderTime: weaponId === 'revolver' ? 1.48 : 0,
      shellOpenTime: weaponId === 'revolver' ? 0.40 : (weaponId === 'shotgun' || weaponId === 'leverslug') ? 0.27 : 0,
      shellInsertTime: weaponId === 'revolver' ? 0.36 : (weaponId === 'shotgun' || weaponId === 'leverslug') ? 0.34 : 0,
      shellCloseTime: weaponId === 'revolver' ? 0.32 : (weaponId === 'shotgun' || weaponId === 'leverslug') ? 0.34 : 0
    };
  }

  const state = {
    activeSlot: 'melee', // 'primary' | 'secondary' | 'melee'
    lastSlot: 'primary',
    loadoutName: 'Assault Runner',
    builds: {
      primary: makeFallbackBuild('rifle'),
      secondary: makeFallbackBuild('deagle')
    },
    ammo: { primary: 30, secondary: 7 },
    fireCooldown: 0,
    reloading: false,
    reloadTimer: 0,
    reloadDuration: 0,
    reloadVariant: 'standard', // 'standard' | 'tactical' | 'speedloader' | 'shell'
    reloadWasEmpty: false,
    reloadPhase: 'none', // 'none' | 'open' | 'insert' | 'close'
    reloadPhaseTimer: 0,
    reloadPhaseDuration: 0,
    reloadInterruptQueued: false,
    chargeHeld: false,
    chargeProgress: 0,
    chargeReadyToFire: false,
    chargeRatchetStage: 0,
    cylinderIndex: 0,
    adsHeld: false,
    adsProgress: 0,
    scopeAltZoom: false,
    scopeStage: 0, // 0 = hip, 1 = ADS/Scope primary, 2 = Variable 8x zoom
    chronoWeight: 0,
    chronoTimeScale: 1.0,
    chronoTier: 0,
    chronoActive: false,
    chronoLabel: '',
    spreadBloom: 0,
    hitmarkerTimer: 0,
    hitmarkerHeadshot: false,
    hitmarkerKill: false,
    hitmarkerArmor: false,
    hitmarkerArmorCracked: false,
    damageFlashTimer: 0,
    // 2-Plate CoD Tactical Armor Vest (+100 armor = 2 x 50 plates)
    armor: 100,
    maxArmor: 100,
    sparePlates: 2,
    maxSparePlates: 4,
    plating: false,
    plateTimer: 0,
    plateDuration: 1.45,
    sandboxArmorEnabled: false,
    // Lethal, Tactical & 3 MW2019-Style Perks
    lethalId: 'frag',
    tacticalId: 'flashbang',
    perks: ['eod', 'ghost', 'amped'],
    lethalCount: 1,
    lethalMax: 1,
    tacticalCount: 1,
    tacticalMax: 1,
    restockTimer: 0,
    cookingLethal: false,
    cookTimer: 0,
    cookMax: 3.5,
    // Burst & Akimbo
    burstRemaining: 0,
    burstTimer: 0,
    burstReady: false,
    akimboSide: 'right',
    // Katana melee, slash-dash & time-limited RMB deflect
    katanaSlashCombo: 0,
    katanaDashCooldown: 0,
    katanaDashTimer: 0,
    katanaDeflectHeld: false,
    katanaDeflectActive: false,
    katanaDeflectEnergy: 1.0,
    katanaDeflectFlash: 0,
    // Persistent Scorestreaks & special weapons
    scorestreakId: 'rpg',
    scorestreakPoints: 0,
    activeScorestreakWeapon: '',
    scorestreakAmmo: 0,
    scorestreakMaxAmmo: 0,
    minigunSpin: 0,
    minigunHeld: false,
    mglDrumAngle: 0,
    currentLifeKillStreak: 0,
    nukeState: {
      active: false,
      phase: 'idle',
      timer: 0,
      maxTimer: 4.4,
      ownerName: '',
      ownerUid: '',
      ownerTeam: '',
      isLocal: false,
      flashAlpha: 0,
      shake: 0
    },
    lastPlayerPos: new THREE.Vector3(),
    lastPlayerDir: new THREE.Vector3(0, 0, -1),
    lastPlayerAirborne: false,
    lastPlayerSliding: false,
    lastPlayerWallrunning: false,
    lastPlayerSpeed: 0,
    multiKillCount: 0,
    lastKillTimestampMs: 0
  };
  let onWeaponXpCb = null;
  let onCombatKillCb = null;
  let onNukeEventCb = null;
  const projectiles = [];
  const activeBeams = [];
  const activeShockwaves = [];
  let nukeFx = null;

  // Reusable scratch vectors (zero per-frame allocations)
  const _rayOrigin = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _combatRay = new THREE.Raycaster();

  // Dedicated scratch state for local warmup bot navigation, sight and firing.
  const _botOrigin = new THREE.Vector3();
  const _botDirection = new THREE.Vector3();
  const _botTargetPos = new THREE.Vector3();
  const _botPredictedTarget = new THREE.Vector3();
  const _botToTarget = new THREE.Vector3();
  const _botForward = new THREE.Vector3();
  const _botRight = new THREE.Vector3();
  const _botUp = new THREE.Vector3();
  const _botAimRight = new THREE.Vector3();
  const _botAimUp = new THREE.Vector3();
  const _botAimTarget = new THREE.Vector3();
  const _botVelocityEstimate = new THREE.Vector3();
  const _botDesiredDir = new THREE.Vector3();
  const _botCandidateDir = new THREE.Vector3();
  const _botSteerBest = new THREE.Vector3();
  const _botEndPoint = new THREE.Vector3();
  const BOT_STEER_ANGLES = [0, 0.42, -0.42, 0.86, -0.86, 1.32, -1.32, Math.PI];
  function getBotArchetypes() {
    if (root.BotAISystem && Array.isArray(root.BotAISystem.BOT_ARCHETYPES) && root.BotAISystem.BOT_ARCHETYPES.length) {
      return root.BotAISystem.BOT_ARCHETYPES;
    }
    return [{ role: 'ENTRY', name: 'AI · VEX', weapon: 'rifle', color: 0xff6b55 }];
  }

  // Pooled bullet tracers
  const VI = root.VelocityInternal || {};
  let fxPool = null;
  // Holographic Targets (Range or Gauntlet)
  let targets = [];
  let targetMode = 'none'; // 'none' | 'range' | 'gauntlet'
  let rangeStats = { hits: 0, headshots: 0, total: 0, startTime: 0, clearTime: 0, active: false };
  let rangeResetMesh = null;
  let rangeBoardCanvas = null;
  let rangeBoardTex = null;
  let rangeBoardMesh = null;
  let gauntletHits = 0;
  let gauntletTotal = 0;
  let onTargetProgressCb = null;

  // Solo Warmup Hologram Bots
  let warmupBots = [];
  let warmupSpawns = [];
  let warmupEnabled = false;
  let warmupKills = 0;
  let onWarmupKillCb = null;

  // Remote WebRTC Player Avatars and host-authoritative arena AI.
  const remoteAvatars = new Map();
  const arenaBotAi = new Map();

  function ensureInit(targetScene) {
    if (worldScene === targetScene && fxGroup) return;
    worldScene = targetScene;

    fxGroup = new THREE.Group();
    fxGroup.name = 'combat_fx';
    worldScene.add(fxGroup);

    targetGroup = new THREE.Group();
    targetGroup.name = 'combat_targets';
    worldScene.add(targetGroup);

    avatarGroup = new THREE.Group();
    avatarGroup.name = 'combat_avatars';
    worldScene.add(avatarGroup);

    if (!fxPool && typeof VI.createCombatFxPool === "function") {
      fxPool = VI.createCombatFxPool(fxGroup, { tracerPoolSize: 42, sparkPoolSize: 72 });
    }
    if (root.EquipmentSystem && typeof root.EquipmentSystem.ensureInit === 'function') {
      root.EquipmentSystem.ensureInit(worldScene);
    }
  }

  function spawnTracer(startPos, endPos, colorHex) {
    if (fxPool) fxPool.spawnTracer(startPos, endPos, colorHex);
    if (root.KillcamSystem && typeof root.KillcamSystem.recordShotTracer === 'function' && startPos && endPos) {
      const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
      root.KillcamSystem.recordShotTracer(nowSec, startPos.x, startPos.y, startPos.z, endPos.x, endPos.y, endPos.z, colorHex);
    }
  }

  function spawnBurst(pos, colorHex, count = 8, speed = 6.5) {
    if (fxPool) fxPool.spawnBurst(pos, colorHex, count, speed);
  }
  // ---------- Loadout, Weapon Slot, True ADS & Full Mobility Management ----------
  function getScorestreakDef(id) {
    const key = id || state.scorestreakId || 'rpg';
    if (LS && LS.SCORESTREAKS && LS.SCORESTREAKS[key]) return LS.SCORESTREAKS[key];
    return {
      id: 'rpg', name: 'RPG-7 Launcher', shortName: 'RPG-7', cost: 300,
      type: 'weapon', weaponId: 'rpg', ammo: 3, fireInterval: 0.95,
      splashRadius: 7.2, maxDamage: 145, projectileSpeed: 46, rocketJumpImpulse: 22
    };
  }

  function makeScorestreakBuild(streakWeaponId) {
    const def = getScorestreakDef(streakWeaponId);
    const id = def.id;
    return {
      weaponId: id,
      name: def.name,
      shortName: def.shortName || id.toUpperCase(),
      auto: id === 'minigun',
      isScorestreak: true,
      attachments: {},
      damageBody: def.damageBody || def.maxDamage || 120,
      damageHead: def.damageHead || (def.maxDamage ? def.maxDamage * 1.2 : 200),
      pellets: 1,
      pelletSpread: 0,
      falloffStart: 90,
      falloffEnd: 240,
      minFalloffMul: 0.85,
      armorPen: 1.5,
      rpm: id === 'minigun' ? 1400 : 80,
      fireInterval: def.fireInterval || 0.5,
      magSize: def.ammo || 4,
      reloadTime: 1.0,
      range: 280,
      spreadHip: id === 'minigun' ? 0.022 : 0.002,
      spreadAds: id === 'minigun' ? 0.014 : 0.0005,
      spreadMove: id === 'minigun' ? 0.012 : 0.002,
      recoilPitch: id === 'railcannon' ? 0.055 : id === 'minigun' ? 0.007 : 0.036,
      recoilYaw: id === 'minigun' ? 0.006 : 0.008,
      kickbackForce: def.kickbackForce || (id === 'railcannon' ? 10.5 : id === 'rpg' ? 6.5 : 0),
      kickbackGroundLift: id === 'railcannon' ? 4.8 : id === 'rpg' ? 3.2 : 0,
      adsTimeSec: 0.22,
      weightKg: id === 'minigun' ? 7.2 : 5.4,
      mobilityMult: id === 'minigun' ? 0.80 : 0.88,
      surfAirMult: 0.90,
      adsMoveMult: 0.65,
      opticType: 'iron',
      adsZoom: 1.15,
      adsZoomAlt: 0,
      adsFovMul: 0.88,
      adsFovMulAlt: 0,
      adsSensMul: 0.88,
      adsSensMulAlt: 0,
      suppressed: false,
      tracerStyle: id === 'railcannon' ? 'cyan' : 'brass',
      ammoType: 'standard',
      isScopedOptic: false,
      hasChronoKit: false,
      chronoTimeScale: 1.0,
      chronoTier: 0,
      chargeTimeSec: 0,
      altFireMode: 'ads',
      reloadMode: 'mag',
      scorestreakDef: def
    };
  }

  function normalizeSlotName(slot) {
    if (slot === 'primary' || slot === 'secondary' || slot === 'melee') return slot;
    if (slot === 'scorestreak' && state.activeScorestreakWeapon) return 'scorestreak';
    if (slot === 'knife') return 'melee';
    if (LS && LS.WEAPON_SPECS && LS.WEAPON_SPECS[slot]) {
      return LS.WEAPON_SPECS[slot].slot === 'secondary' ? 'secondary' : 'primary';
    }
    if (slot === 'deagle' || slot === 'pistol' || slot === 'g18' || slot === 'akimbo' || slot === 'usps') return 'secondary';
    if (slot === 'rifle' || slot === 'famas' || slot === 'scar' || slot === 'honeybadger' ||
        slot === 'smg' || slot === 'mp7' || slot === 'shotgun' || slot === 'sawedoff' ||
        slot === 'leverslug' || slot === 'awp' || slot === 'dmr' || slot === 'scout' ||
        slot === 'katana' || slot === 'revolver') return 'primary';
    return 'melee';
  }

  function getActiveBuild(slot) {
    const s = normalizeSlotName(slot || state.activeSlot);
    if (s === 'scorestreak' && state.activeScorestreakWeapon) {
      return makeScorestreakBuild(state.activeScorestreakWeapon);
    }
    if (s === 'primary') return state.builds.primary;
    if (s === 'secondary') return state.builds.secondary;
    return null;
  }

  function getActiveWeaponType(slot) {
    const s = normalizeSlotName(slot || state.activeSlot);
    if (s === 'scorestreak' && state.activeScorestreakWeapon) return state.activeScorestreakWeapon;
    if (s === 'melee') return 'knife';
    const b = getActiveBuild(s);
    return b ? b.weaponId : 'rifle';
  }

  function applyLoadout(loadout, inventory, equippedWeaponSkins, equippedWeaponCamos) {
    const lo = loadout && typeof loadout === 'object' ? loadout : null;
    const pWid = (lo && lo.primary && lo.primary.weaponId) || 'rifle';
    const sWid = (lo && lo.secondary && lo.secondary.weaponId) || 'deagle';
    const pAtts = (lo && lo.primary && lo.primary.attachments) || {};
    const sAtts = (lo && lo.secondary && lo.secondary.attachments) || {};

    state.loadoutName = (lo && lo.name) || 'Custom Loadout';
    state.scorestreakId = (lo && lo.scorestreakId && LS && LS.SCORESTREAKS && LS.SCORESTREAKS[lo.scorestreakId])
      ? lo.scorestreakId
      : (state.scorestreakId || 'rpg');
    state.lethalId = (lo && lo.lethalId) || state.lethalId || 'frag';
    state.tacticalId = (lo && lo.tacticalId) || state.tacticalId || 'flashbang';
    state.perks = Array.isArray(lo && lo.perks) && lo.perks.length === 3
      ? lo.perks.slice(0, 3)
      : (state.perks || ['eod', 'ghost', 'amped']);
    state.builds.primary = LS ? LS.resolveWeaponBuild(pWid, pAtts) : makeFallbackBuild(pWid);
    state.builds.secondary = LS ? LS.resolveWeaponBuild(sWid, sAtts) : makeFallbackBuild(sWid);
    state.ammo.primary = state.builds.primary.magSize;
    state.ammo.secondary = state.builds.secondary.magSize;
    state.burstRemaining = 0;
    state.burstTimer = 0;
    state.burstReady = false;
    state.katanaDeflectHeld = false;
    state.katanaDeflectActive = false;
    clearReloadState();
    resetCharge();
    resetLifeEquipmentAndArmor();
    state.fireCooldown = 0;
    clearScope();

    if (root.ViewmodelSystem && KS) {
      const resolveSkin = (wt, slotSkinId) => {
        const inv = inventory || KS.createStarterInventory();
        let item = null;
        const prefId = slotSkinId || (equippedWeaponSkins && equippedWeaponSkins[wt]) || '';
        if (prefId) {
          item = (inv.weapons || []).find((w) => w.id === prefId && w.weaponType === wt) || null;
        }
        if (!item) item = KS.getEquippedWeapon(inv, wt);
        const camoOverride = equippedWeaponCamos && equippedWeaponCamos[wt];
        if (camoOverride && item) {
          return { ...item, skinId: camoOverride, floatValue: 0.01, patternSeed: 42 };
        }
        return item;
      };
      root.ViewmodelSystem.equipWeaponBuild(resolveSkin(pWid, lo && lo.primary && lo.primary.skinItemId), state.builds.primary.attachments);
      root.ViewmodelSystem.equipWeaponBuild(resolveSkin(sWid, lo && lo.secondary && lo.secondary.skinItemId), state.builds.secondary.attachments);
      if (lo && lo.melee && lo.melee.knifeItemId && inventory && Array.isArray(inventory.knives)) {
        const km = inventory.knives.find((k) => k.id === lo.melee.knifeItemId);
        if (km) root.ViewmodelSystem.equipKnife(km, false);
      }
      root.ViewmodelSystem.setActiveSlot(getActiveWeaponType(), false);
    }
    return { primary: state.builds.primary, secondary: state.builds.secondary };
  }

  // ---------- Perks, 2-Plate Armor Vest & Lethal/Tactical Actions ----------
  function hasPerk(perkId) {
    return Array.isArray(state.perks) && state.perks.includes(perkId);
  }

  function isArmorEnabled() {
    if (root.NetcodeSystem && typeof root.NetcodeSystem.getState === 'function') {
      const ns = root.NetcodeSystem.getState();
      if (ns && ns.isArena && (ns.mode === 'tdm_5v5' || ns.mode === 'ffa_4p')) {
        return true;
      }
      if (ns && (ns.role === 'warmup' || ns.mapId === 'sandbox')) {
        return Boolean(state.sandboxArmorEnabled);
      }
    }
    return Boolean(state.sandboxArmorEnabled && warmupEnabled);
  }

  function setSandboxArmorEnabled(enabled) {
    state.sandboxArmorEnabled = Boolean(enabled);
    if (state.sandboxArmorEnabled) {
      state.armor = state.maxArmor;
      state.sparePlates = 2;
    } else {
      state.armor = 0;
      state.sparePlates = 0;
      cancelArmorPlate();
    }
    for (const bot of warmupBots) {
      if (!bot) continue;
      bot.armor = state.sandboxArmorEnabled ? 100 : 0;
      bot.maxArmor = 100;
    }
    return state.sandboxArmorEnabled;
  }

  function cancelArmorPlate() {
    if (!state.plating) return false;
    state.plating = false;
    state.plateTimer = 0;
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.cancelPlateInsert === 'function') {
      root.ViewmodelSystem.cancelPlateInsert();
    }
    return true;
  }

  function startArmorPlate() {
    if (!isArmorEnabled()) return { started: false, reason: 'disabled' };
    if (state.plating) return { started: false, reason: 'already_plating' };
    if (state.armor >= state.maxArmor - 0.1) return { started: false, reason: 'full' };
    if (state.sparePlates <= 0) return { started: false, reason: 'no_plates' };
    if (state.cookingLethal) return { started: false, reason: 'cooking' };

    clearScope();
    if (state.reloading) clearReloadState();
    let dur = 1.45;
    if (hasPerk('quick_fix')) dur *= 0.80;
    if (hasPerk('amped')) dur *= 0.78;
    dur = Math.max(0.75, Number(dur.toFixed(2)));
    state.plating = true;
    state.plateDuration = dur;
    state.plateTimer = dur;
    if (root.WeaponAudio && typeof root.WeaponAudio.plateInsertStart === 'function') {
      root.WeaponAudio.plateInsertStart();
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.triggerPlateInsert === 'function') {
      root.ViewmodelSystem.triggerPlateInsert(dur);
    }
    return { started: true, duration: dur };
  }

  function resetLifeEquipmentAndArmor() {
    const armorOn = isArmorEnabled();
    state.armor = armorOn ? state.maxArmor : 0;
    state.sparePlates = armorOn ? 2 : 0;
    cancelArmorPlate();
    state.lethalCount = state.lethalMax;
    state.tacticalCount = state.tacticalMax;
    state.restockTimer = 0;
    state.cookingLethal = false;
    state.cookTimer = 0;
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setCookState === 'function') {
      root.ViewmodelSystem.setCookState(false, 0);
    }
    if (root.EquipmentSystem && typeof root.EquipmentSystem.resetPlayerFx === 'function') {
      root.EquipmentSystem.resetPlayerFx();
    }
  }

  function absorbLocalPlayerDamage(rawDmg, opts) {
    const o = opts || {};
    let dmg = Math.max(0, Number(rawDmg) || 0);
    if (o.isExplosive && hasPerk('eod')) {
      dmg = Math.round(dmg * 0.60);
    }
    if (!isArmorEnabled() || state.armor <= 0 || o.bypassArmor) {
      return { hpDamage: dmg, armorAbsorbed: 0, hitArmor: false, armorCracked: false };
    }
    const ES = root.EquipmentSystem;
    const res = ES && typeof ES.computeArmorDamage === 'function'
      ? ES.computeArmorDamage(dmg, state.armor, 100, { bypassArmor: o.bypassArmor })
      : { armor: Math.max(0, state.armor - dmg), armorAbsorbed: Math.min(state.armor, dmg), hpDamage: Math.max(0, dmg - state.armor), hitArmor: true, armorCracked: state.armor <= dmg };
    state.armor = res.armor;
    if (res.armorCracked && root.WeaponAudio && typeof root.WeaponAudio.armorCrack === 'function') {
      root.WeaponAudio.armorCrack();
    }
    return {
      hpDamage: Math.round(res.hpDamage),
      armorAbsorbed: Math.round(res.armorAbsorbed),
      hitArmor: res.hitArmor,
      armorCracked: res.armorCracked
    };
  }

  function beginLethal() {
    return { ok: false, disabled: true };
  }

  function releaseLethal() {
    state.cookingLethal = false;
    state.cookTimer = 0;
    return { ok: false, disabled: true };
  }

  function useTactical() {
    return { ok: false, disabled: true };
  }

  function applyWarmupBotDamage(bot, rawDmg, opts) {
    if (!bot || !bot.alive) return { killed: false, hitArmor: false, armorCracked: false };
    const o = opts || {};
    const armorOn = isArmorEnabled();
    let hitArmor = false;
    let armorCracked = false;
    let hpDmg = rawDmg;
    if (armorOn && (bot.armor || 0) > 0 && !o.bypassArmor) {
      const ES = root.EquipmentSystem;
      const res = ES && typeof ES.computeArmorDamage === 'function'
        ? ES.computeArmorDamage(rawDmg, bot.armor, bot.hp, { armorPen: o.armorPen })
        : { armor: Math.max(0, bot.armor - rawDmg), hp: Math.max(0, bot.hp - Math.max(0, rawDmg - bot.armor)), hitArmor: true, armorCracked: bot.armor <= rawDmg };
      bot.armor = res.armor;
      bot.hp = res.hp;
      hitArmor = res.hitArmor;
      armorCracked = res.armorCracked;
      hpDmg = res.hpDamage;
    } else {
      bot.hp = Math.max(0, bot.hp - rawDmg);
    }
    const ratio = Math.max(0, bot.hp / 100);
    if (bot.visual && bot.visual.hpFill) {
      bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
      bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
      bot.visual.hpFill.material.color.setHex(
        (bot.armor || 0) > 0 ? 0x38b6ff : (ratio > 0.5 ? 0x62f58a : ratio > 0.25 ? 0xffc857 : 0xff4d6d)
      );
    }
    const killed = bot.hp <= 0;
    if (killed) {
      bot.alive = false;
      bot.armor = 0;
      bot.respawnTimer = 2.4;
      bot.chronoTier = 0;
      bot.grapplePoint = null;
      if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
        VI.triggerAvatarDeath(bot.visual, {
          avatarYaw: bot.yaw,
          hitDirX: o.hitDirX,
          hitDirZ: o.hitDirZ,
          isHeadshot: Boolean(o.isHeadshot)
        });
      } else if (bot.visual && bot.visual.group) {
        bot.visual.group.visible = false;
      }
      updateAvatarChronoVisual(bot.visual, 0, 0);
      updateAvatarGrappleVisual(bot.visual, null, null);
      warmupKills += 1;
      if (root.EquipmentSystem && typeof root.EquipmentSystem.spawnEnemyDeathDrops === 'function') {
        root.EquipmentSystem.spawnEnemyDeathDrops(bot.pos, { armorEnabled: armorOn });
      }
      if (hasPerk('quick_fix') && root.NetcodeSystem && typeof root.NetcodeSystem.healLocalPlayer === 'function') {
        root.NetcodeSystem.healLocalPlayer(45);
      }
    }
    return { killed, hitArmor, armorCracked, hpDmg };
  }

  function buildEquipmentCallbacks() {
    const ES = root.EquipmentSystem;
    return {
      onExplosiveDamage: (ev) => {
        if (!ev || !ev.pos) return;
        const armorOn = isArmorEnabled();
        // Damage warmup bots
        if (warmupEnabled) {
          for (const bot of warmupBots) {
            if (!bot || !bot.alive) continue;
            if (bot.uid === ev.ownerUid) continue;
            const d = _tmpA.set(bot.pos.x, bot.pos.y + 1.0, bot.pos.z).distanceTo(ev.pos);
            if (d > ev.radius) continue;
            if (ev.isDirectional && ev.forward) {
              _tmpB.set(bot.pos.x - ev.pos.x, 0, bot.pos.z - ev.pos.z).normalize();
              if (_tmpB.dot(ev.forward) < 0.25) continue;
            }
            const dmg = ES.computeExplosiveFalloff(d, ev.radius, ev.maxDamage, 0.25);
            if (dmg <= 0) continue;
            const res = applyWarmupBotDamage(bot, dmg, {});
            if (ev.isLocal) {
              triggerHitmarker(false, res.killed, { hitArmor: res.hitArmor, armorCracked: res.armorCracked });
              if (res.killed) {
                if (root.BotAISystem && typeof root.BotAISystem.recordPlayerKill === 'function') root.BotAISystem.recordPlayerKill();
                recordCombatKill({ weaponId: ev.weaponId, isBot: true, isHeadshot: false, distance: d });
                if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: ev.weaponId, weaponId: ev.weaponId, isHeadshot: false, totalKills: warmupKills });
              }
            }
          }
        }
        // Damage arena players/bots via NetcodeSystem
        if (root.NetcodeSystem && typeof root.NetcodeSystem.reportShot === 'function' && ev.isLocal) {
          const localTeam = getLocalTeam();
          for (const [uid, av] of remoteAvatars) {
            if (!av || !av.alive) continue;
            if (localTeam && av.team && av.team === localTeam) continue;
            const d = _tmpA.set(av.pos.x, av.pos.y + 1.0, av.pos.z).distanceTo(ev.pos);
            if (d > ev.radius) continue;
            const dmg = ES.computeExplosiveFalloff(d, ev.radius, ev.maxDamage, 0.25);
            if (dmg <= 0) continue;
            root.NetcodeSystem.reportShot({
              fired: true,
              hitKind: 'player',
              hitId: uid,
              damage: dmg,
              slot: ev.weaponId,
              weaponId: ev.weaponId,
              isHeadshot: false,
              distance: d,
              isExplosive: true
            });
          }
        }
        // Damage local player (self-damage or enemy bot explosive)
        if (state.lastPlayerPos) {
          const dSelf = state.lastPlayerPos.distanceTo(ev.pos);
          if (dSelf <= ev.radius) {
            const selfScale = ev.isLocal ? 0.65 : 1.0;
            const dmg = Math.round(ES.computeExplosiveFalloff(dSelf, ev.radius, ev.maxDamage, 0.22) * selfScale);
            if (dmg > 0 && root.NetcodeSystem) {
              if (typeof root.NetcodeSystem.applyWarmupDamage === 'function' && !isTdmMode() && (!root.NetcodeSystem.getState || root.NetcodeSystem.getState().role === 'warmup')) {
                root.NetcodeSystem.applyWarmupDamage(dmg, ev.ownerName || 'EXPLOSIVE', ev.weaponId, false, { isExplosive: true });
              } else if (typeof root.NetcodeSystem.applyBotDamage === 'function' && !ev.isLocal) {
                root.NetcodeSystem.applyBotDamage(ev.ownerUid, root.NetcodeSystem.getState().localUid, dmg, ev.weaponId, false, { isExplosive: true });
              }
            }
          }
        }
      },
      onBurnZoneTick: (ev) => {
        if (!ev || !ev.pos) return;
        if (warmupEnabled) {
          for (const bot of warmupBots) {
            if (!bot || !bot.alive) continue;
            const d = _tmpA.set(bot.pos.x, bot.pos.y + 0.6, bot.pos.z).distanceTo(ev.pos);
            if (d <= ev.radius) {
              const res = applyWarmupBotDamage(bot, ev.damage, {});
              if (ev.isLocal) {
                triggerHitmarker(false, res.killed, { hitArmor: res.hitArmor, armorCracked: res.armorCracked });
                if (res.killed && onWarmupKillCb) {
                  onWarmupKillCb({ botName: bot.name, slot: 'thermite', weaponId: 'thermite', isHeadshot: false, totalKills: warmupKills });
                }
              }
            }
          }
        }
        if (ev.isLocal && root.NetcodeSystem && typeof root.NetcodeSystem.reportShot === 'function') {
          const localTeam = getLocalTeam();
          for (const [uid, av] of remoteAvatars) {
            if (!av || !av.alive) continue;
            if (localTeam && av.team && av.team === localTeam) continue;
            const d = _tmpA.set(av.pos.x, av.pos.y + 0.6, av.pos.z).distanceTo(ev.pos);
            if (d <= ev.radius) {
              root.NetcodeSystem.reportShot({
                fired: true, hitKind: 'player', hitId: uid, damage: ev.damage,
                slot: 'thermite', weaponId: 'thermite', isHeadshot: false, distance: d, isExplosive: true
              });
            }
          }
        }
      },
      onDirectEquipmentHit: (ev) => {
        if (!ev || !ev.bot) return;
        const res = applyWarmupBotDamage(ev.bot, ev.damage, { bypassArmor: Boolean(ev.bypassArmor) });
        if (ev.isLocal) {
          triggerHitmarker(true, res.killed, { hitArmor: res.hitArmor, armorCracked: res.armorCracked });
          if (res.killed) {
            recordCombatKill({ weaponId: ev.weaponId, isBot: true, isHeadshot: true, distance: 8 });
            if (onWarmupKillCb) onWarmupKillCb({ botName: ev.bot.name, slot: ev.weaponId, weaponId: ev.weaponId, isHeadshot: true, totalKills: warmupKills });
          }
        }
      },
      onTacticalAffectBots: (kind, pos, radius, ownerUid, ownerTeam) => {
        const applyList = (list) => {
          for (const b of list) {
            if (!b || !b.alive || b.uid === ownerUid) continue;
            if (ownerTeam && b.team && b.team === ownerTeam) continue;
            const d = _tmpA.set(b.pos.x, b.pos.y + 1.0, b.pos.z).distanceTo(pos);
            if (d <= radius) {
              const frac = Math.max(0.35, 1 - d / radius);
              if (kind === 'flashbang') b.blindTimer = Math.max(b.blindTimer || 0, 2.8 * frac);
              if (kind === 'stun') b.stunTimer = Math.max(b.stunTimer || 0, 3.0 * frac);
            }
          }
        };
        applyList(warmupBots);
        applyList(Array.from(arenaBotAi.values()));
      },
      onPlayerPickup: (kind) => {
        if (kind === 'armor_plate') {
          if (!isArmorEnabled() || state.sparePlates >= state.maxSparePlates) return false;
          state.sparePlates = Math.min(state.maxSparePlates, state.sparePlates + 1);
          if (typeof root.showToast === 'function') root.showToast(`+1 ARMOR PLATE (${state.sparePlates}/${state.maxSparePlates})`);
          return true;
        }
        if (kind === 'throwing_knife') {
          if (state.lethalId !== 'throwing_knife' || state.lethalCount >= state.lethalMax) return false;
          state.lethalCount = Math.min(state.lethalMax, state.lethalCount + 1);
          if (typeof root.showToast === 'function') root.showToast('THROWING KNIFE RETRIEVED');
          return true;
        }
        if (kind === 'scavenge') {
          let took = false;
          if (state.lethalCount < state.lethalMax) { state.lethalCount = state.lethalMax; took = true; }
          if (state.tacticalCount < state.tacticalMax) { state.tacticalCount = state.tacticalMax; took = true; }
          if (took && typeof root.showToast === 'function') root.showToast('EQUIPMENT SCAVENGED');
          return took;
        }
        return false;
      }
    };
  }

  function resetCharge() {
    state.chargeHeld = false;
    state.chargeProgress = 0;
    state.chargeReadyToFire = false;
    state.chargeRatchetStage = 0;
  }

  function clearReloadState() {
    state.reloading = false;
    state.reloadTimer = 0;
    state.reloadDuration = 0;
    state.reloadVariant = 'standard';
    state.reloadWasEmpty = false;
    state.reloadPhase = 'none';
    state.reloadPhaseTimer = 0;
    state.reloadPhaseDuration = 0;
    state.reloadInterruptQueued = false;
  }

  function clearScope() {
    const wasChrono = state.chronoActive;
    state.adsHeld = false;
    state.adsProgress = 0;
    state.scopeAltZoom = false;
    state.scopeStage = 0;
    state.chronoWeight = 0;
    state.chronoTimeScale = 1.0;
    state.chronoTier = 0;
    state.chronoActive = false;
    state.chronoLabel = '';
    if (wasChrono && root.WeaponAudio && typeof root.WeaponAudio.chronoExit === 'function') {
      root.WeaponAudio.chronoExit();
    }
    if (root.ViewmodelSystem) {
      root.ViewmodelSystem.setAdsState(false, 0.16, false);
      root.ViewmodelSystem.setScoped(false);
    }
  }

  function getChronoState() {
    return {
      active: state.chronoActive,
      weight: state.chronoWeight,
      scale: state.chronoTimeScale,
      tier: state.chronoTier,
      label: state.chronoLabel
    };
  }

  function switchSlot(slot, playDraw = true) {
    const valid = normalizeSlotName(slot);
    const vmType = getActiveWeaponType(valid);
    if (state.activeSlot === valid) {
      if (root.ViewmodelSystem) root.ViewmodelSystem.setActiveSlot(vmType, playDraw);
      return false;
    }
    state.lastSlot = state.activeSlot;
    state.activeSlot = valid;
    state.burstRemaining = 0;
    state.burstTimer = 0;
    state.burstReady = false;
    clearReloadState();
    cancelArmorPlate();
    resetCharge();
    state.fireCooldown = Math.min(state.fireCooldown, hasPerk('amped') ? 0.10 : 0.16);
    clearScope();
    if (root.ViewmodelSystem) {
      root.ViewmodelSystem.setActiveSlot(vmType, playDraw);
    }
    return true;
  }

  function quickSwitch() {
    const target = state.lastSlot && state.lastSlot !== state.activeSlot ? state.lastSlot : (state.activeSlot === 'melee' ? 'primary' : 'melee');
    return switchSlot(target, true);
  }

  function cycleSlot(dir) {
    const idx = SLOTS.indexOf(state.activeSlot);
    const nextIdx = (idx + (dir > 0 ? 1 : -1) + SLOTS.length) % SLOTS.length;
    return switchSlot(SLOTS[nextIdx], true);
  }

  function resetAmmo() {
    state.ammo.primary = state.builds.primary.magSize;
    state.ammo.secondary = state.builds.secondary.magSize;
    clearReloadState();
    resetCharge();
    resetLifeEquipmentAndArmor();
    state.cylinderIndex = 0;
    state.fireCooldown = 0;
    state.spreadBloom = 0;
    clearScope();
  }

  function interruptReload() {
    if (!state.reloading) return false;
    if (state.reloadVariant !== 'shell') return false;
    const curAmmo = state.ammo[state.activeSlot] || 0;
    if (curAmmo > 0) {
      // Immediate shoot-to-cancel when at least 1 shell is loaded!
      clearReloadState();
      if (root.ViewmodelSystem) {
        if (typeof root.ViewmodelSystem.setShellReloadState === 'function') {
          root.ViewmodelSystem.setShellReloadState({ active: false });
        }
        if (typeof root.ViewmodelSystem.setRevolverState === 'function') {
          root.ViewmodelSystem.setRevolverState({ active: false });
        }
      }
      return true;
    }
    if (state.reloadPhase === 'close') return true;
    state.reloadInterruptQueued = true;
    return true;
  }

  function setChargeHeld(held) {
    const build = getActiveBuild(state.activeSlot);
    if (!build || !(build.chargeTimeSec > 0)) {
      resetCharge();
      return false;
    }
    const want = Boolean(held);
    if (!want) {
      state.chargeHeld = false;
      state.chargeReadyToFire = false;
      return false;
    }
    if (state.reloading) {
      if (build.reloadMode === 'shell') {
        interruptReload();
        state.chargeHeld = true;
        return true;
      }
      return false;
    }
    if ((state.ammo[state.activeSlot] || 0) <= 0) {
      if (root.WeaponAudio) root.WeaponAudio.dryFire();
      startReload();
      return false;
    }
    state.chargeHeld = true;
    return true;
  }

  function consumeChargedShot() {
    if (!state.chargeReadyToFire) return false;
    state.chargeReadyToFire = false;
    state.chargeProgress = 0;
    state.chargeRatchetStage = 0;
    return true;
  }

  function startReload() {
    const build = getActiveBuild(state.activeSlot);
    if (!build || state.reloading) return false;
    const curAmmo = state.ammo[state.activeSlot] || 0;
    if (curAmmo >= build.magSize) return false;
    clearScope();
    resetCharge();
    state.burstRemaining = 0;
    state.burstTimer = 0;
    state.burstReady = false;
    state.reloading = true;
    const variant = chooseReloadVariant(build.weaponId, curAmmo, build);
    const wasEmpty = curAmmo <= 0;
    state.reloadVariant = variant;
    state.reloadWasEmpty = wasEmpty;

    if (variant === 'speedloader') {
      // R-88 Empty Cylinder -> punchy 6-round speedloader slam (single-phase full refill!)
      const slDur = Math.max(0.95, Number(build.speedloaderTime) || 1.48);
      state.reloadPhase = 'none';
      state.reloadPhaseDuration = 0;
      state.reloadPhaseTimer = 0;
      state.reloadInterruptQueued = false;
      state.reloadDuration = slDur;
      state.reloadTimer = slDur;
      if (root.WeaponAudio && typeof root.WeaponAudio.revolverCraneOpen === 'function') {
        root.WeaponAudio.revolverCraneOpen();
      }
      if (root.ViewmodelSystem) {
        root.ViewmodelSystem.triggerReload(slDur, { tactical: false, variant: 'speedloader' });
      }
      return true;
    }

    if (variant === 'shell') {
      // Interruptible shell-by-shell loading (M870, LV-45, and partial R-88!)
      const openT = build.shellOpenTime || 0.30;
      const insertT = build.shellInsertTime || 0.34;
      const closeT = build.shellCloseTime || 0.32;
      const needed = Math.max(1, build.magSize - curAmmo);
      state.reloadPhase = 'open';
      state.reloadPhaseDuration = openT;
      state.reloadPhaseTimer = openT;
      state.reloadInterruptQueued = false;
      state.reloadDuration = openT + needed * insertT + closeT;
      state.reloadTimer = state.reloadDuration;
      if (build.weaponId === 'revolver' && root.WeaponAudio && typeof root.WeaponAudio.revolverCraneOpen === 'function') {
        root.WeaponAudio.revolverCraneOpen();
      } else if (root.WeaponAudio) {
        root.WeaponAudio.weaponDraw();
      }
      if (root.ViewmodelSystem) {
        root.ViewmodelSystem.triggerReload(state.reloadDuration, { tactical: !wasEmpty, variant: 'shell' });
      }
      return true;
    }

    state.reloadPhase = 'none';
    const isTactical = variant === 'tactical';
    const dur = isTactical ? Math.max(0.70, Number((build.reloadTime * 0.86).toFixed(2))) : build.reloadTime;
    state.reloadDuration = dur;
    state.reloadTimer = dur;
    if (root.ViewmodelSystem) {
      root.ViewmodelSystem.triggerReload(dur, { tactical: isTactical, variant });
    }
    return true;
  }

  function setAdsHeld(held) {
    const build = getActiveBuild(state.activeSlot);
    if (!build || state.reloading || build.altFireMode === 'fan') {
      if (state.adsHeld) clearScope();
      return false;
    }
    const next = Boolean(held);
    if (next && state.plating) cancelArmorPlate();
    if (next === state.adsHeld) return state.adsHeld;
    state.adsHeld = next;
    if (!next) {
      state.scopeAltZoom = false;
      state.scopeStage = 0;
    } else {
      state.scopeStage = state.scopeAltZoom && build.adsZoomAlt ? 2 : 1;
      if (root.WeaponAudio && build.isScopedOptic) root.WeaponAudio.scopeZoom(1);
    }
    if (root.ViewmodelSystem) {
      root.ViewmodelSystem.setAdsState(next, build.adsTimeSec, build.isScopedOptic);
    }
    return next;
  }

  function cycleScopeZoom() {
    const build = getActiveBuild(state.activeSlot);
    if (!build || !state.adsHeld || !build.adsZoomAlt) return false;
    state.scopeAltZoom = !state.scopeAltZoom;
    state.scopeStage = state.scopeAltZoom ? 2 : 1;
    if (root.WeaponAudio) root.WeaponAudio.scopeZoom(state.scopeStage);
    return true;
  }

  function toggleScope() {
    const build = getActiveBuild(state.activeSlot);
    if (!build || state.reloading) return 0;
    if (!state.adsHeld) {
      setAdsHeld(true);
      return state.scopeStage;
    }
    if (build.adsZoomAlt && !state.scopeAltZoom) {
      cycleScopeZoom();
      return state.scopeStage;
    }
    setAdsHeld(false);
    return 0;
  }

  function getScopeFovMultiplier() {
    const build = getActiveBuild(state.activeSlot);
    if (!build || state.adsProgress <= 0.001) return 1.0;
    const target = state.scopeAltZoom && build.adsFovMulAlt ? build.adsFovMulAlt : build.adsFovMul;
    return 1.0 + (target - 1.0) * state.adsProgress;
  }

  function getScopeSensMultiplier() {
    const build = getActiveBuild(state.activeSlot);
    if (!build || state.adsProgress <= 0.001) return 1.0;
    const target = state.scopeAltZoom && build.adsSensMulAlt ? build.adsSensMulAlt : build.adsSensMul;
    return 1.0 + (target - 1.0) * state.adsProgress;
  }

  function getScopeOverlayState() {
    const build = getActiveBuild(state.activeSlot);
    if (!build) {
      return { active: false, type: 'none', zoomLabel: '', adsProgress: 0, opticType: 'none', hideCrosshair: false };
    }
    const scopedActive = build.isScopedOptic && state.adsHeld && state.adsProgress >= 0.72;
    const zoomNum = state.scopeAltZoom && build.adsZoomAlt ? build.adsZoomAlt : build.adsZoom;
    const zoomLabel = zoomNum ? `${Number.isInteger(zoomNum) ? zoomNum : zoomNum.toFixed(1)}×` : '';
    return {
      active: scopedActive,
      type: scopedActive ? (build.opticType === 'acog' ? 'acog' : 'sniper') : 'none',
      zoomLabel,
      adsProgress: state.adsProgress,
      opticType: build.opticType,
      hideCrosshair: state.adsProgress > 0.35
    };
  }

  function getActiveMobilityProfile() {
    const perkMul = hasPerk('double_time') ? 1.08 : 1.0;
    const fx = root.EquipmentSystem && typeof root.EquipmentSystem.getPlayerFxState === 'function'
      ? root.EquipmentSystem.getPlayerFxState()
      : null;
    const tacticalMul = (fx ? fx.stimSpeedMult : 1.0) * (fx ? fx.stunMoveMult : 1.0);
    if (state.activeSlot === 'melee') {
      const m = LS ? LS.getMeleeMobilityProfile() : { weaponId: 'knife', weightKg: 0.35, mobilityMult: 1.0, surfAirMult: 1.0, adsMoveMult: 1.0 };
      return { ...m, mobilityMult: m.mobilityMult * perkMul * tacticalMul, adsProgress: 0 };
    }
    const build = getActiveBuild(state.activeSlot);
    if (!build) return { weaponId: 'knife', weightKg: 0.35, mobilityMult: 1.0 * perkMul * tacticalMul, surfAirMult: 1.0, adsMoveMult: 1.0, adsProgress: 0 };
    return {
      weaponId: build.weaponId,
      weightKg: build.weightKg,
      mobilityMult: build.mobilityMult * perkMul * tacticalMul,
      surfAirMult: build.surfAirMult,
      adsMoveMult: build.adsMoveMult,
      adsProgress: state.adsProgress
    };
  }

  function isTdmMode() {
    return Boolean(root.NetcodeSystem && typeof root.NetcodeSystem.getState === 'function' && root.NetcodeSystem.getState().mode === 'tdm_5v5');
  }

  function getLocalTeam() {
    if (!root.NetcodeSystem || typeof root.NetcodeSystem.getState !== 'function') return '';
    const st = root.NetcodeSystem.getState();
    return st && st.mode === 'tdm_5v5' ? (st.localTeam || '') : '';
  }

  function firstActiveWorldHit(hits) {
    if (!Array.isArray(hits) || hits.length === 0) return null;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (!h || !h.object) continue;
      if (h.object.visible === false) continue;
      if (h.object.userData && h.object.userData.disabled) continue;
      return h;
    }
    return null;
  }

  // ---------- Katana Abilities, Persistent Scorestreaks & 3D Projectiles ----------
  function awardScorestreakPoints(amount) {
    const rawPts = Math.max(0, Math.round(Number(amount) || 0));
    const pts = hasPerk('hardline') ? Math.round(rawPts * 1.18) : rawPts;
    if (!pts) return state.scorestreakPoints;
    const def = getScorestreakDef(state.scorestreakId);
    const maxCost = def ? def.cost : 300;
    const wasReady = state.scorestreakPoints >= maxCost;
    state.scorestreakPoints = Math.min(maxCost, state.scorestreakPoints + pts);
    if (!wasReady && state.scorestreakPoints >= maxCost && root.WeaponAudio) {
      root.WeaponAudio.roundHorn(true);
    }
    return state.scorestreakPoints;
  }

  function resetMatchStreaks() {
    state.scorestreakPoints = 0;
    state.activeScorestreakWeapon = '';
    state.scorestreakAmmo = 0;
    state.scorestreakMaxAmmo = 0;
    state.currentLifeKillStreak = 0;
    state.multiKillCount = 0;
    state.lastKillTimestampMs = 0;
    state.katanaDashCooldown = 0;
    state.katanaDeflectEnergy = 1.0;
    state.katanaDeflectActive = false;
    state.katanaDeflectHeld = false;
    state.nukeState = { active: false, timer: 0, maxTimer: 5.0, ownerName: '', isLocal: false, flashAlpha: 0 };
    clearProjectiles();
    if (root.KillMedalsHUD && typeof root.KillMedalsHUD.clear === 'function') {
      root.KillMedalsHUD.clear();
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setMatchKillStreak === 'function') {
      root.ViewmodelSystem.setMatchKillStreak(0);
    }
  }

  function resetLifeStreak() {
    state.currentLifeKillStreak = 0;
    state.multiKillCount = 0;
    state.lastKillTimestampMs = 0;
    state.katanaDeflectActive = false;
    state.katanaDeflectHeld = false;
    state.minigunHeld = false;
    state.minigunSpin = 0;
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setMatchKillStreak === 'function') {
      root.ViewmodelSystem.setMatchKillStreak(0);
    }
  }

  function resolveCanonicalWeaponId(raw) {
    if (raw && raw !== 'primary' && raw !== 'secondary' && raw !== 'melee' && raw !== 'scorestreak') {
      return raw;
    }
    if (raw === 'primary' || raw === 'secondary') {
      const b = getActiveBuild(raw);
      if (b && b.weaponId) return b.weaponId;
    }
    if (raw === 'melee') return 'knife';
    return getActiveWeaponType();
  }

  function recordCombatKill(info) {
    const ev = info || {};
    state.currentLifeKillStreak += 1;
    // Multi-kill rolling window (4.5s)
    const nowMs = Date.now();
    const multiWindow = (root.KillMedalsSystem && root.KillMedalsSystem.MULTI_KILL_WINDOW_MS) || 4500;
    if (state.lastKillTimestampMs > 0 && (nowMs - state.lastKillTimestampMs) <= multiWindow) {
      state.multiKillCount += 1;
    } else {
      state.multiKillCount = 1;
    }
    state.lastKillTimestampMs = nowMs;

    // Katana dash cooldown resets instantly on kill when dashResetOnKill is enabled in katanaConfig
    const katSpec = root.LoadoutsSystem && typeof root.LoadoutsSystem.getWeaponSpec === 'function'
      ? root.LoadoutsSystem.getWeaponSpec('katana')
      : null;
    if (!(katSpec && katSpec.katanaConfig && katSpec.katanaConfig.dashResetOnKill === false)) {
      state.katanaDashCooldown = 0;
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setMatchKillStreak === 'function') {
      root.ViewmodelSystem.setMatchKillStreak(state.currentLifeKillStreak);
    }

    const weaponId = resolveCanonicalWeaponId(ev.weaponId || ev.slot);
    const isAirborne = Boolean(ev.isAirborne || ev.isAirOrSurf || state.lastPlayerAirborne);
    const isSliding = Boolean(ev.isSliding || state.lastPlayerSliding);
    const isWallrunning = Boolean(ev.isWallrunning || state.lastPlayerWallrunning);
    const speed = Number.isFinite(Number(ev.speed)) ? Number(ev.speed) : state.lastPlayerSpeed;
    const isHighSpeed = Boolean(ev.isHighSpeed || speed >= 13);
    const isKatanaDash = Boolean(ev.isKatanaDash || ev.isDashKill);
    const isDeflectKill = Boolean(ev.isDeflectKill);
    const dist = Number.isFinite(Number(ev.distance)) && Number(ev.distance) > 0 ? Number(ev.distance) : 12;

    // Persistent scorestreak points (kills, headshots, air/surf, deflects)
    if (!ev.isScorestreakKill) {
      let pts = ev.isBot ? 75 : 100;
      if (ev.isHeadshot) pts += 50;
      if (isAirborne || isSliding || isWallrunning) pts += 25;
      if (isDeflectKill) pts += 50;
      awardScorestreakPoints(pts);
    }

    const richEvent = {
      weaponId,
      slot: ev.slot || state.activeSlot,
      mode: ev.mode || '',
      isBot: Boolean(ev.isBot),
      victimIsBot: Boolean(ev.isBot || ev.victimIsBot),
      isHeadshot: Boolean(ev.isHeadshot || ev.headshot),
      distance: dist,
      speed,
      isAirborne,
      isAirOrSurf: isAirborne,
      isSliding,
      isWallrunning,
      isHighSpeed,
      isKatanaDash,
      isDashKill: isKatanaDash,
      isDeflectKill,
      isScorestreakKill: Boolean(ev.isScorestreakKill),
      oneShot: Boolean(ev.oneShot),
      isFirstBlood: Boolean(ev.isFirstBlood),
      isAvenger: Boolean(ev.isAvenger),
      isRevenge: Boolean(ev.isRevenge),
      isBuzzkill: Boolean(ev.isBuzzkill),
      isComeback: Boolean(ev.isComeback),
      isSurvivor: Boolean(ev.isSurvivor),
      streakCount: state.currentLifeKillStreak,
      multiKillCount: state.multiKillCount
    };

    // Evaluate Call of Duty Kill Badges (Medals) and attach unified routing signals
    let medalEval = { medals: [], medalIds: [], totalBonusXp: 0, camoSignals: {} };
    if (root.KillMedalsSystem && typeof root.KillMedalsSystem.evaluateKillMedals === 'function') {
      medalEval = root.KillMedalsSystem.evaluateKillMedals(richEvent);
    }
    richEvent.medals = medalEval.medals;
    richEvent.medalIds = medalEval.medalIds;
    richEvent.medalBonusXp = medalEval.totalBonusXp;
    richEvent.camoSignals = medalEval.camoSignals;

    if (medalEval.medals.length > 0 && root.KillMedalsHUD && typeof root.KillMedalsHUD.pushMedals === 'function') {
      root.KillMedalsHUD.pushMedals(medalEval.medals);
    }

    if (typeof onCombatKillCb === 'function') {
      onCombatKillCb(richEvent);
    }
    return richEvent;
  }

  function recordPvpKill(info) {
    return recordCombatKill({
      ...(info || {}),
      isBot: Boolean(info && info.victimIsBot)
    });
  }

  function isKatanaEquipped() {
    const b = getActiveBuild(state.activeSlot);
    return Boolean(b && b.weaponId === 'katana');
  }

  function isLocalKatanaDeflecting() {
    return isKatanaEquipped() && state.katanaDeflectActive && state.katanaDeflectEnergy > 0.001;
  }

  function setKatanaDeflectHeld(held) {
    if (!isKatanaEquipped()) {
      state.katanaDeflectHeld = false;
      state.katanaDeflectActive = false;
      return false;
    }
    const want = Boolean(held);
    state.katanaDeflectHeld = want;
    if (!want) {
      state.katanaDeflectActive = false;
    }
    return state.katanaDeflectHeld;
  }

  function consumeBurstShot() {
    if (!state.burstReady) return false;
    state.burstReady = false;
    return true;
  }

  function setMinigunHeld(held) {
    state.minigunHeld = Boolean(held);
  }

  function tryKatanaDash(origin, forwardDir, playerObj, solidList) {
    if (!isKatanaEquipped()) return { dashed: false };
    if (state.katanaDashCooldown > 0.001) return { dashed: false, onCooldown: true, remaining: state.katanaDashCooldown };
    const build = getActiveBuild(state.activeSlot);
    const kCfg = (build && build.katanaConfig) || {};
    const dashCooldownSec = Math.max(0.1, Number(kCfg.dashCooldown ?? kCfg.dashCooldownSec) || 2.0);
    const dashDurationSec = Math.max(0.1, Number(kCfg.dashDuration) || 0.35);
    const dashSpd = Math.max(5, Number(kCfg.dashSpeed) || 33);
    const dir = forwardDir.clone().normalize();
    state.katanaDashCooldown = dashCooldownSec;
    state.katanaDashTimer = dashDurationSec;
    state.katanaDeflectActive = false;
    state.katanaDeflectHeld = false;
    if (playerObj && playerObj.vel) {
      playerObj.vel.copy(dir).multiplyScalar(dashSpd);
      if (playerObj.grounded && dir.y < 0.25) {
        playerObj.vel.y = Math.max(playerObj.vel.y, 4.6);
        playerObj.grounded = false;
        playerObj.noGround = 0.08;
      }
    }
    if (root.WeaponAudio && typeof root.WeaponAudio.katanaDash === 'function') {
      root.WeaponAudio.katanaDash();
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.triggerKatanaDash === 'function') {
      root.ViewmodelSystem.triggerKatanaDash(dashDurationSec);
    }
    // Slash-dash cleave corridor (damages bots & remote players in path using katanaConfig values)
    const reach = Math.max(4.0, Number(kCfg.dashReach) || Math.max(6.8, dashSpd * dashDurationSec * 0.72));
    const dmg = Math.max(1, Number(kCfg.dashDamage) || 150);
    const hitRadius = Math.max(0.5, Number(kCfg.dashHitRadius) || 2.5);
    const hitRadiusSq = hitRadius * hitRadius;
    const hitResults = [];
    const evalCleaveTarget = (targetPos, onHit) => {
      const to = _tmpA.copy(targetPos).sub(origin);
      const along = to.dot(dir);
      if (along < -0.5 || along > reach) return;
      const perpSq = to.lengthSq() - along * along;
      if (perpSq <= hitRadiusSq) {
        onHit(Math.max(1, along));
      }
    };
    let killedAny = false;
    if (warmupEnabled) {
      for (const bot of warmupBots) {
        if (!bot.alive) continue;
        const pos = _tmpB.set(bot.pos.x, bot.pos.y + 1.1, bot.pos.z);
        evalCleaveTarget(pos, (dist) => {
          bot.hp = Math.max(0, bot.hp - dmg);
          const ratio = bot.hp / 100;
          bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
          bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
          spawnBurst(pos, 0x65e7ff, 14, 8.0);
          if (bot.hp <= 0) {
            killedAny = true;
            bot.alive = false;
            bot.respawnTimer = 2.4;
            bot.chronoTier = 0;
            bot.grapplePoint = null;
            if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
              VI.triggerAvatarDeath(bot.visual, {
                avatarYaw: bot.yaw,
                hitDirX: dir ? dir.x : undefined,
                hitDirZ: dir ? dir.z : undefined,
                isHeadshot: false
              });
            } else if (bot.visual && bot.visual.group) {
              bot.visual.group.visible = false;
            }
            updateAvatarChronoVisual(bot.visual, 0, 0);
            updateAvatarGrappleVisual(bot.visual, null, null);
            warmupKills += 1;
            triggerHitmarker(false, true);
            if (onWeaponXpCb && LS) {
              const baseXp = LS.XP_REWARDS.botKill;
              const amount = (root.BotAISystem && typeof root.BotAISystem.computeBotXpReward === 'function')
                ? root.BotAISystem.computeBotXpReward(baseXp)
                : baseXp;
              onWeaponXpCb({ weaponId: 'katana', source: 'bot_kill', amount, isHeadshot: false });
            }
            recordCombatKill({
              weaponId: 'katana',
              isBot: true,
              isHeadshot: false,
              distance: dist,
              isAirOrSurf: Boolean(playerObj && (!playerObj.grounded || playerObj.surfing)),
              isDashKill: true
            });
            if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: 'katana', weaponId: 'katana', isHeadshot: false, totalKills: warmupKills });
          } else {
            triggerHitmarker(false, false);
          }
        });
      }
    }
    const localTeamDash = getLocalTeam();
    for (const [uid, av] of remoteAvatars) {
      if (!av.alive) continue;
      if (localTeamDash && av.team && av.team === localTeamDash) continue;
      const pos = _tmpB.set(av.pos.x, av.pos.y + 1.1, av.pos.z);
      evalCleaveTarget(pos, (dist) => {
        spawnBurst(pos, 0x65e7ff, 14, 8.0);
        triggerHitmarker(false, false);
        hitResults.push({
          fired: true,
          slot: 'katana',
          weaponId: 'katana',
          origin: origin.clone(),
          endPoint: pos.clone(),
          hitKind: 'player',
          hitId: uid,
          damage: dmg,
          isHeadshot: false,
          isDashKill: true,
          distance: dist
        });
      });
    }
    // Subtle peripheral dash sparks (avoid spawning a tracer line across the player's face)
    spawnBurst(origin.clone().addScaledVector(dir, 1.55).addScaledVector(_worldUp, -0.38), 0x65e7ff, 5, 4.2);
    return { dashed: true, killedAny, hitResults };
  }

  function tryInterceptDeflect(incomingOrigin, playerPos, playerDir, solidList) {
    if (!isLocalKatanaDeflecting()) return false;
    state.katanaDeflectFlash = 0.24;
    if (root.WeaponAudio && typeof root.WeaponAudio.katanaDeflect === 'function') {
      root.WeaponAudio.katanaDeflect();
    }
    awardScorestreakPoints(50);
    const origin = (playerPos ? playerPos.clone() : state.lastPlayerPos.clone());
    const dir = (playerDir ? playerDir.clone() : state.lastPlayerDir.clone()).normalize();
    const sparkPos = origin.clone().addScaledVector(dir, 0.85);
    spawnBurst(sparkPos, 0x65e7ff, 16, 8.5);
    // Fire deflected high-velocity cyan bolt straight at the player's crosshair!
    const maxRange = 220;
    const solidsArr = Array.isArray(solidList) ? solidList : (typeof root.solidMeshes !== 'undefined' ? root.solidMeshes : []);
    _combatRay.set(origin, dir);
    _combatRay.near = 0.1;
    _combatRay.far = maxRange;
    let closestWorldDist = maxRange;
    if (solidsArr && solidsArr.length > 0) {
      const wh = typeof root.fastRaycastSolids === 'function'
        ? root.fastRaycastSolids(_combatRay, solidsArr)
        : _combatRay.intersectObjects(solidsArr, false);
      const firstWh = firstActiveWorldHit(wh);
      if (firstWh) closestWorldDist = firstWh.distance;
    }
    const localTeam = getLocalTeam();
    const shootables = [];
    if (warmupEnabled) {
      for (const b of warmupBots) {
        if (b.alive) shootables.push(b.visual.headMesh, b.visual.bodyMesh);
      }
    }
    for (const [, av] of remoteAvatars) {
      if (!av.alive) continue;
      if (localTeam && av.team && av.team === localTeam) continue;
      shootables.push(av.visual.headMesh, av.visual.bodyMesh);
    }
    let bestHit = null;
    if (shootables.length > 0) {
      const dh = _combatRay.intersectObjects(shootables, false);
      bestHit = pickBestDynamicHit(dh, closestWorldDist);
    }
    const hitDist = bestHit ? bestHit.distance : closestWorldDist;
    const endPt = origin.clone().addScaledVector(dir, hitDist);
    spawnTracer(sparkPos, endPt, 0x65e7ff);
    if (bestHit) {
      const ud = bestHit.object.userData || {};
      const activeKat = getActiveBuild(state.activeSlot);
      const deflectDmg = Math.max(1, Number(activeKat && activeKat.katanaConfig && activeKat.katanaConfig.deflectDamage) || 115);
      if (typeof ud.botIndex === 'number') {
        const bot = warmupBots[ud.botIndex];
        if (bot && bot.alive) {
          bot.hp = Math.max(0, bot.hp - deflectDmg);
          const ratio = bot.hp / 100;
          bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
          bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
          spawnBurst(bestHit.point, 0x65e7ff, 14, 7.5);
          if (bot.hp <= 0) {
            bot.alive = false;
            bot.respawnTimer = 2.4;
            bot.chronoTier = 0;
            bot.grapplePoint = null;
            if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
              VI.triggerAvatarDeath(bot.visual, {
                avatarYaw: bot.yaw,
                isHeadshot: ud.hitbox === 'head'
              });
            } else if (bot.visual && bot.visual.group) {
              bot.visual.group.visible = false;
            }
            updateAvatarChronoVisual(bot.visual, 0, 0);
            updateAvatarGrappleVisual(bot.visual, null, null);
            warmupKills += 1;
            triggerHitmarker(true, true);
            if (onWeaponXpCb && LS) {
              const isHead = ud.hitbox === 'head';
              const baseXp = isHead ? LS.XP_REWARDS.botHeadshot : LS.XP_REWARDS.botKill;
              const amount = (root.BotAISystem && typeof root.BotAISystem.computeBotXpReward === 'function')
                ? root.BotAISystem.computeBotXpReward(baseXp)
                : baseXp;
              onWeaponXpCb({ weaponId: 'katana', source: isHead ? 'bot_headshot' : 'bot_kill', amount, isHeadshot: isHead });
            }
            recordCombatKill({
              weaponId: 'katana',
              isBot: true,
              isHeadshot: ud.hitbox === 'head',
              distance: hitDist,
              isDeflectKill: true
            });
            if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: 'katana', weaponId: 'katana', isHeadshot: ud.hitbox === 'head', totalKills: warmupKills });
          } else {
            triggerHitmarker(false, false);
          }
        }
      } else if (ud.remoteUid && root.NetcodeSystem && typeof root.NetcodeSystem.reportShot === 'function') {
        spawnBurst(bestHit.point, 0x65e7ff, 14, 7.5);
        triggerHitmarker(ud.hitbox === 'head', false);
        root.NetcodeSystem.reportShot({
          fired: true,
          slot: 'katana',
          weaponId: 'katana',
          origin: sparkPos,
          endPoint: endPt,
          hitKind: 'player',
          hitId: ud.remoteUid,
          damage: deflectDmg,
          isHeadshot: ud.hitbox === 'head',
          isDeflectKill: true
        });
      }
    }
    return true;
  }

  function disposeObject3D(obj) {
    if (!obj) return;
    if (obj.parent) obj.parent.remove(obj);
    obj.traverse?.((ch) => {
      if (ch.geometry && typeof ch.geometry.dispose === 'function') ch.geometry.dispose();
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m && m.dispose && m.dispose());
        else if (typeof ch.material.dispose === 'function') ch.material.dispose();
      }
    });
  }

  function clearProjectiles() {
    for (const p of projectiles) {
      disposeObject3D(p.mesh);
    }
    projectiles.length = 0;
  }

  function clearCombatFx() {
    clearProjectiles();
    for (const b of activeBeams) disposeObject3D(b.group);
    activeBeams.length = 0;
    for (const sw of activeShockwaves) disposeObject3D(sw.group);
    activeShockwaves.length = 0;
    if (nukeFx) {
      disposeObject3D(nukeFx.root);
      nukeFx = null;
    }
    state.nukeState.active = false;
    state.nukeState.phase = 'idle';
    state.nukeState.timer = 0;
    state.nukeState.flashAlpha = 0;
    state.nukeState.shake = 0;
  }

  function spawnExplosionShockwave(pos, radius) {
    if (!fxGroup) return;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10), coreMat);
    grp.add(core);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff6a24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    grp.add(ring);
    fxGroup.add(grp);
    activeShockwaves.push({
      group: grp,
      core,
      coreMat,
      ring,
      ringMat,
      maxRadius: Math.max(4.5, Number(radius) || 11.5),
      age: 0,
      duration: 0.58
    });
  }

  function updateShockwaves(dt) {
    for (let i = activeShockwaves.length - 1; i >= 0; i--) {
      const sw = activeShockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const rCore = 0.8 + ease * sw.maxRadius * 0.52;
      const rRing = 1.0 + ease * sw.maxRadius;
      sw.core.scale.setScalar(rCore);
      sw.ring.scale.setScalar(rRing);
      sw.coreMat.opacity = Math.max(0, (1 - t) * 0.90);
      sw.ringMat.opacity = Math.max(0, (1 - t) * 0.82);
      if (sw.age >= sw.duration) {
        disposeObject3D(sw.group);
        activeShockwaves.splice(i, 1);
      }
    }
  }

  function spawnRailBeam(startPos, endPos, build) {
    if (!fxGroup) return;
    const def = (build && build.scorestreakDef) || getScorestreakDef('railcannon');
    const dir = new THREE.Vector3().subVectors(endPos, startPos);
    const len = Math.max(0.5, dir.length());
    const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().divideScalar(len));

    const grp = new THREE.Group();
    grp.position.copy(mid);
    grp.quaternion.copy(quat);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, len, 10, 1, true), coreMat);
    grp.add(core);

    const sheathMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, len, 12, 1, true), sheathMat);
    grp.add(sheath);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xb96bff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, len, 12, 1, true), auraMat);
    grp.add(aura);

    const rings = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x8ef9ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringCount = Math.min(6, Math.max(2, Math.floor(len / 8)));
    for (let r = 0; r < ringCount; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 6, 16), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.userData.phase = r / ringCount;
      grp.add(ring);
      rings.push(ring);
    }

    fxGroup.add(grp);
    activeBeams.push({
      group: grp,
      core,
      coreMat,
      sheath,
      sheathMat,
      aura,
      auraMat,
      rings,
      ringMat,
      len,
      start: startPos.clone(),
      end: endPos.clone(),
      radius: def.beamRadius || 0.95,
      duration: def.beamDurationSec || 3.0,
      age: 0,
      tickInterval: def.beamTickInterval || 0.12,
      tickAccum: 0,
      tickDamage: def.beamTickDamage || 38
    });
  }

  function updateRailBeams(dt) {
    if (activeBeams.length === 0) return;
    for (let i = activeBeams.length - 1; i >= 0; i--) {
      const b = activeBeams[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      const fadeOut = t > 0.78 ? (1 - (t - 0.78) / 0.22) : 1.0;
      const pulse = 0.88 + 0.18 * Math.sin(b.age * 34);
      b.core.scale.set(pulse, 1, pulse);
      b.sheath.scale.set(pulse * 1.08, 1, pulse * 1.08);
      b.aura.scale.set(0.95 + 0.22 * Math.cos(b.age * 22), 1, 0.95 + 0.22 * Math.cos(b.age * 22));
      b.coreMat.opacity = 0.96 * fadeOut;
      b.sheathMat.opacity = 0.60 * fadeOut;
      b.auraMat.opacity = 0.34 * fadeOut;
      b.ringMat.opacity = 0.84 * fadeOut;
      for (const ring of b.rings) {
        const u = (ring.userData.phase + b.age * 1.35) % 1.0;
        ring.position.y = -b.len * 0.5 + u * b.len;
      }

      // Continuous beam tick damage to any enemy standing in OR moving into the beam!
      b.tickAccum += dt;
      if (b.tickAccum >= b.tickInterval) {
        b.tickAccum -= b.tickInterval;
        const rSq = b.radius * b.radius;
        const ax = b.start.x, ay = b.start.y, az = b.start.z;
        const bx = b.end.x, by = b.end.y, bz = b.end.z;

        // Holographic targets
        for (const tgt of targets) {
          if (!tgt.alive) continue;
          const p = tgt.group.position;
          if (pointToSegmentDistanceSq(p.x, p.y, p.z, ax, ay, az, bx, by, bz) <= rSq) {
            tgt.alive = false;
            tgt.group.visible = false;
            spawnBurst(p, 0x56f0ff, 12, 7.5);
            triggerHitmarker(false, false);
            if (root.WeaponAudio) root.WeaponAudio.targetShatter(false);
          }
        }

        // Warmup bots
        if (warmupEnabled) {
          for (const bot of warmupBots) {
            if (!bot.alive) continue;
            const dSq = Math.min(
              pointToSegmentDistanceSq(bot.pos.x, bot.pos.y + 1.0, bot.pos.z, ax, ay, az, bx, by, bz),
              pointToSegmentDistanceSq(bot.pos.x, bot.pos.y + 1.65, bot.pos.z, ax, ay, az, bx, by, bz)
            );
            if (dSq <= rSq) {
              bot.hp = Math.max(0, bot.hp - b.tickDamage);
              const ratio = bot.hp / 100;
              bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
              bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
              bot.visual.hpFill.material.color.setHex(ratio > 0.5 ? 0x62f58a : ratio > 0.25 ? 0xffc857 : 0xff4d6d);
              spawnBurst(_tmpA.set(bot.pos.x, bot.pos.y + 1.15, bot.pos.z), 0x56f0ff, 8, 6.5);
              if (bot.hp <= 0) {
                bot.alive = false;
                bot.respawnTimer = 2.4;
                bot.chronoTier = 0;
                bot.grapplePoint = null;
                if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
                  VI.triggerAvatarDeath(bot.visual, {
                    avatarYaw: bot.yaw,
                    hitDirX: bx - ax,
                    hitDirZ: bz - az,
                    isHeadshot: false
                  });
                } else if (bot.visual && bot.visual.group) {
                  bot.visual.group.visible = false;
                }
                updateAvatarChronoVisual(bot.visual, 0, 0);
                updateAvatarGrappleVisual(bot.visual, null, null);
                warmupKills += 1;
                triggerHitmarker(false, true);
                recordCombatKill({
                  weaponId: 'railcannon',
                  isBot: true,
                  isHeadshot: false,
                  distance: b.start.distanceTo(_tmpA),
                  isScorestreakKill: true
                });
                if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: 'railcannon', weaponId: 'railcannon', isHeadshot: false, totalKills: warmupKills });
              } else {
                triggerHitmarker(false, false);
              }
            }
          }
        }

        // Remote PvP players / Arena bots
        for (const [uid, av] of remoteAvatars) {
          if (!av.alive) continue;
          const dSq = Math.min(
            pointToSegmentDistanceSq(av.pos.x, av.pos.y + 1.0, av.pos.z, ax, ay, az, bx, by, bz),
            pointToSegmentDistanceSq(av.pos.x, av.pos.y + 1.65, av.pos.z, ax, ay, az, bx, by, bz)
          );
          if (dSq <= rSq && root.NetcodeSystem && typeof root.NetcodeSystem.reportShot === 'function') {
            const hitPos = _tmpA.set(av.pos.x, av.pos.y + 1.15, av.pos.z);
            spawnBurst(hitPos, 0x56f0ff, 8, 6.5);
            triggerHitmarker(false, false);
            root.NetcodeSystem.reportShot({
              fired: true,
              slot: 'railcannon',
              weaponId: 'railcannon',
              origin: b.start.clone(),
              endPoint: hitPos.clone(),
              hitKind: 'player',
              hitId: uid,
              damage: b.tickDamage,
              isHeadshot: false
            });
          }
        }
      }

      if (b.age >= b.duration) {
        disposeObject3D(b.group);
        activeBeams.splice(i, 1);
      }
    }
  }

  function buildStealthBomberMesh() {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x181f29, metalness: 0.72, roughness: 0.34 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c3645, metalness: 0.65, roughness: 0.42 });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x65e7ff });
    const jetMat = new THREE.MeshBasicMaterial({ color: 0xff8c32, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending });
    const navRed = new THREE.MeshBasicMaterial({ color: 0xff3b5c });
    const navGrn = new THREE.MeshBasicMaterial({ color: 0x4bff9c });

    // Faceted flying-wing delta bomber fuselage + swept stealth wings
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(2.2, 13.5, 4), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.scale.set(1.25, 1.0, 0.36);
    grp.add(fuselage);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.42, 4.6), bodyMat);
    wingL.position.set(-5.2, 0, 1.8);
    wingL.rotation.y = 0.48;
    grp.add(wingL);

    const wingR = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.42, 4.6), bodyMat);
    wingR.position.set(5.2, 0, 1.8);
    wingR.rotation.y = -0.48;
    grp.add(wingR);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 3.2), glowCyan);
    cockpit.position.set(0, 0.45, -2.2);
    grp.add(cockpit);

    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 3.0), trimMat);
    finL.position.set(-2.4, 0.95, 4.4);
    finL.rotation.z = 0.45;
    grp.add(finL);
    const finR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 3.0), trimMat);
    finR.position.set(2.4, 0.95, 4.4);
    finR.rotation.z = -0.45;
    grp.add(finR);

    for (const sx of [-1.25, 1.25]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.1, 8), trimMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(sx, 0, 5.4);
      grp.add(nozzle);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 4.6, 8), jetMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(sx, 0, 8.2);
      grp.add(flame);
    }

    const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), navRed);
    tipL.position.set(-10.2, 0, 4.4);
    grp.add(tipL);
    const tipR = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), navGrn);
    tipR.position.set(10.2, 0, 4.4);
    grp.add(tipR);

    return grp;
  }

  function buildWarheadMesh() {
    const grp = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x2a313c, metalness: 0.80, roughness: 0.28 });
    const bandMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
    const flareMat = new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 2.8, 12), hullMat);
    grp.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.25, 12), hullMat);
    nose.rotation.x = Math.PI;
    nose.position.y = -2.0;
    grp.add(nose);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.535, 0.42, 12), bandMat);
    band.position.y = -0.8;
    grp.add(band);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.85), hullMat);
      fin.position.y = 1.25;
      fin.rotation.y = (i * Math.PI) / 2;
      grp.add(fin);
    }
    const flare = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 10), flareMat);
    flare.position.y = 1.85;
    grp.add(flare);
    return grp;
  }

  function buildMushroomCloudGroup() {
    const grp = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff4d1,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const fireMat = new THREE.MeshBasicMaterial({
      color: 0xff6e24,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0x3b2620,
      emissive: 0xff4c1a,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.92,
      roughness: 0.95,
      depthWrite: false
    });
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffd59c,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Ground fireball base
    const baseSphere = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 12), fireMat);
    baseSphere.position.y = 2.5;
    grp.add(baseSphere);

    // Towering incandescent mushroom stem
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 26, 16), smokeMat);
    stem.position.y = 13;
    grp.add(stem);

    const innerStem = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.0, 26, 12), fireMat);
    innerStem.position.y = 13;
    grp.add(innerStem);

    // Mid-stem Mach condensation ring
    const collar = new THREE.Mesh(new THREE.TorusGeometry(7.2, 1.35, 10, 26), shockMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 15.5;
    grp.add(collar);

    // Billowing multi-lobe mushroom cap
    const capGroup = new THREE.Group();
    capGroup.position.y = 26;
    const capCore = new THREE.Mesh(new THREE.SphereGeometry(9.6, 18, 14), coreMat);
    capCore.scale.set(1.28, 0.72, 1.28);
    capGroup.add(capCore);
    const capFire = new THREE.Mesh(new THREE.SphereGeometry(11.4, 18, 14), fireMat);
    capFire.scale.set(1.36, 0.68, 1.36);
    capGroup.add(capFire);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(6.8, 12, 10), smokeMat);
      lobe.position.set(Math.cos(a) * 8.4, -1.2 + (i % 2) * 1.4, Math.sin(a) * 8.4);
      lobe.scale.set(1.15, 0.75, 1.15);
      capGroup.add(lobe);
    }
    grp.add(capGroup);

    // Expanding ground shockwave ring
    const groundWave = new THREE.Mesh(new THREE.TorusGeometry(6.0, 1.6, 10, 32), shockMat);
    groundWave.rotation.x = Math.PI / 2;
    groundWave.position.y = 1.2;
    grp.add(groundWave);

    grp.userData = { coreMat, fireMat, smokeMat, shockMat, stem, innerStem, collar, capGroup, groundWave };
    return grp;
  }

  function startNukeCutscene(durationSec) {
    if (!fxGroup) return;
    if (nukeFx) {
      disposeObject3D(nukeFx.root);
      nukeFx = null;
    }
    const rootGrp = new THREE.Group();
    const dir = state.lastPlayerDir.lengthSq() > 0.01
      ? new THREE.Vector3(state.lastPlayerDir.x, 0, state.lastPlayerDir.z).normalize()
      : new THREE.Vector3(0, 0, -1);
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    const base = state.lastPlayerPos.lengthSq() > 0.01 ? state.lastPlayerPos : new THREE.Vector3(0, 2, 0);
    // Drop zone sits clearly in front of the player so the bomber & mushroom cloud fill the sky dramatically
    const impactPos = new THREE.Vector3(
      base.x + dir.x * 36,
      Math.max(0, base.y - 1.6),
      base.z + dir.z * 36
    );
    const flyHeight = impactPos.y + 42;
    const bomberStart = impactPos.clone().addScaledVector(side, -135);
    bomberStart.y = flyHeight;
    const bomberEnd = impactPos.clone().addScaledVector(side, 165);
    bomberEnd.y = flyHeight;

    const bomber = buildStealthBomberMesh();
    bomber.position.copy(bomberStart);
    bomber.lookAt(bomberEnd);
    rootGrp.add(bomber);

    const warhead = buildWarheadMesh();
    warhead.visible = false;
    rootGrp.add(warhead);

    fxGroup.add(rootGrp);
    nukeFx = {
      root: rootGrp,
      bomber,
      warhead,
      cloud: null,
      impactPos,
      bomberStart,
      bomberEnd,
      dropStartPos: new THREE.Vector3(impactPos.x, flyHeight - 1.5, impactPos.z),
      elapsed: 0,
      duration: Math.max(2.5, Number(durationSec) || 4.4),
      detonated: false,
      cloudAge: 0,
      cloudDuration: 6.0
    };
  }

  function detonateNukeVisual() {
    if (!fxGroup) return;
    if (!nukeFx) {
      startNukeCutscene(0.1);
    }
    if (!nukeFx || nukeFx.detonated) return;
    nukeFx.detonated = true;
    nukeFx.cloudAge = 0;
    if (nukeFx.warhead) nukeFx.warhead.visible = false;
    const cloud = buildMushroomCloudGroup();
    cloud.position.copy(nukeFx.impactPos);
    cloud.scale.setScalar(0.18);
    nukeFx.root.add(cloud);
    nukeFx.cloud = cloud;
    spawnBurst(nukeFx.impactPos.clone().add(new THREE.Vector3(0, 3, 0)), 0xffaa33, 32, 22.0);
    spawnBurst(nukeFx.impactPos.clone().add(new THREE.Vector3(0, 6, 0)), 0xfff3c4, 24, 16.0);
  }

  function updateNukeCutscene(dt) {
    if (!nukeFx) return;
    nukeFx.elapsed += dt;
    const progress = Math.min(1, nukeFx.elapsed / nukeFx.duration);

    if (nukeFx.bomber) {
      // Bomber sweeps across overhead at high speed, passing directly over impactPos at progress ~ 0.36
      const flyT = Math.min(1.4, nukeFx.elapsed / (nukeFx.duration * 0.80));
      nukeFx.bomber.position.lerpVectors(nukeFx.bomberStart, nukeFx.bomberEnd, flyT);
      if (flyT >= 1.38) nukeFx.bomber.visible = false;
    }

    if (!nukeFx.detonated && nukeFx.warhead) {
      const dropStart = 0.34;
      if (progress >= dropStart) {
        nukeFx.warhead.visible = true;
        const dropT = Math.min(1, (progress - dropStart) / (1 - dropStart));
        // Accelerating gravity arc straight down into arena ground center
        const eased = dropT * dropT;
        nukeFx.warhead.position.lerpVectors(nukeFx.dropStartPos, nukeFx.impactPos, eased);
        nukeFx.warhead.rotation.y += dt * 4.5;
        if (Math.random() < 0.7) {
          spawnBurst(nukeFx.warhead.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xff8c32, 1, 3.0);
        }
      }
    }

    if (nukeFx.detonated && nukeFx.cloud) {
      nukeFx.cloudAge += dt;
      const ct = Math.min(1, nukeFx.cloudAge / nukeFx.cloudDuration);
      const grow = 0.22 + (1 - Math.pow(1 - Math.min(1, ct * 2.2), 3)) * 1.65;
      nukeFx.cloud.scale.set(grow, grow * (0.95 + ct * 0.45), grow);
      const ud = nukeFx.cloud.userData;
      if (ud) {
        const waveScale = 0.5 + ct * 11.5;
        ud.groundWave.scale.set(waveScale, waveScale, 1.0);
        ud.collar.scale.setScalar(0.8 + ct * 1.45);
        ud.capGroup.rotation.y += dt * 0.25;
        const fade = ct > 0.72 ? (1 - (ct - 0.72) / 0.28) : 1.0;
        ud.coreMat.opacity = Math.max(0, 0.96 * Math.max(0, 1 - ct * 1.35));
        ud.fireMat.opacity = Math.max(0, 0.88 * fade);
        ud.smokeMat.opacity = Math.max(0, 0.92 * fade);
        ud.shockMat.opacity = Math.max(0, 0.90 * Math.max(0, 1 - ct * 1.15));
      }
      if (nukeFx.cloudAge >= nukeFx.cloudDuration) {
        disposeObject3D(nukeFx.root);
        nukeFx = null;
        state.nukeState.phase = 'idle';
      }
    }
  }

  function spawnProjectile(kind, origin, dir, weaponId) {
    if (!fxGroup) return;
    const isRpg = kind === 'rpg';
    const mesh = new THREE.Mesh(
      isRpg ? new THREE.CylinderGeometry(0.08, 0.11, 0.56, 8) : new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: isRpg ? 0xff7a33 : 0x52ffa0 })
    );
    mesh.position.copy(origin);
    if (isRpg) {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    }
    fxGroup.add(mesh);
    const def = getScorestreakDef(weaponId);
    const speed = def.projectileSpeed || (isRpg ? 46 : 28);
    projectiles.push({
      kind,
      weaponId,
      mesh,
      pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(speed),
      age: 0,
      maxAge: isRpg ? 4.0 : (def.fuseSec || 1.65),
      bounces: 0,
      maxBounces: isRpg ? 0 : (def.maxBounces || 3),
      gravity: isRpg ? 0 : (def.gravity || 22),
      splashRadius: def.splashRadius || (isRpg ? 11.5 : 6.2),
      maxDamage: def.maxDamage || (isRpg ? 235 : 125),
      rocketJumpImpulse: def.rocketJumpImpulse || 0
    });
  }

  function detonateExplosion(pos, radius, maxDmg, weaponId, rocketJumpImpulse, playerObj) {
    if (root.WeaponAudio && typeof root.WeaponAudio.explosion === 'function') {
      root.WeaponAudio.explosion();
    }
    spawnExplosionShockwave(pos, radius);
    spawnBurst(pos, 0xff8c32, 34, 15.0);
    spawnBurst(pos, 0xffe49a, 18, 9.5);
    // Rocket-jump physics impulse for local player!
    if (playerObj && playerObj.pos && playerObj.vel) {
      const pCenter = _tmpA.set(playerObj.pos.x, playerObj.pos.y + 1.0, playerObj.pos.z);
      const dist = pCenter.distanceTo(pos);
      if (dist < radius && rocketJumpImpulse > 0) {
        const falloff = Math.max(0.25, 1 - dist / radius);
        const pushDir = pCenter.sub(pos);
        if (pushDir.lengthSq() < 0.01) pushDir.set(0, 1, 0);
        else pushDir.normalize();
        pushDir.y = Math.max(0.48, pushDir.y + 0.35);
        pushDir.normalize();
        playerObj.vel.addScaledVector(pushDir, rocketJumpImpulse * falloff);
        playerObj.grounded = false;
        playerObj.noGround = 0.12;
      }
    }
    // Splash damage to Warmup Bots
    if (warmupEnabled) {
      for (const bot of warmupBots) {
        if (!bot.alive) continue;
        const bPos = _tmpB.set(bot.pos.x, bot.pos.y + 1.0, bot.pos.z);
        const dist = bPos.distanceTo(pos);
        if (dist <= radius) {
          const dmg = Math.round(maxDmg * Math.max(0.28, 1 - (dist / radius) * 0.72));
          bot.hp = Math.max(0, bot.hp - dmg);
          const ratio = bot.hp / 100;
          bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
          bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
          if (bot.hp <= 0) {
            bot.alive = false;
            bot.respawnTimer = 2.4;
            bot.chronoTier = 0;
            bot.grapplePoint = null;
            if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
              VI.triggerAvatarDeath(bot.visual, {
                avatarYaw: bot.yaw,
                hitDirX: bot.pos.x - pos.x,
                hitDirZ: bot.pos.z - pos.z,
                isHeadshot: false
              });
            } else if (bot.visual && bot.visual.group) {
              bot.visual.group.visible = false;
            }
            updateAvatarChronoVisual(bot.visual, 0, 0);
            updateAvatarGrappleVisual(bot.visual, null, null);
            warmupKills += 1;
            triggerHitmarker(false, true);
            recordCombatKill({ weaponId, isBot: true, isHeadshot: false, distance: dist, isScorestreakKill: true });
            if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: weaponId, weaponId, isHeadshot: false, totalKills: warmupKills });
          } else {
            triggerHitmarker(false, false);
          }
        }
      }
    }
    // Splash damage to Remote PvP Players / Arena Bots
    for (const [uid, av] of remoteAvatars) {
      if (!av.alive) continue;
      const aPos = _tmpB.set(av.pos.x, av.pos.y + 1.0, av.pos.z);
      const dist = aPos.distanceTo(pos);
      if (dist <= radius && root.NetcodeSystem && typeof root.NetcodeSystem.reportShot === 'function') {
        const dmg = Math.round(maxDmg * Math.max(0.28, 1 - (dist / radius) * 0.72));
        triggerHitmarker(false, false);
        root.NetcodeSystem.reportShot({
          fired: true,
          slot: weaponId,
          weaponId,
          origin: pos.clone(),
          endPoint: aPos.clone(),
          hitKind: 'player',
          hitId: uid,
          damage: dmg,
          isHeadshot: false
        });
      }
    }
  }

  function updateProjectiles(dt, solidList, playerObj) {
    if (projectiles.length === 0) return;
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.age += dt;
      if (p.gravity > 0) p.vel.y -= p.gravity * dt;
      const stepDist = p.vel.length() * dt;
      const moveDir = _tmpA.copy(p.vel);
      if (stepDist > 0.0001) moveDir.divideScalar(p.vel.length());
      let hitWall = null;
      if (solidList && solidList.length > 0 && stepDist > 0.0001) {
        _combatRay.set(p.pos, moveDir);
        _combatRay.near = 0.01;
        _combatRay.far = stepDist + 0.16;
        const hits = typeof root.fastRaycastSolids === 'function'
          ? root.fastRaycastSolids(_combatRay, solidList)
          : _combatRay.intersectObjects(solidList, false);
        hitWall = firstActiveWorldHit(hits);
      }
      // Check direct enemy proximity
      let directHit = false;
      if (warmupEnabled) {
        for (const bot of warmupBots) {
          if (!bot.alive) continue;
          if (p.pos.distanceTo(_tmpB.set(bot.pos.x, bot.pos.y + 1.0, bot.pos.z)) < 1.15) {
            directHit = true;
            break;
          }
        }
      }
      if (!directHit) {
        for (const [, av] of remoteAvatars) {
          if (!av.alive) continue;
          if (p.pos.distanceTo(_tmpB.set(av.pos.x, av.pos.y + 1.0, av.pos.z)) < 1.15) {
            directHit = true;
            break;
          }
        }
      }
      let shouldExplode = directHit || p.age >= p.maxAge;
      if (!shouldExplode && hitWall) {
        if (p.kind === 'rpg' || p.bounces >= p.maxBounces) {
          p.pos.copy(hitWall.point);
          shouldExplode = true;
        } else {
          // Ricochet bounce for MGL-6 grenade
          p.bounces += 1;
          p.pos.copy(hitWall.point);
          const n = hitWall.face ? hitWall.face.normal.clone().transformDirection(hitWall.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
          p.pos.addScaledVector(n, 0.14);
          p.vel.reflect(n).multiplyScalar(0.68);
          if (root.WeaponAudio && typeof root.WeaponAudio.grenadeBounce === 'function') {
            root.WeaponAudio.grenadeBounce();
          }
        }
      } else if (!shouldExplode) {
        p.pos.addScaledVector(p.vel, dt);
      }
      p.mesh.position.copy(p.pos);
      if (p.kind === 'rpg' && Math.random() < 0.65) {
        spawnBurst(p.pos, 0xffaa44, 1, 2.2);
      }
      if (shouldExplode) {
        detonateExplosion(p.pos, p.splashRadius, p.maxDamage, p.weaponId, p.rocketJumpImpulse, playerObj);
        if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }
  }

  function triggerRemoteNuke(ownerName, ownerMeta) {
    if (state.nukeState.active) return;
    const dur = 4.4;
    state.nukeState = {
      active: true,
      phase: 'bomber',
      timer: dur,
      maxTimer: dur,
      ownerName: ownerName || 'ENEMY',
      ownerUid: (ownerMeta && ownerMeta.ownerUid) || '',
      ownerTeam: (ownerMeta && ownerMeta.ownerTeam) || '',
      isLocal: false,
      flashAlpha: 0,
      shake: 0
    };
    startNukeCutscene(dur);
    if (root.WeaponAudio && typeof root.WeaponAudio.nukeSiren === 'function') {
      root.WeaponAudio.nukeSiren();
    }
  }

  function activateScorestreak(ownerName, ownerMeta) {
    const def = getScorestreakDef(state.scorestreakId);
    if (!def) return { activated: false };
    if (state.scorestreakPoints < def.cost) {
      return { activated: false, needed: def.cost - state.scorestreakPoints };
    }
    state.scorestreakPoints = 0;
    if (def.type === 'nuke' || def.isTacticalNuke) {
      const dur = def.countdownSec || 4.4;
      state.nukeState = {
        active: true,
        phase: 'bomber',
        timer: dur,
        maxTimer: dur,
        ownerName: ownerName || 'RUNNER',
        ownerUid: (ownerMeta && ownerMeta.ownerUid) || '',
        ownerTeam: (ownerMeta && ownerMeta.ownerTeam) || '',
        isLocal: true,
        flashAlpha: 0,
        shake: 0
      };
      startNukeCutscene(dur);
      if (root.WeaponAudio && typeof root.WeaponAudio.nukeSiren === 'function') {
        root.WeaponAudio.nukeSiren();
      }
      if (typeof onNukeEventCb === 'function') {
        onNukeEventCb({
          type: 'launch',
          ownerName: state.nukeState.ownerName,
          ownerUid: state.nukeState.ownerUid,
          ownerTeam: state.nukeState.ownerTeam,
          isLocal: true
        });
      }
      return { activated: true, type: 'nuke', def };
    }
    state.activeScorestreakWeapon = def.id;
    state.scorestreakAmmo = def.ammo || 4;
    state.scorestreakMaxAmmo = def.ammo || 4;
    state.lastSlot = state.activeSlot === 'scorestreak' ? 'primary' : state.activeSlot;
    state.activeSlot = 'scorestreak';
    clearReloadState();
    resetCharge();
    clearScope();
    state.fireCooldown = 0.25;
    if (root.ViewmodelSystem) {
      root.ViewmodelSystem.setActiveSlot(def.id, true);
    }
    return { activated: true, type: 'weapon', def };
  }

  // ---------- Holographic Targets & Sandbox Range ----------
  function clearTargets() {
    if (targetGroup) {
      while (targetGroup.children.length > 0) {
        const ch = targetGroup.children[0];
        targetGroup.remove(ch);
      }
    }
    targets = [];
    targetMode = 'none';
    rangeResetMesh = null;
    rangeBoardMesh = null;
    rangeBoardCanvas = null;
    rangeBoardTex = null;
    gauntletHits = 0;
    gauntletTotal = 0;
    rangeStats = { hits: 0, headshots: 0, total: 0, startTime: 0, clearTime: 0, active: false };
  }

  function createHoloTargetMesh(spec) {
    return VI.createHoloTargetMesh(spec, targets.length);
  }
  function updateRangeScoreboard() {
    if (!rangeBoardCanvas || !rangeBoardTex) return;
    const ctx = rangeBoardCanvas.getContext('2d');
    const W = rangeBoardCanvas.width, H = rangeBoardCanvas.height;
    ctx.fillStyle = '#091420';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#65e7ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    ctx.fillStyle = '#65e7ff';
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('VELOCITY SHOOTING RANGE', 26, 44);

    ctx.fillStyle = '#e7f7ff';
    ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`TARGETS ${rangeStats.hits}/${rangeStats.total}`, 26, 108);

    const hsPct = rangeStats.hits > 0 ? Math.round((rangeStats.headshots / rangeStats.hits) * 100) : 0;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`HEADSHOT ${hsPct}%`, 26, 158);

    const timeStr = rangeStats.clearTime > 0
      ? rangeStats.clearTime.toFixed(2) + 's'
      : rangeStats.active
        ? ((performance.now() - rangeStats.startTime) / 1000).toFixed(2) + 's'
        : 'READY';
    ctx.textAlign = 'right';
    ctx.fillStyle = rangeStats.clearTime > 0 ? '#7dff8b' : '#b4d6e8';
    ctx.font = 'bold 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText(timeStr, W - 26, 114);
    ctx.fillStyle = '#8aaec2';
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SHOOT GREEN RESET TO RESTART', W - 26, 158);

    rangeBoardTex.needsUpdate = true;
  }

  function setupTargets(mode, specs, rangeMeta) {
    clearTargets();
    if (!targetGroup || !Array.isArray(specs) || specs.length === 0) return;
    targetMode = mode || 'gauntlet';
    for (let i = 0; i < specs.length; i++) {
      const t = createHoloTargetMesh(specs[i]);
      t.bodyMesh.userData.targetIndex = i;
      t.headMesh.userData.targetIndex = i;
      targetGroup.add(t.group);
      targets.push(t);
    }
    if (targetMode === 'range') {
      rangeStats = { hits: 0, headshots: 0, total: targets.length, startTime: 0, clearTime: 0, active: false };
      if (rangeMeta && rangeMeta.resetPos) {
        const rp = rangeMeta.resetPos;
        const resetGroup = new THREE.Group();
        const btn = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.9, 0.25),
          new THREE.MeshBasicMaterial({ color: 0x35e67d })
        );
        btn.userData.isRangeReset = true;
        resetGroup.add(btn);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(1.78, 1.08, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x162432, roughness: 0.4, metalness: 0.7 })
        );
        frame.position.z = -0.06;
        resetGroup.add(frame);

        // Crisp RESET canvas label
        const lc = document.createElement('canvas');
        lc.width = 256; lc.height = 128;
        const lctx = lc.getContext('2d');
        lctx.fillStyle = '#071a10';
        lctx.fillRect(0, 0, 256, 128);
        lctx.fillStyle = '#7dff9e';
        lctx.font = 'bold 54px Arial';
        lctx.textAlign = 'center';
        lctx.fillText('RESET', 128, 82);
        const labelPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1.48, 0.76),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc) })
        );
        labelPlane.position.z = 0.135;
        labelPlane.userData.isRangeReset = true;
        resetGroup.add(labelPlane);

        resetGroup.position.set(rp[0], rp[1], rp[2]);
        if (typeof rangeMeta.resetYaw === 'number') resetGroup.rotation.y = rangeMeta.resetYaw;
        targetGroup.add(resetGroup);
        rangeResetMesh = labelPlane;
        btn.userData.resetGroup = resetGroup;
      }

      if (rangeMeta && rangeMeta.boardPos) {
        rangeBoardCanvas = document.createElement('canvas');
        rangeBoardCanvas.width = 768;
        rangeBoardCanvas.height = 192;
        rangeBoardTex = new THREE.CanvasTexture(rangeBoardCanvas);
        rangeBoardMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(11.5, 2.9),
          new THREE.MeshBasicMaterial({ map: rangeBoardTex, side: THREE.DoubleSide })
        );
        rangeBoardMesh.position.set(rangeMeta.boardPos[0], rangeMeta.boardPos[1], rangeMeta.boardPos[2]);
        if (typeof rangeMeta.boardYaw === 'number') rangeBoardMesh.rotation.y = rangeMeta.boardYaw;
        targetGroup.add(rangeBoardMesh);
        updateRangeScoreboard();
      }
    } else if (targetMode === 'gauntlet') {
      gauntletHits = 0;
      gauntletTotal = targets.length;
      if (onTargetProgressCb) onTargetProgressCb(getTargetProgress());
    }
  }

  function resetTargets() {
    for (const t of targets) {
      t.alive = true;
      t.respawnTimer = 0;
      t.group.visible = true;
    }
    if (targetMode === 'range') {
      rangeStats = { hits: 0, headshots: 0, total: targets.length, startTime: 0, clearTime: 0, active: false };
      updateRangeScoreboard();
    } else if (targetMode === 'gauntlet') {
      gauntletHits = 0;
      gauntletTotal = targets.length;
      if (onTargetProgressCb) onTargetProgressCb(getTargetProgress());
    }
  }

  function getTargetProgress() {
    if (targetMode === 'gauntlet') {
      return { mode: 'gauntlet', hits: gauntletHits, total: gauntletTotal };
    }
    if (targetMode === 'range') {
      return { mode: 'range', hits: rangeStats.hits, total: rangeStats.total, headshots: rangeStats.headshots, clearTime: rangeStats.clearTime };
    }
    return { mode: 'none', hits: 0, total: 0 };
  }

  // ---------- Composite Player / Bot 3D Avatar Delegates (src/models/player/avatarModel.js) ----------
  function createAvatarMesh(opts) {
    return VI.createAvatarMesh(opts, fxGroup);
  }
  function updateAvatarGrappleVisual(visual, originPos, grapplePoint) {
    if (VI.updateAvatarGrappleVisual) VI.updateAvatarGrappleVisual(visual, originPos, grapplePoint, fxGroup);
  }
  function disposeAvatarAuxVisuals(visual) {
    if (VI.disposeAvatarAuxVisuals) VI.disposeAvatarAuxVisuals(visual);
  }
  function updateAvatarChronoVisual(visual, tier, dt) {
    if (VI.updateAvatarChronoVisual) VI.updateAvatarChronoVisual(visual, tier, dt);
  }
  // ---------- Solo Warmup & Sandbox Adaptive Player-Grade AI Bots ----------
  function clearWarmupBots() {
    for (const bot of warmupBots) {
      if (bot.visual) {
        if (bot.visual.group.parent) bot.visual.group.parent.remove(bot.visual.group);
        disposeAvatarAuxVisuals(bot.visual);
      }
    }
    warmupBots = [];
    warmupEnabled = false;
  }

  function hasActiveWarmupBots() {
    return warmupEnabled && warmupBots.length > 0;
  }

  function setupWarmupBots(spawns, count = 3) {
    clearWarmupBots();
    if (!avatarGroup || !Array.isArray(spawns) || spawns.length === 0) return;
    const BAI = root.BotAISystem;
    warmupSpawns = spawns.slice();
    warmupEnabled = true;
    warmupKills = 0;
    const archetypes = getBotArchetypes();
    const playerSpawn = spawns[0];
    const n = Math.min(count, spawns.length);
    const localState = root.NetcodeSystem && typeof root.NetcodeSystem.getState === 'function' ? root.NetcodeSystem.getState() : null;
    const usedNames = localState && localState.localName ? [localState.localName] : [];
    for (let i = 0; i < n; i++) {
      const sp = spawns[(i + 1) % spawns.length];
      const profile = archetypes[i % archetypes.length];
      const botName = BAI && typeof BAI.generatePlayerName === 'function'
        ? BAI.generatePlayerName(usedNames)
        : 'player' + (i + 1);
      usedNames.push(botName);
      const BC = root.BotCosmetics;
      const wLv = 6 + (i * 14) % 45;
      const wPr = i >= 2 ? 1 : 0;
      const wCos = BC && typeof BC.buildBotIdentity === 'function'
        ? BC.buildBotIdentity({ uid: `warmup_bot_${i}`, name: botName, level: wLv, prestige: wPr, weaponId: profile.weapon, skillRating: 950 + i * 160 })
        : { camoId: 'factory', callingCardId: 'cc_tactical_grid', clanTag: '', sweatFactor: 0.35 };
      const visual = createAvatarMesh({
        name: botName,
        accentColor: profile.color,
        teamRole: 'enemy',
        isBot: true,
        weaponId: profile.weapon,
        camoId: wCos.camoId,
        attachments: profile.attachments || null
      });
      visual.headMesh.userData.botIndex = i;
      visual.headMesh.userData.hitbox = 'head';
      visual.bodyMesh.userData.botIndex = i;
      visual.bodyMesh.userData.hitbox = 'body';
      const yaw = Math.atan2(-(playerSpawn.x - sp.x), -(playerSpawn.z - sp.z));
      visual.group.position.set(sp.x, sp.y, sp.z);
      visual.group.rotation.y = yaw;
      avatarGroup.add(visual.group);

      const bot = BAI && typeof BAI.createBotState === 'function'
        ? BAI.createBotState({
            index: i,
            uid: `warmup_bot_${i}`,
            name: botName,
            profile,
            profileIndex: i,
            level: wLv,
            prestige: wPr,
            camoId: wCos.camoId,
            callingCardId: wCos.callingCardId,
            clanTag: wCos.clanTag,
            visual,
            pos: sp,
            yaw
          })
        : { index: i, name: profile.name, profile, visual, hp: 100, alive: true, respawnTimer: 0, pos: new THREE.Vector3(sp.x, sp.y, sp.z), yaw };
      warmupBots.push(bot);
    }
  }

  function getWarmupBots() {
    return warmupBots.map((bot) => ({ uid: bot.uid, name: bot.name, botType: bot.index, alive: bot.alive !== false }));
  }

  function setWarmupBotsVisible(visible) {
    warmupEnabled = Boolean(visible);
    for (const bot of warmupBots) {
      bot.visual.group.visible = warmupEnabled && bot.alive;
      if (!warmupEnabled || !bot.alive) {
        updateAvatarChronoVisual(bot.visual, 0, 0);
        updateAvatarGrappleVisual(bot.visual, null, null);
      }
    }
  }

  // ---------- Remote WebRTC Player Avatars ----------
  function clearRemoteAvatars() {
    for (const [, av] of remoteAvatars) {
      if (av.visual) {
        if (av.visual.group.parent) av.visual.group.parent.remove(av.visual.group);
        disposeAvatarAuxVisuals(av.visual);
      }
    }
    remoteAvatars.clear();
    arenaBotAi.clear();
  }

  function resetArenaBotBrain(bot) {
    if (!bot) return;
    const BAI = root.BotAISystem;
    const pos = bot.visual ? bot.visual.group.position : bot.pos;
    if (BAI && typeof BAI.resetBotState === 'function') {
      BAI.resetBotState(bot, pos, bot.yaw);
    }
    if (bot.visual) {
      updateAvatarChronoVisual(bot.visual, 0, 0);
      updateAvatarGrappleVisual(bot.visual, null, null);
    }
    bot.poseTimer = 0;
  }

  function syncArenaBots(players, resetBrains) {
    const wanted = new Set();
    if (!Array.isArray(players)) players = [];
    const BAI = root.BotAISystem;
    const archetypes = getBotArchetypes();

    for (const player of players) {
      if (!player || !player.uid || !player.isBot) continue;
      wanted.add(player.uid);
      const profileIndex = Math.max(0, Number(player.botType) || 0) % archetypes.length;
      const profile = archetypes[profileIndex];
      const spawn = warmupSpawns[player.spawnIdx] || warmupSpawns[0] || { x: 0, y: 0.05, z: 0, yaw: 0 };
      const existed = remoteAvatars.has(player.uid);
      const snap = !existed || Boolean(resetBrains);
      const avatar = upsertRemoteAvatar(player.uid, {
        name: player.name || profile.name || `AI · ${profile.role}`,
        isBot: true,
        botType: profileIndex,
        team: player.team || '',
        ...(snap ? {
          x: Number.isFinite(player.x) ? player.x : spawn.x,
          y: Number.isFinite(player.y) ? player.y : spawn.y,
          z: Number.isFinite(player.z) ? player.z : spawn.z,
          yaw: Number.isFinite(player.yaw) ? player.yaw : (spawn.yaw || 0),
          snap: true
        } : {}),
        hp: Number.isFinite(player.hp) ? player.hp : 100,
        alive: player.alive !== false,
        slot: player.slot || profile.weapon,
        camoId: player.camoId || 'factory',
        callingCardId: player.callingCardId || 'cc_tactical_grid',
        clanTag: player.clanTag || '',
        attachments: player.attachments || profile.attachments || null
      });
      if (!avatar) continue;
      if (snap) {
        avatar.visual.group.position.copy(avatar.pos);
        avatar.visual.group.rotation.y = avatar.yaw;
      }

      let bot = arenaBotAi.get(player.uid);
      if (!bot) {
        bot = BAI && typeof BAI.createBotState === 'function'
          ? BAI.createBotState({
              index: profileIndex,
              uid: player.uid,
              name: player.name || profile.name || `AI · ${profile.role}`,
              profile,
              profileIndex,
              level: Number(player.level) || 1,
              prestige: Number(player.prestige) || 0,
              skillRating: Number(player.skillRating) || 1000,
              camoId: player.camoId || 'factory',
              callingCardId: player.callingCardId || 'cc_tactical_grid',
              clanTag: player.clanTag || '',
              visual: avatar.visual,
              pos: avatar.pos,
              yaw: avatar.yaw,
              hp: avatar.hp,
              alive: avatar.alive
            })
          : { uid: player.uid, name: player.name, profile, visual: avatar.visual, pos: avatar.pos.clone(), yaw: avatar.yaw, hp: avatar.hp, alive: avatar.alive, poseTimer: 0 };
        bot.team = player.team || '';
        bot.skillTier = player.skillTier || 'solid';
        bot.skillRating = Number(player.skillRating) || 1000;
        bot.skillProfile = player.skillProfile || null;
        bot.level = Number(player.level) || 1;
        bot.prestige = Number(player.prestige) || 0;
        bot.camoId = player.camoId || bot.camoId || 'factory';
        bot.callingCardId = player.callingCardId || bot.callingCardId || 'cc_tactical_grid';
        bot.clanTag = player.clanTag || bot.clanTag || '';
        arenaBotAi.set(player.uid, bot);
      } else {
        const wasAlive = bot.alive;
        bot.name = player.name || bot.name;
        bot.profile = profile;
        bot.visual = avatar.visual;
        bot.hp = avatar.hp;
        bot.alive = avatar.alive;
        bot.team = player.team || bot.team || '';
        if (player.skillProfile) bot.skillProfile = player.skillProfile;
        if (player.skillTier) bot.skillTier = player.skillTier;
        if (Number.isFinite(player.skillRating)) bot.skillRating = player.skillRating;
        if (Number.isFinite(player.level)) bot.level = player.level;
        if (Number.isFinite(player.prestige)) bot.prestige = player.prestige;
        if (player.camoId) bot.camoId = player.camoId;
        if (player.callingCardId) bot.callingCardId = player.callingCardId;
        if (typeof player.clanTag === 'string') bot.clanTag = player.clanTag;
        if (!bot.alive) {
          bot.chronoTier = 0;
          bot.grapplePoint = null;
          updateAvatarChronoVisual(avatar.visual, 0, 0);
          updateAvatarGrappleVisual(avatar.visual, null, null);
        }
        if (resetBrains || (!wasAlive && bot.alive)) {
          bot.yaw = avatar.yaw;
          resetArenaBotBrain(bot);
        }
      }
    }

    for (const uid of Array.from(arenaBotAi.keys())) {
      if (!wanted.has(uid)) {
        arenaBotAi.delete(uid);
        removeRemoteAvatar(uid);
      }
    }
  }

  function updateArenaBots(dt, playerState, solidList, movementContext) {
    if (!playerState || !playerState.isHost || playerState.phase !== 'live' || arenaBotAi.size === 0) return;
    const BAI = root.BotAISystem;
    if (!BAI || typeof BAI.stepBot !== 'function') return;

    const isTdm = playerState.mode === 'tdm_5v5';
    const roster = Array.isArray(playerState.players) ? playerState.players : [];
    const rosterByUid = new Map(roster.map((p) => [p.uid, p]));
    const localRec = playerState.uid ? rosterByUid.get(playerState.uid) : null;
    const localTeam = (localRec && localRec.team) || playerState.localTeam || '';

    for (const bot of arenaBotAi.values()) {
      if (!bot.alive) continue;
      let target = null;
      let targetScore = Infinity;

      const consider = (uid, position, velocity, hp, eye, isAlive, isBot, chronoTier, candidateTeam) => {
        if (!uid || uid === bot.uid || !position || !isAlive) return;
        if (isTdm && bot.team && candidateTeam && bot.team === candidateTeam) return;
        const dx = position.x - bot.pos.x;
        const dy = position.y - bot.pos.y;
        const dz = position.z - bot.pos.z;
        const distance = Math.hypot(dx, dy * 0.65, dz);
        const finishBonus = Number.isFinite(hp) && hp <= 40 ? Math.min(16, (41 - hp) * 0.42) : 0;
        const chronoBonus = chronoTier > 0 ? 11.0 : 0;
        const currentTargetBonus = bot.targetUid === uid ? 2.5 : 0;
        const score = distance - finishBonus - chronoBonus - currentTargetBonus;
        if (score < targetScore) {
          targetScore = score;
          target = {
            uid,
            position,
            velocity: velocity || null,
            hp: Number.isFinite(hp) ? hp : 100,
            eye: eye || 1.6,
            alive: true,
            isBot: Boolean(isBot),
            chronoTier: Number(chronoTier) || 0
          };
        }
      };

      if (playerState.position && playerState.uid) {
        consider(
          playerState.uid,
          playerState.position,
          playerState.velocity || null,
          playerState.hp,
          playerState.eye,
          playerState.alive !== false,
          false,
          state.chronoTier || 0,
          localTeam
        );
      }

      for (const [uid, avatar] of remoteAvatars) {
        if (!avatar || !avatar.alive || uid === bot.uid) continue;
        const record = rosterByUid.get(uid);
        const otherBrain = arenaBotAi.get(uid);
        consider(
          uid,
          avatar.pos,
          otherBrain ? otherBrain.vel : null,
          record && Number.isFinite(record.hp) ? record.hp : avatar.hp,
          1.6,
          true,
          avatar.isBot,
          avatar.chronoTier || 0,
          (record && record.team) || avatar.team || ''
        );
      }

      bot.targetUid = target ? target.uid : '';

      BAI.stepBot(bot, dt, {
        config: movementContext && movementContext.config,
        solids: movementContext && movementContext.solids,
        solidMeshes: solidList,
        pads: movementContext && movementContext.pads,
        boosters: movementContext && movementContext.boosters,
        teleporters: movementContext && movementContext.teleporters,
        abilitiesAllowed: !movementContext || movementContext.abilitiesAllowed !== false,
        skillOverride: bot.skillProfile || null,
        viewerPos: playerState.position,
        target,
        callbacks: {
          spawnTracer,
          spawnBurst,
          updateChronoVisual: updateAvatarChronoVisual,
          updateGrappleVisual: updateAvatarGrappleVisual,
          onDamage: (damage, weapon, isHeadshot) => {
            if (target && target.uid === playerState.uid && isLocalKatanaDeflecting()) {
              tryInterceptDeflect(bot.pos, _tmpA.set(playerState.position.x, playerState.position.y + (playerState.eye || 1.6), playerState.position.z), state.lastPlayerDir, solidList);
              return;
            }
            if (target && root.NetcodeSystem && typeof root.NetcodeSystem.applyBotDamage === 'function') {
              root.NetcodeSystem.applyBotDamage(bot.uid, target.uid, damage, weapon, Boolean(isHeadshot));
            }
          },
          onShot: (firingBot, origin, endPoint, weapon) => {
            if (root.NetcodeSystem && typeof root.NetcodeSystem.reportBotShot === 'function') {
              root.NetcodeSystem.reportBotShot(firingBot.uid, origin, endPoint, weapon);
            }
          }
        }
      });

      const avatar = remoteAvatars.get(bot.uid);
      if (avatar) {
        avatar.pos.copy(bot.pos);
        avatar.targetPos.copy(bot.pos);
        avatar.yaw = bot.yaw;
        avatar.targetYaw = bot.yaw;
        avatar.pitch = bot.pitch || 0;
        avatar.adsWeight = bot.adsWeight || 0;
        avatar.posture = bot.posture || 'standing';
        avatar.chronoTier = bot.chronoTier || 0;
        avatar.grapplePoint = bot.grapplePoint ? bot.grapplePoint : null;
        const liveSlotWep = bot.activeWeaponSlot === 'secondary' && bot.secondaryBuild
          ? bot.secondaryBuild.weaponId
          : bot.profile.weapon;
        if (liveSlotWep && liveSlotWep !== avatar.activeSlot) {
          avatar.activeSlot = liveSlotWep;
          if (VI && typeof VI.mountArenaOperatorWeapon === 'function' && avatar.visual && avatar.visual.operatorRoot) {
            VI.mountArenaOperatorWeapon(avatar.visual.operatorRoot, {
              weaponId: liveSlotWep,
              camoId: avatar.camoId || bot.camoId || 'factory',
              attachments: bot.activeWeaponSlot === 'secondary' ? bot.profile.secondaryAttachments : bot.profile.attachments
            });
          }
        }
      }

      bot.poseTimer -= dt;
      if (bot.poseTimer <= 0) {
        bot.poseTimer = 1 / 15;
        if (root.NetcodeSystem && typeof root.NetcodeSystem.reportBotPose === 'function') {
          const activeSlotWep = bot.activeWeaponSlot === 'secondary' && bot.secondaryBuild
            ? bot.secondaryBuild.weaponId
            : bot.profile.weapon;
          const posePayload = {
            x: bot.pos.x,
            y: bot.pos.y,
            z: bot.pos.z,
            yaw: bot.yaw,
            slot: activeSlotWep,
            ct: bot.chronoTier || 0
          };
          if (bot.grapplePoint) {
            posePayload.gx = bot.grapplePoint.x;
            posePayload.gy = bot.grapplePoint.y;
            posePayload.gz = bot.grapplePoint.z;
          }
          root.NetcodeSystem.reportBotPose(bot.uid, posePayload);
        }
      }
    }
  }

  function upsertRemoteAvatar(uid, info) {
    if (!avatarGroup || !uid) return null;
    let entry = remoteAvatars.get(uid);
    if (!entry) {
      const isBot = Boolean(info && info.isBot);
      const botType = info && Number.isFinite(info.botType) ? info.botType : 0;
      const localTeamInit = getLocalTeam();
      const isAllyInit = Boolean(localTeamInit && info && info.team && info.team === localTeamInit);
      const teamRole = isAllyInit ? 'ally' : 'enemy';
      const color = isAllyInit ? 0x38bdf8 : 0xff4d4d;
      const initWeaponId = (info && info.slot) || (isBot ? getBotArchetypes()[botType % getBotArchetypes().length].weapon : 'rifle');
      const initCamoId = (info && info.camoId) || 'factory';
      const initAttachments = (info && info.attachments) || null;
      const visual = createAvatarMesh({
        name: (info && info.name) || 'PLAYER',
        accentColor: color,
        teamRole,
        isBot,
        weaponId: initWeaponId,
        camoId: initCamoId,
        attachments: initAttachments
      });
      visual.headMesh.userData.remoteUid = uid;
      visual.headMesh.userData.hitbox = 'head';
      visual.bodyMesh.userData.remoteUid = uid;
      visual.bodyMesh.userData.hitbox = 'body';
      avatarGroup.add(visual.group);
      entry = {
        uid,
        name: (info && info.name) || 'PLAYER',
        visual,
        pos: new THREE.Vector3(0, 2, 0),
        targetPos: new THREE.Vector3(0, 2, 0),
        yaw: 0,
        targetYaw: 0,
        pitch: 0,
        adsWeight: 0,
        posture: 'standing',
        hp: 100,
        armor: isArmorEnabled() ? 100 : 0,
        alive: true,
        isBot: Boolean(info && info.isBot),
        botType: info && Number.isFinite(info.botType) ? info.botType : null,
        team: (info && info.team) || '',
        activeSlot: initWeaponId,
        camoId: initCamoId,
        callingCardId: (info && info.callingCardId) || 'cc_tactical_grid',
        clanTag: (info && info.clanTag) || '',
        attachments: initAttachments,
        chronoTier: Number(info && info.ct) || 0,
        grapplePoint: null
      };
      remoteAvatars.set(uid, entry);
    }
    if (info) {
      if (typeof info.isBot === 'boolean') entry.isBot = info.isBot;
      if (Number.isFinite(info.botType)) entry.botType = info.botType;
      if (typeof info.team === 'string') entry.team = info.team;
      if (typeof info.x === 'number' && typeof info.y === 'number' && typeof info.z === 'number') {
        entry.targetPos.set(info.x, info.y, info.z);
        if (info.snap) entry.pos.copy(entry.targetPos);
      }
      if (typeof info.yaw === 'number') {
        entry.targetYaw = info.yaw;
        if (info.snap) entry.yaw = info.yaw;
      }
      if (typeof info.armor === 'number') {
        entry.armor = Math.max(0, Math.min(100, info.armor));
      }
      if (typeof info.hp === 'number') {
        entry.hp = Math.max(0, Math.min(100, info.hp));
        const ratio = entry.hp / 100;
        entry.visual.hpFill.scale.x = Math.max(0.001, ratio);
        entry.visual.hpFill.position.x = -(1 - ratio) * 0.455;
        const localTeam = getLocalTeam();
        const isAllyEntry = Boolean(localTeam && entry.team && entry.team === localTeam);
        entry.visual.hpFill.material.color.setHex(
          isAllyEntry
            ? 0x38bdf8
            : ((entry.armor || 0) > 0 ? 0xff7849 : (ratio > 0.5 ? 0xff4d4d : ratio > 0.25 ? 0xff9f43 : 0xff2e4c))
        );
      }
      if (typeof info.alive === 'boolean') {
        const wasAliveEntry = entry.alive;
        entry.alive = info.alive;
        if (!entry.alive) {
          entry.chronoTier = 0;
          entry.grapplePoint = null;
          updateAvatarChronoVisual(entry.visual, 0, 0);
          updateAvatarGrappleVisual(entry.visual, null, null);
          if (wasAliveEntry && VI && typeof VI.triggerAvatarDeath === 'function') {
            VI.triggerAvatarDeath(entry.visual, { avatarYaw: entry.yaw });
          } else if (!entry.visual.deathState || !entry.visual.deathState.active) {
            entry.visual.group.visible = false;
          }
        } else {
          if (!wasAliveEntry && VI && typeof VI.resetAvatarDeath === 'function') {
            VI.resetAvatarDeath(entry.visual);
          }
          entry.visual.group.visible = true;
        }
      }
      let weaponNeedsRemount = false;
      if (typeof info.slot === 'string' && info.slot) {
        if (entry.activeSlot !== info.slot) {
          weaponNeedsRemount = true;
          entry.swapAnimTimer = 0.36;
        }
        entry.activeSlot = info.slot;
        entry.visual.gunBar.visible = info.slot !== 'knife' && info.slot !== 'melee';
      }
      if (typeof info.camoId === 'string' && info.camoId && entry.camoId !== info.camoId) {
        entry.camoId = info.camoId;
        weaponNeedsRemount = true;
      }
      if (typeof info.callingCardId === 'string' && info.callingCardId) entry.callingCardId = info.callingCardId;
      if (typeof info.clanTag === 'string') entry.clanTag = info.clanTag;
      if (info.attachments) entry.attachments = info.attachments;
      if (weaponNeedsRemount && entry.activeSlot !== 'knife' && entry.activeSlot !== 'melee' &&
          VI && typeof VI.mountArenaOperatorWeapon === 'function' && entry.visual && entry.visual.operatorRoot) {
        VI.mountArenaOperatorWeapon(entry.visual.operatorRoot, {
          weaponId: entry.activeSlot,
          camoId: entry.camoId || 'factory',
          attachments: entry.attachments || null
        });
      }
      if (typeof info.ct === 'number') {
        entry.chronoTier = info.ct;
      }
      if (typeof info.gx === 'number' && typeof info.gy === 'number' && typeof info.gz === 'number') {
        if (!entry.grapplePoint) entry.grapplePoint = new THREE.Vector3();
        entry.grapplePoint.set(info.gx, info.gy, info.gz);
      } else if ('gx' in info || info.clearGrapple) {
        entry.grapplePoint = null;
      }
    }
    const botBrain = arenaBotAi.get(uid);
    if (botBrain) {
      const wasAlive = botBrain.alive;
      botBrain.hp = entry.hp;
      botBrain.alive = entry.alive;
      if (entry.team) botBrain.team = entry.team;
      if (!wasAlive && botBrain.alive && info && info.snap) {
        botBrain.visual.group.position.copy(entry.pos);
        botBrain.visual.group.rotation.y = entry.yaw;
        botBrain.yaw = entry.yaw;
        resetArenaBotBrain(botBrain);
      }
    }
    return entry;
  }

  function removeRemoteAvatar(uid) {
    const entry = remoteAvatars.get(uid);
    if (!entry) return;
    if (entry.visual) {
      if (entry.visual.group.parent) entry.visual.group.parent.remove(entry.visual.group);
      disposeAvatarAuxVisuals(entry.visual);
    }
    remoteAvatars.delete(uid);
    arenaBotAi.delete(uid);
  }

  // ---------- Firing, Hitscan & Damage Resolution ----------
  function triggerHitmarker(isHeadshot, isKill, opts) {
    const o = opts || {};
    state.hitmarkerTimer = isKill ? 0.24 : (o.armorCracked ? 0.24 : 0.16);
    state.hitmarkerHeadshot = Boolean(isHeadshot);
    state.hitmarkerKill = Boolean(isKill);
    state.hitmarkerArmor = Boolean(o.hitArmor);
    state.hitmarkerArmorCracked = Boolean(o.armorCracked);
    if (root.WeaponAudio) {
      if (isKill) root.WeaponAudio.killConfirm();
      else if (o.hitArmor && typeof root.WeaponAudio.armorHitmarker === 'function') {
        root.WeaponAudio.armorHitmarker(Boolean(o.armorCracked));
      } else {
        root.WeaponAudio.hitmarker(isHeadshot);
      }
    }
  }

  function tryFire(origin, forwardDir, opts) {
    const o = opts || {};
    if (state.plating) cancelArmorPlate();
    const slot = state.activeSlot;
    const isScorestreak = slot === 'scorestreak' && Boolean(state.activeScorestreakWeapon);
    const isKnife = slot === 'melee';
    const build = getActiveBuild(slot);
    const weaponId = isKnife ? 'knife' : (build ? build.weaponId : 'rifle');
    const isKatana = weaponId === 'katana';
    const isFan = Boolean(o.fanFire && build && build.altFireMode === 'fan');

    if (state.reloading && !isScorestreak && !isKatana) {
      if (state.reloadVariant === 'shell') {
        const hadAmmo = (state.ammo[slot] || 0) > 0;
        interruptReload();
        if (!hadAmmo) return { fired: false, interruptedReload: true };
        // At least 1 shell was already loaded -> cancelled immediately, fall through and fire!
      } else {
        return { fired: false };
      }
    }
    if (!canFireWithCooldown(state.fireCooldown, Boolean(o.isBurstFollowup))) return { fired: false };

    // Minigun requires brief rotary spin-up before unleashing 1400 RPM
    if (isScorestreak && weaponId === 'minigun' && state.minigunSpin < 0.55) {
      return { fired: false, spinningUp: true };
    }

    // Primary Ronin Katana 3-hit directional slash combo (unlimited uses, wide melee cleave)
    if (isKatana) {
      const combo = state.katanaSlashCombo;
      state.katanaSlashCombo = (state.katanaSlashCombo + 1) % 3;
      state.fireCooldown = build.fireInterval || 0.36;
      state.katanaDeflectActive = false;
      if (root.WeaponAudio) root.WeaponAudio.fireWeapon('katana', { combo });
      if (root.ViewmodelSystem && typeof root.ViewmodelSystem.triggerKatanaSlash === 'function') {
        root.ViewmodelSystem.triggerKatanaSlash(combo);
      }
      const kCfg = (build && build.katanaConfig) || {};
      const reach = Math.max(1.5, Number(kCfg.slashRange) || 6.5);
      const coneDot = Number.isFinite(Number(kCfg.slashConeDot)) ? Number(kCfg.slashConeDot) : 0.35;
      const slashBase = Math.max(1, Number(kCfg.slashDamage) || 100);
      const slashHead = Math.max(slashBase, Number(kCfg.slashHeadDamage) || 200);
      const dir = forwardDir.clone().normalize();
      const slashRes = {
        fired: true,
        slot: 'katana',
        loadoutSlot: slot,
        weaponId: 'katana',
        weaponName: build.name,
        origin: origin.clone(),
        dir: dir.clone(),
        endPoint: origin.clone().addScaledVector(dir, reach),
        hitKind: 'world',
        hitId: null,
        isHeadshot: false,
        damage: 0,
        killed: false,
        distance: reach,
        recoilPitch: 0,
        recoilYaw: 0,
        kickbackForce: 0,
        kickbackGroundLift: 0
      };
      // Cleave targets, warmup bots, and remote players inside katanaConfig slash cone
      const baseDmg = combo === 2 ? Math.round(slashBase * 1.25) : slashBase;
      const critDmg = combo === 2 ? Math.round(slashHead * 1.15) : slashHead;
      if (warmupEnabled) {
        for (const bot of warmupBots) {
          if (!bot.alive) continue;
          const bPos = _tmpA.set(bot.pos.x, bot.pos.y + 1.15, bot.pos.z);
          const to = _tmpB.copy(bPos).sub(origin);
          const dist = to.length();
          if (dist <= reach && to.divideScalar(Math.max(0.01, dist)).dot(dir) >= coneDot) {
            const isCrit = Math.abs((origin.y + dir.y * dist) - (bot.pos.y + 1.72)) < 0.42;
            const dmg = isCrit ? critDmg : baseDmg;
            bot.hp = Math.max(0, bot.hp - dmg);
            const ratio = bot.hp / 100;
            bot.visual.hpFill.scale.x = Math.max(0.001, ratio);
            bot.visual.hpFill.position.x = -(1 - ratio) * 0.455;
            slashRes.hitKind = 'bot';
            slashRes.hitId = bot.name;
            slashRes.damage += dmg;
            slashRes.isHeadshot = slashRes.isHeadshot || isCrit;
            slashRes.distance = dist;
            spawnBurst(bPos, isCrit ? 0xffb347 : 0x65e7ff, 12, 7.0);
            if (bot.hp <= 0) {
              bot.alive = false;
              bot.respawnTimer = 2.4;
              bot.chronoTier = 0;
              bot.grapplePoint = null;
              if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
                VI.triggerAvatarDeath(bot.visual, {
                  avatarYaw: bot.yaw,
                  hitDirX: dir ? dir.x : undefined,
                  hitDirZ: dir ? dir.z : undefined,
                  isHeadshot: isCrit
                });
              } else if (bot.visual && bot.visual.group) {
                bot.visual.group.visible = false;
              }
              updateAvatarChronoVisual(bot.visual, 0, 0);
              updateAvatarGrappleVisual(bot.visual, null, null);
              slashRes.killed = true;
              warmupKills += 1;
              triggerHitmarker(isCrit, true);
              if (onWeaponXpCb && LS) {
                const baseXp = isCrit ? LS.XP_REWARDS.botHeadshot : LS.XP_REWARDS.botKill;
                const amount = (root.BotAISystem && typeof root.BotAISystem.computeBotXpReward === 'function')
                  ? root.BotAISystem.computeBotXpReward(baseXp)
                  : baseXp;
                onWeaponXpCb({ weaponId: 'katana', source: isCrit ? 'bot_headshot' : 'bot_kill', amount, isHeadshot: isCrit });
              }
              recordCombatKill({
                weaponId: 'katana',
                isBot: true,
                isHeadshot: isCrit,
                distance: dist,
                isAirOrSurf: Boolean(o.airborne || o.isSurfing),
                isHighSpeed: (Number(o.moveSpeed) || 0) >= 13.5
              });
              if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: 'katana', weaponId: 'katana', isHeadshot: isCrit, totalKills: warmupKills });
            } else {
              triggerHitmarker(isCrit, false);
            }
          }
        }
      }
      const localTeamKat = getLocalTeam();
      for (const [uid, av] of remoteAvatars) {
        if (!av.alive) continue;
        if (localTeamKat && av.team && av.team === localTeamKat) continue;
        const aPos = _tmpA.set(av.pos.x, av.pos.y + 1.15, av.pos.z);
        const to = _tmpB.copy(aPos).sub(origin);
        const dist = to.length();
        if (dist <= reach && to.divideScalar(Math.max(0.01, dist)).dot(dir) >= coneDot) {
          const isCrit = Math.abs((origin.y + dir.y * dist) - (av.pos.y + 1.72)) < 0.42;
          const dmg = isCrit ? critDmg : baseDmg;
          slashRes.hitKind = 'player';
          slashRes.hitId = uid;
          slashRes.isHeadshot = isCrit;
          slashRes.damage = dmg;
          slashRes.distance = dist;
          slashRes.endPoint.copy(aPos);
          spawnBurst(aPos, isCrit ? 0xffb347 : 0x65e7ff, 12, 7.0);
          triggerHitmarker(isCrit, false);
          break;
        }
      }
      // Also check holo targets within katana slash
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        if (!tgt.alive) continue;
        const tPos = tgt.group.position;
        const to = _tmpB.copy(tPos).sub(origin);
        const dist = to.length();
        if (dist <= reach && to.divideScalar(Math.max(0.01, dist)).dot(dir) >= coneDot) {
          tgt.alive = false;
          tgt.group.visible = false;
          spawnBurst(tPos, 0x65e7ff, 10, 7.0);
          triggerHitmarker(false, false);
          if (root.WeaponAudio) root.WeaponAudio.targetShatter(false);
          if (onWeaponXpCb && LS) {
            onWeaponXpCb({
              weaponId: 'katana',
              source: 'target',
              amount: LS.XP_REWARDS.targetHit,
              isHeadshot: false
            });
          }
        }
      }
      return slashRes;
    }

    // Handle Scorestreak Ammo & Projectiles (RPG-7, MGL-6 Grenade Launcher, Hyper-Rail, Minigun)
    let akimboSide = state.akimboSide;
    if (isScorestreak) {
      if (!build || state.scorestreakAmmo <= 0) {
        state.activeScorestreakWeapon = '';
        switchSlot('primary', true);
        return { fired: false, empty: true };
      }
      const infAmmo = Boolean(root.DevMode && typeof root.DevMode.isCombatCheatActive === 'function' && root.DevMode.isCombatCheatActive('infiniteAmmo'));
      if (!infAmmo) state.scorestreakAmmo -= 1;
      state.fireCooldown = build.fireInterval;
      if (weaponId === 'grenadelauncher') {
        state.mglDrumAngle += Math.PI / 3;
      }
      if (root.WeaponAudio) root.WeaponAudio.fireWeapon(weaponId, {});
      if (root.ViewmodelSystem) root.ViewmodelSystem.triggerFireRecoil(weaponId, {});

      if (weaponId === 'rpg' || weaponId === 'grenadelauncher') {
        const dir = forwardDir.clone().normalize();
        const muzzle = origin.clone().addScaledVector(dir, 0.7);
        spawnProjectile(weaponId, muzzle, dir, weaponId);
        const resProj = {
          fired: true,
          slot: weaponId,
          loadoutSlot: 'scorestreak',
          weaponId,
          weaponName: build.name,
          origin: origin.clone(),
          dir,
          endPoint: origin.clone().addScaledVector(dir, 40),
          hitKind: 'world',
          hitId: null,
          isHeadshot: false,
          damage: 0,
          killed: false,
          distance: 40,
          recoilPitch: build.recoilPitch,
          recoilYaw: (Math.random() - 0.5) * 0.01,
          kickbackForce: build.kickbackForce || 0,
          kickbackGroundLift: build.kickbackGroundLift || 0
        };
        if (state.scorestreakAmmo <= 0) {
          setTimeout(() => {
            if (state.activeSlot === 'scorestreak' && state.scorestreakAmmo <= 0) {
              state.activeScorestreakWeapon = '';
              switchSlot('primary', true);
            }
          }, 320);
        }
        return resProj;
      }
    } else if (!isKnife) {
      if (!build) return { fired: false };
      if (state.ammo[slot] <= 0) {
        if (root.WeaponAudio) root.WeaponAudio.dryFire();
        startReload();
        return { fired: false, empty: true };
      }
      const infAmmo = Boolean(root.DevMode && typeof root.DevMode.isCombatCheatActive === 'function' && root.DevMode.isCombatCheatActive('infiniteAmmo'));
      if (!infAmmo) state.ammo[slot] -= 1;
      // 3-round burst queueing (F-33 Burst / FAMAS)
      if (!o.isBurstFollowup && build.burstCount && build.burstCount > 1) {
        state.burstRemaining = Math.min(build.burstCount - 1, state.ammo[slot]);
        state.burstTimer = build.burstDelay || 0.068;
        state.fireCooldown = build.burstCooldown || 0.30;
      } else if (o.isBurstFollowup) {
        state.fireCooldown = state.burstRemaining > 0 ? 0.01 : (build.burstCooldown || 0.26);
      } else {
        state.fireCooldown = isFan ? (build.fanFireInterval || 0.21) : build.fireInterval;
      }
      if (build.dualWield) {
        akimboSide = state.akimboSide;
        state.akimboSide = state.akimboSide === 'right' ? 'left' : 'right';
      }
      if (weaponId === 'revolver') {
        state.cylinderIndex = (state.cylinderIndex + 1) % Math.max(1, build.magSize || 6);
        state.chargeProgress = 0;
        state.chargeReadyToFire = false;
        state.chargeRatchetStage = 0;
      }
      if (root.WeaponAudio) root.WeaponAudio.fireWeapon(weaponId, { suppressed: build.suppressed, fanFire: isFan });
      if (root.ViewmodelSystem) root.ViewmodelSystem.triggerFireRecoil(weaponId, { fanFire: isFan, akimboSide });
    } else {
      state.fireCooldown = o.heavy ? 0.65 : 0.42;
      if (root.ViewmodelSystem) root.ViewmodelSystem.triggerFireRecoil('knife');
    }

    const maxRange = isKnife ? 3.2 : build.range;
    const solidList = o.solidMeshes || (typeof root.solidMeshes !== 'undefined' ? root.solidMeshes : []);
    const pellets = isKnife ? 1 : Math.max(1, build.pellets || 1);

    // Base spread interpolated cleanly between hipfire and True ADS (or Fan-the-Hammer cone)
    let baseSpread = 0;
    if (!isKnife) {
      const moveSpeed = Number(o.moveSpeed) || 0;
      const airborne = Boolean(o.airborne);
      const adsT = state.adsProgress;
      const chronoW = state.chronoActive ? state.chronoWeight : 0;
      const chronoAirMul = chronoW > 0 && build.chronoAirSpreadMul
        ? (1 + (build.chronoAirSpreadMul - 1) * chronoW)
        : 1;
      if (isFan) {
        baseSpread = (build.fanSpread || 0.042) + state.spreadBloom * 1.45;
        if (moveSpeed > 3.5) baseSpread += Math.min(0.016, (moveSpeed - 3.5) * 0.0011);
        if (airborne) baseSpread += 0.014 * chronoAirMul;
        state.spreadBloom = Math.min(0.032, state.spreadBloom + 0.0085);
      } else if (weaponId === 'revolver') {
        baseSpread = build.spreadAds;
        if (moveSpeed > 4.5) baseSpread += Math.min(build.spreadMove * 0.5, (moveSpeed - 4.5) * 0.00035) * (1 - chronoW * 0.55);
        if (airborne) baseSpread += 0.0022 * chronoAirMul;
        baseSpread += state.spreadBloom * 0.45;
        state.spreadBloom = Math.min(0.022, state.spreadBloom + 0.0045);
      } else {
        baseSpread = build.spreadHip + (build.spreadAds - build.spreadHip) * adsT;
        if (moveSpeed > 3.5) baseSpread += Math.min(build.spreadMove, (moveSpeed - 3.5) * 0.00075) * (1 - adsT * 0.35) * (1 - chronoW * 0.25);
        if (airborne) baseSpread += (((weaponId === 'awp' || weaponId === 'scout') && adsT < 0.6) ? 0.016 : (0.0042 * (1 - adsT * 0.35))) * chronoAirMul;
        baseSpread += state.spreadBloom;
        state.spreadBloom = Math.min(0.026, state.spreadBloom + (build.auto ? 0.0028 : 0.0052));
      }
    }

    // Collect shootable meshes once for all pellets (skip teammates in TDM 5v5)
    const localTeam = getLocalTeam();
    const shootables = [];
    if (rangeResetMesh) shootables.push(rangeResetMesh);
    for (const t of targets) {
      if (t.alive) shootables.push(t.headMesh, t.bodyMesh);
    }
    if (warmupEnabled) {
      for (const b of warmupBots) {
        if (b.alive) shootables.push(b.visual.headMesh, b.visual.bodyMesh);
      }
    }
    for (const [, av] of remoteAvatars) {
      if (!av.alive) continue;
      if (localTeam && av.team && av.team === localTeam) continue;
      shootables.push(av.visual.headMesh, av.visual.bodyMesh);
    }

    const tracerColors = {
      standard: weaponId === 'awp' || weaponId === 'scout' || weaponId === 'railcannon' ? 0x7ef2ff : weaponId === 'revolver' ? (isFan ? 0xffb85c : 0xffe48a) : weaponId === 'deagle' ? 0xffcf70 : 0xffe8a6,
      brass: 0xffd15c,
      crimson: 0xff5e78,
      cyan: 0x4ef2ff,
      stealth: 0
    };
    const tracerCol = isKnife ? 0 : (tracerColors[build.tracerStyle] ?? 0xffe8a6);
    const kickbackForce = isKnife ? 0 : (isFan && build.fanKickbackForce ? build.fanKickbackForce : (build.kickbackForce || 0));
    const kickbackGroundLift = isKnife ? 0 : (build.kickbackGroundLift || 0);

    const result = {
      fired: true,
      fanFire: isFan,
      slot: weaponId,
      loadoutSlot: slot,
      weaponId,
      weaponName: isKnife ? 'Knife' : build.name,
      suppressed: Boolean(!isKnife && build && build.suppressed),
      origin: origin.clone(),
      dir: forwardDir.clone().normalize(),
      endPoint: origin.clone().addScaledVector(forwardDir, maxRange),
      hitKind: 'world',
      hitId: null,
      isHeadshot: false,
      damage: 0,
      killed: false,
      distance: maxRange,
      recoilPitch: isKnife ? 0 : (isFan ? build.recoilPitch * 0.72 : build.recoilPitch * (1 - state.adsProgress * 0.18)),
      recoilYaw: isKnife ? 0 : (Math.random() - 0.5) * 2 * build.recoilYaw * (isFan ? 1.85 : (1 - state.adsProgress * 0.22)),
      kickbackForce,
      kickbackGroundLift
    };

    const playerDmgMap = new Map();
    const botDmgMap = new Map();
    const isPiercingRail = isScorestreak && weaponId === 'railcannon';

    for (let pIdx = 0; pIdx < pellets; pIdx++) {
      _rayOrigin.copy(origin);
      _rayDir.copy(forwardDir).normalize();

      const pelletCone = !isKnife ? (baseSpread + (pellets > 1 ? build.pelletSpread : 0)) : 0;
      if (pelletCone > 0.0001) {
        _right.crossVectors(_rayDir, _worldUp).normalize();
        if (_right.lengthSq() < 0.001) _right.set(1, 0, 0);
        _up.crossVectors(_right, _rayDir).normalize();
        const angle = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * pelletCone;
        _rayDir.addScaledVector(_right, Math.cos(angle) * rad).addScaledVector(_up, Math.sin(angle) * rad).normalize();
      }

      _combatRay.set(_rayOrigin, _rayDir);
      _combatRay.near = 0.08;
      _combatRay.far = maxRange;

      let closestWorldDist = maxRange;
      let firstWorldHit = null;
      if (solidList && solidList.length > 0) {
        const worldHits = typeof root.fastRaycastSolids === 'function'
          ? root.fastRaycastSolids(_combatRay, solidList)
          : _combatRay.intersectObjects(solidList, false);
        firstWorldHit = firstActiveWorldHit(worldHits);
        if (firstWorldHit) closestWorldDist = firstWorldHit.distance;
      }

      let bestHit = null;
      let pierceHits = null;
      if (shootables.length > 0) {
        const dynHits = _combatRay.intersectObjects(shootables, false);
        if (isPiercingRail) {
          pierceHits = dynHits.filter((h) => h && h.distance <= closestWorldDist + 0.05);
          bestHit = pierceHits[0] || null;
        } else {
          bestHit = pickBestDynamicHit(dynHits, closestWorldDist);
        }
      }

      const hitDist = isPiercingRail ? closestWorldDist : (bestHit ? bestHit.distance : closestWorldDist);
      const endPoint = _tmpB.copy(_rayOrigin).addScaledVector(_rayDir, hitDist).clone();
      if (pIdx === 0) {
        result.dir.copy(_rayDir);
        result.endPoint.copy(endPoint);
        result.distance = bestHit ? bestHit.distance : hitDist;
      }

      // Draw tracer unless suppressed Subsonic stealth round
      if (!isKnife && tracerCol && (pellets === 1 || pIdx < 4)) {
        _right.crossVectors(_rayDir, _worldUp).normalize();
        const sideOffset = build.dualWield ? (akimboSide === 'left' ? -0.17 : 0.17) : (state.adsProgress > 0.45 ? 0.0 : 0.14);
        const muzzleStart = _rayOrigin.clone()
          .addScaledVector(_rayDir, 0.55)
          .addScaledVector(_right, sideOffset)
          .addScaledVector(_worldUp, state.adsProgress > 0.45 ? -0.03 : -0.10);
        spawnTracer(muzzleStart, endPoint, tracerCol);
        if (isPiercingRail) {
          spawnRailBeam(muzzleStart, endPoint, build);
        }
      }

      const hitsToProcess = isPiercingRail && pierceHits ? pierceHits : (bestHit ? [bestHit] : []);
      if (hitsToProcess.length === 0) {
        if (!isKnife && closestWorldDist < maxRange && pIdx < 3) {
          spawnBurst(endPoint, isPiercingRail ? 0x56f0ff : 0xffe2a0, pellets > 1 ? 2 : 5, 4.2);
        }
        continue;
      }

      const seenPiercedKeys = isPiercingRail ? new Set() : null;
      for (const curHit of hitsToProcess) {
        const ud = curHit.object.userData || {};

        // Case A: Sandbox Range Reset Switch
        if (ud.isRangeReset) {
          result.hitKind = 'range_reset';
          resetTargets();
          spawnBurst(endPoint, 0x7dff9e, 12, 6.0);
          if (root.WeaponAudio) root.WeaponAudio.targetShatter(true);
          break;
        }

        // Case B: Holographic Target (Range or Gauntlet)
        if (typeof ud.targetIndex === 'number') {
          const tgt = targets[ud.targetIndex];
          if (tgt && tgt.alive) {
            const isHead = ud.targetRole === 'head';
            tgt.alive = false;
            tgt.group.visible = false;
            result.hitKind = 'target';
            result.hitId = tgt.id;
            result.isHeadshot = result.isHeadshot || isHead;
            result.killed = true;
            spawnBurst(curHit.point, isHead ? 0xffb347 : 0x56eeff, isHead ? 14 : 10, 7.2);
            triggerHitmarker(isHead, false);
            if (root.WeaponAudio) root.WeaponAudio.targetShatter(isHead);

            if (!isKnife && !isScorestreak && onWeaponXpCb && LS) {
              onWeaponXpCb({
                weaponId,
                source: isHead ? 'bullseye' : 'target',
                amount: isHead ? LS.XP_REWARDS.bullseyeHit : LS.XP_REWARDS.targetHit,
                isHeadshot: isHead
              });
            }

            if (targetMode === 'range') {
              if (!rangeStats.active && rangeStats.hits === 0) {
                rangeStats.active = true;
                rangeStats.startTime = performance.now();
              }
              rangeStats.hits += 1;
              if (isHead) rangeStats.headshots += 1;
              if (rangeStats.hits >= rangeStats.total) {
                rangeStats.active = false;
                rangeStats.clearTime = (performance.now() - rangeStats.startTime) / 1000;
                if (root.WeaponAudio) root.WeaponAudio.roundHorn(true);
              }
              updateRangeScoreboard();
            } else if (targetMode === 'gauntlet') {
              gauntletHits += 1;
              if (onTargetProgressCb) onTargetProgressCb(getTargetProgress());
            }
          }
          continue;
        }

        // Case C: Solo Arena / Sandbox Adaptive Bot (aggregate pellet damage cleanly!)
        if (typeof ud.botIndex === 'number') {
          if (seenPiercedKeys) {
            const pk = 'b:' + ud.botIndex;
            if (seenPiercedKeys.has(pk)) continue;
            seenPiercedKeys.add(pk);
          }
          const bot = warmupBots[ud.botIndex];
          if (bot && bot.alive) {
            const isHead = ud.hitbox === 'head';
            const dmg = isKnife
              ? (o.heavy ? 100 : 55)
              : isScorestreak
                ? (isHead ? build.damageHead : build.damageBody)
                : (LS ? LS.computeDistanceDamage(build, curHit.distance, isHead, true, isFan) : (isHead ? build.damageHead : build.damageBody));
            if (root.BotAISystem && typeof root.BotAISystem.alertBotDamage === 'function') {
              root.BotAISystem.alertBotDamage(bot, origin);
            }
            const prev = botDmgMap.get(ud.botIndex) || { bot, dmg: 0, isHead: false, point: curHit.point, dist: curHit.distance };
            prev.dmg += dmg;
            prev.isHead = prev.isHead || isHead;
            prev.point = curHit.point;
            prev.dist = curHit.distance;
            botDmgMap.set(ud.botIndex, prev);
          }
          continue;
        }

        // Case D: Remote WebRTC Player Avatar (aggregate pellet damage cleanly!)
        if (ud.remoteUid) {
          if (seenPiercedKeys) {
            const pk = 'p:' + ud.remoteUid;
            if (seenPiercedKeys.has(pk)) continue;
            seenPiercedKeys.add(pk);
          }
          const av = remoteAvatars.get(ud.remoteUid);
          if (av && av.alive) {
            const isHead = ud.hitbox === 'head';
            const dmg = isKnife
              ? (o.heavy ? 100 : 55)
              : isScorestreak
                ? (isHead ? build.damageHead : build.damageBody)
                : (LS ? LS.computeDistanceDamage(build, curHit.distance, isHead, false, isFan) : (isHead ? build.damageHead : build.damageBody));
            const hostBot = arenaBotAi.get(ud.remoteUid);
            if (hostBot && root.BotAISystem && typeof root.BotAISystem.alertBotDamage === 'function') {
              root.BotAISystem.alertBotDamage(hostBot, origin);
            }
            const prev = playerDmgMap.get(ud.remoteUid) || { uid: ud.remoteUid, dmg: 0, isHead: false, point: curHit.point, dist: curHit.distance };
            prev.dmg += dmg;
            prev.isHead = prev.isHead || isHead;
            prev.point = curHit.point;
            prev.dist = curHit.distance;
            playerDmgMap.set(ud.remoteUid, prev);
          }
        }
      }
    }

    // Resolve aggregated Warmup Bot hits (routes through 2-plate Armor when enabled!)
    for (const entry of botDmgMap.values()) {
      const { bot, dmg, isHead, point, dist } = entry;
      const dmgRes = applyWarmupBotDamage(bot, dmg, {
        armorPen: build ? build.armorPen : 1.0,
        hitDirX: forwardDir ? forwardDir.x : undefined,
        hitDirZ: forwardDir ? forwardDir.z : undefined,
        isHeadshot: isHead
      });
      result.hitKind = 'bot';
      result.hitId = bot.name;
      result.isHeadshot = result.isHeadshot || isHead;
      result.damage += dmg;
      spawnBurst(point, dmgRes.hitArmor ? 0x38b6ff : (isHead ? 0xffb347 : 0xff5e78), isHead || dmgRes.armorCracked ? 12 : 7, 6.2);

      if (dmgRes.killed) {
        result.killed = true;
        if (root.BotAISystem && typeof root.BotAISystem.recordPlayerKill === 'function') {
          root.BotAISystem.recordPlayerKill();
        }
        triggerHitmarker(isHead, true, { hitArmor: dmgRes.hitArmor, armorCracked: dmgRes.armorCracked });
        if (!isKnife && !isScorestreak && onWeaponXpCb && LS) {
          const baseXp = isHead ? LS.XP_REWARDS.botHeadshot : LS.XP_REWARDS.botKill;
          const amount = (root.BotAISystem && typeof root.BotAISystem.computeBotXpReward === 'function')
            ? root.BotAISystem.computeBotXpReward(baseXp)
            : baseXp;
          onWeaponXpCb({
            weaponId,
            source: isHead ? 'bot_headshot' : 'bot_kill',
            amount,
            isHeadshot: isHead
          });
        }
        recordCombatKill({
          weaponId,
          isBot: true,
          isHeadshot: isHead,
          distance: dist || result.distance,
          isAirOrSurf: Boolean(o.airborne || o.isSurfing),
          isHighSpeed: (Number(o.moveSpeed) || 0) >= 13.5,
          isScorestreakKill: isScorestreak
        });
        if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: weaponId, weaponId, isHeadshot: isHead, totalKills: warmupKills });
      } else {
        triggerHitmarker(isHead, false, { hitArmor: dmgRes.hitArmor, armorCracked: dmgRes.armorCracked });
      }
    }

    // Resolve aggregated Remote Player hits (pick highest-damage hit target for netcode event)
    if (playerDmgMap.size > 0) {
      let top = null;
      for (const entry of playerDmgMap.values()) {
        if (!top || entry.dmg > top.dmg) top = entry;
      }
      if (top) {
        const av = remoteAvatars.get(top.uid);
        const targetArmor = av && Number.isFinite(av.armor) ? av.armor : (isArmorEnabled() ? 100 : 0);
        const hitArmor = isArmorEnabled() && targetArmor > 0;
        const armorCracked = hitArmor && top.dmg >= targetArmor;
        result.hitKind = 'player';
        result.hitId = top.uid;
        result.isHeadshot = top.isHead;
        result.damage = top.dmg;
        result.distance = top.dist || result.distance;
        spawnBurst(top.point, hitArmor ? 0x38b6ff : (top.isHead ? 0xffb347 : 0xff4d6d), top.isHead || armorCracked ? 12 : 7, 6.5);
        triggerHitmarker(top.isHead, false, { hitArmor, armorCracked });
      }
    }

    // Bolt-action AWP unscopes cleanly on shot; lightweight Scout stays scoped in ADS!
    if (shouldUnscopeOnFire(weaponId, build) && state.adsHeld) {
      clearScope();
    }

    // Auto-clear Scorestreak weapon when out of ammo
    if (isScorestreak && state.scorestreakAmmo <= 0) {
      setTimeout(() => {
        if (state.activeSlot === 'scorestreak' && state.scorestreakAmmo <= 0) {
          state.activeScorestreakWeapon = '';
          switchSlot('primary', true);
        }
      }, 280);
    } else if (!isKnife && !isScorestreak && state.ammo[slot] === 0) {
      setTimeout(() => {
        if (state.activeSlot === slot && state.ammo[slot] === 0 && !state.reloading) {
          startReload();
        }
      }, (weaponId === 'awp' || weaponId === 'scout') ? 480 : weaponId === 'revolver' ? 280 : 180);
    }

    return result;
  }

  function triggerDamageFlash() {
    state.damageFlashTimer = 0.26;
  }

  // ---------- Per-Frame Update (Zero Allocations) ----------
  let animClock = 0;
  function update(dt, playerState, solidMeshes, movementContext) {
    const playerPos = playerState && (playerState.position || playerState.pos || playerState);
    const playerAlive = !playerState || playerState.alive !== false;
    const playerEye = playerState && Number(playerState.eye) > 0 ? Number(playerState.eye) : 1.6;
    const botTargetPos = playerPos
      ? _botTargetPos.set(playerPos.x, playerPos.y + Math.min(1.2, playerEye * 0.72), playerPos.z)
      : null;
    const botSolids = Array.isArray(solidMeshes) ? solidMeshes : [];
    const botPlayerState = { alive: playerAlive, eye: playerEye, uid: 'local' };
    animClock += dt;
    if (state.fireCooldown > 0) state.fireCooldown = Math.max(0, state.fireCooldown - dt);
    if (state.spreadBloom > 0) state.spreadBloom = Math.max(0, state.spreadBloom - dt * 0.055);
    if (state.hitmarkerTimer > 0) state.hitmarkerTimer = Math.max(0, state.hitmarkerTimer - dt);
    if (state.damageFlashTimer > 0) state.damageFlashTimer = Math.max(0, state.damageFlashTimer - dt);
    if (state.katanaDashCooldown > 0) state.katanaDashCooldown = Math.max(0, state.katanaDashCooldown - dt);
    if (state.katanaDashTimer > 0) state.katanaDashTimer = Math.max(0, state.katanaDashTimer - dt);
    if (state.katanaDeflectFlash > 0) state.katanaDeflectFlash = Math.max(0, state.katanaDeflectFlash - dt);

    // Track local player aim/position snapshot for Katana bullet deflection & camo stats
    if (playerPos) {
      state.lastPlayerPos.set(playerPos.x, playerPos.y + playerEye, playerPos.z);
    }
    if (playerState && typeof playerState.yaw === 'number') {
      const pitch = typeof playerState.pitch === 'number' ? playerState.pitch : 0;
      const cp = Math.cos(pitch);
      state.lastPlayerDir.set(-Math.sin(playerState.yaw) * cp, Math.sin(pitch), -Math.cos(playerState.yaw) * cp).normalize();
    }
    if (playerState && playerState.playerObj) {
      const po = playerState.playerObj;
      const spd = po.vel ? Math.hypot(po.vel.x, po.vel.z) : 0;
      state.lastPlayerAirborne = Boolean(!po.grounded || po.surfing);
      state.lastPlayerSliding = Boolean(po.low && po.grounded && spd > 6.5);
      state.lastPlayerWallrunning = Boolean(po.wallrun);
      state.lastPlayerSpeed = spd;
    }

    const activeBuild = getActiveBuild(state.activeSlot);

    // 3-round burst timer (F-33 Burst / FAMAS)
    if (state.burstRemaining > 0) {
      state.burstTimer -= dt;
      if (state.burstTimer <= 0) {
        state.burstRemaining -= 1;
        state.burstTimer = (activeBuild && activeBuild.burstDelay) || 0.058;
        state.burstReady = true;
      }
    }

    // Katana time-limited bullet deflect gauge (2.0s max active / 5.5s full recharge / 30% min)
    const katanaActive = Boolean(activeBuild && activeBuild.weaponId === 'katana');
    const deflectStep = advanceKatanaDeflect(
      state.katanaDeflectEnergy,
      state.katanaDeflectActive,
      katanaActive && state.katanaDeflectHeld && playerAlive,
      dt,
      activeBuild && activeBuild.katanaConfig
    );
    const zeroCd = Boolean(root.DevMode && typeof root.DevMode.isCombatCheatActive === 'function' && root.DevMode.isCombatCheatActive('zeroCooldowns'));
    if (zeroCd) {
      state.katanaDashCooldown = 0;
      state.katanaDeflectEnergy = 1.0;
      state.katanaDeflectActive = Boolean(katanaActive && state.katanaDeflectHeld && playerAlive);
    } else {
      state.katanaDeflectEnergy = deflectStep.energy;
      state.katanaDeflectActive = deflectStep.active;
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setKatanaState === 'function') {
      root.ViewmodelSystem.setKatanaState({
        deflecting: state.katanaDeflectActive,
        deflectEnergy: state.katanaDeflectEnergy,
        dashing: state.katanaDashTimer > 0,
        combo: state.katanaSlashCombo
      });
    }

    // Scorestreak Minigun spin-up & MGL-6 drum sync
    const isMinigun = state.activeSlot === 'scorestreak' && state.activeScorestreakWeapon === 'minigun';
    if (isMinigun && state.minigunHeld && state.scorestreakAmmo > 0) {
      state.minigunSpin = Math.min(1, state.minigunSpin + dt / 0.38);
    } else {
      state.minigunSpin = Math.max(0, state.minigunSpin - dt * 2.2);
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setScorestreakAnimState === 'function') {
      root.ViewmodelSystem.setScorestreakAnimState({
        minigunSpin: state.minigunSpin,
        mglDrumAngle: state.mglDrumAngle
      });
    }

    // Step 3D RPG Rockets, MGL-6 Grenades, Explosion Shockwaves, Hyper-Rail Plasma Beams & Nuke Cutscene
    updateProjectiles(dt, botSolids, playerState && playerState.playerObj);
    updateShockwaves(dt);
    updateRailBeams(dt);
    updateNukeCutscene(dt);

    // Step 1st-person CoD Armor Plate Insertion
    if (state.plating) {
      if (!playerAlive || !isArmorEnabled()) {
        cancelArmorPlate();
      } else {
        state.plateTimer -= dt;
        if (state.plateTimer <= 0) {
          state.plating = false;
          state.plateTimer = 0;
          if (state.sparePlates > 0 && state.armor < state.maxArmor) {
            state.sparePlates = Math.max(0, state.sparePlates - 1);
            state.armor = Math.min(state.maxArmor, state.armor + 50);
          }
        }
      }
    }

    // Restock Perk: passively recharges +1 spare Armor Plate every 25s
    if (playerAlive && isArmorEnabled() && hasPerk('restock') && state.sparePlates < state.maxSparePlates) {
      state.restockTimer += dt;
      if (state.restockTimer >= 25.0) {
        state.restockTimer = 0;
        state.sparePlates = Math.min(state.maxSparePlates, state.sparePlates + 1);
        if (typeof root.showToast === 'function') root.showToast('RESTOCK · +1 ARMOR PLATE');
      }
    } else {
      state.restockTimer = 0;
    }

    // Step world-space grounded Armor Plate pickups
    if (root.EquipmentSystem && typeof root.EquipmentSystem.update === 'function') {
      root.EquipmentSystem.update(dt, {
        solidMeshes: botSolids,
        playerPos: playerPos ? _tmpB.set(playerPos.x, playerPos.y, playerPos.z) : null,
        playerDir: state.lastPlayerDir,
        hasBattleHardened: hasPerk('battle_hardened'),
        ...buildEquipmentCallbacks()
      });
    }

    // Tactical Nuke Bomber Flyover, Impact Flash, Shake & Team-Safe Elimination
    if (state.nukeState.flashAlpha > 0) {
      state.nukeState.flashAlpha = Math.max(0, state.nukeState.flashAlpha - dt * 0.48);
    }
    if (state.nukeState.shake > 0) {
      state.nukeState.shake = Math.max(0, state.nukeState.shake - dt * 0.42);
    }
    if (state.nukeState.active) {
      state.nukeState.timer = Math.max(0, state.nukeState.timer - dt);
      if (state.nukeState.timer <= 0) {
        state.nukeState.active = false;
        state.nukeState.phase = 'detonated';
        state.nukeState.flashAlpha = 1.0;
        state.nukeState.shake = 1.0;
        detonateNukeVisual();
        if (root.WeaponAudio && typeof root.WeaponAudio.nukeDetonate === 'function') {
          root.WeaponAudio.nukeDetonate();
        }
        // Vaporize all enemy warmup bots (never the caster/local player)
        if (warmupEnabled) {
          for (const bot of warmupBots) {
            if (!bot.alive) continue;
            bot.hp = 0;
            bot.alive = false;
            bot.respawnTimer = 4.5;
            if (bot.visual && VI && typeof VI.triggerAvatarDeath === 'function') {
              VI.triggerAvatarDeath(bot.visual, { avatarYaw: bot.yaw, duration: 2.0 });
            } else if (bot.visual && bot.visual.group) {
              bot.visual.group.visible = false;
            }
            warmupKills += 1;
            if (onWarmupKillCb) onWarmupKillCb({ botName: bot.name, slot: 'nuke', weaponId: 'nuke', isHeadshot: false, totalKills: warmupKills });
          }
        }
        if (typeof onNukeEventCb === 'function') {
          onNukeEventCb({
            type: 'detonate',
            ownerName: state.nukeState.ownerName,
            ownerUid: state.nukeState.ownerUid,
            ownerTeam: state.nukeState.ownerTeam,
            isLocal: state.nukeState.isLocal
          });
        }
      }
    }

    // ADS follows only the input/reload state. Viewmodel draw readiness must
    // never reverse the transition while the player is still holding aim.
    const adsTarget = Boolean(activeBuild && !katanaActive && activeBuild.altFireMode !== 'fan' && state.adsHeld && !state.reloading);
    const adsDur = activeBuild ? activeBuild.adsTimeSec : 0.18;
    state.adsProgress = advanceAdsProgress(state.adsProgress, adsTarget, dt, adsDur);

    // CS R8-style double-action trigger charge (0.20s hold to fire; release to decock)
    if (activeBuild && activeBuild.chargeTimeSec > 0) {
      const canCharge = Boolean(
        state.chargeHeld &&
        !state.reloading &&
        state.fireCooldown <= 0 &&
        (state.ammo[state.activeSlot] || 0) > 0
      );
      const prevProg = state.chargeProgress;
      const chRes = advanceTriggerCharge(state.chargeProgress, canCharge, dt, activeBuild.chargeTimeSec);
      state.chargeProgress = chRes.progress;
      if (canCharge) {
        if (state.chargeRatchetStage < 1 && state.chargeProgress >= 0.22 && prevProg < 0.22) {
          state.chargeRatchetStage = 1;
          if (root.WeaponAudio && typeof root.WeaponAudio.revolverRatchet === 'function') {
            root.WeaponAudio.revolverRatchet(1);
          }
        } else if (state.chargeRatchetStage < 2 && state.chargeProgress >= 0.62 && prevProg < 0.62) {
          state.chargeRatchetStage = 2;
          if (root.WeaponAudio && typeof root.WeaponAudio.revolverRatchet === 'function') {
            root.WeaponAudio.revolverRatchet(2);
          }
        }
        if (chRes.readyToFire) {
          state.chargeReadyToFire = true;
        }
      } else {
        state.chargeReadyToFire = false;
        if (state.chargeProgress < 0.08) state.chargeRatchetStage = 0;
      }
    } else if (state.chargeProgress > 0 || state.chargeHeld || state.chargeReadyToFire) {
      resetCharge();
    }

    // Apex Chrono Hangtime personal temporal dilation (ADS, or 0.20s Revolver trigger charge)
    const wasChronoActive = state.chronoActive;
    const revolverChronoTarget = Boolean(
      activeBuild &&
      activeBuild.hasChronoKit &&
      activeBuild.altFireMode === 'fan' &&
      state.chargeHeld &&
      state.chargeProgress > 0.03 &&
      !state.reloading
    );
    const chronoTarget = Boolean(
      activeBuild &&
      activeBuild.hasChronoKit &&
      ((adsTarget && state.adsProgress >= 0.18) || revolverChronoTarget)
    );
    const rampIn = activeBuild && activeBuild.chronoRampIn ? activeBuild.chronoRampIn : 0.14;
    const rampOut = activeBuild && activeBuild.chronoRampOut ? activeBuild.chronoRampOut : 0.14;
    state.chronoWeight = advanceChronoState(state.chronoWeight, chronoTarget, dt, rampIn, rampOut);
    const targetChronoScale = activeBuild && activeBuild.hasChronoKit ? activeBuild.chronoTimeScale : 1.0;
    state.chronoTimeScale = 1.0 + (targetChronoScale - 1.0) * state.chronoWeight;
    state.chronoActive = state.chronoWeight > 0.08;
    state.chronoTier = state.chronoActive && activeBuild ? (activeBuild.chronoTier || 1) : 0;
    state.chronoLabel = state.chronoActive && activeBuild ? (activeBuild.chronoLabel || 'CHRONO HANG') : '';
    if (!wasChronoActive && state.chronoActive && root.WeaponAudio && typeof root.WeaponAudio.chronoEnter === 'function') {
      root.WeaponAudio.chronoEnter(state.chronoTier);
    } else if (wasChronoActive && !state.chronoActive && root.WeaponAudio && typeof root.WeaponAudio.chronoExit === 'function') {
      root.WeaponAudio.chronoExit();
    }

    if (state.reloading) {
      if (activeBuild && state.reloadVariant === 'shell') {
        const curAmmo = state.ammo[state.activeSlot] || 0;
        const step = stepShellReload(
          {
            phase: state.reloadPhase,
            timer: state.reloadPhaseTimer,
            duration: state.reloadPhaseDuration,
            interruptQueued: state.reloadInterruptQueued
          },
          dt,
          activeBuild,
          curAmmo
        );
        state.reloadPhase = step.phase;
        state.reloadPhaseTimer = step.timer;
        state.reloadPhaseDuration = step.duration;
        state.ammo[state.activeSlot] = step.ammo;
        state.reloadTimer = Math.max(0, state.reloadTimer - dt);
        if (step.shellInserted && root.WeaponAudio) {
          if (activeBuild.weaponId === 'revolver' && typeof root.WeaponAudio.revolverShellInsert === 'function') {
            root.WeaponAudio.revolverShellInsert();
          } else if (typeof root.WeaponAudio.shellInsert === 'function') {
            root.WeaponAudio.shellInsert();
          }
        }
        if (step.event === 'close_start' && root.WeaponAudio) {
          if (activeBuild.weaponId === 'revolver' && typeof root.WeaponAudio.revolverCraneClose === 'function') {
            root.WeaponAudio.revolverCraneClose();
          } else if (typeof root.WeaponAudio.pumpRack === 'function') {
            root.WeaponAudio.pumpRack();
          }
        }
        if (step.done) {
          clearReloadState();
        }
      } else {
        state.reloadTimer -= dt;
        if (state.reloadTimer <= 0) {
          const wasSpeedloader = state.reloadVariant === 'speedloader';
          clearReloadState();
          if (activeBuild) state.ammo[state.activeSlot] = activeBuild.magSize;
          if (root.WeaponAudio) {
            if (wasSpeedloader && typeof root.WeaponAudio.revolverCraneClose === 'function') {
              root.WeaponAudio.revolverCraneClose();
            } else {
              root.WeaponAudio.reloadFinish();
            }
          }
        }
      }
    }

    // Sync live Revolver & Shell-Fed Shotgun/Lever mechanical state to Viewmodel
    const phaseProg = state.reloadPhaseDuration > 0
      ? Math.max(0, Math.min(1, 1 - state.reloadPhaseTimer / state.reloadPhaseDuration))
      : 0;
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setRevolverState === 'function') {
      const isRev = Boolean(activeBuild && activeBuild.weaponId === 'revolver');
      const isRevShell = isRev && state.reloading && state.reloadVariant === 'shell';
      root.ViewmodelSystem.setRevolverState({
        active: isRev,
        ammo: isRev ? (state.ammo[state.activeSlot] || 0) : 6,
        magSize: isRev ? (activeBuild.magSize || 6) : 6,
        chargeProgress: isRev ? state.chargeProgress : 0,
        charging: isRev && state.chargeHeld && state.chargeProgress > 0.01,
        reloadPhase: isRevShell ? state.reloadPhase : 'none',
        reloadPhaseProgress: isRevShell ? phaseProg : 0,
        cylinderIndex: state.cylinderIndex
      });
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setShellReloadState === 'function') {
      const isTubeShell = Boolean(activeBuild && (activeBuild.weaponId === 'shotgun' || activeBuild.weaponId === 'leverslug') && state.reloading && state.reloadVariant === 'shell');
      root.ViewmodelSystem.setShellReloadState({
        active: isTubeShell,
        weaponType: activeBuild ? activeBuild.weaponId : '',
        reloadPhase: isTubeShell ? state.reloadPhase : 'none',
        reloadPhaseProgress: isTubeShell ? phaseProg : 0,
        wasEmpty: state.reloadWasEmpty
      });
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setAmmoState === 'function') {
      const curAmmo = Number(state.ammo[state.activeSlot]) || 0;
      const curMag = activeBuild ? (Number(activeBuild.magSize) || 30) : 30;
      root.ViewmodelSystem.setAmmoState(curAmmo, curMag);
    }
    if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setTeamTint === 'function') {
      const isTdmTint = Boolean(playerState && playerState.mode === 'tdm_5v5');
      root.ViewmodelSystem.setTeamTint(isTdmTint ? 'ally' : 'neutral');
    }

    // Update pooled tracers
    if (fxPool) fxPool.update(dt);

    // Update patrolling holographic targets
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.alive) continue;
      if (t.patrolRange > 0.01) {
        const off = Math.sin(animClock * t.patrolSpeed + t.phase) * t.patrolRange;
        if (t.patrolAxis === 'z') t.group.position.z = t.baseZ + off;
        else t.group.position.x = t.baseX + off;
      }
      t.group.position.y = t.baseY + Math.sin(animClock * 2.6 + t.phase) * 0.08;
    }

    // Refresh Sandbox Range live timer on scoreboard while active
    if (targetMode === 'range' && rangeStats.active) {
      updateRangeScoreboard();
    }

    // Update Solo Warmup & Sandbox Adaptive AI Bots via BotAISystem
    if (warmupEnabled && root.BotAISystem && typeof root.BotAISystem.stepBot === 'function') {
      const BAI = root.BotAISystem;
      const localTarget = playerPos ? {
        uid: 'local',
        position: playerPos,
        velocity: (playerState && playerState.velocity) || null,
        eye: playerEye,
        hp: playerState && Number.isFinite(playerState.hp) ? playerState.hp : 100,
        alive: playerAlive,
        chronoTier: state.chronoTier || 0
      } : null;

      for (let i = 0; i < warmupBots.length; i++) {
        const bot = warmupBots[i];
        if (!bot.alive) {
          if (bot.visual && VI && typeof VI.stepAvatarDeath === 'function') {
            VI.stepAvatarDeath(bot.visual, dt);
          }
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0 && warmupSpawns.length > 0) {
            let spawn = warmupSpawns[Math.floor(Math.random() * warmupSpawns.length)];
            if (playerPos) {
              let farthest = -1;
              for (const candidate of warmupSpawns) {
                const dx = candidate.x - playerPos.x;
                const dz = candidate.z - playerPos.z;
                const score = dx * dx + dz * dz + Math.random() * 18;
                if (score > farthest) {
                  farthest = score;
                  spawn = candidate;
                }
              }
            }
            const spawnYaw = playerPos
              ? Math.atan2(-(playerPos.x - spawn.x), -(playerPos.z - spawn.z))
              : (spawn.yaw || 0);
            BAI.resetBotState(bot, spawn, spawnYaw);
            bot.hp = 100;
            bot.armor = isArmorEnabled() ? 100 : 0;
            bot.maxArmor = 100;
            bot.alive = true;
            if (bot.visual && VI && typeof VI.resetAvatarDeath === 'function') {
              VI.resetAvatarDeath(bot.visual);
            }
            bot.visual.hpFill.scale.x = 1;
            bot.visual.hpFill.position.x = 0;
            bot.visual.hpFill.material.color.setHex(bot.armor > 0 ? 0x38b6ff : 0x62f58a);
            bot.visual.group.visible = true;
          }
          continue;
        }
        BAI.stepBot(bot, dt, {
          config: movementContext && movementContext.config,
          solids: movementContext && movementContext.solids,
          solidMeshes: botSolids,
          pads: movementContext && movementContext.pads,
          boosters: movementContext && movementContext.boosters,
          teleporters: movementContext && movementContext.teleporters,
          abilitiesAllowed: !movementContext || movementContext.abilitiesAllowed !== false,
          viewerPos: playerPos,
          target: localTarget,
          callbacks: {
            spawnTracer,
            spawnBurst,
            updateChronoVisual: updateAvatarChronoVisual,
            updateGrappleVisual: updateAvatarGrappleVisual,
            onDamage: (damage, weapon, isHeadshot) => {
              if (isLocalKatanaDeflecting()) {
                tryInterceptDeflect(bot.pos, state.lastPlayerPos, state.lastPlayerDir, botSolids);
                return;
              }
              if (root.NetcodeSystem && typeof root.NetcodeSystem.applyWarmupDamage === 'function') {
                root.NetcodeSystem.applyWarmupDamage(damage, bot.name, weapon, Boolean(isHeadshot));
              }
            }
          }
        });
      }
    }

    // Only the host simulates live AI; all clients receive the bots as regular
    // replicated player avatars and use normal hitscan hitboxes.
    updateArenaBots(dt, {
      uid: playerState && playerState.uid,
      position: playerPos,
      velocity: playerState && playerState.velocity,
      eye: playerEye,
      alive: playerAlive,
      isHost: Boolean(playerState && playerState.isHost),
      phase: playerState && playerState.phase,
      players: playerState && playerState.players,
      hp: playerState && playerState.hp,
      mode: playerState && playerState.mode,
      localTeam: playerState && playerState.localTeam,
      mapId: playerState && playerState.mapId
    }, botSolids, movementContext);

    // Smoothly interpolate Remote WebRTC Player Avatars + update TDM team trim & ally through-wall silhouettes
    const isTdmNow = Boolean(playerState && playerState.mode === 'tdm_5v5');
    const localTeamNow = isTdmNow ? ((playerState && playerState.localTeam) || getLocalTeam()) : '';
    const lerpK = Math.min(1, dt * 16);
    for (const [uid, av] of remoteAvatars) {
      if (!av.alive) {
        if (av.visual && VI && typeof VI.stepAvatarDeath === 'function') {
          VI.stepAvatarDeath(av.visual, dt);
        }
        continue;
      }
      const prevX = av.pos.x, prevY = av.pos.y, prevZ = av.pos.z;
      av.pos.lerp(av.targetPos, lerpK);
      av.visual.group.position.copy(av.pos);
      let dyaw = av.targetYaw - av.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      av.yaw += dyaw * lerpK;
      av.visual.group.rotation.y = av.yaw;
      if (av.swapAnimTimer > 0) av.swapAnimTimer = Math.max(0, av.swapAnimTimer - dt);
      if (av.recoilKick > 0) av.recoilKick = Math.max(0, av.recoilKick - dt * 6.5);
      // Drive multi-joint procedural operator animation for remote players (skip if local host bot AI already animated this frame)
      const isHostSimulatedBot = Boolean(playerState && playerState.isHost && playerState.phase === 'live' && arenaBotAi.has(uid));
      if (!isHostSimulatedBot && av.visual.operatorRoot && VI && typeof VI.updateOperatorAnimation === 'function') {
        const invDt = dt > 0.0005 ? (1 / dt) : 60;
        const vx = (av.pos.x - prevX) * invDt;
        const vy = (av.pos.y - prevY) * invDt;
        const vz = (av.pos.z - prevZ) * invDt;
        const spH = Math.hypot(vx, vz);
        const fx = -Math.sin(av.yaw), fz = -Math.cos(av.yaw);
        const rx = -fz, rz = fx;
        const latVel = vx * rx + vz * rz;
        VI.updateOperatorAnimation(av.visual.operatorRoot, {
          speedH: spH,
          velY: vy,
          grounded: Math.abs(vy) < 1.2 && av.posture !== 'airborne',
          sliding: av.posture === 'sliding',
          wallrun: false,
          wallSide: 0,
          crouching: av.posture === 'crouching',
          posture: av.posture || 'standing',
          dropshot: false,
          strafeVel: latVel,
          aimPitch: av.pitch || 0,
          adsWeight: av.adsWeight || 0,
          recoilKick: av.recoilKick || 0,
          reloadProgress: 0,
          swapProgress: av.swapAnimTimer > 0 ? Math.min(1, 1 - av.swapAnimTimer / 0.36) : 0,
          meleeProgress: 0,
          weaponId: av.activeSlot || 'rifle',
          deflecting: false
        }, dt);
      }
      if (playerPos) {
        av.visual.hpBg.lookAt(playerPos.x, av.pos.y + 2.16, playerPos.z);
      }
      const isAlly = Boolean(isTdmNow && localTeamNow && av.team && av.team === localTeamNow);
      if (VI.updateAvatarTeamVisuals) {
        VI.updateAvatarTeamVisuals(av.visual, {
          team: isTdmNow ? av.team : '',
          isAlly,
          name: av.name
        });
      }
      if (av.visual.hpFill && av.visual.hpFill.material && av.visual.hpFill.material.color) {
        const hpRatio = Math.max(0, Math.min(1, (av.hp || 0) / 100));
        av.visual.hpFill.material.color.setHex(
          isAlly
            ? 0x38bdf8
            : ((av.armor || 0) > 0 ? 0xff7849 : (hpRatio > 0.5 ? 0xff4d4d : hpRatio > 0.25 ? 0xff9f43 : 0xff2e4c))
        );
      }
      av.visual.hpBg.visible = true;
      av.visual.hpFill.visible = true;
      updateAvatarChronoVisual(av.visual, av.alive ? av.chronoTier : 0, dt);
      updateAvatarGrappleVisual(av.visual, av.pos, av.alive ? av.grapplePoint : null);
    }
  }

  return {
    MISSED_TARGET_PENALTY_SEC,
    DUEL_WIN_ROUNDS,
    FFA_WIN_KILLS,
    SLOTS,
    advanceAdsProgress,
    advanceChronoState,
    advanceTriggerCharge,
    stepShellReload,
    chooseReloadVariant,
    advanceKatanaDeflect,
    AVATAR_HITBOX,
    pickBestDynamicHit,
    pointToSegmentDistanceSq,
    filterNukeTargets,
    shouldUnscopeOnFire,
    computeGauntletSummary,
    evaluateDuelRoundResult,
    evaluateFfaScoreboard,
    ensureInit,
    applyLoadout,
    switchSlot,
    quickSwitch,
    cycleSlot,
    resetAmmo,
    startReload,
    interruptReload,
    setChargeHeld,
    consumeChargedShot,
    consumeBurstShot,
    setMinigunHeld,
    setAdsHeld,
    cycleScopeZoom,
    toggleScope,
    clearScope,
    getScopeFovMultiplier,
    getScopeSensMultiplier,
    getScopeOverlayState,
    getChronoState,
    getActiveMobilityProfile,
    getActiveBuild,
    getActiveWeaponType,
    isKatanaEquipped,
    isLocalKatanaDeflecting,
    setKatanaDeflectHeld,
    tryKatanaDash,
    tryInterceptDeflect,
    activateScorestreak,
    awardScorestreakPoints,
    triggerRemoteNuke,
    clearCombatFx,
    getActiveBeamCount: () => activeBeams.length,
    getNukeFxState: () => ({
      hasBomber: Boolean(nukeFx && nukeFx.bomber && nukeFx.bomber.visible),
      hasWarhead: Boolean(nukeFx && nukeFx.warhead && nukeFx.warhead.visible),
      hasCloud: Boolean(nukeFx && nukeFx.cloud),
      phase: state.nukeState.phase
    }),
    resetMatchStreaks,
    resetLifeStreak,
    recordPvpKill,
    hasPerk,
    isArmorEnabled,
    setSandboxArmorEnabled,
    startArmorPlate,
    cancelArmorPlate,
    resetLifeEquipmentAndArmor,
    absorbLocalPlayerDamage,
    beginLethal,
    releaseLethal,
    useTactical,
    tryFire,
    spawnTracer,
    spawnBurst,
    triggerHitmarker,
    triggerDamageFlash,
    setupTargets,
    clearTargets,
    resetTargets,
    getTargetProgress,
    setOnTargetProgress: (cb) => { onTargetProgressCb = cb; },
    setOnWeaponXp: (cb) => { onWeaponXpCb = cb; },
    setOnCombatKill: (cb) => { onCombatKillCb = cb; },
    setOnNukeEvent: (cb) => { onNukeEventCb = cb; },
    setupWarmupBots,
    clearWarmupBots,
    hasActiveWarmupBots,
    getWarmupBots,
    chooseBotMovementIntent,
    setWarmupBotsVisible,
    setOnWarmupKill: (cb) => { onWarmupKillCb = cb; },
    upsertRemoteAvatar,
    updateAvatarChronoVisual,
    updateAvatarGrappleVisual,
    createPauseAvatar: () => createAvatarMesh({ name: 'RUNNER', accentColor: 0x65e7ff, isBot: false }),
    syncArenaBots,
    removeRemoteAvatar,
    clearRemoteAvatars,
    getRemoteAvatar: (uid) => remoteAvatars.get(uid) || null,
    getAllRemoteAvatars: () => Array.from(remoteAvatars.values()),
    getRemoteAvatarPose: (uid) => {
      const av = remoteAvatars.get(uid);
      if (!av) return null;
      const brain = arenaBotAi.get(uid);
      return {
        x: av.pos.x,
        y: av.pos.y,
        z: av.pos.z,
        yaw: av.yaw,
        pitch: brain ? (brain.pitch || 0) : (av.pitch || 0),
        ads: brain ? (brain.adsWeight || 0) : (av.adsWeight || 0),
        posture: brain ? (brain.posture || 'standing') : (av.posture || 'standing'),
        weaponId: av.activeSlot || 'rifle',
        camoId: av.camoId || 'factory',
        alive: av.alive !== false
      };
    },
    getLocalEquippedBuild: () => {
      const b = getActiveBuild(state.activeSlot);
      const weaponId = getActiveWeaponType(state.activeSlot);
      let camoId = 'factory';
      if (root.InventorySystem && typeof root.InventorySystem.getEquippedWeaponItem === 'function') {
        const eq = root.InventorySystem.getEquippedWeaponItem(weaponId);
        if (eq && eq.finishId) camoId = eq.finishId;
      } else if (root.WeaponSkinsSystem && typeof root.WeaponSkinsSystem.getEquippedSkin === 'function') {
        camoId = root.WeaponSkinsSystem.getEquippedSkin(weaponId) || 'factory';
      }
      return {
        weaponId,
        camoId,
        attachments: b && b.attachments ? { ...b.attachments } : null,
        adsWeight: state.adsProgress || 0
      };
    },
    devChargeScorestreak: (streakId) => {
      if (streakId && LS && LS.SCORESTREAKS && LS.SCORESTREAKS[streakId]) {
        state.scorestreakId = streakId;
      }
      const def = getScorestreakDef(state.scorestreakId);
      state.scorestreakPoints = def.cost;
      if (state.activeScorestreakWeapon) {
        state.scorestreakAmmo = Math.max(state.scorestreakAmmo, def.ammo || 4);
        state.scorestreakMaxAmmo = Math.max(state.scorestreakMaxAmmo, def.ammo || 4);
      }
      if (root.WeaponAudio && typeof root.WeaponAudio.streakReady === 'function') {
        root.WeaponAudio.streakReady();
      }
      return def;
    },
    devFullAmmo: () => {
      if (state.builds.primary) state.ammo.primary = state.builds.primary.magSize;
      if (state.builds.secondary) state.ammo.secondary = state.builds.secondary.magSize;
      if (state.activeScorestreakWeapon) state.scorestreakAmmo = state.scorestreakMaxAmmo || 4;
      state.reloading = false;
    },
    devSetReactiveStreak: (count) => {
      const n = Math.max(0, Math.min(20, Math.floor(Number(count) || 0)));
      state.currentLifeKillStreak = n;
      if (root.ViewmodelSystem && typeof root.ViewmodelSystem.setMatchKillStreak === 'function') {
        root.ViewmodelSystem.setMatchKillStreak(n);
      }
      return n;
    },
    update,
    getState: () => {
      const b = getActiveBuild(state.activeSlot);
      const isScorestreak = state.activeSlot === 'scorestreak' && Boolean(state.activeScorestreakWeapon);
      const sDef = getScorestreakDef(state.scorestreakId);
      const ammoVal = state.activeSlot === 'melee' || (b && b.weaponId === 'katana')
        ? null
        : isScorestreak
          ? state.scorestreakAmmo
          : (state.ammo[state.activeSlot] ?? null);
      const magVal = isScorestreak ? state.scorestreakMaxAmmo : (b && b.weaponId !== 'katana' ? b.magSize : null);
      return {
        activeSlot: state.activeSlot,
        weaponId: getActiveWeaponType(state.activeSlot),
        weaponName: b ? b.name : 'Melee',
        weaponShortName: b ? b.shortName : 'Knife',
        primaryBuild: state.builds.primary,
        secondaryBuild: state.builds.secondary,
        activeBuild: b,
        auto: Boolean(b && b.auto),
        isKatana: Boolean(b && b.weaponId === 'katana'),
        isScorestreak,
        loadoutName: state.loadoutName,
        ammo: ammoVal,
        magSize: magVal,
        reloading: state.reloading,
        reloadMode: b ? (b.reloadMode || 'mag') : 'mag',
        reloadPhase: state.reloadPhase,
        reloadPct: state.reloading && state.reloadDuration > 0 ? 1 - Math.max(0, state.reloadTimer / state.reloadDuration) : 1,
        charging: Boolean(b && b.chargeTimeSec > 0 && state.chargeHeld && state.chargeProgress > 0.01 && !state.reloading),
        chargeHeld: state.chargeHeld,
        chargeProgress: state.chargeProgress,
        chargeReadyToFire: state.chargeReadyToFire,
        chargeTimeSec: b ? (b.chargeTimeSec || 0) : 0,
        altFireMode: b ? (b.altFireMode || 'ads') : 'ads',
        cylinderIndex: state.cylinderIndex,
        adsHeld: state.adsHeld,
        adsProgress: state.adsProgress,
        scopeStage: state.scopeStage,
        scopeOverlay: getScopeOverlayState(),
        chronoWeight: state.chronoWeight,
        chronoTimeScale: state.chronoTimeScale,
        chronoTier: state.chronoTier,
        chronoActive: state.chronoActive,
        chronoLabel: state.chronoLabel,
        mobility: getActiveMobilityProfile(),
        hitmarkerTimer: state.hitmarkerTimer,
        hitmarkerHeadshot: state.hitmarkerHeadshot,
        hitmarkerKill: state.hitmarkerKill,
        hitmarkerArmor: state.hitmarkerArmor,
        hitmarkerArmorCracked: state.hitmarkerArmorCracked,
        damageFlashTimer: state.damageFlashTimer,
        armor: {
          enabled: isArmorEnabled(),
          sandboxEnabled: state.sandboxArmorEnabled,
          current: Math.round(state.armor),
          max: state.maxArmor,
          sparePlates: state.sparePlates,
          maxSparePlates: state.maxSparePlates,
          plating: state.plating,
          plateProgress: state.plating && state.plateDuration > 0 ? Math.max(0, Math.min(1, 1 - state.plateTimer / state.plateDuration)) : 0
        },
        equipment: {
          lethalId: state.lethalId,
          tacticalId: state.tacticalId,
          lethalCount: state.lethalCount,
          lethalMax: state.lethalMax,
          tacticalCount: state.tacticalCount,
          tacticalMax: state.tacticalMax,
          perks: state.perks.slice(),
          cookingLethal: state.cookingLethal,
          cookProgress: state.cookingLethal && state.cookMax > 0 ? Math.min(1, state.cookTimer / state.cookMax) : 0,
          hasPlantedC4: Boolean(root.EquipmentSystem && root.EquipmentSystem.hasPlantedC4('local')),
          fx: root.EquipmentSystem && typeof root.EquipmentSystem.getPlayerFxState === 'function'
            ? root.EquipmentSystem.getPlayerFxState()
            : { flashAlpha: 0, stunIntensity: 0, stunActive: false, stimActive: false, stimSpeedMult: 1, stunMoveMult: 1, stunTurnMult: 1 }
        },
        currentLifeKillStreak: state.currentLifeKillStreak,
        katana: (() => {
          const katCfg = (b && b.katanaConfig) ||
            (root.LoadoutsSystem && typeof root.LoadoutsSystem.getWeaponSpec === 'function' && root.LoadoutsSystem.getWeaponSpec('katana')?.katanaConfig) ||
            {};
          const dashMaxCd = Math.max(0.1, Number(katCfg.dashCooldown ?? katCfg.dashCooldownSec) || 2.0);
          const minPct = Math.max(0.05, Math.min(0.95, Number(katCfg.deflectMinCharge ?? katCfg.deflectMinChargePct) || 0.30));
          return {
            equipped: isKatanaEquipped(),
            dashCooldown: state.katanaDashCooldown,
            dashMaxCooldown: dashMaxCd,
            dashReady: state.katanaDashCooldown <= 0.001,
            deflectActive: state.katanaDeflectActive,
            deflectEnergy: state.katanaDeflectEnergy,
            deflectMinPct: minPct,
            deflectCanEngage: state.katanaDeflectActive || state.katanaDeflectEnergy >= minPct,
            deflectFlash: state.katanaDeflectFlash
          };
        })(),
        scorestreak: {
          id: sDef.id,
          name: sDef.name,
          shortName: sDef.shortName,
          type: sDef.type,
          cost: sDef.cost,
          points: state.scorestreakPoints,
          ready: state.scorestreakPoints >= sDef.cost,
          activeWeapon: state.activeScorestreakWeapon,
          ammo: state.scorestreakAmmo,
          maxAmmo: state.scorestreakMaxAmmo,
          minigunSpin: state.minigunSpin
        },
        nuke: { ...state.nukeState },
        warmupKills
      };
    }
  };
});
