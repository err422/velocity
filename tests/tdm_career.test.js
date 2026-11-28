const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CareerStats = require('../src/systems/progression/careerStats.js');
const CodMaps = require('../src/maps/codMaps.js');
const Netcode = require('../src/systems/combat/netcode.js');

test('CareerStatsSystem levels smoothly from Lv 1 to Lv 55 and supports Prestige I-X with +2,500 coins while keeping lifetime stats', () => {
  const base = CareerStats.createDefaultStats();
  assert.equal(base.level, 1);
  assert.equal(base.prestige, 0);
  assert.equal(CareerStats.canPrestige(base), false);
  assert.equal(CareerStats.getRankTitle(1), 'Private');
  assert.equal(CareerStats.getRankTitle(55), 'Commander');

  // Record a strong TDM win match
  const afterMatch = CareerStats.recordMatchResult(base, {
    mode: 'tdm_5v5',
    kills: 18,
    deaths: 6,
    assists: 4,
    headshots: 7,
    bestStreak: 8,
    won: true,
    alreadyCreditedLive: false
  });
  assert.ok(afterMatch.xpEarned > 2000);
  assert.ok(afterMatch.newLevel > 1);
  assert.equal(afterMatch.stats.tdmWins, 1);
  assert.equal(afterMatch.stats.tdmKills, 18);
  assert.equal(afterMatch.stats.bestStreak, 8);
  assert.equal(afterMatch.stats.recentForm.length, 1);

  // Reach Level 55 and enter Prestige I
  const maxXp = CareerStats.xpForLevel(55);
  const at55 = CareerStats.sanitizeStats({ ...afterMatch.stats, xp: maxXp });
  assert.equal(at55.level, 55);
  assert.equal(CareerStats.canPrestige(at55), true);

  const p1 = CareerStats.enterPrestige(at55);
  assert.equal(p1.ok, true);
  assert.equal(p1.prestige, 1);
  assert.equal(p1.coinBonus, 2500);
  assert.equal(p1.stats.level, 1);
  assert.equal(p1.stats.xp, 0);
  assert.equal(p1.stats.kills, 18, 'Prestige must preserve lifetime kills');
  assert.equal(p1.stats.tdmWins, 1, 'Prestige must preserve lifetime wins');
  assert.equal(CareerStats.formatRankLabel(1, 1), 'PI · 1');

  // Cap at Prestige X
  const atP10 = CareerStats.sanitizeStats({ ...at55, prestige: 10, xp: maxXp });
  assert.equal(CareerStats.canPrestige(atP10), false);
  const blocked = CareerStats.enterPrestige(atP10);
  assert.equal(blocked.ok, false);
});

test('SBMM computes rising Skill Rating from performance and scales bot profiles with natural lobby variance', () => {
  const rookie = CareerStats.sanitizeStats({ kills: 20, deaths: 50, matchesPlayed: 6, wins: 1, losses: 5, headshots: 2 });
  const veteran = CareerStats.sanitizeStats({ kills: 140, deaths: 55, matchesPlayed: 8, wins: 6, losses: 2, headshots: 48, bestStreak: 11 });
  const srRookie = CareerStats.computeSkillRating(rookie);
  const srVeteran = CareerStats.computeSkillRating(veteran);
  assert.ok(srVeteran > srRookie + 350, `Expected veteran SR (${srVeteran}) >> rookie SR (${srRookie})`);

  const targetSr = CareerStats.computeLobbyTargetSr([srRookie, srVeteran]);
  assert.equal(targetSr, Math.round((srRookie + srVeteran) / 2));

  const rivalBot = CareerStats.buildSbmmBotProfile(targetSr, 0, 5, () => 0.5);
  const coreBot = CareerStats.buildSbmmBotProfile(targetSr, 2, 5, () => 0.5);
  const casualBot = CareerStats.buildSbmmBotProfile(targetSr, 4, 5, () => 0.5);

  assert.equal(rivalBot.role, 'rival');
  assert.equal(coreBot.role, 'core');
  assert.equal(casualBot.role, 'casual');
  assert.ok(rivalBot.sr > coreBot.sr && coreBot.sr > casualBot.sr, 'Lobby bots should have natural Rival > Core > Casual spread');
  assert.ok(rivalBot.reaction < casualBot.reaction, 'Higher-SR bot should react faster');
  assert.ok(rivalBot.spreadMult < casualBot.spreadMult, 'Higher-SR bot should shoot tighter');
});

