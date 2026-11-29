// Rebuilt Call of Duty Classic Maps calibrated to VELOCITY movement scale (14 m/s base speed)
// with stylized Valorant high-readability matte textures, authentic layouts, detailed interiors,
// composite multi-part props, natural wallrun/grapple architecture, and rich horizon scenery.
// 1. NUKETOWN (arena_nuketown) — 158m x 106m 1950s Nevada desert test cul-de-sac
// 2. RUST     (arena_rust)     — 148m x 148m Urzikstan desert oil refinery compound
(function (root) {
  'use strict';

  function makeV3(x, y, z) {
    if (typeof V3 === 'function') return V3(x, y, z);
    if (root.THREE && root.THREE.Vector3) return new root.THREE.Vector3(x, y, z);
    return { x, y, z, clone() { return makeV3(this.x, this.y, this.z); } };
  }

  function getArt() {
    if (root.ValorantArt) return root.ValorantArt;
    if (typeof require === 'function') {
      try { return require('./valorantMaterials.js'); } catch (_) {}
    }
    return null;
  }

  function getBuilder(opts, themeId) {
    const o = opts || {};
    if (typeof createWorldBuilder === 'function') {
      return createWorldBuilder({
        group: o.group || (typeof levelGroup !== 'undefined' ? levelGroup : null),
        collide: o.collide !== false,
        theme: themeId,
        isPreview: !!o.isPreview
      });
    }
    return null;
  }

  // =========================================================================
  // MAP 1: NUKETOWN (arena_nuketown) — 118m x 78m 1950s Nevada Test Suburbia
  // Playtested 4-tier layout dressed with crisp high-readability procedural PBR
  // textures, composite 1950s vehicles, mid-century homes, desert mesa horizon,
  // and civil-defense fallout bunker (ZERO Z-fighting, ZERO layout regressions):
  //   Tier -1 (y = -5.0m): Widened Underground Fallout Bunker + Mid Skylight
  //   Tier  0 (y =  0.0m): Asphalt Cul-de-sac, Transit Bus, Moving Truck, Lawns
  //   Tier +1 (y =  3.8–4.4m): 2F Sniper Rooms, Timber Stairs, Attached Garages
  //   Tier +2 (y =  8.4–11.8m): Shingle House Roofs & Test-Site Grapple Gantry
  // =========================================================================
  function buildArenaNuketown(opts) {
    const wb = getBuilder(opts, 'nuketown');
    const art = getArt();

    if (wb && art) {
      const T = root.THREE || (typeof THREE !== 'undefined' ? THREE : null);

      // Sunlit Nevada desert afternoon sky dome matching nuketown theme fog
      art.addSkyDome(wb.group, {
        top: '#2468ba', mid: '#7ac0ec', horizon: '#ecdcc0', ground: '#b89a74', sun: '#fff5d4'
      });

      // High-readability 1950s Nevada Atomic Suburbia PBR Material Palette
      const matGrass         = art.getMat('grass', 0x5c8c4a, { roughness: 0.92, tileSize: 8 });
      const matSidewalk      = art.getMat('concrete', 0xc9c2b2, { roughness: 0.88, tileSize: 5 });
      const matAsphalt       = art.getMat('asphalt', 0x3f464f, { roughness: 0.89, tileSize: 7 });
      const matRoadLine      = art.getMat('solid', 0xe5b84b, { roughness: 0.78 });
      const matFence         = art.getMat('wood', 0xa68966, { roughness: 0.90, tileSize: 4 });
      const matFenceCap      = art.getMat('wood', 0x866948, { roughness: 0.88, tileSize: 4 });
      const matHouseMint     = art.getMat('siding', 0x4ca69a, { roughness: 0.82, tileSize: 4 });   // West Mint-Aqua House
      const matHouseYellow   = art.getMat('siding', 0xdcb04c, { roughness: 0.82, tileSize: 4 });   // East Sunbaked Yellow House
      const matTrimCream     = art.getMat('stucco', 0xede6d5, { roughness: 0.82, tileSize: 4 });
      const matInteriorWall  = art.getMat('stucco', 0xe4ddd0, { roughness: 0.86, tileSize: 5 });
      const matHardwood      = art.getMat('wood', 0x9b724c, { roughness: 0.84, tileSize: 4 });
      const matStairWood     = art.getMat('wood', 0x845e3c, { roughness: 0.86, tileSize: 3 });
      const matCounter       = art.getMat('terrazzo', 0xd5cec0, { roughness: 0.68, tileSize: 3 });
      const matRoofShingle   = art.getMat('shingles', 0x525a63, { roughness: 0.90, tileSize: 4 });
      const matBrick         = art.getMat('brick', 0xa65846, { roughness: 0.88, tileSize: 3 });
      const matHedge         = art.getMat('grass', 0x3f6e38, { roughness: 0.94, tileSize: 2 });
      const matDarkSteel     = art.getMat('solid', 0x2c343e, { roughness: 0.52, metalness: 0.45 });
      const matHvac          = art.getMat('corrugated', 0x8a959f, { roughness: 0.62, metalness: 0.34, tileSize: 2 });
      const matChrome        = art.getMat('solid', 0xcbd3dc, { roughness: 0.28, metalness: 0.72 });
      const matTire          = art.getMat('solid', 0x1c2025, { roughness: 0.94, metalness: 0.04 });
      const matGlass         = art.getMat('solid', 0x3b5d74, { roughness: 0.18, metalness: 0.38, opacity: 0.76 });
      const matHeadlight     = art.getMat('solid', 0xfff2c2, { roughness: 0.22, emissive: 0xffe49c, emissiveIntensity: 0.65 });
      const matTaillight     = art.getMat('solid', 0xd93a2b, { roughness: 0.32, emissive: 0xc92a1d, emissiveIntensity: 0.55 });
      const matHazard        = art.getMat('hazard', 0xe2a82e, { accentHex: 0x262b30, roughness: 0.74, tileSize: 2.5 });
      const matGrappleRail   = art.getMat('solid', 0x2fa8c9, { roughness: 0.42, metalness: 0.48, emissive: 0x0f4d62, emissiveIntensity: 0.32 });
      const matCrateSteel    = art.getMat('corrugated', 0x3d7d96, { roughness: 0.68, metalness: 0.26, tileSize: 3 });
      const matCrateOlive    = art.getMat('corrugated', 0x4f6454, { roughness: 0.74, metalness: 0.22, tileSize: 3 });
      const matBunkerFloor   = art.getMat('concrete', 0x676f77, { roughness: 0.88, tileSize: 4 });
      const matBunkerWall    = art.getMat('concrete', 0x818890, { roughness: 0.86, tileSize: 4 });
      const matBunkerRamp    = art.getMat('concrete', 0x747c84, { roughness: 0.88, tileSize: 4 });
      const matBunkerLight   = art.getMat('solid', 0xfff7e2, { roughness: 0.20, emissive: 0xffeec4, emissiveIntensity: 0.95 });
      const matWallrun       = art.getMat('wallrun', 0x67727d, { accentHex: 0xe87d35, roughness: 0.80, tileSize: 4 });
      const matDesertSand    = art.getMat('sand', 0xd6ba8e, { roughness: 0.94, tileSize: 20 });
      const matMesaRock      = art.getMat('sandstone', 0xb6875e, { roughness: 0.90, tileSize: 18 });
      const matMesaCap       = art.getMat('sandstone', 0xc99c72, { roughness: 0.88, tileSize: 16 });

      // Bus & Moving Truck authentic 1950s livery materials
      const matBusTeal       = art.getMat('solid', 0x35786b, { roughness: 0.56, metalness: 0.16 });
      const matBusCream      = art.getMat('solid', 0xece6d4, { roughness: 0.62, metalness: 0.10 });
      const matBusGold       = art.getMat('solid', 0xde9a38, { roughness: 0.52, metalness: 0.14 });
      const matTruckRed      = art.getMat('solid', 0xc44835, { roughness: 0.52, metalness: 0.20 });
      const matTruckBox      = art.getMat('corrugated', 0xe2dbca, { roughness: 0.72, metalness: 0.12, tileSize: 4 });
      const matTruckStripe   = art.getMat('solid', 0x2b6e87, { roughness: 0.58, metalness: 0.14 });
      const matSedanBlue     = art.getMat('solid', 0x4d8cb0, { roughness: 0.40, metalness: 0.24 });
      const matSedanCoral    = art.getMat('solid', 0xd46a55, { roughness: 0.42, metalness: 0.22 });

      // Helper: place non-overlapping axis-aligned slab from [x0, x1] x [y0, y1] x [z0, z1]
      const addSpanBox = (x0, x1, y0, y1, z0, z1, mat, collide = true) => {
        const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
        if (sx <= 0.01 || sy <= 0.01 || sz <= 0.01) return null;
        return wb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, sx, sy, sz, mat, collide);
      };

      // -----------------------------------------------------------------------
      // OUTSIDE-THE-FENCE MOJAVE DESERT HORIZON & NEVADA TEST-SITE MESAS
      // Strictly OUTSIDE playable lot (±59.4 / ±39.4) so it never cuts underground!
      // -----------------------------------------------------------------------
      addSpanBox(-380, 380, -0.75, -0.15, -380, -39.4, matDesertSand, false);
      addSpanBox(-380, 380, -0.75, -0.15, 39.4, 380, matDesertSand, false);
      addSpanBox(-380, -59.4, -0.75, -0.15, -39.4, 39.4, matDesertSand, false);
      addSpanBox(59.4, 380, -0.75, -0.15, -39.4, 39.4, matDesertSand, false);

      // Distant Nevada red-rock mesas ringing the horizon (zero collision/shadow cost)
      const mesas = [
        [-145, -135, 76, 38, 56], [155, -140, 88, 46, 62],
        [-160, 130, 82, 34, 58],  [150, 145, 74, 42, 54],
        [0, -175, 126, 52, 64],   [12, 180, 118, 40, 60],
        [-185, 8, 66, 44, 108],   [190, -12, 72, 48, 114]
      ];
      for (const [mx, mz, mw, mh, md] of mesas) {
        wb.addBox(mx, mh * 0.5 - 0.8, mz, mw, mh, md, matMesaRock, false);
        wb.addBox(mx, mh + 0.72, mz, mw * 0.82, 3.0, md * 0.82, matMesaCap, false);
      }
      // Distant Nevada Atomic Test-Site Observation Tower & Water Tower silhouettes
      wb.addBox(-92, 14, -78, 3.2, 28, 3.2, matDarkSteel, false);
      wb.addBox(-92, 29.5, -78, 7.6, 3.2, 7.6, matTrimCream, false);
      wb.addBox(-92, 31.6, -78, 8.2, 0.8, 8.2, matTruckRed, false);
      wb.addBox(98, 11, 74, 2.2, 22, 2.2, matDarkSteel, false);
      wb.addBox(98, 24.5, 74, 9.2, 5.2, 9.2, matHvac, false);

      // -----------------------------------------------------------------------
      // TIER 0: NON-OVERLAPPING GROUND SLAB TILING (118m x 78m, x:-59..59, z:-39..39)
      // Strictly non-coplanar cutouts aligned to OUTER trench curb edges (±4.2m) so
      // zero ground-vs-wall Z-fighting can ever occur:
      //   1) Center Skylight Hatch:  x[-4.2, +4.2], z[-4.2, +4.2] (inner open hole ±3.6m = 7.2m x 7.2m!)
      //   2) North Street Ramp:      x[-4.2, +4.2], z[-29.6, -14.0]
      //   3) South Street Ramp:      x[-4.2, +4.2], z[+14.0, +29.6]
      //   4) West Backyard Ramp:     x[-50.6, -35.0], z[-4.2, +4.2]
      //   5) East Backyard Ramp:     x[+35.0, +50.6], z[-4.2, +4.2]
      // -----------------------------------------------------------------------
      const addGround = (x0, x1, z0, z1, mat) => addSpanBox(x0, x1, -0.6, 0.0, z0, z1, mat || matGrass, true);
      // Band X0: West rear suburban lawn
      addGround(-59, -50.6, -39, 39, matGrass);
      // Band X1: West underpass ramp lawn strip (open across z: -4.2..+4.2)
      addGround(-50.6, -35.0, -39, -4.2, matGrass);
      addGround(-50.6, -35.0, 4.2, 39, matGrass);
      // Band X2: West concrete house pad / sidewalk + West half of asphalt street
      addGround(-35.0, -18.0, -39, 39, matSidewalk);
      addGround(-18.0, -4.2, -39, 39, matAsphalt);
      // Band X3: Central N-S asphalt strip (open at North ramp, Center skylight, South ramp)
      addGround(-4.2, 4.2, -39, -29.6, matAsphalt);
      addGround(-4.2, 4.2, -14.0, -4.2, matAsphalt);
      addGround(-4.2, 4.2, 4.2, 14.0, matAsphalt);
      addGround(-4.2, 4.2, 29.6, 39, matAsphalt);
      // Band X4: East half of asphalt street + East concrete house pad / sidewalk
      addGround(4.2, 18.0, -39, 39, matAsphalt);
      addGround(18.0, 35.0, -39, 39, matSidewalk);
      // Band X5: East underpass ramp lawn strip (open across z: -4.2..+4.2)
      addGround(35.0, 50.6, -39, -4.2, matGrass);
      addGround(35.0, 50.6, 4.2, 39, matGrass);
      // Band X6: East rear suburban lawn
      addGround(50.6, 59, -39, 39, matGrass);

      // Subtle painted cul-de-sac road markings & curb strips (raised +0.02m, non-colliding, zero Z-fighting)
      for (const rz of [-34.5, -9.2, 9.2, 34.5]) {
        wb.addBox(0, 0.015, rz, 0.34, 0.02, 4.2, matRoadLine, false);
      }
      for (const sx of [-18.18, 18.18]) {
        wb.addBox(sx, 0.04, 0, 0.32, 0.08, 76.0, matTrimCream, false);
      }

      // Perimeter 1950s Cedar Privacy Fence (4.4m tall, E/W trimmed so 4 corners never Z-fight)
      addSpanBox(-59, 59, 0, 4.4, -39.0, -38.3, matFence, true);
      addSpanBox(-59, 59, 0, 4.4, 38.3, 39.0, matFence, true);
      addSpanBox(-59.0, -58.3, 0, 4.4, -38.3, 38.3, matFence, true);
      addSpanBox(58.3, 59.0, 0, 4.4, -38.3, 38.3, matFence, true);
      // Crisp top fence cap beams strictly above y = 4.40 (zero overlap!)
      addSpanBox(-59, 59, 4.42, 4.64, -39.1, -38.2, matFenceCap, false);
      addSpanBox(-59, 59, 4.42, 4.64, 38.2, 39.1, matFenceCap, false);
      addSpanBox(-59.1, -58.2, 4.42, 4.64, -38.2, 38.2, matFenceCap, false);
      addSpanBox(58.2, 59.1, 4.42, 4.64, -38.2, 38.2, matFenceCap, false);

      // -----------------------------------------------------------------------
      // TIER -1: SPACIOUS UNDERGROUND ATOMIC FALLOUT BUNKER (y = -5.0m, 4.4m ceiling!)
      // 7.2m wide corridors + 15m x 15m sunlit central chamber + 7.2m x 7.2m skylight
      // + 4 smooth single-mesh concrete ramps (ZERO cramped bottlenecks & ZERO Z-fighting!)
      // -----------------------------------------------------------------------
      addSpanBox(-7.5, 7.5, -5.6, -5.0, -7.5, 7.5, matBunkerFloor, true);    // 15m x 15m Central Bunker Chamber
      addSpanBox(-50.6, -7.5, -5.6, -5.0, -4.2, 4.2, matBunkerFloor, true);  // Wide West Tunnel
      addSpanBox(7.5, 50.6, -5.6, -5.0, -4.2, 4.2, matBunkerFloor, true);    // Wide East Tunnel
      addSpanBox(-4.2, 4.2, -5.6, -5.0, -29.6, -7.5, matBunkerFloor, true);  // Wide North Tunnel
      addSpanBox(-4.2, 4.2, -5.6, -5.0, 7.5, 29.6, matBunkerFloor, true);    // Wide South Tunnel

      // Underground covered bunker walls (y = -5.0 .. -0.6) & open ramp trench curbs (y = -5.0 .. +0.42)
      // Trench curbs occupy ±3.6..±4.2 so their outer faces meet ground edges at ±4.2 (ZERO coplanar Z-fighting!)
      for (const s of [-1, 1]) {
        const z0 = s < 0 ? -4.2 : 3.6;
        const z1 = s < 0 ? -3.6 : 4.2;
        addSpanBox(-35.0, -7.5, -5.0, -0.6, z0, z1, matBunkerWall, true);
        addSpanBox(7.5, 35.0, -5.0, -0.6, z0, z1, matBunkerWall, true);
        addSpanBox(-50.6, -35.0, -5.0, 0.42, z0, z1, matBunkerWall, true);
        addSpanBox(35.0, 50.6, -5.0, 0.42, z0, z1, matBunkerWall, true);
        // Civil-defense hazard cap strips strictly atop open trench curbs (y = 0.42..0.52)
        addSpanBox(-50.6, -35.0, 0.42, 0.52, z0, z1, matHazard, false);
        addSpanBox(35.0, 50.6, 0.42, 0.52, z0, z1, matHazard, false);

        const x0 = s < 0 ? -4.2 : 3.6;
        const x1 = s < 0 ? -3.6 : 4.2;
        addSpanBox(x0, x1, -5.0, -0.6, -14.0, -7.5, matBunkerWall, true);
        addSpanBox(x0, x1, -5.0, -0.6, 7.5, 14.0, matBunkerWall, true);
        addSpanBox(x0, x1, -5.0, 0.42, -29.6, -14.0, matBunkerWall, true);
        addSpanBox(x0, x1, -5.0, 0.42, 14.0, 29.6, matBunkerWall, true);
        addSpanBox(x0, x1, 0.42, 0.52, -29.6, -14.0, matHazard, false);
        addSpanBox(x0, x1, 0.42, 0.52, 14.0, 29.6, matHazard, false);

        // 15m x 15m Central chamber L-corner enclosure walls (y = -5.0 .. -0.6)
        const cx0 = s < 0 ? -7.5 : 6.9;
        const cx1 = s < 0 ? -6.9 : 7.5;
        addSpanBox(cx0, cx1, -5.0, -0.6, -7.5, -3.6, matBunkerWall, true);
        addSpanBox(cx0, cx1, -5.0, -0.6, 3.6, 7.5, matBunkerWall, true);
        const cz0 = s < 0 ? -7.5 : 6.9;
        const cz1 = s < 0 ? -6.9 : 7.5;
        addSpanBox(-6.9, -3.6, -5.0, -0.6, cz0, cz1, matBunkerWall, true);
        addSpanBox(3.6, 6.9, -5.0, -0.6, cz0, cz1, matBunkerWall, true);
      }
      // Under-ramp end bulkheads (sealing void behind top of each ramp with zero Z-fighting)
      addSpanBox(-50.6, -50.0, -5.0, -0.6, -3.6, 3.6, matBunkerWall, true);
      addSpanBox(50.0, 50.6, -5.0, -0.6, -3.6, 3.6, matBunkerWall, true);
      addSpanBox(-3.6, 3.6, -5.0, -0.6, -29.6, -29.0, matBunkerWall, true);
      addSpanBox(-3.6, 3.6, -5.0, -0.6, 29.0, 29.6, matBunkerWall, true);

      // 4 Wide Smooth Single-Mesh Concrete Bunker Entry Ramps (7.16m wide, 20.3° slope)
      wb.addRamp([-50.0, 0.0, 0.0], [-36.5, -5.0, 0.0], 7.16, matBunkerRamp, 0.55);
      wb.addRamp([50.0, 0.0, 0.0], [36.5, -5.0, 0.0], 7.16, matBunkerRamp, 0.55);
      wb.addRamp([0.0, 0.0, -29.0], [0.0, -5.0, -15.5], 7.16, matBunkerRamp, 0.55);
      wb.addRamp([0.0, 0.0, 29.0], [0.0, -5.0, 15.5], 7.16, matBunkerRamp, 0.55);

      // Central Chamber Civil-Defense Supply Crates (1.24m headglitch) + Mirrored 3-Step Skylight Climb Stacks
      addSpanBox(-6.2, -4.6, -5.0, -3.76, 4.6, 6.2, matCrateOlive, true);
      addSpanBox(4.6, 6.2, -5.0, -3.76, -6.2, -4.6, matCrateOlive, true);
      addSpanBox(-3.55, -2.25, -5.0, -3.65, -3.4, -2.0, matCrateSteel, true);
      addSpanBox(-3.55, -2.25, -5.0, -2.35, -1.6, -0.2, matCrateSteel, true);
      addSpanBox(-3.55, -2.25, -5.0, -1.10, 0.2, 1.6, matCrateSteel, true);
      addSpanBox(2.25, 3.55, -5.0, -3.65, 2.0, 3.4, matCrateSteel, true);
      addSpanBox(2.25, 3.55, -5.0, -2.35, 0.2, 1.6, matCrateSteel, true);
      addSpanBox(2.25, 3.55, -5.0, -1.10, -1.6, -0.2, matCrateSteel, true);

      // Steel Skylight Safety Collar filling ±3.6..±4.2 around ground cutout (y = -0.6..+0.26) + hazard trim cap
      addSpanBox(-4.2, 4.2, -0.6, 0.26, -4.2, -3.6, matDarkSteel, true);
      addSpanBox(-4.2, 4.2, -0.6, 0.26, 3.6, 4.2, matDarkSteel, true);
      addSpanBox(-4.2, -3.6, -0.6, 0.26, -3.6, 3.6, matDarkSteel, true);
      addSpanBox(3.6, 4.2, -0.6, 0.26, -3.6, 3.6, matDarkSteel, true);
      addSpanBox(-4.2, 4.2, 0.26, 0.34, -4.2, -3.6, matHazard, false);
      addSpanBox(-4.2, 4.2, 0.26, 0.34, 3.6, 4.2, matHazard, false);
      addSpanBox(-4.2, -3.6, 0.26, 0.34, -3.6, 3.6, matHazard, false);
      addSpanBox(3.6, 4.2, 0.26, 0.34, -3.6, 3.6, matHazard, false);

      // Underground fluorescent bunker ceiling fixtures & structural steel ribs (non-colliding!)
      for (const lx of [-28, -16, 16, 28]) {
        wb.addBox(lx, -0.66, 0, 5.8, 0.10, 0.75, matBunkerLight, false);
        wb.addBox(lx - 3.6, -0.76, 0, 0.45, 0.30, 7.1, matDarkSteel, false);
      }
      for (const lz of [-10.8, 10.8]) {
        wb.addBox(0, -0.66, lz, 0.75, 0.10, 4.6, matBunkerLight, false);
      }

      // -----------------------------------------------------------------------
      // TIER 0, +1, +2: TWO MIRRORED 1950s MID-CENTURY HOUSES + GARAGES + ROOFS
      // West Mint-Aqua House (cx = -27, cz = +2.5, garage North)
      // East Sunbaked Yellow House (cx = +27, cz = -2.5, garage South)
      // -----------------------------------------------------------------------
      function buildNuketownHouse(sideSign, cx, cz, houseMat, garageSideZ) {
        const streetSide = sideSign < 0 ? 'E' : 'W';
        const yardSide = sideSign < 0 ? 'W' : 'E';
        const garageWallSide = garageSideZ < 0 ? 'N' : 'S';
        const zSign = -garageSideZ;

        // GROUND FLOOR SHELL (16m x 18m x 4.4m, painted clapboard siding + cream trim!)
        wb.addBuilding(cx, 0, cz, 16, 4.4, 18, {
          wallMat: houseMat,
          floorMat: matSidewalk,
          roofMat: matHardwood,
          trimMat: matTrimCream,
          wallThick: 0.6,
          floor: false,
          roof: false,
          parapetH: 0,
          doors: [
            { side: streetSide, offset: -zSign * 3.0, width: 3.8, height: 3.6 },
            { side: yardSide, offset: zSign * 5.0, width: 3.8, height: 3.6 },
            { side: garageWallSide, offset: 0, width: 3.8, height: 3.6 }
          ],
          windows: [
            { side: streetSide, offset: zSign * 2.5, width: 4.4, sillH: 1.24, headH: 3.4 },
            { side: yardSide, offset: -zSign * 4.0, width: 4.2, sillH: 1.24, headH: 3.4 }
          ]
        });

        // Ground-floor interior plaster sightline divider + retro terrazzo kitchen counter (1.24m)
        wb.addBox(cx - sideSign * 0.5, 2.0, cz - zSign * 5.2, 0.5, 3.9, 5.2, matInteriorWall, true);
        wb.addBox(cx + sideSign * 3.4, 0.62, cz + zSign * 0.8, 1.6, 1.24, 4.6, matCounter, true);
        wb.addBox(cx + sideSign * 3.4, 1.25, cz + zSign * 0.8, 1.72, 0.08, 4.72, matTrimCream, false);

        // TRUE INTERIOR TIMBER STAIRCASE (climbing street->yard from y=0 to y=4.4, 27.1° slope)
        const stairZ = cz + zSign * 6.7;
        const stairStartX = cx - sideSign * 4.8;
        const stairEndX = cx + sideSign * 3.8;
        wb.addStaircase(stairStartX, 0.0, stairZ, stairEndX, 4.4, stairZ, 3.2, matStairWood, { rails: true });

        // MODULAR 2ND-FLOOR HARDWOOD SLAB WITH OPEN STAIRWELL CUTOUT (top at y = 4.40)
        const xMin = cx - 7.7, xMax = cx + 7.7;
        const zMin = cz - 8.7, zMax = cz + 8.7;
        const splitZ = cz + zSign * 4.9;
        if (zSign > 0) addSpanBox(xMin, xMax, 3.95, 4.4, zMin, splitZ, matHardwood, true);
        else addSpanBox(xMin, xMax, 3.95, 4.4, splitZ, zMax, matHardwood, true);
        const stairStripZ0 = zSign > 0 ? splitZ : zMin;
        const stairStripZ1 = zSign > 0 ? zMax : splitZ;
        if (sideSign < 0) {
          addSpanBox(xMin, cx - 3.8, 3.95, 4.4, stairStripZ0, stairStripZ1, matHardwood, true);
          addSpanBox(cx + 5.2, xMax, 3.95, 4.4, stairStripZ0, stairStripZ1, matHardwood, true);
          addSpanBox(cx - 3.8, cx + 5.2, 4.4, 5.55, splitZ - 0.22, splitZ, matStairWood, true);
        } else {
          addSpanBox(xMin, cx - 5.2, 3.95, 4.4, stairStripZ0, stairStripZ1, matHardwood, true);
          addSpanBox(cx + 3.8, xMax, 3.95, 4.4, stairStripZ0, stairStripZ1, matHardwood, true);
          addSpanBox(cx - 5.2, cx + 3.8, 4.4, 5.55, splitZ, splitZ + 0.22, matStairWood, true);
        }

        // SECOND FLOOR SNIPER ROOM (y = 4.4 .. 8.4m, flat shingle playable roof at y = 8.4m!)
        wb.addBuilding(cx, 4.4, cz, 16, 4.0, 18, {
          wallMat: houseMat,
          floorMat: matHardwood,
          roofMat: matRoofShingle,
          trimMat: matTrimCream,
          wallThick: 0.6,
          floor: false,
          roof: true,
          parapetH: 0,
          doors: [
            { side: yardSide, offset: zSign * 5.2, width: 3.6, height: 3.2 },
            { side: garageWallSide, offset: 0, width: 3.6, height: 3.2 }
          ],
          windows: [
            { side: streetSide, offset: 0, width: 6.4, sillH: 1.24, headH: 3.3 },
            { side: yardSide, offset: -zSign * 4.2, width: 3.8, sillH: 1.24, headH: 3.2 }
          ]
        });

        // Exterior mid-century cream horizontal beltline fascia & roof eaves trim (strictly outside ±8.0/±9.0 -> zero Z-fighting!)
        wb.addBox(cx, 4.38, cz + zSign * 9.10, 16.3, 0.28, 0.16, matTrimCream, false);
        wb.addBox(cx - sideSign * 8.10, 4.38, cz, 0.16, 0.28, 18.2, matTrimCream, false);
        wb.addBox(cx, 8.32, cz + zSign * 9.14, 16.5, 0.26, 0.24, matTrimCream, false);
        wb.addBox(cx - sideSign * 8.14, 8.32, cz, 0.24, 0.26, 18.4, matTrimCream, false);

        // 2F interior half-wall cover (1.24m plaster/wood headboard) behind sniper window
        wb.addBox(cx + sideSign * 2.0, 4.4 + 0.62, cz - zSign * 2.4, 0.55, 1.24, 4.8, matInteriorWall, true);

        // EXTERIOR REAR BALCONY & BACKYARD TIMBER STAIRCASE (strictly clear of ±4.2m ramp!)
        const balcX0 = sideSign < 0 ? cx - 12.4 : cx + 8.0;
        const balcX1 = sideSign < 0 ? cx - 8.0 : cx + 12.4;
        const balcZ0 = zSign > 0 ? 4.6 : -11.5;
        const balcZ1 = zSign > 0 ? 11.5 : -4.6;
        addSpanBox(balcX0, balcX1, 3.95, 4.4, balcZ0, balcZ1, matHardwood, true);
        // Balcony structural wooden support columns underneath (pure visual grounding)
        const postX = sideSign < 0 ? balcX0 + 0.35 : balcX1 - 0.35;
        wb.addBox(postX, 1.97, balcZ0 + 0.35, 0.36, 3.94, 0.36, matTrimCream, false);
        wb.addBox(postX, 1.97, balcZ1 - 0.35, 0.36, 3.94, 0.36, matTrimCream, false);
        // Outer balcony 1.24m wood/cream guardrail
        const railX0 = sideSign < 0 ? balcX0 : balcX1 - 0.3;
        const railX1 = sideSign < 0 ? balcX0 + 0.3 : balcX1;
        addSpanBox(railX0, railX1, 4.4, 5.64, balcZ0, balcZ1, matTrimCream, true);
        const extStairX = (balcX0 + balcX1) * 0.5;
        const extTopZ = zSign > 0 ? balcZ1 : balcZ0;
        const extBotZ = extTopZ + zSign * 9.0;
        wb.addStaircase(extStairX, 0.0, extBotZ, extStairX, 4.4, extTopZ, 3.4, matStairWood, { rails: true });

        // ATTACHED GARAGE (15m x 10m, walkable shingle roof at y = 3.8m, 1.30m SLIDE-UNDER portal!)
        const gz = cz + garageSideZ * 14.0;
        const gx0 = cx - 7.5, gx1 = cx + 7.5;
        const gzOuter = gz + garageSideZ * 4.7;
        addSpanBox(gx0, gx1, 3.35, 3.8, gz - 5.0, gz + 5.0, matRoofShingle, true);
        addSpanBox(gx0, cx - 2.0, 0.0, 3.35, gzOuter - 0.3, gzOuter + 0.3, houseMat, true);
        addSpanBox(cx + 2.0, gx1, 0.0, 3.35, gzOuter - 0.3, gzOuter + 0.3, houseMat, true);
        // Half-open ribbed garage door / hazard-striped steel slide-under header (exact 1.30m clearance!)
        addSpanBox(cx - 2.0, cx + 2.0, 1.30, 3.35, gzOuter - 0.32, gzOuter + 0.32, matHazard, true);
        // Garage interior wooden workbench + red tool chest accent
        wb.addBox(cx - sideSign * 2.2, 0.62, gz + garageSideZ * 2.6, 4.4, 1.24, 1.4, matStairWood, true);
        wb.addBox(cx - sideSign * 3.6, 1.44, gz + garageSideZ * 2.6, 1.1, 0.40, 0.8, matTruckRed, false);

        // Yard-side stepped supply crates up to Garage Roof (y = 0 -> 1.3 -> 2.6 -> 3.8)
        const climbX = sideSign < 0 ? gx0 - 1.1 : gx1 + 1.1;
        wb.addBox(climbX, 0.65, gz + garageSideZ * 2.8, 1.8, 1.3, 1.8, matCrateSteel, true);
        wb.addBox(climbX, 1.3, gz + garageSideZ * 0.6, 1.8, 2.6, 2.0, matCrateSteel, true);

        // TIER +2 PLAYABLE HOUSE ROOFTOP (y = 8.4m) — Detailed Galvanized HVAC Cover Units
        wb.addBox(cx - sideSign * 3.0, 8.4 + 0.475, cz - zSign * 3.2, 2.4, 0.95, 3.2, matHvac, true);
        wb.addBox(cx - sideSign * 3.0, 8.4 + 0.98, cz - zSign * 3.2, 1.8, 0.06, 2.4, matDarkSteel, false);
        wb.addBox(cx + sideSign * 3.2, 8.4 + 0.475, cz + zSign * 3.6, 2.8, 0.95, 2.4, matHvac, true);
        wb.addBox(cx + sideSign * 3.2, 8.4 + 0.98, cz + zSign * 3.6, 2.1, 0.06, 1.8, matDarkSteel, false);
        // Iconic 1950s rooftop brick chimney & slim TV aerial on outer rear corner (non-colliding silhouette!)
        wb.addBox(cx + sideSign * 6.4, 9.5, cz + zSign * 7.2, 1.6, 2.2, 1.6, matBrick, false);
        wb.addBox(cx + sideSign * 6.4, 10.65, cz + zSign * 7.2, 1.85, 0.16, 1.85, matTrimCream, false);
        wb.addBox(cx + sideSign * 6.4, 12.1, cz + zSign * 7.2, 0.10, 2.8, 0.10, matChrome, false);
        wb.addBox(cx + sideSign * 6.4, 13.1, cz + zSign * 7.2, 2.2, 0.08, 0.08, matChrome, false);

        // Roof-access steel utility stack on Garage Roof (y = 3.8 -> 5.4 -> 7.0 -> 8.4)
        wb.addBox(cx + sideSign * 4.8, 3.8 + 0.8, gz - garageSideZ * 3.6, 2.2, 1.6, 2.2, matCrateSteel, true);
        wb.addBox(cx + sideSign * 2.0, 3.8 + 1.6, gz - garageSideZ * 3.6, 2.2, 3.2, 2.2, matCrateSteel, true);
      }

      buildNuketownHouse(-1, -27.0, 2.5, matHouseMint, -1);   // West 1950s Mint-Aqua House + North Garage
      buildNuketownHouse(1, 27.0, -2.5, matHouseYellow, 1);   // East 1950s Yellow-Ochre House + South Garage

      // -----------------------------------------------------------------------
      // TIER 0 MID CUL-DE-SAC ICONIC 1950s VEHICLES (EXACT PLAYTESTED CLEARANCES!)
      // -----------------------------------------------------------------------

      // 1. Iconic 1950s Nuketown Municipal Bus (West-Center: walk-through aisle + walkable 3.52m roof!)
      const bx = -9.6, bz = 7.5, byaw = 0.22;
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 0.46, 0, 3.6, 0.32, 15.6, matDarkSteel, true);   // Floor (top 0.62)
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 3.36, 0, 4.1, 0.32, 16.0, matBusCream, true);    // Walkable roof (top 3.52)
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 1.16, 7.8, 4.0, 1.08, 0.36, matBusTeal, true);   // Front lower hull
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 1.16, -7.8, 4.0, 1.08, 0.36, matBusTeal, true);  // Rear lower hull
      for (const sx of [-1.82, 1.82]) {
        const sign = sx < 0 ? -1 : 1;
        art.addLocalBox(wb, bx, 0, bz, byaw, sx, 1.16, -4.8, 0.32, 1.08, 5.6, matBusTeal, true);
        art.addLocalBox(wb, bx, 0, bz, byaw, sx, 1.16, 4.8, 0.32, 1.08, 5.6, matBusTeal, true);
        // Amber-gold 1950s livery beltline strictly OUTSIDE side walls (±2.02 > ±1.98)
        art.addLocalBox(wb, bx, 0, bz, byaw, sign * 2.02, 1.48, -4.8, 0.06, 0.22, 5.4, matBusGold, false);
        art.addLocalBox(wb, bx, 0, bz, byaw, sign * 2.02, 1.48, 4.8, 0.06, 0.22, 5.4, matBusGold, false);
        for (const pz of [-7.5, -2.2, 2.2, 7.5]) {
          art.addLocalBox(wb, bx, 0, bz, byaw, sx, 2.45, pz, 0.30, 1.50, 0.36, matBusCream, false);
        }
        // Subtle tinted bus window panes strictly between pillars
        art.addLocalBox(wb, bx, 0, bz, byaw, sx, 2.45, -4.85, 0.06, 1.32, 4.8, matGlass, false);
        art.addLocalBox(wb, bx, 0, bz, byaw, sx, 2.45, 4.85, 0.06, 1.32, 4.8, matGlass, false);
      }
      // Bus chrome bumpers, front grille, headlights, taillights, roof vents, side steps & rear roof climb step
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 0.56, 8.14, 4.1, 0.32, 0.30, matChrome, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 0.56, -8.14, 4.1, 0.32, 0.30, matChrome, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, -1.35, 1.05, 8.02, 0.50, 0.30, 0.08, matHeadlight, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, 1.35, 1.05, 8.02, 0.50, 0.30, 0.08, matHeadlight, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, -1.35, 1.05, -8.02, 0.50, 0.28, 0.08, matTaillight, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, 1.35, 1.05, -8.02, 0.50, 0.28, 0.08, matTaillight, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 3.66, -3.4, 1.9, 0.28, 2.6, matHvac, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 3.66, 3.4, 1.9, 0.28, 2.6, matHvac, false);
      art.addLocalBox(wb, bx, 0, bz, byaw, -2.4, 0.24, 0, 0.8, 0.48, 3.8, matDarkSteel, true);
      art.addLocalBox(wb, bx, 0, bz, byaw, 2.4, 0.24, 0, 0.8, 0.48, 3.8, matDarkSteel, true);
      art.addLocalBox(wb, bx, 0, bz, byaw, 0, 0.95, -8.55, 2.4, 1.90, 1.1, matCrateSteel, true);
      if (T) {
        const busWheels = new T.Group();
        busWheels.position.set(bx, 0, bz);
        busWheels.rotation.y = byaw;
        const wGeo = new T.CylinderGeometry(0.56, 0.56, 0.40, 12);
        wGeo.rotateZ(Math.PI * 0.5);
        for (const wz of [-5.2, 5.2]) {
          for (const wx of [-1.96, 1.96]) {
            const w = new T.Mesh(wGeo, matTire);
            w.position.set(wx, 0.56, wz);
            w.matrixAutoUpdate = false; w.updateMatrix();
            busWheels.add(w);
          }
        }
        wb.group.add(busWheels);
      }

      // 2. Iconic 1950s Atomic Moving Semi-Truck (East-Center: walk-through cargo + 1.30m SLIDE-UNDER BELLY!)
      const tx = 9.6, tz = -7.5, tyaw = -0.22;
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 0.62, 7.8, 3.8, 1.24, 1.8, matTruckRed, true);    // Hood 1.24m
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 1.55, 5.6, 3.9, 3.10, 2.6, matTruckRed, true);    // Cab (top 3.10)
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 2.32, 6.96, 3.2, 1.05, 0.12, matGlass, false);    // Windshield
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 0.66, 8.76, 3.0, 0.82, 0.14, matDarkSteel, false);// Grille
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 0.36, 8.94, 4.0, 0.34, 0.30, matChrome, false);   // Chrome bumper
      art.addLocalBox(wb, tx, 0, tz, tyaw, -1.45, 0.78, 8.76, 0.44, 0.28, 0.10, matHeadlight, false);
      art.addLocalBox(wb, tx, 0, tz, tyaw, 1.45, 0.78, 8.76, 0.44, 0.28, 0.10, matHeadlight, false);
      // Rear axle block anchoring trailer rear (leaves exact 8.0m wide x 1.30m tall slide-under gap!)
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 0.65, -6.9, 3.6, 1.30, 2.0, matDarkSteel, true);
      // Raised Oak-Plank Cargo Deck (bottom at exact y = 1.30m, top at y = 1.62m!)
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 1.46, -1.7, 3.9, 0.32, 12.2, matHardwood, true);
      // Hazard-striped steel side skirt flagging the 1.30m slide-under belly!
      art.addLocalBox(wb, tx, 0, tz, tyaw, -2.02, 1.46, -0.8, 0.14, 0.32, 9.6, matHazard, false);
      art.addLocalBox(wb, tx, 0, tz, tyaw, 2.02, 1.46, -0.8, 0.14, 0.32, 9.6, matHazard, false);
      // Corrugated Cream Cargo Box walls & walkable roof (top at y = 3.82m, open rear + East side doorway!)
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 3.66, -1.7, 4.1, 0.32, 12.4, matTruckBox, true);
      art.addLocalBox(wb, tx, 0, tz, tyaw, 0, 2.56, 4.22, 3.9, 1.88, 0.32, matTruckBox, true);
      art.addLocalBox(wb, tx, 0, tz, tyaw, -1.82, 2.56, -1.8, 0.30, 1.88, 11.7, matTruckBox, true);
      art.addLocalBox(wb, tx, 0, tz, tyaw, 1.82, 2.56, -5.2, 0.30, 1.88, 4.8, matTruckBox, true);
      art.addLocalBox(wb, tx, 0, tz, tyaw, 1.82, 2.56, 1.8, 0.30, 1.88, 4.6, matTruckBox, true);
      // Atomic-Teal moving-company livery stripe strictly outside West cargo wall (-2.02)
      art.addLocalBox(wb, tx, 0, tz, tyaw, -2.02, 2.58, -1.8, 0.06, 0.52, 11.2, matTruckStripe, false);
      const tcy = Math.cos(tyaw), tsy = Math.sin(tyaw);
      wb.addRamp(
        [tx + (-10.8) * tsy, 0.02, tz + (-10.8) * tcy],
        [tx + (-7.75) * tsy, 1.62, tz + (-7.75) * tcy],
        3.4, matDarkSteel, 0.25
      );
      if (T) {
        const truckWheels = new T.Group();
        truckWheels.position.set(tx, 0, tz);
        truckWheels.rotation.y = tyaw;
        const wGeo = new T.CylinderGeometry(0.58, 0.58, 0.42, 12);
        wGeo.rotateZ(Math.PI * 0.5);
        for (const wz of [-6.9, 5.4, 7.6]) {
          for (const wx of [-1.96, 1.96]) {
            const w = new T.Mesh(wGeo, matTire);
            w.position.set(wx, 0.58, wz);
            w.matrixAutoUpdate = false; w.updateMatrix();
            truckWheels.add(w);
          }
        }
        wb.group.add(truckWheels);
      }

      // 3. North & South Alley 1950s Two-Tone Retro Sedans (exact 1.24m hood/trunk headglitch!)
      const addStylizedSedan = (sx, sz, syaw, paintMat) => {
        art.addLocalBox(wb, sx, 0, sz, syaw, 0, 0.62, 0, 2.4, 1.24, 5.4, paintMat, true);
        art.addLocalBox(wb, sx, 0, sz, syaw, 0, 1.56, -0.2, 2.08, 0.62, 2.56, matGlass, true);
        art.addLocalBox(wb, sx, 0, sz, syaw, 0, 1.94, -0.2, 2.16, 0.14, 2.66, matBusCream, true);
        art.addLocalBox(wb, sx, 0, sz, syaw, 0, 0.46, 2.84, 2.48, 0.28, 0.24, matChrome, false);
        art.addLocalBox(wb, sx, 0, sz, syaw, 0, 0.46, -2.84, 2.48, 0.28, 0.24, matChrome, false);
        if (T) {
          const wg = new T.Group();
          wg.position.set(sx, 0, sz);
          wg.rotation.y = syaw;
          const wGeo = new T.CylinderGeometry(0.42, 0.42, 0.30, 10);
          wGeo.rotateZ(Math.PI * 0.5);
          for (const wz of [-1.7, 1.7]) {
            for (const wx of [-1.22, 1.22]) {
              const w = new T.Mesh(wGeo, matTire);
              w.position.set(wx, 0.42, wz);
              w.matrixAutoUpdate = false; w.updateMatrix();
              wg.add(w);
            }
          }
          wb.group.add(wg);
        }
      };
      addStylizedSedan(13.0, -24.5, 0.28, matSedanBlue);
      addStylizedSedan(-13.0, 24.5, 0.28, matSedanCoral);

      // Mid flank 1.24m angled brick planters with low manicured hedge accents
      wb.addRotBox(-13.2, 0.62, -14.5, 4.2, 1.24, 1.6, 0.22, matBrick, true);
      wb.addRotBox(-13.2, 1.32, -14.5, 3.7, 0.16, 1.15, 0.22, matHedge, false);
      wb.addRotBox(13.2, 0.62, 14.5, 4.2, 1.24, 1.6, 0.22, matBrick, true);
      wb.addRotBox(13.2, 1.32, 14.5, 3.7, 0.16, 1.15, 0.22, matHedge, false);

      // Iconic Nuketown Welcome Signboard & 1950s Test Mannequins (non-colliding storytelling props!)
      art.addSignBoard(wb, 10.5, 3.2, -35.8, 5.4, 2.4, 0, '#1f495c', '#f4efe2', 'NUKETOWN', 'POPULATION · 0010');
      wb.addBox(8.3, 1.0, -35.8, 0.26, 2.0, 0.26, matDarkSteel, false);
      wb.addBox(12.7, 1.0, -35.8, 0.26, 2.0, 0.26, matDarkSteel, false);
      art.addMannequin(wb, -36.5, 0.0, 26.0, 0.8, 0x3b6e8c);
      art.addMannequin(wb, 36.5, 0.0, -26.0, -2.3, 0xc9523b);
      art.addMannequin(wb, -21.5, 0.0, -21.0, 0.4, 0xd8a33a);
      art.addMannequin(wb, 21.5, 0.0, 21.0, -2.7, 0x4b876a);

      // -----------------------------------------------------------------------
      // ARCHITECTURAL MOVEMENT INTEGRATION (ZERO JUMP PADS!)
      // 1) Fluted Test-Site Blast-Shield Wallrun Shear Walls (wallrun pattern)
      // 2) Riveted Steel Overhead Mid Grapple Gantry (y = 11.8m) + 4 Floodlight Poles
      // -----------------------------------------------------------------------
      wb.addRotBox(0, 2.3, -37.6, 0.7, 4.6, 36.0, Math.PI * 0.5, matWallrun, true);
      wb.addRotBox(0, 2.3, 37.6, 0.7, 4.6, 36.0, Math.PI * 0.5, matWallrun, true);
      wb.addRotBox(-19.0, 2.2, -24.0, 0.7, 4.4, 11.5, 0.26, matWallrun, true);
      wb.addRotBox(19.0, 2.2, 24.0, 0.7, 4.4, 11.5, 0.26, matWallrun, true);
      wb.addBox(-57.6, 2.3, 18.0, 0.7, 4.6, 18.0, matWallrun, true);
      wb.addBox(57.6, 2.3, -18.0, 0.7, 4.6, 18.0, matWallrun, true);

      // OVERHEAD MID STREET TEST-SITE GRAPPLE GANTRY (y = 11.8m spanning roof-to-roof!)
      wb.addBox(-19.5, 10.2, 0.0, 0.9, 3.6, 0.9, matDarkSteel, true);
      wb.addBox(19.5, 10.2, 0.0, 0.9, 3.6, 0.9, matDarkSteel, true);
      wb.addBox(0.0, 11.8, 0.0, 40.0, 0.8, 0.8, matGrappleRail, true); // Full 40m Grapple Crossbeam!
      wb.addBox(0.0, 12.26, 0.0, 39.2, 0.14, 0.88, matHazard, false);

      // 4 Corner Test-Site Floodlight Grapple Anchors (y = 10.5m)
      for (const [px, pz] of [[-48, -32], [48, 32], [-48, 32], [48, -32]]) {
        wb.addBox(px, 5.1, pz, 0.48, 10.2, 0.48, matDarkSteel, true);
        wb.addBox(px, 10.5, pz, 2.8, 0.65, 0.65, matGrappleRail, true);
        wb.addBox(px, 10.92, pz, 1.8, 0.22, 0.42, matHeadlight, false);
      }

      // -----------------------------------------------------------------------
      // PROTECTED BACKYARDS (West & East Spawn Pockets with 3 Exit Routes!)
      // -----------------------------------------------------------------------
      // West Backyard: Cedar privacy screen, Mint garden shed with shingle cap, brick planter
      wb.addBox(-52.5, 1.3, 0.0, 0.9, 2.6, 8.2, matFence, true);
      wb.addBox(-52.0, 1.7, -22.0, 6.0, 3.4, 5.4, matHouseMint, true);
      wb.addBox(-52.0, 3.52, -22.0, 6.3, 0.24, 5.7, matRoofShingle, false);
      wb.addBox(-48.4, 0.85, -22.0, 1.2, 1.7, 2.2, matCrateSteel, true);
      wb.addBox(-50.0, 0.62, 14.0, 3.8, 1.24, 5.6, matBrick, true);
      wb.addBox(-50.0, 1.32, 14.0, 3.2, 0.16, 5.0, matHedge, false);

      // East Backyard (180° rotational mirror): Cedar screen, Yellow garden shed, brick planter
      wb.addBox(52.5, 1.3, 0.0, 0.9, 2.6, 8.2, matFence, true);
      wb.addBox(52.0, 1.7, 22.0, 6.0, 3.4, 5.4, matHouseYellow, true);
      wb.addBox(52.0, 3.52, 22.0, 6.3, 0.24, 5.7, matRoofShingle, false);
      wb.addBox(48.4, 0.85, 22.0, 1.2, 1.7, 2.2, matCrateSteel, true);
      wb.addBox(50.0, 0.62, -14.0, 3.8, 1.24, 5.6, matBrick, true);
      wb.addBox(50.0, 1.32, -14.0, 3.2, 0.16, 5.0, matHedge, false);
    }

    // 12 Team A (West Backyard), 12 Team B (East Backyard), 12 FFA Spawns
    // Opposing primary spawn distance: hypot(110, 16) = 111.2m (>= 90m contract, ~2.5-3.5s clash!)
    const teamASpawns = [
      { x: -55, y: 0.1, z: -8, yaw: -Math.PI * 0.5 },
      { x: -55.5, y: 0.1, z: 0, yaw: -Math.PI * 0.5 },
      { x: -55, y: 0.1, z: 8, yaw: -Math.PI * 0.5 },
      { x: -53, y: 0.1, z: -30, yaw: -Math.PI * 0.42 },
      { x: -44, y: 0.1, z: -30, yaw: -Math.PI * 0.44 },
      { x: -44, y: 0.1, z: -14, yaw: -Math.PI * 0.48 },
      { x: -53, y: 0.1, z: 24, yaw: -Math.PI * 0.56 },
      { x: -53, y: 0.1, z: 32, yaw: -Math.PI * 0.58 },
      { x: -44, y: 0.1, z: 30, yaw: -Math.PI * 0.55 },
      { x: -44, y: 0.1, z: 14, yaw: -Math.PI * 0.52 },
      { x: -42, y: 0.1, z: -24, yaw: -Math.PI * 0.46 },
      { x: -55, y: 0.1, z: -14, yaw: -Math.PI * 0.48 }
    ];
    const teamBSpawns = teamASpawns.map((s) => ({
      x: -s.x,
      y: s.y,
      z: -s.z,
      yaw: s.yaw + Math.PI
    }));
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -24, y: 0.1, z: -32, yaw: 0.3 },
      { x: 24, y: 0.1, z: 32, yaw: Math.PI + 0.3 },
      { x: -24, y: 0.1, z: 32, yaw: Math.PI - 0.3 },
      { x: 24, y: 0.1, z: -32, yaw: -0.3 },
      { x: -27, y: 4.5, z: -1.0, yaw: -Math.PI * 0.5 },
      { x: 27, y: 4.5, z: 1.0, yaw: Math.PI * 0.5 },
      teamASpawns[3], teamBSpawns[3],
      { x: 0, y: 0.1, z: -33, yaw: 0 },
      { x: 0, y: 0.1, z: 33, yaw: Math.PI }
    ];

    // 26 Multi-Level Bot Navigation Nodes (Yards, Alleys, Mid, 1F, 2F, & Tier -1 Bunker at y = -4.9m!)
    const botNodes = [
      // West Backyard, Garage & House (Ground + 2F)
      { x: -54, y: 0.1, z: 0 }, { x: -45, y: 0.1, z: -24 }, { x: -45, y: 0.1, z: 24 },
      { x: -27, y: 0.1, z: -11.5 }, { x: -27, y: 0.1, z: 1.5 }, { x: -27, y: 4.5, z: 0.5 },
      // Mid Street & N/S Flanks
      { x: -16, y: 0.1, z: -28 }, { x: 0, y: 0.1, z: -33 }, { x: 16, y: 0.1, z: -28 },
      { x: -15, y: 0.1, z: 0 }, { x: 0, y: 0.1, z: -9 }, { x: 0, y: 0.1, z: 9 }, { x: 15, y: 0.1, z: 0 },
      { x: -16, y: 0.1, z: 28 }, { x: 0, y: 0.1, z: 33 }, { x: 16, y: 0.1, z: 28 },
      // East House, Garage & Backyard (Ground + 2F)
      { x: 27, y: 0.1, z: 11.5 }, { x: 27, y: 0.1, z: -1.5 }, { x: 27, y: 4.5, z: -0.5 },
      { x: 45, y: 0.1, z: -24 }, { x: 45, y: 0.1, z: 24 }, { x: 54, y: 0.1, z: 0 },
      // Tier -1 Spacious Underground Fallout Bunker (y = -5.0m floor)
      { x: -22, y: -4.9, z: 0 }, { x: 0, y: -4.9, z: 0 }, { x: 22, y: -4.9, z: 0 },
      { x: 0, y: -4.9, z: -11 }, { x: 0, y: -4.9, z: 11 }
    ];

    const radarZones = [
      { x: -27, z: 2.5, w: 16, d: 18, color: 'rgba(76, 166, 154, 0.44)' },  // West Mint House
      { x: -27, z: -11.5, w: 15, d: 10, color: 'rgba(76, 166, 154, 0.30)' }, // West Garage
      { x: 27, z: -2.5, w: 16, d: 18, color: 'rgba(220, 176, 76, 0.44)' },  // East Yellow House
      { x: 27, z: 11.5, w: 15, d: 10, color: 'rgba(220, 176, 76, 0.30)' },  // East Garage
      { x: -9.6, z: 7.5, w: 4.5, d: 16, color: 'rgba(53, 120, 107, 0.48)' }, // Municipal Bus
      { x: 9.6, z: -7.5, w: 4.5, d: 16.5, color: 'rgba(196, 72, 53, 0.46)' }, // Moving Truck
      { x: 0, z: 0, w: 15, d: 15, color: 'rgba(129, 136, 144, 0.36)' },      // Fallout Bunker Mid
      { x: 0, z: 0, w: 36, d: 76, color: 'rgba(63, 70, 79, 0.22)' }          // Cul-de-sac Asphalt
    ];

    return {
      id: 'arena_nuketown',
      theme: 'nuketown',
      isArena: true,
      course: null,
      bound: 66,
      killY: -14,
      voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns,
      arenaSpawns: ffaSpawns,
      teamASpawns,
      teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones,
      botNodes,
      minimapBounds: { minX: -60, maxX: 60, minZ: -40, maxZ: 40 },
      previewWaypoints: [
        [-48, 20, -32], [0, 16, -34], [48, 20, 32], [0, 18, 36]
      ]
    };
  }

  // =========================================================================
  // MAP 2: RUST (arena_rust) — 148m x 148m Authentic Desert Oil Compound
  // Matches isometric reference: 3-tier tower, diagonal ramp, twin curving
  // overhead pipes, red/white SW & South tank pads, SE twin red containers,
  // East teal container/booth, NW blue garage, and shadowed crawl-under!
  // =========================================================================
  function buildArenaRust(opts) {
    const wb = getBuilder(opts, 'rust');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#6e94b5', mid: '#c6b79c', horizon: '#e6cea6', ground: '#b8986c', sun: '#fff0c7'
      });

      const desertDirt = art.getMat('sand', 0xc9ab7e, { roughness: 0.94, tileSize: 10 });
      const darkSteel = art.getMat('grate', 0x3b3530, { roughness: 0.72, metalness: 0.42, tileSize: 4 });
      const rustMetal = art.getMat('corrugated', 0x8f5d3e, { roughness: 0.78, metalness: 0.28, tileSize: 4 });
      const pipeTan = art.getMat('solid', 0xb6956a, { roughness: 0.72, metalness: 0.22 });
      const concretePad = art.getMat('concrete', 0xc8c0b2, { roughness: 0.86, tileSize: 5 });
      const redTrim = art.getMat('solid', 0xa63832, { roughness: 0.72, metalness: 0.14 });
      const whitePanel = art.getMat('stucco', 0xe5dfd2, { roughness: 0.82, tileSize: 4 });
      const blueGarage = art.getMat('corrugated', 0x457b9d, { roughness: 0.74, metalness: 0.22, tileSize: 4 });
      const fenceWall = art.getMat('concrete', 0x99866d, { roughness: 0.9, tileSize: 6 });

      // Outside-the-fence desert oil field, sand dunes & distant mesas
      art.addDesertHorizon(wb, 108, 0xcfa978, 0xa8825a);

      // Playable 148m x 148m square compound ground (x: -74..+74, z: -74..+74)
      wb.addBox(0, -0.5, 0, 148, 1.0, 148, desertDirt, true);

      // Perimeter compound blast walls (E/W trimmed cleanly so 4 corners NEVER Z-fight!)
      wb.addBox(0, 2.5, -73.6, 148, 5.0, 0.9, fenceWall, true);
      wb.addBox(0, 2.5, 73.6, 148, 5.0, 0.9, fenceWall, true);
      wb.addBox(-73.6, 2.5, 0, 0.9, 5.0, 146.2, fenceWall, true);
      wb.addBox(73.6, 2.5, 0, 0.9, 5.0, 146.2, fenceWall, true);
      art.addWallrunShearWall(wb, -72.5, 0, -18, 30, 4.8, 0, 0x9e8c74, 0xc9523b);
      art.addWallrunShearWall(wb, 72.5, 0, 18, 30, 4.8, 0, 0x9e8c74, 0x457b9d);

      // -----------------------------------------------------------------------
      // CENTRAL 3-TIER STEEL OIL DERRICK TOWER (22m x 22m base, 23m tall!)
      // Open shadowed under-tower crawl/slide pocket beneath y = 5.4m!
      // -----------------------------------------------------------------------
      for (const sx of [-10.35, 10.35]) {
        for (const sz of [-10.35, 10.35]) {
          wb.addBox(sx, 8.4, sz, 1.25, 16.8, 1.25, darkSteel, true);
        }
      }
      // Under-tower low steel baffle & valve boxes (classic Rust rat-play cover!)
      wb.addBox(0, 0.65, 0, 3.8, 1.3, 3.8, rustMetal, true);
      wb.addBox(-5.2, 0.62, 5.2, 2.6, 1.24, 2.6, concretePad, true);
      wb.addBox(5.2, 0.62, -5.2, 2.6, 1.24, 2.6, concretePad, true);

      // TIER 1 Catwalk Deck (y = 5.4m) — open walk-under beneath!
      wb.addThinDeck(0, 5.4, 0, 20.6, 20.6, darkSteel, 0.65);
      // Corner half-wall headglitches strictly atop Tier 1
      wb.addBox(-5.4, 5.4 + 0.65, -10.0, 7.6, 1.26, 0.44, whitePanel, true);
      wb.addBox(5.4, 5.4 + 0.65, 10.0, 7.6, 1.26, 0.44, whitePanel, true);
      wb.addBox(-10.0, 5.4 + 0.65, 5.4, 0.44, 1.26, 7.6, rustMetal, true);
      wb.addBox(10.0, 5.4 + 0.65, -5.4, 0.44, 1.26, 7.6, rustMetal, true);

      // TIER 2 Mid Control Deck (y = 11.0m)
      wb.addThinDeck(0, 11.0, 0, 16.4, 16.4, darkSteel, 0.65);
      wb.addBox(0, 11.0 + 0.65, -7.8, 9.0, 1.26, 0.44, whitePanel, true);
      wb.addBox(0, 11.0 + 0.65, 7.8, 9.0, 1.26, 0.44, whitePanel, true);
      wb.addBox(7.8, 11.0 + 0.65, 0, 0.44, 1.26, 9.0, whitePanel, true);

      // TIER 3 Top Crow's Nest Sniper Box (y = 16.6m) with Iconic Red-Flame Oil Emblem!
      wb.addThinDeck(0, 16.6, 0, 11.4, 11.4, darkSteel, 0.65);
      wb.addBox(0, 16.6 + 0.65, -5.4, 7.2, 1.26, 0.44, whitePanel, true);
      wb.addBox(0, 16.6 + 0.65, 5.4, 7.2, 1.26, 0.44, whitePanel, true);
      wb.addBox(-5.4, 16.6 + 0.65, 0, 0.44, 1.26, 7.2, whitePanel, true);
      wb.addBox(5.4, 16.6 + 0.65, 0, 0.44, 1.26, 7.2, whitePanel, true);
      // Iconic white oil-company tower box + red collar + chimney stack rising cleanly above Tier 3
      wb.addBox(0, 21.1, 0, 7.4, 4.2, 7.4, whitePanel, true);
      wb.addBox(0, 18.85, 0, 7.6, 0.46, 7.6, redTrim, false);
      art.addSignBoard(wb, 0, 21.2, 3.92, 5.4, 3.0, 0, '#f2ede2', '#b8352a', 'RUST OIL', 'RIG 01');
      art.addSignBoard(wb, 0, 21.2, -3.92, 5.4, 3.0, Math.PI, '#f2ede2', '#b8352a', 'RUST OIL', 'RIG 01');
      if (root.THREE) {
        const stack = new root.THREE.Mesh(new root.THREE.CylinderGeometry(1.1, 1.35, 7.5, 12), darkSteel);
        stack.position.set(0, 26.95, 0);
        wb.group.add(stack);
      }

      // 3 SMOOTH ASCENT ROUTES UP THE DERRICK (All <= 30° slope, zero snagging!):
      // 1. Iconic Long Diagonal West/SW Pipe Ramp (matching the exact Rust diagram!)
      wb.addRamp([-36, 0.05, 22], [-10.5, 11.0, 0], 4.2, pipeTan, 0.9);
      // 2. Wide Grated Staircases wrapping Ground -> Tier 1 -> Tier 2 -> Tier 3
      wb.addStaircase(21, 0.0, 10, 10.5, 5.4, 10, 4.0, darkSteel);
      wb.addStaircase(-10, 5.4, -10.5, 8, 11.0, -10.5, 3.8, darkSteel);
      wb.addStaircase(8, 11.0, -6.5, 8, 16.6, 5.5, 3.6, darkSteel);
      // 3. North-Side Ground Stair to Tier 1
      wb.addStaircase(-16, 0.0, -21, -8, 5.4, -10.5, 4.0, darkSteel);

      // -----------------------------------------------------------------------
      // TWIN CURVING OVERHEAD OIL PIPELINES (North Control House -> NE -> East!)
      // Clean steel flange collars at pipe elbows so angled pipe segments never Z-fight!
      // -----------------------------------------------------------------------
      wb.addRamp([-12, 9.6, -54], [26, 9.6, -40], 3.4, pipeTan, 2.2);
      wb.addRamp([26, 9.6, -40], [52, 6.2, -16], 3.4, pipeTan, 2.2);
      wb.addRamp([52, 6.2, -16], [62, 0.2, 6], 3.4, pipeTan, 2.2);
      // Elbow flange collars + support trestle legs strictly underneath pipe underside
      wb.addBox(26, 8.5, -40, 4.1, 2.7, 4.1, darkSteel, false);
      wb.addBox(52, 5.1, -16, 4.1, 2.7, 4.1, darkSteel, false);
      for (const [px, py, pz] of [[8, 7.4, -47], [26, 7.1, -40], [42, 5.6, -26]]) {
        wb.addBox(px, py * 0.5, pz, 1.1, py, 1.1, darkSteel, true);
      }
      // Secondary Branch Pipe from Tower Tier 2 -> East Flank Deck
      wb.addRamp([8.5, 10.8, -5], [38, 6.4, -14], 2.8, pipeTan, 1.8);
      wb.addBox(38, 2.3, -14, 1.1, 4.6, 1.1, darkSteel, true);

      // -----------------------------------------------------------------------
      // ALL 6 ICONIC QUADRANT STRUCTURES (Cleanly stacked two-tone pads — zero Z-fighting!)
      // -----------------------------------------------------------------------
      // 1. SW Elevated Red-and-White Oil Tank Platform (x = -46, z = +42)
      wb.addBox(-46, 0.75, 42, 22.0, 1.50, 18.0, redTrim, true);
      wb.addBox(-46, 2.25, 42, 22.4, 1.50, 18.4, concretePad, true);
      wb.addStaircase(-29.5, 0.0, 42, -34.8, 3.0, 42, 4.0, darkSteel);
      art.addOilTank(wb, -48, 3.02, 38, 2.8, 12.0, Math.PI * 0.5, 0xede8dc, 0xb84232, false);
      art.addOilTank(wb, -45, 3.02, 46, 1.4, 7.5, Math.PI * 0.5, 0xded9cc, 0x3b6e8c, false);

      // 2. South-Central Red-Trimmed Pumping Platform (x = -6, z = +54)
      wb.addBox(-6, 0.75, 54, 20.0, 1.50, 16.0, redTrim, true);
      wb.addBox(-6, 2.25, 54, 20.4, 1.50, 16.4, concretePad, true);
      wb.addStaircase(-21.5, 0.0, 54, -16.2, 3.0, 54, 3.8, darkSteel);
      wb.addStaircase(9.5, 0.0, 54, 4.2, 3.0, 54, 3.8, darkSteel);
      art.addOilTank(wb, -9, 3.02, 54, 2.2, 5.2, 0, 0x8f98a0, 0xd89336, true);
      art.addOilTank(wb, -3, 3.02, 54, 1.9, 4.6, 0, 0x8f98a0, 0x457b9d, true);

      // 3. SE Twin Red Walk-Through Shipping Containers + Gray Fuel Tank
      art.addShippingContainer(wb, 44, 0, 42, 0.08, 0xb23e36, true, 15, 4.8, 4.4);
      art.addShippingContainer(wb, 52, 0, 42, 0.08, 0x9c322b, true, 15, 4.8, 4.4);
      art.addOilTank(wb, 22, 0, 46, 2.4, 10.5, 0.6, 0x7c848c, 0x3b3530, false);

      // 4. East Light-Teal Container & Low Industrial Shed beneath the Pipes
      art.addShippingContainer(wb, 48, 0, 4, 0.35, 0x5c8fa1, false, 14, 4.6, 4.3);
      wb.addBuilding(46, 0, -10, 11, 4.6, 10, {
        wallMat: concretePad, trimMat: darkSteel, roofMat: darkSteel,
        doors: [{ side: 'W', offset: 0, width: 4.0, height: 3.6 }, { side: 'S', offset: 0, width: 4.0, height: 3.6 }],
        windows: [{ side: 'N', offset: 0, width: 4.2, sillH: 1.24, headH: 3.4 }]
      });

      // 5. NW Blue Double-Bay Corrugated Warehouse/Garage (open front bays!)
      wb.addBuilding(-44, 0, -42, 22, 5.6, 16, {
        wallMat: blueGarage, trimMat: darkSteel, roofMat: darkSteel,
        openSides: ['S'],
        doors: [{ side: 'E', offset: 0, width: 4.6, height: 4.0 }, { side: 'W', offset: 0, width: 4.6, height: 4.0 }]
      });
      wb.addBox(-44, 0.65, -43, 4.2, 1.3, 3.2, rustMetal, true);

      // 6. North Dark-Steel Pump House (at start of main pipeline) + West Tan Container
      wb.addBuilding(-14, 0, -56, 14, 9.6, 13, {
        wallMat: darkSteel, trimMat: rustMetal, roofMat: darkSteel,
        doors: [{ side: 'S', offset: 0, width: 4.2, height: 3.8 }, { side: 'W', offset: 0, width: 4.0, height: 3.8 }],
        windows: [{ side: 'E', offset: 0, width: 4.4, sillH: 5.8, headH: 8.2 }]
      });
      art.addShippingContainer(wb, -56, 0, 8, 0.04, 0xd4cbb8, true, 15, 4.6, 4.4);

      // Mid-South Twin Low Industrial Shacks right below the tower (matching diagram!)
      wb.addBuilding(-12, 0, 20, 10, 4.4, 9.5, {
        wallMat: concretePad, trimMat: redTrim, roofMat: darkSteel,
        doors: [{ side: 'N', offset: 0, width: 4.0, height: 3.6 }, { side: 'S', offset: 0, width: 4.0, height: 3.6 }]
      });
      wb.addBuilding(8, 0, 22, 10, 4.4, 9.5, {
        wallMat: concretePad, trimMat: redTrim, roofMat: darkSteel,
        doors: [{ side: 'W', offset: 0, width: 4.0, height: 3.6 }, { side: 'E', offset: 0, width: 4.0, height: 3.6 }]
      });

      // Rhythmic FPS headglitch cover clusters (concrete barriers & crates around mid lanes)
      const covers = [
        [-32, -16, 5.2, 1.28, 1.6, 0.3], [28, 22, 5.2, 1.28, 1.6, -0.4],
        [-28, 4, 4.8, 1.28, 1.8, 0.0], [26, -24, 5.0, 1.28, 1.6, 0.5],
        [-48, -14, 4.4, 1.28, 1.6, 0.2], [58, -32, 4.8, 1.28, 1.6, -0.2]
      ];
      for (const [cx, cz, cw, ch, cd, yaw] of covers) {
        wb.addRotBox(cx, ch * 0.5, cz, cw, ch, cd, yaw, concretePad, true);
      }

      // Outside-the-fence oil field silhouettes (pumpjacks, refinery towers & crane!)
      for (const [ox, oz] of [[-110, -85], [112, -92], [-108, 96], [114, 88]]) {
        wb.addBox(ox, 16, oz, 8, 32, 8, darkSteel, false);
        wb.addBox(ox, 33, oz, 14, 3, 5, rustMetal, false);
      }
    }

    // 12 Team A (SW Loading Side), 12 Team B (NE Pipeline Gate Side), 12 FFA Spawns
    const teamASpawns = [
      { x: -64, y: 0.1, z: 60, yaw: -Math.PI * 0.75 },
      { x: -50, y: 0.1, z: 64, yaw: Math.PI * 0.9 },
      { x: -64, y: 0.1, z: 42, yaw: -Math.PI * 0.6 },
      { x: -32, y: 0.1, z: 64, yaw: Math.PI },
      { x: -64, y: 0.1, z: 24, yaw: -Math.PI * 0.5 },
      { x: -24, y: 0.1, z: 44, yaw: -Math.PI * 0.85 },
      { x: -64, y: 0.1, z: -8, yaw: -Math.PI * 0.5 },
      { x: -46, y: 3.1, z: 42, yaw: -Math.PI * 0.75 },
      { x: -60, y: 0.1, z: 54, yaw: -Math.PI * 0.72 },
      { x: -36, y: 0.1, z: 58, yaw: Math.PI * 0.92 },
      { x: -66, y: 0.1, z: 32, yaw: -Math.PI * 0.58 },
      { x: -56, y: 0.1, z: 66, yaw: -Math.PI * 0.8 }
    ];
    const teamBSpawns = [
      { x: 64, y: 0.1, z: -60, yaw: Math.PI * 0.25 },
      { x: 48, y: 0.1, z: -64, yaw: 0.15 },
      { x: 64, y: 0.1, z: -40, yaw: Math.PI * 0.42 },
      { x: 28, y: 0.1, z: -64, yaw: 0.05 },
      { x: 64, y: 0.1, z: -20, yaw: Math.PI * 0.5 },
      { x: 18, y: 0.1, z: -50, yaw: 0.2 },
      { x: 64, y: 0.1, z: 20, yaw: Math.PI * 0.55 },
      { x: 42, y: 0.1, z: -56, yaw: 0.22 },
      { x: 60, y: 0.1, z: -50, yaw: Math.PI * 0.3 },
      { x: 34, y: 0.1, z: -60, yaw: 0.12 },
      { x: 66, y: 0.1, z: -30, yaw: Math.PI * 0.46 },
      { x: 54, y: 0.1, z: -66, yaw: 0.2 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -62, y: 0.1, z: -60, yaw: -Math.PI * 0.25 },
      { x: 62, y: 0.1, z: 60, yaw: Math.PI * 0.75 },
      { x: -62, y: 0.1, z: -12, yaw: -Math.PI * 0.5 },
      { x: 62, y: 0.1, z: 18, yaw: Math.PI * 0.5 },
      { x: 0, y: 5.5, z: 8, yaw: Math.PI },
      { x: 0, y: 11.1, z: -5, yaw: 0 },
      { x: -6, y: 3.1, z: 54, yaw: Math.PI },
      { x: 28, y: 0.1, z: -36, yaw: Math.PI * 0.25 },
      { x: -34, y: 0.1, z: -26, yaw: -Math.PI * 0.25 },
      { x: 34, y: 0.1, z: 32, yaw: Math.PI * 0.75 }
    ];

    const botNodes = [
      { x: -56, y: 0.1, z: 56 }, { x: -34, y: 0.1, z: 34 }, { x: -6, y: 3.1, z: 54 },
      { x: 32, y: 0.1, z: 46 }, { x: 56, y: 0.1, z: 24 }, { x: 34, y: 0.1, z: 4 },
      { x: 56, y: 0.1, z: -48 }, { x: 28, y: 0.1, z: -48 }, { x: -14, y: 0.1, z: -44 },
      { x: -44, y: 0.1, z: -34 }, { x: -42, y: 0.1, z: 0 }, { x: -24, y: 0.1, z: 0 },
      { x: 0, y: 0.1, z: 0 }, { x: 24, y: 0.1, z: 0 }, { x: 0, y: 5.5, z: 0 },
      { x: 0, y: 11.1, z: 0 }, { x: 0, y: 16.7, z: 0 }
    ];

    const radarZones = [
      { x: 0, z: 0, w: 26, d: 26, color: 'rgba(217, 119, 6, 0.36)' }, // Central Oil Derrick Tower
      { x: -38, z: 42, w: 22, d: 18, color: 'rgba(185, 56, 50, 0.34)' }, // SW Oil Tank Pad
      { x: -6, z: 56, w: 24, d: 18, color: 'rgba(185, 56, 50, 0.34)' }, // South Tank Pad
      { x: 42, z: 34, w: 20, d: 14, color: 'rgba(185, 56, 50, 0.38)' }, // SE Twin Red Containers
      { x: 46, z: -2, w: 16, d: 16, color: 'rgba(63, 143, 139, 0.36)' }, // East Teal Container & Booth
      { x: -46, z: -38, w: 22, d: 18, color: 'rgba(69, 123, 157, 0.38)' }, // NW Blue Garage
      { x: 18, z: -48, w: 24, d: 16, color: 'rgba(148, 163, 184, 0.28)' } // North Pipe Yard
    ];

    return {
      id: 'arena_rust',
      theme: 'rust',
      isArena: true,
      course: null,
      bound: 82,
      killY: -14,
      voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns,
      arenaSpawns: ffaSpawns,
      teamASpawns,
      teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones,
      botNodes,
      minimapBounds: { minX: -76, maxX: 76, minZ: -76, maxZ: 76 },
      previewWaypoints: [
        [-62, 28, 62], [62, 24, 56], [62, 32, -62], [-62, 26, -56]
      ]
    };
  }

  const COD_MAPS = Object.freeze([
    {
      id: 'arena_nuketown',
      name: 'Nuketown',
      shortName: 'NUKETOWN',
      archetype: 'Graybox Playtest · 4-Tier Cul-de-Sac',
      pacing: 'Fast 3-Lane + Vertical',
      pacingKey: 'cqb',
      theme: 'nuketown',
      tagline: 'Color-coded graybox rework with interior stairs, underground fallout underpass, slide-under routes & grapple gantry.',
      description: 'Tightened 118m x 78m VELOCITY-calibrated graybox for pure flow playtesting. Fight across 4 interconnected tiers: fallout underpass with skylight hatch, mid bus & slide-under truck, 2-story houses with interior stairs, and exposed rooftops under the mid grapple gantry.',
      features: ['Color-Coded Graybox', 'Underground Underpass', 'Interior & Roof Routes', 'Slide & Grapple Chains'],
      voidHazard: false,
      build: buildArenaNuketown
    },
    {
      id: 'arena_rust',
      name: 'Rust',
      shortName: 'RUST',
      archetype: 'Desert Oil Refinery · Vertical Arena',
      pacing: 'Medium / Vertical Action',
      pacingKey: 'cqb',
      theme: 'rust',
      tagline: 'Iconic 3-tier oil derrick, diagonal conveyor ramp, walkable overhead pipelines & quadrant fuel pads.',
      description: 'Authentically rebuilt from the classic desert refinery compound at VELOCITY scale. Storm the 3-tier steel derrick via the diagonal ramp or grated stairs, traverse the curving overhead pipelines, or flank under the tower.',
      features: ['3-Tier Oil Derrick', 'Curving Overhead Pipes', 'Diagonal Pipe Ramp', 'Under-Tower Flank'],
      voidHazard: false,
      build: buildArenaRust
    }
  ]);

  const api = {
    COD_MAPS,
    buildArenaNuketown,
    buildArenaRust
  };

  root.CodMapCatalog = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
