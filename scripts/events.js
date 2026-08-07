"use strict";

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
    if (shouldUseSupabase?.()) {
      showToast("Delete cloud memories one at a time.");
      return;
    }
    if (!state.memories.length || !confirm("Delete every saved memory from this browser? This cannot be undone unless you exported a backup.")) return;
    await clearMemories();
    await refreshMemories();
    showToast("All memories cleared.");
  });
  $$("[data-scroll-to]").forEach((button) => button.addEventListener("click", () => {
    document.getElementById(button.dataset.scrollTo)?.scrollIntoView({ behavior: "smooth" });
    els.mainNav.classList.remove("open");
  }));
  els.navToggle.addEventListener("click", () => {
    const open = els.mainNav.classList.toggle("open");
    els.navToggle.setAttribute("aria-expanded", String(open));
  });
  window.addEventListener("beforeunload", stopCamera);
}
