/* Bagger-Simulator – feste Körper: Anstoßen an Laster, Container und Zaun; Erde bleibt auf Fahrzeugen liegen */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U;
  // Flächen, auf denen Erde liegen bleibt: [x0, x1, y0, y1, z0, z1] in den Koordinaten des Fahrzeugs
  const LIE_UP = [[-2.06, -0.24, 0.0, 1.46, -1.34, 1.34], [-2.92, -2.0, 0.0, 1.3, -1.25, 1.25], [-0.16, 1.68, 0.2, 2.02, -1.38, -0.36], [-0.26, 1.4, 0.0, 1.08, 0.46, 1.34], [-0.3, 1.34, 0.0, 0.32, -0.4, 0.5]];
  const LIE_LOW = [[-2.24, 2.24, 0.05, 0.87, -1.5, -0.89], [-2.24, 2.24, 0.05, 0.87, 0.89, 1.5]];
  const LIE_CAR = [[2.22, 3.96, 0.4, 3.0, -1.24, 1.24]];

  function create(T, M, K, W) {
    const S = { name: '' }, near = [], iu = new THREE.Matrix4(), il = new THREE.Matrix4(), v = new THREE.Vector3();
    let fresh = false;
    // einmal je Rechenschritt: nahe Gegenstände heraussuchen
    S.begin = function () {
      fresh = false; near.length = 0;
      for (const b of W.solids) if (Math.hypot(b.x - M.x, b.z - M.z) < 11.5 + b.r) near.push(b);
    };
    // Eindringtiefe eines Punkts (0 = frei)
    S.hit = function (x, y, z) {
      let pen = K.solid(x, y, z); if (pen > 0) S.name = 'dem Laster';
      for (const b of near) {
        if (y < b.y0 || y > b.y1) continue;
        const dx = x - b.x, dz = z - b.z, lx = Math.abs(dx * b.c - dz * b.s), lz = Math.abs(dx * b.s + dz * b.c);
        if (lx < b.hx && lz < b.hz) { const p = Math.min(b.hx - lx, b.hz - lz, y - b.y0 + 0.3, b.y1 - y); if (p > pen) { pen = p; S.name = b.name; } }
      }
      return pen;
    };
    const look = (list, p, kind) => {
      for (const b of list) if (p.x > b[0] && p.x < b[1] && p.y > b[2] && p.y < b[3] && p.z > b[4] && p.z < b[5]) {
        const d = [p.x - b[0], b[1] - p.x, p.z - b[4], b[5] - p.z]; let m = 0; for (let i = 1; i < 4; i++) if (d[i] < d[m]) m = i;
        const top = b[3] - p.y < 0.4;                                         // von oben getroffen: bleibt liegen; seitlich: rutscht gleich ab
        return { kind, b, x: p.x, y: top ? b[3] + 0.03 : p.y, z: p.z, dx: m === 0 ? -1 : m === 1 ? 1 : 0, dz: m === 2 ? -1 : m === 3 ? 1 : 0, side: !top };
      }
      return null;
    };
    const prepare = () => { if (!fresh) { fresh = true; iu.copy(M.model.upper.matrixWorld).invert(); il.copy(M.model.root.matrixWorld).invert(); } };
    S.lie = function (x, y, z) {
      if (K.state !== 'away' && Math.abs(x - K.x) < 4.2 && Math.abs(z - K.z) < 1.4 && y - K.y < 3.1) { v.set(x - K.x, y - K.y, z - K.z); const r = look(LIE_CAR, v, 0); if (r) return r; }
      if (Math.hypot(x - M.x, z - M.z) > 3.4 || y - M.y > 3.4) return null;
      prepare();
      return look(LIE_UP, v.set(x, y, z).applyMatrix4(iu), 1) || look(LIE_LOW, v.set(x, y, z).applyMatrix4(il), 2);
    };
    // Weltposition der liegenden Erde; true = über die Kante gerutscht, 2 = mit dem Laster weggefahren
    S.carry = function (r, lx, ly, lz, out) {
      if (r.kind === 0) { if (K.state === 'away') return 2; out.set(lx + K.x, ly + K.y, lz + K.z); }
      else out.set(lx, ly, lz).applyMatrix4(r.kind === 1 ? M.model.upper.matrixWorld : M.model.root.matrixWorld);
      const b = r.b; return lx < b[0] - 0.06 || lx > b[1] + 0.06 || lz < b[4] - 0.06 || lz > b[5] + 0.06;
    };
    S.dust = (x, y, z) => K.state !== 'away' && Math.abs(z - K.z) < 1.25 && x > K.x - 3.4 && x < K.x + 3.95 && y < K.y + (x > K.x + 2.2 ? 2.98 : K.load > 0.02 ? 2.0 : 1.55);

    // Platz vor dem Laster: Abstand von der Stoßstange bis zum nächsten Teil des Baggers in der Fahrspur
    S.gap = function () {
      let g = 99;
      const test = (x, y, z) => { if (Math.abs(z - K.z) < 1.5 && y < K.y + 3.15 && x > K.x - 3.7) g = Math.min(g, x - K.x - 4.1); };
      const h = M.hull, c = M.cur; for (let i = 0; i < h.length; i += 3) test(h[i], h[i + 1], h[i + 2]);
      for (let i = 0; i < c.length; i += 12) test(c[i], c[i + 1], c[i + 2]);
      const cy = Math.cos(M.yaw), sy = Math.sin(M.yaw); for (let u = -2.25; u <= 2.26; u += 0.9) for (const w of [-1.5, 1.5]) test(M.x + u * cy + w * sy, M.y + 0.4, M.z - u * sy + w * cy);
      return g;
    };
    return S;
  }
  BG.Solid = { create };
})();
