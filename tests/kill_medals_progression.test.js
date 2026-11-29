const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const KillMedals = require('../src/systems/progression/killMedals.js');
const CareerStats = require('../src/systems/progression/careerStats.js');
const Loadouts = require('../src/weapons/firearms/specs.js');

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
}

test('KillMedalsSystem awards authentic CoD badges, bonus XP, camo signals, and renders ribbon-wreath SVGs', () => {
  // Classic CoD Point Blank + Avenger combo
  const pbAvenger = KillMedals.evaluateKillMedals({
    distance: 6.2,
    isAvenger: true,
    isHeadshot: true,
    isFirstBlood: true
  });
  assert.ok(pbAvenger.medalIds.includes('point_blank'));
  assert.ok(pbAvenger.medalIds.includes('avenger'));
  assert.ok(pbAvenger.medalIds.includes('headshot'));
  assert.ok(pbAvenger.medalIds.includes('first_blood'));
  assert.equal(pbAvenger.camoSignals.headshots, true);
  assert.equal(pbAvenger.camoSignals.rangeKills, true);
  assert.ok(pbAvenger.totalBonusXp >= 250);

  // Movement + Longshot + Streak + Multi-kill
  const movementStreak = KillMedals.evaluateKillMedals({
    distance: 44.5,
    oneShot: true,
    isSliding: true,
    multiKillCount: 2,
    streakCount: 5,
    isBuzzkill: true,
    isRevenge: true
  });
  assert.ok(movementStreak.medalIds.includes('longshot'));
  assert.ok(movementStreak.medalIds.includes('one_shot'));
  assert.ok(movementStreak.medalIds.includes('low_blow'));
  assert.ok(movementStreak.medalIds.includes('double_kill'));
  assert.ok(movementStreak.medalIds.includes('bloodthirsty'));
  assert.ok(movementStreak.medalIds.includes('buzzkill'));
  assert.ok(movementStreak.medalIds.includes('revenge'));
  assert.equal(movementStreak.camoSignals.airKills, true);
  assert.equal(movementStreak.camoSignals.rangeKills, true);
  assert.equal(movementStreak.camoSignals.streaks, true);
  assert.equal(movementStreak.camoSignals.signature, true);

  // SVG ribbon + laurel wreath rendering for every catalog medal
  assert.ok(KillMedals.MEDAL_CATALOG.length >= 20);
  for (const m of KillMedals.MEDAL_CATALOG) {
    const svg = KillMedals.buildMedalSvg(m.id, 64);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `SVG invalid for ${m.id}`);
  }
});

test('KillMedalsSystem ledger persists earned badges and sorts top badges cleanly', () => {
  const storage = createMockStorage();
  let ledger = KillMedals.loadLocal(storage);
  assert.equal(ledger.totalEarned, 0);

  ledger = KillMedals.recordMedals(ledger, ['point_blank', 'avenger', 'point_blank', 'headshot']);
  ledger = KillMedals.saveLocal(ledger, storage);
  assert.equal(ledger.totalEarned, 4);

  const reloaded = KillMedals.loadLocal(storage);
  assert.equal(reloaded.totalEarned, 4);
  const top = KillMedals.getTopMedals(reloaded, 5);
  assert.equal(top[0].def.id, 'point_blank');
  assert.equal(top[0].count, 2);
});

test('Camo challenges return changed:true, route CoD medals into progress, and unlock camos with weaponId', () => {
  let state = Loadouts.createDefaultLoadoutState();

  const ev = {
    weaponId: 'rifle',
    isHeadshot: true,
    isAirOrSurf: true,
    distance: 7.5,
    streakCount: 3,
    isPvp: true,
    ...KillMedals.evaluateKillMedals({
      distance: 7.5,
      isHeadshot: true,
      isAirOrSurf: true,
      streakCount: 3,
      multiKillCount: 2
    })
  };

  const r1 = Loadouts.recordCombatKillForCamos(state, ev);
  assert.equal(r1.changed, true, 'recordCombatKillForCamos MUST return changed: true for valid kills');
  state = r1.state;

  const prog = state.camoProgress.rifle;
  assert.equal(prog.kills, 1);
  assert.equal(prog.headshots, 1);
  assert.equal(prog.airKills, 1);
  assert.equal(prog.rangeKills, 1);
  assert.equal(prog.streaks, 1);
  assert.equal(prog.signature, 1);

  // 20 kills should NOT unlock Tactical Carbon anymore (camo grind is harder: 150 kills / 60 HS / 45 air / 50 range / 20 streaks / 40 sig)
  assert.ok(Loadouts.CAMO_CHALLENGES[0].target >= 100);
  let unlockedEarly = [];
  for (let i = 0; i < 19; i++) {
    const r = Loadouts.recordCombatKillForCamos(state, {
      weaponId: 'rifle',
      isPvp: true,
      isHeadshot: true,
      medalIds: ['headshot', 'point_blank', 'death_from_above']
    });
    assert.equal(r.changed, true);
    state = r.state;
    if (r.newlyUnlocked.length > 0) unlockedEarly.push(...r.newlyUnlocked);
  }
  assert.equal(unlockedEarly.length, 0, '20 kills should not yet unlock base camos under harder CoD targets');

  // Accumulate 40 more high-skill PvP kills (60 total) to unlock headshots/range/air/streaks and verify weaponId
  let unlocked = [];
  for (let i = 0; i < 45; i++) {
    const r = Loadouts.recordCombatKillForCamos(state, {
      weaponId: 'rifle',
      isPvp: true,
      isHeadshot: true,
      medalIds: ['headshot', 'point_blank', 'death_from_above', 'bloodthirsty']
    });
    assert.equal(r.changed, true);
    state = r.state;
    if (r.newlyUnlocked.length > 0) unlocked.push(...r.newlyUnlocked);
  }
  assert.ok(unlocked.length > 0, 'Expected earned camo tiers to unlock after reaching harder target');
  assert.equal(unlocked[0].weaponId, 'rifle', 'Unlocked camo entry must include weaponId for unlock banner');
});

