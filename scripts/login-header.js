"use strict";

const loginHeaderState = {
  client: null,
  user: null,
  isBusy: false,
};

function getSupabaseConfig() {
  const config = window.SUPABASE_CONFIG || {};
  return {
    url: config.url || "",
    anonKey: config.anonKey || "",
  };
}

function getSupabaseClient() {
  if (loginHeaderState.client) return loginHeaderState.client;

  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey || !window.supabase?.createClient) return null;

  loginHeaderState.client = window.supabase.createClient(url, anonKey);
  return loginHeaderState.client;
}

function renderLoginHeader() {
  const mount = document.getElementById("loginHeader");
  if (!mount) return;

  const client = getSupabaseClient();
  if (!client) {
    mount.innerHTML = '<span class="auth-status">Add Supabase anon key</span>';
    return;
  }

  if (loginHeaderState.user) {
    const email = loginHeaderState.user.email || "Signed in";
    const safeEmail = escapeAuthHtml(email);
    mount.innerHTML = `
      <span class="auth-user" title="${safeEmail}">${safeEmail}</span>
      <button class="auth-button" type="button" id="signOutBtn">Sign out</button>
    `;
    document.getElementById("signOutBtn")?.addEventListener("click", signOut);
    return;
  }

  mount.innerHTML = `
    <a class="auth-button" href="login.html">Login</a>
  `;
}

async function signIn(event) {
  event.preventDefault();
  const client = getSupabaseClient();
  if (!client || loginHeaderState.isBusy) return;

  const email = document.getElementById("loginEmail")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;
  if (!email || !password) return;

  loginHeaderState.isBusy = true;
  renderLoginHeader();

  const { error } = await client.auth.signInWithPassword({ email, password });
  loginHeaderState.isBusy = false;

  if (error) {
    showAuthMessage(error.message || "Sign in failed.");
    renderLoginHeader();
    return;
  }
  await refreshAfterAuthChange();
}

async function signInWithGoogle() {
  const client = getSupabaseClient();
  if (!client) return;

  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/login.html`,
    },
  });

  if (error) showAuthMessage(error.message || "Google login failed.");
}

async function signUp() {
  const client = getSupabaseClient();
  if (!client || loginHeaderState.isBusy) return;

  const email = document.getElementById("loginEmail")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;
  if (!email || !password) {
    showAuthMessage("Enter an email and password first.");
    return;
  }

  loginHeaderState.isBusy = true;
  renderLoginHeader();

  const { error } = await client.auth.signUp({ email, password });
  loginHeaderState.isBusy = false;

  if (!error) await refreshAfterAuthChange();
  showAuthMessage(error ? error.message : "Check your email to confirm your account.");
  renderLoginHeader();
}

async function signOut() {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

function showAuthMessage(message) {
  const loginStatus = document.getElementById("loginStatus");
  if (loginStatus) {
    loginStatus.textContent = message;
  }
  if (typeof showToast === "function") {
    showToast(message);
    return;
  }
  console.info(message);
}

function escapeAuthHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function isSupabaseConfigured() {
  return Boolean(getSupabaseClient());
}

function getCurrentSupabaseUser() {
  return loginHeaderState.user;
}

async function initLoginHeader() {
  const client = getSupabaseClient();
  if (!client) {
    renderLoginHeader();
    return;
  }

  const { data } = await client.auth.getSession();
  loginHeaderState.user = data.session?.user || null;
  if (loginHeaderState.user) await updateUserProfile();
  renderLoginHeader();
  await refreshAfterAuthChange();

  client.auth.onAuthStateChange(async (_event, session) => {
    loginHeaderState.user = session?.user || null;
    if (loginHeaderState.user) await updateUserProfile();
    renderLoginHeader();
    await refreshAfterAuthChange();
  });
}

document.addEventListener("DOMContentLoaded", initLoginHeader);

async function updateUserProfile() {
  const client = getSupabaseClient();
  const user = getCurrentSupabaseUser();
  if (!client || !user) return;

  const location = await getLoginLocation();
  const loginMethod = getLoginMethod(user);
  const usernameBase = user.user_metadata?.username || user.user_metadata?.name || user.email?.split("@")[0] || "user";
  const username = `${usernameBase}-${user.id.slice(0, 8)}`;
  const { error } = await client.from("user_table").upsert({
    user_id: user.id,
    username,
    login_method: loginMethod,
    last_login_time: new Date().toISOString(),
    login_location: location,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  if (error) console.error(error);
}

function getLoginMethod(user) {
  return user.app_metadata?.provider || user.identities?.[0]?.provider || "email";
}

function getLoginLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
    );
  });
}

async function refreshAfterAuthChange() {
  if (typeof refreshMemories !== "function") return;
  try {
    await refreshMemories();
  } catch (error) {
    console.error(error);
    showAuthMessage("Could not load Supabase memories.");
  }
}
