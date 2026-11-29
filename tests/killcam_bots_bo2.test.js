const test = require('node:test');
const assert = require('node:assert/strict');
const BotCosmetics = require('../src/systems/bots/botCosmetics.js');
const BotAISystem = require('../src/systems/bots/botAI.js');
const KillcamSystem = require('../src/systems/replays/killcam.js');
const BotBanterEngine = require('../src/systems/chat/botBanterEngine.js');
const NetcodeSystem = require('../src/systems/combat/netcode.js');

function makeSeqRng(values) {
  let i = 0;
  return () => {
    const v = values[i % values.length];
    i += 1;
    return v;
  };
}

// =====================================================================
// PILLAR 1: Rank-Tier Bot Gun Skins + ~10% Early Mastery Flex
// =====================================================================
test('BotCosmetics scales camo tiers from recruits to high-prestige mastery', () => {
  const recruitCamos = new Set();
  const prestigeApexCamos = new Set();

  // Sample 200 recruits and 200 prestige-6 bots
  let recruitMasteryCount = 0;
  let midMasteryCount = 0;
  for (let i = 0; i < 200; i++) {
    const rId = BotCosmetics.pickBotCamoForRank(5, 0, 'rifle', `rec_${i}`);
    recruitCamos.add(rId);
    if (BotCosmetics.getCamoMeta(rId).isMastery) recruitMasteryCount += 1;

    const mId = BotCosmetics.pickBotCamoForRank(35, 0, 'smg', `mid_${i}`);
    if (BotCosmetics.getCamoMeta(mId).isMastery) midMasteryCount += 1;

    const pId = BotCosmetics.pickBotCamoForRank(42, 6, 'rifle', `apex_${i}`);
    prestigeApexCamos.add(pId);
    assert.equal(BotCosmetics.getCamoMeta(pId).isMastery, true, `expected mastery camo for P6, got ${pId}`);
  }

  assert.ok(recruitCamos.has('factory'), 'recruits should include factory stock camo');
  assert.ok(recruitMasteryCount >= 1 && recruitMasteryCount <= 25, `recruit early flex should stay rare (~4%), got ${recruitMasteryCount}/200`);
  assert.ok(midMasteryCount >= 8 && midMasteryCount <= 42, `mid-rank early mastery flex should hover near ~10%, got ${midMasteryCount}/200`);
  assert.ok(prestigeApexCamos.has('camo_dark_matter') || prestigeApexCamos.has('cod_nebula'), 'apex prestige bots should flex Dark Matter/Nebula');
});

test('BotCosmetics.buildBotIdentity & buildCallingCardSvg produce valid cosmetic metadata', () => {
  const id = BotCosmetics.buildBotIdentity({
    uid: 'bot_test_9',
    name: 'SniperWolf04',
    level: 50,
    prestige: 3,
    weaponId: 'awp',
    skillRating: 1850
  });
  assert.ok(id.camoId && id.camoName && id.camoAccent.startsWith('#'));
  assert.ok(id.callingCardId && id.callingCardName);
  assert.equal(typeof id.clanTag, 'string');
  assert.ok(id.sweatFactor > 0.65 && id.sweatFactor <= 1.0);

  const svg = BotCosmetics.buildCallingCardSvg(id.callingCardId, null, 292, 66);
  assert.ok(svg.startsWith('<svg') && svg.includes('viewBox="0 0 292 66"'));
  assert.ok(!svg.includes('stroke="292"'), 'calling card SVG must receive valid color accent, not width');
});

test('NetcodeSystem planLobbyAutoFill populates bot cosmetics and rank metadata', () => {
  globalThis.BotCosmetics = BotCosmetics;
  const plan = NetcodeSystem.planLobbyAutoFill('tdm_5v5', [
    { uid: 'local_1', name: 'Player', isBot: false, team: 'alpha', skillRating: 1250 }
  ], 1250);
  assert.ok(plan && Array.isArray(plan.addBots));
  assert.equal(plan.addBots.length, 9);
  for (const b of plan.addBots) {
    assert.ok(typeof b.camoId === 'string' && b.camoId.length > 0, 'bot must have camoId');
    assert.ok(typeof b.callingCardId === 'string' && b.callingCardId.length > 0, 'bot must have callingCardId');
    assert.equal(typeof b.clanTag, 'string', 'bot must have clanTag string');
    assert.ok(Number.isFinite(b.sweatFactor), 'bot must have numeric sweatFactor');
  }
});

