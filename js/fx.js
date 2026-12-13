/* Bagger-Simulator – fliegende Erdbrocken, Staub, Abgas und Kettenspuren */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U, Gf = BG.Gfx;
  const NC = 640, ND = 320, NT = 3000;

  function create(scene) {
    const F = {}, rnd = U.rng(99);
    // ---------- Erdbrocken ----------
    const ig = new THREE.IcosahedronGeometry(1, 0), ip = ig.attributes.position;
    for (let i = 0; i < ip.count; i++) { const k = 0.75 + U.hash2(Math.round(ip.getX(i) * 50), Math.round(ip.getY(i) * 50 + ip.getZ(i) * 31)) * 0.5; ip.setXYZ(i, ip.getX(i) * k, ip.getY(i) * k * 0.8, ip.getZ(i) * k); }
    ig.computeVertexNormals();
    const cm = new THREE.MeshStandardMaterial({ color: U.col(0x7a5b3c), roughness: 0.97, metalness: 0, flatShading: true });
    const clods = new THREE.InstancedMesh(ig, cm, NC); clods.castShadow = true; clods.frustumCulled = false; scene.add(clods);
    const C = { p: new Float32Array(NC * 3), v: new Float32Array(NC * 3), s: new Float32Array(NC), vol: new Float32Array(NC), rot: new Float32Array(NC * 4), on: new Uint8Array(NC) };
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), ax = new THREE.Vector3(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < NC; i++) clods.setMatrixAt(i, zero);
    const col = new THREE.Color(); for (let i = 0; i < NC; i++) { const k = 0.55 + rnd() * 0.6; clods.setColorAt(i, col.setRGB(k, k * (0.92 + rnd() * 0.1), k * (0.85 + rnd() * 0.15))); }
    let cNext = 0; F.flying = 0;
    F.clod = function (x, y, z, vx, vy, vz, vol) {
      let i = cNext, tries = 0; while (C.on[i] && tries++ < NC) i = (i + 1) % NC;
      if (C.on[i]) { F.lost = (F.lost || 0) + vol; return; }
      cNext = (i + 1) % NC; C.on[i] = 1; C.p[i * 3] = x; C.p[i * 3 + 1] = y; C.p[i * 3 + 2] = z; C.v[i * 3] = vx; C.v[i * 3 + 1] = vy; C.v[i * 3 + 2] = vz;
      C.vol[i] = vol; C.s[i] = Math.cbrt(vol) * (0.5 + rnd() * 0.3);
      C.rot[i * 4] = rnd() - 0.5; C.rot[i * 4 + 1] = rnd() - 0.5; C.rot[i * 4 + 2] = rnd() - 0.5; C.rot[i * 4 + 3] = rnd() * 6;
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
    F.setLight = function (r, g, b) { du.uCol.value.set(r * 0.5, g * 0.42, b * 0.33); };
    // ---------- Kettenspuren ----------
    const tt = Gf.label(64, 64, (g) => { g.clearRect(0, 0, 64, 64); for (const x of [10, 30, 50]) { const gr = g.createLinearGradient(x - 7, 0, x + 7, 0); gr.addColorStop(0, 'rgba(20,14,9,0)'); gr.addColorStop(0.5, 'rgba(20,14,9,.75)'); gr.addColorStop(1, 'rgba(20,14,9,0)'); g.fillStyle = gr; g.fillRect(x - 7, 3, 14, 58); } }, true);
    const tg = new THREE.PlaneGeometry(0.2, 0.6).rotateX(-Math.PI / 2);
    const tm = new THREE.MeshBasicMaterial({ map: tt, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0x3a2c20 });
    const treads = new THREE.InstancedMesh(tg, tm, NT); treads.frustumCulled = false; treads.renderOrder = 2; scene.add(treads);
    for (let i = 0; i < NT; i++) treads.setMatrixAt(i, zero);
    const Tr = { x: new Float32Array(NT), y: new Float32Array(NT), z: new Float32Array(NT), on: new Uint8Array(NT) }, nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    let tNext = 0, tCheck = 0, terrain = null;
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
      let fly = 0;
      for (let i = 0; i < NC; i++) {
        if (!C.on[i]) continue;
        const k = i * 3; C.v[k + 1] -= 9.81 * dt; C.v[k] *= 1 - 0.4 * dt; C.v[k + 2] *= 1 - 0.4 * dt;
        C.p[k] += C.v[k] * dt; C.p[k + 1] += C.v[k + 1] * dt; C.p[k + 2] += C.v[k + 2] * dt;
        const x = C.p[k], y = C.p[k + 1], z = C.p[k + 2];
        let done = env.catch && env.catch(x, y, z, C.vol[i], C.v[k + 1]);
        if (!done && y <= T.h(x, z) + 0.02) { T.add(x, z, C.vol[i]); done = true; if (env.onLand) env.onLand(C.vol[i], false); if (rnd() < 0.2) F.dust(x, y + 0.15, z, 0.7 + rnd() * 0.6, 0.35); }
        if (done) { C.on[i] = 0; clods.setMatrixAt(i, zero); continue; }
        fly++;
        C.rot[k / 3 * 4 + 3] += dt * 5;
        q.setFromAxisAngle(ax.set(C.rot[i * 4], C.rot[i * 4 + 1], C.rot[i * 4 + 2]).normalize(), C.rot[i * 4 + 3]);
        clods.setMatrixAt(i, mt.compose(pv.set(x, y, z), q, sv.setScalar(C.s[i])));
      }
      if (fly || F.flying) clods.instanceMatrix.needsUpdate = true;
      F.flying = fly;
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
    F.resize = (h) => { du.uH.value = h; };
    F.clear = function () {
      C.on.fill(0); Dd.life.fill(0); Tr.on.fill(0);
      for (let i = 0; i < NC; i++) clods.setMatrixAt(i, zero);
      for (let i = 0; i < NT; i++) treads.setMatrixAt(i, zero);
      for (let i = 0; i < ND; i++) da[i * 3 + 1] = 0;
      clods.instanceMatrix.needsUpdate = true; treads.instanceMatrix.needsUpdate = true; F.flying = 0; F.lost = 0;
    };
    return F;
  }
  BG.FX = { create };
})();
