// Unified MW19 Tier-1 Tactical Operator 3D Model + Multi-Joint Procedural Skeletal Animator.
// Shared across Loadouts Showcase, 5v5 TDM Avatars, Bots, Pause Orbit, and Killcam Replays.
(function (root) {
  "use strict";
  if (!root.THREE || typeof document === "undefined") return;
  const THREE = root.THREE;
  const KS = root.KnivesSystem;
  const VI = root.VelocityInternal || (root.VelocityInternal = {});

  const _sharedOpMatCache = new Map();
  const _sharedOpGeoCache = new Map();

  function isArenaLowPerf() {
    const prof = root.__velocityGfxProfile;
    return Boolean(
      (prof && prof.resolved === 'low') ||
      (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) ||
      (typeof isSoftwareGl !== 'undefined' && isSoftwareGl)
    );
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function damp(cur, target, lambda, dt) {
    return THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * Math.max(0, dt || 0)));
  }

  function getCachedGeo(key, factory) {
    if (_sharedOpGeoCache.has(key)) return _sharedOpGeoCache.get(key);
    const geo = factory();
    _sharedOpGeoCache.set(key, geo);
    return geo;
  }

  // Beveled SAPI ceramic plate (Crye JPC shooter-cut beveled corners)
  function getJpcPlateGeo() {
    return getCachedGeo('jpc_plate', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.125, -0.155);
      s.lineTo(0.125, -0.155);
      s.lineTo(0.132, 0.048);
      s.lineTo(0.088, 0.155);
      s.lineTo(-0.088, 0.155);
      s.lineTo(-0.132, 0.048);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.010,
        bevelSegments: 1
      });
      g.translate(0, 0, -0.021);
      g.computeVertexNormals();
      return g;
    });
  }

  // Faceted deltoid ballistic pauldron
  function getPauldronGeo() {
    return getCachedGeo('pauldron', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.056, -0.052);
      s.lineTo(0.056, -0.052);
      s.lineTo(0.064, 0.012);
      s.lineTo(0.036, 0.056);
      s.lineTo(-0.036, 0.056);
      s.lineTo(-0.064, 0.012);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.007,
        bevelSegments: 1
      });
      g.translate(0, 0, -0.014);
      g.rotateY(Math.PI / 2);
      g.computeVertexNormals();
      return g;
    });
  }

  // Hard-shell tactical knee cap (faceted beveled shield)
  function getKneepadGeo() {
    return getCachedGeo('kneepad', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.038, -0.046);
      s.lineTo(0.038, -0.046);
      s.lineTo(0.048, 0.0);
      s.lineTo(0.034, 0.046);
      s.lineTo(-0.034, 0.046);
      s.lineTo(-0.048, 0.0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.007,
        bevelSegments: 1
      });
      g.translate(0, 0, -0.012);
      g.computeVertexNormals();
      return g;
    });
  }

  // Sculpted combat boot upper (beveled athletic profile)
  function getBootUpperGeo() {
    return getCachedGeo('boot_upper', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.062, -0.034);
      s.lineTo(0.116, -0.034);
      s.lineTo(0.132, -0.006);
      s.lineTo(0.088, 0.026);
      s.lineTo(0.020, 0.038);
      s.lineTo(-0.062, 0.034);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.086,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.007,
        bevelSegments: 1
      });
      g.translate(0, 0, -0.043);
      g.rotateY(-Math.PI / 2);
      g.computeVertexNormals();
      return g;
    });
  }

  // Sculpted respirator half-mask
  function getRespiratorGeo() {
    return getCachedGeo('respirator', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.048, -0.034);
      s.lineTo(0.048, -0.034);
      s.lineTo(0.058, 0.008);
      s.lineTo(0.032, 0.036);
      s.lineTo(-0.032, 0.036);
      s.lineTo(-0.058, 0.008);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.042,
        bevelEnabled: true,
        bevelThickness: 0.010,
        bevelSize: 0.008,
        bevelSegments: 1
      });
      g.translate(0, 0, -0.021);
      g.computeVertexNormals();
      return g;
    });
  }

  function getCachedOpBaseMats(isArena, isBot, useLambert, teamRole) {
    const role = (isArena && (teamRole === 'ally' || teamRole === 'enemy')) ? teamRole : 'neutral';
    const key = `${useLambert ? 'L' : 'S'}|${isArena ? 1 : 0}|${isBot ? 1 : 0}|${role}`;
    if (_sharedOpMatCache.has(key)) return _sharedOpMatCache.get(key);
    const makeMat = (color, roughness, metalness) => {
      if (useLambert && typeof THREE.MeshLambertMaterial === 'function') {
        return new THREE.MeshLambertMaterial({ color });
      }
      return new THREE.MeshStandardMaterial({ color, roughness, metalness });
    };
    let bduHex = isArena ? (isBot ? 0x1e2026 : 0x16202c) : 0x18212d;
    let shirtHex = isArena ? (isBot ? 0x262930 : 0x1e2b3a) : 0x212d3b;
    let vestHex = isArena ? (isBot ? 0x2d3138 : 0x243344) : 0x283545;
    let helmetHex = isArena ? (isBot ? 0x2a2f38 : 0x223040) : 0x263445;
    if (role === 'ally') {
      // Friendly Cobalt-Navy Tier-1 Tactical Kit (unmistakable teammate read at any range)
      bduHex = 0x183454;
      shirtHex = 0x1f4b7a;
      vestHex = 0x2464a6;
      helmetHex = 0x2a73bf;
    } else if (role === 'enemy') {
      // Hostile Crimson-Charcoal Tier-1 Tactical Kit (unmistakable enemy read at any range)
      bduHex = 0x421a21;
      shirtHex = 0x6b2029;
      vestHex = 0x992630;
      helmetHex = 0xb32e38;
    }
    const pack = {
      bduMat: makeMat(bduHex, 0.86, 0.08),
      shirtMat: makeMat(shirtHex, 0.80, 0.10),
      vestMat: makeMat(vestHex, 0.62, 0.24),
      plateMat: makeMat(0x131922, 0.44, 0.44),
      helmetMat: makeMat(helmetHex, 0.42, 0.34),
      bootMat: makeMat(0x0f141b, 0.78, 0.14),
      steelMat: makeMat(0x5b6b7c, 0.28, 0.86),
      gloveMat: makeMat(0x151c24, 0.72, 0.16),
      strapMat: makeMat(0x1b222c, 0.82, 0.12)
    };
    _sharedOpMatCache.set(key, pack);
    return pack;
  }

  function getOperatorTeamUniformMats(teamRole) {
    return getCachedOpBaseMats(true, true, isArenaLowPerf(), teamRole);
  }

  function buildTacticalOperatorModel(options) {
    const opts = options || {};
    const detail = opts.detail === 'arena' ? 'arena' : 'showcase';
    const isArena = detail === 'arena';
    const isBot = Boolean(opts.isBot);
    const isLowPerf = isArena && isArenaLowPerf();
    const teamRole = opts.teamRole === 'ally' ? 'ally' : (opts.teamRole === 'enemy' ? 'enemy' : 'neutral');
    const accentHex = Number.isFinite(opts.accentColor)
      ? opts.accentColor
      : (teamRole === 'ally' ? 0x38bdf8 : (teamRole === 'enemy' ? 0xff4d4d : (isArena ? (isBot ? 0xff4d6d : 0x54e5ff) : 0x65e7ff)));
    const secondaryHex = teamRole === 'ally'
      ? 0x7dd3fc
      : (teamRole === 'enemy' ? 0xff8a65 : (isArena ? (isBot ? 0xff9b3d : 0xffb84d) : 0xffb84d));

    const rootGrp = new THREE.Group();
    const pelvisGrp = new THREE.Group();
    pelvisGrp.position.set(0, 0.92, 0);
    rootGrp.add(pelvisGrp);

    const spineGrp = new THREE.Group();
    spineGrp.position.set(0, 0.08, 0);
    pelvisGrp.add(spineGrp);

    const upperBody = new THREE.Group();
    spineGrp.add(upperBody);

    const baseMats = getCachedOpBaseMats(isArena, isBot, isLowPerf, teamRole);
    const { bduMat, shirtMat, vestMat, plateMat, helmetMat, bootMat, steelMat, strapMat } = baseMats;
    let gloveMat = baseMats.gloveMat;

    // Keep team-emissive materials per-operator so updateAvatarTeamVisuals can re-tint teams independently.
    const useLambertEmissive = isLowPerf && typeof THREE.MeshLambertMaterial === 'function';
    const visorMat = useLambertEmissive
      ? new THREE.MeshLambertMaterial({ color: 0x0a1622, emissive: accentHex, emissiveIntensity: 0.65 })
      : new THREE.MeshStandardMaterial({
          color: 0x091622,
          emissive: accentHex,
          emissiveIntensity: isArena ? 0.56 : 0.44,
          roughness: 0.12,
          metalness: 0.92
        });
    const accentMat = useLambertEmissive
      ? new THREE.MeshLambertMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.05 })
      : new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: isArena ? 1.05 : 0.86,
          roughness: 0.24,
          metalness: 0.52
        });
    const secondaryMat = useLambertEmissive
      ? new THREE.MeshLambertMaterial({ color: secondaryHex, emissive: secondaryHex, emissiveIntensity: 0.65 })
      : new THREE.MeshStandardMaterial({
          color: secondaryHex,
          emissive: secondaryHex,
          emissiveIntensity: 0.65,
          roughness: 0.30,
          metalness: 0.55
        });

    // Procedural equipped glove finish in showcase (tactical matte glove in arena)
    if (!isArena && opts.gloveItem && typeof VI.paintGloveToCanvases === 'function' && KS) {
      const cleanGlove = KS.sanitizeGloveItem(opts.gloveItem);
      const glovePaint = VI.paintGloveToCanvases(cleanGlove, 256);
      const gloveMap = new THREE.CanvasTexture(glovePaint.albedoCanvas);
      gloveMap.colorSpace = THREE.SRGBColorSpace;
      gloveMat = new THREE.MeshStandardMaterial({ map: gloveMap, roughness: 0.62, metalness: 0.24 });
    }

    const seg = isLowPerf ? 6 : (isArena ? 8 : 12);

    const tagPartByMat = (mesh, mat) => {
      if (mat === bduMat) mesh.userData.opPart = 'bdu';
      else if (mat === shirtMat) mesh.userData.opPart = 'shirt';
      else if (mat === vestMat) mesh.userData.opPart = 'vest';
      else if (mat === helmetMat) mesh.userData.opPart = 'helmet';
      else if (mat === visorMat) mesh.userData.opPart = 'visor';
      else if (mat === accentMat) mesh.userData.opPart = 'accent';
      else if (mat === secondaryMat) mesh.userData.opPart = 'secondary';
    };

    const addPart = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      tagPartByMat(m, mat);
      parent.add(m);
      return m;
    };

    const weaponSocket = new THREE.Group();
    const wepType = opts.weaponItem && opts.weaponItem.weaponType ? opts.weaponItem.weaponType : (opts.weaponId || 'rifle');
    const isKatana = wepType === 'katana';
    const isAkimbo = wepType === 'akimbo';

    let legL, legR, kneeL, kneeR, ankleL, ankleR;
    let headGrp, armR, armL, elbowR, elbowL, wristR, wristL;

    {
      // ---------- 1. Articulated Multi-Joint Legs (Hip -> Thigh -> Knee -> Shin -> Ankle -> Sculpted Boot) ----------
      const buildLeg = (side) => {
        const hip = new THREE.Group();
        hip.position.set(side * 0.118, -0.02, 0);
        pelvisGrp.add(hip);

        // Seamless hip ball + sculpted faceted cargo thigh
        addPart(hip, new THREE.SphereGeometry(0.082, seg, seg - 2), bduMat, 0, -0.02, 0);
        addPart(hip, new THREE.CylinderGeometry(0.085, 0.068, 0.38, seg), bduMat, 0, -0.21, 0);
        // Sculpted thigh retention straps
        addPart(hip, new THREE.CylinderGeometry(0.086, 0.082, 0.020, seg), strapMat, 0, -0.155, 0);
        addPart(hip, new THREE.CylinderGeometry(0.078, 0.075, 0.018, seg), strapMat, 0, -0.245, 0);

        // Side-specific drop-leg tactical gear: right thigh (-1) = Kydex pistol holster, left thigh (+1) = dual rifle mag subload
        if (side < 0) {
          addPart(hip, new THREE.BoxGeometry(0.044, 0.155, 0.104), plateMat, -0.074, -0.20, 0.008, 0.06, 0, -0.05);
          addPart(hip, new THREE.BoxGeometry(0.024, 0.048, 0.046), steelMat, -0.084, -0.13, -0.018, 0.28, 0, 0);
        } else {
          addPart(hip, new THREE.BoxGeometry(0.040, 0.135, 0.118), vestMat, 0.074, -0.20, 0.004);
          addPart(hip, new THREE.BoxGeometry(0.028, 0.032, 0.044), steelMat, 0.078, -0.125, -0.026);
          addPart(hip, new THREE.BoxGeometry(0.028, 0.032, 0.044), steelMat, 0.078, -0.125, 0.026);
        }

        // True Knee Hinge Pivot (enables authentic run stride, crouch, baseball slide, jump tuck & death buckle!)
        const knee = new THREE.Group();
        knee.position.set(0, -0.40, 0);
        hip.add(knee);

        addPart(knee, new THREE.SphereGeometry(0.068, seg, seg - 2), bduMat, 0, 0, 0.004);
        addPart(knee, getKneepadGeo(), plateMat, 0, 0.002, 0.056, -0.08, 0, 0);
        addPart(knee, new THREE.CylinderGeometry(0.069, 0.067, 0.016, seg), strapMat, 0, -0.024, -0.004);

        // Sculpted lower shin / combat greave
        addPart(knee, new THREE.CylinderGeometry(0.064, 0.052, 0.36, seg), bduMat, 0, -0.20, -0.004);
        addPart(knee, new THREE.CylinderGeometry(0.057, 0.058, 0.095, seg), bootMat, 0, -0.35, 0.0);

        // True Ankle Pivot (sole bottom lands at y = -0.10 in ankle space -> y = 0.00 in root space!)
        const ankle = new THREE.Group();
        ankle.position.set(0, -0.40, 0);
        knee.add(ankle);

        addPart(ankle, new THREE.SphereGeometry(0.048, seg, seg - 2), bootMat, 0, -0.012, 0);
        addPart(ankle, getBootUpperGeo(), bootMat, 0, -0.054, 0.028);
        // Lugged tactical boot outsole + toe bumper
        addPart(ankle, new THREE.BoxGeometry(0.108, 0.022, 0.238), plateMat, 0, -0.089, 0.048);

        if (!isArena) {
          // Grounded athletic combat stance in Loadout Showcase
          hip.rotation.x = side < 0 ? -0.10 : 0.12;
          hip.rotation.y = side * 0.14;
          hip.rotation.z = side * -0.035;
          knee.rotation.x = side < 0 ? 0.14 : 0.06;
          ankle.rotation.x = side < 0 ? -0.04 : -0.18;
        }

        hip.userData.knee = knee;
        hip.userData.ankle = ankle;
        return { hip, knee, ankle };
      };

      const lRig = buildLeg(-1);
      const rRig = buildLeg(1);
      legL = lRig.hip; kneeL = lRig.knee; ankleL = lRig.ankle;
      legR = rRig.hip; kneeR = rRig.knee; ankleR = rRig.ankle;

      // ---------- 2. Pelvis & Heavy MOLLE Battle Belt ----------
      addPart(pelvisGrp, new THREE.BoxGeometry(0.325, 0.145, 0.205), bduMat, 0, 0.0, 0);
      addPart(pelvisGrp, new THREE.BoxGeometry(0.360, 0.066, 0.238), plateMat, 0, 0.050, 0);
      // AustriAlpin Cobra tactical belt buckle + metallic keeper
      addPart(pelvisGrp, new THREE.BoxGeometry(0.060, 0.046, 0.026), steelMat, 0, 0.050, 0.126);
      addPart(pelvisGrp, new THREE.BoxGeometry(0.030, 0.016, 0.030), secondaryMat, 0, 0.050, 0.128);
      // Side IFAK / dump pouches + rear utility roll
      addPart(pelvisGrp, new THREE.BoxGeometry(0.054, 0.098, 0.092), vestMat, -0.190, 0.030, -0.018);
      addPart(pelvisGrp, new THREE.BoxGeometry(0.054, 0.098, 0.092), vestMat, 0.190, 0.030, -0.018);
      addPart(pelvisGrp, new THREE.CylinderGeometry(0.038, 0.038, 0.155, 8), plateMat, 0, 0.036, -0.138, 0, 0, Math.PI / 2);

      // ---------- 3. Sculpted Torso + Beveled Crye JPC Plate Carrier ----------
      // Broad tapered V-silhouette combat shirt torso
      addPart(upperBody, new THREE.CylinderGeometry(0.188, 0.148, 0.445, seg), shirtMat, 0, 0.232, 0);
      // Beveled front & back shooter-cut SAPI ceramic plates
      addPart(upperBody, getJpcPlateGeo(), vestMat, 0, 0.255, 0.106);
      addPart(upperBody, getJpcPlateGeo(), vestMat, 0, 0.255, -0.106);
      // Skeletal MOLLE side cummerbund with horizontal webbing ribs
      addPart(upperBody, new THREE.BoxGeometry(0.332, 0.195, 0.222), plateMat, 0, 0.175, 0);
      for (const cy of [0.118, 0.165, 0.212]) {
        addPart(upperBody, new THREE.BoxGeometry(0.342, 0.016, 0.230), strapMat, 0, cy, 0);
      }
      // Padded shoulder harness straps + quick-release QD buckles
      for (const sx of [-0.112, 0.112]) {
        addPart(upperBody, new THREE.BoxGeometry(0.068, 0.044, 0.245), vestMat, sx, 0.440, 0);
        addPart(upperBody, new THREE.BoxGeometry(0.034, 0.038, 0.020), steelMat, sx, 0.395, 0.128, -0.22, 0, 0);
      }
      // 3 Front MOLLE Rifle Mag Pouches with angled polymer PMAG tops + bungee retention tabs
      for (let i = -1; i <= 1; i++) {
        addPart(upperBody, new THREE.BoxGeometry(0.068, 0.118, 0.048), plateMat, i * 0.080, 0.165, 0.154);
        addPart(upperBody, new THREE.BoxGeometry(0.052, 0.034, 0.034), steelMat, i * 0.080, 0.236, 0.154, 0.08, 0, 0);
      }
      // Chest admin velcro panel + crisp glowing IFF callsign strip + tactical PTT comms button
      addPart(upperBody, new THREE.BoxGeometry(0.152, 0.066, 0.032), plateMat, 0, 0.338, 0.148);
      addPart(upperBody, new THREE.BoxGeometry(0.102, 0.016, 0.012), accentMat, 0, 0.346, 0.166);
      addPart(upperBody, new THREE.BoxGeometry(0.038, 0.052, 0.022), strapMat, 0.098, 0.362, 0.136);
      addPart(upperBody, new THREE.BoxGeometry(0.024, 0.012, 0.014), secondaryMat, 0.098, 0.376, 0.149);

      // PRC-152 Tactical Radio + folded blade/whip antenna rising cleanly behind left shoulder
      addPart(upperBody, new THREE.BoxGeometry(0.062, 0.132, 0.048), plateMat, -0.142, 0.270, -0.142);
      addPart(upperBody, new THREE.CylinderGeometry(0.004, 0.0055, 0.27, 6), steelMat, -0.142, 0.465, -0.142, -0.14, 0, 0.08);

      // Compact low-profile assault hydration spine pack + dual vertical IFF beacon strips
      addPart(upperBody, new THREE.BoxGeometry(0.236, 0.325, 0.096), plateMat, 0, 0.262, -0.176);
      addPart(upperBody, new THREE.BoxGeometry(0.192, 0.108, 0.048), vestMat, 0, 0.168, -0.228);
      addPart(upperBody, new THREE.BoxGeometry(0.022, 0.175, 0.014), accentMat, -0.072, 0.278, -0.230);
      addPart(upperBody, new THREE.BoxGeometry(0.022, 0.175, 0.014), accentMat, 0.072, 0.278, -0.230);

      // Sculpted ballistic neck collar guard
      addPart(upperBody, new THREE.CylinderGeometry(0.096, 0.132, 0.076, seg), vestMat, 0, 0.462, 0);

      // ---------- 4. Ops-Core FAST Tactical Helmet, Balaclava, Respirator & Dual-Tube NVGs ----------
      headGrp = new THREE.Group();
      headGrp.position.set(0, 0.545, 0.008);
      if (!isArena) headGrp.rotation.y = -0.10;
      upperBody.add(headGrp);

      // Neck + knit balaclava head core
      addPart(headGrp, new THREE.CylinderGeometry(0.056, 0.065, 0.092, seg), plateMat, 0, -0.028, 0);
      addPart(headGrp, new THREE.SphereGeometry(0.104, seg + 4, seg + 2), plateMat, 0, 0.068, 0.004);

      // Sculpted beveled jawline respirator / mesh half-mask + metallic breather grill
      addPart(headGrp, getRespiratorGeo(), vestMat, 0, 0.024, 0.078, 0.16, 0, 0);
      addPart(headGrp, new THREE.BoxGeometry(0.052, 0.032, 0.022), steelMat, 0, 0.022, 0.106);

      // High-cut Ops-Core FAST ballistic helmet dome + rear counterweight battery pouch + IR strobe
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, seg + 6, seg + 2, 0, Math.PI * 2, 0, Math.PI * 0.57),
        helmetMat
      );
      dome.position.set(0, 0.088, -0.004);
      dome.userData.opPart = 'helmet';
      headGrp.add(dome);
      // Helmet brim ridge
      addPart(headGrp, new THREE.TorusGeometry(0.124, 0.008, 6, seg + 6), strapMat, 0, 0.088, -0.004, Math.PI / 2, 0, 0);
      addPart(headGrp, new THREE.BoxGeometry(0.090, 0.058, 0.044), plateMat, 0, 0.094, -0.124);
      addPart(headGrp, new THREE.BoxGeometry(0.048, 0.014, 0.012), accentMat, 0, 0.104, -0.146);

      // Peltor ComTac active ear-pro cups + ARC side rails + boom mic
      for (const side of [-1, 1]) {
        addPart(headGrp, new THREE.CylinderGeometry(0.038, 0.038, 0.028, 10), plateMat, side * 0.118, 0.062, -0.004, 0, 0, Math.PI / 2);
        addPart(headGrp, new THREE.CylinderGeometry(0.022, 0.022, 0.032, 8), strapMat, side * 0.120, 0.062, -0.004, 0, 0, Math.PI / 2);
        addPart(headGrp, new THREE.BoxGeometry(0.018, 0.024, 0.098), steelMat, side * 0.124, 0.108, -0.002);
      }
      // Comms boom mic sweeping from left ear cup toward jawline respirator
      addPart(headGrp, new THREE.CylinderGeometry(0.0045, 0.0045, 0.088, 6), steelMat, 0.088, 0.036, 0.046, 0.35, 0.65, 0.85);

      // Wilcox G24 NVG Shroud + Stowed Dual-Tube Tactical NVGs (classic Tier-1 silhouette!)
      addPart(headGrp, new THREE.BoxGeometry(0.050, 0.046, 0.028), steelMat, 0, 0.150, 0.114, -0.22, 0, 0);
      addPart(headGrp, new THREE.BoxGeometry(0.078, 0.024, 0.036), plateMat, 0, 0.186, 0.120, -0.35, 0, 0);
      for (const nx of [-0.026, 0.026]) {
        addPart(headGrp, new THREE.CylinderGeometry(0.016, 0.015, 0.056, 8), plateMat, nx, 0.208, 0.112, 0.44, 0, 0);
        addPart(headGrp, new THREE.CylinderGeometry(0.012, 0.012, 0.008, 8), accentMat, nx, 0.230, 0.123, 0.44, 0, 0);
      }

      // Recessed curved smoked ballistic goggles + crisp glowing IFF upper trim
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.114, 0.110, 0.054, seg + 4, 1, true, -Math.PI * 0.35, Math.PI * 0.70),
        visorMat
      );
      visor.position.set(0, 0.084, 0.014);
      visor.userData.opPart = 'visor';
      headGrp.add(visor);
      const visorRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.116, 0.116, 0.010, seg + 4, 1, true, -Math.PI * 0.33, Math.PI * 0.66),
        accentMat
      );
      visorRim.position.set(0, 0.084, 0.015);
      visorRim.userData.opPart = 'accent';
      headGrp.add(visorRim);

      // ---------- 5. Multi-Joint Articulated Shoulders, Elbows & Wrists ----------
      const buildArm = (side) => {
        // side = -1 is operator's Right arm (-X facing +Z), side = +1 is operator's Left arm
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.230, 0.405, 0);
        upperBody.add(shoulder);

        // Seamless deltoid joint + beveled ballistic pauldron + glowing team IFF shoulder patch
        addPart(shoulder, new THREE.SphereGeometry(0.068, seg, seg - 2), shirtMat, 0, 0, 0);
        addPart(shoulder, getPauldronGeo(), vestMat, side * 0.044, -0.018, 0);
        addPart(shoulder, new THREE.BoxGeometry(0.014, 0.042, 0.058), side > 0 ? secondaryMat : accentMat, side * 0.065, -0.016, 0.004);

        // Sculpted upper arm sleeve
        addPart(shoulder, new THREE.CylinderGeometry(0.055, 0.047, 0.25, seg), shirtMat, 0, -0.135, 0);

        // Seamless elbow hinge + hard elbow pad
        const elbow = new THREE.Group();
        elbow.position.set(0, -0.26, 0);
        shoulder.add(elbow);
        addPart(elbow, new THREE.SphereGeometry(0.048, seg, seg - 2), plateMat, 0, 0, 0);
        addPart(elbow, new THREE.BoxGeometry(0.054, 0.064, 0.030), plateMat, 0, -0.008, -0.042);

        // Forearm combat sleeve + folded cuff lip + left-wrist tactical GPS watch
        addPart(elbow, new THREE.CylinderGeometry(0.047, 0.039, 0.22, seg), shirtMat, 0, -0.118, 0);
        addPart(elbow, new THREE.CylinderGeometry(0.042, 0.043, 0.024, seg), strapMat, 0, -0.218, 0);
        if (side > 0) {
          addPart(elbow, new THREE.BoxGeometry(0.050, 0.054, 0.048), plateMat, 0.012, -0.188, 0.016);
          addPart(elbow, new THREE.BoxGeometry(0.028, 0.032, 0.010), accentMat, 0.012, -0.188, 0.042);
        }

        // Articulated wrist + gloved hand
        const wrist = new THREE.Group();
        wrist.position.set(0, -0.24, 0);
        elbow.add(wrist);
        addPart(wrist, new THREE.SphereGeometry(0.036, 8, 8), gloveMat, 0, -0.008, 0);
        addPart(wrist, new THREE.BoxGeometry(0.058, 0.072, 0.070), gloveMat, 0, -0.044, 0.012);

        shoulder.userData.elbow = elbow;
        shoulder.userData.wrist = wrist;
        return { shoulder, elbow, wrist };
      };

      const aR = buildArm(-1);
      const aL = buildArm(1);
      armR = aR.shoulder; elbowR = aR.elbow; wristR = aR.wrist;
      armL = aL.shoulder; elbowL = aL.elbow; wristL = aL.wrist;

      if (!isArena) {
        if (isKatana) {
          armR.rotation.set(-0.62, 0.22, -0.22);
          elbowR.rotation.set(-1.14, 0.42, 0.16);
          armL.rotation.set(-0.66, -0.26, 0.24);
          elbowL.rotation.set(-1.12, -0.46, -0.18);
          weaponSocket.position.set(0.0, 0.16, 0.30);
        } else if (isAkimbo) {
          armR.rotation.set(-0.72, 0.08, -0.12);
          elbowR.rotation.set(-0.78, 0.12, 0.08);
          armL.rotation.set(-0.72, -0.08, 0.12);
          elbowL.rotation.set(-0.78, -0.12, -0.08);
          weaponSocket.position.set(0.0, 0.22, 0.34);
        } else {
          armR.rotation.set(-0.48, 0.12, -0.16);
          elbowR.rotation.set(-1.18, 0.42, 0.18);
          armL.rotation.set(-0.66, -0.14, 0.22);
          elbowL.rotation.set(-1.12, -0.52, -0.24);
          weaponSocket.position.set(0.01, 0.195, 0.275);
        }
      } else {
        armR.rotation.set(-1.12, 0.12, -0.08);
        elbowR.rotation.set(-0.48, 0.22, 0);
        armL.rotation.set(-1.08, -0.25, 0.14);
        elbowL.rotation.set(-0.58, -0.35, 0);
        weaponSocket.position.set(-0.14, 0.28, 0.34);
      }
      upperBody.add(weaponSocket);
    }

    // Mount live 3D weapon in Showcase (or clean combat weapon silhouette in Arena)
    let wepModel = null;
    if (!isArena && typeof VI.buildWeaponModel === 'function' && KS) {
      const cleanWep = KS.sanitizeWeaponItem(opts.weaponItem || KS.createStarterWeapon('rifle'));
      wepModel = VI.buildWeaponModel(cleanWep, opts.targetRenderer, opts.attachments || {});
      if (isKatana) {
        wepModel.scale.setScalar(1.06);
        wepModel.rotation.set(-0.92, Math.PI - 0.56, 0.34);
        wepModel.position.set(0.005, 0.025, 0.045);
        weaponSocket.add(wepModel);
      } else {
        if (isAkimbo) {
          wepModel.rotation.set(0.06, Math.PI, 0);
        } else {
          wepModel.rotation.set(0.14, Math.PI * 0.44, -0.20);
        }
        const wBox = new THREE.Box3().setFromObject(wepModel);
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        wBox.getCenter(wCenter);
        wBox.getSize(wSize);
        const wMax = Math.max(wSize.x, wSize.y, wSize.z, 0.2);
        const isShort = ['smg', 'mp7', 'deagle', 'pistol', 'g18', 'usps', 'revolver', 'akimbo'].includes(cleanWep.weaponType);
        const targetLen = isShort ? 0.52 : (cleanWep.weaponType === 'awp' || cleanWep.weaponType === 'dmr' || cleanWep.weaponType === 'scout' ? 0.88 : 0.74);
        const wScale = targetLen / wMax;
        wepModel.scale.setScalar(wScale);
        wepModel.position.set(-wCenter.x * wScale, -wCenter.y * wScale, -wCenter.z * wScale);
        weaponSocket.add(wepModel);
      }
    } else if (isArena) {
      wepModel = mountArenaOperatorWeaponMesh(weaponSocket, {
        weaponId: opts.weaponId || 'rifle',
        camoId: opts.camoId || 'factory',
        attachments: opts.attachments || null,
        targetRenderer: opts.targetRenderer || null,
        plateMat,
        steelMat,
        vestMat,
        accentMat
      });
    }

    // Optional Katana Bullet-Deflect Energy Barrier Ring
    const parryAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.032, isLowPerf ? 6 : 8, isLowPerf ? 14 : 24),
      new THREE.MeshBasicMaterial({
        color: 0x38f2ff,
        transparent: true,
        opacity: 0.75,
        depthWrite: false
      })
    );
    parryAura.position.set(0, 0.24, 0.42);
    parryAura.visible = false;
    upperBody.add(parryAura);

    rootGrp.userData.pelvisGrp = pelvisGrp;
    rootGrp.userData.spineGrp = spineGrp;
    rootGrp.userData.upperBody = upperBody;
    rootGrp.userData.headGrp = headGrp;
    rootGrp.userData.legL = legL;
    rootGrp.userData.legR = legR;
    rootGrp.userData.kneeL = kneeL;
    rootGrp.userData.kneeR = kneeR;
    rootGrp.userData.ankleL = ankleL;
    rootGrp.userData.ankleR = ankleR;
    rootGrp.userData.armL = armL;
    rootGrp.userData.armR = armR;
    rootGrp.userData.elbowL = elbowL;
    rootGrp.userData.elbowR = elbowR;
    rootGrp.userData.wristL = wristL;
    rootGrp.userData.wristR = wristR;
    rootGrp.userData.weaponSocket = weaponSocket;
    rootGrp.userData.wepModel = wepModel;
    rootGrp.userData.parryAura = parryAura;
    rootGrp.userData.weaponSig = `${opts.weaponId || 'rifle'}:${opts.camoId || 'factory'}`;
    rootGrp.userData.arenaFallbackMats = { plateMat, steelMat, vestMat, accentMat };
    rootGrp.userData.animBlend = {
      stridePhase: 0,
      breathClock: Math.random() * Math.PI * 2,
      slideW: 0,
      crouchW: 0,
      airW: 0,
      wallW: 0,
      sprintW: 0,
      landSquash: 0,
      wasGrounded: true,
      lastVelY: 0,
      recoilSmooth: 0,
      aimPitchSmooth: 0,
      strafeLean: 0
    };

    return rootGrp;
  }

  function mountArenaOperatorWeaponMesh(weaponSocket, opts) {
    const o = opts || {};
    const noopRaycast = () => {};
    const rawWep = String(o.weaponId || 'rifle').toLowerCase();
    const camoId = String(o.camoId || 'factory');

    while (weaponSocket.children.length > 0) {
      weaponSocket.remove(weaponSocket.children[0]);
    }

    if (typeof VI.buildWeaponModel === 'function' && KS && rawWep !== 'knife' && rawWep !== 'melee') {
      try {
        const baseItem = typeof KS.createStarterWeapon === 'function'
          ? KS.createStarterWeapon(rawWep)
          : { weaponType: rawWep, finishId: 'factory' };
        const skinnedItem = KS.sanitizeWeaponItem(Object.assign({}, baseItem, {
          weaponType: rawWep,
          finishId: camoId === 'factory' ? (baseItem.finishId || 'factory') : camoId
        }));
        const wepModel = VI.buildWeaponModel(skinnedItem, o.targetRenderer || null, o.attachments || {});
        wepModel.rotation.set(0, Math.PI, 0);
        const wBox = new THREE.Box3().setFromObject(wepModel);
        const wCenter = new THREE.Vector3();
        const wSize = new THREE.Vector3();
        wBox.getCenter(wCenter);
        wBox.getSize(wSize);
        const wMax = Math.max(wSize.x, wSize.y, wSize.z, 0.25);
        const isShort = ['smg', 'mp7', 'deagle', 'pistol', 'g18', 'usps', 'revolver', 'akimbo'].includes(rawWep);
        const isLong = ['awp', 'dmr', 'scout'].includes(rawWep);
        const targetLen = isShort ? 0.56 : (isLong ? 1.02 : 0.82);
        const wScale = targetLen / wMax;
        wepModel.scale.setScalar(wScale);
        wepModel.position.set(-wCenter.x * wScale + 0.03, -wCenter.y * wScale + 0.01, -wCenter.z * wScale + 0.14);
        wepModel.traverse((child) => {
          if (child && child.isMesh) {
            child.raycast = noopRaycast;
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
        weaponSocket.add(wepModel);
        return wepModel;
      } catch (_) {}
    }

    // Fast readable 4-part combat weapon silhouette (neutral gunmetal + team-tagged accent stripe)
    const arenaGun = new THREE.Group();
    const gunBodyMat = o.plateMat || new THREE.MeshLambertMaterial({ color: 0x181f29 });
    const gunSteelMat = o.steelMat || new THREE.MeshLambertMaterial({ color: 0x425060 });
    const gunMagMat = o.plateMat || new THREE.MeshLambertMaterial({ color: 0x111720 });
    const accentMat = o.accentMat || new THREE.MeshBasicMaterial({ color: 0x65e7ff });
    const isShort = ['smg', 'mp7', 'deagle', 'pistol', 'g18', 'usps', 'revolver', 'akimbo'].includes(rawWep);
    const isLong = ['awp', 'dmr', 'scout'].includes(rawWep);
    const bodyLen = isShort ? 0.30 : (isLong ? 0.54 : 0.44);
    const barrelLen = isShort ? 0.18 : (isLong ? 0.48 : 0.34);
    const gunRec = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, bodyLen), gunBodyMat);
    gunRec.position.set(0, 0, 0.14);
    const gunBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, barrelLen), gunSteelMat);
    gunBarrel.position.set(0, 0.02, 0.14 + (bodyLen + barrelLen) * 0.5 - 0.03);
    const gunMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.07), gunMagMat);
    gunMag.position.set(0, -0.09, 0.18);
    const gunStripe = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, bodyLen * 0.55), accentMat);
    gunStripe.position.set(0, 0.025, 0.16);
    gunStripe.userData.opPart = 'accent';
    arenaGun.add(gunRec, gunBarrel, gunMag, gunStripe);
    arenaGun.traverse((c) => {
      if (c && c.isMesh) {
        c.raycast = noopRaycast;
        c.castShadow = false;
        c.receiveShadow = false;
      }
    });
    weaponSocket.add(arenaGun);
    return arenaGun;
  }

  function mountArenaOperatorWeapon(operatorRoot, opts) {
    if (!operatorRoot || !operatorRoot.userData || !operatorRoot.userData.weaponSocket) return null;
    const o = opts || {};
    const sig = `${o.weaponId || 'rifle'}:${o.camoId || 'factory'}`;
    if (operatorRoot.userData.weaponSig === sig && operatorRoot.userData.wepModel) {
      return operatorRoot.userData.wepModel;
    }
    const mats = operatorRoot.userData.arenaFallbackMats || {};
    const mesh = mountArenaOperatorWeaponMesh(operatorRoot.userData.weaponSocket, Object.assign({}, mats, o));
    operatorRoot.userData.wepModel = mesh;
    operatorRoot.userData.weaponSig = sig;
    return mesh;
  }

  // ---------- Multi-Joint Procedural Third-Person Character Animator ----------
  // Drives authentic knee/ankle run & sprint strides, baseball-slide poses, banked wallruns,
  // jump/air-tuck/landing squash, aim pitch tracking, recoil kickback, reload/swap/melee/Katana,
  // and directional death collapse falls — zero per-frame allocations!
  function resetOperatorPose(operatorRoot) {
    if (!operatorRoot || !operatorRoot.userData) return;
    const u = operatorRoot.userData;
    if (u.pelvisGrp) {
      u.pelvisGrp.position.set(0, 0.92, 0);
      u.pelvisGrp.rotation.set(0, 0, 0);
    }
    if (u.spineGrp) u.spineGrp.rotation.set(0, 0, 0);
    if (u.headGrp) u.headGrp.rotation.set(0, 0, 0);
    if (u.legL) u.legL.rotation.set(0, 0, 0);
    if (u.legR) u.legR.rotation.set(0, 0, 0);
    if (u.kneeL) u.kneeL.rotation.set(0, 0, 0);
    if (u.kneeR) u.kneeR.rotation.set(0, 0, 0);
    if (u.ankleL) u.ankleL.rotation.set(0, 0, 0);
    if (u.ankleR) u.ankleR.rotation.set(0, 0, 0);
    if (u.armR) u.armR.rotation.set(-1.12, 0.12, -0.08);
    if (u.elbowR) u.elbowR.rotation.set(-0.48, 0.22, 0);
    if (u.wristR) u.wristR.rotation.set(0, 0, 0);
    if (u.armL) u.armL.rotation.set(-1.08, -0.25, 0.14);
    if (u.elbowL) u.elbowL.rotation.set(-0.58, -0.35, 0);
    if (u.wristL) u.wristL.rotation.set(0, 0, 0);
    if (u.weaponSocket) {
      u.weaponSocket.position.set(-0.14, 0.28, 0.34);
      u.weaponSocket.rotation.set(0, 0, 0);
    }
    if (u.animBlend) {
      u.animBlend.slideW = 0;
      u.animBlend.crouchW = 0;
      u.animBlend.airW = 0;
      u.animBlend.wallW = 0;
      u.animBlend.sprintW = 0;
      u.animBlend.landSquash = 0;
      u.animBlend.wasGrounded = true;
      u.animBlend.recoilSmooth = 0;
    }
  }

  function updateOperatorAnimation(operatorRoot, st, dt) {
    if (!operatorRoot || !operatorRoot.userData) return;
    const u = operatorRoot.userData;
    const b = u.animBlend;
    if (!b || !u.pelvisGrp || !u.spineGrp) return;
    const stepDt = Math.min(0.05, Math.max(0.0001, Number(dt) || 0.016));
    const s = st || {};

    // 1) DIRECTIONAL DEATH COLLAPSE (reacts to killing shot impulse direction + headshot snap!)
    if (s.deathActive) {
      const p = clamp(Number(s.deathProgress) || 0, 0, 1);
      // Fast physical collapse over first 0.58s, then grounded settle
      const fallT = clamp(p / 0.58, 0, 1);
      const easeFall = 1 - Math.pow(1 - fallT, 3);
      const bounce = Math.sin(clamp((p - 0.45) / 0.28, 0, 1) * Math.PI) * 0.04;

      // Local impact direction (in operator +Z forward space: dirForward > 0 means shot pushed them backward -> fall back!)
      const fallBack = Number.isFinite(s.deathLocalFwd) ? clamp(s.deathLocalFwd, -1, 1) : 1.0;
      const fallSide = Number.isFinite(s.deathLocalSide) ? clamp(s.deathLocalSide, -1, 1) : 0.25;
      const isHead = Boolean(s.deathHeadshot);
      const pitchSign = fallBack >= -0.15 ? -1 : 1; // -1 = collapse onto back, +1 = crumple forward

      // Pelvis drops cleanly onto floor height (y = 0.15) with no sinking
      u.pelvisGrp.position.set(
        fallSide * 0.26 * easeFall,
        THREE.MathUtils.lerp(0.92, 0.16, easeFall) + bounce,
        pitchSign * 0.34 * easeFall
      );
      u.pelvisGrp.rotation.set(
        pitchSign * 1.48 * easeFall,
        fallSide * 0.42 * easeFall,
        -fallSide * 0.36 * easeFall
      );
      u.spineGrp.rotation.set(
        (isHead ? -0.34 : 0.16) * easeFall,
        fallSide * 0.22 * easeFall,
        -fallSide * 0.18 * easeFall
      );
      if (u.headGrp) {
        u.headGrp.rotation.set(
          (isHead ? -0.55 : 0.24) * easeFall,
          fallSide * 0.45 * easeFall,
          fallSide * 0.28 * easeFall
        );
      }
      // Knees buckle naturally then relax slightly on impact
      const buckle = Math.sin(fallT * Math.PI) * 0.95;
      if (u.legL) u.legL.rotation.set((-0.45 * pitchSign - buckle * 0.35) * easeFall, 0.12 * easeFall, -0.14 * easeFall);
      if (u.legR) u.legR.rotation.set((-0.25 * pitchSign - buckle * 0.22) * easeFall, -0.16 * easeFall, 0.18 * easeFall);
      if (u.kneeL) u.kneeL.rotation.set((0.42 + buckle * 0.85) * easeFall, 0, 0);
      if (u.kneeR) u.kneeR.rotation.set((0.28 + buckle * 0.65) * easeFall, 0, 0);
      if (u.ankleL) u.ankleL.rotation.set(0.32 * easeFall, 0, 0);
      if (u.ankleR) u.ankleR.rotation.set(0.24 * easeFall, 0, 0);

      // Arms splay outward from torso as grip loosens
      if (u.armR) u.armR.rotation.set(-0.32 * easeFall, 0.35 * easeFall, -0.95 * easeFall);
      if (u.elbowR) u.elbowR.rotation.set(-0.42 * easeFall, 0, 0);
      if (u.armL) u.armL.rotation.set(-0.22 * easeFall, -0.45 * easeFall, 1.05 * easeFall);
      if (u.elbowL) u.elbowL.rotation.set(-0.55 * easeFall, 0, 0);
      if (u.weaponSocket) {
        u.weaponSocket.position.set(-0.22 * easeFall - 0.09 * (1 - easeFall), 0.16 * easeFall + 0.28 * (1 - easeFall), 0.18);
        u.weaponSocket.rotation.set(-pitchSign * 1.44 * easeFall, 0.35 * easeFall, -0.45 * easeFall);
      }
      return;
    }

    // 2) LOCOMOTION & PARKOUR BLEND WEIGHTS
    const spH = Math.max(0, Number(s.speedH) || 0);
    const velY = Number(s.velY) || 0;
    const grounded = s.grounded !== false;
    const sliding = Boolean(s.sliding || s.posture === 'sliding');
    const wallrun = Boolean(s.wallrun);
    const wallSide = Number.isFinite(s.wallSide) ? clamp(s.wallSide, -1, 1) : (wallrun ? 1 : 0);
    const crouching = !sliding && Boolean(s.crouching || s.posture === 'crouching');
    const dropshot = Boolean(s.dropshot);
    const isSprinting = grounded && !sliding && !crouching && spH > 8.2 && (Number(s.adsWeight) || 0) < 0.25 && (Number(s.reloadProgress) || 0) <= 0.01;

    // Trigger crisp landing squash when touching down from a jump/fall
    if (grounded && !b.wasGrounded && b.lastVelY < -2.4) {
      b.landSquash = Math.min(1.0, Math.abs(b.lastVelY) * 0.085);
    }
    b.wasGrounded = grounded;
    b.lastVelY = velY;
    b.landSquash = Math.max(0, b.landSquash - stepDt * 4.8);

    b.slideW = damp(b.slideW, sliding ? 1 : 0, 14, stepDt);
    b.crouchW = damp(b.crouchW, (crouching || dropshot) ? 1 : 0, 14, stepDt);
    b.airW = damp(b.airW, (!grounded && !wallrun) ? 1 : 0, 12, stepDt);
    b.wallW = damp(b.wallW, wallrun ? wallSide : 0, 13, stepDt);
    b.sprintW = damp(b.sprintW, isSprinting ? 1 : 0, 10, stepDt);
    b.strafeLean = damp(b.strafeLean, clamp(-(Number(s.strafeVel) || 0) * 0.016, -0.14, 0.14), 10, stepDt);
    b.aimPitchSmooth = damp(b.aimPitchSmooth, clamp(Number(s.aimPitch) || 0, -0.85, 0.85), 14, stepDt);
    b.recoilSmooth = damp(b.recoilSmooth, clamp(Number(s.recoilKick) || 0, 0, 1), 24, stepDt);

    b.breathClock += stepDt * 2.4;
    const moveFactor = clamp(spH / 10.5, 0, 1.35);
    const strideRate = (grounded || wallrun) && !sliding ? clamp(spH * 1.18, 0, 15.5) : 0;
    b.stridePhase += stepDt * strideRate;
    const strideAmp = (grounded || wallrun) && !sliding ? clamp(spH * 0.078, 0, 0.88) : 0;

    // 3) COMPUTE ARTICULATED HIP, KNEE & ANKLE STRIDE ANGLES
    const sL = Math.sin(b.stridePhase);
    const sR = -sL;
    // Asymmetric knee flexion: bends strongly during swing-through, straightens on stance push-off
    const kneeSwingL = Math.max(0, Math.sin(b.stridePhase - 0.85)) * strideAmp * 1.15;
    const kneeSwingR = Math.max(0, Math.sin(b.stridePhase + Math.PI - 0.85)) * strideAmp * 1.15;

    let hipLX = sL * strideAmp * 0.85;
    let hipRX = sR * strideAmp * 0.85;
    let kneeLX = 0.08 + kneeSwingL;
    let kneeRX = 0.08 + kneeSwingR;
    let ankleLX = -sL * strideAmp * 0.30 - kneeSwingL * 0.25;
    let ankleRX = -sR * strideAmp * 0.30 - kneeSwingR * 0.25;

    // Grounded vertical hip bounce + landing compression
    const strideBob = Math.abs(Math.sin(b.stridePhase)) * strideAmp * 0.055;
    let pelvisY = 0.92 - strideBob - b.landSquash * 0.14;
    let pelvisPitch = 0;
    let pelvisYaw = -Math.sin(b.stridePhase) * strideAmp * 0.12;
    let pelvisRoll = b.strafeLean * 0.45;
    let spinePitch = 0.04 + b.sprintW * 0.18 + b.landSquash * 0.12;
    let spineYaw = Math.sin(b.stridePhase) * strideAmp * 0.16;
    let spineRoll = b.strafeLean;

    // Layer A: Crouch / Dropshot stance (deep knee flexion keeping boots on ground)
    if (b.crouchW > 0.005) {
      const cw = b.crouchW;
      pelvisY = THREE.MathUtils.lerp(pelvisY, dropshot ? 0.44 : 0.63, cw);
      hipLX = THREE.MathUtils.lerp(hipLX, -0.82 + sL * strideAmp * 0.42, cw);
      hipRX = THREE.MathUtils.lerp(hipRX, -0.68 + sR * strideAmp * 0.42, cw);
      kneeLX = THREE.MathUtils.lerp(kneeLX, 1.38 + kneeSwingL * 0.4, cw);
      kneeRX = THREE.MathUtils.lerp(kneeRX, 1.24 + kneeSwingR * 0.4, cw);
      ankleLX = THREE.MathUtils.lerp(ankleLX, -0.52, cw);
      ankleRX = THREE.MathUtils.lerp(ankleRX, -0.52, cw);
      spinePitch = THREE.MathUtils.lerp(spinePitch, 0.26, cw);
    }

    // Layer B: Low Baseball-Slide Pose (lead leg extended straight forward, trail knee tucked underneath!)
    if (b.slideW > 0.005) {
      const sw = b.slideW;
      pelvisY = THREE.MathUtils.lerp(pelvisY, 0.33, sw);
      pelvisPitch = THREE.MathUtils.lerp(pelvisPitch, -0.52, sw);
      pelvisYaw = THREE.MathUtils.lerp(pelvisYaw, 0.34, sw);
      pelvisRoll = THREE.MathUtils.lerp(pelvisRoll, -0.22, sw);
      // Lead leg (+X right) extended forward, trail leg (-X left) folded back underneath
      hipRX = THREE.MathUtils.lerp(hipRX, -0.96, sw);
      kneeRX = THREE.MathUtils.lerp(kneeRX, 0.22, sw);
      ankleRX = THREE.MathUtils.lerp(ankleRX, 0.36, sw);
      hipLX = THREE.MathUtils.lerp(hipLX, 0.24, sw);
      kneeLX = THREE.MathUtils.lerp(kneeLX, 1.62, sw);
      ankleLX = THREE.MathUtils.lerp(ankleLX, 0.44, sw);
      // Spine counters pelvis recline so upper body still aims weapon forward!
      spinePitch = THREE.MathUtils.lerp(spinePitch, 0.46, sw);
      spineYaw = THREE.MathUtils.lerp(spineYaw, -0.28, sw);
    }

    // Layer C: Airborne Jump Launch & Mid-Air Parkour Knee Tuck
    if (b.airW > 0.005) {
      const aw = b.airW;
      const rising = clamp(velY * 0.08, -0.4, 0.75);
      hipLX = THREE.MathUtils.lerp(hipLX, -0.78 - rising * 0.35, aw);
      kneeLX = THREE.MathUtils.lerp(kneeLX, 1.32 + rising * 0.28, aw);
      ankleLX = THREE.MathUtils.lerp(ankleLX, 0.28, aw);
      hipRX = THREE.MathUtils.lerp(hipRX, -0.22 - rising * 0.20, aw);
      kneeRX = THREE.MathUtils.lerp(kneeRX, 0.54 + rising * 0.35, aw);
      ankleRX = THREE.MathUtils.lerp(ankleRX, 0.35, aw);
      pelvisY += aw * 0.04;
      spinePitch = THREE.MathUtils.lerp(spinePitch, 0.14 - rising * 0.12, aw);
    }

    // Layer D: Banked Wallrun Stride angled dynamically away from the wall
    const absWall = Math.abs(b.wallW);
    if (absWall > 0.005) {
      pelvisRoll += b.wallW * 0.34;
      spineRoll += b.wallW * 0.14;
      hipLX -= absWall * 0.22;
      hipRX -= absWall * 0.22;
      kneeLX += absWall * 0.36;
      kneeRX += absWall * 0.36;
    }

    // Apply Lower Body & Torso Joint Transforms
    const breathY = Math.sin(b.breathClock) * 0.008 * (1 - clamp(moveFactor, 0, 1));
    u.pelvisGrp.position.set(0, pelvisY + breathY, 0);
    u.pelvisGrp.rotation.set(pelvisPitch, pelvisYaw, pelvisRoll);

    if (u.legL) u.legL.rotation.set(hipLX, 0, -0.04 * b.slideW);
    if (u.legR) u.legR.rotation.set(hipRX, 0, 0.04 * b.slideW);
    if (u.kneeL) u.kneeL.rotation.set(kneeLX, 0, 0);
    if (u.kneeR) u.kneeR.rotation.set(kneeRX, 0, 0);
    if (u.ankleL) u.ankleL.rotation.set(ankleLX, 0, 0);
    if (u.ankleR) u.ankleR.rotation.set(ankleRX, 0, 0);

    // 4) UPPER-BODY COMBAT LAYERING: AIM PITCH, RECOIL, RELOAD, SWAP, MELEE & KATANA
    const aimPitch = b.aimPitchSmooth;
    const kick = b.recoilSmooth;
    const adsW = clamp(Number(s.adsWeight) || 0, 0, 1);
    const reloadP = clamp(Number(s.reloadProgress) || 0, 0, 1);
    const swapP = clamp(Number(s.swapProgress) || 0, 0, 1);
    const meleeP = clamp(Number(s.meleeProgress) || 0, 0, 1);
    const isKatana = s.weaponId === 'katana';
    const isMelee = s.weaponId === 'knife' || s.weaponId === 'melee';
    const isDeflecting = isKatana && Boolean(s.deflecting);

    // Distribute vertical aim pitch naturally across spine (45%) + head (45%) + arms/weapon
    // Note: operatorRoot is rotated PI around Y inside avatarModel, so pitching weapon upward means -X rotation!
    u.spineGrp.rotation.set(
      spinePitch - aimPitch * 0.38 - kick * 0.09,
      spineYaw,
      spineRoll
    );
    if (u.headGrp) {
      u.headGrp.rotation.set(
        -aimPitch * 0.42 - kick * 0.05 + Math.sin(b.breathClock * 0.6) * 0.02,
        -spineYaw * 0.55,
        -spineRoll * 0.35
      );
    }

    // Base aiming arm pose (varies cleanly for Tactical Sprint, Reload, Swap, Melee & Katana)
    let rShX = -1.14 - aimPitch * 0.35 + kick * 0.16;
    let rShY = 0.12 + adsW * 0.06;
    let rShZ = -0.08;
    let rElX = -0.48 - adsW * 0.10 - kick * 0.22;
    let rElY = 0.24;

    let lShX = -1.08 - aimPitch * 0.35 + kick * 0.14;
    let lShY = -0.26 - adsW * 0.06;
    let lShZ = 0.14;
    let lElX = -0.58 - adsW * 0.12 - kick * 0.18;
    let lElY = -0.36;

    let wsX = -0.09 + adsW * 0.04;
    let wsY = 0.27 + adsW * 0.048 + kick * 0.014;
    let wsZ = 0.32 - kick * 0.052;
    let wsRotX = -aimPitch * 0.32 - kick * 0.14;
    let wsRotY = 0;
    let wsRotZ = 0;

    // MW19 Third-Person Tactical Sprint high-ready arm lift
    if (b.sprintW > 0.01 && reloadP <= 0.01 && meleeP <= 0.01 && !isKatana) {
      const sp = b.sprintW;
      const pump = Math.sin(b.stridePhase) * 0.09;
      rShX = THREE.MathUtils.lerp(rShX, -1.48 + pump, sp);
      rShY = THREE.MathUtils.lerp(rShY, 0.36, sp);
      rElX = THREE.MathUtils.lerp(rElX, -0.78, sp);
      lShX = THREE.MathUtils.lerp(lShX, -1.32 - pump, sp);
      lShY = THREE.MathUtils.lerp(lShY, -0.48, sp);
      lElX = THREE.MathUtils.lerp(lElX, -0.82, sp);
      wsX = THREE.MathUtils.lerp(wsX, 0.02, sp);
      wsY = THREE.MathUtils.lerp(wsY, 0.36 + pump * 0.15, sp);
      wsZ = THREE.MathUtils.lerp(wsZ, 0.27, sp);
      wsRotX = THREE.MathUtils.lerp(wsRotX, -0.68, sp);
      wsRotY = THREE.MathUtils.lerp(wsRotY, 0.56, sp);
      wsRotZ = THREE.MathUtils.lerp(wsRotZ, -0.22, sp);
    }

    // Visible Third-Person Reload (left arm dips to chest/belt pouch to grab fresh mag & slaps back into magwell!)
    if (reloadP > 0.005) {
      const env = Math.sin(reloadP * Math.PI);
      const reachPouch = Math.sin(clamp((reloadP - 0.12) / 0.58, 0, 1) * Math.PI);
      rShX += env * 0.16;
      rShY += env * 0.18;
      wsRotZ += env * 0.44;
      wsRotY += env * 0.26;
      wsY -= env * 0.035;
      lShX = THREE.MathUtils.lerp(lShX, -0.35 + reachPouch * 0.38, env);
      lShY = THREE.MathUtils.lerp(lShY, 0.12, env);
      lElX = THREE.MathUtils.lerp(lElX, -1.28 + reachPouch * 0.42, env);
      lElY = THREE.MathUtils.lerp(lElY, -0.12, env);
    }

    // Visible Weapon Swap dip
    if (swapP > 0.005) {
      const dip = Math.sin(swapP * Math.PI);
      rShX += dip * 0.55;
      lShX += dip * 0.42;
      wsY -= dip * 0.16;
      wsRotX += dip * 0.48;
    }

    // Full Third-Person Melee Slash & Katana Two-Handed Swings / Deflect Guard
    if (isDeflecting) {
      rShX = -1.35; rShY = 0.42; rElX = -0.95;
      lShX = -1.30; lShY = -0.45; lElX = -0.98;
      wsX = 0.0; wsY = 0.31; wsZ = 0.36;
      wsRotX = 0.15; wsRotY = 0.72; wsRotZ = 0.58;
    } else if (meleeP > 0.005 || isKatana || isMelee) {
      const sw = meleeP > 0.005 ? Math.sin(meleeP * Math.PI) : 0;
      const wind = meleeP > 0.005 ? Math.sin(clamp(meleeP / 0.35, 0, 1) * Math.PI) : 0;
      const strike = meleeP > 0.005 ? Math.sin(clamp((meleeP - 0.22) / 0.65, 0, 1) * Math.PI) : 0;
      if (isKatana) {
        rShX = -0.85 - wind * 0.95 + strike * 0.75;
        rShY = 0.26 - wind * 0.55 + strike * 0.85;
        rElX = -0.82 + strike * 0.36;
        lShX = -0.82 - wind * 0.88 + strike * 0.70;
        lShY = -0.28 - wind * 0.48 + strike * 0.82;
        lElX = -0.86 + strike * 0.32;
        wsX = 0.0 - wind * 0.14 + strike * 0.22;
        wsY = 0.24 + wind * 0.22 - strike * 0.14;
        wsZ = 0.34 + strike * 0.12;
        wsRotX = 0.24 - wind * 0.65 + strike * 0.88;
        wsRotY = -0.36 - wind * 0.45 + strike * 1.15;
        wsRotZ = -0.28 + strike * 0.82;
      } else if (sw > 0.005) {
        rShX += -wind * 0.65 + strike * 0.45;
        rShY += -wind * 0.42 + strike * 0.78;
        rElX += strike * 0.42;
        wsX += strike * 0.18;
        wsZ += strike * 0.14;
        wsRotY += strike * 0.95;
        wsRotZ += strike * 0.55;
      }
    }

    if (u.armR) u.armR.rotation.set(rShX, rShY, rShZ);
    if (u.elbowR) u.elbowR.rotation.set(rElX, rElY, 0);
    if (u.armL) u.armL.rotation.set(lShX, lShY, lShZ);
    if (u.elbowL) u.elbowL.rotation.set(lElX, lElY, 0);
    if (u.weaponSocket) {
      u.weaponSocket.position.set(wsX, wsY, wsZ);
      u.weaponSocket.rotation.set(wsRotX, wsRotY, wsRotZ);
    }
    if (u.parryAura) {
      u.parryAura.visible = isDeflecting;
      if (isDeflecting) u.parryAura.rotation.z += stepDt * 6.5;
    }
  }

  VI.getOperatorTeamUniformMats = getOperatorTeamUniformMats;
  VI.buildTacticalOperatorModel = buildTacticalOperatorModel;
  VI.mountArenaOperatorWeapon = mountArenaOperatorWeapon;
  VI.updateOperatorAnimation = updateOperatorAnimation;
  VI.resetOperatorPose = resetOperatorPose;
})(typeof self !== "undefined" ? self : globalThis);