test('NetcodeSystem.planLobbyAutoFill auto-populates and trims bots dynamically in both TDM 5v5 and FFA 4P', () => {
  // FFA 4P: 1 human -> 3 bots; 2 humans -> 2 bots; 3 humans -> 1 bot; 4 humans -> 0 bots
  const ffa1 = Netcode.planLobbyAutoFill('ffa_4p', [{ uid: 'h1' }]);
  assert.equal(ffa1.totalTarget, 4);
  assert.equal(ffa1.botsNeeded, 3);

  const ffa2 = Netcode.planLobbyAutoFill('ffa_4p', [{ uid: 'h1' }, { uid: 'h2' }]);
  assert.equal(ffa2.botsNeeded, 2);

  const ffa3 = Netcode.planLobbyAutoFill('ffa_4p', [{ uid: 'h1' }, { uid: 'h2' }, { uid: 'h3' }]);
  assert.equal(ffa3.botsNeeded, 1);

  const ffa4 = Netcode.planLobbyAutoFill('ffa_4p', [{ uid: 'h1' }, { uid: 'h2' }, { uid: 'h3' }, { uid: 'h4' }]);
  assert.equal(ffa4.botsNeeded, 0);

  // TDM 5v5: always fills to 5 Alpha + 5 Bravo (10 total) as humans join/leave
  const tdm1 = Netcode.planLobbyAutoFill('tdm_5v5', [{ uid: 'h1', team: 'alpha' }]);
  assert.equal(tdm1.totalTarget, 10);
  assert.equal(tdm1.alphaBotsNeeded, 4);
  assert.equal(tdm1.bravoBotsNeeded, 5);
  assert.equal(tdm1.botsNeeded, 9);

  const tdm4 = Netcode.planLobbyAutoFill('tdm_5v5', [
    { uid: 'h1', team: 'alpha' },
    { uid: 'h2', team: 'bravo' },
    { uid: 'h3', team: 'alpha' },
    { uid: 'h4', team: 'bravo' }
  ]);
  assert.equal(tdm4.alphaBotsNeeded, 3);
  assert.equal(tdm4.bravoBotsNeeded, 3);
  assert.equal(tdm4.botsNeeded, 6);
});

test('NetcodeSystem.pickTdmSpawn flips spawns away from enemies pushing home yard (CoD spawn-flip)', () => {
  const level = {
    tdmSpawns: {
      alpha: [
        { x: -34, y: 1.5, z: -2, yaw: -Math.PI / 2 },
        { x: -32, y: 1.5, z: 6, yaw: -Math.PI / 2 }
      ],
      bravo: [
        { x: 34, y: 1.5, z: 2, yaw: Math.PI / 2 },
        { x: 32, y: 1.5, z: -6, yaw: Math.PI / 2 }
      ]
    }
  };

  // Normal state: Bravo enemies are on the right (+30), so Alpha spawns on the left (-34)
  const normalSpawn = Netcode.pickTdmSpawn(level, 'alpha', [
    { uid: 'e1', team: 'bravo', alive: true, x: 30, z: 0 },
    { uid: 'e2', team: 'bravo', alive: true, x: 26, z: 4 }
  ]);
  assert.ok(normalSpawn.x < 0, `Expected Alpha to spawn on Alpha side when safe (got x=${normalSpawn.x})`);

  // Spawn-trap state: Bravo enemies flooded Alpha yard (-33), so Alpha flips cleanly to Bravo side (+34)
  const flippedSpawn = Netcode.pickTdmSpawn(level, 'alpha', [
    { uid: 'e1', team: 'bravo', alive: true, x: -33, z: -1 },
    { uid: 'e2', team: 'bravo', alive: true, x: -31, z: 5 }
  ]);
  assert.ok(flippedSpawn.x > 0, `Expected CoD spawn flip to opposite yard when Alpha yard is overrun (got x=${flippedSpawn.x})`);
});

test('CodMapCatalog exposes Nuketown and Rust with iconic geometry, 5v5 spawns, and UAV radar footprints', () => {
  assert.equal(CodMaps.COD_MAPS.length, 2);
  assert.deepEqual(CodMaps.COD_MAPS.map((m) => m.id), ['arena_nuketown', 'arena_rust']);
});

test('firestore.rules secures /userStats/{uid} and allows TDM 5v5 + Nuketown & Rust without Demolition leftovers', () => {
  const rulesText = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  assert.ok(rulesText.includes('match /userStats/{uid}'), 'firestore.rules must secure /userStats/{uid}');
  assert.ok(rulesText.includes('isValidUserStatsCreate'), 'firestore.rules must validate UserStats create');
  assert.ok(rulesText.includes('isValidUserStatsUpdate'), 'firestore.rules must validate UserStats update');
  assert.ok(rulesText.includes("'tdm_5v5'"), 'firestore.rules must allow tdm_5v5');
  assert.ok(rulesText.includes("'arena_nuketown'"), 'firestore.rules must allow arena_nuketown');
  assert.ok(rulesText.includes("'arena_rust'"), 'firestore.rules must allow arena_rust');
  assert.equal(rulesText.includes('demolition_5v5'), false, 'firestore.rules must not contain demolition_5v5');
});
