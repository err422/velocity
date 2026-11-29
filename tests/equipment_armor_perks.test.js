import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadBrowserScripts(relPaths) {
  const ctx = {
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    performance: { now: () => 1000 },
    localStorage: {
      _store: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._store, k) ? this._store[k] : null; },
      setItem(k, v) { this._store[k] = String(v); },
      removeItem(k) { delete this._store[k]; }
    }
  };
  ctx.window = ctx;
  ctx.self = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const rel of relPaths) {
    const abs = path.resolve(process.cwd(), rel);
    const code = fs.readFileSync(abs, 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

test('EquipmentSpecs exposes all 6 Lethals, 4 Tacticals, 9 Perks, 2-Plate Armor & SVG icons', () => {
  const ctx = loadBrowserScripts(['src/weapons/equipment/equipmentSpecs.js']);
  const ES = ctx.EquipmentSpecs;
  assert.ok(ES, 'EquipmentSpecs should be registered on window');

  assert.deepEqual(Array.from(ES.LETHAL_IDS), ['frag', 'semtex', 'throwing_knife', 'c4', 'thermite', 'claymore']);
  assert.deepEqual(Array.from(ES.TACTICAL_IDS), ['stim', 'smoke', 'flashbang', 'stun']);
  assert.equal(ES.PERK_SLOT_IDS.perk1.length, 3);
  assert.equal(ES.PERK_SLOT_IDS.perk2.length, 3);
  assert.equal(ES.PERK_SLOT_IDS.perk3.length, 3);

  assert.equal(ES.ARMOR_SPEC.maxPlates, 2);
  assert.equal(ES.ARMOR_SPEC.plateValue, 50);
  assert.equal(ES.ARMOR_SPEC.maxArmor, 100);
  assert.equal(ES.ARMOR_SPEC.spawnSpares, 2);

  for (const id of ES.LETHAL_IDS) {
    const svg = ES.getLethalIconSvg(id);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Lethal ${id} SVG must be valid`);
  }
  for (const id of ES.TACTICAL_IDS) {
    const svg = ES.getTacticalIconSvg(id);
    assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Tactical ${id} SVG must be valid`);
  }
  for (const slot of ['perk1', 'perk2', 'perk3']) {
    for (const pid of ES.PERK_SLOT_IDS[slot]) {
      const svg = ES.getPerkIconSvg(pid);
      assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Perk ${pid} SVG must be valid`);
    }
  }
  assert.ok(ES.getArmorPlateIconSvg().includes('<svg'));
});

test('EquipmentSystem armor damage split, explosive falloff, and smoke LOS math', () => {
  const ctx = loadBrowserScripts([
    'src/weapons/equipment/equipmentSpecs.js',
    'src/systems/combat/equipmentSystem.js'
  ]);
  const Eq = ctx.EquipmentSystem;
  assert.ok(Eq, 'EquipmentSystem should be registered on window');

  // Armored hit absorbing full bullet into plate 2: computeArmorDamage(rawDamage, currentArmor, currentHp)
  const r1 = Eq.computeArmorDamage(35, 100, 100);
  assert.equal(r1.hitArmor, true);
  assert.equal(r1.armor, 65);
  assert.equal(r1.hp, 100);
  assert.equal(r1.armorCracked, false);

  // Hit cracking all remaining armor and spilling into HP
  const r2 = Eq.computeArmorDamage(65, 40, 100);
  assert.equal(r2.hitArmor, true);
  assert.equal(r2.armor, 0);
  assert.equal(r2.hp, 75);
  assert.equal(r2.armorCracked, true);

  // Unarmored hit deals pure HP damage
  const r3 = Eq.computeArmorDamage(30, 0, 80);
  assert.equal(r3.hitArmor, false);
  assert.equal(r3.armor, 0);
  assert.equal(r3.hp, 50);
  assert.equal(r3.armorCracked, false);

  // Explosive falloff: computeExplosiveFalloff(distance, radius, maxDamage, minRatio)
  assert.equal(Eq.computeExplosiveFalloff(0, 8.5, 145), 145);
  const midDmg = Eq.computeExplosiveFalloff(4.25, 8.5, 145);
  assert.ok(midDmg > 40 && midDmg < 120, `Expected mid-range blast damage, got ${midDmg}`);
  assert.equal(Eq.computeExplosiveFalloff(9.0, 8.5, 145), 0);

  // Smoke sphere ray-segment occlusion: segmentIntersectsSphere(ax, ay, az, bx, by, bz, cx, cy, cz, radius)
  assert.equal(Eq.segmentIntersectsSphere(0, 1, 0, 10, 1, 0, 5, 1, 0, 3.0), true);
  assert.equal(Eq.segmentIntersectsSphere(0, 1, 0, 10, 1, 0, 5, 8, 0, 3.0), false);
});

test('LoadoutsSystem persists Lethal, Tactical & 3 Perks through sanitization and cloud payload', () => {
  const ctx = loadBrowserScripts([
    'src/weapons/melee/knivesData.js',
    'src/weapons/firearms/specs.js',
    'src/weapons/equipment/equipmentSpecs.js'
  ]);
  const LS = ctx.LoadoutsSystem;
  assert.ok(LS, 'LoadoutsSystem should exist');

  let st = LS.createDefaultLoadoutState();
  assert.equal(st.loadouts.length, 5);
  for (const ld of st.loadouts) {
    assert.ok(ld.lethalId, 'Starter loadout should have lethalId');
    assert.ok(ld.tacticalId, 'Starter loadout should have tacticalId');
    assert.ok(Array.isArray(ld.perks) && ld.perks.length === 3, 'Starter loadout should have 3 perks');
  }

  st = LS.setLoadoutLethal(st, 0, 'semtex');
  st = LS.setLoadoutTactical(st, 0, 'flashbang');
  st = LS.setLoadoutPerk(st, 0, 0, 'quick_fix');
  st = LS.setLoadoutPerk(st, 0, 1, 'restock');
  st = LS.setLoadoutPerk(st, 0, 2, 'battle_hardened');

  assert.equal(st.loadouts[0].lethalId, 'semtex');
  assert.equal(st.loadouts[0].tacticalId, 'flashbang');
  assert.deepEqual(Array.from(st.loadouts[0].perks), ['quick_fix', 'restock', 'battle_hardened']);

  // Invalid values sanitize safely back to slot preset defaults (Loadout 1 = Surf Vector: semtex, stim, [double_time, ghost, amped])
  const dirty = JSON.parse(JSON.stringify(st));
  dirty.loadouts[1].lethalId = 'invalid_nuke_bomb';
  dirty.loadouts[1].tacticalId = 'invalid_smoke_99';
  dirty.loadouts[1].perks = ['bad', 'ghost', 'nope'];
  const clean = LS.sanitizeLoadoutState(dirty);
  assert.equal(clean.loadouts[1].lethalId, 'semtex');
  assert.equal(clean.loadouts[1].tacticalId, 'stim');
  assert.equal(clean.loadouts[1].perks[0], 'double_time');
  assert.equal(clean.loadouts[1].perks[1], 'ghost');
  assert.equal(clean.loadouts[1].perks[2], 'amped');

  // Cloud payload preserves lethalId, tacticalId, perks
  const payload = LS.toCloudLoadoutsPayload(st, 'test_uid_123');
  assert.equal(payload.loadouts[0].lethalId, 'semtex');
  assert.equal(payload.loadouts[0].tacticalId, 'flashbang');
  assert.deepEqual(Array.from(payload.loadouts[0].perks), ['quick_fix', 'restock', 'battle_hardened']);
});

test('VelocitySettings default keybinds bind G Lethal, X Tactical, V Plate with zero collisions and legacy Ghost migration', () => {
  const ctx = loadBrowserScripts(['src/systems/progression/settings.js']);
  const VS = ctx.VelocitySettings;
  assert.ok(VS, 'VelocitySettings should exist');

  const defs = VS.DEFAULT_KEYBINDS;
  assert.equal(defs.lethal, 'KeyG');
  assert.equal(defs.tactical, 'KeyX');
  assert.equal(defs.plate, 'KeyV');
  assert.equal(defs.ghost, 'KeyB');

  const vals = Object.values(defs);
  assert.equal(new Set(vals).size, vals.length, 'All default keybinds must be unique');

  // Legacy saved settings where ghost was KeyG and lethal was unset should auto-migrate ghost -> KeyB
  const migrated = VS.sanitizeSettings({
    keybinds: {
      forward: 'KeyW',
      back: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      ghost: 'KeyG'
    }
  });
  assert.equal(migrated.keybinds.lethal, 'KeyG');
  assert.equal(migrated.keybinds.tactical, 'KeyX');
  assert.equal(migrated.keybinds.plate, 'KeyV');
  assert.equal(migrated.keybinds.ghost, 'KeyB');
});

test('index.html SCRIPTS manifest registers all 4 new workbench & equipment modules and every script exists', () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  const m = html.match(/const SCRIPTS = \[([\s\S]*?)\];/);
  assert.ok(m, 'const SCRIPTS array must exist in index.html');
  const scripts = [...m[1].matchAll(/"([^"]+)"/g)].map(x => x[1]);

  for (const required of [
    'src/weapons/equipment/equipmentSpecs.js',
    'src/models/weapons/equipmentModels.js',
    'src/weapons/workbenchPreview.js',
    'src/systems/combat/equipmentSystem.js'
  ]) {
    assert.ok(scripts.includes(required), `SCRIPTS must include ${required}`);
  }
  for (const rel of scripts) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), rel)), `Script must exist on disk: ${rel}`);
  }
});
