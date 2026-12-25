// World's End - the giants seen from the cabin window in the intro.
//
// These are front-facing silhouettes (facing the player), standing behind the
// treeline and swaying gently, two to three times taller than the trees.
// Each DESIGN draws one creature as a black shape in its own box (feet at the
// bottom middle). Each DRAFT places a few of them. The intro shows one draft.

const FRONT_DESIGNS = {
  // broad, hunched brute with long hanging arms
  hunched: {
    w: 100, h: 120, eyes: [[45, 31], [55, 31]],
    draw(g) {
      g.fillRect(30, 84, 14, 36); g.fillRect(56, 84, 14, 36);              // legs
      poly(g, [[16, 42], [84, 42], [74, 92], [26, 92]]);                     // torso
      ellipse(g, 22, 46, 16, 12); ellipse(g, 78, 46, 16, 12);               // shoulders
      ellipse(g, 50, 33, 11, 12);                                            // head, sunk low
      poly(g, [[8, 44], [22, 44], [20, 104], [8, 108]]);                     // arms
      poly(g, [[78, 44], [92, 44], [92, 108], [80, 104]]);
      ellipse(g, 13, 108, 7, 6); ellipse(g, 87, 108, 7, 6);                  // hands
    },
  },
  // heavy horned beast
  horned: {
    w: 110, h: 120, eyes: [[50, 36], [60, 36]],
    draw(g) {
      g.fillRect(34, 86, 15, 34); g.fillRect(61, 86, 15, 34);
      poly(g, [[22, 46], [88, 46], [80, 94], [30, 94]]);
      ellipse(g, 55, 36, 13, 12);
      g.lineWidth = 7; g.lineCap = "round";
      curve(g, [[47, 30], [30, 22], [22, 8], [28, 2]]);                       // horns
      curve(g, [[63, 30], [80, 22], [88, 8], [82, 2]]);
      g.lineWidth = 11;
      curve(g, [[26, 50], [14, 70], [16, 96]]);                               // arms
      curve(g, [[84, 50], [96, 70], [94, 96]]);
    },
  },
  // tall, thin figure with a crown of antlers
  antlered: {
    w: 84, h: 140, eyes: [[39, 36], [45, 36]],
    draw(g) {
      poly(g, [[32, 44], [52, 44], [48, 98], [36, 98]]);                     // thin torso
      g.fillRect(34, 96, 5, 44); g.fillRect(45, 96, 5, 44);                  // legs
      ellipse(g, 42, 36, 7, 10);                                             // long skull
      g.lineWidth = 3; g.lineCap = "round";
      curve(g, [[33, 46], [22, 76], [18, 112]]);                              // long arms
      curve(g, [[51, 46], [62, 76], [66, 112]]);
      g.lineWidth = 2.5;
      curve(g, [[38, 28], [28, 16], [16, 4]]); curve(g, [[46, 28], [56, 16], [68, 4]]);   // antlers
      curve(g, [[30, 18], [24, 18], [20, 12]]); curve(g, [[54, 18], [60, 18], [64, 12]]);
      curve(g, [[24, 10], [26, 3]]); curve(g, [[60, 10], [58, 3]]);
    },
  },
  // stilt walker, head-on: a wide cap on three long legs
  stilt: {
    w: 100, h: 150, eyes: [[44, 20], [56, 20]],
    draw(g) {
      ellipse(g, 50, 18, 38, 12);                                            // cap
      g.lineWidth = 1.5;
      for (let x = 20; x <= 80; x += 7) curve(g, [[x, 24], [x + 2, 36], [x - 1, 46]]);   // hanging tendrils
      g.lineWidth = 4; g.lineCap = "round";
      curve(g, [[40, 26], [24, 80], [8, 150]]);                               // legs
      curve(g, [[60, 26], [76, 80], [92, 150]]);
      g.lineWidth = 3;
      curve(g, [[50, 28], [52, 90], [50, 150]]);
    },
  },
  // crab-like thing with both claws raised
  crab: {
    w: 130, h: 96, eyes: [[58, 40], [72, 40]],
    draw(g) {
      ellipse(g, 65, 58, 42, 22);                                            // shell
      g.lineWidth = 3; g.lineCap = "round";
      curve(g, [[58, 40], [56, 30]]); curve(g, [[72, 40], [74, 30]]);         // eye stalks
      g.lineWidth = 8;
      curve(g, [[30, 52], [16, 34], [16, 18]]);                               // arms
      curve(g, [[100, 52], [114, 34], [114, 18]]);
      poly(g, [[4, 18], [16, 4], [28, 12], [20, 16], [26, 22], [12, 24]]);    // claws
      poly(g, [[126, 18], [114, 4], [102, 12], [110, 16], [104, 22], [118, 24]]);
      g.lineWidth = 4;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        curve(g, [[65 + s * (20 + i * 8), 70], [65 + s * (40 + i * 12), 80], [65 + s * (44 + i * 14), 96]]);   // legs
      }
    },
  },
  // tall cloaked wraith with thin arms
  wraith: {
    w: 72, h: 136, eyes: [[33, 23], [39, 23]],
    draw(g) {
      ellipse(g, 36, 22, 12, 14);                                            // hood
      poly(g, [[22, 32], [50, 32], [66, 126], [6, 126]]);                    // cloak
      for (let x = 6; x < 66; x += 10) poly(g, [[x, 125], [x + 10, 125], [x + 5, 136]]);   // ragged hem
      g.lineWidth = 2.5; g.lineCap = "round";
      curve(g, [[24, 44], [10, 70], [4, 98]]);                                // arms
      curve(g, [[48, 44], [62, 70], [68, 98]]);
    },
  },
};

