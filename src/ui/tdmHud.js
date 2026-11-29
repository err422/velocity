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
  let lastScoreBarSig = '';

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

    // 2. Mid-Match Loadout Switcher Modal (L)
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
    const clockSec = Math.max(0, Math.floor(Number(ns.matchElapsedSec) || 0));
    const localTeam = ns.localTeam === 'bravo' ? 'bravo' : 'alpha';
    const sig = `${alpha}|${bravo}|${target}|${clockSec}|${localTeam}`;
    if (sig === lastScoreBarSig) return;
    lastScoreBarSig = sig;

    if (alphaScoreEl) alphaScoreEl.textContent = String(alpha);
    if (bravoScoreEl) bravoScoreEl.textContent = String(bravo);
    if (alphaFillEl) alphaFillEl.style.width = `${Math.min(100, (alpha / target) * 100).toFixed(1)}%`;
    if (bravoFillEl) bravoFillEl.style.width = `${Math.min(100, (bravo / target) * 100).toFixed(1)}%`;
    if (clockEl) clockEl.textContent = formatClock(clockSec);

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

  function update(ns) {
    ensureMounted();
    const overlayOpen = isMenuOverlayVisible();
    const killcamPlaying = Boolean(root.KillcamSystem && typeof root.KillcamSystem.isActive === 'function' && root.KillcamSystem.isActive());
    if (!ns || !ns.isArena || ns.mapId === 'sandbox' || overlayOpen) {
      if (topBarEl) topBarEl.classList.add('hidden');
      if (finalKillEl) finalKillEl.classList.add('hidden');
      const inlineHost = document.getElementById('sbPostMatchSummary');
      if (inlineHost) inlineHost.classList.add('hidden');
      if (loadoutOpen) closeLoadoutPicker();
      return;
    }
    if (killcamPlaying) {
      if (topBarEl) topBarEl.classList.add('hidden');
      updateFinalKillBanner(ns, overlayOpen);
      return;
    }
    updateScoreBar(ns, overlayOpen);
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
