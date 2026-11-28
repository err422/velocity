// =====================================================================
// VELOCITY — Call of Duty-Style Top-Center Kill Badges (Medals) HUD
// Renders earned combat medals with vertical military ribbons, metallic
// laurel-wreath emblems, bold labels, and smooth slide-right queue flow.
// =====================================================================
(function (root) {
  'use strict';

  if (typeof document === 'undefined') {
    root.KillMedalsHUD = {
      pushMedals: () => {},
      clear: () => {}
    };
    return;
  }

  const MAX_VISIBLE = 4;
  const MEDAL_LIFETIME_MS = 3300;
  const STAGGER_MS = 230;

  let containerEl = null;
  let pendingQueue = [];
  let drainTimer = null;
  let activeItems = [];

  function ensureMounted() {
    if (containerEl) return containerEl;
    containerEl = document.createElement('div');
    containerEl.id = 'killMedalsHud';
    containerEl.className = 'kill-medals-hud';
    containerEl.setAttribute('aria-live', 'polite');
    containerEl.setAttribute('aria-atomic', 'false');
    document.body.appendChild(containerEl);
    return containerEl;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function playMedalChime(tierXp) {
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!root.__velMedalAudioCtx) {
        root.__velMedalAudioCtx = new AC();
      }
      const ctx = root.__velMedalAudioCtx;
      if (ctx.state === 'suspended') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const isEpic = (Number(tierXp) || 0) >= 100;
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(isEpic ? 740 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(isEpic ? 1110 : 880, now + 0.09);
      osc2.frequency.setValueAtTime(isEpic ? 1110 : 930, now + 0.04);
      osc2.frequency.exponentialRampToValueAtTime(isEpic ? 1480 : 1240, now + 0.16);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc2.start(now + 0.04);
      osc.stop(now + 0.25);
      osc2.stop(now + 0.26);
    } catch (_) {}
  }

  function updateSlotClasses() {
    // Slot 0 = center/newest focal badge; 1, 2, 3 shift cleanly to the right (like CoD Point Blank + Avenger)
    activeItems.forEach((entry, idx) => {
      entry.el.dataset.slot = String(idx);
      entry.el.classList.toggle('is-primary', idx === 0);
      entry.el.classList.toggle('is-secondary', idx > 0);
    });
  }

  function removeEntry(entry) {
    const idx = activeItems.indexOf(entry);
    if (idx !== -1) activeItems.splice(idx, 1);
    if (entry.timer) clearTimeout(entry.timer);
    entry.el.classList.add('is-exiting');
    setTimeout(() => {
      if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
    }, 260);
    updateSlotClasses();
  }

  function spawnMedalEl(medalDef) {
    const KMS = root.KillMedalsSystem;
    if (!KMS || !medalDef) return;
    const host = ensureMounted();

    // Trim oldest if at max visible
    while (activeItems.length >= MAX_VISIBLE) {
      removeEntry(activeItems[activeItems.length - 1]);
    }

    const el = document.createElement('div');
    el.className = 'kill-medal-item is-entering';
    el.innerHTML = `
      <div class="km-svg-wrap">${KMS.buildMedalSvg(medalDef.id, 72)}</div>
      <div class="km-title">${escapeHtml(medalDef.name)}</div>
      <div class="km-xp">+${Number(medalDef.xp) || 50} XP</div>
    `;

    // Prepend so newest sits at slot 0 (center focal) and previous medals shift right
    host.insertBefore(el, host.firstChild);
    const entry = { el, def: medalDef, timer: null };
    activeItems.unshift(entry);
    updateSlotClasses();

    requestAnimationFrame(() => {
      el.classList.remove('is-entering');
    });

    playMedalChime(medalDef.xp);

    entry.timer = setTimeout(() => {
      removeEntry(entry);
    }, MEDAL_LIFETIME_MS);
  }

  function drainQueue() {
    drainTimer = null;
    if (!pendingQueue.length) return;
    const next = pendingQueue.shift();
    spawnMedalEl(next);
    if (pendingQueue.length) {
      drainTimer = setTimeout(drainQueue, STAGGER_MS);
    }
  }

  function pushMedals(medals) {
    if (!Array.isArray(medals) || medals.length === 0) return;
    const KMS = root.KillMedalsSystem;
    for (const item of medals) {
      const def = typeof item === 'string' ? (KMS && KMS.getMedalDef(item)) : item;
      if (def && def.id) pendingQueue.push(def);
    }
    if (pendingQueue.length > 8) {
      pendingQueue = pendingQueue.slice(-8);
    }
    if (!drainTimer) {
      drainQueue();
    }
  }

  function clear() {
    pendingQueue = [];
    if (drainTimer) {
      clearTimeout(drainTimer);
      drainTimer = null;
    }
    while (activeItems.length) {
      const e = activeItems.pop();
      if (e.timer) clearTimeout(e.timer);
      if (e.el && e.el.parentNode) e.el.parentNode.removeChild(e.el);
    }
  }

  root.KillMedalsHUD = {
    pushMedals,
    clear
  };
})(typeof window !== 'undefined' ? window : globalThis);
