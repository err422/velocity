// =====================================================================
// VELOCITY — Call of Duty BO6 / MW3 3D Killcam & Final Killcam System
// Records a rolling 6.0s combat snapshot & tracer ring buffer at 30 Hz,
// plus a per-engagement Damage Taken Ledger for exact hit/headshot
// breakdowns. Plays both mid-match skippable Killcams and match-ending
// gold slow-motion Final Killcams with a dedicated first-person killer
// 3D weapon viewmodel (exact weapon, camo finish, and attachments),
// world-projected crimson "YOU" target chevron, and Calling Card HUD.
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

  const BUFFER_SECONDS = 6.0;
  const SAMPLE_INTERVAL_SEC = 1 / 30;
  const DEATH_DROP_SEC = 0.52;
  const REPLAY_WINDOW_SEC = 2.75;
  const FINAL_REPLAY_WINDOW_SEC = 3.10;
  const SLOWMO_WINDOW_SEC = 0.54;
  const SLOWMO_RATE = 0.34;
  const FINAL_SLOWMO_WINDOW_SEC = 1.05;
  const FINAL_SLOWMO_RATE = 0.25;
  const POST_IMPACT_HOLD_SEC = 0.44;
  const FINAL_POST_IMPACT_HOLD_SEC = 1.05;
  const MIN_SKIP_ELAPSED_SEC = 0.65;
  const DAMAGE_LEDGER_WINDOW_SEC = 8.0;

  // Rolling ring buffers (plain objects — zero Three.js GC churn)
  let frameBuffer = [];
  let tracerBuffer = [];
  let lastSampleTimeSec = -1;

  // Per-victim engagement damage ledger: Map<victimUid, Array<HitEntry>>
  const damageLedger = new Map();

  // Active playback state
  let active = false;
  let mode = 'killcam'; // 'killcam' | 'final'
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
  let onCompleteCb = null;

  // HUD DOM refs (lazily created in browser)
  let hudEl = null;
  let hudBadgeEl = null;
  let hudTimeEl = null;
  let hudSlowEl = null;
  let hudHeaderSubEl = null;
  let hudProgressEl = null;
  let hudSkipEl = null;
  let hudHitmarkerEl = null;
  let hudDamageEl = null;
  let hudTargetTagEl = null;
  let hudCardWrapEl = null;
  let victimRig = null;
  let hiddenKillerUid = null;
  let hitmarkerTimer = 0;

  // Dedicated Killer 1P 3D Weapon Viewmodel Overlay Pass
  let kcVmScene = null;
  let kcVmCamera = null;
  let kcVmWeaponHolder = null;
  let kcVmWeaponMesh = null;
  let kcVmFlashMesh = null;
  let kcVmFlashLight = null;
  let kcVmBuiltSig = '';
  let kcRecoilKick = 0;
  let kcFlashTimer = 0;
  let kcAdsSmooth = 0;
  let kcSwayClock = 0;

  // Pre-allocated Three.js math scratchpad
  let _camPos = null;
  let _lookTarget = null;
  let _smoothCamPos = null;
  let _smoothLook = null;
  let _dirVec = null;
  let _tracerStart = null;
  let _tracerEnd = null;
  let _looker = null;
  let _projVec = null;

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
    _projVec = new T.Vector3();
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
      return (LS.WEAPON_SPECS[raw].name || LS.WEAPON_SPECS[raw].shortName || raw).toUpperCase();
    }
    if (LS && LS.SCORESTREAKS && LS.SCORESTREAKS[raw]) {
      return (LS.SCORESTREAKS[raw].name || LS.SCORESTREAKS[raw].shortName || raw).toUpperCase();
    }
    if (raw === 'void') return 'VOID FALL';
    if (raw === 'nuke') return 'TACTICAL NUKE';
    return raw.toUpperCase();
  }

  function resolveAttachmentNames(attachments) {
    if (!attachments || typeof attachments !== 'object') return [];
    const LS = root.LoadoutsSystem;
    const out = [];
    for (const key of Object.keys(attachments)) {
      const id = attachments[key];
      if (!id) continue;
      if (LS && LS.ATTACHMENTS && LS.ATTACHMENTS[id] && LS.ATTACHMENTS[id].name) {
        out.push(String(LS.ATTACHMENTS[id].name).toUpperCase());
      } else {
        out.push(String(id).replace(/^[a-z]+_/, '').replace(/_/g, ' ').toUpperCase());
      }
      if (out.length >= 4) break;
    }
    return out;
  }

  function resolveCamoDisplay(camoId) {
    const id = String(camoId || 'factory');
    if (root.BotCosmetics && typeof root.BotCosmetics.getCamoMeta === 'function') {
      return root.BotCosmetics.getCamoMeta(id);
    }
    if (root.KnivesSystem && root.KnivesSystem.FINISHES && root.KnivesSystem.FINISHES[id]) {
      const f = root.KnivesSystem.FINISHES[id];
      return { id, name: f.name || id.toUpperCase(), color: f.swatch || '#94a3b8', tier: 'standard' };
    }
    return { id, name: id === 'factory' ? 'FACTORY' : id.replace(/_/g, ' ').toUpperCase(), color: '#94a3b8', tier: 'standard' };
  }

  // ---------- 1. Engagement Damage Taken Ledger ----------
  function recordIncomingHit(victimUid, hit) {
    const vUid = String(victimUid || '');
    if (!vUid || !hit) return;
    const nowSec = Number.isFinite(hit.nowSec) ? Number(hit.nowSec) : (Date.now() * 0.001);
    const dmg = Math.max(0, Math.round(Number(hit.damage) || 0));
    if (dmg <= 0) return;

    let list = damageLedger.get(vUid);
    if (!list) {
      list = [];
      damageLedger.set(vUid, list);
    }
    list.push({
      t: nowSec,
      attackerUid: String(hit.attackerUid || 'env'),
      attackerName: String(hit.attackerName || 'HOSTILE'),
      damage: dmg,
      headshot: Boolean(hit.headshot),
      weaponId: String(hit.weaponId || hit.slot || 'rifle'),
      distance: Number(hit.distance) || 0
    });
    const cutoff = nowSec - DAMAGE_LEDGER_WINDOW_SEC;
    while (list.length > 0 && list[0].t < cutoff) {
      list.shift();
    }
    if (list.length > 24) {
      list.splice(0, list.length - 24);
    }
  }

  function clearDamageLedger(victimUid) {
    if (victimUid) {
      damageLedger.delete(String(victimUid));
    } else {
      damageLedger.clear();
    }
  }

  function getEngagementDamageSummary(victimUid, killerUid, nowSec, fallbackInfo) {
    const vUid = String(victimUid || '');
    const kUid = String(killerUid || '');
    const refTime = Number.isFinite(nowSec) ? Number(nowSec) : (Date.now() * 0.001);
    const rawList = damageLedger.get(vUid) || [];
    const recent = rawList.filter((h) => refTime - h.t <= DAMAGE_LEDGER_WINDOW_SEC);

    let totalDamage = 0;
    let killerDamage = 0;
    let hits = 0;
    let headshots = 0;
    let bodyHits = 0;
    let distance = Number(fallbackInfo && fallbackInfo.distance) || 0;
    let weaponId = String((fallbackInfo && (fallbackInfo.weaponId || fallbackInfo.slot)) || 'rifle');
    const assistMap = new Map();

    for (let i = 0; i < recent.length; i++) {
      const h = recent[i];
      totalDamage += h.damage;
      if (!kUid || h.attackerUid === kUid) {
        killerDamage += h.damage;
        hits += 1;
        if (h.headshot) headshots += 1;
        else bodyHits += 1;
        if (h.distance > 0) distance = h.distance;
        if (h.weaponId) weaponId = h.weaponId;
      } else {
        const prev = assistMap.get(h.attackerUid) || { name: h.attackerName, damage: 0, hits: 0 };
        prev.damage += h.damage;
        prev.hits += 1;
        assistMap.set(h.attackerUid, prev);
      }
    }

    // Fallback when lethal elimination was recorded without prior non-lethal hits
    if (hits === 0 && fallbackInfo) {
      const fbDmg = Math.max(1, Math.round(Number(fallbackInfo.damage) || 100));
      const fbHs = Boolean(fallbackInfo.headshot);
      hits = 1;
      headshots = fbHs ? 1 : 0;
      bodyHits = fbHs ? 0 : 1;
      killerDamage = fbDmg;
      totalDamage = Math.max(totalDamage, fbDmg);
    }

    return {
      totalDamage,
      killerDamage,
      hits,
      headshots,
      bodyHits,
      assists: Array.from(assistMap.values()).slice(0, 2),
      weaponId,
      distance: Number(distance.toFixed(1))
    };
  }

  // ---------- 2. Rolling Combat Ring Buffer ----------
  function recordSnapshot(nowSec, localActor, remotePlayers) {
    if (active) return; // Freeze recording while playing back a killcam
    const t = Number(nowSec);
    if (!Number.isFinite(t)) return;
    if (lastSampleTimeSec >= 0 && t - lastSampleTimeSec < SAMPLE_INTERVAL_SEC - 1e-4) return;
    lastSampleTimeSec = t;

    const CS = root.CombatSystem;
    const actors = {};
    if (localActor && localActor.uid) {
      actors[localActor.uid] = {
        x: Number(localActor.x) || 0,
        y: Number(localActor.y) || 0,
        z: Number(localActor.z) || 0,
        yaw: Number(localActor.yaw) || 0,
        pitch: Number(localActor.pitch) || 0,
        eye: Number(localActor.eye) || 1.62,
        ads: Number(localActor.ads) || 0,
        posture: localActor.posture || 'standing',
        weaponId: localActor.weaponId || 'rifle',
        camoId: localActor.camoId || 'factory',
        alive: localActor.alive !== false
      };
    }
    if (Array.isArray(remotePlayers)) {
      for (let i = 0; i < remotePlayers.length; i++) {
        const rp = remotePlayers[i];
        if (!rp || !rp.uid) continue;
        if (localActor && rp.uid === localActor.uid) continue;
        const livePose = CS && typeof CS.getRemoteAvatarPose === 'function' ? CS.getRemoteAvatarPose(rp.uid) : null;
        actors[rp.uid] = {
          x: livePose ? livePose.x : (Number(rp.x) || 0),
          y: livePose ? livePose.y : (Number(rp.y) || 0),
          z: livePose ? livePose.z : (Number(rp.z) || 0),
          yaw: livePose ? livePose.yaw : (Number(rp.yaw) || 0),
          pitch: livePose ? (livePose.pitch || 0) : 0,
          eye: livePose && livePose.posture === 'crouching' ? 1.12 : (livePose && livePose.posture === 'sliding' ? 0.96 : 1.56),
          ads: livePose ? (livePose.ads || 0) : 0,
          posture: livePose ? (livePose.posture || 'standing') : 'standing',
          weaponId: (livePose && livePose.weaponId) || rp.slot || 'rifle',
          camoId: (livePose && livePose.camoId) || rp.camoId || 'factory',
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

  function recordShotTracer(nowSec, sx, sy, sz, ex, ey, ez, colorHex, shooterUid) {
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
      color: Number(colorHex) || 0xffa065,
      shooterUid: shooterUid ? String(shooterUid) : ''
    });
    if (tracerBuffer.length > 110) {
      tracerBuffer.splice(0, tracerBuffer.length - 110);
    }
  }

  function clearBuffer() {
    frameBuffer = [];
    tracerBuffer = [];
    lastSampleTimeSec = -1;
    damageLedger.clear();
    stop();
  }

  // ---------- 3. Pose Sampling & Interpolation ----------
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
        ads: lerp(prev.a.ads || 0, next.a.ads || 0, u),
        posture: prev.a.posture || 'standing',
        weaponId: prev.a.weaponId || 'rifle',
        camoId: prev.a.camoId || 'factory',
        alive: prev.a.alive
      };
    }
    if (prev) return { ...prev.a };
    if (next) return { ...next.a };
    return fallbackPos ? { ...fallbackPos } : null;
  }

  // ---------- 4. Dedicated Killer 1P 3D Weapon Viewmodel Overlay ----------
  function disposeKillerViewmodelMesh() {
    if (kcVmWeaponMesh && kcVmWeaponHolder) {
      kcVmWeaponHolder.remove(kcVmWeaponMesh);
      const VI = root.VelocityInternal;
      if (VI && typeof VI.disposeGroupResources === 'function') {
        try { VI.disposeGroupResources(kcVmWeaponMesh); } catch (_) {}
      }
    }
    kcVmWeaponMesh = null;
    kcVmBuiltSig = '';
  }

  function ensureKillerViewmodelOverlay(renderer) {
    const T = root.THREE;
    const VI = root.VelocityInternal;
    if (!T || !VI || typeof VI.buildWeaponModel !== 'function' || !meta || meta.isSelfOrVoid) return false;
    const wepId = String(meta.weaponId || 'rifle');
    if (wepId === 'knife' || wepId === 'melee' || wepId === 'void' || wepId === 'nuke') return false;

    if (!kcVmScene) {
      kcVmScene = new T.Scene();
      const aspect = (typeof window !== 'undefined' && window.innerHeight > 0) ? (window.innerWidth / window.innerHeight) : (16 / 9);
      kcVmCamera = new T.PerspectiveCamera(60, aspect, 0.01, 10);
      kcVmScene.add(kcVmCamera);
      if (renderer && typeof VI.createStudioEnvMap === 'function') {
        try { kcVmScene.environment = VI.createStudioEnvMap(renderer); } catch (_) {}
      }
      kcVmScene.add(new T.HemisphereLight(0xc8ecff, 0x1b2836, 1.35));
      const key = new T.DirectionalLight(0xfff4e6, 2.35);
      key.position.set(2.0, 3.0, 2.5);
      kcVmScene.add(key);
      const rim = new T.DirectionalLight(0x66e4ff, 1.55);
      rim.position.set(-2.5, 1.4, -1.5);
      kcVmScene.add(rim);

      kcVmWeaponHolder = new T.Group();
      kcVmScene.add(kcVmWeaponHolder);

      // Subtle 3D muzzle flash billboard star
      const flashGeo = new T.OctahedronGeometry(0.048, 0);
      const flashMat = new T.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.92 });
      kcVmFlashMesh = new T.Mesh(flashGeo, flashMat);
      kcVmFlashMesh.visible = false;
      kcVmWeaponHolder.add(kcVmFlashMesh);

      kcVmFlashLight = new T.PointLight(0xffc96b, 0, 2.2);
      kcVmWeaponHolder.add(kcVmFlashLight);
    }

    const sig = `${wepId}|${meta.camoId || 'factory'}|${JSON.stringify(meta.attachments || {})}`;
    if (kcVmWeaponMesh && kcVmBuiltSig === sig) return true;

    disposeKillerViewmodelMesh();
    try {
      const KS = root.KnivesSystem;
      const item = KS && typeof KS.sanitizeWeaponItem === 'function'
        ? KS.sanitizeWeaponItem({ weaponType: wepId, finishId: meta.camoId || 'factory', floatValue: 0.06, patternSeed: 19 })
        : { weaponType: wepId, finishId: meta.camoId || 'factory', skinId: meta.camoId || 'factory', floatValue: 0.06, patternSeed: 19 };
      const built = VI.buildWeaponModel(item, renderer || null, meta.attachments || {});
      if (!built || !built.group) return false;
      kcVmWeaponMesh = built.group;
      kcVmWeaponMesh.scale.setScalar(0.92);
      kcVmWeaponHolder.add(kcVmWeaponMesh);
      kcVmBuiltSig = sig;
      return true;
    } catch (_) {
      return false;
    }
  }

  function renderKillerViewmodel(renderer) {
    if (!active || !meta || meta.isSelfOrVoid || phase !== 'replay' || !renderer) return false;
    if (!ensureKillerViewmodelOverlay(renderer) || !kcVmScene || !kcVmCamera || !kcVmWeaponHolder) return false;
    if (typeof window !== 'undefined' && window.innerHeight > 0) {
      const aspect = window.innerWidth / window.innerHeight;
      if (Math.abs(kcVmCamera.aspect - aspect) > 0.01) {
        kcVmCamera.aspect = aspect;
        kcVmCamera.updateProjectionMatrix();
      }
    }
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(kcVmScene, kcVmCamera);
    renderer.autoClear = prevAutoClear;
    return true;
  }

  // ---------- 5. BO6 / MW3 Broadcast Killcam HUD ----------
  function ensureHud() {
    if (typeof document === 'undefined') return null;
    if (hudEl) return hudEl;
    hudEl = document.createElement('div');
    hudEl.id = 'killcamHud';
    hudEl.className = 'killcam-hud hidden';
    hudEl.dataset.mode = 'killcam';
    hudEl.innerHTML = `
      <div class="kc-top-bar">
        <div class="kc-top-left">
          <span class="kc-badge" id="kcBadge">KILLCAM</span>
          <span class="kc-timecode" id="kcTimecode">REPLAY · -02.7S</span>
          <span class="kc-slowmo hidden" id="kcSlowmo">SLOW-MO</span>
        </div>
        <div class="kc-top-right" id="kcHeaderSub">ELIMINATION REPLAY</div>
      </div>

      <div class="kc-target-tag hidden" id="kcTargetTag" aria-hidden="true">
        <span class="kc-target-label" id="kcTargetLabel">YOU</span>
        <span class="kc-target-chevron"></span>
      </div>

      <aside class="kc-damage-panel" id="kcDamagePanel" aria-label="Damage breakdown"></aside>

      <div class="kc-reticle" aria-hidden="true">
        <span class="kc-ret-h"></span>
        <span class="kc-ret-v"></span>
      </div>
      <div class="kc-hitmarker" id="kcHitmarker" aria-hidden="true"></div>

      <div class="kc-bottom-bar">
        <div class="kc-progress-track"><div class="kc-progress-fill" id="kcProgressFill"></div></div>
        <div class="kc-bottom-inner">
          <div class="kc-calling-card-wrap" id="kcCallingCardWrap"></div>
          <button type="button" class="kc-skip-btn" id="kcSkipBtn">SKIP KILLCAM [SPACE / F]</button>
        </div>
      </div>
    `;
    document.body.appendChild(hudEl);
    hudBadgeEl = document.getElementById('kcBadge');
    hudTimeEl = document.getElementById('kcTimecode');
    hudSlowEl = document.getElementById('kcSlowmo');
    hudHeaderSubEl = document.getElementById('kcHeaderSub');
    hudProgressEl = document.getElementById('kcProgressFill');
    hudSkipEl = document.getElementById('kcSkipBtn');
    hudHitmarkerEl = document.getElementById('kcHitmarker');
    hudDamageEl = document.getElementById('kcDamagePanel');
    hudTargetTagEl = document.getElementById('kcTargetTag');
    hudCardWrapEl = document.getElementById('kcCallingCardWrap');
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
    const isFinal = info.mode === 'final';
    el.dataset.mode = isFinal ? 'final' : 'killcam';

    if (hudBadgeEl) {
      hudBadgeEl.textContent = isFinal ? 'FINAL KILLCAM' : 'KILLCAM';
    }
    if (hudHeaderSubEl) {
      hudHeaderSubEl.textContent = isFinal
        ? `MATCH-WINNING ELIMINATION · ${String(info.attackerName || 'HOSTILE').toUpperCase()}`
        : (info.isSelfOrVoid ? 'ELIMINATION CAM' : `${String(info.attackerName || 'HOSTILE').toUpperCase()} POV`);
    }

    const CS = root.CareerStatsSystem;
    const BC = root.BotCosmetics;
    const lvl = Math.max(1, Math.floor(Number(info.attackerLevel) || 1));
    const prest = Math.max(0, Math.floor(Number(info.attackerPrestige) || 0));
    const emblem = CS && typeof CS.buildRankEmblemSvg === 'function' ? CS.buildRankEmblemSvg(lvl, prest, 44) : '';
    const rankTag = CS && typeof CS.formatRankLabel === 'function' ? CS.formatRankLabel(lvl, prest) : `LV ${lvl}`;
    const cardSvg = BC && typeof BC.buildCallingCardSvg === 'function'
      ? BC.buildCallingCardSvg(info.callingCardId || 'recon_grid', null, 340, 66)
      : '';
    const camoMeta = resolveCamoDisplay(info.camoId);
    const wepName = resolveWeaponDisplay(info.weaponId);
    const attachList = resolveAttachmentNames(info.attachments);
    const clanTagHtml = info.clanTag ? `<span class="kc-clan-tag">[${escapeHtml(info.clanTag)}]</span>` : '';
    const teamCls = info.attackerTeam === 'alpha' ? 'alpha' : (info.attackerTeam === 'bravo' ? 'bravo' : '');

    if (hudCardWrapEl) {
      const attachHtml = attachList.length
        ? `<div class="kc-attach-row">${attachList.map((a) => `<span class="kc-attach-item">${escapeHtml(a)}</span>`).join('')}</div>`
        : '';
      hudCardWrapEl.innerHTML = `
        <div class="kc-card-banner">
          <div class="kc-card-art" aria-hidden="true">${cardSvg}</div>
          <div class="kc-card-overlay">
            <div class="kc-emblem">${emblem}</div>
            <div class="kc-card-identity">
              <div class="kc-killed-by">${isFinal ? 'FINAL KILL BY' : 'KILLED BY'}</div>
              <div class="kc-killer-line">
                <span class="kc-rank-tag">${escapeHtml(rankTag)}</span>
                ${clanTagHtml}
                <span class="kc-killer-name ${teamCls}">${escapeHtml(info.attackerName || 'HOSTILE')}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="kc-loadout-strip">
          <div class="kc-loadout-top">
            <span class="kc-wep-name">${escapeHtml(wepName)}</span>
            <span class="kc-camo-tag">
              <span class="kc-camo-swatch" style="background:${escapeHtml(camoMeta.accent || camoMeta.color || '#94a3b8')}"></span>
              ${escapeHtml(camoMeta.name || 'FACTORY')}
            </span>
          </div>
          ${attachHtml}
        </div>
      `;
    }

    if (hudDamageEl) {
      const dmg = info.damageSummary || { totalDamage: 100, killerDamage: 100, hits: 1, headshots: info.headshot ? 1 : 0, bodyHits: info.headshot ? 0 : 1, assists: [], distance: info.distance || 0 };
      const distStr = dmg.distance > 0 ? `${Math.round(dmg.distance)}M` : (info.distance > 0 ? `${Math.round(info.distance)}M` : '--');
      const assistRows = Array.isArray(dmg.assists) && dmg.assists.length
        ? dmg.assists.map((a) => `<div class="kc-dmg-assist"><span>ASSIST · ${escapeHtml(a.name)}</span><strong>${a.damage} DMG</strong></div>`).join('')
        : '';
      hudDamageEl.innerHTML = `
        <div class="kc-dmg-hdr">${isFinal ? 'ELIMINATION LOG' : 'DAMAGE TAKEN'}</div>
        <div class="kc-dmg-grid">
          <div class="kc-dmg-stat"><span>TOTAL DMG</span><strong>${dmg.totalDamage}</strong></div>
          <div class="kc-dmg-stat"><span>HITS</span><strong>${dmg.hits}</strong></div>
          <div class="kc-dmg-stat"><span>HEADSHOTS</span><strong class="${dmg.headshots > 0 ? 'kc-hs-accent' : ''}">${dmg.headshots}</strong></div>
          <div class="kc-dmg-stat"><span>DISTANCE</span><strong>${escapeHtml(distStr)}</strong></div>
        </div>
        ${assistRows}
      `;
    }

    const labelEl = document.getElementById('kcTargetLabel');
    if (labelEl) {
      const localUid = root.NetcodeSystem && typeof root.NetcodeSystem.getState === 'function' ? root.NetcodeSystem.getState().localUid : '';
      labelEl.textContent = (!info.victimUid || info.victimUid === localUid)
        ? 'YOU'
        : String(info.victimName || 'TARGET').toUpperCase();
    }
    if (hudTargetTagEl) hudTargetTagEl.classList.add('hidden');
    if (hudSlowEl) hudSlowEl.classList.add('hidden');
    if (hudProgressEl) hudProgressEl.style.width = '0%';
    if (hudHitmarkerEl) hudHitmarkerEl.classList.remove('show');
    if (hudSkipEl) {
      hudSkipEl.style.display = isFinal ? 'none' : '';
      hudSkipEl.classList.add('locked');
    }
    el.classList.remove('hidden');
  }

  // ---------- 6. Victim 3D Replay Rig & Killer Avatar Visibility ----------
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
      if (av && av.visual && av.visual.group) av.visual.group.visible = av.alive !== false;
      else if (av && av.group) av.group.visible = av.alive !== false;
    }
    hiddenKillerUid = null;
  }

  function hideKillerAvatarForPov(uid) {
    if (!uid) return;
    if (hiddenKillerUid && hiddenKillerUid !== uid) restoreHiddenKillerAvatar();
    if (root.CombatSystem && typeof root.CombatSystem.getRemoteAvatar === 'function') {
      const av = root.CombatSystem.getRemoteAvatar(uid);
      const grp = av && (av.visual ? av.visual.group : av.group);
      if (grp) {
        grp.visible = false;
        hiddenKillerUid = uid;
      }
    }
  }

  function playImpactAudio() {
    try {
      if (root.WeaponAudio && typeof root.WeaponAudio.hitmarker === 'function') {
        root.WeaponAudio.hitmarker(Boolean(meta && meta.headshot));
      } else if (root.WeaponAudio && typeof root.WeaponAudio.hit === 'function') {
        root.WeaponAudio.hit(Boolean(meta && meta.headshot));
      }
    } catch (_) {}
  }

  function updateTargetChevronProjection(camera, vPose) {
    if (!hudTargetTagEl || !camera || !vPose || !_projVec || typeof window === 'undefined') return;
    _projVec.set(vPose.x, vPose.y + 2.02, vPose.z);
    _projVec.project(camera);
    // Strict frustum guard: never render inverted marker when behind camera
    if (_projVec.z < -1 || _projVec.z > 1) {
      hudTargetTagEl.classList.add('hidden');
      return;
    }
    const sx = (_projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-_projVec.y * 0.5 + 0.5) * window.innerHeight;
    if (sx < 24 || sx > window.innerWidth - 24 || sy < 56 || sy > window.innerHeight - 96) {
      hudTargetTagEl.classList.add('hidden');
      return;
    }
    hudTargetTagEl.classList.remove('hidden');
    hudTargetTagEl.style.transform = `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -100%)`;
  }

  // ---------- 7. Lifecycle: Start / StartFinalKillcam / Update / Skip / Stop ----------
  function startReplayInternal(info, replayMode, completeCallback) {
    if (!info) return false;
    const isFinal = replayMode === 'final';
    const nowSec = Number.isFinite(info.nowSec) ? Number(info.nowSec) : (frameBuffer.length ? frameBuffer[frameBuffer.length - 1].t : 0);
    const killerUid = info.attackerUid || info.killerUid || '';
    const victimUid = info.victimUid || '';
    const weaponId = info.weaponId || info.slot || 'rifle';
    const isSelfOrVoid = !killerUid || killerUid === 'env' || killerUid === victimUid || weaponId === 'void';

    const winSec = isFinal ? FINAL_REPLAY_WINDOW_SEC : REPLAY_WINDOW_SEC;
    const winStart = nowSec - winSec;
    const slicedFrames = frameBuffer.filter((fr) => fr.t >= winStart && fr.t <= nowSec + 0.05);
    const slicedTracers = tracerBuffer.filter((tr) => tr.t >= winStart && tr.t <= nowSec + 0.05);

    const killerFallback = info.killerPos
      ? { x: Number(info.killerPos.x) || 0, y: Number(info.killerPos.y) || 0, z: Number(info.killerPos.z) || 0, yaw: Number(info.killerPos.yaw) || 0, pitch: 0, eye: 1.56, ads: 0.75, posture: 'standing', alive: true }
      : null;
    const victimFallback = info.victimPos
      ? { x: Number(info.victimPos.x) || 0, y: Number(info.victimPos.y) || 0, z: Number(info.victimPos.z) || 0, yaw: Number(info.victimPos.yaw) || 0, pitch: Number(info.victimPos.pitch) || 0, eye: Number(info.victimPos.eye) || 1.62, ads: 0, posture: 'standing', alive: true }
      : { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.62, ads: 0, posture: 'standing', alive: true };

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
      clipStartSec = Math.max(0, clipEndSec - 1.3);
    }

    const damageSummary = info.damageSummary || getEngagementDamageSummary(victimUid, killerUid, nowSec, {
      damage: info.damage || 100,
      headshot: info.headshot,
      weaponId,
      distance: info.distance
    });

    meta = {
      mode: isFinal ? 'final' : 'killcam',
      attackerUid: killerUid,
      attackerName: String(info.attackerName || info.killerName || (isSelfOrVoid ? 'HAZARD' : 'HOSTILE')),
      attackerTeam: info.attackerTeam || info.killerTeam || '',
      attackerLevel: Number(info.attackerLevel || info.killerLevel) || 1,
      attackerPrestige: Number(info.attackerPrestige || info.killerPrestige) || 0,
      camoId: info.camoId || info.attackerCamoId || info.killerCamoId || 'factory',
      callingCardId: info.callingCardId || info.attackerCallingCardId || info.killerCallingCardId || 'recon_grid',
      clanTag: info.clanTag || info.attackerClanTag || info.killerClanTag || '',
      attachments: info.attachments || info.attackerAttachments || info.killerAttachments || null,
      victimUid,
      victimName: String(info.victimName || 'YOU'),
      weaponId,
      headshot: Boolean(info.headshot),
      distance: Number(info.distance) || damageSummary.distance || 0,
      damageSummary,
      killerFallback,
      victimFallback,
      isSelfOrVoid
    };

    active = true;
    mode = isFinal ? 'final' : 'killcam';
    phase = isFinal ? 'replay' : 'death_drop';
    elapsedRealSec = 0;
    replayTimeSec = clipStartSec;
    postImpactSec = 0;
    impactTriggered = false;
    nextTracerIdx = 0;
    hitmarkerTimer = 0;
    kcRecoilKick = 0;
    kcFlashTimer = 0;
    kcAdsSmooth = 0.65;
    kcSwayClock = 0;
    onCompleteCb = typeof completeCallback === 'function' ? completeCallback : null;

    if (ensureThreeScratch()) {
      if (isFinal && !isSelfOrVoid) {
        const k0 = sampleActorAt(clipFrames, killerUid, clipStartSec, killerFallback);
        const v0 = sampleActorAt(clipFrames, victimUid, clipStartSec, victimFallback);
        if (k0 && v0) {
          _smoothCamPos.set(k0.x, k0.y + 1.58, k0.z);
          _smoothLook.set(v0.x, v0.y + 1.32, v0.z);
        }
        hideKillerAvatarForPov(killerUid);
      } else {
        _smoothCamPos.set(victimFallback.x, victimFallback.y + (victimFallback.eye || 1.62), victimFallback.z);
        _smoothLook.set(
          killerFallback ? killerFallback.x : victimFallback.x - Math.sin(victimFallback.yaw || 0) * 6,
          killerFallback ? killerFallback.y + 1.45 : victimFallback.y + 1.3,
          killerFallback ? killerFallback.z : victimFallback.z - Math.cos(victimFallback.yaw || 0) * 6
        );
      }
    }

    populateHud(meta);
    return true;
  }

  function startKillcam(info) {
    return startReplayInternal(info, 'killcam', null);
  }

  function startFinalKillcam(info, onComplete) {
    return startReplayInternal(info, 'final', onComplete);
  }

  function update(dt, camera, scene, baseFov) {
    if (!active || !meta) return false;
    const stepDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    elapsedRealSec += stepDt;
    const isFinal = mode === 'final';

    if (hudSkipEl && !isFinal) {
      hudSkipEl.classList.toggle('locked', elapsedRealSec < MIN_SKIP_ELAPSED_SEC);
    }
    if (hitmarkerTimer > 0) {
      hitmarkerTimer = Math.max(0, hitmarkerTimer - stepDt);
      if (hitmarkerTimer === 0 && hudHitmarkerEl) {
        hudHitmarkerEl.classList.remove('show');
      }
    }
    if (kcRecoilKick > 0) kcRecoilKick = Math.max(0, kcRecoilKick - stepDt * 7.5);
    if (kcFlashTimer > 0) kcFlashTimer = Math.max(0, kcFlashTimer - stepDt);

    const hasThree = Boolean(camera && ensureThreeScratch());
    const fovBase = Number(baseFov) || 85;

    // PHASE 1: Dramatic Death-Drop Beat (mid-match only: 0.0s -> 0.52s)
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
        phase = 'replay';
        replayTimeSec = meta.isSelfOrVoid ? clipEndSec : clipStartSec;
        if (!meta.isSelfOrVoid) {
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
    const slowWin = isFinal ? FINAL_SLOWMO_WINDOW_SEC : SLOWMO_WINDOW_SEC;
    const slowRate = isFinal ? FINAL_SLOWMO_RATE : SLOWMO_RATE;
    const remainingToImpact = Math.max(0, clipEndSec - replayTimeSec);
    const inSlowMo = !meta.isSelfOrVoid && remainingToImpact <= slowWin;
    const rate = inSlowMo ? slowRate : 1.0;

    if (replayTimeSec < clipEndSec) {
      replayTimeSec = Math.min(clipEndSec, replayTimeSec + stepDt * rate);
    } else {
      if (!impactTriggered) {
        impactTriggered = true;
        hitmarkerTimer = isFinal ? 0.52 : 0.36;
        kcRecoilKick = 1.0;
        kcFlashTimer = 0.07;
        if (hudHitmarkerEl) hudHitmarkerEl.classList.add('show');
        playImpactAudio();
        if (!meta.isSelfOrVoid && root.CombatSystem && typeof root.CombatSystem.spawnTracer === 'function' && hasThree) {
          const kf = sampleActorAt(clipFrames, meta.attackerUid, clipEndSec, meta.killerFallback);
          const vf = sampleActorAt(clipFrames, meta.victimUid, clipEndSec, meta.victimFallback);
          if (kf && vf) {
            _tracerStart.set(kf.x, kf.y + 1.46, kf.z);
            _tracerEnd.set(vf.x, vf.y + (meta.headshot ? 1.54 : 1.18), vf.z);
            root.CombatSystem.spawnTracer(_tracerStart, _tracerEnd, isFinal ? 0xfacc15 : (meta.headshot ? 0xff4d5e : 0xffb347));
          }
        }
      }
      postImpactSec += stepDt;
    }

    // Replay recorded tracers crossed by replayTimeSec + sync 1P weapon kick & flash
    while (nextTracerIdx < clipTracers.length && clipTracers[nextTracerIdx].t <= replayTimeSec) {
      const tr = clipTracers[nextTracerIdx++];
      if (!tr.shooterUid || tr.shooterUid === meta.attackerUid) {
        kcRecoilKick = Math.min(1, kcRecoilKick + 0.65);
        kcFlashTimer = 0.055;
      }
      if (root.CombatSystem && typeof root.CombatSystem.spawnTracer === 'function' && hasThree) {
        _tracerStart.set(tr.sx, tr.sy, tr.sz);
        _tracerEnd.set(tr.ex, tr.ey, tr.ez);
        root.CombatSystem.spawnTracer(_tracerStart, _tracerEnd, tr.color);
      }
    }

    // Update 3D Camera, Killer 1P Weapon Viewmodel Pose, Victim Rig, & Projected "YOU" Chevron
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
          const crouchY = vPose.posture === 'crouching' ? 0.72 : (vPose.posture === 'sliding' ? 0.65 : 1.0);
          rig.group.scale.y = crouchY;
          const fallFrac = impactTriggered ? Math.min(1, postImpactSec / 0.34) : 0;
          rig.group.rotation.x = -fallFrac * 1.18;
        }

        _dirVec.set(vPose.x - kPose.x, (vPose.y + 1.32) - (kPose.y + (kPose.eye || 1.56)), vPose.z - kPose.z);
        const dist = _dirVec.length();
        if (dist > 0.001) _dirVec.divideScalar(dist);
        const offset = Math.min(0.24, dist * 0.12);
        _camPos.set(
          kPose.x + _dirVec.x * offset,
          kPose.y + (kPose.eye || 1.56) + _dirVec.y * offset,
          kPose.z + _dirVec.z * offset
        );
        const aimY = meta.headshot ? 1.54 : 1.24;
        _lookTarget.set(vPose.x, vPose.y + aimY, vPose.z);

        const posDamp = 1 - Math.exp(-16 * stepDt);
        const lookDamp = 1 - Math.exp(-(inSlowMo ? 14 : 10) * stepDt);
        _smoothCamPos.lerp(_camPos, Math.max(0.18, posDamp));
        _smoothLook.lerp(_lookTarget, Math.max(0.14, lookDamp));

        camera.position.copy(_smoothCamPos);
        _looker.position.copy(camera.position);
        _looker.lookAt(_smoothLook);
        camera.quaternion.copy(_looker.quaternion);

        const adsTarget = Math.max(inSlowMo ? 0.85 : 0.35, Number(kPose.ads) || 0);
        kcAdsSmooth += (adsTarget - kcAdsSmooth) * Math.min(1, stepDt * 9);
        const targetFov = inSlowMo ? Math.max(54, fovBase - 18) : lerp(Math.max(66, fovBase - 4), Math.max(58, fovBase - 13), kcAdsSmooth);
        camera.fov += (targetFov - camera.fov) * Math.min(1, stepDt * 8);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();

        // Update floating crimson YOU chevron over victim rig
        updateTargetChevronProjection(camera, vPose);

        // Animate Killer 1P 3D Weapon Holder (hip -> ADS blend, micro sway, shot recoil kick & muzzle flash)
        if (kcVmWeaponHolder) {
          kcSwayClock += stepDt * (inSlowMo ? 1.1 : 3.2);
          const swayX = Math.sin(kcSwayClock) * 0.004 * (1 - kcAdsSmooth * 0.65);
          const swayY = Math.cos(kcSwayClock * 1.4) * 0.003 * (1 - kcAdsSmooth * 0.65);
          const hipX = 0.21, hipY = -0.20, hipZ = -0.44;
          const adsX = 0.055, adsY = -0.145, adsZ = -0.35;
          kcVmWeaponHolder.position.set(
            lerp(hipX, adsX, kcAdsSmooth) + swayX,
            lerp(hipY, adsY, kcAdsSmooth) + swayY + kcRecoilKick * 0.012,
            lerp(hipZ, adsZ, kcAdsSmooth) + kcRecoilKick * 0.058
          );
          kcVmWeaponHolder.rotation.set(
            kcRecoilKick * 0.085,
            lerp(0.05, 0.012, kcAdsSmooth),
            lerp(-0.04, 0, kcAdsSmooth) + swayX * 1.5
          );
          if (kcVmFlashMesh) {
            const showFlash = kcFlashTimer > 0;
            kcVmFlashMesh.visible = showFlash;
            if (showFlash) {
              kcVmFlashMesh.position.set(0, 0.04, -0.52);
              kcVmFlashMesh.rotation.z += stepDt * 24;
              kcVmFlashMesh.scale.setScalar(0.8 + (kcFlashTimer / 0.07) * 0.55);
            }
          }
          if (kcVmFlashLight) {
            kcVmFlashLight.intensity = kcFlashTimer > 0 ? 4.5 : 0;
            kcVmFlashLight.position.set(0, 0.06, -0.55);
          }
        }
      } else if (vPose) {
        if (hudTargetTagEl) hudTargetTagEl.classList.add('hidden');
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
      hudTimeEl.textContent = impactTriggered
        ? (isFinal ? 'FINAL IMPACT' : 'REPLAY · IMPACT')
        : `REPLAY · -0${rem.toFixed(1)}S`;
    }

    const holdLimit = isFinal ? FINAL_POST_IMPACT_HOLD_SEC : POST_IMPACT_HOLD_SEC;
    if (postImpactSec >= holdLimit) {
      phase = 'done';
      if (isFinal) {
        const cb = onCompleteCb;
        stop();
        if (typeof cb === 'function') {
          try { cb(); } catch (_) {}
        }
      }
    }
    return true;
  }

  function canSkip() {
    if (!active || mode === 'final') return false;
    return elapsedRealSec >= MIN_SKIP_ELAPSED_SEC;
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
    mode = 'killcam';
    phase = 'idle';
    elapsedRealSec = 0;
    postImpactSec = 0;
    impactTriggered = false;
    hitmarkerTimer = 0;
    kcRecoilKick = 0;
    kcFlashTimer = 0;
    clipFrames = [];
    clipTracers = [];
    meta = null;
    onCompleteCb = null;
    restoreHiddenKillerAvatar();
    disposeKillerViewmodelMesh();
    if (victimRig && victimRig.group) {
      victimRig.group.visible = false;
      victimRig.group.rotation.x = 0;
      victimRig.group.scale.y = 1;
    }
    if (hudEl) hudEl.classList.add('hidden');
    if (hudTargetTagEl) hudTargetTagEl.classList.add('hidden');
    if (hudHitmarkerEl) hudHitmarkerEl.classList.remove('show');
  }

  function isActive() {
    return active;
  }

  function isFinalKillcam() {
    return active && mode === 'final';
  }

  function getDebugState() {
    return {
      active,
      mode,
      phase,
      elapsedRealSec,
      replayTimeSec,
      clipStartSec,
      clipEndSec,
      impactTriggered,
      bufferedFrames: frameBuffer.length,
      bufferedTracers: tracerBuffer.length,
      hasKillerViewmodel: Boolean(kcVmWeaponMesh),
      meta
    };
  }

  return {
    BUFFER_SECONDS,
    DEATH_DROP_SEC,
    REPLAY_WINDOW_SEC,
    FINAL_REPLAY_WINDOW_SEC,
    SLOWMO_WINDOW_SEC,
    FINAL_SLOWMO_WINDOW_SEC,
    MIN_SKIP_ELAPSED_SEC,
    recordIncomingHit,
    clearDamageLedger,
    getEngagementDamageSummary,
    recordSnapshot,
    recordShotTracer,
    clearBuffer,
    sampleActorAt,
    startKillcam,
    startFinalKillcam,
    update,
    renderKillerViewmodel,
    canSkip,
    skip,
    stop,
    isActive,
    isFinalKillcam,
    getDebugState
  };
});
