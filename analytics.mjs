export const ACTIVE = ["reserved", "accepted", "picked_up", "awaiting_receipt"];
export function summarize({
  supplies,
  shelters,
  reservations,
  reports = [],
  movements = [],
  volunteers = [],
}) {
  const sum = (rows, key) =>
    rows.reduce((n, x) => n + (Number(x[key]) || 0), 0);
  const active = reservations.filter((r) => ACTIVE.includes(r.status));
  const delivered = reservations.filter((r) => r.status === "delivered");
  const byItem = ["Blankets", "Jackets"].map((item) => {
    const source = supplies.filter((s) => s.item === item),
      targets = shelters.filter((s) => s.item === item);
    const available = sum(source, "available"),
      held = sum(targets, "reserved"),
      done = sum(targets, "delivered"),
      needed = sum(targets, "needed");
    return {
      item,
      available,
      reserved: held,
      delivered: done,
      needed,
      accounted: available + held + done,
      fulfillment:
        done + held + needed
          ? Math.round((done / (done + held + needed)) * 100)
          : 0,
    };
  });
  const activities = [
    ...reservations.flatMap((r) =>
      (r.timeline || [{ action: r.status, at: r.createdAt }]).map((t, i) => ({
        id: `${r.id}-${i}`,
        at: t.at,
        label: `${r.quantity} ${r.item.toLowerCase()} · ${t.action.replaceAll("_", " ")}`,
        detail: `${r.volunteer} → ${r.destination}`,
        type: t.action,
      })),
    ),
    ...reports.map((r) => ({
      id: r.id,
      at: r.createdAt,
      label: `${r.name} report updated`,
      detail: `${r.previousQuantity} → ${r.quantity} ${r.item.toLowerCase()}`,
      type: "report",
    })),
    ...movements.map((r) => ({
      id: r.id,
      at: r.createdAt,
      label: `${r.quantity} ${r.item.toLowerCase()} received`,
      detail: r.collection,
      type: "intake",
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const byDay = new Map();
  for (const event of activities) {
    const date = event.at.slice(0, 10);
    byDay.set(date, (byDay.get(date) || 0) + 1);
  }
  const completed = delivered.filter((r) => r.completedAt);
  const durationMinutes = completed
    .map((r) => (Date.parse(r.completedAt) - Date.parse(r.createdAt)) / 60000)
    .filter((x) => Number.isFinite(x) && x >= 0);
  const outstanding = sum(shelters, "needed") + sum(shelters, "reserved");
  const distribution = byItem.map((row) => ({
    item: row.item,
    available: row.available,
    unallocated: row.needed,
    coverable: Math.min(row.available, row.needed),
    surplus: Math.max(0, row.available - row.needed),
    shortfall: Math.max(0, row.needed - row.available),
  }));
  return {
    byItem,
    totalAccounted: sum(byItem, "accounted"),
    available: sum(byItem, "available"),
    reserved: sum(byItem, "reserved"),
    delivered: sum(byItem, "delivered"),
    distribution,
    inventoryCoverage: sum(shelters, "needed")
      ? Math.round(
          (sum(distribution, "coverable") / sum(shelters, "needed")) * 100,
        )
      : 100,
    pendingDeliveries: active.length,
    collections: supplies.length,
    shelters: shelters.length,
    criticalShelters: shelters.filter(
      (s) => s.priority === "Urgent" && s.needed > 0,
    ).length,
    activeVolunteers: new Set(active.map((r) => r.assignedTo || r.volunteer))
      .size,
    registeredVolunteers: volunteers.length,
    outstanding,
    fulfillment:
      outstanding + sum(shelters, "delivered")
        ? Math.round(
            (sum(shelters, "delivered") /
              (outstanding + sum(shelters, "delivered"))) *
              100,
          )
        : 0,
    averageCompletionMinutes: durationMinutes.length
      ? Math.round(
          durationMinutes.reduce((a, b) => a + b, 0) / durationMinutes.length,
        )
      : null,
    completedAssignments: delivered.length,
    cancelledAssignments: reservations.filter((r) => r.status === "cancelled")
      .length,
    activity: activities.slice(0, 100),
    dailyActivity: [...byDay]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count })),
    forecast: {
      available: false,
      reason:
        "Not enough independently observed demand history. Sample-feed timestamps are not observations of future need.",
    },
    interpretation:
      "All quantities are fictional demo records. Accounted stock = available + held + marked delivered. It is not an independently verified donation or beneficiary count.",
  };
}
