const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const LoadoutsSystem = require('../src/weapons/firearms/specs.js');

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

test('expanded 19-weapon roster separates Primary (14) and Secondary (5) cleanly', () => {
  assert.deepEqual(LoadoutsSystem.PRIMARY_WEAPON_IDS, [
    'rifle', 'smg', 'shotgun', 'awp', 'revolver',
    'famas', 'scar', 'honeybadger', 'mp7', 'sawedoff', 'leverslug', 'dmr', 'scout', 'katana'
  ]);
  assert.deepEqual(LoadoutsSystem.SECONDARY_WEAPON_IDS, ['deagle', 'pistol', 'g18', 'akimbo', 'usps']);
  assert.equal(LoadoutsSystem.WEAPON_IDS.length, 19);
  assert.equal(LoadoutsSystem.ATTACHMENT_SLOT_IDS.length, 9);
  assert.equal(LoadoutsSystem.MAX_ATTACHMENTS, 5);
  assert.equal(LoadoutsSystem.LOADOUT_COUNT, 5);

  for (const wid of LoadoutsSystem.WEAPON_IDS) {
    const spec = LoadoutsSystem.getWeaponSpec(wid);
    assert.ok(spec && spec.id === wid);
    assert.ok(spec.damageBody > 0 && spec.damageHead >= spec.damageBody);
    assert.ok(spec.baseWeightKg > 0);
    if (!spec.isMeleeWeapon) {
      // Every firearm must have Lv. 1 starter attachments available
      const lv1Unlocks = LoadoutsSystem.getUnlockedAttachmentsAtLevel(wid, 1);
      assert.ok(lv1Unlocks.length >= 3, `Expected at least 3 starter Lv. 1 attachments on ${wid}`);
    }
  }
});

test('weapon level progress exposes the fields used by the Gunsmith XP display', () => {
  const levelOne = LoadoutsSystem.getWeaponLevelInfo(0);
  assert.equal(levelOne.level, 1);
  assert.equal(levelOne.xp, 0);
  assert.equal(levelOne.xpIntoLevel, 0);
  assert.equal(levelOne.nextThreshold - levelOne.currentFloor, levelOne.xpForNextLevel);
  assert.ok(levelOne.xpForNextLevel > 0);
  assert.equal(levelOne.nextLevelXp, undefined);
});

test('resolved attachment entries expose their display name directly for loadout overview cards', () => {
  const build = LoadoutsSystem.resolveWeaponBuild('rifle', { optic: 'reflex_dot' });
  assert.equal(build.equippedList.length, 1);
  assert.equal(build.equippedList[0].name, 'Micro Reflex Dot');
  assert.equal(build.equippedList[0].def, undefined);
});

test('5-of-8 Gunsmith attachment cap is strictly enforced and allows swapping within occupied slots', () => {
  let state = LoadoutsSystem.createDefaultLoadoutState();
  // Grant max XP so all attachments on V-47 Rifle are unlocked
  state.weaponXp.rifle = 50000;
  state.loadouts[0].primary.weaponId = 'rifle';
  state.loadouts[0].primary.attachments = {};

  const toEquip = [
    ['optic', 'reflex_dot'],
    ['muzzle', 'suppressor'],
    ['barrel', 'heavy_long'],
    ['underbarrel', 'vertical_grip'],
    ['magazine', 'extended_mag']
  ];

  for (const [slot, id] of toEquip) {
    const res = LoadoutsSystem.equipAttachment(state, 0, 'primary', slot, id);
    assert.equal(res.ok, true, `Should equip ${slot}:${id}`);
    state = res.state;
  }
  assert.equal(LoadoutsSystem.countEquippedAttachments(state.loadouts[0].primary.attachments), 5);

  // Attempting to equip a 6th distinct slot must fail with cap_reached
  const sixth = LoadoutsSystem.equipAttachment(state, 0, 'primary', 'stock', 'no_stock');
  assert.equal(sixth.ok, false);
  assert.equal(sixth.reason, 'cap_reached');
  assert.equal(LoadoutsSystem.countEquippedAttachments(sixth.state.loadouts[0].primary.attachments), 5);

  // Replacing an already-occupied slot (optic) is allowed and stays at 5/5
  const swap = LoadoutsSystem.equipAttachment(state, 0, 'primary', 'optic', 'acog_25');
  assert.equal(swap.ok, true);
  assert.equal(swap.state.loadouts[0].primary.attachments.optic, 'acog_25');
  assert.equal(LoadoutsSystem.countEquippedAttachments(swap.state.loadouts[0].primary.attachments), 5);

  // Clicking the same equipped attachment removes it (drops to 4/5)
  const toggleOff = LoadoutsSystem.equipAttachment(swap.state, 0, 'primary', 'optic', 'acog_25');
  assert.equal(toggleOff.ok, true);
  assert.equal(toggleOff.reason, 'removed');
  assert.equal(LoadoutsSystem.countEquippedAttachments(toggleOff.state.loadouts[0].primary.attachments), 4);
});