// =====================================================================
// PILLAR 2: Humanlike Rank-Scaled Bot AI & Movement Profiles
// =====================================================================
test('BotAISystem.computeHumanBotProfile scales casually for Lv 4 vs sweaty for Prestige 7', () => {
  const casual = BotAISystem.computeHumanBotProfile(4, 0, 750);
  const sweat = BotAISystem.computeHumanBotProfile(52, 7, 1950);

  assert.ok(sweat.sweatFactor > casual.sweatFactor + 0.4, `expected large sweatFactor gap (${casual.sweatFactor} vs ${sweat.sweatFactor})`);
  assert.ok(sweat.reactionSec < casual.reactionSec, 'sweat bots must react faster');
  assert.ok(sweat.peekChance > casual.peekChance + 0.2, 'sweat bots must peek corners far more often');
  assert.ok(sweat.slideCancelChance > casual.slideCancelChance + 0.2, 'sweat bots must slide-cancel far more often');
  assert.ok(sweat.jumpshotChance > casual.jumpshotChance + 0.15, 'sweat bots must jumpshot CQB more often');
  assert.equal(casual.dropshotChance, 0, 'casual bots should not dropshot');
  assert.ok(sweat.dropshotChance > 0.1, 'high-prestige sweats should unlock dropshotting');
  assert.ok(sweat.coverRetreatHp > casual.coverRetreatHp, 'sweat bots should play cover earlier when weak');
  assert.ok(sweat.aimOvershootAmp < casual.aimOvershootAmp, 'sweat bots should have tighter flick overshoot');
});

test('BotAISystem.createBotState & resetBotState cleanly manage humanlike combat fields', () => {
  const bot = BotAISystem.createBotState({
    uid: 'bot_sweat',
    name: 'MLG_Quickscope',
    level: 48,
    prestige: 5,
    skillRating: 1900,
    camoId: 'camo_dark_matter',
    callingCardId: 'dark_matter_apex',
    clanTag: 'FAZE'
  });
  assert.equal(bot.camoId, 'camo_dark_matter');
  assert.equal(bot.callingCardId, 'dark_matter_apex');
  assert.equal(bot.clanTag, 'FAZE');
  assert.ok(bot.sweatFactor > 0.7);
  assert.equal(bot.posture, 'standing');
  assert.equal(bot.peekMode, 'none');

  bot.peekMode = 'jiggle';
  bot.peekTimer = 0.6;
  bot.dropshotTimer = 0.4;
  bot.recoilKick = 0.9;
  bot.posture = 'crouching';
  BotAISystem.resetBotState(bot, { x: 4, y: 0, z: -2 }, 1.2);
  assert.equal(bot.peekMode, 'none');
  assert.equal(bot.peekTimer, 0);
  assert.equal(bot.dropshotTimer, 0);
  assert.equal(bot.recoilKick, 0);
  assert.equal(bot.posture, 'standing');
});

// =====================================================================
// PILLAR 3: BO6/MW3 Killcam + Damage Taken Ledger + Final Killcam
// =====================================================================
test('KillcamSystem Damage Taken Ledger tracks multi-hit damage, headshots, and assists', () => {
  KillcamSystem.clearBuffer();
  KillcamSystem.recordIncomingHit('local_1', {
    nowSec: 10.0, attackerUid: 'bot_b', attackerName: 'tyler_04', damage: 28, headshot: false, weaponId: 'smg', distance: 19.5
  });
  KillcamSystem.recordIncomingHit('local_1', {
    nowSec: 10.4, attackerUid: 'bot_a', attackerName: 'SniperWolf04', damage: 34, headshot: false, weaponId: 'rifle', distance: 26.2
  });
  KillcamSystem.recordIncomingHit('local_1', {
    nowSec: 10.7, attackerUid: 'bot_a', attackerName: 'SniperWolf04', damage: 66, headshot: true, weaponId: 'rifle', distance: 25.8
  });

  const summary = KillcamSystem.getEngagementDamageSummary('local_1', 'bot_a', 10.8);
  assert.equal(summary.totalDamage, 128);
  assert.equal(summary.killerDamage, 100);
  assert.equal(summary.hits, 2);
  assert.equal(summary.headshots, 1);
  assert.equal(summary.bodyHits, 1);
  assert.equal(summary.assists.length, 1);
  assert.equal(summary.assists[0].name, 'tyler_04');
  assert.equal(summary.assists[0].damage, 28);

  KillcamSystem.clearDamageLedger('local_1');
  const afterClear = KillcamSystem.getEngagementDamageSummary('local_1', 'bot_a', 11.0, { damage: 100, headshot: false, weaponId: 'awp', distance: 44 });
  assert.equal(afterClear.hits, 1);
  assert.equal(afterClear.totalDamage, 100);
});

