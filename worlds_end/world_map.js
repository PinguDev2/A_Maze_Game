// The escape route: nodes (places) and roads, plus each place's story.
//
// Map coordinates are canvas pixels on a 320 x 64 map. Home is far right (east),
// Paradise sits out in the ocean on the far left (west). The quickest route is
// 9 roads = 18 days; the player has 30.
//
// Events (optional) on a node:
//   hazard  - costs `delay` days unless the player carries `avoid_with`
//   choice  - the player picks an option; some cost days
//   find    - the player picks up an item

const DAY_LIMIT = 30;
const ROAD_DAYS = 2;

const ITEMS = {
  lantern: "Oil lantern",
  boots: "Work boots",
  coat: "Father's coat",
  bread: "Loaf of bread",
  letter: "Sealed letter",
  portrait: "Family portrait",
  coins: "Coin purse",
  knife: "Grandfather's knife",
  rope: "Coil of rope",
};

const NODES = [
  {
    id: "home", name: "Your cabin", x: 296, y: 32, kind: "home",
    story: [],
    roads: ["millers_crossing", "old_orchard"],
  },

  {
    id: "millers_crossing", name: "Miller's Crossing", x: 266, y: 20, kind: "village",
    story: [
      "The mill wheel still turns, but there is no one to grind the grain. Doors hang open. Supper sits cold on a table.",
      "Everyone left in a hurry, and everyone went west.",
    ],
    roads: ["st_agnes", "flooded_mill"],
  },
  {
    id: "old_orchard", name: "The Old Orchard", x: 266, y: 44, kind: "forest",
    story: [
      "Apples lie bruised in the grass, shaken from the branches. Every few minutes the trees shiver, though there is no wind.",
    ],
    event: { type: "find", item: "rope", text: "A coil of rope hangs from a ladder against a tree. You take it." },
    roads: ["flooded_mill", "toll_bridge"],
  },

  {
    id: "st_agnes", name: "Church of St. Agnes", x: 236, y: 14, kind: "church",
    story: [
      "The bell rings on its own, swaying with each tremor. Inside, a priest is still lighting candles.",
      "\"They say the sea is the only place the ground does not shake,\" he tells you. He will not leave.",
    ],
    event: {
      type: "choice",
      prompt: "He asks you to help him carry the parish records to the cellar.",
      choices: [
        { label: "Help him (+1 day)", days: 1, result: "You work through the night. He blesses you as you go." },
        { label: "Wish him well and leave", days: 0, result: "You leave him to his candles. The bell follows you down the road." },
      ],
    },
    roads: ["hollow_woods"],
  },
  {
    id: "flooded_mill", name: "Flooded Mill Race", x: 236, y: 32, kind: "road",
    story: [
      "The mill race has burst its banks. The road is under knee-deep water, cold and brown.",
    ],
    event: { type: "hazard", avoid_with: "boots", delay: 1,
      fail: "Your shoes fill with water and your feet blister. You have to stop and dry them. (+1 day)",
      pass: "Your work boots keep you dry. You wade through without stopping." },
    roads: ["hollow_woods", "wagon_ruts"],
  },
  {
    id: "toll_bridge", name: "Toll Bridge", x: 236, y: 50, kind: "road",
    story: [
      "The toll keeper stands at the bridge with a lantern and a shotgun, the only person you have seen in days.",
    ],
    event: { type: "hazard", avoid_with: "coins", delay: 2,
      fail: "You have nothing to pay with. He sends you upriver to the ford. (+2 days)",
      pass: "You pay him from the coin purse. He lifts the bar without a word." },
    roads: ["wagon_ruts"],
  },

  {
    id: "hollow_woods", name: "Hollow Woods", x: 206, y: 20, kind: "forest",
    story: [
      "The pines grow so close that noon looks like dusk. Birds have gone silent. Somewhere far behind, something very large takes a step.",
    ],
    event: { type: "hazard", avoid_with: "lantern", delay: 1,
      fail: "Night falls and you lose the path in the dark. You wait for morning. (+1 day)",
      pass: "Your lantern keeps the path in sight all through the night." },
    roads: ["fairhaven", "quarry"],
  },
  {
    id: "wagon_ruts", name: "Wagon Ruts", x: 206, y: 44, kind: "road",
    story: [
      "Deep ruts from a hundred carts cut the road. Belongings litter the verges: chairs, a cradle, a piano on its side.",
      "People threw away whatever slowed them down.",
    ],
    roads: ["quarry", "burned_farm"],
  },

  {
    id: "fairhaven", name: "Fairhaven Village", x: 176, y: 14, kind: "village",
    story: [
      "Fairhaven is empty except for a girl sitting on the well, holding a doll.",
      "\"My mother said wait here,\" she says. \"That was four days ago.\"",
    ],
    event: {
      type: "choice",
      prompt: "She is hungry.",
      choices: [
        { label: "Share your bread", needs: "bread", days: 0, result: "She eats it all. You point her west and she runs ahead of you." },
        { label: "Search for her family (+2 days)", days: 2, result: "You find her mother's cart broken in a ditch. Together they go west." },
        { label: "Leave her", days: 0, result: "You walk on. You do not look back." },
      ],
    },
    roads: ["railway_cut"],
  },
  {
    id: "quarry", name: "The Quarry", x: 176, y: 32, kind: "ruins",
    story: [
      "The tremors have split the quarry wall. Boulders have slid across the only path down.",
    ],
    event: { type: "hazard", avoid_with: "rope", delay: 2,
      fail: "You find a long way round the rim. (+2 days)",
      pass: "You tie off your rope and climb down the rockfall." },
    roads: ["railway_cut", "shepherds_hut"],
  },
  {
    id: "burned_farm", name: "Burned Farmstead", x: 176, y: 50, kind: "ruins",
    story: [
      "Someone set their own farm alight before leaving, so nothing would be left behind. The chimney stands alone, still warm.",
    ],
    roads: ["shepherds_hut"],
  },

  {
    id: "railway_cut", name: "Railway Cut", x: 146, y: 20, kind: "road",
    story: [
      "The last train west lies on its side in the cutting, its cars full of luggage and nobody at all.",
      "Telegraph wires hum. Every pole leans the same way: away from the east.",
    ],
    roads: ["lighthouse_road", "marsh_path"],
  },
  {
    id: "shepherds_hut", name: "Shepherd's Hut", x: 146, y: 44, kind: "forest",
    story: [
      "An old shepherd sits outside his hut, whittling. \"Sheep ran three days ago,\" he says. \"Animals know first.\"",
    ],
    event: {
      type: "choice",
      prompt: "He offers you a bed for the night.",
      choices: [
        { label: "Rest here (+1 day)", days: 1, result: "You sleep properly for the first time since home. In the night the ground shakes and he does not wake." },
        { label: "Keep walking", days: 0, result: "You thank him and walk on through the dark." },
      ],
    },
    roads: ["marsh_path", "fort_kessler"],
  },

  {
    id: "lighthouse_road", name: "Lighthouse Road", x: 116, y: 14, kind: "coast",
    story: [
      "You smell salt for the first time. Gulls wheel overhead, hundreds of them, all flying west.",
    ],
    roads: ["fishing_hamlet"],
  },
  {
    id: "marsh_path", name: "Marsh Path", x: 116, y: 32, kind: "coast",
    story: [
      "The causeway across the marsh has sunk in places. Black water creeps over the stones.",
    ],
    event: { type: "hazard", avoid_with: "boots", delay: 1,
      fail: "You slip into the mud up to your waist and lose most of a day climbing out. (+1 day)",
      pass: "Your boots grip the wet stones. You cross without trouble." },
    roads: ["fishing_hamlet", "cliff_steps"],
  },
  {
    id: "fort_kessler", name: "Fort Kessler", x: 116, y: 50, kind: "ruins",
    story: [
      "Soldiers once held this fort. Their cannon still point east. There are no soldiers now.",
      "A note is nailed to the gate: GONE TO THE SHIPS.",
    ],
    roads: ["cliff_steps"],
  },

  {
    id: "fishing_hamlet", name: "Fishing Hamlet", x: 86, y: 20, kind: "coast",
    story: [
      "Nets dry on racks with no one to mend them. Every boat is gone from the beach.",
    ],
    roads: ["port_ellery"],
  },
  {
    id: "cliff_steps", name: "Cliff Steps", x: 86, y: 44, kind: "coast",
    story: [
      "Two hundred steps are carved down the cliff to the sea. Halfway down you stop to breathe, and see the coast below black with people.",
    ],
    roads: ["port_ellery"],
  },

  {
    id: "port_ellery", name: "Port Ellery", x: 56, y: 32, kind: "harbour",
    story: [
      "The harbour is chaos. One ship remains, the Merrow, taking on passengers bound for the island they call Paradise.",
      "\"Last crossing!\" the mate shouts. \"Last crossing!\"",
    ],
    roads: ["paradise"],
  },

  {
    id: "paradise", name: "Paradise", x: 20, y: 32, kind: "paradise",
    story: [
      "The Merrow slips out of the harbour. Behind you the coast shrinks to a grey line.",
      "For the first time in weeks, the world is perfectly still.",
    ],
    roads: [],
  },
];
