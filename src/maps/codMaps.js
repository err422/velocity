// =====================================================================
// VELOCITY — Iconic Call of Duty Inspired Arena Maps (UMD)
// 1. NUKETOWN (arena_nuketown) — 1950s desert test cul-de-sac:
//    Opposing 2-story Mint-Green & Mustard-Yellow houses with 2nd-floor
//    overlook windows, rear balconies, driveway garages, fenced green
//    backyards, and the center cul-de-sac Tour Bus + Semi-Truck Trailer.
// 2. RUST (arena_rust) — Compact desert oil refinery compound:
//    Climbable 3-tier central oil derrick tower, inclined oil pipe ramp,
//    overhead pipeline, NW Blue container, SE Red double containers,
//    fuel tank pump platforms, and center crawl maintenance shacks.
// =====================================================================
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.CodMapCatalog = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  function makeV3(x, y, z) {
    if (typeof root.V3 === 'function') return root.V3(x, y, z);
    if (root.THREE && typeof root.THREE.Vector3 === 'function') return new root.THREE.Vector3(x, y, z);
    return { x, y, z };
  }

  function makeMat(hex, rough, metal, extra) {
    if (!root.THREE) return null;
    return new root.THREE.MeshStandardMaterial(Object.assign({
      color: hex,
      roughness: rough != null ? rough : 0.78,
      metalness: metal != null ? metal : 0.08
    }, extra || {}));
  }

  function resolveBuilder(wbOrOpts, defaultTheme) {
    if (wbOrOpts && typeof wbOrOpts.addBox === 'function') return wbOrOpts;
    const o = wbOrOpts || {};
    if (typeof root.createWorldBuilder === 'function') {
      return root.createWorldBuilder({
        group: o.group || root.levelGroup,
        collide: o.collide !== false,
        isPreview: !!o.isPreview,
        theme: o.theme || defaultTheme
      });
    }
    throw new Error('createWorldBuilder is not available');
  }

  // Helper to add a rotated box with collision via wb.addRotBox or direct THREE mesh
  function addAngledBox(wb, x, y, z, w, h, d, ry, mat, collide) {
    if (typeof wb.addRotBox === 'function') {
      return wb.addRotBox(x, y, z, w, h, d, 0, ry, 0, mat, collide !== false);
    }
    const m = wb.addBox(x, y, z, w, h, d, mat, collide !== false);
    if (m && m.rotation) m.rotation.y = ry;
    return m;
  }

  // Helper to build a horizontal cylindrical oil tank (for Rust fuel pump platforms)
  function addTankProp(wb, x, y, z, radius, length, rotAxis, mat) {
    if (!root.THREE || !wb || !wb.group) {
      wb.addBox(x, y, z, length, radius * 2, radius * 2, mat, true);
      return;
    }
    const THREE = root.THREE;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 14), mat);
    cyl.position.set(x, y, z);
    if (rotAxis === 'x') cyl.rotation.z = Math.PI * 0.5;
    else if (rotAxis === 'z') cyl.rotation.x = Math.PI * 0.5;
    if (!wb.isPreview) { cyl.castShadow = true; cyl.receiveShadow = true; }
    wb.group.add(cyl);
    // Invisible bounding collider for crisp movement & bullet hit detection
    const sx = rotAxis === 'x' ? length : radius * 1.9;
    const sy = rotAxis === 'y' ? length : radius * 1.9;
    const sz = rotAxis === 'z' ? length : radius * 1.9;
    if (wb.allowCollide && typeof root.registerSolid === 'function') {
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.set(x, y, z);
      wb.group.add(proxy);
      root.registerSolid(proxy);
    }
  }

  // =========================================================================
  // MAP 1: NUKETOWN (arena_nuketown)
  // Layout matched directly to classic cul-de-sac reference:
  // - West Mint-Green 2-story House (x = -24, z = 0) + West fenced green backyard
  // - East Mustard-Yellow 2-story House (x = +24, z = 0) + East fenced green backyard
  // - Center asphalt cul-de-sac street (x = -12..+12) running north-south
  // - Angled White Tour Bus (center-west) + Angled Semi-Truck Trailer (center-east)
  // - Center sedan/jeep on south street, attached garages, sheds, balconies & windows
  // =========================================================================
  function buildArenaNuketown(wbOrOpts) {
    const wb = resolveBuilder(wbOrOpts, 'sandstone');

    const grassMat = makeMat(0x4b6e35, 0.92, 0.02);
    const desertSand = makeMat(0xcbb288, 0.94, 0.02);
    const asphaltMat = makeMat(0x3a3f47, 0.88, 0.05);
    const sidewalkMat = makeMat(0xb8b2a6, 0.86, 0.04);
    const woodFence = makeMat(0x7c5534, 0.88, 0.04);
    const deckWood = makeMat(0x9a6d43, 0.84, 0.05);
    const roofShingle = makeMat(0x4a525c, 0.82, 0.12);
    const mintWall = makeMat(0x88b8a4, 0.78, 0.05);
    const mintTrim = makeMat(0xdde8e2, 0.65, 0.06);
    const yellowWall = makeMat(0xd4ad52, 0.78, 0.05);
    const yellowTrim = makeMat(0xf4ead2, 0.65, 0.06);
    const interiorFloor = makeMat(0xbfa98a, 0.75, 0.05);
    const busWhite = makeMat(0xe5e9ee, 0.52, 0.18);
    const busStripe = makeMat(0x2d6a9f, 0.48, 0.22);
    const truckTrailer = makeMat(0xdcdad2, 0.58, 0.16);
    const truckCab = makeMat(0xc94a38, 0.50, 0.25);
    const darkMetal = makeMat(0x272d36, 0.60, 0.45);
    const shedMat = makeMat(0x6c757d, 0.76, 0.22);
    const sandboxMat = makeMat(0xd9c298, 0.92, 0.02);

    // Outer Mojave desert horizon ground (visual backdrop)
    wb.addBox(0, -1.2, 0, 260, 1.4, 220, desertSand, false);

    // Main playable fenced cul-de-sac lot (116m wide x 82m deep, top y = 0)
    wb.addDeck(0, 0, 0, 116, 82, grassMat);

    // Center Asphalt Cul-de-sac Street & Roundabout Loop
    wb.addBox(0, 0.04, 14, 18, 0.08, 56, asphaltMat, false);
    wb.addBox(0, 0.04, -2, 24, 0.08, 26, asphaltMat, false);
    // Concrete sidewalks & driveways framing both houses
    wb.addBox(-14, 0.06, 6, 4.5, 0.12, 34, sidewalkMat, false);
    wb.addBox(14, 0.06, 6, 4.5, 0.12, 34, sidewalkMat, false);
    wb.addBox(-24, 0.05, 19, 14, 0.10, 14, sidewalkMat, false); // West driveway
    wb.addBox(24, 0.05, 19, 14, 0.10, 14, sidewalkMat, false);  // East driveway
    // North cul-de-sac walkway / sign pad
    wb.addBox(0, 0.06, -24, 14, 0.12, 22, sidewalkMat, false);

    // Perimeter Wooden Privacy Fences + Desert Boundary Walls (cleanly enclosing 116x82 lot)
    wb.addBox(-58, 2.2, 0, 1.2, 4.4, 82, woodFence, true);
    wb.addBox(58, 2.2, 0, 1.2, 4.4, 82, woodFence, true);
    wb.addBox(0, 2.2, -41, 116, 4.4, 1.2, woodFence, true);
    wb.addBox(0, 2.2, 41, 116, 4.4, 1.2, woodFence, true);
    // Iconic Nuketown Welcome Sign Billboard at North Cul-de-Sac edge
    wb.addBox(0, 5.2, -33, 12, 3.2, 0.5, makeMat(0x234e6f, 0.55, 0.12), true);
    wb.addBox(-4.8, 2.0, -33, 0.5, 4.0, 0.5, darkMetal, true);
    wb.addBox(4.8, 2.0, -33, 0.5, 4.0, 0.5, darkMetal, true);

    // Helper: Build a faithful 2-Story Nuketown House with interior staircase,
    // 2nd-floor center-facing snipe window, rear balcony, front/back doors, and side garage!
    function buildNuketownHouse(sideSign, wallMat, trimMat) {
      // sideSign = -1 for West Mint House (faces +X toward center), +1 for East Yellow House (faces -X)
      const hx = sideSign * 26;
      const hz = -2;
      const faceToMid = -sideSign; // +1 for West house, -1 for East house
      const midWallX = hx + faceToMid * 7;
      const yardWallX = hx - faceToMid * 7;

      // Ground floor slab (14m wide x 18m deep)
      wb.addBox(hx, 0.1, hz, 14, 0.2, 18, interiorFloor, true);

      // Ground floor exterior walls (height 4.2m) with wide front & back doorways + side pass-through
      // Center-facing wall (split with 4.2m front door)
      wb.addBox(midWallX, 2.1, hz - 5.5, 0.55, 4.2, 7.0, wallMat, true);
      wb.addBox(midWallX, 2.1, hz + 5.5, 0.55, 4.2, 7.0, wallMat, true);
      wb.addBox(midWallX, 3.7, hz, 0.55, 1.0, 4.0, trimMat, true); // lintel
      // Backyard-facing wall (split with 4.2m patio door)
      wb.addBox(yardWallX, 2.1, hz - 5.5, 0.55, 4.2, 7.0, wallMat, true);
      wb.addBox(yardWallX, 2.1, hz + 5.5, 0.55, 4.2, 7.0, wallMat, true);
      wb.addBox(yardWallX, 3.7, hz, 0.55, 1.0, 4.0, trimMat, true);
      // North wall (solid with window cutout)
      wb.addBox(hx, 0.7, hz - 9, 14, 1.4, 0.55, wallMat, true);
      wb.addBox(hx - 4.5, 2.8, hz - 9, 5, 2.8, 0.55, wallMat, true);
      wb.addBox(hx + 4.5, 2.8, hz - 9, 5, 2.8, 0.55, wallMat, true);
      wb.addBox(hx, 3.8, hz - 9, 4, 0.8, 0.55, wallMat, true);
      // South wall (connects to garage corridor with wide interior doorway)
      wb.addBox(hx - 4.2, 2.1, hz + 9, 5.6, 4.2, 0.55, wallMat, true);
      wb.addBox(hx + 4.2, 2.1, hz + 9, 5.6, 4.2, 0.55, wallMat, true);
      wb.addBox(hx, 3.7, hz + 9, 3.0, 1.0, 0.55, trimMat, true);

      // Interior kitchen/living room cover island on ground floor
      wb.addBox(hx + faceToMid * 1.5, 0.65, hz - 3.2, 3.2, 1.3, 1.5, trimMat, true);

      // 2nd Floor Slab (top y = 4.4m), leaving stairwell opening on North-Yard side
      wb.addThinDeck(hx + faceToMid * 2.2, 4.4, hz, 9.6, 18, interiorFloor, 0.45);
      wb.addThinDeck(hx - faceToMid * 4.8, 4.4, hz + 3.2, 4.6, 11.4, interiorFloor, 0.45);

      // Walkable Interior Staircase ascending from ground floor up to 2nd floor landing
      wb.addStaircase(hx - faceToMid * 4.6, 0.15, hz - 7.8, hx - faceToMid * 4.6, 4.4, hz - 2.2, 3.2, 11, deckWood);

      // 2nd Floor Walls (y = 4.4 .. 8.2m) with the FAMOUS center-facing Sniper Overlook Window!
      // Mid-facing wall: huge panoramic sniper window (y = 5.45 .. 7.55, width 7.4m)
      wb.addBox(midWallX, 4.95, hz, 0.55, 1.1, 18, wallMat, true); // chest-high sniper sill
      wb.addBox(midWallX, 6.8, hz - 6.6, 0.55, 2.8, 4.8, wallMat, true);
      wb.addBox(midWallX, 6.8, hz + 6.6, 0.55, 2.8, 4.8, wallMat, true);
      wb.addBox(midWallX, 7.9, hz, 0.55, 0.7, 18, trimMat, true);
      // Backyard-facing 2nd floor wall: open doorway out to the Rear Balcony!
      wb.addBox(yardWallX, 6.3, hz - 5.6, 0.55, 3.8, 6.8, wallMat, true);
      wb.addBox(yardWallX, 6.3, hz + 5.6, 0.55, 3.8, 6.8, wallMat, true);
      wb.addBox(yardWallX, 7.85, hz, 0.55, 0.7, 4.4, trimMat, true);
      // 2nd floor North & South end walls
      wb.addBox(hx, 6.3, hz - 9, 14, 3.8, 0.55, wallMat, true);
      wb.addBox(hx, 6.3, hz + 9, 14, 3.8, 0.55, wallMat, true);

      // Roof Slab + Overhang Trim (climbable via grapple/wallrun!)
      wb.addThinDeck(hx, 8.6, hz, 15.6, 19.6, roofShingle, 0.55);
      wb.addBox(hx, 9.15, hz, 10.5, 0.9, 15.0, roofShingle, true);

      // Rear Upper Balcony (overlooking the backyard spawn, with crouch-height railing!)
      const balX = yardWallX - faceToMid * 2.6;
      wb.addThinDeck(balX, 4.35, hz + 1.5, 5.0, 12.5, deckWood, 0.35);
      wb.addBox(balX - faceToMid * 2.35, 4.95, hz + 1.5, 0.25, 1.05, 12.5, trimMat, true);
      wb.addBox(balX, 4.95, hz + 7.6, 5.0, 1.05, 0.25, trimMat, true);
      // Backyard Wooden Ground Deck directly under balcony
      wb.addBox(balX - faceToMid * 0.6, 0.16, hz + 1.5, 6.4, 0.32, 13.5, deckWood, true);
      // Exterior Backyard Staircase up to Balcony (fast CoD flank route!)
      wb.addStaircase(balX, 0.2, hz - 8.2, balX, 4.35, hz - 4.4, 2.8, 9, deckWood);

      // Attached Side Garage on South Side (open-ended drive-through flank lane!)
      const gx = hx + faceToMid * 1.0;
      const gz = hz + 14.5;
      wb.addThinDeck(gx, 4.2, gz, 11.5, 10.8, roofShingle, 0.45);
      // Garage East/West openings stay open so players sprint & slide straight through!
      wb.addBox(gx, 2.1, gz + 5.2, 11.5, 4.2, 0.55, wallMat, true); // South outer garage wall
      wb.addBox(gx + faceToMid * 5.4, 3.7, gz, 0.55, 1.0, 10.4, trimMat, true); // Front garage door header
      // Parked car hood / workbench cover inside garage
      wb.addBox(gx - faceToMid * 1.4, 0.72, gz + 1.8, 4.2, 1.44, 2.2, darkMetal, true);

      // Backyard Shed & Sandbox / Fence Cover Props (from reference top-down)
      const ydX = sideSign * 44;
      wb.addBox(ydX, 1.6, -16, 5.2, 3.2, 6.0, shedMat, true);      // North backyard storage shed
      wb.addBox(ydX + sideSign * 4, 0.2, 10, 6.5, 0.4, 6.5, sandboxMat, true); // Sandbox / patio pad
      wb.addBox(ydX - sideSign * 4, 1.05, 14, 1.6, 2.1, 7.0, woodFence, true); // Backyard privacy screen
      wb.addBox(sideSign * 36, 0.85, -24, 5.0, 1.7, 2.2, woodFence, true);     // North side-yard flank cover
      wb.addCrateCluster(ydX, 0, -4, 1.0);
    }

    // Build Both Opposing Iconic Houses!
    buildNuketownHouse(-1, mintWall, mintTrim);     // West Mint-Green House
    buildNuketownHouse(1, yellowWall, yellowTrim);  // East Mustard-Yellow House

    // =========================================================================
    // CENTER CUL-DE-SAC LANDMARK VEHICLES (EXACT REFERENCE POSITIONS)
    // =========================================================================
    // 1. Center-West Angled White Tour / School Bus (x = -4.2, z = +7.5, angled slightly)
    addAngledBox(wb, -4.2, 1.55, 7.8, 3.4, 3.1, 13.8, -0.14, busWhite, true);
    addAngledBox(wb, -4.2, 1.65, 7.8, 3.52, 0.55, 13.9, -0.14, busStripe, false);
    addAngledBox(wb, -4.2, 3.22, 7.8, 3.1, 0.24, 12.6, -0.14, darkMetal, true); // climbable bus roof

    // 2. Center-East Angled Semi-Truck Moving Trailer + Red Cab (x = +4.6, z = -3.8)
    addAngledBox(wb, 4.6, 1.85, -4.8, 3.6, 3.7, 13.2, -0.16, truckTrailer, true);
    addAngledBox(wb, 5.8, 1.45, 3.2, 3.2, 2.9, 3.6, -0.16, truckCab, true);
    // Walk-up crate stack behind truck so players can vault onto trailer roof
    wb.addBox(3.4, 0.7, -12.8, 2.4, 1.4, 2.4, deckWood, true);
    wb.addBox(3.8, 1.6, -11.4, 2.2, 1.6, 2.0, deckWood, true);

    // 3. South Street Sedan / Jeep Cover (x = 0, z = +24.5)
    wb.addBox(0, 0.8, 24.5, 4.8, 1.6, 2.4, makeMat(0x5b7a5a, 0.58, 0.25), true);
    wb.addBox(0, 1.75, 24.5, 2.4, 0.75, 2.1, darkMetal, true);

    // 4. North Cul-de-sac Car & Side-Lane B-Domination-style Low Wall Cover
    addAngledBox(wb, -1.8, 0.78, -19.5, 2.3, 1.56, 4.6, 0.28, makeMat(0x8c9aa8, 0.55, 0.28), true);
    wb.addBox(0, 0.65, -8.5, 3.4, 1.3, 1.4, sidewalkMat, true); // Mid flower-bed / planter headglitch

    // Side-yard flank lanes (North & South lanes connecting backyards around the houses)
    wb.addBox(-24, 1.25, -24, 9.0, 2.5, 0.6, woodFence, true);
    wb.addBox(24, 1.25, -24, 9.0, 2.5, 0.6, woodFence, true);
    wb.addBox(-16, 0.75, 30, 4.0, 1.5, 1.8, woodFence, true);
    wb.addBox(16, 0.75, 30, 4.0, 1.5, 1.8, woodFence, true);

    // VELOCITY Movement accents (subtle wallrun pads on backyard fences for fast vertical entries)
    if (typeof wb.addWallrunPanel === 'function') {
      wb.addWallrunPanel(-16.5, 3.2, -19.5, 0.35, 3.4, 9.5, 'x');
      wb.addWallrunPanel(16.5, 3.2, -19.5, 0.35, 3.4, 9.5, 'x');
    }

    // Surrounding desert hills & test-site observation backdrop
    if (typeof wb.addBackdropPeak === 'function') {
      wb.addBackdropPeak(-95, -75, 34, 24);
      wb.addBackdropPeak(95, -78, 38, 28);
      wb.addBackdropPeak(-92, 78, 32, 22);
      wb.addBackdropPeak(98, 74, 36, 26);
    }

    const alphaSpawns = [
      { x: -46, y: 0.2, z: -8,  yaw: -Math.PI * 0.5 },
      { x: -48, y: 0.2, z: 6,   yaw: -Math.PI * 0.5 },
      { x: -42, y: 0.2, z: 22,  yaw: -Math.PI * 0.45 },
      { x: -42, y: 0.2, z: -26, yaw: -Math.PI * 0.55 },
      { x: -50, y: 0.2, z: 16,  yaw: -Math.PI * 0.5 }
    ];
    const bravoSpawns = [
      { x: 46, y: 0.2, z: -8,   yaw: Math.PI * 0.5 },
      { x: 48, y: 0.2, z: 6,    yaw: Math.PI * 0.5 },
      { x: 42, y: 0.2, z: 22,   yaw: Math.PI * 0.45 },
      { x: 42, y: 0.2, z: -26,  yaw: Math.PI * 0.55 },
      { x: 50, y: 0.2, z: 16,   yaw: Math.PI * 0.5 }
    ];
    const allSpawns = [
      alphaSpawns[0], bravoSpawns[0],
      alphaSpawns[1], bravoSpawns[1],
      alphaSpawns[2], bravoSpawns[2],
      alphaSpawns[3], bravoSpawns[3],
      alphaSpawns[4], bravoSpawns[4]
    ];

    return {
      id: 'arena_nuketown',
      name: 'Nuketown',
      theme: 'sandstone',
      isArena: true,
      course: null,
      bound: 66,
      killY: -18,
      spawn: makeV3(alphaSpawns[0].x, alphaSpawns[0].y, alphaSpawns[0].z),
      yaw: alphaSpawns[0].yaw,
      spawns: allSpawns,
      arenaSpawns: allSpawns,
      tdmSpawns: { alpha: alphaSpawns, bravo: bravoSpawns },
      radarZones: [
        { x: -26, z: -2, w: 14, d: 18, color: 'rgba(136,184,164,0.45)' },
        { x: 26, z: -2, w: 14, d: 18, color: 'rgba(212,173,82,0.45)' },
        { x: -4.2, z: 7.8, w: 3.4, d: 13.8, color: 'rgba(229,233,238,0.65)' },
        { x: 4.6, z: -4.8, w: 3.6, d: 13.2, color: 'rgba(220,218,210,0.65)' }
      ],
      previewWaypoints: [
        [-48, 22, 34], [48, 22, 34], [48, 20, -34], [-48, 20, -34]
      ]
    };
  }

  // =========================================================================
  // MAP 2: RUST (arena_rust)
  // Layout matched directly to uploaded isometric CoD:MW Rust blueprint:
  // - Compact 88m x 88m desert oil refinery compound
  // - Central 3-Tier Climbable Oil Derrick Tower + Top Sniper Crow's Nest
  // - Iconic Inclined Tan Oil-Pipe Ramp ascending SW ground -> Mid-Tower
  // - Elevated Overhead Pipeline sweeping North Tower -> NE -> East Flank
  // - NW Blue Pass-Through Container, SE Red Double Containers, East Teal Container
  // - SW & South Red-Trim Fuel Tank Pump Platforms + Center Crawl Shacks
  // =========================================================================
  function buildArenaRust(wbOrOpts) {
    const wb = resolveBuilder(wbOrOpts, 'canyon');

    const dustGround = makeMat(0xb89c72, 0.94, 0.03);
    const oilDirt = makeMat(0x8e7756, 0.96, 0.04);
    const rustSteel = makeMat(0x4b433b, 0.68, 0.48);
    const towerDeck = makeMat(0x5c554c, 0.72, 0.42);
    const towerWhite = makeMat(0xdcd8cf, 0.62, 0.16);
    const pipeTan = makeMat(0xb59564, 0.62, 0.34);
    const redBase = makeMat(0x9b2c2c, 0.72, 0.18);
    const yellowStripe = makeMat(0xd99b26, 0.58, 0.24);
    const whiteTank = makeMat(0xe2e5e9, 0.48, 0.28);
    const blueContainer = makeMat(0x4c7ba8, 0.68, 0.32);
    const redContainer = makeMat(0x99332e, 0.68, 0.32);
    const tealContainer = makeMat(0x6b9099, 0.68, 0.32);
    const concreteMat = makeMat(0x7c7870, 0.84, 0.08);
    const fenceMat = makeMat(0x5a5042, 0.78, 0.35);

    // Outer desert oilfield horizon floor
    wb.addBox(0, -1.2, 0, 260, 1.4, 260, dustGround, false);

    // Main playable 88m x 88m Rust Compound Floor (top y = 0)
    wb.addDeck(0, 0, 0, 88, 88, dustGround);
    // Darkened industrial oil-pad under central derrick & lanes
    wb.addBox(0, 0.04, 0, 32, 0.08, 32, oilDirt, false);

    // Perimeter Refinery Compound Wall / Industrial Fencing (88x88)
    wb.addBox(0, 2.8, -44, 88, 5.6, 1.4, fenceMat, true);
    wb.addBox(0, 2.8, 44, 88, 5.6, 1.4, fenceMat, true);
    wb.addBox(-44, 2.8, 0, 1.4, 5.6, 88, fenceMat, true);
    wb.addBox(44, 2.8, 0, 1.4, 5.6, 88, fenceMat, true);

    // =========================================================================
    // CENTRAL 3-TIER OIL DERRICK TOWER (DEAD CENTER x=0, z=0)
    // =========================================================================
    // 4 Heavy Corner Steel Columns rising 16m
    for (const sx of [-4.6, 4.6]) {
      for (const sz of [-4.6, 4.6]) {
        wb.addBox(sx, 7.8, sz, 0.75, 15.6, 0.75, rustSteel, true);
      }
    }
    // Tier 1 Lower Platform (y = 3.8m) — open walk-under beneath!
    wb.addThinDeck(0, 3.8, 0, 11.4, 11.4, towerDeck, 0.42);
    wb.addBox(0, 4.35, -5.6, 7.2, 1.1, 0.25, rustSteel, true);
    wb.addBox(5.6, 4.35, 0, 0.25, 1.1, 7.2, rustSteel, true);

    // Tier 2 Mid Control Catwalk (y = 7.8m) — main sniper/power hub!
    wb.addThinDeck(0, 7.8, 0, 10.2, 10.2, towerDeck, 0.42);
    // Iconic White Hazard-Logo Panel Cladding on Mid-Upper Tower
    wb.addBox(-5.0, 9.6, 0, 0.35, 3.4, 5.6, towerWhite, true);
    wb.addBox(0, 9.6, -5.0, 5.6, 3.4, 0.35, towerWhite, true);
    wb.addBox(-5.2, 9.6, 0, 0.12, 1.6, 1.6, redBase, false); // Red flame-emblem marker
    wb.addBox(0, 8.35, 5.0, 6.2, 1.0, 0.25, rustSteel, true);

    // Tier 3 Top Crow's Nest Sniper Deck (y = 12.2m) + Exhaust Stack
    wb.addThinDeck(0, 12.2, 0, 7.4, 7.4, towerDeck, 0.42);
    wb.addBox(0, 12.8, -3.6, 7.4, 1.05, 0.25, rustSteel, true);
    wb.addBox(0, 12.8, 3.6, 7.4, 1.05, 0.25, rustSteel, true);
    wb.addBox(-3.6, 12.8, 0, 0.25, 1.05, 5.0, rustSteel, true);
    // Central Oil Derrick Exhaust Chimney rising above top deck
    addTankProp(wb, 0, 15.8, -1.8, 0.75, 6.8, 'y', rustSteel);

    // ICONIC INCLINED OIL-PIPE RAMP (SW ground -> Tier 2 Mid-Tower, matching blueprint!)
    if (typeof wb.addRamp === 'function') {
      wb.addRamp([-16.5, 0.1, 16.5], [-4.8, 7.85, 3.8], 2.5, pipeTan, 1.1);
    } else {
      wb.addStaircase(-16.5, 0.1, 16.5, -4.8, 7.85, 3.8, 2.5, 16, pipeTan);
    }

    // Climbable Industrial Staircases up the Tower (Ground -> Tier 1 -> Tier 2 -> Tier 3)
    wb.addStaircase(7.4, 0.1, -6.5, 7.4, 3.85, 3.5, 2.6, 10, rustSteel);   // East Ground -> Tier 1
    wb.addStaircase(6.8, 3.85, 4.8, 0.5, 7.85, 6.8, 2.4, 10, rustSteel);   // SE Tier 1 -> Tier 2
    wb.addStaircase(4.6, 7.85, -3.2, 4.6, 12.25, 3.2, 2.2, 11, rustSteel); // East Tier 2 -> Top Crow's Nest

    // Secondary East Tower Sub-Deck (blueprint shows tiered scaffolding on East/SE of tower)
    wb.addThinDeck(8.8, 4.6, 5.6, 6.2, 6.2, towerDeck, 0.4);
    wb.addBox(6.0, 2.3, 8.4, 0.5, 4.6, 0.5, rustSteel, true);
    wb.addBox(11.6, 2.3, 8.4, 0.5, 4.6, 0.5, rustSteel, true);
    wb.addBox(11.6, 2.3, 2.8, 0.5, 4.6, 0.5, rustSteel, true);

    // =========================================================================
    // ICONIC OVERHEAD INDUSTRIAL PIPELINE (North Tower -> NE Corner -> East Ground)
    // =========================================================================
    addAngledBox(wb, 8, 9.2, -16, 24, 2.4, 2.4, -0.35, pipeTan, true);
    addAngledBox(wb, 21, 7.8, -6, 22, 2.4, 2.4, 0.92, pipeTan, true);
    // Support stilts under overhead pipe
    wb.addBox(14, 4.2, -13, 0.7, 8.4, 0.7, rustSteel, true);
    wb.addBox(23, 3.6, -4, 0.7, 7.2, 0.7, rustSteel, true);
    // Lower branch pipe curving out from East mid-tower toward East yard
    addAngledBox(wb, 14, 5.6, 2.5, 16, 1.9, 1.9, 0.35, pipeTan, true);

    // =========================================================================
    // CENTER CRAWL / MAINTENANCE SHACKS (South-West Base of Tower)
    // =========================================================================
    // Low roofed booths players can slide through or climb on top of
    wb.addThinDeck(-6.5, 2.8, 10.5, 8.5, 6.2, concreteMat, 0.35);
    wb.addBox(-10.5, 1.4, 10.5, 0.45, 2.8, 6.2, concreteMat, true);
    wb.addBox(-6.5, 1.4, 13.4, 4.5, 2.8, 0.45, redBase, true);
    wb.addThinDeck(2.5, 2.8, 11.2, 6.2, 5.4, concreteMat, 0.35);
    wb.addBox(5.4, 1.4, 11.2, 0.45, 2.8, 5.4, concreteMat, true);

    // =========================================================================
    // FOUR CORNER LANDMARKS (EXACT BLUEPRINT QUADRANT LAYOUT)
    // =========================================================================
    // 1. NORTH-WEST BLUE PASS-THROUGH SHIPPING CONTAINER (x = -24, z = -22)
    wb.addThinDeck(-24, 3.6, -22, 11.5, 6.4, blueContainer, 0.35);
    wb.addBox(-24, 1.8, -25.1, 11.5, 3.6, 0.35, blueContainer, true);
    wb.addBox(-24, 1.8, -18.9, 11.5, 3.6, 0.35, blueContainer, true);
    // Center divider pillar inside double-wide blue shelter
    wb.addBox(-24, 1.8, -22, 10.5, 3.6, 0.25, rustSteel, true);

    // 2. NORTH PUMP HOUSE / GENERATOR SHACK (x = -6, z = -27)
    wb.addBox(-6, 2.4, -27, 8.2, 4.8, 7.4, concreteMat, true);
    wb.addBox(-6, 5.1, -27, 8.6, 0.5, 7.8, rustSteel, true);
    wb.addCrateCluster(-15, 0, -20, 0.9);

    // 3. SOUTH-WEST FUEL TANK PUMP PLATFORM (x = -26, z = +20)
    wb.addBox(-26, 1.2, 20, 13.5, 2.4, 9.6, redBase, true);
    wb.addBox(-26, 2.45, 20, 13.7, 0.32, 9.8, yellowStripe, true);
    addTankProp(wb, -28.5, 4.1, 18.2, 1.55, 6.8, 'x', whiteTank);
    addTankProp(wb, -23.5, 3.4, 22.4, 0.95, 5.4, 'x', whiteTank);
    // West flank white vertical container near SW corner
    wb.addBox(-34, 1.75, 4, 3.8, 3.5, 9.5, towerWhite, true);

    // 4. SOUTH CENTRAL FUEL TANK PUMP PLATFORM (x = -4, z = +30)
    wb.addBox(-4, 1.2, 30, 12.0, 2.4, 10.0, redBase, true);
    wb.addBox(-4, 2.45, 30, 12.2, 0.32, 10.2, yellowStripe, true);
    addTankProp(wb, -6.5, 3.8, 30, 1.35, 3.0, 'y', concreteMat);
    addTankProp(wb, -1.5, 3.8, 30, 1.35, 3.0, 'y', concreteMat);
    addTankProp(wb, -8.5, 3.2, 27.5, 0.75, 3.8, 'x', whiteTank);
    // Sideways grey oil drum tank between South platform and Red Containers
    addTankProp(wb, 12, 1.65, 26, 1.55, 7.2, 'x', concreteMat);

    // 5. SOUTH-EAST RED DOUBLE PASS-THROUGH CONTAINERS (x = +25, z = +20)
    wb.addThinDeck(25, 3.5, 20, 11.2, 7.6, redContainer, 0.35);
    wb.addBox(25, 1.75, 23.7, 11.2, 3.5, 0.35, redContainer, true);
    wb.addBox(25, 1.75, 16.3, 11.2, 3.5, 0.35, redContainer, true);
    wb.addBox(25, 1.75, 20, 10.4, 3.5, 0.25, rustSteel, true);

    // 6. EAST TEAL SHIPPING CONTAINER + OFFICE SHED (x = +26, z = -4)
    wb.addBox(26, 1.75, -2, 10.2, 3.5, 4.2, tealContainer, true);
    wb.addBox(28, 1.5, -8.5, 7.2, 3.0, 5.2, concreteMat, true);

    // Tactical L-barriers, sandbags & crates around perimeter lanes
    wb.addBox(-17, 0.85, 2, 1.4, 1.7, 5.2, concreteMat, true);
    wb.addBox(-29, 0.85, -8, 4.2, 1.7, 1.4, concreteMat, true);
    wb.addBox(12, 0.85, 16, 4.4, 1.7, 1.4, concreteMat, true);
    wb.addCrateCluster(18, 0, -22, 1.0);
    wb.addCrateCluster(34, 0, 10, 0.9);

    // VELOCITY Wallrun strips on container outer walls for vertical flair
    if (typeof wb.addWallrunPanel === 'function') {
      wb.addWallrunPanel(-24, 2.2, -18.6, 10.2, 3.0, 0.3, 'z');
      wb.addWallrunPanel(25, 2.2, 16.0, 10.2, 3.0, 0.3, 'z');
    }

    // Desert refinery horizon mesas
    if (typeof wb.addBackdropPeak === 'function') {
      wb.addBackdropPeak(-88, -82, 30, 20);
      wb.addBackdropPeak(92, -84, 34, 24);
      wb.addBackdropPeak(-90, 86, 28, 18);
      wb.addBackdropPeak(88, 84, 32, 22);
    }

    // Corner-anchored CoD spawn clusters for classic Rust spawn-flipping
    const alphaSpawns = [
      { x: -36, y: 0.2, z: -36, yaw: -Math.PI * 0.75 },
      { x: -37, y: 0.2, z: -18, yaw: -Math.PI * 0.55 },
      { x: -20, y: 0.2, z: -36, yaw: Math.PI * 0.95 },
      { x: -36, y: 0.2, z: 34,  yaw: -Math.PI * 0.25 },
      { x: -16, y: 0.2, z: 37,  yaw: -Math.PI * 0.1 }
    ];
    const bravoSpawns = [
      { x: 36, y: 0.2, z: 36,   yaw: Math.PI * 0.25 },
      { x: 37, y: 0.2, z: 14,   yaw: Math.PI * 0.45 },
      { x: 18, y: 0.2, z: 36,   yaw: Math.PI * 0.1 },
      { x: 36, y: 0.2, z: -34,  yaw: Math.PI * 0.75 },
      { x: 18, y: 0.2, z: -36,  yaw: Math.PI * 0.9 }
    ];
    const allSpawns = [
      alphaSpawns[0], bravoSpawns[0],
      alphaSpawns[1], bravoSpawns[1],
      alphaSpawns[2], bravoSpawns[2],
      alphaSpawns[3], bravoSpawns[3],
      alphaSpawns[4], bravoSpawns[4]
    ];

    return {
      id: 'arena_rust',
      name: 'Rust',
      theme: 'canyon',
      isArena: true,
      course: null,
      bound: 52,
      killY: -18,
      spawn: makeV3(alphaSpawns[0].x, alphaSpawns[0].y, alphaSpawns[0].z),
      yaw: alphaSpawns[0].yaw,
      spawns: allSpawns,
      arenaSpawns: allSpawns,
      tdmSpawns: { alpha: alphaSpawns, bravo: bravoSpawns },
      radarZones: [
        { x: 0, z: 0, w: 11.4, d: 11.4, color: 'rgba(217,155,38,0.62)' },
        { x: -24, z: -22, w: 11.5, d: 6.4, color: 'rgba(76,123,168,0.58)' },
        { x: 25, z: 20, w: 11.2, d: 7.6, color: 'rgba(153,51,46,0.58)' },
        { x: -26, z: 20, w: 13.5, d: 9.6, color: 'rgba(180,90,70,0.48)' },
        { x: -4, z: 30, w: 12.0, d: 10.0, color: 'rgba(180,90,70,0.48)' },
        { x: 26, z: -2, w: 10.2, d: 4.2, color: 'rgba(107,144,153,0.55)' }
      ],
      previewWaypoints: [
        [-40, 20, 40], [40, 20, 40], [40, 22, -40], [-40, 22, -40]
      ]
    };
  }

  const COD_MAPS = Object.freeze([
    {
      id: 'arena_nuketown',
      name: 'Nuketown',
      shortName: 'NUKETOWN',
      archetype: 'Classic CoD Cul-de-Sac',
      pacing: 'Fast / 3-Lane Chaos',
      pacingKey: 'fast',
      theme: 'sandstone',
      tagline: 'Opposing 2-story Mint & Yellow houses, center bus & semi-trailer choke, and relentless spawn-flip action.',
      description: 'Iconic 1950s desert test-site cul-de-sac built for nonstop Team Deathmatch and FFA firefights. Hold the 2nd-floor window snipe lanes, breach through the side garages, or battle around the angled tour bus and moving trailer in mid.',
      features: ['2-Story Overlook Houses', 'Center Bus & Trailer', 'Fenced Backyards', 'CoD Spawn-Flip Flow'],
      voidHazard: false,
      build: buildArenaNuketown
    },
    {
      id: 'arena_rust',
      name: 'Rust',
      shortName: 'RUST',
      archetype: 'Desert Oil Refinery',
      pacing: 'CQB / Vertical King-of-the-Hill',
      pacingKey: 'intense',
      theme: 'canyon',
      tagline: 'Compact 88m oilfield arena anchored by a climbable 3-tier central derrick, pipe ramp, and container flanks.',
      description: 'Relentless close-quarters desert oil yard centered on the towering 3-level steel derrick. Race up the inclined oil pipe ramp to claim the top crow’s nest, weave through the Blue and Red shipping containers, or chain wallruns across the overhead pipeline.',
      features: ['3-Tier Oil Derrick', 'Inclined Pipe Ramp', 'Blue & Red Containers', 'Fuel Pump Platforms'],
      voidHazard: false,
      build: buildArenaRust
    }
  ]);

  const COD_MAP_IDS = Object.freeze(COD_MAPS.map((m) => m.id));
  const COD_BY_ID = Object.create(null);
  for (const m of COD_MAPS) COD_BY_ID[m.id] = m;

  return {
    COD_MAPS,
    COD_MAP_IDS,
    COD_BY_ID,
    buildArenaNuketown,
    buildArenaRust
  };
});
