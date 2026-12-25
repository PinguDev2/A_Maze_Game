// World's End - fog of war over the map: a drifting black mist.
//
// Everything behind the player (east, to the right) is clear, and so is about
// one and a half columns of places in front: the next column is visible, the
// one after is already half lost in the mist. Further west the mist thickens
// to solid black. Its edge is wavy and slowly drifts.
//
// The fog is worked out for every pixel of the 320 x 64 map as a density
// (0 = clear, 1 = solid) and drawn with an ordered dither, so it stays 1-bit.

const FOG_COLUMN_GAP = 30;      // map pixels between columns of places
const FOG_CLEAR_AHEAD = 1.5;    // how many columns ahead stay (mostly) visible
const FOG_DEPTH = 40;           // pixels from the edge of the mist to solid black
const FOG_WAVINESS = 10;        // how far the edge wanders in and out (pixels)

// 4 x 4 ordered-dither thresholds (0-15)
const FOG_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// a small smooth noise, so the mist isn't made of straight lines; t makes it drift
function fog_noise(x, y, t) {
  return (
    Math.sin(x * 0.09 + t * 0.4) * 0.5 +
    Math.sin(y * 0.23 - t * 0.6 + x * 0.03) * 0.35 +
    Math.sin((x + y) * 0.05 + t * 0.25) * 0.15
  );
}

function fog_density(x, y, edge, t) {
  return Math.max(0, Math.min(1, (edge - x + fog_noise(x, y, t) * FOG_WAVINESS) / FOG_DEPTH));
}

let fog_canvas = null;
let fog_image = null;

// Draws the fog onto the map. player_x is where the player is (it moves while
// travelling, so the mist moves with them). Returns a function telling how
// foggy any map point is.
function draw_map_fog(g, player_x, t, w, h) {
  const edge = player_x - FOG_COLUMN_GAP * FOG_CLEAR_AHEAD;
  if (!fog_canvas) {
    fog_canvas = document.createElement("canvas");
    fog_canvas.width = w; fog_canvas.height = h;
    fog_image = fog_canvas.getContext("2d").createImageData(w, h);
  }
  const data = fog_image.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let on = false;
      if (x < edge + FOG_WAVINESS) {
        on = fog_density(x, y, edge, t) * 16 > FOG_BAYER[(y & 3) * 4 + (x & 3)];
      }
      data[i] = 13; data[i + 1] = 13; data[i + 2] = 13;
      data[i + 3] = on ? 255 : 0;
    }
  }
  fog_canvas.getContext("2d").putImageData(fog_image, 0, 0);
  g.drawImage(fog_canvas, 0, 0);
  return (x, y) => fog_density(x, y, edge, t);
}
