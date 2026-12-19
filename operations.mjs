import {
  GetCommand,
  PutCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { createHash } from "node:crypto";
import { db, TABLE, problem } from "./db.mjs";
import { internalCoordinator, requireRole } from "./auth.mjs";

const get = async (id) =>
  (
    await db.send(
      new GetCommand({ TableName: TABLE, Key: { id }, ConsistentRead: true }),
    )
  ).Item;
const validId = (value) =>
  typeof value === "string" && /^[-a-zA-Z0-9]{16,80}$/.test(value);
export async function intake(
  { supplyId, quantity, reference, requestId },
  actor = internalCoordinator,
) {
  requireRole(actor, "coordinator");
  if (
    typeof supplyId !== "string" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 10000
  )
    throw problem(
      "Choose a collection point and a whole quantity from 1 to 10000.",
    );
  if (
    typeof reference !== "string" ||
    reference.trim().length < 2 ||
    reference.length > 80 ||
    !validId(requestId)
  )
    throw problem("Enter a reference (2–80 characters) and valid request ID.");
  const id = `intake-${requestId}`,
    fingerprint = createHash("sha256")
      .update(
        JSON.stringify({ supplyId, quantity, reference: reference.trim() }),
      )
      .digest("hex");
  const previous = await get(id);
  if (previous) {
    if (previous.fingerprint !== fingerprint)
      throw problem("This intake ID has already been used.", 409);
    return previous;
  }
  const supply = await get(supplyId);
  if (supply?.kind !== "supply")
    throw problem("Collection point not found.", 404);
  const createdAt = new Date().toISOString();
  const record = {
    id,
    kind: "movement",
    action: "intake",
    supplyId,
    collection: supply.name,
    item: supply.item,
    quantity,
    reference: reference.trim(),
    createdAt,
    actor: actor.sub,
    fingerprint,
  };
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE,
              Key: { id: supplyId },
              UpdateExpression:
                "SET available = available + :q, confirmedAt = :now",
              ConditionExpression: "#k = :kind",
              ExpressionAttributeNames: { "#k": "kind" },
              ExpressionAttributeValues: {
                ":q": quantity,
                ":now": createdAt,
                ":kind": "supply",
              },
            },
          },
          {
            Put: {
              TableName: TABLE,
              Item: record,
              ConditionExpression: "attribute_not_exists(id)",
            },
          },
        ],
      }),
    );
  } catch (e) {
    if (e.name === "TransactionCanceledException") {
      const existing = await get(id);
      if (existing?.fingerprint === fingerprint) return existing;
      throw problem(
        "Intake conflicted with another update. Refresh and retry.",
        409,
      );
    }
    throw e;
  }
  return record;
}
export async function registerVolunteer({ alias, capacity }, actor) {
  requireRole(actor, "volunteer", "coordinator");
  if (
    typeof alias !== "string" ||
    alias.trim().length < 2 ||
    alias.length > 40 ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 100
  )
    throw problem(
      "Enter an alias (2–40 characters) and capacity from 1 to 100.",
    );
  const record = {
    id: `volunteer-${actor.sub}`,
    kind: "volunteer",
    subject: actor.sub,
    alias: alias.trim(),
    capacity,
    updatedAt: new Date().toISOString(),
  };
  await db.send(new PutCommand({ TableName: TABLE, Item: record }));
  return record;
}
export async function assignment(id, action, actor = internalCoordinator) {
  const r = await get(id);
  if (r?.kind !== "reservation") throw problem("Assignment not found.", 404);
  const coordinator = actor.role === "coordinator",
    owner = actor.role === "volunteer" && r.assignedTo === actor.sub;
  const shelter =
    actor.role === "shelter" && actor.shelterIds.includes(r.shelterId);
  let next;
  if (action === "accept") {
    if (
      !coordinator &&
      (actor.role !== "volunteer" || (r.assignedTo && !owner))
    )
      throw problem("This assignment belongs to another volunteer.", 403);
    if (r.status !== "reserved")
      throw problem("Only a reserved assignment can be accepted.", 409);
    next = "accepted";
  } else if (action === "pickup") {
    if (!coordinator && !owner)
      throw problem("Only the assigned volunteer can confirm pickup.", 403);
    if (r.status !== "accepted")
      throw problem("Accept this assignment before confirming pickup.", 409);
    next = "picked_up";
  } else if (action === "deliver" && !coordinator) {
    if (!owner)
      throw problem(
        "Only the assigned volunteer can report this handoff.",
        403,
      );
    if (r.status !== "picked_up")
      throw problem("Confirm pickup before reporting a handoff.", 409);
    next = "awaiting_receipt";
  } else if (action === "receive" || action === "deliver") {
    if (!coordinator && !shelter)
      throw problem(
        "Only the destination shelter or coordinator can confirm receipt.",
        403,
      );
    if (!coordinator && r.status !== "awaiting_receipt")
      throw problem("The volunteer has not reported a handoff yet.", 409);
    if (
      !["reserved", "accepted", "picked_up", "awaiting_receipt"].includes(
        r.status,
      )
    )
      throw problem("This assignment is already closed.", 409);
    next = "delivered";
  } else if (action === "cancel") {
    if (!coordinator && !owner)
      throw problem("You cannot cancel another volunteer’s assignment.", 403);
    if (!["reserved", "accepted"].includes(r.status))
      throw problem(
        "Picked-up stock must be returned and confirmed by a coordinator.",
        409,
      );
    next = "cancelled";
  } else if (action === "return") {
    requireRole(actor, "coordinator");
    if (!["picked_up", "awaiting_receipt"].includes(r.status))
      throw problem("Only picked-up stock can be returned.", 409);
    next = "cancelled";
  } else throw problem("Unknown assignment action.");
  const now = new Date().toISOString();
  const values = {
    ":next": next,
    ":old": r.status,
    ":now": now,
    ":empty": [],
    ":event": [{ action: next, at: now, actor: actor.sub, role: actor.role }],
  };
  let expression =
    "SET #s = :next, updatedAt = :now, timeline = list_append(if_not_exists(timeline, :empty), :event)";
  if (action === "accept" && !r.assignedTo) {
    expression += ", assignedTo = :owner";
    values[":owner"] = actor.sub;
  }
  if (next === "delivered") expression += ", completedAt = :now";
  const writes = [
    {
      Update: {
        TableName: TABLE,
        Key: { id },
        UpdateExpression: expression,
        ConditionExpression: "#s = :old",
        ExpressionAttributeNames: { "#s": "status" },
        ExpressionAttributeValues: values,
      },
    },
  ];
  const q = { ":q": r.quantity };
  if (next === "cancelled")
    writes.push({
      Update: {
        TableName: TABLE,
        Key: { id: r.supplyId },
        UpdateExpression: "SET available = available + :q",
        ExpressionAttributeValues: q,
      },
    });
  if (["delivered", "cancelled"].includes(next))
    writes.push({
      Update: {
        TableName: TABLE,
        Key: { id: r.shelterId },
        UpdateExpression:
          next === "delivered"
            ? "SET reserved = reserved - :q, delivered = delivered + :q"
            : "SET reserved = reserved - :q, needed = needed + :q",
        ConditionExpression: "reserved >= :q",
        ExpressionAttributeValues: q,
      },
    });
  try {
    await db.send(new TransactWriteCommand({ TransactItems: writes }));
  } catch (e) {
    if (e.name === "TransactionCanceledException")
      throw problem(
        "Assignment changed. Refresh to see its current state.",
        409,
      );
    throw e;
  }
  return { id, status: next, updatedAt: now };
}
