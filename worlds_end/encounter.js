// World's End - encounters: obstacles you're desperate to get past.
//
// An encounter is a short chain of beats. Each beat writes a line in the journal and
// offers choices. Every choice has a fuse that burns down while you think; the calm
// choices burn out first, and if every fuse runs out the beat's `timeout` happens.
// People have NERVE (0 calm .. 10 snapping): what you say pushes it up or down, it creeps
// up while you hesitate, and risky choices go worse when it's high.
// Some choices need an item; without it they show dashed, so you see what you could have done.
//
// Order of choices in every beat (a house rule for writing encounters):
//   - first: what you do with the thing you're HOLDING (weapon: true needs a weapon in hand), if it applies;
//   - last: a risky choice with a chance of success shown as a percentage (risky: { chance(nerve), pass, fail }).
//
// The encounter's data lives in its own file (e.g. tom_gate.js). The game passes in hooks
// so this file never touches game state directly.

const ENCOUNTER_FUSE_SCALE = 2.5;     // every fuse lasts 2.5x its listed seconds, so there's time to read
const ENCOUNTER_NERVE_CREEP = 0.06;   // nerve gained per second of hesitation

const encounter = (() => {
  let run = null;   // { def, hooks, beat_id, beat_start, nerve, buttons }

  const nerve_row = document.getElementById("nerve_row");
  const nerve_fill = document.getElementById("nerve_fill");

  function active() { return !!run; }
  function nerve() { return run ? run.nerve : 0; }

  function set_nerve(n) { run.nerve = Math.max(0, Math.min(10, n)); }

  function start(def, hooks) {
    run = { def, hooks, nerve: def.nerve ?? 5, beat_id: null, buttons: [] };
    nerve_row.hidden = !def.has_nerve;
    go(def.start);
  }

  function stop() {
    run = null;
    nerve_row.hidden = true;
  }

  function go(id) {
    const { def, hooks } = run;
    const beat = def.beats[id];
    if (beat.check) return go(beat.check(run.nerve) ? beat.pass : beat.fail);
    if (beat.end) return finish(beat);
    run.beat_id = id;
    run.beat_start = hooks.now();
    if (beat.nerve !== undefined) set_nerve(Math.max(run.nerve, beat.nerve));
    hooks.say(beat.text);
    hooks.clear_choices();
    run.buttons = beat.options.map((o) => {
      const locked = (o.needs && !hooks.has(o.needs)) || (o.weapon && !hooks.weapon_in_hand());
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fuse_choice" + (locked ? " locked" : "");
      b.innerHTML = `<span class="choice_text"></span><span class="cost"></span><span class="fuse"></span>`;
      b.querySelector(".choice_text").textContent = o.label;
      b.querySelector(".cost").textContent = locked
        ? (o.weapon ? "needs a weapon in hand" : `needs ${hooks.item_name(o.needs).toLowerCase()}`)
        : o.risky ? risky_label(o) : o.cost || "";
      b.addEventListener("click", () => choose(o));
      hooks.add_choice(b);
      return { b, o, locked };
    });
  }

  function choose(o) {
    if (!run || run.hooks.is_paused()) return;
    const { hooks } = run;
    hooks.click();
    hooks.say("→ " + o.label, "you");
    if (o.minutes) hooks.spend_minutes(o.minutes);
    if (o.gives) hooks.take_away(o.gives);
    if (o.nerve) set_nerve(run.nerve + o.nerve);
    if (o.risky) return go(Math.random() < chance_of(o) ? o.risky.pass : o.risky.fail);
    go(o.to);
  }

  function finish(beat) {
    const { hooks } = run;
    hooks.clear_choices();
    let text = beat.text;
    if (beat.steal) {   // {item} in the text becomes what was taken; text_nothing if there was nothing
      const taken = hooks.steal();
      text = taken ? beat.text.replace("{item}", hooks.item_name(taken)) : (beat.text_nothing || beat.text.replace("{item}", "nothing"));
    }
    if (beat.minutes) hooks.spend_minutes(beat.minutes);
    hooks.say(text, beat.bad ? "bad" : beat.good ? "good" : null);
    const done = run.hooks.on_end;
    stop();
    done(beat);
  }

  // risky choices: the chance of it going well, shown on the button and kept up to date
  function chance_of(o) { return Math.max(0.05, Math.min(0.95, o.risky.chance(run.nerve))); }
  function risky_label(o) { return `risky · ${Math.round(chance_of(o) * 100)}%`; }

  // called every frame with the game clock (stops while paused)
  function update(now, dt) {
    if (!run || !run.beat_id) return;
    const beat = run.def.beats[run.beat_id];
    const e = (now - run.beat_start) / 1000;
    if (run.def.has_nerve) set_nerve(run.nerve + ENCOUNTER_NERVE_CREEP * dt / 1000);
    let all_gone = true;
    run.buttons.forEach(({ b, o, locked }) => {
      if (locked) return;
      if (o.risky) b.querySelector(".cost").textContent = risky_label(o);   // his nerve moves the odds
      const left = Math.max(0, 1 - e / (o.fuse * ENCOUNTER_FUSE_SCALE));
      b.querySelector(".fuse").style.width = (left * 100) + "%";
      if (left <= 0) b.classList.add("gone"); else all_gone = false;
    });
    // the meter is only a rough read of him: it jitters
    if (run.def.has_nerve) nerve_fill.style.width = Math.max(0, Math.min(100, run.nerve * 10 + (Math.random() * 10 - 5))) + "%";
    if (all_gone) go(beat.timeout);
  }

  return { start, stop, update, active, nerve };
})();