test('attachment unlock gating respects per-weapon Lv. 1-12 XP progression', () => {
  let state = LoadoutsSystem.createDefaultLoadoutState();
  state.loadouts[0].primary.weaponId = 'rifle';
  state.loadouts[0].primary.attachments = {};

  // Drum mag requires higher weapon level; must reject at 0 XP
  const lockedTry = LoadoutsSystem.equipAttachment(state, 0, 'primary', 'magazine', 'drum_mag');
  assert.equal(lockedTry.ok, false);
  assert.equal(lockedTry.reason, 'locked');
  assert.ok(lockedTry.unlockLevel > 1);

  // Award XP incrementally and verify level-up triggers and newly unlocked attachments
  const xpRes = LoadoutsSystem.awardWeaponXp(state, 'rifle', 1500);
  assert.equal(xpRes.leveledUp, true);
  assert.ok(xpRes.newLevel > xpRes.prevLevel);
  assert.ok(xpRes.newUnlocks.length > 0);

  // Max out rifle XP to Lv. 12 and verify drum_mag unlocks
  const maxRes = LoadoutsSystem.awardWeaponXp(xpRes.state, 'rifle', 10000);
  const lvlInfo = LoadoutsSystem.getWeaponLevelInfo(maxRes.state.weaponXp.rifle);
  assert.equal(lvlInfo.level, LoadoutsSystem.MAX_WEAPON_LEVEL);
  assert.equal(lvlInfo.isMax, true);

  const unlockedTry = LoadoutsSystem.equipAttachment(maxRes.state, 0, 'primary', 'magazine', 'drum_mag');
  assert.equal(unlockedTry.ok, true);
});

test('full weight system scales ground and surf mobility while Melee remains pure 1.00x', () => {
  const melee = LoadoutsSystem.getMeleeMobilityProfile();
  assert.equal(melee.mobilityMult, 1.0);
  assert.equal(melee.surfAirMult, 1.0);
  assert.equal(melee.adsMoveMult, 1.0);

  // Heavy AWP build vs ultralight VX-9 Vector surf build
  const heavyAwp = LoadoutsSystem.resolveWeaponBuild('awp', {
    optic: 'sniper_var',
    muzzle: 'suppressor',
    barrel: 'heavy_long',
    magazine: 'extended_mag',
    stock: 'heavy_stock'
  });
  const lightSmg = LoadoutsSystem.resolveWeaponBuild('smg', {
    barrel: 'short_cqb',
    stock: 'no_stock',
    rearGrip: 'stippled_grip',
    magazine: 'fast_mag'
  });

  assert.ok(heavyAwp.weightKg > lightSmg.weightKg);
  assert.ok(lightSmg.mobilityMult > heavyAwp.mobilityMult);
  assert.ok(lightSmg.surfAirMult > heavyAwp.surfAirMult);
  assert.ok(heavyAwp.mobilityMult >= 0.78 && heavyAwp.mobilityMult <= 1.02);
  assert.ok(heavyAwp.surfAirMult >= 0.84 && heavyAwp.surfAirMult <= 1.01);
  assert.ok(lightSmg.mobilityMult >= 0.78 && lightSmg.mobilityMult <= 1.02);
  assert.ok(lightSmg.surfAirMult >= 0.84 && lightSmg.surfAirMult <= 1.01);

  // compareBuilds reports signed deltas cleanly
  const cmp = LoadoutsSystem.compareBuilds(heavyAwp, lightSmg);
  assert.ok(cmp.bars.mobility > 0);
  assert.ok(cmp.weightDelta < 0);
  assert.ok(cmp.surfPctDelta > 0);
});