// small drawing helpers used by the designs
function poly(g, pts) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fill();
}
function ellipse(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
function curve(g, pts) {
  // keep thin limbs at least a pixel wide when the design is shrunk
  const min = 1.4 / g.getTransform().a;
  if (g.lineWidth < min) g.lineWidth = min;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 2) g.lineTo(pts[1][0], pts[1][1]);
  else if (pts.length === 3) g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else g.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
  g.stroke();
}

// Drafts: x = centre of the creature, feet = where its feet would be (hidden
// behind the trees: the forest sits at about y 100-112 and is about 20 pixels
// tall), scale = size, look = "ink" (near), "shade" (middle, grey) or
// "far" (furthest, faint grey).
// Near giants come out at about 3x the treeline, far ones at about 2x.
const WINDOW_HORDE_DRAFTS = {
  A: {
    name: "Three giants, head-on",
    giants: [
      { d: "antlered", x: 44, feet: 103, scale: 0.4, look: "shade" },
      { d: "hunched", x: 104, feet: 107, scale: 0.55, look: "ink" },
      { d: "horned", x: 200, feet: 107, scale: 0.52, look: "ink" },
    ],
  },
  B: {
    name: "Stilt walkers looming",
    giants: [
      { d: "stilt", x: 52, feet: 103, scale: 0.36, look: "shade" },
      { d: "stilt", x: 222, feet: 103, scale: 0.34, look: "shade" },
      { d: "stilt", x: 112, feet: 108, scale: 0.46, look: "ink" },
      { d: "stilt", x: 178, feet: 107, scale: 0.42, look: "ink" },
    ],
  },
  C: {
    name: "A wall of the horde",
    giants: [
      { d: "wraith", x: 20, feet: 103, scale: 0.36, look: "shade" },
      { d: "antlered", x: 72, feet: 103, scale: 0.36, look: "shade" },
      { d: "crab", x: 130, feet: 103, scale: 0.4, look: "shade" },
      { d: "horned", x: 186, feet: 103, scale: 0.36, look: "shade" },
      { d: "stilt", x: 240, feet: 103, scale: 0.32, look: "shade" },
      { d: "hunched", x: 44, feet: 107, scale: 0.46, look: "ink" },
      { d: "crab", x: 104, feet: 107, scale: 0.5, look: "ink" },
      { d: "wraith", x: 162, feet: 107, scale: 0.46, look: "ink" },
      { d: "horned", x: 220, feet: 107, scale: 0.46, look: "ink" },
    ],
  },
  D: {
    name: "Eyes in the mist",
    eyes: true,
    giants: [
      { d: "wraith", x: 30, feet: 104, scale: 0.46, look: "shade" },
      { d: "antlered", x: 84, feet: 104, scale: 0.46, look: "shade" },
      { d: "hunched", x: 200, feet: 104, scale: 0.5, look: "shade" },
      { d: "horned", x: 246, feet: 104, scale: 0.42, look: "shade" },
      { d: "stilt", x: 140, feet: 108, scale: 0.5, look: "ink" },
    ],
  },
  // E-H: Draft D with a few more giants, spread over three depths
  E: {
    name: "Eyes in the mist, three depths",
    eyes: true,
    giants: [
      { d: "antlered", x: 112, feet: 101, scale: 0.34, look: "far" },
      { d: "stilt", x: 232, feet: 101, scale: 0.3, look: "far" },
      { d: "wraith", x: 26, feet: 104, scale: 0.46, look: "shade" },
      { d: "antlered", x: 78, feet: 104, scale: 0.46, look: "shade" },
      { d: "hunched", x: 196, feet: 104, scale: 0.5, look: "shade" },
      { d: "horned", x: 248, feet: 105, scale: 0.42, look: "shade" },
      { d: "stilt", x: 146, feet: 108, scale: 0.5, look: "ink" },
    ],
  },
  F: {
    name: "The crowd closing in",
    eyes: true,
    giants: [
      { d: "stilt", x: 60, feet: 101, scale: 0.3, look: "far" },
      { d: "crab", x: 128, feet: 101, scale: 0.34, look: "far" },
      { d: "antlered", x: 204, feet: 101, scale: 0.32, look: "far" },
      { d: "wraith", x: 96, feet: 104, scale: 0.44, look: "shade" },
      { d: "horned", x: 160, feet: 104, scale: 0.42, look: "shade" },
      { d: "antlered", x: 236, feet: 104, scale: 0.44, look: "shade" },
      { d: "hunched", x: 26, feet: 109, scale: 0.54, look: "ink" },
      { d: "stilt", x: 196, feet: 109, scale: 0.52, look: "ink" },
    ],
  },
  G: {
    name: "One close, many far",
    eyes: true,
    giants: [
      { d: "wraith", x: 150, feet: 101, scale: 0.3, look: "far" },
      { d: "antlered", x: 188, feet: 101, scale: 0.3, look: "far" },
      { d: "stilt", x: 228, feet: 101, scale: 0.28, look: "far" },
      { d: "horned", x: 30, feet: 101, scale: 0.3, look: "far" },
      { d: "hunched", x: 214, feet: 104, scale: 0.44, look: "shade" },
      { d: "wraith", x: 120, feet: 104, scale: 0.42, look: "shade" },
      { d: "stilt", x: 70, feet: 110, scale: 0.62, look: "ink" },
    ],
  },
  H: {
    name: "Staggered ranks (with G's close stilt walker)",
    eyes: "near",          // only the closest, solid giants have eyes
    giants: [
      { d: "horned", x: 40, feet: 101, scale: 0.32, look: "far" },
      { d: "stilt", x: 138, feet: 101, scale: 0.3, look: "far" },
      { d: "wraith", x: 236, feet: 101, scale: 0.32, look: "far" },
      { d: "antlered", x: 88, feet: 104, scale: 0.42, look: "shade" },
      { d: "crab", x: 186, feet: 104, scale: 0.44, look: "shade" },
      { d: "wraith", x: 14, feet: 108, scale: 0.5, look: "ink" },
      { d: "stilt", x: 70, feet: 110, scale: 0.62, look: "ink" },   // the close one from Draft G
      { d: "hunched", x: 234, feet: 108, scale: 0.5, look: "ink" },
    ],
  },
};

