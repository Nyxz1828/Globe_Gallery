"use strict";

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
  els.locationStatus.textContent = "Finding your location...";
  navigator.geolocation.getCurrentPosition(
    (position) => {
      els.latInput.value = position.coords.latitude.toFixed(6);
      els.lngInput.value = position.coords.longitude.toFixed(6);
      els.locationStatus.textContent = `Location captured with +/-${Math.round(position.coords.accuracy)} m accuracy.`;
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
