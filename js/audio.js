/* Bagger-Simulator – Ton, vollständig im Browser erzeugt: Diesel, Hydraulik, Ketten, Erde, Hupe */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U;
  function create() {
    const A = { on: true, ready: false };
    let ctx = null, master, eng = null, nodes = {};
    const noiseBuf = (sec, brown) => {
      const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
      return b;
    };
    const loop = (buf, type, f, q) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(master); s.start(); return { g, fl, s };
    };
    A.start = function () {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      master = ctx.createGain(); master.gain.value = A.on ? 0.8 : 0;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      const white = noiseBuf(2, false), brown = noiseBuf(3, true);
      // Diesel: Zündfolge als Sägezahn + Unterton, dazu Verbrennungsrauschen im Takt
      const eg = ctx.createGain(); eg.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8; lp.connect(eg); eg.connect(master);
      const osc = [];
      for (const [mul, type, lvl] of [[1, 'sawtooth', 0.5], [0.5, 'square', 0.34], [2.01, 'sawtooth', 0.16], [1.5, 'triangle', 0.22]]) { const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain(); g.gain.value = lvl; o.connect(g); g.connect(lp); o.start(); osc.push([o, mul]); }
      const cl = loop(white, 'bandpass', 1700, 0.7), am = ctx.createGain(); am.gain.value = 0; const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.connect(am); am.connect(cl.g.gain); lfo.start();
      eng = { eg, lp, osc, cl, lfo, am };
      nodes.hyd = loop(white, 'bandpass', 900, 3.5); nodes.hiss = loop(white, 'highpass', 3800, 0.5); nodes.scrape = loop(brown, 'bandpass', 380, 0.8); nodes.pour = loop(brown, 'lowpass', 900, 0.5);
      nodes.track = loop(white, 'bandpass', 2400, 2.2); nodes.rumble = loop(brown, 'lowpass', 140, 0.7); nodes.truck = loop(brown, 'lowpass', 180, 1.2); nodes.wind = loop(brown, 'lowpass', 500, 0.3);
      const tl = ctx.createOscillator(); tl.type = 'square'; tl.frequency.value = 9; const tg = ctx.createGain(); tg.gain.value = 0; tl.connect(tg); tg.connect(nodes.track.g.gain); tl.start(); nodes.trackLfo = tl; nodes.trackAm = tg;
      nodes.wind.g.gain.value = 0.05;
      A.ready = true; A.white = white; A.brown = brown;
    };
    const set = (p, v, t) => p.setTargetAtTime(v, ctx.currentTime, t || 0.06);
    // st: { rpm, load, flow, swing, resist, pour, track, truckV, truckD, cab }
    A.update = function (st) {
      if (!A.ready) return;
      const f = (st.rpm / 60) * 3;                                             // Sechszylinder-Viertakter: 3 Zündungen je Umdrehung
      for (const [o, mul] of eng.osc) set(o.frequency, f * mul, 0.05);
      set(eng.lfo.frequency, f, 0.05);
      const cab = st.cab ? 0.62 : 1;
      set(eng.eg.gain, (0.2 + 0.16 * st.load) * cab, 0.08); set(eng.lp.frequency, (st.cab ? 260 : 420) + 520 * st.load, 0.1);
      set(eng.cl.g.gain, 0.012 * cab, 0.1); set(eng.am.gain, (0.02 + 0.05 * st.load) * cab, 0.1);
      set(nodes.hyd.g.gain, Math.min(0.11, st.flow * 0.075), 0.07); set(nodes.hyd.fl.frequency, 620 + st.rpm * 0.22 + st.flow * 260 + st.resist * 500, 0.08);
      set(nodes.hiss.g.gain, Math.min(0.03, st.flow * 0.012 + st.resist * 0.03), 0.1);
      set(nodes.scrape.g.gain, Math.min(0.5, st.resist * 0.75), 0.08); set(nodes.scrape.fl.frequency, 260 + st.resist * 500, 0.1);
      set(nodes.pour.g.gain, Math.min(0.45, st.pour * 0.6), 0.07);
      const tv = Math.min(1, st.track / 1.3);
      set(nodes.trackAm.gain, tv * 0.07, 0.08); set(nodes.trackLfo.frequency, 2 + st.track * 5.3, 0.05); set(nodes.rumble.g.gain, tv * 0.5, 0.1);
      const near = st.truckD < 90 ? U.clamp(1 - st.truckD / 90, 0, 1) : 0;
      set(nodes.truck.g.gain, near * near * (0.25 + 0.5 * Math.min(1, st.truckV / 6)), 0.15); set(nodes.truck.fl.frequency, 120 + st.truckV * 30, 0.2);
    };
    const burst = (buf, type, f, q, vol, dur, f2) => {
      if (!A.ready) return;
      const s = ctx.createBufferSource(); s.buffer = buf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(), t = ctx.currentTime;
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    };
    const tone = (type, f, vol, dur, at) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + (at || 0); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    };
    A.horn = function () { if (!A.ready) return; for (const f of [311, 392]) { tone('sawtooth', f, 0.09, 0.55); tone('square', f * 2.01, 0.02, 0.55); } };
    A.clunk = function (k) { k = k || 0.7; burst(A.white, 'bandpass', 900, 4, 0.55 * k, 0.25, 300); burst(A.brown, 'lowpass', 220, 1, 1.0 * k, 0.32); burst(A.white, 'bandpass', 2300, 14, 0.16 * k, 0.5); };
    A.truckHorn = function () { if (!A.ready) return; for (const at of [0, 0.42]) for (const f of [233, 294]) { tone('sawtooth', f, 0.07, 0.3, at); tone('square', f * 2, 0.015, 0.3, at); } };
    A.thud = function (v, metal) { burst(A.brown, 'lowpass', metal ? 700 : 260, 0.8, Math.min(0.55, 0.12 + v * 14), 0.22); if (metal) burst(A.white, 'bandpass', 1400, 9, 0.05, 0.3); };
    A.brake = function () { burst(A.white, 'highpass', 2600, 0.6, 0.16, 0.7); };
    A.chime = function (good) { if (!A.ready) return; const n = good ? [523, 659, 784] : [440, 349]; n.forEach((f, i) => tone('sine', f, 0.08, 0.22, i * 0.13)); };
    A.setOn = function (on) { A.on = on; if (ctx) set(master.gain, on ? 0.8 : 0, 0.05); };
    A.suspend = function (p) { if (ctx) { if (p) ctx.suspend(); else ctx.resume(); } };
    return A;
  }
  BG.Audio = { create };
})();
