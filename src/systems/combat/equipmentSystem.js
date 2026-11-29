// VELOCITY — World-Space Lethal & Tactical Equipment Simulation, Smoke LOS, Flash/Stun FX & Ground Drops (UMD)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.EquipmentSystem = factory(root);
  }
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';

  // ---------- Pure Unit-Testable Math Helpers ----------
  function computeArmorDamage(rawDamage, currentArmor, currentHp, opts) {
    const o = opts || {};
    const dmg = Math.max(0, Number(rawDamage) || 0);
    let armor = Math.max(0, Number(currentArmor) || 0);
    let hp = Math.max(0, Number(currentHp) || 0);
    if (dmg <= 0) {
      return { armor, hp, armorAbsorbed: 0, hpDamage: 0, hitArmor: false, armorCracked: false };
    }
    if (o.bypassArmor || armor <= 0) {
      const hpDamage = Math.min(hp, dmg);
      hp = Math.max(0, hp - dmg);
      return { armor, hp, armorAbsorbed: 0, hpDamage, hitArmor: false, armorCracked: false };
    }
    // CoD-style armor: ballistic plates absorb damage cleanly before health takes overflow
    const absorbRatio = Number.isFinite(o.armorPen) && o.armorPen > 1.0 ? Math.max(0.75, 1 / o.armorPen) : 1.0;
    const toArmor = dmg * absorbRatio;
    const armorAbsorbed = Math.min(armor, toArmor);
    const prevArmor = armor;
    armor = Math.max(0, armor - armorAbsorbed);
    const overflow = Math.max(0, dmg - armorAbsorbed);
    const hpDamage = Math.min(hp, overflow);
    hp = Math.max(0, hp - overflow);
    const armorCracked = prevArmor > 0 && armor <= 0.001;
    return {
      armor: Math.round(armor * 100) / 100,
      hp: Math.round(hp * 100) / 100,
      armorAbsorbed: Math.round(armorAbsorbed * 100) / 100,
      hpDamage: Math.round(hpDamage * 100) / 100,
      hitArmor: armorAbsorbed > 0.01,
      armorCracked
    };
  }

  function computeExplosiveFalloff(distance, radius, maxDamage, minRatio) {
    const r = Math.max(0.1, Number(radius) || 6.0);
    const d = Math.max(0, Number(distance) || 0);
    if (d >= r) return 0;
    const frac = 1 - d / r;
    const floorMul = Number.isFinite(minRatio) ? minRatio : 0.22;
    return Math.round(maxDamage * (floorMul + (1 - floorMul) * frac * frac));
  }

  function segmentIntersectsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, radius) {
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const abLenSq = abx * abx + aby * aby + abz * abz;
    let t = abLenSq > 1e-8 ? (acx * abx + acy * aby + acz * abz) / abLenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const px = ax + abx * t - cx;
    const py = ay + aby * t - cy;
    const pz = az + abz * t - cz;
    return (px * px + py * py + pz * pz) <= radius * radius;
  }

  if (!root.THREE || typeof document === 'undefined') {
    return {
      computeArmorDamage,
      computeExplosiveFalloff,
      segmentIntersectsSphere
    };
  }

  const THREE = root.THREE;
  const _ray = new THREE.Raycaster();
  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _tmpC = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  let worldScene = null;
  let eqGroup = null;
  const entities = [];     // Active thrown/planted lethals & tacticals
  const smokeClouds = [];  // Active volumetric smoke clouds (for rendering + bot LOS blocking)
  const burnZones = [];    // Active thermite burn patches
  const pickups = [];      // Dropped Armor Plates, Scavenger Packs, and Retrievable Throwing Knives
  const flashBursts = [];  // Short-lived explosion / flash / smoke ring visuals

  let nextEntityId = 1;

  // Player screen/status FX driven by tacticals
  const playerFx = {
    flashAlpha: 0,       // 0..1 classic CoD bright whiteout
    flashDuration: 0,
    flashTimer: 0,
    stunIntensity: 0,    // 0..1 concussion blur/slow/turn suppression
    stunTimer: 0,
    stimTimer: 0,        // >0 rapid heal + speed surge
    stimDuration: 3.5,
    empPulse: 0
  };

  function ensureInit(scene) {
    if (!scene) return;
    if (worldScene === scene && eqGroup) return;
    worldScene = scene;
    eqGroup = new THREE.Group();
    eqGroup.name = 'equipment_world_group';
    worldScene.add(eqGroup);
  }

  function disposeObj(obj) {
    if (!obj) return;
    obj.traverse((c) => {
      if (c.geometry && !c.geometry._shared) {
        try { c.geometry.dispose(); } catch (_) {}
      }
      if (c.material) {
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        for (const m of mats) {
          if (m && !m._shared) {
            try { m.dispose(); } catch (_) {}
          }
        }
      }
    });
  }

  function clearAll() {
    for (const e of entities) {
      if (e.mesh && eqGroup) eqGroup.remove(e.mesh);
      disposeObj(e.mesh);
    }
    entities.length = 0;
    for (const s of smokeClouds) {
      if (s.group && eqGroup) eqGroup.remove(s.group);
      disposeObj(s.group);
    }
    smokeClouds.length = 0;
    for (const b of burnZones) {
      if (b.group && eqGroup) eqGroup.remove(b.group);
      disposeObj(b.group);
    }
    burnZones.length = 0;
    for (const p of pickups) {
      if (p.mesh && eqGroup) eqGroup.remove(p.mesh);
      disposeObj(p.mesh);
    }
    pickups.length = 0;
    for (const f of flashBursts) {
      if (f.mesh && eqGroup) eqGroup.remove(f.mesh);
      disposeObj(f.mesh);
    }
    flashBursts.length = 0;
    resetPlayerFx();
  }

  function resetPlayerFx() {
    playerFx.flashAlpha = 0;
    playerFx.flashTimer = 0;
    playerFx.flashDuration = 0;
    playerFx.stunIntensity = 0;
    playerFx.stunTimer = 0;
    playerFx.stimTimer = 0;
    playerFx.empPulse = 0;
  }

  function getSpec(kind, id) {
    const ES = root.EquipmentSpecs;
    if (!ES) return null;
    if (kind === 'tactical') return ES.getTactical ? ES.getTactical(id) : null;
    return ES.getLethal ? ES.getLethal(id) : null;
  }

  function buildWorldMesh(itemId) {
    const EM = root.EquipmentModels;
    if (EM && typeof EM.createEquipmentModel === 'function') {
      const m = EM.createEquipmentModel(itemId);
      m.scale.setScalar(itemId === 'claymore' ? 1.35 : itemId === 'c4' ? 1.25 : 1.15);
      return m;
    }
    return new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x4f5e42, roughness: 0.55, metalness: 0.35 })
    );
  }

  function spawnVisualBurst(pos, colorHex, maxRadius, duration, additive) {
    if (!eqGroup) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mat);
    mesh.position.copy(pos);
    eqGroup.add(mesh);
    flashBursts.push({ mesh, age: 0, duration: Math.max(0.12, duration || 0.34), maxRadius: maxRadius || 4.0 });
  }

  function spawnSmokeCloud(pos, durationSec) {
    if (!eqGroup) return;
    const group = new THREE.Group();
    group.position.copy(pos);
    group.position.y += 0.45;
    const puffs = [];
    const puffGeo = new THREE.IcosahedronGeometry(1.15, 1);
    const count = 13;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xd2dbe3 : (i % 2 === 0 ? 0xb7c2cc : 0x9aa6b2),
        roughness: 0.96,
        metalness: 0.0,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      });
      const m = new THREE.Mesh(puffGeo, mat);
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.4;
      const rad = i === 0 ? 0 : (1.1 + (i % 4) * 0.68);
      const h = i === 0 ? 1.6 : (0.55 + (i % 3) * 1.15);
      m.position.set(Math.cos(ang) * rad, h, Math.sin(ang) * rad);
      m.scale.setScalar(0.4);
      group.add(m);
      puffs.push({
        mesh: m,
        baseX: m.position.x,
        baseY: m.position.y,
        baseZ: m.position.z,
        targetScale: 1.15 + (i % 3) * 0.45,
        phase: i * 1.17
      });
    }
    eqGroup.add(group);
    smokeClouds.push({
      group,
      pos: pos.clone().add(new THREE.Vector3(0, 1.5, 0)),
      radius: 4.8,
      age: 0,
      duration: Math.max(4.0, Number(durationSec) || 10.0),
      puffs
    });
  }

  function spawnBurnZone(pos, ownerUid, ownerTeam, isLocal, durationSec) {
    if (!eqGroup) return;
    const group = new THREE.Group();
    group.position.copy(pos);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 0.35, 12), coreMat);
    core.position.y = 0.16;
    group.add(core);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff5a18,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.05;
    group.add(ring);

    const sparks = [];
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe9a6, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.24, 0.06);
    for (let i = 0; i < 12; i++) {
      const sm = new THREE.Mesh(sparkGeo, sparkMat);
      group.add(sm);
      sparks.push({ mesh: sm, phase: i * 0.52, angle: (i / 12) * Math.PI * 2, rad: 0.4 + (i % 4) * 0.65 });
    }

    eqGroup.add(group);
    burnZones.push({
      group,
      core,
      ring,
      sparks,
      pos: pos.clone(),
      radius: 3.6,
      ownerUid: ownerUid || 'local',
      ownerTeam: ownerTeam || '',
      isLocal: Boolean(isLocal),
      age: 0,
      duration: Math.max(2.0, Number(durationSec) || 5.5),
      tickAcc: 0
    });
  }

  const MAX_GROUND_PICKUPS = 14;
  const _dropDownDir = typeof THREE !== 'undefined' ? new THREE.Vector3(0, -1, 0) : null;
  const _dropOrigin = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  const _floorCandidates = [];
  let cachedSolidMeshes = null;

  function snapToFloorY(x, startY, z, extraSolids) {
    const solids = Array.isArray(extraSolids) && extraSolids.length
      ? extraSolids
      : (Array.isArray(cachedSolidMeshes) && cachedSolidMeshes.length
        ? cachedSolidMeshes
        : (typeof solidMeshes !== 'undefined' && Array.isArray(solidMeshes) ? solidMeshes : (Array.isArray(root.solidMeshes) ? root.solidMeshes : null)));
    if (!solids || !solids.length || !_dropDownDir || !_dropOrigin) {
      return startY - 1.15;
    }
    _floorCandidates.length = 0;
    for (let i = 0; i < solids.length; i++) {
      const m = solids[i];
      if (!m || !m.visible) continue;
      const box = m.userData && m.userData.worldBox;
      if (box) {
        if (x < box.min.x - 0.1 || x > box.max.x + 0.1 || z < box.min.z - 0.1 || z > box.max.z + 0.1) continue;
        if (box.min.y > startY + 0.1 || box.max.y < startY - 24.0) continue;
      }
      _floorCandidates.push(m);
    }
    if (_floorCandidates.length === 0) return startY - 1.15;
    _dropOrigin.set(x, startY, z);
    _ray.set(_dropOrigin, _dropDownDir);
    _ray.near = 0.02;
    _ray.far = 24.0;
    const hits = _ray.intersectObjects(_floorCandidates, false);
    if (hits && hits.length) {
      return hits[0].point.y;
    }
    return startY - 1.15;
  }

  function spawnGroundPickup(kind, pos, extra) {
    if (!eqGroup || !pos) return null;
    const EM = root.EquipmentModels;
    const floorY = snapToFloorY(pos.x, pos.y + 1.15, pos.z, extra && extra.solidMeshes);
    const yaw = (extra && Number.isFinite(extra.yaw)) ? extra.yaw : (Math.random() * Math.PI * 2);

    const wrapper = new THREE.Group();
    let targetScale = 1.0;

    if (kind === 'armor_plate') {
      const plate = EM && typeof EM.buildArmorPlateModel === 'function'
        ? EM.buildArmorPlateModel({ worldDrop: true })
        : new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.04), new THREE.MeshStandardMaterial({ color: 0x38b6ff, emissive: 0x164e7a, emissiveIntensity: 0.7 }));
      // Lay ballistic plate flat on its back on the floor, scaled up for instant battlefield readability
      plate.scale.setScalar(2.4);
      plate.rotation.x = -Math.PI * 0.5;
      plate.position.set(0, 0.032, 0.24);
      wrapper.add(plate);

      // Subtle grounded cyan indicator ring flush on the floor (zero floating!)
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.34, 0.43, 20),
        new THREE.MeshBasicMaterial({
          color: 0x38b6ff,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1
        })
      );
      halo.rotation.x = -Math.PI * 0.5;
      halo.position.y = 0.014;
      wrapper.add(halo);
    } else if (kind === 'throwing_knife') {
      const knife = buildWorldMesh('throwing_knife');
      knife.scale.setScalar(1.65);
      knife.rotation.x = Math.PI * 0.34;
      knife.position.y = 0.08;
      wrapper.add(knife);
    } else {
      const pack = EM && typeof EM.buildScavengeDropModel === 'function'
        ? EM.buildScavengeDropModel(false, true)
        : new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.34), new THREE.MeshStandardMaterial({ color: 0x55d6ff, emissive: 0x1a5e7a, emissiveIntensity: 0.6 }));
      pack.scale.setScalar(1.45);
      wrapper.add(pack);
    }

    wrapper.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
      }
    });

    // Brief realistic drop from death torso height onto the snapped floor (zero floating/bobbing!)
    const startY = Math.max(floorY + 0.005, Math.min(pos.y + 0.45, floorY + 1.35));
    wrapper.position.set(pos.x, startY, pos.z);
    wrapper.rotation.y = yaw;
    eqGroup.add(wrapper);

    const p = {
      id: nextEntityId++,
      kind, // 'armor_plate' | 'scavenge' | 'throwing_knife'
      mesh: wrapper,
      floorY: floorY + 0.005,
      velY: startY > floorY + 0.02 ? -1.4 : 0,
      settled: startY <= floorY + 0.02,
      baseScale: targetScale,
      pos: new THREE.Vector3(pos.x, floorY + 0.005, pos.z),
      age: 0,
      maxAge: kind === 'throwing_knife' ? 18 : 12,
      ownerUid: (extra && extra.ownerUid) || ''
    };
    if (p.settled) {
      wrapper.updateMatrix();
      wrapper.matrixAutoUpdate = false;
    }
    pickups.push(p);

    // Strict active drop cap so intense TDM gunfights never accumulate lag
    while (pickups.length > MAX_GROUND_PICKUPS) {
      const oldest = pickups.shift();
      if (oldest && oldest.mesh && eqGroup) eqGroup.remove(oldest.mesh);
      disposeObj(oldest && oldest.mesh);
    }
    return p;
  }

  function spawnEnemyDeathDrops(pos, opts) {
    if (!eqGroup || !pos) return;
    const o = opts || {};
    if (o.armorEnabled === false) return;
    const ang = Math.random() * Math.PI * 2;
    const platePos = new THREE.Vector3(pos.x, pos.y, pos.z);
    spawnGroundPickup('armor_plate', platePos, { solidMeshes: o.solidMeshes, yaw: ang });
  }

  function throwEquipment(params) {
    const p = params || {};
    if (!eqGroup) return null;
    const kind = p.kind === 'tactical' ? 'tactical' : 'lethal';
    const itemId = String(p.itemId || (kind === 'tactical' ? 'flashbang' : 'frag'));
    const spec = getSpec(kind, itemId) || {};
    const origin = p.origin ? p.origin.clone() : new THREE.Vector3();
    const dir = p.dir ? p.dir.clone().normalize() : new THREE.Vector3(0, 0, -1);

    // Stim Shot is instant self-use (no world projectile)
    if (itemId === 'stim') {
      if (p.isLocal) {
        playerFx.stimTimer = Number(spec.durationSec) || 3.5;
        playerFx.stimDuration = playerFx.stimTimer;
        if (root.WeaponAudio && typeof root.WeaponAudio.stimInject === 'function') {
          root.WeaponAudio.stimInject();
        }
      }
      return { instant: true, itemId: 'stim' };
    }

    // Claymore plants directly on the floor ahead of the player
    if (itemId === 'claymore') {
      const placePos = origin.clone();
      placePos.y -= 1.25;
      const fwdHoriz = new THREE.Vector3(dir.x, 0, dir.z);
      if (fwdHoriz.lengthSq() < 1e-4) fwdHoriz.set(0, 0, -1);
      fwdHoriz.normalize();
      placePos.addScaledVector(fwdHoriz, 1.35);
      // Raycast straight down to snap onto floor
      if (Array.isArray(p.solidMeshes) && p.solidMeshes.length) {
        _tmpA.set(placePos.x, origin.y, placePos.z);
        _ray.set(_tmpA, new THREE.Vector3(0, -1, 0));
        _ray.near = 0.05;
        _ray.far = 4.5;
        const hits = _ray.intersectObjects(p.solidMeshes, false);
        if (hits && hits.length) {
          placePos.y = hits[0].point.y + 0.04;
        }
      }
      const mesh = buildWorldMesh('claymore');
      mesh.position.copy(placePos);
      const yaw = Math.atan2(fwdHoriz.x, fwdHoriz.z);
      mesh.rotation.y = yaw;
      eqGroup.add(mesh);
      const ent = {
        id: nextEntityId++,
        kind: 'lethal',
        itemId: 'claymore',
        spec,
        mesh,
        pos: placePos.clone(),
        vel: new THREE.Vector3(),
        forward: fwdHoriz.clone(),
        ownerUid: p.ownerUid || 'local',
        ownerName: p.ownerName || 'RUNNER',
        ownerTeam: p.ownerTeam || '',
        isLocal: Boolean(p.isLocal),
        stuck: true,
        armed: false,
        armTimer: Number(spec.armDelaySec) || 0.75,
        fuseTimer: 999,
        age: 0,
        maxAge: 65,
        beepTimer: 0
      };
      entities.push(ent);
      if (root.WeaponAudio && typeof root.WeaponAudio.playWorkbenchSnap === 'function') {
        root.WeaponAudio.playWorkbenchSnap(false);
      }
      return ent;
    }

    const speed = Number(spec.throwSpeed) || (itemId === 'throwing_knife' ? 42 : itemId === 'c4' ? 14.5 : 22);
    const vel = dir.clone().multiplyScalar(speed);
    if (itemId !== 'throwing_knife') {
      vel.y += 3.2;
    }
    if (p.inheritedVel) {
      vel.addScaledVector(p.inheritedVel, 0.28);
    }

    const mesh = buildWorldMesh(itemId);
    const startPos = origin.clone().addScaledVector(dir, 0.55);
    mesh.position.copy(startPos);
    if (itemId === 'throwing_knife') {
      mesh.lookAt(startPos.clone().add(dir));
    }
    eqGroup.add(mesh);

    const cookedSec = Math.max(0, Number(p.cookedSec) || 0);
    const baseFuse = Number(spec.fuseSec) || (itemId === 'semtex' ? 2.2 : itemId === 'frag' ? 3.5 : 1.4);
    const fuseTimer = itemId === 'c4' || itemId === 'throwing_knife' ? 999 : Math.max(0.08, baseFuse - cookedSec);

    const ent = {
      id: nextEntityId++,
      kind,
      itemId,
      spec,
      mesh,
      pos: startPos.clone(),
      vel,
      forward: dir.clone(),
      ownerUid: p.ownerUid || 'local',
      ownerName: p.ownerName || 'RUNNER',
      ownerTeam: p.ownerTeam || '',
      isLocal: Boolean(p.isLocal),
      stuck: false,
      stuckBot: null,
      stuckOffset: null,
      fuseTimer,
      age: 0,
      maxAge: itemId === 'c4' ? 75 : 15,
      beepTimer: 0.3,
      spinRate: itemId === 'throwing_knife' ? 22 : 7.5
    };
    entities.push(ent);
    return ent;
  }

  function hasPlantedC4(ownerUid) {
    const uid = ownerUid || 'local';
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.itemId === 'c4' && e.ownerUid === uid) return true;
    }
    return false;
  }

  function detonatePlantedC4(ownerUid, callbacks) {
    const uid = ownerUid || 'local';
    let count = 0;
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      if (e.itemId === 'c4' && e.ownerUid === uid) {
        detonateEntity(e, callbacks);
        removeEntityAt(i);
        count++;
      }
    }
    if (count > 0 && root.WeaponAudio && typeof root.WeaponAudio.c4Clacker === 'function') {
      root.WeaponAudio.c4Clacker();
    }
    return count;
  }

  function removeEntityAt(idx) {
    const e = entities[idx];
    if (!e) return;
    if (e.mesh && eqGroup) eqGroup.remove(e.mesh);
    disposeObj(e.mesh);
    entities.splice(idx, 1);
  }

  function applyFlashToLocalPlayer(pos, radius, playerPos, playerDir, battleHardened) {
    if (!playerPos) return;
    const dist = pos.distanceTo(playerPos);
    if (dist > radius) return;
    let falloff = 1 - (dist / radius);
    falloff = Math.max(0.15, Math.min(1, falloff));
    // Facing factor: looking directly at flash = full classic CoD bright whiteout; looking away = lighter flash
    let facingMul = 0.55;
    if (playerDir) {
      _tmpA.subVectors(pos, playerPos).normalize();
      const dot = _tmpA.dot(playerDir);
      facingMul = dot > 0.15 ? 1.0 : (dot > -0.35 ? 0.72 : 0.42);
    }
    const perkMul = battleHardened ? 0.45 : 1.0;
    const intensity = Math.min(1, (0.55 + falloff * 0.65) * facingMul * perkMul);
    const dur = (1.9 + falloff * 2.1) * facingMul * perkMul;
    playerFx.flashAlpha = Math.max(playerFx.flashAlpha, Math.min(1, intensity * 1.15));
    playerFx.flashDuration = Math.max(playerFx.flashDuration, dur);
    playerFx.flashTimer = Math.max(playerFx.flashTimer, dur);
    if (root.WeaponAudio && typeof root.WeaponAudio.flashbangTinnitus === 'function') {
      root.WeaponAudio.flashbangTinnitus(intensity);
    }
  }

  function applyStunToLocalPlayer(pos, radius, playerPos, battleHardened) {
    if (!playerPos) return;
    const dist = pos.distanceTo(playerPos);
    if (dist > radius) return;
    const falloff = Math.max(0.32, 1 - dist / radius);
    const perkMul = battleHardened ? 0.45 : 1.0;
    const dur = (2.1 + falloff * 1.7) * perkMul;
    playerFx.stunIntensity = Math.max(playerFx.stunIntensity, Math.min(1, falloff * 1.05 * perkMul));
    playerFx.stunTimer = Math.max(playerFx.stunTimer, dur);
    if (root.WeaponAudio && typeof root.WeaponAudio.stunPop === 'function') {
      root.WeaponAudio.stunPop();
    }
  }

  function detonateEntity(e, ctx) {
    const c = ctx || {};
    const pos = e.pos;
    const spec = e.spec || {};
    const WA = root.WeaponAudio;

    if (e.itemId === 'smoke') {
      spawnSmokeCloud(pos, spec.durationSec || 10.0);
      spawnVisualBurst(pos, 0xcad4de, 3.2, 0.45, false);
      if (WA && typeof WA.stunPop === 'function') WA.stunPop();
      return;
    }

    if (e.itemId === 'flashbang') {
      const r = Number(spec.radius) || 12.5;
      spawnVisualBurst(pos, 0xffffff, 5.2, 0.28, true);
      if (WA && typeof WA.stunPop === 'function') WA.stunPop();
      if (c.playerPos) {
        applyFlashToLocalPlayer(pos, r, c.playerPos, c.playerDir, Boolean(c.hasBattleHardened));
      }
      if (typeof c.onTacticalAffectBots === 'function') {
        c.onTacticalAffectBots('flashbang', pos, r, e.ownerUid, e.ownerTeam);
      }
      return;
    }

    if (e.itemId === 'stun') {
      const r = Number(spec.radius) || 9.5;
      spawnVisualBurst(pos, 0x8ad8ff, 4.4, 0.30, true);
      if (WA && typeof WA.stunPop === 'function') WA.stunPop();
      if (c.playerPos) {
        applyStunToLocalPlayer(pos, r, c.playerPos, Boolean(c.hasBattleHardened));
      }
      if (typeof c.onTacticalAffectBots === 'function') {
        c.onTacticalAffectBots('stun', pos, r, e.ownerUid, e.ownerTeam);
      }
      return;
    }

    if (e.itemId === 'thermite') {
      spawnBurnZone(pos, e.ownerUid, e.ownerTeam, e.isLocal, spec.durationSec || 5.5);
      spawnVisualBurst(pos, 0xffaa38, 3.4, 0.34, true);
      if (WA && typeof WA.explosion === 'function') WA.explosion(0.75);
      return;
    }

    // Lethal Explosives: Frag, Semtex, C4, Claymore
    const radius = Number(spec.radius) || 7.2;
    const maxDmg = Number(spec.maxDamage) || 165;
    spawnVisualBurst(pos, e.itemId === 'c4' ? 0xff7c2a : 0xffaa44, radius * 0.72, 0.38, true);
    if (WA && typeof WA.explosion === 'function') WA.explosion(1.1);
    if (typeof c.onExplosiveDamage === 'function') {
      c.onExplosiveDamage({
        pos: pos.clone(),
        radius,
        maxDamage: maxDmg,
        weaponId: e.itemId,
        ownerUid: e.ownerUid,
        ownerName: e.ownerName,
        ownerTeam: e.ownerTeam,
        isLocal: e.isLocal,
        isDirectional: e.itemId === 'claymore',
        forward: e.forward ? e.forward.clone() : null
      });
    }
  }

  function update(dt, ctx) {
    const delta = Math.min(0.05, Math.max(0, Number(dt) || 0));
    if (!delta) return;
    const c = ctx || {};
    const solids = Array.isArray(c.solidMeshes) ? c.solidMeshes : [];
    if (solids.length) cachedSolidMeshes = solids;
    if (
      pickups.length === 0 &&
      entities.length === 0 &&
      smokeClouds.length === 0 &&
      burnZones.length === 0 &&
      flashBursts.length === 0 &&
      playerFx.flashTimer <= 0 &&
      playerFx.stunTimer <= 0 &&
      playerFx.stimTimer <= 0
    ) {
      return;
    }
    const bots = Array.isArray(c.bots) ? c.bots : [];

    // 1. Update player tactical FX timers (Flashbang whiteout, Stun slow, Stim surge)
    if (playerFx.flashTimer > 0) {
      playerFx.flashTimer = Math.max(0, playerFx.flashTimer - delta);
      const frac = playerFx.flashDuration > 0 ? (playerFx.flashTimer / playerFx.flashDuration) : 0;
      // Classic CoD hold-then-fade curve: stays blinding white for first 45% then fades
      playerFx.flashAlpha = frac > 0.55 ? 1.0 : Math.max(0, frac / 0.55);
    } else {
      playerFx.flashAlpha = 0;
    }
    if (playerFx.stunTimer > 0) {
      playerFx.stunTimer = Math.max(0, playerFx.stunTimer - delta);
      if (playerFx.stunTimer <= 0) playerFx.stunIntensity = 0;
      else playerFx.stunIntensity = Math.min(playerFx.stunIntensity, Math.max(0.15, playerFx.stunTimer / 2.6));
    } else {
      playerFx.stunIntensity = 0;
    }
    if (playerFx.stimTimer > 0) {
      playerFx.stimTimer = Math.max(0, playerFx.stimTimer - delta);
    }

    // 2. Update thrown / planted equipment entities
    for (let i = entities.length - 1; i >= 0; i--) {
      const e = entities[i];
      e.age += delta;
      if (e.age >= e.maxAge) {
        removeEntityAt(i);
        continue;
      }

      // Semtex / C4 LED blinking
      if (e.itemId === 'semtex' || e.itemId === 'c4') {
        e.beepTimer -= delta;
        const interval = e.itemId === 'semtex' ? Math.max(0.09, e.fuseTimer * 0.18) : 0.75;
        if (e.beepTimer <= 0) {
          e.beepTimer = interval;
          const led = e.mesh && e.mesh.userData && e.mesh.userData.blinkLed;
          if (led && led.material) {
            led.material.emissiveIntensity = led.material.emissiveIntensity > 1.0 ? 0.15 : 2.8;
          }
          if (e.itemId === 'semtex' && root.WeaponAudio && typeof root.WeaponAudio.semtexStick === 'function' && e.stuck) {
            root.WeaponAudio.semtexStick();
          }
        }
      }

      // Claymore arming & frontal laser tripwire trigger
      if (e.itemId === 'claymore') {
        if (!e.armed) {
          e.armTimer -= delta;
          if (e.armTimer <= 0) e.armed = true;
        } else {
          let triggered = false;
          // Check enemy bots in frontal 95-degree cone within 4.0m
          for (let bi = 0; bi < bots.length; bi++) {
            const b = bots[bi];
            if (!b || !b.alive) continue;
            if (b.uid === e.ownerUid) continue;
            if (e.ownerTeam && b.team && b.team === e.ownerTeam) continue;
            _tmpA.set(b.pos.x - e.pos.x, (b.pos.y + 0.9) - e.pos.y, b.pos.z - e.pos.z);
            const d = _tmpA.length();
            if (d < 4.0) {
              _tmpA.normalize();
              if (_tmpA.dot(e.forward) > 0.35) {
                triggered = true;
                break;
              }
            }
          }
          // Check local player if enemy placed it
          if (!triggered && !e.isLocal && c.playerPos) {
            _tmpA.subVectors(c.playerPos, e.pos);
            if (_tmpA.length() < 3.8) {
              _tmpA.normalize();
              if (_tmpA.dot(e.forward) > 0.35) triggered = true;
            }
          }
          if (triggered) {
            if (root.WeaponAudio && typeof root.WeaponAudio.claymoreClick === 'function') {
              root.WeaponAudio.claymoreClick();
            }
            detonateEntity(e, c);
            removeEntityAt(i);
            continue;
          }
        }
        continue;
      }

      // Follow bot if Semtex or Thermite stuck to a bot
      if (e.stuck && e.stuckBot) {
        if (e.stuckBot.alive && e.stuckBot.pos) {
          e.pos.set(
            e.stuckBot.pos.x + (e.stuckOffset ? e.stuckOffset.x : 0),
            e.stuckBot.pos.y + (e.stuckOffset ? e.stuckOffset.y : 1.05),
            e.stuckBot.pos.z + (e.stuckOffset ? e.stuckOffset.z : 0)
          );
          if (e.mesh) e.mesh.position.copy(e.pos);
        } else {
          e.stuckBot = null;
          e.stuck = false;
        }
      }

      // Ballistic / bounce physics for flying entities
      if (!e.stuck) {
        const grav = e.itemId === 'throwing_knife' ? 14.5 : 22.0;
        e.vel.y -= grav * delta;
        const stepLen = e.vel.length() * delta;
        if (stepLen > 1e-4) {
          _tmpB.copy(e.vel).normalize();

          // Check direct hit on bots (Throwing Knife instant 1-hit kill, Semtex/Thermite stick!)
          let hitBot = null;
          for (let bi = 0; bi < bots.length; bi++) {
            const b = bots[bi];
            if (!b || !b.alive || b.uid === e.ownerUid) continue;
            if (e.ownerTeam && b.team && b.team === e.ownerTeam) continue;
            if (segmentIntersectsSphere(
              e.pos.x, e.pos.y, e.pos.z,
              e.pos.x + e.vel.x * delta, e.pos.y + e.vel.y * delta, e.pos.z + e.vel.z * delta,
              b.pos.x, b.pos.y + 1.02, b.pos.z,
              0.78
            )) {
              hitBot = b;
              break;
            }
          }

          if (hitBot) {
            if (e.itemId === 'throwing_knife') {
              if (typeof c.onDirectEquipmentHit === 'function') {
                c.onDirectEquipmentHit({
                  bot: hitBot,
                  damage: 250,
                  bypassArmor: true,
                  weaponId: 'throwing_knife',
                  pos: e.pos.clone(),
                  isLocal: e.isLocal,
                  ownerUid: e.ownerUid
                });
              }
              spawnGroundPickup('throwing_knife', new THREE.Vector3(hitBot.pos.x, hitBot.pos.y, hitBot.pos.z), { ownerUid: e.ownerUid });
              removeEntityAt(i);
              continue;
            }
            if (e.itemId === 'semtex' || e.itemId === 'thermite') {
              e.stuck = true;
              e.stuckBot = hitBot;
              e.stuckOffset = new THREE.Vector3(0, 1.08, 0);
              e.vel.set(0, 0, 0);
              if (root.WeaponAudio && typeof root.WeaponAudio.semtexStick === 'function') {
                root.WeaponAudio.semtexStick();
              }
              if (e.itemId === 'thermite') {
                detonateEntity(e, c);
                removeEntityAt(i);
                continue;
              }
            }
          }

          // World solid raycast collision
          let hitWorld = null;
          if (solids.length) {
            _ray.set(e.pos, _tmpB);
            _ray.near = 0.01;
            _ray.far = stepLen + 0.14;
            const hits = _ray.intersectObjects(solids, false);
            for (let hi = 0; hi < hits.length; hi++) {
              const o = hits[hi].object;
              if (!o || o.visible === false || (o.userData && o.userData.disabled)) continue;
              hitWorld = hits[hi];
              break;
            }
          }

          if (hitWorld) {
            e.pos.copy(hitWorld.point);
            let nrm = _up;
            if (hitWorld.face && hitWorld.face.normal) {
              _tmpC.copy(hitWorld.face.normal).transformDirection(hitWorld.object.matrixWorld).normalize();
              nrm = _tmpC;
            }
            e.pos.addScaledVector(nrm, 0.09);

            if (e.itemId === 'throwing_knife') {
              // Embed knife in surface as retrievable pickup!
              spawnGroundPickup('throwing_knife', e.pos, { ownerUid: e.ownerUid });
              if (root.WeaponAudio && typeof root.WeaponAudio.playWorkbenchSnap === 'function') {
                root.WeaponAudio.playWorkbenchSnap(false);
              }
              removeEntityAt(i);
              continue;
            }

            if (e.itemId === 'semtex' || e.itemId === 'c4' || e.itemId === 'thermite') {
              e.stuck = true;
              e.vel.set(0, 0, 0);
              if (root.WeaponAudio && typeof root.WeaponAudio.semtexStick === 'function') {
                root.WeaponAudio.semtexStick();
              }
              if (e.itemId === 'thermite') {
                detonateEntity(e, c);
                removeEntityAt(i);
                continue;
              }
            } else {
              // Bouncy Frag / Smoke / Flashbang / Stun reflection
              const vn = e.vel.dot(nrm);
              if (vn < 0) {
                const bounce = e.itemId === 'smoke' ? 0.34 : 0.48;
                e.vel.addScaledVector(nrm, -(1 + bounce) * vn);
                e.vel.multiplyScalar(0.76);
                if (e.vel.lengthSq() < 1.1 && nrm.y > 0.65) {
                  e.vel.set(0, 0, 0);
                  e.stuck = true;
                }
              }
            }
          } else {
            e.pos.addScaledVector(e.vel, delta);
          }

          if (e.mesh) {
            e.mesh.position.copy(e.pos);
            if (!e.stuck) {
              if (e.itemId === 'throwing_knife') {
                e.mesh.rotation.x += delta * e.spinRate;
              } else {
                e.mesh.rotation.x += delta * e.spinRate;
                e.mesh.rotation.z += delta * e.spinRate * 0.65;
              }
            }
          }
        }
      }

      // Fuse countdown
      if (e.itemId !== 'c4' && e.itemId !== 'throwing_knife') {
        e.fuseTimer -= delta;
        if (e.fuseTimer <= 0) {
          detonateEntity(e, c);
          removeEntityAt(i);
        }
      }
    }

    // 3. Update Volumetric Smoke Clouds
    for (let i = smokeClouds.length - 1; i >= 0; i--) {
      const s = smokeClouds[i];
      s.age += delta;
      if (s.age >= s.duration) {
        if (s.group && eqGroup) eqGroup.remove(s.group);
        disposeObj(s.group);
        smokeClouds.splice(i, 1);
        continue;
      }
      const bloomT = Math.min(1, s.age / 1.1);
      const fadeOut = s.age > s.duration - 1.8 ? Math.max(0, (s.duration - s.age) / 1.8) : 1.0;
      for (let pi = 0; pi < s.puffs.length; pi++) {
        const pf = s.puffs[pi];
        const sc = (0.35 + bloomT * 0.65) * pf.targetScale;
        pf.mesh.scale.setScalar(sc);
        pf.mesh.position.y = pf.baseY + Math.sin(s.age * 0.9 + pf.phase) * 0.22;
        pf.mesh.rotation.y += delta * 0.25;
        pf.mesh.material.opacity = 0.86 * bloomT * fadeOut;
      }
    }

    // 4. Update Thermite Burn Zones (periodic DoT + white-hot spark animation)
    for (let i = burnZones.length - 1; i >= 0; i--) {
      const b = burnZones[i];
      b.age += delta;
      if (b.age >= b.duration) {
        if (b.group && eqGroup) eqGroup.remove(b.group);
        disposeObj(b.group);
        burnZones.splice(i, 1);
        continue;
      }
      const fade = b.age > b.duration - 0.8 ? Math.max(0, (b.duration - b.age) / 0.8) : 1.0;
      b.core.scale.setScalar(0.85 + Math.sin(b.age * 24) * 0.16);
      b.core.material.opacity = 0.92 * fade;
      b.ring.material.opacity = (0.44 + Math.sin(b.age * 16) * 0.10) * fade;
      for (let si = 0; si < b.sparks.length; si++) {
        const sp = b.sparks[si];
        const t = (b.age * 2.2 + sp.phase) % 1;
        sp.mesh.position.set(
          Math.cos(sp.angle + b.age) * sp.rad * (0.4 + t * 0.9),
          0.15 + t * 1.45,
          Math.sin(sp.angle + b.age) * sp.rad * (0.4 + t * 0.9)
        );
        sp.mesh.scale.y = Math.max(0.2, 1.2 - t);
      }

      b.tickAcc += delta;
      if (b.tickAcc >= 0.35) {
        b.tickAcc = 0;
        if (typeof c.onBurnZoneTick === 'function') {
          c.onBurnZoneTick({
            pos: b.pos,
            radius: b.radius,
            damage: 12,
            weaponId: 'thermite',
            ownerUid: b.ownerUid,
            ownerTeam: b.ownerTeam,
            isLocal: b.isLocal
          });
        }
      }
    }

    // 5. Update Short Visual Bursts
    for (let i = flashBursts.length - 1; i >= 0; i--) {
      const f = flashBursts[i];
      f.age += delta;
      const t = f.age / f.duration;
      if (t >= 1) {
        if (f.mesh && eqGroup) eqGroup.remove(f.mesh);
        disposeObj(f.mesh);
        flashBursts.splice(i, 1);
        continue;
      }
      const sc = 1 + t * f.maxRadius * 2.4;
      f.mesh.scale.setScalar(sc);
      f.mesh.material.opacity = Math.max(0, (1 - t) * 0.85);
    }

    // 6. Update Ground Pickups (Grounded flat drops with brief gravity settle & smooth despawn)
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.age += delta;
      if (p.age >= p.maxAge) {
        if (p.mesh && eqGroup) eqGroup.remove(p.mesh);
        disposeObj(p.mesh);
        pickups.splice(i, 1);
        continue;
      }
      // Drop smoothly onto the floor once, then freeze static matrix (zero floating/bobbing/lag!)
      if (!p.settled) {
        p.velY -= 26.0 * delta;
        let nextY = p.mesh.position.y + p.velY * delta;
        if (nextY <= p.floorY) {
          nextY = p.floorY;
          p.velY = 0;
          p.settled = true;
          p.mesh.position.y = nextY;
          p.mesh.updateMatrix();
          p.mesh.matrixAutoUpdate = false;
        } else {
          p.mesh.position.y = nextY;
        }
        p.pos.y = nextY;
      }
      // Smooth shrink-out in final 1.0s before despawn
      const timeLeft = p.maxAge - p.age;
      if (timeLeft < 1.0) {
        const s = Math.max(0.01, timeLeft) * p.baseScale;
        p.mesh.scale.setScalar(s);
        p.mesh.updateMatrix();
      }
      if (c.playerPos && p.age > 0.22) {
        const dx = c.playerPos.x - p.pos.x;
        const dy = Math.abs(c.playerPos.y - p.pos.y);
        const dz = c.playerPos.z - p.pos.z;
        if (dx * dx + dz * dz < 2.35 * 2.35 && dy < 2.1) {
          let collected = false;
          if (typeof c.onPlayerPickup === 'function') {
            collected = Boolean(c.onPlayerPickup(p.kind, p));
          }
          if (collected) {
            if (root.WeaponAudio && typeof root.WeaponAudio.scavengePickup === 'function') {
              root.WeaponAudio.scavengePickup();
            }
            if (p.mesh && eqGroup) eqGroup.remove(p.mesh);
            disposeObj(p.mesh);
            pickups.splice(i, 1);
          }
        }
      }
    }
  }

  function isLineOccludedBySmoke(a, b) {
    if (!a || !b || smokeClouds.length === 0) return false;
    for (let i = 0; i < smokeClouds.length; i++) {
      const s = smokeClouds[i];
      if (s.age < 0.35 || s.age > s.duration - 0.6) continue;
      if (segmentIntersectsSphere(a.x, a.y, a.z, b.x, b.y, b.z, s.pos.x, s.pos.y, s.pos.z, s.radius)) {
        return true;
      }
    }
    return false;
  }

  function getActiveHazards() {
    const out = [];
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.itemId === 'frag' || e.itemId === 'semtex' || e.itemId === 'c4' || e.itemId === 'flashbang' || e.itemId === 'stun') {
        out.push({
          id: e.id,
          itemId: e.itemId,
          pos: e.pos,
          radius: (e.spec && e.spec.radius) || 7.5,
          fuseTimer: e.fuseTimer,
          ownerUid: e.ownerUid,
          ownerTeam: e.ownerTeam,
          isLocal: e.isLocal
        });
      }
    }
    for (let i = 0; i < burnZones.length; i++) {
      const b = burnZones[i];
      out.push({
        id: 10000 + i,
        itemId: 'thermite',
        pos: b.pos,
        radius: b.radius + 1.0,
        fuseTimer: b.duration - b.age,
        ownerUid: b.ownerUid,
        ownerTeam: b.ownerTeam,
        isLocal: b.isLocal
      });
    }
    return out;
  }

  function getNearestGrenadeWarning(playerPos, playerYaw) {
    if (!playerPos) return null;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.itemId !== 'frag' && e.itemId !== 'semtex' && e.itemId !== 'c4') continue;
      const d = e.pos.distanceTo(playerPos);
      const dangerR = ((e.spec && e.spec.radius) || 7.5) + 2.2;
      if (d <= dangerR && d < bestDist) {
        bestDist = d;
        const dx = e.pos.x - playerPos.x;
        const dz = e.pos.z - playerPos.z;
        const worldAng = Math.atan2(dx, -dz);
        const relAngle = worldAng + (Number(playerYaw) || 0);
        best = {
          itemId: e.itemId,
          distance: Number(d.toFixed(1)),
          relAngle,
          danger: Math.max(0, Math.min(1, 1 - d / dangerR))
        };
      }
    }
    return best;
  }

  function getPlayerFxState() {
    return {
      flashAlpha: playerFx.flashAlpha,
      stunIntensity: playerFx.stunIntensity,
      stunActive: playerFx.stunTimer > 0,
      stimActive: playerFx.stimTimer > 0,
      stimRemaining: playerFx.stimTimer,
      stimSpeedMult: playerFx.stimTimer > 0 ? 1.18 : 1.0,
      stunMoveMult: playerFx.stunTimer > 0 ? (1 - playerFx.stunIntensity * 0.48) : 1.0,
      stunTurnMult: playerFx.stunTimer > 0 ? (1 - playerFx.stunIntensity * 0.56) : 1.0
    };
  }

  return {
    computeArmorDamage,
    computeExplosiveFalloff,
    segmentIntersectsSphere,
    ensureInit,
    clearAll,
    resetPlayerFx,
    throwEquipment,
    hasPlantedC4,
    detonatePlantedC4,
    spawnGroundPickup,
    spawnEnemyDeathDrops,
    isLineOccludedBySmoke,
    getActiveHazards,
    getNearestGrenadeWarning,
    getPlayerFxState,
    update
  };
});
