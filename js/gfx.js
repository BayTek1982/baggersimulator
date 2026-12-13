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
  const lazy = (k, fn) => () => TX[k] || (TX[k] = fn());

  // ---------- Boden ----------
  const clod = (u, v) => { const w = worley(u, v, 26, 3), w2 = worley(u, v, 70, 8); return U.smooth(0.75, 0.1, w[0]) * (0.55 + 0.45 * w[1]) + 0.35 * U.smooth(0.7, 0.15, w2[0]) * w2[1]; };
  // R = feines Korn, G = Brocken, B = Steinchen (alles um 0,5)
  G.tSoil = lazy('soil', () => dataTex(512, (u, v, o) => {
    o[0] = 0.5 + (tfbm(u, v, 48, 4, 1) - 0.5) * 1.1 + (tn(u * 256, v * 256, 256) - 0.5) * 0.3;
    o[1] = 0.22 + clod(u, v) * 0.8;
    const w = worley(u, v, 44, 5); o[2] = U.smooth(0.34, 0.2, w[0]) * (w[1] > 0.62 ? 0.4 + w[1] * 0.6 : 0);
  }));
  G.tSoilN = lazy('soilN', () => normalTex(512, (u, v) => clod(u, v) * 0.8 + tfbm(u, v, 64, 3, 2) * 0.5, 2.2));
  const stone = (u, v) => { const w = worley(u, v, 46, 11); return [U.smooth(0.62, 0.18, w[0]), w[1]]; };
  G.tGravel = lazy('gravel', () => dataTex(512, (u, v, o) => {
    const s = stone(u, v), f = tfbm(u, v, 6, 4, 6), g = 0.25 + s[0] * (0.1 + 0.3 * s[1]) + (f - 0.5) * 0.14 + (tn(u * 256, v * 256, 256) - 0.5) * 0.07;
    const warm = 0.9 + 0.2 * U.hash2(s[1] * 977, 3);
    o[0] = g * 1.03 * warm; o[1] = g; o[2] = g * (1.96 - warm) * 0.95;
  }, true));
  G.tGravelN = lazy('gravelN', () => normalTex(512, (u, v) => { const s = stone(u, v); return s[0] * (0.5 + 0.5 * s[1]) + tn(u * 256, v * 256, 256) * 0.15; }, 2.6));
  G.tGrass = lazy('grass', () => dataTex(512, (u, v, o) => {
    const f = tfbm(u, v, 8, 4, 21), blade = tn(u * 256, v * 90 + f * 6, 256) * 0.55 + tn(u * 120 + 40, v * 256, 256) * 0.45, dry = U.smooth(0.55, 0.8, tfbm(u, v, 5, 3, 23));
    const l = 0.17 + blade * 0.27 + (f - 0.5) * 0.18;
    o[0] = l * (0.56 + dry * 0.5); o[1] = l * (1.0 + dry * 0.1); o[2] = l * (0.22 + dry * 0.12);
  }, true));
  // loser Erdhaufen (Löffel-Füllung, Ladefläche, fliegende Brocken)
  G.tLoose = lazy('loose', () => dataTex(256, (u, v, o) => {
    const c = clod(u, v), f = tfbm(u, v, 6, 4, 41), k = (0.62 + c * 0.42) * (0.78 + (tn(u * 128, v * 128, 128) - 0.5) * 0.5), m = U.clamp(0.3 + (f - 0.5) * 1.6, 0, 1);
    o[0] = k * U.lerp(0.33, 0.5, m); o[1] = k * U.lerp(0.25, 0.36, m); o[2] = k * U.lerp(0.18, 0.22, m);
  }, true));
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
  function leafBlobs(g, r, lobes, n, hue, sat, lo, hi, sz, cy) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const L = lobes[(r() * lobes.length) | 0], a = r() * 6.283, rad = Math.sqrt(r()) * L[2], x = L[0] + Math.cos(a) * rad, y = L[1] + Math.sin(a) * rad * 0.9;
      list.push([U.clamp(0.5 - (y - cy) / 190 - (x - 128) / 420 + (r() - 0.5) * 0.5, 0, 1), x, y]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [lit, x, y] of list) {
      g.fillStyle = 'hsl(' + (hue + r() * 26 - lit * 14) + ',' + (sat + r() * 14) + '%,' + (lo + lit * (hi - lo)) + '%)';
      g.beginPath(); g.ellipse(x, y, sz * (0.7 + r()), sz * (0.4 + r() * 0.5), r() * 3.14, 0, 6.283); g.fill();
    }
  }
  G.tTree = lazy('tree', () => {
    const [c, g] = U.canvas(512, 512), r = U.rng(31);
    g.scale(2, 2); g.lineCap = 'round'; g.strokeStyle = '#2a2018';
    g.lineWidth = 10; g.beginPath(); g.moveTo(128, 256); g.lineTo(127, 150); g.stroke();
    for (const [x, y, w] of [[78, 96, 6], [176, 104, 6], [128, 70, 7], [100, 130, 4], [160, 134, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(128, 168); g.quadraticCurveTo(128, 130, x, y); g.stroke(); }
    leafBlobs(g, r, [[128, 88, 60], [80, 114, 44], [178, 116, 44], [110, 56, 38], [154, 60, 38], [128, 134, 50], [60, 140, 26], [196, 142, 26]], 9000, 82, 34, 6, 34, 2.3, 100);
    return cut(c);
  });
  G.tBush = lazy('bush', () => {
    const [c, g] = U.canvas(256, 128), r = U.rng(47);
    leafBlobs(g, r, [[128, 86, 44], [70, 98, 30], [188, 96, 32], [110, 70, 30], [160, 72, 30]], 4200, 80, 32, 6, 32, 2.6, 86);
    return cut(c);
  });
  G.tTuft = lazy('tuft', () => {
    const [c, g] = U.canvas(128, 64), r = U.rng(61);
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) {
      const x = 64 + (r() + r() + r() - 1.5) * 70, edge = Math.abs(x - 64) / 64, h = (14 + r() * 46) * (1 - 0.7 * edge * edge), lean = (r() - 0.5) * 30 + (x - 64) * 0.25;
      g.strokeStyle = 'hsl(' + (62 + r() * 34) + ',' + (30 + r() * 22) + '%,' + (22 + r() * 24) + '%)'; g.lineWidth = 1.2 + r() * 1.4;
      g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * 0.2, 64 - h * 0.6, x + lean, 64 - h); g.stroke();
    }
    return cut(c);
  });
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
    M.soil = new THREE.MeshStandardMaterial({ map: G.tLoose(), normalMap: G.tSoilN(), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.96, metalness: 0 });
    for (const k of ['paint', 'matte', 'steel']) dust(M[k]);
    return M;
  };
  // Staub: von unten nach oben abnehmend, gesteuert über die Welt-Höhe des Teils
  function dust(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tDustN = { value: G.tSoil() };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec4 dwp = vec4(position, 1.0);\n  #ifdef USE_INSTANCING\n  dwp = instanceMatrix * dwp;\n  #endif\n  vDW = (modelMatrix * dwp).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDW; uniform sampler2D tDustN;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' +
          '  { vec3 dn = texture2D(tDustN, vDW.xy * 0.37 + vDW.z * 0.21).rgb; float du = smoothstep(2.2, 0.15, vDW.y) * 0.5 + 0.04; du = clamp(du * (0.3 + dn.r * 1.1) + (dn.g - 0.5) * 0.14, 0.0, 0.8);\n' +
          '    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.15, 0.1) * (0.75 + dn.r * 0.5), du); roughnessFactor = mix(roughnessFactor, 0.97, du); }');    };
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