test('CareerStatsSystem accumulates K/D, Win Rate, XP, Level, and medal bonus XP across 5 matches and persists to localStorage', () => {
  const storage = createMockStorage();
  let stats = CareerStats.loadLocal(storage);
  assert.equal(stats.kills, 0);
  assert.equal(stats.matchesPlayed, 0);

  for (let m = 0; m < 5; m++) {
    const won = m % 2 === 0; // 3 wins, 2 losses -> 60% WR
    for (let k = 0; k < 10; k++) {
      const medalRes = KillMedals.evaluateKillMedals({
        distance: k % 2 === 0 ? 6 : 42,
        isHeadshot: k < 4,
        streakCount: k + 1
      });
      const delta = CareerStats.recordLiveKillDelta(stats, {
        mode: 'tdm_5v5',
        headshot: k < 4,
        streak: k + 1,
        bonusXp: medalRes.totalBonusXp
      });
      stats = CareerStats.saveLocal(delta.stats, storage);
    }
    for (let d = 0; d < 5; d++) {
      stats = CareerStats.saveLocal(CareerStats.recordLiveDeathDelta(stats), storage);
    }
    const report = CareerStats.recordMatchResult(stats, {
      mode: 'tdm_5v5',
      kills: 10,
      deaths: 5,
      headshots: 4,
      bestStreak: 10,
      won,
      alreadyCreditedLive: true
    });
    stats = CareerStats.saveLocal(report.stats, storage);
  }

  const reloaded = CareerStats.loadLocal(storage);
  const summary = CareerStats.computeDerivedSummary(reloaded);
  assert.equal(reloaded.matchesPlayed, 5);
  assert.equal(reloaded.wins, 3);
  assert.equal(reloaded.losses, 2);
  assert.equal(reloaded.kills, 50);
  assert.equal(reloaded.deaths, 25);
  assert.equal(reloaded.headshots, 20);
  assert.equal(reloaded.bestStreak, 10);
  assert.equal(summary.kd, 2);
  assert.equal(summary.winRatePct, 60);
  assert.ok(reloaded.xp > 10000);
  assert.ok(reloaded.level > 5);
});

test('index.html, tdmHud.js, and netcode.js wire KillMedals, activeLoadouts field swap, and CareerStats persistence', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('src/systems/progression/killMedals.js'));
  assert.ok(indexHtml.includes('src/ui/killMedalsHud.js'));
  assert.ok(indexHtml.includes('id="sbPostMatchSummary"'));

  const tdmHudSrc = fs.readFileSync(path.join(__dirname, '..', 'src/ui/tdmHud.js'), 'utf8');
  assert.ok(tdmHudSrc.includes('root.activeLoadouts'), 'Tactical Field Swap must read root.activeLoadouts');
  assert.ok(!tdmHudSrc.includes('inv.loadouts'), 'Tactical Field Swap must not read non-existent inv.loadouts');

  const netcodeSrc = fs.readFileSync(path.join(__dirname, '..', 'src/systems/combat/netcode.js'), 'utf8');
  assert.ok(netcodeSrc.includes('root.activeCareerStats = CS.saveLocal(nextStats)'));
  assert.ok(netcodeSrc.includes('root.activeCareerStats = CS.saveLocal(delta.stats)'));
  assert.ok(netcodeSrc.includes('CS.saveLocal(report.stats)'));
  assert.ok(netcodeSrc.includes('root.activeCareerStats = updatedStats'));
  assert.ok(netcodeSrc.includes('requestImmediateRespawn'), 'netcode.js must export requestImmediateRespawn for Killcam skip');
  assert.ok(indexHtml.includes('src/systems/replays/killcam.js'), 'index.html must load killcam.js');

  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'styles/main.css'), 'utf8');
  assert.ok(cssSrc.includes('#arenaScoreboard.has-vote'), 'main.css must contain compact 5v5 post-match scoreboard rules');
  assert.ok(cssSrc.includes('.killcam-hud'), 'main.css must contain Killcam broadcast HUD styles');
});

