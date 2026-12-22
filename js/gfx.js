/* Bagger-Simulator – Grafik-Bausteine: erzeugte Texturen, Materialien, Himmel */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U;
  const TX = {};
  const G = (BG.Gfx = { u: { uTime: { value: 0 } } });

  // ---------- kachelbares Rauschen ----------
  function tn(x, y, p) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = U.mod(xi, p), x1 = (x0 + 1) % p, y0 = U.mod(yi, p), y1 = (y0 + 1) % p;
    const a = U.hash2(x0, y0), b = U.hash2(x1, y0), c = U.hash2(x0, y1), d = U.hash2(x1, y1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function tfbm(u, v, p, oct, seed) {
    let s = 0, a = 0.5, n = 0;
    for (let i = 0; i < oct; i++) { s += a * tn(u * p + seed * 31, v * p + seed * 57, p); n += a; a *= 0.5; p *= 2; }
    return s / n;
  }
  const _w = [0, 0];
  function worley(u, v, cells, seed) {
    const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
    let best = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy, wx = U.mod(cx, cells) + seed * 101, wy = U.mod(cy, cells) + seed * 53;
      const px = cx + 0.15 + 0.7 * U.hash2(wx, wy), py = cy + 0.15 + 0.7 * U.hash2(wy + 19, wx + 7), d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < best) { best = d; id = U.hash2(wx + 3, wy + 11); }
    }
    _w[0] = Math.sqrt(best); _w[1] = id;
    return _w;
  }
  function dataTex(size, fn, srgb) {
    const [c, g] = U.canvas(size, size), im = g.createImageData(size, size), d = im.data, o = [0, 0, 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      fn(x / size, y / size, o, x, y);
      const q = (y * size + x) * 4;
      d[q] = U.clamp(o[0], 0, 1) * 255; d[q + 1] = U.clamp(o[1], 0, 1) * 255; d[q + 2] = U.clamp(o[2], 0, 1) * 255; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return U.tex(c, { repeat: true, linear: !srgb });
  }
  function normalTex(size, hf, str) {
    const H = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = hf(x / size, y / size);
    const at = (x, y) => H[U.mod(y, size) * size + U.mod(x, size)];
    return dataTex(size, (u, v, o, x, y) => {
      const nx = (at(x - 1, y) - at(x + 1, y)) * str, ny = (at(x, y - 1) - at(x, y + 1)) * str, l = 1 / Math.hypot(nx, ny, 1);
      o[0] = nx * l * 0.5 + 0.5; o[1] = ny * l * 0.5 + 0.5; o[2] = l * 0.5 + 0.5;
    });
  }
  // ---------- Fotos (frei nutzbare CC0-Aufnahmen von Poly Haven, siehe tex/QUELLEN.txt) ----------
  const PH = (G.ph = {});
  G.loadPhotos = function (onStep) {
    const list = [['boden', 1, [130, 105, 80]], ['boden_n', 0], ['lose', 1, [130, 104, 76]], ['lose_n', 0], ['wand', 1, [120, 92, 66]], ['wand_n', 0], ['kies', 1, [165, 162, 154]], ['kies_n', 0], ['gras', 1, [100, 103, 64]], ['gras_n', 0], ['rinde', 1, [105, 96, 85]], ['rinde_n', 0], ['laub', 1, [80, 96, 48]], ['halme', 1, [90, 100, 56]]];
    let done = 0; const L = new THREE.TextureLoader();
    return Promise.all(list.map(([k, srgb, c]) => new Promise((ok) => {
      const fin = (t) => { t.wrapS = t.wrapT = k === 'laub' || k === 'halme' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = Math.min(U.maxAniso || 4, 8); PH[k] = t; if (onStep) onStep(++done / list.length); ok(); };
      L.load('tex/' + k + '.webp', fin, undefined, () => {                                  // Bild fehlt: einfarbiger Ersatz, damit das Spiel trotzdem läuft
        c = c || [128, 128, 255]; const d = new Uint8Array(16); for (let i = 0; i < 4; i++) d.set([c[0], c[1], c[2], 255], i * 4);
        const t = new THREE.DataTexture(d, 2, 2, THREE.RGBAFormat); t.needsUpdate = true; fin(t);
      });
    })));
  };
  // unregelmäßiger Erdbrocken; n > 1 ergibt ein Häufchen aus mehreren Brocken
  G.lumpGeo = function (n, seed) {
    const list = [], r = U.rng(seed || 1);
    for (let i = 0; i < n; i++) {
      const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, s = n > 1 ? 0.16 + 0.42 * Math.pow(r(), 2.2) : 1, o = r() * 50;
      for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v), k = 0.72 + 0.56 * U.noise2(x * 1.7 + o, y * 1.7 + z * 1.3 + o); p.setXYZ(v, x * k, y * k * 0.85, z * k); }
      g.computeVertexNormals();
      if (n > 1) { const a = r() * 6.283, e = Math.asin(r() * 2 - 1), d = 0.25 + r() * 1.15; U.xf(g, Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d, r() * 6, r() * 6, 0, s, s, s); }
      list.push(g);
    }
    return U.merge(list);
  };
  const lazy = (k, fn) => () => TX[k] || (TX[k] = fn());

  // ---------- Boden ----------
  const clod = (u, v) => { const w = worley(u, v, 26, 3), w2 = worley(u, v, 70, 8); return U.smooth(0.75, 0.1, w[0]) * (0.55 + 0.45 * w[1]) + 0.35 * U.smooth(0.7, 0.15, w2[0]) * w2[1]; };
  // R = feines Korn, G = Brocken, B = Steinchen (alles um 0,5)
  G.tSoil = lazy('soil', () => dataTex(512, (u, v, o) => {
    o[0] = 0.5 + (tfbm(u, v, 48, 4, 1) - 0.5) * 1.1 + (tn(u * 256, v * 256, 256) - 0.5) * 0.3;
    o[1] = 0.22 + clod(u, v) * 0.8;
    const w = worley(u, v, 44, 5); o[2] = U.smooth(0.34, 0.2, w[0]) * (w[1] > 0.62 ? 0.4 + w[1] * 0.6 : 0);
  }));
  // Abnutzung für Lack und Stahl: R = Staubschleier, G = Rauheit, B = Kratzer
  G.tWear = lazy('wear', () => {
    const [c, g] = U.canvas(512, 512), r = U.rng(77), im = g.createImageData(512, 512), d = im.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const u = x / 512, v = y / 512, f = tfbm(u, v, 5, 5, 31), f2 = tfbm(u, v, 24, 3, 37), q = (y * 512 + x) * 4;
      d[q] = 255 * U.clamp(0.86 + (f - 0.5) * 0.3, 0, 1); d[q + 1] = 255 * U.clamp(0.62 + (f - 0.5) * 0.5 + (f2 - 0.5) * 0.3, 0, 1); d[q + 2] = 255; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 260; i++) {                                                    // Kratzer: rauer und etwas heller
      const x = r() * 512, y = r() * 512, a = r() * 6.28, l = 6 + r() * 60;
      g.strokeStyle = 'rgba(' + (200 + r() * 40 | 0) + ',' + (210 + r() * 45 | 0) + ',255,' + (0.15 + r() * 0.4) + ')'; g.lineWidth = 0.6 + r() * 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    return U.tex(c, { repeat: true, linear: true });
  });
  // Gebrauchsspuren: R = feine Kratzer, G = Lackplatzer, B = Rost- und Schmutzflecken
  G.tScr = lazy('scr', () => {
    const S = 1024, [c, g] = U.canvas(S, S), r = U.rng(191), im = g.createImageData(S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, q = (y * S + x) * 4; d[q] = 0; d[q + 1] = 60 * tfbm(u, v, 40, 2, 71); d[q + 2] = 255 * U.clamp((tfbm(u, v, 6, 5, 53) - 0.32) * 1.5, 0, 1); d[q + 3] = 255; }
    g.putImageData(im, 0, 0); g.globalCompositeOperation = 'lighter';
    const wrap = (x, y, m, f) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a > -m && x + a < S + m && y + b > -m && y + b < S + m) f(x + a, y + b); };
    for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, a = (r() < 0.6 ? (r() - 0.5) * 0.7 : r() * 6.28), l = 12 + Math.pow(r(), 3) * 190, k = 0.2 + r() * 0.8, w = 0.6 + r() * 1.1, bx = (r() - 0.5) * 14; g.strokeStyle = 'rgba(255,0,0,' + k + ')'; g.lineWidth = w; wrap(x, y, 220, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + bx, py + Math.sin(a) * l * 0.5 + bx, px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke(); }); }
    for (let i = 0; i < 900; i++) { const x = r() * S, y = r() * S, R = 0.9 + Math.pow(r(), 5) * 8, n = 7 + (r() * 5 | 0), jit = []; for (let k = 0; k < n; k++) jit.push(0.5 + r() * 0.7); g.fillStyle = 'rgba(0,' + (150 + r() * 105 | 0) + ',0,1)'; wrap(x, y, 30, (px, py) => { g.beginPath(); jit.forEach((j, k) => { const a = (k / n) * 6.283; g.lineTo(px + Math.cos(a) * R * j * 1.3, py + Math.sin(a) * R * j); }); g.fill(); }); }
    return U.tex(c, { repeat: true, linear: true });
  });
  // weiche Scheibe für Staub
  G.tPuff = lazy('puff', () => {
    const [c, g] = U.canvas(128, 128), r = U.rng(5);
    for (let i = 0; i < 26; i++) {
      const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 50, rad = 16 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c); return t;
  });
  // Rauschen für den Himmel (vier unabhängige Kanäle)
  G.tNoise = lazy('noise', () => {
    const t = dataTex(256, (u, v, o) => { o[0] = tfbm(u, v, 4, 5, 1); o[1] = tfbm(u, v, 4, 5, 2); o[2] = tfbm(u, v, 4, 5, 3); });
    t.anisotropy = 1; return t;
  });

  // ---------- Bilder mit durchsichtigen Stellen ----------
  function cut(c) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < w * h; i++) if (src[i * 4 + 3] > 180) { r += src[i * 4]; g += src[i * 4 + 1]; b += src[i * 4 + 2]; n++; }
    n = n || 1; r /= n; g /= n; b /= n;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((h - 1 - y) * w + x) * 4, q = (y * w + x) * 4, a = src[s + 3], k = a / 255;
      d[q] = a > 8 ? src[s] * k + r * (1 - k) : r; d[q + 1] = a > 8 ? src[s + 1] * k + g * (1 - k) : g; d[q + 2] = a > 8 ? src[s + 2] * k + b * (1 - k) : b; d[q + 3] = a;
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.encoding = THREE.sRGBEncoding; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = U.maxAniso || 4; t.needsUpdate = true;
    return t;
  }
  // Drahtgitter für den Bauzaun
  G.tMesh = lazy('mesh', () => {
    const [c, g] = U.canvas(128, 128);
    g.strokeStyle = 'rgba(205,210,215,.95)'; g.lineWidth = 2.2;
    for (let x = 4; x < 128; x += 15) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    g.lineWidth = 2.6; for (const y of [10, 54, 98]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
    const t = cut(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  });
  // Schild oder Aufkleber: draw(g, w, h) malt auf die Fläche
  G.label = function (w, h, draw, alpha) {
    const [c, g] = U.canvas(w, h);
    if (!alpha) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    draw(g, w, h);
    return alpha ? cut(c) : U.tex(c);
  };
  // Fläche mit Bild (liegt in XY, schaut nach +Z)
  G.decal = function (tex, w, h, o) {
    o = o || {};
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: !!o.alpha, alphaTest: o.alpha ? 0.02 : 0, roughness: o.rough == null ? 0.5 : o.rough, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
    m.receiveShadow = true;
    return m;
  };

  // ---------- Materialien ----------
  const M = (G.mat = {});
  G.initMaterials = function () {
    const wear = G.tWear();
    const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o));
    // Lack: farbig über die Teile-Farbe, darüber eine dünne Klarlackschicht
    M.paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, metalness: 0, roughnessMap: wear, map: null, clearcoat: 0.55, clearcoatRoughness: 0.32, envMapIntensity: 1 });
    M.matte = std({ roughness: 0.9, metalness: 0, roughnessMap: wear });                    // Gusseisen, Kunststoff, Gummi
    M.steel = std({ roughness: 0.62, metalness: 0.75, roughnessMap: wear });                // blanker, verschmutzter Stahl
    M.chrome = std({ roughness: 0.12, metalness: 1, vertexColors: false, color: 0xe8ecf0, envMapIntensity: 1.3 });
    M.glass = new THREE.MeshPhysicalMaterial({ color: U.col(0x1d2a2a), roughness: 0.07, metalness: 0, reflectivity: 0.3, transparent: true, opacity: 0.38, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide });
    M.lamp = std({ vertexColors: false, color: 0xffffff, emissive: new THREE.Color(0xfff2d8), emissiveIntensity: 0, roughness: 0.2 });
    M.concrete = std({ roughness: 0.95, metalness: 0 });
