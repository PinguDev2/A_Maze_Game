// World's End - what the player carries, and the backpack screen.
//
//  - Carrying: one weapon or tool in hand (the axe, the knife).
//  - Pockets: before you have a backpack you can only hold POCKET_SLOTS items.
//  - Backpack: a 6 x 6 grid, like Resident Evil. Every item takes its own
//    number of squares and can be turned left or right to make it fit.
//    Press B (or the Backpack button) to open it.
//  - Map: kept in its own slot beside the backpack. Clicking it (or M) shows the map.

const GRID_W = 6;
const GRID_H = 6;
const POCKET_SLOTS = 2;

const inventory = (() => {
  let has_backpack = false;
  let has_map = false;
  let pockets = [];          // item ids, before the backpack
  let carrying = null;       // item id in hand
  let grid = [];             // { id, x, y, rot }  rot 0-3, quarter turns to the right
  let held = null;           // item lifted out while rearranging: { id, rot, from }
  let on_change = () => {};
  let on_map_click = () => {};
  const map_el = document.getElementById("inv_map");

  const screen = document.getElementById("inventory");
  const grid_el = document.getElementById("inv_grid");
  const carry_el = document.getElementById("inv_carry");
  const info_el = document.getElementById("inv_info");
  let hover_cell = null;
  let hover_item = null;     // item under the mouse, for the grey description
  const DEFAULT_INFO = "Click an item to pick it up and move it.";

  // ---------- Shape helpers ----------

  function dims(id, rot) {
    const [w, h] = ITEM_DEFS[id].size;
    return rot % 2 ? [h, w] : [w, h];
  }

  // can `id` turned `rot` sit with its top-left at (x, y)? `ignore` is an entry to skip
  function fits(id, rot, x, y, ignore) {
    const [w, h] = dims(id, rot);
    if (x < 0 || y < 0 || x + w > GRID_W || y + h > GRID_H) return false;
    return grid.every((e) => {
      if (e === ignore) return true;
      const [ew, eh] = dims(e.id, e.rot);
      return x + w <= e.x || e.x + ew <= x || y + h <= e.y || e.y + eh <= y;
    });
  }

  // first free spot, trying it upright then turned
  function find_spot(id) {
    for (const rot of [0, 1]) {
      for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
        if (fits(id, rot, x, y)) return { x, y, rot };
      }
    }
    return null;
  }

  // ---------- What the game uses ----------

  function all_ids() {
    const ids = [...pockets, ...grid.map((e) => e.id)];
    if (carrying) ids.push(carrying);
    if (held) ids.push(held.id);
    return ids;
  }

  function has(id) {
    if (id === "backpack") return has_backpack;
    if (id === "map") return has_map;
    return all_ids().includes(id);
  }

  // Try to pick something up. Returns { ok, message } - message explains a refusal.
  function take(id) {
    const def = ITEM_DEFS[id];
    if (id === "backpack") {
      has_backpack = true;
      // whatever was in your pockets goes into the backpack
      const moving = pockets;
      pockets = [];
      moving.forEach((p) => { const s = find_spot(p); if (s) grid.push({ id: p, ...s }); else pockets.push(p); });
      changed();
      return { ok: true };
    }
    if (def.slot === "map") { has_map = true; changed(); return { ok: true }; }
    if (def.weapon && !carrying) { carrying = id; changed(); return { ok: true }; }
    if (!has_backpack) {
      if (pockets.length >= POCKET_SLOTS) {
        return { ok: false, message: "My hands are full. I need something to carry more in." };
      }
      pockets.push(id);
      changed();
      return { ok: true };
    }
    const spot = find_spot(id);
    if (!spot) return { ok: false, message: "There's no room left in my backpack. Maybe if I rearrange it (B)..." };
    grid.push({ id, ...spot });
    changed();
    return { ok: true };
  }

  function remove(id) {
    if (carrying === id) carrying = null;
    else if (pockets.includes(id)) pockets.splice(pockets.indexOf(id), 1);
    else { const i = grid.findIndex((e) => e.id === id); if (i >= 0) grid.splice(i, 1); }
    changed();
  }

  function reset() {
    has_backpack = false; has_map = false; pockets = []; carrying = null; grid = []; held = null;
    close();
    changed();
  }

  // a one-line summary for the panel under the journal
  function summary() {
    const hand = carrying ? ITEM_DEFS[carrying].name : "Nothing";
    if (!has_backpack) {
      const p = pockets.length ? pockets.map((id) => ITEM_DEFS[id].name).join(", ") : "Empty";
      return { hand, rest: `Pockets (${pockets.length}/${POCKET_SLOTS}): ${p}`, backpack: false };
    }
    const n = grid.length;
    return { hand, rest: `Backpack: ${n} item${n === 1 ? "" : "s"}`, backpack: true };
  }

  function changed() { render(); on_change(); }

  // ---------- The backpack screen ----------

  function is_open() { return !screen.hidden; }

  function open() {
    if (!has_backpack) return;
    screen.hidden = false;
    render();
  }

  function close() {
    if (held) put_back();
    screen.hidden = true;
  }

  function toggle() { is_open() ? close() : open(); }

  // return a lifted item to where it came from
  function put_back() {
    if (!held) return;
    if (held.from === "carry") carrying = held.id;
    else grid.push({ id: held.id, x: held.from.x, y: held.from.y, rot: held.from.rot });
    held = null;
  }

  function rotate(dir) {
    if (!held) return;
    held.rot = (held.rot + (dir > 0 ? 1 : 3)) % 4;
    render();
  }

  // the item's icon, turned to match its rotation
  const icon_cache = new Map();
  function icon_for(id, rot) {
    const key = id + rot;
    if (icon_cache.has(key)) return icon_cache.get(key);
    const [w, h] = ITEM_DEFS[id].size;
    const base = document.createElement("canvas");
    base.width = w * ICON_CELL; base.height = h * ICON_CELL;
    ITEM_DEFS[id].icon(base.getContext("2d"));
    const [rw, rh] = rot % 2 ? [base.height, base.width] : [base.width, base.height];
    const c = document.createElement("canvas");
    c.width = rw; c.height = rh;
    const g = c.getContext("2d");
    g.translate(rw / 2, rh / 2);
    g.rotate((rot * Math.PI) / 2);
    g.drawImage(base, -base.width / 2, -base.height / 2);
    icon_cache.set(key, c);
    return c;
  }

  function item_box(id, rot, x, y, cls) {
    const [w, h] = dims(id, rot);
    const el = document.createElement("div");
    el.className = "inv_item " + (cls || "");
    el.style.left = `calc(${x} * var(--cell))`;
    el.style.top = `calc(${y} * var(--cell))`;
    el.style.width = `calc(${w} * var(--cell))`;
    el.style.height = `calc(${h} * var(--cell))`;
    const icon = icon_for(id, rot);
    const img = document.createElement("img");
    img.src = icon.toDataURL();
    img.alt = ITEM_DEFS[id].name;
    el.appendChild(img);
    return el;
  }

  function render() {
    if (!screen || screen.hidden) return;
    grid_el.querySelectorAll(".inv_item").forEach((n) => n.remove());
    for (const e of grid) {
      const el = item_box(e.id, e.rot, e.x, e.y);
      el.title = ITEM_DEFS[e.id].name;
      grid_el.appendChild(el);
    }
    // the item you're holding, shown where it would land
    if (held && hover_cell) {
      const ok = fits(held.id, held.rot, hover_cell.x, hover_cell.y);
      grid_el.appendChild(item_box(held.id, held.rot, hover_cell.x, hover_cell.y, ok ? "ghost" : "ghost blocked"));
    }
    carry_el.innerHTML = "";
    if (carrying) {
      const img = document.createElement("img");
      img.src = icon_for(carrying, 0).toDataURL();
      img.alt = ITEM_DEFS[carrying].name;
      carry_el.innerHTML = "";
      carry_el.appendChild(img);
    }
    carry_el.classList.toggle("can_drop", !!(held && ITEM_DEFS[held.id].weapon));
    document.getElementById("inv_carry_name").textContent = carrying ? ITEM_DEFS[carrying].name : "Empty hands";
    map_el.innerHTML = "";
    if (has_map) {
      const img = document.createElement("img");
      img.src = icon_for("map", 0).toDataURL();
      img.alt = "Local map";
      map_el.appendChild(img);
    }
    map_el.disabled = !has_map;
    document.getElementById("inv_map_name").textContent = has_map ? "Open map (M)" : "No map";
    info_el.textContent = held
      ? `Holding: ${ITEM_DEFS[held.id].name}. Click a space to put it down. Q / E to turn it.`
      : hover_item ? ITEM_DEFS[hover_item].hover : DEFAULT_INFO;
  }

  function cell_from_event(e) {
    const r = grid_el.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * GRID_W);
    const y = Math.floor(((e.clientY - r.top) / r.height) * GRID_H);
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
    return { x, y };
  }

  function entry_at(cell) {
    return grid.find((e) => {
      const [w, h] = dims(e.id, e.rot);
      return cell.x >= e.x && cell.x < e.x + w && cell.y >= e.y && cell.y < e.y + h;
    });
  }

  grid_el.addEventListener("pointermove", (e) => {
    const cell = cell_from_event(e);
    // aim with the middle of the held item, not its corner
    if (cell && held) {
      const [w, h] = dims(held.id, held.rot);
      cell.x = Math.min(GRID_W - w, Math.max(0, cell.x - Math.floor((w - 1) / 2)));
      cell.y = Math.min(GRID_H - h, Math.max(0, cell.y - Math.floor((h - 1) / 2)));
    }
    const same = cell && hover_cell && cell.x === hover_cell.x && cell.y === hover_cell.y;
    hover_cell = cell;
    const entry = cell && !held ? entry_at(cell) : null;
    const item = entry ? entry.id : null;
    if (!same || item !== hover_item) { hover_item = item; render(); }
  });
  grid_el.addEventListener("pointerleave", () => { hover_cell = null; hover_item = null; render(); });
  carry_el.addEventListener("pointerenter", () => { hover_item = carrying; render(); });
  carry_el.addEventListener("pointerleave", () => { hover_item = null; render(); });
  map_el.addEventListener("pointerenter", () => { hover_item = has_map ? "map" : null; render(); });
  map_el.addEventListener("pointerleave", () => { hover_item = null; render(); });

  grid_el.addEventListener("click", (e) => {
    const cell = cell_from_event(e);
    if (!cell) return;
    if (held) {
      const spot = hover_cell || cell;
      if (fits(held.id, held.rot, spot.x, spot.y)) {
        grid.push({ id: held.id, x: spot.x, y: spot.y, rot: held.rot });
        held = null;
        play_sfx("choice_click");
        changed();
      }
      return;
    }
    const entry = entry_at(cell);
    if (!entry) return;
    grid.splice(grid.indexOf(entry), 1);
    held = { id: entry.id, rot: entry.rot, from: { x: entry.x, y: entry.y, rot: entry.rot } };
    play_sfx("choice_click");
    render();
  });

  // the Carrying slot: put a weapon in your hands, swapping with what's there
  carry_el.addEventListener("click", () => {
    if (held) {
      if (!ITEM_DEFS[held.id].weapon) { info_el.textContent = `I can't carry the ${ITEM_DEFS[held.id].name.toLowerCase()} in my hands like a weapon.`; return; }
      const previous = carrying;
      carrying = held.id;
      held = previous ? { id: previous, rot: 0, from: "carry_swap" } : null;
      if (held) held.from = find_spot_for_return(previous);
      play_sfx("choice_click");
      changed();
      return;
    }
    if (carrying) {
      held = { id: carrying, rot: 0, from: "carry" };
      carrying = null;
      play_sfx("choice_click");
      render();
    }
  });

  // after a swap, the old weapon is "held"; if the screen closes it goes to a free space
  function find_spot_for_return(id) {
    const s = find_spot(id);
    return s ? { x: s.x, y: s.y, rot: s.rot } : "carry";
  }

  map_el.addEventListener("click", () => { if (has_map) { close(); on_map_click(); } });
  document.getElementById("inv_rotate_left").addEventListener("click", () => rotate(-1));
  document.getElementById("inv_rotate_right").addEventListener("click", () => rotate(1));
  document.getElementById("inv_close").addEventListener("click", close);
  screen.addEventListener("click", (e) => { if (e.target === screen) close(); });

  document.addEventListener("keydown", (e) => {
    if (window.intro_active) return;
    const k = e.key.toLowerCase();
    if (k === "b") { toggle(); e.preventDefault(); }
    else if (is_open() && k === "escape") close();
    else if (is_open() && k === "q") rotate(-1);
    else if (is_open() && k === "e") rotate(1);
  });

  return {
    take, has, remove, reset, summary, all_ids, open, close, toggle, is_open,
    has_backpack: () => has_backpack,
    set_on_change(fn) { on_change = fn; },
    set_on_map_click(fn) { on_map_click = fn; },
  };
})();
