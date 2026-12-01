// Modular procedural 3D aircraft, lived-in airport interiors, tarmac vehicles, and storytelling props for Terminal.
// Uses clean invisible physics proxy colliders (colorWrite:false, depthWrite:false) around curved/multi-part props
// so 3D models render with ZERO Z-fighting while players, bullets, and grapples collide solidly with every prop!
(function (root) {
  function getTHREE() {
    return typeof THREE !== 'undefined' ? THREE : (root && root.THREE) || null;
  }

  let _cachedColliderMat = null;
  function getColliderMat(T) {
    if (!T) return { isProxyCollider: true };
    if (_cachedColliderMat) return _cachedColliderMat;
    if (typeof T.MeshBasicMaterial === 'function') {
      _cachedColliderMat = new T.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        transparent: true,
        opacity: 0
      });
    } else {
      _cachedColliderMat = { isProxyCollider: true };
    }
    return _cachedColliderMat;
  }

  function makeHelpers(wb) {
    const T = getTHREE();
    const matProxy = getColliderMat(T);

    const addSpanBox = (x0, x1, y0, y1, z0, z1, mat, col = true) =>
      wb.addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, x1 - x0, y1 - y0, z1 - z0, mat, col);

    // Adds an invisible solid OBB collider (visible:true so bullet/grapple raycasts hit it, colorWrite:false so zero Z-fight!)
    const addProxyBox = (x, y, z, sx, sy, sz) => {
      const m = wb.addBox(x, y, z, sx, sy, sz, matProxy, true);
      if (m) { m.castShadow = false; m.receiveShadow = false; }
      return m;
    };

    const addProxyRotBox = (x, y, z, sx, sy, sz, yaw) => {
      const m = wb.addRotBox(x, y, z, sx, sy, sz, yaw, matProxy, true);
      if (m) { m.castShadow = false; m.receiveShadow = false; }
      return m;
    };

    const makeLocal = (ox, oy, oz, yaw) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const pt = (lx, ly, lz) => [ox + lx * c + lz * s, oy + ly, oz - lx * s + lz * c];
      const box = (lx, ly, lz, sx, sy, sz, mat, col = true) => {
        const p = pt(lx, ly, lz);
        return wb.addRotBox(p[0], p[1], p[2], sx, sy, sz, yaw, mat, col);
      };
      const proxy = (lx, ly, lz, sx, sy, sz) => {
        const p = pt(lx, ly, lz);
        return addProxyRotBox(p[0], p[1], p[2], sx, sy, sz, yaw);
      };
      const meshInGroup = (parent, geom, mat, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
        if (!T || !parent) return null;
        const m = new T.Mesh(geom, mat);
        m.position.set(lx, ly, lz);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        if (!wb.isPreview) m.receiveShadow = true;
        parent.add(m);
        return m;
      };
      return { pt, box, proxy, meshInGroup };
    };

    return { T, matProxy, addSpanBox, addProxyBox, addProxyRotBox, makeLocal };
  }

  // ---------------------------------------------------------------------------
  // 1. HERO CENTERPIECE: CRASHED WIDE-BODY AIRLINER (GLOBAL AIR FLIGHT 409)
  //    Diagonal breach straight through the L-corner glass into the Crash Atrium
  // ---------------------------------------------------------------------------
  function buildCrashedAirliner(wb, art, mats, origin) {
    const { T, makeLocal } = makeHelpers(wb);
    const { cx, cz, yaw } = origin;
    const loc = makeLocal(cx, 0, cz, yaw);
    const { pt, box, proxy, meshInGroup } = loc;

    let pGroup = null;
    if (T && wb.group) {
      pGroup = new T.Group();
      pGroup.position.set(cx, 0, cz);
      pGroup.rotation.y = yaw;
      wb.group.add(pGroup);
    }

    const geoSeatBase = T ? new T.BoxGeometry(1.15, 0.42, 0.56) : null;
    const geoSeatBack = T ? new T.BoxGeometry(1.15, 0.78, 0.14) : null;
    const geoSeatLeg = T ? new T.BoxGeometry(0.10, 0.42, 0.44) : null;
    const geoWin = T ? new T.BoxGeometry(0.08, 0.46, 0.34) : null;
    const geoTire = T ? new T.CylinderGeometry(0.56, 0.56, 0.36, 14) : null;
    const geoHub = T ? new T.CylinderGeometry(0.24, 0.24, 0.40, 10) : null;

    // --- A. WALKABLE FUSELAGE SHELLS (Strictly non-overlapping floor, walls & roof!) ---
    // Forward Cabin (lz: -24..-6, nose juts deep into the Crash Atrium!)
    box(0, 1.45, -15.0, 5.2, 0.50, 18.0, mats.planeFloor, true);     // Floor top y=1.70, x: -2.6..+2.6
    box(-2.78, 3.35, -15.0, 0.34, 3.30, 18.0, mats.planeBody, true); // Port wall y=1.70..5.00, x: -2.95..-2.61
    box(2.78, 3.35, -15.0, 0.34, 3.30, 18.0, mats.planeBody, true);  // Stbd wall y=1.70..5.00, x: +2.61..+2.95
    box(0, 5.22, -20.5, 5.3, 0.40, 7.0, mats.planeBody, true);       // Roof y=5.02..5.42 (cleanly above wall top 5.00!)
    box(0, 5.22, -9.5, 5.3, 0.40, 6.0, mats.planeBody, true);

    // Mid-Cabin Fracture Breach (lz: -6..+2): Open 8m blast gap + port ramp + yellow evac slide!
    box(0, 1.45, -2.0, 5.2, 0.50, 7.96, mats.steel, true);
    wb.addRamp(pt(-6.8, 0.0, -2.0), pt(-2.4, 1.65, -2.0), 4.4, mats.ramp, 0.45);
    wb.addRamp(pt(2.6, 1.68, 1.5), pt(10.6, 0.0, 1.5), 2.8, mats.evacSlide, 0.34);

    // Aft Cabin (lz: +2..+22, rear cargo ramp down to South-Central Tarmac!)
    box(0, 1.45, 12.0, 5.2, 0.50, 20.0, mats.planeFloor, true);
    box(-2.78, 3.35, 8.5, 0.34, 3.30, 12.0, mats.planeBody, true);   // Port aft wall (open 14.5..22)
    box(2.78, 3.35, 15.5, 0.34, 3.30, 12.0, mats.planeBody, true);   // Stbd aft wall (open 2..9.5)
    box(0, 5.22, 7.0, 5.3, 0.40, 9.0, mats.planeBody, true);
    box(0, 5.22, 18.0, 5.3, 0.40, 7.5, mats.planeBody, true);
    wb.addRamp(pt(0, 1.70, 22.0), pt(0, 0.0, 30.5), 4.6, mats.ramp, 0.48);

    // Smashed Cockpit & Tapered Nose Section (lz: -31..-24, open front windshield breach!)
    box(0, 1.35, -27.5, 3.7, 0.50, 6.96, mats.planeFloor, true);     // Floor top y=1.60, x: -1.85..+1.85
    box(-2.04, 2.95, -27.2, 0.34, 2.70, 6.2, mats.planeBody, true);  // Port cockpit wall y=1.60..4.30
    box(2.04, 2.95, -27.2, 0.34, 2.70, 6.2, mats.planeBody, true);   // Stbd cockpit wall y=1.60..4.30
    box(0, 4.52, -27.2, 3.9, 0.40, 5.8, mats.planeBody, true);       // Cockpit ceiling y=4.32..4.72
    wb.addRamp(pt(0, 0.0, -34.8), pt(0, 1.60, -29.8), 3.6, mats.ramp, 0.45);

    // --- B. CURVED CYLINDRICAL WIDE-BODY FUSELAGE SILHOUETTE & LIVERY (Zero Z-Fight!) ---
    if (pGroup) {
      // Lower curved aluminum belly hull + upper curved roof crown shoulders (radius 3.12 sits cleanly outside ±2.95 walls!)
      for (const [sz, slen] of [[-15.0, 17.9], [12.0, 19.9]]) {
        const bellyGeo = new T.CylinderGeometry(3.12, 3.12, slen, 18, 1, true, Math.PI * 0.54, Math.PI * 0.92);
        meshInGroup(pGroup, bellyGeo, mats.planeBelly, 0, 2.95, sz, Math.PI * 0.5, 0, 0);
        const crownL = new T.CylinderGeometry(3.10, 3.10, slen, 14, 1, true, -Math.PI * 0.44, Math.PI * 0.24);
        meshInGroup(pGroup, crownL, mats.planeBody, 0, 2.95, sz, Math.PI * 0.5, 0, 0);
        const crownR = new T.CylinderGeometry(3.10, 3.10, slen, 14, 1, true, Math.PI * 0.20, Math.PI * 0.24);
        meshInGroup(pGroup, crownR, mats.planeBody, 0, 2.95, sz, Math.PI * 0.5, 0, 0);
      }

      // Exposed curved structural fuselage ribs across mid-cabin fracture breach
      const ribGeo = new T.TorusGeometry(3.04, 0.11, 8, 18, Math.PI * 1.15);
      for (const rz of [-5.2, -3.4, -1.6, 0.4, 2.0]) {
        meshInGroup(pGroup, ribGeo, mats.steel, 0, 2.95, rz, 0, 0, -Math.PI * 0.075);
      }

      // Tapered Aerodynamic Nose Hull (rx=+PI/2 => radiusTop is +Z aft=2.85, radiusBottom is -Z forward=1.55!)
      const noseHull = new T.CylinderGeometry(2.85, 1.55, 5.2, 18, 1, true, Math.PI * 0.56, Math.PI * 0.88);
      meshInGroup(pGroup, noseHull, mats.planeBelly, 0, 2.85, -27.4, Math.PI * 0.5, 0, 0);
      const radome = new T.ConeGeometry(1.48, 2.8, 16);
      meshInGroup(pGroup, radome, mats.planeLivery, 0, 1.48, -31.6, -Math.PI * 0.44, 0, 0);
      // Angled cockpit windshield mullions (center open for entry!)
      for (const side of [-1, 1]) {
        meshInGroup(pGroup, new T.BoxGeometry(0.18, 1.65, 0.22), mats.steel, side * 1.45, 3.62, -29.8, 0.44, 0, side * -0.18);
        meshInGroup(pGroup, new T.BoxGeometry(0.82, 1.18, 0.10), mats.darkGlass, side * 1.72, 3.55, -29.2, 0.36, side * 0.48, 0);
      }
      meshInGroup(pGroup, new T.BoxGeometry(3.2, 0.24, 0.28), mats.steel, 0, 4.38, -29.2);

      // Cockpit Flight Deck Interior (Glare-shield avionics console, throttle pedestal & dual captain chairs!)
      meshInGroup(pGroup, new T.BoxGeometry(2.6, 0.85, 0.90), mats.steel, 0, 2.08, -28.8, 0.16, 0, 0);
      meshInGroup(pGroup, new T.BoxGeometry(2.2, 0.34, 0.08), mats.screenGlow, 0, 2.44, -28.32, -0.35, 0, 0);
      meshInGroup(pGroup, new T.BoxGeometry(0.52, 0.65, 1.30), mats.steel, 0, 1.94, -27.4);
      for (const px of [-1.02, 1.02]) {
        meshInGroup(pGroup, geoSeatBase, mats.seatNavy, px, 1.96, -26.8);
        meshInGroup(pGroup, geoSeatBack, mats.seatNavy, px, 2.50, -26.48, -0.14, 0, 0);
      }

      // Crimson & Navy Airline Cheatline Stripes + Passenger Windows (cleanly outside ±2.95 walls at ±3.02!)
      for (const [z0, z1, sideList] of [[-23.5, -6.5, [-1, 1]], [2.5, 14.0, [-1]], [9.8, 21.5, [1]]]) {
        const len = z1 - z0, midZ = (z0 + z1) * 0.5;
        for (const s of sideList) {
          meshInGroup(pGroup, new T.BoxGeometry(0.06, 0.42, len), mats.planeLivery, s * 3.02, 2.86, midZ);
          meshInGroup(pGroup, new T.BoxGeometry(0.06, 0.18, len), mats.seatNavy, s * 3.02, 2.50, midZ);
          for (let wz = z0 + 0.9; wz <= z1 - 0.8; wz += 1.25) {
            meshInGroup(pGroup, geoWin, mats.darkGlass, s * 3.02, 3.48, wz);
          }
        }
      }
      for (const [ex, ez] of [[-3.03, -22.2], [3.03, -22.2], [-3.03, 3.6], [3.03, 19.6]]) {
        meshInGroup(pGroup, new T.BoxGeometry(0.08, 2.1, 1.22), mats.steel, ex, 3.05, ez);
        meshInGroup(pGroup, new T.BoxGeometry(0.10, 0.22, 0.72), mats.evacSlide, ex, 4.02, ez);
      }

      // --- C. LIVED-IN ABANDONED CABIN INTERIOR (Airline Seat Rows, Overhead Bins & Tipped Trolley!) ---
      const seatRows = [-21.4, -19.2, -17.0, -14.8, -12.6, -10.4, -8.2, 4.4, 6.8, 9.2, 11.6, 14.0, 16.4, 18.8];
      for (let i = 0; i < seatRows.length; i++) {
        const sz = seatRows[i];
        for (const side of [-1, 1]) {
          if ((i === 2 && side === 1) || (i === 5 && side === -1) || (i === 9 && side === 1) || (i === 12 && side === -1)) continue;
          const sx = side * 1.72;
          const tilt = (i % 4 === 1 && side === -1) ? 0.18 : (i % 5 === 2 && side === 1 ? -0.14 : 0);
          meshInGroup(pGroup, geoSeatBase, mats.seatNavy, sx, 2.02, sz, 0, tilt, 0);
          meshInGroup(pGroup, geoSeatBack, mats.seatNavy, sx, 2.58, sz + 0.24, -0.14, tilt, 0);
          meshInGroup(pGroup, geoSeatLeg, mats.steel, sx - 0.36, 1.86, sz, 0, tilt, 0);
          meshInGroup(pGroup, geoSeatLeg, mats.steel, sx + 0.36, 1.86, sz, 0, tilt, 0);
        }
      }
      for (const [zMid, zLen] of [[-15.0, 16.6], [12.0, 18.2]]) {
        for (const side of [-1, 1]) {
          meshInGroup(pGroup, new T.BoxGeometry(1.12, 0.64, zLen), mats.planeBody, side * 1.94, 4.54, zMid, 0, 0, side * 0.24);
        }
        meshInGroup(pGroup, new T.BoxGeometry(0.42, 0.08, zLen - 1.2), mats.tunnelLight, 0, 4.94, zMid);
      }
      // Tipped Beverage Service Trolley in Aft Cabin Aisle + spilled trays
      meshInGroup(pGroup, new T.BoxGeometry(0.68, 1.12, 1.48), mats.steel, 0.28, 2.05, 8.2, 0.12, 0.48, 1.32);
      meshInGroup(pGroup, new T.BoxGeometry(0.42, 0.06, 0.56), mats.planeLivery, -0.35, 1.74, 7.1, 0, 0.3, 0);
      meshInGroup(pGroup, new T.BoxGeometry(0.42, 0.06, 0.56), mats.planeLivery, 0.15, 1.74, 6.4, 0, -0.6, 0);

      // --- D. BUCKLED MAIN & NOSE LANDING GEAR BOGIES ---
      const addLandingBogie = (bx, bz, wheelPairs) => {
        meshInGroup(pGroup, new T.CylinderGeometry(0.24, 0.26, 1.35, 10), mats.steel, bx, 0.85, bz, 0.18, 0, 0);
        for (let w = 0; w < wheelPairs; w++) {
          const wz = bz + (w - (wheelPairs - 1) * 0.5) * 1.28;
          for (const side of [-0.52, 0.52]) {
            meshInGroup(pGroup, geoTire, mats.rubber, bx + side, 0.56, wz, 0, 0, Math.PI * 0.5);
            meshInGroup(pGroup, geoHub, mats.planeBody, bx + side, 0.56, wz, 0, 0, Math.PI * 0.5);
          }
          meshInGroup(pGroup, new T.CylinderGeometry(0.14, 0.14, 1.25, 8), mats.steel, bx, 0.56, wz, 0, 0, Math.PI * 0.5);
        }
      };
      addLandingBogie(0, -25.2, 1);
      addLandingBogie(-3.2, -1.5, 2);
      addLandingBogie(3.2, -1.5, 2);

      // --- E. SWEPT WIDE-BODY VERTICAL TAIL FIN, HORIZONTAL STABILIZERS & APU CONE ---
      const tailCone = new T.CylinderGeometry(0.85, 2.75, 6.8, 16);
      meshInGroup(pGroup, tailCone, mats.planeBody, 0, 3.25, 24.4, Math.PI * 0.44, 0, 0);
      meshInGroup(pGroup, new T.CylinderGeometry(0.42, 0.58, 1.2, 12), mats.steel, 0, 3.88, 28.0, Math.PI * 0.5, 0, 0);
      meshInGroup(pGroup, new T.BoxGeometry(0.82, 4.3, 7.6), mats.planeLivery, 0, 6.8, 22.8);
      meshInGroup(pGroup, new T.BoxGeometry(0.68, 4.1, 5.4), mats.planeLivery, 0, 11.0, 24.2);
      meshInGroup(pGroup, new T.BoxGeometry(0.54, 2.9, 3.4), mats.planeLivery, 0, 14.5, 25.4);
      meshInGroup(pGroup, new T.BoxGeometry(0.76, 10.4, 0.72), mats.planeBody, 0, 9.8, 21.3, -0.34, 0, 0);
      meshInGroup(pGroup, new T.BoxGeometry(0.74, 0.42, 4.6), mats.planeBody, 0, 11.4, 24.5);
      meshInGroup(pGroup, new T.SphereGeometry(0.28, 10, 8), mats.beaconRed, 0, 16.1, 26.2);
      for (const side of [-1, 1]) {
        meshInGroup(pGroup, new T.BoxGeometry(8.2, 0.44, 3.4), mats.planeWing, side * 4.4, 5.2, 24.2, 0, side * -0.32, side * 0.08);
      }

      // --- F. HOLLOW CYLINDRICAL HIGH-BYPASS TURBOFAN ENGINES (Intake=-Z wider 1.75, Exhaust=+Z narrower 1.58!) ---
      const addTurbofanEngine = (ex, ey, ez, rx, ry, rz) => {
        const eg = new T.Group();
        eg.position.set(ex, ey, ez);
        eg.rotation.set(rx, ry, rz);
        meshInGroup(eg, new T.CylinderGeometry(1.58, 1.75, 4.8, 20, 1, true), mats.planeBody, 0, 0, 0, Math.PI * 0.5, 0, 0);
        meshInGroup(eg, new T.TorusGeometry(1.68, 0.18, 10, 20), mats.steel, 0, 0, -2.35);
        meshInGroup(eg, new T.CylinderGeometry(1.38, 1.52, 4.6, 18, 1, true), mats.rubber, 0, 0, 0, Math.PI * 0.5, 0, 0);
        meshInGroup(eg, new T.ConeGeometry(0.46, 1.05, 12), mats.steel, 0, 0, -1.65, -Math.PI * 0.5, 0, 0);
        for (let b = 0; b < 8; b++) {
          meshInGroup(eg, new T.BoxGeometry(0.26, 2.72, 0.08), mats.planeWing, 0, 0, -1.25, 0, 0, (b / 8) * Math.PI);
        }
        meshInGroup(eg, new T.CylinderGeometry(0.62, 1.05, 1.85, 14), mats.steel, 0, 0, 2.85, Math.PI * 0.5, 0, 0);
        meshInGroup(eg, new T.CylinderGeometry(1.74, 1.78, 0.55, 20, 1, true), mats.planeLivery, 0, 0, -1.35, Math.PI * 0.5, 0, 0);
        pGroup.add(eg);
      };
      addTurbofanEngine(-14.2, 1.72, 5.2, 0.08, 0.34, 0.14);
      addTurbofanEngine(11.4, 2.05, -6.2, -0.06, -0.18, 0.05);

      for (const fx of [-6.8, -11.4, -15.8]) {
        meshInGroup(pGroup, new T.BoxGeometry(0.58, 0.56, 3.8), mats.planeBody, fx, 1.54, -1.2);
      }
      meshInGroup(pGroup, new T.BoxGeometry(0.32, 2.8, 2.6), mats.planeLivery, -19.2, 3.2, -2.8, 0, 0, 0.28);
      meshInGroup(pGroup, new T.SphereGeometry(0.22, 8, 8), mats.beaconRed, -19.5, 4.45, -2.8);

      // Crash skid marks flush at y=0.025 (zero Z-fighting with y=0 tarmac!)
      meshInGroup(pGroup, new T.BoxGeometry(1.8, 0.03, 34.0), mats.scorch, -3.4, 0.025, 14.0);
      meshInGroup(pGroup, new T.BoxGeometry(1.8, 0.03, 34.0), mats.scorch, 3.4, 0.025, 14.0);
    }

    // --- G. ZERO-Z-FIGHT INVISIBLE COLLISION PROXIES FOR ALL CURVED & SMALL AIRLINER PARTS ---
    // Cabin seat rows (port & starboard banks), cockpit console & tipped beverage trolley
    proxy(-1.72, 2.32, -15.0, 1.35, 1.24, 14.5);
    proxy(1.72, 2.32, -15.0, 1.35, 1.24, 14.5);
    proxy(-1.72, 2.32, 11.6, 1.35, 1.24, 15.6);
    proxy(1.72, 2.32, 11.6, 1.35, 1.24, 15.6);
    proxy(0.28, 2.08, 8.2, 1.15, 0.85, 1.45);      // Tipped beverage trolley solid cover!
    proxy(0, 2.15, -28.6, 2.6, 0.95, 1.1);         // Cockpit avionics console
    // Landing gear bogies solid collision
    proxy(-3.2, 0.65, -1.5, 1.6, 1.3, 2.6);
    proxy(3.2, 0.65, -1.5, 1.6, 1.3, 2.6);
    // Vertical tail fin, horizontal stabilizers, detached & under-wing turbofans (invisible proxies -> zero Z-fight!)
    proxy(0, 9.6, 23.6, 0.95, 12.2, 6.4);
    proxy(0, 5.2, 24.2, 15.6, 0.56, 3.2);
    proxy(-14.2, 1.72, 5.2, 3.5, 3.3, 4.9);        // Detached port turbofan
    proxy(11.4, 2.05, -6.2, 3.5, 3.3, 4.9);        // Under-wing starboard turbofan
    // Walkable sheared port wing & ramps (visible solid)
    box(-11.0, 2.15, -3.5, 16.5, 0.56, 5.6, mats.planeWing, true);
    wb.addRamp(pt(-19.0, 0.0, -3.5), pt(-14.0, 2.15, -3.5), 4.2, mats.planeWing, 0.45);
    wb.addRamp(pt(2.8, 1.8, -4.0), [42.6, 5.0, -10.5], 5.2, mats.planeWing, 0.55);
    wb.addRamp([41.0, 5.0, -15.5], [42.5, 10.0, -29.5], 4.4, mats.planeWing, 0.52);

    // Crash Atrium Shattered Curtain-Wall Debris & Tripod Worklights (all solid!)
    for (const [dx, dz, sx, sy, sz, ry] of [
      [25.5, -31.8, 2.4, 1.1, 2.0, 0.4], [38.5, -24.5, 2.8, 1.25, 1.9, -0.35],
      [41.2, -14.5, 2.2, 1.0, 2.2, 0.6], [28.0, -37.5, 3.2, 0.85, 1.6, 0.2]
    ]) {
      wb.addRotBox(dx, sy * 0.5, dz, sx, sy, sz, ry, mats.rubble, true);
    }
    wb.addRamp([21.5, 0.0, -31.8], [23.8, 5.0, -34.2], 0.42, mats.steel, 0.42);
    wb.addRamp([41.8, 0.0, -9.2], [44.2, 5.0, -11.6], 0.42, mats.steel, 0.42);
    for (const [fx, fz, fyaw] of [[32.0, -41.0, 0.4], [47.5, -34.0, -1.2]]) {
      wb.addBox(fx, 1.20, fz, 0.24, 2.40, 0.24, mats.quarantine, true);
      wb.addRotBox(fx, 2.62, fz, 0.95, 0.42, 0.34, fyaw, mats.tunnelLight, true);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. HERO CENTERPIECE #2: REGIONAL COMMUTER JET IN MAINTENANCE HANGAR
  //    Fixed forward-pointing nose cone + ZERO clipping box + full proxy collision!
  // ---------------------------------------------------------------------------
  function buildHangarRegionalJet(wb, art, mats, cx, cz) {
    const { T, addProxyBox, addProxyRotBox } = makeHelpers(wb);

    if (T && wb.group) {
      const jg = new T.Group();
      jg.position.set(cx, 0, cz);
      const addPart = (geom, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new T.Mesh(geom, mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        if (!wb.isPreview) m.receiveShadow = true;
        jg.add(m);
        return m;
      };

      // Smooth cylindrical fuselage (z: -8.1..+8.1)
      addPart(new T.CylinderGeometry(1.58, 1.58, 16.2, 18), mats.planeBody, 0, 2.15, 0, Math.PI * 0.5, 0, 0);
      // FIXED FORWARD NOSE CONE (rx=+PI/2 => radiusTop=+Z aft joins 1.58 fuselage, radiusBottom=-Z forward tapers to 0.45!)
      addPart(new T.CylinderGeometry(1.58, 0.45, 3.8, 16), mats.planeBody, 0, 2.02, -9.98, Math.PI * 0.5, 0, 0);
      addPart(new T.SphereGeometry(0.46, 12, 10), mats.seatNavy, 0, 1.98, -11.88);
      // Aft tailcone (rx=+PI/2 => radiusBottom=-Z joins 1.58, radiusTop=+Z tapers to 0.48)
      addPart(new T.CylinderGeometry(0.48, 1.58, 4.4, 16), mats.planeBody, 0, 2.38, 10.28, Math.PI * 0.45, 0, 0);

      // FIXED Forward-tapering Wrap-Around Dark Cockpit Windshield!
      addPart(new T.CylinderGeometry(1.52, 1.18, 1.25, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72), mats.darkGlass, 0, 2.40, -8.55, Math.PI * 0.5, 0, 0);
      for (const side of [-1, 1]) {
        addPart(new T.BoxGeometry(0.06, 0.28, 15.4), mats.seatNavy, side * 1.62, 2.02, -0.2);
        addPart(new T.BoxGeometry(0.06, 0.12, 15.4), mats.quarantine, side * 1.62, 1.80, -0.2);
        for (let wz = -6.2; wz <= 6.2; wz += 1.15) {
          addPart(new T.BoxGeometry(0.06, 0.36, 0.28), mats.darkGlass, side * 1.62, 2.48, wz);
        }
      }

      // Swept low wings + upturned winglets (ZERO straight gray box clipping them!)
      for (const side of [-1, 1]) {
        addPart(new T.BoxGeometry(8.6, 0.34, 3.0), mats.planeWing, side * 4.8, 1.52, -0.8, 0, side * -0.26, side * 0.06);
        addPart(new T.BoxGeometry(0.22, 1.55, 1.15), mats.seatNavy, side * 9.0, 2.28, 0.35, 0, 0, side * -0.22);
      }

      // Iconic CRJ T-Tail (swept vertical fin + high horizontal stabilizer)
      addPart(new T.BoxGeometry(0.42, 4.6, 3.2), mats.seatNavy, 0, 5.2, 9.6, -0.28, 0, 0);
      addPart(new T.BoxGeometry(6.8, 0.28, 1.8), mats.planeWing, 0, 7.25, 10.5);

      // Twin Rear-Mounted Turbofan Engines (intake -Z wider 0.76, exhaust +Z narrower 0.68!)
      for (const side of [-1, 1]) {
        const ex = side * 2.15, ey = 2.88, ez = 7.4;
        addPart(new T.BoxGeometry(0.85, 0.22, 1.6), mats.steel, side * 1.65, ey, ez);
        addPart(new T.CylinderGeometry(0.68, 0.76, 3.2, 16, 1, true), mats.planeBody, ex, ey, ez, Math.PI * 0.5, 0, 0);
        addPart(new T.CylinderGeometry(0.58, 0.66, 3.0, 14), mats.rubber, ex, ey, ez, Math.PI * 0.5, 0, 0);
        addPart(new T.TorusGeometry(0.74, 0.08, 8, 16), mats.steel, ex, ey, ez - 1.58);
      }
      addPart(new T.BoxGeometry(0.12, 1.15, 2.2), mats.quarantine, 3.18, 3.42, 7.4, 0, 0, -0.65);

      // Tricycle Landing Gear with Rubber Tires & Yellow Wheel Chocks
      const wheelGeo = new T.CylinderGeometry(0.40, 0.40, 0.28, 12);
      for (const [gx, gz] of [[0, -8.4], [-2.2, 0.4], [2.2, 0.4]]) {
        addPart(new T.CylinderGeometry(0.12, 0.14, 1.35, 8), mats.steel, gx, 0.95, gz);
        addPart(wheelGeo, mats.rubber, gx - 0.22, 0.40, gz, 0, 0, Math.PI * 0.5);
        addPart(wheelGeo, mats.rubber, gx + 0.22, 0.40, gz, 0, 0, Math.PI * 0.5);
        addPart(new T.BoxGeometry(0.72, 0.20, 0.22), mats.quarantine, gx, 0.10, gz - 0.46);
      }

      wb.group.add(jg);
    }

    // Crisp invisible proxy colliders matching the curved CRJ-900 silhouette (ZERO visual clipping!)
    addProxyBox(cx, 2.15, cz, 3.16, 3.10, 16.2);                  // Main fuselage
    addProxyBox(cx, 2.00, cz - 10.0, 2.2, 2.2, 3.8);              // Forward nose cone
    addProxyBox(cx, 2.38, cz + 10.2, 2.2, 2.2, 4.4);              // Aft tail cone
    addProxyRotBox(cx - 4.8, 1.52, cz - 0.8, 8.6, 0.44, 3.0, 0.26);  // Port swept wing
    addProxyRotBox(cx + 4.8, 1.52, cz - 0.8, 8.6, 0.44, 3.0, -0.26); // Stbd swept wing
    addProxyBox(cx, 5.2, cz + 9.6, 0.55, 4.6, 3.2);               // T-tail fin
    addProxyBox(cx, 7.25, cz + 10.5, 6.8, 0.34, 1.8);             // High horizontal stabilizer
    addProxyBox(cx - 2.15, 2.88, cz + 7.4, 1.55, 1.55, 3.2);      // Port rear engine
    addProxyBox(cx + 2.15, 2.88, cz + 7.4, 1.55, 1.55, 3.2);      // Stbd rear engine
    addProxyBox(cx, 0.65, cz - 8.4, 0.9, 1.3, 0.9);               // Nose landing gear
    addProxyBox(cx - 2.2, 0.65, cz + 0.4, 0.9, 1.3, 0.9);         // Port main gear
    addProxyBox(cx + 2.2, 0.65, cz + 0.4, 0.9, 1.3, 0.9);         // Stbd main gear

    // Maintenance Workstands, Red Tool Chests, Engine Hoist & Overhead Bridge Crane (ALL solid & zero overlap!)
    wb.addBox(cx + 5.6, 1.15, cz + 7.2, 3.4, 2.3, 4.6, mats.quarantine, true);
    wb.addBox(cx + 5.6, 2.84, cz + 9.42, 3.4, 1.06, 0.16, mats.steel, true);
    wb.addBox(cx - 5.4, 0.72, cz - 8.2, 3.2, 1.44, 2.2, mats.planeLivery, true);
    wb.addBox(cx + 6.2, 0.72, cz - 9.4, 3.0, 1.44, 2.0, mats.planeLivery, true);
    wb.addBox(cx + 9.4, 2.34, cz + 10.6, 0.28, 4.68, 0.28, mats.quarantine, true);
    wb.addBox(cx + 13.4, 2.34, cz + 10.6, 0.28, 4.68, 0.28, mats.quarantine, true);
    wb.addBox(cx + 11.4, 4.86, cz + 10.6, 4.4, 0.34, 0.38, mats.quarantine, true);
    wb.addBox(cx - 1.0, 10.55, cz + 2.0, 42.0, 0.78, 1.15, mats.quarantine, true);
    wb.addBox(cx + 4.0, 9.83, cz + 2.0, 2.4, 0.64, 1.65, mats.steel, true);
    art.addSignBoard(wb, -52.0, 9.8, 17.3, 9.6, 1.55, 0, '#0d1d29', '#4de6ff', 'HANGAR 04', 'MAINTENANCE BAY', { neon: true, glowColor: '#3ad6f0', subColor: '#f2c12e', emissiveIntensity: 1.45 });
  }

  // ---------------------------------------------------------------------------
  // 3. LIVED-IN (FROZEN MID-EVACUATION) TERMINAL INTERIORS
  //    Every seat, cart, suitcase cluster, X-ray tunnel, counter & chair has clean solid collision!
  // ---------------------------------------------------------------------------
  function buildTerminalInteriors(wb, art, mats) {
    const { T, addSpanBox, addProxyBox, addProxyRotBox } = makeHelpers(wb);

    // Bolted 4-Seat Concourse Waiting Bench (invisible proxy collider so frame, legs, backs & arms never Z-fight!)
    const addSeatingBank = (x, y, z, yaw, count = 4) => {
      const len = count * 0.88;
      addProxyRotBox(x, y + 0.52, z, len, 1.04, 0.82, yaw);
      if (!T || !wb.group) return;
      const sg = new T.Group();
      sg.position.set(x, y, z);
      sg.rotation.y = yaw;
      const beam = new T.Mesh(new T.BoxGeometry(len - 0.1, 0.10, 0.14), mats.steel);
      beam.position.set(0, 0.28, 0);
      sg.add(beam);
      for (const lx of [-len * 0.42, len * 0.42]) {
        const leg = new T.Mesh(new T.BoxGeometry(0.10, 0.28, 0.56), mats.steel);
        leg.position.set(lx, 0.14, 0);
        sg.add(leg);
      }
      for (let i = 0; i < count; i++) {
        const sx = (i - (count - 1) * 0.5) * 0.88;
        const seat = new T.Mesh(new T.BoxGeometry(0.68, 0.12, 0.54), mats.seatNavy);
        seat.position.set(sx, 0.40, 0.04);
        const back = new T.Mesh(new T.BoxGeometry(0.68, 0.56, 0.10), mats.seatNavy);
        back.position.set(sx, 0.74, -0.26);
        back.rotation.x = -0.14;
        const arm = new T.Mesh(new T.BoxGeometry(0.08, 0.22, 0.50), mats.steel);
        arm.position.set(sx + 0.38, 0.56, 0.02);
        sg.add(seat, back, arm);
      }
      wb.group.add(sg);
    };

    // Abandoned Chrome Luggage Cart (Smarte Carte) stacked with suitcases — invisible proxy collider!
    const addLuggageCart = (x, y, z, yaw, tipped = false) => {
      addProxyRotBox(x, y + (tipped ? 0.45 : 0.58), z, 1.38, tipped ? 0.90 : 1.16, 0.92, yaw);
      if (!T || !wb.group) return;
      const cg = new T.Group();
      cg.position.set(x, y + (tipped ? 0.36 : 0), z);
      cg.rotation.set(tipped ? 0.55 : 0, yaw, tipped ? 0.85 : 0);
      const frame = new T.Mesh(new T.BoxGeometry(1.28, 0.08, 0.76), mats.steel);
      frame.position.set(0, 0.22, 0);
      const handle = new T.Mesh(new T.BoxGeometry(0.08, 1.02, 0.72), mats.steel);
      handle.position.set(-0.58, 0.72, 0);
      const bag1 = new T.Mesh(new T.BoxGeometry(0.68, 0.42, 0.48), mats.planeLivery);
      bag1.position.set(0.08, 0.48, 0.04);
      const bag2 = new T.Mesh(new T.BoxGeometry(0.54, 0.36, 0.42), mats.quarantine);
      bag2.position.set(0.06, 0.88, -0.02);
      bag2.rotation.y = 0.22;
      cg.add(frame, handle, bag1, bag2);
      wb.group.add(cg);
    };

    // Scattered Abandoned Suitcases with clean solid proxy collision!
    const bagMats = [mats.planeLivery, mats.seatNavy, mats.quarantine, mats.triage, mats.cafeWarm];
    const addSuitcaseCluster = (x, y, z, seed = 0) => {
      addProxyBox(x, y + 0.30, z, 1.65, 0.60, 1.45);
      if (!T || !wb.group) return;
      for (let i = 0; i < 3; i++) {
        const ang = (seed * 1.7 + i * 2.1);
        const bx = x + Math.cos(ang) * (0.45 + i * 0.22);
        const bz = z + Math.sin(ang) * (0.45 + i * 0.22);
        const h = 0.34 + (i % 2) * 0.20;
        const m = new T.Mesh(new T.BoxGeometry(0.70 - i * 0.08, h, 0.46), bagMats[(seed + i) % bagMats.length]);
        m.position.set(bx, y + h * 0.5 + 0.01, bz);
        m.rotation.y = ang * 0.65;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        wb.group.add(m);
      }
    };

    // --- 3A. NORTH WING: BAGGAGE CLAIM HALL ---
    for (let idx = 0; idx < 2; idx++) {
      const bcx = idx === 0 ? -54.0 : -2.0;
      if (T && wb.group) {
        const capGeo = new T.CylinderGeometry(1.78, 1.78, 1.24, 16);
        for (const endX of [bcx - 6.5, bcx + 6.5]) {
          const cap = new T.Mesh(capGeo, mats.steel);
          cap.position.set(endX, 0.62, -45.0);
          wb.group.add(cap);
        }
        const chute = new T.Mesh(new T.BoxGeometry(2.8, 1.35, 3.8), mats.steel);
        chute.position.set(bcx, 2.05, -48.0);
        chute.rotation.x = 0.32;
        wb.group.add(chute);
      }
      // Solid collision for rounded carousel end-caps & sloped drop chute!
      addProxyBox(bcx - 7.3, 0.64, -45.0, 1.7, 1.28, 3.5);
      addProxyBox(bcx + 7.3, 0.64, -45.0, 1.7, 1.28, 3.5);
      addProxyBox(bcx, 2.05, -48.0, 2.8, 1.4, 3.6);

      addSuitcaseCluster(bcx - 3.6, 1.28, -45.0, idx * 3 + 1);
      addSuitcaseCluster(bcx + 3.4, 1.28, -44.8, idx * 3 + 2);
      art.addSignBoard(wb, bcx, 3.45, -45.0, 5.6, 1.15, 0, '#0c1824', '#ffd04a', `BAGGAGE CLAIM 0${idx + 1}`, 'DOMESTIC ARRIVALS', { neon: true, glowColor: '#ffb830', subColor: '#7be3ff', emissiveIntensity: 1.4 });
    }

    addLuggageCart(-66.5, 0.0, -45.0, 0.35, false);
    addLuggageCart(-40.5, 0.0, -41.5, -0.62, true);
    addLuggageCart(11.5, 0.0, -41.0, 0.45, false);
    addSeatingBank(-64.0, 0.0, -34.2, 0.04, 5);
    addSeatingBank(-46.5, 0.0, -34.2, -0.14, 4);
    addSeatingBank(-4.5, 0.0, -34.2, 0.08, 5);
    addSuitcaseCluster(-58.0, 0.0, -34.8, 4);
    addSuitcaseCluster(-18.5, 0.0, -34.5, 5);

    // Gate A1 Boarding Podium & Monitors (all solid!)
    wb.addBox(-19.0, 0.64, -34.4, 4.2, 1.28, 1.4, mats.seatNavy, true);
    wb.addBox(-19.8, 1.52, -34.4, 0.65, 0.46, 0.34, mats.screenGlow, true);
    wb.addBox(-18.2, 1.52, -34.4, 0.65, 0.46, 0.34, mats.screenGlow, true);
    art.addSignBoard(wb, -18.8, 8.6, -32.6, 4.6, 1.1, 0, '#0e1924', '#48e6ff', 'GATE A1', 'BOARDING SUSPENDED', { neon: true, glowColor: '#38d8ff', subColor: '#ff6454', emissiveIntensity: 1.45 });

    // --- 3B. EAST WING CENTER: SECURITY CHECKPOINT (X-Ray Tunnels, Bins & Stanchions — Solid & Zero Z-Fight!) ---
    const secLanes = [48.0, 58.0, 68.0];
    for (let i = 0; i < secLanes.length; i++) {
      const sx = secLanes[i];
      // Tapered X-ray tunnel hood cleanly perched ABOVE belt top (y=0.25..1.42) so players can vault or take cover!
      wb.addBox(sx, 0.86, -3.2, 2.36, 1.18, 2.2, mats.steel, true);
      wb.addBox(sx, 0.80, -4.38, 2.05, 0.96, 0.10, mats.rubber, false);
      wb.addBox(sx, 0.80, -2.02, 2.05, 0.96, 0.10, mats.rubber, false);
      wb.addBox(sx + 2.4, 1.72, -3.2, 0.85, 0.54, 0.42, mats.screenGlow, true);
      wb.addBox(sx + 5.2, 3.42, -3.2, 1.8, 0.14, 0.22, i === 1 ? mats.beaconRed : mats.screenGlow, false);
      // Stacked grey TSA security bins (clean non-overlapping + solid!)
      for (let b = 0; b < 3; b++) {
        wb.addBox(sx - 1.95, 0.10 + b * 0.20, -6.2, 0.72, 0.18, 0.56, mats.cover, true);
      }
      wb.addRotBox(sx - 1.55, 0.10, 1.4, 0.72, 0.18, 0.56, 0.45 + i * 0.3, mats.cover, true);
    }
    // Zig-Zag Security Queue Stanchions (visual posts + waist-high belt + solid proxy collider!)
    if (T && wb.group) {
      const postGeo = new T.CylinderGeometry(0.05, 0.05, 0.95, 8);
      const baseGeo = new T.CylinderGeometry(0.18, 0.20, 0.06, 10);
      for (let row = 0; row < 2; row++) {
        const rz = row === 0 ? 7.2 : 11.4;
        for (let px = 44.5; px <= 52.5; px += 2.6) {
          const post = new T.Mesh(postGeo, mats.steel);
          post.position.set(px, 0.48, rz);
          const base = new T.Mesh(baseGeo, mats.rubber);
          base.position.set(px, 0.03, rz);
          wb.group.add(post, base);
        }
        const belt = new T.Mesh(new T.BoxGeometry(8.0, 0.08, 0.04), mats.quarantine);
        belt.position.set(48.5, 0.86, rz);
        wb.group.add(belt);
      }
    }
    addProxyBox(48.5, 0.48, 7.2, 8.2, 0.96, 0.28);
    addProxyBox(48.5, 0.48, 11.4, 8.2, 0.96, 0.28);
    art.addSignBoard(wb, 58.0, 4.1, -8.8, 8.4, 1.15, 0, '#0f1924', '#ffd04a', 'SECURITY CHECKPOINT', 'QUARANTINE SCREENING', { neon: true, glowColor: '#ffba32', subColor: '#ff6454', emissiveIntensity: 1.45 });

    // --- 3C. SOUTH DEPARTURES LOBBY: CHECK-IN COUNTERS, FIDS BOARDS & CONCOURSE DINER ---
    addSpanBox(73.2, 75.8, 0.0, 1.18, 29.0, 54.0, mats.seatNavy, true);
    addSpanBox(73.0, 76.0, 1.19, 1.31, 29.0, 54.0, mats.termFloor, true);
    for (let cz = 31.5; cz <= 51.5; cz += 5.0) {
      wb.addBox(74.4, 1.56, cz, 0.55, 0.48, 0.65, mats.screenGlow, true);
      wb.addBox(71.8, 0.14, cz + 1.8, 1.4, 0.28, 1.6, mats.steel, true);
    }
    art.addSignBoard(wb, 78.6, 3.45, 41.5, 11.4, 2.2, -Math.PI * 0.5, '#0b1018', '#ff5848', 'DEPARTURES — CANCELLED', 'EMERGENCY QUARANTINE LOCKDOWN', { neon: true, glowColor: '#ff4232', subColor: '#ffd04a', emissiveIntensity: 1.65 });
    for (const kz of [34.5, 38.5, 46.5, 50.5]) {
      wb.addBox(64.8, 0.95, kz, 0.95, 1.9, 0.85, mats.seatNavy, true);
      wb.addBox(64.26, 1.38, kz, 0.06, 0.62, 0.54, mats.screenGlow, false);
    }

    // Walk-In Concourse Cafe / Diner ("TERMINAL COFFEE & DINER" — all counters, machines & chairs solid!)
    addSpanBox(43.2, 49.8, 0.0, 1.16, 32.0, 33.4, mats.cafeWarm, true);
    addSpanBox(43.2, 44.6, 0.0, 1.16, 33.42, 42.4, mats.cafeWarm, true);
    addSpanBox(43.0, 50.0, 1.17, 1.29, 31.9, 33.5, mats.termFloor, true);
    wb.addBox(45.6, 1.66, 32.7, 1.15, 0.72, 0.78, mats.steel, true);
    wb.addBox(48.2, 1.64, 32.7, 1.65, 0.68, 0.84, mats.darkGlass, true);
    art.addSignBoard(wb, 46.6, 3.65, 32.2, 6.2, 1.15, 0, '#22130e', '#ffcf6e', 'TERMINAL CAFE', 'COFFEE • BAKERY • DINER', { neon: true, glowColor: '#ff9f43', subColor: '#ff6e9c', emissiveIntensity: 1.6 });
    for (const [tx, tz] of [[47.8, 37.2], [51.2, 41.0], [47.2, 42.2]]) {
      wb.addBox(tx, 0.46, tz, 1.35, 0.92, 1.35, mats.cafeWarm, true);
      wb.addBox(tx - 0.98, 0.36, tz, 0.46, 0.72, 0.46, mats.steel, true);
      wb.addBox(tx + 0.98, 0.36, tz, 0.46, 0.72, 0.46, mats.steel, true);
    }
    addSeatingBank(58.5, 0.0, 54.5, Math.PI, 6);
    addLuggageCart(54.0, 0.0, 49.5, -0.4, false);

    // --- 3D. TIER +1 UPPER MEZZANINE: DUTY-FREE SHOP, VIP LOUNGES & PLANTERS ---
    wb.addBox(74.8, 5.72, -8.5, 5.2, 1.44, 1.1, mats.cafeWarm, true);
    wb.addBox(74.8, 5.72, -3.5, 5.2, 1.44, 1.1, mats.cafeWarm, true);
    wb.addBox(71.2, 5.60, 1.8, 4.4, 1.20, 1.2, mats.seatNavy, true);
    wb.addBox(71.2, 6.44, 1.8, 0.55, 0.44, 0.36, mats.screenGlow, true);
    art.addSignBoard(wb, 73.0, 8.65, -12.0, 5.8, 1.15, 0, '#121828', '#52f0ff', 'DUTY FREE', 'NEWS • TRAVEL • GIFTS', { neon: true, glowColor: '#36e0ff', subColor: '#ff6ec7', emissiveIntensity: 1.55 });

    addSeatingBank(-46.0, 5.0, -57.2, 0, 5);
    addSeatingBank(-18.0, 5.0, -57.2, 0, 5);
    addSeatingBank(40.0, 5.0, -57.2, 0, 5);
    addSeatingBank(45.2, 5.0, 16.0, Math.PI * 0.5, 4);
    for (const [px, pz] of [[-60, -52.5], [-2, -52.5], [30, -52.5], [47.2, 2.0], [47.2, 26.0], [60.0, 48.0]]) {
      wb.addBox(px, 5.42, pz, 2.2, 0.84, 2.2, mats.rubble, true);
      wb.addBox(px, 5.93, pz, 1.8, 0.16, 1.8, mats.mossFoliage || mats.triage, true);
    }
    art.addSignBoard(wb, -32.0, 8.6, -43.5, 5.4, 0.95, 0, '#0c1824', '#ffd04a', '← BAGGAGE CLAIM', 'GATES A1 - A4 →', { neon: true, glowColor: '#ffb830', subColor: '#58e6ff', emissiveIntensity: 1.4 });
    art.addSignBoard(wb, 58.0, 8.6, 28.4, 5.8, 0.95, Math.PI, '#0c1824', '#ffd04a', 'DEPARTURES', 'SECURITY ↓', { neon: true, glowColor: '#ffb830', subColor: '#58e6ff', emissiveIntensity: 1.4 });

    // --- 3E. TIER -1 UNDERGROUND BAGGAGE SORTING PLANT (Zero Z-Fight Ducts, Scanner Arches & ULDs!) ---
    wb.addBox(18.0, -1.04, -47.2, 74.0, 0.52, 0.80, mats.steel, false);
    wb.addBox(18.0, -0.92, -43.0, 74.0, 0.24, 0.45, mats.quarantine, false);
    wb.addBox(18.0, -1.04, -14.0, 62.0, 0.52, 0.80, mats.steel, false);
    wb.addBox(-18.6, -1.04, -12.0, 0.80, 0.52, 56.0, mats.steel, false);

    // High-Clearance Baggage Scanner Gantry Arches: uprights cleanly OUTSIDE conveyor skirts (±2.42m)
    // and ending at y=-1.86 strictly BELOW overhead crossbeam (y=-1.84..-1.40) -> ZERO overlap, solid posts!
    const addScannerArch = (ax, az, alongX) => {
      if (alongX) {
        wb.addBox(ax, -3.23, az - 2.42, 0.44, 2.74, 0.38, mats.quarantine, true);
        wb.addBox(ax, -3.23, az + 2.42, 0.44, 2.74, 0.38, mats.quarantine, true);
        wb.addBox(ax, -1.62, az, 0.82, 0.44, 5.26, mats.steel, true);
        wb.addBox(ax, -1.90, az, 0.24, 0.08, 3.2, mats.beaconRed, false);
      } else {
        wb.addBox(ax - 2.42, -3.23, az, 0.38, 2.74, 0.44, mats.quarantine, true);
        wb.addBox(ax + 2.42, -3.23, az, 0.38, 2.74, 0.44, mats.quarantine, true);
        wb.addBox(ax, -1.62, az, 5.26, 0.44, 0.82, mats.steel, true);
        wb.addBox(ax, -1.90, az, 3.2, 0.08, 0.24, mats.beaconRed, false);
      }
    };
    addScannerArch(8.0, -45.0, true);
    addScannerArch(34.0, -45.0, true);
    addScannerArch(12.0, -12.0, true);
    addScannerArch(-16.0, -24.0, false);
    addScannerArch(-16.0, -2.0, false);

    // Aluminum LD3 Aviation ULD Cargo Containers (cleanly offset away from conveyor skirts -> ZERO Z-fight!)
    for (const [ux, uz] of [[4.0, -48.3], [28.0, -41.7], [42.0, -15.3], [-12.6, -32.0], [54.4, -36.0]]) {
      wb.addBox(ux, -3.82, uz, 1.9, 1.56, 1.55, mats.planeBody, true);
      wb.addBox(ux, -3.82, uz + 0.82, 1.45, 1.12, 0.05, mats.seatNavy, false);
    }
    addSuitcaseCluster(-4.0, -4.6, -48.2, 7);
    addSuitcaseCluster(55.5, -4.6, -6.0, 8);
    art.addSignBoard(wb, 57.0, -1.45, -48.8, 5.2, 0.95, 0, '#0f1a24', '#ffd04a', 'SORTING BAY B1', 'HIGH-SPEED BELT', { neon: true, glowColor: '#ffba32', subColor: '#58e6ff', emissiveIntensity: 1.45 });
  }

  // ---------------------------------------------------------------------------
  // 4. PLAYABLE ATC TOWER CRAFT, LIVING TARMAC VEHICLES, QUARANTINE CHECKPOINT & ROOF DETAILS
  // ---------------------------------------------------------------------------
  function buildTarmacAndAtcProps(wb, art, mats, atcX, atcZ, jMid) {
    const { T, addProxyBox, makeLocal } = makeHelpers(wb);

    // --- 4A. ATC TOWER ARCHITECTURAL UPGRADE (Flared Mullions, 360° Radar Console & ASR Dish!) ---
    // Single clean overhanging Sun-Visor Roof Deck sitting flush atop Cab walls (y = 15.60..16.02, zero double slab!)
    wb.addThinDeck(atcX, 16.02, atcZ, 17.6, 17.6, mats.roof, 0.42);
    if (T && wb.group) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const strut = new T.Mesh(new T.BoxGeometry(0.42, 4.7, 0.42), mats.steel);
          strut.position.set(atcX + sx * 7.62, 13.3, atcZ + sz * 7.62);
          strut.rotation.set(sz * 0.14, 0, sx * -0.14);
          wb.group.add(strut);
        }
      }
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const rx = atcX + Math.cos(ang) * 2.15;
        const rz = atcZ + Math.sin(ang) * 2.15;
        const scr = new T.Mesh(new T.BoxGeometry(0.76, 0.52, 0.12), mats.screenGlow);
        scr.position.set(rx, 12.56, rz);
        scr.rotation.set(-0.24, -ang + Math.PI * 0.5, 0);
        wb.group.add(scr);
      }
      const radome = new T.Mesh(new T.IcosahedronGeometry(1.65, 1), mats.planeBody);
      radome.position.set(atcX - 4.0, 17.65, atcZ - 3.6);
      wb.group.add(radome);
      const asrPed = new T.Mesh(new T.CylinderGeometry(0.42, 0.56, 2.6, 12), mats.steel);
      asrPed.position.set(atcX + 3.6, 17.32, atcZ + 3.0);
      const asrSail = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 1.45, 14, 1, true, -0.75, 1.5), mats.planeLivery);
      asrSail.position.set(atcX + 3.6, 19.05, atcZ + 3.0);
      asrSail.rotation.y = 0.65;
      const asrBar = new T.Mesh(new T.BoxGeometry(3.8, 0.22, 0.24), mats.planeBody);
      asrBar.position.set(atcX + 3.6, 19.95, atcZ + 3.0);
      asrBar.rotation.y = 0.65;
      wb.group.add(asrPed, asrSail, asrBar);
      const beacon = new T.Mesh(new T.SphereGeometry(0.32, 10, 8), mats.beaconRed);
      beacon.position.set(atcX, 21.6, atcZ);
      wb.group.add(beacon);
    }
    // Solid collision proxies for ATC rooftop radome & ASR radar pedestal
    addProxyBox(atcX - 4.0, 17.65, atcZ - 3.6, 3.1, 3.1, 3.1);
    addProxyBox(atcX + 3.6, 18.0, atcZ + 3.0, 1.4, 3.9, 1.4);

    wb.addBox(atcX - 3.4, 6.6, atcZ - 2.2, 1.4, 2.2, 3.2, mats.steel, true);
    wb.addBox(atcX - 2.66, 6.8, atcZ - 2.2, 0.06, 1.4, 2.4, mats.screenGlow, false);
    wb.addBox(atcX + 3.4, 6.6, atcZ + 2.2, 1.4, 2.2, 3.2, mats.steel, true);
    art.addSignBoard(wb, atcX, 4.7, atcZ - 6.7, 5.2, 1.0, Math.PI, '#0c1824', '#58f0d8', 'ATC TOWER', 'FLIGHT CONTROL', { neon: true, glowColor: '#36e6c8', subColor: '#ffd04a', emissiveIntensity: 1.5 });

    // --- 4B. SHATTERED JETWAY DUAL-WHEEL BOGIE COLUMN & MOBILE BOARDING AIRSTAIRS ---
    wb.addBox(jMid[0], jMid[1] * 0.5, jMid[2], 0.92, jMid[1] - 0.1, 0.92, mats.steel, true);
    wb.addBox(jMid[0], 0.55, jMid[2], 2.8, 0.52, 1.4, mats.steel, true);
    if (T && wb.group) {
      const jtWheel = new T.CylinderGeometry(0.62, 0.62, 0.42, 14);
      for (const ox of [-1.22, 1.22]) {
        const w = new T.Mesh(jtWheel, mats.rubber);
        w.position.set(jMid[0] + ox, 0.62, jMid[2]);
        w.rotation.z = Math.PI * 0.5;
        wb.group.add(w);
      }
    }
    // Mobile Passenger Boarding Airstairs (solid stair + landing + wheeled base!)
    wb.addStaircase(-2.0, 0.0, 20.5, 4.5, 2.4, 15.0, 2.1, mats.quarantine);
    wb.addThinDeck(5.2, 2.4, 14.4, 2.4, 2.2, mats.steel, 0.26);
    wb.addBox(5.2, 1.06, 14.4, 2.0, 2.12, 1.8, mats.planeBody, true);
    if (T && wb.group) {
      const stWheel = new T.CylinderGeometry(0.38, 0.38, 0.24, 10);
      for (const [wx, wz] of [[4.2, 13.4], [6.2, 15.2], [-1.2, 19.6], [-2.8, 21.4]]) {
        const w = new T.Mesh(stWheel, mats.rubber);
        w.position.set(wx, 0.38, wz);
        w.rotation.z = Math.PI * 0.5;
        wb.group.add(w);
      }
    }

    // --- 4C. MULTI-PART JET-A FUEL TANKER TRUCK (Invisible Proxy Colliders -> ZERO Box Clipping!) ---
    {
      const tx = 15.0, tz = 39.0, tyaw = 0.35;
      const loc = makeLocal(tx, 0, tz, tyaw);
      loc.proxy(0, 1.85, -0.8, 3.1, 3.6, 9.4);   // Solid proxy around cylindrical tank + chassis!
      loc.proxy(0, 1.35, 6.2, 3.1, 2.6, 3.6);    // Solid proxy around truck cab!
      if (T && wb.group) {
        const tg = new T.Group();
        tg.position.set(tx, 0, tz);
        tg.rotation.y = tyaw;
        const addP = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
          const mesh = new T.Mesh(g, m);
          mesh.position.set(x, y, z);
          if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
          tg.add(mesh);
        };
        addP(new T.BoxGeometry(2.6, 0.42, 13.6), mats.steel, 0, 0.72, 0.8);
        addP(new T.CylinderGeometry(1.48, 1.48, 9.2, 18), mats.planeLivery, 0, 2.15, -0.8, Math.PI * 0.5, 0, 0);
        addP(new T.CylinderGeometry(1.51, 1.51, 0.55, 18), mats.planeBody, 0, 2.15, -0.8, Math.PI * 0.5, 0, 0);
        addP(new T.BoxGeometry(1.1, 0.22, 7.6), mats.steel, 0, 3.74, -0.8);
        for (const hz of [-3.4, -0.8, 1.8]) {
          addP(new T.CylinderGeometry(0.36, 0.36, 0.24, 12), mats.steel, 0, 3.92, hz);
        }
        // Detailed truck cab body, windshield, grille, bumper & roof amber lightbar
        addP(new T.BoxGeometry(2.95, 1.85, 3.3), mats.quarantine, 0, 1.86, 6.2);
        addP(new T.BoxGeometry(2.6, 0.88, 0.10), mats.darkGlass, 0, 2.15, 7.88);
        addP(new T.BoxGeometry(2.1, 0.52, 0.12), mats.steel, 0, 1.24, 7.90);
        addP(new T.BoxGeometry(3.2, 0.34, 0.42), mats.steel, 0, 0.66, 8.05);
        addP(new T.BoxGeometry(1.1, 0.22, 0.28), mats.evacSlide, 0, 2.90, 6.2);
        const wGeo = new T.CylinderGeometry(0.58, 0.58, 0.42, 14);
        for (const wz of [-3.8, -1.6, 5.6]) {
          for (const side of [-1.42, 1.42]) {
            addP(wGeo, mats.rubber, side, 0.58, wz, 0, 0, Math.PI * 0.5);
          }
        }
        wb.group.add(tg);
      }
      art.addSignBoard(wb, tx + 2.0, 2.2, tz, 4.4, 0.82, tyaw + Math.PI * 0.5, '#42100e', '#ffcf6e', 'JET-A FUEL', 'FLAMMABLE', { neon: true, glowColor: '#ff6448', subColor: '#ff6454', emissiveIntensity: 1.15 });
    }

    // --- 4D. TWO MULTI-PART BAGGAGE TRACTOR TUGS + TOWED LUGGAGE TRAINS (Invisible Proxy Colliders!) ---
    const addBaggageTrain = (bx, bz, yaw) => {
      const loc = makeLocal(bx, 0, bz, yaw);
      loc.proxy(0, 1.05, 0, 2.0, 2.1, 3.3);
      loc.proxy(0, 0.72, -4.6, 2.0, 1.44, 3.8);
      if (!T || !wb.group) return;
      const g = new T.Group();
      g.position.set(bx, 0, bz);
      g.rotation.y = yaw;
      const addP = (geom, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const mesh = new T.Mesh(geom, m);
        mesh.position.set(x, y, z);
        if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
        g.add(mesh);
      };
      // Tug body chassis, open cab canopy, pillars, windshield & tow hitch
      addP(new T.BoxGeometry(1.9, 0.82, 3.2), mats.quarantine, 0, 0.78, 0);
      addP(new T.BoxGeometry(1.9, 0.14, 1.8), mats.steel, 0, 2.08, 0.1);
      for (const sx of [-0.88, 0.88]) {
        addP(new T.BoxGeometry(0.10, 0.86, 0.10), mats.steel, sx, 1.62, 0.92);
        addP(new T.BoxGeometry(0.10, 0.86, 0.10), mats.steel, sx, 1.62, -0.72);
      }
      addP(new T.BoxGeometry(1.66, 0.68, 0.08), mats.darkGlass, 0, 1.65, 0.95);
      addP(new T.BoxGeometry(0.18, 0.14, 1.4), mats.steel, 0, 0.42, -2.2);
      // Trailer flatbed & colorful stacked suitcases (fully visible with zero box covering them!)
      addP(new T.BoxGeometry(1.9, 0.18, 3.6), mats.steel, 0, 0.44, -4.6);
      addP(new T.BoxGeometry(0.76, 0.48, 0.56), mats.planeLivery, -0.35, 0.78, -3.7, 0, 0.15, 0);
      addP(new T.BoxGeometry(0.84, 0.52, 0.62), mats.seatNavy, 0.36, 0.80, -4.5, 0, -0.22, 0);
      addP(new T.BoxGeometry(0.72, 0.46, 0.58), mats.triage, -0.15, 0.76, -5.5, 0, 0.35, 0);
      addP(new T.BoxGeometry(0.66, 0.42, 0.52), mats.quarantine, 0.12, 1.24, -4.2, 0, 0.45, 0);
      const wGeo = new T.CylinderGeometry(0.36, 0.36, 0.26, 10);
      for (const wz of [1.1, -1.0, -3.3, -5.8]) {
        for (const sx of [-0.96, 0.96]) addP(wGeo, mats.rubber, sx, 0.36, wz, 0, 0, Math.PI * 0.5);
      }
      wb.group.add(g);
    };
    addBaggageTrain(-36.5, 5.5, 0.28);
    addBaggageTrain(-20.0, 32.0, -0.32);

    // --- 4E. QUARANTINE MILITARY PATROL HUMVEE BLOCKADE (Clean Multi-Part + Proxy Collider!) ---
    {
      const hx = 27.5, hz = 23.0, hyaw = -0.35;
      const loc = makeLocal(hx, 0, hz, hyaw);
      loc.proxy(0, 1.05, 0, 2.5, 2.1, 5.2);
      if (T && wb.group) {
        const hg = new T.Group();
        hg.position.set(hx, 0, hz);
        hg.rotation.y = hyaw;
        const addP = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
          const mesh = new T.Mesh(g, m);
          mesh.position.set(x, y, z);
          if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
          hg.add(mesh);
        };
        addP(new T.BoxGeometry(2.3, 0.76, 5.0), mats.triage, 0, 0.84, 0);         // Lower hull/hood
        addP(new T.BoxGeometry(2.2, 0.84, 2.8), mats.triage, 0, 1.64, -0.55);     // Upper armored cab
        addP(new T.BoxGeometry(1.95, 0.62, 0.10), mats.darkGlass, 0, 1.64, 0.88, -0.22, 0, 0);
        addP(new T.BoxGeometry(2.2, 0.22, 0.32), mats.steel, 0, 0.65, 2.66);
        addP(new T.BoxGeometry(0.95, 0.18, 0.24), mats.beaconRed, 0, 2.16, 0.15);
        const wGeo = new T.CylinderGeometry(0.48, 0.48, 0.36, 12);
        for (const wz of [-1.65, 1.65]) {
          for (const sx of [-1.25, 1.25]) addP(wGeo, mats.rubber, sx, 0.48, wz, 0, 0, Math.PI * 0.5);
        }
        wb.group.add(hg);
      }
      art.addSignBoard(wb, 32.8, 2.2, 16.5, 4.8, 1.15, -0.4, '#1c160c', '#ffd04a', 'QUARANTINE ZONE', 'AUTHORIZED ONLY', { neon: true, glowColor: '#ffae2b', subColor: '#ff5848', emissiveIntensity: 1.5 });
    }

    // --- 4F. ARCHED FIELD-HOSPITAL TRIAGE SHELTER DETAILS (Solid Field Cots & Generators!) ---
    for (const [tx, tz, tyaw] of [[-34.0, -14.0, 0.18], [-10.0, 40.0, -0.22]]) {
      const loc = makeLocal(tx, 0, tz, tyaw);
      loc.proxy(-1.85, 0.32, -2.4, 1.88, 0.64, 0.88);
      loc.proxy(-1.85, 0.32, 2.2, 1.88, 0.64, 0.88);
      if (T && wb.group) {
        const tg = new T.Group();
        tg.position.set(tx, 0, tz);
        tg.rotation.y = tyaw;
        const archGeo = new T.TorusGeometry(3.45, 0.12, 8, 16, Math.PI);
        for (const az of [-4.8, -1.6, 1.6, 4.8]) {
          const arch = new T.Mesh(archGeo, mats.steel);
          arch.position.set(0, 1.65, az);
          tg.add(arch);
        }
        for (const cz of [-2.4, 2.2]) {
          const cot = new T.Mesh(new T.BoxGeometry(1.85, 0.14, 0.85), mats.planeBody);
          cot.position.set(-1.85, 0.54, cz);
          const leg1 = new T.Mesh(new T.BoxGeometry(0.10, 0.48, 0.78), mats.steel);
          leg1.position.set(-2.65, 0.24, cz);
          const leg2 = new T.Mesh(new T.BoxGeometry(0.10, 0.48, 0.78), mats.steel);
          leg2.position.set(-1.05, 0.24, cz);
          tg.add(cot, leg1, leg2);
        }
        wb.group.add(tg);
      }
      // Portable Floodlight Generator (cleanly stacked non-overlapping segments + solid!)
      wb.addBox(tx + 5.2, 0.58, tz - 3.6, 1.5, 1.16, 1.2, mats.quarantine, true);
      wb.addBox(tx + 5.2, 3.22, tz - 3.6, 0.16, 4.10, 0.16, mats.steel, true);
      wb.addBox(tx + 5.2, 5.50, tz - 3.6, 1.25, 0.44, 0.34, mats.tunnelLight, true);
    }

    // --- 4G. PAINTED TARMAC APRON MARKINGS & HIGH-MAST FLOODLIGHT TOWERS (ZERO Z-FIGHT!) ---
    wb.addBox(-12.0, 0.025, 14.0, 0.42, 0.03, 74.0, mats.quarantine, false);
    wb.addBox(-34.11, 0.025, 12.0, 43.78, 0.03, 0.42, mats.quarantine, false);
    wb.addBox(-13.11, 0.025, 32.0, 1.78, 0.03, 0.42, mats.quarantine, false);
    wb.addBox(13.11, 0.025, 32.0, 49.78, 0.03, 0.42, mats.quarantine, false);
    wb.addBox(6.0, 0.025, 16.0, 14.0, 0.03, 0.34, mats.planeLivery, false);
    wb.addBox(-26.0, 0.025, -24.0, 12.0, 0.03, 0.34, mats.planeLivery, false);

    // 4 High-Mast Airport Apron Floodlight Poles (pole ends cleanly at y=14.96 below crossbar y=14.98..15.46!)
    for (const [lx, lz] of [[-77.5, -28.0], [-77.5, 8.0], [-18.0, 57.5], [26.0, 57.5]]) {
      wb.addBox(lx, 7.48, lz, 0.55, 14.96, 0.55, mats.steel, true);
      wb.addBox(lx, 15.22, lz, 3.6, 0.48, 0.85, mats.steel, true);
      wb.addBox(lx, 14.84, lz + 0.55, 3.2, 0.24, 0.36, mats.tunnelLight, false);
    }

    // --- 4H. CONCOURSE CEILING BEAMS & ROOFTOP MECHANICAL DETAILS ---
    for (const bx of [-68, -56, -44, -32, -20, -8, 4, 16]) {
      wb.addBox(bx, 9.15, -45.5, 0.42, 0.48, 26.2, mats.steel, false);
    }
    for (const bz of [-48, -36, -24, -12, 0, 12, 24, 36, 48]) {
      wb.addBox(60.5, 9.15, bz, 36.2, 0.48, 0.42, mats.steel, false);
    }
    if (T && wb.group) {
      const fanGeo = new T.CylinderGeometry(0.92, 0.96, 0.44, 14);
      const fanSpots = [
        [-60, 12.60, -37], [-26, 13.00, -46], [-22, 13.00, -46], [-4, 12.40, -40],
        [16, 13.20, -50], [20, 13.20, -50], [70, 13.00, -44], [70, 13.00, -40],
        [70, 12.60, -14], [60, 12.80, 24], [54, 13.00, 46]
      ];
      for (const [fx, fy, fz] of fanSpots) {
        const shroud = new T.Mesh(fanGeo, mats.steel);
        shroud.position.set(fx, fy, fz);
        wb.group.add(shroud);
      }
      const satPed = new T.Mesh(new T.CylinderGeometry(0.32, 0.48, 1.4, 10), mats.steel);
      satPed.position.set(72.0, 10.7, -52.0);
      const satDish = new T.Mesh(new T.ConeGeometry(1.55, 0.55, 16, 1, true), mats.planeBody);
      satDish.position.set(72.0, 11.85, -52.0);
      satDish.rotation.set(0.65, -0.55, 0);
      wb.group.add(satPed, satDish);
    }
    addProxyBox(72.0, 11.2, -52.0, 2.2, 2.4, 2.2);
  }

  // ---------------------------------------------------------------------------
  // 5. POST-APOCALYPTIC OVERGROWN FOLIAGE, NEON FACADE SIGNS, FLICKERING LIGHTS
  //    & NIGHTTIME RAINSTORM RUNWAY ATMOSPHERE (Zero Z-Fight, Pure Atmosphere!)
  // ---------------------------------------------------------------------------
  function buildOvergrownAndNightDetails(wb, art, mats) {
    const { T } = makeHelpers(wb);
    const flickerSigns = [];

    // --- 5A. HERO GLOWING NEON TERMINAL FACADE SIGNS (Proud of fascia -> ZERO Z-fight!) ---
    const signA = art.addSignBoard(
      wb, -32.0, 10.65, -31.02, 14.5, 2.35, 0,
      '#091420', '#4ceaff', 'TERMINAL A', 'INTERNATIONAL QUARANTINE',
      { neon: true, glowColor: '#2cd8ff', subColor: '#ffbe42', emissiveIntensity: 1.75 }
    );
    const signB = art.addSignBoard(
      wb, 41.02, 10.65, 22.0, 13.5, 2.25, -Math.PI * 0.5,
      '#091420', '#ffca4a', 'CONCOURSE B', 'SECURITY • DEPARTURES',
      { neon: true, glowColor: '#ffb22c', subColor: '#4ceaff', emissiveIntensity: 1.65 }
    );
    if (signA && signA.userData && signA.userData.faceMat) flickerSigns.push({ mat: signA.userData.faceMat, base: 1.75, phase: 0.7 });
    if (signB && signB.userData && signB.userData.faceMat) flickerSigns.push({ mat: signB.userData.faceMat, base: 1.65, phase: 2.4 });

    // --- 5B. CONCOURSE INTERIOR FLUORESCENT CEILING LIGHT STRIPS (Steady + Flickering Ballast!) ---
    const steadyMat = mats.tunnelLight;
    const flickMat = mats.flickerLight || mats.tunnelLight;
    // Tier +1 & High Concourse ceiling tubes cleanly below y=9.15 beams (at y=8.82)
    for (const bx of [-62, -44, -26, -8, 10]) {
      wb.addBox(bx, 8.82, -45.5, 4.6, 0.12, 0.42, bx === -26 ? flickMat : steadyMat, false);
    }
    for (const bz of [-36, -18, 0, 18, 36, 50]) {
      wb.addBox(58.0, 8.82, bz, 0.42, 0.12, 4.6, bz === 0 ? flickMat : steadyMat, false);
    }
    // Tier 0 Mezzanine underside fluorescent strips cleanly below y=4.45 soffit (at y=4.34)
    for (const bx of [-64, -46, -28, -10, 8]) {
      wb.addBox(bx, 4.34, -54.0, 4.2, 0.10, 0.36, bx === -46 ? flickMat : steadyMat, false);
    }
    for (const bz of [-2, 14, 34, 48]) {
      wb.addBox(58.0, 4.34, bz, 4.4, 0.10, 0.36, bz === 14 ? flickMat : steadyMat, false);
    }
    // Hangar overhead warm industrial halogen bays cleanly beneath y=11.2 rafters (at y=10.96)
    for (const hz of [24, 36, 48]) {
      wb.addBox(-52.0, 10.96, hz, 3.8, 0.16, 0.85, mats.floodWarm || steadyMat, false);
    }

    if (!T || !wb.group) return { flickerSigns };

    // --- 5C. OVERGROWN POST-APOCALYPTIC HANGING VINES, IVY CURTAINS & WILD PLANTERS ---
    // Single-draw-call InstancedMesh for lush varied-green leaf clusters (zero collision obstruction!)
    const leafPositions = [];
    let seed = 918273;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const addVineDrape = (vx, topY, vz, dropLen, spread = 0.42) => {
      // Thin dark organic vine stem
      const stem = new T.Mesh(new T.CylinderGeometry(0.035, 0.02, dropLen, 5), mats.vineStem || mats.mossFoliage);
      stem.position.set(vx, topY - dropLen * 0.5, vz);
      stem.matrixAutoUpdate = false;
      stem.updateMatrix();
      wb.group.add(stem);
      const steps = Math.max(3, Math.floor(dropLen * 1.65));
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        leafPositions.push({
          x: vx + (rnd() - 0.5) * spread,
          y: topY - t * dropLen - 0.15,
          z: vz + (rnd() - 0.5) * spread,
          sx: 0.45 + rnd() * 0.48,
          sy: 0.36 + rnd() * 0.42,
          sz: 0.45 + rnd() * 0.48,
          ry: rnd() * Math.PI * 2,
          rx: (rnd() - 0.5) * 0.7,
          tint: rnd()
        });
      }
    };

    const addShrubCluster = (cx, baseY, cz, count, rad = 1.25, maxH = 1.15) => {
      for (let i = 0; i < count; i++) {
        const ang = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * rad;
        const h = 0.25 + rnd() * maxH;
        leafPositions.push({
          x: cx + Math.cos(ang) * r,
          y: baseY + h * 0.48,
          z: cz + Math.sin(ang) * r,
          sx: 0.55 + rnd() * 0.72,
          sy: h * (0.65 + rnd() * 0.45),
          sz: 0.55 + rnd() * 0.72,
          ry: rnd() * Math.PI * 2,
          rx: (rnd() - 0.5) * 0.45,
          tint: rnd()
        });
      }
    };

    // 1) Hanging ivy curtains cascading through all 3 open rooftop skylights!
    const skylightVines = [
      // Baggage Skylight (-54..-40, -50..-39)
      [-53.6, 10.0, -49.6, 3.8], [-48.2, 10.0, -49.6, 2.9], [-40.4, 10.0, -46.5, 4.1],
      [-53.6, 10.0, -39.4, 3.2], [-44.0, 10.0, -39.4, 2.6],
      // Crash Atrium Skylight (48..62, -44..-28)
      [48.4, 10.0, -43.6, 4.4], [55.0, 10.0, -43.6, 3.6], [61.6, 10.0, -38.0, 4.2],
      [48.4, 10.0, -28.4, 4.6], [56.5, 10.0, -28.4, 3.1],
      // Security Skylight (54..66, -8..6)
      [54.4, 10.0, -7.6, 3.7], [60.5, 10.0, -7.6, 2.8], [65.6, 10.0, -2.0, 3.9],
      [54.4, 10.0, 5.6, 3.2], [65.6, 10.0, 5.6, 3.5]
    ];
    for (const [vx, vy, vz, dl] of skylightVines) addVineDrape(vx, vy, vz, dl, 0.55);

    // 2) Ivy draping off L-Terminal Tarmac Curtain Wall, Crash Breach & Shattered Jetway!
    const facadeVines = [
      [-68.0, 9.4, -31.15, 3.4], [-56.0, 9.4, -31.15, 2.8], [-32.0, 9.4, -31.15, 4.0],
      [-4.0, 9.4, -31.15, 3.2], [18.0, 9.4, -31.15, 4.6], [22.4, 9.4, -31.15, 5.2],
      [41.15, 9.4, -8.2, 4.8], [41.15, 9.4, 4.0, 3.5], [41.15, 9.4, 28.0, 3.9],
      [41.15, 9.4, 52.0, 3.1],
      // Hanging off ATC Tower Observation Cab overhang!
      [-65.5, 15.8, -19.5, 3.4], [-50.5, 15.8, -19.5, 2.9], [-50.5, 15.8, -4.5, 3.8],
      // Hanging off Hangar 04 open bay door headers!
      [-58.0, 8.4, 15.8, 2.8], [-46.0, 8.4, 15.8, 3.3], [-29.8, 8.4, 22.0, 3.2], [-29.8, 8.4, 42.0, 2.9]
    ];
    for (const [vx, vy, vz, dl] of facadeVines) addVineDrape(vx, vy, vz, dl, 0.50);

    // 3) Overgrown Indoor Mezzanine Planters (lush ferns + trailing vines over balcony edges!)
    for (const [px, pz] of [[-60, -52.5], [-2, -52.5], [30, -52.5], [47.2, 2.0], [47.2, 26.0], [60.0, 48.0]]) {
      addShrubCluster(px, 6.0, pz, 9, 0.95, 1.35);
    }
    addVineDrape(-60.0, 5.0, -49.2, 2.4, 0.45);
    addVineDrape(-2.0, 5.0, -49.2, 2.6, 0.45);
    addVineDrape(47.2, 5.0, 2.0, 2.5, 0.45);
    addVineDrape(47.2, 5.0, 26.0, 2.3, 0.45);

    // 4) Overgrown wild weeds, moss & brush sprouting around Crash Rubble, Tarmac Cracks, Hangar & Roof HVACs!
    const wildSpots = [
      [25.5, 0.0, -31.8, 8, 1.8, 1.0], [38.5, 0.0, -24.5, 9, 2.0, 1.1], [41.2, 0.0, -14.5, 7, 1.6, 0.95],
      [-78.0, 0.0, -24.0, 9, 2.2, 1.2], [-78.0, 0.0, 4.0, 9, 2.2, 1.25], [-48.0, 0.0, -26.0, 7, 1.8, 0.9],
      [-26.0, 0.0, 57.5, 10, 2.8, 1.3], [12.0, 0.0, 57.5, 10, 2.8, 1.25], [34.0, 0.0, 14.0, 7, 1.8, 0.95],
      // Rooftop overgrown moss/fern pockets beside HVAC chillers
      [-60.0, 10.0, -34.2, 7, 1.6, 0.9], [-24.0, 10.0, -42.5, 8, 1.8, 1.0],
      [18.0, 10.0, -46.8, 8, 1.8, 1.0], [70.0, 10.0, -37.2, 7, 1.6, 0.95], [54.0, 10.0, 49.5, 7, 1.6, 0.95]
    ];
    for (const [wx, wy, wz, cnt, rad, mh] of wildSpots) addShrubCluster(wx, wy, wz, cnt, rad, mh);

    if (leafPositions.length > 0 && typeof T.InstancedMesh === 'function') {
      const leafGeo = new T.DodecahedronGeometry(0.42, 0);
      const leafMat = mats.mossFoliage || art.getMat('moss_foliage', 0x2e5834, { roughness: 0.84, tileSize: 2 });
      const inst = new T.InstancedMesh(leafGeo, leafMat, leafPositions.length);
      const dummy = new T.Object3D();
      const col = new T.Color();
      const palette = [0x2a5230, 0x3b6e3a, 0x24462a, 0x4c7c42, 0x1e3b24];
      for (let i = 0; i < leafPositions.length; i++) {
        const lp = leafPositions[i];
        dummy.position.set(lp.x, lp.y, lp.z);
        dummy.rotation.set(lp.rx, lp.ry, 0);
        dummy.scale.set(lp.sx, lp.sy, lp.sz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        col.setHex(palette[Math.floor(lp.tint * palette.length) % palette.length]);
        inst.setColorAt(i, col);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.frustumCulled = false;
      wb.group.add(inst);
    }

    // --- 5D. RAIN-SLICKED MOONLIT APRON PUDDLES (Cleanly below painted stripes -> ZERO Z-fight!) ---
    if (mats.puddle) {
      const puddleSpots = [
        [-42, -2, 5.2, 3.8, 0.3], [-22, -18, 4.4, 3.0, -0.4], [-22, 8, 5.6, 3.4, 0.6],
        [4, 2, 4.8, 3.2, -0.2], [20, 12, 4.2, 3.4, 0.5], [16, 48, 5.4, 3.6, -0.3],
        [-38, 22, 4.6, 3.2, 0.2], [-4, 34, 4.4, 3.0, 0.4]
      ];
      for (const [px, pz, rx, rz, rot] of puddleSpots) {
        const pGeo = new T.CircleGeometry(1, 16);
        const pMesh = new T.Mesh(pGeo, mats.puddle);
        pMesh.position.set(px, 0.014, pz);
        pMesh.rotation.set(-Math.PI * 0.5, 0, rot);
        pMesh.scale.set(rx, rz, 1);
        pMesh.matrixAutoUpdate = false;
        pMesh.updateMatrix();
        wb.group.add(pMesh);
      }
    }

    // --- 5E. NIGHTTIME RUNWAY & TAXIWAY EDGE LIGHTS + MOUNTAIN PEAK AVIATION BEACONS ---
    const rwWhite = mats.runwayGlowWhite || mats.tunnelLight;
    const rwBlue = mats.taxiGlowBlue || mats.screenGlow;
    const rwRed = mats.beaconRed;
    const lampGeo = new T.SphereGeometry(0.32, 8, 6);
    const addLamp = (lx, ly, lz, m) => {
      const lm = new T.Mesh(lampGeo, m);
      lm.position.set(lx, ly, lz);
      lm.matrixAutoUpdate = false;
      lm.updateMatrix();
      wb.group.add(lm);
    };
    // Outer runway edge lights flanking the active storm runway at x = -96 & x = -188
    for (let rz = -230; rz <= 230; rz += 38) {
      addLamp(-96, 0.42, rz, rwWhite);
      addLamp(-188, 0.42, rz, rwWhite);
    }
    // Taxiway blue edge lights along the outer West perimeter apron
    for (let tz = -52; tz <= 52; tz += 26) {
      addLamp(-84.5, 0.42, tz, rwBlue);
    }
    // Red aviation obstruction beacons atop distant mountain ridges
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.32;
      const dist = 218 + (i % 3) * 28;
      const mh = 56 + (i % 4) * 20;
      addLamp(Math.cos(ang) * dist, mh - 5.2, Math.sin(ang) * dist, rwRed);
    }

    return { flickerSigns };
  }

  const api = {
    buildCrashedAirliner,
    buildHangarRegionalJet,
    buildTerminalInteriors,
    buildTarmacAndAtcProps,
    buildOvergrownAndNightDetails
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TerminalProps = api;
})(typeof window !== 'undefined' ? window : globalThis);
