// Test Game: an isometric tile board with a camera that turns in 90-degree steps.
//
// The camera orbits around the centre of the map instead of the map rotating.
// That keeps every tile at a fixed world position, so future game logic
// (player movement, collisions, pathfinding) never has to know about rotation.

(() => {
  const MAP_SIZE = 5;            // tiles per side
  const TILE_SIZE = 1;           // world units per tile
  const TILE_GAP = 0.06;         // small gap so individual tiles are visible
  const TILE_HEIGHT = 0.5;
  const CAMERA_PITCH = 35.264;   // degrees above the horizon (classic isometric)
  const CAMERA_DISTANCE = 20;
  const VIEW_PADDING = 1.6;      // how much empty space around the map
  const TURN_DURATION = 450;     // ms for one 90-degree turn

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

  const map_group = new THREE.Group();
  scene.add(map_group);

  // Map coordinates (x, z) run 0..MAP_SIZE-1; this centres the board on (0, 0, 0)
  function tile_to_world(x, z) {
    const offset = (MAP_SIZE - 1) / 2;
    return new THREE.Vector3((x - offset) * TILE_SIZE, 0, (z - offset) * TILE_SIZE);
  }

  const tile_geometry = new THREE.BoxGeometry(TILE_SIZE - TILE_GAP, TILE_HEIGHT, TILE_SIZE - TILE_GAP);
  const tile_light = new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.9 });
  const tile_dark = new THREE.MeshStandardMaterial({ color: 0xd2cec5, roughness: 0.9 });

  for (let z = 0; z < MAP_SIZE; z++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const tile = new THREE.Mesh(tile_geometry, (x + z) % 2 ? tile_dark : tile_light);
      tile.position.copy(tile_to_world(x, z));
      tile.position.y = -TILE_HEIGHT / 2;
      tile.castShadow = true;
      tile.receiveShadow = true;
      map_group.add(tile);
    }
  }

  // A pillar on one corner so you can see the view turning
  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x3a3842, roughness: 0.8 })
  );
  pillar.position.copy(tile_to_world(0, 0));
  pillar.position.y = 0.6;
  pillar.castShadow = true;
  map_group.add(pillar);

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
      Math.sin(pitch_rad) * CAMERA_DISTANCE,
      Math.cos(yaw_rad) * Math.cos(pitch_rad) * CAMERA_DISTANCE
    );
    camera.lookAt(0, 0, 0);
  }

  function ease_in_out(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  // Each press adds 90 degrees; pressing during a turn queues the next one
  function turn(direction) {
    turn_from = yaw;
    target_yaw += direction === "left" ? -90 : 90;
    turn_start = performance.now();
  }

  // ---------- Input ----------

  const KEY_TO_TURN = {
    a: "left", arrowleft: "left",
    d: "right", arrowright: "right",
  };

  document.addEventListener("keydown", (e) => {
    const dir = KEY_TO_TURN[e.key.toLowerCase()];
    if (!dir || e.repeat) return;
    e.preventDefault();
    turn(dir);
  });

  document.querySelectorAll("#pad button").forEach((btn) => {
    btn.addEventListener("click", () => turn(btn.dataset.turn));
  });

  // ---------- Resize and render loop ----------

  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setSize(w, h);
    const aspect = w / h;
    const half = (MAP_SIZE * TILE_SIZE * VIEW_PADDING) / 2;
    const half_w = aspect >= 1 ? half * aspect : half;
    const half_h = aspect >= 1 ? half : half / aspect;
    Object.assign(camera, { left: -half_w, right: half_w, top: half_h, bottom: -half_h });
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    if (yaw !== target_yaw) {
      const t = Math.min(1, (now - turn_start) / TURN_DURATION);
      yaw = turn_from + (target_yaw - turn_from) * ease_in_out(t);
      if (t === 1) yaw = target_yaw;
    }
    place_camera(yaw);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
})();
