/* Bagger-Simulator – Start, Schleife, Kameras, Menü und Anzeigen */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, $ = (id) => document.getElementById(id);
  const canvas = $('gl');
  const showErr = (m) => { const e = $('err'); e.hidden = false; e.textContent = 'Da ist etwas schiefgegangen: ' + m; };
  addEventListener('error', (e) => { if (e.message) showErr(e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  addEventListener('unhandledrejection', (e) => showErr(String((e.reason && e.reason.message) || e.reason)));

  const qs = new URLSearchParams(location.search);
  const opt = Object.assign({ sky: 'tag', simple: false, q: 'auto', sound: true, job: 'einweisung' }, U.store.get('opt', {}));
  if (qs.get('q')) opt.q = qs.get('q');
  const best = U.store.get('best', {});
  const LIST = BG.Missions.LIST, STEP = 1 / 60, CAMS = ['Außen', 'Kabine', 'Seite'];
  let renderer, scene, camera, post, T, W, M, K, fx, A, I, ctx, run = null;
  const setMode = (v) => { mode = v; document.body.dataset.mode = v; };
  let mode = 'boot', q = 1, S = null, hotT = 0, skyP = null, camMode = 0, lights = false, used = false, resultT = -1, helpFrom = null;
  const save = () => U.store.set('opt', opt);

  // ---------- Meldungen ----------
  let toastT = 0, heelT = 0, heelCool = 0, thudT = 0;
  function say(text, kind) { const t = $('toast'); t.textContent = text; t.className = 'show ' + (kind || ''); toastT = 3.6; }

  // ---------- Grafikstufe ----------
  function resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight);
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.setSize();
    const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); fx.resize(v.y);
  }
  function setQ(level) {
    q = level; const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(level <= 0 ? Math.min(dpr, 1) : level === 1 ? Math.min(dpr, 1.25) : Math.min(dpr, 1.5));
    W.setQuality(level); T.setDetail(level); post.configure(level, level >= 2 ? 4 : level === 1 ? 2 : 0); resize();
  }
  function applyQ() { setQ(opt.q === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +opt.q); slow = 0; settleT = 3; }
  let fAvg = 16, slow = 0, settleT = 3;
  function perf(dt) {
    fAvg += (dt * 1000 - fAvg) * 0.05;
    if (settleT > 0) { settleT -= dt; return; }
    if (opt.q !== 'auto' || q === 0 || document.hidden) return;
    slow = fAvg > 30 ? slow + dt : Math.max(0, slow - dt * 2);
    if (slow > 3) { setQ(q - 1); slow = 0; settleT = 4; }
  }
  function applySky() { skyP = W.setSky(opt.sky); post.look.exp = skyP.exp; setLights(opt.sky === 'abend'); }
  function setLights(on) { lights = on; M.setLights(on); $('bLight').classList.toggle('on', on); }

  // ---------- Kameras ----------
  const cam = { head: 0, orb: [{ az: 0.55, el: 0.36, dist: 13.5, tf: 3.2, ty: 1.9 }, null, { az: 1.5708, el: 0.1, dist: 12.5, tf: 4.6, ty: 0.7 }], yaw: 0, pitch: -0.1, auto: 0, fov: 66, snap: true };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), tgt = new THREE.Vector3();
  function setCam(i) {
    camMode = i; $('bCamS').textContent = CAMS[i]; cam.snap = true;
    M.model.glass.material.opacity = i === 1 ? 0.07 : 0.38; camera.near = i === 1 ? 0.07 : 0.25; camera.updateProjectionMatrix();
  }
  function updateCamera(dt) {
    const L = I.look, head = M.yaw + M.swing, menu = mode === 'menu';
    cam.head = cam.snap ? head : cam.head + U.wrapPi(head - cam.head) * (1 - Math.exp(-3.2 * dt));
    let fov = 50;
    if (camMode === 1 && !menu) {
      cam.yaw = U.clamp(cam.yaw + L.dx * 0.0042, -2.3, 2.3); cam.pitch = U.clamp(cam.pitch + L.dy * 0.0036, -1.0, 0.6);
      cam.fov = U.clamp(cam.fov + L.zoom * 3, 44, 82); fov = cam.fov;
      M.model.eye.getWorldPosition(pos); M.model.upper.getWorldQuaternion(qa);
      // der Blick folgt dem Löffel ein Stück weit nach unten und oben
      const d = Math.hypot(M.tip.x - pos.x, M.tip.z - pos.z), want = U.clamp(Math.atan2(M.tip.y - pos.y, Math.max(2, d)) * 0.62 + 0.03, -0.75, 0.3);
      cam.auto = cam.snap ? want : U.damp(cam.auto, want, 2.2, dt);
      eul.set(U.clamp(cam.pitch + cam.auto + 0.1, -1.25, 0.9), -Math.PI / 2 + cam.yaw - 0.1, 0); qb.setFromEuler(eul);
      camera.position.copy(pos); camera.quaternion.copy(qa).multiply(qb);
    } else {
      const o = cam.orb[menu ? 0 : camMode];
      if (menu) o.az += dt * 0.045; else { o.az -= L.dx * 0.0052; o.el = U.clamp(o.el + L.dy * 0.004, 0.03, 1.35); o.dist = U.clamp(o.dist * (1 + L.zoom * 0.09), 5, 30); }
      const a = cam.head + Math.PI + o.az, ce = Math.cos(o.el);
      v1.set(M.x + Math.cos(cam.head) * o.tf, M.y + o.ty, M.z - Math.sin(cam.head) * o.tf);
      v2.set(v1.x + Math.cos(a) * ce * o.dist, v1.y + Math.sin(o.el) * o.dist, v1.z - Math.sin(a) * ce * o.dist);
      v2.y = Math.max(v2.y, T.h(v2.x, v2.z) + 0.6);
      if (cam.snap) { pos.copy(v2); tgt.copy(v1); } else { const k = 1 - Math.exp(-9 * dt); pos.lerp(v2, k); tgt.lerp(v1, k); }
      camera.position.copy(pos); camera.lookAt(tgt);
    }
    const asp = camera.aspect; if (asp < 1.3) fov = Math.min(95, fov * Math.pow(1.3 / asp, 0.75));
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    L.dx = L.dy = L.zoom = 0; cam.snap = false;
  }

  // ---------- Auftrag ----------
  function prepare(id) {
    if (run) run.dispose();
    run = BG.Missions.start(id, ctx); used = false; resultT = -1;
    M.setLights(lights); cam.snap = true; cam.orb[0].az = 0.55; cam.orb[2].az = 1.5708; cam.yaw = 0; cam.pitch = -0.1;
    $('bTruck').hidden = !run.def.free;
    $('jobGoal').textContent = run.def.goal ? 'Ziel ' + U.fmtTime(run.def.goal) : '';
    hudText();
  }
  function startGame() {
    A.start(); A.setOn(opt.sound); A.suspend(false);
    if (used) prepare(opt.job);
    used = true; setMode('play'); I.enabled = true;
    $('menu').hidden = true; $('pause').hidden = true; $('result').hidden = true; $('hud').hidden = false;
    setCam(camMode);
    say(run.def.brief.split('. ')[0] + '.', '');
  }
  function toMenu() {
    setMode('menu'); I.enabled = false; $('hud').hidden = true; $('pause').hidden = true; $('result').hidden = true; $('menu').hidden = false;
    A.suspend(true); M.model.glass.material.opacity = 0.38; prepare(opt.job); drawMenu();
  }
  function pause(on) {
    if (on && mode !== 'play') return; if (!on && mode !== 'pause') return;
    setMode(on ? 'pause' : 'play'); I.enabled = !on; $('pause').hidden = !on; A.suspend(on);
    if (on) $('pauseX').textContent = run.def.name + ' · ' + U.fmtTime(run.t) + ' · Der Motor läuft im Leerlauf.';
  }
  function showResult() {
    const r = run.result, d = run.def; setMode('result'); I.enabled = false;
    $('resT').textContent = d.free ? 'Feierabend' : 'Auftrag erledigt';
    $('resStars').innerHTML = d.free ? '' : '<b>' + '★'.repeat(r.stars) + '</b>' + '★'.repeat(3 - r.stars);
    $('resRows').innerHTML = r.rows.map((x) => '<tr><td>' + U.esc(x[0]) + '</td><td>' + U.esc(x[1]) + '</td></tr>').join('');
    $('resX').textContent = d.free ? '' : r.stars >= 3 ? 'Saubere Arbeit. So macht das ein Profi.' : r.stars === 2 ? 'Gut gemacht. Für den dritten Stern fehlt noch etwas Genauigkeit oder Tempo.' : 'Geschafft! Mit etwas Übung geht es schneller und genauer.';
    const i = LIST.indexOf(d); $('rNext').hidden = d.free || i < 0 || i >= LIST.length - 1;
    if (!d.free) { const b = best[d.id]; if (!b || r.stars > b.stars || (r.stars === b.stars && run.t < b.time)) { best[d.id] = { stars: r.stars, time: Math.round(run.t) }; U.store.set('best', best); } A.chime(true); }
    $('result').hidden = false;
  }
  function horn() { if (mode !== 'play') return; A.horn(); run.honk(); }
  function nextCam() { if (mode === 'play' || mode === 'pause') setCam((camMode + 1) % CAMS.length); }
  function toggleSound() { opt.sound = !opt.sound; A.setOn(opt.sound); $('bSnd').classList.toggle('on', opt.sound); save(); }

  // ---------- Anzeigen ----------
  function hudText() {
    const s = run.s, d = run.def;
    $('jobT').textContent = s.title || d.name; $('jobX').textContent = s.text || d.short; $('jobB').style.width = Math.round(U.clamp(d.id === 'graben' ? s.prog / 0.9 : d.id === 'grube' ? s.prog / 0.93 : s.prog || 0, 0, 1) * 100) + '%';
    $('jobTime').textContent = 'Zeit ' + U.fmtTime(run.t);
    $('cRpm').textContent = Math.round(M.rpm / 10) * 10; $('cLoadB').style.width = Math.round(M.engLoad * 100) + '%';
    $('cFill').textContent = U.fmtNum(M.load, 1); $('cFillB').style.width = Math.round(U.clamp(M.load / (M.cap * 1.3), 0, 1) * 100) + '%';
    const hTip = M.tip.y - T.h0(M.tip.x, M.tip.z), tt = $('tTip');
    $('cTip').textContent = (hTip >= 0.005 ? '+' : hTip <= -0.005 ? '−' : '') + U.fmtNum(Math.abs(hTip), 2);
    let cls = 'tile';
    if (d.id === 'graben') { const r = d.rect, inR = M.tip.x > r[0] - 0.3 && M.tip.x < r[2] + 0.3 && M.tip.z > r[1] - 0.3 && M.tip.z < r[3] + 0.3; if (inR && hTip < -0.3) cls += hTip < -d.depth - 0.18 ? ' bad' : hTip < -d.depth + 0.12 ? ' good' : ''; }
    tt.className = cls;
    const on = K.state !== 'away'; $('tTruck').hidden = !on;
    if (on) { $('cTruck').textContent = U.fmtNum(K.load, 1); $('cTruckB').style.width = Math.round(U.clamp(K.load / BG.Truck.FULL, 0, 1) * 100) + '%'; $('tTruck').className = 'tile' + (K.load >= BG.Truck.FULL ? ' good' : ''); }
  }
  function labels() {
    document.body.classList.toggle('touch', I.device === 'touch');
    $('lblBoomU').innerHTML = (opt.simple ? 'Heben' : 'Senken') + ' <kbd>↑</kbd>'; $('lblBoomD').innerHTML = (opt.simple ? 'Senken' : 'Heben') + ' <kbd>↓</kbd>';
    $('hBoomX').textContent = opt.simple ? 'Ausleger heben / senken' : 'Ausleger senken / heben';
    $('kY').textContent = I.keyY; $('hY').textContent = I.keyY;
    $('ctlNote').textContent = opt.simple ? 'Einfach: Pfeil hoch hebt den Ausleger, Pfeil runter senkt ihn.' : 'Wie im echten Bagger: Hebel nach vorn (Pfeil hoch) senkt den Ausleger, ziehen hebt ihn.';
  }
  function seg(id, val, fn) {
    const el = $(id), set = (v) => { for (const b of el.children) b.classList.toggle('on', b.dataset.v === String(v)); };
    set(val); el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); fn(b.dataset.v); });
  }
  function drawMenu() {
    $('jobs').innerHTML = LIST.map((m, i) => { const b = best[m.id];
      return '<button type="button" class="job' + (m.id === opt.job ? ' on' : '') + '" data-id="' + m.id + '"><span class="n">' + (i + 1) + '</span><span class="t">' + U.esc(m.name) + '</span><span class="s">' + U.esc(m.short) + '</span>' +
        '<span class="st">' + (m.free ? '' : '<span class="stars"><b>' + '★'.repeat(b ? b.stars : 0) + '</b>' + '★'.repeat(3 - (b ? b.stars : 0)) + '</span>' + (b ? '<br>' + U.fmtTime(b.time) : '')) + '</span></button>'; }).join('');
    $('brief').textContent = (LIST.find((m) => m.id === opt.job) || LIST[0]).brief;
  }

  // ---------- ein Rechenschritt ----------
  const env = { T: null, fx: null, catch: null, travelBlocked: null,
    solid: null, lie: null, carry: null, solidDust: null,
    onHit(v) { A.clunk(U.clamp((v || 0) / 4, 0.25, 1)); say('Angestoßen! Vorsicht mit ' + (S.name || 'dem Hindernis') + '.', 'warn'); },
    onLand(vol, metal) { if (thudT <= 0) { A.thud(vol, metal); thudT = 0.07; } } };
  function step(dt) {
    S.begin(); M.step(dt, I.axes, env); K.update(dt, T, S.gap); fx.update(dt, env); T.relax(T.passes);
    run.tick(dt);
    thudT -= dt; heelCool -= dt;
    heelT = M.heel > 0.7 ? heelT + dt : 0;
    if (heelT > 0.9 && heelCool <= 0) { say('Der Löffelrücken sitzt auf. Löffel weiter öffnen oder den Ausleger etwas heben.', 'warn'); heelCool = 14; heelT = 0; }
    if (run.over && resultT < 0 && !run.def.free) resultT = 1.6;
    if (resultT > 0 && (resultT -= dt) <= 0) { resultT = 0; showResult(); }
  }

  // ---------- Schleife ----------
  let last = 0, acc = 0, hudT = 0, lastDev = '';
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000 || 0.016)); last = now;
    perf(dt); I.update(dt);
    if (mode === 'play') { acc += dt; let n = 0; while (acc >= STEP && n < 4) { step(STEP); acc -= STEP; n++; } if (n === 4) acc = 0; }
    T.sync();
    M.depth = M.tip.y - T.h0(M.tip.x, M.tip.z); M.model.drawScreen(M, dt, camMode === 1);
    updateCamera(dt);
    W.update(camera, M.x, M.z);
    BG.Gfx.u.uTime.value += dt;
    post.render(scene, camera);
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
    if (mode === 'play' || mode === 'result') {
      if ((hudT -= dt) <= 0) { hudT = 0.1; hudText(); if (I.device !== lastDev) { lastDev = I.device; labels(); } }
      const dK = K.state === 'away' ? 999 : Math.hypot(K.x - M.x, K.z - M.z);
      A.update({ rpm: M.rpm, load: M.engLoad, flow: Math.min(1.9, M.demand), swing: Math.abs(M.swingVel), resist: M.resist, pour: M.pour, track: (Math.abs(M.vL) + Math.abs(M.vR)) / 2, truckV: Math.abs(K.v), truckD: dK, cab: camMode === 1 });
    }
  }

  // ---------- Aufbau ----------
  const tick = () => new Promise((r) => setTimeout(r, 30));
  async function boot() {
    const lt = $('loadT');
    if (!window.THREE) { lt.textContent = 'Die 3D-Bibliothek konnte nicht geladen werden. Bitte Seite neu laden.'; return; }
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
    catch (e) { lt.textContent = 'Dein Browser kann hier leider keine 3D-Grafik (WebGL) anzeigen.'; return; }
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    U.maxAniso = renderer.capabilities.getMaxAnisotropy();
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.25, 3000);
    lt.textContent = 'Oberflächen werden gemalt …'; await tick();
    await BG.Gfx.loadPhotos((p) => { lt.textContent = 'Fotos von Erde, Gras und Rinde werden geladen … ' + Math.round(p * 100) + ' %'; });
    BG.Gfx.initMaterials();
    fx = BG.FX.create(scene); T = BG.Terrain.create(scene);
    lt.textContent = 'Der Bagger wird zusammengebaut …'; await tick();
    M = BG.Machine.create(scene); K = BG.Truck.create(scene, fx);
    lt.textContent = 'Die Baustelle wird eingerichtet …'; await tick();
    W = BG.World.create(scene, renderer, T, fx);
    S = BG.Solid.create(T, M, K, W);
    post = BG.Post.create(renderer);
    A = BG.Audio.create(); A.on = opt.sound; I = BG.Input.create(canvas); I.simple = !!opt.simple; I.enabled = false;
    I.bind({ joyL: $('joyL'), joyR: $('joyR'), trkL: $('trkL'), trkR: $('trkR') });
    Object.assign(env, { T, fx, solid: S.hit, lie: S.lie, carry: S.carry, solidDust: S.dust, catch: K.catch, travelBlocked: (x, z) => W.blocked(x, z) || K.blocks(x, z, 2.3) });
    K.onHonk = (why) => { A.truckHorn(); say(why === 'over' ? 'Der Laster wartet: erst den Löffel von der Ladefläche wegheben.' : 'Der Laster kommt nicht vorbei. Bitte die Fahrspur freimachen.', 'warn'); };
    K.onLand = (vol, empty) => env.onLand(vol, empty);
    ctx = { T, M, K, W, fx, scene, say, chime: (g) => A.chime(g), device: () => I.device, keyY: () => I.keyY, onTruck: (e) => { if (e === 'arrive') A.brake(); } };
    applyQ(); applySky();
    if (!LIST.some((m) => m.id === opt.job)) opt.job = LIST[0].id;
    prepare(opt.job);

    // Bedienung
    I.onAction = (n) => {
      if (n === 'pause') { if (!$('help').hidden) closeHelp(); else if (mode === 'play') pause(true); else if (mode === 'pause') pause(false); return; }
      if (n === 'mute') return toggleSound();
      if (mode !== 'play') return;
      if (n === 'horn') horn(); else if (n === 'cam') nextCam(); else if (n === 'lights') setLights(!lights); else if (n === 'truck') run.truck();
      else if (n === 'reset') { const s = run.def.start; M.place(T, s[0], s[1], s[2], s[3]); cam.snap = true; say('Bagger steht wieder am Startplatz.', ''); }
    };
    I.onLayout = labels;
    const click = (id, fn) => $(id).addEventListener('click', (e) => { if (e.currentTarget.blur) e.currentTarget.blur(); fn(e); });
    click('bStart', startGame); click('bCam', nextCam); click('bHorn', horn); click('bTruck', () => run.truck()); click('bLight', () => setLights(!lights)); click('bSnd', toggleSound); click('bPause', () => pause(true));
    click('pGo', () => pause(false)); click('pRestart', () => { used = true; startGame(); }); click('pEnd', toMenu);
    click('rAgain', () => { used = true; startGame(); }); click('rMenu', toMenu);
    click('rNext', () => { const i = LIST.indexOf(run.def); opt.job = LIST[Math.min(LIST.length - 1, i + 1)].id; save(); used = true; startGame(); });
    const openHelp = (from) => { helpFrom = from; $('help').hidden = false; }, closeHelp = () => { $('help').hidden = true; };
    click('bHelp', () => openHelp('menu')); click('pHelp', () => openHelp('pause')); click('hOk', closeHelp);
    $('jobs').addEventListener('click', (e) => { const b = e.target.closest('.job'); if (!b) return; opt.job = b.dataset.id; save(); drawMenu(); prepare(opt.job); });
    seg('oSky', opt.sky, (v) => { opt.sky = v; save(); applySky(); });
    seg('oCtl', opt.simple ? 1 : 0, (v) => { opt.simple = v === '1'; I.simple = opt.simple; save(); labels(); });
    seg('oQ', opt.q, (v) => { opt.q = v; save(); applyQ(); });
    $('bSnd').classList.toggle('on', opt.sound);
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(true); });
    labels(); drawMenu();
    setMode('menu'); $('menu').hidden = false;
    try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ job: opt.job })); } catch (e) { /* egal */ }
    window.BGapp = { get M() { return M; }, get T() { return T; }, get K() { return K; }, get I() { return I; }, get S() { return S; }, get W() { return W; }, fx, env, cam, get run() { return run; }, get mode() { return mode; }, start: startGame, setCam, setQ, post, step };
    last = performance.now(); requestAnimationFrame(frame);
    await tick(); $('loader').classList.add('out'); setTimeout(() => { $('loader').hidden = true; }, 700);
  }
  boot().catch((e) => { showErr(e && e.message ? e.message : String(e)); $('loader').hidden = true; });
})();
