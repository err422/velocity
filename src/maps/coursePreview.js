// =====================================================================
// LIVE 3D FLYTHROUGH / ORBIT PREVIEW RENDERER & ROW THUMBNAILS
// Renders each course's real geometry inside the SurfD-style Browser.
// =====================================================================
(function (root) {
  'use strict';

  const thumbCache = new Map();

  // Crisp procedural 16:9 thumbnail for each map row in the left table
  function renderCourseThumbDataUrl(meta) {
    if (!meta) return '';
    if (thumbCache.has(meta.id)) return thumbCache.get(meta.id);
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 72;
    const ctx = c.getContext('2d');

    const palettes = {
      slate:      { sky0: '#0a1624', sky1: '#18324a', ramp: '#28526e', accent: '#65e7ff', lip: '#ff9b55', bg: '#0f2030' },
      sandstone:  { sky0: '#24171c', sky1: '#523428', ramp: '#9c714e', accent: '#ffb35c', lip: '#4be3ff', bg: '#38241d' },
      kitsune:    { sky0: '#070812', sky1: '#16132b', ramp: '#1b2034', accent: '#ff3b7a', lip: '#45f0ff', bg: '#0e1120' },
      boreas:     { sky0: '#1b2f42', sky1: '#496e87', ramp: '#7cc2dc', accent: '#aef6ff', lip: '#ffad60', bg: '#2e485c' },
      prism:      { sky0: '#120d26', sky1: '#2c1e54', ramp: '#4e3985', accent: '#c290ff', lip: '#ffc857', bg: '#1e1538' },
      void:       { sky0: '#0c080e', sky1: '#26141a', ramp: '#362229', accent: '#ff6b3d', lip: '#5ce8ff', bg: '#180f14' },
      industrial: { sky0: '#0d131a', sky1: '#222d38', ramp: '#465463', accent: '#ffa640', lip: '#4ae6ff', bg: '#19212a' },
      sunset:     { sky0: '#2b1414', sky1: '#6e3222', ramp: '#a85a3a', accent: '#ff9a44', lip: '#4eeeff', bg: '#452019' }
    };
    const p = palettes[meta.theme] || palettes.slate;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 72);
    sky.addColorStop(0, p.sky0);
    sky.addColorStop(1, p.sky1);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 128, 72);

    // Subtle atmospheric silhouettes per theme
    ctx.fillStyle = p.bg;
    if (meta.theme === 'boreas') {
      ctx.beginPath();
      ctx.moveTo(0, 72); ctx.lineTo(24, 24); ctx.lineTo(50, 56);
      ctx.lineTo(78, 18); ctx.lineTo(108, 50); ctx.lineTo(128, 30); ctx.lineTo(128, 72);
      ctx.closePath(); ctx.fill();
    } else if (meta.theme === 'sandstone' || meta.theme === 'sunset') {
      ctx.fillRect(6, 26, 28, 46);
      ctx.fillRect(92, 22, 30, 50);
    } else if (meta.theme === 'kitsune' || meta.theme === 'prism') {
      ctx.strokeStyle = p.accent;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(22, 12, 84, 48);
      ctx.strokeRect(36, 20, 56, 32);
      ctx.globalAlpha = 1;
    }

    // Signature geometry icon (spiral vs channel vs wedge vs time-trial)
    const piecesStr = (meta.pieces || []).join(' ').toLowerCase();
    ctx.save();
    if (piecesStr.includes('spiral') || piecesStr.includes('corkscrew')) {
      // Stylized corkscrew helix ribbon
      ctx.strokeStyle = p.ramp;
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const x = 64 + Math.sin(t * Math.PI * 3.1) * (36 - t * 14);
        const y = 12 + t * 52;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (piecesStr.includes('channel') || piecesStr.includes('tube')) {
      // Twin opposing V-channel surf walls
      ctx.fillStyle = p.ramp;
      ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(52, 66); ctx.lineTo(38, 66); ctx.lineTo(0, 22); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(118, 14); ctx.lineTo(76, 66); ctx.lineTo(90, 66); ctx.lineTo(128, 22); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = p.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(52, 66); ctx.moveTo(118, 14); ctx.lineTo(76, 66); ctx.stroke();
    } else if (meta.category === 'timetrial') {
      // Wallrun panels & glowing checkpoint ring
      ctx.fillStyle = p.ramp;
      ctx.fillRect(16, 18, 12, 46);
      ctx.fillRect(100, 18, 12, 46);
      ctx.fillRect(36, 54, 56, 8);
      ctx.strokeStyle = p.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(64, 34, 15, 0, Math.PI * 2); ctx.stroke();
    } else {
      // Classic CS A-frame surf wedge perspective
      ctx.fillStyle = p.ramp;
      ctx.beginPath();
      ctx.moveTo(64, 18); ctx.lineTo(114, 68); ctx.lineTo(14, 68);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.moveTo(64, 18); ctx.lineTo(114, 68); ctx.lineTo(64, 68);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = p.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(64, 16); ctx.lineTo(64, 68); ctx.stroke();
      ctx.strokeStyle = p.lip; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(22, 62); ctx.lineTo(64, 22); ctx.lineTo(106, 62); ctx.stroke();
    }

    // Optional boost ring accent
    if (piecesStr.includes('boost')) {
      ctx.strokeStyle = p.lip;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(94, 24, 9, 12, 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    const url = c.toDataURL('image/png');
    thumbCache.set(meta.id, url);
    return url;
  }

  // Distinct procedural 16:9 architectural emblem thumbnail for each of the 8 PvP Arenas
  function renderArenaThumbDataUrl(meta) {
    if (!meta) return '';
    const key = 'arena:' + meta.id;
    if (thumbCache.has(key)) return thumbCache.get(key);
    const c = document.createElement('canvas');
    c.width = 224;
    c.height = 126;
    const ctx = c.getContext('2d');

    const styles = {
      arena_nuketown:   { sky0: '#2f74c2', sky1: '#a2d2f0', main: '#5c9b8f', dark: '#394652', acc: '#dfb964', lip: '#c9523b' },
      arena_rust:       { sky0: '#7090ad', sky1: '#e0c69e', main: '#b6956a', dark: '#3f362f', acc: '#b83c32', lip: '#e5dfd2' },
      arena_mirage:     { sky0: '#2a72bf', sky1: '#ebd9bd', main: '#d8be98', dark: '#6b5644', acc: '#32739e', lip: '#c7623e' },
      arena_shoothouse: { sky0: '#0a1426', sky1: '#233146', main: '#7a756d', dark: '#242b34', acc: '#f29e38', lip: '#4f614c' },
      arena_highrise:   { sky0: '#245da0', sky1: '#c6ddf0', main: '#9aa6b2', dark: '#33404d', acc: '#e5a928', lip: '#2d7da8' },
      arena_terminal:   { sky0: '#3276bd', sky1: '#dce7f2', main: '#ebeef2', dark: '#465666', acc: '#2e7da8', lip: '#d64f3b' },
      arena_summit:     { sky0: '#162344', sky1: '#f0945e', main: '#d8cfc8', dark: '#354050', acc: '#e0682c', lip: '#68c8e8' },
      arena_cargo:      { sky0: '#326694', sky1: '#cddae4', main: '#7a8996', dark: '#33404c', acc: '#d89336', lip: '#2e6e7e' }
    };
    const s = styles[meta.id] || styles.arena_nuketown;

    const sky = ctx.createLinearGradient(0, 0, 0, 126);
    sky.addColorStop(0, s.sky0);
    sky.addColorStop(1, s.sky1);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 224, 126);

    ctx.save();
    if (meta.id === 'arena_nuketown') {
      // Ground lawn + cul-de-sac + Teal West House + Yellow East House + Diagonal Bus/Truck
      ctx.fillStyle = '#628c4e'; ctx.fillRect(0, 86, 224, 40);
      ctx.fillStyle = '#4b535c'; ctx.fillRect(72, 86, 80, 40);
      ctx.fillStyle = s.main; ctx.fillRect(14, 46, 54, 48); // Teal House
      ctx.fillStyle = s.acc; ctx.fillRect(156, 46, 54, 48); // Yellow House
      ctx.fillStyle = s.dark;
      ctx.fillRect(12, 42, 58, 8); ctx.fillRect(154, 42, 58, 8); // Roofs
      ctx.fillStyle = '#3b7a6c'; ctx.fillRect(78, 72, 34, 18); // Bus
      ctx.fillStyle = '#dcd5c2'; ctx.fillRect(116, 68, 32, 22); // Moving truck
      ctx.fillStyle = s.lip; ctx.fillRect(116, 76, 8, 14);
    } else if (meta.id === 'arena_rust') {
      // Desert oil floor + central 3-tier steel derrick + diagonal ramp + curving pipe
      ctx.fillStyle = '#c4a578'; ctx.fillRect(0, 92, 224, 34);
      ctx.fillStyle = s.dark;
      ctx.fillRect(92, 24, 40, 72); // Central tower lattice
      ctx.fillStyle = s.lip; ctx.fillRect(98, 22, 28, 18); // Red-flame top sign box
      ctx.fillStyle = s.acc; ctx.fillRect(108, 26, 8, 10);
      ctx.strokeStyle = s.main; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(42, 96); ctx.lineTo(94, 52); ctx.stroke(); // Diagonal ramp
      ctx.beginPath(); ctx.moveTo(132, 46); ctx.quadraticCurveTo(176, 48, 198, 92); ctx.stroke(); // Pipe
      ctx.fillStyle = '#a63832'; ctx.fillRect(156, 80, 36, 18); // SE red containers
    } else if (meta.id === 'arena_mirage') {
      // Sunlit Moroccan sandstone arches, Palace & Mid Sniper Window
      ctx.fillStyle = s.main; ctx.fillRect(0, 92, 224, 34);
      ctx.fillStyle = '#e5d3b5'; ctx.fillRect(12, 42, 54, 56); ctx.fillRect(158, 42, 54, 56);
      ctx.fillStyle = '#d4a973'; ctx.fillRect(78, 52, 68, 46);
      ctx.fillStyle = s.dark; ctx.fillRect(98, 62, 28, 16); // Sniper Window
      ctx.fillStyle = s.acc; ctx.fillRect(78, 48, 68, 5);
      ctx.fillStyle = s.lip; ctx.fillRect(14, 38, 50, 5); ctx.fillRect(160, 38, 50, 5);
    } else if (meta.id === 'arena_shoothouse') {
      // Night-Ops floodlit desert killhouse: floodlight cones, 2-story Office twin windows, Junkyard containers & glowing targets
      ctx.fillStyle = '#4e453a'; ctx.fillRect(0, 90, 224, 36);
      // Warm stadium floodlight towers + translucent beam cones
      ctx.fillStyle = 'rgba(255, 212, 132, 0.16)';
      ctx.beginPath(); ctx.moveTo(30, 24); ctx.lineTo(6, 94); ctx.lineTo(68, 94); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(194, 24); ctx.lineTo(156, 94); ctx.lineTo(218, 94); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2d343e'; ctx.fillRect(28, 22, 4, 70); ctx.fillRect(192, 22, 4, 70);
      ctx.fillStyle = '#ffdf9e'; ctx.fillRect(22, 20, 16, 4); ctx.fillRect(186, 20, 16, 4);
      // Angled Junkyard shipping containers & plywood Shanty flank
      ctx.fillStyle = s.lip; ctx.fillRect(14, 62, 46, 32);
      ctx.fillStyle = '#8f5228'; ctx.fillRect(164, 62, 46, 32);
      // 2-Story Killhouse Office with glowing twin sniper windows
      ctx.fillStyle = s.main; ctx.fillRect(74, 38, 76, 56);
      ctx.fillStyle = '#ffcf78'; ctx.fillRect(86, 48, 20, 14); ctx.fillRect(118, 48, 20, 14);
      ctx.fillStyle = '#9c784e'; ctx.fillRect(96, 76, 32, 18); // Center plywood breach arch
      ctx.fillStyle = '#ff6a42'; ctx.fillRect(64, 84, 6, 8); ctx.fillRect(154, 84, 6, 8); // Glowing range targets
    } else if (meta.id === 'arena_highrise') {
      // 6 staggered graybox towers, overhead cyan/yellow grapple crane trusses & lower catch deck
      ctx.fillStyle = '#3b444f'; ctx.fillRect(54, 102, 116, 8); // Lower forgiving catch deck
      ctx.fillStyle = '#f0b429'; ctx.fillRect(54, 102, 116, 2); // Catch deck hazard trim
      // Back flank towers (Amber Loft, Jade Terrace, Ochre Works, Violet Relay)
      ctx.fillStyle = '#c5cdd6';
      ctx.fillRect(52, 34, 28, 74); ctx.fillRect(144, 38, 28, 70);
      ctx.fillStyle = '#d99b26'; ctx.fillRect(52, 34, 28, 4);
      ctx.fillStyle = '#289e82'; ctx.fillRect(144, 38, 28, 4);
      // Spawn towers (Cobalt Spire & Crimson Block) with open swing windows
      ctx.fillStyle = '#d6dde4'; ctx.fillRect(10, 44, 36, 82); ctx.fillRect(178, 44, 36, 82);
      ctx.fillStyle = '#2f74c0'; ctx.fillRect(10, 44, 36, 5);
      ctx.fillStyle = '#cf4a3c'; ctx.fillRect(178, 44, 36, 5);
      ctx.fillStyle = '#263442';
      ctx.fillRect(16, 56, 24, 12); ctx.fillRect(184, 56, 24, 12); // Open F2 swing windows
      ctx.fillRect(58, 46, 16, 10); ctx.fillRect(150, 50, 16, 10);
      // Central Helipad & Mid Skybridges
      ctx.fillStyle = '#7b8896'; ctx.fillRect(46, 82, 132, 6);
      ctx.fillStyle = '#49535e'; ctx.fillRect(92, 78, 40, 10);
      // Overhead Grapple Crane Boom & Cyan Swing Truss
      ctx.fillStyle = '#26d4f7'; ctx.fillRect(36, 24, 152, 4);
      ctx.fillStyle = '#f2b71d'; ctx.fillRect(62, 18, 104, 5); ctx.fillRect(82, 18, 5, 84);
    } else if (meta.id === 'arena_terminal') {
      // Quarantined Terminal Graybox: Mountain Ring, L-Terminal, Diagonal Crashed Airliner, ATC Tower & Maintenance Hangar
      ctx.fillStyle = '#566574';
      ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(36, 40); ctx.lineTo(76, 90); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(64, 90); ctx.lineTo(116, 32); ctx.lineTo(168, 90); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(148, 90); ctx.lineTo(192, 42); ctx.lineTo(224, 90); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4c5660'; ctx.fillRect(0, 90, 224, 36); // Outdoor tarmac
      // West Playable ATC Tower & Maintenance Hangar
      ctx.fillStyle = '#c49138'; ctx.fillRect(14, 44, 18, 48); // ATC shaft
      ctx.fillStyle = '#2d3742'; ctx.fillRect(10, 36, 26, 10); // ATC 360 cab
      ctx.fillStyle = '#2f6f80'; ctx.fillRect(36, 66, 36, 26); // Open-bay hangar
      // L-Shaped 4-Tier Terminal Building + Roof HVAC
      ctx.fillStyle = '#d8dfe6'; ctx.fillRect(132, 46, 86, 46);
      ctx.fillStyle = '#7a8d9e'; ctx.fillRect(132, 60, 86, 8); // Mezzanine open-frame glass
      ctx.fillStyle = '#63707d'; ctx.fillRect(130, 42, 90, 5); // Walkable roof
      ctx.fillStyle = '#8f9aa6'; ctx.fillRect(148, 35, 16, 7); ctx.fillRect(178, 36, 14, 6); // HVAC
      // Diagonal Crashed Wide-Body Airliner piercing the Terminal Glass!
      ctx.save();
      ctx.translate(106, 72);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-38, -9, 76, 16);
      ctx.fillStyle = '#c44b3d'; ctx.fillRect(-38, -2, 74, 3.5);
      ctx.beginPath(); ctx.moveTo(-36, -9); ctx.lineTo(-46, -28); ctx.lineTo(-24, -9); ctx.closePath(); ctx.fill(); // Tail fin!
      ctx.restore();
      // Amber conveyor speed-boost accent line
      ctx.fillStyle = '#e5a928'; ctx.fillRect(142, 86, 60, 3);
    } else if (meta.id === 'arena_summit') {
      // Split-Sunset Alpenglow Ridge: Twilight North Radar Dish -> Golden Sunset Ski Lodge & Glass Skybridge
      const splitSky = ctx.createLinearGradient(0, 0, 224, 96);
      splitSky.addColorStop(0, '#14203e');
      splitSky.addColorStop(0.52, '#5a4e72');
      splitSky.addColorStop(1, '#f49a5e');
      ctx.fillStyle = splitSky; ctx.fillRect(0, 0, 224, 96);
      // Distant alpine peaks catching alpenglow
      ctx.fillStyle = '#344158';
      ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(44, 24); ctx.lineTo(94, 92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4f556e';
      ctx.beginPath(); ctx.moveTo(124, 92); ctx.lineTo(176, 30); ctx.lineTo(224, 92); ctx.closePath(); ctx.fill();
      // Terraced snow ridge stepping from dusk Tier 3 down to sunlit Tier 1
      ctx.fillStyle = '#a8bcd4'; ctx.fillRect(0, 68, 96, 58);
      ctx.fillStyle = '#e8d8cc'; ctx.fillRect(96, 84, 128, 42);
      // Upper Brutalist Radar Bunker & Playable Parabolic Dish
      ctx.fillStyle = '#475362'; ctx.fillRect(26, 50, 56, 22);
      ctx.strokeStyle = '#e0682c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(54, 34, 16, 0.25 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#ff3828'; ctx.beginPath(); ctx.arc(54, 26, 2.5, 0, Math.PI * 2); ctx.fill();
      // Lower Golden Larch Ski Lodge & Cantilevered Glass Skybridge
      ctx.fillStyle = '#a67648'; ctx.fillRect(118, 66, 68, 28);
      ctx.fillStyle = '#ffca78'; ctx.fillRect(128, 74, 14, 10); ctx.fillRect(160, 74, 14, 10);
      ctx.fillStyle = '#68c8e8'; ctx.fillRect(142, 82, 46, 5);
    } else {
      // Stormy Working Cargo Port: Overcast sky, distant STS cranes, amber dock floodlights, rusty containers & MV Ironclad
      const stormSky = ctx.createLinearGradient(0, 0, 0, 96);
      stormSky.addColorStop(0, '#1a2836');
      stormSky.addColorStop(0.55, '#3b4e61');
      stormSky.addColorStop(1, '#687d8f');
      ctx.fillStyle = stormSky; ctx.fillRect(0, 0, 224, 96);
      // Distant port STS gantry crane silhouettes in marine fog
      ctx.fillStyle = '#2d4559';
      ctx.fillRect(108, 34, 3, 62); ctx.fillRect(98, 30, 32, 3);
      ctx.fillRect(142, 38, 3, 58); ctx.fillRect(132, 34, 28, 3);
      ctx.fillStyle = '#ff4638'; ctx.fillRect(108.5, 28, 2, 2); ctx.fillRect(142.5, 32, 2, 2);
      // Choppy dark stormy harbor water + channel buoy
      ctx.fillStyle = '#15354a'; ctx.fillRect(0, 96, 224, 30);
      ctx.fillStyle = '#2a5670'; ctx.fillRect(96, 104, 18, 2); ctx.fillRect(114, 112, 24, 2);
      // West rain-slicked concrete Shipment dock + warm sodium floodlight mast
      ctx.fillStyle = '#5c6670'; ctx.fillRect(0, 88, 92, 38);
      ctx.fillStyle = '#d9a826'; ctx.fillRect(88, 88, 4, 38); // Hazard quay curb
      ctx.fillStyle = '#222a32'; ctx.fillRect(6, 24, 2.5, 64); // Floodlight mast
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(4, 22, 7, 3); // Amber sodium lamps
      // Weathered rusted Shipment stacked containers on West dock
      ctx.fillStyle = '#993b30'; ctx.fillRect(10, 68, 28, 20);
      ctx.fillStyle = '#276b78'; ctx.fillRect(42, 68, 28, 20);
      ctx.fillStyle = '#b37c29'; ctx.fillRect(22, 50, 34, 18); // Tier-2 mid bridge container
      // Moored MV Ironclad Cargo Freighter: rusted dark hull, 3-tier stacks, lit Bridge Wings & crimson funnel
      ctx.fillStyle = '#283440'; ctx.fillRect(120, 82, 100, 26); // Ship hull
      ctx.fillStyle = '#8a3029'; ctx.fillRect(118, 96, 102, 4); // Oxide waterline stripe
      ctx.fillStyle = '#455360'; ctx.fillRect(120, 78, 100, 5); // Welded steel deck
      ctx.fillStyle = '#276b78'; ctx.fillRect(138, 60, 24, 18);
      ctx.fillStyle = '#993b30'; ctx.fillRect(142, 44, 20, 16);
      ctx.fillStyle = '#b37c29'; ctx.fillRect(146, 32, 16, 12); // 3-tier starboard container stack
      // Towering 4-tier weathered Accommodation Superstructure + lit Wheelhouse + Swept Crimson Funnel
      ctx.fillStyle = '#a82e29'; ctx.fillRect(198, 22, 12, 26); // Crimson smokestack funnel
      ctx.fillStyle = '#222a32'; ctx.fillRect(198, 20, 12, 5); // Exhaust cowl
      ctx.fillStyle = '#c4cdd6'; ctx.fillRect(178, 36, 36, 42); // Accommodation tower
      ctx.fillStyle = '#dde4ec'; ctx.fillRect(168, 40, 48, 5); // Cantilevered Bridge Wings
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(181, 43, 18, 4.5); // Warm glowing Wheelhouse interior!
      ctx.fillStyle = '#ff4638'; ctx.fillRect(168, 38, 2.5, 2.5); // Port red nav light
      ctx.fillStyle = '#3be882'; ctx.fillRect(214, 38, 2.5, 2.5); // Starboard green nav light
      ctx.fillStyle = '#e6531e'; ctx.fillRect(174, 58, 8, 5); // Orange davit lifeboat
      // Overhead Weathered Yellow Gantry Crane & Live Suspended Orange Container
      ctx.fillStyle = '#cfa026';
      ctx.fillRect(74, 24, 6, 64); // Portal leg
      ctx.fillRect(58, 20, 114, 6); // Cantilever boom
      ctx.fillStyle = '#26d4f7'; ctx.fillRect(60, 26, 110, 2.5); // Cyan grapple rail
      ctx.fillStyle = '#222a32'; ctx.fillRect(102, 26, 2, 24); ctx.fillRect(124, 26, 2, 24); // Hoist cables
      ctx.fillStyle = '#d6621e'; ctx.fillRect(96, 50, 34, 18); // Rideable moving container
    }
    ctx.restore();

    const url = c.toDataURL('image/png');
    thumbCache.set(key, url);
    return url;
  }

  // Dedicated Live 3D Flythrough & Orbit Preview Renderer Factory
  function createPreview3DController(defaultMode) {
    let pRenderer = null;
    let pScene = null;
    let pCamera = null;
    let pHemi = null;
    let pSun = null;
    let previewGroup = null;
    let canvasEl = null;

    let active = false;
    let frameId = 0;
    let lastTs = 0;
    let currentCourseId = null;
    let currentMeta = null;
    let mode = defaultMode === 'orbit' ? 'orbit' : 'flythrough'; // 'flythrough' | 'orbit'
    let onModeChangeCb = null;

    // Flythrough spline & orbit state
    let flyCurve = null;
    let flyT = 0;
    let flyDuration = 14;
    let orbitYaw = 0.65;
    let orbitPitch = 0.34;
    let orbitDist = 180;
    let targetYaw = 0.65;
    let targetPitch = 0.34;
    let targetDist = 180;
    let dragging = false;
    let lastPtrX = 0;
    let lastPtrY = 0;

    // Pre-allocated zero-GC scratch vectors
    const _camPos = new THREE.Vector3();
    const _lookAt = new THREE.Vector3();
    const _smoothPos = new THREE.Vector3();
    const _smoothLook = new THREE.Vector3();
    const _orbitCenter = new THREE.Vector3();
    const _box = new THREE.Box3();
    const _size = new THREE.Vector3();

    function disposePreviewGroup() {
      if (!previewGroup) return;
      previewGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        // Only dispose per-gate/unique materials; shared theme materials live in _surfThemeCache
        if (obj.material && obj.material.isMeshBasicMaterial) {
          obj.material.dispose();
        }
      });
      while (previewGroup.children.length > 0) {
        previewGroup.remove(previewGroup.children[0]);
      }
    }

    function ensureInit(canvas) {
      if (pRenderer && canvasEl === canvas) return;
      canvasEl = canvas;
      pRenderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false
      });
      pRenderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      pRenderer.outputColorSpace = THREE.SRGBColorSpace;
      pRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      pRenderer.toneMappingExposure = 1.08;

      pScene = new THREE.Scene();
      pCamera = new THREE.PerspectiveCamera(60, 16 / 9, 0.4, 1200);
      pHemi = new THREE.HemisphereLight(0x9bdcff, 0x18202b, 1.35);
      pScene.add(pHemi);
      pSun = new THREE.DirectionalLight(0xc5eaff, 2.0);
      pSun.position.set(-70, 120, 50);
      pScene.add(pSun);

      previewGroup = new THREE.Group();
      pScene.add(previewGroup);

      // Context loss safety
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        stopLoop();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        if (active && currentMeta) {
          showCourse(canvasEl, currentMeta);
        }
      });

      // Pointer drag switches smoothly to orbit inspection
      canvas.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        if (mode !== 'orbit') setMode('orbit');
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastPtrX;
        const dy = e.clientY - lastPtrY;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
        targetYaw -= dx * 0.008;
        targetPitch = clamp(targetPitch + dy * 0.006, 0.08, 1.28);
      });
      const endDrag = () => { dragging = false; };
      canvas.addEventListener('pointerup', endDrag);
      canvas.addEventListener('pointercancel', endDrag);
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (mode !== 'orbit') setMode('orbit');
        targetDist = clamp(targetDist * (e.deltaY > 0 ? 1.12 : 0.89), 36, 620);
      }, { passive: false });
    }

    function resize() {
      if (!pRenderer || !canvasEl || !pCamera) return;
      const w = Math.max(240, canvasEl.clientWidth || 440);
      const h = Math.max(135, canvasEl.clientHeight || 248);
      pRenderer.setSize(w, h, false);
      pCamera.aspect = w / h;
      pCamera.updateProjectionMatrix();
    }

    function afterDraw(cb) {
      const gl = pRenderer.getContext();
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(() => cb(performance.now()), 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!active) { if (sync) gl.deleteSync(sync); return; }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(() => cb(performance.now()), 90);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function updateCamera(dt, snap) {
      if (!pCamera) return;
      if (mode === 'flythrough' && flyCurve) {
        flyT = (flyT + dt / flyDuration) % 1;
        const aheadT = (flyT + 0.065) % 1;
        flyCurve.getPointAt(flyT, _camPos);
        if (currentMeta && currentMeta.archetype) {
          // For arenas, look inward toward arena center so the combat space stays framed!
          _lookAt.copy(_orbitCenter);
          _lookAt.y = Math.max(2, _orbitCenter.y * 0.55);
        } else {
          flyCurve.getPointAt(aheadT, _lookAt);
          _lookAt.y -= 5.5;
        }
        if (snap) {
          _smoothPos.copy(_camPos);
          _smoothLook.copy(_lookAt);
        } else {
          const alpha = 1 - Math.exp(-5.5 * dt);
          _smoothPos.lerp(_camPos, alpha);
          _smoothLook.lerp(_lookAt, alpha);
        }
        pCamera.position.copy(_smoothPos);
        pCamera.lookAt(_smoothLook);
      } else {
        if (!dragging) targetYaw += dt * 0.16;
        const alpha = snap ? 1 : (1 - Math.exp(-8.5 * dt));
        orbitYaw += (targetYaw - orbitYaw) * alpha;
        orbitPitch += (targetPitch - orbitPitch) * alpha;
        orbitDist += (targetDist - orbitDist) * alpha;
        const cp = Math.cos(orbitPitch);
        pCamera.position.set(
          _orbitCenter.x + Math.sin(orbitYaw) * cp * orbitDist,
          _orbitCenter.y + Math.sin(orbitPitch) * orbitDist,
          _orbitCenter.z + Math.cos(orbitYaw) * cp * orbitDist
        );
        pCamera.lookAt(_orbitCenter);
      }
    }

    function tick(now) {
      if (!active || !pRenderer || !pScene || !pCamera) return;
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      updateCamera(dt, false);
      pRenderer.render(pScene, pCamera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        frameId = 0;
      }
    }

    function showCourse(canvas, meta) {
      if (!canvas || !meta || typeof meta.build !== 'function') return;
      ensureInit(canvas);
      resize();
      disposePreviewGroup();

      currentCourseId = meta.id;
      currentMeta = meta;
      applyLevelTheme(meta.theme || 'slate', pScene, pHemi, pSun);
      // Soften fog and boost ambient fill slightly in preview so architecture reads crisply
      if (pScene.fog) pScene.fog.density *= 0.52;
      if (pHemi) pHemi.intensity *= 1.18;
      if (pSun) pSun.intensity *= 1.12;

      const built = meta.build({
        group: previewGroup,
        collide: false,
        theme: meta.theme || 'slate',
        isPreview: true
      });

      // Compute bounding box for Orbit mode (for arenas, center cleanly on playable core)
      if (meta.archetype) {
        _orbitCenter.set(0, meta.id === 'arena_rust' ? 11 : 7, 0);
        targetDist = (meta.id === 'arena_nuketown' || meta.id === 'arena_rust') ? 124 : (meta.id === 'arena_shoothouse' ? 148 : 158);
      } else {
        _box.setFromObject(previewGroup);
        if (_box.isEmpty()) {
          _orbitCenter.set(0, 20, 80);
          targetDist = 140;
        } else {
          _box.getCenter(_orbitCenter);
          _box.getSize(_size);
          const radius = Math.max(40, _size.length() * 0.42);
          targetDist = clamp(radius * 1.15, 70, 440);
        }
      }
      orbitDist = targetDist;
      targetYaw = 0.65; orbitYaw = 0.65;
      targetPitch = meta.archetype ? 0.40 : 0.36; orbitPitch = targetPitch;

      const wps = built && Array.isArray(built.previewWaypoints) && built.previewWaypoints.length >= 3
        ? built.previewWaypoints.map(pt => new THREE.Vector3(pt[0], pt[1], pt[2]))
        : [
            new THREE.Vector3(_orbitCenter.x - 40, _orbitCenter.y + 32, _orbitCenter.z - 80),
            new THREE.Vector3(_orbitCenter.x + 40, _orbitCenter.y + 24, _orbitCenter.z),
            new THREE.Vector3(_orbitCenter.x - 30, _orbitCenter.y + 20, _orbitCenter.z + 80),
            new THREE.Vector3(_orbitCenter.x + 30, _orbitCenter.y + 38, _orbitCenter.z)
          ];
      flyCurve = new THREE.CatmullRomCurve3(wps, true, 'catmullrom', 0.45);
      flyT = 0.04;
      flyDuration = meta.archetype ? 18 : Math.max(12, wps.length * 2.8);

      updateCamera(0.016, true);
      pRenderer.render(pScene, pCamera);

      active = true;
      lastTs = performance.now();
      stopLoop();
      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    function setMode(nextMode) {
      mode = nextMode === 'orbit' ? 'orbit' : 'flythrough';
      if (typeof onModeChangeCb === 'function') onModeChangeCb(mode);
    }

    function getMode() { return mode; }

    function setOnModeChange(fn) { onModeChangeCb = fn; }

    function stop() {
      active = false;
      dragging = false;
      stopLoop();
      disposePreviewGroup();
      currentCourseId = null;
      currentMeta = null;
    }

    return {
      showCourse,
      setMode,
      getMode,
      setOnModeChange,
      resize,
      stop
    };
  }

  const CoursePreview3D = createPreview3DController('flythrough');
  const ArenaPreview3D = createPreview3DController('orbit');

  root.CoursePreview3D = CoursePreview3D;
  root.ArenaPreview3D = ArenaPreview3D;
  root.renderCourseThumbDataUrl = renderCourseThumbDataUrl;
  root.renderArenaThumbDataUrl = renderArenaThumbDataUrl;
})(typeof globalThis !== 'undefined' ? globalThis : this);