const front_cache = new Map();

// Bakes one design at one size into crisp 1-bit images: solid, grey and outline
function bake_front(design_id, scale) {
  const key = design_id + "@" + scale;
  if (front_cache.has(key)) return front_cache.get(key);
  const d = FRONT_DESIGNS[design_id];
  const w = Math.ceil(d.w * scale), h = Math.ceil(d.h * scale);
  const mask = to_mask(w, h, (g) => d.draw(g), scale);
  const ink = paint_mask(mask, w, h, 0, INK);
  const halo = paint_mask(mask, w, h, 1, PAPER);
  const shade = paint_mask(mask, w, h, 0, INK);
  const sg = shade.getContext("2d");
  sg.globalCompositeOperation = "destination-in";
  sg.fillStyle = dither_pattern(sg, 2, INK);
  sg.fillRect(0, 0, w, h);
  // faintest: a solid edge with one pixel in four filled, like a shape seen through fog
  const far = paint_mask(mask, w, h, 0, INK);
  const fg = far.getContext("2d");
  fg.globalCompositeOperation = "destination-in";
  fg.fillStyle = dither_pattern(fg, 1, INK);
  fg.fillRect(0, 0, w, h);
  fg.globalCompositeOperation = "source-over";
  fg.fillStyle = INK;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    const edge = x === 0 || y === 0 || x === w - 1 || !mask[y * w + x - 1] || !mask[y * w + x + 1] || !mask[(y - 1) * w + x] || (y < h - 1 && !mask[(y + 1) * w + x]);
    if (edge) fg.fillRect(x, y, 1, 1);
  }
  const eyes = d.eyes.map(([x, y]) => [Math.round(x * scale), Math.round(y * scale)]);
  const baked = { w, h, ink, halo, shade, far, eyes };
  front_cache.set(key, baked);
  return baked;
}

