"use strict";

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
