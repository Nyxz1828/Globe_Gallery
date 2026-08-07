"use strict";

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
    showToast(shouldUseSupabase() ? "Memory saved to Supabase." : "Memory saved to this browser.");
    document.querySelector("#memories").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    console.error(error);
    els.saveBtn.disabled = false;
    showToast(error.message || "The memory could not be saved.");
  }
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
      const imageUrl = getObjectUrl(memory);
      card.innerHTML = `
        <div class="memory-image-frame">
          ${imageUrl
            ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(memoryTitle(memory))}" loading="lazy" />`
            : `<div class="memory-image-missing">${escapeHtml(memory.imageError || "Image unavailable")}</div>`}
        </div>
        <div class="memory-card-content">
          <time datetime="${new Date(memory.timestamp).toISOString()}">${escapeHtml(formatDate(memory.timestamp, { hour: "numeric", minute: "2-digit" }))}</time>
          <h3>${escapeHtml(memoryTitle(memory))}</h3>
          <p>${escapeHtml(memory.place || coordinatesText(memory) || "No location saved")}</p>
        </div>`;
      const image = card.querySelector("img");
      image?.addEventListener("error", async () => {
        if (!memory.imagePath || image.dataset.retried) {
          image.replaceWith(createMissingImageElement(memory.imageError || "Image unavailable"));
          return;
        }
        image.dataset.retried = "true";
        const refreshedUrl = await refreshMemoryImageUrl(memory);
        if (refreshedUrl) image.src = refreshedUrl;
        else image.replaceWith(createMissingImageElement(memory.imageError || "Image unavailable"));
      });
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
  if (!url) {
    showToast("Image is unavailable.");
    return;
  }
  els.modalImage.src = url;
  els.modalDate.textContent = formatDate(memory.timestamp, { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  els.modalCaption.textContent = memoryTitle(memory);
  els.modalPlace.textContent = memory.place || "No place name saved";
  els.modalCoordinates.textContent = coordinatesText(memory) || "No coordinates saved";
  els.downloadPhotoBtn.href = url;
  els.downloadPhotoBtn.download = `atlas-memory-${dateKey(memory.timestamp)}-${memory.id}.jpg`;
  els.modal.showModal();
}

function createMissingImageElement(message = "Image unavailable") {
  const missing = document.createElement("div");
  missing.className = "memory-image-missing";
  missing.textContent = message;
  return missing;
}

async function deleteCurrentMemory() {
  if (state.currentModalId == null) return;
  if (!confirm(shouldUseSupabase() ? "Delete this memory from Supabase?" : "Delete this memory from this browser?")) return;
  await removeMemory(state.currentModalId);
  state.currentModalId = null;
  els.modal.close();
  await refreshMemories();
  showToast("Memory deleted.");
}
