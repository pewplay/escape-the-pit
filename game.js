/* Escape the Pit — original PewPlay game.
   Wren, a little explorer with a headlamp, climbs nine depths out of a pit.
   Turn-based: every step Wren takes, each ember serpent slithers one square
   towards her along the shortest path. Graphics and sounds are all code. */
(function () {
  'use strict';

  var W = 9, H = 7;
  var DIRS = [[0, -1], [-1, 0], [1, 0], [0, 1]]; // serpent tie-break order: up, left, right, down

  /* Nine original depths, Depth 9 (bottom) to Depth 1 (near the surface).
     # rock · P Wren · E ladder · G gem. Serpents listed head-first.
     par = shortest possible solution in moves (verified by exhaustive search). */
  var LEVELS = [
    { par: 14, rows: [
      '.........',
      '....#....',
      'P...#...E',
      '....#....',
      '....#..G.',
      '.........',
      '.........'],
      serpents: [[[6,0],[7,0],[8,0]]] },
    { par: 14, rows: [
      '.........',
      '..#...#..',
      '..#.#.#..',
      'P....#..E',
      '..#.#.#..',
      '..#...#G.',
      '.........'],
      serpents: [[[6,6],[7,6],[8,6],[8,5]]] },
    { par: 22, rows: [
      '....#....',
      '....#..G.',
      'P.......E',
      '....#....',
      '....#....',
      '.G..#....',
      '....#....'],
      serpents: [[[6,0],[7,0],[8,0]], [[6,6],[7,6],[8,6]]] },
    { par: 17, rows: [
      '..#......',
      '..#.###..',
      'P.#...#..',
      '..#.#.#.E',
      '....#.#..',
      '.G....#..',
      '..####...'],
      serpents: [[[8,6],[8,5],[7,5],[6,5]], [[0,0],[1,0],[2,0]]] },
    { par: 12, rows: [
      '....#....',
      '.##...##.',
      '.........',
      'P......GE',
      '.........',
      '.##...##.',
      '....#....'],
      serpents: [[[6,0],[7,0],[8,0],[8,1]], [[6,6],[7,6],[8,6],[8,5]]] },
    { par: 25, rows: [
      '..#...#..',
      '..#.#.#..',
      '....#....',
      'P.#...#.E',
      '....#....',
      '..#.#.#G.',
      '..#...#..'],
      serpents: [[[5,0],[6,0],[7,0],[8,0]], [[5,6],[6,6],[7,6],[8,6]]] },
    { par: 20, rows: [
      '....#....',
      '.#..#..#.',
      '.#.....#.',
      'P..###..E',
      '.#.....#.',
      '.#..#..#G',
      '....#....'],
      serpents: [[[6,0],[7,0],[8,0],[8,1]], [[6,6],[7,6],[8,6],[8,5]]] },
    { par: 15, rows: [
      '..#...#..',
      '....#....',
      '.##.#.##.',
      'P.......E',
      '.##.#.##G',
      '....#....',
      '..#...#..'],
      serpents: [[[5,1],[6,1],[7,1],[8,1],[8,0]], [[5,5],[6,5],[7,5],[8,5],[8,6]]] },
    { par: 32, rows: [
      '....#....',
      '..#.#.#..',
      '....#....',
      'P.#...#.E',
      '....#....',
      '..#.#.#G.',
      '....#....'],
      serpents: [[[8,0],[7,0],[6,0],[5,0]], [[8,6],[7,6],[6,6],[5,6]], [[4,3],[4,2],[4,1]]] }
  ];

  var MODES = {
    gentle:  { label: 'Gentle',  mult: 1,   undo: Infinity, throwBack: 0 },
    classic: { label: 'Classic', mult: 1,   undo: 3,        throwBack: 1 },
    deep:    { label: 'Deep',    mult: 1.5, undo: 0,        throwBack: 2 }
  };

  function parseLevel(idx) {
    var L = LEVELS[idx], rocks = {}, gems = [], start = null, exit = null;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = L.rows[y][x];
      if (c === '#') rocks[x + ',' + y] = true;
      else if (c === 'P') start = [x, y];
      else if (c === 'E') exit = [x, y];
      else if (c === 'G') gems.push([x, y]);
    }
    return { rocks: rocks, gems: gems, start: start, exit: exit, par: L.par,
             serpents: L.serpents.map(function (s) { return s.map(function (p) { return [p[0], p[1]]; }); }) };
  }

  /* One serpent step: BFS shortest path head -> player. Obstacles are rocks,
     the ladder and every segment except this serpent's own tail (it vacates).
     No path: the serpent stays coiled. Returns {body, caught}. */
  function serpentStep(level, bodies, i, player) {
    var body = bodies[i], head = body[0];
    var blocked = {};
    var k;
    for (k in level.rocks) blocked[k] = true;
    blocked[level.exit[0] + ',' + level.exit[1]] = true;
    bodies.forEach(function (b, j) {
      var lim = (j === i) ? b.length - 1 : b.length;
      for (var s = 0; s < lim; s++) blocked[b[s][0] + ',' + b[s][1]] = true;
    });
    delete blocked[head[0] + ',' + head[1]];
    var prev = {}, queue = [head];
    prev[head[0] + ',' + head[1]] = null;
    while (queue.length) {
      var cur = queue.shift();
      if (cur[0] === player[0] && cur[1] === player[1]) break;
      for (var d = 0; d < 4; d++) {
        var nx = cur[0] + DIRS[d][0], ny = cur[1] + DIRS[d][1], key = nx + ',' + ny;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || key in prev) continue;
        if (blocked[key] && !(nx === player[0] && ny === player[1])) continue;
        prev[key] = cur; queue.push([nx, ny]);
      }
    }
    var pk = player[0] + ',' + player[1];
    if (!(pk in prev)) return { body: body, caught: false };
    var step = player;
    while (prev[step[0] + ',' + step[1]] !== head) step = prev[step[0] + ',' + step[1]];
    var nb = [step].concat(body.slice(0, body.length - 1));
    return { body: nb, caught: step[0] === player[0] && step[1] === player[1] };
  }

  /* Pure turn simulation, shared by the game and the headless tests.
     state: {player:[x,y], bodies:[[[x,y],...],...]}; dir: [dx,dy] or [0,0] wait.
     Bumping a rock or the pit wall spends the turn in place. */
  function simulate(level, state, dir) {
    var np = [state.player[0] + dir[0], state.player[1] + dir[1]];
    var bumped = false;
    if (np[0] < 0 || np[1] < 0 || np[0] >= W || np[1] >= H || level.rocks[np[0] + ',' + np[1]]) {
      np = state.player; bumped = true;
    }
    if (np[0] === level.exit[0] && np[1] === level.exit[1])
      return { player: np, bodies: state.bodies, result: 'clear', bumped: bumped };
    var i, s;
    for (i = 0; i < state.bodies.length; i++)
      for (s = 0; s < state.bodies[i].length; s++)
        if (state.bodies[i][s][0] === np[0] && state.bodies[i][s][1] === np[1])
          return { player: np, bodies: state.bodies, result: 'caught', bumped: bumped };
    var bodies = state.bodies.map(function (b) { return b.slice(); });
    for (i = 0; i < bodies.length; i++) {
      var r = serpentStep(level, bodies, i, np);
      bodies[i] = r.body;
      if (r.caught) return { player: np, bodies: bodies, result: 'caught', bumped: bumped };
    }
    return { player: np, bodies: bodies, result: 'move', bumped: bumped };
  }

  /* Cells a serpent head could strike on the next turn (danger crosses). */
  function dangerCells(level, bodies, player) {
    var out = {}, blocked = {}, k;
    for (k in level.rocks) blocked[k] = true;
    blocked[level.exit[0] + ',' + level.exit[1]] = true;
    bodies.forEach(function (b) { b.forEach(function (s) { blocked[s[0] + ',' + s[1]] = true; }); });
    bodies.forEach(function (b) {
      var head = b[0];
      DIRS.forEach(function (d) {
        var nx = head[0] + d[0], ny = head[1] + d[1], key = nx + ',' + ny;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
        if (blocked[key] && !(nx === player[0] && ny === player[1])) return;
        out[key] = [nx, ny];
      });
    });
    return Object.keys(out).map(function (key) { return out[key]; });
  }

  /* ---------------- storage ---------------- */
  var PREFIX = 'escape-the-pit:';
  function load(key, fallback) {
    try { var v = localStorage.getItem(PREFIX + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  /* ---------------- dom ---------------- */
  function $(id) { return document.getElementById(id); }
  var canvas = $('game'), ctx = canvas.getContext('2d');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var mode = load('mode', 'classic');
  if (!MODES[mode]) mode = 'classic';
  var muted = load('muted', false);
  var showDanger = load('danger', true);
  var best = load('best', {});
  var progress = load('progress', null);

  var playing = false, paused = false, busy = false, over = false;
  var depthIdx = 0, level = null, player = [0, 0], bodies = [], gemsLeft = [];
  var score = 0, scoreAtDepthStart = 0, moves = 0, totalMoves = 0, gemsGot = 0, caughtCount = 0;
  var undoLeft = 0, history = [];
  var anim = null; // {from:{player,bodies}, to:{player,bodies}, t0, dur, done}
  var facing = 1;

  /* ---------------- sound (WebAudio, all code) ---------------- */
  var audioCtx = null;
  function beep(freq, dur, type, vol, slideTo) {
    if (muted) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var t = audioCtx.currentTime;
      var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch (e) { /* no audio */ }
  }
  function sfx(name) {
    if (name === 'step') beep(220, 0.07, 'triangle', 0.05);
    else if (name === 'bump') beep(110, 0.1, 'square', 0.05);
    else if (name === 'gem') { beep(880, 0.12, 'sine', 0.1); setTimeout(function () { beep(1320, 0.16, 'sine', 0.09); }, 70); }
    else if (name === 'caught') beep(320, 0.45, 'sawtooth', 0.1, 70);
    else if (name === 'clear') { beep(523, 0.14, 'triangle', 0.1); setTimeout(function () { beep(784, 0.2, 'triangle', 0.1); }, 110); }
    else if (name === 'win') [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, 0.3, 'triangle', 0.11); }, i * 140); });
    else if (name === 'undo') beep(392, 0.1, 'sine', 0.07, 294);
  }

  /* ---------------- ui helpers ---------------- */
  function announce(text) { $('live').textContent = text; }
  var bannerTimer = null;
  function banner(text) {
    var b = $('banner'); b.textContent = text; b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { b.classList.remove('show'); }, 1400);
  }
  function refreshHud() {
    $('hud-mode-name').textContent = MODES[mode].label + (mode === 'deep' ? ' ×1.5' : '');
    $('hud-mode-sub').textContent = 'Depth ' + (9 - depthIdx) + ' of 9' + (level ? ' · par ' + level.par : '');
    $('stat-depth').textContent = String(9 - depthIdx);
    $('stat-score').textContent = String(Math.round(score));
    $('stat-moves').textContent = String(moves);
    $('stat-gems').textContent = String(gemsGot);
    $('undo-count').textContent = undoLeft === Infinity ? '(∞)' : '(' + undoLeft + ')';
    $('btn-undo').disabled = !(history.length && undoLeft > 0);
    $('btn-danger').setAttribute('aria-pressed', showDanger ? 'true' : 'false');
  }
  function refreshSound() {
    $('btn-sound').classList.toggle('muted', muted);
    $('btn-sound').setAttribute('aria-pressed', muted ? 'false' : 'true');
    $('btn-sound').setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
  }
  function refreshStart() {
    document.querySelectorAll('[data-mode]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mode') === mode ? 'true' : 'false');
      btn.classList.toggle('selected', btn.getAttribute('data-mode') === mode);
    });
    var cont = $('btn-continue');
    if (progress && progress.depthIdx > 0) {
      cont.classList.remove('hidden');
      cont.textContent = 'Continue at Depth ' + (9 - progress.depthIdx) + ' (' + MODES[progress.mode].label + ', ' + Math.round(progress.score) + ' pts)';
    } else cont.classList.add('hidden');
    var parts = [];
    Object.keys(MODES).forEach(function (m) {
      if (best[m]) parts.push(MODES[m].label + ' best ' + Math.round(best[m]));
    });
    $('record').textContent = parts.length ? parts.join(' · ') : 'No escape yet — the surface is waiting.';
  }

  function showOverlay(eyebrow, title, text, primary, secondary, tertiary) {
    $('ov-title').textContent = eyebrow;
    $('ov-name').textContent = title;
    $('ov-text').textContent = text;
    var p = $('ov-primary'), s = $('ov-secondary'), t = $('ov-tertiary');
    p.textContent = primary; p.classList.toggle('hidden', !primary);
    s.textContent = secondary || ''; s.classList.toggle('hidden', !secondary);
    t.textContent = tertiary || ''; t.classList.toggle('hidden', !tertiary);
    $('overlay').classList.remove('hidden');
    if (primary) p.focus();
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }

  /* ---------------- game flow ---------------- */
  function snapshot() {
    return { player: player.slice(), bodies: bodies.map(function (b) { return b.map(function (p) { return p.slice(); }); }),
             gemsLeft: gemsLeft.map(function (g) { return g.slice(); }),
             score: score, moves: moves, gemsGot: gemsGot };
  }
  function restore(snap) {
    player = snap.player.slice();
    bodies = snap.bodies.map(function (b) { return b.map(function (p) { return p.slice(); }); });
    gemsLeft = snap.gemsLeft.map(function (g) { return g.slice(); });
    score = snap.score; moves = snap.moves; gemsGot = snap.gemsGot;
  }

  function loadDepth(idx) {
    depthIdx = idx;
    level = parseLevel(idx);
    player = level.start.slice();
    bodies = level.serpents.map(function (s) { return s.map(function (p) { return p.slice(); }); });
    gemsLeft = level.gems.map(function (g) { return g.slice(); });
    moves = 0; history = [];
    undoLeft = MODES[mode].undo;
    scoreAtDepthStart = score;
    anim = null; busy = false; over = false;
    refreshHud(); draw();
  }

  function startRun(fromProgress) {
    if (fromProgress && progress) {
      mode = progress.mode; save('mode', mode);
      score = progress.score; totalMoves = progress.totalMoves || 0;
      gemsGot = progress.gemsGot || 0; caughtCount = progress.caughtCount || 0;
      depthIdx = progress.depthIdx;
    } else {
      score = 0; totalMoves = 0; gemsGot = 0; caughtCount = 0; depthIdx = 0;
      progress = null; save('progress', null);
    }
    playing = true; paused = false;
    $('start').classList.add('hidden');
    syncChrome(true);
    hideOverlay();
    resize();
    loadDepth(depthIdx);
    banner('Depth ' + (9 - depthIdx));
    announce('Depth ' + (9 - depthIdx) + '. Reach the ladder.');
  }

  function saveProgress() {
    progress = { mode: mode, depthIdx: depthIdx, score: score, totalMoves: totalMoves,
                 gemsGot: gemsGot, caughtCount: caughtCount };
    save('progress', progress);
  }

  var touchUI = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  function syncChrome(play) {
    $('hud-mode').classList.toggle('hidden', !play);
    $('scoreboard').classList.toggle('hidden', !play);
    $('tools').classList.toggle('hidden', !play);
    $('pad').classList.toggle('hidden', !(play && touchUI));
  }
  function toMenu() {
    playing = false; paused = false;
    hideOverlay();
    syncChrome(false);
    $('start').classList.remove('hidden');
    refreshStart();
  }

  function pauseGame() {
    if (!playing || over) return;
    paused = true;
    showOverlay('Paused', 'Depth ' + (9 - depthIdx),
      'Wren waits in the dark. Score ' + Math.round(score) + ', ' + moves + ' moves this depth (par ' + level.par + ').',
      'Resume', 'Restart depth', 'Main menu');
    overlayAction = 'pause';
  }

  var overlayAction = null;
  function onCaught() {
    over = true; caughtCount++;
    sfx('caught');
    var back = MODES[mode].throwBack;
    var target = Math.max(0, depthIdx - back);
    score = scoreAtDepthStart;
    announce('Caught by a serpent!');
    var text;
    if (back === 0) text = 'An ember serpent got Wren. Gentle mode: dust off and retry Depth ' + (9 - depthIdx) + ' — lure it into a knot this time.';
    else if (target === depthIdx) text = 'An ember serpent got Wren at the very bottom. There is no deeper to fall: retry Depth 9.';
    else text = 'An ember serpent got Wren and dragged her back down to Depth ' + (9 - target) + '. The serpents remember nothing; you remember everything.';
    showOverlay('Caught!', 'Thrown back', text, 'Climb on', null, 'Main menu');
    overlayAction = 'caught:' + target;
    depthIdx = target;
    saveProgress();
  }

  function onClear() {
    var mult = MODES[mode].mult;
    var bonus = Math.max(0, (2 * level.par - moves)) * 5;
    var gained = Math.round((100 + bonus) * mult);
    score += gained;
    totalMoves += moves;
    sfx('clear');
    if (depthIdx >= LEVELS.length - 1) { onWin(gained); return; }
    banner('Depth ' + (9 - depthIdx) + ' cleared! +' + gained);
    announce('Depth cleared. Plus ' + gained + ' points.');
    depthIdx++;
    saveProgress();
    busy = true;
    setTimeout(function () {
      loadDepth(depthIdx);
      banner('Depth ' + (9 - depthIdx));
      announce('Depth ' + (9 - depthIdx) + '.');
    }, reduced ? 60 : 850);
  }

  function onWin(gained) {
    over = true;
    sfx('win');
    progress = null; save('progress', null);
    if (!best[mode] || score > best[mode]) { best[mode] = Math.round(score); save('best', best); }
    banner('You escaped the pit!');
    announce('You escaped the pit! Score ' + Math.round(score) + '.');
    showOverlay('Surface!', 'You escaped the pit!',
      'Wren climbs into the daylight with ' + gemsGot + ' gem' + (gemsGot === 1 ? '' : 's') +
      ' in her pocket. Score ' + Math.round(score) + ' (' + MODES[mode].label + '), ' + totalMoves +
      ' moves, caught ' + caughtCount + ' time' + (caughtCount === 1 ? '' : 's') + '.',
      'Climb again', null, 'Main menu');
    overlayAction = 'win';
  }

  function tryMove(dx, dy) {
    if (!playing || paused || busy || over) return;
    if (dx) facing = dx;
    history.push(snapshot());
    if (history.length > 200) history.shift();
    var r = simulate(level, { player: player, bodies: bodies }, [dx, dy]);
    moves++;
    var from = { player: player, bodies: bodies };
    player = r.player; bodies = r.bodies;
    // gem pickup
    var gi = -1;
    gemsLeft.forEach(function (g, i) { if (g[0] === player[0] && g[1] === player[1]) gi = i; });
    var gotGem = gi >= 0;
    if (gotGem) {
      gemsLeft.splice(gi, 1); gemsGot++;
      score += Math.round(25 * MODES[mode].mult);
    }
    refreshHud();
    busy = true;
    animate(from, { player: player, bodies: bodies }, function () {
      busy = false;
      if (r.result === 'clear') { onClear(); return; }
      if (r.result === 'caught') { onCaught(); return; }
      if (gotGem) { sfx('gem'); announce('Gem! Plus ' + Math.round(25 * MODES[mode].mult) + '.'); }
      else if (r.bumped) sfx('bump');
      else sfx('step');
      draw();
    });
  }

  function undo() {
    if (!playing || paused || busy || over || !history.length || undoLeft <= 0) return;
    restore(history.pop());
    if (undoLeft !== Infinity) undoLeft--;
    sfx('undo');
    refreshHud(); draw();
    announce('Undone. ' + (undoLeft === Infinity ? 'Unlimited undo.' : undoLeft + ' undo left.'));
  }

  function restartDepth() {
    if (!playing) return;
    score = scoreAtDepthStart;
    hideOverlay(); paused = false;
    loadDepth(depthIdx);
    banner('Depth ' + (9 - depthIdx));
    announce('Depth ' + (9 - depthIdx) + ' restarted.');
  }

  /* ---------------- animation ---------------- */
  function animate(from, to, done) {
    if (reduced) { draw(); done(); return; }
    anim = { from: from, to: to, t0: performance.now(), dur: 170, done: done };
    requestAnimationFrame(frame);
  }
  function frame(now) {
    if (!anim) return;
    var t = Math.min(1, (now - anim.t0) / anim.dur);
    draw(t);
    if (t < 1) requestAnimationFrame(frame);
    else { var d = anim.done; anim = null; draw(); d(); }
  }
  function lerpPos(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  /* ---------------- drawing ---------------- */
  var view = { w: 0, h: 0, cell: 40, ox: 0, oy: 0 };
  function resize() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    view.w = rect.width; view.h = rect.height; view.dpr = dpr;
    var portrait = rect.height > rect.width;
    var topR = portrait ? 168 : (rect.height < 560 ? 106 : 154);
    var botR = portrait ? 190 : 26;
    var sideR = portrait ? 20 : 196; /* tools left, pad right in landscape */
    view.cell = Math.min((rect.width - sideR * 2) / (W + 0.4), (rect.height - topR - botR) / (H + 0.4));
    view.cell = Math.max(24, view.cell);
    view.ox = (rect.width - view.cell * W) / 2;
    view.oy = topR + Math.max(0, (rect.height - topR - botR - view.cell * H) / 2);
    draw();
  }
  function cellXY(p) { return [view.ox + (p[0] + 0.5) * view.cell, view.oy + (p[1] + 0.5) * view.cell]; }
  function hash(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }

  function draw(t) {
    if (!level || !view.w) return;
    var dark = document.documentElement.getAttribute('data-theme') !== 'light';
    var depthFrac = depthIdx / (LEVELS.length - 1); // 0 bottom, 1 near surface
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    // pit background: warm umber strata, lighter near the surface
    var g = ctx.createLinearGradient(0, 0, 0, view.h);
    if (dark) { g.addColorStop(0, depthFrac > 0.7 ? '#4a3826' : '#33261a'); g.addColorStop(1, '#1d150e'); }
    else { g.addColorStop(0, '#efdfc2'); g.addColorStop(1, '#c8a878'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
    // rock strata bands + speckles across the whole cave wall
    for (var band = 0; band < 9; band++) {
      var by = (band / 9) * view.h + Math.sin(band * 2.7) * 14;
      ctx.fillStyle = dark ? 'rgba(0,0,0,' + (0.10 + (band % 3) * 0.05) + ')' : 'rgba(120,88,50,' + (0.08 + (band % 3) * 0.04) + ')';
      ctx.beginPath(); ctx.moveTo(0, by);
      for (var bx = 0; bx <= view.w; bx += 64) ctx.lineTo(bx, by + Math.sin(bx * 0.011 + band * 1.9) * 10);
      ctx.lineTo(view.w, by + view.h / 11); ctx.lineTo(0, by + view.h / 11);
      ctx.closePath(); ctx.fill();
    }
    for (var sp = 0; sp < 90; sp++) {
      var sx2 = hash(sp, 7) * view.w, sy2 = hash(3, sp) * view.h;
      ctx.fillStyle = dark ? 'rgba(255,230,190,.10)' : 'rgba(90,64,36,.16)';
      ctx.beginPath(); ctx.arc(sx2, sy2, 1.4 + hash(sp, sp) * 2.2, 0, 7); ctx.fill();
    }
    // stalactites along the top, amber crystals glowing in the walls
    ctx.fillStyle = dark ? '#241a12' : '#a8845c';
    for (var stx = -10; stx < view.w + 30; stx += 54) {
      var sl = 26 + hash(stx, 1) * 58, sw = 15 + hash(2, stx) * 13;
      ctx.beginPath(); ctx.moveTo(stx, 0); ctx.lineTo(stx + sw, 0); ctx.lineTo(stx + sw / 2, sl); ctx.closePath(); ctx.fill();
    }
    for (var cr = 0; cr < 14; cr++) {
      var cxp = hash(cr, 11) * view.w, cyp = view.h * (0.16 + hash(13, cr) * 0.78);
      if (cxp > view.ox - 26 && cxp < view.ox + W * view.cell + 26 && cyp > view.oy - 26 && cyp < view.oy + H * view.cell + 26) continue;
      var cr2 = 5 + hash(cr, cr) * 8;
      ctx.fillStyle = cr % 3 ? 'rgba(255,190,80,.85)' : 'rgba(127,227,195,.8)';
      ctx.beginPath(); ctx.moveTo(cxp, cyp - cr2); ctx.lineTo(cxp + cr2 * 0.55, cyp); ctx.lineTo(cxp, cyp + cr2); ctx.lineTo(cxp - cr2 * 0.55, cyp); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.arc(cxp, cyp - cr2 * 0.3, 1.6, 0, 7); ctx.fill();
    }
    // light shaft from above, stronger near the surface
    var shaft = ctx.createLinearGradient(0, 0, 0, view.h * 0.75);
    shaft.addColorStop(0, 'rgba(255,209,102,' + (0.05 + depthFrac * 0.16) + ')');
    shaft.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = shaft;
    var ex = cellXY(level.exit);
    ctx.beginPath();
    ctx.moveTo(ex[0] - view.cell * 0.4, 0); ctx.lineTo(ex[0] + view.cell * 0.4, 0);
    ctx.lineTo(ex[0] + view.cell * 1.1, view.h * 0.75); ctx.lineTo(ex[0] - view.cell * 1.1, view.h * 0.75);
    ctx.closePath(); ctx.fill();

    var c = view.cell, x, y;
    // stone slab the board is carved into
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    roundRect(view.ox - c * 0.34, view.oy - c * 0.26, W * c + c * 0.68, H * c + c * 0.68, c * 0.3); ctx.fill();
    ctx.fillStyle = dark ? '#241a12' : '#8a6c48';
    roundRect(view.ox - c * 0.4, view.oy - c * 0.4, W * c + c * 0.8, H * c + c * 0.8, c * 0.3); ctx.fill();
    ctx.strokeStyle = dark ? 'rgba(255,209,102,.28)' : 'rgba(90,64,36,.45)';
    ctx.lineWidth = Math.max(1.5, c * 0.04);
    roundRect(view.ox - c * 0.4, view.oy - c * 0.4, W * c + c * 0.8, H * c + c * 0.8, c * 0.3); ctx.stroke();
    // floor tiles
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var px = view.ox + x * c, py = view.oy + y * c;
      var alt = (x + y) % 2 === 0;
      ctx.fillStyle = dark ? (alt ? '#453322' : '#3a2c1e') : (alt ? '#f7ecd4' : '#ecd9b8');
      roundRect(px + 1.5, py + 1.5, c - 3, c - 3, c * 0.14); ctx.fill();
      if (hash(x, y) > 0.8) { // deterministic hairline crack, never an arrow shape
        ctx.strokeStyle = dark ? 'rgba(0,0,0,.26)' : 'rgba(120,88,50,.28)';
        ctx.lineWidth = Math.max(1, c * 0.025);
        ctx.beginPath();
        var cx0 = px + c * (0.2 + hash(y, x) * 0.35), cy0 = py + c * 0.22;
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + c * 0.1, cy0 + c * 0.18);
        ctx.lineTo(cx0 - c * 0.03, cy0 + c * 0.34);
        ctx.lineTo(cx0 + c * 0.08, cy0 + c * 0.52);
        ctx.stroke();
      }
    }
    // danger crosses
    if (showDanger && !over) {
      dangerCells(level, bodies, player).forEach(function (p) {
        var px = view.ox + p[0] * c, py = view.oy + p[1] * c, m = c * 0.3;
        ctx.fillStyle = 'rgba(229,72,77,.16)';
        roundRect(px + 1.5, py + 1.5, c - 3, c - 3, c * 0.14); ctx.fill();
        ctx.strokeStyle = 'rgba(229,72,77,.85)';
        ctx.lineWidth = Math.max(2, c * 0.07); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px + m, py + m); ctx.lineTo(px + c - m, py + c - m);
        ctx.moveTo(px + c - m, py + m); ctx.lineTo(px + m, py + c - m);
        ctx.stroke();
      });
    }
    // rocks
    for (var key in level.rocks) {
      var parts = key.split(','), rx = +parts[0], ry = +parts[1];
      var rpx = view.ox + rx * c, rpy = view.oy + ry * c;
      ctx.fillStyle = dark ? '#5c6e66' : '#7d9186';
      roundRect(rpx + c * 0.07, rpy + c * 0.1, c * 0.86, c * 0.82, c * 0.16); ctx.fill();
      ctx.fillStyle = dark ? '#74897e' : '#99ada2';
      roundRect(rpx + c * 0.07, rpy + c * 0.1, c * 0.86, c * 0.34, c * 0.16); ctx.fill();
      ctx.strokeStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(50,70,60,.4)';
      ctx.lineWidth = Math.max(1.5, c * 0.045); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rpx + c * 0.42, rpy + c * 0.24); ctx.lineTo(rpx + c * 0.34, rpy + c * 0.46);
      ctx.lineTo(rpx + c * 0.5, rpy + c * 0.62); ctx.lineTo(rpx + c * 0.42, rpy + c * 0.82);
      ctx.stroke();
    }
    // ladder (exit)
    (function () {
      var p = cellXY(level.exit), r = c * 0.46;
      var glow = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], c * 1.15);
      glow.addColorStop(0, 'rgba(255,209,102,.5)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p[0], p[1], c * 1.15, 0, 7); ctx.fill();
      ctx.fillStyle = dark ? '#4a3a10' : '#f7e3ac';
      roundRect(p[0] - r, p[1] - r, r * 2, r * 2, c * 0.16); ctx.fill();
      ctx.strokeStyle = '#e8a81c'; ctx.lineWidth = Math.max(2.5, c * 0.09); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p[0] - c * 0.2, p[1] - c * 0.38); ctx.lineTo(p[0] - c * 0.2, p[1] + c * 0.38);
      ctx.moveTo(p[0] + c * 0.2, p[1] - c * 0.38); ctx.lineTo(p[0] + c * 0.2, p[1] + c * 0.38);
      [-0.22, 0, 0.22].forEach(function (o) {
        ctx.moveTo(p[0] - c * 0.2, p[1] + c * o); ctx.lineTo(p[0] + c * 0.2, p[1] + c * o);
      });
      ctx.stroke();
      ctx.fillStyle = '#e8a81c';
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - c * 0.52); ctx.lineTo(p[0] - c * 0.13, p[1] - c * 0.36); ctx.lineTo(p[0] + c * 0.13, p[1] - c * 0.36);
      ctx.closePath(); ctx.fill();
    })();
    // gems
    gemsLeft.forEach(function (gm) {
      var p = cellXY(gm), r = c * 0.24;
      ctx.fillStyle = '#a06ee8'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, c * 0.04);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - r); ctx.lineTo(p[0] + r * 0.75, p[1]); ctx.lineTo(p[0], p[1] + r); ctx.lineTo(p[0] - r * 0.75, p[1]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e4d4ff';
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - r * 0.45); ctx.lineTo(p[0] + r * 0.34, p[1]); ctx.lineTo(p[0], p[1] + r * 0.45); ctx.lineTo(p[0] - r * 0.34, p[1]);
      ctx.closePath(); ctx.fill();
    });

    // animated positions
    var tt = (anim && t !== undefined) ? t : 1;
    var ease = tt * tt * (3 - 2 * tt);
    var drawPlayer = player, drawBodies = bodies;
    if (anim && tt < 1) {
      drawPlayer = lerpPos(anim.from.player, anim.to.player, ease);
      drawBodies = anim.to.bodies.map(function (b, i) {
        return b.map(function (seg, s) {
          var fromSeg = anim.from.bodies[i][Math.min(s, anim.from.bodies[i].length - 1)];
          // segment s slides from where segment s-1 was (train motion)
          var src = s === 0 ? anim.from.bodies[i][0] : anim.from.bodies[i][s - 1];
          return lerpPos(src, seg, ease);
        });
      });
    }
    // serpents (tail first)
    drawBodies.forEach(function (b) {
      for (var s = b.length - 1; s >= 0; s--) {
        var p = cellXY(b[s]);
        var r = c * (0.34 - 0.035 * s);
        ctx.fillStyle = s % 2 ? '#c93a40' : '#e5484d';
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
        if (s > 0) { // pale diamond stripe: shape, not just color
          ctx.fillStyle = '#ffb3ab';
          var dr = r * 0.42;
          ctx.beginPath();
          ctx.moveTo(p[0], p[1] - dr); ctx.lineTo(p[0] + dr, p[1]); ctx.lineTo(p[0], p[1] + dr); ctx.lineTo(p[0] - dr, p[1]);
          ctx.closePath(); ctx.fill();
        }
      }
      // head details
      var hp = cellXY(b[0]);
      var neck = b.length > 1 ? cellXY(b[1]) : hp;
      var dx = hp[0] - neck[0], dy = hp[1] - neck[1];
      var len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      if (!dx && !dy) dx = -1;
      var pxn = -dy, pyn = dx, hr = c * 0.34;
      ctx.fillStyle = '#fff';
      [-1, 1].forEach(function (side) {
        var exx = hp[0] + dx * hr * 0.35 + pxn * side * hr * 0.45;
        var eyy = hp[1] + dy * hr * 0.35 + pyn * side * hr * 0.45;
        ctx.beginPath(); ctx.arc(exx, eyy, hr * 0.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#33261a';
        ctx.beginPath(); ctx.arc(exx + dx * hr * 0.12, eyy + dy * hr * 0.12, hr * 0.15, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff';
      });
      ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = Math.max(1.5, c * 0.04); ctx.lineCap = 'round';
      var tx = hp[0] + dx * hr * 1.05, ty = hp[1] + dy * hr * 1.05;
      ctx.beginPath();
      ctx.moveTo(hp[0] + dx * hr * 0.8, hp[1] + dy * hr * 0.8); ctx.lineTo(tx, ty);
      ctx.moveTo(tx, ty); ctx.lineTo(tx + dx * hr * 0.3 + pxn * hr * 0.22, ty + dy * hr * 0.3 + pyn * hr * 0.22);
      ctx.moveTo(tx, ty); ctx.lineTo(tx + dx * hr * 0.3 - pxn * hr * 0.22, ty + dy * hr * 0.3 - pyn * hr * 0.22);
      ctx.stroke();
    });
    // Wren
    (function () {
      var p = cellXY(drawPlayer), r = c * 0.36;
      var glow = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], c * 1.3);
      glow.addColorStop(0, 'rgba(255,209,102,.4)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p[0], p[1], c * 1.3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#33261a'; ctx.lineWidth = Math.max(2.5, c * 0.09); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p[0] - r * 0.4, p[1] + r * 0.85); ctx.lineTo(p[0] - r * 0.55, p[1] + r * 1.25);
      ctx.moveTo(p[0] + r * 0.4, p[1] + r * 0.85); ctx.lineTo(p[0] + r * 0.6, p[1] + r * 1.25);
      ctx.stroke();
      ctx.fillStyle = '#2e9f8a';
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
      ctx.fillStyle = '#1f7a68';
      ctx.beginPath(); ctx.arc(p[0], p[1] - r * 0.18, r, Math.PI * 1.05, Math.PI * 1.95); ctx.lineTo(p[0], p[1] - r * 0.1); ctx.closePath(); ctx.fill();
      // headlamp star
      ctx.fillStyle = '#ffd166'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, c * 0.025);
      star(p[0], p[1] - r * 0.72, r * 0.34); ctx.fill(); ctx.stroke();
      // face
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p[0] + facing * r * 0.32, p[1] - r * 0.05, r * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#33261a';
      ctx.beginPath(); ctx.arc(p[0] + facing * r * 0.42, p[1] - r * 0.05, r * 0.15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#33261a'; ctx.lineWidth = Math.max(1.5, c * 0.04);
      ctx.beginPath(); ctx.arc(p[0] + facing * r * 0.25, p[1] + r * 0.3, r * 0.28, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      // white ring so Wren reads on any tile
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1.5, c * 0.045);
      ctx.beginPath(); ctx.arc(p[0], p[1], r + c * 0.02, 0, 7); ctx.stroke();
    })();
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function star(cx, cy, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r * 0.45 : r;
      var px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  /* ---------------- input ---------------- */
  var KEYMAP = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    ' ': [0, 0], '.': [0, 0]
  };
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!playing) {
      if (key === 'Enter' && $('overlay').classList.contains('hidden')) startRun(false);
      return;
    }
    if (key === 'Escape' && fsElement()) return; /* Esc exits fullscreen, no pause */
    if (key === 'Escape' || key === 'p') {
      e.preventDefault();
      if (paused) { paused = false; hideOverlay(); } else pauseGame();
      return;
    }
    if (paused || over) return;
    if (key === 'm') { muted = !muted; save('muted', muted); refreshSound(); return; }
    if (key === 'u' || key === 'z') { e.preventDefault(); undo(); return; }
    if (key === 'r') { restartDepth(); return; }
    if (key === 'x') { showDanger = !showDanger; save('danger', showDanger); refreshHud(); draw(); return; }
    var dir = KEYMAP[key];
    if (dir) { e.preventDefault(); tryMove(dir[0], dir[1]); }
  });

  document.querySelectorAll('.pad-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var p = btn.getAttribute('data-move').split(',');
      tryMove(+p[0], +p[1]);
    });
  });
  $('btn-undo').addEventListener('click', undo);
  $('btn-restart').addEventListener('click', restartDepth);
  $('btn-danger').addEventListener('click', function () {
    showDanger = !showDanger; save('danger', showDanger); refreshHud(); draw();
  });
  $('btn-pause').addEventListener('click', function () { if (paused) { paused = false; hideOverlay(); } else pauseGame(); });
  $('btn-sound').addEventListener('click', function () {
    muted = !muted; save('muted', muted); refreshSound();
    if (!muted) sfx('step');
  });
  document.addEventListener('pointerdown', function (e) {
    if ((e.pointerType === 'touch' || e.pointerType === 'pen') && !touchUI) {
      touchUI = true; if (playing) $('pad').classList.remove('hidden');
    }
  }, true);
  /* fullscreen: red button inside the game, also in the menu.
     Safari iPhone has no element fullscreen: button hidden.
     If the request is refused (iframe without allowfullscreen) it hides. */
  var btnFs = $('btn-fullscreen');
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  btnFs.addEventListener('click', function () {
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { btnFs.classList.add('hidden'); });
    } catch (err) { btnFs.classList.add('hidden'); }
    btnFs.blur();
  });

  // tap a neighbouring square / swipe / tap Wren to wait
  var touchStart = null;
  canvas.addEventListener('pointerdown', function (e) {
    touchStart = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', function (e) {
    if (!touchStart || !playing || paused || over) { touchStart = null; return; }
    var dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) > 24) {
      if (Math.abs(dx) > Math.abs(dy)) tryMove(dx > 0 ? 1 : -1, 0);
      else tryMove(0, dy > 0 ? 1 : -1);
      return;
    }
    var rect = canvas.getBoundingClientRect();
    var cx = Math.floor((e.clientX - rect.left - view.ox) / view.cell);
    var cy = Math.floor((e.clientY - rect.top - view.oy) / view.cell);
    var ddx = cx - player[0], ddy = cy - player[1];
    if (ddx === 0 && ddy === 0) tryMove(0, 0);
    else if (Math.abs(ddx) + Math.abs(ddy) === 1) tryMove(ddx, ddy);
    else if (Math.abs(ddx) >= Math.abs(ddy)) tryMove(ddx > 0 ? 1 : -1, 0);
    else tryMove(0, ddy > 0 ? 1 : -1);
  });

  document.querySelectorAll('[data-mode]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      mode = btn.getAttribute('data-mode'); save('mode', mode); refreshStart();
    });
  });
  $('btn-play').addEventListener('click', function () { startRun(false); });
  $('btn-continue').addEventListener('click', function () { startRun(true); });

  $('ov-primary').addEventListener('click', function () {
    if (overlayAction === 'pause') { paused = false; hideOverlay(); }
    else if (overlayAction && overlayAction.indexOf('caught:') === 0) {
      hideOverlay(); over = false;
      loadDepth(depthIdx);
      banner('Depth ' + (9 - depthIdx));
    } else if (overlayAction === 'win') { hideOverlay(); startRun(false); }
  });
  $('ov-secondary').addEventListener('click', function () { restartDepth(); });
  $('ov-tertiary').addEventListener('click', function () { toMenu(); });

  window.addEventListener('resize', resize);
  window.addEventListener('pewplay-theme', draw);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing && !paused && !over) pauseGame();
  });

  refreshSound();
  refreshStart();
  // draw a backdrop board behind the start screen state for arrange/tests
  level = parseLevel(0); player = level.start.slice();
  bodies = level.serpents; gemsLeft = level.gems.slice();

  /* Test / screenshot hooks (also handy for debugging). */
  window.EscapeThePit = {
    state: function () {
      return { playing: playing, paused: paused, over: over, mode: mode, depthIdx: depthIdx,
               depth: 9 - depthIdx, player: player.slice(),
               bodies: bodies.map(function (b) { return b.map(function (p) { return p.slice(); }); }),
               gemsLeft: gemsLeft.length, score: Math.round(score), moves: moves,
               totalMoves: totalMoves, gemsGot: gemsGot, caughtCount: caughtCount,
               undoLeft: undoLeft === Infinity ? 'inf' : undoLeft, par: level ? level.par : null };
    },
    move: function (dx, dy) { tryMove(dx, dy); },
    undo: undo,
    start: function (m) { if (m && MODES[m]) { mode = m; save('mode', mode); } startRun(false); },
    arrange: function (name) {
      // deterministic scenes for screenshots
      if (!playing) startRun(false);
      hideOverlay(); paused = false; over = false; busy = false;
      if (name === 'surface') { score = 640; gemsGot = 2; loadDepth(8); }
      else if (name === 'danger') { score = 310; gemsGot = 1; loadDepth(5); }
      else { score = 120; gemsGot = 0; loadDepth(2); }
      refreshHud(); banner('Depth ' + (9 - depthIdx)); draw();
    },
    sim: { levels: LEVELS, parseLevel: parseLevel, simulate: simulate, dangerCells: dangerCells }
  };
})();
