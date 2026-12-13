/* Bagger-Simulator – Eingabe: Tastatur, Gamepad und zwei Hebel auf dem Bildschirm (ISO-Belegung wie im echten Bagger) */
(function () {
  'use strict';
  const BG = window.BG, U = BG.U;
  // Tasten → [Achse, Richtung]. Achsen: swing (+ rechts), arm (+ heranziehen), boom (+ heben), bucket (+ schließen), tl/tr (+ vorwärts)
  const KEYS = { KeyA: ['swing', -1], KeyD: ['swing', 1], KeyW: ['arm', -1], KeyS: ['arm', 1], ArrowLeft: ['bucket', 1], ArrowRight: ['bucket', -1], ArrowUp: ['boom', -1], ArrowDown: ['boom', 1],
    KeyT: ['tl', 1], KeyG: ['tl', -1], KeyY: ['tr', 1], KeyH: ['tr', -1] };
  const ACT = { Space: 'horn', KeyC: 'cam', KeyM: 'mute', KeyL: 'lights', KeyR: 'reset', KeyN: 'truck', Escape: 'pause', KeyP: 'pause' };
  const AX = ['swing', 'arm', 'boom', 'bucket', 'tl', 'tr'];

  function create(canvas) {
    const I = { axes: { swing: 0, arm: 0, boom: 0, bucket: 0, tl: 0, tr: 0, fine: false }, device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'kbd', simple: false, onAction: null, look: { dx: 0, dy: 0, zoom: 0, t: 99 }, enabled: true };
    const down = {}, kv = { swing: 0, arm: 0, boom: 0, bucket: 0, tl: 0, tr: 0 }, tv = { swing: 0, arm: 0, boom: 0, bucket: 0, tl: 0, tr: 0 }, padBtn = {};
    const act = (n) => { if (I.onAction) I.onAction(n); };
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (I.enabled && (KEYS[e.code] || ACT[e.code]) && e.code !== 'Escape') e.preventDefault();
      if (e.repeat) return;
      down[e.code] = true; if (KEYS[e.code]) I.device = 'kbd';
      if (ACT[e.code]) act(ACT[e.code]);
    });
    addEventListener('keyup', (e) => { down[e.code] = false; });
    addEventListener('blur', () => { for (const k in down) down[k] = false; });

    // Kamera: ziehen zum Umsehen, Mausrad zum Heranholen
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } });
    canvas.addEventListener('pointermove', (e) => { if (drag && drag.id === e.pointerId) { I.look.dx += e.clientX - drag.x; I.look.dy += e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; I.look.t = 0; } });
    const end = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => { I.look.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Hebel auf dem Bildschirm (auch als Anzeige für Tastatur und Gamepad)
    const sticks = [];
    I.stick = function (el, ax, ay) {                    // ax/ay: Funktion (Wert −1…1) → schreibt in tv
      const knob = el.querySelector('i'), st = { el, knob, x: 0, y: 0, id: null, ax, ay };
      const move = (e) => {
        const r = el.getBoundingClientRect(), R = r.width / 2 - 8;
        let x = (e.clientX - (r.left + r.width / 2)) / R, y = (e.clientY - (r.top + r.height / 2)) / (ax ? R : r.height / 2 - 8);
        if (!ax) x = 0; const l = Math.hypot(x, y); if (ax && l > 1) { x /= l; y /= l; } y = U.clamp(y, -1, 1);
        st.x = x; st.y = y; if (ax) ax(x); ay(y);
      };
      el.addEventListener('pointerdown', (e) => { st.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } I.device = 'touch'; move(e); e.preventDefault(); });
      el.addEventListener('pointermove', (e) => { if (st.id === e.pointerId) move(e); });
      const up = (e) => { if (st.id === e.pointerId) { st.id = null; st.x = st.y = 0; if (ax) ax(0); ay(0); } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      sticks.push(st); return st;
    };
    I.bind = function (els) {
      I.stick(els.joyL, (x) => { tv.swing = x; }, (y) => { tv.arm = y; });
      I.stick(els.joyR, (x) => { tv.bucket = -x; }, (y) => { tv.boom = I.simple ? -y : y; });
      I.stick(els.trkL, null, (y) => { tv.tl = -y; }); I.stick(els.trkR, null, (y) => { tv.tr = -y; });
    };
    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);

    I.update = function (dt) {
      const a = I.axes;
      // Tasten laufen weich an, damit auch feine Bewegungen gelingen
      const want = { swing: 0, arm: 0, boom: 0, bucket: 0, tl: 0, tr: 0 };
      for (const c in KEYS) if (down[c]) { const k = KEYS[c]; want[k[0]] += k[1] * (I.simple && k[0] === 'boom' ? -1 : 1); }
      for (const k of AX) { const t = U.clamp(want[k], -1, 1), r = (t === 0 || t * kv[k] < 0 ? 9 : 3.4) * dt; kv[k] += U.clamp(t - kv[k], -r, r); a[k] = kv[k]; }
      a.fine = !!(down.ShiftLeft || down.ShiftRight);
      for (const k of AX) if (Math.abs(tv[k]) > Math.abs(a[k])) a[k] = tv[k];
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected || p.axes.length < 4) continue;
        const g = { swing: dz(p.axes[0]), arm: dz(p.axes[1]), bucket: -dz(p.axes[2]), boom: dz(p.axes[3]) * (I.simple ? -1 : 1),
          tl: (p.buttons[6] ? p.buttons[6].value : 0) - (p.buttons[4] && p.buttons[4].pressed ? 1 : 0), tr: (p.buttons[7] ? p.buttons[7].value : 0) - (p.buttons[5] && p.buttons[5].pressed ? 1 : 0) };
        for (const k of AX) if (Math.abs(g[k]) > Math.abs(a[k])) { a[k] = g[k]; I.device = 'pad'; }
        for (const [b, n] of [[0, 'horn'], [3, 'cam'], [9, 'pause'], [2, 'lights']]) { const pr = p.buttons[b] && p.buttons[b].pressed; if (pr && !padBtn[b]) act(n); padBtn[b] = pr; }
        break;
      }
      if (!I.enabled) for (const k of AX) a[k] = 0;
      I.look.t += dt;
      // Knöpfe der Bildschirm-Hebel nachführen
      const vals = [[a.swing, a.arm], [-a.bucket, I.simple ? -a.boom : a.boom], [0, -a.tl], [0, -a.tr]];
      for (let i = 0; i < sticks.length; i++) {
        const st = sticks[i], x = st.id != null ? st.x : vals[i][0], y = st.id != null ? st.y : vals[i][1], R = st.el.clientWidth / 2 - 8, Ry = st.ax ? R : st.el.clientHeight / 2 - 8;
        st.knob.style.transform = 'translate(' + (x * R).toFixed(1) + 'px,' + (y * Ry).toFixed(1) + 'px)';
      }
    };
    // Beschriftung der rechten Fahrhebel-Taste (auf deutschen Tastaturen «Z»)
    I.keyY = 'Z';
    try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { const v = m.get('KeyY'); if (v) I.keyY = v.toUpperCase(); if (I.onLayout) I.onLayout(); }).catch(() => {}); } catch (e) { /* nicht überall erlaubt */ }
    return I;
  }
  BG.Input = { create };
})();
