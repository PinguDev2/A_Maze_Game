// World's End - background music and the mute button.
// Kept in its own file so the music can be swapped or tuned without touching game.js.

const MUSIC_SRC = "audio/cold_raindrops.mp3";
const MUSIC_VOLUME = 0.18;        // 0 to 1. Kept low so the music sits behind the story.
const MUSIC_FADE_MS = 4000;       // fade in slowly when the music first starts
const MUSIC_MUTE_KEY = "worlds_end_music_muted";

const music = new Audio(MUSIC_SRC);
music.loop = true;
music.preload = "auto";
music.volume = 0;

let music_muted = false;
let music_started = false;
let music_fade_timer = null;

try { music_muted = localStorage.getItem(MUSIC_MUTE_KEY) === "1"; } catch (e) { /* storage blocked */ }

function fade_music_in() {
  clearInterval(music_fade_timer);
  const start_time = performance.now();
  const start_volume = music.volume;
  music_fade_timer = setInterval(() => {
    const k = Math.min(1, (performance.now() - start_time) / MUSIC_FADE_MS);
    music.volume = start_volume + (MUSIC_VOLUME - start_volume) * k;
    if (k >= 1) clearInterval(music_fade_timer);
  }, 50);
}

// Browsers block sound until the player has clicked or pressed a key,
// so the music starts on the first interaction with the page.
function start_music() {
  if (music_started || music_muted) return;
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

function toggle_music() {
  music_muted = !music_muted;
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

document.getElementById("mute").addEventListener("click", (e) => {
  e.stopPropagation();
  toggle_music();
});
document.addEventListener("pointerdown", start_music);
document.addEventListener("keydown", start_music);
update_mute_button();
