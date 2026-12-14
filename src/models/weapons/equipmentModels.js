// Multi-part procedural 3D models for Lethal Equipment, Tactical Equipment, CoD Armor Plates,
// and Scavenger Drops — shared across the 3D Loadouts Workbench, 1st-person viewmodel, and world combat.
(function (root) {
  'use strict';
  if (!root.THREE) return;
  const THREE = root.THREE;
  const VI = root.VelocityInternal || (root.VelocityInternal = {});

  function mat(color, roughness, metalness, extra) {
    const opts = Object.assign({
      color,
      roughness: roughness != null ? roughness : 0.48,
      metalness: metalness != null ? metalness : 0.25
    }, extra || {});
    return new THREE.MeshStandardMaterial(opts);
  }

  function enableShadows(group) {
    group.traverse((obj) => {
      if (obj && obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return group;
  }

  // ---------- 1. Frag Grenade (M67 Olive Drab Sphere + Fuze Assembly + Spoon + Pull Ring) ----------
  function buildFragModel() {
    const g = new THREE.Group();
    const oliveBody = mat(0x3a4734, 0.56, 0.22);
    const steelDark = mat(0x2d333b, 0.34, 0.78);
    const brassRing = mat(0xc7a356, 0.28, 0.88);
    const yellowBand = mat(0xd8a82e, 0.45, 0.15);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 14), oliveBody);
    body.position.y = 0.044;
    body.scale.set(1.0, 1.07, 1.0);
    g.add(body);

    // Molded fragmentation equator band + yellow HE stripe
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0448, 0.0448, 0.008, 18), yellowBand);
    band.position.y = 0.062;
    g.add(band);

    // Neck collar & threaded fuze head
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.015, 12), steelDark);
    collar.position.y = 0.094;
    g.add(collar);

    const fuzeCap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.018), steelDark);
    fuzeCap.position.y = 0.106;
    g.add(fuzeCap);

    // Curved safety spoon lever running down right side
    const spoonTop = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.005, 0.013), oliveBody);
    spoonTop.position.set(0.016, 0.111, 0);
    spoonTop.rotation.z = -0.25;
    g.add(spoonTop);

    const spoonArm = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.064, 0.013), oliveBody);
    spoonArm.position.set(0.045, 0.073, 0);
    spoonArm.rotation.z = 0.24;
    g.add(spoonArm);

    // Brass pull ring + cotter pin collar on opposite side
    const pinCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.022, 6), brassRing);
    pinCollar.rotation.z = Math.PI * 0.5;
    pinCollar.position.set(-0.009, 0.104, 0);
    g.add(pinCollar);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0024, 8, 16), brassRing);
    ring.position.set(-0.021, 0.102, 0);
    ring.rotation.y = Math.PI * 0.16;
    g.add(ring);

    return enableShadows(g);
  }

  // ---------- 2. Semtex (Ribbed Tactical Sticky Charge + Blinking Red Timer LED) ----------
  function buildSemtexModel() {
    const g = new THREE.Group();
    const wrapMat = mat(0x272b30, 0.68, 0.15);
    const puttyMat = mat(0x4b4237, 0.78, 0.06);
    const steelMat = mat(0x4a525c, 0.30, 0.82);
    const ledMat = mat(0xff3038, 0.22, 0.1, { emissive: 0xff222a, emissiveIntensity: 1.8 });

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.040, 0.072, 14), puttyMat);
    core.position.y = 0.038;
    g.add(core);

    // Ribbed tactical grip bands
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0045, 8, 16), wrapMat);
      rib.rotation.x = Math.PI * 0.5;
      rib.position.y = 0.020 + i * 0.019;
      g.add(rib);
    }

    // Metallic igniter dome & prongs
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.030, 0.018, 12), steelMat);
    cap.position.y = 0.081;
    g.add(cap);

    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.011, 10), wrapMat);
    button.position.y = 0.094;
    g.add(button);

    // Blinking red LED node (stored on userData for live pulsing)
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8), ledMat);
    led.position.set(0, 0.056, 0.039);
    g.add(led);
    g.userData.ledMesh = led;

    return enableShadows(g);
  }

  // ---------- 3. Throwing Knife (Balanced Carbon-Steel Spearpoint Combat Blade) ----------
  function buildThrowingKnifeModel() {
    const g = new THREE.Group();
    const steelBlade = mat(0x9ca7b4, 0.22, 0.90);
    const darkSpine = mat(0x283039, 0.42, 0.72);
    const cordWrap = mat(0x2c241e, 0.86, 0.06);
    const edgeAccent = mat(0xd8e4f0, 0.15, 0.94);

    const bladeGroup = new THREE.Group();
    // Main flat fuller body
    const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.004, 0.125), darkSpine);
    bladeBody.position.z = 0.032;
    bladeGroup.add(bladeBody);

    // Tapered spearpoint tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.064, 4), steelBlade);
    tip.rotation.x = Math.PI * 0.5;
    tip.rotation.z = Math.PI * 0.25;
    tip.scale.set(1.05, 1.0, 0.22);
    tip.position.z = 0.124;
    bladeGroup.add(tip);

    // Polished bevel edges
    const leftEdge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0022, 0.12), edgeAccent);
    leftEdge.position.set(-0.014, 0, 0.032);
    bladeGroup.add(leftEdge);
    const rightEdge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0022, 0.12), edgeAccent);
    rightEdge.position.set(0.014, 0, 0.032);
    bladeGroup.add(rightEdge);

    // Guard notches + paracord handle + lanyard ring
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.007, 0.010), darkSpine);
    guard.position.z = -0.032;
    bladeGroup.add(guard);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.010, 0.082), cordWrap);
    handle.position.z = -0.076;
    bladeGroup.add(handle);

    const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0026, 8, 14), darkSpine);
    pommel.rotation.x = Math.PI * 0.5;
    pommel.position.z = -0.125;
    bladeGroup.add(pommel);

    bladeGroup.position.y = 0.010;
    g.add(bladeGroup);
    return enableShadows(g);
  }

  // ---------- 4. C4 Satchel Charge (Dual M112 Bricks + Straps + Digital Receiver + Antenna) ----------
  function buildC4Model() {
    const g = new THREE.Group();
    const blockMat = mat(0x525748, 0.72, 0.08);
    const strapMat = mat(0x1f2328, 0.82, 0.08);
    const radioMat = mat(0x272d34, 0.36, 0.65);
    const screenMat = mat(0x19384a, 0.18, 0.2, { emissive: 0x2692c8, emissiveIntensity: 0.75 });
    const ledMat = mat(0xff3844, 0.2, 0.1, { emissive: 0xff2836, emissiveIntensity: 1.9 });

    // Dual explosive bricks
    const brickA = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.034, 0.084), blockMat);
    brickA.position.y = 0.017;
    g.add(brickA);

    // Retention straps
    for (const sx of [-0.044, 0.044]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.037, 0.088), strapMat);
      strap.position.set(sx, 0.0185, 0);
      g.add(strap);
    }

    // Remote receiver module mounted on top
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.048), radioMat);
    radio.position.set(0, 0.041, 0);
    g.add(radio);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.003, 0.018), screenMat);
    screen.position.set(-0.008, 0.0505, -0.006);
    g.add(screen);

    // Tactile numeric keypad keys
    const keyMat = mat(0x46505c, 0.45, 0.35);
    for (let kx = 0; kx < 3; kx++) {
      for (let kz = 0; kz < 2; kz++) {
        const key = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.003, 0.005), keyMat);
        key.position.set(-0.016 + kx * 0.008, 0.051, 0.008 + kz * 0.007);
        g.add(key);
      }
    }

    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 8, 8), ledMat);
    led.position.set(0.017, 0.052, -0.010);
    g.add(led);
    g.userData.ledMesh = led;

    // Short whip antenna
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.003, 0.055, 8), strapMat);
    ant.position.set(0.022, 0.072, 0.016);
    ant.rotation.z = -0.14;
    g.add(ant);

    return enableShadows(g);
  }

  // ---------- 5. Thermite Stick (Knurled Steel Ignition Tube + Magnesite Cap + Spark Ports) ----------
  function buildThermiteModel() {
    const g = new THREE.Group();
    const steelTube = mat(0x4b525c, 0.34, 0.80);
    const darkGrip = mat(0x20242a, 0.78, 0.14);
    const hazardRed = mat(0xb83526, 0.44, 0.22);
    const tipGlow = mat(0xff8a3c, 0.35, 0.3, { emissive: 0xff5a18, emissiveIntensity: 0.7 });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.076, 12), darkGrip);
    grip.position.y = 0.038;
    g.add(grip);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.016, 0.016, 12), hazardRed);
    collar.position.y = 0.084;
    g.add(collar);

    const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.095, 14), steelTube);
    canister.position.y = 0.138;
    g.add(canister);

    // Vent rings along thermite core
    for (const vy of [0.115, 0.145, 0.172]) {
      const vent = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0025, 6, 14), darkGrip);
      vent.rotation.x = Math.PI * 0.5;
      vent.position.y = vy;
      g.add(vent);
    }

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, 0.016, 12), tipGlow);
    head.position.y = 0.193;
    g.add(head);

    return enableShadows(g);
  }

  // ---------- 6. Claymore Mine (Curved Olive M18A1 Hull + Folding Scissor Legs + Twin Laser Emitters) ----------
  function buildClaymoreModel() {
    const g = new THREE.Group();
    const oliveHull = mat(0x3a4835, 0.60, 0.18);
    const legSteel = mat(0x282e36, 0.35, 0.80);
    const emitterMat = mat(0x181d23, 0.3, 0.6);
    const laserDot = mat(0xff2c38, 0.2, 0.1, { emissive: 0xff202d, emissiveIntensity: 2.2 });

    // Curved 3-segment M18A1 body
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.072, 0.026), oliveHull);
    center.position.y = 0.072;
    g.add(center);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.025), oliveHull);
    wingL.position.set(-0.058, 0.072, -0.006);
    wingL.rotation.y = 0.26;
    g.add(wingL);

    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.025), oliveHull);
    wingR.position.set(0.058, 0.072, -0.006);
    wingR.rotation.y = -0.26;
    g.add(wingR);

    // Top sight + dual detonator wells / laser tripwire pods
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.014), emitterMat);
    sight.position.set(0, 0.112, 0);
    g.add(sight);

    for (const ex of [-0.042, 0.042]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.018, 10), emitterMat);
      pod.position.set(ex, 0.114, 0.004);
      g.add(pod);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), laserDot);
      dot.position.set(ex, 0.116, 0.013);
      g.add(dot);
    }

    // Scissor wire legs grounded at y = 0
    for (const lx of [-0.046, 0.046]) {
      const legFront = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.052, 6), legSteel);
      legFront.position.set(lx, 0.022, 0.014);
      legFront.rotation.x = -0.38;
      g.add(legFront);
      const legBack = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.052, 6), legSteel);
      legBack.position.set(lx, 0.022, -0.014);
      legBack.rotation.x = 0.38;
      g.add(legBack);
    }

    return enableShadows(g);
  }

  // ---------- 7. Stim Shot (Military Auto-Injector Pen + Glowing Emerald Serum Vial + Plunger) ----------
  function buildStimModel() {
    const g = new THREE.Group();
    const shellMat = mat(0x2d343d, 0.42, 0.56);
    const gripMat = mat(0x1b1f25, 0.78, 0.12);
    const steelMat = mat(0xaab6c4, 0.22, 0.90);
    const serumMat = mat(0x28e8a2, 0.18, 0.10, { emissive: 0x16c986, emissiveIntensity: 1.35 });
    const capRed = mat(0xd83b3b, 0.45, 0.20);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.092, 14), shellMat);
    body.position.y = 0.056;
    g.add(body);

    const serum = new THREE.Mesh(new THREE.CylinderGeometry(0.0162, 0.0162, 0.036, 14), serumMat);
    serum.position.y = 0.068;
    g.add(serum);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 0.024, 14), gripMat);
    grip.position.y = 0.024;
    g.add(grip);

    const needleGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.014, 0.018, 12), steelMat);
    needleGuard.position.y = 0.009;
    g.add(needleGuard);

    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.016), shellMat);
    flange.position.y = 0.104;
    g.add(flange);

    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.024, 12), capRed);
    plunger.position.y = 0.118;
    g.add(plunger);

    return enableShadows(g);
  }

  // ---------- 8. Smoke Grenade (M18 Cylindrical Canister + Gray/Emerald Stripe + Spoon) ----------
  function buildSmokeModel() {
    const g = new THREE.Group();
    const canisterMat = mat(0x4c545b, 0.48, 0.42);
    const stripeMat = mat(0x37a879, 0.50, 0.16);
    const steelMat = mat(0x2b313a, 0.34, 0.78);
    const brassRing = mat(0xc7a356, 0.28, 0.88);

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.112, 18), canisterMat);
    cyl.position.y = 0.056;
    g.add(cyl);

    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0308, 0.0308, 0.018, 18), stripeMat);
    stripe.position.y = 0.080;
    g.add(stripe);

    const rimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.0315, 0.0315, 0.007, 18), steelMat);
    rimTop.position.y = 0.112;
    g.add(rimTop);

    const fuze = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.018, 12), steelMat);
    fuze.position.y = 0.123;
    g.add(fuze);

    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.072, 0.012), steelMat);
    spoon.position.set(0.035, 0.088, 0);
    spoon.rotation.z = 0.08;
    g.add(spoon);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 8, 14), brassRing);
    ring.position.set(-0.019, 0.124, 0);
    g.add(ring);

    return enableShadows(g);
  }

  // ---------- 9. Flashbang (M84 Perforated Hex-Port Steel Canister + Brass Ring) ----------
  function buildFlashbangModel() {
    const g = new THREE.Group();
    const darkBody = mat(0x232830, 0.38, 0.72);
    const steelCap = mat(0x7c8794, 0.26, 0.86);
    const goldBand = mat(0xd8b244, 0.38, 0.45);
    const portMat = mat(0x0b0e12, 0.85, 0.1);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.106, 8), darkBody);
    core.position.y = 0.056;
    g.add(core);

    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.014, 16), steelCap);
    capBot.position.y = 0.007;
    g.add(capBot);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.014, 16), steelCap);
    capTop.position.y = 0.109;
    g.add(capTop);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.010, 16), goldBand);
    band.position.y = 0.086;
    g.add(band);

    // Gas vent ports around body
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const port = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 8), portMat);
        port.rotation.z = Math.PI * 0.5;
        port.rotation.y = a;
        port.position.set(Math.cos(a) * 0.024, 0.036 + row * 0.028, Math.sin(a) * 0.024);
        g.add(port);
      }
    }

    const fuze = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.016), steelCap);
    fuze.position.y = 0.124;
    g.add(fuze);

    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.072, 0.011), darkBody);
    spoon.position.set(0.031, 0.086, 0);
    spoon.rotation.z = 0.07;
    g.add(spoon);

    return enableShadows(g);
  }

  // ---------- 10. Stun / Concussion Grenade (MK-141 Tactical Ribbed Blue-Band Canister) ----------
  function buildStunModel() {
    const g = new THREE.Group();
    const matteSlate = mat(0x2b323b, 0.56, 0.34);
    const blueBand = mat(0x3098e6, 0.40, 0.25);
    const steelTop = mat(0x6b7480, 0.30, 0.80);
    const brassRing = mat(0xc7a356, 0.28, 0.88);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.108, 16), matteSlate);
    body.position.y = 0.054;
    g.add(body);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.016, 16), blueBand);
    band.position.y = 0.076;
    g.add(band);

    for (const ry of [0.024, 0.048, 0.098]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0276, 0.0028, 8, 16), steelTop);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = ry;
      g.add(ring);
    }

    const fuze = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.018, 12), steelTop);
    fuze.position.y = 0.116;
    g.add(fuze);

    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.070, 0.011), matteSlate);
    spoon.position.set(0.032, 0.084, 0);
    spoon.rotation.z = 0.06;
    g.add(spoon);

    const pull = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0022, 8, 14), brassRing);
    pull.position.set(-0.018, 0.118, 0);
    g.add(pull);

    return enableShadows(g);
  }

  // ---------- 11. Curved CoD Ceramic Ballistic Armor Plate (SAPI Cut) ----------
  function buildArmorPlateModel(opts) {
    const g = new THREE.Group();
    const glowing = Boolean(opts && opts.worldDrop);
    const ceramicMat = mat(glowing ? 0x1e6bb0 : 0x202730, 0.46, 0.24, glowing ? {
      emissive: 0x1668b8,
      emissiveIntensity: 0.48
    } : {});
    const trimMat = mat(glowing ? 0x62d2ff : 0x2b6ea3, 0.30, 0.45, glowing ? {
      emissive: 0x38beff,
      emissiveIntensity: 0.85
    } : {});
    const corduraMat = mat(0x161b22, 0.85, 0.05);

    // SAPI shooter's-cut chamfered ballistic plate shape
    const shape = new THREE.Shape();
    shape.moveTo(-0.088, 0);
    shape.lineTo(0.088, 0);
    shape.lineTo(0.088, 0.145);
    shape.lineTo(0.044, 0.205);
    shape.lineTo(-0.044, 0.205);
    shape.lineTo(-0.088, 0.145);
    shape.closePath();

    const plateGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2
    });
    plateGeo.translate(0, 0, -0.009);
    const plateMesh = new THREE.Mesh(plateGeo, ceramicMat);
    g.add(plateMesh);

    // Tactical blue strike-face edge stripe, level-IV stencil bar & nylon carrier pull-tab
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.018, 0.026), trimMat);
    bar1.position.set(0, 0.125, 0);
    g.add(bar1);

    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.012, 0.026), corduraMat);
    bar2.position.set(0, 0.075, 0);
    g.add(bar2);

    const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.008), corduraMat);
    pullTab.position.set(0, 0.214, 0);
    g.add(pullTab);

    if (glowing) {
      g.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = true;
        }
      });
      return g;
    }
    return enableShadows(g);
  }

  // ---------- 12. Ground Scavenger & Equipment Drop Pack (Bottom-Center Grounded) ----------
  function buildScavengeDropModel(hasPlate, hasAmmo) {
    const g = new THREE.Group();
    const showPlate = Boolean(hasPlate);
    const showAmmo = hasAmmo !== false;

    if (showPlate) {
      const plate = buildArmorPlateModel({ worldDrop: true });
      plate.scale.setScalar(1.85);
      plate.rotation.x = -Math.PI * 0.5;
      plate.position.set(-0.18, 0.028, 0.16);
      g.add(plate);
    }

    if (showAmmo) {
      const pouchMat = mat(0x384635, 0.78, 0.10, { emissive: 0x264d2c, emissiveIntensity: 0.22 });
      const flapMat = mat(0x2b3629, 0.82, 0.08);
      const buckleMat = mat(0xf0b84a, 0.32, 0.55, { emissive: 0xffb84d, emissiveIntensity: 0.55 });
      const grenBodyMat = mat(0x4a5e42, 0.68, 0.18, { emissive: 0x2d4224, emissiveIntensity: 0.2 });
      const grenBandMat = mat(0xf0c243, 0.35, 0.45, { emissive: 0xe6ad2e, emissiveIntensity: 0.45 });
      const canMat = mat(0x52606e, 0.48, 0.42);
      const canStripeMat = mat(0x4bc8ff, 0.32, 0.35, { emissive: 0x2bb8ff, emissiveIntensity: 0.6 });

      const ox = showPlate ? 0.14 : 0;
      // Chunky tactical scavenger satchel lying flat on ground (y = 0..0.17)
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.26), pouchMat);
      pouch.position.set(ox, 0.08, 0);
      g.add(pouch);

      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.045, 0.24), flapMat);
      flap.position.set(ox, 0.165, -0.01);
      g.add(flap);

      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.275), buckleMat);
      clasp.position.set(ox, 0.125, 0);
      g.add(clasp);

      // Dropped frag grenade resting flat beside the satchel
      const frag = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), grenBodyMat);
      frag.scale.set(1.0, 1.15, 1.0);
      frag.position.set(ox - 0.25, 0.068, 0.06);
      g.add(frag);
      const fragBand = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.070, 0.022, 10), grenBandMat);
      fragBand.position.set(ox - 0.25, 0.082, 0.06);
      g.add(fragBand);
      const fragFuze = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.045, 8), buckleMat);
      fragFuze.position.set(ox - 0.25, 0.155, 0.06);
      g.add(fragFuze);

      // Dropped tactical canister lying on its side next to the pouch
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.19, 10), canMat);
      can.rotation.z = Math.PI * 0.5;
      can.rotation.y = 0.35;
      can.position.set(ox + 0.24, 0.050, -0.08);
      g.add(can);
      const canStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.051, 0.045, 10), canStripeMat);
      canStripe.rotation.z = Math.PI * 0.5;
      canStripe.rotation.y = 0.35;
      canStripe.position.set(ox + 0.24, 0.050, -0.08);
      g.add(canStripe);
    }

    // Subtle flat grounded locator ring (zero floating, polygonOffset prevents Z-fighting)
    const ringMat = new THREE.MeshBasicMaterial({
      color: showPlate ? 0x38b6ff : 0xffb84d,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.39, 20), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.015;
    g.add(ring);

    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
      }
    });
    return g;
  }

  function createEquipmentModel(id, opts) {
    switch (id) {
      case 'frag': return buildFragModel();
      case 'semtex': return buildSemtexModel();
      case 'throwing_knife': return buildThrowingKnifeModel();
      case 'c4': return buildC4Model();
      case 'thermite': return buildThermiteModel();
      case 'claymore': return buildClaymoreModel();
      case 'stim': return buildStimModel();
      case 'smoke': return buildSmokeModel();
      case 'flashbang': return buildFlashbangModel();
      case 'stun': return buildStunModel();
      case 'armor_plate': return buildArmorPlateModel(opts);
      default: return buildFragModel();
    }
  }

  const EquipmentModels = {
    createEquipmentModel,
    buildArmorPlateModel,
    buildScavengeDropModel
  };

  root.EquipmentModels = EquipmentModels;
  VI.EquipmentModels = EquipmentModels;
})(typeof self !== 'undefined' ? self : globalThis);