test('tactical ammo types and shotgun shells alter ballistics, pellets, falloff, and stealth', () => {
  const rifleStock = LoadoutsSystem.resolveWeaponBuild('rifle', {});
  const rifleFmj = LoadoutsSystem.resolveWeaponBuild('rifle', { ammo: 'fmj' });
  const rifleHp = LoadoutsSystem.resolveWeaponBuild('rifle', { ammo: 'hollow_point' });
  const rifleHv = LoadoutsSystem.resolveWeaponBuild('rifle', { ammo: 'high_velocity' });
  const rifleSub = LoadoutsSystem.resolveWeaponBuild('rifle', { ammo: 'subsonic' });

  assert.ok(rifleFmj.armorPen > rifleStock.armorPen);
  assert.ok(rifleHp.damageBody > rifleStock.damageBody);
  assert.ok(rifleHv.falloffStart > rifleStock.falloffStart);
  assert.equal(rifleSub.suppressed, true);
  assert.equal(rifleSub.tracerStyle, 'stealth');

  // Distance falloff check: High-Velocity out-damages Hollow Point at long range (150m)
  const hpFar = LoadoutsSystem.computeDistanceDamage(rifleHp, 150, false, false);
  const hvFar = LoadoutsSystem.computeDistanceDamage(rifleHv, 150, false, false);
  assert.ok(hvFar > hpFar);

  // Shotgun shell conversions: Buckshot (8 pellets) vs Slug (1 high-damage precision round) vs Flechette
  const sgStock = LoadoutsSystem.resolveWeaponBuild('shotgun', {});
  const sgSlug = LoadoutsSystem.resolveWeaponBuild('shotgun', { ammo: 'slug' });
  const sgFlechette = LoadoutsSystem.resolveWeaponBuild('shotgun', { ammo: 'flechette' });

  assert.equal(sgStock.pellets, 8);
  assert.equal(sgSlug.pellets, 1);
  assert.ok(sgSlug.damageBody > sgStock.damageBody * 3);
  assert.ok(sgSlug.pelletSpread < sgStock.pelletSpread);
  assert.ok(sgFlechette.armorPen > sgStock.armorPen);
});

test('bot XP rewards stay deliberately below human arena kill rewards', () => {
  assert.equal(LoadoutsSystem.XP_REWARDS.botKill, 8);
  assert.equal(LoadoutsSystem.XP_REWARDS.botHeadshot, 12);
  assert.ok(LoadoutsSystem.XP_REWARDS.botKill < LoadoutsSystem.XP_REWARDS.arenaKill / 5);
  assert.ok(LoadoutsSystem.XP_REWARDS.botHeadshot < LoadoutsSystem.XP_REWARDS.arenaHeadshot / 5);
});

test('localStorage persistence self-heals from backup and cloud merge preserves higher weapon XP', () => {
  const store = createMockStorage();
  let state = LoadoutsSystem.createDefaultLoadoutState();
  state.activeIndex = 2;
  state.loadouts[2].name = 'Surf Rush';
  state.weaponXp.smg = 900;
  LoadoutsSystem.saveLocal(state, store);

  // Corrupt primary key and verify automatic recovery from backup
  store.setItem(LoadoutsSystem.STORAGE_KEY, '{corrupted_json');
  const recovered = LoadoutsSystem.loadLocal(store);
  assert.equal(recovered.activeIndex, 2);
  assert.equal(recovered.loadouts[2].name, 'Surf Rush');
  assert.equal(recovered.weaponXp.smg, 900);

  // Merge local and cloud states: keep max XP per weapon across devices
  const cloud = LoadoutsSystem.createDefaultLoadoutState();
  cloud.weaponXp.rifle = 2200;
  cloud.weaponXp.smg = 400;
  const merged = LoadoutsSystem.mergeLoadoutStates(recovered, cloud);
  assert.equal(merged.weaponXp.rifle, 2200);
  assert.equal(merged.weaponXp.smg, 900);

  // Firestore payload uses native maps/lists (zero JSON strings)
  const payload = LoadoutsSystem.toCloudLoadoutsPayload(merged, 'uid_test_123');
  assert.equal(payload.uid, 'uid_test_123');
  assert.equal(Array.isArray(payload.loadouts), true);
  assert.equal(payload.loadouts.length, 5);
  assert.equal(typeof payload.weaponXp, 'object');
  assert.equal(typeof payload.equippedWeaponSkins, 'object');
});

