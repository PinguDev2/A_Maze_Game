// World's End - how the player is shown on the map (drafts to choose from).
//
// Each draft draws the player at map position (x, y), the centre of the place
// they're at (or between places while travelling). t = time in seconds,
// walking = true while travelling. Everything is 1-bit: ink on paper.

const PLAYER_ICON_DRAFTS = {
  A: {
    name: "Lantern",
    // a small lantern hanging above the place, its light flickering around it
    draw(g, x, y, t, walking) {
      const cx = Math.round(x), top = Math.round(y) - 14 + (walking ? Math.round(Math.sin(t * 10)) : 0);
      const flicker = Math.sin(t * 7) + Math.sin(t * 13) > 0.3;
      // glow: a faint dotted halo
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const r = flicker ? 6 : 5;
        rect(g, cx + Math.round(Math.cos(ang) * r), top + 5 + Math.round(Math.sin(ang) * r), 1, 1, INK);
      }
      rect(g, cx - 2, top - 1, 5, 9, PAPER);            // clear space behind it
      rect(g, cx - 1, top, 3, 1, INK);                  // handle
      rect(g, cx - 2, top + 2, 5, 1, INK);              // cap
      outline(g, cx - 2, top + 3, 5, 4, INK);           // glass
      rect(g, cx, top + 4, 1, flicker ? 2 : 1, INK);    // flame
      rect(g, cx - 2, top + 7, 5, 1, INK);              // base
    },
  },
  B: {
    name: "Traveller",
    // a tiny figure with a pack and a walking stick; legs move while travelling
    draw(g, x, y, t, walking) {
      const cx = Math.round(x), feet = Math.round(y) - 5;
      const step = walking ? Math.floor(t * 6) % 2 : 0;
      const bob = walking ? step : 0;
      rect(g, cx - 3, feet - 10, 8, 11, PAPER);          // clear space behind
      rect(g, cx, feet - 9 + bob, 2, 2, INK);            // head
      rect(g, cx, feet - 6 + bob, 2, 4, INK);            // body
      rect(g, cx - 2, feet - 6 + bob, 2, 3, INK);        // pack on the back
      rect(g, cx + (step ? 1 : 0), feet - 2, 1, 2, INK); // legs
      rect(g, cx + (step ? 0 : 1), feet - 2, 1, 2, INK);
      rect(g, cx + 3, feet - 7 + bob, 1, 7 - bob, INK);  // walking stick
    },
  },
  C: {
    name: "Footprints",
    // a bobbing arrow above the place, with fresh footprints trailing behind
    draw(g, x, y, t, walking, from) {
      const cx = Math.round(x), cy = Math.round(y);
      if (from) {
        // prints along the road just walked, fading further back
        const dx = from.x - x, dy = from.y - y;
        const len = Math.hypot(dx, dy);
        if (len > 1) {
          const ux = dx / len, uy = dy / len;
          for (let i = 0, d = 7; d < Math.min(len, 30); i++, d += 4) {
            if (i > 3 && i % 2) continue;                // fewer prints further back
            const side = i % 2 ? 1 : -1;
            const px = Math.round(x + ux * d - uy * side * 1.5);
            const py = Math.round(y + uy * d + ux * side * 1.5);
            rect(g, px, py, 2, 1, INK);
          }
        }
      }
      // an arrow with a long, round-topped body, pointing down at the place
      const bob = Math.round(Math.sin(t * 4) + 1);        // 0-2 pixels, bobbing down towards the place
      const head = cy - 9 + bob;                          // top row of the arrowhead
      // the arrow's pixels: rounded top, body, then the arrowhead narrowing to a tip
      const px = [[0, -5]];
      for (let y = -4; y < 0; y++) for (let x = -1; x <= 1; x++) px.push([x, y]);
      for (let r = 0; r < 4; r++) for (let x = -3 + r; x <= 3 - r; x++) px.push([x, r]);
      // a thin paper outline so it reads over roads, but never below the arrow's
      // tip, so it can't cover the place it's pointing at
      const on = new Set(px.map(([x, y]) => x + "," + y));
      for (const [x, y] of px) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
          const nx = x + dx, ny = y + dy;
          if (ny <= 2 && !on.has(nx + "," + ny)) rect(g, cx + nx, head + ny, 1, 1, PAPER);
        }
      }
      for (const [x, y] of px) rect(g, cx + x, head + y, 1, 1, INK);
    },
    wants_from: true,
  },
  D: {
    name: "Compass mark",
    // a small compass star on the place, with a ring that pulses outwards
    draw(g, x, y, t) {
      const cx = Math.round(x), cy = Math.round(y);
      const r = 5 + ((t * 4) % 5);
      for (let a = 0; a < 16; a++) {
        if (a % 2) continue;                              // a dotted ring
        const ang = (a / 16) * Math.PI * 2 + t * 0.5;
        rect(g, cx + Math.round(Math.cos(ang) * r), cy + Math.round(Math.sin(ang) * r), 1, 1, INK);
      }
      rect(g, cx - 3, cy - 3, 7, 7, PAPER);
      rect(g, cx, cy - 4, 1, 9, INK);                     // north-south
      rect(g, cx - 4, cy, 9, 1, INK);                     // west-east
      rect(g, cx - 1, cy - 1, 3, 3, INK);                 // centre
      rect(g, cx, cy, 1, 1, PAPER);
      rect(g, cx, cy - 6, 1, 1, INK);                     // north tip
    },
  },
};

const PLAYER_ICON_KEY = "worlds_end_player_icon";
let player_icon = "C";
try { player_icon = localStorage.getItem(PLAYER_ICON_KEY) || "C"; } catch (e) { /* storage blocked */ }
if (!PLAYER_ICON_DRAFTS[player_icon]) player_icon = "C";

function set_player_icon(key) {
  if (!PLAYER_ICON_DRAFTS[key]) return;
  player_icon = key;
  try { localStorage.setItem(PLAYER_ICON_KEY, key); } catch (e) { /* storage blocked */ }
}

function draw_player_icon(g, x, y, t, walking, from) {
  PLAYER_ICON_DRAFTS[player_icon].draw(g, x, y, t, walking, from);
}
