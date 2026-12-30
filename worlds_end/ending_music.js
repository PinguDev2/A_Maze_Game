// World's End - music for the endings. Starts the moment a death cutscene begins
// (the normal music cuts out) and fades away over the Game over screen.
// Follows the music slider and mute button, since it is music, not a sound effect.

const ENDING_TRACKS = {
  ending_a_funeral_organ: "A: Funeral organ",
  ending_b_death_knell: "B: Death knell",
  ending_c_rising_dread: "C: Rising dread",
  ending_d_choir_of_the_deep: "D: Choir of the deep",
};
const DEFAULT_ENDING_TRACK = "ending_b_death_knell";
const ENDING_GAIN = 1.5;   // a little louder than the background music: it's the climax

const ending_music = (() => {
  const tracks = {};
  for (const name of Object.keys(ENDING_TRACKS)) {
    const a = new Audio(`audio/${name}.mp3`);
    a.preload = "auto";
    tracks[name] = a;
  }
  let chosen = DEFAULT_ENDING_TRACK;   // the debug menu can try the others until reload

  function volume() { return Math.min(1, perceived_volume(music_volume) * ENDING_GAIN); }

  function stop() {
    Object.values(tracks).forEach((a) => { a.pause(); a.currentTime = 0; });
  }

  function play() {
    stop();
    if (music_muted) return;
    const a = tracks[chosen];
    a.volume = volume();
    a.play().catch(() => {});
  }

  // debug: pick a track and hear it straight away
  function choose(name) {
    if (!tracks[name]) return;
    chosen = name;
    stop();
    const a = tracks[name];
    a.volume = volume();
    a.play().catch(() => {});
  }

  return { play, stop, choose, chosen: () => chosen };
})();