test('KillcamSystem mid-match skip lock and unskippable gold Final Killcam completion', () => {
  KillcamSystem.clearBuffer();
  for (let i = 0; i < 40; i++) {
    const t = 20 + i * 0.05;
    KillcamSystem.recordSnapshot(t, {
      uid: 'local_1', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.62, ads: 0, posture: 'standing', weaponId: 'rifle', camoId: 'factory', alive: true
    }, [
      { uid: 'bot_a', x: 10, y: 0, z: -12, yaw: 0.5, slot: 'rifle', camoId: 'camo_dark_matter', alive: true }
    ]);
  }

  // Mid-match killcam: locked before MIN_SKIP_ELAPSED_SEC, skippable after
  const started = KillcamSystem.startKillcam({
    nowSec: 21.95,
    attackerUid: 'bot_a',
    attackerName: 'SniperWolf04',
    attackerLevel: 48,
    attackerPrestige: 4,
    camoId: 'camo_dark_matter',
    callingCardId: 'dark_matter_apex',
    clanTag: 'FAZE',
    victimUid: 'local_1',
    victimName: 'You',
    weaponId: 'rifle',
    headshot: true,
    distance: 15.6
  });
  assert.equal(started, true);
  assert.equal(KillcamSystem.isActive(), true);
  assert.equal(KillcamSystem.isFinalKillcam(), false);
  assert.equal(KillcamSystem.canSkip(), false);

  // stepDt is clamped at 0.1s per tick, so 3 ticks = 0.3s (< 0.65s), then 5 more = 0.8s (>= 0.65s)
  for (let i = 0; i < 3; i++) KillcamSystem.update(0.1, null, null, 85);
  assert.equal(KillcamSystem.canSkip(), false);
  for (let i = 0; i < 5; i++) KillcamSystem.update(0.1, null, null, 85);
  assert.equal(KillcamSystem.canSkip(), true);
  assert.equal(KillcamSystem.skip(), true);
  assert.equal(KillcamSystem.isActive(), false);

  // Match-ending Final Killcam: unskippable, runs to impact + hold, fires onComplete
  let completed = false;
  const startedFinal = KillcamSystem.startFinalKillcam({
    nowSec: 21.95,
    attackerUid: 'bot_a',
    attackerName: 'SniperWolf04',
    attackerLevel: 48,
    attackerPrestige: 4,
    camoId: 'camo_dark_matter',
    callingCardId: 'dark_matter_apex',
    clanTag: 'FAZE',
    victimUid: 'local_1',
    victimName: 'You',
    weaponId: 'rifle',
    headshot: true,
    distance: 15.6
  }, () => { completed = true; });
  assert.equal(startedFinal, true);
  assert.equal(KillcamSystem.isFinalKillcam(), true);
  assert.equal(KillcamSystem.canSkip(), false);

  // Advance simulation through replay + slow-mo + post-impact hold
  for (let step = 0; step < 120 && !completed; step++) {
    KillcamSystem.update(0.08, null, null, 85);
    if (!completed) {
      assert.equal(KillcamSystem.canSkip(), false, 'Final Killcam must never be skippable');
    }
  }
  assert.equal(completed, true, 'Final Killcam must invoke onComplete callback when finished');
  assert.equal(KillcamSystem.isActive(), false);
  assert.equal(KillcamSystem.isFinalKillcam(), false);
});

