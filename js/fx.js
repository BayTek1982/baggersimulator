/* Bagger-Simulator – fliegende Erdbrocken, Staub, Abgas und Kettenspuren */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  const NC = 640, ND = 320, NT = 3000;

  function create(scene) {
    const F = {}, rnd = U.rng(99), NG = BG.Terrain.FINE ? 3600 : 1400;
    // ---------- fallende Erde: Häufchen aus Brocken (tragen die Menge) + feine Krümel ----------
    const clods = new THREE.InstancedMesh(Gf.lumpGeo(9, 7), Gf.mat.clod, NC); clods.castShadow = true; clods.receiveShadow = true; clods.frustumCulled = false; scene.add(clods);
    // on: 0 = frei, 1 = fällt, 2 = liegt auf einem Fahrzeug, 3 = rutscht dort herunter
    const C = { p: new Float32Array(NC * 3), v: new Float32Array(NC * 3), s: new Float32Array(NC), vol: new Float32Array(NC), rot: new Float32Array(NC * 4), on: new Uint8Array(NC), t: new Float32Array(NC), ref: new Array(NC).fill(null), l: new Float32Array(NC * 3) };
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < NC; i++) clods.setMatrixAt(i, zero);
    const col = new THREE.Color(); for (let i = 0; i < NC; i++) { const k = 0.6 + rnd() * 0.5; clods.setColorAt(i, col.setRGB(k, k * (0.93 + rnd() * 0.08), k * (0.86 + rnd() * 0.12))); }
    let cNext = 0; F.flying = 0; F.resting = 0;
    F.clod = function (x, y, z, vx, vy, vz, vol) {
      let i = cNext, tries = 0; while (C.on[i] && tries++ < NC) i = (i + 1) % NC;
      if (C.on[i]) { if (terrain) terrain.add(x, z, vol); else F.lost = (F.lost || 0) + vol; return; }
      cNext = (i + 1) % NC; C.on[i] = 1; C.p[i * 3] = x; C.p[i * 3 + 1] = y; C.p[i * 3 + 2] = z; C.v[i * 3] = vx; C.v[i * 3 + 1] = vy; C.v[i * 3 + 2] = vz;
      C.vol[i] = vol; C.s[i] = Math.cbrt(vol) * (0.62 + rnd() * 0.3); C.t[i] = 0; C.ref[i] = null;
      C.rot[i * 4] = rnd() - 0.5; C.rot[i * 4 + 1] = rnd() - 0.5; C.rot[i * 4 + 2] = rnd() - 0.5; C.rot[i * 4 + 3] = rnd() * 6;
      for (let n = 0; n < (NG > 2000 ? 5 : 2); n++) F.grain(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, z + (rnd() - 0.5) * 0.2, vx + (rnd() - 0.5) * 0.9, vy + (rnd() - 0.5) * 0.8, vz + (rnd() - 0.5) * 0.9);
    };
    // feine Krümel als kleine Punkte
    const gg = new THREE.BufferGeometry(), gp = new Float32Array(NG * 3).fill(-50), gs = new Float32Array(NG * 2), gv = new Float32Array(NG * 3), gl = new Float32Array(NG);
    gg.setAttribute('position', new THREE.BufferAttribute(gp, 3).setUsage(THREE.DynamicDrawUsage)); gg.setAttribute('aPar', new THREE.BufferAttribute(gs, 2).setUsage(THREE.DynamicDrawUsage));
    const gu = { uH: { value: 800 }, uCol: { value: new THREE.Vector3(0.1, 0.07, 0.045) } };
    const grains = new THREE.Points(gg, new THREE.ShaderMaterial({ uniforms: gu, transparent: true, depthWrite: true,
      vertexShader: 'attribute vec2 aPar; uniform float uH; varying float vS, vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float s = aPar.x * uH * projectionMatrix[1][1] * 0.5 / max(-mv.z, 0.3); vA = clamp(s, 0.0, 1.0); gl_PointSize = clamp(s, 1.0, 40.0); vS = aPar.y; if (aPar.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
      fragmentShader: 'uniform vec3 uCol; varying float vS, vA; void main(){ vec2 c = gl_PointCoord * 2.0 - 1.0; float r = dot(c, c); if (r > 1.0) discard; gl_FragColor = vec4(uCol * vS * (1.0 - 0.45 * c.y - 0.2 * r), vA);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' }));
    grains.frustumCulled = false; grains.renderOrder = 7; scene.add(grains);
    let gNext = 0, gLive = 0;
    F.grain = function (x, y, z, vx, vy, vz) {
      const i = gNext; gNext = (gNext + 1) % NG; gp[i * 3] = x; gp[i * 3 + 1] = y; gp[i * 3 + 2] = z; gv[i * 3] = vx; gv[i * 3 + 1] = vy; gv[i * 3 + 2] = vz;
      gs[i * 2] = 0.008 + 0.024 * Math.pow(rnd(), 3); gs[i * 2 + 1] = 0.6 + rnd() * 0.8; gl[i] = 3;
    };
    // ---------- Staub ----------
    const dg = new THREE.BufferGeometry(), dp = new Float32Array(ND * 3), da = new Float32Array(ND * 3);       // da: Größe, Deckkraft, Helligkeit
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3).setUsage(THREE.DynamicDrawUsage)); dg.setAttribute('aPar', new THREE.BufferAttribute(da, 3).setUsage(THREE.DynamicDrawUsage));
    const du = { tMap: { value: Gf.tPuff() }, uH: { value: 800 }, uCol: { value: new THREE.Vector3(0.6, 0.5, 0.4) } };
    const dm = new THREE.ShaderMaterial({ uniforms: du, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aPar; uniform float uH; varying vec2 vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aPar.x * uH * projectionMatrix[1][1] * 0.5 / max(-mv.z, 0.5), 480.0); vA = aPar.yz; }',
      fragmentShader: 'uniform sampler2D tMap; uniform vec3 uCol; varying vec2 vA; void main(){ float a = texture2D(tMap, gl_PointCoord).a * vA.x; if (a < 0.003) discard; gl_FragColor = vec4(uCol * vA.y, a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
    const dust = new THREE.Points(dg, dm); dust.frustumCulled = false; dust.renderOrder = 8; scene.add(dust);
    const Dd = { v: new Float32Array(ND * 3), life: new Float32Array(ND), max: new Float32Array(ND), size: new Float32Array(ND), a: new Float32Array(ND) };
    let dNext = 0;
    F.dust = function (x, y, z, size, alpha, shade) {
      const i = dNext; dNext = (dNext + 1) % ND;
      dp[i * 3] = x; dp[i * 3 + 1] = y; dp[i * 3 + 2] = z; Dd.v[i * 3] = 0.35 + (rnd() - 0.5) * 0.5; Dd.v[i * 3 + 1] = 0.25 + rnd() * 0.5; Dd.v[i * 3 + 2] = 0.15 + (rnd() - 0.5) * 0.5;
      Dd.max[i] = Dd.life[i] = 1.8 + rnd() * 1.6; Dd.size[i] = size; Dd.a[i] = alpha; da[i * 3 + 2] = shade == null ? 0.85 + rnd() * 0.3 : shade;
    };
    F.setLight = function (r, g, b) { du.uCol.value.set(r * 0.5, g * 0.42, b * 0.33); gu.uCol.value.set(r * 0.1, g * 0.068, b * 0.042); };
    // ---------- Kettenspuren ----------
    const tt = Gf.label(64, 64, (g) => { g.clearRect(0, 0, 64, 64); for (const x of [10, 30, 50]) { const gr = g.createLinearGradient(x - 7, 0, x + 7, 0); gr.addColorStop(0, 'rgba(20,14,9,0)'); gr.addColorStop(0.5, 'rgba(20,14,9,.75)'); gr.addColorStop(1, 'rgba(20,14,9,0)'); g.fillStyle = gr; g.fillRect(x - 7, 3, 14, 58); } }, true);
    const tg = new THREE.PlaneGeometry(0.2, 0.6).rotateX(-Math.PI / 2);
    const tm = new THREE.MeshBasicMaterial({ map: tt, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0x3a2c20 });
    const treads = new THREE.InstancedMesh(tg, tm, NT); treads.frustumCulled = false; treads.renderOrder = 2; scene.add(treads);
    for (let i = 0; i < NT; i++) treads.setMatrixAt(i, zero);
    const Tr = { x: new Float32Array(NT), y: new Float32Array(NT), z: new Float32Array(NT), on: new Uint8Array(NT) }, nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    let tNext = 0, tCheck = 0; var terrain = null;
    F.tread = function (x, z, yaw) {
      if (!terrain || !terrain.inside(x, z)) return;
      const i = tNext; tNext = (tNext + 1) % NT;
      const y = terrain.h(x, z) + 0.012; terrain.normal(x, z, nrm);
      q.setFromAxisAngle(up, yaw); q2.setFromUnitVectors(up, nrm); q.premultiply(q2);
      treads.setMatrixAt(i, mt.compose(pv.set(x, y, z), q, one)); treads.instanceMatrix.needsUpdate = true;
      Tr.x[i] = x; Tr.y[i] = y; Tr.z[i] = z; Tr.on[i] = 1;
    };

    F.update = function (dt, env) {
      terrain = env.T;
      const T = env.T;
      let fly = 0, rest = 0;
      for (let i = 0; i < NC; i++) {
        if (!C.on[i]) continue;
        const k = i * 3; let grow = 1;
        if (C.on[i] >= 2) {                                                          // liegt auf Kipper oder Bagger, rutscht nach einer Weile herunter
          const r = C.ref[i]; C.t[i] -= dt; rest++;
          if (C.on[i] === 2 && C.t[i] <= 0) C.on[i] = 3;
          if (C.on[i] === 3) { C.v[k] = Math.min(1.6, C.v[k] + 1.6 * dt); C.l[k] += r.dx * C.v[k] * dt; C.l[k + 2] += r.dz * C.v[k] * dt; }
          const free = env.carry(r, C.l[k], C.l[k + 1], C.l[k + 2], pv);
          if (free === 2) { C.on[i] = 0; clods.setMatrixAt(i, zero); continue; }
          C.p[k] = pv.x; C.p[k + 1] = pv.y; C.p[k + 2] = pv.z;
          if (free) { C.on[i] = 1; C.v[k] = 0; C.v[k + 1] = -0.3; C.v[k + 2] = 0; C.ref[i] = null; C.t[i] = 0.5; }
          clods.setMatrixAt(i, mt.compose(pv, q.setFromAxisAngle(ax.set(C.rot[i * 4], C.rot[i * 4 + 1], C.rot[i * 4 + 2]).normalize(), C.rot[i * 4 + 3]), sv.set(C.s[i] * 1.35, C.s[i] * 0.55, C.s[i] * 1.35)));
          continue;
        }
        C.v[k + 1] -= 9.81 * dt; C.v[k] *= 1 - 0.4 * dt; C.v[k + 2] *= 1 - 0.4 * dt;
        C.p[k] += C.v[k] * dt; C.p[k + 1] += C.v[k + 1] * dt; C.p[k + 2] += C.v[k + 2] * dt;
        const x = C.p[k], y = C.p[k + 1], z = C.p[k + 2];
        let done = env.catch && env.catch(x, y, z, C.vol[i], C.v[k + 1]);
        if (!done && y <= T.h(x, z) + 0.02) { T.add(x, z, C.vol[i]); done = true; if (env.onLand) env.onLand(C.vol[i], false); if (rnd() < 0.2) F.dust(x, y + 0.15, z, 0.7 + rnd() * 0.6, 0.35); }
        if (!done && C.v[k + 1] < 0 && env.lie) {                                     // trifft auf Fahrerhaus, Haube, Oberwagen …
          const r = env.lie(x, y, z); if (r) { C.on[i] = 2; C.ref[i] = r; C.l[k] = r.x; C.l[k + 1] = r.y; C.l[k + 2] = r.z; C.v[k] = 0; C.t[i] = r.side ? 0 : 1.5 + rnd() * 5; rest++; if (env.onLand) env.onLand(C.vol[i], true); }
        }
        if (done) { C.on[i] = 0; clods.setMatrixAt(i, zero); continue; }
        fly++; C.t[i] += dt; grow = 0.75 + Math.min(1, C.t[i] * 1.6) * 0.55;             // der Strom lockert sich beim Fallen auf
        C.rot[i * 4 + 3] += dt * 4;
        q.setFromAxisAngle(ax.set(C.rot[i * 4], C.rot[i * 4 + 1], C.rot[i * 4 + 2]).normalize(), C.rot[i * 4 + 3]);
        clods.setMatrixAt(i, mt.compose(pv.set(x, y, z), q, sv.set(C.s[i] * grow, C.s[i] * grow * 1.2, C.s[i] * grow)));
      }
      if (fly || rest || F.flying || F.resting) clods.instanceMatrix.needsUpdate = true;
      F.flying = fly; F.resting = rest;
      // Krümel
      let live = 0;
      for (let i = 0; i < NG; i++) {
        if (gl[i] <= 0) continue; gl[i] -= dt; const k = i * 3;
        gv[k + 1] -= 9.81 * dt; const dr = 1 - 0.9 * dt; gv[k] *= dr; gv[k + 2] *= dr; gp[k] += gv[k] * dt; gp[k + 1] += gv[k + 1] * dt; gp[k + 2] += gv[k + 2] * dt; live++;
        if (gp[k + 1] < T.h(gp[k], gp[k + 2]) || gl[i] <= 0 || (env.solidDust && env.solidDust(gp[k], gp[k + 1], gp[k + 2]))) { gl[i] = 0; gs[i * 2] = 0; }
      }
      if (live || gLive) { gg.attributes.position.needsUpdate = true; gg.attributes.aPar.needsUpdate = true; }
      gLive = live; grains.visible = live > 0;
      for (let i = 0; i < ND; i++) {
        if (Dd.life[i] <= 0) { if (da[i * 3 + 1] !== 0) da[i * 3 + 1] = 0; continue; }
        Dd.life[i] -= dt; const t = 1 - Dd.life[i] / Dd.max[i];
        dp[i * 3] += Dd.v[i * 3] * dt; dp[i * 3 + 1] += Dd.v[i * 3 + 1] * dt; dp[i * 3 + 2] += Dd.v[i * 3 + 2] * dt;
        da[i * 3] = Dd.size[i] * (1 + t * 1.8); da[i * 3 + 1] = Dd.a[i] * Math.min(1, t * 6) * (1 - t) * (1 - t);
      }
      dg.attributes.position.needsUpdate = true; dg.attributes.aPar.needsUpdate = true;
      // Spuren verschwinden, wo der Boden inzwischen anders aussieht
      let ch = false;
      for (let n = 0; n < 60; n++) { const i = tCheck; tCheck = (tCheck + 1) % NT; if (Tr.on[i] && Math.abs(T.h(Tr.x[i], Tr.z[i]) + 0.012 - Tr.y[i]) > 0.035) { Tr.on[i] = 0; treads.setMatrixAt(i, zero); ch = true; } }
      if (ch) treads.instanceMatrix.needsUpdate = true;
    };
    F.resize = (h) => { du.uH.value = h; gu.uH.value = h; };
    F.clear = function () {
      C.on.fill(0); gl.fill(0); for (let i = 0; i < NG; i++) gs[i * 2] = 0; Dd.life.fill(0); Tr.on.fill(0);
      for (let i = 0; i < NC; i++) clods.setMatrixAt(i, zero);
      for (let i = 0; i < NT; i++) treads.setMatrixAt(i, zero);
      for (let i = 0; i < ND; i++) da[i * 3 + 1] = 0;
      clods.instanceMatrix.needsUpdate = true; treads.instanceMatrix.needsUpdate = true; F.flying = 0; F.resting = 0; F.lost = 0;
    };
    F.volume = () => { let v = 0; for (let i = 0; i < NC; i++) if (C.on[i]) v += C.vol[i]; return v; };
    return F;
  }
  BG.FX = { create };
})();
