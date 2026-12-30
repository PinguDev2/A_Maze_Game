// Scenes shown in the bottom half of the screen, drawn in 1-bit pixel art.
// Scene canvas is SCENE_W x SCENE_H pixels: ink background, paper lines,
// like chalk on a dark board.

const SCENE_W = 256;
const SCENE_H = 128;
const FLOOR_Y = 96;

// ---------- The cabin bedroom (the first scene) ----------

// Static parts of the room, drawn once into an offscreen canvas
function draw_cabin_room(ctx) {
  rect(ctx, 0, 0, SCENE_W, SCENE_H, INK);

  // ceiling beam
  dither(ctx, 0, 0, SCENE_W, 6, 1, PAPER);
  rect(ctx, 0, 6, SCENE_W, 1, PAPER);

  // log wall: horizontal planks with knots and grain
  const random = make_random(11);
  for (let y = 16; y < FLOOR_Y; y += 10) {
    rect(ctx, 0, y, SCENE_W, 1, PAPER);
    for (let i = 0; i < 22; i++) {
      const gx = Math.floor(random() * SCENE_W), gy = y - 2 - Math.floor(random() * 6);
      rect(ctx, gx, gy, 3 + Math.floor(random() * 8), 1, dither_pattern(ctx, 2, PAPER));
    }
  }

  // corner posts
  [40, 114].forEach((x) => {
    rect(ctx, x, 7, 5, FLOOR_Y - 7, INK);
    outline(ctx, x, 7, 5, FLOOR_Y - 7, PAPER);
    dither(ctx, x + 1, 8, 3, FLOOR_Y - 9, 1, PAPER);
  });

  // floorboards
  rect(ctx, 0, FLOOR_Y, SCENE_W, 1, PAPER);
  dither(ctx, 0, FLOOR_Y + 1, SCENE_W, SCENE_H - FLOOR_Y - 1, 1, PAPER);
  for (let row = 0; row < 4; row++) {
    const y = FLOOR_Y + 8 + row * 8;
    rect(ctx, 0, y, SCENE_W, 1, PAPER);
    for (let x = (row % 2) * 24; x < SCENE_W; x += 48) rect(ctx, x, y - 7, 1, 7, PAPER);
  }

  // door (left)
  rect(ctx, 8, 34, 28, FLOOR_Y - 34, INK);
  outline(ctx, 8, 34, 28, FLOOR_Y - 34, PAPER);
  outline(ctx, 7, 33, 30, FLOOR_Y - 33, PAPER);
  for (let x = 15; x < 36; x += 7) rect(ctx, x, 35, 1, FLOOR_Y - 36, dither_pattern(ctx, 2, PAPER));
  rect(ctx, 9, 48, 26, 2, PAPER);
  rect(ctx, 9, 78, 26, 2, PAPER);
  rect(ctx, 30, 62, 3, 3, PAPER);

  // window, with the bright day outside and low hills
  const wx = 72, wy = 24, ww = 36, wh = 34;
  rect(ctx, wx, wy, ww, wh, PAPER);
  line(ctx, wx, wy + 24, wx + 12, wy + 18, INK);
  line(ctx, wx + 12, wy + 18, wx + 24, wy + 22, INK);
  line(ctx, wx + 24, wy + 22, wx + ww, wy + 16, INK);
  dither(ctx, wx, wy + 25, ww, wh - 25, 1, INK);
  outline(ctx, wx - 2, wy - 2, ww + 4, wh + 4, PAPER);
  rect(ctx, wx + ww / 2 - 1, wy, 2, wh, INK);
  rect(ctx, wx, wy + wh / 2 - 1, ww, 2, INK);
  rect(ctx, wx - 4, wy + wh + 2, ww + 8, 3, PAPER);

  // table
  rect(ctx, 122, 72, 50, 3, PAPER);
  rect(ctx, 125, 75, 3, FLOOR_Y - 75, PAPER);
  rect(ctx, 166, 75, 3, FLOOR_Y - 75, PAPER);
  dither(ctx, 128, 75, 38, 2, 2, PAPER);

  // bed (right)
  rect(ctx, 249, 56, 4, FLOOR_Y - 56, PAPER);
  rect(ctx, 202, 70, 3, FLOOR_Y - 70, PAPER);
  rect(ctx, 202, 80, 50, 2, PAPER);
  rect(ctx, 204, 82, 45, 10, INK);
  dither(ctx, 204, 82, 45, 10, 2, PAPER);
  outline(ctx, 204, 82, 45, 10, PAPER);
  for (let x = 212; x < 249; x += 9) rect(ctx, x, 82, 1, 10, PAPER);
  rect(ctx, 202, 92, 50, 2, PAPER);

  // coat hook
  rect(ctx, 183, 28, 3, 2, PAPER);
}

