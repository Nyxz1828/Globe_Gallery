"use strict";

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
      data.push({ ...memory, photo: await blobToDataUrl(await getMemoryBlob(memory)) });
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

async function getMemoryBlob(memory) {
  if (memory.photo) return memory.photo;
  if (!memory.imageUrl) throw new Error("Photo URL is unavailable");
  const response = await fetch(memory.imageUrl);
  if (!response.ok) throw new Error("Photo could not be downloaded");
  return response.blob();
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