// =====================================================================
// PILLAR 4: Classic 2012 BO2 Lobby Chat Overhaul + Zero-Slur Guard
// =====================================================================
test('BotBanterEngine covers all 8 arenas with map callouts and passes 100% zero-slur check', () => {
  for (const arenaId of BotBanterEngine.ARENA_IDS) {
    const zones = BotBanterEngine.MAP_CALLOUT_ZONES[arenaId];
    assert.ok(Array.isArray(zones) && zones.length >= 4, `expected >= 4 landmark callouts for ${arenaId}`);
  }
  const allLines = BotBanterEngine.getAllDialogueLines();
  assert.ok(allLines.length >= 300, `expected expanded BO2 dialogue bank (>=300), got ${allLines.length}`);
  for (const line of allLines) {
    assert.equal(BotBanterEngine.containsSlur(line), false, `slur guardrail failed on line: ${line}`);
  }
});

test('BotBanterEngine generates BO2 reactions for final_killcam, camo_flex, close_match, and new NLU intents', () => {
  BotBanterEngine.clearAllProfiles();
  const roster = [
    { uid: 'b1', name: 'SniperWolf04', kills: 12, deaths: 4, team: 'alpha', alive: true },
    { uid: 'b2', name: 'MicrowaveBurrito', kills: 3, deaths: 11, team: 'bravo', alive: true },
    { uid: 'b3', name: 'tyler_04', kills: 8, deaths: 7, team: 'bravo', alive: true }
  ];
  const state = {
    localUid: 'local_1',
    mapId: 'arena_nuketown',
    mode: 'tdm_5v5',
    phase: 'live',
    players: [
      { uid: 'local_1', name: 'You', kills: 2, deaths: 9, score: 2, isBot: false },
      ...roster.map((b) => ({ ...b, score: b.kills, isBot: true }))
    ]
  };

  // Final Killcam 3-turn lobby roar
  const fk = BotBanterEngine.generateEventReaction({
    type: 'final_killcam',
    killerUid: 'b1',
    killerName: 'SniperWolf04',
    victimUid: 'b2',
    victimName: 'MicrowaveBurrito',
    weapon: 'awp',
    mapId: 'arena_nuketown'
  }, roster, state, makeSeqRng([0.15, 0.25, 0.35, 0.45]));
  assert.ok(fk && fk.primary && fk.primary.text.length > 0);
  assert.ok(fk.followUp && fk.followUp.text.length > 0, 'final_killcam should produce a victim/bystander followUp');
  assert.ok(fk.thirdLine && fk.thirdLine.text.length > 0, 'final_killcam with 3 bots should produce a 3rd lobby roar');

  // Camo flex & close match events
  const cf = BotBanterEngine.generateEventReaction({
    type: 'camo_flex',
    victimUid: 'b2',
    victimName: 'MicrowaveBurrito',
    camoId: 'camo_dark_matter',
    camoName: 'Dark Matter',
    weapon: 'rifle',
    mapId: 'arena_nuketown'
  }, roster, state, makeSeqRng([0.2, 0.4]));
  assert.ok(cf && cf.primary && cf.primary.text.length > 0);

  const cm = BotBanterEngine.generateEventReaction({
    type: 'close_match',
    alphaScore: 27,
    bravoScore: 28,
    mode: 'tdm_5v5',
    mapId: 'arena_nuketown'
  }, roster, state, makeSeqRng([0.3, 0.5]));
  assert.ok(cm && cm.primary && cm.primary.text.length > 0);

  // New BO2 NLU intents
  assert.equal(BotBanterEngine.analyzePlayerMessage('bro watch that killcam no way that hit', roster, state).intent, 'killcam_salt');
  assert.equal(BotBanterEngine.analyzePlayerMessage('nice dark matter camo bro touch grass', roster, state).intent, 'camo_talk');
  assert.equal(BotBanterEngine.analyzePlayerMessage('yo mute your kinect mic and smoke detector', roster, state).intent, 'mic_banter');

  const kcReply = BotBanterEngine.generatePlayerReply('watch that killcam bullshit', 'You', roster, state, makeSeqRng([0.1, 0.2, 0.3]));
  assert.ok(kcReply && kcReply.primary && kcReply.primary.text.length > 0);
  assert.equal(kcReply.analysis.intent, 'killcam_salt');

  const micReply = BotBanterEngine.generatePlayerReply('change your smoke detector battery bro', 'You', roster, state, makeSeqRng([0.1, 0.2, 0.3]));
  assert.ok(micReply && micReply.primary && micReply.primary.text.length > 0);
  assert.equal(micReply.analysis.intent, 'mic_banter');
});