test('R-88 Magnum Revolver guarantees 1-shot map-wide body kill on charged shot, fan-fire close dropoff, and 6-round cylinder upgrades', () => {
  const spec = LoadoutsSystem.getWeaponSpec('revolver');
  assert.equal(spec.slotCategory, 'primary');
  assert.equal(spec.magSize, 6);
  assert.equal(spec.chargeTimeSec, 0.20);
  assert.equal(spec.altFireMode, 'fan');
  assert.equal(spec.reloadMode, 'shell');

  // Stock & modded builds preserve 6-round cylinder and map-wide 1-shot body kill (>= 100 dmg at 300m)
  const stockBuild = LoadoutsSystem.resolveWeaponBuild('revolver', {});
  assert.equal(stockBuild.magSize, 6);
  assert.ok(LoadoutsSystem.computeDistanceDamage(stockBuild, 10, false, false, false) >= 100);
  assert.ok(LoadoutsSystem.computeDistanceDamage(stockBuild, 300, false, false, false) >= 100);
  assert.ok(LoadoutsSystem.computeDistanceDamage(stockBuild, 300, true, false, false) >= 240);

  // Fan-the-Hammer is strong close-range (~68 body) and drops sharply at long range
  const fanClose = LoadoutsSystem.computeDistanceDamage(stockBuild, 5, false, false, true);
  const fanFar = LoadoutsSystem.computeDistanceDamage(stockBuild, 50, false, false, true);
  assert.ok(fanClose >= 60 && fanClose < 95, `Expected close fan damage ~68, got ${fanClose}`);
  assert.ok(fanFar < fanClose * 0.65, `Expected steep fan falloff, got close=${fanClose}, far=${fanFar}`);

  // Revolver denies box magazines and allows chamfered/titanium cylinders
  const revMags = LoadoutsSystem.getSlotAttachmentsForWeapon('revolver', 'magazine').map((a) => a.id);
  assert.ok(revMags.includes('chamfered_cylinder'));
  assert.ok(revMags.includes('titanium_cylinder'));
  assert.ok(!revMags.includes('fast_mag'));
  assert.ok(!revMags.includes('extended_mag'));

  const chamferedBuild = LoadoutsSystem.resolveWeaponBuild('revolver', { magazine: 'chamfered_cylinder' });
  assert.equal(chamferedBuild.magSize, 6);
  assert.ok(chamferedBuild.shellInsertTime < stockBuild.shellInsertTime);

  // Preset Loadout 5 is Gunslinger R-88
  const def = LoadoutsSystem.createDefaultLoadoutState();
  assert.equal(def.loadouts[4].primary.weaponId, 'revolver');
});

test('firestore.rules defines hardened /userLoadouts/{uid} rules and expanded 7-weapon + Apex slot allowlists', () => {
  const rulesText = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  assert.ok(rulesText.includes('match /userLoadouts/{uid}'));
  assert.ok(rulesText.includes('isValidUserLoadoutsCreate'));
  assert.ok(rulesText.includes('isValidUserLoadoutsUpdate'));
  assert.ok(rulesText.includes("'smg'") && rulesText.includes("'shotgun'") && rulesText.includes("'pistol'") && rulesText.includes("'revolver'"));
  for (const slotId of LoadoutsSystem.ATTACHMENT_SLOT_IDS) {
    assert.ok(rulesText.includes(`'${slotId}'`), `Expected attachment slot '${slotId}' to be allowlisted in firestore.rules`);
  }
});

