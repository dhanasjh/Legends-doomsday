/* LEGENDS: DOOMSDAY – premium procedural sprite forge (v2).
 * Every character is painted once at boot into supersampled canvas sprite sheets.
 * Each body part is a shaded volume: key light from the upper left, a coloured rim light
 * from behind, armour plates, glowing seams and specular gloss. Sheets are drawn at R×
 * and displayed at 1/R so they stay crisp on high-density phone screens.
 * All characters are original designs (Titan Prime and the Vexari invaders). */
(function () {
  'use strict';
  const R = 2;
  const TAU = Math.PI * 2;
  const INK = '#07050f';
  const L0 = [-0.55, -0.835];
  let LX = L0[0], LY = L0[1];

  /* ------------------------------ colour ------------------------------ */
  function rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function rgba(h, a) { const A = rgb(h); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }
  const lighten = (h, t) => mix(h, '#ffffff', t);
  const darken = (h, t) => mix(h, INK, t);

  /* ----------------------------- painting ----------------------------- */
  function withRot(c, x, y, th, fn) {
    const ox = LX, oy = LY;
    c.save(); c.translate(x, y); c.rotate(th);
    const cs = Math.cos(-th), sn = Math.sin(-th);
    LX = ox * cs - oy * sn; LY = ox * sn + oy * cs;
    try { fn(); } finally { c.restore(); LX = ox; LY = oy; }
  }
  function pathPoly(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
  function pathCap(c, x1, y1, r1, x2, y2, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath(); c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2); c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2); c.closePath();
  }
  function bounds(pts) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    return [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 0.5];
  }
  /* Fill a path as a lit volume. o: hi, lo (0..1), rim (css colour), rimW, gloss (0..1), line, lw */
  function vol(c, path, base, cx, cy, r, o) {
    o = o || {};
    const ax = cx + LX * r, ay = cy + LY * r, bx = cx - LX * r, by = cy - LY * r;
    const g = c.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, lighten(base, o.hi != null ? o.hi : 0.42));
    g.addColorStop(0.45, base);
    g.addColorStop(1, darken(base, o.lo != null ? o.lo : 0.6));
    path(); c.fillStyle = g; c.fill();
    if (o.rim || o.gloss) {
      c.save(); path(); c.clip();
      if (o.rim) {
        const rg = c.createLinearGradient(ax, ay, bx, by);
        rg.addColorStop(0.58, 'rgba(0,0,0,0)'); rg.addColorStop(1, o.rim);
        c.strokeStyle = rg; c.lineWidth = o.rimW || 3; path(); c.stroke();
      }
      if (o.gloss) {
        const gx = cx + LX * r * 0.45, gy = cy + LY * r * 0.45;
        const sg = c.createRadialGradient(gx, gy, 0, gx, gy, r * 0.75);
        sg.addColorStop(0, 'rgba(255,255,255,' + o.gloss + ')'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = sg; c.fillRect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4);
      }
      c.restore();
    }
    if (o.lw !== 0) {
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = o.line || darken(base, 0.82); c.lineWidth = o.lw || 1.15; path(); c.stroke();
    }
  }
  function plate(c, pts, base, o) { const [cx, cy, r] = bounds(pts); vol(c, () => pathPoly(c, pts), base, cx, cy, r, o); }
  function cap(c, x1, y1, r1, x2, y2, r2, base, o) {
    vol(c, () => pathCap(c, x1, y1, r1, x2, y2, r2), base, (x1 + x2) / 2, (y1 + y2) / 2, Math.max(r1, r2) + Math.hypot(x2 - x1, y2 - y1) * 0.12, o);
  }
  function ball(c, x, y, r, base, o) { vol(c, () => { c.beginPath(); c.arc(x, y, r, 0, TAU); }, base, x, y, r, o); }
  function line(c, pts, col, w) {
    c.strokeStyle = col; c.lineWidth = w || 1; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke();
  }
  function glowLine(c, pts, col, w, blur) {
    c.save(); c.shadowColor = col; c.shadowBlur = (blur || 7) * R;
    line(c, pts, col, w || 1.4);
    c.shadowBlur = 0; line(c, pts, 'rgba(255,255,255,0.8)', Math.max(0.45, (w || 1.4) * 0.35));
    c.restore();
  }
  function glowDot(c, x, y, r, col) {
    c.save(); c.shadowColor = col; c.shadowBlur = r * 4 * R; c.fillStyle = col;
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.45, 0, TAU); c.fill();
    c.restore();
  }
  function glowFill(c, pts, col, blur) { c.save(); c.shadowColor = col; c.shadowBlur = (blur || 10) * R; pathPoly(c, pts); c.fillStyle = col; c.fill(); c.restore(); }
  function halo(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function joints(x, y, a1, l1, a2, l2) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    return { kx, ky, ex: kx + Math.sin(a1 + a2) * l2, ey: ky + Math.cos(a1 + a2) * l2, ang: a1 + a2, a1 };
  }
  // legacy helpers kept for props / war machine
  function poly(c, pts, col) { plate(c, pts, col, { lw: 1.6, gloss: 0.25 }); }
  function seg(c, x1, y1, x2, y2, w, col) { cap(c, x1, y1, w / 2, x2, y2, w / 2, col, { lw: 1.6 }); }
  function dot(c, x, y, r, col) { ball(c, x, y, r, col, { lw: 1.4, gloss: 0.3 }); }

  /* ------------------------------ palettes ------------------------------ */
  const PAL = {
    hero: { armor: '#2456d8', dark: '#121a3e', trim: '#f2b93a', glow: '#58f0ff', skin: '#2456d8', visor: '#9ffcff', cape: '#141a4a', capeIn: '#4a6cff' },
    soldier: { armor: '#3f3a5c', dark: '#18142a', trim: '#7dff5a', glow: '#7dff5a', skin: '#5e5280', visor: '#ffd23a' },
    gunner: { armor: '#3a4a60', dark: '#141c28', trim: '#ff9a2e', glow: '#ff9a2e', skin: '#55697f', visor: '#ff5a3d', metal: '#2b3242' },
    brute: { armor: '#5e2c40', dark: '#22101a', trim: '#ff5a2e', glow: '#ff5a2e', skin: '#7c4256', visor: '#ffe14a' },
    commander: { armor: '#2c2a50', dark: '#120f26', trim: '#d4a64a', glow: '#b45bff', skin: '#4b3f72', visor: '#2ff5c8', cape: '#300c26', capeIn: '#9a2a6e' },
    civ: { armor: '#c4672a', dark: '#2e3a58', trim: '#e8d6b8', glow: '#e8d6b8', skin: '#d9a77c', visor: '#2a1a10' },
  };

  /* =========================== TITAN PRIME (hero) =========================== */
  function armLimb(c, x, y, a1, l1, a2, l2, w, pal, back, isLeg) {
    const j = joints(x, y, a1, l1, a2, l2);
    const k = back ? 0.34 : 0;
    const suit = darken(pal.dark, 0.25 + k * 0.4);
    const armor = k ? darken(pal.armor, k) : pal.armor;
    const trim = k ? darken(pal.trim, k * 0.8) : pal.trim;
    const rim = back ? null : rgba(pal.glow, 0.85);
    cap(c, x, y, w * 0.55, j.kx, j.ky, w * 0.45, suit, { lw: 1 });
    cap(c, j.kx, j.ky, w * 0.45, j.ex, j.ey, w * 0.4, suit, { lw: 1 });
    withRot(c, x, y, -a1, () => {
      plate(c, [[-w * 0.64, 1], [w * 0.6, 0], [w * 0.52, l1 * 0.8], [0, l1 * 0.92], [-w * 0.54, l1 * 0.78]], armor, { rim, gloss: back ? 0.05 : 0.38 });
      if (isLeg) line(c, [[w * 0.05, 4], [w * 0.1, l1 * 0.7]], darken(armor, 0.5), 0.9);
      else plate(c, [[-w * 0.5, l1 * 0.3], [w * 0.5, l1 * 0.3], [w * 0.46, l1 * 0.42], [-w * 0.46, l1 * 0.42]], trim, { lw: 0.7, hi: 0.5 });
    });
    withRot(c, j.kx, j.ky, -j.ang, () => {
      const f = isLeg ? 0.62 : 0.7;
      plate(c, [[-w * 0.52, 1], [w * 0.56, 0], [w * f, l2 * 0.72], [w * 0.54, l2 * 0.96], [-w * 0.52, l2 * 0.92]], armor, { rim, gloss: back ? 0.05 : 0.38 });
      plate(c, [[w * 0.12, 3], [w * 0.52, 2.5], [w * 0.55, l2 * 0.6], [w * 0.22, l2 * 0.66]], trim, { lw: 0.7, hi: 0.5 });
      if (!back) glowLine(c, [[-w * 0.24, l2 * 0.24], [-w * 0.24, l2 * 0.72]], pal.glow, 1.1, 5);
    });
    ball(c, j.kx, j.ky, w * 0.44, trim, { gloss: back ? 0.12 : 0.55, rim });
    return j;
  }
  function boot(c, j, pal, back, b) {
    const armor = back ? darken(pal.armor, 0.34) : pal.armor, trim = back ? darken(pal.trim, 0.3) : pal.trim;
    withRot(c, j.ex, j.ey, -j.ang * 0.35, () => {
      const s = b;
      plate(c, [[-5 * s, -8], [3 * s, -9], [6 * s, -3.5], [13 * s, -0.5], [14.5 * s, 3.5], [-6.5 * s, 4], [-7 * s, -2]], armor, { rim: back ? null : rgba(pal.glow, 0.8), gloss: back ? 0.05 : 0.45 });
      plate(c, [[-6.5 * s, 2.5], [14.5 * s, 2.5], [14.5 * s, 5], [-6.5 * s, 5]], darken(pal.dark, 0.3), { lw: 0.8 });
      plate(c, [[8 * s, -1.6], [13 * s, -0.5], [14.5 * s, 2.5], [8 * s, 2.5]], trim, { lw: 0.7, hi: 0.5 });
      plate(c, [[-5 * s, -7.5], [2 * s, -8.5], [2.5 * s, -5], [-5 * s, -4.2]], trim, { lw: 0.7 });
    });
  }
  function fist(c, j, pal, back, b, glowing) {
    const r = 4.9 * b;
    const col = back ? darken(pal.armor, 0.34) : pal.armor;
    ball(c, j.ex, j.ey, r, col, { gloss: 0.45, rim: back ? null : rgba(pal.glow, 0.85) });
    withRot(c, j.ex, j.ey, -j.ang, () => {
      plate(c, [[-r * 0.85, r * 0.05], [r * 0.85, r * 0.05], [r * 0.72, r * 0.85], [-r * 0.72, r * 0.85]], back ? darken(pal.trim, 0.3) : pal.trim, { lw: 0.7, hi: 0.5 });
      if (glowing && !back) glowDot(c, 0, r * 0.45, 1.2, pal.glow);
    });
  }
  function pauldron(c, x, y, pal, b, back) {
    const col = back ? darken(pal.armor, 0.3) : pal.armor, tr = back ? darken(pal.trim, 0.3) : pal.trim;
    plate(c, [[x - 6 * b, y + 7], [x - 8.5 * b, y - 1], [x - 4 * b, y - 7.5 * b], [x + 5 * b, y - 8 * b], [x + 10 * b, y - 2], [x + 8.5 * b, y + 6]], col, { rim: back ? null : rgba(pal.glow, 0.9), gloss: back ? 0.1 : 0.6, rimW: 3.2 });
    plate(c, [[x - 6 * b, y + 4.5], [x + 8.5 * b, y + 4], [x + 7.5 * b, y + 9], [x - 5 * b, y + 9.5]], tr, { lw: 0.7, hi: 0.5, gloss: back ? 0 : 0.3 });
    if (!back) line(c, [[x - 4 * b, y - 4.5 * b], [x + 6 * b, y - 5 * b]], 'rgba(255,255,255,0.35)', 1);
  }
  function cape(c, nx, ny, hipY, w, pal) {
    const path = () => {
      c.beginPath(); c.moveTo(nx - 3, ny + 3);
      c.bezierCurveTo(nx - 18 - w * 4, ny + 10, nx - 30 - w * 10, hipY + 2, nx - 34 - w * 14, hipY + 30 - w * 6);
      c.lineTo(nx - 27 - w * 11, hipY + 25 - w * 4); c.lineTo(nx - 22 - w * 9, hipY + 34 - w * 3);
      c.lineTo(nx - 15 - w * 6, hipY + 26 - w * 2);
      c.quadraticCurveTo(nx - 8, hipY + 8, nx + 5, ny + 8); c.closePath();
    };
    vol(c, path, pal.cape, nx - 16, (ny + hipY) / 2 + 8, 30, { hi: 0.25, lo: 0.7, rim: rgba(pal.capeIn, 0.95), rimW: 5, lw: 1.2 });
    c.save(); path(); c.clip();
    for (let i = 0; i < 3; i++) line(c, [[nx - 6 - i * 6, ny + 9], [nx - 17 - i * 6 - w * 8, hipY + 24 - w * 3]], 'rgba(0,0,0,0.3)', 2.2);
    line(c, [[nx - 2, ny + 4], [nx - 20 - w * 5, ny + 12]], rgba(pal.capeIn, 0.5), 1.4);
    c.restore();
  }
  function heroTorso(c, pal, b) {
    plate(c, [[-9 * b, 4], [9 * b, 4], [11 * b, -22], [-11 * b, -22]], darken(pal.dark, 0.3), { lw: 1 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const y0 = -5.5 - i * 5.4, ww = (7.2 + i * 0.7) * b;
      plate(c, [[s * 0.9, y0], [s * ww, y0 - 0.5], [s * (ww - 0.6), y0 - 4.5], [s * 0.9, y0 - 4.7]], pal.armor, { lo: 0.5, gloss: 0.18, lw: 0.9 });
    }
    plate(c, [[-10.5 * b, 1.5], [10.5 * b, 1.5], [10 * b, -4], [-10 * b, -4]], darken(pal.dark, 0.1), { lw: 1 });
    plate(c, [[-3.5, 2], [3.5, 2], [4, -5], [-4, -5]], pal.trim, { gloss: 0.6, lw: 0.8 });
    glowDot(c, 0, -1.5, 1.5, pal.glow);
    for (const sx of [-1, 1]) plate(c, [[sx * 3.5, 1.5], [sx * 11.5 * b, 1], [sx * 12.5 * b, 8], [sx * 9 * b, 12], [sx * 4.5, 8]], sx < 0 ? darken(pal.armor, 0.25) : pal.armor, { gloss: 0.3, lw: 0.9, rim: sx > 0 ? rgba(pal.glow, 0.7) : null });
    const chest = [[-16 * b, -39], [-5 * b, -42.5], [5 * b, -42.5], [17 * b, -38], [17.5 * b, -28], [11 * b, -20], [3, -17], [-3, -17], [-11 * b, -20], [-16.5 * b, -29]];
    plate(c, chest, pal.armor, { rim: rgba(pal.glow, 0.9), gloss: 0.5, rimW: 3.6 });
    line(c, [[0, -41.5], [0, -19]], darken(pal.armor, 0.55), 0.9);
    plate(c, [[-14.5 * b, -36], [-2.2, -27], [-1.2, -22.5], [-13.5 * b, -31]], pal.trim, { lw: 0.7, hi: 0.55, gloss: 0.3 });
    plate(c, [[15.5 * b, -35], [2.2, -27], [1.2, -22.5], [14.5 * b, -30]], pal.trim, { lw: 0.7, hi: 0.55, gloss: 0.3 });
    const hx = [0, 1, 2, 3, 4, 5].map(i => [Math.cos(i / 6 * TAU + Math.PI / 6) * 4.6, -30.5 + Math.sin(i / 6 * TAU + Math.PI / 6) * 4.6]);
    plate(c, hx, darken(pal.dark, 0.2), { lw: 1 });
    glowFill(c, hx.map(([x, y]) => [x * 0.62, -30.5 + (y + 30.5) * 0.62]), pal.glow, 12);
    halo(c, 0, -30.5, 13, rgba(pal.glow, 0.32), 0.55);
    plate(c, [[-8, -41.5], [8, -41.5], [6, -46.5], [-6, -46.5]], darken(pal.dark, 0.15), { lw: 1 });
  }
  function heroHead(c, pal) {
    plate(c, [[-8, 7], [-10, -2], [-7, -10], [0, -13.5], [7, -11], [11, -5], [12.2, 2], [9, 8], [3, 10], [-3, 9.5]], pal.armor, { rim: rgba(pal.glow, 0.95), gloss: 0.65, rimW: 3 });
    plate(c, [[1, -12.5], [-8.5, -21], [-4.5, -11.5]], pal.trim, { hi: 0.55, gloss: 0.45, lw: 0.9 });
    plate(c, [[-3, -11], [-11.5, -16.5], [-8, -7.5]], darken(pal.trim, 0.25), { lw: 0.8 });
    plate(c, [[3, -3], [12.8, -4], [12.8, 3], [9, 8.6], [3, 9]], lighten(pal.dark, 0.18), { gloss: 0.35, lw: 0.9 });
    line(c, [[6, 4.8], [11.4, 4.3]], darken(pal.dark, 0.5), 0.8); line(c, [[6, 6.6], [10.4, 6.3]], darken(pal.dark, 0.5), 0.8);
    glowFill(c, [[2, -5.6], [13.2, -6.6], [12.8, -1.4], [3, -0.9]], pal.visor, 10);
    line(c, [[4, -4.7], [12.3, -5.5]], 'rgba(255,255,255,0.95)', 0.7);
    plate(c, [[-7.5, -2], [-3.5, -3], [-2.5, 4.5], [-6.5, 5.5]], pal.trim, { gloss: 0.5, lw: 0.8 });
    glowLine(c, [[-5.2, -1], [-4.6, 3.6]], pal.glow, 0.9, 4);
    line(c, [[2, -8.2], [10, -8.8]], lighten(pal.trim, 0.2), 1.1);
  }
  function commanderHead(c, pal) {
    plate(c, [[-6, -10], [-20, -30], [-13, -27.5], [-2, -12]], pal.trim, { gloss: 0.45, lw: 0.9 });
    plate(c, [[1, -12.5], [3, -33], [9, -26], [8, -10]], pal.trim, { gloss: 0.55, lw: 0.9 });
    plate(c, [[-8, 8], [-10, -4], [-5, -12], [4, -13], [10, -7], [12, 1], [9, 8], [2, 10]], pal.armor, { rim: rgba(pal.glow, 0.95), gloss: 0.55 });
    plate(c, [[-3, -12], [-9, -21], [-1, -12]], darken(pal.trim, 0.3), { lw: 0.8 });
    plate(c, [[3, 0], [12.4, 0], [11.4, 6], [5, 10], [2, 7]], pal.skin, { gloss: 0.3, lw: 0.9 });
    for (let i = 0; i < 4; i++) line(c, [[4.6 + i * 1.8, 6.2], [5.1 + i * 1.8, 8.3]], '#eef6ff', 0.75);
    glowFill(c, [[2, -6.4], [12.8, -6.8], [11.8, -2.4], [3, -1.8]], pal.visor, 10);
    line(c, [[4, -5.6], [11.6, -6]], 'rgba(255,255,255,0.9)', 0.6);
    glowDot(c, -3.5, -1, 1.4, pal.glow);
  }
  function blade(c, j, pal, ext) {
    const dx = Math.sin(j.ang), dy = Math.cos(j.ang), L = 50 + ext * 12;
    const hx = j.ex + dx * 3, hy = j.ey + dy * 3;
    c.save(); c.shadowColor = pal.glow; c.shadowBlur = 16 * R; c.lineCap = 'round';
    c.strokeStyle = rgba(pal.glow, 0.85); c.lineWidth = 6.5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + dx * L, hy + dy * L); c.stroke();
    c.shadowBlur = 4 * R; c.strokeStyle = '#ffe9ff'; c.lineWidth = 2.2; c.stroke();
    c.restore();
    cap(c, j.ex - dx * 4, j.ey - dy * 4, 2.3, j.ex + dx * 5, j.ey + dy * 5, 2.3, '#3a3448', { lw: 0.8, gloss: 0.4 });
    withRot(c, j.ex + dx * 5, j.ey + dy * 5, -j.ang, () => plate(c, [[-6, -1], [6, -1], [4, 2], [-4, 2]], pal.trim, { lw: 0.7, gloss: 0.4 }));
  }
  function heroRig(c, p, s) {
    const pal = PAL[s.pal], b = s.bulk || 1;
    const hipX = p.dx || 0, hipY = -44 + (p.dy || 0), lean = p.lean || 0;
    const rot = (lx, ly) => [hipX + lx * Math.cos(lean) - ly * Math.sin(lean), hipY + lx * Math.sin(lean) + ly * Math.cos(lean)];
    const [nx, ny] = rot(1, -44);
    const [sfx, sfy] = rot(10 * b, -35), [sbx, sby] = rot(-9 * b, -35);
    const lw = 11.6 * b, aw = 9.6 * b;
    const lb = p.legB || [0.05, -0.05], lf = p.legF || [0.05, -0.05];
    const ab = p.armB || [-0.15, 0.3], af = p.armF || [0.15, 0.3];
    if (s.cape) cape(c, nx, ny, hipY, p.cape || 0, pal);
    let j = armLimb(c, hipX - 3, hipY, lb[0], 22, lb[1], 22, lw, pal, true, true); boot(c, j, pal, true, b);
    pauldron(c, sbx, sby - 1, pal, b * 0.8, true);
    j = armLimb(c, sbx, sby, ab[0], 17, ab[1], 16, aw, pal, true, false); fist(c, j, pal, true, b);
    withRot(c, hipX, hipY, lean, () => {
      heroTorso(c, pal, b);
      c.save(); c.translate(2, -51); c.scale(1.1, 1.1); (s.head === 'commander' ? commanderHead : heroHead)(c, pal); c.restore();
    });
    j = armLimb(c, hipX + 3, hipY, lf[0], 22, lf[1], 22, lw, pal, false, true); boot(c, j, pal, false, b);
    j = armLimb(c, sfx, sfy, af[0], 17, af[1], 16, aw, pal, false, false);
    if (s.weapon === 'blade') blade(c, j, pal, p.blade || 0);
    fist(c, j, pal, false, b, true);
    pauldron(c, sfx, sfy - 1, pal, b * 0.8, false);
    if (p.fist) { halo(c, j.ex, j.ey, 15 + p.fist * 14, rgba(pal.glow, 0.55), 0.95); glowDot(c, j.ex, j.ey, 2 + p.fist * 1.5, pal.glow); }
    if (p.orb) { halo(c, j.ex + 8, j.ey, 10 + p.orb * 16, rgba(pal.glow, 0.7), 1); glowDot(c, j.ex + 8, j.ey, 2.5 + p.orb * 2, pal.glow); }
  }

  /* ============================ VEXARI (aliens) ============================ */
  function claws(c, x, y, ang, len, col, spread) {
    withRot(c, x, y, -ang, () => {
      [-1, 0, 1].forEach(i => {
        const ox = i * (spread || 1.8);
        plate(c, [[ox - 1.2, 0], [ox + i * 1.2 + 0.4, len], [ox + 1.3, 0.2]], col, { lw: 0.6, hi: 0.6 });
      });
    });
  }
  function alienLeg(c, x, y, lg, b, pal, back) {
    const a1 = lg[0], a2 = lg[1];
    const t = a1 + 0.42, sh = a1 + a2 * 0.6 - 0.58, ft = a1 + a2 + 0.3;
    const L1 = 20, L2 = 17, L3 = 12;
    const k1 = [x + Math.sin(t) * L1, y + Math.cos(t) * L1];
    const k2 = [k1[0] + Math.sin(sh) * L2, k1[1] + Math.cos(sh) * L2];
    const f = [k2[0] + Math.sin(ft) * L3, k2[1] + Math.cos(ft) * L3];
    const dk = back ? 0.34 : 0;
    const skin = darken(pal.skin, 0.18 + dk), armor = dk ? darken(pal.armor, dk) : pal.armor;
    const rim = back ? null : rgba(pal.glow, 0.75);
    const w = 9 * b;
    cap(c, x, y, w * 0.62, k1[0], k1[1], w * 0.42, skin, { rim, lw: 1 });
    withRot(c, x, y, -t, () => plate(c, [[-w * 0.58, 2], [w * 0.62, 1], [w * 0.46, L1 * 0.82], [-w * 0.3, L1 * 0.86]], armor, { rim, gloss: back ? 0.05 : 0.38 }));
    cap(c, k1[0], k1[1], w * 0.38, k2[0], k2[1], w * 0.28, skin, { rim, lw: 1 });
    withRot(c, k1[0], k1[1], -sh, () => {
      plate(c, [[-w * 0.44, 0], [w * 0.36, 1], [w * 0.3, L2 * 0.82], [-w * 0.22, L2 * 0.92]], armor, { rim, gloss: back ? 0 : 0.3 });
      if (!back) glowLine(c, [[-w * 0.05, L2 * 0.2], [0, L2 * 0.7]], pal.glow, 1, 5);
    });
    ball(c, k1[0], k1[1], w * 0.36, armor, { gloss: back ? 0.1 : 0.45, lw: 0.9 });
    plate(c, [[k1[0] - 2, k1[1] - 1], [k1[0] + 5 * b, k1[1] - 5 * b], [k1[0] + 2, k1[1] + 2]], lighten(armor, 0.15), { lw: 0.7 });
    cap(c, k2[0], k2[1], w * 0.27, f[0], f[1], w * 0.2, skin, { lw: 0.9 });
    const bone = back ? '#8d8676' : '#ece4cc';
    plate(c, [[f[0] - 1.5, f[1] - 2.2], [f[0] + 10 * b, f[1] + 0.4], [f[0] + 2, f[1] + 1.5]], bone, { lw: 0.6, hi: 0.5 });
    plate(c, [[f[0] - 0.5, f[1] - 1.4], [f[0] + 7 * b, f[1] + 1.4], [f[0], f[1] + 1.8]], darken(bone, 0.15), { lw: 0.6 });
    plate(c, [[f[0] - 1, f[1] - 1], [f[0] - 6 * b, f[1] + 1.2], [f[0], f[1] + 1.4]], darken(bone, 0.2), { lw: 0.6 });
  }
  function alienArm(c, x, y, ar, b, pal, back, s) {
    const j = joints(x, y, ar[0], 17, ar[1], 17);
    const dk = back ? 0.34 : 0;
    const skin = darken(pal.skin, 0.12 + dk), armor = dk ? darken(pal.armor, dk) : pal.armor;
    const rim = back ? null : rgba(pal.glow, 0.75);
    const w = 7.6 * b;
    cap(c, x, y, w * 0.6, j.kx, j.ky, w * 0.42, skin, { rim, lw: 1 });
    withRot(c, x, y, -ar[0], () => plate(c, [[-w * 0.62, -1], [w * 0.66, -1], [w * 0.5, 17 * 0.72], [-w * 0.42, 17 * 0.78]], armor, { rim, gloss: back ? 0.05 : 0.4 }));
    cap(c, j.kx, j.ky, w * 0.4, j.ex, j.ey, w * 0.36, skin, { rim, lw: 1 });
    withRot(c, j.kx, j.ky, -j.ang, () => {
      plate(c, [[-w * 0.52, 0], [w * 0.55, 1], [w * 0.58, 17 * 0.8], [-w * 0.42, 17 * 0.86]], armor, { rim, gloss: back ? 0.05 : 0.35 });
      plate(c, [[-w * 0.5, 2], [-w * 1.1, -4 * b], [-w * 0.2, 4]], lighten(armor, 0.1), { lw: 0.7 });
      if (!back) glowLine(c, [[w * 0.05, 3], [w * 0.1, 17 * 0.7]], pal.glow, 0.9, 5);
    });
    ball(c, j.kx, j.ky, w * 0.38, armor, { gloss: 0.3, lw: 0.9 });
    ball(c, j.ex, j.ey, w * 0.45, skin, { gloss: 0.3, lw: 0.9 });
    if (!(s.weapon === 'blaster' && !back)) claws(c, j.ex, j.ey, j.ang, 7.5 * b, back ? '#8d8676' : '#ece4cc', 1.7 * b);
    return j;
  }
  function alienTorso(c, pal, b, s) {
    if (s.gun) backpack(c, pal, b);
    plate(c, [[-8 * b, 5], [8 * b, 5], [7 * b, -4], [-7 * b, -4]], darken(pal.armor, 0.25), { lw: 1, gloss: 0.2 });
    cap(c, 0, -2, 6 * b, 1, -19, 7.5 * b, pal.skin, { rim: rgba(pal.glow, 0.7), lw: 1 });
    for (let i = 0; i < 3; i++) line(c, [[-5 * b, -6 - i * 4.4], [6 * b, -7 - i * 4.4]], darken(pal.skin, 0.55), 1.1);
    glowLine(c, [[-1, -4], [0, -18]], pal.glow, 1, 6);
    const shell = [[-14 * b, -35], [-3, -41.5], [9 * b, -40], [16 * b, -32], [14 * b, -21], [6, -15.5], [-7, -17], [-13.5 * b, -24]];
    plate(c, shell, pal.armor, { rim: rgba(pal.glow, 0.85), gloss: 0.5, rimW: 3.4 });
    line(c, [[-11 * b, -27], [1, -24], [12 * b, -27]], darken(pal.armor, 0.6), 1);
    line(c, [[-12 * b, -32], [2, -30.5], [13 * b, -33]], darken(pal.armor, 0.6), 1);
    glowLine(c, [[-8 * b, -36], [1, -33], [9 * b, -35]], pal.glow, 1.1, 7);
    glowDot(c, 3, -26.5, 2.1 * b, pal.glow);
    for (let i = 0; i < 3; i++) {
      const bx = -12 * b + i * 5.5 * b, by = -36 - i * 2;
      plate(c, [[bx - 2, by + 2], [bx - 4 - i, by - 9 * b - i * 2], [bx + 3, by + 1]], lighten(pal.armor, 0.18), { lw: 0.8, gloss: 0.3 });
    }
    if (s.heavy) {
      plate(c, [[-15 * b, -34], [-20 * b, -46 * b], [-8 * b, -39]], lighten(pal.armor, 0.2), { lw: 0.9, gloss: 0.3 });
      plate(c, [[10 * b, -40], [18 * b, -50 * b], [16 * b, -33]], lighten(pal.armor, 0.2), { lw: 0.9, gloss: 0.3 });
    }
    cap(c, 3, -37, 4.4 * b, 7 * b, -44, 3.8 * b, pal.skin, { lw: 1 });
  }
  function backpack(c, pal, b) {
    const m = pal.metal || '#2b3242';
    plate(c, [[-19 * b, -40], [-8, -43], [-6, -21], [-17 * b, -19]], m, { gloss: 0.35, rim: rgba(pal.glow, 0.6) });
    glowLine(c, [[-15 * b, -36], [-10, -37]], pal.glow, 1, 5);
    [[-13, -40, -6, -56, 18, -58], [-9, -40, -1, -52, 22, -53]].forEach(([x0, y0, x1, y1, x2, y2], i) => {
      cap(c, x0 * b, y0, 2.6 * b, x1 * b, y1, 2.4 * b, darken(m, 0.1), { lw: 0.9, gloss: 0.3 });
      cap(c, x1 * b, y1, 3.6 * b, x2 * b, y2, 2.8 * b, i ? m : darken(m, 0.2), { lw: 1, gloss: 0.45 });
      plate(c, [[x1 * b + 2, y1 - 3.5 * b], [x1 * b + 10 * b, y1 - 3.8 * b], [x1 * b + 10 * b, y1 + 3.4 * b], [x1 * b + 2, y1 + 3.4 * b]], darken(pal.trim, 0.25), { lw: 0.7 });
      glowDot(c, x2 * b + 1.5, y2, 2.1 * b, pal.glow);
    });
  }
  function alienHead(c, pal, s) {
    const heavy = s.heavy;
    plate(c, [[11, 3], [12.5, -2], [8, -7.5], [0, -11.5], [-10, -15.5], [-21, -20], [-14.5, -10], [-6, -3], [-2, 3], [4, 6.5]], pal.armor, { rim: rgba(pal.glow, 0.9), gloss: 0.6 });
    line(c, [[6, -6.5], [-4, -11.5], [-17, -17.5]], lighten(pal.armor, 0.35), 0.9);
    glowLine(c, [[2, -4], [-8, -9.5], [-16, -14]], pal.glow, 1, 6);
    if (heavy) {
      plate(c, [[-3, -11.5], [9, -8.5], [13, -3], [5, -5], [-6, -5.5]], darken(pal.armor, 0.15), { lw: 0.9, gloss: 0.4 });
      plate(c, [[2, -9], [6, -20], [9, -8]], lighten(pal.armor, 0.25), { lw: 0.8, gloss: 0.4 });
    }
    plate(c, [[2, 3], [11.5, 3], [12.5, 7], [6, 9.5], [1, 7]], pal.skin, { gloss: 0.25, lw: 0.9 });
    for (let i = 0; i < 3; i++) line(c, [[6 + i * 2, 3.2], [6.4 + i * 2, 5.6]], '#f6f0de', 0.85);
    plate(c, [[10, 6], [16, 9.5], [11.5, 11], [8.5, 8.5]], darken(pal.skin, 0.25), { lw: 0.7 });
    glowDot(c, 9, -2.8, 1.55, pal.visor); glowDot(c, 5.8, -4, 1.25, pal.visor); glowDot(c, 3.2, -4.8, 0.9, pal.visor);
  }
  function crusher(c, j, pal, b) {
    withRot(c, j.ex, j.ey, -j.ang, () => {
      plate(c, [[-9 * b, -16], [6 * b, -20], [12 * b, 4], [5 * b, 22], [-6 * b, 18], [-12 * b, 2]], darken(pal.armor, 0.1), { rim: rgba(pal.glow, 0.8), gloss: 0.4, rimW: 3 });
      line(c, [[-4 * b, -12], [3 * b, 16]], darken(pal.armor, 0.6), 1.2);
      glowLine(c, [[-6 * b, -6], [6 * b, -10]], pal.glow, 1.1, 6);
      glowLine(c, [[-7 * b, 6], [8 * b, 3]], pal.glow, 1.1, 6);
    });
  }
  function blaster(c, j, pal) {
    const dx = Math.sin(j.ang), dy = Math.cos(j.ang), m = pal.metal || '#2b3242';
    cap(c, j.kx + dx * 6, j.ky + dy * 6, 3.6, j.ex + dx * 14, j.ey + dy * 14, 3, m, { gloss: 0.45, lw: 1 });
    withRot(c, j.ex, j.ey, -j.ang, () => plate(c, [[-4.2, -4], [4.2, -4], [4.2, 4], [-4.2, 4]], darken(pal.trim, 0.2), { lw: 0.7 }));
    glowDot(c, j.ex + dx * 15, j.ey + dy * 15, 2.2, pal.glow);
  }
  function alienRig(c, p, s) {
    const pal = PAL[s.pal], b = s.bulk || 1;
    const hipX = p.dx || 0, hipY = -44 + (p.dy || 0), lean = (p.lean || 0) + 0.16;
    const rot = (lx, ly) => [hipX + lx * Math.cos(lean) - ly * Math.sin(lean), hipY + lx * Math.sin(lean) + ly * Math.cos(lean)];
    const [sfx, sfy] = rot(8 * b, -33), [sbx, sby] = rot(-6 * b, -34);
    const lb = p.legB || [0.05, -0.05], lf = p.legF || [0.05, -0.05];
    const ab = p.armB || [-0.15, 0.3], af = p.armF || [0.15, 0.3];
    alienLeg(c, hipX - 3, hipY, lb, b, pal, true);
    let j = alienArm(c, sbx, sby, ab, b, pal, true, s);
    if (s.weapon === 'shield') crusher(c, j, pal, b);
    withRot(c, hipX, hipY, lean, () => {
      alienTorso(c, pal, b, s);
      c.save(); c.translate(7 * b, -46); if (b !== 1) c.scale(0.92 + b * 0.08, 0.92 + b * 0.08); alienHead(c, pal, s); c.restore();
    });
    alienLeg(c, hipX + 3, hipY, lf, b, pal, false);
    j = alienArm(c, sfx, sfy, af, b, pal, false, s);
    if (s.weapon === 'blaster') blaster(c, j, pal);
  }

  /* ============================== civilians ============================== */
  function civRig(c, p) {
    const pal = PAL.civ;
    const hipX = p.dx || 0, hipY = -44 + (p.dy || 0), lean = p.lean || 0;
    const rot = (lx, ly) => [hipX + lx * Math.cos(lean) - ly * Math.sin(lean), hipY + lx * Math.sin(lean) + ly * Math.cos(lean)];
    const [sx, sy] = rot(2, -34);
    const lb = p.legB || [0, 0], lf = p.legF || [0, 0], ab = p.armB || [0, 0.3], af = p.armF || [0, 0.3];
    const leg = (lg, col) => { const j = joints(hipX, hipY, lg[0], 22, lg[1], 22); cap(c, hipX, hipY, 5, j.kx, j.ky, 4.4, col); cap(c, j.kx, j.ky, 4.4, j.ex, j.ey, 4, col); plate(c, [[j.ex - 4, j.ey - 3], [j.ex + 9, j.ey - 1], [j.ex + 9, j.ey + 3], [j.ex - 4, j.ey + 3]], '#e8e8ee', { lw: 0.8 }); };
    const arm = (a, col) => { const j = joints(sx, sy, a[0], 16, a[1], 15); cap(c, sx, sy, 4, j.kx, j.ky, 3.5, col); cap(c, j.kx, j.ky, 3.5, j.ex, j.ey, 3, col); ball(c, j.ex, j.ey, 3, pal.skin, { lw: 0.8 }); };
    leg(lb, darken(pal.dark, 0.3)); arm(ab, darken(pal.armor, 0.3));
    withRot(c, hipX, hipY, lean, () => {
      plate(c, [[-10, 3], [10, 3], [12, -36], [-11, -36]], pal.armor, { gloss: 0.3 });
      line(c, [[1, -35], [1, 2]], darken(pal.armor, 0.5), 1);
      ball(c, 2, -46, 8.5, pal.skin, { gloss: 0.35 });
      plate(c, [[-7, -48], [-5, -55], [5, -56], [10, -51], [8, -48], [0, -50]], '#3a2418', { gloss: 0.3, lw: 0.9 });
      ball(c, 7, -46, 1, '#1a1010', { lw: 0 });
    });
    leg(lf, pal.dark); arm(af, pal.armor);
  }

  function rig(c, p, s) { if (s.kind === 'alien') alienRig(c, p, s); else if (s.kind === 'civ') civRig(c, p); else heroRig(c, p, s); }

  /* ------------------------- pose libraries ------------------------- */
  const S = Math.sin;
  function heroPoses() {
    const P = {};
    P.idle = [0, 1, 2, 3].map(i => ({ dy: S(i / 4 * TAU) * 1.2, cape: S(i / 4 * TAU) * 0.3, armF: [0.2, 0.35 + S(i / 4 * TAU) * 0.05], armB: [-0.2, 0.4] }));
    P.walk = [0, 1, 2, 3, 4, 5].map(i => { const t = i / 6 * TAU; return { dy: -Math.abs(S(t)) * 2, lean: 0.05, cape: 0.4 + S(t) * 0.2, legF: [S(t) * 0.5, -Math.max(0, -Math.cos(t)) * 0.7], legB: [-S(t) * 0.5, -Math.max(0, Math.cos(t)) * 0.7], armF: [-S(t) * 0.45, 0.4], armB: [S(t) * 0.45, 0.4] }; });
    P.run = [0, 1, 2, 3, 4, 5].map(i => { const t = i / 6 * TAU; return { dy: -Math.abs(S(t)) * 4, lean: 0.25, cape: 1 + S(t) * 0.3, legF: [S(t) * 0.9, -Math.max(0.2, -Math.cos(t) * 1.4)], legB: [-S(t) * 0.9, -Math.max(0.2, Math.cos(t) * 1.4)], armF: [-S(t) * 0.9, 1.3], armB: [S(t) * 0.9, 1.3] }; });
    P.jump = [{ dy: -6, cape: -0.6, legF: [0.9, -1.4], legB: [0.3, -1.0], armF: [2.5, 0.2], armB: [-0.6, 0.6] }, { dy: -6, cape: -0.8, legF: [0.7, -1.2], legB: [0.2, -0.8], armF: [2.7, 0.1], armB: [-0.4, 0.5] }];
    P.djump = [0, 1, 2, 3].map(i => ({ rot: (i + 1) / 4 * TAU, dy: -16, cape: -0.4, legF: [1.4, -2.2], legB: [1.1, -2.0], armF: [1.2, 1.6], armB: [0.9, 1.6] }));
    P.fall = [{ dy: -4, cape: -1, legF: [0.35, -0.4], legB: [-0.25, -0.5], armF: [1.9, 0.3], armB: [-1.2, 0.3] }, { dy: -4, cape: -1.1, legF: [0.3, -0.5], legB: [-0.2, -0.6], armF: [2.0, 0.3], armB: [-1.3, 0.3] }];
    P.land = [{ dy: 10, lean: 0.25, legF: [0.95, -1.7], legB: [0.5, -1.4], armF: [0.6, 0.6], armB: [-0.5, 0.6], cape: 0.6 }, { dy: 4, lean: 0.1, legF: [0.5, -0.9], legB: [0.2, -0.7], armF: [0.4, 0.5], armB: [-0.3, 0.5] }];
    const pBase = { lean: 0.12, legF: [0.45, -0.3], legB: [-0.45, -0.1], armB: [0.3, 1.8], cape: 0.5 };
    P.punch1 = [{ ...pBase, armF: [0.6, 1.9] }, { ...pBase, lean: 0.25, armF: [1.57, 0.05], fist: 0.4 }, { ...pBase, armF: [1.3, 0.4] }];
    P.punch2 = [{ ...pBase, armB: [0.2, 1.6], armF: [-0.2, 1.4] }, { ...pBase, lean: 0.28, armF: [-0.3, 1.2], armB: [1.6, 0.0], fist: 0, orb: 0 }, { ...pBase, armF: [0.2, 1.0], armB: [1.2, 0.4] }];
    P.punch3 = [{ ...pBase, dy: 6, legF: [0.8, -1.2], armF: [0.2, 2.2] }, { ...pBase, dy: -6, lean: 0.15, armF: [2.7, 0.1], fist: 0.8, cape: -0.5 }, { ...pBase, dy: -2, armF: [2.3, 0.4] }];
    P.heavy = [{ lean: -0.18, legF: [0.5, -0.4], legB: [-0.4, -0.2], armF: [-0.9, 1.9], armB: [0.6, 1.4], fist: 0.5, cape: 0.2 },
      { lean: -0.22, dy: 3, legF: [0.6, -0.7], legB: [-0.5, -0.4], armF: [-1.1, 2.0], armB: [0.7, 1.4], fist: 1, cape: 0.1 },
      { lean: 0.4, dy: 6, legF: [0.95, -0.6], legB: [-0.75, -0.2], armF: [1.6, 0], armB: [-0.8, 0.8], fist: 1.2, cape: 1.2 },
      { lean: 0.35, dy: 6, legF: [0.95, -0.6], legB: [-0.75, -0.2], armF: [1.55, 0.05], armB: [-0.7, 0.8], fist: 0.6, cape: 1.4 },
      { lean: 0.1, dy: 2, legF: [0.5, -0.4], legB: [-0.4, -0.2], armF: [1.0, 0.6], armB: [-0.4, 0.6], cape: 0.8 }];
    P.blast = [{ lean: -0.1, legF: [0.45, -0.3], legB: [-0.45, -0.1], armF: [0.7, 1.6], armB: [0.8, 1.5], orb: 0.4 },
      { lean: -0.05, legF: [0.45, -0.3], legB: [-0.45, -0.1], armF: [0.9, 1.4], armB: [1.0, 1.3], orb: 0.9 },
      { lean: 0.2, legF: [0.55, -0.3], legB: [-0.55, -0.1], armF: [1.55, 0], armB: [1.5, 0.05], orb: 1.3, cape: 1 },
      { lean: 0.12, legF: [0.5, -0.3], legB: [-0.5, -0.1], armF: [1.4, 0.2], armB: [1.3, 0.3], orb: 0.3, cape: 0.8 }];
    P.hurt = [{ lean: -0.35, legF: [0.3, -0.3], legB: [-0.4, -0.2], armF: [-0.8, 0.5], armB: [-1.2, 0.4], cape: 0.6 }, { lean: -0.25, legF: [0.2, -0.2], legB: [-0.3, -0.2], armF: [-0.4, 0.6], armB: [-0.9, 0.5], cape: 0.4 }];
    P.dodge = [{ lean: 0.6, dy: 12, legF: [1.05, -0.6], legB: [-0.95, -0.3], armF: [-0.6, 0.6], armB: [-1.0, 0.4], cape: 1.6 },
      { lean: 0.7, dy: 14, legF: [1.1, -0.7], legB: [-1.0, -0.3], armF: [-0.8, 0.5], armB: [-1.2, 0.4], cape: 1.8 },
      { lean: 0.3, dy: 6, legF: [0.6, -0.6], legB: [-0.5, -0.4], armF: [0.2, 0.6], armB: [-0.4, 0.5], cape: 1 }];
    P.victory = [0, 1, 2, 3].map(i => ({ cape: 0.8 + S(i / 4 * TAU) * 0.6, dy: i === 0 ? 4 : 0, legF: [0.25, -0.05], legB: [-0.25, -0.05], armF: [Math.PI - 0.15, 0.1], armB: [-0.7, 1.9], fist: 0.6 + (i % 2) * 0.3 }));
    P.defeat = [{ lean: -0.35, armF: [-0.8, 0.5], armB: [-1.0, 0.4], legF: [0.3, -0.3], legB: [-0.4, -0.2] },
      { lean: 0.3, dy: 14, legF: [1.4, -1.6], legB: [0.1, -2.1], armF: [0.4, 0.4], armB: [0.2, 0.4], cape: 0.2 },
      { lean: 0.6, dy: 18, legF: [1.45, -1.7], legB: [0.1, -2.2], armF: [0.9, 0.3], armB: [0.7, 0.3], cape: 0.1 },
      { rot: -1.5, dy: 40, dx: 0, legF: [0.1, -0.1], legB: [0.05, -0.05], armF: [0.6, 0.3], armB: [-0.3, 0.3], cape: -0.5 }];
    return P;
  }
  function gruntPoses() {
    const P = {};
    P.idle = [0, 1, 2, 3].map(i => ({ dy: S(i / 4 * TAU) * 1.2, armF: [0.5 + S(i / 4 * TAU) * 0.06, 0.9], armB: [-0.1, 0.5] }));
    P.walk = [0, 1, 2, 3].map(i => { const t = i / 4 * TAU; return { lean: 0.1, dy: -Math.abs(S(t)) * 2, legF: [S(t) * 0.55, -Math.max(0, -Math.cos(t)) * 0.8], legB: [-S(t) * 0.55, -Math.max(0, Math.cos(t)) * 0.8], armF: [0.6, 0.8], armB: [S(t) * 0.5, 0.4] }; });
    P.attack = [{ lean: -0.15, armF: [-0.7, 2.0], legF: [0.4, -0.3], legB: [-0.4, -0.2] }, { lean: 0.3, armF: [1.6, 0.1], legF: [0.7, -0.4], legB: [-0.6, -0.1] }, { lean: 0.15, armF: [1.2, 0.5], legF: [0.5, -0.3], legB: [-0.4, -0.1] }];
    P.shoot = [{ armF: [1.5, 0.05], armB: [1.3, 0.4], legF: [0.35, -0.2], legB: [-0.35, -0.1] }, { lean: -0.1, armF: [1.62, 0.0], armB: [1.35, 0.4], legF: [0.35, -0.2], legB: [-0.35, -0.1] }];
    P.hurt = [{ lean: -0.4, armF: [-0.6, 0.6], armB: [-1.0, 0.5], legF: [0.3, -0.3], legB: [-0.3, -0.2] }];
    P.die = [{ rot: -1.45, dy: 30, armF: [0.5, 0.4], armB: [-0.5, 0.4] }];
    return P;
  }
  function commanderPoses() {
    const P = gruntPoses();
    P.slash = [{ lean: -0.2, armF: [-1.6, 1.0], blade: 0 }, { lean: 0.35, armF: [1.2, 0.1], blade: 1, legF: [0.8, -0.5], legB: [-0.7, -0.1] }, { lean: 0.3, armF: [0.6, 0.2], blade: 0.6, legF: [0.8, -0.5], legB: [-0.7, -0.1] }, { lean: 0.1, armF: [0.6, 0.8] }];
    P.slam = [{ dy: 10, lean: 0.2, legF: [0.9, -1.6], legB: [0.5, -1.4], armF: [2.8, 0.1], armB: [2.6, 0.1] }, { dy: -4, legF: [0.9, -1.4], legB: [0.3, -1.0], armF: [2.9, 0.2], armB: [-2.6, 0.2] }, { dy: 12, lean: 0.4, legF: [1.0, -1.7], legB: [0.6, -1.5], armF: [0.8, 0.2], armB: [0.6, 0.2], blade: 1 }];
    return P;
  }

  /* ------------------------------ sheets ------------------------------ */
  function buildRigSheet(scene, key, fw, fh, scale, style, poses) {
    const names = [];
    Object.keys(poses).forEach(a => poses[a].forEach((p, i) => names.push([a + i, p])));
    const FW = fw * R, FH = fh * R;
    const cols = Math.max(1, Math.floor(2048 / FW));
    const rows = Math.ceil(names.length / cols);
    const tex = scene.textures.createCanvas(key, cols * FW, rows * FH);
    const c = tex.getContext();
    names.forEach(([name, p], i) => {
      const fx = (i % cols) * FW, fy = Math.floor(i / cols) * FH;
      c.save(); c.beginPath(); c.rect(fx, fy, FW, FH); c.clip();
      c.translate(fx + FW / 2, fy + FH - 8 * R); c.scale(scale * R, scale * R);
      if (p.rot) { c.translate(0, -44); c.rotate(p.rot); c.translate(0, 44); }
      LX = L0[0]; LY = L0[1];
      rig(c, p, style);
      c.restore();
      tex.add(name, 0, fx, fy, FW, FH);
    });
    tex.refresh();
    return poses;
  }
  function anims(scene, key, poses, rates) {
    Object.keys(poses).forEach(a => {
      const r = rates[a] || [10, 0];
      scene.anims.create({ key: key + '_' + a, frames: poses[a].map((_, i) => ({ key, frame: a + i })), frameRate: r[0], repeat: r[1] });
    });
  }
  function canvasTex(scene, key, w, h, draw, res) {
    const k = res || 1;
    const t = scene.textures.createCanvas(key, w * k, h * k); const c = t.getContext();
    c.save(); c.scale(k, k); LX = L0[0]; LY = L0[1]; draw(c, w, h); c.restore(); t.refresh(); return t;
  }

  /* ---------------------------- props & fx ---------------------------- */
  function buildFx(scene) {
    canvasTex(scene, 'fx_spark', 24, 24, (c) => halo(c, 12, 12, 12, 'rgba(255,240,180,0.9)', 1));
    canvasTex(scene, 'fx_glow', 96, 96, (c) => halo(c, 48, 48, 48, 'rgba(95,244,255,0.6)', 1));
    canvasTex(scene, 'fx_fire', 96, 96, (c) => halo(c, 48, 48, 48, 'rgba(255,120,20,0.7)', 1));
    canvasTex(scene, 'fx_smoke', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(70,60,80,0.8)'); g.addColorStop(1, 'rgba(40,30,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    canvasTex(scene, 'fx_blast', 110, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 110, 0); g.addColorStop(0, 'rgba(95,244,255,0)'); g.addColorStop(0.6, 'rgba(95,244,255,0.6)'); g.addColorStop(1, 'rgba(200,255,255,0.9)');
      c.fillStyle = g; c.beginPath(); c.ellipse(55, 32, 55, 14, 0, 0, TAU); c.fill(); halo(c, 82, 32, 30, 'rgba(95,244,255,0.8)', 1);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, 32); c.lineTo(100, 32); c.stroke();
    });
    canvasTex(scene, 'fx_plasma', 48, 24, (c) => { c.fillStyle = 'rgba(255,45,140,0.5)'; c.beginPath(); c.ellipse(24, 12, 24, 8, 0, 0, TAU); c.fill(); halo(c, 34, 12, 12, 'rgba(255,60,160,0.9)', 1); });
    canvasTex(scene, 'fx_ring', 128, 128, (c) => { c.strokeStyle = 'rgba(200,255,255,0.9)'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 56, 0, TAU); c.stroke(); });
    canvasTex(scene, 'fx_marker', 100, 24, (c) => { c.strokeStyle = 'rgba(255,40,60,0.95)'; c.lineWidth = 3; c.beginPath(); c.ellipse(50, 12, 46, 9, 0, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,40,60,0.25)'; c.fill(); });
    canvasTex(scene, 'fx_missile', 26, 64, (c) => { halo(c, 13, 10, 13, 'rgba(255,150,40,0.8)', 1); poly(c, [[7, 16], [19, 16], [19, 50], [13, 62], [7, 50]], '#5a2d6e'); c.fillStyle = '#2ff5c8'; c.fillRect(9, 44, 8, 3); });
    canvasTex(scene, 'fx_shock', 90, 50, (c) => { const g = c.createLinearGradient(0, 50, 0, 0); g.addColorStop(0, 'rgba(255,79,176,0.95)'); g.addColorStop(1, 'rgba(255,79,176,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(45, -20, 90, 50); c.fill(); });
    // crescent swoosh for melee hits
    canvasTex(scene, 'fx_slash', 128, 128, (c) => {
      c.save(); c.translate(64, 64);
      for (let k = 0; k < 3; k++) {
        const g = c.createLinearGradient(-50, -50, 50, 50);
        g.addColorStop(0, 'rgba(120,250,255,0)'); g.addColorStop(0.55, 'rgba(120,250,255,' + (0.35 + k * 0.2) + ')'); g.addColorStop(1, 'rgba(255,255,255,0.95)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 54 - k * 3, -1.9, 1.2); c.arc(10 + k * 3, 0, 44 - k * 4, 1.2, -1.9, true); c.closePath(); c.fill();
      }
      c.restore();
    });
    canvasTex(scene, 'fx_hitstar', 96, 96, (c) => {
      c.save(); c.translate(48, 48);
      halo(c, 0, 0, 34, 'rgba(255,220,140,0.6)', 1);
      c.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, l = i % 2 ? 26 : 44; c.beginPath(); c.moveTo(Math.cos(a - 0.12) * 6, Math.sin(a - 0.12) * 6); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.lineTo(Math.cos(a + 0.12) * 6, Math.sin(a + 0.12) * 6); c.fill(); }
      c.restore();
    });
    canvasTex(scene, 'debris', 44, 40, (c) => { poly(c, [[4, 30], [10, 6], [30, 2], [40, 18], [34, 36], [12, 38]], '#4a4458'); c.fillStyle = '#ff8a2a'; c.fillRect(14, 14, 6, 6); });
    const ct = scene.textures.createCanvas('coin', 32 * 6, 32); const cc = ct.getContext();
    for (let i = 0; i < 6; i++) {
      const w = Math.max(2, Math.abs(Math.cos(i / 6 * Math.PI)) * 12);
      cc.save(); cc.translate(i * 32 + 16, 16);
      cc.fillStyle = '#7a4a00'; cc.beginPath(); cc.ellipse(0, 0, w + 2, 14, 0, 0, TAU); cc.fill();
      const g = cc.createLinearGradient(-w, -12, w, 12); g.addColorStop(0, '#fff3a6'); g.addColorStop(0.5, '#ffc21a'); g.addColorStop(1, '#c97b00');
      cc.fillStyle = g; cc.beginPath(); cc.ellipse(0, 0, w, 12, 0, 0, TAU); cc.fill();
      if (w > 6) { cc.fillStyle = '#a86300'; cc.font = 'bold 13px sans-serif'; cc.textAlign = 'center'; cc.fillText('L', 0, 5); }
      cc.restore(); ct.add(i, 0, i * 32, 0, 32, 32);
    }
    ct.refresh();
    scene.anims.create({ key: 'coin_spin', frames: [0, 1, 2, 3, 4, 5].map(i => ({ key: 'coin', frame: i })), frameRate: 12, repeat: -1 });
    const ft = scene.textures.createCanvas('fire', 64 * 4, 96); const fc = ft.getContext();
    for (let i = 0; i < 4; i++) {
      fc.save(); fc.translate(i * 64 + 32, 92);
      for (let k = 0; k < 5; k++) {
        const x = (k - 2) * 9 + S(i + k) * 3, h = 40 + ((i * 7 + k * 13) % 30);
        const g = fc.createLinearGradient(0, 0, 0, -h); g.addColorStop(0, 'rgba(255,200,60,0.95)'); g.addColorStop(0.5, 'rgba(255,90,20,0.8)'); g.addColorStop(1, 'rgba(120,20,60,0)');
        fc.fillStyle = g; fc.beginPath(); fc.moveTo(x - 10, 0); fc.quadraticCurveTo(x - 6, -h * 0.6, x + S(i * 2 + k) * 4, -h); fc.quadraticCurveTo(x + 6, -h * 0.6, x + 10, 0); fc.fill();
      }
      fc.restore(); ft.add(i, 0, i * 64, 0, 64, 96);
    }
    ft.refresh();
    scene.anims.create({ key: 'fire_burn', frames: [0, 1, 2, 3].map(i => ({ key: 'fire', frame: i })), frameRate: 10, repeat: -1 });
    // crate & car wreck (drawn at R×, displayed at 1/R)
    canvasTex(scene, 'crate', 84, 70, (c) => {
      plate(c, [[3, 3], [81, 3], [81, 67], [3, 67]], '#2f3a4c', { gloss: 0.35, lw: 1.6 });
      plate(c, [[9, 9], [75, 9], [75, 61], [9, 61]], '#3a465a', { gloss: 0.2, lw: 1 });
      for (let x = 14; x < 74; x += 10) line(c, [[x, 11], [x, 59]], 'rgba(0,0,0,0.35)', 1.6);
      c.save(); c.beginPath(); c.rect(9, 52, 66, 9); c.clip();
      for (let x = 0; x < 90; x += 12) { c.fillStyle = '#f2b93a'; c.beginPath(); c.moveTo(x, 61); c.lineTo(x + 6, 61); c.lineTo(x + 15, 52); c.lineTo(x + 9, 52); c.fill(); }
      c.restore();
      glowLine(c, [[30, 6], [54, 6]], '#00f0ff', 2, 6);
      [[6, 6], [78, 6], [6, 64], [78, 64]].forEach(([x, y]) => ball(c, x, y, 1.8, '#8a96aa', { lw: 0.6 }));
    }, R);
    canvasTex(scene, 'car', 220, 90, (c) => {
      plate(c, [[8, 70], [14, 44], [58, 36], [88, 12], [160, 10], [196, 38], [214, 46], [214, 72]], '#3b2c5e', { gloss: 0.45, rim: 'rgba(255,80,180,0.6)', lw: 1.6 });
      plate(c, [[96, 17], [154, 16], [180, 38], [74, 38]], '#141e30', { gloss: 0.6, lw: 1 });
      c.fillStyle = 'rgba(0,240,255,0.35)'; c.fillRect(100, 20, 24, 15); c.fillRect(129, 20, 24, 15);
      line(c, [[104, 22], [112, 33]], 'rgba(255,255,255,0.7)', 1); line(c, [[138, 22], [131, 30]], 'rgba(255,255,255,0.5)', 1);
      glowLine(c, [[12, 56], [210, 56]], '#e6007a', 2.2, 6);
      line(c, [[60, 44], [70, 62], [64, 70]], 'rgba(0,0,0,0.45)', 1.4);
      ball(c, 54, 74, 14, '#15121f', { lw: 1.4, gloss: 0.2 }); ball(c, 172, 74, 14, '#15121f', { lw: 1.4, gloss: 0.2 });
      ball(c, 54, 74, 5.5, '#8a8a9a', { lw: 0.8 }); ball(c, 172, 74, 5.5, '#8a8a9a', { lw: 0.8 });
      glowDot(c, 208, 52, 3, '#ffd35a'); glowDot(c, 12, 52, 2.5, '#ff2d55');
    }, R);
    // civilians (3 frames: cower, run a/b)
    const FW = 64 * R, FH = 96 * R;
    const cv = scene.textures.createCanvas('civ', FW * 3, FH); const vc = cv.getContext();
    const civPose = [{ dy: 12, lean: 0.5, legF: [1.0, -1.6], legB: [0.5, -1.6], armF: [2.4, 1.4], armB: [2.2, 1.4] },
      { lean: 0.2, legF: [0.6, -0.4], legB: [-0.6, -0.8], armF: [-0.6, 1.0], armB: [0.7, 1.0] }, { lean: 0.2, legF: [-0.5, -0.8], legB: [0.6, -0.4], armF: [0.6, 1.0], armB: [-0.6, 1.0] }];
    civPose.forEach((p, i) => { vc.save(); vc.translate(i * FW + FW / 2, FH - 4 * R); vc.scale(0.62 * R, 0.62 * R); LX = L0[0]; LY = L0[1]; civRig(vc, p); vc.restore(); cv.add(i, 0, i * FW, 0, FW, FH); });
    cv.refresh();
    scene.anims.create({ key: 'civ_run', frames: [1, 2].map(i => ({ key: 'civ', frame: i })), frameRate: 8, repeat: -1 });
  }

  /* ---------------------------- war machine ---------------------------- */
  function buildRavager(scene) {
    canvasTex(scene, 'rv_hull', 380, 240, (c) => {
      c.save(); c.translate(190, 130);
      plate(c, [[-170, 30], [-150, -40], [-90, -90], [60, -96], [150, -50], [176, 20], [130, 80], [-120, 86]], '#3a1660', { gloss: 0.3, rim: 'rgba(200,255,58,0.6)', rimW: 6, lw: 2 });
      plate(c, [[-140, 20], [-120, -30], [-70, -70], [50, -74], [130, -36], [150, 14], [110, 60], [-100, 64]], '#4e1f80', { gloss: 0.35, lw: 1.5 });
      for (let i = 0; i < 6; i++) plate(c, [[-110 + i * 42, -80 + Math.abs(i - 2.5) * 6], [-92 + i * 42, -128 + Math.abs(i - 2.5) * 10], [-76 + i * 42, -82 + Math.abs(i - 2.5) * 6]], '#1fbf9e', { gloss: 0.4, lw: 1.2 });
      glowLine(c, [[-120, 10], [-60, -40], [60, -44], [120, 4]], '#c8ff3a', 4, 12);
      glowLine(c, [[-90, 50], [100, 46]], '#c8ff3a', 4, 12);
      c.save(); c.shadowColor = '#ff2d55'; c.shadowBlur = 12; c.fillStyle = '#ff2d55';
      c.beginPath(); c.ellipse(-70, -20, 14, 7, -0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-20, -28, 14, 7, -0.1, 0, TAU); c.fill(); c.restore();
      ball(c, 40, 14, 40, '#160a2a', { lw: 2, gloss: 0.2 });
      c.restore();
    });
    canvasTex(scene, 'rv_core', 96, 96, (c) => { halo(c, 48, 48, 48, 'rgba(200,255,58,0.85)', 1); ball(c, 48, 48, 18, '#eaffb0', { lw: 0, gloss: 0.8 }); });
    canvasTex(scene, 'rv_cannon', 220, 70, (c) => { plate(c, [[10, 14], [150, 18], [210, 26], [210, 44], [150, 52], [10, 56]], '#2a1048', { gloss: 0.4, lw: 1.6 }); glowLine(c, [[30, 33], [150, 33]], '#c8ff3a', 4, 8); dot(c, 22, 35, 20, '#4e1f80'); halo(c, 208, 35, 20, 'rgba(255,45,140,0.8)', 1); });
    canvasTex(scene, 'rv_leg', 90, 220, (c) => { seg(c, 45, 10, 20, 110, 26, '#2e1250'); seg(c, 20, 110, 50, 200, 22, '#2e1250'); dot(c, 20, 110, 14, '#1fbf9e'); poly(c, [[14, 196], [84, 196], [88, 216], [6, 216]], '#1a0a30'); });
  }

  /* ---------------------------- city layers ---------------------------- */
  function buildCity(scene) {
    canvasTex(scene, 'city_mid', 1024, 340, (c, w, h) => {
      let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      // distant haze towers
      let x = 0;
      while (x < w) {
        const bw = 40 + rnd() * 60, bh = 160 + rnd() * 170;
        c.fillStyle = 'rgba(48,30,86,0.55)'; c.fillRect(x, h - bh, bw, bh);
        x += bw + rnd() * 20;
      }
      x = 0;
      while (x < w) {
        const bw = 60 + rnd() * 90, bh = 110 + rnd() * 190;
        const g = c.createLinearGradient(x, 0, x + bw, 0); g.addColorStop(0, '#2c1a4c'); g.addColorStop(0.35, '#22143e'); g.addColorStop(1, '#120a26');
        c.fillStyle = g; c.fillRect(x, h - bh, bw, bh);
        c.fillStyle = 'rgba(120,200,255,0.22)'; c.fillRect(x, h - bh, 2, bh);
        if (rnd() > 0.55) { c.fillStyle = '#1a1030'; c.fillRect(x + bw / 2 - 2, h - bh - 34, 4, 34); glowDot(c, x + bw / 2, h - bh - 35, 2.2, '#ff2d55'); }
        if (rnd() > 0.5) { c.fillStyle = '#1a1030'; c.fillRect(x + 6, h - bh - 8, bw - 12, 8); }
        for (let wy = h - bh + 10; wy < h - 10; wy += 13) for (let wx = x + 7; wx < x + bw - 7; wx += 11) {
          const r = rnd(); if (r > 0.52) { c.fillStyle = r > 0.86 ? 'rgba(0,240,255,0.7)' : r > 0.7 ? 'rgba(255,90,190,0.45)' : 'rgba(255,190,90,0.5)'; c.fillRect(wx, wy, 5, 7); }
        }
        if (rnd() > 0.7) { const col = rnd() > 0.5 ? '#00f0ff' : '#ff3d9a'; glowLine(c, [[x + 4, h - bh + 26], [x + 4, h - bh + 26 + 70 + rnd() * 60]], col, 2.4, 8); }
        x += bw + 4 + rnd() * 10;
      }
      // holographic billboards
      [[180, 120, '#00f0ff', 'TITAN'], [610, 96, '#ff3d9a', 'VEX//ALERT'], [880, 140, '#ffb700', 'ZONE 9']].forEach(([bx, by, col, t]) => {
        c.save(); c.fillStyle = rgba(col, 0.14); c.fillRect(bx, by, 120, 46); c.strokeStyle = col; c.lineWidth = 2; c.shadowColor = col; c.shadowBlur = 12; c.strokeRect(bx, by, 120, 46);
        c.fillStyle = col; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText(t, bx + 60, by + 30); c.restore();
        c.fillStyle = 'rgba(255,255,255,0.06)'; for (let yy = by + 2; yy < by + 46; yy += 4) c.fillRect(bx, yy, 120, 1);
      });
      const fog = c.createLinearGradient(0, h - 120, 0, h); fog.addColorStop(0, 'rgba(60,30,90,0)'); fog.addColorStop(1, 'rgba(80,40,110,0.55)');
      c.fillStyle = fog; c.fillRect(0, h - 120, w, 120);
    }, R);
    canvasTex(scene, 'city_near', 1024, 260, (c, w, h) => {
      // overhead cables
      line(c, [[0, 30], [256, 62], [512, 34], [768, 66], [1024, 30]], 'rgba(10,6,20,0.9)', 2);
      for (let i = 0; i < 4; i++) {
        const x = 120 + i * 256;
        seg(c, x, h, x, h - 175, 7, '#1d1630'); seg(c, x, h - 175, x + 36, h - 184, 5, '#1d1630');
        plate(c, [[x + 28, h - 186], [x + 48, h - 186], [x + 46, h - 180], [x + 30, h - 180]], '#2a2240', { lw: 1 });
        halo(c, x + 38, h - 172, 46, 'rgba(0,240,255,0.32)', 0.7);
        const cone = c.createLinearGradient(0, h - 180, 0, h); cone.addColorStop(0, 'rgba(120,250,255,0.18)'); cone.addColorStop(1, 'rgba(120,250,255,0)');
        c.fillStyle = cone; c.beginPath(); c.moveTo(x + 30, h - 180); c.lineTo(x + 46, h - 180); c.lineTo(x + 90, h); c.lineTo(x - 14, h); c.fill();
      }
      const sign = (x, y, col, t) => {
        plate(c, [[x, y], [x + 124, y], [x + 124, y + 40], [x, y + 40]], '#140a22', { lw: 1.4, gloss: 0.15 });
        c.save(); c.strokeStyle = col; c.lineWidth = 3; c.shadowColor = col; c.shadowBlur = 14 * R; c.strokeRect(x + 5, y + 5, 114, 30);
        c.fillStyle = col; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText(t, x + 62, y + 27); c.restore();
      };
      sign(220, h - 214, '#e6007a', 'NEO-MART'); sign(700, h - 194, '#ffb700', 'METRO 24');
      // barricades and debris along the street edge
      [60, 420, 540, 900].forEach((bx, i) => {
        plate(c, [[bx, h - 22], [bx + 6, h - 44], [bx + 58, h - 44], [bx + 64, h - 22]], '#2a2038', { gloss: 0.3, lw: 1.2 });
        c.save(); c.beginPath(); c.rect(bx + 6, h - 42, 52, 10); c.clip();
        for (let sx = bx - 10; sx < bx + 70; sx += 12) { c.fillStyle = i % 2 ? '#ff3d6a' : '#f2b93a'; c.beginPath(); c.moveTo(sx, h - 32); c.lineTo(sx + 6, h - 32); c.lineTo(sx + 16, h - 42); c.lineTo(sx + 10, h - 42); c.fill(); }
        c.restore();
      });
      const curb = c.createLinearGradient(0, h - 26, 0, h); curb.addColorStop(0, '#2a1e40'); curb.addColorStop(1, '#140c22');
      c.fillStyle = curb; c.fillRect(0, h - 26, w, 26);
      glowLine(c, [[0, h - 25], [w, h - 25]], '#e6007a', 1.6, 6);
    }, R);
    canvasTex(scene, 'ground', 512, 120, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c2442'); g.addColorStop(0.3, '#201a32'); g.addColorStop(1, '#0e0a18');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 128) {
        plate(c, [[x + 2, 16], [x + 126, 16], [x + 126, 70], [x + 2, 70]], '#272038', { gloss: 0.18, lw: 1.2 });
        [[x + 8, 22], [x + 120, 22], [x + 8, 64], [x + 120, 64]].forEach(([rx, ry]) => ball(c, rx, ry, 1.6, '#5a5070', { lw: 0.6 }));
        line(c, [[x + 20, 43], [x + 108, 43]], 'rgba(0,0,0,0.35)', 2);
      }
      c.fillStyle = '#463c62'; c.fillRect(0, 0, w, 12);
      c.save(); c.beginPath(); c.rect(0, 4, w, 6); c.clip();
      for (let x = -10; x < w; x += 20) { c.fillStyle = 'rgba(242,185,58,0.8)'; c.beginPath(); c.moveTo(x, 10); c.lineTo(x + 8, 10); c.lineTo(x + 14, 4); c.lineTo(x + 6, 4); c.fill(); }
      c.restore();
      glowLine(c, [[0, 12.5], [w, 12.5]], '#00f0ff', 1.6, 6);
      const puddle = c.createLinearGradient(0, 74, 0, 100); puddle.addColorStop(0, 'rgba(0,240,255,0.12)'); puddle.addColorStop(1, 'rgba(0,240,255,0)');
      c.fillStyle = puddle; c.beginPath(); c.ellipse(180, 86, 70, 7, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(420, 92, 50, 5, 0, 0, TAU); c.fill();
    }, R);
    portrait(scene);
  }

  const HERO_RATES = { idle: [6, -1], walk: [11, -1], run: [15, -1], jump: [8, 0], djump: [18, 0], fall: [6, -1], land: [14, 0], punch1: [20, 0], punch2: [20, 0], punch3: [16, 0], heavy: [14, 0], blast: [14, 0], hurt: [10, 0], dodge: [14, 0], victory: [5, -1], defeat: [5, 0] };
  const ENEMY_RATES = { idle: [5, -1], walk: [8, -1], attack: [10, 0], shoot: [8, 0], hurt: [6, 0], die: [1, 0] };
  const DEFAULT_HERO = Object.assign({}, PAL.hero);
  const HEX = /^#[0-9a-fA-F]{6}$/;
  let currentSuit = JSON.stringify(DEFAULT_HERO);
  const HERO_STYLE = { pal: 'hero', head: 'hero', cape: true };
  function portrait(scene) {
    canvasTex(scene, 'portrait', 72, 72, (c) => {
      const bg = c.createRadialGradient(36, 30, 4, 36, 36, 40); bg.addColorStop(0, rgba(PAL.hero.glow, 0.35)); bg.addColorStop(1, 'rgba(10,6,24,0)');
      c.fillStyle = bg; c.fillRect(0, 0, 72, 72);
      c.save(); c.translate(30, 190); c.scale(1.62, 1.62); heroRig(c, { armF: [0.2, 0.3] }, { pal: 'hero', head: 'hero', cape: false }); c.restore();
    }, R);
  }

  window.Forge = {
    R,
    /* Cosmetic suits: repaint Titan Prime with a server-provided palette (hex colours only). */
    applySuit(scene, palette) {
      const next = Object.assign({}, DEFAULT_HERO);
      if (palette) Object.keys(next).forEach(k => { if (typeof palette[k] === 'string' && HEX.test(palette[k])) next[k] = palette[k]; });
      const sig = JSON.stringify(next);
      if (sig === currentSuit) return;
      currentSuit = sig; PAL.hero = next;
      const poses = heroPoses();
      Object.keys(poses).forEach(a => scene.anims.remove('hero_' + a));
      ['hero', 'portrait'].forEach(k => { if (scene.textures.exists(k)) scene.textures.remove(k); });
      buildRigSheet(scene, 'hero', 128, 128, 1.0, HERO_STYLE, poses);
      anims(scene, 'hero', poses, HERO_RATES);
      portrait(scene);
    },
    build(scene) {
      const hp = buildRigSheet(scene, 'hero', 128, 128, 1.0, HERO_STYLE, heroPoses());
      anims(scene, 'hero', hp, HERO_RATES);
      const gp = gruntPoses();
      buildRigSheet(scene, 'soldier', 128, 128, 0.94, { kind: 'alien', pal: 'soldier' }, gp);
      anims(scene, 'soldier', gp, ENEMY_RATES);
      buildRigSheet(scene, 'gunner', 128, 128, 0.9, { kind: 'alien', pal: 'gunner', gun: true, weapon: 'blaster' }, gp);
      anims(scene, 'gunner', gp, ENEMY_RATES);
      buildRigSheet(scene, 'brute', 176, 176, 1.25, { kind: 'alien', pal: 'brute', bulk: 1.35, weapon: 'shield', heavy: true }, gp);
      anims(scene, 'brute', gp, Object.assign({}, ENEMY_RATES, { walk: [6, -1], attack: [8, 0] }));
      const cp = commanderPoses();
      buildRigSheet(scene, 'commander', 224, 224, 1.6, { pal: 'commander', head: 'commander', bulk: 1.15, cape: true, weapon: 'blade' }, cp);
      anims(scene, 'commander', cp, Object.assign({}, ENEMY_RATES, { idle: [4, -1], slash: [12, 0], slam: [8, 0] }));
      buildFx(scene); buildRavager(scene); buildCity(scene);
    },
  };
})();
