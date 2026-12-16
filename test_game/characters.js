// Player character designs, built from blocks.
//
// Units are "pixels": 16 pixels = 1 floor tile, so a character is about one
// tile tall. Each part is a box: size [width, height, depth] and the position of
// its centre [x, y, z], measured from the point between the feet.
// The character faces +z (towards "front").
//
// Every part has a slot name. Later, picking up an item will swap the parts in
// its slot (e.g. a new hat replaces everything in slot_head_wear).

const SKIN = 0xe0b48a;
const EYES = 0x1d1a18;

const CHARACTERS = [
  {
    id: "wayfarer",
    name: "The wayfarer",
    parts: [
      // legs and boots
      { slot: "slot_legs", size: [3, 4, 3], at: [-1.5, 2, 0], color: 0x3b3a3a },
      { slot: "slot_legs", size: [3, 4, 3], at: [1.5, 2, 0], color: 0x34333a },
      { slot: "slot_feet", size: [3.2, 1.5, 3.6], at: [-1.5, 0.75, 0.2], color: 0x2a1e14 },
      { slot: "slot_feet", size: [3.2, 1.5, 3.6], at: [1.5, 0.75, 0.2], color: 0x2a1e14 },
      // body
      { slot: "slot_chest", size: [6, 5, 4], at: [0, 6.5, 0], color: 0x4f6650 },
      { slot: "slot_chest", size: [6.2, 0.8, 4.2], at: [0, 5.2, 0], color: 0x5a3c22 },
      { slot: "slot_back", size: [1.4, 2.2, 3], at: [3.7, 5.2, 0], color: 0x7a5a36 },
      // arms and hands
      { slot: "slot_chest", size: [2, 4, 2], at: [-4, 7, 0], color: 0x4f6650 },
      { slot: "slot_chest", size: [2, 4, 2], at: [4, 7, 0], color: 0x4f6650 },
      { slot: "body", size: [2, 1.2, 2], at: [-4, 4.4, 0], color: SKIN },
      { slot: "body", size: [2, 1.2, 2], at: [4, 4.4, 0], color: SKIN },
      // head
      { slot: "body", size: [7, 7, 7], at: [0, 12.5, 0], color: SKIN },
      { slot: "body", size: [1, 1, 0.3], at: [-1.6, 12.4, 3.6], color: EYES },
      { slot: "body", size: [1, 1, 0.3], at: [1.6, 12.4, 3.6], color: EYES },
      // hood
      { slot: "slot_head_wear", size: [7.8, 2.4, 7.8], at: [0, 15.3, 0], color: 0x6b4a2e },
      { slot: "slot_head_wear", size: [0.6, 6.5, 7.8], at: [-3.8, 12.6, 0], color: 0x6b4a2e },
      { slot: "slot_head_wear", size: [0.6, 6.5, 7.8], at: [3.8, 12.6, 0], color: 0x6b4a2e },
      { slot: "slot_head_wear", size: [7.8, 6.5, 0.6], at: [0, 12.6, -3.8], color: 0x6b4a2e },
      // scarf
      { slot: "slot_neck", size: [7.4, 1.6, 7.4], at: [0, 9.4, 0], color: 0xa8382e },
      { slot: "slot_neck", size: [1.6, 3, 0.6], at: [1.8, 7.6, 3.9], color: 0xa8382e },
    ],
  },
  {
    id: "lantern_keeper",
    name: "The lantern keeper",
    parts: [
      { slot: "slot_legs", size: [3, 4, 3], at: [-1.5, 2, 0], color: 0x2e2c33 },
      { slot: "slot_legs", size: [3, 4, 3], at: [1.5, 2, 0], color: 0x2a2830 },
      { slot: "slot_feet", size: [3.2, 1.5, 3.6], at: [-1.5, 0.75, 0.2], color: 0x1c1a1e },
      { slot: "slot_feet", size: [3.2, 1.5, 3.6], at: [1.5, 0.75, 0.2], color: 0x1c1a1e },
      // long coat with a skirt over the thighs
      { slot: "slot_chest", size: [6, 5, 4], at: [0, 6.5, 0], color: 0x3a4a55 },
      { slot: "slot_chest", size: [6.6, 2.6, 4.6], at: [0, 3.2, 0], color: 0x3a4a55 },
      { slot: "slot_chest", size: [0.4, 7.4, 0.3], at: [0, 5.3, 2.35], color: 0x26323a },
      { slot: "slot_chest", size: [6.4, 0.8, 4.4], at: [0, 5.4, 0], color: 0x1f1a16 },
      // the lantern on his hip glows
      { slot: "slot_off_hand", size: [1.9, 2.4, 1.9], at: [4, 3.4, 1], color: 0x1f1a16 },
      { slot: "slot_off_hand", size: [1.3, 1.6, 2], at: [4, 3.4, 1], color: 0xbff4ff, glow: 0x8fe6ff },
      { slot: "slot_chest", size: [2, 4, 2], at: [-4, 7, 0], color: 0x3a4a55 },
      { slot: "slot_chest", size: [2, 4, 2], at: [4, 7, 0], color: 0x3a4a55 },
      { slot: "body", size: [2, 1.2, 2], at: [-4, 4.4, 0], color: 0xd6aa82 },
      { slot: "body", size: [2, 1.2, 2], at: [4, 4.4, 0], color: 0xd6aa82 },
      { slot: "body", size: [7, 7, 7], at: [0, 12.5, 0], color: 0xd6aa82 },
      { slot: "body", size: [1, 1, 0.3], at: [-1.6, 12.6, 3.6], color: EYES },
      { slot: "body", size: [1, 1, 0.3], at: [1.6, 12.6, 3.6], color: EYES },
      // grey beard
      { slot: "slot_face", size: [5, 2.4, 0.8], at: [0, 10, 3.7], color: 0x8a8580 },
      // wide-brim hat
      { slot: "slot_head_wear", size: [11, 0.8, 11], at: [0, 16.3, 0], color: 0x2c2a33 },
      { slot: "slot_head_wear", size: [7.2, 3, 7.2], at: [0, 18.2, 0], color: 0x2c2a33 },
      { slot: "slot_head_wear", size: [7.4, 0.8, 7.4], at: [0, 17.1, 0], color: 0x5d7380 },
    ],
  },
  {
    id: "ruin_scout",
    name: "The ruin scout",
    parts: [
      { slot: "slot_legs", size: [3, 4, 3], at: [-1.5, 2, 0], color: 0x5b5440 },
      { slot: "slot_legs", size: [3, 4, 3], at: [1.5, 2, 0], color: 0x544d3a },
      { slot: "slot_feet", size: [3.2, 1.8, 3.6], at: [-1.5, 0.9, 0.2], color: 0x3a2a1a },
      { slot: "slot_feet", size: [3.2, 1.8, 3.6], at: [1.5, 0.9, 0.2], color: 0x3a2a1a },
      // shirt with an open vest
      { slot: "slot_chest", size: [6, 5, 4], at: [0, 6.5, 0], color: 0xc9c2b0 },
      { slot: "slot_chest", size: [2, 5, 0.4], at: [-2, 6.5, 2.1], color: 0xa07a4a },
      { slot: "slot_chest", size: [2, 5, 0.4], at: [2, 6.5, 2.1], color: 0xa07a4a },
      { slot: "slot_chest", size: [6.2, 5, 0.4], at: [0, 6.5, -2.1], color: 0xa07a4a },
      { slot: "slot_chest", size: [6.3, 0.8, 4.4], at: [0, 5.2, 0], color: 0x4a3624 },
      // rolled sleeves: shirt above, bare forearms below
      { slot: "slot_chest", size: [2, 2.2, 2], at: [-4, 7.9, 0], color: 0xc9c2b0 },
      { slot: "slot_chest", size: [2, 2.2, 2], at: [4, 7.9, 0], color: 0xc9c2b0 },
      { slot: "body", size: [2, 3, 2], at: [-4, 5.3, 0], color: 0xd8a77c },
      { slot: "body", size: [2, 3, 2], at: [4, 5.3, 0], color: 0xd8a77c },
      // backpack and bedroll
      { slot: "slot_back", size: [5, 5, 2.4], at: [0, 6.8, -3.3], color: 0x6a5a3a },
      { slot: "slot_back", size: [6.4, 1.8, 1.8], at: [0, 10, -3.4], color: 0x8a3a2e },
      { slot: "body", size: [7, 7, 7], at: [0, 12.5, 0], color: 0xd8a77c },
      { slot: "body", size: [1, 1, 0.3], at: [-1.6, 12, 3.6], color: EYES },
      { slot: "body", size: [1, 1, 0.3], at: [1.6, 12, 3.6], color: EYES },
      // bandana with goggles pushed up
      { slot: "slot_head_wear", size: [7.6, 2.4, 7.6], at: [0, 15.1, 0], color: 0x2f6b6b },
      { slot: "slot_head_wear", size: [2.2, 1.5, 0.6], at: [-1.6, 14.5, 3.9], color: 0xe8a64a, glow: 0x3a2000 },
      { slot: "slot_head_wear", size: [2.2, 1.5, 0.6], at: [1.6, 14.5, 3.9], color: 0xe8a64a, glow: 0x3a2000 },
    ],
  },
];
