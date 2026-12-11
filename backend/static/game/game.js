/* LEGENDS: DOOMSDAY – Mission 01: THE FIRST INVASION + SURVIVAL ARENA (Phaser 3).
 * Independent gameplay module. Talks to the host app only through Bridge messages:
 *  out: ready | report{stage,result,defeated,stats} | arena_finish{waves,kills} | haptic | exit | replay{stage,mode} | error
 *  in : init{runId,mode,stage,balance,sound,music,suit,difficulty,leftHanded,reduceFx,bestWave} | result{reqId,ok,data} | pause | back */
(function () {
  'use strict';
  const H = 540, GROUND = 462, WORLD_W = 8800;
  const AR = (window.Forge && Forge.R) || 1; // art supersampling factor
  const ZOOM = 1.14; // closer camera while exploring; eases back to 1 in arena and boss locks
  const W = Math.round(Math.min(1300, Math.max(820, H * window.innerWidth / Math.max(1, window.innerHeight))));
  const STAGE_X = { 1: 60, 2: 2620, 3: 5640, 4: 7080 };
  const STAGE_NAME = { 1: 'CITY DEFENSE', 2: 'ALIEN ATTACK', 3: 'MINI-BOSS', 4: 'FINAL BOSS' };
  const LOCAL_REWARD = { normal: 5, elite: 15, miniboss: 50, boss: 100, coin: 2 };
  const FONT = 'Rajdhani, sans-serif';
  const clamp = Phaser.Math.Clamp;
  const Rect = Phaser.Geom.Rectangle;
  const hitTest = Phaser.Geom.Intersects.RectangleToRectangle;

  const DIFF = { easy: { taken: 0.6, label: 'EASY' }, normal: { taken: 1, label: 'NORMAL' }, hard: { taken: 1.4, label: 'HARD' } };
  const RANKS = [[5, 'NICE!', '#00F0FF'], [10, 'GREAT!', '#00FF66'], [20, 'AWESOME!', '#FFB700'], [30, 'TITANIC!', '#ff4fb0'], [50, 'LEGENDARY!', '#ffffff']];
  const G = {
    runId: null, queue: [], stage: 1, balance: 0, pending: 0, sound: true, music: true, started: false,
    hp: 100, maxHp: 100, en: 100, maxEn: 100, ult: 0, boss: null, combo: 0, comboT: 0, prompt: '',
    summary: null, mode: 'mission', difficulty: 'normal', leftHanded: false, reduceFx: false, bestWave: 0, suit: null,
    wave: 0, stageHits: 0, stageStart: 0, seenIntro: false,
  };
  const Ctl = { mx: 0, jump: false, punch: false, heavy: false, special: false, dodge: false, nova: false,
    clearEdges() { this.jump = this.punch = this.heavy = this.special = this.dodge = this.nova = false; } };
  function newSummary() { return { coins: 0, xp: 0, bonus: 0, first: false, kills: 0, civilians: 0, start: Date.now(), stars: {}, levelUps: [], achievements: [], capped: false, bestCombo: 0 }; }
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} } };

  /* ------------------------------ bridge ------------------------------ */
  const Bridge = {
    seq: 0, pending: {},
    send(m) {
      m.__ld = 1; const s = JSON.stringify(m);
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
      else if (window.parent !== window) window.parent.postMessage(s, '*');
    },
    request(m, timeout) {
      const id = ++this.seq; m.reqId = id;
      return new Promise((res, rej) => {
        this.pending[id] = { res, rej }; this.send(m);
        setTimeout(() => { if (this.pending[id]) { delete this.pending[id]; rej({ status: 0, error: 'timeout' }); } }, timeout || 12000);
      });
    },
    hapticT: 0,
    haptic(kind) { const n = Date.now(); if (n - this.hapticT < 90) return; this.hapticT = n; this.send({ type: 'haptic', kind }); },
  };
  function handle(d) {
    if (d.type === 'result') {
      const p = Bridge.pending[d.reqId]; if (!p) return; delete Bridge.pending[d.reqId];
      d.ok ? p.res(d.data) : p.rej({ status: d.status || 0, error: d.error });
    } else if (d.type === 'init') {
      G.runId = d.runId; G.stage = d.stage || 1; G.balance = d.balance || 0; G.sound = d.sound !== false; G.music = d.music !== false;
      G.mode = d.mode === 'arena' ? 'arena' : 'mission'; G.difficulty = DIFF[d.difficulty] ? d.difficulty : 'normal';
      G.leftHanded = !!d.leftHanded; G.reduceFx = !!d.reduceFx; G.ads = !!d.ads; G.bestWave = d.bestWave || 0; G.suit = d.suit || null;
      G.summary = newSummary(); G.pending = 0; G.queue = []; G.initReceived = true;
      if (G.bootDone) startGame();
    } else if (d.type === 'pause') { hud() && hud().pauseGame(); Music.stop(); }
    else if (d.type === 'back') { hud() && hud().onBack(); }
  }
  function onMsg(e) { let d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { return; } } if (d && d.__ld) handle(d); }
  window.addEventListener('message', onMsg); document.addEventListener('message', onMsg);
  window.__ldRecv = handle;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Music.stop(); if (hud()) hud().pauseGame(); } });

  async function send(stage, result, defeated, stats) {
    let last;
    for (let i = 0; i < 3; i++) {
      try { return await Bridge.request({ type: 'report', runId: G.runId, stage, result, defeated, stats: stats || {} }); }
      catch (e) { last = e; if (e.status) break; await new Promise(r => setTimeout(r, 1500)); }
    }
    throw last;
  }
  function applyResult(r) {
    G.balance = r.profile.coins; G.summary.coins += r.coins_earned; G.summary.xp += r.xp_earned;
    if (r.stars) G.summary.stars[r.stage] = r.stars;
    if (r.capped) G.summary.capped = true;
    celebrate(r);
  }
  // Level-ups and achievements are decided by the server; the game just throws the party.
  function celebrate(r) {
    const h = hud(); if (!h || !r) return;
    (r.level_ups || []).forEach((l, i) => { G.summary.levelUps.push(l); setTimeout(() => { h.levelUp(l); }, 600 + i * 2200); });
    (r.new_achievements || []).forEach((a, i) => { G.summary.achievements.push(a); setTimeout(() => h.achievement(a), 1200 + i * 2600); });
  }
  // Checkpoints that failed (offline / too early) are queued and re-sent, in order, before any later report.
  async function flushQueue() {
    while (G.queue.length) {
      const q = G.queue[0];
      const r = await send(q.stage, 'stage_clear', q.defeated, q.stats);
      G.queue.shift(); applyResult(r); G.pending = Math.max(0, G.pending - r.coins_earned);
      hud() && hud().toast('CHECKPOINT ' + q.stage + ' SYNCED  +' + r.coins_earned + ' COINS');
    }
  }
  async function report(stage, result, defeated, stats) {
    if (!G.runId) throw { status: 0, error: 'offline' };
    await flushQueue();
    return send(stage, result, defeated, stats);
  }

  /* ------------------------------ audio ------------------------------ */
  const Sfx = {
    ctx: null, last: {},
    init() {
      if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; } }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(f1, f2, dur, type, vol) {
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
    },
    noise(dur, vol, freq) {
      const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * dur);
      const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
      s.connect(f).connect(g).connect(c.destination); s.start(t);
    },
    play(name) {
      if (!G.sound || !this.ctx) return;
      const now = performance.now(); if (now - (this.last[name] || 0) < 45) return; this.last[name] = now;
      try {
        switch (name) {
          case 'punch': this.noise(0.07, 0.35, 1600); this.tone(180, 60, 0.09, 'sine', 0.35); break;
          case 'heavy': this.noise(0.22, 0.6, 900); this.tone(120, 35, 0.25, 'sine', 0.6); break;
          case 'blast': this.tone(220, 1200, 0.25, 'sawtooth', 0.12); this.tone(440, 1800, 0.2, 'sine', 0.12); break;
          case 'jump': this.tone(260, 620, 0.12, 'square', 0.06); break;
          case 'dodge': this.noise(0.15, 0.2, 3000); break;
          case 'coin': this.tone(988, 988, 0.06, 'square', 0.07); setTimeout(() => this.tone(1319, 1319, 0.12, 'square', 0.07), 60); break;
          case 'hurt': this.tone(300, 90, 0.2, 'sawtooth', 0.15); break;
          case 'zap': this.tone(900, 300, 0.15, 'square', 0.06); break;
          case 'boom': this.noise(0.6, 0.7, 500); this.tone(90, 30, 0.5, 'sine', 0.5); break;
          case 'laser': this.tone(140, 160, 0.6, 'sawtooth', 0.12); break;
          case 'alarm': this.tone(600, 400, 0.3, 'square', 0.08); break;
          case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.25, 'triangle', 0.12), i * 140)); break;
          case 'rank': [784, 1175].forEach((f, i) => setTimeout(() => this.tone(f, f * 1.01, 0.14, 'square', 0.06), i * 70)); break;
          case 'star': this.tone(1568, 2093, 0.18, 'triangle', 0.1); break;
          case 'heal': [523, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.12, 'sine', 0.1), i * 60)); break;
          case 'charge': this.tone(200, 1600, 0.9, 'sawtooth', 0.08); this.tone(100, 800, 0.9, 'sine', 0.15); break;
          case 'nova': this.noise(1.2, 0.8, 1200); this.tone(60, 30, 1.2, 'sine', 0.8); this.tone(880, 110, 1.0, 'sawtooth', 0.12); break;
          case 'levelup': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.2, 'triangle', 0.11), i * 90)); break;
          case 'ready': this.tone(660, 1320, 0.25, 'triangle', 0.09); break;
        }
      } catch (_) {}
    },
  };

  /* ---------------- original procedural synthwave score (WebAudio) ----------------
   * A 4-bar loop in A minor; intensity picks which layers play. No audio files needed. */
  const Music = {
    timer: null, step: 0, next: 0, mode: 'calm', gain: null,
    PROG: { calm: [57, 53, 48, 55], combat: [57, 53, 48, 55], boss: [57, 58, 53, 52] }, // Am F C G  |  Am Bb F E
    BPM: { calm: 100, combat: 116, boss: 132 },
    hz(n) { return 440 * Math.pow(2, (n - 69) / 12); },
    start(mode) {
      if (mode) this.mode = mode;
      if (!G.music || !Sfx.ctx || this.timer) return;
      const c = Sfx.ctx;
      if (!this.gain) { this.gain = c.createGain(); this.gain.connect(c.destination); }
      this.gain.gain.cancelScheduledValues(c.currentTime); this.gain.gain.setValueAtTime(0.0001, c.currentTime);
      this.gain.gain.exponentialRampToValueAtTime(0.55, c.currentTime + 1.2);
      this.next = c.currentTime + 0.08;
      this.timer = setInterval(() => this.tick(), 30);
    },
    setMode(mode) { this.mode = mode; if (!this.timer) this.start(mode); },
    stop() {
      if (!this.timer) return; clearInterval(this.timer); this.timer = null;
      if (this.gain && Sfx.ctx) { const t = Sfx.ctx.currentTime; this.gain.gain.cancelScheduledValues(t); this.gain.gain.setValueAtTime(this.gain.gain.value, t); this.gain.gain.linearRampToValueAtTime(0.0001, t + 0.25); }
    },
    tick() {
      const c = Sfx.ctx; if (!c) return;
      while (this.next < c.currentTime + 0.12) { this.play(this.step, this.next); this.next += 60 / this.BPM[this.mode] / 4; this.step = (this.step + 1) % 64; }
    },
    voice(f, t, dur, type, vol, cutoff) {
      const c = Sfx.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
      o.type = type; o.frequency.setValueAtTime(f, t); fl.type = 'lowpass'; fl.frequency.setValueAtTime(cutoff || 2400, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(fl).connect(g).connect(this.gain); o.start(t); o.stop(t + dur + 0.02);
    },
    hit(t, dur, vol, freq, type) {
      const c = Sfx.ctx, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = b; f.type = type || 'highpass'; f.frequency.value = freq; g.gain.value = vol;
      src.connect(f).connect(g).connect(this.gain); src.start(t);
    },
    play(step, t) {
      const m = this.mode, bar = Math.floor(step / 16), s16 = step % 16, root = this.PROG[m][bar];
      const minor = m === 'boss' ? (bar === 3 ? [0, 4, 7] : bar === 1 ? [0, 4, 7] : [0, 3, 7]) : (bar === 0 ? [0, 3, 7] : [0, 4, 7]);
      // bass: driving eighths
      if (s16 % 2 === 0) this.voice(this.hz(root - 24 + (s16 === 14 ? 12 : 0)), t, 0.2, 'sawtooth', m === 'calm' ? 0.09 : 0.13, m === 'boss' ? 900 : 600);
      // arpeggio
      const arp = [0, 1, 2, 1, 2, 0, 1, 2][s16 % 8];
      if (m !== 'calm' || s16 % 2 === 0) this.voice(this.hz(root + 12 + minor[arp] + (s16 >= 8 && m === 'boss' ? 12 : 0)), t, 0.16, m === 'boss' ? 'square' : 'triangle', 0.045, 3200);
      // pad chord on the bar
      if (s16 === 0) minor.forEach(iv => this.voice(this.hz(root + iv), t, 60 / this.BPM[m] * 3.6, 'sawtooth', 0.018, 1200));
      // drums
      if (m !== 'calm' && s16 % 4 === 0) { this.voice(150, t, 0.18, 'sine', 0.5, 400); }
      if (m === 'calm' && s16 === 0) { this.voice(120, t, 0.2, 'sine', 0.3, 300); }
      if (m !== 'calm' && (s16 === 4 || s16 === 12)) this.hit(t, 0.16, 0.22, 1400, 'bandpass');
      if (s16 % 2 === 1) this.hit(t, 0.04, m === 'calm' ? 0.05 : 0.09, 7000);
    },
  };

  let game;
  const hud = () => game && game.scene.getScene('Hud');
  function startGame() {
    G.started = true;
    try { Forge.applySuit(game.scene.getScene('Boot'), G.suit); } catch (_) {}
    ['Boot', 'Main', 'Hud', 'Open'].forEach(k => { if (game.scene.isActive(k) || game.scene.isPaused(k)) game.scene.stop(k); });
    if (G.mode === 'mission' && G.stage === 1 && !G.seenIntro) { G.seenIntro = true; game.scene.start('Open'); } else { game.scene.start('Main'); }
  }
  // Retry / replay always asks the host for a fresh server run; offline play restarts locally.
  function restartRun(stage) {
    Music.stop();
    if (G.runId) Bridge.send({ type: 'replay', stage, mode: G.mode });
    else { G.stage = stage; G.summary = newSummary(); startGame(); }
  }
  function fx() { return !G.reduceFx; }

  function txt(scene, x, y, s, size, color, extra) {
    return scene.add.text(x, y, s, Object.assign({ fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color: color || '#ffffff', stroke: '#0a0418', strokeThickness: Math.max(3, size / 7) }, extra || {}));
  }
  function coverBg(scene, key, bottom) {
    const img = scene.add.image(W / 2, 0, key).setOrigin(0.5, 0).setScrollFactor(0, 1);
    const s = Math.max((W * 1.12) / img.width, bottom / img.height); img.setScale(s); img.y = bottom - img.height * s;
    return img;
  }

  /* =============================== BOOT =============================== */
  class Boot extends Phaser.Scene {
    constructor() { super('Boot'); }
    preload() {
      const t = txt(this, W / 2, H / 2, 'LOADING METRO CITY…', 28, '#00F0FF').setOrigin(0.5);
      const bar = this.add.rectangle(W / 2 - 150, H / 2 + 40, 2, 6, 0x00f0ff).setOrigin(0, 0.5);
      this.load.on('progress', v => { bar.width = 300 * v; });
      this.load.image('bg_city', 'assets/bg_city.jpg');
      this.load.image('bg_boss', 'assets/bg_boss.jpg');
      this.t = t;
    }
    create() {
      Forge.build(this, H);
      const done = () => {
        G.bootDone = true; this.t.setText('TOUCH TO BEGIN');
        Bridge.send({ type: 'ready', width: W });
        if (G.initReceived) startGame();
        else setTimeout(() => { if (!G.started) { G.summary = newSummary(); startGame(); } }, 2500); // standalone / offline
      };
      if (document.fonts && document.fonts.load) document.fonts.load('700 24px Rajdhani').then(done, done); else done();
    }
  }

  /* ========================= OPENING CINEMATIC ========================= */
  class Open extends Phaser.Scene {
    constructor() { super('Open'); }
    create() {
      coverBg(this, 'bg_city', H);
      this.add.rectangle(0, 0, W, H, 0x0d0614, 0.35).setOrigin(0);
      const beam = this.add.image(W * 0.62, 300, 'fx_glow').setTint(0x9dff5a).setScale(1.2, 0.1).setAlpha(0).setBlendMode('ADD');
      const ship = this.add.image(W * 0.62, -160, 'rv_hull').setScale(0.55);
      this.tweens.add({ targets: ship, y: 170, duration: 4200, ease: 'Sine.easeOut', onComplete: () => {
        this.cameras.main.shake(400, 0.01); Sfx.play('boom');
        this.tweens.add({ targets: beam, alpha: 0.8, scaleY: 4, duration: 600 });
      } });
      for (let i = 0; i < 6; i++) {
        const d = this.add.image(-50 - i * 120, 60 + Math.random() * 160, 'fx_plasma').setScale(0.7).setBlendMode('ADD');
        this.tweens.add({ targets: d, x: W + 100, duration: 3000 + i * 400, delay: i * 300, repeat: -1 });
      }
      this.add.rectangle(0, H - 120, W, 120, 0x000000, 0.65).setOrigin(0);
      const lines = ['METRO CITY  ·  21:04 HOURS', 'An unknown alien armada tears open the sky…', 'Their command vehicle has landed downtown.', 'Civilians are trapped. The army is advancing.', 'One hero stands between Earth and extinction.'];
      const line = txt(this, 40, H - 92, '', 26, '#ffffff');
      let li = 0;
      const typeLine = () => {
        if (li >= lines.length) return this.title();
        const s = lines[li++]; let n = 0; line.setText('');
        this.time.addEvent({ delay: 28, repeat: s.length - 1, callback: () => { line.setText(s.slice(0, ++n)); } });
        this.time.delayedCall(s.length * 28 + 1300, typeLine);
      };
      typeLine();
      this.input.once('pointerdown', () => { Sfx.init(); Music.start('calm'); });
      const skip = txt(this, W - 24, 20, 'SKIP ▶', 24, '#FFB700').setOrigin(1, 0).setInteractive({ useHandCursor: true });
      skip.on('pointerdown', () => { Sfx.init(); this.go(); });
      this.input.keyboard && this.input.keyboard.on('keydown-ENTER', () => this.go());
    }
    title() {
      const a = txt(this, W / 2, H / 2 - 40, 'MISSION 01', 30, '#00F0FF').setOrigin(0.5).setAlpha(0);
      const b = txt(this, W / 2, H / 2 + 10, 'THE FIRST INVASION', 64, '#FFB700').setOrigin(0.5).setScale(2).setAlpha(0);
      this.tweens.add({ targets: a, alpha: 1, duration: 400 });
      this.tweens.add({ targets: b, alpha: 1, scale: 1, duration: 500, ease: 'Back.easeOut' });
      this.time.delayedCall(2200, () => this.go());
    }
    go() {
      if (this.leaving) return; this.leaving = true;
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Main'));
    }
  }

  /* =============================== HERO =============================== */
  class Hero {
    constructor(scene, x) {
      this.s = scene;
      const sp = this.sp = scene.physics.add.sprite(x, GROUND - 2, 'hero', 'idle0').setOrigin(0.5, 1).setScale(1 / AR);
      sp.body.setSize(36 * AR, 90 * AR); sp.body.setOffset(46 * AR, 30 * AR); sp.setGravityY(1800); sp.setCollideWorldBounds(true); sp.setDepth(10);
      sp.setMaxVelocity(900, 1400);
      this.facing = 1; this.jumps = 0; this.actionT = 0; this.comboStep = 0; this.comboWin = 0;
      this.cdHeavy = 0; this.cdSpecial = 0; this.cdDodge = 0; this.dodgeT = 0; this.inv = 0; this.hurtT = 0;
      this.dead = false; this.locked = false; this.air = false; this.anim = '';
      this.stats = { moved: 0, djump: false, punches: 0, heavy: 0, special: 0, dodge: 0 };
      this.lastX = x;
    }
    get x() { return this.sp.x; } get y() { return this.sp.y; }
    rect() { const b = this.sp.body; return new Rect(b.x, b.y, b.width, b.height); }
    play(a, force) { if (this.anim === a && !force) return; this.anim = a; this.sp.play('hero_' + a, true); }
    action(a, t) { this.actionT = t; this.anim = ''; this.play(a, true); }
    update(dt) {
      const sp = this.sp, b = sp.body;
      [ 'actionT', 'comboWin', 'cdHeavy', 'cdSpecial', 'cdDodge', 'inv', 'hurtT', 'dodgeT' ].forEach(k => { this[k] = Math.max(0, this[k] - dt); });
      sp.setAlpha(this.inv > 0 && this.dodgeT <= 0 ? (Math.floor(this.inv * 20) % 2 ? 0.45 : 1) : 1);
      if (this.dead || this.locked) { if (!this.dead) sp.setVelocityX(0); Ctl.clearEdges(); return; }
      G.en = Math.min(G.maxEn, G.en + 7 * dt);
      const onGround = b.blocked.down || b.touching.down;
      if (onGround && this.air) { this.air = false; this.jumps = 0; if (this.actionT <= 0) this.action('land', 0.1); this.s.dust(sp.x, GROUND); }
      if (!onGround) this.air = true;
      this.stats.moved += Math.abs(sp.x - this.lastX); this.lastX = sp.x;

      if (this.hurtT > 0) { Ctl.clearEdges(); return; }
      const mx = Ctl.mx; const busy = this.actionT > 0;
      if (this.dodgeT > 0) { sp.setVelocityX(this.facing * 640); if (Math.random() < 0.5) this.s.ghost(sp); }
      else {
        const run = Math.abs(mx) > 0.72;
        let speed = run ? 360 : 230; if (busy) speed *= onGround ? 0.15 : 0.6;
        sp.setVelocityX(Math.abs(mx) > 0.12 ? mx * speed : 0);
        if (Math.abs(mx) > 0.15 && !busy) this.facing = mx > 0 ? 1 : -1;
      }
      sp.setFlipX(this.facing < 0);

      if (Ctl.nova && G.ult >= 100 && !this.nova) { Ctl.clearEdges(); this.s.titanNova(this); return; }
      if (Ctl.jump) {
        if (onGround || this.jumps === 0) { sp.setVelocityY(-730); this.jumps = 1; this.air = true; this.action('jump', 0.12); Sfx.play('jump'); }
        else if (this.jumps === 1) { sp.setVelocityY(-660); this.jumps = 2; this.action('djump', 0.24); Sfx.play('jump'); this.stats.djump = true; this.s.ring(sp.x, sp.y - 20, 0x00f0ff, 0.5); }
      }
      if (Ctl.dodge && this.cdDodge <= 0 && G.en >= 10) {
        G.en -= 10; this.cdDodge = 0.75; this.dodgeT = 0.28; this.inv = 0.36; this.action('dodge', 0.28); Sfx.play('dodge'); this.stats.dodge++;
        if (Math.abs(mx) > 0.15) this.facing = mx > 0 ? 1 : -1;
      } else if (Ctl.special && this.cdSpecial <= 0) {
        if (G.en >= 30) {
          G.en -= 30; this.cdSpecial = 0.6; this.action('blast', 0.34); this.stats.special++;
          this.s.time.delayedCall(130, () => { if (!this.dead) this.s.fireBlast(this); });
        } else this.s.floatText(sp.x, sp.y - 120, 'LOW ENERGY', '#00F0FF');
      } else if (Ctl.heavy && this.cdHeavy <= 0 && this.actionT <= 0.05) {
        this.cdHeavy = 0.7; this.action('heavy', 0.42); this.stats.heavy++;
        this.s.time.delayedCall(170, () => { if (!this.dead) this.s.meleeHit(this, 95, 30, 460, true); });
      } else if (Ctl.punch && (this.actionT <= 0.06 || (this.comboWin > 0 && this.actionT <= 0.12))) {
        this.comboStep = this.comboWin > 0 ? (this.comboStep + 1) % 3 : 0;
        const fin = this.comboStep === 2;
        this.action('punch' + (this.comboStep + 1), fin ? 0.26 : 0.19); this.comboWin = 0.42; this.stats.punches++;
        if (onGround) sp.setVelocityX(this.facing * 60);
        this.s.time.delayedCall(60, () => { if (!this.dead) this.s.meleeHit(this, fin ? 78 : 68, fin ? 16 : 10, fin ? 300 : 120, false, fin); });
      }
      Ctl.clearEdges();

      if (this.actionT <= 0) {
        if (!onGround) this.play(this.jumps === 2 && b.velocity.y < 0 ? 'djump' : (b.velocity.y < 0 ? 'jump' : 'fall'));
        else if (Math.abs(b.velocity.x) > 300) this.play('run');
        else if (Math.abs(b.velocity.x) > 10) this.play('walk');
        else this.play('idle');
      }
    }
    damage(d, fromX) {
      if (this.dead || this.inv > 0 || this.s.ended || this.nova) return false;
      d = Math.max(1, Math.round(d * DIFF[G.difficulty].taken)); G.stageHits++;
      G.hp = Math.max(0, G.hp - d); this.inv = 0.7; this.hurtT = 0.28; this.actionT = 0;
      this.anim = ''; this.play('hurt', true);
      this.sp.setVelocity((this.sp.x >= fromX ? 1 : -1) * 280, -240);
      this.sp.setTintFill(0xff3355); this.s.time.delayedCall(80, () => this.sp.clearTint());
      this.s.cameras.main.shake(120, 0.006); Sfx.play('hurt'); Bridge.haptic('damage');
      G.combo = 0;
      if (G.hp <= 0) this.die();
      return true;
    }
    die() {
      this.dead = true; this.sp.setVelocityX(0); this.anim = ''; this.play('defeat', true);
      this.s.onPlayerDefeated();
    }
  }

  /* ============================== ENEMIES ============================== */
  const KIND = {
    soldier: { tex: 'soldier', fw: 128, bw: 34, bh: 82, hp: 34, spd: 125, reach: 66, dmg: 8, reward: 'normal' },
    gunner: { tex: 'gunner', fw: 128, bw: 34, bh: 80, hp: 30, spd: 105, reach: 60, dmg: 7, ranged: true, reward: 'normal' },
    brute: { tex: 'brute', fw: 176, bw: 52, bh: 112, hp: 95, spd: 88, reach: 84, dmg: 13, guard: true, reward: 'elite' },
    drone: { tex: 'soldier', fw: 128, bw: 34, bh: 82, hp: 24, spd: 150, reach: 66, dmg: 7, reward: null },
  };
  class Enemy {
    constructor(scene, id, kind, x, power) {
      const k = this.k = KIND[kind]; this.s = scene; this.id = id; this.kind = kind; this.pow = power || 1;
      const sp = this.sp = scene.physics.add.sprite(x, GROUND - 2, k.tex, 'idle0').setOrigin(0.5, 1).setScale(1 / AR);
      sp.body.setSize(k.bw * AR, k.bh * AR); sp.body.setOffset((k.fw - k.bw) / 2 * AR, (k.fw - 8 - k.bh) * AR); sp.setGravityY(1800); sp.setDragX(900); sp.setDepth(8);
      if (kind === 'drone') sp.setTint(0xb8a0ff);
      this.hp = this.max = Math.round(k.hp * this.pow); this.state = 'move'; this.t = 0; this.cd = 0.6 + Math.random() * 0.8; this.cd2 = 2; this.facing = -1; this.dead = false; this.anim = '';
      scene.physics.add.collider(sp, scene.groundBody); scene.physics.add.collider(sp, scene.plats);
      scene.ring(x, GROUND - 50, 0xe6007a, 0.8); scene.spawnFlash(x);
    }
    play(a) { if (this.anim === a) return; this.anim = a; this.sp.play(this.k.tex + '_' + a, true); }
    hurtRects() { const b = this.sp.body; return [{ r: new Rect(b.x, b.y, b.width, b.height), m: 1 }]; }
    hit(d, kb, heavy, fromX) {
      if (this.dead) return 0;
      let blocked = false;
      if (this.k.guard && !heavy && this.state !== 'charging' && Math.sign(fromX - this.sp.x) === this.facing && Math.random() < 0.75) { d *= 0.3; blocked = true; }
      this.hp -= d;
      this.s.dmgText(this.sp.x, this.sp.y - this.k.bh - 10, blocked ? 'BLOCK' : Math.round(d), blocked ? '#9aa3ff' : (heavy ? '#FFB700' : '#ffffff'));
      this.sp.setTintFill(0xffffff); this.s.time.delayedCall(60, () => { if (this.sp.active) { this.sp.clearTint(); if (this.kind === 'drone') this.sp.setTint(0xb8a0ff); } });
      if (!this.k.guard || heavy || this.state === 'charging') {
        this.sp.setVelocityX(Math.sign(this.sp.x - fromX || 1) * kb); if (heavy) this.sp.setVelocityY(-280);
        this.state = 'hurt'; this.t = heavy ? 0.55 : 0.24; this.anim = ''; this.play('hurt');
      }
      if (this.hp <= 0) this.die(fromX);
      return blocked ? 0.3 : 1;
    }
    die(fromX) {
      this.dead = true; this.state = 'dead'; this.anim = ''; this.play('die');
      this.sp.setVelocityX(Math.sign(this.sp.x - fromX || 1) * 200);
      this.s.onEnemyKilled(this);
      this.s.tweens.add({ targets: this.sp, alpha: 0, delay: 500, duration: 400, onComplete: () => this.sp.destroy() });
    }
    update(dt, p) {
      if (this.dead) return;
      const sp = this.sp, dx = p.x - sp.x, dist = Math.abs(dx);
      this.t -= dt; this.cd -= dt; this.cd2 -= dt;
      if (this.state !== 'windup' && this.state !== 'charging' && this.state !== 'chargeTel') this.facing = dx >= 0 ? 1 : -1;
      sp.setFlipX(this.facing < 0);
      const k = this.k;
      if (p.dead) { sp.setVelocityX(0); this.play('idle'); return; }
      switch (this.state) {
        case 'hurt': if (this.t <= 0) this.state = 'move'; break;
        case 'windup':
          sp.setVelocityX(0);
          if (this.t <= 0) {
            this.state = 'recover'; this.t = 0.4; this.anim = ''; sp.anims.play(k.tex + '_attack', true); sp.anims.setProgress(0.5);
            if (dist < k.reach + 6 && Math.abs(p.y - sp.y) < 80 && Math.sign(dx) === this.facing) { p.damage(k.dmg * Math.sqrt(this.pow), sp.x); this.s.sparks.explode(6, p.x, p.y - 50); }
          }
          break;
        case 'aim': sp.setVelocityX(0); if (this.t <= 0) { this.state = 'recover'; this.t = 0.35; this.s.enemyShot(sp.x + this.facing * 30, sp.y - 52, this.facing * 390, 0, 9 * Math.sqrt(this.pow)); } break;
        case 'chargeTel': sp.setVelocityX(0); sp.setTint(Math.floor(this.t * 16) % 2 ? 0xff3344 : 0xffffff);
          if (this.t <= 0) { sp.clearTint(); this.state = 'charging'; this.t = 0.6; this.hitDone = false; } break;
        case 'charging':
          sp.setVelocityX(this.facing * 540); this.play('attack');
          if (!this.hitDone && hitTest(this.hurtRects()[0].r, p.rect())) { this.hitDone = p.damage(15 * Math.sqrt(this.pow), sp.x - this.facing * 20) || this.hitDone; }
          if (this.t <= 0) { this.state = 'recover'; this.t = 0.6; }
          break;
        case 'recover': if (this.t <= 0) this.state = 'move'; break;
        default: // move
          if (k.ranged) {
            if (dist > 430) { sp.setVelocityX(this.facing * k.spd); this.play('walk'); }
            else if (dist < 220) { sp.setVelocityX(-this.facing * k.spd); this.play('walk'); }
            else { sp.setVelocityX(0); this.play('idle'); }
            if (this.cd <= 0 && dist < 600) { this.state = 'aim'; this.t = 0.5; this.cd = 2.2 + Math.random(); this.anim = ''; this.play('shoot'); this.s.telegraph(sp.x + this.facing * 30, sp.y - 52); }
            else if (dist < k.reach && this.cd <= 1) { this.state = 'windup'; this.t = 0.4; this.anim = ''; this.play('attack'); sp.anims.pause(); }
          } else {
            if (k.guard && this.cd2 <= 0 && dist > 160 && dist < 520) { this.state = 'chargeTel'; this.t = 0.55; this.cd2 = 4 + Math.random() * 2; this.play('idle'); Sfx.play('alarm'); break; }
            if (dist > k.reach - 8) { sp.setVelocityX(this.facing * k.spd); this.play('walk'); }
            else { sp.setVelocityX(0); this.play('idle'); if (this.cd <= 0) { this.state = 'windup'; this.t = 0.38; this.cd = 1.2 + Math.random() * 0.6; this.anim = ''; this.play('attack'); sp.anims.pause(); } }
          }
      }
    }
  }

  /* --------------------------- mini-boss: VEXAR --------------------------- */
  class Commander extends Enemy {
    constructor(scene, id, x, power) {
      KIND.commander = KIND.commander || { tex: 'commander', fw: 224, bw: 60, bh: 150, hp: 460, spd: 150, reach: 110, dmg: 16, reward: 'miniboss' };
      super(scene, id, 'commander', x, power);
      this.isBoss = true; this.state = 'intro'; this.t = 1.4; this.stagger = 0; this.pattern = 0;
      this.sp.setDepth(9);
    }
    hit(d, kb, heavy, fromX) {
      if (this.dead || this.state === 'intro') return 0;
      this.hp -= d; this.stagger += d;
      this.s.dmgText(this.sp.x, this.sp.y - 170, Math.round(d), heavy ? '#FFB700' : '#ffffff');
      this.sp.setTintFill(0xffffff); this.s.time.delayedCall(60, () => this.sp.active && this.sp.clearTint());
      if ((heavy || this.stagger > 70) && ['idle', 'move'].includes(this.state)) {
        this.stagger = 0; this.state = 'hurt'; this.t = 0.5; this.anim = ''; this.play('hurt'); this.sp.setVelocityX(Math.sign(this.sp.x - fromX || 1) * 220);
      }
      if (this.hp <= 0) { this.hp = 0; this.die(fromX); }
      if (G.boss) G.boss.hp = Math.max(0, this.hp);
      return 1;
    }
    die(fromX) {
      this.dead = true; this.state = 'dead'; this.anim = ''; this.play('hurt'); this.sp.setVelocity(0, -200);
      this.s.bossDown(this);
      this.s.time.addEvent({ delay: 140, repeat: 8, callback: () => this.s.explode(this.sp.x + Phaser.Math.Between(-50, 50), this.sp.y - Phaser.Math.Between(20, 150), 0.6) });
      this.s.time.delayedCall(1300, () => { this.play('die'); this.s.tweens.add({ targets: this.sp, alpha: 0, duration: 600, onComplete: () => this.sp.destroy() }); });
    }
    update(dt, p) {
      if (this.dead) return;
      const sp = this.sp, dx = p.x - sp.x, dist = Math.abs(dx), rage = this.hp < this.max * 0.5;
      this.t -= dt;
      const onGround = sp.body.blocked.down || sp.body.touching.down;
      if (!['dash', 'dashTel', 'slamAir'].includes(this.state)) this.facing = dx >= 0 ? 1 : -1;
      sp.setFlipX(this.facing < 0);
      if (p.dead) { sp.setVelocityX(0); this.play('idle'); return; }
      switch (this.state) {
        case 'intro': this.play('idle'); if (this.t <= 0) { this.state = 'idle'; this.t = 0.8; } break;
        case 'hurt': if (this.t <= 0) { this.state = 'idle'; this.t = 0.4; } break;
        case 'idle':
          if (dist > 200) { sp.setVelocityX(this.facing * (rage ? 150 : 110)); this.play('walk'); } else { sp.setVelocityX(0); this.play('idle'); }
          if (this.t <= 0) {
            const pat = this.pattern++ % 3;
            if (pat === 0 || (pat === 2 && dist < 160)) { this.state = 'dashTel'; this.t = rage ? 0.4 : 0.6; sp.setVelocityX(0); this.anim = ''; this.play('slash'); sp.anims.pause(); this.s.groundLine(sp.x, this.facing, 420); Sfx.play('alarm'); }
            else if (pat === 1) { this.state = 'shoot'; this.t = 0.5; sp.setVelocityX(0); this.anim = ''; this.play('shoot'); this.s.telegraph(sp.x + this.facing * 40, sp.y - 95); }
            else { this.state = 'slamAir'; sp.setVelocity(clamp(dx * 1.1, -520, 520), -880); this.anim = ''; this.play('slam'); sp.anims.pause(); this.t = 0.3; }
          }
          break;
        case 'dashTel': if (this.t <= 0) { this.state = 'dash'; this.t = 0.45; this.hitDone = false; sp.anims.resume(); Sfx.play('dodge'); } break;
        case 'dash':
          sp.setVelocityX(this.facing * 640); if (Math.random() < 0.6) this.s.ghost(sp, 0xe6007a);
          if (!this.hitDone && hitTest(this.hurtRects()[0].r, p.rect())) this.hitDone = p.damage(16, sp.x - this.facing * 40) || this.hitDone;
          if (this.t <= 0) { sp.setVelocityX(0); this.state = 'idle'; this.t = rage ? 0.7 : 1.2; }
          break;
        case 'shoot':
          if (this.t <= 0) {
            const spread = rage ? [-180, -90, 0, 90, 180] : [-110, 0, 110];
            spread.forEach(vy => this.s.enemyShot(sp.x + this.facing * 50, sp.y - 95, this.facing * 420, vy, 10));
            this.state = 'idle'; this.t = rage ? 0.9 : 1.4;
          }
          break;
        case 'slamAir':
          if (this.t <= 0 && onGround) {
            sp.setVelocityX(0); sp.anims.resume(); this.s.cameras.main.shake(250, 0.012); Sfx.play('boom');
            this.s.shockwave(sp.x, 1, 14); this.s.shockwave(sp.x, -1, 14); this.s.dust(sp.x, GROUND, 1.6);
            this.state = 'idle'; this.t = rage ? 0.8 : 1.3;
          }
          break;
      }
    }
  }

  /* ------------------------- final boss: THE RAVAGER ------------------------- */
  class Ravager {
    constructor(scene, id, x) {
      this.s = scene; this.id = id; this.isBoss = true; this.dead = false; this.x = x;
      this.lowerK = 0; this.max = this.hp = 1500; this.state = 'intro'; this.t = 2.4; this.pattern = 0; this.exposed = 0; this.summons = 0; this.lift = 0;
      this.legs = [scene.add.image(x - 95, GROUND + 6, 'rv_leg').setOrigin(0.5, 1).setDepth(6), scene.add.image(x + 85, GROUND + 6, 'rv_leg').setOrigin(0.5, 1).setDepth(6).setFlipX(true)];
      this.hull = scene.add.image(x, GROUND + 200, 'rv_hull').setDepth(7);
      this.core = scene.add.image(x + 40, GROUND + 224, 'rv_core').setDepth(7).setBlendMode('ADD');
      this.cannon = scene.add.image(x - 70, GROUND + 190, 'rv_cannon').setOrigin(0.1, 0.5).setDepth(8).setRotation(Math.PI);
      this.baseY = GROUND - 205;
      scene.tweens.add({ targets: this, lift: 1, duration: 2200, ease: 'Sine.easeOut' });
      scene.cameras.main.shake(2200, 0.006); Sfx.play('boom');
      this.bob = 0;
    }
    get hy() { return GROUND + 200 + (this.baseY - GROUND - 200) * this.lift + Math.sin(this.bob) * 6 + (this.exposed > 0 ? 95 : 0) * this.lowerK; }
    hurtRects() {
      const hy = this.hull.y;
      const r = [{ r: new Rect(this.x - 150, hy - 90, 300, 150), m: 1 }, { r: new Rect(this.x - 130, GROUND - 120, 250, 120), m: 0.6 }];
      if (this.exposed > 0) r.unshift({ r: new Rect(this.core.x - 150, this.core.y - 50, 200, 100), m: 2.2, core: true });
      return r;
    }
    hit(d, kb, heavy, fromX, isCore) {
      if (this.dead || this.state === 'intro') return 0;
      this.hp -= d; if (G.boss) G.boss.hp = Math.max(0, this.hp);
      this.s.dmgText(fromX + 80, GROUND - 150 - Math.random() * 60, Math.round(d) + (isCore ? ' CRIT' : ''), isCore ? '#ff4fb0' : '#ffffff');
      this.hull.setTintFill(0xffffff); this.s.time.delayedCall(50, () => this.hull.clearTint());
      if (!this.summons && this.hp < this.max * 0.66 || this.summons === 1 && this.hp < this.max * 0.33) { this.summons++; this.s.summonDrones(this.x - 160); }
      if (this.hp <= 0) this.die();
      return 1;
    }
    die() {
      this.dead = true; this.hp = 0; G.boss.hp = 0; this.s.finalBossDown(this);
    }
    update(dt, p) {
      this.bob += dt * 2.2;
      this.lowerK = Phaser.Math.Linear(this.lowerK, this.exposed > 0 ? 1 : 0, Math.min(1, dt * 5));
      const hy = this.hy; this.hull.y = hy; this.core.y = hy + 24;
      this.cannon.y = hy - 10;
      const pulse = 0.8 + Math.sin(this.bob * 4) * 0.2;
      this.core.setScale(this.exposed > 0 ? 1.3 * pulse : 0.8).setTint(this.exposed > 0 ? 0xff7a1a : 0xc8ff3a);
      if (this.dead) return;
      if (p.x > this.x - 150) p.sp.x = this.x - 150;
      const ang = Math.atan2((p.y - 50) - this.cannon.y, p.x - this.cannon.x);
      this.cannon.rotation = Phaser.Math.Angle.RotateTo(this.cannon.rotation, ang, dt * 2.5);
      const rage = this.hp < this.max * 0.5;
      this.t -= dt;
      if (this.exposed > 0) { this.exposed -= dt; if (this.exposed <= 0) { this.t = 1; this.s.setPrompt(''); } return; }
      if (p.dead || this.t > 0) return;
      if (this.state === 'intro') { this.state = 'fight'; this.t = 0.5; return; }
      const pat = this.pattern++ % 3;
      const tip = () => ({ x: this.cannon.x + Math.cos(this.cannon.rotation) * 200, y: this.cannon.y + Math.sin(this.cannon.rotation) * 200 });
      if (pat === 0) {
        const n = rage ? 8 : 5;
        for (let i = 0; i < n; i++) this.s.time.delayedCall(i * 260, () => {
          if (this.dead) return; const t0 = tip(); const a = Math.atan2((p.y - 50) - t0.y, p.x - t0.x);
          this.s.enemyShot(t0.x, t0.y, Math.cos(a) * 430, Math.sin(a) * 430, 9); Sfx.play('zap');
        });
        this.t = n * 0.26 + (rage ? 0.8 : 1.3);
      } else if (pat === 1) {
        const n = rage ? 7 : 5, L = this.s.lockL + 60, R = this.x - 170;
        for (let i = 0; i < n; i++) {
          const mx = i === 0 ? p.x : Phaser.Math.Between(L, R);
          this.s.time.delayedCall(i * 180, () => !this.dead && this.s.missile(mx));
        }
        this.s.setPrompt('INCOMING MISSILES!', 1500); Sfx.play('alarm');
        this.t = n * 0.18 + 2.0;
      } else {
        const low = this.pattern % 2 === 0;
        this.s.laser(this.cannon.x - 20, low ? GROUND - 34 : GROUND - 150, low, () => {
          if (this.dead) return;
          this.exposed = 4.5; this.s.setPrompt('CORE EXPOSED!  STRIKE NOW!'); Sfx.play('alarm'); Bridge.haptic('special');
        });
        this.t = 2.0;
      }
    }
    destroyAll(s) { [this.hull, this.core, this.cannon, ...this.legs].forEach(o => s.tweens.add({ targets: o, alpha: 0, y: o.y + 60, angle: Phaser.Math.Between(-20, 20), duration: 900 })); }
  }

  /* =============================== MAIN =============================== */
  class Main extends Phaser.Scene {
    constructor() { super('Main'); }
    create() {
      const arena = this.arena = G.mode === 'arena';
      const st = this.stage = arena ? 3 : G.stage;
      this.ended = false; this.revived = false; this.defeated = new Set(); this.enemies = []; this.shots = []; this.coins = []; this.hazards = []; this.missiles = []; this.orbs = [];
      G.ult = 0; G.wave = 0; G.stageHits = 0; this.stageT0 = Date.now(); this.lastRank = 0;
      this.triggers = []; this.waveAlive = 0; this.lockL = null; this.minX = STAGE_X[st]; this.boss = null; this.debrisZone = null;
      G.hp = G.maxHp; G.en = G.maxEn; G.boss = null; G.combo = 0; G.pending = 0; G.prompt = '';
      this.tutorial = undefined; this.activeBeam = null; this.debrisWarned = false; this.onWaveDone = null;
      this.physics.world.timeScale = 1; this.tweens.timeScale = 1; this.time.timeScale = 1; this.physics.world.resume();
      this.physics.world.setBounds(this.minX, -400, WORLD_W - this.minX, H + 400);
      this.bg = coverBg(this, st >= 3 ? 'bg_boss' : 'bg_city', GROUND + 40);
      this.mid = this.add.tileSprite(0, GROUND - 290, W, 340, 'city_mid').setOrigin(0).setScrollFactor(0, 1).setTileScale(1 / AR).setAlpha(0.75);
      this.near = this.add.tileSprite(0, GROUND - 250, W, 260, 'city_near').setOrigin(0).setScrollFactor(0, 1).setTileScale(1 / AR);
      if (st >= 3) { this.mid.setTint(0x8a70b0); this.near.setTint(0x9a80c0); }
      this.add.tileSprite(0, GROUND - 12, WORLD_W, H - GROUND + 12, 'ground').setOrigin(0).setTileScale(1 / AR).setDepth(2);
      const gb = this.add.rectangle(WORLD_W / 2, GROUND + 40, WORLD_W, 80); this.physics.add.existing(gb, true); this.groundBody = gb;
      this.plats = this.physics.add.staticGroup();
      this.sparks = this.add.particles(0, 0, 'fx_spark', { speed: { min: 120, max: 420 }, lifespan: 380, scale: { start: 0.9, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(20);
      this.smoke = this.add.particles(0, 0, 'fx_smoke', { speed: { min: 20, max: 90 }, lifespan: 900, scale: { start: 0.6, end: 1.8 }, alpha: { start: 0.7, end: 0 }, emitting: false }).setDepth(19);
      this.fireP = this.add.particles(0, 0, 'fx_fire', { speed: { min: 60, max: 260 }, lifespan: 500, scale: { start: 0.8, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(21);
      this.bars = this.add.graphics().setDepth(30);
      this.buildWorld();
      this.hero = new Hero(this, STAGE_X[st] + 80);
      this.physics.add.collider(this.hero.sp, gb); this.physics.add.collider(this.hero.sp, this.plats);
      const cam = this.cameras.main;
      if (G.reduceFx) { cam.shake = function () { return this; }; cam.flash = function () { return this; }; }
      cam.setZoom(ZOOM); cam.setBounds(this.minX, H - H / ZOOM, WORLD_W - this.minX, H / ZOOM); cam.startFollow(this.hero.sp, true, 0.12, 0.12, -W * 0.12, 0);
      cam.fadeIn(350);
      if (!this.scene.isActive('Hud')) this.scene.launch('Hud'); else hud().reset();
      this.scene.bringToTop('Hud');
      this.input.once('pointerdown', () => { Sfx.init(); Music.start(); });
      if (arena) {
        this.swapBg('bg_boss'); this.lock(5760); this.hero.sp.x = 5760 + W / 2 - 120;
        Music.setMode('combat');
        this.time.delayedCall(250, () => this.banner('SURVIVAL ARENA', 'HOLD THE LINE  ·  BEST: WAVE ' + G.bestWave));
        this.time.delayedCall(2600, () => this.nextArenaWave());
      } else {
        this.stageTriggers(st);
        Music.setMode(st >= 3 ? 'boss' : st === 2 ? 'combat' : 'calm');
        this.time.delayedCall(250, () => this.banner('STAGE ' + st, STAGE_NAME[st]));
      }
      this.startTime = this.time.now;
    }

    /* ---------- joy: combo ranks, ultimate, finishers, heal orbs ---------- */
    bumpCombo() {
      G.combo++; G.comboT = 1.8; G.summary.bestCombo = Math.max(G.summary.bestCombo, G.combo);
      const r = RANKS.filter(x => G.combo >= x[0]).pop();
      if (r && r[0] > this.lastRank) { this.lastRank = r[0]; hud() && hud().rankPop(r[1], r[2]); Sfx.play('rank'); Bridge.haptic('tap'); }
      if (G.ult >= 100 && !this.ultReady) { this.ultReady = true; Sfx.play('ready'); this.setPrompt('TITAN NOVA READY!  ☄', 1800); }
    }
    titanNova(h) {
      if (this.ended || h.nova) return;
      h.nova = true; h.locked = true; G.ult = 0; this.ultReady = false; h.inv = 3;
      const cam = this.cameras.main; Sfx.play('charge'); Bridge.haptic('special');
      h.anim = ''; h.play('blast', true); h.sp.setVelocity(0, -420);
      const aura = this.add.image(h.x, h.y - 60, 'fx_glow').setTint(0xffd35a).setScale(0.3).setBlendMode('ADD').setDepth(16);
      this.tweens.add({ targets: aura, scale: 3.2, alpha: 0.9, duration: 700, ease: 'Cubic.easeIn' });
      this.physics.world.timeScale = 3; cam.zoomTo(this.baseZoom() * 1.15, 500);
      this.shots.forEach(o => { if (!o.friendly) o.dead = true; });
      this.time.delayedCall(750, () => {
        Sfx.play('nova'); cam.flash(450, 255, 230, 150); cam.shake(600, 0.02); cam.zoomTo(this.baseZoom(), 500);
        this.physics.world.timeScale = 1; aura.destroy();
        for (let i = 0; i < 3; i++) this.time.delayedCall(i * 110, () => this.ring(h.x, h.y - 60, 0xffd35a, 6 + i * 3));
        const L = cam.scrollX - 40, R = cam.scrollX + W + 40;
        this.targets().forEach(t => {
          const rs = t.hurtRects(); const hr = rs.find(o => o.r.right > L && o.r.x < R); if (!hr) return;
          t.hit((t.isBoss ? 140 : 240) * (hr.core ? 1.5 : 1), 520, true, h.x, hr.core);
          this.explode(hr.r.centerX, hr.r.centerY, 0.9);
        });
        this.missiles.forEach(m => { m.spr && m.spr.destroy(); m.mark && m.mark.destroy(); }); this.missiles = [];
        this.floatText(h.x, h.y - 150, 'TITAN NOVA!', '#FFD35A');
        this.time.delayedCall(400, () => { h.nova = false; h.locked = false; });
      });
    }
    finisherSlowmo(x, y) {
      if (G.reduceFx) return;
      this.time.timeScale = 0.35; this.physics.world.timeScale = 2.8; this.tweens.timeScale = 0.35;
      const cam = this.cameras.main; const z0 = this.baseZoom(); cam.zoomTo(z0 * 1.12, 120);
      setTimeout(() => { if (!this.sys || !this.sys.isActive()) return; this.time.timeScale = 1; this.physics.world.timeScale = 1; this.tweens.timeScale = 1; cam.zoomTo(z0, 300); }, 520);
    }
    dropOrb(x, y, amount) {
      const o = this.add.image(x, y, 'fx_glow').setTint(0x00ff66).setScale(0.35).setBlendMode('ADD').setDepth(9);
      const plus = txt(this, x, y, '+', 26, '#00FF66').setOrigin(0.5).setDepth(10);
      this.tweens.add({ targets: [o, plus], y: GROUND - 40, duration: 500, ease: 'Bounce.easeOut', onComplete: () => this.tweens.add({ targets: [o, plus], y: GROUND - 52, yoyo: true, repeat: -1, duration: 600 }) });
      this.orbs.push({ o, plus, amount, t: 12 });
    }

    /* ---------- survival arena ---------- */
    nextArenaWave() {
      if (this.ended) return;
      const n = ++G.wave; this.arenaKills = this.arenaKills || 0;
      const pow = 1 + (n - 1) * 0.09;
      if (n % 5 === 0) {
        this.banner('WAVE ' + n, 'BOSS WAVE — COMMANDER VEXAR RETURNS'); Music.setMode('boss');
        this.time.delayedCall(900, () => {
          if (this.ended) return;
          const b = this.boss = new Commander(this, 'arena-boss-' + n, 5760 + W - 180, 0.55 + n * 0.07);
          b.sp.y = -100; G.boss = { name: 'COMMANDER VEXAR', sub: 'WAVE ' + n, hp: b.hp, max: b.max };
          this.cameras.main.shake(300, 0.01); Sfx.play('boom');
        });
        return;
      }
      Music.setMode('combat');
      const count = Math.min(10, 2 + Math.floor(n * 0.75));
      const pool = n < 3 ? ['soldier'] : n < 6 ? ['soldier', 'gunner'] : ['soldier', 'gunner', 'gunner', 'brute'];
      const list = [];
      for (let i = 0; i < count; i++) list.push(['a' + n + '-' + i, Phaser.Utils.Array.GetRandom(pool), i % 2 ? 'L' : 'R', i * Math.max(350, 900 - n * 40)]);
      if (n >= 4 && n % 2 === 0) list.push(['a' + n + '-e', 'brute', 'R', count * 300]);
      this.banner('WAVE ' + n, n === 1 ? 'DEFEAT EVERY INVADER' : list.length + ' HOSTILES INBOUND');
      this.time.delayedCall(700, () => this.wave(5760, list, () => this.arenaWaveCleared(), pow));
    }
    arenaWaveCleared() {
      if (this.ended) return;
      Sfx.play('win'); Bridge.haptic('success');
      this.floatText(this.hero.x, this.hero.y - 140, 'WAVE ' + G.wave + ' CLEARED!', '#00FF66');
      this.lock(5760);
      if (G.wave % 2 === 0) this.dropOrb(5760 + W / 2, GROUND - 200, 30);
      G.en = G.maxEn;
      this.time.delayedCall(2200, () => this.nextArenaWave());
    }
    async finishArena() {
      const waves = Math.max(0, G.wave - 1), kills = G.summary.kills;
      G.summary.waves = waves;
      if (!G.runId) { G.summary.syncError = 'Offline – arena result not saved'; return; }
      try {
        const r = await Bridge.request({ type: 'arena_finish', runId: G.runId, waves, kills });
        G.balance = r.profile.coins; G.summary.coins = r.coins_earned; G.summary.xp = r.xp_earned; G.summary.synced = true;
        G.summary.newBest = r.new_best; G.bestWave = r.best_wave; G.summary.capped = r.capped; celebrate(r);
      } catch (e) { G.summary.syncError = e.status ? (e.error || 'Rejected') : 'Offline – arena result not saved'; }
    }

    /* ---------- world building ---------- */
    crate(x, y) { const c = this.plats.create(x, y || GROUND, 'crate').setOrigin(0.5, 1).setScale(1 / AR).setDepth(4); c.refreshBody(); this.oneWay(c); return c; }
    car(x) { const c = this.plats.create(x, GROUND + 4, 'car').setOrigin(0.5, 1).setScale(1 / AR).setDepth(4); c.refreshBody(); c.body.setSize(190, 50); c.body.y = GROUND - 56; c.body.x = x - 95; this.oneWay(c); return c; }
    oneWay(c) { c.body.checkCollision.down = false; c.body.checkCollision.left = false; c.body.checkCollision.right = false; }
    coin(id, x, y) {
      const c = this.add.sprite(x, y, 'coin').setDepth(9).play('coin_spin'); c.cid = id;
      this.tweens.add({ targets: c, y: y - 8, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
      this.coins.push(c);
    }
    fire(x) { const f = this.add.sprite(x, GROUND + 6, 'fire').setOrigin(0.5, 1).setDepth(5).play('fire_burn').setBlendMode('ADD'); this.hazards.push({ x, w: 46, spr: f }); this.add.image(x, GROUND - 40, 'fx_fire').setDepth(4).setAlpha(0.5).setBlendMode('ADD'); }
    buildWorld() {
      // Stage 1
      [300, 360, 420].forEach((x, i) => this.coin('s1-c' + (i + 1), x, GROUND - 40));
      this.crate(640); this.coin('s1-c4', 640, GROUND - 100);
      this.coin('s1-c5', 1260, GROUND - 40); this.coin('s1-c6', 1330, GROUND - 40);
      this.car(1560); this.coin('s1-c7', 1560, GROUND - 110);
      this.coin('s1-c8', 2250, GROUND - 170);
      this.civs = [1120, 1190].map(x => this.add.sprite(x, GROUND + 2, 'civ', 0).setOrigin(0.5, 1).setScale(1 / AR).setDepth(7).setFlipX(true));
      // Stage 2
      this.coin('s2-c1', 2800, GROUND - 40); this.coin('s2-c2', 2870, GROUND - 40);
      this.fire(3020);
      this.crate(3180); this.coin('s2-c3', 3180, GROUND - 100);
      this.car(3620); this.coin('s2-c4', 3590, GROUND - 110); this.coin('s2-c5', 3660, GROUND - 110);
      this.fire(3920);
      this.coin('s2-c6', 4080, GROUND - 40);
      this.crate(4240); this.crate(4240, GROUND - 66); this.coin('s2-c7', 4240, GROUND - 170);
      this.coin('s2-c8', 5050, GROUND - 170);
      this.debrisZone = { a: 3720, b: 4420, t: 0 };
      // Stage 3/4 dressing
      this.car(5400); this.fire(6900); this.crate(7020);
    }
    stageTriggers(st) {
      const T = (x, fn) => this.triggers.push({ x, fn, done: false });
      if (st === 1) {
        if (store.get('ld_tut')) this.setPrompt((G.leftHanded ? 'DRAG THE RIGHT SIDE' : 'DRAG THE LEFT SIDE') + ' TO MOVE  ➜', 2500);
        else { this.tutorial = 0; this.setPrompt((G.leftHanded ? 'DRAG THE RIGHT SIDE' : 'DRAG THE LEFT SIDE') + ' TO MOVE  ➜'); }
        T(1000, () => this.wave(860, [['s1-n1', 'soldier', 'R', 0], ['s1-n2', 'soldier', 'R', 900]], () => { this.saveCivilians(); }));
        T(1950, () => this.wave(1800, [['s1-n3', 'soldier', 'R', 0], ['s1-n4', 'soldier', 'L', 600], ['s1-n5', 'soldier', 'R', 1500]], () => this.go()));
        T(2520, () => this.stageClear(1));
      }
      if (st <= 2) {
        T(3300, () => this.wave(3150, [['s2-n1', 'gunner', 'R', 0], ['s2-n2', 'soldier', 'R', 700], ['s2-n3', 'gunner', 'L', 1400]], () => this.go()));
        T(4620, () => this.wave(4480, [['s2-e1', 'brute', 'R', 0], ['s2-n4', 'gunner', 'R', 1200], ['s2-e2', 'brute', 'L', 3200], ['s2-n5', 'soldier', 'R', 3800]], () => this.go()));
        T(5520, () => this.stageClear(2));
      }
      if (st <= 3) T(5980, () => this.miniBoss());
      T(7330, () => this.finalBoss());
    }

    /* ---------- flow ---------- */
    setPrompt(s, ms) { G.prompt = s; if (ms) this.time.delayedCall(ms, () => { if (G.prompt === s) G.prompt = ''; }); }
    banner(a, b) { hud() && hud().banner(a, b); }
    go() { this.setPrompt('GO  ➜', 2200); }
    lock(left) {
      this.lockL = left; const cam = this.cameras.main;
      cam.setBounds(left, 0, W, H); this.physics.world.setBounds(left, -400, W, H + 400);
      this.zoomTo(1);
    }
    baseZoom() { return this.lockL == null ? ZOOM : 1; }
    zoomTo(z) {
      const cam = this.cameras.main; if (this.zoomTw) this.zoomTw.stop();
      this.zoomTw = this.tweens.add({ targets: cam, zoom: z, duration: 650, ease: 'Sine.easeInOut', onComplete: () => {
        this.zoomTw = null;
        if (z !== 1 && this.lockL == null) cam.setBounds(this.minX, H - H / z, WORLD_W - this.minX, H / z);
      } });
    }
    unlock() {
      this.lockL = null; this.cameras.main.setBounds(this.minX, 0, WORLD_W - this.minX, H); this.zoomTo(ZOOM);
      this.physics.world.setBounds(this.minX, -400, WORLD_W - this.minX, H + 400);
    }
    wave(left, list, done, power) {
      this.lock(left); this.waveAlive += list.length; this.onWaveDone = done; Sfx.play('alarm');
      if (!this.arena) { this.setPrompt('ALIEN WAVE INCOMING!', 1600); Music.setMode('combat'); }
      list.forEach(([id, kind, side, delay]) => this.time.delayedCall(delay, () => {
        if (this.ended) return;
        const x = side === 'R' ? left + W - 70 : left + 70;
        this.enemies.push(new Enemy(this, id, kind, x, power));
      }));
    }
    saveCivilians() {
      this.go();
      this.civs.forEach((c, i) => {
        c.play('civ_run'); c.setFlipX(true);
        if (i === 0) this.floatText(c.x + 120, c.y - 120, 'THANK YOU, TITAN PRIME!', '#00FF66');
        this.tweens.add({ targets: c, x: c.x - 700, alpha: 0, duration: 2600, delay: i * 200 });
      });
      G.summary.civilians += 2; this.setPrompt('CIVILIANS RESCUED: 2', 1800);
    }
    onEnemyKilled(e) {
      G.summary.kills++; this.bumpCombo(); G.ult = Math.min(100, G.ult + (e.k.reward === 'elite' ? 14 : 7));
      if (!this.arena && e.id && e.k.reward) { this.defeated.add(e.id); G.pending += LOCAL_REWARD[e.k.reward]; this.coinBurst(e.sp.x, e.sp.y - 50, e.k.reward === 'elite' ? 5 : 3); }
      if (e.kind === 'brute') this.dropOrb(e.sp.x, e.sp.y - 60, 25);
      this.explode(e.sp.x, e.sp.y - 50, 0.5);
      if (!e.isBoss && e.id) {
        this.waveAlive--;
        if (this.waveAlive <= 0) {
          this.waveAlive = 0; this.finisherSlowmo(e.sp.x, e.sp.y);
          if (!this.arena) { this.unlock(); Music.setMode(this.stage >= 3 ? 'boss' : 'calm'); }
          const cb = this.onWaveDone; this.onWaveDone = null; cb && cb();
        }
      }
    }
    stageStats() { return { time_s: Math.round((Date.now() - this.stageT0) / 100) / 10, hits_taken: G.stageHits }; }
    resetStageStats() { this.stageT0 = Date.now(); G.stageHits = 0; }
    async stageClear(st) {
      if (this.ended) return;
      this.banner('STAGE CLEAR', STAGE_NAME[st]); Sfx.play('win'); Bridge.haptic('success');
      const ids = [...this.defeated]; this.defeated = new Set();
      const stats = this.stageStats(); this.resetStageStats();
      const next = st + 1; this.stage = next; G.stage = next; this.minX = Math.max(this.minX, this.hero.x - 200);
      this.unlock(); Music.setMode(next >= 3 ? 'boss' : 'calm');
      this.time.delayedCall(1800, () => this.banner('STAGE ' + next, STAGE_NAME[next]));
      try {
        const r = await report(st, 'stage_clear', ids, stats);
        applyResult(r); G.pending = Math.max(0, G.pending - r.coins_earned);
        const h = hud(); if (!h) return;
        h.starBurst(r.stars || 0);
        h.toast((r.capped ? 'DAILY COIN LIMIT REACHED · XP SAVED' : 'CHECKPOINT SAVED  +' + r.coins_earned + ' COINS'));
      } catch (e) {
        if (!G.runId) { hud() && hud().toast('OFFLINE – PROGRESS NOT SAVED'); return; }
        if (e.status && e.status !== 503) { hud() && hud().toast('CHECKPOINT NOT SAVED – ' + String(e.error || 'REJECTED').toUpperCase()); return; }
        if (!G.queue.some(q => q.stage === st)) G.queue.push({ stage: st, defeated: ids, stats });
        hud() && hud().toast('OFFLINE – WILL SYNC AT NEXT CHECKPOINT');
      }
    }
    miniBoss() {
      this.lock(5760); this.swapBg('bg_boss');
      this.time.delayedCall(500, () => {
        const b = this.boss = new Commander(this, 's3-mb', 5760 + W - 180);
        b.sp.y = -100; G.boss = { name: 'COMMANDER VEXAR', sub: 'ALIEN STRIKE LEADER', hp: b.hp, max: b.max };
        this.banner('COMMANDER VEXAR', 'ALIEN STRIKE LEADER'); Sfx.play('boom'); this.cameras.main.shake(300, 0.01);
      });
    }
    bossDown(b) {
      G.summary.kills++; G.boss = null; this.boss = null; this.bumpCombo(); G.ult = Math.min(100, G.ult + 30);
      this.cameras.main.shake(500, 0.014); Bridge.haptic('success');
      if (this.arena) { this.dropOrb(b.sp.x, b.sp.y - 120, 50); this.time.delayedCall(1600, () => this.arenaWaveCleared()); return; }
      this.defeated.add(b.id); G.pending += 50;
      this.time.delayedCall(1200, () => {
        ['s3-c1', 's3-c2', 's3-c3', 's3-c4'].forEach((id, i) => {
          const c = this.add.sprite(b.sp.x, GROUND - 120, 'coin').setDepth(9).play('coin_spin'); c.cid = id;
          this.tweens.add({ targets: c, x: b.sp.x - 160 + i * 90, y: GROUND - 40, duration: 600, ease: 'Bounce.easeOut' });
          this.coins.push(c);
        });
        this.setPrompt('COLLECT THE COINS!', 2500);
      });
      this.time.delayedCall(5200, () => { this.stageClear(3); });
    }
    finalBoss() {
      this.lock(7160); this.swapBg('bg_boss'); this.hero.locked = true; Music.setMode('boss');
      G.boss = { name: 'THE RAVAGER', sub: 'ALIEN COMMAND WAR MACHINE', hp: 1500, max: 1500 };
      this.boss = new Ravager(this, 's4-boss', 7160 + W - 200);
      this.banner('THE RAVAGER', 'ALIEN COMMAND WAR MACHINE');
      this.time.delayedCall(2400, () => { this.hero.locked = false; this.setPrompt('DODGE ITS ATTACKS — HIT THE CORE WHEN IT OVERHEATS', 3500); });
    }
    finalBossDown(b) {
      G.boss = null; this.hero.locked = true; this.hero.inv = 99;
      this.enemies.forEach(e => { if (!e.dead) e.die(b.x); });
      this.shots.forEach(s => s.spr.destroy()); this.shots = [];
      this.missiles.forEach(m => { m.spr && m.spr.destroy(); m.mark && m.mark.destroy(); }); this.missiles = [];
      this.physics.world.timeScale = 2.5; this.tweens.timeScale = 0.45; this.time.timeScale = 0.6;
      const cam = this.cameras.main; cam.zoomTo(this.baseZoom() * 1.18, 900); cam.shake(2600, 0.012);
      this.setPrompt('');
      this.time.addEvent({ delay: 150, repeat: 16, callback: () => { this.explode(b.x + Phaser.Math.Between(-160, 160), b.hull.y + Phaser.Math.Between(-90, 70), 1.1); Sfx.play('boom'); } });
      this.time.delayedCall(2600, () => {
        cam.flash(500, 255, 255, 255); b.destroyAll(this);
        this.physics.world.timeScale = 1; this.tweens.timeScale = 1; this.time.timeScale = 1; cam.zoomTo(this.baseZoom(), 600);
        this.defeated.add(b.id); G.pending += 100; G.summary.kills++;
        this.time.delayedCall(700, () => this.victory());
      });
    }
    async victory() {
      this.ended = true; const h = this.hero; h.sp.setVelocity(0, 0); h.anim = ''; h.play('victory', true);
      h.facing = 1; h.sp.setFlipX(false);
      const rays = this.add.image(h.x, h.y - 60, 'fx_glow').setScale(5).setAlpha(0).setBlendMode('ADD').setDepth(9);
      this.tweens.add({ targets: rays, alpha: 0.8, angle: 90, duration: 1600 });
      this.cameras.main.zoomTo(1.3, 1200); this.cameras.main.pan(h.x, h.y - 120, 1200);
      Sfx.play('win'); Bridge.haptic('success');
      this.banner('MISSION COMPLETE', 'METRO CITY IS SAFE — FOR NOW'); Music.stop();
      const ids = [...this.defeated]; this.defeated = new Set();
      const stats = this.stageStats();
      this.time.delayedCall(2200, () => hud().showPanel('victory'));
      try {
        const r = await report(4, 'victory', ids, stats);
        G.pending = 0; applyResult(r);
        G.summary.bonus = r.completion_bonus; G.summary.first = r.first_clear; G.summary.synced = true;
      } catch (e) { G.summary.syncError = e.status ? (e.error || 'Rejected') : 'Offline – rewards not saved'; }
      hud() && hud().refreshPanel();
    }
    async onPlayerDefeated() {
      if (this.ended) return; this.ended = true;
      // one optional "second chance" per run: a rewarded video revives the hero where they fell
      if (G.ads && G.runId && !this.revived) {
        Music.stop(); Bridge.haptic('damage');
        this.time.delayedCall(900, () => { this.scene.pause(); hud() && hud().showPanel('revive'); });
        return;
      }
      return this.finalizeDefeat();
    }
    revive() {
      this.revived = true; this.ended = false;
      const h = this.hero; h.dead = false; h.anim = ''; h.hurtT = 0; h.inv = 2.5; h.play('idle', true);
      G.hp = Math.round(G.maxHp * 0.6); G.en = G.maxEn;
      this.shots.forEach(o => { if (!o.friendly) o.dead = true; });
      this.targets().forEach(t => { if (!t.isBoss && t.sp && Math.abs(t.sp.x - h.x) < 260) t.sp.setVelocityX(Math.sign(t.sp.x - h.x || 1) * 520); });
      this.ring(h.x, h.y - 60, 0x00f0ff, 4); this.ring(h.x, h.y - 60, 0xffd35a, 6);
      this.cameras.main.flash(300, 160, 250, 255); Sfx.play('nova'); Bridge.haptic('success');
      this.setPrompt('SECOND CHANCE!', 1600);
      this.scene.resume(); Music.start();
    }
    async finalizeDefeat() {
      this.physics.world.timeScale = 2; this.cameras.main.zoomTo(1.2, 800); Music.stop();
      Bridge.haptic('damage');
      const ids = [...this.defeated]; this.defeated = new Set();
      this.time.delayedCall(1500, () => { this.physics.world.timeScale = 1; hud().showPanel(this.arena ? 'arena' : 'defeat'); });
      if (this.arena) { await this.finishArena(); hud() && hud().refreshPanel(); return; }
      try {
        await flushQueue().catch(() => {});
        const r = await report(this.stage, 'defeat', ids, this.stageStats());
        G.pending = 0; applyResult(r); G.summary.synced = true;
      } catch (e) { G.summary.syncError = G.runId ? 'Attempt rewards were not saved' : 'Offline – progress not saved'; }
      hud() && hud().refreshPanel();
    }
    swapBg(key) { if (this.bg.texture.key === key) return; const nb = coverBg(this, key, GROUND + 40).setAlpha(0).setDepth(-1); this.bg.setDepth(-2); this.tweens.add({ targets: nb, alpha: 1, duration: 1200, onComplete: () => { this.bg.destroy(); this.bg = nb; } }); this.mid.setTint(0x8a70b0); this.near.setTint(0x9a80c0); }
    summonDrones(x) {
      this.setPrompt('DRONE TROOPERS DEPLOYED!', 1600);
      [0, 500].forEach((d, i) => this.time.delayedCall(d, () => { if (!this.ended) this.enemies.push(new Enemy(this, null, 'drone', x - i * 120)); }));
    }

    /* ---------- combat ---------- */
    targets() {
      const t = this.enemies.filter(e => !e.dead);
      if (this.boss && !this.boss.dead && !this.enemies.includes(this.boss)) t.push(this.boss);
      return t;
    }
    meleeHit(h, w, dmg, kb, heavy, finisher) {
      const r = new Rect(h.facing > 0 ? h.x + 4 : h.x - 4 - w, h.y - 98, w, 82);
      let landed = 0;
      this.targets().forEach(t => {
        const hr = t.hurtRects().find(o => hitTest(r, o.r)); if (!hr) return;
        const mult = 1 + Math.min(G.combo, 10) * 0.03;
        const res = t.hit(dmg * hr.m * mult, kb, heavy, h.x, hr.core);
        if (res) { landed++; this.sparks.explode(heavy ? 16 : 8, h.x + h.facing * (w * 0.7), h.y - 60); this.bumpCombo(); G.ult = Math.min(100, G.ult + (heavy ? 3 : 1.6)); G.en = Math.min(G.maxEn, G.en + 3); }
      });
      this.swoosh(h, w, heavy, landed);
      if (heavy) { this.cameras.main.shake(160, landed ? 0.014 : 0.006); this.ring(h.x + h.facing * 60, h.y - 55, 0x00f0ff, 0.7); Sfx.play('heavy'); Bridge.haptic('heavy'); }
      else Sfx.play(landed ? 'punch' : 'dodge');
      if (landed && (heavy || finisher)) { this.physics.world.pause(); this.time.delayedCall(heavy ? 70 : 40, () => this.physics.world.resume()); }
    }
    swoosh(h, w, heavy, landed) {
      if (!fx()) return;
      const x = h.x + h.facing * (18 + w * 0.45), y = h.y - 62;
      const s = this.add.image(x, y, 'fx_slash').setBlendMode('ADD').setDepth(12).setFlipX(h.facing < 0)
        .setScale(heavy ? 1.05 : 0.7).setAngle(h.facing * Phaser.Math.Between(-18, 14)).setTint(heavy ? 0xffe08a : 0xb8fbff);
      this.tweens.add({ targets: s, alpha: 0, scale: s.scale * 1.25, duration: heavy ? 240 : 170, onComplete: () => s.destroy() });
      if (landed) {
        const st = this.add.image(h.x + h.facing * (w * 0.75), y + 2, 'fx_hitstar').setBlendMode('ADD').setDepth(21).setScale(heavy ? 0.9 : 0.55).setAngle(Phaser.Math.Between(0, 45));
        this.tweens.add({ targets: st, alpha: 0, scale: st.scale * 1.5, duration: 180, onComplete: () => st.destroy() });
      }
    }
    fireBlast(h) {
      const spr = this.add.image(h.x + h.facing * 50, h.y - 62, 'fx_blast').setBlendMode('ADD').setDepth(12).setFlipX(h.facing < 0);
      this.shots.push({ spr, vx: h.facing * 760, vy: 0, dmg: 34, friendly: true, hit: new Set(), life: 1.4 });
      this.cameras.main.shake(90, 0.005); Sfx.play('blast'); Bridge.haptic('special');
    }
    enemyShot(x, y, vx, vy, dmg) {
      const spr = this.add.image(x, y, 'fx_plasma').setBlendMode('ADD').setDepth(12).setFlipX(vx < 0).setRotation(Math.atan2(vy, Math.abs(vx)) * Math.sign(vx || 1));
      this.shots.push({ spr, vx, vy, dmg, friendly: false, life: 3 }); Sfx.play('zap');
    }
    shockwave(x, dir, dmg) {
      const spr = this.add.image(x, GROUND, 'fx_shock').setOrigin(0.5, 1).setBlendMode('ADD').setDepth(12);
      this.shots.push({ spr, vx: dir * 380, vy: 0, dmg, friendly: false, life: 1.6, wave: true });
    }
    missile(x) {
      const mark = this.add.image(x, GROUND, 'fx_marker').setDepth(3);
      this.tweens.add({ targets: mark, alpha: 0.3, yoyo: true, repeat: -1, duration: 150 });
      const m = { x, mark, t: 0.9, spr: null };
      this.missiles.push(m);
    }
    laser(x, y, low, done) {
      const L = this.lockL || 0, len = x - L;
      const line = this.add.rectangle(L, y, len, 3, 0xff2d55, 0.9).setOrigin(0, 0.5).setDepth(13);
      this.setPrompt(low ? 'LASER SWEEP — JUMP!' : 'LASER SWEEP — STAY LOW!', 1500); Sfx.play('alarm');
      this.tweens.add({ targets: line, alpha: 0.2, yoyo: true, repeat: 4, duration: 90 });
      this.time.delayedCall(950, () => {
        line.destroy(); if (this.ended) return;
        const beam = this.add.rectangle(L, y, len, low ? 44 : 60, 0xff4fb0, 0.85).setOrigin(0, 0.5).setDepth(13).setBlendMode('ADD');
        const core = this.add.rectangle(L, y, len, 10, 0xffffff, 1).setOrigin(0, 0.5).setDepth(14);
        Sfx.play('laser'); this.cameras.main.shake(600, 0.006);
        this.activeBeam = { r: new Rect(L, y - beam.height / 2, len, beam.height), dmg: 20, t: 0.6 };
        this.time.delayedCall(600, () => { beam.destroy(); core.destroy(); this.activeBeam = null; done && done(); });
      });
    }

    /* ---------- fx ---------- */
    explode(x, y, s) {
      s = s || 1; this.fireP.explode(Math.round(14 * s), x, y); this.smoke.explode(Math.round(6 * s), x, y); this.sparks.explode(Math.round(10 * s), x, y);
      const r = this.add.image(x, y, 'fx_ring').setScale(0.2).setDepth(21).setBlendMode('ADD').setTint(0xffb700);
      this.tweens.add({ targets: r, scale: 1.4 * s, alpha: 0, duration: 420, onComplete: () => r.destroy() });
      Sfx.play('boom');
    }
    ring(x, y, tint, s) { const r = this.add.image(x, y, 'fx_ring').setScale(0.1).setTint(tint).setBlendMode('ADD').setDepth(15); this.tweens.add({ targets: r, scale: s, alpha: 0, duration: 300, onComplete: () => r.destroy() }); }
    dust(x, y, s) { this.smoke.explode(Math.round(4 * (s || 1)), x, y - 6); }
    ghost(sp, tint) {
      const g = this.add.image(sp.x, sp.y, sp.texture.key, sp.frame.name).setOrigin(0.5, 1).setScale(sp.scaleX, sp.scaleY).setFlipX(sp.flipX).setAlpha(0.45).setTint(tint || 0x00f0ff).setBlendMode('ADD').setDepth(sp.depth - 1);
      this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
    }
    telegraph(x, y) { const g = this.add.image(x, y, 'fx_glow').setTint(0xff2d7a).setScale(0.2).setBlendMode('ADD').setDepth(13); this.tweens.add({ targets: g, scale: 0.7, alpha: 0, duration: 450, onComplete: () => g.destroy() }); }
    groundLine(x, dir, len) { const l = this.add.rectangle(x, GROUND - 4, len, 6, 0xff2d55, 0.8).setOrigin(dir > 0 ? 0 : 1, 0.5).setDepth(3); this.tweens.add({ targets: l, alpha: 0, duration: 650, onComplete: () => l.destroy() }); }
    spawnFlash(x) { const g = this.add.image(x, GROUND - 60, 'fx_glow').setTint(0xe6007a).setScale(0.3, 2.4).setBlendMode('ADD').setDepth(7); this.tweens.add({ targets: g, scaleX: 0, alpha: 0, duration: 500, onComplete: () => g.destroy() }); }
    floatText(x, y, s, col) { const t = txt(this, x, y, s, 20, col || '#fff').setOrigin(0.5).setDepth(40); this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1400, onComplete: () => t.destroy() }); }
    dmgText(x, y, s, col) {
      const t = txt(this, x + Phaser.Math.Between(-12, 12), y, String(s), 24, col).setOrigin(0.5).setDepth(40).setScale(1.4);
      this.tweens.add({ targets: t, y: y - 46, scale: 1, alpha: 0, duration: 650, onComplete: () => t.destroy() });
    }
    coinBurst(x, y, n) {
      for (let i = 0; i < n; i++) {
        const c = this.add.sprite(x, y, 'coin').setDepth(25).play('coin_spin').setScale(0.8);
        this.tweens.add({ targets: c, x: x + Phaser.Math.Between(-70, 70), y: y - Phaser.Math.Between(40, 110), duration: 350, ease: 'Quad.easeOut', onComplete: () => {
          this.tweens.add({ targets: c, x: () => this.hero.x, y: () => this.hero.y - 60, duration: 380, delay: i * 60, ease: 'Quad.easeIn', onComplete: () => { c.destroy(); Sfx.play('coin'); hud() && hud().coinPulse(); } });
        } });
      }
    }
    collect(c) {
      this.defeated.add(c.cid); G.pending += LOCAL_REWARD.coin; Sfx.play('coin'); this.sparks.explode(6, c.x, c.y);
      this.tweens.killTweensOf(c);
      const cam = this.cameras.main;
      this.tweens.add({ targets: c, x: cam.worldView.x + (W - 170) / cam.zoom, y: cam.worldView.y + 34 / cam.zoom, scale: 0.6, duration: 450, ease: 'Quad.easeIn', onComplete: () => { c.destroy(); hud() && hud().coinPulse(); } });
      this.floatText(c.x, c.y - 20, '+2', '#FFB700');
    }

    /* ---------- loop ---------- */
    update(time, deltaMs) {
      const dt = Math.min(0.05, deltaMs / 1000), h = this.hero, cam = this.cameras.main;
      h.update(dt);
      // parallax
      this.mid.tilePositionX = cam.scrollX * 0.35; this.near.tilePositionX = cam.scrollX * 0.7;
      const off = clamp(-(cam.scrollX - this.minX) * 0.02, -W * 0.05, W * 0.05); this.bg.x = W / 2 + off;
      if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
      // triggers
      this.triggers.forEach(t => { if (!t.done && !this.lockL && h.x >= t.x) { t.done = true; t.fn(); } });
      // tutorial
      if (this.tutorial !== undefined && this.tutorial < 6 && !this.lockL) {
        const s = h.stats, steps = [
          [() => s.moved > 160, 'JUMP — TAP AGAIN IN MID-AIR TO DOUBLE JUMP'],
          [() => s.djump, 'PUNCH 3 TIMES FOR A COMBO'],
          [() => s.punches >= 3, 'HEAVY ATTACK SMASHES ALIEN GUARDS'],
          [() => s.heavy > 0, 'SPECIAL FIRES AN ENERGY BLAST (30 ENERGY)'],
          [() => s.special > 0, 'DODGE DASHES THROUGH ATTACKS'],
          [() => s.dodge > 0, 'GREAT! COLLECT COINS AND PUSH FORWARD  ➜'],
        ];
        if (steps[this.tutorial][0]()) { this.setPrompt(steps[this.tutorial][1], this.tutorial === 5 ? 2500 : 0); this.tutorial++; if (this.tutorial === 6) store.set('ld_tut', '1'); }
      }
      // enemies
      this.enemies.forEach(e => e.update(dt, h));
      this.enemies = this.enemies.filter(e => !e.dead || e.sp.active);
      if (this.boss && this.boss instanceof Ravager) this.boss.update(dt, h);
      if (this.boss && this.boss instanceof Commander && !this.enemies.includes(this.boss)) this.enemies.push(this.boss);
      // projectiles
      const pr = h.rect();
      this.shots = this.shots.filter(s => {
        s.life -= dt; s.spr.x += s.vx * dt; s.spr.y += s.vy * dt;
        if (s.wave) s.spr.setScale(1, 0.8 + Math.sin(s.life * 20) * 0.2);
        const r = new Rect(s.spr.x - s.spr.displayWidth * 0.4, s.spr.y - (s.wave ? 46 : s.spr.displayHeight * 0.4), s.spr.displayWidth * 0.8, s.wave ? 46 : s.spr.displayHeight * 0.8);
        if (s.friendly) {
          this.targets().forEach(t => {
            if (s.hit.has(t)) return; const hr = t.hurtRects().find(o => hitTest(r, o.r)); if (!hr) return;
            s.hit.add(t); t.hit(s.dmg * hr.m, 320, true, h.x, hr.core); this.explode(s.spr.x, s.spr.y, 0.4); this.bumpCombo(); G.ult = Math.min(100, G.ult + 2);
          });
          // blast destroys enemy bolts
          this.shots.forEach(o => { if (!o.friendly && !o.wave && !o.dead && Phaser.Math.Distance.Between(o.spr.x, o.spr.y, s.spr.x, s.spr.y) < 40) { o.dead = true; this.sparks.explode(5, o.spr.x, o.spr.y); } });
        } else if (hitTest(r, pr) && h.damage(s.dmg, s.spr.x - s.vx * 0.05)) { this.sparks.explode(8, s.spr.x, s.spr.y); s.dead = true; }
        const off = s.spr.x < cam.scrollX - 100 || s.spr.x > cam.scrollX + W + 100 || s.spr.y > GROUND + 10 || s.spr.y < -100;
        if (s.dead || s.life <= 0 || off) { s.spr.destroy(); return false; }
        return true;
      });
      // missiles
      this.missiles = this.missiles.filter(m => {
        m.t -= dt;
        if (m.t <= 0 && !m.spr) { m.spr = this.add.image(m.x, cam.scrollY - 60, 'fx_missile').setDepth(14); m.vy = 950; }
        if (m.spr) {
          m.spr.y += m.vy * dt;
          if (m.spr.y >= GROUND - 20) {
            this.explode(m.x, GROUND - 20, 0.7); m.spr.destroy(); m.mark.destroy();
            if (Math.abs(h.x - m.x) < 58 && h.y > GROUND - 90) h.damage(14, m.x);
            return false;
          }
        }
        return true;
      });
      if (this.activeBeam && hitTest(this.activeBeam.r, pr)) h.damage(this.activeBeam.dmg, h.x + 100);
      // hazards
      this.hazards.forEach(z => { if (Math.abs(h.x - z.x) < z.w && h.y > GROUND - 40) { if (h.damage(8, z.x)) this.fireP.explode(6, h.x, h.y - 20); } });
      if (this.debrisZone && h.x > this.debrisZone.a && h.x < this.debrisZone.b && !this.lockL && !this.ended) {
        this.debrisZone.t -= dt;
        if (this.debrisZone.t <= 0) { this.debrisZone.t = 1.5; this.debris(h.x + Phaser.Math.Between(-40, 220)); if (!this.debrisWarned) { this.debrisWarned = true; this.setPrompt('FALLING DEBRIS — WATCH THE MARKERS!', 2200); } }
      }
      // heal orbs
      this.orbs = this.orbs.filter(o => {
        o.t -= dt;
        if (Math.abs(h.x - o.o.x) < 44 && h.y > GROUND - 140 && !h.dead) {
          G.hp = Math.min(G.maxHp, G.hp + o.amount); Sfx.play('heal'); this.floatText(h.x, h.y - 130, '+' + o.amount + ' HP', '#00FF66');
          this.ring(h.x, h.y - 50, 0x00ff66, 1.2); o.o.destroy(); o.plus.destroy(); return false;
        }
        if (o.t <= 0) { o.o.destroy(); o.plus.destroy(); return false; }
        if (o.t < 3) o.o.setAlpha(Math.floor(o.t * 6) % 2 ? 0.3 : 1);
        return true;
      });
      // coins
      this.coins = this.coins.filter(c => {
        if (!c.active) return false;
        if (Math.abs(h.x - c.x) < 36 && Math.abs((h.y - 50) - c.y) < 66) { this.collect(c); return false; }
        return true;
      });
      // enemy bars
      this.bars.clear();
      this.enemies.forEach(e => {
        if (e.dead || e.isBoss) return; const b = e.sp.body, x = e.sp.x - 24, y = b.y - 14;
        this.bars.fillStyle(0x000000, 0.7).fillRect(x - 1, y - 1, 50, 7);
        this.bars.fillStyle(e.k.reward === 'elite' ? 0xffb700 : 0xff2d55, 1).fillRect(x, y, 48 * Math.max(0, e.hp / e.max), 5);
      });
      if (h.y > H + 50 && !h.dead) { G.hp = 0; h.die(); }
    }
    debris(x) {
      const mark = this.add.image(x, GROUND, 'fx_marker').setDepth(3).setScale(0.6, 1);
      this.time.delayedCall(800, () => {
        mark.destroy(); if (this.ended) return;
        const d = this.add.image(x, -40, 'debris').setDepth(14);
        this.tweens.add({ targets: d, y: GROUND - 18, angle: 200, duration: 450, ease: 'Quad.easeIn', onComplete: () => {
          this.smoke.explode(6, x, GROUND - 10); this.sparks.explode(6, x, GROUND - 10); Sfx.play('heavy');
          if (Math.abs(this.hero.x - x) < 46 && this.hero.y > GROUND - 100) this.hero.damage(10, x);
          this.tweens.add({ targets: d, alpha: 0, delay: 400, duration: 300, onComplete: () => d.destroy() });
        } });
      });
    }
  }

  /* ================================ HUD ================================ */
  class Hud extends Phaser.Scene {
    constructor() { super('Hud'); }
    create() {
      this.input.addPointer(4);
      this.g = this.add.graphics();
      this.add.image(52, 48, 'portrait').setScale(0.95 / AR);
      this.stageTxt = txt(this, W / 2, 14, '', 20, '#DBCDEB').setOrigin(0.5, 0);
      this.coinIcon = this.add.sprite(W - 170, 34, 'coin').play('coin_spin');
      this.coinTxt = txt(this, W - 150, 20, '0', 26, '#FFB700');
      this.comboTxt = txt(this, 100, 92, '', 22, '#00F0FF');
      this.promptTxt = txt(this, W / 2, 150, '', 26, '#ffffff', { align: 'center' }).setOrigin(0.5);
      this.bossName = txt(this, W / 2, 46, '', 18, '#ff4fb0').setOrigin(0.5, 0);
      // pause button
      const pb = this.add.circle(W - 46, 36, 24, 0x1a0d26, 0.7).setStrokeStyle(2, 0x00f0ff).setInteractive();
      this.add.rectangle(W - 52, 36, 5, 18, 0xffffff); this.add.rectangle(W - 40, 36, 5, 18, 0xffffff);
      pb.on('pointerdown', () => this.pauseGame());
      this.waveTxt = txt(this, W - 200, 62, '', 22, '#ff4fb0').setOrigin(0.5, 0);
      this.ultLabel = txt(this, 94, 64, 'NOVA', 13, '#FFD35A');
      // controls (mirrored for left-handed players)
      const mx = x => G.leftHanded ? W - x : x;
      this.joyHome = { x: mx(140), y: 420 };
      const B = [
        { id: 'punch', label: 'PUNCH', x: mx(W - 92), y: 438, r: 50, col: 0x00f0ff },
        { id: 'jump', label: 'JUMP', x: mx(W - 206), y: 476, r: 40, col: 0x00ff66 },
        { id: 'heavy', label: 'HEAVY', x: mx(W - 200), y: 366, r: 38, col: 0xffb700 },
        { id: 'special', label: 'SPECIAL', x: mx(W - 92), y: 318, r: 38, col: 0xe6007a },
        { id: 'dodge', label: 'DODGE', x: mx(W - 300), y: 470, r: 32, col: 0x9d00ff },
        { id: 'nova', label: 'NOVA', x: mx(W - 200), y: 258, r: 40, col: 0xffd35a },
      ];
      this.btns = B.map(b => {
        const c = this.add.container(b.x, b.y);
        const circ = this.add.circle(0, 0, b.r, 0x1a0d26, 0.55).setStrokeStyle(3, b.col, 0.95);
        const inner = this.add.circle(0, 0, b.r - 8, b.col, 0.12);
        const t = txt(this, 0, 0, b.label, b.r > 45 ? 20 : 15, '#ffffff').setOrigin(0.5);
        c.add([circ, inner, t]); b.c = c; b.inner = inner; return b;
      });
      this.nova = this.btns[5]; this.nova.c.setVisible(false);
      this.joyBase = Object.assign({}, this.joyHome);
      this.joyRing = this.add.circle(this.joyHome.x, 420, 72, 0x1a0d26, 0.35).setStrokeStyle(3, 0x00f0ff, 0.6);
      this.joyKnob = this.add.circle(this.joyHome.x, 420, 32, 0x00f0ff, 0.45).setStrokeStyle(2, 0xffffff, 0.8);
      this.joyPtr = null; this.ptrMap = {};
      this.input.on('pointerdown', p => this.down(p));
      this.input.on('pointermove', p => this.move(p));
      this.input.on('pointerup', p => this.up(p));
      this.input.on('pointerupoutside', p => this.up(p));
      if (this.input.keyboard) {
        this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D,SPACE,W,UP,J,K,L,U,SHIFT,P,ESC');
        const k = this.keys;
        [[k.SPACE, 'jump'], [k.W, 'jump'], [k.UP, 'jump'], [k.J, 'punch'], [k.K, 'heavy'], [k.L, 'special'], [k.SHIFT, 'dodge'], [k.U, 'nova']].forEach(([key, id]) => key.on('down', () => { Sfx.init(); if (!this.panel) Ctl[id] = true; }));
        k.P.on('down', () => this.onBack()); k.ESC.on('down', () => this.onBack());
      }
      this.panel = null; this.bannerObjs = [];
    }
    reset() { this.hidePanel(); Ctl.mx = 0; Ctl.clearEdges(); this.releaseJoy(); }
    btnAt(x, y) { return this.btns.find(b => b.c.visible && Phaser.Math.Distance.Between(x, y, b.x, b.y) < b.r + 14); }
    down(p) {
      Sfx.init(); if (this.panel) return;
      const b = this.btnAt(p.x, p.y);
      if (b) { this.ptrMap[p.id] = b; Ctl[b.id] = true; b.c.setScale(0.88); b.inner.setFillStyle(b.col, 0.45); Bridge.haptic('tap'); return; }
      if ((G.leftHanded ? p.x > W * 0.5 : p.x < W * 0.5) && p.y > 110 && this.joyPtr === null) {
        this.joyPtr = p.id; this.joyBase = { x: p.x, y: p.y }; this.joyRing.setPosition(p.x, p.y); this.joyKnob.setPosition(p.x, p.y); this.joyRing.setAlpha(1);
      }
    }
    move(p) {
      if (p.id !== this.joyPtr) return;
      const dx = clamp(p.x - this.joyBase.x, -70, 70), dy = clamp(p.y - this.joyBase.y, -70, 70);
      this.joyKnob.setPosition(this.joyBase.x + dx, this.joyBase.y + dy);
      Ctl.mx = Math.abs(dx) < 8 ? 0 : clamp(dx / 60, -1, 1);
    }
    up(p) {
      if (p.id === this.joyPtr) this.releaseJoy();
      const b = this.ptrMap[p.id]; if (b) { b.c.setScale(1); b.inner.setFillStyle(b.col, 0.12); delete this.ptrMap[p.id]; }
    }
    releaseJoy() { const j = this.joyHome || { x: 140, y: 420 }; this.joyPtr = null; Ctl.mx = 0; this.joyBase = { x: j.x, y: j.y }; this.joyRing && this.joyRing.setPosition(j.x, j.y).setAlpha(0.7); this.joyKnob && this.joyKnob.setPosition(j.x, j.y); }
    coinPulse() { if (!this.g) return; this.tweens.add({ targets: this.coinTxt, scale: 1.3, yoyo: true, duration: 120 }); }
    toast(s) {
      if (!this.g) return;
      const t = txt(this, W / 2, 110, s, 20, '#00FF66').setOrigin(0.5).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: 100, duration: 250, hold: 1800, yoyo: true, onComplete: () => t.destroy() });
    }
    rankPop(label, col) {
      if (!this.g) return;
      const t = txt(this, W / 2, 196, label, 54, col).setOrigin(0.5).setScale(0.2).setAngle(-6).setDepth(50);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, y: 170, delay: 700, duration: 350, onComplete: () => t.destroy() });
    }
    starBurst(n) {
      if (!this.g || !n) return;
      for (let i = 0; i < 3; i++) {
        const on = i < n, st = txt(this, W / 2 - 70 + i * 70, 300, '★', 64, on ? '#FFD35A' : '#3a2a4a').setOrigin(0.5).setScale(0).setDepth(60);
        this.tweens.add({ targets: st, scale: 1, delay: 300 + i * 260, duration: 300, ease: 'Back.easeOut', onStart: () => on && Sfx.play('star') });
        this.tweens.add({ targets: st, alpha: 0, delay: 2600, duration: 400, onComplete: () => st.destroy() });
      }
    }
    levelUp(l) {
      if (!this.g) return;
      Sfx.play('levelup'); Bridge.haptic('success');
      const c = this.add.container(W / 2, 140).setDepth(70).setScale(0.3).setAlpha(0);
      c.add(this.add.rectangle(0, 0, 360, 70, 0x1a0d26, 0.92).setStrokeStyle(3, 0xffd35a));
      c.add(txt(this, 0, -12, 'LEVEL UP!', 34, '#FFD35A').setOrigin(0.5));
      c.add(txt(this, 0, 20, 'HERO LEVEL ' + l + '  ·  +' + (100 * l) + ' COINS', 16, '#ffffff').setOrigin(0.5));
      this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 350, ease: 'Back.easeOut' });
      this.tweens.add({ targets: c, alpha: 0, y: 110, delay: 1800, duration: 400, onComplete: () => c.destroy() });
    }
    achievement(a) {
      if (!this.g) return;
      Sfx.play('star');
      const c = this.add.container(W + 200, 120).setDepth(70);
      c.add(this.add.rectangle(0, 0, 340, 64, 0x1a0d26, 0.94).setStrokeStyle(2, 0x00f0ff));
      c.add(txt(this, -160, -24, '🏆 ACHIEVEMENT UNLOCKED', 14, '#00F0FF'));
      c.add(txt(this, -160, -4, a.name + '  +' + a.coins, 22, '#ffffff'));
      this.tweens.add({ targets: c, x: W - 185, duration: 400, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: c, x: W + 200, delay: 2300, duration: 350, onComplete: () => c.destroy() });
    }
    banner(a, b) {
      if (!this.g) return;
      this.bannerObjs.forEach(o => o.destroy());
      const bar = this.add.rectangle(W / 2, 230, W, 96, 0x0d0614, 0.75).setStrokeStyle(2, 0xe6007a).setScale(0, 1);
      const t1 = txt(this, W / 2, 210, a, 48, '#FFB700').setOrigin(0.5).setAlpha(0);
      const t2 = txt(this, W / 2, 252, b || '', 22, '#00F0FF').setOrigin(0.5).setAlpha(0);
      this.bannerObjs = [bar, t1, t2];
      this.tweens.add({ targets: bar, scaleX: 1, duration: 250, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: [t1, t2], alpha: 1, x: { from: W / 2 - 60, to: W / 2 }, duration: 350, delay: 120 });
      this.tweens.add({ targets: [bar, t1, t2], alpha: 0, delay: 1900, duration: 400, onComplete: () => [bar, t1, t2].forEach(o => o.destroy()) });
    }
    onBack() {
      if (!this.panel) this.pauseGame();
      else if (this.panel.kind === 'pause') this.resumeGame();
    }
    pauseGame() {
      if (this.panel || !this.scene.isActive('Main')) return;
      const m = this.scene.get('Main'); if (m.ended) return;
      this.scene.pause('Main'); this.reset(); this.showPanel('pause'); Music.stop();
    }
    resumeGame() { this.hidePanel(); this.scene.resume('Main'); Music.start(); }
    hidePanel() { if (this.panel) { this.panel.c.destroy(); this.panel = null; } }
    showPanel(kind) {
      this.hidePanel();
      const c = this.add.container(0, 0).setDepth(100);
      c.add(this.add.rectangle(0, 0, W, H, 0x05020a, 0.72).setOrigin(0).setInteractive());
      const pw = 520, ph = kind === 'revive' ? 350 : G.ads ? 410 : 380, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
      const g = this.add.graphics();
      g.fillStyle(0x1a0d26, 0.95).fillRoundedRect(px, py, pw, ph, 16);
      g.lineStyle(3, kind === 'defeat' || kind === 'revive' ? 0xff003c : kind === 'victory' ? 0xffb700 : 0x00f0ff, 1).strokeRoundedRect(px, py, pw, ph, 16);
      c.add(g);
      this.panel = { kind, c, body: null };
      const title = { pause: 'PAUSED', defeat: 'DEFEATED', victory: 'MISSION COMPLETE', arena: 'ARENA OVER', revive: 'SECOND CHANCE' }[kind];
      const tt = txt(this, W / 2, py + 22, title, 44, kind === 'defeat' ? '#FF003C' : kind === 'victory' ? '#FFB700' : '#00F0FF').setOrigin(0.5, 0);
      c.add(tt);
      if (kind === 'victory') { tt.setScale(0.4); this.tweens.add({ targets: tt, scale: 1, duration: 500, ease: 'Back.easeOut' }); }
      const body = txt(this, W / 2, py + 86, '', 22, '#E6E1EE', { align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0);
      c.add(body); this.panel.body = body;
      const btn = (label, x, col, fn, id) => {
        const b = this.add.rectangle(x, py + ph - 52, 200, 54, col, 1).setStrokeStyle(2, 0xffffff, 0.4).setInteractive({ useHandCursor: true });
        const t = txt(this, x, py + ph - 52, label, 24, '#0D0614', { stroke: '#ffffff', strokeThickness: 0 }).setOrigin(0.5);
        b.name = id; b.on('pointerdown', () => { b.setScale(0.95); Sfx.init(); }); b.on('pointerup', () => { b.setScale(1); fn(); });
        c.add([b, t]);
      };
      if (kind === 'pause') {
        body.setText('Stage ' + G.stage + ' · ' + STAGE_NAME[G.stage] + '\n\nThe invasion is on hold.');
        const b1 = (label, y, fn, col) => {
          const r = this.add.rectangle(W / 2, y, 300, 50, col, 1).setInteractive({ useHandCursor: true });
          const t = txt(this, W / 2, y, label, 24, '#0D0614', { strokeThickness: 0 }).setOrigin(0.5);
          r.on('pointerup', fn); c.add([r, t]);
        };
        body.setY(py + 80);
        b1('RESUME', py + 190, () => this.resumeGame(), 0x00f0ff);
        b1(G.mode === 'arena' ? 'RESTART ARENA' : 'RESTART STAGE', py + 252, () => { this.hidePanel(); restartRun(G.mode === 'arena' ? 1 : G.stage); }, 0xffb700);
        b1('QUIT TO MENU', py + 314, () => Bridge.send({ type: 'exit' }), 0xdbcdeb);
      } else if (kind === 'revive') {
        let left = 8, busy = false;
        const m = this.scene.get('Main');
        const giveUp = () => { if (!this.panel || this.panel.kind !== 'revive') return; this.hidePanel(); m.scene.resume(); m.finalizeDefeat(); };
        const tick = () => { if (busy || !this.panel || this.panel.kind !== 'revive') return;
          body.setText('Titan Prime is down!\nWatch a short video to get back up\nwith 60% health and full energy.\n\nContinuing in ' + left + 's…');
          if (left-- <= 0) giveUp(); else this.time.delayedCall(1000, tick); };
        tick();
        btn('▶ REVIVE', W / 2 - 115, 0x00f0ff, async () => {
          if (busy) return; busy = true; body.setText('Loading video…');
          let r = null; try { r = await Bridge.request({ type: 'ad', placement: 'revive' }, 120000); } catch (_) { r = null; }
          if (r && r.rewarded) { this.hidePanel(); m.revive(); }
          else { body.setText(r && r.reason === 'dismissed' ? 'Video skipped – no revive this time.' : 'No video available right now.'); this.time.delayedCall(1300, giveUp); }
        }, 'revive');
        btn('GIVE UP', W / 2 + 115, 0xdbcdeb, () => { if (!busy) giveUp(); });
        return;
      } else if (kind === 'defeat' || kind === 'arena') {
        btn(kind === 'arena' ? 'GO AGAIN' : 'RETRY', W / 2 - 115, 0x00f0ff, () => { this.hidePanel(); restartRun(G.stage); });
        btn('MAIN MENU', W / 2 + 115, 0xdbcdeb, () => Bridge.send({ type: 'exit' }));
      } else {
        btn('CONTINUE', W / 2 - 115, 0xffb700, () => Bridge.send({ type: 'exit' }));
        btn('REPLAY', W / 2 + 115, 0x00f0ff, () => { this.hidePanel(); restartRun(1); });
      }
      this.refreshPanel();
    }
    refreshPanel() {
      if (!this.panel || !this.panel.body) return;
      const s = G.summary, k = this.panel.kind;
      const extra = (s.levelUps.length ? '\n⬆ Level up! Hero level ' + s.levelUps[s.levelUps.length - 1] : '') +
        (s.achievements.length ? '\n🏆 ' + s.achievements.map(a => a.name).join(', ') : '') + (s.capped ? '\nDaily coin limit reached – XP still counts' : '');
      const sync = s.synced ? '' : s.syncError ? '\n⚠ ' + s.syncError : '\nSaving…';
      if (G.ads && G.runId && s.synced && s.coins > 0 && !this.panel.dbl && (k === 'victory' || k === 'defeat' || k === 'arena')) this.doubleButton();
      if (k === 'defeat') this.panel.body.setText('Titan Prime has fallen in Stage ' + G.stage + '.\n\nCoins secured: ' + s.coins + '   XP: ' + s.xp +
        '\nBest combo: x' + s.bestCombo + '\nRetry starts a fresh attempt at Stage ' + G.stage + '.' + extra + sync);
      if (k === 'arena') this.panel.body.setText('Waves survived: ' + (s.waves || 0) + (s.newBest ? '   ★ NEW BEST!' : '   Best: ' + G.bestWave) +
        '\nInvaders defeated: ' + s.kills + '   Best combo: x' + s.bestCombo + '\nCoins: +' + s.coins + '   XP: +' + s.xp + extra + sync);
      if (k === 'victory') {
        const t = Math.round((Date.now() - s.start) / 1000);
        const stars = [1, 2, 3, 4].filter(i => s.stars[i]).map(i => 'S' + i + ' ' + '★'.repeat(s.stars[i]) + '☆'.repeat(3 - s.stars[i])).join('   ');
        this.panel.body.setText((stars ? stars + '\n' : '') + 'Coins earned: ' + s.coins + (s.bonus ? '  (incl. +' + s.bonus + ' bonus)' : '') + '   XP: ' + s.xp +
          '\nEnemies: ' + s.kills + '   Civilians: ' + s.civilians + '   Best combo: x' + s.bestCombo +
          '\nTime: ' + Math.floor(t / 60) + 'm ' + (t % 60) + 's' + extra + sync);
      }
    }
    /* Optional rewarded video on the result screen: server-verified, doubles this run's coins (capped). */
    doubleButton() {
      const p = this.panel, s = G.summary; if (!p || s.doubled) return;
      const y = H / 2 + 410 / 2 - 114;
      const b = this.add.rectangle(W / 2, y, 330, 46, 0x2a1640, 1).setStrokeStyle(2, 0xffb700, 1).setInteractive({ useHandCursor: true });
      const t = txt(this, W / 2, y, '▶  WATCH VIDEO · ×2 COINS', 22, '#FFD35A').setOrigin(0.5);
      this.tweens.add({ targets: [b, t], scale: 1.04, yoyo: true, repeat: -1, duration: 650, ease: 'Sine.easeInOut' });
      p.c.add([b, t]); p.dbl = { b, t };
      let busy = false;
      b.on('pointerup', async () => {
        if (busy || s.doubled) return; busy = true; t.setText('LOADING VIDEO…');
        try {
          const r = await Bridge.request({ type: 'ad', placement: 'double', runId: G.runId }, 120000);
          s.doubled = true; s.coins += r.coins; if (r.profile) G.balance = r.profile.coins;
          this.tweens.killTweensOf([b, t]); b.setScale(1); t.setScale(1);
          t.setText('✓  +' + r.coins + ' BONUS COINS'); t.setColor('#7DFF9A'); b.disableInteractive();
          Sfx.play('coin'); this.coinPulse && this.coinPulse(); this.refreshPanel();
        } catch (e) {
          busy = false; t.setText(String((e && e.error) || 'No video right now').slice(0, 34).toUpperCase());
          this.time.delayedCall(2200, () => { if (!s.doubled && t.active) t.setText('▶  WATCH VIDEO · ×2 COINS'); });
        }
      });
    }
    update() {
      if (this.keys && !this.panel) {
        const k = this.keys, l = k.LEFT.isDown || k.A.isDown, r = k.RIGHT.isDown || k.D.isDown;
        if (this.joyPtr === null) Ctl.mx = l && !r ? -1 : r && !l ? 1 : 0;
      }
      const g = this.g; g.clear();
      // HP / EN
      g.fillStyle(0x000000, 0.55).fillRoundedRect(92, 22, 236, 18, 6).fillRoundedRect(92, 48, 196, 12, 5);
      const hp = G.hp / G.maxHp;
      g.fillStyle(hp > 0.35 ? 0x00ff66 : 0xff003c, 1).fillRoundedRect(94, 24, 232 * hp, 14, 5);
      g.fillStyle(0x00f0ff, 1).fillRoundedRect(94, 50, 192 * (G.en / G.maxEn), 8, 4);
      g.lineStyle(2, 0xffb700, 0.8).strokeCircle(52, 48, 34);
      const sp = this.btns[3]; sp.c.setAlpha(G.en >= 30 ? 1 : 0.45);
      g.fillStyle(0x000000, 0.55).fillRoundedRect(130, 66, 158, 9, 4);
      g.fillStyle(G.ult >= 100 ? 0xffffff : 0xffd35a, 1).fillRoundedRect(131, 67, 156 * (G.ult / 100), 7, 3);
      const ready = G.ult >= 100 && !this.panel;
      this.nova.c.setVisible(ready); if (ready) this.nova.c.setScale(1 + Math.sin(this.time.now / 120) * 0.07);
      this.waveTxt.setText(G.mode === 'arena' && G.wave ? 'WAVE ' + G.wave : '');
      // boss
      if (G.boss) {
        const bw = Math.min(520, W * 0.46), bx = W / 2 - bw / 2;
        g.fillStyle(0x000000, 0.65).fillRoundedRect(bx - 3, 70, bw + 6, 20, 6);
        g.fillStyle(0xe6007a, 1).fillRoundedRect(bx, 73, bw * Math.max(0, G.boss.hp / G.boss.max), 14, 5);
        g.lineStyle(2, 0xffb700, 0.9).strokeRoundedRect(bx - 3, 70, bw + 6, 20, 6);
        this.bossName.setText(G.boss.name + '  ' + Math.ceil(G.boss.hp) + '/' + G.boss.max);
      } else this.bossName.setText('');
      this.stageTxt.setText(G.mode === 'arena' ? 'SURVIVAL ARENA · ' + DIFF[G.difficulty].label : 'STAGE ' + G.stage + ' · ' + STAGE_NAME[G.stage]);
      this.coinTxt.setText(String(G.balance + G.pending));
      this.comboTxt.setText(G.combo >= 2 ? 'x' + G.combo + ' COMBO' : '');
      this.promptTxt.setText(G.prompt);
      this.promptTxt.y = G.boss ? 128 : 150;
    }
  }

  game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', backgroundColor: '#0D0614', width: W, height: H,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
    input: { activePointers: 5 }, render: { antialias: true, powerPreference: 'high-performance' }, fps: { target: 60 },
    scene: [Boot, Open, Main, Hud],
  });
  // QA hooks for automated tests only: enabled by serving the page with ?qa=1. Rewards stay server-validated.
  const main = () => game.scene.getScene('Main');
  if (/[?&]qa=1\b/.test(location.search)) window.__ld = { G, Ctl, game, qa: {
    killAll() { const m = main(); m.targets().forEach(t => t.hit(99999, 100, true, m.hero.x)); },
    heal() { G.hp = G.maxHp; G.en = G.maxEn; },
    teleport(x) { main().hero.sp.x = x; },
  } };
})();
