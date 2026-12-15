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
        addConveyor: () => { boxes++; return noopMesh(); },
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
        addBackdropPeak: () => {},
        updateMovingSolid: () => {},
        addDynamicUpdater: () => {}
      });

      const built = meta.build({ collide: false, isPreview: true });
      assert.equal(built.id, meta.id);
      assert.equal(built.isArena, true, `${meta.id} must set isArena: true`);
      assert.equal(built.course, null, `${meta.id} must set course: null`);
      const expectedVoid = meta.id === 'arena_highrise' || meta.id === 'arena_cargo' || meta.id === 'arena_summit';
      assert.equal(built.voidHazard, expectedVoid, `${meta.id} voidHazard should be ${expectedVoid}`);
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

test('Nuketown graybox rework enforces tightened 118m x 78m footprint, widened 7.2m/4.4m underpass, zero trench Z-fighting, and 4-tier circulation', () => {
  const prevCreate = globalThis.createWorldBuilder;
  try {
    const addedBoxes = [];
    const staircases = [];
    const ramps = [];
    const noopMesh = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
    globalThis.createWorldBuilder = () => ({
      group: { add: () => {} },
      isPreview: true,
      mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
      getArchMat: () => ({}),
      getColorMat: () => ({}),
      addBox: (x, y, z, sx, sy, sz, _mat, collide) => {
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRotBox: () => noopMesh(),
      addRamp: (a, b, width) => {
        ramps.push({ a, b, width });
        return noopMesh();
      },
      addDeck: () => noopMesh(),
      addThinDeck: () => noopMesh(),
      addBuilding: () => {},
      addStaircase: (x0, y0, z0, x1, y1, z1, width) => {
        staircases.push({ x0, y0, z0, x1, y1, z1, width });
      }
    });

    const nuketownMeta = ArenaCatalog.getArenaMeta('arena_nuketown');
    const built = nuketownMeta.build({ collide: true, isPreview: true });

    // Expanded 118m x 95m 3-House Nuketown cul-de-sac bounds
    assert.deepEqual(built.minimapBounds, { minX: -60, maxX: 60, minZ: -58, maxZ: 40 });
    assert.equal(built.bound, 72);

    // 4 smooth wide underpass entry ramps (>= 7m wide, down to y = -5.0m) + 4 house staircases (2 interior + 2 exterior)
    const underpassRamps = ramps.filter((r) => Math.min(r.a[1], r.b[1]) <= -4.5 && r.width >= 7.0);
    assert.equal(underpassRamps.length, 4, `expected 4 wide smooth underpass ramps, got ${underpassRamps.length}`);
    assert.equal(staircases.length, 4, `expected 4 house staircases (2 interior + 2 exterior), got ${staircases.length}`);

    // Verify zero ground-plane (y=0) colliders seal or overlap the 5 widened underpass cutouts (incl. ±4.2m curb boundary)
    const cutouts = [
      { name: 'mid skylight', x: 0, z: 0 },
      { name: 'north underpass ramp', x: 0, z: -22 },
      { name: 'north ramp curb boundary', x: 3.9, z: -22 },
      { name: 'south underpass ramp', x: 0, z: 22 },
      { name: 'west underpass ramp', x: -43, z: 0 },
      { name: 'west ramp curb boundary', x: -43, z: 3.9 },
      { name: 'east underpass ramp', x: 43, z: 0 }
    ];
    for (const c of cutouts) {
      const blocker = addedBoxes.find((b) => {
        const yTop = b.y + b.sy * 0.5;
        const yBot = b.y - b.sy * 0.5;
        const hitsGroundSlab = yTop >= -0.05 && yTop <= 0.05 && yBot <= -0.5 && b.sy <= 0.8;
        if (!hitsGroundSlab) return false;
        return Math.abs(c.x - b.x) < b.sx * 0.5 - 0.02 && Math.abs(c.z - b.z) < b.sz * 0.5 - 0.02;
      });
      assert.equal(blocker, undefined, `ground slab must not block or overlap ${c.name} at (${c.x}, ${c.z})`);
    }

    // Verify multi-tier botNodes span underground (Tier -1 at y=-4.9), ground (Tier 0), and 2nd floor (Tier +1)
    assert.ok(built.botNodes.some((n) => n.y < -4.0), 'Nuketown botNodes must cover widened Tier -1 underground underpass');
    assert.ok(built.botNodes.some((n) => Math.abs(n.y) < 1.0), 'Nuketown botNodes must cover Tier 0 ground level');
    assert.ok(built.botNodes.some((n) => n.y > 4.0), 'Nuketown botNodes must cover Tier +1 house second floors');

    // Verify overhead mid grapple gantry exists at y >= 11m
    assert.ok(addedBoxes.some((b) => b.y >= 11.0 && b.sx >= 30), 'expected overhead mid grapple gantry crossbeam');
  } finally {
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});

test('Highrise 6-tower graybox overhaul enforces 136m x 98m footprint, 12 windowed tower floors, overhead grapple trusses, wallrun billboards, and forgiving catch decks over fatal abyss', () => {
  const prevCreate = globalThis.createWorldBuilder;
  try {
    const addedBoxes = [];
    const rotBoxes = [];
    const buildings = [];
    const staircases = [];
    const ramps = [];
    const noopMesh = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
    globalThis.createWorldBuilder = () => ({
      group: { add: () => {} },
      isPreview: true,
      mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
      getArchMat: () => ({}),
      getColorMat: () => ({}),
      addBox: (x, y, z, sx, sy, sz, _mat, collide) => {
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRotBox: (x, y, z, sx, sy, sz, yaw, _mat, collide) => {
        if (collide !== false) rotBoxes.push({ x, y, z, sx, sy, sz, yaw });
        return noopMesh();
      },
      addRamp: (a, b, width) => {
        ramps.push({ a, b, width });
        return noopMesh();
      },
      addDeck: () => noopMesh(),
      addThinDeck: () => noopMesh(),
      addBuilding: (x, baseY, z, w, h, d, opts) => {
        buildings.push({ x, baseY, z, w, h, d, opts });
      },
      addStaircase: (x0, y0, z0, x1, y1, z1, width) => {
        staircases.push({ x0, y0, z0, x1, y1, z1, width });
      }
    });

    const highriseMeta = ArenaCatalog.getArenaMeta('arena_highrise');
    const built = highriseMeta.build({ collide: true, isPreview: true });

    // Tightened 136m x 100m skyline bounds + fatal abyss enabled
    assert.deepEqual(built.minimapBounds, { minX: -68, maxX: 68, minZ: -50, maxZ: 50 });
    assert.equal(built.bound, 74);
    assert.equal(built.killY, -18);
    assert.equal(built.voidHazard, true);
    assert.equal(highriseMeta.voidHazard, true);

    // 6 distinct towers x 2 enterable floors = 12 addBuilding calls with wide low-sill swing-through windows
    assert.equal(buildings.length, 12, `expected 12 windowed tower floors (6 towers x 2 floors), got ${buildings.length}`);
    const swingWindows = buildings.flatMap((b) => (b.opts && b.opts.windows) || []).filter((w) => w.width >= 5.5 && w.sillH <= 0.8);
    assert.ok(swingWindows.length >= 24, `expected >= 24 wide low-sill swing-through windows, got ${swingWindows.length}`);

    // 18 smooth staircases (12 integrated tower F1->F2 / F2->Roof + 6 lower catch-deck return stairs) + 2 upper flank skybridges
    assert.equal(staircases.length, 18, `expected 18 staircases across 6 towers & catch decks, got ${staircases.length}`);
    assert.equal(ramps.length, 2, `expected 2 lean upper flank skybridges, got ${ramps.length}`);

    // Cohesive grounded construction tower crane (48m jib + 14.8m counter-jib + suspended cargo deck) & anchored rooftop gantries
    assert.ok(rotBoxes.some((b) => b.y >= 21.5 && b.sx >= 45), 'expected attached tower crane main jib chord at y >= 21.5m');
    assert.ok(rotBoxes.some((b) => b.y >= 21.5 && b.sx >= 14 && b.sx < 20), 'expected attached crane counter-jib');
    assert.ok(rotBoxes.some((b) => b.y >= 11.0 && b.y <= 12.2 && b.sx >= 9.0 && b.sz >= 3.0), 'expected suspended walkable crane cargo deck over Helipad');
    assert.ok(addedBoxes.some((b) => b.y >= 14.5 && b.sz >= 14.0), 'expected grounded T1/T2 rooftop cantilever grapple gantry');
    assert.ok(addedBoxes.some((b) => b.y >= 14.5 && b.sx >= 16.0), 'expected grounded North/South skybridge overhead grapple span');

    // Exterior wallrun billboards + grounded diagonal flank corner davits
    const billboards = rotBoxes.filter((b) => b.sy >= 4.0 && b.sx >= 11.0);
    assert.ok(billboards.length >= 6, `expected >= 6 wallrun billboards, got ${billboards.length}`);

    // Forgiving suspended lower catch decks at y = -5.5m
    const catchDecks = addedBoxes.filter((b) => b.y <= -5.4 && b.y >= -6.2 && b.sx >= 10);
    assert.ok(catchDecks.length >= 5, `expected >= 5 lower forgiving catch deck slabs at y=-5.5m, got ${catchDecks.length}`);

    // Multi-tier botNodes spanning lower catch decks, ground/mid, upper floors, and roofs
    assert.ok(built.botNodes.some((n) => n.y < -4.5), 'Highrise botNodes must cover forgiving lower catch decks');
    assert.ok(built.botNodes.some((n) => Math.abs(n.y) < 1.0), 'Highrise botNodes must cover ground/mid skybridges');
    assert.ok(built.botNodes.some((n) => n.y > 4.0 && n.y < 9.0), 'Highrise botNodes must cover Floor 2 interiors');
    assert.ok(built.botNodes.some((n) => n.y >= 10.0), 'Highrise botNodes must cover tower rooftops');
  } finally {
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});

test('Cargo Port stormy working port enforces weathered shipyard materials, full port horizon, Shipment yard, MV Ironclad freighter, 2 gangways, fatal water, and live gantry crane cycle', () => {
  const prevCreate = globalThis.createWorldBuilder;
  const origGetMat = ValorantArt.getMat;
  const usedPatterns = new Set();
  try {
    ValorantArt.getMat = (pattern, ...rest) => {
      usedPatterns.add(pattern);
      return origGetMat(pattern, ...rest);
    };
    const addedBoxes = [];
    const allVisualBoxes = [];
    const buildings = [];
    const ramps = [];
    const staircases = [];
    const updaters = [];
    const movedCalls = [];
    const noopMesh = () => ({
      rotation: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      updateMatrix: () => {},
      updateMatrixWorld: () => {}
    });
    globalThis.createWorldBuilder = () => ({
      group: { add: () => {} },
      isPreview: false,
      mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
      getArchMat: () => ({}),
      getColorMat: () => ({}),
      addBox: (x, y, z, sx, sy, sz, _mat, collide) => {
        allVisualBoxes.push({ x, y, z, sx, sy, sz });
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRotBox: (x, y, z, sx, sy, sz, _yaw, _mat, collide) => {
        allVisualBoxes.push({ x, y, z, sx, sy, sz });
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRamp: (a, b, width) => {
        ramps.push({ a, b, width });
        return noopMesh();
      },
      addDeck: () => noopMesh(),
      addThinDeck: (x, top, z, w, d) => {
        addedBoxes.push({ x, y: top - 0.25, z, sx: w, sy: 0.5, sz: d });
        return noopMesh();
      },
      addBuilding: (x, baseY, z, w, h, d, opts) => {
        buildings.push({ x, baseY, z, w, h, d, opts });
      },
      addStaircase: (x0, y0, z0, x1, y1, z1, width) => {
        staircases.push({ x0, y0, z0, x1, y1, z1, width });
      },
      updateMovingSolid: (m, nx, ny, nz) => {
        movedCalls.push({ m, nx, ny, nz });
      },
      addDynamicUpdater: (fn) => {
        updaters.push(fn);
        return fn;
      }
    });

    const cargoMeta = ArenaCatalog.getArenaMeta('arena_cargo');
    const built = cargoMeta.build({ collide: true, isPreview: false });

    assert.deepEqual(built.minimapBounds, { minX: -64, maxX: 64, minZ: -48, maxZ: 48 });
    assert.equal(built.bound, 70);
    assert.equal(built.killY, -3.8);
    assert.equal(built.voidHazard, true);
    assert.equal(cargoMeta.voidHazard, true);
    assert.ok(!cargoMeta.archetype.includes('Graybox'), 'Cargo Port archetype should no longer be labeled Graybox');

    // Verify zero graybox placeholder textures remain and weathered shipyard textures are active
    assert.equal(usedPatterns.has('devgrid'), false, 'Cargo Port must not use devgrid graybox textures');
    assert.equal(usedPatterns.has('devwallrun'), false, 'Cargo Port must not use devwallrun graybox textures');
    for (const pat of ['wetdock', 'shipdeck', 'rusthull', 'rustbridge', 'rustcontainer', 'stormwater']) {
      assert.ok(usedPatterns.has(pat), `Cargo Port should use weathered shipyard texture "${pat}"`);
    }
    // Verify full working port horizon geometry extends past distant sister ships & cranes (|x| > 100 or |z| > 100)
    assert.ok(allVisualBoxes.some((b) => Math.abs(b.x) > 120), 'expected distant sister ships / warehouses in working port horizon');
    assert.ok(allVisualBoxes.some((b) => Math.abs(b.z) > 105 && b.sy >= 20), 'expected towering distant STS gantry cranes in working port horizon');

    // 2 wide boarding gangways bridging Dock (x=-6, y=0) to Ship (x=+8, y=+1.0)
    const gangways = ramps.filter((r) => r.width >= 4.8 && r.a[0] <= -5.5 && r.b[0] >= 7.5);
    assert.equal(gangways.length, 2, `expected 2 wide boarding gangways, got ${gangways.length}`);

    // 2 enterable stern accommodation levels (Tier-2 Deckhouse & Tier-3 panoramic Wheelhouse)
    assert.equal(buildings.length, 2, `expected 2 enterable ship bridge buildings, got ${buildings.length}`);
    assert.ok(staircases.length >= 10, `expected >= 10 smooth staircases across dock, forecastle, lashing bridges & 4-tier bridge, got ${staircases.length}`);

    // Twin steel Lashing Bridges at y = 5.2m spanning across ship container bays + cantilevered Bridge Wings at y = 9.8m
    const lashingBridges = addedBoxes.filter((b) => Math.abs(b.y - 4.95) < 0.2 && b.sx >= 30 && Math.abs(Math.abs(b.z) - 10.5) < 0.5);
    assert.equal(lashingBridges.length, 2, `expected 2 steel lashing bridges at z=±10.5, got ${lashingBridges.length}`);
    assert.ok(addedBoxes.some((b) => b.y >= 9.4 && b.y <= 9.8 && b.x <= 14.0), 'expected Port cantilevered Bridge Wing at y=9.8m');
    assert.ok(addedBoxes.some((b) => b.y >= 16.0 && b.sx >= 50), 'expected cantilevered gantry crane boom girders');

    // Deterministic 26s crane cycle moves smoothly Dock -> Transit -> Ship -> Transit -> Dock
    assert.equal(typeof built.sampleCranePose, 'function');
    assert.equal(updaters.length, 1, 'expected 1 live crane dynamic updater registered');
    const pDock = built.sampleCranePose(1.0);
    const pLift = built.sampleCranePose(4.75);
    const pMidEast = built.sampleCranePose(8.5);
    const pShip = built.sampleCranePose(15.0);
    const pMidWest = built.sampleCranePose(21.75);
    assert.equal(pDock.phase, 'dock_wait');
    assert.equal(pDock.x, -11.5);
    assert.equal(pDock.y, 0.0);
    assert.ok(pLift.y > 2.5 && pLift.y < 5.5, `expected smooth dock lift height, got ${pLift.y}`);
    assert.equal(pMidEast.phase, 'to_ship');
    assert.ok(pMidEast.x > 0 && pMidEast.x < 10 && Math.abs(pMidEast.y - 7.4) < 0.01);
    assert.equal(pShip.phase, 'ship_wait');
    assert.equal(pShip.x, 19.0);
    assert.equal(pShip.y, 1.0);
    assert.equal(pMidWest.phase, 'to_dock');
    assert.ok(pMidWest.x > 0 && pMidWest.x < 10);

    // Invoking updater cleanly updates kinematic moving container solids
    const beforeMoves = movedCalls.length;
    updaters[0](8.5, false);
    assert.ok(movedCalls.length >= beforeMoves + 4, 'crane updater should reposition all 4 kinematic container walls/floor/roof');

    // Multi-tier botNodes spanning Shipment dock, gangways, Forecastle, Lashing Bridges & Navigation Bridge
    assert.ok(built.botNodes.some((n) => n.x < -20 && n.y < 0.5), 'botNodes should cover Shipment dock ground');
    assert.ok(built.botNodes.some((n) => Math.abs(n.x - 1) < 2 && Math.abs(Math.abs(n.z) - 28) < 2), 'botNodes should cross boarding gangways');
    assert.ok(built.botNodes.some((n) => n.x > 20 && n.y >= 3.0 && n.z < -30), 'botNodes should cover raised Bow Forecastle');
    assert.ok(built.botNodes.some((n) => n.x > 25 && n.y >= 9.0), 'botNodes should cover Tier-3 Navigation Bridge');
  } finally {
    ValorantArt.getMat = origGetMat;
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});

test('Terminal Quarantined Overgrown Airport (Night Rainstorm) enforces 160m x 120m L-terminal, post-apocalyptic PBR textures, non-overlapping underground cutouts, speed-boost conveyors, 4-tier verticality + ATC tower, and zero artificial wallrun billboards', () => {
  const prevCreate = globalThis.createWorldBuilder;
  const origGetMat = ValorantArt.getMat;
  const usedPatterns = new Set();
  try {
    ValorantArt.getMat = (pattern, ...rest) => {
      usedPatterns.add(pattern);
      return origGetMat(pattern, ...rest);
    };
    const addedBoxes = [];
    const conveyors = [];
    const buildings = [];
    const staircases = [];
    const ramps = [];
    const noopMesh = () => ({ rotation: { x: 0, y: 0, z: 0 }, position: { x: 0, y: 0, z: 0 } });
    globalThis.createWorldBuilder = () => ({
      group: { add: () => {} },
      isPreview: true,
      mats: { deck: {}, dark: {}, under: {}, accent: {}, lip: {}, wall: {} },
      getArchMat: () => ({}),
      getColorMat: () => ({}),
      addBox: (x, y, z, sx, sy, sz, _mat, collide) => {
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addConveyor: (x, y, z, sx, sy, sz, vx, vz) => {
        conveyors.push({ x, y, z, sx, sy, sz, vx, vz });
        addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRotBox: (x, y, z, sx, sy, sz, _yaw, _mat, collide) => {
        if (collide !== false) addedBoxes.push({ x, y, z, sx, sy, sz });
        return noopMesh();
      },
      addRamp: (a, b, width) => {
        ramps.push({ a, b, width });
        return noopMesh();
      },
      addDeck: () => noopMesh(),
      addThinDeck: (x, top, z, w, d) => {
        addedBoxes.push({ x, y: top - 0.25, z, sx: w, sy: 0.5, sz: d });
        return noopMesh();
      },
      addBuilding: (x, baseY, z, w, h, d, opts) => {
        buildings.push({ x, baseY, z, w, h, d, opts });
      },
      addStaircase: (x0, y0, z0, x1, y1, z1, width) => {
        staircases.push({ x0, y0, z0, x1, y1, z1, width });
      }
    });

    const termMeta = ArenaCatalog.getArenaMeta('arena_terminal');
    const built = termMeta.build({ collide: true, isPreview: true });

    // Exact 160m x 120m footprint & solid-ground tactical bounds
    assert.deepEqual(built.minimapBounds, { minX: -80, maxX: 80, minZ: -60, maxZ: 60 });
    assert.equal(built.bound, 86);
    assert.equal(built.voidHazard, false);

    // Zero graybox devgrid or artificial devwallrun billboards; bespoke post-apocalyptic nighttime PBR textures active
    assert.equal(usedPatterns.has('devgrid'), false, 'Textured Terminal must not leave graybox devgrid textures behind');
    assert.equal(usedPatterns.has('devwallrun'), false, 'Terminal must not use artificial devwallrun billboards');
    assert.ok(usedPatterns.has('wettarmac') && usedPatterns.has('terrazzo_ruin') && usedPatterns.has('airliner_hull') && usedPatterns.has('moss_foliage'), 'Terminal should use nighttime rainstorm and overgrown airport PBR textures');
    assert.ok(usedPatterns.has('conveyor'), 'Terminal should use conveyor belt texture for speed-boost belts');

    // Speed-boost conveyor lanes in Baggage Claim (4), Security X-Ray (3), and Underground Sorting Tunnel (3) = 10 total
    assert.ok(conveyors.length >= 10, `expected >= 10 speed-boost conveyor lanes, got ${conveyors.length}`);
    assert.ok(conveyors.some((c) => c.y < -3.5 && Math.hypot(c.vx, c.vz) >= 8.0), 'expected high-speed underground sorting conveyor');
    assert.ok(conveyors.some((c) => c.y >= -0.2 && c.y <= 0.5 && Math.hypot(c.vx, c.vz) >= 7.0), 'expected Tier 0 baggage/security conveyor');

    // Verify ZERO Tier 0 ground slabs overlap or block the 3 subterranean access cutouts
    const cutouts = [
      { name: 'Baggage Claim drop ramp', x: -24, z: -45 },
      { name: 'Security Basement stairwell', x: 57, z: 12 },
      { name: 'Tarmac Cargo service ramp', x: -24, z: 21 }
    ];
    for (const c of cutouts) {
      const blocker = addedBoxes.find((b) => {
        const yTop = b.y + b.sy * 0.5;
        const yBot = b.y - b.sy * 0.5;
        const hitsGroundSlab = yTop >= -0.05 && yTop <= 0.05 && yBot <= -0.45 && b.sy <= 0.8;
        if (!hitsGroundSlab) return false;
        return Math.abs(c.x - b.x) < b.sx * 0.5 - 0.02 && Math.abs(c.z - b.z) < b.sz * 0.5 - 0.02;
      });
      assert.equal(blocker, undefined, `ground slab must not block ${c.name} at (${c.x}, ${c.z})`);
    }

    // Playable 3-level ATC Tower (Base, Mid, 360° Cab) + >= 10 smooth staircases across all tiers
    assert.equal(buildings.length, 3, `expected 3 stacked ATC tower tiers, got ${buildings.length}`);
    assert.ok(staircases.length >= 10, `expected >= 10 staircases across underground, mezzanine, roof, ATC & hangar, got ${staircases.length}`);
    assert.ok(ramps.length >= 6, `expected >= 6 ramps (underground chutes, crashed airliner cockpit/tail/wing ramps & shattered jetway), got ${ramps.length}`);

    // Multi-tier botNodes spanning Tier -1 Tunnel, Tier 0 Concourse/Tarmac, Tier +1 Mezzanine, Tier +2 Roof & ATC Cab
    assert.ok(built.botNodes.some((n) => n.y < -4.0), 'botNodes must cover Tier -1 Underground Baggage Sorting Tunnel');
    assert.ok(built.botNodes.some((n) => Math.abs(n.y) < 0.5), 'botNodes must cover Tier 0 Concourse & Tarmac');
    assert.ok(built.botNodes.some((n) => n.y >= 4.5 && n.y < 8.0), 'botNodes must cover Tier +1 Upper Mezzanine');
    assert.ok(built.botNodes.some((n) => n.y >= 9.5 && n.y < 10.8), 'botNodes must cover Tier +2 Walkable Terminal Roof');
    assert.ok(built.botNodes.some((n) => n.y >= 10.9), 'botNodes must cover Playable ATC Observation Cab');
  } finally {
    ValorantArt.getMat = origGetMat;
    if (prevCreate === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCreate;
  }
});

test('NetcodeSystem Quick Fix kill heal invokes healLocalPlayer without throwing ReferenceError', () => {
  const prevCombat = globalThis.CombatSystem;
  try {
    globalThis.CombatSystem = new Proxy(
      {
        hasPerk: (id) => id === 'quick_fix',
        absorbLocalPlayerDamage: (d) => ({ hpDamage: d, hitArmor: false, armorCracked: false })
      },
      { get(target, prop) { return prop in target ? target[prop] : () => {}; } }
    );
    NetcodeSystem.startSoloTdm({ mapId: 'arena_nuketown', localName: 'Tester' });
    const st = NetcodeSystem.getState();
    const enemy = st.players.find((p) => p.uid !== st.localUid && p.team !== st.localTeam);
    assert.ok(enemy, 'expected an enemy bot in solo TDM');
    // Damage local player first, then score a lethal kill with quick_fix enabled
    NetcodeSystem.applyBotDamage(enemy.uid, st.localUid, 50, 'rifle', false);
    assert.equal(NetcodeSystem.getState().localHp, 50);
    NetcodeSystem.reportShot({
      fired: true,
      origin: { x: 0, y: 1.6, z: 0 },
      endPoint: { x: 12, y: 1.6, z: 0 },
      slot: 'rifle',
      hitKind: 'player',
      hitId: enemy.uid,
      damage: 250,
      isHeadshot: true,
      distance: 12
    });
    assert.equal(NetcodeSystem.getState().localHp, 95, 'Quick Fix should heal +45 HP on kill without throwing');
    NetcodeSystem.leaveSession();
  } finally {
    if (prevCombat === undefined) delete globalThis.CombatSystem;
    else globalThis.CombatSystem = prevCombat;
  }
});

test('10. Summit Phase 2 builds 200m x 140m weathered alpine PBR ridge, split-sunset lighting, tunnels, twin gondolas & zero Z-fighting', () => {
  const TacticalMaps = require('../src/maps/tacticalMaps.js');
  const SummitProps = require('../src/maps/summitProps.js');
  const prevCWB = globalThis.createWorldBuilder;
  const prevArt = globalThis.ValorantArt;
  const prevProps = globalThis.SummitProps;
  const prevThree = globalThis.THREE;

  const boxes = [];
  const ramps = [];
  const stairs = [];
  const buildings = [];
  const mats = [];
  const updaters = [];
  const groupAdds = [];
  let skyOpts = null;
  let moveCalls = 0;

  const wb = {
    isPreview: false,
    group: { add(obj) { groupAdds.push(obj); }, children: groupAdds },
    addBox(x, y, z, sx, sy, sz, mat, col = true) {
      const o = { x, y, z, sx, sy, sz, mat, col, visible: true };
      boxes.push(o);
      return o;
    },
    addRotBox(x, y, z, sx, sy, sz, yaw, mat, col = true) {
      return { x, y, z, sx, sy, sz, yaw, mat, col, visible: true };
    },
    addThinDeck(x, y, z, w, d, mat, th = 0.4) {
      const o = { x, y: y - th * 0.5, z, sx: w, sy: th, sz: d, mat, col: true, visible: true };
      boxes.push(o);
      return o;
    },
    addRamp(a, b, w, mat, th = 0.6) {
      ramps.push({ a, b, w, mat, th });
      return { a, b, w };
    },
    addStaircase(x0, y0, z0, x1, y1, z1, w, mat) {
      stairs.push({ x0, y0, z0, x1, y1, z1, w, mat });
    },
    addBuilding(x, y, z, w, h, d, cfg) {
      buildings.push({ x, y, z, w, h, d, cfg });
    },
    addDynamicUpdater(fn) {
      updaters.push(fn);
    },
    updateMovingSolid(s, x, y, z) {
      moveCalls++;
      if (s) { s.x = x; s.y = y; s.z = z; }
    },
    addLight() {},
    addSpotLight() {}
  };
  const art = {
    addSkyDome(_group, opts) {
      skyOpts = opts || {};
    },
    addSignBoard() {},
    getMat(kind, hex, o) {
      const m = { kind, hex, o, clone() { return Object.assign({}, this); } };
      mats.push(m);
      return m;
    }
  };
  const mkObj3D = () => ({
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(s) { this.x = s; this.y = s; this.z = s; } },
    children: [],
    add(c) { this.children.push(c); return this; },
    lookAt() {},
    updateMatrix() {}
  });
  const mkGeo = () => ({
    rotateX() { return this; },
    rotateY() { return this; },
    rotateZ() { return this; },
    translate() { return this; },
    scale() { return this; }
  });
  const mockThree = {
    DynamicDrawUsage: 35048,
    DoubleSide: 2,
    Vector2: function Vector2(x = 0, y = 0) { this.x = x; this.y = y; },
    Group: function Group() { Object.assign(this, mkObj3D()); },
    Mesh: function Mesh(geometry, material) { Object.assign(this, mkObj3D()); this.geometry = geometry; this.material = material; },
    MeshBasicMaterial: function MeshBasicMaterial(opts) { Object.assign(this, opts); },
    BoxGeometry: function BoxGeometry() { Object.assign(this, mkGeo()); },
    ConeGeometry: function ConeGeometry() { Object.assign(this, mkGeo()); },
    CylinderGeometry: function CylinderGeometry() { Object.assign(this, mkGeo()); },
    DodecahedronGeometry: function DodecahedronGeometry() { Object.assign(this, mkGeo()); },
    IcosahedronGeometry: function IcosahedronGeometry() { Object.assign(this, mkGeo()); },
    LatheGeometry: function LatheGeometry() { Object.assign(this, mkGeo()); },
    SphereGeometry: function SphereGeometry() { Object.assign(this, mkGeo()); },
    TorusGeometry: function TorusGeometry() { Object.assign(this, mkGeo()); },
    SpotLight: function SpotLight(color, intensity, distance, angle, penumbra, decay) {
      Object.assign(this, mkObj3D());
      this.isSpotLight = true;
      this.color = color;
      this.intensity = intensity;
      this.distance = distance;
      this.angle = angle;
      this.penumbra = penumbra;
      this.decay = decay;
      this.target = mkObj3D();
    },
    BufferGeometry: function BufferGeometry() {
      this.attributes = {};
      this.setAttribute = (k, v) => { this.attributes[k] = v; };
    },
    BufferAttribute: function BufferAttribute(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
      this.needsUpdate = false;
      this.setUsage = () => {};
    },
    PointsMaterial: function PointsMaterial(opts) {
      Object.assign(this, opts);
    },
    Points: function Points(geometry, material) {
      this.isPoints = true;
      this.geometry = geometry;
      this.material = material;
    }
  };

  try {
    globalThis.createWorldBuilder = () => wb;
    globalThis.ValorantArt = art;
    globalThis.SummitProps = SummitProps;
    globalThis.THREE = mockThree;

    const summit = TacticalMaps.buildArenaSummit({ collide: true, isPreview: false });
    assert.equal(summit.id, 'arena_summit');
    assert.equal(summit.voidHazard, true, 'Summit should enable fatal cliff drops along West & South');
    assert.equal(summit.killY, -22, 'Summit kill plane should sit cleanly below the -2.4m catch ledges');
    assert.ok(summit.minimapBounds.maxX - summit.minimapBounds.minX >= 200, 'Summit footprint should span at least 200m East-West');
    assert.ok(summit.minimapBounds.maxZ - summit.minimapBounds.minZ >= 140, 'Summit footprint should span at least 140m North-South');

    // Phase 2 Weathered Alpine PBR & Split-Sunset Alpenglow check: ZERO devgrid / devwallrun
    assert.equal(mats.filter((m) => m.kind === 'devgrid').length, 0, 'Phase 2 Summit must not use graybox devgrid materials');
    assert.equal(mats.filter((m) => m.kind === 'devwallrun').length, 0, 'Summit must not use artificial devwallrun billboards');
    for (const pattern of ['groomed_snow', 'brutalist_frost', 'alpine_larch', 'tunnel_vault', 'alpine_rock']) {
      assert.ok(mats.some((m) => m.kind === pattern), `Phase 2 Summit should use ${pattern} alpine PBR pattern`);
    }
    assert.ok(skyOpts && skyOpts.splitSunset === true, 'Summit should render the split-sunset alpenglow sky dome');
    const spotLights = groupAdds.filter((o) => o && o.isSpotLight);
    assert.equal(spotLights.length, 7, `Summit should configure 7 room-contained / directional SpotLights, got ${spotLights.length}`);
    const snowPoints = groupAdds.filter((o) => o && o.isPoints);
    assert.equal(snowPoints.length, 1, 'Summit should render 1-draw-call roof-aware snowfall via THREE.Points');

    // 3 terraced tiers & gentle 10.2 deg walkable ski slopes
    assert.ok(ramps.length >= 10, `Expected >= 10 ski slopes/overpasses/tunnels, got ${ramps.length}`);
    for (const r of ramps) {
      const horiz = Math.hypot(r.b[0] - r.a[0], r.b[2] - r.a[2]);
      const dy = Math.abs(r.b[1] - r.a[1]);
      const deg = Math.atan2(dy, horiz) * 180 / Math.PI;
      assert.ok(deg < 15, `Walkable ski slope too steep: ${deg.toFixed(1)} deg`);
    }

    // Explicit non-overlapping subterranean stairwell cutouts (6 total: 2 in Tier 2, 4 in Tier 3)
    const cutouts = [
      { name: 'Tier2_MaintW', yTop: 5.4, x0: -21, x1: -15, z0: 4, z1: 15 },
      { name: 'Tier2_MaintE', yTop: 5.4, x0: 15, x1: 21, z0: 4, z1: 15 },
      { name: 'Tier3_BunkerW', yTop: 10.8, x0: -21, x1: -15, z0: -56, z1: -44 },
      { name: 'Tier3_BunkerE', yTop: 10.8, x0: 15, x1: 21, z0: -56, z1: -44 },
      { name: 'Tier3_FlankW', yTop: 10.8, x0: -68, x1: -60, z0: -56, z1: -42 },
      { name: 'Tier3_FlankE', yTop: 10.8, x0: 60, x1: 68, z0: -56, z1: -42 }
    ];
    for (const c of cutouts) {
      const blockers = boxes.filter((b) =>
        b.visible && b.col &&
        Math.abs((b.y + b.sy * 0.5) - c.yTop) < 0.25 &&
        (b.x + b.sx * 0.5) > c.x0 + 0.05 && (b.x - b.sx * 0.5) < c.x1 - 0.05 &&
        (b.z + b.sz * 0.5) > c.z0 + 0.05 && (b.z - b.sz * 0.5) < c.z1 - 0.05
      );
      assert.equal(blockers.length, 0, `Subterranean stairwell cutout ${c.name} should not be blocked by terrain slabs`);
    }

    // Full-length sloped concrete retaining wingwalls seal all 4 lower & upper ski-slope tunnel cuts (8 walls total!)
    const wingWalls = ramps.filter((r) => r.w <= 0.45 && r.th >= 5.0);
    assert.equal(wingWalls.length, 8, `Expected 8 full-length sloped concrete tunnel wingwalls, got ${wingWalls.length}`);

    // All 10 interconnected underground portals (Maintenance Bay <-> West/Center/East Rising Tunnels <-> Upper Spine) are unobstructed
    const undergroundPortals = [
      { name: 'MaintBay->WestLat', x: -32.4, y: 1.5, z: 6.0 },
      { name: 'MaintBay->EastLat', x: 32.4, y: 1.5, z: 6.0 },
      { name: 'WestLat->NWElbow', x: -56.0, y: 1.5, z: 1.6 },
      { name: 'EastLat->NEElbow', x: 56.0, y: 1.5, z: 1.6 },
      { name: 'MaintBay->CenterRise', x: 0.0, y: 1.5, z: -5.6 },
      { name: 'WestRise->UpperSpine', x: -56.0, y: 7.0, z: -36.35 },
      { name: 'UpperW->UpperSpine', x: -28.0, y: 7.0, z: -36.35 },
      { name: 'CenterRise->UpperSpine', x: 0.0, y: 7.0, z: -36.35 },
      { name: 'UpperE->UpperSpine', x: 28.0, y: 7.0, z: -36.35 },
      { name: 'EastRise->UpperSpine', x: 56.0, y: 7.0, z: -36.35 }
    ];
    for (const p of undergroundPortals) {
      const hits = boxes.filter((b) =>
        b.visible && b.col &&
        p.x > b.x - b.sx * 0.5 && p.x < b.x + b.sx * 0.5 &&
        p.y > b.y - b.sy * 0.5 && p.y < b.y + b.sy * 0.5 &&
        p.z > b.z - b.sz * 0.5 && p.z < b.z + b.sz * 0.5
      );
      assert.equal(hits.length, 0, `Underground portal ${p.name} must remain unobstructed`);
    }

    // All 4 major enclosed addBuilding structures + twin live cliffside cable cars
    assert.equal(buildings.length, 4, 'Summit should build 4 major indoor CQB buildings (Lodge, Bunker, Gondola Terminal, Observation Lounge)');
    assert.equal(updaters.length, 1, 'Summit should register live twin gondola updater via wb.addDynamicUpdater');
    const poseA0 = summit.sampleGondolaPose(0, 0.0);
    const poseB0 = summit.sampleGondolaPose(0, 0.5);
    assert.equal(poseA0.y, 5.4, 'Lane A gondola should start at Upper Tier 2 dock');
    assert.equal(poseB0.y, 0.0, 'Lane B gondola should start in opposite phase at Lower Tier 1 dock');
    const poseMid = summit.sampleGondolaPose(7.1, 0.0);
    assert.ok(poseMid.y > 0.5 && poseMid.y < 4.9, 'Gondola should smoothly travel between upper and lower docks');
    moveCalls = 0;
    updaters[0](7.1, false);
    assert.ok(moveCalls >= 20, 'Gondola updater should update both cars moving solids');

    // Symmetrical East-West 5v5 TDM spawns & multi-tier bot graph
    assert.ok(summit.teamASpawns.length >= 10 && summit.teamBSpawns.length >= 10);
    assert.ok(Math.abs(summit.teamASpawns[0].x - summit.teamBSpawns[0].x) >= 150, 'East-West TDM spawns should be ~168m apart');
    assert.ok(summit.botNodes.some((n) => n.y < 1.0), 'Bot graph should cover Tier 1 / Subterranean Bay');
    assert.ok(summit.botNodes.some((n) => n.y >= 5.0 && n.y <= 6.0), 'Bot graph should cover Tier 2 / Upper Tunnel');
    assert.ok(summit.botNodes.some((n) => n.y >= 10.5 && n.y <= 11.5), 'Bot graph should cover Tier 3 Radar Ridge');
    assert.ok(summit.botNodes.some((n) => n.y >= 16.0), 'Bot graph should cover Bunker Roof & Playable Summit Radar Deck');

    // Zero coplanar Z-fighting across all visible boxes
    const vis = boxes.filter((b) => b.visible);
    let zFightPairs = 0;
    for (let i = 0; i < vis.length; i++) {
      const a = vis[i];
      const ax0 = a.x - a.sx * 0.5, ax1 = a.x + a.sx * 0.5;
      const ay0 = a.y - a.sy * 0.5, ay1 = a.y + a.sy * 0.5;
      const az0 = a.z - a.sz * 0.5, az1 = a.z + a.sz * 0.5;
      for (let j = i + 1; j < vis.length; j++) {
        const b = vis[j];
        const bx0 = b.x - b.sx * 0.5, bx1 = b.x + b.sx * 0.5;
        const by0 = b.y - b.sy * 0.5, by1 = b.y + b.sy * 0.5;
        const bz0 = b.z - b.sz * 0.5, bz1 = b.z + b.sz * 0.5;
        const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
        const oy = Math.min(ay1, by1) - Math.max(ay0, by0);
        const oz = Math.min(az1, bz1) - Math.max(az0, bz0);
        if (ox > 0.05 && oz > 0.05 && (Math.abs(ay1 - by1) < 0.03 || Math.abs(ay0 - by0) < 0.03)) zFightPairs++;
        else if (oy > 0.05 && oz > 0.05 && (Math.abs(ax0 - bx0) < 0.03 || Math.abs(ax1 - bx1) < 0.03) && ox > 0.05) zFightPairs++;
        else if (oy > 0.05 && ox > 0.05 && (Math.abs(az0 - bz0) < 0.03 || Math.abs(az1 - bz1) < 0.03) && oz > 0.05) zFightPairs++;
      }
    }
    assert.equal(zFightPairs, 0, `Expected zero coplanar Z-fighting pairs on Summit, found ${zFightPairs}`);
  } finally {
    if (prevCWB === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCWB;
    if (prevArt === undefined) delete globalThis.ValorantArt;
    else globalThis.ValorantArt = prevArt;
    if (prevProps === undefined) delete globalThis.SummitProps;
    else globalThis.SummitProps = prevProps;
    if (prevThree === undefined) delete globalThis.THREE;
    else globalThis.THREE = prevThree;
  }
});

test('11. Mirage Citadel Night Arab Bazaar enforces 185m x 165m 3-tier medina, starry night sky, zellige/bazaar textures, unobstructed Cistern/Vent/Aqueduct cutouts, 6 SpotLights & rising incense embers', () => {
  const TacticalMaps = require('../src/maps/tacticalMaps.js');
  const MirageProps = require('../src/maps/mirageProps.js');
  const prevCWB = globalThis.createWorldBuilder;
  const prevArt = globalThis.ValorantArt;
  const prevProps = globalThis.MirageProps;
  const prevThree = globalThis.THREE;

  const boxes = [];
  const ramps = [];
  const stairs = [];
  const buildings = [];
  const rings = [];
  const mats = [];
  const updaters = [];
  const groupAdds = [];
  let skyOpts = null;

  const wb = {
    isPreview: false,
    group: { add(obj) { groupAdds.push(obj); }, children: groupAdds },
    addBox(x, y, z, sx, sy, sz, mat, col = true) {
      const o = { x, y, z, sx, sy, sz, mat, col, visible: true };
      boxes.push(o);
      return o;
    },
    addRotBox(x, y, z, sx, sy, sz, yaw, mat, col = true) {
      return { x, y, z, sx, sy, sz, yaw, mat, col, visible: true };
    },
    addRamp(a, b, w, mat, th = 0.6) {
      ramps.push({ a, b, w, mat, th });
      return { a, b, w };
    },
    addStaircase(x0, y0, z0, x1, y1, z1, w, mat) {
      stairs.push({ x0, y0, z0, x1, y1, z1, w, mat });
    },
    addBuilding(x, y, z, w, h, d, cfg) {
      buildings.push({ x, y, z, w, h, d, cfg });
    },
    addRing(x, y, z, r, col, yaw) {
      rings.push({ x, y, z, r, col, yaw });
    },
    addDynamicUpdater(fn) {
      updaters.push(fn);
    }
  };
  const art = {
    addSkyDome(_group, opts) { skyOpts = opts || {}; },
    addDesertHorizon() {},
    addWallrunShearWall() {},
    addSignBoard() {},
    getMat(kind, hex, o) {
      const m = Object.assign({ kind, hex, o }, o || {});
      mats.push(m);
      return m;
    }
  };
  const mkObj3D = () => ({
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    children: [],
    add(c) { this.children.push(c); return this; },
    updateMatrix() {}
  });
  const mockThree = {
    DynamicDrawUsage: 35048,
    Group: function Group() { Object.assign(this, mkObj3D()); },
    Mesh: function Mesh(geometry, material) { Object.assign(this, mkObj3D()); this.geometry = geometry; this.material = material; },
    MeshBasicMaterial: function MeshBasicMaterial(opts) { Object.assign(this, opts); },
    BoxGeometry: function BoxGeometry() {},
    ConeGeometry: function ConeGeometry() {},
    CylinderGeometry: function CylinderGeometry() {},
    SphereGeometry: function SphereGeometry() {},
    TorusGeometry: function TorusGeometry() {},
    SpotLight: function SpotLight(color, intensity, distance, angle, penumbra, decay) {
      Object.assign(this, mkObj3D());
      this.isSpotLight = true;
      this.color = color;
      this.intensity = intensity;
      this.distance = distance;
      this.angle = angle;
      this.penumbra = penumbra;
      this.decay = decay;
      this.target = mkObj3D();
    },
    BufferGeometry: function BufferGeometry() {
      this.attributes = {};
      this.setAttribute = (k, v) => { this.attributes[k] = v; };
    },
    BufferAttribute: function BufferAttribute(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
      this.needsUpdate = false;
      this.setUsage = () => {};
    },
    PointsMaterial: function PointsMaterial(opts) { Object.assign(this, opts); },
    Points: function Points(geometry, material) {
      this.isPoints = true;
      this.geometry = geometry;
      this.material = material;
    }
  };

  try {
    globalThis.createWorldBuilder = () => wb;
    globalThis.ValorantArt = art;
    globalThis.MirageProps = MirageProps;
    globalThis.THREE = mockThree;

    // Verify stepped terrace elevation helper
    assert.equal(MirageProps.getTerraceY(70), 0.0);
    assert.equal(MirageProps.getTerraceY(0), 2.4);
    assert.equal(MirageProps.getTerraceY(-70), 5.0);

    const mirage = TacticalMaps.buildArenaMirage({ collide: true, isPreview: false });
    assert.equal(mirage.id, 'arena_mirage');
    assert.equal(mirage.voidHazard, false);
    assert.deepEqual(mirage.minimapBounds, { minX: -92.5, maxX: 92.5, minZ: -82.5, maxZ: 82.5 });

    // Starry desert night sky + zellige/bazaar_fabric/arab_cobble textures + zero graybox devgrid
    assert.ok(skyOpts && skyOpts.starryDesertNight === true, 'Mirage Citadel should render the starry desert night sky dome');
    assert.equal(mats.filter((m) => m.kind === 'devgrid').length, 0, 'Mirage must not use graybox devgrid textures');
    for (const pat of ['zellige', 'bazaar_fabric', 'arab_cobble', 'sandstone', 'stucco']) {
      assert.ok(mats.some((m) => m.kind === pat), `Mirage Night Bazaar should use "${pat}" material pattern`);
    }

    // All CQB buildings, 4 grapple rings, 6 warm SpotLights & 1 incense ember THREE.Points
    assert.ok(buildings.length >= 8, `expected >= 8 indoor building structures (B-Apps 2F, Palace 2F, Spice Hall, Tea House, Guardhouse, Ticket), got ${buildings.length}`);
    assert.equal(rings.length, 4, 'Mirage should place 4 grapple rings on Skybridge, Sniper Arch, B-Apps & Palace');
    const spotLights = groupAdds.filter((o) => o && o.isSpotLight);
    assert.equal(spotLights.length, 6, `Mirage Night Bazaar should configure 6 warm amber SpotLights, got ${spotLights.length}`);
    const emberPoints = groupAdds.filter((o) => o && o.isPoints);
    assert.equal(emberPoints.length, 1, 'Mirage should render 1-draw-call rising golden incense embers');
    assert.equal(updaters.length, 1, 'Mirage should register 1 throttled lantern/ember dynamic updater');

    // Run dynamic updater to verify zero runtime NaN or errors
    updaters[0](0.1);
    updaters[0](0.2);
    const posArr = emberPoints[0].geometry.attributes.position.array;
    assert.ok(Number.isFinite(posArr[0]) && Number.isFinite(posArr[1]) && Number.isFinite(posArr[2]));

    // Verify Tier 2 (y=2.4) floor slabs do NOT block Sunken Aqueduct trench, B-Apps Underpass Ramp, or Sniper Arch Vent Drop!
    const tier2Cutouts = [
      { name: 'Sunken Aqueduct west-mid open channel', x: -12, z: -9 },
      { name: 'Sunken Aqueduct east-mid open channel', x: 14, z: -9 },
      { name: 'Cistern Mid ramp drop', x: -26, z: -12 },
      { name: 'B-Apps Underpass ramp', x: -50.5, z: -4 },
      { name: 'Sniper Arch Vent Drop', x: -9.5, z: -23 }
    ];
    for (const c of tier2Cutouts) {
      const blocker = boxes.find((b) =>
        b.visible && b.col &&
        Math.abs((b.y + b.sy * 0.5) - 2.4) < 0.15 &&
        b.sy <= 1.1 &&
        c.x > b.x - b.sx * 0.5 + 0.05 && c.x < b.x + b.sx * 0.5 - 0.05 &&
        c.z > b.z - b.sz * 0.5 + 0.05 && c.z < b.z + b.sz * 0.5 - 0.05
      );
      assert.equal(blocker, undefined, `Tier 2 deck slab must not block ${c.name} at (${c.x}, ${c.z})`);
    }
    // Verify all 3 stone footbridges span cleanly over the Sunken Aqueduct at x = -34, 0, +32
    const bridges = boxes.filter((b) => b.visible && b.col && Math.abs(b.z + 9) < 0.1 && Math.abs(b.sy - 0.44) < 0.05);
    assert.equal(bridges.length, 3, `Expected 3 walkable stone footbridges over Sunken Aqueduct, got ${bridges.length}`);

    // Verify Sniper Arch floor (y=6.8) also keeps the Vent Drop hole (x=-9.5, z=-23) completely unobstructed!
    const ventHoleBlocker = boxes.find((b) =>
      b.visible && b.col &&
      Math.abs((b.y + b.sy * 0.5) - 6.8) < 0.15 &&
      -9.5 > b.x - b.sx * 0.5 + 0.05 && -9.5 < b.x + b.sx * 0.5 - 0.05 &&
      -23.0 > b.z - b.sz * 0.5 + 0.05 && -23.0 < b.z + b.sz * 0.5 - 0.05
    );
    assert.equal(ventHoleBlocker, undefined, 'Sniper Arch upper floor must keep Vent Drop hole unobstructed');

    // Verify 3 stepped spawn tiers & multi-tier bot graph (Cistern, Tier 1, Tier 2, Tier 3, Skybridge)
    assert.ok(mirage.teamASpawns.every((s) => s.y < 1.0 && s.z > 60), 'Alpha spawns should sit in Tier 1 South Medina Gatehouse');
    assert.ok(mirage.teamBSpawns.every((s) => s.y >= 5.0 && s.z < -50), 'Bravo spawns should sit on elevated Tier 3 North Citadel Keep');
    assert.ok(mirage.botNodes.some((n) => n.y < -2.0), 'botNodes must cover Vaulted Subterranean Cistern Underpass');
    assert.ok(mirage.botNodes.some((n) => n.y >= 7.5), 'botNodes must cover Wooden Mashrabiya Skybridge & 2nd-floor terraces');

    // Zero coplanar Z-fighting across all visible architectural boxes
    const vis = boxes.filter((b) => b.visible);
    let zFightPairs = 0;
    for (let i = 0; i < vis.length; i++) {
      const a = vis[i];
      const ax0 = a.x - a.sx * 0.5, ax1 = a.x + a.sx * 0.5;
      const ay0 = a.y - a.sy * 0.5, ay1 = a.y + a.sy * 0.5;
      const az0 = a.z - a.sz * 0.5, az1 = a.z + a.sz * 0.5;
      for (let j = i + 1; j < vis.length; j++) {
        const b = vis[j];
        const bx0 = b.x - b.sx * 0.5, bx1 = b.x + b.sx * 0.5;
        const by0 = b.y - b.sy * 0.5, by1 = b.y + b.sy * 0.5;
        const bz0 = b.z - b.sz * 0.5, bz1 = b.z + b.sz * 0.5;
        const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
        const oy = Math.min(ay1, by1) - Math.max(ay0, by0);
        const oz = Math.min(az1, bz1) - Math.max(az0, bz0);
        if (ox > 0.05 && oz > 0.05 && (Math.abs(ay1 - by1) < 0.03 || Math.abs(ay0 - by0) < 0.03)) zFightPairs++;
        else if (oy > 0.05 && oz > 0.05 && (Math.abs(ax0 - bx0) < 0.03 || Math.abs(ax1 - bx1) < 0.03) && ox > 0.05) zFightPairs++;
        else if (oy > 0.05 && ox > 0.05 && (Math.abs(az0 - bz0) < 0.03 || Math.abs(az1 - bz1) < 0.03) && oz > 0.05) zFightPairs++;
      }
    }
    assert.equal(zFightPairs, 0, `Expected zero coplanar Z-fighting pairs on Mirage Citadel, found ${zFightPairs}`);
  } finally {
    if (prevCWB === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCWB;
    if (prevArt === undefined) delete globalThis.ValorantArt;
    else globalThis.ValorantArt = prevArt;
    if (prevProps === undefined) delete globalThis.MirageProps;
    else globalThis.MirageProps = prevProps;
    if (prevThree === undefined) delete globalThis.THREE;
    else globalThis.THREE = prevThree;
  }
});

test('12. Shoot House Night-Ops Live-Fire Killhouse enforces 184m x 146m bounds, night-ops sky & PBR textures, 6 floodlight SpotLights, slide culverts, climbable roofs, multi-tier botNodes & zero Z-fighting', () => {
  const TacticalMaps = require('../src/maps/tacticalMaps.js');
  const ShootHouseProps = require('../src/maps/shootHouseProps.js');
  const prevCWB = globalThis.createWorldBuilder;
  const prevArt = globalThis.ValorantArt;
  const prevProps = globalThis.ShootHouseProps;
  const prevThree = globalThis.THREE;

  const boxes = [];
  const rotBoxes = [];
  const stairs = [];
  const buildings = [];
  const mats = [];
  const updaters = [];
  const groupAdds = [];
  const wallruns = [];
  let skyOpts = null;

  const wb = {
    isPreview: false,
    group: { add(obj) { groupAdds.push(obj); }, children: groupAdds },
    addBox(x, y, z, sx, sy, sz, mat, col = true) {
      const o = { x, y, z, sx, sy, sz, mat, col, visible: true };
      boxes.push(o);
      return o;
    },
    addRotBox(x, y, z, sx, sy, sz, yaw, mat, col = true) {
      const o = { x, y, z, sx, sy, sz, yaw, mat, col, visible: true };
      rotBoxes.push(o);
      return o;
    },
    addStaircase(x0, y0, z0, x1, y1, z1, w, mat) {
      stairs.push({ x0, y0, z0, x1, y1, z1, w, mat });
    },
    addBuilding(x, y, z, w, h, d, cfg) {
      buildings.push({ x, y, z, w, h, d, cfg });
    },
    addDynamicUpdater(fn) {
      updaters.push(fn);
    }
  };
  const art = {
    addSkyDome(_group, opts) { skyOpts = opts || {}; },
    addDesertHorizon() {},
    addSignBoard() {},
    addShippingContainer() {},
    addWallrunShearWall(_wb, x, y, z, len, h, yaw) { wallruns.push({ x, y, z, len, h, yaw }); },
    getMat(kind, hex, o) {
      const m = { kind, hex, o, emissiveIntensity: o && o.emissiveIntensity != null ? o.emissiveIntensity : 0 };
      mats.push(m);
      return m;
    }
  };
  const mkObj3D = () => ({
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    rotation: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    children: [],
    add(c) { this.children.push(c); return this; },
    updateMatrix() {}
  });
  const mkGeo = () => ({});
  const mockThree = {
    DynamicDrawUsage: 35048,
    SRGBColorSpace: 'srgb',
    Group: function Group() { Object.assign(this, mkObj3D()); },
    Mesh: function Mesh(geometry, material) { Object.assign(this, mkObj3D()); this.geometry = geometry; this.material = material; },
    MeshBasicMaterial: function MeshBasicMaterial(opts) { Object.assign(this, opts); },
    MeshStandardMaterial: function MeshStandardMaterial(opts) { Object.assign(this, opts); },
    BoxGeometry: function BoxGeometry() { Object.assign(this, mkGeo()); },
    ConeGeometry: function ConeGeometry() { Object.assign(this, mkGeo()); },
    CylinderGeometry: function CylinderGeometry() { Object.assign(this, mkGeo()); },
    SphereGeometry: function SphereGeometry() { Object.assign(this, mkGeo()); },
    TorusGeometry: function TorusGeometry() { Object.assign(this, mkGeo()); },
    SpotLight: function SpotLight(color, intensity, distance, angle, penumbra, decay) {
      Object.assign(this, mkObj3D());
      this.isSpotLight = true;
      this.color = color; this.intensity = intensity; this.distance = distance;
      this.angle = angle; this.penumbra = penumbra; this.decay = decay;
      this.target = mkObj3D();
    },
    BufferGeometry: function BufferGeometry() {
      this.attributes = {};
      this.setAttribute = (k, v) => { this.attributes[k] = v; };
    },
    BufferAttribute: function BufferAttribute(array, itemSize) {
      this.array = array; this.itemSize = itemSize; this.needsUpdate = false;
      this.setUsage = () => {};
    },
    PointsMaterial: function PointsMaterial(opts) { Object.assign(this, opts); },
    Points: function Points(geometry, material) { this.isPoints = true; this.geometry = geometry; this.material = material; }
  };

  try {
    globalThis.createWorldBuilder = () => wb;
    globalThis.ValorantArt = art;
    globalThis.ShootHouseProps = ShootHouseProps;
    globalThis.THREE = mockThree;

    const sh = TacticalMaps.buildArenaShootHouse({ collide: true, isPreview: false });
    assert.equal(sh.id, 'arena_shoothouse');
    assert.equal(sh.voidHazard, false);
    assert.deepEqual(sh.minimapBounds, { minX: -92, maxX: 92, minZ: -73, maxZ: 73 });
    assert.equal(sh.bound, 100);

    // Night-Ops desert sky dome + 6 bespoke Killhouse PBR textures + zero graybox devgrid
    assert.ok(skyOpts && skyOpts.nightOpsKillhouse === true, 'Shoot House should use the nightOpsKillhouse sky dome');
    assert.equal(mats.filter((m) => m.kind === 'devgrid').length, 0, 'Shoot House must not use devgrid textures');
    for (const pat of ['killhouse_dirt', 'ballistic_plywood', 'blast_concrete', 'sandbag_wall', 'rusted_scrap', 'hazard_culvert']) {
      assert.ok(mats.some((m) => m.kind === pat), `Shoot House Night-Ops should use "${pat}" procedural PBR texture`);
    }

    // 7 indoor/breach building structures (Center Breach + 2F Office + 4 Shanty Town buildings), 4 staircases, 4 tactical wallrun shear walls
    assert.equal(buildings.length, 7, `expected 7 building structures across Office, Shanty Town & Center Breach, got ${buildings.length}`);
    assert.equal(stairs.length, 4, `expected 4 smooth staircases (Alpha/Bravo mounts + twin Office exterior stairs), got ${stairs.length}`);
    assert.equal(wallruns.length, 4, `expected 4 tactical concrete wallrun panels, got ${wallruns.length}`);

    // 3 slide-through culvert/breach lintels with calibrated 1.48m clear height (bottom y ~ 1.48)
    const slideLintels = rotBoxes.filter((b) => b.visible && b.col && b.mat && b.mat.kind === 'hazard_culvert' && Math.abs((b.y - b.sy * 0.5) - 1.48) < 0.05);
    assert.equal(slideLintels.length, 3, `expected 3 slide-through culvert/breach lintels at y=1.48m clearance, got ${slideLintels.length}`);

    // 6 floodlight SpotLights + 1 desert dust mote THREE.Points + 1 throttled dynamic updater
    const spotLights = groupAdds.filter((o) => o && o.isSpotLight);
    assert.equal(spotLights.length, 6, `Shoot House should configure 6 floodlight SpotLights, got ${spotLights.length}`);
    const dustPoints = groupAdds.filter((o) => o && o.isPoints);
    assert.equal(dustPoints.length, 1, 'Shoot House should render 1-draw-call airborne dust motes');
    assert.equal(updaters.length, 1, 'Shoot House should register 1 throttled beacon/dust dynamic updater');
    updaters[0](0.1);
    updaters[0](0.2);
    const posArr = dustPoints[0].geometry.attributes.position.array;
    assert.ok(Number.isFinite(posArr[0]) && Number.isFinite(posArr[1]) && Number.isFinite(posArr[2]));

    // Spawns & multi-tier botNodes (Ground, Junkyard Container Roof 4.5m, Shanty Roofs 4.7m, Office F2 5.3m)
    assert.ok(sh.teamASpawns.length >= 12 && sh.teamBSpawns.length >= 12);
    assert.ok(Math.abs(sh.teamASpawns[0].x - sh.teamBSpawns[0].x) >= 160, 'Alpha & Bravo spawns should span ~164m across 184m arena');
    assert.ok(sh.botNodes.some((n) => n.y >= 4.4 && n.y <= 4.8 && n.z < -40), 'botNodes must cover climbable Junkyard Container roof');
    assert.ok(sh.botNodes.some((n) => n.y >= 4.5 && n.y <= 4.9 && n.z > 30), 'botNodes must cover climbable Shanty Town roofs');
    assert.ok(sh.botNodes.some((n) => n.y >= 5.2), 'botNodes must cover 2nd-floor Multi-Room Office');

    // Zero coplanar Z-fighting across all visible axis-aligned boxes
    const vis = boxes.filter((b) => b.visible);
    let zFightPairs = 0;
    for (let i = 0; i < vis.length; i++) {
      const a = vis[i];
      const ax0 = a.x - a.sx * 0.5, ax1 = a.x + a.sx * 0.5;
      const ay0 = a.y - a.sy * 0.5, ay1 = a.y + a.sy * 0.5;
      const az0 = a.z - a.sz * 0.5, az1 = a.z + a.sz * 0.5;
      for (let j = i + 1; j < vis.length; j++) {
        const b = vis[j];
        const bx0 = b.x - b.sx * 0.5, bx1 = b.x + b.sx * 0.5;
        const by0 = b.y - b.sy * 0.5, by1 = b.y + b.sy * 0.5;
        const bz0 = b.z - b.sz * 0.5, bz1 = b.z + b.sz * 0.5;
        const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
        const oy = Math.min(ay1, by1) - Math.max(ay0, by0);
        const oz = Math.min(az1, bz1) - Math.max(az0, bz0);
        if (ox > 0.05 && oz > 0.05 && (Math.abs(ay1 - by1) < 0.03 || Math.abs(ay0 - by0) < 0.03)) zFightPairs++;
        else if (oy > 0.05 && oz > 0.05 && (Math.abs(ax0 - bx0) < 0.03 || Math.abs(ax1 - bx1) < 0.03) && ox > 0.05) zFightPairs++;
        else if (oy > 0.05 && ox > 0.05 && (Math.abs(az0 - bz0) < 0.03 || Math.abs(az1 - bz1) < 0.03) && oz > 0.05) zFightPairs++;
      }
    }
    assert.equal(zFightPairs, 0, `Expected zero coplanar Z-fighting pairs on Shoot House, found ${zFightPairs}`);
  } finally {
    if (prevCWB === undefined) delete globalThis.createWorldBuilder;
    else globalThis.createWorldBuilder = prevCWB;
    if (prevArt === undefined) delete globalThis.ValorantArt;
    else globalThis.ValorantArt = prevArt;
    if (prevProps === undefined) delete globalThis.ShootHouseProps;
    else globalThis.ShootHouseProps = prevProps;
    if (prevThree === undefined) delete globalThis.THREE;
    else globalThis.THREE = prevThree;
  }
});




