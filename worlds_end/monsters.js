// Dinosaur-like giants for World's End, drawn as 1-bit pixel sprites.
//
// Each species is drawn with ordinary canvas shapes into a small offscreen
// canvas, then "thresholded" to hard pixels (no soft edges). From that pixel
// mask we bake three versions per walk frame:
//   ink    - solid black silhouette
//   shade  - dithered (grey-looking) silhouette, for variety or distance
//   halo   - the silhouette grown by 1 pixel, in paper colour, drawn underneath
//            so neighbours stay separate instead of merging into one blob
//
// Sprites face left (west), feet at the bottom of the box. They are a little
// taller than the 64px map, so the top of the head is always cut off.

const WALK_FRAMES = 4;

// Each species: box size and a draw(g, frame) function using canvas shapes.
// frame 0..3 moves the legs for a simple walk cycle.
const SPECIES = {
  rex: {
    name: "Tyrant",
    w: 60, h: 76,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      // tail sweeping back to the right
      poly(g, [[38, 34], [60, 50], [59, 54], [36, 50]]);
      // body leaning forward
      ellipse(g, 30, 40, 14, 17, -0.5);
      // thighs and legs
      ellipse(g, 32, 50, 8, 10, 0);
      poly(g, [[28 + step, 56], [36 + step, 56], [35 + step, 74], [27 + step, 74]]);
      poly(g, [[22 + step, 72], [36 + step, 72], [36 + step, 76], [20 + step, 76]]);
      poly(g, [[34 - step, 58], [40 - step, 58], [41 - step, 74], [35 - step, 74]]);
      poly(g, [[34 - step, 72], [46 - step, 72], [46 - step, 76], [33 - step, 76]]);
      // neck and big head (the top of the head is off the map)
      poly(g, [[18, 30], [30, 26], [26, 12], [14, 14]]);
      poly(g, [[2, 2], [26, 0], [27, 12], [4, 14]]);
      poly(g, [[3, 14], [20, 14], [18, 18], [5, 17]]);   // lower jaw
      // tiny arms
      line_shape(g, 20, 36, 13, 39, 2);
      line_shape(g, 13, 39, 12, 42, 1.5);
    },
  },

  longneck: {
    name: "Longneck",
    w: 64, h: 76,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      // heavy body low down, tail out to the right
      ellipse(g, 36, 56, 19, 11, 0);
      poly(g, [[50, 52], [64, 58], [64, 61], [48, 60]]);
      // four pillar legs
      [[22, step], [30, -step], [42, -step], [50, step]].forEach(([x, s]) => {
        poly(g, [[x - 3 + s, 60], [x + 3 + s, 60], [x + 3 + s, 76], [x - 3 + s, 76]]);
      });
      // neck rising straight off the top of the map; the head is never seen
      poly(g, [[16, 54], [28, 50], [20, -4], [10, -4]]);
    },
  },

  kaiju: {
    name: "Kaiju",
    w: 58, h: 76,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      // tail dragging on the ground behind
      poly(g, [[34, 56], [58, 70], [57, 74], [30, 66]]);
      // tall upright body
      ellipse(g, 28, 42, 13, 24, 0.12);
      // back plates
      for (let i = 0; i < 6; i++) {
        const y = 22 + i * 8, x = 38 + i * 1.5;
        poly(g, [[x, y], [x + 7, y + 3], [x, y + 6]]);
      }
      // legs
      poly(g, [[20 + step, 58], [30 + step, 58], [30 + step, 76], [18 + step, 76]]);
      poly(g, [[30 - step, 58], [38 - step, 58], [39 - step, 76], [30 - step, 76]]);
      // arms forward with claws
      line_shape(g, 18, 34, 8, 42, 3);
      line_shape(g, 8, 42, 4, 44, 1.5);
      line_shape(g, 8, 42, 5, 47, 1.5);
      // head, mostly off the top
      poly(g, [[14, -2], [32, -2], [30, 18], [16, 20]]);
      poly(g, [[8, 10], [18, 8], [18, 16], [9, 16]]);
    },
  },

  spino: {
    name: "Sailback",
    w: 66, h: 76,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      // long tail
      poly(g, [[44, 40], [66, 48], [66, 51], [42, 48]]);
      // body, horizontal and heavy
      ellipse(g, 34, 42, 16, 11, -0.15);
      // tall sail along the back
      poly(g, [[22, 34], [26, 4], [36, 0], [46, 10], [48, 38]]);
      // legs
      poly(g, [[30 + step, 48], [37 + step, 48], [36 + step, 76], [29 + step, 76]]);
      poly(g, [[26 + step, 73], [37 + step, 73], [37 + step, 76], [24 + step, 76]]);
      poly(g, [[38 - step, 48], [44 - step, 48], [44 - step, 76], [38 - step, 76]]);
      poly(g, [[37 - step, 73], [48 - step, 73], [48 - step, 76], [36 - step, 76]]);
      // long crocodile snout, rising so the head tip leaves the map
      poly(g, [[20, 38], [26, 30], [14, 6], [8, 8]]);
      poly(g, [[0, 2], [14, 2], [15, 10], [2, 9]]);
      // short arms
      line_shape(g, 22, 44, 16, 50, 2);
    },
    // white rib lines through the sail, so the shape reads from inside
    detail(g) {
      for (let i = 0; i < 5; i++) line_shape(g, 27 + i * 4, 6 + i, 27 + i * 4, 33, 1);
    },
  },

  kaiju_hunch: {
    name: "Hunched kaiju",
    w: 60, h: 74,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      // thick tail curling along the ground
      poly(g, [[36, 54], [60, 66], [59, 71], [32, 66]]);
      // heavy hunched body leaning forward
      ellipse(g, 30, 44, 17, 21, -0.35);
      // spiky ridge along the hunch
      for (let i = 0; i < 7; i++) {
        const x = 30 + i * 3.4, y = 20 + i * 5.5;
        poly(g, [[x, y], [x + 6, y - 2], [x + 3, y + 5]]);
      }
      // stumpy legs
      poly(g, [[22 + step, 58], [32 + step, 58], [33 + step, 74], [20 + step, 74]]);
      poly(g, [[33 - step, 60], [42 - step, 60], [43 - step, 74], [33 - step, 74]]);
      // long arms nearly dragging
      line_shape(g, 18, 40, 9, 56, 4);
      line_shape(g, 9, 56, 5, 60, 1.5);
      line_shape(g, 9, 56, 8, 62, 1.5);
      // low thick neck and head pushing forward; brow goes off the map
      poly(g, [[8, -2], [26, -2], [28, 20], [12, 22]]);
      poly(g, [[3, 12], [14, 10], [15, 20], [5, 19]]);
    },
  },

  kaiju_horned: {
    name: "Horned kaiju",
    w: 56, h: 78,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      poly(g, [[32, 58], [56, 70], [55, 74], [29, 67]]);
      // narrow, tall body
      ellipse(g, 27, 44, 11, 24, 0.08);
      // crest of three big plates
      [[34, 24], [36, 36], [37, 48]].forEach(([x, y]) => poly(g, [[x, y], [x + 10, y + 2], [x, y + 9]]));
      poly(g, [[19 + step, 60], [28 + step, 60], [28 + step, 78], [17 + step, 78]]);
      poly(g, [[28 - step, 60], [35 - step, 60], [36 - step, 78], [28 - step, 78]]);
      line_shape(g, 18, 36, 10, 46, 3);
      line_shape(g, 10, 46, 6, 49, 1.5);
      // head with swept-back horns, the tips leaving the map
      poly(g, [[14, 6], [30, 6], [29, 22], [15, 22]]);
      poly(g, [[9, 14], [18, 12], [18, 19], [10, 19]]);
      line_shape(g, 18, 8, 26, -4, 3);
      line_shape(g, 26, 8, 36, -2, 3);
    },
  },

  // ---------- Wild designs ----------

  crab: {
    name: "Crab titan",
    w: 64, h: 74,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      ellipse(g, 34, 52, 20, 12, 0);
      // eyes on stalks, off the top of the map
      line_shape(g, 28, 44, 22, -4, 2.5);
      line_shape(g, 38, 44, 40, -4, 2.5);
      // one huge raised claw, one smaller
      line_shape(g, 18, 48, 9, 30, 5);
      poly(g, [[4, 32], [16, 28], [13, 10], [5, 14]]);
      poly(g, [[3, 24], [0, 10], [7, 14]]);
      line_shape(g, 50, 46, 57, 34, 3.5);
      poly(g, [[53, 36], [63, 32], [64, 22], [58, 24]]);
      // eight jointed legs
      [18, 26, 42, 50].forEach((x, i) => {
        const s = i % 2 ? step : -step;
        const out = x < 34 ? -6 : 6;
        line_shape(g, x, 58, x + out, 63, 2.5);
        line_shape(g, x + out, 63, x + out * 1.4 + s, 74, 2);
      });
    },
  },

  mantis: {
    name: "Mantis beast",
    w: 56, h: 78,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      ellipse(g, 40, 50, 10, 17, 0.45);
      poly(g, [[22, 28], [31, 28], [33, 54], [24, 54]]);
      poly(g, [[16, 12], [30, 6], [29, -4], [17, -4]]);
      // raised scythe arms
      line_shape(g, 24, 32, 12, 18, 4);
      poly(g, [[12, 18], [4, 2], [1, 6], [8, 24]]);
      line_shape(g, 26, 38, 11, 32, 3);
      poly(g, [[11, 32], [0, 28], [2, 35]]);
      // stilt legs
      line_shape(g, 29, 52, 21, 64, 2); line_shape(g, 21, 64, 19 + step, 78, 2);
      line_shape(g, 34, 54, 43, 64, 2); line_shape(g, 43, 64, 45 - step, 78, 2);
      line_shape(g, 40, 60, 52, 67, 2); line_shape(g, 52, 67, 54 + step, 78, 2);
    },
  },

  behemoth: {
    name: "Tusked behemoth",
    w: 64, h: 72,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      ellipse(g, 38, 40, 22, 18, 0);
      ellipse(g, 44, 24, 12, 8, 0);
      [[22, step], [31, -step], [46, -step], [55, step]].forEach(([x, s]) => {
        poly(g, [[x - 4 + s, 50], [x + 4 + s, 50], [x + 4 + s, 72], [x - 4 + s, 72]]);
      });
      ellipse(g, 17, 30, 10, 10, 0);
      // trunk raised off the top of the map
      line_shape(g, 11, 26, 5, 10, 5);
      line_shape(g, 5, 10, 9, -4, 4);
      // curved tusks
      line_shape(g, 13, 38, 3, 35, 3);
      line_shape(g, 3, 35, 1, 27, 2);
      line_shape(g, 58, 34, 64, 44, 1.5);
    },
  },

  tripod: {
    name: "Stilt walker",
    w: 50, h: 80,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      // body hangs at the very top, mostly off the map
      poly(g, [[6, -4], [44, -4], [38, 14], [12, 14]]);
      for (let i = 0; i < 7; i++) {
        const x = 14 + i * 3.6;
        line_shape(g, x, 14, x + (i % 2 ? 2 : -2), 28 + (i % 3) * 7, 1.4);
      }
      // three impossibly long legs, with knee joints
      line_shape(g, 15, 12, 6, 42, 3.5); line_shape(g, 6, 42, 3 + step, 80, 2.6);
      line_shape(g, 25, 14, 27, 46, 3.5); line_shape(g, 27, 46, 24 - step, 80, 2.6);
      line_shape(g, 35, 12, 44, 40, 3.5); line_shape(g, 44, 40, 47 + step, 80, 2.6);
      ellipse(g, 6, 42, 2.6, 2.6, 0); ellipse(g, 27, 46, 2.6, 2.6, 0); ellipse(g, 44, 40, 2.6, 2.6, 0);
      // little feet
      [3 + step, 24 - step, 47 + step].forEach((x) => poly(g, [[x - 3, 78], [x + 3, 78], [x + 3, 80], [x - 3, 80]]));
    },
  },

  squidhead: {
    name: "Squid-headed giant",
    w: 56, h: 76,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      ellipse(g, 28, 46, 12, 19, 0.05);
      line_shape(g, 22, 60, 20 + step, 76, 7);
      line_shape(g, 34, 60, 36 - step, 76, 7);
      // bulbous head, off the top
      ellipse(g, 27, 2, 13, 14, 0);
      // tentacles hanging over the chest
      for (let i = 0; i < 6; i++) {
        const x = 17 + i * 4, len = 26 + (i % 3) * 7;
        line_shape(g, x, 12, x - 3 + (i % 2) * 4, len - 8, 2.2);
        line_shape(g, x - 3 + (i % 2) * 4, len - 8, x - 1 - (i % 2) * 3, len, 1.6);
      }
      line_shape(g, 18, 36, 7, 52, 3);
      line_shape(g, 38, 36, 46, 52, 3);
    },
  },

  antlered: {
    name: "Antlered stalker",
    w: 60, h: 78,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      ellipse(g, 36, 46, 18, 13, -0.05);
      [[24, step], [30, -step], [44, -step], [50, step]].forEach(([x, s]) => {
        line_shape(g, x, 54, x - 2 + s, 76, 4);
        poly(g, [[x - 5 + s, 74], [x + 2 + s, 74], [x + 2 + s, 78], [x - 5 + s, 78]]);
      });
      poly(g, [[18, 44], [27, 41], [23, 20], [14, 22]]);
      poly(g, [[5, 20], [22, 16], [22, 27], [7, 29]]);
      // huge branching antlers, off the top
      line_shape(g, 16, 18, 8, 2, 2.5); line_shape(g, 8, 2, 2, -6, 2); line_shape(g, 8, 2, 14, -6, 2);
      line_shape(g, 21, 16, 31, 0, 2.5); line_shape(g, 31, 0, 42, -6, 2); line_shape(g, 31, 0, 27, -6, 2);
      line_shape(g, 25, 8, 35, 6, 2);
      line_shape(g, 52, 42, 58, 48, 2);
    },
  },

  shellback: {
    name: "Shell colossus",
    w: 66, h: 72,
    draw(g, f) {
      const step = [0, 2, 0, -2][f];
      // domed spiky shell
      ellipse(g, 40, 50, 24, 18, 0);
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + 0.35 + i * 0.48;
        const x = 40 + Math.cos(a) * 22, y = 50 + Math.sin(a) * 16;
        poly(g, [[x - 3, y + 2], [x + Math.cos(a) * 8, y + Math.sin(a) * 8], [x + 3, y + 2]]);
      }
      [[22, step], [32, -step], [48, -step], [58, step]].forEach(([x, s]) => {
        poly(g, [[x - 5 + s, 60], [x + 5 + s, 60], [x + 5 + s, 72], [x - 5 + s, 72]]);
      });
      // long neck rising off the map
      line_shape(g, 20, 48, 12, 24, 7);
      line_shape(g, 12, 24, 10, -4, 6);
      line_shape(g, 62, 54, 66, 62, 2);
    },
  },

  wraith: {
    name: "Hooded wraith",
    w: 54, h: 78,
    draw(g, f) {
      const sway = [0, 1, 0, -1][f];
      // tail behind
      poly(g, [[36, 60], [54, 72], [51, 75], [33, 69]]);
      // long ragged robe-body
      poly(g, [[14, 10], [34, 6], [44, 74], [40, 70], [36, 78], [30, 72], [24, 78], [19, 71], [12, 78], [8, 72]]);
      // hood, off the top; no face is ever seen
      poly(g, [[11, 16], [37, 11], [35, -6], [13, -6]]);
      // long thin arms with hooked claws
      line_shape(g, 16, 24, 2 + sway, 52, 3);
      line_shape(g, 2 + sway, 52, -1, 60, 1.5);
      line_shape(g, 2 + sway, 52, 3, 62, 1.5);
      line_shape(g, 2 + sway, 52, 7, 60, 1.5);
    },
  },

  spider: {
    name: "Spider giant",
    w: 66, h: 72,
    draw(g, f) {
      const step = [0, 3, 0, -3][f];
      ellipse(g, 46, 14, 16, 16, 0.2);     // abdomen, top cut off
      ellipse(g, 28, 30, 11, 9, 0);        // body
      ellipse(g, 17, 32, 6, 5, 0);         // head
      // eight legs: up to a high knee, then down to the ground
      [[-26, 0], [-16, 1], [-6, 0], [4, 1], [14, 0], [22, 1], [30, 0], [36, 1]].forEach(([dx, odd], i) => {
        const kx = 28 + dx * 0.8, ky = 8 + (i % 3) * 3;
        const fx = 28 + dx * 1.15 + (odd ? step : -step);
        line_shape(g, 28, 30, kx, ky, 2);
        line_shape(g, kx, ky, fx, 72, 1.6);
      });
    },
  },
};

