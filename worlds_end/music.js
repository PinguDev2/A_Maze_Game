// World's End - background music and the mute button.
// Kept in its own file so the music can be swapped or tuned without touching game.js.

const MUSIC_SRC = "audio/cold_raindrops.mp3";
const MUSIC_DEFAULT_VOLUME = 0.25; // slider position, 0 to 1. Plays at about 6% (see perceived_volume).
const MUSIC_FADE_MS = 4000;       // fade in slowly when the music first starts
const MUSIC_MUTE_KEY = "worlds_end_music_muted";
const MUSIC_VOLUME_KEY = "worlds_end_music_volume";

const music = new Audio(MUSIC_SRC);
music.loop = true;
music.preload = "auto";
music.volume = 0;

let music_muted = false;
let music_started = false;
let music_fade_timer = null;
let music_volume = MUSIC_DEFAULT_VOLUME;   // the volume the slider is set to

try {
  music_muted = localStorage.getItem(MUSIC_MUTE_KEY) === "1";
  const saved_volume = parseFloat(localStorage.getItem(MUSIC_VOLUME_KEY));
  if (!isNaN(saved_volume)) music_volume = Math.min(1, Math.max(0, saved_volume));
} catch (e) { /* storage blocked */ }

function fade_music_in() {
  clearInterval(music_fade_timer);
  const start_time = performance.now();
  const start_volume = music.volume;
  music_fade_timer = setInterval(() => {
    const k = Math.min(1, (performance.now() - start_time) / MUSIC_FADE_MS);
    music.volume = start_volume + (perceived_volume(music_volume) - start_volume) * k;
    if (k >= 1) clearInterval(music_fade_timer);
  }, 50);
}

// Browsers block sound until the player has clicked or pressed a key,
// so the music starts on the first interaction with the page.
function start_music() {
  if (music_started || music_muted || window.intro_active) return;
  music.play().then(() => {
    music_started = true;
    fade_music_in();
  }).catch(() => { /* still blocked; try again on the next interaction */ });
}

function update_mute_button() {
  const button = document.getElementById("mute");
  button.classList.toggle("muted", music_muted);
  button.setAttribute("aria-pressed", music_muted ? "true" : "false");
  button.title = music_muted ? "Unmute music" : "Mute music";
}

function set_muted(muted) {
  music_muted = muted;
  try { localStorage.setItem(MUSIC_MUTE_KEY, music_muted ? "1" : "0"); } catch (e) { /* storage blocked */ }
  if (music_muted) {
    clearInterval(music_fade_timer);
    music.pause();
  } else if (music_started) {
    music.play().catch(() => {});
  } else {
    start_music();
  }
  update_mute_button();
}

function toggle_music() {
  set_muted(!music_muted);
}

// Dragging the slider changes the volume straight away (no fade),
// and turning it up while muted unmutes the music.
function on_volume_input() {
  music_volume = parseFloat(volume_slider.value);
  try { localStorage.setItem(MUSIC_VOLUME_KEY, String(music_volume)); } catch (e) { /* storage blocked */ }
  if (music_started) {
    clearInterval(music_fade_timer);
    music.volume = perceived_volume(music_volume);
  }
  if (music_muted && music_volume > 0) set_muted(false);
}

const volume_slider = document.getElementById("volume");
volume_slider.value = music_volume;
volume_slider.addEventListener("input", on_volume_input);
volume_slider.addEventListener("pointerdown", (e) => e.stopPropagation());

document.getElementById("mute").addEventListener("click", (e) => {
  e.stopPropagation();
  toggle_music();
});
document.addEventListener("pointerdown", start_music);
document.addEventListener("keydown", start_music);
update_mute_button();

// Used by the cutscene: the music pauses during it and carries on afterwards
function pause_music() {
  clearInterval(music_fade_timer);
  music.pause();
}
function resume_music() {
  if (music_muted) return;
  if (music_started) music.play().catch(() => {});
  else start_music();
}
