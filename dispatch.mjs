import { GetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { createHash } from "node:crypto";
import { db, TABLE, state, problem } from "./db.mjs";
import { planDispatch } from "./planner.mjs";
export async function dispatch(
  {
    capacity,
    minutes,
    item,
    volunteer,
    requestId,
    expectedPlan,
    maxStops = 6,
    assignedTo,
  },
  actor = { sub: "system", role: "coordinator" },
) {
  if (
    typeof volunteer !== "string" ||
    volunteer.trim().length < 2 ||
    volunteer.trim().length > 40
  )
    throw problem("Enter a volunteer alias (2–40 characters).");
  if (typeof requestId !== "string" || !/^[-a-zA-Z0-9]{16,80}$/.test(requestId))
    throw problem("A valid request ID is required.");
  if (!expectedPlan || typeof expectedPlan !== "object")
    throw problem("Generate a plan first.");
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        capacity,
        minutes,
        item,
        volunteer: volunteer.trim(),
        expectedPlan,
        maxStops,
        assignedTo: assignedTo || "",
      }),
    )
    .digest("hex");
  const id = `dispatch-${requestId}`;
  const existing = await db.send(
    new GetCommand({ TableName: TABLE, Key: { id }, ConsistentRead: true }),
  );
  if (existing.Item) {
    if (existing.Item.fingerprint !== fingerprint)
      throw problem("Request ID was already used for a different plan.", 409);
    return existing.Item;
  }
  const snapshot = await state();
  let result;
  try {
    result = planDispatch(snapshot, { capacity, minutes, item, maxStops });
  } catch (e) {
    throw problem(e.message);
  }
  if (!result.plan)
    throw problem("No feasible run remains. Refresh the plan.", 409);
  const summary = (x) =>
    JSON.stringify({
      supplyId: x.supplyId,
      stops: x.stops?.map((s) => ({
        shelterId: s.shelterId,
        quantity: s.quantity,
      })),
    });
  const p = [result.plan, ...result.alternatives].find(
    (candidate) => summary(candidate) === summary(expectedPlan),
  );
  if (!p)
    throw problem(
      "The recommended allocation changed. Review a fresh plan before reserving.",
      409,
    );
  const createdAt = new Date().toISOString();
  const record = {
    id,
    kind: "dispatch",
    fingerprint,
    volunteer: volunteer.trim(),
    createdAt,
    plan: p,
  };
  const source = snapshot.supplies.find((s) => s.id === p.supplyId);
  const changes = [
    {
      Put: {
        TableName: TABLE,
        Item: record,
        ConditionExpression: "attribute_not_exists(id)",
      },
    },
    {
      Update: {
        TableName: TABLE,
        Key: { id: p.supplyId },
        UpdateExpression: "SET available = available - :q",
        ConditionExpression: "available >= :q AND confirmedAt = :confirmed",
        ExpressionAttributeValues: {
          ":q": p.quantity,
          ":confirmed": source.confirmedAt,
        },
      },
    },
  ];
  for (const [index, stop] of p.stops.entries()) {
    const target = snapshot.shelters.find((s) => s.id === stop.shelterId);
    changes.push({
      Update: {
        TableName: TABLE,
        Key: { id: stop.shelterId },
        UpdateExpression: "SET needed = needed - :q, reserved = reserved + :q",
        ConditionExpression: "needed >= :q AND confirmedAt = :confirmed",
        ExpressionAttributeValues: {
          ":q": stop.quantity,
          ":confirmed": target.confirmedAt,
        },
      },
    });
    changes.push({
      Put: {
        TableName: TABLE,
        Item: {
          id: `${id}-${index}`,
          kind: "reservation",
          dispatchId: id,
          supplyId: p.supplyId,
          shelterId: stop.shelterId,
          quantity: stop.quantity,
          ...(assignedTo ? { assignedTo } : {}),
          timeline: [
            {
              action: "reserved",
              at: createdAt,
              actor: actor.sub,
              role: actor.role,
            },
          ],
          item: p.item,
          collection: p.collection,
          destination: stop.name,
          volunteer: volunteer.trim(),
          status: "reserved",
          createdAt,
        },
        ConditionExpression: "attribute_not_exists(id)",
      },
    });
  }
  try {
    await db.send(new TransactWriteCommand({ TransactItems: changes }));
  } catch (e) {
    if (e.name === "TransactionCanceledException") {
      const retry = await db.send(
        new GetCommand({ TableName: TABLE, Key: { id }, ConsistentRead: true }),
      );
      if (retry.Item?.fingerprint === fingerprint) return retry.Item;
      throw problem(
        "Stock or reports changed while reserving. Refresh and review the plan.",
        409,
      );
    }
    throw e;
  }
  return record;
}
