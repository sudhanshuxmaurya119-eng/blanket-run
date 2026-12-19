import { request } from "./modules/client.js";
import {
  toast,
  confirmAction,
  formatNumber,
  formatTimestamp,
  statusLabel,
} from "./modules/ui.js";
import { initShell } from "./modules/shell.js";
import { initAuth, identity } from "./modules/auth-ui.js";
import { initDashboard, renderDashboard } from "./modules/dashboard.js";
import { initNetwork, renderNetwork } from "./modules/network.js";
import {
  initPlatform,
  renderPlatform,
  assignmentActions,
} from "./modules/platform-ui.js";
const $ = (id) => document.getElementById(id);
let data,
  busy = false,
  dispatchRequestId,
  selectedReport,
  reportRequestId,
  manualRequestId = crypto.randomUUID();
const isFresh = (record) => {
  const age = Date.now() - Date.parse(record.confirmedAt);
  return age >= 0 && age <= 4 * 3600000;
};
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function message(text, error = false) {
  toast(text, error);
}
async function api(path, body) {
  return request(path, body);
}
function option(value, text) {
  const o = el("option", text);
  o.value = value;
  return o;
}
function updateShelters() {
  const supply = data.supplies.find((x) => x.id === $("supply").value);
  const prev = $("shelter").value;
  $("supply-detail").textContent = supply
    ? `${supply.available} ${supply.item.toLowerCase()} available · ${supply.area} · ${supply.hours}`
    : "No stock available";
  $("shelter").replaceChildren(
    ...data.shelters
      .filter((x) => x.item === supply?.item && x.needed > 0)
      .map((x) => option(x.id, `${x.name} — ${x.needed} needed`)),
  );
  if ([...$("shelter").options].some((o) => o.value === prev))
    $("shelter").value = prev;
  updateLimit();
}
function updateLimit() {
  const s = data.supplies.find((x) => x.id === $("supply").value),
    t = data.shelters.find((x) => x.id === $("shelter").value);
  const max = Math.min(s?.available || 0, t?.needed || 0);
  $("quantity").max = max;
  $("shelter-detail").textContent = t
    ? `${t.area} · ${t.reserved} reserved · ${t.delivered} delivered`
    : "No matching unfilled shelter needs";
  $("reserve-button").disabled = busy || max < 1;
}
function render() {
  for (const [id, list, key] of [
    ["stock", data.supplies, "available"],
    ["need", data.shelters, "needed"],
    ["reserved", data.shelters, "reserved"],
    ["delivered", data.shelters, "delivered"],
  ])
    $(id).textContent = list.reduce((a, x) => a + x[key], 0);
  $("mode").textContent = data.writeAuthRequired
    ? "Live demonstration ledger"
    : "Local demonstration ledger";

  $("cloud-preview-notice").hidden = !data.writeAuthRequired;
  $("connection").textContent = data.writeAuthRequired
    ? "Live ledger connected"
    : "Local ledger connected";
  $("sync-time").textContent =
    `Synced ${new Date(data.fetchedAt).toLocaleTimeString()}`;
  const records = [...data.supplies, ...data.shelters],
    freshCount = records.filter(isFresh).length;
  $("fresh-count").textContent = freshCount;
  $("fresh-summary").textContent =
    freshCount === records.length
      ? "Every report is within the planning window."
      : `${records.length - freshCount} report(s) need coordinator confirmation before they can be used by the planner.`;
  const prev = $("supply").value;
  $("supply").replaceChildren(
    ...data.supplies
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((x) => option(x.id, `${x.name} · ${x.item}`)),
  );
  if (data.supplies.some((x) => x.id === prev)) $("supply").value = prev;
  updateShelters();
  $("shelter-cards").replaceChildren(
    ...data.shelters.map((s) => {
      const card = el("article", undefined, "shelter"),
        head = el("div", undefined, "shelter-heading");
      head.append(
        el("h3", s.name),
        el(
          "span",
          s.needed ? s.priority : s.reserved ? "Allocated" : "Fulfilled",
          "pill",
        ),
      );
      head.querySelector(".pill").dataset.status = s.needed
        ? s.priority
        : s.reserved
          ? "Allocated"
          : "Fulfilled";
      card.append(head, el("p", `${s.area} · ${s.item}`));
      const counts = el("div", undefined, "counts");
      counts.append(
        el("strong", formatNumber(s.needed)),
        el("span", "still needed"),
        el("span", `${s.reserved} reserved / ${s.delivered} delivered`),
      );
      card.append(
        counts,
        el(
          "p",
          s.confirmedAt
            ? `${isFresh(s) ? "Fresh report" : "Needs reconfirmation"} · ${formatTimestamp(s.confirmedAt)}`
            : "No report timestamp",
          isFresh(s) ? "fresh-label" : "stale-label",
        ),
      );
      return card;
    }),
  );
  renderPickups();
  renderReportDesk();
  renderDashboard(data);
  renderNetwork(data);
  renderPlatform(data);
}
function renderPickups() {
  const filter = $("pickup-filter").value,
    active = ["reserved", "accepted", "picked_up", "awaiting_receipt"];
  const rows = data.reservations.filter(
    (r) =>
      filter === "all" ||
      (filter === "mine"
        ? r.assignedTo === identity.sub
        : filter === "active"
          ? active.includes(r.status)
          : r.status === "delivered"),
  );
  $("run-list").replaceChildren(
    ...rows.map((r) => {
      const row = el("article", undefined, "run"),
        info = el("div", undefined, "assignment-info");
      row.dataset.status = r.status;
      info.append(
        el(
          "h3",
          `${formatNumber(r.quantity)} ${r.item.toLowerCase()} · ${r.volunteer}`,
        ),
        el("p", `${r.collection} → ${r.destination}`),
        el(
          "p",
          `${formatTimestamp(r.createdAt)} · ${r.id.slice(-8)}${r.dispatchId ? " · multi-stop run" : ""}`,
        ),
      );
      const steps = el("ol", undefined, "assignment-progress");
      for (const [index, status] of [
        "reserved",
        "accepted",
        "picked_up",
        "awaiting_receipt",
        "delivered",
      ].entries()) {
        const step = el("li", statusLabel(status));
        if (r.status === status) step.setAttribute("aria-current", "step");
        step.classList.toggle("current", r.status === status);
        if (
          [
            "reserved",
            "accepted",
            "picked_up",
            "awaiting_receipt",
            "delivered",
          ].indexOf(r.status) >= index
        )
          step.classList.add("done");
        steps.append(step);
      }
      if (active.includes(r.status)) {
        steps.setAttribute("aria-label", "Delivery stages");
        info.append(steps);
      }
      const actions = el("div", undefined, "actions");
      const badge = el("span", statusLabel(r.status), "pill");
      badge.dataset.status = r.status;
      actions.append(badge);
      for (const [action, label] of assignmentActions(r)) {
        const button = el("button", label, "quiet");
        button.type = "button";
        button.dataset.action = action;
        button.disabled = busy;
        button.onclick = () => change(r.id, action);
        actions.append(button);
      }
      if (!assignmentActions(r).length && active.includes(r.status))
        actions.append(
          el(
            "span",
            identity.role === "guest"
              ? "Sign in for assignment actions"
              : "Waiting for the assigned volunteer or destination",
            "fine-print",
          ),
        );
      row.append(info, actions);
      return row;
    }),
  );
  if (!rows.length)
    $("run-list").append(
      el(
        "p",
        filter === "active"
          ? "No active assignments. Create a dispatch to reserve stock and assign a pickup."
          : "No assignments match this view. Choose All history to see earlier deliveries and released reservations.",
        "empty",
      ),
    );
}
function renderReportDesk() {
  const prev = $("report-entity").value;
  const records = [...data.supplies, ...data.shelters].filter(
    (r) => identity.role !== "shelter" || identity.shelterIds.includes(r.id),
  );
  $("report-entity").replaceChildren(
    ...records.map((r) =>
      option(
        r.id,
        `${r.name} · ${r.kind === "supply" ? "collection" : "shelter"} / ${r.item}`,
      ),
    ),
  );
  if ([...$("report-entity").options].some((o) => o.value === prev))
    $("report-entity").value = prev;
  selectReport();
  $("report-history").replaceChildren(
    ...(data.reports || []).slice(0, 8).map((r) => {
      const row = el("article", undefined, "history-item");
      row.append(
        el("strong", r.name),
        el(
          "p",
          `${r.previousQuantity} → ${r.quantity} ${r.item.toLowerCase()} ${r.entityKind === "supply" ? "unreserved stock" : "outstanding need"}`,
        ),
        el("p", `${r.operator} · ${formatTimestamp(r.createdAt)}`),
      );
      return row;
    }),
  );
  if (!data.reports?.length)
    $("report-history").append(
      el(
        "p",
        "No coordinator reports yet. Confirm a count to begin the history.",
        "empty",
      ),
    );
}
function selectReport() {
  selectedReport = [...data.supplies, ...data.shelters].find(
    (r) => r.id === $("report-entity").value,
  );
  reportRequestId = crypto.randomUUID();
  if (!selectedReport) {
    $("report-button").disabled = true;
    return;
  }
  const r = selectedReport;
  $("report-button").disabled = busy;
  $("report-status").textContent =
    `${r.confirmedAt ? `Last confirmed ${formatTimestamp(r.confirmedAt)}` : "Not confirmed"} · ${isFresh(r) ? "Fresh" : "Needs reconfirmation"}`;
  $("report-quantity").value =
    r.kind === "supply" ? r.available : r.needed + r.reserved;
  $("report-quantity-label").textContent =
    r.kind === "supply"
      ? "Available stock (excluding held items)"
      : "Outstanding need (including held items)";
  $("report-help").textContent =
    r.kind === "supply"
      ? "Count only unreserved stock. Bundles held for active pickups are excluded."
      : `${r.reserved} items are already reserved. New outstanding need cannot be lower than that; cancel affected pickups first.`;
  $("report-priority-group").hidden = r.kind === "supply";
  $("report-priority").value = r.priority || "Normal";
}
async function load() {
  data = await api("/api/state");
  render();
}
async function change(id, action) {
  if (busy) return;
  const descriptions = {
    accept: "Accept responsibility for this assignment.",
    pickup:
      "Confirm that the stock has actually been collected in this demo workflow.",
    deliver:
      identity.role === "coordinator"
        ? "Close this delivery as a coordinator-confirmed receipt."
        : "Report a handoff. The destination must still confirm receipt.",
    receive:
      "Confirm the destination received these items. This moves held stock to delivered.",
    cancel:
      "Release this reservation and restore its stock and unallocated demand.",
    return:
      "Confirm picked-up items were returned to collection. Stock will be released.",
  };
  const labels = {
    accept: "Accept assignment",
    pickup: "Confirm pickup",
    deliver:
      identity.role === "coordinator" ? "Confirm delivery" : "Report handoff",
    receive: "Confirm receipt",
    cancel: "Release reservation",
    return: "Confirm return",
  };
  if (
    !(await confirmAction(
      `${labels[action]}?`,
      descriptions[action],
      labels[action],
    ))
  )
    return;
  busy = true;
  renderPickups();
  try {
    const result = await api(`/api/reservations/${id}/${action}`, {});
    message(`Assignment updated: ${statusLabel(result.status).toLowerCase()}.`);
  } catch (e) {
    message(e.message, true);
  } finally {
    busy = false;
    try {
      await load();
    } catch (e) {
      message(e.message, true);
    }
  }
}
$("supply").addEventListener("change", updateShelters);
$("shelter").addEventListener("change", updateLimit);
$("refresh").addEventListener("click", async () => {
  $("refresh").disabled = true;
  try {
    await load();
    message("Latest ledger loaded.");
  } catch (e) {
    message(e.message, true);
  } finally {
    $("refresh").disabled = false;
  }
});
$("pickup-filter").addEventListener("change", () => {
  if (data) renderPickups();
});

