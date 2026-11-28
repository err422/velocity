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
  // MAP 1: NUKETOWN (arena_nuketown) — 158m x 106m Authentic Cul-de-Sac
  // =========================================================================
  function buildArenaNuketown(opts) {
    const wb = getBuilder(opts, 'nuketown');
    const art = getArt();

    if (wb && art) {
      art.addSkyDome(wb.group, {
        top: '#3278c9', mid: '#80c2f0', horizon: '#ece2cc', ground: '#c7ae88', sun: '#fff6da'
      });

      const asphalt = art.getMat('asphalt', 0x4b535c, { roughness: 0.90, tileSize: 8 });
      const sidewalk = art.getMat('concrete', 0xc9c2b4, { roughness: 0.86, tileSize: 5 });
      const lawn = art.getMat('grass', 0x628c4e, { roughness: 0.92, tileSize: 8 });
      const fenceWood = art.getMat('wood', 0x9b7954, { roughness: 0.88, tileSize: 4 });
      const deckWood = art.getMat('wood', 0x876747, { roughness: 0.86, tileSize: 4 });
      const roofShingle = art.getMat('shingles', 0x5c646e, { roughness: 0.88, tileSize: 5 });
      const concreteDark = art.getMat('concrete', 0x737d87, { roughness: 0.86, tileSize: 5 });
      const sandBoxMat = art.getMat('sand', 0xdac29a, { roughness: 0.92, tileSize: 4 });

      // Outside-the-fence Nevada desert floor & distant mesas
      art.addDesertHorizon(wb, 118, 0xd8bd94, 0xb88b63);

      // Main playable fenced neighborhood lot (158m x 106m, x: -79..+79, z: -53..+53)
      wb.addBox(0, -0.5, 0, 158, 1.0, 106, lawn, true);

      // Central North-South Asphalt Street + Cul-de-Sac Turnaround (cleanly stepped heights, zero coplanar fighting!)
      wb.addBox(0, 0.03, 34, 24, 0.06, 38, asphalt, false); // Road stops cleanly before cul-de-sac overlap
      // Cul-de-sac circular asphalt turnaround slightly proud (+2cm) so road-circle seam never flickers
      if (root.THREE) {
        const culGeo = new root.THREE.CylinderGeometry(20.5, 20.5, 0.08, 32);
        const culMesh = new root.THREE.Mesh(culGeo, asphalt);
        culMesh.position.set(0, 0.04, -4);
        culMesh.receiveShadow = !wb.isPreview;
        wb.group.add(culMesh);
        // White concrete curb ring cleanly elevated above cul-de-sac asphalt
        const curbMat = sidewalk.clone();
        curbMat.polygonOffset = true;
        curbMat.polygonOffsetFactor = -2;
        curbMat.polygonOffsetUnits = -2;
        const curbRing = new root.THREE.Mesh(new root.THREE.RingGeometry(20.5, 22.8, 32), curbMat);
        curbRing.rotation.x = -Math.PI / 2;
        curbRing.position.set(0, 0.095, -4);
        wb.group.add(curbRing);
      }
      // Sidewalks & driveways at distinct clean elevations with zero overlapping seams!
      wb.addBox(-14.1, 0.065, 34, 3.6, 0.13, 38, sidewalk, false);
      wb.addBox(14.1, 0.065, 34, 3.6, 0.13, 38, sidewalk, false);
      wb.addBox(-28.5, 0.05, 19, 17, 0.10, 14, sidewalk, false); // West driveway (clear of sidewalk)
      wb.addBox(28.5, 0.05, -21, 17, 0.10, 14, sidewalk, false); // East driveway (clear of sidewalk)
      wb.addBox(0, 0.065, -36, 20, 0.13, 18, sidewalk, false);    // North Welcome Sign plaza (clear of curb ring)

      // Solid wooden privacy fence perimeter (E/W trimmed by 1.8m so 4 corners NEVER Z-fight!)
      wb.addBox(0, 2.2, -52.6, 158, 4.4, 0.8, fenceWood, true);
      wb.addBox(0, 2.2, 52.6, 158, 4.4, 0.8, fenceWood, true);
      wb.addBox(-78.6, 2.2, 0, 0.8, 4.4, 104.2, fenceWood, true);
      wb.addBox(78.6, 2.2, 0, 0.8, 4.4, 104.2, fenceWood, true);
      // Natural wallrun concrete retaining panels clearly inside perimeter fence (zero fence bleed!)
      art.addWallrunShearWall(wb, -14, 0, -51.5, 26, 4.4, Math.PI * 0.5, 0x9fa6ab, 0x3a9488);
      art.addWallrunShearWall(wb, 14, 0, 51.5, 26, 4.4, Math.PI * 0.5, 0x9fa6ab, 0xd89336);

      // -----------------------------------------------------------------------
      // TWO FAITHFUL 1950s 2-STORY HOUSES (West Teal House & East Yellow House)
      // Spacious 24m x 28m main residence + attached 12m x 20m walk-through Garage!
      // -----------------------------------------------------------------------
      function buildNuketownHouse(sideSign, cx, cz, wallHex, trimHex, floorHex, garageSideZ) {
        const wallMat = art.getMat('siding', wallHex, { roughness: 0.82, tileSize: 4 });
        const trimMat = art.getMat('stucco', trimHex, { roughness: 0.78, tileSize: 4 });
        const intFloor = art.getMat('wood', floorHex, { roughness: 0.84, tileSize: 4 });
        const kitchenMat = art.getMat('terrazzo', 0xdcd6c8, { roughness: 0.78, tileSize: 3 });
        const counterMat = art.getMat('solid', 0x5c6975, { roughness: 0.68 });
        const sofaMat = art.getMat('solid', sideSign < 0 ? 0x356e65 : 0xb36434, { roughness: 0.86 });

        const streetSide = sideSign < 0 ? 'E' : 'W';
        const yardSide = sideSign < 0 ? 'W' : 'E';
        const garageWallSide = garageSideZ < 0 ? 'N' : 'S';

        // GROUND FLOOR (22m wide X, 24m deep Z, 5.2m ceiling -> super clean movement!)
        wb.addBuilding(cx, 0, cz, 22, 5.2, 24, {
          wallMat,
          floorMat: intFloor,
          roofMat: intFloor,
          trimMat,
          wallThick: 0.7,
          floor: true,
          roof: true,
          parapetH: 0,
          doors: [
            { side: streetSide, offset: -3.5, width: 4.4, height: 4.0 }, // Wide Front Porch Door
            { side: yardSide, offset: 3.5, width: 4.4, height: 4.0 },    // Wide Back Kitchen Patio Door
            { side: garageWallSide, offset: 0, width: 4.4, height: 4.0 } // Interior Door into Attached Garage
          ],
          windows: [
            { side: streetSide, offset: 5.5, width: 5.4, sillH: 1.24, headH: 3.6 }, // Front Living Room Picture Window
            { side: yardSide, offset: -5.0, width: 4.8, sillH: 1.24, headH: 3.5 }   // Backyard Kitchen Window
          ]
        });

        // Ground-floor interior room separation & furnishing (strictly inside walls & below ceiling!)
        wb.addBox(cx, 2.30, cz - 7.4, 0.55, 4.45, 7.0, trimMat, true);
        wb.addBox(cx, 2.30, cz + 7.4, 0.55, 4.45, 7.0, trimMat, true);
        // Kitchen counter island (1.26m exact headglitch cover!)
        wb.addBox(cx + sideSign * 4.8, 0.69, cz + 2.0, 2.2, 1.24, 6.2, counterMat, true);
        // Living room sofa & coffee table cover
        wb.addBox(cx - sideSign * 4.5, 0.64, cz + 5.2, 2.4, 1.14, 5.0, sofaMat, true);
        // Ground-floor porch step & overhang strictly outside house wall (11.0 -> starts at 11.1)
        wb.addBox(cx - sideSign * 12.5, 0.16, cz - 3.5, 2.6, 0.32, 7.4, sidewalk, true);
        wb.addBox(cx - sideSign * 12.7, 4.35, cz - 3.5, 3.0, 0.28, 8.2, trimMat, false);

        // ATTACHED SIDE GARAGE (offset cleanly outside house wall at cz ± 12.0 — zero roof/wall bleed!)
        const gz = cz + garageSideZ * 17.9;
        wb.addBox(cx, 0.08, gz, 20, 0.16, 10.8, kitchenMat, true); // Garage slab
        wb.addBox(cx, 4.82, gz, 20.6, 0.56, 11.0, roofShingle, true); // Garage walkable roof (stops cleanly at 12.4!)
        // Outer solid garage wall strictly below garage roof bottom (4.54)
        wb.addBox(cx, 2.27, gz + garageSideZ * 5.05, 20, 4.50, 0.7, wallMat, true);
        // Garage workbench & tactical cover crate
        wb.addBox(cx - sideSign * 2.5, 0.72, gz + garageSideZ * 3.6, 6.4, 1.24, 1.8, counterMat, true);
        wb.addBox(cx + sideSign * 5.2, 0.94, gz + garageSideZ * 2.0, 2.4, 1.68, 2.4, fenceWood, true);

        // SECOND FLOOR SNIPER BEDROOM (y = 5.2m -> 10.2m, parapetH: 0 so pitched roof cap never fights!)
        wb.addBuilding(cx, 5.2, cz, 22, 5.0, 22, {
          wallMat,
          floorMat: intFloor,
          roofMat: roofShingle,
          trimMat,
          wallThick: 0.7,
          floor: false,
          roof: true,
          parapetH: 0,
          doors: [
            { side: yardSide, offset: -4.2, width: 4.4, height: 3.9 }, // Back Balcony Door
            { side: garageSideZ < 0 ? 'S' : 'N', offset: sideSign * 4.5, width: 4.4, height: 3.9 } // Side Stair Landing Door
          ],
          windows: [
            // THE ICONIC NUKETOWN SNIPER WINDOW overlooking the entire street & opposite house!
            { side: streetSide, offset: 0, width: 7.4, sillH: 1.24, headH: 3.7 },
            { side: yardSide, offset: 5.0, width: 4.6, sillH: 1.24, headH: 3.5 }
          ]
        });

        // Second-floor interior half-wall cover behind the sniper window
        wb.addBox(cx + sideSign * 2.2, 5.2 + 0.65, cz - 3.6, 0.6, 1.26, 5.8, trimMat, true);
        wb.addBox(cx - sideSign * 5.5, 5.2 + 0.56, cz + 6.5, 3.6, 1.08, 2.6, sofaMat, true);

        // Wide non-snag EXTERIOR REAR BALCONY & BACKYARD STAIRCASE (strictly outside house wall at ±11.0!)
        const balcX = cx + sideSign * 14.3;
        wb.addBox(balcX, 5.2 - 0.3, cz - 4.0, 6.0, 0.58, 12.6, deckWood, true);
        // Balcony guardrail strictly atop balcony deck
        wb.addBox(balcX + sideSign * 2.8, 5.2 + 0.63, cz - 4.0, 0.32, 1.24, 12.4, trimMat, true);
        // Smooth wide backyard staircase from yard (y=0) up to balcony (y=5.2m), slope ~26°!
        wb.addStaircase(balcX, 0.0, cz + 12.5, balcX, 5.2, cz + 2.35, 4.2, deckWood);

        // Second wide exterior staircase on the non-garage side strictly clear of house cornice!
        const sideStairZ = cz - garageSideZ * 14.8;
        wb.addBox(cx + sideSign * 4.5, 5.2 - 0.3, sideStairZ, 6.2, 0.58, 4.6, deckWood, true);
        wb.addStaircase(cx - sideSign * 9.5, 0.0, sideStairZ, cx + sideSign * 1.35, 5.2, sideStairZ, 4.0, deckWood);

        // Pitched Mid-Century Roof Cap strictly stacked atop 2nd floor roof (10.22..11.62, 11.64..12.64)
        wb.addBox(cx, 10.92, cz, 16, 1.38, 18, roofShingle, false);
        wb.addBox(cx, 12.14, cz, 10, 1.00, 14, roofShingle, false);
      }

      // West Teal/Green House (garage on North side) & East Warm-Yellow House (garage on South side)
      buildNuketownHouse(-1, -39, 3, 0x5c9b8f, 0xf2ecdf, 0xa88b68, -1);
      buildNuketownHouse(1, 39, -3, 0xdfb964, 0xf5efe2, 0xb0926d, 1);

      // -----------------------------------------------------------------------
      // CENTER CUL-DE-SAC VEHICLES & HEADGLITCH COVER (Authentic Diagonal Layout!)
      // -----------------------------------------------------------------------
      // Iconic Diagonal Municipal Bus (West-Center)
      art.addNuketownBus(wb, -10.5, 6.5, 0.26);
      // Iconic Diagonal Walk-Through Moving Semi-Truck (East-Center)
      art.addMovingTruck(wb, 10.5, -5.0, -0.24);
      // Two 1950s Retro Sedans (South-Center cross & North-East driveway)
      art.addRetroSedan(wb, -1.5, 25.5, 1.46, 0x4b87a8);
      art.addRetroSedan(wb, 21.5, -23.5, 0.24, 0xc75c48);
      // Classic Mid Concrete Planter & "WELCOME TO NUKETOWN" Sign!
      wb.addBox(0, 0.63, -23.5, 5.2, 1.26, 2.2, sidewalk, true);
      art.addSignBoard(wb, 0, 3.8, -36.5, 11.0, 4.4, 0, '#1e4a5f', '#f6efe0', 'WELCOME TO NUKETOWN', 'POPULATION 10');
      wb.addBox(-4.8, 1.6, -36.5, 0.45, 3.2, 0.45, concreteDark, true);
      wb.addBox(4.8, 1.6, -36.5, 0.45, 3.2, 0.45, concreteDark, true);

      // -----------------------------------------------------------------------
      // PROTECTED BACKYARDS (West & East Spawn Pockets with 3 Exit Routes!)
      // -----------------------------------------------------------------------
      // West Backyard Fallout Shed, Sandbox & Fence Screen
      wb.addBox(-66, 2.2, -26, 8.2, 4.4, 7.4, art.getMat('corrugated', 0x6c8c80), true);
      wb.addBox(-64, 0.62, 16, 4.6, 1.24, 7.6, fenceWood, true); // Headglitch planter/cover
      wb.addBox(-67, 0.24, 34, 9.5, 0.48, 8.5, sandBoxMat, true);
      wb.addBox(-59, 1.25, -4, 1.4, 2.5, 10.5, fenceWood, true);  // Anti-spawn-trap privacy screen

      // East Backyard Gazebo Shed, Wooden Deck & Fence Screen
      wb.addBox(66, 2.2, 26, 8.2, 4.4, 7.4, art.getMat('corrugated', 0xc99c4e), true);
      wb.addBox(64, 0.62, -16, 4.6, 1.24, 7.6, fenceWood, true);
      wb.addBox(67, 0.24, -34, 9.5, 0.48, 8.5, sandBoxMat, true);
      wb.addBox(59, 1.25, 4, 1.4, 2.5, 10.5, fenceWood, true);   // Anti-spawn-trap privacy screen

      // Iconic Nuketown 1950s Mannequin Groups (storytelling props)
      art.addMannequin(wb, -19, 0, -24, 0.5, 0x3b7a6c);
      art.addMannequin(wb, -17.5, 0, -25.2, -0.3, 0xd89336);
      art.addMannequin(wb, 19, 0, 24, 2.6, 0xc9523b);
      art.addMannequin(wb, 62, 0, -24, -1.2, 0x4b87a8);
      art.addMannequin(wb, -62, 0, 24, 1.4, 0x8b5e83);

      // Outside-the-fence neighboring 1950s test houses & Nevada water tower!
      const bgHouse1 = art.getMat('siding', 0xd4c6a8, { tileSize: 6 });
      const bgHouse2 = art.getMat('siding', 0x9fb5bf, { tileSize: 6 });
      wb.addBox(-40, 5.5, 76, 26, 11, 22, bgHouse1, false);
      wb.addBox(-40, 12.3, 76, 20, 2.5, 18, roofShingle, false);
      wb.addBox(42, 5.5, 76, 26, 11, 22, bgHouse2, false);
      wb.addBox(42, 12.3, 76, 20, 2.5, 18, roofShingle, false);
      wb.addBox(0, 5.5, -78, 30, 11, 22, bgHouse1, false);
      wb.addBox(0, 12.3, -78, 24, 2.5, 18, roofShingle, false);
      // Classic desert test-site water tower on the NW horizon
      if (root.THREE) {
        const wt = new root.THREE.Group();
        wt.position.set(-96, 0, -76);
        const legMat = concreteDark;
        for (const [lx, lz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
          const leg = new root.THREE.Mesh(new root.THREE.BoxGeometry(0.9, 28, 0.9), legMat);
          leg.position.set(lx, 14, lz);
          wt.add(leg);
        }
        const tank = new root.THREE.Mesh(new root.THREE.CylinderGeometry(7.2, 7.2, 10, 14), art.getMat('solid', 0xded9cc));
        tank.position.y = 31;
        const roof = new root.THREE.Mesh(new root.THREE.ConeGeometry(7.8, 4.2, 14), roofShingle);
        roof.position.y = 38;
        wt.add(tank, roof);
        wb.group.add(wt);
      }
    }

    // 12 Team A (West Backyard), 12 Team B (East Backyard), 12 FFA Spawns
    const teamASpawns = [
      { x: -70, y: 0.1, z: -12, yaw: -Math.PI * 0.5 },
      { x: -70, y: 0.1, z: 0, yaw: -Math.PI * 0.5 },
      { x: -70, y: 0.1, z: 12, yaw: -Math.PI * 0.5 },
      { x: -68, y: 0.1, z: -38, yaw: -Math.PI * 0.42 },
      { x: -68, y: 0.1, z: 26, yaw: -Math.PI * 0.58 },
      { x: -56, y: 0.1, z: -36, yaw: -Math.PI * 0.45 },
      { x: -56, y: 0.1, z: 36, yaw: -Math.PI * 0.55 },
      { x: -73, y: 0.1, z: -22, yaw: -Math.PI * 0.48 },
      { x: -73, y: 0.1, z: 20, yaw: -Math.PI * 0.52 },
      { x: -62, y: 0.1, z: -14, yaw: -Math.PI * 0.5 },
      { x: -62, y: 0.1, z: 8, yaw: -Math.PI * 0.5 },
      { x: -54, y: 0.1, z: -18, yaw: -Math.PI * 0.5 }
    ];
    const teamBSpawns = [
      { x: 70, y: 0.1, z: 12, yaw: Math.PI * 0.5 },
      { x: 70, y: 0.1, z: 0, yaw: Math.PI * 0.5 },
      { x: 70, y: 0.1, z: -12, yaw: Math.PI * 0.5 },
      { x: 68, y: 0.1, z: 38, yaw: Math.PI * 0.58 },
      { x: 68, y: 0.1, z: -26, yaw: Math.PI * 0.42 },
      { x: 56, y: 0.1, z: 36, yaw: Math.PI * 0.55 },
      { x: 56, y: 0.1, z: -36, yaw: Math.PI * 0.45 },
      { x: 73, y: 0.1, z: 22, yaw: Math.PI * 0.52 },
      { x: 73, y: 0.1, z: -20, yaw: Math.PI * 0.48 },
      { x: 62, y: 0.1, z: 14, yaw: Math.PI * 0.5 },
      { x: 62, y: 0.1, z: -8, yaw: Math.PI * 0.5 },
      { x: 54, y: 0.1, z: 18, yaw: Math.PI * 0.5 }
    ];
    const ffaSpawns = [
      teamASpawns[0], teamBSpawns[0],
      { x: -24, y: 0.1, z: -42, yaw: 0.3 },
      { x: 24, y: 0.1, z: 42, yaw: Math.PI + 0.3 },
      { x: -24, y: 0.1, z: 42, yaw: Math.PI - 0.3 },
      { x: 24, y: 0.1, z: -42, yaw: -0.3 },
      { x: -39, y: 5.3, z: 3, yaw: -Math.PI * 0.5 },
      { x: 39, y: 5.3, z: -3, yaw: Math.PI * 0.5 },
      teamASpawns[3], teamBSpawns[3],
      { x: 0, y: 0.1, z: -44, yaw: 0 },
      { x: 0, y: 0.1, z: 44, yaw: Math.PI }
    ];

    const botNodes = [
      // West Backyard & Garage
      { x: -66, y: 0.1, z: 0 }, { x: -60, y: 0.1, z: -24 }, { x: -60, y: 0.1, z: 26 },
      { x: -39, y: 0.2, z: -14.5 }, { x: -39, y: 0.2, z: 3 }, { x: -39, y: 5.3, z: 3 },
      // Cul-de-sac Mid & Outer Alleys
      { x: -22, y: 0.1, z: -34 }, { x: 0, y: 0.1, z: -30 }, { x: 22, y: 0.1, z: -34 },
      { x: -22, y: 0.1, z: 0 }, { x: 0, y: 0.1, z: 0 }, { x: 22, y: 0.1, z: 0 },
      { x: -22, y: 0.1, z: 34 }, { x: 0, y: 0.1, z: 36 }, { x: 22, y: 0.1, z: 34 },
      // East House, Garage & Backyard
      { x: 39, y: 0.2, z: 14.5 }, { x: 39, y: 0.2, z: -3 }, { x: 39, y: 5.3, z: -3 },
      { x: 60, y: 0.1, z: -26 }, { x: 60, y: 0.1, z: 24 }, { x: 66, y: 0.1, z: 0 }
    ];

    const radarZones = [
      { x: -39, z: 3, w: 24, d: 28, color: 'rgba(63, 143, 139, 0.38)' }, // Teal House
      { x: -39, z: -15, w: 18, d: 10, color: 'rgba(63, 143, 139, 0.28)' }, // Teal Garage
      { x: 39, z: -3, w: 24, d: 28, color: 'rgba(217, 179, 74, 0.38)' }, // Yellow House
      { x: 39, z: 15, w: 18, d: 10, color: 'rgba(217, 179, 74, 0.28)' }, // Yellow Garage
      { x: -7, z: 9, w: 7, d: 20, color: 'rgba(46, 111, 138, 0.42)' }, // Nuketown Bus
      { x: 7, z: -9, w: 7, d: 22, color: 'rgba(226, 232, 240, 0.36)' }, // Moving Semi-Truck
      { x: 0, z: 24, w: 24, d: 52, color: 'rgba(100, 116, 139, 0.16)' } // Cul-de-sac Road
    ];

    return {
      id: 'arena_nuketown',
      theme: 'nuketown',
      isArena: true,
      course: null,
      bound: 86,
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
      minimapBounds: { minX: -80, maxX: 80, minZ: -54, maxZ: 54 },
      previewWaypoints: [
        [-64, 24, -44], [0, 18, -42], [64, 24, 42], [0, 22, 46]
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
      archetype: '1950s Test Cul-de-Sac · Classic 3-Lane',
      pacing: 'Medium / Fast 3-Lane',
      pacingKey: 'cqb',
      theme: 'nuketown',
      tagline: 'Full-scale 1950s cul-de-sac with furnished 2-story houses, open garages, walk-through bus & semi-truck.',
      description: 'Rebuilt from the ground up at true VELOCITY movement scale. Fight across the iconic Nevada test cul-de-sac, trade sniper duels between Teal and Yellow upstairs windows, or slide through the open garages and moving truck.',
      features: ['2-Story Furnished Houses', 'Bus & Walk-Through Truck', 'Sniper Windows', 'Protected Backyards'],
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
