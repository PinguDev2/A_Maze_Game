// 1-bit pixel drawing helpers shared by the map and the scenes.
// Everything is drawn on small canvases (a few hundred pixels wide) that are
// scaled up with crisp edges, so one canvas pixel = one chunky screen pixel.

const INK = "#0d0d0d";     // "black"
const PAPER = "#f4f1ea";   // "white" (slightly warm, like old paper)

// Volume sliders: people hear loudness on a curve, not a straight line, so the
// slider position is squared before it's used. Slider 50% plays at 25%, slider
// 25% at about 6%, and the whole slider stays useful instead of everything above
// a third sounding the same. This is how most games handle volume.
function perceived_volume(slider) {
  return slider * slider;
}

// Dither patterns give 1-bit art its greys: 1 = light, 2 = half, 3 = dark
const pattern_cache = new Map();

function dither_pattern(ctx, level, color) {
  const key = level + color;
  if (pattern_cache.has(key)) return pattern_cache.get(key);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 2;
  const g = tile.getContext("2d");
  g.fillStyle = color;
  if (level === 1) g.fillRect(0, 0, 1, 1);
  if (level === 2) { g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); }
  if (level === 3) { g.fillRect(0, 0, 2, 1); g.fillRect(0, 1, 1, 1); }
  const pattern = ctx.createPattern(tile, "repeat");
  pattern_cache.set(key, pattern);
  return pattern;
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function dither(ctx, x, y, w, h, level, color) {
  rect(ctx, x, y, w, h, dither_pattern(ctx, level, color));
}

function outline(ctx, x, y, w, h, color) {
  rect(ctx, x, y, w, 1, color);
  rect(ctx, x, y + h - 1, w, 1, color);
  rect(ctx, x, y, 1, h, color);
  rect(ctx, x + w - 1, y, 1, h, color);
}

// Pixel line (Bresenham). dash = [on, off] makes a dashed line.
function line(ctx, x0, y0, x1, y1, color, dash, width = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, step = 0;
  ctx.fillStyle = color;
  for (;;) {
    if (!dash || step % (dash[0] + dash[1]) < dash[0]) ctx.fillRect(x0, y0, width, width);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
    step++;
  }
}

// Small pixel rings for map nodes
const RING_7 = ["..###..", ".#...#.", "#.....#", "#.....#", "#.....#", ".#...#.", "..###.."];
const DOT_7 = ["..###..", ".#####.", "#######", "#######", "#######", ".#####.", "..###.."];

function sprite(ctx, rows, x, y, color) {
  ctx.fillStyle = color;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === "#") ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  });
}

// A seeded random generator so the same world looks the same every time
function make_random(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
