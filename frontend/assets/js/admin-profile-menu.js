(() => {
  "use strict";

  const trigger = document.getElementById("profile-menu-trigger");
  const menu = document.getElementById("profile-menu");
  const profileLink = menu?.querySelector(".profile-menu-link");
  const profileDialog = document.getElementById("profile-dialog");
  if (!trigger || !menu) return;

  const closeMenu = ({ restoreFocus = false } = {}) => {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  };

  trigger.addEventListener("click", () => {
    const willOpen = menu.hidden;
    menu.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  document.addEventListener("click", (event) => {
    if (!menu.hidden && !event.target.closest(".account-area")) closeMenu();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
    }
  });

  profileLink?.addEventListener("click", (event) => {
    if (!profileDialog) return;
    event.preventDefault();
    closeMenu();
    profileDialog.showModal();
  });

  profileDialog
    ?.querySelector(".profile-dialog-close")
    ?.addEventListener("click", () => profileDialog.close());

  profileDialog?.addEventListener("click", (event) => {
    if (event.target === profileDialog) profileDialog.close();
  });
})();
