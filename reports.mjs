import { GetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { createHash } from "node:crypto";
import { db, TABLE, problem } from "./db.mjs";
export async function confirmReport(
  {
    entityId,
    quantity,
    priority,
    operator,
    requestId,
    expectedConfirmedAt,
    expectedState,
  },
  actor = { sub: "system", role: "coordinator" },
) {
  if (typeof entityId !== "string" || !entityId || entityId.length > 100)
    throw problem("Select a collection point or shelter.");
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 10000)
    throw problem("Enter a whole count from 0 to 10000.");
  if (
    typeof operator !== "string" ||
    operator.trim().length < 2 ||
    operator.trim().length > 40
  )
    throw problem("Enter a coordinator alias (2–40 characters).");
  if (typeof requestId !== "string" || !/^[-a-zA-Z0-9]{16,80}$/.test(requestId))
    throw problem("A valid report request ID is required.");
  if (!["Urgent", "High", "Normal"].includes(priority))
    throw problem("Choose an urgency level.");
  if (
    typeof expectedConfirmedAt !== "string" ||
    !expectedState ||
    typeof expectedState !== "object"
  )
    throw problem("Refresh the report before updating.");
  const id = `report-${requestId}`,
    fingerprint = createHash("sha256")
      .update(
        JSON.stringify({
          entityId,
          quantity,
          priority,
          operator: operator.trim(),
          expectedConfirmedAt,
          expectedState,
        }),
      )
      .digest("hex");
  const get = async (key) =>
    (
      await db.send(
        new GetCommand({
          TableName: TABLE,
          Key: { id: key },
          ConsistentRead: true,
        }),
      )
    ).Item;
  const existing = await get(id);
  if (existing) {
    if (existing.fingerprint !== fingerprint)
      throw problem(
        "This request ID has been used for a different report.",
        409,
      );
    return existing;
  }
  const record = await get(entityId);
  if (!record || !["supply", "shelter"].includes(record.kind))
    throw problem("Collection point or shelter not found.", 404);
  if ((record.confirmedAt || "") !== expectedConfirmedAt)
    throw problem(
      "Someone reconfirmed this report. Refresh and review before updating.",
      409,
    );
  if (
    ["available", "needed", "reserved", "delivered"].some(
      (key) => (record[key] ?? null) !== expectedState[key],
    )
  )
    throw problem(
      "Counts changed since this form was loaded. Refresh and review the current quantities.",
      409,
    );
  if (record.kind === "shelter" && quantity < record.reserved)
    throw problem(
      `There are ${record.reserved} items reserved for this shelter. Cancel the affected pickups before reducing outstanding need below that count.`,
      409,
    );
  const createdAt = new Date().toISOString();
  const audit = {
    id,
    kind: "report",
    actor: actor.sub,
    role: actor.role,
    entityId,
    name: record.name,
    item: record.item,
    entityKind: record.kind,
    quantity,
    previousQuantity:
      record.kind === "supply"
        ? record.available
        : record.needed + record.reserved,
    operator: operator.trim(),
    priority: record.kind === "supply" ? "Normal" : priority,
    createdAt,
    fingerprint,
  };
  const values = {
    ":now": createdAt,
    ":oldTime": record.confirmedAt || "",
    ":quantity":
      record.kind === "supply" ? quantity : quantity - record.reserved,
  };
  let update = "SET confirmedAt = :now",
    condition;
  // Compare every quantity that could change during a concurrent pickup action.
  // This avoids replacing a count based on an obsolete inventory snapshot.
  if (record.kind === "supply") {
    update += ", available = :quantity";
    values[":oldQuantity"] = record.available;
    condition = "available = :oldQuantity";
  } else {
    update += ", needed = :quantity, priority = :priority";
    values[":priority"] = priority;
    Object.assign(values, {
      ":oldNeeded": record.needed,
      ":oldReserved": record.reserved,
      ":oldDelivered": record.delivered,
    });
    condition =
      "needed = :oldNeeded AND reserved = :oldReserved AND delivered = :oldDelivered";
  }
  condition += record.confirmedAt
    ? " AND confirmedAt = :oldTime"
    : " AND attribute_not_exists(confirmedAt)";
  if (!record.confirmedAt) delete values[":oldTime"];
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE,
              Key: { id: entityId },
              UpdateExpression: update,
              ConditionExpression: condition,
              ExpressionAttributeValues: values,
            },
          },
          {
            Put: {
              TableName: TABLE,
              Item: audit,
              ConditionExpression: "attribute_not_exists(id)",
            },
          },
        ],
      }),
    );
  } catch (e) {
    if (e.name === "TransactionCanceledException") {
      const retry = await get(id);
      if (retry?.fingerprint === fingerprint) return retry;
      throw problem(
        "Stock, reservations or report timestamp changed. Refresh before confirming the new count.",
        409,
      );
    }
    throw e;
  }
  return audit;
}
