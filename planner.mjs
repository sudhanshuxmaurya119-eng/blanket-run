// Small-network exhaustive search. Distances and travel times are estimates,
// not live navigation. No model, weather feed, or external routing API is used.
export const POLICY = {
  maxReportAgeHours: 4,
  speedKmh: 15,
  handoffMinutes: 5,
  maxShelters: 6,
};
export function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat),
    dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
const coordinates = (x) =>
  Number.isFinite(x.lat) &&
  Number.isFinite(x.lon) &&
  Math.abs(x.lat) <= 90 &&
  Math.abs(x.lon) <= 180;
const weight = (x) =>
  x.priority === "Urgent" ? 3 : x.priority === "High" ? 2 : 1;
export function fresh(record, now = Date.now()) {
  const age = now - Date.parse(record.confirmedAt);
  return (
    Number.isFinite(age) &&
    age >= 0 &&
    age <= POLICY.maxReportAgeHours * 3600000
  );
}
function permutations(list) {
  if (list.length < 2) return [list];
  return list.flatMap((x, i) =>
    permutations(list.filter((_, j) => i !== j)).map((rest) => [x, ...rest]),
  );
}
function shortestRoute(start, stops) {
  let best;
  for (const route of permutations(stops)) {
    let km = 0,
      previous = start;
    for (const stop of route) {
      km += distanceKm(previous, stop);
      previous = stop;
    }
    if (!best || km < best.km) best = { route, km };
  }
  return best;
}
export function planDispatch(
  snapshot,
  { capacity = 20, minutes = 60, item = "Blankets", maxStops = 6 } = {},
  now = Date.now(),
) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100)
    throw new Error("Carrying capacity must be a whole number from 1 to 100.");
  if (!Number.isInteger(minutes) || minutes < 10 || minutes > 240)
    throw new Error(
      "Time budget must be a whole number from 10 to 240 minutes.",
    );
  if (!["Blankets", "Jackets"].includes(item))
    throw new Error("Choose blankets or jackets.");
  if (!Number.isInteger(maxStops) || maxStops < 1 || maxStops > 6)
    throw new Error("Choose between one and six stops.");
  const exclusions = [];
  const eligible = (record, positive) => {
    if (record.item !== item || !positive) return false;
    if (!fresh(record, now)) {
      exclusions.push({
        id: record.id,
        name: record.name,
        reason: "Report missing or older than four hours",
      });
      return false;
    }
    if (!coordinates(record)) {
      exclusions.push({
        id: record.id,
        name: record.name,
        reason: "Location unavailable",
      });
      return false;
    }
    return true;
  };
  const supplies = snapshot.supplies.filter((s) =>
    eligible(s, s.available > 0),
  );
  const shelters = snapshot.shelters
    .filter((s) => eligible(s, s.needed > 0))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (shelters.length > POLICY.maxShelters)
    throw new Error(
      "This prototype supports up to six matching shelters. Narrow the network before planning.",
    );
  let best;
  const candidates = [];
  for (const supply of supplies)
    for (let mask = 1; mask < 2 ** shelters.length; mask++) {
      let remaining = Math.min(capacity, supply.available),
        allocations = [];
      const chosen = shelters
        .filter((_, i) => mask & (1 << i))
        .sort((a, b) => weight(b) - weight(a) || a.id.localeCompare(b.id));
      for (const shelter of chosen) {
        const quantity = Math.min(remaining, shelter.needed);
        if (quantity > 0) {
          allocations.push({ ...shelter, quantity });
          remaining -= quantity;
        }
      }
      if (!allocations.length || allocations.length > maxStops) continue;
      const { route, km } = shortestRoute(supply, allocations);
      const estimatedMinutes = Math.ceil(
        (km / POLICY.speedKmh) * 60 + route.length * POLICY.handoffMinutes,
      );
      if (estimatedMinutes > minutes) continue;
      const score = allocations.reduce(
          (sum, a) => sum + a.quantity * weight(a),
          0,
        ),
        quantity = allocations.reduce((sum, a) => sum + a.quantity, 0);
      const candidate = {
        supplyId: supply.id,
        collection: supply.name,
        item,
        quantity,
        score,
        estimatedMinutes,
        distanceKm: Number(km.toFixed(2)),
        stops: route.map((s) => ({
          shelterId: s.id,
          name: s.name,
          area: s.area || "Area not specified",
          quantity: s.quantity,
          priority: s.priority || "Normal",
          confirmedAt: s.confirmedAt,
          lat: s.lat,
          lon: s.lon,
        })),
        origin: { lat: supply.lat, lon: supply.lon },
        capacity,
        minutes,
        maxStops,
        fulfillmentPercent: Math.round(
          (quantity / shelters.reduce((n, s) => n + s.needed, 0)) * 100,
        ),
        capacityUtilization: Math.round((quantity / capacity) * 100),
      };
      candidates.push(candidate);
      if (
        !best ||
        score > best.score ||
        (score === best.score && estimatedMinutes < best.estimatedMinutes) ||
        (score === best.score &&
          estimatedMinutes === best.estimatedMinutes &&
          quantity > best.quantity)
      )
        best = candidate;
    }
  const unique = [
    ...new Map(
      candidates.map((p) => [
        JSON.stringify([
          p.supplyId,
          p.stops.map((s) => [s.shelterId, s.quantity]),
        ]),
        p,
      ]),
    ).values(),
  ].sort(
    (a, b) =>
      b.score - a.score ||
      a.estimatedMinutes - b.estimatedMinutes ||
      b.quantity - a.quantity,
  );
  return {
    plan: unique[0] || null,
    alternatives: unique.slice(1, 3),
    exclusions,
    policy: POLICY,
    generatedAt: new Date(now).toISOString(),
    explanation:
      "Maximizes allocated items weighted by coordinator priority (Urgent ×3, High ×2, other ×1); breaks ties by lower estimated time. One collection point, up to six shelters. Time starts at collection; no return leg. Straight-line distances at 15 km/h plus 5 minutes per handoff. Not live navigation or a safety assessment.",
  };
}
