/* Bagger-Simulator – Bäume, Büsche und Wiese: echte Zweige und Halme aus Fotoscans auf 3D-Kronen */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx, TR = BG.Terrain;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- Bausteine ----------
  // Sammelt Blatt-Karten (Vierecke mit einem Bild aus der Tafel „laub“)
  function cards() {
    const p = [], n = [], u = [], c = [], a = V(), b = V(), q = V(), m = V();
    return {
      // Mitte, zwei Halbachsen, Bild [u0, v0, u1, v1], Kronenmitte, Kronengröße, Helligkeit
      add(o, ax, ay, t, cen, rad, lum, soft) {
        const N = m.crossVectors(ax, ay).normalize().clone(), pts = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
        for (const [s, r] of pts) {
          q.copy(o).addScaledVector(ax, s).addScaledVector(ay, r); p.push(q.x, q.y, q.z);
          a.set((q.x - cen.x) / rad.x, (q.y - cen.y) / rad.y + 0.18, (q.z - cen.z) / rad.z); const d = a.length(); a.normalize(); b.copy(N); if (b.dot(a) < 0) b.negate(); a.lerp(b, soft == null ? 0.22 : soft).normalize(); n.push(a.x, a.y, a.z);
          u.push(s < 0 ? t[0] : t[2], r < 0 ? t[1] : t[3]);
          const k = lum * U.clamp(0.3 + 0.75 * d * d, 0.3, 1.05) * (0.78 + 0.22 * U.clamp((q.y - cen.y) / rad.y * 0.5 + 0.6, 0, 1)); c.push(k, k, k);
        }
      },
      geo() { const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); return g; },
    };
  }
  // Holz: verjüngte Rohre entlang von Punkten
  function wood() {
    const p = [], n = [], u = [], d = V(), s = V(), t = V();
    return {
      tube(pts, r0, r1, seg) {
        let L = 0; const rings = pts.map((q, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; d.subVectors(b, a).normalize(); s.set(d.y, -d.x, 0.001 + d.z * 0.3).cross(d).normalize(); t.crossVectors(d, s);
          if (i) L += q.distanceTo(pts[i - 1]); const r = U.lerp(r0, r1, i / (pts.length - 1)), o = [];
          for (let k = 0; k <= seg; k++) { const w = (k / seg) * 6.2832, x = s.x * Math.cos(w) + t.x * Math.sin(w), y = s.y * Math.cos(w) + t.y * Math.sin(w), z = s.z * Math.cos(w) + t.z * Math.sin(w); o.push([q.x + x * r, q.y + y * r, q.z + z * r, x, y, z, (k / seg) * Math.max(1, Math.round(r0 * 7)), L * 0.8]); }
          return o;
        });
        for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) for (const v of [rings[i][k], rings[i + 1][k + 1], rings[i][k + 1], rings[i][k], rings[i + 1][k], rings[i + 1][k + 1]]) { p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); u.push(v[6], v[7]); }
      },
      geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; },
    };
  }
  const tile = (row, col, flip) => { const e = 0.004, a = [col / 4 + e, 1 - (row + 1) / 4 + e, (col + 1) / 4 - e, 1 - row / 4 - e]; return flip ? [a[2], a[1], a[0], a[3]] : a; };

  // Laubbaum, etwa 12 m hoch; near = ausführlich, sonst wenige große Karten für die Ferne
  function broad(seed, row, o, near) {
    const r = U.rng(seed), W = wood(), C = cards(), H = 12, R = V(o.w, o.h, o.w), cen = V(0, o.y, 0), ends = [];
    const bend = (q, dir, len, n, up, wob) => { const pts = [q.clone()], d = dir.clone().normalize(); for (let i = 0; i < n; i++) { d.x += (r() - 0.5) * wob; d.z += (r() - 0.5) * wob; d.y += up + (r() - 0.5) * wob * 0.5; d.normalize(); q = q.clone().addScaledVector(d, len / n); pts.push(q); } pts.d = d; return pts; };
    const trunk = bend(V(0, -0.3, 0), V((r() - 0.5) * 0.12, 1, (r() - 0.5) * 0.12), o.t, 4, 0.05, 0.12);
    W.tube([V(0, -0.35, 0)].concat(trunk.slice(1)), 0.27, 0.19, near ? 9 : 5);
    { const b = [V(0, -0.35, 0), V(trunk[1].x * 0.3, 0.35, trunk[1].z * 0.3)]; W.tube(b, 0.42, 0.26, near ? 9 : 5); }
    const top = trunk[trunk.length - 1], nl = o.limbs;
    for (let i = 0; i < nl; i++) {
      const a = (i / nl) * 6.283 + r() * 0.8, lead = i === 0, el = lead ? 1.35 : 0.35 + r() * 0.75, q = trunk[lead ? 4 : 3].clone().lerp(top, r());
      const L = (lead ? o.h * 1.25 : o.w * (0.75 + r() * 0.3)), limb = bend(q, V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), L, 4, 0.1, 0.5);
      W.tube(limb, 0.13, 0.045, near ? 6 : 3); ends.push(limb[4]);
      if (near) for (let k = 0; k < 4; k++) { const f = 1 + r() * 2.9, i0 = f | 0, st = limb[i0].clone().lerp(limb[Math.min(4, i0 + 1)], f - i0), a2 = a + (r() - 0.5) * 2.6, e2 = r() * 1.1 - 0.1, tw = bend(st, V(Math.cos(a2) * Math.cos(e2), Math.sin(e2), Math.sin(a2) * Math.cos(e2)), 1.3 + r() * 1.3, 2, 0.06, 0.5); W.tube(tw, 0.05, 0.018, 4); ends.push(tw[2]); }
    }
    const put = (c, s, lum, m0, r0) => {
      const k = near ? 2 : 1; const a = r() * 6.283;
      for (let i = 0; i < k; i++) {
        const w = a + i * 1.5708 + (r() - 0.5) * 0.5, tilt = (r() - 0.5) * 0.9, roll = (r() - 0.5) * 0.9, ax = V(Math.cos(w), 0, Math.sin(w)), nn = V(-Math.sin(w) * Math.cos(tilt), Math.sin(tilt), Math.cos(w) * Math.cos(tilt)), ay = V().crossVectors(nn, ax).normalize(); if (ay.y < 0) ay.negate();
        const x2 = ax.clone().multiplyScalar(Math.cos(roll)).addScaledVector(ay, Math.sin(roll)), y2 = ay.clone().multiplyScalar(Math.cos(roll)).addScaledVector(ax, -Math.sin(roll));
        C.add(c, x2.multiplyScalar(s), y2.multiplyScalar(s), tile(row, (r() * 4) | 0, r() < 0.5), m0 || cen, r0 || R, lum);
      }
    };
    for (const e of ends) if (near) for (let i = 0; i < 4; i++) put(V(e.x + (r() - 0.5) * 1.3, e.y + (r() - 0.4) * 1.0, e.z + (r() - 0.5) * 1.3), 0.5 + r() * 0.3, 0.7 + r() * 0.35);
    // Krone aus mehreren Laubballen, dazwischen Schatten und Lücken wie bei echten Bäumen
    const K = near ? 17 : 11, per = Math.round((near ? o.n * 2.3 : o.n * 0.5) / K), lob = r() * 9;
    for (let i = 0; i < K; i++) {
      const y = 1 - 1.62 * ((i + 0.5) / K), a = i * 2.39996 + lob, s = Math.sqrt(Math.max(0, 1 - y * y)), f = 0.56 + r() * 0.2, lr = (0.36 + r() * 0.14) * Math.min(R.x, R.y);
      const lc = V(Math.cos(a) * s * R.x * f, cen.y + y * R.y * f, Math.sin(a) * s * R.z * f), rad = V(lr, lr * 0.82, lr), mid = lc.clone().lerp(cen, 0.22);
      for (let k = 0; k < per; k++) {
        const y2 = 1 - 1.75 * ((k + r()) / per), a2 = k * 2.39996 + r() * 0.8, s2 = Math.sqrt(Math.max(0, 1 - y2 * y2)), sh = 0.62 + 0.5 * r(), q = V(lc.x + Math.cos(a2) * s2 * rad.x * sh, lc.y + y2 * rad.y * sh, lc.z + Math.sin(a2) * s2 * rad.z * sh);
        const dc = Math.hypot((q.x - cen.x) / R.x, (q.y - cen.y) / R.y, (q.z - cen.z) / R.z), lum = (0.72 + r() * 0.42) * U.clamp(0.35 + dc * 0.72, 0.4, 1.05) * (0.8 + 0.2 * U.clamp((q.y - cen.y) / R.y + 0.5, 0, 1));
        put(q, near ? 0.5 + r() * 0.34 : 1.15 + r() * 0.5, lum, mid, rad);
      }
    }
    return { wood: W.geo(), leaf: C.geo(), H, R: o.w };
  }
  // Fichte, etwa 15 m hoch: Astquirle aus echten Zweigen
  function spruce(seed, near) {
    const r = U.rng(seed), W = wood(), C = cards(), H = 15, step = near ? 0.46 : 1.05, cen = V(0, H * 0.35, 0), R = V(3.1, H * 0.62, 3.1);
    W.tube([V(0, -0.4, 0), V(0.03, H * 0.4, 0.02), V(0, H * 0.96, 0)], 0.24, 0.02, near ? 8 : 5);
    for (let y = 1.3; y < H - 0.3; y += step * (0.85 + r() * 0.3) * (1 - 0.35 * y / H)) {
      const f = 1 - y / H, L = 0.22 + 3.3 * Math.pow(f, 0.85), k = near ? (f > 0.15 ? 7 : 4) : 5, a0 = r() * 6;
      for (let i = 0; i < k; i++) {
        const a = a0 + (i / k) * 6.283 + (r() - 0.5) * 0.5, dr = -0.5 * f - 0.05 + (r() - 0.5) * 0.25 + (f < 0.1 ? 0.55 : f < 0.25 ? 0.2 : 0), l = L * (0.8 + r() * 0.35) * 0.5, d = V(Math.cos(a) * Math.cos(dr), Math.sin(dr), Math.sin(a) * Math.cos(dr)), sd = V(-Math.sin(a), 0, Math.cos(a)), roll = (r() - 0.5) * 1.1, up = V().crossVectors(sd, d);
        const wv = sd.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)).multiplyScalar(l * 0.44), t = i & 1 ? [0.503, 0.004, 0.997, 0.246] : [0.003, 0.004, 0.497, 0.246];
        C.add(V(d.x * l * 0.92, y + d.y * l * 0.92, d.z * l * 0.92), d.multiplyScalar(l), wv, r() < 0.5 ? t : [t[0], t[3], t[2], t[1]], cen, R, 0.9 + r() * 0.3, 0.45);
      }
    }
    return { wood: W.geo(), leaf: C.geo(), H, R: 3 };
  }
  function bush(seed, row) {
    const r = U.rng(seed), C = cards(), cen = V(0, 0.55, 0), R = V(1.25, 0.95, 1.25);
    for (let i = 0; i < 30; i++) { const a = i * 2.4 + r(), y = r(), s = Math.sqrt(1 - y * y * 0.8) * (0.4 + r() * 0.45), w = r() * 3.14, ti = (r() - 0.5) * 0.7, z = 0.42 + r() * 0.26; C.add(V(Math.cos(a) * s * 1.1, 0.35 + y * 0.8, Math.sin(a) * s * 1.1), V(Math.cos(w), 0, Math.sin(w)).multiplyScalar(z), V(-Math.sin(w) * Math.sin(ti), Math.cos(ti), Math.cos(w) * Math.sin(ti)).multiplyScalar(z), tile(row, (r() * 4) | 0, r() < 0.5), cen, R, 0.85 + r() * 0.3); }
    return C.geo();
  }

  // ---------- Materialien ----------
  function leafMat(tex, o) {
    const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: o.at, side: THREE.DoubleSide, roughness: 0.92, metalness: 0, vertexColors: true, envMapIntensity: 1.2 });
    m.alphaToCoverage = !!o.a2c; m.customProgramCacheKey = () => 'flora-' + (o.grass ? 'halm' : 'laub');
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = Gf.u.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;' + (o.grass ? ' attribute float aRow; varying float vGain;' : ''))
        .replace('#include <uv_vertex>', '#include <uv_vertex>' + (o.grass ? '\n  vUv.y = (vUv.y + 3.0 - aRow) * 0.25; vGain = (aRow < 0.5 ? 2.0 : aRow < 1.5 ? 1.25 : aRow < 2.5 ? 0.9 : 3.2) * (0.62 + 0.5 * uv.y);' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.grass
          ? '  { vec3 ip = instanceMatrix[3].xyz; float ds = distance(ip, cameraPosition), k = smoothstep(' + o.far.toFixed(1) + ', ' + (o.far * 0.62).toFixed(1) + ', ds); transformed *= vec3(1.0, k, 1.0); if (k <= 0.0) transformed = vec3(0.0);\n    float w = sin(uTime * 1.7 + ip.x * 0.5 + ip.z * 0.37) * 0.6 + sin(uTime * 3.9 + ip.x * 1.9) * 0.25; transformed.x += w * uv.y * uv.y * 0.07; transformed.z += w * uv.y * uv.y * 0.04; }'
          : '  { vec3 ip = instanceMatrix[3].xyz; float w = sin(uTime * 0.9 + ip.x * 0.7 + position.y * 0.35) + 0.5 * sin(uTime * 2.6 + position.x * 1.7 + position.z * 1.3 + ip.z); transformed.xz += w * 0.006 * max(position.y, 0.0) * vec2(1.0, 0.6); }'));
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>' + (o.grass ? '\nvarying float vGain;' : ''))
        .replace('#include <map_fragment>', '#include <map_fragment>\n  { vec2 tx = vUv * ' + (o.grass ? 'vec2(1024.0, 1536.0)' : '2048.0') + '; float lod = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1.0 + lod * ' + (o.grass ? '0.34' : '0.12') + ';' + (o.a2c ? ' diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 0.02) + 0.5, 0.0, 1.0);' : '') + (o.grass ? ' diffuseColor.rgb *= vGain;' : '') + ' }')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal );\nvec3 geometryNormal = normal;')           // beide Seiten gleich hell
        // Gegenlicht: die Sonne scheint durch die Blätter
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectSpecular *= 0.08; reflectedLight.directSpecular *= 0.25;\n#if NUM_DIR_LIGHTS > 0\n  { vec3 sl = directionalLights[0].direction; float bk = pow(max(dot(-normalize(vViewPosition), sl), 0.0), 3.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.0, 1.05, 0.55) * (0.13 + 0.55 * bk) * ' + (o.grass ? '0.55' : '0.6') + '; }\n#endif');
    };
    return m;
  }

  function create(scene, T, o) {
    const F = {}, PH = Gf.ph, fine = TR.FINE, rnd = o.rnd, ROAD_Z = T.ROAD_Z, HALF = TR.HALF;
    const free = (x, z) => (Math.abs(z - ROAD_Z) > 7.5 || Math.abs(x) > 280) && !o.keep.some((k) => Math.hypot(x - k[0], z - k[1]) < k[2]);
    const lm = leafMat(PH.laub, { at: 0.4, a2c: false }), wm = new THREE.MeshStandardMaterial({ map: PH.rinde, normalMap: PH.rinde_n, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.95, metalness: 0, color: new THREE.Color(0.6, 0.6, 0.6) });
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: PH.laub, alphaTest: 0.4, side: THREE.DoubleSide });
    // vier Baumarten: Linde, Robinie, Eiche, Fichte
    const kinds = [
      { mk: (n) => broad(11, 0, { w: 3.5, h: 3.9, y: 7.6, t: 4.2, limbs: 7, n: 120 }, n), tint: [0.94, 0.86, 0.9] },
      { mk: (n) => broad(23, 1, { w: 4.0, h: 3.7, y: 8.0, t: 4.8, limbs: 6, n: 120 }, n), tint: [0.92, 0.84, 0.95] },
      { mk: (n) => broad(37, 2, { w: 4.5, h: 3.5, y: 7.0, t: 3.4, limbs: 8, n: 135 }, n), tint: [0.92, 0.88, 0.9] },
      { mk: (n) => spruce(41, n), tint: [0.62, 0.68, 0.82] },
    ];
    const nearR = fine ? 78 : 48, list = kinds.map(() => [[], []]), shade = [];
    for (let i = 0; i < (fine ? 1900 : 1200); i++) {
      const a = rnd() * 6.283, r = 33 + Math.pow(rnd(), 1.3) * 300, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r;
      if (Math.abs(x) < 32 && Math.abs(z) < 32) continue; if (!free(x, z)) continue;
      const wood2 = U.fbm(x * 0.011 + 3, z * 0.011 + 9, 2);
      if (wood2 < (r < 60 ? 0.5 : 0.44) && rnd() > 0.05) continue;                                   // Waldstücke und Lichtungen
      const con = U.fbm(x * 0.017 + 31, z * 0.017 + 5, 2) + (rnd() - 0.5) * 0.14, k = con > 0.52 ? 3 : (rnd() * 3) | 0, sc = (k === 3 ? 0.85 : 0.8) + rnd() * 0.55, d = Math.hypot(x, z);
      list[k][d < nearR ? 0 : 1].push([x, TR.H0(x, z) - 0.05, z, sc, rnd() * 6.283, 0.78 + rnd() * 0.34, rnd()]);
      if (d < nearR) shade.push([x, z, (k === 3 ? 3.4 : 5.2) * sc]);
    }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), s = V(), c = new THREE.Color();
    const inst = (geo, mat, arr, tint, cast) => {
      const m = new THREE.InstancedMesh(geo, mat, arr.length); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = !!cast; if (cast && mat === lm) m.customDepthMaterial = dm;
      arr.forEach((t, i) => { e.set((t[6] - 0.5) * 0.05, t[4], (t[5] - 0.95) * 0.12); q.setFromEuler(e); m.setMatrixAt(i, mt.compose(p.set(t[0], t[1], t[2]), q, s.set(t[3], t[3] * (0.92 + t[6] * 0.2), t[3]))); m.setColorAt(i, tint ? c.setRGB(t[5] * tint[0] * (0.92 + t[6] * 0.2), t[5] * tint[1], t[5] * tint[2] * 0.95) : c.setRGB(t[5], t[5], t[5])); });
      scene.add(m); return m;
    };
    F.meshes = [];
    kinds.forEach((k, i) => { for (const n of [0, 1]) { const arr = list[i][n]; if (!arr.length) continue; const g = k.mk(n === 0); F.meshes.push(inst(g.wood, wm, arr, null, fine && n === 0), inst(g.leaf, lm, arr, k.tint, fine && n === 0)); } });
    F.count = list.map((l) => [l[0].length, l[1].length]);
    // Büsche
    const bl = [[], []];
    for (let i = 0; i < (fine ? 150 : 80); i++) {
      const a = rnd() * 6.283, r = 27 + rnd() * 62, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if ((Math.abs(x) < 26.5 && Math.abs(z) < 26.5) || !free(x, z) || U.fbm(x * 0.03 + 9, z * 0.03, 2) < 0.38) continue;
      bl[i & 1].push([x, TR.H0(x, z) - 0.12, z, 0.7 + rnd() * 0.9, rnd() * 6.283, 0.75 + rnd() * 0.35, rnd()]); shade.push([x, z, 1.4]);
    }
    bl.forEach((b, i) => { if (b.length) F.meshes.push(inst(bush(61 + i, i ? 2 : 0), lm, b, [1, 1, 1], false)); });
    // weicher Schatten am Boden unter Bäumen und Büschen (außerhalb der berechneten Schatten)
    {
      const [cv, g] = U.canvas(64, 64), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.62)'); gr.addColorStop(0.55, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0x070903, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 }), shade.length);
      const up = V(0, 1, 0), nn = V(); shade.forEach((t, i) => { nn.set(TR.H0(t[0] - 1, t[1]) - TR.H0(t[0] + 1, t[1]), 2, TR.H0(t[0], t[1] - 1) - TR.H0(t[0], t[1] + 1)).normalize(); q.setFromUnitVectors(up, nn); m.setMatrixAt(i, mt.compose(p.set(t[0], TR.H0(t[0], t[1]) + 0.05, t[1]), q, s.set(t[2], 1, t[2]))); });
      m.frustumCulled = false; m.renderOrder = 1; scene.add(m); F.shade = m;
    }
    // ---------- Wiese ----------
    {
      const quads = []; for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1, 0.375).translate(0, 0.1875, 0); quads.push(U.xf(g, 0, 0, (k - 1) * 0.12, 0, (k / 3) * Math.PI + 0.2, 0)); }
      const g = U.merge(quads), nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      const want = fine ? 14000 : 3600, arr = [], rows = [];
      for (let i = 0; i < want * 4 && arr.length < want; i++) {
        // dicht am Zaun, nach außen lichter
        const a = rnd() * 6.283, r = 22 + Math.pow(rnd(), 1.5) * 52, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), x = Math.cos(a) * r * Math.min(sq, 1.35), z = Math.sin(a) * r * Math.min(sq, 1.35), in1 = Math.abs(x) < HALF - 1.5 && Math.abs(z) < HALF - 1.5;
        const nzz = U.fbm(x * 0.09 + 3, z * 0.09 + 8, 2);
        if (in1 || Math.abs(z - ROAD_Z) < 4.2 + nzz * 1.2 || o.keep.some((k) => Math.hypot(x - k[0], z - k[1]) < k[2] * 0.8)) continue;
        if (nzz < 0.12 + rnd() * 0.22) continue;
        const edge = Math.min(Math.abs(Math.max(Math.abs(x), Math.abs(z)) - HALF), 6) / 6, tall = nzz + (rnd() - 0.5) * 0.25, row = edge < 0.25 && rnd() < 0.5 ? 3 : tall > 0.6 ? 1 : tall > 0.46 ? 0 : rnd() < 0.16 ? 2 : 3;
        arr.push([x, T.h(x, z) - 0.03, z, (0.55 + rnd() * 0.75) * (0.7 + nzz * 0.7), rnd() * 6.283, 0.8 + rnd() * 0.3, rnd()]); rows.push(row);
      }
      g.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array(rows), 1));
      F.grass = inst(g, leafMat(PH.halme, { at: 0.35, a2c: false, grass: true, far: fine ? 62 : 40 }), arr, [1.0, 1.0, 0.9], false); F.grass.receiveShadow = true;
    }
    return F;
  }
  BG.Flora = { create };
})();
