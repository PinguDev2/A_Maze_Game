// cabin_outside.js - the second part of the cabin place: outside the front door.
//
// Storm clouds with lightning, a huge tentacle hanging behind the hills, a
// treeline with a rail fence along its foot, and the road curving up to a gate
// that leads on to the village. A signpost stands beside the road.
//
// cabin_outside.draw(ctx, t) draws it; cabin_outside.OBJECTS are the things you
// can hover and click (the game decides what clicking them does).

const cabin_outside = (() => {
  const W = 256, H = 128;
  const TREE_BASE = 70, RIDGE = 32, FENCE_Y = 78;
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  // the road's centre line: wide at your feet, bowing right, narrowing into the trees
  const ROAD = { from: [66, 134], ctrl: [89, 97], to: [62, 64], near: 15, far: 7 };

  // things you can hover and click
  const OBJECTS = [
    { id: "signpost", name: "Signpost", box: [102, 82, 26, 24] },
    { id: "well", name: "Well", box: [176, 40, 64, 70] },
    { id: "tentacle", name: "Something.", box: [180, 0, 40, 32] },   // the leg hanging out of the clouds
    { id: "gate", name: "Gate", box: [52, 58, 36, 22], travel: "up", arrow_at: [70, 56] },
    { id: "back", name: "Back to the cabin", box: [44, 108, 64, 20], travel: "down", arrow_at: [76, 116] },
  ];

  // lightning: a double flash every few seconds
  const flash_at = (t) => { const c = t % 5.5; return c < 0.08 || (c > 0.18 && c < 0.24); };

  function ridge_at(x) { return Math.round(RIDGE + Math.sin(x * 0.03 + 0.5) * 6 + Math.sin(x * 0.075 + 2) * 3); }

  function road_point(k) {
    const x = (1 - k) * (1 - k) * ROAD.from[0] + 2 * (1 - k) * k * ROAD.ctrl[0] + k * k * ROAD.to[0];
    const y = (1 - k) * (1 - k) * ROAD.from[1] + 2 * (1 - k) * k * ROAD.ctrl[1] + k * k * ROAD.to[1];
    return { x, y, w: ROAD.near + (ROAD.far - ROAD.near) * k };
  }
  function road_at_y(y) {
    let best = null;
    for (let i = 0; i <= 200; i++) { const p = road_point(i / 200); if (!best || Math.abs(p.y - y) < Math.abs(best.y - y)) best = p; }
    return best;
  }

  // ---------- pieces ----------

  function storm_sky(g, t) {
    const bottom = 14;
    rect(g, 0, 0, W, H, INK);
    for (let y = 0; y < bottom; y++) {
      const level = Math.round(9 * (1 - y / bottom) + 2);
      for (let x = 0; x < W; x++) {
        const roll = Math.sin(x * 0.05 + t * 0.15 + y * 0.2) > 0.3;
        if (BAYER[y & 3][x & 3] < (roll ? level + 3 : level)) rect(g, x, y, 1, 1, PAPER);
      }
    }
    for (let x = 0; x < W; x++) rect(g, x, bottom + Math.round(Math.sin(x * 0.09 + t * 0.1) * 2 + Math.sin(x * 0.23) * 1.5), 1, 1, PAPER);
  }

  // the thick, slow leg hanging out of the clouds
  function tentacle(g, t, x, bottom, width) {
    for (let y = 0; y < bottom; y++) {
      const k = y / bottom, w = width * (1 - k * 0.45);
      const sway = Math.sin(t * 0.35 + y * 0.04) * 2.5 * k;
      rect(g, Math.round(x + sway - w - 1), y, 1, 1, PAPER);
      rect(g, Math.round(x + sway - w), y, Math.round(w * 2), 1, INK);
      rect(g, Math.round(x + sway + w), y, 1, 1, PAPER);
      if (y % 6 === 0 && w > 6) rect(g, Math.round(x + sway - w + 2), y, 2, 1, PAPER);
    }
  }

  // solid hills, so the leg disappears behind them
  function hills(g) {
    for (let x = 0; x < W; x++) {
      const y = ridge_at(x);
      rect(g, x, y, 1, TREE_BASE - y, INK);
      rect(g, x, y, 1, 1, PAPER);
      for (let yy = y + 1; yy < TREE_BASE; yy++) if (BAYER[yy & 3][x & 3] < 3) rect(g, x, yy, 1, 1, PAPER);
    }
  }

  function grass(g) {
    const random = make_random(4);
    for (let i = 0; i < 70; i++) {
      const x = random() * W, y = TREE_BASE + 2 + random() * (H - TREE_BASE - 2);
      rect(g, x, y, 1, 2, PAPER); rect(g, x + 2, y + 1, 1, 1, PAPER);
    }
  }

  function tree(g, x, base, h, far, dead, slope) {
    const edge = far ? dither_pattern(g, 2, PAPER) : PAPER;
    if (dead) {
      rect(g, x, base - h, 1, h, edge);
      for (let i = 0; i < 4; i++) { const y = base - h + 4 + i * (h / 5); line(g, x, y, x + (i % 2 ? 4 : -4), y - 3, edge); }
      return;
    }
    for (let i = 0; i < h; i++) { const w = Math.max(0, Math.floor(i * slope)); rect(g, x - w, base - h + i, w * 2 + 1, 1, edge); }
    for (let i = 3; i < h - 1; i++) { const w = Math.max(0, Math.floor(i * slope) - 1); if (w > 0) rect(g, x - w + 1, base - h + i, w * 2 - 1, 1, INK); }
    if (!far) for (let i = 5; i < h - 2; i += 4) { const w = Math.floor(i * slope); rect(g, x - w + 1, base - h + i, w * 2 - 1, 1, dither_pattern(g, 2, PAPER)); }
    rect(g, x, base, 1, 2, edge);
  }

  // three rows of pines (and the odd dead tree), with a clearing where the road goes in
  function treeline(g, sway) {
    const random = make_random(7);
    for (let row = 0; row < 3; row++) {
      for (let x = -8 + row * 4; x < W + 8; x += 5 + random() * 5) {
        const roll = random();
        const h = 16 + random() * 18 - (2 - row) * 3;
        const slope = 0.3 + random() * 0.25;
        if (row > 0 && Math.abs(x - 72) < 20) continue;
        const s = Math.round(Math.sin(sway + x * 0.15) * (row === 2 ? 1.5 : 1));
        tree(g, x + s, TREE_BASE - (2 - row) * 5, h, row < 2, roll < 0.08, slope);
      }
    }
  }

  function road(g) {
    const random = make_random(1);
    const rows = new Map();
    for (let i = 0; i <= 600; i++) {
      const p = road_point(i / 600), y = Math.round(p.y);
      if (!rows.has(y)) rows.set(y, [p.x - p.w, p.x + p.w]);
    }
    for (const [y, [a, b]] of rows) {
      rect(g, a, y, b - a, 1, dither_pattern(g, 1, PAPER));
      rect(g, a, y, 1, 1, PAPER); rect(g, b, y, 1, 1, PAPER);
      if (random() < 0.25) rect(g, a + random() * (b - a), y, 1, 1, PAPER);
    }
  }

  // the rail fence along the foot of the trees, with the gate across the road
  function fence(g) {
    const r = road_at_y(FENCE_Y);
    const gap_a = Math.round(r.x - r.w - 3), gap_b = Math.round(r.x + r.w + 3);
    const post = (x) => { rect(g, x - 1, FENCE_Y - 10, 4, 11, INK); rect(g, x, FENCE_Y - 9, 2, 9, PAPER); };
    const run = (x0, x1) => {
      for (let x = x0; x <= x1; x += 10) post(x);
      for (const ry of [FENCE_Y - 7, FENCE_Y - 3]) rect(g, x0, ry, x1 - x0, 1, PAPER);
    };
    run(-2, gap_a);
    run(gap_b, W + 2);
    // two capped stone pillars
    [gap_a - 2, gap_b - 1].forEach((px) => {
      rect(g, px - 1, FENCE_Y - 17, 6, 18, INK);
      rect(g, px, FENCE_Y - 16, 4, 16, PAPER);
      dither(g, px + 1, FENCE_Y - 14, 2, 12, 2, INK);
      rect(g, px - 1, FENCE_Y - 18, 6, 2, PAPER);
    });
    // the gate: white, with slats, rails, a brace and a latch in black
    const gx = gap_a + 3, gw = gap_b - gap_a - 4, top = FENCE_Y - 12, bot = FENCE_Y - 1;
    rect(g, gx, top, gw, bot - top, PAPER);
    for (let x = gx + 3; x < gx + gw - 1; x += 3) rect(g, x, top + 1, 1, bot - top - 2, INK);
    rect(g, gx + 1, top + 2, gw - 2, 1, INK); rect(g, gx + 1, bot - 3, gw - 2, 1, INK);
    line(g, gx + 1, bot - 3, gx + gw - 2, top + 2, INK);
    rect(g, gx + Math.floor(gw / 2) - 1, top + 5, 2, 2, INK);
  }

  // the signpost beside the road, pointing at it
  function signpost(g, x, base) {
    rect(g, x - 1, base - 19, 4, 20, INK);
    rect(g, x, base - 18, 2, 18, PAPER);
    rect(g, x - 10, base - 21, 20, 9, INK); outline(g, x - 10, base - 21, 20, 9, PAPER);
    rect(g, x - 8, base - 19, 12, 1, dither_pattern(g, 2, PAPER));
    rect(g, x - 8, base - 17, 8, 1, dither_pattern(g, 2, PAPER));
    rect(g, x - 8, base - 15, 10, 1, dither_pattern(g, 2, PAPER));
    rect(g, x - 13, base - 18, 3, 3, PAPER);
    rect(g, x - 12, base - 17, 1, 1, INK);
  }

  // the well: round stone ring, two posts, a shingle roof, and a bucket on the crank
  const WELL_X = 208, WELL_BASE = 106;
  function well(g, t) {
    const cx = WELL_X, base = WELL_BASE;
    const post = (x, y0, y1) => { rect(g, x - 1, y0, 4, y1 - y0, INK); rect(g, x, y0 + 1, 2, y1 - y0 - 1, PAPER); };
    post(cx - 15, 54, base - 14); post(cx + 14, 54, base - 14);
    rect(g, cx - 16, 64, 33, 3, INK); rect(g, cx - 15, 65, 31, 1, PAPER);   // crank axle
    const a = Math.sin(t * 0.8) * 0.3;
    rect(g, cx + 18, 63, 3, 5, INK); rect(g, cx + 19, 64, 1, 3, PAPER); rect(g, cx + 19, 64 + Math.round(a * 4), 4, 1, PAPER);
    const sway = Math.round(Math.sin(t * 1.7));   // the bucket sways in the wind
    line(g, cx, 66, cx + sway, 74, PAPER);
    const bx = cx + sway, by = 75;
    rect(g, bx - 4, by, 9, 7, INK); rect(g, bx - 3, by + 1, 7, 5, PAPER); rect(g, bx - 3, by + 2, 7, 1, INK);
    rect(g, bx - 2, by - 2, 5, 1, PAPER); rect(g, bx - 3, by - 1, 1, 1, PAPER); rect(g, bx + 3, by - 1, 1, 1, PAPER);
    for (let r = 0; r < 14; r++) {   // shingle roof
      const y = 40 + r, half = 4 + r * 2;
      rect(g, cx - half, y, half * 2 + 1, 1, INK);
      if (r > 0) { rect(g, cx - half + 1, y, half * 2 - 1, 1, PAPER); if (r % 3 === 0) rect(g, cx - half + 1, y, half * 2 - 1, 1, INK); }
      for (let i = -half + 2 + (r % 3 === 1 ? 3 : 0); i < half - 1; i += 6) if (r % 3) rect(g, cx + i, y, 1, 1, INK);
    }
    rect(g, cx - 32, 54, 65, 2, INK); rect(g, cx - 31, 54, 63, 1, PAPER);
    stone_ring(g, cx, base - 14, base - 4, 17, 4);
  }
  function stone_ring(g, cx, top, bottom, rx, ry) {
    for (let y = top; y <= bottom; y++) rect(g, cx - rx, y, rx * 2 + 1, 1, PAPER);
    for (let i = -rx; i <= rx; i++) {
      const d = Math.round(ry * Math.sqrt(1 - (i / rx) ** 2));
      rect(g, cx + i, bottom, 1, d + 1, PAPER);
      rect(g, cx + i, bottom + d + 1, 1, 1, INK);
    }
    const rows = Math.floor((bottom - top) / 4);   // brick courses curving round the ring
    for (let r = 0; r <= rows; r++) {
      const y = top + 3 + r * 4;
      for (let i = -rx; i <= rx; i++) {
        const sag = Math.round(ry * 0.6 * Math.sqrt(1 - (i / rx) ** 2));
        if (y + sag <= bottom + ry) rect(g, cx + i, y + sag, 1, 1, INK);
      }
      for (let k = -rx + ((r % 2) ? 4 : 0); k < rx; k += 8) {
        const sag = Math.round(ry * 0.6 * Math.sqrt(1 - (k / rx) ** 2));
        rect(g, cx + k, y + sag - 3, 1, 3, INK);
      }
    }
    for (let y = top; y <= bottom + ry; y++) for (let i = Math.floor(rx * 0.55); i <= rx; i++) if ((i + y) % 2 === 0) rect(g, cx + i, y, 1, 1, INK);
    rect(g, cx - rx - 1, top, 1, bottom - top + 1, INK); rect(g, cx + rx + 1, top, 1, bottom - top + 1, INK);
    for (let j = -ry; j <= ry; j++) {   // pale rim, dark hole
      const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2));
      rect(g, cx - w, top + j, w * 2 + 1, 1, PAPER);
      const hw = Math.round((rx - 3) * Math.sqrt(Math.max(0, 1 - (j / (ry - 1)) ** 2)));
      if (Math.abs(j) < ry - 1) rect(g, cx - hw, top + j, hw * 2 + 1, 1, INK);
    }
  }

  function leaves(g, t) {
    for (let i = 0; i < 14; i++) {
      const x = (t * 60 + i * 37) % (W + 20) - 10, y = 50 + ((i * 23) % 70) + Math.sin(t * 3 + i) * 4;
      rect(g, x, y, 2, 1, PAPER);
    }
  }

  // ---------- the whole scene ----------

  // opts.between(g, t) draws things between the hills and the trees (giants behind the treeline)
  function draw(g, t, opts = {}) {
    const flash = flash_at(t);
    storm_sky(g, t);
    if (flash) rect(g, 0, 0, W, 40, PAPER);
    tentacle(g, t, 200, 46, 18);
    if (flash) { tentacle(g, t + 150, 150, 42, 6); tentacle(g, t + 240, 240, 42, 5); }
    if (opts.behind_hills) opts.behind_hills(g, t);
    hills(g);
    if (flash) for (let i = 0; i < 9; i++) { const x = 140 + i * 12; rect(g, x, ridge_at(x) - 5, 2, 5, PAPER); }   // figures on the hills
    if (opts.between) opts.between(g, t);
    rect(g, 0, TREE_BASE, W, H - TREE_BASE, INK);
    grass(g);
    treeline(g, t * 1.2);
    // the dark way in under the trees, where the road ends
    const top = road_at_y(66);
    for (let y = 54; y < 71; y++) { const k = (y - 54) / 16; const w = Math.round(8 * Math.sqrt(Math.max(0, k))); rect(g, top.x - w, y, w * 2, 1, INK); }
    road(g);
    for (let y = 60; y < 74; y++) {
      const level = Math.round(16 * (1 - (y - 60) / 14));
      for (let x = Math.round(top.x - 12); x < top.x + 12; x++) if (BAYER[y & 3][x & 3] < level) rect(g, x, y, 1, 1, INK);
    }
    fence(g);
    signpost(g, 116, 104);
    well(g, t);
    leaves(g, t);
    if (flash) for (let y = TREE_BASE; y < H; y++) for (let x = 0; x < W; x++) if (BAYER[y & 3][x & 3] < 2) rect(g, x, y, 1, 1, PAPER);
  }

  return { draw, OBJECTS };
})();
