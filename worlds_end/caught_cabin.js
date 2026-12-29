// caught_cabin.js - the cutscene when the pocket watch runs out in the cabin.
//
// First person, looking up from the cabin floor. Bulges appear in the ceiling
// where something presses down from above; tentacle tips punch through and the
// holes tear into one. Thin arms reach in from the edge, then the big tentacle
// comes down: one lunge, a white flash, black. The view slowly pushes in the
// whole way, up to the lunge.
//
// caught_cabin.play(on_done) plays it in its own overlay, then calls on_done.

const caught_cabin = (() => {
  const W = 256, H = 128, CX = 128, CY = 54;
  const ZOOM = 1.35;                 // how far the slow push-in goes
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const dither_on = (x, y, level) => BAYER[y & 3][x & 3] < level;   // level 0-16

  // the shots, in seconds
  const ROOF_S = 2.4, ARMS_S = 1.6, LUNGE_S = 0.16, FLASH_S = 0.06, HOLD_S = 0.5;
  const ZOOM_UNTIL = ROOF_S + ARMS_S;
  const TOTAL = ROOF_S + ARMS_S + LUNGE_S + FLASH_S + HOLD_S;

  // where something presses through the ceiling: [x, y, when it starts (0-1 of the roof shot)]
  const PUSHES = [[96, 36, 0.0], [160, 44, 0.15], [120, 70, 0.3], [150, 22, 0.4]];
  const ARM_ANGLES = [0.2, 1.3, 2.3, 3.3, 4.2, 5.1];

  let overlay, canvas, g, start = 0, running = false, done_cb = null, cues = new Set();

  // ---------- drawing helpers ----------

  function fill_ellipse(cx, cy, rx, ry, color) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      rect(g, Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1, color);
    }
  }

  // the ceiling planks and two beams, seen from the floor
  function draw_ceiling() {
    rect(g, -12, -12, W + 24, H + 24, INK);
    for (let y = -12; y < H + 12; y += 13) { rect(g, -12, y, W + 24, 1, PAPER); dither(g, -12, y + 1, W + 24, 3, 1, PAPER); }
    rect(g, 58, -12, 7, H + 24, PAPER); dither(g, 59, -12, 5, H + 24, 2, INK);
    rect(g, 192, -12, 7, H + 24, PAPER); dither(g, 193, -12, 5, H + 24, 2, INK);
  }

  // jagged hole radius at an angle; grows with size (0-1)
  function hole_r(a, size) {
    return size * 74 * (0.72 + 0.18 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 11 + 3));
  }
  const in_hole = (size) => (x, y) => Math.hypot(x - CX, (y - CY) * 1.5) < hole_r(Math.atan2((y - CY) * 1.5, x - CX), size);
  function rim_point(a, size) {
    const r = hole_r(a, size);
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r / 1.5];
  }

  // storm sky wherever inside(x, y) is true, with a broken paper edge
  function draw_sky_where(inside, t) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (inside(x, y)) {
        const cloud = Math.sin(x * 0.05 + t * 0.4) + Math.sin(y * 0.11 - t * 0.3) > 0.6;
        rect(g, x, y, 1, 1, dither_on(x, y, cloud ? 5 : 9) ? INK : PAPER);
      } else if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) rect(g, x, y, 1, 1, PAPER);
    }
  }

  // the giant beyond the hole: a dark mass with pale eyes
  function draw_shape(size) {
    const hole = in_hole(size);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (hole(x, y) && Math.hypot((x - CX) * 0.8, (y - CY + 8) * 1.5) < 44) rect(g, x, y, 1, 1, INK);
    }
    [[-22, -14], [-6, -20], [12, -16], [26, -8], [-28, -2], [2, -6], [18, 2], [-14, 4]].forEach(([ex, ey]) => {
      fill_ellipse(CX + ex, CY - 8 + ey, 3, 2, PAPER);
      rect(g, CX + ex, CY - 9 + ey, 1, 3, INK);
    });
  }

  // chunks of roof falling towards the camera
  const CHUNKS = (() => {
    const random = make_random(9);
    return Array.from({ length: 40 }, () => ({
      a: random() * Math.PI * 2, d: 0.2 + random() * 0.6, start: random() * 0.8,
      w: 3 + random() * 8, h: 2 + random() * 4, spin: (random() - 0.5) * 6,
    }));
  })();
  function draw_chunks(k, speed) {
    for (const c of CHUNKS) {
      const z = (k - c.start) * speed;
      if (z <= 0 || z >= 1) continue;
      const spread = 1 + z * 2.4, s = 1 + z * 5;
      const x = CX + Math.cos(c.a) * c.d * 70 * spread;
      const y = CY + Math.sin(c.a) * c.d * 46 * spread + z * 30;
      g.save(); g.translate(x, y); g.rotate(c.spin * z);
      rect(g, -c.w * s / 2 - 1, -c.h * s / 2 - 1, c.w * s + 2, c.h * s + 2, INK);
      rect(g, -c.w * s / 2, -c.h * s / 2, c.w * s, c.h * s, PAPER);
      dither(g, -c.w * s / 2 + 1, -c.h * s / 2 + 1, Math.max(1, c.w * s - 2), Math.max(1, c.h * s - 2), 2, INK);
      g.restore();
    }
  }

  // the big tentacle coming down at me: thin and far at first, then filling my view
  function draw_tentacle_down(k, t) {
    const from = [CX + 4, CY - 14];
    const tip = [CX + Math.sin(t * 5) * 3 * (1 - k), CY + 10 + k * 20];
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= 30; i++) {
      const f = i / 30;
      const x = from[0] + (tip[0] - from[0]) * f + Math.sin(f * 6 + t * 4) * 6 * (1 - f) * (1 - k);
      const y = from[1] + (tip[1] - from[1]) * f;
      const w = 2 + f * (4 + k * 26) + (pass === 0 ? 1 : 0);
      fill_ellipse(x, y, w, Math.max(1, w * 0.8), pass === 0 ? PAPER : INK);
      if (pass === 1 && i % 4 === 0 && w > 4) rect(g, x - w * 0.6, y, 2, 1, PAPER);
    }
  }

  function shaking(amount, fn) {
    g.save();
    g.translate(Math.round((Math.random() - 0.5) * amount * 2), Math.round((Math.random() - 0.5) * amount * 1.4));
    fn();
    g.restore();
  }

  // ---------- the shots ----------

  // 1. bulges, then tips punching through, then the holes tearing into one
  function roof_shot(k, t) {
    shaking(3 + k * 5, () => {
      draw_ceiling();
      PUSHES.forEach(([x, y, at]) => {
        const d = Math.min(1, Math.max(0, (k - at) / 0.25));
        if (d > 0 && k < at + 0.35) { fill_ellipse(x, y, 8 + d * 6, 5 + d * 4, PAPER); fill_ellipse(x, y, 6 + d * 6, 4 + d * 4, INK); dither(g, x - 4, y - 2, 8, 4, 2, PAPER); }
      });
      const merge = Math.max(0, (k - 0.6) / 0.4);
      draw_sky_where((x, y) => {
        if (merge > 0 && in_hole(0.9 * merge)(x, y)) return true;
        return PUSHES.some(([px, py, at]) => { const p = (k - at - 0.3) / 0.3; return p > 0 && Math.hypot(x - px, (y - py) * 1.5) < 4 + p * 14; });
      }, t);
      PUSHES.forEach(([px, py, at], i) => {
        const p = (k - at - 0.3) / 0.3;
        if (p <= 0 || p >= 1.6) return;
        const len = 6 + p * 14;
        for (let j = 0; j < len; j++) {
          const w = 3 + j * 0.25, x = px + Math.sin(j * 0.4 + t * 6 + i) * 2, y = py + j * 0.8;
          fill_ellipse(x, y, w + 1, w + 1, PAPER); fill_ellipse(x, y, w, w, INK);
        }
      });
      draw_chunks(Math.max(0, k - 0.3) * 1.2, 1.4);
    });
  }

  // 2. thin arms reach in from the edge, then the big one comes down
  function arms_shot(k, t) {
    shaking(2 + k * 3, () => {
      draw_ceiling();
      draw_sky_where(in_hole(0.9), t);
      draw_shape(0.9);
      ARM_ANGLES.forEach((a, i) => {
        const [rx, ry] = rim_point(a, 0.95);
        const reach = Math.min(1, k * 1.4 - i * 0.05);
        if (reach <= 0) return;
        const ex = rx + (rx - CX) * 0.9 * reach, ey = ry + (ry - CY) * 0.9 * reach;
        for (let j = 0; j <= 24; j++) {
          const f = j / 24 * reach;
          const x = rx + (ex - rx) * f + Math.sin(f * 9 + t * 6 + i) * 4;
          const y = ry + (ey - ry) * f + Math.cos(f * 7 + t * 5 + i) * 3;
          const w = 1 + f * 4;
          fill_ellipse(x, y, w + 1, w + 1, PAPER); fill_ellipse(x, y, w, w, INK);
        }
      });
      if (k > 0.55) draw_tentacle_down((k - 0.55) * 2.2, t);
    });
  }

  // 3. the lunge: the tip fills the screen in a blink
  function lunge_shot(k) {
    const r = 30 + k * k * 220;
    fill_ellipse(CX, CY + 20, r + 2, r * 0.85 + 2, PAPER);
    fill_ellipse(CX, CY + 20, r, r * 0.85, INK);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, sr = r * 0.62;
      fill_ellipse(CX + Math.cos(a) * sr, CY + 20 + Math.sin(a) * sr * 0.85, Math.max(1, r * 0.06), Math.max(1, r * 0.05), PAPER);
    }
  }

  // sounds at set moments (each plays once)
  function cue(name, at, elapsed, sound) {
    if (elapsed >= at && !cues.has(name)) { cues.add(name); play_sfx(sound); }
  }

  function render(now) {
    if (!running) return;
    const t = now / 1000, elapsed = t - start;
    cue("rumble", 0, elapsed, "tremor_rumble");
    PUSHES.forEach(([, , at], i) => cue("crack" + i, (at + 0.3) * ROOF_S, elapsed, "wood_crack"));
    cue("debris", 0.6 * ROOF_S, elapsed, "debris_fall");
    cue("hit", ROOF_S + ARMS_S, elapsed, "title_hit");

    g.save();
    rect(g, 0, 0, W, H, INK);
    if (elapsed < ZOOM_UNTIL) {
      // a slow, steady push-in towards the hole (eased, so it starts gently)
      const k = elapsed / ZOOM_UNTIL, z = 1 + (ZOOM - 1) * k * k * (3 - 2 * k);
      g.translate(CX, CY); g.scale(z, z); g.translate(-CX, -CY);
    }
    if (elapsed < ROOF_S) roof_shot(elapsed / ROOF_S, t);
    else if (elapsed < ZOOM_UNTIL) arms_shot((elapsed - ROOF_S) / ARMS_S, t);
    else if (elapsed < ZOOM_UNTIL + LUNGE_S) lunge_shot((elapsed - ZOOM_UNTIL) / LUNGE_S);
    else if (elapsed < ZOOM_UNTIL + LUNGE_S + FLASH_S) rect(g, 0, 0, W, H, PAPER);   // one white flash
    g.restore();

    if (elapsed >= TOTAL) { finish(); return; }
    requestAnimationFrame(render);
  }

  function finish() {
    running = false;
    const cb = done_cb; done_cb = null;
    if (cb) cb();
    overlay.hidden = true;
  }

  function play(on_done) {
    if (!overlay) {
      overlay = document.getElementById("caught");
      canvas = document.getElementById("caught_canvas");
      g = canvas.getContext("2d");
    }
    overlay.style.top = document.getElementById("top_bar").offsetHeight + "px";
    overlay.hidden = false;
    done_cb = on_done;
    cues = new Set();
    start = performance.now() / 1000;
    running = true;
    requestAnimationFrame(render);
  }

  function stop() { running = false; done_cb = null; if (overlay) overlay.hidden = true; }

  return { play, stop };
})();
