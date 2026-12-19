import {
  $,
  el,
  toast,
  confirmAction,
  activityList,
  formatNumber,
  formatTimestamp,
} from "./ui.js";
import { request } from "./client.js";
import { identity } from "./auth-ui.js";
let snapshot,
  intakeRequestId = crypto.randomUUID();
const active = ["reserved", "accepted", "picked_up", "awaiting_receipt"];
export function renderPlatform(data) {
  snapshot = data;
  renderInventory();
  const previous = $("intake-supply").value;
  $("intake-supply").replaceChildren(
    ...data.supplies.map((s) => {
      const o = el("option", `${s.name} · ${s.item}`);
      o.value = s.id;
      return o;
    }),
  );
  if (data.supplies.some((s) => s.id === previous))
    $("intake-supply").value = previous;
  const history = data.analytics.activity.filter((e) =>
    ["intake", "reserved", "delivered", "cancelled"].includes(e.type),
  );
  activityList("movement-history", history, 30);
  $("volunteer-list").replaceChildren(
    ...data.volunteers.map((v) => {
      const row = el("article", undefined, "volunteer-row");
      row.append(
        el("strong", v.alias),
        el("span", `Capacity ${v.capacity} items`),
        el(
          "span",
          `${data.reservations.filter((r) => r.assignedTo === v.subject && active.includes(r.status)).length} active assignments`,
        ),
      );
      return row;
    }),
  );
  if (!data.volunteers.length)
    $("volunteer-list").append(
      el(
        "p",
        "No volunteer profiles yet. Sign in and save a profile above to become available for assignment.",
        "empty",
      ),
    );
}
function renderInventory() {
  if (!snapshot) return;
  const search = $("inventory-search").value.toLowerCase(),
    item = $("inventory-filter").value,
    rows = snapshot.supplies.filter(
      (s) =>
        (item === "all" || s.item === item) &&
        `${s.name} ${s.area}`.toLowerCase().includes(search),
    );
  $("inventory-table").replaceChildren(
    ...rows.map((s) => {
      const tr = el("tr");
      const name = el("td"),
        button = el("button", s.name, "table-link");
      button.onclick = () =>
        dispatchEvent(new CustomEvent("blanket:location", { detail: s.id }));
      name.append(button, el("small", s.area));
      const held = snapshot.reservations
          .filter((r) => r.supplyId === s.id && active.includes(r.status))
          .reduce((n, r) => n + r.quantity, 0),
        delivered = snapshot.reservations
          .filter((r) => r.supplyId === s.id && r.status === "delivered")
          .reduce((n, r) => n + r.quantity, 0);
      tr.append(
        name,
        el("td", s.item),
        el("td", formatNumber(s.available)),
        el("td", formatNumber(held)),
        el("td", formatNumber(delivered)),
        el("td", s.confirmedAt ? formatTimestamp(s.confirmedAt) : "Unknown"),
      );
      if (s.available <= 10)
        tr.children[2].append(el("small", "Low stock", "stock-low"));
      return tr;
    }),
  );
  $("inventory-empty").hidden = Boolean(rows.length);
}
export function initPlatform() {
  $("inventory-search").oninput = renderInventory;
  $("inventory-filter").onchange = renderInventory;
  $("intake-form").onsubmit = async (event) => {
    event.preventDefault();
    if (
      !(await confirmAction(
        "Record this intake?",
        `${$("intake-quantity").value} items will be added to the selected collection point. This creates a recorded stock movement.`,
        "Record intake",
      ))
    )
      return;
    $("intake-button").disabled = true;
    try {
      await request("/api/inventory/intake", {
        supplyId: $("intake-supply").value,
        quantity: Number($("intake-quantity").value),
        reference: $("intake-reference").value,
        requestId: intakeRequestId,
      });
      intakeRequestId = crypto.randomUUID();
      $("intake-reference").value = "";
      toast("Intake recorded. Stock and history are up to date.");
      dispatchEvent(new Event("blanket:refresh"));
    } catch (e) {
      toast(e.message, true);
    } finally {
      $("intake-button").disabled = false;
    }
  };
  $("volunteer-form").onsubmit = async (event) => {
    event.preventDefault();
    $("profile-button").disabled = true;
    try {
      await request("/api/profile", {
        alias: $("profile-alias").value,
        capacity: Number($("profile-capacity").value),
      });
      toast("Your volunteer profile is saved.");
      dispatchEvent(new Event("blanket:refresh"));
    } catch (e) {
      toast(e.message, true);
    } finally {
      $("profile-button").disabled = false;
    }
  };
}
export function assignmentActions(r) {
  const coordinator = identity.role === "coordinator",
    owner = identity.role === "volunteer" && r.assignedTo === identity.sub,
    shelter =
      identity.role === "shelter" && identity.shelterIds.includes(r.shelterId),
    actions = [];
  if (
    r.status === "reserved" &&
    (coordinator || (identity.role === "volunteer" && (!r.assignedTo || owner)))
  )
    actions.push(["accept", "Accept assignment"]);
  if (r.status === "accepted" && (coordinator || owner))
    actions.push(["pickup", "Confirm pickup"]);
  if (r.status === "picked_up" && (coordinator || owner))
    actions.push([
      "deliver",
      coordinator ? "Confirm delivery" : "Report handoff",
    ]);
  if (r.status === "awaiting_receipt" && (coordinator || shelter))
    actions.push(["receive", "Confirm receipt"]);
  if (["reserved", "accepted"].includes(r.status) && (coordinator || owner))
    actions.push(["cancel", "Release reservation"]);
  if (["picked_up", "awaiting_receipt"].includes(r.status) && coordinator)
    actions.push(["return", "Confirm stock returned"]);
  // Preserve the existing coordinator close operation as an explicit override.
  if (["reserved", "accepted"].includes(r.status) && coordinator)
    actions.push(["deliver", "Coordinator receipt override"]);
  return actions;
}
