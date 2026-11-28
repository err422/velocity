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

  // Accumulate enough PvP kills to unlock the first camo tier and verify weaponId is attached
  let unlocked = [];
  for (let i = 0; i < 40; i++) {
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
  assert.ok(unlocked.length > 0, 'Expected at least one camo tier to unlock');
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

test('index.html and netcode.js wire KillMedals and persist immutable CareerStats return values', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('src/systems/progression/killMedals.js'));
  assert.ok(indexHtml.includes('src/ui/killMedalsHud.js'));

  const netcodeSrc = fs.readFileSync(path.join(__dirname, '..', 'src/systems/combat/netcode.js'), 'utf8');
  assert.ok(netcodeSrc.includes('root.activeCareerStats = CS.saveLocal(nextStats)'));
  assert.ok(netcodeSrc.includes('root.activeCareerStats = CS.saveLocal(delta.stats)'));
  assert.ok(netcodeSrc.includes('CS.saveLocal(report.stats)'));
  assert.ok(netcodeSrc.includes('root.activeCareerStats = updatedStats'));
});
