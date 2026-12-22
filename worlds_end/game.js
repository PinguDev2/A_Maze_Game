// World's End: flee west across the map before the giants arrive.
//
// Top: the map. Click a connected place to travel there (each road takes days).
// Bottom: the scene for the place you're in, with its story.
// Reach Paradise within DAY_LIMIT days. You can never go back.

(() => {
  const MAP_W = 320;
  const MAP_H = 64;
  const COAST_X = 42;
  const TRAVEL_MS = 1600;         // how long the travel animation takes
  const HORDE_START_X = 312;      // where the giants' front line starts (claws just at the edge)
  const HORDE_END_X = 20;         // where it reaches on the last day (Paradise)
  const NODE_HIT_RADIUS = 7;      // map pixels around a place that count as a click
  const TREMOR_MIN_GAP = 7;       // seconds between tremors (random extra on top)

  const map_canvas = document.getElementById("map");
  const map = map_canvas.getContext("2d");
  const scene_canvas = document.getElementById("scene");
  const scene = scene_canvas.getContext("2d");
  const day_el = document.getElementById("day");
  const place_el = document.getElementById("place_name");
  const story_el = document.getElementById("story");
  const choices_el = document.getElementById("choices");
  const satchel_el = document.getElementById("satchel");
  const hint_el = document.getElementById("hint");
  const end_el = document.getElementById("ending");
  const paradise_label = document.getElementById("paradise_label");

  map_canvas.width = MAP_W; map_canvas.height = MAP_H;
  scene_canvas.width = SCENE_W; scene_canvas.height = SCENE_H;

  const node_by_id = Object.fromEntries(NODES.map((n) => [n.id, n]));

  // ---------- Game state ----------

  let state;

  function new_state() {
    return {
      day: 0,
      shown_day: 0,              // animates towards day, for the horde and the counter
      node: "home",
      visited: ["home"],
      satchel: [],
      removed: [],               // home objects taken
      chest_open: false,
      found_coins: false,
      travel: null,              // { from, to, start }
      pending_choice: false,     // waiting for the player to choose
      over: null,                // "won" | "lost"
      final_day: null,           // the day the game ended
    };
  }

  // ---------- The map ----------

  // The paper, the sea and the coastline never change: draw them once
  const map_base = document.createElement("canvas");
  map_base.width = MAP_W; map_base.height = MAP_H;
  (function draw_map_base() {
    const g = map_base.getContext("2d");
    rect(g, 0, 0, MAP_W, MAP_H, PAPER);
    const random = make_random(5);
    // sea: little wave dashes
    for (let y = 3; y < MAP_H; y += 5) {
      for (let x = (y % 2) * 5; x < COAST_X - 4; x += 11) rect(g, x + random() * 3, y, 3, 1, INK);
    }
    // jagged coastline
    let x = COAST_X;
    for (let y = 0; y < MAP_H; y += 4) {
      const nx = COAST_X + Math.round((random() - 0.5) * 6);
      line(g, x, y, nx, y + 4, INK, null, 2);
      x = nx;
    }
  })();

  // ---------- The giants ----------
  // Huge black silhouettes on the east edge, far taller than the map, so they
  // are always cut off at the top. They close in as the days pass.

  const random = make_random(42);
  const GIANTS = [];
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 8 : 7;
    for (let i = 0; i < count; i++) {
      GIANTS.push({
        far: layer === 0,
        offset: (layer === 0 ? 18 : 0) + i * (layer === 0 ? 30 : 36) + random() * 10,
        height: layer === 0 ? 70 + random() * 25 : 95 + random() * 45,
        feet: MAP_H + 2 + random() * 8 - (layer === 0 ? 10 : 0),
        horns: 1 + Math.floor(random() * 3),
        spikes: 3 + Math.floor(random() * 5),
        phase: random() * 10,
        speed: 0.6 + random() * 0.5,
      });
    }
  }

  // Body in a 40 x 100 design space, facing left (west): hunched, long arms, claws.
  // Near giants get a thin paper outline so overlapping ones stay separate shapes.
  function draw_giant(g, giant, front_x, t) {
    if (!giant.far) draw_giant_shape(g, giant, front_x, t, PAPER, 1);
    draw_giant_shape(g, giant, front_x, t, giant.far ? dither_pattern(g, 2, INK) : INK, 0);
  }

  function draw_giant_shape(g, giant, front_x, t, color, pad) {
    const s = giant.height / 100;
    const x0 = front_x + giant.offset;
    const step = Math.sin(t * giant.speed + giant.phase);
    const y0 = giant.feet - 100 * s + Math.abs(step) * 1.2;
    const r = (x, y, w, h) => rect(g, x0 + x * s - pad, y0 + y * s - pad, Math.max(1, w * s) + pad * 2, Math.max(1, h * s) + pad * 2, color);
    const width = Math.max(1, Math.round(s * 1.4));
    const l = (ax, ay, bx, by) => {
      line(g, x0 + ax * s - pad, y0 + ay * s - pad, x0 + bx * s - pad, y0 + by * s - pad, color, null, width + pad * 2);
    };

    // legs (stepping)
    r(22, 62 + step, 8, 38 - step);
    r(22, 94, 14, 6);
    r(12, 64 - step, 9, 30 + step);
    r(8, 92, 14, 8);
    // body, hunch and head
    r(12, 22, 22, 44);
    r(18, 14, 16, 10);
    r(10, 40, 8, 22);
    r(4, 12, 14, 12);
    r(1, 22, 11, 4);
    // horns
    for (let h = 0; h < giant.horns; h++) l(8 + h * 5, 12, 12 + h * 7, 2 - h * 2);
    // back spikes
    for (let k = 0; k < giant.spikes; k++) r(33, 20 + k * 7, 5 + (k % 2) * 3, 2);
    // arms reach forward, swaying
    const sway = Math.sin(t * giant.speed * 1.3 + giant.phase) * 3;
    r(4, 30, 12, 6);
    r(0 + sway * 0.3, 34, 8, 22);
    for (let c = 0; c < 3; c++) l(1 + sway * 0.3, 56 + c * 3, -6 + sway, 55 + c * 4);
  }

  function horde_front(day) {
    return HORDE_START_X - (HORDE_START_X - HORDE_END_X) * Math.min(1.2, day / DAY_LIMIT);
  }

  // ---------- Drawing the map each frame ----------

  function reachable() {
    if (state.over || state.travel || state.pending_choice) return [];
    return node_by_id[state.node].roads;
  }

  function player_position(now) {
    const here = node_by_id[state.node];
    if (!state.travel) return { x: here.x, y: here.y };
    const a = node_by_id[state.travel.from], b = node_by_id[state.travel.to];
    const k = Math.min(1, (now - state.travel.start) / TRAVEL_MS);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
  }

  let hover_node = null;

  function draw_map(now) {
    const t = now / 1000;
    map.drawImage(map_base, 0, 0);
    const open = reachable();
    const blink = Math.floor(t * 2.5) % 2 === 0;

    // roads
    for (const n of NODES) {
      for (const id of n.roads) {
        const m = node_by_id[id];
        const travelled = state.visited.includes(n.id) && state.visited.includes(id);
        const ahead = n.id === state.node && open.includes(id);
        const dead = state.visited.includes(n.id) && !travelled && n.id !== state.node;
        if (travelled) line(map, n.x, n.y, m.x, m.y, INK, null, 1);
        else if (ahead) line(map, n.x, n.y, m.x, m.y, INK, [2, 2]);
        else if (dead || n.x > node_by_id[state.node].x) line(map, n.x, n.y, m.x, m.y, INK, [1, 5]);
        else line(map, n.x, n.y, m.x, m.y, INK, [1, 3]);
      }
    }

    // the giants, behind the player
    const front = horde_front(state.shown_day);
    GIANTS.filter((g) => g.far).forEach((g) => draw_giant(map, g, front, t));
    GIANTS.filter((g) => !g.far).forEach((g) => draw_giant(map, g, front, t));

    // places
    for (const n of NODES) {
      const visited = state.visited.includes(n.id);
      const ahead = open.includes(n.id);
      const passed = !visited && n.x > node_by_id[state.node].x;
      rect(map, n.x - 4, n.y - 4, 9, 9, PAPER);
      if (visited) sprite(map, DOT_7, n.x - 3, n.y - 3, INK);
      else if (passed) sprite(map, RING_7, n.x - 3, n.y - 3, dither_pattern(map, 2, INK));
      else sprite(map, RING_7, n.x - 3, n.y - 3, INK);
      if (ahead && (blink || hover_node === n.id)) {
        outline(map, n.x - 5, n.y - 5, 11, 11, INK);
      }
      if (n.id === "paradise") outline(map, n.x - 6, n.y - 6, 13, 13, INK);
    }

    // the player: a small flag-pin above their position
    const p = player_position(now);
    rect(map, p.x - 2, p.y - 12, 5, 8, PAPER);
    rect(map, p.x, p.y - 11, 1, 8, INK);
    rect(map, p.x + 1, p.y - 11, 3, 3, INK);
  }

  // ---------- Drawing the scene each frame ----------

  const room_base = document.createElement("canvas");
  room_base.width = SCENE_W; room_base.height = SCENE_H;
  draw_cabin_room(room_base.getContext("2d"));

  let hover_object = null;
  let next_tremor = 4;
  let tremor_until = 0;
  const dust = [];

  function draw_scene(now) {
    const t = now / 1000;
    const node = node_by_id[state.node];

    if (node.id === "home") {
      scene.drawImage(room_base, 0, 0);
      for (const obj of HOME_OBJECTS) {
        if (state.removed.includes(obj.id)) continue;
        if (obj.draw) obj.draw(scene, t, state);
      }
      if (hover_object && !state.over) {
        const [x, y, w, h] = hover_object.box;
        line(scene, x - 1, y - 1, x + w, y - 1, PAPER, [2, 2]);
        line(scene, x - 1, y + h, x + w, y + h, PAPER, [2, 2]);
        line(scene, x - 1, y - 1, x - 1, y + h, PAPER, [2, 2]);
        line(scene, x + w, y - 1, x + w, y + h, PAPER, [2, 2]);
      }
    } else {
      draw_place(scene, node, t);
    }

    // tremors: the scene shakes and dust falls from the ceiling
    if (!state.over && node.kind !== "paradise" && t > next_tremor) {
      tremor_until = t + 0.7;
      next_tremor = t + TREMOR_MIN_GAP + Math.random() * 6;
      for (let i = 0; i < 24; i++) dust.push({ x: Math.random() * SCENE_W, y: Math.random() * 8, v: 10 + Math.random() * 30 });
    }
    const shaking = t < tremor_until;
    scene_canvas.style.transform = shaking ? `translate(${Math.round(Math.sin(t * 60) * 3)}px, ${Math.round(Math.cos(t * 47) * 2)}px)` : "";
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.y += d.v / 60;
      if (d.y > SCENE_H) dust.splice(i, 1);
      else rect(scene, d.x, d.y, 1, 1, PAPER);
    }
  }

  // ---------- Story panel ----------

  function set_story(title, paragraphs) {
    place_el.textContent = title;
    story_el.innerHTML = "";
    paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      story_el.appendChild(p);
    });
  }

  function add_story(text, cls) {
    const p = document.createElement("p");
    p.textContent = text;
    if (cls) p.className = cls;
    story_el.appendChild(p);
    story_el.scrollTop = story_el.scrollHeight;
  }

  function render_satchel() {
    satchel_el.textContent = state.satchel.length
      ? state.satchel.map((id) => ITEMS[id]).join(" · ")
      : "Empty";
  }

  function render_day() {
    const shown = state.final_day != null ? Math.min(state.final_day, Math.floor(state.shown_day)) : Math.floor(state.shown_day);
    day_el.textContent = `Day ${shown} of ${DAY_LIMIT}`;
  }

  function take_item(id) {
    if (!state.satchel.includes(id)) state.satchel.push(id);
    render_satchel();
  }

  function add_days(n) {
    if (n > 0) state.day += n;
  }

  function show_hint() {
    if (state.over) { hint_el.textContent = ""; return; }
    if (state.pending_choice) hint_el.textContent = "Choose what to do.";
    else if (state.node === "home") hint_el.textContent = "Click things in the room to take them. Click a blinking place on the map to leave.";
    else hint_el.textContent = "Click a blinking place on the map to travel on. Each road takes 2 days.";
  }

  // ---------- Arriving somewhere ----------

  function arrive(id) {
    const node = node_by_id[id];
    state.node = id;
    state.visited.push(id);
    hover_object = null;
    choices_el.innerHTML = "";
    set_story(node.name, node.story);

    if (id === "paradise") {
      if (state.day <= DAY_LIMIT) return end_game("won");
    }
    if (state.day >= DAY_LIMIT) return end_game("lost");

    const ev = node.event;
    if (ev && ev.type === "hazard") {
      if (state.satchel.includes(ev.avoid_with)) add_story(ev.pass, "good");
      else { add_story(ev.fail, "bad"); add_days(ev.delay); }
    }
    if (ev && ev.type === "find") {
      add_story(ev.text, "good");
      take_item(ev.item);
    }
    if (ev && ev.type === "choice") {
      add_story(ev.prompt);
      state.pending_choice = true;
      ev.choices.forEach((c) => {
        if (c.needs && !state.satchel.includes(c.needs)) return;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = c.label;
        b.addEventListener("click", () => {
          choices_el.innerHTML = "";
          state.pending_choice = false;
          add_story(c.result, c.days ? "bad" : "good");
          if (c.needs) state.satchel = state.satchel.filter((i) => i !== c.needs);
          render_satchel();
          add_days(c.days);
          check_time();
          show_hint();
        });
        choices_el.appendChild(b);
      });
    }
    check_time();
    show_hint();
  }

  function check_time() {
    if (state.over) return;
    if (state.day >= DAY_LIMIT && state.node !== "paradise") end_game("lost");
  }

  function travel_to(id) {
    if (!reachable().includes(id)) return;
    state.travel = { from: state.node, to: id, start: performance.now() };
    add_days(ROAD_DAYS);
    choices_el.innerHTML = "";
    hint_el.textContent = "Travelling…";
  }

  // ---------- Endings ----------

  function end_game(result) {
    state.over = result;
    state.final_day = state.day;
    state.pending_choice = false;
    choices_el.innerHTML = "";
    const title = end_el.querySelector("h2");
    const body = end_el.querySelector("p");
    if (result === "won") {
      title.textContent = "You reached Paradise";
      body.textContent = `Day ${state.day} of ${DAY_LIMIT}. Behind you, the shore goes quiet.`;
    } else {
      title.textContent = "The ground stopped shaking";
      body.textContent = `Day ${state.day}. They came out of the east faster than you could run. You never reached Paradise.`;
      state.day = Math.max(state.day, DAY_LIMIT + 4);
    }
    end_el.dataset.result = result;
    setTimeout(() => { end_el.hidden = false; }, result === "won" ? 600 : 1800);
    show_hint();
  }

  function restart() {
    state = new_state();
    end_el.hidden = true;
    set_story("Your cabin", [
      "Day 0. You wake to the cups rattling on the shelf. Then again. Then again, a little louder.",
      "The whole valley left in the night. Something is walking out of the east, and the ground shakes with every step.",
      "The road west ends at the sea, where a ship is bound for an island they call Paradise. You have 30 days.",
    ]);
    choices_el.innerHTML = "";
    render_satchel();
    render_day();
    show_hint();
  }

  // ---------- Input ----------

  function to_canvas(canvas, e, w, h) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  }

  function node_at(p) {
    return reachable().map((id) => node_by_id[id]).find((n) => Math.hypot(n.x - p.x, n.y - p.y) <= NODE_HIT_RADIUS) || null;
  }

  function object_at(p) {
    if (state.node !== "home" || state.over) return null;
    // check small things first so they win over the big bed and door
    return [...HOME_OBJECTS]
      .filter((o) => !state.removed.includes(o.id))
      .sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3])
      .find((o) => p.x >= o.box[0] && p.x <= o.box[0] + o.box[2] && p.y >= o.box[1] && p.y <= o.box[1] + o.box[3]) || null;
  }

  map_canvas.addEventListener("pointermove", (e) => {
    const n = node_at(to_canvas(map_canvas, e, MAP_W, MAP_H));
    hover_node = n ? n.id : null;
    map_canvas.style.cursor = n ? "pointer" : "default";
    map_canvas.title = n ? n.name : "";
  });

  map_canvas.addEventListener("click", (e) => {
    const n = node_at(to_canvas(map_canvas, e, MAP_W, MAP_H));
    if (n) travel_to(n.id);
  });

  scene_canvas.addEventListener("pointermove", (e) => {
    hover_object = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    scene_canvas.style.cursor = hover_object ? "pointer" : "default";
    if (hover_object && !state.pending_choice) hint_el.textContent = hover_object.name;
    else show_hint();
  });

  scene_canvas.addEventListener("click", (e) => {
    const obj = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    if (!obj) return;
    if (obj.removable) {
      state.removed.push(obj.id);
      take_item(obj.item);
      add_story(obj.text, "good");
      hover_object = null;
    } else {
      const result = use_fixed_object(obj, state);
      add_story(result.text, result.item ? "good" : "");
      if (result.item) take_item(result.item);
    }
  });

  document.getElementById("restart").addEventListener("click", restart);

  // ---------- Layout ----------

  function resize() {
    // map fills the width, up to about a third of the screen's height
    const top = document.getElementById("map_wrap");
    const w = top.clientWidth;
    const map_scale = Math.min(w / MAP_W, (innerHeight * 0.34) / MAP_H);
    map_canvas.style.width = MAP_W * map_scale + "px";
    map_canvas.style.height = MAP_H * map_scale + "px";
    const p = node_by_id.paradise;
    paradise_label.style.left = (p.x - 14) * map_scale + "px";
    paradise_label.style.top = (p.y - 16) * map_scale + "px";
    paradise_label.style.fontSize = Math.max(10, 4.5 * map_scale) + "px";

    // scene fills what's left
    const area = document.getElementById("scene_wrap");
    const scene_scale = Math.min(area.clientWidth / SCENE_W, area.clientHeight / SCENE_H);
    scene_canvas.style.width = SCENE_W * scene_scale + "px";
    scene_canvas.style.height = SCENE_H * scene_scale + "px";
  }

  // ---------- Main loop ----------

  function frame(now) {
    // travel finishes
    if (state.travel && now - state.travel.start >= TRAVEL_MS) {
      const to = state.travel.to;
      state.travel = null;
      arrive(to);
    }
    // the day counter and the giants ease towards the real day
    if (state.shown_day < state.day) {
      state.shown_day = Math.min(state.day, state.shown_day + (ROAD_DAYS / (TRAVEL_MS / 1000)) / 60);
      render_day();
    }
    draw_map(now);
    draw_scene(now);
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  restart();
  resize();
  requestAnimationFrame(frame);
})();
