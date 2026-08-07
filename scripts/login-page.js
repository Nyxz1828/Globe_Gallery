"use strict";

const loginPageEls = {
  form: document.getElementById("loginPageForm"),
  signUpBtn: document.getElementById("loginPageSignUp"),
  googleBtn: document.getElementById("googleLoginBtn"),
  submitBtn: document.getElementById("loginPageSubmit"),
  status: document.getElementById("loginStatus"),
};

async function initLoginPage() {
  const client = getSupabaseClient();
  if (!client) {
    setLoginStatus("Supabase is not configured.");
    disableLoginPage(true);
    return;
  }

  const { data } = await client.auth.getSession();
  if (data.session?.user) {
    await updateUserProfile();
    setLoginStatus("You are signed in. Redirecting...");
    window.location.href = "index.html";
    return;
  }

  loginPageEls.form?.addEventListener("submit", async (event) => {
    loginPageEls.submitBtn.disabled = true;
    await signIn(event);
    loginPageEls.submitBtn.disabled = false;
    const { data: sessionData } = await client.auth.getSession();
    if (sessionData.session?.user) window.location.href = "index.html";
  });

  loginPageEls.signUpBtn?.addEventListener("click", async () => {
    loginPageEls.signUpBtn.disabled = true;
    await signUp();
    loginPageEls.signUpBtn.disabled = false;
  });

  loginPageEls.googleBtn?.addEventListener("click", signInWithGoogle);
}

function setLoginStatus(message) {
  if (loginPageEls.status) loginPageEls.status.textContent = message;
}

function disableLoginPage(disabled) {
  loginPageEls.form?.querySelectorAll("input, button").forEach((element) => {
    element.disabled = disabled;
  });
  if (loginPageEls.googleBtn) loginPageEls.googleBtn.disabled = disabled;
}

document.addEventListener("DOMContentLoaded", initLoginPage);
