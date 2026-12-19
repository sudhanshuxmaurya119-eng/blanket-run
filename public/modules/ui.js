export const $ = (id) => document.getElementById(id);
const numbers = new Intl.NumberFormat("en-IN");
const timestamps = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
export const formatNumber = (value) =>
  typeof value === "number" ? numbers.format(value) : String(value);
export const formatTimestamp = (value) =>
  Number.isFinite(Date.parse(value))
    ? timestamps.format(new Date(value))
    : "Not recorded";
export const statusLabel = (value) =>
  ({
    reserved: "Reserved",
    accepted: "Accepted",
    picked_up: "Collected",
    awaiting_receipt: "Awaiting receipt",
    delivered: "Delivered",
    cancelled: "Released",
  })[value] || value;
export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
let timer;
export function toast(text, error = false) {
  clearTimeout(timer);
  $("message").textContent = text;
  $("message").className = error ? "error" : "";
  $("message").hidden = false;
  timer = setTimeout(() => ($("message").hidden = true), error ? 12000 : 6000);
}
export function confirmAction(title, description, actionLabel = "Confirm") {
  return new Promise((resolve) => {
    const dialog = $("confirmation-dialog");
    $("confirmation-title").textContent = title;
    $("confirmation-description").textContent = description;
    $("confirmation-yes").textContent = actionLabel;
    const close = (value) => {
      dialog.close();
      $("confirmation-yes").onclick = null;
      $("confirmation-cancel").onclick = null;
      dialog.oncancel = null;
      resolve(value);
    };
    $("confirmation-yes").onclick = () => close(true);
    $("confirmation-cancel").onclick = () => close(false);
    dialog.oncancel = (event) => {
      event.preventDefault();
      close(false);
    };
    dialog.showModal();
  });
}
export function bars(container, rows, { unit = "items", onSelect } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value)),
    root = $(container);
  root.replaceChildren();
  if (!rows.length) {
    root.append(el("p", "No recorded data for this chart yet.", "empty"));
    return;
  }
  const detail = el("p", "Select a bar to inspect its value.", "chart-detail");
  const group = el("div", undefined, "bar-chart");
  for (const [index, row] of rows.entries()) {
    const button = el("button", undefined, "chart-row");
    button.type = "button";
    button.setAttribute("aria-label", `${row.label}: ${row.value} ${unit}`);
    button.setAttribute("aria-pressed", "false");
    const track = el("span", undefined, "chart-track"),
      fill = el("span", undefined, `chart-fill tone-${index % 4}`);
    fill.style.width = `${(Math.max(0, row.value) / max) * 100}%`;
    track.append(fill);
    button.append(
      el("span", row.label, "chart-label"),
      track,
      el("strong", formatNumber(row.value), "chart-value"),
    );
    button.onclick = () => {
      group
        .querySelectorAll("button")
        .forEach((x) => x.setAttribute("aria-pressed", "false"));
      button.setAttribute("aria-pressed", "true");
      detail.textContent = `${row.label}: ${row.value} ${unit}${row.detail ? ` · ${row.detail}` : ""}.`;
      onSelect?.(row);
    };
    group.append(button);
  }
  root.append(group, detail);
}
export function activityList(container, items, limit = 8) {
  const root = $(container);
  root.replaceChildren();
  if (!items.length) {
    root.append(
      el(
        "p",
        "No activity recorded yet. Create a pickup or confirm a report to begin the ledger.",
        "empty",
      ),
    );
    return;
  }
  for (const row of items.slice(0, limit)) {
    const item = el("article", undefined, "activity-row");
    item.dataset.status = row.type;
    item.append(
      el(
        "span",
        row.type === "delivered" ? "✓" : row.type === "intake" ? "+" : "↗",
        "activity-icon",
      ),
    );
    item.querySelector(".activity-icon").setAttribute("aria-hidden", "true");
    const text = el("div");
    text.append(
      el("strong", row.label),
      el("p", row.detail),
      el("time", formatTimestamp(row.at)),
    );
    item.append(text);
    root.append(item);
  }
}