test('KillcamSystem records rolling snapshots/tracers, transitions death_drop -> replay -> impact, and enforces skip threshold', () => {
  const Killcam = require('../src/systems/replays/killcam.js');
  Killcam.clearBuffer();

  // Record 3.2s of combat snapshots at 30 Hz
  for (let i = 0; i <= 96; i++) {
    const t = i / 30;
    Killcam.recordSnapshot(
      t,
      { uid: 'local_1', x: t * 2, y: 0, z: 10, yaw: 0.4, pitch: 0.05, eye: 1.62, alive: true },
      [{ uid: 'enemy_1', x: 12 - t, y: 1.0, z: 2, yaw: 2.8, alive: true }]
    );
  }
  Killcam.recordShotTracer(3.0, 9.0, 2.4, 2.0, 6.0, 1.3, 10.0, 0xff4d5e);

  const dbg0 = Killcam.getDebugState();
  assert.ok(dbg0.bufferedFrames >= 90, 'Expected ~30Hz frames in ring buffer');
  assert.equal(dbg0.bufferedTracers, 1);

  // Start Killcam on lethal hit at t = 3.2s
  const started = Killcam.startKillcam({
    nowSec: 3.2,
    attackerUid: 'enemy_1',
    attackerName: 'SniperWolf04',
    attackerTeam: 'bravo',
    attackerLevel: 24,
    attackerPrestige: 1,
    victimUid: 'local_1',
    weaponId: 'rifle',
    headshot: true,
    distance: 14.2,
    killerPos: { x: 8.8, y: 1.0, z: 2.0, yaw: 2.8 },
    victimPos: { x: 6.4, y: 0, z: 10.0, yaw: 0.4 }
  });
  assert.equal(started, true);
  assert.equal(Killcam.isActive(), true);
  assert.equal(Killcam.getDebugState().phase, 'death_drop');

  // Cannot skip immediately during the first 0.65s death beat
  assert.equal(Killcam.canSkip(), false);
  assert.equal(Killcam.skip(), false);

  // Step through death_drop (0.55s) into killer POV replay
  for (let s = 0; s < 12; s++) {
    Killcam.update(0.05, null, null, 85);
  }
  assert.equal(Killcam.getDebugState().phase, 'replay');

  // After >= 0.65s, skipping must be allowed
  Killcam.update(0.1, null, null, 85);
  assert.equal(Killcam.canSkip(), true);

  // Step forward until slow-mo impact triggers
  for (let s = 0; s < 90; s++) {
    Killcam.update(0.05, null, null, 85);
  }
  assert.equal(Killcam.getDebugState().impactTriggered, true, 'Killcam should reach lethal impact');

  // Calling skip() stops Killcam and triggers NetcodeSystem.requestImmediateRespawn
  let skipRespawnRequested = false;
  const prevNetcode = globalThis.NetcodeSystem;
  globalThis.NetcodeSystem = { requestImmediateRespawn: () => { skipRespawnRequested = true; return true; } };
  try {
    const skipped = Killcam.skip();
    assert.equal(skipped, true);
    assert.equal(Killcam.isActive(), false);
    assert.equal(skipRespawnRequested, true);
  } finally {
    globalThis.NetcodeSystem = prevNetcode;
    Killcam.clearBuffer();
  }
});

