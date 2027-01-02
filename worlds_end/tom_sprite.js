// World's End - Tom Hale, the neighbour you meet at the gate.
// Drawn by hand as rows of characters:
//   k = ink   w = paper   d = dither (checkerboard)   . = see-through
// An outline in `rim` colour is added automatically so he reads on dark grass and the pale road.
// He has five fixed sizes, each its own pixel sprite with a hand-drawn head, and is only ever
// drawn at 1:1, so his face never shimmers as he moves.

const TOM_SPRITE = { name: "Tom Hale", rim: "w", legs_from: 27, lantern: true, hand: [6, 20],
    // hand-drawn heads for the smaller sizes, so his face doesn't flicker as he gets nearer or further
    heads: {
      0.875: ["....kkkkkk....", "..kkkkkkkkkk..", "....kwwwwk....", "....wkwwkw....", "....kwwwwk....", ".....kwwk.....", ".....kkkk....."],
      0.75: ["....kkkk....", "..kkkkkkkk..", "...kwwwwk...", "...wkwwkw...", "...kwwwwk...", ".....kk....."],
      0.625: ["...kkkk...", ".kkkkkkkk.", "..kwwwwk..", "..wkwwkw..", "...kkkk..."],
      0.5: ["..kkkk..", ".kkkkkk.", "..kwwk..", "...kk..."],
    },
    rows: [
    ".....kkkkkk.....",
    "....kkkkkkkk....",
    "..kkkkkkkkkkkk..",
    ".....kwwwwk.....",
    ".....wkwwkw.....",
    ".....kwwwwk.....",
    "......kwwk......",
    "......kkkk......",
    "...kkkkkkkkkw...",
    "..kkkkkkkkkkkw..",
    "..kkkkkkkkkkkw..",
    ".kkkkkkkkkkkkkw.",
    ".kkkkkkkkkkkkkw.",
    ".kkkkkkkkkkkkkw.",
    ".kkkkkkkkkkkkkw.",
    ".kkkkkkkkkkkkkw.",
    ".kkkkkkkkkkkkkw.",
    ".kk.kkkkkkkk.kw.",
    ".kk.kkkkkkkk.kw.",
    ".kk.kkkkkkkk.kw.",
    ".kk.kkkkkkkk.ww.",
    "kkkkkkkkkkkk.ww.",
    "kwk.kkkkkkkk....",
    "....kkkkkkkk....",
    "....kkkkkkkk....",
    "....kkkkkkkkw...",
    "....kkkkkkkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "....kkk..kkkw...",
    "...kkkk..kkkk...",
    "...kkkk..kkkk...",
  ]};

// Bake a design into small canvases: [standing, run frame 1, run frame 2], each facing right.
// Running: the legs swap stride (one forward and lifted, one back).
function bake_tom(design) {
  const rows = design.rows, H = rows.length, W = rows[0].length;
  const INK = "#0d0d0d", PAPER = "#f4f1ea";
  function grid(frame) {
    const out = rows.map((r) => r.split(""));
    if (frame) {
      const dir = frame === 1 ? 1 : -1;
      for (let y = design.legs_from; y < H; y++) {
        const src = rows[y].split(""), row = Array(W).fill(".");
        const lift = y === H - 1 ? 1 : 0;   // the lifted foot
        for (let x = 0; x < W; x++) {
          if (src[x] === ".") continue;
          const left = x < W / 2, shift = (left ? -dir : dir) * Math.min(2, 1 + Math.floor((y - design.legs_from) / 4));
          if (lift && ((left && dir > 0) || (!left && dir < 0))) continue;
          const nx = x + shift; if (nx >= 0 && nx < W) row[nx] = src[x];
        }
        out[y] = row;
      }
    }
    return out;
  }
  return [0, 1, 2].map((frame) => {
    const gr = grid(frame);
    const c = document.createElement("canvas"); c.width = W + 2; c.height = H + 2;
    const g = c.getContext("2d");
    const solid = (x, y) => y >= 0 && y < H && x >= 0 && x < W && gr[y][x] !== ".";
    // rim
    g.fillStyle = design.rim === "w" ? PAPER : INK;
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) g.fillRect(x + 1, y + 1, 1, 1);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = gr[y][x]; if (ch === ".") continue;
      g.fillStyle = ch === "k" ? INK : ch === "w" ? PAPER : ((x + y) % 2 ? INK : PAPER);
      g.fillRect(x + 1, y + 1, 1, 1);
    }
    return c;
  });
}

// Draw a baked frame with its feet at (x, y). scale 1 is full size; facing -1 flips to face left.
function draw_tom(g, frames, frame, x, y, scale, facing) {
  const c = frames[frame], w = Math.max(1, Math.round(c.width * scale)), h = Math.max(1, Math.round(c.height * scale));
  g.save(); g.imageSmoothingEnabled = false;
  const left = Math.round(x - w / 2), top = Math.round(y - h);
  if (facing < 0) { g.translate(left + w, top); g.scale(-1, 1); g.drawImage(c, 0, 0, w, h); }
  else g.drawImage(c, left, top, w, h);
  g.restore();
}

// Fixed sizes for designs with hand-drawn heads: full size down to half, in five steps.
// Each size is its own pixel sprite (body sampled down, head drawn by hand), and the
// game only ever draws them at 1:1, so nothing shimmers while he moves.
const TOM_STEPS = [1, 0.875, 0.75, 0.625, 0.5];
function bake_tom_steps(design) {
  const out = {};
  const HEAD = 8;   // the full-size head is the first 8 rows
  for (const step of TOM_STEPS) {
    if (step === 1) { out[step] = bake_tom(design); continue; }
    const head = design.heads[step], W = head[0].length;
    const body_h = Math.round((design.rows.length - HEAD) * step);
    const rows = head.slice();
    for (let j = 0; j < body_h; j++) {
      const src = design.rows[HEAD + Math.min(design.rows.length - HEAD - 1, Math.floor(j / step))];
      let r = "";
      for (let i = 0; i < W; i++) r += src[Math.min(src.length - 1, Math.floor(i / step))];
      rows.push(r);
    }
    const legs_from = head.length + Math.round((design.legs_from - HEAD) * step);
    out[step] = bake_tom({ ...design, rows, legs_from });
  }
  return out;
}
function tom_step_for(scale) {   // the nearest fixed size
  return TOM_STEPS.reduce((best, s) => Math.abs(s - scale) < Math.abs(best - scale) ? s : best, 1);
}

// His lantern, with a flickering glow, held in his hand (on the viewer's right)
function draw_tom_lantern(g, x, y, t, s) {
  const r = Math.round((6 + Math.sin(t * 13) * 1.2) * s);
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (i * i + j * j > r * r || (i + j) & 1) continue;
    rect(g, Math.round(x + i), Math.round(y + j), 1, 1, PAPER);
  }
  rect(g, Math.round(x - 1.5 * s), Math.round(y - 2 * s), Math.max(2, Math.round(3 * s)), Math.max(3, Math.round(4 * s)), INK);
  rect(g, Math.round(x - 0.5 * s), Math.round(y - 1 * s), Math.max(1, Math.round(s)), Math.max(1, Math.round(2 * s)), PAPER);
}
