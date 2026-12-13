// A Maze Game
// The maze is a GRID_SIZE x GRID_SIZE grid of tiles: WALL or FLOOR.
// The player can only see tiles within VISION_RANGE steps of where they stand.

(() => {
  const GRID_SIZE = 32;
  const WALL = 1;
  const FLOOR = 0;
  const EXIT = 2;
  const SCREEN_FRACTION = 0.77;  // maze takes ~77% of the smaller screen side
  const UI_HEIGHT = 200;         // room kept for the timer, Start button and hint
  const VISION_RANGE = 2;        // how many tiles away the player can see
  const BEST_KEY = "a_maze_game_best";

  const canvas = document.getElementById("maze");
  const ctx = canvas.getContext("2d");
  const timer_el = document.getElementById("timer");
  const best_el = document.getElementById("best");
  const win_el = document.getElementById("win");
  const win_time_el = document.getElementById("win_time");
  const win_best_el = document.getElementById("win_best");
  const start_btn = document.getElementById("start");

  let grid = [];
  let player = { x: 0, y: 0 };
  let tile_size = 12;
  let start_time = null;
  let timer_id = null;
  let finished = false;
  let started = false;   // player has no control until Start is pressed

  // ---------- Maze generation ----------

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Recursive backtracker on the odd-numbered tiles (1, 3, ... 29),
  // so walls and corridors are each one tile thick.
  function generate_maze() {
    grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(WALL));
    const max_cell = GRID_SIZE - 3; // 29
    const start = { x: 15, y: 15 };
    const stack = [start];
    grid[start.y][start.x] = FLOOR;

    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = shuffle([[2, 0], [-2, 0], [0, 2], [0, -2]]).filter(([dx, dy]) => {
        const nx = cur.x + dx, ny = cur.y + dy;
        return nx >= 1 && ny >= 1 && nx <= max_cell && ny <= max_cell && grid[ny][nx] === WALL;
      });
      if (!options.length) { stack.pop(); continue; }
      const [dx, dy] = options[0];
      grid[cur.y + dy / 2][cur.x + dx / 2] = FLOOR;
      grid[cur.y + dy][cur.x + dx] = FLOOR;
      stack.push({ x: cur.x + dx, y: cur.y + dy });
    }

    // 3x3 empty starting room in the middle
    for (let y = 15; y <= 17; y++) {
      for (let x = 15; x <= 17; x++) grid[y][x] = FLOOR;
    }

    add_exit(max_cell);
    player = { x: 16, y: 16 };
  }

  // Open one gap in the outer wall, next to a corridor tile.
  function add_exit(max_cell) {
    const pos = 1 + 2 * Math.floor(Math.random() * ((max_cell + 1) / 2)); // random odd tile
    const last = GRID_SIZE - 1;
    const side = Math.floor(Math.random() * 4);
    if (side === 0) { grid[0][pos] = EXIT; }                                   // top
    if (side === 1) { grid[pos][0] = EXIT; }                                   // left
    if (side === 2) { grid[last - 1][pos] = FLOOR; grid[last][pos] = EXIT; }   // bottom
    if (side === 3) { grid[pos][last - 1] = FLOOR; grid[pos][last] = EXIT; }   // right
  }

  // ---------- Drawing ----------

  function resize() {
    const side = Math.min(Math.min(innerWidth, innerHeight) * SCREEN_FRACTION, innerHeight - UI_HEIGHT);
    tile_size = Math.max(6, Math.floor(side / GRID_SIZE));
    const px = tile_size * GRID_SIZE;
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = px + "px";
    canvas.style.height = px + "px";
    canvas.width = Math.round(px * dpr);
    canvas.height = Math.round(px * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw_tile(x, y) {
    if (x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE) return;
    const t = tile_size, px = x * t, py = y * t;
    const kind = grid[y][x];

    if (kind === WALL) {
      // black block with a white outline and cross so it reads as solid
      ctx.fillStyle = "#000";
      ctx.fillRect(px, py, t, t);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px + t, py + t);
      ctx.moveTo(px + t, py); ctx.lineTo(px, py + t);
      ctx.stroke();
      return;
    }

    ctx.fillStyle = "#fff";
    ctx.fillRect(px, py, t, t);

    if (kind === EXIT) {
      // chequered flag pattern for the way out
      const h = t / 2;
      ctx.fillStyle = "#000";
      ctx.fillRect(px, py, h, h);
      ctx.fillRect(px + h, py + h, h, h);
    }
  }

  function draw() {
    const size = tile_size * GRID_SIZE;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, size, size);

    // faint outline so you can tell where the maze edges are
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);

    // vision: every tile within VISION_RANGE steps (a diamond shape)
    const { x, y } = player;
    for (let dy = -VISION_RANGE; dy <= VISION_RANGE; dy++) {
      for (let dx = -VISION_RANGE; dx <= VISION_RANGE; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= VISION_RANGE) draw_tile(x + dx, y + dy);
      }
    }

    // the player: a black square on its white tile
    const t = tile_size, inset = Math.max(1, Math.round(t * 0.2));
    ctx.fillStyle = "#000";
    ctx.fillRect(x * t + inset, y * t + inset, t - inset * 2, t - inset * 2);
  }

  // ---------- Timer ----------
  // The clock starts when the player presses Start.

  function format_time(total_seconds) {
    const m = Math.floor(total_seconds / 60);
    const s = Math.floor(total_seconds % 60);
    return m + ":" + String(s).padStart(2, "0");
  }

  function elapsed() {
    return start_time === null ? 0 : (performance.now() - start_time) / 1000;
  }

  function tick() {
    timer_el.textContent = format_time(elapsed());
  }

  function start_timer() {
    start_time = performance.now();
    timer_id = setInterval(tick, 200);
  }

  function stop_timer() {
    clearInterval(timer_id);
    timer_id = null;
  }

  function load_best() {
    try { const v = parseFloat(localStorage.getItem(BEST_KEY)); return isNaN(v) ? null : v; }
    catch { return null; }
  }

  function save_best(seconds) {
    try { localStorage.setItem(BEST_KEY, String(seconds)); } catch { /* storage unavailable */ }
  }

  function show_best() {
    const best = load_best();
    best_el.textContent = best === null ? "" : "Best: " + format_time(best);
  }

  // ---------- Movement ----------

  const DIRECTIONS = {
    up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
  };

  const KEY_TO_DIRECTION = {
    w: "up", arrowup: "up",
    s: "down", arrowdown: "down",
    a: "left", arrowleft: "left",
    d: "right", arrowright: "right",
  };

  function move(dir_name) {
    if (finished || !started) return;
    const [dx, dy] = DIRECTIONS[dir_name];
    const nx = player.x + dx, ny = player.y + dy;
    if (nx < 0 || ny < 0 || nx >= GRID_SIZE || ny >= GRID_SIZE) return;
    if (grid[ny][nx] === WALL) return;

    player = { x: nx, y: ny };
    draw();

    if (grid[ny][nx] === EXIT) escape();
  }

  function escape() {
    finished = true;
    stop_timer();
    const time = elapsed();
    timer_el.textContent = format_time(time);
    const best = load_best();
    const is_best = best === null || time < best;
    if (is_best) save_best(time);
    win_time_el.textContent = "Your time: " + format_time(time);
    win_best_el.textContent = is_best ? "New best time!" : "Best: " + format_time(best);
    show_best();
    win_el.hidden = false;
    document.getElementById("again").focus();
  }

  function new_game() {
    stop_timer();
    start_time = null;
    finished = false;
    started = false;
    start_btn.classList.remove("gone");
    timer_el.textContent = "0:00";
    win_el.hidden = true;
    generate_maze();
    show_best();
    draw();
  }

  document.addEventListener("keydown", (e) => {
    const dir = KEY_TO_DIRECTION[e.key.toLowerCase()];
    if (!dir) return;
    e.preventDefault(); // stop arrow keys scrolling the page
    move(dir);
  });

  document.querySelectorAll("#pad button").forEach((btn) => {
    btn.addEventListener("click", () => move(btn.dataset.dir));
  });

  function start_game() {
    started = true;
    start_btn.classList.add("gone");
    start_timer();
  }

  start_btn.addEventListener("click", start_game);
  document.getElementById("again").addEventListener("click", () => {
    new_game();
    start_btn.focus();
  });
  window.addEventListener("resize", resize);

  new_game();
  resize();
})();
