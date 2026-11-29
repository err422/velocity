// Stylized Valorant-grade high-readability matte procedural PBR textures,
// per-map sky domes, horizon backdrops, and composite 3-12 part FPS props.
// Zero external asset URLs (100% procedural CanvasTexture + Three.js geometry).
(function (root) {
  'use strict';

  const _matCache = new Map();
  const _texCache = new Map();

  function getTHREE() {
    return root.THREE || (typeof THREE !== 'undefined' ? THREE : null);
  }

  function hasCanvas2D() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  function isSoftGl() {
    return typeof isSoftwareGl !== 'undefined' && Boolean(isSoftwareGl);
  }

  function hexToRgb(hex) {
    const n = typeof hex === 'number' ? hex : parseInt(String(hex).replace('#', ''), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbStr(r, g, b, a) {
    const cr = Math.max(0, Math.min(255, Math.round(r)));
    const cg = Math.max(0, Math.min(255, Math.round(g)));
    const cb = Math.max(0, Math.min(255, Math.round(b)));
    return a == null ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a})`;
  }

  function shiftHex(hex, delta) {
    const c = hexToRgb(hex);
    return rgbStr(c.r + delta, c.g + delta, c.b + delta);
  }

  function seededRng(seed) {
    let s = (seed >>> 0) || 1337;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Build crisp Valorant-style painterly matte CanvasTexture with controlled value contrast
  function buildValorantTexture(pattern, baseHex, accentHex, seed) {
    const T = getTHREE();
    if (!T || !hasCanvas2D()) return null;
    const key = `${pattern}:${baseHex}:${accentHex || 0}:${seed || 1}`;
    if (_texCache.has(key)) return _texCache.get(key);

    const size = isSoftGl() ? 256 : 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    const s = size / 512;
    const rng = seededRng((seed || 1) * 7919 + (baseHex & 0xffff));
    const base = hexToRgb(baseHex);
    const acc = hexToRgb(accentHex != null ? accentHex : baseHex);

    // Base fill
    ctx.fillStyle = rgbStr(base.r, base.g, base.b);
    ctx.fillRect(0, 0, size, size);

    // Pure metric graybox dev-grid textures (1m minor cells + 4m major frame, zero organic noise)
    if (pattern === 'devgrid' || pattern === 'devwallrun') {
      const lum = base.r * 0.299 + base.g * 0.587 + base.b * 0.114;
      const lineSign = lum > 135 ? -1 : 1;
      const cell = 128 * s; // 4 cells across 512px -> 1m per cell when tileSize = 4
      // Subtle 1m checkerboard value shift for clear speed & distance perception
      for (let gy = 0; gy < 4; gy++) {
        for (let gx = 0; gx < 4; gx++) {
          const shift = ((gx + gy) % 2 === 0 ? 5 : -5);
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift);
          ctx.fillRect(gx * cell, gy * cell, cell, cell);
        }
      }
      // 1m minor grid lines
      ctx.strokeStyle = rgbStr(base.r + lineSign * 34, base.g + lineSign * 34, base.b + lineSign * 34, 0.55);
      ctx.lineWidth = Math.max(1.5, 2 * s);
      for (let i = cell; i < size; i += cell) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
      // Subtle 1m center crosshair ticks
      ctx.strokeStyle = rgbStr(base.r + lineSign * 42, base.g + lineSign * 42, base.b + lineSign * 42, 0.35);
      ctx.lineWidth = Math.max(1, 1.5 * s);
      const tick = 8 * s;
      for (let gy = 0; gy < 4; gy++) {
        for (let gx = 0; gx < 4; gx++) {
          const cx = (gx + 0.5) * cell;
          const cy = (gy + 0.5) * cell;
          ctx.beginPath(); ctx.moveTo(cx - tick, cy); ctx.lineTo(cx + tick, cy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, cy - tick); ctx.lineTo(cx, cy + tick); ctx.stroke();
        }
      }
      // 4m major outer border frame
      ctx.strokeStyle = rgbStr(base.r + lineSign * 64, base.g + lineSign * 64, base.b + lineSign * 64, 0.85);
      ctx.lineWidth = Math.max(3, 5 * s);
      ctx.strokeRect(2.5 * s, 2.5 * s, size - 5 * s, size - 5 * s);

      if (pattern === 'devwallrun') {
        // Bold horizontal safety-orange runner stripe & directional chevrons for instant wallrun read
        ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.92);
        ctx.fillRect(0, size * 0.42, size, 32 * s);
        ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.35);
        ctx.fillRect(0, size * 0.36, size, 10 * s);
        ctx.fillRect(0, size * 0.50, size, 10 * s);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = Math.max(3, 6 * s);
        for (let x = 44 * s; x < size; x += 128 * s) {
          ctx.beginPath();
          ctx.moveTo(x - 18 * s, size * 0.42 - 14 * s);
          ctx.lineTo(x + 12 * s, size * 0.452);
          ctx.lineTo(x - 18 * s, size * 0.484 + 14 * s);
          ctx.stroke();
        }
      }
    } else {
      // Subtle painterly value patches (Valorant clean matte warmth/depth without noisy grit)
      const patchCount = pattern === 'glass' ? 6 : 26;
      for (let i = 0; i < patchCount; i++) {
        const x = rng() * size;
        const y = rng() * size;
        const rw = (40 + rng() * 110) * s;
        const rh = (30 + rng() * 90) * s;
        const d = (rng() - 0.5) * 18;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.24);
        ctx.fillRect(x - rw * 0.5, y - rh * 0.5, rw, rh);
      }
    }

    if (pattern === 'concrete' || pattern === 'stucco' || pattern === 'sandstone') {
      // Architectural panel seams
      const step = (pattern === 'sandstone' ? 128 : 128) * s;
      ctx.strokeStyle = rgbStr(base.r - 28, base.g - 28, base.b - 26, pattern === 'stucco' ? 0.22 : 0.42);
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        if (pattern !== 'stucco') {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        }
      }
      // Subtle top-edge highlight bevels for crisp Valorant block read
      ctx.strokeStyle = rgbStr(base.r + 22, base.g + 22, base.b + 20, 0.24);
      ctx.lineWidth = Math.max(1, 1.5 * s);
      for (let i = 0; i < size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i + 2.5 * s); ctx.lineTo(size, i + 2.5 * s); ctx.stroke();
      }
      if (pattern === 'concrete') {
        // Precast tie-rod dimples
        ctx.fillStyle = rgbStr(base.r - 36, base.g - 36, base.b - 34, 0.48);
        for (let y = 32 * s; y < size; y += 128 * s) {
          for (let x = 32 * s; x < size; x += 128 * s) {
            ctx.beginPath(); ctx.arc(x, y, 3.2 * s, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 64 * s, y, 3.2 * s, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      if (pattern === 'sandstone') {
        // Running-bond masonry blocks
        const bh = 64 * s;
        ctx.strokeStyle = rgbStr(base.r - 24, base.g - 26, base.b - 28, 0.32);
        for (let row = 0; row < 8; row++) {
          const y = row * bh;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
          const off = (row % 2) * 64 * s;
          for (let x = off; x < size; x += 128 * s) {
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + bh); ctx.stroke();
          }
        }
      }
    } else if (pattern === 'siding') {
      // Painted 1950s clapboard horizontal siding
      const plankH = 32 * s;
      for (let y = 0; y < size; y += plankH) {
        const g = ctx.createLinearGradient(0, y, 0, y + plankH);
        g.addColorStop(0, shiftHex(baseHex, 10));
        g.addColorStop(0.82, shiftHex(baseHex, -4));
        g.addColorStop(1, shiftHex(baseHex, -26));
        ctx.fillStyle = g;
        ctx.fillRect(0, y, size, plankH);
      }
    } else if (pattern === 'wood') {
      // Matte wood planks / deck boards
      const plankW = 64 * s;
      for (let x = 0; x < size; x += plankW) {
        const tint = (rng() - 0.5) * 18;
        ctx.fillStyle = rgbStr(base.r + tint, base.g + tint * 0.85, base.b + tint * 0.7);
        ctx.fillRect(x, 0, plankW - 2 * s, size);
        ctx.fillStyle = rgbStr(base.r - 34, base.g - 32, base.b - 28, 0.7);
        ctx.fillRect(x + plankW - 2 * s, 0, 2 * s, size);
        // Subtle grain lines
        ctx.strokeStyle = rgbStr(base.r - 16, base.g - 16, base.b - 14, 0.25);
        ctx.lineWidth = Math.max(1, 1.5 * s);
        for (let k = 0; k < 4; k++) {
          const gx = x + (10 + k * 14) * s;
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx + (rng() - 0.5) * 8 * s, size); ctx.stroke();
        }
      }
    } else if (pattern === 'corrugated') {
      // Shipping container / industrial metal vertical ribs
      const rib = 24 * s;
      for (let x = 0; x < size; x += rib) {
        const g = ctx.createLinearGradient(x, 0, x + rib, 0);
        g.addColorStop(0, shiftHex(baseHex, -24));
        g.addColorStop(0.32, shiftHex(baseHex, 14));
        g.addColorStop(0.66, shiftHex(baseHex, -6));
        g.addColorStop(1, shiftHex(baseHex, -28));
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, rib, size);
      }
      // Subtle horizontal seam band
      ctx.fillStyle = rgbStr(base.r - 18, base.g - 18, base.b - 18, 0.35);
      ctx.fillRect(0, 0, size, 16 * s);
      ctx.fillRect(0, size - 16 * s, size, 16 * s);
    } else if (pattern === 'asphalt') {
      // Clean readable matte road asphalt
      for (let i = 0; i < 420; i++) {
        const x = rng() * size, y = rng() * size;
        const d = (rng() - 0.5) * 26;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.32);
        ctx.fillRect(x, y, (2 + rng() * 3) * s, (2 + rng() * 3) * s);
      }
      // Faint joint lines
      ctx.strokeStyle = rgbStr(base.r - 20, base.g - 20, base.b - 18, 0.3);
      ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.moveTo(0, size * 0.5); ctx.lineTo(size, size * 0.5); ctx.stroke();
    } else if (pattern === 'grass') {
      // Stylized mowed suburban lawn stripes
      const stripeW = 64 * s;
      for (let x = 0; x < size; x += stripeW) {
        const even = Math.floor(x / stripeW) % 2 === 0;
        ctx.fillStyle = shiftHex(baseHex, even ? 7 : -7);
        ctx.fillRect(x, 0, stripeW, size);
      }
      for (let i = 0; i < 160; i++) {
        const x = rng() * size, y = rng() * size;
        ctx.fillStyle = shiftHex(baseHex, (rng() - 0.5) * 22);
        ctx.fillRect(x, y, 4 * s, 10 * s);
      }
    } else if (pattern === 'sand') {
      // Warm desert wind-swept compacted dirt/sand
      for (let y = 0; y < size; y += 22 * s) {
        ctx.fillStyle = rgbStr(base.r + (rng() - 0.5) * 16, base.g + (rng() - 0.5) * 14, base.b + (rng() - 0.5) * 10, 0.22);
        ctx.fillRect(0, y, size, 10 * s);
      }
    } else if (pattern === 'snow') {
      // Crisp alpine packed snow with subtle cool shadow drifts
      for (let i = 0; i < 18; i++) {
        const x = rng() * size, y = rng() * size;
        const rx = (50 + rng() * 110) * s, ry = (18 + rng() * 36) * s;
        ctx.fillStyle = rgbStr(base.r - 12, base.g - 6, base.b + 4, 0.25);
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'terrazzo') {
      // Airport terminal clean stone concourse tile grid
      const step = 128 * s;
      ctx.strokeStyle = rgbStr(base.r - 24, base.g - 22, base.b - 20, 0.45);
      ctx.lineWidth = 2 * s;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = rng() > 0.5 ? rgbStr(acc.r, acc.g, acc.b, 0.22) : rgbStr(base.r - 24, base.g - 24, base.b - 24, 0.18);
        ctx.fillRect(rng() * size, rng() * size, 4 * s, 4 * s);
      }
    } else if (pattern === 'brick') {
      // Crisp matte architectural brick
      const bh = 32 * s, bw = 64 * s;
      for (let row = 0; row < 16; row++) {
        const y = row * bh;
        const off = (row % 2) * (bw * 0.5);
        for (let x = -bw; x < size + bw; x += bw) {
          const d = (rng() - 0.5) * 20;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d * 0.7, base.b + d * 0.6);
          ctx.fillRect(x + off + 2 * s, y + 2 * s, bw - 4 * s, bh - 4 * s);
        }
      }
    } else if (pattern === 'grate') {
      // Industrial steel walkway plate with diamond/grid tread
      const step = 32 * s;
      ctx.strokeStyle = rgbStr(base.r - 36, base.g - 36, base.b - 34, 0.75);
      ctx.lineWidth = 3 * s;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
      ctx.fillStyle = rgbStr(base.r + 22, base.g + 24, base.b + 26, 0.35);
      for (let y = 10 * s; y < size; y += step) {
        for (let x = 10 * s; x < size; x += step) {
          ctx.fillRect(x, y, 12 * s, 12 * s);
        }
      }
    } else if (pattern === 'wallrun') {
      // Architectural fluted concrete / Titanfall-readable matte shear wall (zero garish neon!)
      const step = 64 * s;
      ctx.strokeStyle = rgbStr(base.r - 24, base.g - 24, base.b - 22, 0.42);
      ctx.lineWidth = 2 * s;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
      // Subtle painted tactical stripe & directional chevron band at mid-height
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.85);
      ctx.fillRect(0, size * 0.44, size, 18 * s);
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.28);
      ctx.fillRect(0, size * 0.39, size, 8 * s);
      ctx.fillRect(0, size * 0.51, size, 8 * s);
      ctx.strokeStyle = rgbStr(255, 255, 255, 0.65);
      ctx.lineWidth = 5 * s;
      for (let x = 32 * s; x < size; x += 96 * s) {
        ctx.beginPath();
        ctx.moveTo(x - 16 * s, size * 0.44 - 16 * s);
        ctx.lineTo(x + 8 * s, size * 0.47);
        ctx.lineTo(x - 16 * s, size * 0.50 + 16 * s);
        ctx.stroke();
      }
    } else if (pattern === 'shingles') {
      // Pitched house roof shingles
      const rh = 32 * s, rw = 48 * s;
      for (let row = 0; row < 16; row++) {
        const y = row * rh;
        const off = (row % 2) * (rw * 0.5);
        for (let x = -rw; x < size + rw; x += rw) {
          const d = (rng() - 0.5) * 18;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d);
          ctx.fillRect(x + off + 1.5 * s, y + 2 * s, rw - 3 * s, rh - 3 * s);
        }
      }
    } else if (pattern === 'hazard') {
      // Crisp 1950s test-site / civil-defense diagonal yellow-and-charcoal hazard stripes
      const stripeW = 48 * s;
      ctx.fillStyle = rgbStr(base.r, base.g, base.b);
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b);
      for (let x = -size; x < size * 2; x += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + stripeW, 0);
        ctx.lineTo(x + stripeW - size, size);
        ctx.lineTo(x - size, size);
        ctx.closePath();
        ctx.fill();
      }
      // Subtle matte edge wear frame
      ctx.fillStyle = 'rgba(28,32,38,0.45)';
      ctx.fillRect(0, 0, size, 14 * s);
      ctx.fillRect(0, size - 14 * s, size, 14 * s);
    }

    const tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    if (typeof renderer !== 'undefined' && renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    }
    _texCache.set(key, tex);
    return tex;
  }

  function getMat(pattern, baseHex, opts) {
    const T = getTHREE();
    const o = opts || {};
    const roughness = o.roughness != null ? o.roughness : 0.86;
    const metalness = o.metalness != null ? o.metalness : 0.06;
    const tileSize = o.tileSize != null ? o.tileSize : 6;
    const accentHex = o.accentHex != null ? o.accentHex : baseHex;
    const key = `${pattern}:${baseHex}:${accentHex}:${roughness.toFixed(2)}:${metalness.toFixed(2)}:${tileSize}:${o.opacity || 1}`;
    if (_matCache.has(key)) return _matCache.get(key);

    const tex = (pattern && pattern !== 'solid') ? buildValorantTexture(pattern, baseHex, accentHex, o.seed || 1) : null;
    const matCfg = {
      color: tex ? 0xffffff : baseHex,
      roughness,
      metalness
    };
    if (tex) matCfg.map = tex;
    if (o.opacity != null && o.opacity < 0.99) {
      matCfg.transparent = true;
      matCfg.opacity = o.opacity;
      matCfg.depthWrite = false;
    }
    if (o.emissive != null) {
      matCfg.emissive = o.emissive;
      matCfg.emissiveIntensity = o.emissiveIntensity != null ? o.emissiveIntensity : 0.7;
    }
    if (!T) {
      const stub = { color: baseHex, roughness, metalness, userData: { tileSize } };
      _matCache.set(key, stub);
      return stub;
    }
    const mat = new T.MeshStandardMaterial(matCfg);
    mat.userData = mat.userData || {};
    if (tex) mat.userData.tileSize = tileSize;
    _matCache.set(key, mat);
    return mat;
  }

  // Procedural 3-stop Valorant daylight sky dome with soft sun disc & clean cloud bands
  function addSkyDome(group, spec) {
    const T = getTHREE();
    if (!T || !group) return null;
    const s = spec || {};
    const top = s.top || '#2e74c4';
    const mid = s.mid || '#82c0ea';
    const horizon = s.horizon || '#e8dfc9';
    const ground = s.ground || '#a89c88';
    const sunColor = s.sun || '#fff4d2';

    let mat;
    if (hasCanvas2D()) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, top);
      grad.addColorStop(0.36, mid);
      grad.addColorStop(0.52, horizon);
      grad.addColorStop(0.62, ground);
      grad.addColorStop(1.0, ground);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);

      // Soft stylized Valorant flat cloud streaks
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 14; i++) {
        const cx = ((i * 79 + 30) % 490) + 10;
        const cy = 62 + (i % 4) * 14;
        const cw = 48 + (i % 5) * 26;
        const ch = 6 + (i % 3) * 4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft sun glow
      const sx = 128, sy = 76;
      const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 52);
      sg.addColorStop(0, sunColor);
      sg.addColorStop(0.25, 'rgba(255,246,214,0.45)');
      sg.addColorStop(1, 'rgba(255,246,214,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 56, sy - 56, 112, 112);

      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      mat = new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false });
    } else {
      mat = new T.MeshBasicMaterial({ color: 0x82c0ea, side: T.BackSide, fog: false, depthWrite: false });
    }

    const dome = new T.Mesh(new T.SphereGeometry(620, 24, 16), mat);
    dome.renderOrder = -10;
    group.add(dome);
    return dome;
  }

  // Readable Valorant signage board (Nuketown sign, A/B site callouts, Departures, etc.)
  function addSignBoard(wb, x, y, z, w, h, yaw, bgHex, fgHex, title, subtitle) {
    const T = getTHREE();
    if (!T || !wb) return null;
    const frameMat = getMat('solid', 0x2d3744, { roughness: 0.55, metalness: 0.45 });
    let faceMat;
    if (hasCanvas2D()) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bgHex || '#21455c';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = fgHex || '#f4efe2';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, 484, 228);
      ctx.fillStyle = fgHex || '#f4efe2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 54px sans-serif';
      ctx.fillText(title || '', 256, subtitle ? 104 : 128);
      if (subtitle) {
        ctx.font = '700 32px sans-serif';
        ctx.fillStyle = '#f2c15a';
        ctx.fillText(subtitle, 256, 174);
      }
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      faceMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.08 });
    } else {
      faceMat = getMat('solid', 0x21455c, { roughness: 0.72 });
    }

    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw || 0;
    const backing = new T.Mesh(new T.BoxGeometry(w + 0.3, h + 0.3, 0.24), frameMat);
    const faceF = new T.Mesh(new T.BoxGeometry(w, h, 0.04), faceMat);
    faceF.position.z = 0.16;
    const faceB = new T.Mesh(new T.BoxGeometry(w, h, 0.04), faceMat);
    faceB.position.z = -0.16;
    g.add(backing, faceF, faceB);
    wb.group.add(g);
    return g;
  }

  // Helper to place oriented box relative to a parent transform (x, y, z, yaw) with optional collision
  function addLocalBox(wb, px, py, pz, yaw, lx, ly, lz, sx, sy, sz, mat, collide) {
    const cy = Math.cos(yaw), syaw = Math.sin(yaw);
    const wx = px + lx * cy + lz * syaw;
    const wz = pz - lx * syaw + lz * cy;
    return wb.addRotBox(wx, py + ly, wz, sx, sy, sz, yaw, mat, collide !== false);
  }

  // =========================================================================
  // COMPOSITE 3-12 PART HERO PROPS (Grounded bottom-center, clean colliders)
  // =========================================================================

  // 1. Nuketown 1950s Municipal Bus (21m long, 4.4m wide, 4.2m tall, walk-through & walkable roof!)
  function addNuketownBus(wb, x, z, yaw) {
    const T = getTHREE();
    const bodyLower = getMat('solid', 0x3b7a6c, { roughness: 0.62, metalness: 0.16 });
    const bodyUpper = getMat('solid', 0xe8e2d0, { roughness: 0.66, metalness: 0.10 });
    const stripeMat = getMat('solid', 0xd89336, { roughness: 0.58, metalness: 0.12 });
    const darkMetal = getMat('solid', 0x29323c, { roughness: 0.48, metalness: 0.55 });
    const glassMat = getMat('solid', 0x4b7088, { roughness: 0.18, metalness: 0.35, opacity: 0.72 });
    const tireMat = getMat('solid', 0x1d2126, { roughness: 0.92, metalness: 0.04 });
    const lightMat = getMat('solid', 0xfff0be, { roughness: 0.25, emissive: 0xffe29a, emissiveIntensity: 0.55 });

    // Walkable bus floor (inset inside side walls) + overhanging walkable roof + non-overlapping walls!
    addLocalBox(wb, x, 0, z, yaw, 0, 0.72, 0, 3.72, 0.34, 19.6, darkMetal, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 4.10, 0, 4.56, 0.36, 20.8, bodyUpper, true);
    // Front & rear lower panels (full width 4.40, z = ±10.08..±10.52)
    addLocalBox(wb, x, 0, z, yaw, 0, 1.56, 10.12, 4.40, 1.54, 0.44, bodyLower, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 1.56, -10.12, 4.40, 1.54, 0.44, bodyLower, true);
    // Front & rear upper windshields (strictly above lower panels & below roof)
    addLocalBox(wb, x, 0, z, yaw, 0, 3.12, 10.16, 3.84, 1.44, 0.14, glassMat, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 3.12, -10.16, 3.84, 1.44, 0.14, glassMat, false);
    // Side body walls trimmed cleanly inside front/rear panels (z = -9.85..-2.35 and +2.35..+9.85)
    for (const sx of [-2.02, 2.02]) {
      const sign = sx < 0 ? -1 : 1;
      addLocalBox(wb, x, 0, z, yaw, sx, 1.56, -6.10, 0.36, 1.54, 7.46, bodyLower, true);
      addLocalBox(wb, x, 0, z, yaw, sx, 1.56, 6.10, 0.36, 1.54, 7.46, bodyLower, true);
      // Orange-gold accent stripe strictly OUTSIDE the outer side wall face (±2.20 -> placed at ±2.25!)
      addLocalBox(wb, x, 0, z, yaw, sign * 2.25, 2.05, -6.10, 0.06, 0.24, 7.36, stripeMat, false);
      addLocalBox(wb, x, 0, z, yaw, sign * 2.25, 2.05, 6.10, 0.06, 0.24, 7.36, stripeMat, false);
      // Upper window pillars strictly between lower wall top (2.33) and roof bottom (3.92)
      for (const pz of [-9.55, -6.10, -2.65, 2.65, 6.10, 9.55]) {
        addLocalBox(wb, x, 0, z, yaw, sx, 3.12, pz, 0.32, 1.54, 0.38, bodyUpper, true);
      }
      // Subtle tinted glass panes strictly between pillars (zero pillar intersection!)
      for (const gz of [-7.82, -4.38, 4.38, 7.82]) {
        addLocalBox(wb, x, 0, z, yaw, sx, 3.12, gz, 0.06, 1.38, 3.00, glassMat, false);
      }
    }
    // Roof vents, chrome bumpers, headlights, and 4 cylindrical tires (zero overlapping faces!)
    addLocalBox(wb, x, 0, z, yaw, 0, 4.49, -4.5, 2.1, 0.38, 2.8, darkMetal, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 4.49, 4.5, 2.1, 0.38, 2.8, darkMetal, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 0.65, 10.62, 4.5, 0.42, 0.40, darkMetal, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 0.65, -10.62, 4.5, 0.42, 0.40, darkMetal, false);
    addLocalBox(wb, x, 0, z, yaw, -1.5, 1.15, 10.42, 0.55, 0.34, 0.10, lightMat, false);
    addLocalBox(wb, x, 0, z, yaw, 1.5, 1.15, 10.42, 0.55, 0.34, 0.10, lightMat, false);
    // Low side entry ramp steps strictly outside side wall (inner edge 2.24 > 2.20!)
    addLocalBox(wb, x, 0, z, yaw, -2.68, 0.28, 0, 0.86, 0.54, 4.4, darkMetal, true);
    addLocalBox(wb, x, 0, z, yaw, 2.68, 0.28, 0, 0.86, 0.54, 4.4, darkMetal, true);

    if (T) {
      const wheelGroup = new T.Group();
      wheelGroup.position.set(x, 0, z);
      wheelGroup.rotation.y = yaw;
      const wGeo = new T.CylinderGeometry(0.68, 0.68, 0.46, 14);
      wGeo.rotateZ(Math.PI / 2);
      for (const wz of [-6.8, 6.8]) {
        for (const wx of [-2.16, 2.16]) {
          const wheel = new T.Mesh(wGeo, tireMat);
          wheel.position.set(wx, 0.68, wz);
          wheelGroup.add(wheel);
        }
      }
      wb.group.add(wheelGroup);
    }
  }

  // 2. Nuketown Walk-Through Moving Semi-Truck (Cab + Open-End Cargo Trailer!)
  function addMovingTruck(wb, x, z, yaw) {
    const T = getTHREE();
    const cabMat = getMat('solid', 0xc9523b, { roughness: 0.56, metalness: 0.18 });
    const trailerMat = getMat('corrugated', 0xdcd5c2, { roughness: 0.72, metalness: 0.14, tileSize: 4 });
    const accentStripe = getMat('solid', 0x2d6a84, { roughness: 0.62, metalness: 0.12 });
    const darkMetal = getMat('solid', 0x2a323b, { roughness: 0.5, metalness: 0.55 });
    const woodFloor = getMat('wood', 0x9b7953, { roughness: 0.86, tileSize: 4 });
    const glassMat = getMat('solid', 0x436780, { roughness: 0.2, metalness: 0.35, opacity: 0.78 });
    const tireMat = getMat('solid', 0x1d2126, { roughness: 0.92 });

    // Tractor Cab at +Z end (lower hood y=0.30..2.40, upper sleeper y=2.42..3.94 — zero overlap!)
    addLocalBox(wb, x, 0, z, yaw, 0, 1.35, 8.8, 4.2, 2.08, 4.4, cabMat, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 3.18, 7.9, 4.04, 1.52, 2.56, cabMat, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 3.18, 9.26, 3.5, 1.05, 0.12, glassMat, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 1.35, 11.12, 3.2, 1.15, 0.16, darkMetal, false); // grille
    addLocalBox(wb, x, 0, z, yaw, 0, 0.62, 11.28, 4.3, 0.44, 0.38, darkMetal, false); // bumper

    // Walk-through Cargo Trailer (floor strictly inside side walls, roof overhanging cleanly above!)
    addLocalBox(wb, x, 0, z, yaw, 0, 0.72, -2.15, 3.92, 0.36, 14.8, woodFloor, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 4.66, -2.10, 4.76, 0.36, 15.4, trailerMat, true);
    // Front bulkhead behind cab (y=0.90..4.46, z=+5.12..+5.48)
    addLocalBox(wb, x, 0, z, yaw, 0, 2.68, 5.30, 4.60, 3.56, 0.34, trailerMat, true);
    // Side walls trimmed strictly behind bulkhead (z <= 5.10) and strictly under roof (y <= 4.46)
    addLocalBox(wb, x, 0, z, yaw, -2.14, 2.68, -2.28, 0.32, 3.56, 14.72, trailerMat, true);
    addLocalBox(wb, x, 0, z, yaw, 2.14, 2.68, -6.58, 0.32, 3.56, 6.12, trailerMat, true);
    addLocalBox(wb, x, 0, z, yaw, 2.14, 2.68, 2.12, 0.32, 3.56, 5.92, trailerMat, true);
    // Painted blue livery stripe strictly outside West side wall (-2.30 -> placed at -2.35!)
    addLocalBox(wb, x, 0, z, yaw, -2.35, 2.62, -2.28, 0.06, 0.54, 14.2, accentStripe, false);
    // Smooth rear loading ramp into open cargo bay
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const rx0 = x + (-11.7) * sy, rz0 = z + (-11.7) * cy;
    const rx1 = x + (-9.55) * sy, rz1 = z + (-9.55) * cy;
    wb.addRamp([rx0, 0.02, rz0], [rx1, 0.90, rz1], 3.84, darkMetal, 0.25);

    if (T) {
      const wg = new T.Group();
      wg.position.set(x, 0, z);
      wg.rotation.y = yaw;
      const wGeo = new T.CylinderGeometry(0.68, 0.68, 0.48, 14);
      wGeo.rotateZ(Math.PI / 2);
      for (const wz of [-7.6, -5.8, 6.8, 9.8]) {
        for (const wx of [-2.22, 2.22]) {
          const w = new T.Mesh(wGeo, tireMat);
          w.position.set(wx, 0.68, wz);
          wg.add(w);
        }
      }
      wb.group.add(wg);
    }
  }

  // 3. 1950s Retro Sedan (exact 1.26m hood/trunk headglitch cover + crisp non-overlapping silhouette)
  function addRetroSedan(wb, x, z, yaw, colorHex) {
    const T = getTHREE();
    const paint = getMat('solid', colorHex || 0x4b87a8, { roughness: 0.42, metalness: 0.22 });
    const roofMat = getMat('solid', 0xede6d6, { roughness: 0.52, metalness: 0.14 });
    const chrome = getMat('solid', 0xc9d2da, { roughness: 0.28, metalness: 0.72 });
    const glass = getMat('solid', 0x355064, { roughness: 0.18, metalness: 0.35 });
    const tireMat = getMat('solid', 0x1b2025, { roughness: 0.92 });

    // Lower hull (y = 0.26..1.26 -> exact 1.26m headglitch!)
    addLocalBox(wb, x, 0, z, yaw, 0, 0.76, 0, 2.54, 1.00, 5.76, paint, true);
    // Cabin greenhouse strictly above hull (y = 1.27..2.01) & roof strictly above cabin (y = 2.02..2.20)
    addLocalBox(wb, x, 0, z, yaw, 0, 1.64, -0.25, 2.22, 0.74, 2.74, glass, true);
    addLocalBox(wb, x, 0, z, yaw, 0, 2.11, -0.25, 2.30, 0.18, 2.82, roofMat, true);
    // Bumpers strictly clear of front/rear hull faces (±2.88 -> placed at ±3.04)
    addLocalBox(wb, x, 0, z, yaw, 0, 0.52, 3.04, 2.64, 0.32, 0.26, chrome, false);
    addLocalBox(wb, x, 0, z, yaw, 0, 0.52, -3.04, 2.64, 0.32, 0.26, chrome, false);

    if (T) {
      const wg = new T.Group();
      wg.position.set(x, 0, z);
      wg.rotation.y = yaw;
      const wGeo = new T.CylinderGeometry(0.45, 0.45, 0.32, 12);
      wGeo.rotateZ(Math.PI / 2);
      for (const wz of [-1.8, 1.8]) {
        for (const wx of [-1.25, 1.25]) {
          const w = new T.Mesh(wGeo, tireMat);
          w.position.set(wx, 0.45, wz);
          wg.add(w);
        }
      }
      wb.group.add(wg);
    }
  }

  // 4. Stylized 1950s Nuketown Test Mannequin (non-colliding storytelling detail)
  function addMannequin(wb, x, y, z, yaw, shirtHex) {
    const T = getTHREE();
    if (!T || !wb) return null;
    const skin = getMat('solid', 0xd8c3a5, { roughness: 0.75 });
    const shirt = getMat('solid', shirtHex || 0x3b6e8c, { roughness: 0.85 });
    const pants = getMat('solid', 0x3a404a, { roughness: 0.88 });
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw || 0;
    const base = new T.Mesh(new T.CylinderGeometry(0.36, 0.38, 0.08, 10), pants);
    base.position.y = 0.04;
    const legs = new T.Mesh(new T.BoxGeometry(0.42, 0.84, 0.26), pants);
    legs.position.y = 0.48;
    const torso = new T.Mesh(new T.BoxGeometry(0.48, 0.58, 0.28), shirt);
    torso.position.y = 1.18;
    const head = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), skin);
    head.position.y = 1.64;
    g.add(base, legs, torso, head);
    wb.group.add(g);
    return g;
  }

  // 5. Industrial Oil Tank (Horizontal or Vertical, grounded with saddle legs & accent band)
  function addOilTank(wb, x, y, z, radius, length, yaw, colorHex, bandHex, vertical) {
    const T = getTHREE();
    const shell = getMat('solid', colorHex || 0xd6cfc2, { roughness: 0.62, metalness: 0.24 });
    const band = getMat('solid', bandHex || 0xb84232, { roughness: 0.68, metalness: 0.16 });
    const dark = getMat('solid', 0x333a42, { roughness: 0.58, metalness: 0.45 });

    if (vertical) {
      if (T) {
        const g = new T.Group();
        g.position.set(x, y, z);
        const cyl = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 16), shell);
        cyl.position.y = length * 0.5;
        cyl.castShadow = !wb.isPreview; cyl.receiveShadow = !wb.isPreview;
        const stripe = new T.Mesh(new T.CylinderGeometry(radius + 0.05, radius + 0.05, length * 0.16, 16), band);
        stripe.position.y = length * 0.72;
        const cap = new T.Mesh(new T.CylinderGeometry(radius * 0.45, radius * 0.55, 0.4, 12), dark);
        cap.position.y = length + 0.2;
        g.add(cyl, stripe, cap);
        wb.group.add(g);
      }
      // Clean bounding box collider (invisible)
      const col = wb.addBox(x, y + length * 0.5, z, radius * 1.82, length, radius * 1.82, shell, true);
      col.visible = false;
    } else {
      const cy = Math.cos(yaw || 0), sy = Math.sin(yaw || 0);
      if (T) {
        const g = new T.Group();
        g.position.set(x, y, z);
        g.rotation.y = yaw || 0;
        const cyl = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 16), shell);
        cyl.rotation.x = Math.PI / 2;
        cyl.position.y = radius + 0.45;
        cyl.castShadow = !wb.isPreview; cyl.receiveShadow = !wb.isPreview;
        const stripe = new T.Mesh(new T.CylinderGeometry(radius + 0.05, radius + 0.05, length * 0.16, 16), band);
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = radius + 0.45;
        g.add(cyl, stripe);
        // Saddle legs
        for (const lz of [-length * 0.34, length * 0.34]) {
          const leg = new T.Mesh(new T.BoxGeometry(radius * 1.65, radius * 0.85, 0.55), dark);
          leg.position.set(0, radius * 0.45, lz);
          g.add(leg);
        }
        wb.group.add(g);
      }
      const col = wb.addRotBox(x, y + radius + 0.35, z, radius * 1.82, radius * 1.9, length, yaw || 0, shell, true);
      col.visible = false;
      void cy; void sy;
    }
  }

  // 6. Valorant Corrugated Shipping Container (Solid OR Open Walk-Through!)
  function addShippingContainer(wb, x, y, z, yaw, colorHex, openEnds, len, width, height) {
    const L = len || 13.5;
    const W = width || 4.4;
    const H = height || 4.3;
    const mat = getMat('corrugated', colorHex || 0x2e6e7e, { roughness: 0.72, metalness: 0.22, tileSize: 4 });
    const trim = getMat('solid', 0x2b333d, { roughness: 0.56, metalness: 0.46 });
    const floorMat = getMat('wood', 0x7b6248, { roughness: 0.88, tileSize: 4 });

    if (!openEnds) {
      wb.addRotBox(x, y + H * 0.5, z, W, H, L, yaw || 0, mat, true);
      // Crisp corner framing bars strictly protruding outside container top/bottom/sides (zero Z-fighting!)
      addLocalBox(wb, x, y, z, yaw || 0, 0, H - 0.10, 0, W + 0.16, 0.24, L + 0.16, trim, false);
      addLocalBox(wb, x, y, z, yaw || 0, 0, 0.14, 0, W + 0.16, 0.24, L + 0.16, trim, false);
    } else {
      const t = 0.28;
      const wallH = H - 0.38;
      // Floor strictly inside side walls (raised 2cm above ground); roof strictly on top of side walls!
      addLocalBox(wb, x, y, z, yaw || 0, 0, 0.18, 0, W - t * 2 - 0.04, 0.32, L - 0.04, floorMat, true);
      addLocalBox(wb, x, y, z, yaw || 0, 0, H - 0.18, 0, W + 0.08, 0.36, L + 0.06, mat, true);
      addLocalBox(wb, x, y, z, yaw || 0, -W * 0.5 + t * 0.5, wallH * 0.5 + 0.01, 0, t, wallH, L, mat, true);
      addLocalBox(wb, x, y, z, yaw || 0, W * 0.5 - t * 0.5, wallH * 0.5 + 0.01, 0, t, wallH, L, mat, true);
      // Corner frame portals strictly protruding outside roof edges
      for (const lz of [-L * 0.5 + 0.16, L * 0.5 - 0.16]) {
        addLocalBox(wb, x, y, z, yaw || 0, 0, H - 0.16, lz, W + 0.20, 0.28, 0.30, trim, false);
      }
    }
  }

  // 7. Commercial Airliner for Terminal (Full 48m fuselage, swept wings, engines, tail + walkable cabin!)
  function addCommercialJet(wb, x, y, z, yaw) {
    const T = getTHREE();
    const hull = getMat('solid', 0xebeef2, { roughness: 0.44, metalness: 0.22 });
    const belly = getMat('solid', 0x62778c, { roughness: 0.54, metalness: 0.32 });
    const livery = getMat('solid', 0xd64f3b, { roughness: 0.48, metalness: 0.18 });
    const wingMat = getMat('solid', 0xc9d2dc, { roughness: 0.48, metalness: 0.36 });
    const dark = getMat('solid', 0x26313d, { roughness: 0.46, metalness: 0.58 });
    const cabinFloor = getMat('terrazzo', 0x3b4e63, { roughness: 0.84, tileSize: 4 });

    // Walkable cabin interior (zero coplanar overlaps between floor, belly, side walls, roof, and wings!)
    const floorY = y + 3.2;
    addLocalBox(wb, x, 0, z, yaw, 0, floorY - 0.28, 0, 4.70, 0.56, 31.8, cabinFloor, true);
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 3.88, 0, 5.56, 0.48, 32.2, hull, true);
    // Fuselage lower belly strictly beneath floor slab (y = 0.85..2.62)
    addLocalBox(wb, x, 0, z, yaw, 0, y + 1.74, 0, 4.56, 1.76, 31.6, belly, true);
    // Side cabin walls strictly between belly top (2.64) and roof bottom (6.84)
    addLocalBox(wb, x, 0, z, yaw, -2.55, floorY + 1.82, -8.5, 0.34, 3.60, 15.0, hull, true);
    addLocalBox(wb, x, 0, z, yaw, -2.55, floorY + 1.82, 9.5, 0.34, 3.60, 13.0, hull, true);
    addLocalBox(wb, x, 0, z, yaw, 2.55, floorY + 1.82, 0, 0.34, 3.60, 15.6, hull, true);
    addLocalBox(wb, x, 0, z, yaw, 2.55, floorY + 1.82, 13.6, 0.34, 3.60, 4.8, hull, true);
    addLocalBox(wb, x, 0, z, yaw, 2.55, floorY + 1.82, -13.6, 0.34, 3.60, 4.8, hull, true);
    // Livery stripe strictly outside side hull (±2.72 -> placed at ±2.78!)
    addLocalBox(wb, x, 0, z, yaw, -2.78, floorY + 1.2, 0, 0.06, 0.50, 31.2, livery, false);
    addLocalBox(wb, x, 0, z, yaw, 2.78, floorY + 1.2, 0, 0.06, 0.50, 15.0, livery, false);
    // Nose cockpit & tail cone cleanly outside main cabin Z (±16.12 -> starts at ±16.14)
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 1.2, 19.16, 4.4, 4.6, 6.0, hull, true);
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 2.1, 22.24, 3.4, 1.2, 0.16, dark, false); // cockpit glass
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 1.6, -18.86, 3.8, 4.0, 5.4, hull, true);
    // Tall iconic vertical tail fin & horizontal stabilizers strictly clear of tail cone top/sides
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 8.22, -19.2, 0.64, 9.2, 6.0, livery, false);
    addLocalBox(wb, x, 0, z, yaw, 0, floorY + 3.1, -19.6, 15.0, 0.42, 3.4, wingMat, false);
    // Swept main wings starting strictly outside fuselage side walls (inner edge at ±2.76 > ±2.72!)
    addLocalBox(wb, x, 0, z, yaw, -13.6, floorY - 0.18, -1.5, 21.6, 0.52, 7.6, wingMat, true);
    addLocalBox(wb, x, 0, z, yaw, 13.6, floorY - 0.18, -1.5, 21.6, 0.52, 7.6, wingMat, true);
    // Cabin seat-row cover blocks (waist height for crisp cabin gunfights!)
    for (const sz of [-7.5, -2.5, 2.5, 7.5]) {
      addLocalBox(wb, x, 0, z, yaw, -1.48, floorY + 0.63, sz, 1.46, 1.24, 1.1, belly, true);
      addLocalBox(wb, x, 0, z, yaw, 1.48, floorY + 0.63, sz, 1.46, 1.24, 1.1, belly, true);
    }
    // Twin under-wing turbofan engine pods & landing gear wheels
    if (T) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = yaw;
      const engGeo = new T.CylinderGeometry(1.45, 1.35, 5.2, 16);
      engGeo.rotateX(Math.PI / 2);
      for (const ex of [-9.5, 9.5]) {
        const eng = new T.Mesh(engGeo, dark);
        eng.position.set(ex, 1.7, 0.8);
        g.add(eng);
      }
      const wheelGeo = new T.CylinderGeometry(0.75, 0.75, 0.55, 14);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const [wx, wz] of [[0, 17.5], [-3.8, -1.5], [3.8, -1.5]]) {
        const w = new T.Mesh(wheelGeo, dark);
        w.position.set(wx, 0.75, wz);
        g.add(w);
      }
      wb.group.add(g);
    }
  }

  // 8. Yellow Construction Tower Crane for Highrise (walkable steel boom + cab + lattice mast!)
  function addTowerCrane(wb, x, y, z, mastH, boomLen, yaw) {
    const craneYel = getMat('solid', 0xe5a928, { roughness: 0.56, metalness: 0.28 });
    const darkSteel = getMat('grate', 0x35404d, { roughness: 0.62, metalness: 0.45, tileSize: 3 });
    const cabGlass = getMat('solid', 0x3d627a, { roughness: 0.22, metalness: 0.4 });
    // Mast tower strictly beneath boom
    addLocalBox(wb, x, y, z, yaw, 0, mastH * 0.5, 0, 4.2, mastH - 0.02, 4.2, craneYel, true);
    // Operator cab strictly clear of mast side (+2.12 -> inner edge 2.14!)
    addLocalBox(wb, x, y, z, yaw, 3.44, mastH - 1.65, 1.0, 2.56, 3.1, 3.4, cabGlass, true);
    // Long walkable steel boom catwalk extending along +Z (y = mastH..mastH+0.70)
    addLocalBox(wb, x, y, z, yaw, 0, mastH + 0.35, boomLen * 0.35, 3.4, 0.68, boomLen, darkSteel, true);
    // Iconic crane side truss rails strictly on top of & outside boom edges
    addLocalBox(wb, x, y, z, yaw, -1.84, mastH + 1.16, boomLen * 0.35, 0.24, 0.88, boomLen, craneYel, true);
    addLocalBox(wb, x, y, z, yaw, 1.84, mastH + 1.16, boomLen * 0.35, 0.24, 0.88, boomLen, craneYel, true);
    // Concrete counterweight block strictly atop rear of boom
    addLocalBox(wb, x, y, z, yaw, 0, mastH + 2.02, -boomLen * 0.15, 4.0, 2.6, 5.4, getMat('concrete', 0x8d959e), true);
  }

  // 9. Alpine Radar Dome + Parabolic Dish for Summit
  function addRadarDish(wb, x, y, z, scale, yaw) {
    const T = getTHREE();
    const s = scale || 1;
    const baseMat = getMat('concrete', 0x9aa4ad, { roughness: 0.84, tileSize: 4 });
    const domeMat = getMat('solid', 0xe6ecf2, { roughness: 0.58, metalness: 0.08 });
    const accent = getMat('solid', 0xd65b36, { roughness: 0.62 });
    wb.addBox(x, y + 2.2 * s, z, 7.2 * s, 4.4 * s, 7.2 * s, baseMat, true);
    if (T) {
      const g = new T.Group();
      g.position.set(x, y + 4.42 * s, z);
      g.rotation.y = yaw || 0;
      const dome = new T.Mesh(new T.SphereGeometry(3.75 * s, 16, 12), domeMat);
      dome.position.y = 2.65 * s;
      const ring = new T.Mesh(new T.CylinderGeometry(3.95 * s, 3.95 * s, 0.55 * s, 16), accent);
      ring.position.y = 0.32 * s;
      g.add(dome, ring);
      wb.group.add(g);
    }
  }

  // 10. Tracked Military Snowcat Vehicle for Summit (separated tracks & hull — zero clipping!)
  function addSnowcat(wb, x, y, z, yaw) {
    const hull = getMat('solid', 0xd65836, { roughness: 0.58, metalness: 0.16 });
    const cab = getMat('solid', 0xeaeef2, { roughness: 0.54, metalness: 0.14 });
    const track = getMat('solid', 0x262d35, { roughness: 0.88, metalness: 0.2 });
    const glass = getMat('solid', 0x3b5f78, { roughness: 0.2, metalness: 0.4 });
    addLocalBox(wb, x, y, z, yaw, -1.78, 0.62, 0, 0.76, 1.24, 6.2, track, true);
    addLocalBox(wb, x, y, z, yaw, 1.78, 0.62, 0, 0.76, 1.24, 6.2, track, true);
    addLocalBox(wb, x, y, z, yaw, 0, 1.12, 0, 2.74, 1.08, 5.8, hull, true);
    addLocalBox(wb, x, y, z, yaw, 0, 2.38, 0.6, 2.70, 1.40, 3.4, cab, true);
    addLocalBox(wb, x, y, z, yaw, 0, 2.42, 2.38, 2.36, 0.88, 0.12, glass, false);
  }

  // =========================================================================
  // OUTSIDE-THE-FENCE HORIZON BACKDROPS (Zero Floating-Box-In-Void Maps!)
  // =========================================================================

  function addDesertHorizon(wb, innerRadius, sandHex, mesaHex) {
    const sandMat = getMat('sand', sandHex || 0xd6ba8e, { roughness: 0.94, tileSize: 22 });
    const mesaMat = getMat('sandstone', mesaHex || 0xb78b62, { roughness: 0.9, tileSize: 18 });
    const capMat = getMat('sandstone', 0xc99f76, { roughness: 0.88, tileSize: 16 });
    // Endless desert floor apron extending smoothly into horizon fog
    wb.addBox(0, -1.25, 0, 960, 1.5, 960, sandMat, false);
    const r = innerRadius || 160;
    const mesas = [
      [-r - 55, -r - 40, 82, 42, 60], [r + 65, -r - 50, 96, 52, 68],
      [-r - 70, r + 45, 88, 36, 62], [r + 60, r + 55, 76, 46, 58],
      [0, -r - 95, 130, 58, 70], [0, r + 100, 118, 44, 64],
      [-r - 105, 10, 68, 48, 110], [r + 105, -15, 74, 54, 116]
    ];
    for (const [mx, mz, mw, mh, md] of mesas) {
      wb.addBox(mx, mh * 0.5 - 1, mz, mw, mh, md, mesaMat, false);
      wb.addBox(mx, mh + 0.52, mz, mw * 0.84, 3.0, md * 0.84, capMat, false);
    }
  }

  function addCitySkylineHorizon(wb, innerRadius) {
    const fogBase = getMat('solid', 0x6f87a1, { roughness: 0.9 });
    wb.addBox(0, -78, 0, 1050, 2, 1050, fogBase, false);
    const palette = [0x8299b0, 0x6e859c, 0x95abc0, 0x5c7288, 0xa8bac9];
    const r = innerRadius || 155;
    const count = 26;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.14;
      const dist = r + 52 + (i % 4) * 34;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      const bw = 22 + (i % 4) * 9;
      const bd = 22 + ((i + 2) % 4) * 8;
      const bh = 95 + (i % 5) * 38;
      const mat = getMat('concrete', palette[i % palette.length], { roughness: 0.78, tileSize: 14 });
      wb.addBox(bx, bh * 0.5 - 80, bz, bw, bh, bd, mat, false);
    }
  }

  function addAlpineHorizon(wb, innerRadius) {
    const T = getTHREE();
    const snowFloor = getMat('snow', 0xd8e4ee, { roughness: 0.88, tileSize: 24 });
    const rockPeak = getMat('concrete', 0x687b8e, { roughness: 0.9, tileSize: 18 });
    const snowCap = getMat('snow', 0xeef4f9, { roughness: 0.86, tileSize: 14 });
    wb.addBox(0, -18, 0, 1000, 2, 1000, snowFloor, false);
    const r = innerRadius || 155;
    if (T) {
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        const dist = r + 75 + (i % 3) * 42;
        const h = 72 + (i % 4) * 28;
        const rad = 46 + (i % 3) * 16;
        const px = Math.cos(ang) * dist, pz = Math.sin(ang) * dist;
        const peak = new T.Mesh(new T.ConeGeometry(rad, h, 6), rockPeak);
        peak.position.set(px, h * 0.5 - 18, pz);
        peak.rotation.y = i * 0.7;
        // Snow cap sits cleanly wider and higher so it never coplanar-fights the rock cone!
        const cap = new T.Mesh(new T.ConeGeometry(rad * 0.44, h * 0.42, 6), snowCap);
        cap.position.set(px, h * 0.81 - 18, pz);
        cap.rotation.y = i * 0.7;
        wb.group.add(peak, cap);
      }
    }
  }

  function addHarborHorizon(wb, innerRadius) {
    const waterMat = getMat('solid', 0x417496, { roughness: 0.32, metalness: 0.25 });
    const shipHull = getMat('solid', 0x3b4856, { roughness: 0.76, metalness: 0.22 });
    const shipRed = getMat('solid', 0xa84336, { roughness: 0.74 });
    const craneBlue = getMat('solid', 0x2e648c, { roughness: 0.6, metalness: 0.3 });
    wb.addBox(0, -3.4, 0, 1050, 1.2, 1050, waterMat, false);
    // Moored cargo freighter (waterline red strictly below dark hull, bridge strictly atop hull!)
    const fx = (innerRadius || 110) + 38;
    wb.addBox(fx, -1.6, 0, 27, 2.4, 130, shipRed, false);
    wb.addBox(fx, 5.4, 0, 26, 11.5, 128, shipHull, false);
    wb.addBox(fx, 19.2, -42, 22, 16, 18, getMat('solid', 0xe5e9ee), false);
    // Stacked containers on freighter deck (strictly above hull top 11.15)
    const cols = [0xc9523b, 0x2e6e7e, 0xd89336, 0x456078];
    for (let row = 0; row < 5; row++) {
      wb.addBox(fx, 14.5, -18 + row * 16, 18, 6.4, 13, getMat('corrugated', cols[row % cols.length]), false);
    }
    // Giant background port gantry cranes (vertical legs stop strictly under horizontal boom!)
    for (const cz of [-56, 48]) {
      wb.addBox(fx - 26, 18.5, cz, 4, 43, 4, craneBlue, false);
      wb.addBox(fx - 12, 42, cz, 48, 3.8, 5, craneBlue, false);
    }
  }

  function addStylizedPine(wb, x, y, z, scale) {
    const T = getTHREE();
    if (!T || !wb) return null;
    const s = scale || 1;
    const trunk = getMat('wood', 0x6b513e, { roughness: 0.9 });
    const foliage = getMat('solid', 0x3b6c5a, { roughness: 0.88 });
    const snow = getMat('snow', 0xe4edf4, { roughness: 0.86 });
    const g = new T.Group();
    g.position.set(x, y, z);
    const tMesh = new T.Mesh(new T.CylinderGeometry(0.32 * s, 0.45 * s, 3.2 * s, 7), trunk);
    tMesh.position.y = 1.6 * s;
    const c1 = new T.Mesh(new T.ConeGeometry(2.6 * s, 4.6 * s, 7), foliage);
    c1.position.y = 4.6 * s;
    const c2 = new T.Mesh(new T.ConeGeometry(1.9 * s, 3.8 * s, 7), foliage);
    c2.position.y = 7.4 * s;
    const c3 = new T.Mesh(new T.ConeGeometry(1.15 * s, 2.2 * s, 7), snow);
    c3.position.y = 9.4 * s;
    g.add(tMesh, c1, c2, c3);
    wb.group.add(g);
    return g;
  }

  function addWallrunShearWall(wb, x, y, z, len, height, yaw, wallHex, stripeHex) {
    const mat = getMat('wallrun', wallHex || 0x8e99a4, {
      accentHex: stripeHex || 0xe38b34,
      roughness: 0.82,
      metalness: 0.08,
      tileSize: 6
    });
    return wb.addRotBox(x, y + height * 0.5, z, 0.85, height, len, yaw || 0, mat, true);
  }

  const api = {
    getMat,
    addSkyDome,
    addSignBoard,
    addLocalBox,
    addNuketownBus,
    addMovingTruck,
    addRetroSedan,
    addMannequin,
    addOilTank,
    addShippingContainer,
    addCommercialJet,
    addTowerCrane,
    addRadarDish,
    addSnowcat,
    addDesertHorizon,
    addCitySkylineHorizon,
    addAlpineHorizon,
    addHarborHorizon,
    addStylizedPine,
    addWallrunShearWall
  };

  root.ValorantArt = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
