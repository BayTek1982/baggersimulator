/* Bagger-Simulator – verformbarer Boden: gewachsener Boden + lose Schicht, die nachrutscht */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  // Raster: am Computer 10 cm, am Handy 16 cm (weniger Rechenarbeit)
  const FINE = (() => { try { const q = new URLSearchParams(location.search).get('grid'); if (q) return q !== 'grob'; const o = U.store.get('opt', {}); if (o && (o.q === '0' || o.q === 0)) return false; return !matchMedia('(pointer: coarse)').matches; } catch (e) { return true; } })();
  const CS = FINE ? 0.1 : 0.16, HALF = 24, N = Math.round(2 * HALF / CS) + 1, A = CS * CS;
  const TALUS = Math.tan(U.rad(35)) * CS;                       // größter Höhenunterschied, den loser Boden hält

  // Gelände ohne Baustelle: leichte Wellen, in der Ferne Hügel
  function H0(x, z) {
    const r = Math.hypot(x, z);
    let h = 0.2 * (U.fbm(x * 0.045 + 7.3, z * 0.045 + 3.1, 3) - 0.47);
    if (r > 70) h += U.smooth(70, 480, r) * (U.fbm(x * 0.0035 + 11, z * 0.0035 + 5, 4) * 95 - 18) * U.smooth(70, 200, r);
    return h;
  }

  // Boden-Material aus Fotos: Baugrund, gewachsene Erdwand, lose Erde, Schotter, Wiese
  function material() {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    m.extensions = { derivatives: true }; m.customProgramCacheKey = () => 'boden';
    m.onBeforeCompile = (sh) => {
      const P = Gf.ph, un = { tNoi: Gf.tSoil(), tNz: Gf.tNoise(), tBo: P.boden, tBoN: P.boden_n, tLo: P.lose, tLoN: P.lose_n, tWa: P.wand, tWaN: P.wand_n, tKi: P.kies, tKiN: P.kies_n, tGr: P.gras, tGrN: P.gras_n };
      for (const k in un) sh.uniforms[k] = { value: un[k] };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aSoil; attribute float aGrass; attribute vec2 aTooth; varying vec4 vSoil; varying float vGrass; varying vec2 vTooth; varying vec3 vWP; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSoil = aSoil; vGrass = aGrass; vTooth = aTooth; vWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'varying vec4 vSoil; varying float vGrass; varying vec2 vTooth; varying vec3 vWP; varying vec3 vWN; uniform sampler2D tNoi, tBo, tBoN, tLo, tLoN, tWa, tWaN, tKi, tKiN, tGr, tGrN;',
          'vec3 lin3(vec3 c){ return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }',
          '#ifdef texture2DGradEXT\n#define TG(t, uv, gx, gy) texture2DGradEXT(t, uv, gx, gy)\n#else\n#define TG(t, uv, gx, gy) texture2D(t, uv)\n#endif',
          'uniform sampler2D tNz; float gF; vec2 oA, oB;',
          '#ifdef LITE',
          'vec3 col2(sampler2D t, vec2 p, float s, float k, vec2 gX, vec2 gY){ return lin3(TG(t, p * s, gX * s, gY * s).rgb); }',
          'vec2 nor2(sampler2D t, vec2 p, float s, float k, vec2 gX, vec2 gY){ return TG(t, p * s, gX * s, gY * s).xy * 2.0 - 1.0; }',
          '#else',
          // Kacheln an zufällige Stellen des Fotos schieben und weich überblenden: keine sichtbare Wiederholung
          'vec3 col2(sampler2D t, vec2 p, float s, float k, vec2 gX, vec2 gY){ vec3 a = TG(t, p * s + oA, gX * s, gY * s).rgb, b = TG(t, p * s + oB, gX * s, gY * s).rgb; return lin3(mix(a, b, smoothstep(0.2, 0.8, gF - 0.4 * dot(a - b, vec3(1.0))))); }',
          'vec2 nor2(sampler2D t, vec2 p, float s, float k, vec2 gX, vec2 gY){ return mix(TG(t, p * s + oA, gX * s, gY * s).xy, TG(t, p * s + oB, gX * s, gY * s).xy, gF) * 2.0 - 1.0; }',
          '#endif'].join('\n'))
        .replace('#include <map_fragment>', [
          'vec3 nW = normalize(vWN); vec2 p = vWP.xz; vec3 dpx = dFdx(vWP), dpy = dFdy(vWP); vec2 gX = dpx.xz, gY = dpy.xz;',
          // auf Graten und Kanten zeigt die weiche Normale nach oben, obwohl die Fläche steil ist: dort zählt die echte Fläche
          'vec3 gN = cross(dpx, dpy); gN /= max(length(gN), 1e-12); if (gN.y < 0.0) gN = -gN; nW = normalize(mix(nW, gN, 0.85 * smoothstep(0.12, 0.45, nW.y - gN.y)));',
          'float ixx = texture2D(tNz, p * 0.017 + 0.31).r * 18.0, ixi = floor(ixx); gF = smoothstep(0.2, 0.8, ixx - ixi); oA = sin(vec2(3.1, 7.3) * ixi) * 0.5; oB = sin(vec2(3.1, 7.3) * (ixi + 1.0)) * 0.5;',
          'float dug = vSoil.x, lo = clamp(vSoil.y, 0.0, 1.0), dep = vSoil.z, gw = vSoil.w, far = length(vWP.xz), dist = length(vWP - cameraPosition);',
          'vec3 n1 = texture2D(tNoi, p * 0.071 + 0.37).rgb, n2 = texture2D(tNoi, p * 0.0043 + 0.61).rgb, n3 = texture2D(tNoi, p * 0.33 + 0.17).rgb;',
          'float kM = clamp(0.35 + (n1.r - 0.5) * 1.6, 0.1, 0.75), steep = smoothstep(0.2, 0.42, 1.0 - nW.y);',
          // Schichten: dunkler Oberboden, Lehm, heller Unterboden (Tiefe leicht verwackelt)
          'float dl = dep + (n1.r - 0.5) * 0.3 + (n3.g - 0.5) * 0.1;',
          'vec3 lay = mix(vec3(0.36, 0.35, 0.38), vec3(1.05, 0.93, 0.78), smoothstep(0.18, 0.42, dl)); lay = mix(lay, vec3(1.05, 1.12, 1.25), smoothstep(1.55, 2.3, dl + (n1.g - 0.5) * 0.5));',
          // nur rechnen, was man sieht: Wiese deckt den Boden ab, lose Erde nur wo es krümelig ist
          'float gM = vGrass > 0.004 ? smoothstep(0.38, 0.62, vGrass + (n3.r - 0.5) * 0.45 + (n1.g - 0.5) * 0.35) : 0.0, crumb = smoothstep(0.52, 0.66, n1.g * 0.5 + n3.r * 0.35 + n2.b * 0.2) * 0.75;',
          'vec3 cBo = vec3(0.2, 0.14, 0.09), cLo = cBo; vec2 nBo = vec2(0.0), nLo = nBo;',
          'if (gM < 0.99) { cBo = col2(tBo, p, 0.42, kM, gX, gY); nBo = nor2(tBoN, p, 0.42, kM, gX, gY); }',
          'if (gM < 0.99 && crumb + lo + dug > 0.004) { cLo = col2(tLo, p, 0.55, kM * 0.7, gX, gY); nLo = nor2(tLoN, p, 0.55, kM * 0.7, gX, gY); }',
          'float lumL = dot(cLo, vec3(0.4, 0.45, 0.15));',
          // unberührter Baugrund: festgefahren, stellenweise krümelig, Fahrrillen, feuchte Stellen
          'vec3 soil = mix(cBo, cLo, crumb) * (0.68 + n1.r * 0.34 + n2.r * 0.26); vec2 nd = mix(nBo * 1.1, nLo, crumb);',
          'float rut = smoothstep(0.82, 1.0, sin((vWP.z + (n1.r - 0.5) * 2.6 + n2.g * 5.0) * 2.62)) * smoothstep(0.42, 0.6, n2.b + n1.g * 0.25) * (1.0 - dug) * (1.0 - lo);',
          'float wn = texture2D(tNoi, p * 0.021 + 0.13).r, wet = smoothstep(0.69, 0.86, n2.r * 0.5 + wn * 0.6 + n1.r * 0.05 + n3.g * 0.05) * 0.75 * (1.0 - lo) * (1.0 - gw);',
          'soil *= 1.0 - 0.3 * rut; soil = mix(soil, soil * vec3(0.46, 0.43, 0.41), wet); nd *= 1.0 - 0.6 * wet;',
          'float tR = mix(0.96, 0.6, wet * 0.8);',
          // ausgehobene Fläche
          'if (dug > 0.004) { vec3 cF = mix(cBo, cLo, 0.45) * lay * 0.86; soil = mix(soil, cF, dug); nd = mix(nd, mix(nBo, nLo, 0.55) * 1.2, dug); tR = mix(tR, 0.86, dug); }',
          // lose Erde
          'float loB = smoothstep(0.18, 0.62, lo + (lumL - 0.13) * 1.4 * step(0.01, lo));',
          'vec3 tL = mix(vec3(0.5, 0.47, 0.47), vec3(1.0, 0.9, 0.78), clamp(0.55 + (n1.r - 0.5) * 1.9, 0.0, 1.0));',
          'soil = mix(soil, cLo * tL * (0.86 + n3.r * 0.3), loB); nd = mix(nd, nLo * 1.5, loB); tR = mix(tR, 0.97, loB);',
          'vec3 nP = vec3(nd.x, 0.0, nd.y);',
          // steile Erdwand: Foto von der Seite aufgelegt, nicht von oben (sonst verschmiert es)
          'if (steep > 0.004) { float wx = smoothstep(0.42, 0.58, abs(nW.x) / (abs(nW.x) + abs(nW.z) + 1e-4)); vec2 uA = vWP.zy, uB = vWP.xy; vec2 aX = dpx.zy, aY = dpy.zy, bX = dpx.xy, bY = dpy.xy;',
          '  vec3 cA = col2(tWa, uA, 0.5, kM * 0.5, aX, aY), cB = col2(tWa, uB, 0.5, kM * 0.5, bX, bY); vec2 nA = nor2(tWaN, uA, 0.5, kM * 0.5, aX, aY), nB = nor2(tWaN, uB, 0.5, kM * 0.5, bX, bY);',
          '  vec3 lA = col2(tLo, uA, 0.6, 0.3, aX, aY), lB = col2(tLo, uB, 0.6, 0.3, bX, bY);',
          '  vec3 lw = mix(lB, lA, wx), nw = mix(texture2D(tNoi, uB * 0.33).rgb, texture2D(tNoi, uA * 0.33).rgb, wx); vec3 cw = mix(mix(cB, cA, wx), lw, 0.3) * lay * (0.72 + nw.r * 0.5); cw = mix(cw, lw * vec3(0.78, 0.7, 0.64) * (0.75 + nw.g * 0.5), loB * 0.8);',
          '  soil = mix(soil, cw, steep); nP = mix(nP, mix(vec3(nB.x, nB.y, 0.0), vec3(0.0, nA.y, nA.x), wx) * 1.15, steep); tR = mix(tR, 0.88, steep); }',
          // Rillen der Löffelzähne
          'float gH = 0.0;',
          'if (vTooth.y > 0.01) { float lat = vTooth.x, gr = length(vec2(dFdx(lat), dFdy(lat))) / (length(vec2(length(dpx), length(dpy))) + 1e-6);',
          '  float ts = vTooth.y * dug * (1.0 - steep) * (1.0 - loB) * (1.0 - smoothstep(1.02, 1.35, gr)) * (1.0 - smoothstep(16.0, 34.0, dist)), f = abs(fract(lat / 0.26) - 0.5) * 2.0, gv = smoothstep(0.4, 0.86, f);',
          '  ts *= 0.55 + n3.g * 0.7; gH = -gv * ts; soil *= 1.0 - 0.34 * gv * ts + 0.1 * ts * smoothstep(0.42, 0.2, f); }',
          'if (gw > 0.004) { float m = smoothstep(0.25, 0.75, gw + (n3.r - 0.5) * 0.35 + (n1.r - 0.5) * 0.4), wt = smoothstep(0.5, 0.12, abs(abs(vWP.z + 17.0) - 0.98));',
          '  vec3 g = col2(tKi, p, 0.62, 0.35, gX, gY) * (0.66 + n1.r * 0.4 + n2.g * 0.2); g = mix(g, g * vec3(0.86, 0.78, 0.68), 0.5 + 0.5 * n1.g); g = mix(g, mix(cBo * 0.9, g, 0.45), wt * 0.75);',
          '  soil = mix(soil, g, m * (1.0 - loB)); tR = mix(tR, 0.93, m); vec2 nk = nor2(tKiN, p, 0.62, 0.35, gX, gY) * (1.25 - 0.6 * wt); nP = mix(nP, vec3(nk.x, 0.0, nk.y), m * (1.0 - loB)); }',
          'if (gM > 0.002) { float m = gM;',
          '  vec3 g = col2(tGr, p, 0.36, kM, gX, gY) * (0.62 + n1.r * 0.5); float md = smoothstep(12.0, 70.0, dist);',
          '  g = mix(g, vec3(dot(g, vec3(0.3, 0.6, 0.1))) * vec3(0.94, 1.02, 0.44), 0.45);',
          '  g = mix(g, g * vec3(1.45, 1.12, 0.8), smoothstep(0.5, 0.68, n2.g + (n1.b - 0.5) * 0.15) * 0.8);',                   // trockene Stellen
          '  g = mix(g, g * vec3(0.62, 0.8, 0.62), smoothstep(0.46, 0.66, n2.b + n2.r * 0.4));',                                    // saftige Stellen
          '  g *= mix(1.0, 0.8 + n3.g * 0.4, md);',
          '  g = mix(g, vec3(0.016, 0.027, 0.013) * (0.6 + n3.r * 0.8), smoothstep(150.0, 300.0, far + (n2.r - 0.5) * 220.0));',
          '  soil = mix(soil, g, m * (1.0 - loB)); tR = mix(tR, 0.95, m); vec2 ng = nor2(tGrN, p, 0.36, kM, gX, gY) * 0.8; nP = mix(nP, vec3(ng.x, 0.0, ng.y), m * (1.0 - loB)); }',
          'diffuseColor.rgb *= soil;'].join('\n'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tR;')
        .replace('#include <normal_fragment_maps>', [
          'nW = normalize(nW + nP * 0.95);',
          'if (abs(gH) > 0.001) { float hx = dFdx(gH) * 0.032, hy = dFdy(gH) * 0.032; vec3 cr1 = cross(dpy, nW), cr2 = cross(nW, dpx); float dt = dot(dpx, cr1); vec3 gd = sign(dt) * (hx * cr1 + hy * cr2); gd *= min(1.0, abs(dt) * 0.5 / max(length(gd), 1e-12)); nW = normalize(abs(dt) * nW - gd + nW * 1e-9); }',
          'normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);'].join('\n'));
    };
    return m;
  }

  function create(scene) {
    const T = { N, cs: CS, half: HALF, A, fine: FINE, passes: FINE ? 6 : 3 };
    const n2 = N * N;
    const base = (T.base = new Float32Array(n2)), loose = (T.loose = new Float32Array(n2)), orig = (T.orig = new Float32Array(n2));
    const hard = (T.hard = new Uint8Array(n2)), dug = (T.dug = new Float32Array(n2)), grass = new Float32Array(n2), gravel = new Float32Array(n2), tooth = new Float32Array(n2 * 2), vis = new Float32Array(n2), rough = new Float32Array(n2);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n2 * 3), nor = new Float32Array(n2 * 3), soil = new Float32Array(n2 * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; 
      // Gitterpunkte leicht versetzt (keine geraden Rasterkanten), dazu eine feste Unebenheit für aufgewühlten Boden
      const e = i > 0 && j > 0 && i < N - 1 && j < N - 1 ? 0.24 : 0;
      pos[k * 3] = -HALF + (i + (U.hash2(i, j * 3 + 1) - 0.5) * 2 * e) * CS; pos[k * 3 + 2] = -HALF + (j + (U.hash2(i * 5 + 2, j) - 0.5) * 2 * e) * CS; nor[k * 3 + 1] = 1;
      rough[k] = (U.noise2(i * CS * 2.7 + 5, j * CS * 2.7) - 0.5) * 1.0 + (U.hash2(i + 77, j + 31) - 0.5) * 0.9;
    }
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    for (let j = 0, q = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const aPos = new THREE.BufferAttribute(pos, 3), aNor = new THREE.BufferAttribute(nor, 3), aSoil = new THREE.BufferAttribute(soil, 4), aGrass = new THREE.BufferAttribute(grass, 1), aTooth = new THREE.BufferAttribute(tooth, 2);
    for (const a of [aPos, aNor, aSoil, aTooth]) a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', aPos); geo.setAttribute('normal', aNor); geo.setAttribute('aSoil', aSoil); geo.setAttribute('aGrass', aGrass); geo.setAttribute('aTooth', aTooth); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), HALF * 1.6);
    T.material = material();
    const mesh = (T.mesh = new THREE.Mesh(geo, T.material));
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    T.setDetail = (q) => { const l = q < 2; if (!!(T.material.defines && T.material.defines.LITE) === l) return; T.material.defines = Object.assign({}, T.material.defines); if (l) T.material.defines.LITE = ''; else delete T.material.defines.LITE; T.material.needsUpdate = true; };

    // ---------- kleine Erdbrocken und Steine, die auf loser Erde liegen ----------
    const lumps = []; const rowAt = new Int32Array(N + 1);
    for (let j = 1; j < N - 1; j++) { rowAt[j] = lumps.length; for (let i = 1; i < N - 1; i++) { const r = U.hash2(i * 3 + 11, j * 7 + 5); const pr = FINE ? 0.019 : 0.018; if (r < pr) lumps.push([i, j, r / pr]); } }
    rowAt[N - 1] = rowAt[N] = lumps.length; rowAt[0] = 0;
    const lg = Gf.lumpGeo(1, 5), lumpM = new THREE.InstancedMesh(lg, Gf.mat.clod, lumps.length); lumpM.castShadow = FINE; lumpM.receiveShadow = true; lumpM.frustumCulled = false; scene.add(lumpM); T.lumps = lumpM;
    const lm = new THREE.Matrix4(), lq = new THREE.Quaternion(), le = new THREE.Euler(), lp = new THREE.Vector3(), ls = new THREE.Vector3(), lz = new THREE.Matrix4().makeScale(0, 0, 0), lc = new THREE.Color();
    lumps.forEach((l, n) => { lumpM.setMatrixAt(n, lz); const k = 0.62 + U.hash2(n, 3) * 0.6, stone = U.hash2(n, 9) > 0.86; lumpM.setColorAt(n, stone ? lc.setRGB(k * 1.3, k * 1.36, k * 1.5) : lc.setRGB(k, k * 0.96, k * 0.92)); });
    function setLumps(i0, i1, j0, j1) {
      let ch = false;
      for (let n = rowAt[Math.max(1, j0)], e = rowAt[Math.min(N - 1, j1 + 1)]; n < e; n++) {
        const l = lumps[n], i = l[0], j = l[1]; if (i < i0 || i > i1) continue;
        const k = j * N + i, lo = loose[k], on = lo > 0.03 ? U.smooth(0.03, 0.14, lo) : dug[k] > 0.5 && l[2] > 0.72 ? 0.6 : 0; ch = true;
        if (on <= 0) { lumpM.setMatrixAt(n, lz); continue; }
        const s = (0.016 + 0.05 * Math.pow(U.hash2(n, 21), 3)) * (0.55 + 0.45 * on); le.set(U.hash2(n, 1) * 6, U.hash2(n, 2) * 6, 0); lq.setFromEuler(le);
        lumpM.setMatrixAt(n, lm.compose(lp.set(pos[k * 3], pos[k * 3 + 1] + s * 0.25, pos[k * 3 + 2]), lq, ls.set(s, s * 0.8, s)));
      }
      if (ch) lumpM.instanceMatrix.needsUpdate = true;
    }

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
    T.cut = function (x, z, y, res, lat) {
      const i = Math.round((x + HALF) / CS), j = Math.round((z + HALF) / CS);
      if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return;
      const k = j * N + i, top = base[k] + loose[k];
      if (top <= y) return;
      if (hard[k]) { if (loose[k] > 0) { const dl = Math.min(loose[k], top - y); loose[k] -= dl; res.loose += dl * A; touch(i, j); } if (base[k] - y > res.block) res.block = base[k] - y; return; }
      let rem = top - y;
      const dl = Math.min(loose[k], rem); loose[k] -= dl; rem -= dl; res.loose += dl * A;
      if (rem > 0) { base[k] -= rem; res.bank += rem * A; dug[k] = 1; if (lat !== undefined) { tooth[k * 2] = lat; tooth[k * 2 + 1] = 1; } }
      touch(i, j);
    };
    // Tiefe unter der Oberfläche an (x, z) für einen Punkt auf Höhe y (> 0 = im Boden)
    T.depth = (x, z, y) => T.h(x, z) - y;

    // losen Boden ablegen (m³): als kleiner Kegel, nicht als Nadel auf einem Rasterpunkt
    const KR = Math.max(0.17, CS * 1.25), KN = Math.ceil(KR / CS);
    T.add = function (x, z, vol) {
      const fx = U.clamp((x + HALF) / CS, KN + 1, N - KN - 2.001), fz = U.clamp((z + HALF) / CS, KN + 1, N - KN - 2.001), i = Math.round(fx), j = Math.round(fz);
      let sum = 0;
      for (let b = -KN; b <= KN; b++) for (let a = -KN; a <= KN; a++) { const w = 1 - Math.hypot(i + a - fx, j + b - fz) * CS / KR; if (w > 0) sum += w; }
      const q = vol / A / sum;
      for (let b = -KN; b <= KN; b++) for (let a = -KN; a <= KN; a++) { const w = 1 - Math.hypot(i + a - fx, j + b - fz) * CS / KR; if (w > 0) loose[(j + b) * N + i + a] += q * w; }
      touch(i - KN, j - KN); touch(i + KN, j + KN);
    };
    // unter den Ketten wird loser Boden etwas zusammengedrückt (Fläche einer Bodenplatte)
    T.press = function (x, z, yaw, f) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let v = -0.28; v <= 0.281; v += CS * 0.8) for (let u = -0.09; u <= 0.091; u += Math.min(0.09, CS * 0.8)) {
        const i = Math.round((x + u * c + v * s + HALF) / CS), j = Math.round((z - u * s + v * c + HALF) / CS); if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue;
        const k = j * N + i; if (loose[k] > 0.02) { loose[k] *= 1 - f; touch(i, j); } tooth[k * 2 + 1] *= 0.4;
      }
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

    // dünne Grate zwischen zwei Baggerzügen halten nicht: sie brechen ab und werden zu loser Erde
    const FD = Math.max(1, Math.round(0.24 / CS));
    T.crumble = function (i0, i1, j0, j1) {
      let n = 0;
      for (let j = Math.max(FD, j0 - FD); j <= Math.min(N - 1 - FD, j1 + FD); j++) for (let i = Math.max(FD, i0 - FD); i <= Math.min(N - 1 - FD, i1 + FD); i++) {
        const k = j * N + i; if (hard[k]) continue; const h = base[k];
        let ex = 0; for (const o of [FD, FD * N, FD * N + FD, FD * N - FD]) { const a = base[k - o] + loose[k - o], b = base[k + o] + loose[k + o], e = h - Math.max(a, b) - FD * CS * 1.15; if (e > ex) ex = e; }
        if (ex > 0.03) { const d = Math.min(ex, 0.05); base[k] -= d; loose[k] += d * 1.25; dug[k] = Math.max(dug[k], 0.8); touch(i, j); n++; }
      }
      return n;
    };

    // geänderten Bereich ins Bild übertragen
    T.sync = function (all) {
      if (all) { d0i = 0; d1i = N - 1; d0j = 0; d1j = N - 1; }
      if (d1i < d0i) return;
      if (!all) T.crumble(d0i, d1i, d0j, d1j);
      const i0 = Math.max(0, d0i - 2), i1 = Math.min(N - 1, d1i + 2), j0 = Math.max(0, d0j - 2), j1 = Math.min(N - 1, d1j + 2);
      // sichtbare Höhe: aufgewühlter Boden wird leicht geglättet (keine Rastertreppen) und bekommt eine krümelige Oberfläche
      for (let j = Math.max(0, d0j - 1), je = Math.min(N - 1, d1j + 1); j <= je; j++) for (let i = Math.max(0, d0i - 1), ie = Math.min(N - 1, d1i + 1); i <= ie; i++) {
        const k = j * N + i, h = base[k] + loose[k];
        if (i < 1 || j < 1 || i > N - 2 || j > N - 2) { vis[k] = h; continue; }
        const own = dug[k] > 0 || loose[k] > 0.004, near = own || dug[k - 1] + dug[k + 1] + dug[k - N] + dug[k + N] > 0;
        if (!near) { vis[k] = h; continue; }
        const av = (base[k - 1] + loose[k - 1] + base[k + 1] + loose[k + 1] + base[k - N] + loose[k - N] + base[k + N] + loose[k + N]) * 0.25;
        vis[k] = h + (av - h) * (own ? 0.55 : 0.28) + (own ? rough[k] * (0.012 + Math.min(loose[k], 0.16) * 0.22) : 0);
      }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * N + i, h = vis[k];
        pos[k * 3 + 1] = h;
        const hl = i > 0 ? vis[k - 1] : h, hr = i < N - 1 ? vis[k + 1] : h, hu = j > 0 ? vis[k - N] : h, hd = j < N - 1 ? vis[k + N] : h;
        const nx = hl - hr, nz = hu - hd, ny = 2 * CS, l = 1 / Math.hypot(nx, ny, nz);
        nor[k * 3] = nx * l; nor[k * 3 + 1] = ny * l; nor[k * 3 + 2] = nz * l;
        soil[k * 4] = dug[k]; soil[k * 4 + 1] = Math.min(1, loose[k] * 7); soil[k * 4 + 2] = Math.max(0, orig[k] - h); soil[k * 4 + 3] = gravel[k];
      }
      setLumps(i0, i1, j0, j1);
      const rows = j1 - j0 + 1;
      for (const [a, s] of [[aPos, 3], [aNor, 3], [aSoil, 4], [aTooth, 2]]) { a.updateRange.offset = j0 * N * s; a.updateRange.count = rows * N * s; a.needsUpdate = true; }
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
        orig[k] = base[k] = vis[k] = h; loose[k] = 0; dug[k] = 0; tooth[k * 2] = tooth[k * 2 + 1] = 0;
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

  BG.Terrain = { create, H0, N, CS, HALF, A, FINE, material };
})();
