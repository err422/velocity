// Composite multi-part alpine props, brutalist radar arrays, arched concrete snow tunnels,
// Hotel-Hubertus-inspired cantilevered glass skybridge, PistenBully snowcats, ski-lift pylons,
// and indoor CQB interiors for the 200m x 140m Summit overhaul.
// All meshes attach to wb.group with bottom-center grounding, solid cover proxies, and zero Z-fighting.
(function (root) {
  function getTHREE() {
    return typeof THREE !== 'undefined' ? THREE : null;
  }

  // Invisible solid collision proxy so complex multi-part visual groups block movement & gunfire reliably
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

  // Exact surface Y lookup along the 3-tier 10.2° terraced alpine ridge (used to seat slope cover flush!)
  function getRidgeSurfaceY(z) {
    if (z <= -36) return 10.8;
    if (z < -6) return 10.8 - ((z + 36) / 30) * 5.4;
    if (z <= 18) return 5.4;
    if (z < 48) return 5.4 - ((z - 18) / 30) * 5.4;
    return 0.0;
  }

  // =========================================================================
  // 1. ARCHED CONCRETE SNOW-TUNNEL VAULTS & PORTALS (Inspired by Alpine Ski Tunnels)
  // =========================================================================
  function buildArchedTunnelRibs(wb, mats, segments) {
    const T = getTHREE();
    if (!T || !wb.group) return;
    // segments: [{ x0, y0, z0, x1, y1, z1, width, height, ribSpacing }]
    for (const seg of segments) {
      const dx = seg.x1 - seg.x0;
      const dy = seg.y1 - seg.y0;
      const dz = seg.z1 - seg.z0;
      const len = Math.hypot(dx, dy, dz);
      const steps = Math.max(2, Math.floor(len / (seg.ribSpacing || 4.8)));
      const yaw = Math.atan2(dx, dz);
      const horiz = Math.hypot(dx, dz);
      const pitch = -Math.atan2(dy, Math.max(0.001, horiz));
      const archR = (seg.width || 6.8) * 0.5;
      const springH = Math.max(1.4, (seg.height || 4.4) - archR * 0.52);

      // Ribbed semicircular concrete vault arches + overhead linear light rail & ventilation duct
      const ribGeo = new T.TorusGeometry(archR, 0.24, 6, 14, Math.PI);
      const lightLen = Math.max(1.8, (seg.ribSpacing || 4.8) * 0.62);
      const lightGeo = new T.BoxGeometry(0.28, 0.14, lightLen);
      const ductGeo = new T.CylinderGeometry(0.32, 0.32, len, 8);
      ductGeo.rotateX(Math.PI * 0.5);

      const g = new T.Group();
      g.position.set(seg.x0, seg.y0, seg.z0);
      g.rotation.order = 'YXZ';
      g.rotation.y = yaw;
      g.rotation.x = pitch;

      for (let i = 0; i <= steps; i++) {
        const zLoc = (i / steps) * len;
        const rib = new T.Mesh(ribGeo, mats.tunnelArch);
        rib.position.set(0, springH, zLoc);
        rib.scale.set(1, 0.58, 1);
        rib.matrixAutoUpdate = false;
        rib.updateMatrix();
        g.add(rib);

        if (i < steps) {
          const zMid = ((i + 0.5) / steps) * len;
          const lamp = new T.Mesh(lightGeo, mats.tunnelLight);
          lamp.position.set(-0.75, springH + archR * 0.48, zMid);
          lamp.matrixAutoUpdate = false;
          lamp.updateMatrix();
          g.add(lamp);
        }
      }
      // Overhead suspended ventilation canvas duct running down right crown of tunnel
      const duct = new T.Mesh(ductGeo, mats.steel);
      duct.position.set(1.05, springH + archR * 0.44, len * 0.5);
      duct.matrixAutoUpdate = false;
      duct.updateMatrix();
      g.add(duct);

      wb.group.add(g);
    }
  }

  // =========================================================================
  // 2. MASSIVE PLAYABLE SUMMIT PARABOLIC RADAR DISH + 2 SECONDARY RADAR ARRAYS
  // =========================================================================
  function buildSummitRadarArrays(wb, mats) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.concrete);

    // --- A. MASSIVE PLAYABLE SUMMIT PARABOLIC DISH (Atop Command Bunker Roof y = 16.2m) ---
    // Centered at (0, 16.2, -53): walkable steel gantry service deck at y = 19.6m + 18m parabolic bowl!
    const rx = 0, ry = 16.2, rz = -53;
    // Heavy brutalist concrete anchor piers (4 sturdy corners cleanly grounded at y = 16.2..19.4)
    const radarConc = mats.concreteDusk || mats.concrete;
    for (const [ox, oz] of [[-5.6, -4.4], [5.6, -4.4], [-5.6, 4.4], [5.6, 4.4]]) {
      wb.addBox(rx + ox, ry + 1.6, rz + oz, 1.8, 3.2, 1.8, radarConc, true);
    }
    // Central reinforced pedestal core housing azimuth turntable
    wb.addBox(rx, ry + 1.6, rz, 5.4, 3.2, 5.4, radarConc, true);
    // Walkable Steel Service Catwalk Deck around pedestal (y = 19.6m top)
    wb.addBox(rx, ry + 3.2, rz, 14.4, 0.4, 12.0, mats.roof, true);
    // Safety perimeter railings on service deck (gaps on West & East where access stairs land!)
    wb.addBox(rx, ry + 3.95, rz - 5.85, 14.0, 1.1, 0.28, mats.orange, true);
    wb.addBox(rx, ry + 3.95, rz + 5.85, 14.0, 1.1, 0.28, mats.orange, true);
    wb.addBox(rx - 7.05, ry + 3.95, rz - 3.6, 0.28, 1.1, 4.2, mats.orange, true);
    wb.addBox(rx + 7.05, ry + 3.95, rz - 3.6, 0.28, 1.1, 4.2, mats.orange, true);
    // Twin steel access staircases from Bunker Roof (y = 16.2) up to Radar Service Deck (y = 19.6)
    wb.addStaircase(rx - 14.5, ry, rz + 2.2, rx - 7.3, ry + 3.4, rz + 2.2, 3.2, mats.steel);
    wb.addStaircase(rx + 14.5, ry, rz + 2.2, rx + 7.3, ry + 3.4, rz + 2.2, 3.2, mats.steel);

    // Elevation cradle yoke & massive tilted 18m-diameter parabolic reflector dish
    wb.addBox(rx - 2.6, ry + 5.6, rz, 1.1, 4.4, 2.6, mats.steel, true);
    wb.addBox(rx + 2.6, ry + 5.6, rz, 1.1, 4.4, 2.6, mats.steel, true);
    wb.addBox(rx, ry + 7.2, rz, 6.4, 0.9, 1.4, mats.orange, true); // Horizontal elevation axle

    if (T && wb.group) {
      const dishGroup = new T.Group();
      dishGroup.position.set(rx, ry + 7.4, rz);
      dishGroup.rotation.order = 'YXZ';
      dishGroup.rotation.y = 0.18;  // Sweeps toward the South-Southwest ski valley
      dishGroup.rotation.x = 0.56;  // Dramatic upward alpine elevation tilt

      // Parabolic dish profile via LatheGeometry (9.2m radius = 18.4m diameter!)
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const r = (i / 10) * 9.2;
        const y = (r * r) * 0.044;
        pts.push(new T.Vector2(r, y));
      }
      const bowlGeo = new T.LatheGeometry(pts, 24);
      const bowlMat = mats.concrete && typeof mats.concrete.clone === 'function'
        ? mats.concrete.clone()
        : mats.concrete;
      if (bowlMat) bowlMat.side = T.DoubleSide;
      const bowl = new T.Mesh(bowlGeo, bowlMat);
      dishGroup.add(bowl);

      // Rim stiffening ring (safety orange alpine highlight!)
      const rimGeo = new T.TorusGeometry(9.2, 0.28, 8, 28);
      rimGeo.rotateX(Math.PI * 0.5);
      const rim = new T.Mesh(rimGeo, mats.orange);
      rim.position.y = (9.2 * 9.2) * 0.044;
      dishGroup.add(rim);

      // Rear steel structural backup truss ribs radiating from central hub
      const hub = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, 2.0, 12), mats.steel);
      hub.position.y = -0.8;
      dishGroup.add(hub);
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const strut = new T.Mesh(new T.BoxGeometry(0.32, 0.42, 8.8), mats.steel);
        strut.position.set(Math.sin(ang) * 4.5, 1.1, Math.cos(ang) * 4.5);
        strut.rotation.y = ang;
        strut.rotation.x = -0.34;
        dishGroup.add(strut);
      }

      // Quadruped feed-horn tower + receiver pod + red aviation warning beacon at apex
      const apexY = 8.4;
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
        const leg = new T.Mesh(new T.CylinderGeometry(0.14, 0.20, 8.8, 6), mats.steel);
        leg.position.set(Math.sin(ang) * 3.1, apexY * 0.56, Math.cos(ang) * 3.1);
        leg.rotation.z = Math.sin(ang) * 0.42;
        leg.rotation.x = -Math.cos(ang) * 0.42;
        dishGroup.add(leg);
      }
      const feedPod = new T.Mesh(new T.CylinderGeometry(0.95, 1.25, 1.8, 10), mats.orange);
      feedPod.position.y = apexY;
      dishGroup.add(feedPod);

      const beacon = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), mats.beaconRed);
      beacon.position.y = apexY + 1.35;
      dishGroup.add(beacon);

      wb.group.add(dishGroup);
    }
    // Solid collider proxy for central dish hub so players can grapple straight onto the massive reflector!
    addProxy(rx, ry + 9.0, rz + 1.5, 13.0, 4.2, 9.0, 0.18);

    // --- B. TWO SMALLER SECONDARY RADAR ARRAYS (West & East Upper Ridge Flanks at y = 10.8m) ---
    const smallArrays = [
      { x: -76, z: -52, yaw: 0.45, kind: 'lattice' },
      { x: 76, z: -52, yaw: -0.45, kind: 'radome' }
    ];
    for (const arr of smallArrays) {
      const ay = 10.8;
      // Walkable Brutalist Concrete Equipment Bunker Pedestal (10m x 10m x 2.6m tall)
      wb.addBox(arr.x, ay + 1.3, arr.z, 10.0, 2.6, 10.0, mats.concrete, true);
      // Orange trim collar & short access staircase up onto pedestal deck (y = 13.4m)
      wb.addBox(arr.x, ay + 2.68, arr.z - 4.88, 10.0, 0.16, 0.24, mats.orange, false);
      const stairX = arr.x < 0 ? arr.x + 8.0 : arr.x - 8.0;
      const topX = arr.x < 0 ? arr.x + 5.1 : arr.x - 5.1;
      wb.addStaircase(stairX, ay, arr.z, topX, ay + 2.6, arr.z, 2.8, mats.steel);

      if (arr.kind === 'lattice') {
        // Cold-War Curved Lattice Early-Warning Radar Screen (matching ref image 1 left!)
        wb.addBox(arr.x, ay + 5.2, arr.z, 2.2, 5.2, 2.2, mats.steel, true);
        if (T && wb.group) {
          const lg = new T.Group();
          lg.position.set(arr.x, ay + 8.6, arr.z);
          lg.rotation.y = arr.yaw;
          // Wide curved steel mesh frame (11m x 4.4m)
          const frameTop = new T.Mesh(new T.BoxGeometry(11.0, 0.28, 0.32), mats.steel);
          frameTop.position.y = 2.1;
          const frameBot = new T.Mesh(new T.BoxGeometry(11.0, 0.28, 0.32), mats.steel);
          frameBot.position.y = -2.1;
          lg.add(frameTop, frameBot);
          for (let vx = -5.2; vx <= 5.21; vx += 1.3) {
            const bar = new T.Mesh(new T.BoxGeometry(0.14, 4.2, 0.14), mats.steel);
            bar.position.set(vx, 0, -Math.pow(vx / 5.2, 2) * 0.9);
            lg.add(bar);
          }
          for (let hy = -1.4; hy <= 1.41; hy += 0.7) {
            const hBar = new T.Mesh(new T.BoxGeometry(10.8, 0.10, 0.10), mats.orange);
            hBar.position.set(0, hy, -0.35);
            lg.add(hBar);
          }
          const bcn = new T.Mesh(new T.SphereGeometry(0.32, 8, 6), mats.beaconRed);
          bcn.position.set(0, 2.65, 0);
          lg.add(bcn);
          wb.group.add(lg);
        }
        addProxy(arr.x, ay + 8.6, arr.z, 10.6, 4.2, 1.4, arr.yaw);
      } else {
        // High-Altitude Geodesic Radome + Adjacent Comms Antenna Mast
        wb.addBox(arr.x, ay + 3.6, arr.z, 3.6, 2.0, 3.6, mats.steel, true);
        if (T && wb.group) {
          const dome = new T.Mesh(new T.IcosahedronGeometry(3.7, 1), mats.snow);
          dome.position.set(arr.x, ay + 7.2, arr.z);
          dome.matrixAutoUpdate = false;
          dome.updateMatrix();
          wb.group.add(dome);
          // Adjacent lattice comms tower with microwave drums & aviation beacon
          const mast = new T.Mesh(new T.CylinderGeometry(0.32, 0.65, 11.5, 6), mats.orange);
          mast.position.set(arr.x + 3.8, ay + 8.2, arr.z - 3.6);
          mast.matrixAutoUpdate = false;
          mast.updateMatrix();
          wb.group.add(mast);
          const bcn = new T.Mesh(new T.SphereGeometry(0.34, 8, 6), mats.beaconRed);
          bcn.position.set(arr.x + 3.8, ay + 14.3, arr.z - 3.6);
          bcn.matrixAutoUpdate = false;
          bcn.updateMatrix();
          wb.group.add(bcn);
        }
        addProxy(arr.x, ay + 7.2, arr.z, 6.2, 6.2, 6.2, 0);
      }
    }
  }

  // =========================================================================
  // 3. CANTILEVERED GLASS SKYBRIDGE (Hotel Hubertus 25m x 5.6m Valley Overhang)
  // =========================================================================
  function buildCantileveredGlassSkybridge(wb, mats) {
    const T = getTHREE();
    // Extends straight South from the 2-Story Alpine Lodge Balcony (y = 4.6m) from z = 69.0 out to z = 91.0!
    const deckY = 4.6;
    const zStart = 69.0;
    const zEnd = 91.0;
    const len = zEnd - zStart; // 22m cantilevered projection!
    const zMid = (zStart + zEnd) * 0.5;

    // Doorway threshold deck strictly inside the open 6.2m Lodge South doorway (z = 68.2..69.0, zero wall overlap!)
    wb.addBox(0.0, deckY - 0.24, 68.6, 6.08, 0.44, 0.80, mats.roof, true);

    // Anthracite/steel perimeter walkway deck rails + translucent glacial-cyan glass center floor
    wb.addBox(-2.25, deckY - 0.24, zMid, 1.9, 0.48, len, mats.roof, true);
    wb.addBox(2.25, deckY - 0.24, zMid, 1.9, 0.48, len, mats.roof, true);
    wb.addBox(0.0, deckY - 0.24, zMid, 2.58, 0.44, len - 0.04, mats.glass, true); // Walkable glass center strip!

    // Low panoramic glass guardrails (waist height 1.12m, non-overlapping butt-jointed corners!)
    const sideRailLen = len - 0.24;
    const sideRailZ = zStart + sideRailLen * 0.5;
    wb.addBox(-3.08, deckY + 0.56, sideRailZ, 0.22, 1.12, sideRailLen, mats.glass, true);
    wb.addBox(3.08, deckY + 0.56, sideRailZ, 0.22, 1.12, sideRailLen, mats.glass, true);
    wb.addBox(0.0, deckY + 0.56, zEnd - 0.12, 6.38, 1.12, 0.24, mats.glass, true);

    // Sleek timber-and-steel structural fascia & top handrails (non-overlapping outside glass)
    wb.addBox(-3.26, deckY - 0.24, zMid, 0.16, 0.56, len, mats.lodge, false);
    wb.addBox(3.26, deckY - 0.24, zMid, 0.16, 0.56, len, mats.lodge, false);
    wb.addBox(0.0, deckY + 1.16, zEnd - 0.12, 6.42, 0.09, 0.28, mats.steel, false);

    // Iconic Hotel Hubertus twin pairs of angled stripped-larch / steel structural columns beneath cantilever
    if (T && wb.group) {
      const colGeo = new T.CylinderGeometry(0.32, 0.42, 17.5, 8);
      for (const [cx, cz, tiltZ, tiltX] of [
        [-2.3, 78.5, 0.14, 0.18],
        [2.3, 78.5, -0.14, 0.18],
        [-2.1, 83.2, 0.10, -0.16],
        [2.1, 83.2, -0.10, -0.16]
      ]) {
        const col = new T.Mesh(colGeo, mats.lodge);
        col.position.set(cx, deckY - 8.9, cz);
        col.rotation.set(tiltX, 0, tiltZ);
        col.matrixAutoUpdate = false;
        col.updateMatrix();
        wb.group.add(col);
      }
      // Subtle under-deck steel cross-bracing trusses + warm alpine sunset soffit LED strip
      const warmGlowMat = mats.warmGlow || mats.orange;
      for (const bz of [74, 79, 84, 89]) {
        const beam = new T.Mesh(new T.BoxGeometry(6.1, 0.34, 0.34), mats.steel);
        beam.position.set(0, deckY - 0.64, bz);
        beam.matrixAutoUpdate = false;
        beam.updateMatrix();
        wb.group.add(beam);
      }
      const stripL = new T.Mesh(new T.BoxGeometry(0.14, 0.12, len - 1.2), warmGlowMat);
      stripL.position.set(-3.16, deckY - 0.56, zMid);
      const stripR = new T.Mesh(new T.BoxGeometry(0.14, 0.12, len - 1.2), warmGlowMat);
      stripR.position.set(3.16, deckY - 0.56, zMid);
      stripL.matrixAutoUpdate = stripR.matrixAutoUpdate = false;
      stripL.updateMatrix(); stripR.updateMatrix();
      wb.group.add(stripL, stripR);
    }
    // Mid-bridge tactical low planter/bench cover so sniper duels on the glass skybridge have play
    wb.addBox(0.0, deckY + 0.58, 79.5, 2.2, 1.16, 1.4, mats.lodge, true);
  }

  // =========================================================================
  // 4. ALL 5 INDOOR CQB INTERIORS (Lodge Atrium, Radar Bunker, Gondola Terminal,
  //    Subterranean Maintenance Bay & Locker Rooms, Cliffside Observation Lounge)
  // =========================================================================
  function buildSummitInteriors(wb, mats) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.steel);

    // --- 4A. TWO-STORY ALPINE SKI LODGE ATRIUM (x: -32..+32, z: 49..69, y: 0.0) ---
    // Grand central stone hearth fireplace column rising cleanly through the 2-story open atrium
    wb.addBox(0, 4.4, 59.0, 4.8, 8.8, 3.6, mats.rock, true);
    wb.addBox(0, 0.72, 56.6, 5.2, 1.44, 1.1, mats.lodge, true); // Hearth bench cover North
    wb.addBox(0, 0.72, 61.4, 5.2, 1.44, 1.1, mats.lodge, true); // Hearth bench cover South
    if (T && wb.group) {
      const ember = new T.Mesh(new T.BoxGeometry(2.6, 0.78, 3.76), mats.warmGlow || mats.orange);
      ember.position.set(0, 1.18, 59.0);
      ember.matrixAutoUpdate = false;
      ember.updateMatrix();
      wb.group.add(ember);
    }
    // Reception desk & alpine lounge bar cover (shotgun CQB sightline breakers!)
    wb.addBox(-16.5, 0.65, 56.5, 6.4, 1.30, 1.6, mats.lodge, true);
    wb.addBox(16.5, 0.65, 56.5, 6.4, 1.30, 1.6, mats.lodge, true);
    wb.addBox(-14.0, 0.55, 63.5, 4.2, 1.10, 2.0, mats.concrete, true);
    wb.addBox(14.0, 0.55, 63.5, 4.2, 1.10, 2.0, mats.concrete, true);
    // Rhythmic vertical larch-log architectural facade fins (Hotel Hubertus signature!)
    if (T && wb.group) {
      const finGeo = new T.CylinderGeometry(0.18, 0.22, 9.2, 6);
      for (let fx = -30; fx <= 30; fx += 4.0) {
        if (Math.abs(fx) < 5.5) continue;
        const fin = new T.Mesh(finGeo, mats.lodge);
        fin.position.set(fx, 4.6, 69.35);
        fin.matrixAutoUpdate = false;
        fin.updateMatrix();
        wb.group.add(fin);
      }
    }

    // --- 4B. BRUTALIST RADAR COMMAND BUNKER & SERVER HALL (x: -24..+24, z: -64..-40, y: 10.8) ---
    // Central circular/rectangular holographic tactical command desk
    wb.addBox(0, 10.8 + 0.62, -52.0, 7.6, 1.24, 3.6, mats.steel, true);
    if (T && wb.group) {
      const mapHolo = new T.Mesh(new T.BoxGeometry(5.2, 0.16, 2.2), mats.holoGlow || mats.glass);
      mapHolo.position.set(0, 10.8 + 1.32, -52.0);
      mapHolo.matrixAutoUpdate = false;
      mapHolo.updateMatrix();
      wb.group.add(mapHolo);
    }
    // Server hall racks flanking West & East interior corridors (tight shotgun CQB lanes!)
    for (const sx of [-11.5, -6.5, 6.5, 11.5]) {
      wb.addBox(sx, 10.8 + 1.45, -58.5, 1.5, 2.9, 4.6, mats.steel, true);
      wb.addBox(sx, 10.8 + 1.45, -45.5, 1.5, 2.9, 3.8, mats.steel, true);
    }

    // --- 4C. GONDOLA BOARDING TERMINAL & MACHINERY BAY (x: -98..-70, z: -4..+16, y: 5.4) ---
    // Massive overhead bullwheel drive machinery + control booth inside terminal
    wb.addBox(-77.5, 5.4 + 1.4, 1.5, 5.4, 2.8, 4.2, mats.concrete, true); // Operator control booth
    wb.addBox(-85.0, 5.4 + 0.65, 11.2, 6.8, 1.3, 1.8, mats.orange, true); // Boarding queue divider
    wb.addBox(-78.0, 5.4 + 0.65, 11.2, 3.6, 1.3, 2.2, mats.steel, true);  // Backup generator
    if (T && wb.group) {
      // Giant overhead bullwheel drive pulley turning the twin cable loops
      const wheelGeo = new T.CylinderGeometry(3.4, 3.4, 0.45, 18);
      const wheel = new T.Mesh(wheelGeo, mats.orange);
      wheel.position.set(-90.5, 5.4 + 4.35, 6.0);
      wheel.matrixAutoUpdate = false;
      wheel.updateMatrix();
      wb.group.add(wheel);
      const axle = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 1.6, 10), mats.steel);
      axle.position.set(-90.5, 5.4 + 4.85, 6.0);
      axle.matrixAutoUpdate = false;
      axle.updateMatrix();
      wb.group.add(axle);
    }

    // --- 4D. HEATED SUBTERRANEAN MAINTENANCE BAY & LOCKER ROOMS (x: -28..+28, z: -6..+18, y: 0.0) ---
    // Central Snowcat hydraulic maintenance lift + workbenches
    wb.addBox(0, 0.35, 6.0, 6.6, 0.70, 9.2, mats.steel, true);
    wb.addBox(-7.5, 0.62, 1.5, 2.0, 1.24, 5.4, mats.orange, true); // Tool workbench W
    wb.addBox(7.5, 0.62, 1.5, 2.0, 1.24, 5.4, mats.orange, true);  // Tool workbench E
    // Heated Locker Room banks framing the West & East lateral tunnel portals (wide clear walkway at z = 2..10!)
    for (const lz of [-2.8, 13.6]) {
      wb.addBox(-24.2, 1.35, lz, 1.4, 2.7, 3.8, mats.tunnelArch, true);
      wb.addBox(24.2, 1.35, lz, 1.4, 2.7, 3.8, mats.tunnelArch, true);
    }
    // Changing benches beside the north & south locker alcoves
    wb.addBox(-21.6, 0.45, -2.8, 0.9, 0.9, 3.6, mats.lodge, true);
    wb.addBox(21.6, 0.45, -2.8, 0.9, 0.9, 3.6, mats.lodge, true);
    wb.addBox(-21.6, 0.45, 13.6, 0.9, 0.9, 3.6, mats.lodge, true);
    wb.addBox(21.6, 0.45, 13.6, 0.9, 0.9, 3.6, mats.lodge, true);

    // --- 4E. CLIFFSIDE OBSERVATION LOUNGE (x: +68..+96, z: -4..+16, y: 5.4) ---
    // Requisitioned panoramic resort lounge with military comm desks & curved bar counter
    wb.addBox(82.0, 5.4 + 0.64, 6.0, 7.2, 1.28, 2.2, mats.lodge, true);
    wb.addBox(74.5, 5.4 + 0.64, 2.2, 4.2, 1.28, 1.8, mats.steel, true);
    wb.addBox(89.5, 5.4 + 0.64, 9.8, 4.2, 1.28, 1.8, mats.steel, true);
    // Support columns framing the panoramic observation windows
    for (const cz of [0.0, 12.0]) {
      wb.addBox(75.0, 5.4 + 2.35, cz, 0.9, 4.7, 0.9, mats.concrete, true);
      wb.addBox(89.0, 5.4 + 2.35, cz, 0.9, 4.7, 0.9, mats.concrete, true);
    }
    // Unused proxy helper silence guard
    void addProxy;
  }

  // =========================================================================
  // 5. OUTDOOR ALPINE COVER & PROPS (Snowcats, Ski-Lift Pylons, Fuel Silos,
  //    Retaining Walls, Orange Snow Fencing, Boulders, Pines & Ice Supply Crates)
  // =========================================================================
  function buildAlpineOutdoorProps(wb, mats) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.steel);

    // --- 5A. PISTENBULLY 600 SNOWCATS (True 4.4m track width x 9.0m length x 3.2m height!) ---
    const addPistenBully = (x, z, yaw) => {
      const y = getRidgeSurfaceY(z);
      if (T && wb.group) {
        const g = new T.Group();
        g.position.set(x, y, z);
        g.rotation.y = yaw;

        // Wide twin commercial steel snow-tracks (4.4m outer width!)
        const trackGeo = new T.BoxGeometry(1.25, 1.05, 5.8);
        const tL = new T.Mesh(trackGeo, mats.roof);
        tL.position.set(-1.55, 0.54, 0);
        const tR = new T.Mesh(trackGeo, mats.roof);
        tR.position.set(1.55, 0.54, 0);
        g.add(tL, tR);

        // Lower armored chassis & rear engine deck
        const chassis = new T.Mesh(new T.BoxGeometry(2.4, 1.15, 5.4), mats.orange);
        chassis.position.set(0, 1.18, -0.2);
        const rearDeck = new T.Mesh(new T.BoxGeometry(2.5, 0.85, 2.8), mats.steel);
        rearDeck.position.set(0, 1.85, -1.4);
        g.add(chassis, rearDeck);

        // Iconic forward-raked panoramic operator cab (3.1m top!)
        const cab = new T.Mesh(new T.BoxGeometry(2.35, 1.55, 2.3), mats.orange);
        cab.position.set(0, 2.38, 1.15);
        const windshield = new T.Mesh(new T.BoxGeometry(2.15, 1.05, 0.25), mats.glass);
        windshield.position.set(0, 2.48, 2.26);
        windshield.rotation.x = -0.18;
        const roofBeacon = new T.Mesh(new T.CylinderGeometry(0.18, 0.22, 0.28, 8), mats.beaconRed);
        roofBeacon.position.set(0, 3.28, 1.15);
        // Glowing warm halogen work-headlights across front cab brow
        const headLight = new T.Mesh(new T.BoxGeometry(1.9, 0.22, 0.16), mats.warmGlow || mats.tunnelLight);
        headLight.position.set(0, 3.06, 2.30);
        g.add(cab, windshield, roofBeacon, headLight);

        // Wide curved front snow-grading plow blade (5.0m wide) + hydraulic push arms
        const blade = new T.Mesh(new T.BoxGeometry(5.0, 1.25, 0.36), mats.steel);
        blade.position.set(0, 0.72, 3.75);
        blade.rotation.x = 0.24;
        const armL = new T.Mesh(new T.BoxGeometry(0.28, 0.28, 1.8), mats.steel);
        armL.position.set(-1.1, 0.85, 2.95);
        const armR = new T.Mesh(new T.BoxGeometry(0.28, 0.28, 1.8), mats.steel);
        armR.position.set(1.1, 0.85, 2.95);
        // Rear grooming snow tiller bar
        const tiller = new T.Mesh(new T.BoxGeometry(4.6, 0.72, 1.15), mats.steel);
        tiller.position.set(0, 0.48, -3.55);
        g.add(blade, armL, armR, tiller);

        wb.group.add(g);
      }
      // Solid multi-zone cover proxy so snowcat blocks movement & bullets cleanly!
      addProxy(x, y + 1.45, z, 4.4, 2.9, 7.6, yaw);
    };

    // Park 3 tactical PistenBully Snowcats across the mid terrace & lower/upper staging yards
    addPistenBully(38, 5, -0.42);      // Tier 2 Mid East Courtyard
    addPistenBully(-42, 54, 0.55);     // Tier 1 South-West Lodge Plaza
    addPistenBully(-36, -54, -0.25);   // Tier 3 Upper West Radar Staging

    // --- 5B. SKI-LIFT PYLONS & OVERHEAD HAUL CABLES (Authentic Alpine Grapple Lines!) ---
    // Two parallel ski-lift lines climbing straight up the 10.2° slopes at x = -48 and x = +48
    const liftXs = [-48, 48];
    const pylonZs = [52, 24, -4, -34, -58];
    for (const lx of liftXs) {
      const cableAnchorsL = [];
      const cableAnchorsR = [];
      for (const pz of pylonZs) {
        const py = getRidgeSurfaceY(pz);
        const pylonH = 11.4;
        // Concrete anchor footing + tapered tubular steel pylon shaft (cleanly stacked with zero overlap!)
        wb.addBox(lx, py + 0.65, pz, 2.4, 1.3, 2.4, mats.concrete, true);
        wb.addBox(lx, py + 6.18, pz, 0.92, 9.76, 0.92, mats.steel, true);
        // Wide cantilevered sheave-train cross-arm overhead (solid so players can grapple & perch!)
        wb.addBox(lx, py + pylonH, pz, 6.4, 0.68, 0.95, mats.orange, true);
        // Sheave wheel assemblies cleanly suspended beneath both ends of cross-arm
        wb.addBox(lx - 2.85, py + pylonH - 0.65, pz, 0.55, 0.62, 2.6, mats.steel, false);
        wb.addBox(lx + 2.85, py + pylonH - 0.65, pz, 0.55, 0.62, 2.6, mats.steel, false);
        cableAnchorsL.push([lx - 2.85, py + pylonH - 0.72, pz]);
        cableAnchorsR.push([lx + 2.85, py + pylonH - 0.72, pz]);
      }
      // Continuous taut haul-rope cables connecting all 5 pylons (visual + hanging empty chairlift seats!)
      if (T && wb.group) {
        const addCableSpan = (pts) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
            const len = Math.hypot(dx, dy, dz);
            const cGeo = new T.CylinderGeometry(0.07, 0.07, len, 6);
            cGeo.rotateX(Math.PI * 0.5);
            const cable = new T.Mesh(cGeo, mats.steel);
            cable.position.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
            cable.lookAt(b[0], b[1], b[2]);
            cable.matrixAutoUpdate = false;
            cable.updateMatrix();
            wb.group.add(cable);

            // Hang a static alpine quad chairlift carrier mid-span for silhouette & grapple interest
            const mx = (a[0] + b[0]) * 0.5;
            const my = (a[1] + b[1]) * 0.5;
            const mz = (a[2] + b[2]) * 0.5;
            const hanger = new T.Mesh(new T.BoxGeometry(0.12, 2.1, 0.12), mats.steel);
            hanger.position.set(mx, my - 1.05, mz);
            const seat = new T.Mesh(new T.BoxGeometry(2.1, 0.16, 0.72), mats.orange);
            seat.position.set(mx, my - 2.1, mz);
            const back = new T.Mesh(new T.BoxGeometry(2.1, 0.78, 0.14), mats.steel);
            back.position.set(mx, my - 1.72, mz - 0.34);
            hanger.matrixAutoUpdate = seat.matrixAutoUpdate = back.matrixAutoUpdate = false;
            hanger.updateMatrix(); seat.updateMatrix(); back.updateMatrix();
            wb.group.add(hanger, seat, back);
          }
        };
        addCableSpan(cableAnchorsL);
        addCableSpan(cableAnchorsR);
      }
    }

    // --- 5C. BRUTALIST CONCRETE RETAINING WALLS & INDUSTRIAL FUEL SILOS ---
    // Retaining blast dividers breaking up cross-ridge sniper lanes cleanly
    const retainingWalls = [
      // [x, z, sx, sy, sz, yaw]
      [-58, 6, 12.0, 2.4, 1.2, 0.0],
      [58, 6, 12.0, 2.4, 1.2, 0.0],
      [-12, -20, 9.5, 2.2, 1.1, 0.22],
      [12, -20, 9.5, 2.2, 1.1, -0.22],
      [-62, -22, 10.0, 2.2, 1.1, -0.18],
      [62, -22, 10.0, 2.2, 1.1, 0.18],
      [-14, 34, 9.0, 2.1, 1.1, -0.20],
      [14, 34, 9.0, 2.1, 1.1, 0.20]
    ];
    for (const [wx, wz, sx, sy, sz, yaw] of retainingWalls) {
      const wy = getRidgeSurfaceY(wz);
      if (yaw) wb.addRotBox(wx, wy + sy * 0.5 - 0.15, wz, sx, sy, sz, yaw, mats.concrete, true);
      else wb.addBox(wx, wy + sy * 0.5 - 0.15, wz, sx, sy, sz, mats.concrete, true);
    }

    // Twin Cylindrical Diesel Fuel Silo Clusters (West Tier 2 Courtyard & East Tier 3 Ridge)
    const addFuelSiloPair = (x, z) => {
      const y = getRidgeSurfaceY(z);
      wb.addBox(x, y + 0.3, z, 9.4, 0.6, 5.2, mats.concrete, true);
      if (T && wb.group) {
        const cylGeo = new T.CylinderGeometry(1.85, 1.85, 5.2, 14);
        const capGeo = new T.SphereGeometry(1.85, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
        for (const ox of [-2.25, 2.25]) {
          const tank = new T.Mesh(cylGeo, mats.steel);
          tank.position.set(x + ox, y + 3.2, z);
          const dome = new T.Mesh(capGeo, mats.orange);
          dome.position.set(x + ox, y + 5.8, z);
          tank.matrixAutoUpdate = dome.matrixAutoUpdate = false;
          tank.updateMatrix(); dome.updateMatrix();
          wb.group.add(tank, dome);
        }
        const catwalk = new T.Mesh(new T.BoxGeometry(5.8, 0.22, 1.4), mats.roof);
        catwalk.position.set(x, y + 6.0, z);
        catwalk.matrixAutoUpdate = false;
        catwalk.updateMatrix();
        wb.group.add(catwalk);
      }
      addProxy(x - 2.25, y + 3.4, z, 3.6, 6.2, 3.6, 0);
      addProxy(x + 2.25, y + 3.4, z, 3.6, 6.2, 3.6, 0);
    };
    addFuelSiloPair(-40, 8);
    addFuelSiloPair(46, -54);

    // --- 5D. ORANGE SAFETY SNOW-FENCING (Slope Runouts & Cliff Borders — Prevents Accidental Overslides!) ---
    const addSnowFence = (x0, z0, x1, z1) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const y0 = getRidgeSurfaceY(z0);
      const y1 = getRidgeSurfaceY(z1);
      // Low 1.25m waist-high safety snow fence (blocks runaway downhill slides, easy to vault/jump over intentionally!)
      if (Math.abs(y1 - y0) > 0.08) {
        // Sloped fence: follow the 10.2° ski grade flush from end to end so it never floats or sinks!
        wb.addRamp([x0, y0 + 1.24, z0], [x1, y1 + 1.24, z1], 0.22, mats.orange, 1.24);
      } else {
        const yaw = Math.atan2(dx, dz);
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        wb.addRotBox(mx, y0 + 0.62, mz, 0.22, 1.24, len, yaw, mats.orange, true);
      }
      if (T && wb.group) {
        const posts = Math.max(2, Math.floor(len / 3.4));
        const pGeo = new T.BoxGeometry(0.14, 1.48, 0.14);
        for (let i = 0; i <= posts; i++) {
          const t = i / posts;
          const px = x0 + dx * t, pz = z0 + dz * t;
          const py = getRidgeSurfaceY(pz);
          const pm = new T.Mesh(pGeo, mats.steel);
          pm.position.set(px, py + 0.74, pz);
          pm.matrixAutoUpdate = false;
          pm.updateMatrix();
          wb.group.add(pm);
        }
      }
    };
    // South Cliff safety snow-fencing flanking the Ski Lodge Plaza (with clean gaps at Catch Ledge stairs x = ±46!)
    addSnowFence(-80, 69.2, -52, 69.2);
    addSnowFence(-40, 69.2, -33, 69.2);
    addSnowFence(33, 69.2, 40, 69.2);
    addSnowFence(52, 69.2, 96, 69.2);
    // West Cliff safety snow-fencing north & south of the Gondola Terminal
    addSnowFence(-99.2, -68, -99.2, -38);
    addSnowFence(-99.2, -32, -99.2, -6);
    addSnowFence(-99.2, 18, -99.2, 46);
    // Ski-slope funnel fences inset cleanly outside the new sloped concrete tunnel wingwalls (zero overlap!)
    addSnowFence(-32.9, 19.5, -32.9, 36.0);
    addSnowFence(-23.1, 19.5, -23.1, 36.0);
    addSnowFence(23.1, 19.5, 23.1, 36.0);
    addSnowFence(32.9, 19.5, 32.9, 36.0);
    addSnowFence(-32.9, -34.5, -32.9, -18.0);
    addSnowFence(-23.1, -34.5, -23.1, -18.0);
    addSnowFence(23.1, -34.5, 23.1, -18.0);
    addSnowFence(32.9, -34.5, 32.9, -18.0);

    // --- 5E. ICE-CRUSTED SHIPPING CRATES & ALPINE SUPPLY SLEDS ---
    const crateClusters = [
      // [x, z, yaw, hasSled]
      [-16, 12, 0.15, true], [18, 12, -0.22, true],
      [-64, 34, 0.35, false], [64, 34, -0.35, false],
      [-56, -42, 0.25, true], [56, -42, -0.25, true],
      [0, 32, 0.08, false], [0, -24, -0.10, false],
      [62, 56, 0.32, true], [-62, 56, -0.28, false]
    ];
    for (const [cx, cz, cyaw, hasSled] of crateClusters) {
      const cy = getRidgeSurfaceY(cz);
      wb.addRotBox(cx, cy + 0.88, cz, 3.0, 1.76, 2.2, cyaw, mats.steel, true);
      wb.addRotBox(cx + Math.cos(cyaw) * 2.2, cy + 0.56, cz - Math.sin(cyaw) * 2.2, 1.6, 1.12, 1.6, cyaw + 0.35, mats.orange, true);
      if (hasSled) {
        wb.addRotBox(cx - Math.cos(cyaw) * 2.6, cy + 0.32, cz + Math.sin(cyaw) * 2.6, 2.4, 0.64, 1.5, cyaw - 0.15, mats.snow, true);
      }
    }

    // --- 5F. SNOW-DUSTED BOULDERS, ROCK OUTCROPS & ALPINE PINE CLUSTERS ---
    const boulders = [
      // [x, z, rx, ry, rz]
      [-78, 30, 3.6, 2.4, 3.0], [-40, 32, 3.2, 2.1, 2.8], [40, 32, 3.2, 2.1, 2.8], [78, 30, 3.6, 2.4, 3.0],
      [-76, -20, 3.8, 2.5, 3.2], [-40, -22, 3.0, 2.2, 2.6], [40, -22, 3.0, 2.2, 2.6], [76, -20, 3.8, 2.5, 3.2],
      [-86, -40, 4.2, 2.8, 3.6], [86, -40, 4.2, 2.8, 3.6],
      [-52, 60, 3.4, 2.2, 2.8], [52, 60, 3.4, 2.2, 2.8],
      [-10, 42, 2.8, 1.8, 2.4], [10, 42, 2.8, 1.8, 2.4]
    ];
    if (T && wb.group) {
      const rockGeo = new T.DodecahedronGeometry(1.0, 0);
      for (let i = 0; i < boulders.length; i++) {
        const [bx, bz, rx, ry, rz] = boulders[i];
        const by = getRidgeSurfaceY(bz);
        const bm = new T.Mesh(rockGeo, mats.rock);
        bm.position.set(bx, by + ry * 0.55, bz);
        bm.scale.set(rx, ry, rz);
        bm.rotation.set(0.2, i * 1.1, 0.12);
        bm.matrixAutoUpdate = false;
        bm.updateMatrix();
        wb.group.add(bm);
        // Snow cap atop boulder
        const cap = new T.Mesh(rockGeo, mats.snow);
        cap.position.set(bx, by + ry * 0.92, bz);
        cap.scale.set(rx * 0.74, ry * 0.36, rz * 0.74);
        cap.rotation.set(0.15, i * 1.1, 0.08);
        cap.matrixAutoUpdate = false;
        cap.updateMatrix();
        wb.group.add(cap);
        addProxy(bx, by + ry * 0.55, bz, rx * 1.5, ry * 1.2, rz * 1.5, 0);
      }
    }

    // Playable slope & perimeter Alpine Pine Clusters (solid trunks + crisp multi-tier snow-dusted canopies!)
    const pines = [
      // Slope & flank cover pines (carefully spaced to break sniper sightlines without cluttering ski runs!)
      [-84, 38, 1.25], [-72, 24, 1.15], [-38, 40, 1.20], [-18, 26, 1.10],
      [18, 26, 1.10], [38, 40, 1.20], [72, 24, 1.15], [84, 38, 1.25],
      [-82, -14, 1.25], [-56, -16, 1.15], [-16, -28, 1.10], [16, -28, 1.10],
      [56, -16, 1.15], [82, -14, 1.25], [-88, -62, 1.35], [88, -62, 1.35],
      [-74, 62, 1.20], [74, 62, 1.20], [88, 54, 1.30], [86, 22, 1.25]
    ];
    if (T && wb.group) {
      const trunkGeo = new T.CylinderGeometry(0.32, 0.48, 3.0, 6);
      const coneGeo1 = new T.ConeGeometry(2.6, 4.4, 7);
      const coneGeo2 = new T.ConeGeometry(2.0, 3.8, 7);
      const coneGeo3 = new T.ConeGeometry(1.3, 3.0, 7);
      for (const [px, pz, sc] of pines) {
        const py = getRidgeSurfaceY(pz);
        const tg = new T.Group();
        tg.position.set(px, py, pz);
        tg.scale.setScalar(sc);
        const tr = new T.Mesh(trunkGeo, mats.lodge);
        tr.position.y = 1.5;
        const c1 = new T.Mesh(coneGeo1, mats.pine);
        c1.position.y = 4.2;
        const c2 = new T.Mesh(coneGeo2, mats.pine);
        c2.position.y = 6.6;
        const c3 = new T.Mesh(coneGeo3, mats.snow); // Snow-dusted crown!
        c3.position.y = 8.6;
        tg.add(tr, c1, c2, c3);
        wb.group.add(tg);
        // Solid trunk collision proxy so pines give reliable cover
        addProxy(px, py + 2.4 * sc, pz, 1.1 * sc, 4.8 * sc, 1.1 * sc, 0);
      }
    }
  }

  // =========================================================================
  // 6. NATURAL ALPINE MOUNTAIN CLIFFS & 360° PEAK HORIZON (No Boxy Walls!)
  // =========================================================================
  function buildAlpineCliffPerimeter(wb, mats) {
    const T = getTHREE();
    // North towering sheer rocky mountain cliff wall (z < -70) & East alpine ridge cliff (x > +100)
    // Solid collider barriers right outside playable edge so players stay cleanly inside the mountain ridge
    wb.addBox(0, 18.0, -73.0, 206.0, 16.0, 6.0, mats.rock, true);   // North cliff base
    wb.addBox(103.0, 11.0, 0.0, 6.0, 24.0, 146.0, mats.rock, true); // East cliff base

    if (T && wb.group) {
      // Dramatic faceted rocky mountain face along North & East perimeters
      const cliffGeo = new T.ConeGeometry(1.0, 1.0, 5);
      for (let nx = -110; nx <= 110; nx += 22) {
        const h = 34 + Math.abs(Math.sin(nx * 0.09)) * 22;
        const m = new T.Mesh(cliffGeo, mats.rock);
        m.position.set(nx, 10.0 + h * 0.42, -88 - (Math.abs(nx) % 14));
        m.scale.set(22, h, 20);
        m.rotation.y = nx * 0.13;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        wb.group.add(m);
        const cap = new T.Mesh(cliffGeo, mats.snow);
        cap.position.set(nx, 10.0 + h * 0.72, -88 - (Math.abs(nx) % 14));
        cap.scale.set(11.5, h * 0.42, 10.5);
        cap.rotation.y = nx * 0.13;
        cap.matrixAutoUpdate = false;
        cap.updateMatrix();
        wb.group.add(cap);
      }
      for (let ez = -60; ez <= 76; ez += 22) {
        const h = 28 + Math.abs(Math.cos(ez * 0.08)) * 18;
        const m = new T.Mesh(cliffGeo, mats.rock);
        m.position.set(118 + (Math.abs(ez) % 12), 4.0 + h * 0.42, ez);
        m.scale.set(20, h, 22);
        m.rotation.y = ez * 0.11;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        wb.group.add(m);
      }
      // Steep under-cliff rocky skirt plunging down into the West & South fatal alpine abyss (strictly below y = -0.9, trimmed flush at SW corner!)
      wb.addBox(-96.8, -13.9, -3.0, 6.0, 26.0, 133.6, mats.rock, false);
      wb.addBox(0.0, -13.9, 66.8, 199.6, 26.0, 6.0, mats.rock, false);

      // Sweeping 360° distant alpine mountain ring: South peaks catch warm rosy alpenglow while North peaks settle into deep dusk!
      const farGeo = new T.ConeGeometry(1.0, 1.0, 5);
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + 0.14;
        const dist = 250 + (i % 3) * 42;
        const mh = 72 + (i % 4) * 28;
        const mr = 54 + (i % 3) * 22;
        const px = Math.cos(ang) * dist;
        const pz = Math.sin(ang) * dist;
        const peakMat = (pz > 40 && mats.farPeakSun) ? mats.farPeakSun : mats.farMountain;
        const peak = new T.Mesh(farGeo, peakMat);
        peak.position.set(px, mh * 0.36 - 16, pz);
        peak.scale.set(mr, mh, mr);
        peak.rotation.y = ang;
        peak.matrixAutoUpdate = false;
        peak.updateMatrix();
        wb.group.add(peak);
      }
    }
  }

  // =========================================================================
  // 7. GRAYBOX ZONE SIGNAGE (Clear Wayfinding Across All 5 Indoor Zones & Tunnels)
  // =========================================================================
  function buildSummitSignage(wb, art) {
    if (!art || typeof art.addSignBoard !== 'function') return;
    art.addSignBoard(wb, 0, 15.8, -39.6, 13.0, 2.2, 0, '#2c3a47', '#f0f5fa', 'SUMMIT RADAR COMMAND', 'TIER 3 · ELEVATION 3,420M');
    art.addSignBoard(wb, 0, 8.8, 48.6, 12.6, 2.1, Math.PI, '#523c28', '#f7f1e3', 'ALPINE SUMMIT LODGE', 'TIER 1 · SKYBRIDGE ACCESS');
    art.addSignBoard(wb, -69.6, 10.6, 6.0, 8.8, 1.6, Math.PI * 0.5, '#3b2c20', '#ffaa54', 'GONDOLA TERMINAL', 'DUAL-LANE CLIFF LIFT');
    art.addSignBoard(wb, 67.6, 10.2, 6.0, 9.2, 1.6, -Math.PI * 0.5, '#243c4c', '#c8f0ff', 'OBSERVATION LOUNGE', 'EAST RIDGE PANORAMA');
    art.addSignBoard(wb, -28.0, 9.0, -27.8, 6.4, 1.3, 0, '#2b3947', '#ffd068', 'SNOW TUNNEL W', 'RADAR BUNKER ACCESS ↑');
    art.addSignBoard(wb, 28.0, 9.0, -27.8, 6.4, 1.3, 0, '#2b3947', '#ffd068', 'SNOW TUNNEL E', 'RADAR BUNKER ACCESS ↑');
    art.addSignBoard(wb, -28.0, 3.6, 25.8, 6.4, 1.3, 0, '#2b3947', '#78dcff', 'MAINTENANCE BAY', 'LOCKER ROOMS & TUNNELS');
    art.addSignBoard(wb, 28.0, 3.6, 25.8, 6.4, 1.3, 0, '#2b3947', '#78dcff', 'MAINTENANCE BAY', 'LOCKER ROOMS & TUNNELS');
    art.addSignBoard(wb, -31.8, 3.8, 6.0, 5.6, 1.0, Math.PI * 0.5, '#2b3947', '#ffd068', 'WEST RISING TUNNEL', 'UPPER RADAR FLANK ↑');
    art.addSignBoard(wb, 31.8, 3.8, 6.0, 5.6, 1.0, -Math.PI * 0.5, '#2b3947', '#ffd068', 'EAST RISING TUNNEL', 'UPPER RADAR FLANK ↑');
    art.addSignBoard(wb, 0.0, 3.8, -5.2, 6.2, 1.0, 0, '#2b3947', '#ffd068', 'CENTRAL SKI TUNNEL', 'RADAR BUNKER ACCESS ↑');
  }

  const api = {
    getRidgeSurfaceY,
    buildArchedTunnelRibs,
    buildSummitRadarArrays,
    buildCantileveredGlassSkybridge,
    buildSummitInteriors,
    buildAlpineOutdoorProps,
    buildAlpineCliffPerimeter,
    buildSummitSignage
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SummitProps = api;
})(typeof window !== 'undefined' ? window : globalThis);
