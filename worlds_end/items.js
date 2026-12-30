// World's End - every item the player can pick up.
//
// Each item has:
//   name    - short name shown in lists
//   weapon  - true if it can go in the "Carrying" slot
//   size    - [width, height] in backpack grid squares (before rotating)
//   journal - the entry written when the player picks it up:
//             title, text, and a grey note underneath
//   icon    - draws the item for the backpack, in a box of size * ICON_CELL pixels
//   hover   - grey description shown under the backpack grid when hovered
//   pickup_minutes - (optional) how long it takes to pick up, in minutes on the
//             pocket watch. If left out, it's worked out from the size: bigger
//             items take longer.
//
// To add an item: add an entry here, then place it in the world
// (HOME_OBJECTS in scenes.js, or a "find" event in world_map.js).

const ICON_CELL = 12;   // pixels per backpack square in an item's icon
const PICKUP_MINUTES_PER_SQUARE = 1;   // gentle for now: a 1x1 letter takes 1 min, the 2x3 coat 6 min (pocket watch time)

const ITEM_DEFS = {
  axe: {
    name: "Axe", weapon: true, size: [1, 3],
    hover: "My trusty axe. Had this for years. A weapon and a tool.",
    journal: {
      title: "My Trusty Axe",
      text: "It ain't much. But I know wherever I am going, I will need this.",
      note: "Axe: A weapon and a tool.",
    },
    icon(g) {
      const shape = [[3, 2, 4, 1], [1, 3, 6, 9], [3, 12, 4, 1], [7, 4, 4, 6], [7, 10, 2, 22], [7, 32, 3, 3]];
      for (const [x, y, w, h] of shape) rect(g, x, y, w, h, PAPER);
      rect(g, 0, 5, 1, 5, PAPER);                    // curved edge
      dither(g, 3, 4, 3, 7, 1, INK);
      rect(g, 6, 3, 1, 9, INK);
      rect(g, 8, 6, 1, 2, INK);                      // eye
      rect(g, 7, 20, 2, 1, INK); rect(g, 7, 23, 2, 1, INK);   // grip wrap
    },
  },
  backpack: {
    name: "Backpack", weapon: false, size: [2, 2],
    hover: "My old backpack. It's seen better days.",
    journal: {
      title: "My Backpack",
      text: "It's seen better days, but this backpack will be critical to my days ahead.",
      note: "Backpack: Increases the amount of items you can carry.\nPress \"B\" to open your backpack.",
    },
    icon(g) {
      outline(g, 3, 4, 18, 18, PAPER);
      rect(g, 3, 4, 18, 7, PAPER);
      rect(g, 11, 9, 2, 3, INK);
      rect(g, 8, 1, 8, 2, PAPER);
    },
  },
  map: {
    name: "Local map", weapon: false, size: [4, 1],
    hover: "A map of the area. Critical for me to plot my way West.",
    journal: {
      title: "Local Map",
      text: "This map shows me a layout of the local area. This should give me some direction to know where I am going.",
      note: "Map: Press \"M\" to see a map of the area and plot where you will go.",
    },
    icon(g) {
      // a rolled-up sheet of paper, lying on its side
      rect(g, 3, 3, 40, 7, PAPER);                    // the roll
      rect(g, 3, 3, 40, 1, INK);                      // top shadow line
      dither(g, 4, 7, 38, 2, 1, INK);                 // shading underneath
      rect(g, 42, 2, 4, 9, PAPER);                    // the rolled end
      rect(g, 43, 4, 2, 5, INK);                      // the hollow of the roll
      rect(g, 44, 5, 1, 3, PAPER);
      rect(g, 30, 10, 14, 2, PAPER);                  // loose edge of the sheet
      line(g, 30, 10, 44, 10, INK);
      rect(g, 2, 4, 1, 5, PAPER);                     // far end
    },
  },
  lantern: {
    name: "Oil lantern", weapon: false, size: [1, 2],
    hover: "My oil lantern. Half full. It'll see me through a few dark nights.",
    journal: {
      title: "My Lantern",
      text: "Half full of oil, the glass smoky from years of use. The nights out there will be long.",
      note: "Lantern: Lights the way on dark roads.",
    },
    icon(g) {
      rect(g, 4, 1, 4, 2, PAPER);
      outline(g, 2, 4, 8, 15, PAPER);
      dither(g, 3, 6, 6, 11, 2, PAPER);
      rect(g, 1, 19, 10, 3, PAPER);
    },
  },
  canteen: {
    name: "Water canteen (empty)", weapon: false, size: [1, 2],
    hover: "Water canteen (empty)",   // name and hover change when it's filled at the well (game.js)
    journal: {
      title: "Water Canteen",
      text: "Dented tin with a cork stopper, and a strap worn soft. Empty, but there's the well outside.",
      note: "Canteen: Fill it at a well.",
    },
    icon(g) {
      rect(g, 5, 1, 3, 2, PAPER);                     // cork
      rect(g, 4, 3, 5, 1, PAPER);                     // neck
      rect(g, 3, 5, 7, 1, PAPER);                     // round tin body
      rect(g, 2, 6, 9, 1, PAPER);
      rect(g, 1, 7, 11, 11, PAPER);
      rect(g, 2, 18, 9, 1, PAPER);
      rect(g, 3, 19, 7, 1, PAPER);
      dither(g, 2, 8, 9, 9, 2, INK);
      rect(g, 1, 12, 11, 1, INK);                     // seam
      line(g, 0, 7, 3, 2, PAPER);                     // strap
      line(g, 12, 7, 9, 2, PAPER);
    },
  },
  letter: {
    name: "Sealed letter", weapon: false, size: [1, 1],
    hover: "My sister's letter, still sealed. Not until I reach the sea.",
    journal: {
      title: "A Sealed Letter",
      text: "My sister's hand, sealed with wax. \"Do not open until you reach the sea.\" I'll keep my promise.",
      note: "Letter: Keep it safe.",
    },
    icon(g) {
      rect(g, 1, 3, 10, 7, PAPER);
      line(g, 1, 3, 6, 7, INK);
      line(g, 6, 7, 10, 3, INK);
      rect(g, 5, 6, 2, 2, INK);
    },
  },
  bread: {
    name: "Loaf of bread", weapon: false, size: [2, 1],
    hover: "Yesterday's bread, wrapped in a cloth. Food, or something to share.",
    journal: {
      title: "Yesterday's Bread",
      text: "Wrapped in a cloth. Not much of a meal, but someone on the road may need it more than me.",
      note: "Bread: Food. It can be shared.",
    },
    icon(g) {
      rect(g, 4, 2, 16, 2, PAPER);
      rect(g, 2, 4, 20, 7, PAPER);
      dither(g, 3, 5, 18, 5, 1, INK);
      line(g, 8, 4, 10, 7, INK);
      line(g, 13, 4, 15, 7, INK);
    },
  },
  portrait: {
    name: "Photograph", weapon: false, size: [2, 2],
    hover: "A photograph of my dog Sammie and I. I buried him round back not too long ago now.",
    journal: {
      title: "Sammie",
      text: "A photograph of my dog Sammie and I. I buried him round back not too long ago now.",
      note: "Photograph: A keepsake.",
    },
    icon(g) {
      outline(g, 2, 2, 20, 20, PAPER);
      outline(g, 4, 4, 16, 16, PAPER);
      dither(g, 5, 5, 14, 14, 1, PAPER);
      rect(g, 8, 7, 3, 3, PAPER); rect(g, 7, 11, 5, 8, PAPER);   // me
      rect(g, 13, 13, 5, 3, PAPER); rect(g, 16, 11, 3, 3, PAPER); rect(g, 13, 16, 1, 2, PAPER); rect(g, 17, 16, 1, 2, PAPER); rect(g, 12, 12, 1, 2, PAPER);   // Sammie
    },
  },
  coat: {
    name: "My coat", weapon: false, size: [2, 3],
    hover: "My heavy wool coat. Patched at the elbows, but warm.",
    journal: {
      title: "My Coat",
      text: "Heavy wool, patched at the elbows. It'll keep the cold off.",
      note: "Coat: Keeps you warm.",
    },
    icon(g) {
      rect(g, 8, 2, 8, 4, PAPER);
      rect(g, 4, 6, 16, 28, PAPER);
      dither(g, 5, 7, 14, 26, 2, INK);
      rect(g, 11, 6, 2, 28, INK);
      rect(g, 1, 8, 3, 18, PAPER);
      rect(g, 20, 8, 3, 18, PAPER);
    },
  },
  boots: {
    name: "My boots", weapon: false, size: [2, 2],
    hover: "My boots. Good for wet roads.",
    journal: {
      title: "My Boots",
      text: "Oiled last winter. Good for wet roads and long miles.",
      note: "Boots: Better footing on wet ground.",
    },
    icon(g) {
      [3, 13].forEach((x) => {
        rect(g, x, 3, 5, 14, PAPER);
        rect(g, x, 16, 9, 5, PAPER);
        dither(g, x + 1, 4, 3, 11, 2, INK);
      });
    },
  },
  knife: {
    name: "Hunting knife", weapon: true, size: [1, 2],
    hover: "My old hunting knife. Small, but sharp. A weapon and a tool.",
    journal: {
      title: "Hunting Knife",
      text: "Wrapped in oilcloth at the bottom of the chest. Still sharp.",
      note: "Knife: A small weapon and a tool.",
    },
    icon(g) {
      rect(g, 5, 1, 2, 12, PAPER);                 // blade
      rect(g, 4, 3, 1, 9, PAPER);
      rect(g, 2, 13, 8, 2, PAPER);                 // guard
      rect(g, 5, 15, 2, 8, PAPER);                 // handle
      dither(g, 5, 16, 2, 6, 2, INK);
    },
  },
  coins: {
    name: "Coin purse", weapon: false, size: [1, 1],
    hover: "My coin purse. Enough for a toll, perhaps a passage.",
    journal: {
      title: "Coin Purse",
      text: "Tucked under my pillow. Enough for a toll. Perhaps a passage.",
      note: "Coins: Money for tolls and passage.",
    },
    icon(g) {
      rect(g, 4, 1, 4, 2, PAPER);
      rect(g, 2, 3, 8, 8, PAPER);
      dither(g, 3, 5, 6, 5, 1, INK);
      rect(g, 5, 3, 2, 1, INK);
    },
  },
  rope: {
    name: "Coil of rope", weapon: false, size: [2, 2],
    hover: "A coil of strong rope. For climbing, or tying things down.",
    journal: {
      title: "A Coil of Rope",
      text: "Left hanging from a ladder. Strong enough to climb with, or to tie things down.",
      note: "Rope: For climbing and binding.",
    },
    icon(g) {
      for (let r = 10; r >= 4; r -= 3) {
        outline(g, 12 - r, 12 - r, r * 2, r * 2, PAPER);
      }
      rect(g, 18, 18, 4, 4, PAPER);
    },
  },
};

// The short names, used by the story and the map
const ITEMS = Object.fromEntries(Object.entries(ITEM_DEFS).map(([id, d]) => [id, d.name]));

// How long picking an item up takes, in minutes on the pocket watch
function pickup_minutes(id) {
  const def = ITEM_DEFS[id];
  if (def.pickup_minutes != null) return def.pickup_minutes;
  return def.size[0] * def.size[1] * PICKUP_MINUTES_PER_SQUARE;
}
