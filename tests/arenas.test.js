const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Load ValorantArt, CodMapCatalog, and TacticalMapCatalog onto globalThis before ArenaCatalog
const ValorantArt = require('../src/maps/valorantMaterials.js');
require('../src/maps/codMaps.js');
require('../src/maps/tacticalMaps.js');
const ArenaCatalog = require('../src/maps/arenas.js');
const NetcodeSystem = require('../src/systems/combat/netcode.js');

const EXPECTED_COD_IDS = [
  'arena_nuketown',
  'arena_rust'
];

const EXPECTED_TACTICAL_IDS = [
  'arena_mirage',
  'arena_shoothouse',
  'arena_highrise',
  'arena_terminal',
  'arena_summit',
  'arena_cargo'
];

const EXPECTED_ALL_IDS = [...EXPECTED_COD_IDS, ...EXPECTED_TACTICAL_IDS];

test('ArenaCatalog exposes unified 8-map pool (Nuketown, Rust + 6 iconic 3-lane FPS maps) for both TDM 5v5 and FFA 4P', () => {
  assert.ok(ValorantArt && typeof ValorantArt.getMat === 'function', 'ValorantArt module should load cleanly');
  assert.deepEqual(ArenaCatalog.ARENA_IDS, EXPECTED_ALL_IDS);
  assert.equal(ArenaCatalog.ARENA_CATALOG.length, 8);
  assert.equal(ArenaCatalog.getCatalogForMode('tdm_5v5').length, 8);
  assert.equal(ArenaCatalog.getCatalogForMode('ffa_4p').length, 8);

  const allThemes = new Set();
  for (const meta of ArenaCatalog.ARENA_CATALOG) {
    assert.ok(ArenaCatalog.isValidArenaId(meta.id), `expected ${meta.id} to be valid`);
    assert.equal(ArenaCatalog.getArenaMeta(meta.id), meta);
    assert.ok(meta.name && meta.shortName && meta.archetype && meta.pacing && meta.description);
    assert.ok(Array.isArray(meta.features) && meta.features.length >= 3, `${meta.id} should list features`);
    assert.equal(typeof meta.build, 'function', `${meta.id} should provide a procedural builder`);
    allThemes.add(meta.theme);
  }
  assert.equal(allThemes.size, 8, 'all 8 PvP arenas should use distinct visual daylight themes');
  assert.equal(ArenaCatalog.isValidArenaId('arena_unknown'), false);
  assert.equal(ArenaCatalog.isValidArenaId('arena_surf'), false);
  assert.equal(ArenaCatalog.isValidArenaId('tac_citadel'), false);
  assert.equal(ArenaCatalog.normalizeArenaId('arena_unknown'), 'arena_nuketown');
  assert.equal(ArenaCatalog.normalizeArenaId('arena_rust'), 'arena_rust');
  assert.equal(ArenaCatalog.normalizeArenaId('arena_mirage'), 'arena_mirage');
  assert.equal(ArenaCatalog.normalizeArenaId('arena_cargo'), 'arena_cargo');
});

test('ArenaCatalog.pickVoteOptions returns 3 distinct arenas with current arena as rematch option across all 8 maps', () => {
  for (const cur of EXPECTED_ALL_IDS) {
    const opts = ArenaCatalog.pickVoteOptions(cur, () => 0.37, 'tdm_5v5');
    assert.equal(opts.length, 3);
    assert.equal(new Set(opts).size, 3, 'vote options must all be distinct');
    assert.equal(opts[2], cur, '3rd vote option should be the current arena for rematch');
    for (const id of opts) {
      assert.ok(ArenaCatalog.isValidArenaId(id));
    }
  }
});

test('NetcodeSystem.computeVoteTally resolves majority wins, overwrites, invalid votes, and tie-breaks cleanly', () => {
  const options = ['arena_nuketown', 'arena_rust', 'arena_mirage'];

  const r1 = NetcodeSystem.computeVoteTally(options, {
    u1: 'arena_rust',
    u2: 'arena_rust',
    u3: 'arena_mirage'
  });
  assert.equal(r1.winnerMapId, 'arena_rust');
  assert.equal(r1.totalVotes, 3);
  assert.equal(r1.counts.arena_rust, 2);
  assert.equal(r1.counts.arena_mirage, 1);

  const r2 = NetcodeSystem.computeVoteTally(options, {
    u1: 'arena_nuketown',
    u2: 'arena_mirage'
  });
  assert.equal(r2.winnerMapId, 'arena_nuketown');
  assert.equal(r2.totalVotes, 2);

  const r3 = NetcodeSystem.computeVoteTally(options, {
    u1: 'not_a_map',
    u2: ''
  });
  assert.equal(r3.winnerMapId, 'arena_nuketown');
  assert.equal(r3.totalVotes, 0);
});

