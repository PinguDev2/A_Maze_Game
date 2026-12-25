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
    if (action !== "pickup" && action !== "fog") set_open(false);   // stay open so drafts can be compared
    if (action === "title") window.show_title_screen();
    if (action === "intro") window.replay_intro();
    if (action === "pickup") { choose_pickup_sound(e.target.dataset.sound); mark_chosen(); }
    if (action === "fog") { window.preview_fog(e.target.dataset.fog); mark_chosen(); }
  });

  // tick the pickup sound that's in use
  function mark_chosen() {
    menu.querySelectorAll("[data-sound]").forEach((b) => {
      b.classList.toggle("chosen", b.dataset.sound === pickup_sound);
    });
    menu.querySelectorAll("[data-fog]").forEach((b) => {
      b.classList.toggle("chosen", b.dataset.fog === fog_draft);
    });
  }
  mark_chosen();

  // clicking anywhere else closes the menu
  document.addEventListener("click", () => set_open(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set_open(false); });
})();
