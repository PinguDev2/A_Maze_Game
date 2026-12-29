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
  const hand_el = document.getElementById("hand");
  const backpack_button = document.getElementById("open_backpack");
  const map_button = document.getElementById("toggle_map");
  const map_wrap = document.getElementById("map_wrap");
  backpack_button.addEventListener("click", () => inventory.open());
  map_button.addEventListener("click", () => set_map_open(map_wrap.hidden));
  inventory.set_on_change(() => render_satchel());
  // Dropping an item: in the cabin it goes back where it was, anywhere else it's left behind
  inventory.set_on_drop((id) => {
    add_story(`I leave my ${ITEM_DEFS[id].name.toLowerCase()} behind.`);
    if (id === "map") set_map_open(false);
    if (state.node === "home") {
      const obj = HOME_OBJECTS.find((o) => o.item === id && o.removable);
      if (obj) state.removed = state.removed.filter((r) => r !== obj.id);
      if (id === "knife") state.chest_open = false;
      if (id === "coins") state.found_coins = false;
    }
    render_satchel();
  });

  // You can't leave the cabin without these
  const ESSENTIALS_MESSAGE = "I can't leave without my essentials: A weapon, my backpack, and a map of the land.";
  function has_essentials() {
    return (inventory.has("axe") || inventory.has("knife")) && inventory.has("backpack") && inventory.has("map");
  }

  // The map sits above the scene and journal. It starts hidden; M shows or hides it
  // once you have one, and the scene and journal grow to fill the space.
  function set_map_open(open, force) {
    if (open && !inventory.has("map") && !force) return;
    map_wrap.hidden = !open;
    map_button.textContent = open ? "Hide map (M)" : "Map (M)";
    resize();
    show_hint();
  }

  // ---------- Pause: the game clock stops, the journal still works ----------

  const pause_button = document.getElementById("pause_button");
  const PAUSED_HINT = "PAUSED\nThe horde awaits.";
  const PAUSED_MUSIC_LEVEL = 0.35;   // music keeps playing, quieter, so it feels paused rather than broken
  let paused = false;

  function set_paused(on) {
    if (on && (state.over || window.intro_active)) return;
    if (paused === on) return;
    paused = on;
    document.body.classList.toggle("paused", on);
    pause_button.textContent = on ? "Resume (P)" : "Pause (P)";
    pause_button.setAttribute("aria-pressed", on ? "true" : "false");
    if (on && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (music_started && !music_muted) {
      clearInterval(music_fade_timer);
      music.volume = perceived_volume(music_volume) * (on ? PAUSED_MUSIC_LEVEL : 1);
    }
    hover_object = null;
    show_hint();
    if (on) horde_clock.draw_big_now();   // the big watch comes up, frozen mid-tick
  }

  pause_button.addEventListener("click", () => set_paused(!paused));

  // switching tabs or windows never costs time
  document.addEventListener("visibilitychange", () => { if (document.hidden) set_paused(true); });
  window.addEventListener("blur", () => set_paused(true));

  document.addEventListener("keydown", (e) => {
    if (window.intro_active) return;
    // Space would also press a focused button or scroll the page, so it's always taken here
    if (e.code === "Space" || e.key.toLowerCase() === "p") {
      e.preventDefault();
      if (!e.repeat) set_paused(!paused);
      return;
    }
    if (inventory.is_open() || e.repeat) return;
    if (e.key.toLowerCase() === "m") set_map_open(map_wrap.hidden);
    else if (!state.over) horde_clock.handle_key(e);
  });
  document.addEventListener("keyup", (e) => { if (e.code === "Space" && !window.intro_active) e.preventDefault(); });

  // ---------- Journal arrows: jump to the start of the previous or next entry ----------

  const story_up = document.getElementById("story_up");
  const story_down = document.getElementById("story_down");

  function entry_tops() {
    return [...story_el.children].map((el) => el.offsetTop);
  }
  function update_story_arrows() {
    const top = story_el.scrollTop;
    story_up.disabled = top <= 1;
    story_down.disabled = !entry_tops().some((t) => t > top + 2);   // no later entry to jump to
  }
  story_up.addEventListener("click", () => {
    const top = story_el.scrollTop;
    const before = entry_tops().filter((t) => t < top - 2);
    story_el.scrollTo({ top: before.length ? before[before.length - 1] : 0 });
  });
  story_down.addEventListener("click", () => {
    const top = story_el.scrollTop;
    const next = entry_tops().find((t) => t > top + 2);
    story_el.scrollTo({ top: next !== undefined ? next : story_el.scrollHeight });
  });
  story_el.addEventListener("scroll", update_story_arrows);
  new ResizeObserver(update_story_arrows).observe(story_el);
  new MutationObserver(() => requestAnimationFrame(update_story_arrows)).observe(story_el, { childList: true });
  const end_el = document.getElementById("ending");
  const restart_el = document.getElementById("restart");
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

  // ---------- The horde ----------
  // Stilt walkers stride across the back (a grey rank behind a solid one),
  // with a mixed swarm of smaller monsters underneath. All are drawn from
  // monsters.js. They are taller than the map, so their tops are always cut
  // off. The whole crowd moves west as the days pass.

  const HORDE_RANKS = [
    // grey stilt walkers, further back
    { species: "tripod", scales: [0.9], gap: 0.85, feet: 56, look: "shade", halo: false, offset: 22, jitter: 2 },
    // solid stilt walkers
    { species: "tripod", gap: 0.85, feet: 62, look: "ink", halo: true, offset: 0, jitter: 2 },
    // swarm, back row (grey)
    { species: ["mantis", "crab", "wraith"], scales: [0.3, 0.26, 0.32], gap: 0.5, feet: 58, look: "shade", halo: false, offset: 10, jitter: 2 },
    // swarm, front row (solid)
    { species: ["crab", "wraith", "mantis", "behemoth"], scales: [0.34, 0.36, 0.38, 0.3], gap: 0.55, feet: 64, look: "ink", halo: true, offset: 0, jitter: 3 },
  ];
  const HORDE_DEPTH = 340;        // how far behind the front line the crowd reaches

  const baked_cache = {};
  function baked(id, scale) {
    const key = id + scale;
    return baked_cache[key] || (baked_cache[key] = bake_species(id, scale));
  }

  const HORDE = [];
  (function build_horde() {
    const random = make_random(33);
    HORDE_RANKS.forEach((rank) => {
      const kinds = [].concat(rank.species);
      const scales = rank.scales || [1];
      let x = rank.offset, i = 0;
      while (x < HORDE_DEPTH) {
        const b = baked(kinds[i % kinds.length], scales[i % scales.length]);
        const look = rank.look === "alternate" ? (i % 2 ? "shade" : "ink") : rank.look;
        const jitter = rank.jitter ? Math.round((random() - 0.5) * rank.jitter) : 0;
        HORDE.push({ b, offset: x, feet: rank.feet + jitter, look, halo: rank.halo, phase: random() * 10 });
        x += b.w * rank.gap;
        i++;
      }
    });
    // back ranks first; within a rank, the far (east) ones first
    HORDE.sort((a, b) => a.feet - b.feet || b.offset - a.offset);
  })();

  function draw_horde(g, front_x, t) {
    for (const m of HORDE) {
      const x = front_x + m.offset;
      if (x > MAP_W + 2) continue;
      const frame = Math.floor(t * 3 + m.phase) % WALK_FRAMES;
      const bob = Math.round(Math.abs(Math.sin(t * 1.5 + m.phase)));
      draw_monster(g, m.b, x, m.feet + bob, frame, m.look, m.halo);
    }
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

    // the horde, behind the player
    draw_horde(map, horde_front(state.shown_day), t);

    // places
    for (const n of NODES) {
      const visited = state.visited.includes(n.id);
      const ahead = open.includes(n.id);
      const passed = !visited && n.x > node_by_id[state.node].x;
      rect(map, n.x - 4, n.y - 4, 9, 9, PAPER);
      if (visited) sprite(map, DOT_7, n.x - 3, n.y - 3, INK);
      else if (passed) sprite(map, RING_7, n.x - 3, n.y - 3, dither_pattern(map, 2, INK));
      else sprite(map, RING_7, n.x - 3, n.y - 3, INK);
      if (ahead && hover_node === n.id) sprite(map, DOT_7, n.x - 3, n.y - 3, INK);   // hovered: filled in
      if (n.id === "paradise") outline(map, n.x - 6, n.y - 6, 13, 13, INK);
    }

    // fog of war: clear behind you and two columns ahead, black mist beyond (map_fog.js)
    const p = player_position(now);
    if (!map_wrap.hidden) {
      const fog_at = draw_map_fog(map, p.x, t, MAP_W, MAP_H);
      const paradise = node_by_id.paradise;
      paradise_label.style.opacity = fog_at(paradise.x, paradise.y) > 0.5 ? 0 : 1;
    }

    // the player: an arrow with footprints (map_player.js)
    const walking = !!state.travel;
    const from_id = walking ? state.travel.from : state.visited[state.visited.length - 2];
    draw_player_icon(map, p.x, p.y, t, walking, from_id ? node_by_id[from_id] : null);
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
      if (!window.intro_active) play_sfx("tremor_rumble");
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

  // Each place is a journal entry, dated in its header: "Your cabin - Day 0".
  // The story text itself never mentions the day.
  function set_story(title, paragraphs) {
    place_el.textContent = `${title} - Day ${state.day}`;
    story_el.innerHTML = "";
    story_el.style.paddingBottom = "0px";
    story_el.scrollTop = 0;
    paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      story_el.appendChild(p);
    });
  }

  // A new entry jumps to the top of the journal. Empty space is added under the
  // last entry so even a short one can sit at the top.
  function snap_to_entry(el) {
    const last = story_el.lastElementChild;
    const space = Math.max(0, story_el.clientHeight - (last.offsetTop + last.offsetHeight - el.offsetTop));
    story_el.style.paddingBottom = space + "px";
    story_el.scrollTo({ top: el.offsetTop });
  }

  function add_story(text, cls) {
    const p = document.createElement("p");
    p.textContent = text;
    if (cls) p.className = cls;
    story_el.appendChild(p);
    snap_to_entry(p);
  }

  // A journal entry for an item: title, a dashed rule, the text and a grey note
  function add_item_entry(id) {
    const j = ITEM_DEFS[id].journal;
    const box = document.createElement("div");
    box.className = "item_entry";
    const title = document.createElement("h3");
    title.textContent = j.title;
    const text = document.createElement("p");
    text.textContent = j.text;
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = j.note;
    box.append(title, text, note);
    story_el.appendChild(box);
    snap_to_entry(box);
  }

  function render_satchel() {
    const s = inventory.summary();
    hand_el.textContent = s.hand;
    satchel_el.textContent = s.pockets;
    document.getElementById("backpack_count").textContent = s.backpack || "";
    document.querySelectorAll(".backpack_line").forEach((el) => { el.hidden = !s.backpack; });
    map_button.hidden = !inventory.has("map");
  }

  function render_day() {
    const shown = state.final_day != null ? Math.min(state.final_day, Math.floor(state.shown_day)) : Math.floor(state.shown_day);
    // The player is never told the day limit, only how long they have been walking.
    day_el.textContent = `Day ${shown} of ??`;
  }

  // Picks an item up and writes its journal entry. Returns false if there's no room.
  function take_item(id) {
    const result = inventory.take(id);
    if (!result.ok) {
      add_story(result.message, "bad");
      return false;
    }
    play_pickup_sound();
    add_item_entry(id);
    render_satchel();
    return true;
  }

  function add_days(n) {
    if (n > 0) state.day += n;
  }

  function show_hint() {
    if (state.over) { hint_el.textContent = ""; return; }
    if (paused) { hint_el.textContent = PAUSED_HINT; return; }
    if (horde_clock.is_open()) return;   // the watch is showing its own hint
    if (state.pending_choice) hint_el.textContent = "Choose what to do.";
    else if (state.node === "home") {
      hint_el.textContent = inventory.has("map") && map_wrap.hidden
        ? "Press M to open your map, then choose a road west."
        : "Click items in your cabin to grab them.";
    }
    else hint_el.textContent = "Click a place ahead on the map to travel on. Each road takes 2 days.";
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
      if (inventory.has(ev.avoid_with)) add_story(ev.pass, "good");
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
        if (c.needs && !inventory.has(c.needs)) return;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = c.label;
        b.addEventListener("click", () => {
          if (paused) return;
          play_sfx("choice_click");
          choices_el.innerHTML = "";
          state.pending_choice = false;
          add_story(c.result, c.days ? "bad" : "good");
          if (c.needs) inventory.remove(c.needs);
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
    if (paused || !reachable().includes(id)) return;
    if (state.node === "home" && !has_essentials()) { add_story(ESSENTIALS_MESSAGE, "bad"); return; }
    state.travel = { from: state.node, to: id, start: game_ms };
    play_sfx("travel_steps");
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
      body.textContent = `Day ${state.day}. Behind you, the shore goes quiet.`;
    } else {
      // placeholder until the caught cutscene exists: a black screen and a restart button
      title.textContent = "Game over";
      body.textContent = "";
      state.day = Math.max(state.day, DAY_LIMIT + 4);
    }
    restart_el.textContent = result === "won" ? "Begin again" : "Restart";
    end_el.dataset.result = result;
    horde_clock.close();
    setTimeout(() => { end_el.hidden = false; }, result === "won" ? 600 : 1200);
    show_hint();
  }

  function restart() {
    state = new_state();
    set_paused(false);
    horde_clock.reset();
    end_el.hidden = true;
    inventory.reset();
    set_map_open(false);
    set_story("Your cabin", [
      "I wake to the subtle rattle of the bed. Then again, and again, followed by a shake so violent cracks appeared on my cabin ceiling.",
      "Peering out the window, I see it. It's giant, towering above the clouds themselves. Alive? Maybe. It moves like a serpent. Seemingly followed by an army of creatures much smaller than it, but just as terrifying.",
      "I need to leave immediately. I need to grab as much as I can carry and make west. To where? I am not sure yet. Distance between them and I is the only answer.",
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
    if (paused) { scene_canvas.style.cursor = "default"; return; }
    hover_object = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    scene_canvas.style.cursor = hover_object ? "pointer" : "default";
    if (hover_object && !state.pending_choice) hint_el.textContent = hover_object.name;
    else show_hint();
  });

  scene_canvas.addEventListener("click", (e) => {
    if (paused) return;
    const obj = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    if (!obj) return;
    if (obj.id === "door") {
      if (!has_essentials()) add_story(ESSENTIALS_MESSAGE, "bad");
      else add_story("The road west is waiting. I open my map (M) and choose where to go.");
      return;
    }
    if (obj.removable) {
      // it only leaves the room if there's room to carry it
      if (take_item(obj.item)) {
        state.removed.push(obj.id);
        hover_object = null;
      }
    } else {
      const result = use_fixed_object(obj, state);
      add_story(result.text);
      if (result.item && !take_item(result.item)) {
        // no room: leave it where it was, to come back for
        if (obj.id === "chest") state.chest_open = false;
        if (obj.id === "bed") state.found_coins = false;
      }
    }
  });

  restart_el.addEventListener("click", restart);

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

  // Game clock: everything in the world times itself from game_ms, which only
  // moves while the game isn't paused. Pausing then freezes travel, the watch,
  // the horde and every animation in one place.
  let game_ms = 0, last_real_ms = null;

  function frame(real_now) {
    if (last_real_ms === null) last_real_ms = real_now;
    const dt = Math.min(100, real_now - last_real_ms);   // capped, so a long stall can't jump time forward
    last_real_ms = real_now;
    if (!paused) game_ms += dt;
    const now = game_ms;

    // travel finishes
    if (state.travel && now - state.travel.start >= TRAVEL_MS) {
      const to = state.travel.to;
      state.travel = null;
      arrive(to);
    }
    // the day counter and the giants ease towards the real day
    if (!paused && state.shown_day < state.day) {
      state.shown_day = Math.min(state.day, state.shown_day + (ROAD_DAYS / (TRAVEL_MS / 1000)) / 60);
      render_day();
    }
    // the pocket watch: its full face spans the whole time limit
    horde_clock.set_hours_left(horde_clock.START_HOURS * (1 - state.shown_day / DAY_LIMIT));
    horde_clock.update(now);
    draw_map(now);
    draw_scene(now);
    requestAnimationFrame(frame);
  }

  // debug hook: jump the day counter forward (debug.js)
  window.debug_skip_to_day = (day) => {
    if (state.over || state.day >= day) return;
    add_days(day - state.day);
    state.shown_day = Math.max(state.shown_day, day - 2);   // skip most of the wait, keep one road's spin
    check_time();
  };

  window.addEventListener("resize", resize);
  horde_clock.init();
  horde_clock.set_on_close(show_hint);
  // the pause label sits above the big watch, so they never overlap
  const pause_label = document.createElement("div");
  pause_label.id = "pause_label";
  pause_label.innerHTML = "PAUSED<span>The horde awaits.</span>";
  document.getElementById("watch_popup").prepend(pause_label);
  restart();
  resize();
  requestAnimationFrame(frame);
})();
