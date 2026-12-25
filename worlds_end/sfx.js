// World's End - sound effects and the SFX button.
// Separate from music.js so players can turn effects and music up or down on their own.

const SFX_DEFAULT_VOLUME = 0.35;   // slider position, 0 to 1. Plays at about 12% (see perceived_volume).
const SFX_MUTE_KEY = "worlds_end_sfx_muted";
const SFX_VOLUME_KEY = "worlds_end_sfx_volume";

// Every sound effect, with its own loudness (0 to 1) so they sit well together.
// To add one: drop an .mp3 into audio/ and add its name here.
const SFX_LIST = {
  textbox_open: 1,
  text: 1,              // loops while text is being typed
  tremor_rumble: 0.55,
  wood_crack: 0.8,
  debris_fall: 0.7,
  footstep: 0.6,
  curtain_swish: 0.8,
  wind_loop: 0.45,      // loops outdoors
  giant_step: 0.85,
  title_hit: 0.75,
  item_pickup: 0.6,
  pickup_1: 0.8,        // pickup drafts: satchel rustle, wooden knock, muted chime, 1-bit blip
  pickup_2: 0.8,
  pickup_3: 0.7,
  pickup_4: 0.6,
  choice_click: 0.6,
  travel_steps: 0.7,
};
const SFX_LOOPS = ["text", "wind_loop"];

const sfx_sounds = {};
for (const name of Object.keys(SFX_LIST)) {
  const a = new Audio(`audio/${name}.mp3`);
  a.preload = "auto";
  a.loop = SFX_LOOPS.includes(name);
  sfx_sounds[name] = a;
}

let sfx_muted = false;
let sfx_volume = SFX_DEFAULT_VOLUME;

try {
  sfx_muted = localStorage.getItem(SFX_MUTE_KEY) === "1";
  const saved = parseFloat(localStorage.getItem(SFX_VOLUME_KEY));
  if (!isNaN(saved)) sfx_volume = Math.min(1, Math.max(0, saved));
} catch (e) { /* storage blocked */ }

function apply_sfx_volume() {
  for (const [name, a] of Object.entries(sfx_sounds)) a.volume = perceived_volume(sfx_volume) * SFX_LIST[name];
}

// One-off sound, restarted from the beginning each time
function play_sfx(name) {
  if (sfx_muted) return;
  const a = sfx_sounds[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}

// Looping sounds (typing, wind): keep track of which should be playing,
// so turning SFX back on resumes them.
const loops_on = new Set();
function start_sfx_loop(name) {
  loops_on.add(name);
  if (sfx_muted) return;
  const a = sfx_sounds[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}
function stop_sfx_loop(name) {
  loops_on.delete(name);
  sfx_sounds[name].pause();
}
function stop_all_sfx() {
  for (const name of [...loops_on]) stop_sfx_loop(name);
  Object.values(sfx_sounds).forEach((a) => a.pause());
}
function start_typing_sound() { start_sfx_loop("text"); }
function stop_typing_sound() { stop_sfx_loop("text"); }

// Which sound plays when an item is taken (chosen from the debug menu for now)
const PICKUP_KEY = "worlds_end_pickup_sound";
let pickup_sound = "pickup_1";
try { pickup_sound = localStorage.getItem(PICKUP_KEY) || "pickup_1"; } catch (e) { /* storage blocked */ }
if (!SFX_LIST[pickup_sound]) pickup_sound = "pickup_1";

function play_pickup_sound() { play_sfx(pickup_sound); }
function choose_pickup_sound(name) {
  pickup_sound = name;
  try { localStorage.setItem(PICKUP_KEY, name); } catch (e) { /* storage blocked */ }
  play_sfx(name);
}

function update_sfx_button() {
  const button = document.getElementById("sfx");
  button.classList.toggle("muted", sfx_muted);
  button.setAttribute("aria-pressed", sfx_muted ? "true" : "false");
  button.title = sfx_muted ? "Turn sound effects on" : "Turn sound effects off";
}

function set_sfx_muted(muted) {
  sfx_muted = muted;
  try { localStorage.setItem(SFX_MUTE_KEY, muted ? "1" : "0"); } catch (e) { /* storage blocked */ }
  if (muted) Object.values(sfx_sounds).forEach((a) => a.pause());
  else loops_on.forEach((name) => sfx_sounds[name].play().catch(() => {}));
  update_sfx_button();
}

const sfx_slider = document.getElementById("sfx_volume");
sfx_slider.value = sfx_volume;
sfx_slider.addEventListener("input", () => {
  sfx_volume = parseFloat(sfx_slider.value);
  try { localStorage.setItem(SFX_VOLUME_KEY, String(sfx_volume)); } catch (e) { /* storage blocked */ }
  apply_sfx_volume();
  if (sfx_muted && sfx_volume > 0) set_sfx_muted(false);
});
sfx_slider.addEventListener("pointerdown", (e) => e.stopPropagation());

document.getElementById("sfx").addEventListener("click", (e) => {
  e.stopPropagation();
  set_sfx_muted(!sfx_muted);
});

apply_sfx_volume();
update_sfx_button();
