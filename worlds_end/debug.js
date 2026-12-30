// World's End - debug menu for testing. Kept in its own file so it is
// easy to remove (or hide) before the game is finished.

(() => {
  const button = document.getElementById("debug");
  const menu = document.getElementById("debug_menu");

  function set_open(open) {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }

  button.addEventListener("click", (e) => {
    e.stopPropagation();
    set_open(menu.hidden);
  });

  menu.addEventListener("click", (e) => {
    e.stopPropagation();
    const action = e.target.dataset.action;
    if (!action) return;
    if (action !== "ending_music") set_open(false);   // stay open so the tracks can be compared
    if (action === "title") window.show_title_screen();
    if (action === "intro") window.replay_intro();
    if (action === "tom") window.debug_replay_tom();
    if (action === "watch_hours") window.debug_set_hours_left(Number(e.target.dataset.hours));
    if (action === "ending_music") { ending_music.choose(e.target.dataset.track); mark_chosen(); }
  });

  // tick the ending track that's in use
  function mark_chosen() {
    menu.querySelectorAll("[data-track]").forEach((b) => {
      b.classList.toggle("chosen", b.dataset.track === ending_music.chosen());
    });
  }
  mark_chosen();

  // clicking anywhere else closes the menu
  document.addEventListener("click", () => { if (!menu.hidden) { set_open(false); ending_music.stop(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set_open(false); });
})();
