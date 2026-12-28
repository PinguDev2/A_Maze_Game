// World's End - how the player is shown on the map: an arrow pointing down at
// the place they're at, bobbing gently, with fresh footprints trailing back
// along the road they just walked.
//
// x, y = the centre of the player's place (between places while travelling),
// t = time in seconds, walking = true while travelling, from = the place they
// came from (for the footprints). Everything is 1-bit: ink on paper.

function draw_player_icon(g, x, y, t, walking, from) {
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
}
