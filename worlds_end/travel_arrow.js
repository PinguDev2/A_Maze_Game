// travel_arrow.js - the arrow shown when you hover over something that takes you
// to another screen (a door, a path, a gate), in place of the dotted box.
//
// A hollow arrow that slides a few pixels in the direction of travel, dissolves
// through the dither, then repeats, as if beckoning you through.

const TRAVEL_ARROW = [   // drawn pointing up; turned for the other directions
  "....#....",
  "...#.#...",
  "..#...#..",
  ".#.....#.",
  "####.####",
  "...#.#...",
  "...#.#...",
  "...###...",
];
const TRAVEL_STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// the arrow turned to face "up", "down", "left" or "right" (worked out once, then kept)
const travel_arrow_cache = {};
function travel_arrow_rows(dir) {
  if (travel_arrow_cache[dir]) return travel_arrow_cache[dir];
  const rows = TRAVEL_ARROW, h = rows.length, w = rows[0].length;
  const at = (x, y) => rows[y][x] === "#";
  let out = rows;
  if (dir === "down") out = rows.slice().reverse();
  if (dir === "left") out = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => (at(y, x) ? "#" : ".")).join(""));
  if (dir === "right") out = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => (at(y, h - 1 - x) ? "#" : ".")).join(""));
  return (travel_arrow_cache[dir] = out);
}

// draws the arrow centred on (cx, cy), pointing dir, at time t (seconds)
function draw_travel_arrow(g, cx, cy, dir, t) {
  const rows = travel_arrow_rows(dir), [sx, sy] = TRAVEL_STEP[dir];
  const k = (t * 0.9) % 1;                         // one slide a little over every second
  const off = Math.round(k * 8) - 3;
  const fill = k < 0.6 ? PAPER : dither_pattern(g, k < 0.8 ? 1 : 2, PAPER);   // dissolves at the end of each slide
  const x = cx - rows[0].length / 2 + sx * off, y = cy - rows.length / 2 + sy * off;
  // a dark outline, so it reads over anything
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) sprite(g, rows, x + dx, y + dy, INK);
  sprite(g, rows, x, y, fill);
}
