// Test Game: a level select screen, then an isometric tile level with two control modes.
//
// Screens (body[data-screen]):
//   select  - the current level floats and spins; left / right browse, Space plays
//   game    - the level itself
//
// In-level control modes (body[data-mode]), switched with Space:
//   camera  - A / D (or left / right arrows) turn the camera 90 degrees
//   player  - W / A / S / D (or arrows) move the player one tile
//
// The camera orbits the map instead of the map rotating, so tiles and the player
// keep plain grid coordinates; only the input mapping depends on the view.

(() => {
  const TILE_SIZE = 1;           // world units per tile
  const TILE_GAP = 0.06;         // small gap so individual tiles are visible
  const TILE_HEIGHT = 0.5;
  const TOWER_HEIGHT = 2.6;      // height of "#" blocks above the floor
  const CAMERA_PITCH = 35.264;   // degrees above the horizon (classic isometric)
  const CAMERA_DISTANCE = 20;
  const VIEW_PADDING = 1.9;      // how much empty space around the map
  const VIEW_LIFT = 0.9;         // nudges the board up so it clears the controls text
  const TURN_DURATION = 450;     // ms for one 90-degree camera turn
  const MOVE_DURATION = 140;     // ms for the player to slide one tile
  const PLAYER_SIZE = 0.55;
  const OUTLINE_COLOR = 0xffe278;
  const GAME_BACKGROUND = 0x1c1b22;

  const PREVIEW_SCALE = 0.62;    // size of the floating level on the select screen
  const BOB_HEIGHT = 0.25;       // how far it floats up and down
  const BOB_SPEED = 1.1;         // radians per second
  const SPIN_SPEED = 0.25;       // radians per second
  const SLIDE_DISTANCE = 9;      // how far levels slide in from when browsing
  const SLIDE_DURATION = 320;    // ms

  const view = document.getElementById("view");
  const level_number_el = document.getElementById("level_number");
  const level_name_el = document.getElementById("level_name");
  const prev_btn = document.getElementById("prev_level");
  const next_btn = document.getElementById("next_level");

  // ---------- Renderer, cameras, lights ----------

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.appendChild(renderer.domElement);

  // Orthographic cameras = no perspective distortion, like the reference images
  const game_camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const select_camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

  function add_lights(scene) {
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 0.45));
    const sun = new THREE.DirectionalLight(0xffffff, 0.6);
    sun.position.set(6, 12, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    scene.add(sun);
  }

  const game_scene = new THREE.Scene();
  game_scene.background = new THREE.Color(GAME_BACKGROUND);
  add_lights(game_scene);

  const select_scene = new THREE.Scene();   // transparent, so the CSS sunset shows through
  add_lights(select_scene);

  // ---------- Building a level from its map ----------

  const tile_light = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.9 });
  const tile_dark = new THREE.MeshStandardMaterial({ color: 0xd2cec5, roughness: 0.9 });
  const floor_geometry = new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT, TILE_SIZE - TILE_GAP);
  const tower_geometry = new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT + TOWER_HEIGHT, TILE_SIZE - TILE_GAP);

  // Reads a level's text map into a grid the game can query
  function parse_level(level) {
    const rows = level.map;
    const size = rows.length;
    const tiles = rows.map((row) => row.split(""));
    let spawn = { x: 0, z: 0 };
    tiles.forEach((row, z) => row.forEach((ch, x) => { if (ch === "P") spawn = { x, z }; }));
    return {
      size,
      spawn,
      is_tower: (x, z) => tiles[z][x] === "#",
      is_walkable: (x, z) => x >= 0 && z >= 0 && x < size && z < size && tiles[z][x] !== "#",
    };
  }

  // Map coordinates (x, z) run 0..size-1; this centres the board on (0, 0, 0)
  function tile_to_world(x, z, size) {
    const offset = (size - 1) / 2;
    return new THREE.Vector3((x - offset) * TILE_SIZE, 0, (z - offset) * TILE_SIZE);
  }

  // Builds the 3D blocks for a level; used both in-game and for the select preview
  function build_level_mesh(grid) {
    const group = new THREE.Group();
    for (let z = 0; z < grid.size; z++) {
      for (let x = 0; x < grid.size; x++) {
        const tall = grid.is_tower(x, z);
        const tile = new THREE.Mesh(tall ? tower_geometry : floor_geometry, (x + z) % 2 ? tile_dark : tile_light);
        tile.position.copy(tile_to_world(x, z, grid.size));
        tile.position.y = tall ? (TOWER_HEIGHT - TILE_HEIGHT) / 2 : -TILE_HEIGHT / 2;
        tile.castShadow = true;
        tile.receiveShadow = true;
        group.add(tile);
      }
    }
    return group;
  }

  // A dark mystery block for levels that aren't ready yet
  function build_locked_mesh() {
    const group = new THREE.Group();
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(4, 2.4, 4),
      new THREE.MeshStandardMaterial({ color: 0x2a2233, roughness: 0.7 })
    );
    block.position.y = 0.7;
    block.castShadow = true;
    group.add(block);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: 0xff3d9a })
    );
    edges.position.copy(block.position);
    group.add(edges);
    return group;
  }

  // ---------- Level select ----------

  let screen = "select";
  let selected = 0;
  let preview = null;
  let slide_from = 0;
  let slide_start = -Infinity;

  function show_preview(direction) {
    if (preview) select_scene.remove(preview);
    const level = LEVELS[selected];
    preview = level.locked ? build_locked_mesh() : build_level_mesh(parse_level(level));
    preview.scale.setScalar(PREVIEW_SCALE);
    select_scene.add(preview);

    level_number_el.textContent = "Level " + (selected + 1);
    level_name_el.textContent = level.name;
    level_name_el.classList.toggle("locked", !!level.locked);
    prev_btn.disabled = selected === 0;
    next_btn.disabled = selected === LEVELS.length - 1;

    slide_from = direction * SLIDE_DISTANCE;
    slide_start = performance.now();
  }

  function browse(step) {
    const next = selected + step;
    if (next < 0 || next >= LEVELS.length) return;
    selected = next;
    show_preview(step);
  }

  function show_select() {
    screen = "select";
    document.body.dataset.screen = "select";
    renderer.setClearColor(0x000000, 0);
    show_preview(0);
  }

  // ---------- Playing a level ----------

  let grid = null;
  let level_group = null;
  const player = { x: 0, z: 0 };

  const player_mesh = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x4a7fd6, roughness: 0.6 })
  );
  player_mesh.castShadow = true;
  game_scene.add(player_mesh);

  // Outline: a slightly bigger copy drawn from the inside ("inverted hull"),
  // so only a thin yellow rim shows around the player's silhouette
  const outline = new THREE.Mesh(
    player_mesh.geometry,
    new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, side: THREE.BackSide, transparent: true, opacity: 0.75 })
  );
  outline.scale.setScalar(1.14);
  player_mesh.add(outline);

  const player_from = new THREE.Vector3();
  const player_to = new THREE.Vector3();
  let move_start = -Infinity;

  function player_world(x, z) {
    const p = tile_to_world(x, z, grid.size);
    p.y = PLAYER_SIZE / 2;
    return p;
  }

  function start_level(index) {
    const level = LEVELS[index];
    if (level.locked) return;

    if (level_group) game_scene.remove(level_group);
    grid = parse_level(level);
    level_group = build_level_mesh(grid);
    game_scene.add(level_group);

    player.x = grid.spawn.x;
    player.z = grid.spawn.z;
    player_to.copy(player_world(player.x, player.z));
    player_from.copy(player_to);
    player_mesh.position.copy(player_to);

    yaw = target_yaw = turn_from = 45;
    set_mode("camera");
    screen = "game";
    document.body.dataset.screen = "game";
    renderer.setClearColor(GAME_BACKGROUND, 1);
  }

  // ---------- Camera rotation ----------

  let yaw = 45;            // current camera angle around the map, degrees
  let target_yaw = 45;     // where it is heading
  let turn_from = 45;
  let turn_start = 0;

  function place_camera(camera, yaw_deg, pitch_deg) {
    const yaw_rad = THREE.MathUtils.degToRad(yaw_deg);
    const pitch_rad = THREE.MathUtils.degToRad(pitch_deg);
    camera.position.set(
      Math.sin(yaw_rad) * Math.cos(pitch_rad) * CAMERA_DISTANCE,
      Math.sin(pitch_rad) * CAMERA_DISTANCE + 0.8,
      Math.cos(yaw_rad) * Math.cos(pitch_rad) * CAMERA_DISTANCE
    );
    camera.lookAt(0, 0.8, 0);
  }

  function ease_in_out(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function ease_out(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function turn(direction) {
    turn_from = yaw;
    target_yaw += direction === "left" ? -90 : 90;
    turn_start = performance.now();
  }

  // ---------- Player movement (relative to the camera) ----------

  // "Up" on screen depends on which of the four views the camera is in
  const FORWARD_BY_VIEW = [[0, -1], [-1, 0], [0, 1], [1, 0]];

  function move(direction) {
    const view_index = ((Math.round((target_yaw - 45) / 90) % 4) + 4) % 4;
    const [fx, fz] = FORWARD_BY_VIEW[view_index];
    const step = {
      up: [fx, fz],
      down: [-fx, -fz],
      right: [-fz, fx],
      left: [fz, -fx],
    }[direction];

    const nx = player.x + step[0], nz = player.z + step[1];
    if (!grid.is_walkable(nx, nz)) return;

    player.x = nx;
    player.z = nz;
    player_from.copy(player_mesh.position);
    player_to.copy(player_world(nx, nz));
    move_start = performance.now();
  }

  // ---------- Control modes ----------

  let mode = "camera";

  function set_mode(next) {
    mode = next;
    document.body.dataset.mode = mode;
    outline.visible = mode === "player";
  }

  function toggle_mode() {
    set_mode(mode === "camera" ? "player" : "camera");
  }

  // ---------- Input ----------

  const CAMERA_KEYS = {
    a: "left", arrowleft: "left",
    d: "right", arrowright: "right",
  };

  const PLAYER_KEYS = {
    w: "up", arrowup: "up",
    s: "down", arrowdown: "down",
    a: "left", arrowleft: "left",
    d: "right", arrowright: "right",
  };

  function handle_select_key(e, key) {
    if (key === "arrowleft" || key === "a") { e.preventDefault(); if (!e.repeat) browse(-1); }
    if (key === "arrowright" || key === "d") { e.preventDefault(); if (!e.repeat) browse(1); }
    if (key === " " || key === "enter") { e.preventDefault(); if (!e.repeat) start_level(selected); }
  }

  function handle_game_key(e, key) {
    if (key === "escape") { show_select(); return; }

    if (key === " ") {
      e.preventDefault();
      if (!e.repeat) toggle_mode();
      return;
    }

    if (mode === "camera") {
      const dir = CAMERA_KEYS[key];
      if (!dir || e.repeat) return;
      e.preventDefault();
      turn(dir);
    } else {
      const dir = PLAYER_KEYS[key];
      if (!dir) return;
      e.preventDefault();
      move(dir);
    }
  }

  document.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (screen === "select") handle_select_key(e, key);
    else handle_game_key(e, key);
  });

  prev_btn.addEventListener("click", () => browse(-1));
  next_btn.addEventListener("click", () => browse(1));
  document.getElementById("play_btn").addEventListener("click", () => start_level(selected));
  document.getElementById("back_game").addEventListener("click", show_select);

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => turn(btn.dataset.turn));
  });
  document.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => move(btn.dataset.move));
  });
  document.getElementById("switch").addEventListener("click", toggle_mode);

  // Buttons keep focus after a click, which would make Space press them again;
  // dropping focus keeps Space for the game
  document.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => btn.blur());
  });

  // ---------- Resize and render loop ----------

  function fit_camera(camera, map_size, lift) {
    const w = view.clientWidth, h = view.clientHeight;
    const aspect = w / h;
    const half = (map_size * TILE_SIZE * VIEW_PADDING) / 2;
    const half_w = aspect >= 1 ? half * aspect : half;
    const half_h = aspect >= 1 ? half : half / aspect;
    Object.assign(camera, { left: -half_w, right: half_w, top: half_h - lift, bottom: -half_h - lift });
    camera.updateProjectionMatrix();
  }

  function resize() {
    renderer.setSize(view.clientWidth, view.clientHeight);
    fit_camera(game_camera, 5, VIEW_LIFT);
    fit_camera(select_camera, 5, 0.3);
  }

  function frame(now) {
    if (screen === "select") {
      const t = now / 1000;
      const st = Math.min(1, (now - slide_start) / SLIDE_DURATION);
      preview.position.x = slide_from * (1 - ease_out(st));
      preview.position.y = Math.sin(t * BOB_SPEED) * BOB_HEIGHT;
      preview.rotation.y = t * SPIN_SPEED;
      place_camera(select_camera, 45, 28);
      renderer.render(select_scene, select_camera);
    } else {
      if (yaw !== target_yaw) {
        const t = Math.min(1, (now - turn_start) / TURN_DURATION);
        yaw = turn_from + (target_yaw - turn_from) * ease_in_out(t);
        if (t === 1) yaw = target_yaw;
      }
      place_camera(game_camera, yaw, CAMERA_PITCH);

      const mt = Math.min(1, (now - move_start) / MOVE_DURATION);
      player_mesh.position.lerpVectors(player_from, player_to, ease_in_out(mt));

      renderer.render(game_scene, game_camera);
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  set_mode("camera");
  show_select();
  resize();
  requestAnimationFrame(frame);
})();
