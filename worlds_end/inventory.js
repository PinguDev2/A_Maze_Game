// World's End - what the player carries, and the inventory screen (B).
//
//  - Carrying: one weapon or tool in hand (the axe, the knife).
//  - Map: kept in its own slot. Clicking it (or M) shows the map.
//  - Pockets: a small grid. 2 x 2 before you have a backpack.
//  - Backpack: a 5 x 5 grid. Once you have it, your 2 x 2 pockets sit beside
//    it, and items can be moved between the two.
//  - Drop: while holding an item, Drop throws it away.
// Every item takes its own number of squares (see items.js) and can be turned
// left or right to make it fit, like Resident Evil.

const PACK_SIZE = [5, 5];
const POCKETS_SIZE = [2, 2];            // before the backpack
const POCKETS_WITH_PACK = [2, 2];       // after the backpack (backpacks may change this later)

const inventory = (() => {
  // a container is a grid of squares holding { id, x, y, rot } entries
  function container(name, [w, h]) { return { name, w, h, items: [] }; }

  let has_backpack = false;
  let has_map = false;
  let carrying = null;
  let pockets = container("pockets", POCKETS_SIZE);
  let pack = null;
  let held = null;           // lifted item: { id, rot, from: { c, x, y, rot } | "carry" }
  let on_change = () => {};
  let on_map_click = () => {};
  let on_drop = () => {};
  const drop_el = document.getElementById("inv_drop");

  const screen = document.getElementById("inventory");
  const main_grid_el = document.getElementById("inv_grid");
  const pockets_grid_el = document.getElementById("inv_pockets");
  const pockets_card = document.getElementById("inv_pockets_card");
  const main_title = document.getElementById("inv_main_title");
  const carry_el = document.getElementById("inv_carry");
  const map_el = document.getElementById("inv_map");
  const info_el = document.getElementById("inv_info");
  const DEFAULT_INFO = "Click an item in your inventory to move or rotate it left or right.";

  let hover = null;          // { c, x, y } square under the mouse
  let hover_item = null;     // item under the mouse, for the grey description

  // which container each grid on screen shows: the big one is the backpack once
  // you have it (pockets before that); the small strip is the pockets
  function container_for(el) {
    if (el === main_grid_el) return has_backpack ? pack : pockets;
    return has_backpack ? pockets : null;
  }

  // ---------- Shape helpers ----------

  function dims(id, rot) {
    const [w, h] = ITEM_DEFS[id].size;
    return rot % 2 ? [h, w] : [w, h];
  }

  function fits(c, id, rot, x, y) {
    const [w, h] = dims(id, rot);
    if (x < 0 || y < 0 || x + w > c.w || y + h > c.h) return false;
    return c.items.every((e) => {
      const [ew, eh] = dims(e.id, e.rot);
      return x + w <= e.x || e.x + ew <= x || y + h <= e.y || e.y + eh <= y;
    });
  }

  // first free spot, trying it upright then turned
  function find_spot(c, id) {
    for (const rot of [0, 1]) {
      for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
        if (fits(c, id, rot, x, y)) return { x, y, rot };
      }
    }
    return null;
  }

  function place_anywhere(id, list) {
    for (const c of list) {
      const s = c && find_spot(c, id);
      if (s) { c.items.push({ id, ...s }); return true; }
    }
    return false;
  }

  // ---------- What the game uses ----------

  function all_ids() {
    const ids = [...pockets.items.map((e) => e.id), ...(pack ? pack.items.map((e) => e.id) : [])];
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
      pack = container("pack", PACK_SIZE);
      // the pockets become a strip beside the backpack; what was in them is re-packed
      const moving = pockets.items.map((e) => e.id);
      pockets = container("pockets", POCKETS_WITH_PACK);
      moving.forEach((m) => place_anywhere(m, [pockets, pack]));
      changed();
      return { ok: true };
    }
    if (def.slot === "map") { has_map = true; changed(); return { ok: true }; }
    if (def.weapon && !carrying) { carrying = id; changed(); return { ok: true }; }
    if (place_anywhere(id, [pack, pockets])) { changed(); return { ok: true }; }
    if (!has_backpack) {
      const [w, h] = def.size;
      const too_big = Math.max(w, h) > Math.max(...POCKETS_SIZE) || Math.min(w, h) > Math.min(...POCKETS_SIZE);
      return { ok: false, message: too_big
        ? `${def.name.charAt(0).toUpperCase() + def.name.slice(1)} won't fit in my pockets. I need something to carry it in.`
        : "My pockets are full. I need something to carry more in." };
    }
    return { ok: false, message: "There's no room left in my backpack or pockets. Maybe if I rearrange them (B)..." };
  }

  function remove(id) {
    if (carrying === id) { carrying = null; changed(); return; }
    for (const c of [pockets, pack]) {
      if (!c) continue;
      const i = c.items.findIndex((e) => e.id === id);
      if (i >= 0) { c.items.splice(i, 1); break; }
    }
    changed();
  }

  function reset() {
    has_backpack = false; has_map = false; carrying = null; held = null;
    pockets = container("pockets", POCKETS_SIZE);
    pack = null;
    close();
    changed();
  }

  // the lines shown under the journal
  function summary() {
    const hand = carrying ? ITEM_DEFS[carrying].name : "Nothing";
    const names = (c) => c.items.map((e) => ITEM_DEFS[e.id].name).join(", ") || "Empty";
    if (!has_backpack) return { hand, rest: `Pockets: ${names(pockets)}` };
    const n = pack.items.length;
    return { hand, rest: `Backpack: ${n} item${n === 1 ? "" : "s"} · Pockets: ${names(pockets)}` };
  }

  function changed() { render(); on_change(); }

  // ---------- The inventory screen ----------

  function is_open() { return !screen.hidden; }
  function open() { screen.hidden = false; render(); }
  function close() { if (held) put_back(); screen.hidden = true; }
  function toggle() { is_open() ? close() : open(); }

  // return a lifted item to where it came from (or anywhere it fits)
  function put_back() {
    if (!held) return;
    if (held.from === "carry") carrying = held.id;
    else if (held.from.c && fits(held.from.c, held.id, held.from.rot, held.from.x, held.from.y)) {
      held.from.c.items.push({ id: held.id, x: held.from.x, y: held.from.y, rot: held.from.rot });
    } else if (!place_anywhere(held.id, [pack, pockets])) {
      if (ITEM_DEFS[held.id].weapon && !carrying) carrying = held.id;
    }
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
    const url = c.toDataURL();
    icon_cache.set(key, url);
    return url;
  }

  function icon_img(id, rot) {
    const img = document.createElement("img");
    img.src = icon_for(id, rot);
    img.alt = ITEM_DEFS[id].name;
    return img;
  }

  function item_box(id, rot, x, y, cls) {
    const [w, h] = dims(id, rot);
    const el = document.createElement("div");
    el.className = "inv_item " + (cls || "");
    el.style.left = `calc(${x} * var(--cell))`;
    el.style.top = `calc(${y} * var(--cell))`;
    el.style.width = `calc(${w} * var(--cell))`;
    el.style.height = `calc(${h} * var(--cell))`;
    el.appendChild(icon_img(id, rot));
    return el;
  }

  function render_grid(el) {
    const c = container_for(el);
    el.querySelectorAll(".inv_item").forEach((n) => n.remove());
    if (!c) return;
    el.style.width = `calc(${c.w} * var(--cell))`;
    el.style.height = `calc(${c.h} * var(--cell))`;
    for (const e of c.items) el.appendChild(item_box(e.id, e.rot, e.x, e.y));
    if (held && hover && hover.c === c) {
      const ok = fits(c, held.id, held.rot, hover.x, hover.y);
      el.appendChild(item_box(held.id, held.rot, hover.x, hover.y, ok ? "ghost" : "ghost blocked"));
    }
  }

  function render() {
    if (!screen || screen.hidden) return;
    main_title.textContent = has_backpack ? "Backpack" : "Pockets";
    screen.querySelector(".inv_layout").classList.toggle("has_pack", has_backpack);
    pockets_card.hidden = !has_backpack;
    render_grid(main_grid_el);
    render_grid(pockets_grid_el);
    carry_el.innerHTML = "";
    if (carrying) carry_el.appendChild(icon_img(carrying, 0));
    carry_el.classList.toggle("can_drop", !!(held && ITEM_DEFS[held.id].weapon));
    document.getElementById("inv_carry_name").textContent = carrying ? ITEM_DEFS[carrying].name : "Empty hands";
    map_el.innerHTML = "";
    if (has_map) map_el.appendChild(icon_img("map", 0));
    map_el.disabled = !has_map;
    document.getElementById("inv_map_name").textContent = has_map ? "Open (M)" : "No map";
    drop_el.hidden = !held;
    info_el.textContent = held
      ? `Holding: ${ITEM_DEFS[held.id].name}. Click a space to put it down, Q / E to turn it, or Drop it.`
      : hover_item ? ITEM_DEFS[hover_item].hover : DEFAULT_INFO;
  }

  function cell_from_event(el, e) {
    const c = container_for(el);
    if (!c) return null;
    const r = el.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * c.w);
    const y = Math.floor(((e.clientY - r.top) / r.height) * c.h);
    if (x < 0 || y < 0 || x >= c.w || y >= c.h) return null;
    return { c, x, y };
  }

  function entry_at(cell) {
    return cell.c.items.find((e) => {
      const [w, h] = dims(e.id, e.rot);
      return cell.x >= e.x && cell.x < e.x + w && cell.y >= e.y && cell.y < e.y + h;
    });
  }

  for (const el of [main_grid_el, pockets_grid_el]) {
    el.addEventListener("pointermove", (e) => {
      const cell = cell_from_event(el, e);
      // aim with the middle of the held item, not its corner
      if (cell && held) {
        const [w, h] = dims(held.id, held.rot);
        cell.x = Math.min(cell.c.w - w, Math.max(0, cell.x - Math.floor((w - 1) / 2)));
        cell.y = Math.min(cell.c.h - h, Math.max(0, cell.y - Math.floor((h - 1) / 2)));
      }
      const same = cell && hover && cell.c === hover.c && cell.x === hover.x && cell.y === hover.y;
      hover = cell;
      const entry = cell && !held ? entry_at(cell) : null;
      const item = entry ? entry.id : null;
      if (!same || item !== hover_item) { hover_item = item; render(); }
    });
    el.addEventListener("pointerleave", () => { hover = null; hover_item = null; render(); });

    el.addEventListener("click", (e) => {
      const cell = cell_from_event(el, e);
      if (!cell) return;
      if (held) {
        const spot = hover && hover.c === cell.c ? hover : cell;
        if (fits(cell.c, held.id, held.rot, spot.x, spot.y)) {
          cell.c.items.push({ id: held.id, x: spot.x, y: spot.y, rot: held.rot });
          held = null;
          play_sfx("choice_click");
          changed();
        }
        return;
      }
      const entry = entry_at(cell);
      if (!entry) return;
      cell.c.items.splice(cell.c.items.indexOf(entry), 1);
      held = { id: entry.id, rot: entry.rot, from: { c: cell.c, x: entry.x, y: entry.y, rot: entry.rot } };
      hover_item = null;
      play_sfx("choice_click");
      render();
    });
  }

  // the Carrying slot: put a weapon in your hands, swapping with what's there
  carry_el.addEventListener("click", () => {
    if (held) {
      if (!ITEM_DEFS[held.id].weapon) { info_el.textContent = `I can't carry the ${ITEM_DEFS[held.id].name.toLowerCase()} in my hands like a weapon.`; return; }
      const previous = carrying;
      carrying = held.id;
      held = previous ? { id: previous, rot: 0, from: { c: null } } : null;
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
  carry_el.addEventListener("pointerenter", () => { if (!held) { hover_item = carrying; render(); } });
  carry_el.addEventListener("pointerleave", () => { hover_item = null; render(); });

  map_el.addEventListener("click", () => { if (has_map) { close(); on_map_click(); } });
  map_el.addEventListener("pointerenter", () => { if (!held) { hover_item = has_map ? "map" : null; render(); } });
  map_el.addEventListener("pointerleave", () => { hover_item = null; render(); });

  document.getElementById("inv_rotate_left").addEventListener("click", () => rotate(-1));
  document.getElementById("inv_rotate_right").addEventListener("click", () => rotate(1));
  document.getElementById("inv_close").addEventListener("click", close);
  // Drop: the held item leaves your inventory
  drop_el.addEventListener("click", () => {
    if (!held) return;
    const id = held.id;
    held = null;
    hover_item = null;
    play_sfx("choice_click");
    changed();
    on_drop(id);
  });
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
    set_on_drop(fn) { on_drop = fn; },
  };
})();
