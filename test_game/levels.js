// Level data, kept separate from game code so new levels are just new entries.
//
// Map legend (one character per tile, rows run front-to-back):
//   .  floor
//   #  tall block (can't walk on it, blocks the view)
//   P  floor where the player spawns
//
// A level with locked: true shows in the level select but can't be played yet.

const LEVELS = [
  {
    name: "Tutorial",
    map: [
      ".....",
      ".###.",
      ".###.",
      ".###.",
      "....P",
    ],
  },
  {
    name: "Coming soon",
    locked: true,
  },
];