// Things in the room you can click. Removable ones are picked up; what the
// journal says about them comes from items.js.
const HOME_OBJECTS = [
  {
    id: "axe", name: "Axe", box: [45, 32, 24, 47], removable: true, item: "axe",
    draw(ctx) {
      // hanging upright from a peg on the wall beside the door, head at the top.
      // A felling axe: a flared, curved blade on the left, a short poll on the
      // right, and a long ash handle that swells into a knob at the bottom.
      const shape = [
        [53, 36, 5, 1], [51, 37, 7, 1], [49, 38, 9, 10], [51, 48, 7, 1], [53, 49, 5, 1],   // blade
        [58, 39, 6, 7],                                                                    // cheek and poll
        [59, 46, 3, 26], [60, 72, 3, 3], [59, 75, 4, 2],                                   // handle and knob
      ];
      for (const [x, y, w, h] of shape) rect(ctx, x - 1, y - 1, w + 2, h + 2, INK);     // dark edge
      for (const [x, y, w, h] of shape) rect(ctx, x, y, w, h, PAPER);
      rect(ctx, 48, 40, 1, 6, PAPER);                 // the curve of the cutting edge
      dither(ctx, 52, 39, 5, 8, 1, INK);              // worn steel
      rect(ctx, 50, 39, 1, 8, PAPER);                 // sharpened bevel
      rect(ctx, 57, 38, 1, 11, INK);                  // where blade meets cheek
      rect(ctx, 61, 41, 2, 2, INK);                   // the peg, through the eye
      rect(ctx, 62, 40, 1, 1, PAPER);
      rect(ctx, 60, 50, 1, 20, INK);                  // shading down the handle
      rect(ctx, 59, 60, 3, 1, INK);                   // a leather grip wrap
      rect(ctx, 59, 63, 3, 1, INK);
    },
  },
  {
    id: "map", name: "Map", box: [208, 24, 34, 26], removable: true, item: "map",
    draw(ctx) {
      // a map pinned to the wall above the bed
      rect(ctx, 208, 25, 34, 24, INK);
      rect(ctx, 210, 27, 30, 20, PAPER);
      rect(ctx, 220, 27, 1, 20, INK); rect(ctx, 230, 27, 1, 20, INK);   // folds
      line(ctx, 212, 43, 218, 36, INK); line(ctx, 218, 36, 225, 40, INK); line(ctx, 225, 40, 236, 31, INK);
      rect(ctx, 234, 30, 3, 3, INK);
      dither(ctx, 211, 28, 7, 5, 1, INK);
      rect(ctx, 224, 26, 2, 2, PAPER);              // pin
    },
  },
  {
    id: "backpack", name: "Backpack", box: [134, 78, 25, 18], removable: true, item: "backpack",
    draw(ctx) {
      // slumped on the floor under the table
      rect(ctx, 136, 82, 21, 14, INK);
      outline(ctx, 136, 82, 21, 14, PAPER);
      dither(ctx, 137, 83, 19, 12, 1, PAPER);
      rect(ctx, 135, 80, 23, 6, PAPER);           // flap
      rect(ctx, 145, 84, 3, 3, INK);              // buckle
      rect(ctx, 146, 85, 1, 1, PAPER);
      rect(ctx, 139, 86, 2, 9, PAPER);            // straps
      rect(ctx, 152, 86, 2, 9, PAPER);
      line(ctx, 140, 80, 146, 78, PAPER);         // handle loop
      line(ctx, 146, 78, 152, 80, PAPER);
    },
  },
  {
    id: "door", name: "Door", box: [7, 33, 30, 63], removable: false,
    travel: "left", arrow_at: [22, 62],   // leads outside: hovering shows a travel arrow
    text: "The road west is waiting. When you are ready, choose a road on the map above.",
  },
  {
    id: "lantern", name: "Oil lantern", box: [124, 56, 11, 16], removable: true, item: "lantern",
    draw(ctx, t) {
      rect(ctx, 128, 57, 3, 2, PAPER);
      outline(ctx, 125, 59, 9, 12, PAPER);
      const flicker = Math.sin(t * 9) > 0 ? 1 : 0;
      dither(ctx, 126, 61, 7, 8, 2 + flicker, PAPER);
      rect(ctx, 124, 70, 11, 2, PAPER);
    },
  },
  {
    id: "canteen", name: "Water canteen", box: [70, 82, 16, 14], removable: true, item: "canteen",
    draw(ctx) {
      // standing on the floor beside the chest, strap slumped against it
      const x = 73, y = 95;   // left edge of the tin, and the floor it stands on
      line(ctx, x, y - 8, x - 2, y - 11, PAPER);            // strap hanging loose
      line(ctx, x + 9, y - 8, x + 11, y - 1, PAPER);
      rect(ctx, x + 4, y - 12, 2, 2, PAPER);                 // cork
      rect(ctx, x + 3, y - 10, 4, 1, PAPER);
      rect(ctx, x + 2, y - 9, 6, 1, PAPER);                  // round tin body
      rect(ctx, x + 1, y - 8, 8, 1, PAPER);
      rect(ctx, x, y - 7, 10, 7, PAPER);
      dither(ctx, x + 1, y - 7, 8, 6, 2, INK);
      rect(ctx, x, y - 4, 10, 1, INK);                       // seam
      rect(ctx, x + 1, y, 8, 1, PAPER);                      // flat base resting on the floor
    },
  },
  {
    id: "bread", name: "Loaf of bread", box: [153, 64, 15, 8], removable: true, item: "bread",
    draw(ctx) {
      rect(ctx, 156, 65, 9, 1, PAPER);
      rect(ctx, 154, 66, 13, 6, PAPER);
      dither(ctx, 155, 67, 11, 4, 1, INK);
      line(ctx, 158, 66, 160, 68, INK);
      line(ctx, 162, 66, 164, 68, INK);
    },
  },
  {
    id: "portrait", name: "Photograph", box: [134, 26, 20, 24], removable: true, item: "portrait",
    draw(ctx) {
      rect(ctx, 135, 27, 18, 22, INK);
      outline(ctx, 134, 26, 20, 24, PAPER);
      outline(ctx, 136, 28, 16, 20, PAPER);
      dither(ctx, 137, 29, 14, 18, 1, PAPER);
      rect(ctx, 140, 33, 3, 3, PAPER);                 // me
      rect(ctx, 139, 37, 5, 7, PAPER);
      rect(ctx, 145, 39, 5, 3, PAPER);                 // Sammie, sitting beside me
      rect(ctx, 148, 37, 3, 3, PAPER);
      rect(ctx, 150, 38, 1, 1, PAPER);
      rect(ctx, 145, 42, 1, 2, PAPER); rect(ctx, 149, 42, 1, 2, PAPER);
      rect(ctx, 144, 39, 1, 2, PAPER);
    },
  },
  {
    id: "coat", name: "My coat", box: [176, 29, 17, 34], removable: true, item: "coat",
    draw(ctx) {
      rect(ctx, 181, 30, 7, 4, PAPER);
      rect(ctx, 178, 34, 13, 28, PAPER);
      dither(ctx, 179, 35, 11, 26, 2, INK);
      rect(ctx, 184, 34, 1, 28, INK);
      rect(ctx, 176, 36, 3, 18, PAPER);
      rect(ctx, 190, 36, 3, 18, PAPER);
    },
  },
  {
    id: "boots", name: "My boots", box: [180, 86, 16, 10], removable: true, item: "boots",
    draw(ctx) {
      [181, 189].forEach((x) => {
        rect(ctx, x, 87, 4, 7, PAPER);
        rect(ctx, x, 93, 7, 3, PAPER);
        dither(ctx, x + 1, 88, 2, 5, 2, INK);
      });
    },
  },
  {
    id: "chest", name: "Old chest", box: [48, 80, 22, 16], removable: false,
    text: "",
    draw(ctx, t, state) {
      rect(ctx, 49, 84, 20, 12, INK);
      outline(ctx, 49, 84, 20, 12, PAPER);
      rect(ctx, 48, 81, 22, 4, PAPER);
      rect(ctx, 58, 86, 2, 3, PAPER);
      if (state.chest_open) dither(ctx, 50, 85, 18, 3, 2, PAPER);
    },
  },
  {
    id: "bed", name: "Bed", box: [202, 56, 52, 40], removable: false,
    text: "",
    draw(ctx) {
      rect(ctx, 238, 76, 11, 5, PAPER);
      dither(ctx, 239, 77, 9, 3, 1, INK);
    },
  },
];

