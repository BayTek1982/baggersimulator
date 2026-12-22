/* Bagger-Simulator – Dreiachs-Kipper: fährt vor, wird beladen, fährt ab */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  const BED = { x0: -3.3, x1: 1.6, z0: -1.12, z1: 1.12, y0: 1.5, y1: 2.4 }, NX = 27, NZ = 13;
  const DX = (BED.x1 - BED.x0) / (NX - 1), DZ = (BED.z1 - BED.z0) / (NZ - 1), CA = DX * DZ, TAL = Math.tan(U.rad(39)) * DX;             // frisch gekippte, feuchte Erde steht etwas steiler
  const FULL = 7.0, WR = 0.52, CABS = [0xd9dcdf, 0x1f5fa8, 0xb3261e, 0xe07a12, 0x2e7d4f];
  // feste Teile zum Anstoßen: [x0, x1, y0, y1, z0, z1]
  const BOXES = [[2.2, 3.95, 0.4, 2.98, -1.25, 1.25], [-3.5, 2.2, 0.4, BED.y0, -1.25, 1.25], [-3.42, 1.72, BED.y0, BED.y1, -1.26, -1.1], [-3.42, 1.72, BED.y0, BED.y1, 1.1, 1.26], [1.58, 1.74, BED.y0, BED.y1 + 0.25, -1.26, 1.26], [-3.44, -3.28, BED.y0, BED.y1, -1.26, 1.26]];

  function build() {
    const g = new THREE.Group(), P = () => ({ paint: [], matte: [], steel: [] }), put = (s, k, hex, geo) => s[k].push(U.tint(geo, hex));
    const flush = (parent, s, mats) => { for (const k in s) if (s[k].length) parent.add(U.mesh(s[k], (mats && mats[k]) || Gf.mat[k])); };
    const BLACK = 0x141516, FRAME = 0x2a2c2f, BODY = 0x4a4d50;
    // Fahrgestell
    const s = P();
    for (const z of [-0.42, 0.42]) put(s, 'paint', FRAME, U.box(7.1, 0.26, 0.09, 0.1, 0.95, z));
    for (const x of [-3.0, -1.6, 0.2, 1.6]) put(s, 'paint', FRAME, U.box(0.1, 0.2, 0.84, x, 0.95, 0));
    put(s, 'steel', 0x8b8d8f, U.cyl(0.3, 0.9, 0.6, 0.72, 1.0, 'x', 18));
    // Tank und Batteriekasten hängen mit Konsolen und Spannbändern am Rahmen
    for (const x of [0.32, 0.88]) { put(s, 'matte', BLACK, U.cyl(0.308, 0.045, x, 0.72, 1.0, 'x', 20)); put(s, 'paint', FRAME, U.box(0.07, 0.34, 0.3, x, 0.86, 0.58)); put(s, 'paint', FRAME, U.box(0.07, 0.07, 0.62, x, 0.45, 0.72)); put(s, 'paint', FRAME, U.box(0.07, 0.42, 0.06, x, 0.66, 0.46)); }
    put(s, 'matte', BLACK, U.cyl(0.05, 0.05, 0.6, 1.03, 1.05, 'y', 12)); put(s, 'steel', 0x8b8d8f, U.cyl(0.3, 0.02, 0.145, 0.72, 1.0, 'x', 18, 0.27)); put(s, 'steel', 0x8b8d8f, U.cyl(0.3, 0.02, 1.055, 0.72, 1.0, 'x', 18, 0.27));
    put(s, 'matte', BLACK, U.rbox(0.5, 0.5, 0.5, 0.05, 0.5, 0.72, -1.0)); for (const x of [0.34, 0.66]) put(s, 'paint', FRAME, U.box(0.06, 0.08, 0.5, x, 0.93, -0.66));
    put(s, 'steel', 0x55504a, U.cyl(0.07, 1.9, 2.05, 2.2, -0.95, 'y', 12)); put(s, 'steel', 0x55504a, U.cyl(0.1, 0.5, 2.05, 1.5, -0.95, 'y', 12));
    for (const x of [-1.35, -2.7]) { put(s, 'matte', BLACK, U.cyl(0.11, 2.0, x, WR, 0, 'z', 10)); put(s, 'matte', BLACK, U.rbox(0.42, 0.34, 0.42, 0.1, x, WR, 0)); }
    put(s, 'matte', BLACK, U.cyl(0.08, 2.1, 2.75, WR, 0, 'z', 10));
    for (const z of [-1, 1]) { put(s, 'matte', BLACK, U.box(2.75, 0.04, 0.66, -2.02, 1.16, z * 0.93)); put(s, 'matte', BLACK, U.box(0.04, 0.34, 0.66, -3.4, 1.0, z * 0.93)); put(s, 'matte', BLACK, U.box(0.04, 0.34, 0.66, -0.65, 1.0, z * 0.93)); }
    put(s, 'paint', FRAME, U.box(0.08, 0.12, 2.4, -3.6, 0.62, 0)); for (const z of [-0.7, 0.7]) put(s, 'paint', FRAME, U.box(0.08, 0.4, 0.08, -3.58, 0.8, z));
    // Mulde
    const bw = 0.07;
    put(s, 'paint', BODY, U.box(5.06, 0.1, 2.38, -0.85, BED.y0 - 0.05, 0));
    for (const z of [-1, 1]) {
      put(s, 'paint', BODY, U.box(5.06, 0.9, bw, -0.85, BED.y0 + 0.45, z * 1.19));
      put(s, 'paint', BODY, U.rbox(5.1, 0.1, 0.12, 0.03, -0.85, BED.y1, z * 1.19));
      for (let i = 0; i < 6; i++) put(s, 'paint', BODY, U.box(0.09, 0.84, 0.05, -3.1 + i * 0.86, BED.y0 + 0.42, z * 1.245));
    }
    put(s, 'paint', BODY, U.box(bw, 1.15, 2.38, 1.66, BED.y0 + 0.575, 0)); put(s, 'paint', BODY, U.xf(U.box(0.75, 0.06, 2.38), 2.0, BED.y1 + 0.3, 0, 0, 0, 0.1));
    put(s, 'paint', BODY, U.box(bw, 0.9, 2.38, -3.36, BED.y0 + 0.45, 0)); for (const z of [-0.6, 0.6]) put(s, 'paint', BODY, U.box(0.05, 0.84, 0.09, -3.42, BED.y0 + 0.42, z));
    for (const x of [-2.6, -1.2, 0.2]) put(s, 'paint', FRAME, U.box(0.12, 0.16, 2.3, x, BED.y0 - 0.17, 0));
    put(s, 'steel', 0xb9bcc0, U.cyl(0.07, 1.3, 1.1, 1.2, 0, 'y', 12));
    for (const z of [-0.95, 0.95]) put(s, 'matte', 0x7a1512, U.rbox(0.05, 0.14, 0.32, 0.02, -3.63, 0.95, z));
    flush(g, s);
    // Fahrerhaus (Farbe wechselt von Laster zu Laster)
    const c = P();
    put(c, 'paint', 0xffffff, U.rbox(1.62, 1.95, 2.44, 0.14, 3.1, 1.98, 0));
    put(c, 'matte', BLACK, U.rbox(0.1, 0.5, 2.46, 0.04, 3.9, 0.72, 0)); put(c, 'matte', BLACK, U.box(0.05, 0.62, 1.5, 3.9, 1.38, 0));
    put(c, 'paint', 0xffffff, U.xf(U.box(0.34, 0.05, 2.3), 4.0, 2.86, 0, 0, 0, -0.35));
    for (const z of [-1, 1]) { put(c, 'matte', BLACK, U.rbox(1.1, 0.12, 0.5, 0.05, 2.75, 1.12, z * 1.02)); put(c, 'matte', BLACK, U.tube(3.75, 2.4, z * 1.24, 3.85, 2.35, z * 1.5, 0.018, 6)); put(c, 'matte', BLACK, U.rbox(0.06, 0.42, 0.2, 0.02, 3.86, 2.1, z * 1.5)); put(c, 'matte', BLACK, U.box(0.5, 0.03, 0.3, 3.1, 0.62, z * 1.1)); }
    put(c, 'matte', 0xe07a12, U.rbox(0.14, 0.1, 0.9, 0.03, 3.0, 3.0, 0));
    const paint = Gf.mat.paint.clone(); paint.onBeforeCompile = Gf.mat.paint.onBeforeCompile; paint.customProgramCacheKey = Gf.mat.paint.customProgramCacheKey;
    flush(g, c, { paint });
    const gl = [];
    gl.push(U.xf(new THREE.PlaneGeometry(2.12, 0.92), 3.916, 2.28, 0, 0, Math.PI / 2, 0));
    for (const z of [-1, 1]) gl.push(U.xf(new THREE.PlaneGeometry(0.86, 0.74), 3.3, 2.32, z * 1.224, 0, z > 0 ? 0 : Math.PI, 0));
    const glass = Gf.mat.glass.clone(); glass.opacity = 0.82; glass.color = U.col(0x0d1416); glass.side = THREE.FrontSide;
    g.add(new THREE.Mesh(U.merge(gl), glass));
    const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xfff0d0), emissiveIntensity: 1.6, roughness: 0.2 });
    for (const z of [-0.92, 0.92]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16).rotateY(Math.PI / 2), lamp); m.position.set(3.953, 0.78, z); g.add(m); }
    const plate = Gf.label(256, 56, (x, w, h) => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#111'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4); x.fillStyle = '#1d3f9a'; x.fillRect(4, 4, 26, h - 8); x.fillStyle = '#111'; x.font = 'bold 40px "Barlow Condensed", Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('KS · BG 2206', 40, h / 2 + 3, w - 50); });
    for (const [x, ry] of [[3.956, Math.PI / 2], [-3.645, -Math.PI / 2]]) { const m = Gf.decal(plate, 0.52, 0.114); m.position.set(x, x > 0 ? 0.6 : 0.62, 0); m.rotation.y = ry; g.add(m); }
    // Räder
    const prof = [[0.27, -0.15], [0.46, -0.158], [0.51, -0.125], [0.52, 0], [0.51, 0.125], [0.46, 0.158], [0.27, 0.15]].map((p) => new THREE.Vector2(p[0], p[1]));
    const tire = new THREE.LatheGeometry(prof, 22).rotateX(Math.PI / 2), wheels = [];
    const wheel = (x, z, dual) => {
      const w = new THREE.Group(), t = P();
      for (const dz of dual ? [-0.165, 0.165] : [0]) { put(t, 'matte', 0x18191a, tire.clone().translate(0, 0, dz)); put(t, 'steel', 0xa9acaf, U.cyl(0.275, 0.2, 0, 0, dz, 'z', 16)); }
      put(t, 'steel', 0x8d9093, U.cyl(0.12, dual ? 0.62 : 0.34, 0, 0, 0, 'z', 10));
      flush(w, t); w.position.set(x, WR, z); g.add(w); wheels.push(w);
    };
    for (const z of [-1.07, 1.07]) wheel(2.75, z, false);
    for (const x of [-1.35, -2.7]) for (const z of [-0.93, 0.93]) wheel(x, z, true);
    return { g, wheels, paint };
  }

  function create(scene, fx) {
    const md = build(), K = { g: md.g, BED, FULL, state: 'away', x: -90, z: 0, v: 0, load: 0, spilled: 0, stopX: 0, count: 0, wait: 0, bob: 0, bobV: 0, stuck: 0, honkT: 0 };
    scene.add(md.g); md.g.visible = false;
    // Ladung als kleines Höhenfeld auf der Ladefläche
    const hb = new Float32Array(NX * NZ), pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), idx = [];
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; idx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; pos[k * 3] = BED.x0 + i * DX; pos[k * 3 + 2] = BED.z0 + j * DZ; uv[k * 2] = i * DX * 0.6; uv[k * 2 + 1] = j * DZ * 0.6; }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); hg.setIndex(idx);
    const heap = new THREE.Mesh(hg, Gf.mat.soil); heap.castShadow = true; heap.receiveShadow = true; heap.visible = false; md.g.add(heap);
    let dirty = false, T = null;
    function relax() {
      for (let p = 0; p < 5; p++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
        const k = j * NX + i, h = hb[k]; if (h <= 0.001) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= NX || jj >= NZ) {                           // über die Bordwand: fällt daneben
            const over = h - (BED.y1 - BED.y0) - 0.12; if (over > 0.02) { const mv = Math.min(hb[k], over * 0.3); hb[k] -= mv; spill(BED.x0 + i * DX + di * 0.55, BED.z0 + j * DZ + dj * 0.5, mv * CA); }
            continue;
          }
          const df = hb[k] - hb[jj * NX + ii] - TAL; if (df > 0.01) { const mv = Math.min(hb[k], df * 0.22); hb[k] -= mv; hb[jj * NX + ii] += mv; }
        }
      }
    }
    function spill(lx, lz, vol) {
      const c = Math.cos(K.yaw || 0); K.load -= vol; K.spilled += vol;
      if (fx) fx.clod(K.x + lx * c, K.y + BED.y1 + 0.15, K.z + lz * c, 0, -0.5, lz > 0 ? 1.2 : lz < 0 ? -1.2 : 0, vol);
    }
    function sync() {
      for (let k = 0; k < NX * NZ; k++) pos[k * 3 + 1] = BED.y0 + Math.max(hb[k], 0) - (hb[k] < 0.01 ? 0.02 : 0) + (hb[k] > 0.05 ? (U.hash2(k, 7) - 0.5) * 0.045 + (U.noise2((k % NX) * 0.6, ((k / NX) | 0) * 0.6) - 0.5) * 0.06 : 0);
      hg.attributes.position.needsUpdate = true; hg.computeVertexNormals(); heap.visible = K.load > 0.02; dirty = false;
    }
    // fängt herabfallende Erde auf (Weltkoordinaten)
    K.catch = function (x, y, z, vol, vy) {
      if (K.state === 'away') return false;
      const lx = x - K.x, lz = z - K.z, ly = y - K.y;
      if (lx < BED.x0 - 0.05 || lx > BED.x1 + 0.05 || lz < BED.z0 - 0.05 || lz > BED.z1 + 0.05 || ly > BED.y1 + 1.4) return false;
      const fi = U.clamp((lx - BED.x0) / DX, 0, NX - 1.001), fj = U.clamp((lz - BED.z0) / DZ, 0, NZ - 1.001), i = fi | 0, j = fj | 0, u = fi - i, w = fj - j, k = j * NX + i;
      const h = hb[k] * (1 - u) * (1 - w) + hb[k + 1] * u * (1 - w) + hb[k + NX] * (1 - u) * w + hb[k + NX + 1] * u * w;
      if (ly > BED.y0 + h + 0.05) return false;
      if (ly < BED.y0 - 0.25) return false;
      const qv = vol / CA; hb[k] += qv * (1 - u) * (1 - w); hb[k + 1] += qv * u * (1 - w); hb[k + NX] += qv * (1 - u) * w; hb[k + NX + 1] += qv * u * w;
      K.load += vol; dirty = true; K.bobV -= vol * 0.5;
      if (K.onLand) K.onLand(vol, h < 0.06);
      if (fx && Math.random() < 0.12) fx.dust(x, K.y + BED.y0 + h + 0.3, z, 0.8, 0.3);
      return true;
    };
    // Eindringtiefe eines Punkts in feste Teile des Lasters
    K.solid = function (x, y, z) {
      if (K.state === 'away') return 0;
      const lx = x - K.x, ly = y - K.y, lz = z - K.z;
      if (lx < -3.7 || lx > 4.1 || lz < -1.4 || lz > 1.4 || ly > 3.2) return 0;
      let pen = 0;
      for (const b of BOXES) if (lx > b[0] && lx < b[1] && ly > b[2] && ly < b[3] && lz > b[4] && lz < b[5]) pen = Math.max(pen, Math.min(lx - b[0], b[1] - lx, ly - b[2], b[3] - ly, lz - b[4], b[5] - lz));
      return pen;
    };
    K.blocks = (x, z, r) => K.state !== 'away' && Math.abs(x - K.x) < 4.0 + r && Math.abs(z - K.z) < 1.3 + r;
    K.reset = function () { K.state = 'away'; md.g.visible = false; K.load = 0; K.spilled = 0; K.count = 0; hb.fill(0); sync(); K.v = 0; };
    K.call = function (stopX, z) {
      K.state = 'in'; K.stopX = stopX; K.z = z; K.x = -78; K.v = 7; K.load = 0; K.spilled = 0; hb.fill(0); sync(); md.g.visible = true; K.wait = 0; K.stuck = 0; K.honkT = 0; K.count++;
      md.paint.color.copy(U.col(CABS[(K.count - 1) % CABS.length]));
    };
    K.leave = function () { if (K.state === 'wait') { K.state = 'out'; if (K.onEvent) K.onEvent('leave'); } };
    K.update = function (dt, terrain, gapFn) {
      T = terrain;
      if (K.state === 'away') return;
      const v0 = K.v;
      if (K.state === 'in' || K.state === 'out') {
        // Bagger in der Fahrspur: anhalten, hupen und warten
        const free = (gapFn ? gapFn() : 99) - 1.6, go = free <= 0 ? 0 : Math.sqrt(2 * 1.6 * free), lim = Math.max(go, K.v - 7 * dt);
        if (K.state === 'in') {
          const d = K.stopX - K.x; K.v = Math.min(7, Math.sqrt(Math.max(0, 2 * 1.5 * d)) + 0.05, K.v + 2 * dt, lim);
          if (d < 0.03) { K.state = 'wait'; K.v = 0; if (K.onEvent) K.onEvent('arrive'); }
        } else { K.v = Math.min(6.5, K.v + (0.9 + 0.2 * K.v) * dt, lim); if (K.x > 95) { K.state = 'away'; md.g.visible = false; if (K.onEvent) K.onEvent('gone'); return; } }
        if (free <= 0 && K.v < 0.05) K.v = 0;
        K.stuck = go < 0.8 && K.v < 0.3 && K.state !== 'wait' ? K.stuck + dt : 0;
        if (K.stuck > 0.7 && (K.honkT -= dt) <= 0) { K.honkT = 5; if (K.onHonk) K.onHonk(free < -1.6 ? 'over' : 'way'); }
      }
      else { K.v = 0; K.wait += dt; }
      K.x += K.v * dt;
      K.bobV += ((K.v - v0) * -0.9 - 60 * K.bob * dt - 7 * K.bobV * dt); K.bob += K.bobV * dt;
      K.y = T.h(K.x, K.z) - 0.045 * Math.min(1, K.load / FULL);
      md.g.position.set(K.x, K.y, K.z); md.g.rotation.z = U.clamp(K.bob * 0.02, -0.02, 0.02);
      for (const w of md.wheels) w.rotation.z -= (K.v / WR) * dt;
      if (fx && K.v > 1 && Math.random() < K.v * dt * 1.5) fx.dust(K.x - 2.5 + Math.random(), K.y + 0.3, K.z + (Math.random() - 0.5) * 2.2, 1.2, 0.22);
      if (dirty) { relax(); sync(); K.relaxT = 0.6; } else if (K.relaxT > 0) { K.relaxT -= dt; relax(); sync(); }
    };
    return K;
  }
  BG.Truck = { create, BED, FULL };
})();
