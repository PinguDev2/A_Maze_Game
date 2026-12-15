// Test Game: an isometric tile board with two control modes.
//
// Camera mode: A / D (or left / right arrows) turn the camera 90 degrees.
// Player mode: W / A / S / D (or arrows) move the player one tile.
// Space switches between them.
//
// The camera orbits the map instead of the map rotating, so every tile and the
// player keep plain grid coordinates; only the input mapping depends on the view.

(() => {
  const MAP_SIZE = 5;            // tiles per side
  const TILE_SIZE = 1;           // world units per tile
  const TILE_GAP = 0.06;         // small gap so individual tiles are visible
  const TILE_HEIGHT = 0.5;
  const TOWER_HEIGHT = 2.6;      // height of the raised 3x3 block in the middle
  const CAMERA_PITCH = 35.264;   // degrees above the horizon (classic isometric)
  const CAMERA_DISTANCE = 20;
  const VIEW_PADDING = 1.9;      // how much empty space around the map
  const VIEW_LIFT = 0.9;         // nudges the board up so it clears the controls text
  const TURN_DURATION = 450;     // ms for one 90-degree camera turn
  const MOVE_DURATION = 140;     // ms for the player to slide one tile
  const PLAYER_SIZE = 0.55;
  const OUTLINE_COLOR = 0xffe278;

  const view = document.getElementById("view");

  // ---------- Scene setup ----------

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1c1b22);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.appendChild(renderer.domElement);

  // Orthographic camera = no perspective distortion, like the reference images
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 0.45));
  const sun = new THREE.DirectionalLight(0xffffff, 0.6);
  sun.position.set(6, 12, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  scene.add(sun);

  // ---------- Map ----------

  // The middle 3x3 tiles are a tall block the player cannot walk on or see through
  function is_tower(x, z) {
    return x >= 1 && x <= 3 && z >= 1 && z <= 3;
  }

  function is_walkable(x, z) {
    return x >= 0 && z >= 0 && x < MAP_SIZE && z < MAP_SIZE && !is_tower(x, z);
  }

  // Map coordinates (x, z) run 0..MAP_SIZE-1; this centres the board on (0, 0, 0)
  function tile_to_world(x, z) {
    const offset = (MAP_SIZE - 1) / 2;
    return new THREE.Vector3((x - offset) * TILE_SIZE, 0, (z - offset) * TILE_SIZE);
  }

  const tile_light = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.9 });
  const tile_dark = new THREE.MeshStandardMaterial({ color: 0xd2cec5, roughness: 0.9 });
  const floor_geometry = new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT, TILE_SIZE - TILE_GAP);
  const tower_geometry = new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT + TOWER_HEIGHT, TILE_SIZE - TILE_GAP);

  for (let z = 0; z < MAP_SIZE; z++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const tall = is_tower(x, z);
      const tile = new THREE.Mesh(tall ? tower_geometry : floor_geometry, (x + z) % 2 ? tile_dark : tile_light);
      tile.position.copy(tile_to_world(x, z));
      tile.position.y = tall ? (TOWER_HEIGHT - TILE_HEIGHT) / 2 : -TILE_HEIGHT / 2;
      tile.castShadow = true;
      tile.receiveShadow = true;
      scene.add(tile);
    }
  }

  // ---------- Player ----------

  const player = { x: 4, z: 4 };   // grid position

  const player_mesh = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_SIZE, PLAYER_SIZE, PLAYER_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x4a7fd6, roughness: 0.6 })
  );
  player_mesh.castShadow = true;
  scene.add(player_mesh);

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
    const p = tile_to_world(x, z);
    p.y = PLAYER_SIZE / 2;
    return p;
  }

  player_to.copy(player_world(player.x, player.z));
  player_from.copy(player_to);
  player_mesh.position.copy(player_to);

  // ---------- Camera rotation ----------

  let yaw = 45;            // current camera angle around the map, degrees
  let target_yaw = 45;     // where it is heading
  let turn_from = 45;
  let turn_start = 0;

  function place_camera(yaw_deg) {
    const yaw_rad = THREE.MathUtils.degToRad(yaw_deg);
    const pitch_rad = THREE.MathUtils.degToRad(CAMERA_PITCH);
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
    if (!is_walkable(nx, nz)) return;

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
    document.body.className = "mode_" + mode;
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

  document.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();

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
  });

  document.querySelectorAll("[data-turn]").forEach((btn) => {
    btn.addEventListener("click", () => turn(btn.dataset.turn));
  });
  document.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => move(btn.dataset.move));
  });
  document.getElementById("switch").addEventListener("click", toggle_mode);

  // ---------- Resize and render loop ----------

  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setSize(w, h);
    const aspect = w / h;
    const half = (MAP_SIZE * TILE_SIZE * VIEW_PADDING) / 2;
    const half_w = aspect >= 1 ? half * aspect : half;
    const half_h = aspect >= 1 ? half : half / aspect;
    Object.assign(camera, { left: -half_w, right: half_w, top: half_h - VIEW_LIFT, bottom: -half_h - VIEW_LIFT });
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    if (yaw !== target_yaw) {
      const t = Math.min(1, (now - turn_start) / TURN_DURATION);
      yaw = turn_from + (target_yaw - turn_from) * ease_in_out(t);
      if (t === 1) yaw = target_yaw;
    }
    place_camera(yaw);

    const mt = Math.min(1, (now - move_start) / MOVE_DURATION);
    player_mesh.position.lerpVectors(player_from, player_to, ease_in_out(mt));

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  set_mode("camera");
  resize();
  requestAnimationFrame(frame);
})();