// Draws a giant swaying: the feet stay put and the top leans a few pixels
function draw_front_giant(c, giant, now, index, eyes) {
  const b = bake_front(giant.d, giant.scale);
  const top = giant.feet - b.h;
  const left = Math.round(giant.x - b.w / 2);
  const sway = Math.sin(now * (0.55 + index * 0.07) + index * 1.7) * (1.5 + giant.scale * 2);
  const img = b[giant.look];
  const lean = (r) => Math.round(sway * (1 - r / b.h));
  if (giant.look === "ink") {
    for (let r = 0; r < b.h + 2; r++) c.drawImage(b.halo, 0, r, b.w + 2, 1, left - 1 + lean(r - 1), top - 1 + r, b.w + 2, 1);
  }
  for (let r = 0; r < b.h; r++) c.drawImage(img, 0, r, b.w, 1, left + lean(r), top + r, b.w, 1);
  if (eyes) {
    const s = giant.scale > 0.48 ? 2 : 1;
    for (const [ex, ey] of b.eyes) {
      const x = left + ex + lean(ey), y = top + ey;
      rect(c, x - 1, y - 1, s + 2, s + 1, INK);
      rect(c, x, y, s, 1, PAPER);
    }
  }
}

// Draws a whole draft (far grey ones first, then the near solid ones)
function draw_window_giants(c, draft_key, tilt, now) {
  const draft = WINDOW_HORDE_DRAFTS[draft_key];
  if (!draft) return;
  const depth = { far: 0, shade: 1, ink: 2 };   // furthest drawn first
  const order = draft.giants.map((g, i) => [g, i]).sort((a, b) => depth[a[0].look] - depth[b[0].look]);
  for (const [g, i] of order) {
    const eyes = draft.eyes === "near" ? g.look === "ink" : !!draft.eyes;
    draw_front_giant(c, { ...g, feet: g.feet + tilt }, now, i, eyes);
  }
}
