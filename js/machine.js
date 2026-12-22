/* Bagger-Simulator – Bewegung des Baggers: Hydraulik, Gestänge, Ketten, Graben und Auskippen */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, MM = BG.MachineModel, D = MM.D;
  const ang = (p) => Math.atan2(p[1], p[0]), len = (p) => Math.hypot(p[0], p[1]);
  const BOOM_LIM = [U.rad(-30), U.rad(60)], ARM_LIM = [U.rad(-152), U.rad(-32)], BKT_LIM = [U.rad(-130), U.rad(30)];
  const fB = [D.C[0] - D.A[0], D.C[1] - D.A[1]], fA = [D.F[0] - D.B[0], D.F[1] - D.B[1]], M_ANG = ang(D.MB);
  const HEAP = 1.3;                                               // gehäuft passt etwa 30 % mehr hinein
  const tmp = [0, 0], tmp2 = [0, 0];

  // Zylinderlänge → Gelenkwinkel (Dreieck aus Drehpunkt, festem Auge und bewegtem Auge)
  function tri(e, f, L, sign) { const c = (len(e) ** 2 + len(f) ** 2 - L * L) / (2 * len(e) * len(f)); return ang(f) - ang(e) + sign * Math.acos(U.clamp(c, -1, 1)); }
  function triLen(e, f, th) { const a = th + ang(e), x = len(e) * Math.cos(a) - f[0], y = len(e) * Math.sin(a) - f[1]; return Math.hypot(x, y); }
  // Löffel: Viergelenk aus Umlenkhebel und Koppelstange
  function bucketFromLen(L, o) {
    U.circ2(D.H[0], D.H[1], L, D.K[0], D.K[1], D.LA, 1, tmp); o.jx = tmp[0]; o.jy = tmp[1];
    U.circ2(tmp[0], tmp[1], D.LB, D.G[0], D.G[1], D.MC, 1, tmp2); o.mx = tmp2[0]; o.my = tmp2[1];
    o.th = U.wrapPi(Math.atan2(tmp2[1] - D.G[1], tmp2[0] - D.G[0]) - M_ANG);
    return o;
  }
  function bucketLen(th) {
    const a = th + M_ANG, mx = D.G[0] + D.MC * Math.cos(a), my = D.G[1] + D.MC * Math.sin(a);
    U.circ2(D.K[0], D.K[1], D.LA, mx, my, D.LB, 1, tmp);
    return Math.hypot(tmp[0] - D.H[0], tmp[1] - D.H[1]);
  }
  const R = {
    b: [triLen(D.D, fB, BOOM_LIM[0]), triLen(D.D, fB, BOOM_LIM[1])],
    a: [triLen(D.E, fA, ARM_LIM[1]), triLen(D.E, fA, ARM_LIM[0])],
    k: [bucketLen(BKT_LIM[1]), bucketLen(BKT_LIM[0])],
  };
  const curve = (u) => Math.sign(u) * Math.pow(Math.abs(u), 1.5);

  // Messpunkte am Löffel: Schneide (Zahnspitzen) und Schale
  const EDGE_N = 17, SHELL_C = [[1.36, 0.07], [1.28, 0.43], [1.1, 0.7], [0.8, 0.87], [0.42, 0.9], [0.07, 0.72]], SHELL_N = 13, SHELL_P = [SHELL_C[0]];
  for (let i = 0; i < SHELL_C.length - 1; i++) for (let k = 1; k <= 3; k++) SHELL_P.push([U.lerp(SHELL_C[i][0], SHELL_C[i + 1][0], k / 3), U.lerp(SHELL_C[i][1], SHELL_C[i + 1][1], k / 3)]);
  const PTS = [];
  for (let i = 0; i < EDGE_N; i++) PTS.push([D.TIP[0], D.TIP[1], (i / (EDGE_N - 1) - 0.5) * 1.2]);
  for (const p of SHELL_P) for (let i = 0; i < SHELL_N; i++) PTS.push([p[0], p[1], (i / (SHELL_N - 1) - 0.5) * 1.2]);
  for (const x of [1.05, 0.55]) for (const z of [-0.6, 0.6]) PTS.push([x, -0.04, z]);     // Seitenkanten der Löffelöffnung
  PTS.push([0.1, -0.03, 0], [-1.2, 0.1, 0], [-2.4, 0.15, 0]);                    // obere Löffelkante, zwei Punkte am Stiel (für Anstoßen)
  const NP = PTS.length, LIP = NP - 3, CUT_N = EDGE_N + SHELL_N;                  // Schneide + Bodenblech direkt dahinter schneiden mit
  // Prüfpunkte fürs Anstoßen: Löffel (Auswahl), dazu Heck, Kabine, Ausleger und Stiel
  const HB = [0, 4, 8, 12, 16]; for (let r = 1; r < SHELL_P.length; r += 2) HB.push(EDGE_N + r * SHELL_N, EDGE_N + r * SHELL_N + (SHELL_N >> 1), EDGE_N + r * SHELL_N + SHELL_N - 1); for (let i = LIP - 4; i < NP; i++) HB.push(i);
  const HULL = { upper: [], boom: [], arm: [] };
  for (const y of [-0.02, 0.62, 1.28]) for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; HULL.upper.push([-2.02 - 0.9 * Math.cos(a), y, 1.36 * Math.sin(a)]); }
  for (const y of [0.0, 1.0, 1.98]) HULL.upper.push([1.66, y, -1.36], [0.7, y, -1.38]); HULL.upper.push([1.4, 0.5, 1.34], [1.4, 1.1, 1.34], [1.4, 0.0, 0.5], [-0.4, 0.4, 1.36], [-0.4, 0.4, -1.36]);
  for (const z of [-0.3, 0.3]) { for (const p of [[1.2, -0.02], [2.2, 0.24], [3.0, 0.3], [3.8, 0.13], [4.6, -0.02], [5.4, -0.15], [2.6, 1.05], [4.2, 0.65], [5.8, 0.1]]) HULL.boom.push([p[0], p[1], z]); for (const p of [[-0.92, 0.36], [0.2, -0.2], [0.9, -0.19], [1.6, -0.17], [2.3, -0.15], [0.7, 0.62], [1.6, 0.4]]) HULL.arm.push([p[0], p[1], z * 0.75]); }
  const NH = HULL.upper.length + HULL.boom.length + HULL.arm.length;

  function create(scene) {
    const model = MM.build(), m = { model, D, R };
    scene.add(model.root);
    const cylB = [model.mkCyl(model.upper, 0.085, 0.046, R.b[0], R.b[1] - R.b[0], D.BOOM_Z - D.CZ), model.mkCyl(model.upper, 0.085, 0.046, R.b[0], R.b[1] - R.b[0], D.BOOM_Z + D.CZ)];
    const cylA = model.mkCyl(model.boom, 0.092, 0.05, R.a[0], R.a[1] - R.a[0], 0), cylK = model.mkCyl(model.arm, 0.08, 0.043, R.k[0], R.k[1] - R.k[0], 0);
    const L = (m.L = { b: 0, a: 0, k: 0 }), S = (m.s = { swing: 0, arm: 0, boom: 0, bucket: 0, tl: 0, tr: 0 }), prevS = { boom: 0, arm: 0 };
    const bk = { jx: 0, jy: 0, mx: 0, my: 0, th: 0 };
    Object.assign(m, { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, roll: 0, swing: 0, swingVel: 0, vL: 0, vR: 0, al: 0, th2: 0, th3: 0, load: 0, resist: 0, rpm: 950, engLoad: 0, idleT: 9, demand: 0,
      rockP: 0, rockPV: 0, rockR: 0, rockRV: 0, pour: 0, cutRate: 0, heel: 0, hits: 0, moved: 0, inGround: false, up: 0, lights: false, beaconT: 0 });
    m.tip = new THREE.Vector3(); m.tipVel = new THREE.Vector3(); m.cap = D.CAP;
    const cur = (m.cur = new Float32Array(NP * 3)), hull = (m.hull = new Float32Array(NH * 3)), hull0 = new Float32Array(NH * 3), pen = new Float32Array(HB.length + NH), pen2 = new Float32Array(HB.length + NH), prev = new Float32Array(NP * 3), v = new THREE.Vector3(), nM = new THREE.Vector3(), bx = new THREE.Vector3();
    const res = { loose: 0, bank: 0, block: 0 }, res2 = { loose: 0, bank: 0, block: 0 };
    let markL = 0, markR = 0, hitCool = 0, rnd = U.rng(4711);

    m.setAngles = function (al, th2, th3) { L.b = triLen(D.D, fB, al); L.a = triLen(D.E, fA, th2); L.k = bucketLen(th3); };
    // Gelenke aus den Zylinderlängen berechnen und das Modell stellen
    function pose() {
      const al = (m.al = tri(D.D, fB, L.b, 1)), th2 = (m.th2 = tri(D.E, fA, L.a, -1));
      bucketFromLen(L.k, bk); m.th3 = bk.th;
      const md = model, r = md.root;
      r.position.set(m.x, m.y, m.z); r.rotation.set(m.roll, m.yaw, m.pitch);
      md.pivot.rotation.y = m.swing; md.upper.rotation.set(m.rockR, 0, m.rockP);
      md.boom.rotation.z = al; md.arm.rotation.z = th2; md.bucket.rotation.z = bk.th; md.flex(al, th2);
      const ca = Math.cos(al), sa = Math.sin(al), dx = D.A[0] + D.D[0] * ca - D.D[1] * sa, dy = D.A[1] + D.D[0] * sa + D.D[1] * ca;
      cylB[0].set(D.C[0], D.C[1], dx, dy); cylB[1].set(D.C[0], D.C[1], dx, dy);
      const c2 = Math.cos(th2), s2 = Math.sin(th2);
      cylA.set(D.F[0], D.F[1], D.B[0] + D.E[0] * c2 - D.E[1] * s2, D.B[1] + D.E[0] * s2 + D.E[1] * c2);
      cylK.set(D.H[0], D.H[1], bk.jx, bk.jy);
      md.linkA.rotation.z = Math.atan2(bk.jy - D.K[1], bk.jx - D.K[0]);
      md.linkB.position.set(bk.jx, bk.jy, 0); md.linkB.rotation.z = Math.atan2(bk.my - bk.jy, bk.mx - bk.jx);
      r.updateMatrixWorld(true);
      const e = md.bucket.matrixWorld.elements;
      for (let i = 0; i < NP; i++) {
        const p = PTS[i]; cur[i * 3] = e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]; cur[i * 3 + 1] = e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]; cur[i * 3 + 2] = e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14];
      }
      let q = 0;
      for (const [k, o] of [['upper', md.upper], ['boom', md.boom], ['arm', md.arm]]) { const w = o.matrixWorld.elements; for (const p of HULL[k]) { hull[q++] = w[0] * p[0] + w[4] * p[1] + w[8] * p[2] + w[12]; hull[q++] = w[1] * p[0] + w[5] * p[1] + w[9] * p[2] + w[13]; hull[q++] = w[2] * p[0] + w[6] * p[1] + w[10] * p[2] + w[14]; } }
      nM.set(-e[4], -e[5], -e[6]); bx.set(e[0], e[1], e[2]);
      const c = (EDGE_N >> 1) * 3; m.tip.set(cur[c], cur[c + 1], cur[c + 2]); m.up = nM.y;
    }
    // Boden unter den Ketten: Höhe und Neigung
    function ground(T, snap, dt) {
      const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw), hz = D.GAUGE / 2;
      const H = (lx, lz) => T.h(m.x + lx * cy + lz * sy, m.z - lx * sy + lz * cy);
      const fl = Math.max(H(1.7, -hz), H(0.9, -hz)), fr = Math.max(H(1.7, hz), H(0.9, hz)), rl = Math.max(H(-1.7, -hz), H(-0.9, -hz)), rr = Math.max(H(-1.7, hz), H(-0.9, hz));
      const ty = (fl + fr + rl + rr) / 4, tp = Math.atan2((fl + fr - rl - rr) / 2, 2.6), tr = Math.atan2((fl + rl - fr - rr) / 2, D.GAUGE);
      if (snap) { m.y = ty; m.pitch = tp; m.roll = tr; } else { m.y = U.damp(m.y, ty, 7, dt); m.pitch = U.damp(m.pitch, tp, 5, dt); m.roll = U.damp(m.roll, tr, 5, dt); }
      return Math.max(Math.abs(tp), Math.abs(tr));
    }
    m.place = function (T, x, z, yawDeg, swingDeg) {
      Object.assign(m, { x, z, yaw: U.rad(yawDeg || 0), swing: U.rad(swingDeg || 0), swingVel: 0, vL: 0, vR: 0, load: 0, resist: 0, rockP: 0, rockR: 0, rockPV: 0, rockRV: 0, hits: 0, moved: 0, pour: 0 });
      for (const k in S) S[k] = 0;
      m.setAngles(U.rad(22), U.rad(-98), U.rad(-62));
      ground(T, true); pose(); prev.set(cur); hull0.set(hull); pen.fill(0); model.setFill(0);
    };

    // ---------- ein Rechenschritt ----------
    m.step = function (dt, inp, env) {
      const T = env.T;
      // Ventile öffnen und schließen nicht schlagartig
      const kf = inp.fine ? 0.45 : 1;
      for (const k in S) { const t = curve(U.clamp(inp[k] || 0, -1, 1)) * kf; S[k] += (t - S[k]) * (1 - Math.exp(-dt / (Math.abs(t) > Math.abs(S[k]) ? 0.15 : 0.09))); if (Math.abs(S[k]) < 0.002) S[k] = 0; }
      const active = Math.abs(S.swing) + Math.abs(S.arm) + Math.abs(S.boom) + Math.abs(S.bucket) + Math.abs(S.tl) + Math.abs(S.tr) > 0.02;
      m.idleT = active ? 0 : m.idleT + dt;
      // die Pumpe kann nicht alles gleichzeitig mit voller Geschwindigkeit bewegen
      const demand = (m.demand = Math.abs(S.boom) * 0.9 + Math.abs(S.arm) + Math.abs(S.bucket) * 0.7 + Math.abs(S.swing) * 0.6 + (Math.abs(S.tl) + Math.abs(S.tr)) * 0.6);
      const share = (demand > 1.9 ? 1.9 / demand : 1) * U.clamp(m.rpm / 1750, 0.5, 1.05), dig = Math.max(0.04, 1 - 0.96 * m.resist);
      // Gewicht: ein voller Löffel wiegt gut 2 Tonnen; weit draußen zieht er noch stärker am Ausleger
      const full = m.load / (D.CAP * HEAP), reach = U.clamp((Math.hypot(m.tip.x - m.x, m.tip.z - m.z) - 3) / 6, 0, 1), heavy = full * (0.55 + 0.45 * reach); m.heavy = heavy;
      m.engLoad = U.clamp(0.12 + 0.42 * Math.min(demand, 1.9) / 1.9 + 0.6 * m.resist + 0.42 * heavy * Math.max(0, S.boom) + 0.14 * heavy * Math.min(1, Math.abs(S.arm) + Math.abs(S.swing)), 0, 1);
      m.rpm = U.damp(m.rpm, (m.idleT > 4 ? 950 : 1780) - (active ? 230 * m.engLoad : 0), 2.4, dt);

      const o = { b: L.b, a: L.a, k: L.k, swing: m.swing, x: m.x, z: m.z, yaw: m.yaw };
      L.b = U.clamp(L.b + (S.boom > 0 ? S.boom * 0.42 * (1 - 0.35 * m.resist) * (1 - 0.42 * heavy) : S.boom * 0.52 * dig * (1 + 0.22 * heavy)) * share * dt, R.b[0], R.b[1]);
      L.a = U.clamp(L.a + (S.arm > 0 ? S.arm * 0.43 * dig * (1 - 0.1 * heavy) : S.arm * 0.52 * (1 - 0.24 * heavy)) * share * dt, R.a[0], R.a[1]);
      L.k = U.clamp(L.k + (S.bucket > 0 ? S.bucket * 0.4 * Math.max(0.3, dig) * (1 - 0.16 * heavy) : S.bucket * 0.54) * share * dt, R.k[0], R.k[1]);
      // Schwenken: der schwere Oberwagen braucht Zeit zum Anlaufen und Bremsen
      const wT = -S.swing * 1.15 * share, w0 = m.swingVel, acc = (Math.abs(wT) > Math.abs(w0) && wT * w0 >= 0 ? 1.05 : 1.7) * (1 - 0.4 * heavy) * (1.08 - 0.16 * reach);
      m.swingVel += U.clamp(wT - w0, -acc * dt, acc * dt); m.swing = U.wrapPi(m.swing + m.swingVel * dt);
      // Ketten
      const v0 = (m.vL + m.vR) / 2;
      m.vL += U.clamp(S.tl * 1.3 * share - m.vL, -2 * dt, 2 * dt); m.vR += U.clamp(S.tr * 1.3 * share - m.vR, -2 * dt, 2 * dt);
      const vel = (m.vL + m.vR) / 2, om = (m.vR - m.vL) / D.GAUGE;
      if (Math.abs(m.vL) + Math.abs(m.vR) > 0.001) {
        m.yaw = U.wrapPi(m.yaw + om * dt); m.x += vel * Math.cos(m.yaw) * dt; m.z -= vel * Math.sin(m.yaw) * dt;
        const tilt = ground(T, false, dt);
        if ((env.travelBlocked && env.travelBlocked(m.x, m.z)) || (tilt > 0.5 && tilt > Math.max(Math.abs(m.pitch), Math.abs(m.roll)))) { m.x = o.x; m.z = o.z; m.yaw = o.yaw; m.vL *= 0.3; m.vR *= 0.3; }
        else {
          m.moved += Math.abs(vel) * dt + Math.abs(om) * dt;
          model.tracks[0].set(model.tracks[0].off - m.vL * dt); model.tracks[1].set(model.tracks[1].off - m.vR * dt);
          model.sprockets[0].rotation.z -= (m.vL / 0.33) * dt; model.sprockets[1].rotation.z -= (m.vR / 0.33) * dt;
          markL += m.vL * dt; markR += m.vR * dt;
          const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);
          for (let side = 0; side < 2; side++) {
            const acc = side ? markR : markL;
            if (Math.abs(acc) >= 0.189) {
              const lx = acc > 0 ? -1.75 : 1.75, lz = (side ? 1 : -1) * D.GAUGE / 2, wx = m.x + lx * cy + lz * sy, wz = m.z - lx * sy + lz * cy;
              if (env.fx) env.fx.tread(wx, wz, m.yaw); T.press(wx, wz, m.yaw, 0.12);
              if (side) markR -= Math.sign(acc) * 0.189; else markL -= Math.sign(acc) * 0.189;
            }
          }
        }
      } else ground(T, false, dt);
      // Wippen des Oberwagens beim Anfahren und Abbremsen der Bewegungen
      m.rockPV += ((S.boom - prevS.boom) * -0.55 + (S.arm - prevS.arm) * 0.3 + (vel - v0) * -0.5) * 0.11 * (1 + 1.3 * heavy); m.rockRV += (m.swingVel - w0) * 0.05 * (1 + 0.8 * heavy);
      prevS.boom = S.boom; prevS.arm = S.arm;
      m.rockPV += (-42 * (m.rockP + m.resist * 0.006 + heavy * 0.0085) - 6.5 * m.rockPV) * dt; m.rockRV += (-42 * m.rockR - 6.5 * m.rockRV) * dt;
      m.rockP = U.clamp(m.rockP + m.rockPV * dt, -0.03, 0.03); m.rockR = U.clamp(m.rockR + m.rockRV * dt, -0.03, 0.03);

      prev.set(cur); hull0.set(hull); pose();
      // Anstoßen (Laster, Container, Zaun …): die Bewegung wird zurückgenommen, sobald irgendein Teil tiefer eindringt
      if (env.solid) {
        const nb = HB.length; let bad = false;
        for (let i = 0; i < nb; i++) {
          const k = HB[i] * 3; let p = env.solid(cur[k], cur[k + 1], cur[k + 2]);
          if (p <= 0.03 && Math.abs(cur[k] - prev[k]) + Math.abs(cur[k + 2] - prev[k + 2]) > 0.08) p = env.solid((cur[k] + prev[k]) / 2, (cur[k + 1] + prev[k + 1]) / 2, (cur[k + 2] + prev[k + 2]) / 2);
          pen2[i] = p; if (p > 0.03 && p > pen[i] + 0.001) bad = true;
        }
        for (let i = 0; i < NH; i++) { const p = (pen2[nb + i] = env.solid(hull[i * 3], hull[i * 3 + 1], hull[i * 3 + 2])); if (p > 0.03 && p > pen[nb + i] + 0.001) bad = true; }
        if (!bad) pen.set(pen2);
        else {
          const hard = v.set(m.tip.x - prev[(EDGE_N >> 1) * 3], 0, m.tip.z - prev[(EDGE_N >> 1) * 3 + 2]).length() / dt;
          m.x = o.x; m.z = o.z; m.yaw = o.yaw; m.vL *= -0.1; m.vR *= -0.1; revert(o);
          if (hitCool <= 0) { m.hits++; hitCool = 1.2; if (env.onHit) env.onHit(hard); m.rockPV += 0.05; m.rockRV += 0.03; }
        }
      }
      hitCool -= dt;

      // ---------- Graben ----------
      const mid = (EDGE_N >> 1) * 3;
      let dmax = 0;
      for (const i of [0, mid, (EDGE_N - 1) * 3, (EDGE_N + SHELL_N * 2) * 3]) dmax = Math.max(dmax, Math.hypot(cur[i] - prev[i], cur[i + 1] - prev[i + 1], cur[i + 2] - prev[i + 2]));
      v.set(cur[mid] - prev[mid], cur[mid + 1] - prev[mid + 1], cur[mid + 2] - prev[mid + 2]); m.tipVel.copy(v).multiplyScalar(1 / dt);
      const spd = v.length(), capF = spd > 0.0004 ? U.clamp((v.dot(nM) / spd + 0.25) / 0.6, 0, 1) : 0;
      const n = U.clamp(Math.ceil(dmax / 0.06), 1, 10);
      res.loose = res.bank = res.block = 0; res2.loose = res2.bank = res2.block = 0;
      let inG = 0;
      for (let i = 0; i < EDGE_N; i++) if (T.h(cur[i * 3], cur[i * 3 + 2]) > cur[i * 3 + 1] + 0.04) inG++;
      for (let s = 1; s <= n; s++) {
        const t = s / n;
        for (let i = 0; i < CUT_N; i++) { const k = i * 3; T.cut(prev[k] + (cur[k] - prev[k]) * t, prev[k + 2] + (cur[k + 2] - prev[k + 2]) * t, prev[k + 1] + (cur[k + 1] - prev[k + 1]) * t, res, i < EDGE_N ? PTS[i][2] : undefined); }
      }
      // der Löffelrücken schneidet nicht: sitzt er auf gewachsenem Boden auf, geht es nicht weiter
      let heel = 0, heel0 = 0;
      for (let i = CUT_N; i < LIP; i++) { const k = i * 3, d = T.bank(cur[k], cur[k + 2]) - cur[k + 1], d0 = T.bank(prev[k], prev[k + 2]) - prev[k + 1]; if (d > heel) heel = d; if (d0 > heel0) heel0 = d0; }
      const stuck = heel > 0.1 && heel > heel0 + 0.0015;
      m.heel = U.damp(m.heel, stuck ? 1 : 0, 6, dt);
      if (stuck || res.block > 0.06) {
        const nk = L.k, nb = L.b, sk = S.bucket, sb = S.boom;
        revert(o); m.rockPV += 0.015;
        // Löffel drehen und Ausleger heben geht immer – so kommt man aus jeder Lage wieder frei
        if (res.block <= 0.06) { L.k = nk; S.bucket = sk; if (nb > o.b) { L.b = nb; S.boom = sb; } pose(); }
      }
      for (let i = CUT_N; i < LIP; i++) { const k = i * 3; T.cut(cur[k], cur[k + 2], cur[k + 1] + 0.015, res2); }
      const cutVol = res.bank * 1.25 + res.loose, shellVol = res2.bank * 1.25 + res2.loose;
      let got = cutVol * capF, pushed = cutVol - got + shellVol;
      const free = Math.max(0, D.CAP * HEAP - m.load);
      if (got > free) { pushed += got - free; got = free; }
      m.load += got;
      if (pushed > 1e-6) {
        // was nicht in den Löffel passt, wird vor der Schneide hergeschoben
        const hx = v.x, hz = v.z, hl = Math.hypot(hx, hz), parts = pushed > 0.004 ? 4 : 1;
        for (let p = 0; p < parts; p++) {
          const k = ((rnd() * EDGE_N) | 0) * 3, a = rnd() * 6.283, d = hl > 0.0015 ? 0.45 + rnd() * 0.35 : 0.5 + rnd() * 0.4;
          T.add(cur[k] + (hl > 0.0015 ? (hx / hl) * d : Math.cos(a) * d) + (rnd() - 0.5) * 0.3, cur[k + 2] + (hl > 0.0015 ? (hz / hl) * d : Math.sin(a) * d) + (rnd() - 0.5) * 0.3, pushed / parts);
        }
      }
      m.cutRate = U.damp(m.cutRate, (res.bank + res.loose * 0.5 + shellVol * 0.5) / dt, 10, dt);
      m.resist = U.damp(m.resist, U.clamp((res.bank * 2.5 + res.loose * 0.9 + res2.loose * 1.3 + res2.bank * 16) / dt / 1.7, 0, 1), 8, dt);
      m.inGround = inG >= 6;
      if (env.fx && m.cutRate > 0.05 && rnd() < m.cutRate * dt * 30) env.fx.dust(m.tip.x + (rnd() - 0.5), m.tip.y + 0.3, m.tip.z + (rnd() - 0.5), 0.5 + rnd() * 0.5, 0.5);

      // ---------- Halten und Auskippen ----------
      const hold = m.inGround ? D.CAP * HEAP : D.CAP * HEAP * U.smooth(-0.3, 0.72, m.up);
      m.pour = 0;
      if (m.load > hold + 1e-5) {
        const over = m.load - hold, q = Math.min(over, (0.35 + 2.2 * over) * dt);
        m.load -= q; m.pour = q / dt;
        if (env.fx) {
          const fromTip = cur[mid + 1] < cur[LIP * 3 + 1], cnt = Math.max(1, Math.round(q / (0.0052 * (1 + 2.5 * (env.fx.flying + env.fx.resting) / 640))));
          for (let c = 0; c < cnt; c++) {
            const t = (c + rnd()) / cnt, i = fromTip ? Math.min(EDGE_N - 1, (t * EDGE_N) | 0) : -1;       // gleichmäßig über die ganze Breite
            let px, py, pz;
            if (i >= 0) { px = cur[i * 3]; py = cur[i * 3 + 1]; pz = cur[i * 3 + 2]; } else { const a = cur.subarray(LIP * 3, LIP * 3 + 3); px = a[0] + (cur[0] - cur[(EDGE_N - 1) * 3]) * (t - 0.5); py = a[1]; pz = a[2] + (cur[2] - cur[(EDGE_N - 1) * 3 + 2]) * (t - 0.5); }
            const back = 0.05 + rnd() * 0.45;                                    // Brocken lösen sich irgendwo aus dem Löffel-Inneren
            env.fx.clod(px - bx.x * back * 0.6, py - bx.y * back * 0.6 + 0.02, pz - bx.z * back * 0.6,
              m.tipVel.x * 0.6 + nM.x * (0.45 + rnd() * 0.7) + (rnd() - 0.5) * 0.5, m.tipVel.y * 0.6 + nM.y * 0.4 - rnd() * 0.5, m.tipVel.z * 0.6 + nM.z * (0.45 + rnd() * 0.7) + (rnd() - 0.5) * 0.5, q / cnt);
          }
        }
      }
      model.setFill(m.load / D.CAP);
      // Hebel in der Kabine, Lampen
      model.joyL.rotation.set(S.swing * 0.3, 0, S.arm * 0.3); model.joyR.rotation.set(-S.bucket * 0.3, 0, S.boom * 0.3);
      model.levL.rotation.z = -S.tl * 0.22; model.levR.rotation.z = -S.tr * 0.22;
      m.beaconT += dt; model.beaconMat.emissiveIntensity = 0.25 + 2.2 * Math.pow(Math.max(0, Math.sin(m.beaconT * 7)), 8);
    };
    function revert(o) {
      L.b = o.b; L.a = o.a; L.k = o.k; m.swing = o.swing; m.swingVel *= -0.15;
      for (const k of ['boom', 'arm', 'bucket', 'swing']) S[k] *= 0.4;
      pose();
    }
    m.setLights = function (on) { m.lights = on; model.lamp.emissiveIntensity = on ? 6 : 0; model.spot.intensity = on ? 2.2 : 0; };
    m.refresh = pose;
    return m;
  }
  BG.Machine = { create, R, BOOM_LIM, ARM_LIM, BKT_LIM };
})();
