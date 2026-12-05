import { supabase } from "./supabase-client.js";

(() => {
  "use strict";

  const loginSection = document.querySelector("#login");
  const emailInput = document.querySelector('input[name="identifier"]');
  const passwordInput = document.querySelector("#password");
  const passwordToggle = document.querySelector(".password-toggle");
  const loginForm = document.querySelector(".login-form");
  const loginMessage = document.querySelector(".login-message");
  const submitButton = loginForm?.querySelector('[type="submit"]');

  if (new URLSearchParams(window.location.search).get("verified") === "1") {
    loginMessage.hidden = false;
    loginMessage.className = "login-message is-success";
    loginMessage.textContent = "Email confirmed. You can now sign in.";
  }

  document.querySelectorAll('a[href="#login"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!loginSection) return;
      event.preventDefault();
      history.replaceState(null, "", "#login");
      loginSection.scrollIntoView({ behavior: "smooth", block: "center" });
      window.setTimeout(() => emailInput?.focus({ preventScroll: true }), 250);
    });
  });

  passwordToggle?.addEventListener("click", () => {
    if (!passwordInput) return;
    const showPassword = passwordInput.type === "password";
    passwordInput.type = showPassword ? "text" : "password";
    const icon = passwordToggle.querySelector("img");
    if (icon)
      icon.src = showPassword
        ? "../assets/icons/eye-close-up.png"
        : "../assets/icons/closed-eyes.png";
    passwordToggle.setAttribute("aria-pressed", String(showPassword));
    passwordToggle.setAttribute(
      "aria-label",
      showPassword ? "Hide password" : "Show password",
    );
  });

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!loginMessage || !submitButton) return;

    loginMessage.hidden = false;
    loginMessage.className = "login-message";
    loginMessage.textContent = "Signing in…";
    submitButton.disabled = true;

    try {
      const identifier = loginForm.elements.identifier.value.trim();
      const password = loginForm.elements.password.value;
      let data;

      if (identifier.includes("@")) {
        const { data: authData, error } = await supabase.auth.signInWithPassword({
          email: identifier.toLowerCase(),
          password,
        });
        if (error) throw error;
        data = authData;
      } else {
        const response = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: identifier.replace(/^@+/, ""), password }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to sign in.");

        const { data: authData, error } = await supabase.auth.setSession({
          access_token: result.access_token,
          refresh_token: result.refresh_token,
        });
        if (error) throw error;
        data = authData;
      }

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("role, is_active")
        .eq("auth_user_id", data.user.id)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile || !profile.is_active) {
        await supabase.auth.signOut();
        throw new Error(
          "Your account profile is missing or inactive. Contact the administrator.",
        );
      }

      const role = String(profile.role || "").toUpperCase();
      loginForm.elements.password.value = "";
      loginMessage.textContent = `Login successful. Signed in as ${role}.`;
      loginMessage.classList.add("is-success");

      const destinations = {
        ADMIN: "admin.html",
        USER: "user.html",
        USERS: "user.html",
        REPORTER: "user.html",
        OFFICER: "officer.html",
        OFFICERS: "officer.html",
        SAFETY_OFFICER: "officer.html",
      };
      const destination = destinations[role];
      if (!destination) throw new Error("This account has no supported role.");
      window.setTimeout(() => (window.location.href = destination), 350);
    } catch (error) {
      loginMessage.textContent =
        error.message || "Unable to sign in. Check your email and password.";
      loginMessage.classList.add("is-error");
    } finally {
      submitButton.disabled = false;
    }
  });
})();
