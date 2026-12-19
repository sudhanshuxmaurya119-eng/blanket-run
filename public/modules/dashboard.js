import { $, el, bars, activityList } from "./ui.js";
let snapshot;
function metric(label, value, note, target) {
  const card = el("a", undefined, "kpi");
  card.href = `#${target}`;
  card.append(
    el("span", label, "kpi-label"),
    el("strong", String(value)),
    el("span", note, "kpi-note"),
    el("span", "↗", "kpi-arrow"),
  );
  return card;
}
export function renderDashboard(data) {
  snapshot = data;
  const a = data.analytics;
  if (!a) return;
  const blankets = a.byItem.find((x) => x.item === "Blankets");
  $("dashboard-kpis").classList.remove("skeleton");
  $("dashboard-kpis").replaceChildren(
    ...[
      metric(
        "Blankets accounted",
        blankets.accounted,
        "Available + held + marked delivered",
        "inventory",
      ),
      metric(
        "Available inventory",
        a.available,
        "Blankets and jackets ready to allocate",
        "inventory",
      ),
      metric(
        "Held for delivery",
        a.reserved,
        `${a.pendingDeliveries} pending assignments`,
        "pickups",
      ),
      metric(
        "Marked delivered",
        a.delivered,
        "Recorded receipt; fictional network",
        "analytics",
      ),
      metric(
        "Critical shelter gaps",
        a.criticalShelters,
        `${a.shelters} shelters / ${a.collections} collections`,
        "network",
      ),
      metric(
        "Active volunteers",
        a.activeVolunteers,
        `${a.registeredVolunteers} registered profiles`,
        "volunteers",
      ),
    ],
  );
  $("fresh-denominator").textContent =
    `of ${data.supplies.length + data.shelters.length} reports fresh`;
  $("critical-list").replaceChildren(
    ...data.shelters
      .filter((s) => s.priority === "Urgent" && s.needed > 0)
      .map((s) => {
        const card = el("a", undefined, "critical-note");
        card.href = "#network";
        card.append(
          el("strong", s.name),
          el("span", `${s.needed} ${s.item.toLowerCase()} unallocated`),
        );
        return card;
      }),
  );
  bars(
    "demand-chart",
    data.shelters.map((s) => ({
      label: s.name,
      value: s.needed,
      detail: `${s.reserved} held / ${s.delivered} marked delivered`,
    })),
  );
  activityList("activity-feed", a.activity, 4);
  renderCollection();
  renderAnalytics(data);
}
function renderCollection() {
  if (!snapshot) return;
  const row = snapshot.analytics.byItem.find(
    (x) => x.item === $("overview-item").value,
  );
  bars(
    "collection-chart",
    [
      { label: "Accounted", value: row.accounted },
      { label: "Available", value: row.available },
      { label: "Held", value: row.reserved },
      { label: "Delivered", value: row.delivered },
    ],
    { unit: row.item.toLowerCase() },
  );
}
export function renderAnalytics(data) {
  const a = data.analytics;
  $("analytics-summary").replaceChildren(
    metric(
      "Demand fulfillment",
      `${a.fulfillment}%`,
      "Marked delivered / total recorded need",
      "network",
    ),
    metric(
      "Completed assignments",
      a.completedAssignments,
      "Destination receipt or coordinator close",
      "pickups",
    ),
    metric(
      "Average completion",
      a.averageCompletionMinutes === null
        ? "—"
        : a.averageCompletionMinutes === 0
          ? "<1 min"
          : `${a.averageCompletionMinutes} min`,
      a.averageCompletionMinutes === null
        ? "No timestamped completions yet"
        : "Recorded duration, not measured travel",
      "pickups",
    ),
    metric(
      "Pending deliveries",
      a.pendingDeliveries,
      "Accepted, reserved, collected or awaiting receipt",
      "pickups",
    ),
  );
  bars(
    "distribution-chart",
    data.supplies.map((s) => ({
      label: s.name,
      value: s.available,
      detail: s.item,
    })),
  );
  bars(
    "performance-chart",
    [
      "reserved",
      "accepted",
      "picked_up",
      "awaiting_receipt",
      "delivered",
      "cancelled",
    ].map((status) => ({
      label: status.replaceAll("_", " "),
      value: data.reservations.filter((r) => r.status === status).length,
    })),
    { unit: "assignments" },
  );
  bars(
    "network-activity-chart",
    a.dailyActivity.map((d) => ({ label: d.date, value: d.count })),
    { unit: "recorded events" },
  );
  $("forecast-status").textContent = a.forecast.reason;
  activityList("analytics-activity", a.activity, 50);
  const advice = $("distribution-advice");
  advice.replaceChildren();
  advice.append(
    el(
      "p",
      `${a.inventoryCoverage}% of current unallocated demand could be covered by item-matched stock before travel and freshness constraints. This is inventory coverage, not measured delivery efficiency.`,
      "section-copy",
    ),
  );
  for (const row of a.distribution) {
    const block = el("article", undefined, "distribution-advice-row");
    block.append(
      el("strong", row.item),
      el(
        "p",
        `${row.available} available · ${row.unallocated} unallocated demand · ${row.surplus} network surplus · ${row.shortfall} shortfall`,
      ),
    );
    const link = el(
      "a",
      row.shortfall
        ? "Plan available stock; source the remaining gap →"
        : "Compare routes to allocate available stock →",
      "text-link",
    );
    link.href = "#dispatch";
    block.append(link);
    advice.append(block);
  }
  const highest = [...data.supplies]
    .sort((a, b) => b.available - a.available)
    .slice(0, 2);
  for (const source of highest) {
    const link = el(
      "a",
      `${source.name}: ${source.available} ${source.item.toLowerCase()} ready for review ↗`,
      "critical-note",
    );
    link.href = "#network";
    link.onclick = () =>
      dispatchEvent(new CustomEvent("blanket:location", { detail: source.id }));
    advice.append(link);
  }
}
export function initDashboard() {
  $("overview-item").onchange = renderCollection;
  $("export-impact").onclick = () => {
    if (!snapshot) return;
    const report = {
      ...snapshot.analytics,
      generatedAt: snapshot.fetchedAt,
      dataSource: "fictional-demo",
      version: "2.0",
      methodology: snapshot.analytics.interpretation,
    };
    const link = el("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    link.href = url;
    link.download = "blanket-run-impact.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
}