test('KillcamSystem renders 1P articulated hands rig + direct THREE.Group weapon/knife models with camo & lethal fallback', () => {
  class MockVec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
    divideScalar(s) { this.x /= s; this.y /= s; this.z /= s; return this; }
    lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  }
  class MockObj {
    constructor() {
      this.children = [];
      this.parent = null;
      this.position = new MockVec3();
      this.rotation = { x: 0, y: 0, z: 0, order: 'XYZ', set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.quaternion = { x: 0, y: 0, z: 0, w: 1, copy() { return this; } };
      this.scale = { x: 1, y: 1, z: 1, setScalar(s) { this.x = s; this.y = s; this.z = s; } };
      this.visible = true;
      this.userData = {};
    }
    add(child) { child.parent = this; this.children.push(child); return this; }
    remove(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) this.children.splice(idx, 1);
      child.parent = null;
      return this;
    }
    updateMatrixWorld() {}
    localToWorld(v) { return v; }
    worldToLocal(v) { return v; }
    lookAt() {}
  }
  class MockCamera extends MockObj {
    constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; }
    updateProjectionMatrix() {}
  }
  class MockLight extends MockObj {
    constructor(c, intensity = 1) { super(); this.color = c; this.intensity = intensity; }
  }

  const prevTHREE = globalThis.THREE;
  const prevVI = globalThis.VelocityInternal;
  const prevKS = globalThis.KnivesSystem;

  let builtWeaponItem = null;
  let builtKnifeCount = 0;
  let socketAppliedCount = 0;
  let supportLockedCount = 0;
  let gloveAppliedCount = 0;
  let renderCalls = 0;
  let clearDepthCalls = 0;

  try {
    globalThis.THREE = {
      Vector3: MockVec3,
      Scene: MockObj,
      Group: MockObj,
      Mesh: MockObj,
      PerspectiveCamera: MockCamera,
      HemisphereLight: MockLight,
      DirectionalLight: MockLight,
      PointLight: MockLight,
      OctahedronGeometry: class {},
      MeshBasicMaterial: class {}
    };
    globalThis.KnivesSystem = {
      WEAPON_TYPES: { rifle: {}, smg: {}, awp: {} },
      sanitizeWeaponItem(raw) {
        return {
          weaponType: raw.weaponType || 'rifle',
          skinId: raw.skinId || 'factory_slate',
          floatValue: raw.floatValue || 0.05,
          patternSeed: raw.patternSeed || 1
        };
      },
      sanitizeGloveItem(raw) {
        return { gloveType: (raw && raw.gloveType) || 'standard', skinId: (raw && raw.skinId) || 'tactical_slate', patternSeed: 12 };
      },
      createStarterKnife() { return { knifeType: 'karambit', skinId: 'factory_slate' }; },
      sanitizeKnifeItem(raw) { return { knifeType: (raw && raw.knifeType) || 'karambit', skinId: 'factory_slate' }; }
    };
    globalThis.VelocityInternal = {
      RIGHT_HAND_GRIP_ROLL: -1.42,
      buildHandsRig() {
        const rootRig = new MockObj();
        const rightHandPivot = new MockObj();
        const leftHandPivot = new MockObj();
        const knifeSocket = new MockObj();
        rightHandPivot.add(knifeSocket);
        rootRig.add(rightHandPivot);
        rootRig.add(leftHandPivot);
        return {
          rootRig,
          rightHandPivot,
          rightHand: new MockObj(),
          leftHandPivot,
          leftHand: new MockObj(),
          knifeSocket,
          setHandPose() {},
          applyGlove() { gloveAppliedCount += 1; }
        };
      },
      // Returns a THREE.Group DIRECTLY (matching real firearmModels.js), NOT { group }!
      buildWeaponModel(item) {
        builtWeaponItem = item;
        const g = new MockObj();
        g.userData.opticEyePoint = new MockVec3(0, 0.06, -0.1);
        g.userData.muzzleFlash = new MockObj();
        return g;
      },
      buildKnifeModel() {
        builtKnifeCount += 1;
        return new MockObj();
      },
      applyWeaponSocketTransform() { socketAppliedCount += 1; },
      applyWeaponMechanicalParts() {},
      lockSupportHandToWeapon() { supportLockedCount += 1; },
      applyContactGripSocket() {},
      createAnimOut() { return { rx: 0, ry: 0, rz: 0, rRotX: 0, rRotY: 0, rRotZ: 0, lx: 0, ly: 0, lz: 0, lRotX: 0, lRotY: 0, lRotZ: 0, kPosX: 0, kPosY: 0, kPosZ: 0, kRotX: 0, kRotY: 0, kRotZ: 0, rPose: {}, lPose: {} }; },
      evaluateViewmodelChoreography() {},
      disposeGroupResources() {}
    };

    const mockRenderer = {
      autoClear: true,
      clearDepth() { clearDepthCalls += 1; },
      render() { renderCalls += 1; }
    };

    KillcamSystem.clearBuffer();
    KillcamSystem.recordSnapshot(50.0, {
      uid: 'local_1', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.62, ads: 0, posture: 'standing', weaponId: 'rifle', camoId: 'factory', alive: true
    }, [
      { uid: 'bot_a', x: 8, y: 0, z: -10, yaw: 0.4, slot: 'smg', camoId: 'camo_dark_matter', alive: true }
    ]);

    // 1) Final killcam with firearm + Dark Matter camo
    KillcamSystem.startFinalKillcam({
      nowSec: 50.5,
      attackerUid: 'bot_a',
      attackerName: 'SniperWolf04',
      attackerLevel: 48,
      attackerPrestige: 4,
      camoId: 'camo_dark_matter',
      victimUid: 'local_1',
      victimName: 'You',
      weaponId: 'rifle',
      headshot: true
    });
    assert.equal(KillcamSystem.renderKillerViewmodel(mockRenderer), true, 'firearm killcam viewmodel must build & render');
    const dbgGun = KillcamSystem.getDebugState();
    assert.equal(dbgGun.hasKillerViewmodel, true, 'killer 3D weapon mesh must be mounted');
    assert.equal(dbgGun.hasKillerHands, true, 'killer 3D articulated hands rig must be mounted');
    assert.equal(builtWeaponItem.weaponType, 'rifle');
    assert.equal(builtWeaponItem.skinId, 'camo_dark_matter', 'killer camo must map to skinId');
    assert.ok(gloveAppliedCount >= 1, 'killer gloves must be applied');
    assert.ok(socketAppliedCount >= 1, 'weapon socket transform must align gun into hand');
    assert.ok(supportLockedCount >= 1, 'left support hand IK must lock onto weapon');
    assert.equal(renderCalls, 1);
    assert.equal(clearDepthCalls, 1);

    // 2) Knife killcam renders 3D knife + hands
    KillcamSystem.stop();
    KillcamSystem.startFinalKillcam({
      nowSec: 50.5,
      attackerUid: 'bot_a',
      attackerName: 'SniperWolf04',
      victimUid: 'local_1',
      victimName: 'You',
      weaponId: 'knife'
    });
    assert.equal(KillcamSystem.renderKillerViewmodel(mockRenderer), true, 'knife killcam viewmodel must build & render');
    assert.equal(builtKnifeCount, 1);

    // 3) Lethal frag kill falls back to killer's recorded held weapon ('smg') so hands & gun still render
    KillcamSystem.stop();
    KillcamSystem.startFinalKillcam({
      nowSec: 50.5,
      attackerUid: 'bot_a',
      attackerName: 'SniperWolf04',
      camoId: 'camo_dark_matter',
      victimUid: 'local_1',
      victimName: 'You',
      weaponId: 'frag'
    });
    assert.equal(KillcamSystem.renderKillerViewmodel(mockRenderer), true, 'lethal killcam must still render killer held gun + hands');
    assert.equal(builtWeaponItem.weaponType, 'smg', 'lethal kill should resolve killer held weapon from snapshot');
    KillcamSystem.stop();
  } finally {
    globalThis.THREE = prevTHREE;
    globalThis.VelocityInternal = prevVI;
    globalThis.KnivesSystem = prevKS;
  }
});
