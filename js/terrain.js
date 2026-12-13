/* Bagger-Simulator – verformbarer Boden: gewachsener Boden + lose Schicht, die nachrutscht */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  const N = 241, CS = 0.2, HALF = 24, A = CS * CS;
  const TALUS = Math.tan(U.rad(35)) * CS;                       // größter Höhenunterschied, den loser Boden hält

  // Gelände ohne Baustelle: leichte Wellen, in der Ferne Hügel
  function H0(x, z) {
    const r = Math.hypot(x, z);
    let h = 0.2 * (U.fbm(x * 0.045 + 7.3, z * 0.045 + 3.1, 3) - 0.47);
    if (r > 70) h += U.smooth(70, 480, r) * (U.fbm(x * 0.0035 + 11, z * 0.0035 + 5, 4) * 95 - 18) * U.smooth(70, 200, r);
    return h;
  }

  function material() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { tSoil: { value: Gf.tSoil() }, tSoilN: { value: Gf.tSoilN() }, tGravel: { value: Gf.tGravel() }, tGravelN: { value: Gf.tGravelN() }, tGrass: { value: Gf.tGrass() } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSoil; attribute float aGrass; varying vec4 vSoil; varying float vGrass; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSoil = aSoil; vGrass = aGrass; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vSoil; varying float vGrass; varying vec3 vWP; varying vec3 vWN; uniform sampler2D tSoil, tSoilN, tGravel, tGravelN, tGrass;')
        .replace('#include <map_fragment>', [
          'vec3 nW = normalize(vWN);',
          'vec2 uvT = vWP.xz + vWP.y * vec2(0.55, 0.83);',                                   // schräg projiziert, damit steile Wände nicht verzerren
          'vec3 d1 = texture2D(tSoil, uvT * 0.42).rgb, d2 = texture2D(tSoil, uvT * 0.071 + 0.37).rgb, d3 = texture2D(tSoil, uvT * 1.9 + 0.11).rgb;',
          'float dug = vSoil.x, lo = clamp(vSoil.y, 0.0, 1.0), dep = vSoil.z, gw = vSoil.w;',
          'float grain = d1.r * 0.45 + d2.r * 0.35 + d3.r * 0.2;',
          'vec3 cDry = vec3(0.172, 0.124, 0.08), cHum = vec3(0.05, 0.034, 0.022), cLoam = vec3(0.2, 0.115, 0.052), cDeep = vec3(0.2, 0.175, 0.14);',
          'vec3 cDug = mix(cHum, cLoam, smoothstep(0.2, 0.6, dep + (d2.r - 0.5) * 0.35));',
          'cDug = mix(cDug, cDeep, smoothstep(1.5, 2.6, dep + (d2.g - 0.5) * 0.7));',
          'vec3 cLoose = mix(cHum * 1.6, cLoam * 0.72, clamp(0.5 + (d2.r - 0.5) * 1.6, 0.0, 1.0));',
          'vec3 d4 = texture2D(tSoil, vWP.xz * 0.0043 + 0.61).rgb; float far = length(vWP.xz);',
          'vec3 soil = mix(cDry * (0.62 + d2.r * 0.55 + d4.r * 0.3), cDug, dug);',
          'float rut = smoothstep(0.82, 1.0, sin((vWP.z + (d2.r - 0.5) * 2.6 + d4.g * 5.0) * 2.62)) * smoothstep(0.42, 0.6, d4.b + d2.g * 0.25) * (1.0 - dug) * (1.0 - lo);',
          'float wn = texture2D(tSoil, vWP.xz * 0.021 + 0.13).r; float wet = smoothstep(0.67, 0.78, d4.r * 0.5 + wn * 0.62 + d2.r * 0.08) * (1.0 - lo) * (1.0 - gw);',
          'soil *= 1.0 - 0.3 * rut; soil = mix(soil, soil * vec3(0.42, 0.4, 0.38), wet);',
          'soil = mix(soil, cLoose, lo);',
          'soil *= 0.58 + grain * 0.9;',
          'soil *= mix(1.0, 0.55 + d1.g * 0.9, 0.22 + lo * 0.2);',
          'soil = mix(soil, vec3(0.27, 0.245, 0.21) * (0.55 + d3.r), d1.b * (0.16 + 0.22 * max(dug, lo)));',
          'float tR = mix(0.97, 0.8, dug * (1.0 - lo)), nStr = mix(0.6, 0.85, lo); tR = mix(tR, 0.58, wet * 0.8); nStr *= 1.0 - 0.6 * wet;',
          'vec2 nd = (texture2D(tSoilN, uvT * 0.42).xy * 2.0 - 1.0) * 0.8 + (texture2D(tSoilN, uvT * 1.9 + 0.11).xy * 2.0 - 1.0) * 0.4;',
          'nd *= nStr;',
          'if (gw > 0.004) { float m = smoothstep(0.25, 0.75, gw + (d2.r - 0.5) * 0.5);',
          '  vec3 g = mix(texture2D(tGravel, uvT * 0.55).rgb, texture2D(tGravel, uvT * 0.13 + 0.5).rgb, 0.3) * (0.8 + d2.r * 0.4);',
          '  soil = mix(soil, g, m); tR = mix(tR, 0.9, m); nd = mix(nd, (texture2D(tGravelN, uvT * 0.55).xy * 2.0 - 1.0) * 1.2, m); }',
          'if (vGrass > 0.004) { float m = smoothstep(0.38, 0.62, vGrass + (d1.r - 0.5) * 0.45 + (d2.g - 0.5) * 0.35);',
          '  vec3 g = mix(texture2D(tGrass, uvT * 0.31).rgb, texture2D(tGrass, uvT * 0.043 + 0.2).rgb, 0.45) * (0.5 + d2.r * 0.55);',
          '  g = mix(g, vec3(0.2, 0.17, 0.07) * (0.6 + d2.r * 0.8), smoothstep(0.56, 0.7, d4.g) * smoothstep(30.0, 60.0, far));',
          '  g = mix(g, g * vec3(0.55, 0.75, 0.5), smoothstep(0.45, 0.65, d4.b + d4.r * 0.5));',
          '  g = mix(g, vec3(0.018, 0.034, 0.014) * (0.6 + d1.r * 0.8), smoothstep(150.0, 300.0, far + (d4.r - 0.5) * 220.0));',
          '  soil = mix(soil, g, m); tR = mix(tR, 0.93, m); nd *= 1.0 - 0.6 * m; }',
          'diffuseColor.rgb *= soil;'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tR;')
        .replace('#include <normal_fragment_maps>', 'nW = normalize(nW + vec3(nd.x, 0.0, nd.y) * 0.9);\n  normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);');
    };
    return m;
  }

  function create(scene) {
    const T = { N, cs: CS, half: HALF, A };
    const n2 = N * N;
    const base = (T.base = new Float32Array(n2)), loose = (T.loose = new Float32Array(n2)), orig = (T.orig = new Float32Array(n2));
    const hard = (T.hard = new Uint8Array(n2)), dug = (T.dug = new Float32Array(n2)), grass = new Float32Array(n2), gravel = new Float32Array(n2);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n2 * 3), nor = new Float32Array(n2 * 3), soil = new Float32Array(n2 * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; pos[k * 3] = -HALF + i * CS; pos[k * 3 + 2] = -HALF + j * CS; nor[k * 3 + 1] = 1; }
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    for (let j = 0, q = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const aPos = new THREE.BufferAttribute(pos, 3), aNor = new THREE.BufferAttribute(nor, 3), aSoil = new THREE.BufferAttribute(soil, 4), aGrass = new THREE.BufferAttribute(grass, 1);
    for (const a of [aPos, aNor, aSoil]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', aPos); geo.setAttribute('normal', aNor); geo.setAttribute('aSoil', aSoil); geo.setAttribute('aGrass', aGrass); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), HALF * 1.6);
    T.material = material();
    const mesh = (T.mesh = new THREE.Mesh(geo, T.material));
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);

    let d0i = N, d1i = -1, d0j = N, d1j = -1;                    // geänderter Bereich (fürs Bild)
    let r0i = N, r1i = -1, r0j = N, r1j = -1, sweep = 0;         // Bereich, in dem loser Boden noch rutscht
    const touch = (i, j) => {
      if (i < d0i) d0i = i; if (i > d1i) d1i = i; if (j < d0j) d0j = j; if (j > d1j) d1j = j;
      if (i - 2 < r0i) r0i = Math.max(1, i - 2); if (i + 2 > r1i) r1i = Math.min(N - 2, i + 2); if (j - 2 < r0j) r0j = Math.max(1, j - 2); if (j + 2 > r1j) r1j = Math.min(N - 2, j + 2);
    };
    T.version = 0;

    // Höhe an beliebiger Stelle
    T.h = function (x, z) {
      const fx = (x + HALF) / CS, fz = (z + HALF) / CS;
      if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return H0(x, z);
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
      const a = base[k] + loose[k], b = base[k + 1] + loose[k + 1], c = base[k + N] + loose[k + N], d = base[k + N + 1] + loose[k + N + 1];
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
    T.bank = function (x, z) {                                      // Oberkante des gewachsenen Bodens (ohne lose Erde)
      const i = Math.round((x + HALF) / CS), j = Math.round((z + HALF) / CS);
      if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return -1e9;
      return base[j * N + i];
    };
    T.h0 = function (x, z) {                                        // ursprüngliches Gelände (vor dem Graben)
      const i = U.clamp(Math.round((x + HALF) / CS), 0, N - 1), j = U.clamp(Math.round((z + HALF) / CS), 0, N - 1);
      return orig[j * N + i];
    };
    T.normal = function (x, z, out) {
      const e = 0.25; out.set(T.h(x - e, z) - T.h(x + e, z), 2 * e, T.h(x, z - e) - T.h(x, z + e)).normalize(); return out;
    };
    T.inside = (x, z) => Math.abs(x) < HALF - 0.3 && Math.abs(z) < HALF - 0.3;

    // Schneide an (x, z) auf Höhe y: alles darüber wird abgetragen. res sammelt Mengen in m³.
    T.cut = function (x, z, y, res) {
      const i = Math.round((x + HALF) / CS), j = Math.round((z + HALF) / CS);
      if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return;
      const k = j * N + i, top = base[k] + loose[k];
      if (top <= y) return;
      if (hard[k]) { if (loose[k] > 0) { const dl = Math.min(loose[k], top - y); loose[k] -= dl; res.loose += dl * A; touch(i, j); } if (base[k] - y > res.block) res.block = base[k] - y; return; }
      let rem = top - y;
      const dl = Math.min(loose[k], rem); loose[k] -= dl; rem -= dl; res.loose += dl * A;
      if (rem > 0) { base[k] -= rem; res.bank += rem * A; dug[k] = 1; }
      touch(i, j);
    };
    // Tiefe unter der Oberfläche an (x, z) für einen Punkt auf Höhe y (> 0 = im Boden)
    T.depth = (x, z, y) => T.h(x, z) - y;

    // losen Boden ablegen (m³)
    T.add = function (x, z, vol) {
      const fx = U.clamp((x + HALF) / CS, 1, N - 2.001), fz = U.clamp((z + HALF) / CS, 1, N - 2.001);
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i, q = vol / A;
      loose[k] += q * (1 - u) * (1 - v); loose[k + 1] += q * u * (1 - v); loose[k + N] += q * (1 - u) * v; loose[k + N + 1] += q * u * v;
      touch(i, j); touch(i + 1, j + 1);
    };
    // unter den Ketten wird loser Boden etwas zusammengedrückt
    T.press = function (x, z, f) {
      const i = Math.round((x + HALF) / CS), j = Math.round((z + HALF) / CS);
      if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return;
      const k = j * N + i; if (loose[k] > 0.02) { loose[k] *= 1 - f; touch(i, j); }
    };

    // loser Boden rutscht nach, bis die Böschung hält
    const OFF = [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1], LIM = [TALUS, TALUS, TALUS, TALUS, TALUS * 1.414, TALUS * 1.414, TALUS * 1.414, TALUS * 1.414];
    T.relax = function (passes) {
      if (r1i < r0i) return false;
      let moved = false;
      for (let p = 0; p < (passes || 2); p++) {
        const fwd = (sweep++ & 1) === 0;
        let m0i = N, m1i = -1, m0j = N, m1j = -1;
        for (let jj = r0j; jj <= r1j; jj++) {
          const j = fwd ? jj : r1j - (jj - r0j);
          for (let ii = r0i; ii <= r1i; ii++) {
            const i = fwd ? ii : r1i - (ii - r0i), k = j * N + i;
            if (loose[k] <= 0.0005) continue;
            const hk = base[k] + loose[k];
            for (let n = 0; n < 8; n++) {
              const kn = k + OFF[n], df = hk - (base[kn] + loose[kn]) - LIM[n];
              if (df > 0.004) {
                const mv = Math.min(loose[k], df * 0.22);
                loose[k] -= mv; loose[kn] += mv;
                if (i < m0i) m0i = i; if (i > m1i) m1i = i; if (j < m0j) m0j = j; if (j > m1j) m1j = j;
                if (loose[k] <= 0.0005) break;
              }
            }
          }
        }
        if (m1i < m0i) { if (p === 0) { r0i = N; r1i = -1; r0j = N; r1j = -1; } break; }
        moved = true;
        for (let j = m0j - 1; j <= m1j + 1; j += Math.max(1, m1j - m0j + 2)) touch(m0i - 1, U.clamp(j, 1, N - 2)), touch(m1i + 1, U.clamp(j, 1, N - 2));
        touch(U.clamp(m0i - 1, 1, N - 2), U.clamp(m0j - 1, 1, N - 2)); touch(U.clamp(m1i + 1, 1, N - 2), U.clamp(m1j + 1, 1, N - 2));
      }
      return moved;
    };

    // geänderten Bereich ins Bild übertragen
    T.sync = function (all) {
      if (all) { d0i = 0; d1i = N - 1; d0j = 0; d1j = N - 1; }
      if (d1i < d0i) return;
      const i0 = Math.max(0, d0i - 1), i1 = Math.min(N - 1, d1i + 1), j0 = Math.max(0, d0j - 1), j1 = Math.min(N - 1, d1j + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * N + i, h = base[k] + loose[k];
        pos[k * 3 + 1] = h;
        const hl = i > 0 ? base[k - 1] + loose[k - 1] : h, hr = i < N - 1 ? base[k + 1] + loose[k + 1] : h, hu = j > 0 ? base[k - N] + loose[k - N] : h, hd = j < N - 1 ? base[k + N] + loose[k + N] : h;
        const nx = hl - hr, nz = hu - hd, ny = 2 * CS, l = 1 / Math.hypot(nx, ny, nz);
        nor[k * 3] = nx * l; nor[k * 3 + 1] = ny * l; nor[k * 3 + 2] = nz * l;
        soil[k * 4] = dug[k]; soil[k * 4 + 1] = Math.min(1, loose[k] * 7); soil[k * 4 + 2] = Math.max(0, orig[k] - h); soil[k * 4 + 3] = gravel[k];
      }
      const rows = j1 - j0 + 1;
      for (const [a, s] of [[aPos, 3], [aNor, 3], [aSoil, 4]]) { a.updateRange.offset = j0 * N * s; a.updateRange.count = rows * N * s; a.needsUpdate = true; }
      d0i = N; d1i = -1; d0j = N; d1j = -1; T.version++;
    };

    // ---------- Aufbau der Baustelle ----------
    T.ROAD_Z = -17; T.ROAD_W = 3.2;
    T.reset = function () {
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, x = -HALF + i * CS, z = -HALF + j * CS;
        const dRoad = Math.abs(z - T.ROAD_Z), rw = U.smooth(T.ROAD_W + 0.7, T.ROAD_W - 0.3, dRoad + (U.noise2(x * 0.7, z * 0.7) - 0.5) * 0.5);
        const edge = Math.min(HALF - Math.abs(x), HALF - Math.abs(z));
        let h = H0(x, z);
        h = U.lerp(h, H0(x, T.ROAD_Z) * 0.3 + 0.04, U.smooth(T.ROAD_W + 2.5, T.ROAD_W, dRoad) * U.smooth(0, 3, HALF - Math.abs(x)) + 0);
        if (edge < 3) h = U.lerp(H0(x, z), h, U.smooth(0, 3, edge));
        orig[k] = base[k] = h; loose[k] = 0; dug[k] = 0;
        gravel[k] = rw;
        grass[k] = U.clamp(U.smooth(3.4, 0.8, edge + (U.noise2(x * 0.5 + 9, z * 0.5) - 0.5) * 1.8) * (1 - rw), 0, 1);
        hard[k] = (dRoad < T.ROAD_W || edge < 0.8) ? 1 : 0;
      }
      aGrass.needsUpdate = true;
      r0i = N; r1i = -1; r0j = N; r1j = -1;
    };
    // Haufen aus losem Boden
    T.pile = function (cx, cz, r, hgt) {
      T.rect(cx - r, cz - r, cx + r, cz + r, (k, x, z) => { const d = Math.hypot(x - cx, z - cz) + (U.noise2(x * 1.3, z * 1.3) - 0.5) * 0.5; if (d < r) loose[k] += hgt * Math.pow(1 - d / r, 1.15); });
    };
    // fertige Grube (gewachsener Boden entfernt)
    T.pit = function (x0, z0, x1, z1, depth) {
      T.rect(x0 - 1, z0 - 1, x1 + 1, z1 + 1, (k, x, z) => {
        const e = Math.min(x - x0, x1 - x, z - z0, z1 - z); if (e <= -0.45) return;
        const d = depth * U.smooth(-0.45, 0.25, e) * (0.94 + 0.12 * U.noise2(x * 2, z * 2));
        base[k] -= d; dug[k] = 1;
      });
    };
    // alle Gitterpunkte in einem Rechteck besuchen
    T.rect = function (x0, z0, x1, z1, fn) {
      const i0 = Math.max(1, Math.ceil((x0 + HALF) / CS)), i1 = Math.min(N - 2, Math.floor((x1 + HALF) / CS)), j0 = Math.max(1, Math.ceil((z0 + HALF) / CS)), j1 = Math.min(N - 2, Math.floor((z1 + HALF) / CS));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * N + i, -HALF + i * CS, -HALF + j * CS);
      touch(i0, j0); touch(i1, j1);
    };
    T.reset(); T.sync(true);
    return T;
  }

  BG.Terrain = { create, H0, N, CS, HALF, material };
})();
