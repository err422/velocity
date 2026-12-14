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

    const lowEnd = isSoftGl() || (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) || (typeof window !== 'undefined' && window.__velocityGfxProfile && window.__velocityGfxProfile.resolved === 'low');
    const size = lowEnd ? 256 : 512;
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
    } else if (pattern === 'curtainwall') {
      // High-altitude modern skyscraper glass curtain wall + aluminum mullions & spandrel slabs
      const bayW = 64 * s;
      const floorH = 128 * s;
      const spandrelH = 34 * s;
      // Glass reflection gradient per floor band
      for (let row = 0; row < 4; row++) {
        const y0 = row * floorH;
        const g = ctx.createLinearGradient(0, y0, 0, y0 + floorH - spandrelH);
        g.addColorStop(0, rgbStr(base.r + 18, base.g + 28, base.b + 38));
        g.addColorStop(0.55, rgbStr(base.r - 4, base.g + 4, base.b + 12));
        g.addColorStop(1, rgbStr(base.r - 22, base.g - 16, base.b - 10));
        ctx.fillStyle = g;
        ctx.fillRect(0, y0, size, floorH - spandrelH);

        // Subtle interior ceiling glow/blinds variation per window pane
        for (let col = 0; col < 8; col++) {
          const lit = rng();
          if (lit > 0.62) {
            ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.16);
            ctx.fillRect(col * bayW + 4 * s, y0 + 6 * s, bayW - 8 * s, (floorH - spandrelH) * 0.45);
          } else if (lit < 0.24) {
            ctx.fillStyle = 'rgba(14,22,32,0.22)';
            ctx.fillRect(col * bayW + 4 * s, y0 + 4 * s, bayW - 8 * s, floorH - spandrelH - 8 * s);
          }
        }
        // Crisp diagonal sky reflection streak across glass
        ctx.fillStyle = 'rgba(230,245,255,0.11)';
        ctx.beginPath();
        ctx.moveTo(row * 96 * s, y0);
        ctx.lineTo(row * 96 * s + 70 * s, y0);
        ctx.lineTo(row * 96 * s + 22 * s, y0 + floorH - spandrelH);
        ctx.lineTo(row * 96 * s - 48 * s, y0 + floorH - spandrelH);
        ctx.closePath();
        ctx.fill();

        // Horizontal concrete/anodized floor spandrel beam
        ctx.fillStyle = rgbStr(base.r - 30, base.g - 26, base.b - 22);
        ctx.fillRect(0, y0 + floorH - spandrelH, size, spandrelH);
        ctx.fillStyle = rgbStr(base.r + 24, base.g + 26, base.b + 28, 0.45);
        ctx.fillRect(0, y0 + floorH - spandrelH, size, 3 * s);
        ctx.fillStyle = 'rgba(12,18,24,0.45)';
        ctx.fillRect(0, y0 + floorH - 3 * s, size, 3 * s);
      }
      // Vertical brushed aluminum mullions
      for (let x = 0; x <= size; x += bayW) {
        ctx.fillStyle = rgbStr(base.r - 36, base.g - 32, base.b - 28, 0.92);
        ctx.fillRect(x - 3 * s, 0, 6 * s, size);
        ctx.fillStyle = rgbStr(base.r + 30, base.g + 34, base.b + 38, 0.40);
        ctx.fillRect(x - 1 * s, 0, 2 * s, size);
      }
    } else if (pattern === 'officepanel') {
      // Crisp Valorant-style corporate skyscraper architectural stone/aluminum cladding panels
      const pw = 128 * s;
      const ph = 85.33 * s;
      for (let row = 0; row < 6; row++) {
        const y = row * ph;
        for (let col = 0; col < 4; col++) {
          const x = col * pw;
          const shift = (rng() - 0.5) * 10;
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift);
          ctx.fillRect(x + 2 * s, y + 2 * s, pw - 4 * s, ph - 4 * s);
          // Soft top specular bevel on each architectural panel
          ctx.fillStyle = rgbStr(base.r + 20, base.g + 20, base.b + 20, 0.30);
          ctx.fillRect(x + 2 * s, y + 2 * s, pw - 4 * s, 3 * s);
        }
      }
      // Crisp recessed dark architectural reveal joints
      ctx.strokeStyle = rgbStr(base.r - 36, base.g - 35, base.b - 32, 0.56);
      ctx.lineWidth = Math.max(1.5, 3 * s);
      for (let col = 0; col <= 4; col++) {
        ctx.beginPath(); ctx.moveTo(col * pw, 0); ctx.lineTo(col * pw, size); ctx.stroke();
      }
      for (let row = 0; row <= 6; row++) {
        ctx.beginPath(); ctx.moveTo(0, row * ph); ctx.lineTo(size, row * ph); ctx.stroke();
      }
      // Subtle lower architectural base plinth shadow reveal
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.22);
      ctx.fillRect(0, size - 14 * s, size, 14 * s);
    } else if (pattern === 'billboard') {
      // Urban rooftop skyscraper wallrun billboard: dark slatted steel backing + bold momentum track
      ctx.fillStyle = rgbStr(base.r, base.g, base.b);
      ctx.fillRect(0, 0, size, size);
      // Subtle horizontal louvered metal slats
      const slat = 16 * s;
      for (let y = 0; y < size; y += slat) {
        ctx.fillStyle = (Math.floor(y / slat) % 2 === 0)
          ? rgbStr(base.r + 7, base.g + 8, base.b + 9, 0.55)
          : rgbStr(base.r - 10, base.g - 10, base.b - 10, 0.55);
        ctx.fillRect(0, y, size, slat - 2 * s);
      }
      // Diagonal architectural graphic stripe accent in upper/lower quarters
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let x = -size; x < size * 2; x += 96 * s) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 36 * s, 0);
        ctx.lineTo(x - 100 * s, size); ctx.lineTo(x - 136 * s, size);
        ctx.closePath(); ctx.fill();
      }
      // High-visibility anodized steel frame rails top & bottom
      ctx.fillStyle = rgbStr(base.r - 24, base.g - 22, base.b - 20);
      ctx.fillRect(0, 0, size, 26 * s);
      ctx.fillRect(0, size - 26 * s, size, 26 * s);
      // Bold high-contrast orange/amber horizontal wallrun runner band + directional chevrons
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.94);
      ctx.fillRect(0, size * 0.40, size, 52 * s);
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.34);
      ctx.fillRect(0, size * 0.33, size, 12 * s);
      ctx.fillRect(0, size * 0.54, size, 12 * s);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = Math.max(4, 7 * s);
      for (let x = 44 * s; x < size; x += 128 * s) {
        ctx.beginPath();
        ctx.moveTo(x - 20 * s, size * 0.40 - 10 * s);
        ctx.lineTo(x + 14 * s, size * 0.451);
        ctx.lineTo(x - 20 * s, size * 0.502 + 10 * s);
        ctx.stroke();
      }
      // Vertical structural panel seams + rivets
      ctx.strokeStyle = 'rgba(14,20,26,0.55)';
      ctx.lineWidth = 3 * s;
      for (let x = 0; x <= size; x += 128 * s) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
      }
    } else if (pattern === 'rustcontainer') {
      // Heavily weathered rusty corrugated ocean shipping container with rain streaks, scuffs & ISO stencils
      const rib = 24 * s;
      for (let x = 0; x < size; x += rib) {
        const g = ctx.createLinearGradient(x, 0, x + rib, 0);
        g.addColorStop(0, shiftHex(baseHex, -32));
        g.addColorStop(0.28, shiftHex(baseHex, 14));
        g.addColorStop(0.64, shiftHex(baseHex, -8));
        g.addColorStop(1, shiftHex(baseHex, -34));
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, rib, size);
      }
      // Top & bottom ISO structural steel frame rails
      ctx.fillStyle = rgbStr(base.r - 34, base.g - 32, base.b - 30, 0.78);
      ctx.fillRect(0, 0, size, 24 * s);
      ctx.fillRect(0, size - 26 * s, size, 26 * s);
      // Heavy rust blotches & peeling paint patches concentrated near lower hull & seams
      for (let i = 0; i < 38; i++) {
        const rx = rng() * size;
        const ry = rng() > 0.35 ? (size * 0.45 + rng() * size * 0.55) : (rng() * size * 0.35);
        const rw = (18 + rng() * 64) * s;
        const rh = (12 + rng() * 52) * s;
        const rustTone = rng() > 0.45 ? 'rgba(122,52,24,0.52)' : 'rgba(84,36,18,0.48)';
        ctx.fillStyle = rustTone;
        ctx.fillRect(rx - rw * 0.5, ry - rh * 0.5, rw, rh);
      }
      // Vertical rain-washed rust bleed streaks dripping down from top rail
      for (let i = 0; i < 34; i++) {
        const sx = rng() * size;
        const sy = rng() * size * 0.25;
        const sh = (65 + rng() * 210) * s;
        const sw = (2 + rng() * 5.5) * s;
        const rg = ctx.createLinearGradient(0, sy, 0, sy + sh);
        rg.addColorStop(0, 'rgba(116,48,22,0.58)');
        rg.addColorStop(0.65, 'rgba(92,38,18,0.26)');
        rg.addColorStop(1, 'rgba(92,38,18,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(sx, sy, sw, sh);
      }
      // Chipped paint scrapes & subtle salt-crust bottom edge
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = 'rgba(165,172,178,0.24)';
        ctx.fillRect(rng() * size, rng() * size, (10 + rng() * 26) * s, (2 + rng() * 4) * s);
      }
      // Faded maritime stencil serial code & logo band
      ctx.fillStyle = 'rgba(235,232,222,0.68)';
      ctx.font = `700 ${Math.round(24 * s)}px monospace`;
      ctx.fillText('VLCU 4829', 32 * s, 96 * s);
      ctx.fillStyle = 'rgba(235,232,222,0.42)';
      ctx.fillRect(32 * s, 108 * s, 128 * s, 5 * s);
      ctx.font = `700 ${Math.round(16 * s)}px monospace`;
      ctx.fillText('MAX GR 30.4T', 32 * s, 134 * s);
    } else if (pattern === 'wetdock') {
      // Rain-slicked weathered concrete quay slab with dark damp puddles, tire tracks, oil stains & joint seams
      const step = 128 * s;
      for (let i = 0; i < 480; i++) {
        const d = (rng() - 0.5) * 26;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.26);
        ctx.fillRect(rng() * size, rng() * size, (3 + rng() * 8) * s, (3 + rng() * 8) * s);
      }
      // Dark wet rain puddles & oil patches reflecting stormy overcast sky
      for (let i = 0; i < 16; i++) {
        const px = rng() * size, py = rng() * size;
        const rx = (28 + rng() * 72) * s, ry = (18 + rng() * 48) * s;
        ctx.fillStyle = rng() > 0.35 ? 'rgba(22,30,38,0.34)' : 'rgba(66,86,104,0.22)';
        ctx.beginPath(); ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      // Rusty surface staining near concrete slab joints
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = 'rgba(104,48,24,0.20)';
        ctx.beginPath(); ctx.arc(rng() * size, rng() * size, (14 + rng() * 34) * s, 0, Math.PI * 2); ctx.fill();
      }
      // Heavy precast expansion joints & weathered drainage seam
      ctx.strokeStyle = 'rgba(18,24,30,0.62)';
      ctx.lineWidth = Math.max(2, 3.5 * s);
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
      // Subtle wet bevel highlight along slab edges
      ctx.strokeStyle = 'rgba(176,198,216,0.22)';
      ctx.lineWidth = Math.max(1, 2 * s);
      for (let i = 0; i < size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i + 3 * s); ctx.lineTo(size, i + 3 * s); ctx.stroke();
      }
    } else if (pattern === 'shipdeck') {
      // Heavily weathered non-skid welded steel freighter deck with rust welds, rain sheen & hatch seams
      const pw = 128 * s, ph = 64 * s;
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 4; col++) {
          const shift = (rng() - 0.5) * 14;
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift);
          ctx.fillRect(col * pw + 2 * s, row * ph + 2 * s, pw - 4 * s, ph - 4 * s);
        }
      }
      // Fine non-skid steel diamond grit & wet rain streaks
      for (let i = 0; i < 360; i++) {
        const d = (rng() - 0.5) * 24;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.25);
        ctx.fillRect(rng() * size, rng() * size, 4 * s, 4 * s);
      }
      // Oxidized rust patches & salt-worn paint scuffs along deck welds
      for (let i = 0; i < 32; i++) {
        const rx = rng() * size, ry = rng() * size;
        ctx.fillStyle = rng() > 0.4 ? 'rgba(116,49,24,0.42)' : 'rgba(78,34,18,0.36)';
        ctx.beginPath(); ctx.ellipse(rx, ry, (14 + rng() * 44) * s, (8 + rng() * 24) * s, rng() * 3.14, 0, Math.PI * 2); ctx.fill();
      }
      // Welded steel plate seams & rivet dots
      ctx.strokeStyle = 'rgba(16,22,28,0.68)';
      ctx.lineWidth = Math.max(1.5, 2.8 * s);
      for (let x = 0; x <= size; x += pw) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
      }
      for (let y = 0; y <= size; y += ph) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      }
      // Wet specular highlight lines along welded seams
      ctx.strokeStyle = 'rgba(165,192,214,0.22)';
      ctx.lineWidth = Math.max(1, 1.5 * s);
      for (let y = 0; y < size; y += ph) {
        ctx.beginPath(); ctx.moveTo(0, y + 3 * s); ctx.lineTo(size, y + 3 * s); ctx.stroke();
      }
    } else if (pattern === 'rusthull') {
      // Ocean freighter welded hull plates with cascading rust streaks & sea-salt crust
      const ph = 64 * s, pw = 128 * s;
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 64 * s;
        for (let x = -pw; x < size + pw; x += pw) {
          const shift = (rng() - 0.5) * 14;
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift);
          ctx.fillRect(x + off + 1.5 * s, row * ph + 1.5 * s, pw - 3 * s, ph - 3 * s);
        }
      }
      // Heavy cascading rust streaks from deck scuppers & weld beads
      for (let i = 0; i < 42; i++) {
        const sx = rng() * size;
        const sy = rng() * size * 0.5;
        const sh = (60 + rng() * 230) * s;
        const rg = ctx.createLinearGradient(0, sy, 0, sy + sh);
        rg.addColorStop(0, 'rgba(128,50,22,0.64)');
        rg.addColorStop(0.55, 'rgba(94,38,18,0.34)');
        rg.addColorStop(1, 'rgba(94,38,18,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(sx, sy, (3 + rng() * 9) * s, sh);
      }
      // Salt-spray tide crust along bottom third
      const salt = ctx.createLinearGradient(0, size * 0.65, 0, size);
      salt.addColorStop(0, 'rgba(195,204,210,0)');
      salt.addColorStop(1, 'rgba(182,194,202,0.28)');
      ctx.fillStyle = salt;
      ctx.fillRect(0, size * 0.65, size, size * 0.35);
      // Welded strake seams
      ctx.strokeStyle = 'rgba(12,16,22,0.65)';
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      for (let y = 0; y <= size; y += ph) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      }
    } else if (pattern === 'rustbridge') {
      // Weathered white-gray marine accommodation bulkhead with panel seams, rust drips & louvered vents
      const pw = 128 * s, ph = 128 * s;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const shift = (rng() - 0.5) * 10;
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift);
          ctx.fillRect(col * pw + 2 * s, row * ph + 2 * s, pw - 4 * s, ph - 4 * s);
        }
      }
      // Rain-streaked rust drips beneath bulkhead seams & portholes
      for (let i = 0; i < 28; i++) {
        const sx = rng() * size;
        const sy = Math.floor(rng() * 4) * ph;
        const sh = (36 + rng() * 96) * s;
        const rg = ctx.createLinearGradient(0, sy, 0, sy + sh);
        rg.addColorStop(0, 'rgba(124,56,28,0.46)');
        rg.addColorStop(1, 'rgba(124,56,28,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(sx, sy, (2.5 + rng() * 6) * s, sh);
      }
      // Subtle maritime deck grime band at bottom of each story
      for (let row = 0; row < 4; row++) {
        ctx.fillStyle = 'rgba(42,50,58,0.22)';
        ctx.fillRect(0, (row + 1) * ph - 14 * s, size, 14 * s);
      }
      ctx.strokeStyle = 'rgba(48,56,64,0.45)';
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      for (let i = 0; i <= size; i += pw) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
    } else if (pattern === 'stormwater') {
      // Stormy North-Atlantic choppy ocean swells with wind-blown whitecaps & cold sky sheen
      for (let i = 0; i < 90; i++) {
        const wx = rng() * size, wy = rng() * size;
        const rw = (36 + rng() * 98) * s, rh = (6 + rng() * 18) * s;
        const bright = rng() > 0.45;
        ctx.fillStyle = bright
          ? rgbStr(base.r + 22, base.g + 30, base.b + 36, 0.34)
          : rgbStr(base.r - 14, base.g - 16, base.b - 14, 0.44);
        ctx.beginPath(); ctx.ellipse(wx, wy, rw, rh, (rng() - 0.5) * 0.25, 0, Math.PI * 2); ctx.fill();
      }
      // Crisp wind-blown sea foam crests & choppy specular glints
      for (let i = 0; i < 42; i++) {
        const fx = rng() * size, fy = rng() * size;
        const fl = (16 + rng() * 44) * s;
        ctx.strokeStyle = rng() > 0.35 ? 'rgba(176,204,222,0.34)' : 'rgba(220,236,246,0.46)';
        ctx.lineWidth = Math.max(1.5, (1.5 + rng() * 2.5) * s);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx + fl * 0.5, fy - 5 * s, fx + fl, fy + 2 * s);
        ctx.stroke();
      }
    } else if (pattern === 'conveyor') {
      // Ribbed industrial baggage conveyor rubber slats with high-readability accent guide rails
      const slat = 32 * s;
      for (let y = 0; y < size; y += slat) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(0, y, size, 4 * s);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(0, y + 4 * s, size, 3 * s);
      }
      // Crisp center guide chevrons in accentHex (apex toward smaller canvas Y = +V = travel direction)
      ctx.strokeStyle = rgbStr(acc.r, acc.g, acc.b, 0.86);
      ctx.lineWidth = Math.max(4, 8 * s);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const step = 128 * s;
      for (let y = 26 * s; y < size; y += step) {
        ctx.beginPath();
        ctx.moveTo(size * 0.26, y + 56 * s);
        ctx.lineTo(size * 0.5, y);
        ctx.lineTo(size * 0.74, y + 56 * s);
        ctx.stroke();
      }
      // Crisp side track trim rails
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.85);
      ctx.fillRect(0, 0, 14 * s, size);
      ctx.fillRect(size - 14 * s, 0, 14 * s, size);
    } else if (pattern === 'wettarmac') {
      // Rain-drenched airport tarmac asphalt with moonlit puddles, expansion joints, rubber streaks & moss cracks
      const step = 128 * s;
      for (let i = 0; i < 620; i++) {
        const d = (rng() - 0.5) * 24;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.30);
        ctx.fillRect(rng() * size, rng() * size, (2 + rng() * 6) * s, (2 + rng() * 6) * s);
      }
      // Glossy rainwater puddle reflections catching cool moonlit storm sky
      for (let i = 0; i < 14; i++) {
        const px = rng() * size, py = rng() * size;
        const rx = (28 + rng() * 64) * s, ry = (16 + rng() * 40) * s;
        ctx.fillStyle = rng() > 0.4 ? 'rgba(54,84,116,0.28)' : 'rgba(18,26,36,0.42)';
        ctx.beginPath(); ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      // Tar-sealed concrete apron joints + subtle overgrown olive moss tufts in cracks
      ctx.strokeStyle = 'rgba(10,14,18,0.68)';
      ctx.lineWidth = Math.max(2, 3.5 * s);
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
      for (let i = 0; i < 24; i++) {
        const onH = rng() > 0.5;
        const gx = onH ? rng() * size : Math.floor(rng() * 4) * step + (rng() - 0.5) * 8 * s;
        const gy = onH ? Math.floor(rng() * 4) * step + (rng() - 0.5) * 8 * s : rng() * size;
        ctx.fillStyle = rng() > 0.4 ? 'rgba(48,88,50,0.48)' : 'rgba(66,104,54,0.36)';
        ctx.beginPath(); ctx.ellipse(gx, gy, (6 + rng() * 14) * s, (3 + rng() * 7) * s, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'terrazzo_ruin') {
      // Abandoned international airport polished terrazzo tile with brass grid, cracks, damp water leaks & moss grout
      const tile = 64 * s;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const d = (rng() - 0.5) * 18;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.34);
          ctx.fillRect(x, y, tile, tile);
        }
      }
      // Terrazzo marble aggregate chips
      for (let i = 0; i < 520; i++) {
        const bright = rng() > 0.45 ? 34 : -28;
        ctx.fillStyle = rgbStr(base.r + bright, base.g + bright, base.b + bright, 0.32);
        ctx.fillRect(rng() * size, rng() * size, (2 + rng() * 4) * s, (2 + rng() * 4) * s);
      }
      // Geometric brass/dark grout dividers
      ctx.strokeStyle = 'rgba(26,32,38,0.48)';
      ctx.lineWidth = Math.max(1.5, 2.2 * s);
      for (let i = 0; i <= size; i += tile) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
      // Cracked tiles, muddy footprints, damp rain leaks & creeping moss in grout lines
      ctx.strokeStyle = 'rgba(16,20,24,0.62)';
      ctx.lineWidth = Math.max(1, 2 * s);
      for (let i = 0; i < 12; i++) {
        let cx = rng() * size, cy = rng() * size;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += (rng() - 0.5) * 44 * s; cy += (rng() - 0.5) * 44 * s;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 18; i++) {
        const mx = Math.floor(rng() * 8) * tile + (rng() - 0.5) * 10 * s;
        const my = rng() * size;
        ctx.fillStyle = rng() > 0.35 ? 'rgba(42,76,46,0.38)' : 'rgba(22,30,38,0.30)';
        ctx.beginPath(); ctx.ellipse(mx, my, (8 + rng() * 18) * s, (5 + rng() * 12) * s, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'term_panel') {
      // Weathered modernist airport interior cladding with aluminum reveals, rain leak stains & mildew/moss streaks
      const rowH = 96 * s, colW = 128 * s;
      for (let y = 0; y < size; y += rowH) {
        for (let x = 0; x < size; x += colW) {
          const d = (rng() - 0.5) * 16;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.28);
          ctx.fillRect(x, y, colW, rowH);
        }
      }
      // Subtle lower concourse accent wainscot band
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.24);
      ctx.fillRect(0, size * 0.74, size, size * 0.26);
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.52);
      ctx.fillRect(0, size * 0.73, size, 6 * s);
      // Architectural aluminum panel reveal seams
      ctx.strokeStyle = 'rgba(20,28,36,0.46)';
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      for (let y = 0; y <= size; y += rowH) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
      for (let x = 0; x <= size; x += colW) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke(); }
      // Vertical rain-leak grime & post-apocalyptic algae/moss drips from roof seams
      for (let i = 0; i < 28; i++) {
        const sx = rng() * size;
        const sh = (40 + rng() * 190) * s;
        const sw = (4 + rng() * 14) * s;
        ctx.fillStyle = rng() > 0.35 ? 'rgba(20,28,32,0.22)' : 'rgba(42,74,44,0.28)';
        ctx.fillRect(sx, 0, sw, sh);
      }
    } else if (pattern === 'overgrown_roof') {
      // Rain-slicked tar-and-gravel airport roof membrane with standing puddles, bitumen seams & moss patches
      for (let i = 0; i < 540; i++) {
        const d = (rng() - 0.5) * 28;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.34);
        ctx.fillRect(rng() * size, rng() * size, (2 + rng() * 6) * s, (2 + rng() * 6) * s);
      }
      // Tar seam membrane strips
      ctx.fillStyle = 'rgba(14,18,24,0.52)';
      for (let x = 0; x < size; x += 128 * s) ctx.fillRect(x, 0, 8 * s, size);
      // Standing storm puddles reflecting moonlight
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = 'rgba(62,92,126,0.28)';
        ctx.beginPath(); ctx.ellipse(rng() * size, rng() * size, (24 + rng() * 54) * s, (16 + rng() * 36) * s, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
      // Creeping wild roof moss & weeds
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = rng() > 0.45 ? 'rgba(44,84,46,0.52)' : 'rgba(66,104,52,0.40)';
        ctx.beginPath(); ctx.ellipse(rng() * size, rng() * size, (12 + rng() * 30) * s, (8 + rng() * 20) * s, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'tunnel_tile') {
      // Grimy underground baggage-sorting concrete & subway tile with damp seepage & safety stripe
      const bw = 64 * s, bh = 32 * s;
      for (let y = 0; y < size; y += bh) {
        const off = ((Math.round(y / bh) % 2) * bw * 0.5);
        for (let x = -bw; x < size + bw; x += bw) {
          const d = (rng() - 0.5) * 20;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.28);
          ctx.fillRect(x + off, y, bw - 2 * s, bh - 2 * s);
        }
      }
      // Industrial hazard guide stripe along lower third
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.55);
      ctx.fillRect(0, size * 0.72, size, 18 * s);
      ctx.fillStyle = 'rgba(18,22,26,0.58)';
      for (let x = -size; x < size * 2; x += 40 * s) {
        ctx.beginPath();
        ctx.moveTo(x, size * 0.72);
        ctx.lineTo(x + 18 * s, size * 0.72);
        ctx.lineTo(x + 6 * s, size * 0.72 + 18 * s);
        ctx.lineTo(x - 12 * s, size * 0.72 + 18 * s);
        ctx.closePath(); ctx.fill();
      }
      // Damp underground water streaks & rust stains
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = rng() > 0.4 ? 'rgba(18,24,30,0.28)' : 'rgba(92,50,24,0.22)';
        ctx.fillRect(rng() * size, 0, (5 + rng() * 14) * s, (60 + rng() * 220) * s);
      }
    } else if (pattern === 'airliner_hull') {
      // Riveted aerospace aluminum skin with panel seams, subtle soot scorch & rain streaks
      const rowH = 64 * s, colW = 128 * s;
      for (let y = 0; y < size; y += rowH) {
        for (let x = 0; x < size; x += colW) {
          const d = (rng() - 0.5) * 14;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.26);
          ctx.fillRect(x, y, colW, rowH);
        }
      }
      ctx.strokeStyle = 'rgba(30,38,48,0.44)';
      ctx.lineWidth = Math.max(1.5, 2 * s);
      for (let y = 0; y <= size; y += rowH) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
      for (let x = 0; x <= size; x += colW) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke(); }
      // Rivet rows along seams
      ctx.fillStyle = 'rgba(42,52,64,0.42)';
      for (let y = 6 * s; y < size; y += rowH) {
        for (let x = 8 * s; x < size; x += 16 * s) {
          ctx.fillRect(x, y, 2.5 * s, 2.5 * s);
        }
      }
      // Rain soot & crash grime streaks
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(26,30,36,0.20)' : 'rgba(64,48,34,0.16)';
        ctx.fillRect(rng() * size, rng() * size * 0.5, (4 + rng() * 16) * s, (30 + rng() * 140) * s);
      }
    } else if (pattern === 'airliner_wing') {
      // Riveted aircraft aluminum wing plating with inspection hatches, hydraulic grime & NO STEP outline
      const step = 96 * s;
      ctx.strokeStyle = 'rgba(24,32,40,0.48)';
      ctx.lineWidth = Math.max(1.5, 2.2 * s);
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      }
      // Hydraulic oil streaks flowing chordwise
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = 'rgba(22,26,32,0.22)';
        ctx.fillRect(rng() * size, rng() * size, (2 + rng() * 5) * s, (28 + rng() * 90) * s);
      }
      // Subtle red-outline aviation stencil box
      ctx.strokeStyle = 'rgba(186,62,48,0.44)';
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.strokeRect(48 * s, 48 * s, 140 * s, 44 * s);
      ctx.strokeRect(296 * s, 280 * s, 140 * s, 44 * s);
    } else if (pattern === 'hangar_corrugated') {
      // Weathered corrugated teal-slate aircraft hangar steel siding with rain rust & rib shadows
      const rib = 24 * s;
      for (let x = 0; x < size; x += rib) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, 0, rib * 0.36, size);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + rib * 0.36, 0, rib * 0.24, size);
      }
      // Horizontal structural girt bolts
      ctx.fillStyle = 'rgba(16,22,28,0.44)';
      for (let y = 0; y < size; y += 128 * s) ctx.fillRect(0, y, size, 5 * s);
      // Rain-washed rust bleed & mossy lower grime
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = rng() > 0.35 ? 'rgba(116,52,24,0.34)' : 'rgba(38,68,42,0.26)';
        ctx.fillRect(rng() * size, rng() * size * 0.65, (6 + rng() * 18) * s, (40 + rng() * 160) * s);
      }
    } else if (pattern === 'atc_cladding') {
      // Architectural fluted concrete & weathered panel cladding for Air Traffic Control tower
      const band = 64 * s;
      for (let y = 0; y < size; y += band) {
        const d = (rng() - 0.5) * 16;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.28);
        ctx.fillRect(0, y, size, band);
        ctx.fillStyle = 'rgba(16,22,28,0.44)';
        ctx.fillRect(0, y, size, 4 * s);
      }
      for (let x = 0; x < size; x += 32 * s) {
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(x, 0, 4 * s, size);
      }
      // Weathering & algae drips
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(22,30,36,0.24)' : 'rgba(46,74,48,0.28)';
        ctx.fillRect(rng() * size, 0, (6 + rng() * 16) * s, (50 + rng() * 180) * s);
      }
    } else if (pattern === 'quarantine_tarp') {
      // Heavy ribbed emergency quarantine barricade / hazard vinyl with diagonal caution band & grime
      for (let y = 0; y < size; y += 16 * s) {
        ctx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
        ctx.fillRect(0, y, size, 8 * s);
      }
      // Diagonal worn hazard caution stripe across middle band
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.62);
      ctx.fillRect(0, size * 0.42, size, 52 * s);
      ctx.fillStyle = 'rgba(18,22,26,0.72)';
      for (let x = -size; x < size * 2; x += 56 * s) {
        ctx.beginPath();
        ctx.moveTo(x, size * 0.42);
        ctx.lineTo(x + 26 * s, size * 0.42);
        ctx.lineTo(x + 2 * s, size * 0.42 + 52 * s);
        ctx.lineTo(x - 24 * s, size * 0.42 + 52 * s);
        ctx.closePath(); ctx.fill();
      }
      // Rain grime & crease wear
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = 'rgba(18,22,26,0.22)';
        ctx.fillRect(rng() * size, rng() * size, (12 + rng() * 44) * s, (6 + rng() * 24) * s);
      }
    } else if (pattern === 'moss_foliage') {
      // Lush layered post-apocalyptic ivy, moss & fern foliage clusters
      for (let i = 0; i < 340; i++) {
        const lx = rng() * size, ly = rng() * size;
        const rx = (6 + rng() * 16) * s, ry = (4 + rng() * 10) * s;
        const pick = rng();
        ctx.fillStyle = pick > 0.68
          ? rgbStr(base.r + 32, base.g + 46, base.b + 18, 0.78)
          : (pick > 0.32 ? rgbStr(base.r + 8, base.g + 16, base.b + 6, 0.76) : rgbStr(base.r - 22, base.g - 26, base.b - 14, 0.80));
        ctx.beginPath();
        ctx.ellipse(lx, ly, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle vine stems weaving through leaves
      ctx.strokeStyle = 'rgba(28,44,24,0.65)';
      ctx.lineWidth = Math.max(2, 3 * s);
      for (let i = 0; i < 10; i++) {
        let vx = rng() * size, vy = 0;
        ctx.beginPath(); ctx.moveTo(vx, vy);
        for (let k = 0; k < 6; k++) {
          vx += (rng() - 0.5) * 48 * s; vy += size / 6;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
    } else if (pattern === 'groomed_snow') {
      // Authentic alpine ski-piste corduroy snow ridges with soft wind-packed drifts & subtle frost sparkle
      const ridge = 10 * s;
      for (let x = 0; x < size; x += ridge) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(x, 0, ridge * 0.42, size);
        ctx.fillStyle = rgbStr(base.r - 22, base.g - 16, base.b - 6, 0.22);
        ctx.fillRect(x + ridge * 0.42, 0, ridge * 0.48, size);
      }
      // Wind-swept snow drifts breaking up repetition cleanly
      for (let i = 0; i < 24; i++) {
        const dx = rng() * size, dy = rng() * size;
        const rx = (46 + rng() * 110) * s, ry = (16 + rng() * 38) * s;
        ctx.fillStyle = rng() > 0.45
          ? rgbStr(base.r + 14, base.g + 12, base.b + 10, 0.24)
          : rgbStr(acc.r, acc.g, acc.b, 0.22);
        ctx.beginPath(); ctx.ellipse(dx, dy, rx, ry, (rng() - 0.5) * 0.32, 0, Math.PI * 2); ctx.fill();
      }
      // Subtle crystalline alpine snow grain
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.28)' : rgbStr(base.r - 18, base.g - 14, base.b - 6, 0.18);
        ctx.fillRect(rng() * size, rng() * size, (1.5 + rng() * 2.5) * s, (1.5 + rng() * 2.5) * s);
      }
    } else if (pattern === 'alpine_larch') {
      // South-Tyrol weathered golden larch timber resort cladding with recessed plank joints, grain & frost rim
      const plankW = 42.66 * s;
      for (let x = 0; x < size; x += plankW) {
        const shift = (rng() - 0.5) * 24;
        ctx.fillStyle = rgbStr(base.r + shift, base.g + shift * 0.85, base.b + shift * 0.65);
        ctx.fillRect(x, 0, plankW - 3 * s, size);
        // Recessed vertical shadow reveal between larch slats
        ctx.fillStyle = rgbStr(base.r - 48, base.g - 42, base.b - 34, 0.82);
        ctx.fillRect(x + plankW - 3 * s, 0, 3 * s, size);
        // Warm organic timber grain streaks
        ctx.strokeStyle = rgbStr(base.r - 22, base.g - 20, base.b - 16, 0.28);
        ctx.lineWidth = Math.max(1, 1.4 * s);
        for (let k = 0; k < 4; k++) {
          const gx = x + (6 + k * 8) * s;
          ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx + (rng() - 0.5) * 6 * s, size); ctx.stroke();
        }
      }
      // Subtle horizontal timber batten course seams & faint alpine snow-dust lip
      ctx.fillStyle = 'rgba(24,18,12,0.42)';
      for (let y = 0; y < size; y += 170.66 * s) {
        ctx.fillRect(0, y, size, 3.5 * s);
        ctx.fillStyle = 'rgba(232,240,248,0.16)';
        ctx.fillRect(0, y + 3.5 * s, size, 4 * s);
        ctx.fillStyle = 'rgba(24,18,12,0.42)';
      }
    } else if (pattern === 'brutalist_frost') {
      // Cold-War board-formed brutalist mountain concrete with horizontal tie-rod formwork, thaw streaks & frost crust
      const panelH = 85.33 * s, panelW = 128 * s;
      for (let y = 0; y < size; y += panelH) {
        for (let x = 0; x < size; x += panelW) {
          const shift = (rng() - 0.5) * 18;
          ctx.fillStyle = rgbStr(base.r + shift, base.g + shift, base.b + shift * 1.05);
          ctx.fillRect(x + 2 * s, y + 2 * s, panelW - 4 * s, panelH - 4 * s);
        }
      }
      // Subtle board-form horizontal wood-imprint striations
      for (let y = 0; y < size; y += 14 * s) {
        ctx.fillStyle = (Math.floor(y / (14 * s)) % 2 === 0) ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y, size, 7 * s);
      }
      // Crisp formwork seams & precast tie-rod holes
      ctx.strokeStyle = 'rgba(18,24,32,0.52)';
      ctx.lineWidth = Math.max(1.5, 2.4 * s);
      for (let y = 0; y <= size; y += panelH) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke(); }
      for (let x = 0; x <= size; x += panelW) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke(); }
      ctx.fillStyle = 'rgba(14,20,28,0.58)';
      for (let y = panelH * 0.5; y < size; y += panelH) {
        for (let x = 32 * s; x < size; x += 64 * s) {
          ctx.beginPath(); ctx.arc(x, y, 3.0 * s, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Vertical snow-melt water streaks & frost-crusted lower trim
      for (let i = 0; i < 24; i++) {
        const sx = rng() * size, sh = (50 + rng() * 190) * s;
        ctx.fillStyle = rng() > 0.35 ? 'rgba(18,24,32,0.20)' : 'rgba(196,216,236,0.16)';
        ctx.fillRect(sx, 0, (4 + rng() * 12) * s, sh);
      }
      const frost = ctx.createLinearGradient(0, size * 0.78, 0, size);
      frost.addColorStop(0, 'rgba(216,232,248,0)');
      frost.addColorStop(1, 'rgba(216,232,248,0.28)');
      ctx.fillStyle = frost;
      ctx.fillRect(0, size * 0.78, size, size * 0.22);
    } else if (pattern === 'alpine_rock') {
      // Craggy high-altitude granite cliff face with angular strata seams & wind-packed snow ledges
      for (let i = 0; i < 42; i++) {
        const rx = rng() * size, ry = rng() * size;
        const rw = (36 + rng() * 96) * s, rh = (22 + rng() * 68) * s;
        const d = (rng() - 0.5) * 34;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d * 1.08, 0.56);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + rw * 0.65, ry - rh * 0.2);
        ctx.lineTo(rx + rw, ry + rh * 0.45);
        ctx.lineTo(rx + rw * 0.25, ry + rh);
        ctx.closePath(); ctx.fill();
      }
      // Deep alpine granite fracture cracks
      ctx.strokeStyle = 'rgba(12,16,24,0.58)';
      ctx.lineWidth = Math.max(1.5, 2.5 * s);
      for (let i = 0; i < 16; i++) {
        let fx = rng() * size, fy = rng() * size;
        ctx.beginPath(); ctx.moveTo(fx, fy);
        for (let k = 0; k < 4; k++) {
          fx += (rng() - 0.35) * 60 * s; fy += (rng() - 0.5) * 42 * s;
          ctx.lineTo(fx, fy);
        }
        ctx.stroke();
      }
      // Wind-driven snow shelves clinging to granite ledges
      for (let i = 0; i < 18; i++) {
        const sx = rng() * size, sy = rng() * size;
        ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.44);
        ctx.beginPath(); ctx.ellipse(sx, sy, (22 + rng() * 54) * s, (5 + rng() * 12) * s, (rng() - 0.5) * 0.25, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'tunnel_vault') {
      // Heavy ribbed mountain ski-tunnel concrete lining with expansion joints, frost seepage & orange reflector band
      const bay = 128 * s;
      for (let x = 0; x < size; x += bay) {
        const d = (rng() - 0.5) * 14;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d * 1.05);
        ctx.fillRect(x, 0, bay - 3 * s, size);
        ctx.fillStyle = 'rgba(14,18,26,0.58)';
        ctx.fillRect(x + bay - 3 * s, 0, 3 * s, size);
      }
      // Damp ice seepage streaks running down tunnel walls
      for (let i = 0; i < 28; i++) {
        ctx.fillStyle = rng() > 0.4 ? 'rgba(18,26,36,0.26)' : 'rgba(182,208,232,0.18)';
        ctx.fillRect(rng() * size, 0, (4 + rng() * 14) * s, (60 + rng() * 220) * s);
      }
      // Subtle high-visibility alpine tunnel guide stripe at lower third
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.62);
      ctx.fillRect(0, size * 0.76, size, 12 * s);
      ctx.fillStyle = 'rgba(220,234,248,0.22)';
      ctx.fillRect(0, size * 0.86, size, size * 0.14);
    } else if (pattern === 'zellige') {
      // Moroccan cobalt & turquoise star-and-cross zellige mosaic tilework
      const cell = 64 * s;
      ctx.fillStyle = rgbStr(base.r * 0.72, base.g * 0.72, base.b * 0.78);
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const cx = x + cell * 0.5;
          const cy = y + cell * 0.5;
          const d = (rng() - 0.5) * 18;
          // Outer glazed ceramic square
          ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d);
          ctx.fillRect(x + 3 * s, y + 3 * s, cell - 6 * s, cell - 6 * s);
          // 8-point geometric star diamond medallion
          ctx.fillStyle = rgbStr(acc.r + d * 0.6, acc.g + d * 0.6, acc.b + d * 0.6);
          ctx.beginPath();
          ctx.moveTo(cx, y + 8 * s);
          ctx.lineTo(x + cell - 8 * s, cy);
          ctx.lineTo(cx, y + cell - 8 * s);
          ctx.lineTo(x + 8 * s, cy);
          ctx.closePath();
          ctx.fill();
          // Cream ceramic center star dot
          ctx.fillStyle = 'rgba(246,236,214,0.82)';
          ctx.fillRect(cx - 5 * s, cy - 5 * s, 10 * s, 10 * s);
        }
      }
      ctx.strokeStyle = 'rgba(232,222,202,0.42)';
      ctx.lineWidth = Math.max(1, 2 * s);
      for (let i = 0; i <= size; i += cell) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
      }
    } else if (pattern === 'bazaar_fabric') {
      // Woven Moroccan souk tapestry & striped canopy cloth
      const stripe = 32 * s;
      for (let y = 0; y < size; y += stripe) {
        const idx = Math.round(y / stripe);
        const isAcc = idx % 3 === 0;
        const d = (rng() - 0.5) * 14;
        ctx.fillStyle = isAcc
          ? rgbStr(acc.r + d, acc.g + d, acc.b + d)
          : rgbStr(base.r + d, base.g + d, base.b + d);
        ctx.fillRect(0, y, size, stripe);
        if (idx % 3 === 1) {
          ctx.fillStyle = 'rgba(255,216,138,0.34)';
          ctx.fillRect(0, y + stripe * 0.42, size, 4 * s);
        }
      }
      // Subtle woven thread grain
      ctx.fillStyle = 'rgba(18,12,10,0.12)';
      for (let x = 0; x < size; x += 8 * s) ctx.fillRect(x, 0, 2 * s, size);
    } else if (pattern === 'arab_cobble') {
      // Moonlit desert limestone courtyard flagstones with worn warm sand grout
      const rowH = 64 * s;
      const colW = 96 * s;
      ctx.fillStyle = rgbStr(base.r * 0.58, base.g * 0.56, base.b * 0.52);
      ctx.fillRect(0, 0, size, size);
      for (let r = 0; r * rowH < size; r++) {
        const y = r * rowH;
        const off = (r % 2) * (colW * 0.5);
        for (let x = -colW; x < size + colW; x += colW) {
          const d = (rng() - 0.5) * 20;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d * 0.95, base.b + d * 0.9);
          ctx.fillRect(x + off + 3 * s, y + 3 * s, colW - 6 * s, rowH - 6 * s);
        }
      }
      // Subtle turquoise/amber courtyard border inlay band
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.22);
      ctx.fillRect(0, size * 0.48, size, 8 * s);
    } else if (pattern === 'killhouse_dirt') {
      // Compacted desert live-fire proving-ground dirt with gravel scuffs, tire ruts & spent brass flecks
      for (let i = 0; i < 42; i++) {
        const px = rng() * size;
        const py = rng() * size;
        const rx = (28 + rng() * 88) * s;
        const ry = (18 + rng() * 52) * s;
        const d = (rng() - 0.5) * 22;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d * 0.94, base.b + d * 0.86, 0.30);
        ctx.fillRect(px - rx * 0.5, py - ry * 0.5, rx, ry);
      }
      // Subtle parallel military truck tire track ruts
      ctx.fillStyle = rgbStr(base.r - 22, base.g - 20, base.b - 18, 0.22);
      ctx.fillRect(0, size * 0.24, size, 30 * s);
      ctx.fillRect(0, size * 0.68, size, 30 * s);
      ctx.fillStyle = rgbStr(base.r - 32, base.g - 30, base.b - 26, 0.24);
      for (let x = 0; x < size; x += 22 * s) {
        ctx.fillRect(x, size * 0.25, 10 * s, 26 * s);
        ctx.fillRect(x + 11 * s, size * 0.69, 10 * s, 26 * s);
      }
      // Scattered pebbles & tiny brass shell casing glints
      for (let i = 0; i < 95; i++) {
        const gx = rng() * size, gy = rng() * size;
        const rad = (1.2 + rng() * 2.4) * s;
        ctx.fillStyle = i % 11 === 0
          ? 'rgba(218,178,92,0.52)'
          : rgbStr(base.r - 28 + rng() * 44, base.g - 26 + rng() * 42, base.b - 24 + rng() * 38, 0.44);
        ctx.fillRect(gx, gy, rad, rad * 0.8);
      }
    } else if (pattern === 'ballistic_plywood') {
      // Framed tactical live-fire plywood sheets with wood grain, vertical 2x4 studs & bullet-hole groupings
      const sheetW = 128 * s;
      for (let x = 0; x < size; x += sheetW) {
        const d = (rng() - 0.5) * 18;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d * 0.92, base.b + d * 0.82);
        ctx.fillRect(x, 0, sheetW, size);
        // Horizontal wood grain fibers
        for (let g = 0; g < 16; g++) {
          const gy = rng() * size;
          ctx.fillStyle = rgbStr(base.r - 24, base.g - 22, base.b - 18, 0.16);
          ctx.fillRect(x, gy, sheetW, (1.5 + rng() * 3) * s);
        }
        // Timber framing seam & top/bottom cross-batten
        ctx.fillStyle = rgbStr(base.r - 44, base.g - 42, base.b - 36, 0.72);
        ctx.fillRect(x, 0, 7 * s, size);
        ctx.fillRect(x, size * 0.48, sheetW, 8 * s);
        // Nail head rivets along studs
        ctx.fillStyle = 'rgba(28,26,24,0.68)';
        for (let ny = 24 * s; ny < size; ny += 64 * s) {
          ctx.beginPath(); ctx.arc(x + 3.5 * s, ny, 2.2 * s, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Subtle bullet-impact splinter pockmarks
      for (let b = 0; b < 22; b++) {
        const bx = rng() * size, by = rng() * size;
        ctx.fillStyle = 'rgba(24,18,14,0.72)';
        ctx.beginPath(); ctx.arc(bx, by, (2.2 + rng() * 2.5) * s, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgbStr(base.r + 36, base.g + 30, base.b + 20, 0.45);
        ctx.lineWidth = Math.max(1, 1.4 * s);
        ctx.beginPath(); ctx.arc(bx, by, (4.2 + rng() * 2.5) * s, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (pattern === 'blast_concrete') {
      // Precast military T-wall concrete with vertical slab joints, rebar tie pockets & tactical range stripe
      const slabW = 128 * s;
      for (let x = 0; x < size; x += slabW) {
        const d = (rng() - 0.5) * 14;
        ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d);
        ctx.fillRect(x, 0, slabW, size);
        // Vertical expansion joint + subtle water streak
        ctx.fillStyle = rgbStr(base.r - 42, base.g - 42, base.b - 40, 0.65);
        ctx.fillRect(x, 0, 4 * s, size);
        ctx.fillStyle = rgbStr(base.r - 22, base.g - 22, base.b - 20, 0.24);
        ctx.fillRect(x + 4 * s, 0, 12 * s, size * (0.4 + rng() * 0.45));
        // Lifting lug recesses
        ctx.fillStyle = 'rgba(22,26,30,0.58)';
        ctx.fillRect(x + slabW * 0.45, 34 * s, 14 * s, 10 * s);
        ctx.fillRect(x + slabW * 0.45, size - 54 * s, 14 * s, 10 * s);
      }
      // Subtle horizontal form-seam
      ctx.fillStyle = rgbStr(base.r - 30, base.g - 30, base.b - 28, 0.42);
      ctx.fillRect(0, size * 0.5, size, 3 * s);
      if (accentHex != null && accentHex !== baseHex) {
        ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b, 0.72);
        ctx.fillRect(0, size * 0.76, size, 16 * s);
      }
    } else if (pattern === 'sandbag_wall') {
      // Stacked woven burlap sandbags in staggered tactical masonry courses
      const bagH = 42.66 * s;
      const bagW = 128 * s;
      ctx.fillStyle = rgbStr(base.r - 48, base.g - 46, base.b - 42);
      ctx.fillRect(0, 0, size, size);
      for (let row = 0; row < 12; row++) {
        const y = row * bagH;
        const off = (row % 2) * (bagW * 0.5);
        for (let x = -bagW; x < size + bagW; x += bagW) {
          const d = (rng() - 0.5) * 18;
          ctx.fillStyle = rgbStr(base.r + d, base.g + d * 0.96, base.b + d * 0.88);
          ctx.beginPath();
          ctx.roundRect
            ? ctx.roundRect(x + off + 3 * s, y + 3 * s, bagW - 6 * s, bagH - 6 * s, 12 * s)
            : ctx.rect(x + off + 3 * s, y + 3 * s, bagW - 6 * s, bagH - 6 * s);
          ctx.fill();
          // Top pillow highlight & burlap stitch line
          ctx.fillStyle = rgbStr(base.r + 24, base.g + 22, base.b + 18, 0.30);
          ctx.fillRect(x + off + 14 * s, y + 6 * s, bagW - 28 * s, 6 * s);
          ctx.fillStyle = rgbStr(base.r - 34, base.g - 32, base.b - 28, 0.32);
          ctx.fillRect(x + off + 10 * s, y + bagH - 11 * s, bagW - 20 * s, 4 * s);
        }
      }
    } else if (pattern === 'rusted_scrap') {
      // Scorched oxidized sheet metal with rust blooms, chipped paint & weld ribs for Junkyard wrecks
      for (let i = 0; i < 36; i++) {
        const px = rng() * size, py = rng() * size;
        const rw = (24 + rng() * 96) * s, rh = (18 + rng() * 78) * s;
        const isRust = i % 3 === 0;
        ctx.fillStyle = isRust
          ? rgbStr(124 + rng() * 34, 58 + rng() * 22, 30 + rng() * 14, 0.44)
          : rgbStr(base.r - 22 + rng() * 32, base.g - 22 + rng() * 32, base.b - 22 + rng() * 32, 0.36);
        ctx.fillRect(px - rw * 0.5, py - rh * 0.5, rw, rh);
      }
      // Soot burn streaks & panel seam lines
      ctx.fillStyle = 'rgba(18,16,16,0.34)';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(rng() * size, 0, (14 + rng() * 34) * s, size);
      }
      ctx.strokeStyle = 'rgba(20,22,26,0.52)';
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.strokeRect(4 * s, 4 * s, size - 8 * s, size - 8 * s);
      ctx.beginPath(); ctx.moveTo(0, size * 0.5); ctx.lineTo(size, size * 0.5); ctx.stroke();
    } else if (pattern === 'hazard_culvert') {
      // Precast concrete lintel with high-visibility tactical amber/charcoal slide-breach chevron stripe
      ctx.fillStyle = rgbStr(base.r, base.g, base.b);
      ctx.fillRect(0, 0, size, size);
      // Lower 36% high-contrast amber/dark hazard chevron bar for instant slide-portal readability
      const barY = size * 0.62;
      const barH = size * 0.38;
      ctx.fillStyle = '#242930';
      ctx.fillRect(0, barY, size, barH);
      ctx.fillStyle = rgbStr(acc.r, acc.g, acc.b);
      const stripeW = 48 * s;
      for (let x = -size; x < size * 2; x += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(x, barY + barH);
        ctx.lineTo(x + stripeW, barY + barH);
        ctx.lineTo(x + stripeW + barH * 0.75, barY);
        ctx.lineTo(x + barH * 0.75, barY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(18,22,26,0.55)';
      ctx.fillRect(0, barY - 4 * s, size, 5 * s);
    }

    const tex = new T.CanvasTexture(c);
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    if (typeof renderer !== 'undefined' && renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
      const cap = (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) ? 2 : 4;
      tex.anisotropy = Math.min(cap, renderer.capabilities.getMaxAnisotropy());
    }
    _texCache.set(key, tex);
    return tex;
  }

  function isLowEndMode() {
    return isSoftGl() || (typeof isLowEndGpu !== 'undefined' && isLowEndGpu) || (typeof window !== 'undefined' && window.__velocityGfxProfile && window.__velocityGfxProfile.resolved === 'low');
  }

  function getMat(pattern, baseHex, opts) {
    const T = getTHREE();
    const o = opts || {};
    const roughness = o.roughness != null ? o.roughness : 0.86;
    const metalness = o.metalness != null ? o.metalness : 0.06;
    const tileSize = o.tileSize != null ? o.tileSize : 6;
    const accentHex = o.accentHex != null ? o.accentHex : baseHex;
    const seed = o.seed || 1;
    const useLambert = Boolean(isLowEndMode() && T && typeof T.MeshLambertMaterial === 'function');
    const emKey = o.emissive != null ? `${o.emissive}:${o.emissiveIntensity != null ? o.emissiveIntensity : 0.7}` : '0';
    const key = `${useLambert ? 'L' : 'S'}:${pattern}:${baseHex}:${accentHex}:${roughness.toFixed(2)}:${metalness.toFixed(2)}:${tileSize}:${o.opacity || 1}:${seed}:${emKey}`;
    if (_matCache.has(key)) return _matCache.get(key);

    const tex = (pattern && pattern !== 'solid') ? buildValorantTexture(pattern, baseHex, accentHex, seed) : null;
    const matCfg = useLambert
      ? { color: tex ? 0xffffff : baseHex }
      : { color: tex ? 0xffffff : baseHex, roughness, metalness };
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
    const mat = useLambert ? new T.MeshLambertMaterial(matCfg) : new T.MeshStandardMaterial(matCfg);
    mat.userData = mat.userData || {};
    if (tex) mat.userData.tileSize = tileSize;
    _matCache.set(key, mat);
    return mat;
  }

  // Procedural 3-stop Valorant sky dome (supports both daylight sun and stormy moonlit night skies!)
  function addSkyDome(group, spec) {
    const T = getTHREE();
    if (!T || !group) return null;
    const s = spec || {};
    const top = s.top || '#2e74c4';
    const mid = s.mid || '#82c0ea';
    const horizon = s.horizon || '#e8dfc9';
    const ground = s.ground || '#a89c88';
    const sunColor = s.sun || '#fff4d2';
    const isNight = !!s.night;
    const isSplitSunset = !!s.splitSunset;
    const isStarryDesert = !!s.starryDesertNight;
    const isNightOps = !!s.nightOpsKillhouse;

    let mat;
    if (hasCanvas2D()) {
      const c = document.createElement('canvas');
      c.width = (isSplitSunset || isStarryDesert || isNightOps) ? 1024 : 512;
      c.height = (isSplitSunset || isStarryDesert || isNightOps) ? 512 : 256;
      const ctx = c.getContext('2d');
      const W = c.width, H = c.height;

      if (isNightOps) {
        // Night-Ops Desert Proving Ground: crisp dark indigo zenith -> cold slate mid -> warm stadium floodlight dust haze along horizon
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0.0, '#070d18');
        grad.addColorStop(0.24, '#0d182b');
        grad.addColorStop(0.42, '#17273d');
        grad.addColorStop(0.50, '#2a3342');
        grad.addColorStop(0.56, '#21222a');
        grad.addColorStop(1.0, '#121318');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // 240 crisp arid desert stars across the upper dome
        const sRng = seededRng(77129);
        for (let i = 0; i < 240; i++) {
          const sx = sRng() * W;
          const sy = (0.02 + sRng() * 0.40) * H;
          const alt = Math.max(0, 1 - sy / (0.43 * H));
          const alpha = alt * (0.35 + sRng() * 0.65);
          const rad = 0.6 + sRng() * 1.4;
          ctx.fillStyle = i % 9 === 0
            ? `rgba(255,220,174,${alpha.toFixed(2)})`
            : `rgba(214,234,255,${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle desert night stratocumulus wisps catching cool moonlight
        for (let i = 0; i < 16; i++) {
          const cx = ((i * 113 + 38) % (W - 60)) + 30;
          const cy = H * (0.22 + (i % 5) * 0.044);
          const cw = 72 + (i % 4) * 38;
          const ch = 8 + (i % 3) * 5;
          ctx.fillStyle = 'rgba(112,148,196,0.12)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Warm sodium-vapor proving-ground floodlight haze ringing the horizon
        const horGlow = ctx.createLinearGradient(0, H * 0.43, 0, H * 0.56);
        horGlow.addColorStop(0.0, 'rgba(255,186,102,0)');
        horGlow.addColorStop(0.55, 'rgba(232,162,88,0.18)');
        horGlow.addColorStop(1.0, 'rgba(18,22,30,0)');
        ctx.fillStyle = horGlow;
        ctx.fillRect(0, H * 0.43, W, H * 0.13);

        // Pale tactical full moon over the North-West desert ridge
        const mx = W * 0.28, my = H * 0.19;
        const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 88);
        mg.addColorStop(0.0, '#f8fbff');
        mg.addColorStop(0.16, 'rgba(218,236,255,0.90)');
        mg.addColorStop(0.42, 'rgba(136,184,238,0.32)');
        mg.addColorStop(1.0, 'rgba(14,24,46,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(mx - 92, my - 92, 184, 184);
      } else if (isStarryDesert) {
        // Deep moonlit Arabian night sky: indigo zenith -> sapphire dusk -> warm amber-dusted medina horizon
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0.0, '#070b1a');
        grad.addColorStop(0.24, '#0f1834');
        grad.addColorStop(0.42, '#1d284a');
        grad.addColorStop(0.50, '#362d46');
        grad.addColorStop(0.56, '#28202c');
        grad.addColorStop(1.0, '#12101a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // 260 crisp desert stars across the upper dome (bright clear desert air!)
        const sRng = seededRng(54321);
        for (let i = 0; i < 260; i++) {
          const sx = sRng() * W;
          const sy = (0.02 + sRng() * 0.42) * H;
          const alt = Math.max(0, 1 - sy / (0.45 * H));
          const alpha = alt * (0.35 + sRng() * 0.65);
          const rad = 0.6 + sRng() * 1.45;
          ctx.fillStyle = i % 7 === 0
            ? `rgba(255,226,184,${alpha.toFixed(2)})`
            : `rgba(220,236,255,${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle high moonlit desert cloud wisps
        for (let i = 0; i < 18; i++) {
          const cx = ((i * 97 + 44) % (W - 60)) + 30;
          const cy = H * (0.24 + (i % 5) * 0.04);
          const cw = 68 + (i % 4) * 34;
          const ch = 7 + (i % 3) * 5;
          ctx.fillStyle = 'rgba(130,162,216,0.11)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Soft warm amber medina bounce glow along the horizon ring
        const horGlow = ctx.createLinearGradient(0, H * 0.44, 0, H * 0.56);
        horGlow.addColorStop(0.0, 'rgba(255,168,86,0)');
        horGlow.addColorStop(0.55, 'rgba(240,148,74,0.16)');
        horGlow.addColorStop(1.0, 'rgba(20,16,24,0)');
        ctx.fillStyle = horGlow;
        ctx.fillRect(0, H * 0.44, W, H * 0.12);

        // Radiant silver-ivory full desert moon high over the northern minarets
        const mx = W * 0.72, my = H * 0.21;
        const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 92);
        mg.addColorStop(0.0, '#fffcf2');
        mg.addColorStop(0.16, 'rgba(232,242,255,0.92)');
        mg.addColorStop(0.38, 'rgba(156,196,248,0.34)');
        mg.addColorStop(0.75, 'rgba(84,122,188,0.10)');
        mg.addColorStop(1.0, 'rgba(18,28,58,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(mx - 96, my - 96, 192, 192);
      } else if (isSplitSunset) {
        // Directional Alpine Split Sunset (South/SW +Z = warm golden-peach alpenglow; North/NE -Z = deep starry twilight!)
        // In Three.js SphereGeometry: u=0.25 -> +Z (South Ski Lodge), u=0.75 -> -Z (North Radar Base), seamless at u=0/1!
        const stripW = 4;
        const lerp = (a, b, t) => a + (b - a) * t;
        const lerpRgb = (c0, c1, t) => rgbStr(lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t));
        // Dusk North colors vs Sunset South colors
        const topN = [12, 20, 44],   topS = [42, 48, 86];
        const midN = [24, 38, 72],   midS = [168, 92, 108];
        const horN = [46, 58, 92],   horS = [255, 162, 102];
        const gndN = [22, 28, 44],   gndS = [98, 62, 58];

        for (let x = 0; x < W; x += stripW) {
          const u = (x + stripW * 0.5) / W;
          // warmWeight = 1.0 at South-Southwest (u=0.22), 0.0 at North-Northeast (u=0.72), seamless 2*PI periodic!
          const warmWeight = Math.pow(0.5 + 0.5 * Math.cos((u - 0.22) * Math.PI * 2), 1.35);
          const grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0.0, lerpRgb(topN, topS, warmWeight));
          grad.addColorStop(0.30, lerpRgb(midN, midS, warmWeight));
          grad.addColorStop(0.49, lerpRgb(horN, horS, warmWeight));
          grad.addColorStop(0.58, lerpRgb(gndN, gndS, warmWeight));
          grad.addColorStop(1.0, lerpRgb(gndN, gndS, warmWeight));
          ctx.fillStyle = grad;
          ctx.fillRect(x, 0, stripW + 1, H);
        }

        // Crisp high-altitude twilight stars over the Northern Radar Base zenith (u = 0.52..0.96, upper dome)
        const sRng = seededRng(88421);
        for (let i = 0; i < 190; i++) {
          const su = sRng();
          const sv = 0.04 + sRng() * 0.34;
          const northMask = Math.pow(0.5 - 0.5 * Math.cos((su - 0.22) * Math.PI * 2), 1.4);
          const altMask = Math.max(0, 1 - sv / 0.38);
          const alpha = northMask * altMask * (0.35 + sRng() * 0.65);
          if (alpha > 0.14) {
            const r = (0.7 + sRng() * 1.4);
            ctx.fillStyle = `rgba(232,244,255,${alpha.toFixed(2)})`;
            ctx.beginPath(); ctx.arc(su * W, sv * H, r, 0, Math.PI * 2); ctx.fill();
          }
        }

        // Layered high-altitude sunset cirrus clouds catching rose-gold alpenglow on South, cool violet on North
        for (let i = 0; i < 28; i++) {
          const cu = ((i * 0.137 + 0.05) % 1);
          const cx = cu * W;
          const cy = H * (0.28 + (i % 6) * 0.032);
          const cw = 64 + (i % 5) * 38;
          const ch = 8 + (i % 3) * 6;
          const warm = 0.5 + 0.5 * Math.cos((cu - 0.22) * Math.PI * 2);
          ctx.fillStyle = warm > 0.45
            ? `rgba(255,196,142,${(0.14 + warm * 0.22).toFixed(2)})`
            : `rgba(88,108,154,${(0.12 + (1 - warm) * 0.14).toFixed(2)})`;
          ctx.beginPath(); ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2); ctx.fill();
        }

        // Soft glowing sinking alpine sunset orb low on the South-Southwest horizon (u = 0.22, right above valley!)
        const sx = 0.22 * W, sy = 0.455 * H;
        const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 138);
        sg.addColorStop(0.0, '#fff7e0');
        sg.addColorStop(0.14, 'rgba(255,214,142,0.86)');
        sg.addColorStop(0.38, 'rgba(255,148,88,0.38)');
        sg.addColorStop(0.72, 'rgba(210,96,102,0.12)');
        sg.addColorStop(1.0, 'rgba(180,82,98,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 144, sy - 144, 288, 288);
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0.0, top);
        grad.addColorStop(0.36, mid);
        grad.addColorStop(0.52, horizon);
        grad.addColorStop(0.62, ground);
        grad.addColorStop(1.0, ground);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        if (isNight) {
          // Turbulent layered storm clouds catching cool moonlit silver-blue rim light
          for (let i = 0; i < 24; i++) {
            const cx = ((i * 73 + 22) % 496) + 8;
            const cy = 28 + (i % 6) * 16;
            const cw = 52 + (i % 5) * 32;
            const ch = 10 + (i % 3) * 7;
            ctx.fillStyle = i % 3 === 0 ? 'rgba(92,130,172,0.18)' : 'rgba(10,18,28,0.44)';
            ctx.beginPath();
            ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          // Soft pale moon glow breaking through storm cloud deck
          const sx = 152, sy = 64;
          const sg = ctx.createRadialGradient(sx, sy, 3, sx, sy, 58);
          sg.addColorStop(0, sunColor);
          sg.addColorStop(0.18, 'rgba(186,218,255,0.52)');
          sg.addColorStop(0.55, 'rgba(116,158,208,0.18)');
          sg.addColorStop(1, 'rgba(20,34,50,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(sx - 64, sy - 64, 128, 128);
        } else {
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
        }
      }

      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      mat = new T.MeshBasicMaterial({ map: tex, side: T.BackSide, fog: false, depthWrite: false });
    } else {
      mat = new T.MeshBasicMaterial({ color: isNight ? 0x162232 : (isSplitSunset ? 0x2e3654 : 0x82c0ea), side: T.BackSide, fog: false, depthWrite: false });
    }

    const dome = new T.Mesh(new T.SphereGeometry(620, 24, 16), mat);
    dome.renderOrder = -10;
    group.add(dome);
    return dome;
  }

  // Readable signage board (supports optional backlit glowing neon airport lightboxes via opts.neon!)
  function addSignBoard(wb, x, y, z, w, h, yaw, bgHex, fgHex, title, subtitle, opts) {
    const T = getTHREE();
    if (!T || !wb) return null;
    const o = opts || {};
    const isNeon = !!o.neon;
    const frameMat = getMat('solid', 0x1e262e, { roughness: 0.52, metalness: 0.52 });
    let faceMat;
    if (hasCanvas2D()) {
      const safeW = Math.max(0.25, w || 4);
      const safeH = Math.max(0.25, h || 2);
      const aspect = Math.max(0.5, Math.min(12.0, safeW / safeH));
      const lowEnd = isLowEndMode();
      let ch = lowEnd ? 128 : 256;
      const maxCw = lowEnd ? 1024 : 2048;
      const minCw = lowEnd ? 128 : 256;
      let cw = Math.round(ch * aspect);
      if (cw > maxCw) {
        cw = maxCw;
        ch = Math.max(lowEnd ? 64 : 128, Math.round(cw / aspect));
      } else if (cw < minCw) {
        cw = minCw;
        ch = Math.min(lowEnd ? 256 : 512, Math.round(cw / aspect));
      }
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bgHex || '#21455c';
      ctx.fillRect(0, 0, cw, ch);

      const borderW = Math.max(5, Math.round(ch * (isNeon ? 0.044 : 0.038)));
      const inset = Math.max(8, Math.round(ch * 0.06));
      if (isNeon) {
        // Subtle LED/backlit scanlines
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        const scanStep = Math.max(4, Math.round(ch / 42));
        for (let sy = 0; sy < ch; sy += scanStep) ctx.fillRect(0, sy, cw, Math.max(1, Math.round(scanStep * 0.34)));
        ctx.shadowColor = o.glowColor || fgHex || '#3ad6f0';
        ctx.shadowBlur = Math.round(ch * 0.07);
      }
      ctx.strokeStyle = fgHex || '#f4efe2';
      ctx.lineWidth = borderW;
      ctx.strokeRect(inset, inset, cw - inset * 2, ch - inset * 2);

      // Auto-fit text strictly inside border safe width so letters are NEVER stretched or clipped
      const safeTextW = Math.max(64, cw - (inset + borderW) * 2 - Math.round(ch * 0.24));
      const fitFont = (text, weight, idealPx, minPx) => {
        let px = Math.round(idealPx);
        ctx.font = `${weight} ${px}px sans-serif`;
        const measured = ctx.measureText(text).width;
        if (measured > safeTextW && measured > 0) {
          px = Math.max(minPx, Math.floor(px * (safeTextW / measured)));
          ctx.font = `${weight} ${px}px sans-serif`;
        }
        return px;
      };

      ctx.fillStyle = fgHex || '#f4efe2';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleText = String(title || '');
      const subText = subtitle ? String(subtitle) : '';
      fitFont(titleText, 800, ch * (subText ? 0.35 : 0.48), 18);
      ctx.fillText(titleText, cw * 0.5, ch * (subText ? 0.40 : 0.52));

      if (subText) {
        ctx.fillStyle = o.subColor || '#f2c15a';
        fitFont(subText, 700, ch * 0.19, 14);
        ctx.fillText(subText, cw * 0.5, ch * 0.72);
      }

      if (isNeon) {
        ctx.shadowBlur = 0;
        // Subtle abandoned rain-drip weathering scaled proportionally to canvas width
        ctx.fillStyle = 'rgba(8,14,18,0.22)';
        const dripW = Math.max(6, Math.round(ch * 0.055));
        ctx.fillRect(Math.round(cw * 0.09), 0, dripW, Math.round(ch * 0.28));
        ctx.fillRect(Math.round(cw * 0.76), 0, Math.round(dripW * 1.2), Math.round(ch * 0.36));
        ctx.fillRect(Math.round(cw * 0.43), 0, Math.round(dripW * 0.75), Math.round(ch * 0.22));
      }
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = lowEnd ? 1 : 4;
      const useLambertSign = Boolean(lowEnd && typeof T.MeshLambertMaterial === 'function');
      if (isNeon) {
        faceMat = useLambertSign
          ? new T.MeshLambertMaterial({
              map: tex,
              emissive: 0xffffff,
              emissiveMap: tex,
              emissiveIntensity: o.emissiveIntensity != null ? o.emissiveIntensity : 1.35
            })
          : new T.MeshStandardMaterial({
              map: tex,
              emissive: 0xffffff,
              emissiveMap: tex,
              emissiveIntensity: o.emissiveIntensity != null ? o.emissiveIntensity : 1.35,
              roughness: 0.34,
              metalness: 0.08
            });
      } else {
        faceMat = useLambertSign
          ? new T.MeshLambertMaterial({ map: tex })
          : new T.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.08 });
      }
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
    g.userData.faceMat = faceMat;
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

  // Full stormy working port surrounding Cargo Port: distant STS gantry cranes, moored sister ships,
  // channel navigation buoys, coastal breakwater lighthouse, and inland terminal warehouses!
  function addWorkingPortHorizon(wb) {
    const T = getTHREE();
    const pierConc = getMat('wetdock', 0x4b555f, { roughness: 0.55, metalness: 0.14, tileSize: 12 });
    const whWall = getMat('corrugated', 0x3b4856, { roughness: 0.78, metalness: 0.24, tileSize: 8 });
    const hullDark = getMat('rusthull', 0x26313c, { roughness: 0.68, metalness: 0.28, tileSize: 10 });
    const hullRed = getMat('rusthull', 0x7c2d27, { roughness: 0.72, metalness: 0.18, tileSize: 10 });
    const bridgeWhite = getMat('rustbridge', 0xb6c1cc, { roughness: 0.72, metalness: 0.12, tileSize: 8 });
    const darkSteel = getMat('solid', 0x232b34, { roughness: 0.62, metalness: 0.36 });
    const craneBlue = getMat('solid', 0x2b5473, { roughness: 0.64, metalness: 0.28 });
    const craneRed = getMat('solid', 0x993a2e, { roughness: 0.66, metalness: 0.24 });
    const craneYel = getMat('solid', 0xc79228, { roughness: 0.62, metalness: 0.24 });
    const warmLight = getMat('solid', 0xffd27d, { roughness: 0.2, emissive: 0xffb347, emissiveIntensity: 1.8 });
    const redBeacon = getMat('solid', 0xff4638, { roughness: 0.2, emissive: 0xff2b1c, emissiveIntensity: 2.1 });
    const greenBeacon = getMat('solid', 0x3ce886, { roughness: 0.2, emissive: 0x1fd46b, emissiveIntensity: 1.9 });

    // 1. Extended North & South Concrete Terminal Quays + West Inland Shipping Yard
    wb.addBox(-118, -2.2, 0, 108, 4.4, 340, pierConc, false); // West inland terminal yard behind dock wall
    wb.addBox(-40, -2.2, -134, 176, 4.4, 72, pierConc, false); // North port pier
    wb.addBox(-40, -2.2, 134, 176, 4.4, 72, pierConc, false); // South port pier
    // Distant East coastal breakwater seawall & lighthouse at harbor entrance
    wb.addBox(124, 0.2, -152, 118, 6.4, 14, pierConc, false);
    wb.addBox(72, 9.5, -152, 5.2, 16.0, 5.2, bridgeWhite, false);
    wb.addBox(72, 18.2, -152, 4.2, 2.2, 4.2, warmLight, false); // Harbor entrance lighthouse lamp!
    wb.addBox(72, 20.1, -152, 5.4, 1.6, 5.4, craneRed, false);

    // 2. Massive Inland Logistics Warehouses & Container Terminal Stacks behind West Dock Wall
    const warehouses = [
      [-106, -68, 36, 18, 66],
      [-108, 12, 34, 21, 74],
      [-104, 96, 38, 17, 64],
      [-162, -26, 42, 24, 96],
      [-158, 72, 40, 22, 84]
    ];
    for (const [wx, wz, ww, wh, wd] of warehouses) {
      wb.addBox(wx, wh * 0.5, wz, ww, wh, wd, whWall, false);
      // Warm warehouse clerestory light strip along upper fascia
      wb.addBox(wx + ww * 0.5 + 0.2, wh - 2.6, wz, 0.25, 1.4, wd * 0.72, warmLight, false);
    }
    // Distant background container stacks along North & South piers
    const stackColors = [0x8c3b2e, 0x2a5f6e, 0x9e7128, 0x334d6b, 0x35694e];
    for (let i = 0; i < 6; i++) {
      const colMat = getMat('rustcontainer', stackColors[i % stackColors.length], { roughness: 0.76, metalness: 0.22, tileSize: 4 });
      wb.addBox(-46 + i * 16, 4.4, -118, 11, 8.8, 18, colMat, false);
      wb.addBox(-46 + i * 16, 4.4, 118, 11, 8.8, 18, colMat, false);
    }

    // 3. Six Towering Distant Ship-to-Shore (STS) Port Gantry Cranes framing North & South Horizon!
    const cranes = [
      { x: -8, z: -112, yaw: 0, mat: craneBlue, h: 36 },
      { x: 26, z: -112, yaw: 0, mat: craneRed, h: 38 },
      { x: -46, z: -112, yaw: 0, mat: craneBlue, h: 34 },
      { x: -12, z: 112, yaw: Math.PI, mat: craneRed, h: 36 },
      { x: 24, z: 112, yaw: Math.PI, mat: craneBlue, h: 38 },
      { x: -78, z: -38, yaw: Math.PI * 0.5, mat: craneYel, h: 34 }
    ];
    for (const c of cranes) {
      addLocalBox(wb, c.x, 0, c.z, c.yaw, -7, c.h * 0.5, -5, 2.2, c.h, 2.2, c.mat, false);
      addLocalBox(wb, c.x, 0, c.z, c.yaw, 7, c.h * 0.5, -5, 2.2, c.h, 2.2, c.mat, false);
      addLocalBox(wb, c.x, 0, c.z, c.yaw, -7, c.h * 0.5, 5, 2.2, c.h, 2.2, c.mat, false);
      addLocalBox(wb, c.x, 0, c.z, c.yaw, 7, c.h * 0.5, 5, 2.2, c.h, 2.2, c.mat, false);
      addLocalBox(wb, c.x, 0, c.z, c.yaw, 0, c.h - 2, 0, 18, 2.6, 48, c.mat, false); // Cantilever boom
      addLocalBox(wb, c.x, 0, c.z, c.yaw, 0, c.h + 7, -4, 16, 12, 2.0, c.mat, false); // A-frame apex
      addLocalBox(wb, c.x, 0, c.z, c.yaw, 0, c.h + 13.6, -4, 1.4, 1.4, 1.4, redBeacon, false); // Aviation beacon
    }

    // 4. Two Moored / Anchored Distant Sister Container Freighters in the East Harbor Channel!
    const sisterShips = [
      { x: 158, z: -64, yaw: 0.14 },
      { x: 172, z: 92, yaw: -0.22 }
    ];
    for (const ss of sisterShips) {
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, -1.6, 0, 26, 2.4, 114, hullRed, false);
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 3.8, 0, 25, 8.6, 112, hullDark, false);
      // Towering aft bridge superstructure + glowing wheelhouse windows + crimson funnel
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 14.5, 36, 22, 13.5, 16, bridgeWhite, false);
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 17.5, 36, 30, 2.4, 4.4, bridgeWhite, false); // Bridge wings
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 18.2, 27.8, 16, 1.6, 0.3, warmLight, false); // Lit bridge windows!
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 24.5, 42, 6, 9, 5, craneRed, false);
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 29.8, 42, 5.6, 2.2, 4.6, darkSteel, false);
      addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 27.5, 36, 1.4, 1.4, 1.4, redBeacon, false);
      // Stacked container pyramids along distant freighter deck
      for (let r = 0; r < 4; r++) {
        const cm = getMat('rustcontainer', stackColors[(r + 1) % stackColors.length], { roughness: 0.78, tileSize: 5 });
        addLocalBox(wb, ss.x, 0, ss.z, ss.yaw, 0, 11.2, -34 + r * 16, 19, 6.4, 13, cm, false);
      }
    }

    // 5. Floating Red & Green Maritime Channel Buoys in the Harbor Channel
    if (T) {
      const buoys = [
        { x: 96, z: -64, red: true },
        { x: 108, z: -12, red: false },
        { x: 98, z: 48, red: true },
        { x: 118, z: 86, red: false },
        { x: 4, z: -76, red: true },
        { x: 2, z: 76, red: false }
      ];
      for (const b of buoys) {
        const g = new T.Group();
        g.position.set(b.x, -2.5, b.z);
        const bodyMat = b.red ? craneRed : getMat('solid', 0x246b48, { roughness: 0.65 });
        const lampMat = b.red ? redBeacon : greenBeacon;
        const hull = new T.Mesh(new T.CylinderGeometry(1.4, 1.8, 1.6, 10), bodyMat);
        hull.position.y = 0.6;
        const tower = new T.Mesh(new T.CylinderGeometry(0.45, 0.95, 2.8, 8), bodyMat);
        tower.position.y = 2.6;
        const lamp = new T.Mesh(new T.BoxGeometry(0.65, 0.75, 0.65), lampMat);
        lamp.position.y = 4.3;
        g.add(hull, tower, lamp);
        wb.group.add(g);
      }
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
    addWorkingPortHorizon,
    addStylizedPine,
    addWallrunShearWall
  };

  root.ValorantArt = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
