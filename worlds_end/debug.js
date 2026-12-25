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
    set_open(false);
    if (action === "title") window.show_title_screen();
    if (action === "intro") window.replay_intro();
    if (action === "horde") window.preview_window_horde(e.target.dataset.draft);
  });

  // clicking anywhere else closes the menu
  document.addEventListener("click", () => set_open(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set_open(false); });
})();