// Clicking a fixed object can still give the player something, once.
// used_up: true means there's nothing more to get from it (plays the "nothing more here" sound)
function use_fixed_object(obj, state) {
  if (obj.id === "chest") {
    if (!state.chest_open) {
      state.chest_open = true;
      return { text: "The lid creaks open. Under old blankets lies my old hunting knife, its blade wrapped in oilcloth.", item: "knife" };
    }
    return { text: "Only blankets and moth-eaten letters left.", used_up: true };
  }
  if (obj.id === "bed") {
    if (!state.found_coins) {
      state.found_coins = true;
      return { text: "Under my pillow: my coin purse. Enough for a toll, perhaps a passage.", item: "coins" };
    }
    return { text: "The bed is still warm. I'm afraid of what may happen if I went back to sleep.", used_up: true };
  }
  return { text: obj.text };
}

// ---------- Scenes for places on the road ----------

function draw_pine(ctx, x, base, h, color) {
  for (let i = 0; i < h; i++) {
    const w = Math.max(1, Math.floor((i / h) * h * 0.45));
    rect(ctx, x - w, base - h + i, w * 2 + 1, 1, color);
  }
  rect(ctx, x, base, 1, 3, color);
}

function draw_house(ctx, x, base, w, h, color) {
  outline(ctx, x, base - h, w, h, color);
  for (let i = 0; i <= w / 2 + 1; i++) rect(ctx, x - 1 + i, base - h - i, w + 2 - i * 2, 1, color);
  rect(ctx, x + Math.floor(w / 2) - 1, base - 5, 3, 5, color);
}

