// Call of Duty-inspired TDM 5v5 Score Bar, Live UAV Minimap Radar,
// Mid-Match Loadout Switcher (L), and Final Kill + Post-Match Career XP Banner.
(function (root) {
  'use strict';

  if (typeof document === 'undefined') {
    root.TdmHud = {
      update: () => {},
      toggleLoadoutPicker: () => false,
      closeLoadoutPicker: () => {},
      isLoadoutPickerOpen: () => false,
      selectLoadoutIndex: () => false
    };
    return;
  }

  let mounted = false;
  let loadoutOpen = false;
  let toastTimer = null;

  // DOM refs
  let topBarEl = null;
  let alphaScoreEl = null;
  let bravoScoreEl = null;
  let alphaFillEl = null;
  let bravoFillEl = null;
  let clockEl = null;
  let leadEl = null;
  let alphaSideEl = null;
  let bravoSideEl = null;

  let radarWrapEl = null;
  let radarCanvas = null;
  let radarCtx = null;
  let radarStatusEl = null;

  let loadoutModalEl = null;
  let loadoutListEl = null;
  let loadoutToastEl = null;

  let finalKillEl = null;
  let lastFinalKillKey = '';

  function ensureMounted() {
    if (mounted) return;
    mounted = true;

    // 1. Top-Center CoD TDM Score Bar
    topBarEl = document.createElement('div');
    topBarEl.id = 'tdmTopBar';
    topBarEl.className = 'tdm-top-bar hidden';
    topBarEl.innerHTML = `
      <div class="tdm-side tdm-side-alpha" id="tdmSideAlpha">
        <span class="tdm-team-tag">ALPHA</span>
        <div class="tdm-bar-track"><div class="tdm-bar-fill tdm-fill-alpha" id="tdmAlphaFill"></div></div>
        <span class="tdm-team-score" id="tdmAlphaScore">0</span>
      </div>
      <div class="tdm-center-meta">
        <div class="tdm-clock" id="tdmClock">00:00</div>
        <div class="tdm-lead-status" id="tdmLeadStatus">FIRST TO 30</div>
      </div>
      <div class="tdm-side tdm-side-bravo" id="tdmSideBravo">
        <span class="tdm-team-score" id="tdmBravoScore">0</span>
        <div class="tdm-bar-track"><div class="tdm-bar-fill tdm-fill-bravo" id="tdmBravoFill"></div></div>
        <span class="tdm-team-tag">BRAVO</span>
      </div>
      <div class="tdm-loadout-hint">PRESS <span>L</span> LOADOUT</div>
    `;
    document.body.appendChild(topBarEl);

    alphaScoreEl = document.getElementById('tdmAlphaScore');
    bravoScoreEl = document.getElementById('tdmBravoScore');
    alphaFillEl = document.getElementById('tdmAlphaFill');
    bravoFillEl = document.getElementById('tdmBravoFill');
    clockEl = document.getElementById('tdmClock');
    leadEl = document.getElementById('tdmLeadStatus');
    alphaSideEl = document.getElementById('tdmSideAlpha');
    bravoSideEl = document.getElementById('tdmSideBravo');

    // 2. Top-Left UAV Minimap Radar
    radarWrapEl = document.createElement('div');
    radarWrapEl.id = 'uavRadarWrap';
    radarWrapEl.className = 'uav-radar-wrap hidden';
    radarWrapEl.innerHTML = `
      <div class="uav-radar-head">
        <span class="uav-radar-title">UAV RADAR</span>
        <span class="uav-radar-status" id="uavRadarStatus">SCANNING</span>
      </div>
      <canvas id="uavRadarCanvas" width="168" height="168"></canvas>
    `;
    document.body.appendChild(radarWrapEl);
    radarCanvas = document.getElementById('uavRadarCanvas');
    radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
    radarStatusEl = document.getElementById('uavRadarStatus');

    // 3. Mid-Match Loadout Switcher Modal (L)
    loadoutModalEl = document.createElement('div');
    loadoutModalEl.id = 'tdmLoadoutModal';
    loadoutModalEl.className = 'tdm-loadout-modal hidden';
    loadoutModalEl.innerHTML = `
      <div class="tdm-loadout-card">
        <div class="tdm-loadout-head">
          <div>
            <div class="tdm-loadout-kicker">TACTICAL FIELD SWAP</div>
            <div class="tdm-loadout-title">SELECT GUNSMITH LOADOUT</div>
          </div>
          <button type="button" class="tdm-loadout-close" id="tdmLoadoutCloseBtn">ESC / L</button>
        </div>
        <div class="tdm-loadout-sub">Press 1–5 or click a loadout. Applies instantly during spawn grace or on next respawn.</div>
        <div class="tdm-loadout-list" id="tdmLoadoutList"></div>
      </div>
    `;
    document.body.appendChild(loadoutModalEl);
    loadoutListEl = document.getElementById('tdmLoadoutList');
    const closeBtn = document.getElementById('tdmLoadoutCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', () => closeLoadoutPicker());

    // Toast notification for Loadout swap feedback
    loadoutToastEl = document.createElement('div');
    loadoutToastEl.id = 'tdmLoadoutToast';
    loadoutToastEl.className = 'tdm-loadout-toast hidden';
    document.body.appendChild(loadoutToastEl);

    // 4. Final Kill & Post-Match Career XP Banner
    finalKillEl = document.createElement('div');
    finalKillEl.id = 'tdmFinalKillBanner';
    finalKillEl.className = 'tdm-final-kill-banner hidden';
    document.body.appendChild(finalKillEl);
  }

  function showToast(text) {
    ensureMounted();
    if (!loadoutToastEl) return;
    loadoutToastEl.textContent = text;
    loadoutToastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (loadoutToastEl) loadoutToastEl.classList.add('hidden');
    }, 2400);
  }

  function renderLoadoutList() {
    if (!loadoutListEl) return;
    const LS = root.LoadoutsSystem;
    const ldState = root.activeLoadouts || (LS && typeof LS.loadLocal === 'function' ? LS.loadLocal() : null);
    const loadouts = (ldState && Array.isArray(ldState.loadouts) && ldState.loadouts.length)
      ? ldState.loadouts
      : (LS && typeof LS.createDefaultLoadoutState === 'function' ? LS.createDefaultLoadoutState().loadouts : []);
    const activeIdx = ldState ? (Number(ldState.activeIndex) || 0) : 0;
    const pendingIdx = typeof root.getPendingLoadoutIndex === 'function' ? root.getPendingLoadoutIndex() : -1;

    const getWepName = (wid) => {
      if (LS && LS.WEAPON_SPECS && LS.WEAPON_SPECS[wid]) return LS.WEAPON_SPECS[wid].shortName || LS.WEAPON_SPECS[wid].name;
      return String(wid || 'RIFLE').toUpperCase();
    };
    const getStreakName = (sid) => {
      if (LS && LS.SCORESTREAKS && LS.SCORESTREAKS[sid]) return LS.SCORESTREAKS[sid].shortName || LS.SCORESTREAKS[sid].name;
      return String(sid || 'RPG-7').toUpperCase();
    };

    loadoutListEl.innerHTML = '';
    loadouts.slice(0, 5).forEach((lo, idx) => {
      const isCurrent = idx === activeIdx;
      const isQueued = idx === pendingIdx;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tdm-loadout-row' + (isCurrent ? ' active' : '') + (isQueued ? ' queued' : '');
      const pName = getWepName(lo && lo.primary && lo.primary.weaponId);
      const sName = getWepName(lo && lo.secondary && lo.secondary.weaponId);
      const stName = getStreakName(lo && lo.scorestreakId);
      const badge = isQueued ? 'QUEUED' : (isCurrent ? 'EQUIPPED' : `KEY ${idx + 1}`);
      btn.innerHTML = `
        <span class="tdm-lo-key">${idx + 1}</span>
        <div class="tdm-lo-info">
          <div class="tdm-lo-name">${escapeHtml((lo && lo.name) || `Loadout ${idx + 1}`)}</div>
          <div class="tdm-lo-weps">${escapeHtml(pName)} · ${escapeHtml(sName)} · ${escapeHtml(stName)}</div>
        </div>
        <span class="tdm-lo-badge">${badge}</span>
      `;
      btn.addEventListener('click', () => selectLoadoutIndex(idx));
      loadoutListEl.appendChild(btn);
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isLoadoutPickerOpen() {
    return loadoutOpen;
  }

  function openLoadoutPicker() {
    ensureMounted();
    if (loadoutOpen) return true;
    loadoutOpen = true;
    renderLoadoutList();
    if (loadoutModalEl) loadoutModalEl.classList.remove('hidden');
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    return true;
  }

  function closeLoadoutPicker() {
    if (!loadoutOpen) return;
    loadoutOpen = false;
    if (loadoutModalEl) loadoutModalEl.classList.add('hidden');
    const c = document.getElementById('gameCanvas');
    if (c && root.isPointerLockAllowed && root.isPointerLockAllowed() && !document.pointerLockElement && c.requestPointerLock) {
      try { c.requestPointerLock(); } catch (_) {}
    }
  }

  function toggleLoadoutPicker() {
    if (loadoutOpen) {
      closeLoadoutPicker();
      return false;
    }
    return openLoadoutPicker();
  }

  function selectLoadoutIndex(idx) {
    const clean = Math.max(0, Math.min(4, Math.floor(Number(idx) || 0)));
    if (typeof root.queueRespawnLoadout === 'function') {
      const res = root.queueRespawnLoadout(clean);
      const ldState = root.activeLoadouts;
      const loName = (ldState && Array.isArray(ldState.loadouts) && ldState.loadouts[clean] && ldState.loadouts[clean].name) || `Loadout ${clean + 1}`;
      if (res && res.appliedImmediately) {
        showToast(`EQUIPPED · ${loName.toUpperCase()}`);
      } else {
        showToast(`QUEUED FOR RESPAWN · ${loName.toUpperCase()}`);
      }
    }
    closeLoadoutPicker();
    return true;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function isMenuOverlayVisible() {
    const ov = document.getElementById('overlay');
    if (!ov) return false;
    return ov.style.display !== 'none';
  }

  function updateScoreBar(ns, overlayOpen) {
    if (!topBarEl) return;
    const hideForBoard = Boolean(overlayOpen || root.isScoreboardHeld || (ns && ns.phase === 'match_over'));
    const show = Boolean(!hideForBoard && ns && ns.isArena && ns.mode === 'tdm_5v5' && ns.mapId !== 'sandbox');
    topBarEl.classList.toggle('hidden', !show);
    if (!show) return;

    const target = Math.max(1, Number(ns.winTarget) || 30);
    const alpha = Math.max(0, Number(ns.teamScores && ns.teamScores.alpha) || 0);
    const bravo = Math.max(0, Number(ns.teamScores && ns.teamScores.bravo) || 0);
    if (alphaScoreEl) alphaScoreEl.textContent = String(alpha);
    if (bravoScoreEl) bravoScoreEl.textContent = String(bravo);
    if (alphaFillEl) alphaFillEl.style.width = `${Math.min(100, (alpha / target) * 100).toFixed(1)}%`;
    if (bravoFillEl) bravoFillEl.style.width = `${Math.min(100, (bravo / target) * 100).toFixed(1)}%`;
    if (clockEl) clockEl.textContent = formatClock(ns.matchElapsedSec);

    const localTeam = ns.localTeam === 'bravo' ? 'bravo' : 'alpha';
    if (alphaSideEl) alphaSideEl.classList.toggle('is-local', localTeam === 'alpha');
    if (bravoSideEl) bravoSideEl.classList.toggle('is-local', localTeam === 'bravo');

    if (leadEl) {
      const myScore = localTeam === 'bravo' ? bravo : alpha;
      const oppScore = localTeam === 'bravo' ? alpha : bravo;
      if (myScore > oppScore) {
        leadEl.textContent = `WINNING · ${target} TO WIN`;
        leadEl.className = 'tdm-lead-status leading';
      } else if (myScore < oppScore) {
        leadEl.textContent = `TRAILING · ${target} TO WIN`;
        leadEl.className = 'tdm-lead-status trailing';
      } else {
        leadEl.textContent = `TIED · FIRST TO ${target}`;
        leadEl.className = 'tdm-lead-status tied';
      }
    }
  }

  function drawUavRadar(ns, player, level, overlayOpen) {
    if (!radarWrapEl || !radarCtx || !radarCanvas) return;
    const show = Boolean(!overlayOpen && ns && ns.isArena && ns.mapId !== 'sandbox' && (ns.mode === 'tdm_5v5' || ns.mode === 'ffa_4p'));
    radarWrapEl.classList.toggle('hidden', !show);
    if (!show || !player) return;

    const radar = root.NetcodeSystem && typeof root.NetcodeSystem.getRadarState === 'function'
      ? root.NetcodeSystem.getRadarState()
      : null;
    if (!radar) return;

    const w = radarCanvas.width;
    const h = radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radarRange = 46; // meters visible from center to edge
    const scale = (w * 0.44) / radarRange;

    const ctx = radarCtx;
    ctx.clearRect(0, 0, w, h);

    // Obsidian circular radar backing
    ctx.fillStyle = '#070d16';
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric range rings & crosshair grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (const rFrac of [0.33, 0.66, 0.94]) {
      ctx.beginPath();
      ctx.arc(cx, cy, (w * 0.48) * rFrac, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 6); ctx.lineTo(cx, h - 6);
    ctx.moveTo(6, cy); ctx.lineTo(w - 6, cy);
    ctx.stroke();

    // Player-relative rotation (so forward is always UP on minimap!)
    const px = player.pos ? player.pos.x : 0;
    const pz = player.pos ? player.pos.z : 0;
    const yaw = Number(player.yaw) || 0;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const worldToRadar = (wx, wz) => {
      const dx = wx - px;
      const dz = wz - pz;
      // Three.js camera looks down -Z when yaw=0; rotate world by -yaw
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;
      return {
        x: cx + rx * scale,
        y: cy + rz * scale
      };
    };

    // Draw map structure footprints (level.radarZones) rotated cleanly around player
    const zones = level && Array.isArray(level.radarZones) ? level.radarZones : [];
    if (zones.length) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(4, 4, w - 8, h - 8);
      ctx.clip();
      for (const z of zones) {
        const halfW = (z.w || 4) * 0.5;
        const halfD = (z.d || 4) * 0.5;
        const corners = [
          worldToRadar(z.x - halfW, z.z - halfD),
          worldToRadar(z.x + halfW, z.z - halfD),
          worldToRadar(z.x + halfW, z.z + halfD),
          worldToRadar(z.x - halfW, z.z + halfD)
        ];
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        ctx.lineTo(corners[1].x, corners[1].y);
        ctx.lineTo(corners[2].x, corners[2].y);
        ctx.lineTo(corners[3].x, corners[3].y);
        ctx.closePath();
        ctx.fillStyle = z.color || 'rgba(148, 163, 184, 0.24)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rotating UAV Sweep Line
    const sweepAngle = (radar.uavSweepPhase || 0) * Math.PI * 2 - Math.PI * 0.5;
    ctx.save();
    ctx.strokeStyle = radar.uavRevealActive ? 'rgba(52, 211, 153, 0.72)' : 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAngle) * (w * 0.46), cy + Math.sin(sweepAngle) * (h * 0.46));
    ctx.stroke();
    ctx.restore();

    if (radarStatusEl) {
      radarStatusEl.textContent = radar.uavRevealActive ? 'UAV SWEEP' : 'ONLINE';
      radarStatusEl.classList.toggle('sweep', Boolean(radar.uavRevealActive));
    }

    // Local Player FOV Cone
    ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 42, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    const clampToRadar = (pt) => {
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const d = Math.hypot(dx, dy);
      const maxR = w * 0.45;
      if (d > maxR && d > 0.001) {
        return { x: cx + (dx / d) * maxR, y: cy + (dy / d) * maxR, clamped: true };
      }
      return { x: pt.x, y: pt.y, clamped: false };
    };

    const isTdm = radar.mode === 'tdm_5v5';
    const localTeam = radar.localTeam || '';
    const pingByUid = new Map((radar.pings || []).map((p) => [p.uid, p]));

    // Draw Teammates (always visible in TDM) & Enemies (visible during UAV Sweep or active gunfire ping)
    for (const p of radar.players || []) {
      if (!p || !p.alive || p.uid === radar.localUid) continue;
      const isAlly = Boolean(isTdm && localTeam && p.team === localTeam);
      const ping = pingByUid.get(p.uid);
      if (isAlly) {
        const pt = clampToRadar(worldToRadar(p.x, p.z));
        // Blue friendly chevron/dot
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.clamped ? 3.2 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (ping || radar.uavRevealActive) {
        const wx = ping ? ping.x : p.x;
        const wz = ping ? ping.z : p.z;
        const pt = clampToRadar(worldToRadar(wx, wz));
        const alpha = ping ? Math.max(0.35, ping.alpha) : 0.85;
        ctx.fillStyle = `rgba(255, 77, 94, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.clamped ? 3.2 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (ping && ping.alpha > 0.55 && !pt.clamped) {
          ctx.strokeStyle = `rgba(255, 118, 128, ${(ping.alpha * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5 + (1 - ping.alpha) * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Center Local Player Arrow (pointing straight UP)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6.5);
    ctx.lineTo(cx + 4.8, cy + 5.2);
    ctx.lineTo(cx, cy + 2.6);
    ctx.lineTo(cx - 4.8, cy + 5.2);
    ctx.closePath();
    ctx.fill();
  }

  function updateFinalKillBanner(ns, overlayOpen) {
    const inlineHost = document.getElementById('sbPostMatchSummary');
    const show = Boolean(!overlayOpen && ns && ns.isArena && ns.phase === 'match_over' && (ns.finalKill || ns.lastMatchXpReport));
    if (inlineHost) {
      inlineHost.classList.toggle('hidden', !show);
      if (finalKillEl) finalKillEl.classList.add('hidden');
    } else if (finalKillEl) {
      finalKillEl.classList.toggle('hidden', !show);
    }
    if (!show) {
      lastFinalKillKey = '';
      return;
    }

    const fk = ns.finalKill;
    const xp = ns.lastMatchXpReport;
    const key = `${fk ? fk.killerName + fk.victimName + fk.weapon : 'none'}|${xp ? xp.xpEarned + ':' + xp.newLevel + ':' + xp.prestige : 'noxp'}`;
    if (key === lastFinalKillKey) return;
    lastFinalKillKey = key;

    const CS = root.CareerStatsSystem;
    const stats = root.activeCareerStats || (CS ? CS.loadLocal() : null);
    const prog = CS && stats ? CS.getXpProgress(stats) : { level: 1, prestige: 0, pct: 0, curr: 0, needed: 500, isMaxRank: false };
    const emblem = CS ? CS.buildRankEmblemSvg(prog.level, prog.prestige, 36) : '';
    const rankLabel = CS ? CS.formatRankLabel(prog.level, prog.prestige) : `LV ${prog.level}`;

    const fkHtml = fk ? `
      <div class="fk-section">
        <div class="fk-kicker">FINAL KILLCAM FEED</div>
        <div class="fk-line">
          <span class="fk-killer ${fk.team === 'alpha' ? 'alpha' : fk.team === 'bravo' ? 'bravo' : ''}">${escapeHtml(fk.killerName)}</span>
          <span class="fk-weapon">[${escapeHtml(fk.weapon)}${fk.headshot ? ' ★ HS' : ''}]</span>
          <span class="fk-victim">${escapeHtml(fk.victimName)}</span>
        </div>
      </div>
    ` : '';

    const xpHtml = xp ? `
      <div class="fk-xp-section">
        <div class="fk-xp-emblem">${emblem}</div>
        <div class="fk-xp-body">
          <div class="fk-xp-top">
            <span class="fk-xp-rank">${escapeHtml(rankLabel)}</span>
            <span class="fk-xp-gain">+${Number(xp.xpEarned) || 0} CAREER XP${xp.leveledUp ? ' · RANK UP!' : ''}</span>
          </div>
          <div class="fk-xp-track">
            <div class="fk-xp-fill" style="width:${Math.min(100, Math.round((prog.pct || 0) * 100))}%"></div>
          </div>
          <div class="fk-xp-meta">${prog.isMaxRank ? 'MAX RANK 55 · READY FOR PRESTIGE IN COMBAT RECORD' : `${prog.curr} / ${prog.needed} XP TO LV ${prog.level + 1}`} · SR ${xp.skillRating || 1000}</div>
        </div>
      </div>
    ` : '';

    const targetEl = inlineHost || finalKillEl;
    if (targetEl) targetEl.innerHTML = fkHtml + xpHtml;
  }

  function update(ns, _dt, player, level) {
    ensureMounted();
    const overlayOpen = isMenuOverlayVisible();
    const killcamPlaying = Boolean(root.KillcamSystem && typeof root.KillcamSystem.isActive === 'function' && root.KillcamSystem.isActive());
    if (!ns || !ns.isArena || ns.mapId === 'sandbox' || overlayOpen) {
      if (topBarEl) topBarEl.classList.add('hidden');
      if (radarWrapEl) radarWrapEl.classList.add('hidden');
      if (finalKillEl) finalKillEl.classList.add('hidden');
      const inlineHost = document.getElementById('sbPostMatchSummary');
      if (inlineHost) inlineHost.classList.add('hidden');
      if (loadoutOpen) closeLoadoutPicker();
      return;
    }
    if (killcamPlaying) {
      if (topBarEl) topBarEl.classList.add('hidden');
      if (radarWrapEl) radarWrapEl.classList.add('hidden');
      updateFinalKillBanner(ns, overlayOpen);
      return;
    }
    updateScoreBar(ns, overlayOpen);
    drawUavRadar(ns, player, level, overlayOpen);
    updateFinalKillBanner(ns, overlayOpen);
  }

  root.TdmHud = {
    update,
    toggleLoadoutPicker,
    openLoadoutPicker,
    closeLoadoutPicker,
    isLoadoutPickerOpen,
    selectLoadoutIndex
  };
})(typeof window !== 'undefined' ? window : globalThis);