// ---------- Shape helpers (smooth shapes, thresholded to pixels later) ----------

function poly(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

function ellipse(g, x, y, rx, ry, rotation) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  g.fill();
}

function line_shape(g, x0, y0, x1, y1, width) {
  // keep lines at least about one pixel wide when a giant is baked small
  g.lineWidth = Math.max(width, 1.3 / g.getTransform().a);
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

// ---------- Baking sprites ----------

function make_canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

// Draws with smooth shapes, then keeps only pixels that are more than half covered
function to_mask(w, h, draw, scale = 1) {
  const c = make_canvas(w, h);
  const g = c.getContext("2d");
  g.fillStyle = g.strokeStyle = "#000";
  g.scale(scale, scale);
  draw(g);
  const data = g.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = data[i * 4 + 3] > 128 ? 1 : 0;
  return mask;
}

function paint_mask(mask, w, h, pad, fill) {
  const c = make_canvas(w + pad * 2, h + pad * 2);
  const g = c.getContext("2d");
  g.fillStyle = fill;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    g.fillRect(x, y, 1 + pad * 2, 1 + pad * 2);
  }
  return c;
}

// scale < 1 bakes a smaller giant (for mixed crowds)
function bake_species(id, scale = 1) {
  const base = SPECIES[id];
  const sp = { ...base, w: Math.ceil(base.w * scale), h: Math.ceil(base.h * scale) };
  const frames = [];
  for (let f = 0; f < WALK_FRAMES; f++) {
    const body = to_mask(sp.w, sp.h, (g) => base.draw(g, f), scale);
    const detail = base.detail ? to_mask(sp.w, sp.h, (g) => base.detail(g), scale) : null;

    const ink = paint_mask(body, sp.w, sp.h, 0, INK);
    const halo = paint_mask(body, sp.w, sp.h, 1, PAPER);
    const shade = paint_mask(body, sp.w, sp.h, 0, INK);
    // dithered version: keep the silhouette, punch out every other pixel
    const sg = shade.getContext("2d");
    sg.globalCompositeOperation = "destination-in";
    sg.fillStyle = dither_pattern(sg, 2, INK);
    sg.fillRect(0, 0, sp.w, sp.h);
    if (detail) {
      [ink, shade].forEach((c) => {
        const dg = c.getContext("2d");
        dg.globalCompositeOperation = "source-atop";
        dg.drawImage(paint_mask(detail, sp.w, sp.h, 0, PAPER), 0, 0);
      });
    }
    frames.push({ ink, halo, shade });
  }
  return { ...sp, frames };
}

// Draws one giant: `look` = "ink" | "shade", `halo` = draw the paper outline first
function draw_monster(g, baked, x, feet_y, frame, look, halo) {
  const fr = baked.frames[frame % WALK_FRAMES];
  const top = Math.round(feet_y - baked.h);
  const left = Math.round(x);
  if (halo) g.drawImage(fr.halo, left - 1, top - 1);
  g.drawImage(look === "shade" ? fr.shade : fr.ink, left, top);
}
