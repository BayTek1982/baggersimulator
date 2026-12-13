/* Bagger-Simulator – Baustelle und Umgebung: Licht, Himmel, Gelände außen, Bauzaun, Container, Bäume, Häuser */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx, TR = BG.Terrain;
  const HALF = TR.HALF, FENCE = HALF + 0.35, ROAD_Z = -17;

  function create(scene, renderer, T, fx) {
    const W = { props: [] }, rnd = U.rng(2024);
    const sky = (W.sky = Gf.createSky()); scene.add(sky.mesh);
    const sun = (W.sun = new THREE.DirectionalLight(0xffffff, 3)); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
    const sc = sun.shadow.camera; sc.left = -21; sc.right = 21; sc.top = 21; sc.bottom = -21; sc.near = 1; sc.far = 220; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035;
    scene.fog = new THREE.FogExp2(0xaabbcc, 0.001);
    let envTex = null;
    W.setSky = function (key) {
      const p = sky.set(key);
      sun.color.setRGB(p.sunC[0], p.sunC[1], p.sunC[2]); sun.intensity = p.sunI * p.shadow + 0.0001;
      scene.fog.color.copy(sky.fogColor); scene.fog.density = p.fog;
      if (envTex) envTex.dispose();
      envTex = sky.env(renderer); scene.environment = envTex;
      if (fx) fx.setLight(p.sunC[0] * (0.5 + p.sunI * 0.5), p.sunC[1] * (0.5 + p.sunI * 0.5), p.sunC[2] * (0.5 + p.sunI * 0.5));
      return p;
    };
    W.setQuality = function (q) {
      const s = q >= 2 ? 4096 : q === 1 ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    };
    W.update = function (camera, fx, fz) {
      sky.mesh.position.copy(camera.position);
      const tx = Math.round(fx), tz = Math.round(fz);
      sun.target.position.set(tx, 0, tz); sun.position.set(tx + sky.sun.x * 90, sky.sun.y * 90, tz + sky.sun.z * 90);
    };

    // ---------- Gelände außerhalb des Bauzauns (gleiches Material wie die Baustelle) ----------
    {
      const ax = []; for (const v of [500, 400, 310, 240, 185, 140, 105, 80, 62, 50, 41, 35, 30, 27, 25]) ax.push(-v);
      for (let v = -24; v <= 24; v++) ax.push(v);
      for (const v of [25, 27, 30, 35, 41, 50, 62, 80, 105, 140, 185, 240, 310, 400, 500]) ax.push(v);
      const n = ax.length, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), soil = new Float32Array(n * n * 4), grass = new Float32Array(n * n), idx = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i, x = ax[i], z = ax[j], e = 0.5;
        pos[k * 3] = x; pos[k * 3 + 1] = TR.H0(x, z) - 0.012; pos[k * 3 + 2] = z;
        const nx = TR.H0(x - e, z) - TR.H0(x + e, z), nz = TR.H0(x, z - e) - TR.H0(x, z + e), l = 1 / Math.hypot(nx, 2 * e, nz);
        nor[k * 3] = nx * l; nor[k * 3 + 1] = 2 * e * l; nor[k * 3 + 2] = nz * l;
        const road = U.smooth(T.ROAD_W + 0.7, T.ROAD_W - 0.3, Math.abs(z - ROAD_Z)) * U.smooth(330, 250, Math.abs(x));
        soil[k * 4 + 3] = road; grass[k] = 1 - road;
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        if (Math.abs(ax[i] + ax[i + 1]) < 2 * HALF - 0.1 && Math.abs(ax[j] + ax[j + 1]) < 2 * HALF - 0.1) continue;
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aSoil', new THREE.BufferAttribute(soil, 4)); g.setAttribute('aGrass', new THREE.BufferAttribute(grass, 1)); g.setIndex(idx);
      const m = new THREE.Mesh(g, T.material); m.receiveShadow = true; scene.add(m);
    }

    const add = (list, mat, o) => { const m = U.mesh(list, mat, o); scene.add(m); return m; };
    const paint = [], matte = [], steel = [], conc = [];
    const tin = (g, hex) => U.tint(g, hex);

    // ---------- Bauzaun ----------
    {
      const wire = [], PW = 3.5, PH = 2.0;
      const panel = (x, z, ry) => {
        const c = Math.cos(ry), s = Math.sin(ry), P = (lx, y) => [x + lx * c, y, z - lx * s];
        const a = P(-PW / 2 + 0.05, 0.12), b = P(PW / 2 - 0.05, 0.12), a2 = P(-PW / 2 + 0.05, PH), b2 = P(PW / 2 - 0.05, PH);
        steel.push(tin(U.tube(a[0], a[1], a[2], a2[0], a2[1], a2[2], 0.021, 6), 0xb4b8bb), tin(U.tube(b[0], b[1], b[2], b2[0], b2[1], b2[2], 0.021, 6), 0xb4b8bb),
          tin(U.tube(a2[0], a2[1], a2[2], b2[0], b2[1], b2[2], 0.019, 6), 0xb4b8bb), tin(U.tube(a[0], a[1] + 0.1, a[2], b[0], b[1] + 0.1, b[2], 0.019, 6), 0xb4b8bb));
        const e = P(PW / 2, 0.07); conc.push(tin(U.xf(U.rbox(0.72, 0.14, 0.24, 0.03), e[0], T.h(e[0], e[2]) + 0.07, e[2], 0, ry, 0), 0x8f8f8a));
        const pg = new THREE.PlaneGeometry(PW - 0.14, PH - 0.3), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * 1.2);
        const mid = P(0, 1.17); wire.push(U.xf(pg, mid[0], mid[1], mid[2], 0, ry, 0));
      };
      const side = (fixed, alongX, ry) => {
        for (let i = 0; i < 14; i++) {
          const t = -FENCE + PW / 2 + i * PW * (2 * FENCE / (14 * PW));
          if (!alongX && Math.abs(t - ROAD_Z) < 4.6) continue;
          const x = alongX ? t : fixed, z = alongX ? fixed : t; panel(x, z, ry);
        }
      };
      side(-FENCE, true, 0); side(FENCE, true, 0); side(-FENCE, false, Math.PI / 2); side(FENCE, false, Math.PI / 2);
      const wm = new THREE.Mesh(U.merge(wire), new THREE.MeshStandardMaterial({ map: Gf.tMesh(), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.45, metalness: 0.7, alphaTest: 0.05 }));
      wm.renderOrder = 3; scene.add(wm);
      // Bauzaun-Banner
      const ban = Gf.label(512, 128, (g, w, h) => { g.fillStyle = '#e9a81c'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181a'; g.font = 'italic 900 84px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('KOMPASS BAU', 22, h / 2 + 4, w - 44); });
      for (const [x, z, ry] of [[-8.7, -FENCE + 0.04, 0], [12.3, FENCE - 0.04, Math.PI], [FENCE - 0.04, 5.2, -Math.PI / 2]]) { const m = Gf.decal(ban, 3.2, 0.8, { double: true, rough: 0.8 }); m.position.set(x, 1.25, z); m.rotation.y = ry; scene.add(m); }
    }
    const prop = (x, z, r) => W.props.push([x, z, r]);

    // ---------- Container, Toilettenkabine, Rohre, Paletten, Absperrung ----------
    {
      const cont = (x, z, ry, hex, y0) => {
        const y = (y0 || 0) + T.h(x, z), g = new THREE.Group(), parts = [tin(U.rbox(6.06, 2.6, 2.44, 0.04), hex)];
        for (let i = 0; i < 26; i++) for (const sz of [-1, 1]) parts.push(tin(U.box(0.09, 2.3, 0.035, -2.88 + i * 0.23, 0, sz * 1.225), hex));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(tin(U.box(0.16, 2.62, 0.16, sx * 2.96, 0, sz * 1.15), 0x3c4046));
        const m = U.mesh(parts, Gf.mat.paint); g.add(m);
        const face = Gf.label(256, 128, (c, w, h) => { c.fillStyle = '#d8dbde'; c.fillRect(0, 0, w, h); c.fillStyle = '#20262c'; c.fillRect(20, 26, 66, 50); c.fillRect(170, 14, 62, 108); c.strokeStyle = '#f2f2f2'; c.lineWidth = 5; c.strokeRect(20, 26, 66, 50); c.strokeRect(170, 14, 62, 108); c.fillStyle = '#9aa0a6'; c.fillRect(176, 70, 8, 4); }, false);
        const d = Gf.decal(face, 3.0, 1.9, { rough: 0.6 }); d.position.set(-1.2, -0.1, 1.245); g.add(d);
        g.position.set(x, y + 1.32, z); g.rotation.y = ry; scene.add(g); if (!y0) { prop(x - 1.6 * Math.cos(ry), z + 1.6 * Math.sin(ry), 2.2); prop(x + 1.6 * Math.cos(ry), z + 1.6 * Math.sin(ry), 2.2); }
      };
      cont(15.5, 21.2, Math.PI, 0xcfd3d6); cont(15.5, 21.2, Math.PI, 0x3f6f9c, 2.62); cont(8.6, 21.3, Math.PI, 0x4f7d55);
      // Toilettenkabine
      { const x = 21.4, z = 14.5, y = T.h(x, z); paint.push(tin(U.rbox(1.15, 2.2, 1.15, 0.06, x, y + 1.14, z), 0x1f66b0), tin(U.rbox(1.25, 0.12, 1.25, 0.05, x, y + 2.28, z), 0xe6e7e4), tin(U.box(0.03, 1.8, 0.78, x - 0.585, y + 1.05, z), 0x2a78c4)); matte.push(tin(U.box(1.3, 0.1, 1.3, x, y + 0.05, z), 0x222325)); prop(x, z, 1.0); }
      // Betonrohre
      { const prof = [[0.42, -1.25], [0.5, -1.25], [0.5, 1.25], [0.42, 1.25], [0.42, -1.25]].map((p) => new THREE.Vector2(p[0], p[1]));
        const pipe = new THREE.LatheGeometry(prof, 20).rotateZ(Math.PI / 2);
        for (const [dx, dy] of [[-1.02, 0], [0, 0], [1.02, 0], [-0.51, 0.88], [0.51, 0.88]]) { const x = -19.2, z = 19.5 + dx; conc.push(tin(pipe.clone().translate(x, T.h(x, z) + 0.5 + dy, z), 0xa6a59f)); }
        conc.push(tin(U.box(0.12, 0.1, 3.4, -18.6, T.h(-18.6, 19.5) + 0.03, 19.5), 0x8a6a45), tin(U.box(0.12, 0.1, 3.4, -19.8, T.h(-19.8, 19.5) + 0.03, 19.5), 0x8a6a45)); prop(-19.2, 19.5, 2.2); }
      // Paletten mit Pflastersteinen
      for (const [x, z, n] of [[-21, 12.5, 3], [-21, 10.9, 2], [-19.5, 12.3, 1]]) {
        const y = T.h(x, z);
        for (let k = 0; k < n; k++) { matte.push(tin(U.box(1.2, 0.14, 0.8, x, y + 0.07 + k * 0.62, z), 0x9c7a50)); conc.push(tin(U.rbox(1.14, 0.46, 0.76, 0.02, x, y + 0.38 + k * 0.62, z), k % 2 ? 0x8d8f8c : 0xa39a8f)); }
        prop(x, z, 1.0);
      }
      // Absperrschranken und Leitkegel an der Einfahrt
      const bar = Gf.label(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2f1ec' : '#c8201b'; g.fillRect(i * 32, 0, 32, h); } });
      for (const [x, z, ry] of [[-24.2, -22.6, 0.2], [24.2, -22.4, -0.25], [-24.3, -11.6, -0.15]]) {
        const y = T.h(x, z), m = Gf.decal(bar, 2.0, 0.24, { double: true, rough: 0.6 }); m.position.set(x, y + 0.95, z); m.rotation.y = ry + Math.PI / 2; scene.add(m);
        const c = Math.cos(ry + Math.PI / 2), s = Math.sin(ry + Math.PI / 2);
        for (const e of [-0.85, 0.85]) { steel.push(tin(U.tube(x + e * c, y, z - e * s, x + e * c, y + 1.05, z - e * s, 0.025, 6), 0xb4b8bb)); conc.push(tin(U.rbox(0.5, 0.1, 0.3, 0.02, x + e * c, y + 0.05, z - e * s), 0x2b2b2b)); }
      }
      const cone = new THREE.CylinderGeometry(0.03, 0.14, 0.5, 12).translate(0, 0.27, 0), cbase = U.rbox(0.36, 0.04, 0.36, 0.015, 0, 0.02, 0).rotateX(0);
      for (const [x, z] of [[-22.5, -13.2], [-20.5, -13.3], [-18.5, -13.2], [18.5, -13.3], [20.5, -13.2], [22.5, -13.3], [-6, -13.4], [6, -13.4]]) { const y = T.h(x, z); matte.push(tin(cone.clone().translate(x, y, z), 0xe8590c), tin(U.cyl(0.075, 0.1, x, y + 0.3, z, 'y', 12, 0.06), 0xf0efe8), tin(cbase.clone().translate(x, y, z), 0xd94f0a)); }
      // Baustellenschild vor dem Tor
      { const x = -26.4, z = -12.2, y = TR.H0(x, z);
        const sg = Gf.label(512, 384, (g, w, h) => { g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9a81c'; g.fillRect(0, 0, w, 86); g.fillStyle = '#17181a'; g.font = '900 68px "Barlow Condensed", Arial, sans-serif'; g.fillText('BAUSTELLE', 24, 66);
          g.font = '800 46px "Barlow Condensed", Arial, sans-serif'; g.fillStyle = '#c8201b'; g.fillText('Betreten verboten!', 24, 150); g.fillStyle = '#17181a'; g.font = '600 34px "Barlow Condensed", Arial, sans-serif'; g.fillText('Eltern haften für ihre Kinder.', 24, 204);
          g.font = '500 27px "Barlow Condensed", Arial, sans-serif'; g.fillText('Bauvorhaben: Erschließung Kompass-Park', 24, 272); g.fillText('Tiefbau: Kompass Bau · Bauleitung: Kompass Bau', 24, 308); g.fillText('Helm und Sicherheitsschuhe tragen', 24, 344); });
        const m = Gf.decal(sg, 2.2, 1.65, { double: true, rough: 0.7 }); m.position.set(x, y + 2.1, z); m.rotation.y = -Math.PI / 2 - 0.25; scene.add(m);
        for (const e of [-0.9, 0.9]) steel.push(tin(U.tube(x + e * 0.25, y, z + e * 0.97, x + e * 0.25, y + 2.95, z + e * 0.97, 0.035, 8), 0x8a8d90)); }
    }
    add(paint, Gf.mat.paint); add(matte, Gf.mat.matte); add(steel, Gf.mat.steel); add(conc, Gf.mat.concrete);

    // ---------- Bäume, Büsche, Grasbüschel ----------
    {
      const cross = (list, x, y, z, w, h, n, tint) => {
        for (let k = 0; k < n; k++) { const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0); const c = new Float32Array(12); for (let i = 0; i < 4; i++) { const sh = i < 2 ? 1 : 0.5; c[i * 3] = tint[0] * sh; c[i * 3 + 1] = tint[1] * sh; c[i * 3 + 2] = tint[2] * sh; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list.push(U.xf(g, x, y, z, 0, (k / n) * Math.PI + x)); }
      };
      const veg = (list, tex, cast) => {
        const g = U.merge(list, true), nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0);
        const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: 0.7 });
        mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;'); };   // beide Seiten gleich hell
        const m = new THREE.Mesh(g, mat); m.receiveShadow = false; scene.add(m);
      };
      const trees = [], bushes = [], tufts = [];
      const free = (x, z) => Math.abs(z - ROAD_Z) > 7 || Math.abs(x) > 260;
      for (let i = 0; i < 1500; i++) {
        const a = rnd() * 6.283, r = 33 + Math.pow(rnd(), 1.3) * 300, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r;
        if (Math.abs(x) < 31 && Math.abs(z) < 31) continue; if (!free(x, z)) continue;
        const wood = U.fbm(x * 0.011 + 3, z * 0.011 + 9, 2);
        if (wood < (r < 60 ? 0.5 : 0.44) && rnd() > 0.05) continue;                                   // Waldstücke und Lichtungen
        const h = 10 + rnd() * 10, k = 0.34 + rnd() * 0.3; cross(trees, x, TR.H0(x, z) - 0.4, z, h * 0.95, h, 3, [k * (0.85 + rnd() * 0.2), k, k * 0.8]);
      }
      for (let i = 0; i < 90; i++) {
        const a = rnd() * 6.283, r = 27 + rnd() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if ((Math.abs(x) < 25.5 && Math.abs(z) < 25.5) || !free(x, z)) continue;
        const k = 0.4 + rnd() * 0.3; cross(bushes, x, TR.H0(x, z) - 0.1, z, 2.6 + rnd() * 2.4, 1.3 + rnd() * 1.2, 2, [k, k, k * 0.9]);
      }
      for (let i = 0; i < 2600; i++) {
        const x = (rnd() - 0.5) * 110, z = (rnd() - 0.5) * 110, in1 = Math.abs(x) < HALF - 2.6 && Math.abs(z) < HALF - 2.6;
        if (in1 || Math.abs(z - ROAD_Z) < 4.3) continue;
        const k = 0.6 + rnd() * 0.4, s = 0.5 + rnd() * 0.9; cross(tufts, x, T.h(x, z) - 0.02, z, 0.9 * s, 0.42 * s, 2, [k, k, k * 0.85]);
      }
      veg(trees, Gf.tTree()); veg(bushes, Gf.tBush()); veg(tufts, Gf.tTuft());
    }

    // ---------- Häuser, Rohbau und Turmdrehkran im Hintergrund ----------
    {
      const facade = (wall, seed) => Gf.label(256, 256, (g, w, h) => {
        const r = U.rng(seed); g.fillStyle = wall; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(0,0,0,' + r() * 0.035 + ')'; g.fillRect(r() * w, r() * h, 2 + r() * 30, 1 + r() * 3); }
        for (let fl = 0; fl < 2; fl++) for (let c = 0; c < 3; c++) { const x = 28 + c * 78, y = 34 + fl * 112; g.fillStyle = '#eef0ee'; g.fillRect(x - 5, y - 5, 58, 72); g.fillStyle = r() < 0.3 ? '#4d5a63' : '#27323a'; g.fillRect(x, y, 48, 62); g.fillStyle = 'rgba(190,215,235,.25)'; g.fillRect(x, y, 48, 20); g.fillStyle = '#eef0ee'; g.fillRect(x + 22, y, 4, 62); }
      });
      const roofT = Gf.label(128, 128, (g, w, h) => { g.fillStyle = '#6a2f25'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, w, 2); for (let x = (y / 8 % 2) * 6; x < w; x += 12) g.fillRect(x, y, 1, 8); } });
      roofT.wrapS = roofT.wrapT = THREE.RepeatWrapping; roofT.repeat.set(4, 3);
      const walls = ['#e9e2d2', '#d9cdb8', '#efe9df', '#cfd6d8', '#e3d5c0'];
      const house = (x, z, ry, w, d, h, i) => {
        const y = TR.H0(x, z) - 0.2, g = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ map: facade(walls[i % walls.length], 7 + i), roughness: 0.9 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fm); body.position.y = h / 2; g.add(body);
        const roof = new THREE.Mesh(U.extrude([[-w / 2 - 0.5, 0], [w / 2 + 0.5, 0], [0, w * 0.42]], d + 0.9), new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.85, color: i % 2 ? 0xffffff : 0x8a8f96 })); roof.position.y = h; g.add(roof);
        g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
      };
      [[62, 44, 0.2, 10, 9, 6.2], [80, 30, 0.1, 9, 11, 6], [58, 66, -0.3, 11, 9, 6.4], [84, 58, 0.5, 10, 10, 6], [-64, 50, 0.4, 10, 9, 6.2], [-84, 38, -0.2, 9, 10, 6], [-58, 72, 0.1, 11, 9, 6], [30, 78, 1.5, 10, 9, 6.2], [4, 84, 1.7, 9, 10, 6], [-24, 80, 1.45, 10, 9, 6.3]].forEach((p, i) => house(p[0], p[1], p[2], p[3], p[4], p[5], i));
      // Rohbau mit offenen Geschossen
      { const x = 52, z = -58, y = TR.H0(x, z), parts = [];
        for (let f = 0; f < 4; f++) { parts.push(tin(U.box(18, 0.28, 13, x, y + 0.14 + f * 3.1, z), 0x9a9a95)); if (f < 3) for (let i = 0; i < 5; i++) for (const dz of [-6, 0, 6]) parts.push(tin(U.box(0.4, 2.85, 0.4, x - 8.6 + i * 4.3, y + 1.7 + f * 3.1, z + dz), 0x8e8e89)); }
        parts.push(tin(U.box(4, 12.4, 3.4, x + 3, y + 6.2, z - 2), 0x93938e)); add(parts, Gf.mat.concrete, { crease: false }); }
      // Turmdrehkran
      { const x = 34, z = -66, y = TR.H0(x, z), H = 41, parts = [];
        const lat = Gf.label(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#e8b21c'; g.lineWidth = 7; g.strokeRect(2, 2, 60, 60); g.lineWidth = 5; g.beginPath(); g.moveTo(2, 2); g.lineTo(62, 62); g.moveTo(62, 2); g.lineTo(2, 62); g.stroke(); }, true);
        lat.wrapS = lat.wrapT = THREE.RepeatWrapping;
        const lm = new THREE.MeshStandardMaterial({ map: lat, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2 });
        const plane = (w, h, px, py, pz, ry, rx, ru, rv) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); parts.push(U.xf(g, px, py, pz, rx || 0, ry || 0, 0)); };
        for (const [dx, dz, ry] of [[0, 0.9, 0], [0, -0.9, 0], [0.9, 0, Math.PI / 2], [-0.9, 0, Math.PI / 2]]) plane(1.8, H, x + dx, y + H / 2, z + dz, ry, 0, 1, 23);
        for (const dz of [-0.6, 0.6]) plane(52, 1.5, x + 20, y + H + 0.9, z + dz, 0, dz > 0 ? 0.35 : -0.35, 35, 1);
        plane(14, 1.2, x - 9, y + H + 0.7, z, 0, 0, 10, 1);
        const cm = new THREE.Mesh(U.merge(parts), lm); scene.add(cm);
        add([tin(U.box(3.2, 2.2, 2, x - 13, y + H - 0.3, z), 0x7d7d78), tin(U.box(1.6, 1.9, 1.5, x + 1.9, y + H - 1.2, z + 1.2), 0xe8e6df), tin(U.tube(x + 26, y + H, z, x + 26, y + H - 21, z, 0.03, 5), 0x222222), tin(U.box(0.5, 0.7, 0.5, x + 26, y + H - 21.3, z), 0xd8a51a), tin(U.box(5, 1.2, 5, x, y + 0.5, z), 0x8f8f8a)], Gf.mat.concrete, { crease: false }); }
    }

    // darf der Bagger hier stehen? (Bauzaun und feste Gegenstände)
    W.blocked = function (x, z) {
      if (Math.abs(x) > HALF - 2.9 || Math.abs(z) > HALF - 2.9) return true;
      for (const p of W.props) if (Math.hypot(x - p[0], z - p[1]) < p[2] + 2.3) return true;
      return false;
    };
    return W;
  }
  BG.World = { create };
})();
