// First-person firearm recoil, ADS, reload, cylinder/bolt action, inspect, and support-hand IK choreography.
(function (root) {
  "use strict";
  if (!root.THREE || typeof document === "undefined") return;
  const THREE = root.THREE;
  const KS = root.KnivesSystem;
  const VI = root.VelocityInternal || (root.VelocityInternal = {});
  const { WeaponAudio, CaseAudio, smoothstep, bell, easeOutCubic } = VI;
  const RIGHT_HAND_GRIP_ROLL = -1.42; // Rolls right hand so back faces +X, palm faces -X, thumb/index at +Y, fingers wrap grip front
  const _wAnchorLocal = new THREE.Vector3();
  const _wLeftPocketLocal = new THREE.Vector3();
  const _wWorldPos = new THREE.Vector3();
  const _wWorldQuat = new THREE.Quaternion();
  const _wLeftRelQuat = new THREE.Quaternion();
  const _wLeftEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _wOffsetVec = new THREE.Vector3();
  const _wInvRootMat = new THREE.Matrix4();
  const _wRootQuat = new THREE.Quaternion();
  const _wInvRootQuat = new THREE.Quaternion();
  const _wFreePos = new THREE.Vector3();
  const _wFreeQuat = new THREE.Quaternion();
  const _wFreeEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  const _wTargetLocal = new THREE.Vector3();
  const _wLeftPoseScratch = { index: 0.68, middle: 0.74, ring: 0.78, pinky: 0.76, thumb: 0.36, indexRingHook: 0, indexPoint: 0, gunWrap: 0.68, hiltWrap: 0, shellPinch: 0, cClamp: 0, vertGrip: 0, angledGrip: 0, pistolSupport: 0, magPinch: 0, boltPinch: 0, triggerPull: 0 };

  function makeRightPose(overrides) {
    return Object.assign({
      index: 0.44, middle: 0.90, ring: 0.93, pinky: 0.94, thumb: 0.68,
      indexRingHook: 0, indexPoint: 0, gunWrap: 0.90, hiltWrap: 0, shellPinch: 0,
      cClamp: 0, vertGrip: 0, angledGrip: 0, pistolSupport: 0, magPinch: 0, boltPinch: 0, triggerPull: 0
    }, overrides || {});
  }

  function makeLeftPose(overrides) {
    return Object.assign({
      index: 0.68, middle: 0.74, ring: 0.78, pinky: 0.76, thumb: 0.38,
      indexRingHook: 0, indexPoint: 0, gunWrap: 0.68, hiltWrap: 0, shellPinch: 0,
      cClamp: 0.88, vertGrip: 0, angledGrip: 0, pistolSupport: 0, magPinch: 0, boltPinch: 0, triggerPull: 0
    }, overrides || {});
  }

  const WEAPON_GRIP_SPECS = {
    rifle: {
      gripCenter: [0.0, -0.048, 0.052],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.012, -0.245],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.92 })
    },
    smg: {
      gripCenter: [0.0, -0.048, 0.046],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.030, -0.175],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.14, -0.42, 1.96],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.72, middle: 0.78, ring: 0.82, pinky: 0.80, thumb: 0.40, gunWrap: 0.74, cClamp: 0.85 })
    },
    shotgun: {
      gripCenter: [0.0, -0.046, 0.072],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.018, -0.295],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.48, 2.12],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.70, middle: 0.76, ring: 0.80, pinky: 0.78, thumb: 0.38, gunWrap: 0.72, cClamp: 0.82 })
    },
    awp: {
      gripCenter: [0.0, -0.048, 0.058],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.014, -0.280],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.48, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.66, middle: 0.72, ring: 0.76, pinky: 0.74, gunWrap: 0.66, cClamp: 0.78 })
    },
    deagle: {
      gripCenter: [0.0, -0.050, 0.030],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.015, -0.048, 0.022],
      leftPocket: [0.0, -0.027, -0.035],
      leftRelEuler: [0.06, -0.34, 1.48],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.78, middle: 0.86, ring: 0.90, pinky: 0.90, thumb: 0.42, gunWrap: 0.86, cClamp: 0, pistolSupport: 0.94 })
    },
    revolver: {
      gripCenter: [0.0, -0.050, 0.040],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.015, -0.048, 0.030],
      leftPocket: [0.0, -0.027, -0.035],
      leftRelEuler: [0.06, -0.34, 1.48],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.78, middle: 0.86, ring: 0.90, pinky: 0.90, thumb: 0.42, gunWrap: 0.86, cClamp: 0, pistolSupport: 0.94 })
    },
    pistol: {
      gripCenter: [0.0, -0.048, 0.036],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.014, -0.046, 0.028],
      leftPocket: [0.0, -0.027, -0.035],
      leftRelEuler: [0.06, -0.34, 1.48],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.78, middle: 0.86, ring: 0.90, pinky: 0.90, thumb: 0.42, gunWrap: 0.86, cClamp: 0, pistolSupport: 0.94 })
    },
    famas: {
      gripCenter: [0.0, -0.052, 0.032],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.008, -0.235],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.06],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.90 })
    },
    scar: {
      gripCenter: [0.0, -0.054, 0.052],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, 0.002, -0.245],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.92 })
    },
    honeybadger: {
      gripCenter: [0.0, -0.048, 0.052],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, 0.004, -0.240],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.06],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.94 })
    },
    mp7: {
      gripCenter: [0.0, -0.044, 0.032],
      rightPocket: [0.003, -0.027, -0.038],
      supportAnchor: [0.0, -0.034, -0.185],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.14, -0.40, 1.88],
      rightPose: makeRightPose({ gunWrap: 0.90 }),
      leftPose: makeLeftPose({ index: 0.74, middle: 0.80, ring: 0.84, pinky: 0.82, thumb: 0.42, gunWrap: 0.78, cClamp: 0.30, vertGrip: 0.68 })
    },
    sawedoff: {
      gripCenter: [0.0, -0.034, 0.118],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.004, -0.165],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.70, middle: 0.76, ring: 0.80, pinky: 0.78, thumb: 0.38, gunWrap: 0.72, cClamp: 0.76 })
    },
    leverslug: {
      gripCenter: [0.0, -0.022, 0.095],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.002, -0.255],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.48, 2.10],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.84 })
    },
    dmr: {
      gripCenter: [0.0, -0.048, 0.054],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, 0.002, -0.320],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.48, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.66, middle: 0.72, ring: 0.76, pinky: 0.74, gunWrap: 0.66, cClamp: 0.88 })
    },
    scout: {
      gripCenter: [0.0, -0.044, 0.056],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.006, -0.275],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.48, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.66, middle: 0.72, ring: 0.76, pinky: 0.74, gunWrap: 0.66, cClamp: 0.80 })
    },
    g18: {
      gripCenter: [0.0, -0.046, 0.028],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.014, -0.046, 0.024],
      leftPocket: [0.0, -0.027, -0.035],
      leftRelEuler: [0.06, -0.34, 1.48],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.78, middle: 0.86, ring: 0.90, pinky: 0.90, thumb: 0.42, gunWrap: 0.86, cClamp: 0, pistolSupport: 0.94 })
    },
    usps: {
      gripCenter: [0.0, -0.052, 0.048],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.014, -0.052, 0.044],
      leftPocket: [0.0, -0.027, -0.035],
      leftRelEuler: [0.06, -0.34, 1.48],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.78, middle: 0.86, ring: 0.90, pinky: 0.90, thumb: 0.42, gunWrap: 0.86, cClamp: 0, pistolSupport: 0.94 })
    },
    akimbo: {
      gripCenter: [0.0, -0.046, 0.026],
      rightPocket: [0.003, -0.027, -0.035],
      supportAnchor: [-0.27, -0.046, 0.026],
      leftPocket: [-0.003, -0.027, -0.035],
      leftRelEuler: [0.0, 0.0, 1.42],
      rightPose: makeRightPose({ middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.44, middle: 0.92, ring: 0.95, pinky: 0.95, thumb: 0.64, gunWrap: 0.92, cClamp: 0 })
    },
    katana: {
      gripCenter: [0.0, 0.0, 0.062],
      socketRotX: 1.40,
      rightPocket: [0.002, -0.024, -0.036],
      supportAnchor: [0.0, 0.0, 0.176],
      leftPocket: [-0.002, -0.024, -0.036],
      leftRelEuler: [-1.42, 1.48, 0.10],
      rightPose: makeRightPose({ index: 0.95, middle: 0.96, ring: 0.97, pinky: 0.97, thumb: 0.82, gunWrap: 0, hiltWrap: 1.0 }),
      leftPose: makeLeftPose({ index: 0.95, middle: 0.96, ring: 0.97, pinky: 0.97, thumb: 0.80, gunWrap: 0, hiltWrap: 1.0, cClamp: 0 })
    },
    rpg: {
      gripCenter: [0.0, -0.040, 0.032],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.038, -0.220],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.10, -0.35, 1.80],
      rightPose: makeRightPose({ index: 0.48, middle: 0.92, ring: 0.94, pinky: 0.94, gunWrap: 0.90 }),
      leftPose: makeLeftPose({ index: 0.80, middle: 0.86, ring: 0.88, pinky: 0.88, thumb: 0.50, gunWrap: 0.84, cClamp: 0, vertGrip: 0.85 })
    },
    minigun: {
      gripCenter: [0.0, -0.048, 0.140],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [-0.074, -0.024, -0.155],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.18, -0.42, 1.92],
      rightPose: makeRightPose({ index: 0.60, middle: 0.92, ring: 0.94, pinky: 0.94, gunWrap: 0.92 }),
      leftPose: makeLeftPose({ index: 0.82, middle: 0.86, ring: 0.88, pinky: 0.88, thumb: 0.52, gunWrap: 0.88, cClamp: 0 })
    },
    railcannon: {
      gripCenter: [0.0, -0.048, 0.050],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.006, -0.280],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.16, -0.46, 2.08],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ cClamp: 0.88 })
    },
    grenadelauncher: {
      gripCenter: [0.0, -0.048, 0.055],
      rightPocket: [0.003, -0.027, -0.040],
      supportAnchor: [0.0, -0.040, -0.300],
      leftPocket: [0.002, -0.024, -0.032],
      leftRelEuler: [0.12, -0.38, 1.85],
      rightPose: makeRightPose(),
      leftPose: makeLeftPose({ index: 0.76, middle: 0.82, ring: 0.84, pinky: 0.84, thumb: 0.46, gunWrap: 0.80, cClamp: 0, vertGrip: 0.82 })
    }
  };

  function createWeaponAnimOut() {
    return {
      rx: 0, ry: 0, rz: 0,
      rRotX: 0, rRotY: 0, rRotZ: 0,
      wPosX: 0, wPosY: 0, wPosZ: 0,
      wRotX: 0, wRotY: 0, wRotZ: 0,
      spinAngle: 0,
      leftLock: 1,
      leftUseRawReload: false,
      leftTargetMode: 'forend',
      leftTargetBlend: 0,
      leftAnchorOffX: 0, leftAnchorOffY: 0, leftAnchorOffZ: 0,
      leftRelOffX: 0, leftRelOffY: 0, leftRelOffZ: 0,
      leftFreeX: -0.24, leftFreeY: -0.28, leftFreeZ: -0.34,
      leftFreeRotX: 0.18, leftFreeRotY: -0.42, leftFreeRotZ: 0.24,
      boltLift: 0, boltPull: 0,
      pumpPull: 0,
      leverAngle: 0,
      lifterPush: 0,
      showReloadShells: false,
      showReloadSingleShell: false,
      showReloadBullet: false,
      showReloadSpeedloader: false,
      craneOpen: 0,
      cylinderSpin: 0,
      ejectorPush: 0,
      latchSlide: 0,
      triggerPull: 0,
      ammoVisibleCount: -1,
      cylinderIndex: 0,
      liveAmmo: -1,
      magSize: -1,
      hasChamberedRound: true,
      hasMagAmmo: true,
      slideBack: 0, hammerBack: 0,
      magDropY: 0, magTiltX: 0,
      breechAngle: 0, breechShellMode: 'seated', breechShellEject: 0, breechShellInsert0: 1, breechShellInsert1: 1,
      akimboTossT: 0, akimboHide: false, akimboSpin: 0,
      rPose: makeRightPose(),
      lPose: makeLeftPose()
    };
  }

  function weaponInspectDuration(wt, tier, layer) {
    const l = layer || (tier === 'mythic' ? 'mythic' : tier === 'uncommon' ? 'signature' : 'showcase');
    if (l === 'mythic') return wt === 'revolver' ? 3.65 : 2.95;
    if (l === 'easter') return 2.55;
    if (l === 'showcase') return wt === 'katana' ? 2.65 : 2.25;
    if (l === 'group') {
      if (wt === 'katana') return 2.75;
      if (wt === 'rifle' || wt === 'famas' || wt === 'scar' || wt === 'honeybadger' || wt === 'smg' || wt === 'mp7' || wt === 'pistol' || wt === 'usps' || wt === 'g18' || wt === 'deagle') return 3.15;
      return 2.65;
    }
    // Signature per-weapon tricks
    if (wt === 'katana') return 3.05;
    if (wt === 'revolver') return 2.75;
    if (wt === 'deagle' || wt === 'akimbo') return 2.55;
    if (wt === 'awp' || wt === 'leverslug') return 2.70;
    return 2.60;
  }

  // Exact inverse-compensated right-hand shift for AWP right-side bolt cycling so rifle stays braced in left hand
  function applyAwpRightHandBoltCycle(out, spec, handOff, boltLift, boltPull) {
    if (handOff <= 0.0001 && boltLift <= 0.0001 && boltPull <= 0.0001) return;
    const dx = handOff * 0.032 + boltLift * 0.006;
    const dy = handOff * 0.032 + boltLift * 0.012;
    const dz = -handOff * 0.014 + boltPull * 0.056;
    const cosC = Math.cos(-RIGHT_HAND_GRIP_ROLL);
    const sinC = Math.sin(-RIGHT_HAND_GRIP_ROLL);

    out.rx += dx;
    out.ry += dy;
    out.rz += dz;
    // Counter-translate weapon inside rightHandPivot so the AWP stays steady in the left support hand
    out.wPosX -= (dx * cosC - dy * sinC);
    out.wPosY -= (dx * sinC + dy * cosC);
    out.wPosZ -= dz;
    // Subtle physical bolt-impulse roll & right-hand bolt-knob pinch
    out.rRotZ -= boltPull * 0.06;
    out.boltLift = Math.max(out.boltLift, boltLift);
    out.boltPull = Math.max(out.boltPull, boltPull * 0.058);

    out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.74, handOff);
    out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.56, handOff);
    out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.42, handOff);
    out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.36, handOff);
    out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.76, handOff);
  }

  // Exact inverse-compensated right-hand shift for V-47 right-side AK charging handle rack
  // so the left hand braces the handguard steadily and the right wrist stays cleanly below the chamber sightline!
  function applyV47RightHandRack(out, spec, handOff, rackPull) {
    if (handOff <= 0.0001 && rackPull <= 0.0001) return;
    const dx = handOff * 0.026;
    const dy = handOff * 0.024;
    const dz = -handOff * 0.042 + rackPull * 0.058;
    const cosC = Math.cos(-RIGHT_HAND_GRIP_ROLL);
    const sinC = Math.sin(-RIGHT_HAND_GRIP_ROLL);

    out.rx += dx;
    out.ry += dy;
    out.rz += dz;
    // Counter-translate V-47 inside rightHandPivot so the rifle stays braced steady in the left hand
    out.wPosX -= (dx * cosC - dy * sinC);
    out.wPosY -= (dx * sinC + dy * cosC);
    out.wPosZ -= dz;
    out.rRotZ -= rackPull * 0.05;
    out.boltPull = Math.max(out.boltPull, rackPull * 0.058);

    // Hooked index/middle fingers pulling the upturned AK charging handle straight back
    out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.84, handOff);
    out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.68, handOff);
    out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.48, handOff);
    out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.40, handOff);
    out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.62, handOff);
  }

  // Authentic & playful weapon-specific reloads: R-88 empty speedloader vs partial shells,
  // interruptible M870 & LV-45 shell-by-shell loading, F-33 rear bullpup swap, Akimbo throw & spin-draw,
  // DB-12 break-action hinge, and tactical vs empty reloads with bolt/slide racks!
  function evaluateWeaponReloadAndAction(wt, state, out, playAudio) {
    const spec = WEAPON_GRIP_SPECS[wt] || WEAPON_GRIP_SPECS.rifle;
    out.leftUseRawReload = false;
    out.pumpPull = 0;
    out.leverAngle = 0;
    out.lifterPush = 0;
    out.showReloadShells = false;
    out.showReloadSingleShell = false;
    out.showReloadBullet = false;
    out.showReloadSpeedloader = false;
    out.akimboSpin = 0;

    // -1) Primary Ronin Katana combat choreography: authentic vertical two-handed Chudan guard, fluid 3-hit slash combo, dash-lunge & deflect!
    if (wt === 'katana') {
      const inspectW = state.inspectT < 1 ? bell(state.inspectT, 0.0, 1.0) : 0;
      const idleW = 1 - inspectW;
      // Classic Samurai Chudan-no-Kamae guard: both hands on vertical tsuka on right, curved blade rising diagonally forward-up
      out.rx += 0.018 * idleW;
      out.ry += -0.012 * idleW;
      out.rz += -0.036 * idleW;
      out.rRotX += -0.34 * idleW;
      out.rRotY += 0.18 * idleW;
      out.rRotZ += 0.22 * idleW;

      const slashT = Number.isFinite(state.katanaSlashT) ? state.katanaSlashT : 1;
      const combo = Number.isFinite(state.katanaSlashCombo) ? (state.katanaSlashCombo % 3) : 0;
      if (slashT < 1) {
        const wind = smoothstep(0.0, 0.22, slashT) * (1 - smoothstep(0.22, 0.44, slashT));
        const strike = smoothstep(0.16, 0.48, slashT) * (1 - smoothstep(0.56, 1.0, slashT));
        const follow = smoothstep(0.44, 0.72, slashT) * (1 - smoothstep(0.76, 1.0, slashT));
        if (combo === 0) {
          // Kesa-giri: diagonal right-to-left cleave sweeping visibly across center with both forearms staying low
          out.rx += 0.085 * wind - 0.22 * strike;
          out.ry += 0.065 * wind + 0.025 * strike;
          out.rz += -0.025 * wind - 0.095 * strike;
          out.rRotX += 0.14 * wind - 0.12 * strike;
          out.rRotY += -0.18 * wind + 0.42 * strike + 0.10 * follow;
          out.rRotZ += -0.28 * wind + 1.12 * strike + 0.14 * follow;
        } else if (combo === 1) {
          // Gyaku-kesa: rising left-to-right slash across the front
          out.rx += -0.20 * wind + 0.12 * strike;
          out.ry += -0.035 * wind + 0.075 * strike;
          out.rz += -0.030 * wind - 0.090 * strike;
          out.rRotX += -0.14 * wind + 0.18 * strike;
          out.rRotY += 0.36 * wind - 0.42 * strike;
          out.rRotZ += 1.05 * wind - 0.88 * strike;
        } else {
          // Horizontal torso cleave
          out.rx += 0.10 * wind - 0.24 * strike;
          out.ry += 0.045 * strike;
          out.rz += -0.030 * wind - 0.105 * strike;
          out.rRotX += 0.06 * wind - 0.08 * strike;
          out.rRotY += -0.22 * wind + 0.58 * strike;
          out.rRotZ += -0.20 * wind + 1.24 * strike;
        }
      }

      const dashT = Number.isFinite(state.katanaDashT) ? state.katanaDashT : 1;
      if (dashT < 1) {
        const thrust = smoothstep(0.0, 0.26, dashT) * (1 - smoothstep(0.54, 1.0, dashT));
        out.rx += -0.11 * thrust;
        out.ry += 0.012 * thrust;
        out.rz += -0.165 * thrust;
        out.rRotX += -0.58 * thrust;
        out.rRotY += 0.22 * thrust;
        out.rRotZ += 0.82 * thrust;
      }

      const defP = Number.isFinite(state.katanaDeflectProgress) ? state.katanaDeflectProgress : 0;
      if (defP > 0.001) {
        const dp = smoothstep(0, 1, defP);
        // Diagonal horizontal cross-guard blocking bullets across center-front
        out.rx = THREE.MathUtils.lerp(out.rx, -0.092, dp);
        out.ry = THREE.MathUtils.lerp(out.ry, 0.048, dp);
        out.rz = THREE.MathUtils.lerp(out.rz, -0.068, dp);
        out.rRotX = THREE.MathUtils.lerp(out.rRotX, -0.12, dp);
        out.rRotY = THREE.MathUtils.lerp(out.rRotY, 0.24, dp);
        out.rRotZ = THREE.MathUtils.lerp(out.rRotZ, 0.96, dp);
      }
      return;
    }

    // 0) R-88 Revolver: draw twirl, double-action charge, Fan-the-Hammer, EMPTY 6-ROUND SPEEDLOADER SLAM & PARTIAL SHELL-BY-SHELL RELOAD!
    if (wt === 'revolver') {
      out.ammoVisibleCount = Number.isFinite(state.revolverAmmo) ? state.revolverAmmo : 6;
      out.cylinderIndex = Number.isFinite(state.revolverCylinderIndex) ? state.revolverCylinderIndex : 0;

      // 0a) CS-Style Draw Forward Trigger-Finger Twirl
      if (state.drawT < 1) {
        const dtNorm = state.drawT;
        const spinPhase = smoothstep(0.06, 0.78, dtNorm);
        const openGrip = smoothstep(0.0, 0.14, dtNorm) * (1 - smoothstep(0.68, 0.84, dtNorm));
        const catchSnap = bell(dtNorm, 0.72, 0.96);
        const dropLeft = 1 - smoothstep(0.64, 0.94, dtNorm);

        out.leftLock = Math.min(out.leftLock, 1 - dropLeft);
        out.leftFreeX = -0.26; out.leftFreeY = -0.34; out.leftFreeZ = -0.34;
        out.spinAngle += (1 - spinPhase) * Math.PI * 2;
        out.ry += catchSnap * 0.015;
        out.rRotX += -catchSnap * 0.14;
        out.rRotY += openGrip * 0.24;
        out.rRotZ += openGrip * 0.16;

        out.rPose.indexRingHook = Math.max(out.rPose.indexRingHook, openGrip * 0.95);
        out.rPose.index = THREE.MathUtils.lerp(out.rPose.index, 0.56, openGrip);
        out.rPose.middle = THREE.MathUtils.lerp(out.rPose.middle, 0.14, openGrip);
        out.rPose.ring = THREE.MathUtils.lerp(out.rPose.ring, 0.16, openGrip);
        out.rPose.pinky = THREE.MathUtils.lerp(out.rPose.pinky, 0.20, openGrip);
        out.rPose.thumb = THREE.MathUtils.lerp(out.rPose.thumb, 0.18, openGrip);

        if (playAudio && dtNorm > 0.74 && !(state.drawCueMask & 1)) {
          state.drawCueMask |= 1;
          CaseAudio.balisongClack(1.04);
        }
      }

      // 0b) 0.20s Double-Action Trigger Charge
      const ch = Math.max(0, Math.min(1, Number(state.revolverCharge) || 0));
      if (ch > 0.002) {
        const chEase = smoothstep(0, 1, ch);
        out.hammerBack = Math.max(out.hammerBack, chEase * 0.94);
        out.triggerPull = Math.max(out.triggerPull, chEase);
        out.cylinderSpin += chEase * (Math.PI / 3);
        const tremor = Math.sin(performance.now() * 0.092) * 0.00085 * chEase;
        out.rx += tremor;
        out.ry += tremor * 0.7 - chEase * 0.004;
        out.rz += -chEase * 0.012;
        out.rRotX += chEase * 0.028;
        out.rPose.index = THREE.MathUtils.lerp(out.rPose.index, 0.86, chEase);
      }

      // 0c) Fan-the-Hammer palm-slap
      if (state.fanT < 1) {
        const ft = state.fanT;
        const env = bell(ft, 0.0, 1.0);
        const slapSweep = smoothstep(0.06, 0.42, ft) * (1 - smoothstep(0.56, 0.98, ft));
        const slapArc = Math.sin(ft * Math.PI);
        out.rRotZ += env * 0.26;
        out.rRotY += env * 0.15;
        out.rRotX += env * 0.06;
        out.leftAnchorOffX += slapSweep * (0.018 + (ft - 0.35) * 0.09);
        out.leftAnchorOffY += slapSweep * (0.105 + slapArc * 0.028);
        out.leftAnchorOffZ += slapSweep * (-0.012);
        out.leftRelOffX += slapSweep * -0.45;
        out.leftRelOffY += slapSweep * 0.55;
        out.leftRelOffZ += slapSweep * -0.95;
        out.lPose.index = THREE.MathUtils.lerp(out.lPose.index, 0.14, slapSweep);
        out.lPose.middle = THREE.MathUtils.lerp(out.lPose.middle, 0.14, slapSweep);
        out.lPose.ring = THREE.MathUtils.lerp(out.lPose.ring, 0.18, slapSweep);
        out.lPose.pinky = THREE.MathUtils.lerp(out.lPose.pinky, 0.22, slapSweep);
        out.lPose.thumb = THREE.MathUtils.lerp(out.lPose.thumb, 0.20, slapSweep);
      }

      // 0d) EMPTY CYLINDER SPEEDLOADER SLAM (when cylinder was 0/6!)
      if (state.reloadT < 1 && state.reloadVariant === 'speedloader') {
        const t = state.reloadT;
        out.leftUseRawReload = true;
        const openEnv = smoothstep(0.04, 0.18, t) * (1 - smoothstep(0.76, 0.90, t));
        const dumpTilt = bell(t, 0.16, 0.38);
        const slamBump = bell(t, 0.52, 0.68);
        const whipSnap = bell(t, 0.78, 0.94);

        out.rx += -0.036 * openEnv + whipSnap * 0.026;
        out.ry += 0.038 * openEnv - slamBump * 0.012;
        out.rz += 0.018 * openEnv + slamBump * 0.014;
        out.rRotX += 0.18 * openEnv + dumpTilt * 0.42 - slamBump * 0.08;
        out.rRotY += 0.40 * openEnv - whipSnap * 0.28;
        out.rRotZ += 0.52 * openEnv - whipSnap * 0.60;

        out.latchSlide = bell(t, 0.02, 0.14);
        out.craneOpen = smoothstep(0.06, 0.18, t) * (1 - smoothstep(0.76, 0.87, t));
        out.ejectorPush = bell(t, 0.18, 0.36);
        out.cylinderSpin += smoothstep(0.56, 0.72, t) * (Math.PI * 0.66);
        // Once the 6-round speedloader seats at t >= 0.58, all 6 fresh brass rounds appear instantly!
        out.ammoVisibleCount = t < 0.58 ? 0 : 6;
        out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.34, out.latchSlide);

        // Left hand dives to belt pouch, sweeps UP with the 6-round speedloader, slams it straight into the open cylinder, twists & drops it!
        const offGrip = smoothstep(0.08, 0.22, t) * (1 - smoothstep(0.74, 0.94, t));
        const sweepUp = smoothstep(0.32, 0.54, t) * (1 - smoothstep(0.66, 0.78, t));
        const twistDrop = bell(t, 0.62, 0.76);
        out.leftAnchorOffX += offGrip * THREE.MathUtils.lerp(-0.072, -0.044, sweepUp);
        out.leftAnchorOffY += offGrip * THREE.MathUtils.lerp(-0.155, 0.072 - twistDrop * 0.04, sweepUp);
        out.leftAnchorOffZ += offGrip * THREE.MathUtils.lerp(-0.024, -0.040 - slamBump * 0.018, sweepUp);
        out.leftRelOffX += offGrip * THREE.MathUtils.lerp(-0.24, 0.18, sweepUp);
        out.leftRelOffY += offGrip * THREE.MathUtils.lerp(0.22, 0.42, sweepUp);
        out.leftRelOffZ += offGrip * THREE.MathUtils.lerp(-0.34, -0.16 + twistDrop * 0.65, sweepUp);

        out.showReloadSpeedloader = t > 0.26 && t < 0.72;
        out.lPose.shellPinch = sweepUp * 0.92;
        out.lPose.index = THREE.MathUtils.lerp(spec.leftPose.index, 0.44, offGrip);
        out.lPose.middle = THREE.MathUtils.lerp(spec.leftPose.middle, 0.58, offGrip);
        out.lPose.thumb = THREE.MathUtils.lerp(spec.leftPose.thumb, 0.74, offGrip);

        if (playAudio) {
          if (t > 0.08 && !(state.reloadCueMask & 1)) {
            state.reloadCueMask |= 1;
            WeaponAudio.revolverCraneOpen();
          }
          if (t > 0.20 && !(state.reloadCueMask & 2)) {
            state.reloadCueMask |= 2;
            WeaponAudio.revolverEjectorDump();
          }
          if (t > 0.56 && !(state.reloadCueMask & 4)) {
            state.reloadCueMask |= 4;
            WeaponAudio.shellInsert();
            CaseAudio.balisongClack(1.12);
          }
          if (t > 0.80 && !(state.reloadCueMask & 8)) {
            state.reloadCueMask |= 8;
            WeaponAudio.revolverCraneClose();
          }
        }
        return;
      }

      // 0e) PARTIAL CYLINDER INTERRUPTIBLE SHELL-BY-SHELL RELOAD ('open' -> 'insert' x N -> 'close')
      const rPhase = state.revolverReloadPhase || 'none';
      if (rPhase !== 'none') {
        const p = Math.max(0, Math.min(1, Number(state.revolverReloadPhaseProgress) || 0));
        out.leftUseRawReload = true;

        if (rPhase === 'open') {
          const lift = smoothstep(0.0, 0.45, p);
          const dumpTilt = bell(p, 0.44, 0.94);
          out.rx += -lift * 0.036;
          out.ry += lift * 0.038;
          out.rz += lift * 0.016;
          out.rRotX += lift * 0.18 + dumpTilt * 0.34;
          out.rRotY += lift * 0.38;
          out.rRotZ += lift * 0.50;
          out.latchSlide = bell(p, 0.04, 0.36);
          out.craneOpen = smoothstep(0.14, 0.66, p);
          out.ejectorPush = bell(p, 0.46, 0.90);
          out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.34, bell(p, 0.04, 0.38));

          const toPouch = smoothstep(0.18, 0.85, p);
          out.leftAnchorOffX += -toPouch * 0.065;
          out.leftAnchorOffY += -toPouch * 0.145;
          out.leftAnchorOffZ += -toPouch * 0.025;
          out.leftRelOffX += -toPouch * 0.25;
          out.leftRelOffY += toPouch * 0.22;
          out.leftRelOffZ += -toPouch * 0.35;
          return;
        }

        if (rPhase === 'insert') {
          const feed = bell(p, 0.14, 0.82);
          const seatBump = bell(p, 0.58, 0.86);
          out.rx += -0.036;
          out.ry += 0.038 - seatBump * 0.008;
          out.rz += 0.016 + seatBump * 0.009;
          out.rRotX += 0.18 - seatBump * 0.04;
          out.rRotY += 0.38;
          out.rRotZ += 0.50 + seatBump * 0.03;
          out.craneOpen = 1.0;
          out.cylinderSpin += smoothstep(0.60, 0.96, p) * (Math.PI / 3);

          out.leftAnchorOffX += THREE.MathUtils.lerp(-0.068, -0.042, feed);
          out.leftAnchorOffY += THREE.MathUtils.lerp(-0.145, 0.068, feed);
          out.leftAnchorOffZ += THREE.MathUtils.lerp(-0.020, -0.036 - seatBump * 0.014, feed);
          out.leftRelOffX += THREE.MathUtils.lerp(-0.24, 0.16, feed);
          out.leftRelOffY += THREE.MathUtils.lerp(0.22, 0.38, feed);
          out.leftRelOffZ += THREE.MathUtils.lerp(-0.32, -0.18, feed);

          out.showReloadBullet = p > 0.08 && p < 0.72;
          out.lPose.shellPinch = 0.88;
          out.lPose.index = 0.42; out.lPose.middle = 0.62; out.lPose.ring = 0.76; out.lPose.pinky = 0.84; out.lPose.thumb = 0.66;
          return;
        }

        if (rPhase === 'close') {
          const holdOut = 1 - smoothstep(0.0, 0.58, p);
          const whipSnap = bell(p, 0.18, 0.66);
          const settle = 1 - smoothstep(0.45, 1.0, p);
          out.rx += -0.036 * settle + whipSnap * 0.024;
          out.ry += 0.038 * settle;
          out.rz += 0.016 * settle;
          out.rRotX += 0.18 * settle;
          out.rRotY += 0.38 * settle - whipSnap * 0.24;
          out.rRotZ += 0.50 * holdOut - whipSnap * 0.56;
          out.craneOpen = 1 - smoothstep(0.08, 0.56, p);

          const backW = 1 - smoothstep(0.32, 0.94, p);
          out.leftAnchorOffX += -0.060 * backW;
          out.leftAnchorOffY += -0.120 * backW;
          out.leftAnchorOffZ += -0.018 * backW;
          return;
        }
      }
      return;
    }

    // 0.5) M870 SHOTGUN & LV-45 LEVER-ACTION INTERRUPTIBLE SHELL-BY-SHELL TUBE LOADING ('open' -> 'insert' x N -> 'close')
    const sPhase = (wt === 'shotgun' || wt === 'leverslug') ? (state.shellReloadPhase || 'none') : 'none';
    if (sPhase !== 'none') {
      const p = Math.max(0, Math.min(1, Number(state.shellReloadPhaseProgress) || 0));
      const isLever = wt === 'leverslug';
      out.leftUseRawReload = true;

      if (sPhase === 'open') {
        const cant = smoothstep(0.0, 0.72, p);
        out.rx -= cant * 0.044;
        out.ry += cant * 0.032;
        out.rz += cant * 0.014;
        out.rRotX += cant * (isLever ? 0.18 : 0.22);
        out.rRotY -= cant * (isLever ? 0.26 : 0.20);
        out.rRotZ += cant * (isLever ? -0.52 : 0.72); // M870 exposes bottom gate; LV-45 tilts to expose right/side loading gate!
        const reach = smoothstep(0.18, 0.90, p);
        out.leftAnchorOffX += reach * (isLever ? 0.036 : -0.012);
        out.leftAnchorOffY += reach * -0.115;
        out.leftAnchorOffZ += reach * (isLever ? 0.185 : 0.232);
        out.leftRelOffX += reach * -0.32;
        out.leftRelOffY += reach * 0.28;
        out.leftRelOffZ += reach * -0.42;
        out.lPose.shellPinch = reach * 0.65;
        return;
      }

      if (sPhase === 'insert') {
        const push = bell(p, 0.16, 0.84);
        const seatBump = bell(p, 0.52, 0.82);
        out.rx -= 0.044;
        out.ry += 0.032 + seatBump * 0.008;
        out.rz += 0.014 - seatBump * 0.010;
        out.rRotX += (isLever ? 0.18 : 0.22) + seatBump * 0.04;
        out.rRotY -= (isLever ? 0.26 : 0.20);
        out.rRotZ += (isLever ? -0.52 : 0.72);

        out.leftAnchorOffX += isLever ? (0.036 - push * 0.018) : -0.010;
        out.leftAnchorOffY += THREE.MathUtils.lerp(-0.115, isLever ? -0.012 : -0.022, push);
        out.leftAnchorOffZ += (isLever ? 0.185 : 0.232) - seatBump * 0.012;
        out.leftRelOffX += -0.32 + push * 0.22;
        out.leftRelOffY += 0.28;
        out.leftRelOffZ += -0.42 + push * 0.16;

        out.showReloadSingleShell = p > 0.08 && p < 0.70;
        out.lifterPush = push * 0.009;
        out.lPose.shellPinch = 0.90;
        out.lPose.index = 0.44; out.lPose.middle = 0.54; out.lPose.ring = 0.64; out.lPose.pinky = 0.70; out.lPose.thumb = 0.76;
        return;
      }

      if (sPhase === 'close') {
        const hold = 1 - smoothstep(0.0, 0.45, p);
        const backL = 1 - smoothstep(0.0, 0.36, p);
        out.rx -= 0.044 * hold;
        out.ry += 0.032 * hold;
        out.rz += 0.014 * hold;
        out.rRotX += (isLever ? 0.18 : 0.22) * hold;
        out.rRotY -= (isLever ? 0.26 : 0.20) * hold;
        out.rRotZ += (isLever ? -0.52 : 0.72) * hold;

        out.leftAnchorOffX += (isLever ? 0.036 : -0.010) * backL;
        out.leftAnchorOffY += -0.105 * backL;
        out.leftAnchorOffZ += (isLever ? 0.185 : 0.232) * backL;
        out.leftRelOffX += -0.30 * backL;
        out.leftRelOffY += 0.26 * backL;
        out.leftRelOffZ += -0.38 * backL;

        // Crisp pump rack (M870) or Terminator lever flick (LV-45) at the end of close!
        const actionArc = bell(p, 0.34, 0.94);
        if (isLever) {
          out.leverAngle = actionArc * 0.98;
          out.rRotX += actionArc * 0.14;
          out.rRotZ -= actionArc * 0.10;
        } else {
          out.pumpPull = actionArc * 0.088;
          out.rRotX += actionArc * 0.06;
          out.rRotZ -= actionArc * 0.08;
        }
        return;
      }
    }

    // 1) Post-shot mechanical actions (AWP & Scout bolt cycle, M870 pump rack, LV-45 lever action!)
    if (state.boltT < 1 && state.reloadT >= 1) {
      const bt = state.boltT;
      if (wt === 'awp' || wt === 'scout') {
        const handOff = smoothstep(0.05, 0.20, bt) * (1 - smoothstep(0.78, 0.96, bt));
        const boltLift = smoothstep(0.14, 0.28, bt) * (1 - smoothstep(0.70, 0.84, bt));
        const boltPull = smoothstep(0.28, 0.48, bt) * (1 - smoothstep(0.54, 0.72, bt));
        applyAwpRightHandBoltCycle(out, spec, handOff, boltLift, boltPull);
        if (playAudio && bt > 0.24 && !(state.boltCueMask & 1)) {
          state.boltCueMask |= 1;
          WeaponAudio.boltRack();
        }
      } else if (wt === 'shotgun') {
        const pumpArc = bell(bt, 0.12, 0.88);
        out.pumpPull = pumpArc * 0.086;
        out.rRotX += pumpArc * 0.05;
        out.rRotZ -= pumpArc * 0.06;
        if (playAudio && bt > 0.18 && !(state.boltCueMask & 1)) {
          state.boltCueMask |= 1;
          WeaponAudio.pumpRack();
        }
      } else if (wt === 'leverslug') {
        const levArc = bell(bt, 0.10, 0.88);
        out.leverAngle = levArc * 0.96;
        out.rRotX += levArc * 0.14;
        out.rRotZ -= levArc * 0.09;
        out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.52, levArc);
        out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.44, levArc);
        if (playAudio && bt > 0.18 && !(state.boltCueMask & 1)) {
          state.boltCueMask |= 1;
          WeaponAudio.pumpRack();
        }
      }
    }

    // 2) Full magazine / break-action / throw-and-draw reload choreography
    if (state.reloadT >= 1) return;
    const t = state.reloadT;
    const isTac = Boolean(state.reloadIsTactical);
    out.leftUseRawReload = true;

    if (wt === 'sawedoff') {
      // DB-12 BREAK-ACTION RELOAD: crack latch -> hinge barrels -> eject spent shells -> seat twin shells -> playful wrist-flick shut!
      const openEnv = smoothstep(0.05, 0.21, t) * (1 - smoothstep(0.76, 0.92, t));
      const snapFlick = bell(t, 0.76, 0.97);
      out.rx -= openEnv * 0.042;
      out.ry += openEnv * 0.028 - snapFlick * 0.015;
      out.rz += openEnv * 0.022;
      out.rRotX += -openEnv * 0.14 + snapFlick * 0.32;
      out.rRotY += openEnv * 0.16;
      out.rRotZ += openEnv * 0.28 - snapFlick * 0.16;

      out.breechAngle = -0.92 * smoothstep(0.10, 0.24, t) * (1 - smoothstep(0.76, 0.89, t));

      if (t < 0.18) {
        out.breechShellMode = 'seated';
        out.breechShellEject = 0; out.breechShellInsert0 = 1; out.breechShellInsert1 = 1;
      } else if (t < 0.44) {
        out.breechShellMode = 'eject';
        out.breechShellEject = smoothstep(0.18, 0.44, t);
      } else if (t < 0.52) {
        out.breechShellMode = 'hidden';
        out.breechShellEject = 1; out.breechShellInsert0 = 0; out.breechShellInsert1 = 0;
      } else if (t < 0.72) {
        out.breechShellMode = 'insert';
        out.breechShellEject = 0;
        out.breechShellInsert0 = smoothstep(0.52, 0.64, t);
        out.breechShellInsert1 = smoothstep(0.58, 0.70, t);
      } else {
        out.breechShellMode = 'seated';
        out.breechShellEject = 0; out.breechShellInsert0 = 1; out.breechShellInsert1 = 1;
      }

      out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.32, bell(t, 0.04, 0.20));

      const offForend = smoothstep(0.12, 0.26, t) * (1 - smoothstep(0.73, 0.85, t));
      const reachPouch = bell(t, 0.22, 0.48);
      const seatPush1 = bell(t, 0.48, 0.64);
      const seatPush2 = bell(t, 0.56, 0.72);
      const feedPeak = Math.max(seatPush1, seatPush2);

      out.leftAnchorOffX += offForend * (-0.016 + seatPush2 * 0.018);
      out.leftAnchorOffY += offForend * (-0.065 - reachPouch * 0.145 + feedPeak * 0.118);
      out.leftAnchorOffZ += offForend * (0.102 - feedPeak * 0.022);
      out.leftRelOffX += offForend * (-0.28 + feedPeak * 0.26);
      out.leftRelOffY += offForend * 0.30;
      out.leftRelOffZ += offForend * -0.42;

      out.showReloadShells = t > 0.34 && t < 0.56;
      out.lPose.shellPinch = offForend * 0.80;
      out.lPose.index = THREE.MathUtils.lerp(spec.leftPose.index, 0.46, offForend);
      out.lPose.middle = THREE.MathUtils.lerp(spec.leftPose.middle, 0.54, offForend);
      out.lPose.thumb = THREE.MathUtils.lerp(spec.leftPose.thumb, 0.74, offForend);

      if (playAudio) {
        if (t > 0.16 && !(state.reloadCueMask & 1)) { state.reloadCueMask |= 1; CaseAudio.balisongClack(0.86); }
        if (t > 0.45 && !(state.reloadCueMask & 2)) { state.reloadCueMask |= 2; WeaponAudio.shellInsert(); }
        if (t > 0.62 && !(state.reloadCueMask & 4)) { state.reloadCueMask |= 4; WeaponAudio.shellInsert(); }
        if (t > 0.82 && !(state.reloadCueMask & 8)) { state.reloadCueMask |= 8; WeaponAudio.pumpRack(); }
      }
      return;
    }

    if (wt === 'akimbo') {
      // DUAL AKIMBO REAPER-STYLE THROW-AND-SPIN-DRAW RELOAD!
      const tossFlick = bell(t, 0.0, 0.32);
      const dipEnv = smoothstep(0.24, 0.42, t) * (1 - smoothstep(0.54, 0.76, t));
      const drawPop = bell(t, 0.62, 0.96);
      const spinPhase = smoothstep(0.60, 0.92, t);

      out.akimboTossT = t < 0.36 ? smoothstep(0.05, 0.35, t) : 0;
      out.akimboHide = t >= 0.34 && t < 0.56;
      out.akimboSpin = t >= 0.56 ? (1 - spinPhase) * Math.PI * 2 : 0;

      out.rx += tossFlick * 0.038;
      out.ry += tossFlick * 0.048 - dipEnv * 0.28 + drawPop * 0.026;
      out.rz += -tossFlick * 0.080 + dipEnv * 0.04;
      out.rRotX += tossFlick * 0.44 - dipEnv * 0.52 - drawPop * 0.16;
      out.rRotY += tossFlick * 0.16;
      out.rRotZ += tossFlick * 0.22 + drawPop * 0.20;

      const releaseOpen = smoothstep(0.08, 0.22, t) * (1 - smoothstep(0.46, 0.60, t));
      out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.14, releaseOpen);
      out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.18, releaseOpen);
      out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.22, releaseOpen);
      out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.26, releaseOpen);
      out.lPose.index = THREE.MathUtils.lerp(spec.leftPose.index, 0.14, releaseOpen);
      out.lPose.middle = THREE.MathUtils.lerp(spec.leftPose.middle, 0.18, releaseOpen);
      out.lPose.ring = THREE.MathUtils.lerp(spec.leftPose.ring, 0.22, releaseOpen);
      out.lPose.pinky = THREE.MathUtils.lerp(spec.leftPose.pinky, 0.26, releaseOpen);

      const leftFreeW = smoothstep(0.02, 0.12, t) * (1 - smoothstep(0.72, 0.92, t));
      out.leftLock = 1 - leftFreeW;
      out.leftFreeX = -0.145 - tossFlick * 0.038;
      out.leftFreeY = -0.145 + tossFlick * 0.048 - dipEnv * 0.30 + drawPop * 0.026;
      out.leftFreeZ = -0.320 - tossFlick * 0.080;
      out.leftFreeRotX = 0.04 + tossFlick * 0.44 - dipEnv * 0.52;
      out.leftFreeRotY = -0.05 - tossFlick * 0.16;
      out.leftFreeRotZ = 1.42 - tossFlick * 0.22;

      if (playAudio) {
        if (t > 0.08 && !(state.reloadCueMask & 1)) { state.reloadCueMask |= 1; CaseAudio.spinWhoosh(1.18); }
        if (t > 0.58 && !(state.reloadCueMask & 2)) { state.reloadCueMask |= 2; WeaponAudio.weaponDraw(); }
        if (t > 0.78 && !(state.reloadCueMask & 4)) { state.reloadCueMask |= 4; CaseAudio.balisongClack(1.10); }
      }
      return;
    }

    if (wt === 'shotgun') {
      // M870 Drum-Mag Reload (only runs when drum_mag attachment overrides shell-by-shell!)
      const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(0.58, 0.70, t));
      const magPull = bell(t, 0.12, 0.60);
      out.ry -= magEnv * 0.050;
      out.rRotX -= magEnv * 0.22;
      out.rRotY -= magEnv * 0.18;
      out.rRotZ += magEnv * 0.38;
      out.leftAnchorOffY += magEnv * (-0.080 - magPull * 0.095);
      out.leftAnchorOffZ += magEnv * 0.215;
      out.leftRelOffX -= magEnv * 0.28;
      out.leftRelOffZ -= magEnv * 0.32;
      out.magDropY = -magPull * 0.125;
      if (!isTac) {
        const rackArc = bell(t, 0.74, 0.96);
        out.pumpPull = rackArc * 0.088;
        out.rRotX += rackArc * 0.06;
        if (playAudio && t > 0.76 && !(state.reloadCueMask & 1)) { state.reloadCueMask |= 1; WeaponAudio.pumpRack(); }
      }
      return;
    }

    if (wt === 'famas') {
      // F-33 BULLPUP REAR MAGAZINE SWAP: Left hand reaches BEHIND the pistol grip to the rear bullpup magwell!
      // Empty reload adds a cheeky HK-style slap on the top carry-handle charging lever!
      const magEnd = isTac ? 0.88 : 0.62;
      const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(magEnd - 0.10, magEnd + 0.04, t));
      const magPull = bell(t, 0.12, magEnd - 0.04);
      const seatSlap = bell(t, magEnd - 0.14, magEnd);
      const slapEnv = isTac ? 0 : (smoothstep(0.66, 0.74, t) * (1 - smoothstep(0.88, 0.98, t)));
      const slapPull = isTac ? 0 : bell(t, 0.74, 0.90);

      out.rx -= magEnv * 0.025;
      out.ry -= magEnv * 0.036 - seatSlap * 0.014 - slapEnv * 0.018;
      out.rRotX -= magEnv * 0.16 - slapEnv * 0.08;
      out.rRotY -= magEnv * 0.24 - slapEnv * 0.18;
      out.rRotZ += magEnv * 0.42 + slapEnv * 0.32;

      // Relative to famas supportAnchor [0, -0.008, -0.235]: rear bullpup mag sits at z = +0.165 => deltaZ = +0.400!
      // Top carry-handle charging lever sits near [0, +0.092, -0.040] => deltaY = +0.100, deltaZ = +0.195!
      out.leftAnchorOffX += -magEnv * 0.026 - slapEnv * 0.022;
      out.leftAnchorOffY += magEnv * (-0.092 - magPull * 0.088) + slapEnv * 0.098;
      out.leftAnchorOffZ += magEnv * 0.390 + slapEnv * (0.185 + slapPull * 0.045);
      out.leftRelOffX += -magEnv * 0.28 + slapEnv * 0.24;
      out.leftRelOffY += magEnv * 0.22 + slapEnv * 0.22;
      out.leftRelOffZ += -magEnv * 0.40 - slapEnv * 0.30;

      out.magDropY = -magPull * 0.115;
      out.magTiltX = magPull * 0.16;
      out.boltPull = Math.max(out.boltPull, slapPull * 0.052);

      if (playAudio && !isTac && t > 0.75 && !(state.reloadCueMask & 1)) {
        state.reloadCueMask |= 1;
        WeaponAudio.boltRack();
      }
      return;
    }

    if (wt === 'awp' || wt === 'scout') {
      // AWP & SSG-08: Swap box magazine -> Tactical finishes crisp, Empty cycles right-hand bolt!
      const magEnd = isTac ? 0.88 : 0.64;
      const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(magEnd - 0.10, magEnd + 0.04, t));
      const magPull = bell(t, 0.12, magEnd - 0.05);
      const seatTap = isTac ? bell(t, 0.74, 0.90) : 0;
      out.ry -= magEnv * 0.045 - seatTap * 0.014;
      out.rRotX -= magEnv * 0.20;
      out.rRotY -= magEnv * 0.18;
      out.rRotZ += magEnv * 0.30;

      out.leftAnchorOffY += magEnv * (-0.065 - magPull * 0.095);
      out.leftAnchorOffZ += magEnv * 0.205;
      out.leftRelOffX -= magEnv * 0.28;
      out.leftRelOffY += magEnv * 0.18;
      out.leftRelOffZ -= magEnv * 0.30;
      out.magDropY = -magPull * 0.115;
      out.magTiltX = -magPull * 0.10;

      if (!isTac) {
        const handOff = smoothstep(0.68, 0.76, t) * (1 - smoothstep(0.90, 0.98, t));
        const boltLift = smoothstep(0.72, 0.79, t) * (1 - smoothstep(0.88, 0.94, t));
        const boltPull = smoothstep(0.78, 0.85, t) * (1 - smoothstep(0.86, 0.92, t));
        applyAwpRightHandBoltCycle(out, spec, handOff, boltLift, boltPull);
        if (playAudio && t > 0.74 && !(state.reloadCueMask & 1)) {
          state.reloadCueMask |= 1;
          WeaponAudio.boltRack();
        }
      }
      return;
    }

    if (wt === 'rifle' || wt === 'dmr') {
      // V-47 AK & MK-14 DMR: Rock-and-lock mag swap -> Tactical snaps back; Empty racks right-side charging handle!
      const magEnd = isTac ? 0.88 : 0.62;
      const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(magEnd - 0.10, magEnd + 0.04, t));
      const magPull = bell(t, 0.12, magEnd - 0.06);
      const seatBump = isTac ? bell(t, 0.74, 0.90) : 0;

      out.ry -= magEnv * 0.048 - seatBump * 0.015;
      out.rRotX -= magEnv * 0.22;
      out.rRotY -= magEnv * 0.18;
      out.rRotZ += magEnv * 0.34;

      out.leftAnchorOffX += -magEnv * 0.008;
      out.leftAnchorOffY += magEnv * (-0.075 - magPull * 0.085);
      out.leftAnchorOffZ += magEnv * (wt === 'dmr' ? 0.220 : 0.138);
      out.leftRelOffX -= magEnv * 0.24;
      out.leftRelOffY += magEnv * 0.16;
      out.leftRelOffZ -= magEnv * 0.32;

      out.magDropY = -magPull * 0.108;
      out.magTiltX = -magPull * (wt === 'rifle' ? 0.34 : 0.22);

      if (!isTac) {
        const handOff = smoothstep(0.67, 0.76, t) * (1 - smoothstep(0.89, 0.98, t));
        const rackPull = bell(t, 0.74, 0.91);
        applyV47RightHandRack(out, spec, handOff, rackPull);
        if (playAudio && t > 0.74 && !(state.reloadCueMask & 1)) {
          state.reloadCueMask |= 1;
          WeaponAudio.boltRack();
        }
      }
      return;
    }

    if (wt === 'smg' || wt === 'scar' || wt === 'honeybadger' || wt === 'mp7') {
      // VX-9, SC-20, HB-7, MP-7: Snappy mag swap -> Tactical palm-taps baseplate; Empty racks left-side/rear charging handle!
      const magEnd = isTac ? 0.88 : 0.64;
      const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(magEnd - 0.10, magEnd + 0.04, t));
      const magPull = bell(t, 0.12, magEnd - 0.06);
      const rackEnv = isTac ? 0 : (smoothstep(0.66, 0.74, t) * (1 - smoothstep(0.88, 0.98, t)));
      const rackPull = isTac ? 0 : bell(t, 0.73, 0.90);
      const tapPop = isTac ? bell(t, 0.74, 0.90) : 0;

      out.ry -= magEnv * 0.045 - rackEnv * 0.015 - tapPop * 0.014;
      out.rRotX -= magEnv * 0.20 - rackEnv * 0.08;
      out.rRotY -= magEnv * 0.16 - rackEnv * 0.16;
      out.rRotZ += magEnv * 0.28 + rackEnv * 0.26;

      const magOffZ = wt === 'mp7' ? 0.215 : (wt === 'smg' ? 0.042 : 0.155);
      const rackOffZ = wt === 'honeybadger' || wt === 'mp7' ? 0.210 : (wt === 'scar' ? 0.095 : 0.012);
      out.leftAnchorOffX += -rackEnv * 0.036;
      out.leftAnchorOffY += magEnv * (-0.072 - magPull * 0.088) + rackEnv * 0.054;
      out.leftAnchorOffZ += magEnv * magOffZ + rackEnv * (rackOffZ + rackPull * 0.048);
      out.leftRelOffX += -magEnv * 0.22 + rackEnv * 0.16;
      out.leftRelOffY += magEnv * 0.14 + rackEnv * 0.18;
      out.leftRelOffZ += -magEnv * 0.28 + rackEnv * 0.24;

      out.magDropY = -magPull * 0.112;
      out.magTiltX = magPull * (wt === 'smg' ? 0.14 : -0.10);
      out.boltPull = Math.max(out.boltPull, rackPull * 0.050);

      if (playAudio && !isTac && t > 0.74 && !(state.reloadCueMask & 1)) {
        state.reloadCueMask |= 1;
        WeaponAudio.boltRack();
      }
      return;
    }

    // PISTOLS (DEAGLE, USP-9, USP-S, G-18) & SCORESTREAK FALLBACKS:
    // Tactical swaps grip mag with crisp baseplate tap; Empty adds full left-hand overhand slide rack!
    const magEnd = isTac ? 0.88 : 0.64;
    const magEnv = smoothstep(0.0, 0.14, t) * (1 - smoothstep(magEnd - 0.10, magEnd + 0.04, t));
    const magPull = bell(t, 0.12, magEnd - 0.06);
    const rackEnv = isTac ? 0 : (smoothstep(0.66, 0.74, t) * (1 - smoothstep(0.88, 0.98, t)));
    const rackPull = isTac ? 0 : bell(t, 0.73, 0.90);
    const tapPop = isTac ? bell(t, 0.74, 0.90) : 0;

    out.ry -= magEnv * 0.040 - rackEnv * 0.022 - tapPop * 0.015;
    out.rRotX -= magEnv * 0.16 - rackEnv * 0.10 - tapPop * 0.06;
    out.rRotY -= magEnv * 0.14 - rackEnv * 0.24;
    out.rRotZ += magEnv * 0.34 + rackEnv * 0.28;

    out.leftAnchorOffX += -rackEnv * 0.022;
    out.leftAnchorOffY += magEnv * (-0.068 - magPull * 0.072) + rackEnv * 0.094;
    out.leftAnchorOffZ += magEnv * 0.022 + rackEnv * (-0.008 + rackPull * 0.038);
    out.leftRelOffX += -magEnv * 0.24 + rackEnv * 0.22;
    out.leftRelOffY += magEnv * 0.14 + rackEnv * 0.26;
    out.leftRelOffZ += -magEnv * 0.26 - rackEnv * 0.56;

    out.magDropY = -magPull * 0.098;
    out.magTiltX = -magPull * 0.10;
    out.slideBack = Math.max(out.slideBack, rackPull * 0.038);

    if (playAudio && !isTac && t > 0.73 && !(state.reloadCueMask & 1)) {
      state.reloadCueMask |= 1;
      WeaponAudio.boltRack();
    }
  }

  // Grounded MW19 Tactical + Human-Doable Rare Flourish Inspect Choreography:
  // - Zero levitating/floating rifles or snipers; every motion is physically doable by a human operator
  // - Live ammo-aware: recessed chambers show gleaming brass rounds (or dark empty chamber when dry)
  // - Camera-facing press-checks: negative rRotY (-0.54..-0.62) & positive rRotZ (+0.44..+0.56) roll the
  //   right-side (+X) recessed ejection port, sliding fluted bolt plate & brass round straight toward camera!
  // - Anchor-locked left hand via leftTargetMode ('forend' | 'mag' | 'bolt' | 'slide' | 'pump')
  function evaluateWeaponChoreography(wt, state, out, playAudio) {
    const spec = WEAPON_GRIP_SPECS[wt] || WEAPON_GRIP_SPECS.rifle;
    out.rx = 0; out.ry = 0; out.rz = 0;
    out.rRotX = 0; out.rRotY = 0; out.rRotZ = 0;
    out.wPosX = 0; out.wPosY = 0; out.wPosZ = 0;
    out.wRotX = 0; out.wRotY = 0; out.wRotZ = 0;
    out.spinAngle = 0;
    out.leftLock = 1;
    out.leftUseRawReload = false;
    out.leftTargetMode = 'forend';
    out.leftTargetBlend = 0;
    out.leftAnchorOffX = 0; out.leftAnchorOffY = 0; out.leftAnchorOffZ = 0;
    out.leftRelOffX = 0; out.leftRelOffY = 0; out.leftRelOffZ = 0;
    out.leftFreeX = -0.24; out.leftFreeY = -0.29; out.leftFreeZ = -0.34;
    out.leftFreeRotX = 0.22; out.leftFreeRotY = -0.42; out.leftFreeRotZ = 0.28;
    out.boltLift = 0; out.boltPull = 0;
    out.pumpPull = 0;
    out.leverAngle = 0;
    out.lifterPush = 0;
    out.showReloadShells = false;
    out.showReloadSingleShell = false;
    out.showReloadBullet = false;
    out.showReloadSpeedloader = false;
    out.craneOpen = 0;
    out.cylinderSpin = 0;
    out.ejectorPush = 0;
    out.latchSlide = 0;
    out.triggerPull = 0;
    out.ammoVisibleCount = -1;
    out.cylinderIndex = 0;
    out.slideBack = 0; out.hammerBack = 0;
    out.magDropY = 0; out.magTiltX = 0;
    out.breechAngle = 0; out.breechShellMode = 'seated'; out.breechShellEject = 0; out.breechShellInsert0 = 1; out.breechShellInsert1 = 1;
    out.akimboTossT = 0; out.akimboHide = false; out.akimboSpin = 0;

    const liveAmmo = Number.isFinite(state.liveAmmo) ? state.liveAmmo : -1;
    const magSize = Number.isFinite(state.magSize) ? state.magSize : -1;
    out.liveAmmo = liveAmmo;
    out.magSize = magSize;
    out.hasChamberedRound = liveAmmo < 0 ? true : liveAmmo > 0;
    out.hasMagAmmo = liveAmmo < 0 ? true : liveAmmo > 0;
    if (wt === 'revolver' && liveAmmo >= 0) {
      out.ammoVisibleCount = liveAmmo;
    }

    Object.assign(out.rPose, spec.rightPose);
    Object.assign(out.lPose, spec.leftPose);

    const t = state.inspectT;
    if (t >= 1) return;

    const isMythic = state.inspectTier === 'mythic' || state.inspectLayer === 'mythic';
    const layer = state.inspectLayer || (isMythic ? 'mythic' : state.inspectTier === 'uncommon' ? 'signature' : 'group');
    const isOneHandPistol = wt === 'deagle' || wt === 'pistol' || wt === 'usps' || wt === 'g18' || wt === 'revolver';

    // === RARE 1/100 MYTHIC HUMAN-DOABLE SHOWSTOPPERS (ZERO LEVITATING RIFLES!) ===
    if (layer === 'mythic') {
      if (wt === 'revolver') {
        // High Noon Showstopper: open cylinder spin -> crisp wrist snap-shut -> cowboy trigger-guard spin -> thumb hammer check!
        const env = bell(t, 0.0, 1.0);
        const dropLeft = smoothstep(0.0, 0.10, t) * (1 - smoothstep(0.88, 1.0, t));
        const flickHand = bell(t, 0.14, 0.30);
        out.leftLock = 1 - dropLeft * (1 - flickHand);
        out.leftFreeX = -0.26; out.leftFreeY = -0.35; out.leftFreeZ = -0.34;
        out.leftFreeRotX = 0.24; out.leftFreeRotY = -0.38; out.leftFreeRotZ = 0.32;
        if (flickHand > 0.01) {
          out.leftAnchorOffX = -0.032 * flickHand;
          out.leftAnchorOffY = 0.086 * flickHand;
          out.leftAnchorOffZ = -0.052 * flickHand;
          out.leftRelOffZ = -0.45 * flickHand;
        }
        const cylPhase = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.45, 0.54, t));
        const snapWhip = bell(t, 0.44, 0.58);
        const twirlEnv = smoothstep(0.54, 0.62, t) * (1 - smoothstep(0.84, 0.90, t));
        const catchBounce = bell(t, 0.84, 0.95);
        const hammerFlex = bell(t, 0.88, 0.99);
        out.craneOpen = smoothstep(0.08, 0.18, t) * (1 - smoothstep(0.44, 0.52, t));
        out.latchSlide = bell(t, 0.04, 0.16);
        out.cylinderSpin = smoothstep(0.18, 0.50, t) * Math.PI * 10;
        out.spinAngle = -smoothstep(0.55, 0.74, t) * Math.PI * 4 + smoothstep(0.74, 0.87, t) * Math.PI * 2;
        out.rx = -0.046 * env + snapWhip * 0.022;
        out.ry = 0.050 * env + catchBounce * 0.016;
        out.rz = 0.022 * env;
        out.rRotX = 0.16 * cylPhase + 0.14 * twirlEnv - catchBounce * 0.14;
        out.rRotY = 0.52 * cylPhase - snapWhip * 0.26 + 0.40 * twirlEnv;
        out.rRotZ = 0.44 * cylPhase - snapWhip * 0.54 + 0.16 * twirlEnv;
        out.hammerBack = hammerFlex * 0.78;
        out.rPose.indexRingHook = twirlEnv * 0.96;
        out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.56, twirlEnv);
        out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.14, twirlEnv);
        out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.16, twirlEnv);
        out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.20, twirlEnv);
        out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.18, Math.max(twirlEnv, hammerFlex * 0.6));
        if (playAudio) {
          if (t > 0.08 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.revolverCraneOpen(); }
          if (t > 0.20 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.revolverCylinderSpin(1.30); }
          if (t > 0.46 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; WeaponAudio.revolverCraneClose(); }
          if (t > 0.57 && !(state.inspectCueMask & 8)) { state.inspectCueMask |= 8; CaseAudio.spinWhoosh(1.24); }
          if (t > 0.86 && !(state.inspectCueMask & 16)) { state.inspectCueMask |= 16; CaseAudio.balisongClack(1.06); }
        }
        return;
      }

      if (isOneHandPistol || wt === 'akimbo') {
        // Trigger-Guard Virtuoso: slick human-doable spin -> crisp catch -> camera-facing slide press-check!
        const env = bell(t, 0.0, 1.0);
        const spinPhase = smoothstep(0.08, 0.46, t);
        const openGrip = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.42, 0.50, t));
        const catchPop = bell(t, 0.44, 0.58);
        const pressHold = smoothstep(0.56, 0.68, t) * (1 - smoothstep(0.86, 0.98, t));
        const pressSlide = bell(t, 0.64, 0.88);
        if (wt === 'akimbo') {
          out.rx = 0; out.ry = 0.044 * env + catchPop * 0.016; out.rz = 0.018 * env;
          out.rRotX = 0.14 * env - catchPop * 0.14;
          out.akimboSpin = -spinPhase * Math.PI * 4;
          out.rPose.indexRingHook = openGrip * 0.92;
          out.lPose.indexRingHook = openGrip * 0.92;
        } else {
          out.leftLock = 1 - smoothstep(0.02, 0.12, t) * (1 - smoothstep(0.50, 0.60, t));
          out.rx = -0.046 * env + 0.024 * pressHold;
          out.ry = 0.048 * env + catchPop * 0.016;
          out.rz = 0.020 * env;
          out.rRotX = 0.14 * env - catchPop * 0.14 + 0.08 * pressHold;
          out.rRotY = 0.42 * openGrip - 0.54 * pressHold;
          out.rRotZ = 0.18 * openGrip + 0.50 * pressHold;
          out.spinAngle = -spinPhase * Math.PI * 4;
          out.rPose.indexRingHook = openGrip * 0.94;
          out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.16, openGrip);
          out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.18, openGrip);
          out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.22, openGrip);
          out.leftTargetMode = 'slide';
          out.leftTargetBlend = pressSlide;
          out.slideBack = pressSlide * 0.024;
          out.lPose.boltPinch = pressSlide * 0.92;
        }
        if (playAudio) {
          if (t > 0.10 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.24); }
          if (t > 0.46 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.06); }
          if (t > 0.68 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(0.96); }
        }
        return;
      }

      // TIER-1 PRO SPEED CHECK (All Rifles, SMGs, Shotguns, Snipers, DMRs — 100% Human-Doable, Zero Levitation!):
      // Beat 1: Crisp left-hand mag pull-out brass check & confident slap re-seat
      // Beat 2: Smooth roll to camera-facing right-side chamber press-check showing gleaming brass (or dry empty chamber)
      // Beat 3: Clean left-side skin/StatTrak flourish sweep back to combat ready!
      const env = bell(t, 0.0, 1.0);
      const magHold = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.38, 0.46, t));
      const magPull = bell(t, 0.12, 0.38);
      const seatSlap = bell(t, 0.35, 0.44);
      const pressHold = smoothstep(0.44, 0.56, t) * (1 - smoothstep(0.76, 0.84, t));
      const boltCheck = bell(t, 0.54, 0.76);
      const sweepLeft = smoothstep(0.76, 0.86, t) * (1 - smoothstep(0.92, 1.0, t));

      out.rx = -0.040 * magHold - 0.018 * pressHold - 0.048 * sweepLeft;
      out.ry = 0.036 * env + seatSlap * 0.012 + 0.014 * pressHold;
      out.rz = 0.018 * env;
      out.rRotX = 0.14 * magHold + 0.08 * pressHold + 0.12 * sweepLeft;
      out.rRotY = 0.44 * magHold - 0.58 * pressHold + 0.68 * sweepLeft;
      out.rRotZ = 0.30 * magHold + 0.52 * pressHold + 0.34 * sweepLeft;

      if (wt === 'shotgun') {
        out.pumpPull = boltCheck * 0.050;
      } else if (wt === 'sawedoff') {
        out.breechAngle = -0.74 * pressHold;
      } else if (wt === 'leverslug') {
        out.leverAngle = boltCheck * 0.52;
      } else if (wt === 'awp' || wt === 'scout') {
        out.leftTargetMode = 'mag';
        out.leftTargetBlend = magHold;
        out.magDropY = -magPull * 0.072;
        out.lPose.magPinch = magHold * 0.90;
        const bLift = smoothstep(0.48, 0.56, t) * (1 - smoothstep(0.72, 0.80, t));
        applyAwpRightHandBoltCycle(out, spec, pressHold, bLift, boltCheck * 0.78);
      } else if (wt === 'rifle' || wt === 'dmr') {
        out.leftTargetMode = 'mag';
        out.leftTargetBlend = magHold;
        out.magDropY = -magPull * 0.078;
        out.magTiltX = -magPull * 0.24;
        out.lPose.magPinch = magHold * 0.92;
        applyV47RightHandRack(out, spec, pressHold, boltCheck * 0.62);
      } else {
        if (magHold > 0.01) {
          out.leftTargetMode = 'mag';
          out.leftTargetBlend = magHold;
          out.magDropY = -magPull * 0.074;
          out.lPose.magPinch = magHold * 0.92;
        } else if (pressHold > 0.01) {
          out.leftTargetMode = 'bolt';
          out.leftTargetBlend = pressHold;
          out.boltPull = boltCheck * 0.036;
          out.lPose.boltPinch = pressHold * 0.92;
        }
      }

      if (playAudio) {
        if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.86); }
        if (t > 0.37 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.12); }
        if (t > 0.56 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; WeaponAudio.boltRack(); }
      }
      return;
    }

    // === RARE ~1/25 POLISHED FLOURISH ('easter'): GROUNDED OPERATOR DRILL (ZERO FLOATING!) ===
    if (layer === 'easter') {
      const env = bell(t, 0.0, 1.0);
      const leftAdmire = smoothstep(0.06, 0.22, t) * (1 - smoothstep(0.38, 0.48, t));
      const rightCheck = smoothstep(0.44, 0.58, t) * (1 - smoothstep(0.82, 0.96, t));
      const actionPulse = bell(t, 0.52, 0.80);

      if (isOneHandPistol) {
        out.leftLock = 1 - smoothstep(0.02, 0.14, t) * (1 - smoothstep(0.50, 0.62, t));
        const spinPhase = smoothstep(0.10, 0.48, t);
        const catchPop = bell(t, 0.44, 0.58);
        out.rx = -0.044 * env + 0.022 * rightCheck;
        out.ry = 0.046 * env + catchPop * 0.015;
        out.rz = 0.020 * env;
        out.rRotX = 0.14 * env - catchPop * 0.14 + 0.08 * rightCheck;
        out.rRotY = 0.44 * leftAdmire - 0.54 * rightCheck;
        out.rRotZ = 0.22 * leftAdmire + 0.50 * rightCheck;
        out.spinAngle = -spinPhase * Math.PI * 2;
        out.rPose.indexRingHook = leftAdmire * 0.94;
        if (wt === 'revolver') {
          out.craneOpen = actionPulse * 0.88;
          out.cylinderSpin = actionPulse * Math.PI * 4;
        } else {
          out.leftTargetMode = 'slide';
          out.leftTargetBlend = rightCheck;
          out.slideBack = actionPulse * 0.022;
          out.lPose.boltPinch = rightCheck * 0.90;
        }
        if (playAudio) {
          if (t > 0.12 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.18); }
          if (t > 0.54 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.04); }
        }
        return;
      }

      // Grounded long-gun operator cadence: snappy left-flank sweep -> camera-facing chamber press-check!
      out.rx = -0.048 * leftAdmire - 0.020 * rightCheck;
      out.ry = 0.038 * env + 0.010 * rightCheck;
      out.rz = 0.018 * env;
      out.rRotX = 0.14 * leftAdmire + 0.09 * rightCheck;
      out.rRotY = 0.70 * leftAdmire - 0.58 * rightCheck;
      out.rRotZ = 0.34 * leftAdmire + 0.52 * rightCheck;
      if (wt === 'shotgun') {
        out.pumpPull = actionPulse * 0.048;
      } else if (wt === 'sawedoff') {
        out.breechAngle = -0.72 * rightCheck;
      } else if (wt === 'leverslug') {
        out.leverAngle = actionPulse * 0.50;
      } else if (wt === 'awp' || wt === 'scout') {
        const bLift = smoothstep(0.48, 0.56, t) * (1 - smoothstep(0.76, 0.86, t));
        applyAwpRightHandBoltCycle(out, spec, rightCheck, bLift, actionPulse * 0.72);
      } else if (wt === 'rifle' || wt === 'dmr') {
        applyV47RightHandRack(out, spec, rightCheck, actionPulse * 0.62);
      } else if (wt !== 'katana' && wt !== 'akimbo') {
        out.leftTargetMode = 'bolt';
        out.leftTargetBlend = rightCheck;
        out.boltPull = actionPulse * 0.034;
        out.lPose.boltPinch = rightCheck * 0.90;
      }
      if (playAudio) {
        if (t > 0.14 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(0.96); }
        if (t > 0.54 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.04); }
      }
      return;
    }

    // === LAYER 1: UNIVERSAL SHOWCASE (Smooth left-right skin, StatTrak & attachment admire!) ===
    if (layer === 'showcase') {
      const env = bell(t, 0.0, 1.0);
      const leftSide = smoothstep(0.0, 0.22, t) * (1 - smoothstep(0.46, 0.60, t));
      const rightSide = smoothstep(0.48, 0.66, t) * (1 - smoothstep(0.84, 1.0, t));
      if (wt === 'katana') {
        out.rx = -0.056 * env;
        out.ry = 0.046 * env;
        out.rz = -0.020 * env;
        out.rRotX = 0.20 * leftSide + 0.16 * rightSide;
        out.rRotY = 0.58 * leftSide - 0.52 * rightSide;
        out.rRotZ = 0.38 * leftSide - 0.40 * rightSide;
        out.leftAnchorOffZ = -0.014 * env;
        if (playAudio && t > 0.12 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.bladeShing(); }
        return;
      }
      if (wt === 'akimbo') {
        // Dual Akimbo: Synchronized side-to-side tilt admire — BOTH hands stay firmly locked on BOTH pistols!
        out.rx = 0;
        out.ry = 0.038 * env;
        out.rz = 0.016 * env;
        out.rRotX = 0.14 * env;
        out.rRotY = 0.42 * leftSide - 0.42 * rightSide;
        out.rRotZ = 0.30 * leftSide - 0.30 * rightSide;
        if (playAudio && t > 0.48 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(0.86); }
        return;
      }
      if (isOneHandPistol) {
        out.leftLock = 1 - smoothstep(0.0, 0.16, t) * (1 - smoothstep(0.84, 1.0, t));
      }
      // Beat 1 shows -X left side (skin & StatTrak); Beat 2 rolls +X right side (ejection port & controls) cleanly toward camera!
      out.rx = -0.050 * leftSide - 0.020 * rightSide;
      out.ry = 0.040 * env + 0.008 * rightSide;
      out.rz = 0.020 * env;
      out.rRotX = 0.13 * leftSide + 0.09 * rightSide;
      out.rRotY = 0.74 * leftSide - 0.58 * rightSide;
      out.rRotZ = 0.36 * leftSide + 0.48 * rightSide;
      out.leftRelOffZ = 0.12 * leftSide - 0.10 * rightSide;
      if (playAudio && t > 0.50 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(0.88); }
      return;
    }

    // === LAYER 2: TACTICAL PRIMARY INSPECT (Live Ammo-Aware Mag Check + Camera-Facing Chamber Press-Check!) ===
    if (layer === 'group') {
      const env = bell(t, 0.0, 1.0);
      const hold = smoothstep(0.0, 0.18, t) * (1 - smoothstep(0.82, 1.0, t));

      if (wt === 'katana') {
        const lift = smoothstep(0.08, 0.34, t) * (1 - smoothstep(0.68, 0.92, t));
        out.rx = -0.068 * env;
        out.ry = 0.056 * lift;
        out.rz = -0.036 * env;
        out.rRotX = 0.32 * lift;
        out.rRotY = 0.46 * hold;
        out.rRotZ = -0.22 * lift;
        if (playAudio && t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.bladeShing(); }
        return;
      }

      if (wt === 'rifle' || wt === 'famas' || wt === 'scar' || wt === 'honeybadger') {
        // AR Tactical Primary:
        // 1) Left hand pulls magazine partway out to check live brass cartridges & slaps cleanly back in
        // 2) Smooth roll so +X recessed ejection port faces camera -> bolt press-check showing chambered brass round (or empty dark chamber)!
        const magHold = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.44, 0.52, t));
        const magPull = bell(t, 0.12, 0.44);
        const seatTap = bell(t, 0.40, 0.50);
        const pressHold = smoothstep(0.50, 0.62, t) * (1 - smoothstep(0.86, 0.98, t));
        const boltPeek = bell(t, 0.58, 0.86);

        out.rx = -0.055 * magHold - 0.135 * pressHold;
        out.ry = 0.036 * env + seatTap * 0.012 + 0.026 * pressHold;
        out.rz = 0.016 * magHold - 0.036 * pressHold;
        out.rRotX = 0.14 * magHold + 0.14 * pressHold;
        out.rRotY = 0.44 * magHold - 0.68 * pressHold;
        out.rRotZ = 0.28 * magHold + 0.58 * pressHold;

        if (magHold > 0.01) {
          out.leftTargetMode = 'mag';
          out.leftTargetBlend = magHold;
          out.magDropY = -magPull * 0.082;
          out.magTiltX = -magPull * (wt === 'rifle' ? 0.26 : 0.12);
          out.lPose.magPinch = magHold * 0.92;
        }
        if (pressHold > 0.01) {
          if (wt === 'rifle') {
            // V-47 AK right-side charging handle press-check with right hand while left hand braces handguard!
            applyV47RightHandRack(out, spec, pressHold, boltPeek * 0.62);
          } else {
            out.leftTargetMode = 'bolt';
            out.leftTargetBlend = pressHold;
            out.boltPull = boltPeek * 0.034;
            out.lPose.boltPinch = pressHold * 0.92;
          }
        }
        if (playAudio) {
          if (t > 0.18 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.88); }
          if (t > 0.42 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.10); }
          if (t > 0.62 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(1.02); }
        }
        return;
      }

      if (wt === 'smg' || wt === 'mp7') {
        // SMG Tactical Primary: mag brass check + camera-facing tilted press-check!
        const magHold = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.42, 0.50, t));
        const magPull = bell(t, 0.12, 0.42);
        const pressHold = smoothstep(0.48, 0.60, t) * (1 - smoothstep(0.86, 0.98, t));
        const boltPeek = bell(t, 0.56, 0.86);

        out.rx = -0.052 * magHold - 0.135 * pressHold;
        out.ry = 0.036 * env + 0.028 * pressHold;
        out.rz = 0.016 * magHold - 0.042 * pressHold;
        out.rRotX = 0.12 * magHold + 0.06 * pressHold;
        out.rRotY = 0.48 * magHold - 0.80 * pressHold;
        out.rRotZ = 0.30 * magHold + 0.44 * pressHold;

        if (magHold > 0.01) {
          out.leftTargetMode = 'mag';
          out.leftTargetBlend = magHold;
          out.magDropY = -magPull * 0.072;
          out.lPose.magPinch = magHold * 0.90;
        } else if (pressHold > 0.01) {
          out.leftTargetMode = 'bolt';
          out.leftTargetBlend = pressHold;
          out.boltPull = boltPeek * 0.034;
          out.lPose.boltPinch = pressHold * 0.92;
        }
        if (playAudio) {
          if (t > 0.18 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.92); }
          if (t > 0.60 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.04); }
        }
        return;
      }

      if (wt === 'shotgun') {
        // M870 Tactical Primary: Camera-facing half-pump tilt peeking directly at the chambered 12-gauge shell!
        const peek = bell(t, 0.24, 0.78);
        out.rx = -0.140 * env; out.ry = 0.052 * env; out.rz = -0.045 * env;
        out.rRotX = 0.08 * hold;
        out.rRotY = -0.80 * hold; // Turns +X ejection port squarely toward camera!
        out.rRotZ = 0.44 * hold;  // Rolls +X ejection port UP toward camera!
        out.pumpPull = peek * 0.048;
        if (playAudio) {
          if (t > 0.28 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.90); }
          if (t > 0.72 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.pumpRack(); }
        }
        return;
      }

      if (wt === 'sawedoff') {
        // DB-12 Tactical Primary: Break-action crack-open angled cleanly so twin seated 12-gauge shells are clearly visible!
        const open = smoothstep(0.14, 0.30, t) * (1 - smoothstep(0.68, 0.80, t));
        const snap = bell(t, 0.72, 0.92);
        out.rx = -0.095 * env; out.ry = 0.048 * env; out.rz = -0.032 * env;
        out.rRotX = 0.22 * hold + snap * 0.30;
        out.rRotY = -0.42 * hold;
        out.rRotZ = 0.28 * hold - snap * 0.14;
        out.breechAngle = -open * 0.72;
        if (playAudio) {
          if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.86); }
          if (t > 0.76 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.pumpRack(); }
        }
        return;
      }

      if (wt === 'leverslug') {
        // LV-45 Tactical Primary: Camera-facing right-side brass loading gate admiration + sculpted lever-loop half-check!
        const peek = bell(t, 0.26, 0.76);
        out.rx = -0.140 * env; out.ry = 0.050 * env; out.rz = -0.048 * env;
        out.rRotX = 0.08 * hold;
        out.rRotY = -0.80 * hold;
        out.rRotZ = 0.44 * hold;
        out.leverAngle = peek * 0.48;
        if (playAudio) {
          if (t > 0.30 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.92); }
          if (t > 0.70 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.06); }
        }
        return;
      }

      if (wt === 'awp' || wt === 'scout') {
        // AWP & Scout Tactical Primary: Camera-facing tilted bolt lift & smooth half-pull chamber peek!
        const handOff = smoothstep(0.14, 0.26, t) * (1 - smoothstep(0.76, 0.88, t));
        const boltLift = smoothstep(0.20, 0.32, t) * (1 - smoothstep(0.70, 0.82, t));
        const boltPull = smoothstep(0.30, 0.46, t) * (1 - smoothstep(0.62, 0.74, t));
        out.rx = -0.145 * env; out.ry = 0.014 * env; out.rz = -0.065 * env;
        out.rRotX = 0.12 * hold;
        out.rRotY = -0.72 * hold; // Turns +X fluted bolt & chamber cleanly toward camera below scope!
        out.rRotZ = 0.50 * hold;
        applyAwpRightHandBoltCycle(out, spec, handOff, boltLift, boltPull * 0.75);
        if (playAudio) {
          if (t > 0.24 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.86); }
          if (t > 0.68 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.08); }
        }
        return;
      }

      if (wt === 'dmr') {
        // MK-14 DMR Tactical Primary: Camera-facing right-side op-rod press-check showing brass round!
        const handOff = smoothstep(0.18, 0.30, t) * (1 - smoothstep(0.74, 0.86, t));
        const rack = bell(t, 0.28, 0.74);
        out.rx = -0.148 * env; out.ry = 0.025 * env; out.rz = -0.062 * env;
        out.rRotX = 0.06 * hold;
        out.rRotY = -0.82 * hold;
        out.rRotZ = 0.40 * hold;
        applyV47RightHandRack(out, spec, handOff, rack * 0.68);
        if (playAudio && t > 0.32 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.boltRack(); }
        return;
      }

      if (wt === 'revolver') {
        // R-88 Revolver Tactical Primary: Swing-out cylinder tilted to camera showing live brass rounds + smooth roll + crisp snap-shut!
        const cylHold = smoothstep(0.06, 0.18, t) * (1 - smoothstep(0.72, 0.84, t));
        const flick = bell(t, 0.24, 0.48);
        const snapWhip = bell(t, 0.74, 0.92);
        out.rx = -0.036 * env + snapWhip * 0.022;
        out.ry = 0.046 * env;
        out.rz = 0.020 * env;
        out.rRotX = 0.14 * cylHold;
        out.rRotY = 0.46 * cylHold - snapWhip * 0.26;
        out.rRotZ = 0.42 * cylHold - snapWhip * 0.54;
        out.latchSlide = bell(t, 0.04, 0.16);
        out.craneOpen = smoothstep(0.10, 0.22, t) * (1 - smoothstep(0.70, 0.80, t));
        out.cylinderSpin = smoothstep(0.28, 0.68, t) * Math.PI * 6;
        out.leftLock = 1 - smoothstep(0.02, 0.14, t) * (1 - smoothstep(0.84, 0.96, t)) * (1 - flick);
        if (flick > 0.01) {
          out.leftAnchorOffX = -0.028 * flick;
          out.leftAnchorOffY = 0.080 * flick;
          out.leftAnchorOffZ = -0.048 * flick;
          out.leftRelOffZ = -0.42 * flick;
        }
        if (playAudio) {
          if (t > 0.10 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.revolverCraneOpen(); }
          if (t > 0.30 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.revolverCylinderSpin(1.05); }
          if (t > 0.74 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; WeaponAudio.revolverCraneClose(); }
        }
        return;
      }

      if (wt === 'akimbo') {
        // Dual Akimbo Tactical Primary: Synchronized twin tilt admire with zero floating!
        const leftAdm = smoothstep(0.06, 0.24, t) * (1 - smoothstep(0.46, 0.58, t));
        const rightAdm = smoothstep(0.48, 0.64, t) * (1 - smoothstep(0.84, 0.98, t));
        out.rx = 0; out.ry = 0.042 * env; out.rz = 0.018 * env;
        out.rRotX = 0.14 * hold;
        out.rRotY = 0.38 * leftAdm - 0.38 * rightAdm;
        out.rRotZ = 0.34 * leftAdm - 0.34 * rightAdm;
        if (playAudio && t > 0.46 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(0.88); }
        return;
      }

      if (isOneHandPistol) {
        // Pistols (USP-9, USP-S, G-18, Deagle):
        // 1) Camera-facing tilted slide press-check showing chambered brass round (or dark empty chamber)
        // 2) Clean magazine pull-out brass check & crisp baseplate slap!
        const pressHold = smoothstep(0.04, 0.16, t) * (1 - smoothstep(0.48, 0.56, t));
        const pressSlide = bell(t, 0.14, 0.48);
        const magHold = smoothstep(0.54, 0.64, t) * (1 - smoothstep(0.88, 0.98, t));
        const magPull = bell(t, 0.60, 0.88);
        const seatTap = bell(t, 0.82, 0.94);

        out.rx = -0.118 * pressHold - 0.052 * magHold;
        out.ry = 0.042 * env + seatTap * 0.012;
        out.rz = -0.036 * pressHold + 0.016 * magHold;
        out.rRotX = 0.06 * pressHold + 0.14 * magHold;
        out.rRotY = -0.78 * pressHold + 0.44 * magHold;
        out.rRotZ = 0.46 * pressHold + 0.28 * magHold;

        if (pressHold > 0.01) {
          out.leftTargetMode = 'slide';
          out.leftTargetBlend = pressHold;
          out.slideBack = pressSlide * 0.022;
          out.lPose.boltPinch = pressHold * 0.92;
        } else if (magHold > 0.01) {
          out.leftTargetMode = 'mag';
          out.leftTargetBlend = magHold;
          out.magDropY = -magPull * 0.068;
          out.lPose.magPinch = magHold * 0.92;
        }
        if (playAudio) {
          if (t > 0.22 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.98); }
          if (t > 0.64 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(0.90); }
          if (t > 0.84 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(1.12); }
        }
        return;
      }

      // Scorestreak heavy ordinance sweep
      out.rx = -0.042 * env; out.ry = 0.030 * env;
      out.rRotY = 0.46 * hold; out.rRotZ = 0.22 * hold;
      return;
    }

    // === LAYER 3: PER-WEAPON SIGNATURE BESPOKE INSPECTS & HUMAN-DOABLE FLOURISHES ===
    if (wt === 'katana') {
      const env = bell(t, 0.0, 1.0);
      const drawArc = smoothstep(0.04, 0.26, t) * (1 - smoothstep(0.40, 0.52, t));
      const chiburiWhip = bell(t, 0.46, 0.68);
      const poiseSettle = smoothstep(0.66, 0.84, t) * (1 - smoothstep(0.88, 1.0, t));
      out.rx = -0.062 * env + chiburiWhip * 0.095;
      out.ry = 0.052 * env - chiburiWhip * 0.055;
      out.rz = -0.028 * env;
      out.rRotX = 0.22 * drawArc - chiburiWhip * 0.48 + poiseSettle * 0.22;
      out.rRotY = 0.64 * drawArc - chiburiWhip * 0.78 + poiseSettle * 0.28;
      out.rRotZ = 0.46 * drawArc + chiburiWhip * 0.92 - poiseSettle * 0.26;
      out.leftAnchorOffZ = -0.018 * env;
      if (playAudio) {
        if (t > 0.10 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.bladeShing(); }
        if (t > 0.48 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.spinWhoosh(1.26); }
        if (t > 0.76 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.bladeShing(); }
      }
      return;
    }

    if (wt === 'revolver') {
      // R-88 Signature: Cowboy trigger-guard spin (F-chainable!)
      const env = bell(t, 0.0, 1.0);
      const dropLeft = smoothstep(0.0, 0.13, t) * (1 - smoothstep(0.86, 1.0, t));
      out.leftLock = 1 - dropLeft;
      out.leftFreeX = -0.25; out.leftFreeY = -0.34; out.leftFreeZ = -0.34;
      out.leftFreeRotX = 0.26; out.leftFreeRotY = -0.36; out.leftFreeRotZ = 0.34;
      out.lPose.index = 0.45; out.lPose.middle = 0.56; out.lPose.ring = 0.64; out.lPose.pinky = 0.72; out.lPose.thumb = 0.38;

      const spinPhase = smoothstep(0.12, 0.80, t);
      const openGrip = smoothstep(0.05, 0.16, t) * (1 - smoothstep(0.76, 0.86, t));
      const catchBounce = bell(t, 0.78, 0.94);

      out.rx = -0.052 * env;
      out.ry = 0.052 * env + catchBounce * 0.018;
      out.rz = 0.024 * env;
      out.rRotX = 0.16 * env - catchBounce * 0.15;
      out.rRotY = 0.44 * env;
      out.rRotZ = 0.18 * env - Math.sin(spinPhase * Math.PI * 3) * 0.12;
      out.spinAngle = -spinPhase * (Math.PI * 6 + (state.spinBonus || 0));

      out.rPose.indexRingHook = openGrip * 0.96;
      out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.56, openGrip);
      out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.12, openGrip);
      out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.14, openGrip);
      out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.18, openGrip);
      out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.16, openGrip);

      if (playAudio) {
        if (t > 0.14 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.26); }
        if (t > 0.40 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.spinWhoosh(1.16); }
        if (t > 0.62 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.spinWhoosh(1.06); }
        if (t > 0.80 && !(state.inspectCueMask & 8)) { state.inspectCueMask |= 8; CaseAudio.balisongClack(0.98); }
      }
      return;
    }

    if (wt === 'deagle') {
      // Deagle .50 Signature: Weighty two-handed tilt admire + crisp slide press-check + F-chainable spin!
      const env = bell(t, 0.0, 1.0);
      out.leftLock = 1 - smoothstep(0.0, 0.14, t) * (1 - smoothstep(0.86, 1.0, t));
      const spinPhase = smoothstep(0.14, 0.80, t);
      const openGrip = smoothstep(0.06, 0.18, t) * (1 - smoothstep(0.76, 0.86, t));
      const catchBounce = bell(t, 0.78, 0.94);

      out.rx = -0.052 * env; out.ry = 0.050 * env + catchBounce * 0.016; out.rz = 0.024 * env;
      out.rRotX = 0.16 * env - catchBounce * 0.14;
      out.rRotY = 0.42 * env;
      out.rRotZ = 0.18 * env - Math.sin(spinPhase * Math.PI * 2) * 0.14;
      out.spinAngle = -spinPhase * (Math.PI * 4 + (state.spinBonus || 0));

      out.rPose.indexRingHook = openGrip * 0.95;
      out.rPose.index = THREE.MathUtils.lerp(spec.rightPose.index, 0.56, openGrip);
      out.rPose.middle = THREE.MathUtils.lerp(spec.rightPose.middle, 0.14, openGrip);
      out.rPose.ring = THREE.MathUtils.lerp(spec.rightPose.ring, 0.16, openGrip);
      out.rPose.pinky = THREE.MathUtils.lerp(spec.rightPose.pinky, 0.20, openGrip);
      out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.16, openGrip);
      if (playAudio) {
        if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.25); }
        if (t > 0.46 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.spinWhoosh(1.12); }
        if (t > 0.80 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(0.95); }
      }
      return;
    }

    if (wt === 'usps') {
      // USP-S Signature: Left hand twists suppressor snug -> camera-facing slide press-check!
      const env = bell(t, 0.0, 1.0);
      const hold = smoothstep(0.0, 0.16, t) * (1 - smoothstep(0.84, 1.0, t));
      const reach = smoothstep(0.12, 0.26, t) * (1 - smoothstep(0.56, 0.66, t));
      const twist = Math.sin(smoothstep(0.24, 0.56, t) * Math.PI * 4) * reach;
      const pressHold = smoothstep(0.60, 0.72, t) * (1 - smoothstep(0.88, 0.98, t));
      const pressSlide = bell(t, 0.66, 0.90);

      out.rx = -0.040 * hold + 0.018 * pressHold;
      out.ry = 0.042 * env; out.rz = 0.018 * env;
      out.rRotX = 0.12 * hold;
      out.rRotY = 0.52 * reach - 0.54 * pressHold;
      out.rRotZ = 0.24 * reach + twist * 0.08 + 0.50 * pressHold;
      if (reach > 0.01) {
        out.leftAnchorOffX = 0.012 * reach;
        out.leftAnchorOffY = 0.080 * reach;
        out.leftAnchorOffZ = -0.210 * reach;
        out.leftRelOffZ = -0.45 * reach + twist * 0.72;
        out.lPose.shellPinch = reach * 0.85;
      } else if (pressHold > 0.01) {
        out.leftTargetMode = 'slide';
        out.leftTargetBlend = pressHold;
        out.slideBack = pressSlide * 0.022;
        out.lPose.boltPinch = pressHold * 0.92;
      }
      if (playAudio) {
        if (t > 0.30 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.revolverRatchet(1); }
        if (t > 0.48 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.revolverRatchet(1); }
        if (t > 0.72 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(0.98); }
      }
      return;
    }

    if (wt === 'g18') {
      // G-18 Signature: Thumb checks rear full-auto selector -> camera-facing tilted slide press-check!
      const env = bell(t, 0.0, 1.0);
      const selHold = smoothstep(0.06, 0.18, t) * (1 - smoothstep(0.46, 0.56, t));
      const flick1 = bell(t, 0.20, 0.34);
      const flick2 = bell(t, 0.36, 0.50);
      const pressHold = smoothstep(0.54, 0.66, t) * (1 - smoothstep(0.88, 0.98, t));
      const pressSlide = bell(t, 0.62, 0.88);
      out.leftLock = 1 - selHold;
      out.rx = -0.044 * selHold - 0.022 * pressHold;
      out.ry = 0.044 * env; out.rz = 0.020 * env;
      out.rRotX = 0.14 * selHold + 0.08 * pressHold;
      out.rRotY = 0.62 * selHold - 0.54 * pressHold;
      out.rRotZ = 0.32 * selHold + (flick1 - flick2) * 0.10 + 0.50 * pressHold;
      out.rPose.thumb = THREE.MathUtils.lerp(spec.rightPose.thumb, 0.24, Math.max(flick1, flick2));
      if (pressHold > 0.01) {
        out.leftTargetMode = 'slide';
        out.leftTargetBlend = pressHold;
        out.slideBack = pressSlide * 0.022;
        out.lPose.boltPinch = pressHold * 0.92;
      }
      if (playAudio) {
        if (t > 0.24 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(1.22); }
        if (t > 0.40 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.32); }
        if (t > 0.68 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(0.98); }
      }
      return;
    }

    if (wt === 'akimbo') {
      // Dual VX Akimbo Signature: Synchronized twin cowboy trigger-guard twirls (hands locked to trigger guards!)
      const env = bell(t, 0.0, 1.0);
      const spinPhase = smoothstep(0.14, 0.82, t);
      const catchPop = bell(t, 0.78, 0.96);
      out.rx = 0; out.ry = 0.042 * env + catchPop * 0.018; out.rz = 0.020 * env;
      out.rRotX = 0.14 * env - catchPop * 0.14;
      out.akimboSpin = -spinPhase * Math.PI * 4;
      const openGrip = smoothstep(0.08, 0.18, t) * (1 - smoothstep(0.76, 0.86, t));
      out.rPose.indexRingHook = openGrip * 0.92;
      out.lPose.indexRingHook = openGrip * 0.92;
      if (playAudio) {
        if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.22); }
        if (t > 0.50 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.spinWhoosh(1.12); }
        if (t > 0.80 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(1.06); }
      }
      return;
    }

    if (wt === 'pistol') {
      // USP-9 Signature: Crisp human-doable trigger-guard flip -> camera-facing slide press-check!
      const env = bell(t, 0.0, 1.0);
      const spinHold = smoothstep(0.04, 0.14, t) * (1 - smoothstep(0.46, 0.56, t));
      const spinPhase = smoothstep(0.12, 0.48, t);
      const catchSnap = bell(t, 0.46, 0.60);
      const pressHold = smoothstep(0.56, 0.68, t) * (1 - smoothstep(0.88, 0.98, t));
      const pressSlide = bell(t, 0.62, 0.88);
      out.leftLock = 1 - spinHold;
      out.rx = -0.048 * spinHold - 0.022 * pressHold;
      out.ry = 0.044 * env + catchSnap * 0.014; out.rz = 0.020 * env;
      out.rRotX = 0.14 * env - catchSnap * 0.12;
      out.rRotY = 0.46 * spinHold - 0.54 * pressHold;
      out.rRotZ = 0.22 * spinHold + 0.50 * pressHold;
      out.spinAngle = -spinPhase * Math.PI * 2;
      out.rPose.indexRingHook = spinHold * 0.94;
      if (pressHold > 0.01) {
        out.leftTargetMode = 'slide';
        out.leftTargetBlend = pressHold;
        out.slideBack = pressSlide * 0.022;
        out.lPose.boltPinch = pressHold * 0.92;
      }
      if (playAudio) {
        if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.16); }
        if (t > 0.50 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.02); }
        if (t > 0.68 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; CaseAudio.balisongClack(0.96); }
      }
      return;
    }

    if (wt === 'leverslug') {
      // LV-45 Signature: Terminator-style single-loop lever spin-cock (lever clamped to hinge, zero detachment!)
      const env = bell(t, 0.0, 1.0);
      const dropL = smoothstep(0.06, 0.18, t) * (1 - smoothstep(0.76, 0.90, t));
      const flipSpin = smoothstep(0.18, 0.72, t);
      const catchPop = bell(t, 0.70, 0.88);
      out.leftLock = 1 - dropL;
      out.rx = -0.044 * env; out.ry = 0.048 * env + catchPop * 0.018; out.rz = 0.022 * env;
      out.rRotX = 0.16 * env - catchPop * 0.16;
      out.rRotY = 0.36 * env; out.rRotZ = 0.18 * env;
      out.spinAngle = -flipSpin * Math.PI * 2;
      out.leverAngle = bell(t, 0.16, 0.74) * 0.98;
      if (playAudio) {
        if (t > 0.20 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.spinWhoosh(1.18); }
        if (t > 0.68 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.pumpRack(); }
      }
      return;
    }

    if (wt === 'sawedoff') {
      // DB-12 Signature: One-handed break-open chamber brass showcase + snappy wrist-whip shut!
      const env = bell(t, 0.0, 1.0);
      const hold = smoothstep(0.0, 0.16, t) * (1 - smoothstep(0.84, 1.0, t));
      const snap = bell(t, 0.68, 0.88);
      out.leftLock = 1 - smoothstep(0.04, 0.16, t) * (1 - smoothstep(0.80, 0.94, t));
      out.rx = -0.036 * env; out.ry = 0.042 * env; out.rz = 0.020 * env;
      out.rRotX = 0.20 * hold + snap * 0.34;
      out.rRotY = -0.36 * hold; out.rRotZ = 0.34 * hold - snap * 0.16;
      out.breechAngle = -0.78 * smoothstep(0.14, 0.30, t) * (1 - smoothstep(0.68, 0.78, t));
      if (playAudio) {
        if (t > 0.16 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.86); }
        if (t > 0.72 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; WeaponAudio.pumpRack(); }
      }
      return;
    }

    if (wt === 'shotgun') {
      // M870 Signature: Deep camera-facing half-pump brass shell peek + crisp pump lock!
      const env = bell(t, 0.0, 1.0);
      const hold = smoothstep(0.0, 0.18, t) * (1 - smoothstep(0.82, 1.0, t));
      const checkPump = bell(t, 0.26, 0.74);
      out.rx = -0.024 * env; out.ry = 0.046 * env; out.rz = 0.018 * env;
      out.rRotX = 0.10 * hold;
      out.rRotY = -0.60 * hold;
      out.rRotZ = 0.56 * hold;
      out.pumpPull = checkPump * 0.056;
      if (playAudio && t > 0.32 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.pumpRack(); }
      return;
    }

    if (wt === 'awp' || wt === 'scout') {
      // AWP & SSG-08 Scout Signature: Precision camera-facing bolt lift & smooth chamber brass inspection (ZERO tossing!)
      const env = bell(t, 0.0, 1.0);
      const holdTilt = smoothstep(0.0, 0.18, t) * (1 - smoothstep(0.84, 1.0, t));
      const handOff = smoothstep(0.14, 0.26, t) * (1 - smoothstep(0.76, 0.88, t));
      const boltLift = smoothstep(0.20, 0.32, t) * (1 - smoothstep(0.70, 0.82, t));
      const boltPull = smoothstep(0.30, 0.46, t) * (1 - smoothstep(0.62, 0.74, t));

      out.rx = -0.022 * env; out.ry = 0.042 * env; out.rz = 0.016 * env;
      out.rRotX = 0.10 * holdTilt;
      out.rRotY = -0.58 * holdTilt;
      out.rRotZ = 0.50 * holdTilt - boltLift * 0.05;
      applyAwpRightHandBoltCycle(out, spec, handOff, boltLift, boltPull * 0.84);
      if (playAudio) {
        if (t > 0.26 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.84); }
        if (t > 0.68 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.06); }
      }
      return;
    }

    if (wt === 'dmr') {
      // MK-14 Signature: Left-flank optic admiration -> camera-facing right-side op-rod press-check!
      const env = bell(t, 0.0, 1.0);
      const admire = smoothstep(0.04, 0.18, t) * (1 - smoothstep(0.36, 0.46, t));
      const pressHold = smoothstep(0.42, 0.54, t) * (1 - smoothstep(0.84, 0.96, t));
      const rack = bell(t, 0.50, 0.80);
      out.rx = -0.046 * admire - 0.022 * pressHold;
      out.ry = 0.040 * env; out.rz = 0.018 * env;
      out.rRotX = 0.12 * admire + 0.10 * pressHold;
      out.rRotY = 0.60 * admire - 0.56 * pressHold;
      out.rRotZ = 0.32 * admire + 0.50 * pressHold;
      applyV47RightHandRack(out, spec, pressHold, rack * 0.72);
      if (playAudio && t > 0.52 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.boltRack(); }
      return;
    }

    if (wt === 'honeybadger') {
      // HB-7 Signature: Quick integrated suppressor heat check (grounded reach!) -> camera-facing bolt press-check!
      const env = bell(t, 0.0, 1.0);
      const heatHold = smoothstep(0.04, 0.16, t) * (1 - smoothstep(0.48, 0.58, t));
      const touch = bell(t, 0.14, 0.34);
      const shakeEnv = smoothstep(0.32, 0.40, t) * (1 - smoothstep(0.52, 0.60, t));
      const ouchWave = Math.sin(t * Math.PI * 16) * shakeEnv;
      const pressHold = smoothstep(0.56, 0.68, t) * (1 - smoothstep(0.88, 0.98, t));
      const boltPeek = bell(t, 0.62, 0.88);

      out.rx = -0.044 * heatHold - 0.022 * pressHold;
      out.ry = 0.040 * env; out.rz = 0.018 * env;
      out.rRotX = 0.12 * heatHold + 0.09 * pressHold;
      out.rRotY = 0.58 * heatHold - 0.56 * pressHold;
      out.rRotZ = 0.32 * heatHold + 0.50 * pressHold;
      if (heatHold > 0.01) {
        out.leftAnchorOffX = -0.024 * touch - 0.080 * shakeEnv + ouchWave * 0.018;
        out.leftAnchorOffY = 0.016 * touch + 0.036 * shakeEnv;
        out.leftAnchorOffZ = -0.115 * touch + 0.045 * shakeEnv;
        out.leftRelOffZ = ouchWave * 0.55;
        out.lPose.index = THREE.MathUtils.lerp(spec.leftPose.index, 0.14, shakeEnv);
        out.lPose.middle = THREE.MathUtils.lerp(spec.leftPose.middle, 0.16, shakeEnv);
      } else if (pressHold > 0.01) {
        out.leftTargetMode = 'bolt';
        out.leftTargetBlend = pressHold;
        out.boltPull = boltPeek * 0.034;
        out.lPose.boltPinch = pressHold * 0.92;
      }
      if (playAudio) {
        if (t > 0.24 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(1.26); }
        if (t > 0.66 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.02); }
      }
      return;
    }

    if (wt === 'famas' || wt === 'scar' || wt === 'smg' || wt === 'mp7') {
      // SC-20 / F-33 / VX-9 / MP-7 Signature: Crisp HK-style charging handle check + camera-facing chamber peek!
      const env = bell(t, 0.0, 1.0);
      const pressHold = smoothstep(0.06, 0.20, t) * (1 - smoothstep(0.64, 0.74, t));
      const boltPeek = bell(t, 0.18, 0.62);
      const slapBump = bell(t, 0.56, 0.68);
      const admireLeft = smoothstep(0.66, 0.78, t) * (1 - smoothstep(0.90, 1.0, t));

      out.rx = -0.022 * pressHold - 0.048 * admireLeft;
      out.ry = 0.042 * env - slapBump * 0.012;
      out.rz = 0.018 * env;
      out.rRotX = 0.10 * pressHold + 0.12 * admireLeft;
      out.rRotY = -0.56 * pressHold + 0.66 * admireLeft;
      out.rRotZ = 0.52 * pressHold + 0.32 * admireLeft - slapBump * 0.12;
      out.leftTargetMode = 'bolt';
      out.leftTargetBlend = pressHold;
      out.boltPull = boltPeek * 0.038;
      out.lPose.boltPinch = pressHold * 0.92;
      if (playAudio) {
        if (t > 0.26 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.boltRack(); }
        if (t > 0.58 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.14); }
      }
      return;
    }

    if (wt === 'rpg' || wt === 'minigun' || wt === 'railcannon' || wt === 'grenadelauncher') {
      const env = bell(t, 0.0, 1.0);
      const hold = smoothstep(0.0, 0.18, t) * (1 - smoothstep(0.82, 1.0, t));
      out.rx = -0.042 * env; out.ry = 0.032 * env; out.rz = 0.016 * env;
      out.rRotX = 0.10 * hold; out.rRotY = 0.50 * hold; out.rRotZ = 0.24 * hold;
      if (wt === 'rpg') {
        const tap1 = bell(t, 0.26, 0.40);
        const tap2 = bell(t, 0.44, 0.58);
        out.leftAnchorOffY = (tap1 + tap2) * 0.055;
        out.leftAnchorOffZ = -(tap1 + tap2) * 0.14;
        if (playAudio) {
          if (t > 0.32 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.76); }
          if (t > 0.50 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(0.80); }
        }
      } else if (wt === 'minigun') {
        const crank = smoothstep(0.22, 0.78, t);
        out.minigunSpinAngle = (out.minigunSpinAngle || 0) + crank * Math.PI * 6;
        if (playAudio && t > 0.26 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.revolverCylinderSpin(1.1); }
      } else if (wt === 'grenadelauncher') {
        const spin = smoothstep(0.22, 0.78, t);
        out.drumAngle = (out.drumAngle || 0) + spin * Math.PI * 4;
        if (playAudio && t > 0.26 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; WeaponAudio.revolverCylinderSpin(0.95); }
      }
      return;
    }

    // V-47 AK-47 Signature: Banana-mag rock-out brass check -> camera-facing right-side AK charging handle rack!
    const env = bell(t, 0.0, 1.0);
    const magHold = smoothstep(0.04, 0.16, t) * (1 - smoothstep(0.44, 0.52, t));
    const magPhase = bell(t, 0.14, 0.44);
    const pressHold = smoothstep(0.50, 0.62, t) * (1 - smoothstep(0.86, 0.96, t));
    const rackPull = bell(t, 0.58, 0.84);

    out.rx = -0.044 * magHold - 0.022 * pressHold;
    out.ry = 0.040 * env + 0.010 * pressHold; out.rz = 0.018 * env;
    out.rRotX = 0.14 * magHold + 0.10 * pressHold;
    out.rRotY = 0.46 * magHold - 0.58 * pressHold;
    out.rRotZ = 0.30 * magHold + 0.54 * pressHold;

    if (magHold > 0.01) {
      out.leftTargetMode = 'mag';
      out.leftTargetBlend = magHold;
      out.magDropY = -magPhase * 0.072;
      out.magTiltX = -magPhase * 0.28;
      out.lPose.magPinch = magHold * 0.92;
    }
    if (pressHold > 0.01) {
      applyV47RightHandRack(out, spec, pressHold, rackPull * 0.78);
    }

    if (playAudio) {
      if (t > 0.22 && !(state.inspectCueMask & 1)) { state.inspectCueMask |= 1; CaseAudio.balisongClack(0.86); }
      if (t > 0.44 && !(state.inspectCueMask & 2)) { state.inspectCueMask |= 2; CaseAudio.balisongClack(1.12); }
      if (t > 0.64 && !(state.inspectCueMask & 4)) { state.inspectCueMask |= 4; WeaponAudio.boltRack(); }
    }
  }

  function applyWeaponSocketTransform(mesh, wt, wOut) {
    if (!mesh) return;
    const spec = WEAPON_GRIP_SPECS[wt] || WEAPON_GRIP_SPECS.rifle;
    const counterRoll = -RIGHT_HAND_GRIP_ROLL;
    const baseRotX = spec.socketRotX || 0;
    const rotX = baseRotX + (wOut ? wOut.wRotX : 0);
    const rotY = wOut ? wOut.wRotY : 0;
    const rotZ = counterRoll + (wOut ? wOut.wRotZ : 0);

    const cosR = Math.cos(counterRoll);
    const sinR = Math.sin(counterRoll);

    if (Math.abs(baseRotX) > 0.001) {
      // Sword/hilt mount: pitch local blade & tsuka upright FIRST around local X, then align with right hand via counterRoll around Z
      mesh.rotation.order = 'ZYX';
      mesh.rotation.set(rotX, rotY, rotZ);

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const gx0 = spec.gripCenter[0];
      const gy0 = spec.gripCenter[1] * cosX - spec.gripCenter[2] * sinX;
      const gz0 = spec.gripCenter[1] * sinX + spec.gripCenter[2] * cosX;

      const rotGx = gx0 * cosR - gy0 * sinR;
      const rotGy = gx0 * sinR + gy0 * cosR;

      mesh.position.set(
        spec.rightPocket[0] - rotGx + (wOut ? wOut.wPosX : 0),
        spec.rightPocket[1] - rotGy + (wOut ? wOut.wPosY : 0),
        spec.rightPocket[2] - gz0 + (wOut ? wOut.wPosZ : 0)
      );
    } else {
      mesh.rotation.order = 'XYZ';
      mesh.rotation.set(rotX, rotY, rotZ);

      const gx = spec.gripCenter[0];
      const gy = spec.gripCenter[1];
      const gz = spec.gripCenter[2];
      const rotGx = gx * cosR - gy * sinR;
      const rotGy = gx * sinR + gy * cosR;

      mesh.position.set(
        spec.rightPocket[0] - rotGx + (wOut ? wOut.wPosX : 0),
        spec.rightPocket[1] - rotGy + (wOut ? wOut.wPosY : 0),
        spec.rightPocket[2] - gz + (wOut ? wOut.wPosZ : 0)
      );
    }

    if (mesh.userData.spinGroup) {
      mesh.userData.spinGroup.rotation.x = wOut ? wOut.spinAngle : 0;
    }
  }

  function applyWeaponMechanicalParts(mesh, wt, wOut, reloadArc, boltCycleArc, slideKick, hammerKick) {
    if (!mesh) return;
    const rawMode = Boolean(wOut && wOut.leftUseRawReload);
    const lim = mesh.userData.limits || {};
    const boltMax = Number.isFinite(lim.boltMaxTravel) ? lim.boltMaxTravel : 0.056;
    const slideMax = Number.isFinite(lim.slideMaxTravel) ? lim.slideMaxTravel : 0.036;
    const pumpMax = Number.isFinite(lim.pumpMaxTravel) ? lim.pumpMaxTravel : 0.088;
    const leverMax = Number.isFinite(lim.leverMaxAngle) ? lim.leverMaxAngle : 1.05;
    const breakMax = Number.isFinite(lim.breakMaxAngle) ? lim.breakMaxAngle : 0.92;
    const craneMax = Number.isFinite(lim.craneMaxAngle) ? lim.craneMaxAngle : 1.18;

    const isBoltRifle = wt === 'awp' || wt === 'scout';
    const isLever = wt === 'leverslug';
    const rawBoltPull = (wOut ? wOut.boltPull : 0) + (isBoltRifle ? (wOut && wOut.boltPull > 0 ? 0 : boltCycleArc * 0.054) : slideKick * 0.044);
    const boltPull = Math.max(0, Math.min(boltMax, rawBoltPull));
    const boltLift = Math.max(0, Math.min(1, (wOut ? wOut.boltLift : 0) + (isBoltRifle ? (wOut && wOut.boltLift > 0 ? 0 : boltCycleArc) : 0)));
    const clampedLever = Math.max(0, Math.min(leverMax, wOut && Number.isFinite(wOut.leverAngle) ? wOut.leverAngle : 0));
    const clampedSlide = Math.max(0, Math.min(slideMax, (wOut ? wOut.slideBack : 0) + slideKick * slideMax));

    if (mesh.userData.boltGroup && mesh.userData.boltRestPos) {
      const rp = mesh.userData.boltRestPos;
      if (isLever) {
        // LV-45 stores the hinged finger lever in boltGroup: rotate on hinge, NEVER detach backward!
        mesh.userData.boltGroup.position.set(rp.x, rp.y, rp.z);
        mesh.userData.boltGroup.rotation.x = clampedLever;
        mesh.userData.boltGroup.rotation.z = 0;
      } else {
        mesh.userData.boltGroup.position.set(rp.x, rp.y, rp.z + boltPull);
        mesh.userData.boltGroup.rotation.z = isBoltRifle ? boltLift * 0.92 : 0;
      }
    }
    if (mesh.userData.leverGroup) {
      mesh.userData.leverGroup.rotation.x = clampedLever;
    }
    if (mesh.userData.slideGroup) {
      mesh.userData.slideGroup.position.z = clampedSlide;
    }
    if (mesh.userData.hammerGroup) {
      mesh.userData.hammerGroup.rotation.x = -Math.max(0, Math.min(1.1, (wOut ? wOut.hammerBack : 0) + hammerKick * 0.95));
    }
    let pumpZ = 0;
    if (mesh.userData.pumpGroup) {
      const rawPump = wt === 'shotgun'
        ? Math.max(wOut ? wOut.pumpPull : 0, (!rawMode && boltCycleArc > 0 ? boltCycleArc * 0.084 : 0))
        : 0;
      pumpZ = Math.max(0, Math.min(pumpMax, rawPump));
      mesh.userData.pumpGroup.position.z = pumpZ;
      if (mesh.userData.breechBoltMesh && Number.isFinite(mesh.userData.breechBoltRestZ)) {
        mesh.userData.breechBoltMesh.position.z = mesh.userData.breechBoltRestZ + pumpZ * 0.72;
      }
    }
    // Slide recessed ejection-port bolt plate smoothly to uncover the live chambered brass round during press-checks & fire!
    if (mesh.userData.ejectBoltPlate && Number.isFinite(mesh.userData.ejectBoltPlateRestZ)) {
      let openRatio = 0;
      if (wt === 'shotgun') openRatio = pumpMax > 0 ? pumpZ / pumpMax : 0;
      else if (isLever) openRatio = leverMax > 0 ? clampedLever / leverMax : 0;
      else if (mesh.userData.slideGroup) openRatio = slideMax > 0 ? clampedSlide / slideMax : 0;
      else openRatio = boltMax > 0 ? boltPull / boltMax : 0;
      const travel = Number.isFinite(mesh.userData.ejectBoltPlateTravel) ? mesh.userData.ejectBoltPlateTravel : 0.052;
      mesh.userData.ejectBoltPlate.position.z = mesh.userData.ejectBoltPlateRestZ + Math.max(0, Math.min(1, openRatio)) * travel;
    }
    // Live ammo-aware chambered brass cartridge & magazine top staggered rounds visibility
    if (mesh.userData.chamberRoundMesh) {
      mesh.userData.chamberRoundMesh.visible = wOut ? (wOut.hasChamberedRound !== false) : true;
    }
    if (mesh.userData.magTopRoundMesh) {
      mesh.userData.magTopRoundMesh.visible = wOut ? (wOut.hasMagAmmo !== false) : true;
    }
    if (mesh.userData.loadGateLifter) {
      mesh.userData.loadGateLifter.position.y = -0.012 + (wOut ? wOut.lifterPush : 0);
    }
    if (mesh.userData.magGroup) {
      let dropY = wOut ? wOut.magDropY : 0;
      let tiltX = wOut ? wOut.magTiltX : 0;
      if (!rawMode && reloadArc > 0.15) {
        const relDrop = Math.sin(Math.min(1, (reloadArc - 0.15) / 0.85) * Math.PI);
        dropY -= relDrop * 0.105;
        tiltX -= relDrop * (wt === 'rifle' ? 0.34 : 0.12);
      }
      mesh.userData.magGroup.position.y = Math.max(-0.18, Math.min(0.01, dropY));
      mesh.userData.magGroup.rotation.x = tiltX;
    }
    // R-88 Revolver articulated crane/yoke, rotating 6-flute cylinder, ejector rod, thumb latch, trigger & live 6-shell visibility
    if (mesh.userData.cranePivot) {
      const craneRatio = Math.max(0, Math.min(1, wOut ? wOut.craneOpen : 0));
      mesh.userData.cranePivot.rotation.z = craneRatio * craneMax;
    }
    if (mesh.userData.cylinderGroup) {
      const baseIdxAngle = ((wOut ? wOut.cylinderIndex : 0) * Math.PI) / 3;
      mesh.userData.cylinderGroup.rotation.z = -(baseIdxAngle + (wOut ? wOut.cylinderSpin : 0));
    }
    if (mesh.userData.ejectorRodGroup) {
      mesh.userData.ejectorRodGroup.position.z = Math.max(0, Math.min(1, wOut ? wOut.ejectorPush : 0)) * 0.026;
    }
    if (mesh.userData.latchGroup && Number.isFinite(mesh.userData.latchRestZ)) {
      mesh.userData.latchGroup.position.z = mesh.userData.latchRestZ - Math.max(0, Math.min(1, wOut ? wOut.latchSlide : 0)) * 0.007;
    }
    if (mesh.userData.triggerGroup) {
      mesh.userData.triggerGroup.rotation.x = -Math.max(0, Math.min(1, wOut ? wOut.triggerPull : 0)) * 0.42;
    }
    if (Array.isArray(mesh.userData.shellMeshes)) {
      const visCount = wOut && Number.isFinite(wOut.ammoVisibleCount) ? wOut.ammoVisibleCount : -1;
      for (let i = 0; i < mesh.userData.shellMeshes.length; i++) {
        mesh.userData.shellMeshes[i].visible = visCount < 0 ? true : i < visCount;
      }
    }
    // Katana glowing slash trail & RMB Deflect energy aura feedback
    if (mesh.userData.bladeTrail && mesh.userData.bladeTrail.material) {
      const trailOp = wOut && Number.isFinite(wOut.katanaTrailOpacity) ? wOut.katanaTrailOpacity : 0;
      mesh.userData.bladeTrail.material.opacity = trailOp;
    }
    if (mesh.userData.deflectAura && mesh.userData.deflectAura.material) {
      const defOp = wOut && Number.isFinite(wOut.katanaDeflectAura) ? wOut.katanaDeflectAura : 0;
      mesh.userData.deflectAura.material.opacity = defOp;
      const radial = 0.92 + defOp * 0.42;
      mesh.userData.deflectAura.scale.set(radial, 1.0, radial);
    }
    // DB-12 Sawed-Off break-action hinge, breech latch & ejecting twin 12-gauge shells (live ammo-aware!)
    const clampedBreech = Math.max(-breakMax, Math.min(0, wOut && Number.isFinite(wOut.breechAngle) ? wOut.breechAngle : 0));
    if (mesh.userData.breechPivot) {
      mesh.userData.breechPivot.rotation.x = clampedBreech;
    }
    if (mesh.userData.breechLatch) {
      mesh.userData.breechLatch.rotation.y = clampedBreech < -0.05 ? 0.52 : 0;
    }
    if (Array.isArray(mesh.userData.breechShells)) {
      const mode = (wOut && wOut.breechShellMode) || 'seated';
      const eject = wOut && Number.isFinite(wOut.breechShellEject) ? wOut.breechShellEject : 0;
      const ins0 = wOut && Number.isFinite(wOut.breechShellInsert0) ? wOut.breechShellInsert0 : 1;
      const ins1 = wOut && Number.isFinite(wOut.breechShellInsert1) ? wOut.breechShellInsert1 : 1;
      const liveDbAmmo = wOut && Number.isFinite(wOut.liveAmmo) ? wOut.liveAmmo : -1;
      for (let i = 0; i < mesh.userData.breechShells.length; i++) {
        const sh = mesh.userData.breechShells[i];
        if (!Number.isFinite(sh.userData.restZ)) {
          sh.userData.restX = sh.position.x;
          sh.userData.restY = sh.position.y;
          sh.userData.restZ = sh.position.z;
        }
        const rx0 = sh.userData.restX;
        const ry0 = sh.userData.restY;
        const rz0 = sh.userData.restZ;
        if (mode === 'hidden') {
          sh.visible = false;
        } else if (mode === 'eject') {
          sh.visible = eject < 0.98;
          const splay = i === 0 ? -1 : 1;
          sh.position.set(
            rx0 + splay * eject * 0.075,
            ry0 + eject * 0.065 - eject * eject * 0.68,
            rz0 + eject * 0.52
          );
          sh.rotation.set(-eject * 4.2, splay * eject * 0.9, splay * eject * 1.5);
        } else if (mode === 'insert') {
          const ins = i === 0 ? ins0 : ins1;
          if (ins <= 0.01) {
            sh.visible = false;
          } else {
            sh.visible = true;
            sh.position.set(rx0, ry0, rz0 + (1 - ins) * 0.048);
            sh.rotation.set(0, 0, 0);
          }
        } else {
          sh.visible = liveDbAmmo < 0 ? true : i < liveDbAmmo;
          sh.position.set(rx0, ry0, rz0);
          sh.rotation.set(0, 0, 0);
        }
      }
    }
    // Dual Akimbo alternating recoil kicks & Reaper throw-and-draw reload toss
    if (mesh.userData.akimboRight && mesh.userData.akimboLeft) {
      const hideAkimbo = Boolean(wOut && wOut.akimboHide);
      const tossT = wOut && Number.isFinite(wOut.akimboTossT) ? wOut.akimboTossT : 0;
      mesh.userData.akimboRight.visible = !hideAkimbo;
      mesh.userData.akimboLeft.visible = !hideAkimbo;
      if (tossT > 0.001) {
        const arcY = tossT * 0.13 - tossT * tossT * 0.44;
        mesh.userData.akimboRight.position.set(tossT * 0.22, arcY, -tossT * 0.54);
        mesh.userData.akimboRight.rotation.set(-tossT * 4.4, 0, -tossT * 1.4);
        mesh.userData.akimboLeft.position.set(-0.27 - tossT * 0.22, arcY, -tossT * 0.54);
        mesh.userData.akimboLeft.rotation.set(-tossT * 4.4, 0, tossT * 1.4);
      } else {
        const rKick = wOut && Number.isFinite(wOut.akimboRightKick) ? wOut.akimboRightKick : 0;
        const lKick = wOut && Number.isFinite(wOut.akimboLeftKick) ? wOut.akimboLeftKick : 0;
        const aSpin = wOut && Number.isFinite(wOut.akimboSpin) ? wOut.akimboSpin : 0;
        const aSprintW = wOut && Number.isFinite(wOut.akimboSprintW) ? wOut.akimboSprintW : 0;
        const aPhase = wOut && Number.isFinite(wOut.akimboSprintPhase) ? wOut.akimboSprintPhase : 0;
        const oppUp = -Math.sin(aPhase) * 0.022 * aSprintW;
        const oppFwd = -Math.sin(aPhase) * 0.028 * aSprintW;
        const oppPitch = -Math.sin(aPhase) * 0.20 * aSprintW;
        const oppRoll = 0.28 * aSprintW - Math.cos(aPhase) * 0.14 * aSprintW;
        mesh.userData.akimboRight.position.set(0, 0, rKick * 0.048);
        mesh.userData.akimboRight.rotation.set(rKick * 0.24 + aSpin, 0, 0);
        mesh.userData.akimboLeft.position.set(-0.27 - 0.088 * aSprintW, oppUp, lKick * 0.048 + oppFwd);
        mesh.userData.akimboLeft.rotation.set(lKick * 0.24 + aSpin + oppPitch, 0.10 * aSprintW, oppRoll);
      }
    }
    // M-134 Rotary Minigun barrel spin & MGL-6 drum index
    if (mesh.userData.rotaryBarrels && wOut && Number.isFinite(wOut.minigunSpinAngle)) {
      mesh.userData.rotaryBarrels.rotation.z = wOut.minigunSpinAngle;
    }
    if (mesh.userData.drumGroup && wOut && Number.isFinite(wOut.drumAngle)) {
      mesh.userData.drumGroup.rotation.z = wOut.drumAngle;
    }
  }

  /**
   * Solves exact left-hand position & orientation in rig.rootRig space, dynamically locking
   * onto real weapon anchors ('forend' | 'mag' | 'bolt' | 'slide' | 'pump') so hands never clip receivers,
   * adapting finger grip pose to mounted foregrips (C-clamp / vertical / angled / pistol thumbs-forward).
   */
  function lockSupportHandToWeapon(rigObj, weaponMesh, wt, reloadArc, wOut) {
    if (!rigObj || !weaponMesh) return;
    const spec = WEAPON_GRIP_SPECS[wt] || WEAPON_GRIP_SPECS.rifle;
    const lockW = wOut ? wOut.leftLock : 1;
    const rawReload = Boolean(wOut && wOut.leftUseRawReload);
    const legacyRel = rawReload ? 0 : reloadArc;

    rigObj.rootRig.updateMatrixWorld(true);
    _wInvRootMat.copy(rigObj.rootRig.matrixWorld).invert();
    rigObj.rootRig.getWorldQuaternion(_wRootQuat);
    _wInvRootQuat.copy(_wRootQuat).invert();

    const anchors = weaponMesh.userData.anchors || null;
    const baseAnchor = (anchors && anchors.supportAnchor) || weaponMesh.userData.supportAnchorOverride || spec.supportAnchor;
    const pumpZ = wt === 'shotgun' && weaponMesh.userData.pumpGroup
      ? weaponMesh.userData.pumpGroup.position.z
      : 0;

    _wAnchorLocal.set(
      baseAnchor[0],
      baseAnchor[1] - legacyRel * 0.115,
      baseAnchor[2] + pumpZ + legacyRel * (wt === 'deagle' || wt === 'pistol' ? 0.04 : 0.14)
    );

    // Dynamic anchor-locked IK target blending for magazine brass checks, bolt racks, and slide press-checks!
    const tMode = wOut && wOut.leftTargetMode ? wOut.leftTargetMode : 'forend';
    const tBlend = wOut && Number.isFinite(wOut.leftTargetBlend) ? Math.max(0, Math.min(1, wOut.leftTargetBlend)) : 0;
    let targetRelX = 0, targetRelY = 0, targetRelZ = 0;

    if (tBlend > 0.001 && tMode !== 'forend') {
      if (tMode === 'mag') {
        const ma = (anchors && anchors.magAnchor) || [0, -0.075, -0.065];
        const magY = weaponMesh.userData.magGroup ? weaponMesh.userData.magGroup.position.y : (wOut ? wOut.magDropY : 0);
        _wTargetLocal.set(ma[0] - 0.014, ma[1] + magY - 0.012, ma[2] + 0.006);
        targetRelX = -0.22 * tBlend;
        targetRelY = 0.20 * tBlend;
        targetRelZ = -0.36 * tBlend;
      } else if (tMode === 'bolt') {
        const ba = (anchors && anchors.boltAnchor) || [-0.032, 0.024, -0.105];
        const bPull = wOut ? wOut.boltPull : 0;
        _wTargetLocal.set(ba[0] - 0.014, ba[1] + 0.006, ba[2] + bPull);
        targetRelX = 0.14 * tBlend;
        targetRelY = 0.18 * tBlend;
        targetRelZ = -0.28 * tBlend;
      } else if (tMode === 'slide') {
        const sBack = weaponMesh.userData.slideGroup ? weaponMesh.userData.slideGroup.position.z : (wOut ? wOut.slideBack : 0);
        _wTargetLocal.set(-0.022, 0.034, -0.008 + sBack);
        targetRelX = 0.18 * tBlend;
        targetRelY = 0.24 * tBlend;
        targetRelZ = -0.58 * tBlend;
      } else if (tMode === 'pump') {
        const pa = (anchors && anchors.pumpAnchor) || baseAnchor;
        _wTargetLocal.set(pa[0], pa[1], pa[2] + pumpZ);
      } else {
        _wTargetLocal.copy(_wAnchorLocal);
      }
      _wAnchorLocal.lerp(_wTargetLocal, tBlend);
    }

    const useAkimboLeftTrack = wt === 'akimbo'
      && weaponMesh.userData.akimboLeft
      && !(wOut && (wOut.akimboHide || Math.abs(wOut.akimboSpin || 0) > 0.05 || (wOut.akimboTossT || 0) > 0.01));

    if (useAkimboLeftTrack) {
      weaponMesh.userData.akimboLeft.updateMatrixWorld(true);
      _wAnchorLocal.set(
        0 + (wOut ? wOut.leftAnchorOffX : 0),
        baseAnchor[1] - legacyRel * 0.115 + (wOut ? wOut.leftAnchorOffY : 0),
        baseAnchor[2] + (wOut ? wOut.leftAnchorOffZ : 0)
      );
      _wWorldPos.copy(_wAnchorLocal).applyMatrix4(weaponMesh.userData.akimboLeft.matrixWorld).applyMatrix4(_wInvRootMat);
      weaponMesh.userData.akimboLeft.getWorldQuaternion(_wWorldQuat);
      _wWorldQuat.premultiply(_wInvRootQuat);
    } else {
      _wAnchorLocal.x += (wOut ? wOut.leftAnchorOffX : 0);
      _wAnchorLocal.y += (wOut ? wOut.leftAnchorOffY : 0);
      _wAnchorLocal.z += (wOut ? wOut.leftAnchorOffZ : 0);

      _wWorldPos.copy(_wAnchorLocal).applyMatrix4(weaponMesh.matrixWorld).applyMatrix4(_wInvRootMat);

      weaponMesh.getWorldQuaternion(_wWorldQuat);
      _wWorldQuat.premultiply(_wInvRootQuat);
    }

    // Adapt support wrist & finger pose dynamically to mounted Gunsmith foregrips!
    const fgType = (anchors && anchors.foregripType) || weaponMesh.userData.foregripType || 'none';
    const foregripEulerZ = (tBlend < 0.35 && !rawReload && fgType === 'vertical_grip') ? -0.34 : 0;

    _wLeftEuler.set(
      spec.leftRelEuler[0] - legacyRel * 0.35 + targetRelX + (wOut ? wOut.leftRelOffX : 0),
      spec.leftRelEuler[1] + legacyRel * 0.18 + targetRelY + (wOut ? wOut.leftRelOffY : 0),
      spec.leftRelEuler[2] - legacyRel * 0.28 + targetRelZ + foregripEulerZ + (wOut ? wOut.leftRelOffZ : 0),
      'YXZ'
    );
    _wLeftRelQuat.setFromEuler(_wLeftEuler);
    _wWorldQuat.multiply(_wLeftRelQuat);

    _wLeftPocketLocal.set(spec.leftPocket[0], spec.leftPocket[1], spec.leftPocket[2]);
    _wOffsetVec.copy(_wLeftPocketLocal).applyQuaternion(_wWorldQuat);
    _wWorldPos.sub(_wOffsetVec);

    if (lockW < 0.999 && wOut) {
      _wFreePos.set(wOut.leftFreeX, wOut.leftFreeY, wOut.leftFreeZ);
      _wFreeEuler.set(wOut.leftFreeRotX, wOut.leftFreeRotY, wOut.leftFreeRotZ, 'YXZ');
      _wFreeQuat.setFromEuler(_wFreeEuler);
      _wWorldPos.lerp(_wFreePos, 1 - lockW);
      _wWorldQuat.slerp(_wFreeQuat, 1 - lockW);
    }

    rigObj.leftHandPivot.position.copy(_wWorldPos);
    rigObj.leftHandPivot.quaternion.copy(_wWorldQuat);

    const baseLeftPose = wOut ? wOut.lPose : spec.leftPose;
    Object.assign(_wLeftPoseScratch, baseLeftPose);
    if (tBlend < 0.35 && !rawReload && lockW > 0.5 && wt !== 'katana' && wt !== 'akimbo') {
      if (fgType === 'vertical_grip') {
        _wLeftPoseScratch.vertGrip = 0.95;
        _wLeftPoseScratch.cClamp = 0;
        _wLeftPoseScratch.angledGrip = 0;
      } else if (fgType === 'angled_grip' || fgType === 'stubby_grip') {
        _wLeftPoseScratch.angledGrip = 0.92;
        _wLeftPoseScratch.cClamp = 0.20;
        _wLeftPoseScratch.vertGrip = 0;
      }
    }

    rigObj.setHandPose(rigObj.rightHand, wOut ? wOut.rPose : spec.rightPose);
    rigObj.setHandPose(rigObj.leftHand, _wLeftPoseScratch);
  }

  Object.assign(VI, {
    RIGHT_HAND_GRIP_ROLL,
    WEAPON_GRIP_SPECS,
    createWeaponAnimOut,
    weaponInspectDuration,
    applyAwpRightHandBoltCycle,
    applyV47RightHandRack,
    evaluateWeaponReloadAndAction,
    evaluateWeaponChoreography,
    applyWeaponSocketTransform,
    applyWeaponMechanicalParts,
    lockSupportHandToWeapon
  });
})(typeof self !== "undefined" ? self : globalThis);
