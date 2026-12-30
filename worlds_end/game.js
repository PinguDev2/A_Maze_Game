// World's End: flee west across the map before the giants arrive.
//
// Top: the map. Click a connected place to travel there (each road costs time).
// Bottom: the scene for the place you're in, with its story.
// Reach Paradise before the pocket watch runs out. You can never go back.

(() => {
  const MAP_W = 320;
  const MAP_H = 64;
  const COAST_X = 42;
  const TRAVEL_MS = 1600;         // how long the travel animation takes
  const HORDE_BEHIND_HOME = 30;   // at the cabin there's no node behind you: the horde measures from this far east of it
  const HORDE_GAP = 0;            // pixels between the horde's front and your node when the watch reaches zero
  const NODE_HIT_RADIUS = 7;      // map pixels around a place that count as a click
  const TREMOR_MIN_GAP = 7;       // seconds between tremors (random extra on top)

  const map_canvas = document.getElementById("map");
  const map = map_canvas.getContext("2d");
  const scene_canvas = document.getElementById("scene");
  const scene = scene_canvas.getContext("2d");
  const debug_timer_el = document.getElementById("debug_timer");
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
  map_button.addEventListener("click", () => player_toggle_map());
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
  const DOOR_HOURS = 20 / 3600;      // stepping in or out of the cabin takes 20 seconds on the watch
  const AREA_FADE_MS = 500;          // the quick fade between inside and outside
  const TRAVEL_FADE_MS = 1000;       // the dissolve into the next place, once the map shows you arriving
  const TRAVEL_HOLD_AFTER_MS = 1000;  // the map lingers on your arrival before the dissolve
  const SIGNPOST_TEXT = "The signpost has details about the distance between my cabin and the closest village.";
  const TENTACLE_TEXT = "I... I have no idea what that is...";

  // Every action takes time off the watch (pocket-watch minutes). Picking things up
  // costs by size (items.js); the door and the path cost DOOR_HOURS.
  const ACTION_MINUTES = {
    glance: 10 / 60,     // a look that tells me nothing new (used-up things, the "need my essentials" door)
    read_sign: 30 / 60,
    stare: 15 / 60,      // the thing in the sky
    well_try: 10 / 60,   // peering into the well with nothing to fill
    fill_canteen: 3,
  };
  function spend_minutes(m) { spend_hours(m / 60, true); }

  const WELL_TEXT = {
    no_canteen: "A watering well. If I had a canteen I could use it to gather some water before I head west.",
    fill: "I poured water into my water canteen until it was full to the brim.",
    already_full: "My water canteen is full. If I could carry more, I would.",
  };

  // The canteen's name (and inventory hover text) shows whether it's full
  function set_canteen_full(full) {
    state.canteen_full = full;
    ITEM_DEFS.canteen.name = full ? "Water Canteen (Full)" : "Water Canteen (Empty)";
    ITEM_DEFS.canteen.hover = ITEM_DEFS.canteen.name;
    render_satchel();
  }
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

  // The player opening or closing the map themselves. If they do it while travelling,
  // the map is left how they set it instead of closing by itself on arrival.
  function player_toggle_map() {
    if (state.travel) state.travel.map_auto = false;
    state.choosing_road = null;   // closing (or reopening) the map yourself cancels choosing a road
    set_map_open(map_wrap.hidden);
  }

  // Leaving a place (e.g. the gate): the map opens and you pick where to go on it.
  function choose_road() {
    if (paused || !reachable().length) return;
    state.choosing_road = { map_auto: map_wrap.hidden };   // remember whether to close the map again
    if (map_wrap.hidden) set_map_open(true, true);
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
    if (e.key.toLowerCase() === "m") player_toggle_map();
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
      choosing_road: null,       // { map_auto } while the map is open to pick where to go
      tom: { phase: "waiting" },  // Tom Hale at the gate: waiting, approach, talk, leave, done
      hours_left: START_HOURS_LEFT,   // what the pocket watch shows: the distance to the horde
      hours_passed: 0,           // in-game time since waking, for the journal ("Hour 3")
      pending_hours: 0,          // time costs (events, pickups) still being wound off the watch
      pending_gain: 0,           // time gained (roads) still being wound back onto it
      grace_until: 0,            // game time until which real time doesn't count (after arriving)
      played_ms: 0,              // real, unpaused play time (debug timer)
      place_title: "",
      node: "home",
      visited: ["home"],
      removed: [],               // home objects taken
      area: "inside",            // at the cabin: "inside" or "outside" the front door
      area_fade: null,           // { start, to } while fading between them
      chest_open: false,
      found_coins: false,
      travel: null,              // { from, to, start }
      pending_choice: false,     // waiting for the player to choose
      over: null,                // "won" | "lost"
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

  // The horde follows the pocket watch. It's always somewhere on the road between
  // the node behind you and you: at the node behind you with 12 hours left, and
  // right on your heels as the watch reaches zero.
  function behind_x(path_index) {
    return path_index >= 0 ? node_by_id[state.visited[path_index]].x : node_by_id.home.x + HORDE_BEHIND_HOME;
  }
  function horde_front(now) {
    const me = player_position(now);
    const last = state.visited.length - 1;
    let behind = behind_x(last - 1);
    if (state.travel) {
      // while you travel, the point it measures from slides forward to the node you just left
      behind = behind + (node_by_id[state.travel.from].x - behind) * travel_ease(now);
    }
    const share = state.hours_left / horde_clock.MAX_HOURS;   // 1 = far behind, 0 = caught
    const near = me.x + HORDE_GAP;
    return near + (behind - near) * share;
  }

  // ---------- Drawing the map each frame ----------

  function reachable() {
    if (state.over || state.travel || state.pending_choice || tom_busy()) return [];
    return node_by_id[state.node].roads;
  }

  // 0 at the start of a journey, 1 at the end, easing in and out
  function travel_ease(now) {
    const k = Math.max(0, Math.min(1, (now - state.travel.start) / TRAVEL_MS));
    return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  }

  function player_position(now) {
    const here = node_by_id[state.node];
    if (!state.travel) return { x: here.x, y: here.y };
    const a = node_by_id[state.travel.from], b = node_by_id[state.travel.to];
    const e = travel_ease(now);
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
    draw_horde(map, horde_front(now), t);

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
    const walking = !!state.travel && now >= state.travel.start && now < state.travel.start + TRAVEL_MS;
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

  // what hovering over something looks like: a travel arrow for things that take you
  // to another screen, a dotted box for everything else
  function leads_somewhere(obj) {
    if (!obj.travel) return false;
    if (obj.id === "door") return has_essentials();       // the door only opens with your essentials
    if (obj.id === "gate") return reachable().length > 0;
    return true;
  }
  function draw_hover(obj, t) {
    if (leads_somewhere(obj)) { draw_travel_arrow(scene, obj.arrow_at[0], obj.arrow_at[1], obj.travel, t); return; }
    const [x, y, w, h] = obj.box;
    line(scene, x - 1, y - 1, x + w, y - 1, PAPER, [2, 2]);
    line(scene, x - 1, y + h, x + w, y + h, PAPER, [2, 2]);
    line(scene, x - 1, y - 1, x - 1, y + h, PAPER, [2, 2]);
    line(scene, x + w, y - 1, x + w, y + h, PAPER, [2, 2]);
  }

  function draw_scene(now) {
    const t = now / 1000;
    const node = node_by_id[state.node];

    if (node.id === "home" && state.area === "outside") {
      cabin_outside.draw(scene, t);
      if (tom_busy() && !state.over && tom_gate.draw(scene, now, state.tom, encounter.nerve())) tom_gone();
      if (hover_object && !state.over) draw_hover(hover_object, t);
    } else if (node.id === "home") {
      scene.drawImage(room_base, 0, 0);
      for (const obj of HOME_OBJECTS) {
        if (state.removed.includes(obj.id)) continue;
        if (obj.draw) obj.draw(scene, t, state);
      }
      if (hover_object && !state.over) draw_hover(hover_object, t);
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

  // Each place is a journal entry, timed in its header: "Your cabin - Hour 0".
  // The hour counts up live while you're there.
  function render_place_title() {
    place_el.textContent = `${state.place_title} - Hour ${Math.floor(state.hours_passed)}`;
  }
  function set_story(title, paragraphs) {
    state.place_title = title;
    render_place_title();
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
  let snapped_entry = null;
  function snap_to_entry(el) {
    snapped_entry = el;
    const last = story_el.lastElementChild;
    const space = Math.max(0, story_el.clientHeight - (last.offsetTop + last.offsetHeight - el.offsetTop));
    story_el.style.paddingBottom = space + "px";
    story_el.scrollTo({ top: el.offsetTop });
  }
  // The journal changes height when encounter choices, the nerve bar or the hint come and
  // go; keep the snapped entry at the top when that happens.
  new ResizeObserver(() => { if (snapped_entry && snapped_entry.isConnected) snap_to_entry(snapped_entry); }).observe(story_el);

  function add_story(text, cls) {
    const p = document.createElement("p");
    p.textContent = text;
    if (cls) p.className = cls;
    const prev = story_el.lastElementChild;
    story_el.appendChild(p);
    // a reply to an encounter choice keeps the grey choice line in view above it
    snap_to_entry(prev && prev.classList.contains("you") && cls !== "you" ? prev : p);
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

  // DEBUG ONLY: real play time and the time left on the watch, in real minutes.
  function mm_ss(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }
  function render_debug_timer() {
    const watch_minutes = Math.floor(state.hours_left * 60);
    debug_timer_el.textContent = `DEBUG  played ${mm_ss(state.played_ms)}  ·  watch ${Math.floor(watch_minutes / 60)}h ${String(watch_minutes % 60).padStart(2, "0")}m left (${mm_ss(state.hours_left * REAL_MS_PER_HOUR)} real)`;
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
    spend_hours(pickup_minutes(id) / 60, true);   // bigger items take longer to pick up
    return true;
  }

  // Every cost the player sees is in pocket watch time, the same time as the
  // hands and the journal's "Hour" headings. (15 real minutes = 1 watch hour.)

  // "4 min", "1 hour", "1 hour 30 min": for the grey hover text
  function duration_words(hours) {
    if (hours > 0 && hours < 1 / 60) return `${Math.round(hours * 3600)} sec`;   // under a minute: seconds
    const total = Math.round(hours * 60), h = Math.floor(total / 60), m = total % 60;
    const hour_part = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
    const min_part = m ? `${m} min` : "";
    return [hour_part, min_part].filter(Boolean).join(" ") || "0 min";
  }

  // "-4 MIN", "+1 HOUR": what a change of time looks like under the pocket watch
  function cost_label(hours, sign = "-") {
    return sign + duration_words(hours).toUpperCase().replace("HOURS", "HRS");
  }

  // Costs (events, pickups) and gains (roads) are wound onto the watch over a
  // moment, not all at once. show pops the amount up under the watch.
  function spend_hours(h, show) {
    if (h <= 0) return;
    state.pending_hours += h;
    if (show) horde_clock.show_cost(cost_label(h, "-"));
  }
  function gain_hours(h, show) {
    if (h <= 0) return;
    state.pending_gain += h;
    if (show) horde_clock.show_cost(cost_label(h, "+"));
  }

  function show_hint() {
    if (state.over) { hint_el.textContent = ""; return; }
    if (paused) { hint_el.textContent = PAUSED_HINT; return; }
    if (horde_clock.is_open()) return;   // the watch is showing its own hint
    if (tom_busy()) hint_el.textContent = state.tom.phase === "talk" ? "Choose before the fuses burn out." : "";
    else if (state.pending_choice) hint_el.textContent = "Choose what to do.";
    else if (state.choosing_road) hint_el.textContent = "Where to? Click a place on the map.";
    else if (state.node === "home" && state.area === "outside") {
      hint_el.textContent = "The gate leads on to the village. The path behind me goes back to the cabin.";
    }
    else if (state.node === "home") {
      hint_el.textContent = inventory.has("map") && map_wrap.hidden
        ? "My map shows the road west. To set off, I need to head outside and through the gate."
        : "Click items in your cabin to grab them.";
    }
    else hint_el.textContent = `Click a place ahead on the map to travel on. Each road gains you ${duration_words(ROAD_HOURS_GAINED)}.`;
  }

  // ---------- Arriving somewhere ----------

  function arrive(id) {
    const node = node_by_id[id];
    state.node = id;
    state.visited.push(id);
    hover_object = null;
    choices_el.innerHTML = "";
    set_story(node.name, node.story);

    state.grace_until = game_ms + ARRIVAL_GRACE_MS;   // give the place a moment to load before real time counts
    if (id === "paradise") return end_game("won");

    const ev = node.event;
    if (ev && ev.type === "hazard") {
      if (inventory.has(ev.avoid_with)) add_story(ev.pass, "good");
      else { add_story(ev.fail, "bad"); spend_hours(ev.delay_hours, true); }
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
          add_story(c.result, c.hours ? "bad" : "good");
          if (c.needs) inventory.remove(c.needs);
          render_satchel();
          spend_hours(c.hours, true);
          show_hint();
        });
        choices_el.appendChild(b);
      });
    }
    show_hint();
  }

  function travel_to(id) {
    if (paused || !reachable().includes(id)) return;
    // (the cabin door already makes sure you leave with your essentials)
    // the map opens to show the journey, and closes again on arrival if it was closed before
    // the map closes again on arrival if it was only opened to choose this road
    const map_auto = state.choosing_road ? state.choosing_road.map_auto : map_wrap.hidden;
    state.choosing_road = null;
    state.travel = { from: state.node, to: id, start: game_ms, map_auto, fade_start: null, arrived: false, stepping: false };
    if (map_wrap.hidden) set_map_open(true, true);
    gain_hours(ROAD_HOURS_GAINED, true);
    state.hours_passed += ROAD_TRAVEL_HOURS;
    choices_el.innerHTML = "";
    hint_el.textContent = "Travelling…";
  }

  // ---------- Endings ----------

  function end_game(result) {
    state.over = result;
    encounter.stop();
    state.travel = null;
    state.pending_choice = false;
    choices_el.innerHTML = "";
    const title = end_el.querySelector("h2");
    const body = end_el.querySelector("p");
    if (result === "won") {
      title.textContent = "You reached Paradise";
      body.textContent = `Hour ${Math.floor(state.hours_passed)}. Behind you, the shore goes quiet.`;
    } else {
      title.textContent = "Game over";
      body.textContent = "";
    }
    restart_el.textContent = result === "won" ? "Begin again" : "Restart";
    end_el.dataset.result = result;
    horde_clock.close();
    if (result === "lost") { pause_music(); stop_all_sfx(); ending_music.play(); }   // the music cuts out and the ending theme begins
    if (result === "lost" && state.node === "home" && state.area === "inside") {
      caught_cabin.play(() => { end_el.hidden = false; });   // caught in the cabin: the roof caves in
    } else if (result === "lost" && state.node === "home") {
      caught_outside.play(() => { end_el.hidden = false; });   // caught outside: the horde, then the tentacle
    } else {
      // no death animation for this place yet: straight to the Game over screen
      if (result === "lost") end_el.hidden = false;
      else setTimeout(() => { end_el.hidden = false; }, 600);   // reaching Paradise
    }
    show_hint();
  }

  function restart() {
    const was_over = state && state.over;
    caught_cabin.stop();
    caught_outside.stop();
    encounter.stop();
    ending_music.stop();
    if (was_over) resume_music();   // back from an ending: the music comes back
    state = new_state();
    set_canteen_full(false);
    set_paused(false);
    horde_clock.reset(START_HOURS_LEFT);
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
    render_debug_timer();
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
    if (state.node !== "home" || state.over || state.area_fade || tom_busy()) return null;
    if (state.area === "outside") {
      return cabin_outside.OBJECTS.find((o) => p.x >= o.box[0] && p.x <= o.box[0] + o.box[2] && p.y >= o.box[1] && p.y <= o.box[1] + o.box[3]) || null;
    }
    // check small things first so they win over the big bed and door
    return [...HOME_OBJECTS]
      .filter((o) => !state.removed.includes(o.id))
      .sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3])
      .find((o) => p.x >= o.box[0] && p.x <= o.box[0] + o.box[2] && p.y >= o.box[1] && p.y <= o.box[1] + o.box[3]) || null;
  }

  // The map is for looking at until you leave through something that leads on (the gate):
  // only then can you click a place to travel there. Leaving opens the map even without the
  // map item; the item is what lets you open it whenever you like and read the place names.
  // Places that don't have their own scene yet still let you travel straight from the map.
  function can_pick_road() {
    return !!state.choosing_road || state.node !== "home";
  }

  map_canvas.addEventListener("pointermove", (e) => {
    const n = node_at(to_canvas(map_canvas, e, MAP_W, MAP_H));
    const changed = (n ? n.id : null) !== hover_node;
    hover_node = n ? n.id : null;
    map_canvas.style.cursor = n && can_pick_road() ? "pointer" : "default";
    const known = inventory.has("map");   // without the map, places ahead have no names
    const name = n ? (known ? n.name : "Somewhere ahead") : "";
    map_canvas.title = name;
    if (!changed || paused) return;
    if (n && !can_pick_road()) hint_el.textContent = `${name}. I'll need to leave through the gate to get there.`;
    else if (n) hint_el.textContent = name;
    else show_hint();
  });

  map_canvas.addEventListener("click", (e) => {
    const n = node_at(to_canvas(map_canvas, e, MAP_W, MAP_H));
    if (n && can_pick_road()) travel_to(n.id);
  });

  scene_canvas.addEventListener("pointermove", (e) => {
    if (paused) { scene_canvas.style.cursor = "default"; return; }
    hover_object = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    scene_canvas.style.cursor = hover_object ? "pointer" : "default";
    if (hover_object && !state.pending_choice) {
      hint_el.textContent = hover_object.removable
        ? `${hover_object.name} · ${duration_words(pickup_minutes(hover_object.item) / 60)}`   // the cost, before you commit
        : (hover_object.id === "back" || (hover_object.id === "door" && has_essentials()))
          ? `${hover_object.name} · ${duration_words(DOOR_HOURS)}`
          : hover_object.name;
    }
    else show_hint();
  });

  scene_canvas.addEventListener("click", (e) => {
    if (paused) return;
    const obj = object_at(to_canvas(scene_canvas, e, SCENE_W, SCENE_H));
    if (!obj) return;
    if (obj.id === "door") {
      if (!has_essentials()) { add_story(ESSENTIALS_MESSAGE, "bad"); spend_minutes(ACTION_MINUTES.glance); }
      else go_to_area("outside");   // no journal entry: you simply step outside
      return;
    }
    if (obj.id === "back") { go_to_area("inside"); return; }
    if (obj.id === "signpost") { add_story(SIGNPOST_TEXT); spend_minutes(ACTION_MINUTES.read_sign); return; }
    if (obj.id === "tentacle") { add_story(TENTACLE_TEXT); spend_minutes(ACTION_MINUTES.stare); return; }
    if (obj.id === "well") {
      if (!inventory.has("canteen")) { add_story(WELL_TEXT.no_canteen); spend_minutes(ACTION_MINUTES.well_try); }
      else if (state.canteen_full) { add_story(WELL_TEXT.already_full); play_sfx("nothing_more"); spend_minutes(ACTION_MINUTES.glance); }
      else { add_story(WELL_TEXT.fill, "good"); set_canteen_full(true); spend_minutes(ACTION_MINUTES.fill_canteen); }
      return;
    }
    if (obj.id === "gate") { choose_road(); return; }
    if (obj.removable) {
      // it only leaves the room if there's room to carry it
      if (take_item(obj.item)) {
        state.removed.push(obj.id);
        hover_object = null;
      }
    } else {
      const result = use_fixed_object(obj, state);
      add_story(result.text);
      if (result.used_up) play_sfx("nothing_more");
      // finding something costs its pickup time (take_item); anything else is a quick look
      if (!result.item) spend_minutes(ACTION_MINUTES.glance);
      else if (!take_item(result.item)) {
        // no room: leave it where it was, to come back for
        if (obj.id === "chest") state.chest_open = false;
        if (obj.id === "bed") state.found_coins = false;
        spend_minutes(ACTION_MINUTES.glance);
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

  // ---------- Tom Hale at the gate (tom_gate.js, encounter.js) ----------
  // The first time you step outside he walks down to you; you can't touch the gate, the path
  // back or the map until the encounter is over and he has walked off screen.
  const ENCOUNTER_MS_PER_HOUR = 60 * 1000;   // while choosing: 1 watch minute per second

  function tom_busy() {
    const p = state.tom.phase;
    return p === "approach" || p === "talk" || p === "leave";
  }

  function update_tom(now, dt) {
    if (state.over) return;
    if (state.tom.phase === "approach" && tom_gate.approach_done(now, state.tom)) {
      state.tom = { phase: "talk", start: now };
      hover_object = null;
      encounter.start(TOM_GATE, {
        now: () => game_ms,
        is_paused: () => paused,
        say: (text, cls) => add_story(text, cls),
        clear_choices: () => { choices_el.innerHTML = ""; },
        add_choice: (b) => choices_el.appendChild(b),
        click: () => play_sfx("choice_click"),
        has: (id) => inventory.has(id),
        weapon_in_hand: () => { const h = inventory.holding(); return !!h && ITEM_DEFS[h].weapon; },
        item_name: (id) => ITEM_DEFS[id].name,
        take_away: (id) => { inventory.remove(id); render_satchel(); },
        steal: () => {
          // from my pockets or backpack: never the map, the backpack itself, or what's in my hand
          const options = inventory.all_ids().filter((id) => id !== "map" && id !== "backpack" && id !== inventory.holding());
          if (!options.length) return null;
          const id = options[Math.floor(Math.random() * options.length)];
          inventory.remove(id); render_satchel();
          return id;
        },
        spend_minutes: (m) => spend_hours(m / 60, true),
        on_end: () => { state.tom = { phase: "leave", start: game_ms }; show_hint(); },
      });
      show_hint();
    }
    if (state.tom.phase === "talk") encounter.update(now, dt);
  }

  function tom_gone() {
    state.tom = { phase: "done" };
    show_hint();
  }

  // DEBUG: meet Tom again (when outside the cabin)
  window.debug_replay_tom = () => {
    if (state.over || state.node !== "home") return;
    encounter.stop();
    choices_el.innerHTML = "";
    state.tom = { phase: "waiting" };
    if (state.area === "outside") state.tom = { phase: "approach", start: game_ms };
    show_hint();
  };

  // ---------- Inside and outside the cabin ----------
  // A quick fade to black and back; the scene swaps over halfway through.

  function go_to_area(area) {
    if (state.area === area || state.area_fade) return;
    state.area_fade = { start: game_ms, to: area };
    if (state.choosing_road) {   // walked away instead of choosing a road
      if (state.choosing_road.map_auto) set_map_open(false);
      state.choosing_road = null;
    }
    hover_object = null;
    play_sfx("footstep");
    spend_hours(DOOR_HOURS, true);
  }

  function update_area_fade() {
    const f = state.area_fade;
    if (!f) return 0;
    const k = (game_ms - f.start) / AREA_FADE_MS;
    if (k >= 0.5 && state.area !== f.to) {
      state.area = f.to;
      if (f.to === "outside" && state.tom.phase === "waiting") state.tom = { phase: "approach", start: game_ms };
      show_hint();
    }
    if (k >= 1) { state.area_fade = null; return 0; }
    return k < 0.5 ? k * 2 : (1 - k) * 2;   // how dark: 0 -> 1 -> 0
  }

  // Travelling: the map shows the walk, then the scene dissolves out and in again.
  // The new place swaps in at the darkest point; then the map closes if it opened by itself.
  function update_travel(now) {
    const tr = state.travel;
    if (!tr) return 0;
    if (tr.fade_start === null) {
      if (!tr.stepping && now >= tr.start) { tr.stepping = true; play_sfx("travel_steps"); }
      if (now - tr.start < TRAVEL_MS + TRAVEL_HOLD_AFTER_MS) return 0;
      tr.fade_start = now;
    }
    const k = (now - tr.fade_start) / TRAVEL_FADE_MS;
    if (k >= 0.5 && !tr.arrived) {
      tr.arrived = true;
      arrive(tr.to);
      if (!state.travel) return 0;   // the journey ended the game (Paradise)
    }
    if (k >= 1) {
      state.travel = null;
      if (tr.map_auto) set_map_open(false);
      show_hint();
      return 0;
    }
    return k < 0.5 ? k * 2 : (1 - k) * 2;
  }

  function draw_area_fade(darkness) {
    if (darkness <= 0) return;
    const level = Math.round(darkness * 16);
    const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    for (let y = 0; y < SCENE_H; y++) for (let x = 0; x < SCENE_W; x++) if (BAYER[y & 3][x & 3] < level) rect(scene, x, y, 1, 1, INK);
  }

  // ---------- Time ----------
  // Two things wind the watch down:
  //  - real time: 15 real minutes = 1 in-game hour, but not while travelling,
  //    not for a few seconds after arriving, and not while paused;
  //  - costs (events, pickups): wound off over a moment.
  // Roads wind time back on, finishing as the journey does.
  const COST_RATE = 0.5 / TRAVEL_MS;               // in-game hours per real ms while a cost winds off
  const GAIN_RATE = ROAD_HOURS_GAINED / TRAVEL_MS; // ...and while time gained winds back on

  function update_time(dt) {
    if (state.over || window.intro_active || dt <= 0) return;
    state.played_ms += dt;
    let spent = 0;
    if (state.pending_gain > 0) {
      const step = Math.min(state.pending_gain, GAIN_RATE * dt);
      state.pending_gain -= step;
      state.hours_left = Math.min(horde_clock.MAX_HOURS - 0.001, state.hours_left + step);   // a full turn is the most it holds
    }
    if (state.pending_hours > 0) {
      const step = Math.min(state.pending_hours, COST_RATE * dt);
      state.pending_hours -= step;
      spent += step;
    } else if (state.tom.phase === "talk") {
      spent += dt / ENCOUNTER_MS_PER_HOUR;   // the watch races while you decide
    } else if (!state.travel && state.pending_gain <= 0 && game_ms >= state.grace_until) {
      spent += dt / REAL_MS_PER_HOUR;
    }
    const hour_before = Math.floor(state.hours_passed);
    state.hours_left = Math.max(0, state.hours_left - spent);
    state.hours_passed += spent;
    if (Math.floor(state.hours_passed) !== hour_before) render_place_title();
    render_debug_timer();
    if (state.hours_left <= 0) end_game("lost");
  }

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

    const travel_dark = update_travel(now);
    update_tom(now, paused ? 0 : dt);
    update_time(paused ? 0 : dt);
    horde_clock.set_hours_left(state.hours_left);
    horde_clock.update(now);
    draw_map(now);
    draw_scene(now);
    draw_area_fade(Math.max(update_area_fade(), travel_dark));
    requestAnimationFrame(frame);
  }

  // DEBUG ONLY: run out of time right now, to see the death screen wherever you are
  document.getElementById("debug_time_zero").addEventListener("click", (e) => {
    e.target.blur();
    if (state.over || window.intro_active) return;
    set_paused(false);
    state.pending_hours = 0; state.pending_gain = 0;
    state.hours_left = 0;
    horde_clock.set_hours_left(0);
    render_debug_timer();
    end_game("lost");
  });

  // DEBUG ONLY: skip ahead as if that many real minutes had passed
  document.getElementById("debug_skip").addEventListener("click", (e) => {
    const gain = Number(e.target.dataset.gain);   // DEBUG: give myself more time on the watch
    if (gain) {
      e.target.blur();
      if (!state.over && !window.intro_active) {   // instant, unlike road gains which wind on
        state.hours_left = Math.min(horde_clock.MAX_HOURS - 0.001, state.hours_left + gain / 60);
        horde_clock.show_cost(cost_label(gain / 60, "+"));
        render_debug_timer();
      }
      return;
    }
    const minutes = Number(e.target.dataset.minutes);
    if (!minutes || state.over || window.intro_active) return;
    e.target.blur();   // so Space still pauses rather than pressing the button again
    state.played_ms += minutes * 60 * 1000;
    spend_hours((minutes * 60 * 1000) / REAL_MS_PER_HOUR);
  });

  // debug hook: wind the watch down to a given number of hours left (debug.js)
  window.debug_set_hours_left = (hours) => {
    if (state.over || state.hours_left - state.pending_hours <= hours) return;
    spend_hours(state.hours_left - state.pending_hours - hours);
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
