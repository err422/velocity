// Modular Nighttime Arab Bazaar & Stepped Citadel props, landmarks, and subterranean Cistern builders
// for the 185m x 165m Mirage Citadel overhaul (arena_mirage).
// Uses shared cached materials (auto-Lambert on low-end GPUs), bottom-grounded geometry,
// visual-only draped canopies (collide: false), and zero-gap sloped Underpass walls.
(function (root) {
  'use strict';

  function getTHREE() {
    return root.THREE || (typeof THREE !== 'undefined' ? THREE : null);
  }

  // Invisible solid collision proxy (detached from GPU render graph by optimizeStaticLevelMeshes -> 0 draw calls!)
  function makeProxyHelper(wb, T, fallbackMat) {
    const invisibleMat = T
      ? new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })
      : fallbackMat;
    if (invisibleMat && T) invisibleMat.visible = false;
    return function addProxy(x, y, z, sx, sy, sz, yaw) {
      const m = yaw
        ? wb.addRotBox(x, y, z, sx, sy, sz, yaw, invisibleMat, true)
        : wb.addBox(x, y, z, sx, sy, sz, invisibleMat, true);
      if (m && m.visible !== undefined) m.visible = false;
      return m;
    };
  }

  // Exact terrace elevation lookup across the 3 gently stepped tiers rising South (+Z) -> North (-Z)
  function getTerraceY(z) {
    if (z >= 42) return 0.0;
    if (z > 26) return ((42 - z) / 16) * 2.4;
    if (z >= -44) return 2.4;
    if (z > -54) return 2.4 + ((-44 - z) / 10) * 2.6;
    return 5.0;
  }

  // Helper: place local box/cylinder inside a positioned, yaw-rotated visual group
  function addLocalMesh(parent, geo, mat, lx, ly, lz, rx, ry, rz) {
    const T = getTHREE();
    if (!T) return null;
    const m = new T.Mesh(geo, mat);
    m.position.set(lx, ly, lz);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    parent.add(m);
    return m;
  }

  // =========================================================================
  // 1. GRAND HORSESHOE-ARCH MEDINA GATEHOUSE (South Alpha Spawn · z = +76..+82)
  // =========================================================================
  function buildMedinaGatehouse(wb, mats) {
    const T = getTHREE();
    // Monumental twin sandstone flanking gate towers + grand central horseshoe portal + crenelations
    // Left & Right Bastion Towers (solid, flanking Alpha spawn courtyard at z = +78)
    wb.addBox(-24, 6.2, 78.5, 12, 12.4, 8.0, mats.sandstoneWall, true);
    wb.addBox(24, 6.2, 78.5, 12, 12.4, 8.0, mats.sandstoneWall, true);
    // Cobalt zellige tile upper bands & amber lantern niches on both gate towers
    wb.addBox(-24, 10.6, 74.3, 10.6, 1.4, 0.4, mats.zelligeCobalt, false);
    wb.addBox(24, 10.6, 74.3, 10.6, 1.4, 0.4, mats.zelligeCobalt, false);
    wb.addBox(-24, 12.6, 78.5, 12.6, 0.7, 8.6, mats.darkStone, false);
    wb.addBox(24, 12.6, 78.5, 12.6, 0.7, 8.6, mats.darkStone, false);

    // Grand upper bridge & lintel spanning between the twin gate towers (y = 7.4..11.2, full walk clearance below!)
    wb.addBox(0, 9.2, 78.5, 36.4, 3.6, 6.8, mats.plasterOchre, true);
    wb.addBox(0, 10.4, 74.9, 34.0, 1.2, 0.4, mats.zelligeTurquoise, false);
    // Stepped Arabian merlon battlements crowning the gatehouse
    for (let mx = -28; mx <= 28; mx += 4.0) {
      wb.addBox(mx, 11.6, 75.5, 1.6, 1.4, 0.9, mats.sandstoneWall, false);
      wb.addBox(mx, 11.6, 81.5, 1.6, 1.4, 0.9, mats.sandstoneWall, false);
    }

    // Center dividing stone pier creating twin majestic horseshoe arch portals into the bazaar
    wb.addBox(0, 3.7, 78.5, 4.4, 7.4, 6.8, mats.darkStone, true);
    wb.addBox(0, 5.2, 74.9, 2.2, 2.6, 0.35, mats.lanternGlow, false);

    // Sculpted horseshoe arch spandrels + warm hanging gate lanterns
    if (T && wb.group) {
      const archGeo = new T.TorusGeometry(6.2, 0.75, 6, 14, Math.PI);
      for (const ax of [-10.0, 10.0]) {
        const arch = new T.Mesh(archGeo, mats.zelligeCobalt);
        arch.position.set(ax, 4.6, 75.1);
        arch.scale.set(1.0, 0.62, 1.0);
        arch.matrixAutoUpdate = false;
        arch.updateMatrix();
        wb.group.add(arch);

        // Oversized pierced brass gate lantern hanging from each arch apex
        const lGrp = new T.Group();
        lGrp.position.set(ax, 6.4, 75.2);
        addLocalMesh(lGrp, new T.CylinderGeometry(0.05, 0.05, 1.6, 6), mats.brass, 0, 0.8, 0);
        addLocalMesh(lGrp, new T.CylinderGeometry(0.45, 0.32, 1.1, 6), mats.lanternGlow, 0, 0, 0);
        addLocalMesh(lGrp, new T.ConeGeometry(0.55, 0.45, 6), mats.brass, 0, 0.72, 0);
        addLocalMesh(lGrp, new T.ConeGeometry(0.36, 0.35, 6), mats.brass, 0, -0.72, 0, Math.PI, 0, 0);
        wb.group.add(lGrp);
      }
      // Illuminated arched window niches on both gate towers
      for (const tx of [-24, 24]) {
        wb.addBox(tx, 6.6, 74.3, 2.4, 3.6, 0.25, mats.windowWarm, false);
        wb.addBox(tx, 6.6, 74.15, 2.8, 0.28, 0.3, mats.brass, false);
      }
    }
  }

  // =========================================================================
  // 2. ILLUMINATED TWIN MINARETS FRAMING NORTH CITADEL SKYLINE (z = -88)
  // =========================================================================
  function buildTwinMinarets(wb, mats) {
    const T = getTHREE();
    if (!T || !wb.group) return;

    const coords = [
      { x: -50, y: 5.0, z: -87.5 },
      { x: 50, y: 5.0, z: -87.5 }
    ];
    for (const pos of coords) {
      const g = new T.Group();
      g.position.set(pos.x, pos.y, pos.z);

      // Broad square fortified sandstone plinth (0..9m)
      addLocalMesh(g, new T.BoxGeometry(8.6, 9.0, 8.6), mats.sandstoneWall, 0, 4.5, 0);
      addLocalMesh(g, new T.BoxGeometry(9.2, 1.0, 9.2), mats.zelligeCobalt, 0, 8.8, 0);

      // Tall octagonal limestone minaret shaft (9..27m)
      addLocalMesh(g, new T.CylinderGeometry(3.4, 3.8, 18.0, 8), mats.plasterWarm, 0, 18.0, 0);
      // Warm lit arched slit windows along the shaft facing the arena (+Z)
      for (const wy of [13.5, 19.5]) {
        addLocalMesh(g, new T.BoxGeometry(1.1, 2.4, 0.3), mats.windowWarm, 0, wy, 3.55);
        addLocalMesh(g, new T.BoxGeometry(0.3, 2.4, 1.1), mats.windowWarm, 3.55, wy, 0);
        addLocalMesh(g, new T.BoxGeometry(0.3, 2.4, 1.1), mats.windowWarm, -3.55, wy, 0);
      }

      // Lower glowing muezzin balcony gallery (y = 26.8m)
      addLocalMesh(g, new T.CylinderGeometry(4.6, 3.9, 1.4, 8), mats.zelligeTurquoise, 0, 26.8, 0);
      addLocalMesh(g, new T.CylinderGeometry(4.1, 4.1, 2.2, 8), mats.lanternGlow, 0, 28.4, 0);
      addLocalMesh(g, new T.CylinderGeometry(4.5, 4.5, 0.5, 8), mats.darkStone, 0, 29.7, 0);

      // Upper lantern pavilion + ribbed brass dome + crescent spire (y = 30..39m)
      addLocalMesh(g, new T.CylinderGeometry(2.4, 2.6, 4.2, 8), mats.plasterOchre, 0, 31.8, 0);
      addLocalMesh(g, new T.CylinderGeometry(2.7, 2.7, 1.1, 8), mats.lanternGlow, 0, 34.0, 0);
      addLocalMesh(g, new T.SphereGeometry(2.45, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.brass, 0, 34.4, 0);
      addLocalMesh(g, new T.CylinderGeometry(0.14, 0.22, 3.6, 6), mats.brass, 0, 37.8, 0);
      addLocalMesh(g, new T.TorusGeometry(0.65, 0.12, 6, 12, Math.PI * 1.45), mats.lanternGlow, 0, 39.6, 0, 0, 0, 0.6);

      wb.group.add(g);
    }
  }

  // =========================================================================
  // 3. OCTAGONAL TURQUOISE ZELLIGE TILE FOUNTAIN (Mid Bazaar Centerpiece)
  // =========================================================================
  function buildOctagonalFountain(wb, mats, cx, baseY, cz) {
    const T = getTHREE();
    // Solid octagonal collider proxy (low cover waist-high basin rim + center spire)
    wb.addBox(cx, baseY + 0.52, cz, 7.6, 1.04, 7.6, mats.zelligeTurquoise, false);
    const addProxy = makeProxyHelper(wb, T, mats.darkStone);
    addProxy(cx, baseY + 0.52, cz, 7.8, 1.04, 7.8, 0);
    addProxy(cx, baseY + 1.8, cz, 2.0, 2.6, 2.0, 0);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(cx, baseY, cz);

    // Outer stepped stone seating base + octagonal cobalt/turquoise tiled rim
    addLocalMesh(g, new T.CylinderGeometry(5.1, 5.4, 0.36, 8), mats.sandstoneWall, 0, 0.18, 0);
    addLocalMesh(g, new T.CylinderGeometry(4.65, 4.75, 1.06, 8), mats.zelligeTurquoise, 0, 0.53, 0);
    // Glowing moonlit turquoise water surface recessed slightly inside basin
    addLocalMesh(g, new T.CylinderGeometry(4.05, 4.05, 0.12, 8), mats.waterGlow, 0, 0.96, 0);

    // 2-tier carved sandstone & brass water pedestal + glowing warm uplight ring
    addLocalMesh(g, new T.CylinderGeometry(1.15, 1.45, 1.6, 8), mats.zelligeCobalt, 0, 1.65, 0);
    addLocalMesh(g, new T.CylinderGeometry(2.05, 1.25, 0.55, 8), mats.sandstoneWall, 0, 2.45, 0);
    addLocalMesh(g, new T.CylinderGeometry(1.75, 1.75, 0.08, 8), mats.waterGlow, 0, 2.74, 0);
    addLocalMesh(g, new T.CylinderGeometry(0.45, 0.65, 1.2, 8), mats.brass, 0, 3.3, 0);
    addLocalMesh(g, new T.SphereGeometry(0.42, 8, 6), mats.lanternGlow, 0, 4.05, 0);

    wb.group.add(g);
  }

  // =========================================================================
  // 4. SUNKEN RUINED STONE AQUEDUCT CUTTING ACROSS MID (z = -14..-4, x = -38..+42)
  // =========================================================================
  function buildSunkenAqueduct(wb, mats) {
    const T = getTHREE();
    // Channel floor sits at y = 0.0 (2.4m below Mid Tier deck y = 2.4)
    // Split around the Cistern Mid Ramp drop at x = -29..-23, z = -14..-10.5
    wb.addBox(-33.5, -0.5, -9.0, 9.0, 1.0, 10.6, mats.cobbleFloor, true);
    wb.addBox(-26.0, -0.5, -7.25, 6.0, 1.0, 7.0, mats.cobbleFloor, true);
    wb.addBox(9.5, -0.5, -9.0, 65.0, 1.0, 10.6, mats.cobbleFloor, true);
    // Shallow glowing turquoise water runnel down center of sunken channel (visual only)
    wb.addBox(10.0, 0.04, -8.2, 62.0, 0.08, 2.2, mats.waterGlow, false);
    wb.addBox(-33.5, 0.04, -8.2, 8.0, 0.08, 2.2, mats.waterGlow, false);

    // Solid retaining walls lining North (-14.2) and South (-3.8) edges of sunken trench
    // North wall split around Cistern Mid Ramp portal (x = -29..-23)
    wb.addBox(-33.5, 1.2, -14.2, 9.0, 2.4, 0.8, mats.darkStone, true);
    wb.addBox(9.5, 1.2, -14.2, 65.0, 2.4, 0.8, mats.darkStone, true);
    // South wall split around Mid-East Fountain Exit Stair (x = +9..+15)
    wb.addBox(-14.5, 1.2, -3.8, 47.0, 2.4, 0.8, mats.darkStone, true);
    wb.addBox(28.5, 1.2, -3.8, 27.0, 2.4, 0.8, mats.darkStone, true);

    // 3 Walkable Stone Footbridges spanning across the sunken aqueduct at y = 2.4!
    for (const bx of [-34.0, 0.0, 32.0]) {
      wb.addBox(bx, 2.18, -9.0, 7.2, 0.44, 11.2, mats.sandstoneWall, true);
      // Low carved stone bridge balustrades (waist height cover)
      wb.addBox(bx - 3.35, 2.92, -9.0, 0.45, 1.04, 10.2, mats.plasterOchre, true);
      wb.addBox(bx + 3.35, 2.92, -9.0, 0.45, 1.04, 10.2, mats.plasterOchre, true);
      // Brass bridge post lanterns
      for (const bz of [-13.6, -4.4]) {
        wb.addBox(bx - 3.35, 3.62, bz, 0.42, 0.55, 0.42, mats.lanternGlow, false);
        wb.addBox(bx + 3.35, 3.62, bz, 0.42, 0.55, 0.42, mats.lanternGlow, false);
      }
    }

    // Smooth walkable exit stairs out of the sunken aqueduct at West, East, and Mid-South
    wb.addStaircase(-38.0, 0.0, -9.0, -45.0, 2.4, -9.0, 6.0, mats.sandstoneWall); // West -> B-Site
    wb.addStaircase(42.0, 0.0, -9.0, 49.0, 2.4, -9.0, 6.0, mats.sandstoneWall);   // East -> A-Site/Tea House
    wb.addStaircase(12.0, 0.0, -4.0, 12.0, 2.4, 2.5, 6.0, mats.sandstoneWall);    // South -> Fountain Plaza

    // Ruined broken sandstone aqueduct piers & overhead partial arches framing Mid sightlines!
    if (T && wb.group) {
      const archGeo = new T.TorusGeometry(4.4, 0.58, 6, 12, Math.PI);
      for (const px of [-16.0, 20.0]) {
        // Tall weathered stone piers rising on North & South rims of the channel
        wb.addBox(px, 3.2, -13.6, 2.0, 6.4, 2.0, mats.darkStone, true);
        wb.addBox(px, 3.2, -4.4, 2.0, 6.4, 2.0, mats.darkStone, true);
        // Spanning weathered stone aqueduct arch overhead (y = 6.2..9.4)
        const arch = new T.Mesh(archGeo, mats.sandstoneWall);
        arch.position.set(px, 6.0, -9.0);
        arch.rotation.y = Math.PI * 0.5;
        arch.scale.set(1.0, 0.68, 1.0);
        arch.matrixAutoUpdate = false;
        arch.updateMatrix();
        wb.group.add(arch);
        wb.addBox(px, 9.2, -9.0, 1.6, 0.9, 10.6, mats.darkStone, false);
      }
      // Ruined crumbled stone blocks inside trench for quick CQB crouch cover
      wb.addBox(-9.0, 0.64, -10.8, 2.4, 1.28, 2.0, mats.darkStone, true);
      wb.addBox(22.5, 0.64, -7.2, 2.6, 1.28, 1.8, mats.darkStone, true);
    }
  }

  // =========================================================================
  // 5. OVERHEAD WOODEN MASHRABIYA SKYBRIDGE (z = +10, y = 7.6, x = -53..+53)
  // =========================================================================
  function buildWoodenSkybridge(wb, mats) {
    // Connects B-Apartments 2nd Floor Terrace (x = -53) across Mid Fountain to Grand Palace Balcony (x = +53)!
    // Built in 3 connected spans with 2 open sightline/drop-down alcoves and timber support trusses
    wb.addBox(0, 7.36, 10.0, 106.0, 0.48, 4.4, mats.woodDark, true);
    // Low carved lattice parapet rails along both sides (waist height 1.15m with periodic embrasure gaps)
    for (const segX of [-36.0, -14.0, 14.0, 36.0]) {
      wb.addBox(segX, 8.18, 7.95, 16.0, 1.16, 0.32, mats.woodWarm, true);
      wb.addBox(segX, 8.18, 12.05, 16.0, 1.16, 0.32, mats.woodWarm, true);
      // Mashrabiya lattice upper shade beam (high enough for clean jump clearance at y = 11.4)
      wb.addBox(segX, 11.4, 7.95, 16.0, 0.45, 0.35, mats.woodDark, false);
      wb.addBox(segX, 11.4, 12.05, 16.0, 0.45, 0.35, mats.woodDark, false);
    }
    // Slender sandstone support columns anchored at Mid flanks (x = ±24, ±44) so skybridge feels grounded!
    for (const px of [-44, -24, 24, 44]) {
      wb.addBox(px, 4.8, 8.0, 0.9, 4.8, 0.9, mats.sandstoneWall, true);
      wb.addBox(px, 4.8, 12.0, 0.9, 4.8, 0.9, mats.sandstoneWall, true);
      // Warm brass lanterns hanging beneath each bridge pier
      wb.addBox(px, 6.75, 10.0, 0.45, 0.65, 0.45, mats.lanternGlow, false);
    }
    // Central carved Mashrabiya wooden canopy arch directly above the Octagonal Fountain
    wb.addBox(0, 11.65, 10.0, 14.0, 0.4, 5.2, mats.woodDark, false);
    wb.addBox(-6.6, 9.6, 8.0, 0.45, 4.0, 0.45, mats.woodWarm, false);
    wb.addBox(6.6, 9.6, 8.0, 0.45, 4.0, 0.45, mats.woodWarm, false);
    wb.addBox(-6.6, 9.6, 12.0, 0.45, 4.0, 0.45, mats.woodWarm, false);
    wb.addBox(6.6, 9.6, 12.0, 0.45, 4.0, 0.45, mats.woodWarm, false);
    wb.addBox(0, 11.15, 10.0, 1.4, 0.55, 1.4, mats.lanternGlow, false);
  }

  // =========================================================================
  // 6. VAULTED SUBTERRANEAN CISTERN & BATHHOUSE TUNNEL (Underpass + Vent Drop)
  // =========================================================================
  function buildCisternUnderpass(wb, mats) {
    const T = getTHREE();
    // Main Vaulted Cistern Hall runs strictly NORTH of Sunken Aqueduct (z = -25.4..-17.0, x = -53.1..-6.0)!
    // Floor top at y = -2.4, Tier 2 street deck overhead at y = 1.4..2.4 -> spacious 3.8m headroom!
    // 3 seamless, wall-sealed entrances:
    //   1) Mid Sunken Aqueduct Ramp: x = -26.0 (x: -29..-23), z = -10.5 -> -18.5 (y = 0.0 -> -2.4)
    //   2) Sniper Arch Vent Drop Shaft: x = -9.5, z = -23.0 (drops y = 6.8 -> -2.4 into Cistern East!)
    //   3) B-Apartments Ascent Ramp: x = -50.5 (x: -53.1..-47.9), z = -17.0 -> +3.0 (y = -2.4 -> +2.4)

    // Main Cistern floor slab (x = -53.5..-6.0, z = -25.6..-16.6)
    wb.addBox(-29.75, -2.9, -21.1, 47.5, 1.0, 9.0, mats.cobbleFloor, true);
    // Glowing subterranean turquoise bathhouse water basin strip along North cistern edge
    wb.addBox(-30.0, -2.36, -24.2, 32.0, 0.08, 1.8, mats.waterGlow, false);

    // Continuous perimeter walls enclosing the entire Cistern Hall (y = -2.6..+1.8, ZERO gaps!)
    wb.addBox(-29.75, -0.4, -25.8, 48.0, 4.4, 0.8, mats.darkStone, true);  // Cistern North wall
    wb.addBox(-5.8, -0.4, -21.2, 0.8, 4.4, 9.8, mats.darkStone, true);     // Cistern East wall
    // Cistern South wall split cleanly around Mid Ramp (x = -29..-23) & B-Apps Ascent (x = -53.1..-47.9)
    wb.addBox(-38.45, -0.4, -16.8, 18.9, 4.4, 0.8, mats.darkStone, true);  // x: -47.9..-29.0
    wb.addBox(-14.5, -0.4, -16.8, 17.0, 4.4, 0.8, mats.darkStone, true);   // x: -23.0..-6.0

    // --- Entrance 1: Mid Sunken Aqueduct Sloped Ramp (x = -26.0, z = -10.5 -> -18.5, y = 0.0 -> -2.4) ---
    wb.addRamp([-26.0, 0.0, -10.5], [-26.0, -2.4, -18.5], 5.8, mats.sandstoneWall, 0.8);
    // Continuous sealed retaining walls flanking the Mid slope (covers full height from -2.6 up to +2.4!)
    wb.addBox(-29.35, -0.1, -15.4, 0.7, 5.0, 3.8, mats.darkStone, true);
    wb.addBox(-22.65, -0.1, -15.4, 0.7, 5.0, 3.8, mats.darkStone, true);
    // Lower retaining cheek walls inside the aqueduct trench flanking the ramp decline (y = -2.6..0.0)
    wb.addBox(-29.35, -1.3, -12.1, 0.7, 2.6, 3.4, mats.darkStone, true);
    wb.addBox(-22.65, -1.3, -12.1, 0.7, 2.6, 3.4, mats.darkStone, true);

    // --- Entrance 2: Sniper Arch Flanking Vent Drop Shaft (x = -9.5, z = -23.0, y = 6.8 -> -2.4) ---
    // Upper enclosed vertical chute (y = +1.4..+6.8) dropping straight into Cistern East!
    wb.addBox(-12.3, 4.1, -23.0, 0.6, 5.4, 5.2, mats.darkStone, true);   // Upper West wall (open below +1.4!)
    wb.addBox(-6.7, 4.1, -23.0, 0.6, 5.4, 5.2, mats.darkStone, true);    // Upper East wall
    wb.addBox(-9.5, 4.1, -25.6, 5.6, 5.4, 0.6, mats.darkStone, true);    // Upper North wall
    wb.addBox(-9.5, 4.1, -20.4, 5.6, 5.4, 0.6, mats.darkStone, true);    // Upper South wall (open below +1.4!)
    // Subtle glowing copper vent rim at Sniper Arch floor + warm landing beacon in Cistern
    wb.addBox(-9.5, 6.86, -23.0, 4.8, 0.14, 0.35, mats.lanternGlow, false);
    wb.addBox(-9.5, -1.2, -25.1, 2.4, 0.5, 0.25, mats.lanternGlow, false);

    // --- Entrance 3: B-Apartments Enclosed Ascent Ramp (x = -50.5, z = -17.0 -> +3.0, y = -2.4 -> +2.4) ---
    wb.addRamp([-50.5, -2.4, -17.0], [-50.5, 2.4, 3.0], 5.2, mats.sandstoneWall, 0.9);
    // Continuous sealed retaining walls along the ENTIRE ascent & landing (z = -25.8..+3.5, y = -2.6..+5.0 -> ZERO gaps!)
    wb.addBox(-53.5, 1.2, -11.15, 0.8, 7.6, 29.3, mats.darkStone, true); // West continuous wall (also seals Cistern West!)
    wb.addBox(-47.5, 1.2, -6.75, 0.8, 7.6, 20.5, mats.darkStone, true);  // East continuous wall along ascent ramp
    // Overhead vaulted hood over the emerging B-Apps tunnel portal (z = -13.6..+2.0)
    wb.addBox(-50.5, 5.1, -5.8, 6.8, 0.6, 15.6, mats.plasterOchre, true);
    wb.addBox(-50.5, 4.5, 1.9, 4.2, 0.45, 0.35, mats.lanternGlow, false);

    // Vaulted stone arches + glowing brass wall sconces inside the Cistern for unforgettable mood!
    if (T && wb.group) {
      const ribGeo = new T.TorusGeometry(4.2, 0.32, 6, 12, Math.PI);
      for (let rx = -46; rx <= -14; rx += 6.4) {
        const rib = new T.Mesh(ribGeo, mats.sandstoneWall);
        rib.position.set(rx, -0.35, -21.2);
        rib.rotation.y = Math.PI * 0.5;
        rib.scale.set(1.0, 0.42, 1.0);
        rib.matrixAutoUpdate = false;
        rib.updateMatrix();
        wb.group.add(rib);

        // Warm brass wall sconces lining the vaulted bathhouse tunnel
        wb.addBox(rx, 0.15, -25.15, 0.35, 0.72, 0.35, mats.lanternGlow, false);
        if (rx < -30 || rx > -22) {
          wb.addBox(rx, 0.15, -17.45, 0.35, 0.72, 0.35, mats.lanternGlow, false);
        }
      }
      // Turquoise zellige bathhouse pillar cover inside Cistern hall
      wb.addBox(-36.0, -0.4, -21.2, 1.5, 3.8, 1.5, mats.zelligeTurquoise, true);
    }
  }

  // =========================================================================
  // 7. MARKET STALLS (Spice Sacks, Rolled Carpets, Baskets & Visual Awning)
  // =========================================================================
  function buildMarketStall(wb, mats, x, baseY, z, yaw, canopyMat, variant) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.woodDark);
    // Solid counter cover (waist-high 1.24m so players can crouch-peek or fire over spice bins!)
    addProxy(x, baseY + 0.62, z, 4.6, 1.24, 2.2, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // Timber counter + 4 slender awning poles
    addLocalMesh(g, new T.BoxGeometry(4.5, 1.12, 1.95), mats.woodDark, 0, 0.56, 0);
    addLocalMesh(g, new T.BoxGeometry(4.7, 0.12, 2.15), mats.woodWarm, 0, 1.14, 0);
    for (const sx of [-2.15, 2.15]) {
      for (const sz of [-0.9, 0.9]) {
        addLocalMesh(g, new T.BoxGeometry(0.14, 3.3, 0.14), mats.woodDark, sx, 1.65, sz);
      }
    }
    // Slanted visual-only draped bazaar cloth awning overhead (non-colliding!)
    addLocalMesh(g, new T.BoxGeometry(4.9, 0.10, 2.8), canopyMat || mats.fabricCrimson, 0, 3.22, 0.15, 0.16, 0, 0);
    // Hanging warm brass lantern right under the front eave
    addLocalMesh(g, new T.CylinderGeometry(0.18, 0.12, 0.44, 6), mats.lanternGlow, 0, 2.68, 1.05);

    const v = variant || 0;
    if (v % 2 === 0) {
      // Colorful overflowing Moroccan spice sacks (saffron, crimson paprika, turmeric, cobalt indigo)
      const spiceMats = [mats.fabricSaffron, mats.fabricCrimson, mats.brass, mats.zelligeCobalt];
      for (let i = 0; i < 4; i++) {
        const sx = -1.55 + i * 1.02;
        addLocalMesh(g, new T.CylinderGeometry(0.36, 0.42, 0.62, 7), mats.sandstoneWall, sx, 1.48, 0.15);
        addLocalMesh(g, new T.ConeGeometry(0.34, 0.28, 7), spiceMats[i], sx, 1.88, 0.15);
      }
      // Woven baskets in front of stall
      addLocalMesh(g, new T.CylinderGeometry(0.38, 0.30, 0.55, 7), mats.woodWarm, -1.4, 0.28, 1.32);
      addLocalMesh(g, new T.CylinderGeometry(0.32, 0.26, 0.48, 7), mats.woodWarm, 1.3, 0.24, 1.28);
    } else {
      // Rolled patterned Moroccan carpets leaning & stacked on merchant bench
      const rugMats = [mats.fabricCrimson, mats.fabricCobalt, mats.fabricSaffron, mats.zelligeTurquoise];
      for (let i = 0; i < 4; i++) {
        addLocalMesh(g, new T.CylinderGeometry(0.20, 0.20, 1.85, 7), rugMats[i], -1.35 + i * 0.9, 1.38, 0, 0, 0, Math.PI * 0.5);
      }
      addLocalMesh(g, new T.CylinderGeometry(0.22, 0.22, 1.7, 7), mats.fabricCrimson, -1.85, 0.85, 1.25, 0.15, 0, 0.18);
      addLocalMesh(g, new T.CylinderGeometry(0.22, 0.22, 1.5, 7), mats.fabricSaffron, 1.85, 0.75, 1.25, 0.12, 0, -0.15);
    }

    wb.group.add(g);
  }

  // =========================================================================
  // 8. VISUAL-ONLY OVERHEAD DRAPED CANOPIES & CRISSCROSS LANTERN GARLANDS
  // =========================================================================
  function buildDrapedCanopy(wb, mats, x, y, z, w, d, yaw, canopyMat) {
    const T = getTHREE();
    if (!T || !wb.group) return;
    // Purely visual cloth awning overhead (zero collision so jump/grapple arcs never snag!)
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw || 0;
    // Slight V-drape sag formed from two gently angled cloth panels
    const halfD = d * 0.5;
    addLocalMesh(g, new T.BoxGeometry(w, 0.08, halfD + 0.1), canopyMat, 0, -0.14, -halfD * 0.48, 0.10, 0, 0);
    addLocalMesh(g, new T.BoxGeometry(w, 0.08, halfD + 0.1), canopyMat, 0, -0.14, halfD * 0.48, -0.10, 0, 0);
    wb.group.add(g);
  }

  function buildLanternGarland(wb, mats, x0, y0, z0, x1, y1, z1, count, lanternRefs) {
    const T = getTHREE();
    if (!T || !wb.group) return;
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1.0) return;

    const g = new T.Group();
    g.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    g.rotation.y = Math.atan2(dx, dz);

    // Thin dark iron string cable
    addLocalMesh(g, new T.BoxGeometry(0.06, 0.06, len), mats.darkStone, 0, 0, 0);

    const n = Math.max(2, count || 5);
    const bodyGeo = new T.CylinderGeometry(0.18, 0.12, 0.44, 6);
    const capGeo = new T.ConeGeometry(0.22, 0.18, 6);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const sag = -Math.sin(t * Math.PI) * Math.min(1.1, len * 0.045);
      const lz = (t - 0.5) * len;
      const ly = sag - 0.34;
      addLocalMesh(g, capGeo, mats.brass, 0, ly + 0.28, lz);
      const bulb = addLocalMesh(g, bodyGeo, mats.lanternGlow, 0, ly, lz);
      if (bulb && Array.isArray(lanternRefs)) {
        lanternRefs.push({ mesh: bulb, phase: i * 1.37 + x0 * 0.1 });
      }
    }
    wb.group.add(g);
  }

  // =========================================================================
  // 9. TERRACOTTA AMPHORAE, BRASS URNS, CRATES & SANDSTONE PLANTERS
  // =========================================================================
  function buildAmphoraCluster(wb, mats, x, baseY, z, yaw) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.woodDark);
    addProxy(x, baseY + 0.66, z, 2.8, 1.32, 2.2, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;
    // Strapped merchant wood crate
    addLocalMesh(g, new T.BoxGeometry(1.45, 1.28, 1.45), mats.woodWarm, -0.52, 0.64, -0.1);
    addLocalMesh(g, new T.BoxGeometry(1.52, 0.14, 1.52), mats.woodDark, -0.52, 1.12, -0.1);
    // Tall terracotta amphora jars + hammered brass urn
    addLocalMesh(g, new T.CylinderGeometry(0.24, 0.38, 1.15, 7), mats.brickTerra, 0.72, 0.58, 0.22);
    addLocalMesh(g, new T.CylinderGeometry(0.14, 0.22, 0.32, 7), mats.brickTerra, 0.72, 1.24, 0.22);
    addLocalMesh(g, new T.CylinderGeometry(0.20, 0.32, 0.88, 7), mats.brass, 0.86, 0.44, -0.48);
    addLocalMesh(g, new T.SphereGeometry(0.22, 7, 6), mats.brass, 0.86, 0.94, -0.48);
    wb.group.add(g);
  }

  function buildSandstonePlanter(wb, mats, x, baseY, z, yaw, withBench) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.sandstoneWall);
    addProxy(x, baseY + 0.56, z, 3.0, 1.12, 3.0, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // Carved sandstone planter box with cobalt zellige band
    addLocalMesh(g, new T.BoxGeometry(2.9, 1.05, 2.9), mats.sandstoneWall, 0, 0.525, 0);
    addLocalMesh(g, new T.BoxGeometry(3.0, 0.22, 3.0), mats.zelligeCobalt, 0, 0.86, 0);
    // Night-lit desert palm trunk + 5 arched frond blades (batch-friendly boxes!)
    addLocalMesh(g, new T.CylinderGeometry(0.22, 0.32, 4.8, 6), mats.woodDark, 0, 3.1, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const fx = Math.cos(a) * 1.15;
      const fz = Math.sin(a) * 1.15;
      addLocalMesh(g, new T.BoxGeometry(2.4, 0.12, 0.62), mats.palmLeaf, fx, 5.45, fz, 0.28 * Math.sin(a), -a, -0.28 * Math.cos(a));
    }
    if (withBench) {
      addLocalMesh(g, new T.BoxGeometry(3.4, 0.56, 0.95), mats.plasterOchre, 0, 0.28, 2.15);
      addProxy(x + Math.sin(yaw || 0) * 2.15, baseY + 0.28, z + Math.cos(yaw || 0) * 2.15, 3.4, 0.56, 0.95, yaw);
    }
    wb.group.add(g);
  }

  // =========================================================================
  // 10. PARKED VINTAGE DESERT FLATBED TRUCKS & DELIVERY VANS
  // =========================================================================
  function buildVintageDesertTruck(wb, mats, x, baseY, z, yaw, bodyMat, isVan) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.darkStone);
    // Solid vehicle body cover collider (step-up hood + full cab/cargo blocker)
    addProxy(x, baseY + 1.15, z, 2.55, 2.3, 5.8, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    const paint = bodyMat || mats.zelligeCobalt;
    // Chassis + 4 dark rubber wheels
    addLocalMesh(g, new T.BoxGeometry(2.35, 0.45, 5.5), mats.darkStone, 0, 0.62, 0);
    const wheelGeo = new T.CylinderGeometry(0.46, 0.46, 0.34, 8);
    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-1.85, 1.75]) {
        addLocalMesh(g, wheelGeo, mats.darkStone, wx, 0.46, wz, 0, 0, Math.PI * 0.5);
      }
    }
    // Engine hood + cab + windshield
    addLocalMesh(g, new T.BoxGeometry(2.25, 0.82, 1.65), paint, 0, 1.18, 1.95);
    addLocalMesh(g, new T.BoxGeometry(2.32, 1.65, 1.65), paint, 0, 1.62, 0.42);
    addLocalMesh(g, new T.BoxGeometry(2.05, 0.68, 0.12), mats.glassDark, 0, 1.92, 1.25);
    // Warm amber headlights & red taillights
    addLocalMesh(g, new T.BoxGeometry(0.36, 0.24, 0.12), mats.lanternGlow, -0.78, 1.16, 2.79);
    addLocalMesh(g, new T.BoxGeometry(0.36, 0.24, 0.12), mats.lanternGlow, 0.78, 1.16, 2.79);

    if (isVan) {
      // Enclosed boxy delivery van cargo body (classic Mirage B-Van!)
      addLocalMesh(g, new T.BoxGeometry(2.44, 1.88, 3.25), paint, 0, 1.78, -1.25);
      addLocalMesh(g, new T.BoxGeometry(2.48, 0.24, 3.28), mats.plasterWarm, 0, 1.55, -1.25);
    } else {
      // Wooden-slat desert flatbed cargo deck loaded with spice crates & rolled carpets
      addLocalMesh(g, new T.BoxGeometry(2.42, 0.72, 3.2), mats.woodDark, 0, 1.2, -1.25);
      addLocalMesh(g, new T.BoxGeometry(1.15, 0.95, 1.25), mats.woodWarm, -0.45, 1.68, -0.85);
      addLocalMesh(g, new T.BoxGeometry(0.95, 0.75, 1.05), mats.fabricCrimson, 0.58, 1.58, -1.85);
      addLocalMesh(g, new T.CylinderGeometry(0.24, 0.24, 2.1, 7), mats.fabricSaffron, -0.55, 1.72, -2.05, Math.PI * 0.5, 0, 0);
    }

    wb.group.add(g);
  }

  // =========================================================================
  // 11. SIGNATURE INTERIORS FOR ALL 6 CQB ZONES (Zero clutter, crisp flow!)
  // =========================================================================
  function buildInteriorProps(wb, mats) {
    // 1) Two-Story B-Apartments & Carpet Weaver Loft (x = -66, z = +14, y = 2.4 & 7.6)
    wb.addBox(-74, 3.15, 8, 2.2, 1.5, 5.2, mats.woodDark, true); // Ground weaver loom frame
    wb.addBox(-73.6, 3.6, 8, 0.2, 2.2, 4.4, mats.fabricCrimson, false);
    wb.addBox(-59, 3.0, 22, 2.0, 1.2, 3.8, mats.fabricSaffron, true); // Stacked carpet rolls
    wb.addBox(-66, 7.1, 14, 1.2, 0.45, 1.2, mats.lanternGlow, false); // Hanging ground lantern
    wb.addBox(-66, 12.1, 12, 1.4, 0.45, 1.4, mats.lanternGlow, false); // Upper loft lantern

    // 2) Covered Spice Hall & Market Shop Arcade (x = -46, z = -34, y = 2.4)
    wb.addBox(-53, 3.0, -34, 2.2, 1.2, 11.0, mats.woodDark, true); // West spice counter
    wb.addBox(-39, 3.0, -34, 2.2, 1.2, 11.0, mats.woodDark, true); // East spice counter
    for (let sz = -38; sz <= -30; sz += 4.0) {
      wb.addBox(-53, 3.72, sz, 1.2, 0.35, 1.4, sz === -34 ? mats.fabricSaffron : mats.fabricCrimson, false);
      wb.addBox(-39, 3.72, sz, 1.2, 0.35, 1.4, sz === -34 ? mats.zelligeCobalt : mats.fabricSaffron, false);
      wb.addBox(-46, 7.2, sz, 0.85, 0.5, 0.85, mats.lanternGlow, false); // Overhead arcade brass lamps
    }

    // 3) Grand Palace Marble Hall & Colonnade Balcony (x = +66, z = +14, y = 2.4 & 7.6)
    for (const px of [59.5, 72.5]) {
      for (const pz of [5.5, 22.5]) {
        wb.addBox(px, 5.0, pz, 1.35, 5.2, 1.35, mats.plasterWarm, true); // Marble hall columns
        wb.addBox(px, 4.2, pz, 1.48, 0.55, 1.48, mats.zelligeCobalt, false);
      }
    }
    // Ornate glowing Palace chandeliers (1st & 2nd floor)
    wb.addBox(66, 7.05, 14, 2.2, 0.45, 2.2, mats.lanternGlow, false);
    wb.addBox(66, 12.05, 12, 2.4, 0.45, 2.4, mats.lanternGlow, false);

    // 4) Tea House & Lantern Workshop in Connector (x = +34, z = -18, y = 2.4)
    wb.addBox(30, 2.85, -18, 2.2, 0.9, 4.4, mats.woodWarm, true); // Low carved tea table
    wb.addBox(30, 3.35, -18, 0.65, 0.45, 0.65, mats.brass, false); // Brass tea samovar
    wb.addBox(38.5, 3.1, -18, 2.0, 1.4, 7.0, mats.woodDark, true); // Lantern craftsman workbench
    for (let lz = -21; lz <= -15; lz += 3.0) {
      wb.addBox(38.5, 4.15, lz, 0.42, 0.62, 0.42, mats.lanternGlow, false);
      wb.addBox(34, 7.0, lz, 0.65, 0.55, 0.65, mats.lanternGlow, false);
    }

    // 5) Citadel Guardhouse & Armory near North Spawn (x = 0, z = -66, y = 5.0)
    wb.addBox(-11.5, 6.1, -66, 2.0, 2.2, 7.2, mats.darkStone, true); // West armory weapon rack
    wb.addBox(11.5, 6.1, -66, 2.0, 2.2, 7.2, mats.darkStone, true);  // East armory weapon rack
    wb.addBox(-11.3, 6.4, -66, 2.15, 0.35, 6.4, mats.brass, false);
    wb.addBox(11.3, 6.4, -66, 2.15, 0.35, 6.4, mats.brass, false);
    wb.addBox(0, 9.6, -66, 2.4, 0.45, 1.4, mats.lanternGlow, false);
  }

  const exported = {
    getTerraceY,
    buildMedinaGatehouse,
    buildTwinMinarets,
    buildOctagonalFountain,
    buildSunkenAqueduct,
    buildWoodenSkybridge,
    buildCisternUnderpass,
    buildMarketStall,
    buildDrapedCanopy,
    buildLanternGarland,
    buildAmphoraCluster,
    buildSandstonePlanter,
    buildVintageDesertTruck,
    buildInteriorProps
  };

  root.MirageProps = exported;
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
