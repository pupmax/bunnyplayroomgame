/* Present Catch - Bunny & Puppy's Christmas Game
 * Plain HTML5 canvas, no dependencies. Logical size 720x1280 (9:16), backing canvas 1080x1920.
 * Controls: drag or tap left/right. Puppy throws presents, Bunny catches them. Never hit by anything.
 * v2: coffee energy meter (20 s), Sneaky Puppy (35 s: roof runs, FAKE! throws, x2 from 50 s, x3 from 70 s), ice patches (50 s).
 * Debug: ?skip=60 starts a round at 60 s of difficulty, &energy=0.25 sets the starting energy.
 */
(function () {
  'use strict';
  var W = 720, H = 1280;
  var VERSION = '2.0', VQ = '?v=2';
  var QS = new URLSearchParams(window.location.search);
  var DEBUG_SKIP = parseFloat(QS.get('skip')) || 0;
  var DEBUG_ENERGY = QS.get('energy') != null ? parseFloat(QS.get('energy')) : null;
  var canvas = document.getElementById('c');
  var ctx = canvas.getContext('2d', { alpha: false });
  var S = canvas.width / W; // 1.5

  var SPR = {"bunny_idle": {"w": 294, "h": 586, "ax": 145.5}, "bunny_catch": {"w": 307, "h": 571, "ax": 162.5}, "bunny_sip": {"w": 219, "h": 590, "ax": 112.4}, "puppy_hold": {"w": 254, "h": 461, "ax": 123.2}, "puppy_throw": {"w": 274, "h": 442, "ax": 172.7}, "gift_red": {"w": 163, "h": 186, "ax": 81.4}, "gift_green": {"w": 159, "h": 178, "ax": 80.7}, "gift_gold": {"w": 190, "h": 186, "ax": 97.9}, "coffee": {"w": 119, "h": 174, "ax": 59.4}, "bunny_sleepy": {"w": 325, "h": 590, "ax": 162.5}};
  var SCALE = { bunny_idle: .62, bunny_catch: .62, bunny_sip: .62, puppy_hold: .58, puppy_throw: .58, gift_red: .6, gift_green: .6, gift_gold: .62, coffee: .6, bunny_sleepy: .62 };

  // ---------- tunables ----------
  var BUNNY_Y = 1242;            // feet line
  var CATCH_Y = 975;             // where Bunny's paws are
  var CATCH_WINDOW = 85;         // px below CATCH_Y where an item can still be grabbed
  var CATCH_TOL = 100;            // half-width of Bunny's catch zone
  var GROUND_Y = 1150;           // present hits the snow here -> miss
  var PUPPY_X = 536, PUPPY_Y = 494;
  var HAND_X = 474, HAND_Y = 380;
  var MAX_MISSES = 3;
  var POINTS = { gift: 10, gold: 20, coffee: 50 };
  // v2 mechanics (timings are seconds into a round)
  var ENERGY_ON = 20, ENERGY_DRAIN = 1 / 30, SLEEPY_BELOW = .30, WAKE_ABOVE = .36;   // meter drains full->empty in 30 s
  var SLEEPY_SPEED = 800, SLEEPY_GAIN = 8;                                           // sleepy Bunny: slow, floaty follow
  var SNEAKY_ON = 35, MULTI2_ON = 50, MULTI3_ON = 70;
  var PUP_MIN = 440, PUP_MAX = 612;                                                  // roof run range
  var ICE_ON = 50, ICE2_ON = 85, ICE_MOVE_EVERY = 15;
  var ICE_VMAX = 780, ICE_ACC = 3600, ICE_TRIG = 380, ICE_FRIC = 2600, SLIDE_MIN = 86, SLIDE_MAX = 140, ICE_Y = 1216;
  var BEST_KEY = 'presentcatch.best.v1', MUSIC_KEY = 'presentcatch.music.v1';

  var LINES_CATCH = ['Go Bunny, go!', 'Nice catch!', 'Smooth paws!', 'Santa is hiring!', 'Ooh, grabby paws!', 'Ho ho whoa!', "You're a natural!", 'Wrap star!'];
  var LINES_GOLD = ['Golden! Double!', 'Ooh, shiny!', 'Cha-ching, Bunny!'];
  var LINES_SIP = ['Mmm, extra points!', 'Coffee break, boss?', 'Sip happens!'];
  var LINES_MISS = ['Oops, my butterpaws!', 'Whoops! Next one!', 'I threw it too nice!'];
  var LINES_OVER = ['Rematch, Bunny?', 'Again, again!', 'One more round?'];
  var LINES_FAKE = ['Just kidding!', 'Fooled ya!', 'Hee hee, not yet!', 'Gotcha, Bunny!'];
  var LINES_MULTI = ['Hee hee, catch THIS!', 'Surprise delivery!', 'Special delivery!'];
  var LINES_START = ['Ready, Bunny?', 'Catch them all!', 'Go Bunny, go!'];

  // ---------- storage ----------
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { } }

  // ---------- state ----------
  var G = {
    state: 'boot', // boot | title | play | over
    t: 0, score: 0, best: parseInt(lsGet(BEST_KEY) || '0', 10) || 0, newBest: false,
    caught: 0, sips: 0, misses: 0, golds: 0,
    items: [], stickers: [], floats: [], sparks: [], flakes: [],
    bunnyX: 360, targetX: 360, bunnyPose: 'idle', poseT: 0, bunnyVx: 0,
    puppyPose: 'hold', puppyT: 0,
    bubble: null, // {text, t, life}
    nextSpawn: 1.0, spawnCount: 0, sinceCoffee: 0, elapsed: 0,
    energy: 1, energyOn: false, energyA: 0, sleepy: false,
    puppyX: PUPPY_X, run: null, runIn: -1, trail: [], trailAcc: 0, pending: [], lastTrick: false,
    patches: [], onIce: false, iceV: 0, gliding: false, glideT: 0, glideDecel: 0, slideCd: 0, iceHint: false,
    stats: { runs: 0, fakes: 0, x2: 0, x3: 0, slides: 0, sleepy: 0, patchMoves: 0, patchesShown: 0 },
    overT: 0, ending: false, endT: 0,
    musicOn: lsGet(MUSIC_KEY) !== '0', rngSeed: 0,
    fps: 0, cpuAvg: 0, cpuMax: 0, frames: 0, worst: 0, dtAvg: 0, lastRealDt: 0
  };
  var sprites = {};   // name -> offscreen canvas (pre-scaled)
  var bgImg = null;
  var cache = {};     // text/sticker caches
  var buttons = [];

  // ---------- helpers ----------
  function rnd() { return Math.random(); }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutBack(t) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function loadImg(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('img ' + src)); }; i.src = src + VQ; });
  }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

  // ---------- audio ----------
  var AU = { ctx: null, master: null, musicGain: null, buf: {}, music: null, started: false, loading: false };
  var AUDIO_FILES = { pop: 'audio/catch_pop.mp3', slurp: 'audio/sip_slurp.mp3', ding: 'audio/ding.mp3', boing: 'audio/miss_boing.mp3', bells: 'audio/bells_hit.mp3', music: 'audio/xmas_loop.mp3', yawn: 'audio/sleepy_yawn.mp3', skid: 'audio/ice_skid.mp3', whoosh: 'audio/sneaky_whoosh.mp3' };
  function audioStart() { // must be called inside a user gesture
    if (AU.started) { if (AU.ctx && AU.ctx.state !== 'running') AU.ctx.resume(); return; }
    AU.started = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      AU.ctx = new AC();
      AU.master = AU.ctx.createGain(); AU.master.gain.value = 1; AU.master.connect(AU.ctx.destination);
      AU.musicGain = AU.ctx.createGain(); AU.musicGain.gain.value = G.musicOn ? 0.30 : 0; AU.musicGain.connect(AU.master);
      AU.ctx.resume();
      // silent blip inside the gesture (old iOS)
      var b = AU.ctx.createBuffer(1, 1, 22050), s = AU.ctx.createBufferSource(); s.buffer = b; s.connect(AU.ctx.destination); s.start(0);
    } catch (e) { AU.ctx = null; return; }
    Object.keys(AUDIO_FILES).forEach(function (k) {
      fetch(AUDIO_FILES[k] + VQ).then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
        return new Promise(function (res, rej) { AU.ctx.decodeAudioData(ab, res, rej); });
      }).then(function (buf) {
        AU.buf[k] = buf;
        if (k === 'music') startMusic();
      }).catch(function (e) { console.warn('audio load failed', k, e && e.message); });
    });
  }
  function startMusic() {
    if (!AU.ctx || !AU.buf.music || AU.music) return;
    var s = AU.ctx.createBufferSource(); s.buffer = AU.buf.music; s.loop = true; s.connect(AU.musicGain); s.start(0); AU.music = s;
  }
  function sfx(name, vol, rate) {
    if (!AU.ctx || !AU.buf[name]) return;
    try {
      var s = AU.ctx.createBufferSource(); s.buffer = AU.buf[name];
      if (rate) s.playbackRate.value = rate;
      var g = AU.ctx.createGain(); g.gain.value = vol == null ? 1 : vol; s.connect(g); g.connect(AU.master); s.start(0);
    } catch (e) { }
  }
  function setMusic(on) {
    G.musicOn = on; lsSet(MUSIC_KEY, on ? '1' : '0');
    if (AU.musicGain) { var t = AU.ctx.currentTime; AU.musicGain.gain.cancelScheduledValues(t); AU.musicGain.gain.setTargetAtTime(on ? 0.30 : 0, t, 0.05); }
  }
  document.addEventListener('visibilitychange', function () {
    if (!AU.ctx) return;
    if (document.hidden) AU.ctx.suspend(); else AU.ctx.resume();
  });

  // ---------- text + sticker caches ----------
  function fontStr(fam, px, weight) { return (weight ? weight + ' ' : '') + px + 'px "' + fam + '"'; }
  function outlineText(c, text, x, y, fam, px, fill, stroke, sw, weight) {
    c.font = fontStr(fam, px, weight); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.miterLimit = 2;
    if (sw) { c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(text, x, y); }
    c.fillStyle = fill; c.fillText(text, x, y);
  }
  function gradText(text, px, top, bot, stroke, sw, fam) {
    var key = 'g|' + text + '|' + px + top + bot + stroke;
    if (cache[key]) return cache[key];
    var c0 = document.createElement('canvas').getContext('2d');
    c0.font = fontStr(fam || 'Luckiest Guy', px);
    var tw = c0.measureText(text).width + sw * 2 + 40, th = px * 1.5 + sw * 2 + 30;
    var cv = mk(tw * S, th * S), c = cv.getContext('2d'); c.scale(S, S);
    var g = c.createLinearGradient(0, th / 2 - px * .5, 0, th / 2 + px * .5); g.addColorStop(0, top); g.addColorStop(1, bot);
    c.font = fontStr(fam || 'Luckiest Guy', px); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.fillStyle = 'rgba(40,0,10,.6)'; c.strokeStyle = 'rgba(40,0,10,.6)'; c.lineWidth = sw; c.strokeText(text, tw / 2, th / 2 + 9); c.fillText(text, tw / 2, th / 2 + 9);
    c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(text, tw / 2, th / 2);
    c.fillStyle = g; c.fillText(text, tw / 2, th / 2);
    return (cache[key] = { cv: cv, w: tw, h: th });
  }
  function starburstPath(c, cx, cy, rx, ry, n) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n, r = (i % 2 === 0) ? 1 : .74;
      var x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }
  function sticker(lines, sizes, rx, ry, opt) {
    opt = opt || {};
    var key = 's|' + lines.join('/') + sizes.join(',') + rx + (opt.fill || '');
    if (cache[key]) return cache[key];
    var w = rx * 2.5, h = ry * 2.5, cv = mk(w * S, h * S), c = cv.getContext('2d'); c.scale(S, S);
    var cx = w / 2, cy = h / 2;
    starburstPath(c, cx + 5, cy + 8, rx, ry, opt.n || 14); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    starburstPath(c, cx, cy, rx, ry, opt.n || 14); c.fillStyle = opt.outline || '#c81e28'; c.fill();
    starburstPath(c, cx, cy, rx - 11, ry - 11, opt.n || 14); c.fillStyle = opt.fill || '#ffd62a'; c.fill();
    var tot = 0; sizes.forEach(function (s) { tot += s; });
    var y = cy - tot / 2 + sizes[0] / 2 + (lines.length > 1 ? 2 : 0);
    for (var i = 0; i < lines.length; i++) {
      outlineText(c, lines[i], cx + 2, y + 3, 'Bangers', sizes[i], 'rgba(120,10,10,.45)', 'rgba(120,10,10,.45)', 0);
      outlineText(c, lines[i], cx, y, 'Bangers', sizes[i], opt.text || '#d2192a', '#fff', Math.max(5, sizes[i] * .12));
      y += sizes[i] * .92;
    }
    return (cache[key] = { cv: cv, w: w, h: h });
  }
  var ST = {
    catch: function () { return sticker(['CATCH!'], [86], 140, 108); },
    ding: function () { return sticker(['DING!'], [92], 138, 108, { fill: '#ffe888', outline: '#d98a00', text: '#b36b00' }); },
    sip: function () { return sticker(['SIP!', '+BONUS'], [104, 60], 150, 122); },
    oops: function () { return sticker(['OOPS!'], [76], 118, 92, { fill: '#e6f1ff', outline: '#3a5fa8', text: '#2e4f94' }); },
    sleepy: function () { return sticker(['SLEEPY!'], [78], 140, 108, { fill: '#ece6ff', outline: '#4a3a8c', text: '#4a3a8c' }); },
    whee: function () { return sticker(['WHEE!'], [92], 140, 108, { fill: '#dff2ff', outline: '#2a78b8', text: '#1d5aa0' }); },
    fake: function () { return sticker(['FAKE!'], [86], 132, 104, { fill: '#ff9a3c', outline: '#aa1e14', text: '#fff6e1' }); },
    x2: function () { return sticker(['x2', 'THROW!'], [92, 62], 136, 108); },
    x3: function () { return sticker(['x3', 'THROW!'], [96, 66], 140, 112); }
  };

  function pill(c, x0, y0, x1, y1, fill, stroke, sw) {
    var r = (y1 - y0) / 2; c.beginPath();
    c.moveTo(x0 + r, y0); c.lineTo(x1 - r, y0); c.arc(x1 - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x0 + r, y1); c.arc(x0 + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5); c.closePath();
    c.fillStyle = fill; c.fill(); if (sw) { c.lineWidth = sw; c.strokeStyle = stroke; c.stroke(); }
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // static HUD frame layer (pre-rendered once)
  function buildHudLayer() {
    var cv = mk(W * S, 130 * S), c = cv.getContext('2d'); c.scale(S, S);
    var navy = 'rgba(24,20,56,.86)', gold = '#ffd23c';
    pill(c, 24, 26, 250, 104, navy, gold, 4);
    pill(c, 470, 26, 696, 104, navy, gold, 4);
    pill(c, 272, 26, 448, 104, navy, '#e6e6f0', 4);
    c.font = fontStr('Baloo 2', 22, 800); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = gold; c.fillText('SCORE', 137, 46); c.fillText('BEST', 583, 46);
    c.fillStyle = '#e6e6f0'; c.fillText('MISSES', 360, 44);
    return cv;
  }

  // ---------- sprite prep ----------
  function prepSprite(name, img) {
    var sc = SCALE[name], w = SPR[name].w * sc, h = SPR[name].h * sc;
    var cv = mk(w * S, h * S), c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, cv.width, cv.height);
    sprites[name] = { cv: cv, w: w, h: h, ax: SPR[name].ax * sc };
  }
  function drawSprite(name, x, y, o) { // x,y = anchor at feet/bottom-center
    var s = sprites[name]; if (!s) return;
    o = o || {};
    var sx = o.sx == null ? 1 : o.sx, sy = o.sy == null ? 1 : o.sy;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    ctx.scale(sx, sy);
    ctx.drawImage(s.cv, -s.ax, -s.h, s.w, s.h);
    ctx.restore();
  }
  function drawCenter(name, x, y, o) { // center-anchored (items)
    var s = sprites[name]; if (!s) return;
    o = o || {};
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.alpha != null) ctx.globalAlpha = o.alpha;
    var k = o.k || 1; ctx.drawImage(s.cv, -s.w * k / 2, -s.h * k / 2, s.w * k, s.h * k); ctx.restore();
  }

  // ---------- game logic ----------
  function resetGame() {
    G.score = 0; G.caught = 0; G.sips = 0; G.misses = 0; G.golds = 0; G.newBest = false;
    G.items.length = 0; G.stickers.length = 0; G.floats.length = 0; G.sparks.length = 0;
    G.elapsed = 0; G.nextSpawn = 1.1; G.spawnCount = 0; G.sinceCoffee = 0; G.ending = false; G.endT = 0;
    G.bunnyPose = 'idle'; G.poseT = 0; G.puppyPose = 'hold'; G.bubble = null;
    G.energy = 1; G.energyOn = false; G.energyA = 0; G.sleepy = false;
    G.puppyX = PUPPY_X; G.run = null; G.runIn = -1; G.trail.length = 0; G.pending.length = 0; G.lastTrick = false;
    G.patches.length = 0; G.onIce = false; G.iceV = 0; G.gliding = false; G.slideCd = 0; G.iceHint = false;
    G.targetX = G.bunnyX;
    G.stats = { runs: 0, fakes: 0, x2: 0, x3: 0, slides: 0, sleepy: 0, patchMoves: 0, patchesShown: 0 };
    say(pick(LINES_START), 2.0);
  }
  function startPlay() {
    resetGame(); G.state = 'play';
    if (DEBUG_SKIP > 0) { G.elapsed = DEBUG_SKIP; if (DEBUG_ENERGY != null) G.energy = clamp(DEBUG_ENERGY, 0, 1); }
  }
  function say(text, life) { G.bubble = { text: text, t: 0, life: life || 1.7 }; }
  function fallTime() { return Math.max(1.15, 2.5 - 0.0125 * G.elapsed); }
  function spawnGap() { return Math.max(0.62, 1.25 - 0.0062 * G.elapsed); }

  function spawn(kind, tx) {
    if (!kind) {
      var r = rnd();
      var lowE = G.energyOn && G.energy < .5; // a tired Bunny gets coffee more often (still a fair chase)
      if (G.spawnCount >= 4 && G.sinceCoffee >= (lowE ? 3 : 5) && r < (lowE ? 0.30 : 0.20)) kind = 'coffee';
      else if (r < 0.34) kind = 'gold';
      else kind = 'gift';
    }
    if (kind === 'coffee') G.sinceCoffee = 0; else G.sinceCoffee++;
    var last = G.items.length ? G.items[G.items.length - 1].tx : 360;
    var hx = G.puppyX - 62;
    if (tx == null) { // avoid the same lane twice in a row; keep lanes reachable
      tx = 90 + rnd() * 540; var tries = 0; while (Math.abs(tx - last) < 110 && tries++ < 6) tx = 90 + rnd() * 540;
    }
    var sprite = kind === 'coffee' ? 'coffee' : kind === 'gold' ? 'gift_gold' : (rnd() < .5 ? 'gift_red' : 'gift_green');
    G.items.push({ kind: kind, sprite: sprite, x: hx, y: HAND_Y, x0: hx, y0: HAND_Y, tx: tx, t: 0, T: fallTime(), rot: 0, spin: (rnd() - .5) * 3, done: false, caught: false, fade: 1 });
    G.spawnCount++;
    G.puppyPose = 'throw'; G.puppyT = 0.32;
  }

  function itemPos(it) {
    var u = clamp(it.t / it.T, 0, 1);
    var sx = clamp(u / 0.42, 0, 1); sx = sx * sx * (3 - 2 * sx);
    it.x = it.x0 + (it.tx - it.x0) * sx;
    var arc = -120 * Math.sin(Math.PI * clamp(u / 0.28, 0, 1));
    it.y = it.y0 + arc + (GROUND_Y + 40 - it.y0) * Math.pow(u, 1.55) + (u > 1 ? (it.t - it.T) * 700 : 0);
  }

  function addSticker(kind, x, y, life) { G.stickers.push({ kind: kind, x: x, y: y, t: 0, life: life || 0.9, rot: (rnd() * 0.3 - 0.15) }); if (G.stickers.length > 4) G.stickers.shift(); }
  function addFloat(text, x, y, col) { G.floats.push({ text: text, x: x, y: y, t: 0, life: 0.9, col: col || '#fff' }); }
  function burst(x, y, n, col) {
    for (var i = 0; i < n; i++) { var a = rnd() * 6.283, v = 120 + rnd() * 260; G.sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: 0, life: .5 + rnd() * .3, col: col || '#ffe27a', r: 3 + rnd() * 4 }); }
  }
  function stickerX(bx) { return bx < 360 ? clamp(bx + 190, 200, 560) : clamp(bx - 190, 160, 520); }

  function onCatch(it) {
    it.done = true; it.caught = true;
    var pts = POINTS[it.kind];
    G.score += pts;
    var sx = stickerX(G.bunnyX), sy = 840;
    if (it.kind === 'coffee') {
      G.sips++; G.bunnyPose = 'sip'; G.poseT = 1.15;
      if (G.energyOn && (G.energy < .6 || G.sleepy)) addFloat('ENERGY!', G.bunnyX, CATCH_Y - 150, '#9be07a');
      G.energy = 1; G.sleepy = false;
      sfx('slurp', 1.0); setTimeout(function () { sfx('ding', .8); }, 520);
      addSticker('sip', sx, sy - 40, 1.25); addFloat('+' + pts, G.bunnyX, CATCH_Y - 80, '#ffe27a');
      burst(G.bunnyX, CATCH_Y - 20, 14, '#fff3c4');
      say(pick(LINES_SIP), 1.6);
    } else {
      G.caught++; if (it.kind === 'gold') G.golds++;
      G.bunnyPose = 'catch'; G.poseT = 0.3;
      if (it.kind === 'gold') { sfx('pop', 1.0); sfx('ding', .9); addSticker('ding', sx, sy, .9); burst(G.bunnyX, CATCH_Y - 10, 16, '#ffd84a'); say(pick(LINES_GOLD), 1.5); }
      else { sfx('pop', 1.0, 0.95 + rnd() * .15); if (G.caught % 2 === 1 || G.stickers.length === 0) addSticker('catch', sx, sy, .8); burst(G.bunnyX, CATCH_Y - 10, 8, '#fff'); if (G.caught % 5 === 0) say(pick(LINES_CATCH), 1.5); }
      addFloat('+' + pts, G.bunnyX, CATCH_Y - 70, it.kind === 'gold' ? '#ffd84a' : '#fff');
    }
    if (G.score > G.best) { G.newBest = true; }
  }
  function onMiss(it) {
    it.done = true;
    if (it.kind === 'coffee') { it.fade = 1; return; } // dropped coffee is harmless
    G.misses++; sfx('boing', 1.0);
    addSticker('oops', clamp(it.x, 130, 590), GROUND_Y - 80, .9);
    say(pick(LINES_MISS), 1.5);
    if (G.misses >= MAX_MISSES && !G.ending) { G.ending = true; G.endT = 0; G.pending.length = 0; G.runIn = -1; }
  }
  function endGame() {
    G.state = 'over'; G.overT = 0;
    if (G.score > G.best) { G.best = G.score; lsSet(BEST_KEY, String(G.best)); G.newBest = true; } else { G.newBest = false; }
    say(pick(LINES_OVER), 3);
    sfx('bells', .8);
  }

  // ---------- v2: energy / sneaky puppy / ice ----------
  function updateEnergy(dt) {
    if (G.elapsed < ENERGY_ON) return;
    if (!G.energyOn) { G.energyOn = true; say('Coffee keeps Bunny awake!', 2.4); }
    G.energyA = Math.min(1, G.energyA + dt * 2);
    G.energy = Math.max(0, G.energy - dt * ENERGY_DRAIN);
    if (!G.sleepy && G.energy < SLEEPY_BELOW) {
      G.sleepy = true; G.stats.sleepy++; sfx('yawn', .9);
      addSticker('sleepy', stickerX(G.bunnyX), 800, 1.3); say('So sleepy... coffee?', 2.0);
    } else if (G.sleepy && G.energy > WAKE_ABOVE) G.sleepy = false;
  }

  function startRun() {
    var x1 = PUP_MIN + rnd() * (PUP_MAX - PUP_MIN), tries = 0;
    while (Math.abs(x1 - G.puppyX) < 70 && tries++ < 8) x1 = PUP_MIN + rnd() * (PUP_MAX - PUP_MIN);
    G.run = { x0: G.puppyX, x1: x1, t: 0, dur: .42 }; G.stats.runs++; G.trailAcc = 0; sfx('whoosh', .55);
  }
  function updatePuppy(dt) {
    if (G.run) {
      var r = G.run; r.t += dt; var u = clamp(r.t / r.dur, 0, 1), e = u * u * (3 - 2 * u);
      G.puppyX = r.x0 + (r.x1 - r.x0) * e;
      G.trailAcc += dt; if (G.trailAcc > .05) { G.trailAcc = 0; G.trail.push({ x: G.puppyX, t: 0 }); }
      if (u >= 1) G.run = null;
    }
    for (var i = G.trail.length - 1; i >= 0; i--) { G.trail[i].t += dt; if (G.trail[i].t > .28) G.trail.splice(i, 1); }
    if (G.runIn >= 0) { G.runIn -= dt; if (G.runIn < 0 && !G.ending && !G.run) startRun(); }
    for (var k = G.pending.length - 1; k >= 0; k--) {
      var pd = G.pending[k]; pd.d -= dt;
      if (pd.d <= 0) { G.pending.splice(k, 1); if (!G.ending) spawn(pd.kind, pd.tx); }
    }
  }
  function multiLanes(n) {
    var last = G.items.length ? G.items[G.items.length - 1].tx : 360;
    var tx = 90 + rnd() * 540, tries = 0; while (Math.abs(tx - last) < 110 && tries++ < 6) tx = 90 + rnd() * 540;
    var lanes = [tx];
    for (var i = 1; i < n; i++) { // zig-zag far apart so Bunny has to really move
      var prev = lanes[i - 1], dir = prev > 360 ? -1 : 1; if (rnd() < .25) dir = -dir;
      var d = 170 + rnd() * 110, nx = prev + dir * d; if (nx < 90 || nx > 630) nx = prev - dir * d;
      lanes.push(clamp(nx, 90, 630));
    }
    return lanes;
  }
  function throwEvent(force) {
    var e = G.elapsed, gap = spawnGap() * (0.85 + rnd() * .3), kind = 'single';
    if (e >= SNEAKY_ON && !G.lastTrick) {
      var pF = e < MULTI2_ON ? .16 : Math.min(.13, .10 + (e - MULTI2_ON) * .0006);
      var p2 = e < MULTI2_ON ? 0 : (e < MULTI3_ON ? .10 : .06);
      var p3 = e < MULTI3_ON ? 0 : Math.min(.12, .08 + (e - MULTI3_ON) * .0008);
      var r = rnd();
      if (r < p3) kind = 'x3'; else if (r < p3 + p2) kind = 'x2'; else if (r < p3 + p2 + pF) kind = 'fake';
    }
    if (force) kind = force;
    G.lastTrick = kind !== 'single';
    if (kind === 'fake') {
      G.stats.fakes++; G.puppyPose = 'throw'; G.puppyT = .5; G.bubble = null;
      addSticker('fake', 300, 500, 1.0); say(pick(LINES_FAKE), 1.3);
      G.nextSpawn = .8; return;
    }
    if (kind === 'x2' || kind === 'x3') {
      var n = kind === 'x3' ? 3 : 2, delay = kind === 'x3' ? .26 : .30, lanes = multiLanes(n), goldAt = rnd() < .4 ? Math.floor(rnd() * n) : -1;
      G.stats[kind]++;
      for (var i = 0; i < n; i++) {
        var k = i === goldAt ? 'gold' : 'gift';
        if (i === 0) spawn(k, lanes[0]); else G.pending.push({ d: i * delay, kind: k, tx: lanes[i] });
      }
      addSticker(kind, 190, 520, 1.1); say(pick(LINES_MULTI), 1.4);
      G.nextSpawn = gap * (1 + .55 * (n - 1));
      if (!G.run && rnd() < .5) G.runIn = Math.max(G.nextSpawn - .55, (n - 1) * delay + .25);
      return;
    }
    spawn(); G.nextSpawn = gap;
    if (e >= SNEAKY_ON && !G.run && rnd() < .55 && gap > 1.0) G.runIn = gap - .6; // finishes just before the next throw
  }

  function iceAt(x) {
    for (var i = 0; i < G.patches.length; i++) { var p = G.patches[i]; if (p.a > .6 && Math.abs(x - p.x) < p.rx * .88) return p; }
    return null;
  }
  function pickIceX(p) {
    var lo = p.rx + 24, hi = W - p.rx - 24, x = lo, tries = 0, ok;
    do {
      x = lo + rnd() * (hi - lo); ok = (Math.abs(x - p.x) >= 120 && Math.abs(x - G.bunnyX) >= p.rx + 40) || tries > 12;
      for (var i = 0; i < G.patches.length; i++) { var o = G.patches[i]; if (o !== p && Math.abs(x - o.x) < p.rx + o.rx + 30) ok = false; }
    } while (!ok && ++tries < 40);
    if (!ok) { var other = null; for (var j = 0; j < G.patches.length; j++) if (G.patches[j] !== p) other = G.patches[j]; x = (other && other.x > 360) ? lo + 10 : hi - 10; }
    p.x = x;
  }
  function updateIce(dt) {
    if (G.elapsed >= ICE_ON) {
      var want = G.elapsed >= ICE2_ON ? 2 : 1;
      while (G.patches.length < want) {
        var big = G.patches.length === 0;
        var p = { rx: big ? 170 : 105, ry: big ? 38 : 28, x: -999, a: 0, state: 'in', timer: ICE_MOVE_EVERY * (big ? 1 : .55) + rnd() * 2 };
        G.patches.push(p); pickIceX(p); G.stats.patchesShown++;
        if (!G.iceHint) { G.iceHint = true; say('Careful, icy snow!', 2.2); }
      }
    }
    for (var i = 0; i < G.patches.length; i++) {
      var q = G.patches[i];
      if (q.state === 'in') { q.a += dt * 1.2; if (q.a >= 1) { q.a = 1; q.state = 'on'; } }
      else if (q.state === 'on') { q.timer -= dt; if (q.timer <= 0) q.state = 'out'; }
      else { q.a -= dt * 1.5; if (q.a <= 0) { q.a = 0; pickIceX(q); q.state = 'in'; q.timer = ICE_MOVE_EVERY + (rnd() - .5) * 2; G.stats.patchMoves++; } }
    }
    if (G.slideCd > 0) G.slideCd -= dt;
  }
  function moveBunny(dt) {
    var play = G.state === 'play', sl = play && G.sleepy;
    var onIce = play && !!iceAt(G.bunnyX);
    if (onIce && !G.onIce) { G.iceV = clamp(G.bunnyVx, -ICE_VMAX, ICE_VMAX); G.gliding = false; }
    if (!onIce && G.onIce) { if (G.gliding) G.targetX = G.bunnyX; G.gliding = false; G.iceV = 0; }
    G.onIce = onIce;
    var x0 = G.bunnyX;
    if (onIce) {
      var k = sl ? .6 : 1, vmax = ICE_VMAX * k, acc = ICE_ACC * k, dx = G.targetX - G.bunnyX;
      if (G.gliding && Math.abs(G.targetX - G.glideT) > 30) G.gliding = false; // player gave new input
      if (!G.gliding) {
        G.iceV += clamp((Math.abs(dx) < 3 ? 0 : (dx > 0 ? vmax : -vmax)) - G.iceV, -acc * dt, acc * dt);
      } else {
        var sg = G.iceV > 0 ? 1 : -1; G.iceV -= sg * G.glideDecel * dt;
        if (G.iceV * sg <= 12) { G.iceV = 0; G.gliding = false; G.targetX = G.bunnyX; }
      }
      G.bunnyX += G.iceV * dt;
      if (!G.gliding) {
        var dx2 = G.targetX - G.bunnyX;
        if (dx * dx2 <= 0 || Math.abs(dx2) < 10) { // reached where the finger is -> no brakes on ice: she slides on
          var v = Math.abs(G.iceV);
          if (v > ICE_TRIG * k) {
            var D = clamp(v * v / (2 * ICE_FRIC), SLIDE_MIN, SLIDE_MAX);
            var remain = (G.targetX - G.bunnyX) * (G.iceV > 0 ? 1 : -1); // slide distance is measured from where she meant to stop
            G.glideDecel = v * v / (2 * Math.max(40, D + remain)); G.gliding = true; G.glideT = G.targetX; G.stats.slides++;
            if (G.slideCd <= 0) { G.slideCd = 1.3; sfx('skid', .9); addSticker('whee', stickerX(G.bunnyX), 830, .9); }
          } else { G.iceV = 0; G.bunnyX = G.targetX; }
        }
      }
      if (G.bunnyX < 70 || G.bunnyX > W - 70) { G.bunnyX = clamp(G.bunnyX, 70, W - 70); G.iceV = 0; G.gliding = false; G.targetX = G.bunnyX; }
      G.bunnyVx = (G.bunnyX - x0) / Math.max(dt, 1e-3);
    } else {
      var dxn = G.targetX - G.bunnyX, max = (sl ? SLEEPY_SPEED : 2400) * dt, step = clamp(dxn * Math.min(1, dt * (sl ? SLEEPY_GAIN : 18)), -max, max);
      G.bunnyX = clamp(G.bunnyX + step, 70, W - 70); G.bunnyVx = step / Math.max(dt, 1e-3);
    }
  }

  function update(dt) {
    G.t += dt;
    // ambient snow
    for (var i = 0; i < G.flakes.length; i++) { var f = G.flakes[i]; f.y += f.v * dt; f.x += Math.sin(G.t * f.w + f.p) * 12 * dt; if (f.y > H + 6) { f.y = -6; f.x = rnd() * W; } }
    if (G.bubble) { G.bubble.t += dt; if (G.bubble.t > G.bubble.life) G.bubble = null; }
    if (G.puppyT > 0) { G.puppyT -= dt; if (G.puppyT <= 0) G.puppyPose = 'hold'; }
    if (G.poseT > 0) { G.poseT -= dt; if (G.poseT <= 0) G.bunnyPose = 'idle'; }
    // bunny follows target
    moveBunny(dt);
    if (G.state === 'play') {
      G.elapsed += dt;
      updateEnergy(dt); updatePuppy(dt); updateIce(dt);
      if (!G.ending && G.autoSpawn !== false) { G.nextSpawn -= dt; if (G.nextSpawn <= 0) throwEvent(); }
      else if (G.ending) { G.endT += dt; if (G.endT > 1.0 && !G.items.some(function (i) { return !i.done; }) || G.endT > 2.2) endGame(); }
      for (var k = 0; k < G.items.length; k++) {
        var it = G.items[k];
        it.t += dt; it.rot += it.spin * dt; itemPos(it);
        if (!it.done) {
          if (it.y >= CATCH_Y && it.y <= CATCH_Y + CATCH_WINDOW) {
            if (Math.abs(it.x - G.bunnyX) <= CATCH_TOL) onCatch(it);
          } else if (it.y > CATCH_Y + CATCH_WINDOW) {
            if (it.kind === 'coffee' || it.y >= GROUND_Y) onMiss(it);
          }
        } else if (!it.caught) { it.fade -= dt * 2.2; }
      }
      G.items = G.items.filter(function (i) { return !(i.done && (i.caught || i.fade <= 0)); });
    } else if (G.state === 'over') { G.overT += dt; }
    // effects
    for (var s = G.stickers.length - 1; s >= 0; s--) { G.stickers[s].t += dt; if (G.stickers[s].t > G.stickers[s].life) G.stickers.splice(s, 1); }
    for (var q = G.floats.length - 1; q >= 0; q--) { G.floats[q].t += dt; if (G.floats[q].t > G.floats[q].life) G.floats.splice(q, 1); }
    for (var p = G.sparks.length - 1; p >= 0; p--) { var sp = G.sparks[p]; sp.t += dt; sp.vy += 700 * dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; if (sp.t > sp.life) G.sparks.splice(p, 1); }
  }

  // ---------- render ----------
  var hudLayer = null;
  function drawBubble(x, y, text, tailX, maxRight) {
    ctx.save();
    ctx.font = fontStr('Baloo 2', 34, 800);
    var tw = ctx.measureText(text).width, w = tw + 54, h = 66;
    var bx = Math.max(14, clamp(x - w / 2, 14, Math.min(W - w - 14, (maxRight || W) - w))), by = y;
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 5;
    rrect(ctx, bx, by, w, h, 24); ctx.fillStyle = '#fff6e1'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = '#96121a'; ctx.stroke();
    // tail
    var tx = clamp(tailX, bx + 30, bx + w - 30);
    ctx.beginPath(); ctx.moveTo(tx - 14, by + h - 2); ctx.lineTo(tx + 14, by + h - 2); ctx.lineTo(tx + clamp(tailX - tx, -34, 34), by + h + 24); ctx.closePath();
    ctx.fillStyle = '#fff6e1'; ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - 12, by + h - 3); ctx.lineTo(tx + 12, by + h - 3); ctx.strokeStyle = '#fff6e1'; ctx.lineWidth = 7; ctx.stroke();
    ctx.fillStyle = '#96121a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + w / 2, by + h / 2 + 2);
    ctx.restore();
  }
  function drawBubbleAuto() {
    if (!G.bubble) return;
    var b = G.bubble, k = clamp(b.t / .18, 0, 1), out = clamp((b.life - b.t) / .2, 0, 1);
    ctx.save(); ctx.globalAlpha = Math.min(k, out);
    var py = 270 - (1 - easeOutBack(k)) * -10;
    drawBubble(310, py, b.text, G.puppyX - 56, G.puppyX - 78);
    ctx.restore();
  }
  function drawScene(dt) {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.drawImage(bgImg, 0, 0, W, H);
    // snow
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (var i = 0; i < G.flakes.length; i++) { var f = G.flakes[i]; ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    // puppy on roof
    for (var q = 0; q < G.trail.length; q++) { var tr = G.trail[q]; drawSprite('puppy_hold', tr.x, PUPPY_Y + 3, { alpha: .38 * (1 - tr.t / .28) }); }
    var running = !!G.run, bob = running ? -Math.abs(Math.sin(G.t * 16)) * 7 : Math.sin(G.t * 3) * 2;
    var lean = running ? (G.run.x1 > G.run.x0 ? .09 : -.09) : 0;
    drawSprite(G.puppyPose === 'throw' && !running ? 'puppy_throw' : 'puppy_hold', G.puppyX, PUPPY_Y + bob + 3, { sy: 1 + Math.sin(G.t * 3) * .006, rot: lean });
  }
  var iceCache = {};
  function iceSprite(rx, ry) {
    var key = rx + 'x' + ry; if (iceCache[key]) return iceCache[key];
    var w = rx * 2 + 30, h = ry * 2 + 30, cv = mk(w * S, h * S), c = cv.getContext('2d'); c.scale(S, S);
    var cx = w / 2, cy = h / 2 - 3;
    c.fillStyle = 'rgba(70,95,150,.35)'; c.beginPath(); c.ellipse(cx, cy + 6, rx, ry, 0, 0, 6.283); c.fill();
    c.fillStyle = 'rgba(176,224,250,.86)'; c.strokeStyle = 'rgba(244,253,255,.98)'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 6.283); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineCap = 'round'; c.lineWidth = 6;
    c.beginPath(); c.ellipse(cx, cy, rx * .72, ry * .62, 0, 3.4, 4.35); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(cx + rx * .26, cy - ry * .35); c.lineTo(cx + rx * .55, cy - ry * .05); c.stroke();
    return (iceCache[key] = { cv: cv, w: w, h: h });
  }
  function drawIce() {
    for (var i = 0; i < G.patches.length; i++) {
      var p = G.patches[i]; if (p.a <= 0) continue;
      var sp = iceSprite(p.rx, p.ry); ctx.globalAlpha = p.a; ctx.drawImage(sp.cv, p.x - sp.w / 2, ICE_Y - sp.h / 2, sp.w, sp.h);
    }
    ctx.globalAlpha = 1;
  }
  function drawItems() {
    for (var i = 0; i < G.items.length; i++) {
      var it = G.items[i];
      if (it.caught) continue;
      var a = it.done ? Math.max(0, it.fade) : 1;
      drawCenter(it.sprite, it.x, it.y, { rot: it.kind === 'coffee' ? Math.sin(it.t * 4) * .12 : it.rot * .5, alpha: a });
    }
  }
  function drawBunny() {
    var pose = G.bunnyPose, sliding = G.onIce && Math.abs(G.iceV) > 200, sleepy = G.sleepy && G.state === 'play';
    var name = pose === 'sip' ? 'bunny_sip' : sleepy ? 'bunny_sleepy' : (pose === 'catch' || sliding) ? 'bunny_catch' : 'bunny_idle';
    var lean = clamp(G.bunnyVx / 2600, -1, 1) * 0.05;
    if (sliding) lean = clamp(G.iceV / ICE_VMAX, -1, 1) * .17;
    if (sleepy && pose !== 'sip') lean += Math.sin(G.t * 1.7) * .018;
    if (sliding) { // skid lines trailing behind her
      var dir = G.iceV > 0 ? 1 : -1, len = 40 + Math.abs(G.iceV) * .13;
      ctx.save(); ctx.strokeStyle = 'rgba(52,112,190,.92)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (var li = 0; li < 3; li++) { var ly = ICE_Y - 18 + li * 18, off = li * 14; ctx.globalAlpha = .9 - li * .15; ctx.beginPath(); ctx.moveTo(G.bunnyX - dir * (40 + off), ly); ctx.lineTo(G.bunnyX - dir * (40 + off + len), ly); ctx.stroke(); }
      ctx.restore();
    }
    var sq = pose === 'catch' ? 1 + Math.sin((1 - G.poseT / .3) * Math.PI) * .06 : 1;
    // soft shadow
    ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#1a1840'; ctx.beginPath(); ctx.ellipse(G.bunnyX, BUNNY_Y + 4, 74, 13, 0, 0, 6.283); ctx.fill(); ctx.restore();
    drawSprite(name, G.bunnyX, BUNNY_Y, { rot: lean, sy: sq, sx: 2 - sq > 1.04 ? 1.04 : 1 });
    if (sleepy && pose !== 'sip') { // floating zZz
      for (var zi = 0; zi < 3; zi++) {
        var ph = (G.t * .7 + zi * .33) % 1; ctx.save(); ctx.globalAlpha = Math.sin(Math.PI * ph) * .95;
        outlineText(ctx, 'Z', G.bunnyX + 66 + zi * 24 + ph * 10, BUNNY_Y - 300 - zi * 30 - ph * 44, 'Bangers', 30 + zi * 12, '#c8e1ff', '#28286e', 6); ctx.restore();
      }
    }
    if (pose === 'sip') { // steam wisps
      for (var i = 0; i < 3; i++) {
        var ph = (G.t * 1.2 + i * .33) % 1; ctx.save(); ctx.globalAlpha = (1 - ph) * .6; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        var sx = G.bunnyX - 38 + i * 8, sy = BUNNY_Y - 300 - ph * 60; ctx.beginPath(); ctx.moveTo(sx, sy + 30); ctx.bezierCurveTo(sx - 12, sy + 15, sx + 12, sy + 5, sx, sy - 14); ctx.stroke(); ctx.restore();
      }
    }
  }
  function drawEffects() {
    for (var i = 0; i < G.sparks.length; i++) { var p = G.sparks[i]; ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.col; star(ctx, p.x, p.y, p.r * (1 - p.t / p.life * .5)); }
    ctx.globalAlpha = 1;
    for (var s = 0; s < G.stickers.length; s++) {
      var st = G.stickers[s], k = clamp(st.t / .16, 0, 1), sc = easeOutBack(k) * (st.t > st.life - .18 ? clamp((st.life - st.t) / .18, 0, 1) : 1);
      var spr = ST[st.kind](); ctx.save(); ctx.translate(st.x, st.y - st.t * 26); ctx.rotate(st.rot + (1 - k) * .4); ctx.scale(sc, sc);
      ctx.drawImage(spr.cv, -spr.w / 2, -spr.h / 2, spr.w, spr.h); ctx.restore();
    }
    for (var q = 0; q < G.floats.length; q++) {
      var f = G.floats[q], u = f.t / f.life; ctx.save(); ctx.globalAlpha = 1 - u * u; outlineText(ctx, f.text, f.x, f.y - u * 90, 'Luckiest Guy', 44, f.col, '#3a1010', 8); ctx.restore();
    }
  }
  function star(c, x, y, r) {
    c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, rr = i % 2 ? r * .45 : r * 1.4; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill();
  }
  function drawGiftIcon(x, y, size, grey, cross) {
    var s = size, c = ctx; c.save(); c.translate(x, y);
    var body = grey ? '#7c7c88' : '#dc2832', rib = grey ? '#aaaab0' : '#ffd23c';
    c.lineWidth = 3; c.strokeStyle = '#2a1414';
    c.fillStyle = body; c.fillRect(s * .1, s * .38, s * .8, s * .58); c.strokeRect(s * .1, s * .38, s * .8, s * .58);
    c.fillRect(s * .04, s * .26, s * .92, s * .18); c.strokeRect(s * .04, s * .26, s * .92, s * .18);
    c.fillStyle = rib; c.fillRect(s * .44, s * .26, s * .12, s * .7);
    c.beginPath(); c.ellipse(s * .36, s * .16, s * .15, s * .1, -.4, 0, 6.283); c.ellipse(s * .64, s * .16, s * .15, s * .1, .4, 0, 6.283); c.fill(); c.stroke();
    if (cross) { c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#ff3b3b'; c.beginPath(); c.moveTo(s * .0, s * .0); c.lineTo(s * 1.0, s * 1.0); c.moveTo(s * 1.0, s * 0); c.lineTo(s * 0, s * 1.0); c.stroke(); }
    c.restore();
  }
  var energyLayer = null, energyLabel = null;
  function drawCupIcon(c, x, y, h) {
    var w = h * .72, top = y + h * .22, ch = h - h * .22;
    c.save(); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#2a1414';
    c.fillStyle = '#f5ebd7'; c.beginPath(); c.moveTo(x, top + ch * .18); c.lineTo(x + w, top + ch * .18); c.lineTo(x + w * .88, top + ch); c.lineTo(x + w * .12, top + ch); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#965f32'; c.beginPath(); c.moveTo(x + w * .05, top + ch * .45); c.lineTo(x + w * .95, top + ch * .45); c.lineTo(x + w * .91, top + ch * .72); c.lineTo(x + w * .09, top + ch * .72); c.closePath(); c.fill();
    rrect(c, x - w * .08, top, w * 1.16, ch * .2, ch * .06); c.fillStyle = '#3c2823'; c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3.5; c.lineCap = 'round';
    [x + w * .3, x + w * .68].forEach(function (sx, i) { c.beginPath(); for (var s = 0; s <= 12; s++) { var u = s / 12; var px = sx + Math.sin(u * 6.28 + i) * w * .1, py = y + h * .2 * (1 - u); if (s) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); });
    c.restore();
  }
  function buildEnergyLayer() {
    var cv = mk(420 * S, 80 * S), c = cv.getContext('2d'); c.scale(S, S);
    drawCupIcon(c, 50, 6, 60);
    pill(c, 100, 16, 390, 60, 'rgba(24,20,56,.82)', 'rgba(255,255,255,.8)', 4);
    energyLayer = cv;
    var lc = mk(130 * S, 40 * S), l = lc.getContext('2d'); l.scale(S, S);
    outlineText(l, 'ENERGY', 65, 20, 'Baloo 2', 22, '#fff6e1', '#241438', 4, 800);
    energyLabel = lc;
  }
  function drawEnergy() {
    if (!G.energyOn) return;
    if (!energyLayer) buildEnergyLayer();
    var low = G.energy < SLEEPY_BELOW || G.sleepy;
    ctx.save(); ctx.globalAlpha = G.energyA;
    ctx.drawImage(energyLayer, 0, 100, 420, 80);
    var bx0 = 106, bx1 = 384, by0 = 122, by1 = 154;
    if (G.energy > .01) {
      var fw = Math.max(by1 - by0, (bx1 - bx0) * G.energy);
      var pulse = low ? .75 + Math.sin(G.t * 9) * .25 : 1;
      ctx.globalAlpha = G.energyA * pulse;
      rrect(ctx, bx0, by0, fw, by1 - by0, (by1 - by0) / 2); ctx.fillStyle = low ? '#e23c3c' : '#e88e3e'; ctx.fill();
      ctx.globalAlpha = G.energyA * .35 * pulse; rrect(ctx, bx0 + 6, by0 + 4, Math.max(4, fw - 12), 7, 3.5); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.globalAlpha = G.energyA;
    }
    ctx.drawImage(energyLabel, bx1 - 58 - 65, 138 - 20, 130, 40);
    ctx.restore();
  }
  function drawHud() {
    ctx.drawImage(hudLayer, 0, 0, W, 130);
    drawEnergy();
    outlineText(ctx, String(G.score), 137, 78, 'Luckiest Guy', 36, '#fff6e1', '#241438', 5);
    outlineText(ctx, String(Math.max(G.best, G.score)), 583, 78, 'Luckiest Guy', 36, '#fff6e1', '#241438', 5);
    for (var i = 0; i < MAX_MISSES; i++) drawGiftIcon(286 + i * 52, 58, 40, i < G.misses, i < G.misses);
    drawMusicBtn();
  }
  var MUSIC_BTN = { x: 666, y: 164, r: 30 };
  function drawMusicBtn() {
    var m = MUSIC_BTN, c = ctx; c.save();
    c.beginPath(); c.arc(m.x, m.y, m.r, 0, 6.283); c.fillStyle = 'rgba(24,20,56,.82)'; c.fill(); c.lineWidth = 4; c.strokeStyle = G.musicOn ? '#ffd23c' : '#9a9aa8'; c.stroke();
    // music note
    c.fillStyle = G.musicOn ? '#ffd23c' : '#9a9aa8'; c.strokeStyle = c.fillStyle; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.ellipse(m.x - 6, m.y + 9, 7, 5.5, -.4, 0, 6.283); c.fill();
    c.beginPath(); c.moveTo(m.x + .5, m.y + 8); c.lineTo(m.x + .5, m.y - 12); c.lineTo(m.x + 11, m.y - 7); c.stroke();
    if (!G.musicOn) { c.lineWidth = 5; c.strokeStyle = '#ff5a5a'; c.beginPath(); c.moveTo(m.x - 18, m.y - 18); c.lineTo(m.x + 18, m.y + 18); c.stroke(); }
    c.restore();
  }
  function button(label, cx, cy, w, h, px) {
    var x = cx - w / 2, y = cy - h / 2, c = ctx;
    c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 10;
    pill(c, x, y + 6, x + w, y + h + 6, '#78101a'); c.restore();
    pill(c, x, y, x + w, y + h, '#d6202a', '#fff6e1', 6);
    c.save(); pill(c, x + 20, y + 10, x + w - 20, y + h * .44, 'rgba(255,255,255,.22)'); c.restore();
    outlineText(c, label, cx, cy - 2, 'Luckiest Guy', px, '#fff6e1', '#6e0a12', 7);
    return { x: x, y: y, w: w, h: h };
  }

  function drawTitle() {
    var t = G.t;
    var a = gradText('PRESENT', 134, '#ff6e64', '#c8121e', '#fff6e1', 12); ctx.drawImage(a.cv, 360 - a.w / 2, 98 - a.h / 2 + Math.sin(t * 2) * 3, a.w, a.h);
    var b = gradText('CATCH', 152, '#ffeb8c', '#f0a51e', '#96121a', 12); ctx.drawImage(b.cv, 360 - b.w / 2, 222 - b.h / 2 + Math.sin(t * 2 + 1) * 3, b.w, b.h);
    // ribbon
    ctx.save(); ctx.fillStyle = '#146432';
    ctx.beginPath(); ctx.moveTo(8, 334); ctx.lineTo(54, 334); ctx.lineTo(54, 390); ctx.lineTo(8, 390); ctx.lineTo(28, 362); ctx.fill();
    ctx.beginPath(); ctx.moveTo(414, 334); ctx.lineTo(374, 334); ctx.lineTo(374, 390); ctx.lineTo(414, 390); ctx.lineTo(394, 362); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 5;
    rrect(ctx, 34, 322, 360, 54, 14); ctx.fillStyle = '#228c46'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 5; ctx.strokeStyle = '#fff6e1'; ctx.stroke(); ctx.restore();
    outlineText(ctx, "BUNNY & PUPPY'S XMAS GAME", 214, 349, 'Baloo 2', 25, '#fff6e1', null, 0, 800);
    // characters
    drawSprite('puppy_hold', PUPPY_X, PUPPY_Y + Math.sin(t * 3) * 2 + 3);
    drawSprite('bunny_idle', 150, 1180 + Math.sin(t * 2.4) * 3);
    drawCenter('gift_red', 262, 1198, { k: .8, rot: -.12 }); drawCenter('gift_gold', 214, 1222, { k: .62, rot: .1 });
    G.playBtn = button('PLAY', 470, 1170, 320, 104, 70);
    outlineText(ctx, 'Drag or tap to move Bunny', 360, 1100, 'Baloo 2', 28, '#fff6e1', '#14102e', 6, 800);
    if (G.best > 0) outlineText(ctx, 'BEST ' + G.best, 214, 428, 'Luckiest Guy', 40, '#ffd23c', '#241438', 7);
    ctx.save(); ctx.globalAlpha = .55; outlineText(ctx, 'v' + VERSION, 360, 1262, 'Baloo 2', 20, '#fff6e1', '#14102e', 4, 800); ctx.restore();
    drawMusicBtn();
  }

  function drawOver() {
    ctx.save(); ctx.fillStyle = 'rgba(8,8,32,.42)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    var k = easeOutBack(clamp(G.overT / .45, 0, 1));
    // puppy waves from roof (already in scene). Card:
    ctx.save(); ctx.translate(360, 640); ctx.scale(k, k); ctx.translate(-360, -640);
    var cx = 38, cy = 430, cw = 644, ch = 400;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 14; rrect(ctx, cx, cy, cw, ch, 44); ctx.fillStyle = '#fbe9c8'; ctx.fill(); ctx.restore();
    // candy stripe border
    ctx.save(); rrect(ctx, cx + 8, cy + 8, cw - 16, ch - 16, 38); ctx.lineWidth = 14; ctx.strokeStyle = '#d6202a'; ctx.stroke();
    ctx.setLineDash([26, 26]); ctx.strokeStyle = '#fff6e1'; ctx.stroke(); ctx.setLineDash([26, 26]); ctx.lineDashOffset = -13; ctx.lineWidth = 14; ctx.strokeStyle = '#1f8a45'; ctx.stroke(); ctx.restore();
    // holly + gold present on top
    drawCenter('gift_gold', 360, cy - 12, { k: .62 });
    var go = gradText('GAME OVER', 72, '#f04646', '#be121c', '#78101a', 3);
    ctx.drawImage(go.cv, 360 - go.w / 2, cy + 86 - go.h / 2, go.w, go.h);
    var lab = '#6e4628', val = '#3c1e14';
    outlineText(ctx, 'SCORE', 162, cy + 168, 'Baloo 2', 28, lab, null, 0, 800); outlineText(ctx, String(G.score), 162, cy + 214, 'Luckiest Guy', 54, val, null, 0);
    outlineText(ctx, 'BEST', 558, cy + 168, 'Baloo 2', 28, lab, null, 0, 800); outlineText(ctx, String(G.best), 558, cy + 214, 'Luckiest Guy', 54, val, null, 0);
    drawCenter('gift_red', 118, cy + 292, { k: .34 }); outlineText(ctx, String(G.caught), 182, cy + 292, 'Luckiest Guy', 40, val, null, 0);
    outlineText(ctx, 'CAUGHT', 150, cy + 334, 'Baloo 2', 26, lab, null, 0, 800);
    drawCenter('coffee', 498, cy + 290, { k: .42 }); outlineText(ctx, String(G.sips), 556, cy + 292, 'Luckiest Guy', 40, val, null, 0);
    outlineText(ctx, 'SIPS', 540, cy + 334, 'Baloo 2', 26, lab, null, 0, 800);
    ctx.restore();
    // bunny in front, centred
    drawSprite('bunny_catch', 360, 1138 + Math.sin(G.t * 2.4) * 3, { });
    if (G.newBest && G.score > 0) {
      var ns = sticker(['NEW', 'BEST!'], [56, 56], 98, 80, { n: 12 }); var pulse = 1 + Math.sin(G.t * 6) * .04;
      ctx.save(); ctx.translate(618, 850); ctx.rotate(.22); ctx.scale(pulse, pulse); ctx.drawImage(ns.cv, -ns.w / 2, -ns.h / 2, ns.w, ns.h); ctx.restore();
    }
    G.againBtn = button('PLAY AGAIN', 360, 1196, 380, 104, 56);
    G.againBtn.ready = G.overT > .35;
    drawMusicBtn();
  }

  function render() {
    drawScene();
    if (G.state === 'title') { drawBunnyTitleSkip(); drawTitle(); }
    else {
      drawIce(); drawItems();
      if (G.state === 'play') { drawBunny(); drawEffects(); drawBubbleAuto(); drawHud(); }
      else if (G.state === 'over') { drawEffects(); drawOver(); drawBubbleAuto(); }
    }
  }
  function drawBunnyTitleSkip() { }

  // ---------- input ----------
  function toLogical(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
  }
  function hit(btn, p, pad) { pad = pad || 0; return btn && p.x >= btn.x - pad && p.x <= btn.x + btn.w + pad && p.y >= btn.y - pad && p.y <= btn.y + btn.h + pad; }
  var dragging = false;
  function onDown(ev) {
    ev.preventDefault();
    audioStart();
    var p = toLogical(ev);
    // music toggle
    if (G.state !== 'boot' && Math.hypot(p.x - MUSIC_BTN.x, p.y - MUSIC_BTN.y) < MUSIC_BTN.r + 14 && (G.state !== 'title' || true)) { setMusic(!G.musicOn); return; }
    if (G.state === 'title') { if (hit(G.playBtn, p, 14)) { sfx('bells', .7); startPlay(); } return; }
    if (G.state === 'over') { if (G.againBtn && G.againBtn.ready && hit(G.againBtn, p, 14)) { sfx('bells', .7); startPlay(); } return; }
    if (G.state === 'play') { dragging = true; G.targetX = clamp(p.x, 70, W - 70); try { canvas.setPointerCapture(ev.pointerId); } catch (e) { } }
  }
  function onMove(ev) { if (!dragging) return; ev.preventDefault(); var p = toLogical(ev); G.targetX = clamp(p.x, 70, W - 70); }
  function onUp(ev) { dragging = false; }
  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
  ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach(function (n) {
    document.addEventListener(n, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });
  window.addEventListener('keydown', function (e) { // desktop testing
    if (G.state === 'play') { if (e.key === 'ArrowLeft') G.targetX = clamp(G.targetX - 120, 70, W - 70); if (e.key === 'ArrowRight') G.targetX = clamp(G.targetX + 120, 70, W - 70); }
    else if (e.key === 'Enter' || e.key === ' ') { audioStart(); startPlay(); }
  });

  // ---------- main loop ----------
  var last = 0, acc = 0, fpsT = 0, fpsN = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts; var raw = (ts - last) / 1000; last = ts;
    var dt = Math.min(raw, 0.05);
    G.lastRealDt = raw; if (raw > G.worst) G.worst = raw; G.frames++;
    fpsT += raw; fpsN++; if (fpsT >= 0.5) { G.fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }
    if (G.state === 'boot') return;
    var c0 = performance.now();
    update(dt);
    render();
    var c1 = performance.now() - c0; G.cpuAvg = G.cpuAvg ? G.cpuAvg * .95 + c1 * .05 : c1; if (c1 > G.cpuMax) G.cpuMax = c1;
  }

  // ---------- boot ----------
  function init() {
    for (var i = 0; i < 46; i++) G.flakes.push({ x: rnd() * W, y: rnd() * H, v: 30 + rnd() * 60, r: 1.5 + rnd() * 2.6, a: .35 + rnd() * .5, w: 1 + rnd() * 2, p: rnd() * 6 });
    hudLayer = buildHudLayer();
    // pre-warm caches so no frame hitches later
    ST.catch(); ST.ding(); ST.sip(); ST.oops(); ST.sleepy(); ST.whee(); ST.fake(); ST.x2(); ST.x3();
    iceSprite(170, 38); iceSprite(105, 28); buildEnergyLayer();
    gradText('PRESENT', 134, '#ff6e64', '#c8121e', '#fff6e1', 12); gradText('CATCH', 152, '#ffeb8c', '#f0a51e', '#96121a', 12); gradText('GAME OVER', 72, '#f04646', '#be121c', '#78101a', 3);
    sticker(['NEW', 'BEST!'], [56, 56], 98, 80, { n: 12 });
    G.state = 'title';
    var boot = document.getElementById('boot'); if (boot) { boot.style.opacity = 0; setTimeout(function () { boot.remove(); }, 400); }
    requestAnimationFrame(frame);
  }
  var names = Object.keys(SPR);
  Promise.all([
    loadImg('img/bg.jpg')
  ].concat(names.map(function (n) { return loadImg('img/' + n + '.png'); })).concat([
    document.fonts.load('40px "Luckiest Guy"'), document.fonts.load('800 30px "Baloo 2"'), document.fonts.load('40px "Bangers"')
  ])).then(function (res) {
    bgImg = res[0];
    names.forEach(function (n, i) { prepSprite(n, res[i + 1]); });
    init();
  }).catch(function (e) {
    console.error('load error', e);
    var boot = document.getElementById('boot'); if (boot) boot.textContent = 'Could not load the game. Please reload.';
  });

  // test/debug hooks (read-only state + a few controls)
  window.__pc = {
    G: G, spawn: spawn, startPlay: startPlay, throwEvent: throwEvent, startRun: startRun,
    info: function () { return { state: G.state, score: G.score, best: G.best, caught: G.caught, sips: G.sips, misses: G.misses, fps: G.fps, cpuAvg: G.cpuAvg, cpuMax: G.cpuMax, worst: G.worst, frames: G.frames, bunnyX: G.bunnyX, version: VERSION, elapsed: G.elapsed, energy: G.energy, energyOn: G.energyOn, sleepy: G.sleepy, onIce: G.onIce, iceV: G.iceV, gliding: G.gliding, puppyX: G.puppyX, running: !!G.run, pending: G.pending.length, stats: G.stats, patches: G.patches.map(function (p) { return { x: Math.round(p.x), a: +p.a.toFixed(2), s: p.state }; }), items: G.items.map(function (i) { return { k: i.kind, x: i.x, y: i.y, done: i.done }; }), music: G.musicOn, audio: !!AU.ctx, bufs: Object.keys(AU.buf), musicPlaying: !!AU.music }; }
  };
})();
