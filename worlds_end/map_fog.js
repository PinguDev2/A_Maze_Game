// World's End - fog of war over the map.
//
// Everything behind the player (east, to the right) is clear, and so are the
// next two columns of places in front. Past that, a black mist covers the map,
// getting thicker the further west it goes. Each draft is a density function:
// 0 = clear, 1 = solid black, worked out for every pixel of the 320 x 64 map
// and drawn with an ordered dither, so it stays crisp 1-bit.

const FOG_COLUMN_GAP = 30;           // map pixels between columns of places
const FOG_CLEAR_AHEAD = 2;           // how many columns ahead stay visible

// 4 x 4 ordered-dither thresholds (0-15)
const FOG_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// a small smooth noise, so the mist isn't made of straight lines
function fog_noise(x, y, t) {
  return (
    Math.sin(x * 0.09 + t * 0.4) * 0.5 +
    Math.sin(y * 0.23 - t * 0.6 + x * 0.03) * 0.35 +
    Math.sin((x + y) * 0.05 + t * 0.25) * 0.15
  );
}

const FOG_DRAFTS = {
  A: {
    name: "Dithered gradient",
    // a smooth, even fade from clear to solid over about two columns
    density: (x, y, edge) => (edge - x) / 64,
  },
  B: {
    name: "Drifting mist",
    // a wavy, uneven edge that slowly drifts, thickening further out
    density: (x, y, edge, t) => (edge - x + fog_noise(x, y, t) * 16) / 56,
  },
  C: {
    name: "Stepped bands",
    // one shade darker per column of places, with ragged edges between bands
    density: (x, y, edge, t) => {
      const ragged = Math.sin(y * 0.7 + Math.floor(x / 6)) * 2 + Math.sin(y * 0.31 + t * 0.3) * 2;
      const step = Math.floor((edge - x + ragged) / FOG_COLUMN_GAP) + 1;
      return step <= 0 ? 0 : [0, 0.4, 0.65, 0.88, 1][Math.min(4, step)];
    },
  },
  D: {
    name: "Ink clouds",
    // big black billows rolling along the edge, solid behind them
    density: (x, y, edge, t) => {
      if (x < edge - 26) return 1;
      for (let i = -1; i < 5; i++) {
        const cy = i * 14 + ((t * 2) % 14);
        const cx = edge - 12 + Math.sin(i * 2.3 + t * 0.5) * 5;
        const r = 11 + Math.sin(i * 1.7) * 3;
        if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return 1;
      }
      return (edge - x + 6) / 40;   // a light haze just ahead of the billows
    },
    outline: true,
  },
};

const FOG_KEY = "worlds_end_map_fog";
let fog_draft = "B";
try { fog_draft = localStorage.getItem(FOG_KEY) || "B"; } catch (e) { /* storage blocked */ }
if (!FOG_DRAFTS[fog_draft]) fog_draft = "B";

function set_fog_draft(key) {
  if (!FOG_DRAFTS[key]) return;
  fog_draft = key;
  try { localStorage.setItem(FOG_KEY, key); } catch (e) { /* storage blocked */ }
}

let fog_canvas = null;
let fog_image = null;

// Draws the fog onto the map. player_x is where the player is (moving while
// travelling). Returns a function telling how foggy any map point is.
function draw_map_fog(g, player_x, t, w, h) {
  const draft = FOG_DRAFTS[fog_draft];
  const edge = player_x - FOG_COLUMN_GAP * FOG_CLEAR_AHEAD - 8;   // clear up to just past the 2nd column
  if (!fog_canvas) {
    fog_canvas = document.createElement("canvas");
    fog_canvas.width = w; fog_canvas.height = h;
    fog_image = fog_canvas.getContext("2d").createImageData(w, h);
  }
  const data = fog_image.data;
  const solid = new Uint8Array(w * h);
  const ink = [13, 13, 13];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let on = false;
      if (x < edge + 24) {
        const d = Math.max(0, Math.min(1, draft.density(x, y, edge, t)));
        on = d * 16 > FOG_BAYER[(y & 3) * 4 + (x & 3)];
      }
      solid[i] = on ? 1 : 0;
      data[i * 4] = ink[0]; data[i * 4 + 1] = ink[1]; data[i * 4 + 2] = ink[2];
      data[i * 4 + 3] = on ? 255 : 0;
    }
  }
  if (draft.outline) {
    // a pale rim along the edge of the billows
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!solid[i] && (solid[i - 1] || solid[i + 1] || solid[i - w] || solid[i + w])) {
        const near = solid[i - 1] + solid[i + 1] + solid[i - w] + solid[i + w];
        if (near >= 2) { data[i * 4] = 244; data[i * 4 + 1] = 241; data[i * 4 + 2] = 234; data[i * 4 + 3] = 255; }
      }
    }
  }
  fog_canvas.getContext("2d").putImageData(fog_image, 0, 0);
  g.drawImage(fog_canvas, 0, 0);
  return (x, y) => Math.max(0, Math.min(1, draft.density(x, y, edge, t)));
}
