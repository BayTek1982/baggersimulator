/* Bagger-Simulator – Aufträge: Einweisung, Graben ausheben, Laster beladen, Grube verfüllen, freies Baggern */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U;
  const { N, CS, HALF, A } = BG.Terrain;
  const idx = (v) => Math.round((v + HALF) / CS);
  // alle Gitterpunkte eines Rechtecks besuchen (ohne etwas zu verändern)
  function cells(x0, z0, x1, z1, fn) {
    const i0 = Math.max(1, idx(x0)), i1 = Math.min(N - 2, idx(x1)), j0 = Math.max(1, idx(z0)), j1 = Math.min(N - 2, idx(z1));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, -HALF + i * CS, -HALF + j * CS);
  }
  const settle = (T, n) => { for (let i = 0; i < n; i++) if (!T.relax(T.fine ? 8 : 5)) break; };

  // aufgesprühte Markierung mit Pflöcken; folgt dem Boden
  function marker(c, x0, z0, x1, z1, color) {
    const g = new THREE.Group(), pts = [], W = 0.035;
    const seg = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12), dx = (bx - ax) / n, dz = (bz - az) / n, l = Math.hypot(dx, dz), nx = (-dz / l) * W, nz = (dx / l) * W;
      let w0 = 0.9;
      for (let i = 0; i < n; i++) { const x = ax + dx * i, z = az + dz * i, w1 = 0.75 + U.hash2(i, pts.length) * 0.5; pts.push([x - nx * w0, z - nz * w0], [x + nx * w0, z + nz * w0], [x + dx - nx * w1, z + dz - nz * w1], [x + dx + nx * w1, z + dz + nz * w1]); w0 = w1; } };
    seg(x0, z0, x1, z0); seg(x1, z0, x1, z1); seg(x1, z1, x0, z1); seg(x0, z1, x0, z0);
    const pos = new Float32Array(pts.length * 3), ind = [];
    for (let q = 0; q < pts.length / 4; q++) ind.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(ind);
    const line = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: U.col(color).multiplyScalar(0.85), emissive: U.col(color), emissiveIntensity: 0.06, roughness: 0.95, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.frustumCulled = false; line.receiveShadow = true; g.add(line);
    const nrm = new Float32Array(pts.length * 3); for (let i = 0; i < pts.length; i++) nrm[i * 3 + 1] = 1; geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    // gesprühte Farbe: mal dicker, mal dünner, am Rand auslaufend
    const col = new Float32Array(pts.length * 4); for (let i = 0; i < pts.length; i++) { const v = 0.6 + 0.4 * U.noise2(pts[i][0] * 3.1, pts[i][1] * 3.1); col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 1; col[i * 4 + 3] = v; } geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const wood = [], tape = [];
    for (const [x, z] of [[x0 - 0.3, z0 - 0.3], [x1 + 0.3, z0 - 0.3], [x1 + 0.3, z1 + 0.3], [x0 - 0.3, z1 + 0.3]]) { const y = c.T.h(x, z); wood.push(U.box(0.045, 0.95, 0.045, x, y + 0.4, z)); tape.push(U.box(0.05, 0.16, 0.05, x, y + 0.79, z)); }
    g.add(new THREE.Mesh(U.merge(wood), new THREE.MeshStandardMaterial({ color: U.col(0xb89a6a), roughness: 0.9 })), new THREE.Mesh(U.merge(tape), new THREE.MeshStandardMaterial({ color, roughness: 0.6 })));
    g.children.forEach((m) => { m.castShadow = m !== line; });
    c.scene.add(g);
    // die Farbe ist auf den Boden gesprüht: wo gegraben oder zugeschüttet wird, ist sie weg
    const mk = { g, refresh() {
      for (let q = 0; q < pts.length; q += 4) {
        let gone = false;
        for (let i = q; i < q + 4; i++) { const p = pts[i], k = Math.round((p[1] + HALF) / CS) * N + Math.round((p[0] + HALF) / CS); for (const o of [0, 1, -1, N, -N]) if (c.T.orig[k + o] - c.T.base[k + o] > 0.05 || c.T.loose[k + o] > 0.1) gone = true; }
        for (let i = q; i < q + 4; i++) { pos[i * 3] = pts[i][0]; pos[i * 3 + 1] = gone ? -90 : c.T.h(pts[i][0], pts[i][1]) + 0.02; pos[i * 3 + 2] = pts[i][1]; }
      }
      geo.attributes.position.needsUpdate = true; },
      dispose() { c.scene.remove(g); g.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); } };
    mk.refresh(); return mk;
  }
  const keys = (c, kbd, pad, touch) => (c.device() === 'pad' ? pad : c.device() === 'touch' ? touch : kbd.replace('{Z}', c.keyY()));
  const m3 = (v) => U.fmtNum(v, 1) + ' m³';

  const LIST = [
    // ---------------------------------------------------------------- Einweisung
    { id: 'einweisung', name: 'Einweisung', short: 'Alle Hebel in Ruhe kennenlernen', goal: 300, start: [0, 2, 0, 0],
      brief: 'Dein erster Tag auf dem Bagger. Du probierst jeden Hebel einmal aus und nimmst zum Schluss eine Schaufel Erde auf.',
      setup(c) { return { step: 0, hold: 0, a0: null }; },
      steps: [
        { t: 'Oberwagen schwenken', k: (c) => keys(c, 'Tasten A und D', 'Linker Stick nach links und rechts', 'Linker Hebel nach links und rechts'), ok: (c, s) => Math.abs(c.M.swing) > 0.7 },
        { t: 'Ausleger heben und senken', k: (c) => keys(c, 'Pfeil ↓ hebt, Pfeil ↑ senkt (wie am echten Hebel)', 'Rechter Stick: ziehen hebt, drücken senkt', 'Rechter Hebel: ziehen hebt, drücken senkt'), ok: (c, s) => (s.acc += Math.abs(c.M.al - s.last), (s.last = c.M.al), s.acc > 0.7), init: (c, s) => { s.acc = 0; s.last = c.M.al; } },
        { t: 'Stiel ausfahren und heranziehen', k: (c) => keys(c, 'Taste W fährt aus, Taste S zieht heran', 'Linker Stick: drücken fährt aus, ziehen holt heran', 'Linker Hebel: drücken fährt aus, ziehen holt heran'), ok: (c, s) => (s.acc += Math.abs(c.M.th2 - s.last), (s.last = c.M.th2), s.acc > 1.1), init: (c, s) => { s.acc = 0; s.last = c.M.th2; } },
        { t: 'Löffel schließen und öffnen', k: (c) => keys(c, 'Pfeil ← schließt, Pfeil → öffnet', 'Rechter Stick: links schließt, rechts öffnet', 'Rechter Hebel: links schließt, rechts öffnet'), ok: (c, s) => (s.acc += Math.abs(c.M.th3 - s.last), (s.last = c.M.th3), s.acc > 1.6), init: (c, s) => { s.acc = 0; s.last = c.M.th3; } },
        { t: 'Ein Stück fahren', k: (c) => keys(c, 'T und {Z} = beide Ketten vorwärts, G und H = rückwärts. Nur eine Kette lenkt.', 'LT und RT = Ketten vorwärts, LB und RB = rückwärts', 'Die beiden schmalen Schieber sind die Ketten'), ok: (c, s) => c.M.moved - s.m0 > 4, init: (c, s) => { s.m0 = c.M.moved; } },
        { t: 'Eine Schaufel Erde aufnehmen', k: () => 'Löffel öffnen, Zähne in den Boden senken, Stiel heranziehen, dabei Löffel schließen, dann heben', ok: (c, s) => c.M.load > 0.6 && !c.M.inGround && c.M.tip.y > c.T.h(c.M.tip.x, c.M.tip.z) + 0.8 },
        { t: 'Zur Seite schwenken und auskippen', k: () => 'Schwenken, dann den Löffel ganz öffnen', ok: (c, s) => c.M.load < 0.05 && Math.abs(U.wrapPi(c.M.swing - s.sw0)) > 0.5, init: (c, s) => { s.sw0 = c.M.swing; } },
      ],
      tick(c, s, dt) {
        const st = this.steps[s.step];
        if (!st) { s.done = true; return; }
        if (s.a0 !== s.step) { s.a0 = s.step; if (st.init) st.init(c, s); }
        s.title = 'Schritt ' + (s.step + 1) + ' von ' + this.steps.length + ': ' + st.t; s.text = st.k(c); s.prog = s.step / this.steps.length;
        if (st.ok(c, s)) { s.step++; c.chime(true); if (s.step < this.steps.length) c.say('Gut! Weiter mit: ' + this.steps[s.step].t, 'ok'); }
      },
      result(c, s, t) { return { stars: 3, rows: [['Zeit', U.fmtTime(t)], ['Schritte', this.steps.length + ' von ' + this.steps.length]] }; } },

    // ---------------------------------------------------------------- Graben
    { id: 'graben', name: 'Graben ausheben', short: '5 m lang, 1,20 m tief – für eine Leitung', goal: 420, start: [0, 0, 0, 0], depth: 1.2, rect: [4.6, -0.7, 9.6, 0.7],
      brief: 'Für eine Wasserleitung brauchst du einen Graben: 5 m lang, 1,40 m breit, 1,20 m tief. Die Erde legst du seitlich ab. Die Anzeige «Spitze» zeigt, wie tief die Zähne gerade sind.',
      setup(c) { const r = this.rect; return { mk: marker(c, r[0], r[1], r[2], r[3], 0xff4a1c), chk: 0, prog: 0, target: this.depth }; },
      measure(c, s) {
        const r = this.rect, D = this.depth, T = c.T; let sum = 0, n = 0, dev = 0, out = 0;
        cells(r[0] + 0.1, r[1] + 0.1, r[2] - 0.1, r[3] - 0.1, (k) => { const d = T.orig[k] - (T.base[k] + T.loose[k]); sum += U.clamp(d / D, 0, 1); dev += Math.abs(T.orig[k] - T.base[k] - D); n++; });
        cells(r[0] - 4, r[1] - 4, r[2] + 4, r[3] + 4, (k, x, z) => { if ((x < r[0] - 0.5 || x > r[2] + 0.5 || z < r[1] - 0.5 || z > r[3] + 0.5) && T.orig[k] - T.base[k] > 0.15) out += A; });
        s.prog = sum / n; s.dev = dev / n; s.out = out;
      },
      tick(c, s, dt) {
        if ((s.chk -= dt) <= 0) { s.chk = 0.3; this.measure(c, s); s.mk.refresh(); }
        s.title = 'Graben: ' + Math.round(Math.min(1, s.prog / 0.9) * 100) + ' % fertig'; s.text = 'Innerhalb der Markierung 1,20 m tief ausheben. Erde seitlich ablegen.';
        if (s.prog >= 0.9) s.done = true;
      },
      result(c, s, t) {
        this.measure(c, s); const exact = s.dev < 0.2, clean = s.out < 2.5;
        return { stars: 1 + (t < this.goal ? 1 : 0) + (exact && clean ? 1 : 0), rows: [['Zeit', U.fmtTime(t) + ' (Ziel ' + U.fmtTime(this.goal) + ')'], ['Sohle: Abweichung', Math.round(s.dev * 100) + ' cm' + (exact ? ' – sauber' : ' – zu uneben')], ['Daneben gebaggert', U.fmtNum(s.out, 1) + ' m²' + (clean ? '' : ' – zu viel')]] };
      } },

    // ---------------------------------------------------------------- Laster
    { id: 'laster', name: 'Laster beladen', short: 'Zwei Kipper mit je 7 m³ füllen', goal: 480, start: [0, -10.5, 0, 0], trucks: 2,
      brief: 'Der Erdhaufen muss weg. Links von dir hält der Kipper. Füll ihn mit 7 m³ und hup ihn dann los – der nächste kommt gleich. Nicht gegen den Laster stoßen!',
      setup(c) {
        c.T.pile(7.2, -8.6, 3.7, 2.5); settle(c.T, 160);
        c.K.call(0.85, c.T.ROAD_Z);
        return { done: 0, sum: 0, told: false, next: -1, prog: 0 };
      },
      road(c) { let v = 0; cells(-12, c.T.ROAD_Z - c.T.ROAD_W, 12, c.T.ROAD_Z + c.T.ROAD_W, (k) => { v += c.T.loose[k] * A; }); return v; },
      tick(c, s, dt) {
        const K = c.K, F = BG.Truck.FULL;
        if (K.state === 'wait' && K.load >= F && !s.told) { s.told = true; c.say('Der Laster ist voll – hupen!', 'ok'); c.chime(true); }
        // der nächste kommt erst, wenn der volle Laster wirklich weg ist
        if (s.next > 0) { s.next = Math.max(1e-3, s.next - dt); if (s.next <= 1e-3 && K.state === 'away') { s.next = 0; K.call(0.85, c.T.ROAD_Z); s.told = false; } }
        s.prog = U.clamp((s.sum + (K.state === 'wait' || K.state === 'in' ? Math.min(K.load, F) : 0)) / (this.trucks * F), 0, 1);
        s.title = 'Laster ' + Math.min(this.trucks, s.done + 1) + ' von ' + this.trucks + ': ' + (K.state === 'wait' ? m3(K.load) + ' von ' + m3(F) : K.state === 'in' ? 'fährt vor …' : 'fährt ab …');
        s.text = K.state === 'wait' && K.load >= F ? 'Voll! ' + keys(c, 'Leertaste = Hupe', 'A-Knopf = Hupe', 'Hupe antippen') : 'Erde vom Haufen auf die Ladefläche kippen.';
      },
      honk(c, s) {
        const K = c.K; if (K.state !== 'wait') return;
        if (K.load < 2) { c.say('Der Laster ist noch fast leer.', 'warn'); return; }
        s.sum += Math.min(K.load, BG.Truck.FULL); s.loads = (s.loads || []).concat(K.load); s.done++; K.leave();
        if (s.done >= this.trucks) s.finish = 2.5; else { s.next = 9; c.say('Der nächste Laster ist unterwegs.', 'ok'); }
      },
      event(c, s, e) { if (e === 'arrive') c.say('Laster steht bereit.', 'ok'); },
      after(c, s, dt) { if (s.finish > 0 && (s.finish -= dt) <= 0) s.done2 = true; },
      result(c, s, t) {
        const avg = s.sum / this.trucks, road = this.road(c), full = avg >= 6.8, clean = road < 0.6 && c.M.hits === 0;
        return { stars: 1 + (t < this.goal ? 1 : 0) + (full && clean ? 1 : 0), rows: [['Zeit', U.fmtTime(t) + ' (Ziel ' + U.fmtTime(this.goal) + ')'], ['Ladung im Schnitt', m3(avg) + (full ? ' – voll' : ' – nicht ganz voll')], ['Auf der Straße verschüttet', m3(road)], ['Angestoßen', c.M.hits + ' mal']] };
      } },

    // ---------------------------------------------------------------- Grube
    { id: 'grube', name: 'Grube verfüllen', short: 'Alte Baugrube mit dem Haufen schließen', goal: 420, start: [0, 2.2, 0, 0], rect: [5.2, -1.6, 8.6, 1.0], depth: 1.3,
      brief: 'Die Leitung liegt, die Grube kann zu. Nimm die Erde vom Haufen daneben, füll die Grube und zieh die Fläche mit dem Löffel glatt.',
      setup(c) {
        const r = this.rect; c.T.pit(r[0], r[1], r[2], r[3], this.depth); c.T.pile(7.0, 5.6, 3.2, 2.4); settle(c.T, 160);
        const s = { mk: marker(c, r[0] - 0.5, r[1] - 0.5, r[2] + 0.5, r[3] + 0.5, 0x2aa2ff), chk: 0, prog: 0 }; this.measure(c, s); s.v0 = s.hollow; return s;
      },
      measure(c, s) { const r = this.rect, T = c.T; let v = 0, dev = 0, n = 0; cells(r[0] - 0.4, r[1] - 0.4, r[2] + 0.4, r[3] + 0.4, (k) => { const d = T.orig[k] - (T.base[k] + T.loose[k]); if (d > 0) v += d * A; dev += Math.abs(d); n++; }); s.hollow = v; s.dev = dev / n; },
      tick(c, s, dt) {
        if ((s.chk -= dt) <= 0) { s.chk = 0.3; this.measure(c, s); s.mk.refresh(); s.prog = U.clamp(1 - s.hollow / s.v0, 0, 1); }
        s.title = 'Grube: ' + Math.round(Math.min(1, s.prog / 0.93) * 100) + ' % gefüllt'; s.text = 'Erde vom Haufen in die Grube kippen. Zum Schluss mit dem Löffel glatt ziehen.';
        if (s.prog >= 0.93) s.done = true;
      },
      result(c, s, t) { this.measure(c, s); const flat = s.dev < 0.14; return { stars: 1 + (t < this.goal ? 1 : 0) + (flat ? 1 : 0), rows: [['Zeit', U.fmtTime(t) + ' (Ziel ' + U.fmtTime(this.goal) + ')'], ['Ebenheit', '± ' + Math.round(s.dev * 100) + ' cm' + (flat ? ' – schön glatt' : ' – noch bucklig')]] }; } },

    // ---------------------------------------------------------------- frei
    { id: 'frei', name: 'Freies Baggern', short: 'Ohne Auftrag und ohne Uhr', goal: 0, start: [0, -6, 0, 0], free: true,
      brief: 'Die Baustelle gehört dir. Grab Löcher, schütte Haufen auf und ruf dir einen Kipper, wann du willst.',
      setup(c) { c.T.pile(8, 3, 3, 2.1); settle(c.T, 140); return { prog: 0, away: 0 }; },
      tick(c, s, dt) {
        const K = c.K;
        s.title = 'Freies Baggern'; s.prog = K.state === 'wait' ? U.clamp(K.load / BG.Truck.FULL, 0, 1) : 0;
        s.text = K.state === 'away' ? keys(c, 'Taste N ruft einen Kipper auf die Straße.', 'Taste N oder der Knopf «Laster» ruft einen Kipper.', 'Der Knopf «Laster» ruft einen Kipper.') : K.state === 'wait' ? 'Kipper: ' + m3(K.load) + ' geladen. Hupen schickt ihn weg.' : 'Kipper unterwegs …';
      },
      honk(c, s) { if (c.K.state === 'wait') { s.away += c.K.load; c.K.leave(); } },
      truck(c, s) { if (c.K.state === 'away') { c.K.call(U.clamp(c.M.x + 0.85, -14, 14), c.T.ROAD_Z); c.say('Kipper ist unterwegs.', 'ok'); } },
      result(c, s, t) { return { stars: 0, rows: [['Zeit', U.fmtTime(t)], ['Abgefahren', m3(s.away)]] }; } },
  ];

  // einen Auftrag starten: Gelände herrichten, Bagger hinstellen
  function start(id, c) {
    const def = LIST.find((m) => m.id === id) || LIST[0];
    c.T.reset(); c.fx.clear(); c.K.reset();
    const s = def.setup(c);
    c.T.sync(true);
    c.M.place(c.T, def.start[0], def.start[1], def.start[2], def.start[3]);
    const run = { def, s, t: 0, over: false };
    c.K.onEvent = (e) => { if (def.event) def.event(c, s, e); if (c.onTruck) c.onTruck(e); };
    run.tick = function (dt) {
      if (run.over) return;
      run.t += dt; def.tick(c, s, dt); if (def.after) def.after(c, s, dt);
      if (s.done === true || s.done2) { run.over = true; run.result = def.result(c, s, run.t); }
    };
    run.honk = () => { if (def.honk && !run.over) def.honk(c, s); };
    run.truck = () => { if (def.truck && !run.over) def.truck(c, s); };
    run.finish = () => { run.over = true; run.result = def.result(c, s, run.t); return run.result; };
    run.dispose = () => { if (s.mk) s.mk.dispose(); c.K.onEvent = null; };
    return run;
  }
  BG.Missions = { LIST, start };
})();
