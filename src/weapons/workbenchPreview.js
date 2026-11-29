// Unified 3D Worn Wooden Safehouse Workbench & Continuous On-Table Gunsmith Renderer for VELOCITY.
(function (root) {
  'use strict';
  if (!root.THREE || typeof document === 'undefined') return;
  const THREE = root.THREE;
  const KS = root.KnivesSystem;
  const VI = root.VelocityInternal || (root.VelocityInternal = {});

  const WorkbenchPreview = (() => {
    const _v3 = new THREE.Vector3();
    const _v3b = new THREE.Vector3();
    const _box = new THREE.Box3();
    const _size = new THREE.Vector3();
    const _center = new THREE.Vector3();

    let canvasEl = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let envTex = null;
    let contextLost = false;
    let active = false;
    let rafId = 0;
    let lastTick = 0;
    let lastW = 0;
    let lastH = 0;

    // Lights for dynamic Gunsmith spotlighting & dimming
    let hemiLight = null;
    let fillLight = null;
    let rimLight = null;
    let lampSpot = null;
    let heroSpot = null;
    let heroSpotTarget = null;
    let dustPoints = null;
    let dustBaseY = null;

    // Workbench & live kit anchors
    let tableGroup = null;
    let primarySlotRoot = null;
    let secondarySlotRoot = null;
    let lethalSlotRoot = null;
    let tacticalSlotRoot = null;

    let primaryWeaponMesh = null;
    let secondaryWeaponMesh = null;
    let lethalMesh = null;
    let tacticalMesh = null;

    let primaryBounds = { minX: -0.35, maxX: 0.35, minY: 0, maxY: 0.22, center: new THREE.Vector3(0, 0.14, 0) };
    let secondaryBounds = { minX: -0.14, maxX: 0.14, minY: 0, maxY: 0.14, center: new THREE.Vector3(0, 0.08, 0) };

    // Anchor coordinates on tabletop (tabletop surface sits at y = 0)
    const PRIMARY_ANCHOR = new THREE.Vector3(-0.04, 0.012, -0.08);
    const SECONDARY_ANCHOR = new THREE.Vector3(0.24, 0.002, 0.27);
    const LETHAL_ANCHOR = new THREE.Vector3(0.56, 0.001, 0.04);
    const TACTICAL_ANCHOR = new THREE.Vector3(0.68, 0.001, -0.17);
    const PERKS_ANCHOR = new THREE.Vector3(0.60, 0.06, -0.34);

    // State signature cache to avoid unnecessary geometry rebuilds
    let sigPrimary = '';
    let sigSecondary = '';
    let sigLethal = '';
    let sigTactical = '';

    // Camera choreography & drag-orbit state
    let mode = 'overview'; // 'overview' | 'gunsmith' | 'appearance' | 'progression'
    let gunsmithTarget = 'primary'; // 'primary' | 'secondary'
    let focusKey = 'overview'; // overview | primary | secondary | lethal | tactical | perks | optic | muzzle | ...
    let isDragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let orbitYaw = 0;
    let orbitPitch = 0;
    let orbitDistOffset = 0;
    let userOrbited = false;

    const curCamPos = new THREE.Vector3(-0.64, 0.86, 1.38);
    const curLookAt = new THREE.Vector3(-0.08, 0.08, 0.02);
    const targetCamPos = new THREE.Vector3(-0.64, 0.86, 1.38);
    const targetLookAt = new THREE.Vector3(-0.08, 0.08, 0.02);

    const curSpotTarget = new THREE.Vector3(-0.04, 0.12, -0.08);
    const wantSpotTarget = new THREE.Vector3(-0.04, 0.12, -0.08);
    let curDimFactor = 0; // 0 = overview bright, 1 = gunsmith spotlight drama
    let wantDimFactor = 0;

    // Mechanical spring settle micro-bounce for edited weapon
    let primarySettleY = 0;
    let primarySettleVel = 0;
    let secondarySettleY = 0;
    let secondarySettleVel = 0;

    // Optional live pin projection callback (for floating CoD callout nodes in Gunsmith)
    let pinProjectionCb = null;

    const isSoftGl = () => (typeof isSoftwareGl !== 'undefined' && Boolean(isSoftwareGl));

    function disposeTree(obj) {
      if (!obj) return;
      if (typeof VI.disposeGroupResources === 'function') {
        VI.disposeGroupResources(obj);
        return;
      }
      obj.traverse((n) => {
        if (!n || !n.isMesh) return;
        n.geometry?.dispose?.();
        const ms = Array.isArray(n.material) ? n.material : [n.material];
        for (const m of ms) {
          if (m && !m.userData?.sharedCached) m.dispose?.();
        }
      });
    }

    // ---------- Procedural Worn Wooden Safehouse Workbench Textures ----------
    function createWoodPlanksTexture() {
      const W = 1024, H = 512;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      // Base warm aged walnut/oak wood fill
      ctx.fillStyle = '#3b281a';
      ctx.fillRect(0, 0, W, H);

      const plankCount = 5;
      const plankH = H / plankCount;
      let seed = 4137;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let p = 0; p < plankCount; p++) {
        const y0 = p * plankH;
        const toneShift = (rand() - 0.5) * 18;
        const r = Math.round(62 + toneShift);
        const g = Math.round(41 + toneShift * 0.75);
        const b = Math.round(27 + toneShift * 0.5);
        const grad = ctx.createLinearGradient(0, y0, W, y0 + plankH);
        grad.addColorStop(0, `rgb(${r - 6},${g - 5},${b - 4})`);
        grad.addColorStop(0.45, `rgb(${r + 8},${g + 5},${b + 3})`);
        grad.addColorStop(1, `rgb(${r - 10},${g - 7},${b - 5})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, y0, W, plankH);

        // Long organic wood grain fibers
        for (let i = 0; i < 68; i++) {
          const gy = y0 + rand() * plankH;
          const dark = rand() > 0.35;
          ctx.strokeStyle = dark
            ? `rgba(22, 13, 8, ${0.14 + rand() * 0.24})`
            : `rgba(128, 92, 58, ${0.08 + rand() * 0.14})`;
          ctx.lineWidth = 0.7 + rand() * 2.2;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          const wave = (rand() - 0.5) * 8;
          ctx.bezierCurveTo(W * 0.33, gy + wave, W * 0.66, gy - wave * 0.8, W, gy + (rand() - 0.5) * 4);
          ctx.stroke();
        }

        // Wood knots
        for (let k = 0; k < 2; k++) {
          const kx = 90 + rand() * (W - 180);
          const ky = y0 + 18 + rand() * (plankH - 36);
          const kr = 8 + rand() * 14;
          const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, kr);
          kg.addColorStop(0, 'rgba(18, 10, 6, 0.78)');
          kg.addColorStop(0.55, 'rgba(34, 20, 12, 0.36)');
          kg.addColorStop(1, 'rgba(34, 20, 12, 0)');
          ctx.fillStyle = kg;
          ctx.beginPath();
          ctx.ellipse(kx, ky, kr * 1.9, kr * 0.65, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Deep chamfered plank seam
        ctx.fillStyle = 'rgba(10, 6, 4, 0.85)';
        ctx.fillRect(0, y0, W, 3);
        ctx.fillStyle = 'rgba(148, 112, 74, 0.14)';
        ctx.fillRect(0, y0 + 3, W, 1.5);
      }

      // Gun-oil rings, workbench scuffs & metallic tool scratches
      for (let s = 0; s < 5; s++) {
        const ox = 160 + rand() * (W - 320);
        const oy = 70 + rand() * (H - 140);
        const or = 35 + rand() * 68;
        const og = ctx.createRadialGradient(ox, oy, 4, ox, oy, or);
        og.addColorStop(0, 'rgba(12, 9, 7, 0.38)');
        og.addColorStop(0.7, 'rgba(16, 12, 9, 0.14)');
        og.addColorStop(1, 'rgba(16, 12, 9, 0)');
        ctx.fillStyle = og;
        ctx.fillRect(ox - or, oy - or, or * 2, or * 2);
      }
      for (let sc = 0; sc < 44; sc++) {
        const sx = rand() * W;
        const sy = rand() * H;
        const len = 14 + rand() * 55;
        const ang = (rand() - 0.5) * 0.75;
        ctx.strokeStyle = `rgba(176, 140, 102, ${0.09 + rand() * 0.15})`;
        ctx.lineWidth = 0.8 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        ctx.stroke();
      }

      // Subtle dark edge vignette wear
      const edgeVig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.28, W * 0.5, H * 0.5, W * 0.62);
      edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
      edgeVig.addColorStop(1, 'rgba(8,5,3,0.48)');
      ctx.fillStyle = edgeVig;
      ctx.fillRect(0, 0, W, H);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (renderer) tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return tex;
    }

    function createRangeMatTexture() {
      const W = 512, H = 256;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#191d22';
      ctx.fillRect(0, 0, W, H);

      // Fine neoprene fabric weave
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
      for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 1, H);

      // Subtle tactical technical blueprint grid & gunsmith calibration markings
      ctx.strokeStyle = 'rgba(182, 198, 214, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 32; x < W - 24; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, H - 18); ctx.stroke();
      }
      for (let y = 32; y < H - 24; y += 32) {
        ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(W - 18, y); ctx.stroke();
      }

      // Outer stitched binding border
      ctx.strokeStyle = 'rgba(218, 178, 118, 0.24)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.setLineDash([]);

      // Subtle range stencil markings
      ctx.fillStyle = 'rgba(200, 212, 224, 0.18)';
      ctx.font = '700 13px monospace';
      ctx.fillText('ARMORER BENCH MAT · SPEC-04', 24, H - 22);
      ctx.fillText('ZERO // 100M', W - 118, 30);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (renderer) tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return tex;
    }

    function createWatchDialTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0e1318';
      ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#607080';
      ctx.lineWidth = 4;
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.strokeStyle = i % 3 === 0 ? '#78f5c8' : '#b8c6d4';
        ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
        ctx.beginPath();
        ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
        ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
        ctx.stroke();
      }
      // Hands at 10:10
      ctx.strokeStyle = '#eef6ff';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(42, 46); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(90, 44); ctx.stroke();
      ctx.strokeStyle = '#ff9b55';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64, 24); ctx.stroke();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function createDustTexture() {
      const c = document.createElement('canvas');
      c.width = 32; c.height = 32;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      g.addColorStop(0, 'rgba(255, 224, 174, 0.92)');
      g.addColorStop(0.45, 'rgba(255, 204, 140, 0.35)');
      g.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    // ---------- Build Complete Worn Wooden Safehouse Workbench Environment ----------
    function buildWorkbenchEnvironment() {
      const grp = new THREE.Group();

      const woodTex = createWoodPlanksTexture();
      const woodMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.74,
        metalness: 0.06
      });
      const woodSideMat = new THREE.MeshStandardMaterial({
        color: 0x2d1e13,
        roughness: 0.82,
        metalness: 0.05
      });
      const ironMat = new THREE.MeshStandardMaterial({
        color: 0x20242a,
        roughness: 0.42,
        metalness: 0.82
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xc9a04c,
        roughness: 0.26,
        metalness: 0.88
      });
      const corduraTan = new THREE.MeshStandardMaterial({
        color: 0x5c4b37,
        roughness: 0.88,
        metalness: 0.04
      });
      const corduraDark = new THREE.MeshStandardMaterial({
        color: 0x252a30,
        roughness: 0.84,
        metalness: 0.08
      });

      // 1) Heavy Wooden Workbench Tabletop (surface at y = 0)
      const topMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.72, 0.088, 1.30),
        [woodSideMat, woodSideMat, woodMat, woodSideMat, woodSideMat, woodSideMat]
      );
      topMesh.position.set(0.08, -0.044, -0.02);
      topMesh.receiveShadow = true;
      grp.add(topMesh);

      // Recessed wooden apron & iron corner brackets + table legs
      const apron = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.14, 1.14), woodSideMat);
      apron.position.set(0.08, -0.155, -0.02);
      grp.add(apron);

      const corners = [
        [-1.27, 0.62], [1.43, 0.62], [-1.27, -0.66], [1.43, -0.66]
      ];
      for (const [cx, cz] of corners) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.094, 0.095), ironMat);
        bracket.position.set(cx, -0.045, cz);
        grp.add(bracket);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.90, 0.085), ironMat);
        leg.position.set(cx * 0.96, -0.54, cz * 0.92);
        grp.add(leg);
      }

      // 2) Dark Safehouse Back Wall + Shadowy Timber Shelves & Ammo Crates Backdrop
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x121010, roughness: 0.92, metalness: 0.05 });
      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.2), wallMat);
      backWall.position.set(0.1, 0.9, -1.25);
      backWall.receiveShadow = true;
      grp.add(backWall);

      // Background shadowed wooden crates & dark ammo boxes (grounding depth)
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x1b1917, roughness: 0.86, metalness: 0.14 });
      const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.36), crateMat);
      crateA.position.set(-0.62, 0.17, -0.86);
      crateA.rotation.y = 0.14;
      grp.add(crateA);
      const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.32), crateMat);
      crateB.position.set(0.88, 0.14, -0.84);
      crateB.rotation.y = -0.18;
      grp.add(crateB);
      const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.19, 0.16), new THREE.MeshStandardMaterial({ color: 0x22291f, roughness: 0.65, metalness: 0.32 }));
      ammoCan.position.set(-0.56, 0.435, -0.84);
      ammoCan.rotation.y = 0.24;
      grp.add(ammoCan);

      // 3) Padded Tactical Range Mat under the Primary Weapon Cradle
      const matTex = createRangeMatTexture();
      const rangeMatMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.011, 0.46),
        new THREE.MeshStandardMaterial({
          map: matTex,
          roughness: 0.88,
          metalness: 0.05,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1
        })
      );
      rangeMatMesh.position.set(PRIMARY_ANCHOR.x, 0.0055, PRIMARY_ANCHOR.z);
      rangeMatMesh.rotation.y = 0.05;
      rangeMatMesh.receiveShadow = true;
      grp.add(rangeMatMesh);

      // 4) Machined Upright Primary Gunsmith Vise/Cradle (sits on top of range mat)
      const cradleGrp = new THREE.Group();
      cradleGrp.position.set(PRIMARY_ANCHOR.x, 0.011, PRIMARY_ANCHOR.z);
      cradleGrp.rotation.y = 0.05;

      const baseRail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.016, 0.115), ironMat);
      baseRail.position.y = 0.008;
      baseRail.castShadow = true;
      baseRail.receiveShadow = true;
      cradleGrp.add(baseRail);

      const rubberMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.90, metalness: 0.05 });
      for (const rx of [-0.175, 0.175]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.044), ironMat);
        post.position.set(rx, 0.044, 0);
        post.castShadow = true;
        cradleGrp.add(post);

        // V-shaped rubberized saddle forks
        const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.014), rubberMat);
        forkL.position.set(rx, 0.088, -0.022);
        forkL.rotation.x = 0.28;
        cradleGrp.add(forkL);

        const forkR = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.014), rubberMat);
        forkR.position.set(rx, 0.088, 0.022);
        forkR.rotation.x = -0.28;
        cradleGrp.add(forkR);

        // Knurled brass tension wheel
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12), brassMat);
        knob.rotation.x = Math.PI * 0.5;
        knob.position.set(rx, 0.046, 0.030);
        cradleGrp.add(knob);
      }
      grp.add(cradleGrp);

      // 5) Compact Upright Secondary Pistol Cradle (foreground-right dedicated spot)
      const secCradle = new THREE.Group();
      secCradle.position.set(SECONDARY_ANCHOR.x, 0.001, SECONDARY_ANCHOR.z);
      secCradle.rotation.y = -0.22;

      const secBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.10), ironMat);
      secBase.position.y = 0.006;
      secBase.castShadow = true;
      secBase.receiveShadow = true;
      secCradle.add(secBase);

      const secPost = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.056, 0.032), ironMat);
      secPost.position.set(-0.025, 0.036, 0);
      secCradle.add(secPost);

      const secYoke = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.022, 0.044), rubberMat);
      secYoke.position.set(-0.025, 0.066, 0);
      secCradle.add(secYoke);

      const secFrontRest = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.032), rubberMat);
      secFrontRest.position.set(0.042, 0.028, 0);
      secCradle.add(secFrontRest);

      grp.add(secCradle);

      // 6) Warm Articulated Safehouse Work-Lamp (clamped back-left corner)
      const lampGrp = new THREE.Group();
      lampGrp.position.set(-0.68, 0, -0.44);
      lampGrp.rotation.y = 0.52;

      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.024, 18), ironMat);
      lampBase.position.y = 0.012;
      lampBase.castShadow = true;
      lampGrp.add(lampBase);

      const armLower = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.34, 10), ironMat);
      armLower.position.set(-0.03, 0.18, 0);
      armLower.rotation.z = 0.22;
      lampGrp.add(armLower);

      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), brassMat);
      joint.position.set(-0.068, 0.345, 0);
      lampGrp.add(joint);

      const armUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.30, 10), ironMat);
      armUpper.position.set(0.055, 0.44, 0);
      armUpper.rotation.z = -0.92;
      lampGrp.add(armUpper);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.115, 20, 1, true), new THREE.MeshStandardMaterial({
        color: 0x1e2228, roughness: 0.38, metalness: 0.72, side: THREE.DoubleSide
      }));
      shade.position.set(0.19, 0.47, 0);
      shade.rotation.z = -0.58;
      lampGrp.add(shade);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffb85c, emissiveIntensity: 3.4, roughness: 0.2 })
      );
      bulb.position.set(0.20, 0.455, 0);
      lampGrp.add(bulb);
      grp.add(lampGrp);

      // 7) Instanced Scattered Brass Shell Casings (42 casings around mat & foreground)
      const casingGeo = new THREE.CylinderGeometry(0.0046, 0.0052, 0.032, 8);
      const casingCount = 42;
      const casings = new THREE.InstancedMesh(casingGeo, brassMat, casingCount);
      casings.castShadow = !isSoftGl();
      casings.receiveShadow = true;
      const dummy = new THREE.Object3D();
      const tint = new THREE.Color();
      let cSeed = 9021;
      const cRand = () => {
        cSeed = (cSeed * 1664525 + 1013904223) >>> 0;
        return cSeed / 4294967296;
      };
      const clusters = [
        { cx: -0.44, cz: 0.18, rx: 0.16, rz: 0.12 },
        { cx: -0.18, cz: 0.38, rx: 0.24, rz: 0.12 },
        { cx: 0.42, cz: 0.24, rx: 0.18, rz: 0.14 },
        { cx: 0.34, cz: -0.28, rx: 0.16, rz: 0.10 }
      ];
      for (let i = 0; i < casingCount; i++) {
        const cl = clusters[i % clusters.length];
        const x = cl.cx + (cRand() - 0.5) * 2 * cl.rx;
        const z = cl.cz + (cRand() - 0.5) * 2 * cl.rz;
        const isPistol = cRand() > 0.58;
        dummy.position.set(x, 0.0052, z);
        dummy.rotation.set(Math.PI * 0.5, cRand() * Math.PI * 2, (cRand() - 0.5) * 0.15);
        dummy.scale.set(isPistol ? 0.92 : 1.0, isPistol ? 0.56 : 1.0 + (cRand() - 0.5) * 0.18, isPistol ? 0.92 : 1.0);
        dummy.updateMatrix();
        casings.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.11 + (cRand() - 0.5) * 0.02, 0.62, 0.52 + (cRand() - 0.5) * 0.14);
        casings.setColorAt(i, tint);
      }
      casings.instanceMatrix.needsUpdate = true;
      if (casings.instanceColor) casings.instanceColor.needsUpdate = true;
      casings.computeBoundingSphere();
      grp.add(casings);

      // 8) Spare Rifle & Pistol Magazines resting near left edge of range mat
      const magMat = new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.55, metalness: 0.45 });
      for (let m = 0; m < 2; m++) {
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, 0.175), magMat);
        mag.position.set(-0.62 + m * 0.055, 0.012 + m * 0.018, 0.14 + m * 0.04);
        mag.rotation.set(0, 0.24 - m * 0.16, m * 0.18);
        mag.castShadow = true;
        mag.receiveShadow = true;
        grp.add(mag);
      }

      // 9) Armor Plate Carrier Pouches (with visible curved SAPI ceramic plate peeking out!) + Tactical Watch
      const gearGrp = new THREE.Group();
      gearGrp.position.set(PERKS_ANCHOR.x, 0.001, PERKS_ANCHOR.z);
      gearGrp.rotation.y = -0.42;

      const pouchMain = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.072), corduraTan);
      pouchMain.position.set(0, 0.065, 0);
      pouchMain.castShadow = true;
      pouchMain.receiveShadow = true;
      gearGrp.add(pouchMain);

      // MOLLE horizontal straps
      for (const sy of [0.032, 0.068, 0.102]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.226, 0.014, 0.076), corduraDark);
        strap.position.set(0, sy, 0);
        gearGrp.add(strap);
      }

      // Curved CoD ceramic Armor Plate visibly protruding from the top of the carrier pouch!
      if (root.EquipmentModels && typeof root.EquipmentModels.buildArmorPlateModel === 'function') {
        const plateProp = root.EquipmentModels.buildArmorPlateModel({ worldDrop: false });
        plateProp.scale.setScalar(0.86);
        plateProp.position.set(0.0, 0.055, 0.002);
        plateProp.rotation.x = -0.14;
        gearGrp.add(plateProp);
      }

      // Side tactical admin pouch
      const pouchSide = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.062, 0.145), corduraDark);
      pouchSide.position.set(-0.18, 0.031, 0.09);
      pouchSide.rotation.y = 0.28;
      pouchSide.castShadow = true;
      gearGrp.add(pouchSide);
      grp.add(gearGrp);

      // Analog Tactical Watch on small matte display stand
      const watchGrp = new THREE.Group();
      watchGrp.position.set(0.06, 0.001, 0.22);
      watchGrp.rotation.y = -0.35;
      const wStand = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.052), ironMat);
      wStand.position.y = 0.006;
      watchGrp.add(wStand);
      const wCuff = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 18), corduraDark);
      wCuff.position.set(0, 0.038, 0);
      watchGrp.add(wCuff);
      const wBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 18), ironMat);
      wBezel.rotation.x = Math.PI * 0.42;
      wBezel.position.set(0, 0.044, 0.026);
      watchGrp.add(wBezel);
      const wFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.020, 18),
        new THREE.MeshBasicMaterial({ map: createWatchDialTexture() })
      );
      wFace.rotation.x = -0.24;
      wFace.position.set(0, 0.046, 0.033);
      watchGrp.add(wFace);
      grp.add(watchGrp);

      // 10) Floating Illuminated Dust Motes in Overhead Spotlight Cone
      const moteCount = 110;
      const motePos = new Float32Array(moteCount * 3);
      dustBaseY = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        motePos[i * 3 + 0] = (cRand() - 0.5) * 1.9;
        const my = 0.06 + cRand() * 0.85;
        motePos[i * 3 + 1] = my;
        dustBaseY[i] = my;
        motePos[i * 3 + 2] = (cRand() - 0.5) * 1.05;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.PointsMaterial({
        map: createDustTexture(),
        size: 0.022,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      dustPoints = new THREE.Points(moteGeo, moteMat);
      grp.add(dustPoints);

      return grp;
    }

    function ensureInit(canvas) {
      if (renderer && canvasEl === canvas) return;
      if (renderer && canvasEl !== canvas) {
        stop();
        try { renderer.dispose(); } catch (_) {}
        renderer = null;
        scene = null;
        camera = null;
      }
      canvasEl = canvas;
      contextLost = false;
      lastW = 0;
      lastH = 0;

      const soft = isSoftGl();
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !soft,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = !soft;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setClearColor(0x0c0b0a, 1);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0c0b0a);
      scene.fog = new THREE.FogExp2(0x0c0b0a, 0.24);

      camera = new THREE.PerspectiveCamera(36, 1.6, 0.03, 18);
      camera.position.copy(curCamPos);
      camera.lookAt(curLookAt);

      if (typeof VI.createStudioEnvMap === 'function') {
        envTex = VI.createStudioEnvMap(renderer);
        scene.environment = envTex;
      }

      // Warm Safehouse Lamp + Moody Overhead Spotlight + Cool Shadow Fill
      hemiLight = new THREE.HemisphereLight(0x9fb8d4, 0x261a12, 0.68);
      scene.add(hemiLight);

      fillLight = new THREE.DirectionalLight(0x88b4dc, 0.58);
      fillLight.position.set(-2.0, 1.4, 2.2);
      scene.add(fillLight);

      rimLight = new THREE.DirectionalLight(0xffcf96, 1.15);
      rimLight.position.set(1.6, 1.6, -1.8);
      scene.add(rimLight);

      // Warm tungsten work-lamp SpotLight from back-left desk lamp
      lampSpot = new THREE.SpotLight(0xffb45a, 4.2, 4.5, Math.PI * 0.34, 0.62, 1.6);
      lampSpot.position.set(-0.54, 0.48, -0.36);
      lampSpot.target.position.set(0.04, 0.04, -0.02);
      scene.add(lampSpot, lampSpot.target);

      // Moody Overhead Hero Spotlight (tracks & tightens onto Primary/Secondary in Gunsmith!)
      heroSpot = new THREE.SpotLight(0xffe7c4, 6.2, 6.0, Math.PI * 0.30, 0.55, 1.4);
      heroSpot.position.set(0.08, 1.65, 0.22);
      heroSpot.castShadow = !soft;
      if (!soft) {
        heroSpot.shadow.mapSize.width = 1024;
        heroSpot.shadow.mapSize.height = 1024;
        heroSpot.shadow.camera.near = 0.4;
        heroSpot.shadow.camera.far = 4.2;
        heroSpot.shadow.bias = -0.0005;
        heroSpot.shadow.normalBias = 0.015;
      }
      heroSpotTarget = new THREE.Object3D();
      heroSpotTarget.position.copy(curSpotTarget);
      heroSpot.target = heroSpotTarget;
      scene.add(heroSpot, heroSpotTarget);

      tableGroup = buildWorkbenchEnvironment();
      scene.add(tableGroup);

      primarySlotRoot = new THREE.Group();
      primarySlotRoot.position.copy(PRIMARY_ANCHOR);
      primarySlotRoot.rotation.y = 0.05;
      scene.add(primarySlotRoot);

      secondarySlotRoot = new THREE.Group();
      secondarySlotRoot.position.copy(SECONDARY_ANCHOR);
      secondarySlotRoot.rotation.y = -0.22;
      scene.add(secondarySlotRoot);

      lethalSlotRoot = new THREE.Group();
      lethalSlotRoot.position.copy(LETHAL_ANCHOR);
      scene.add(lethalSlotRoot);

      tacticalSlotRoot = new THREE.Group();
      tacticalSlotRoot.position.copy(TACTICAL_ANCHOR);
      scene.add(tacticalSlotRoot);

      if (!canvas.__wbBound) {
        canvas.__wbBound = true;
        canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          contextLost = true;
        });
        canvas.addEventListener('webglcontextrestored', () => {
          contextLost = false;
          renderOnce();
        });
        canvas.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          isDragging = true;
          userOrbited = true;
          lastPtrX = e.clientX;
          lastPtrY = e.clientY;
          canvas.setPointerCapture?.(e.pointerId);
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!isDragging) return;
          const dx = e.clientX - lastPtrX;
          const dy = e.clientY - lastPtrY;
          lastPtrX = e.clientX;
          lastPtrY = e.clientY;
          orbitYaw = Math.max(-1.65, Math.min(1.65, orbitYaw - dx * 0.0085));
          orbitPitch = Math.max(-0.42, Math.min(0.62, orbitPitch + dy * 0.0065));
        });
        const stopDrag = () => { isDragging = false; };
        canvas.addEventListener('pointerup', stopDrag);
        canvas.addEventListener('pointercancel', stopDrag);
        canvas.addEventListener('wheel', (e) => {
          e.preventDefault();
          userOrbited = true;
          orbitDistOffset = Math.max(-0.22, Math.min(0.32, orbitDistOffset + Math.sign(e.deltaY) * 0.04));
        }, { passive: false });
        canvas.addEventListener('dblclick', () => {
          orbitYaw = 0;
          orbitPitch = 0;
          orbitDistOffset = 0;
          userOrbited = false;
        });
      }

      if (typeof ResizeObserver !== 'undefined') {
        if (canvas.__wbResizeObs) {
          try { canvas.__wbResizeObs.disconnect(); } catch (_) {}
        }
        const ro = new ResizeObserver(() => {
          resize();
          if (active) renderOnce();
        });
        ro.observe(canvas);
        if (canvas.parentElement) ro.observe(canvas.parentElement);
        canvas.__wbResizeObs = ro;
      }
    }

    function resize() {
      if (!renderer || !canvasEl || !camera) return;
      const rect = canvasEl.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(160, Math.floor(rect.height));
      const dpr = isSoftGl() ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }

    // ---------- Mount Live 3D Weapons & Equipment on the Wooden Table ----------
    function buildSig(item, atts) {
      if (!item) return '';
      const aKeys = atts ? Object.keys(atts).sort().map((k) => `${k}:${atts[k]}`).join(',') : '';
      return `${item.id || ''}|${item.weaponType || ''}|${item.skinId || ''}|${item.patternSeed || 0}|${item.floatValue || 0}|${aKeys}`;
    }

    function mountWeaponInCradle(slotRoot, weaponItem, attachments, isSecondary) {
      const model = typeof VI.buildWeaponModel === 'function'
        ? VI.buildWeaponModel(weaponItem, renderer, attachments || {})
        : new THREE.Group();

      // Orient upright with barrel pointing cleanly right (+X) and top facing up (+Y)
      const wt = weaponItem.weaponType;
      if (wt === 'katana') {
        model.rotation.set(0, -Math.PI * 0.5, -0.06);
      } else {
        model.rotation.set(0, -Math.PI * 0.5, 0);
      }

      model.traverse((n) => {
        if (n && n.isMesh) {
          n.castShadow = !isSoftGl();
          n.receiveShadow = true;
        }
      });

      // Normalize weapon length & seat upright squarely inside the gunsmith cradle
      const holder = new THREE.Group();
      holder.add(model);
      holder.updateMatrixWorld(true);

      _box.setFromObject(model);
      _box.getSize(_size);
      _box.getCenter(_center);

      const maxSpan = Math.max(_size.x, _size.y, _size.z, 0.15);
      const targetLen = isSecondary
        ? (wt === 'akimbo' ? 0.30 : 0.27)
        : (wt === 'awp' || wt === 'dmr' || wt === 'scout' ? 0.86 : wt === 'katana' ? 0.84 : 0.72);
      const s = targetLen / maxSpan;
      model.scale.setScalar(s);

      holder.updateMatrixWorld(true);
      _box.setFromObject(model);
      _box.getCenter(_center);

      // Rest bottom of receiver/grip squarely in the upright cradle jaws
      const cradleRestY = isSecondary ? 0.030 : 0.056;
      model.position.set(
        -_center.x,
        cradleRestY - _box.min.y,
        -_center.z
      );

      holder.updateMatrixWorld(true);
      _box.setFromObject(model);
      const bounds = {
        minX: _box.min.x,
        maxX: _box.max.x,
        minY: _box.min.y,
        maxY: _box.max.y,
        center: new THREE.Vector3()
      };
      _box.getCenter(bounds.center);

      slotRoot.clear();
      slotRoot.add(holder);
      return { holder, model, bounds };
    }

    function updateKit(payload) {
      if (!renderer || !payload) return;
      const pItem = KS.sanitizeWeaponItem(payload.primarySkin || KS.createStarterWeapon('rifle'));
      const pAtts = payload.primaryAttachments || {};
      const sItem = KS.sanitizeWeaponItem(payload.secondarySkin || KS.createStarterWeapon('deagle'));
      const sAtts = payload.secondaryAttachments || {};
      const lId = payload.lethalId || 'frag';
      const tId = payload.tacticalId || 'stun';

      const nextPSig = buildSig(pItem, pAtts);
      if (nextPSig !== sigPrimary) {
        sigPrimary = nextPSig;
        if (primaryWeaponMesh) disposeTree(primaryWeaponMesh);
        const res = mountWeaponInCradle(primarySlotRoot, pItem, pAtts, false);
        primaryWeaponMesh = res.holder;
        primaryBounds = res.bounds;
      }

      const nextSSig = buildSig(sItem, sAtts);
      if (nextSSig !== sigSecondary) {
        sigSecondary = nextSSig;
        if (secondaryWeaponMesh) disposeTree(secondaryWeaponMesh);
        const res = mountWeaponInCradle(secondarySlotRoot, sItem, sAtts, true);
        secondaryWeaponMesh = res.holder;
        secondaryBounds = res.bounds;
      }

      if (lethalMesh) {
        disposeTree(lethalMesh);
        lethalMesh = null;
      }
      if (lethalSlotRoot) lethalSlotRoot.clear();
      if (tacticalMesh) {
        disposeTree(tacticalMesh);
        tacticalMesh = null;
      }
      if (tacticalSlotRoot) tacticalSlotRoot.clear();
      sigLethal = '';
      sigTactical = '';
    }

    // ---------- Camera Target Solver (Overview Hover + Gunsmith Pan + Per-Part CoD Zoom) ----------
    function getSlotLocalAnchor(slotId, isSecondary) {
      const b = isSecondary ? secondaryBounds : primaryBounds;
      const spanX = Math.max(0.16, b.maxX - b.minX);
      const spanY = Math.max(0.08, b.maxY - b.minY);
      const cx = (b.minX + b.maxX) * 0.5;
      const cy = (b.minY + b.maxY) * 0.5;

      // Barrel points +X, stock points -X, optic is +Y
      switch (slotId) {
        case 'optic':       return new THREE.Vector3(cx - spanX * 0.04, b.maxY + spanY * 0.06, 0);
        case 'muzzle':      return new THREE.Vector3(b.maxX + spanX * 0.02, cy + spanY * 0.14, 0);
        case 'barrel':      return new THREE.Vector3(cx + spanX * 0.28, cy + spanY * 0.14, 0);
        case 'underbarrel': return new THREE.Vector3(cx + spanX * 0.20, b.minY + spanY * 0.16, 0);
        case 'magazine':    return new THREE.Vector3(cx + spanX * 0.04, b.minY + spanY * 0.06, 0);
        case 'ammo':        return new THREE.Vector3(cx + spanX * 0.09, b.minY + spanY * 0.14, 0);
        case 'rearGrip':    return new THREE.Vector3(cx - spanX * 0.18, b.minY + spanY * 0.14, 0);
        case 'stock':       return new THREE.Vector3(b.minX + spanX * 0.06, cy + spanY * 0.04, 0);
        case 'apex':        return new THREE.Vector3(cx - spanX * 0.08, cy + spanY * 0.22, 0.02);
        default:            return new THREE.Vector3(cx, cy, 0);
      }
    }

    function computeCameraTargets() {
      if (mode === 'overview') {
        wantDimFactor = 0.0;
        wantSpotTarget.set(0.08, 0.10, -0.02);
        // Offset camera slightly left so the workbench hero fills the right/center open viewport beside the MW2019 cards
        switch (focusKey) {
          case 'primary':
            targetLookAt.set(-0.26, 0.12, -0.08);
            targetCamPos.set(-0.22, 0.56, 0.96);
            wantSpotTarget.set(PRIMARY_ANCHOR.x, 0.14, PRIMARY_ANCHOR.z);
            break;
          case 'secondary':
            targetLookAt.set(0.06, 0.09, 0.24);
            targetCamPos.set(0.08, 0.42, 0.88);
            wantSpotTarget.set(SECONDARY_ANCHOR.x, 0.08, SECONDARY_ANCHOR.z);
            break;
          case 'lethal':
            targetLookAt.set(0.40, 0.08, 0.04);
            targetCamPos.set(0.44, 0.40, 0.66);
            wantSpotTarget.set(LETHAL_ANCHOR.x, 0.08, LETHAL_ANCHOR.z);
            break;
          case 'tactical':
            targetLookAt.set(0.50, 0.09, -0.14);
            targetCamPos.set(0.54, 0.42, 0.52);
            wantSpotTarget.set(TACTICAL_ANCHOR.x, 0.09, TACTICAL_ANCHOR.z);
            break;
          case 'perks':
            targetLookAt.set(0.42, 0.10, -0.24);
            targetCamPos.set(0.44, 0.48, 0.56);
            wantSpotTarget.set(PERKS_ANCHOR.x, 0.09, PERKS_ANCHOR.z);
            break;
          case 'overview':
          default:
            targetLookAt.set(-0.18, 0.09, 0.02);
            targetCamPos.set(-0.34, 0.78, 1.32);
            break;
        }
        return;
      }

      // Gunsmith / Appearance / Progression: Pan FULLY over to the active weapon's cradle on the wooden table!
      const isSec = gunsmithTarget === 'secondary';
      const slotRoot = isSec ? secondarySlotRoot : primarySlotRoot;
      const b = isSec ? secondaryBounds : primaryBounds;
      wantDimFactor = 1.0;

      // World center of the upright edited weapon on the wooden table
      slotRoot.updateMatrixWorld(true);
      const baseLocal = new THREE.Vector3((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, 0);
      const baseWorld = baseLocal.clone().applyMatrix4(slotRoot.matrixWorld);
      wantSpotTarget.copy(baseWorld);

      // Basis vector facing outward from weapon's side profile
      const rotY = slotRoot.rotation.y;
      const fwdX = Math.sin(rotY);
      const fwdZ = Math.cos(rotY);
      const rightX = Math.cos(rotY);
      const rightZ = -Math.sin(rotY);

      if (mode === 'appearance' || focusKey === 'appearance') {
        // Pull back and shift camera aim left in camera-right space so the full weapon
        // sits cleanly in the open right ~70% stage beside the left camo rail and above the inspector bar.
        const dist = isSec ? 0.80 : 1.32;
        const leftShift = isSec ? 0.13 : 0.22;
        const lookY = baseWorld.y - (isSec ? 0.035 : 0.055);
        targetLookAt.set(
          baseWorld.x - rightX * leftShift,
          lookY,
          baseWorld.z - rightZ * leftShift
        );
        targetCamPos.set(
          targetLookAt.x + fwdX * dist,
          baseWorld.y + (isSec ? 0.13 : 0.17),
          targetLookAt.z + fwdZ * dist
        );
        return;
      }

      // Per-Part CoD Close-Up Pan & Zoom when editing an attachment slot!
      const isPartFocus = focusKey && focusKey !== 'none' && focusKey !== 'overview' && focusKey !== 'gunsmith' && focusKey !== 'appearance';
      if (isPartFocus) {
        const partLocal = getSlotLocalAnchor(focusKey, isSec);
        const partWorld = partLocal.clone().applyMatrix4(slotRoot.matrixWorld);
        const zoomDist = isSec ? 0.42 : 0.64;
        const sideBias = focusKey === 'muzzle' || focusKey === 'barrel' ? 0.08
          : focusKey === 'stock' || focusKey === 'rearGrip' ? -0.08 : 0.03;
        const liftY = focusKey === 'optic' || focusKey === 'apex' ? 0.12
          : focusKey === 'magazine' || focusKey === 'underbarrel' ? 0.03 : 0.08;
        // Shift look slightly right so the right-hand picker drawer never covers the zoomed part
        targetLookAt.set(
          partWorld.x + rightX * (isSec ? 0.04 : 0.08),
          partWorld.y,
          partWorld.z + rightZ * (isSec ? 0.04 : 0.08)
        );
        targetCamPos.set(
          targetLookAt.x + fwdX * zoomDist + rightX * sideBias,
          Math.max(0.11, partWorld.y + liftY),
          targetLookAt.z + fwdZ * zoomDist + rightZ * sideBias
        );
        return;
      }

      // Default full-weapon on-table Gunsmith framing (leaves bottom-left stat card clear and center gun heroic!)
      const dist = isSec ? 0.54 : 0.96;
      targetLookAt.set(baseWorld.x, baseWorld.y - 0.01, baseWorld.z);
      targetCamPos.set(
        targetLookAt.x + fwdX * dist - rightX * 0.06,
        baseWorld.y + (isSec ? 0.15 : 0.21),
        targetLookAt.z + fwdZ * dist - rightZ * 0.06
      );
    }

    function showWorkbenchLoadout(canvas, payload, opts) {
      ensureInit(canvas);
      resize();
      const options = opts || {};
      updateKit(payload);

      if (options.mode) mode = options.mode;
      if (options.gunsmithTarget) gunsmithTarget = options.gunsmithTarget === 'secondary' ? 'secondary' : 'primary';
      if (options.focusKey !== undefined) focusKey = options.focusKey;

      if (options.resetOrbit !== false) {
        orbitYaw = 0;
        orbitPitch = 0;
        orbitDistOffset = 0;
        userOrbited = false;
      }

      computeCameraTargets();
      if (options.instantCamera) {
        curCamPos.copy(targetCamPos);
        curLookAt.copy(targetLookAt);
        curSpotTarget.copy(wantSpotTarget);
        curDimFactor = wantDimFactor;
        camera.position.copy(curCamPos);
        camera.lookAt(curLookAt);
      }

      if (!active) startLoop();
      else renderOnce();
    }

    function setFocus(nextMode, nextFocusKey, nextGunsmithTarget, opts) {
      const options = opts || {};
      if (nextMode) mode = nextMode;
      if (nextGunsmithTarget) gunsmithTarget = nextGunsmithTarget === 'secondary' ? 'secondary' : 'primary';
      if (nextFocusKey !== undefined) focusKey = nextFocusKey;
      if (options.resetOrbit !== false) {
        orbitYaw = 0;
        orbitPitch = 0;
        orbitDistOffset = 0;
        userOrbited = false;
      }
      computeCameraTargets();
    }

    function triggerSnapFeedback(slotCategory, isRemove) {
      if (slotCategory === 'secondary') {
        secondarySettleVel = isRemove ? 0.16 : -0.22;
      } else {
        primarySettleVel = isRemove ? 0.18 : -0.24;
      }
      if (root.WeaponAudio && typeof root.WeaponAudio.playWorkbenchSnap === 'function') {
        root.WeaponAudio.playWorkbenchSnap(Boolean(isRemove));
      }
    }

    function setPinProjectionCallback(cb) {
      pinProjectionCb = typeof cb === 'function' ? cb : null;
    }

    function getProjectedSlotPositions(slotIds) {
      if (!camera || !canvasEl || !Array.isArray(slotIds)) return {};
      const isSec = gunsmithTarget === 'secondary';
      const slotRoot = isSec ? secondarySlotRoot : primarySlotRoot;
      if (!slotRoot) return {};
      slotRoot.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const out = {};
      for (const sid of slotIds) {
        const local = getSlotLocalAnchor(sid, isSec);
        _v3.copy(local).applyMatrix4(slotRoot.matrixWorld);
        _v3.project(camera);
        const xPct = (_v3.x * 0.5 + 0.5) * 100;
        const yPct = (-_v3.y * 0.5 + 0.5) * 100;
        out[sid] = {
          xPct: Math.max(12, Math.min(86, xPct)),
          yPct: Math.max(16, Math.min(82, yPct)),
          visible: _v3.z >= -1 && _v3.z <= 1
        };
      }
      return out;
    }

    function applyOrbitAndLook() {
      // Orbit around curLookAt when user drags/zooms
      _v3.copy(curCamPos).sub(curLookAt);
      const r = Math.max(0.28, _v3.length() + orbitDistOffset);
      const baseYaw = Math.atan2(_v3.x, _v3.z);
      const basePitch = Math.asin(Math.max(-0.92, Math.min(0.92, _v3.y / Math.max(0.001, _v3.length()))));
      const finalYaw = baseYaw + orbitYaw;
      const finalPitch = Math.max(0.08, Math.min(1.18, basePitch + orbitPitch));
      _v3b.set(
        curLookAt.x + Math.sin(finalYaw) * Math.cos(finalPitch) * r,
        Math.max(0.09, curLookAt.y + Math.sin(finalPitch) * r),
        curLookAt.z + Math.cos(finalYaw) * Math.cos(finalPitch) * r
      );
      camera.position.copy(_v3b);
      camera.lookAt(curLookAt);
    }

    function renderOnce() {
      if (!renderer || !scene || !camera || contextLost) return;
      resize();
      applyOrbitAndLook();
      renderer.render(scene, camera);
    }

    function tick(now) {
      if (!active) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;

      if (typeof VI.updateDynamicSkinMaterials === 'function') {
        VI.updateDynamicSkinMaterials(dt, 3);
      }

      // Smooth frame-rate independent exponential damping on camera, spotlight, & dimming
      const camLambda = 7.2;
      curCamPos.x = THREE.MathUtils.damp(curCamPos.x, targetCamPos.x, camLambda, dt);
      curCamPos.y = THREE.MathUtils.damp(curCamPos.y, targetCamPos.y, camLambda, dt);
      curCamPos.z = THREE.MathUtils.damp(curCamPos.z, targetCamPos.z, camLambda, dt);

      curLookAt.x = THREE.MathUtils.damp(curLookAt.x, targetLookAt.x, camLambda, dt);
      curLookAt.y = THREE.MathUtils.damp(curLookAt.y, targetLookAt.y, camLambda, dt);
      curLookAt.z = THREE.MathUtils.damp(curLookAt.z, targetLookAt.z, camLambda, dt);

      // Subtle living breath only in overview/appearance; keep Gunsmith rock-steady so 3D callout pins never drift under cursor
      if (!isDragging && !userOrbited) {
        if (mode === 'gunsmith') {
          orbitYaw = THREE.MathUtils.damp(orbitYaw, 0, 8.0, dt);
          orbitPitch = THREE.MathUtils.damp(orbitPitch, 0, 8.0, dt);
          orbitDistOffset = THREE.MathUtils.damp(orbitDistOffset, 0, 8.0, dt);
        } else {
          orbitYaw = THREE.MathUtils.damp(orbitYaw, Math.sin(now * 0.00045) * 0.025, 3.0, dt);
          orbitPitch = THREE.MathUtils.damp(orbitPitch, Math.cos(now * 0.00038) * 0.012, 3.0, dt);
          orbitDistOffset = THREE.MathUtils.damp(orbitDistOffset, 0, 5.0, dt);
        }
      }

      // Dynamic Gunsmith spotlight tracking & surrounding dim
      curDimFactor = THREE.MathUtils.damp(curDimFactor, wantDimFactor, 6.0, dt);
      curSpotTarget.x = THREE.MathUtils.damp(curSpotTarget.x, wantSpotTarget.x, 6.5, dt);
      curSpotTarget.y = THREE.MathUtils.damp(curSpotTarget.y, wantSpotTarget.y, 6.5, dt);
      curSpotTarget.z = THREE.MathUtils.damp(curSpotTarget.z, wantSpotTarget.z, 6.5, dt);
      if (heroSpot && heroSpotTarget) {
        heroSpotTarget.position.copy(curSpotTarget);
        heroSpot.angle = THREE.MathUtils.lerp(Math.PI * 0.32, Math.PI * 0.19, curDimFactor);
        heroSpot.intensity = THREE.MathUtils.lerp(6.2, 9.2, curDimFactor);
        heroSpot.penumbra = THREE.MathUtils.lerp(0.55, 0.72, curDimFactor);
      }
      if (hemiLight) hemiLight.intensity = THREE.MathUtils.lerp(0.72, 0.34, curDimFactor);
      if (fillLight) fillLight.intensity = THREE.MathUtils.lerp(0.62, 0.24, curDimFactor);
      if (lampSpot) lampSpot.intensity = THREE.MathUtils.lerp(4.4, 2.6, curDimFactor);

      // Spring-damped physical settle micro-bounce in gunsmith cradles
      const kSpring = 210, cDamp = 18;
      if (Math.abs(primarySettleY) > 0.0001 || Math.abs(primarySettleVel) > 0.0001) {
        primarySettleVel += (-kSpring * primarySettleY - cDamp * primarySettleVel) * dt;
        primarySettleY += primarySettleVel * dt;
        primarySlotRoot.position.y = PRIMARY_ANCHOR.y + primarySettleY;
        primarySlotRoot.rotation.z = primarySettleY * 1.4;
      } else if (primarySlotRoot) {
        primarySlotRoot.position.y = PRIMARY_ANCHOR.y;
        primarySlotRoot.rotation.z = 0;
      }
      if (Math.abs(secondarySettleY) > 0.0001 || Math.abs(secondarySettleVel) > 0.0001) {
        secondarySettleVel += (-kSpring * secondarySettleY - cDamp * secondarySettleVel) * dt;
        secondarySettleY += secondarySettleVel * dt;
        secondarySlotRoot.position.y = SECONDARY_ANCHOR.y + secondarySettleY;
        secondarySlotRoot.rotation.z = secondarySettleY * 1.8;
      } else if (secondarySlotRoot) {
        secondarySlotRoot.position.y = SECONDARY_ANCHOR.y;
        secondarySlotRoot.rotation.z = 0;
      }

      // Animate chrono gyro modules on either weapon if equipped
      for (const rootGrp of [primaryWeaponMesh, secondaryWeaponMesh]) {
        if (!rootGrp) continue;
        rootGrp.traverse((n) => {
          if (n && n.userData && n.userData.chronoGyro) {
            const g = n.userData.chronoGyro;
            g.outerRing.rotation.x += dt * 3.2;
            g.innerRing.rotation.z -= dt * 4.5;
            g.coreOrb.rotation.y += dt * 3.8;
            g.ringMat.emissiveIntensity = 1.35 + Math.sin(now * 0.005) * 0.45;
          }
        });
      }

      // Gently drift dust motes inside the warm spotlight beam
      if (dustPoints && dustBaseY) {
        const attr = dustPoints.geometry.attributes.position;
        const arr = attr.array;
        const t = now * 0.00045;
        for (let i = 0; i < dustBaseY.length; i++) {
          arr[i * 3 + 1] = dustBaseY[i] + Math.sin(t + i * 0.7) * 0.032;
          arr[i * 3 + 0] += Math.cos(t * 0.8 + i) * 0.00012;
        }
        attr.needsUpdate = true;
      }

      renderOnce();

      if (pinProjectionCb && mode === 'gunsmith') {
        pinProjectionCb();
      }

      if (isSoftGl()) {
        rafId = setTimeout(() => tick(performance.now()), 85);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }

    function startLoop() {
      stop();
      active = true;
      lastTick = performance.now();
      tick(lastTick);
    }

    function stop() {
      active = false;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
    }

    return {
      showWorkbenchLoadout,
      setFocus,
      triggerSnapFeedback,
      setPinProjectionCallback,
      getProjectedSlotPositions,
      resize,
      stop
    };
  })();

  root.WorkbenchPreview = WorkbenchPreview;
  VI.WorkbenchPreview = WorkbenchPreview;
})(typeof self !== 'undefined' ? self : globalThis);
