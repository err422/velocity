// Six Brand-New Iconic 3-Lane FPS Maps replacing legacy arenas,
// calibrated to VELOCITY movement speed (14 m/s base, 10-14s cross-map rotations),
// rendered in stylized Valorant high-readability matte PBR materials with detailed interiors,
// natural Titanfall wallrun/grapple architecture, zero jump pads/void gimmicks, and full horizon worlds.
//
// 1. MIRAGE CITADEL (arena_mirage)     — 185m x 165m Moonlit Night Arab Bazaar & Stepped Citadel
// 2. SHOOT HOUSE    (arena_shoothouse) — 184m x 146m Night-Ops Floodlit Desert Live-Fire Killhouse
// 3. HIGHRISE       (arena_highrise)   — 204m x 152m Skyscraper Rooftop Construction & Crane
// 4. TERMINAL       (arena_terminal)   — 208m x 166m Modern Airport Concourse & Parked Airliner
// 5. SUMMIT         (arena_summit)     — 194m x 162m Alpine Snow Military Compound & Radar Station
// 6. CARGO PORT     (arena_cargo)      — 200m x 168m Industrial Port Container Yard & Warehouse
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

  function getMirageProps() {
    if (root.MirageProps) return root.MirageProps;
    if (typeof MirageProps !== 'undefined') return MirageProps;
    if (typeof require === 'function') {
      try { return require('./mirageProps.js'); } catch (_) {}
    }
    return null;
  }

  function getShootHouseProps() {
    if (root.ShootHouseProps) return root.ShootHouseProps;
    if (typeof ShootHouseProps !== 'undefined') return ShootHouseProps;
    if (typeof require === 'function') {
      try { return require('./shootHouseProps.js'); } catch (_) {}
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
  // MAP 3: MIRAGE CITADEL (arena_mirage) — 185m x 165m Night Arab Bazaar & Stepped Citadel
  // =========================================================================
  function buildArenaMirage(opts) {
    const wb = getBuilder(opts, 'mirage');
    const art = getArt();
    const mp = getMirageProps();

    if (wb && art) {
      // Deep moonlit indigo starry desert night sky + dark moonlit dune horizon
      art.addSkyDome(wb.group, { starryDesertNight: true });
      art.addDesertHorizon(wb, 146, 0x262234, 0x161422);

      // Shared cached Night Arab Bazaar material palette (auto-Lambert on Chromebook/Low preset!)
      const mats = {
        sandstoneWall: art.getMat('sandstone', 0xc9ae89, { roughness: 0.88, tileSize: 6 }),
        plasterWarm: art.getMat('stucco', 0xd8bfa0, { roughness: 0.86, tileSize: 6 }),
        plasterOchre: art.getMat('stucco', 0xc29362, { roughness: 0.86, tileSize: 6 }),
        cobbleFloor: art.getMat('arab_cobble', 0x9b8c7d, { roughness: 0.88, tileSize: 7 }),
        darkStone: art.getMat('sandstone', 0x625852, { roughness: 0.88, tileSize: 5 }),
        brickTerra: art.getMat('brick', 0x9c553b, { roughness: 0.86, tileSize: 4 }),
        woodDark: art.getMat('wood', 0x5c3e28, { roughness: 0.86, tileSize: 4 }),
        woodWarm: art.getMat('wood', 0x875c3a, { roughness: 0.84, tileSize: 4 }),
        zelligeCobalt: art.getMat('zellige', 0x276ea8, { roughness: 0.62, metalness: 0.14, tileSize: 3 }),
        zelligeTurquoise: art.getMat('zellige', 0x22999e, { roughness: 0.58, metalness: 0.15, tileSize: 3 }),
        fabricCrimson: art.getMat('bazaar_fabric', 0xa6342e, { roughness: 0.90, tileSize: 4 }),
        fabricSaffron: art.getMat('bazaar_fabric', 0xcf8c2b, { roughness: 0.90, tileSize: 4 }),
        fabricCobalt: art.getMat('bazaar_fabric', 0x2a5687, { roughness: 0.90, tileSize: 4 }),
        brass: art.getMat('solid', 0xc89a4a, { roughness: 0.36, metalness: 0.65 }),
        lanternGlow: art.getMat('solid', 0xffd27a, { roughness: 0.25, emissive: 0xffa834, emissiveIntensity: 1.6 }),
        windowWarm: art.getMat('solid', 0xffbb66, { roughness: 0.3, emissive: 0xff9430, emissiveIntensity: 1.25 }),
        waterGlow: art.getMat('solid', 0x25a9b8, { roughness: 0.18, metalness: 0.2, emissive: 0x0e6e82, emissiveIntensity: 0.92 }),
        glassDark: art.getMat('solid', 0x162436, { roughness: 0.18, metalness: 0.65 }),
        palmLeaf: art.getMat('solid', 0x29563c, { roughness: 0.86 })
      };

      // =======================================================================
      // 1. THREE STEPPED TERRACE SLABS (185m x 165m: x = -92.5..+92.5, z = -82.5..+82.5)
      //    Tier 1 (y=0.0): South Medina Gatehouse (z = +42..+82.5)
      //    Tier 2 (y=2.4): Central Spice Bazaar (z = -44..+26)
      //    Tier 3 (y=5.0): North Citadel Keep (z = -82.5..-54)
      // =======================================================================

      // --- TIER 1: South Medina Gatehouse & Lower Souk Plaza (y = 0.0, z = +42..+82.5) ---
      wb.addBox(0, -0.5, 62.25, 185.0, 1.0, 40.5, mats.cobbleFloor, true);

      // --- TIER 1 -> TIER 2 TRANSITION (z = +42 -> +26, y = 0.0 -> 2.4, gentle 8.5 deg ramps) ---
      wb.addRamp([-62.0, 0.0, 42.0], [-62.0, 2.4, 26.0], 14.0, mats.sandstoneWall, 0.9); // West Souk Avenue
      wb.addRamp([0.0, 0.0, 42.0], [0.0, 2.4, 26.0], 20.0, mats.sandstoneWall, 0.9);     // Grand Medina Central Ramp
      wb.addRamp([62.0, 0.0, 42.0], [62.0, 2.4, 26.0], 14.0, mats.sandstoneWall, 0.9);   // East Palace Approach
      // Solid sandstone retaining terrace wings sealing cleanly between the 3 South ramps (top = 2.4)
      wb.addBox(-80.75, 0.7, 34.0, 23.5, 3.4, 16.0, mats.sandstoneWall, true);
      wb.addBox(-32.5, 0.7, 34.0, 45.0, 3.4, 16.0, mats.sandstoneWall, true);
      wb.addBox(32.5, 0.7, 34.0, 45.0, 3.4, 16.0, mats.sandstoneWall, true);
      wb.addBox(80.75, 0.7, 34.0, 23.5, 3.4, 16.0, mats.sandstoneWall, true);
      // Carved waist-high sandstone terrace balustrades overlooking Lower Souk Plaza
      wb.addBox(-32.5, 2.98, 41.6, 43.0, 1.16, 0.55, mats.plasterOchre, true);
      wb.addBox(32.5, 2.98, 41.6, 43.0, 1.16, 0.55, mats.plasterOchre, true);

      // --- TIER 2: Central Bazaar Deck (y = 2.4, top = 2.4, sy = 1.0, cy = 1.9) ---
      // Strictly non-overlapping partition around Sunken Aqueduct, 3 Exit Stairs, B-Apps Tunnel & Vent Drop!
      // Band A (z = -44..-14) split around Sniper Arch Vent Drop (x = -12..-7, z = -25.4..-20.6)
      wb.addBox(-52.25, 1.9, -29.0, 80.5, 1.0, 30.0, mats.cobbleFloor, true);
      wb.addBox(42.75, 1.9, -29.0, 99.5, 1.0, 30.0, mats.cobbleFloor, true);
      wb.addBox(-9.5, 1.9, -34.7, 5.0, 1.0, 18.6, mats.cobbleFloor, true);
      wb.addBox(-9.5, 1.9, -17.3, 5.0, 1.0, 6.6, mats.cobbleFloor, true);
      // Band B (z = -14..-4) flanking Sunken Aqueduct trench (x = -38..+42) & B-Apps Tunnel (x = -53.5..-47.5)
      wb.addBox(-73.0, 1.9, -9.0, 39.0, 1.0, 10.0, mats.cobbleFloor, true);
      wb.addBox(-46.25, 1.9, -9.0, 2.5, 1.0, 10.0, mats.cobbleFloor, true);
      wb.addBox(-41.5, 1.9, -13.0, 7.0, 1.0, 2.0, mats.cobbleFloor, true);
      wb.addBox(-41.5, 1.9, -5.0, 7.0, 1.0, 2.0, mats.cobbleFloor, true);
      wb.addBox(45.5, 1.9, -13.0, 7.0, 1.0, 2.0, mats.cobbleFloor, true);
      wb.addBox(45.5, 1.9, -5.0, 7.0, 1.0, 2.0, mats.cobbleFloor, true);
      wb.addBox(70.75, 1.9, -9.0, 43.5, 1.0, 10.0, mats.cobbleFloor, true);
      // Band C (z = -4..+3) flanking B-Apps Tunnel (x = -53.5..-47.5) & Aqueduct Center-South Stair (x = +9..+15, z = -4..+2.5)
      wb.addBox(-73.0, 1.9, -0.5, 39.0, 1.0, 7.0, mats.cobbleFloor, true);
      wb.addBox(-19.25, 1.9, -0.5, 56.5, 1.0, 7.0, mats.cobbleFloor, true);
      wb.addBox(12.0, 1.9, 2.75, 6.0, 1.0, 0.5, mats.cobbleFloor, true);
      wb.addBox(53.75, 1.9, -0.5, 77.5, 1.0, 7.0, mats.cobbleFloor, true);
      // Band D (z = +3..+26) continuous South Bazaar deck
      wb.addBox(0.0, 1.9, 14.5, 185.0, 1.0, 23.0, mats.cobbleFloor, true);

      // --- TIER 2 -> TIER 3 TRANSITION (z = -44 -> -54, y = 2.4 -> 5.0, smooth 14.5 deg ramps) ---
      wb.addRamp([-56.0, 2.4, -44.0], [-56.0, 5.0, -54.0], 12.0, mats.sandstoneWall, 0.9); // West Market Ascent
      wb.addRamp([0.0, 2.4, -44.0], [0.0, 5.0, -54.0], 16.0, mats.sandstoneWall, 0.9);     // Center Citadel Ramp
      wb.addRamp([56.0, 2.4, -44.0], [56.0, 5.0, -54.0], 12.0, mats.sandstoneWall, 0.9);   // East A-Site Ascent
      // Solid sandstone retaining terrace wings sealing between the 3 North ramps (top = 5.0)
      wb.addBox(-77.25, 3.2, -49.0, 30.5, 3.6, 10.0, mats.sandstoneWall, true);
      wb.addBox(-29.0, 3.2, -49.0, 42.0, 3.6, 10.0, mats.sandstoneWall, true);
      wb.addBox(29.0, 3.2, -49.0, 42.0, 3.6, 10.0, mats.sandstoneWall, true);
      wb.addBox(77.25, 3.2, -49.0, 30.5, 3.6, 10.0, mats.sandstoneWall, true);
      // Carved sandstone balustrades overlooking Central Bazaar from Citadel terrace rim
      wb.addBox(-29.0, 5.58, -44.3, 40.0, 1.16, 0.55, mats.zelligeCobalt, true);
      wb.addBox(29.0, 5.58, -44.3, 40.0, 1.16, 0.55, mats.zelligeCobalt, true);

      // --- TIER 3: North Citadel Keep Courtyard (y = 5.0, z = -82.5..-54.0) ---
      wb.addBox(0, 4.5, -68.25, 185.0, 1.0, 28.5, mats.cobbleFloor, true);

      // =======================================================================
      // 2. FORTIFIED PERIMETER CITADEL WALLS (185m x 165m, Zero Corner Z-Fighting)
      // =======================================================================
      wb.addBox(0, 9.8, -82.0, 185.0, 9.56, 1.2, mats.sandstoneWall, true); // North Citadel Wall (cleanly above y=5.0 deck)
      wb.addBox(0, 4.62, 82.0, 185.0, 9.2, 1.2, mats.sandstoneWall, true);  // South Medina Wall
      wb.addBox(-92.0, 6.82, 0, 1.2, 13.6, 162.7, mats.plasterWarm, true);  // West Medina Wall
      wb.addBox(92.0, 6.82, 0, 1.2, 13.6, 162.7, mats.plasterWarm, true);   // East Medina Wall
      // Decorative cobalt zellige perimeter cornice accent strips
      wb.addBox(0, 13.2, -81.25, 182.0, 0.75, 0.25, mats.zelligeCobalt, false);
      wb.addBox(-91.25, 10.8, 0, 0.25, 0.75, 160.0, mats.zelligeTurquoise, false);
      wb.addBox(91.25, 10.8, 0, 0.25, 0.75, 160.0, mats.zelligeTurquoise, false);

      // =======================================================================
      // 3. ALL 5 SIGNATURE ARAB BAZAAR LANDMARKS & VAULTED CISTERN UNDERPASS
      // =======================================================================
      if (mp) {
        mp.buildMedinaGatehouse(wb, mats);
        mp.buildTwinMinarets(wb, mats);
        mp.buildOctagonalFountain(wb, mats, 0, 2.4, 10.0);
        mp.buildSunkenAqueduct(wb, mats);
        mp.buildWoodenSkybridge(wb, mats);
        mp.buildCisternUnderpass(wb, mats);
      }

      // =======================================================================
      // 4. ALL 6 CLOSE-QUARTERS INDOOR SPACES & ELEVATED MID SNIPER FORTRESS ARCH
      // =======================================================================

      // --- SPACE 1: Two-Story B-Apartments & Carpet Weaver Loft (x = -66, z = +14, y = 2.4 & 7.6) ---
      wb.addBuilding(-66, 2.4, 14, 24, 5.2, 34, {
        wallMat: mats.plasterWarm, floorMat: mats.cobbleFloor, roofMat: mats.woodDark, trimMat: mats.brickTerra,
        parapetH: 0,
        doors: [
          { side: 'S', offset: 0, width: 5.0, height: 4.2 },
          { side: 'E', offset: -2, width: 4.8, height: 4.0 },
          { side: 'N', offset: 0, width: 5.0, height: 4.2 }
        ],
        windows: [{ side: 'E', offset: 8, width: 5.4, sillH: 1.24, headH: 3.7 }]
      });
      wb.addBuilding(-66, 7.6, 12, 24, 4.8, 28, {
        wallMat: mats.plasterOchre, floorMat: mats.woodDark, roofMat: mats.brickTerra, trimMat: mats.zelligeCobalt,
        doors: [
          { side: 'N', offset: 0, width: 5.6, height: 4.0 },  // Out onto B-Apps Balcony overlooking B-Site!
          { side: 'E', offset: -2, width: 4.8, height: 4.0 }, // Direct onto Wooden Mashrabiya Skybridge!
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ],
        windows: [
          { side: 'N', offset: -7.5, width: 4.4, sillH: 1.24, headH: 3.5 },
          { side: 'E', offset: 7.5, width: 4.6, sillH: 1.24, headH: 3.5 }
        ]
      });
      // B-Apps South Staircase up to 2nd Floor + North Balcony Deck & B-Site Staircase
      wb.addStaircase(-66, 2.4, 38.5, -66, 7.6, 26.2, 4.4, mats.sandstoneWall);
      wb.addBox(-66, 7.36, -6.2, 20.0, 0.48, 8.2, mats.woodWarm, true);
      wb.addBox(-66, 8.22, -10.1, 11.5, 1.24, 0.36, mats.zelligeTurquoise, true);
      wb.addStaircase(-77, 2.4, -18.5, -77, 7.6, -10.3, 4.0, mats.sandstoneWall);

      // --- SPACE 2: Covered Spice Hall & Market Shop Arcade (x = -46, z = -34, y = 2.4) ---
      wb.addBuilding(-46, 2.4, -34, 22, 5.2, 22, {
        wallMat: mats.plasterWarm, floorMat: mats.cobbleFloor, roofMat: mats.sandstoneWall, trimMat: mats.zelligeCobalt,
        doors: [
          { side: 'W', offset: 0, width: 5.0, height: 4.2 },
          { side: 'N', offset: 0, width: 5.0, height: 4.2 },
          { side: 'E', offset: 0, width: 4.8, height: 4.2 },
          { side: 'S', offset: 0, width: 5.0, height: 4.2 }
        ],
        windows: [{ side: 'W', offset: -6.5, width: 4.2, sillH: 1.24, headH: 3.5 }]
      });
      // Walkable exterior staircase up to playable Spice Hall Roof Terrace (y = 7.6)
      wb.addStaircase(-59.2, 2.4, -22.5, -59.2, 7.6, -34.0, 3.8, mats.sandstoneWall);
      // Elevated Sandstone Catwalk connecting Spice Hall Roof (x = -35, y = 7.6) -> Sniper Arch West (x = -15.8, y = 6.8)!
      wb.addRamp([-35.0, 7.6, -29.0], [-15.8, 6.8, -29.0], 4.2, mats.sandstoneWall, 0.6);
      wb.addBox(-25.4, 7.8, -31.2, 18.6, 1.0, 0.32, mats.plasterOchre, true);
      wb.addBox(-25.4, 7.8, -26.8, 18.6, 1.0, 0.32, mats.plasterOchre, true);

      // --- SPACE 3: Elevated Fortress Arch Mid Sniper Window (x = 0, z = -28, y = 6.8) ---
      // Monumental twin sandstone arch piers (y = 2.42..6.28 -> cleanly between Tier 2 deck & Sniper floor!)
      wb.addBox(-14.2, 4.35, -27.8, 3.2, 3.86, 14.4, mats.darkStone, true);
      wb.addBox(14.2, 4.35, -27.8, 3.2, 3.86, 14.4, mats.darkStone, true);
      // Upper Sniper Chamber floor at y = 6.8 split cleanly around Flanking Vent Drop hole (x = -12..-7, z = -25.4..-20.6)!
      wb.addBox(-13.9, 6.55, -27.8, 3.8, 0.5, 14.4, mats.sandstoneWall, true);
      wb.addBox(-9.5, 6.55, -30.2, 5.0, 0.5, 9.6, mats.sandstoneWall, true);
      wb.addBox(4.4, 6.55, -27.8, 22.8, 0.5, 14.4, mats.sandstoneWall, true);
      // South Sniper Window wall (commanding view down Mid Spice Bazaar & Octagonal Fountain!)
      wb.addBox(-10.65, 9.22, -20.8, 10.3, 4.76, 0.55, mats.plasterOchre, true); // West solid flank
      wb.addBox(10.65, 9.22, -20.8, 10.3, 4.76, 0.55, mats.plasterOchre, true);  // East solid flank
      wb.addBox(0.0, 7.44, -20.8, 10.9, 1.22, 0.55, mats.zelligeCobalt, true);   // Sniper Window sill
      wb.addBox(0.0, 11.05, -20.8, 10.9, 1.08, 0.55, mats.plasterOchre, true);   // Sniper Window lintel
      // North Sniper Chamber wall with North Citadel ramp doorway (x = +7..+13)
      wb.addBox(-4.4, 9.22, -34.8, 22.8, 4.76, 0.55, mats.plasterOchre, true);
      wb.addBox(14.4, 9.22, -34.8, 2.8, 4.76, 0.55, mats.plasterOchre, true);
      wb.addBox(10.0, 11.05, -34.8, 5.9, 1.08, 0.55, mats.plasterOchre, true);
      // West & East Sniper Chamber walls cleanly trimmed inside N/S corners (z = -34.5..-21.1)
      wb.addBox(-15.55, 9.22, -23.85, 0.55, 4.76, 5.4, mats.plasterWarm, true);
      wb.addBox(-15.55, 9.22, -32.85, 0.55, 4.76, 3.2, mats.plasterWarm, true);
      wb.addBox(-15.55, 11.05, -28.9, 0.55, 1.08, 4.6, mats.plasterWarm, true);
      wb.addBox(15.55, 9.22, -23.85, 0.55, 4.76, 5.4, mats.plasterWarm, true);
      wb.addBox(15.55, 9.22, -32.85, 0.55, 4.76, 3.2, mats.plasterWarm, true);
      wb.addBox(15.55, 11.05, -28.9, 0.55, 1.08, 4.6, mats.plasterWarm, true);
      // Playable crenellated Fortress Arch roof deck (y = 11.62..12.06) + hanging arch lantern
      wb.addBox(0.0, 11.84, -27.8, 32.0, 0.44, 14.8, mats.brickTerra, true);
      wb.addBox(0.0, 12.64, -20.6, 31.6, 1.12, 0.45, mats.sandstoneWall, true);
      wb.addBox(0.0, 12.64, -35.0, 31.6, 1.12, 0.45, mats.sandstoneWall, true);
      wb.addBox(0.0, 6.02, -21.2, 1.4, 0.52, 1.4, mats.lanternGlow, false);
      // Smooth ramps into Sniper Chamber from North Citadel Terrace (y = 5.0 -> 6.8) & East Mid (y = 2.4 -> 6.8)
      wb.addRamp([10.0, 5.0, -44.0], [10.0, 6.8, -35.0], 5.2, mats.sandstoneWall, 0.7);
      wb.addStaircase(23.5, 2.4, -29.0, 15.8, 6.8, -29.0, 4.0, mats.sandstoneWall);

      // --- SPACE 4: Tea House & Lantern Workshop in Connector (x = +34, z = -18, y = 2.4) ---
      wb.addBuilding(34, 2.4, -18, 16, 5.0, 22, {
        wallMat: mats.plasterWarm, floorMat: mats.cobbleFloor, roofMat: mats.woodWarm, trimMat: mats.zelligeTurquoise,
        doors: [
          { side: 'W', offset: 4, width: 4.8, height: 4.0 },
          { side: 'E', offset: -4, width: 4.8, height: 4.0 },
          { side: 'N', offset: 0, width: 4.6, height: 4.0 },
          { side: 'S', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [
          { side: 'W', offset: -5, width: 4.4, sillH: 1.24, headH: 3.5 },
          { side: 'E', offset: 5, width: 4.4, sillH: 1.24, headH: 3.5 }
        ]
      });
      // Staircase up to playable Tea House Terrace Roof (y = 7.4) + Timber Bridge to Grand Palace Balcony (x = 56)!
      wb.addStaircase(34, 2.4, 2.0, 34, 7.4, -7.0, 3.8, mats.woodWarm);
      wb.addBox(49.0, 7.25, -7.2, 14.0, 0.42, 4.0, mats.woodDark, true);

      // --- SPACE 5: Grand Palace Marble Hall & Colonnade Balcony (x = +66, z = +14, y = 2.4 & 7.6) ---
      wb.addBuilding(66, 2.4, 14, 24, 5.2, 34, {
        wallMat: mats.plasterOchre, floorMat: mats.cobbleFloor, roofMat: mats.woodDark, trimMat: mats.brickTerra,
        parapetH: 0,
        doors: [
          { side: 'S', offset: 0, width: 5.0, height: 4.2 },
          { side: 'W', offset: -2, width: 4.8, height: 4.0 },
          { side: 'N', offset: 0, width: 5.0, height: 4.2 }
        ],
        windows: [{ side: 'W', offset: 8, width: 5.4, sillH: 1.24, headH: 3.7 }]
      });
      wb.addBuilding(66, 7.6, 12, 24, 4.8, 28, {
        wallMat: mats.plasterWarm, floorMat: mats.woodDark, roofMat: mats.brickTerra, trimMat: mats.zelligeCobalt,
        doors: [
          { side: 'N', offset: 0, width: 6.0, height: 4.0 },  // Palace Balcony over A-Site!
          { side: 'W', offset: -2, width: 4.8, height: 4.0 }, // Direct onto Wooden Mashrabiya Skybridge!
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ],
        windows: [
          { side: 'W', offset: 7.5, width: 4.8, sillH: 1.24, headH: 3.5 },
          { side: 'N', offset: 7.5, width: 4.4, sillH: 1.24, headH: 3.5 }
        ]
      });
      wb.addStaircase(66, 2.4, 38.5, 66, 7.6, 26.2, 4.4, mats.sandstoneWall);
      wb.addBox(66, 7.36, -6.2, 20.0, 0.48, 8.2, mats.woodWarm, true);
      wb.addBox(66, 8.22, -10.1, 11.5, 1.24, 0.36, mats.zelligeCobalt, true);
      wb.addStaircase(77, 2.4, -18.5, 77, 7.6, -10.3, 4.0, mats.sandstoneWall);

      // --- SPACE 6: Citadel Guardhouse & Armory near North Bravo Spawn (x = 0, z = -66, y = 5.0) ---
      wb.addBuilding(0, 5.0, -66, 30, 5.2, 16, {
        wallMat: mats.sandstoneWall, floorMat: mats.cobbleFloor, roofMat: mats.darkStone, trimMat: mats.zelligeCobalt,
        doors: [
          { side: 'S', offset: 0, width: 5.6, height: 4.2 },
          { side: 'N', offset: 0, width: 5.6, height: 4.2 },
          { side: 'W', offset: 0, width: 4.6, height: 4.0 },
          { side: 'E', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [
          { side: 'S', offset: -9.5, width: 4.6, sillH: 1.24, headH: 3.6 },
          { side: 'S', offset: 9.5, width: 4.6, sillH: 1.24, headH: 3.6 }
        ]
      });
      // Twin Citadel staircases rising onto playable Guardhouse Battlement Roof (y = 10.2)
      wb.addStaircase(-19.5, 5.0, -56.5, -19.5, 10.2, -66.0, 3.8, mats.sandstoneWall);
      wb.addStaircase(19.5, 5.0, -56.5, 19.5, 10.2, -66.0, 3.8, mats.sandstoneWall);

      // =======================================================================
      // 5. B-SITE SOUK SQUARE & A-SITE CITADEL COURT (Iconic Cover + Signage)
      // =======================================================================
      art.addSignBoard(wb, -90.8, 7.0, -28, 8.2, 3.2, Math.PI * 0.5, '#194d78', '#ffdfa8', 'SITE B', 'SOUK AL-NAJR');
      art.addSignBoard(wb, 90.8, 7.0, -28, 8.2, 3.2, -Math.PI * 0.5, '#8c3326', '#ffdfa8', 'SITE A', 'CITADEL COURT');

      // B-Site Square (x = -72, z = -28, y = 2.4): Zellige central pillar, Bench headglitch, B-Van
      wb.addBox(-70, 4.7, -29, 3.2, 4.6, 3.2, mats.zelligeCobalt, true);
      wb.addBox(-70, 7.2, -29, 3.6, 0.45, 3.6, mats.brass, false);
      wb.addBox(-81, 3.04, -39, 7.4, 1.28, 2.0, mats.darkStone, true); // Classic Bench headglitch

      // A-Site Plaza (x = +68, z = -28, y = 2.4): Tetris stepped blocks, Triple Stack crates, Ticket Gate
      wb.addBox(53, 3.04, -14, 4.6, 1.28, 4.6, mats.darkStone, true);
      wb.addBox(57.2, 3.75, -14, 3.6, 2.7, 3.6, mats.darkStone, true);
      wb.addBox(66, 4.0, -29, 4.0, 3.2, 4.0, mats.woodWarm, true);
      wb.addBox(70.2, 4.0, -29, 4.0, 3.2, 4.0, mats.woodWarm, true);
      wb.addBox(68.1, 6.62, -29, 3.8, 2.0, 3.8, mats.woodDark, true);
      // Cobalt Zellige Ticket Gate Booth on North-East A-Site rim
      wb.addBuilding(76, 5.0, -60, 12, 4.6, 12, {
        wallMat: mats.zelligeCobalt, trimMat: mats.plasterWarm, roofMat: mats.darkStone,
        doors: [{ side: 'N', offset: 0, width: 4.0, height: 3.6 }],
        windows: [
          { side: 'S', offset: 0, width: 5.0, sillH: 1.24, headH: 3.4 },
          { side: 'W', offset: 0, width: 4.4, sillH: 1.24, headH: 3.4 }
        ]
      });

      // Spawn Protection Sandstone Screens in Tier 1 South & Tier 3 North Courtyards
      wb.addBox(-15, 1.8, 60, 11.0, 3.6, 1.2, mats.plasterWarm, true);
      wb.addBox(15, 1.8, 60, 11.0, 3.6, 1.2, mats.plasterWarm, true);
      wb.addBox(-34, 6.8, -68, 12.0, 3.6, 1.2, mats.sandstoneWall, true);
      wb.addBox(34, 6.8, -68, 12.0, 3.6, 1.2, mats.sandstoneWall, true);

      // =======================================================================
      // 6. BAZAAR STALLS, VISUAL-ONLY CANOPIES, LANTERN GARLANDS & DESERT VEHICLES
      // =======================================================================
      const lanternRefs = [];
      if (mp) {
        // Interior CQB set dressing for all 5 above-ground indoor spaces
        mp.buildInteriorProps(wb, mats);

        // 10 Bustling Market Stalls (spice sacks, rolled carpets, baskets) lining the winding souk lanes
        const stalls = [
          [-24, 2.4, 19, 0.15, mats.fabricCrimson, 0],
          [24, 2.4, 19, -0.15, mats.fabricSaffron, 1],
          [-38, 2.4, 18, Math.PI * 0.45, mats.fabricCobalt, 1],
          [38, 2.4, 18, -Math.PI * 0.45, mats.fabricCrimson, 0],
          [-26, 2.4, 1, 0.0, mats.fabricSaffron, 0],
          [26, 2.4, 1, 0.0, mats.fabricCobalt, 1],
          [-78, 2.4, -22, Math.PI * 0.5, mats.fabricCrimson, 0],
          [-34, 0.0, 56, 0.2, mats.fabricSaffron, 1],
          [34, 0.0, 56, -0.2, mats.fabricCobalt, 0],
          [-38, 5.0, -59, 0.0, mats.fabricCrimson, 1]
        ];
        for (const [sx, sy, sz, syaw, smat, svar] of stalls) {
          mp.buildMarketStall(wb, mats, sx, sy, sz, syaw, smat, svar);
        }

        // 10 Visual-Only Draped Bazaar Canopies Overhead (collide: false — keeps combat & grapple crisp!)
        const canopies = [
          [-16, 8.2, 20, 12.0, 6.2, 0.08, mats.fabricCrimson],
          [16, 8.2, 20, 12.0, 6.2, -0.08, mats.fabricSaffron],
          [-34, 8.0, 14, 10.5, 5.8, Math.PI * 0.5, mats.fabricCobalt],
          [34, 8.0, 14, 10.5, 5.8, Math.PI * 0.5, mats.fabricCrimson],
          [-18, 7.9, 1, 11.0, 5.6, -0.06, mats.fabricSaffron],
          [18, 7.9, 1, 11.0, 5.6, 0.06, mats.fabricCobalt],
          [-68, 8.6, -24, 11.5, 5.5, 0.12, mats.fabricCrimson],
          [66, 8.6, -24, 11.5, 5.5, -0.12, mats.fabricSaffron],
          [-22, 6.2, 52, 13.0, 5.5, 0.0, mats.fabricCobalt],
          [22, 6.2, 52, 13.0, 5.5, 0.0, mats.fabricCrimson]
        ];
        for (const [cx, cy, cz, cw, cd, cyaw, cmat] of canopies) {
          mp.buildDrapedCanopy(wb, mats, cx, cy, cz, cw, cd, cyaw, cmat);
        }

        // 8 Crisscross Glowing Brass Lantern Garlands illuminating the night bazaar alleys!
        const garlands = [
          [-50, 7.8, 22, -12, 8.2, 14, 5],
          [12, 8.2, 14, 50, 7.8, 22, 5],
          [-50, 7.8, 2, -14, 8.0, -2, 5],
          [14, 8.0, -2, 50, 7.8, 2, 5],
          [-84, 8.4, -36, -56, 8.4, -22, 5],
          [54, 8.4, -22, 84, 8.4, -36, 5],
          [-44, 6.6, 66, 44, 6.6, 66, 7],
          [-48, 10.6, -58, 48, 10.6, -58, 7]
        ];
        for (const [x0, y0, z0, x1, y1, z1, cnt] of garlands) {
          mp.buildLanternGarland(wb, mats, x0, y0, z0, x1, y1, z1, cnt, lanternRefs);
        }

        // 8 Terracotta Amphora, Brass Urn & Merchant Crate Cover Clusters
        const amphorae = [
          [-14, 2.4, 18, 0.3], [14, 2.4, 18, -0.4],
          [-16, 2.4, -18, 0.8], [21, 2.4, -18, -0.5],
          [-62, 2.4, -38, 0.2], [58, 2.4, -38, -0.3],
          [-46, 0.0, 62, 0.6], [46, 0.0, 62, -0.6]
        ];
        for (const [ax, ay, az, ayaw] of amphorae) {
          mp.buildAmphoraCluster(wb, mats, ax, ay, az, ayaw);
        }

        // 6 Carved Sandstone Palm Planters & Low Stone Benches
        const planters = [
          [-18, 0.0, 48, 0, true], [18, 0.0, 48, 0, true],
          [-26, 2.4, 24, 0, false], [26, 2.4, 24, 0, false],
          [-24, 5.0, -58, Math.PI, true], [24, 5.0, -58, Math.PI, true]
        ];
        for (const [px, py, pz, pyaw, bench] of planters) {
          mp.buildSandstonePlanter(wb, mats, px, py, pz, pyaw, bench);
        }

        // 3 Parked Vintage Desert Delivery Vans & Flatbed Trucks (B-Van, A-Site Flatbed, South Souk Truck)
        mp.buildVintageDesertTruck(wb, mats, -60, 2.4, -18, 0.35, mats.zelligeTurquoise, true); // Classic B-Van!
        mp.buildVintageDesertTruck(wb, mats, 76, 2.4, -38, -0.42, mats.plasterOchre, false);     // A-Site Spice Flatbed
        mp.buildVintageDesertTruck(wb, mats, -48, 0.0, 50, 1.15, mats.brickTerra, false);        // South Medina Delivery Truck
      }

      // =======================================================================
      // 7. NATURAL SANDSTONE WALLRUN ARCHES & ROOFTOP/TOWER GRAPPLE RINGS
      // =======================================================================
      art.addWallrunShearWall(wb, -34, 2.4, 22, 22, 5.0, 0, 0xc9ae89, 0x22999e); // West Souk Sandstone Wallrun Arch
      art.addWallrunShearWall(wb, 34, 2.4, 22, 22, 5.0, 0, 0xc9ae89, 0xcf8c2b);  // East Souk Sandstone Wallrun Arch
      art.addWallrunShearWall(wb, -22, 2.4, -36, 18, 5.0, 0, 0xb8966f, 0x276ea8); // North-West Mid Shear Wall
      art.addWallrunShearWall(wb, 22, 2.4, -36, 18, 5.0, 0, 0xb8966f, 0xa6342e);  // North-East Mid Shear Wall

      if (typeof wb.addRing === 'function') {
        wb.addRing(0, 12.2, 10.0, 1.55, 0xffc85a, 0);     // Wooden Skybridge Central Mashrabiya Grapple Ring
        wb.addRing(0, 13.4, -20.5, 1.55, 0x38d9e0, 0);    // Mid Sniper Fortress Parapet Grapple Ring
        wb.addRing(-66, 12.8, -6.0, 1.45, 0xffc85a, 0);   // B-Apartments Balcony Eave Grapple Ring
        wb.addRing(66, 12.8, -6.0, 1.45, 0x38d9e0, 0);    // Grand Palace Balcony Eave Grapple Ring
      }

      // =======================================================================
      // 8. OUTSIDE-THE-WALL MOONLIT MEDINA SILHOUETTE DOMES & DISTANT SPIRES
      // =======================================================================
      if (root.THREE && wb.group) {
        const T = root.THREE;
        const domeGeo = new T.SphereGeometry(13, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
        for (const [dx, dz] of [[-124, -104], [124, -102], [0, -124], [-126, 94], [126, 96]]) {
          wb.addBox(dx, 13, dz, 32, 26, 32, mats.darkStone, false);
          const dome = new T.Mesh(domeGeo, mats.brickTerra);
          dome.position.set(dx, 26, dz);
          dome.matrixAutoUpdate = false;
          dome.updateMatrix();
          wb.group.add(dome);
        }

        // =====================================================================
        // 9. NIGHT BAZAAR LIGHTING (6 Warm Amber SpotLights — Auto-Off on Low!)
        // =====================================================================
        const spotSpecs = [
          [0, 14.5, 68, 0, 0.0, 74, 0xffb14a, 2.2, 34],       // Medina Gatehouse Portal
          [0, 15.5, 10, 0, 2.4, 10, 0xffc266, 2.4, 38],       // Mid Octagonal Fountain & Spice Bazaar
          [-68, 15.0, -26, -68, 2.4, -26, 0xffaa44, 2.1, 34], // B-Site Souk Square
          [66, 15.0, -28, 66, 2.4, -28, 0xffb454, 2.1, 34],   // A-Site Citadel Court
          [34, 12.5, -18, 34, 2.4, -18, 0xff9a38, 1.9, 28],   // Tea House & Lantern Workshop
          [0, 17.5, -58, 0, 5.0, -66, 0xffb85c, 2.2, 36]      // North Citadel Guardhouse Courtyard
        ];
        for (const [lx, ly, lz, tx, ty, tz, col, inten, dist] of spotSpecs) {
          const sp = new T.SpotLight(col, inten, dist, Math.PI * 0.42, 0.65, 1.4);
          sp.position.set(lx, ly, lz);
          sp.target.position.set(tx, ty, tz);
          sp.castShadow = false;
          wb.group.add(sp);
          wb.group.add(sp.target);
        }

        // =====================================================================
        // 10. RISING GOLDEN INCENSE EMBERS & GENTLE SWAYING LANTERN PULSE
        //     (Single THREE.Points draw call + throttled updater -> 60 FPS Chromebook!)
        // =====================================================================
        if (typeof T.BufferGeometry === 'function' && typeof T.Points === 'function') {
          const isLow = typeof root.getGraphicsQuality === 'function' && root.getGraphicsQuality() === 'low';
          const emberCount = isLow ? 90 : 210;
          const posArr = new Float32Array(emberCount * 3);
          const seedArr = new Float32Array(emberCount * 2);
          for (let i = 0; i < emberCount; i++) {
            // Deterministic pseudo-random spread concentrated around bazaar alleys & mid fountain
            const s1 = Math.sin(i * 12.9898) * 43758.5453;
            const s2 = Math.sin(i * 78.233 + 1.7) * 43758.5453;
            const s3 = Math.sin(i * 39.425 + 4.1) * 43758.5453;
            const u = s1 - Math.floor(s1);
            const v = s2 - Math.floor(s2);
            const w = s3 - Math.floor(s3);
            posArr[i * 3] = (u - 0.5) * 150.0;
            posArr[i * 3 + 1] = 2.0 + w * 14.0;
            posArr[i * 3 + 2] = (v - 0.5) * 130.0;
            seedArr[i * 2] = 0.55 + (i % 7) * 0.14; // rise speed (m/s)
            seedArr[i * 2 + 1] = i * 0.73;          // drift phase
          }
          const emberGeo = new T.BufferGeometry();
          const posAttr = new T.BufferAttribute(posArr, 3);
          if (typeof posAttr.setUsage === 'function' && T.DynamicDrawUsage !== undefined) {
            posAttr.setUsage(T.DynamicDrawUsage);
          }
          emberGeo.setAttribute('position', posAttr);
          const emberMat = new T.PointsMaterial({
            color: 0xffc66b,
            size: 0.38,
            transparent: true,
            opacity: 0.78,
            depthWrite: false
          });
          const emberPoints = new T.Points(emberGeo, emberMat);
          emberPoints.frustumCulled = false;
          wb.group.add(emberPoints);

          if (typeof wb.addDynamicUpdater === 'function') {
            let lastTime = 0;
            let accum = 0;
            wb.addDynamicUpdater((t) => {
              const dt = lastTime > 0 ? Math.min(0.1, Math.max(0, t - lastTime)) : 0.033;
              lastTime = t;
              accum += dt;
              const stepInterval = isLow ? 0.05 : 0.033;
              if (accum < stepInterval) return;
              const step = accum;
              accum = 0;

              // Gently breathing warm bazaar lantern glow
              if (mats.lanternGlow && typeof mats.lanternGlow.emissiveIntensity === 'number') {
                mats.lanternGlow.emissiveIntensity = 1.52 + Math.sin(t * 2.4) * 0.16;
              }
              // Rising golden incense embers with soft desert breeze sway
              for (let i = 0; i < emberCount; i++) {
                const idx = i * 3;
                const spd = seedArr[i * 2];
                const ph = seedArr[i * 2 + 1];
                let ny = posArr[idx + 1] + spd * step;
                if (ny > 17.5) ny = 2.2;
                posArr[idx + 1] = ny;
                posArr[idx] += Math.sin(t * 1.1 + ph) * 0.25 * step;
              }
              posAttr.needsUpdate = true;
            });
          }
        }
      }
    }

    // =========================================================================
    // 11. SPAWNS, MULTI-TIER BOT GRAPH, RADAR ZONES & CAMERA WAYPOINTS
    // =========================================================================
    // Team Alpha: South Medina Gatehouse Courtyard (Tier 1, y = 0.1, facing North)
    const teamASpawns = [
      { x: -12, y: 0.1, z: 72, yaw: Math.PI }, { x: 0, y: 0.1, z: 70, yaw: Math.PI },
      { x: 12, y: 0.1, z: 72, yaw: Math.PI }, { x: -32, y: 0.1, z: 70, yaw: Math.PI },
      { x: 32, y: 0.1, z: 70, yaw: Math.PI }, { x: -56, y: 0.1, z: 68, yaw: Math.PI },
      { x: 56, y: 0.1, z: 68, yaw: Math.PI }, { x: -22, y: 0.1, z: 74, yaw: Math.PI },
      { x: 22, y: 0.1, z: 74, yaw: Math.PI }, { x: -44, y: 0.1, z: 74, yaw: Math.PI },
      { x: 44, y: 0.1, z: 74, yaw: Math.PI }, { x: 0, y: 0.1, z: 64, yaw: Math.PI }
    ];
    // Team Bravo: North Citadel Keep Courtyard (Tier 3, y = 5.1, facing South)
    const teamBSpawns = [
      { x: -12, y: 5.1, z: -76, yaw: 0 }, { x: 0, y: 5.1, z: -78, yaw: 0 },
      { x: 12, y: 5.1, z: -76, yaw: 0 }, { x: -32, y: 5.1, z: -74, yaw: 0 },
      { x: 32, y: 5.1, z: -74, yaw: 0 }, { x: -56, y: 5.1, z: -72, yaw: 0 },
      { x: 56, y: 5.1, z: -72, yaw: 0 }, { x: -24, y: 5.1, z: -78, yaw: 0 },
      { x: 24, y: 5.1, z: -78, yaw: 0 }, { x: -44, y: 5.1, z: -76, yaw: 0 },
      { x: 44, y: 5.1, z: -76, yaw: 0 }, { x: 0, y: 5.1, z: -56, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[1], teamBSpawns[1],
      { x: -72, y: 2.5, z: -28, yaw: -Math.PI * 0.5 }, // B-Site Souk
      { x: 68, y: 2.5, z: -28, yaw: Math.PI * 0.5 },   // A-Site Citadel Court
      { x: -66, y: 7.7, z: 12, yaw: Math.PI },         // B-Apps 2nd Floor Loft
      { x: 66, y: 7.7, z: 12, yaw: Math.PI },          // Grand Palace 2nd Floor
      { x: 0, y: 6.9, z: -28, yaw: 0 },                // Mid Sniper Fortress Arch
      { x: 0, y: 2.5, z: 22, yaw: Math.PI },           // Mid Spice Bazaar South
      { x: -46, y: 2.5, z: -34, yaw: 0.4 },            // Covered Spice Hall
      { x: 34, y: 2.5, z: -18, yaw: -0.4 },            // Tea House & Lantern Workshop
      { x: -32, y: -2.3, z: -21, yaw: Math.PI * 0.5 }, // Subterranean Cistern Underpass
      { x: 0, y: 7.7, z: 10, yaw: 0 }                  // Wooden Mashrabiya Skybridge
    ];
    const botNodes = [
      // Tier 1 South Medina Gatehouse
      { x: 0, y: 0.1, z: 68 }, { x: -56, y: 0.1, z: 58 }, { x: 56, y: 0.1, z: 58 },
      { x: 0, y: 1.2, z: 34 }, { x: -62, y: 1.2, z: 34 }, { x: 62, y: 1.2, z: 34 },
      // Tier 2 Spice Bazaar, B-Site, A-Site, 6 CQB Interiors
      { x: 0, y: 2.5, z: 20 }, { x: -12, y: 2.5, z: 10 }, { x: 12, y: 2.5, z: 10 },
      { x: -66, y: 2.5, z: 14 }, { x: -66, y: 7.7, z: 12 }, { x: -66, y: 7.7, z: -6 },
      { x: -72, y: 2.5, z: -28 }, { x: -46, y: 2.5, z: -34 }, { x: -46, y: 7.7, z: -34 },
      { x: 34, y: 2.5, z: -18 }, { x: 34, y: 7.5, z: -18 },
      { x: 66, y: 2.5, z: 14 }, { x: 66, y: 7.7, z: 12 }, { x: 66, y: 7.7, z: -6 },
      { x: 68, y: 2.5, z: -28 },
      // Sunken Aqueduct & Vaulted Subterranean Cistern Underpass
      { x: 0, y: 0.1, z: -9 }, { x: -26, y: 0.1, z: -9 }, { x: -32, y: -2.3, z: -21 },
      { x: -14, y: -2.3, z: -21 }, { x: -50.5, y: 0.0, z: -7 },
      // Elevated Sniper Fortress Arch & Wooden Skybridge
      { x: 0, y: 6.9, z: -28 }, { x: 0, y: 7.7, z: 10 },
      // Tier 3 North Citadel Keep & Guardhouse
      { x: 0, y: 5.1, z: -56 }, { x: 0, y: 5.1, z: -66 }, { x: -56, y: 5.1, z: -62 }, { x: 56, y: 5.1, z: -62 }
    ];

    const radarZones = [
      { x: -66, z: 14, w: 24, d: 34, color: 'rgba(194, 147, 98, 0.36)' },  // B-Apartments & Weaver Loft
      { x: -46, z: -34, w: 22, d: 22, color: 'rgba(156, 85, 59, 0.36)' },  // Covered Spice Hall
      { x: 0, z: -28, w: 30, d: 15, color: 'rgba(39, 110, 168, 0.42)' },   // Mid Sniper Fortress Arch
      { x: 0, z: -9, w: 80, d: 10, color: 'rgba(34, 153, 158, 0.34)' },    // Sunken Ruined Aqueduct
      { x: 34, z: -18, w: 16, d: 22, color: 'rgba(207, 140, 43, 0.36)' },  // Tea House & Lantern Workshop
      { x: 66, z: 14, w: 24, d: 34, color: 'rgba(194, 147, 98, 0.36)' },   // Grand Palace & Balcony
      { x: 0, z: -66, w: 30, d: 16, color: 'rgba(98, 88, 82, 0.42)' }      // Citadel Guardhouse & Armory
    ];

    return {
      id: 'arena_mirage', theme: 'mirage', isArena: true, course: null,
      bound: 100, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -92.5, maxX: 92.5, minZ: -82.5, maxZ: 82.5 },
      previewWaypoints: [[-74, 30, 68], [74, 28, 66], [76, 32, -68], [-76, 30, -66]]
    };
  }

  // =========================================================================
  // MAP 4: SHOOT HOUSE (arena_shoothouse) — 184m x 146m Night-Ops Desert Killhouse
  // =========================================================================
  function buildArenaShootHouse(opts) {
    const wb = getBuilder(opts, 'shoothouse');
    const art = getArt();
    const sp = getShootHouseProps();

    if (wb && art) {
      // Crisp starlit Night-Ops Desert sky dome with proving-ground floodlight horizon glow
      art.addSkyDome(wb.group, { nightOpsKillhouse: true });
      // Bespoke Night-Ops Desert Proving Ground Horizon (dark desert gravel apron + distant moonlit tapered rock buttes)
      const nightSandMat = art.getMat('sand', 0x2c2722, { roughness: 0.96, tileSize: 24 });
      wb.addBox(0, -1.25, 0, 960, 1.5, 960, nightSandMat, false);
      const T_hor = root.THREE || (typeof THREE !== 'undefined' ? THREE : null);
      if (T_hor && wb.group) {
        const butteMatA = art.getMat('sandstone', 0x353b4c, { roughness: 0.94, tileSize: 20 });
        const butteMatB = art.getMat('sandstone', 0x2b3142, { roughness: 0.94, tileSize: 20 });
        const buttes = [
          [-215, -175, 42, 66, 26, 0.4], [220, -180, 48, 72, 30, 1.1],
          [-230, 170, 40, 62, 24, 2.2], [225, 175, 44, 68, 28, 0.8],
          [0, -235, 58, 92, 32, 0.2], [0, 235, 54, 86, 28, 1.5],
          [-255, -20, 46, 74, 28, 0.9], [255, 20, 48, 78, 30, 2.0],
          [-135, -220, 36, 56, 22, 1.3], [140, 220, 38, 58, 22, 2.6]
        ];
        for (let i = 0; i < buttes.length; i++) {
          const [bx, bz, topR, botR, bh, rot] = buttes[i];
          const bMesh = new T_hor.Mesh(new T_hor.CylinderGeometry(topR, botR, bh, 7), i % 2 === 0 ? butteMatA : butteMatB);
          bMesh.position.set(bx, bh * 0.5 - 1.5, bz);
          bMesh.rotation.y = rot;
          wb.group.add(bMesh);
        }
      }

      // Shared cached Night-Ops Live-Fire Killhouse PBR Material Palette (auto-Lambert on low-end GPUs!)
      const mats = {
        dirtFloor:      art.getMat('killhouse_dirt', 0x8e795e, { roughness: 0.94, tileSize: 10 }),
        blastConc:      art.getMat('blast_concrete', 0x9a948a, { accentHex: 0x3b424a, roughness: 0.86, tileSize: 5 }),
        concDark:       art.getMat('concrete', 0x555c66, { roughness: 0.84, tileSize: 5 }),
        plywood:        art.getMat('ballistic_plywood', 0xa68256, { roughness: 0.88, tileSize: 4 }),
        woodFrame:      art.getMat('wood', 0x6b4e34, { roughness: 0.88, tileSize: 4 }),
        oliveMetal:     art.getMat('corrugated', 0x4f614c, { roughness: 0.78, metalness: 0.18, tileSize: 4 }),
        oliveCrate:     art.getMat('wood', 0x57634b, { roughness: 0.84, tileSize: 3 }),
        sandbag:        art.getMat('sandbag_wall', 0x998768, { roughness: 0.94, tileSize: 3 }),
        rustedScrap:    art.getMat('rusted_scrap', 0x7a4b35, { roughness: 0.84, metalness: 0.24, tileSize: 4 }),
        rustedOlive:    art.getMat('rusted_scrap', 0x4b5444, { roughness: 0.84, metalness: 0.22, tileSize: 4 }),
        rustedSlate:    art.getMat('rusted_scrap', 0x56616b, { roughness: 0.82, metalness: 0.24, tileSize: 4 }),
        hazardCulvert:  art.getMat('hazard_culvert', 0x70757c, { accentHex: 0xf29e38, roughness: 0.80, tileSize: 4 }),
        forkliftYellow: art.getMat('solid', 0xd69628, { roughness: 0.56, metalness: 0.24 }),
        tireRubber:     art.getMat('solid', 0x202328, { roughness: 0.92, metalness: 0.06 }),
        darkSteel:      art.getMat('solid', 0x2e353e, { roughness: 0.56, metalness: 0.42 }),
        glassDark:      art.getMat('solid', 0x162230, { roughness: 0.20, metalness: 0.62 }),
        floodGlow:      art.getMat('solid', 0xfff0cc, { roughness: 0.20, emissive: 0xffd584, emissiveIntensity: 2.0 }),
        amberGlow:      art.getMat('solid', 0xffbb52, { roughness: 0.25, emissive: 0xff9424, emissiveIntensity: 1.7 }),
        targetGlow:     art.getMat('solid', 0xff7048, { roughness: 0.25, emissive: 0xef4426, emissiveIntensity: 1.6 }),
        redBeacon:      art.getMat('solid', 0xff3b2f, { roughness: 0.20, emissive: 0xff2418, emissiveIntensity: 2.2 }),
        screenGlow:     art.getMat('solid', 0x5ee4c8, { roughness: 0.24, emissive: 0x20b59c, emissiveIntensity: 1.4 }),
        beamCone:       art.getMat('solid', 0xffe4ad, { roughness: 0.9, opacity: 0.09, emissive: 0xffca72, emissiveIntensity: 0.6 })
      };

      // =======================================================================
      // 1. COMPOUND GROUND & PRECAST PERIMETER BLAST WALLS (184m x 146m)
      // =======================================================================
      wb.addBox(0, -0.5, 0, 184.0, 1.0, 146.0, mats.dirtFloor, true);

      // Perimeter concrete T-walls (E/W trimmed cleanly inside N/S so corners never Z-fight!)
      wb.addBox(0, 4.0, -72.4, 184.0, 8.0, 1.2, mats.blastConc, true);
      wb.addBox(0, 4.0, 72.4, 184.0, 8.0, 1.2, mats.blastConc, true);
      wb.addBox(-91.4, 4.0, 0, 1.2, 8.0, 143.4, mats.blastConc, true);
      wb.addBox(91.4, 4.0, 0, 1.2, 8.0, 143.4, mats.blastConc, true);

      // Raised steel blast-wall coping rails strictly atop y=8.0 (zero coplanar overlap!)
      wb.addBox(0, 8.22, -72.4, 183.6, 0.36, 1.44, mats.concDark, false);
      wb.addBox(0, 8.22, 72.4, 183.6, 0.36, 1.44, mats.concDark, false);
      wb.addBox(-91.4, 8.22, 0, 1.44, 0.36, 143.0, mats.concDark, false);
      wb.addBox(91.4, 8.22, 0, 1.44, 0.36, 143.0, mats.concDark, false);

      // Natural tactical wallrun concrete shear panels along outer lanes & Main Street flanks
      art.addWallrunShearWall(wb, 0, 0, -71.1, 46, 5.2, Math.PI * 0.5, 0x7b818a, 0xf29e38);
      art.addWallrunShearWall(wb, 0, 0, 71.1, 46, 5.2, Math.PI * 0.5, 0x7b818a, 0x4ca8c4);
      art.addWallrunShearWall(wb, -36, 0, -17.5, 22, 4.8, Math.PI * 0.5, 0x82878e, 0xf29e38);
      art.addWallrunShearWall(wb, 36, 0, -17.5, 22, 4.8, Math.PI * 0.5, 0x82878e, 0x4ca8c4);

      // =======================================================================
      // 2. CENTER LANE: MAIN STREET + ICONIC MOUNTING WALLS + CARGO COURTYARD
      // =======================================================================
      // West (Alpha) & East (Bravo) classic Shoot House sniper mounting walls (exact 1.30m headglitch!)
      wb.addBox(-60.0, 1.65, 0, 1.4, 3.30, 18.0, mats.blastConc, true);
      wb.addBox(-62.7, 1.0, 0, 3.8, 2.0, 14.0, mats.concDark, true); // Strictly clear of wall (-60.8 vs -60.7)
      wb.addStaircase(-68.0, 0.0, 0, -64.7, 2.0, 0, 4.4, mats.concDark);
      wb.addBox(-60.0, 3.36, 0, 1.46, 0.08, 17.6, mats.amberGlow, false); // Crisp night sightline cap strip

      wb.addBox(60.0, 1.65, 0, 1.4, 3.30, 18.0, mats.blastConc, true);
      wb.addBox(62.7, 1.0, 0, 3.8, 2.0, 14.0, mats.concDark, true);
      wb.addStaircase(68.0, 0.0, 0, 64.7, 2.0, 0, 4.4, mats.concDark);
      wb.addBox(60.0, 3.36, 0, 1.46, 0.08, 17.6, mats.amberGlow, false);

      // Central Cargo & Plywood Breach Courtyard (x = -16..+16, z = -14..+14)
      // Open-frame plywood breach house anchoring North edge of Main Street (clear mid longshot sightline at z=0!)
      wb.addBuilding(0, 0, -10.5, 22, 4.6, 8.0, {
        wallMat: mats.plywood, trimMat: mats.concDark, roofMat: mats.concDark,
        parapetH: 0.7,
        doors: [
          { side: 'W', offset: 0, width: 4.4, height: 3.6 },
          { side: 'E', offset: 0, width: 4.4, height: 3.6 },
          { side: 'N', offset: 0, width: 5.2, height: 3.6 },
          { side: 'S', offset: 0, width: 5.2, height: 3.6 }
        ]
      });
      // South-center courtyard tactical cargo crates + sandbag pits flanking Main Street (leaves z=-2..+2 clean for longshots!)
      wb.addBox(-11.0, 1.15, 7.5, 3.6, 2.3, 3.2, mats.oliveCrate, true);
      wb.addBox(-11.0, 3.05, 7.5, 2.2, 1.4, 2.0, mats.plywood, true);
      wb.addBox(11.0, 1.15, 7.5, 3.6, 2.3, 3.2, mats.oliveCrate, true);
      wb.addBox(11.0, 3.05, 7.5, 2.2, 1.4, 2.0, mats.plywood, true);
      // Central low cargo pallet island (waist-high crouch/slide cover right off center axis)
      wb.addBox(0, 0.62, 6.2, 6.4, 1.24, 2.6, mats.plywood, true);

      if (sp) {
        // Mid Street sandbag cover & concrete Jersey barriers
        sp.buildSandbagBunker(wb, mats, -28, 0, -5.2, 4.8, 1.28, 0.14);
        sp.buildSandbagBunker(wb, mats, 28, 0, 5.2, 4.8, 1.28, -0.14);
        sp.buildJerseyBarrier(wb, mats, -26, 0, 8.8, 4.6, -0.22);
        sp.buildJerseyBarrier(wb, mats, 26, 0, -8.8, 4.6, 0.22);
        // Tire stacks anchoring courtyard corners
        sp.buildTireStack(wb, mats, -16.5, 0, -4.2, 4, 0.58, true);
        sp.buildTireStack(wb, mats, 16.5, 0, -4.2, 4, 0.58, true);
        sp.buildTireStack(wb, mats, -16.2, 0, 10.5, 3, 0.56, true);
        sp.buildTireStack(wb, mats, 16.2, 0, 10.5, 3, 0.56, true);
        // Illuminated bullet-riddled silhouette targets lining Main Street live-fire courtyard!
        sp.buildIlluminatedTarget(wb, mats, -20.5, 0, -11.5, 0.45, 'hostile');
        sp.buildIlluminatedTarget(wb, mats, 20.5, 0, -11.5, -0.45, 'amber');
        sp.buildIlluminatedTarget(wb, mats, -5.2, 0, 11.8, Math.PI, 'hostile');
        sp.buildIlluminatedTarget(wb, mats, 5.2, 0, 11.8, Math.PI, 'amber');
      }

      // =======================================================================
      // 3. NORTH LANE: JUNKYARD (Burned Truck, Stacked Cars, Forklift, Containers & Slide Culvert!)
      // =======================================================================
      // Angled open-ended shipping containers + climbable North-Center container deck
      art.addShippingContainer(wb, -38, 0, -44, 0.24, 0x4f614c, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, 38, 0, -44, -0.24, 0x9c5a2c, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, 0, 0, -56, 0.0, 0x355c72, false, 16, 4.8, 4.4);

      if (sp) {
        // Climbable crate mantle stack onto North-Center Blue Container roof (y = 4.4m)!
        sp.buildClimbableCrateStack(wb, mats, -11.8, 0, -56, 0);
        // Slide-Through Concrete Drainage Culvert linking Center Courtyard -> Junkyard (1.48m clear height!)
        sp.buildSlideCulvert(wb, mats, 0, 0, -27.5, 3.8, 5.2, 0, { totalH: 3.8, pierW: 1.4 });
        // Hero Junkyard Wrecks: Burned 6x6 Military Truck, Stacked Rusted Cars & Industrial Forklift!
        sp.buildBurnedMilitaryTruck(wb, mats, -15, 0, -37, 0.42);
        sp.buildStackedRustedCars(wb, mats, 16, 0, -37, -0.38);
        sp.buildStackedRustedCars(wb, mats, 60, 0, -54, 0.26);
        sp.buildIndustrialForklift(wb, mats, -60, 0, -48, 0.62);
        // Junkyard sandbags, tire stacks & glowing live-fire targets
        sp.buildSandbagBunker(wb, mats, -24, 0, -56, 5.2, 1.28, 0.12);
        sp.buildSandbagBunker(wb, mats, 24, 0, -56, 5.2, 1.28, -0.12);
        sp.buildTireStack(wb, mats, -52, 0, -34, 4, 0.60, true);
        sp.buildTireStack(wb, mats, 52, 0, -34, 4, 0.60, true);
        sp.buildTireStack(wb, mats, -6, 0, -45, 3, 0.56, true);
        sp.buildIlluminatedTarget(wb, mats, -30, 0, -64, 0.2, 'amber');
        sp.buildIlluminatedTarget(wb, mats, 30, 0, -64, -0.2, 'hostile');
        sp.buildIlluminatedTarget(wb, mats, -68, 0, -36, 1.1, 'hostile');
        sp.buildIlluminatedTarget(wb, mats, 68, 0, -36, -1.1, 'amber');
      }

      // =======================================================================
      // 4. SOUTH LANE: 2-STORY MULTI-ROOM OFFICE + CRAMPED MULTI-PATH SHANTY TOWN
      // =======================================================================
      // Ground Floor Multi-Room Killhouse Office (x = 0, z = 42, 38m x 5.2m x 22m)
      wb.addBuilding(0, 0, 42, 38, 5.2, 22, {
        wallMat: mats.blastConc, floorMat: mats.concDark, roofMat: mats.concDark, trimMat: mats.oliveMetal,
        parapetH: 0, ceilingLight: false,
        doors: [
          { side: 'W', offset: 0, width: 4.8, height: 4.0 },
          { side: 'E', offset: 0, width: 4.8, height: 4.0 },
          { side: 'N', offset: -10, width: 4.4, height: 4.0 },
          { side: 'N', offset: 10, width: 4.4, height: 4.0 },
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ]
      });
      // Second Floor Office Command Briefing Room (iconic twin North sniper windows overlooking Mid & Junkyard!)
      wb.addBuilding(0, 5.2, 42, 36, 5.0, 20, {
        wallMat: mats.oliveMetal, floorMat: mats.concDark, roofMat: mats.concDark, trimMat: mats.blastConc,
        parapetH: 1.05, ceilingLight: false,
        doors: [
          { side: 'W', offset: 0, width: 4.6, height: 4.0 },
          { side: 'E', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [
          { side: 'N', offset: -9, width: 6.4, sillH: 1.24, headH: 3.6 },
          { side: 'N', offset: 9, width: 6.4, sillH: 1.24, headH: 3.6 },
          { side: 'S', offset: 0, width: 6.2, sillH: 1.24, headH: 3.6 }
        ]
      });
      // Twin wide smooth exterior Office steel staircases & catwalk landings strictly outside 1st-floor walls (±19.0!)
      wb.addBox(-22.3, 4.9, 42, 6.0, 0.58, 8.0, mats.concDark, true);
      wb.addStaircase(-36.5, 0.0, 42, -25.4, 5.2, 42, 4.4, mats.concDark);
      wb.addBox(22.3, 4.9, 42, 6.0, 0.58, 8.0, mats.concDark, true);
      wb.addStaircase(36.5, 0.0, 42, 25.4, 5.2, 42, 4.4, mats.concDark);

      if (sp) {
        sp.buildOfficeInteriors(wb, mats, 0, 0, 42);
      }

      // WEST SHANTY TOWN (Cramped Multi-Path CQB Plywood Maze + Walkable Roof Jump!)
      wb.addBuilding(-54, 0, 45, 18, 4.6, 16, {
        wallMat: mats.plywood, trimMat: mats.concDark, roofMat: mats.concDark,
        parapetH: 0.55,
        doors: [
          { side: 'N', offset: 0, width: 4.2, height: 3.6 },
          { side: 'S', offset: 0, width: 4.2, height: 3.6 },
          { side: 'W', offset: 0, width: 4.2, height: 3.6 },
          { side: 'E', offset: 0, width: 4.2, height: 3.6 }
        ]
      });
      wb.addBuilding(-54, 0, 26, 16, 4.6, 10, {
        wallMat: mats.oliveMetal, trimMat: mats.concDark, roofMat: mats.concDark,
        parapetH: 0.55,
        doors: [
          { side: 'N', offset: -2.5, width: 4.0, height: 3.6 },
          { side: 'S', offset: 2.5, width: 4.0, height: 3.6 },
          { side: 'W', offset: 0, width: 3.8, height: 3.6 },
          { side: 'E', offset: 0, width: 3.8, height: 3.6 }
        ]
      });
      // Connecting wooden roof catwalk linking Shanty South roof -> Shanty North roof (y = 4.6m!)
      wb.addBox(-54, 4.35, 34.0, 4.8, 0.50, 5.8, mats.woodFrame, true);

      // EAST BREACH SHANTY COMPOUND (Multi-Path Plywood Breach Compound + Walkable Roof Jump!)
      wb.addBuilding(54, 0, 45, 18, 4.6, 16, {
        wallMat: mats.plywood, trimMat: mats.concDark, roofMat: mats.concDark,
        parapetH: 0.55,
        doors: [
          { side: 'N', offset: 0, width: 4.2, height: 3.6 },
          { side: 'S', offset: 0, width: 4.2, height: 3.6 },
          { side: 'W', offset: 0, width: 4.2, height: 3.6 },
          { side: 'E', offset: 0, width: 4.2, height: 3.6 }
        ]
      });
      wb.addBuilding(54, 0, 26, 16, 4.6, 10, {
        wallMat: mats.plywood, trimMat: mats.concDark, roofMat: mats.concDark,
        parapetH: 0.55,
        doors: [
          { side: 'N', offset: 2.5, width: 4.0, height: 3.6 },
          { side: 'S', offset: -2.5, width: 4.0, height: 3.6 },
          { side: 'W', offset: 0, width: 3.8, height: 3.6 },
          { side: 'E', offset: 0, width: 3.8, height: 3.6 }
        ]
      });
      wb.addBox(54, 4.35, 34.0, 4.8, 0.50, 5.8, mats.woodFrame, true);

      if (sp) {
        // Climbable crate mantle stacks onto West Shanty roof & East Shanty roof (y = 4.6m!)
        sp.buildClimbableCrateStack(wb, mats, -66.5, 0, 45, 0);
        sp.buildClimbableCrateStack(wb, mats, 66.5, 0, 45, Math.PI);
        // Twin Slide-Through Plywood Breach Portals linking Shanty Town <-> Office Flanks (1.48m clearance!)
        sp.buildSlideCulvert(wb, mats, -36, 0, 26, 3.6, 3.4, Math.PI * 0.5, { plywood: true, totalH: 3.8, pierW: 1.2 });
        sp.buildSlideCulvert(wb, mats, 36, 0, 26, 3.6, 3.4, Math.PI * 0.5, { plywood: true, totalH: 3.8, pierW: 1.2 });
        // Shanty Town cramped alley sandbags, tire stacks & glowing silhouette targets
        sp.buildSandbagBunker(wb, mats, -48, 0, 34, 3.8, 1.24, Math.PI * 0.5);
        sp.buildSandbagBunker(wb, mats, 48, 0, 34, 3.8, 1.24, Math.PI * 0.5);
        sp.buildTireStack(wb, mats, -61.5, 0, 34.5, 3, 0.54, true);
        sp.buildTireStack(wb, mats, 61.5, 0, 34.5, 3, 0.54, true);
        sp.buildIlluminatedTarget(wb, mats, -54, 0, 62, Math.PI, 'hostile');
        sp.buildIlluminatedTarget(wb, mats, 54, 0, 62, Math.PI, 'amber');
        sp.buildIlluminatedTarget(wb, mats, -26, 0, 58, 0.6, 'amber');
        sp.buildIlluminatedTarget(wb, mats, 26, 0, 58, -0.6, 'hostile');
      }

      // =======================================================================
      // 5. STENCILED RANGE SIGNS, FLOODLIGHT TOWERS & GUARD WATCHTOWERS
      // =======================================================================
      art.addSignBoard(wb, -90.4, 4.6, 0, 9.6, 3.2, Math.PI * 0.5, '#1d3240', '#f5efe2', 'ALPHA GATE', 'RANGE 04 · LIVE FIRE', { neon: true, glowColor: '#58b8e6' });
      art.addSignBoard(wb, 90.4, 4.6, 0, 9.6, 3.2, -Math.PI * 0.5, '#5c261c', '#f5efe2', 'BRAVO GATE', 'RANGE 04 · LIVE FIRE', { neon: true, glowColor: '#f2784b' });
      art.addSignBoard(wb, 0, 9.2, 31.4, 10.4, 2.4, Math.PI, '#263028', '#ffcf78', 'KILLHOUSE OFFICE', 'SECTOR 02 · COMMAND', { neon: true, glowColor: '#ffb347' });
      art.addSignBoard(wb, 0, 6.2, -71.5, 10.0, 2.2, 0, '#362c22', '#ffcf78', 'LANE 01 · JUNKYARD', 'CAUTION · LIVE FIRE', { neon: true, glowColor: '#f29e38' });
      art.addSignBoard(wb, -74, 4.4, -56, 7.0, 2.0, 0.65, '#2b2f36', '#f2b84b', 'JUNKYARD', 'SLIDE CULVERT AHEAD', { neon: true, glowColor: '#f29e38' });
      art.addSignBoard(wb, -74, 4.4, 56, 7.0, 2.0, 2.45, '#2b2f36', '#6ad4e8', 'SHANTY TOWN', 'ROOF MANTLE · CQB', { neon: true, glowColor: '#4ca8c4' });

      if (sp) {
        // 6 Towering Night-Ops Stadium Floodlight Towers framing the entire proving ground!
        sp.buildFloodlightTower(wb, mats, -84, 0, -24, 1.15, 17.0);
        sp.buildFloodlightTower(wb, mats, 84, 0, 24, -1.95, 17.0);
        sp.buildFloodlightTower(wb, mats, -26, 0, -67, 0.22, 16.5);
        sp.buildFloodlightTower(wb, mats, 26, 0, -67, -0.22, 16.5);
        sp.buildFloodlightTower(wb, mats, -76, 0, 66, 2.55, 16.5);
        sp.buildFloodlightTower(wb, mats, 76, 0, 66, -2.55, 16.5);

        // 4 Tall Perimeter Military Guard Watchtowers outside the blast wall
        for (const [tx, tz, tyaw] of [[-108, -86, 0.6], [108, -86, -0.6], [-108, 86, 2.5], [108, 86, -2.5]]) {
          sp.buildWatchtowerPerimeter(wb, mats, tx, 0, tz, tyaw);
        }
      }

      // =======================================================================
      // 6. SIX TARGETED FLOODLIGHT SPOTLIGHTS + AIRBORNE DESERT DUST MOTES
      // =======================================================================
      const T = root.THREE || (typeof THREE !== 'undefined' ? THREE : null);
      if (T && wb.group) {
        const spotSpecs = [
          [-78, 17.0, -20, -42, 0.0, 0, 0xffe2b0, 2.3, 52],   // Alpha Gate & West Main Street
          [78, 17.0, 20, 42, 0.0, 0, 0xffe2b0, 2.3, 52],      // Bravo Gate & East Main Street
          [0, 18.5, -20, 0, 0.0, 0, 0xffd58e, 2.5, 48],       // Center Cargo & Breach Courtyard
          [0, 17.5, -66, 0, 0.0, -40, 0xffc878, 2.4, 52],     // North Junkyard Wrecks & Containers
          [-68, 17.0, 64, -46, 0.0, 38, 0xffd89c, 2.2, 48],   // West Shanty Town & Office Stairs
          [68, 17.0, 64, 46, 0.0, 38, 0xffd89c, 2.2, 48]      // East Breach Shanty & Office Courtyard
        ];
        for (const [lx, ly, lz, tx, ty, tz, col, inten, dist] of spotSpecs) {
          const sl = new T.SpotLight(col, inten, dist, Math.PI * 0.44, 0.62, 1.35);
          sl.position.set(lx, ly, lz);
          sl.target.position.set(tx, ty, tz);
          sl.castShadow = false;
          wb.group.add(sl);
          wb.group.add(sl.target);
        }

        // Single-draw-call warm desert dust motes catching stadium floodlight cones
        if (typeof T.BufferGeometry === 'function' && typeof T.Points === 'function') {
          const isLow = typeof root.getGraphicsQuality === 'function' && root.getGraphicsQuality() === 'low';
          const moteCount = isLow ? 85 : 190;
          const posArr = new Float32Array(moteCount * 3);
          const seedArr = new Float32Array(moteCount * 2);
          for (let i = 0; i < moteCount; i++) {
            const s1 = Math.sin(i * 19.193) * 43758.5453;
            const s2 = Math.sin(i * 63.721 + 2.3) * 43758.5453;
            const s3 = Math.sin(i * 41.317 + 5.1) * 43758.5453;
            const u = s1 - Math.floor(s1);
            const v = s2 - Math.floor(s2);
            const w = s3 - Math.floor(s3);
            posArr[i * 3] = (u - 0.5) * 168.0;
            posArr[i * 3 + 1] = 3.8 + w * 12.2;
            posArr[i * 3 + 2] = (v - 0.5) * 132.0;
            seedArr[i * 2] = 0.45 + (i % 6) * 0.14;
            seedArr[i * 2 + 1] = i * 0.87;
          }
          const moteGeo = new T.BufferGeometry();
          const posAttr = new T.BufferAttribute(posArr, 3);
          if (typeof posAttr.setUsage === 'function' && T.DynamicDrawUsage !== undefined) {
            posAttr.setUsage(T.DynamicDrawUsage);
          }
          moteGeo.setAttribute('position', posAttr);
          let moteTex = null;
          if (typeof document !== 'undefined') {
            const mc = document.createElement('canvas');
            mc.width = 32;
            mc.height = 32;
            const mctx = mc.getContext('2d');
            if (mctx) {
              const mg = mctx.createRadialGradient(16, 16, 1, 16, 16, 15);
              mg.addColorStop(0.0, 'rgba(255,236,192,1.0)');
              mg.addColorStop(0.45, 'rgba(255,212,148,0.45)');
              mg.addColorStop(1.0, 'rgba(255,200,120,0.0)');
              mctx.fillStyle = mg;
              mctx.fillRect(0, 0, 32, 32);
              moteTex = new T.CanvasTexture(mc);
            }
          }
          const moteMat = new T.PointsMaterial({
            color: 0xffdea6,
            map: moteTex || undefined,
            size: 0.24,
            transparent: true,
            opacity: 0.46,
            depthWrite: false,
            blending: T.AdditiveBlending
          });
          const motePoints = new T.Points(moteGeo, moteMat);
          motePoints.frustumCulled = false;
          wb.group.add(motePoints);

          if (typeof wb.addDynamicUpdater === 'function') {
            let lastTime = 0;
            let accum = 0;
            wb.addDynamicUpdater((t) => {
              const dt = lastTime > 0 ? Math.min(0.1, Math.max(0, t - lastTime)) : 0.033;
              lastTime = t;
              accum += dt;
              const stepInterval = isLow ? 0.05 : 0.033;
              if (accum < stepInterval) return;
              const step = accum;
              accum = 0;

              if (mats.redBeacon && typeof mats.redBeacon.emissiveIntensity === 'number') {
                mats.redBeacon.emissiveIntensity = 1.65 + Math.sin(t * 3.6) * 0.75;
              }
              for (let i = 0; i < moteCount; i++) {
                const idx = i * 3;
                const spd = seedArr[i * 2];
                const ph = seedArr[i * 2 + 1];
                let nx = posArr[idx] + spd * 0.75 * step;
                if (nx > 84.0) nx = -84.0;
                posArr[idx] = nx;
                posArr[idx + 1] += Math.sin(t * 0.9 + ph) * 0.16 * step;
                if (posArr[idx + 1] > 16.0) posArr[idx + 1] = 3.8;
                if (posArr[idx + 1] < 3.6) posArr[idx + 1] = 15.2;
              }
              posAttr.needsUpdate = true;
            });
          }
        }
      }
    }

    // =========================================================================
    // 7. SPAWNS, MULTI-TIER BOT NAVIGATION GRAPH, UAV RADAR & PREVIEW CAMERA
    // =========================================================================
    const teamASpawns = [
      { x: -82, y: 0.1, z: 0, yaw: -Math.PI * 0.5 }, { x: -82, y: 0.1, z: -18, yaw: -Math.PI * 0.5 },
      { x: -82, y: 0.1, z: 18, yaw: -Math.PI * 0.5 }, { x: -78, y: 0.1, z: -38, yaw: -Math.PI * 0.45 },
      { x: -78, y: 0.1, z: 38, yaw: -Math.PI * 0.55 }, { x: -84, y: 0.1, z: -54, yaw: -Math.PI * 0.42 },
      { x: -84, y: 0.1, z: 54, yaw: -Math.PI * 0.58 }, { x: -74, y: 0.1, z: -12, yaw: -Math.PI * 0.5 },
      { x: -74, y: 0.1, z: 12, yaw: -Math.PI * 0.5 }, { x: -84, y: 0.1, z: -28, yaw: -Math.PI * 0.5 },
      { x: -84, y: 0.1, z: 28, yaw: -Math.PI * 0.5 }, { x: -76, y: 0.1, z: 0, yaw: -Math.PI * 0.5 }
    ];
    const teamBSpawns = [
      { x: 82, y: 0.1, z: 0, yaw: Math.PI * 0.5 }, { x: 82, y: 0.1, z: 18, yaw: Math.PI * 0.5 },
      { x: 82, y: 0.1, z: -18, yaw: Math.PI * 0.5 }, { x: 78, y: 0.1, z: 38, yaw: Math.PI * 0.55 },
      { x: 78, y: 0.1, z: -38, yaw: Math.PI * 0.45 }, { x: 84, y: 0.1, z: 54, yaw: Math.PI * 0.58 },
      { x: 84, y: 0.1, z: -54, yaw: Math.PI * 0.42 }, { x: 74, y: 0.1, z: 12, yaw: Math.PI * 0.5 },
      { x: 74, y: 0.1, z: -12, yaw: Math.PI * 0.5 }, { x: 84, y: 0.1, z: 28, yaw: Math.PI * 0.5 },
      { x: 84, y: 0.1, z: -28, yaw: Math.PI * 0.5 }, { x: 76, y: 0.1, z: 0, yaw: Math.PI * 0.5 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: 0, y: 5.3, z: 42, yaw: Math.PI },           // Office 2nd Floor Briefing Room
      { x: 0, y: 0.1, z: -46, yaw: 0 },                // North Junkyard Center
      { x: -46, y: 0.1, z: -62, yaw: -0.4 },           // NW Junkyard Container Flank
      { x: 46, y: 0.1, z: -62, yaw: 0.4 },             // NE Junkyard Wreck Corner
      { x: -54, y: 0.2, z: 45, yaw: -Math.PI * 0.6 },  // West Shanty Town Interior
      { x: 54, y: 0.2, z: 45, yaw: Math.PI * 0.6 },    // East Breach Shanty Interior
      { x: -54, y: 4.7, z: 45, yaw: -Math.PI * 0.3 },  // West Shanty Rooftop
      { x: 54, y: 4.7, z: 45, yaw: Math.PI * 0.3 },    // East Shanty Rooftop
      { x: 0, y: 0.1, z: 62, yaw: Math.PI },           // South Office Rear Lane
      { x: 0, y: 0.1, z: 0, yaw: 0 }                   // Center Cargo Courtyard
    ];
    const botNodes = [
      // Alpha & Bravo Spawn Gates + Mounting Decks
      { x: -78, y: 0.1, z: 0 }, { x: -74, y: 0.1, z: -42 }, { x: -74, y: 0.1, z: 42 },
      { x: 78, y: 0.1, z: 0 }, { x: 74, y: 0.1, z: -42 }, { x: 74, y: 0.1, z: 42 },
      // North Junkyard, Containers, Wrecks & Container Roof
      { x: -38, y: 0.2, z: -44 }, { x: 0, y: 0.1, z: -44 }, { x: 38, y: 0.2, z: -44 },
      { x: 0, y: 4.5, z: -56 }, { x: -24, y: 0.1, z: -26 }, { x: 24, y: 0.1, z: -26 },
      // Main Street & Center Cargo Courtyard
      { x: -42, y: 0.1, z: 0 }, { x: 0, y: 0.1, z: 0 }, { x: 0, y: 0.2, z: -10.5 }, { x: 42, y: 0.1, z: 0 },
      // Multi-Room 2-Story Office (Ground & 2nd Floor)
      { x: -10, y: 0.2, z: 42 }, { x: 10, y: 0.2, z: 42 },
      { x: -22, y: 5.3, z: 42 }, { x: 0, y: 5.3, z: 42 }, { x: 22, y: 5.3, z: 42 },
      // Cramped Multi-Path Shanty Town & Walkable Shanty Roofs
      { x: -54, y: 0.2, z: 45 }, { x: -54, y: 0.2, z: 26 }, { x: -54, y: 4.7, z: 45 },
      { x: 54, y: 0.2, z: 45 }, { x: 54, y: 0.2, z: 26 }, { x: 54, y: 4.7, z: 45 }
    ];

    const radarZones = [
      { x: 0, z: 42, w: 46, d: 22, color: 'rgba(214, 128, 56, 0.38)' },    // 2-Story Killhouse Office
      { x: -54, z: 36, w: 20, d: 34, color: 'rgba(76, 168, 196, 0.34)' },  // West Shanty Town
      { x: 54, z: 36, w: 20, d: 34, color: 'rgba(76, 168, 196, 0.34)' },   // East Breach Shanty
      { x: 0, z: -2, w: 32, d: 22, color: 'rgba(242, 158, 56, 0.28)' },    // Center Cargo Courtyard
      { x: -38, z: -44, w: 26, d: 24, color: 'rgba(116, 134, 108, 0.36)' },// West Junkyard & Forklift
      { x: 38, z: -44, w: 26, d: 24, color: 'rgba(156, 90, 44, 0.36)' }    // East Junkyard Wrecks
    ];

    return {
      id: 'arena_shoothouse', theme: 'shoothouse', isArena: true, course: null,
      bound: 100, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -92, maxX: 92, minZ: -73, maxZ: 73 },
      previewWaypoints: [[-78, 28, -56], [78, 26, -56], [78, 30, 58], [-78, 28, 58]]
    };
  }

  // =========================================================================
  // MAP 5: HIGHRISE (arena_highrise) — 136m x 100m 6-Tower Skyline Grapple Arena
  // =========================================================================
  function buildArenaHighrise(opts) {
    const wb = getBuilder(opts, 'highrise');
    const art = getArt();

    if (wb && art) {
      // Sun-drenched high-altitude metropolitan skyline sky dome
      art.addSkyDome(wb.group, {
        top: '#1e58a4', mid: '#6eb2e6', horizon: '#e2eef7', ground: '#5e738a', sun: '#fff5d4'
      });

      // High-Readability Skyscraper Construction & Corporate Rooftop PBR Material Palette
      const matWallCool      = art.getMat('officepanel', 0xdce3ea, { accentHex: 0x6f8296, roughness: 0.84, tileSize: 6 }); // Cool limestone/aluminum cladding
      const matWallWarm      = art.getMat('officepanel', 0xe4ded4, { accentHex: 0x8a7d6d, roughness: 0.84, tileSize: 6 }); // Warm travertine corporate cladding
      const matWallInd       = art.getMat('concrete', 0xd1d5da, { roughness: 0.88, tileSize: 6 });                           // Precast architectural concrete
      const matFloorOffice   = art.getMat('terrazzo', 0xc2cbd4, { accentHex: 0x8899aa, roughness: 0.72, tileSize: 5 });    // Polished corporate terrazzo
      const matFloorWarm     = art.getMat('terrazzo', 0xcac3b8, { accentHex: 0x9c8e7c, roughness: 0.74, tileSize: 5 });    // Warm stone office floor
      const matRoofDeck      = art.getMat('concrete', 0x828e9a, { roughness: 0.90, tileSize: 6 });                         // Weathered rooftop concrete deck
      const matParapetCap    = art.getMat('concrete', 0xc8d0d8, { roughness: 0.80, tileSize: 4 });                         // Crisp precast parapet coping cap
      const matShaftGlass    = art.getMat('curtainwall', 0x4b6884, { accentHex: 0xaad6f8, roughness: 0.34, metalness: 0.36, tileSize: 10 }); // Skyscraper glass curtain-wall shaft
      const matSkybridge     = art.getMat('grate', 0x5c6875, { roughness: 0.56, metalness: 0.44, tileSize: 3 });           // Steel-grate skybridges
      const matStair         = art.getMat('grate', 0x68737f, { roughness: 0.62, metalness: 0.36, tileSize: 3 });           // Steel-tread staircases
      const matCover         = art.getMat('concrete', 0x5c6773, { roughness: 0.84, tileSize: 4 });                         // Architectural waist/pillar cover
      const matCoverCap      = art.getMat('solid', 0x313a44, { roughness: 0.46, metalness: 0.48 });                        // Anodized dark steel cover cap
      const matHvacBody      = art.getMat('corrugated', 0x8b96a1, { roughness: 0.60, metalness: 0.38, tileSize: 3 });      // Galvanized rooftop HVAC chillers
      const matHvacGrille    = art.getMat('grate', 0x2a323b, { roughness: 0.50, metalness: 0.52, tileSize: 1.5 });         // Rooftop HVAC fan grilles
      const matCrateBlue     = art.getMat('corrugated', 0x356d8a, { roughness: 0.68, metalness: 0.28, tileSize: 3 });      // Catch-deck supply crates
      const matCrateTimber   = art.getMat('wood', 0xa67c52, { roughness: 0.88, tileSize: 4 });                             // Crane cargo timber bundles
      const matCatchDeck     = art.getMat('grate', 0x3d4752, { roughness: 0.66, metalness: 0.44, tileSize: 4 });           // Lower maintenance steel decks
      const matHazardTrim    = art.getMat('hazard', 0xebb126, { accentHex: 0x22272c, roughness: 0.68, tileSize: 2.5 });    // Diagonal safety-hazard stripe
      const matCraneYel      = art.getMat('solid', 0xebae1c, { roughness: 0.46, metalness: 0.32 });                        // Painted industrial tower-crane yellow
      const matCraneSteel    = art.getMat('solid', 0x303943, { roughness: 0.44, metalness: 0.58 });                        // Gunmetal structural steel
      const matCabGlass      = art.getMat('solid', 0x203c52, { roughness: 0.14, metalness: 0.66 });                        // Tinted operator cab visor glass
      const matBeaconRed     = art.getMat('solid', 0xe83a2d, { roughness: 0.22, emissive: 0xd92418, emissiveIntensity: 0.92 }); // Aviation warning beacon
      const matHeliLamp      = art.getMat('solid', 0xffd258, { roughness: 0.25, emissive: 0xf4a61a, emissiveIntensity: 0.72 }); // Helipad perimeter lamp
      const matStairCurb     = art.getMat('concrete', 0x626f7c, { roughness: 0.82, tileSize: 4 });                         // Concrete stairwell hatch curb
      const matBulkheadSide  = art.getMat('corrugated', 0x5c6876, { roughness: 0.62, metalness: 0.36, tileSize: 3 });      // Corrugated rooftop bulkhead screen
      const matGrappleCyan   = art.getMat('solid', 0x24cff2, { roughness: 0.32, metalness: 0.42, emissive: 0x0d5870, emissiveIntensity: 0.44 }); // Anodized cyan grapple anchors
      const matWindowSill    = art.getMat('solid', 0xd6e8f4, { roughness: 0.36, metalness: 0.42, emissive: 0x1d6882, emissiveIntensity: 0.22 }); // Brushed aluminum window frames
      const matWallrun       = art.getMat('billboard', 0x39434f, { accentHex: 0xf56e22, roughness: 0.68, metalness: 0.26, tileSize: 4 }); // Urban wallrun billboards
      const matHeliPad       = art.getMat('asphalt', 0x3b444f, { roughness: 0.88, tileSize: 5 });                          // Elastomeric asphalt helipad deck
      const matHeliPaint     = art.getMat('solid', 0xf2be2b, { roughness: 0.72, metalness: 0.08 });                        // Aviation-yellow helipad paint
      const matMistDeck      = art.getMat('solid', 0x738ba4, { roughness: 0.96, metalness: 0.02 });                        // Deep urban canyon atmospheric haze floor
      const matSkyGlassA     = art.getMat('curtainwall', 0x66819c, { accentHex: 0xbcd8ee, roughness: 0.52, metalness: 0.28, tileSize: 16 });
      const matSkyGlassB     = art.getMat('curtainwall', 0x7a92aa, { accentHex: 0xd0e4f2, roughness: 0.56, metalness: 0.24, tileSize: 16 });
      const matSkyConc       = art.getMat('concrete', 0x899cb0, { roughness: 0.86, tileSize: 14 });

      // 6 Distinct Tower Architectural Identity Fascia & Parapet Materials (instant mid-air callouts)
      const matCobalt  = art.getMat('solid', 0x276ab8, { roughness: 0.54, metalness: 0.22 }); // T1 Alpha Spire (West)
      const matCrimson = art.getMat('solid', 0xc74538, { roughness: 0.54, metalness: 0.22 }); // T2 Bravo Block (East)
      const matAmber   = art.getMat('solid', 0xd99622, { roughness: 0.54, metalness: 0.22 }); // T3 Amber Loft (NW High)
      const matJade    = art.getMat('solid', 0x249279, { roughness: 0.54, metalness: 0.22 }); // T4 Jade Terrace (NE Mid-High)
      const matOchre   = art.getMat('solid', 0xd4672b, { roughness: 0.54, metalness: 0.22 }); // T5 Ochre Works (SW Low-Mid)
      const matViolet  = art.getMat('solid', 0x7454bd, { roughness: 0.54, metalness: 0.22 }); // T6 Violet Relay (SE Mid)

      // Helper: exact non-overlapping axis-aligned slab from [x0,x1] x [y0,y1] x [z0,z1]
      const addSpanBox = (x0, x1, y0, y1, z0, z1, mat, collide = true) => {
        const sx = x1 - x0;
        const sy = y1 - y0;
        const sz = z1 - z0;
        if (sx <= 0.02 || sy <= 0.02 || sz <= 0.02) return null;
        return wb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, sx, sy, sz, mat, collide);
      };

      // Helper: true point-to-point 3D structural steel strut / cable (for crane stay-cables, lattice X-bracing & knee braces)
      const addStrut = (a, b, w, h, mat) => {
        if (typeof THREE === 'undefined' || !wb.group) return null;
        const A = new THREE.Vector3(a[0], a[1], a[2]);
        const B = new THREE.Vector3(b[0], b[1], b[2]);
        const dir = B.clone().sub(A);
        const len = dir.length();
        if (len < 0.05) return null;
        const geom = new THREE.BoxGeometry(w, h, len);
        const m = new THREE.Mesh(geom, mat);
        m.position.copy(A).add(B).multiplyScalar(0.5);
        const up = Math.abs(dir.y / len) > 0.96 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(dir.normalize(), new THREE.Vector3(), up));
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        wb.group.add(m);
        return m;
      };

      // Helper: emit a structural floor/roof slab with an exact clean rectangular stairwell cutout (zero overlap!)
      const emitCutoutSlab = (x0, x1, z0, z1, y0, y1, cut, mat) => {
        if (!cut) {
          addSpanBox(x0, x1, y0, y1, z0, z1, mat, true);
          return;
        }
        addSpanBox(x0, x1, y0, y1, z0, cut.z0, mat, true);
        addSpanBox(x0, x1, y0, y1, cut.z1, z1, mat, true);
        addSpanBox(x0, cut.x0, y0, y1, cut.z0, cut.z1, mat, true);
        addSpanBox(cut.x1, x1, y0, y1, cut.z0, cut.z1, mat, true);
      };

      // Helper: clean architectural rooftop stairwell bulkhead canopy (frames roof stair exit with wide open headroom)
      const addRoofBulkhead = (x0, x1, z0, z1, roofY, accentMat, openEnd) => {
        const capH = 2.95;
        const postS = 0.34;
        // Flat overhead concrete canopy slab + crisp tower-color fascia trim
        addSpanBox(x0, x1, roofY + capH, roofY + capH + 0.32, z0, z1, matRoofDeck, true);
        addSpanBox(x0 - 0.06, x1 + 0.06, roofY + capH + 0.04, roofY + capH + 0.28, z0 - 0.06, z0 + 0.06, accentMat, false);
        addSpanBox(x0 - 0.06, x1 + 0.06, roofY + capH + 0.04, roofY + capH + 0.28, z1 - 0.06, z1 + 0.06, accentMat, false);
        // 4 slim dark structural steel corner posts (never block stair traffic!)
        for (const px of [x0 + postS * 0.5, x1 - postS * 0.5]) {
          for (const pz of [z0 + postS * 0.5, z1 - postS * 0.5]) {
            wb.addBox(px, roofY + capH * 0.5, pz, postS, capH, postS, matCraneSteel, true);
          }
        }
        // Corrugated steel wind-screen back panel opposite the open exit end
        if (openEnd === 'E') {
          addSpanBox(x0, x0 + 0.28, roofY, roofY + capH, z0 + 0.25, z1 - 0.25, matBulkheadSide, true);
        } else if (openEnd === 'W') {
          addSpanBox(x1 - 0.28, x1, roofY, roofY + capH, z0 + 0.25, z1 - 0.25, matBulkheadSide, true);
        } else if (openEnd === 'S') {
          addSpanBox(x0 + 0.25, x1 - 0.25, roofY, roofY + capH, z0, z0 + 0.28, matBulkheadSide, true);
        } else if (openEnd === 'N') {
          addSpanBox(x0 + 0.25, x1 - 0.25, roofY, roofY + capH, z1 - 0.28, z1, matBulkheadSide, true);
        }
      };

      // Deep downtown canyon mist floor + layered glass-and-concrete metropolitan skyline far outside playable abyss
      wb.addBox(0, -76, 0, 1050, 2, 1050, matMistDeck, false);
      const distantTowers = [
        [-115, -72, 26, 108, 28, 0], [-122, 4, 30, 128, 36, 1], [-110, 74, 28, 102, 26, 2],
        [115, -74, 28, 118, 28, 1],  [122, 6, 30, 132, 34, 0],  [112, 76, 26, 104, 28, 2],
        [-52, -104, 34, 114, 24, 2], [8, -110, 38, 136, 28, 0], [62, -102, 30, 106, 24, 1],
        [-54, 104, 32, 106, 26, 1],  [6, 112, 36, 124, 26, 2],  [60, 104, 32, 110, 26, 0],
        [-168, -36, 34, 142, 34, 1], [-162, 48, 30, 118, 32, 0],
        [168, -42, 36, 148, 32, 0],  [164, 46, 32, 122, 34, 1],
        [-94, -142, 38, 134, 30, 0], [92, -146, 34, 140, 32, 2],
        [-88, 146, 36, 128, 30, 1],  [96, 142, 34, 136, 30, 0]
      ];
      const skyMats = [matSkyGlassA, matSkyGlassB, matSkyConc];
      for (const [bx, bz, bw, bh, bd, mIdx] of distantTowers) {
        const topY = bh - 74;
        wb.addBox(bx, bh * 0.5 - 74, bz, bw, bh, bd, skyMats[mIdx % skyMats.length], false);
        // Mechanical rooftop penthouse crown on taller skyline towers
        if (bh >= 114) {
          wb.addBox(bx, topY + 3.2, bz, bw * 0.58, 6.4, bd * 0.58, matSkyConc, false);
          if (bh >= 130) {
            wb.addBox(bx, topY + 10.4, bz, 0.7, 8.0, 0.7, matCraneSteel, false);
            wb.addBox(bx, topY + 14.8, bz, 1.1, 1.1, 1.1, matBeaconRed, false);
          }
        }
      }

      // -----------------------------------------------------------------------
      // HELPER: MULTI-STORY SKYSCRAPER TOWER (Glass Curtain-Wall Shaft + 2 Windowed Floors + Open Roof)
      // -----------------------------------------------------------------------
      const buildSkyscraperTower = (cfg) => {
        const {
          cx, cz, w, d, f1Y, accentMat,
          wallMat = matWallCool, floorMat = matFloorOffice,
          f1Doors = [], f1Windows = [], f2Doors = [], f2Windows = [],
          f2Cutout = null, roofCutout = null,
          parapetGaps = {},
          interiorCoverF1 = [], interiorCoverF2 = [], roofCover = []
        } = cfg;
        const x0 = cx - w * 0.5;
        const x1 = cx + w * 0.5;
        const z0 = cz - d * 0.5;
        const z1 = cz + d * 0.5;
        const floorH = 5.0;
        const slabH = 0.60;
        const wallH = floorH - slabH; // 4.40m clear interior ceiling height
        const f2Y = f1Y + floorH;
        const roofY = f1Y + floorH * 2;

        // 1. Floor 1 foundation slab + upper grappleable curtain-wall glass shaft (down to y=-20m) + deep visual shaft (-74m)
        addSpanBox(x0, x1, f1Y - 1.0, f1Y, z0, z1, floorMat, true);
        addSpanBox(x0 + 0.35, x1 - 0.35, -20.0, f1Y - 1.04, z0 + 0.35, z1 - 0.35, matShaftGlass, true);
        addSpanBox(x0 + 0.55, x1 - 0.55, -74.0, -20.05, z0 + 0.55, z1 - 0.55, matShaftGlass, false);

        // 2. Floor 1 enterable windowed office interior (walls strictly below Floor 2 slab: zero Z-fighting!)
        wb.addBuilding(cx, f1Y, cz, w, wallH, d, {
          wallMat, floorMat, roofMat: floorMat, trimMat: matWindowSill,
          wallThick: 0.70, floor: false, roof: false, parapetH: 0, ceilingLight: false,
          doors: f1Doors, windows: f1Windows
        });

        // 3. Floor 2 structural slab with clean stairwell cutout
        emitCutoutSlab(x0, x1, z0, z1, f1Y + wallH, f2Y, f2Cutout, floorMat);

        // 4. Floor 2 enterable windowed interior (wide swing-through windows!)
        wb.addBuilding(cx, f2Y, cz, w, wallH, d, {
          wallMat, floorMat, roofMat: matRoofDeck, trimMat: matWindowSill,
          wallThick: 0.70, floor: false, roof: false, parapetH: 0, ceilingLight: false,
          doors: f2Doors, windows: f2Windows
        });

        // 5. Open rooftop concrete deck slab with clean interior stairwell cutout
        emitCutoutSlab(x0, x1, z0, z1, f2Y + wallH, roofY, roofCutout, matRoofDeck);

        // 6. Distinct Corporate Exterior Tower Identity Fascia Bands at Floor 2 & Roof eaves
        for (const bandY of [f2Y - 0.30, roofY - 0.30]) {
          wb.addBox(cx, bandY, z0 - 0.10, w + 0.24, 0.44, 0.16, accentMat, false);
          wb.addBox(cx, bandY, z1 + 0.10, w + 0.24, 0.44, 0.16, accentMat, false);
          wb.addBox(x0 - 0.10, bandY, cz, 0.16, 0.44, d - 0.04, accentMat, false);
          wb.addBox(x1 + 0.10, bandY, cz, 0.16, 0.44, d - 0.04, accentMat, false);
        }

        // 7. Rooftop low parapet walls with precast coping caps & cyan-trimmed grapple launch lips
        const pH = 0.92;
        const pT = 0.46;
        const emitParapetEdge = (side, alongX, fixedCoord, s0, s1) => {
          const gap = parapetGaps[side];
          const segs = gap
            ? [[s0, gap[0]], [gap[1], s1]]
            : [[s0, s1]];
          for (const [a, b] of segs) {
            if (b - a < 0.4) continue;
            if (alongX) {
              addSpanBox(a, b, roofY, roofY + pH, fixedCoord - pT * 0.5, fixedCoord + pT * 0.5, accentMat, true);
              addSpanBox(a, b, roofY + pH, roofY + pH + 0.08, fixedCoord - pT * 0.56, fixedCoord + pT * 0.56, matParapetCap, false);
            } else {
              addSpanBox(fixedCoord - pT * 0.5, fixedCoord + pT * 0.5, roofY, roofY + pH, a, b, accentMat, true);
              addSpanBox(fixedCoord - pT * 0.56, fixedCoord + pT * 0.56, roofY + pH, roofY + pH + 0.08, a, b, matParapetCap, false);
            }
          }
          // Anodized cyan grapple launch curb marker inside open rooftop lip
          if (gap && gap[1] - gap[0] > 0.6) {
            if (alongX) addSpanBox(gap[0] + 0.08, gap[1] - 0.08, roofY, roofY + 0.16, fixedCoord - 0.24, fixedCoord + 0.24, matGrappleCyan, false);
            else addSpanBox(fixedCoord - 0.24, fixedCoord + 0.24, roofY, roofY + 0.16, gap[0] + 0.08, gap[1] - 0.08, matGrappleCyan, false);
          }
        };
        emitParapetEdge('N', true, z0 + pT * 0.5, x0, x1);
        emitParapetEdge('S', true, z1 - pT * 0.5, x0, x1);
        emitParapetEdge('W', false, x0 + pT * 0.5, z0 + pT + 0.02, z1 - pT - 0.02);
        emitParapetEdge('E', false, x1 - pT * 0.5, z0 + pT + 0.02, z1 - pT - 0.02);

        // 8. Dressed interior office/construction cover & rooftop galvanized HVAC chiller units (exact same colliders!)
        for (const [ox, oz, sx, sy, sz] of interiorCoverF1) {
          wb.addBox(cx + ox, f1Y + sy * 0.5, cz + oz, sx, sy, sz, matCover, true);
          wb.addBox(cx + ox, f1Y + sy + 0.035, cz + oz, sx + 0.08, 0.07, sz + 0.08, matCoverCap, false);
        }
        for (const [ox, oz, sx, sy, sz] of interiorCoverF2) {
          wb.addBox(cx + ox, f2Y + sy * 0.5, cz + oz, sx, sy, sz, matCover, true);
          wb.addBox(cx + ox, f2Y + sy + 0.035, cz + oz, sx + 0.08, 0.07, sz + 0.08, matCoverCap, false);
        }
        for (const [ox, oz, sx, sy, sz] of roofCover) {
          wb.addBox(cx + ox, roofY + sy * 0.5, cz + oz, sx, sy, sz, matHvacBody, true);
          wb.addBox(cx + ox, roofY + sy + 0.04, cz + oz, sx * 0.86, 0.08, sz * 0.86, matHvacGrille, false);
        }
      };

      // =======================================================================
      // 1. SIX STAGGERED SKYSCRAPER TOWERS (T1–T6) WITH CLEAN INTEGRATED STAIRWELLS
      // =======================================================================

      // T1: COBALT SPIRE (West Alpha Spawn · x∈[-59,-37], z∈[-16,+16] · F1:0m, F2:+5m, Roof:+10m)
      buildSkyscraperTower({
        cx: -48, cz: 0, w: 22, d: 32, f1Y: 0.0, accentMat: matCobalt, wallMat: matWallCool, floorMat: matFloorOffice,
        f1Doors: [
          { side: 'E', offset: 0, width: 6.2, height: 4.1 },
          { side: 'N', offset: 2, width: 5.0, height: 4.0 },
          { side: 'S', offset: 2, width: 5.0, height: 4.0 }
        ],
        f1Windows: [
          { side: 'E', offset: -10, width: 6.2, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 10, width: 6.2, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 0, width: 7.0, sillH: 1.45, headH: 3.85 }
        ],
        f2Doors: [],
        f2Windows: [
          { side: 'E', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: -10.5, width: 5.6, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 10.5, width: 5.6, sillH: 0.72, headH: 4.15 },
          { side: 'N', offset: 1.5, width: 7.6, sillH: 0.72, headH: 4.15 },
          { side: 'S', offset: 1.5, width: 7.6, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 0, width: 7.0, sillH: 1.35, headH: 3.85 }
        ],
        f2Cutout: { x0: -58.2, x1: -53.2, z0: -13.2, z1: -1.4 },
        roofCutout: { x0: -58.2, x1: -53.2, z0: 1.4, z1: 13.2 },
        parapetGaps: { E: [-6.5, 6.5], N: [-51.5, -42.5], S: [-51.5, -42.5] },
        interiorCoverF1: [[2.5, 0, 1.8, 1.26, 5.4], [1.5, -8.5, 4.2, 1.26, 1.6], [1.5, 8.5, 4.2, 1.26, 1.6]],
        interiorCoverF2: [[3.2, -6.0, 2.0, 1.26, 4.6], [3.2, 6.0, 2.0, 1.26, 4.6]],
        roofCover: [[4.0, -9.5, 4.4, 1.35, 2.4], [4.0, 9.5, 4.4, 1.35, 2.4], [-2.5, 0, 2.4, 1.45, 4.8]]
      });
      // T1 clean wide architectural stairs (no clunky dark rail sticks — sleek low hatch curbs + rooftop bulkhead!)
      wb.addStaircase(-55.7, 0.0, -1.8, -55.7, 5.0, -12.6, 4.0, matStair, { rails: false });
      wb.addStaircase(-55.7, 5.0, 1.8, -55.7, 10.0, 12.6, 4.0, matStair, { rails: false });
      addSpanBox(-53.22, -52.94, 5.0, 5.88, -13.2, -1.4, matStairCurb, true);
      addSpanBox(-53.22, -52.94, 10.0, 10.88, 1.4, 13.2, matStairCurb, true);
      addSpanBox(-58.2, -52.94, 10.0, 10.88, 1.2, 1.48, matStairCurb, true);
      addRoofBulkhead(-58.4, -52.9, 1.2, 9.4, 10.0, matCobalt, 'S');
      art.addSignBoard(wb, -53.2, 14.24, 5.3, 6.2, 1.6, Math.PI * 0.5, '#1b477a', '#f2f7fc', 'ALPHA SPIRE', 'SECTOR 01');

      // T2: CRIMSON BLOCK (East Bravo Spawn · x∈[+37,+59], z∈[-16,+16] · F1:0m, F2:+5m, Roof:+10m)
      buildSkyscraperTower({
        cx: 48, cz: 0, w: 22, d: 32, f1Y: 0.0, accentMat: matCrimson, wallMat: matWallWarm, floorMat: matFloorWarm,
        f1Doors: [
          { side: 'W', offset: 0, width: 6.2, height: 4.1 },
          { side: 'N', offset: -2, width: 5.0, height: 4.0 },
          { side: 'S', offset: -2, width: 5.0, height: 4.0 }
        ],
        f1Windows: [
          { side: 'W', offset: -10, width: 6.2, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 10, width: 6.2, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 0, width: 7.0, sillH: 1.45, headH: 3.85 }
        ],
        f2Doors: [],
        f2Windows: [
          { side: 'W', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: -10.5, width: 5.6, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 10.5, width: 5.6, sillH: 0.72, headH: 4.15 },
          { side: 'N', offset: -1.5, width: 7.6, sillH: 0.72, headH: 4.15 },
          { side: 'S', offset: -1.5, width: 7.6, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 0, width: 7.0, sillH: 1.35, headH: 3.85 }
        ],
        f2Cutout: { x0: 53.2, x1: 58.2, z0: -13.2, z1: -1.4 },
        roofCutout: { x0: 53.2, x1: 58.2, z0: 1.4, z1: 13.2 },
        parapetGaps: { W: [-6.5, 6.5], N: [42.5, 51.5], S: [42.5, 51.5] },
        interiorCoverF1: [[-2.5, 0, 1.8, 1.26, 5.4], [-1.5, -8.5, 4.2, 1.26, 1.6], [-1.5, 8.5, 4.2, 1.26, 1.6]],
        interiorCoverF2: [[-3.2, -6.0, 2.0, 1.26, 4.6], [-3.2, 6.0, 2.0, 1.26, 4.6]],
        roofCover: [[-4.0, -9.5, 4.4, 1.35, 2.4], [-4.0, 9.5, 4.4, 1.35, 2.4], [2.5, 0, 2.4, 1.45, 4.8]]
      });
      wb.addStaircase(55.7, 0.0, -1.8, 55.7, 5.0, -12.6, 4.0, matStair, { rails: false });
      wb.addStaircase(55.7, 5.0, 1.8, 55.7, 10.0, 12.6, 4.0, matStair, { rails: false });
      addSpanBox(52.94, 53.22, 5.0, 5.88, -13.2, -1.4, matStairCurb, true);
      addSpanBox(52.94, 53.22, 10.0, 10.88, 1.4, 13.2, matStairCurb, true);
      addSpanBox(52.94, 58.2, 10.0, 10.88, 1.2, 1.48, matStairCurb, true);
      addRoofBulkhead(52.9, 58.4, 1.2, 9.4, 10.0, matCrimson, 'S');
      art.addSignBoard(wb, 53.2, 14.24, 5.3, 6.2, 1.6, -Math.PI * 0.5, '#8c2b22', '#fcf3f0', 'BRAVO BLOCK', 'SECTOR 02');

      // Helper: clean integrated parallel switchback stairwell tucked inside the back bay of T3–T6 (ZERO exterior fire-escapes!)
      // Flight 1 (F1->F2) climbs from innerX to outerX; Flight 2 (F2->Roof) switches back from outerX to innerX along outer wall.
      const addFlankIntegratedStairs = (cfg) => {
        const { innerX, outerX, f1Z, f2Z, f1Y, accentMat, northSide } = cfg;
        const f2Y = f1Y + 5.0;
        const roofY = f1Y + 10.0;
        const minX = Math.min(innerX, outerX);
        const maxX = Math.max(innerX, outerX);
        // Clean stepped flights with zero floating rail sticks
        wb.addStaircase(innerX, f1Y, f1Z, outerX, f2Y, f1Z, 3.4, matStair, { rails: false });
        wb.addStaircase(outerX, f2Y, f2Z, innerX, roofY, f2Z, 3.4, matStair, { rails: false });
        // Low architectural hatch curb along open interior edge of F2 cutout
        const f2CurbZ = northSide ? f1Z + 2.0 : f1Z - 2.0;
        addSpanBox(minX - 0.2, maxX + 0.2, f2Y, f2Y + 0.88, f2CurbZ - 0.14, f2CurbZ + 0.14, matStairCurb, true);
        // Low architectural hatch curb guarding open interior & turn sides of Roof cutout (exit end stays 100% open!)
        const roofCurbZ = northSide ? f2Z + 2.0 : f2Z - 2.0;
        addSpanBox(minX - 0.2, maxX + 0.2, roofY, roofY + 0.88, roofCurbZ - 0.14, roofCurbZ + 0.14, matStairCurb, true);
        const turnCurbX = outerX < innerX ? minX - 0.22 : maxX + 0.22;
        const rz0 = Math.min(f2Z - 1.9, f2Z + 1.9);
        const rz1 = Math.max(f2Z - 1.9, f2Z + 1.9);
        addSpanBox(turnCurbX - 0.14, turnCurbX + 0.14, roofY, roofY + 0.88, rz0, rz1, matStairCurb, true);
        // Clean rooftop stairwell bulkhead canopy over the deeper 65% of the roof stair hatch
        const hoodX0 = outerX < innerX ? minX - 0.35 : maxX - 6.8;
        const hoodX1 = outerX < innerX ? minX + 6.8 : maxX + 0.35;
        addRoofBulkhead(hoodX0, hoodX1, rz0 - 0.12, rz1 + 0.12, roofY, accentMat, outerX < innerX ? 'E' : 'W');
      };

      // T3: AMBER LOFT (NW High Flank · x∈[-26,-8], z∈[-42,-20] · F1:+2m, F2:+7m, Roof:+12m)
      buildSkyscraperTower({
        cx: -17, cz: -31, w: 18, d: 22, f1Y: 2.0, accentMat: matAmber, wallMat: matWallWarm, floorMat: matFloorWarm,
        f1Doors: [{ side: 'S', offset: -6.2, width: 3.6, height: 3.9 }],
        f1Windows: [
          { side: 'S', offset: 2.2, width: 7.4, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 3.0, width: 7.2, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 3.0, width: 7.2, sillH: 0.72, headH: 4.15 }
        ],
        f2Doors: [
          { side: 'E', offset: 2.0, width: 4.8, height: 4.0 } // North Upper Skybridge to T4 at z=-29
        ],
        f2Windows: [
          { side: 'S', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 3.0, width: 8.0, sillH: 0.72, headH: 4.15 }
        ],
        f2Cutout: { x0: -22.2, x1: -11.4, z0: -37.2, z1: -33.4 },
        roofCutout: { x0: -22.2, x1: -11.4, z0: -41.2, z1: -37.4 },
        parapetGaps: { S: [-21.0, -13.0], E: [-33.0, -25.0], W: [-33.0, -25.0] },
        interiorCoverF1: [[0, 3.5, 4.4, 1.26, 1.6]],
        interiorCoverF2: [[0, 3.5, 4.4, 1.26, 1.6]],
        roofCover: [[-4.2, 4.5, 3.4, 1.32, 2.2], [3.8, 0.5, 2.4, 1.32, 3.4]]
      });
      addFlankIntegratedStairs({ innerX: -11.8, outerX: -21.8, f1Z: -35.3, f2Z: -39.3, f1Y: 2.0, accentMat: matAmber, northSide: true });

      // T4: JADE TERRACE (NE Mid-High Flank · x∈[+8,+26], z∈[-42,-20] · F1:+1m, F2:+6m, Roof:+11m)
      buildSkyscraperTower({
        cx: 17, cz: -31, w: 18, d: 22, f1Y: 1.0, accentMat: matJade, wallMat: matWallCool, floorMat: matFloorOffice,
        f1Doors: [{ side: 'S', offset: 6.2, width: 3.6, height: 3.9 }],
        f1Windows: [
          { side: 'S', offset: -2.2, width: 7.4, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: 3.0, width: 7.2, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 3.0, width: 7.2, sillH: 0.72, headH: 4.15 }
        ],
        f2Doors: [
          { side: 'W', offset: 2.0, width: 4.8, height: 4.0 } // North Upper Skybridge from T3 at z=-29
        ],
        f2Windows: [
          { side: 'S', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: 3.0, width: 8.0, sillH: 0.72, headH: 4.15 }
        ],
        f2Cutout: { x0: 11.4, x1: 22.2, z0: -37.2, z1: -33.4 },
        roofCutout: { x0: 11.4, x1: 22.2, z0: -41.2, z1: -37.4 },
        parapetGaps: { S: [13.0, 21.0], W: [-33.0, -25.0], E: [-33.0, -25.0] },
        interiorCoverF1: [[0, 3.5, 4.4, 1.26, 1.6]],
        interiorCoverF2: [[0, 3.5, 4.4, 1.26, 1.6]],
        roofCover: [[4.2, 4.5, 3.4, 1.32, 2.2], [-3.8, 0.5, 2.4, 1.32, 3.4]]
      });
      addFlankIntegratedStairs({ innerX: 11.8, outerX: 21.8, f1Z: -35.3, f2Z: -39.3, f1Y: 1.0, accentMat: matJade, northSide: true });

      // T5: OCHRE WORKS (SW Low-Mid Flank · x∈[-26,-8], z∈[+20,+42] · F1:-1m, F2:+4m, Roof:+9m)
      buildSkyscraperTower({
        cx: -17, cz: 31, w: 18, d: 22, f1Y: -1.0, accentMat: matOchre, wallMat: matWallInd, floorMat: matFloorWarm,
        f1Doors: [{ side: 'N', offset: -6.2, width: 3.6, height: 3.9 }],
        f1Windows: [
          { side: 'N', offset: 2.2, width: 7.4, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: -3.0, width: 7.2, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: -3.0, width: 7.2, sillH: 0.72, headH: 4.15 }
        ],
        f2Doors: [
          { side: 'E', offset: -2.0, width: 4.8, height: 4.0 } // South Upper Skybridge to T6 at z=+29
        ],
        f2Windows: [
          { side: 'N', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: -3.0, width: 8.0, sillH: 0.72, headH: 4.15 }
        ],
        f2Cutout: { x0: -22.2, x1: -11.4, z0: 33.4, z1: 37.2 },
        roofCutout: { x0: -22.2, x1: -11.4, z0: 37.4, z1: 41.2 },
        parapetGaps: { N: [-21.0, -13.0], E: [25.0, 33.0], W: [25.0, 33.0] },
        interiorCoverF1: [[0, -3.5, 4.4, 1.26, 1.6]],
        interiorCoverF2: [[0, -3.5, 4.4, 1.26, 1.6]],
        roofCover: [[-4.2, -4.5, 3.4, 1.32, 2.2], [3.8, -0.5, 2.4, 1.32, 3.4]]
      });
      addFlankIntegratedStairs({ innerX: -11.8, outerX: -21.8, f1Z: 35.3, f2Z: 39.3, f1Y: -1.0, accentMat: matOchre, northSide: false });

      // T6: VIOLET RELAY (SE Mid Flank · x∈[+8,+26], z∈[+20,+42] · F1:0m, F2:+5m, Roof:+10m)
      buildSkyscraperTower({
        cx: 17, cz: 31, w: 18, d: 22, f1Y: 0.0, accentMat: matViolet, wallMat: matWallCool, floorMat: matFloorOffice,
        f1Doors: [{ side: 'N', offset: 6.2, width: 3.6, height: 3.9 }],
        f1Windows: [
          { side: 'N', offset: -2.2, width: 7.4, sillH: 0.72, headH: 4.15 },
          { side: 'W', offset: -3.0, width: 7.2, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: -3.0, width: 7.2, sillH: 0.72, headH: 4.15 }
        ],
        f2Doors: [
          { side: 'W', offset: -2.0, width: 4.8, height: 4.0 } // South Upper Skybridge from T5 at z=+29
        ],
        f2Windows: [
          { side: 'N', offset: 0, width: 9.0, sillH: 0.72, headH: 4.15 },
          { side: 'E', offset: -3.0, width: 8.0, sillH: 0.72, headH: 4.15 }
        ],
        f2Cutout: { x0: 11.4, x1: 22.2, z0: 33.4, z1: 37.2 },
        roofCutout: { x0: 11.4, x1: 22.2, z0: 37.4, z1: 41.2 },
        parapetGaps: { N: [13.0, 21.0], W: [25.0, 33.0], E: [25.0, 33.0] },
        interiorCoverF1: [[0, -3.5, 4.4, 1.26, 1.6]],
        interiorCoverF2: [[0, -3.5, 4.4, 1.26, 1.6]],
        roofCover: [[4.2, -4.5, 3.4, 1.32, 2.2], [-3.8, -0.5, 2.4, 1.32, 3.4]]
      });
      addFlankIntegratedStairs({ innerX: 11.8, outerX: 21.8, f1Z: 35.3, f2Z: 39.3, f1Y: 0.0, accentMat: matViolet, northSide: false });

      // =======================================================================
      // 2. CENTRAL SUSPENDED HELIPAD & LEAN STEEL-GRATE SKYBRIDGES
      // =======================================================================
      // Central suspended Helipad platform (14m x 14m at y=0m) + steel truss underside skirt
      addSpanBox(-7.0, 7.0, -0.85, 0.0, -7.0, 7.0, matHeliPad, true);
      addSpanBox(-6.6, 6.6, -1.25, -0.86, -6.6, 6.6, matCraneSteel, false);
      // Clean non-overlapping painted yellow H + perimeter landing zone frame (raised +0.03m, zero Z-fighting)
      wb.addBox(-2.8, 0.03, 0, 1.1, 0.05, 6.4, matHeliPaint, false);
      wb.addBox(2.8, 0.03, 0, 1.1, 0.05, 6.4, matHeliPaint, false);
      wb.addBox(0, 0.03, 0, 4.46, 0.05, 1.1, matHeliPaint, false);
      wb.addBox(0, 0.03, -6.35, 12.6, 0.04, 0.34, matHeliPaint, false);
      wb.addBox(0, 0.03,  6.35, 12.6, 0.04, 0.34, matHeliPaint, false);
      wb.addBox(-6.35, 0.03, 0, 0.34, 0.04, 11.9, matHeliPaint, false);
      wb.addBox( 6.35, 0.03, 0, 0.34, 0.04, 11.9, matHeliPaint, false);
      // Corner tactical cover blocks + amber aviation deck perimeter marker lamps
      for (const [hx, hz] of [[-5.0, -5.0], [5.0, -5.0], [-5.0, 5.0], [5.0, 5.0]]) {
        wb.addBox(hx, 0.64, hz, 2.6, 1.28, 1.4, matCover, true);
        wb.addBox(hx, 1.315, hz, 2.68, 0.07, 1.48, matCoverCap, false);
      }
      for (const [lx, lz] of [[-6.55, -6.55], [6.55, -6.55], [-6.55, 6.55], [6.55, 6.55]]) {
        wb.addBox(lx, 0.14, lz, 0.38, 0.24, 0.38, matHeliLamp, false);
      }

      // West & East Mid Skybridges (T1 <-> Helipad <-> T2 at y=0.0m, width 5.6m) + structural steel side girders
      addSpanBox(-37.0, -7.0, -0.65, 0.0, -2.8, 2.8, matSkybridge, true);
      addSpanBox(7.0, 37.0, -0.65, 0.0, -2.8, 2.8, matSkybridge, true);
      for (const [x0, x1] of [[-37.0, -7.0], [7.0, 37.0]]) {
        addSpanBox(x0, x1, -0.78, -0.04, -3.02, -2.82, matCraneSteel, false);
        addSpanBox(x0, x1, -0.78, -0.04,  2.82,  3.02, matCraneSteel, false);
      }
      // Mid skybridge intermittent corrugated steel cover ribs with top coping rail
      for (const bx of [-26, -16, 16, 26]) {
        wb.addBox(bx, 0.62, -2.55, 4.4, 1.24, 0.36, matHvacBody, true);
        wb.addBox(bx, 1.275, -2.55, 4.48, 0.07, 0.44, matCoverCap, false);
        wb.addBox(bx, 0.62, 2.55, 4.4, 1.24, 0.36, matHvacBody, true);
        wb.addBox(bx, 1.275, 2.55, 4.48, 0.07, 0.44, matCoverCap, false);
      }

      // North & South Lean Upper Flank Skybridges (T3 F2:+7m <-> T4 F2:+6m and T5 F2:+4m <-> T6 F2:+5m)
      wb.addRamp([-8.0, 7.0, -29.0], [8.0, 6.0, -29.0], 4.2, matSkybridge, 0.45);
      wb.addRamp([-8.0, 4.0, 29.0], [8.0, 5.0, 29.0], 4.2, matSkybridge, 0.45);
      // Center waist cover blocks on upper flank bridges
      wb.addBox(0, 7.12, -27.2, 3.6, 1.22, 0.42, matHvacBody, true);
      wb.addBox(0, 7.765, -27.2, 3.68, 0.07, 0.48, matCoverCap, false);
      wb.addBox(0, 5.12, 27.2, 3.6, 1.22, 0.42, matHvacBody, true);
      wb.addBox(0, 5.765, 27.2, 3.68, 0.07, 0.48, matCoverCap, false);

      // =======================================================================
      // 3. COHESIVE CONSTRUCTION TOWER CRANE & GROUNDED ROOFTOP GRAPPLE GANTRIES
      //    (Zero detached floating bars — every member is structurally anchored!)
      // =======================================================================
      const craneX = -11.0;
      const craneZ = -11.0;
      const craneYaw = -0.58; // Local +X (Main Jib) points SE across central Helipad toward T2/T6
      const cUx = Math.cos(craneYaw);
      const cUz = -Math.sin(craneYaw);
      const cSx = Math.sin(craneYaw);
      const cSz = Math.cos(craneYaw);
      const cranePt = (along, y, side = 0) => [
        craneX + along * cUx + side * cSx,
        y,
        craneZ + along * cUz + side * cSz
      ];
      const addCraneRotBox = (along, y, side, lenAlong, h, thickSide, mat, collide = true) => {
        const p = cranePt(along, y, side);
        return wb.addRotBox(p[0], p[1], p[2], lenAlong, h, thickSide, craneYaw, mat, collide);
      };

      // 3A. Grounded Concrete Pier & Pedestal Base seated cleanly on the NW Catch Deck (-11, -5.5, -11)
      addSpanBox(craneX - 1.9, craneX + 1.9, -24.0, -5.55, craneZ - 1.9, craneZ + 1.9, matCover, false);
      addSpanBox(craneX - 2.1, craneX + 2.1, -5.5, -3.7, craneZ - 2.1, craneZ + 2.1, matCover, true);
      addSpanBox(craneX - 2.16, craneX + 2.16, -3.7, -3.52, craneZ - 2.16, craneZ + 2.16, matHazardTrim, false);

      // 3B. Open 4-Corner Yellow Steel Lattice Mast (y = -3.7m .. +21.5m) with Horizontal Collars & Diagonal X-Bracing
      const mastHalf = 1.15;
      for (const mx of [-mastHalf, mastHalf]) {
        for (const mz of [-mastHalf, mastHalf]) {
          wb.addBox(craneX + mx, 8.9, craneZ + mz, 0.34, 25.2, 0.34, matCraneYel, true);
        }
      }
      const mastBays = [-3.4, 0.2, 3.8, 7.4, 11.0, 14.6, 18.2, 21.4];
      for (let i = 0; i < mastBays.length; i++) {
        const by = mastBays[i];
        wb.addBox(craneX, by, craneZ - mastHalf, mastHalf * 2 + 0.12, 0.28, 0.26, matCraneYel, true);
        wb.addBox(craneX, by, craneZ + mastHalf, mastHalf * 2 + 0.12, 0.28, 0.26, matCraneYel, true);
        wb.addBox(craneX - mastHalf, by, craneZ, 0.26, 0.28, mastHalf * 2 + 0.12, matCraneYel, true);
        wb.addBox(craneX + mastHalf, by, craneZ, 0.26, 0.28, mastHalf * 2 + 0.12, matCraneYel, true);
        if (i < mastBays.length - 1) {
          const ny = mastBays[i + 1];
          const flip = i % 2 === 0;
          const a1 = flip ? -mastHalf : mastHalf;
          const a2 = -a1;
          addStrut([craneX + a1, by, craneZ - mastHalf], [craneX + a2, ny, craneZ - mastHalf], 0.14, 0.14, matCraneYel);
          addStrut([craneX + a2, by, craneZ + mastHalf], [craneX + a1, ny, craneZ + mastHalf], 0.14, 0.14, matCraneYel);
          addStrut([craneX - mastHalf, by, craneZ + a1], [craneX - mastHalf, ny, craneZ + a2], 0.14, 0.14, matCraneYel);
          addStrut([craneX + mastHalf, by, craneZ + a2], [craneX + mastHalf, ny, craneZ + a1], 0.14, 0.14, matCraneYel);
        }
      }

      // 3C. Slewing Turntable, Offset Operator Cab & Triangular A-Frame Cathead Apex (all aligned along craneYaw!)
      addCraneRotBox(0, 21.8, 0, 3.2, 0.85, 3.2, matCraneSteel, true);
      // Side Operator Cab bolted cleanly to turntable right cheek facing SE
      addCraneRotBox(1.4, 22.9, 2.0, 2.6, 2.3, 1.75, matCraneYel, true);
      addCraneRotBox(2.55, 23.0, 2.0, 0.42, 1.55, 1.45, matCabGlass, false);
      addCraneRotBox(0.5, 22.0, 1.1, 1.4, 0.42, 0.9, matCraneSteel, false);
      // A-Frame Cathead Pyramid rising from slewing collar up to apex peak at y=+27.8m + red aviation beacon
      const apexPt = cranePt(0, 27.8, 0);
      addCraneRotBox(0, 27.8, 0, 0.9, 0.7, 0.9, matCraneSteel, true);
      addCraneRotBox(0, 28.42, 0, 0.42, 0.48, 0.42, matBeaconRed, false);
      for (const [ax, az] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) {
        addStrut(cranePt(ax, 22.2, az), apexPt, 0.24, 0.24, matCraneYel);
      }

      // 3D. Properly Attached Horizontal Main Jib (0..+48m) & Counter-Jib (-14.5..0m) + Concrete Counterweight
      // Main Jib triangular truss: twin lower chords + top central spine + periodic web crossbars
      addCraneRotBox(24.0, 22.15, -0.82, 48.0, 0.34, 0.32, matCraneYel, true);
      addCraneRotBox(24.0, 22.15,  0.82, 48.0, 0.34, 0.32, matCraneYel, true);
      addCraneRotBox(23.5, 23.85,  0.0,  47.0, 0.34, 0.36, matCraneYel, true);
      addCraneRotBox(24.0, 21.92,  0.0,  47.6, 0.16, 1.38, matGrappleCyan, false); // Underside grapple readability strip
      for (let along = 3.0; along <= 46.5; along += 4.5) {
        addCraneRotBox(along, 22.15, 0, 0.22, 0.24, 1.72, matCraneYel, false);
        addStrut(cranePt(along, 22.15, -0.82), cranePt(along, 23.85, 0), 0.14, 0.14, matCraneYel);
        addStrut(cranePt(along, 22.15,  0.82), cranePt(along, 23.85, 0), 0.14, 0.14, matCraneYel);
        if (along + 4.5 <= 47.0) {
          addStrut(cranePt(along, 22.15, -0.82), cranePt(along + 4.5, 23.85, 0), 0.12, 0.12, matCraneYel);
          addStrut(cranePt(along, 22.15,  0.82), cranePt(along + 4.5, 23.85, 0), 0.12, 0.12, matCraneYel);
        }
      }
      // Counter-Jib & Concrete Counterweight Blocks (-14.5m..0m)
      addCraneRotBox(-7.4, 22.15, -0.85, 14.8, 0.42, 0.34, matCraneYel, true);
      addCraneRotBox(-7.4, 22.15,  0.85, 14.8, 0.42, 0.34, matCraneYel, true);
      addCraneRotBox(-7.4, 22.05,  0.0,  14.4, 0.24, 1.55, matCraneSteel, true);
      addCraneRotBox(-12.2, 23.1,  0.0,   4.4, 2.25, 2.55, matCover, true);
      addCraneRotBox(-12.2, 24.3,  0.0,   4.5, 0.18, 2.62, matHazardTrim, false);

      // 3E. Angled Steel Suspension Tie-Rods (Pendants) connecting A-Frame Apex cleanly to Main Jib & Counter-Jib!
      addStrut(apexPt, cranePt(20.0, 23.85, 0), 0.15, 0.15, matCraneSteel);
      addStrut(apexPt, cranePt(43.0, 23.85, 0), 0.14, 0.14, matCraneSteel);
      addStrut(apexPt, cranePt(-13.6, 22.3, -0.85), 0.15, 0.15, matCraneSteel);
      addStrut(apexPt, cranePt(-13.6, 22.3,  0.85), 0.15, 0.15, matCraneSteel);

      // 3F. Overhead Trolley, Twin Vertical Hoist Cables & Suspended Walkable Steel I-Beam Cargo Deck over Helipad!
      const trolleyAlong = 18.0; // Hovering cleanly at x≈+4.1, z≈-1.1 right above central Helipad
      const loadY = 11.4;
      addCraneRotBox(trolleyAlong, 21.45, 0, 2.6, 0.72, 2.1, matCraneSteel, true);
      // Twin vertical hoist cables from trolley down to spreader bar
      addStrut(cranePt(trolleyAlong - 0.55, 21.1, 0), cranePt(trolleyAlong - 0.55, loadY + 2.4, 0), 0.10, 0.10, matCraneSteel);
      addStrut(cranePt(trolleyAlong + 0.55, 21.1, 0), cranePt(trolleyAlong + 0.55, loadY + 2.4, 0), 0.10, 0.10, matCraneSteel);
      // Spreader bar + 4 diagonal rigging slings down to suspended construction cargo platform
      addCraneRotBox(trolleyAlong, loadY + 2.4, 0, 3.6, 0.34, 0.42, matCraneYel, true);
      for (const [slA, slS] of [[-4.2, -1.2], [-4.2, 1.2], [4.2, -1.2], [4.2, 1.2]]) {
        addStrut(cranePt(trolleyAlong + (slA < 0 ? -1.5 : 1.5), loadY + 2.3, 0), cranePt(trolleyAlong + slA, loadY + 0.35, slS), 0.09, 0.09, matCraneSteel);
      }
      // Walkable & grappleable suspended cargo deck (10m x 3.2m at y=+11.4m) with strapped timber cargo bundle
      addCraneRotBox(trolleyAlong, loadY, 0, 10.0, 0.68, 3.2, matSkybridge, true);
      addCraneRotBox(trolleyAlong, loadY + 0.38, -1.52, 10.1, 0.16, 0.18, matGrappleCyan, false);
      addCraneRotBox(trolleyAlong, loadY + 0.38,  1.52, 10.1, 0.16, 0.18, matGrappleCyan, false);
      addCraneRotBox(trolleyAlong, loadY + 0.56, -1.06, 7.6, 0.38, 0.62, matCrateTimber, false);

      // 3G. Grounded Rooftop Grapple Gantries & Cantilevered Davits (physically bolted to tower roofs — zero floating sticks!)
      // T1 East & T2 West Roof Cantilever Grapple Portals (bolted cleanly onto parapet piers, projecting 3.4m over mid chasms)
      for (const sideSign of [-1, 1]) {
        const edgeX = sideSign * 37.3;
        const projX = sideSign * 33.9;
        const roofY = 10.0;
        const beamY = roofY + 4.8;
        // Twin steel vertical piers anchored into roof deck
        wb.addBox(edgeX, roofY + 2.4, -7.2, 0.48, 4.8, 0.48, matCraneSteel, true);
        wb.addBox(edgeX, roofY + 2.4,  7.2, 0.48, 4.8, 0.48, matCraneSteel, true);
        // Horizontal cantilever arms + diagonal knee-braces projecting cleanly out over chasm
        addSpanBox(Math.min(edgeX, projX), Math.max(edgeX, projX), beamY - 0.24, beamY + 0.24, -7.42, -6.98, matCraneSteel, true);
        addSpanBox(Math.min(edgeX, projX), Math.max(edgeX, projX), beamY - 0.24, beamY + 0.24,  6.98,  7.42, matCraneSteel, true);
        addStrut([edgeX, roofY + 2.4, -7.2], [projX, beamY - 0.15, -7.2], 0.20, 0.20, matCraneSteel);
        addStrut([edgeX, roofY + 2.4,  7.2], [projX, beamY - 0.15,  7.2], 0.20, 0.20, matCraneSteel);
        // High-visibility cyan overhead grapple crossbar spanning z∈[-7.6, +7.6]
        wb.addBox(projX, beamY, 0, 0.62, 0.62, 15.2, matGrappleCyan, true);
      }

      // North (T3<->T4) & South (T5<->T6) Grounded Overhead Skybridge Steel Truss Spans (bolted onto both tower roofs!)
      const addAnchoredRoofSpan = (zPos, leftRoofY, rightRoofY, spanY) => {
        // Vertical end-piers anchored squarely on both opposing tower roof edges (x = ±8.3)
        addSpanBox(-8.6, -8.1, leftRoofY, spanY + 0.3, zPos - 0.3, zPos + 0.3, matCraneSteel, true);
        addSpanBox(8.1, 8.6, rightRoofY, spanY + 0.3, zPos - 0.3, zPos + 0.3, matCraneSteel, true);
        // Diagonal knee-braces tying beam into both tower roofs
        addStrut([-8.35, leftRoofY + 1.2, zPos], [-4.8, spanY - 0.1, zPos], 0.22, 0.22, matCraneSteel);
        addStrut([ 8.35, rightRoofY + 1.2, zPos], [ 4.8, spanY - 0.1, zPos], 0.22, 0.22, matCraneSteel);
        // Main overhead steel + cyan grapple beam spanning T3<->T4 or T5<->T6
        addSpanBox(-8.6, 8.6, spanY - 0.28, spanY + 0.32, zPos - 0.36, zPos + 0.36, matGrappleCyan, true);
        addSpanBox(-8.6, 8.6, spanY + 0.32, spanY + 0.56, zPos - 0.40, zPos + 0.40, matCraneYel, false);
      };
      addAnchoredRoofSpan(-29.0, 12.0, 11.0, 15.0);
      addAnchoredRoofSpan( 29.0,  9.0, 10.0, 13.0);

      // 4 Grounded Flank-Corner Cantilevered Grapple Davits (bolted onto inner diagonal corners of T3–T6 toward T1/T2!)
      for (const [bx, bz, roofY, dx, dz] of [
        [-25.4, -20.6, 12.0, -5.0,  2.8], // T3 SW corner leaning toward T1
        [ 25.4, -20.6, 11.0,  5.0,  2.8], // T4 SE corner leaning toward T2
        [-25.4,  20.6,  9.0, -5.0, -2.8], // T5 NW corner leaning toward T1
        [ 25.4,  20.6, 10.0,  5.0, -2.8]  // T6 NE corner leaning toward T2
      ]) {
        const topY = roofY + 4.2;
        const tipX = bx + dx;
        const tipZ = bz + dz;
        const yaw = Math.atan2(-(tipZ - bz), tipX - bx);
        const len = Math.hypot(dx, dz);
        // Grounded vertical mast bolted to roof corner
        wb.addBox(bx, roofY + 2.2, bz, 0.46, 4.4, 0.46, matCraneSteel, true);
        // Angled structural knee brace
        addStrut([bx, roofY + 1.4, bz], [bx + dx * 0.72, topY - 0.15, bz + dz * 0.72], 0.20, 0.20, matCraneSteel);
        // Cantilevered cyan grapple boom arm projecting cleanly into the flank swing corridor
        wb.addRotBox((bx + tipX) * 0.5, topY, (bz + tipZ) * 0.5, len + 0.4, 0.54, 0.56, yaw, matGrappleCyan, true);
        wb.addRotBox(tipX, topY - 0.15, tipZ, 0.85, 0.85, 0.85, yaw, matCraneYel, true);
      }

      // =======================================================================
      // 4. EXTERIOR WALLRUN BILLBOARDS (Safety Orange Dev-Grid, collide:true)
      // =======================================================================
      // 4 Diagonal Flank Billboards connecting T1/T2 Floor 2 windows <-> T3/T4/T5/T6 Floor 2 windows
      const billboards = [
        { x: -35.5, y: 7.2, z: -24.0, len: 15.6, h: 5.2, yaw: 0.58 },  // NW: T1 <-> T3
        { x: 35.5,  y: 6.8, z: -24.0, len: 15.6, h: 5.2, yaw: -0.58 }, // NE: T2 <-> T4
        { x: -35.5, y: 6.0, z: 24.0,  len: 15.6, h: 5.2, yaw: -0.58 }, // SW: T1 <-> T5
        { x: 35.5,  y: 6.4, z: 24.0,  len: 15.6, h: 5.2, yaw: 0.58 },  // SE: T2 <-> T6
        // 2 Mid-Chasm Floating Wallrun Fins for cross-chasm momentum chains
        { x: 0.0,   y: 7.6, z: -16.8, len: 12.0, h: 4.6, yaw: 0.0 },
        { x: 0.0,   y: 6.6, z: 16.8,  len: 12.0, h: 4.6, yaw: 0.0 }
      ];
      for (const bb of billboards) {
        wb.addRotBox(bb.x, bb.y, bb.z, bb.len, bb.h, 0.72, bb.yaw, matWallrun, true);
        wb.addRotBox(bb.x, bb.y + bb.h * 0.5 + 0.14, bb.z, bb.len + 0.2, 0.24, 0.86, bb.yaw, matHazardTrim, false);
        wb.addRotBox(bb.x, bb.y - bb.h * 0.5 - 0.14, bb.z, bb.len + 0.2, 0.24, 0.86, bb.yaw, matCraneSteel, false);
      }

      // =======================================================================
      // 5. FORGIVING SUSPENDED LOWER CATCH DECKS & CATWALKS (y = -5.5m)
      //    Outer perimeter & deep diagonal pockets remain TRUE FATAL ABYSS (killY = -18m)
      // =======================================================================
      const catchY = -5.5;
      // Central Under-Chasm Catch Platform (28m x 28m directly beneath Helipad & inner chasm)
      addSpanBox(-14.0, 14.0, catchY - 0.65, catchY, -14.0, 14.0, matCatchDeck, true);
      // West & East Under-Bridge Maintenance Catwalks (catch falls off the mid skybridges)
      addSpanBox(-37.0, -14.0, catchY - 0.65, catchY, -5.5, 5.5, matCatchDeck, true);
      addSpanBox(14.0, 37.0, catchY - 0.65, catchY, -5.5, 5.5, matCatchDeck, true);
      // T1 & T2 catch-deck stair connector spurs
      addSpanBox(-37.0, -32.2, catchY - 0.65, catchY, -15.5, -5.5, matCatchDeck, true);
      addSpanBox(32.2, 37.0, catchY - 0.65, catchY, 5.5, 15.5, matCatchDeck, true);
      // North & South Inner-Flank Catch Catwalks beneath T3/T4 and T5/T6 inner window faces
      addSpanBox(-24.0, 24.0, catchY - 0.65, catchY, -20.2, -14.0, matCatchDeck, true);
      addSpanBox(-24.0, 24.0, catchY - 0.65, catchY, 14.0, 20.2, matCatchDeck, true);

      // Diagonal hazard-stripe edge curbs along primary catch deck ledges + corrugated supply crates below mid
      wb.addBox(0, catchY + 0.08, -20.0, 48.0, 0.16, 0.34, matHazardTrim, false);
      wb.addBox(0, catchY + 0.08, 20.0, 48.0, 0.16, 0.34, matHazardTrim, false);
      wb.addBox(-25.5, catchY + 0.08, -5.3, 22.8, 0.16, 0.34, matHazardTrim, false);
      wb.addBox(25.5, catchY + 0.08, 5.3, 22.8, 0.16, 0.34, matHazardTrim, false);
      for (const [cx, cz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
        wb.addBox(cx, catchY + 0.68, cz, 2.8, 1.36, 2.8, matCrateBlue, true);
        wb.addBox(cx, catchY + 1.395, cz, 2.88, 0.07, 2.88, matCoverCap, false);
      }

      // 6 Climbable Return Staircases from Lower Catch Decks (y = -5.5m) back up into Floor 1 of all 6 towers!
      // T1 Return Stair (West Spur -> West Skybridge / T1 F1 Entry)
      wb.addStaircase(-34.6, catchY, -14.2, -34.6, 0.0, -2.8, 3.4, matStair);
      // T2 Return Stair (East Spur -> East Skybridge / T2 F1 Entry)
      wb.addStaircase(34.6, catchY, 14.2, 34.6, 0.0, 2.8, 3.4, matStair);
      // T3 Return Stair (North Catch Catwalk -> T3 South-West F1 Door at y=+2.0m)
      addSpanBox(-25.6, -21.2, 1.45, 2.0, -20.0, -15.4, matSkybridge, true);
      wb.addStaircase(-11.2, catchY, -17.4, -21.4, 2.0, -17.4, 3.2, matStair);
      // T4 Return Stair (North Catch Catwalk -> T4 South-East F1 Door at y=+1.0m)
      addSpanBox(21.2, 25.6, 0.45, 1.0, -20.0, -15.4, matSkybridge, true);
      wb.addStaircase(11.2, catchY, -17.4, 21.4, 1.0, -17.4, 3.2, matStair);
      // T5 Return Stair (South Catch Catwalk -> T5 North-West F1 Door at y=-1.0m)
      addSpanBox(-25.6, -21.2, -1.55, -1.0, 15.4, 20.0, matSkybridge, true);
      wb.addStaircase(-12.2, catchY, 17.4, -21.4, -1.0, 17.4, 3.2, matStair);
      // T6 Return Stair (South Catch Catwalk -> T6 North-East F1 Door at y=0.0m)
      addSpanBox(21.2, 25.6, -0.55, 0.0, 15.4, 20.0, matSkybridge, true);
      wb.addStaircase(11.8, catchY, 17.4, 21.4, 0.0, 17.4, 3.2, matStair);
    }

    // Alpha Spawns (T1 Cobalt Spire F1 & F2 — all cleanly inside playable interior east of stairwell)
    const teamASpawns = [
      { x: -50, y: 0.2, z: 0, yaw: -Math.PI * 0.5 },   { x: -50, y: 0.2, z: -10, yaw: -Math.PI * 0.5 },
      { x: -50, y: 0.2, z: 10, yaw: -Math.PI * 0.5 },  { x: -43, y: 0.2, z: -6, yaw: -Math.PI * 0.5 },
      { x: -43, y: 0.2, z: 6, yaw: -Math.PI * 0.5 },   { x: -48, y: 0.2, z: -13, yaw: -Math.PI * 0.45 },
      { x: -48, y: 0.2, z: 13, yaw: -Math.PI * 0.55 }, { x: -48, y: 5.2, z: 0, yaw: -Math.PI * 0.5 },
      { x: -48, y: 5.2, z: -10, yaw: -Math.PI * 0.5 }, { x: -48, y: 5.2, z: 10, yaw: -Math.PI * 0.5 },
      { x: -43, y: 5.2, z: -4, yaw: -Math.PI * 0.5 },  { x: -43, y: 5.2, z: 4, yaw: -Math.PI * 0.5 }
    ];
    // Bravo Spawns (T2 Crimson Block F1 & F2 — 100m across from Alpha!)
    const teamBSpawns = [
      { x: 50, y: 0.2, z: 0, yaw: Math.PI * 0.5 },    { x: 50, y: 0.2, z: 10, yaw: Math.PI * 0.5 },
      { x: 50, y: 0.2, z: -10, yaw: Math.PI * 0.5 },  { x: 43, y: 0.2, z: 6, yaw: Math.PI * 0.5 },
      { x: 43, y: 0.2, z: -6, yaw: Math.PI * 0.5 },   { x: 48, y: 0.2, z: 13, yaw: Math.PI * 0.55 },
      { x: 48, y: 0.2, z: -13, yaw: Math.PI * 0.45 }, { x: 48, y: 5.2, z: 0, yaw: Math.PI * 0.5 },
      { x: 48, y: 5.2, z: 10, yaw: Math.PI * 0.5 },   { x: 48, y: 5.2, z: -10, yaw: Math.PI * 0.5 },
      { x: 43, y: 5.2, z: 4, yaw: Math.PI * 0.5 },    { x: 43, y: 5.2, z: -4, yaw: Math.PI * 0.5 }
    ];
    // FFA Spawns distributed cleanly across all 6 towers (F1, F2, Roofs) & Central Helipad
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -17, y: 2.2, z: -26, yaw: 0 },               // T3 Amber Loft F1
      { x: -17, y: 7.2, z: -26, yaw: -Math.PI * 0.25 }, // T3 Amber Loft F2
      { x: 17,  y: 1.2, z: -26, yaw: 0 },               // T4 Jade Terrace F1
      { x: 17,  y: 6.2, z: -26, yaw: Math.PI * 0.25 },  // T4 Jade Terrace F2
      { x: -17, y: -0.8, z: 26, yaw: Math.PI },         // T5 Ochre Works F1
      { x: -17, y: 4.2, z: 26, yaw: -Math.PI * 0.75 },  // T5 Ochre Works F2
      { x: 17,  y: 0.2, z: 26, yaw: Math.PI },          // T6 Violet Relay F1
      { x: 17,  y: 5.2, z: 26, yaw: Math.PI * 0.75 },   // T6 Violet Relay F2
      { x: 0,   y: 0.2, z: 0, yaw: 0 },                 // Central Helipad
      { x: -46, y: 10.2, z: 0, yaw: -Math.PI * 0.5 },   // T1 Roof
      { x: 46,  y: 10.2, z: 0, yaw: Math.PI * 0.5 }     // T2 Roof
    ];
    // Multi-tier connected Bot Navigation Graph across all 6 towers (F1, F2 & Roofs), skybridges, helipad & lower catch decks
    const botNodes = [
      // T1 & T2 Spawn Towers (F1, F2, Roof)
      { x: -46, y: 0.2, z: 0 },  { x: -46, y: 5.2, z: 0 },  { x: -46, y: 10.2, z: 0 },
      { x: 46,  y: 0.2, z: 0 },  { x: 46,  y: 5.2, z: 0 },  { x: 46,  y: 10.2, z: 0 },
      // Central Skybridges & Suspended Helipad
      { x: -24, y: 0.2, z: 0 },  { x: 0,   y: 0.2, z: 0 },  { x: 24,  y: 0.2, z: 0 },
      // North Flank Towers (T3 Amber Loft, T4 Jade Terrace: F1, F2, Roof) + North Upper Skybridge
      { x: -17, y: 2.2, z: -26 }, { x: -17, y: 7.2, z: -26 }, { x: -17, y: 12.2, z: -27 }, { x: 0, y: 6.7, z: -29 },
      { x: 17,  y: 1.2, z: -26 }, { x: 17,  y: 6.2, z: -26 }, { x: 17,  y: 11.2, z: -27 },
      // South Flank Towers (T5 Ochre Works, T6 Violet Relay: F1, F2, Roof) + South Upper Skybridge
      { x: -17, y: -0.8, z: 26 }, { x: -17, y: 4.2, z: 26 },  { x: -17, y: 9.2, z: 27 },   { x: 0, y: 4.7, z: 29 },
      { x: 17,  y: 0.2, z: 26 },  { x: 17,  y: 5.2, z: 26 },  { x: 17,  y: 10.2, z: 27 },
      // Forgiving Lower Catch Decks & Maintenance Catwalks (y = -5.5m)
      { x: -24, y: -5.3, z: 0 },  { x: 0,   y: -5.3, z: 0 },  { x: 24,  y: -5.3, z: 0 },
      { x: 0,   y: -5.3, z: -17 }, { x: 0,  y: -5.3, z: 17 }
    ];

    const radarZones = [
      { x: -48, z: 0,   w: 22, d: 32, color: 'rgba(47, 116, 192, 0.42)' }, // T1 Cobalt Spire
      { x: 48,  z: 0,   w: 22, d: 32, color: 'rgba(207, 74, 60, 0.42)' },  // T2 Crimson Block
      { x: -17, z: -31, w: 18, d: 22, color: 'rgba(217, 155, 38, 0.42)' }, // T3 Amber Loft
      { x: 17,  z: -31, w: 18, d: 22, color: 'rgba(40, 158, 130, 0.42)' }, // T4 Jade Terrace
      { x: -17, z: 31,  w: 18, d: 22, color: 'rgba(217, 110, 48, 0.42)' }, // T5 Ochre Works
      { x: 17,  z: 31,  w: 18, d: 22, color: 'rgba(125, 92, 198, 0.42)' }, // T6 Violet Relay
      { x: 0,   z: 0,   w: 14, d: 14, color: 'rgba(38, 212, 247, 0.36)' }  // Central Helipad
    ];

    return {
      id: 'arena_highrise', theme: 'highrise', isArena: true, course: null,
      bound: 74, killY: -18, voidHazard: true,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -68, maxX: 68, minZ: -50, maxZ: 50 },
      previewWaypoints: [[-56, 28, -40], [56, 26, -40], [56, 28, 42], [-56, 24, 42]]
    };
  }

  // =========================================================================
  // MAP 6: TERMINAL (arena_terminal) — 160m x 120m Quarantined Overgrown Airport (Night Rainstorm)
  //   - Classic L-shaped 4-tier Terminal (40%) wrapping 60% Outdoor Tarmac & Hangar
  //   - Tier -1 Underground Baggage Sorting Tunnel with Speed-Boost Conveyor Lanes
  //   - Tier 0 Baggage Claim (boost carousels), Security Checkpoint (X-ray belts) & Crash Atrium
  //   - Tier +1 Upper Mezzanine with wide open-frame glass windows + Open Shattered Jetway
  //   - Tier +2 Full Walkable Terminal Roof with HVAC cover, overgrown moss & 3 open drop skylights
  //   - Centerpiece Crashed Wide-Body Airliner slicing diagonally into the L-terminal glass
  //   - Playable Mid-Height ATC Tower & Open-Bay Tarmac Maintenance Hangar
  //   - Nighttime rainstorm, glowing neon airport signs, flickering lights & overgrown foliage
  //   - 100% authentic airport architecture (zero artificial grapple/wallrun markers)
  // =========================================================================
  function buildArenaTerminal(opts) {
    const wb = getBuilder(opts, 'terminal');
    const art = getArt();

    if (wb && art) {
      const T = typeof THREE !== 'undefined' ? THREE : null;

      // Moody moonlit nighttime rainstorm sky dome (high-readability night contrast!)
      art.addSkyDome(wb.group, {
        top: '#08101c', mid: '#142336', horizon: '#24384e', ground: '#111a24', sun: '#d4e8ff', night: true
      });

      // Bespoke post-apocalyptic rain-drenched airport PBR materials (zero devgrid, zero artificial markers!)
      const matTarmac = art.getMat('wettarmac', 0x374350, { roughness: 0.58, metalness: 0.08, tileSize: 6 });
      const matTermFloor = art.getMat('terrazzo_ruin', 0x76828c, { roughness: 0.62, metalness: 0.05, tileSize: 4 });
      const matTermWall = art.getMat('term_panel', 0x82909c, { accentHex: 0x3b6c7a, roughness: 0.72, metalness: 0.08, tileSize: 5 });
      const matMezz = art.getMat('terrazzo_ruin', 0x64727e, { roughness: 0.64, metalness: 0.06, tileSize: 4, seed: 2 });
      const matRoof = art.getMat('overgrown_roof', 0x414e5a, { roughness: 0.68, metalness: 0.06, tileSize: 6 });
      const matTunnelFloor = art.getMat('wetdock', 0x485662, { roughness: 0.64, metalness: 0.06, tileSize: 5 });
      const matTunnelWall = art.getMat('tunnel_tile', 0x5e6c78, { accentHex: 0xd9a028, roughness: 0.68, metalness: 0.08, tileSize: 4 });
      const matSteel = art.getMat('shipdeck', 0x2c3742, { roughness: 0.56, metalness: 0.42, tileSize: 4 });
      const matStair = art.getMat('grate', 0x4e5d6b, { roughness: 0.56, metalness: 0.34, tileSize: 3 });
      const matRamp = art.getMat('wetdock', 0x586673, { roughness: 0.60, metalness: 0.14, tileSize: 3, seed: 2 });

      // Landmark weathered aircraft, hangar, ATC & quarantine materials
      const matPlaneBody = art.getMat('airliner_hull', 0xcfd8e0, { roughness: 0.52, metalness: 0.28, tileSize: 4 });
      const matPlaneLivery = art.getMat('rusthull', 0xaa382c, { roughness: 0.54, metalness: 0.20, tileSize: 4, seed: 2 });
      const matPlaneWing = art.getMat('airliner_wing', 0x909fae, { roughness: 0.54, metalness: 0.30, tileSize: 4 });
      const matJetway = art.getMat('hangar_corrugated', 0x627382, { roughness: 0.58, metalness: 0.28, tileSize: 3, seed: 2 });
      const matHangar = art.getMat('hangar_corrugated', 0x2c5c6a, { roughness: 0.60, metalness: 0.26, tileSize: 5 });
      const matAtc = art.getMat('atc_cladding', 0x7b8894, { roughness: 0.68, metalness: 0.12, tileSize: 4 });
      const matQuarantine = art.getMat('quarantine_tarp', 0x9c782c, { accentHex: 0xe6b428, roughness: 0.72, metalness: 0.06, tileSize: 3 });
      const matCover = art.getMat('concrete', 0x687480, { roughness: 0.76, metalness: 0.06, tileSize: 3 });
      const matTriage = art.getMat('quarantine_tarp', 0x3b6352, { accentHex: 0xc29e38, roughness: 0.76, metalness: 0.05, tileSize: 3, seed: 3 });
      const matConveyor = art.getMat('conveyor', 0x222a32, { accentHex: 0xf2b538, roughness: 0.56, tileSize: 3 });
      const matTunnelLight = art.getMat('solid', 0xdff2ff, { roughness: 0.20, emissive: 0xbce4ff, emissiveIntensity: 1.85 });
      const matMountain = art.getMat('solid', 0x243344, { roughness: 0.94 });
      const matMountainFar = art.getMat('solid', 0x192534, { roughness: 0.96 });
      const matRunwayStripe = art.getMat('solid', 0xa6b3c0, { roughness: 0.62 });

      // Dedicated per-build emissive materials for animated dying-ballast fluorescent flicker & pulsing red aviation beacons
      const matFlickerLight = T
        ? new T.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.22, emissive: 0xa6dcff, emissiveIntensity: 1.8 })
        : matTunnelLight;
      const matBeaconRed = T
        ? new T.MeshStandardMaterial({ color: 0xff4236, roughness: 0.20, emissive: 0xff281a, emissiveIntensity: 2.2 })
        : art.getMat('solid', 0xff3b30, { roughness: 0.25, emissive: 0xff2d20, emissiveIntensity: 2.0 });

      // Full textured prop & overgrown foliage materials for TerminalProps
      const termMats = {
        planeBody: matPlaneBody,
        planeFloor: art.getMat('shipdeck', 0x4b5865, { roughness: 0.64, metalness: 0.22, tileSize: 3, seed: 4 }),
        planeBelly: art.getMat('airliner_hull', 0x9aa7b4, { roughness: 0.52, metalness: 0.30, tileSize: 4, seed: 3 }),
        planeLivery: matPlaneLivery,
        planeWing: matPlaneWing,
        steel: matSteel,
        ramp: matRamp,
        cover: matCover,
        roof: matRoof,
        termFloor: matTermFloor,
        quarantine: matQuarantine,
        triage: matTriage,
        tunnelLight: matTunnelLight,
        flickerLight: matFlickerLight,
        floodWarm: art.getMat('solid', 0xffdfa0, { roughness: 0.24, emissive: 0xffb84d, emissiveIntensity: 2.1 }),
        runwayGlowWhite: art.getMat('solid', 0xeef6ff, { roughness: 0.22, emissive: 0xd8ecff, emissiveIntensity: 2.3 }),
        taxiGlowBlue: art.getMat('solid', 0x4cc4ff, { roughness: 0.22, emissive: 0x229eff, emissiveIntensity: 2.3 }),
        seatNavy: art.getMat('solid', 0x263f5c, { roughness: 0.76 }),
        darkGlass: art.getMat('solid', 0x101c28, { roughness: 0.26, metalness: 0.38 }),
        rubber: art.getMat('solid', 0x161a20, { roughness: 0.88 }),
        evacSlide: art.getMat('solid', 0xdca828, { roughness: 0.48 }),
        screenGlow: art.getMat('solid', 0x4de6d0, { roughness: 0.26, emissive: 0x22c8b0, emissiveIntensity: 1.50 }),
        beaconRed: matBeaconRed,
        scorch: art.getMat('solid', 0x1a1e24, { roughness: 0.94 }),
        rubble: art.getMat('concrete', 0x5c6670, { roughness: 0.86, tileSize: 2, seed: 4 }),
        cafeWarm: art.getMat('wood', 0x7d4f34, { roughness: 0.76, tileSize: 3 }),
        mossFoliage: art.getMat('moss_foliage', 0x346238, { roughness: 0.86, metalness: 0.02, tileSize: 2 }),
        vineStem: art.getMat('solid', 0x20341e, { roughness: 0.90 }),
        puddle: art.getMat('solid', 0x1d3142, { roughness: 0.38, metalness: 0.20, opacity: 0.44 })
      };
      const termProps = typeof TerminalProps !== 'undefined'
        ? TerminalProps
        : (typeof require === 'function' ? require('./terminalProps.js') : null);

      const addSpanBox = (x0, x1, y0, y1, z0, z1, mat, col = true) =>
        wb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, x1 - x0, y1 - y0, z1 - z0, mat, col);

      const addConveyorLane = (x0, x1, yTop, z0, z1, vx, vz) => {
        const cx = (x0 + x1) * 0.5;
        const cz = (z0 + z1) * 0.5;
        const sx = x1 - x0;
        const sz = z1 - z0;
        const sy = 0.24;
        const cy = yTop - sy * 0.5;
        if (typeof wb.addConveyor === 'function') {
          wb.addConveyor(cx, cy, cz, sx, sy, sz, vx, vz, matConveyor);
        } else {
          wb.addBox(cx, cy, cz, sx, sy, sz, matConveyor, true);
        }
        // Subtle steel belt frame skirts along the sides perpendicular to travel
        if (Math.abs(vx) >= Math.abs(vz)) {
          wb.addBox(cx, cy + 0.04, z0 - 0.14, sx, 0.26, 0.22, matSteel, false);
          wb.addBox(cx, cy + 0.04, z1 + 0.14, sx, 0.26, 0.22, matSteel, false);
        } else {
          wb.addBox(x0 - 0.14, cy + 0.04, cz, 0.22, 0.26, sz, matSteel, false);
          wb.addBox(x1 + 0.14, cy + 0.04, cz, 0.22, 0.26, sz, matSteel, false);
        }
      };

      // -----------------------------------------------------------------------
      // 1. EXTENDED RUNWAY APRON & MOUNTAIN-RINGED HORIZON SILHOUETTES
      // -----------------------------------------------------------------------
      wb.addBox(0, -5.8, 0, 980, 1.0, 980, matTarmac, false); // Deep apron cleanly below Tier -1 tunnel (-5.2)
      // Outer runway markings + threshold piano keys outside perimeter fence
      wb.addBox(-142, -0.45, 0, 98, 0.8, 620, matTarmac, false);
      for (let rz = -240; rz <= 240; rz += 32) {
        wb.addBox(-142, -0.02, rz, 2.2, 0.06, 16, matRunwayStripe, false);
      }
      for (let px = -172; px <= -112; px += 8) {
        if (Math.abs(px + 142) < 6) continue;
        wb.addBox(px, -0.01, -268, 3.6, 0.06, 22, matRunwayStripe, false);
        wb.addBox(px, -0.01, 268, 3.6, 0.06, 22, matRunwayStripe, false);
      }
      // Distant airport terminal & hangar silhouettes beyond the fence
      wb.addBox(-178, 7.0, 92, 34, 14, 58, matMountain, false);
      wb.addBox(-182, 8.5, -108, 38, 17, 64, matMountain, false);
      wb.addBox(22, 6.0, 132, 92, 12, 28, matMountain, false);
      // Two-Tier Layered Mountain Peak Range encircling the international airport valley
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + 0.14;
        const dist = 215 + (i % 3) * 28;
        const mx = Math.cos(ang) * dist;
        const mz = Math.sin(ang) * dist;
        const mh = 56 + (i % 4) * 20;
        const mr = 58 + (i % 3) * 18;
        if (T && wb.group) {
          const peak = new T.Mesh(new T.ConeGeometry(mr, mh, 7), matMountain);
          peak.position.set(mx, mh * 0.5 - 6.0, mz);
          peak.rotation.y = i * 0.65;
          wb.group.add(peak);
          // Taller distant alpine backdrop peak behind every ridge!
          const farAng = ang + 0.19;
          const farDist = 310 + (i % 2) * 35;
          const farH = 112 + (i % 3) * 28;
          const farR = 86 + (i % 3) * 22;
          const farPeak = new T.Mesh(new T.ConeGeometry(farR, farH, 7), matMountainFar);
          farPeak.position.set(Math.cos(farAng) * farDist, farH * 0.5 - 6.0, Math.sin(farAng) * farDist);
          farPeak.rotation.y = i * 1.1;
          wb.group.add(farPeak);
        } else {
          wb.addBox(mx, mh * 0.5 - 6.0, mz, mr * 1.1, mh, mr * 1.1, matMountain, false);
        }
      }

      // -----------------------------------------------------------------------
      // 2. TIER 0 STRICTLY NON-OVERLAPPING GROUND SLABS (y: -0.6..0.0)
      //    Exact 160m x 120m (x: -80..+80, z: -60..+60) partitioned around 3
      //    subterranean access cutouts (Zero overlap, Zero Z-fighting!):
      //      Cutout A (Baggage Drop Ramp):      x ∈ [-32, -16], z ∈ [-48, -42]
      //      Cutout B (Security Basement Stair): x ∈ [+54, +60], z ∈ [+4, +20]
      //      Cutout C (Tarmac Cargo Ramp):       x ∈ [-32, -16], z ∈ [+18, +24]
      // -----------------------------------------------------------------------
      // Band 1: x ∈ [-80, -32]
      addSpanBox(-80, -32, -0.6, 0.0, -60, -32, matTermFloor, true);
      addSpanBox(-80, -32, -0.6, 0.0, -32, 60, matTarmac, true);
      // Band 2: x ∈ [-32, -16] (carved cleanly around Cutout A & Cutout C)
      addSpanBox(-32, -16, -0.6, 0.0, -60, -48, matTermFloor, true);
      addSpanBox(-32, -16, -0.6, 0.0, -42, -32, matTermFloor, true);
      addSpanBox(-32, -16, -0.6, 0.0, -32, 18, matTarmac, true);
      addSpanBox(-32, -16, -0.6, 0.0, 24, 60, matTarmac, true);
      // Band 3: x ∈ [-16, +42]
      addSpanBox(-16, 42, -0.6, 0.0, -60, -32, matTermFloor, true);
      addSpanBox(-16, 42, -0.6, 0.0, -32, 60, matTarmac, true);
      // Band 4: x ∈ [+42, +54]
      addSpanBox(42, 54, -0.6, 0.0, -60, 60, matTermFloor, true);
      // Band 5: x ∈ [+54, +60] (carved cleanly around Cutout B)
      addSpanBox(54, 60, -0.6, 0.0, -60, 4, matTermFloor, true);
      addSpanBox(54, 60, -0.6, 0.0, 20, 60, matTermFloor, true);
      // Band 6: x ∈ [+60, +80]
      addSpanBox(60, 80, -0.6, 0.0, -60, 60, matTermFloor, true);

      // -----------------------------------------------------------------------
      // 3. TIER -1 UNDERGROUND BAGGAGE SORTING TUNNEL (y = -4.6m, headroom 4.0m)
      //    Connects Baggage Claim <-> Security Basement <-> Tarmac/Hangar!
      // -----------------------------------------------------------------------
      addSpanBox(-34, 64, -5.2, -4.6, -51, 27, matTunnelFloor, true);

      // 3 Smooth Subterranean Access Ramps / Stairs + Tier 0 Protective Rim Curbs
      // Cutout A: Baggage Claim Drop Ramp (-32 -> -16, z = -45)
      wb.addRamp([-31.9, 0.0, -45.0], [-16.1, -4.6, -45.0], 5.6, matRamp, 0.55);
      addSpanBox(-31.8, -15.6, 0.0, 0.95, -48.35, -48.0, matSteel, true);
      addSpanBox(-31.8, -15.6, 0.0, 0.95, -42.0, -41.65, matSteel, true);
      addSpanBox(-16.0, -15.65, 0.0, 0.95, -48.0, -42.0, matSteel, true);

      // Cutout B: Security Basement Stairwell (x = +57, z = +20 -> +4)
      wb.addStaircase(57.0, 0.0, 19.8, 57.0, -4.6, 4.2, 5.4, matStair);
      addSpanBox(53.65, 54.0, 0.0, 0.95, 3.65, 19.6, matSteel, true);
      addSpanBox(60.0, 60.35, 0.0, 0.95, 3.65, 19.6, matSteel, true);
      addSpanBox(54.0, 60.0, 0.0, 0.95, 3.65, 4.0, matSteel, true);

      // Cutout C: Tarmac Cargo Service Ramp (-32 -> -16, z = +21)
      wb.addRamp([-31.9, 0.0, 21.0], [-16.1, -4.6, 21.0], 5.6, matRamp, 0.55);
      addSpanBox(-29.95, -15.6, 0.0, 1.05, 17.65, 18.0, matQuarantine, true);
      addSpanBox(-29.95, -15.6, 0.0, 1.05, 24.0, 24.35, matQuarantine, true);
      addSpanBox(-16.0, -15.65, 0.0, 1.05, 18.0, 24.0, matQuarantine, true);

      // Underground Tunnel Perimeter & Core Partition Walls (y: -4.6..-0.65, strictly under -0.60 soffit!)
      addSpanBox(-33.5, 62.5, -4.6, -0.65, -50.2, -49.2, matTunnelWall, true); // North outer tunnel wall
      addSpanBox(61.5, 62.5, -4.6, -0.65, -49.2, 22.5, matTunnelWall, true);   // East outer tunnel wall
      addSpanBox(52.5, 61.5, -4.6, -0.65, 21.5, 22.5, matTunnelWall, true);    // South seal behind Stair B
      addSpanBox(-33.5, -32.5, -4.6, -0.65, -49.2, -40.5, matTunnelWall, true);// West cap behind Ramp A
      addSpanBox(-33.5, -32.5, -4.6, -0.65, 16.5, 25.5, matTunnelWall, true);  // West cap behind Ramp C
      addSpanBox(-32.5, -11.5, -4.6, -0.65, 24.5, 25.5, matTunnelWall, true);  // South seal behind Ramp C
      addSpanBox(-21.2, -20.2, -4.6, -0.65, -40.5, 16.5, matTunnelWall, true); // West Cargo Link outer wall
      addSpanBox(-32.5, -20.2, -4.6, -0.65, -41.5, -40.5, matTunnelWall, true);// Ramp A south wing wall
      addSpanBox(-32.5, -20.2, -4.6, -0.65, 16.5, 17.5, matTunnelWall, true);  // Ramp C north wing wall
      // Two solid concrete soil/core blocks carving out the 4-way sorting loop (North Chute, Mid Cross-Cut, West Link, East Shaft)
      addSpanBox(-11.5, 52.5, -4.6, -0.65, -40.5, -16.5, matTunnelWall, true);
      addSpanBox(-11.5, 52.5, -4.6, -0.65, -7.5, 24.5, matTunnelWall, true);

      // 3 High-Speed Underground Baggage Sorting Conveyor Lanes (Speed-Boost Slide Lanes!)
      addConveyorLane(-10.0, 48.0, -4.36, -46.8, -43.2, 9.5, 0);   // North Chute -> East toward Security
      addConveyorLane(-17.8, -14.2, -4.36, -36.0, 12.0, 0, 9.5);   // West Cargo Link -> South toward Tarmac/Hangar
      addConveyorLane(-8.0, 48.0, -4.36, -13.8, -10.2, -9.5, 0);   // Mid Cross-Cut -> West from Security to Tarmac

      // Underground Tactical Cover Crates & Overhead Fluorescent Light Strips (cleanly clear of conveyor skirts!)
      for (const [bx, bz] of [[18, -48.25], [36, -41.75], [54.2, -28], [59.8, -18], [-19.25, -22], [20, -8.75]]) {
        wb.addBox(bx, -3.96, bz, 1.8, 1.28, 1.5, matCover, true);
      }
      for (let lx = -6; lx <= 46; lx += 13) {
        wb.addBox(lx, -0.72, -45.0, 4.2, 0.12, 0.65, matTunnelLight, false);
        wb.addBox(lx, -0.72, -12.0, 4.2, 0.12, 0.65, matTunnelLight, false);
      }
      for (let lz = -34; lz <= 12; lz += 14) {
        wb.addBox(-16.0, -0.72, lz, 0.65, 0.12, 4.2, matTunnelLight, false);
        wb.addBox(57.0, -0.72, lz, 0.65, 0.12, 4.2, matTunnelLight, false);
      }

      // -----------------------------------------------------------------------
      // 4. L-SHAPED QUARANTINED TERMINAL BUILDING (40% Footprint, 3 Indoor Tiers + Walkable Roof)
      //    North Wing (Baggage Claim): x ∈ [-80, +42], z ∈ [-60, -32]
      //    East Wing (Crash Atrium, Security Checkpoint & Departures): x ∈ [+42, +80], z ∈ [-60, +60]
      // -----------------------------------------------------------------------
      // Outer Perimeter Terminal Walls (y: 0..11.15m including 1.15m roof parapet — trimmed strictly at corners!)
      addSpanBox(-80.0, 80.0, 0.0, 11.15, -60.0, -59.0, matTermWall, true); // North outer wall
      addSpanBox(79.0, 80.0, 0.0, 11.15, -59.0, 60.0, matTermWall, true);   // East outer wall
      addSpanBox(-80.0, -79.0, 0.0, 11.15, -59.0, -32.0, matTermWall, true);// West end of North Wing
      addSpanBox(42.0, 79.0, 0.0, 11.15, 59.0, 60.0, matTermWall, true);    // South end of East Wing

      // Outdoor Tarmac Perimeter Airport Security Fence (cleanly abutting L-terminal corners!)
      addSpanBox(-80.0, -79.2, 0.0, 5.2, -32.0, 60.0, matSteel, true);      // West perimeter security fence
      addSpanBox(-79.2, 42.0, 0.0, 5.2, 59.2, 60.0, matSteel, true);        // South perimeter security fence

      // Inner L-Terminal Curtain Wall facing Outdoor Tarmac (z = -32 and x = +42)
      // Ground-Floor Piers + Wide Quarantine Doors + MASSIVE Crash Impact Breach at (x: 20..42, z: -32) & (x: 42, z: -32..-8)!
      // Along North Wing South Face (z = -32.2..-31.4):
      addSpanBox(-79.0, -62.0, 0.0, 5.0, -32.2, -31.4, matTermWall, true);
      // Wide Ground Exit Door (-62..-52) to ATC Plaza (overhead transom y: 4.0..5.0)
      addSpanBox(-62.0, -52.0, 4.0, 5.0, -32.2, -31.4, matSteel, true);
      addSpanBox(-52.0, -24.0, 0.0, 5.0, -32.2, -31.4, matTermWall, true);
      // Ground Exit Door (-24..-14) under Shattered Jetway
      addSpanBox(-24.0, -14.0, 4.0, 5.0, -32.2, -31.4, matSteel, true);
      addSpanBox(-14.0, 18.0, 0.0, 5.0, -32.2, -31.4, matTermWall, true);
      // [x: +18..+42 at z = -32 is COMPLETELY BLOWN OPEN by the Crashed Airliner Nose!]

      // Along East Wing West Face (x = +41.6..+42.4):
      // [z: -32..-8 at x = +42 is COMPLETELY BLOWN OPEN by the Crashed Airliner & Starboard Wing!]
      addSpanBox(41.6, 42.4, 0.0, 5.0, -8.0, -2.0, matTermWall, true);
      // Wide Security Tarmac Door (-2..+8)
      addSpanBox(41.6, 42.4, 4.0, 5.0, -2.0, 8.0, matSteel, true);
      addSpanBox(41.6, 42.4, 0.0, 5.0, 8.0, 34.0, matTermWall, true);
      // Wide South Departures Tarmac Door (+34..+46)
      addSpanBox(41.6, 42.4, 4.0, 5.0, 34.0, 46.0, matSteel, true);
      addSpanBox(41.6, 42.4, 0.0, 5.0, 46.0, 59.0, matTermWall, true);

      // Tier +1 Wide Open-Frame Curtain Wall Glass Windows (y = 5.0..10.0m — zero coplanar overlap with roof/mullions!)
      // North Wing Tarmac-Facing Open-Frame Windows (x: -79..+18, gap at x: -21.5..-16 for Shattered Jetway Entry!)
      addSpanBox(-79.0, -21.5, 5.0, 5.95, -32.0, -31.4, matMezz, true); // Waist-high window sill
      addSpanBox(-16.0, 18.0, 5.0, 5.95, -32.0, -31.4, matMezz, true);
      addSpanBox(-79.0, 18.0, 9.4, 10.0, -32.0, -31.4, matSteel, true); // Upper fascia lintel cleanly outside roof edge z=-32.0
      for (const mx of [-68, -56, -44, -32, -21.5, -16, -4, 8, 18]) {
        wb.addBox(mx, 7.675, -31.7, 0.55, 3.43, 0.58, matSteel, true); // Mullions strictly between 5.96..9.39
      }
      // East Wing Tarmac-Facing Open-Frame Windows (z: -8..+59)
      addSpanBox(41.4, 42.0, 5.0, 5.95, -8.0, 59.0, matMezz, true);
      addSpanBox(41.4, 42.0, 9.4, 10.0, -8.0, 59.0, matSteel, true); // Upper fascia lintel cleanly outside roof edge x=42.0
      for (const mz of [-8, 4, 16, 28, 40, 52]) {
        wb.addBox(41.7, 7.675, mz, 0.58, 3.43, 0.55, matSteel, true);
      }

      // --- 4A. TIER 0 INDOOR ZONES: BAGGAGE CLAIM, SECURITY CHECKPOINT & DEPARTURES ---
      // Two Oval Baggage Claim Carousels in North Wing (x = -54 & x = -2, z = -45) with Speed-Boost Belts!
      for (const bcx of [-54.0, -2.0]) {
        // Raised central luggage island cover (waist-to-chest height)
        addSpanBox(bcx - 6.5, bcx + 6.5, 0.0, 1.28, -46.8, -43.2, matCover, true);
        addSpanBox(bcx - 1.4, bcx + 1.4, 1.28, 2.35, -45.8, -44.2, matQuarantine, true); // Carousel pylon sign core
        // Opposing high-speed conveyor slide belts flanking North & South edges of each carousel!
        addConveyorLane(bcx - 9.0, bcx + 9.0, 0.24, -49.2, -46.9, 8.0, 0);
        addConveyorLane(bcx - 9.0, bcx + 9.0, 0.24, -43.1, -40.8, -8.0, 0);
      }
      // Baggage Hall Quarantine Screening Partitions & Luggage Carts (tight SMG/shotgun sightline breaks)
      wb.addBox(-38.0, 0.95, -36.5, 2.2, 1.9, 5.4, matQuarantine, true);
      wb.addBox(-69.0, 0.64, -37.0, 4.2, 1.28, 2.0, matCover, true);
      wb.addBox(-12.0, 0.64, -36.0, 3.4, 1.28, 2.4, matCover, true);
      wb.addBox(12.0, 1.1, -49.0, 2.2, 2.2, 5.2, matQuarantine, true);

      // Security Checkpoint in East Wing (z = -3.0, cleanly North of Cutout B at z ∈ [+4, +20]!)
      // 3 Parallel X-Ray Conveyor Speed-Boost Lanes + Metal Detector Archways!
      const secLanes = [
        { x: 48.0, vz: 8.0 },
        { x: 58.0, vz: -8.0 },
        { x: 68.0, vz: 8.0 }
      ];
      for (const sl of secLanes) {
        addConveyorLane(sl.x - 1.3, sl.x + 1.3, 0.24, -8.5, 2.0, 0, sl.vz);
        // X-Ray Scanner Hood beside belt (headglitch cover)
        wb.addBox(sl.x + 2.4, 0.72, -3.2, 1.8, 1.44, 3.6, matSteel, true);
        // Metal Detector Archway Frame beside scanner (authentic airport CQB frame!)
        wb.addBox(sl.x + 4.0, 1.5, -3.2, 0.36, 3.0, 0.85, matQuarantine, true);
        wb.addBox(sl.x + 6.4, 1.5, -3.2, 0.36, 3.0, 0.85, matQuarantine, true);
        wb.addBox(sl.x + 5.2, 3.18, -3.2, 2.76, 0.34, 0.88, matQuarantine, true);
      }
      // Quarantine Checkpoint Screening Desks & Sightline Divider (Departures shops & check-in counters built via TerminalProps!)
      wb.addBox(48.0, 0.64, 14.0, 5.4, 1.28, 1.6, matQuarantine, true);
      wb.addBox(68.0, 0.64, 18.0, 5.4, 1.28, 1.6, matQuarantine, true);
      wb.addBox(56.0, 1.15, 25.0, 8.6, 2.3, 0.85, matQuarantine, true); // Sightline divider Security <-> Departures

      // --- 4B. TIER +1 UPPER MEZZANINE OVERLOOK (y = +5.0m, slab y: 4.45..5.0) ---
      // Strictly partitioned around ALL 4 Tier 0 -> Tier +1 Escalator/Stairwell Openings (ZERO blocked ceilings!)
      // North Wing Mezzanine (Back Gallery + Tarmac Window Balcony + Open Stairwells at x=-74 & x=+18!)
      addSpanBox(-79.0, 26.0, 4.45, 5.0, -59.0, -49.5, matMezz, true);
      addSpanBox(-79.0, 18.0, 4.45, 5.0, -37.5, -32.2, matMezz, true);
      addSpanBox(-79.0, -76.3, 4.45, 5.0, -49.5, -37.5, matMezz, true); // West bypass beside Escalator 1 (x:-76.3..-71.7 OPEN!)
      addSpanBox(-71.7, -68.0, 4.45, 5.0, -49.5, -37.5, matMezz, true); // East bypass beside Escalator 1
      addSpanBox(-36.0, -28.0, 4.45, 5.0, -49.5, -37.5, matMezz, true); // Mid-West overpass bridge
      addSpanBox(10.0, 15.6, 4.45, 5.0, -49.5, -37.5, matMezz, true);   // East-North overpass beside Escalator 2 (x:15.6..20.4 OPEN!)
      // North Mezzanine Lightwell & Stairwell Safety Railings (open at top of both escalators!)
      addSpanBox(-68.0, -36.0, 5.0, 6.1, -49.85, -49.5, matSteel, true);
      addSpanBox(-28.0, 10.0, 5.0, 6.1, -49.85, -49.5, matSteel, true);
      addSpanBox(20.4, 26.0, 5.0, 6.1, -49.85, -49.5, matSteel, true);
      addSpanBox(-68.0, -36.0, 5.0, 6.1, -37.5, -37.15, matSteel, true);
      addSpanBox(-28.0, 10.0, 5.0, 6.1, -37.5, -37.15, matSteel, true);
      addSpanBox(-76.65, -76.3, 5.0, 6.1, -49.5, -37.5, matSteel, true);
      addSpanBox(-71.7, -71.35, 5.0, 6.1, -49.5, -37.5, matSteel, true);
      addSpanBox(15.25, 15.6, 5.0, 6.1, -49.5, -37.5, matSteel, true);

      // East Wing Mezzanine (starts cleanly at x=42.4 flush against curtain wall -> ZERO Z-fighting!)
      addSpanBox(42.4, 52.5, 4.45, 5.0, -8.0, 59.0, matMezz, true);      // Tarmac overlook balcony
      addSpanBox(26.0, 66.5, 4.45, 5.0, -59.0, -46.5, matMezz, true);    // Crash Atrium North gallery
      // East Back Gallery carved cleanly around Stair 4 cutout (x ∈ [70.3, 74.7], z ∈ [8.0, 22.4] OPEN!)
      addSpanBox(66.5, 79.0, 4.45, 5.0, -59.0, 8.0, matMezz, true);
      addSpanBox(66.5, 70.3, 4.45, 5.0, 8.0, 22.4, matMezz, true);
      addSpanBox(74.7, 79.0, 4.45, 5.0, 8.0, 22.4, matMezz, true);
      addSpanBox(66.5, 79.0, 4.45, 5.0, 22.4, 59.0, matMezz, true);
      // South Departures Upper Hall carved cleanly around Stair 3 Grand Escalator (x ∈ [56.4, 61.6], z ∈ [28.0, 42.2] OPEN!)
      addSpanBox(52.5, 56.4, 4.45, 5.0, 28.0, 42.2, matMezz, true);
      addSpanBox(61.6, 66.5, 4.45, 5.0, 28.0, 42.2, matMezz, true);
      addSpanBox(52.5, 66.5, 4.45, 5.0, 42.2, 59.0, matMezz, true);
      // East Mezzanine Lightwell & Stairwell Safety Railings (open at Stair 3 top z=42.2 & Stair 4 top z=8.0!)
      addSpanBox(52.15, 52.5, 5.0, 6.1, -8.0, 28.0, matSteel, true);
      addSpanBox(66.5, 66.85, 5.0, 6.1, -46.5, 28.0, matSteel, true);
      addSpanBox(26.0, 66.5, 5.0, 6.1, -46.85, -46.5, matSteel, true);
      addSpanBox(52.5, 56.4, 5.0, 6.1, 28.0, 28.35, matSteel, true);
      addSpanBox(61.6, 66.5, 5.0, 6.1, 28.0, 28.35, matSteel, true);
      addSpanBox(56.05, 56.4, 5.0, 6.1, 28.35, 42.2, matSteel, true);
      addSpanBox(61.6, 61.95, 5.0, 6.1, 28.35, 42.2, matSteel, true);
      addSpanBox(69.95, 70.3, 5.0, 6.1, 8.0, 22.4, matSteel, true);
      addSpanBox(74.7, 75.05, 5.0, 6.1, 8.0, 22.4, matSteel, true);
      addSpanBox(70.3, 74.7, 5.0, 6.1, 22.4, 22.75, matSteel, true);

      // Grounded Structural Mezzanine Columns (strictly beneath 4.45m soffit & clear of all conveyor belts!)
      for (const [cx, cz] of [[-62, -50.2], [-34, -50.2], [-8, -50.2], [20, -50.2], [51.8, 0], [51.8, 22], [67.2, -32], [64.2, 1.5], [67.2, 24]]) {
        wb.addBox(cx, 2.22, cz, 1.1, 4.44, 1.1, matSteel, true);
      }
      for (const [cx, cz] of [[-52, -54], [-12, -54], [46, -53], [47, 10], [47, 36], [73, -24], [73, 4], [73, 30]]) {
        wb.addBox(cx, 5.64, cz, 3.6, 1.28, 1.8, matCover, true);
      }

      // 4 Smooth Tier 0 -> Tier +1 Escalators / Staircases rising cleanly through OPEN stairwell holes!
      wb.addStaircase(-74.0, 0.0, -37.5, -74.0, 5.0, -49.6, 3.8, matStair); // West Baggage Escalator -> North Mezz
      wb.addStaircase(18.0, 0.0, -37.5, 18.0, 5.0, -49.6, 3.8, matStair);   // North Atrium Escalator -> North Mezz
      wb.addStaircase(59.0, 0.0, 28.0, 59.0, 5.0, 42.2, 4.4, matStair);     // South Departures Grand Escalator -> South Mezz
      wb.addStaircase(72.5, 0.0, 22.0, 72.5, 5.0, 8.0, 3.6, matStair);      // East Security Stair -> East Mezz

      // --- 4C. TIER +2 FULL WALKABLE TERMINAL ROOFTOP (y = +10.0m, slab y: 9.4..10.0) ---
      // Partitioned cleanly around 3 Open Drop Skylights + 2 Roof Stairwell Cutouts (Zero overlap!):
      // North Wing Roof (x ∈ [-79, +42], z ∈ [-59, -32]):
      //   Cutout 1 (NW Roof Stair):  x ∈ [-78, -65], z ∈ [-58.5, -53.5]
      //   Cutout 2 (Baggage Skylight): x ∈ [-54, -40], z ∈ [-50, -39]
      addSpanBox(-79.0, -65.0, 9.4, 10.0, -53.5, -32.0, matRoof, true);
      addSpanBox(-65.0, -54.0, 9.4, 10.0, -59.0, -32.0, matRoof, true);
      addSpanBox(-54.0, -40.0, 9.4, 10.0, -59.0, -50.0, matRoof, true);
      addSpanBox(-54.0, -40.0, 9.4, 10.0, -39.0, -32.0, matRoof, true);
      addSpanBox(-40.0, 42.0, 9.4, 10.0, -59.0, -32.0, matRoof, true);

      // East Wing Roof (x ∈ [+42, +79], z ∈ [-59, +59]):
      //   Cutout 3 (Crash Atrium Skylight): x ∈ [+48, +62], z ∈ [-44, -28]
      //   Cutout 4 (Security Skylight):     x ∈ [+54, +66], z ∈ [-8, +6]
      //   Cutout 5 (SE Roof Stair):         x ∈ [+71.5, +76.5], z ∈ [+40, +54.5]
      addSpanBox(42.0, 48.0, 9.4, 10.0, -59.0, 59.0, matRoof, true);
      addSpanBox(48.0, 62.0, 9.4, 10.0, -59.0, -44.0, matRoof, true);
      addSpanBox(48.0, 62.0, 9.4, 10.0, -28.0, -8.0, matRoof, true);
      addSpanBox(48.0, 54.0, 9.4, 10.0, -8.0, 6.0, matRoof, true);
      addSpanBox(48.0, 66.0, 9.4, 10.0, 6.0, 59.0, matRoof, true);
      addSpanBox(62.0, 66.0, 9.4, 10.0, -59.0, -8.0, matRoof, true);
      addSpanBox(66.0, 71.5, 9.4, 10.0, -59.0, 59.0, matRoof, true);
      addSpanBox(71.5, 76.5, 9.4, 10.0, -59.0, 40.0, matRoof, true);
      addSpanBox(71.5, 76.5, 9.4, 10.0, 54.5, 59.0, matRoof, true);
      addSpanBox(76.5, 79.0, 9.4, 10.0, -59.0, 59.0, matRoof, true);

      // Inner Tarmac-Facing Roof Parapet Curbs (open at crash wing landing x = 42, z ∈ [-32, -16])
      addSpanBox(-79.0, 22.0, 10.0, 11.1, -32.4, -31.8, matRoof, true);
      addSpanBox(41.8, 42.4, 10.0, 11.1, -10.0, 59.0, matRoof, true);

      // Authentic Exposed Steel Skylight Trusses spanning the 3 open drop skylights (non-coplanar cross beams!)
      const addSkylightFrame = (x0, x1, z0, z1) => {
        const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, w = x1 - x0, d = z1 - z0;
        addSpanBox(x0, x1, 10.0, 10.6, z0 - 0.3, z0, matSteel, true);
        addSpanBox(x0, x1, 10.0, 10.6, z1, z1 + 0.3, matSteel, true);
        addSpanBox(x0 - 0.3, x0, 10.0, 10.6, z0, z1, matSteel, true);
        addSpanBox(x1, x1 + 0.3, 10.0, 10.6, z0, z1, matSteel, true);
        wb.addBox(cx, 10.22, cz, w, 0.24, 0.38, matSteel, true);
        wb.addBox(cx, 10.48, cz, 0.38, 0.24, d, matSteel, true);
      };
      addSkylightFrame(-54, -40, -50, -39);
      addSkylightFrame(48, 62, -44, -28);
      addSkylightFrame(54, 66, -8, 6);

      // 2 Walkable Roof Access Stairwells (Tier +1 Mezzanine y = 5.0 -> Tier +2 Roof y = 10.0 — wide open top exits!)
      wb.addStaircase(-77.4, 5.0, -56.0, -65.2, 10.0, -56.0, 3.8, matStair); // Climbs East directly onto open North roof!
      addSpanBox(-78.8, -65.0, 10.0, 11.2, -53.5, -53.1, matSteel, true);
      wb.addStaircase(74.0, 5.0, 40.4, 74.0, 10.0, 54.4, 4.0, matStair);     // Climbs South onto wide SE roof landing!
      addSpanBox(71.1, 71.5, 10.0, 11.2, 40.0, 54.5, matSteel, true);

      // Grounded Rooftop HVAC Chillers, Ducts & Mechanical Penthouses (all solid & zero coplanar overlaps!)
      const hvacUnits = [
        [-60, -37, 6.2, 2.2, 4.4], [-24, -46, 8.0, 2.6, 5.2], [-4, -40, 6.4, 2.0, 4.2],
        [18, -50, 7.6, 2.8, 5.0], [70, -42, 5.4, 2.6, 8.2], [70, -14, 5.2, 2.2, 7.4],
        [46, 16, 4.4, 1.9, 6.2], [60, 24, 6.8, 2.4, 5.2], [54, 46, 7.4, 2.6, 5.4]
      ];
      for (const [hx, hz, hw, hh, hd] of hvacUnits) {
        wb.addBox(hx, 10.0 + hh * 0.5, hz, hw, hh, hd, matCover, true);
        wb.addBox(hx, 10.0 + hh + 0.15, hz, hw * 0.72, 0.28, hd * 0.72, matSteel, true);
      }
      // Authentic Rooftop Ventilation Duct Trunks linking HVAC banks
      wb.addBox(-14, 10.75, -45, 14.0, 1.1, 1.2, matSteel, true);
      wb.addBox(70, 10.75, -28, 1.3, 1.1, 18.0, matSteel, true);

      // -----------------------------------------------------------------------
      // 5. CENTERPIECE: CRASHED WIDE-BODY AIRLINER CUTTING INTO TERMINAL GLASS!
      //    Full curved wide-body fuselage, cockpit flight deck, lived-in cabin seats,
      //    deployed evacuation slide, hollow turbofans, landing bogies & swept tail!
      // -----------------------------------------------------------------------
      const planeCX = 20.0;
      const planeCZ = -11.0;
      const planeYaw = -Math.PI * 0.25;
      const cosP = Math.cos(planeYaw), sinP = Math.sin(planeYaw);
      const planePt = (lx, ly, lz) => [
        planeCX + lx * cosP + lz * sinP,
        ly,
        planeCZ - lx * sinP + lz * cosP
      ];
      if (termProps) {
        termProps.buildCrashedAirliner(wb, art, termMats, { cx: planeCX, cz: planeCZ, yaw: planeYaw });
        termProps.buildTerminalInteriors(wb, art, termMats);
      }

      // -----------------------------------------------------------------------
      // 6. OPEN SHATTERED JETWAY (North Wing Gate -> Crashed Airliner Mid-Cabin Breach)
      //    Walkable fractured bridge + authentic exposed overhead structural steel ribs!
      // -----------------------------------------------------------------------
      const jA = [-18.8, 5.0, -32.0];
      const jB = planePt(-2.8, 1.85, -2.0);
      wb.addRamp(jA, jB, 4.4, matJetway, 0.48);
      // Ground tarmac staircase rising cleanly onto mid-jetway landing
      const jMid = [(jA[0] + jB[0]) * 0.5, (jA[1] + jB[1]) * 0.5, (jA[2] + jB[2]) * 0.5];
      wb.addStaircase(jMid[0] - 8.5, 0.0, jMid[2] + 5.5, jMid[0] - 1.2, jMid[1], jMid[2] + 0.5, 3.4, matStair);
      // 6 Authentic Exposed Overhead Structural Steel Portal Ribs along the Shattered Jetway (natural grapple ribs!)
      const jYaw = Math.atan2(jB[0] - jA[0], jB[2] - jA[2]);
      const jCos = Math.cos(jYaw), jSin = Math.sin(jYaw);
      for (let i = 1; i <= 5; i++) {
        const f = i / 6;
        const rx = jA[0] + (jB[0] - jA[0]) * f;
        const ry = jA[1] + (jB[1] - jA[1]) * f;
        const rz = jA[2] + (jB[2] - jA[2]) * f;
        // Left & right broken ribs + overhead structural steel hoop beam
        wb.addRotBox(rx - 2.05 * jCos, ry + 1.85, rz + 2.05 * jSin, 0.32, 3.7, 0.36, jYaw, matSteel, true);
        wb.addRotBox(rx + 2.05 * jCos, ry + 1.85, rz - 2.05 * jSin, 0.32, 3.7, 0.36, jYaw, matSteel, true);
        wb.addRotBox(rx, ry + 3.75, rz, 4.5, 0.36, 0.40, jYaw, matSteel, true);
      }

      // -----------------------------------------------------------------------
      // 7. WEST TARMAC: PLAYABLE MID-HEIGHT ATC TOWER (x = -58, z = -12)
      //    3 Levels: Base Lobby (0m) -> Mid Equipment Balcony (5.5m) -> 360° Cab (11.0m) -> Roof (15.6m)
      // -----------------------------------------------------------------------
      const atcX = -58.0, atcZ = -12.0;
      // Tier 0 Base Lobby (13m x 13m, y = 0..5.5m) with 3 wide entries (roof:false -> Tier 1 ThinDeck is the single clean ceiling!)
      wb.addBuilding(atcX, 0.0, atcZ, 13.0, 5.5, 13.0, {
        wallMat: matAtc, roofMat: matMezz, trimMat: matSteel,
        floor: false, roof: false, parapetH: 0,
        doors: [
          { side: 'N', offset: 0, width: 4.0, height: 3.6 },
          { side: 'E', offset: 0, width: 4.0, height: 3.6 },
          { side: 'S', offset: 0, width: 4.0, height: 3.6 }
        ]
      });
      wb.addBox(atcX, 0.64, atcZ, 3.8, 1.28, 2.2, matCover, true); // Lobby desk cover

      // Tier 1 Mid Equipment Deck & Wrap-Around Balcony (16.8m x 16.8m at y = +5.5m)
      wb.addThinDeck(atcX, 5.5, atcZ, 16.8, 16.8, matMezz, 0.55);
      // North Exterior Switchback Stair 1: Tarmac (y=0) -> Tier 1 Balcony (y=5.5) + flush top landing!
      wb.addStaircase(atcX + 6.5, 0.0, atcZ - 9.9, atcX - 4.2, 5.5, atcZ - 9.9, 3.0, matStair);
      addSpanBox(atcX - 7.8, atcX - 4.2, 5.0, 5.5, atcZ - 11.4, atcZ - 8.4, matMezz, true);
      wb.addBuilding(atcX, 5.5, atcZ, 11.4, 5.5, 11.4, {
        wallMat: matAtc, roofMat: matMezz, trimMat: matSteel,
        floor: false, roof: false, parapetH: 0,
        doors: [
          { side: 'W', offset: 0, width: 3.6, height: 3.4 },
          { side: 'E', offset: 0, width: 3.6, height: 3.4 }
        ],
        windows: [
          { side: 'N', offset: 0, width: 5.6, sillH: 1.05, headH: 3.4 },
          { side: 'S', offset: 0, width: 5.6, sillH: 1.05, headH: 3.4 }
        ]
      });
      // South Exterior Switchback Stair 2: Tier 1 Balcony (y=5.5) -> Tier 2 Observation Cab (y=11.0) + flush non-overlapping landing!
      wb.addStaircase(atcX - 5.5, 5.5, atcZ + 9.6, atcX + 4.4, 11.0, atcZ + 9.6, 3.0, matStair);
      addSpanBox(atcX + 4.4, atcX + 8.0, 10.52, 11.0, atcZ + 7.7, atcZ + 11.2, matMezz, true);

      // Tier 2 Panoramic 360° Observation Cab (15.4m x 15.4m, y = 11.0..15.6m) with wide open-frame windows!
      wb.addThinDeck(atcX, 11.0, atcZ, 15.4, 15.4, matMezz, 0.52);
      wb.addBuilding(atcX, 11.0, atcZ, 15.0, 4.6, 15.0, {
        wallMat: matAtc, roofMat: matRoof, trimMat: matSteel,
        floor: false, roof: false, parapetH: 0,
        doors: [{ side: 'S', offset: 4.5, width: 3.4, height: 3.2 }],
        windows: [
          { side: 'N', offset: 0, width: 9.8, sillH: 1.05, headH: 3.7 },
          { side: 'E', offset: 0, width: 9.8, sillH: 1.05, headH: 3.7 },
          { side: 'W', offset: 0, width: 9.8, sillH: 1.05, headH: 3.7 },
          { side: 'S', offset: -2.8, width: 5.6, sillH: 1.05, headH: 3.7 }
        ]
      });
      wb.addBox(atcX, 11.64, atcZ, 4.6, 1.28, 4.6, matSteel, true); // Central ATC radar console cover
      // Authentic ATC Roof Radar Mast & Radome (seated cleanly atop y=16.02 roof deck!)
      wb.addBox(atcX, 18.42, atcZ, 1.0, 4.8, 1.0, matSteel, true);
      wb.addBox(atcX, 20.82, atcZ, 5.2, 0.45, 0.75, matPlaneBody, false);

      // -----------------------------------------------------------------------
      // 8. SOUTH-WEST TARMAC: OPEN-BAY MAINTENANCE HANGAR (x: -76..-30, z: +16..+56)
      //    46m x 40m open steel bay with scaffolding catwalks & exposed roof rafters!
      // -----------------------------------------------------------------------
      // West & South Solid Hangar Walls (y: 0..12.0m)
      addSpanBox(-76.0, -75.0, 0.0, 12.0, 16.0, 56.0, matHangar, true);
      addSpanBox(-75.0, -30.0, 0.0, 12.0, 55.0, 56.0, matHangar, true);
      // North Wall with 16m Wide Open Roll-Up Door (x ∈ [-60, -44]) facing ATC & North Tarmac
      addSpanBox(-75.0, -60.0, 0.0, 12.0, 16.0, 17.0, matHangar, true);
      addSpanBox(-44.0, -30.0, 0.0, 12.0, 16.0, 17.0, matHangar, true);
      addSpanBox(-60.0, -44.0, 8.2, 12.0, 16.0, 17.0, matSteel, true); // Rolled-up bay door header
      // East Tarmac-Facing Wall with Twin 13m Open Aircraft Bay Doors (non-overlapping bay headers!)
      addSpanBox(-31.0, -30.0, 0.0, 12.0, 17.0, 20.0, matHangar, true);
      addSpanBox(-31.0, -30.0, 0.0, 12.0, 33.0, 40.0, matHangar, true);
      addSpanBox(-31.0, -30.0, 0.0, 12.0, 53.0, 55.0, matHangar, true);
      addSpanBox(-31.0, -30.0, 8.4, 12.0, 20.0, 33.0, matSteel, true); // North bay door header
      addSpanBox(-31.0, -30.0, 8.4, 12.0, 40.0, 53.0, matSteel, true); // South bay door header

      // Exposed Steel Hangar Roof Rafters & Partial Roof Panels (natural grapple rafters + open light!)
      for (const rz of [20, 28, 36, 44, 52]) {
        addSpanBox(-75.0, -31.0, 11.2, 12.0, rz - 0.45, rz + 0.45, matSteel, true);
      }
      addSpanBox(-76.0, -56.0, 12.0, 12.6, 16.0, 56.0, matRoof, true); // West half roof deck (walkable!)
      addSpanBox(-42.0, -30.0, 12.0, 12.6, 16.0, 56.0, matRoof, true); // East canopy lip (open central light bay!)

      // Interior Maintenance Scaffolding Catwalk (y = +4.6m) + Twin Connected Steel Stairs (open top entries!)
      addSpanBox(-75.0, -69.2, 4.1, 4.6, 17.0, 55.0, matMezz, true);
      addSpanBox(-69.2, -64.8, 4.1, 4.6, 17.0, 20.6, matMezz, true); // Stair 1 top landing directly linked to West catwalk!
      addSpanBox(-69.2, -31.0, 4.1, 4.6, 49.5, 55.0, matMezz, true);
      addSpanBox(-69.5, -69.2, 4.6, 5.65, 20.6, 49.5, matSteel, true);
      addSpanBox(-69.2, -38.0, 4.6, 5.65, 49.5, 49.8, matSteel, true);
      wb.addStaircase(-67.0, 0.0, 30.6, -67.0, 4.6, 20.6, 3.2, matStair);
      wb.addStaircase(-34.5, 0.0, 39.5, -34.5, 4.6, 49.6, 3.2, matStair);

      // Hangar Interior Regional Commuter Jet (CRJ-900) under heavy maintenance + workstands & overhead crane!
      if (termProps) {
        termProps.buildHangarRegionalJet(wb, art, termMats, -52.0, 36.0);
      } else {
        wb.addBox(-52.0, 1.75, 36.0, 4.0, 3.1, 16.0, matPlaneBody, true);
        wb.addBox(-52.0, 1.55, 34.0, 16.0, 0.45, 3.2, matPlaneWing, true);
      }
      wb.addBox(-62.0, 0.72, 44.0, 4.8, 1.44, 3.2, matCover, true);
      wb.addBox(-42.0, 0.72, 24.0, 4.2, 1.44, 2.8, matCover, true);

      // -----------------------------------------------------------------------
      // 9. TARMAC QUARANTINE SIGHTLINE BREAKERS & LIVING APRON VEHICLES
      // -----------------------------------------------------------------------
      // Two Open-Ended Emergency Quarantine Triage Shelters on the Tarmac
      const addTriageShelter = (tx, tz, yaw) => {
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const place = (lx, ly, lz, sx, sy, sz, m, col = true) =>
          wb.addRotBox(tx + lx * c + lz * s, ly, tz - lx * s + lz * c, sx, sy, sz, yaw, m, col);
        place(-3.4, 1.65, 0, 0.35, 3.3, 10.4, matTriage, true);
        place(3.4, 1.65, 0, 0.35, 3.3, 10.4, matTriage, true);
        place(0, 3.48, 0, 7.2, 0.36, 10.6, matTriage, true);
        place(0.8, 0.64, -1.8, 2.4, 1.28, 1.4, matCover, true);
        place(0.8, 0.64, 2.4, 2.4, 1.28, 1.4, matCover, true);
      };
      addTriageShelter(-34.0, -14.0, 0.18);  // NW Tarmac Triage (breaks ATC <-> Crash Atrium longshots!)
      addTriageShelter(-10.0, 40.0, -0.22);  // South Tarmac Triage (breaks Hangar <-> Departures longshots!)

      // Full Multi-Part Apron Vehicles (Jet-A Fuel Tanker, Baggage Tug Trains, Military Quarantine Humvee,
      // Mobile Boarding Airstairs, ATC Radar & Cab Craft, Apron Floodlights & Rooftop Mechanics!)
      if (termProps) {
        termProps.buildTarmacAndAtcProps(wb, art, termMats, atcX, atcZ, jMid);
      }

      // Concrete Jersey Quarantine Checkpoints & Cargo ULD Sightline Breakers
      const tarmacCover = [
        [4.0, 27.5, 5.4, 1.35, 2.0, 0.4, matCover],
        [33.5, 13.5, 4.2, 1.35, 2.8, -0.2, matCover],
        [-10.0, -24.0, 4.6, 1.35, 2.4, 0.15, matCover],
        [-48.0, -26.0, 4.8, 1.25, 1.8, 0.0, matQuarantine]
      ];
      for (const [cx, cz, sx, sy, sz, yaw, m] of tarmacCover) {
        wb.addRotBox(cx, sy * 0.5, cz, sx, sy, sz, yaw, m, true);
      }

      // -----------------------------------------------------------------------
      // 10. POST-APOCALYPTIC OVERGROWN FOLIAGE, NEON SIGNS, HIGH-VISIBILITY
      //     NIGHT LIGHTING POOLS, FALLING RAINSTORM & FLICKERING BALLAST UPDATER
      // -----------------------------------------------------------------------
      let nightDetails = null;
      if (termProps && typeof termProps.buildOvergrownAndNightDetails === 'function') {
        nightDetails = termProps.buildOvergrownAndNightDetails(wb, art, termMats);
      }

      // Strictly room-contained downward SpotLights (quadratic decay + tight cones => ZERO light/reflection bleed through walls or ceilings!)
      const flickerLights = [];
      if (T && wb.group && !wb.isPreview && typeof T.SpotLight === 'function') {
        const spotRig = [
          // [x, y, z, targetY, hex, intensity, distance, angleRad, flickerPhase]
          [32.0, 8.6, -27.0, 0.0, 0xff9a44, 42.0, 17.0, Math.PI * 0.32, 0],     // Crash Atrium breach warm amber pool
          [-34.0, 8.4, -45.0, 0.0, 0xa8dcff, 34.0, 15.5, Math.PI * 0.31, 1.2],  // Baggage Claim ceiling fluorescent (subtle flicker)
          [60.0, 8.4, -3.0, 0.0, 0xb4e4ff, 34.0, 15.5, Math.PI * 0.30, 3.7],    // Security Checkpoint fluorescent (subtle flicker)
          [60.0, 8.4, 38.0, 0.0, 0xffcc80, 36.0, 16.0, Math.PI * 0.31, 0],      // South Departures & Cafe warm amber pool
          [18.0, -0.55, -45.0, -4.2, 0x9ad8ff, 18.0, 8.5, Math.PI * 0.38, 0],   // Underground North Chute (aimed strictly down, zero bleed above y=0)
          [16.0, -0.55, -12.0, -4.2, 0xffba66, 18.0, 8.5, Math.PI * 0.38, 0],   // Underground Mid Cross-Cut (aimed strictly down)
          [-52.0, 10.8, 36.0, 0.0, 0xffd088, 52.0, 18.5, Math.PI * 0.32, 0],    // Hangar 04 overhead industrial bay (strictly inside hangar walls)
          [-58.0, 15.2, -12.0, 11.6, 0x5ce8d4, 14.0, 6.8, Math.PI * 0.32, 0],   // ATC Cab interior radar glow (strictly inside cab)
          [-6.0, 15.0, 8.0, 0.0, 0xffd292, 76.0, 25.0, Math.PI * 0.30, 0]       // Open Tarmac apron floodlight (stays cleanly outside all building walls)
        ];
        for (const [lx, ly, lz, ty, col, inten, dist, ang, fPhase] of spotRig) {
          const sl = new T.SpotLight(col, inten, dist, ang, 0.82, 2.0);
          sl.position.set(lx, ly, lz);
          sl.target.position.set(lx, ty, lz);
          wb.group.add(sl);
          wb.group.add(sl.target);
          if (fPhase > 0) flickerLights.push({ light: sl, base: inten, phase: fPhase });
        }
      }

      // Roof-aware 1-draw-call falling diagonal nighttime rainstorm (pours outdoors, on rooftops, & through skylights/breach; never rains through solid ceilings!)
      let rainPosAttr = null;
      let rainDrops = null;
      const isLowPerfTerm = Boolean(
        (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) ||
        (typeof isSoftwareGl !== 'undefined' && isSoftwareGl) ||
        (typeof window !== 'undefined' && window.__velocityGfxProfile && window.__velocityGfxProfile.resolved === 'low')
      );
      if (T && wb.group && !wb.isPreview) {
        const dropCount = isLowPerfTerm ? 160 : 460;
        const positions = new Float32Array(dropCount * 2 * 3);
        rainDrops = [];
        let rSeed = 73915;
        const rnd = () => {
          rSeed = (rSeed * 1664525 + 1013904223) >>> 0;
          return rSeed / 4294967296;
        };
        const getRainFloorY = (x, z) => {
          // Open skylights & airliner crash breach let storm rain pour straight into the concourse!
          if ((x > -58 && x < -42 && z > -48 && z < -42) ||
              (x > -28 && x < -12 && z > -48 && z < -42) ||
              (x > 54 && x < 64 && z > 8 && z < 22) ||
              (x > 18 && x < 46 && z > -36 && z < -24)) {
            return 0.0;
          }
          // Solid roof footprints stop rain cleanly at rooftop level
          if ((x > -76.5 && x < 80.5 && z > -59.5 && z < -30.5) ||
              (x > 40.5 && x < 80.5 && z > -31.5 && z < 59.5)) {
            return 9.65;
          }
          if (x > -74.5 && x < -29.5 && z > 19.5 && z < 52.5) {
            return 11.65;
          }
          if (x > -64.5 && x < -51.5 && z > -18.5 && z < -5.5) {
            return 16.15;
          }
          return 0.0;
        };
        for (let i = 0; i < dropCount; i++) {
          const rx = -84 + rnd() * 168;
          const rz = -64 + rnd() * 128;
          const minY = getRainFloorY(rx, rz);
          const spanY = minY > 0.5 ? 16.0 : 24.0;
          rainDrops.push({
            x: rx,
            z: rz,
            minY,
            spanY,
            phase: rnd(),
            speed: 1.05 + rnd() * 0.42, // ~25–35 m/s realistic storm rainfall
            len: 0.95 + rnd() * 0.70
          });
        }
        const rainGeo = new T.BufferGeometry();
        rainPosAttr = new T.BufferAttribute(positions, 3);
        if (typeof rainPosAttr.setUsage === 'function' && T.DynamicDrawUsage !== undefined) {
          rainPosAttr.setUsage(T.DynamicDrawUsage);
        }
        rainGeo.setAttribute('position', rainPosAttr);
        const rainMat = new T.LineBasicMaterial({
          color: 0xb2d6f8,
          transparent: true,
          opacity: 0.30,
          depthWrite: false
        });
        const rainMesh = new T.LineSegments(rainGeo, rainMat);
        rainMesh.frustumCulled = false;
        wb.group.add(rainMesh);
      }

      // Zero-allocation ambient storm rain, flickering fluorescent ballasts & pulsing red aviation beacons
      const flickerSigns = (nightDetails && nightDetails.flickerSigns) ? nightDetails.flickerSigns : [];
      const registerUpdater = typeof wb.addDynamicUpdater === 'function'
        ? wb.addDynamicUpdater
        : (typeof wb.addUpdater === 'function' ? wb.addUpdater : null);
      if (registerUpdater && !wb.isPreview) {
        let lastRainUploadT = -999;
        const rainMinStep = isLowPerfTerm ? 0.05 : 0.033;
        const updateTerminalAtmosphere = (tSec) => {
          if (rainPosAttr && rainDrops && Math.abs(tSec - lastRainUploadT) >= rainMinStep) {
            lastRainUploadT = tSec;
            const arr = rainPosAttr.array;
            const windX = 0.14;
            const windZ = 0.05;
            let ptr = 0;
            for (let i = 0; i < rainDrops.length; i++) {
              const d = rainDrops[i];
              const u = ((tSec * d.speed + d.phase) % 1 + 1) % 1;
              const dropDist = u * d.spanY;
              const yTop = d.minY + d.spanY - dropDist;
              const yBot = yTop - d.len < d.minY ? d.minY : yTop - d.len;
              const curLen = yTop - yBot;
              const xTop = d.x + dropDist * windX;
              const zTop = d.z + dropDist * windZ;
              arr[ptr++] = xTop;
              arr[ptr++] = yTop;
              arr[ptr++] = zTop;
              arr[ptr++] = xTop + curLen * windX;
              arr[ptr++] = yBot;
              arr[ptr++] = zTop + curLen * windZ;
            }
            rainPosAttr.needsUpdate = true;
          }
          // Authentic dying-ballast fluorescent stutter (calm steady periods with brief atmospheric dips)
          const cycle = (tSec * 1.15) % 6.0;
          let tubeLevel = 1.0;
          if (cycle > 4.65 && cycle < 5.35) {
            const pulse = Math.sin(tSec * 47.0) * Math.sin(tSec * 19.0);
            tubeLevel = pulse > 0.15 ? 0.28 : 0.92;
          }
          if (matFlickerLight && matFlickerLight.emissiveIntensity !== undefined) {
            matFlickerLight.emissiveIntensity = 1.85 * tubeLevel;
          }
          for (let i = 0; i < flickerLights.length; i++) {
            const fl = flickerLights[i];
            const c2 = ((tSec * 0.95 + fl.phase) % 7.5);
            let mult = 1.0;
            if (c2 > 6.4 && c2 < 7.0) {
              mult = Math.sin(tSec * 38.0 + fl.phase) > 0.25 ? 0.58 : 0.96;
            }
            fl.light.intensity = fl.base * mult;
          }
          for (let i = 0; i < flickerSigns.length; i++) {
            const fs = flickerSigns[i];
            const c3 = ((tSec * 0.72 + fs.phase) % 9.0);
            let sMult = 1.0;
            if (c3 > 8.15 && c3 < 8.65) {
              sMult = Math.sin(tSec * 42.0 + fs.phase) > 0.2 ? 0.48 : 1.0;
            }
            if (fs.mat && fs.mat.emissiveIntensity !== undefined) {
              fs.mat.emissiveIntensity = fs.base * sMult;
            }
          }
          // Smooth aviation red obstruction beacon pulse (ATC spire, airliner tail & wingtip)
          if (matBeaconRed && matBeaconRed.emissiveIntensity !== undefined) {
            const bPulse = 0.5 + 0.5 * Math.sin(tSec * 3.4);
            matBeaconRed.emissiveIntensity = 0.85 + bPulse * bPulse * 2.35;
          }
        };
        updateTerminalAtmosphere(0);
        registerUpdater(updateTerminalAtmosphere);
      }
    }

    // Team Alpha (South-East Departures Hall & South Tarmac) vs Team Bravo (North-West Baggage Claim & ATC Plaza)
    // Primary opposing spawns [0]: (+62, +52) vs (-62, -50) => 160.6m apart (>= 90m scale requirement!)
    const teamASpawns = [
      { x: 62, y: 0.1, z: 52, yaw: Math.PI },
      { x: 52, y: 0.1, z: 52, yaw: Math.PI },
      { x: 69, y: 0.1, z: 50, yaw: Math.PI },
      { x: 50, y: 0.1, z: 46, yaw: Math.PI * 0.75 },
      { x: 66, y: 0.1, z: 44, yaw: Math.PI },
      { x: 58, y: 5.1, z: 52, yaw: Math.PI },
      { x: 30, y: 0.1, z: 52, yaw: Math.PI * 0.85 },
      { x: 14, y: 0.1, z: 53, yaw: Math.PI },
      { x: -2, y: 0.1, z: 53, yaw: Math.PI },
      { x: -18, y: 0.1, z: 52, yaw: Math.PI },
      { x: 36, y: 0.1, z: 42, yaw: Math.PI * 0.75 },
      { x: 47, y: 5.1, z: 46, yaw: Math.PI * 0.75 }
    ];
    const teamBSpawns = [
      { x: -62, y: 0.1, z: -50, yaw: 0 },
      { x: -46, y: 0.1, z: -54, yaw: 0 },
      { x: -72, y: 0.1, z: -54, yaw: -Math.PI * 0.25 },
      { x: -38, y: 0.1, z: -53, yaw: 0 },
      { x: -24, y: 0.1, z: -54, yaw: 0 },
      { x: -56, y: 5.1, z: -54, yaw: 0 },
      { x: -72, y: 0.1, z: -26, yaw: -Math.PI * 0.35 },
      { x: -68, y: 0.1, z: -12, yaw: -Math.PI * 0.5 },
      { x: -46, y: 0.1, z: -20, yaw: -Math.PI * 0.25 },
      { x: -72, y: 0.1, z: 4, yaw: -Math.PI * 0.5 },
      { x: -62, y: 0.1, z: -36, yaw: 0 },
      { x: -34, y: 5.1, z: -54, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -50, y: 0.1, z: 36, yaw: -Math.PI * 0.5 },    // Hangar interior
      { x: -58, y: 11.1, z: -16, yaw: -Math.PI * 0.25 },// ATC Observation Cab
      { x: 20, y: 1.8, z: -11, yaw: Math.PI * 0.75 },   // Crashed Airliner Mid-Cabin
      { x: 58, y: 0.1, z: -16, yaw: Math.PI },          // Crash Atrium / Security North
      { x: 58, y: 5.1, z: 4, yaw: Math.PI * 0.5 },      // East Mezzanine Overlook
      { x: -16, y: -4.4, z: -20, yaw: 0 },              // Underground Baggage Sorting Tunnel
      { x: -4, y: 0.1, z: -36, yaw: 0 },                // Baggage Claim East
      { x: 0, y: 10.1, z: -46, yaw: 0 },                // Terminal Walkable Roof North
      { x: 56, y: 10.1, z: 18, yaw: Math.PI * 0.5 },    // Terminal Walkable Roof East
      { x: -18, y: 0.1, z: 40, yaw: Math.PI }           // South Tarmac Triage
    ];

    // Multi-tier connected Bot Navigation Graph spanning Tier -1 Tunnel, Tier 0 Concourse/Tarmac/Hangar/Cabin,
    // Tier +1 Mezzanine & Jetway, Tier +2 Walkable Roof & Playable ATC Tower!
    const botNodes = [
      // Tier -1 Underground Baggage Sorting Tunnel
      { x: -16, y: -4.4, z: -45 }, { x: 20, y: -4.4, z: -45 }, { x: 57, y: -4.4, z: -45 },
      { x: -16, y: -4.4, z: -12 }, { x: 20, y: -4.4, z: -12 }, { x: 57, y: -4.4, z: -12 },
      { x: -16, y: -4.4, z: 21 },  { x: 57, y: -4.4, z: 4 },
      // Tier 0 Baggage Claim, Crash Atrium, Security Checkpoint & Departures
      { x: -54, y: 0.1, z: -38 }, { x: -16, y: 0.1, z: -38 }, { x: 28, y: 0.1, z: -42 },
      { x: 58, y: 0.1, z: -26 },  { x: 52, y: 0.1, z: -3 },   { x: 64, y: 0.1, z: -3 },
      { x: 58, y: 0.1, z: 28 },   { x: 58, y: 0.1, z: 48 },
      // Tier 0 Outdoor Tarmac, Crashed Airliner Cabin & Maintenance Hangar
      { x: -58, y: 0.1, z: -24 }, { x: -34, y: 0.1, z: -4 },  { x: -52, y: 0.1, z: 26 },
      { x: -52, y: 0.1, z: 44 },  { x: -22, y: 0.1, z: 36 },  { x: 8, y: 0.1, z: 34 },
      { x: 20, y: 1.8, z: -11 },  { x: 34, y: 1.8, z: -25 },
      // Tier +1 Upper Mezzanine & ATC Observation Cab
      { x: -46, y: 5.1, z: -54 }, { x: 47, y: 5.1, z: 12 },   { x: 72, y: 5.1, z: -12 },
      { x: -58, y: 11.1, z: -12 },
      // Tier +2 Walkable Terminal Rooftop
      { x: -24, y: 10.1, z: -44 }, { x: 56, y: 10.1, z: 16 }
    ];

    const radarZones = [
      { x: -19, z: -46, w: 122, d: 28, color: 'rgba(196, 204, 212, 0.36)' }, // North Wing: Baggage Claim
      { x: 61, z: 0, w: 38, d: 120, color: 'rgba(196, 204, 212, 0.36)' },    // East Wing: Security & Departures
      { x: 20, z: -11, w: 46, d: 16, color: 'rgba(226, 232, 240, 0.56)' },   // Crashed Airliner Centerpiece
      { x: -53, z: 36, w: 46, d: 40, color: 'rgba(47, 111, 128, 0.44)' },    // Maintenance Hangar
      { x: -58, z: -12, w: 16, d: 16, color: 'rgba(196, 145, 56, 0.52)' },   // Playable ATC Tower
      { x: 20, z: -12, w: 78, d: 10, color: 'rgba(229, 169, 40, 0.28)' }     // Underground Sorting Tunnel
    ];

    return {
      id: 'arena_terminal', theme: 'terminal', isArena: true, course: null,
      bound: 86, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -80, maxX: 80, minZ: -60, maxZ: 60 },
      previewWaypoints: [[-66, 28, 48], [66, 28, 48], [66, 28, -48], [-66, 26, -48]]
    };
  }

  // =========================================================================
  // MAP 7: SUMMIT (arena_summit) — 200m x 140m Terraced Alpine Ski Resort & Brutalist Radar Ridge (Graybox)
  //   - 3 Terraced Elevation Tiers (0.0m -> 5.4m -> 10.8m) linked by gentle 10.2° walkable ski slopes
  //   - Requisitioned 2-Story Alpine Ski Lodge + Cantilevered Glass Skybridge + Brutalist Radar Command Bunker
  //   - Massive Playable Summit Parabolic Radar Dish + 2 Secondary Radar Arrays
  //   - Multi-Branch Subterranean Arched Concrete Snow-Tunnel Network & Heated Maintenance Bay / Locker Rooms
  //   - Twin Dual-Lane Live Moving Cliffside Gondola Cable Cars + West & South Fatal Cliffs with Catch Ledges
  //   - Symmetrical East-West 5v5 TDM Spawns · Zero Artificial Wallrun Billboards
  // =========================================================================
  function buildArenaSummit(opts) {
    const wb = getBuilder(opts, 'summit');
    const art = getArt();

    // Deterministic 22.0s smoothstep dual-lane cliffside cable car cycle (auto-synced across multiplayer!)
    const GONDOLA_CYCLE_SEC = 22.0;
    const GONDOLA_Z_TOP = 7.5;
    const GONDOLA_Y_TOP = 5.4;
    const GONDOLA_Z_BOT = 56.0;
    const GONDOLA_Y_BOT = 0.0;

    function smooth01(u) {
      const c = u <= 0 ? 0 : (u >= 1 ? 1 : u);
      return c * c * (3 - 2 * c);
    }

    function sampleGondolaPose(tSec, phaseOffset) {
      const raw = (Number.isFinite(tSec) ? tSec : 0) + (phaseOffset || 0) * GONDOLA_CYCLE_SEC;
      const t = ((raw % GONDOLA_CYCLE_SEC) + GONDOLA_CYCLE_SEC) % GONDOLA_CYCLE_SEC;
      if (t < 3.2) return { y: GONDOLA_Y_TOP, z: GONDOLA_Z_TOP, phase: 'top_wait' };
      if (t < 11.0) {
        const s = smooth01((t - 3.2) / 7.8);
        return {
          y: GONDOLA_Y_TOP + (GONDOLA_Y_BOT - GONDOLA_Y_TOP) * s,
          z: GONDOLA_Z_TOP + (GONDOLA_Z_BOT - GONDOLA_Z_TOP) * s,
          phase: 'descending'
        };
      }
      if (t < 14.2) return { y: GONDOLA_Y_BOT, z: GONDOLA_Z_BOT, phase: 'bot_wait' };
      const s = smooth01((t - 14.2) / 7.8);
      return {
        y: GONDOLA_Y_BOT + (GONDOLA_Y_TOP - GONDOLA_Y_BOT) * s,
        z: GONDOLA_Z_BOT + (GONDOLA_Z_TOP - GONDOLA_Z_BOT) * s,
        phase: 'ascending'
      };
    }

    if (wb && art) {
      const T = typeof THREE !== 'undefined' ? THREE : null;

      // Directional Split-Sunset Alpenglow Sky Dome:
      // South (+Z, Ski Lodge & Skybridge) glows with warm golden sunset; North (-Z, Radar Base) settles into starry alpine twilight!
      art.addSkyDome(wb.group, { splitSunset: true });

      // Phase 2 Weathered Alpine PBR Palette (zero devgrid/devwallrun; matte-satin roughness avoids harsh reflection bleed!)
      // Spatial elevation snow tinting reinforces warm golden sunset on Tier 1 -> lavender mid slopes -> cool twilight on Tier 3!
      const matSnowWarm = art.getMat('groomed_snow', 0xf2dfd0, { accentHex: 0xdfb8a2, roughness: 0.88, tileSize: 8 });
      const matSnowMid = art.getMat('groomed_snow', 0xd8dce8, { accentHex: 0xb6bfd4, roughness: 0.88, tileSize: 8 });
      const matSnowDusk = art.getMat('groomed_snow', 0xa6bad2, { accentHex: 0x7e94b4, roughness: 0.86, tileSize: 8 });
      const matConcrete = art.getMat('brutalist_frost', 0x5c6876, { accentHex: 0x38424e, roughness: 0.86, tileSize: 5 });
      const matConcreteDusk = art.getMat('brutalist_frost', 0x465260, { accentHex: 0x2c3642, roughness: 0.86, tileSize: 5 });
      const matLodge = art.getMat('alpine_larch', 0xb68252, { accentHex: 0x764e2c, roughness: 0.82, tileSize: 4 });
      const matTunnel = art.getMat('tunnel_vault', 0x4b5968, { accentHex: 0xdc7232, roughness: 0.84, tileSize: 5 });
      const matTunnelFloor = art.getMat('concrete', 0x444e5a, { accentHex: 0x2a323c, roughness: 0.84, tileSize: 5 });
      const matRoof = art.getMat('grate', 0x394452, { accentHex: 0x58687a, roughness: 0.78, metalness: 0.28, tileSize: 3 });
      const matSteel = art.getMat('corrugated', 0x3a4654, { accentHex: 0x5d6e80, roughness: 0.68, metalness: 0.36, tileSize: 3 });
      const matOrange = art.getMat('corrugated', 0xdc5c26, { accentHex: 0xf48c42, roughness: 0.68, metalness: 0.16, tileSize: 3 });
      const matGlass = art.getMat('solid', 0x76c2dc, { roughness: 0.22, metalness: 0.16, opacity: 0.46 });
      const matRock = art.getMat('alpine_rock', 0x444e5c, { accentHex: 0xc2d0de, roughness: 0.94, tileSize: 10 });
      const matPine = art.getMat('moss_foliage', 0x26483a, { accentHex: 0x3c6452, roughness: 0.92, tileSize: 4 });
      const matFarMountain = art.getMat('solid', 0x3d4964, { roughness: 0.96 });
      const matFarPeakSun = art.getMat('solid', 0x7c5c66, { roughness: 0.96 });
      const matTunnelLight = art.getMat('solid', 0xe6f4ff, { roughness: 0.24, emissive: 0xb6e0ff, emissiveIntensity: 1.8 });
      const matWarmGlow = art.getMat('solid', 0xffd28a, { roughness: 0.26, emissive: 0xff9e3d, emissiveIntensity: 1.75 });
      const matHoloGlow = art.getMat('solid', 0x62d8f8, { roughness: 0.22, emissive: 0x38b6e6, emissiveIntensity: 1.55 });
      const matBeaconRed = art.getMat('solid', 0xff3b2c, { roughness: 0.24, emissive: 0xff2416, emissiveIntensity: 2.1 });

      const summitMats = {
        snow: matSnowMid,
        snowWarm: matSnowWarm,
        snowDusk: matSnowDusk,
        concrete: matConcrete,
        concreteDusk: matConcreteDusk,
        lodge: matLodge,
        tunnelArch: matTunnel,
        roof: matRoof,
        steel: matSteel,
        orange: matOrange,
        glass: matGlass,
        rock: matRock,
        pine: matPine,
        farMountain: matFarMountain,
        farPeakSun: matFarPeakSun,
        tunnelLight: matTunnelLight,
        warmGlow: matWarmGlow,
        holoGlow: matHoloGlow,
        beaconRed: matBeaconRed
      };

      const sProps = typeof SummitProps !== 'undefined'
        ? SummitProps
        : (typeof require === 'function' ? require('./summitProps.js') : null);

      const addSpanBox = (x0, x1, y0, y1, z0, z1, mat, col = true) =>
        wb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, x1 - x0, y1 - y0, z1 - z0, mat, col);

      // -----------------------------------------------------------------------
      // 1. THREE TERRACED ELEVATION TIERS (y = 0.0m, 5.4m, 10.8m) + 10.2° SKI SLOPES
      //    Warm golden sunset snow on Tier 1 -> alpenglow transition Tier 2 -> dusk twilight snow on Tier 3!
      // -----------------------------------------------------------------------
      // TIER 1 — South Alpine Ski Lodge Plaza (y = 0.0m, z: +48..+70, x: -100..+100) — Soft Golden Sunset!
      addSpanBox(-100, 100, -0.8, 0.0, 48, 70, matSnowWarm, true);

      // TIER 2 — Mid Fortified Resort, Gondola & Observation Terrace (y = 5.4m, z: -6..+18) — Sunset-to-Dusk Transition!
      // Explicit stair cutouts down to Heated Subterranean Maintenance Bay at x: [-21,-15] & [+15,+21], z: [+4,+15]
      addSpanBox(-100, 100, 4.6, 5.4, -6, 4, matSnowMid, true);
      addSpanBox(-100, -21, 4.6, 5.4, 4, 15, matSnowMid, true);
      addSpanBox(-15, 15, 4.6, 5.4, 4, 15, matSnowMid, true);
      addSpanBox(21, 100, 4.6, 5.4, 4, 15, matSnowMid, true);
      addSpanBox(-100, 100, 4.6, 5.4, 15, 18, matSnowMid, true);
      // Protective waist-high safety railings around the 2 Tier 2 Maintenance Bay stair cutouts (open North at z = 4!)
      for (const sx of [-18, 18]) {
        wb.addBox(sx - 3.15, 5.4 + 0.56, 9.5, 0.26, 1.12, 11.0, matOrange, true);
        wb.addBox(sx + 3.15, 5.4 + 0.56, 9.5, 0.26, 1.12, 11.0, matOrange, true);
        wb.addBox(sx, 5.4 + 0.56, 15.15, 6.56, 1.12, 0.26, matOrange, true);
      }

      // TIER 3 — Upper Brutalist Radar Ridge Plateau (y = 10.8m, z: -70..-36) — Deep Twilight Dusk!
      // Explicit cutouts for Bunker Basement Stairs (x: ±18, z: -56..-44) & Flank Tunnel Stairs (x: ±64, z: -56..-42)
      addSpanBox(-100, 100, 10.0, 10.8, -70, -56, matSnowDusk, true);
      addSpanBox(-100, -68, 10.0, 10.8, -56, -42, matSnowDusk, true);
      addSpanBox(-60, -21, 10.0, 10.8, -56, -42, matSnowDusk, true);
      addSpanBox(-15, 15, 10.0, 10.8, -56, -42, matSnowDusk, true);
      addSpanBox(21, 60, 10.0, 10.8, -56, -42, matSnowDusk, true);
      addSpanBox(68, 100, 10.0, 10.8, -56, -42, matSnowDusk, true);
      addSpanBox(-21, -15, 10.0, 10.8, -44, -42, matSnowDusk, true);
      addSpanBox(15, 21, 10.0, 10.8, -44, -42, matSnowDusk, true);
      addSpanBox(-100, 100, 10.0, 10.8, -42, -36, matSnowDusk, true);
      // Protective concrete/orange curb rails flanking the 2 exterior Flank Tunnel exits (open North at z = -56!)
      for (const fx of [-64, 64]) {
        wb.addBox(fx - 4.15, 10.8 + 0.56, -49.0, 0.28, 1.12, 14.0, matOrange, true);
        wb.addBox(fx + 4.15, 10.8 + 0.56, -49.0, 0.28, 1.12, 14.0, matOrange, true);
        wb.addBox(fx, 10.8 + 0.56, -41.85, 8.58, 1.12, 0.28, matOrange, true);
      }

      // LOWER GENTLE 10.2° WALKABLE SKI SLOPE (z: +18 [y=5.4] -> +48 [y=0.0], 30m run, normal.y = 0.984!)
      // Split cleanly around TWO 8m-wide recessed Arched Concrete Snow-Tunnel Approaches at x: [-32,-24] & [+24,+32]
      // Trimmed 0.45m from tunnel cut walls so sloped concrete retaining wingwalls butt flush with ZERO gaps or Z-fighting!
      wb.addRamp([-66.225, 5.4, 18], [-66.225, 0.0, 48], 67.55, matSnowMid, 0.85); // West Ski Run (x: -100..-32.45)
      wb.addRamp([0, 5.4, 18], [0, 0.0, 48], 47.10, matSnowMid, 0.85);             // Center Ski Bowl (x: -23.55..+23.55)
      wb.addRamp([66.225, 5.4, 18], [66.225, 0.0, 48], 67.55, matSnowMid, 0.85);   // East Ski Run (x: +32.45..+100)
      // Ski Overpass Bridges smoothly carrying the upper edge of the slope (z: 18..26) over the lower tunnel mouths!
      wb.addRamp([-28, 5.4, 18], [-28, 3.96, 26], 8.0, matConcrete, 0.45);
      wb.addRamp([28, 5.4, 18], [28, 3.96, 26], 8.0, matConcrete, 0.45);
      // Level tunnel approach floors & FULL-LENGTH continuous sloped concrete retaining wingwalls (z: 18..48 — zero missing slope walls!)
      for (const tx of [-28, 28]) {
        addSpanBox(tx - 4.0, tx + 4.0, -0.8, 0.0, 18, 48, matSnowWarm, true);
        // Vertical portal piers sealing z = 18.0..19.3 cleanly against Tier 2 & Maintenance Bay
        addSpanBox(tx - 4.45, tx - 4.0, 0.0, 5.55, 18.0, 19.3, matConcrete, true);
        addSpanBox(tx + 4.0, tx + 4.45, 0.0, 5.55, 18.0, 19.3, matConcrete, true);
        // Continuous sloped concrete retaining wingwalls tracking the 10.2° ski slope all the way to z = 48!
        wb.addRamp([tx - 4.225, 5.45, 19.3], [tx - 4.225, 0.28, 48.0], 0.43, matConcrete, 5.5);
        wb.addRamp([tx + 4.225, 5.45, 19.3], [tx + 4.225, 0.28, 48.0], 0.43, matConcrete, 5.5);
      }

      // UPPER GENTLE 10.2° WALKABLE SKI SLOPE (z: -36 [y=10.8] -> -6 [y=5.4], 30m run, normal.y = 0.984!)
      wb.addRamp([-66.225, 10.8, -36], [-66.225, 5.4, -6], 67.55, matSnowDusk, 0.85); // Upper West Ski Run
      wb.addRamp([0, 10.8, -36], [0, 5.4, -6], 47.10, matSnowDusk, 0.85);             // Upper Center Summit Bowl
      wb.addRamp([66.225, 10.8, -36], [66.225, 5.4, -6], 67.55, matSnowDusk, 0.85);   // Upper East Ski Run
      // Upper Ski Overpass Bridges spanning cleanly over the two Tier 2->3 Arched Snow-Tunnel Mouths (z: -36..-28)
      wb.addRamp([-28, 10.8, -36], [-28, 9.36, -28], 8.0, matConcreteDusk, 0.45);
      wb.addRamp([28, 10.8, -36], [28, 9.36, -28], 8.0, matConcreteDusk, 0.45);
      for (const tx of [-28, 28]) {
        addSpanBox(tx - 4.0, tx + 4.0, 4.6, 5.4, -36, -6, matSnowMid, true);
        // Vertical portal piers sealing z = -36.0..-34.7 cleanly against Tier 3 & Upper Tunnel Spine
        addSpanBox(tx - 4.45, tx - 4.0, 5.4, 10.95, -36.0, -34.7, matConcreteDusk, true);
        addSpanBox(tx + 4.0, tx + 4.45, 5.4, 10.95, -36.0, -34.7, matConcreteDusk, true);
        // Continuous sloped concrete retaining wingwalls tracking the Upper 10.2° ski slope all the way to z = -6!
        wb.addRamp([tx - 4.225, 10.85, -34.7], [tx - 4.225, 5.68, -6.0], 0.43, matConcreteDusk, 5.5);
        wb.addRamp([tx + 4.225, 10.85, -34.7], [tx + 4.225, 5.68, -6.0], 0.43, matConcreteDusk, 5.5);
      }

      // -----------------------------------------------------------------------
      // 2. FULLY INTERCONNECTED SUBTERRANEAN ARCHED SNOW-TUNNEL & MAINTENANCE BAY NETWORK
      //    All lower, lateral, rising, and upper tunnels connect into one continuous underground web!
      // -----------------------------------------------------------------------
      // 2A. HEATED SUBTERRANEAN MAINTENANCE BAY & LOCKER ROOMS (Directly beneath Tier 2: x: -32..+32, z: -6..+18, y: 0.0)
      addSpanBox(-32, 32, -0.8, 0.0, -6, 18, matTunnelFloor, true);
      // West & East retaining bulkhead walls split cleanly around wide 8m Lateral Tunnel Portals (z: 2.0..10.0)!
      addSpanBox(-32.8, -32.0, 0.0, 4.6, -6.0, 2.0, matTunnel, true);
      addSpanBox(-32.8, -32.0, 0.0, 4.6, 10.0, 18.0, matTunnel, true);
      addSpanBox(32.0, 32.8, 0.0, 4.6, -6.0, 2.0, matTunnel, true);
      addSpanBox(32.0, 32.8, 0.0, 4.6, 10.0, 18.0, matTunnel, true);
      // South retaining wall with TWO wide 8m arched snow-tunnel mouths at x = -28 & x = +28
      addSpanBox(-24, 24, 0.0, 4.6, 17.3, 18.0, matTunnel, true);
      // North retaining wall with wide 9m central arched snow-tunnel portal climbing up to Tier 2/3 Tunnel Spine!
      addSpanBox(-32, -4.5, 0.0, 4.6, -6.0, -5.3, matTunnel, true);
      addSpanBox(4.5, 32, 0.0, 4.6, -6.0, -5.3, matTunnel, true);
      // Twin interior stairs rising cleanly through Tier 2 cutouts onto the Mid Resort Courtyard (y = 0.0 -> 5.4)
      wb.addStaircase(-18, 0.0, 14.8, -18, 5.4, 4.2, 4.4, matSteel);
      wb.addStaircase(18, 0.0, 14.8, 18, 5.4, 4.2, 4.4, matSteel);

      // 2B. THREE FULLY ENCLOSED 10.2° RISING ARCHED SNOW TUNNELS (Center x=0 + West x=-56 + East x=+56!)
      // Center Rising Tunnel (x: -4.5..+4.5, z: -6 [y=0.0] -> -36 [y=5.4], walls sealed flush to Upper Slope underside!)
      wb.addRamp([0, 5.4, -36], [0, 0.0, -6], 9.0, matSnowMid, 0.65);
      wb.addRamp([-4.88, 10.05, -36], [-4.88, 4.65, -6], 0.68, matTunnel, 5.5);
      wb.addRamp([4.88, 10.05, -36], [4.88, 4.65, -6], 0.68, matTunnel, 5.5);
      // Vertical entry jamb collars sealing the bottom-south corners cleanly into the Maintenance Bay wall
      addSpanBox(-5.22, -4.54, 0.0, 4.6, -7.2, -6.0, matTunnel, true);
      addSpanBox(4.54, 5.22, 0.0, 4.6, -7.2, -6.0, matTunnel, true);

      // West & East Lateral Sub-Mountain Tunnels (Maintenance Bay x=±32 -> x=±56 at y=0.0, then rising to Upper Spine!)
      // West Lateral Branch (x: -59.8..-32.0, z: 2.0..10.0, y: 0.0..4.6) + NW Elbow (x: -59.8..-52.2, z: -6.0..2.0)
      addSpanBox(-59.8, -32.0, -0.8, 0.0, 2.0, 10.0, matTunnelFloor, true);
      addSpanBox(-59.8, -52.2, -0.8, 0.0, -6.0, 2.0, matTunnelFloor, true);
      addSpanBox(-59.8, -32.8, 0.0, 4.6, 10.0, 10.7, matTunnel, true);     // South wall
      addSpanBox(-52.2, -32.8, 0.0, 4.6, 1.3, 2.0, matTunnel, true);       // North wall (leaves NW elbow open!)
      addSpanBox(-60.5, -59.8, 0.0, 4.6, -6.0, 10.7, matTunnel, true);     // West outer wall
      addSpanBox(-52.2, -51.5, 0.0, 4.6, -6.0, 1.3, matTunnel, true);      // Elbow East wall
      // West Rising Flank Snow Tunnel (x: -59.8..-52.2, z: -6 [y=0.0] -> -36 [y=5.4] straight into Upper Spine!)
      wb.addRamp([-56.0, 5.4, -36], [-56.0, 0.0, -6], 7.6, matSnowMid, 0.65);
      wb.addRamp([-60.15, 10.05, -36], [-60.15, 4.65, -6], 0.68, matTunnel, 5.5);
      wb.addRamp([-51.85, 10.05, -36], [-51.85, 4.65, -6], 0.68, matTunnel, 5.5);
      addSpanBox(-60.49, -59.81, 0.0, 4.6, -7.2, -6.0, matTunnel, true);
      addSpanBox(-52.19, -51.51, 0.0, 4.6, -7.2, -6.0, matTunnel, true);

      // East Lateral Branch (x: +32.0..+59.8, z: 2.0..10.0, y: 0.0..4.6) + NE Elbow (x: +52.2..+59.8, z: -6.0..2.0)
      addSpanBox(32.0, 59.8, -0.8, 0.0, 2.0, 10.0, matTunnelFloor, true);
      addSpanBox(52.2, 59.8, -0.8, 0.0, -6.0, 2.0, matTunnelFloor, true);
      addSpanBox(32.8, 59.8, 0.0, 4.6, 10.0, 10.7, matTunnel, true);       // South wall
      addSpanBox(32.8, 52.2, 0.0, 4.6, 1.3, 2.0, matTunnel, true);         // North wall (leaves NE elbow open!)
      addSpanBox(59.8, 60.5, 0.0, 4.6, -6.0, 10.7, matTunnel, true);       // East outer wall
      addSpanBox(51.5, 52.2, 0.0, 4.6, -6.0, 1.3, matTunnel, true);        // Elbow West wall
      // East Rising Flank Snow Tunnel (x: +52.2..+59.8, z: -6 [y=0.0] -> -36 [y=5.4] straight into Upper Spine!)
      wb.addRamp([56.0, 5.4, -36], [56.0, 0.0, -6], 7.6, matSnowMid, 0.65);
      wb.addRamp([51.85, 10.05, -36], [51.85, 4.65, -6], 0.68, matTunnel, 5.5);
      wb.addRamp([60.15, 10.05, -36], [60.15, 4.65, -6], 0.68, matTunnel, 5.5);
      addSpanBox(51.51, 52.19, 0.0, 4.6, -7.2, -6.0, matTunnel, true);
      addSpanBox(59.81, 60.49, 0.0, 4.6, -7.2, -6.0, matTunnel, true);

      // 2C. UPPER SUB-MOUNTAIN ARCHED SNOW-TUNNEL SPINE (Directly beneath Tier 3: x: -68..+68, z: -56..-36, y: 5.4)
      addSpanBox(-68, 68, 4.6, 5.4, -56, -36, matSnowDusk, true);
      // North & end subterranean retaining walls enclosing the Upper Tunnel Spine
      addSpanBox(-68, 68, 5.4, 10.0, -56.7, -56.0, matTunnel, true);
      addSpanBox(-68.7, -68.0, 5.4, 10.0, -56, -36, matTunnel, true);
      addSpanBox(68.0, 68.7, 5.4, 10.0, -56, -36, matTunnel, true);
      // South wall of Upper Tunnel Spine with FIVE interconnected portals (x = -56, -28, 0, +28, +56!)
      addSpanBox(-68.0, -59.8, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      addSpanBox(-52.2, -32.0, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      addSpanBox(-24.0, -4.5, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      addSpanBox(4.5, 24.0, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      addSpanBox(32.0, 52.2, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      addSpanBox(59.8, 68.0, 5.4, 10.0, -36.7, -36.0, matTunnel, true);
      // 4 Clean Stairwells ascending from Upper Snow Tunnel (y = 5.4) up through Tier 3 cutouts (y = 10.8):
      wb.addStaircase(-18, 5.4, -44.2, -18, 10.8, -55.4, 4.4, matSteel); // Bunker West Basement Stair
      wb.addStaircase(18, 5.4, -44.2, 18, 10.8, -55.4, 4.4, matSteel);   // Bunker East Basement Stair
      wb.addStaircase(-64, 5.4, -42.4, -64, 10.8, -55.4, 5.2, matSteel); // West Secondary Radar Flank Stair
      wb.addStaircase(64, 5.4, -42.4, 64, 10.8, -55.4, 5.2, matSteel);   // East Secondary Radar Flank Stair

      // Ribbed concrete barrel-vault arches, overhead LED rails & vent ducts inside EVERY snow-tunnel branch!
      if (sProps && typeof sProps.buildArchedTunnelRibs === 'function') {
        sProps.buildArchedTunnelRibs(wb, summitMats, [
          { x0: -28, y0: 0.0, z0: 18.0, x1: -28, y1: 0.0, z1: 26.0, width: 7.4, height: 4.3, ribSpacing: 3.8 },
          { x0: 28, y0: 0.0, z0: 18.0, x1: 28, y1: 0.0, z1: 26.0, width: 7.4, height: 4.3, ribSpacing: 3.8 },
          { x0: -32, y0: 0.0, z0: 6.0, x1: -56, y1: 0.0, z1: 6.0, width: 7.4, height: 4.3, ribSpacing: 4.8 },
          { x0: 32, y0: 0.0, z0: 6.0, x1: 56, y1: 0.0, z1: 6.0, width: 7.4, height: 4.3, ribSpacing: 4.8 },
          { x0: -56, y0: 0.0, z0: -6.0, x1: -56, y1: 5.4, z1: -36.0, width: 7.2, height: 4.3, ribSpacing: 5.0 },
          { x0: 0, y0: 0.0, z0: -6.0, x1: 0, y1: 5.4, z1: -36.0, width: 8.4, height: 4.4, ribSpacing: 5.0 },
          { x0: 56, y0: 0.0, z0: -6.0, x1: 56, y1: 5.4, z1: -36.0, width: 7.2, height: 4.3, ribSpacing: 5.0 },
          { x0: -28, y0: 5.4, z0: -36.0, x1: -28, y1: 5.4, z1: -28.0, width: 7.4, height: 4.3, ribSpacing: 3.8 },
          { x0: 28, y0: 5.4, z0: -36.0, x1: 28, y1: 5.4, z1: -28.0, width: 7.4, height: 4.3, ribSpacing: 3.8 },
          { x0: -58, y0: 5.4, z0: -40.5, x1: 58, y1: 5.4, z1: -40.5, width: 7.4, height: 4.3, ribSpacing: 6.4 }
        ]);
      }

      // -----------------------------------------------------------------------
      // 3. ALL 5 INDOOR CQB STRUCTURES (Walkable Stepped Terraces & Bunker Roofs!)
      // -----------------------------------------------------------------------
      // 3A. TWO-STORY ALPINE SKI LODGE ATRIUM WITH BALCONIES (Tier 1 South: x: -32..+32, z: +49..+69, y: 0..9.2)
      wb.addBuilding(0, 0.0, 59.0, 64, 9.2, 20, {
        wallMat: matLodge, floorMat: matLodge, roofMat: matRoof, trimMat: matOrange,
        floor: false, roof: true, parapetH: 1.05,
        parapetGaps: [{ side: 'W', offset: 0, width: 5.6 }, { side: 'E', offset: 0, width: 5.6 }],
        doors: [
          { side: 'N', offset: 0, width: 7.0, height: 4.2 },
          { side: 'N', offset: -20, width: 5.4, height: 4.0 },
          { side: 'N', offset: 20, width: 5.4, height: 4.0 },
          { side: 'W', offset: 0, width: 5.2, height: 4.0 },
          { side: 'E', offset: 0, width: 5.2, height: 4.0 },
          { side: 'S', offset: 0, width: 6.2, height: 8.0 } // Opens floor 1 + floor 2 straight onto Cantilevered Glass Skybridge!
        ],
        windows: [
          { side: 'N', offset: -10, width: 6.4, sillH: 1.2, headH: 7.6 },
          { side: 'N', offset: 10, width: 6.4, sillH: 1.2, headH: 7.6 },
          { side: 'S', offset: -16, width: 8.6, sillH: 1.2, headH: 7.6 },
          { side: 'S', offset: 16, width: 8.6, sillH: 1.2, headH: 7.6 }
        ]
      });
      // Non-overlapping 2nd-floor Interior Lodge Mezzanine Balconies (y = 4.6m, open central atrium + explicit stair cutouts!)
      addSpanBox(-31.2, 31.2, 4.15, 4.6, 49.8, 54.0, matLodge, true); // North balcony bridge
      addSpanBox(-31.2, 31.2, 4.15, 4.6, 64.0, 68.2, matLodge, true); // South balcony -> Cantilevered Glass Skybridge!
      addSpanBox(-31.2, -28.0, 4.15, 4.6, 54.0, 64.0, matLodge, true); // West balcony flank
      addSpanBox(28.0, 31.2, 4.15, 4.6, 54.0, 64.0, matLodge, true);   // East balcony flank
      // Glass balcony railings overlooking central atrium
      wb.addBox(0, 4.6 + 0.54, 54.08, 43.2, 1.08, 0.16, matGlass, true);
      wb.addBox(0, 4.6 + 0.54, 63.92, 43.2, 1.08, 0.16, matGlass, true);
      // Twin interior staircases rising cleanly through the open x: ±25 cutouts onto the South Balcony (ZERO ceiling hit!)
      wb.addStaircase(-25, 0.0, 54.2, -25, 4.6, 63.8, 4.2, matSteel);
      wb.addStaircase(25, 0.0, 54.2, 25, 4.6, 63.8, 4.2, matSteel);
      // Exterior Walkable Stepped Ski-Lodge Terrace Decks + Flush Stairs up to Lodge Roof (y = 9.2m)
      wb.addThinDeck(-36.5, 4.6, 61.0, 8.6, 16.0, matLodge, 0.48);
      wb.addThinDeck(36.5, 4.6, 61.0, 8.6, 16.0, matLodge, 0.48);
      wb.addStaircase(-47.4, 0.0, 57.0, -40.8, 4.6, 57.0, 3.8, matSteel);
      wb.addStaircase(47.4, 0.0, 57.0, 40.8, 4.6, 57.0, 3.8, matSteel);
      wb.addStaircase(-34.2, 4.6, 68.6, -34.2, 9.2, 61.5, 3.6, matSteel);
      wb.addStaircase(34.2, 4.6, 68.6, 34.2, 9.2, 61.5, 3.6, matSteel);
      addSpanBox(-36.2, -32.0, 8.75, 9.2, 56.6, 61.5, matRoof, true);
      addSpanBox(32.0, 36.2, 8.75, 9.2, 56.6, 61.5, matRoof, true);

      // 3B. BRUTALIST RADAR COMMAND BUNKER & SERVER HALL (Tier 3 North: x: -24..+24, z: -64..-40, y: 10.8..16.2)
      wb.addBuilding(0, 10.8, -52.0, 48, 5.4, 24, {
        wallMat: matConcreteDusk, floorMat: matConcreteDusk, roofMat: matRoof, trimMat: matOrange,
        floor: false, roof: true, parapetH: 1.05,
        parapetGaps: [{ side: 'W', offset: 0, width: 5.2 }, { side: 'E', offset: 0, width: 5.2 }],
        doors: [
          { side: 'S', offset: 0, width: 6.4, height: 4.2 },
          { side: 'W', offset: 0, width: 5.4, height: 4.2 },
          { side: 'E', offset: 0, width: 5.4, height: 4.2 },
          { side: 'N', offset: 0, width: 5.4, height: 4.0 }
        ],
        windows: [
          { side: 'S', offset: -13, width: 7.4, sillH: 1.24, headH: 3.6 },
          { side: 'S', offset: 13, width: 7.4, sillH: 1.24, headH: 3.6 }
        ]
      });
      // Twin straight exterior stairs + top landing bridges into Radar Bunker Roof parapet gaps (y = 16.2m)
      wb.addStaircase(-26.2, 10.8, -40.5, -26.2, 16.2, -49.6, 4.0, matSteel);
      wb.addStaircase(26.2, 10.8, -40.5, 26.2, 16.2, -49.6, 4.0, matSteel);
      addSpanBox(-28.4, -24.0, 15.75, 16.2, -54.4, -49.6, matRoof, true);
      addSpanBox(24.0, 28.4, 15.75, 16.2, -54.4, -49.6, matRoof, true);

      // 3C. GONDOLA BOARDING TERMINAL & MACHINERY BAY (Tier 2 West: x: -98..-70, z: -4..+16, y: 5.4..11.4)
      wb.addBuilding(-84, 5.4, 6.0, 28, 6.0, 20, {
        wallMat: matConcrete, floorMat: matSteel, roofMat: matRoof, trimMat: matOrange,
        floor: false, roof: true, parapetH: 1.0,
        parapetGaps: [{ side: 'E', offset: 0, width: 5.0 }],
        doors: [
          { side: 'E', offset: 0, width: 6.4, height: 4.4 },
          { side: 'N', offset: 0, width: 5.6, height: 4.2 },
          { side: 'S', offset: 0, width: 5.6, height: 4.2 },
          { side: 'W', offset: -4.5, width: 8.6, height: 4.8 } // Wide open boarding opening straight onto West Gondola Pier!
        ],
        windows: [
          { side: 'S', offset: 8, width: 5.2, sillH: 1.24, headH: 3.8 }
        ]
      });
      // Straight exterior steel stair + top bridge onto Walkable Gondola Terminal Roof (y = 11.4m)
      wb.addStaircase(-67.8, 5.4, 17.5, -67.8, 11.4, 8.4, 3.8, matSteel);
      addSpanBox(-70.0, -65.6, 10.95, 11.4, 3.6, 8.4, matRoof, true);

      // 3D. CLIFFSIDE OBSERVATION LOUNGE (Tier 2 East: x: +68..+96, z: -4..+16, y: 5.4..10.8)
      wb.addBuilding(82, 5.4, 6.0, 28, 5.4, 20, {
        wallMat: matLodge, floorMat: matLodge, roofMat: matRoof, trimMat: matGlass,
        floor: false, roof: true, parapetH: 1.0,
        parapetGaps: [{ side: 'W', offset: 0, width: 5.0 }],
        doors: [
          { side: 'W', offset: 0, width: 6.4, height: 4.2 },
          { side: 'N', offset: 0, width: 5.4, height: 4.0 },
          { side: 'S', offset: 0, width: 5.4, height: 4.0 }
        ],
        windows: [
          { side: 'W', offset: -6.5, width: 4.8, sillH: 1.15, headH: 3.9 },
          { side: 'W', offset: 6.5, width: 4.8, sillH: 1.15, headH: 3.9 },
          { side: 'S', offset: 0, width: 10.0, sillH: 1.15, headH: 3.9 },
          { side: 'N', offset: 0, width: 10.0, sillH: 1.15, headH: 3.9 }
        ]
      });
      // Straight exterior stairs + top bridge up to Observation Lounge Walkable Panoramic Roof (y = 10.8m)
      wb.addStaircase(65.8, 5.4, 17.5, 65.8, 10.8, 8.4, 3.8, matSteel);
      addSpanBox(63.6, 68.0, 10.35, 10.8, 3.6, 8.4, matRoof, true);

      // -----------------------------------------------------------------------
      // 4. TWO FATAL CLIFF DROPS (WEST & SOUTH) WITH FORGIVING CATCH LEDGES
      // -----------------------------------------------------------------------
      // WEST CATCH LEDGE (y = -2.4m, x: -106.5..-100.0, z: -22..+65) + Clean Recovery Stairs up to Tier 1 & Tier 2!
      addSpanBox(-106.5, -100.0, -3.0, -2.4, -22, 65, matSteel, true);
      wb.addBox(-106.35, -2.4 + 0.56, 21.5, 0.26, 1.12, 86.6, matOrange, true);
      wb.addStaircase(-104.6, -2.4, 51.0, -100.0, 0.0, 51.0, 3.6, matSteel); // West Catch -> Tier 1 Lower Dock
      wb.addStaircase(-103.2, -2.4, -17.0, -103.2, 5.4, -6.0, 3.6, matSteel); // West Catch -> Tier 2 Gondola North
      addSpanBox(-105.4, -100.0, 4.95, 5.4, -6.0, -2.2, matSteel, true);

      // SOUTH CATCH LEDGE (y = -2.4m, z: +70.0..+76.5, x: -94..+94) + Twin Recovery Stairs back to South Lodge Plaza!
      addSpanBox(-94, 94, -3.0, -2.4, 70.0, 76.5, matSteel, true);
      wb.addBox(0, -2.4 + 0.56, 76.35, 187.6, 1.12, 0.26, matOrange, true);
      wb.addStaircase(-46, -2.4, 73.2, -46, 0.0, 69.8, 4.4, matSteel); // South Catch West -> Tier 1 Plaza
      wb.addStaircase(46, -2.4, 73.2, 46, 0.0, 69.8, 4.4, matSteel);   // South Catch East -> Tier 1 Plaza

      // -----------------------------------------------------------------------
      // 5. TWIN DUAL-LANE LIVE MOVING CLIFFSIDE GONDOLA CABLE CARS (WEST ABYSS!)
      //    Lane A (x = -102.6) & Lane B (x = -108.4) run in opposite phases between
      //    Upper Gondola Boarding Pier (z = +1.5, y = 5.4) & Lower Dock (z = +62.0, y = 0.0)
      // -----------------------------------------------------------------------
      // Cantilevered North & South Steel Boarding Piers flush with West cliff edge x = -100.0 (zero Z-fighting!)
      addSpanBox(-111.2, -100.0, 4.85, 5.4, -1.5, 4.5, matSteel, true);  // Upper Boarding Pier (y = 5.4m)
      wb.addBox(-105.45, 5.4 + 0.56, -1.35, 10.9, 1.12, 0.26, matOrange, true);
      wb.addBox(-111.05, 5.4 + 0.56, 1.5, 0.26, 1.12, 5.9, matOrange, true);

      addSpanBox(-111.2, -100.0, -0.55, 0.0, 59.0, 65.0, matSteel, true); // Lower Boarding Pier (y = 0.0m)
      wb.addBox(-105.45, 0.56, 64.85, 10.9, 1.12, 0.26, matOrange, true);
      wb.addBox(-111.05, 0.56, 62.0, 0.26, 1.12, 5.9, matOrange, true);

      // Cliffside Heavy Steel Portal Towers & Twin Overhead Haul Cables (solid grapple anchor beams!)
      const cableTopY = GONDOLA_Y_TOP + 4.95; // 10.35m at z = 4.5
      const cableBotY = GONDOLA_Y_BOT + 4.95; // 4.95m at z = 59.0
      for (const [tz, ty] of [[4.5, cableTopY], [31.75, (cableTopY + cableBotY) * 0.5], [59.0, cableBotY]]) {
        wb.addBox(-111.2, ty - 6.36, tz, 0.85, 12.0, 0.85, matSteel, true);
        wb.addBox(-99.3, ty - 2.66, tz, 0.85, 4.6, 0.85, matSteel, true);
        wb.addBox(-105.25, ty, tz, 12.8, 0.72, 0.95, matOrange, true); // Overhead grapple gantry bar!
      }
      if (T && wb.group) {
        const addGondolaCable = (cx) => {
          const dy = cableBotY - cableTopY;
          const dz = 59.0 - 4.5;
          const len = Math.hypot(dy, dz);
          const cGeo = new T.CylinderGeometry(0.09, 0.09, len, 6);
          cGeo.rotateX(Math.PI * 0.5);
          const cm = new T.Mesh(cGeo, matSteel);
          cm.position.set(cx, (cableTopY + cableBotY) * 0.5, (4.5 + 59.0) * 0.5);
          cm.lookAt(cx, cableBotY, 59.0);
          cm.matrixAutoUpdate = false;
          cm.updateMatrix();
          wb.group.add(cm);
        };
        addGondolaCable(-102.6);
        addGondolaCable(-108.4);
      }

      // Build Twin Walkable, Rideable Gondola Cabins (Car A & Car B, each with solid floor, walls, walkable roof, warm interior dome lamp & hanger!)
      const buildGondolaCar = (laneX, phaseOffset, accentMat) => {
        const p0 = sampleGondolaPose(0, phaseOffset);
        const floor = wb.addBox(laneX, p0.y - 0.14, p0.z, 4.3, 0.28, 5.4, matSteel, true);
        const roof = wb.addBox(laneX, p0.y + 3.25, p0.z, 4.4, 0.26, 5.5, accentMat, true); // Walkable rooftop + grapple rail!
        const wallW = wb.addBox(laneX - 2.02, p0.y + 0.62, p0.z, 0.24, 1.24, 5.2, accentMat, true);
        const wallE = wb.addBox(laneX + 2.02, p0.y + 0.62, p0.z, 0.24, 1.24, 5.2, accentMat, true);
        const postNW = wb.addBox(laneX - 2.02, p0.y + 2.15, p0.z - 2.48, 0.22, 1.9, 0.22, matSteel, true);
        const postNE = wb.addBox(laneX + 2.02, p0.y + 2.15, p0.z - 2.48, 0.22, 1.9, 0.22, matSteel, true);
        const postSW = wb.addBox(laneX - 2.02, p0.y + 2.15, p0.z + 2.48, 0.22, 1.9, 0.22, matSteel, true);
        const postSE = wb.addBox(laneX + 2.02, p0.y + 2.15, p0.z + 2.48, 0.22, 1.9, 0.22, matSteel, true);
        const lamp = wb.addBox(laneX, p0.y + 3.04, p0.z, 1.4, 0.14, 1.8, matWarmGlow, false);
        const hanger = wb.addBox(laneX, p0.y + 4.10, p0.z, 0.36, 1.55, 0.36, matSteel, false);
        const trolley = wb.addBox(laneX, p0.y + 4.92, p0.z, 0.72, 0.38, 1.8, matOrange, false);
        const parts = [floor, roof, wallW, wallE, postNW, postNE, postSW, postSE, lamp, hanger, trolley];
        for (const pt of parts) {
          if (pt) { pt.userData = pt.userData || {}; pt.userData.isDynamic = true; }
        }
        return { laneX, phaseOffset, floor, roof, wallW, wallE, postNW, postNE, postSW, postSE, lamp, hanger, trolley };
      };

      const gondolaCars = [
        buildGondolaCar(-102.6, 0.0, matOrange),
        buildGondolaCar(-108.4, 0.5, matSteel)
      ];

      // -----------------------------------------------------------------------
      // 6. HERO LANDMARKS, INTERIORS, ALPINE COVER PROPS & MOUNTAIN HORIZON
      // -----------------------------------------------------------------------
      if (sProps) {
        sProps.buildSummitRadarArrays(wb, summitMats);
        sProps.buildCantileveredGlassSkybridge(wb, summitMats);
        sProps.buildSummitInteriors(wb, summitMats);
        sProps.buildAlpineOutdoorProps(wb, summitMats);
        sProps.buildAlpineCliffPerimeter(wb, summitMats);
        sProps.buildSummitSignage(wb, art);
      }

      // -----------------------------------------------------------------------
      // 7. SPLIT-SUNSET ALPENGLOW LIGHTING & 1-DRAW-CALL ROOF-AWARE SNOWFALL
      //    Strictly room-contained downward SpotLights => ZERO reflection bleed through walls, silky 60 FPS!
      // -----------------------------------------------------------------------
      let hearthLight = null;
      if (T && wb.group && !wb.isPreview && typeof T.SpotLight === 'function') {
        const spotRig = [
          // [x, y, z, tx, ty, tz, hex, intensity, distance, angleRad, penumbra, decay, isHearth]
          // 1. Outdoor low-angle golden sunset wash bathing Lower Ski Lodge Plaza & Cantilevered Glass Skybridge
          [0.0, 32.0, 82.0, 0.0, 0.0, 56.0, 0xff9f52, 92.0, 96.0, Math.PI * 0.44, 0.90, 1.35, false],
          // 2. Two-story Alpine Ski Lodge Atrium cozy hearth fireplace glow (strictly inside Lodge walls!)
          [0.0, 8.2, 59.0, 0.0, 0.0, 59.0, 0xffa64a, 54.0, 20.0, Math.PI * 0.36, 0.85, 2.0, true],
          // 3. Upper Tier 3 Brutalist Radar Command Bunker cool tactical console pool (strictly inside Bunker!)
          [0.0, 15.6, -52.0, 0.0, 10.8, -52.0, 0x6ac8f8, 36.0, 15.0, Math.PI * 0.34, 0.82, 2.0, false],
          // 4. Dramatic dusk security floodlight grazing the massive 18.4m Summit Parabolic Dish
          [0.0, 29.5, -42.0, 0.0, 17.5, -53.0, 0x9cc4ee, 64.0, 36.0, Math.PI * 0.32, 0.84, 1.65, false],
          // 5. Subterranean Heated Maintenance Bay industrial worklight (strictly beneath Tier 2 y < 4.6!)
          [0.0, 4.3, 6.0, 0.0, 0.0, 6.0, 0xcce6ff, 38.0, 16.0, Math.PI * 0.38, 0.85, 2.0, false],
          // 6. West Gondola Boarding Terminal amber machinery pool (strictly inside Terminal!)
          [-84.0, 10.8, 6.0, -84.0, 5.4, 6.0, 0xffb866, 36.0, 14.0, Math.PI * 0.34, 0.84, 2.0, false],
          // 7. East Cliffside Observation Lounge warm chalet lounge pool (strictly inside Lounge!)
          [82.0, 10.2, 6.0, 82.0, 5.4, 6.0, 0xffc072, 34.0, 14.0, Math.PI * 0.34, 0.84, 2.0, false]
        ];
        for (const [lx, ly, lz, tx, ty, tz, col, inten, dist, ang, pen, dec, isHearth] of spotRig) {
          const sl = new T.SpotLight(col, inten, dist, ang, pen, dec);
          sl.position.set(lx, ly, lz);
          sl.target.position.set(tx, ty, tz);
          wb.group.add(sl);
          wb.group.add(sl.target);
          if (isHearth) hearthLight = sl;
        }
      }

      // Roof-aware 1-draw-call gentle high-altitude alpine snowfall (never snows through solid building roofs or tunnels!)
      let snowPosAttr = null;
      let snowFlakes = null;
      const isLowPerfSum = Boolean(
        (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) ||
        (typeof isSoftwareGl !== 'undefined' && isSoftwareGl) ||
        (typeof window !== 'undefined' && window.__velocityGfxProfile && window.__velocityGfxProfile.resolved === 'low')
      );
      if (T && wb.group && !wb.isPreview && typeof T.Points === 'function' && typeof T.PointsMaterial === 'function') {
        const flakeCount = isLowPerfSum ? 200 : 520;
        const positions = new Float32Array(flakeCount * 3);
        snowFlakes = [];
        let sSeed = 91827;
        const sRnd = () => {
          sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
          return sSeed / 4294967296;
        };
        const getSnowFloorY = (x, z) => {
          // Stop snow cleanly on solid building roofs so interiors stay completely dry!
          if (x > -32.2 && x < 32.2 && z > 48.8 && z < 69.2) return 9.35;       // Ski Lodge roof
          if (x > -24.2 && x < 24.2 && z > -64.2 && z < -39.8) return 16.35;    // Radar Bunker roof
          if (x > -98.2 && x < -69.8 && z > -4.2 && z < 16.2) return 11.55;     // Gondola Terminal roof
          if (x > 67.8 && x < 96.2 && z > -4.2 && z < 16.2) return 10.95;       // Observation Lounge roof
          if (sProps && typeof sProps.getRidgeSurfaceY === 'function') return sProps.getRidgeSurfaceY(z) + 0.15;
          return 0.15;
        };
        for (let i = 0; i < flakeCount; i++) {
          const fx = -108 + sRnd() * 212;
          const fz = -72 + sRnd() * 162;
          const minY = getSnowFloorY(fx, fz);
          snowFlakes.push({
            x: fx,
            z: fz,
            minY,
            spanY: 22.0 + sRnd() * 8.0,
            phase: sRnd(),
            speed: 0.08 + sRnd() * 0.05, // Gentle 2.0–3.2 m/s drifting mountain flurries
            sway: sRnd() * Math.PI * 2,
            swayAmp: 0.8 + sRnd() * 1.1
          });
        }
        const snowGeo = new T.BufferGeometry();
        snowPosAttr = new T.BufferAttribute(positions, 3);
        if (typeof snowPosAttr.setUsage === 'function' && T.DynamicDrawUsage !== undefined) {
          snowPosAttr.setUsage(T.DynamicDrawUsage);
        }
        snowGeo.setAttribute('position', snowPosAttr);
        const snowMat = new T.PointsMaterial({
          color: 0xffeede,
          size: 0.34,
          transparent: true,
          opacity: 0.72,
          depthWrite: false
        });
        const snowPoints = new T.Points(snowGeo, snowMat);
        snowPoints.frustumCulled = false;
        wb.group.add(snowPoints);
      }

      const moveSolid = typeof wb.updateMovingSolid === 'function' ? wb.updateMovingSolid : null;
      let lastSnowUploadT = -999;
      const snowMinStep = isLowPerfSum ? 0.05 : 0.033;
      const updateSummitDynamic = (tSec, resetDelta) => {
        // 1. Live twin counter-weighted cliffside gondola cable cars
        if (moveSolid) {
          for (let i = 0; i < gondolaCars.length; i++) {
            const car = gondolaCars[i];
            const pose = sampleGondolaPose(tSec, car.phaseOffset);
            const x = car.laneX, y = pose.y, z = pose.z;
            moveSolid(car.floor, x, y - 0.14, z, resetDelta);
            moveSolid(car.roof, x, y + 3.25, z, resetDelta);
            moveSolid(car.wallW, x - 2.02, y + 0.62, z, resetDelta);
            moveSolid(car.wallE, x + 2.02, y + 0.62, z, resetDelta);
            moveSolid(car.postNW, x - 2.02, y + 2.15, z - 2.48, true);
            moveSolid(car.postNE, x + 2.02, y + 2.15, z - 2.48, true);
            moveSolid(car.postSW, x - 2.02, y + 2.15, z + 2.48, true);
            moveSolid(car.postSE, x + 2.02, y + 2.15, z + 2.48, true);
            moveSolid(car.lamp, x, y + 3.04, z, true);
            moveSolid(car.hanger, x, y + 4.10, z, true);
            moveSolid(car.trolley, x, y + 4.92, z, true);
          }
        }
        // 2. Zero-allocation drifting alpine snowfall (throttled to ~20-30Hz instead of 120Hz!)
        if (snowPosAttr && snowFlakes && (resetDelta || Math.abs(tSec - lastSnowUploadT) >= snowMinStep)) {
          lastSnowUploadT = tSec;
          const arr = snowPosAttr.array;
          let ptr = 0;
          for (let i = 0; i < snowFlakes.length; i++) {
            const f = snowFlakes[i];
            const u = ((tSec * f.speed + f.phase) % 1 + 1) % 1;
            const y = f.minY + (1.0 - u) * f.spanY;
            const drift = Math.sin(tSec * 1.15 + f.sway) * f.swayAmp;
            arr[ptr++] = f.x + drift + u * 2.4;
            arr[ptr++] = y;
            arr[ptr++] = f.z + Math.cos(tSec * 0.9 + f.sway) * (f.swayAmp * 0.6);
          }
          snowPosAttr.needsUpdate = true;
        }
        // 3. Pulsing red aviation warning beacons atop the dark twilight radar base
        if (matBeaconRed && matBeaconRed.emissiveIntensity !== undefined) {
          const b = 0.5 + 0.5 * Math.sin(tSec * 3.1);
          matBeaconRed.emissiveIntensity = 0.9 + b * b * 2.2;
        }
        // 4. Subtle cozy fireplace hearth flicker inside the Lower Ski Lodge
        const ember = 0.92 + 0.08 * Math.sin(tSec * 7.3) * Math.cos(tSec * 4.1);
        if (matWarmGlow && matWarmGlow.emissiveIntensity !== undefined) {
          matWarmGlow.emissiveIntensity = 1.75 * ember;
        }
        if (hearthLight) hearthLight.intensity = 54.0 * ember;
      };
      if (typeof wb.addDynamicUpdater === 'function' && !wb.isPreview) {
        updateSummitDynamic(0, true);
        wb.addDynamicUpdater(updateSummitDynamic);
      }
    }

    // Symmetrical East-West 5v5 TDM Spawns spanning all 3 elevation tiers (~168m apart!)
    // Team Alpha: West Ridge Flank (facing East)
    const teamASpawns = [
      { x: -84, y: 5.5, z: 6, yaw: -Math.PI * 0.5 },    // Primary: Gondola Terminal Courtyard (Tier 2)
      { x: -86, y: 0.1, z: 58, yaw: -Math.PI * 0.42 },  // Lower West Dock / Ski Lodge approach (Tier 1)
      { x: -72, y: 0.1, z: 58, yaw: -Math.PI * 0.45 },  // South-West Lodge Plaza
      { x: -88, y: 10.9, z: -50, yaw: -Math.PI * 0.5 }, // Upper West Radar Array Flank (Tier 3)
      { x: -74, y: 10.9, z: -60, yaw: -Math.PI * 0.42 },// Upper West Ridge North
      { x: -66, y: 5.5, z: 12, yaw: -Math.PI * 0.5 },   // Gondola East Forecourt
      { x: -78, y: 5.5, z: -4, yaw: -Math.PI * 0.5 },   // Mid-West Ski Run Base
      { x: -60, y: 0.1, z: 54, yaw: -Math.PI * 0.5 },   // West Lodge Terrace Approach
      { x: -84, y: 10.9, z: -40, yaw: -Math.PI * 0.55 },// Upper West Ski Crest
      { x: -62, y: 10.9, z: -62, yaw: -Math.PI * 0.5 }, // West Flank Tunnel North
      { x: -86, y: 5.5, z: 16, yaw: -Math.PI * 0.45 },  // Gondola South Porch
      { x: -78, y: 0.1, z: 50, yaw: -Math.PI * 0.5 }    // Lower West Runout
    ];
    // Team Bravo: East Ridge Flank (facing West — mirror symmetry!)
    const teamBSpawns = [
      { x: 84, y: 5.5, z: 6, yaw: Math.PI * 0.5 },      // Primary: Observation Lounge Courtyard (Tier 2)
      { x: 86, y: 0.1, z: 58, yaw: Math.PI * 0.42 },    // Lower East Trail / Ski Lodge approach (Tier 1)
      { x: 72, y: 0.1, z: 58, yaw: Math.PI * 0.45 },    // South-East Lodge Plaza
      { x: 88, y: 10.9, z: -50, yaw: Math.PI * 0.5 },   // Upper East Radome Flank (Tier 3)
      { x: 74, y: 10.9, z: -60, yaw: Math.PI * 0.42 },  // Upper East Ridge North
      { x: 66, y: 5.5, z: 12, yaw: Math.PI * 0.5 },     // Observation Lounge West Forecourt
      { x: 78, y: 5.5, z: -4, yaw: Math.PI * 0.5 },     // Mid-East Ski Run Base
      { x: 60, y: 0.1, z: 54, yaw: Math.PI * 0.5 },     // East Lodge Terrace Approach
      { x: 84, y: 10.9, z: -40, yaw: Math.PI * 0.55 },  // Upper East Ski Crest
      { x: 62, y: 10.9, z: -62, yaw: Math.PI * 0.5 },   // East Flank Tunnel North
      { x: 86, y: 5.5, z: 16, yaw: Math.PI * 0.45 },    // Observation Lounge South Porch
      { x: 78, y: 0.1, z: 50, yaw: Math.PI * 0.5 }      // Lower East Runout
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: 0, y: 10.9, z: -52, yaw: 0 },                // Brutalist Radar Command Bunker
      { x: 0, y: 19.7, z: -48, yaw: 0 },                // Playable Massive Summit Radar Service Deck
      { x: 0, y: 0.1, z: 56, yaw: Math.PI },            // 2-Story Alpine Ski Lodge Atrium
      { x: 0, y: 4.7, z: 82, yaw: Math.PI },            // Cantilevered Glass Skybridge Overlook
      { x: 0, y: 0.1, z: 6, yaw: 0 },                   // Heated Subterranean Maintenance Bay
      { x: -34, y: 5.5, z: 4, yaw: -Math.PI * 0.5 },    // Mid-West Resort Courtyard
      { x: 34, y: 5.5, z: 4, yaw: Math.PI * 0.5 },      // Mid-East Resort Courtyard
      { x: -50, y: 10.9, z: -46, yaw: 0.4 },            // Upper West Ridge Overlook
      { x: 50, y: 10.9, z: -46, yaw: -0.4 },            // Upper East Ridge Overlook
      { x: 0, y: 5.5, z: -42, yaw: 0 }                  // Upper Sub-Mountain Snow Tunnel
    ];

    // 36-Node Connected Multi-Tier Bot Graph covering Tier 1 Lodge/Skybridge, Subterranean Bay & Tunnels,
    // 10.2° Ski Slopes, Tier 2 Gondola/Lounge/Courtyard, Tier 3 Radar Command Bunker & Playable Dish Roof!
    const botNodes = [
      // Tier 1 — South Alpine Ski Lodge, Plazas & Cantilevered Glass Skybridge (y = 0.0..4.6)
      { x: -82, y: 0.1, z: 58 }, { x: -52, y: 0.1, z: 58 }, { x: -20, y: 0.1, z: 58 },
      { x: 0, y: 0.1, z: 53 },   { x: 20, y: 0.1, z: 58 },  { x: 52, y: 0.1, z: 58 }, { x: 82, y: 0.1, z: 58 },
      { x: 0, y: 4.7, z: 66 },   { x: 0, y: 4.7, z: 82 },   { x: 0, y: 9.3, z: 58 },
      // Subterranean Heated Maintenance Bay & All 3 Connected Rising Snow Tunnels (y = 0.0 -> 5.4)
      { x: -28, y: 0.1, z: 24 }, { x: 28, y: 0.1, z: 24 },  { x: -18, y: 0.1, z: 6 },
      { x: 0, y: 0.1, z: 6 },    { x: 18, y: 0.1, z: 6 },   { x: -46, y: 0.1, z: 6 },  { x: 46, y: 0.1, z: 6 },
      { x: -56, y: 2.8, z: -21 },{ x: 0, y: 2.8, z: -21 },  { x: 56, y: 2.8, z: -21 },
      { x: -42, y: 5.5, z: -42 },{ x: 0, y: 5.5, z: -42 },  { x: 42, y: 5.5, z: -42 },
      // Lower 10.2° Ski Slopes (y ≈ 2.7m)
      { x: -64, y: 2.8, z: 33 }, { x: 0, y: 2.8, z: 33 },   { x: 64, y: 2.8, z: 33 },
      // Tier 2 — Gondola Terminal, Mid Courtyard & Cliffside Observation Lounge (y = 5.4m)
      { x: -84, y: 5.5, z: 6 },  { x: -52, y: 5.5, z: 6 },  { x: -18, y: 5.5, z: 2 },
      { x: 0, y: 5.5, z: 6 },    { x: 18, y: 5.5, z: 2 },   { x: 52, y: 5.5, z: 6 },  { x: 82, y: 5.5, z: 6 },
      // Upper 10.2° Ski Slopes (y ≈ 8.1m)
      { x: -64, y: 8.2, z: -21 },{ x: 0, y: 8.2, z: -21 },  { x: 64, y: 8.2, z: -21 },
      // Tier 3 — Upper Brutalist Radar Ridge, Command Bunker, Secondary Arrays & Dish Deck (y = 10.8..19.7)
      { x: -76, y: 10.9, z: -42 },{ x: -42, y: 10.9, z: -52 },{ x: 0, y: 10.9, z: -52 },
      { x: 42, y: 10.9, z: -52 }, { x: 76, y: 10.9, z: -42 }, { x: 0, y: 16.3, z: -44 }, { x: 0, y: 19.7, z: -53 }
    ];

    const radarZones = [
      { x: 0, z: -52, w: 48, d: 24, color: 'rgba(100, 116, 133, 0.50)' },  // Tier 3: Brutalist Radar Command Bunker
      { x: -76, z: -52, w: 12, d: 12, color: 'rgba(224, 104, 44, 0.48)' }, // West Secondary Radar Array
      { x: 76, z: -52, w: 12, d: 12, color: 'rgba(224, 104, 44, 0.48)' },  // East Secondary Radome Array
      { x: -84, z: 6, w: 28, d: 20, color: 'rgba(224, 104, 44, 0.42)' },   // Tier 2: Gondola Boarding Terminal
      { x: 82, z: 6, w: 28, d: 20, color: 'rgba(104, 200, 232, 0.40)' },   // Tier 2: Cliffside Observation Lounge
      { x: 0, z: 6, w: 56, d: 24, color: 'rgba(71, 91, 112, 0.36)' },      // Subterranean Maintenance Bay & Tunnels
      { x: 0, z: 59, w: 64, d: 20, color: 'rgba(168, 124, 82, 0.46)' },    // Tier 1: 2-Story Alpine Ski Lodge Atrium
      { x: 0, z: 79.5, w: 7, d: 22, color: 'rgba(104, 200, 232, 0.56)' }   // Cantilevered Glass Skybridge
    ];

    return {
      id: 'arena_summit', theme: 'summit', isArena: true, course: null,
      bound: 118, killY: -22, voidHazard: true,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -112, maxX: 100, minZ: -70, maxZ: 92 },
      previewWaypoints: [[-92, 34, 72], [88, 30, 68], [88, 38, -58], [-92, 36, -58]],
      sampleGondolaPose
    };
  }

  // =========================================================================
  // MAP 8: CARGO PORT (arena_cargo) — 128m x 96m Shipment Yard + Playable Freighter + Live Gantry Crane (Graybox)
  // =========================================================================
  function buildArenaCargo(opts) {
    const wb = getBuilder(opts, 'cargo_port');
    const art = getArt();

    // Deterministic 26.0s smoothstep crane cycle shared by renderer, physics & tests (auto-synced across clients!)
    const CRANE_CYCLE_SEC = 26.0;
    const DOCK_PAD_X = -11.5;
    const SHIP_PAD_X = 19.0;
    const DOCK_Y = 0.0;
    const SHIP_Y = 1.0;
    const TRANSIT_Y = 7.4;

    function smoothstep01(u) {
      const c = u <= 0 ? 0 : (u >= 1 ? 1 : u);
      return c * c * (3 - 2 * c);
    }

    function sampleCranePose(tSec) {
      const raw = Number.isFinite(tSec) ? tSec : 0;
      const t = ((raw % CRANE_CYCLE_SEC) + CRANE_CYCLE_SEC) % CRANE_CYCLE_SEC;
      if (t < 3.5) {
        return { x: DOCK_PAD_X, y: DOCK_Y, phase: 'dock_wait', t };
      }
      if (t < 6.0) {
        const s = smoothstep01((t - 3.5) / 2.5);
        return { x: DOCK_PAD_X, y: DOCK_Y + (TRANSIT_Y - DOCK_Y) * s, phase: 'dock_lift', t };
      }
      if (t < 11.0) {
        const s = smoothstep01((t - 6.0) / 5.0);
        return { x: DOCK_PAD_X + (SHIP_PAD_X - DOCK_PAD_X) * s, y: TRANSIT_Y, phase: 'to_ship', t };
      }
      if (t < 13.5) {
        const s = smoothstep01((t - 11.0) / 2.5);
        return { x: SHIP_PAD_X, y: TRANSIT_Y + (SHIP_Y - TRANSIT_Y) * s, phase: 'ship_lower', t };
      }
      if (t < 17.0) {
        return { x: SHIP_PAD_X, y: SHIP_Y, phase: 'ship_wait', t };
      }
      if (t < 19.5) {
        const s = smoothstep01((t - 17.0) / 2.5);
        return { x: SHIP_PAD_X, y: SHIP_Y + (TRANSIT_Y - SHIP_Y) * s, phase: 'ship_lift', t };
      }
      if (t < 24.0) {
        const s = smoothstep01((t - 19.5) / 4.5);
        return { x: SHIP_PAD_X + (DOCK_PAD_X - SHIP_PAD_X) * s, y: TRANSIT_Y, phase: 'to_dock', t };
      }
      const s = smoothstep01((t - 24.0) / 2.0);
      return { x: DOCK_PAD_X, y: TRANSIT_Y + (DOCK_Y - TRANSIT_Y) * s, phase: 'dock_lower', t };
    }

    if (wb && art) {
      // Stormy North-Atlantic overcast harbor sky inspired by Wet Work
      art.addSkyDome(wb.group, {
        top: '#1a2836', mid: '#3a4e61', horizon: '#6b7e8f', ground: '#21303d', sun: '#b8cde0'
      });

      // Heavily weathered working shipyard PBR materials (rain-slicked concrete, rusty corrugated steel, welded deck)
      const matDockFloor = art.getMat('wetdock', 0x626c75, { roughness: 0.46, metalness: 0.14, tileSize: 6 });
      const matDockWall = art.getMat('concrete', 0x4c5660, { roughness: 0.72, metalness: 0.12, tileSize: 6 });
      const matShipDeck = art.getMat('shipdeck', 0x455360, { roughness: 0.48, metalness: 0.34, tileSize: 6 });
      const matHull = art.getMat('rusthull', 0x283440, { roughness: 0.58, metalness: 0.36, tileSize: 8 });
      const matHullStripe = art.getMat('rusthull', 0x8a3029, { roughness: 0.62, metalness: 0.22, tileSize: 8, seed: 3 });
      const matBridge = art.getMat('rustbridge', 0xc4cdd6, { roughness: 0.66, metalness: 0.14, tileSize: 6 });
      const matBridgeRoof = art.getMat('shipdeck', 0x6f7d8a, { roughness: 0.58, metalness: 0.28, tileSize: 5 });
      const matWhiteTrim = art.getMat('rustbridge', 0xdde4ec, { roughness: 0.60, metalness: 0.10, tileSize: 4, seed: 2 });
      const matLifeboat = art.getMat('solid', 0xe6531e, { roughness: 0.48, metalness: 0.18 });
      const matFunnelRed = art.getMat('rusthull', 0xa82e29, { roughness: 0.56, metalness: 0.26, tileSize: 4, seed: 8 });
      const matGangway = art.getMat('grate', 0x495561, { roughness: 0.54, metalness: 0.48, tileSize: 3 });
      const matCover = art.getMat('wood', 0x7a5f42, { roughness: 0.82, metalness: 0.06, tileSize: 3 });
      const matWallrun = art.getMat('billboard', 0x35404b, { accentHex: 0xe68436, roughness: 0.58, metalness: 0.34, tileSize: 6 });

      // Heavily rusted weathered shipping container landmark materials (distinct rust seeds per color)
      const matContTeal = art.getMat('rustcontainer', 0x276b78, { roughness: 0.56, metalness: 0.32, tileSize: 4, seed: 1 });
      const matContRed = art.getMat('rustcontainer', 0x993b30, { roughness: 0.58, metalness: 0.30, tileSize: 4, seed: 2 });
      const matContOchre = art.getMat('rustcontainer', 0xb37c29, { roughness: 0.58, metalness: 0.28, tileSize: 4, seed: 3 });
      const matContNavy = art.getMat('rustcontainer', 0x305075, { roughness: 0.56, metalness: 0.32, tileSize: 4, seed: 4 });
      const matContGreen = art.getMat('rustcontainer', 0x336e50, { roughness: 0.58, metalness: 0.30, tileSize: 4, seed: 5 });

      // Live gantry crane, rideable orange payload container, glowing grapple anchors & maritime beacons
      const matCraneYel = art.getMat('rusthull', 0xcfa026, { roughness: 0.52, metalness: 0.34, tileSize: 4, seed: 6 });
      const matCraneDark = art.getMat('solid', 0x222a32, { roughness: 0.52, metalness: 0.48 });
      const matCranePayload = art.getMat('rustcontainer', 0xd6621e, { roughness: 0.52, metalness: 0.30, tileSize: 4, seed: 7 });
      const matGrappleCyan = art.getMat('solid', 0x26d4f7, { roughness: 0.32, metalness: 0.20, emissive: 0x0f7d99, emissiveIntensity: 0.85 });
      const matHazard = art.getMat('hazard', 0xd9a826, { accentHex: 0x232930, roughness: 0.62, metalness: 0.18, tileSize: 3 });
      const matWater = art.getMat('stormwater', 0x15354a, { roughness: 0.18, metalness: 0.38, tileSize: 22 });
      const matFloodWarm = art.getMat('solid', 0xffd98a, { roughness: 0.20, emissive: 0xffb84d, emissiveIntensity: 2.0 });
      const matBeaconRed = art.getMat('solid', 0xff4638, { roughness: 0.20, emissive: 0xff2619, emissiveIntensity: 2.2 });
      const matBeaconGreen = art.getMat('solid', 0x3be882, { roughness: 0.20, emissive: 0x1cd468, emissiveIntensity: 2.0 });

      // Reusable weathered container builder (zero Z-fighting, exact walk-through interior or solid closed block)
      function addShippingContainerBox(cx, baseY, cz, yaw, mat, openEnds, len = 11.4, wid = 4.4, h = 4.2, withFloor = false) {
        const place = (lx, ly, lz, sx, sy, sz, m, col = true) => {
          if (Math.abs(yaw) < 1e-4) {
            return wb.addBox(cx + lx, baseY + ly, cz + lz, sx, sy, sz, m, col);
          }
          const c = Math.cos(yaw), s = Math.sin(yaw);
          const wx = cx + lx * c + lz * s;
          const wz = cz - lx * s + lz * c;
          return wb.addRotBox(wx, baseY + ly, wz, sx, sy, sz, yaw, m, col);
        };
        if (!openEnds) {
          place(0, h * 0.5, 0, wid, h, len, mat, true);
          return;
        }
        const wt = 0.28;
        const rt = 0.28;
        const ft = withFloor ? 0.22 : 0.0;
        if (withFloor) {
          place(0, ft * 0.5, 0, wid, ft, len, mat, true);
        }
        const wallH = h - rt - ft;
        const wallY = ft + wallH * 0.5;
        place(-(wid * 0.5 - wt * 0.5), wallY, 0, wt, wallH, len, mat, true);
        place(wid * 0.5 - wt * 0.5, wallY, 0, wt, wallH, len, mat, true);
        place(0, h - rt * 0.5, 0, wid, rt, len, mat, true);
      }

      // -----------------------------------------------------------------------
      // 1. FATAL STORMY HARBOR WATER & FULL WORKING PORT HORIZON
      // -----------------------------------------------------------------------
      wb.addBox(0, -2.75, 0, 960, 0.3, 960, matWater, false);
      if (typeof art.addWorkingPortHorizon === 'function') {
        art.addWorkingPortHorizon(wb);
      }

      // -----------------------------------------------------------------------
      // 2. WEST HALF: SHIPMENT-INSPIRED CONTAINER YARD ON CONCRETE DOCK (x: -64..-6)
      // -----------------------------------------------------------------------
      // Grounded concrete quay slab extending down below water plane (-4.4..0.0)
      wb.addBox(-35.0, -2.2, 0, 58.0, 4.4, 96.0, matDockFloor, true);

      // Yellow quay safety curb along East edge (split cleanly around North & South gangways at z = ±28)
      wb.addBox(-6.32, 0.03, -39.2, 0.62, 0.06, 16.6, matHazard, false);
      wb.addBox(-6.32, 0.03, 0.0, 0.62, 0.06, 50.4, matHazard, false);
      wb.addBox(-6.32, 0.03, 39.2, 0.62, 0.06, 16.6, matHazard, false);

      // Dock perimeter walls (N/S trimmed strictly inside West wall so corners never Z-fight)
      wb.addBox(-63.5, 3.2, 0, 1.0, 6.4, 96.0, matDockWall, true);
      wb.addBox(-34.5, 3.2, -47.5, 57.0, 6.4, 1.0, matDockWall, true);
      wb.addBox(-34.5, 3.2, 47.5, 57.0, 6.4, 1.0, matDockWall, true);

      // Twin safety-orange wallrun panels proud of the West perimeter wall
      wb.addBox(-62.88, 2.9, -18.0, 0.24, 4.2, 20.0, matWallrun, true);
      wb.addBox(-62.88, 2.9, 18.0, 0.24, 4.2, 20.0, matWallrun, true);

      // --- Classic Shipment Central Cross-Hub (x = -44.2 & -31.8, 8.0m center alley) ---
      addShippingContainerBox(-44.2, 0.0, 0.0, 0, matContRed, true, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(-31.8, 0.0, 0.0, 0, matContTeal, true, 12.0, 4.4, 4.2, false);
      // Tier-2 elevated open E-W bridge container resting across both mid containers (y = 4.2..8.4)
      addShippingContainerBox(-38.0, 4.2, 0.0, Math.PI * 0.5, matContOchre, true, 16.4, 4.4, 4.2, true);
      // Clean grapple highlight strips on the Tier-2 Shipment bridge roof
      wb.addBox(-38.0, 8.46, -2.15, 16.2, 0.14, 0.18, matGrappleCyan, false);
      wb.addBox(-38.0, 8.46, 2.15, 16.2, 0.14, 0.18, matGrappleCyan, false);
      // Symmetrical steel stairs up onto Mid-West & Mid-East container roofs (y = 4.2)
      wb.addStaircase(-44.2, 0.0, 14.0, -44.2, 4.2, 6.0, 3.4, matGangway);
      wb.addStaircase(-31.8, 0.0, -14.0, -31.8, 4.2, -6.0, 3.4, matGangway);

      // --- Flanking Shipment Container Grid (z = ±21..22.5) ---
      addShippingContainerBox(-51.5, 0.0, -22.0, 0.28, matContNavy, true, 11.4, 4.4, 4.2, false);
      addShippingContainerBox(-51.5, 0.0, 22.0, -0.28, matContGreen, true, 11.4, 4.4, 4.2, false);
      addShippingContainerBox(-38.0, 0.0, -22.5, Math.PI * 0.5, matContOchre, false, 11.6, 4.4, 4.2, false);
      addShippingContainerBox(-38.0, 0.0, 22.5, Math.PI * 0.5, matContRed, false, 11.6, 4.4, 4.2, false);
      // Crate step-ups onto North & South Center container roofs
      wb.addBox(-44.9, 0.65, -22.5, 2.0, 1.3, 2.4, matCover, true);
      wb.addBox(-46.3, 1.30, -22.5, 1.8, 2.6, 2.4, matCover, true);
      wb.addBox(-44.9, 0.65, 22.5, 2.0, 1.3, 2.4, matCover, true);
      wb.addBox(-46.3, 1.30, 22.5, 1.8, 2.6, 2.4, matCover, true);
      // Quay-guiding angled open containers funneling toward Gangways & Crane Pad
      addShippingContainerBox(-22.5, 0.0, -20.5, -0.22, matContTeal, true, 11.4, 4.4, 4.2, false);
      addShippingContainerBox(-22.5, 0.0, 20.5, 0.22, matContNavy, true, 11.4, 4.4, 4.2, false);

      // --- Outer North & South Spawn-Corner Containers (z = ±36.5..37.5) ---
      addShippingContainerBox(-50.0, 0.0, -36.5, Math.PI * 0.5, matContRed, false, 10.6, 4.2, 4.2, false);
      addShippingContainerBox(-50.0, 0.0, 36.5, Math.PI * 0.5, matContTeal, false, 10.6, 4.2, 4.2, false);
      addShippingContainerBox(-21.0, 0.0, -37.5, 0, matContGreen, false, 10.4, 4.2, 4.2, false);
      addShippingContainerBox(-21.0, 4.2, -37.5, 0, matContOchre, false, 10.4, 4.2, 4.2, false);
      addShippingContainerBox(-21.0, 0.0, 37.5, 0, matContOchre, false, 10.4, 4.2, 4.2, false);
      addShippingContainerBox(-21.0, 4.2, 37.5, 0, matContRed, false, 10.4, 4.2, 4.2, false);

      // Tactical waist-high crate cover in Shipment lanes & spawn pockets
      const dockCrates = [
        [-55.5, 0.0, 3.2, 3.2],
        [-38.0, -11.5, 3.4, 2.2],
        [-38.0, 11.5, 3.4, 2.2],
        [-38.0, -33.5, 3.8, 2.4],
        [-38.0, 33.5, 3.8, 2.4],
        [-24.0, -10.0, 2.8, 2.6],
        [-24.0, 10.0, 2.8, 2.6]
      ];
      for (const [cx, cz, sx, sz] of dockCrates) {
        wb.addBox(cx, 0.63, cz, sx, 1.26, sz, matCover, true);
      }

      // Dock Crane Drop Pad hazard outline (clear zone around x = -11.5, z = 0)
      wb.addBox(DOCK_PAD_X, 0.02, -6.2, 5.8, 0.04, 0.36, matHazard, false);
      wb.addBox(DOCK_PAD_X, 0.02, 6.2, 5.8, 0.04, 0.36, matHazard, false);
      wb.addBox(DOCK_PAD_X - 2.75, 0.02, 0, 0.36, 0.04, 12.0, matHazard, false);
      wb.addBox(DOCK_PAD_X + 2.75, 0.02, 0, 0.36, 0.04, 12.0, matHazard, false);

      // Dock-side elevated Roof Boarding Deck (x = -17.6, y = 4.2) for non-grapple roof boarding onto moving crane!
      wb.addThinDeck(-17.8, 4.2, 0.0, 3.8, 5.2, matGangway, 0.44);
      wb.addBox(-19.5, 1.88, -2.2, 0.42, 3.76, 0.42, matCraneDark, true);
      wb.addBox(-19.5, 1.88, 2.2, 0.42, 3.76, 0.42, matCraneDark, true);
      wb.addBox(-16.1, 1.88, -2.2, 0.42, 3.76, 0.42, matCraneDark, true);
      wb.addBox(-16.1, 1.88, 2.2, 0.42, 3.76, 0.42, matCraneDark, true);
      wb.addStaircase(-17.8, 0.0, -9.8, -17.8, 4.2, -2.6, 3.2, matGangway);

      // Towering Dock Sodium Floodlight Masts along West Perimeter (warm amber storm contrast)
      for (const fz of [-40.0, -14.0, 14.0, 40.0]) {
        wb.addBox(-62.55, 10.5, fz, 0.52, 21.0, 0.52, matCraneDark, false);
        wb.addBox(-61.85, 20.6, fz, 1.8, 0.42, 4.4, matCraneDark, false);
        wb.addBox(-60.88, 20.4, fz, 0.24, 0.95, 3.8, matFloodWarm, false);
      }
      // Terminal Berth Signage on West Perimeter Wall
      art.addSignBoard(wb, -62.78, 5.1, 0.0, 9.2, 2.5, Math.PI * 0.5, '#1d2d3b', '#e8eef5', 'BERTH 07', 'NORTH CONTAINER TERMINAL');

      // Parked Shipyard Forklift along North Apron (x = -28.5, z = -45.1, strictly clear of spawns & lanes)
      wb.addBox(-28.8, 0.72, -45.1, 2.6, 1.12, 1.55, matCraneYel, true);
      wb.addBox(-29.2, 1.85, -45.1, 1.4, 1.18, 1.45, matCraneDark, false);
      wb.addBox(-27.2, 1.65, -45.1, 0.28, 3.1, 1.18, matCraneDark, false);
      wb.addBox(-26.2, 0.16, -45.45, 1.8, 0.14, 0.22, matCraneDark, false);
      wb.addBox(-26.2, 0.16, -44.75, 1.8, 0.14, 0.22, matCraneDark, false);
      // Symmetrical South Apron Timber Cargo Pallet Stack (x = -28.5, z = +45.1)
      wb.addBox(-28.5, 0.65, 45.1, 3.2, 1.3, 1.8, matCover, true);

      // -----------------------------------------------------------------------
      // 3. TWO WIDE BOARDING GANGWAYS & OVERHEAD GRAPPLE BARS (x: -6..+8, z = ±28)
      // -----------------------------------------------------------------------
      for (const gz of [-28.0, 28.0]) {
        wb.addRamp([-6.0, 0.0, gz], [8.0, 1.0, gz], 5.0, matGangway, 0.55);
        // Staggered waist cover ribs on outer gangway rails (open middle gap for grapple bailouts)
        wb.addBox(-2.2, 0.85, gz - 2.35, 4.4, 1.05, 0.28, matHazard, true);
        wb.addBox(4.2, 1.32, gz + 2.35, 4.4, 1.05, 0.28, matHazard, true);
        // Grounded overhead cyan grapple crossbar spanning the harbor channel
        wb.addBox(-6.6, 4.6, gz, 0.55, 9.2, 0.55, matCraneDark, true);
        wb.addBox(8.6, 5.1, gz, 0.55, 8.2, 0.55, matCraneDark, true);
        wb.addBox(1.0, 9.45, gz, 16.0, 0.52, 0.56, matGrappleCyan, true);
        // Warm gangway deck lamps mounted on both portal posts
        wb.addBox(-6.6, 8.6, gz, 0.78, 0.42, 0.78, matFloodWarm, false);
        wb.addBox(8.6, 8.6, gz, 0.78, 0.42, 0.78, matFloodWarm, false);
      }

      // -----------------------------------------------------------------------
      // 4. EAST HALF: AUTHENTIC MOORED CONTAINER FREIGHTER "MV IRONCLAD" (x: +8..+54, z: -47.5..+45.5)
      //    Inspired by real Panamax container vessels & CoD Wet Work / Manifest deck anatomy:
      //    - V-tapered flared bow + bulbous prow + raised Forecastle deck (y = +3.2m)
      //    - Port & Starboard outer walkways + rubber dock fenders + taut mooring lines
      //    - 3 cargo hatch bays + twin steel Lashing Bridges flush with moving crane roof (y = +5.2m)
      //    - Starboard pedestal deck crane + davit rescue lifeboats
      //    - Towering 4-tier Accommodation Superstructure, cantilevered Bridge Wings,
      //      enterable panoramic Wheelhouse & swept crimson-and-black smokestack funnel!
      // -----------------------------------------------------------------------

      // --- 4A. Parallel Mid-Ship Hull & Deck (z: -31..+38, top y = +1.0m) ---
      wb.addBox(31.0, -1.6, 3.5, 46.0, 5.2, 69.0, matShipDeck, true);
      // Two-tone maritime hull skin (dark steel freeboard + oxide-red lower waterline + white sheer rub-rail)
      for (const hx of [7.82, 54.18]) {
        wb.addBox(hx, -0.18, 3.5, 0.32, 2.36, 69.0, matHull, false);
        wb.addBox(hx, -2.22, 3.5, 0.34, 1.72, 69.0, matHullStripe, false);
      }
      wb.addBox(7.64, 0.94, 3.5, 0.08, 0.22, 69.0, matWhiteTrim, false);
      wb.addBox(54.36, 0.94, 3.5, 0.08, 0.22, 69.0, matWhiteTrim, false);
      // Black rubber berth fenders cushioning port hull against the concrete dock
      for (const fz of [-22.0, -13.0, -4.0, 4.0, 13.0, 22.0]) {
        wb.addBox(7.34, -0.35, fz, 0.62, 1.6, 1.9, matCraneDark, false);
      }
      // Yellow mooring bollards on West Dock + taut mooring hawsers tying ship bow & stern to quay
      for (const bz of [-40.0, -34.0, 35.0, 42.0]) {
        wb.addBox(-6.9, 0.45, bz, 0.85, 0.9, 0.85, matHazard, true);
      }
      wb.addRamp([-6.9, 0.58, -40.0], [13.5, 3.45, -35.5], 0.14, matCraneDark, 0.14);
      wb.addRamp([-6.9, 0.58, -34.0], [8.2, 1.55, -24.5], 0.14, matCraneDark, 0.14);
      wb.addRamp([-6.9, 0.58, 42.0], [10.4, 1.65, 41.5], 0.14, matCraneDark, 0.14);
      wb.addRamp([-6.9, 0.58, 35.0], [8.2, 1.55, 32.5], 0.14, matCraneDark, 0.14);

      // --- 4B. Sculpted V-Tapered Bow, Bulbous Prow & Raised Forecastle Deck (z: -47.5..-31, y = +3.2m) ---
      // Stepped walkable Forecastle deck plates cleanly inscribed inside the angled V-bow hull plates
      const bowTiers = [
        { z: -32.75, sz: 3.5, w: 41.2 },
        { z: -36.25, sz: 3.5, w: 31.4 },
        { z: -39.75, sz: 3.5, w: 21.6 },
        { z: -43.25, sz: 3.5, w: 12.0 },
        { z: -46.00, sz: 2.0, w: 4.8 }
      ];
      for (const bt of bowTiers) {
        wb.addBox(31.0, -0.5, bt.z, bt.w, 7.4, bt.sz, matShipDeck, true);
      }
      // Angled Port & Starboard V-prow hull flare walls + raised wave-breaking bow bulwarks (y = -3.1..+4.55)
      const bowLen = Math.hypot(22.6, 16.5);
      const bowYawPort = Math.atan2(22.6, -16.5);
      const bowYawStbd = Math.atan2(-22.6, -16.5);
      // Port V-bow hull + waterline + white trim + raised bulwark
      wb.addRotBox(19.5, 0.85, -39.25, 0.72, 4.6, bowLen, bowYawPort, matHull, true);
      wb.addRotBox(19.5, -2.22, -39.25, 0.76, 1.72, bowLen, bowYawPort, matHullStripe, false);
      wb.addRotBox(19.5, 3.85, -39.25, 0.68, 1.35, bowLen, bowYawPort, matHull, true);
      wb.addRotBox(19.35, 3.22, -39.25, 0.12, 0.24, bowLen, bowYawPort, matWhiteTrim, false);
      // Starboard V-bow hull + waterline + white trim + raised bulwark
      wb.addRotBox(42.5, 0.85, -39.25, 0.72, 4.6, bowLen, bowYawStbd, matHull, true);
      wb.addRotBox(42.5, -2.22, -39.25, 0.76, 1.72, bowLen, bowYawStbd, matHullStripe, false);
      wb.addRotBox(42.5, 3.85, -39.25, 0.68, 1.35, bowLen, bowYawStbd, matHull, true);
      wb.addRotBox(42.65, 3.22, -39.25, 0.12, 0.24, bowLen, bowYawStbd, matWhiteTrim, false);
      // Stem nose cap & signature oxide-red Bulbous Bow jutting out at waterline
      wb.addBox(31.0, 1.0, -47.2, 2.4, 7.2, 1.6, matHull, true);
      wb.addBox(31.0, -2.2, -48.6, 3.4, 1.65, 4.2, matHullStripe, false);

      // Forecastle hardware: wave-breaker shield, twin anchor windlass winches, bollards & raked forward mast
      wb.addBox(31.0, 3.92, -32.6, 11.6, 1.44, 0.55, matHull, true);
      wb.addBox(24.5, 3.88, -37.2, 2.8, 1.36, 2.2, matCraneDark, true);
      wb.addBox(37.5, 3.88, -37.2, 2.8, 1.36, 2.2, matCraneDark, true);
      wb.addBox(31.0, 3.82, -41.5, 2.6, 1.24, 2.0, matCover, true);
      // Forward Bow Mast + Crow's-nest + Cyan Grapple Crossarm (y = 14.6m)
      wb.addBox(31.0, 9.8, -44.2, 0.95, 13.2, 0.95, matBridge, true);
      wb.addBox(31.0, 14.6, -44.2, 14.0, 0.52, 0.52, matGrappleCyan, true);
      wb.addBox(31.0, 16.4, -44.2, 3.2, 0.45, 2.0, matWhiteTrim, false);
      // Twin clean steel staircases from Main Deck (y = 1.0) up to Raised Forecastle (y = 3.2)
      wb.addStaircase(16.5, 1.0, -25.2, 16.5, 3.2, -31.0, 3.4, matGangway);
      wb.addStaircase(45.5, 1.0, -25.2, 45.5, 3.2, -31.0, 3.4, matGangway);

      // --- 4C. Tapered Stern Transom & Aft Mooring Poop Deck (z: +38..+45.5, y = +1.0m) ---
      wb.addBox(31.0, -1.6, 40.25, 42.4, 5.2, 4.5, matShipDeck, true);
      wb.addBox(31.0, -1.6, 44.0, 35.6, 5.2, 3.0, matShipDeck, true);
      // Angled stern quarter hull plates + flat maritime transom
      const sternLen = Math.hypot(5.2, 7.6);
      wb.addRotBox(10.6, -0.3, 41.8, 0.65, 3.8, sternLen, Math.atan2(5.2, 7.6), matHull, true);
      wb.addRotBox(51.4, -0.3, 41.8, 0.65, 3.8, sternLen, Math.atan2(-5.2, 7.6), matHull, true);
      wb.addBox(31.0, -0.1, 45.65, 35.6, 3.6, 0.55, matHull, true);
      wb.addBox(31.0, -2.22, 45.68, 35.6, 1.72, 0.58, matHullStripe, false);
      wb.addBox(31.0, 1.68, 45.35, 35.2, 1.36, 0.45, matHull, true);
      // Aft mooring winches on stern poop deck
      wb.addBox(23.0, 1.62, 43.2, 2.8, 1.24, 1.8, matCraneDark, true);
      wb.addBox(39.0, 1.62, 43.2, 2.8, 1.24, 1.8, matCraneDark, true);

      // --- 4D. Port & Starboard Outer Gunwales (Wet Work Flank Walkways!) ---
      // Continuous Starboard safety bulwark (x = 53.65, z = -30.8..+37.8)
      wb.addBox(53.65, 1.68, 3.5, 0.62, 1.36, 68.6, matHull, true);
      wb.addBox(53.65, 2.40, 3.5, 0.38, 0.14, 68.6, matWhiteTrim, false);
      // Port dock-facing bulwark cleanly split for North Gangway (z=-28), Mid Crane Lip (z=-7.5..+7.5), South Gangway (z=+28)
      wb.addBox(8.35, 1.58, -16.4, 0.60, 1.16, 17.8, matHull, true);
      wb.addBox(8.35, 1.58, 16.4, 0.60, 1.16, 17.8, matHull, true);
      wb.addBox(8.35, 1.58, 34.3, 0.60, 1.16, 7.4, matHull, true);
      // Mid dock-facing open grapple lip at z ∈ [-7.5, +7.5]
      wb.addBox(8.18, 1.04, 0.0, 0.34, 0.08, 14.8, matGrappleCyan, false);

      // --- 4E. Cargo Hold Hatch Bays, Multi-Stack Containers & Twin Steel Lashing Bridges ---
      // BAY 01 (North Hold, z: -24.5..-12.5): 3 longitudinal rows with clean 6m Wet Work combat alleys!
      // Raised hatch coaming curb trim framing Bay 01
      wb.addBox(31.2, 1.12, -24.75, 31.6, 0.24, 0.35, matCraneDark, false);
      addShippingContainerBox(19.5, 1.0, -18.5, 0, matContRed, true, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(30.0, 1.0, -18.5, 0, matContTeal, true, 12.0, 4.4, 4.2, false);
      // Starboard stair-stepped 2-tier container stack (Tier-1 Closed + Tier-2 Open Walk-Through + Wallrun Panel)
      addShippingContainerBox(41.5, 1.0, -18.5, 0, matContNavy, false, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(41.5, 5.2, -18.5, 0, matContOchre, true, 12.0, 4.4, 4.2, true);
      wb.addBox(39.18, 7.3, -18.5, 0.24, 3.8, 11.4, matWallrun, true);
      // High outer starboard 3-tier landmark stack on Bay 01/03 edge (iconic freighter silhouette + grapple anchor)
      addShippingContainerBox(46.3, 1.0, -18.5, 0, matContGreen, false, 12.0, 4.2, 4.2, false);
      addShippingContainerBox(46.3, 5.2, -18.5, 0, matContRed, false, 12.0, 4.2, 4.2, false);
      addShippingContainerBox(46.3, 9.4, -18.5, 0, matContTeal, false, 12.0, 4.2, 4.2, false);
      wb.addBox(44.15, 13.66, -18.5, 0.20, 0.18, 11.8, matGrappleCyan, false);

      // BAY 03 (South Hold, z: +12.5..+24.5): symmetrical container rows with fresh landmark colors!
      wb.addBox(31.2, 1.12, 24.75, 31.6, 0.24, 0.35, matCraneDark, false);
      addShippingContainerBox(19.5, 1.0, 18.5, 0, matContNavy, true, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(30.0, 1.0, 18.5, 0, matContOchre, true, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(41.5, 1.0, 18.5, 0, matContGreen, false, 12.0, 4.4, 4.2, false);
      addShippingContainerBox(41.5, 5.2, 18.5, 0, matContTeal, true, 12.0, 4.4, 4.2, true);
      wb.addBox(39.18, 7.3, 18.5, 0.24, 3.8, 11.4, matWallrun, true);
      addShippingContainerBox(46.3, 1.0, 18.5, 0, matContOchre, false, 12.0, 4.2, 4.2, false);
      addShippingContainerBox(46.3, 5.2, 18.5, 0, matContNavy, false, 12.0, 4.2, 4.2, false);
      addShippingContainerBox(46.3, 9.4, 18.5, 0, matContRed, false, 12.0, 4.2, 4.2, false);
      wb.addBox(44.15, 13.66, 18.5, 0.20, 0.18, 11.8, matGrappleCyan, false);

      // TWIN STEEL LASHING BRIDGES (z = -10.5 & z = +10.5, y = +5.2m — flush with landed Crane Container Roof!)
      for (const lz of [-10.5, 10.5]) {
        const innerSign = lz < 0 ? 1 : -1;
        wb.addThinDeck(29.8, 5.2, lz, 35.2, 3.2, matGangway, 0.44);
        // Steel H-trestle columns supporting Lashing Bridge cleanly between container alleys
        for (const tx of [14.8, 25.0, 35.5, 45.8]) {
          wb.addBox(tx, 2.88, lz, 0.55, 3.76, 0.55, matCraneDark, true);
        }
        // Yellow industrial handrails overlooking Mid Bay (with 5m jump gap at x ∈ [16.5, 21.5] onto Crane Roof!)
        wb.addBox(14.3, 5.78, lz + innerSign * 1.48, 4.2, 1.12, 0.24, matHazard, true);
        wb.addBox(34.4, 5.78, lz + innerSign * 1.48, 25.8, 1.12, 0.24, matHazard, true);
        // Clean steel staircase from Port-side deck (x = 13.6, leaving x = 8.6..12.3 Port Walkway clear!)
        wb.addStaircase(13.6, 1.0, lz - innerSign * 9.0, 13.6, 5.2, lz - innerSign * 1.6, 2.6, matGangway);
      }

      // BAY 02 (Mid-Ship Crane Drop Bay, z: -8.5..+8.5):
      // Port Half: Clear Crane Drop Hatch Pad (x = +19.0, z = 0, y = +1.0) with corner cell-guide posts!
      wb.addBox(SHIP_PAD_X, 1.02, -6.2, 5.8, 0.04, 0.36, matHazard, false);
      wb.addBox(SHIP_PAD_X, 1.02, 6.2, 5.8, 0.04, 0.36, matHazard, false);
      wb.addBox(SHIP_PAD_X - 2.75, 1.02, 0, 0.36, 0.04, 12.0, matHazard, false);
      wb.addBox(SHIP_PAD_X + 2.75, 1.02, 0, 0.36, 0.04, 12.0, matHazard, false);
      for (const gx of [SHIP_PAD_X - 2.75, SHIP_PAD_X + 2.75]) {
        for (const gz of [-6.2, 6.2]) {
          wb.addBox(gx, 1.9, gz, 0.42, 1.8, 0.42, matHazard, true);
        }
      }
      // Mid-Ship angled open container + tactical cargo hatch crates + elevated Starboard Link Catwalk (y = +5.2m)
      addShippingContainerBox(33.2, 1.0, 0.0, 0.18, matContGreen, true, 10.6, 4.4, 4.2, false);
      wb.addBox(25.2, 1.64, -5.2, 3.0, 1.28, 2.2, matCover, true);
      wb.addBox(25.2, 1.64, 5.2, 3.0, 1.28, 2.2, matCover, true);
      wb.addThinDeck(41.5, 5.2, 0.0, 4.4, 17.8, matGangway, 0.44);
      wb.addBox(39.4, 5.78, 0.0, 0.24, 1.12, 16.6, matHazard, true);

      // Shipboard Pedestal Deck Crane on Starboard Mid-Coaming (x = 50.2, z = 0) — iconic silhouette + East grapple anchor!
      wb.addBox(50.2, 7.6, 0.0, 2.6, 13.2, 2.6, matCraneYel, true);
      wb.addBox(50.2, 13.2, -1.6, 2.8, 2.2, 1.6, matCraneDark, false);
      wb.addRamp([50.2, 14.0, 0.0], [34.0, 21.8, -5.5], 0.95, matCraneYel, 0.95);
      wb.addBox(34.6, 20.9, -5.3, 1.6, 0.8, 1.6, matGrappleCyan, true);

      // Tactical deck crates on Port & Starboard outer walkways (Wet Work flank cover)
      for (const wz of [-21.0, -5.0, 5.0, 21.0]) {
        wb.addBox(10.6, 1.58, wz, 1.8, 1.16, 2.4, matCover, true);
        wb.addBox(50.6, 1.58, wz, 2.2, 1.16, 2.6, matCover, true);
      }

      // --- 4F. Towering 4-Tier Stern Accommodation Superstructure, Bridge Wings & Swept Red Funnel ---
      // TIER 1 (Main Deck Under-Bridge Cargo Passage & Machinery Casing, y = 1.0..5.4)
      wb.addBox(31.0, 3.2, 37.8, 25.0, 4.4, 5.6, matBridge, true);
      for (const cx of [14.0, 20.2, 31.0, 41.8, 48.0]) {
        wb.addBox(cx, 2.92, 30.2, 0.72, 3.84, 0.72, matBridge, true);
      }
      wb.addBox(14.0, 2.92, 43.8, 0.72, 3.84, 0.72, matBridge, true);
      wb.addBox(48.0, 2.92, 43.8, 0.72, 3.84, 0.72, matBridge, true);
      // Twin clear steel staircases rising from Bay 03 alleys (z=22) up to Tier 2 Boat Deck (z=29.5, y=5.4)
      wb.addStaircase(24.8, 1.0, 22.0, 24.8, 5.4, 29.5, 3.4, matGangway);
      wb.addStaircase(36.0, 1.0, 22.0, 36.0, 5.4, 29.5, 3.4, matGangway);

      // TIER 2 (Officer Boat Deck, Enterable Deckhouse & Outboard Orange Davit Lifeboats, y = 5.4..9.8)
      wb.addThinDeck(31.0, 5.4, 37.0, 36.0, 15.0, matBridge, 0.55);
      // Waist-high North Boat Deck overlook coamings (open center sightline)
      wb.addBox(19.6, 5.96, 29.68, 12.8, 1.12, 0.34, matWhiteTrim, true);
      wb.addBox(42.4, 5.96, 29.68, 12.8, 1.12, 0.34, matWhiteTrim, true);
      // Enterable Tier-2 Deckhouse with wrap-around doors & forward panoramic overlook windows
      wb.addBuilding(31.0, 5.4, 36.2, 24.0, 4.4, 7.6, {
        wallMat: matBridge, roofMat: matBridgeRoof, trimMat: matCraneDark,
        floor: false, roof: true, parapetH: 0,
        doors: [
          { side: 'N', offset: 0, width: 4.8, height: 3.4 },
          { side: 'W', offset: 0, width: 3.8, height: 3.4 },
          { side: 'E', offset: 0, width: 3.8, height: 3.4 }
        ],
        windows: [
          { side: 'N', offset: -7.5, width: 5.2, sillH: 1.0, headH: 3.1 },
          { side: 'N', offset: 7.5, width: 5.2, sillH: 1.0, headH: 3.1 }
        ]
      });
      // Outboard bright-orange rescue lifeboats slung in steel davits on Port & Starboard Boat Deck
      for (const side of [-1, 1]) {
        const lbx = 31.0 + side * 21.8;
        wb.addBox(lbx, 6.2, 35.6, 2.2, 1.8, 7.6, matLifeboat, false);
        wb.addBox(lbx, 7.15, 35.6, 1.6, 0.55, 5.2, matWhiteTrim, false);
        wb.addBox(31.0 + side * 19.6, 6.4, 32.8, 2.6, 0.42, 0.42, matCraneDark, false);
        wb.addBox(31.0 + side * 19.6, 6.4, 38.4, 2.6, 0.42, 0.42, matCraneDark, false);
      }
      // Twin exterior companionway stairs rising from Aft Boat Deck (z=44, y=5.4) up to Tier 3 Bridge Wings (z=37.1, y=9.8)
      wb.addStaircase(16.0, 5.4, 44.0, 16.0, 9.8, 37.1, 3.0, matGangway);
      wb.addStaircase(46.0, 5.4, 44.0, 46.0, 9.8, 37.1, 3.0, matGangway);

      // TIER 3 (Iconic Full-Beam Cantilevered Bridge Wings & Enterable Panoramic Wheelhouse, y = 9.8..13.8)
      // Port & Starboard Cantilevered Bridge Wings jutting all the way out over the ship sides (x: 7.2..54.8!)
      wb.addThinDeck(13.0, 9.8, 34.3, 11.6, 5.6, matBridge, 0.52);
      wb.addThinDeck(49.0, 9.8, 34.3, 11.6, 5.6, matBridge, 0.52);
      wb.addThinDeck(31.0, 9.8, 31.0, 24.4, 2.4, matBridge, 0.52); // Forward bridge apron walkway
      // Angled under-wing structural support struts tying Bridge Wings back to Tier-2 Superstructure
      wb.addRamp([18.6, 6.2, 34.3], [8.2, 9.3, 34.3], 0.65, matBridge, 0.65);
      wb.addRamp([43.4, 6.2, 34.3], [53.8, 9.3, 34.3], 0.65, matBridge, 0.65);
      // Crisp white bridge-wing tip windbreaks & low grapple lips
      wb.addBox(7.45, 10.42, 34.3, 0.45, 1.24, 5.4, matWhiteTrim, true);
      wb.addBox(54.55, 10.42, 34.3, 0.45, 1.24, 5.4, matWhiteTrim, true);
      wb.addBox(13.0, 10.38, 31.65, 10.8, 1.14, 0.34, matWhiteTrim, true);
      wb.addBox(49.0, 10.38, 31.65, 10.8, 1.14, 0.34, matWhiteTrim, true);
      wb.addBox(7.24, 9.84, 34.3, 0.14, 0.24, 5.4, matGrappleCyan, false);
      // Enterable Navigation Wheelhouse with giant forward grapple-through panoramic windows!
      wb.addBuilding(31.0, 9.8, 35.1, 22.0, 4.0, 5.8, {
        wallMat: matBridge, roofMat: matBridgeRoof, trimMat: matCraneDark,
        floor: false, roof: true, parapetH: 0.78,
        doors: [
          { side: 'W', offset: 0, width: 3.4, height: 3.0 },
          { side: 'E', offset: 0, width: 3.4, height: 3.0 }
        ],
        windows: [
          { side: 'N', offset: -5.2, width: 7.2, sillH: 1.0, headH: 3.0 },
          { side: 'N', offset: 5.2, width: 7.2, sillH: 1.0, headH: 3.0 },
          { side: 'S', offset: 0, width: 6.8, sillH: 1.1, headH: 2.9 }
        ]
      });
      // Interior Helm / Radar Console tactical cover inside Wheelhouse
      wb.addBox(31.0, 10.36, 33.1, 5.6, 1.12, 1.2, matCraneDark, true);

      // TIER 4 (Compass Roof Deck, Swept Crimson/Black Diesel Funnel & Tall Radar Mast, y = 13.8..24.4)
      // Grounded Engine Exhaust Casing & Swept-Back Maritime Funnel (x = 31, z = 40.8, y = 5.4..22.2)
      wb.addBox(31.0, 7.6, 41.2, 6.2, 4.4, 3.8, matBridge, true);
      wb.addBox(31.0, 12.2, 41.0, 5.8, 4.8, 4.4, matFunnelRed, true);
      wb.addBox(31.0, 16.8, 41.4, 5.2, 4.4, 4.0, matFunnelRed, true);
      wb.addBox(31.0, 18.6, 41.4, 5.32, 0.55, 4.12, matWhiteTrim, false); // Shipping line stripe
      wb.addBox(31.0, 20.4, 41.7, 4.8, 2.8, 3.6, matCraneDark, true); // Black exhaust cowl
      wb.addBox(29.8, 22.3, 41.8, 0.85, 1.2, 0.85, matCraneDark, false); // Twin exhaust pipes
      wb.addBox(32.2, 22.3, 41.8, 0.85, 1.2, 0.85, matCraneDark, false);
      // Tall Radar & Communications Mast atop Compass Roof (y = 13.8..24.4) + Cyan Grapple Crossbar
      wb.addBox(31.0, 19.0, 34.8, 1.15, 10.4, 1.15, matWhiteTrim, true);
      wb.addBox(31.0, 18.2, 34.4, 16.0, 0.52, 0.52, matGrappleCyan, true);
      wb.addBox(31.0, 21.4, 34.8, 7.6, 0.36, 0.36, matWhiteTrim, false);
      wb.addBox(31.0, 23.6, 34.8, 4.8, 0.28, 0.65, matCraneDark, false); // Top radar scanner bar
      wb.addBox(31.0, 24.45, 34.8, 0.72, 0.72, 0.72, matBeaconRed, false); // Masthead aviation beacon
      wb.addBox(31.0, 16.95, -44.2, 0.65, 0.65, 0.65, matBeaconRed, false); // Forward bow mast beacon
      wb.addBox(34.6, 21.65, -5.3, 0.62, 0.62, 0.62, matBeaconRed, false); // Starboard deck crane tip beacon
      wb.addBox(25.2, 15.0, 35.0, 1.8, 1.8, 1.8, matWhiteTrim, false); // Port satcom radome
      wb.addBox(36.8, 15.0, 35.0, 1.8, 1.8, 1.8, matWhiteTrim, false); // Stbd satcom radome
      // Authentic Maritime Navigation Running Lights on Bridge Wings (Port = Red, Starboard = Green)
      wb.addBox(7.45, 11.35, 31.7, 0.55, 0.58, 0.55, matBeaconRed, false);
      wb.addBox(54.55, 11.35, 31.7, 0.55, 0.58, 0.55, matBeaconGreen, false);
      // Warm Deck Floodlights & Interior Bridge Ceiling Illumination (dramatic Wet Work storm glow)
      wb.addBox(24.0, 13.55, 31.92, 2.2, 0.42, 0.22, matFloodWarm, false);
      wb.addBox(38.0, 13.55, 31.92, 2.2, 0.42, 0.22, matFloodWarm, false);
      wb.addBox(31.0, 13.48, 35.1, 14.0, 0.16, 1.2, matFloodWarm, false); // Wheelhouse interior glow
      wb.addBox(31.0, 9.48, 36.2, 16.0, 0.16, 1.2, matFloodWarm, false); // Deckhouse interior glow
      // Vessel Nameplate atop Wheelhouse brow facing North down the cargo bays
      art.addSignBoard(wb, 31.0, 14.55, 31.95, 11.4, 1.85, Math.PI, '#1b2836', '#eef4fa', 'MV IRONCLAD', 'PORT OF ROTTERDAM');
      // Orange rescue life-rings mounted along Port & Starboard gunwales
      for (const rz of [-16.0, 16.0]) {
        wb.addBox(8.72, 1.65, rz, 0.16, 0.78, 0.78, matLifeboat, false);
        wb.addBox(53.28, 1.65, rz, 0.16, 0.78, 0.78, matLifeboat, false);
      }

      // -----------------------------------------------------------------------
      // 5. LIVE OVERHEAD PORT GANTRY CRANE (z = 0, spans Dock -> Ship)
      // -----------------------------------------------------------------------
      // Four grounded portal legs planted on West Dock (z = ±10.2, completely clear of moving container z ∈ [-5.6, +5.6])
      for (const lx of [-15.8, -7.2]) {
        for (const lz of [-10.2, 10.2]) {
          wb.addBox(lx, 0.4, lz, 2.0, 0.8, 2.0, matCraneDark, true);
          wb.addBox(lx, 8.3, lz, 1.15, 15.0, 1.15, matCraneYel, true);
        }
        // High portal cross-header sitting strictly beneath boom girders (y = 15.35..16.15)
        wb.addBox(lx, 15.75, 0.0, 1.25, 0.8, 21.6, matCraneYel, true);
      }
      // Outer portal side tie-beams along z = ±10.2 (clear of container sweep)
      for (const lz of [-10.2, 10.2]) {
        wb.addBox(-11.5, 6.8, lz, 7.45, 0.9, 0.9, matCraneYel, true);
        wb.addBox(-11.5, 14.6, lz, 7.45, 0.9, 0.9, matCraneYel, true);
      }
      // Twin cantilevered horizontal boom girders (x: -24..+30, y = 16.75, z = ±3.2) + cyan grapple undersides
      for (const bz of [-3.2, 3.2]) {
        wb.addBox(3.0, 16.75, bz, 54.0, 1.2, 1.0, matCraneYel, true);
        wb.addBox(3.0, 16.05, bz, 53.6, 0.22, 0.66, matGrappleCyan, true);
      }
      // Boom end tie-bars
      wb.addBox(-23.6, 16.75, 0.0, 0.9, 1.1, 5.4, matCraneYel, true);
      wb.addBox(29.6, 16.75, 0.0, 0.9, 1.1, 5.4, matCraneYel, true);
      // Crane A-Frame Apex Masts & Diagonal Tension Stays
      for (const bz of [-3.2, 3.2]) {
        wb.addBox(-11.5, 20.85, bz, 1.1, 7.0, 1.0, matCraneYel, true);
        wb.addRamp([-11.5, 24.2, bz], [29.2, 17.35, bz], 0.34, matCraneDark, 0.34);
        wb.addRamp([-11.5, 24.2, bz], [-23.4, 17.35, bz], 0.34, matCraneDark, 0.34);
      }
      wb.addBox(-11.5, 24.1, 0.0, 1.1, 0.9, 5.4, matCraneYel, true);
      // Red aviation warning beacons atop Gantry Crane A-frame apex
      wb.addBox(-11.5, 24.85, -3.2, 0.68, 0.68, 0.68, matBeaconRed, false);
      wb.addBox(-11.5, 24.85, 3.2, 0.68, 0.68, 0.68, matBeaconRed, false);
      // Gantry Portal Warning Signs facing North & South
      art.addSignBoard(wb, -11.5, 14.6, -10.95, 6.4, 1.5, Math.PI, '#232b34', '#f2c12e', 'GANTRY 04', 'LIVE LOAD ZONE');
      art.addSignBoard(wb, -11.5, 14.6, 10.95, 6.4, 1.5, 0, '#232b34', '#f2c12e', 'GANTRY 04', 'LIVE LOAD ZONE');
      // Operator cab mounted on South portal leg (clear of moving container) + warm cab window glow
      wb.addBox(-7.2, 13.6, 11.4, 3.2, 2.6, 2.4, matCraneYel, true);
      wb.addBox(-5.56, 13.7, 11.4, 0.14, 1.3, 1.8, matFloodWarm, false);

      // --- Dynamic Kinematic Crane Rig (Trolley + 4 Cables + Spreader + Rideable Walk-Through Container) ---
      const initPose = sampleCranePose(0);
      const cx0 = initPose.x;
      const cy0 = initPose.y;
      const TROLLEY_Y = 15.65;

      const trolleyMesh = wb.addBox(cx0, TROLLEY_Y, 0.0, 4.8, 0.65, 7.2, matCraneDark, false);
      const trolleyLight = wb.addBox(cx0, TROLLEY_Y - 0.36, 0.0, 1.8, 0.14, 2.6, matFloodWarm, false);
      const spreaderMesh = wb.addBox(cx0, cy0 + 4.42, 0.0, 4.9, 0.44, 11.4, matCraneYel, false);
      // 4 dynamically scaled steel hoist cables connecting trolley bottom (y=15.32) to spreader top (y=cy+4.64)
      const cableOffsets = [[-2.0, -4.8], [2.0, -4.8], [-2.0, 4.8], [2.0, 4.8]];
      const cableMeshes = cableOffsets.map(([ox, oz]) =>
        wb.addBox(cx0 + ox, 10.0, oz, 0.12, 1.0, 0.12, matCraneDark, false)
      );

      // 4-part rideable, walk-through, grappleable weathered orange container collider assembly
      const cFloor = wb.addBox(cx0, cy0 + 0.09, 0.0, 4.6, 0.18, 11.2, matCranePayload, true);
      const cRoof = wb.addBox(cx0, cy0 + 4.06, 0.0, 4.6, 0.28, 11.2, matCranePayload, true);
      const cWallW = wb.addBox(cx0 - 2.16, cy0 + 2.05, 0.0, 0.28, 3.74, 11.2, matCranePayload, true);
      const cWallE = wb.addBox(cx0 + 2.16, cy0 + 2.05, 0.0, 0.28, 3.74, 11.2, matCranePayload, true);
      const cLipW = wb.addBox(cx0 - 2.34, cy0 + 4.08, 0.0, 0.12, 0.22, 11.2, matGrappleCyan, false);
      const cLipE = wb.addBox(cx0 + 2.34, cy0 + 4.08, 0.0, 0.12, 0.22, 11.2, matGrappleCyan, false);

      // Lightweight 1-draw-call Wet Work slanted storm rain curtain (two tiled 14m bands for seamless wrap)
      let rainMesh = null;
      if (typeof THREE !== 'undefined' && THREE && wb.group && !wb.isPreview) {
        const isLowPerfCargo = Boolean(
          (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) ||
          (typeof isSoftwareGl !== 'undefined' && isSoftwareGl) ||
          (typeof window !== 'undefined' && window.__velocityGfxProfile && window.__velocityGfxProfile.resolved === 'low')
        );
        const dropCount = isLowPerfCargo ? 140 : 320;
        const positions = new Float32Array(dropCount * 2 * 2 * 3);
        let seed = 48291;
        const rnd = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return seed / 4294967296;
        };
        let ptr = 0;
        for (let i = 0; i < dropCount; i++) {
          const rx = -68 + rnd() * 130;
          const ry = rnd() * 14;
          const rz = -52 + rnd() * 104;
          const len = 0.85 + rnd() * 0.65;
          const slantX = 0.16;
          for (let band = 0; band < 2; band++) {
            const by = ry + band * 14;
            positions[ptr++] = rx;
            positions[ptr++] = by;
            positions[ptr++] = rz;
            positions[ptr++] = rx + slantX;
            positions[ptr++] = by - len;
            positions[ptr++] = rz;
          }
        }
        const rainGeo = new THREE.BufferGeometry();
        rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const rainMat = new THREE.LineBasicMaterial({
          color: 0xc8deee,
          transparent: true,
          opacity: 0.22,
          depthWrite: false
        });
        rainMesh = new THREE.LineSegments(rainGeo, rainMat);
        rainMesh.frustumCulled = false;
        wb.group.add(rainMesh);
      }

      const moveSolid = typeof wb.updateMovingSolid === 'function' ? wb.updateMovingSolid : null;

      function applyCranePose(tSec, resetDelta) {
        const pose = sampleCranePose(tSec);
        const cx = pose.x;
        const cy = pose.y;
        const cableTop = TROLLEY_Y - 0.32;
        const cableBot = cy + 4.62;
        const cableLen = Math.max(0.2, cableTop - cableBot);
        const cableMidY = (cableTop + cableBot) * 0.5;

        if (moveSolid) {
          moveSolid(cFloor, cx, cy + 0.09, 0.0, resetDelta);
          moveSolid(cRoof, cx, cy + 4.06, 0.0, resetDelta);
          moveSolid(cWallW, cx - 2.16, cy + 2.05, 0.0, resetDelta);
          moveSolid(cWallE, cx + 2.16, cy + 2.05, 0.0, resetDelta);
          moveSolid(trolleyMesh, cx, TROLLEY_Y, 0.0, true);
          moveSolid(trolleyLight, cx, TROLLEY_Y - 0.36, 0.0, true);
          moveSolid(spreaderMesh, cx, cy + 4.42, 0.0, true);
          moveSolid(cLipW, cx - 2.34, cy + 4.08, 0.0, true);
          moveSolid(cLipE, cx + 2.34, cy + 4.08, 0.0, true);
        }

        for (let i = 0; i < cableMeshes.length; i++) {
          const cm = cableMeshes[i];
          if (!cm || !cm.position) continue;
          cm.userData = cm.userData || {};
          cm.userData.isDynamic = true;
          const off = cableOffsets[i];
          if (typeof cm.position.set === 'function') cm.position.set(cx + off[0], cableMidY, off[1]);
          else { cm.position.x = cx + off[0]; cm.position.y = cableMidY; cm.position.z = off[1]; }
          if (cm.scale && typeof cm.scale.set === 'function') cm.scale.set(1, cableLen, 1);
          if (typeof cm.updateMatrix === 'function') cm.updateMatrix();
          if (typeof cm.updateMatrixWorld === 'function') cm.updateMatrixWorld(true);
        }

        // Gentle ocean swell drift & seamless storm rain fall (zero per-frame allocations)
        if (matWater && matWater.map && matWater.map.offset) {
          matWater.map.offset.set((tSec * 0.016) % 1, (tSec * 0.009) % 1);
        }
        if (rainMesh) {
          rainMesh.position.y = -((tSec * 22) % 14);
        }

        // Anti-crush safeguard: if container descends onto a standing player on either pad, pop them cleanly inside or aside
        if (!resetDelta && typeof player !== 'undefined' && player && player.pos) {
          const px = player.pos.x;
          const py = player.pos.y;
          const pz = player.pos.z;
          if (Math.abs(px - cx) < 2.55 && Math.abs(pz) < 5.75 && py < cy - 0.06 && py + 1.82 > cy) {
            const padFloorY = cx < 0 ? DOCK_Y : SHIP_Y;
            if (cy <= padFloorY + 0.45) {
              player.pos.y = cy + 0.22;
            } else {
              player.pos.x = cx + (px >= cx ? 2.68 : -2.68);
            }
          }
        }
      }

      // Position initial pose cleanly (mid-cycle in preview so the suspended container is immediately readable!)
      const initialPreviewTime = wb.isPreview ? 8.5 : (Date.now() * 0.001);
      applyCranePose(initialPreviewTime, true);
      if (typeof wb.addDynamicUpdater === 'function') {
        wb.addDynamicUpdater(applyCranePose);
      }
    }

    // Team Alpha (South: Dock + Ship Stern/Bridge) vs Team Bravo (North: Ship Forecastle + Dock North)
    // Opposing primary spawns [0]: (-34, 43) vs (+28, -36) => 100.4m apart (>= 90m scale requirement)
    const teamASpawns = [
      { x: -34, y: 0.1, z: 43, yaw: Math.PI },
      { x: -42, y: 0.1, z: 43, yaw: Math.PI },
      { x: -57, y: 0.1, z: 41, yaw: Math.PI },
      { x: -29, y: 0.1, z: 42, yaw: Math.PI },
      { x: -13, y: 0.1, z: 42, yaw: Math.PI },
      { x: -58, y: 0.1, z: 32, yaw: -Math.PI * 0.5 },
      { x: 25, y: 1.1, z: 32, yaw: Math.PI },
      { x: 37, y: 1.1, z: 32, yaw: Math.PI },
      { x: 14, y: 1.1, z: 35, yaw: Math.PI },
      { x: 48, y: 1.1, z: 35, yaw: Math.PI },
      { x: 31, y: 5.5, z: 31, yaw: Math.PI },
      { x: 31, y: 9.9, z: 35, yaw: Math.PI }
    ];
    const teamBSpawns = [
      { x: 28, y: 3.3, z: -36, yaw: 0 },
      { x: 34, y: 3.3, z: -36, yaw: 0 },
      { x: 21, y: 3.3, z: -34, yaw: 0 },
      { x: 41, y: 3.3, z: -34, yaw: 0 },
      { x: 25, y: 1.1, z: -27, yaw: 0 },
      { x: 36, y: 1.1, z: -27, yaw: 0 },
      { x: -34, y: 0.1, z: -43, yaw: 0 },
      { x: -42, y: 0.1, z: -43, yaw: 0 },
      { x: -57, y: 0.1, z: -41, yaw: 0 },
      { x: -29, y: 0.1, z: -42, yaw: 0 },
      { x: -13, y: 0.1, z: -42, yaw: 0 },
      { x: -58, y: 0.1, z: -32, yaw: -Math.PI * 0.5 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      teamASpawns[6], teamBSpawns[6],
      { x: -58, y: 0.1, z: 0, yaw: -Math.PI * 0.5 },
      { x: -38, y: 0.1, z: -15, yaw: 0 },
      { x: -38, y: 0.1, z: 15, yaw: Math.PI },
      { x: -38, y: 4.5, z: 0, yaw: -Math.PI * 0.5 },
      { x: 25, y: 1.1, z: 0, yaw: Math.PI * 0.5 },
      { x: 30, y: 5.3, z: -10.5, yaw: 0 },
      { x: 13, y: 9.9, z: 34, yaw: Math.PI * 0.5 },
      { x: 31, y: 5.5, z: 31, yaw: Math.PI }
    ];

    // Multi-tier bot navigation network across Shipment dock, both gangways, Forecastle, Wet Work walkways, Lashing Bridges & Bridge Deck
    const botNodes = [
      { x: -38, y: 0.1, z: 42 }, { x: -57, y: 0.1, z: 10 }, { x: -57, y: 0.1, z: -10 },
      { x: -38, y: 0.1, z: -42 }, { x: -38, y: 0.1, z: 0 }, { x: -38, y: 4.5, z: 0 },
      { x: -26, y: 0.1, z: -28 }, { x: -26, y: 0.1, z: 28 },
      { x: 1, y: 0.6, z: -28 }, { x: 1, y: 0.6, z: 28 },
      { x: 11, y: 1.1, z: -28 }, { x: 11, y: 1.1, z: 0 }, { x: 11, y: 1.1, z: 28 },
      { x: 31, y: 3.3, z: -36 }, { x: 25, y: 1.1, z: -26 }, { x: 25, y: 1.1, z: 0 }, { x: 25, y: 1.1, z: 26 },
      { x: 50, y: 1.1, z: -18 }, { x: 50, y: 1.1, z: 18 },
      { x: 28, y: 5.3, z: -10.5 }, { x: 41.5, y: 5.3, z: 0 }, { x: 28, y: 5.3, z: 10.5 },
      { x: 31, y: 5.5, z: 31 }, { x: 31, y: 9.9, z: 35 }
    ];

    const radarZones = [
      { x: -35, z: 0, w: 58, d: 96, color: 'rgba(155, 168, 180, 0.34)' }, // West Shipment Dock
      { x: -38, z: 0, w: 17, d: 12, color: 'rgba(212, 150, 50, 0.44)' }, // Shipment Mid Cross-Hub
      { x: 1, z: -28, w: 14, d: 5, color: 'rgba(122, 137, 150, 0.50)' }, // North Boarding Gangway
      { x: 1, z: 28, w: 14, d: 5, color: 'rgba(122, 137, 150, 0.50)' }, // South Boarding Gangway
      { x: 4, z: 0, w: 36, d: 7, color: 'rgba(240, 184, 40, 0.44)' }, // Live Overhead Gantry Crane Span
      { x: 31, z: 2, w: 46, d: 84, color: 'rgba(82, 108, 134, 0.38)' }, // Moored Cargo Freighter Deck
      { x: 31, z: -37, w: 30, d: 14, color: 'rgba(62, 86, 112, 0.48)' }, // Raised Bow Forecastle
      { x: 31, z: 35, w: 44, d: 10, color: 'rgba(226, 232, 240, 0.50)' } // 4-Tier Accommodation & Bridge Wings
    ];

    return {
      id: 'arena_cargo', theme: 'cargo_port', isArena: true, course: null,
      bound: 70, killY: -3.8, voidHazard: true,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      sampleCranePose,
      craneCycleSec: CRANE_CYCLE_SEC,
      minimapBounds: { minX: -64, maxX: 64, minZ: -48, maxZ: 48 },
      previewWaypoints: [[-56, 24, 40], [44, 24, 38], [46, 22, -40], [-56, 22, -40]]
    };
  }

  const TACTICAL_MAPS = Object.freeze([
    {
      id: 'arena_mirage',
      name: 'Mirage Citadel',
      shortName: 'MIRAGE CITADEL',
      archetype: 'Night Arab Bazaar · Stepped Citadel',
      pacing: 'Large / Multi-Tier Medina',
      pacingKey: 'mid',
      theme: 'mirage',
      tagline: 'Moonlit 3-tier Arab bazaar with lantern-lit souk lanes, turquoise zellige fountain, wooden skybridge, ruined aqueduct & vaulted cistern.',
      description: 'Expansive moonlit desert medina rising across three stepped terraces from the Medina Gatehouse to the twin-minaret Citadel Keep. Battle beneath draped bazaar canopies, hold the elevated Fortress Sniper Arch with its flanking cistern vent drop, cross the overhead Mashrabiya skybridge, or flank through the vaulted subterranean bathhouse.',
      features: ['Night Arab Bazaar', 'Cistern & Vent Drop', 'Mashrabiya Skybridge', 'Stepped 3-Tier Medina'],
      voidHazard: false,
      build: buildArenaMirage
    },
    {
      id: 'arena_shoothouse',
      name: 'Shoot House',
      shortName: 'SHOOT HOUSE',
      archetype: 'Night-Ops Killhouse · Fast 3-Lane',
      pacing: 'Large / Fast 3-Lane',
      pacingKey: 'cqb',
      theme: 'shoothouse',
      tagline: 'Floodlit night-ops desert killhouse with iconic mounting walls, multi-room Office, Junkyard wrecks, slide culverts & Shanty roof mantles.',
      description: 'Night-ops live-fire proving ground scaled to 184m x 146m for fluid slide and wallrun chains. Trade longshots across Alpha/Bravo mounting walls, breach the 2-story multi-room Office, slide through Junkyard culverts past burned trucks and stacked cars, or vault onto Shanty Town roofs.',
      features: ['Night-Ops Floodlights', 'Slide-Through Culverts', 'Multi-Room 2F Office', 'Junkyard Wrecks & Shanty'],
      voidHazard: false,
      build: buildArenaShootHouse
    },
    {
      id: 'arena_highrise',
      name: 'Highrise',
      shortName: 'HIGHRISE',
      archetype: '6-Tower Skyline · Rooftop Grapple',
      pacing: 'Medium / Vertical Grapple',
      pacingKey: 'open',
      theme: 'highrise',
      tagline: 'Six staggered skyscraper towers, grounded tower crane, rooftop grapple gantries & urban wallrun billboards.',
      description: 'High-altitude metropolitan rooftop grapple arena suspended over a skyscraper abyss. Swing off the central tower crane and suspended cargo deck, thread through wide office windows, chain wallrun billboards between towers, or recover on lower steel catch decks.',
      features: ['6 Skyscraper Towers', 'Tower Crane & Cargo Deck', 'Wallrun Billboards', 'Lower Catch Decks'],
      voidHazard: true,
      build: buildArenaHighrise
    },
    {
      id: 'arena_terminal',
      name: 'Terminal',
      shortName: 'TERMINAL',
      archetype: 'Quarantined Airport · Night Rainstorm',
      pacing: 'Fast CQB / Multi-Tier Airport',
      pacingKey: 'cqb',
      theme: 'terminal',
      tagline: 'Overgrown rain-drenched airport at night with a crashed airliner, neon signage, speed-boost baggage tunnels & playable ATC tower.',
      description: 'Post-apocalyptic quarantined emergency airport under a moonlit nighttime rainstorm. Fight across rain-slicked tarmac puddles, overgrown skylights, and neon-lit concourses, breach the crashed airliner wedged into Terminal A, ride high-speed baggage conveyors, or hold the ATC tower and Hangar 04.',
      features: ['Night Rainstorm & Neon', 'Crashed Airliner Breach', 'Overgrown 4-Tier Terminal', 'Speed-Boost Conveyors'],
      voidHazard: false,
      build: buildArenaTerminal
    },
    {
      id: 'arena_summit',
      name: 'Summit',
      shortName: 'SUMMIT',
      archetype: 'Alpenglow Ski Resort & Twilight Radar Ridge',
      pacing: 'Large / Long-Range + Indoor CQB',
      pacingKey: 'open',
      theme: 'summit',
      tagline: 'Split-sunset alpine ridge: sunlit lower ski lodge & glass skybridge rising to a twilight brutalist radar base, connected snow tunnels & twin cable cars.',
      description: 'Requisitioned South-Tyrol ski resort fortified with brutalist radar arrays across three 10.2° groomed snow tiers. Battle from the sunlit lower lodge and cantilevered glass skybridge up through interconnected arched concrete snow tunnels into the twilight radar bunker and playable parabolic dish, or ride twin cliffside cable cars over dual fatal drops.',
      features: ['Split-Sunset Alpenglow', 'Playable Summit Radar', 'Twin Live Cable Cars', 'Connected Snow Tunnels'],
      voidHazard: true,
      build: buildArenaSummit
    },
    {
      id: 'arena_cargo',
      name: 'Cargo Port',
      shortName: 'CARGO PORT',
      archetype: 'Stormy Working Shipyard · Freighter & Container Yard',
      pacing: 'Fast CQB Yard + Mid-Range Ship',
      pacingKey: 'cqb',
      theme: 'cargo_port',
      tagline: 'Rain-slicked Shipment container terminal, moored MV Ironclad freighter, live rideable gantry crane & stormy harbor.',
      description: 'Weathered working port under stormy Wet Work skies pairing a tight rusted Shipment container yard with the moored MV Ironclad container freighter. Cross the fatal harbor channel via twin gangways, overhead grapples, or ride the live moving gantry crane.',
      features: ['Shipment Container Yard', 'MV Ironclad Freighter', 'Live Moving Crane', 'Stormy Working Harbor'],
      voidHazard: true,
      build: buildArenaCargo
    }
  ]);

  const api = {
    TACTICAL_MAPS,
    buildArenaMirage,
    buildArenaShootHouse,
    buildArenaHighrise,
    buildArenaTerminal,
    buildArenaSummit,
    buildArenaCargo
  };

  root.TacticalMapCatalog = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
