// World's End - sound effects and the SFX button.
// Separate from music.js so players can turn effects and music up or down on their own.

const SFX_DEFAULT_VOLUME = 0.5;
const SFX_MUTE_KEY = "worlds_end_sfx_muted";
const SFX_VOLUME_KEY = "worlds_end_sfx_volume";

const sfx_sounds = {
  textbox_open: new Audio("audio/textbox_open.mp3"),
  text: new Audio("audio/text.mp3"),     // loops while text is being typed
};
sfx_sounds.text.loop = true;
Object.values(sfx_sounds).forEach((a) => { a.preload = "auto"; });

let sfx_muted = false;
let sfx_volume = SFX_DEFAULT_VOLUME;

try {
  sfx_muted = localStorage.getItem(SFX_MUTE_KEY) === "1";
  const saved = parseFloat(localStorage.getItem(SFX_VOLUME_KEY));
  if (!isNaN(saved)) sfx_volume = Math.min(1, Math.max(0, saved));
} catch (e) { /* storage blocked */ }

function apply_sfx_volume() {
  Object.values(sfx_sounds).forEach((a) => { a.volume = sfx_volume; });
}

// One-off sound, restarted from the beginning each time
function play_sfx(name) {
  if (sfx_muted) return;
  const a = sfx_sounds[name];
  a.currentTime = 0;
  a.play().catch(() => {});
}

// Typing sound: starts with the first letter and stops when the text is done
let typing_sound_on = false;
function start_typing_sound() {
  typing_sound_on = true;
  if (sfx_muted) return;
  sfx_sounds.text.currentTime = 0;
  sfx_sounds.text.play().catch(() => {});
}
function stop_typing_sound() {
  typing_sound_on = false;
  sfx_sounds.text.pause();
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
  if (muted) sfx_sounds.text.pause();
  else if (typing_sound_on) sfx_sounds.text.play().catch(() => {});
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
