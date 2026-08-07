"use strict";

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
