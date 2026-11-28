const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Load CodMapCatalog onto globalThis before ArenaCatalog so Nuketown & Rust register in Node
require('../src/maps/codMaps.js');
const ArenaCatalog = require('../src/maps/arenas.js');
const NetcodeSystem = require('../src/systems/combat/netcode.js');

const EXPECTED_COD_IDS = [
  'arena_nuketown',
  'arena_rust'
];

const EXPECTED_CLASSIC_IDS = [
  'arena_surf',
  'arena_aim',
  'arena_spire',
  'arena_cargo',
  'arena_skyline',
  'arena_canyon'
];

const EXPECTED_ALL_IDS = [...EXPECTED_COD_IDS, ...EXPECTED_CLASSIC_IDS];

test('ArenaCatalog exposes unified 8-map pool (Nuketown, Rust + 6 kinetic arenas) for both TDM 5v5 and FFA 4P', () => {
  assert.deepEqual(ArenaCatalog.ARENA_IDS, EXPECTED_ALL_IDS);
  assert.equal(ArenaCatalog.ARENA_CATALOG.length, 8);
  assert.equal(ArenaCatalog.getCatalogForMode('tdm_5v5').length, 8);
  assert.equal(ArenaCatalog.getCatalogForMode('ffa_4p').length, 8);

  const classicThemes = new Set();
  for (const meta of ArenaCatalog.ARENA_CATALOG) {
    assert.ok(ArenaCatalog.isValidArenaId(meta.id), `expected ${meta.id} to be valid`);
    assert.equal(ArenaCatalog.getArenaMeta(meta.id), meta);
    assert.ok(meta.name && meta.shortName && meta.archetype && meta.pacing && meta.description);
    assert.ok(Array.isArray(meta.features) && meta.features.length >= 3, `${meta.id} should list features`);
    assert.equal(typeof meta.build, 'function', `${meta.id} should provide a procedural builder`);
    if (EXPECTED_CLASSIC_IDS.includes(meta.id)) classicThemes.add(meta.theme);
  }
  assert.equal(classicThemes.size, 6, 'all 6 classic PvP arenas should use distinct visual themes');
  assert.equal(ArenaCatalog.isValidArenaId('arena_unknown'), false);
  assert.equal(ArenaCatalog.isValidArenaId('tac_citadel'), false);
  assert.equal(ArenaCatalog.normalizeArenaId('arena_unknown'), 'arena_nuketown');
  assert.equal(ArenaCatalog.normalizeArenaId('arena_rust'), 'arena_rust');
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
  const options = ['arena_nuketown', 'arena_rust', 'arena_surf'];

  const r1 = NetcodeSystem.computeVoteTally(options, {
    u1: 'arena_rust',
    u2: 'arena_rust',
    u3: 'arena_surf'
  });
  assert.equal(r1.winnerMapId, 'arena_rust');
  assert.equal(r1.totalVotes, 3);
  assert.equal(r1.counts.arena_rust, 2);
  assert.equal(r1.counts.arena_surf, 1);

  const r2 = NetcodeSystem.computeVoteTally(options, {
    u1: 'arena_nuketown',
    u2: 'arena_surf'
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

test('firestore.rules and firebaseBackend.js allow all 8 canonical PvP arena mapIds', () => {
  const rulesText = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  const backendText = fs.readFileSync(path.join(__dirname, '..', 'src', 'systems', 'progression', 'firebaseBackend.js'), 'utf8');
  for (const id of EXPECTED_ALL_IDS) {
    assert.ok(rulesText.includes(`'${id}'`), `firestore.rules must allow ${id}`);
    assert.ok(backendText.includes(`'${id}'`), `firebaseBackend.js must allow ${id}`);
  }
});

test('all 8 arena builders (Nuketown, Rust + 6 classic arenas) execute cleanly with buildings, staircases, and spawns', () => {
  const prevCreate = globalThis.createWorldBuilder;
  try {
    for (const meta of ArenaCatalog.ARENA_CATALOG) {
      let buildings = 0;
      let staircases = 0;
      let boxes = 0;
      let surfCurveErrors = [];
      const noopMesh = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
      globalThis.createWorldBuilder = () => ({
        mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
        getArchMat: () => ({}),
        getColorMat: () => ({}),
        addBox: () => { boxes++; return noopMesh(); },
        addRotBox: () => { boxes++; return noopMesh(); },
        addDeck: () => { boxes++; return noopMesh(); },
        addThinDeck: () => { boxes++; return noopMesh(); },
        addBuilding: () => { buildings++; },
        addStaircase: () => { staircases++; },
        addVehicle: () => {},
        addCrateCluster: () => {},
        addJerseyBarrier: () => {},
        addArchway: () => {},
        addTree: () => {},
        addStreetLamp: () => {},
        addSkyscraperBackdrop: () => {},
        addHelipad: () => {},
        addContainer: () => {},
        addWallrunPanel: () => {},
        addLaunchPad: () => {},
        addBoostRing: () => {},
        addStageTeleporter: () => {},
        addSurfCurve: (cOpts) => {
          if (!cOpts || !Number.isFinite(cOpts.yawStart) || !Number.isFinite(cOpts.radius) || !Number.isFinite(cOpts.pitchDrop)) {
            surfCurveErrors.push(cOpts);
          }
        },
        addNeonFrame: () => {},
        addPylon: () => {},
        addRing: noopMesh,
        addCanyonMesa: () => {},
        addBackdropPeak: () => {}
      });

      const built = meta.build({ collide: false, isPreview: true });
      const isCod = EXPECTED_COD_IDS.includes(meta.id);
      assert.equal(built.id, meta.id);
      assert.equal(built.isArena, true, `${meta.id} must set isArena: true`);
      assert.equal(built.course, null, `${meta.id} must set course: null`);
      assert.ok(Number.isFinite(built.yaw), `${meta.id} must expose finite numeric yaw`);
      assert.ok(built.spawn && Number.isFinite(built.spawn.x) && Number.isFinite(built.spawn.y) && Number.isFinite(built.spawn.z), `${meta.id} must expose finite spawn`);
      if (meta.id === 'arena_surf') {
        assert.ok(built.killY <= -35, `arena_surf killY should be <= -35 for deep recovery (got ${built.killY})`);
      }
      assert.equal(surfCurveErrors.length, 0, `${meta.id} addSurfCurve calls must pass yawStart, radius, and pitchDrop`);
      assert.ok(boxes >= 10, `${meta.id} should build substantial geometry`);
      assert.ok(Array.isArray(built.arenaSpawns) && built.arenaSpawns.length >= 8, `${meta.id} should expose >= 8 arena spawns`);
      assert.ok(Array.isArray(built.spawns) && built.spawns.length >= 8, `${meta.id} should expose >= 8 spawns`);

      if (isCod) {
        assert.ok(built.tdmSpawns && Array.isArray(built.tdmSpawns.alpha) && built.tdmSpawns.alpha.length >= 5, `${meta.id} must expose >= 5 Alpha spawns`);
        assert.ok(built.tdmSpawns && Array.isArray(built.tdmSpawns.bravo) && built.tdmSpawns.bravo.length >= 5, `${meta.id} must expose >= 5 Bravo spawns`);
        assert.ok(Array.isArray(built.radarZones) && built.radarZones.length >= 4, `${meta.id} must expose radarZones for UAV minimap`);
        assert.ok(staircases >= 2, `${meta.id} should contain walkable staircases (got ${staircases})`);
      } else {
        assert.ok(built.bound >= 130, `${meta.id} should have spacious AAA bound >= 130 (got ${built.bound})`);
        assert.ok(buildings >= 2, `${meta.id} should contain enterable multi-room buildings (got ${buildings})`);
        assert.ok(staircases >= 2, `${meta.id} should contain walkable staircases (got ${staircases})`);
        const s0 = built.arenaSpawns[0];
        const s1 = built.arenaSpawns[1];
        const spawnDist = Math.hypot(s0.x - s1.x, s0.z - s1.z);
        assert.ok(spawnDist >= 100, `${meta.id} opposing team spawns should be >= 100m apart (got ${spawnDist.toFixed(1)}m)`);
      }
    }
  } finally {
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});
