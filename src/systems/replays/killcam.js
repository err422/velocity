// =====================================================================
// VELOCITY — Call of Duty-Style 3D Killcam System
// Records a rolling 5.5s combat snapshot & tracer ring buffer at 30 Hz.
// On local death: dramatic death-drop beat -> Killer POV 3D replay with
// victim operator rig, recorded gunfire tracers, slow-motion impact,
// broadcast cinema bars, killer calling card, and SPACE/F instant skip.
// =====================================================================
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KillcamSystem = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const BUFFER_SECONDS = 5.5;
  const SAMPLE_INTERVAL_SEC = 1 / 30;
  const DEATH_DROP_SEC = 0.55;
  const REPLAY_WINDOW_SEC = 2.60;
  const SLOWMO_WINDOW_SEC = 0.52;
  const SLOWMO_RATE = 0.34;
  const POST_IMPACT_HOLD_SEC = 0.42;
  const MIN_SKIP_ELAPSED_SEC = 0.65;

  // Rolling ring buffers (pure plain objects — zero Three.js GC churn)
  let frameBuffer = [];
  let tracerBuffer = [];
  let lastSampleTimeSec = -1;

  // Active playback state
  let active = false;
  let phase = 'idle'; // 'idle' | 'death_drop' | 'replay' | 'done'
  let elapsedRealSec = 0;
  let replayTimeSec = 0;
  let clipStartSec = 0;
  let clipEndSec = 0;
  let postImpactSec = 0;
  let impactTriggered = false;
  let nextTracerIdx = 0;
  let clipFrames = [];
  let clipTracers = [];
  let meta = null;

  // Visual helpers (lazily created in browser)
  let hudEl = null;
  let hudTimeEl = null;
  let hudSlowEl = null;
  let hudProgressEl = null;
  let hudSkipEl = null;
  let hudHitmarkerEl = null;
  let victimRig = null;
  let hiddenKillerUid = null;
  let hitmarkerTimer = 0;

  // Pre-allocated Three.js math scratchpad (allocated once when THREE is present)
  let _camPos = null;
  let _lookTarget = null;
  let _smoothCamPos = null;
  let _smoothLook = null;
  let _dirVec = null;
  let _tracerStart = null;
  let _tracerEnd = null;
  let _looker = null;

  function ensureThreeScratch() {
    const T = root.THREE;
    if (!T || _camPos) return Boolean(T);
    _camPos = new T.Vector3();
    _lookTarget = new T.Vector3();
    _smoothCamPos = new T.Vector3();
    _smoothLook = new T.Vector3();
    _dirVec = new T.Vector3();
    _tracerStart = new T.Vector3();
    _tracerEnd = new T.Vector3();
    _looker = new T.PerspectiveCamera(85, 1, 0.1, 100);
    return true;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function resolveWeaponDisplay(slotOrId) {
    const raw = String(slotOrId || 'rifle').trim();
    const LS = root.LoadoutsSystem;
    if (LS && LS.WEAPON_SPECS && LS.WEAPON_SPECS[raw]) {
      return (LS.WEAPON_SPECS[raw].shortName || LS.WEAPON_SPECS[raw].name || raw).toUpperCase();
    }
    if (LS && LS.SCORESTREAKS && LS.SCORESTREAKS[raw]) {
      return (LS.SCORESTREAKS[raw].shortName || LS.SCORESTREAKS[raw].name || raw).toUpperCase();
    }
    if (raw === 'void') return 'VOID FALL';
    if (raw === 'nuke') return 'TACTICAL NUKE';
    return raw.toUpperCase();
  }

  // ---------- 1. Rolling Combat Ring Buffer ----------
  function recordSnapshot(nowSec, localActor, remotePlayers) {
    if (active) return; // Freeze recording while playing back a killcam
    const t = Number(nowSec);
    if (!Number.isFinite(t)) return;
    if (lastSampleTimeSec >= 0 && t - lastSampleTimeSec < SAMPLE_INTERVAL_SEC - 1e-4) return;
    lastSampleTimeSec = t;

    const actors = {};
    if (localActor && localActor.uid) {
      actors[localActor.uid] = {
        x: Number(localActor.x) || 0,
        y: Number(localActor.y) || 0,
        z: Number(localActor.z) || 0,
        yaw: Number(localActor.yaw) || 0,
        pitch: Number(localActor.pitch) || 0,
        eye: Number(localActor.eye) || 1.62,
        alive: localActor.alive !== false
      };
    }
    if (Array.isArray(remotePlayers)) {
      for (let i = 0; i < remotePlayers.length; i++) {
        const rp = remotePlayers[i];
        if (!rp || !rp.uid) continue;
        if (localActor && rp.uid === localActor.uid) continue;
        actors[rp.uid] = {
          x: Number(rp.x) || 0,
          y: Number(rp.y) || 0,
          z: Number(rp.z) || 0,
          yaw: Number(rp.yaw) || 0,
          pitch: 0,
          eye: 1.56,
          alive: rp.alive !== false
        };
      }
    }

    frameBuffer.push({ t, actors });
    const cutoff = t - BUFFER_SECONDS;
    while (frameBuffer.length > 0 && frameBuffer[0].t < cutoff) {
      frameBuffer.shift();
    }
    while (tracerBuffer.length > 0 && tracerBuffer[0].t < cutoff) {
      tracerBuffer.shift();
    }
  }

  function recordShotTracer(nowSec, sx, sy, sz, ex, ey, ez, colorHex) {
    if (active) return;
    const t = Number(nowSec);
    if (!Number.isFinite(t)) return;
    tracerBuffer.push({
      t,
      sx: Number(sx) || 0,
      sy: Number(sy) || 0,
      sz: Number(sz) || 0,
      ex: Number(ex) || 0,
      ey: Number(ey) || 0,
      ez: Number(ez) || 0,
      color: Number(colorHex) || 0xffa065
    });
    if (tracerBuffer.length > 96) {
      tracerBuffer.splice(0, tracerBuffer.length - 96);
    }
  }

  function clearBuffer() {
    frameBuffer = [];
    tracerBuffer = [];
    lastSampleTimeSec = -1;
    stop();
  }

  // ---------- 2. Pose Sampling & Interpolation ----------
  function sampleActorAt(frames, uid, timeSec, fallbackPos) {
    if (!frames || frames.length === 0) {
      return fallbackPos ? { ...fallbackPos } : null;
    }
    let prev = null;
    let next = null;
    for (let i = 0; i < frames.length; i++) {
      const fr = frames[i];
      const act = fr.actors && fr.actors[uid];
      if (!act) continue;
      if (fr.t <= timeSec) {
        prev = { t: fr.t, a: act };
      } else {
        next = { t: fr.t, a: act };
        break;
      }
    }
    if (prev && next) {
      const span = Math.max(0.0001, next.t - prev.t);
      const u = Math.max(0, Math.min(1, (timeSec - prev.t) / span));
      return {
        x: lerp(prev.a.x, next.a.x, u),
        y: lerp(prev.a.y, next.a.y, u),
        z: lerp(prev.a.z, next.a.z, u),
        yaw: lerpAngle(prev.a.yaw, next.a.yaw, u),
        pitch: lerp(prev.a.pitch || 0, next.a.pitch || 0, u),
        eye: lerp(prev.a.eye || 1.56, next.a.eye || 1.56, u),
        alive: prev.a.alive
      };
    }
    if (prev) return { ...prev.a };
    if (next) return { ...next.a };
    return fallbackPos ? { ...fallbackPos } : null;
  }

  // ---------- 3. Broadcast Killcam HUD ----------
  function ensureHud() {
    if (typeof document === 'undefined') return null;
    if (hudEl) return hudEl;
    hudEl = document.createElement('div');
    hudEl.id = 'killcamHud';
    hudEl.className = 'killcam-hud hidden';
    hudEl.innerHTML = `
      <div class="kc-top-bar">
        <div class="kc-top-left">
          <span class="kc-badge">KILLCAM</span>
          <span class="kc-timecode" id="kcTimecode">REPLAY · -02.6S</span>
          <span class="kc-slowmo hidden" id="kcSlowmo">SLOW-MO</span>
        </div>
        <div class="kc-top-right" id="kcHeaderSub">ELIMINATION REPLAY</div>
      </div>
      <div class="kc-reticle" aria-hidden="true">
        <span class="kc-ret-h"></span>
        <span class="kc-ret-v"></span>
      </div>
      <div class="kc-hitmarker" id="kcHitmarker" aria-hidden="true"></div>
      <div class="kc-bottom-bar">
        <div class="kc-progress-track"><div class="kc-progress-fill" id="kcProgressFill"></div></div>
        <div class="kc-bottom-inner">
          <div class="kc-killer-card" id="kcKillerCard"></div>
          <button type="button" class="kc-skip-btn" id="kcSkipBtn">SKIP KILLCAM [SPACE / F]</button>
        </div>
      </div>
    `;
    document.body.appendChild(hudEl);
    hudTimeEl = document.getElementById('kcTimecode');
    hudSlowEl = document.getElementById('kcSlowmo');
    hudProgressEl = document.getElementById('kcProgressFill');
    hudSkipEl = document.getElementById('kcSkipBtn');
    hudHitmarkerEl = document.getElementById('kcHitmarker');
    if (hudSkipEl) {
      hudSkipEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        skip();
      });
    }
    return hudEl;
  }

  function populateHud(info) {
    const el = ensureHud();
    if (!el) return;
    const CS = root.CareerStatsSystem;
    const lvl = Math.max(1, Math.floor(Number(info.attackerLevel) || 1));
    const prest = Math.max(0, Math.floor(Number(info.attackerPrestige) || 0));
    const emblem = CS && typeof CS.buildRankEmblemSvg === 'function' ? CS.buildRankEmblemSvg(lvl, prest, 42) : '';
    const rankTag = CS && typeof CS.formatRankLabel === 'function' ? CS.formatRankLabel(lvl, prest) : `LV ${lvl}`;
    const teamCls = info.attackerTeam === 'alpha' ? 'alpha' : (info.attackerTeam === 'bravo' ? 'bravo' : '');
    const wepName = resolveWeaponDisplay(info.weaponId);
    const distTag = Number.isFinite(info.distance) && info.distance > 0 ? ` · ${Math.round(info.distance)}M` : '';
    const hsTag = info.headshot ? ' · HEADSHOT' : '';

    const cardEl = document.getElementById('kcKillerCard');
    if (cardEl) {
      cardEl.innerHTML = `
        <div class="kc-emblem">${emblem}</div>
        <div class="kc-killer-meta">
          <div class="kc-killed-by">ELIMINATED BY</div>
          <div class="kc-killer-line">
            <span class="kc-rank-tag">${escapeHtml(rankTag)}</span>
            <span class="kc-killer-name ${teamCls}">${escapeHtml(info.attackerName || 'HOSTILE')}</span>
          </div>
          <div class="kc-weapon-line">${escapeHtml(wepName)}${escapeHtml(hsTag)}${escapeHtml(distTag)}</div>
        </div>
      `;
    }
    const headerSub = document.getElementById('kcHeaderSub');
    if (headerSub) {
      headerSub.textContent = info.isSelfOrVoid ? 'ELIMINATION CAM' : `${String(info.attackerName || 'HOSTILE').toUpperCase()} POV`;
    }
    if (hudSlowEl) hudSlowEl.classList.add('hidden');
    if (hudProgressEl) hudProgressEl.style.width = '0%';
    if (hudHitmarkerEl) hudHitmarkerEl.classList.remove('show');
    if (hudSkipEl) hudSkipEl.classList.add('locked');
    el.classList.remove('hidden');
  }

  // ---------- 4. Victim 3D Replay Rig & Killer Avatar Visibility ----------
  function ensureVictimRig(scene) {
    if (!scene) return null;
    if (victimRig && victimRig.group) {
      if (victimRig.group.parent !== scene) {
        scene.add(victimRig.group);
      }
      return victimRig;
    }
    if (!root.CombatSystem || typeof root.CombatSystem.createPauseAvatar !== 'function') return null;
    try {
      victimRig = root.CombatSystem.createPauseAvatar();
      if (victimRig.hpFill) victimRig.hpFill.visible = false;
      if (victimRig.hpBg) victimRig.hpBg.visible = false;
      if (victimRig.label) victimRig.label.visible = false;
      victimRig.group.visible = false;
      scene.add(victimRig.group);
    } catch (_) {
      victimRig = null;
    }
    return victimRig;
  }

  function restoreHiddenKillerAvatar() {
    if (!hiddenKillerUid) return;
    if (root.CombatSystem && typeof root.CombatSystem.getRemoteAvatar === 'function') {
      const av = root.CombatSystem.getRemoteAvatar(hiddenKillerUid);
      if (av && av.group) av.group.visible = av.alive !== false;
    }
    hiddenKillerUid = null;
  }

  function hideKillerAvatarForPov(uid) {
    if (!uid) return;
    if (hiddenKillerUid && hiddenKillerUid !== uid) restoreHiddenKillerAvatar();
    if (root.CombatSystem && typeof root.CombatSystem.getRemoteAvatar === 'function') {
      const av = root.CombatSystem.getRemoteAvatar(uid);
      if (av && av.group) {
        av.group.visible = false;
        hiddenKillerUid = uid;
      }
    }
  }

  function playImpactAudio() {
    try {
      if (root.WeaponAudio && typeof root.WeaponAudio.hit === 'function') {
        root.WeaponAudio.hit(Boolean(meta && meta.headshot));
      }
    } catch (_) {}
  }

  // ---------- 5. Lifecycle: Start / Update / Skip / Stop ----------
  function startKillcam(info) {
    if (!info) return false;
    const nowSec = Number.isFinite(info.nowSec) ? Number(info.nowSec) : (frameBuffer.length ? frameBuffer[frameBuffer.length - 1].t : 0);
    const killerUid = info.attackerUid || '';
    const victimUid = info.victimUid || '';
    const isSelfOrVoid = !killerUid || killerUid === 'env' || killerUid === victimUid || info.weaponId === 'void';

    // Slice the last REPLAY_WINDOW_SEC of frames + tracers
    const winStart = nowSec - REPLAY_WINDOW_SEC;
    const slicedFrames = frameBuffer.filter((fr) => fr.t >= winStart && fr.t <= nowSec + 0.05);
    const slicedTracers = tracerBuffer.filter((tr) => tr.t >= winStart && tr.t <= nowSec + 0.05);

    const killerFallback = info.killerPos
      ? { x: Number(info.killerPos.x) || 0, y: Number(info.killerPos.y) || 0, z: Number(info.killerPos.z) || 0, yaw: Number(info.killerPos.yaw) || 0, eye: 1.56, alive: true }
      : null;
    const victimFallback = info.victimPos
      ? { x: Number(info.victimPos.x) || 0, y: Number(info.victimPos.y) || 0, z: Number(info.victimPos.z) || 0, yaw: Number(info.victimPos.yaw) || 0, pitch: Number(info.victimPos.pitch) || 0, eye: Number(info.victimPos.eye) || 1.62, alive: true }
      : { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.62, alive: true };

    // Ensure at least 2 frames exist even on instant death right after spawn
    if (slicedFrames.length === 0) {
      const actors = {};
      if (victimUid) actors[victimUid] = { ...victimFallback };
      if (killerUid && killerFallback) actors[killerUid] = { ...killerFallback };
      slicedFrames.push({ t: Math.max(0, nowSec - 1.5), actors });
      slicedFrames.push({ t: nowSec, actors });
    }

    clipFrames = slicedFrames;
    clipTracers = slicedTracers;
    clipStartSec = clipFrames[0].t;
    clipEndSec = clipFrames[clipFrames.length - 1].t;
    if (clipEndSec - clipStartSec < 0.25) {
      clipStartSec = Math.max(0, clipEndSec - 1.2);
    }

    meta = {
      attackerUid: killerUid,
      attackerName: String(info.attackerName || (isSelfOrVoid ? 'HAZARD' : 'HOSTILE')),
      attackerTeam: info.attackerTeam || '',
      attackerLevel: Number(info.attackerLevel) || 1,
      attackerPrestige: Number(info.attackerPrestige) || 0,
      victimUid,
      weaponId: info.weaponId || info.slot || 'rifle',
      headshot: Boolean(info.headshot),
      distance: Number(info.distance) || 0,
      killerFallback,
      victimFallback,
      isSelfOrVoid
    };

    active = true;
    phase = 'death_drop';
    elapsedRealSec = 0;
    replayTimeSec = clipStartSec;
    postImpactSec = 0;
    impactTriggered = false;
    nextTracerIdx = 0;
    hitmarkerTimer = 0;

    if (ensureThreeScratch()) {
      _smoothCamPos.set(victimFallback.x, victimFallback.y + (victimFallback.eye || 1.62), victimFallback.z);
      _smoothLook.set(
        killerFallback ? killerFallback.x : victimFallback.x - Math.sin(victimFallback.yaw || 0) * 6,
        killerFallback ? killerFallback.y + 1.45 : victimFallback.y + 1.3,
        killerFallback ? killerFallback.z : victimFallback.z - Math.cos(victimFallback.yaw || 0) * 6
      );
    }

    populateHud(meta);
    return true;
  }

  function update(dt, camera, scene, baseFov) {
    if (!active || !meta) return false;
    const stepDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    elapsedRealSec += stepDt;

    if (hudSkipEl) {
      hudSkipEl.classList.toggle('locked', elapsedRealSec < MIN_SKIP_ELAPSED_SEC);
    }
    if (hitmarkerTimer > 0) {
      hitmarkerTimer = Math.max(0, hitmarkerTimer - stepDt);
      if (hitmarkerTimer === 0 && hudHitmarkerEl) {
        hudHitmarkerEl.classList.remove('show');
      }
    }

    const hasThree = Boolean(camera && ensureThreeScratch());
    const fovBase = Number(baseFov) || 85;

    // PHASE 1: Dramatic Death-Drop Beat (0.0s -> 0.55s)
    if (phase === 'death_drop') {
      const pFrac = Math.min(1, elapsedRealSec / DEATH_DROP_SEC);
      const ease = 1 - Math.pow(1 - pFrac, 3);
      if (hasThree) {
        const vf = meta.victimFallback;
        const kf = meta.killerFallback;
        const eyeY = (vf.eye || 1.62) - ease * 0.98;
        _camPos.set(vf.x, vf.y + eyeY, vf.z);
        if (kf && !meta.isSelfOrVoid) {
          _lookTarget.set(kf.x, kf.y + 1.42, kf.z);
        } else {
          _lookTarget.set(
            vf.x - Math.sin(vf.yaw || 0) * 5,
            vf.y + 0.4,
            vf.z - Math.cos(vf.yaw || 0) * 5
          );
        }
        const dampK = 1 - Math.exp(-10 * stepDt);
        _smoothCamPos.lerp(_camPos, Math.max(0.25, dampK));
        _smoothLook.lerp(_lookTarget, Math.max(0.2, dampK));
        camera.position.copy(_smoothCamPos);
        _looker.position.copy(camera.position);
        _looker.lookAt(_smoothLook);
        camera.quaternion.copy(_looker.quaternion);
        camera.rotation.order = 'YXZ';
        camera.rotation.z += ease * 0.34;
        camera.fov += ((fovBase + 6) - camera.fov) * Math.min(1, stepDt * 8);
        camera.updateProjectionMatrix();
      }
      if (hudTimeEl) hudTimeEl.textContent = 'ELIMINATED · REWINDING';
      if (elapsedRealSec >= DEATH_DROP_SEC) {
        if (meta.isSelfOrVoid) {
          // Stay on dramatic wide look for void/hazard deaths
          phase = 'replay';
          replayTimeSec = clipEndSec;
        } else {
          phase = 'replay';
          replayTimeSec = clipStartSec;
          // Snap initial killer POV smoothly
          const k0 = sampleActorAt(clipFrames, meta.attackerUid, clipStartSec, meta.killerFallback);
          const v0 = sampleActorAt(clipFrames, meta.victimUid, clipStartSec, meta.victimFallback);
          if (hasThree && k0 && v0) {
            _smoothCamPos.set(k0.x, k0.y + 1.58, k0.z);
            _smoothLook.set(v0.x, v0.y + 1.32, v0.z);
          }
          hideKillerAvatarForPov(meta.attackerUid);
        }
      }
      return true;
    }

    // PHASE 2: Call of Duty Killer POV Replay with Slow-Mo Impact
    const remainingToImpact = Math.max(0, clipEndSec - replayTimeSec);
    const inSlowMo = !meta.isSelfOrVoid && remainingToImpact <= SLOWMO_WINDOW_SEC;
    const rate = inSlowMo ? SLOWMO_RATE : 1.0;

    if (replayTimeSec < clipEndSec) {
      replayTimeSec = Math.min(clipEndSec, replayTimeSec + stepDt * rate);
    } else {
      if (!impactTriggered) {
        impactTriggered = true;
        hitmarkerTimer = 0.36;
        if (hudHitmarkerEl) hudHitmarkerEl.classList.add('show');
        playImpactAudio();
        // Guarantee a crisp visible lethal tracer at impact if none fired right before impact
        if (!meta.isSelfOrVoid && root.CombatSystem && typeof root.CombatSystem.spawnTracer === 'function' && hasThree) {
          const kf = sampleActorAt(clipFrames, meta.attackerUid, clipEndSec, meta.killerFallback);
          const vf = sampleActorAt(clipFrames, meta.victimUid, clipEndSec, meta.victimFallback);
          if (kf && vf) {
            _tracerStart.set(kf.x, kf.y + 1.46, kf.z);
            _tracerEnd.set(vf.x, vf.y + (meta.headshot ? 1.54 : 1.18), vf.z);
            root.CombatSystem.spawnTracer(_tracerStart, _tracerEnd, meta.headshot ? 0xff4d5e : 0xffb347);
          }
        }
      }
      postImpactSec += stepDt;
    }

    // Replay any recorded tracers crossed by replayTimeSec
    while (nextTracerIdx < clipTracers.length && clipTracers[nextTracerIdx].t <= replayTimeSec) {
      const tr = clipTracers[nextTracerIdx++];
      if (root.CombatSystem && typeof root.CombatSystem.spawnTracer === 'function' && hasThree) {
        _tracerStart.set(tr.sx, tr.sy, tr.sz);
        _tracerEnd.set(tr.ex, tr.ey, tr.ez);
        root.CombatSystem.spawnTracer(_tracerStart, _tracerEnd, tr.color);
      }
    }

    // Update 3D Camera & Victim Replay Rig
    if (hasThree) {
      const kPose = sampleActorAt(clipFrames, meta.attackerUid, replayTimeSec, meta.killerFallback);
      const vPose = sampleActorAt(clipFrames, meta.victimUid, replayTimeSec, meta.victimFallback);

      if (!meta.isSelfOrVoid && kPose && vPose) {
        hideKillerAvatarForPov(meta.attackerUid);
        const rig = ensureVictimRig(scene);
        if (rig && rig.group) {
          rig.group.visible = true;
          rig.group.position.set(vPose.x, vPose.y, vPose.z);
          rig.group.rotation.y = vPose.yaw || 0;
          // Subtle backward fall animation on lethal impact
          const fallFrac = impactTriggered ? Math.min(1, postImpactSec / 0.32) : 0;
          rig.group.rotation.x = -fallFrac * 1.15;
        }

        // Position camera cleanly at killer's eye, nudged 0.22m toward target for clear barrel/sightline view
        _dirVec.set(vPose.x - kPose.x, (vPose.y + 1.32) - (kPose.y + 1.58), vPose.z - kPose.z);
        const dist = _dirVec.length();
        if (dist > 0.001) _dirVec.divideScalar(dist);
        const offset = Math.min(0.24, dist * 0.12);
        _camPos.set(
          kPose.x + _dirVec.x * offset,
          kPose.y + 1.58 + _dirVec.y * offset,
          kPose.z + _dirVec.z * offset
        );
        const aimY = meta.headshot ? 1.54 : 1.24;
        _lookTarget.set(vPose.x, vPose.y + aimY, vPose.z);

        const posDamp = 1 - Math.exp(-16 * stepDt);
        const lookDamp = 1 - Math.exp(-(inSlowMo ? 14 : 9.5) * stepDt);
        _smoothCamPos.lerp(_camPos, Math.max(0.18, posDamp));
        _smoothLook.lerp(_lookTarget, Math.max(0.14, lookDamp));

        camera.position.copy(_smoothCamPos);
        _looker.position.copy(camera.position);
        _looker.lookAt(_smoothLook);
        camera.quaternion.copy(_looker.quaternion);

        const targetFov = inSlowMo ? Math.max(58, fovBase - 14) : Math.max(66, fovBase - 6);
        camera.fov += (targetFov - camera.fov) * Math.min(1, stepDt * 7);
        camera.updateProjectionMatrix();
      } else if (vPose) {
        // Void / environmental death: smooth elevated pull-back orbit looking down at death site
        const orbitAngle = elapsedRealSec * 0.7;
        _camPos.set(vPose.x + Math.cos(orbitAngle) * 5.2, vPose.y + 4.4, vPose.z + Math.sin(orbitAngle) * 5.2);
        _lookTarget.set(vPose.x, vPose.y + 0.6, vPose.z);
        const d = 1 - Math.exp(-6 * stepDt);
        _smoothCamPos.lerp(_camPos, Math.max(0.1, d));
        _smoothLook.lerp(_lookTarget, Math.max(0.1, d));
        camera.position.copy(_smoothCamPos);
        camera.lookAt(_smoothLook);
      }
    }

    // Update Killcam HUD timecode & progress bar
    const totalSpan = Math.max(0.01, clipEndSec - clipStartSec);
    const pct = Math.min(100, Math.max(0, ((replayTimeSec - clipStartSec) / totalSpan) * 100));
    if (hudProgressEl) hudProgressEl.style.width = `${pct.toFixed(1)}%`;
    if (hudSlowEl) hudSlowEl.classList.toggle('hidden', !inSlowMo);
    if (hudTimeEl) {
      const rem = Math.max(0, clipEndSec - replayTimeSec);
      hudTimeEl.textContent = impactTriggered ? 'REPLAY · IMPACT' : `REPLAY · -0${rem.toFixed(1)}S`;
    }

    if (postImpactSec >= POST_IMPACT_HOLD_SEC) {
      phase = 'done';
    }
    return true;
  }

  function canSkip() {
    return active && elapsedRealSec >= MIN_SKIP_ELAPSED_SEC;
  }

  function skip() {
    if (!canSkip()) return false;
    stop();
    if (root.NetcodeSystem && typeof root.NetcodeSystem.requestImmediateRespawn === 'function') {
      root.NetcodeSystem.requestImmediateRespawn();
    }
    return true;
  }

  function stop() {
    active = false;
    phase = 'idle';
    elapsedRealSec = 0;
    postImpactSec = 0;
    impactTriggered = false;
    hitmarkerTimer = 0;
    clipFrames = [];
    clipTracers = [];
    meta = null;
    restoreHiddenKillerAvatar();
    if (victimRig && victimRig.group) {
      victimRig.group.visible = false;
      victimRig.group.rotation.x = 0;
    }
    if (hudEl) hudEl.classList.add('hidden');
    if (hudHitmarkerEl) hudHitmarkerEl.classList.remove('show');
  }

  function isActive() {
    return active;
  }

  function getDebugState() {
    return {
      active,
      phase,
      elapsedRealSec,
      replayTimeSec,
      clipStartSec,
      clipEndSec,
      impactTriggered,
      bufferedFrames: frameBuffer.length,
      bufferedTracers: tracerBuffer.length,
      meta
    };
  }

  return {
    BUFFER_SECONDS,
    DEATH_DROP_SEC,
    REPLAY_WINDOW_SEC,
    SLOWMO_WINDOW_SEC,
    MIN_SKIP_ELAPSED_SEC,
    recordSnapshot,
    recordShotTracer,
    clearBuffer,
    sampleActorAt,
    startKillcam,
    update,
    canSkip,
    skip,
    stop,
    isActive,
    getDebugState
  };
});
