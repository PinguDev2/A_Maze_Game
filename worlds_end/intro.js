// World's End - the opening cutscene.
//
// The cutscene is a list of "shots", played in order by run_intro().
// Each shot is a draw function plus how long to hold it, like frames in a
// storyboard. It doesn't need to be seamless: holding a frame and cutting
// to the next one is how classic point-and-click cutscenes were made.
//
// Everything is drawn on a 256 x 128 canvas, the same size as the scenes,
// and scaled up with crisp pixels.

(() => {
  const W = 256;
  const H = 128;
  const TYPE_MS = 55;              // time between letters in a textbox
  const TEXTBOX_HOLD_MS = 2200;    // how long a finished textbox stays if not clicked
  const TITLE_WORDS = ["I", "MUST", "RUN."];   // shown one at a time, on one line

  const overlay = document.getElementById("intro");
  const frame_el = document.getElementById("intro_frame");
  const canvas = document.getElementById("intro_canvas");
  const g = canvas.getContext("2d");
  const title_canvas = document.getElementById("intro_title");
  const textbox = document.getElementById("intro_textbox");
  const textbox_text = document.getElementById("intro_text");
  const start_screen = document.getElementById("intro_start");
  const skip_button = document.getElementById("intro_skip");
  const draft_label = document.getElementById("intro_draft_label");
  canvas.width = W; canvas.height = H;

  window.intro_active = true;     // music.js waits for the intro to finish

  // ---------- Timing helpers (with skipping) ----------

  const SKIP = new Error("skip");
  let skipped = false;
  let cancel_wait = null;

  function wait(ms) {
    if (skipped) return Promise.reject(SKIP);
    return new Promise((resolve, reject) => {
      const id = setTimeout(() => { cancel_wait = null; resolve(); }, ms);
      cancel_wait = () => { clearTimeout(id); reject(SKIP); };
    });
  }

  // ---------- Shot state ----------

  let shot = null;          // { draw(g, t), overlay(g, t) }
  let shot_start = 0;
  let shake = 0;            // pixels of random shake this frame
  let eye_open = 1;         // 0 = eyes closed, 1 = wide open
  let last_now = 0;

  function set_shot(s) { shot = s; shot_start = performance.now(); }

  // ---------- The ceiling (looking up from the bed) ----------

  const ceiling = document.createElement("canvas");
  ceiling.width = W + 16; ceiling.height = H + 16;   // extra edge so shaking never shows a gap
  (function draw_ceiling() {
    const c = ceiling.getContext("2d");
    const random = make_random(11);
    rect(c, 0, 0, ceiling.width, ceiling.height, INK);
    // boards
    for (let y = 4; y < ceiling.height; y += 13) {
      rect(c, 0, y, ceiling.width, 1, PAPER);
      for (let i = 0; i < 14; i++) {
        const x = random() * ceiling.width;
        rect(c, x, y + 3 + Math.floor(random() * 8), 4 + random() * 14, 1, dither_pattern(c, 2, PAPER));
      }
      for (let x = 20 + random() * 30; x < ceiling.width; x += 40 + random() * 50) rect(c, x, y + 2, 1, 1, PAPER);
    }
    // two heavy beams across the boards
    [62, 178].forEach((bx) => {
      rect(c, bx, 0, 18, ceiling.height, INK);
      dither(c, bx + 2, 0, 14, ceiling.height, 1, PAPER);
      rect(c, bx, 0, 1, ceiling.height, PAPER);
      rect(c, bx + 17, 0, 1, ceiling.height, PAPER);
    });
  })();

  // cracks that spread when the shaking starts
  const cracks = (() => {
    const random = make_random(23);
    const list = [];
    [[40, 30], [120, 50], [210, 24], [150, 96]].forEach(([x, y]) => {
      for (let b = 0; b < 2; b++) {
        const pts = [[x, y]];
        let px = x, py = y, a = random() * Math.PI * 2;
        for (let i = 0; i < 9; i++) {
          a += (random() - 0.5) * 1.4;
          px += Math.cos(a) * (4 + random() * 5);
          py += Math.sin(a) * (3 + random() * 4);
          pts.push([px, py]);
        }
        list.push(pts);
      }
    });
    return list;
  })();

  let crack_start = null;
  let flakes_on = false;
  const flakes = [];

  function draw_ceiling_shot(c, t, now) {
    c.drawImage(ceiling, -8, -8);
    // cracks grow over a second and a half
    if (crack_start !== null) {
      const k = Math.min(1, (now - crack_start) / 1.5);
      for (const pts of cracks) {
        const n = Math.max(1, Math.floor(k * (pts.length - 1)));
        for (let i = 0; i < n; i++) line(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], PAPER);
      }
    }
    // flakes of the roof falling towards your face: they grow as they get closer
    const dt = Math.min(0.05, now - last_now);
    if (flakes_on && Math.random() < 0.55) {
      const pts = cracks[Math.floor(Math.random() * cracks.length)];
      const p = pts[Math.floor(Math.random() * pts.length)];
      flakes.push({ x: p[0], y: p[1], z: 0, spin: Math.random() < 0.5 });
    }
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.z += dt * (0.7 + Math.random() * 0.3);
      if (f.z >= 1) { flakes.splice(i, 1); continue; }
      const spread = 1 + f.z * 0.9;
      const x = W / 2 + (f.x - W / 2) * spread;
      const y = H / 2 + (f.y - H / 2) * spread + f.z * 30;
      const s = 1 + Math.floor(f.z * 6);
      rect(c, x, y, s, f.spin ? Math.max(1, s - 1) : s, PAPER);
      if (s > 2) rect(c, x + 1, y + 1, s - 2, Math.max(1, s - 3), INK);
    }
  }

  // eyelids: two black curves closing in from the top and bottom
  function draw_eyelids(c) {
    if (eye_open >= 1) return;
    for (let x = 0; x < W; x++) {
      const k = (x - W / 2) / (W / 2);
      const half = eye_open * H * 0.62 * Math.sqrt(Math.max(0, 1 - k * k * 0.85));
      const top = Math.round(H / 2 - half);
      const bottom = Math.round(H / 2 + half);
      rect(c, x, 0, 1, top, INK);
      rect(c, x, bottom, 1, H - bottom, INK);
      rect(c, x, top, 1, 2, dither_pattern(c, 2, INK));
      rect(c, x, bottom - 2, 1, 2, dither_pattern(c, 2, INK));
    }
    // half-asleep eyes see a blur
    if (eye_open < 0.6) dither(c, 0, 0, W, H, 1, INK);
  }

  // ---------- Outside: the forest, the birds and the thing above the clouds ----------

  const outside = document.createElement("canvas");
  outside.width = W; outside.height = H;
  const o = outside.getContext("2d");
  const HORIZON = 84;   // where the forest meets the sky, in "world" pixels

  const pines = (() => {
    const random = make_random(41);
    const list = [];
    for (let i = 0; i < 46; i++) list.push({ x: random() * (W + 20) - 10, h: 18 + random() * 22, layer: 0 });
    for (let i = 0; i < 34; i++) list.push({ x: random() * (W + 20) - 10, h: 26 + random() * 26, layer: 1 });
    return list;
  })();

  function pine(c, x, base, h, color) {
    for (let i = 0; i < h; i++) {
      const w = Math.floor((i / h) * h * 0.42) + 1;
      rect(c, x - w, base - h + i, w * 2 + 1, 1, color);
    }
    rect(c, x, base, 1, 3, color);
  }

  // birds burst out of the forest and fly up and away
  const birds = (() => {
    const random = make_random(57);
    const list = [];
    for (let i = 0; i < 90; i++) {
      list.push({
        x: random() * W,
        delay: random() * 2.5,
        vx: (random() - 0.6) * 22,
        vy: -(18 + random() * 22),
        big: random() < 0.2,
        flap: random() * 10,
      });
    }
    return list;
  })();
  let birds_start = null;

  // the monster: twisting strands that rise through the clouds and never end
  const STRANDS = [
    { off: -26, w: 11, amp: 9, f: 0.021, ph: 0.0, sp: 0.35 },
    { off: -10, w: 14, amp: 7, f: 0.017, ph: 1.7, sp: 0.28 },
    { off: 8, w: 13, amp: 8, f: 0.019, ph: 3.1, sp: 0.31 },
    { off: 24, w: 10, amp: 10, f: 0.023, ph: 4.4, sp: 0.4 },
    { off: 0, w: 9, amp: 14, f: 0.013, ph: 2.2, sp: 0.22 },
  ];
  const ARMS = [
    { y: -60, side: -1, len: 46, curl: 0.05 },
    { y: -105, side: 1, len: 58, curl: -0.045 },
    { y: -170, side: -1, len: 70, curl: 0.04 },
    { y: -215, side: 1, len: 64, curl: -0.05 },
    { y: -280, side: -1, len: 80, curl: 0.035 },
    { y: -330, side: 1, len: 90, curl: -0.03 },
    { y: -400, side: -1, len: 76, curl: 0.04 },
  ];
  const MONSTER_X = 156;

  const MIST_TOP = -70;      // the mist starts here (world pixels) and thickens towards the trees
  const MIST_MAX = 0.82;
  // 4x4 ordered dither patterns: level 0 = clear, 16 = solid paper
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  let mist_cache = null;
  function mist_patterns(c) {
    if (mist_cache) return mist_cache;
    mist_cache = [];
    for (let level = 0; level <= 16; level++) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 4;
      const tg = tile.getContext("2d");
      tg.fillStyle = PAPER;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[y][x] < level) tg.fillRect(x, y, 1, 1);
      mist_cache.push(c.createPattern(tile, "repeat"));
    }
    return mist_cache;
  }

  function strand_x(s, wy, t) {
    return MONSTER_X + s.off + Math.sin(wy * s.f + s.ph + t * s.sp) * s.amp;
  }

  function draw_tentacle_monster(c, tilt, t) {
    for (let y = 0; y < H; y++) {
      const wy = y - tilt;
      if (wy > HORIZON) break;
      const narrowing = 1 - Math.min(0.35, Math.max(0, -wy) / 1400);
      // below the clouds the body is lost in mist: only a faint shape shows
      const in_mist = wy > -40;
      const body = INK;
      STRANDS.forEach((s, i) => {
        const x = strand_x(s, wy, t);
        const w = s.w * narrowing;
        rect(c, x - w, y, w * 2, 1, body);
        if (in_mist) return;
        // suckers along the edges of the outer strands
        if ((i === 0 || i === 3) && ((Math.floor(wy) + i * 5) % 7 + 7) % 7 === 0) {
          rect(c, i === 0 ? x - w + 1 : x + w - 3, y, 2, 1, PAPER);
        }
      });
    }
    // mist: a smooth ordered-dither fade that hides the lower body
    for (let y = 0; y < H; y++) {
      const wy = y - tilt;
      if (wy < MIST_TOP) continue;
      const k = Math.min(MIST_MAX, (wy - MIST_TOP) / (HORIZON - MIST_TOP));
      const level = Math.round(k * 16);
      if (level > 0) rect(c, 0, y, W, 1, mist_patterns(c)[level]);
    }
    // loose arms curling away from the body
    for (const a of ARMS) {
      if (a.y > -40 || a.y < -200) continue;   // low arms are in the mist, high ones in the clouds
      const sy = a.y + tilt;
      if (sy < -120 || sy > H + 40) continue;
      let x = MONSTER_X + a.side * 22, y = sy;
      let ang = a.side > 0 ? -0.5 : Math.PI + 0.5;
      for (let i = 0; i < a.len; i++) {
        const k = i / a.len;
        const w = Math.max(1, Math.round(7 * (1 - k)));
        rect(c, x - w / 2, y - w / 2, w, w, INK);
        ang += a.curl * a.side * (1 + k * 2) + Math.sin(t * 0.8 + a.y + k * 4) * 0.02;
        x += Math.cos(ang) * 1.2;
        y += Math.sin(ang) * 1.2;
      }
    }
  }

  // a cumulus cloud: round lobes with an ink outline and shading underneath,
  // so it reads as a solid shape on the white sky and hides whatever is behind it
  function cloud(c, x, y, w, h) {
    const lobes = [];
    for (let i = 0; i < 5; i++) {
      lobes.push([x + (i / 4) * w, h * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.1 + x)))]);
    }
    const ellipse = (cx, r, grow, color) => {
      const rr = r + grow;
      for (let yy = -rr; yy <= rr; yy++) {
        const half = Math.sqrt(Math.max(0, rr * rr - yy * yy)) * 1.6;
        rect(c, cx - half, y + yy, half * 2, 1, color);
      }
    };
    lobes.forEach(([cx, r]) => ellipse(cx, r, 1, INK));
    lobes.forEach(([cx, r]) => ellipse(cx, r, 0, PAPER));
    lobes.forEach(([cx, r]) => {
      const half = r * 1.6;
      dither(c, cx - half * 0.8, y + r * 0.35, half * 1.6, r * 0.55, 1, INK);
    });
  }


  const ceiling_puffs = (() => {
    const random = make_random(77);
    const list = [];
    for (let row = 0; row < 2; row++) {
      for (let x = -24; x < W + 24; x += 14 + random() * 12) {
        const lowest = row === 0;
        list.push({
          x,
          y: -262 - row * 18 + (random() - 0.5) * (lowest ? 12 : 10),
          w: 34 + random() * 28,
          h: lowest ? 10 + random() * 5 : 11 + random() * 6,
        });
      }
    }
    return list;
  })();

  function cloud_ceiling(c, tilt) {
    const base = -262 + tilt;            // bottom edge of the cloud band on screen
    if (base + 30 < 0) return;
    rect(c, 0, 0, W, Math.max(0, base - 30), PAPER);
    // draw from the top row down so the lowest puffs sit in front
    for (let i = ceiling_puffs.length - 1; i >= 0; i--) {
      const p = ceiling_puffs[i];
      cloud(c, p.x, p.y + tilt, p.w, p.h);
    }
  }

  // ---------- The horde, seen from the window (drafts to choose from) ----------
  //
  // Each draft is a list of ranks, like the map's horde. depth says where a rank
  // sits: "back" = behind all the trees, "mid" = between the two rows of trees,
  // "front" = in front of the forest.

  const WINDOW_HORDE_DRAFTS = {
    A: {
      name: "Stilt walkers in the trees",
      ranks: [
        { species: ["tripod"], scales: [1.3, 1.22, 1.34], xs: [22, 92, 218], feet: 100, look: "ink", halo: true, depth: "mid", speed: 3 },
        { species: ["crab", "mantis", "wraith", "behemoth"], scales: [0.3, 0.32, 0.32, 0.28], count: 9, feet: 120, look: "ink", halo: true, depth: "front", speed: 6 },
      ],
    },
    B: {
      name: "Swarm breaking the treeline",
      ranks: [
        { species: ["tripod"], scales: [1.15, 1.2], xs: [56, 210], feet: 90, look: "shade", halo: false, depth: "back", speed: 2 },
        { species: ["crab", "mantis", "wraith", "behemoth"], scales: [0.5, 0.52, 0.5, 0.46], count: 6, feet: 125, look: "ink", halo: true, depth: "front", speed: 7 },
      ],
    },
    C: {
      name: "Ranks in the mist (like the map)",
      ranks: [
        { species: ["tripod"], scales: [1.15], count: 5, feet: 88, look: "shade", halo: false, depth: "back", speed: 2 },
        { species: ["mantis", "crab", "wraith"], scales: [0.3, 0.26, 0.3], count: 10, feet: 90, look: "shade", halo: false, depth: "back", speed: 4 },
        { species: ["tripod"], scales: [1.3], count: 4, feet: 100, look: "ink", halo: true, depth: "mid", speed: 3 },
        { species: ["crab", "wraith", "mantis", "behemoth"], scales: [0.36, 0.36, 0.38, 0.32], count: 9, feet: 121, look: "ink", halo: true, depth: "front", speed: 5 },
      ],
    },
    D: {
      name: "One stilt walker, close",
      ranks: [
        { species: ["mantis", "crab", "wraith"], scales: [0.28, 0.26, 0.28], count: 8, feet: 88, look: "shade", halo: false, depth: "back", speed: 4 },
        { species: ["tripod"], scales: [1.4], xs: [52], feet: 118, look: "ink", halo: true, depth: "front", speed: 2 },
      ],
    },
  };
  const DRAFT_KEY = "worlds_end_intro_horde_draft";
  let horde_draft = "C";
  try { horde_draft = localStorage.getItem(DRAFT_KEY) || "C"; } catch (e) { /* storage blocked */ }
  if (horde_draft !== "none" && !WINDOW_HORDE_DRAFTS[horde_draft]) horde_draft = "C";

  const baked_cache = new Map();
  function baked(id, scale) {
    const key = id + "@" + scale;
    if (!baked_cache.has(key)) baked_cache.set(key, bake_species(id, scale));
    return baked_cache.get(key);
  }

  // turn a draft's ranks into a list of walkers with fixed starting spots
  const draft_walkers = {};
  function walkers_for(key) {
    if (draft_walkers[key]) return draft_walkers[key];
    const random = make_random(key.charCodeAt(0) * 31);
    const list = [];
    WINDOW_HORDE_DRAFTS[key].ranks.forEach((rank) => {
      const n = rank.xs ? rank.xs.length : rank.count;
      for (let i = 0; i < n; i++) {
        const k = i % rank.species.length;
        const sp = rank.species[(i + Math.floor(random() * 3)) % rank.species.length];
        const scale = rank.scales[k % rank.scales.length];
        const x = rank.xs ? rank.xs[i] : (i + 0.3 + random() * 0.4) * ((W + 60) / n) - 30;
        list.push({ rank, sp, scale, x, feet: rank.feet + Math.round((random() - 0.5) * 3), phase: Math.floor(random() * 4) });
      }
    });
    draft_walkers[key] = list;
    return list;
  }

  function draw_window_horde(c, depth, tilt, now) {
    if (horde_draft === "none") return;
    for (const w of walkers_for(horde_draft)) {
      if (w.rank.depth !== depth) continue;
      const b = baked(w.sp, w.scale);
      // they walk slowly west (left) and loop round
      const span = W + b.w + 20;
      let x = (w.x - now * w.rank.speed) % span;
      if (x < -b.w - 10) x += span;
      const frame = Math.floor(now * 3 + w.phase) % WALK_FRAMES;
      draw_monster(c, b, x, w.feet + tilt, frame, w.rank.look, w.rank.halo);
    }
  }

  function draw_outside(tilt, t, now) {
    rect(o, 0, 0, W, H, PAPER);
    draw_tentacle_monster(o, tilt, t);
    // the cloud band the body vanishes into (only seen when looking right up)
    cloud_ceiling(o, tilt);
    // haze over the far body, then the forest
    const horizon = HORIZON + tilt;
    if (horizon < H + 60) {
      draw_window_horde(o, "back", tilt, now);
      for (const p of pines) {
        if (p.layer === 0) pine(o, p.x, horizon + 2, p.h, dither_pattern(o, 3, INK));
      }
      draw_window_horde(o, "mid", tilt, now);
      for (const p of pines) {
        if (p.layer === 1) pine(o, p.x, horizon + 12, p.h, INK);
      }
      // the field in front of the forest: dark, with a light texture so
      // anything standing on it still shows as a solid shape
      rect(o, 0, horizon + 12, W, H, INK);
      dither(o, 0, horizon + 13, W, H, 1, PAPER);
      draw_window_horde(o, "front", tilt, now);
    }
    // birds
    if (birds_start !== null) {
      const bt = now - birds_start;
      for (const b of birds) {
        const k = bt - b.delay;
        if (k < 0) continue;
        const x = b.x + b.vx * k;
        const y = HORIZON + 4 + b.vy * k + tilt;
        if (y < -4 || y > H) continue;
        const up = Math.floor((now + b.flap) * 9) % 2 === 0;
        const color = y > horizon - 4 ? PAPER : INK;
        const s = b.big ? 2 : 1;
        rect(o, x - 2 * s, y + (up ? 0 : s), s, s, color);
        rect(o, x - s, y + (up ? s : 0), s, s, color);
        rect(o, x, y + s, s, s, color);
        rect(o, x + s, y + (up ? s : 0), s, s, color);
        rect(o, x + 2 * s, y + (up ? 0 : s), s, s, color);
      }
    }
  }

  // ---------- The window, seen from across the room ----------

  let curtain = 0;   // 0 = closed, 1 = open

  function draw_window_shot(c, zoom, t, now) {
    const cx = 128, cy = 58;
    rect(c, -8, -8, W + 16, H + 16, INK);
    // log wall
    const gap = 9 * zoom;
    for (let k = -14; k <= 14; k++) {
      const y = Math.round(cy + k * gap);
      if (y < -8 || y > H + 8) continue;
      rect(c, -8, y, W + 16, 1, PAPER);
      for (let i = 0; i < 6; i++) {
        const x = ((k * 53 + i * 47) % 260) * zoom * 0.6 + cx - 80 * zoom;
        rect(c, x, y + Math.round(gap / 2), 10 * zoom, 1, dither_pattern(c, 2, PAPER));
      }
    }
    // the window opening shows the outside picture
    const ww = 96 * zoom, wh = 48 * zoom;
    const wx = Math.round(cx - ww / 2), wy = Math.round(cy - wh / 2);
    draw_outside(0, now, now);
    c.drawImage(outside, wx, wy, ww, wh);
    // curtains
    const panel = (ww / 2) * (1 - curtain * 0.88);
    const fold = Math.max(3, Math.round(5 * zoom));
    [[wx, 1], [wx + ww - panel, -1]].forEach(([px]) => {
      rect(c, px, wy, panel, wh, PAPER);
      dither(c, px, wy, panel, wh, 1, INK);
      for (let x = px + fold / 2; x < px + panel; x += fold) rect(c, x, wy, Math.max(1, Math.round(zoom * 0.7)), wh, INK);
      rect(c, px, wy + wh - Math.round(3 * zoom), panel, Math.round(2 * zoom), PAPER);
    });
    // frame, cross bars and sill
    const bar = Math.max(1, Math.round(2.5 * zoom));
    outline(c, wx - bar, wy - bar, ww + bar * 2, wh + bar * 2, PAPER);
    rect(c, wx - bar, wy - bar, ww + bar * 2, bar, PAPER);
    rect(c, wx - bar, wy + wh, ww + bar * 2, bar, PAPER);
    rect(c, wx - bar, wy, bar, wh, PAPER);
    rect(c, wx + ww, wy, bar, wh, PAPER);
    if (curtain > 0) {
      rect(c, wx + ww / 2 - bar / 2, wy, bar, wh, INK);
      rect(c, wx, wy + wh / 2 - bar / 2, ww, bar, INK);
    }
    rect(c, wx - bar * 3, wy + wh + bar, ww + bar * 6, bar * 1.5, PAPER);
    // curtain rail
    rect(c, wx - bar * 4, wy - bar * 3, ww + bar * 8, Math.max(1, bar / 2), PAPER);
  }

  // ---------- Textbox ----------

  let finish_text = null;      // clicking while text types shows it all at once
  let continue_text = null;    // clicking a finished textbox moves on

  function say(message) {
    return new Promise((resolve, reject) => {
      if (skipped) { reject(SKIP); return; }
      textbox.hidden = false;
      textbox.classList.remove("done");
      textbox_text.textContent = "";
      play_sfx("textbox_open");
      let i = 0;
      let typer = null;
      let hold = null;
      const close = () => {
        clearTimeout(hold);
        continue_text = null;
        textbox.hidden = true;
        resolve();
      };
      const done_typing = () => {
        clearInterval(typer);
        stop_typing_sound();
        textbox_text.textContent = message;
        textbox.classList.add("done");
        finish_text = null;
        continue_text = close;
        hold = setTimeout(close, TEXTBOX_HOLD_MS);
      };
      cancel_wait = () => { clearInterval(typer); clearTimeout(hold); stop_typing_sound(); textbox.hidden = true; reject(SKIP); };
      const id = run_id;
      setTimeout(() => {
        if (skipped || id !== run_id) return;
        start_typing_sound();
        typer = setInterval(() => {
          i++;
          textbox_text.textContent = message.slice(0, i);
          if (i >= message.length) done_typing();
        }, TYPE_MS);
        finish_text = done_typing;
      }, 250);
    });
  }

  // ---------- Scratched title words ----------

  let title_words_shown = 0;
  let title_jolt_until = 0;

  function scratched_word(word, size, seed) {
    const random = make_random(seed);
    const font = `700 ${size}px "Silkscreen", monospace`;
    const m = document.createElement("canvas").getContext("2d");
    m.font = font;
    const w = Math.ceil(m.measureText(word).width) + 8;
    const h = Math.ceil(size * 1.1);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    x.font = font;
    x.textBaseline = "middle";
    x.fillStyle = PAPER;
    x.fillText(word, 4, h / 2);
    // cut scratches and wear out of the letters
    x.globalCompositeOperation = "destination-out";
    x.strokeStyle = "#000";
    x.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const sx = random() * w, sy = random() * h;
      const len = size * (0.08 + random() * 0.35);
      const a = -1.1 + random() * 0.8 + (random() < 0.25 ? Math.PI / 2 : 0);
      x.lineWidth = Math.max(1, size * (0.006 + random() * 0.01));
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      x.stroke();
    }
    for (let i = 0; i < 1; i++) {       // one long scratch right across
      const y0 = random() * h;
      x.lineWidth = Math.max(1, size * 0.01);
      x.beginPath();
      x.moveTo(0, y0);
      x.lineTo(w, y0 + (random() - 0.5) * h * 0.8);
      x.stroke();
    }
    x.fillStyle = "#000";
    for (let i = 0; i < size * 2; i++) {   // specks of wear
      const s = Math.max(1, random() * size * 0.015);
      x.fillRect(random() * w, random() * h, s, s);
    }
    return c;
  }

  let title_images = [];
  let title_space = 0;
  let title_size = 0;

  function draw_title(now) {
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.round(title_canvas.clientWidth * dpr);
    const ch = Math.round(title_canvas.clientHeight * dpr);
    if (title_canvas.width !== cw || title_canvas.height !== ch) {
      title_canvas.width = cw; title_canvas.height = ch;
      title_images = [];
    }
    const x = title_canvas.getContext("2d");
    x.clearRect(0, 0, cw, ch);
    if (!title_words_shown) return;
    if (!title_images.length) {
      // size the whole line to fit about 85% of the width, then make each word
      let size = Math.round(ch * 0.3);
      const m = document.createElement("canvas").getContext("2d");
      m.font = `700 ${size}px "Silkscreen", monospace`;
      const full = m.measureText(TITLE_WORDS.join(" ")).width;
      if (full > cw * 0.85) size = Math.floor(size * (cw * 0.85) / full);
      m.font = `700 ${size}px "Silkscreen", monospace`;
      title_space = m.measureText(" ").width;
      title_images = TITLE_WORDS.map((w, i) => scratched_word(w, size, 101 + i * 17));
      title_size = size;
    }
    // every word keeps its place in the finished line, so nothing shifts as words appear
    const total = title_images.reduce((sum, img) => sum + img.width, 0) + title_space * (title_images.length - 1) - 8 * title_images.length;
    let left = cw / 2 - total / 2;
    const jolt = now < title_jolt_until ? title_size * 0.05 : 0;
    for (let i = 0; i < title_images.length; i++) {
      const img = title_images[i];
      if (i < title_words_shown) {
        const last = i === title_words_shown - 1;
        const dx = last ? (Math.random() - 0.5) * jolt * 2 : 0;
        const dy = last ? (Math.random() - 0.5) * jolt * 2 : 0;
        x.drawImage(img, Math.round(left - 4 + dx), Math.round(ch / 2 - img.height / 2 + dy));
      }
      left += img.width - 8 + title_space;
    }
  }

  // ---------- Drawing loop ----------

  let running = false;

  function render(now_ms) {
    if (!running) return;
    const now = now_ms / 1000;
    const t = (now_ms - shot_start) / 1000;
    rect(g, 0, 0, W, H, INK);
    if (shot) {
      g.save();
      if (shake) g.translate(Math.round((Math.random() * 2 - 1) * shake), Math.round((Math.random() * 2 - 1) * shake));
      shot.draw(g, t, now);
      g.restore();
      if (shot.overlay) shot.overlay(g, t, now);
    }
    draw_title(now);
    last_now = now;
    requestAnimationFrame(render);
  }

  // ---------- The script ----------

  const CEILING = { draw: draw_ceiling_shot, overlay: draw_eyelids };
  const window_shot = (zoom) => ({ draw: (c, t, now) => draw_window_shot(c, zoom, t, now) });
  const look_up_shot = (tilt) => ({ draw: (c, t, now) => { draw_outside(tilt, now, now); c.drawImage(outside, 0, 0); } });

  async function run_intro() {
    // 1. Waking: eyes open, drift shut, open again
    set_shot(CEILING);
    for (const [open, ms] of [[0, 900], [0.22, 700], [0.06, 500], [0.5, 900], [0.18, 600], [0.04, 450], [0.55, 1000]]) {
      eye_open = open;
      await wait(ms);
    }
    // 2. The shaking: eyes bolt open, the roof cracks and flakes fall
    shake = 4; eye_open = 1;
    crack_start = performance.now() / 1000;
    flakes_on = true;
    play_sfx("tremor_rumble");
    play_sfx("wood_crack");
    play_sfx("debris_fall");
    await wait(2800);
    shake = 1; flakes_on = false;
    await say("HUH! What?!");
    shake = 0;
    await wait(500);

    // 3. Looking to the window, then walking up to it, shaking all the way
    birds_start = performance.now() / 1000 + 6;   // the birds take off just after the curtains open
    curtain = 0;
    set_shot(window_shot(1));
    await wait(1400);
    const steps = [[1.5, "I feel..."], [2.1, "Something is..."], [2.65, "Very wrong..."]];
    for (const [zoom, words] of steps) {
      set_shot(window_shot(zoom));
      shake = 3;
      play_sfx("footstep");
      await wait(600);
      shake = 0;
      await say(words);
    }
    // the curtains open in three pulls
    for (const c of [0.3, 0.65, 1]) { curtain = c; play_sfx("curtain_swish"); await wait(420); }
    start_sfx_loop("wind_loop");
    birds_start = performance.now() / 1000;
    await wait(3200);

    // 4. Looking up, slowly, past the clouds
    for (const tilt of [45, 110, 190, 285]) {
      set_shot(look_up_shot(tilt));
      await wait(1300);
    }
    shake = 2;
    play_sfx("giant_step");
    await wait(700);
    shake = 0;
    await wait(2200);

    // 5. Black. Three words.
    set_shot(null);
    stop_sfx_loop("wind_loop");
    await wait(900);
    for (let i = 1; i <= TITLE_WORDS.length; i++) {
      title_words_shown = i;
      play_sfx("title_hit");
      title_jolt_until = performance.now() / 1000 + 0.25;
      await wait(1100);
    }
    await wait(1600);
  }

  let finished = false;
  let run_id = 0;            // each play-through gets a number, so an old one can't end a new one

  function finish() {
    if (finished) return;
    finished = true;
    skipped = true;
    if (cancel_wait) cancel_wait();
    stop_sfx_loop("text");
    stop_sfx_loop("wind_loop");
    overlay.classList.add("leaving");
    const id = run_id;
    setTimeout(() => {
      if (id !== run_id) return;
      running = false;
      overlay.hidden = true;
      window.intro_active = false;
      resume_music();
    }, 900);
  }

  // Put every part of the cutscene back to its first frame
  function reset_intro() {
    run_id++;
    if (cancel_wait) cancel_wait();
    cancel_wait = null;
    stop_all_sfx();
    skipped = false;
    finished = false;
    shot = null;
    shake = 0;
    eye_open = 1;
    crack_start = null;
    flakes_on = false;
    flakes.length = 0;
    birds_start = null;
    curtain = 0;
    title_words_shown = 0;
    finish_text = null;
    continue_text = null;
    textbox.hidden = true;
    draft_label.hidden = true;
    overlay.classList.remove("leaving");
    overlay.hidden = false;
    window.intro_active = true;
    pause_music();
    document.getElementById("restart").click();   // a fresh game behind the cutscene
    layout();
  }

  async function play_intro() {
    const id = run_id;
    start_screen.hidden = true;
    skip_button.hidden = false;
    if (!running) { running = true; requestAnimationFrame(render); }
    try { await document.fonts.load('700 40px "Silkscreen"'); } catch (err) { /* fallback font */ }
    try {
      await run_intro();
    } catch (err) {
      if (err !== SKIP) console.error(err);
    }
    if (id === run_id) finish();
  }

  // Debug menu hooks
  window.show_title_screen = () => {
    reset_intro();
    start_screen.hidden = false;
    skip_button.hidden = true;
  };
  window.replay_intro = () => {
    reset_intro();
    play_intro();
  };
  // Shows the open-window frame with one horde draft, and remembers the choice
  // for the full cutscene. Skip leaves the preview.
  window.preview_window_horde = (key) => {
    horde_draft = key;
    try { localStorage.setItem(DRAFT_KEY, key); } catch (e) { /* storage blocked */ }
    reset_intro();
    start_screen.hidden = true;
    skip_button.hidden = false;
    curtain = 1;
    birds_start = performance.now() / 1000 - 1.5;
    set_shot(window_shot(2.65));
    draft_label.textContent = key === "none" ? "No horde" : `Draft ${key}: ${WINDOW_HORDE_DRAFTS[key].name}`;
    draft_label.hidden = false;
    if (!running) { running = true; requestAnimationFrame(render); }
  };
  window.WINDOW_HORDE_DRAFTS = WINDOW_HORDE_DRAFTS;

  // ---------- Layout and input ----------

  function layout() {
    const top_bar = document.getElementById("top_bar");
    overlay.style.top = top_bar.getBoundingClientRect().bottom + 8 + "px";
    const scale = Math.min((overlay.clientWidth - 16) / W, (overlay.clientHeight - 16) / H);
    frame_el.style.width = Math.floor(W * scale) + "px";
    frame_el.style.height = Math.floor(H * scale) + "px";
    frame_el.style.fontSize = Math.max(14, H * scale * 0.075) + "px";
  }

  overlay.addEventListener("click", () => {
    if (finish_text) finish_text();
    else if (continue_text) continue_text();
  });

  start_screen.addEventListener("click", (e) => {
    e.stopPropagation();
    play_intro();
  });

  skip_button.addEventListener("click", (e) => { e.stopPropagation(); finish(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.hidden && start_screen.hidden) finish();
  });

  window.addEventListener("resize", layout);
  layout();
})();
