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

  const P = () => ({ paint: [], matte: [], steel: [], chrome: [], bucket: [], edge: [] });
  const put = (set, key, hex, g) => { set[key].push(U.tint(g, hex)); return g; };
  function flush(parent, set, o) {
    const out = {};
    for (const k in set) if (set[k].length) { const m = U.mesh(set[k], Gf.mat[k], o); parent.add(m); out[k] = m; }
    return out;
  }
  // Schraube (Sechskant) mit Unterlegscheibe
  const bolt = (s, x, y, z, ax, r) => { r = r || 0.014; put(s, 'steel', 0x77726a, U.cyl(r, r * 1.1, x, y, z, ax, 6)); put(s, 'steel', 0x5a554e, U.cyl(r * 1.5, r * 0.3, x, y, z, ax, 10)); };
  // Blechtafel mit runden Ecken und Ausschnitten [x, y, b, h], liegt in XY
  function plate(w, h, th, r, holes) {
    const rr = (p, x, y, w, h, r) => { p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false); p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return p; };
    const sh = rr(new THREE.Shape(), -w / 2, -h / 2, w, h, r); for (const q of holes || []) sh.holes.push(rr(new THREE.Path(), q[0], q[1], q[2], q[3], 0.02));
    const b = Math.min(0.007, th / 2 - 0.001); return new THREE.ExtrudeGeometry(sh, { depth: th - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(th - 2 * b) / 2);
  }
  // Umriss um d nach außen versetzen
  function grow(pts, d) {
    let ar = 0; const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; } const sg = ar > 0 ? 1 : -1;
    return pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1; let x = ((p[1] - a[1]) / l1 + (b[1] - p[1]) / l2) * sg, y = (-(p[0] - a[0]) / l1 - (b[0] - p[0]) / l2) * sg; const l = Math.hypot(x, y) || 1; return [p[0] + (x / l) * d, p[1] + (y / l) * d]; });
  }
  // Rohr entlang von Punkten, an den Knicken rund
  const pipe = (s, key, hex, pts, r, seg) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; put(s, key, hex, U.tube(a[0], a[1], a[2], b[0], b[1], b[2], r, seg || 8)); if (i) put(s, key, hex, new THREE.SphereGeometry(r * 1.02, 8, 6).translate(a[0], a[1], a[2])); } };
  // biegsamer Schlauch, der sich zwischen zwei bewegten Punkten spannt
  function flexHose(parent, zs, r) {
    const n = 14, k = 6, vc = zs.length * (n + 1) * (k + 1), pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), idx = [];
    for (let h = 0; h < zs.length; h++) for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = h * (n + 1) * (k + 1) + i * (k + 1) + j, b = a + k + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vc * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vc * 3).fill(0.008), 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, Gf.mat.matte); m.castShadow = true; m.frustumCulled = false; parent.add(m);
    // p = Anfang, t = Richtung am Anfang, q = Ende, u = Richtung am Ende (alles in der Ebene des Arms)
    return function (px, py, tx, ty, qx, qy, ux, uy) {
      const ax = px + tx, ay = py + ty, bx = qx + ux, by = qy + uy; let o = 0;
      for (let h = 0; h < zs.length; h++) for (let i = 0; i <= n; i++) {
        const t = i / n, s = 1 - t, x = s * s * s * px + 3 * s * s * t * ax + 3 * s * t * t * bx + t * t * t * qx, y = s * s * s * py + 3 * s * s * t * ay + 3 * s * t * t * by + t * t * t * qy;
        let dx = s * s * (ax - px) + 2 * s * t * (bx - ax) + t * t * (qx - bx), dy = s * s * (ay - py) + 2 * s * t * (by - ay) + t * t * (qy - by); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const z = zs[h] * (1 + 0.12 * Math.sin(t * Math.PI));
        for (let j = 0; j <= k; j++) { const w = (j / k) * 6.2832, c = Math.cos(w), e = Math.sin(w); nor[o] = -dy * c; nor[o + 1] = dx * c; nor[o + 2] = e; pos[o] = x + nor[o] * r; pos[o + 1] = y + nor[o + 1] * r; pos[o + 2] = z + e * r; o += 3; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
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
    pipe(s, 'steel', 0x6d6a64, [[0.13, bore * 0.6, 0.02], [0.13, bore + 0.035, 0.02], [Lb - 0.09, bore + 0.035, 0.02], [Lb - 0.09, bore * 0.6, 0.02]], 0.012, 6); pipe(s, 'matte', BLACK, [[0.09, bore * 0.6, -0.03], [0.09, bore + 0.04, -0.03]], 0.016, 6);
    for (const x of [Lb * 0.33, Lb * 0.66]) put(s, 'matte', BLACK, U.box(0.03, 0.05, 0.07, x, bore + 0.022, 0.02));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; bolt(s, Lb + 0.07, Math.cos(a) * bore * 0.85, Math.sin(a) * bore * 0.85, 'x', 0.011); }
    put(s, 'steel', BARE, U.cyl(bore * 0.55, bore * 1.75, 0, 0, 0, 'z', 14));
    const Lr = stroke + 0.3;
    put(r, 'chrome', 0xffffff, U.cyl(rod, Lr, -Lr / 2 - 0.05, 0, 0, 'x', 14));
    put(r, 'paint', YEL, U.cyl(rod * 1.9, rod * 2.6, 0, 0, 0, 'z', 14));
    put(r, 'paint', YEL, U.cyl(rod * 1.3, 0.1, -0.08, 0, 0, 'x', 12)); put(r, 'steel', BARE, U.cyl(rod * 1.0, rod * 3.0, 0, 0, 0, 'z', 12));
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
        // Laufrollen mit Bund, Deckel und Schrauben, Kettenführung, Trittstufe, Fahrmotor
        const zo = z0 + sz * 0.16; for (let i = 0; i < 8; i++) { const x = -1.33 + i * 0.38; for (const d of [-0.075, 0.075]) put(s, 'steel', 0x625d56, U.cyl(0.122, 0.022, x, 0.158, z0 + d, 'z', 16)); put(s, 'paint', DARK, U.cyl(0.05, 0.03, x, 0.17, zo - sz * 0.004, 'z', 12)); for (const d of [-0.075, 0.075]) bolt(s, x + d, 0.275, zo, 'z', 0.013); }
        for (const x of [-0.95, 0.95]) put(s, 'paint', DARK, U.box(0.3, 0.13, 0.03, x, 0.2, zo));
        put(s, 'paint', DARK, plate(1.0, 0.2, 0.02, 0.03).translate(0.15, 0.45, zo + sz * 0.008)); for (const x of [-0.3, 0.6]) for (const y of [0.38, 0.52]) bolt(s, x, y, zo + sz * 0.022, 'z');
        put(s, 'matte', BLACK, U.box(0.44, 0.03, 0.09, -0.75, 0.6, z0 + sz * 0.19)); put(s, 'steel', 0x5c5852, U.cyl(0.13, 0.03, D.TX, D.TY, zo - sz * 0.0, 'z', 20)); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; bolt(s, D.TX + Math.cos(a) * 0.09, D.TY + Math.sin(a) * 0.09, zo + sz * 0.02, 'z', 0.012); }
        put(s, 'paint', DARK, U.cyl(0.2, 0.05, -D.TX, D.TY, zo + sz * 0.02, 'z', 24)); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; bolt(s, -D.TX + Math.cos(a) * 0.165, D.TY + Math.sin(a) * 0.165, zo + sz * 0.05, 'z', 0.014); }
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
      const sh = [U.box(0.172, 0.022, 0.6, -0.004, 0, 0), U.box(0.03, 0.02, 0.6, 0.088, 0.014, 0, 0, 0, 0.25)];
      for (const x of [-0.062, 0, 0.062]) { sh.push(U.box(0.024, 0.02, 0.59, x, 0.018, 0)); sh.push(U.box(0.015, 0.02, 0.585, x, 0.036, 0)); }
      for (const z of [-0.1, 0.1]) { sh.push(U.box(0.17, 0.07, 0.045, 0, -0.045, z)); for (const x of [-0.034, 0.034]) sh.push(U.cyl(0.014, 0.014, x, 0.017, z, 'y', 6)); }
      sh.push(U.cyl(0.024, 0.27, 0.085, -0.048, 0, 'z', 8));
      const shoeGeo = U.merge(sh.map((g) => U.tint(g, RUST)), true);
      // Schlamm zwischen den Stegen, fährt mit der Kette mit
      const mudGeo = (() => { const r = U.rng(17), l = []; for (let i = 0; i < 7; i++) { const g = Gf.lumpGeo(1, 5 + i); l.push(U.xf(g, (r() < 0.5 ? -0.031 : 0.031) + (r() - 0.5) * 0.02, 0.018, (r() - 0.5) * 0.5, r() * 3, r() * 6, r() * 3, 0.03 + r() * 0.03, 0.02 + r() * 0.012, 0.03 + r() * 0.07)); } return U.merge(l); })();
      M.tracks = [];
      const o = { x: 0, y: 0, a: 0 }, mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      for (const sz of [-1, 1]) {
        const im = new THREE.InstancedMesh(shoeGeo, Gf.mat.track, D.SHOES), mud = new THREE.InstancedMesh(mudGeo, Gf.mat.clod, D.SHOES), rm = U.rng(sz > 0 ? 3 : 8), loc = [];
        for (let i = 0; i < D.SHOES; i++) { const k = 0.8 + rm() * 0.4; im.setColorAt(i, new THREE.Color(k, k * (0.95 + rm() * 0.08), k * 0.95)); const f = rm() < 0.2 ? 0.001 : 0.5 + rm() * 0.75; loc.push(new THREE.Matrix4().compose(new THREE.Vector3(0, 0, (rm() - 0.5) * 0.12), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rm() < 0.5 ? 0 : Math.PI), new THREE.Vector3(1, f, rm() * 0.4 + 0.7))); }
        mud.receiveShadow = true; mud.frustumCulled = false; root.add(mud);
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; root.add(im);
        const z0 = (sz * D.GAUGE) / 2, pitch = TRACK_LEN / D.SHOES;
        const tr = { mesh: im, off: 0, set(off) {
          tr.off = off;
          for (let i = 0; i < D.SHOES; i++) { trackAt(i * pitch - off, o); e.set(0, 0, o.a - Math.PI / 2); q.setFromEuler(e); v.set(o.x, o.y, z0); im.setMatrixAt(i, mt.compose(v, q, one)); mud.setMatrixAt(i, mt.multiply(loc[i])); }
          im.instanceMatrix.needsUpdate = true; mud.instanceMatrix.needsUpdate = true;
        } };
        tr.set(0); M.tracks.push(tr);
      }
    }

    // ================= Oberwagen =================
    const pivot = (M.pivot = new THREE.Group()); pivot.position.y = D.PIVOT_Y; root.add(pivot);
    const upper = (M.upper = new THREE.Group()); upper.rotation.order = 'YZX'; pivot.add(upper);
    {
      const s = P();
      put(s, 'paint', YEL, U.rbox(3.45, 0.26, 2.74, 0.04, -0.375, 0.15, 0)); put(s, 'paint', DARK, U.rbox(3.3, 0.08, 2.6, 0.02, -0.375, -0.01, 0));
      for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) bolt(s, -1.85 + i * 0.36, 0.08, sz * 1.376, 'z', 0.013);
      // Motorraum: dunkler Kern, davor einzelne Türen mit Fugen, Scharnieren und Griffen
      put(s, 'matte', 0x17181a, U.box(1.8, 1.12, 2.58, -1.15, 0.85, 0));
      put(s, 'paint', YEL, U.rbox(1.86, 0.05, 2.7, 0.02, -1.15, 1.43, 0)); put(s, 'paint', YEL, U.box(0.05, 1.1, 2.6, -0.245, 0.86, 0)); put(s, 'paint', YEL, U.box(0.05, 1.1, 2.6, -2.05, 0.86, 0));
      for (const sz of [-1, 1]) {
        const zf = sz * 1.318, zo = sz * 1.334, put2 = (g, x, y) => put(s, 'paint', YEL, g.translate(x, y, zf));
        put2(plate(0.86, 1.09, 0.032, 0.03, [[-0.33, -0.44, 0.66, 0.56]]), -1.61, 0.852); put2(plate(0.9, 1.09, 0.032, 0.03), -0.715, 0.852);
        for (let i = 0; i < 9; i++) put(s, 'paint', i % 2 ? 0xe2a10a : YEL, U.box(0.67, 0.058, 0.008, -1.61, 0.45 + i * 0.062, sz * 1.306, sz * 0.75, 0, 0));
        put(s, 'matte', BLACK, U.box(0.67, 0.57, 0.01, -1.61, 0.69, sz * 1.292));
        for (const [x, o] of [[-2.025, 1], [-1.17, 1]]) for (const y of [0.45, 1.25]) { put(s, 'steel', 0x6b675f, U.cyl(0.016, 0.1, x - 0.004 * o, y, zo, 'y', 8)); put(s, 'paint', YEL, U.box(0.07, 0.075, 0.008, x + 0.045, y, zo)); bolt(s, x + 0.055, y + 0.018, zo + sz * 0.004, 'z', 0.008); bolt(s, x + 0.055, y - 0.018, zo + sz * 0.004, 'z', 0.008); }
        for (const x of [-1.235, -0.325]) { put(s, 'matte', BLACK, plate(0.075, 0.15, 0.014, 0.02).translate(x, 0.86, zo)); put(s, 'steel', 0x8a857c, U.box(0.03, 0.1, 0.014, x, 0.86, zo + sz * 0.01)); put(s, 'chrome', 0xffffff, U.cyl(0.011, 0.012, x, 0.76, zo + sz * 0.004, 'z', 10)); }
        // Handlauf an der Tür und Hebeöse
        pipe(s, 'matte', BLACK, [[-0.95, 1.31, zo], [-0.95, 1.31, sz * 1.38], [-0.5, 1.31, sz * 1.38], [-0.5, 1.31, zo]], 0.011, 6);
      }
      // Motorhaube mit zwei Klappen, Gitter, Scharnieren und Griffen
      for (const x of [-0.73, -1.6]) { put(s, 'paint', YEL, U.rbox(0.83, 0.05, 1.5, 0.018, x, 1.475, 0.42)); put(s, 'paint', YEL, U.rbox(0.62, 0.03, 1.2, 0.014, x, 1.502, 0.42)); for (const z of [0.0, 0.84]) put(s, 'steel', 0x6b675f, U.cyl(0.014, 0.12, x < -1 ? -2.02 : -0.31, 1.5, z, 'z', 8)); pipe(s, 'matte', BLACK, [[x - 0.1, 1.51, 1.08], [x - 0.1, 1.55, 1.08], [x + 0.1, 1.55, 1.08], [x + 0.1, 1.51, 1.08]], 0.009, 6); }
      put(s, 'matte', BLACK, U.box(1.3, 0.02, 0.72, -1.2, 1.462, -0.86)); for (let i = 0; i < 22; i++) put(s, 'paint', DARK, U.box(0.018, 0.03, 0.7, -1.81 + i * 0.058, 1.478, -0.86)); for (const z of [-1.215, -0.505]) put(s, 'paint', YEL, U.box(1.34, 0.04, 0.035, -1.2, 1.475, z)); for (const x of [-1.86, -0.54]) put(s, 'paint', YEL, U.box(0.035, 0.04, 0.74, x, 1.475, -0.86));
      for (const x of [-1.95, -1.15, -0.35]) for (const z of [-1.27, 1.27]) bolt(s, x, 1.46, z, 'y', 0.014);
      // Dieseltank und Werkzeugkasten vorn rechts
      put(s, 'paint', YEL, U.rbox(1.18, 0.8, 0.84, 0.05, 0.35, 0.66, 0.9)); put(s, 'paint', YEL, U.rbox(0.46, 0.42, 0.84, 0.03, 1.16, 0.47, 0.9));
      put(s, 'matte', BLACK, U.box(0.012, 0.7, 0.86, 0.945, 0.62, 0.9));
      put(s, 'paint', YEL, plate(1.0, 0.6, 0.016, 0.04).translate(0.35, 0.66, 1.322)); for (const x of [-0.1, 0.8]) for (const y of [0.42, 0.9]) bolt(s, x, y, 1.334, 'z', 0.012);
      put(s, 'paint', YEL, plate(0.36, 0.32, 0.016, 0.03).translate(1.16, 0.47, 1.322)); put(s, 'matte', BLACK, plate(0.1, 0.05, 0.016, 0.015).translate(1.16, 0.58, 1.334)); put(s, 'chrome', 0xffffff, U.cyl(0.009, 0.014, 1.16, 0.53, 1.334, 'z', 10));
      put(s, 'steel', 0x8a857c, U.cyl(0.075, 0.05, 0.62, 1.08, 1.0, 'y', 20)); put(s, 'matte', BLACK, U.cyl(0.062, 0.04, 0.62, 1.12, 1.0, 'y', 8)); put(s, 'matte', BLACK, U.box(0.03, 0.4, 0.012, -0.17, 0.66, 1.333));
      // rutschfeste Trittflächen mit Noppen
      const tread = (x, y, z, w, d) => { put(s, 'matte', BLACK, U.box(w, 0.012, d, x, y, z)); const nx = Math.round(w / 0.075), nz = Math.round(d / 0.075); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put(s, 'matte', 0x222426, U.box(0.03, 0.008, 0.012, x - w / 2 + (i + 0.5) * (w / nx), y + 0.009, z - d / 2 + (j + 0.5) * (d / nz), 0, (i + j) & 1 ? 0.78 : -0.78, 0)); };
      tread(1.16, 0.686, 0.9, 0.42, 0.78); tread(0.2, 1.066, 0.9, 0.7, 0.76); tread(-1.6, 1.52, 0.42, 0.5, 0.9);
      pipe(s, 'matte', BLACK, [[1.36, 0.12, 1.3], [1.42, 0.12, 1.3], [1.42, 0.12, 0.55], [1.36, 0.12, 0.55]], 0.016); put(s, 'steel', 0x5c5852, U.box(0.12, 0.02, 0.5, 1.44, 0.3, 1.02));
      // Gegengewicht (in der Draufsicht hinten rund), Teilfuge, Hebeösen, Schrauben
      const cwP = (a, o) => { const f = (t) => [-2.02 - 0.9 * Math.cos(t) * 0.98, 1.37 * Math.sin(t) * (0.86 + 0.14 * Math.abs(Math.sin(t)))], p = f(a), q = f(a + 0.002); let nx = -(q[1] - p[1]), nz = q[0] - p[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; return [p[0] + nx * o, p[1] + nz * o, nx, nz]; };
      const ring = (o) => { const c = []; for (let i = 0; i <= 28; i++) { const p = cwP(-Math.PI / 2 + (i / 28) * Math.PI, o); c.push([p[0], p[1]]); } return c; };
      put(s, 'matte', 0x33363a, extrudeY(ring(0), 0.86, 0.035).translate(0, 0.42, 0)); put(s, 'matte', 0x17181a, extrudeY(ring(-0.03), 0.05, 0).translate(0, 0.86, 0)); put(s, 'matte', 0x33363a, extrudeY(ring(0), 0.42, 0.05).translate(0, 1.085, 0));
      for (const z of [-0.62, 0.62]) { pipe(s, 'steel', 0x5c5852, [[-2.42, 1.28, z], [-2.42, 1.37, z], [-2.24, 1.37, z], [-2.24, 1.28, z]], 0.022); put(s, 'steel', 0x5c5852, U.cyl(0.05, 0.02, -2.3, 1.3, z * 1.5, 'y', 6)); }
      put(s, 'matte', BLACK, U.rbox(0.09, 0.07, 0.1, 0.015, -2.83, 1.34, 0)); put(s, 'matte', BLACK, U.box(0.05, 0.05, 0.05, -2.8, 1.29, 0)); M.cw = cwP;
      // Lagerböcke für den Ausleger
      const foot = [[-0.4, 0.26], [0.8, 0.26], [0.66, 0.72], [0.46, 1.1], [0.14, 1.1], [-0.22, 0.72]];
      for (const dz of [-0.34, 0.34]) put(s, 'paint', YEL, U.extrude(foot, 0.07, 0.012).translate(0, 0, D.BOOM_Z + dz));
      for (const dz of [-D.CZ, D.CZ]) put(s, 'paint', YEL, U.box(0.3, 0.2, 0.12, D.C[0], D.C[1], D.BOOM_Z + dz));
      put(s, 'steel', BARE, U.cyl(0.05, 0.9, D.A[0], D.A[1], D.BOOM_Z, 'z', 12));
      put(s, 'matte', DARK, U.rbox(0.5, 0.5, 0.5, 0.05, -0.02, 0.53, D.BOOM_Z));
      // Steuerblock, von dem die Schläuche zum Ausleger gehen
      put(s, 'steel', 0x55524c, U.rbox(0.24, 0.34, 0.56, 0.02, -0.12, 0.93, D.BOOM_Z)); for (const z of [-0.2, -0.13, 0.13, 0.2]) { put(s, 'steel', BARE, U.cyl(0.03, 0.05, -0.12, 1.12, D.BOOM_Z + z, 'y', 6)); bolt(s, 0.004, 0.98, D.BOOM_Z + z, 'x', 0.016); }
      for (const dz of [-0.386, 0.386]) { put(s, 'paint', YEL, U.cyl(0.12, 0.03, D.A[0], D.A[1], D.BOOM_Z + dz, 'z', 22)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; bolt(s, D.A[0] + Math.cos(a) * 0.085, D.A[1] + Math.sin(a) * 0.085, D.BOOM_Z + dz * 1.045, 'z', 0.012); } }
      // Auspuff mit Hitzeschutz und schrägem Ende, Luftfilter mit Vorabscheider
      put(s, 'steel', 0x3a3632, U.cyl(0.055, 0.5, -1.35, 1.72, 0.86, 'y', 18)); put(s, 'steel', 0x57504a, U.cyl(0.085, 0.3, -1.35, 1.64, 0.86, 'y', 20)); for (let i = 0; i < 5; i++) put(s, 'matte', BLACK, U.cyl(0.0865, 0.012, -1.35, 1.54 + i * 0.05, 0.86, 'y', 20));
      put(s, 'steel', 0x2c2826, U.xf(U.cyl(0.056, 0.2, 0, 0.08, 0, 'y', 18), -1.35, 1.93, 0.86, 0, 0, 0.5)); put(s, 'matte', 0x050505, U.xf(U.cyl(0.048, 0.01, 0, 0.18, 0, 'y', 16), -1.35, 1.93, 0.86, 0, 0, 0.5));
      put(s, 'matte', BLACK, U.cyl(0.07, 0.2, -0.4, 1.55, -0.62, 'y', 18)); put(s, 'matte', DARK, U.cyl(0.12, 0.13, -0.4, 1.7, -0.62, 'y', 22, 0.1)); put(s, 'matte', BLACK, U.cyl(0.13, 0.025, -0.4, 1.775, -0.62, 'y', 22)); put(s, 'steel', BARE, U.cyl(0.018, 0.02, -0.4, 1.797, -0.62, 'y', 8));
      // Handläufe mit Fußplatten
      const rail = (pts) => { pipe(s, 'matte', BLACK, pts, 0.017); for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < 1.5) put(s, 'matte', BLACK, U.cyl(0.036, 0.012, p[0], p[1] + 0.012, p[2], 'y', 10)); };
      rail([[-0.2, 1.06, 1.28], [-0.2, 1.52, 1.28], [0.9, 1.52, 1.28], [0.9, 1.06, 1.28]]); rail([[0.35, 1.52, 1.28], [0.35, 1.06, 1.28]]);
      rail([[-0.35, 1.45, 1.26], [-0.35, 1.8, 1.26], [-1.9, 1.8, 1.26], [-1.9, 1.45, 1.26]]); rail([[-1.1, 1.8, 1.26], [-1.1, 1.45, 1.26]]);
      rail([[1.34, 0.68, 1.28], [1.34, 1.2, 1.28], [0.98, 1.2, 1.28], [0.93, 1.06, 1.28]]);
      // Kabine: Boden, Säulen, Dach, Brüstungen
      const cz = -0.865;
      put(s, 'matte', BLACK, U.box(1.74, 0.08, 0.97, 0.75, 0.31, cz));
      for (const x of [-0.085, 1.585]) for (const z of [-1.315, -0.415]) put(s, 'paint', DARK, U.rbox(0.075, 1.6, 0.075, 0.02, x, 1.13, z));
      put(s, 'paint', DARK, U.rbox(0.06, 1.0, 0.05, 0.015, 0.62, 1.42, -1.325));
      put(s, 'paint', YEL, U.rbox(1.88, 0.11, 1.06, 0.045, 0.75, 1.955, cz));
      put(s, 'matte', 0x222325, U.box(1.7, 0.02, 0.92, 0.75, 1.892, cz));
      // linke Seite: Tür (hinten) und festes Feld (vorn), Scharniere, Griff, Haltestange
      put(s, 'paint', YEL, plate(0.74, 0.62, 0.05, 0.03).translate(0.265, 0.64, -1.335)); put(s, 'paint', YEL, plate(0.96, 0.62, 0.05, 0.03).translate(1.128, 0.64, -1.335)); put(s, 'matte', BLACK, U.box(1.66, 0.58, 0.02, 0.75, 0.64, -1.33));
      for (const y of [0.48, 0.82, 1.6]) { put(s, 'matte', BLACK, U.cyl(0.02, 0.09, -0.115, y, -1.36, 'y', 10)); put(s, 'matte', BLACK, U.box(0.07, 0.05, 0.015, -0.08, y, -1.365)); }
      put(s, 'matte', BLACK, plate(0.16, 0.07, 0.02, 0.02).translate(0.5, 0.86, -1.362)); put(s, 'steel', BARE, U.box(0.11, 0.022, 0.018, 0.5, 0.86, -1.376)); put(s, 'chrome', 0xffffff, U.cyl(0.01, 0.012, 0.41, 0.86, -1.373, 'z', 10));
      pipe(s, 'matte', BLACK, [[0.72, 0.92, -1.35], [0.72, 0.92, -1.42], [0.72, 1.55, -1.42], [0.72, 1.55, -1.35]], 0.014);
      // Gummidichtungen um die Scheiben
      const seal = (x0, x1, y0, y1, z) => { for (const y of [y0, y1]) put(s, 'matte', BLACK, U.box(x1 - x0, 0.026, 0.016, (x0 + x1) / 2, y, z)); for (const x of [x0, x1]) put(s, 'matte', BLACK, U.box(0.026, y1 - y0, 0.016, x, (y0 + y1) / 2, z)); };
      seal(-0.04, 0.585, 0.965, 1.885, -1.343); seal(0.655, 1.54, 0.965, 1.885, -1.343); seal(-0.04, 1.54, 1.14, 1.885, -0.388);
      for (const y of [0.64, 1.885]) put(s, 'matte', BLACK, U.box(0.016, 0.026, 0.84, 1.61, y, cz)); for (const z of [cz - 0.42, cz + 0.42]) put(s, 'matte', BLACK, U.box(0.016, 1.24, 0.026, 1.61, 1.26, z));
      // Scheibenwischer (geparkt am rechten Holm), Sonnenblende, Dachluke, Antenne, Leuchtenschutz
      put(s, 'matte', BLACK, U.rbox(0.05, 0.05, 0.12, 0.012, 1.63, 1.89, -0.53)); pipe(s, 'matte', BLACK, [[1.645, 1.87, -0.53], [1.628, 1.42, -0.475]], 0.007, 6); put(s, 'matte', BLACK, U.beam(1.622, 1.68, -0.478, 1.622, 1.2, -0.468, 0.012, 0.02));
      put(s, 'matte', BLACK, U.xf(U.rbox(0.2, 0.016, 0.98, 0.006), 1.72, 1.945, cz, 0, 0, -0.22)); put(s, 'matte', 0x2b2d30, U.rbox(0.62, 0.035, 0.62, 0.014, 0.62, 2.02, cz)); pipe(s, 'matte', BLACK, [[0.52, 2.03, cz], [0.52, 2.065, cz], [0.72, 2.065, cz], [0.72, 2.03, cz]], 0.009, 6);
      pipe(s, 'matte', BLACK, [[0.05, 2.0, -0.5], [-0.12, 2.75, -0.5]], 0.004, 5); put(s, 'matte', BLACK, U.cyl(0.018, 0.05, 0.05, 2.02, -0.5, 'y', 8));
      for (const x of [0.12, 1.4]) for (const z of [-1.28, -0.45]) put(s, 'matte', BLACK, U.cyl(0.045, 0.05, x, 0.25, z, 'y', 12));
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
      pipe(s, 'matte', BLACK, [[1.44, 0.56, -0.53], [1.38, 0.93, -0.59]], 0.016);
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
      // Bildschirm in der Kabine: schaut zum Fahrer und zeigt echte Werte
      {
        const [cv, g] = U.canvas(384, 272), tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = U.maxAniso || 4;
        const mg = new THREE.Group(), pm = new THREE.Vector3(1.35, 0.97, -0.6), t = P(); mg.position.copy(pm); mg.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(D.EYE[0], D.EYE[1] - 0.05, D.EYE[2]), pm, new THREE.Vector3(0, 1, 0)));
        mg.scale.setScalar(0.86); put(t, 'matte', 0x1b1c1e, U.rbox(0.29, 0.215, 0.04, 0.016, 0, 0, -0.012)); for (let i = 0; i < 6; i++) put(t, 'matte', 0x33363a, U.rbox(0.03, 0.012, 0.006, 0.003, -0.1 + i * 0.04, -0.097, 0.009)); flush(mg, t, { cast: false });
        const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.177), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, color: 0xb4b4b4 })); sm.position.set(0, 0.008, 0.0095); mg.add(sm); upper.add(mg);
        let tNext = 0, oil = 58, cool = 78; const F = (px, b) => (b || 600) + ' ' + px + 'px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
        const gauge = (x, y, r, a, col, txt, sub) => { g.lineWidth = 11; g.lineCap = 'butt'; g.strokeStyle = '#26313a'; g.beginPath(); g.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * U.clamp(a, 0.01, 1))); g.stroke(); g.textAlign = 'center'; g.fillStyle = '#f2f4f5'; g.font = F(32, 700); g.fillText(txt, x, y + 10); g.fillStyle = '#93a5b1'; g.font = F(17); g.fillText(sub, x, y + r + 6); };
        const bar = (y, a, col, name, val) => { g.textAlign = 'left'; g.fillStyle = '#93a5b1'; g.font = F(18); g.fillText(name, 14, y); g.fillStyle = '#26313a'; g.fillRect(92, y - 12, 190, 12); g.fillStyle = col; g.fillRect(92, y - 12, 190 * U.clamp(a, 0, 1), 12); g.textAlign = 'right'; g.fillStyle = '#f2f4f5'; g.fillText(val, 370, y); };
        M.drawScreen = function (m, dt, near) {
          oil += (60 + 26 * m.engLoad - oil) * dt * 0.02; cool += (80 + 9 * m.engLoad - cool) * dt * 0.03;
          if ((tNext -= dt) > 0) return; tNext = near ? 0.2 : 1.5;
          const w = 384, h = 272; g.fillStyle = '#0b1115'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0ac0c'; g.fillRect(0, 0, w, 30); g.fillStyle = '#14130c'; g.font = F(22, 700); g.textAlign = 'left'; g.fillText('K 220 LC', 12, 22); g.textAlign = 'right'; g.fillText(m.lights ? 'LICHT  ·  P' : 'LEISTUNG  P', w - 12, 22);
          const d = m.depth == null ? 0 : m.depth; gauge(66, 92, 44, m.rpm / 2200, '#3fd27a', String(Math.round(m.rpm / 10) * 10), 'U/min'); gauge(192, 92, 44, m.engLoad, m.engLoad > 0.9 ? '#ff6a3c' : '#3fd27a', Math.round(m.engLoad * 100) + '%', 'Last'); gauge(318, 92, 44, m.load / (m.cap * 1.3), '#f0ac0c', U.fmtNum(m.load * 1.7, 1), 'Tonnen');
          bar(176, 0.72, '#3fd27a', 'Diesel', '72 %'); bar(201, (cool - 40) / 70, cool > 100 ? '#ff6a3c' : '#4cb4ff', 'Kühlwasser', Math.round(cool) + ' °C'); bar(226, (oil - 20) / 80, '#4cb4ff', 'Hydrauliköl', Math.round(oil) + ' °C');
          g.fillStyle = '#16212a'; g.fillRect(8, 236, w - 16, 30); g.textAlign = 'left'; g.fillStyle = '#93a5b1'; g.font = F(20); g.fillText('Löffelspitze', 16, 258); g.textAlign = 'right'; g.fillStyle = d < -0.005 ? '#ffc93c' : '#f2f4f5'; g.font = F(26, 700); g.fillText((d > 0.005 ? '+' : d < -0.005 ? '−' : '') + U.fmtNum(Math.abs(d), 2) + ' m', w - 16, 260); g.textAlign = 'left';
          tx.needsUpdate = true;
        };
      }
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
      stick(brand, 0.8, 0.15, -0.72, 1.12, 1.3355, 0, { alpha: true }); stick(brand, 0.8, 0.15, -0.72, 1.12, -1.3355, Math.PI, { alpha: true });
      stick(model, 0.46, 0.115, 0.35, 0.76, 1.3315, 0); stick(model, 0.46, 0.115, 1.15, 0.66, -1.3615, Math.PI);
      // Aufkleber am Gegengewicht folgen der Rundung
      const bend = (tex, a0, a1, y0, y1, o) => {
        const n = 14, p = [], nr = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const q = M.cw(U.lerp(a0, a1, i / n), 0.004); for (const k of [0, 1]) { p.push(q[0], k ? y1 : y0, q[1]); nr.push(q[2], 0, q[3]); uv.push(o.flip ? 1 - i / n : i / n, k); } if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 3, b, b + 3, b + 1); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex || null, color: o.color == null ? 0xffffff : U.col(o.color), transparent: !!o.alpha, alphaTest: o.alpha ? 0.02 : 0, roughness: o.rough || 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; upper.add(m);
      };
      const bigK = Gf.label(512, 96, (g, w, h) => { g.fillStyle = '#eeb01c'; g.font = 'italic 900 84px "Barlow Condensed", "Arial Narrow", Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText('KOMPASS', 6, h / 2 + 4, w - 12); }, true);
      bend(bigK, -0.5, 0.5, 0.98, 1.19, { alpha: true }); for (const sz of [-1, 1]) { bend(warn, sz > 0 ? 0.42 : -0.98, sz > 0 ? 0.98 : -0.42, 0.14, 0.29, { flip: sz < 0, rough: 0.35 }); bend(null, sz > 0 ? 1.06 : -1.14, sz > 0 ? 1.14 : -1.06, 0.17, 0.26, { color: 0xb01010, rough: 0.2 }); }
      // Arbeitslicht (wird abends eingeschaltet)
      const sp = new THREE.SpotLight(0xfff0d8, 0, 34, 0.6, 0.6, 1.2); sp.position.set(1.7, 2.05, -0.86); sp.target.position.set(8, -1.5, -0.3); upper.add(sp); upper.add(sp.target); M.spot = sp;
    }

    // ================= Ausleger =================
    const boom = (M.boom = new THREE.Group()); boom.position.set(D.A[0], D.A[1], D.BOOM_Z); upper.add(boom);
    {
      const s = P();
      const prof = [[-0.18, 0.1], [0.6, 0.42], [2.2, 0.98], [2.9, 1.02], [4.6, 0.52], [5.62, 0.2], [5.86, 0.02], [5.8, -0.16], [5.3, -0.14], [4.2, 0.06], [2.9, 0.33], [2.3, 0.28], [0.7, -0.17], [0.05, -0.22], [-0.2, -0.08]];
      // Kasten aus Blechen: die Seitenbleche stehen über, dazwischen die Schweißnaht
      put(s, 'paint', YEL, U.extrude(grow(prof, -0.016), 0.52, 0)); for (const z of [-0.264, 0.264]) put(s, 'paint', YEL, U.extrude(prof, 0.03, 0.006, 1).translate(0, 0, z));
      for (const z of [-0.247, 0.247]) { const q = grow(prof, -0.013); for (let i = 1; i < 6; i++) put(s, 'paint', 0xd89a0a, U.tube(q[i - 1][0], q[i - 1][1], z, q[i][0], q[i][1], z, 0.009, 5)); }
      for (const z of [-0.287, 0.287]) { put(s, 'paint', YEL, U.cyl(0.22, 0.018, 0, 0, z, 'z', 26)); put(s, 'paint', YEL, U.cyl(0.18, 0.018, D.D[0], D.D[1] + 0.02, z, 'z', 24)); put(s, 'paint', YEL, U.cyl(0.17, 0.018, 5.68, 0, z, 'z', 24)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; bolt(s, 5.68 + Math.cos(a) * 0.12, Math.sin(a) * 0.12, z * 1.03, 'z', 0.012); } }
      for (const z of [-0.3, 0.3]) pipe(s, 'steel', 0x8b8a86, [[0.1, 0.02, z * 0.99], [0.62, 0.2, z * 0.95], [2.1, 0.62, z * 0.95], [2.5, 0.42, z * 0.97]], 0.006, 5);
      put(s, 'paint', YEL, U.extrude([[3.4, 0.86], [3.75, 0.76], [3.64, 0.93], [3.52, 0.96]], 0.03, 0.004)); 
      put(s, 'paint', YEL, U.cyl(0.17, 0.6, 0, 0, 0, 'z', 20)); put(s, 'paint', YEL, U.cyl(0.14, 0.58, 5.7, 0, 0, 'z', 18));
      put(s, 'paint', YEL, U.cyl(0.11, 0.8, D.D[0], D.D[1], 0, 'z', 16)); put(s, 'steel', BARE, U.cyl(0.045, 0.9, D.D[0], D.D[1], 0, 'z', 10));
      for (const dz of [-0.12, 0.12]) put(s, 'paint', YEL, U.extrude([[2.4, 0.98], [3.12, 0.98], [2.92, 1.24], [2.6, 1.24]], 0.06, 0.01).translate(0, 0, dz));
      put(s, 'steel', BARE, U.cyl(0.04, 0.36, D.F[0], D.F[1], 0, 'z', 10)); put(s, 'steel', BARE, U.cyl(0.05, 0.66, 5.7, 0, 0, 'z', 10));
      const hose = [[0.62, 0.49], [2.2, 1.04], [2.95, 1.08], [4.6, 0.58], [5.2, 0.4]];
      for (const z of [-0.23, -0.17, 0.17, 0.23]) for (let i = 0; i < hose.length - 1; i++) put(s, 'steel', 0x3d3b38, U.tube(hose[i][0], hose[i][1], z, hose[i + 1][0], hose[i + 1][1], z, 0.017, 7));
      for (const z of [-0.23, -0.17, 0.17, 0.23]) { for (const p of [[0.62, 0.49, 0.334], [5.2, 0.4, -0.29]]) put(s, 'steel', BARE, U.xf(U.cyl(0.027, 0.07, 0, 0, 0, 'x', 6), p[0], p[1], z, 0, 0, p[2])); for (const p of [[2.2, 1.04], [2.95, 1.08], [4.6, 0.58]]) put(s, 'steel', 0x3d3b38, new THREE.SphereGeometry(0.0175, 7, 5).translate(p[0], p[1], z)); }
      // Leitungen zum Stielzylinder
      for (const z of [-0.05, 0.05]) pipe(s, 'matte', BLACK, [[2.62, 1.02, z * 4], [2.6, 1.12, z * 2.4], [2.72, 1.2, z]], 0.017)
      for (const x of [1.4, 3.8, 5.0]) put(s, 'matte', DARK, U.box(0.07, 0.03, 0.54, x, x === 1.4 ? 0.79 : x === 3.8 ? 0.8 : 0.45, 0, 0, 0, x === 1.4 ? 0.34 : -0.29));
      put(s, 'matte', BLACK, U.rbox(0.1, 0.1, 0.13, 0.02, 2.3, 0.72, 0.34));
      flush(boom, s);
      const lm = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07).rotateY(Math.PI / 2), M.lamp); lm.position.set(2.352, 0.72, 0.34); boom.add(lm);
      for (const sz of [-1, 1]) { const m = Gf.decal(M.tex.brand, 1.5, 0.28, { alpha: true }); m.position.set(4.0, 0.42, sz * 0.2815); m.rotation.set(0, sz > 0 ? 0 : Math.PI, sz * -0.285); boom.add(m); }
    }
    // ================= Stiel =================
    const arm = (M.arm = new THREE.Group()); arm.position.set(D.B[0], D.B[1], 0); boom.add(arm);
    {
      const s = P();
      const prof = [[-0.92, 0.3], [-0.75, 0.48], [0.2, 0.5], [0.75, 0.52], [2.5, 0.2], [2.95, 0.12], [3.02, -0.02], [2.9, -0.13], [2.3, -0.14], [0.3, -0.2], [-0.15, -0.16], [-0.6, 0.12]];
      put(s, 'paint', YEL, U.extrude(grow(prof, -0.014), 0.37, 0)); for (const z of [-0.187, 0.187]) put(s, 'paint', YEL, U.extrude(prof, 0.028, 0.006, 1).translate(0, 0, z));
      for (const z of [-0.171, 0.171]) { const q = grow(prof, -0.011); for (let i = 2; i < 5; i++) put(s, 'paint', 0xd89a0a, U.tube(q[i - 1][0], q[i - 1][1], z, q[i][0], q[i][1], z, 0.008, 5)); }
      for (const z of [-0.207, 0.207]) { put(s, 'paint', YEL, U.cyl(0.19, 0.016, 0, 0, z, 'z', 24)); put(s, 'paint', YEL, U.cyl(0.125, 0.016, D.K[0], D.K[1] - 0.01, z, 'z', 20)); }
      put(s, 'paint', YEL, U.cyl(0.15, 0.46, 0, 0, 0, 'z', 18)); put(s, 'paint', YEL, U.cyl(0.1, 0.3, D.E[0], D.E[1], 0, 'z', 14));
      for (const dz of [-0.11, 0.11]) put(s, 'paint', YEL, U.extrude([[0.46, 0.5], [0.98, 0.5], [0.82, 0.66], [0.62, 0.66]], 0.05, 0.01).translate(0, 0, dz));
      put(s, 'steel', BARE, U.cyl(0.035, 0.34, D.H[0], D.H[1] + 0.08, 0, 'z', 10));
      put(s, 'paint', YEL, U.cyl(0.075, 0.5, D.K[0], D.K[1], 0, 'z', 14)); put(s, 'paint', YEL, U.cyl(0.1, 0.5, D.G[0], D.G[1], 0, 'z', 14));
      put(s, 'steel', BARE, U.cyl(0.04, 0.6, D.K[0], D.K[1], 0, 'z', 10)); put(s, 'steel', BARE, U.cyl(0.045, 0.62, D.G[0], D.G[1], 0, 'z', 10));
      for (const z of [-0.07, 0.07]) { pipe(s, 'steel', 0x3d3b38, [[0.12, 0.525, z], [0.44, 0.535, z], [0.56, 0.6, z * 0.8], [0.7, 0.62, z * 0.5]], 0.016, 7); put(s, 'steel', BARE, U.cyl(0.026, 0.06, 0.12, 0.525, z, 'x', 6)); }
      for (const z of [-1, 1]) { put(s, 'steel', BARE, U.cyl(0.06, 0.02, D.G[0], D.G[1], z * 0.31, 'z', 16)); bolt(s, D.G[0] + 0.035, D.G[1], z * 0.322, 'z', 0.01); }
      flush(arm, s);
      for (const sz of [-1, 1]) { const m = Gf.decal(M.tex.model, 0.6, 0.15); m.position.set(0.95, 0.2, sz * 0.2025); m.rotation.set(0, sz > 0 ? 0 : Math.PI, sz * -0.12); arm.add(m); }
    }
    // Gestänge am Löffel
    M.linkA = new THREE.Group(); M.linkA.position.set(D.K[0], D.K[1], 0); arm.add(M.linkA);
    { const s = P(); for (const z of [-0.26, 0.26]) put(s, 'paint', YEL, U.rbox(D.LA + 0.14, 0.11, 0.035, 0.012, D.LA / 2, 0, z)); put(s, 'steel', BARE, U.cyl(0.04, 0.6, D.LA, 0, 0, 'z', 10)); flush(M.linkA, s); }
    M.linkB = new THREE.Group(); arm.add(M.linkB);
    { const s = P(); for (const z of [-0.17, 0.17]) put(s, 'paint', YEL, U.rbox(D.LB + 0.16, 0.13, 0.05, 0.015, D.LB / 2, 0, z)); put(s, 'paint', YEL, U.box(0.24, 0.1, 0.34, D.LB / 2, 0, 0)); for (const x of [0, D.LB]) put(s, 'steel', BARE, U.cyl(0.045, 0.46, x, 0, 0, 'z', 12)); flush(M.linkB, s); }

    // ================= Löffel =================
    const bucket = (M.bucket = new THREE.Group()); bucket.position.set(D.G[0], D.G[1], 0); arm.add(bucket);
    {
      const s = P(), S = D.SHELL, W = D.BW, BK = 0x2f3032;
      // runde Schale (Zwischenpunkte auf einer glatten Kurve)
      const R2 = new THREE.CatmullRomCurve3(S.map((p) => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(34).map((p) => [p.x, p.y]);
      put(s, 'bucket', BK, strip(R2, W, 0.024));
      for (const sz of [-1, 1]) {
        put(s, 'bucket', BK, U.extrude(R2, 0.028, 0.004).translate(0, 0, sz * (W / 2 - 0.014)));
        // Randverstärkung oben, Seitenschneide, Verschleißbleche unten, Schrauben
        put(s, 'bucket', BK, U.extrude([[0.08, -0.03], [1.04, -0.012], [1.04, 0.07], [0.1, 0.07]], 0.02, 0.004).translate(0, 0, sz * (W / 2 + 0.009)));
        put(s, 'edge', 0x9a958b, U.extrude([[0.98, -0.02], [1.42, -0.02], [1.39, 0.22], [1.3, 0.44], [1.2, 0.4], [1.24, 0.2]], 0.026, 0.005).translate(0, 0, sz * (W / 2 + 0.012)));
        put(s, 'bucket', BK, U.extrude([[0.34, 0.6], [0.62, 0.72], [0.95, 0.66], [1.12, 0.5], [1.18, 0.6], [0.96, 0.84], [0.66, 0.92], [0.38, 0.88], [0.24, 0.8]], 0.016, 0.003).translate(0, 0, sz * (W / 2 + 0.008)));
        for (const p of [[1.29, 0.1], [1.27, 0.24], [1.08, 0.03]]) bolt(s, p[0], p[1], sz * (W / 2 + 0.028), 'z', 0.018);
      }
      for (const dz of [-0.2, 0.2]) { put(s, 'bucket', BK, U.extrude([[-0.17, -0.11], [0.12, -0.13], [0.14, 0.64], [-0.03, 0.68], [-0.23, 0.5]], 0.05, 0.01).translate(0, 0, dz)); for (const q of [[0, 0, 0.1], [D.MB[0], D.MB[1], 0.09]]) put(s, 'bucket', BK, U.cyl(q[2], 0.075, q[0], q[1], dz, 'z', 20)); }
      put(s, 'edge', 0x8f8a80, U.cyl(0.045, 0.56, D.MB[0], D.MB[1], 0, 'z', 12)); put(s, 'edge', 0x8f8a80, U.cyl(0.05, 0.54, 0, 0, 0, 'z', 12));
      put(s, 'edge', 0x9a958b, U.xf(U.box(0.24, 0.04, W + 0.02), 1.3, 0.012, 0, 0, 0, 0.02)); put(s, 'edge', 0x9a958b, U.xf(U.box(0.05, 0.022, W + 0.02), 1.43, 0.0, 0, 0, 0, -0.18));
      // Zähne: Halter und aufgesteckte Spitze, nach vorn schmaler, vorn rund geschliffen
      for (let i = 0; i < 5; i++) {
        const z = -0.52 + i * 0.26, ad = U.extrude([[1.1, 0.065], [1.24, 0.085], [1.38, 0.062], [1.4, -0.03], [1.12, -0.03]], 0.1, 0.012), t = U.extrude([[1.335, 0.05], [1.36, 0.062], [1.45, 0.03], [1.515, -0.018], [1.523, -0.04], [1.505, -0.052], [1.42, -0.055], [1.335, -0.045]], 0.115, 0.012);
        const a = t.attributes.position; for (let k = 0; k < a.count; k++) a.setZ(k, a.getZ(k) * U.lerp(1, 0.62, U.smooth(1.36, 1.52, a.getX(k))));
        put(s, 'bucket', BK, ad.translate(0, 0, z)); put(s, 'edge', 0xaaa59b, t.translate(0, 0, z)); put(s, 'steel', 0x57534d, U.cyl(0.013, 0.125, 1.375, 0.01, z, 'z', 8));
      }
      for (const z of [-0.5, -0.25, 0, 0.25, 0.5]) put(s, 'bucket', BK, strip(R2.slice(13).map((p) => [0.62 + (p[0] - 0.62) * 1.024, p[1] * 1.026 + 0.002]), 0.075, 0.014).translate(0, 0, z));
      put(s, 'bucket', BK, U.rbox(0.09, 0.09, W + 0.01, 0.02, 0.1, -0.025, 0));
      flush(bucket, s, { crease: 34 });
      // Füllung: ein Erdhügel, der mit dem Inhalt wächst
      const nx = 19, nz = 15, pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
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
          let y = U.lerp(sy, 0.02, lev) - heap * dome - (border ? 0 : ((U.noise2(i * 0.55 + 3, j * 0.55 + 9) - 0.5) * 0.14 + (U.hash2(i * 7 + 3, j * 13 + 1) - 0.5) * 0.035) * lev);
          if (border) y = Math.min(Math.max(y, -0.01), sy); else y = Math.min(y, sy);
          const k = (j * nx + i) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        }
        fg.attributes.position.needsUpdate = true; fg.computeVertexNormals();
      };
    }
    // ================= Zylinder =================
    // biegsame Schläuche: Steuerblock → Ausleger, Ausleger → Stiel
    const h1 = flexHose(upper, [-0.23, -0.17, 0.17, 0.23].map((z) => z + D.BOOM_Z), 0.021), h2 = flexHose(boom, [-0.12, -0.06, 0.06, 0.12], 0.019);
    let la = 9, lt = 9;
    M.flex = function (al, th) {
      if (Math.abs(al - la) > 0.0008) { la = al; const c = Math.cos(al), s = Math.sin(al), a = al + 0.334, x = 0.6, y = 0.483; h1(-0.12, 1.12, -0.06, 0.34, D.A[0] + x * c - y * s, D.A[1] + x * s + y * c, -0.42 * Math.cos(a), -0.42 * Math.sin(a)); }
      if (Math.abs(th - lt) > 0.0008) { lt = th; const c = Math.cos(th), s = Math.sin(th), x = 0.1, y = 0.525; h2(5.22, 0.394, 0.42, 0.02, D.B[0] + x * c - y * s, D.B[1] + x * s + y * c, -0.42 * c - 0.12 * s, -0.42 * s + 0.12 * c); }
    };
    M.mkCyl = (parent, bore, rod, Lmin, stroke, z) => hydCyl(parent, bore, rod, Lmin, stroke, z);
    return M;
  }
  BG.MachineModel = { build, D, TRACK_LEN, YEL, DARK };
})();
