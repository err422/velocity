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
      const matHouseMint     = art.getMat('siding', 0x4ca69a, { roughness: 0.80, tileSize: 4 });   // West Mint-Aqua House
      const matHouseYellow   = art.getMat('siding', 0xdcb04c, { roughness: 0.80, tileSize: 4 });   // East Sunbaked Yellow House
      const matHouseCoral    = art.getMat('siding', 0xd86b5c, { roughness: 0.80, tileSize: 4 });   // North 3rd House (Coral-Salmon Ranch)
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
      // Strictly OUTSIDE playable lot (x ±59.4, z -56.4..+39.4) so it never cuts underground!
      // -----------------------------------------------------------------------
      addSpanBox(-380, 380, -0.75, -0.15, -380, -56.4, matDesertSand, false);
      addSpanBox(-380, 380, -0.75, -0.15, 39.4, 380, matDesertSand, false);
      addSpanBox(-380, -59.4, -0.75, -0.15, -56.4, 39.4, matDesertSand, false);
      addSpanBox(59.4, 380, -0.75, -0.15, -56.4, 39.4, matDesertSand, false);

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

      // Expanded North Cul-de-Sac & 3rd House Lot (z: -56..-39, zero overlap with underpass cutouts!)
      addGround(-59, -18.0, -56, -39, matGrass);
      addGround(-18.0, 18.0, -43.5, -39, matAsphalt);
      addGround(-18.0, 18.0, -56, -43.5, matSidewalk);
      addGround(18.0, 59, -56, -39, matGrass);

      // Subtle painted cul-de-sac road markings & curb strips (raised +0.02m, non-colliding, zero Z-fighting)
      for (const rz of [-34.5, -9.2, 9.2, 34.5]) {
        wb.addBox(0, 0.015, rz, 0.34, 0.02, 4.2, matRoadLine, false);
      }
      for (const sx of [-18.18, 18.18]) {
        wb.addBox(sx, 0.04, 0, 0.32, 0.08, 76.0, matTrimCream, false);
      }

      // Perimeter 1950s Cedar Privacy Fence (4.4m tall, expanded North to z = -56 for 3rd House!)
      addSpanBox(-59, 59, 0, 4.4, -56.0, -55.3, matFence, true);
      addSpanBox(-59, 59, 0, 4.4, 38.3, 39.0, matFence, true);
      addSpanBox(-59.0, -58.3, 0, 4.4, -55.3, 38.3, matFence, true);
      addSpanBox(58.3, 59.0, 0, 4.4, -55.3, 38.3, matFence, true);
      // Crisp top fence cap beams strictly above y = 4.40 (zero overlap!)
      addSpanBox(-59, 59, 4.42, 4.64, -56.1, -55.2, matFenceCap, false);
      addSpanBox(-59, 59, 4.42, 4.64, 38.2, 39.1, matFenceCap, false);
      addSpanBox(-59.1, -58.2, 4.42, 4.64, -55.2, 38.2, matFenceCap, false);
      addSpanBox(58.2, 59.1, 4.42, 4.64, -55.2, 38.2, matFenceCap, false);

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
      // -----------------------------------------------------------------------
      // 3RD HOUSE — NORTH CUL-DE-SAC CORAL-SALMON 1950s RANCH HOUSE (x: 0, z: -48.5)
      // Completes the iconic 3-house Nuketown cul-de-sac with enterable 1F & 2F
      // sniper balcony overlooking the bus, moving truck, and central street!
      // -----------------------------------------------------------------------
      wb.addBuilding(0, 0, -48.5, 18.0, 8.2, 11.0, {
        wallMat: matHouseCoral,
        trimMat: matTrimCream,
        roofMat: matRoofShingle,
        floorMat: matHardwood,
        doors: [
          { side: 'S', offset: 0, width: 4.4, height: 3.6 },
          { side: 'W', offset: 0, width: 3.8, height: 3.5 },
          { side: 'E', offset: 0, width: 3.8, height: 3.5 }
        ],
        windows: [
          { side: 'S', offset: -5.4, width: 3.2, sillH: 1.24, headH: 3.2 },
          { side: 'S', offset: 5.4, width: 3.2, sillH: 1.24, headH: 3.2 },
          { side: 'S', offset: 0, width: 6.4, sillH: 5.1, headH: 7.4 }
        ]
      });
      // 3rd House 2nd Floor Hardwood Balcony Deck (y = 4.2m) + Smooth Interior Ramp Up
      wb.addThinDeck(0, 4.2, -46.8, 16.8, 6.2, matHardwood, 0.42);
      wb.addRamp([-6.8, 0.05, -52.0], [1.5, 4.2, -52.0], 2.8, matStairWood, 0.45);
      // 3rd House Front Porch Canopy, Red Brick Chimney & Kitchen Island Cover
      wb.addBox(0, 3.85, -42.2, 7.6, 0.28, 2.2, matRoofShingle, false);
      wb.addBox(-3.4, 1.9, -41.4, 0.24, 3.8, 0.24, matTrimCream, true);
      wb.addBox(3.4, 1.9, -41.4, 0.24, 3.8, 0.24, matTrimCream, true);
      wb.addBox(6.8, 5.4, -52.6, 1.8, 10.8, 1.8, matBrick, true);
      wb.addBox(2.4, 0.58, -48.5, 3.6, 1.16, 1.4, matCounter, true);
      // Warm 1950s porch lantern lights across all 3 houses for inviting afternoon depth
      if (T) {
        for (const [lx, ly, lz] of [[0, 3.4, -41.8], [-18.2, 3.5, 2.5], [18.2, 3.5, -2.5]]) {
          const lantern = new T.PointLight(0xffdfa8, 1.35, 22, 1.6);
          lantern.position.set(lx, ly, lz);
          wb.group.add(lantern);
        }
      }
      // North-West Driveway Retro 1950s Blue Sedan & North-East Lawn Patio Cover
      wb.addBox(-24.0, 0.68, -45.5, 2.5, 1.1, 5.4, matSedanBlue, true);
      wb.addBox(-24.0, 1.48, -45.7, 2.2, 0.65, 2.6, matGlass, true);
      wb.addBox(24.0, 0.62, -46.5, 4.2, 1.24, 4.2, matBrick, true);
      wb.addBox(24.0, 1.32, -46.5, 3.6, 0.16, 3.6, matHedge, false);

      // Move Nuketown Welcome Sign cleanly onto the expanded North-East cul-de-sac lawn
      art.addSignBoard(wb, 15.5, 3.2, -37.5, 5.4, 2.4, 0, '#1f495c', '#f4efe2', 'NUKETOWN', 'POPULATION · 0010');
      wb.addBox(13.3, 1.0, -37.5, 0.26, 2.0, 0.26, matDarkSteel, false);
      wb.addBox(17.7, 1.0, -37.5, 0.26, 2.0, 0.26, matDarkSteel, false);
      art.addMannequin(wb, -36.5, 0.0, 26.0, 0.8, 0x3b6e8c);
      art.addMannequin(wb, 36.5, 0.0, -26.0, -2.3, 0xc9523b);
      art.addMannequin(wb, -21.5, 0.0, -21.0, 0.4, 0xd8a33a);
      art.addMannequin(wb, 21.5, 0.0, 21.0, -2.7, 0x4b876a);
      art.addMannequin(wb, -8.5, 0.0, -42.5, 0.2, 0xd46a55);

      // -----------------------------------------------------------------------
      // ARCHITECTURAL MOVEMENT INTEGRATION (ZERO JUMP PADS!)
      // 1) Fluted Test-Site Blast-Shield Wallrun Shear Walls (wallrun pattern)
      // 2) Riveted Steel Overhead Mid Grapple Gantry (y = 11.8m) + 4 Floodlight Poles
      // -----------------------------------------------------------------------
      wb.addRotBox(0, 2.3, -54.6, 0.7, 4.6, 36.0, Math.PI * 0.5, matWallrun, true);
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
      { x: 0, y: -4.9, z: -11 }, { x: 0, y: -4.9, z: 11 },
      // North 3rd House (Ground & 2F Balcony)
      { x: 0, y: 0.1, z: -42 }, { x: 0, y: 0.1, z: -48.5 }, { x: 0, y: 4.3, z: -46.8 }
    ];

    const radarZones = [
      { x: -27, z: 2.5, w: 16, d: 18, color: 'rgba(76, 166, 154, 0.44)' },  // West Mint House
      { x: -27, z: -11.5, w: 15, d: 10, color: 'rgba(76, 166, 154, 0.30)' }, // West Garage
      { x: 27, z: -2.5, w: 16, d: 18, color: 'rgba(220, 176, 76, 0.44)' },  // East Yellow House
      { x: 27, z: 11.5, w: 15, d: 10, color: 'rgba(220, 176, 76, 0.30)' },  // East Garage
      { x: 0, z: -48.5, w: 18, d: 11, color: 'rgba(216, 107, 92, 0.46)' },  // North 3rd Coral House
      { x: -9.6, z: 7.5, w: 4.5, d: 16, color: 'rgba(53, 120, 107, 0.48)' }, // Municipal Bus
      { x: 9.6, z: -7.5, w: 4.5, d: 16.5, color: 'rgba(196, 72, 53, 0.46)' }, // Moving Truck
      { x: 0, z: 0, w: 15, d: 15, color: 'rgba(129, 136, 144, 0.36)' },      // Fallout Bunker Mid
      { x: 0, z: -4, w: 36, d: 84, color: 'rgba(63, 70, 79, 0.22)' }          // Cul-de-sac Asphalt
    ];

    return {
      id: 'arena_nuketown',
      theme: 'nuketown',
      isArena: true,
      course: null,
      bound: 72,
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
      minimapBounds: { minX: -60, maxX: 60, minZ: -58, maxZ: 40 },
      previewWaypoints: [
        [-48, 20, -32], [0, 16, -34], [48, 20, 32], [0, 18, 36]
      ]
    };
  }

  // =========================================================================
  // MAP 2: RUST — SUNSCORCHED REFINERY (arena_rust)
  // 100% Original 104m x 104m Golden-Hour Dust Storm Industrial Arena
  // - Centerpiece: Twin-Silo Cracking Reactor, Cross Skybridge (4.8m),
  //   Overlook Gantry (9.2m) & Shadowed Under-Reactor Slide Trench (0m)
  // - West Lane: Enterable Corrugated Foundry Hall + Interior Mezzanine (4.2m)
  //   & Exterior Weathered Steel Wallrun Plate
  // - East Lane: Elevated Pipeline Alley (4.4m Catwalk), Slide-Under Pipe
  //   Culverts (1.6m), Angled Walk-Through Containers & Storage Tanks
  // - North/South Spawn Compounds: Alpha Loading Dock & Bravo Pump Gate
  // - Atmosphere: Golden-hour dust storm sky, blazing NE Flare Stack &
  //   warm amber industrial floodlight pylons
  // =========================================================================
  function buildArenaRust(opts) {
    const wb = getBuilder(opts, 'rust');
    const art = getArt();

    if (wb && art) {
      // Golden-hour dust storm sky dome & desert mesas
      art.addSkyDome(wb.group, {
        top: '#394866',
        mid: '#c27a48',
        horizon: '#f2b76b',
        ground: '#8f5d38',
        sun: '#ffe39e'
      });
      art.addDesertHorizon(wb, 76, 0xc79563, 0x996b44);

      // Weathered Golden-Hour Industrial PBR Materials
      const desertSand   = art.getMat('sand', 0xc99c6d, { roughness: 0.94, tileSize: 8 });
      const oilAsphalt   = art.getMat('asphalt', 0x453d37, { roughness: 0.88, tileSize: 6 });
      const concretePad  = art.getMat('concrete', 0xb8a894, { roughness: 0.86, tileSize: 5 });
      const darkConcrete = art.getMat('concrete', 0x6e6257, { roughness: 0.90, tileSize: 5 });
      const darkSteel    = art.getMat('grate', 0x2f2a27, { roughness: 0.68, metalness: 0.48, tileSize: 3.5 });
      const rustIron     = art.getMat('corrugated', 0x9c4e2e, { roughness: 0.78, metalness: 0.30, tileSize: 3.5 });
      const oxidizedTeal = art.getMat('corrugated', 0x3f6e78, { roughness: 0.74, metalness: 0.24, tileSize: 3.5 });
      const ochreMetal   = art.getMat('corrugated', 0xc98a38, { roughness: 0.72, metalness: 0.22, tileSize: 3.5 });
      const pipeSteel    = art.getMat('solid', 0x9e7d5a, { roughness: 0.66, metalness: 0.36 });
      const hazardAmber  = art.getMat('solid', 0xd98a1e, { roughness: 0.58, metalness: 0.18 });
      const creamStucco  = art.getMat('stucco', 0xdccbb2, { roughness: 0.84, tileSize: 4 });
      const redAccent    = art.getMat('solid', 0xb2362a, { roughness: 0.64, metalness: 0.18 });

      const THREE = root.THREE;
      const amberGlowMat = THREE ? new THREE.MeshBasicMaterial({ color: 0xffc864 }) : hazardAmber;
      const flareCoreMat = THREE ? new THREE.MeshBasicMaterial({ color: 0xfff0b8 }) : hazardAmber;
      const flarePlumeMat = THREE ? new THREE.MeshBasicMaterial({ color: 0xff6e1a, transparent: true, opacity: 0.86 }) : redAccent;

      // Helper: Industrial Floodlight Pylon (non-colliding upper lamp head + warm light)
      const addFloodPylon = (px, pz, height, aimX, aimZ, addLight) => {
        wb.addBox(px, height * 0.5, pz, 0.55, height, 0.55, darkSteel, true);
        wb.addBox(px, 0.45, pz, 1.4, 0.9, 1.4, darkConcrete, true);
        const yaw = Math.atan2(aimX - px, aimZ - pz);
        wb.addRotBox(px, height + 0.25, pz, 2.6, 0.42, 0.55, yaw, darkSteel, false);
        wb.addRotBox(px + Math.sin(yaw) * 0.32, height + 0.12, pz + Math.cos(yaw) * 0.32, 2.2, 0.26, 0.16, yaw, amberGlowMat, false);
        if (THREE && addLight) {
          const pl = new THREE.PointLight(0xffb454, 1.85, 36, 1.5);
          pl.position.set(px + Math.sin(yaw) * 1.6, height - 0.6, pz + Math.cos(yaw) * 1.6);
          wb.group.add(pl);
        }
      };

      // Helper: Stacked Industrial Oil Drum Cluster
      const addDrumCluster = (cx, cz, baseY) => {
        if (!THREE) return;
        const offsets = [[0, 0, 0xb2362a], [0.88, 0.18, 0xd98a1e], [0.42, -0.78, 0x3f6e78]];
        for (const [dx, dz, col] of offsets) {
          const mat = art.getMat('solid', col, { roughness: 0.62, metalness: 0.32 });
          const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.08, 10), mat);
          drum.position.set(cx + dx, baseY + 0.54, cz + dz);
          drum.castShadow = true;
          drum.receiveShadow = true;
          wb.group.add(drum);
        }
        wb.addBox(cx + 0.44, baseY + 0.54, cz - 0.28, 1.65, 1.08, 1.55, darkSteel, true);
      };

      // Helper: Horizontal Pipe Span with Support Collars
      const addHorizontalPipe = (x0, z0, x1, z1, yCenter, radius, collide) => {
        const dx = x1 - x0, dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 0.1) return;
        const yaw = Math.atan2(dx, dz);
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        if (THREE) {
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 12), pipeSteel);
          cyl.position.set(mx, yCenter, mz);
          cyl.rotation.order = 'YXZ';
          cyl.rotation.y = yaw;
          cyl.rotation.x = Math.PI * 0.5;
          cyl.castShadow = true;
          cyl.receiveShadow = true;
          wb.group.add(cyl);
        }
        if (collide) {
          wb.addRotBox(mx, yCenter, mz, radius * 1.9, radius * 1.9, len, yaw, pipeSteel, true);
        }
      };

      // -----------------------------------------------------------------------
      // 1. BASE TERRAIN (104m x 104m: x -52..+52, z -52..+52) + ASPHALT APRONS
      // -----------------------------------------------------------------------
      wb.addBox(0, -0.5, 0, 104, 1.0, 104, desertSand, true);
      // Cracked oil-stained service roads framing the 3-lane compound (clean +0.02m elevation)
      wb.addBox(0, 0.02, 0, 14.0, 0.04, 96.0, oilAsphalt, false);
      wb.addBox(0, 0.025, 0, 96.0, 0.04, 11.0, oilAsphalt, false);
      // Central reactor concrete foundation pad
      wb.addBox(0, 0.035, 0, 26.0, 0.07, 22.0, darkConcrete, false);

      // Perimeter Industrial Blast Walls (trimmed so 4 corners NEVER Z-fight)
      wb.addBox(0, 2.75, -51.6, 104.0, 5.5, 0.9, darkConcrete, true);
      wb.addBox(0, 2.75, 51.6, 104.0, 5.5, 0.9, darkConcrete, true);
      wb.addBox(-51.6, 2.75, 0, 0.9, 5.5, 102.2, darkConcrete, true);
      wb.addBox(51.6, 2.75, 0, 0.9, 5.5, 102.2, darkConcrete, true);
      // Top corrugated steel perimeter cap strips
      wb.addBox(0, 5.95, -51.6, 104.0, 0.9, 0.55, rustIron, false);
      wb.addBox(0, 5.95, 51.6, 104.0, 0.9, 0.55, rustIron, false);
      wb.addBox(-51.6, 5.95, 0, 0.55, 0.9, 102.2, rustIron, false);
      wb.addBox(51.6, 5.95, 0, 0.55, 0.9, 102.2, rustIron, false);

      // Natural Weathered Steel Wallrun Plates integrated into East & West perimeter walls
      art.addWallrunShearWall(wb, -50.6, 0, 0, 26, 4.8, 0, 0x7d452b, 0xd98a1e);
      art.addWallrunShearWall(wb, 50.6, 0, 0, 26, 4.8, 0, 0x3b636c, 0xd98a1e);

      // -----------------------------------------------------------------------
      // 2. CENTERPIECE — TWIN-SILO CRACKING REACTOR & SPLIT SKYBRIDGE
      //    Open under-reactor slide trench (y=0), Cross Skybridge (y=4.8m),
      //    Central Overlook Gantry (y=9.2m) & Overhead Grapple I-Beams
      // -----------------------------------------------------------------------
      // Twin Vertical Cracking Silos flanking the central skybridge (x = -8.2, +8.2)
      if (THREE) {
        for (const sx of [-8.2, 8.2]) {
          const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.85, 12.6, 16), rustIron);
          silo.position.set(sx, 6.3, 0);
          silo.castShadow = true;
          silo.receiveShadow = true;
          wb.group.add(silo);
          // Steel compression rings around each silo
          for (const ry of [2.6, 6.4, 10.2]) {
            const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.92, 2.92, 0.42, 16), darkSteel);
            ring.position.set(sx, ry, 0);
            wb.group.add(ring);
          }
          // Silo dome cap & vent chimney
          const dome = new THREE.Mesh(new THREE.SphereGeometry(2.65, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkSteel);
          dome.position.set(sx, 12.6, 0);
          wb.group.add(dome);
          const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 3.2, 10), darkSteel);
          vent.position.set(sx, 15.6, 0);
          wb.group.add(vent);
        }
      }
      // Solid colliders for Twin Silos (clean octagonal-approx boxes)
      wb.addBox(-8.2, 6.3, 0, 4.8, 12.6, 4.8, rustIron, true);
      wb.addBox(8.2, 6.3, 0, 4.8, 12.6, 4.8, rustIron, true);

      // Under-Reactor Shadowed Slide Trench & Mid Cover (y = 0, open beneath y = 4.8m deck!)
      wb.addBox(0, 0.65, 0, 3.0, 1.3, 3.0, darkConcrete, true); // Central valve plinth
      wb.addBox(0, 2.55, -5.6, 6.2, 0.48, 0.52, pipeSteel, true); // Overhead trench pipe (slide/run under)
      wb.addBox(0, 2.55, 5.6, 6.2, 0.48, 0.52, pipeSteel, true);

      // 4 Structural Steel Truss Legs supporting the Cross Skybridge
      for (const lx of [-5.2, 5.2]) {
        for (const lz of [-5.2, 5.2]) {
          wb.addBox(lx, 2.4, lz, 0.72, 4.8, 0.72, darkSteel, true);
        }
      }

      // TIER 1: Cross-Shaped Steel Skybridge (y = 4.8m)
      wb.addThinDeck(0, 4.8, 0, 11.6, 11.6, darkSteel, 0.55); // Central hub
      wb.addThinDeck(0, 4.8, -10.0, 5.2, 8.6, darkSteel, 0.52); // North bridge arm
      wb.addThinDeck(0, 4.8, 10.0, 5.2, 8.6, darkSteel, 0.52);  // South bridge arm
      // Low tactical steel chest-high cover plates on Tier 1
      wb.addBox(-5.55, 5.42, -3.2, 0.36, 1.24, 3.8, ochreMetal, true);
      wb.addBox(5.55, 5.42, 3.2, 0.36, 1.24, 3.8, ochreMetal, true);
      wb.addBox(-2.4, 5.42, -13.9, 0.36, 1.24, 2.4, hazardAmber, true);
      wb.addBox(2.4, 5.42, 13.9, 0.36, 1.24, 2.4, hazardAmber, true);

      // TIER 2: High Overlook Gantry (y = 9.2m) — exposed power position spanning between the twin silos!
      wb.addThinDeck(0, 9.2, 0, 11.4, 6.4, darkSteel, 0.52);
      wb.addBox(0, 9.82, -2.98, 5.4, 1.22, 0.34, rustIron, true);
      wb.addBox(0, 9.82, 2.98, 5.4, 1.22, 0.34, rustIron, true);
      // Refinery Emblem Sign on the Gantry
      art.addSignBoard(wb, 0, 7.25, 5.95, 4.8, 1.75, 0, '#1e1b18', '#f5a623', 'SECTOR 07', 'CRACKER');
      art.addSignBoard(wb, 0, 7.25, -5.95, 4.8, 1.75, Math.PI, '#1e1b18', '#f5a623', 'SECTOR 07', 'CRACKER');

      // Overhead Grapple Truss Beam (y = 14.4m) spanning E-W above the reactor for kinetic grapples
      wb.addBox(0, 14.4, 0, 26.0, 0.72, 0.72, hazardAmber, true);

      // SMOOTH ASCENT ROUTES UP THE CENTERPIECE (All <= 26° slope):
      // 1. South-East Conveyor Ramp -> Tier 1 Skybridge (y = 4.8m)
      wb.addRamp([3.2, 0.04, 25.0], [1.4, 4.8, 14.0], 3.8, pipeSteel, 0.65);
      // 2. North-West Conveyor Ramp -> Tier 1 Skybridge (y = 4.8m)
      wb.addRamp([-3.2, 0.04, -25.0], [-1.4, 4.8, -14.0], 3.8, pipeSteel, 0.65);
      // 3. Dual Grated Staircases from Tier 1 (4.8m) -> Tier 2 Overlook Gantry (9.2m)
      wb.addStaircase(-4.4, 4.8, 4.6, -4.4, 9.2, -2.6, 2.8, darkSteel);
      wb.addStaircase(4.4, 4.8, -4.6, 4.4, 9.2, 2.6, 2.8, darkSteel);

      // -----------------------------------------------------------------------
      // 3. WEST LANE — CORRUGATED FOUNDRY HALL + INTERIOR MEZZANINE (x: -42..-20)
      // -----------------------------------------------------------------------
      wb.addBuilding(-31, 0, 0, 18.0, 7.6, 28.0, {
        wallMat: rustIron,
        trimMat: darkSteel,
        roofMat: darkSteel,
        floorMat: darkConcrete,
        doors: [
          { side: 'N', offset: 0, width: 5.2, height: 4.2 },
          { side: 'S', offset: 0, width: 5.2, height: 4.2 },
          { side: 'E', offset: -6.5, width: 4.4, height: 3.8 },
          { side: 'E', offset: 6.5, width: 4.4, height: 3.8 },
          { side: 'W', offset: 0, width: 4.6, height: 3.8 }
        ],
        windows: [
          { side: 'E', offset: 0, width: 6.8, sillH: 5.2, headH: 7.0 }
        ]
      });
      // Interior Foundry Steel Mezzanine (y = 4.2m) overlooking Mid through the East window!
      wb.addThinDeck(-25.6, 4.2, 0, 6.2, 16.0, darkSteel, 0.45);
      wb.addStaircase(-25.6, 0.0, 12.2, -25.6, 4.2, 7.2, 3.0, darkSteel);
      wb.addStaircase(-25.6, 0.0, -12.2, -25.6, 4.2, -7.2, 3.0, darkSteel);
      // Interior Foundry Cover (furnace block + steel crates)
      wb.addBox(-34.2, 0.72, -4.2, 3.4, 1.44, 2.8, darkConcrete, true);
      wb.addBox(-34.2, 0.72, 4.2, 3.4, 1.44, 2.8, ochreMetal, true);

      // West Lane Flanking Angled Cargo Container & Cover
      art.addShippingContainer(wb, -34, 0, -24, 0.24, 0x3f6e78, true, 12.5, 4.4, 4.1);
      art.addShippingContainer(wb, -34, 0, 24, -0.24, 0xb2362a, true, 12.5, 4.4, 4.1);

      // -----------------------------------------------------------------------
      // 4. EAST LANE — PIPELINE ALLEY, SLIDE CULVERTS & TANK YARD (x: +20..+44)
      // -----------------------------------------------------------------------
      // Elevated Maintenance Catwalk running N-S through East Tank Yard (y = 4.4m)
      wb.addThinDeck(32.0, 4.4, 0, 4.8, 28.0, darkSteel, 0.48);
      for (const cz of [-12.5, 0, 12.5]) {
        wb.addBox(30.0, 2.2, cz, 0.55, 4.4, 0.55, darkSteel, true);
        wb.addBox(34.0, 2.2, cz, 0.55, 4.4, 0.55, darkSteel, true);
      }
      // Catwalk ramps from North & South into East Alley
      wb.addStaircase(32.0, 0.0, -20.5, 32.0, 4.4, -14.0, 3.6, darkSteel);
      wb.addStaircase(32.0, 0.0, 20.5, 32.0, 4.4, 14.0, 3.6, darkSteel);
      // East Catwalk Waist Cover facing Mid
      wb.addBox(29.75, 5.02, -5.5, 0.34, 1.24, 5.2, ochreMetal, true);
      wb.addBox(29.75, 5.02, 5.5, 0.34, 1.24, 5.2, ochreMetal, true);

      // Twin High Refinery Pipes curving from Center Silo -> East Catwalk -> NE Yard
      addHorizontalPipe(9.5, -1.6, 30.0, -7.0, 6.2, 0.72, false);
      addHorizontalPipe(9.5, 1.6, 30.0, 7.0, 6.2, 0.72, false);

      // VELOCITY Slide-Underneath Low Pipe Culverts (1.6m ground clearance -> pure slide flank!)
      addHorizontalPipe(17.5, -15.5, 29.5, -15.5, 2.15, 0.55, true);
      addHorizontalPipe(17.5, 15.5, 29.5, 15.5, 2.15, 0.55, true);

      // Cylindrical Oil Storage Tanks & Angled Walk-Through Containers in East Tank Yard
      art.addOilTank(wb, 41.5, 0, -14.0, 2.6, 11.0, Math.PI * 0.5, 0xdccbb2, 0xb2362a, false);
      art.addOilTank(wb, 41.5, 0, 14.0, 2.6, 11.0, Math.PI * 0.5, 0xdccbb2, 0x3f6e78, false);
      art.addShippingContainer(wb, 23.0, 0, -24.5, -0.35, 0xc98a38, true, 11.5, 4.3, 4.0);
      art.addShippingContainer(wb, 23.0, 0, 24.5, 0.35, 0x3f6e78, true, 11.5, 4.3, 4.0);

      // -----------------------------------------------------------------------
      // 5. SOUTH (ALPHA) & NORTH (BRAVO) SPAWN COMPOUNDS (Protected 3-Lane Exits)
      // -----------------------------------------------------------------------
      // South Alpha Loading Dock & Dispatch Office (z = +37..+46)
      wb.addBox(-12, 0.55, 41.5, 18.0, 1.1, 10.0, concretePad, true);
      wb.addStaircase(-25.0, 0.0, 41.5, -21.0, 1.1, 41.5, 4.2, darkSteel);
      wb.addStaircase(1.0, 0.0, 41.5, -3.0, 1.1, 41.5, 4.2, darkSteel);
      wb.addBuilding(16, 0, 40.5, 11.0, 4.4, 9.0, {
        wallMat: creamStucco, trimMat: redAccent, roofMat: darkSteel,
        doors: [{ side: 'N', offset: 0, width: 3.8, height: 3.4 }, { side: 'W', offset: 0, width: 3.8, height: 3.4 }],
        windows: [{ side: 'N', offset: 2.8, width: 2.8, sillH: 1.24, headH: 3.2 }]
      });
      art.addOilTank(wb, -36, 0, 41, 2.1, 5.0, 0, 0x9aa3ab, 0xd98a1e, true);

      // North Bravo Pump Gate & Control Shed (z = -46..-37)
      wb.addBox(12, 0.55, -41.5, 18.0, 1.1, 10.0, concretePad, true);
      wb.addStaircase(25.0, 0.0, -41.5, 21.0, 1.1, -41.5, 4.2, darkSteel);
      wb.addStaircase(-1.0, 0.0, -41.5, 3.0, 1.1, -41.5, 4.2, darkSteel);
      wb.addBuilding(-16, 0, -40.5, 11.0, 4.4, 9.0, {
        wallMat: creamStucco, trimMat: oxidizedTeal, roofMat: darkSteel,
        doors: [{ side: 'S', offset: 0, width: 3.8, height: 3.4 }, { side: 'E', offset: 0, width: 3.8, height: 3.4 }],
        windows: [{ side: 'S', offset: -2.8, width: 2.8, sillH: 1.24, headH: 3.2 }]
      });
      art.addOilTank(wb, 36, 0, -41, 2.1, 5.0, 0, 0x9aa3ab, 0xb2362a, true);

      // Rhythmic Tactical Headglitch Barriers & Drum Clusters across all lanes
      const barriers = [
        [-14.5, -15.0, 4.6, 1.26, 1.1, 0.32],
        [14.5, 15.0, 4.6, 1.26, 1.1, 0.32],
        [-14.5, 15.0, 4.6, 1.26, 1.1, -0.32],
        [14.5, -15.0, 4.6, 1.26, 1.1, -0.32],
        [0, -31.5, 5.4, 1.28, 1.2, 0.0],
        [0, 31.5, 5.4, 1.28, 1.2, 0.0],
        [-43.5, -11.0, 4.2, 1.26, 1.1, 0.15],
        [43.5, 11.0, 4.2, 1.26, 1.1, -0.15]
      ];
      for (const [bx, bz, bw, bh, bd, yaw] of barriers) {
        wb.addRotBox(bx, bh * 0.5, bz, bw, bh, bd, yaw, concretePad, true);
        wb.addRotBox(bx, bh - 0.12, bz, bw + 0.04, 0.14, bd + 0.04, yaw, hazardAmber, false);
      }

      addDrumCluster(-16.5, 2.5, 0);
      addDrumCluster(16.5, -2.5, 0);
      addDrumCluster(-12.0, 41.5, 1.1);
      addDrumCluster(12.0, -41.5, 1.1);

      // -----------------------------------------------------------------------
      // 6. ATMOSPHERE — INDUSTRIAL FLOODLIGHT PYLONS & BLAZING FLARE STACK
      // -----------------------------------------------------------------------
      addFloodPylon(-45, -45, 13.5, 0, 0, true);
      addFloodPylon(45, 45, 13.5, 0, 0, true);
      addFloodPylon(-45, 45, 13.5, 0, 0, false);
      addFloodPylon(45, -45, 13.5, 0, 0, false);

      // Iconic Blazing Refinery Flare Stack towering outside NE perimeter!
      if (THREE) {
        const fx = 66, fz = -62;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.65, 36, 12), darkSteel);
        mast.position.set(fx, 18, fz);
        wb.group.add(mast);
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.0, 2.2, 12), rustIron);
        nozzle.position.set(fx, 36.8, fz);
        wb.group.add(nozzle);
        const coreFlame = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.2, 10), flareCoreMat);
        coreFlame.position.set(fx, 40.6, fz);
        wb.group.add(coreFlame);
        const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(3.4, 10.5, 10), flarePlumeMat);
        outerFlame.position.set(fx, 42.4, fz);
        wb.group.add(outerFlame);
        const flareLight = new THREE.PointLight(0xff7b24, 3.2, 95, 1.4);
        flareLight.position.set(fx - 4, 41, fz + 4);
        wb.group.add(flareLight);

        // Distant Desert Pumpjacks & Refinery Towers beyond the compound walls
        for (const [ox, oz, oh] of [[-78, -68, 26], [-82, 64, 22], [80, 68, 28], [0, -86, 30]]) {
          wb.addBox(ox, oh * 0.5, oz, 6.5, oh, 6.5, darkSteel, false);
          wb.addBox(ox, oh + 1.2, oz, 12.0, 2.4, 3.8, rustIron, false);
        }
      }
    }

    // 12 Team A (South Loading Compound — facing North/-Z into the refinery),
    // 12 Team B (North Pump Gate — facing South/+Z into the refinery), 12 FFA Spawns
    const teamASpawns = [
      { x: -42, y: 0.1, z: 44, yaw: -Math.PI * 0.22 },
      { x: -24, y: 0.1, z: 46, yaw: -Math.PI * 0.10 },
      { x: -12, y: 1.2, z: 41.5, yaw: -Math.PI * 0.04 },
      { x: 2, y: 0.1, z: 46, yaw: 0 },
      { x: 28, y: 0.1, z: 45, yaw: Math.PI * 0.12 },
      { x: 42, y: 0.1, z: 42, yaw: Math.PI * 0.22 },
      { x: -45, y: 0.1, z: 32, yaw: -Math.PI * 0.28 },
      { x: 44, y: 0.1, z: 30, yaw: Math.PI * 0.28 },
      { x: -32, y: 0.1, z: 46, yaw: -Math.PI * 0.15 },
      { x: -4, y: 0.1, z: 44, yaw: 0 },
      { x: 18, y: 0.1, z: 47, yaw: Math.PI * 0.08 },
      { x: 36, y: 0.1, z: 46, yaw: Math.PI * 0.18 }
    ];
    const teamBSpawns = [
      { x: 42, y: 0.1, z: -44, yaw: Math.PI * 0.78 },
      { x: 24, y: 0.1, z: -46, yaw: Math.PI * 0.90 },
      { x: 12, y: 1.2, z: -41.5, yaw: Math.PI * 0.96 },
      { x: -2, y: 0.1, z: -46, yaw: Math.PI },
      { x: -28, y: 0.1, z: -45, yaw: -Math.PI * 0.88 },
      { x: -42, y: 0.1, z: -42, yaw: -Math.PI * 0.78 },
      { x: 45, y: 0.1, z: -32, yaw: Math.PI * 0.72 },
      { x: -44, y: 0.1, z: -30, yaw: -Math.PI * 0.72 },
      { x: 32, y: 0.1, z: -46, yaw: Math.PI * 0.85 },
      { x: 4, y: 0.1, z: -44, yaw: Math.PI },
      { x: -18, y: 0.1, z: -47, yaw: -Math.PI * 0.92 },
      { x: -36, y: 0.1, z: -46, yaw: -Math.PI * 0.82 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -44, y: 0.1, z: -44, yaw: -Math.PI * 0.75 },
      { x: 44, y: 0.1, z: 44, yaw: Math.PI * 0.25 },
      { x: -45, y: 0.1, z: 0, yaw: -Math.PI * 0.5 },
      { x: 45, y: 0.1, z: 0, yaw: Math.PI * 0.5 },
      { x: 0, y: 4.9, z: 10, yaw: 0 },
      { x: 0, y: 4.9, z: -10, yaw: Math.PI },
      { x: -25.6, y: 4.3, z: 0, yaw: -Math.PI * 0.5 },
      { x: 32, y: 4.5, z: 0, yaw: Math.PI * 0.5 },
      { x: -14, y: 0.1, z: 32, yaw: -Math.PI * 0.12 },
      { x: 14, y: 0.1, z: -32, yaw: Math.PI * 0.88 }
    ];

    // 22 Multi-Tier Bot Navigation Nodes across Ground, Foundry Mezzanine, Skybridge, Gantry & East Catwalk
    const botNodes = [
      // South & North Compounds
      { x: -34, y: 0.1, z: 42 }, { x: 0, y: 0.1, z: 36 }, { x: 32, y: 0.1, z: 38 },
      { x: 34, y: 0.1, z: -42 }, { x: 0, y: 0.1, z: -36 }, { x: -32, y: 0.1, z: -38 },
      // West Foundry Ground & Mezzanine (y = 4.2m)
      { x: -31, y: 0.1, z: -16 }, { x: -31, y: 0.1, z: 0 }, { x: -31, y: 0.1, z: 16 },
      { x: -25.6, y: 4.3, z: 0 },
      // Center Under-Reactor Trench, Skybridge (y = 4.8m) & Overlook Gantry (y = 9.2m)
      { x: 0, y: 0.1, z: -18 }, { x: 0, y: 0.1, z: 0 }, { x: 0, y: 0.1, z: 18 },
      { x: 0, y: 4.9, z: -10 }, { x: 0, y: 4.9, z: 0 }, { x: 0, y: 4.9, z: 10 },
      { x: 0, y: 9.3, z: 0 },
      // East Pipeline Alley & Catwalk (y = 4.4m)
      { x: 22, y: 0.1, z: -15 }, { x: 22, y: 0.1, z: 0 }, { x: 22, y: 0.1, z: 15 },
      { x: 32, y: 4.5, z: -8 }, { x: 32, y: 4.5, z: 8 }
    ];

    const radarZones = [
      { x: 0, z: 0, w: 22, d: 24, color: 'rgba(245, 166, 35, 0.36)' },     // Twin-Silo Cracking Reactor & Skybridge
      { x: -31, z: 0, w: 18, d: 28, color: 'rgba(156, 78, 46, 0.38)' },    // West Corrugated Foundry Hall
      { x: 32, z: 0, w: 14, d: 30, color: 'rgba(63, 110, 120, 0.36)' },    // East Pipeline Alley & Catwalk
      { x: -12, z: 41.5, w: 22, d: 12, color: 'rgba(178, 54, 42, 0.34)' }, // South Alpha Loading Dock
      { x: 12, z: -41.5, w: 22, d: 12, color: 'rgba(63, 110, 120, 0.34)' } // North Bravo Pump Gate
    ];

    return {
      id: 'arena_rust',
      theme: 'rust',
      isArena: true,
      course: null,
      bound: 60,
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
      minimapBounds: { minX: -54, maxX: 54, minZ: -54, maxZ: 54 },
      previewWaypoints: [
        [-42, 20, 42], [42, 18, 40], [42, 22, -42], [-42, 18, -40]
      ]
    };
  }

  const COD_MAPS = Object.freeze([
    {
      id: 'arena_nuketown',
      name: 'Nuketown',
      shortName: 'NUKETOWN',
      archetype: '1950s Nevada Suburbia · 3-House Cul-de-Sac',
      pacing: 'Fast 3-Lane + Vertical',
      pacingKey: 'cqb',
      theme: 'nuketown',
      tagline: 'Full 1950s atomic suburbia visual pass with expanded 3rd Coral House, underground fallout bunker, bus & truck mid.',
      description: 'Expanded 118m x 95m 1950s Nevada desert cul-de-sac featuring all three iconic 2-story homes (Mint, Yellow & North Coral Ranch), a widened underground fallout bunker with skylight hatch, mid school bus & moving truck, and overhead grapple gantry.',
      features: ['3 Enterable 2-Story Houses', 'Underground Fallout Bunker', '1950s Desert Suburbia', 'Mid Bus & Grapple Gantry'],
      voidHazard: false,
      build: buildArenaNuketown
    },
    {
      id: 'arena_rust',
      name: 'Rust',
      shortName: 'RUST',
      archetype: 'Sunscorched Refinery · Original 3-Lane',
      pacing: 'Fast CQB & Vertical',
      pacingKey: 'cqb',
      theme: 'rust',
      tagline: 'Original 104m golden-hour desert refinery featuring Twin-Silo Reactor Skybridge, Foundry Mezzanine & Pipeline Slide Culverts.',
      description: 'Rebuilt from scratch as an original 104m x 104m VELOCITY desert refinery under a golden-hour dust storm. Battle across the Twin-Silo Cracking Reactor & Split Skybridge, flank through the Corrugated Foundry Hall, or chain slides under East Pipeline Alley beneath the blazing flare stack.',
      features: ['Twin-Silo Skybridge', 'Foundry Mezzanine', 'Slide Pipe Culverts', 'Blazing Flare Stack'],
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