$("report-entity").addEventListener("change", selectReport);
$("report-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !selectedReport) return;
  if (
    !(await confirmAction(
      "Confirm this report?",
      `Record ${$("report-quantity").value} items as the current ${selectedReport.kind === "supply" ? "unreserved stock" : "total outstanding need"} for ${selectedReport.name}.`,
      "Save report",
    ))
  )
    return;
  busy = true;
  $("report-button").disabled = true;
  const r = selectedReport,
    expectedState = Object.fromEntries(
      ["available", "needed", "reserved", "delivered"].map((key) => [
        key,
        r[key] ?? null,
      ]),
    );
  try {
    await api("/api/reports", {
      entityId: r.id,
      quantity: Number($("report-quantity").value),
      priority: $("report-priority").value,
      operator: $("report-operator").value,
      requestId: reportRequestId,
      expectedConfirmedAt: r.confirmedAt || "",
      expectedState,
    });
    message(
      "Report confirmed and count recorded. Generate a new plan to use the latest demand.",
    );
    $("plan-result").replaceChildren(
      el(
        "p",
        "Reports changed. Generate a fresh run before reserving.",
        "success-note",
      ),
    );
  } catch (e) {
    message(e.message, true);
  } finally {
    busy = false;
    try {
      await load();
    } catch (e) {
      message(e.message, true);
    }
  }
});
$("run-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  if (
    !(await confirmAction(
      "Reserve this pickup?",
      `${$("quantity").value} items will be held for the selected shelter.`,
      "Reserve pickup",
    ))
  )
    return;
  busy = true;
  updateLimit();
  try {
    await api("/api/reserve", {
      supplyId: $("supply").value,
      shelterId: $("shelter").value,
      quantity: Number($("quantity").value),
      volunteer: $("volunteer").value,
      requestId: manualRequestId,
    });
    manualRequestId = crypto.randomUUID();
    message("Pickup reserved. Your bundle is held for the shelter.");
  } catch (e) {
    message(e.message, true);
  } finally {
    busy = false;
    try {
      await load();
    } catch (e) {
      message(e.message, true);
    }
  }
});
function routeDrawing(plan) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 500 200");
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `Route schematic from ${plan.collection} through ${plan.stops.length} shelters. Not a street map.`,
  );
  const points = [plan.origin, ...plan.stops],
    lats = points.map((p) => p.lat),
    lons = points.map((p) => p.lon),
    minLat = Math.min(...lats),
    minLon = Math.min(...lons),
    dy = Math.max(...lats) - minLat || 0.01,
    dx = Math.max(...lons) - minLon || 0.01;
  const xy = points.map((p) => [
    40 + ((p.lon - minLon) / dx) * 420,
    160 - ((p.lat - minLat) / dy) * 120,
  ]);
  const line = document.createElementNS(ns, "polyline");
  line.setAttribute("points", xy.map((p) => p.join(",")).join(" "));
  line.setAttribute("class", "route-line");
  svg.append(line);
  for (const [i, [x, y]] of xy.entries()) {
    const circle = document.createElementNS(ns, "circle");
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
    circle.setAttribute("r", "14");
    circle.setAttribute("class", i ? "stop-dot" : "start-dot");
    const text = document.createElementNS(ns, "text");
    text.setAttribute("x", x);
    text.setAttribute("y", y + 4);
    text.setAttribute("text-anchor", "middle");
    text.textContent = i ? String(i) : "C";
    svg.append(circle, text);
  }
  return svg;
}
function showPlan(result, selectedIndex = 0) {
  $("plan-result").replaceChildren();
  if (result.exclusions.length) {
    const warning = el(
      "p",
      `Excluded ${result.exclusions.length} report(s): ${result.exclusions.map((x) => `${x.name} — ${x.reason}`).join("; ")}.`,
      "report-warning",
    );
    $("plan-result").append(warning);
  }
  if (!result.plan) {
    $("plan-result").append(
      el(
        "p",
        "No run fits these constraints with fresh reports. Try a larger time budget or ask the coordinator to reconfirm demo reports.",
        "empty",
      ),
    );
    return;
  }
  const plans = [result.plan, ...(result.alternatives || [])];
  const choices = el("div", undefined, "plan-choices");
  plans.forEach((candidate, index) => {
    const button = el(
      "button",
      `${index === 0 ? "Recommended" : `Alternative ${index}`} · ${candidate.quantity} items / ${candidate.estimatedMinutes} min`,
      "quiet",
    );
    button.type = "button";
    button.setAttribute("aria-pressed", String(index === selectedIndex));
    button.onclick = () => {
      dispatchRequestId = crypto.randomUUID();
      showPlan(result, index);
    };
    choices.append(button);
  });
  $("plan-result").append(choices);
  const p = plans[selectedIndex],
    card = el("div", undefined, "dispatch-card"),
    summary = el("div", undefined, "dispatch-summary");
  summary.append(
    el(
      "h3",
      `${p.quantity} ${p.item.toLowerCase()} · ${p.stops.length} shelter stop${p.stops.length === 1 ? "" : "s"}`,
    ),
    el(
      "p",
      `≈ ${p.estimatedMinutes} minutes from collection · ${p.distanceKm} km straight-line route · ${p.quantity}/${p.capacity} carrying capacity`,
    ),
  );
  card.append(
    summary,
    routeDrawing(p),
    el(
      "p",
      "Route schematic · straight-line estimate, not street navigation",
      "small",
    ),
    el("p", `Collect at ${p.collection}`),
  );
  const stops = el("ol", undefined, "route-stops");
  for (const stop of p.stops) {
    const li = el("li");
    li.append(
      el("strong", `${stop.name} · ${stop.quantity} ${p.item.toLowerCase()}`),
      el(
        "p",
        `${stop.priority} priority · ${stop.area} · report ${formatTimestamp(stop.confirmedAt)}`,
      ),
    );
    stops.append(li);
  }
  card.append(stops);
  card.append(
    el(
      "p",
      `Allocation score ${p.score}: urgency-weighted items, not people helped. Reports and inventory are checked again when you reserve.`,
      "section-copy",
    ),
  );
  const routeButton = el("button", "View route on map", "quiet");
  routeButton.type = "button";
  routeButton.onclick = () =>
    dispatchEvent(new CustomEvent("blanket:route", { detail: p }));
  card.append(
    routeButton,
    el(
      "p",
      `${p.fulfillmentPercent}% of current eligible unallocated demand · ${p.capacityUtilization}% of carrying capacity`,
      "coverage-note",
    ),
  );
  const assignLabel = el("label", "Registered volunteer (optional)"),
    assign = el("select");
  assign.id = "dispatch-owner";
  assignLabel.htmlFor = assign.id;
  assign.append(option("", "Leave unassigned"));
  for (const v of data.volunteers) {
    const choice = option(
      v.subject,
      `${v.alias} · capacity ${v.capacity}${v.capacity < p.quantity ? " (generate a smaller plan)" : ""}`,
    );
    choice.disabled = v.capacity < p.quantity;
    assign.append(choice);
  }
  card.append(assignLabel, assign);
  const label = el("label", "Volunteer alias");
  label.htmlFor = "dispatch-alias";
  const input = el("input");
  input.id = "dispatch-alias";
  input.maxLength = 40;
  input.minLength = 2;
  input.placeholder = "e.g. Team Pine";
  input.autocomplete = "off";
  assign.onchange = () => {
    const volunteer = data.volunteers.find((v) => v.subject === assign.value);
    if (volunteer) input.value = volunteer.alias;
  };
  const button = el("button", "Reserve this run", "primary full");
  button.type = "button";
  button.addEventListener("click", async () => {
    if (busy) return;
    if (input.value.trim().length < 2) {
      message("Enter a volunteer alias of at least two characters.", true);
      input.focus();
      return;
    }
    if (
      !(await confirmAction(
        "Reserve this run?",
        `${p.quantity} items will be held for ${p.stops.length} shelter ${p.stops.length === 1 ? "stop" : "stops"}.`,
        "Reserve run",
      ))
    )
      return;
    busy = true;
    button.disabled = true;
    try {
      const saved = await api("/api/dispatch", {
        capacity: p.capacity,
        minutes: p.minutes,
        item: p.item,
        volunteer: input.value,
        requestId: dispatchRequestId,
        expectedPlan: p,
        maxStops: p.maxStops,
        assignedTo: assign.value || undefined,
      });
      message(
        `Run reserved: ${saved.plan.quantity} items for ${saved.plan.stops.length} ${saved.plan.stops.length === 1 ? "stop" : "stops"}. View progress in Assignments.`,
      );
      $("plan-result").replaceChildren(
        el(
          "p",
          "Run reserved. Each shelter delivery is now on the pickup board.",
          "success-note",
        ),
      );
    } catch (e) {
      message(e.message, true);
    } finally {
      busy = false;
      button.disabled = false;
      try {
        await load();
      } catch (e) {
        message(e.message, true);
      }
    }
  });
  card.append(
    label,
    input,
    el(
      "p",
      "Reserving holds the collection stock for these shelter stops. If availability changes, you’ll be asked to review a new plan.",
      "promise",
    ),
    button,
  );
  const routeOverview = el("div", undefined, "route-overview"),
    assignment = el("div", undefined, "dispatch-assignment");
  let inAssignment = false;
  for (const node of [...card.children]) {
    if (node === summary) continue;
    if (node === assignLabel) inAssignment = true;
    (inAssignment ? assignment : routeOverview).append(node);
  }
  assignment.prepend(el("h4", "Assign & reserve"));
  card.replaceChildren(summary, routeOverview, assignment);
  $("plan-result").append(card);
}
$("planner-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  $("plan-button").disabled = true;
  try {
    const query = new URLSearchParams({
      capacity: $("capacity").value,
      minutes: $("minutes").value,
      item: $("plan-item").value,
      maxStops: $("max-stops").value,
    });
    const result = await api(`/api/plan?${query}`);
    dispatchRequestId = crypto.randomUUID();
    showPlan(result);
  } catch (e) {
    message(e.message, true);
  } finally {
    busy = false;
    $("plan-button").disabled = false;
  }
});
initNetwork();
initShell();
initDashboard();
initPlatform();
initAuth();
addEventListener("blanket:refresh", () =>
  load().catch((e) => message(e.message, true)),
);
addEventListener("blanket:identity", () => {
  if (data) {
    renderPickups();
    renderReportDesk();
    renderPlatform(data);
  }
});
load().catch((e) => {
  message(e.message, true);
  $("connection").textContent = "Inventory connection unavailable";
  $("reserve-button").disabled = true;
  $("dashboard-kpis").classList.remove("skeleton");
  $("dashboard-kpis").setAttribute("aria-busy", "false");
  $("dashboard-kpis").replaceChildren(
    el("p", "Unable to load the ledger. Use Refresh data to retry.", "empty"),
  );
});
