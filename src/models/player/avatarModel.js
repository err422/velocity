// Composite 3D player/bot avatar model with forgiving invisible hitboxes,
// callsign sprite, Chrono Stasis shell, and world-space grapple tether line.
(function (root) {
  'use strict';

  const VI = root.VelocityInternal || (root.VelocityInternal = {});

  const AVATAR_HITBOX = Object.freeze({
    bodyRadiusTop: 0.58,
    bodyRadiusBottom: 0.52,
    bodyHeight: 1.52,
    bodyCenterY: 0.76,
    headRadius: 0.36,
    headCenterY: 1.78
  });

  VI.AVATAR_HITBOX = AVATAR_HITBOX;

  if (!root.THREE || typeof document === 'undefined') return;
  const THREE = root.THREE;

  function paintCallsignCanvas(c, text, colorHex, bgFill, textFill) {
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = bgFill || 'rgba(7, 13, 21, 0.80)';
    ctx.fillRect(8, 10, 240, 44);
    ctx.strokeStyle = colorHex || '#65e7ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 10, 240, 44);
    ctx.fillStyle = textFill || '#edf8ff';
    ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(text || 'RUNNER').slice(0, 14), 128, 40);
  }

  function makeCallsignSprite(text, colorHex, bgFill, textFill) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    paintCallsignCanvas(c, text, colorHex, bgFill, textFill);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(2.1, 0.52, 1);
    sp.userData.canvas = c;
    sp.userData.tex = tex;
    return sp;
  }

  function createAvatarMesh(opts, fxGroup) {
    const g = new THREE.Group();
    const teamRole = opts.teamRole === 'ally' ? 'ally' : (opts.teamRole === 'enemy' ? 'enemy' : 'neutral');
    const accentColor = opts.accentColor || (teamRole === 'ally' ? 0x38bdf8 : 0xff4d4d);
    const isBot = Boolean(opts.isBot);

    const noopRaycast = () => {};

    let legL = null;
    let legR = null;
    let gunBar = null;
    let parryAura = null;
    let operatorRoot = null;

    if (typeof VI.buildTacticalOperatorModel === 'function') {
      operatorRoot = VI.buildTacticalOperatorModel({
        detail: 'arena',
        accentColor,
        teamRole,
        isBot,
        weaponId: opts.weaponId || opts.slot || 'rifle',
        camoId: opts.camoId || 'factory',
        attachments: opts.attachments || null,
        targetRenderer: opts.targetRenderer || null
      });
      // Operator model faces +Z in studio showcase; arena avatars face -Z
      operatorRoot.rotation.y = Math.PI;
      operatorRoot.scale.setScalar(1.06);
      operatorRoot.traverse((child) => {
        if (child && child.isMesh) child.raycast = noopRaycast;
      });
      g.add(operatorRoot);
      legL = operatorRoot.userData.legL;
      legR = operatorRoot.userData.legR;
      gunBar = operatorRoot.userData.wepModel;
      parryAura = operatorRoot.userData.parryAura;
    } else {
      const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e2632, roughness: 0.48, metalness: 0.52 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f151d, roughness: 0.7, metalness: 0.25 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.88, 0.36), armorMat);
      torso.position.y = 1.06;
      torso.raycast = noopRaycast;
      legL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.64, 0.24), darkMat);
      legL.position.set(-0.16, 0.32, 0);
      legL.raycast = noopRaycast;
      legR = legL.clone();
      legR.position.x = 0.16;
      legR.raycast = noopRaycast;
      gunBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.66), darkMat);
      gunBar.position.set(0.26, 1.18, -0.42);
      gunBar.raycast = noopRaycast;
      g.add(torso, legL, legR, gunBar);
    }

    // Forgiving invisible combat hitboxes (full-body cylinder covering legs/torso/shoulders + spherical head)
    const hitboxMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
      side: THREE.DoubleSide
    });
    const bodyHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(
        AVATAR_HITBOX.bodyRadiusTop,
        AVATAR_HITBOX.bodyRadiusBottom,
        AVATAR_HITBOX.bodyHeight,
        14
      ),
      hitboxMat
    );
    bodyHitbox.position.y = AVATAR_HITBOX.bodyCenterY;
    const headHitbox = new THREE.Mesh(
      new THREE.SphereGeometry(AVATAR_HITBOX.headRadius, 14, 10),
      hitboxMat
    );
    headHitbox.position.y = AVATAR_HITBOX.headCenterY;
    g.add(bodyHitbox, headHitbox);

    // Floating HP bar & callsign (hpFill parented inside hpBg so it always renders cleanly in front when billboarded!)
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.10),
      new THREE.MeshBasicMaterial({ color: 0x0a131c, side: THREE.DoubleSide })
    );
    hpBg.position.y = 2.16;
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.91, 0.065),
      new THREE.MeshBasicMaterial({ color: teamRole === 'ally' ? 0x38bdf8 : 0xff4d4d, side: THREE.DoubleSide })
    );
    hpFill.position.set(0, 0, 0.008);
    hpBg.add(hpFill);
    g.add(hpBg);

    const labelBg = teamRole === 'ally' ? 'rgba(9, 28, 48, 0.84)' : (teamRole === 'enemy' ? 'rgba(46, 12, 18, 0.84)' : 'rgba(7, 13, 21, 0.80)');
    const labelTxt = teamRole === 'ally' ? '#bae6fd' : (teamRole === 'enemy' ? '#fecaca' : '#edf8ff');
    const label = makeCallsignSprite(opts.name || 'BOT', '#' + accentColor.toString(16).padStart(6, '0'), labelBg, labelTxt);
    label.position.y = 2.46;
    g.add(label);

    // Pre-allocated Chrono Stasis Shell (hidden unless player is hanging in Apex Chrono ADS)
    const chronoGroup = new THREE.Group();
    chronoGroup.visible = false;
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0x4eeeff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const shellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.54, 2.04, 16, 1, true), shellMat);
    shellMesh.position.y = 1.04;
    shellMesh.raycast = noopRaycast;
    chronoGroup.add(shellMesh);

    const ringAMat = new THREE.MeshBasicMaterial({
      color: 0x9df7ff,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.026, 8, 28), ringAMat);
    ringA.position.y = 1.12;
    ringA.rotation.x = Math.PI * 0.34;
    ringA.raycast = noopRaycast;
    chronoGroup.add(ringA);

    const ringBMat = new THREE.MeshBasicMaterial({
      color: 0x4eeeff,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.020, 8, 24), ringBMat);
    ringB.position.y = 1.12;
    ringB.rotation.x = -Math.PI * 0.38;
    ringB.rotation.y = Math.PI * 0.28;
    ringB.raycast = noopRaycast;
    chronoGroup.add(ringB);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x9df7ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const haloMesh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 8, 20), haloMat);
    haloMesh.position.y = 1.98;
    haloMesh.rotation.x = Math.PI * 0.5;
    haloMesh.raycast = noopRaycast;
    chronoGroup.add(haloMesh);
    g.add(chronoGroup);

    const chronoShell = {
      group: chronoGroup,
      shellMat,
      ringAMat,
      ringBMat,
      haloMat,
      ringA,
      ringB,
      haloMesh,
      clock: 0,
      tier: 0
    };

    // Pre-allocated world-space 3D Grapple Tether line (zero per-frame GC allocations)
    const grapplePositions = new Float32Array(6);
    const grappleGeo = new THREE.BufferGeometry();
    grappleGeo.setAttribute('position', new THREE.BufferAttribute(grapplePositions, 3));
    const grappleMat = new THREE.LineBasicMaterial({
      color: 0x5ef0ff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    const grappleLine = new THREE.Line(grappleGeo, grappleMat);
    grappleLine.visible = false;
    grappleLine.frustumCulled = false;
    grappleLine.raycast = noopRaycast;
    if (fxGroup) fxGroup.add(grappleLine);

    return {
      group: g,
      headMesh: headHitbox,
      bodyMesh: bodyHitbox,
      hpFill,
      hpBg,
      label,
      labelName: opts.name || 'BOT',
      legL,
      legR,
      gunBar,
      parryAura,
      operatorRoot,
      chronoShell,
      grappleLine,
      grapplePositions
    };
  }

  function updateAvatarGrappleVisual(visual, originPos, grapplePoint, fxGroup) {
    if (!visual || !visual.grappleLine || !visual.grapplePositions) return;
    const line = visual.grappleLine;
    if (!originPos || !grapplePoint) {
      if (line.visible) line.visible = false;
      return;
    }
    if (!line.parent && fxGroup) fxGroup.add(line);
    const pos = visual.grapplePositions;
    pos[0] = originPos.x;
    pos[1] = originPos.y + 1.24;
    pos[2] = originPos.z;
    pos[3] = grapplePoint.x;
    pos[4] = grapplePoint.y;
    pos[5] = grapplePoint.z;
    line.geometry.attributes.position.needsUpdate = true;
    line.visible = true;
  }

  function disposeAvatarAuxVisuals(visual) {
    if (!visual) return;
    if (visual.grappleLine) {
      if (visual.grappleLine.parent) visual.grappleLine.parent.remove(visual.grappleLine);
      if (visual.grappleLine.geometry) visual.grappleLine.geometry.dispose();
      if (visual.grappleLine.material) visual.grappleLine.material.dispose();
    }
  }

  function updateAvatarChronoVisual(visual, tier, dt) {
    if (!visual || !visual.chronoShell) return;
    const cs = visual.chronoShell;
    const cleanTier = Number(tier) || 0;
    if (cleanTier <= 0) {
      if (cs.group.visible) cs.group.visible = false;
      cs.tier = 0;
      return;
    }
    cs.group.visible = true;
    if (cs.tier !== cleanTier) {
      const isPhase = cleanTier >= 2;
      cs.shellMat.color.setHex(isPhase ? 0xffa838 : 0x48ecff);
      cs.ringAMat.color.setHex(isPhase ? 0xffe08a : 0xaef9ff);
      cs.ringBMat.color.setHex(isPhase ? 0xff9d36 : 0x3de4ff);
      cs.haloMat.color.setHex(isPhase ? 0xffe08a : 0xaef9ff);
      cs.tier = cleanTier;
    }
    const stepDt = Math.max(0, Number(dt) || 0);
    cs.clock += stepDt;
    const spinMul = cleanTier >= 2 ? 1.55 : 1.0;
    cs.ringA.rotation.z += stepDt * 3.1 * spinMul;
    cs.ringB.rotation.z -= stepDt * 2.4 * spinMul;
    cs.ringB.rotation.y += stepDt * 1.4 * spinMul;
    const pulse = 0.5 + 0.5 * Math.sin(cs.clock * (cleanTier >= 2 ? 9.5 : 6.5));
    cs.shellMat.opacity = (cleanTier >= 2 ? 0.20 : 0.16) + pulse * 0.11;
    cs.haloMesh.scale.setScalar(0.95 + pulse * 0.10);
  }

  function ensureAvatarTeamParts(visual) {
    if (!visual || !visual.group || visual.teamParts) return visual && visual.teamParts;
    const noopRaycast = () => {};

    // Clean CoD-style overhead friendly blue diamond marker (no glowing body cylinder!)
    const allyDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        depthTest: false,
        depthWrite: false
      })
    );
    allyDiamond.scale.set(0.78, 1.22, 0.78);
    allyDiamond.position.set(0, 2.74, 0);
    allyDiamond.renderOrder = 26;
    allyDiamond.visible = false;
    allyDiamond.raycast = noopRaycast;
    visual.group.add(allyDiamond);

    visual.teamParts = { allyDiamond, lastRole: '', lastLabelSig: '' };
    return visual.teamParts;
  }

  function updateAvatarTeamVisuals(visual, opts) {
    if (!visual || !visual.group) return;
    const parts = ensureAvatarTeamParts(visual);
    if (!parts) return;
    const o = opts || {};
    const isAlly = Boolean(o.isAlly);
    const role = isAlly ? 'ally' : 'enemy';

    if (isAlly) {
      parts.allyDiamond.visible = true;
      parts.allyDiamond.material.color.setHex(0x38bdf8);
      parts.allyDiamond.rotation.y += 0.035;
    } else {
      parts.allyDiamond.visible = false;
    }

    // Relative IFF coloring: Teammates are ALWAYS Cobalt/Sky-Blue, Enemies are ALWAYS Crimson/Coral-Red!
    const accentHex = isAlly ? 0x38bdf8 : 0xff4d4d;
    const secondaryHex = isAlly ? 0x7dd3fc : 0xff8a65;
    if (parts.lastRole !== role && visual.operatorRoot) {
      parts.lastRole = role;
      const uniformMats = typeof VI.getOperatorTeamUniformMats === 'function'
        ? VI.getOperatorTeamUniformMats(role)
        : null;
      visual.operatorRoot.traverse((ch) => {
        if (!ch || !ch.isMesh) return;
        const part = ch.userData && ch.userData.opPart;
        if (uniformMats) {
          if (part === 'bdu') { ch.material = uniformMats.bduMat; return; }
          if (part === 'shirt') { ch.material = uniformMats.shirtMat; return; }
          if (part === 'vest') { ch.material = uniformMats.vestMat; return; }
          if (part === 'helmet') { ch.material = uniformMats.helmetMat; return; }
        }
        if (part === 'visor' && ch.material && ch.material.emissive) {
          ch.material.emissive.setHex(accentHex);
          return;
        }
        if (part === 'secondary' && ch.material && ch.material.emissive) {
          ch.material.color.setHex(secondaryHex);
          ch.material.emissive.setHex(secondaryHex);
          return;
        }
        if (part === 'accent' && ch.material) {
          if (ch.material.color) ch.material.color.setHex(accentHex);
          if (ch.material.emissive) ch.material.emissive.setHex(accentHex);
        }
      });
    }

    // Keep overhead callsign nameplate border, background tint & text strictly synced to Ally (Blue) vs Enemy (Red)
    const displayName = String(o.name || visual.labelName || 'PLAYER');
    const labelSig = `${role}|${displayName}`;
    if (parts.lastLabelSig !== labelSig && visual.label && visual.label.userData && visual.label.userData.canvas) {
      parts.lastLabelSig = labelSig;
      visual.labelName = displayName;
      paintCallsignCanvas(
        visual.label.userData.canvas,
        displayName,
        isAlly ? '#38bdf8' : '#ff4d4d',
        isAlly ? 'rgba(9, 28, 48, 0.86)' : 'rgba(50, 12, 18, 0.86)',
        isAlly ? '#bae6fd' : '#fecaca'
      );
      if (visual.label.userData.tex) visual.label.userData.tex.needsUpdate = true;
    }
  }

  const _noopAvatarRaycast = () => {};

  function triggerAvatarDeath(visual, opts) {
    if (!visual || !visual.group) return;
    const o = opts || {};
    const yaw = Number.isFinite(o.avatarYaw) ? o.avatarYaw : (visual.group.rotation.y || 0);
    // Transform world shot direction (from shooter toward victim) into operatorRoot +Z-forward local space.
    // Arena avatar faces (-sin(yaw), -cos(yaw)); operatorRoot is rotated PI around Y inside group,
    // so operator +Z forward points along (-sin(yaw), -cos(yaw)) and operator +X right points along (cos(yaw), -sin(yaw)).
    let localFwd = 1.0;
    let localSide = (Math.random() - 0.5) * 0.45;
    if (Number.isFinite(o.hitDirX) && Number.isFinite(o.hitDirZ)) {
      const len = Math.hypot(o.hitDirX, o.hitDirZ);
      if (len > 0.001) {
        const dx = o.hitDirX / len;
        const dz = o.hitDirZ / len;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        // If shot travels opposite avatar forward (frontal hit), dot < 0 -> push backward (localFwd > 0 -> fall onto back)
        localFwd = -(dx * fwdX + dz * fwdZ);
        localSide = dx * rightX + dz * rightZ;
      }
    }
    visual.deathState = {
      active: true,
      elapsed: 0,
      duration: Number.isFinite(o.duration) ? o.duration : 1.75,
      localFwd,
      localSide,
      isHeadshot: Boolean(o.isHeadshot)
    };
    // Immediately disable combat hitboxes so collapsing corpses never block bullets
    if (visual.headMesh) visual.headMesh.raycast = _noopAvatarRaycast;
    if (visual.bodyMesh) visual.bodyMesh.raycast = _noopAvatarRaycast;
    if (visual.hpBg) visual.hpBg.visible = false;
    if (visual.label) visual.label.visible = false;
    if (visual.teamParts && visual.teamParts.allyDiamond) visual.teamParts.allyDiamond.visible = false;
    if (visual.chronoShell && visual.chronoShell.group) visual.chronoShell.group.visible = false;
    if (visual.grappleLine) visual.grappleLine.visible = false;
    if (visual.parryAura) visual.parryAura.visible = false;
    visual.group.scale.set(1, 1, 1);
    visual.group.rotation.z = 0;
    visual.group.visible = true;
    if (visual.operatorRoot && typeof VI.updateOperatorAnimation === 'function') {
      VI.updateOperatorAnimation(visual.operatorRoot, {
        deathActive: true,
        deathProgress: 0.02,
        deathLocalFwd: localFwd,
        deathLocalSide: localSide,
        deathHeadshot: Boolean(o.isHeadshot)
      }, 0.016);
    }
  }

  function stepAvatarDeath(visual, dt) {
    if (!visual || !visual.deathState || !visual.deathState.active) return false;
    const ds = visual.deathState;
    ds.elapsed += Math.max(0, Number(dt) || 0);
    if (ds.elapsed >= ds.duration) {
      ds.active = false;
      if (visual.group) visual.group.visible = false;
      return false;
    }
    if (visual.group) visual.group.visible = true;
    if (visual.operatorRoot && typeof VI.updateOperatorAnimation === 'function') {
      const progress = Math.min(1, ds.elapsed / 0.72);
      VI.updateOperatorAnimation(visual.operatorRoot, {
        deathActive: true,
        deathProgress: progress,
        deathLocalFwd: ds.localFwd,
        deathLocalSide: ds.localSide,
        deathHeadshot: ds.isHeadshot
      }, dt);
    }
    return true;
  }

  function resetAvatarDeath(visual) {
    if (!visual) return;
    if (visual.deathState) visual.deathState.active = false;
    if (visual.headMesh) visual.headMesh.raycast = THREE.Mesh.prototype.raycast;
    if (visual.bodyMesh) visual.bodyMesh.raycast = THREE.Mesh.prototype.raycast;
    if (visual.hpBg) visual.hpBg.visible = true;
    if (visual.label) visual.label.visible = true;
    if (visual.group) {
      visual.group.scale.set(1, 1, 1);
      visual.group.rotation.z = 0;
    }
    if (visual.operatorRoot && typeof VI.resetOperatorPose === 'function') {
      VI.resetOperatorPose(visual.operatorRoot);
    }
  }

  VI.makeCallsignSprite = makeCallsignSprite;
  VI.createAvatarMesh = createAvatarMesh;
  VI.updateAvatarGrappleVisual = updateAvatarGrappleVisual;
  VI.disposeAvatarAuxVisuals = disposeAvatarAuxVisuals;
  VI.updateAvatarChronoVisual = updateAvatarChronoVisual;
  VI.updateAvatarTeamVisuals = updateAvatarTeamVisuals;
  VI.triggerAvatarDeath = triggerAvatarDeath;
  VI.stepAvatarDeath = stepAvatarDeath;
  VI.resetAvatarDeath = resetAvatarDeath;
})(typeof self !== 'undefined' ? self : globalThis);
