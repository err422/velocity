// Pure tactical/lethal equipment catalog, MW2019-style 3-slot Perks, CoD 2-plate Armor specs,
// and custom SVG tactical icon builders for VELOCITY.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const api = factory();
    root.EquipmentSystemSpecs = api;
    root.EquipmentSpecs = api;
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const LETHAL_IDS = Object.freeze([
    'frag',
    'semtex',
    'throwing_knife',
    'c4',
    'thermite',
    'claymore'
  ]);

  const TACTICAL_IDS = Object.freeze([
    'stim',
    'smoke',
    'flashbang',
    'stun'
  ]);

  const LETHALS = Object.freeze({
    frag: Object.freeze({
      id: 'frag',
      name: 'Frag Grenade',
      shortName: 'FRAG',
      tag: 'COOKABLE',
      desc: 'Hold to cook the 3.5s fuse before throwing. Heavy shrapnel blast with bounce physics.',
      cookable: true,
      fuseSec: 3.5,
      throwSpeed: 21.5,
      upBoost: 3.6,
      bounciness: 0.44,
      maxDamage: 165,
      innerRadius: 3.0,
      outerRadius: 9.5,
      killfeedLabel: 'FRAG'
    }),
    semtex: Object.freeze({
      id: 'semtex',
      name: 'Semtex',
      shortName: 'SEMTEX',
      tag: 'STICKY',
      desc: 'Timed sticky explosive that adheres to walls, floors, and enemies for guaranteed blast kills.',
      cookable: false,
      sticky: true,
      fuseSec: 2.2,
      throwSpeed: 23.0,
      upBoost: 3.2,
      bounciness: 0.0,
      maxDamage: 158,
      stickDamage: 240,
      innerRadius: 2.6,
      outerRadius: 8.2,
      killfeedLabel: 'SEMTEX'
    }),
    throwing_knife: Object.freeze({
      id: 'throwing_knife',
      name: 'Throwing Knife',
      shortName: 'T-KNIFE',
      tag: '1-HIT LETHAL',
      desc: 'High-velocity retrievable combat blade. Instant 1-hit elimination on direct impact.',
      cookable: false,
      projectileBlade: true,
      retrievable: true,
      fuseSec: 18.0,
      throwSpeed: 36.0,
      upBoost: 1.5,
      bounciness: 0.0,
      maxDamage: 250,
      innerRadius: 0.55,
      outerRadius: 0.55,
      killfeedLabel: 'T-KNIFE'
    }),
    c4: Object.freeze({
      id: 'c4',
      name: 'C4 Charge',
      shortName: 'C4',
      tag: 'REMOTE DET',
      desc: 'Heavy sticky explosive satchel. Press Lethal again after throwing to trigger remote clacker.',
      cookable: false,
      sticky: true,
      remoteDetonate: true,
      armSec: 0.35,
      fuseSec: 60.0,
      throwSpeed: 13.8,
      upBoost: 2.8,
      bounciness: 0.0,
      maxDamage: 175,
      innerRadius: 3.4,
      outerRadius: 10.2,
      killfeedLabel: 'C4'
    }),
    thermite: Object.freeze({
      id: 'thermite',
      name: 'Thermite',
      shortName: 'THERMITE',
      tag: 'AREA BURN',
      desc: 'Sticks on impact and ignites a ferocious white-hot spark hazard burning enemies for 5.5s.',
      cookable: false,
      sticky: true,
      areaBurn: true,
      fuseSec: 0.2,
      burnDuration: 5.5,
      dps: 36,
      stickDps: 52,
      throwSpeed: 24.5,
      upBoost: 2.9,
      bounciness: 0.0,
      maxDamage: 36,
      innerRadius: 2.2,
      outerRadius: 4.4,
      killfeedLabel: 'THERMITE'
    }),
    claymore: Object.freeze({
      id: 'claymore',
      name: 'Claymore',
      shortName: 'CLAYMORE',
      tag: 'TRIPWIRE MINE',
      desc: 'Directional anti-personnel mine with twin red laser beams. Detonates when enemies cross front arc.',
      cookable: false,
      deployable: true,
      armSec: 0.85,
      triggerDelaySec: 0.28,
      triggerRange: 4.6,
      triggerHalfAngleRad: 0.65,
      fuseSec: 90.0,
      maxDamage: 185,
      innerRadius: 2.8,
      outerRadius: 6.4,
      killfeedLabel: 'CLAYMORE'
    })
  });

  const TACTICALS = Object.freeze({
    stim: Object.freeze({
      id: 'stim',
      name: 'Stim Shot',
      shortName: 'STIM',
      tag: 'HEAL + SPEED',
      desc: 'Military adrenaline injector that rapidly restores health and boosts sprint speed for 3.5s.',
      instantSelf: true,
      useSec: 0.52,
      healAmount: 100,
      speedMult: 1.18,
      speedDuration: 3.5
    }),
    smoke: Object.freeze({
      id: 'smoke',
      name: 'Smoke Grenade',
      shortName: 'SMOKE',
      tag: 'LOS COVER',
      desc: 'Deploys a dense 3D tactical smoke screen for 10s that conceals sightlines and breaks bot targeting.',
      fuseSec: 1.1,
      throwSpeed: 21.0,
      upBoost: 3.1,
      bounciness: 0.36,
      cloudRadius: 6.5,
      cloudDuration: 10.0
    }),
    flashbang: Object.freeze({
      id: 'flashbang',
      name: 'Flashbang',
      shortName: 'FLASH',
      tag: 'BLIND + RING',
      desc: 'Classic CoD bright whiteout flash and ear-ringing tinnitus that blinds enemies and disorients bots.',
      fuseSec: 1.25,
      throwSpeed: 22.5,
      upBoost: 3.2,
      bounciness: 0.42,
      effectRadius: 13.5,
      maxBlindSec: 3.8
    }),
    stun: Object.freeze({
      id: 'stun',
      name: 'Stun Grenade',
      shortName: 'STUN',
      tag: 'CONCUSS',
      desc: 'Concussive blast that heavily slows enemy movement, dampens turn rate, and scrambles bot aim.',
      fuseSec: 1.15,
      throwSpeed: 22.5,
      upBoost: 3.2,
      bounciness: 0.40,
      effectRadius: 11.5,
      maxStunSec: 3.6
    })
  });

  const PERK_SLOT_1_IDS = Object.freeze(['eod', 'quick_fix', 'double_time']);
  const PERK_SLOT_2_IDS = Object.freeze(['ghost', 'restock', 'hardline']);
  const PERK_SLOT_3_IDS = Object.freeze(['amped', 'battle_hardened', 'tracker']);
  const DEFAULT_PERKS = Object.freeze(['eod', 'restock', 'amped']);

  const PERKS = Object.freeze({
    // Slot 1 — Blue (Survival & Mobility)
    eod: Object.freeze({
      id: 'eod',
      slot: 0,
      color: '#48b8ff',
      tierLabel: 'PERK 1',
      name: 'E.O.D.',
      shortName: 'E.O.D.',
      desc: 'Take 40% reduced splash damage from explosive scorestreaks like RPG rockets.'
    }),
    quick_fix: Object.freeze({
      id: 'quick_fix',
      slot: 0,
      color: '#48b8ff',
      tierLabel: 'PERK 1',
      name: 'Quick Fix',
      shortName: 'QUICK FIX',
      desc: 'Eliminating enemies immediately triggers health regeneration and speeds armor plating by 20%.'
    }),
    double_time: Object.freeze({
      id: 'double_time',
      slot: 0,
      color: '#48b8ff',
      tierLabel: 'PERK 1',
      name: 'Double Time',
      shortName: 'DBL TIME',
      desc: '+8% sprint and slide momentum speed with faster tactical movement recovery.'
    }),
    // Slot 2 — Red (Stealth, Utility & Streaks)
    ghost: Object.freeze({
      id: 'ghost',
      slot: 1,
      color: '#ff6464',
      tierLabel: 'PERK 2',
      name: 'Ghost',
      shortName: 'GHOST',
      desc: 'Quieter movement profile and reduced enemy bot acquisition range while flanking.'
    }),
    restock: Object.freeze({
      id: 'restock',
      slot: 1,
      color: '#ff6464',
      tierLabel: 'PERK 2',
      name: 'Restock',
      shortName: 'RESTOCK',
      desc: 'Passively replenishes +1 spare Armor Plate every 25 seconds.'
    }),
    hardline: Object.freeze({
      id: 'hardline',
      slot: 1,
      color: '#ff6464',
      tierLabel: 'PERK 2',
      name: 'Hardline',
      shortName: 'HARDLINE',
      desc: 'Scorestreaks cost 15% fewer points to unlock during combat.'
    }),
    // Slot 3 — Yellow (Handling & Awareness)
    amped: Object.freeze({
      id: 'amped',
      slot: 2,
      color: '#ffb84d',
      tierLabel: 'PERK 3',
      name: 'Amped',
      shortName: 'AMPED',
      desc: '+35% faster weapon swap speed and faster armor plate insertion.'
    }),
    battle_hardened: Object.freeze({
      id: 'battle_hardened',
      slot: 2,
      color: '#ffb84d',
      tierLabel: 'PERK 3',
      name: 'Battle Hardened',
      shortName: 'B-HARDENED',
      desc: 'Improved combat flinch resistance and steadier aim under heavy fire.'
    }),
    tracker: Object.freeze({
      id: 'tracker',
      slot: 2,
      color: '#ffb84d',
      tierLabel: 'PERK 3',
      name: 'Tracker',
      shortName: 'TRACKER',
      desc: 'Spots nearby enemy Claymores and C4 charges through cover and highlights damaged enemies.'
    })
  });

  // CoD-style 2-Plate Tactical Vest (+100 armor over 100 base HP)
  const ARMOR_SPEC = Object.freeze({
    maxPlates: 2,
    plateValue: 50,
    maxArmor: 100,
    spawnPlates: 2,
    spawnSpares: 2,
    maxSpares: 4,
    insertSec: 1.45,
    pickupRadius: 2.35,
    dropLifetimeSec: 32.0
  });

  function getLethalSpec(id) {
    return LETHALS[id] || LETHALS.frag;
  }

  function getTacticalSpec(id) {
    return TACTICALS[id] || TACTICALS.stun;
  }

  function getPerkSpec(id) {
    return PERKS[id] || null;
  }

  function getPerksForSlot(slotIdx) {
    const ids = slotIdx === 0 ? PERK_SLOT_1_IDS : slotIdx === 1 ? PERK_SLOT_2_IDS : PERK_SLOT_3_IDS;
    return ids.map((id) => PERKS[id]);
  }

  function sanitizePerks(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    const p1 = PERK_SLOT_1_IDS.includes(arr[0]) ? arr[0] : DEFAULT_PERKS[0];
    const p2 = PERK_SLOT_2_IDS.includes(arr[1]) ? arr[1] : DEFAULT_PERKS[1];
    const p3 = PERK_SLOT_3_IDS.includes(arr[2]) ? arr[2] : DEFAULT_PERKS[2];
    return [p1, p2, p3];
  }

  function hasPerk(perks, perkId) {
    return Array.isArray(perks) && perks.includes(perkId);
  }

  // ---------- Crisp Custom Tactical Icons (Inline SVG) ----------
  function getLethalIconSvg(id) {
    switch (id) {
      case 'semtex':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M18 11h12l2 5H16l2-5Z" fill="currentColor" opacity=".88"/><rect x="14" y="16" width="20" height="21" rx="7" fill="currentColor" opacity=".92"/><path d="M14 23h20M14 30h20" stroke="#0b1118" stroke-width="2"/><circle cx="24" cy="26.5" r="3" fill="#ff4d57"/><path d="M24 7v4M20 8l2 3M28 8l-2 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      case 'throwing_knife':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M38 10 21 23l-4 1 1 4-8 8 3 3 8-8 4 1 1-4L38 10Z" fill="currentColor"/><path d="M27 18.5 34.5 13" stroke="#0b1118" stroke-width="1.8" stroke-linecap="round"/><circle cx="15" cy="33" r="1.4" fill="#0b1118"/></svg>';
      case 'c4':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="10" y="15" width="28" height="20" rx="3" fill="currentColor" opacity=".92"/><path d="M18 15v20M30 15v20" stroke="#0b1118" stroke-width="2.2"/><rect x="19.5" y="19" width="9" height="12" rx="1.5" fill="#16212c" stroke="currentColor" stroke-width="1.3"/><circle cx="24" cy="23" r="1.8" fill="#ff545e"/><path d="M22 27.5h4" stroke="#65e7ff" stroke-width="1.6" stroke-linecap="round"/><path d="M24 9v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
      case 'thermite':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M28 11 35 18l-15 15-7-7L28 11Z" fill="currentColor" opacity=".92"/><path d="M13 26l7 7-5 5-7-7 5-5Z" fill="currentColor" opacity=".68"/><path d="M22 17l7 7M18 21l7 7" stroke="#0b1118" stroke-width="2"/><path d="M35 8l3 3M39 13h3M34 14l5-2" stroke="#ff9b55" stroke-width="2" stroke-linecap="round"/></svg>';
      case 'claymore':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M10 19c4-3 24-3 28 0v14c-4-2-24-2-28 0V19Z" fill="currentColor" opacity=".94"/><path d="M15 32 11 41M33 32l4 9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M16 17v-3h4v3M28 17v-3h4v3" stroke="currentColor" stroke-width="2"/><path d="M16 14 8 8M32 14l8-6" stroke="#ff4d57" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.5 2.5"/></svg>';
      case 'frag':
      default:
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M21 8h6v5h-6V8Z" fill="currentColor"/><path d="M27 10h6c2 0 4 2 4 6v7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="17.5" cy="11" r="2.7" stroke="currentColor" stroke-width="2"/><ellipse cx="24" cy="27.5" rx="10.5" ry="12.5" fill="currentColor" opacity=".94"/><path d="M14.5 24h19M14.5 31h19M24 15v25" stroke="#0b1118" stroke-width="1.8"/></svg>';
    }
  }

  function getTacticalIconSvg(id) {
    switch (id) {
      case 'stim':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M30 9 39 18l-2.5 2.5-9-9L30 9Z" fill="currentColor"/><path d="M27.5 14 34 20.5 20.5 34 14 27.5 27.5 14Z" fill="currentColor" opacity=".92"/><path d="M15 29 9 35l4 4 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M22 21h4v-2h-2v-2h-2v2h-2v2h2v2h2v-2Z" fill="#3cf2a6"/><path d="M34 11l4-4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      case 'smoke':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="17" y="13" width="14" height="26" rx="3" fill="currentColor" opacity=".92"/><rect x="20" y="8" width="8" height="5" rx="1" fill="currentColor"/><path d="M28 10h4v9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M17 21h14M17 31h14" stroke="#0b1118" stroke-width="2"/><circle cx="24" cy="26" r="2.6" fill="#0b1118"/><path d="M10 15c1-3 4-4 6-3M37 18c2-1 3-3 2-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".7"/></svg>';
      case 'flashbang':
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="18" y="13" width="12" height="25" rx="2.5" fill="currentColor" opacity=".92"/><rect x="20.5" y="8" width="7" height="5" rx="1" fill="currentColor"/><circle cx="21" cy="20" r="1.5" fill="#0b1118"/><circle cx="27" cy="20" r="1.5" fill="#0b1118"/><circle cx="21" cy="26" r="1.5" fill="#0b1118"/><circle cx="27" cy="26" r="1.5" fill="#0b1118"/><circle cx="21" cy="32" r="1.5" fill="#0b1118"/><circle cx="27" cy="32" r="1.5" fill="#0b1118"/><path d="M10 24h4M34 24h4M12 15l3 2M36 15l-3 2M12 33l3-2M36 33l-3-2" stroke="#ffe58a" stroke-width="2" stroke-linecap="round"/></svg>';
      case 'stun':
      default:
        return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="18" y="12" width="12" height="27" rx="3" fill="currentColor" opacity=".92"/><rect x="20.5" y="7.5" width="7" height="4.5" rx="1" fill="currentColor"/><path d="M28 9.5h4.5v10" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M18 19h12M18 25.5h12M18 32h12" stroke="#0b1118" stroke-width="2"/><path d="M10 21c-2 2.5-2 6.5 0 9M38 21c2 2.5 2 6.5 0 9" stroke="#65e7ff" stroke-width="2" stroke-linecap="round"/></svg>';
    }
  }

  function getPerkIconSvg(id) {
    switch (id) {
      case 'eod':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M18 4 30 9v8c0 7.4-5.1 12.6-12 15-6.9-2.4-12-7.6-12-15V9l12-5Z" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity=".16"/><path d="M18 11v13M12 17.5h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
      case 'quick_fix':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M18 6 29 11v7c0 6.2-4.4 10.6-11 12.6C11.4 28.6 7 24.2 7 18v-7l11-5Z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity=".14"/><path d="M16 12h4v4h4v4h-4v4h-4v-4h-4v-4h4v-4Z" fill="currentColor"/></svg>';
      case 'double_time':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M8 25 16 11h5l-8 14H8Zm9 0 8-14h5l-8 14h-5Z" fill="currentColor"/></svg>';
      case 'ghost':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M18 6c-6.1 0-10 4.2-10 10.2V29l3.5-2.6L15 29l3-2.6L21 29l3.5-2.6L28 29V16.2C28 10.2 24.1 6 18 6Z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2"/><circle cx="14.5" cy="16.5" r="2" fill="currentColor"/><circle cx="21.5" cy="16.5" r="2" fill="currentColor"/></svg>';
      case 'restock':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M9 17a9 9 0 0 1 15.6-6.1L27 8.5V15h-6.5l2.2-2.2A6.2 6.2 0 0 0 11.8 17H9Zm18 2a9 9 0 0 1-15.6 6.1L9 27.5V21h6.5l-2.2 2.2A6.2 6.2 0 0 0 24.2 19H27Z" fill="currentColor"/></svg>';
      case 'hardline':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M18 5 21.8 13 30.5 14 24 20l1.8 8.8L18 24.4 10.2 28.8 12 20 5.5 14l8.7-1L18 5Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
      case 'amped':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M20 4 9 20h8l-2 12 12-16h-8l1-12Z" fill="currentColor"/></svg>';
      case 'battle_hardened':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M7 18c0-6.2 4.8-11 11-11s11 4.8 11 11v4H7v-4Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="2"/><path d="M11 22v5h14v-5M12 15h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      case 'tracker':
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="10" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="18" r="3.2" fill="currentColor"/><path d="M18 4v5M18 27v5M4 18h5M27 18h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      default:
        return '<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><circle cx="18" cy="18" r="9" stroke="currentColor" stroke-width="2"/></svg>';
    }
  }

  function getArmorPlateIconSvg() {
    return '<svg viewBox="0 0 28 24" fill="none" aria-hidden="true"><path d="M6.5 4.2 10.8 2h6.4l4.3 2.2 2.5 5.6V21a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 4 21V9.8l2.5-5.6Z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 10.5h10M9 15h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></svg>';
  }

  return {
    LETHAL_IDS,
    TACTICAL_IDS,
    LETHALS,
    TACTICALS,
    PERK_SLOT_1_IDS,
    PERK_SLOT_2_IDS,
    PERK_SLOT_3_IDS,
    PERK_SLOT_IDS: Object.freeze({ perk1: PERK_SLOT_1_IDS, perk2: PERK_SLOT_2_IDS, perk3: PERK_SLOT_3_IDS }),
    DEFAULT_PERKS,
    PERKS,
    ARMOR_SPEC,
    getLethalSpec,
    getTacticalSpec,
    getPerkSpec,
    getPerksForSlot,
    sanitizePerks,
    hasPerk,
    getLethalIconSvg,
    getTacticalIconSvg,
    getPerkIconSvg,
    getArmorPlateIconSvg
  };
});
