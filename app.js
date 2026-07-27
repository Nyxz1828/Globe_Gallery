"use strict";

const DB_NAME = "atlas-booth-db";
const STORE_NAME = "memories";
const DB_VERSION = 1;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const state = {
  db: null,
  stream: null,
  facingMode: "user",
  capturedBlob: null,
  memories: [],
  filteredMemories: [],
  currentModalId: null,
  globe: null,
  objectUrls: new Map(),
};

const els = {
  video: $("#cameraVideo"),
  canvas: $("#captureCanvas"),
  preview: $("#capturePreview"),
  cameraEmpty: $("#cameraEmpty"),
  cameraControls: $("#cameraControls"),
  cameraBadge: $("#cameraBadge"),
  startCameraBtn: $("#startCameraBtn"),
  switchCameraBtn: $("#switchCameraBtn"),
  stopCameraBtn: $("#stopCameraBtn"),
  captureBtn: $("#captureBtn"),
  fileInput: $("#fileInput"),
  countdown: $("#countdown"),
  flash: $("#flash"),
  memoryForm: $("#memoryForm"),
  captionInput: $("#captionInput"),
  placeInput: $("#placeInput"),
  dateInput: $("#dateInput"),
  latInput: $("#latInput"),
  lngInput: $("#lngInput"),
  locationStatus: $("#locationStatus"),
  locateBtn: $("#locateBtn"),
  retakeBtn: $("#retakeBtn"),
  saveBtn: $("#saveBtn"),
  searchInput: $("#searchInput"),
  sortSelect: $("#sortSelect"),
  gallery: $("#gallery"),
  emptyState: $("#emptyState"),
  loadDemoBtn: $("#loadDemoBtn"),
  photoCount: $("#photoCount"),
  placeCount: $("#placeCount"),
  dayCount: $("#dayCount"),
  modal: $("#memoryModal"),
  modalCloseBtn: $("#modalCloseBtn"),
  modalImage: $("#modalImage"),
  modalDate: $("#modalDate"),
  modalCaption: $("#modalCaption"),
  modalPlace: $("#modalPlace"),
  modalCoordinates: $("#modalCoordinates"),
  downloadPhotoBtn: $("#downloadPhotoBtn"),
  deleteMemoryBtn: $("#deleteMemoryBtn"),
  toast: $("#toast"),
  exportBtn: $("#exportBtn"),
  importBackupInput: $("#importBackupInput"),
  clearAllBtn: $("#clearAllBtn"),
  globeFallback: $("#globeFallback"),
  navToggle: $("#navToggle"),
  mainNav: $("#mainNav"),
};

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
        store.createIndex("timestamp", "timestamp");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function dbRequest(mode, callback) {
  return new Promise((resolve, reject) => {
    const transaction = state.db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = callback(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const getAllMemories = () => dbRequest("readonly", (store) => store.getAll());
const addMemory = (memory) => dbRequest("readwrite", (store) => store.add(memory));
const removeMemory = (id) => dbRequest("readwrite", (store) => store.delete(id));
const clearMemories = () => dbRequest("readwrite", (store) => store.clear());

function revokeObjectUrls() {
  for (const url of state.objectUrls.values()) URL.revokeObjectURL(url);
  state.objectUrls.clear();
}

function getObjectUrl(memory) {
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

function updateLocationStatus() {
  const lat = Number.parseFloat(els.latInput.value);
  const lng = Number.parseFloat(els.lngInput.value);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    els.locationStatus.textContent = `Location ready: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } else {
    els.locationStatus.textContent = "No location selected yet. You can still save the photo without a globe pin.";
  }
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("Camera access is not supported in this browser.");
    return;
  }
  stopCamera();
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: state.facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
    els.video.srcObject = state.stream;
    els.video.hidden = false;
    els.preview.hidden = true;
    els.cameraEmpty.hidden = true;
    els.cameraControls.hidden = false;
    els.cameraControls.style.display = "flex";
    els.cameraBadge.classList.add("visible");
    els.video.classList.toggle("mirrored", state.facingMode === "user");
    state.capturedBlob = null;
    els.saveBtn.disabled = true;
    els.retakeBtn.hidden = true;
  } catch (error) {
    console.error(error);
    showToast("Camera permission was denied or the camera is unavailable.");
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  els.video.srcObject = null;
  els.cameraBadge.classList.remove("visible");
}

async function switchCamera() {
  state.facingMode = state.facingMode === "user" ? "environment" : "user";
  await startCamera();
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function capturePhoto() {
  if (!state.stream || !els.video.videoWidth) return;
  els.captureBtn.disabled = true;
  for (const value of [3, 2, 1]) {
    els.countdown.textContent = value;
    await delay(650);
  }
  els.countdown.textContent = "";
  const width = els.video.videoWidth;
  const height = els.video.videoHeight;
  els.canvas.width = width;
  els.canvas.height = height;
  const context = els.canvas.getContext("2d");
  if (state.facingMode === "user") {
    context.translate(width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(els.video, 0, 0, width, height);
  els.flash.classList.remove("active");
  void els.flash.offsetWidth;
  els.flash.classList.add("active");
  state.capturedBlob = await new Promise((resolve) => els.canvas.toBlob(resolve, "image/jpeg", 0.9));
  showCapturedPreview(state.capturedBlob);
  stopCamera();
  els.captureBtn.disabled = false;
}

function showCapturedPreview(blob) {
  const oldUrl = els.preview.dataset.url;
  if (oldUrl) URL.revokeObjectURL(oldUrl);
  const url = URL.createObjectURL(blob);
  els.preview.dataset.url = url;
  els.preview.src = url;
  els.preview.hidden = false;
  els.video.hidden = true;
  els.cameraEmpty.hidden = true;
  els.cameraControls.hidden = true;
  els.cameraControls.style.display = "none";
  els.cameraBadge.classList.remove("visible");
  els.saveBtn.disabled = false;
  els.retakeBtn.hidden = false;
}

function resetCapture({ resetForm = false } = {}) {
  state.capturedBlob = null;
  if (els.preview.dataset.url) URL.revokeObjectURL(els.preview.dataset.url);
  els.preview.removeAttribute("src");
  els.preview.hidden = true;
  els.preview.dataset.url = "";
  els.video.hidden = true;
  els.cameraEmpty.hidden = false;
  els.cameraControls.hidden = true;
  els.cameraControls.style.display = "none";
  els.saveBtn.disabled = true;
  els.retakeBtn.hidden = true;
  stopCamera();
  if (resetForm) {
    els.memoryForm.reset();
    els.dateInput.value = localDateTimeValue();
    updateLocationStatus();
  }
}

function handleImportedPhoto(file) {
  if (!file?.type.startsWith("image/")) {
    showToast("Please choose an image file.");
    return;
  }
  state.capturedBlob = file;
  showCapturedPreview(file);
  stopCamera();
}

function getCurrentLocation() {
  if (!navigator.geolocation) {
    showToast("Geolocation is not supported in this browser.");
    return;
  }
  els.locateBtn.disabled = true;
  els.locationStatus.textContent = "Finding your location…";
  navigator.geolocation.getCurrentPosition(
    (position) => {
      els.latInput.value = position.coords.latitude.toFixed(6);
      els.lngInput.value = position.coords.longitude.toFixed(6);
      els.locationStatus.textContent = `Location captured with ±${Math.round(position.coords.accuracy)} m accuracy.`;
      els.locateBtn.disabled = false;
    },
    (error) => {
      console.error(error);
      els.locationStatus.textContent = "Location permission was denied. Enter coordinates manually if needed.";
      els.locateBtn.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}

async function saveCurrentMemory(event) {
  event.preventDefault();
  if (!state.capturedBlob) {
    showToast("Take or import a photo first.");
    return;
  }
  const latValue = Number.parseFloat(els.latInput.value);
  const lngValue = Number.parseFloat(els.lngInput.value);
  const lat = Number.isFinite(latValue) ? latValue : null;
  const lng = Number.isFinite(lngValue) ? lngValue : null;

  if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) {
    showToast("The latitude or longitude is outside the valid range.");
    return;
  }

  const memory = {
    photo: state.capturedBlob,
    caption: els.captionInput.value.trim(),
    place: els.placeInput.value.trim(),
    timestamp: new Date(els.dateInput.value).getTime(),
    lat,
    lng,
    createdAt: Date.now(),
  };
  if (!Number.isFinite(memory.timestamp)) memory.timestamp = Date.now();

  els.saveBtn.disabled = true;
  try {
    await addMemory(memory);
    resetCapture({ resetForm: true });
    await refreshMemories();
    showToast("Memory saved to this browser.");
    document.querySelector("#memories").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error(error);
    els.saveBtn.disabled = false;
    showToast("The memory could not be saved. Browser storage may be full.");
  }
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

function applyFilters() {
  const query = els.searchInput.value.trim().toLowerCase();
  const direction = els.sortSelect.value === "oldest" ? 1 : -1;
  state.filteredMemories = state.memories
    .filter((memory) => `${memory.caption || ""} ${memory.place || ""}`.toLowerCase().includes(query))
    .sort((a, b) => (a.timestamp - b.timestamp) * direction);
  renderGallery();
}

function renderGallery() {
  els.gallery.innerHTML = "";
  const grouped = new Map();
  for (const memory of state.filteredMemories) {
    const key = dateKey(memory.timestamp);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(memory);
  }

  for (const [, memories] of grouped) {
    const group = document.createElement("section");
    const date = memories[0].timestamp;
    group.innerHTML = `
      <div class="date-group-title">
        ${escapeHtml(formatDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}
        <span>${memories.length} ${memories.length === 1 ? "memory" : "memories"}</span>
      </div>
      <div class="memory-grid"></div>`;
    const grid = group.querySelector(".memory-grid");
    for (const memory of memories) {
      const card = document.createElement("article");
      card.className = "memory-card";
      card.tabIndex = 0;
      card.innerHTML = `
        <img src="${getObjectUrl(memory)}" alt="${escapeHtml(memoryTitle(memory))}" />
        <div class="memory-card-content">
          <time datetime="${new Date(memory.timestamp).toISOString()}">${escapeHtml(formatDate(memory.timestamp, { hour: "numeric", minute: "2-digit" }))}</time>
          <h3>${escapeHtml(memoryTitle(memory))}</h3>
          <p>${escapeHtml(memory.place || coordinatesText(memory) || "No location saved")}</p>
        </div>`;
      card.addEventListener("click", () => openMemory(memory.id));
      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") openMemory(memory.id);
      });
      grid.append(card);
    }
    els.gallery.append(group);
  }

  const hasResults = state.filteredMemories.length > 0;
  els.emptyState.hidden = hasResults || state.memories.length > 0;
  if (!hasResults && state.memories.length > 0) {
    els.gallery.innerHTML = `<div class="empty-state"><h3>No matching memories.</h3><p>Try a different place or caption.</p></div>`;
  }
}

function coordinatesText(memory) {
  if (!Number.isFinite(memory.lat) || !Number.isFinite(memory.lng)) return "";
  return `${memory.lat.toFixed(5)}, ${memory.lng.toFixed(5)}`;
}

function updateStats() {
  els.photoCount.textContent = state.memories.length;
  const places = new Set(state.memories.map((m) => m.place?.trim().toLowerCase()).filter(Boolean));
  els.placeCount.textContent = places.size || new Set(state.memories.filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng)).map((m) => `${m.lat.toFixed(2)},${m.lng.toFixed(2)}`)).size;
  els.dayCount.textContent = new Set(state.memories.map((m) => dateKey(m.timestamp))).size;
}

async function refreshMemories() {
  revokeObjectUrls();
  state.memories = await getAllMemories();
  updateStats();
  applyFilters();
  updateGlobe();
}

function openMemory(id) {
  const memory = state.memories.find((item) => item.id === id);
  if (!memory) return;
  state.currentModalId = id;
  const url = getObjectUrl(memory);
  els.modalImage.src = url;
  els.modalDate.textContent = formatDate(memory.timestamp, { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  els.modalCaption.textContent = memoryTitle(memory);
  els.modalPlace.textContent = memory.place || "No place name saved";
  els.modalCoordinates.textContent = coordinatesText(memory) || "No coordinates saved";
  els.downloadPhotoBtn.href = url;
  els.downloadPhotoBtn.download = `atlas-memory-${dateKey(memory.timestamp)}-${memory.id}.jpg`;
  els.modal.showModal();
}

async function deleteCurrentMemory() {
  if (state.currentModalId == null) return;
  if (!confirm("Delete this memory from this browser?")) return;
  await removeMemory(state.currentModalId);
  state.currentModalId = null;
  els.modal.close();
  await refreshMemories();
  showToast("Memory deleted.");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function initGlobe() {
  if (typeof Globe !== "function") {
    els.globeFallback.hidden = false;
    els.globeFallback.style.display = "grid";
    return;
  }
  const container = $("#globe");
  state.globe = Globe()(container)
    .backgroundColor("rgba(0,0,0,0)")
    .globeImageUrl("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg")
    .bumpImageUrl("https://unpkg.com/three-globe/example/img/earth-topology.png")
    .showAtmosphere(true)
    .atmosphereColor("#6fd5d2")
    .atmosphereAltitude(0.17)
    .pointLat("lat")
    .pointLng("lng")
    .pointAltitude(0.06)
    .pointRadius((point) => Math.min(0.35, 0.15 + point.count * 0.03))
    .pointColor(() => "#ffb43a")
    .pointLabel((point) => `<div style="padding:7px 9px;background:#071b2d;color:white;border-radius:8px;font-family:system-ui;font-size:12px"><b>${escapeHtml(point.place)}</b><br>${point.count} ${point.count === 1 ? "memory" : "memories"}</div>`)
    .onPointClick((point) => {
      state.globe.pointOfView({ lat: point.lat, lng: point.lng, altitude: 1.25 }, 900);
      setTimeout(() => openMemory(point.ids[0]), 450);
    });

  state.globe.controls().autoRotate = true;
  state.globe.controls().autoRotateSpeed = 0.35;
  state.globe.controls().enableDamping = true;
  resizeGlobe();
  window.addEventListener("resize", resizeGlobe);
}

function resizeGlobe() {
  if (!state.globe) return;
  const wrap = $(".globe-wrap");
  state.globe.width(wrap.clientWidth).height(wrap.clientHeight);
}

function updateGlobe() {
  if (!state.globe) return;
  const locationMap = new Map();
  for (const memory of state.memories) {
    if (!Number.isFinite(memory.lat) || !Number.isFinite(memory.lng)) continue;
    const key = `${memory.lat.toFixed(4)},${memory.lng.toFixed(4)}`;
    if (!locationMap.has(key)) {
      locationMap.set(key, { lat: memory.lat, lng: memory.lng, place: memory.place || coordinatesText(memory), count: 0, ids: [] });
    }
    const point = locationMap.get(key);
    point.count += 1;
    point.ids.push(memory.id);
  }
  const points = [...locationMap.values()];
  state.globe.pointsData(points).ringsData(points).ringLat("lat").ringLng("lng").ringColor(() => () => "rgba(255,180,58,.65)").ringMaxRadius(.8).ringPropagationSpeed(.8).ringRepeatPeriod(1200);
}

function svgBlob(title, subtitle, colors) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs>
    <rect width="1200" height="900" fill="url(#g)"/>
    <circle cx="940" cy="180" r="100" fill="#ffd987" opacity=".9"/>
    <path d="M0 650L270 430L500 620L735 330L1200 660V900H0Z" fill="#082638" opacity=".72"/>
    <path d="M0 735L330 560L570 720L870 510L1200 700V900H0Z" fill="#051824" opacity=".72"/>
    <text x="70" y="110" fill="white" font-family="Georgia" font-size="65" font-weight="700">${title}</text>
    <text x="74" y="165" fill="white" opacity=".7" font-family="Arial" font-size="24">${subtitle}</text>
  </svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}

async function loadDemoMemories() {
  if (state.memories.length && !confirm("Add three sample memories to your existing gallery?")) return;
  const now = Date.now();
  const demo = [
    { caption: "Lanterns after the rain", place: "Tokyo, Japan", lat: 35.6762, lng: 139.6503, timestamp: now - 86400000, photo: svgBlob("Tokyo", "Night lights and a quiet street", ["#5369a8", "#e67566"]) },
    { caption: "A slow island morning", place: "Penang, Malaysia", lat: 5.4164, lng: 100.3327, timestamp: now - 86400000 * 11, photo: svgBlob("Penang", "Sea air before breakfast", ["#3faeb7", "#e7c886"]) },
    { caption: "Tea above the clouds", place: "Nantou, Taiwan", lat: 23.9609, lng: 120.9719, timestamp: now - 86400000 * 28, photo: svgBlob("Nantou", "Mountain mist and green ridges", ["#4e9a91", "#b7cf91"]) },
  ];
  for (const memory of demo) await addMemory({ ...memory, createdAt: Date.now() });
  await refreshMemories();
  showToast("Sample memories added.");
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/data:(.*?);base64/)?.[1] || "application/octet-stream";
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function exportBackup() {
  if (!state.memories.length) {
    showToast("There are no memories to export.");
    return;
  }
  els.exportBtn.disabled = true;
  try {
    const data = [];
    for (const memory of state.memories) {
      data.push({ ...memory, photo: await blobToDataUrl(memory.photo) });
    }
    const backup = new Blob([JSON.stringify({ app: "Atlas Booth", version: 1, exportedAt: Date.now(), memories: data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(backup);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `atlas-booth-backup-${dateKey(Date.now())}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    els.exportBtn.disabled = false;
  }
}

async function importBackup(file) {
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.memories)) throw new Error("Invalid backup format");
    for (const memory of parsed.memories) {
      const { id, ...rest } = memory;
      await addMemory({ ...rest, photo: dataUrlToBlob(memory.photo) });
    }
    await refreshMemories();
    showToast(`${parsed.memories.length} memories imported.`);
  } catch (error) {
    console.error(error);
    showToast("This file is not a valid Atlas Booth backup.");
  } finally {
    els.importBackupInput.value = "";
  }
}

function initRevealAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  $$(".reveal").forEach((element) => observer.observe(element));
}

function bindEvents() {
  els.startCameraBtn.addEventListener("click", startCamera);
  els.switchCameraBtn.addEventListener("click", switchCamera);
  els.stopCameraBtn.addEventListener("click", () => resetCapture());
  els.captureBtn.addEventListener("click", capturePhoto);
  els.fileInput.addEventListener("change", (event) => handleImportedPhoto(event.target.files?.[0]));
  els.locateBtn.addEventListener("click", getCurrentLocation);
  els.retakeBtn.addEventListener("click", startCamera);
  els.memoryForm.addEventListener("submit", saveCurrentMemory);
  els.latInput.addEventListener("input", updateLocationStatus);
  els.lngInput.addEventListener("input", updateLocationStatus);
  els.searchInput.addEventListener("input", applyFilters);
  els.sortSelect.addEventListener("change", applyFilters);
  els.loadDemoBtn.addEventListener("click", loadDemoMemories);
  els.modalCloseBtn.addEventListener("click", () => els.modal.close());
  els.modal.addEventListener("click", (event) => {
    if (event.target === els.modal) els.modal.close();
  });
  els.deleteMemoryBtn.addEventListener("click", deleteCurrentMemory);
  els.exportBtn.addEventListener("click", exportBackup);
  els.importBackupInput.addEventListener("change", (event) => event.target.files?.[0] && importBackup(event.target.files[0]));
  els.clearAllBtn.addEventListener("click", async () => {
    if (!state.memories.length || !confirm("Delete every saved memory from this browser? This cannot be undone unless you exported a backup.")) return;
    await clearMemories();
    await refreshMemories();
    showToast("All memories cleared.");
  });
  $$('[data-scroll-to]').forEach((button) => button.addEventListener("click", () => {
    document.getElementById(button.dataset.scrollTo)?.scrollIntoView({ behavior: "smooth" });
    els.mainNav.classList.remove("open");
  }));
  els.navToggle.addEventListener("click", () => {
    const open = els.mainNav.classList.toggle("open");
    els.navToggle.setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("beforeunload", stopCamera);
}

async function init() {
  els.dateInput.value = localDateTimeValue();
  bindEvents();
  initRevealAnimations();
  initGlobe();
  try {
    state.db = await openDatabase();
    await refreshMemories();
  } catch (error) {
    console.error(error);
    showToast("Browser storage could not be opened.");
  }
}

init();