// One landscape drawer, dressed differently by the kind of place
function draw_place(ctx, node, t) {
  const random = make_random(node.id.length * 97 + node.x);
  const horizon = 80;
  rect(ctx, 0, 0, SCENE_W, SCENE_H, INK);

  // sky with a few stars
  for (let i = 0; i < 40; i++) rect(ctx, random() * SCENE_W, random() * 60, 1, 1, PAPER);
  if (node.kind !== "paradise") dither(ctx, 0, 0, SCENE_W, 10, 1, PAPER);

  // distant hills and the ground
  for (let x = 0; x < SCENE_W; x++) {
    const hy = horizon - 6 - Math.round(Math.sin(x * 0.04 + node.x) * 4 + Math.sin(x * 0.11) * 2);
    rect(ctx, x, hy, 1, 1, PAPER);
  }
  rect(ctx, 0, horizon, SCENE_W, 1, PAPER);
  dither(ctx, 0, horizon + 1, SCENE_W, SCENE_H - horizon, 1, PAPER);

  const kind = node.kind;
  if (kind === "forest") {
    for (let i = 0; i < 14; i++) draw_pine(ctx, 10 + random() * 236, horizon + 4 + random() * 20, 18 + random() * 22, PAPER);
  }
  if (kind === "village") {
    [30, 70, 150, 200].forEach((x, i) => draw_house(ctx, x, horizon + 2 + (i % 2) * 6, 22, 14, PAPER));
    rect(ctx, 112, horizon + 4, 14, 8, PAPER);
    outline(ctx, 110, horizon - 6, 18, 10, PAPER);
  }
  if (kind === "church") {
    draw_house(ctx, 100, horizon + 4, 40, 22, PAPER);
    rect(ctx, 114, horizon - 46, 12, 20, INK);
    outline(ctx, 114, horizon - 46, 12, 20, PAPER);
    line(ctx, 114, horizon - 46, 120, horizon - 62, PAPER);
    line(ctx, 126, horizon - 46, 120, horizon - 62, PAPER);
    rect(ctx, 119, horizon - 70, 3, 8, PAPER);
    rect(ctx, 117, horizon - 67, 7, 2, PAPER);
    const swing = Math.round(Math.sin(t * 3) * 2);
    rect(ctx, 118 + swing, horizon - 42, 4, 4, PAPER);
  }
  if (kind === "road" || kind === "ruins") {
    line(ctx, 128, horizon, 60, SCENE_H, PAPER);
    line(ctx, 128, horizon, 196, SCENE_H, PAPER);
    for (let i = 0; i < 6; i++) rect(ctx, 20 + random() * 216, horizon + 8 + random() * 30, 3 + random() * 6, 2, PAPER);
  }
  if (kind === "ruins") {
    rect(ctx, 40, horizon - 30, 8, 34, PAPER);
    dither(ctx, 41, horizon - 29, 6, 32, 2, INK);
    outline(ctx, 170, horizon - 12, 30, 16, PAPER);
    line(ctx, 170, horizon - 12, 186, horizon - 22, PAPER);
  }
  if (kind === "coast" || kind === "harbour" || kind === "paradise") {
    rect(ctx, 0, horizon + 1, SCENE_W, SCENE_H - horizon, INK);
    for (let y = horizon + 4; y < SCENE_H; y += 6) {
      const shift = Math.round(t * 6 + y) % 16;
      for (let x = -16 + shift; x < SCENE_W; x += 16) rect(ctx, x, y, 6, 1, PAPER);
    }
  }
  if (kind === "harbour") {
    // the last ship, the Merrow
    const bob = Math.round(Math.sin(t * 1.5) * 1);
    rect(ctx, 120, horizon - 2 + bob, 70, 8, PAPER);
    rect(ctx, 126, horizon + 6 + bob, 58, 3, PAPER);
    rect(ctx, 150, horizon - 52 + bob, 2, 50, PAPER);
    for (let i = 0; i < 18; i++) rect(ctx, 152, horizon - 50 + i * 2 + bob, 20 - i, 2, dither_pattern(ctx, 2, PAPER));
    rect(ctx, 0, horizon - 4, 100, 5, PAPER);
    for (let i = 0; i < 30; i++) rect(ctx, 4 + i * 3, horizon - 8 - (i % 3), 1, 4, PAPER);
  }
  if (kind === "paradise") {
    rect(ctx, 0, 0, SCENE_W, 10, INK);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      line(ctx, 128, horizon - 18, 128 + Math.cos(a) * 26, horizon - 18 + Math.sin(a) * 26, PAPER, [1, 2]);
    }
    for (let y = -10; y <= 10; y++) {
      const w = Math.floor(Math.sqrt(100 - y * y));
      rect(ctx, 128 - w, horizon - 18 + y, w * 2, 1, PAPER);
    }
    rect(ctx, 100, horizon - 3, 56, 4, PAPER);
    draw_pine(ctx, 116, horizon - 3, 10, PAPER);
    draw_pine(ctx, 140, horizon - 3, 14, PAPER);
  }
}
