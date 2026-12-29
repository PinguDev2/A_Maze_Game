// horde_clock.js - the pocket watch that counts down until the horde catches you.
//
// A small watch sits in the bottom-right of the journal. Hover it, click it or
// press T to bring up the full watch over the scene. Mist fills the time that has
// already passed; the hand moves towards XII, where the horde arrives.
//
// The game owns the time: it calls horde_clock.set_hours_left() every frame and
// horde_clock.update() to draw. This file only draws, ticks and handles hovering.

const horde_clock = (() => {
  const MAX_HOURS = 12;             // a full turn of the hand: the most time the watch can hold
  const BIG_W = 88, BIG_H = 104, BIG_SCALE = 3;
  const MINI_W = 30, MINI_H = 34, MINI_SCALE = 2;
  const FINAL_HOUR = 1;             // below this the small watch ticks aggressively
  const HINT_TEXT = "Pocket Watch: It's counting down.";
  const NUMERALS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  const GLYPHS = {
    I: ["#", "#", "#", "#", "#"],
    V: ["#.#", "#.#", "#.#", "#.#", ".#."],
    X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  let hours_left = MAX_HOURS, last_hours = MAX_HOURS;
  let seconds = 0, next_tick = 0, next_spin_tick = 0, spin_until = 0;
  let hovering = false, pinned = false;
  let corner, mini, big, popup, mini_g, big_g;
  let on_close = () => {};

  // ---------- drawing helpers ----------

  function disk(g, cx, cy, r0, r1, color, density = 1) {
    for (let y = Math.floor(cy - r1); y <= cy + r1; y++)
      for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d >= r0 && d < r1 && BAYER[y & 3][x & 3] < density * 16) rect(g, x, y, 1, 1, color);
      }
  }

  function numeral(g, text, cx, cy) {
    const width = [...text].reduce((w, ch) => w + GLYPHS[ch][0].length, 0) + text.length - 1;
    let x = Math.round(cx - width / 2);
    for (const ch of text) { sprite(g, GLYPHS[ch], x, Math.round(cy - 2), INK); x += GLYPHS[ch][0].length + 1; }
  }

  function hand_angle(hours) { return ((12 - hours) / 12) * Math.PI * 2; }

  // mist over the time already passed: from I round to the hand
  function draw_mist(g, cx, cy, radius, t, max_density) {
    const hand_pos = 12 - hours_left;
    for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
        if (d > radius || d < 2) continue;
        const pos = ((Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 12;
        const drift = Math.sin(t * 0.8 + d * 0.3) * 0.15;
        const behind = hand_pos - pos;
        const density = pos >= 0.55 && behind > 0 ? Math.min(max_density, (behind + drift) / 0.5 * max_density) : 0;
        if (BAYER[y & 3][x & 3] < density * 16) rect(g, x, y, 1, 1, INK);
      }
  }

  function trembling_angle(t) {
    let a = hand_angle(hours_left);
    if (hours_left < 1.5 && hours_left > 0) a += Math.sin(t * 45) * 0.03;
    return a;
  }

  // the full watch (88x104)
  function draw_big(g, t) {
    const cx = 44, cy = 60;
    g.clearRect(0, 0, BIG_W, BIG_H);
    disk(g, cx, cy - 45, 2, 6.5, PAPER); rect(g, cx - 4, cy - 42, 9, 7, PAPER);   // paper edge, so it reads on dark
    disk(g, cx, cy, 0, 38, PAPER);
    disk(g, cx, cy - 45, 3, 5, INK);                                               // bow
    rect(g, cx - 3, cy - 41, 7, 5, INK);                                           // crown
    disk(g, cx, cy, 0, 36, INK);
    disk(g, cx, cy, 0, 33, PAPER);
    disk(g, cx, cy, 31, 32, INK, 0.5);
    NUMERALS.forEach((n, i) => numeral(g, n, cx + Math.sin(i / 12 * Math.PI * 2) * 25, cy - Math.cos(i / 12 * Math.PI * 2) * 25));
    draw_mist(g, cx, cy, 30.5, t, 0.9);

    const a = trembling_angle(t);
    // paper halo so the hand stays visible against the mist
    line(g, cx - 2, cy - 2, Math.round(cx - 2 + Math.sin(a) * 18), Math.round(cy - 2 - Math.cos(a) * 18), PAPER, null, 5);
    disk(g, cx + Math.sin(a) * 21, cy - Math.cos(a) * 21, 0, 4.4, PAPER);
    disk(g, cx, cy, 0, 4.5, PAPER);
    const s = (seconds % 60) / 60 * Math.PI * 2;                                   // dotted second hand
    line(g, cx, cy, Math.round(cx + Math.sin(s) * 27), Math.round(cy - Math.cos(s) * 27), INK, [2, 1], 1);
    line(g, cx, cy, Math.round(cx - Math.sin(s) * 6), Math.round(cy + Math.cos(s) * 6), INK, null, 1);
    line(g, cx - 1, cy - 1, Math.round(cx - 1 + Math.sin(a) * 18), Math.round(cy - 1 - Math.cos(a) * 18), INK, null, 3);
    disk(g, cx + Math.sin(a) * 21, cy - Math.cos(a) * 21, 0, 3.2, INK);
    rect(g, cx - 2, cy - 2, 5, 5, INK); rect(g, cx, cy, 1, 1, PAPER);
  }

  // the small watch for the journal corner (30x34): hour marks instead of numerals
  function draw_mini(g, t) {
    const cx = 15, cy = 20;
    g.clearRect(0, 0, MINI_W, MINI_H);
    disk(g, cx, 4, 1, 4.5, PAPER); rect(g, cx - 3, 5, 7, 5, PAPER);
    disk(g, cx, 4, 1.6, 3.2, INK); rect(g, cx - 2, 6, 5, 3, INK);
    disk(g, cx, cy, 0, 14.5, PAPER);
    disk(g, cx, cy, 0, 13.5, INK);
    disk(g, cx, cy, 0, 12, PAPER);
    draw_mist(g, cx, cy, 11.5, t, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, big_mark = i % 3 === 0;
      const x = Math.round(cx + Math.sin(a) * 10 - 0.5), y = Math.round(cy - Math.cos(a) * 10 - 0.5);
      rect(g, x - (big_mark ? 1 : 0), y - (big_mark ? 1 : 0), big_mark ? 2 : 1, big_mark ? 2 : 1, INK);
    }
    const a = trembling_angle(t);
    const hx = Math.round(cx + Math.sin(a) * 8), hy = Math.round(cy - Math.cos(a) * 8);
    line(g, cx - 1, cy - 1, hx - 1, hy - 1, PAPER, null, 4);
    line(g, cx, cy, hx, hy, INK, null, 2);
    rect(g, cx - 1, cy - 1, 3, 3, INK);
  }

  // ---------- ticking ----------

  let audio = null;
  function tick(volume, pitch = 1) {
    if (sfx_muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      const length = Math.floor(audio.sampleRate * 0.018);
      const buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 6);
      const src = audio.createBufferSource(); src.buffer = buffer;
      const filter = audio.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 3200 * pitch; filter.Q.value = 3;
      const gain = audio.createGain(); gain.gain.value = perceived_volume(sfx_volume) * volume * 0.6;
      src.connect(filter).connect(gain).connect(audio.destination); src.start();
    } catch (e) { /* audio isn't allowed until the player has clicked */ }
  }

  function in_final_hour() { return hours_left > 0 && hours_left <= FINAL_HOUR; }

  // a sharp jolt on the small watch, for each tick in the final hour
  function jolt() {
    const dx = Math.random() < 0.5 ? -1 : 1, dy = Math.random() < 0.5 ? -1 : 0;
    mini.style.transform = `translate(${dx * MINI_SCALE}px, ${dy * MINI_SCALE}px) rotate(${dx * 4}deg)`;
    setTimeout(() => { mini.style.transform = ""; }, 70);
  }

  // ---------- open and close ----------

  function is_open() { return hovering || pinned; }

  function refresh_open() {
    const open = is_open();
    document.body.classList.toggle("watch_open", open);
    if (open) document.getElementById("hint").textContent = HINT_TEXT;
    else on_close();
  }

  function toggle_pinned() { pinned = !pinned; refresh_open(); }

  // the big watch uses the largest whole-pixel scale (3x, 2x or 1x) that fits the scene,
  // leaving room for the PAUSED label when paused. Whole numbers keep the pixels square.
  let big_scale = 0;
  function fit_big(room_for_label) {
    const space = document.getElementById("scene").offsetHeight - (room_for_label ? 80 : 16);
    const scale = Math.max(1, Math.min(BIG_SCALE, Math.floor(space / BIG_H)));
    if (scale === big_scale) return;
    big_scale = scale;
    big.style.width = BIG_W * scale + "px"; big.style.height = BIG_H * scale + "px";
  }

  // ---------- public ----------

  function init() {
    // the belongings text on the left, the watch in the bottom-right corner
    const satchel_row = document.getElementById("satchel_row");
    const satchel_text = document.createElement("div");
    satchel_text.className = "satchel_text";
    while (satchel_row.firstChild) satchel_text.appendChild(satchel_row.firstChild);
    satchel_row.appendChild(satchel_text);
    // the buttons stay a direct child, so they can run along the bottom under the watch
    const buttons = satchel_text.querySelector(".panel_buttons");
    if (buttons) satchel_row.appendChild(buttons);

    corner = document.createElement("button");
    corner.type = "button"; corner.id = "watch_corner";
    corner.setAttribute("aria-label", "Pocket watch (T)");
    mini = document.createElement("canvas"); mini.id = "watch_mini";
    mini.width = MINI_W; mini.height = MINI_H;
    mini.style.width = MINI_W * MINI_SCALE + "px"; mini.style.height = MINI_H * MINI_SCALE + "px";
    corner.appendChild(mini);
    satchel_row.appendChild(corner);

    popup = document.createElement("div"); popup.id = "watch_popup";
    big = document.createElement("canvas"); big.id = "watch_big";
    big.width = BIG_W; big.height = BIG_H;
    big.style.width = BIG_W * BIG_SCALE + "px"; big.style.height = BIG_H * BIG_SCALE + "px";
    popup.appendChild(big);
    document.getElementById("scene_wrap").appendChild(popup);

    mini_g = mini.getContext("2d"); big_g = big.getContext("2d");

    corner.addEventListener("mouseenter", () => { hovering = true; refresh_open(); });
    corner.addEventListener("mouseleave", () => { hovering = false; refresh_open(); });
    corner.addEventListener("click", toggle_pinned);
    popup.addEventListener("click", () => { pinned = false; refresh_open(); });
  }

  // T toggles the big watch; Esc closes it. The game decides when keys count.
  function handle_key(e) {
    if (e.key === "t" || e.key === "T") { toggle_pinned(); return true; }
    if (e.key === "Escape" && pinned) { pinned = false; refresh_open(); return true; }
    return false;
  }

  function set_hours_left(h) { hours_left = Math.max(0, Math.min(MAX_HOURS - 0.001, h)); }

  let last_t = 0;
  function update(now) {
    const t = now / 1000;
    last_t = t;
    const final = in_final_hour();
    // the hand moved this frame (travel): a fast run of ticks
    if (hours_left < last_hours - 0.0001) spin_until = t + 0.1;
    if (hours_left > last_hours + 0.0001 && t > next_spin_tick) {   // winding back: a slower, lower click
      next_spin_tick = t + 0.09;
      if (is_open() || final) tick(0.5, 0.6);
    }
    last_hours = hours_left;
    if (t < spin_until && t > next_spin_tick) {
      next_spin_tick = t + 0.045; seconds += 4;
      if (is_open() || final) tick(0.7, 1.1);
    } else if (hours_left > 0 && t > next_tick) {
      next_tick = t + (hours_left > 3 ? 1 : hours_left > FINAL_HOUR ? 0.5 : 0.22);
      seconds++;
      if (final) { tick(0.9); jolt(); }                         // aggressive: always heard, the watch jolts
      else if (is_open()) tick(hours_left > 3 ? 0.25 : 0.45);   // otherwise you only hear it while looking
    }
    corner.classList.toggle("final_hour", final);
    draw_mini(mini_g, t);
    const paused = document.body.classList.contains("paused");
    if (is_open() || paused) fit_big(paused);
    if (is_open()) draw_big(big_g, t);
  }

  function reset(start_hours = MAX_HOURS - 0.001) {
    hours_left = last_hours = start_hours; seconds = 0; pinned = false; hovering = false;
    document.body.classList.remove("watch_open");
  }

  function set_on_close(fn) { on_close = fn; }

  function close() { pinned = false; hovering = false; refresh_open(); }

  // A time cost ("-5 MIN") pops up under the small watch and dissolves through the dither.
  function show_cost(text) {
    const pop = document.createElement("div");
    pop.className = "cost_pop";
    pop.textContent = text;
    corner.appendChild(pop);
    setTimeout(() => pop.remove(), 2000);
    jolt();
  }

  return { MAX_HOURS, show_cost, draw_big_now: () => draw_big(big_g, last_t), init, handle_key, set_hours_left, update, reset, close, set_on_close, is_open };
})();
