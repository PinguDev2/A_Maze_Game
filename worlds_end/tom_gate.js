// World's End - the first encounter: Tom Hale at the gate.
// The first time you step outside, Tom is already in front of the gate. He walks down the
// road to you, the encounter plays out in the journal, then he walks off to the left.
// You get control back once he's off screen.
//
// TOM_GATE is the encounter's data (see encounter.js); tom_gate.draw puts Tom in the scene.

const TOM_GATE = {
  has_nerve: true,
  nerve: 6,
  start: "arrive",
  beats: {
    arrive: {
      text: "Tom Hale from the next farm over comes hurrying down the road, his coat torn, walking with a slight limp. “You're leaving? Good God, you're leaving. They're at the Hendersons' already. I saw it lift their entire barn into the sky. I need to get home to my family.” Tom seems incredibly shaken.",
      nerve: 6, timeout: "grab",
      options: [
        { label: "Raise my weapon: “Stay back, Tom.”", weapon: true, cost: "-1 min", minutes: 1, fuse: 11, nerve: 3, to: "weapon" },
        { label: "“Here. Take this food, go to your family, and then go west.”", needs: "bread", gives: "bread", cost: "-2 min, bread", minutes: 2, fuse: 7, to: "bread" },
        { label: "“Tom, breathe. Let's find your family and head to the village.”", cost: "-3 min", minutes: 3, fuse: 9, nerve: -2, to: "walk" },
        { label: "Push past him to the gate", fuse: 13, risky: { chance: (nerve) => (10 - nerve) / 10, pass: "push_ok", fail: "push_hurt" } },
      ],
    },
    walk: {
      text: "“The village?” He laughs. “Where do you think I just came from? Mary's still in the house with my daughter. You've got legs, you're strong. Help me get them. Please.” I can hear the desperation in his voice.",
      nerve: 7, timeout: "grab",
      options: [
        { label: "“Let's go find them, Tom.”", cost: "-30 min", minutes: 30, fuse: 8, to: "help" },
        { label: "“I can't help you, Tom. I'm sorry.”", cost: "-2 min", minutes: 2, fuse: 10, nerve: 2, to: "refuse" },
        { label: "Walk past him to the gate", fuse: 12, risky: { chance: (nerve) => (10 - nerve) / 10, pass: "push_ok", fail: "push_hurt" } },
      ],
    },
    // endings: every one ends with Tom leaving over the fence to the left.
    // {item} is replaced with whatever he steals; text_nothing is used if there's nothing to take.
    weapon: { end: true, text: "He stops dead. “You... you're threatening me? You'd do it, wouldn't you?” The fear drains out of him, and I see a deep sorrow in his face. Then he turns and runs along the fence, towards the hills. Towards them. I don't call after him. I don't know why I threatened him. I was scared, and I think... I think he was too." },
    bread: { end: true, good: true, text: "His nerves calm. He stares at the bread, confused, as if my offer of food has shaken him out of his daze. He clutches it in his hand and, in a moment of clarity, says, “Head west. Yes, you're right. Thank you.” He runs off along the fence line before I can say anything else." },
    help: { end: true, bad: true, text: "I follow Tom all the way to his home. As soon as his cabin comes into sight, we can see that the roof has collapsed in on itself, and half the building has been torn down to its foundations. We search the area for any sign of his family, but come up empty-handed. Tom slowly sinks to the ground, his face empty. I tell him we have to leave, that we might find them out in the forest, but my words are lost on him. Eventually, I leave him. The whole ordeal cost me half an hour I didn't have.\n\nI'm not sure what could have destroyed Tom's home so extensively. I am terrified that I may find out." },
    refuse: { end: true, text: "He stares at me for a long moment. I see a tear in his eye, and a deep sense of betrayal. He stumbles away and climbs over the fence." },
    push_ok: { end: true, text: "“I can't help you. I'm sorry,” I say, and shoulder past him. He grabs at my coat and misses, then stumbles away and climbs over the fence." },
    push_hurt: { end: true, bad: true, minutes: 5, steal: true,
      text: "He grabs my arm as I walk past. “Are you just going to ignore me?” I try to pull free, but we end up on the ground. After a short struggle I get loose, but I've definitely hurt my leg. (Wound: -5 min) He took something from my bag. My {item} is gone.",
      text_nothing: "He grabs my arm as I walk past. “Are you just going to ignore me?” I try to pull free, but we end up on the ground. After a short struggle I get loose, but I've definitely hurt my leg. (Wound: -5 min) He tears at my bag, but there's nothing in it for him." },
    grab: { end: true, bad: true, steal: true,
      text: "He suddenly shoves me to the ground. “I'm sorry... but... I need to go home.” He takes something from my bag and rushes over the fence before I can say a word. My {item} is gone.",
      text_nothing: "He suddenly shoves me to the ground. “I'm sorry... but... I need to go home.” He tears at my bag, finds nothing, and rushes over the fence before I can say a word." },
  },
};

const tom_gate = (() => {
  const APPROACH_MS = 2000;   // from the gate down to you
  const LEAVE_SPEED = 45;     // px per second as he walks off to the left
  const sizes = bake_tom_steps(TOM_SPRITE);

  // the road from just in front of the gate down to you
  function road_pos(k) {
    const x0 = 64, y0 = 70, cx = 90, cy = 96, x1 = 78, y1 = 124;
    return { x: (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * cx + k * k * x1, y: (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * cy + k * k * y1 };
  }

  // tom: { phase: "approach" | "talk" | "leave", start }  (game clock, ms). Returns true once he's gone.
  function draw(g, now, tom, nerve) {
    const t = now / 1000, e = (now - tom.start) / 1000;
    let x, y, scale = 1, frame = 0;
    if (tom.phase === "approach") {
      const k = 0.22 + 0.78 * Math.min(1, e / (APPROACH_MS / 1000));
      const p = road_pos(k); x = p.x; y = p.y; scale = 0.45 + 0.55 * k;
      frame = Math.floor(e * 10) % 2 + 1;
    } else if (tom.phase === "talk") {
      const p = road_pos(1); x = p.x; y = p.y;
      if (nerve > 5) x += Math.round(Math.sin(t * 40) * (nerve > 7.5 ? 1.5 : 1));   // shaking
    } else {
      const p = road_pos(1); x = p.x - e * LEAVE_SPEED; y = p.y;
      frame = Math.floor(e * 7) % 2 + 1;
      if (x < -24) return true;
    }
    const step = tom_step_for(scale);
    draw_tom(g, sizes[step], frame, x, y, 1, 1);
    draw_tom_lantern(g, x + Math.round(TOM_SPRITE.hand[0] * step), y - Math.round(TOM_SPRITE.hand[1] * step), t, step);
    return false;
  }

  function approach_done(now, tom) { return now - tom.start >= APPROACH_MS; }

  return { draw, approach_done };
})();