test('all base challenge camos and mastery camos map to real WEAPON_SKINS and equip cleanly by skinId once unlocked', () => {
  const KnivesSystem = require('../src/weapons/melee/knivesData.js');
  let state = LoadoutsSystem.createDefaultLoadoutState();

  // Every base challenge camo and mastery camo must have a matching WEAPON_SKINS entry
  for (const ch of LoadoutsSystem.CAMO_CHALLENGES) {
    assert.ok(KnivesSystem.WEAPON_SKINS[ch.skinId], `Expected WEAPON_SKINS['${ch.skinId}'] for base challenge '${ch.id}'`);
    // Locked before progress
    const lockedRes = LoadoutsSystem.equipWeaponCamo(state, 'rifle', ch.skinId);
    assert.equal(lockedRes.ok, false);
    assert.equal(lockedRes.reason, 'locked');
  }
  for (const mc of LoadoutsSystem.MASTERY_CAMOS) {
    assert.ok(KnivesSystem.WEAPON_SKINS[mc.skinId], `Expected WEAPON_SKINS['${mc.skinId}'] for mastery camo '${mc.id}'`);
  }

  // Unlock every base challenge on rifle and verify each base camo skinId equips & toggles off cleanly
  for (const ch of LoadoutsSystem.CAMO_CHALLENGES) {
    state.camoProgress.rifle[ch.id] = ch.target;
  }
  const status = LoadoutsSystem.getWeaponCamoStatus(state, 'rifle');
  assert.equal(status.baseUnlockedCount, LoadoutsSystem.CAMO_CHALLENGES.length);
  assert.equal(status.goldUnlocked, true);

  for (const bc of status.baseCamos) {
    assert.equal(bc.unlocked, true);
    assert.equal(bc.pct, 100);
    // Regression guard: passing challenge key bc.id (e.g. 'kills') must fail, whereas bc.skinId (e.g. 'tactical_carbon') must succeed!
    const badRes = LoadoutsSystem.equipWeaponCamo(state, 'rifle', bc.id);
    assert.equal(badRes.ok, false, `Challenge key '${bc.id}' should not be accepted as a camo skinId`);

    const eqRes = LoadoutsSystem.equipWeaponCamo(state, 'rifle', bc.skinId);
    assert.equal(eqRes.ok, true, `Expected base camo '${bc.skinId}' to equip cleanly`);
    assert.equal(eqRes.state.equippedWeaponCamos.rifle, bc.skinId);
    state = eqRes.state;
  }

  // Clearing equipped camo returns to ''
  const clearRes = LoadoutsSystem.equipWeaponCamo(state, 'rifle', '');
  assert.equal(clearRes.ok, true);
  assert.equal(clearRes.state.equippedWeaponCamos.rifle, '');

  // Regression guard on gunsmithUi.js: must use bc.skinId (never bc.id) and MW4-style swatch studio
  const gunsmithUiSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'gunsmithUi.js'), 'utf8');
  assert.ok(gunsmithUiSrc.includes('equippedCamoId===bc.skinId'), 'gunsmithUi.js must compare equippedCamoId against bc.skinId');
  assert.ok(gunsmithUiSrc.includes('equipCamoSkin(bc.skinId'), 'gunsmithUi.js must equip base camos using bc.skinId');
  assert.ok(!gunsmithUiSrc.includes('equippedCamoId===bc.id'), 'gunsmithUi.js must not compare equippedCamoId against challenge key bc.id');
});

test('Weapon XP local persistence self-heals partial regressions from backup and marks cloud sync dirty', () => {
  const store = createMockStorage();

  let state = LoadoutsSystem.createDefaultLoadoutState();
  state.weaponXp.rifle = 950;
  state.weaponXp.katana = 420;
  state.camoProgress.rifle.kills = 12;
  LoadoutsSystem.saveLocal(state, store, { markDirty: true });
  assert.equal(LoadoutsSystem.isLocalDirty(store), true, 'saveLocal(..., { markDirty: true }) must flag local dirty');

  // Simulate partial regression written to primary storage (e.g., stale tab overwrote rifle/katana XP)
  const regressed = LoadoutsSystem.createDefaultLoadoutState();
  regressed.weaponXp.rifle = 100;
  regressed.weaponXp.smg = 250;
  regressed.weaponXp.katana = 0;
  regressed.camoProgress.rifle.kills = 3;
  store.setItem(LoadoutsSystem.STORAGE_KEY, JSON.stringify(regressed));

  // loadLocal must self-heal per-weapon max XP and per-challenge max camo progress from backup
  const healed = LoadoutsSystem.loadLocal(store);
  assert.equal(healed.weaponXp.rifle, 950, 'rifle XP should recover from backup');
  assert.equal(healed.weaponXp.katana, 420, 'katana XP should recover from backup');
  assert.equal(healed.weaponXp.smg, 250, 'smg XP from primary should be preserved');
  assert.equal(healed.camoProgress.rifle.kills, 12, 'camo progress should recover max from backup');

  // Static guards for weapon XP save pipeline
  const gunsmithUiSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'ui', 'gunsmithUi.js'), 'utf8');
  assert.match(gunsmithUiSrc, /markDirty:\s*true/, 'gunsmithUi.js must pass markDirty: true when saving weapon XP');

  const combatSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'systems', 'combat', 'combatSystem.js'), 'utf8');
  assert.ok(combatSrc.includes("onWeaponXpCb({ weaponId: 'katana'"), 'combatSystem.js must emit weapon XP callbacks for katana combat kills');
});


