"use strict";

function revokeObjectUrls() {
  for (const url of state.objectUrls.values()) URL.revokeObjectURL(url);
  state.objectUrls.clear();
}

function getObjectUrl(memory) {
  if (memory.imageUrl) return memory.imageUrl;
  if (!memory.photo) return "";
  if (!state.objectUrls.has(memory.id)) {
    state.objectUrls.set(memory.id, URL.createObjectURL(memory.photo));
  }
  return state.objectUrls.get(memory.id);
}

function localDateTimeValue(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.remove("visible"), 2600);
}

function formatDate(timestamp, options) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(timestamp));
}

function dateKey(timestamp) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function memoryTitle(memory) {
  return memory.caption || memory.place || "Untitled memory";
}

function coordinatesText(memory) {
  if (!Number.isFinite(memory.lat) || !Number.isFinite(memory.lng)) return "";
  return `${memory.lat.toFixed(5)}, ${memory.lng.toFixed(5)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
