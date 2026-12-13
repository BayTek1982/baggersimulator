/* Bagger-Simulator – 3D-Modell des Kettenbaggers (22-Tonnen-Klasse), komplett aus Bauteilen erzeugt */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  const YEL = 0xf0ac0c, DARK = 0x2a2c2f, GREY = 0x53575c, BLACK = 0x151617, BARE = 0x8a857c, RUST = 0x4a4038;
  // Maße in Metern. Oberwagen: x nach vorn, y nach oben, z nach rechts.
  const D = {
    PIVOT_Y: 1.06, A: [0.30, 0.92], BOOM_Z: 0.10, C: [0.91, 0.19], CZ: 0.36,
    D: [2.6, 0.30], B: [5.7, 0], F: [2.75, 1.12],
    E: [-0.78, 0.34], H: [0.72, 0.50], K: [2.45, 0.09], G: [2.9, 0],
    MB: [-0.0816, 0.4629], LA: 0.62, LB: 0.60, MC: 0.47,
    TIP: [1.52, -0.04], BW: 1.25,
    GAUGE: 2.39, TX: 1.83, TR: 0.40, TY: 0.435, SHOES: 52,
    EYE: [0.62, 1.52, -0.86],
    SHELL: [[0.10, -0.03], [0.03, 0.28], [0.02, 0.52], [0.14, 0.74], [0.38, 0.88], [0.66, 0.92], [0.94, 0.84], [1.16, 0.66], [1.29, 0.42], [1.35, 0.20], [1.38, 0.0]],
  };
  // Tiefe der Löffelschale an der Stelle x (für Füllung und Fassungsvermögen)
  D.shellY = function (x) {
    const S = D.SHELL;
    if (x <= S[3][0]) return S[3][1];
    for (let i = 3; i < S.length - 1; i++) if (x <= S[i + 1][0]) return U.lerp(S[i][1], S[i + 1][1], (x - S[i][0]) / (S[i + 1][0] - S[i][0]));
    return 0;
  };
  { let a = 0; const S = D.SHELL; for (let i = 0; i < S.length; i++) { const p = S[i], q = S[(i + 1) % S.length]; a += p[0] * q[1] - q[0] * p[1]; } D.AREA = Math.abs(a) / 2; D.CAP = D.AREA * (D.BW - 0.06); }

  const P = () => ({ paint: [], matte: [], steel: [], chrome: [] });
  const put = (set, key, hex, g) => { set[key].push(U.tint(g, hex)); return g; };
  function flush(parent, set, o) {
    const out = {};
    for (const k in set) if (set[k].length) { const m = U.mesh(set[k], Gf.mat[k], o); parent.add(m); out[k] = m; }
    return out;
  }
  // Umriss in der Draufsicht (x, z) nach oben ausziehen
  function extrudeY(pts, h, bevel) { return U.extrude(pts.map((p) => [p[0], -p[1]]), h, bevel).rotateX(-Math.PI / 2); }
  // Blechstreifen entlang eines Profils (beide Seiten)
  function strip(prof, w, th) {
    const v = []; let cx = 0, cy = 0; prof.forEach((p) => { cx += p[0] / prof.length; cy += p[1] / prof.length; });
    const quad = (a, b, c, d, nx, ny) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
      const flip = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny < 0;
      for (const t of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) v.push(t[0], t[1], t[2]);
    };
    for (let i = 0; i < prof.length - 1; i++) {
      const p = prof[i], q = prof[i + 1]; let nx = q[1] - p[1], ny = -(q[0] - p[0]); const l = Math.hypot(nx, ny); nx /= l; ny /= l;
      if ((p[0] - cx) * nx + (p[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      quad([p[0], p[1], -w / 2], [q[0], q[1], -w / 2], [q[0], q[1], w / 2], [p[0], p[1], w / 2], nx, ny);
      quad([p[0] - nx * th, p[1] - ny * th, -w / 2], [q[0] - nx * th, q[1] - ny * th, -w / 2], [q[0] - nx * th, q[1] - ny * th, w / 2], [p[0] - nx * th, p[1] - ny * th, w / 2], -nx, -ny);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    return g;
  }
  // Hydraulikzylinder: Rohr am Fuß, blanke Kolbenstange zum Auge
  function hydCyl(parent, bore, rod, Lmin, stroke, z) {
    const grp = new THREE.Group(), rg = new THREE.Group(), s = P(), r = P(), Lb = Lmin - 0.2;
    put(s, 'paint', YEL, U.cyl(bore, Lb - 0.06, Lb / 2 + 0.05, 0, 0, 'x', 20));
    put(s, 'paint', YEL, U.cyl(bore * 0.95, bore * 1.5, 0, 0, 0, 'z', 16));
    put(s, 'matte', DARK, U.cyl(bore * 1.12, 0.09, Lb + 0.02, 0, 0, 'x', 20));
    put(s, 'matte', BLACK, U.tube(0.15, bore + 0.02, 0, Lb - 0.1, bore + 0.02, 0, 0.014, 6));
    const Lr = stroke + 0.3;
    put(r, 'chrome', 0xffffff, U.cyl(rod, Lr, -Lr / 2 - 0.05, 0, 0, 'x', 14));
    put(r, 'paint', YEL, U.cyl(rod * 1.9, rod * 2.6, 0, 0, 0, 'z', 14));
    put(r, 'paint', YEL, U.cyl(rod * 1.3, 0.1, -0.08, 0, 0, 'x', 12));
    flush(grp, s); flush(rg, r); grp.add(rg); parent.add(grp);
    return { grp, set(px, py, qx, qy) { grp.position.set(px, py, z || 0); grp.rotation.z = Math.atan2(qy - py, qx - px); rg.position.x = Math.hypot(qx - px, qy - py); } };
  }
  // Lage eines Kettenglieds auf dem Umlauf (s = Weg in Metern)
  const RUN = 2 * D.TX, WRAP = Math.PI * D.TR, TRACK_LEN = 2 * RUN + 2 * WRAP;
  function trackAt(s, o) {
    s = U.mod(s, TRACK_LEN);
    if (s < RUN) { o.x = D.TX - s; o.y = D.TY - D.TR; o.a = -Math.PI / 2; }
    else if (s < RUN + WRAP) { const t = -Math.PI / 2 - (s - RUN) / D.TR; o.x = -D.TX + D.TR * Math.cos(t); o.y = D.TY + D.TR * Math.sin(t); o.a = t; }
    else if (s < 2 * RUN + WRAP) { const u = (s - RUN - WRAP) / RUN; o.x = -D.TX + u * RUN; o.y = D.TY + D.TR - 0.03 * Math.sin(u * Math.PI); o.a = Math.PI / 2; }
    else { const t = Math.PI / 2 - (s - 2 * RUN - WRAP) / D.TR; o.x = D.TX + D.TR * Math.cos(t); o.y = D.TY + D.TR * Math.sin(t); o.a = t; }
  }

  function build() {
    const M = { D, root: new THREE.Group() };
    const root = M.root; root.rotation.order = 'YZX';

    // ================= Unterwagen =================
    {
      const s = P();
      put(s, 'paint', DARK, U.rbox(1.9, 0.42, 1.6, 0.06, 0, 0.66, 0));
      put(s, 'matte', BLACK, U.cyl(0.76, 0.2, 0, 0.955, 0, 'y', 36));
      put(s, 'steel', 0x6a6660, U.cyl(0.8, 0.05, 0, 0.87, 0, 'y', 36));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(s, 'paint', DARK, U.beam(sx * 0.55, 0.62, sz * 0.6, sx * 1.15, 0.46, sz * 1.05, 0.36, 0.3));
      for (const sz of [-1, 1]) {
        const z0 = (sz * D.GAUGE) / 2;
        put(s, 'paint', DARK, U.rbox(3.5, 0.34, 0.32, 0.05, 0, 0.42, z0));
        put(s, 'paint', DARK, U.box(2.3, 0.035, 0.2, 0, 0.615, z0));
        for (let i = 0; i < 8; i++) put(s, 'steel', 0x57534d, U.cyl(0.105, 0.3, -1.33 + i * 0.38, 0.158, z0, 'z', 14));
        for (const x of [-0.72, 0.72]) put(s, 'steel', 0x57534d, U.cyl(0.075, 0.26, x, 0.725, z0, 'z', 12));
        put(s, 'steel', 0x5c5852, U.cyl(0.345, 0.16, D.TX, D.TY, z0, 'z', 28));
        put(s, 'paint', DARK, U.cyl(0.2, 0.3, D.TX, D.TY, z0, 'z', 18));
        put(s, 'paint', DARK, U.cyl(0.26, 0.34, -D.TX, D.TY, z0 - sz * 0.02, 'z', 20));
        put(s, 'paint', DARK, U.box(0.5, 0.2, 0.3, D.TX - 0.45, D.TY, z0));
      }
      flush(root, s);
      // Antriebsräder mit Zähnen (drehen sich mit der Kette)
      M.sprockets = [];
      for (const sz of [-1, 1]) {
        const t = P(); put(t, 'steel', 0x5c5852, U.cyl(0.31, 0.09, 0, 0, 0, 'z', 26));
        for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283; put(t, 'steel', 0x6b665f, U.box(0.11, 0.075, 0.08, Math.cos(a) * 0.335, Math.sin(a) * 0.335, 0, 0, 0, a)); }
        const g = new THREE.Group(); flush(g, t); g.position.set(-D.TX, D.TY, (sz * D.GAUGE) / 2); root.add(g); M.sprockets.push(g);
      }
      // Ketten: jedes Glied einzeln, läuft um
      const sh = [U.box(0.18, 0.024, 0.6, 0, 0, 0)];
      for (const x of [-0.062, 0, 0.062]) sh.push(U.box(0.02, 0.034, 0.585, x, 0.028, 0));
      for (const z of [-0.1, 0.1]) sh.push(U.box(0.17, 0.07, 0.045, 0, -0.045, z));
      const shoeGeo = U.merge(sh.map((g) => U.tint(g, RUST)), true);
      M.tracks = [];
      const o = { x: 0, y: 0, a: 0 }, mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      for (const sz of [-1, 1]) {
        const im = new THREE.InstancedMesh(shoeGeo, Gf.mat.steel, D.SHOES);
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; root.add(im);
        const z0 = (sz * D.GAUGE) / 2, pitch = TRACK_LEN / D.SHOES;
        const tr = { mesh: im, off: 0, set(off) {
          tr.off = off;
          for (let i = 0; i < D.SHOES; i++) { trackAt(i * pitch - off, o); e.set(0, 0, o.a - Math.PI / 2); q.setFromEuler(e); v.set(o.x, o.y, z0); im.setMatrixAt(i, mt.compose(v, q, one)); }
          im.instanceMatrix.needsUpdate = true;
        } };
        tr.set(0); M.tracks.push(tr);
      }
    }

    // ================= Oberwagen =================
    const pivot = (M.pivot = new THREE.Group()); pivot.position.y = D.PIVOT_Y; root.add(pivot);
    const upper = (M.upper = new THREE.Group()); upper.rotation.order = 'YZX'; pivot.add(upper);
    {
      const s = P();
      put(s, 'paint', YEL, U.rbox(3.45, 0.3, 2.74, 0.07, -0.375, 0.14, 0));
      put(s, 'paint', YEL, U.rbox(1.82, 1.16, 2.66, 0.1, -1.15, 0.85, 0));
      put(s, 'paint', YEL, U.rbox(1.25, 0.05, 1.5, 0.02, -1.2, 1.45, 0.35));
      put(s, 'paint', YEL, U.rbox(1.2, 0.8, 0.86, 0.08, 0.35, 0.66, 0.9));
      put(s, 'paint', YEL, U.rbox(0.46, 0.42, 0.86, 0.05, 1.16, 0.47, 0.9));
      put(s, 'matte', BLACK, U.box(0.42, 0.012, 0.8, 1.16, 0.686, 0.9));
      put(s, 'matte', BLACK, U.box(1.1, 0.012, 0.78, 0.35, 1.066, 0.9));
      // Gegengewicht (in der Draufsicht hinten rund)
      const cw = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; cw.push([-2.02 - 0.9 * Math.cos(a) * 0.98, 1.37 * Math.sin(a) * (0.86 + 0.14 * Math.abs(Math.sin(a)))]); }
      put(s, 'matte', 0x33363a, extrudeY(cw, 1.3, 0.05).translate(0, 0.64, 0));
      // Lagerböcke für den Ausleger
      const foot = [[-0.4, 0.26], [0.8, 0.26], [0.66, 0.72], [0.46, 1.1], [0.14, 1.1], [-0.22, 0.72]];
      for (const dz of [-0.34, 0.34]) put(s, 'paint', YEL, U.extrude(foot, 0.07, 0.012).translate(0, 0, D.BOOM_Z + dz));
      for (const dz of [-D.CZ, D.CZ]) put(s, 'paint', YEL, U.box(0.3, 0.2, 0.12, D.C[0], D.C[1], D.BOOM_Z + dz));
      put(s, 'steel', BARE, U.cyl(0.05, 0.9, D.A[0], D.A[1], D.BOOM_Z, 'z', 12));
      put(s, 'matte', DARK, U.rbox(0.5, 0.5, 0.5, 0.05, -0.02, 0.53, D.BOOM_Z));
      // Lüftungsgitter, Auspuff, Luftfilter
      for (const sz of [-1, 1]) for (let i = 0; i < 6; i++) put(s, 'matte', BLACK, U.box(0.95, 0.035, 0.03, -1.35, 0.62 + i * 0.1, sz * 1.335));
      for (let i = 0; i < 7; i++) put(s, 'matte', BLACK, U.box(0.03, 0.035, 1.2, -2.06, 0.5 + i * 0.1, 0));
      put(s, 'steel', 0x3a3632, U.cyl(0.065, 0.62, -1.35, 1.74, 0.72, 'y', 14));
      put(s, 'steel', 0x3a3632, U.cyl(0.085, 0.3, -1.35, 1.58, 0.72, 'y', 14));
      put(s, 'matte', BLACK, U.cyl(0.1, 0.2, -0.75, 1.55, -0.55, 'y', 16));
      put(s, 'matte', DARK, U.cyl(0.125, 0.05, -0.75, 1.67, -0.55, 'y', 16));
      // Handläufe
      const rail = (pts) => { for (let i = 0; i < pts.length - 1; i++) put(s, 'matte', BLACK, U.tube(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], 0.017, 8)); };
      rail([[-0.2, 1.06, 1.3], [-0.2, 1.52, 1.3], [0.9, 1.52, 1.3], [0.9, 1.06, 1.3]]); rail([[0.35, 1.52, 1.3], [0.35, 1.06, 1.3]]);
      rail([[-0.35, 1.43, 1.25], [-0.35, 1.8, 1.25], [-1.9, 1.8, 1.25], [-1.9, 1.43, 1.25]]); rail([[-1.1, 1.8, 1.25], [-1.1, 1.43, 1.25]]);
      rail([[1.36, 0.7, 1.31], [1.36, 1.2, 1.31], [0.98, 1.2, 1.31]]);
      // Kabine: Boden, Säulen, Dach, Brüstungen
      const cz = -0.865;
      put(s, 'matte', BLACK, U.box(1.74, 0.08, 0.97, 0.75, 0.31, cz));
      for (const x of [-0.085, 1.585]) for (const z of [-1.315, -0.415]) put(s, 'paint', DARK, U.rbox(0.075, 1.6, 0.075, 0.02, x, 1.13, z));
      put(s, 'paint', DARK, U.rbox(0.06, 1.0, 0.05, 0.015, 0.62, 1.42, -1.325));
      put(s, 'paint', YEL, U.rbox(1.88, 0.11, 1.06, 0.045, 0.75, 1.955, cz));
      put(s, 'matte', 0x222325, U.box(1.7, 0.02, 0.92, 0.75, 1.892, cz));
      put(s, 'paint', YEL, U.rbox(1.74, 0.62, 0.05, 0.02, 0.75, 0.64, -1.335));
      put(s, 'paint', YEL, U.rbox(1.74, 0.8, 0.05, 0.02, 0.75, 0.73, -0.395));
      put(s, 'paint', YEL, U.rbox(0.05, 0.84, 0.97, 0.02, -0.1, 0.75, cz));
      put(s, 'paint', DARK, U.rbox(0.05, 0.24, 0.97, 0.02, 1.6, 0.46, cz));
      put(s, 'paint', DARK, U.box(0.05, 0.045, 0.86, 1.6, 0.6, cz));
      put(s, 'matte', BLACK, U.box(0.03, 0.03, 0.2, 1.0, 0.9, -1.37));
      // Innenraum
      put(s, 'matte', 0x1c1d1f, U.rbox(0.5, 0.13, 0.5, 0.04, 0.42, 0.74, cz));
      put(s, 'matte', 0x1c1d1f, U.xf(U.rbox(0.12, 0.74, 0.48, 0.04), 0.17, 1.16, cz, 0, 0, 0.14));
      put(s, 'matte', 0x1c1d1f, U.rbox(0.1, 0.18, 0.26, 0.03, 0.1, 1.62, cz));
      put(s, 'matte', 0x242628, U.box(0.36, 0.3, 0.3, 0.4, 0.5, cz));
      for (const z of [-1.2, -0.53]) put(s, 'matte', 0x242628, U.rbox(0.6, 0.32, 0.15, 0.03, 0.6, 0.8, z));
      put(s, 'matte', 0x242628, U.xf(U.rbox(0.035, 0.2, 0.27, 0.012), 1.5, 1.2, -0.5, 0, 0.5, 0));
      for (const z of [-0.95, -0.78]) put(s, 'matte', BLACK, U.xf(U.box(0.17, 0.02, 0.1), 1.3, 0.4, z, 0, 0, 0.5));
      // Spiegel, Arbeitsscheinwerfer
      rail([[1.6, 1.55, -1.36], [1.72, 1.6, -1.56]]); put(s, 'matte', BLACK, U.rbox(0.04, 0.32, 0.17, 0.015, 1.73, 1.5, -1.58));
      rail([[1.36, 1.2, 1.31], [1.5, 1.42, 1.4]]); put(s, 'matte', BLACK, U.rbox(0.04, 0.32, 0.17, 0.015, 1.51, 1.42, 1.42));
      for (const z of [-1.2, -0.53]) put(s, 'matte', BLACK, U.rbox(0.1, 0.11, 0.15, 0.02, 1.64, 2.06, z));
      put(s, 'matte', BLACK, U.cyl(0.04, 0.03, -0.02, 2.02, -0.9, 'y', 12));
      flush(upper, s);

      // Spiegelflächen, Lampen, Rundumleuchte, Scheiben
      const mir = new THREE.PlaneGeometry(0.14, 0.28).rotateY(-Math.PI / 2);
      for (const p of [[1.708, 1.5, -1.58], [1.488, 1.42, 1.42]]) { const m = new THREE.Mesh(mir, Gf.mat.chrome); m.position.set(p[0], p[1], p[2]); upper.add(m); }
      M.lamp = Gf.mat.lamp.clone(); M.lamps = [];
      const lens = new THREE.PlaneGeometry(0.12, 0.08).rotateY(Math.PI / 2);
      for (const z of [-1.2, -0.53]) { const m = new THREE.Mesh(lens, M.lamp); m.position.set(1.692, 2.06, z); upper.add(m); }
      M.beaconMat = new THREE.MeshStandardMaterial({ color: 0xff8a00, emissive: new THREE.Color(0xff7a00), emissiveIntensity: 0.3, roughness: 0.3, transparent: true, opacity: 0.92 });
      const bc = new THREE.Mesh(U.cyl(0.05, 0.1, -0.02, 2.085, -0.9, 'y', 14), M.beaconMat); upper.add(bc);
      const gl = [];
      const pane = (w, h, x, y, z, ry) => gl.push(U.xf(new THREE.PlaneGeometry(w, h), x, y, z, 0, ry, 0));
      pane(0.83, 1.27, 1.6, 1.26, cz, Math.PI / 2); pane(1.6, 0.94, 0.75, 1.42, -1.335, 0); pane(1.6, 0.76, 0.75, 1.51, -0.395, 0); pane(0.83, 0.72, -0.1, 1.53, cz, Math.PI / 2); pane(0.83, 0.2, 1.6, 0.47, cz, Math.PI / 2);
      M.glass = new THREE.Mesh(U.merge(gl), Gf.mat.glass.clone()); M.glass.renderOrder = 5; upper.add(M.glass);
      // Bildschirm in der Kabine
      const scr = Gf.label(256, 192, (g, w, h) => {
        g.fillStyle = '#0c1114'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5b21e'; g.fillRect(0, 0, w, 22); g.fillStyle = '#111'; g.font = 'bold 15px sans-serif'; g.fillText('K 220 LC', 8, 16);
        g.strokeStyle = '#3fd27a'; g.lineWidth = 7; for (const [x, a] of [[60, 0.7], [128, 0.45], [196, 0.85]]) { g.beginPath(); g.arc(x, 110, 34, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * a)); g.stroke(); }
        g.fillStyle = '#9fb2bd'; g.font = '13px sans-serif'; g.fillText('Öl 62°', 38, 170); g.fillText('Diesel', 108, 170); g.fillText('Kühlw.', 176, 170);
      });
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false, color: 0x8c8c8c }));
      sm.position.set(1.482, 1.2, -0.508); sm.rotation.y = -Math.PI / 2 + 0.5; upper.add(sm);
      // bewegliche Bedienhebel
      const lever = (x, y, z, len) => {
        const g = new THREE.Group(), t = P();
        put(t, 'matte', BLACK, U.cyl(0.012, len, 0, len / 2, 0, 'y', 8)); put(t, 'matte', BLACK, U.cyl(0.022, 0.1, 0, len + 0.04, 0, 'y', 10, 0.027)); put(t, 'matte', BLACK, U.cyl(0.035, 0.05, 0, 0.02, 0, 'y', 10, 0.015));
        flush(g, t, { cast: false }); g.position.set(x, y, z); g.rotation.order = 'ZXY'; upper.add(g); return g;
      };
      M.joyL = lever(0.84, 0.96, -1.2, 0.15); M.joyR = lever(0.84, 0.96, -0.53, 0.15);
      M.levL = lever(1.3, 0.36, -0.95, 0.6); M.levR = lever(1.3, 0.36, -0.78, 0.6);
      M.eye = new THREE.Object3D(); M.eye.position.set(D.EYE[0], D.EYE[1], D.EYE[2]); upper.add(M.eye);
      // Aufkleber
      const brand = Gf.label(512, 96, (g, w, h) => { g.fillStyle = '#141414'; g.font = 'italic 900 84px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('KOMPASS', 6, h / 2 + 4, w - 12); }, true);
      const model = Gf.label(256, 64, (g, w, h) => { g.fillStyle = '#141414'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f4f0'; g.font = '800 46px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('K 220 LC', 14, h / 2 + 3, w - 28); });
      const warn = Gf.label(256, 64, (g, w, h) => { g.fillStyle = '#e8e6df'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8201b'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } });
      M.tex = { brand, model, warn };
      const stick = (tex, w, h, x, y, z, ry, o) => { const m = Gf.decal(tex, w, h, o); m.position.set(x, y, z); m.rotation.y = ry; upper.add(m); return m; };
      stick(brand, 1.15, 0.215, -1.2, 1.12, 1.332, 0, { alpha: true }); stick(brand, 1.15, 0.215, -1.2, 1.12, -1.332, Math.PI, { alpha: true });
      stick(model, 0.46, 0.115, 0.3, 0.86, 1.332, 0); stick(model, 0.46, 0.115, 1.05, 0.62, -1.362, Math.PI);
      for (const sz of [-1, 1]) stick(warn, 0.6, 0.15, -2.858, 0.3, sz * 0.5, -Math.PI / 2 - sz * 0.36, { rough: 0.35 });
      // Arbeitslicht (wird abends eingeschaltet)
      const sp = new THREE.SpotLight(0xfff0d8, 0, 34, 0.6, 0.6, 1.2); sp.position.set(1.7, 2.05, -0.86); sp.target.position.set(8, -1.5, -0.3); upper.add(sp); upper.add(sp.target); M.spot = sp;
    }

    // ================= Ausleger =================
    const boom = (M.boom = new THREE.Group()); boom.position.set(D.A[0], D.A[1], D.BOOM_Z); upper.add(boom);
    {
      const s = P();
      const prof = [[-0.18, 0.1], [0.6, 0.42], [2.2, 0.98], [2.9, 1.02], [4.6, 0.52], [5.62, 0.2], [5.86, 0.02], [5.8, -0.16], [5.3, -0.14], [4.2, 0.06], [2.9, 0.33], [2.3, 0.28], [0.7, -0.17], [0.05, -0.22], [-0.2, -0.08]];
      put(s, 'paint', YEL, U.extrude(prof, 0.56, 0.035, 3));
      put(s, 'paint', YEL, U.cyl(0.17, 0.6, 0, 0, 0, 'z', 20)); put(s, 'paint', YEL, U.cyl(0.14, 0.58, 5.7, 0, 0, 'z', 18));
      put(s, 'paint', YEL, U.cyl(0.11, 0.8, D.D[0], D.D[1], 0, 'z', 16)); put(s, 'steel', BARE, U.cyl(0.045, 0.9, D.D[0], D.D[1], 0, 'z', 10));
      for (const dz of [-0.12, 0.12]) put(s, 'paint', YEL, U.extrude([[2.4, 0.98], [3.12, 0.98], [2.92, 1.24], [2.6, 1.24]], 0.06, 0.01).translate(0, 0, dz));
      put(s, 'steel', BARE, U.cyl(0.04, 0.36, D.F[0], D.F[1], 0, 'z', 10)); put(s, 'steel', BARE, U.cyl(0.05, 0.66, 5.7, 0, 0, 'z', 10));
      const hose = [[0.55, 0.47], [2.2, 1.05], [2.95, 1.09], [4.6, 0.59], [5.5, 0.3]];
      for (const z of [-0.23, -0.17, 0.17, 0.23]) for (let i = 0; i < hose.length - 1; i++) put(s, 'matte', BLACK, U.tube(hose[i][0], hose[i][1], z, hose[i + 1][0], hose[i + 1][1], z, 0.021, 6));
      for (const x of [1.4, 3.8, 5.0]) put(s, 'matte', DARK, U.box(0.07, 0.03, 0.54, x, x === 1.4 ? 0.79 : x === 3.8 ? 0.8 : 0.45, 0, 0, 0, x === 1.4 ? 0.34 : -0.29));
      put(s, 'matte', BLACK, U.rbox(0.1, 0.1, 0.13, 0.02, 2.3, 0.72, 0.34));
      flush(boom, s);
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07).rotateY(Math.PI / 2), M.lamp); lm.position.set(2.352, 0.72, 0.34); boom.add(lm);
      for (const sz of [-1, 1]) { const m = Gf.decal(M.tex.brand, 1.5, 0.28, { alpha: true }); m.position.set(4.0, 0.42, sz * 0.283); m.rotation.set(0, sz > 0 ? 0 : Math.PI, sz * -0.285); boom.add(m); }
    }
    // ================= Stiel =================
    const arm = (M.arm = new THREE.Group()); arm.position.set(D.B[0], D.B[1], 0); boom.add(arm);
    {
      const s = P();
      const prof = [[-0.92, 0.3], [-0.75, 0.48], [0.2, 0.5], [0.75, 0.52], [2.5, 0.2], [2.95, 0.12], [3.02, -0.02], [2.9, -0.13], [2.3, -0.14], [0.3, -0.2], [-0.15, -0.16], [-0.6, 0.12]];
      put(s, 'paint', YEL, U.extrude(prof, 0.4, 0.03, 3));
      put(s, 'paint', YEL, U.cyl(0.15, 0.46, 0, 0, 0, 'z', 18)); put(s, 'paint', YEL, U.cyl(0.1, 0.3, D.E[0], D.E[1], 0, 'z', 14));
      for (const dz of [-0.11, 0.11]) put(s, 'paint', YEL, U.extrude([[0.46, 0.5], [0.98, 0.5], [0.82, 0.66], [0.62, 0.66]], 0.05, 0.01).translate(0, 0, dz));
      put(s, 'steel', BARE, U.cyl(0.035, 0.34, D.H[0], D.H[1] + 0.08, 0, 'z', 10));
      put(s, 'paint', YEL, U.cyl(0.075, 0.5, D.K[0], D.K[1], 0, 'z', 14)); put(s, 'paint', YEL, U.cyl(0.1, 0.5, D.G[0], D.G[1], 0, 'z', 14));
      put(s, 'steel', BARE, U.cyl(0.04, 0.6, D.K[0], D.K[1], 0, 'z', 10)); put(s, 'steel', BARE, U.cyl(0.045, 0.62, D.G[0], D.G[1], 0, 'z', 10));
      for (const z of [-0.07, 0.07]) put(s, 'matte', BLACK, U.tube(-0.6, 0.52, z, 0.5, 0.56, z, 0.018, 6));
      flush(arm, s);
      for (const sz of [-1, 1]) { const m = Gf.decal(M.tex.model, 0.6, 0.15); m.position.set(0.95, 0.2, sz * 0.203); m.rotation.set(0, sz > 0 ? 0 : Math.PI, sz * -0.12); arm.add(m); }
    }
    // Gestänge am Löffel
    M.linkA = new THREE.Group(); M.linkA.position.set(D.K[0], D.K[1], 0); arm.add(M.linkA);
    { const s = P(); for (const z of [-0.26, 0.26]) put(s, 'paint', YEL, U.rbox(D.LA + 0.14, 0.11, 0.035, 0.012, D.LA / 2, 0, z)); put(s, 'steel', BARE, U.cyl(0.04, 0.6, D.LA, 0, 0, 'z', 10)); flush(M.linkA, s); }
    M.linkB = new THREE.Group(); arm.add(M.linkB);
    { const s = P(); for (const z of [-0.17, 0.17]) put(s, 'paint', YEL, U.rbox(D.LB + 0.16, 0.13, 0.05, 0.015, D.LB / 2, 0, z)); put(s, 'paint', YEL, U.box(0.24, 0.1, 0.34, D.LB / 2, 0, 0)); flush(M.linkB, s); }

    // ================= Löffel =================
    const bucket = (M.bucket = new THREE.Group()); bucket.position.set(D.G[0], D.G[1], 0); arm.add(bucket);
    {
      const s = P(), S = D.SHELL, W = D.BW, BK = 0x2f3032;
      put(s, 'paint', BK, strip(S, W, 0.022));
      for (const sz of [-1, 1]) put(s, 'paint', BK, U.extrude(S, 0.026, 0.004).translate(0, 0, sz * (W / 2 - 0.013)));
      for (const sz of [-1, 1]) put(s, 'steel', BARE, U.extrude([[1.0, 0.0], [1.4, -0.01], [1.37, 0.22], [1.3, 0.42]], 0.02, 0.003).translate(0, 0, sz * (W / 2 + 0.005)));
      for (const dz of [-0.2, 0.2]) put(s, 'paint', BK, U.extrude([[-0.17, -0.11], [0.12, -0.13], [0.14, 0.64], [-0.03, 0.68], [-0.23, 0.5]], 0.045, 0.01).translate(0, 0, dz));
      put(s, 'steel', BARE, U.cyl(0.045, 0.5, D.MB[0], D.MB[1], 0, 'z', 10));
      put(s, 'steel', 0x77736c, U.xf(U.box(0.2, 0.035, W + 0.02), 1.31, 0.012, 0, 0, 0, 0.02));
      for (let i = 0; i < 5; i++) put(s, 'steel', BARE, U.extrude([[1.3, 0.055], [1.53, -0.035], [1.3, -0.035]], 0.085, 0.006).translate(0, 0, -0.52 + i * 0.26));
      for (const x of [0.2, 0.62, 1.02]) put(s, 'paint', BK, strip(S.slice(3).map((p) => [p[0] * 1.012 + 0.004, p[1] * 1.03 + 0.004]), 0.09, 0.012).translate(0, 0, (x - 0.62) * 1.25));
      put(s, 'paint', BK, U.box(0.03, 0.08, W - 0.02, 0.1, -0.02, 0));
      flush(bucket, s, { crease: 34 });
      // Füllung: ein Erdhügel, der mit dem Inhalt wächst
      const nx = 9, nz = 7, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = i / (nx - 1) * 1.3; uv[(j * nx + i) * 2 + 1] = j / (nz - 1) * 1.2; }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); fg.setIndex(idx);
      const fm = new THREE.Mesh(fg, Gf.mat.soil); fm.castShadow = true; fm.receiveShadow = true; fm.visible = false; bucket.add(fm);
      let last = -1;
      M.setFill = function (f) {                                             // f = Anteil am gestrichenen Inhalt (bis etwa 1,3 gehäuft)
        if (Math.abs(f - last) < 0.004) return; last = f; fm.visible = f > 0.02; if (!fm.visible) return;
        const lev = Math.pow(U.clamp(f, 0, 1), 0.7), heap = Math.max(0, f - 0.7) * 0.5;
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const tx = i / (nx - 1), tz = j / (nz - 1), x = 0.13 + tx * 1.2, z = (tz - 0.5) * (W - 0.07), sy = D.shellY(x) - 0.03;
          const border = i === 0 || j === 0 || i === nx - 1 || j === nz - 1, dome = Math.sin(tx * Math.PI) * Math.pow(Math.sin(tz * Math.PI), 0.7);
          let y = U.lerp(sy, 0.02, lev) - heap * dome - (border ? 0 : (U.hash2(i * 7 + 3, j * 13 + 1) - 0.5) * 0.07 * lev);
          if (border) y = Math.min(Math.max(y, -0.01), sy); else y = Math.min(y, sy);
          const k = (j * nx + i) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        }
        fg.attributes.position.needsUpdate = true; fg.computeVertexNormals();
      };
    }
    // ================= Zylinder =================
    M.mkCyl = (parent, bore, rod, Lmin, stroke, z) => hydCyl(parent, bore, rod, Lmin, stroke, z);
    return M;
  }
  BG.MachineModel = { build, D, TRACK_LEN, YEL, DARK };
})();
