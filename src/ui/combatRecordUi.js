// CoD-Style Combat Record Modal (Lv 1-55 + Prestige I-X, K/D, W/L, HS%, Streaks, Mode Splits, SBMM Bracket)
// and Main Menu Rank Badge renderer.
(function (root) {
  'use strict';

  if (typeof document === 'undefined') {
    root.CombatRecordUI = {
      open: () => {},
      close: () => {},
      isOpen: () => false,
      refreshMenuRankBadge: () => {}
    };
    return;
  }

  let modalEl = null;
  let isOpenFlag = false;

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getStats() {
    const CS = root.CareerStatsSystem;
    if (!CS) return null;
    if (!root.activeCareerStats) {
      root.activeCareerStats = CS.loadLocal();
    }
    return root.activeCareerStats;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'combatRecordModal';
    modalEl.className = 'combat-record-modal hidden';
    modalEl.innerHTML = `<div class="combat-record-card" id="combatRecordCard"></div>`;
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function renderModal() {
    const card = document.getElementById('combatRecordCard');
    const CS = root.CareerStatsSystem;
    const stats = getStats();
    if (!card || !CS || !stats) return;

    const sum = CS.computeDerivedSummary(stats);
    const prog = sum.xpProgress;
    const emblemSvg = CS.buildRankEmblemSvg(stats.level, stats.prestige, 84);
    const rankTitle = CS.getRankTitle(stats.level);
    const prestigeRoman = CS.formatPrestigeRoman(stats.prestige);
    const prestigeReady = CS.canPrestige(stats);
    const nextPrestigeRoman = CS.formatPrestigeRoman(Math.min(10, (stats.prestige || 0) + 1));
    const bracketLabel = (sum.bracket && sum.bracket.label) ? sum.bracket.label : 'Contender';

    const recentDots = (stats.recentForm || []).slice(-10).map((srVal, i) => {
      const sr = Math.round(Number(srVal) || 950);
      const cls = sr >= sum.skillRating ? 'win' : 'loss';
      return `<span class="cr-form-dot ${cls}" title="Match #${i + 1} Performance: ${sr} SR">${sr}</span>`;
    }).join('') || '<span class="cr-form-empty">Play a TDM or FFA match to log recent SBMM form</span>';

    const KMS = root.KillMedalsSystem;
    let medalsHtml = '';
    if (KMS) {
      if (!root.activeCareerMedals) root.activeCareerMedals = KMS.loadLocal();
      const baseLedger = root.activeCareerMedals || KMS.createDefaultLedger();
      const ledger = (stats.medals && typeof KMS.mergeLedgers === 'function')
        ? KMS.mergeLedgers(baseLedger, stats.medals)
        : baseLedger;
      const topMedals = KMS.getTopMedals(ledger, 10);
      const tilesHtml = topMedals.length > 0
        ? topMedals.map((entry) => `
            <div class="cr-medal-tile" title="${escapeHtml(entry.def.desc)} (+${entry.def.xp} XP)">
              <div class="cr-medal-svg">${KMS.buildMedalSvg(entry.def.id, 46)}</div>
              <div class="cr-medal-name">${escapeHtml(entry.def.name)}</div>
              <div class="cr-medal-count">&times;${entry.count.toLocaleString()}</div>
            </div>
          `).join('')
        : '<div class="cr-medals-empty">Score eliminations in TDM, FFA, or Warmup to earn Call of Duty Kill Badges (Point Blank, Headshot, Avenger, Bloodthirsty &amp; more).</div>';
      medalsHtml = `
        <div class="cr-panel cr-medals-panel">
          <div class="cr-medals-head">
            <div class="cr-panel-title">COMBAT KILL BADGES &amp; MEDALS</div>
            <div class="cr-medals-total">${Number(ledger.totalEarned || 0).toLocaleString()} EARNED</div>
          </div>
          <div class="cr-medals-grid">${tilesHtml}</div>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="cr-header">
        <div>
          <div class="cr-kicker">CAREER SERVICE DOSSIER</div>
          <h2 class="cr-title">COMBAT RECORD</h2>
        </div>
        <button type="button" class="cr-close-btn" id="crCloseBtn">CLOSE [ESC]</button>
      </div>

      <div class="cr-hero-rank">
        <div class="cr-emblem-wrap">${emblemSvg}</div>
        <div class="cr-rank-info">
          <div class="cr-rank-top">
            <span class="cr-rank-name">${escapeHtml(rankTitle.toUpperCase())}</span>
            ${prestigeRoman ? `<span class="cr-prestige-tag">PRESTIGE ${prestigeRoman}</span>` : '<span class="cr-prestige-tag base">ENLISTED</span>'}
          </div>
          <div class="cr-level-line">LEVEL <strong>${stats.level}</strong> / 55 · <span>${Number(stats.xp || 0).toLocaleString()} TOTAL XP</span></div>
          <div class="cr-xp-track">
            <div class="cr-xp-fill" style="width:${Math.min(100, Math.round((prog.pct || 0) * 100))}%"></div>
          </div>
          <div class="cr-xp-foot">
            <span>${prog.isMaxRank ? 'MAX LEVEL 55 REACHED' : `${prog.curr.toLocaleString()} / ${prog.needed.toLocaleString()} XP TO LEVEL ${stats.level + 1}`}</span>
            <span class="cr-sr-pill">SBMM · ${escapeHtml(bracketLabel.toUpperCase())} (${sum.skillRating} SR)</span>
          </div>
        </div>
        <div class="cr-prestige-box">
          <button type="button" class="cr-prestige-btn ${prestigeReady ? 'ready' : ''}" id="crEnterPrestigeBtn" ${prestigeReady ? '' : 'disabled'}>
            ${stats.prestige >= 10 ? 'PRESTIGE MASTER X' : (prestigeReady ? `ENTER PRESTIGE ${nextPrestigeRoman}` : 'PRESTIGE AT LV 55')}
          </button>
          <div class="cr-prestige-note">
            ${stats.prestige >= 10
              ? 'Maximum Prestige X achieved.'
              : 'Grants +2,500 Coins & new emblem. Keeps all Gunsmith unlocks, camos & lifetime stats.'}
          </div>
        </div>
      </div>

      <div class="cr-kpi-grid">
        <div class="cr-kpi">
          <div class="cr-kpi-label">K/D RATIO</div>
          <div class="cr-kpi-value">${sum.kd.toFixed(2)}</div>
          <div class="cr-kpi-sub">${stats.kills.toLocaleString()} K · ${stats.deaths.toLocaleString()} D</div>
        </div>
        <div class="cr-kpi">
          <div class="cr-kpi-label">WIN RATE</div>
          <div class="cr-kpi-value">${sum.winRatePct.toFixed(1)}%</div>
          <div class="cr-kpi-sub">${stats.wins} W · ${stats.losses} L (${stats.matchesPlayed} MATCHES)</div>
        </div>
        <div class="cr-kpi">
          <div class="cr-kpi-label">HEADSHOT %</div>
          <div class="cr-kpi-value">${sum.hsPct.toFixed(1)}%</div>
          <div class="cr-kpi-sub">${stats.headshots.toLocaleString()} HEADSHOTS</div>
        </div>
        <div class="cr-kpi">
          <div class="cr-kpi-label">BEST STREAK</div>
          <div class="cr-kpi-value">${stats.bestStreak}</div>
          <div class="cr-kpi-sub">HIGHEST KILLSTREAK</div>
        </div>
      </div>

      <div class="cr-bottom-grid">
        <div class="cr-panel">
          <div class="cr-panel-title">MODE BREAKDOWN</div>
          <div class="cr-split-row">
            <span class="cr-split-mode alpha">TEAM DEATHMATCH 5V5</span>
            <span class="cr-split-val">${stats.tdmWins} WINS · ${stats.tdmKills} KILLS</span>
          </div>
          <div class="cr-split-row">
            <span class="cr-split-mode">FREE-FOR-ALL 4P</span>
            <span class="cr-split-val">${stats.ffaWins} WINS · ${stats.ffaKills} KILLS</span>
          </div>
        </div>

        <div class="cr-panel">
          <div class="cr-panel-title">SBMM MATCHMAKING &amp; RECENT FORM (SR)</div>
          <div class="cr-sbmm-desc">
            Auto-filled lobbies scale AI teammates &amp; rivals around your <strong>${sum.skillRating} SR (${escapeHtml(bracketLabel)})</strong> rating with natural lobby variance.
          </div>
          <div class="cr-form-strip">${recentDots}</div>
        </div>
      </div>
      ${medalsHtml}
    `;

    const closeBtn = document.getElementById('crCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', close);

    const prestigeBtn = document.getElementById('crEnterPrestigeBtn');
    if (prestigeBtn && prestigeReady) {
      prestigeBtn.addEventListener('click', () => {
        const res = CS.enterPrestige(stats);
        if (!res || !res.ok || !res.stats) return;
        root.activeCareerStats = CS.saveLocal(res.stats);
        if (root.activeInventory) {
          root.activeInventory.coins = (Number(root.activeInventory.coins) || 0) + (res.coinBonus || 2500);
          if (root.KnivesSystem && typeof root.KnivesSystem.saveInventory === 'function') {
            root.KnivesSystem.saveInventory(root.activeInventory);
          }
          if (root.DailyBackend && typeof root.DailyBackend.saveUserInventorySummary === 'function') {
            root.DailyBackend.saveUserInventorySummary(root.activeInventory).catch(() => {});
          }
          const armBtn = document.getElementById('menuArmoryBtn');
          if (armBtn) armBtn.textContent = `Armory · ${root.activeInventory.coins}C`;
        }
        if (root.DailyBackend && typeof root.DailyBackend.saveCloudStats === 'function') {
          root.DailyBackend.saveCloudStats(root.activeCareerStats).catch(() => {});
        }
        if (root.WeaponAudio && typeof root.WeaponAudio.roundHorn === 'function') root.WeaponAudio.roundHorn(true);
        refreshMenuRankBadge();
        renderModal();
      });
    }
  }

  function refreshMenuRankBadge() {
    const el = document.getElementById('menuRankBadge');
    const CS = root.CareerStatsSystem;
    const stats = getStats();
    if (!el || !CS || !stats) return;

    const sum = CS.computeDerivedSummary(stats);
    const svg = CS.buildRankEmblemSvg(stats.level, stats.prestige, 32);
    const label = CS.formatRankLabel(stats.level, stats.prestige);
    const title = CS.getRankTitle(stats.level);

    el.innerHTML = `
      <span class="mrb-emblem">${svg}</span>
      <span class="mrb-meta">
        <span class="mrb-level">${escapeHtml(label)} · ${escapeHtml(title.toUpperCase())}</span>
        <span class="mrb-stats">${sum.kd.toFixed(2)} K/D · ${sum.skillRating} SR${sum.canPrestige ? ' · PRESTIGE READY' : ''}</span>
      </span>
    `;
    el.classList.toggle('prestige-ready', Boolean(sum.canPrestige));
  }

  function open() {
    ensureModal();
    isOpenFlag = true;
    renderModal();
    if (modalEl) modalEl.classList.remove('hidden');
  }

  function close() {
    isOpenFlag = false;
    if (modalEl) modalEl.classList.add('hidden');
  }

  function isOpen() {
    return isOpenFlag;
  }

  root.CombatRecordUI = {
    open,
    close,
    isOpen,
    renderModal,
    refreshMenuRankBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
