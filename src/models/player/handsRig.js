// Tier-1 sculpted first-person hands, forearms, GPS watch, & 4-archetype glove rig + shared animation math.
(function (root) {
  "use strict";
  if (!root.THREE || typeof document === "undefined") return;
  const THREE = root.THREE;
  const KS = root.KnivesSystem;
  const VI = root.VelocityInternal || (root.VelocityInternal = {});
  const { getProceduralTexSize, paintGloveToCanvases, normalizeGeometryUVs } = VI;

  // ---------- Procedural Textures for Combat Shirt Ripstop & Left-Wrist Tactical GPS Watch ----------
  let sharedSleeveAlbedoTex = null;
  let sharedSleeveBumpTex = null;
  let sharedWatchFaceTex = null;

  function ensureSleeveTextures() {
    if (sharedSleeveAlbedoTex && sharedSleeveBumpTex) {
      return { map: sharedSleeveAlbedoTex, bumpMap: sharedSleeveBumpTex };
    }
    const size = 128;
    const cAlb = document.createElement('canvas');
    cAlb.width = size;
    cAlb.height = size;
    const gA = cAlb.getContext('2d');
    gA.fillStyle = '#c8cfd8';
    gA.fillRect(0, 0, size, size);
    // Fine Crye G3 ripstop crosshatch weave
    gA.fillStyle = 'rgba(0,0,0,0.09)';
    for (let y = 0; y < size; y += 8) gA.fillRect(0, y, size, 1);
    for (let x = 0; x < size; x += 8) gA.fillRect(x, 0, 1, size);
    gA.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 2; y < size; y += 8) gA.fillRect(0, y, size, 1);
    for (let x = 2; x < size; x += 8) gA.fillRect(x, 0, 1, size);
    // Subtle diagonal twill micro-grain
    gA.fillStyle = 'rgba(0,0,0,0.04)';
    for (let i = -size; i < size * 2; i += 4) {
      gA.fillRect(i, 0, 1, size);
    }

    const cBump = document.createElement('canvas');
    cBump.width = size;
    cBump.height = size;
    const gB = cBump.getContext('2d');
    gB.fillStyle = '#808080';
    gB.fillRect(0, 0, size, size);
    gB.fillStyle = '#b6b6b6';
    for (let y = 0; y < size; y += 8) gB.fillRect(0, y, size, 2);
    for (let x = 0; x < size; x += 8) gB.fillRect(x, 0, 2, size);
    gB.fillStyle = '#525252';
    for (let y = 4; y < size; y += 8) gB.fillRect(0, y, size, 1);

    sharedSleeveAlbedoTex = new THREE.CanvasTexture(cAlb);
    sharedSleeveAlbedoTex.colorSpace = THREE.SRGBColorSpace;
    sharedSleeveAlbedoTex.wrapS = THREE.RepeatWrapping;
    sharedSleeveAlbedoTex.wrapT = THREE.RepeatWrapping;
    sharedSleeveAlbedoTex.repeat.set(3, 5);

    sharedSleeveBumpTex = new THREE.CanvasTexture(cBump);
    sharedSleeveBumpTex.wrapS = THREE.RepeatWrapping;
    sharedSleeveBumpTex.wrapT = THREE.RepeatWrapping;
    sharedSleeveBumpTex.repeat.set(3, 5);

    return { map: sharedSleeveAlbedoTex, bumpMap: sharedSleeveBumpTex };
  }

  function ensureWatchFaceTexture() {
    if (sharedWatchFaceTex) return sharedWatchFaceTex;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');

    // Deep recessed tactical OLED display
    g.fillStyle = '#061114';
    g.fillRect(0, 0, size, size);

    // Subtle scanline grid
    g.fillStyle = 'rgba(42, 232, 198, 0.06)';
    for (let y = 16; y < size - 16; y += 8) g.fillRect(16, y, size - 32, 1);

    // Outer tactical bezel compass ring
    g.strokeStyle = 'rgba(72, 235, 200, 0.45)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(128, 128, 108, 0, Math.PI * 2);
    g.stroke();

    // Compass tick marks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = major ? 92 : 99;
      const r1 = 107;
      g.strokeStyle = major ? '#6fffe3' : 'rgba(111, 255, 227, 0.45)';
      g.lineWidth = major ? 4 : 2;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      g.lineTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
      g.stroke();
    }

    // North bearing caret
    g.fillStyle = '#ff6b4a';
    g.beginPath();
    g.moveTo(128, 22);
    g.lineTo(120, 38);
    g.lineTo(136, 38);
    g.closePath();
    g.fill();

    // Top tactical header
    g.fillStyle = '#53f3d4';
    g.font = '700 22px monospace';
    g.textAlign = 'center';
    g.fillText('HDG 042° NE', 128, 76);

    // Main mission clock readout
    g.fillStyle = '#e8fffb';
    g.font = '700 48px monospace';
    g.fillText('02:14', 128, 138);

    // Divider line
    g.fillStyle = 'rgba(83, 243, 212, 0.35)';
    g.fillRect(54, 152, 148, 2);

    // Tactical grid & status bar
    g.fillStyle = '#73f5dc';
    g.font = '700 18px monospace';
    g.fillText('GRD 38S 441', 128, 180);
    g.fillStyle = '#38d39f';
    g.font = '700 16px monospace';
    g.fillText('GPS LOCK ●', 128, 206);

    sharedWatchFaceTex = new THREE.CanvasTexture(c);
    sharedWatchFaceTex.colorSpace = THREE.SRGBColorSpace;
    sharedWatchFaceTex.anisotropy = 4;
    return sharedWatchFaceTex;
  }

  // ---------- Tier-1 Sculpted Articulated First-Person Hands & 4-Archetype Glove Rig ----------
  // Supports live switching between Standard, Sport, Specialist, and Hand Wraps + team-tinted sleeve piping/patch.
  function buildHandsRig() {
    const rootRig = new THREE.Group();
    const sleeveTex = ensureSleeveTextures();
    const watchFaceTex = ensureWatchFaceTexture();

    const gloveMaterials = {
      skin: new THREE.MeshStandardMaterial({
        color: 0xc59374,
        roughness: 0.70,
        metalness: 0.02
      }),
      nail: new THREE.MeshStandardMaterial({
        color: 0xd9b39c,
        roughness: 0.42,
        metalness: 0.04
      }),
      gloveBase: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.14,
        bumpScale: 0.0048
      }),
      palmLeather: new THREE.MeshStandardMaterial({
        color: 0x131922,
        roughness: 0.84,
        metalness: 0.08
      }),
      knuckleCarbon: new THREE.MeshStandardMaterial({
        color: 0x243140,
        roughness: 0.28,
        metalness: 0.70
      }),
      cuffTrim: new THREE.MeshStandardMaterial({
        color: 0x45c8e6,
        emissive: 0x0b4b5c,
        emissiveIntensity: 0.36,
        roughness: 0.34,
        metalness: 0.46
      }),
      sleeve: new THREE.MeshStandardMaterial({
        color: 0x1a222c,
        map: sleeveTex.map,
        bumpMap: sleeveTex.bumpMap,
        bumpScale: 0.004,
        roughness: 0.88,
        metalness: 0.06
      }),
      sleeveFold: new THREE.MeshStandardMaterial({
        color: 0x121821,
        map: sleeveTex.map,
        bumpMap: sleeveTex.bumpMap,
        bumpScale: 0.005,
        roughness: 0.86,
        metalness: 0.08
      }),
      teamPiping: new THREE.MeshStandardMaterial({
        color: 0x3b9eff,
        emissive: 0x104488,
        emissiveIntensity: 0.42,
        roughness: 0.38,
        metalness: 0.32
      }),
      teamPatchBase: new THREE.MeshStandardMaterial({
        color: 0x17212e,
        roughness: 0.82,
        metalness: 0.10
      }),
      watchCase: new THREE.MeshStandardMaterial({
        color: 0x141920,
        roughness: 0.36,
        metalness: 0.54
      }),
      watchMetal: new THREE.MeshStandardMaterial({
        color: 0x4e5b68,
        roughness: 0.26,
        metalness: 0.84
      }),
      watchStrap: new THREE.MeshStandardMaterial({
        color: 0x1b2129,
        roughness: 0.82,
        metalness: 0.08
      }),
      watchScreen: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: watchFaceTex,
        emissive: 0x3bf0cc,
        emissiveMap: watchFaceTex,
        emissiveIntensity: 0.72,
        roughness: 0.14,
        metalness: 0.12
      })
    };

    const archetypeGroups = {
      standard: [],
      sport: [],
      specialist: [],
      wraps: []
    };
    const fingerProxMeshes = [];
    const fingerMidMeshes = [];
    const fingerDistMeshes = [];
    const thumbProxMeshes = [];
    const thumbMidMeshes = [];
    const thumbDistMeshes = [];
    const fingerHemMeshes = [];
    const nailMeshes = [];
    const palmBaseMeshes = [];
    const palmPadMeshes = [];

    function createArticulatedHand(side) {
      const handGroup = new THREE.Group();

      // ============================================================
      // 1) TACTICAL COMBAT SHIRT FOREARM + FOLDED CUFF + TEAM PATCH
      // ============================================================
      const forearmGrp = new THREE.Group();

      // Upper sculpted muscular forearm sleeve (tapered elliptical profile)
      const forearmMain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0385, 0.0545, 0.44, 12),
        gloveMaterials.sleeve
      );
      forearmMain.rotation.x = Math.PI / 2;
      forearmMain.scale.set(1.08, 1.0, 0.84);
      forearmMain.position.set(side * 0.008, -0.012, 0.345);
      forearmGrp.add(forearmMain);

      // Crye-style reinforced forearm seam rib
      const seamRib = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.005, 0.34),
        gloveMaterials.sleeveFold
      );
      seamRib.position.set(side * 0.044, -0.010, 0.30);
      forearmGrp.add(seamRib);

      // Folded combat shirt cuff (double layered rolled cuff near wrist)
      const cuffRollOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0415, 0.0425, 0.056, 12),
        gloveMaterials.sleeveFold
      );
      cuffRollOuter.rotation.x = Math.PI / 2;
      cuffRollOuter.scale.set(1.10, 1.0, 0.86);
      cuffRollOuter.position.set(side * 0.006, -0.010, 0.140);
      forearmGrp.add(cuffRollOuter);

      const cuffLip = new THREE.Mesh(
        new THREE.TorusGeometry(0.0395, 0.0044, 6, 14),
        gloveMaterials.sleeve
      );
      cuffLip.scale.set(1.09, 0.86, 1.0);
      cuffLip.position.set(side * 0.006, -0.010, 0.114);
      forearmGrp.add(cuffLip);

      // Velcro cuff adjuster strap on outer wrist side
      const cuffTab = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.022, 0.036),
        gloveMaterials.palmLeather
      );
      cuffTab.position.set(side * 0.044, -0.005, 0.132);
      forearmGrp.add(cuffTab);

      // Subtle team-tinted sleeve piping accent ring right behind the folded cuff
      const teamPipeRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0422, 0.0426, 0.0065, 12),
        gloveMaterials.teamPiping
      );
      teamPipeRing.rotation.x = Math.PI / 2;
      teamPipeRing.scale.set(1.10, 1.0, 0.86);
      teamPipeRing.position.set(side * 0.006, -0.010, 0.168);
      forearmGrp.add(teamPipeRing);

      // Compact Velcro IFF team patch on outer forearm
      const iffPatchBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.030, 0.052),
        gloveMaterials.teamPatchBase
      );
      iffPatchBase.position.set(side * 0.045, 0.002, 0.226);
      forearmGrp.add(iffPatchBase);

      const iffStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.007, 0.009, 0.040),
        gloveMaterials.teamPiping
      );
      iffStripe.position.set(side * 0.0465, 0.004, 0.226);
      forearmGrp.add(iffStripe);

      // Exposed athletic wrist taper connecting folded cuff cleanly to glove cuff (eliminates floating cuff seam)
      const wristInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0335, 0.0365, 0.055, 10),
        gloveMaterials.skin
      );
      wristInner.rotation.x = Math.PI / 2;
      wristInner.scale.set(1.06, 1.0, 0.80);
      wristInner.position.set(side * 0.004, -0.008, 0.100);
      forearmGrp.add(wristInner);

      // ============================================================
      // LEFT-WRIST TACTICAL GPS WATCH (Garmin Foretrex / Suunto Core)
      // ============================================================
      if (side === -1) {
        const watchGrp = new THREE.Group();
        watchGrp.position.set(-0.002, -0.004, 0.088);

        // Ballistic nylon ribbed strap wrapping cleanly around the wrist
        const strap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0372, 0.0378, 0.026, 14),
          gloveMaterials.watchStrap
        );
        strap.rotation.x = Math.PI / 2;
        strap.scale.set(1.08, 1.0, 0.83);
        watchGrp.add(strap);

        // Underside metallic strap keeper
        const keeper = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.006, 0.010),
          gloveMaterials.watchMetal
        );
        keeper.position.set(0, -0.032, 0);
        watchGrp.add(keeper);

        // Beveled rugged polymer watch case angled clearly toward player's eyes on inner-dorsal wrist
        const watchHead = new THREE.Group();
        watchHead.position.set(0.020, 0.027, -0.002);
        watchHead.rotation.set(-0.18, 0.24, -0.62);

        const caseBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0195, 0.0215, 0.011, 8),
          gloveMaterials.watchCase
        );
        watchHead.add(caseBase);

        // Raised machined metal bezel ring
        const bezelRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.0176, 0.0024, 6, 12),
          gloveMaterials.watchMetal
        );
        bezelRing.rotation.x = Math.PI / 2;
        bezelRing.position.y = 0.0058;
        watchHead.add(bezelRing);

        // Recessed backlit tactical OLED screen
        const screenDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0162, 0.0162, 0.002, 16),
          gloveMaterials.watchScreen
        );
        screenDisc.position.y = 0.0052;
        screenDisc.rotation.y = -Math.PI * 0.5;
        watchHead.add(screenDisc);

        // 4 tactile side pushers
        for (const [bx, bz] of [[-0.019, -0.008], [-0.019, 0.008], [0.019, -0.008], [0.019, 0.008]]) {
          const btn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0022, 0.0022, 0.0045, 6),
            gloveMaterials.watchMetal
          );
          btn.rotation.z = Math.PI / 2;
          btn.position.set(bx, 0.001, bz);
          watchHead.add(btn);
        }

        watchGrp.add(watchHead);
        forearmGrp.add(watchGrp);
      }

      handGroup.add(forearmGrp);

      // ============================================================
      // 2) SCULPTED ANATOMICAL PALM + DORSAL METACARPAL ARCH
      // ============================================================
      const palmShape = new THREE.Shape();
      palmShape.moveTo(-0.029, -0.041);
      palmShape.lineTo(0.029, -0.041);
      palmShape.quadraticCurveTo(0.038, -0.004, 0.036, 0.044);
      palmShape.quadraticCurveTo(0.0, 0.049, -0.037, 0.044);
      palmShape.quadraticCurveTo(-0.038, -0.004, -0.029, -0.041);
      palmShape.closePath();

      const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
        depth: 0.0168,
        bevelEnabled: true,
        bevelThickness: 0.0050,
        bevelSize: 0.0040,
        bevelSegments: 2
      });
      normalizeGeometryUVs(palmGeo);
      palmGeo.rotateX(-Math.PI / 2);
      palmGeo.translate(0, -0.0098, 0.0);
      const palmMesh = new THREE.Mesh(palmGeo, gloveMaterials.gloveBase);
      handGroup.add(palmMesh);
      palmBaseMeshes.push(palmMesh);

      // Contoured dorsal metacarpal arch
      const dorsalGeo = new THREE.CylinderGeometry(0.031, 0.0355, 0.011, 10);
      normalizeGeometryUVs(dorsalGeo);
      const dorsalArch = new THREE.Mesh(dorsalGeo, gloveMaterials.gloveBase);
      dorsalArch.scale.set(1.03, 0.86, 1.18);
      dorsalArch.position.set(0, 0.0088, -0.002);
      handGroup.add(dorsalArch);
      palmBaseMeshes.push(dorsalArch);

      // Wrist bridge joint connecting palm to cuff cleanly
      const wristBridge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0315, 0.0340, 0.044, 10),
        gloveMaterials.gloveBase
      );
      wristBridge.rotation.x = Math.PI / 2;
      wristBridge.scale.set(1.05, 1.0, 0.70);
      wristBridge.position.set(side * 0.003, -0.004, 0.039);
      handGroup.add(wristBridge);
      palmBaseMeshes.push(wristBridge);

      // Reinforced palm grip leather + sculpted thenar / hypothenar pads
      const palmPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.059, 0.0076, 0.059),
        gloveMaterials.palmLeather
      );
      palmPad.position.set(0, -0.0118, -0.008);
      handGroup.add(palmPad);
      palmPadMeshes.push(palmPad);

      const thenar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0145, 0.0185, 0.040, 8),
        gloveMaterials.palmLeather
      );
      thenar.rotation.x = Math.PI / 2;
      thenar.scale.set(1.06, 1.0, 0.66);
      thenar.position.set(-side * 0.0225, -0.0112, 0.006);
      handGroup.add(thenar);
      palmPadMeshes.push(thenar);

      const hypothenar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0125, 0.0148, 0.041, 8),
        gloveMaterials.palmLeather
      );
      hypothenar.rotation.x = Math.PI / 2;
      hypothenar.scale.set(0.92, 1.0, 0.65);
      hypothenar.position.set(side * 0.0255, -0.0098, 0.011);
      handGroup.add(hypothenar);
      palmPadMeshes.push(hypothenar);

      // ============================================================
      // ARCHETYPE LAYER 1: STANDARD (Tier-1 Fingerless Tactical)
      // ============================================================
      const stdGrp = new THREE.Group();
      const stdCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0345, 0.0378, 0.050, 10),
        gloveMaterials.gloveBase
      );
      stdCuff.rotation.x = Math.PI / 2;
      stdCuff.scale.set(1.10, 1.0, 0.80);
      stdCuff.position.set(side * 0.004, -0.006, 0.064);
      stdGrp.add(stdCuff);

      const stdStrap = new THREE.Mesh(
        new THREE.BoxGeometry(0.064, 0.0115, 0.020),
        gloveMaterials.knuckleCarbon
      );
      stdStrap.position.set(0, 0.0195, 0.062);
      stdGrp.add(stdStrap);

      const stdPiping = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0365, 0.0365, 0.0065, 10),
        gloveMaterials.cuffTrim
      );
      stdPiping.rotation.x = Math.PI / 2;
      stdPiping.scale.set(1.12, 1.0, 0.82);
      stdPiping.position.set(side * 0.004, -0.006, 0.044);
      stdGrp.add(stdPiping);

      // Sculpted beveled carbon-fiber knuckle shell
      const stdKnuckle = new THREE.Mesh(
        new THREE.BoxGeometry(0.070, 0.0092, 0.022),
        gloveMaterials.knuckleCarbon
      );
      stdKnuckle.position.set(0, 0.0128, -0.035);
      stdGrp.add(stdKnuckle);

      const stdKnuckleVent = new THREE.Mesh(
        new THREE.BoxGeometry(0.056, 0.0032, 0.006),
        gloveMaterials.cuffTrim
      );
      stdKnuckleVent.position.set(0, 0.0176, -0.035);
      stdGrp.add(stdKnuckleVent);

      handGroup.add(stdGrp);
      archetypeGroups.standard.push(stdGrp);

      // ============================================================
      // ARCHETYPE LAYER 2: SPORT GLOVES (Sleek Athletic Full-Finger)
      // ============================================================
      const sportGrp = new THREE.Group();
      const sportCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0355, 0.0390, 0.056, 10),
        gloveMaterials.gloveBase
      );
      sportCuff.rotation.x = Math.PI / 2;
      sportCuff.scale.set(1.08, 1.0, 0.82);
      sportCuff.position.set(side * 0.004, -0.006, 0.066);
      sportGrp.add(sportCuff);

      const sportBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0375, 0.0375, 0.011, 10),
        gloveMaterials.cuffTrim
      );
      sportBand.rotation.x = Math.PI / 2;
      sportBand.scale.set(1.10, 1.0, 0.84);
      sportBand.position.set(side * 0.004, -0.005, 0.048);
      sportGrp.add(sportBand);

      const sportTab = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.007, 0.020),
        gloveMaterials.knuckleCarbon
      );
      sportTab.position.set(0, 0.0215, 0.068);
      sportGrp.add(sportTab);

      for (const rx of [-0.024, -0.008, 0.008, 0.024]) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.0064, 0.0056, 0.048),
          gloveMaterials.knuckleCarbon
        );
        rib.position.set(rx * side, 0.0168, -0.006);
        sportGrp.add(rib);
      }
      const sportCrest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0062, 0.0062, 0.064, 8),
        gloveMaterials.cuffTrim
      );
      sportCrest.rotation.z = Math.PI / 2;
      sportCrest.scale.set(1.0, 0.68, 1.0);
      sportCrest.position.set(0, 0.0158, -0.035);
      sportGrp.add(sportCrest);

      sportGrp.visible = false;
      handGroup.add(sportGrp);
      archetypeGroups.sport.push(sportGrp);

      // ============================================================
      // ARCHETYPE LAYER 3: SPECIALIST GLOVES (Armored Breacher)
      // ============================================================
      const specGrp = new THREE.Group();
      const specGauntlet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0385, 0.0415, 0.066, 10),
        gloveMaterials.gloveBase
      );
      specGauntlet.rotation.x = Math.PI / 2;
      specGauntlet.scale.set(1.12, 1.0, 0.84);
      specGauntlet.position.set(side * 0.004, -0.006, 0.070);
      specGrp.add(specGauntlet);

      for (const sz of [0.052, 0.080]) {
        const sBand = new THREE.Mesh(
          new THREE.BoxGeometry(0.076, 0.014, 0.014),
          gloveMaterials.knuckleCarbon
        );
        sBand.position.set(0, 0.020, sz);
        specGrp.add(sBand);
      }
      const specTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.0065, 0.011),
        gloveMaterials.cuffTrim
      );
      specTrim.position.set(0, 0.026, 0.066);
      specGrp.add(specTrim);

      const armorMain = new THREE.Mesh(
        new THREE.BoxGeometry(0.077, 0.0145, 0.027),
        gloveMaterials.knuckleCarbon
      );
      armorMain.position.set(0, 0.0165, -0.036);
      specGrp.add(armorMain);

      const armorRidge = new THREE.Mesh(
        new THREE.BoxGeometry(0.070, 0.0056, 0.009),
        gloveMaterials.cuffTrim
      );
      armorRidge.position.set(0, 0.024, -0.035);
      specGrp.add(armorRidge);

      const backPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.064, 0.010, 0.044),
        gloveMaterials.knuckleCarbon
      );
      backPlate.position.set(0, 0.0165, 0.004);
      specGrp.add(backPlate);

      specGrp.visible = false;
      handGroup.add(specGrp);
      archetypeGroups.specialist.push(specGrp);

      // ============================================================
      // ARCHETYPE LAYER 4: HAND WRAPS (Tactical Layered Cloth)
      // ============================================================
      const wrapsGrp = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.033 + i * 0.0008, 0.0066, 6, 14),
          gloveMaterials.gloveBase
        );
        coil.scale.set(1.10, 0.78, 0.90);
        coil.position.set(side * 0.003, -0.005, 0.042 + i * 0.0125);
        coil.rotation.y = (i % 2 === 0 ? 0.14 : -0.14) * side;
        coil.rotation.x = 0.06;
        wrapsGrp.add(coil);
      }
      for (let i = 0; i < 4; i++) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.035, 0.0062, 6, 14),
          gloveMaterials.gloveBase
        );
        band.scale.set(1.04, 0.54, 0.94);
        band.position.set(0, -0.0005 + (i % 2) * 0.0012, -0.028 + i * 0.0175);
        band.rotation.y = (i % 2 === 0 ? 0.16 : -0.16) * side;
        band.rotation.x = 0.05;
        wrapsGrp.add(band);
      }
      const xStrip1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.0050, 0.0125),
        gloveMaterials.gloveBase
      );
      xStrip1.position.set(-side * 0.002, 0.0135, -0.011);
      xStrip1.rotation.y = 0.50 * side;
      wrapsGrp.add(xStrip1);

      const xStrip2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.062, 0.0050, 0.0125),
        gloveMaterials.gloveBase
      );
      xStrip2.position.set(side * 0.002, 0.0145, -0.009);
      xStrip2.rotation.y = -0.48 * side;
      wrapsGrp.add(xStrip2);

      const wrapTab = new THREE.Mesh(
        new THREE.BoxGeometry(0.030, 0.0055, 0.0115),
        gloveMaterials.cuffTrim
      );
      wrapTab.position.set(0, 0.021, 0.066);
      wrapsGrp.add(wrapTab);

      wrapsGrp.visible = false;
      handGroup.add(wrapsGrp);
      archetypeGroups.wraps.push(wrapsGrp);

      // ============================================================
      // 3-JOINT TAPERED ANATOMICAL FINGERS + KNUCKLE CAPS & NAILS
      // ============================================================
      const fingerSpecs = [
        { name: 'index',  x: -0.0270, y:  0.001, z: -0.043, lens: [0.032, 0.022, 0.018], rads: [0.0076, 0.0068, 0.0058] },
        { name: 'middle', x: -0.0090, y:  0.003, z: -0.046, lens: [0.035, 0.024, 0.019], rads: [0.0078, 0.0070, 0.0060] },
        { name: 'ring',   x:  0.0090, y:  0.001, z: -0.044, lens: [0.033, 0.022, 0.018], rads: [0.0074, 0.0066, 0.0056] },
        { name: 'pinky',  x:  0.0260, y: -0.003, z: -0.040, lens: [0.026, 0.018, 0.015], rads: [0.0065, 0.0058, 0.0049] }
      ];

      const fingers = {};

      for (const spec of fingerSpecs) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(spec.rads[0] * 1.12, 8, 6),
          gloveMaterials.knuckleCarbon
        );
        dome.scale.set(1.0, 0.72, 1.0);
        dome.position.set(spec.x * side, spec.y + 0.0086, spec.z + 0.007);
        stdGrp.add(dome);

        const specStud = new THREE.Mesh(
          new THREE.BoxGeometry(spec.rads[0] * 2.15, 0.011, 0.015),
          gloveMaterials.knuckleCarbon
        );
        specStud.position.set(spec.x * side, spec.y + 0.013, spec.z + 0.006);
        specGrp.add(specStud);

        const mcp = new THREE.Group();
        mcp.position.set(spec.x * side, spec.y, spec.z);
        handGroup.add(mcp);

        const s0 = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.rads[1] * 0.98, spec.rads[0] * 1.04, spec.lens[0], 8),
          gloveMaterials.gloveBase
        );
        s0.rotation.x = Math.PI / 2;
        s0.position.set(0, 0, -spec.lens[0] * 0.5);
        mcp.add(s0);
        fingerProxMeshes.push(s0);

        const j0 = new THREE.Mesh(
          new THREE.SphereGeometry(spec.rads[0] * 0.98, 8, 6),
          gloveMaterials.gloveBase
        );
        mcp.add(j0);
        fingerProxMeshes.push(j0);

        const fGuard = new THREE.Mesh(
          new THREE.BoxGeometry(spec.rads[0] * 1.65, 0.0055, spec.lens[0] * 0.65),
          gloveMaterials.knuckleCarbon
        );
        fGuard.position.set(0, spec.rads[0] * 0.92, -spec.lens[0] * 0.45);
        fGuard.visible = false;
        mcp.add(fGuard);
        archetypeGroups.specialist.push(fGuard);

        const hem = new THREE.Mesh(
          new THREE.TorusGeometry(spec.rads[1] * 1.02, 0.0014, 6, 10),
          gloveMaterials.knuckleCarbon
        );
        hem.position.set(0, 0, -spec.lens[0] * 0.90);
        mcp.add(hem);
        fingerHemMeshes.push(hem);

        const pip = new THREE.Group();
        pip.position.set(0, 0, -spec.lens[0]);
        mcp.add(pip);

        const j1 = new THREE.Mesh(
          new THREE.SphereGeometry(spec.rads[1] * 0.98, 8, 6),
          gloveMaterials.skin
        );
        pip.add(j1);
        fingerMidMeshes.push(j1);

        const s1 = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.rads[2] * 1.02, spec.rads[1] * 0.98, spec.lens[1], 8),
          gloveMaterials.skin
        );
        s1.rotation.x = Math.PI / 2;
        s1.position.set(0, 0, -spec.lens[1] * 0.5);
        pip.add(s1);
        fingerMidMeshes.push(s1);

        const dip = new THREE.Group();
        dip.position.set(0, 0, -spec.lens[1]);
        pip.add(dip);

        const j2 = new THREE.Mesh(
          new THREE.SphereGeometry(spec.rads[2] * 0.96, 8, 6),
          gloveMaterials.skin
        );
        dip.add(j2);
        fingerDistMeshes.push(j2);

        const s2 = new THREE.Mesh(
          new THREE.CylinderGeometry(spec.rads[2] * 0.74, spec.rads[2] * 0.98, spec.lens[2], 8),
          gloveMaterials.skin
        );
        s2.rotation.x = Math.PI / 2;
        s2.position.set(0, 0, -spec.lens[2] * 0.48);
        dip.add(s2);
        fingerDistMeshes.push(s2);

        const tipCap = new THREE.Mesh(
          new THREE.SphereGeometry(spec.rads[2] * 0.74, 8, 6),
          gloveMaterials.skin
        );
        tipCap.position.set(0, 0, -spec.lens[2] * 0.94);
        dip.add(tipCap);
        fingerDistMeshes.push(tipCap);

        const nail = new THREE.Mesh(
          new THREE.BoxGeometry(spec.rads[2] * 1.05, 0.0014, spec.lens[2] * 0.46),
          gloveMaterials.nail
        );
        nail.position.set(0, spec.rads[2] * 0.78, -spec.lens[2] * 0.68);
        dip.add(nail);
        nailMeshes.push(nail);

        fingers[spec.name] = { mcp, pip, dip };
      }

      // 4) Opposable 3-Joint Tapered Thumb
      const thumbCmc = new THREE.Group();
      thumbCmc.position.set(-side * 0.034, -0.008, 0.004);
      handGroup.add(thumbCmc);

      const t0 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0092, 0.0108, 0.028, 8),
        gloveMaterials.gloveBase
      );
      t0.rotation.x = Math.PI / 2;
      t0.position.set(0, 0, -0.014);
      thumbCmc.add(t0);
      thumbProxMeshes.push(t0);

      const thumbWrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.0118, 0.0038, 6, 12),
        gloveMaterials.gloveBase
      );
      thumbWrap.position.set(0, 0, -0.012);
      thumbWrap.visible = false;
      thumbCmc.add(thumbWrap);
      archetypeGroups.wraps.push(thumbWrap);

      const thumbArmor = new THREE.Mesh(
        new THREE.BoxGeometry(0.015, 0.0055, 0.019),
        gloveMaterials.knuckleCarbon
      );
      thumbArmor.position.set(0, 0.0095, -0.015);
      thumbArmor.visible = false;
      thumbCmc.add(thumbArmor);
      archetypeGroups.specialist.push(thumbArmor);

      const thumbMcp = new THREE.Group();
      thumbMcp.position.set(0, 0, -0.027);
      thumbCmc.add(thumbMcp);

      const tj1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.0088, 8, 6),
        gloveMaterials.skin
      );
      thumbMcp.add(tj1);
      thumbMidMeshes.push(tj1);

      const t1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0080, 0.0090, 0.025, 8),
        gloveMaterials.skin
      );
      t1.rotation.x = Math.PI / 2;
      t1.position.set(0, 0, -0.0125);
      thumbMcp.add(t1);
      thumbMidMeshes.push(t1);

      const thumbIp = new THREE.Group();
      thumbIp.position.set(0, 0, -0.024);
      thumbMcp.add(thumbIp);

      const tj2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.0078, 8, 6),
        gloveMaterials.skin
      );
      thumbIp.add(tj2);
      thumbDistMeshes.push(tj2);

      const t2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0062, 0.0078, 0.020, 8),
        gloveMaterials.skin
      );
      t2.rotation.x = Math.PI / 2;
      t2.position.set(0, 0, -0.010);
      thumbIp.add(t2);
      thumbDistMeshes.push(t2);

      const tTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.0062, 8, 6),
        gloveMaterials.skin
      );
      tTip.position.set(0, 0, -0.0195);
      thumbIp.add(tTip);
      thumbDistMeshes.push(tTip);

      const tNail = new THREE.Mesh(
        new THREE.BoxGeometry(0.0082, 0.0014, 0.0095),
        gloveMaterials.nail
      );
      tNail.position.set(0, 0.0062, -0.013);
      thumbIp.add(tNail);
      nailMeshes.push(tNail);

      fingers.thumb = { cmc: thumbCmc, mcp: thumbMcp, ip: thumbIp };
      handGroup.userData.fingers = fingers;
      handGroup.userData.side = side;

      return handGroup;
    }

    function setHandPose(handGroup, pose) {
      const f = handGroup.userData.fingers;
      const side = handGroup.userData.side;
      const names = ['index', 'middle', 'ring', 'pinky'];
      const wrapW = pose.wrapGrip || 0;
      const hiltWrapW = pose.hiltWrap || 0;
      const gunWrapW = pose.gunWrap || 0;
      const cClampW = pose.cClamp || 0;
      const vertGripW = pose.vertGrip || 0;
      const angledGripW = pose.angledGrip || 0;
      const pistolSupW = pose.pistolSupport || 0;
      const pinchW = pose.shellPinch || 0;
      const magPinchW = pose.magPinch || 0;
      const boltPinchW = pose.boltPinch || 0;
      const trigPull = pose.triggerPull || 0;

      for (const nm of names) {
        const c = pose[nm] !== undefined ? pose[nm] : 0.85;
        const j = f[nm];
        const spread = nm === 'index' ? -0.06 : nm === 'ring' ? 0.05 : nm === 'pinky' ? 0.12 : 0.0;
        let mcpX = -0.08 - c * 1.06;
        let pipX = -0.06 - c * 1.28;
        let dipX = -0.04 - c * 0.82;
        let mcpY = side * spread * (1 - c * 0.7);

        if (wrapW > 0 && nm !== 'index') {
          const w = wrapW * c;
          const wrapMcp = nm === 'pinky' ? -0.04 : nm === 'ring' ? -0.30 : -0.36;
          const wrapPip = nm === 'pinky' ? -1.26 : nm === 'ring' ? -1.26 : -1.24;
          const wrapDip = nm === 'pinky' ? -0.26 : nm === 'ring' ? -0.54 : -0.62;
          mcpX = THREE.MathUtils.lerp(mcpX, wrapMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, wrapPip, w);
          dipX = THREE.MathUtils.lerp(dipX, wrapDip, w);
        }
        if (hiltWrapW > 0) {
          const w = hiltWrapW;
          const hMcp = nm === 'index' ? -0.92 : nm === 'middle' ? -1.04 : nm === 'ring' ? -1.08 : -1.02;
          const hPip = nm === 'index' ? -1.32 : nm === 'middle' ? -1.38 : nm === 'ring' ? -1.36 : -1.28;
          const hDip = nm === 'index' ? -0.78 : nm === 'middle' ? -0.84 : nm === 'ring' ? -0.80 : -0.72;
          mcpX = THREE.MathUtils.lerp(mcpX, hMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, hPip, w);
          dipX = THREE.MathUtils.lerp(dipX, hDip, w);
        }
        if (gunWrapW > 0) {
          // Firm anatomical firing-hand pistol-grip curl; index finger rests on trigger and squeezes when firing
          const w = gunWrapW;
          const gMcp = nm === 'index' ? (-0.42 - trigPull * 0.34) : nm === 'middle' ? -1.02 : nm === 'ring' ? -1.08 : -1.05;
          const gPip = nm === 'index' ? (-0.64 - trigPull * 0.44) : nm === 'middle' ? -1.34 : nm === 'ring' ? -1.36 : -1.30;
          const gDip = nm === 'index' ? (-0.40 - trigPull * 0.28) : nm === 'middle' ? -0.82 : nm === 'ring' ? -0.82 : -0.76;
          mcpX = THREE.MathUtils.lerp(mcpX, gMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, gPip, w);
          dipX = THREE.MathUtils.lerp(dipX, gDip, w);
        }
        if (cClampW > 0) {
          // Modern Tier-1 C-clamp support hand: snug wrap around rifle handguard with zero rail poke-through
          const w = cClampW;
          const cMcp = nm === 'index' ? -0.68 : nm === 'middle' ? -0.88 : nm === 'ring' ? -0.96 : -1.00;
          const cPip = nm === 'index' ? -0.88 : nm === 'middle' ? -1.12 : nm === 'ring' ? -1.18 : -1.20;
          const cDip = nm === 'index' ? -0.48 : nm === 'middle' ? -0.66 : nm === 'ring' ? -0.70 : -0.68;
          mcpX = THREE.MathUtils.lerp(mcpX, cMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, cPip, w);
          dipX = THREE.MathUtils.lerp(dipX, cDip, w);
          if (nm === 'index') mcpY = THREE.MathUtils.lerp(mcpY, -side * 0.10, w);
        }
        if (vertGripW > 0) {
          // Full 4-finger wrap around vertical foregrip
          const w = vertGripW;
          const vMcp = nm === 'index' ? -0.92 : nm === 'middle' ? -1.06 : nm === 'ring' ? -1.10 : -1.04;
          const vPip = nm === 'index' ? -1.24 : nm === 'middle' ? -1.34 : nm === 'ring' ? -1.34 : -1.26;
          const vDip = nm === 'index' ? -0.72 : nm === 'middle' ? -0.80 : nm === 'ring' ? -0.78 : -0.70;
          mcpX = THREE.MathUtils.lerp(mcpX, vMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, vPip, w);
          dipX = THREE.MathUtils.lerp(dipX, vDip, w);
        }
        if (angledGripW > 0) {
          // Ergonomic angled / stubby foregrip wrap
          const w = angledGripW;
          const aMcp = nm === 'index' ? -0.66 : nm === 'middle' ? -0.86 : nm === 'ring' ? -0.94 : -0.96;
          const aPip = nm === 'index' ? -0.90 : nm === 'middle' ? -1.10 : nm === 'ring' ? -1.16 : -1.14;
          const aDip = nm === 'index' ? -0.50 : nm === 'middle' ? -0.64 : nm === 'ring' ? -0.66 : -0.62;
          mcpX = THREE.MathUtils.lerp(mcpX, aMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, aPip, w);
          dipX = THREE.MathUtils.lerp(dipX, aDip, w);
        }
        if (pistolSupW > 0) {
          // High thumbs-forward modern tactical two-handed pistol support wrap
          const w = pistolSupW;
          const psMcp = nm === 'index' ? -0.82 : nm === 'middle' ? -0.96 : nm === 'ring' ? -1.04 : -1.02;
          const psPip = nm === 'index' ? -1.08 : nm === 'middle' ? -1.22 : nm === 'ring' ? -1.26 : -1.20;
          const psDip = nm === 'index' ? -0.58 : nm === 'middle' ? -0.68 : nm === 'ring' ? -0.68 : -0.62;
          mcpX = THREE.MathUtils.lerp(mcpX, psMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, psPip, w);
          dipX = THREE.MathUtils.lerp(dipX, psDip, w);
        }
        if (pinchW > 0) {
          const w = pinchW;
          const pMcp = nm === 'index' ? -0.62 : nm === 'middle' ? -0.74 : -1.05;
          const pPip = nm === 'index' ? -0.78 : nm === 'middle' ? -0.88 : -1.24;
          const pDip = nm === 'index' ? -0.52 : nm === 'middle' ? -0.58 : -0.72;
          mcpX = THREE.MathUtils.lerp(mcpX, pMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, pPip, w);
          dipX = THREE.MathUtils.lerp(dipX, pDip, w);
        }
        if (magPinchW > 0) {
          // Clean thumb-and-four-finger magazine body grip (beer-can / tactical mag pull)
          const w = magPinchW;
          const mMcp = nm === 'index' ? -0.76 : nm === 'middle' ? -0.86 : nm === 'ring' ? -0.92 : -0.94;
          const mPip = nm === 'index' ? -0.92 : nm === 'middle' ? -1.04 : nm === 'ring' ? -1.08 : -1.06;
          const mDip = nm === 'index' ? -0.46 : nm === 'middle' ? -0.54 : nm === 'ring' ? -0.56 : -0.54;
          mcpX = THREE.MathUtils.lerp(mcpX, mMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, mPip, w);
          dipX = THREE.MathUtils.lerp(dipX, mDip, w);
        }
        if (boltPinchW > 0) {
          // Hooked index/middle pull for charging handles, slides, and bolt knobs
          const w = boltPinchW;
          const bMcp = nm === 'index' ? -0.84 : nm === 'middle' ? -0.92 : -1.08;
          const bPip = nm === 'index' ? -1.16 : nm === 'middle' ? -1.22 : -1.32;
          const bDip = nm === 'index' ? -0.68 : nm === 'middle' ? -0.70 : -0.74;
          mcpX = THREE.MathUtils.lerp(mcpX, bMcp, w);
          pipX = THREE.MathUtils.lerp(pipX, bPip, w);
          dipX = THREE.MathUtils.lerp(dipX, bDip, w);
        }

        j.mcp.rotation.x = mcpX;
        j.mcp.rotation.y = mcpY;
        j.pip.rotation.x = pipX;
        j.dip.rotation.x = dipX;
      }

      if (pose.indexRingHook) {
        const h = pose.indexRingHook;
        f.index.mcp.rotation.x = THREE.MathUtils.lerp(f.index.mcp.rotation.x, -1.50, h);
        f.index.mcp.rotation.y = THREE.MathUtils.lerp(f.index.mcp.rotation.y, 0.0, h);
        f.index.pip.rotation.x = THREE.MathUtils.lerp(f.index.pip.rotation.x, -0.0708, h);
        f.index.dip.rotation.x = THREE.MathUtils.lerp(f.index.dip.rotation.x, -0.32, h);
      }
      if (pose.indexPoint) {
        const p = pose.indexPoint;
        f.index.mcp.rotation.x = THREE.MathUtils.lerp(f.index.mcp.rotation.x, 0.14, p);
        f.index.pip.rotation.x = THREE.MathUtils.lerp(f.index.pip.rotation.x, 0.02, p);
        f.index.dip.rotation.x = THREE.MathUtils.lerp(f.index.dip.rotation.x, 0.02, p);
      }

      // Opposable thumb pose blending
      const tc = pose.thumb !== undefined ? pose.thumb : 0.8;
      let tCmcX = -0.18 - tc * 0.34;
      let tCmcY = -side * (0.28 + tc * 0.42);
      let tCmcZ = side * (0.35 + tc * 0.48);
      let tMcpX = -0.08 - tc * 0.56;
      let tMcpY = -side * tc * 0.18;
      let tIpX  = -0.06 - tc * 0.58;

      if (wrapW > 0) {
        tCmcX = THREE.MathUtils.lerp(tCmcX, -0.20, wrapW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.04, wrapW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.22, wrapW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.16, wrapW);
        tMcpY = THREE.MathUtils.lerp(tMcpY, -side * 0.04, wrapW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.22, wrapW);
      } else if (hiltWrapW > 0) {
        tCmcX = THREE.MathUtils.lerp(tCmcX, -0.44, hiltWrapW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.62, hiltWrapW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.72, hiltWrapW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.56, hiltWrapW);
        tMcpY = THREE.MathUtils.lerp(tMcpY, -side * 0.16, hiltWrapW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.52, hiltWrapW);
      }
      if (cClampW > 0) {
        // Thumb reaches high & across top of rail (authentic C-clamp over-bore clamp)
        tCmcX = THREE.MathUtils.lerp(tCmcX, 0.22, cClampW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.48, cClampW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.16, cClampW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.22, cClampW);
        tMcpY = THREE.MathUtils.lerp(tMcpY, -side * 0.08, cClampW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.26, cClampW);
      }
      if (vertGripW > 0) {
        // Thumb rides high along rail/grip collar
        tCmcX = THREE.MathUtils.lerp(tCmcX, -0.06, vertGripW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.24, vertGripW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.26, vertGripW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.18, vertGripW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.18, vertGripW);
      }
      if (angledGripW > 0) {
        tCmcX = THREE.MathUtils.lerp(tCmcX, 0.08, angledGripW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.34, angledGripW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.22, angledGripW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.20, angledGripW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.20, angledGripW);
      }
      if (pistolSupW > 0) {
        // Thumbs-forward: left thumb extended straight along frame/slide axis!
        tCmcX = THREE.MathUtils.lerp(tCmcX, 0.06, pistolSupW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.12, pistolSupW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.10, pistolSupW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.06, pistolSupW);
        tMcpY = THREE.MathUtils.lerp(tMcpY, 0, pistolSupW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.08, pistolSupW);
      }
      if (magPinchW > 0) {
        tCmcX = THREE.MathUtils.lerp(tCmcX, -0.26, magPinchW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.56, magPinchW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.58, magPinchW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.44, magPinchW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.34, magPinchW);
      }
      if (boltPinchW > 0) {
        tCmcX = THREE.MathUtils.lerp(tCmcX, -0.34, boltPinchW);
        tCmcY = THREE.MathUtils.lerp(tCmcY, -side * 0.44, boltPinchW);
        tCmcZ = THREE.MathUtils.lerp(tCmcZ, side * 0.52, boltPinchW);
        tMcpX = THREE.MathUtils.lerp(tMcpX, -0.48, boltPinchW);
        tIpX  = THREE.MathUtils.lerp(tIpX, -0.40, boltPinchW);
      }

      f.thumb.cmc.rotation.set(tCmcX, tCmcY, tCmcZ);
      f.thumb.mcp.rotation.set(tMcpX, tMcpY, 0);
      f.thumb.ip.rotation.set(tIpX, 0, 0);
    }

    let activeGloveMap = null;
    let activeGloveRough = null;
    let activeGloveBump = null;
    let currentGloveItem = KS.createStarterGlove();

    function setTeamTint(role) {
      if (role === 'enemy' || role === 'red') {
        gloveMaterials.teamPiping.color.setHex(0xe8423c);
        gloveMaterials.teamPiping.emissive.setHex(0x6e1412);
        gloveMaterials.teamPatchBase.color.setHex(0x28161a);
      } else if (role === 'neutral' || role === 'ffa') {
        gloveMaterials.teamPiping.color.setHex(0x60c8e8);
        gloveMaterials.teamPiping.emissive.setHex(0x144c64);
        gloveMaterials.teamPatchBase.color.setHex(0x16222c);
      } else {
        // Ally default: crisp Tier-1 Cobalt Blue
        gloveMaterials.teamPiping.color.setHex(0x3b9eff);
        gloveMaterials.teamPiping.emissive.setHex(0x104488);
        gloveMaterials.teamPatchBase.color.setHex(0x152232);
      }
    }

    function applyGlove(gloveItem, targetRenderer) {
      const clean = KS.sanitizeGloveItem(gloveItem || KS.createStarterGlove());
      currentGloveItem = clean;
      const gt = clean.gloveType;
      const { albedoCanvas, roughCanvas, bumpCanvas, palette } = paintGloveToCanvases(clean, getProceduralTexSize());

      if (activeGloveMap) activeGloveMap.dispose();
      if (activeGloveRough) activeGloveRough.dispose();
      if (activeGloveBump) activeGloveBump.dispose();

      activeGloveMap = new THREE.CanvasTexture(albedoCanvas);
      activeGloveMap.colorSpace = THREE.SRGBColorSpace;
      activeGloveMap.wrapS = THREE.RepeatWrapping;
      activeGloveMap.wrapT = THREE.RepeatWrapping;
      const maxAniso = targetRenderer ? targetRenderer.capabilities.getMaxAnisotropy() : 4;
      activeGloveMap.anisotropy = Math.min(8, maxAniso);

      activeGloveRough = new THREE.CanvasTexture(roughCanvas);
      activeGloveRough.wrapS = THREE.RepeatWrapping;
      activeGloveRough.wrapT = THREE.RepeatWrapping;

      activeGloveBump = new THREE.CanvasTexture(bumpCanvas);
      activeGloveBump.wrapS = THREE.RepeatWrapping;
      activeGloveBump.wrapT = THREE.RepeatWrapping;

      gloveMaterials.gloveBase.color.setHex(0xffffff);
      gloveMaterials.gloveBase.map = activeGloveMap;
      gloveMaterials.gloveBase.roughnessMap = activeGloveRough;
      gloveMaterials.gloveBase.bumpMap = activeGloveBump;
      gloveMaterials.gloveBase.bumpScale = gt === 'wraps' ? 0.0064 : gt === 'specialist' ? 0.0054 : 0.0046;
      gloveMaterials.gloveBase.roughness = palette.rough;
      gloveMaterials.gloveBase.metalness = palette.metal;
      gloveMaterials.gloveBase.needsUpdate = true;

      gloveMaterials.palmLeather.color.setHex(palette.palm);
      gloveMaterials.knuckleCarbon.color.setHex(palette.knuckle);
      gloveMaterials.cuffTrim.color.setHex(palette.cuff);
      gloveMaterials.cuffTrim.emissive.setHex(palette.cuffEmissive);
      gloveMaterials.sleeve.color.setHex(palette.sleeve);
      // Folded cuff sits slightly darker than sleeve body for crisp layered separation
      gloveMaterials.sleeveFold.color.setHex(palette.sleeve).multiplyScalar(0.76);

      for (const arch of Object.keys(archetypeGroups)) {
        const show = arch === gt;
        for (const obj of archetypeGroups[arch]) {
          obj.visible = show;
        }
      }

      const isFullFinger = gt === 'sport' || gt === 'specialist';
      const isWraps = gt === 'wraps';
      const isStandard = gt === 'standard';

      for (const m of palmBaseMeshes) {
        m.material = isWraps ? gloveMaterials.skin : gloveMaterials.gloveBase;
      }
      for (const m of palmPadMeshes) {
        m.visible = !isWraps;
      }
      for (const m of fingerProxMeshes) {
        m.material = isWraps ? gloveMaterials.skin : gloveMaterials.gloveBase;
      }
      for (const m of fingerMidMeshes) {
        m.material = isFullFinger ? gloveMaterials.gloveBase : gloveMaterials.skin;
      }
      for (const m of fingerDistMeshes) {
        m.material = isFullFinger ? (gt === 'sport' ? gloveMaterials.palmLeather : gloveMaterials.gloveBase) : gloveMaterials.skin;
      }
      for (const m of thumbProxMeshes) {
        m.material = isWraps ? gloveMaterials.skin : gloveMaterials.gloveBase;
      }
      for (const m of thumbMidMeshes) {
        m.material = isFullFinger ? gloveMaterials.gloveBase : gloveMaterials.skin;
      }
      for (const m of thumbDistMeshes) {
        m.material = isFullFinger ? (gt === 'sport' ? gloveMaterials.palmLeather : gloveMaterials.gloveBase) : gloveMaterials.skin;
      }
      for (const m of fingerHemMeshes) {
        m.visible = isStandard;
      }
      for (const m of nailMeshes) {
        m.visible = !isFullFinger;
      }
    }

    const rightHandPivot = new THREE.Group();
    rightHandPivot.rotation.order = 'YXZ';
    const rightHand = createArticulatedHand(1);
    rightHandPivot.add(rightHand);

    const knifeSocket = new THREE.Group();
    rightHand.add(knifeSocket);

    const leftHandPivot = new THREE.Group();
    leftHandPivot.rotation.order = 'YXZ';
    const leftHand = createArticulatedHand(-1);
    leftHandPivot.add(leftHand);

    // Twin 12-gauge shotgun shells gripped in left fingers during fast M870 quad-load reload
    const reloadShellsGroup = new THREE.Group();
    reloadShellsGroup.position.set(0.008, -0.022, -0.056);
    reloadShellsGroup.rotation.set(0.18, 0.12, -0.15);
    const shellHullMat = new THREE.MeshStandardMaterial({ color: 0xc82532, roughness: 0.42, metalness: 0.14 });
    const shellBrassMat = new THREE.MeshStandardMaterial({ color: 0xd8b154, roughness: 0.28, metalness: 0.88 });
    for (const sx of [-0.011, 0.011]) {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.044, 10), shellHullMat);
      hull.rotation.x = Math.PI / 2;
      hull.position.set(sx, 0, -0.006);
      const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.014, 10), shellBrassMat);
      brass.rotation.x = Math.PI / 2;
      brass.position.set(sx, 0, 0.022);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.003, 10), shellBrassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx, 0, 0.029);
      reloadShellsGroup.add(hull, brass, rim);
    }
    reloadShellsGroup.visible = false;
    leftHand.add(reloadShellsGroup);

    // Single gleaming .500 magnum brass cartridge gripped in left fingers during R-88 reload
    const reloadBulletGroup = new THREE.Group();
    reloadBulletGroup.position.set(0.010, -0.020, -0.052);
    reloadBulletGroup.rotation.set(0.12, 0.08, -0.10);
    const revCaseMat = new THREE.MeshStandardMaterial({ color: 0xe2bc5c, roughness: 0.24, metalness: 0.90 });
    const revTipMat = new THREE.MeshStandardMaterial({ color: 0xc97b42, roughness: 0.30, metalness: 0.84 });
    const rRim = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.0028, 12), revCaseMat);
    rRim.rotation.x = Math.PI / 2;
    rRim.position.set(0, 0, 0.021);
    const rCase = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.036, 12), revCaseMat);
    rCase.rotation.x = Math.PI / 2;
    rCase.position.set(0, 0, 0.002);
    const rNose = new THREE.Mesh(new THREE.ConeGeometry(0.0062, 0.014, 12), revTipMat);
    rNose.rotation.x = -Math.PI / 2;
    rNose.position.set(0, 0, -0.023);
    reloadBulletGroup.add(rRim, rCase, rNose);
    reloadBulletGroup.visible = false;
    leftHand.add(reloadBulletGroup);

    // Single 12-gauge shell / .45-70 brass slug gripped in left thumb+index for M870 & LV-45 loading
    const reloadSingleShellGroup = new THREE.Group();
    reloadSingleShellGroup.position.set(0.010, -0.022, -0.056);
    reloadSingleShellGroup.rotation.set(0.14, 0.10, -0.12);
    const singleHull = new THREE.Mesh(new THREE.CylinderGeometry(0.0088, 0.0088, 0.042, 10), shellHullMat);
    singleHull.rotation.x = Math.PI / 2;
    singleHull.position.set(0, 0, -0.006);
    const singleBrass = new THREE.Mesh(new THREE.CylinderGeometry(0.0094, 0.0094, 0.014, 10), shellBrassMat);
    singleBrass.rotation.x = Math.PI / 2;
    singleBrass.position.set(0, 0, 0.021);
    const singleRim = new THREE.Mesh(new THREE.CylinderGeometry(0.0104, 0.0104, 0.003, 10), shellBrassMat);
    singleRim.rotation.x = Math.PI / 2;
    singleRim.position.set(0, 0, 0.028);
    reloadSingleShellGroup.add(singleHull, singleBrass, singleRim);
    reloadSingleShellGroup.visible = false;
    leftHand.add(reloadSingleShellGroup);

    // 6-Round Tactical Speedloader for R-88 Empty Reload
    const reloadSpeedloaderGroup = new THREE.Group();
    reloadSpeedloaderGroup.position.set(0.010, -0.024, -0.054);
    reloadSpeedloaderGroup.rotation.set(0.16, 0.06, -0.08);
    const slBodyMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.42, metalness: 0.72 });
    const slKnobMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.30, metalness: 0.84 });
    const slBody = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.020, 14), slBodyMat);
    slBody.rotation.x = Math.PI / 2;
    slBody.position.set(0, 0, 0.024);
    const slKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.016, 10), slKnobMat);
    slKnob.rotation.x = Math.PI / 2;
    slKnob.position.set(0, 0, 0.041);
    const slRing = new THREE.Mesh(new THREE.TorusGeometry(0.0242, 0.0018, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffa630 }));
    slRing.position.set(0, 0, 0.020);
    reloadSpeedloaderGroup.add(slBody, slKnob, slRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rx = Math.cos(a) * 0.0145;
      const ry = Math.sin(a) * 0.0145;
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.032, 8), revCaseMat);
      sc.rotation.x = Math.PI / 2;
      sc.position.set(rx, ry, -0.002);
      const sn = new THREE.Mesh(new THREE.ConeGeometry(0.0054, 0.012, 8), revTipMat);
      sn.rotation.x = -Math.PI / 2;
      sn.position.set(rx, ry, -0.024);
      reloadSpeedloaderGroup.add(sc, sn);
    }
    reloadSpeedloaderGroup.visible = false;
    leftHand.add(reloadSpeedloaderGroup);

    setHandPose(leftHand, { index: 0.64, middle: 0.74, ring: 0.82, pinky: 0.88, thumb: 0.56 });

    rootRig.add(rightHandPivot);
    rootRig.add(leftHandPivot);

    applyGlove(currentGloveItem, null);
    setTeamTint('ally');

    return {
      rootRig,
      rightHandPivot,
      rightHand,
      leftHandPivot,
      leftHand,
      knifeSocket,
      reloadShellsGroup,
      reloadBulletGroup,
      reloadSingleShellGroup,
      reloadSpeedloaderGroup,
      shellHullMat,
      gloveMaterials,
      setHandPose,
      applyGlove,
      setTeamTint,
      getCurrentGlove: () => currentGloveItem
    };
  }

  // ---------- Shared Animation Math & Contact Grip Solver ----------
  function easeOutCubic(t) {
    const u = Math.max(0, Math.min(1, t));
    return 1 - (1 - u) * (1 - u) * (1 - u);
  }
  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function bell(t, a, b) {
    if (t <= a || t >= b) return 0;
    const u = (t - a) / (b - a);
    return Math.sin(u * Math.PI);
  }

  function applyContactGripSocket(knifeMesh, kt) {
    knifeMesh.rotation.order = 'XYZ';
    if (kt === 'karambit') {
      knifeMesh.position.set(-0.0270, -0.0325, -0.0453);
      knifeMesh.rotation.set(Math.PI * 0.5, 0.0, 0.0);
      knifeMesh.scale.setScalar(1.04);
    } else if (kt === 'skeleton') {
      knifeMesh.position.set(-0.0270, -0.0325, -0.0453);
      knifeMesh.rotation.set(-Math.PI * 0.5, Math.PI, 0.0);
      knifeMesh.scale.setScalar(1.03);
    } else if (kt === 'butterfly') {
      knifeMesh.position.set(-0.004, -0.0240, -0.056);
      knifeMesh.rotation.set(Math.PI * 0.5 - 0.08, Math.PI - 0.14, 0.04);
      knifeMesh.scale.setScalar(1.04);
    } else if (kt === 'm9') {
      knifeMesh.position.set(0.002, -0.0215, -0.037);
      knifeMesh.rotation.set(Math.PI * 0.5 - 0.12, Math.PI - 0.24, 0.05);
      knifeMesh.scale.setScalar(0.94);
    } else {
      knifeMesh.position.set(0.002, -0.0215, -0.037);
      knifeMesh.rotation.set(Math.PI * 0.5 - 0.12, Math.PI - 0.24, 0.05);
      knifeMesh.scale.setScalar(1.0);
    }
  }

  Object.assign(VI, {
    buildHandsRig,
    easeOutCubic,
    smoothstep,
    bell,
    applyContactGripSocket
  });
})(typeof self !== "undefined" ? self : globalThis);