M.soil = new THREE.MeshStandardMaterial({ map: PH.lose, normalMap: PH.lose_n, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.96, metalness: 0, color: new THREE.Color(0.82, 0.76, 0.7) });
    M.clod = new THREE.MeshStandardMaterial({ map: PH.lose, roughness: 0.97, metalness: 0, color: new THREE.Color(0.92, 0.84, 0.76) });
    M.bucket = std({ roughness: 0.6, metalness: 0.5, roughnessMap: wear });                 // Löffel: Farbe hinten, vorn blank geschliffen
    M.edge = std({ roughness: 0.55, metalness: 0.75, roughnessMap: wear });                  // Zähne und Schneide
    M.track = std({ roughness: 0.7, metalness: 0.6, roughnessMap: wear });                  // Kettenplatten
    for (const k of ['paint', 'matte', 'steel', 'bucket', 'edge', 'track']) { dust(M[k], k); M[k].envMapIntensity = k === 'paint' ? 1.15 : 1.35; }
    return M;
  };
  // Staub: von unten nach oben abnehmend, gesteuert über die Welt-Höhe des Teils
  function dust(mat, kind) {
    mat.customProgramCacheKey = () => 'staub-' + kind;
    const code = {
      // Lack: Kratzer, Platzer mit Rostrand, Schmutzläufer, ausgeblichen
      paint: 'diffuseColor.rgb *= 0.9 + dn.r * 0.2; float st = texture2D(tScrU, vec2(wu.x * 0.9, wu.y * 0.07)).b; diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(0.42, 0.8, st) * (1.0 - abs(wn.y));\n' +
        'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3(0.12), sc.r * 0.45); roughnessFactor = mix(roughnessFactor, 0.85, sc.r * 0.6);\n' +
        'float cl = texture2D(tScrU, wu * 0.13 + 0.41).b + 0.16 * smoothstep(1.6, 0.9, vDW.y), cp = sc.g * smoothstep(0.52, 0.8, cl), ch = smoothstep(0.42, 0.6, cp), rh = smoothstep(0.22, 0.42, cp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.075, 0.032), rh * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.06, 0.05), ch); roughnessFactor = mix(roughnessFactor, 0.93, rh);',
      matte: 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.02, sc.r * 0.5); diffuseColor.rgb *= 0.86 + dn.g * 0.3;',
      steel: 'float ru = smoothstep(0.3, 0.75, sc.b * 0.8 + dn.r * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.08, 0.042) * (0.6 + dn.r * 0.8), ru * 0.8); roughnessFactor = mix(roughnessFactor, 0.95, ru); mR = ru;',
      bucket: 'float bs = smoothstep(0.5, 1.15, vLP.x * 0.7 + sc.b * 0.55 + sc.r * 0.35 + (dn.r - 0.5) * 0.4); diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + dn.g * 0.5), vec3(0.36, 0.345, 0.32) * (0.7 + dn.r * 0.5) + sc.r * 0.12, bs); roughnessFactor = mix(0.82, 0.4 + dn.g * 0.2, bs);\n' +
        'float ru = smoothstep(0.55, 0.85, sc.b + sc.g * 0.5) * (1.0 - bs * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.08, 0.04), ru * 0.75); mR = max(ru, 1.0 - bs) * 0.85; duA = 0.3 * smoothstep(0.35, 0.75, dn.r * 0.6 + sc.b * 0.5) - 0.12;',
      edge: 'diffuseColor.rgb = diffuseColor.rgb * (0.75 + dn.r * 0.5) + sc.r * 0.1; roughnessFactor = 0.5 + dn.g * 0.25; duA = -0.25 + 0.35 * smoothstep(0.5, 0.8, dn.r);',
      track: 'float tp = smoothstep(0.036, 0.045, position0.y); diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + dn.r * 0.6), vec3(0.4, 0.38, 0.35), tp * 0.75); roughnessFactor = mix(0.9, 0.42, tp); mR = 1.0 - tp; duA = mix(0.42, 0.0, tp) * smoothstep(0.25, 0.6, dn.r + sc.b * 0.3);',
    }[kind];
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tDustN = { value: G.tSoil() }; sh.uniforms.tScrU = { value: G.tScr() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW, vLP, position0, vLN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec4 dwp = vec4(position, 1.0); position0 = position; vLN = normal;\n  #ifdef USE_INSTANCING\n  dwp = instanceMatrix * dwp;\n  #endif\n  vLP = ' + (kind === 'track' ? 'position' : 'dwp.xyz') + '; vDW = (modelMatrix * dwp).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW, vLP, position0, vLN; uniform sampler2D tDustN, tScrU; float mR;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' +
          '  { vec3 an = abs(vLN); vec2 wu = an.z > an.x && an.z > an.y ? vLP.xy + step(0.0, vLN.z) * vec2(0.37, 0.61) : an.x > an.y ? vLP.zy + 0.23 : vLP.xz + 0.71; mR = 0.0;\n' +
          '    vec3 dn = texture2D(tDustN, wu * 0.41).rgb, sc = texture2D(tScrU, wu * 0.6).rgb, wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float duA = 0.0;\n    ' + code + '\n' +
          '    float du = smoothstep(2.2, 0.15, vDW.y) * 0.5 + 0.04 + 0.14 * max(wn.y, 0.0); du = clamp(du * (0.3 + dn.r * 1.1) + (dn.g - 0.5) * 0.14 + duA, 0.0, 0.88);\n' +
          '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.15, 0.1) * (0.7 + dn.r * 0.6), du); roughnessFactor = mix(roughnessFactor, 0.97, du); mR = max(mR, du); }')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - mR;');
    };
  }

  // ---------- Himmel ----------
  const SKY_VS = 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }';
  const SKY_FS = [
    'uniform vec3 uSun, uSunCol, uZen, uHor, uGnd, uCloudLit, uCloudDark; uniform float uCover, uTime, uEnv; uniform sampler2D tN; varying vec3 vDir;',
    'float fbm(vec2 p){ return texture2D(tN, p).r * 0.55 + texture2D(tN, p * 3.07 + 0.31).g * 0.3 + texture2D(tN, p * 9.1 + 0.57).b * 0.15; }',
    'void main(){',
    '  vec3 d = normalize(vDir); float mu = dot(d, uSun), h = d.y, t = pow(clamp(h, 0.0, 1.0), 0.45);',
    '  vec3 col = mix(uHor, uZen, t);',
    '  col += uSunCol * (0.05 * pow(max(mu, 0.0), 5.0) + 0.3 * pow(max(mu, 0.0), 80.0)) * (1.0 - 0.6 * t);',
    '  if (h > 0.002) {',
    '    vec2 p = d.xz / (h + 0.12); float fade = smoothstep(0.0, 0.2, h);',
    '    vec2 q = p * 0.032 + vec2(uTime * 0.0011, uTime * 0.0004);',
    '    float n = fbm(q), dn = smoothstep(1.0 - uCover, 1.0 - uCover + 0.22, n);',
    '    float n2 = fbm(q + uSun.xz * 0.012), lit = clamp(0.55 + (n2 - n) * 9.0, 0.0, 1.0);',
    '    vec3 cc = mix(uCloudDark, uCloudLit, lit * (1.0 - dn * 0.5)) + uSunCol * pow(max(mu, 0.0), 14.0) * 0.22 * (1.0 - dn);',
    '    col = mix(col, cc, dn * fade);',
    '    float ci = fbm(p * 0.009 + 7.3) * fbm(p * 0.04 + 1.7); col = mix(col, uCloudLit * 0.8, smoothstep(0.2, 0.42, ci) * 0.3 * fade * (1.0 - dn));',
    '  }',
    '  col += uSunCol * smoothstep(0.99994, 0.99998, mu) * 40.0 * (1.0 - uEnv);',
    '  col = mix(col, uGnd, smoothstep(0.0, -0.05, h));',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <tonemapping_fragment>',
    '  #include <encodings_fragment>',
    '}'].join('\n');
  const v3 = (a, s) => new THREE.Vector3(a[0], a[1], a[2]).multiplyScalar(s == null ? 1 : s);
  G.SKIES = {
    tag: { name: 'Vormittag', el: 46, az: 208, sunI: 3.3, sunC: [1, 0.955, 0.88], zen: [0.09, 0.24, 0.66], hor: [0.42, 0.6, 0.86], lit: [1.75, 1.72, 1.68], dark: [0.42, 0.48, 0.6], cover: 0.5, fog: 0.0012, exp: 0.6, shadow: 1 },
    abend: { name: 'Abend', el: 11, az: 248, sunI: 2.9, sunC: [1, 0.6, 0.3], zen: [0.11, 0.2, 0.46], hor: [0.95, 0.6, 0.36], lit: [1.9, 1.15, 0.62], dark: [0.3, 0.28, 0.38], cover: 0.52, fog: 0.0016, exp: 0.72, shadow: 1 },
    wolkig: { name: 'Bedeckt', el: 52, az: 200, sunI: 0.55, sunC: [1, 0.98, 0.95], zen: [0.62, 0.68, 0.76], hor: [0.8, 0.83, 0.87], lit: [1.25, 1.26, 1.28], dark: [0.62, 0.65, 0.7], cover: 0.97, fog: 0.0022, exp: 0.78, shadow: 0.55 },
  };
  G.createSky = function () {
    const un = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGnd: { value: new THREE.Vector3() },
      uCloudLit: { value: new THREE.Vector3() }, uCloudDark: { value: new THREE.Vector3() }, uCover: { value: 0.4 }, uTime: G.u.uTime, tN: { value: G.tNoise() } };
    const geo = new THREE.SphereGeometry(1, 48, 24);
    const mk = (env) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: Object.assign({ uEnv: { value: env } }, un), vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false }));
      m.frustumCulled = false; m.renderOrder = -10; m.scale.setScalar(1500); return m;
    };
    const S = { mesh: mk(0), envMesh: mk(1), sun: un.uSun.value, preset: null };
    S.set = function (key) {
      const p = (S.preset = G.SKIES[key] || G.SKIES.tag), el = U.rad(p.el), az = U.rad(p.az);
      S.sun.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
      un.uSunCol.value.copy(v3(p.sunC, p.sunI)); un.uZen.value.copy(v3(p.zen)); un.uHor.value.copy(v3(p.hor));
      un.uCloudLit.value.copy(v3(p.lit)); un.uCloudDark.value.copy(v3(p.dark)); un.uCover.value = p.cover;
      S.fogColor = new THREE.Color(p.hor[0] * 0.93, p.hor[1] * 0.93, p.hor[2] * 0.93);
      un.uGnd.value.set(S.fogColor.r, S.fogColor.g, S.fogColor.b);
      return p;
    };
    // Umgebungsbild fürs Licht und die Spiegelungen
    S.env = function (renderer) {
      const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(), p = S.preset, k = (p.sunI * Math.sin(U.rad(p.el)) + 0.5) * 0.16;
      sc.add(S.envMesh);
      const gnd = new THREE.Mesh(new THREE.CircleGeometry(1400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(k * 1.05 * p.sunC[0], k * 0.9 * p.sunC[1], k * 0.66 * p.sunC[2]) }));
      gnd.position.y = -3; sc.add(gnd);
      const rt = pm.fromScene(sc, 0.03, 1, 3000); pm.dispose(); gnd.geometry.dispose();
      return rt.texture;
    };
    return S;
  };
})();