test('firestore.rules, firebase-blueprint.json, and firebaseBackend.js allow all 8 canonical PvP arena mapIds', () => {
  const rulesText = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const blueprintText = fs.readFileSync(path.join(__dirname, '..', 'firebase-blueprint.json'), 'utf8');
  const backendText = fs.readFileSync(path.join(__dirname, '..', 'src', 'systems', 'progression', 'firebaseBackend.js'), 'utf8');
  for (const id of EXPECTED_ALL_IDS) {
    assert.ok(rulesText.includes(`'${id}'`), `firestore.rules must allow ${id}`);
    assert.ok(blueprintText.includes(`"${id}"`), `firebase-blueprint.json must allow ${id}`);
    assert.ok(backendText.includes(`'${id}'`), `firebaseBackend.js must allow ${id}`);
  }
});

test('all 8 remastered FPS map builders execute cleanly with full geometry, spawns, bot nodes, radar footprints, and zero void traps', () => {
  const prevCreate = globalThis.createWorldBuilder;
  try {
    for (const meta of ArenaCatalog.ARENA_CATALOG) {
      let buildings = 0;
      let staircases = 0;
      let boxes = 0;
      let launchPads = 0;
      const noopMesh = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
      globalThis.createWorldBuilder = () => ({
        group: { add: () => {} },
        isPreview: true,
        mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
        getArchMat: () => ({}),
        getColorMat: () => ({}),
        addBox: () => { boxes++; return noopMesh(); },
        addRotBox: () => { boxes++; return noopMesh(); },
        addRamp: () => { boxes++; return noopMesh(); },
        addDeck: () => { boxes++; return noopMesh(); },
        addThinDeck: () => { boxes++; return noopMesh(); },
        addBuilding: () => { buildings++; boxes += 4; },
        addStaircase: () => { staircases++; boxes += 2; },
        addVehicle: () => { boxes++; },
        addCrateCluster: () => { boxes++; },
        addJerseyBarrier: () => { boxes++; },
        addArchway: () => { boxes++; },
        addTree: () => {},
        addStreetLamp: () => {},
        addSkyscraperBackdrop: () => {},
        addHelipad: () => {},
        addContainer: () => { boxes++; },
        addWallrunPanel: () => { boxes++; },
        addLaunchPad: () => { launchPads++; },
        addBoostRing: () => {},
        addStageTeleporter: () => {},
        addSurfCurve: () => {},
        addNeonFrame: () => {},
        addPylon: () => {},
        addRing: noopMesh,
        addCanyonMesa: () => {},
        addBackdropPeak: () => {}
      });

      const built = meta.build({ collide: false, isPreview: true });
      assert.equal(built.id, meta.id);
      assert.equal(built.isArena, true, `${meta.id} must set isArena: true`);
      assert.equal(built.course, null, `${meta.id} must set course: null`);
      assert.equal(built.voidHazard, false, `${meta.id} must not use void hazard gimmicks`);
      assert.equal(launchPads, 0, `${meta.id} must not contain gimmicky launch pads`);
      assert.ok(Number.isFinite(built.yaw), `${meta.id} must expose finite numeric yaw`);
      assert.ok(built.spawn && Number.isFinite(built.spawn.x) && Number.isFinite(built.spawn.y) && Number.isFinite(built.spawn.z), `${meta.id} must expose finite spawn`);
      assert.ok(boxes >= 30, `${meta.id} should build rich architectural geometry (got ${boxes})`);
      assert.ok(staircases >= 2, `${meta.id} should contain smooth walkable staircases (got ${staircases})`);
      assert.ok(Array.isArray(built.arenaSpawns) && built.arenaSpawns.length >= 12, `${meta.id} should expose >= 12 FFA arena spawns`);
      assert.ok(Array.isArray(built.spawns) && built.spawns.length >= 12, `${meta.id} should expose >= 12 spawns`);
      assert.ok(built.tdmSpawns && Array.isArray(built.tdmSpawns.alpha) && built.tdmSpawns.alpha.length >= 12, `${meta.id} must expose >= 12 Alpha spawns`);
      assert.ok(built.tdmSpawns && Array.isArray(built.tdmSpawns.bravo) && built.tdmSpawns.bravo.length >= 12, `${meta.id} must expose >= 12 Bravo spawns`);
      assert.ok(Array.isArray(built.botNodes) && built.botNodes.length >= 10, `${meta.id} must expose >= 10 connected botNodes`);
      assert.ok(Array.isArray(built.radarZones) && built.radarZones.length >= 5, `${meta.id} must expose >= 5 radarZones for UAV minimap`);
      assert.ok(built.minimapBounds && built.minimapBounds.maxX > built.minimapBounds.minX, `${meta.id} must expose valid minimapBounds`);

      // Verify spacious VELOCITY rotation scale (>= 90m between opposing team spawns)
      const a0 = built.tdmSpawns.alpha[0];
      const b0 = built.tdmSpawns.bravo[0];
      const spawnDist = Math.hypot(a0.x - b0.x, a0.z - b0.z);
      assert.ok(spawnDist >= 90, `${meta.id} opposing team spawns should be >= 90m apart (got ${spawnDist.toFixed(1)}m)`);
    }
  } finally {
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});
