// Test Game: a level select screen, then an isometric tile level with two control modes.
// Art style: "cold catacomb" - blue-grey stone, moonlight, mist, a pale lantern.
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
  // ---------- Layout and timing ----------
  const TILE_SIZE = 1;           // world units per tile
  const TILE_GAP = 0.06;         // small gap so individual tiles are visible
  const TILE_HEIGHT = 0.5;
  const TOWER_HEIGHT = 2.6;      // height of "#" blocks above the floor
  const CAMERA_PITCH = 35.264;   // degrees above the horizon (classic isometric)
  const CAMERA_DISTANCE = 20;
  const VIEW_PADDING = 1.9;      // how much empty space around the map
  const VIEW_LIFT = 0.9;         // nudges the board up so it clears the controls text
  const PORTRAIT_LIFT = 2.6;     // bigger nudge on phones, where touch controls sit below
  const TURN_DURATION = 450;     // ms for one 90-degree camera turn
  const MOVE_DURATION = 140;     // ms for the player to slide one tile
  const PLAYER_SIZE = 0.5;
  const OUTLINE_COLOR = 0xffe278;

  const PREVIEW_SCALE = 0.62;    // size of the floating level on the select screen
  const BOB_HEIGHT = 0.25;       // how far it floats up and down
  const BOB_SPEED = 1.1;         // radians per second
  const SPIN_SPEED = 0.25;       // radians per second
  const SLIDE_DISTANCE = 9;      // how far levels slide in from when browsing
  const SLIDE_DURATION = 320;    // ms

  // ---------- Cold catacomb palette ----------
  const THEME = {
    background: 0x060a0e,
    fog: { color: 0x0b1620, near: 16, far: 28 },
    sky: { top: 0x4a6a80, bottom: 0x05080a, intensity: 0.3 },
    moon: { color: 0x9ec8ff, intensity: 0.35 },
    lantern: { color: 0xbff4ff, intensity: 1.6, distance: 6 },
    floor: { base: "#3a4446", vary: 20, crack: "#141c1e" },
    wall: { base: "#323c40", vary: 18, mortar: "#0e1416" },
    gap_glow: { color: 0x1f6a6a, opacity: 0.35 },
    player: { color: 0x6a7f86, emissive: 0x001014 },
    locked_edge: 0x8fd0d8,
    dust: 0xbfe6ff,
  };

  const view = document.getElementById("view");
  const level_number_el = document.getElementById("level_number");
  const level_name_el = document.getElementById("level_name");
  const prev_btn = document.getElementById("prev_level");
  const next_btn = document.getElementById("next_level");

  // ---------- Procedural textures ----------
  // A tiny seeded random generator, so every level looks the same each visit
  let seed = 7;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, Math.round(v + amount)));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
  }

  function make_texture(draw) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    draw(canvas.getContext("2d"), 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function stone_texture(cfg) {
    return make_texture((g, s) => {
      g.fillStyle = cfg.base;
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = shade(cfg.base, (rnd() - 0.5) * cfg.vary * 2);
        const r = 1 + rnd() * 4;
        g.fillRect(rnd() * s, rnd() * s, r, r);
      }
      g.strokeStyle = cfg.crack || cfg.mortar;
      g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        let x = rnd() * s, y = rnd() * s;
        g.beginPath();
        g.moveTo(x, y);
        for (let j = 0; j < 5; j++) {
          x += (rnd() - 0.5) * 40;
          y += (rnd() - 0.5) * 40;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = "rgba(0,0,0,.45)";
      g.lineWidth = 5;
      g.strokeRect(0, 0, s, s);
    });
  }

  function brick_texture(cfg) {
    return make_texture((g, s) => {
      g.fillStyle = cfg.mortar;
      g.fillRect(0, 0, s, s);
      const rows = 6, h = s / rows;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 ? 0 : 32;
        for (let x = -offset; x < s; x += 64) {
          g.fillStyle = shade(cfg.base, (rnd() - 0.5) * cfg.vary * 2);
          g.fillRect(x + 2, r * h + 2, 60, h - 4);
          for (let i = 0; i < 40; i++) {
            g.fillStyle = shade(cfg.base, (rnd() - 0.5) * cfg.vary * 3);
            g.fillRect(x + 2 + rnd() * 58, r * h + 2 + rnd() * (h - 6), 2, 2);
          }
        }
      }
    });
  }

  // Textures and materials are made once and shared by every level
  seed = 7;
  const floor_materials = [0, 1, 2].map(() =>
    new THREE.MeshStandardMaterial({ map: stone_texture(THEME.floor), roughness: 0.95 })
  );
  const wall_side_texture = brick_texture(THEME.wall);
  wall_side_texture.repeat.set(1, 3);   // walls are about 3 tiles tall
  const wall_side = new THREE.MeshStandardMaterial({ map: wall_side_texture, roughness: 1 });
  const wall_top = new THREE.MeshStandardMaterial({ map: stone_texture(THEME.wall), roughness: 1 });
  const wall_materials = [wall_side, wall_side, wall_top, wall_side, wall_side, wall_side];

  // ---------- Renderer, cameras, scenes ----------

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.appendChild(renderer.domElement);

  // Orthographic cameras = no perspective distortion, like the reference images
  const game_camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const select_camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);

  // Every scene gets the same moonlight, mist, lantern and dust
  function make_atmosphere() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(THEME.background);
    scene.fog = new THREE.Fog(THEME.fog.color, THEME.fog.near, THEME.fog.far);
    scene.add(new THREE.HemisphereLight(THEME.sky.top, THEME.sky.bottom, THEME.sky.intensity));

    const moon = new THREE.DirectionalLight(THEME.moon.color, THEME.moon.intensity);
    moon.position.set(-5, 10, 3);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    scene.add(moon);

    const lantern = new THREE.PointLight(THEME.lantern.color, THEME.lantern.intensity, THEME.lantern.distance, 2);
    lantern.castShadow = true;
    lantern.shadow.mapSize.set(512, 512);
    lantern.shadow.bias = -0.01;
    scene.add(lantern);

    const count = 140, positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rnd() - 0.5) * 7;
      positions[i * 3 + 1] = rnd() * 3.5;
      positions[i * 3 + 2] = (rnd() - 0.5) * 7;
    }
    const dust_geometry = new THREE.BufferGeometry();
    dust_geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(dust_geometry, new THREE.PointsMaterial({
      color: THEME.dust, size: 0.04, transparent: true, opacity: 0.6, depthWrite: false,
    }));
    scene.add(dust);

    return { scene, lantern, dust, lantern_strength: THEME.lantern.intensity };
  }

  const game_world = make_atmosphere();
  const select_world = make_atmosphere();

  // Lantern flicker and drifting dust, shared by both screens
  function animate_atmosphere(world, t) {
    const flicker = 0.85 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.04 + Math.sin(t * 5.3) * 0.06;
    world.lantern.intensity = world.lantern_strength * flicker;

    const p = world.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + 0.002;
      if (y > 3.5) y = 0;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t + i) * 0.0008);
    }
    p.needsUpdate = true;
  }

  // ---------- Building a level from its map ----------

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

  // Builds the 3D level; used both in-game and for the select preview
  function build_level_mesh(grid) {
    seed = 7;
    const group = new THREE.Group();

    for (let z = 0; z < grid.size; z++) {
      for (let x = 0; x < grid.size; x++) {
        const p = tile_to_world(x, z, grid.size);

        if (grid.is_tower(x, z)) {
          const h = TILE_HEIGHT + TOWER_HEIGHT + (rnd() - 0.5) * 0.25;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, h, TILE_SIZE - TILE_GAP), wall_materials);
          wall.position.set(p.x, h / 2 - TILE_HEIGHT, p.z);
          wall.castShadow = wall.receiveShadow = true;
          group.add(wall);
          continue;
        }

        // floor tiles sit slightly uneven and are randomly turned, like old flagstones
        const jitter = (rnd() - 0.5) * 0.08;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT, TILE_SIZE - TILE_GAP),
          floor_materials[(x * 7 + z * 3) % 3]
        );
        tile.position.set(p.x, -TILE_HEIGHT / 2 + jitter, p.z);
        tile.rotation.y = Math.floor(rnd() * 4) * Math.PI / 2;
        tile.castShadow = tile.receiveShadow = true;
        group.add(tile);

        if (rnd() < 0.35) {
          const rubble = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.1), floor_materials[0]);
          rubble.position.set(p.x + (rnd() - 0.5) * 0.7, jitter + 0.04, p.z + (rnd() - 0.5) * 0.7);
          rubble.rotation.y = rnd() * 3;
          rubble.castShadow = true;
          group.add(rubble);
        }
      }
    }

    // faint teal glow seeping up through the gaps between tiles
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(grid.size, grid.size),
      new THREE.MeshBasicMaterial({ color: THEME.gap_glow.color, transparent: true, opacity: THEME.gap_glow.opacity })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = -0.35;
    group.add(glow);

    return group;
  }

  // A sealed stone block for levels that aren't ready yet
  function build_locked_mesh() {
    const group = new THREE.Group();
    const block = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 4), wall_materials);
    block.position.y = 0.7;
    block.castShadow = true;
    group.add(block);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: THEME.locked_edge, transparent: true, opacity: 0.5 })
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

  // the select screen's lantern hangs just in front of the floating level,
  // a little brighter so the level reads clearly
  select_world.lantern.position.set(1.6, 2.4, 2.6);
  select_world.lantern.distance = 8;
  select_world.lantern_strength = 2.8;

  function show_preview(direction) {
    if (preview) select_world.scene.remove(preview);
    const level = LEVELS[selected];
    preview = level.locked ? build_locked_mesh() : build_level_mesh(parse_level(level));
    preview.scale.setScalar(PREVIEW_SCALE);
    select_world.scene.add(preview);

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
    show_preview(0);
  }

  // ---------- Playing a level ----------

  let grid = null;
  let level_group = null;
  const player = { x: 0, z: 0 };

  const player_mesh = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE * 1.1, PLAYER_SIZE),
    new THREE.MeshStandardMaterial({ color: THEME.player.color, emissive: THEME.player.emissive, roughness: 0.8 })
  );
  player_mesh.castShadow = true;
  game_world.scene.add(player_mesh);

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
    p.y = PLAYER_SIZE * 0.55;
    return p;
  }

  function start_level(index) {
    const level = LEVELS[index];
    if (level.locked) return;

    if (level_group) game_world.scene.remove(level_group);
    grid = parse_level(level);
    level_group = build_level_mesh(grid);
    game_world.scene.add(level_group);

    player.x = grid.spawn.x;
    player.z = grid.spawn.z;
    player_to.copy(player_world(player.x, player.z));
    player_from.copy(player_to);
    player_mesh.position.copy(player_to);

    yaw = target_yaw = turn_from = 45;
    set_mode("camera");
    screen = "game";
    document.body.dataset.screen = "game";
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

  // ---------- Touch controls ----------

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => turn(btn.dataset.turn));
  });

  document.querySelectorAll("[data-set-mode]").forEach((btn) => {
    btn.addEventListener("click", () => set_mode(btn.dataset.setMode));
  });

  // Direction buttons repeat while held, like holding a key
  const HOLD_DELAY = 260;     // ms before repeating starts
  const HOLD_REPEAT = 170;    // ms between repeated steps
  document.querySelectorAll("[data-move]").forEach((btn) => {
    let delay_timer = null, repeat_timer = null;
    const stop = () => { clearTimeout(delay_timer); clearInterval(repeat_timer); };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      move(btn.dataset.move);
      stop();
      delay_timer = setTimeout(() => {
        repeat_timer = setInterval(() => move(btn.dataset.move), HOLD_REPEAT);
      }, HOLD_DELAY);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });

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
    // on tall phone screens, lift the board higher to make room for the touch controls
    const portrait = view.clientHeight > view.clientWidth;
    fit_camera(game_camera, 5, portrait ? PORTRAIT_LIFT : VIEW_LIFT);
    fit_camera(select_camera, 5, 0.3);
  }

  function frame(now) {
    const t = now / 1000;

    if (screen === "select") {
      const st = Math.min(1, (now - slide_start) / SLIDE_DURATION);
      preview.position.x = slide_from * (1 - ease_out(st));
      preview.position.y = Math.sin(t * BOB_SPEED) * BOB_HEIGHT;
      preview.rotation.y = t * SPIN_SPEED;
      animate_atmosphere(select_world, t);
      place_camera(select_camera, 45, 28);
      renderer.render(select_world.scene, select_camera);
    } else {
      if (yaw !== target_yaw) {
        const tt = Math.min(1, (now - turn_start) / TURN_DURATION);
        yaw = turn_from + (target_yaw - turn_from) * ease_in_out(tt);
        if (tt === 1) yaw = target_yaw;
      }
      place_camera(game_camera, yaw, CAMERA_PITCH);

      const mt = Math.min(1, (now - move_start) / MOVE_DURATION);
      player_mesh.position.lerpVectors(player_from, player_to, ease_in_out(mt));

      // the lantern travels with the player
      game_world.lantern.position.set(player_mesh.position.x, 0.95, player_mesh.position.z);
      animate_atmosphere(game_world, t);

      renderer.render(game_world.scene, game_camera);
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  set_mode("camera");
  show_select();
  resize();
  requestAnimationFrame(frame);
})();
