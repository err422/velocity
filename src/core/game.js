

const _gpuInfo = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return { software: true, lowEnd: true, gpu: 'no-webgl2' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
    const cores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 4) : 4;
    const isChromebook = /\bCrOS\b/i.test(ua);
    const isDiscreteOrFast = /RTX|GTX|Radeon\s*RX|Apple\s*M[1-9]|Quadro|Arc\s*A\d/i.test(gpu);
    const isIntegratedSlow = /Mali|PowerVR|Adreno\s*[45]\d\d|Adreno\s*61\d|Intel.*(HD\s*Graphics|UHD\s*Graphics\s*60\d|Celeron|Atom|Gemini|Jasper|Alder\s*Lake-N)/i.test(gpu);
    const lowEnd = software || isChromebook || (!isDiscreteOrFast && (isIntegratedSlow || cores <= 4));
    return { software, lowEnd, gpu, isChromebook };
  } catch (_) {
    return { software: false, lowEnd: false, gpu: '', isChromebook: false };
  }
})();
const isSoftwareGl = _gpuInfo.software;
const isLowEndGpu = _gpuInfo.lowEnd;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080f19);
scene.fog = new THREE.FogExp2(0x080f19, 0.0038);
const camera = new THREE.PerspectiveCamera(85, innerWidth/innerHeight, 0.25, 950);
const renderer = new THREE.WebGLRenderer({
  antialias: !isSoftwareGl && !isLowEndGpu,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(isSoftwareGl ? 1 : (isLowEndGpu ? Math.min(devicePixelRatio, 0.75) : Math.min(devicePixelRatio, 1.0)));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = !isSoftwareGl && !isLowEndGpu;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = isLowEndGpu ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
document.body.appendChild(renderer.domElement);

const GRAPHICS_PROFILES = Object.freeze({
  low: Object.freeze({
    id: 'low',
    label: 'PERFORMANCE (LOW)',
    maxDpr: 0.75,
    shadows: false,
    shadowInterval: 0.5,
    shadowSnap: 8,
    dynamicLights: false,
    far: 780,
    maxAnisotropy: 1,
    useLambert: true
  }),
  medium: Object.freeze({
    id: 'medium',
    label: 'BALANCED (MEDIUM)',
    maxDpr: 1.0,
    shadows: true,
    shadowInterval: 0.25,
    shadowSnap: 6,
    dynamicLights: true,
    far: 850,
    maxAnisotropy: 4,
    useLambert: false
  }),
  high: Object.freeze({
    id: 'high',
    label: 'HIGH',
    maxDpr: 1.5,
    shadows: true,
    shadowInterval: 0.12,
    shadowSnap: 3,
    dynamicLights: true,
    far: 950,
    maxAnisotropy: 8,
    useLambert: false
  })
});

function resolveGraphicsPreset(rawPreset) {
  const p = typeof rawPreset === 'string' ? rawPreset.toLowerCase() : 'auto';
  if (p === 'low' || p === 'medium' || p === 'high') return p;
  return (isSoftwareGl || isLowEndGpu) ? 'low' : 'medium';
}

window.__velocityGfxProfile = {
  preset: 'auto',
  resolved: resolveGraphicsPreset('auto'),
  isSoftwareGl,
  isLowEndGpu,
  isChromebook: !!_gpuInfo.isChromebook,
  ...GRAPHICS_PROFILES[resolveGraphicsPreset('auto')]
};

function applyGraphicsSettings(settings, targetGroup) {
  const preset = (settings && settings.graphicsQuality) || 'auto';
  const resolved = resolveGraphicsPreset(preset);
  const prof = GRAPHICS_PROFILES[resolved] || GRAPHICS_PROFILES.medium;
  const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const effDpr = isSoftwareGl ? 1 : Math.min(dpr, prof.maxDpr);
  renderer.setPixelRatio(effDpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = resolved === 'low' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  const enableShadows = !isSoftwareGl && prof.shadows;
  renderer.shadowMap.enabled = enableShadows;
  if (typeof sun !== 'undefined' && sun) sun.castShadow = enableShadows;
  if (enableShadows) renderer.shadowMap.needsUpdate = true;
  if (camera.far !== prof.far) {
    camera.far = prof.far;
    camera.updateProjectionMatrix();
  }
  const grp = targetGroup || (typeof levelGroup !== 'undefined' ? levelGroup : null);
  if (grp && typeof grp.traverse === 'function') {
    grp.traverse((obj) => {
      if (obj && (obj.isSpotLight || obj.isPointLight)) {
        obj.visible = !!prof.dynamicLights;
      }
    });
  }
  window.__velocityGfxProfile = {
    preset,
    resolved,
    isSoftwareGl,
    isLowEndGpu,
    isChromebook: !!_gpuInfo.isChromebook,
    ...prof
  };
  return window.__velocityGfxProfile;
}
window.applyGraphicsSettings = applyGraphicsSettings;

const hemiLight = new THREE.HemisphereLight(0x9bdcff,0x2a3646,1.45);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xc5eaff,2.1);
sun.position.set(-75,130,60); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-78; sun.shadow.camera.right=78;
sun.shadow.camera.top=78; sun.shadow.camera.bottom=-78;
sun.shadow.camera.near=10; sun.shadow.camera.far=260;
sun.shadow.bias=-0.0005; sun.shadow.normalBias=0.035;
scene.add(sun);scene.add(sun.target);
const fillLight = new THREE.DirectionalLight(0xa8c8e8,0.68);
fillLight.position.set(75,60,-65);
scene.add(fillLight);
const cyan = new THREE.MeshStandardMaterial({color:0x27c9e8,emissive:0x08758e,emissiveIntensity:1.1,roughness:.35,metalness:.25});
const orange = new THREE.MeshStandardMaterial({color:0xff914d,emissive:0x9b3c12,emissiveIntensity:.85,roughness:.4});
const dark = new THREE.MeshStandardMaterial({color:0x182634,roughness:.82,metalness:.35});
const concrete = new THREE.MeshStandardMaterial({color:0x354656,roughness:.9});
const floorMat = new THREE.MeshStandardMaterial({color:0x111c28,roughness:.94});
const surfUnderMat = new THREE.MeshStandardMaterial({color:0x0f1a26,roughness:.88,metalness:.3});

function buildProceduralSurfTexture(opts){
  const o = opts || {};
  const size = (isSoftwareGl || isLowEndGpu) ? 256 : 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 512;

  const bg = ctx.createLinearGradient(0, 0, size, 0);
  bg.addColorStop(0, o.bg0 || '#132231');
  bg.addColorStop(0.5, o.bg1 || '#1a2e42');
  bg.addColorStop(1, o.bg2 || '#12202e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle surface grain / sandstone / frost streaks
  if (o.grain) {
    ctx.fillStyle = o.grain;
    for (let i = 0; i < 42; i++) {
      const y = ((i * 73) % 512) * s;
      const h = (4 + (i % 9) * 2) * s;
      ctx.fillRect(0, y, size, h);
    }
  }

  // Structural panel grid
  ctx.strokeStyle = o.grid || 'rgba(101, 231, 255, 0.14)';
  ctx.lineWidth = Math.max(1, 2 * s);
  const step = 64 * s;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }

  // Directional flow chevrons (+y on canvas = +Z forward along ramp)
  ctx.strokeStyle = o.chevron || 'rgba(101, 231, 255, 0.42)';
  ctx.lineWidth = Math.max(2, 7 * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let row = 0; row < 4; row++) {
    const cy = (row * 128 + 46) * s;
    for (let col = 0; col < 2; col++) {
      const cx = (col * 256 + 128) * s;
      ctx.beginPath();
      ctx.moveTo(cx - 56 * s, cy - 18 * s);
      ctx.lineTo(cx, cy + 28 * s);
      ctx.lineTo(cx + 56 * s, cy - 18 * s);
      ctx.stroke();
    }
  }

  // Edge speed rails
  ctx.fillStyle = o.rail || 'rgba(101, 231, 255, 0.24)';
  const railW = Math.max(2, 9 * s);
  ctx.fillRect(0, 0, railW, size);
  ctx.fillRect(size - railW, 0, railW, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(isLowEndGpu ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const surfTexture = buildProceduralSurfTexture();
const surfMat = new THREE.MeshStandardMaterial({
  map: surfTexture,
  color: 0xdff6ff,
  roughness: 0.42,
  metalness: 0.25
});

const SURF_THEME_SPECS = {
  slate: {
    name: 'Skyline Slate',
    bgHex: 0x080f19,
    fogDensity: 0.0034,
    hemiSky: 0x9bdcff,
    hemiGround: 0x18202b,
    hemiInt: 1.35,
    sunColor: 0xc5eaff,
    sunInt: 2.1,
    rampTex: { bg0:'#132231', bg1:'#1a2e42', bg2:'#12202e', grid:'rgba(101,231,255,0.14)', chevron:'rgba(101,231,255,0.42)', rail:'rgba(101,231,255,0.24)' },
    rampColor: 0xdff6ff, rampRough: 0.42, rampMetal: 0.25, rampOpacity: 1,
    deckColor: 0x354656, darkColor: 0x182634, underColor: 0x0f1a26,
    accentHex: 0x27c9e8, accentEmissive: 0x08758e, lipHex: 0xff914d, lipEmissive: 0x9b3c12
  },
  sandstone: {
    name: 'Utopia Sandstone',
    bgHex: 0x3b2c2a,
    fogDensity: 0.0014,
    hemiSky: 0xffe6c2,
    hemiGround: 0x73523b,
    hemiInt: 1.75,
    sunColor: 0xffe8c4,
    sunInt: 2.45,
    rampTex: { bg0:'#7a573d', bg1:'#966c4b', bg2:'#704f37', grain:'rgba(255,222,175,0.06)', grid:'rgba(255,214,158,0.18)', chevron:'rgba(255,180,84,0.52)', rail:'rgba(255,168,76,0.34)' },
    rampColor: 0xfff0dc, rampRough: 0.62, rampMetal: 0.08, rampOpacity: 1,
    deckColor: 0x9b7c5e, darkColor: 0x523b2d, underColor: 0x3a281e,
    accentHex: 0xffb35c, accentEmissive: 0x8f4510, lipHex: 0x4be3ff, lipEmissive: 0x0a6c82
  },
  kitsune: {
    name: 'Kitsune Neon Obsidian',
    bgHex: 0x0f1428,
    fogDensity: 0.0016,
    hemiSky: 0xaad2ff,
    hemiGround: 0x463259,
    hemiInt: 1.95,
    sunColor: 0xe6f0ff,
    sunInt: 2.4,
    rampTex: { bg0:'#1a2036', bg1:'#252e4d', bg2:'#171c30', grid:'rgba(255,72,140,0.28)', chevron:'rgba(88,246,255,0.72)', rail:'rgba(255,74,142,0.68)' },
    rampColor: 0xf0f7ff, rampRough: 0.28, rampMetal: 0.36, rampOpacity: 1,
    deckColor: 0x364261, darkColor: 0x202940, underColor: 0x161c30,
    accentHex: 0xff4788, accentEmissive: 0xd11b5d, lipHex: 0x52f4ff, lipEmissive: 0x1096b5
  },
  boreas: {
    name: 'Boreas Glacial Glass',
    bgHex: 0x1c3147,
    fogDensity: 0.0015,
    hemiSky: 0xe6f7ff,
    hemiGround: 0x466078,
    hemiInt: 1.85,
    sunColor: 0xf4fbff,
    sunInt: 2.45,
    rampTex: { bg0:'#4e86a0', bg1:'#7cc1dc', bg2:'#477d96', grain:'rgba(255,255,255,0.09)', grid:'rgba(224,250,255,0.32)', chevron:'rgba(255,255,255,0.66)', rail:'rgba(154,244,255,0.56)' },
    rampColor: 0xe2f9ff, rampRough: 0.16, rampMetal: 0.18, rampOpacity: 0.86,
    deckColor: 0x6f8599, darkColor: 0x293d50, underColor: 0x1e2f40,
    accentHex: 0x7ef2ff, accentEmissive: 0x1f8fa8, lipHex: 0xffad60, lipEmissive: 0x994214
  },
  prism: {
    name: 'Prism Crystalline Vault',
    bgHex: 0x15102b,
    fogDensity: 0.0014,
    hemiSky: 0xd8cbff,
    hemiGround: 0x433369,
    hemiInt: 1.8,
    sunColor: 0xf0e8ff,
    sunInt: 2.35,
    rampTex: { bg0:'#2f2356', bg1:'#48367c', bg2:'#2a204d', grain:'rgba(235,212,255,0.07)', grid:'rgba(196,158,255,0.28)', chevron:'rgba(255,218,122,0.62)', rail:'rgba(180,140,255,0.54)' },
    rampColor: 0xf4ecff, rampRough: 0.22, rampMetal: 0.34, rampOpacity: 0.9,
    deckColor: 0x463b6e, darkColor: 0x261e45, underColor: 0x1c1636,
    accentHex: 0xc290ff, accentEmissive: 0x6f32cc, lipHex: 0xffcf66, lipEmissive: 0xb07110
  },
  abyssal: {
    name: 'Abyssal Eventide',
    bgHex: 0x090817,
    fogDensity: 0.0022,
    hemiSky: 0xc4b6ff,
    hemiGround: 0x17132e,
    hemiInt: 1.8,
    sunColor: 0xd9d0ff,
    sunInt: 2.25,
    rampTex: { bg0:'#19152d', bg1:'#282047', bg2:'#141126', grain:'rgba(176,150,255,0.08)', grid:'rgba(176,150,255,0.3)', chevron:'rgba(104,244,255,0.75)', rail:'rgba(205,145,255,0.72)' },
    rampColor: 0xf0eaff, rampRough: 0.24, rampMetal: 0.42, rampOpacity: 1,
    deckColor: 0x302a49, darkColor: 0x17142b, underColor: 0x100d20,
    accentHex: 0xb18cff, accentEmissive: 0x6334c9, lipHex: 0x5df4ff, lipEmissive: 0x0b93a8
  },
  void: {
    name: 'Sinsane Obsidian Ember',
    bgHex: 0x181018,
    fogDensity: 0.0025,
    hemiSky: 0xffb894,
    hemiGround: 0x2c171f,
    hemiInt: 1.75,
    sunColor: 0xffd6b5,
    sunInt: 2.4,
    rampTex: { bg0:'#2b2026', bg1:'#3e2c34', bg2:'#251b21', grain:'rgba(255,126,82,0.07)', grid:'rgba(255,132,84,0.28)', chevron:'rgba(255,168,82,0.68)', rail:'rgba(255,98,66,0.58)' },
    rampColor: 0xfff1eb, rampRough: 0.32, rampMetal: 0.38, rampOpacity: 1,
    deckColor: 0x423038, darkColor: 0x241920, underColor: 0x1a1217,
    accentHex: 0xff7547, accentEmissive: 0xc93010, lipHex: 0x62ebff, lipEmissive: 0x1289a8
  },
  industrial: {
    name: 'Cargo Warehouse Amber',
    bgHex: 0x1b2634,
    fogDensity: 0.0018,
    hemiSky: 0xd0e2f0,
    hemiGround: 0x4f4438,
    hemiInt: 1.85,
    sunColor: 0xffdca8,
    sunInt: 2.45,
    rampTex: { bg0:'#26313d', bg1:'#334150', bg2:'#202933', grain:'rgba(255,186,105,0.06)', grid:'rgba(255,176,82,0.20)', chevron:'rgba(255,168,66,0.56)', rail:'rgba(76,224,255,0.44)' },
    rampColor: 0xf4f7fa, rampRough: 0.56, rampMetal: 0.34, rampOpacity: 1,
    deckColor: 0x566678, darkColor: 0x273340, underColor: 0x1c2530,
    accentHex: 0xffa640, accentEmissive: 0xa8530d, lipHex: 0x4ae6ff, lipEmissive: 0x0b7b94
  },
  sunset: {
    name: 'Redrock Sunset Gorge',
    bgHex: 0x3f241e,
    fogDensity: 0.0013,
    hemiSky: 0xffd5a8,
    hemiGround: 0x784330,
    hemiInt: 1.85,
    sunColor: 0xffc98c,
    sunInt: 2.6,
    rampTex: { bg0:'#8f4d34', bg1:'#ad6142', bg2:'#7f422c', grain:'rgba(255,214,165,0.09)', grid:'rgba(255,204,142,0.20)', chevron:'rgba(255,198,108,0.58)', rail:'rgba(82,236,255,0.48)' },
    rampColor: 0xfff2e4, rampRough: 0.66, rampMetal: 0.08, rampOpacity: 1,
    deckColor: 0xa66546, darkColor: 0x573125, underColor: 0x3e2119,
    accentHex: 0xff9a44, accentEmissive: 0x9e3f0e, lipHex: 0x4eeeff, lipEmissive: 0x0b7b94
  },
  nuketown: {
    name: 'Nevada Suburban Daylight',
    bgHex: 0x9ec8ea,
    fogDensity: 0.0011,
    hemiSky: 0xdcf0ff,
    hemiGround: 0xa89476,
    hemiInt: 1.35,
    sunColor: 0xfff3d9,
    sunInt: 2.25,
    rampTex: { bg0:'#7a8b99', bg1:'#8e9fab', bg2:'#6f7f8c', grain:'rgba(255,255,255,0.06)', grid:'rgba(255,255,255,0.12)', chevron:'rgba(240,192,90,0.45)', rail:'rgba(240,192,90,0.4)' },
    rampColor: 0xe6e0d2, rampRough: 0.84, rampMetal: 0.06, rampOpacity: 1,
    deckColor: 0xc2bcb0, darkColor: 0x49545e, underColor: 0x39434d,
    accentHex: 0x3a9488, accentEmissive: 0x164a44, lipHex: 0xe6a63e, lipEmissive: 0x6b450f
  },
  rust: {
    name: 'Urzikstan Desert Refinery',
    bgHex: 0xd9c29e,
    fogDensity: 0.0014,
    hemiSky: 0xfaebd2,
    hemiGround: 0x9e7d58,
    hemiInt: 1.35,
    sunColor: 0xffe4b8,
    sunInt: 2.3,
    rampTex: { bg0:'#9e805e', bg1:'#b2936f', bg2:'#8d7050', grain:'rgba(255,235,205,0.07)', grid:'rgba(60,45,30,0.15)', chevron:'rgba(218,120,56,0.45)', rail:'rgba(218,120,56,0.4)' },
    rampColor: 0xdcc7a8, rampRough: 0.86, rampMetal: 0.12, rampOpacity: 1,
    deckColor: 0xbfa37d, darkColor: 0x4f4338, underColor: 0x3b322a,
    accentHex: 0xc9523b, accentEmissive: 0x5c2015, lipHex: 0xdc9a42, lipEmissive: 0x694212
  },
  mirage: {
    name: 'Moonlit Arab Bazaar',
    bgHex: 0x0b1224,
    fogDensity: 0.0020,
    hemiSky: 0x7398d4,
    hemiGround: 0x5c3b24,
    hemiInt: 1.52,
    sunColor: 0xc4dcff,
    sunInt: 1.58,
    rampTex: { bg0:'#7a6956', bg1:'#8e7a64', bg2:'#685847', grain:'rgba(255,222,175,0.06)', grid:'rgba(32,48,74,0.22)', chevron:'rgba(255,190,85,0.55)', rail:'rgba(50,152,186,0.52)' },
    rampColor: 0xd4c0a4, rampRough: 0.88, rampMetal: 0.05, rampOpacity: 1,
    deckColor: 0x9c8870, darkColor: 0x3b332d, underColor: 0x26211e,
    accentHex: 0x2a8fb0, accentEmissive: 0x0e465c, lipHex: 0xffb347, lipEmissive: 0x8a4810
  },
  shoothouse: {
    name: 'Night-Ops Floodlit Killhouse',
    bgHex: 0x0e1828,
    fogDensity: 0.0016,
    hemiSky: 0x82a6d8,
    hemiGround: 0x765c42,
    hemiInt: 1.54,
    sunColor: 0xffe4bc,
    sunInt: 1.62,
    rampTex: { bg0:'#5c554b', bg1:'#6b6358', bg2:'#4d473e', grain:'rgba(255,220,165,0.06)', grid:'rgba(24,32,44,0.22)', chevron:'rgba(242,158,56,0.58)', rail:'rgba(242,158,56,0.52)' },
    rampColor: 0xbfb5a5, rampRough: 0.88, rampMetal: 0.06, rampOpacity: 1,
    deckColor: 0x8e8476, darkColor: 0x333942, underColor: 0x22272e,
    accentHex: 0xf29e38, accentEmissive: 0x7d480e, lipHex: 0x4ca8c4, lipEmissive: 0x18485a
  },
  highrise: {
    name: 'High-Altitude Skyline',
    bgHex: 0x8dbce0,
    fogDensity: 0.00095,
    hemiSky: 0xdcf0ff,
    hemiGround: 0x6f7f90,
    hemiInt: 1.42,
    sunColor: 0xfff7e6,
    sunInt: 2.25,
    rampTex: { bg0:'#7a8794', bg1:'#8c9aa8', bg2:'#6d7985', grain:'rgba(255,255,255,0.05)', grid:'rgba(40,50,65,0.14)', chevron:'rgba(229,169,40,0.48)', rail:'rgba(229,169,40,0.45)' },
    rampColor: 0xd4dce3, rampRough: 0.82, rampMetal: 0.14, rampOpacity: 1,
    deckColor: 0x9aa6b2, darkColor: 0x3b4754, underColor: 0x2c3640,
    accentHex: 0xe5a928, accentEmissive: 0x6e4e0c, lipHex: 0x2d7da8, lipEmissive: 0x10384f
  },
  terminal: {
    name: 'Nighttime Rainstorm Terminal',
    bgHex: 0x162232,
    fogDensity: 0.00215,
    hemiSky: 0x7aa4d1,
    hemiGround: 0x344454,
    hemiInt: 1.24,
    sunColor: 0xb4d6f8,
    sunInt: 1.26,
    rampTex: { bg0:'#3b4652', bg1:'#4a5765', bg2:'#313b45', grain:'rgba(255,255,255,0.05)', grid:'rgba(18,26,34,0.28)', chevron:'rgba(242,193,46,0.58)', rail:'rgba(72,216,240,0.50)' },
    rampColor: 0xb6c4d2, rampRough: 0.56, rampMetal: 0.22, rampOpacity: 1,
    deckColor: 0x5c6875, darkColor: 0x222c36, underColor: 0x161d24,
    accentHex: 0x3ad6f0, accentEmissive: 0x0e5c6e, lipHex: 0xf2b538, lipEmissive: 0x6b470c
  },
  summit: {
    name: 'Alpine Alpenglow Twilight',
    bgHex: 0x2d354f,
    fogDensity: 0.00118,
    hemiSky: 0x7694c4,
    hemiGround: 0x8a584a,
    hemiInt: 1.08,
    sunColor: 0xffb272,
    sunInt: 1.62,
    rampTex: { bg0:'#7a8ea8', bg1:'#9ab0c8', bg2:'#5c6c82', grain:'rgba(255,232,208,0.08)', grid:'rgba(36,48,68,0.16)', chevron:'rgba(232,110,54,0.52)', rail:'rgba(104,196,232,0.48)' },
    rampColor: 0xe6e4ec, rampRough: 0.86, rampMetal: 0.06, rampOpacity: 1,
    deckColor: 0xb8c4d4, darkColor: 0x354050, underColor: 0x242c38,
    accentHex: 0xe0682c, accentEmissive: 0x6e280e, lipHex: 0x4ca6cc, lipEmissive: 0x15445c
  },
  cargo_port: {
    name: 'Stormy Harbor Overcast',
    bgHex: 0x3b4d5e,
    fogDensity: 0.00205,
    hemiSky: 0x95b0c8,
    hemiGround: 0x3a434d,
    hemiInt: 1.24,
    sunColor: 0xcbe0f2,
    sunInt: 1.52,
    rampTex: { bg0:'#566370', bg1:'#667482', bg2:'#485460', grain:'rgba(255,255,255,0.05)', grid:'rgba(25,35,45,0.22)', chevron:'rgba(216,132,48,0.50)', rail:'rgba(38,212,247,0.48)' },
    rampColor: 0xbac4ce, rampRough: 0.68, rampMetal: 0.24, rampOpacity: 1,
    deckColor: 0x677380, darkColor: 0x2c3640, underColor: 0x1e262e,
    accentHex: 0xeb8c2c, accentEmissive: 0x733c0a, lipHex: 0x26d4f7, lipEmissive: 0x0b4c5e
  }
};

const _surfThemeCache = new Map();
function getSurfTheme(themeId, isPreview){
  const key = SURF_THEME_SPECS[themeId] ? themeId : 'slate';
  const cacheKey = isPreview ? ('preview:' + key) : key;
  if (_surfThemeCache.has(cacheKey)) return _surfThemeCache.get(cacheKey);
  const spec = SURF_THEME_SPECS[key];
  const tex = (!isPreview && key === 'slate') ? surfTexture : buildProceduralSurfTexture(spec.rampTex);
  const rampMat = (!isPreview && key === 'slate') ? surfMat : new THREE.MeshStandardMaterial({
    map: tex,
    color: spec.rampColor,
    roughness: spec.rampRough,
    metalness: spec.rampMetal,
    transparent: spec.rampOpacity < 0.99,
    opacity: spec.rampOpacity
  });
  const deckMat = (!isPreview && key === 'slate') ? concrete : new THREE.MeshStandardMaterial({ color: spec.deckColor, roughness: 0.86, metalness: 0.12 });
  const structMat = (!isPreview && key === 'slate') ? dark : new THREE.MeshStandardMaterial({ color: spec.darkColor, roughness: 0.80, metalness: 0.30 });
  const underMat = (!isPreview && key === 'slate') ? surfUnderMat : new THREE.MeshStandardMaterial({ color: spec.underColor, roughness: 0.84, metalness: 0.26 });
  const accentMat = (!isPreview && key === 'slate') ? cyan : new THREE.MeshStandardMaterial({ color: spec.accentHex, emissive: spec.accentEmissive, emissiveIntensity: 1.45, roughness: 0.28, metalness: 0.24 });
  const lipMat = (!isPreview && key === 'slate') ? orange : new THREE.MeshStandardMaterial({ color: spec.lipHex, emissive: spec.lipEmissive, emissiveIntensity: 1.1, roughness: 0.34 });
  const portalMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive: spec.accentEmissive,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.38,
    roughness: 0.15,
    side: THREE.DoubleSide
  });
  const entry = {
    id: key,
    spec,
    mats: { ramp: rampMat, deck: deckMat, dark: structMat, under: underMat, accent: accentMat, lip: lipMat, portal: portalMat }
  };
  _surfThemeCache.set(cacheKey, entry);
  return entry;
}

function applyLevelTheme(themeId, targetScene, targetHemi, targetSun){
  const theme = getSurfTheme(themeId || 'slate');
  const s = theme.spec;
  const sc = targetScene || scene;
  const hl = targetHemi || hemiLight;
  const sl = targetSun || sun;
  sc.background = new THREE.Color(s.bgHex);
  sc.fog = new THREE.FogExp2(s.bgHex, s.fogDensity);
  if (hl) {
    hl.color.setHex(s.hemiSky);
    hl.groundColor.setHex(s.hemiGround);
    hl.intensity = s.hemiInt;
  }
  if (sl) {
    sl.color.setHex(s.sunColor);
    sl.intensity = s.sunInt;
  }
  if (!targetScene && typeof fillLight !== 'undefined' && fillLight) {
    fillLight.color.setHex(s.hemiSky);
    fillLight.intensity = 0.72;
  }
  return theme;
}

const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;

// =====================================================================
// TUNING — every movement number lives here. Units: meters, seconds.
// =====================================================================
const CFG={
  tickRate:120,                      // fixed physics steps per second (deterministic, tunnel-resistant)
  radius:.45, skin:.02,              // capsule radius; contact tolerance used for "touching"
  eyeStand:1.7, eyeLow:.9,           // camera height standing / sliding
  groundSpeed:14, groundAccel:5.2,   // readable PvP ground speed with smooth acceleration ramp
  friction:5.5, stopSpeed:4,         // ground friction; speed floor used by friction (snappy stops)
  airWishCap:2.2, airAccel:11,       // air-strafe: gradual skill-based speed buildup in PvP
  surfMinY:.32,                      // surf slope band: surfMinY <= normal.y < walkableY (~46°..71°)
  surfWishCap:2.6, surfAirAccel:22,  // responsive CS surf ramp control matched to groundSpeed scale
  surfRoll:.085, surfGrace:.14,      // subtle surf bank roll (rad) and short seam/lip grace window
  gravity:26, jumpSpeed:9.5,         // jumpSpeed is added to any upward slope velocity (ramp-jump boost)
  autoHop:true,                      // hold Space to chain hops with no ground friction
  walkableY:.7,                      // surface normal.y >= this is ground; below it you surf
  snapDist:.3,                       // stick-to-ground distance when running down slopes
  slideFriction:.55, slideMinSpeed:4.5, slideAccel:2.6, slideBoost:1.05, slideBoostCooldown:1.1,
  wallMinSpeed:6.5, wallMaxTime:2.5, wallGravityScale:.12, wallMaxFall:4, wallStick:30,
  wallJumpPush:7.2, wallJumpUp:10.0, wallCooldown:.28, wallRoll:.12,
  grapplePullAccel:30, grapplePullSpeed:28, grappleRange:70, grappleGravityScale:.55, grappleRelease:3,
  burstImpulse:8.5, burstMaxSpeed:28, burstCooldown:2.8,
  pvpSoftSpeedCap:34, pvpSoftDragRate:1.2,
  padUp:17, padBoost:1.06,
  fovBase:85, fovPerSpeed:.3, fovMax:20,
  coyote:.1, jumpBuffer:.12, killY:-30
};
const TICK=1/CFG.tickRate;
const H_STAND=[.45,.9,1.35], H_LOW=[.45,.55];   // collision sphere heights above feet

