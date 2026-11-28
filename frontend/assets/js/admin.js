import { getCurrentProfile } from "./supabase-client.js";

(() => {
  "use strict";

  const nameElement = document.querySelector(".user-name");
  const avatar = document.querySelector(".avatar");
  if (!nameElement || !avatar) return;

  getCurrentProfile()
    .then((result) => {
      const role = String(result.role || "").toUpperCase();
      if (role === "USER" || role === "USERS" || role === "REPORTER") {
        window.location.replace("user.html");
        return;
      }
      if (["OFFICER", "OFFICERS", "SAFETY_OFFICER"].includes(role)) {
        window.location.replace("officer.html");
        return;
      }
      if (!result.ok || role !== "ADMIN") {
        window.location.replace("login.html");
        return;
      }

      const titleCase = (value) =>
        value
          .toLocaleLowerCase()
          .replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toLocaleUpperCase());
      const firstName = titleCase(result.first_name || "");
      const lastName = titleCase(result.last_name || "");
      const fullName = [firstName, lastName].filter(Boolean).join(" ");

      if (fullName) nameElement.textContent = fullName;
      const menuName = document.querySelector(".profile-menu-name");
      if (menuName && fullName) menuName.textContent = fullName;
      const profileName = document.querySelector(".profile-dialog-name");
      if (profileName && fullName) profileName.textContent = fullName;
      const emailElements = document.querySelectorAll(
        ".profile-menu-email, .profile-dialog-email",
      );
      emailElements.forEach((element) => {
        element.textContent = result.email || "Email unavailable";
      });
      const initials = [firstName, lastName]
        .filter(Boolean)
        .map((name) => Array.from(name)[0])
        .join("");
      if (initials) avatar.textContent = initials;
    })
    .catch(() => window.location.replace("login.html"));
})();
