/* LEGENDS: DOOMSDAY – procedural sprite-sheet forge.
 * Every character is drawn once at boot into canvas sprite sheets (frames in a grid),
 * so animations stay consistent and no external sprite files are needed. */
(function () {
  'use strict';
  const OUT = '#0a0d26';
  const TAU = Math.PI * 2;

  function seg(c, x1, y1, x2, y2, w, col) {
    c.lineCap = 'round';
    c.strokeStyle = OUT; c.lineWidth = w + 4;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.stroke();
  }
  function dot(c, x, y, r, col) {
    c.fillStyle = OUT; c.beginPath(); c.arc(x, y, r + 2, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function glow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    g.addColorStop(0.35, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  // a1/a2: 0 = straight down, positive = forward (+x)
  function limb(c, x, y, a1, l1, a2, l2, w, col, trim) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a1 + a2) * l2, ey = ky + Math.cos(a1 + a2) * l2;
    seg(c, x, y, kx, ky, w, col);
    seg(c, kx, ky, ex, ey, w * 0.88, col);
    c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = Math.max(1.5, w * 0.22);
    c.beginPath(); c.moveTo(x - 1, y); c.lineTo(kx - 1, ky); c.stroke();
    dot(c, kx, ky, w * 0.4, trim);
    return { kx, ky, ex, ey, ang: a1 + a2 };
  }

  const PAL = {
    hero: { armor: '#2458e0', dark: '#163a9c', trim: '#f6c64a', glow: '#5ff4ff', skin: '#2458e0', visor: '#7ffbff', cape: '#1c2058', capeIn: '#3a2a8c' },
    soldier: { armor: '#5b3f86', dark: '#3b2860', trim: '#9df25a', glow: '#ff3d9a', skin: '#7fd35a', visor: '#ff2d7a' },
    gunner: { armor: '#3f5a7a', dark: '#2a3d57', trim: '#ffb02e', glow: '#ff3d9a', skin: '#86d0b6', visor: '#ffcf3d' },
    brute: { armor: '#6a2a4a', dark: '#46182f', trim: '#c7ff4a', glow: '#ff4d2e', skin: '#9ad84a', visor: '#ff4d2e' },
    commander: { armor: '#3a1f66', dark: '#24113f', trim: '#2ff5c8', glow: '#e6007a', skin: '#8cff6a', visor: '#2ff5c8', cape: '#5a0f3a', capeIn: '#8a1a5a' },
  };

  /* Generic humanoid rig. Feet at (0,0). p = pose. s = style. */
  function rig(c, p, s) {
    const pal = PAL[s.pal];
    const bulk = s.bulk || 1;
    const hipX = p.dx || 0, hipY = -44 + (p.dy || 0);
    const lean = p.lean || 0;
    const rot = (lx, ly) => [hipX + lx * Math.cos(lean) - ly * Math.sin(lean), hipY + lx * Math.sin(lean) + ly * Math.cos(lean)];
    const [nx, ny] = rot(0, -36);
    const [sfx, sfy] = rot(5, -32);
    const [sbx, sby] = rot(-5, -32);
    const lw = 10 * bulk, aw = 8.5 * bulk;

    if (pal.cape && s.cape) {
      const w = p.cape || 0;
      c.fillStyle = OUT;
      const capePath = () => {
        c.beginPath(); c.moveTo(nx - 2, ny + 4);
        c.quadraticCurveTo(nx - 26 - w * 6, ny + 22, nx - 30 - w * 12, hipY + 26 - w * 4);
        c.lineTo(nx - 18 - w * 8, hipY + 30 - w * 2);
        c.quadraticCurveTo(nx - 10, hipY + 12, nx + 4, ny + 8); c.closePath();
      };
      c.save(); c.lineWidth = 4; c.strokeStyle = OUT; capePath(); c.stroke();
      const g = c.createLinearGradient(nx, ny, nx - 30, hipY + 30);
      g.addColorStop(0, pal.capeIn); g.addColorStop(1, pal.cape);
      c.fillStyle = g; capePath(); c.fill(); c.restore();
    }
    // back leg & arm
    const lb = p.legB || [0.05, -0.05], lf = p.legF || [0.05, -0.05];
    const ab = p.armB || [-0.15, 0.3], af = p.armF || [0.15, 0.3];
    let r = limb(c, hipX - 3, hipY, lb[0], 22, lb[1], 22, lw, pal.dark, pal.trim);
    boot(c, r, pal.dark, pal.trim, bulk);
    r = limb(c, sbx, sby, ab[0], 17, ab[1], 16, aw, pal.dark, pal.trim);
    dot(c, r.ex, r.ey, 5 * bulk, pal.dark);
    if (s.weapon === 'shield') shield(c, r, pal);

    // torso
    c.save(); c.translate(hipX, hipY); c.rotate(lean);
    c.lineJoin = 'round';
    poly(c, [[-10 * bulk, -4], [10 * bulk, -4], [8 * bulk, 6], [-8 * bulk, 6]], pal.dark);
    poly(c, [[-16 * bulk, -38], [16 * bulk, -38], [12 * bulk, -16], [7, -4], [-7, -4], [-12 * bulk, -16]], pal.armor);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.moveTo(-14 * bulk, -37); c.lineTo(-2, -37); c.lineTo(-8, -18); c.closePath(); c.fill();
    c.strokeStyle = pal.trim; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-9, -4); c.lineTo(9, -4); c.stroke();
    if (s.head === 'hero') {
      poly(c, [[-9, -33], [9, -33], [0, -17]], pal.trim);
      c.save(); c.shadowColor = pal.glow; c.shadowBlur = 14; dot(c, 0, -27, 4.5, pal.glow); c.restore();
      glow(c, 0, -27, 14, 'rgba(95,244,255,0.45)', 0.9);
    } else {
      c.save(); c.shadowColor = pal.glow; c.shadowBlur = 10; dot(c, 0, -26, 3.5, pal.glow); c.restore();
      c.strokeStyle = pal.trim; c.lineWidth = 2; c.beginPath(); c.moveTo(-11, -34); c.lineTo(0, -22); c.lineTo(11, -34); c.stroke();
    }
    dot(c, 15 * bulk - 3, -35, 7 * bulk, pal.armor); // pauldron front
    c.fillStyle = pal.trim; c.fillRect(15 * bulk - 8, -37, 9, 2.5);
    if (s.head !== 'hero') { // shoulder spikes
      poly(c, [[15 * bulk - 6, -40], [15 * bulk + 2, -52 - bulk * 3], [15 * bulk + 4, -38]], pal.trim);
    }
    head(c, s, pal, p);
    c.restore();

    // front leg & arm
    r = limb(c, hipX + 3, hipY, lf[0], 22, lf[1], 22, lw, pal.armor, pal.trim);
    boot(c, r, pal.armor, pal.trim, bulk);
    r = limb(c, sfx, sfy, af[0], 17, af[1], 16, aw, pal.armor, pal.trim);
    if (s.weapon === 'blaster') blaster(c, r, pal);
    if (s.weapon === 'blade') blade(c, r, pal, p.blade || 0);
    dot(c, r.ex, r.ey, 5.5 * bulk, pal.trim === '#f6c64a' ? '#2a62ee' : pal.armor);
    if (p.fist) { glow(c, r.ex, r.ey, 16 + p.fist * 14, 'rgba(95,244,255,0.55)', 0.95); }
    if (p.orb) { glow(c, r.ex + 8, r.ey, 10 + p.orb * 16, 'rgba(95,244,255,0.7)', 1); }
  }
  function poly(c, pts, col) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
  }
  function boot(c, r, col, trim, bulk) {
    const fx = r.ex + Math.cos(r.ang) * 9, fy = r.ey - Math.sin(r.ang) * 2;
    seg(c, r.ex - 2, r.ey, fx + 2, fy + 1, 8 * bulk, col);
    c.strokeStyle = trim; c.lineWidth = 2.5; c.beginPath(); c.moveTo(r.ex - 4, r.ey + 4 * bulk); c.lineTo(fx + 4, fy + 4 * bulk); c.stroke();
  }
  function head(c, s, pal, p) {
    if (s.head === 'hero') {
      c.save(); c.translate(2, -48);
      poly(c, [[-10, 6], [-11, -6], [-5, -13], [6, -13], [11, -5], [11, 7], [4, 10], [-6, 10]], pal.armor);
      poly(c, [[-6, -12], [1, -22], [4, -12]], pal.trim); // crest fin
      c.save(); c.shadowColor = pal.glow; c.shadowBlur = 12;
      poly(c, [[1, -4], [12, -5], [11, 1], [2, 1]], pal.visor); c.restore();
      c.fillStyle = pal.trim; c.fillRect(-9, 3, 8, 2.5);
      c.restore();
    } else if (s.head === 'commander') {
      c.save(); c.translate(2, -50);
      poly(c, [[-9, 8], [-10, -8], [-2, -16], [8, -12], [11, 0], [9, 9]], pal.skin);
      poly(c, [[-6, -12], [-18, -30], [-1, -15]], pal.trim); // horns
      poly(c, [[2, -14], [2, -32], [8, -12]], pal.trim);
      c.save(); c.shadowColor = pal.visor; c.shadowBlur = 12;
      poly(c, [[2, -5], [12, -4], [10, 1], [2, 0]], pal.visor); c.restore();
      c.restore();
    } else { // alien grunt / brute
      c.save(); c.translate(2, -49);
      poly(c, [[-9, 8], [-11, -6], [-4, -16], [7, -14], [11, -2], [9, 8]], pal.skin);
      poly(c, [[-11, -4], [-12, -12], [6, -17], [11, -6], [10, -2]], pal.dark); // helmet dome
      c.save(); c.shadowColor = pal.visor; c.shadowBlur = 10;
      c.fillStyle = pal.visor; c.beginPath(); c.ellipse(6, -1, 4.5, 3, -0.2, 0, TAU); c.fill(); c.restore();
      c.fillStyle = OUT; c.fillRect(2, 5, 7, 2);
      c.restore();
    }
  }
  function blaster(c, r, pal) {
    const a = r.ang;
    const dx = Math.sin(a), dy = Math.cos(a);
    seg(c, r.ex - dx * 4, r.ey - dy * 4, r.ex + dx * 18, r.ey + dy * 18, 7, '#2b2d3d');
    dot(c, r.ex + dx * 18, r.ey + dy * 18, 2.5, pal.glow);
  }
  function blade(c, r, pal, ext) {
    const a = r.ang; const dx = Math.sin(a), dy = Math.cos(a); const L = 46 + ext * 10;
    c.save(); c.shadowColor = pal.glow; c.shadowBlur = 16;
    seg(c, r.ex, r.ey, r.ex + dx * L, r.ey + dy * L, 5, '#ff4fb0');
    c.strokeStyle = '#ffe1f2'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(r.ex, r.ey); c.lineTo(r.ex + dx * L, r.ey + dy * L); c.stroke();
    c.restore();
  }
  function shield(c, r, pal) {
    c.save(); c.translate(r.ex + 6, r.ey - 4);
    poly(c, [[-4, -20], [10, -16], [12, 14], [-2, 22], [-6, 10]], pal.dark);
    c.strokeStyle = pal.trim; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(7, 12); c.stroke();
    c.restore();
  }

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
    P.idle = [0, 1].map(i => ({ dy: i, armF: [0.5, 0.9], armB: [-0.1, 0.5] }));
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

  function buildRigSheet(scene, key, fw, fh, scale, style, poses) {
    const names = [];
    Object.keys(poses).forEach(a => poses[a].forEach((p, i) => names.push([a + i, p])));
    const cols = Math.max(1, Math.floor(2048 / fw));
    const rows = Math.ceil(names.length / cols);
    const tex = scene.textures.createCanvas(key, cols * fw, rows * fh);
    const c = tex.getContext();
    names.forEach(([name, p], i) => {
      const fx = (i % cols) * fw, fy = Math.floor(i / cols) * fh;
      c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip();
      c.translate(fx + fw / 2, fy + fh - 8); c.scale(scale, scale);
      if (p.rot) { c.translate(0, -44); c.rotate(p.rot); c.translate(0, 44); }
      rig(c, p, style);
      c.restore();
      tex.add(name, 0, fx, fy, fw, fh);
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

  function canvasTex(scene, key, w, h, draw) {
    const t = scene.textures.createCanvas(key, w, h); draw(t.getContext(), w, h); t.refresh(); return t;
  }

  /* ---------------------------- props & fx ---------------------------- */
  function buildFx(scene) {
    canvasTex(scene, 'fx_spark', 24, 24, (c) => glow(c, 12, 12, 12, 'rgba(255,240,180,0.9)', 1));
    canvasTex(scene, 'fx_glow', 96, 96, (c) => glow(c, 48, 48, 48, 'rgba(95,244,255,0.6)', 1));
    canvasTex(scene, 'fx_fire', 96, 96, (c) => glow(c, 48, 48, 48, 'rgba(255,120,20,0.7)', 1));
    canvasTex(scene, 'fx_smoke', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(70,60,80,0.8)'); g.addColorStop(1, 'rgba(40,30,50,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    canvasTex(scene, 'fx_blast', 110, 64, (c) => {
      const g = c.createLinearGradient(0, 0, 110, 0); g.addColorStop(0, 'rgba(95,244,255,0)'); g.addColorStop(0.6, 'rgba(95,244,255,0.6)'); g.addColorStop(1, 'rgba(200,255,255,0.9)');
      c.fillStyle = g; c.beginPath(); c.ellipse(55, 32, 55, 14, 0, 0, TAU); c.fill(); glow(c, 82, 32, 30, 'rgba(95,244,255,0.8)', 1);
    });
    canvasTex(scene, 'fx_plasma', 48, 24, (c) => { c.fillStyle = 'rgba(255,45,140,0.5)'; c.beginPath(); c.ellipse(24, 12, 24, 8, 0, 0, TAU); c.fill(); glow(c, 34, 12, 12, 'rgba(255,60,160,0.9)', 1); });
    canvasTex(scene, 'fx_ring', 128, 128, (c) => { c.strokeStyle = 'rgba(200,255,255,0.9)'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 56, 0, TAU); c.stroke(); });
    canvasTex(scene, 'fx_marker', 100, 24, (c) => { c.strokeStyle = 'rgba(255,40,60,0.95)'; c.lineWidth = 3; c.beginPath(); c.ellipse(50, 12, 46, 9, 0, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,40,60,0.25)'; c.fill(); });
    canvasTex(scene, 'fx_missile', 26, 64, (c) => { glow(c, 13, 10, 13, 'rgba(255,150,40,0.8)', 1); poly(c, [[7, 16], [19, 16], [19, 50], [13, 62], [7, 50]], '#5a2d6e'); c.fillStyle = '#2ff5c8'; c.fillRect(9, 44, 8, 3); });
    canvasTex(scene, 'fx_shock', 90, 50, (c) => { const g = c.createLinearGradient(0, 50, 0, 0); g.addColorStop(0, 'rgba(255,79,176,0.95)'); g.addColorStop(1, 'rgba(255,79,176,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(45, -20, 90, 50); c.fill(); });
    canvasTex(scene, 'debris', 44, 40, (c) => { poly(c, [[4, 30], [10, 6], [30, 2], [40, 18], [34, 36], [12, 38]], '#4a4458'); c.fillStyle = '#ff8a2a'; c.fillRect(14, 14, 6, 6); });
    // coin spin sheet (6 frames)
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
    // fire sheet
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
    // crate & car wreck
    canvasTex(scene, 'crate', 84, 70, (c) => { poly(c, [[3, 3], [81, 3], [81, 67], [3, 67]], '#3b3550'); c.strokeStyle = '#ffb700'; c.lineWidth = 3; c.strokeRect(10, 10, 64, 50); c.beginPath(); c.moveTo(10, 10); c.lineTo(74, 60); c.stroke(); c.fillStyle = '#00f0ff'; c.fillRect(36, 4, 12, 4); });
    canvasTex(scene, 'car', 220, 90, (c) => {
      poly(c, [[8, 70], [16, 40], [60, 34], [90, 10], [160, 10], [196, 38], [214, 46], [214, 72]], '#3a2a5c');
      poly(c, [[96, 16], [154, 16], [180, 38], [74, 38]], '#1a2f4a');
      c.fillStyle = 'rgba(0,240,255,0.5)'; c.fillRect(100, 20, 22, 14); c.fillRect(128, 20, 22, 14);
      c.strokeStyle = '#e6007a'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 56); c.lineTo(210, 56); c.stroke();
      dot(c, 54, 74, 14, '#15121f'); dot(c, 172, 74, 14, '#15121f'); dot(c, 54, 74, 5, '#666'); dot(c, 172, 74, 5, '#666');
    });
    // civilian (2 frames: cower, run)
    const cv = scene.textures.createCanvas('civ', 64 * 3, 96); const vc = cv.getContext();
    const civPose = [{ dy: 12, lean: 0.5, legF: [1.0, -1.6], legB: [0.5, -1.6], armF: [2.4, 1.4], armB: [2.2, 1.4] },
      { lean: 0.2, legF: [0.6, -0.4], legB: [-0.6, -0.8], armF: [-0.6, 1.0], armB: [0.7, 1.0] }, { lean: 0.2, legF: [-0.5, -0.8], legB: [0.6, -0.4], armF: [0.6, 1.0], armB: [-0.6, 1.0] }];
    PAL.civ = { armor: '#c96a2b', dark: '#3a4a6a', trim: '#e8d6b8', glow: '#e8d6b8', skin: '#e2b48a', visor: '#2a1a10' };
    civPose.forEach((p, i) => { vc.save(); vc.translate(i * 64 + 32, 92); vc.scale(0.62, 0.62); rig(vc, p, { pal: 'civ', head: 'grunt' }); vc.restore(); cv.add(i, 0, i * 64, 0, 64, 96); });
    cv.refresh();
    scene.anims.create({ key: 'civ_run', frames: [1, 2].map(i => ({ key: 'civ', frame: i })), frameRate: 8, repeat: -1 });
  }

  /* ---------------------------- war machine ---------------------------- */
  function buildRavager(scene) {
    canvasTex(scene, 'rv_hull', 380, 240, (c) => {
      c.save(); c.translate(190, 130);
      poly(c, [[-170, 30], [-150, -40], [-90, -90], [60, -96], [150, -50], [176, 20], [130, 80], [-120, 86]], '#3a1660');
      poly(c, [[-140, 20], [-120, -30], [-70, -70], [50, -74], [130, -36], [150, 14], [110, 60], [-100, 64]], '#4e1f80');
      for (let i = 0; i < 6; i++) poly(c, [[-110 + i * 42, -80 + Math.abs(i - 2.5) * 6], [-92 + i * 42, -128 + Math.abs(i - 2.5) * 10], [-76 + i * 42, -82 + Math.abs(i - 2.5) * 6]], '#1fbf9e');
      c.strokeStyle = '#c8ff3a'; c.lineWidth = 4; c.shadowColor = '#c8ff3a'; c.shadowBlur = 12;
      c.beginPath(); c.moveTo(-120, 10); c.lineTo(-60, -40); c.lineTo(60, -44); c.lineTo(120, 4); c.stroke();
      c.beginPath(); c.moveTo(-90, 50); c.lineTo(100, 46); c.stroke();
      c.fillStyle = '#ff2d55'; c.shadowColor = '#ff2d55'; c.beginPath(); c.ellipse(-70, -20, 14, 7, -0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-20, -28, 14, 7, -0.1, 0, TAU); c.fill();
      c.shadowBlur = 0; dot(c, 40, 14, 40, '#160a2a');
      c.restore();
    });
    canvasTex(scene, 'rv_core', 96, 96, (c) => { glow(c, 48, 48, 48, 'rgba(200,255,58,0.85)', 1); dot(c, 48, 48, 18, '#eaffb0'); });
    canvasTex(scene, 'rv_cannon', 220, 70, (c) => { poly(c, [[10, 14], [150, 18], [210, 26], [210, 44], [150, 52], [10, 56]], '#2a1048'); c.fillStyle = '#c8ff3a'; c.fillRect(30, 30, 120, 6); dot(c, 22, 35, 20, '#4e1f80'); glow(c, 208, 35, 20, 'rgba(255,45,140,0.8)', 1); });
    canvasTex(scene, 'rv_leg', 90, 220, (c) => { seg(c, 45, 10, 20, 110, 26, '#2e1250'); seg(c, 20, 110, 50, 200, 22, '#2e1250'); dot(c, 20, 110, 14, '#1fbf9e'); poly(c, [[14, 196], [84, 196], [88, 216], [6, 216]], '#1a0a30'); });
  }

  /* ---------------------------- city layers ---------------------------- */
  function buildCity(scene, H) {
    canvasTex(scene, 'city_mid', 1024, 340, (c, w, h) => {
      let x = 0, seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      while (x < w) {
        const bw = 60 + rnd() * 90, bh = 120 + rnd() * 200;
        const g = c.createLinearGradient(0, h - bh, 0, h); g.addColorStop(0, '#2a1446'); g.addColorStop(1, '#120824');
        c.fillStyle = g; c.fillRect(x, h - bh, bw, bh);
        if (rnd() > 0.6) { c.fillRect(x + bw / 2 - 3, h - bh - 30, 6, 30); c.fillStyle = '#ff2d7a'; c.fillRect(x + bw / 2 - 3, h - bh - 32, 6, 4); }
        for (let wy = h - bh + 10; wy < h - 10; wy += 14) for (let wx = x + 8; wx < x + bw - 8; wx += 12) {
          if (rnd() > 0.55) { c.fillStyle = rnd() > 0.7 ? 'rgba(0,240,255,0.55)' : 'rgba(255,183,0,0.45)'; c.fillRect(wx, wy, 5, 7); }
        }
        x += bw + 4 + rnd() * 10;
      }
    });
    canvasTex(scene, 'city_near', 1024, 260, (c, w, h) => {
      for (let i = 0; i < 4; i++) { // lamp posts
        const x = 120 + i * 256; seg(c, x, h, x, h - 170, 6, '#1d1430'); seg(c, x, h - 170, x + 34, h - 180, 5, '#1d1430');
        glow(c, x + 36, h - 176, 40, 'rgba(0,240,255,0.35)', 0.7);
      }
      const sign = (x, y, col, txt) => { c.fillStyle = '#140a22'; c.fillRect(x, y, 120, 38); c.strokeStyle = col; c.lineWidth = 3; c.shadowColor = col; c.shadowBlur = 14; c.strokeRect(x + 4, y + 4, 112, 30); c.fillStyle = col; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText(txt, x + 60, y + 26); c.shadowBlur = 0; };
      sign(220, h - 210, '#e6007a', 'NEO-MART'); sign(700, h - 190, '#ffb700', 'METRO 24');
      c.fillStyle = '#1a1030'; c.fillRect(0, h - 26, w, 26); c.fillStyle = '#e6007a'; c.fillRect(0, h - 26, w, 3);
    });
    canvasTex(scene, 'ground', 512, 120, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b2340'); g.addColorStop(1, '#120c1e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#3d3358'; c.fillRect(0, 0, w, 12); c.fillStyle = '#00f0ff'; c.globalAlpha = 0.6; c.fillRect(0, 12, w, 2); c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,183,0,0.7)'; for (let x = 20; x < w; x += 128) c.fillRect(x, 56, 64, 6);
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 12); c.stroke(); }
    });
    portrait(scene);
  }

  const HERO_RATES = { idle: [6, -1], walk: [11, -1], run: [15, -1], jump: [8, 0], djump: [18, 0], fall: [6, -1], land: [14, 0], punch1: [20, 0], punch2: [20, 0], punch3: [16, 0], heavy: [14, 0], blast: [14, 0], hurt: [10, 0], dodge: [14, 0], victory: [5, -1], defeat: [5, 0] };
  const DEFAULT_HERO = Object.assign({}, PAL.hero);
  const HEX = /^#[0-9a-fA-F]{6}$/;
  let currentSuit = JSON.stringify(DEFAULT_HERO);
  function portrait(scene) {
    canvasTex(scene, 'portrait', 72, 72, (c) => { c.save(); c.translate(32, 120); c.scale(1.6, 1.6); rig(c, { armF: [0.2, 0.3] }, { pal: 'hero', head: 'hero', cape: false }); c.restore(); });
  }

  window.Forge = {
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
      buildRigSheet(scene, 'hero', 128, 128, 1.0, { pal: 'hero', head: 'hero', cape: true }, poses);
      anims(scene, 'hero', poses, HERO_RATES);
      portrait(scene);
    },
    build(scene, H) {
      const hp = buildRigSheet(scene, 'hero', 128, 128, 1.0, { pal: 'hero', head: 'hero', cape: true }, heroPoses());
      anims(scene, 'hero', hp, HERO_RATES);
      const gp = gruntPoses();
      buildRigSheet(scene, 'soldier', 128, 128, 0.92, { pal: 'soldier', head: 'grunt' }, gp);
      anims(scene, 'soldier', gp, { idle: [4, -1], walk: [8, -1], attack: [10, 0], shoot: [8, 0], hurt: [6, 0], die: [1, 0] });
      buildRigSheet(scene, 'gunner', 128, 128, 0.9, { pal: 'gunner', head: 'grunt', weapon: 'blaster' }, gp);
      anims(scene, 'gunner', gp, { idle: [4, -1], walk: [8, -1], attack: [10, 0], shoot: [8, 0], hurt: [6, 0], die: [1, 0] });
      buildRigSheet(scene, 'brute', 176, 176, 1.3, { pal: 'brute', head: 'grunt', bulk: 1.35, weapon: 'shield' }, gp);
      anims(scene, 'brute', gp, { idle: [4, -1], walk: [6, -1], attack: [8, 0], shoot: [8, 0], hurt: [6, 0], die: [1, 0] });
      const cp = commanderPoses();
      buildRigSheet(scene, 'commander', 224, 224, 1.6, { pal: 'commander', head: 'commander', bulk: 1.15, cape: true, weapon: 'blade' }, cp);
      anims(scene, 'commander', cp, { idle: [4, -1], walk: [8, -1], attack: [10, 0], shoot: [8, 0], hurt: [6, 0], die: [1, 0], slash: [12, 0], slam: [8, 0] });
      buildFx(scene); buildRavager(scene); buildCity(scene, H);
    },
  };
})();