test('KillMedals & CareerStats serialize earned kill badges to Firestore userStats payload and merge max counts across devices', () => {
  let localLedger = KillMedals.createDefaultLedger();
  localLedger = KillMedals.recordMedals(localLedger, ['point_blank', 'point_blank', 'avenger', 'bloodthirsty']);
  const localMedalsMap = KillMedals.toCloudMedalsMap(localLedger);
  assert.deepEqual(localMedalsMap, { point_blank: 2, avenger: 1, bloodthirsty: 1 });

  const cloudMedalsMap = { point_blank: 1, avenger: 4, headshot: 9 };
  const mergedLedger = KillMedals.mergeLedgers(localLedger, cloudMedalsMap);
  assert.equal(mergedLedger.counts.point_blank, 2);
  assert.equal(mergedLedger.counts.avenger, 4);
  assert.equal(mergedLedger.counts.bloodthirsty, 1);
  assert.equal(mergedLedger.counts.headshot, 9);
  assert.equal(mergedLedger.totalEarned, 16);

  // CareerStats cloud payload & merge preserves and merges medals cleanly
  const localStats = CareerStats.sanitizeStats({
    xp: 2500,
    kills: 20,
    deaths: 8,
    medals: localMedalsMap
  });
  const cloudStats = CareerStats.sanitizeStats({
    xp: 2200,
    kills: 18,
    deaths: 9,
    medals: cloudMedalsMap
  });
  const mergedStats = CareerStats.mergeStats(localStats, cloudStats);
  assert.deepEqual(mergedStats.medals, {
    point_blank: 2,
    avenger: 4,
    bloodthirsty: 1,
    headshot: 9
  });

  const payload = CareerStats.toCloudStatsPayload(mergedStats, 'uid_medals_1');
  assert.equal(payload.uid, 'uid_medals_1');
  assert.deepEqual(payload.medals, {
    point_blank: 2,
    avenger: 4,
    bloodthirsty: 1,
    headshot: 9
  });
  for (const [k, v] of Object.entries(payload.medals)) {
    assert.ok(KillMedals.MEDAL_IDS.includes(k), `Unexpected medal key ${k}`);
    assert.equal(Number.isInteger(v), true, `Medal count for ${k} must be integer`);
    assert.ok(v >= 0 && v <= 999999);
  }
});

test('LoadoutsSystem localDirty flag protects unsynced loadout edits on reload and enforces integer weapon XP for Firestore rules', () => {
  const store = createMockStorage();
  let local = Loadouts.createDefaultLoadoutState();
  local = Loadouts.setLoadoutWeapon(local, 0, 'primary', 'mp7');
  local = Loadouts.setLoadoutScorestreak(local, 0, 'nuke');
  local.loadouts[0].name = 'Ranked MP7';
  // Simulate float weapon XP input — must sanitize to strict integer for Firestore `is int` rule
  const xpRes = Loadouts.awardWeaponXp(local, 'mp7', 42.75);
  local = Loadouts.saveLocal(xpRes.state, store, { markDirty: true });
  assert.equal(Loadouts.isLocalDirty(store), true);
  assert.equal(Number.isInteger(local.weaponXp.mp7), true);
  assert.equal(local.weaponXp.mp7, 42);

  // Cloud has equal total XP on a different weapon (so localTotalXp === cloudTotalXp),
  // but localDirty is true -> local loadout edits must NOT be clobbered!
  const cloud = Loadouts.createDefaultLoadoutState();
  cloud.weaponXp.rifle = 42;
  const merged = Loadouts.mergeLoadoutStates(local, cloud, { localDirty: Loadouts.isLocalDirty(store) });
  assert.equal(merged.loadouts[0].primary.weaponId, 'mp7', 'Local weapon swap must survive cloud merge when localDirty=true');
  assert.equal(merged.loadouts[0].scorestreakId, 'nuke', 'Local scorestreak edit must survive cloud merge when localDirty=true');
  assert.equal(merged.loadouts[0].name, 'Ranked MP7');
  assert.equal(merged.weaponXp.mp7, 42, 'Local weapon XP must be preserved');
  assert.equal(merged.weaponXp.rifle, 42, 'Cloud weapon XP must also be preserved via Math.max');

  // Verify Firestore payload strictly satisfies every schema constraint
  const payload = Loadouts.toCloudLoadoutsPayload(merged, 'uid_loadout_1');
  assert.equal(payload.uid, 'uid_loadout_1');
  assert.equal(Number.isInteger(payload.activeIndex), true);
  assert.equal(payload.loadouts.length, 5);
  for (const wid of Loadouts.WEAPON_IDS) {
    assert.equal(Number.isInteger(payload.weaponXp[wid]), true, `weaponXp.${wid} must be strict int`);
  }

  Loadouts.setLocalDirty(false, store);
  assert.equal(Loadouts.isLocalDirty(store), false);
});

test('firestore.rules and firebase-blueprint.json support all 25 kill badges on userStats and all 19 weapons on userLoadouts', () => {
  const rulesText = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase-blueprint.json'), 'utf8'));

  assert.ok(blueprint.entities.UserStats.properties.medals, 'firebase-blueprint.json UserStats must define medals');
  assert.ok(rulesText.includes('function isValidMedalsMap(m)'), 'firestore.rules must validate medals map');
  assert.ok(rulesText.includes("'medals'"), 'firestore.rules must allow medals in userStats');
  for (const id of KillMedals.MEDAL_IDS) {
    assert.ok(rulesText.includes(`'${id}'`), `firestore.rules must allow medal ID ${id}`);
  }
  for (const wid of Loadouts.WEAPON_IDS) {
    assert.ok(rulesText.includes(`'${wid}'`), `firestore.rules must allow weapon ID ${wid}`);
  }
});


