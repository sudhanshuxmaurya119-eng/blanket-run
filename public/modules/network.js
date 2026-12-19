import { $, el } from "./ui.js";
let snapshot, map, markers, routeLayer, selected, activeRoute;
const points = () =>
  snapshot ? [...snapshot.supplies, ...snapshot.shelters] : [];
const valid = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lon);
function initMap() {
  if (map || !window.L || $("network").hidden) return;
  map = L.map("network-map", { scrollWheelZoom: false }).setView(
    [28.685, 77.212],
    13,
  );
  markers = L.layerGroup().addTo(map);
  routeLayer = L.layerGroup().addTo(map);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    referrerPolicy: "strict-origin-when-cross-origin",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
  tiles.on("tileerror", () => {
    $("map-status").textContent =
      "Base map tiles are unavailable. Location markers, filters and geographic positions still work. No street navigation is inferred.";
  });
  tiles.addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
}
function filtered() {
  const search = $("network-search").value.trim().toLowerCase(),
    type = $("network-type").value,
    item = $("network-item").value;
  return points().filter(
    (p) =>
      (type === "all" || p.kind === type) &&
      (item === "all" || p.item === item) &&
      `${p.name} ${p.area}`.toLowerCase().includes(search),
  );
}
function details(p) {
  selected = p.id;
  const root = $("location-detail");
  root.replaceChildren(
    el("p", p.kind === "supply" ? "COLLECTION POINT" : "SHELTER", "eyebrow"),
    el("h3", p.name),
    el("p", `${p.area} · ${p.item}`),
  );
  const values =
    p.kind === "supply"
      ? [
          ["Available", p.available],
          ["Collection hours", p.hours || "Not provided"],
        ]
      : [
          ["Unallocated need", p.needed],
          ["Held for pickups", p.reserved],
          ["Marked delivered", p.delivered],
          ["Coordinator priority", p.priority],
        ];
  for (const [label, value] of values) {
    const row = el("div", undefined, "detail-row");
    row.append(el("span", label), el("strong", String(value)));
    root.append(row);
  }
  root.append(
    el(
      "p",
      p.confirmedAt
        ? `Report timestamp: ${new Date(p.confirmedAt).toLocaleString()}`
        : "Report not confirmed.",
      "fine-print",
    ),
  );
  const link = el(
    "a",
    p.kind === "supply" ? "Inspect inventory →" : "Update shelter report →",
    "text-link",
  );
  link.href = p.kind === "supply" ? "#inventory" : "#coordinator";
  root.append(link);
  if (map && valid(p)) map.panTo([p.lat, p.lon]);
}
function draw() {
  if (!snapshot) return;
  initMap();
  const visible = filtered();
  markers?.clearLayers();
  $("location-list").replaceChildren();
  for (const p of visible) {
    const button = el(
      "button",
      undefined,
      `location-card${p.id === selected ? " selected" : ""}`,
    );
    button.type = "button";
    button.append(
      el("span", p.kind === "supply" ? "COLLECTION" : "SHELTER", "eyebrow"),
      el("strong", p.name),
      el(
        "span",
        `${p.kind === "supply" ? p.available : p.needed} ${p.item.toLowerCase()} ${p.kind === "supply" ? "available" : "needed"}`,
      ),
    );
    button.onclick = () => {
      details(p);
      draw();
    };
    $("location-list").append(button);
    if (map && valid(p)) {
      const point = L.circleMarker([p.lat, p.lon], {
        radius: p.id === selected ? 12 : 9,
        color:
          p.id === selected
            ? "#e58c52"
            : p.kind === "supply"
              ? "#2c7b9e"
              : "#da8753",
        weight: 3,
        fillColor: p.kind === "supply" ? "#bfe5f4" : "#f3c7a1",
        fillOpacity: 1,
      }).addTo(markers);
      const popup = el("div");
      popup.append(
        el("strong", p.name),
        el(
          "p",
          `${p.item}: ${p.kind === "supply" ? p.available : p.needed} ${p.kind === "supply" ? "available" : "needed"}`,
        ),
      );
      point.bindPopup(popup);
      point.on("click", () => {
        details(p);
        draw();
      });
      const node = point.getElement();
      if (node) {
        node.setAttribute("tabindex", "0");
        node.setAttribute("role", "button");
        node.setAttribute("aria-label", `${p.name} marker`);
        node.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            details(p);
            draw();
          }
        });
      }
    }
  }
  if (!visible.length)
    $("location-list").append(
      el("p", "No locations match the current search and filters.", "empty"),
    );
  const available = visible
      .filter((p) => p.kind === "supply")
      .reduce((n, p) => n + p.available, 0),
    needed = visible
      .filter((p) => p.kind === "shelter")
      .reduce((n, p) => n + p.needed, 0);
  $("network-counts").textContent =
    `${visible.length} visible locations · ${available} items available · ${needed} items unallocated demand`;
  if (activeRoute && routeLayer) {
    routeLayer.clearLayers();
    L.polyline(
      [activeRoute.origin, ...activeRoute.stops].map((p) => [p.lat, p.lon]),
      { color: "#e58c52", weight: 4, dashArray: "7 6" },
    ).addTo(routeLayer);
  }
}
export function renderNetwork(data) {
  snapshot = data;
  draw();
}
export function initNetwork() {
  for (const id of ["network-search", "network-type", "network-item"])
    $(id).addEventListener(id === "network-search" ? "input" : "change", draw);
  $("network-reset").onclick = () => {
    $("network-search").value = "";
    $("network-type").value = "all";
    $("network-item").value = "all";
    selected = null;
    activeRoute = null;
    routeLayer?.clearLayers();
    draw();
    const bounds = points()
      .filter(valid)
      .map((p) => [p.lat, p.lon]);
    if (bounds.length) map?.fitBounds(bounds, { padding: [45, 45] });
    $("location-detail").replaceChildren(
      el("p", "LOCATION BRIEF", "eyebrow"),
      el("h3", "Select a location."),
      el(
        "p",
        "Choose a marker or a location card to inspect stock and demand.",
      ),
    );
  };
  addEventListener("blanket:view", (e) => {
    if (e.detail === "network") {
      initMap();
      requestAnimationFrame(() => {
        map?.invalidateSize();
        draw();
      });
    }
  });
  addEventListener("blanket:location", (e) => {
    const p = points().find((p) => p.id === e.detail);
    if (!p) return;
    $("network-search").value = "";
    $("network-type").value = "all";
    $("network-item").value = "all";
    details(p);
    location.hash = "network";
    draw();
  });
  addEventListener("blanket:route", (e) => {
    activeRoute = e.detail;
    location.hash = "network";
    draw();
    if (map)
      map.fitBounds(
        [activeRoute.origin, ...activeRoute.stops].map((p) => [p.lat, p.lon]),
        { padding: [45, 45] },
      );
  });
}
