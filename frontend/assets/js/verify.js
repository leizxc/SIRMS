import { supabase } from "./supabase-client.js";

(() => {
  "use strict";

  const form = document.querySelector(".verify-form");
  const emailInput = document.getElementById("verify-email");
  const tokenInput = document.getElementById("verify-code");
  const message = document.querySelector(".register-message");
  const submit = form?.querySelector('[type="submit"]');
  const resend = document.querySelector(".resend-button");
  if (!form || !emailInput || !tokenInput || !message || !submit || !resend) return;

  const params = new URLSearchParams(window.location.search);
  const email = (
    params.get("email") || sessionStorage.getItem("sirms.pending-signup-email") || ""
  ).trim().toLowerCase();
  emailInput.value = email;

  if (!email) {
    message.hidden = false;
    message.className = "register-message is-error";
    message.textContent = "No pending email was found. Please register first.";
    submit.disabled = true;
    resend.disabled = true;
  }

  function showMessage(text, success = false) {
    message.hidden = false;
    message.className = `register-message ${success ? "is-success" : "is-error"}`;
    message.textContent = text;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!email) return;
    submit.disabled = true;
    showMessage("Checking your code…", true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: tokenInput.value.trim(),
        type: "email",
      });
      if (error) throw error;

      await supabase.auth.signOut();
      sessionStorage.removeItem("sirms.pending-signup-email");
      showMessage("Email confirmed. Taking you to login…", true);
      window.setTimeout(() => (window.location.href = "login.html?verified=1"), 900);
    } catch (error) {
      showMessage(error.message || "That code is invalid or expired. Try again.");
    } finally {
      submit.disabled = false;
    }
  });

  resend.addEventListener("click", async () => {
    if (!email) return;
    resend.disabled = true;
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      showMessage("A new verification code was sent. Check your inbox.", true);
    } catch (error) {
      showMessage(error.message || "Unable to send another code right now.");
    } finally {
      window.setTimeout(() => (resend.disabled = false), 3000);
    }
  });
})();
