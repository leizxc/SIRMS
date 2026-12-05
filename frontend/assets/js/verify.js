import { supabase } from "./supabase-client.js";

(() => {
  "use strict";

  const form = document.querySelector(".verify-form");
  const emailDisplay = document.getElementById("verify-email");
  const codeInput = document.getElementById("verify-code");
  const otpGroup = document.querySelector(".otp-inputs");
  const message = document.querySelector(".register-message");
  const submit = form?.querySelector('[type="submit"]');
  const resend = document.querySelector(".resend-button");
  const digits = [...(otpGroup?.querySelectorAll(".otp-digit") || [])];

  if (!form || !emailDisplay || !codeInput || !otpGroup || !message || !submit || !resend || !digits.length) return;

  const params = new URLSearchParams(window.location.search);
  const email = (
    params.get("email") || sessionStorage.getItem("sirms.pending-signup-email") || ""
  ).trim().toLowerCase();
  const otpLength = digits.length;
  const resendCooldownMs = 60_000;
  const resendCooldownKey = `sirms.verify-resend-until:${email}`;
  let resendTimer;
  let resendInFlight = false;
  emailDisplay.textContent = email || "No pending email found";

  function updateResendButton() {
    const resendUntil = Number(sessionStorage.getItem(resendCooldownKey) || 0);
    const secondsLeft = Math.max(0, Math.ceil((resendUntil - Date.now()) / 1000));
    resend.disabled = resendInFlight || !email || secondsLeft > 0;
    resend.textContent = secondsLeft > 0
      ? `Send another code in ${secondsLeft}s`
      : "Send another code";

    if (secondsLeft > 0 && !resendTimer) {
      resendTimer = window.setInterval(() => {
        if (Date.now() >= resendUntil) {
          window.clearInterval(resendTimer);
          resendTimer = undefined;
          sessionStorage.removeItem(resendCooldownKey);
        }
        updateResendButton();
      }, 1000);
    }
  }

  updateResendButton();

  function showMessage(text, success = false) {
    message.hidden = false;
    message.className = `register-message ${success ? "is-success" : "is-error"}`;
    message.textContent = text;
  }

  function syncToken() {
    codeInput.value = digits.map((input) => input.value).join("");
    return codeInput.value;
  }

  function clearCode() {
    digits.forEach((input) => (input.value = ""));
    syncToken();
    digits[0].focus();
  }

  function fillCode(value, startAt = 0) {
    const numbers = value.replace(/\D/g, "").slice(0, otpLength);
    if (numbers.length === otpLength) {
      digits.forEach((input, index) => (input.value = numbers[index]));
    } else {
      [...numbers].forEach((number, offset) => {
        const target = startAt + offset;
        if (digits[target]) digits[target].value = number;
      });
    }
    syncToken();
    const nextEmpty = digits.findIndex((input) => !input.value);
    digits[nextEmpty === -1 ? otpLength - 1 : nextEmpty].focus();
  }

  digits.forEach((input, index) => {
    input.addEventListener("input", () => {
      const value = input.value.replace(/\D/g, "");
      if (value.length > 1) {
        fillCode(value, index);
        return;
      }
      input.value = value.slice(-1);
      syncToken();
      if (input.value && index < otpLength - 1) digits[index + 1].focus();
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace") {
        if (!input.value && index > 0) {
          event.preventDefault();
          digits[index - 1].value = "";
          syncToken();
          digits[index - 1].focus();
        }
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        digits[index - 1].focus();
      } else if (event.key === "ArrowRight" && index < otpLength - 1) {
        event.preventDefault();
        digits[index + 1].focus();
      } else if (event.key === "Delete") {
        input.value = "";
        syncToken();
      }
    });

    input.addEventListener("paste", (event) => {
      event.preventDefault();
      const pasted = event.clipboardData?.getData("text") || "";
      fillCode(pasted, index);
    });
  });

  if (!email) {
    showMessage("No pending email was found. Please register first.");
    submit.disabled = true;
    resend.disabled = true;
    digits.forEach((input) => (input.disabled = true));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!email) return;

    const token = syncToken();
    if (token.length !== otpLength) {
      showMessage(`Enter all ${otpLength} digits from the email.`);
      digits.find((input) => !input.value)?.focus();
      return;
    }

    submit.disabled = true;
    showMessage("Checking your code…", true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      if (error) throw error;

      await supabase.auth.signOut();
      sessionStorage.removeItem("sirms.pending-signup-email");
      sessionStorage.removeItem(resendCooldownKey);
      showMessage("Email confirmed. Taking you to login…", true);
      window.setTimeout(() => (window.location.href = "login.html?verified=1"), 900);
    } catch (error) {
      showMessage(error.message || "That code is invalid or expired. Try again.");
    } finally {
      submit.disabled = false;
    }
  });

  resend.addEventListener("click", async () => {
    if (!email || resendInFlight || resend.disabled) return;
    resendInFlight = true;
    updateResendButton();
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      clearCode();
      sessionStorage.setItem(resendCooldownKey, String(Date.now() + resendCooldownMs));
      showMessage("A new verification code was sent. Check your inbox.", true);
      updateResendButton();
    } catch (error) {
      showMessage(error.message || "Unable to send another code right now.");
    } finally {
      resendInFlight = false;
      updateResendButton();
    }
  });
})();
