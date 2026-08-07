"use strict";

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
