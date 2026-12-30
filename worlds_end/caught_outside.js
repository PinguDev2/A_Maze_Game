// caught_outside.js - the cutscene when the pocket watch runs out outside the cabin.
//
// First person, looking at the treeline. The ground shakes, the screen dissolves,
// and when it clears the horde is already there: three ranks of giants towering
// over the trees, a faint crowd behind the hills, the nearest with their eyes on
// you. A shadow falls, the view snaps up to the many-eyed shape filling the sky,
// and the tentacle comes down. One lunge, a white flash, black.
//
// caught_outside.play(on_done) plays it in the shared #caught overlay, then calls on_done.

const caught_outside = (() => {
  const W = 256, H = 128, CX = 128;
  const FEET = 74;   // just behind the trees
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  // ---------- the horde ----------

  // three ranks of the intro's giants, furthest first (generated from a seed: the same horde every time)
  const GIANTS = (() => {
    const random = make_random(19);
    const designs = ["hunched", "horned", "antlered", "stilt", "crab", "wraith"];
    const ranks = [
      { look: "far", count: 14, scale: [0.24, 0.32] },
      { look: "shade", count: 10, scale: [0.34, 0.44] },
      { look: "ink", count: 7, scale: [0.46, 0.58] },
    ];
    const out = [];
    for (const r of ranks) {
      for (let i = 0; i < r.count; i++) {
        const x = Math.round((i + 0.5) / r.count * 276 - 10 + (random() - 0.5) * 18);
        out.push({ d: designs[Math.floor(random() * designs.length)], x, scale: r.scale[0] + random() * (r.scale[1] - r.scale[0]), look: r.look });
      }
    }
    // a horned giant right in the middle of the front rank, towering over the rest
    Object.assign(out.filter((g) => g.look === "ink")[3], { d: "horned", x: 128, scale: 0.5 });
    return out;
  })();

  // far back, behind the hills: a faint crowd of small giants
  const DISTANT = (() => {
    const random = make_random(41);
    const designs = ["hunched", "horned", "antlered", "stilt", "crab", "wraith"];
    return Array.from({ length: 18 }, (_, i) => ({
      d: designs[Math.floor(random() * designs.length)],
      x: Math.round((i + 0.5) / 18 * 270 - 7 + (random() - 0.5) * 10),
      scale: 0.16 + random() * 0.08, look: "far",
    }));
  })();

  // some designs are stretched to a target height so they tower (front rank; ranks behind are smaller)
  const TALL = { horned: 74, crab: 60 };
  const RANK_SIZE = { ink: 1, shade: 0.78, far: 0.6 };
  function stretch_of(gi, b) { return TALL[gi.d] ? Math.max(1, (TALL[gi.d] * RANK_SIZE[gi.look]) / b.h) : 1; }

  // a giant drawn row by row: stretched (each pixel row repeated, so it stays crisp)
  // and swaying, with the feet fixed and the top leaning
  function draw_giant(g, gi, t, index, eyes, feet) {
    const b = bake_front(gi.d, Math.round(gi.scale * 100) / 100);
    const stretch = stretch_of(gi, b);
    const h = Math.round(b.h * stretch), top = feet - h, left = Math.round(gi.x - b.w / 2);
    const sway = Math.sin(t * (0.55 + index * 0.07) + index * 1.7) * (1.5 + gi.scale * 2);
    const lean = (r) => Math.round(sway * (1 - r / h));
    const src = (r) => Math.min(b.h - 1, Math.floor(r / stretch));
    const img = b[gi.look];
    if (gi.look === "ink") for (let r = -1; r < h + 1; r++) g.drawImage(b.halo, 0, Math.max(0, Math.min(b.h + 1, src(r) + 1)), b.w + 2, 1, left - 1 + lean(r), top + r, b.w + 2, 1);
    for (let r = 0; r < h; r++) g.drawImage(img, 0, src(r), b.w, 1, left + lean(r), top + r, b.w, 1);
    if (eyes) {
      const s = gi.scale > 0.48 ? 2 : 1;
      for (const [ex, ey] of b.eyes) {
        const y = top + Math.round(ey * stretch), x = left + ex + lean(y - top);
        rect(g, x - 1, y - 1, s + 2, s + 1, INK); rect(g, x, y, s, 1, PAPER);
      }
    }
  }

  function draw_horde(g, t) {
    g.imageSmoothingEnabled = false;
    GIANTS.forEach((gi, i) => draw_giant(g, gi, t, i, gi.look === "ink", FEET));
  }
  function draw_distant(g, t) {
    g.imageSmoothingEnabled = false;
    DISTANT.forEach((gi, i) => draw_giant(g, gi, t * 0.7, i + 40, false, 44 + (i % 3) * 2));
  }

  // ---------- effects ----------

  function fill_ellipse(g, cx, cy, rx, ry, color) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      rect(g, Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1, color);
    }
  }
  function dissolve(g, darkness) {
    const level = Math.round(Math.max(0, Math.min(1, darkness)) * 16);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (BAYER[y & 3][x & 3] < level) rect(g, x, y, 1, 1, INK);
  }
  // a dark dither falling over everything from the top: a shadow passing over
  function shadow(g, k) {
    for (let y = 0; y < H; y++) {
      const level = Math.round(Math.max(0, Math.min(1, k * 1.6 - y / H * 0.6)) * 12);
      for (let x = 0; x < W; x++) if (BAYER[y & 3][x & 3] < level) rect(g, x, y, 1, 1, INK);
    }
  }
  // soft, lumpy storm cloud, for when the view tilts up
  function sky(g, t, y0, y1) {
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      const n = Math.sin(x * 0.045 + t * 0.12) * Math.cos(y * 0.11 + x * 0.013) + Math.sin(x * 0.017 - y * 0.06 + 1.3) * 0.6;
      const level = n > 0.55 ? 7 : n > 0.1 ? 4 : 2;
      rect(g, x, y, 1, 1, BAYER[(y + 400) & 3][x & 3] < level ? PAPER : INK);
    }
  }
  // the tentacle coming down from above at me: thin at the top, swelling as it nears
  function tentacle_from_above(g, k, t, top_x) {
    const tip = [CX + Math.sin(t * 5) * 3 * (1 - k), 18 + k * 60];
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= 34; i++) {
      const f = i / 34;
      const x = top_x + (tip[0] - top_x) * f + Math.sin(f * 6 + t * 4) * 7 * (1 - f) * (1 - k);
      const y = -10 + (tip[1] + 10) * f;
      const w = 3 + f * (5 + k * 24) + (pass === 0 ? 1 : 0);
      fill_ellipse(g, x, y, w, Math.max(1, w * 0.8), pass === 0 ? PAPER : INK);
      if (pass === 1 && i % 4 === 0 && w > 4) rect(g, x - w * 0.6, y, 2, 1, PAPER);
    }
  }
  function lunge(g, k) {
    const r = 30 + k * k * 220;
    fill_ellipse(g, CX, 72, r + 2, r * 0.85 + 2, PAPER);
    fill_ellipse(g, CX, 72, r, r * 0.85, INK);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, sr = r * 0.62;
      fill_ellipse(g, CX + Math.cos(a) * sr, 72 + Math.sin(a) * sr * 0.85, Math.max(1, r * 0.06), Math.max(1, r * 0.05), PAPER);
    }
  }
  function shaking(g, amount, fn) {
    g.save();
    g.translate(Math.round((Math.random() - 0.5) * amount * 2), Math.round((Math.random() - 0.5) * amount * 1.4));
    fn(); g.restore();
  }
  const ease = (k) => k * k * (3 - 2 * k);

  // the outside scene, with or without the horde
  const scene = (g, t, horde) => cabin_outside.draw(g, t, horde ? { between: draw_horde, behind_hills: draw_distant } : {});

  // ---------- the shots: [seconds, draw(g, k, t)] ----------

  const SHOTS = [
    [1.0, (g, k, t) => shaking(g, 2 + k * 4, () => scene(g, t, false))],
    // time runs out: the screen dissolves, and when it clears the horde is already there
    [0.6, (g, k, t) => {
      if (k < 0.5) { shaking(g, 6, () => scene(g, t, false)); dissolve(g, k * 2); }
      else { shaking(g, 3, () => scene(g, t, true)); dissolve(g, (1 - k) * 2); }
    }],
    [1.6, (g, k, t) => shaking(g, 2, () => scene(g, t, true))],
    [0.5, (g, k, t) => { scene(g, t, true); shadow(g, k * 1.5); }],
    // the view snaps up
    [0.35, (g, k, t) => {
      const tilt = Math.round(ease(k) * 128);
      g.save(); g.translate(0, tilt); scene(g, t, true); shadow(g, 1); g.restore();
      if (tilt > 0) sky(g, t, 0, tilt);
    }],
    // the many-eyed shape filling the sky, the tentacle coiling down out of it
    [1.3, (g, k, t) => {
      sky(g, t, 0, H);
      fill_ellipse(g, CX, 20, 90, 34, INK);
      [[-40, -6], [-18, -14], [6, -16], [30, -10], [52, 0], [-56, 4], [-6, 2], [20, 6]].forEach(([ex, ey], i) => {
        const open = Math.min(1, Math.max(0, k * 4 - i * 0.3));
        if (open <= 0) return;
        const ry = Math.max(1, Math.round(2 * open));
        fill_ellipse(g, CX + ex, 20 + ey, 4, ry, PAPER); rect(g, CX + ex, 20 + ey - ry + 1, 1, ry * 2 - 1, INK);
      });
      tentacle_from_above(g, ease(k), t, CX - 10);
    }],
    [0.16, (g, k) => lunge(g, k)],
    [0.06, (g) => rect(g, 0, 0, W, H, PAPER)],   // one white flash
    [0.5, (g) => rect(g, 0, 0, W, H, INK)],
  ];
  const TOTAL = SHOTS.reduce((s, [d]) => s + d, 0);
  const at_shot = (n) => SHOTS.slice(0, n).reduce((s, [d]) => s + d, 0);

  // sounds at set moments (each plays once)
  const CUES = [[0, "tremor_rumble"], [at_shot(1) + 0.3, "giant_step"], [at_shot(3), "wind_loop"], [at_shot(6), "title_hit"]];

  let overlay, g, start = 0, running = false, done_cb = null, played = new Set();

  function render(now) {
    if (!running) return;
    const t = now / 1000, elapsed = t - start;
    CUES.forEach(([at, sound], i) => {
      if (elapsed < at || played.has(i)) return;
      played.add(i);
      if (sound === "wind_loop") start_sfx_loop(sound); else play_sfx(sound);
    });
    let left = elapsed, i = 0;
    while (i < SHOTS.length - 1 && left > SHOTS[i][0]) { left -= SHOTS[i][0]; i++; }
    const [dur, draw] = SHOTS[i];
    g.save(); rect(g, 0, 0, W, H, INK); draw(g, Math.min(1, left / dur), t); g.restore();
    if (elapsed >= TOTAL) { finish(); return; }
    requestAnimationFrame(render);
  }

  function finish() {
    running = false;
    stop_sfx_loop("wind_loop");
    const cb = done_cb; done_cb = null;
    if (cb) cb();
    overlay.hidden = true;
  }

  function play(on_done) {
    if (!overlay) { overlay = document.getElementById("caught"); g = document.getElementById("caught_canvas").getContext("2d"); }
    overlay.style.top = document.getElementById("top_bar").offsetHeight + "px";
    overlay.hidden = false;
    done_cb = on_done;
    played = new Set();
    start = performance.now() / 1000;
    running = true;
    requestAnimationFrame(render);
  }

  function stop() { running = false; done_cb = null; stop_sfx_loop("wind_loop"); if (overlay) overlay.hidden = true; }

  return { play, stop };
})();
