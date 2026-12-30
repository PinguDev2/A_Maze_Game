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
      text: "Tom Hale from the next farm comes down the road at a run, coat torn, no hat. “You're leaving? Good God, you're leaving. They're at the Hendersons' already. I saw it take the barn.”",
      nerve: 6, timeout: "grab",
      options: [
        { label: "Raise my weapon: “Stay back, Tom.”", weapon: true, cost: "-1 min", minutes: 1, fuse: 11, nerve: 3, to: "axe" },
        { label: "“Here. Take my bread and go west.”", needs: "bread", gives: "bread", cost: "-2 min, bread", minutes: 2, fuse: 7, to: "bread" },
        { label: "“Tom, breathe. Walk with me to the village.”", cost: "-3 min", minutes: 3, fuse: 9, nerve: -2, to: "walk" },
        { label: "Shine the lantern in his face to see if he's hurt", needs: "lantern", cost: "-2 min", minutes: 2, fuse: 8, nerve: -1, to: "lantern" },
        { label: "Push past him to the gate", fuse: 13, risky: { chance: (nerve) => (10 - nerve) / 10, pass: "push_ok", fail: "push_hurt" } },
      ],
    },
    walk: {
      text: "“The village?” He laughs, high and wrong. “Mary's still in the house. The children. You've got legs, you've got a pack. Help me get them.”",
      nerve: 7, timeout: "grab",
      options: [
        { label: "“Show me. Quickly.”", cost: "-30 min", minutes: 30, fuse: 8, to: "help" },
        { label: "“They're gone, Tom. I'm sorry.”", cost: "-2 min", minutes: 2, fuse: 10, nerve: 2, to: "refuse" },
        { label: "Say nothing. Walk past him to the gate.", fuse: 12, risky: { chance: (nerve) => (10 - nerve) / 10, pass: "push_ok", fail: "push_hurt" } },
      ],
    },
    lantern: {
      text: "In the light his face is grey with ash, and there's blood on his sleeve that isn't his. He flinches. “Put that out! It'll see!”",
      nerve: 7, timeout: "grab",
      options: [
        { label: "Put it out. “Come with me, then.”", cost: "-3 min", minutes: 3, fuse: 9, nerve: -2, to: "walk" },
        { label: "“Whose blood is that, Tom?”", cost: "-2 min", minutes: 2, fuse: 7, nerve: 3, to: "blood" },
        { label: "Slip past him while he's dazzled", fuse: 10, risky: { chance: (nerve) => (13 - nerve) / 10, pass: "push_ok", fail: "push_hurt" } },
      ],
    },
    // endings: every one ends with Tom leaving along the fence line to the left
    bread: { end: true, good: true, text: "He stares at the bread as if he's forgotten what it is, then clutches it to his chest. “West. Yes.” He runs off along the fence line before I can say anything else." },
    axe: { end: true, text: "He stops dead. “You'd do it, wouldn't you?” He backs away, then turns and runs along the fence, towards the hills. Towards them. I don't call after him." },
    help: { end: true, bad: true, text: "I follow him to his house. It's empty: the door's off its hinges and the back wall's gone. Tom just stands in the yard, and I leave him there. That cost me half an hour I didn't have." },
    refuse: { end: true, text: "He stares at me for a long moment. Then he turns and stumbles off along the fence line, back towards his farm." },
    blood: { end: true, bad: true, text: "“Henderson's,” he whispers. “He wouldn't let me in.” He looks at me, then runs off along the fence. I wait until he's out of sight before I go." },
    push_ok: { end: true, text: "I shoulder past him. He grabs at my coat and misses, and stumbles away along the fence, sobbing." },
    push_hurt: { end: true, bad: true, minutes: 10, text: "He catches my arm and swings me round. We go down in the mud. I get loose, but my side burns where I hit the post. He runs off along the fence. (Wound: -10 min)" },
    grab: { end: true, bad: true, steal: true, text: "I hesitate too long. He grabs my pack and tears something from it, then runs off along the fence line." },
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
