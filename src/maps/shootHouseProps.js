// Modular Night-Ops Desert Live-Fire Killhouse props, vehicles, illuminated range targets,
// floodlight towers, slide-through culverts, climbable crate stacks, and Office interiors
// for the 184m x 146m Shoot House overhaul (arena_shoothouse).
// Uses shared cached materials (auto-Lambert on low-end GPUs), bottom-grounded geometry,
// invisible collision proxies for composite wrecks (0 extra draw calls), and zero Z-fighting.
(function (root) {
  'use strict';

  const _targetMatCache = new Map();

  function getTHREE() {
    return root.THREE || (typeof THREE !== 'undefined' ? THREE : null);
  }

  function hasCanvas2D() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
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

  // Place local mesh inside a positioned, yaw-rotated visual group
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

  // Helper to place a rotated world box using local offsets around (ox, oy, oz) with yaw
  function addYawBox(wb, ox, oy, oz, yaw, lx, ly, lz, sx, sy, sz, mat, collide) {
    const c = Math.cos(yaw || 0);
    const s = Math.sin(yaw || 0);
    const wx = ox + lx * c + lz * s;
    const wz = oz - lx * s + lz * c;
    return wb.addRotBox(wx, oy + ly, wz, sx, sy, sz, yaw || 0, mat, collide !== false);
  }

  // Cached procedural bullet-riddled humanoid silhouette target texture (crisp night-ops target board!)
  function getSilhouetteTargetMat(variant) {
    const T = getTHREE();
    const key = variant || 'hostile';
    if (_targetMatCache.has(key)) return _targetMatCache.get(key);
    if (!T) return null;

    if (!hasCanvas2D()) {
      const fallback = new T.MeshBasicMaterial({ color: key === 'hostile' ? 0xd8a86e : 0x5c809e });
      _targetMatCache.set(key, fallback);
      return fallback;
    }

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d');

    // Weathered cardboard/plywood backing
    ctx.fillStyle = '#b99668';
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#5c462b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 374);

    // Subtle scoring grid lines
    ctx.strokeStyle = 'rgba(42,32,20,0.22)';
    ctx.lineWidth = 2;
    for (let y = 48; y < 384; y += 48) {
      ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(244, y); ctx.stroke();
    }

    // Silhouette figure (hostile crimson-charcoal vs tactical amber)
    const silFill = key === 'amber' ? '#262b33' : '#1d2128';
    const ringCol = key === 'amber' ? '#ff9d2e' : '#ef4c38';
    ctx.fillStyle = silFill;
    // Head
    ctx.beginPath(); ctx.arc(128, 76, 32, 0, Math.PI * 2); ctx.fill();
    // Shoulders & torso
    ctx.beginPath();
    ctx.moveTo(46, 152);
    ctx.quadraticCurveTo(128, 108, 210, 152);
    ctx.lineTo(198, 356);
    ctx.lineTo(58, 356);
    ctx.closePath();
    ctx.fill();

    // Glowing center-mass & head scoring rings
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(128, 214, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 214, 28, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ringCol;
    ctx.beginPath(); ctx.arc(128, 214, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(128, 76, 14, 0, Math.PI * 2); ctx.stroke();

    // Crisp stenciled range ID at top corner
    ctx.fillStyle = '#241c14';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(key === 'amber' ? 'T-04' : 'HOSTILE', 18, 32);

    // Bullet hole groupings in center mass & head
    const holes = [
      [118, 206, 5], [134, 218, 6], [126, 200, 4], [141, 224, 5],
      [112, 226, 4], [128, 74, 5], [136, 82, 4], [96, 184, 5],
      [158, 240, 4], [124, 248, 5], [130, 212, 6]
    ];
    for (const [hx, hy, hr] of holes) {
      ctx.fillStyle = '#0e0b08';
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(232,202,156,0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(hx, hy, hr + 2, 0, Math.PI * 2); ctx.stroke();
    }

    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.82,
      metalness: 0.04,
      emissive: key === 'amber' ? 0x3b2208 : 0x38120c,
      emissiveIntensity: 0.35
    });
    _targetMatCache.set(key, mat);
    return mat;
  }

  let _poolMatCache = new Map();
  function getGlowPoolMat(colorHex, opacity) {
    const T = getTHREE();
    if (!T) return null;
    const key = `${colorHex}_${opacity}`;
    if (_poolMatCache.has(key)) return _poolMatCache.get(key);
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const r = (colorHex >> 16) & 255;
    const g = (colorHex >> 8) & 255;
    const b = colorHex & 255;
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0.0, `rgba(${r},${g},${b},0.85)`);
    grad.addColorStop(0.38, `rgba(${r},${g},${b},0.36)`);
    grad.addColorStop(0.75, `rgba(${r},${g},${b},0.08)`);
    grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(c);
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: opacity || 0.28,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    _poolMatCache.set(key, mat);
    return mat;
  }

  let _beamMatCache = null;
  function getSoftBeamMat() {
    const T = getTHREE();
    if (!T) return null;
    if (_beamMatCache) return _beamMatCache;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.0, 'rgba(255,232,178,0.45)');
    grad.addColorStop(0.32, 'rgba(255,208,132,0.16)');
    grad.addColorStop(0.78, 'rgba(255,190,108,0.03)');
    grad.addColorStop(1.0, 'rgba(255,180,96,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    const tex = new T.CanvasTexture(c);
    _beamMatCache = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending
    });
    return _beamMatCache;
  }

  // =========================================================================
  // 1. NIGHT-OPS STADIUM FLOODLIGHT TOWER (16-18m lattice mast + halogen bank + soft volumetric beam & ground pool)
  // =========================================================================
  function buildFloodlightTower(wb, mats, x, baseY, z, yaw, height) {
    const T = getTHREE();
    const h = height || 16.5;
    const addProxy = makeProxyHelper(wb, T, mats.darkSteel);
    // Solid concrete footing proxy strictly at base so players never clip the mast
    addProxy(x, baseY + 1.0, z, 2.2, 2.0, 2.2, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // 1. Precast concrete anchor pedestal
    addLocalMesh(g, new T.BoxGeometry(2.1, 1.8, 2.1), mats.concDark, 0, 0.9, 0);
    // 2. Tapered heavy galvanized steel mast + service rungs
    addLocalMesh(g, new T.CylinderGeometry(0.24, 0.44, h - 1.4, 8), mats.darkSteel, 0, 1.4 + (h - 1.4) * 0.5, 0);
    for (let ry = 2.6; ry < h - 1.5; ry += 1.6) {
      addLocalMesh(g, new T.BoxGeometry(0.65, 0.08, 0.14), mats.darkSteel, 0, ry, -0.36);
    }
    // 3. Elevated maintenance catwalk bar + wide lamp cross-arm gantry
    addLocalMesh(g, new T.BoxGeometry(5.6, 0.36, 0.55), mats.darkSteel, 0, h - 0.5, 0.15);
    addLocalMesh(g, new T.BoxGeometry(4.8, 0.18, 0.18), mats.darkSteel, 0, h + 0.55, 0.15);
    // 4. Four halogen stadium floodlight housings + glowing warm-white lenses aimed forward (+Z)
    for (const lx of [-2.0, -0.68, 0.68, 2.0]) {
      addLocalMesh(g, new T.BoxGeometry(1.05, 0.68, 0.58), mats.darkSteel, lx, h + 0.05, 0.35, 0.38, 0, 0);
      addLocalMesh(g, new T.BoxGeometry(0.92, 0.52, 0.10), mats.floodGlow, lx, h - 0.05, 0.64, 0.38, 0, 0);
    }
    // 5. Soft additive volumetric halogen light cone apron (feathered vertically, zero sharp triangle cutout!)
    const softBeam = getSoftBeamMat() || mats.beamCone;
    if (softBeam) {
      addLocalMesh(g, new T.ConeGeometry(5.4, 13.5, 12, 1, true), softBeam, 0, h - 5.8, 4.4, -0.56, 0, 0);
    }
    // 6. Warm additive floodlight ground pool cast onto the killhouse dirt below (visible on ALL graphics presets!)
    const poolMat = getGlowPoolMat(0xffd28a, 0.24);
    if (poolMat) {
      addLocalMesh(g, new T.CircleGeometry(15.5, 20), poolMat, 0, 0.04, 11.5, -Math.PI * 0.5, 0, 0);
    }
    // 7. Top red aviation warning strobe dome
    addLocalMesh(g, new T.CylinderGeometry(0.08, 0.08, 0.85, 6), mats.darkSteel, 0, h + 1.0, 0);
    addLocalMesh(g, new T.SphereGeometry(0.24, 8, 6), mats.redBeacon, 0, h + 1.48, 0);

    wb.group.add(g);
  }

  // =========================================================================
  // 2. ILLUMINATED BULLET-RIDDLED SILHOUETTE TARGET (Iconic Night-Ops Killhouse Prop!)
  // =========================================================================
  function buildIlluminatedTarget(wb, mats, x, baseY, z, yaw, variant) {
    const T = getTHREE();
    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // 1. Heavy timber sled feet resting flush on ground
    addLocalMesh(g, new T.BoxGeometry(0.14, 0.12, 1.15), mats.woodFrame, -0.44, 0.06, 0);
    addLocalMesh(g, new T.BoxGeometry(0.14, 0.12, 1.15), mats.woodFrame, 0.44, 0.06, 0);
    addLocalMesh(g, new T.BoxGeometry(1.08, 0.12, 0.18), mats.woodFrame, 0, 0.16, 0);
    // 2. Dual vertical 2x4 target support posts
    addLocalMesh(g, new T.BoxGeometry(0.09, 1.95, 0.09), mats.woodFrame, -0.42, 1.04, 0);
    addLocalMesh(g, new T.BoxGeometry(0.09, 1.95, 0.09), mats.woodFrame, 0.42, 1.04, 0);
    // 3. Bullet-riddled humanoid silhouette target board
    const faceMat = getSilhouetteTargetMat(variant || 'hostile') || mats.plywood;
    addLocalMesh(g, new T.BoxGeometry(1.06, 1.56, 0.06), faceMat, 0, 1.24, 0.06);
    // 4. Grounded night-ops tactical target uplight bar + soft glowing ground splash!
    const lampMat = variant === 'amber' ? mats.amberGlow : mats.targetGlow;
    addLocalMesh(g, new T.BoxGeometry(0.92, 0.12, 0.24), mats.darkSteel, 0, 0.06, 0.56);
    addLocalMesh(g, new T.BoxGeometry(0.76, 0.07, 0.12), lampMat, 0, 0.13, 0.54, -0.35, 0, 0);
    const splashMat = getGlowPoolMat(variant === 'amber' ? 0xffae3d : 0xff5a38, 0.34);
    if (splashMat) {
      addLocalMesh(g, new T.CircleGeometry(2.4, 14), splashMat, 0, 0.035, 0.52, -Math.PI * 0.5, 0, 0);
    }

    wb.group.add(g);
  }

  // =========================================================================
  // 3. STACKED RUBBER TIRE BARRICADE (TorusGeometry tires + clean cover collider)
  // =========================================================================
  function buildTireStack(wb, mats, x, baseY, z, count, radius, withProxy) {
    const T = getTHREE();
    const n = Math.max(1, count || 4);
    const r = radius || 0.58;
    const tube = r * 0.34;
    const stepH = tube * 1.88;
    const totalH = n * stepH + 0.05;

    if (withProxy !== false) {
      const addProxy = makeProxyHelper(wb, T, mats.tireRubber);
      addProxy(x, baseY + totalH * 0.5, z, r * 2.3, totalH, r * 2.3, 0);
    }

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    const tireGeo = new T.TorusGeometry(r, tube, 7, 14);
    for (let i = 0; i < n; i++) {
      const jitterX = (i % 2 === 0 ? 1 : -1) * 0.04 * (i > 0 ? 1 : 0);
      const jitterZ = ((i % 3) - 1) * 0.03;
      addLocalMesh(g, tireGeo, mats.tireRubber, jitterX, tube + i * stepH, jitterZ, Math.PI * 0.5, 0, 0);
    }
    wb.group.add(g);
  }

  // =========================================================================
  // 4. LAYERED TACTICAL SANDBAG EMPLACEMENT (Exact headglitch / chest cover!)
  // =========================================================================
  function buildSandbagBunker(wb, mats, x, baseY, z, len, height, yaw) {
    const h = height || 1.28;
    const l = len || 4.8;
    // Wide solid lower sandbag course (0..h*0.58) + slightly inset top course (h*0.58..h) -> zero coplanar overlap!
    const h1 = h * 0.56;
    const h2 = h - h1;
    addYawBox(wb, x, baseY, z, yaw, 0, h1 * 0.5, 0, l, h1, 1.36, mats.sandbag, true);
    addYawBox(wb, x, baseY, z, yaw, 0, h1 + h2 * 0.5 + 0.005, 0, l - 0.24, h2 - 0.01, 1.04, mats.sandbag, true);
    // Corner wooden revetment stakes (visual-only, slightly outside ends)
    addYawBox(wb, x, baseY, z, yaw, -l * 0.5 - 0.12, h * 0.52, 0, 0.14, h * 1.04, 0.14, mats.woodFrame, false);
    addYawBox(wb, x, baseY, z, yaw, l * 0.5 + 0.12, h * 0.52, 0, 0.14, h * 1.04, 0.14, mats.woodFrame, false);
  }

  // =========================================================================
  // 5. SLIDE-THROUGH DRAINAGE CULVERT & BREACH PORTAL
  //    Standing player = 1.80m (blocked); Sliding player = 1.00m (glides cleanly through 1.48m gap!)
  // =========================================================================
  function buildSlideCulvert(wb, mats, x, baseY, z, clearW, depth, yaw, opts) {
    const o = opts || {};
    const cw = clearW || 3.6;
    const d = depth || 4.2;
    const clearH = 1.48; // Exact VELOCITY slide-through clearance (standing 1.80m blocked, slide 1.00m smooth!)
    const totalH = o.totalH || 3.8;
    const pierW = o.pierW || 1.3;
    const wallMat = o.plywood ? mats.plywood : mats.blastConc;
    const lintelMat = o.plywood ? mats.hazardCulvert : mats.hazardCulvert;

    // Left & Right solid concrete/plywood abutment piers (y = 0..totalH)
    const pierOff = cw * 0.5 + pierW * 0.5;
    addYawBox(wb, x, baseY, z, yaw, -pierOff, totalH * 0.5, 0, pierW, totalH, d, wallMat, true);
    addYawBox(wb, x, baseY, z, yaw, pierOff, totalH * 0.5, 0, pierW, totalH, d, wallMat, true);

    // Overhead solid hazard-chevron lintel slab cleanly between piers (y = clearH..totalH, gap < cw by 0.02!)
    const lintelH = totalH - clearH;
    addYawBox(wb, x, baseY, z, yaw, 0, clearH + lintelH * 0.5, 0, cw - 0.02, lintelH, d, lintelMat, true);

    // Glowing amber under-lintel strip light inside portal soffit so slide shortcuts read immediately at night!
    addYawBox(wb, x, baseY, z, yaw, 0, clearH - 0.06, 0, cw * 0.68, 0.08, 0.28, mats.amberGlow, false);

    // Optional concrete/timber side curb markers framing the slide track on ground
    addYawBox(wb, x, baseY, z, yaw, -cw * 0.5 + 0.14, 0.11, 0, 0.22, 0.22, d - 0.1, mats.concDark, false);
    addYawBox(wb, x, baseY, z, yaw, cw * 0.5 - 0.14, 0.11, 0, 0.22, 0.22, d - 0.1, mats.concDark, false);
  }

  // =========================================================================
  // 6. BURNED-OUT MILITARY 6x6 CARGO TRUCK (Junkyard Hero Wreck — 10-Part Composite!)
  // =========================================================================
  function buildBurnedMilitaryTruck(wb, mats, x, baseY, z, yaw) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.darkSteel);
    // Lean 2-box collision proxy: step-up front hood + main cab/cargo bed cover
    const c = Math.cos(yaw || 0), s = Math.sin(yaw || 0);
    addProxy(x + 2.8 * s, baseY + 0.72, z + 2.8 * c, 2.75, 1.44, 2.3, yaw);
    addProxy(x - 0.9 * s, baseY + 1.48, z - 0.9 * c, 2.85, 2.96, 5.4, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // 1. Heavy steel chassis rails + front bullbar bumper
    addLocalMesh(g, new T.BoxGeometry(2.35, 0.42, 7.6), mats.darkSteel, 0, 0.72, 0);
    addLocalMesh(g, new T.BoxGeometry(2.65, 0.48, 0.34), mats.darkSteel, 0, 0.78, 3.92);
    // 2. Six knobby military truck wheels (3 axles)
    const wheelGeo = new T.CylinderGeometry(0.56, 0.56, 0.42, 10);
    for (const wx of [-1.22, 1.22]) {
      for (const wz of [-2.45, -1.15, 2.35]) {
        addLocalMesh(g, wheelGeo, mats.tireRubber, wx, 0.56, wz, 0, 0, Math.PI * 0.5);
      }
    }
    // 3. Scorched olive/rusted engine hood + slatted radiator grille
    addLocalMesh(g, new T.BoxGeometry(2.38, 0.98, 2.15), mats.rustedOlive, 0, 1.38, 2.65);
    addLocalMesh(g, new T.BoxGeometry(1.95, 0.68, 0.14), mats.darkSteel, 0, 1.36, 3.74);
    // 4. Armored cab with shattered dark windshield + angled roof hatch
    addLocalMesh(g, new T.BoxGeometry(2.58, 1.88, 1.85), mats.rustedOlive, 0, 1.86, 0.75);
    addLocalMesh(g, new T.BoxGeometry(2.26, 0.76, 0.12), mats.glassDark, 0, 2.14, 1.69);
    // 5. Burned flatbed cargo walls + 4 exposed bent canvas-tarp steel ribs
    addLocalMesh(g, new T.BoxGeometry(2.68, 1.15, 4.15), mats.rustedScrap, 0, 1.52, -2.05);
    for (const rz of [-3.8, -2.65, -1.45, -0.35]) {
      addLocalMesh(g, new T.BoxGeometry(0.10, 1.25, 0.10), mats.darkSteel, -1.26, 2.68, rz);
      addLocalMesh(g, new T.BoxGeometry(0.10, 1.25, 0.10), mats.darkSteel, 1.26, 2.68, rz);
      addLocalMesh(g, new T.BoxGeometry(2.62, 0.10, 0.10), mats.darkSteel, 0, 3.28, rz);
    }
    // 6. Faint amber hazard strobe / glowing engine ember under open hood edge
    addLocalMesh(g, new T.BoxGeometry(0.55, 0.16, 0.14), mats.amberGlow, -0.78, 1.22, 3.76);
    addLocalMesh(g, new T.BoxGeometry(0.45, 0.18, 0.45), mats.targetGlow, 0.42, 1.92, 2.55);

    wb.group.add(g);
  }

  // =========================================================================
  // 7. STACKED RUSTED CAR WRECKS (Iconic Junkyard Vertical Cover!)
  // =========================================================================
  function buildStackedRustedCars(wb, mats, x, baseY, z, yaw) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.darkSteel);
    // Solid tall cover collider encapsulating stacked car wrecks
    addProxy(x, baseY + 1.48, z, 2.6, 2.96, 5.1, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    const addCarShell = (parent, matBody, ly, rx, ry, rz) => {
      const cg = new T.Group();
      cg.position.set(0, ly, 0);
      cg.rotation.set(rx || 0, ry || 0, rz || 0);
      addLocalMesh(cg, new T.BoxGeometry(2.15, 0.78, 4.75), matBody, 0, 0.58, 0);
      addLocalMesh(cg, new T.BoxGeometry(1.88, 0.72, 2.25), matBody, 0, 1.28, -0.18);
      addLocalMesh(cg, new T.BoxGeometry(1.72, 0.54, 0.10), mats.glassDark, 0, 1.28, 0.96);
      addLocalMesh(cg, new T.BoxGeometry(1.72, 0.54, 0.10), mats.glassDark, 0, 1.28, -1.32);
      const wGeo = new T.CylinderGeometry(0.36, 0.36, 0.28, 8);
      for (const wx of [-1.05, 1.05]) {
        for (const wz of [-1.42, 1.42]) {
          addLocalMesh(cg, wGeo, mats.tireRubber, wx, 0.36, wz, 0, 0, Math.PI * 0.5);
        }
      }
      parent.add(cg);
    };

    // Bottom rusted ochre sedan + cocked upper rusted slate coupe
    addCarShell(g, mats.rustedScrap, 0.0, 0, 0, 0);
    addCarShell(g, mats.rustedSlate, 1.56, 0.05, 0.22, -0.09);

    wb.group.add(g);
  }

  // =========================================================================
  // 8. INDUSTRIAL FORKLIFT (Iconic MW19 Shoot House Junkyard Landmark!)
  // =========================================================================
  function buildIndustrialForklift(wb, mats, x, baseY, z, yaw) {
    const T = getTHREE();
    const addProxy = makeProxyHelper(wb, T, mats.darkSteel);
    addProxy(x, baseY + 1.22, z, 2.05, 2.44, 3.6, yaw);

    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // 1. Heavy yellow counterweight chassis + dark rear bumper block
    addLocalMesh(g, new T.BoxGeometry(1.62, 0.96, 2.38), mats.forkliftYellow, 0, 0.76, -0.25);
    addLocalMesh(g, new T.BoxGeometry(1.66, 0.62, 0.55), mats.darkSteel, 0, 0.66, -1.32);
    // 2. Four rugged industrial rubber tires
    const wGeoF = new T.CylinderGeometry(0.42, 0.42, 0.32, 9);
    const wGeoR = new T.CylinderGeometry(0.34, 0.34, 0.28, 9);
    for (const wx of [-0.88, 0.88]) {
      addLocalMesh(g, wGeoF, mats.tireRubber, wx, 0.42, 0.58, 0, 0, Math.PI * 0.5);
      addLocalMesh(g, wGeoR, mats.tireRubber, wx, 0.34, -0.98, 0, 0, Math.PI * 0.5);
    }
    // 3. Protective roll-cage (4 corner struts + roof guard + amber work beacon)
    for (const px of [-0.68, 0.68]) {
      for (const pz of [-0.95, 0.45]) {
        addLocalMesh(g, new T.BoxGeometry(0.10, 1.32, 0.10), mats.darkSteel, px, 1.88, pz);
      }
    }
    addLocalMesh(g, new T.BoxGeometry(1.52, 0.12, 1.56), mats.darkSteel, 0, 2.54, -0.25);
    addLocalMesh(g, new T.CylinderGeometry(0.12, 0.14, 0.22, 8), mats.amberGlow, 0, 2.71, -0.25);
    // 4. Operator seat & steering column
    addLocalMesh(g, new T.BoxGeometry(0.62, 0.58, 0.54), mats.tireRubber, 0, 1.48, -0.52);
    // 5. Tall twin vertical hydraulic lift mast rails + steel forks + loaded timber cargo crate!
    addLocalMesh(g, new T.BoxGeometry(0.16, 3.15, 0.20), mats.darkSteel, -0.48, 1.75, 1.05);
    addLocalMesh(g, new T.BoxGeometry(0.16, 3.15, 0.20), mats.darkSteel, 0.48, 1.75, 1.05);
    addLocalMesh(g, new T.BoxGeometry(1.14, 0.22, 0.14), mats.darkSteel, 0, 1.05, 1.12);
    addLocalMesh(g, new T.BoxGeometry(0.16, 0.08, 1.42), mats.darkSteel, -0.44, 0.32, 1.78);
    addLocalMesh(g, new T.BoxGeometry(0.16, 0.08, 1.42), mats.darkSteel, 0.44, 0.32, 1.78);
    // Cargo pallet crate sitting cleanly on the forks
    addLocalMesh(g, new T.BoxGeometry(1.36, 1.05, 1.24), mats.plywood, 0, 0.88, 1.78);

    wb.group.add(g);
  }

  // =========================================================================
  // 9. CLIMBABLE CRATE & MANTLE STACK (Effortless jump-mantle onto roofs & containers!)
  //    Jump apex = 1.73m -> 1.15m..1.25m stepped crate tiers let players vault up at full speed!
  // =========================================================================
  function buildClimbableCrateStack(wb, mats, x, baseY, z, yaw, tiers) {
    // Default 3-step staircase of crates (yTop: 1.2m -> 2.35m -> 3.50m) leading onto 4.4m-4.6m roofs!
    const steps = tiers || [
      { lx: -2.2, lz: 0, sx: 1.85, sy: 1.18, sz: 2.1, mat: mats.oliveCrate },
      { lx: -0.3, lz: 0, sx: 1.85, sy: 2.32, sz: 2.1, mat: mats.plywood },
      { lx: 1.6, lz: 0, sx: 1.85, sy: 3.46, sz: 2.1, mat: mats.oliveCrate }
    ];
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      addYawBox(wb, x, baseY, z, yaw, st.lx, st.sy * 0.5, st.lz, st.sx, st.sy, st.sz, st.mat || mats.oliveCrate, true);
      // Crisp glowing amber climb-edge marker strip along top leading edge so players spot roof mantles at night!
      addYawBox(wb, x, baseY, z, yaw, st.lx - st.sx * 0.42, st.sy + 0.04, st.lz, 0.14, 0.06, st.sz * 0.65, mats.amberGlow, false);
    }
  }

  // =========================================================================
  // 10. MULTI-ROOM 2-STORY KILLHOUSE OFFICE INTERIORS
  //     F1: Reception Lobby + Tactical Comms/Server Room + Interior Stairwell
  //     F2: Command Briefing Room + Tactical Whiteboard + Twin North Sniper Windows
  // =========================================================================
  function buildOfficeInteriors(wb, mats, cx, baseY, cz) {
    // --- GROUND FLOOR (y = baseY..baseY+4.55) ---
    // Interior dividing partition separating West Reception Lobby from East Comms/Server Room (with wide 4.4m doorway!)
    wb.addBox(cx - 2.0, baseY + 2.25, cz - 7.8, 0.65, 4.5, 5.2, mats.plywood, true);
    wb.addBox(cx - 2.0, baseY + 2.25, cz + 7.8, 0.65, 4.5, 5.2, mats.plywood, true);
    // West Reception counter desk + glowing monitor console
    wb.addBox(cx - 11.5, baseY + 0.56, cz - 3.5, 4.6, 1.12, 1.6, mats.woodFrame, true);
    wb.addBox(cx - 11.5, baseY + 1.42, cz - 3.5, 1.2, 0.55, 0.16, mats.screenGlow, false);
    // East Comms/Server Racks lined along interior partition wall (tall cover + glowing status LED strips!)
    for (const rz of [-6.8, 6.8]) {
      wb.addBox(cx + 0.2, baseY + 1.35, cz + rz, 1.4, 2.7, 2.6, mats.darkSteel, true);
      wb.addBox(cx + 0.96, baseY + 1.85, cz + rz, 0.08, 1.4, 1.9, mats.screenGlow, false);
    }
    // Ground floor sandbag breach cover near South entrance
    wb.addBox(cx + 8.5, baseY + 0.62, cz + 4.8, 4.2, 1.24, 1.2, mats.sandbag, true);

    // --- SECOND FLOOR (y = baseY+5.2..baseY+9.6) ---
    const f2 = baseY + 5.2;
    // Central Tactical Command Briefing Table (chest-height cover between East & West doors!)
    wb.addBox(cx, f2 + 0.58, cz + 1.2, 8.6, 1.16, 2.8, mats.woodFrame, true);
    // Glowing illuminated tactical desert map screen recessed atop briefing table
    wb.addBox(cx, f2 + 1.20, cz + 1.2, 5.8, 0.06, 1.8, mats.screenGlow, false);
    // Interior half-partition framing West Briefing Nook vs East Armory Corner
    wb.addBox(cx - 10.5, f2 + 1.35, cz - 1.5, 0.55, 2.7, 5.6, mats.plywood, true);
    wb.addBox(cx + 10.5, f2 + 1.35, cz - 1.5, 0.55, 2.7, 5.6, mats.plywood, true);
    // Tactical filing cabinets & ammo lockers along South wall
    wb.addBox(cx - 13.5, f2 + 0.95, cz + 7.2, 3.6, 1.9, 1.4, mats.darkSteel, true);
    wb.addBox(cx + 13.5, f2 + 0.95, cz + 7.2, 3.6, 1.9, 1.4, mats.darkSteel, true);
    // Overhead warm industrial fluorescent light bars lighting both floors cleanly at night
    wb.addBox(cx - 10.5, baseY + 4.38, cz - 4.2, 5.6, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx - 10.5, baseY + 4.38, cz + 4.2, 5.6, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx + 8.5, baseY + 4.38, cz - 4.2, 5.6, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx + 8.5, baseY + 4.38, cz + 4.2, 5.6, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx - 8.5, f2 + 4.18, cz - 3.5, 6.2, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx + 8.5, f2 + 4.18, cz - 3.5, 6.2, 0.14, 0.55, mats.floodGlow, false);
    wb.addBox(cx, f2 + 4.18, cz + 3.5, 7.2, 0.14, 0.55, mats.floodGlow, false);
  }

  // =========================================================================
  // 11. PERIMETER GUARD WATCHTOWER (Outside Blast Walls — Dramatic Night Silhouette!)
  // =========================================================================
  function buildWatchtowerPerimeter(wb, mats, x, baseY, z, yaw) {
    const T = getTHREE();
    if (!T || !wb.group) return;
    const g = new T.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = yaw || 0;

    // 4 concrete-footed steel corner legs rising 16m
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [-2.4, 2.4]) {
        addLocalMesh(g, new T.BoxGeometry(0.62, 16.0, 0.62), mats.concDark, lx, 8.0, lz);
      }
    }
    // Mid-height cross-bracing ring
    addLocalMesh(g, new T.BoxGeometry(5.6, 0.45, 5.6), mats.darkSteel, 0, 8.2, 0);
    // Elevated armored lookout platform + parapet + glowing amber interior watchroom!
    addLocalMesh(g, new T.BoxGeometry(8.2, 0.75, 8.2), mats.concDark, 0, 16.2, 0);
    addLocalMesh(g, new T.BoxGeometry(6.4, 2.8, 6.4), mats.oliveMetal, 0, 17.95, 0);
    addLocalMesh(g, new T.BoxGeometry(6.6, 1.05, 6.6), mats.amberGlow, 0, 18.25, 0); // Warm lit lookout windows
    addLocalMesh(g, new T.BoxGeometry(8.6, 0.55, 8.6), mats.darkSteel, 0, 19.65, 0);
    // Top red perimeter beacon + radio antenna mast
    addLocalMesh(g, new T.CylinderGeometry(0.08, 0.12, 4.2, 6), mats.darkSteel, 1.8, 21.8, -1.8);
    addLocalMesh(g, new T.SphereGeometry(0.32, 8, 6), mats.redBeacon, 1.8, 24.0, -1.8);

    wb.group.add(g);
  }

  // =========================================================================
  // 12. CONCRETE JERSEY BARRIER (Tactical Lane Cover)
  // =========================================================================
  function buildJerseyBarrier(wb, mats, x, baseY, z, len, yaw) {
    const l = len || 4.4;
    addYawBox(wb, x, baseY, z, yaw, 0, 0.24, 0, l, 0.48, 0.96, mats.blastConc, true);
    addYawBox(wb, x, baseY, z, yaw, 0, 0.86, 0, l - 0.04, 0.74, 0.52, mats.blastConc, true);
  }

  const exported = {
    buildFloodlightTower,
    buildIlluminatedTarget,
    buildTireStack,
    buildSandbagBunker,
    buildSlideCulvert,
    buildBurnedMilitaryTruck,
    buildStackedRustedCars,
    buildIndustrialForklift,
    buildClimbableCrateStack,
    buildOfficeInteriors,
    buildWatchtowerPerimeter,
    buildJerseyBarrier
  };

  root.ShootHouseProps = exported;
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  }
})(typeof window !== 'undefined' ? window : globalThis);
