// Six Brand-New Iconic 3-Lane FPS Maps replacing legacy arenas,
// calibrated to VELOCITY movement speed (14 m/s base, 10-14s cross-map rotations),
// rendered in stylized Valorant high-readability matte PBR materials with detailed interiors,
// natural Titanfall wallrun/grapple architecture, zero jump pads/void gimmicks, and full horizon worlds.
//
// 1. MIRAGE CITADEL (arena_mirage)     — 196m x 184m Sun-Baked Desert Bazaar & Citadel
// 2. SHOOT HOUSE    (arena_shoothouse) — 164m x 134m Tactical Military Killhouse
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
  // MAP 3: MIRAGE CITADEL (arena_mirage) — 196m x 184m Desert Bazaar & Citadel
  // =========================================================================
  function buildArenaMirage(opts) {
    const wb = getBuilder(opts, 'mirage');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#2a72bf', mid: '#7cbbe8', horizon: '#f2e0c4', ground: '#c7a47a', sun: '#fff4cf'
      });

      const stoneFloor = art.getMat('sandstone', 0xd8c3a0, { roughness: 0.90, tileSize: 8 });
      const plasterWarm = art.getMat('stucco', 0xe5d3b5, { roughness: 0.86, tileSize: 6 });
      const plasterOchre = art.getMat('stucco', 0xd4a973, { roughness: 0.86, tileSize: 6 });
      const brickTerra = art.getMat('brick', 0xb86646, { roughness: 0.86, tileSize: 4 });
      const cobaltTrim = art.getMat('solid', 0x32739e, { roughness: 0.72, metalness: 0.1 });
      const woodMat = art.getMat('wood', 0x8a6443, { roughness: 0.86, tileSize: 4 });
      const darkStone = art.getMat('sandstone', 0x8f775c, { roughness: 0.88, tileSize: 6 });

      art.addDesertHorizon(wb, 136, 0xd8b88c, 0xb88b60);

      // Main 196m x 184m sandstone compound slab (x: -98..+98, z: -92..+92)
      wb.addBox(0, -0.5, 0, 196, 1.0, 184, stoneFloor, true);

      // Perimeter fortified citadel walls (E/W trimmed so 4 corners NEVER Z-fight!)
      wb.addBox(0, 4.2, -91.5, 196, 8.4, 1.2, plasterWarm, true);
      wb.addBox(0, 4.2, 91.5, 196, 8.4, 1.2, plasterWarm, true);
      wb.addBox(-97.5, 4.2, 0, 1.2, 8.4, 181.6, plasterWarm, true);
      wb.addBox(97.5, 4.2, 0, 1.2, 8.4, 181.6, plasterWarm, true);

      // Natural architectural wallrun shear walls on Mid & Outer flanks
      art.addWallrunShearWall(wb, -30, 0, 18, 28, 5.2, 0, 0xd4c2a5, 0x32739e);
      art.addWallrunShearWall(wb, 30, 0, -6, 28, 5.2, 0, 0xd4c2a5, 0xd66b3a);

      // -----------------------------------------------------------------------
      // WEST LANE: 2-Story B-Apartments + B-Site Courtyard + Market Shop
      // -----------------------------------------------------------------------
      // Enterable 2-Story Apartments (parapetH: 0 on 1st floor so nothing stabs through 2nd floor!)
      wb.addBuilding(-72, 0, 18, 28, 5.2, 46, {
        wallMat: plasterWarm, floorMat: stoneFloor, roofMat: woodMat, trimMat: brickTerra,
        parapetH: 0,
        doors: [
          { side: 'S', offset: 0, width: 5.0, height: 4.2 },
          { side: 'E', offset: 8, width: 4.6, height: 4.0 },
          { side: 'N', offset: 0, width: 5.0, height: 4.2 }
        ],
        windows: [{ side: 'E', offset: -8, width: 5.6, sillH: 1.24, headH: 3.7 }]
      });
      // Apartments 2nd floor overlooking B-Site Courtyard!
      wb.addBuilding(-72, 5.2, 10, 26, 5.0, 34, {
        wallMat: plasterOchre, floorMat: woodMat, roofMat: brickTerra, trimMat: cobaltTrim,
        doors: [
          { side: 'N', offset: 0, width: 5.4, height: 4.0 }, // B-Apps Balcony Exit!
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ],
        windows: [
          { side: 'N', offset: -7.5, width: 4.6, sillH: 1.24, headH: 3.6 },
          { side: 'E', offset: -4, width: 5.4, sillH: 1.24, headH: 3.6 }
        ]
      });
      // Wide smooth stairs into Apartments 2nd floor + B-Balcony cleanly outside 1st floor north face (z = -5.2)
      wb.addStaircase(-72, 0.0, 48, -72, 5.2, 27.4, 4.6, stoneFloor);
      wb.addBox(-72, 4.9, -11.4, 22, 0.58, 7.6, woodMat, true); // B-Apps Balcony deck
      wb.addBox(-72, 5.2 + 0.63, -15.0, 12, 1.24, 0.4, cobaltTrim, true); // Balcony headglitch rail
      wb.addStaircase(-82, 0.0, -24, -82, 5.2, -15.3, 4.2, stoneFloor);

      // B-Site Courtyard (x = -70, z = -40): Pillar arches, Van cover, Bench & Market Shop
      art.addSignBoard(wb, -96.5, 4.4, -40, 7.5, 3.2, Math.PI * 0.5, '#2b5e82', '#f7f1e3', 'SITE B', 'BAZAAR');
      wb.addBox(-66, 2.2, -40, 3.4, 4.4, 3.4, brickTerra, true); // B-Site central pillar
      wb.addBox(-78, 0.64, -56, 7.6, 1.28, 2.2, darkStone, true); // Bench headglitch
      art.addRetroSedan(wb, -56, -24, 0.35, 0x3b7a8c); // Iconic B-Van / Truck cover!
      // Market Shop linking CT-Spawn to B-Site
      wb.addBuilding(-42, 0, -56, 24, 5.2, 24, {
        wallMat: plasterWarm, floorMat: stoneFloor, roofMat: darkStone, trimMat: cobaltTrim,
        doors: [
          { side: 'W', offset: 2, width: 4.8, height: 4.0 },
          { side: 'N', offset: 0, width: 4.8, height: 4.0 },
          { side: 'E', offset: -2, width: 4.6, height: 4.0 }
        ],
        windows: [{ side: 'W', offset: -6, width: 4.6, sillH: 1.24, headH: 3.6 }]
      });

      // -----------------------------------------------------------------------
      // CENTER LANE: Top Mid, Mid Boxes, Sniper's Nest Window, Catwalk & Connector
      // -----------------------------------------------------------------------
      // Top Mid stacked cover boxes (textbook Mirage mid duels!)
      wb.addBox(-6, 0.64, 30, 5.6, 1.28, 3.2, woodMat, true);
      wb.addBox(8, 1.35, 22, 4.2, 2.7, 4.2, woodMat, true);
      wb.addBox(-14, 0.64, -4, 4.6, 1.28, 4.6, darkStone, true);
      wb.addBox(12, 0.64, 2, 5.2, 1.28, 2.4, plasterOchre, true);

      // Elevated Mid Sniper's Nest Window House (inset foundation slightly so zero coplanar seam!)
      wb.addBox(0, 2.09, -42, 23.6, 4.18, 17.6, darkStone, true);
      wb.addBuilding(0, 4.2, -42, 24, 5.0, 18, {
        wallMat: plasterOchre, floorMat: stoneFloor, roofMat: brickTerra, trimMat: cobaltTrim,
        doors: [
          { side: 'N', offset: 0, width: 5.0, height: 4.0 },
          { side: 'W', offset: 0, width: 4.6, height: 4.0 },
          { side: 'E', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [{ side: 'S', offset: 0, width: 7.4, sillH: 1.24, headH: 3.7 }] // ICONIC MID SNIPER WINDOW!
      });
      wb.addStaircase(0, 0.0, -64, 0, 4.2, -51.1, 4.8, stoneFloor); // CT ramp up to Window
      wb.addStaircase(-24, 0.0, -38, -12.1, 4.2, -42, 4.4, stoneFloor); // Short/Catwalk stair into Window

      // Connector Building (x = +32, z = -22) linking Mid cleanly to A-Site!
      wb.addBuilding(32, 0, -22, 16, 5.4, 30, {
        wallMat: plasterWarm, floorMat: stoneFloor, roofMat: plasterOchre, trimMat: brickTerra,
        doors: [
          { side: 'W', offset: 6, width: 5.0, height: 4.2 },
          { side: 'E', offset: -6, width: 5.0, height: 4.2 },
          { side: 'N', offset: 0, width: 4.6, height: 4.2 },
          { side: 'S', offset: 0, width: 4.6, height: 4.2 }
        ]
      });

      // -----------------------------------------------------------------------
      // EAST LANE: 2-Story Palace + A-Ramp + A-Site Plaza (Tetris, Triple, Ticket)
      // -----------------------------------------------------------------------
      // Enterable 2-Story Palace (parapetH: 0 on 1st floor!)
      wb.addBuilding(74, 0, 24, 28, 5.2, 42, {
        wallMat: plasterOchre, floorMat: stoneFloor, roofMat: woodMat, trimMat: brickTerra,
        parapetH: 0,
        doors: [
          { side: 'S', offset: 0, width: 5.0, height: 4.2 },
          { side: 'W', offset: -8, width: 4.8, height: 4.0 },
          { side: 'N', offset: 0, width: 5.0, height: 4.2 }
        ]
      });
      wb.addBuilding(74, 5.2, 18, 26, 5.0, 32, {
        wallMat: plasterWarm, floorMat: woodMat, roofMat: brickTerra, trimMat: cobaltTrim,
        doors: [
          { side: 'N', offset: 0, width: 6.4, height: 4.2 }, // Palace Balcony Exit over A-Site!
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ],
        windows: [{ side: 'W', offset: -4, width: 5.6, sillH: 1.24, headH: 3.6 }]
      });
      wb.addStaircase(74, 0.0, 52, 74, 5.2, 34.4, 4.6, stoneFloor);
      wb.addBox(74, 4.9, -2.2, 22, 0.58, 7.6, woodMat, true); // Palace Balcony cleanly outside 1st floor
      wb.addStaircase(84, 0.0, -14, 84, 5.2, -6.1, 4.2, stoneFloor);

      // A-Site Plaza (x = +66, z = -34): Tetris blocks, Triple Stack crates, Firebox & Ticket Booth!
      art.addSignBoard(wb, 96.3, 4.4, -36, 7.5, 3.2, -Math.PI * 0.5, '#b85432', '#f7f1e3', 'SITE A', 'CITADEL');
      // Tetris stepped blocks (clean separation — zero side overlap!)
      wb.addBox(54, 0.64, -14, 4.8, 1.28, 4.8, darkStone, true);
      wb.addBox(58.3, 1.35, -14, 3.6, 2.7, 3.6, darkStone, true);
      // Triple stack crates in center of A-Site (clean 2cm lift on top crate)
      wb.addBox(64, 1.6, -36, 4.2, 3.2, 4.2, woodMat, true);
      wb.addBox(68.4, 1.6, -36, 4.2, 3.2, 4.2, woodMat, true);
      wb.addBox(66.2, 4.22, -36, 4.0, 2.0, 4.0, woodMat, true);
      // Ticket Booth (CT-Side A-Site power spot!)
      wb.addBuilding(52, 0, -64, 12, 4.6, 12, {
        wallMat: cobaltTrim, trimMat: plasterWarm, roofMat: darkStone,
        doors: [{ side: 'N', offset: 0, width: 4.0, height: 3.6 }],
        windows: [{ side: 'S', offset: 0, width: 5.2, sillH: 1.24, headH: 3.4 }, { side: 'E', offset: 0, width: 4.6, sillH: 1.24, headH: 3.4 }]
      });

      // Spawn Protection Screens (South & North Bazaar Plazas)
      wb.addBox(-16, 1.8, 68, 14, 3.6, 1.4, plasterWarm, true);
      wb.addBox(18, 1.8, 68, 14, 3.6, 1.4, plasterWarm, true);
      wb.addBox(-14, 1.8, -72, 14, 3.6, 1.4, plasterWarm, true);
      wb.addBox(16, 1.8, -72, 14, 3.6, 1.4, plasterWarm, true);

      // Outside-the-fence Moroccan Citadel Domes & Minarets!
      if (root.THREE) {
        const domeGeo = new root.THREE.SphereGeometry(14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
        for (const [dx, dz] of [[-120, -108], [122, -102], [0, -130], [-126, 98], [124, 104]]) {
          wb.addBox(dx, 14, dz, 34, 28, 34, plasterWarm, false);
          const dome = new root.THREE.Mesh(domeGeo, brickTerra);
          dome.position.set(dx, 28, dz);
          wb.group.add(dome);
        }
      }
    }

    const teamASpawns = [
      { x: -12, y: 0.1, z: 80, yaw: Math.PI }, { x: 0, y: 0.1, z: 82, yaw: Math.PI },
      { x: 12, y: 0.1, z: 80, yaw: Math.PI }, { x: -34, y: 0.1, z: 78, yaw: Math.PI },
      { x: 34, y: 0.1, z: 78, yaw: Math.PI }, { x: -58, y: 0.1, z: 76, yaw: Math.PI },
      { x: 58, y: 0.1, z: 76, yaw: Math.PI }, { x: -24, y: 0.1, z: 84, yaw: Math.PI },
      { x: 24, y: 0.1, z: 84, yaw: Math.PI }, { x: -46, y: 0.1, z: 82, yaw: Math.PI },
      { x: 46, y: 0.1, z: 82, yaw: Math.PI }, { x: 0, y: 0.1, z: 74, yaw: Math.PI }
    ];
    const teamBSpawns = [
      { x: -12, y: 0.1, z: -80, yaw: 0 }, { x: 0, y: 0.1, z: -82, yaw: 0 },
      { x: 12, y: 0.1, z: -80, yaw: 0 }, { x: -34, y: 0.1, z: -78, yaw: 0 },
      { x: 34, y: 0.1, z: -78, yaw: 0 }, { x: -58, y: 0.1, z: -78, yaw: 0 },
      { x: 58, y: 0.1, z: -78, yaw: 0 }, { x: -24, y: 0.1, z: -84, yaw: 0 },
      { x: 24, y: 0.1, z: -84, yaw: 0 }, { x: -46, y: 0.1, z: -82, yaw: 0 },
      { x: 46, y: 0.1, z: -82, yaw: 0 }, { x: 0, y: 0.1, z: -74, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[1], teamBSpawns[1],
      { x: -72, y: 0.2, z: -42, yaw: -Math.PI * 0.5 },
      { x: 72, y: 0.2, z: -34, yaw: Math.PI * 0.5 },
      { x: -72, y: 5.3, z: 12, yaw: Math.PI },
      { x: 74, y: 5.3, z: 16, yaw: Math.PI },
      { x: 0, y: 4.3, z: -42, yaw: 0 },
      { x: 0, y: 0.1, z: 12, yaw: Math.PI },
      { x: -42, y: 0.2, z: -56, yaw: 0.4 },
      { x: 32, y: 0.2, z: -22, yaw: -0.4 },
      teamASpawns[5], teamBSpawns[6]
    ];
    const botNodes = [
      { x: 0, y: 0.1, z: 74 }, { x: -58, y: 0.1, z: 62 }, { x: 58, y: 0.1, z: 62 },
      { x: -72, y: 0.2, z: 18 }, { x: -72, y: 5.3, z: 10 }, { x: -70, y: 0.1, z: -38 },
      { x: -42, y: 0.2, z: -56 }, { x: 0, y: 0.1, z: 24 }, { x: 0, y: 0.1, z: -8 },
      { x: 0, y: 4.3, z: -42 }, { x: 32, y: 0.2, z: -22 }, { x: 74, y: 0.2, z: 24 },
      { x: 74, y: 5.3, z: 18 }, { x: 66, y: 0.1, z: -34 }, { x: 0, y: 0.1, z: -74 }
    ];

    const radarZones = [
      { x: -72, z: 18, w: 28, d: 46, color: 'rgba(212, 169, 115, 0.34)' }, // B-Apartments
      { x: -42, z: -56, w: 26, d: 24, color: 'rgba(184, 102, 70, 0.34)' }, // Market Shop
      { x: 0, z: -42, w: 26, d: 20, color: 'rgba(50, 115, 158, 0.36)' }, // Sniper Nest Window
      { x: 32, z: -22, w: 18, d: 26, color: 'rgba(212, 169, 115, 0.30)' }, // Connector
      { x: 74, z: 22, w: 26, d: 44, color: 'rgba(184, 102, 70, 0.36)' }, // A-Palace
      { x: 58, z: -36, w: 24, d: 24, color: 'rgba(148, 163, 184, 0.24)' } // A-Site Courtyard
    ];

    return {
      id: 'arena_mirage', theme: 'mirage', isArena: true, course: null,
      bound: 106, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -98, maxX: 98, minZ: -92, maxZ: 92 },
      previewWaypoints: [[-82, 34, 76], [82, 30, 72], [82, 34, -76], [-82, 30, -72]]
    };
  }

  // =========================================================================
  // MAP 4: SHOOT HOUSE (arena_shoothouse) — 164m x 134m Tactical Killhouse
  // =========================================================================
  function buildArenaShootHouse(opts) {
    const wb = getBuilder(opts, 'shoothouse');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#397ec4', mid: '#8ebee4', horizon: '#e4d8c1', ground: '#b69d7c', sun: '#fff5d9'
      });

      const dirtFloor = art.getMat('sand', 0xc4b399, { roughness: 0.92, tileSize: 10 });
      const concWall = art.getMat('concrete', 0xbab3a6, { roughness: 0.86, tileSize: 5 });
      const concDark = art.getMat('concrete', 0x6f757c, { roughness: 0.84, tileSize: 5 });
      const plywood = art.getMat('wood', 0xb59163, { roughness: 0.88, tileSize: 4 });
      const oliveMetal = art.getMat('corrugated', 0x5c6e58, { roughness: 0.78, metalness: 0.18, tileSize: 4 });
      const sandbag = art.getMat('sandstone', 0x9e8c6e, { roughness: 0.94, tileSize: 3 });

      art.addDesertHorizon(wb, 118, 0xcab492, 0xa88b68);
      wb.addBox(0, -0.5, 0, 164, 1.0, 134, dirtFloor, true);

      // Perimeter concrete proving-ground blast walls (E/W trimmed so corners never Z-fight!)
      wb.addBox(0, 3.6, -66.5, 164, 7.2, 1.0, concWall, true);
      wb.addBox(0, 3.6, 66.5, 164, 7.2, 1.0, concWall, true);
      wb.addBox(-81.5, 3.6, 0, 1.0, 7.2, 132.0, concWall, true);
      wb.addBox(81.5, 3.6, 0, 1.0, 7.2, 132.0, concWall, true);

      // Natural wallrun shear walls strictly inside perimeter walls
      art.addWallrunShearWall(wb, 0, 0, -65.4, 42, 5.2, Math.PI * 0.5, 0xa8a296, 0xd98c36);
      art.addWallrunShearWall(wb, 0, 0, 65.4, 42, 5.2, Math.PI * 0.5, 0xa8a296, 0x3b7a8c);

      // -----------------------------------------------------------------------
      // CENTER LANE: Main Street + Alpha & Bravo Sniper Mounting Headglitch Walls!
      // -----------------------------------------------------------------------
      // West (Alpha) & East (Bravo) iconic mounting walls (step-up deck behind -> exact 1.28m headglitch!)
      wb.addBox(-52, 1.65, 0, 1.4, 3.3, 18, concWall, true);
      wb.addBox(-54.6, 1.0, 0, 3.8, 2.0, 14, concDark, true); // Mounting ledge behind wall!
      wb.addStaircase(-59, 0.0, 0, -56.5, 2.0, 0, 4.4, concDark);

      wb.addBox(52, 1.65, 0, 1.4, 3.3, 18, concWall, true);
      wb.addBox(54.6, 1.0, 0, 3.8, 2.0, 14, concDark, true);
      wb.addStaircase(59, 0.0, 0, 56.5, 2.0, 0, 4.4, concDark);

      // Center Killhouse Plywood Archway & Tactical Cover (x = 0, z = 0)
      wb.addBuilding(0, 0, -2, 22, 4.8, 18, {
        wallMat: plywood, trimMat: concDark, roofMat: concDark,
        doors: [
          { side: 'W', offset: 0, width: 5.4, height: 4.0 },
          { side: 'E', offset: 0, width: 5.4, height: 4.0 },
          { side: 'N', offset: 0, width: 5.0, height: 4.0 },
          { side: 'S', offset: 0, width: 5.0, height: 4.0 }
        ]
      });
      wb.addBox(-24, 0.64, -4, 4.2, 1.28, 3.6, sandbag, true);
      wb.addBox(24, 0.64, 4, 4.2, 1.28, 3.6, sandbag, true);

      // -----------------------------------------------------------------------
      // NORTH LANE: Junkyard & Angled Shipping Containers (Fast SMG / Slide Lane!)
      // -----------------------------------------------------------------------
      art.addShippingContainer(wb, -28, 0, -38, 0.28, 0x5c6e58, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, 28, 0, -38, -0.26, 0xc77d38, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, 0, 0, -48, 0.04, 0x3b6e84, false, 15, 4.6, 4.4);
      art.addRetroSedan(wb, -46, -46, 0.5, 0x6f7a82);
      art.addRetroSedan(wb, 46, -46, -0.45, 0x9c4836);
      wb.addBox(-14, 0.64, -30, 5.2, 1.28, 1.8, sandbag, true);
      wb.addBox(14, 0.64, -30, 5.2, 1.28, 1.8, sandbag, true);

      // -----------------------------------------------------------------------
      // SOUTH LANE: Enterable 2-Story Killhouse Office + Twin CQB Breach Shacks!
      // -----------------------------------------------------------------------
      wb.addBuilding(0, 0, 36, 36, 5.2, 22, {
        wallMat: concWall, floorMat: concDark, roofMat: concDark, trimMat: oliveMetal,
        parapetH: 0,
        doors: [
          { side: 'W', offset: 0, width: 4.8, height: 4.0 },
          { side: 'E', offset: 0, width: 4.8, height: 4.0 },
          { side: 'N', offset: -8, width: 4.4, height: 4.0 },
          { side: 'N', offset: 8, width: 4.4, height: 4.0 },
          { side: 'S', offset: 0, width: 4.8, height: 4.0 }
        ]
      });
      // Second-Floor Office (iconic twin sniper windows overlooking Mid Street & Junkyard!)
      wb.addBuilding(0, 5.2, 36, 34, 5.0, 20, {
        wallMat: oliveMetal, floorMat: concDark, roofMat: concDark, trimMat: concWall,
        doors: [
          { side: 'W', offset: 0, width: 4.6, height: 4.0 },
          { side: 'E', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [
          { side: 'N', offset: -8, width: 6.4, sillH: 1.24, headH: 3.6 },
          { side: 'N', offset: 8, width: 6.4, sillH: 1.24, headH: 3.6 },
          { side: 'S', offset: 0, width: 6.2, sillH: 1.24, headH: 3.6 }
        ]
      });
      // Office interior briefing desks & cover
      wb.addBox(0, 5.2 + 0.63, 38, 8.0, 1.24, 2.2, plywood, true);
      wb.addBox(0, 0.63, 36, 6.4, 1.24, 2.4, plywood, true);
      // Twin wide smooth exterior Office staircases strictly outside 1st-floor walls (±18.2!)
      wb.addBox(-21.3, 4.9, 36, 6.0, 0.58, 8.0, concDark, true);
      wb.addStaircase(-35, 0.0, 36, -24.4, 5.2, 36, 4.4, concDark);
      wb.addBox(21.3, 4.9, 36, 6.0, 0.58, 8.0, concDark, true);
      wb.addStaircase(35, 0.0, 36, 24.4, 5.2, 36, 4.4, concDark);

      // Flanking CQB Breach Shacks (SW & SE)
      wb.addBuilding(-48, 0, 38, 16, 4.6, 16, {
        wallMat: plywood, trimMat: concDark, roofMat: concDark,
        doors: [{ side: 'N', offset: 0, width: 4.4, height: 3.8 }, { side: 'E', offset: 0, width: 4.4, height: 3.8 }, { side: 'W', offset: 0, width: 4.4, height: 3.8 }]
      });
      wb.addBuilding(48, 0, 38, 16, 4.6, 16, {
        wallMat: plywood, trimMat: concDark, roofMat: concDark,
        doors: [{ side: 'N', offset: 0, width: 4.4, height: 3.8 }, { side: 'W', offset: 0, width: 4.4, height: 3.8 }, { side: 'E', offset: 0, width: 4.4, height: 3.8 }]
      });

      // Spawn signs & perimeter military watchtowers outside the blast wall
      art.addSignBoard(wb, -80.5, 4.4, 0, 8.5, 3.2, Math.PI * 0.5, '#2b4d5c', '#f5efe2', 'ALPHA GATE', 'KILLHOUSE');
      art.addSignBoard(wb, 80.5, 4.4, 0, 8.5, 3.2, -Math.PI * 0.5, '#9e452b', '#f5efe2', 'BRAVO GATE', 'KILLHOUSE');
      for (const [tx, tz] of [[-96, -80], [96, -80], [-96, 80], [96, 80]]) {
        wb.addBox(tx, 9, tz, 6.5, 18, 6.5, concDark, false);
        wb.addBox(tx, 19.5, tz, 9.0, 3.6, 9.0, oliveMetal, false);
      }
    }

    const teamASpawns = [
      { x: -72, y: 0.1, z: 0, yaw: -Math.PI * 0.5 }, { x: -72, y: 0.1, z: -16, yaw: -Math.PI * 0.5 },
      { x: -72, y: 0.1, z: 16, yaw: -Math.PI * 0.5 }, { x: -68, y: 0.1, z: -36, yaw: -Math.PI * 0.45 },
      { x: -68, y: 0.1, z: 36, yaw: -Math.PI * 0.55 }, { x: -74, y: 0.1, z: -48, yaw: -Math.PI * 0.42 },
      { x: -74, y: 0.1, z: 48, yaw: -Math.PI * 0.58 }, { x: -64, y: 0.1, z: -12, yaw: -Math.PI * 0.5 },
      { x: -64, y: 0.1, z: 12, yaw: -Math.PI * 0.5 }, { x: -74, y: 0.1, z: -26, yaw: -Math.PI * 0.5 },
      { x: -74, y: 0.1, z: 26, yaw: -Math.PI * 0.5 }, { x: -66, y: 0.1, z: 0, yaw: -Math.PI * 0.5 }
    ];
    const teamBSpawns = [
      { x: 72, y: 0.1, z: 0, yaw: Math.PI * 0.5 }, { x: 72, y: 0.1, z: 16, yaw: Math.PI * 0.5 },
      { x: 72, y: 0.1, z: -16, yaw: Math.PI * 0.5 }, { x: 68, y: 0.1, z: 36, yaw: Math.PI * 0.55 },
      { x: 68, y: 0.1, z: -36, yaw: Math.PI * 0.45 }, { x: 74, y: 0.1, z: 48, yaw: Math.PI * 0.58 },
      { x: 74, y: 0.1, z: -48, yaw: Math.PI * 0.42 }, { x: 64, y: 0.1, z: 12, yaw: Math.PI * 0.5 },
      { x: 64, y: 0.1, z: -12, yaw: Math.PI * 0.5 }, { x: 74, y: 0.1, z: 26, yaw: Math.PI * 0.5 },
      { x: 74, y: 0.1, z: -26, yaw: Math.PI * 0.5 }, { x: 66, y: 0.1, z: 0, yaw: Math.PI * 0.5 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: 0, y: 5.3, z: 36, yaw: Math.PI },
      { x: 0, y: 0.1, z: -36, yaw: 0 },
      { x: -38, y: 0.1, z: -56, yaw: -0.4 },
      { x: 38, y: 0.1, z: -56, yaw: 0.4 },
      { x: -48, y: 0.2, z: 38, yaw: -Math.PI * 0.6 },
      { x: 48, y: 0.2, z: 38, yaw: Math.PI * 0.6 },
      teamASpawns[5], teamBSpawns[5],
      { x: 0, y: 0.1, z: 58, yaw: Math.PI },
      { x: 0, y: 0.1, z: -2, yaw: 0 }
    ];
    const botNodes = [
      { x: -68, y: 0.1, z: 0 }, { x: -64, y: 0.1, z: -36 }, { x: -64, y: 0.1, z: 36 },
      { x: -28, y: 0.2, z: -38 }, { x: 0, y: 0.1, z: -32 }, { x: 28, y: 0.2, z: -38 },
      { x: -32, y: 0.1, z: 0 }, { x: 0, y: 0.2, z: -2 }, { x: 32, y: 0.1, z: 0 },
      { x: -48, y: 0.2, z: 38 }, { x: 0, y: 0.2, z: 36 }, { x: 0, y: 5.3, z: 36 },
      { x: 48, y: 0.2, z: 38 }, { x: 64, y: 0.1, z: -36 }, { x: 68, y: 0.1, z: 0 }
    ];

    const radarZones = [
      { x: 0, z: 36, w: 46, d: 22, color: 'rgba(196, 108, 66, 0.36)' }, // 2-Story Command Office
      { x: -28, z: -38, w: 22, d: 20, color: 'rgba(100, 116, 139, 0.34)' }, // Shanty Killhouse West
      { x: 28, z: -38, w: 22, d: 20, color: 'rgba(100, 116, 139, 0.34)' }, // Shanty Killhouse East
      { x: 0, z: -2, w: 30, d: 18, color: 'rgba(212, 169, 115, 0.24)' }, // Center Courtyard
      { x: -48, z: 38, w: 18, d: 16, color: 'rgba(71, 128, 152, 0.32)' }, // Junkyard West
      { x: 48, z: 38, w: 18, d: 16, color: 'rgba(71, 128, 152, 0.32)' } // Shipping Bay East
    ];

    return {
      id: 'arena_shoothouse', theme: 'shoothouse', isArena: true, course: null,
      bound: 90, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -82, maxX: 82, minZ: -67, maxZ: 67 },
      previewWaypoints: [[-70, 28, -52], [70, 24, -52], [70, 28, 56], [-70, 26, 56]]
    };
  }

  // =========================================================================
  // MAP 5: HIGHRISE (arena_highrise) — 204m x 152m Skyscraper Rooftop & Crane
  // =========================================================================
  function buildArenaHighrise(opts) {
    const wb = getBuilder(opts, 'highrise');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#2560a3', mid: '#78b3de', horizon: '#d4e4f2', ground: '#788ea6', sun: '#fff8e2'
      });

      const roofConc = art.getMat('concrete', 0xa6b0ba, { roughness: 0.86, tileSize: 8 });
      const officeWall = art.getMat('concrete', 0xd6dde3, { roughness: 0.80, tileSize: 6 });
      const officeFloor = art.getMat('terrazzo', 0xc2ccd6, { roughness: 0.78, tileSize: 4 });
      const darkSteel = art.getMat('grate', 0x3b4856, { roughness: 0.64, metalness: 0.42, tileSize: 4 });
      const craneYel = art.getMat('solid', 0xe5a928, { roughness: 0.58, metalness: 0.24 });
      const blueGlass = art.getMat('solid', 0x357299, { roughness: 0.24, metalness: 0.35 });
      const redAccent = art.getMat('solid', 0xc9523b, { roughness: 0.66 });
      const heliPadMat = art.getMat('asphalt', 0x454f59, { roughness: 0.88, tileSize: 6 });

      art.addCitySkylineHorizon(wb, 152);

      // Main solid skyscraper rooftop deck (204m x 152m, sturdy concrete parapet all around — zero cheap void traps!)
      wb.addBox(0, -1.0, 0, 204, 2.0, 152, roofConc, true);
      // Tall exterior facade walls dropping down below the rooftop
      wb.addBox(0, -40, 0, 202, 78, 150, art.getMat('concrete', 0x627385, { tileSize: 12 }), false);
      // Perimeter rooftop parapet guardrails (E/W trimmed so 4 corners NEVER Z-fight!)
      wb.addBox(0, 0.75, -75.4, 204, 1.5, 1.0, darkSteel, true);
      wb.addBox(0, 0.75, 75.4, 204, 1.5, 1.0, darkSteel, true);
      wb.addBox(-101.4, 0.75, 0, 1.0, 1.5, 149.8, darkSteel, true);
      wb.addBox(101.4, 0.75, 0, 1.0, 1.5, 149.8, darkSteel, true);

      // -----------------------------------------------------------------------
      // WEST (APEX) & EAST (VERTEX) ENTERABLE 2-STORY OFFICE TOWERS
      // -----------------------------------------------------------------------
      function buildOfficeTower(sideSign, cx, accentMat, title) {
        const roofFace = sideSign < 0 ? 'E' : 'W';
        const backFace = sideSign < 0 ? 'W' : 'E';
        // Ground-Floor Corporate Lobby (parapetH: 0 so nothing stabs through 2nd floor!)
        wb.addBuilding(cx, 0, 0, 32, 5.4, 80, {
          wallMat: officeWall, floorMat: officeFloor, roofMat: officeFloor, trimMat: darkSteel,
          parapetH: 0,
          doors: [
            { side: roofFace, offset: 0, width: 6.4, height: 4.2 },
            { side: roofFace, offset: -24, width: 5.0, height: 4.2 },
            { side: roofFace, offset: 24, width: 5.0, height: 4.2 },
            { side: 'N', offset: 0, width: 5.4, height: 4.2 },
            { side: 'S', offset: 0, width: 5.4, height: 4.2 }
          ],
          windows: [
            { side: roofFace, offset: -12, width: 6.8, sillH: 1.24, headH: 3.8 },
            { side: roofFace, offset: 12, width: 6.8, sillH: 1.24, headH: 3.8 }
          ]
        });
        // Reception desk & office partition cover inside lobby
        wb.addBox(cx - sideSign * 4, 0.64, 0, 2.4, 1.28, 12.0, accentMat, true);
        wb.addBox(cx + sideSign * 4, 0.64, -18, 5.6, 1.28, 2.2, darkSteel, true);
        wb.addBox(cx + sideSign * 4, 0.64, 18, 5.6, 1.28, 2.2, darkSteel, true);

        // Second-Floor Executive Overlook (iconic glass sniper windows facing center rooftop!)
        wb.addBuilding(cx, 5.4, 0, 30, 5.2, 66, {
          wallMat: officeWall, floorMat: officeFloor, roofMat: roofConc, trimMat: accentMat,
          doors: [
            { side: 'N', offset: 0, width: 5.0, height: 4.0 },
            { side: 'S', offset: 0, width: 5.0, height: 4.0 }
          ],
          windows: [
            { side: roofFace, offset: 0, width: 10.0, sillH: 1.24, headH: 3.8 },
            { side: roofFace, offset: -18, width: 7.5, sillH: 1.24, headH: 3.8 },
            { side: roofFace, offset: 18, width: 7.5, sillH: 1.24, headH: 3.8 },
            { side: backFace, offset: 0, width: 8.0, sillH: 1.24, headH: 3.8 }
          ]
        });
        // Wide twin exterior staircases up to 2nd Floor North & South balconies (cleanly outside 1st floor roof!)
        wb.addBox(cx, 5.1, -37.2, 14, 0.58, 7.2, darkSteel, true);
        wb.addBox(cx, 5.1, 37.2, 14, 0.58, 7.2, darkSteel, true);
        wb.addStaircase(cx - sideSign * 16.5, 0.0, -37.2, cx - sideSign * 7.1, 5.4, -37.2, 4.6, darkSteel);
        wb.addStaircase(cx - sideSign * 16.5, 0.0, 37.2, cx - sideSign * 7.1, 5.4, 37.2, 4.6, darkSteel);

        // Corporate rooftop facade signage
        art.addSignBoard(wb, cx - sideSign * 15.8, 12.8, 0, 18, 4.2, sideSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
          sideSign < 0 ? '#1c4f73' : '#8f2d22', '#f5f7fa', title, 'CORPORATE TOWER');
      }

      buildOfficeTower(-1, -78, blueGlass, 'APEX CORP');
      buildOfficeTower(1, 78, redAccent, 'VERTEX LABS');

      // -----------------------------------------------------------------------
      // CENTER LANE: Raised Circular Helipad, HVAC Units & Generator Shacks
      // -----------------------------------------------------------------------
      wb.addBox(0, 0.45, 0, 28, 0.9, 28, heliPadMat, true);
      // Clean non-overlapping painted H (2 side bars + 1 trimmed crossbar strictly between them!)
      wb.addBox(-5.5, 0.95, 0, 2.2, 0.08, 12, craneYel, false);
      wb.addBox(5.5, 0.95, 0, 2.2, 0.08, 12, craneYel, false);
      wb.addBox(0, 0.95, 0, 8.76, 0.08, 2.2, craneYel, false);
      // Four smooth ramps onto Helipad
      wb.addRamp([-18, 0.0, 0], [-14.05, 0.9, 0], 8, darkSteel, 0.3);
      wb.addRamp([18, 0.0, 0], [14.05, 0.9, 0], 8, darkSteel, 0.3);
      wb.addRamp([0, 0.0, -18], [0, 0.9, -14.05], 8, darkSteel, 0.3);
      wb.addRamp([0, 0.0, 18], [0, 0.9, 14.05], 8, darkSteel, 0.3);

      // Twin Mid Rooftop Generator Shacks & HVAC Headglitch Cover
      wb.addBuilding(-28, 0, -24, 14, 4.6, 12, {
        wallMat: darkSteel, trimMat: craneYel, roofMat: roofConc,
        doors: [{ side: 'E', offset: 0, width: 4.2, height: 3.6 }, { side: 'S', offset: 0, width: 4.2, height: 3.6 }]
      });
      wb.addBuilding(28, 0, 24, 14, 4.6, 12, {
        wallMat: darkSteel, trimMat: craneYel, roofMat: roofConc,
        doors: [{ side: 'W', offset: 0, width: 4.2, height: 3.6 }, { side: 'N', offset: 0, width: 4.2, height: 3.6 }]
      });
      // Rooftop HVAC cover clusters & steel I-beams
      for (const [hx, hz] of [[-26, 18], [26, -18], [-44, 0], [44, 0], [0, -28], [0, 28]]) {
        wb.addBox(hx, 0.65, hz, 5.8, 1.3, 3.4, darkSteel, true);
      }
      // Architectural wallrun concrete shear panels flanking Mid
      art.addWallrunShearWall(wb, -14, 0, -36, 26, 4.8, Math.PI * 0.5, 0x9aa6b2, 0x2d7da8);
      art.addWallrunShearWall(wb, 14, 0, 36, 26, 4.8, Math.PI * 0.5, 0x9aa6b2, 0xe5a928);

      // -----------------------------------------------------------------------
      // SOUTH FLANK: Iconic Yellow Tower Crane Boom & Walkable Catwalk!
      // NORTH FLANK: Guarded Multi-Tier Construction Scaffolding Corridor!
      // -----------------------------------------------------------------------
      art.addTowerCrane(wb, -34, 0, 56, 7.6, 78, Math.PI * 0.5);
      // Wide stairs up to the crane boom from both West & East sides!
      wb.addStaircase(-54, 0.0, 56, -36.2, 7.6, 56, 4.0, darkSteel);
      wb.addStaircase(56, 0.0, 56, 38.2, 7.6, 56, 4.0, darkSteel);

      // North Flank Elevated Steel Maintenance Catwalk (y = 5.4m, wide & guarded!)
      wb.addThinDeck(0, 5.4, -56, 86, 6.2, darkSteel, 0.65);
      wb.addBox(0, 5.4 + 0.63, -59.0, 86, 1.24, 0.34, craneYel, true);
      wb.addBox(-24, 5.4 + 0.63, -53.0, 18, 1.24, 0.34, darkSteel, true);
      wb.addBox(24, 5.4 + 0.63, -53.0, 18, 1.24, 0.34, darkSteel, true);
      wb.addStaircase(-56, 0.0, -56, -43.1, 5.4, -56, 4.2, darkSteel);
      wb.addStaircase(56, 0.0, -56, 43.1, 5.4, -56, 4.2, darkSteel);
      // Ground-level protected maintenance tunnel corridor strictly under the North Catwalk (4.70 < 4.75!)
      wb.addBox(0, 2.35, -52.8, 34, 4.70, 0.6, officeWall, true);
      wb.addBox(-30, 2.35, -52.8, 12, 4.70, 0.6, officeWall, true);
      wb.addBox(30, 2.35, -52.8, 12, 4.70, 0.6, officeWall, true);
    }

    const teamASpawns = [
      { x: -82, y: 0.2, z: 0, yaw: -Math.PI * 0.5 }, { x: -82, y: 0.2, z: -18, yaw: -Math.PI * 0.5 },
      { x: -82, y: 0.2, z: 18, yaw: -Math.PI * 0.5 }, { x: -84, y: 0.2, z: -32, yaw: -Math.PI * 0.5 },
      { x: -84, y: 0.2, z: 32, yaw: -Math.PI * 0.5 }, { x: -78, y: 5.5, z: 0, yaw: -Math.PI * 0.5 },
      { x: -78, y: 5.5, z: -20, yaw: -Math.PI * 0.5 }, { x: -78, y: 5.5, z: 20, yaw: -Math.PI * 0.5 },
      { x: -92, y: 0.1, z: -52, yaw: -Math.PI * 0.45 }, { x: -92, y: 0.1, z: 52, yaw: -Math.PI * 0.55 },
      { x: -72, y: 0.2, z: -12, yaw: -Math.PI * 0.5 }, { x: -72, y: 0.2, z: 12, yaw: -Math.PI * 0.5 }
    ];
    const teamBSpawns = [
      { x: 82, y: 0.2, z: 0, yaw: Math.PI * 0.5 }, { x: 82, y: 0.2, z: 18, yaw: Math.PI * 0.5 },
      { x: 82, y: 0.2, z: -18, yaw: Math.PI * 0.5 }, { x: 84, y: 0.2, z: 32, yaw: Math.PI * 0.5 },
      { x: 84, y: 0.2, z: -32, yaw: Math.PI * 0.5 }, { x: 78, y: 5.5, z: 0, yaw: Math.PI * 0.5 },
      { x: 78, y: 5.5, z: 20, yaw: Math.PI * 0.5 }, { x: 78, y: 5.5, z: -20, yaw: Math.PI * 0.5 },
      { x: 92, y: 0.1, z: 52, yaw: Math.PI * 0.55 }, { x: 92, y: 0.1, z: -52, yaw: Math.PI * 0.45 },
      { x: 72, y: 0.2, z: 12, yaw: Math.PI * 0.5 }, { x: 72, y: 0.2, z: -12, yaw: Math.PI * 0.5 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: 0, y: 1.0, z: 0, yaw: 0 },
      { x: 0, y: 5.5, z: -56, yaw: 0 },
      { x: 0, y: 8.1, z: 56, yaw: Math.PI },
      { x: -28, y: 0.2, z: -24, yaw: -Math.PI * 0.4 },
      { x: 28, y: 0.2, z: 24, yaw: Math.PI * 0.6 },
      teamASpawns[5], teamBSpawns[5],
      { x: -48, y: 0.1, z: 42, yaw: -Math.PI * 0.6 },
      { x: 48, y: 0.1, z: -42, yaw: Math.PI * 0.4 },
      { x: 0, y: 0.1, z: -56, yaw: 0 }
    ];
    const botNodes = [
      { x: -78, y: 0.2, z: 0 }, { x: -78, y: 5.5, z: 0 }, { x: -46, y: 0.1, z: 0 },
      { x: -46, y: 0.1, z: -56 }, { x: 0, y: 5.5, z: -56 }, { x: 46, y: 0.1, z: -56 },
      { x: 0, y: 1.0, z: 0 }, { x: -24, y: 0.1, z: 26 }, { x: 24, y: 0.1, z: -26 },
      { x: -46, y: 0.1, z: 56 }, { x: 0, y: 8.1, z: 56 }, { x: 46, y: 0.1, z: 56 },
      { x: 46, y: 0.1, z: 0 }, { x: 78, y: 0.2, z: 0 }, { x: 78, y: 5.5, z: 0 }
    ];

    const radarZones = [
      { x: -78, z: 0, w: 32, d: 80, color: 'rgba(53, 114, 153, 0.36)' }, // APEX Corporate Tower
      { x: 78, z: 0, w: 32, d: 80, color: 'rgba(201, 82, 59, 0.36)' }, // VERTEX Corporate Tower
      { x: 0, z: 0, w: 28, d: 28, color: 'rgba(229, 169, 40, 0.30)' }, // Center Helipad
      { x: 0, z: 56, w: 86, d: 8, color: 'rgba(229, 169, 40, 0.42)' }, // South Tower Crane Boom
      { x: 0, z: -56, w: 86, d: 8, color: 'rgba(148, 163, 184, 0.30)' }, // North Steel Catwalk
      { x: -28, z: -24, w: 14, d: 12, color: 'rgba(100, 116, 139, 0.32)' }, // NW Generator Shack
      { x: 28, z: 24, w: 14, d: 12, color: 'rgba(100, 116, 139, 0.32)' } // SE Generator Shack
    ];

    return {
      id: 'arena_highrise', theme: 'highrise', isArena: true, course: null,
      bound: 112, killY: -18, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -102, maxX: 102, minZ: -76, maxZ: 76 },
      previewWaypoints: [[-86, 36, -64], [86, 32, -64], [86, 36, 66], [-86, 30, 66]]
    };
  }

  // =========================================================================
  // MAP 6: TERMINAL (arena_terminal) — 208m x 166m Airport Concourse & Airliner
  // =========================================================================
  function buildArenaTerminal(opts) {
    const wb = getBuilder(opts, 'terminal');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#3276bd', mid: '#8cbce4', horizon: '#e0eaf2', ground: '#8c99a6', sun: '#fff9e8'
      });

      const tarmacMat = art.getMat('asphalt', 0x525c66, { roughness: 0.90, tileSize: 10 });
      const terrazzo = art.getMat('terrazzo', 0xdedad0, { roughness: 0.78, tileSize: 5 });
      const wallWhite = art.getMat('stucco', 0xebeef2, { roughness: 0.80, tileSize: 6 });
      const slateSteel = art.getMat('concrete', 0x586878, { roughness: 0.78, tileSize: 6 });
      const tealAccent = art.getMat('solid', 0x2e7da8, { roughness: 0.62, metalness: 0.14 });
      const coralAccent = art.getMat('solid', 0xd64f3b, { roughness: 0.62, metalness: 0.14 });
      const woodTrim = art.getMat('wood', 0x9c7b58, { roughness: 0.84, tileSize: 4 });

      // Wide airport runway & mountain backdrop outside perimeter
      wb.addBox(0, -1.2, 0, 980, 1.4, 980, tarmacMat, false);
      // Distant Air Traffic Control Tower on the West horizon!
      wb.addBox(-154, 24, -68, 12, 48, 12, wallWhite, false);
      wb.addBox(-154, 52, -68, 22, 9, 22, slateSteel, false);
      wb.addBox(-154, 58, -68, 24, 2.5, 24, tealAccent, false);

      // Playable 208m x 166m Airport Floor: West Tarmac (-104..-28) + East Concourse (-28..+104)
      wb.addBox(-66, -0.5, 0, 76, 1.0, 166, tarmacMat, true);
      wb.addBox(38, -0.5, 0, 132, 1.0, 166, terrazzo, true);

      // Perimeter airport security fences & terminal exterior walls (E/W trimmed so corners NEVER Z-fight!)
      wb.addBox(0, 4.0, -82.5, 208, 8.0, 1.0, slateSteel, true);
      wb.addBox(0, 4.0, 82.5, 208, 8.0, 1.0, slateSteel, true);
      wb.addBox(-103.5, 3.0, 0, 1.0, 6.0, 163.8, slateSteel, true);
      wb.addBox(103.5, 5.5, 0, 1.0, 11.0, 163.8, wallWhite, true);

      // -----------------------------------------------------------------------
      // WEST LANE: Outdoor Tarmac + Full Composite Commercial Passenger Jet!
      // -----------------------------------------------------------------------
      art.addCommercialJet(wb, -68, 0, -4, 0.08);
      // Boarding Jetway Bridge linking Terminal Gate B2 straight into the Airplane cabin!
      wb.addThinDeck(-46, 3.2, 8, 34.4, 5.2, wallWhite, 0.55);
      wb.addBox(-46, 3.2 + 0.66, 5.5, 33.6, 1.28, 0.34, tealAccent, true);
      wb.addBox(-46, 3.2 + 0.66, 10.5, 33.6, 1.28, 0.34, tealAccent, true);
      // Smooth boarding stairs onto Jetway from tarmac & concourse sides
      wb.addStaircase(-34, 0.0, 22, -34, 3.2, 10.7, 4.4, slateSteel);
      wb.addStaircase(-68, 0.0, -32, -68, 3.2, -18.5, 4.4, slateSteel); // Rear tarmac airstairs into plane!
      // Tarmac baggage carts & fuel truck cover
      art.addRetroSedan(wb, -46, -42, 0.4, 0xe0a62f);
      art.addRetroSedan(wb, -84, 38, -0.3, 0xe0a62f);
      art.addShippingContainer(wb, -44, 0, 46, 0.15, 0x3b6e84, true, 14, 4.6, 4.2);

      // Terminal-to-Tarmac Glass Curtain Wall (x = -28) with 3 WIDE Gate Openings!
      wb.addBox(-28, 5.5, -58, 1.0, 11.0, 46, wallWhite, true);
      wb.addBox(-28, 5.5, -14, 1.0, 11.0, 22, wallWhite, true);
      wb.addBox(-28, 5.5, 28, 1.0, 11.0, 22, wallWhite, true);
      wb.addBox(-28, 5.5, 64, 1.0, 11.0, 34, wallWhite, true);
      art.addWallrunShearWall(wb, -26.8, 0, -58, 34, 5.2, 0, 0xd8e0e8, 0x2e7da8);

      // -----------------------------------------------------------------------
      // CENTER LANE: Vaulted Concourse, Security Checkpoint, Bookstore & Burger Bistro!
      // -----------------------------------------------------------------------
      // Security Metal Detector Archways & X-Ray Conveyors (zero lintel/post coplanar overlap!)
      for (const sx of [-6, 8, 22]) {
        wb.addBox(sx, 0.64, 0, 3.2, 1.28, 6.2, slateSteel, true); // X-ray conveyor headglitch!
        wb.addBox(sx + 5.2, 1.77, 0, 0.5, 3.54, 1.2, tealAccent, true); // Metal detector gate post
        wb.addBox(sx + 2.6, 3.80, 0, 5.6, 0.48, 1.22, tealAccent, false); // Overhead lintel strictly atop post
      }
      art.addSignBoard(wb, 8, 6.2, 0, 18, 3.2, 0, '#1e4a6b', '#f7fafc', 'SECURITY CHECKPOINT', 'GATES A1 - B4');

      // Enterable Bookstore (x = +14, z = +34) & Burger Bistro (x = -4, z = -38)
      wb.addBuilding(14, 0, 34, 24, 5.0, 20, {
        wallMat: wallWhite, floorMat: terrazzo, roofMat: slateSteel, trimMat: tealAccent,
        doors: [
          { side: 'N', offset: 0, width: 5.2, height: 4.0 },
          { side: 'W', offset: 0, width: 5.0, height: 4.0 },
          { side: 'E', offset: 0, width: 5.0, height: 4.0 }
        ],
        windows: [{ side: 'S', offset: 0, width: 6.4, sillH: 1.24, headH: 3.6 }]
      });
      wb.addBox(14, 0.64, 34, 8.0, 1.28, 2.2, woodTrim, true); // Book counter cover

      wb.addBuilding(-4, 0, -38, 24, 5.0, 20, {
        wallMat: wallWhite, floorMat: terrazzo, roofMat: slateSteel, trimMat: coralAccent,
        doors: [
          { side: 'S', offset: 0, width: 5.2, height: 4.0 },
          { side: 'W', offset: 0, width: 5.0, height: 4.0 },
          { side: 'E', offset: 0, width: 5.0, height: 4.0 }
        ],
        windows: [{ side: 'N', offset: 0, width: 6.4, sillH: 1.24, headH: 3.6 }]
      });
      wb.addBox(-4, 0.64, -38, 8.0, 1.28, 2.2, coralAccent, true); // Burger counter
      art.addSignBoard(wb, -4, 5.6, -27.3, 10, 2.4, 0, '#c9432e', '#fff7e8', 'BURGER TOWN', 'TERMINAL');

      // Concourse vaulted roof ribs (visual architectural rhythm overhead, open light!)
      for (const rz of [-60, -30, 0, 30, 60]) {
        wb.addBox(38, 12.2, rz, 129, 0.9, 1.8, slateSteel, false);
      }

      // -----------------------------------------------------------------------
      // EAST LANE: 2nd-Floor Mezzanine Galleria Overlook + Customs Flank Hallway!
      // -----------------------------------------------------------------------
      // Elevated Mezzanine Deck (x = +68, y = 5.6m, spanning z = -54..+54!)
      wb.addThinDeck(68, 5.6, 0, 32, 108, terrazzo, 0.7);
      // West-facing glass-and-steel overlook headglitch parapet overlooking the main concourse!
      wb.addBox(52.4, 5.6 + 0.63, -32, 0.4, 1.24, 34, tealAccent, true);
      wb.addBox(52.4, 5.6 + 0.63, 32, 0.4, 1.24, 34, tealAccent, true);
      wb.addBox(52.4, 5.6 + 0.63, 0, 0.4, 1.24, 16, slateSteel, true);
      // Support columns strictly beneath mezzanine underside (4.88 < 4.90!) & lounge seating cover
      for (const gz of [-42, -18, 18, 42]) {
        wb.addBox(54, 2.44, gz, 1.8, 4.88, 1.8, slateSteel, true);
        wb.addBox(74, 5.6 + 0.65, gz, 5.2, 1.26, 2.4, woodTrim, true);
      }
      // Grand Wide Escalator/Staircases at North & South ends of the Galleria
      wb.addStaircase(68, 0.0, 72, 68, 5.6, 54.1, 6.2, slateSteel);
      wb.addStaircase(68, 0.0, -72, 68, 5.6, -54.1, 6.2, slateSteel);
      // Mid-Concourse Stair up to Galleria
      wb.addStaircase(38, 0.0, 0, 51.9, 5.6, 0, 5.2, slateSteel);
      // Wallrun architectural concourse wall strictly inside East exterior wall
      art.addWallrunShearWall(wb, 102.3, 0, 0, 44, 5.4, 0, 0xd8e0e8, 0xd64f3b);
    }

    const teamASpawns = [
      { x: 12, y: 0.1, z: 72, yaw: Math.PI }, { x: 28, y: 0.1, z: 72, yaw: Math.PI },
      { x: -10, y: 0.1, z: 72, yaw: Math.PI }, { x: 46, y: 0.1, z: 72, yaw: Math.PI },
      { x: 84, y: 0.1, z: 70, yaw: Math.PI }, { x: -46, y: 0.1, z: 72, yaw: Math.PI },
      { x: -78, y: 0.1, z: 70, yaw: Math.PI }, { x: 0, y: 0.1, z: 76, yaw: Math.PI },
      { x: 36, y: 0.1, z: 76, yaw: Math.PI }, { x: 68, y: 0.1, z: 76, yaw: Math.PI },
      { x: -20, y: 0.1, z: 74, yaw: Math.PI }, { x: 20, y: 0.1, z: 68, yaw: Math.PI }
    ];
    const teamBSpawns = [
      { x: 12, y: 0.1, z: -72, yaw: 0 }, { x: 28, y: 0.1, z: -72, yaw: 0 },
      { x: -10, y: 0.1, z: -72, yaw: 0 }, { x: 46, y: 0.1, z: -72, yaw: 0 },
      { x: 84, y: 0.1, z: -70, yaw: 0 }, { x: -46, y: 0.1, z: -72, yaw: 0 },
      { x: -78, y: 0.1, z: -70, yaw: 0 }, { x: 0, y: 0.1, z: -76, yaw: 0 },
      { x: 36, y: 0.1, z: -76, yaw: 0 }, { x: 68, y: 0.1, z: -76, yaw: 0 },
      { x: -20, y: 0.1, z: -74, yaw: 0 }, { x: 20, y: 0.1, z: -68, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -68, y: 3.4, z: -4, yaw: 0 },
      { x: 68, y: 5.7, z: 0, yaw: Math.PI * 0.5 },
      { x: 14, y: 0.2, z: 34, yaw: Math.PI },
      { x: -4, y: 0.2, z: -38, yaw: 0 },
      { x: -46, y: 0.1, z: 16, yaw: -Math.PI * 0.5 },
      { x: 84, y: 0.1, z: 0, yaw: Math.PI * 0.5 },
      teamASpawns[5], teamBSpawns[5],
      { x: 68, y: 5.7, z: -36, yaw: 0.5 },
      { x: 68, y: 5.7, z: 36, yaw: Math.PI - 0.5 }
    ];
    const botNodes = [
      { x: 12, y: 0.1, z: 68 }, { x: -56, y: 0.1, z: 58 }, { x: -68, y: 3.4, z: -4 },
      { x: -56, y: 0.1, z: -58 }, { x: 14, y: 0.2, z: 34 }, { x: 8, y: 0.1, z: 0 },
      { x: -4, y: 0.2, z: -38 }, { x: 68, y: 5.7, z: 32 }, { x: 68, y: 5.7, z: 0 },
      { x: 68, y: 5.7, z: -32 }, { x: 84, y: 0.1, z: 0 }, { x: 12, y: 0.1, z: -68 }
    ];

    const radarZones = [
      { x: -68, z: -4, w: 16, d: 52, color: 'rgba(226, 232, 240, 0.42)' }, // Parked Commercial Jet
      { x: -46, z: 8, w: 36, d: 6, color: 'rgba(46, 125, 168, 0.36)' }, // Boarding Jetway
      { x: 8, z: 0, w: 34, d: 8, color: 'rgba(46, 125, 168, 0.28)' }, // Security Checkpoint
      { x: 14, z: 34, w: 24, d: 20, color: 'rgba(148, 163, 184, 0.34)' }, // Bookstore
      { x: -4, z: -38, w: 24, d: 20, color: 'rgba(214, 79, 59, 0.34)' }, // Burger Town
      { x: 68, z: 0, w: 32, d: 108, color: 'rgba(56, 189, 248, 0.24)' } // East Mezzanine Galleria
    ];

    return {
      id: 'arena_terminal', theme: 'terminal', isArena: true, course: null,
      bound: 112, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -104, maxX: 104, minZ: -83, maxZ: 83 },
      previewWaypoints: [[-88, 36, 68], [88, 32, 68], [88, 36, -68], [-88, 30, -68]]
    };
  }

  // =========================================================================
  // MAP 7: SUMMIT (arena_summit) — 194m x 162m Alpine Snow Military Compound
  // =========================================================================
  function buildArenaSummit(opts) {
    const wb = getBuilder(opts, 'summit');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#2a5f9e', mid: '#8cbde2', horizon: '#e4eef6', ground: '#b6c8d8', sun: '#fff8e8'
      });

      const snowMat = art.getMat('snow', 0xe2ecf4, { roughness: 0.88, tileSize: 10 });
      const concSlate = art.getMat('concrete', 0x738494, { roughness: 0.84, tileSize: 6 });
      const wallIce = art.getMat('stucco', 0xd2dde6, { roughness: 0.82, tileSize: 6 });
      const darkSteel = art.getMat('grate', 0x3b4956, { roughness: 0.66, metalness: 0.42, tileSize: 4 });
      const orangeMil = art.getMat('solid', 0xd65836, { roughness: 0.64, metalness: 0.14 });
      const tealMil = art.getMat('corrugated', 0x2e6f84, { roughness: 0.72, metalness: 0.2, tileSize: 4 });

      art.addAlpineHorizon(wb, 134);

      // Playable 194m x 162m Alpine Ridge Compound (x: -97..+97, z: -81..+81)
      wb.addBox(0, -0.5, 0, 194, 1.0, 162, snowMat, true);
      // Perimeter concrete snow-retaining walls (E/W trimmed so 4 corners NEVER Z-fight!)
      wb.addBox(0, 3.2, -80.5, 194, 6.4, 1.0, concSlate, true);
      wb.addBox(0, 3.2, 80.5, 194, 6.4, 1.0, concSlate, true);
      wb.addBox(-96.5, 3.2, 0, 1.0, 6.4, 159.8, concSlate, true);
      wb.addBox(96.5, 3.2, 0, 1.0, 6.4, 159.8, concSlate, true);

      // -----------------------------------------------------------------------
      // CENTER LANE: 2-Story Signal Command Center + Snow Courtyard & Snowcat!
      // -----------------------------------------------------------------------
      wb.addBuilding(0, 0, -6, 36, 5.4, 30, {
        wallMat: wallIce, floorMat: concSlate, roofMat: concSlate, trimMat: orangeMil,
        parapetH: 0,
        doors: [
          { side: 'N', offset: 0, width: 5.4, height: 4.2 },
          { side: 'S', offset: 0, width: 5.4, height: 4.2 },
          { side: 'W', offset: 0, width: 5.0, height: 4.2 },
          { side: 'E', offset: 0, width: 5.0, height: 4.2 }
        ],
        windows: [
          { side: 'S', offset: -10, width: 5.2, sillH: 1.24, headH: 3.7 },
          { side: 'S', offset: 10, width: 5.2, sillH: 1.24, headH: 3.7 }
        ]
      });
      // Command Center 2nd-Floor Control Bridge (panoramic overlook windows!)
      wb.addBuilding(0, 5.4, -6, 32, 5.2, 24, {
        wallMat: tealMil, floorMat: concSlate, roofMat: darkSteel, trimMat: orangeMil,
        doors: [
          { side: 'W', offset: 0, width: 4.8, height: 4.0 },
          { side: 'E', offset: 0, width: 4.8, height: 4.0 }
        ],
        windows: [
          { side: 'S', offset: 0, width: 11.0, sillH: 1.24, headH: 3.8 },
          { side: 'N', offset: 0, width: 11.0, sillH: 1.24, headH: 3.8 }
        ]
      });
      // Console cover & twin wide stairs into Command 2nd Floor
      wb.addBox(0, 5.4 + 0.65, -6, 10.0, 1.26, 2.4, darkSteel, true);
      wb.addBox(0, 0.64, -6, 8.0, 1.28, 2.4, darkSteel, true);
      wb.addStaircase(-28, 0.0, -6, -18.2, 5.4, -6, 4.4, darkSteel);
      wb.addStaircase(28, 0.0, -6, 18.2, 5.4, -6, 4.4, darkSteel);
      art.addSignBoard(wb, 0, 12.4, 6.4, 14, 3.0, 0, '#224c63', '#f5f8fa', 'SUMMIT COMMAND', 'SIGNAL POST 04');

      // Snow Courtyard props: Armored Snowcat & military supply crates
      art.addSnowcat(wb, -14, 0, 32, 0.35);
      art.addShippingContainer(wb, 18, 0, 32, -0.22, 0xd65836, true, 14, 4.6, 4.2);
      wb.addBox(0, 0.64, -38, 6.4, 1.28, 2.2, concSlate, true);

      // -----------------------------------------------------------------------
      // WEST LANE: Multi-Room Server Facility & Data Center Wing
      // -----------------------------------------------------------------------
      wb.addBuilding(-64, 0, 0, 32, 5.6, 78, {
        wallMat: concSlate, floorMat: darkSteel, roofMat: concSlate, trimMat: tealMil,
        doors: [
          { side: 'N', offset: 0, width: 5.4, height: 4.2 },
          { side: 'S', offset: 0, width: 5.4, height: 4.2 },
          { side: 'E', offset: 0, width: 5.4, height: 4.2 },
          { side: 'E', offset: -22, width: 4.8, height: 4.2 },
          { side: 'E', offset: 22, width: 4.8, height: 4.2 }
        ]
      });
      // Rhythmic server rack cover inside Data Center
      for (const sz of [-24, -8, 8, 24]) {
        wb.addBox(-68, 1.4, sz, 2.2, 2.8, 6.4, darkSteel, true);
        wb.addBox(-58, 0.64, sz, 2.2, 1.28, 5.2, tealMil, true);
      }
      // Roof access stair on South Server Wing
      wb.addStaircase(-64, 0.0, 52, -64, 5.6, 39.2, 4.6, darkSteel);

      // -----------------------------------------------------------------------
      // EAST LANE: Wide Mountain Steel Catwalk + Radar Dome Station + Helipad!
      // -----------------------------------------------------------------------
      wb.addThinDeck(64, 4.8, 0, 14, 92, darkSteel, 0.65);
      wb.addBox(70.8, 4.8 + 0.63, 0, 0.4, 1.24, 92, orangeMil, true); // Safety guardrail
      wb.addBox(57.2, 4.8 + 0.63, -24, 0.4, 1.24, 24, concSlate, true);
      wb.addBox(57.2, 4.8 + 0.63, 24, 0.4, 1.24, 24, concSlate, true);
      wb.addStaircase(64, 0.0, 62, 64, 4.8, 46.1, 4.8, darkSteel);
      wb.addStaircase(64, 0.0, -62, 64, 4.8, -46.1, 4.8, darkSteel);
      wb.addStaircase(44, 0.0, 0, 56.9, 4.8, 0, 4.4, darkSteel);

      // Wallrun concrete retaining walls strictly inside perimeter walls
      art.addWallrunShearWall(wb, 95.3, 0, 0, 48, 5.2, 0, 0x9eb0bf, 0xd65836);
      art.addWallrunShearWall(wb, -95.3, 0, 0, 48, 5.2, 0, 0x9eb0bf, 0x2e6f84);

      // Iconic Alpine Radar Domes & Pine Groves!
      art.addRadarDish(wb, 66, 0, -64, 1.15, 0.4);
      art.addRadarDish(wb, -74, 0, -62, 1.0, -0.6);
      // South Helipad Deck
      wb.addBox(42, 0.35, 62, 24, 0.7, 24, darkSteel, true);
      wb.addBox(42, 0.74, 62, 10, 0.06, 2.0, orangeMil, false);
      // Stylized snow-dusted pine trees framing the perimeter
      for (const [px, pz, sc] of [[-110, -45, 1.6], [-112, 30, 1.9], [112, -35, 1.7], [110, 44, 1.8], [-35, -96, 1.7], [38, 96, 1.6]]) {
        art.addStylizedPine(wb, px, 0, pz, sc);
      }
    }

    const teamASpawns = [
      { x: 0, y: 0.1, z: 70, yaw: Math.PI }, { x: -18, y: 0.1, z: 70, yaw: Math.PI },
      { x: 18, y: 0.1, z: 70, yaw: Math.PI }, { x: -42, y: 0.1, z: 68, yaw: Math.PI },
      { x: 42, y: 0.8, z: 62, yaw: Math.PI }, { x: -64, y: 0.1, z: 68, yaw: Math.PI },
      { x: 72, y: 0.1, z: 68, yaw: Math.PI }, { x: -10, y: 0.1, z: 74, yaw: Math.PI },
      { x: 10, y: 0.1, z: 74, yaw: Math.PI }, { x: -30, y: 0.1, z: 72, yaw: Math.PI },
      { x: 30, y: 0.1, z: 72, yaw: Math.PI }, { x: 0, y: 0.1, z: 62, yaw: Math.PI }
    ];
    const teamBSpawns = [
      { x: 0, y: 0.1, z: -70, yaw: 0 }, { x: -18, y: 0.1, z: -70, yaw: 0 },
      { x: 18, y: 0.1, z: -70, yaw: 0 }, { x: -42, y: 0.1, z: -68, yaw: 0 },
      { x: 42, y: 0.1, z: -68, yaw: 0 }, { x: -54, y: 0.1, z: -68, yaw: 0 },
      { x: 48, y: 0.1, z: -58, yaw: 0 }, { x: -10, y: 0.1, z: -74, yaw: 0 },
      { x: 10, y: 0.1, z: -74, yaw: 0 }, { x: -30, y: 0.1, z: -72, yaw: 0 },
      { x: 30, y: 0.1, z: -72, yaw: 0 }, { x: 0, y: 0.1, z: -62, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: 0, y: 5.5, z: -6, yaw: 0 },
      { x: -64, y: 0.2, z: 0, yaw: -Math.PI * 0.5 },
      { x: 64, y: 4.9, z: 0, yaw: Math.PI * 0.5 },
      { x: -36, y: 0.1, z: 24, yaw: -Math.PI * 0.7 },
      { x: 36, y: 0.1, z: -24, yaw: Math.PI * 0.3 },
      { x: -64, y: 5.7, z: 18, yaw: Math.PI },
      teamASpawns[4], teamBSpawns[4],
      { x: 64, y: 4.9, z: -32, yaw: 0.3 },
      { x: 64, y: 4.9, z: 32, yaw: Math.PI - 0.3 }
    ];
    const botNodes = [
      { x: 0, y: 0.1, z: 66 }, { x: -64, y: 0.2, z: 32 }, { x: -64, y: 0.2, z: 0 },
      { x: -64, y: 0.2, z: -32 }, { x: 0, y: 0.1, z: 32 }, { x: 0, y: 0.2, z: -6 },
      { x: 0, y: 5.5, z: -6 }, { x: 0, y: 0.1, z: -42 }, { x: 64, y: 4.9, z: 32 },
      { x: 64, y: 4.9, z: 0 }, { x: 64, y: 4.9, z: -32 }, { x: 0, y: 0.1, z: -66 }
    ];

    const radarZones = [
      { x: 0, z: -6, w: 36, d: 30, color: 'rgba(46, 111, 132, 0.38)' }, // Signal Command Center
      { x: -64, z: 0, w: 32, d: 78, color: 'rgba(115, 132, 148, 0.36)' }, // West Server Wing
      { x: 64, z: 0, w: 14, d: 92, color: 'rgba(214, 88, 54, 0.34)' }, // East Steel Catwalk
      { x: 66, z: -64, w: 18, d: 18, color: 'rgba(226, 232, 240, 0.36)' }, // NE Radar Dome
      { x: 42, z: 62, w: 24, d: 24, color: 'rgba(100, 116, 139, 0.32)' } // South Helipad
    ];

    return {
      id: 'arena_summit', theme: 'summit', isArena: true, course: null,
      bound: 106, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -97, maxX: 97, minZ: -81, maxZ: 81 },
      previewWaypoints: [[-82, 34, 68], [82, 30, 68], [82, 34, -68], [-82, 30, -68]]
    };
  }

  // =========================================================================
  // MAP 8: CARGO PORT (arena_cargo) — 200m x 168m Container Port & Warehouse
  // =========================================================================
  function buildArenaCargo(opts) {
    const wb = getBuilder(opts, 'cargo_port');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#326694', mid: '#86b0cf', horizon: '#d6e1ea', ground: '#6d8294', sun: '#fff4da'
      });

      const pierConc = art.getMat('concrete', 0x9aa4ad, { roughness: 0.88, tileSize: 8 });
      const asphaltYard = art.getMat('asphalt', 0x545f69, { roughness: 0.90, tileSize: 8 });
      const warehouseWall = art.getMat('corrugated', 0x627382, { roughness: 0.78, metalness: 0.22, tileSize: 6 });
      const warehouseFloor = art.getMat('concrete', 0x859099, { roughness: 0.86, tileSize: 6 });
      const darkSteel = art.getMat('grate', 0x36424d, { roughness: 0.64, metalness: 0.45, tileSize: 4 });
      const safetyOchre = art.getMat('solid', 0xd89336, { roughness: 0.62, metalness: 0.16 });
      const portTeal = art.getMat('solid', 0x2e6e7e, { roughness: 0.68, metalness: 0.16 });
      const crateWood = art.getMat('wood', 0x9e7d54, { roughness: 0.86, tileSize: 4 });

      art.addHarborHorizon(wb, 100);

      // Main 200m x 168m Port Deck (x: -100..+100, z: -84..+84)
      wb.addBox(0, -0.5, 0, 200, 1.0, 168, asphaltYard, true);
      // Concrete Waterfront Pier Strip along East edge (x = +62..+100)
      wb.addBox(81, 0.04, 0, 38, 0.12, 166, pierConc, false);

      // Perimeter Port Walls (E/W trimmed cleanly so 4 corners NEVER Z-fight!)
      wb.addBox(0, 3.6, -83.5, 200, 7.2, 1.0, warehouseWall, true);
      wb.addBox(0, 3.6, 83.5, 200, 7.2, 1.0, warehouseWall, true);
      wb.addBox(-99.5, 3.6, 0, 1.0, 7.2, 165.8, warehouseWall, true);
      wb.addBox(99.5, 0.72, 0, 1.2, 1.44, 165.8, pierConc, true); // Harbor quay barrier overlooking moored freighter!

      // -----------------------------------------------------------------------
      // WEST LANE: Enterable 2-Story Logistics Warehouse & Office Mezzanine
      // -----------------------------------------------------------------------
      wb.addBuilding(-68, 0, 0, 38, 11.4, 92, {
        wallMat: warehouseWall, floorMat: warehouseFloor, roofMat: darkSteel, trimMat: safetyOchre,
        doors: [
          { side: 'N', offset: 0, width: 8.4, height: 5.2 },
          { side: 'S', offset: 0, width: 8.4, height: 5.2 },
          { side: 'E', offset: -26, width: 7.4, height: 5.0 },
          { side: 'E', offset: 0, width: 7.4, height: 5.0 },
          { side: 'E', offset: 26, width: 7.4, height: 5.0 }
        ],
        windows: [
          { side: 'E', offset: -14, width: 6.4, sillH: 6.8, headH: 9.6 },
          { side: 'E', offset: 14, width: 6.4, sillH: 6.8, headH: 9.6 }
        ]
      });
      // Warehouse 2nd-Floor Office Mezzanine (y = 5.8m, cleanly aligned with Gantry Catwalk!)
      wb.addThinDeck(-60, 5.8, 0, 18, 54, darkSteel, 0.65);
      wb.addBox(-68.6, 5.8 + 0.63, 0, 0.4, 1.24, 52, safetyOchre, true);
      wb.addStaircase(-60, 0.0, 40, -60, 5.8, 27.1, 4.6, darkSteel);
      wb.addStaircase(-60, 0.0, -40, -60, 5.8, -27.1, 4.6, darkSteel);
      // Interior pallet racks & forklift cover inside warehouse
      for (const pz of [-22, 0, 22]) {
        wb.addBox(-78, 1.5, pz, 5.6, 3.0, 4.2, crateWood, true);
      }
      wb.addBox(-56, 0.64, -12, 4.2, 1.28, 3.6, crateWood, true);
      wb.addBox(-56, 0.64, 12, 4.2, 1.28, 3.6, crateWood, true);

      // -----------------------------------------------------------------------
      // CENTER LANE: Valorant Color-Coded Container Yard + Overhead Gantry Bridge!
      // -----------------------------------------------------------------------
      // Wide clean 10-14m lanes between angled & walk-through containers
      art.addShippingContainer(wb, -20, 0, -28, 0.14, 0x2e6e7e, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, -20, 0, 28, -0.14, 0xc9523b, true, 16, 4.8, 4.4);
      art.addShippingContainer(wb, 8, 0, -34, -0.18, 0xd89336, false, 16, 4.6, 4.4);
      art.addShippingContainer(wb, 8, 0, 34, 0.18, 0x3b5875, false, 16, 4.6, 4.4);
      art.addShippingContainer(wb, 0, 0, 0, 0.0, 0xb84938, true, 18, 5.0, 4.5); // Central walk-through container!
      art.addShippingContainer(wb, 32, 0, -16, 0.08, 0x2e6e7e, false, 14, 4.6, 4.4);
      art.addShippingContainer(wb, 32, 0, 16, -0.08, 0xd89336, false, 14, 4.6, 4.4);

      // Overhead Walkable Steel Gantry Catwalk trimmed strictly between Warehouse Mezzanine (-50.9) and Harbor Control (+56.7)!
      wb.addThinDeck(2.9, 5.8, 0, 107.6, 5.8, darkSteel, 0.65);
      wb.addBox(2.9, 5.8 + 0.63, -2.7, 94, 1.24, 0.34, safetyOchre, true);
      wb.addBox(2.9, 5.8 + 0.63, 2.7, 94, 1.24, 0.34, safetyOchre, true);
      // Support steel H-columns strictly under Gantry underside (5.12 < 5.15!)
      for (const gx of [-32, 20]) {
        wb.addBox(gx, 2.56, -2.6, 0.85, 5.12, 0.85, darkSteel, true);
        wb.addBox(gx, 2.56, 2.6, 0.85, 5.12, 0.85, darkSteel, true);
      }
      // Mid-yard stairs straight up to the Gantry Catwalk
      wb.addStaircase(20, 0.0, -18, 20, 5.8, -3.0, 4.2, darkSteel);
      wb.addStaircase(-26, 0.0, 18, -26, 5.8, 3.0, 4.2, darkSteel);

      // -----------------------------------------------------------------------
      // EAST LANE: Harbor Pier Promenade & 2-Story Customs Control Building
      // -----------------------------------------------------------------------
      wb.addBuilding(68, 0, 0, 22, 5.8, 34, {
        wallMat: pierConc, floorMat: warehouseFloor, roofMat: darkSteel, trimMat: portTeal,
        parapetH: 0,
        doors: [
          { side: 'N', offset: 0, width: 4.8, height: 4.0 },
          { side: 'S', offset: 0, width: 4.8, height: 4.0 },
          { side: 'W', offset: 0, width: 5.0, height: 4.0 },
          { side: 'E', offset: 0, width: 4.6, height: 4.0 }
        ],
        windows: [{ side: 'W', offset: -10, width: 5.0, sillH: 1.24, headH: 3.6 }, { side: 'W', offset: 10, width: 5.0, sillH: 1.24, headH: 3.6 }]
      });
      // Control House Roof Overlook Guardrail strictly atop roof
      wb.addBox(78.6, 5.8 + 0.63, 0, 0.4, 1.24, 34, safetyOchre, true);
      wb.addStaircase(68, 0.0, 32, 68, 5.8, 17.3, 4.4, darkSteel);
      wb.addStaircase(68, 0.0, -32, 68, 5.8, -17.3, 4.4, darkSteel);
      art.addSignBoard(wb, 56.3, 8.8, 0, 12, 3.0, -Math.PI * 0.5, '#245266', '#f5efe2', 'PIER 09', 'HARBOR CONTROL');

      // Pier bollard/crate cover & wallrun shear walls strictly inside perimeter walls
      for (const bz of [-54, -36, 36, 54]) {
        wb.addBox(86, 0.64, bz, 3.8, 1.28, 3.8, crateWood, true);
      }
      art.addWallrunShearWall(wb, -10, 0, -82.3, 42, 5.2, Math.PI * 0.5, 0x738290, 0xd89336);
      art.addWallrunShearWall(wb, 10, 0, 82.3, 42, 5.2, Math.PI * 0.5, 0x738290, 0x2e6e7e);
    }

    const teamASpawns = [
      { x: 0, y: 0.1, z: 72, yaw: Math.PI }, { x: -20, y: 0.1, z: 72, yaw: Math.PI },
      { x: 20, y: 0.1, z: 72, yaw: Math.PI }, { x: -46, y: 0.1, z: 70, yaw: Math.PI },
      { x: 46, y: 0.1, z: 70, yaw: Math.PI }, { x: -70, y: 0.1, z: 70, yaw: Math.PI },
      { x: 74, y: 0.1, z: 70, yaw: Math.PI }, { x: -10, y: 0.1, z: 76, yaw: Math.PI },
      { x: 10, y: 0.1, z: 76, yaw: Math.PI }, { x: -32, y: 0.1, z: 74, yaw: Math.PI },
      { x: 32, y: 0.1, z: 74, yaw: Math.PI }, { x: 0, y: 0.1, z: 62, yaw: Math.PI }
    ];
    const teamBSpawns = [
      { x: 0, y: 0.1, z: -72, yaw: 0 }, { x: -20, y: 0.1, z: -72, yaw: 0 },
      { x: 20, y: 0.1, z: -72, yaw: 0 }, { x: -46, y: 0.1, z: -70, yaw: 0 },
      { x: 46, y: 0.1, z: -70, yaw: 0 }, { x: -70, y: 0.1, z: -70, yaw: 0 },
      { x: 74, y: 0.1, z: -70, yaw: 0 }, { x: -10, y: 0.1, z: -76, yaw: 0 },
      { x: 10, y: 0.1, z: -76, yaw: 0 }, { x: -32, y: 0.1, z: -74, yaw: 0 },
      { x: 32, y: 0.1, z: -74, yaw: 0 }, { x: 0, y: 0.1, z: -62, yaw: 0 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -66, y: 0.2, z: 0, yaw: -Math.PI * 0.5 },
      { x: -60, y: 5.9, z: 0, yaw: -Math.PI * 0.5 },
      { x: 6, y: 5.9, z: 0, yaw: 0 },
      { x: 68, y: 5.9, z: 0, yaw: Math.PI * 0.5 },
      { x: 0, y: 0.2, z: 0, yaw: 0 },
      { x: 86, y: 0.1, z: 0, yaw: Math.PI * 0.5 },
      teamASpawns[4], teamBSpawns[4],
      { x: -20, y: 0.2, z: -28, yaw: 0.3 },
      { x: -20, y: 0.2, z: 28, yaw: Math.PI - 0.3 }
    ];
    const botNodes = [
      { x: 0, y: 0.1, z: 68 }, { x: -66, y: 0.2, z: 34 }, { x: -66, y: 0.2, z: 0 },
      { x: -66, y: 0.2, z: -34 }, { x: -60, y: 5.9, z: 0 }, { x: 6, y: 5.9, z: 0 },
      { x: 68, y: 5.9, z: 0 }, { x: 0, y: 0.2, z: 0 }, { x: -20, y: 0.2, z: -28 },
      { x: -20, y: 0.2, z: 28 }, { x: 84, y: 0.1, z: 0 }, { x: 0, y: 0.1, z: -68 }
    ];

    const radarZones = [
      { x: -68, z: 0, w: 38, d: 92, color: 'rgba(98, 115, 130, 0.38)' }, // West Logistics Warehouse
      { x: 6, z: 0, w: 114, d: 6, color: 'rgba(216, 147, 54, 0.36)' }, // Overhead Gantry Catwalk
      { x: 68, z: 0, w: 22, d: 34, color: 'rgba(46, 110, 126, 0.38)' }, // Harbor Control House
      { x: -20, z: -28, w: 16, d: 6, color: 'rgba(46, 110, 126, 0.34)' }, // NW Container
      { x: -20, z: 28, w: 16, d: 6, color: 'rgba(201, 82, 59, 0.34)' }, // SW Container
      { x: 0, z: 0, w: 18, d: 6, color: 'rgba(184, 73, 56, 0.38)' } // Mid Container
    ];

    return {
      id: 'arena_cargo', theme: 'cargo_port', isArena: true, course: null,
      bound: 110, killY: -14, voidHazard: false,
      spawn: makeV3(teamASpawns[0].x, teamASpawns[0].y, teamASpawns[0].z),
      yaw: teamASpawns[0].yaw,
      spawns: ffaSpawns, arenaSpawns: ffaSpawns, teamASpawns, teamBSpawns,
      tdmSpawns: { alpha: teamASpawns, bravo: teamBSpawns },
      radarZones, botNodes,
      minimapBounds: { minX: -100, maxX: 100, minZ: -84, maxZ: 84 },
      previewWaypoints: [[-84, 34, 70], [84, 30, 70], [84, 34, -70], [-84, 30, -70]]
    };
  }

  const TACTICAL_MAPS = Object.freeze([
    {
      id: 'arena_mirage',
      name: 'Mirage Citadel',
      shortName: 'MIRAGE CITADEL',
      archetype: 'Desert Bazaar · Classic CS 3-Lane',
      pacing: 'Large / Tactical 3-Lane',
      pacingKey: 'mid',
      theme: 'mirage',
      tagline: '2-story Apartments & Palace, elevated Mid Sniper Window, Connector & sunlit A/B plazas.',
      description: 'Inspired by Dust2 and Mirage at full VELOCITY tactical scale. Control the elevated Mid Sniper Window, split A-Site from Palace and Connector, or breach B-Site from the 2-story Apartments balcony.',
      features: ['2-Story Apartments', 'Mid Sniper Window', 'Palace & Connector', '3-Lane CS Flow'],
      voidHazard: false,
      build: buildArenaMirage
    },
    {
      id: 'arena_shoothouse',
      name: 'Shoot House',
      shortName: 'SHOOT HOUSE',
      archetype: 'Military Killhouse · Fast 3-Lane',
      pacing: 'Medium / Fast 3-Lane',
      pacingKey: 'cqb',
      theme: 'shoothouse',
      tagline: 'Iconic Alpha/Bravo sniper mounting walls, 2-story Killhouse Office & angled container Junkyard.',
      description: 'Built for crisp gunfights and rapid 3-lane rotations. Trade longshots across Main Street mounting walls, hold the twin upstairs Office windows, or slide through the North Junkyard containers.',
      features: ['2-Story Office', 'Sniper Mounting Walls', 'Junkyard Containers', 'CQB Breach Shacks'],
      voidHazard: false,
      build: buildArenaShootHouse
    },
    {
      id: 'arena_highrise',
      name: 'Highrise',
      shortName: 'HIGHRISE',
      archetype: 'Skyscraper Rooftop · Vertical 3-Lane',
      pacing: 'Large / Rooftop Tactical',
      pacingKey: 'open',
      theme: 'highrise',
      tagline: 'Twin 2-story corporate office towers, central Helipad, walkable yellow Tower Crane & catwalks.',
      description: 'Battle high above a stylized metropolitan skyline. Hold executive glass overlooks in Apex and Vertex towers, contest the central Helipad, or flank across the towering yellow crane boom.',
      features: ['2-Story Office Towers', 'Walkable Tower Crane', 'Central Helipad', 'Skyline Horizon'],
      voidHazard: false,
      build: buildArenaHighrise
    },
    {
      id: 'arena_terminal',
      name: 'Terminal',
      shortName: 'TERMINAL',
      archetype: 'Airport Concourse & Parked Airliner',
      pacing: 'Large / Multi-Zone 3-Lane',
      pacingKey: 'mid',
      theme: 'terminal',
      tagline: 'Enterable commercial airliner & boarding jetway, Security Checkpoint, Burger Town & 2nd-floor Galleria.',
      description: 'Fight across an open runway tarmac and sunlit airport concourse. Breach the parked airliner cabin via the jetway, hold the Security Checkpoint and Bookstore, or command mid from the upper Galleria.',
      features: ['Enterable Airliner', 'Security Checkpoint', '2nd-Floor Galleria', 'Bookstore & Bistro'],
      voidHazard: false,
      build: buildArenaTerminal
    },
    {
      id: 'arena_summit',
      name: 'Summit',
      shortName: 'SUMMIT',
      archetype: 'Alpine Radar Station · Snow Compound',
      pacing: 'Large / Elevated Tactical',
      pacingKey: 'mid',
      theme: 'summit',
      tagline: '2-story Signal Command hub, multi-room Data Center, mountain steel catwalk & alpine radar domes.',
      description: 'High-altitude snow military listening post surrounded by alpine peaks. Contest the panoramic Signal Command bridge, push through server racks in the Data Center, or flank the East mountain catwalk.',
      features: ['Signal Command Hub', 'Server Data Center', 'Mountain Catwalk', 'Alpine Radar Domes'],
      voidHazard: false,
      build: buildArenaSummit
    },
    {
      id: 'arena_cargo',
      name: 'Cargo Port',
      shortName: 'CARGO PORT',
      archetype: 'Harbor Container Yard & Warehouse',
      pacing: 'Large / Mixed CQB & Mid',
      pacingKey: 'cqb',
      theme: 'cargo_port',
      tagline: 'Huge 2-story Logistics Warehouse, color-coded Container Yard, overhead Gantry Catwalk & Harbor Pier.',
      description: 'Sprawling waterfront container depot overlooking a moored freighter. Sweep the 2-story warehouse mezzanine, cross the overhead steel gantry bridge, or weave through angled walk-through containers.',
      features: ['2-Story Warehouse', 'Overhead Gantry', 'Walk-Through Containers', 'Waterfront Pier'],
      voidHazard: false,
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
