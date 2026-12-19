import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID, createHash } from "node:crypto";
import { summarize } from "./analytics.mjs";
export const TABLE = process.env.TABLE_NAME || "BlanketRun";
export const cloud = process.env.DB_MODE === "aws";
export const endpoint = cloud
  ? undefined
  : process.env.DYNAMODB_ENDPOINT || "http://127.0.0.1:8000";
if (endpoint && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(endpoint))
  throw new Error("Local endpoints must use loopback.");
export const raw = new DynamoDBClient(
  cloud
    ? { region: process.env.AWS_REGION || "ap-south-1" }
    : {
        region: "ap-south-1",
        endpoint,
        credentials: { accessKeyId: "localdemo", secretAccessKey: "localdemo" },
      },
);
export const db = DynamoDBDocumentClient.from(raw);
export async function state() {
  let items = [],
    cursor;
  do {
    const page = await db.send(
      new ScanCommand({
        TableName: TABLE,
        ConsistentRead: true,
        ExclusiveStartKey: cursor,
      }),
    );
    items.push(...page.Items);
    cursor = page.LastEvaluatedKey;
  } while (cursor);
  const snapshot = {
    supplies: items.filter((x) => x.kind === "supply"),
    shelters: items.filter((x) => x.kind === "shelter"),
    reservations: items
      .filter((x) => x.kind === "reservation")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ fingerprint, ...r }) => r),
    reports: items
      .filter((x) => x.kind === "report")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ fingerprint, ...r }) => r),
    movements: items
      .filter((x) => x.kind === "movement")
      .map(({ fingerprint, ...r }) => r),
    volunteers: items
      .filter((x) => x.kind === "volunteer")
      .map(({ subject, ...r }) => ({ ...r, subject })),
    fetchedAt: new Date().toISOString(),
    writeAuthRequired: cloud,
    mode: cloud
      ? "AWS Lambda + DynamoDB · fictional demo data"
      : "AWS DynamoDB Local · fictional demo data",
  };
  snapshot.analytics = summarize(snapshot);
  return snapshot;
}
export function problem(message, status = 400) {
  return Object.assign(new Error(message), { status });
}
export async function reserve(
  { supplyId, shelterId, quantity, volunteer, requestId, assignedTo },
  actor = { sub: "system", role: "coordinator" },
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000)
    throw problem("Choose a whole quantity between 1 and 1000.");
  if (
    typeof volunteer !== "string" ||
    volunteer.trim().length < 2 ||
    volunteer.trim().length > 40
  )
    throw problem("Enter a volunteer alias (2â€“40 characters).");
  if (typeof supplyId !== "string" || typeof shelterId !== "string")
    throw problem("Select a collection point and shelter.");
  if (
    requestId !== undefined &&
    (typeof requestId !== "string" || !/^[-a-zA-Z0-9]{16,80}$/.test(requestId))
  )
    throw problem("Invalid reservation request ID.");
  if (
    assignedTo !== undefined &&
    (typeof assignedTo !== "string" || assignedTo.length > 100)
  )
    throw problem("Invalid volunteer identity.");
  const id = requestId ? `reservation-${requestId}` : randomUUID();
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        supplyId,
        shelterId,
        quantity,
        volunteer: volunteer.trim(),
        assignedTo: assignedTo || "",
      }),
    )
    .digest("hex");
  if (requestId) {
    const prior = (
      await db.send(
        new GetCommand({ TableName: TABLE, Key: { id }, ConsistentRead: true }),
      )
    ).Item;
    if (prior) {
      if (prior.fingerprint !== fingerprint)
        throw problem("This request ID was already used.", 409);
      return prior;
    }
  }
  const [supply, shelter] = await Promise.all(
    [supplyId, shelterId].map((id) =>
      db
        .send(
          new GetCommand({
            TableName: TABLE,
            Key: { id },
            ConsistentRead: true,
          }),
        )
        .then((x) => x.Item),
    ),
  );
  if (
    supply?.kind !== "supply" ||
    shelter?.kind !== "shelter" ||
    supply.item !== shelter.item
  )
    throw problem("Choose a shelter needing the same item.");
  const reservation = {
    id,
    fingerprint,
    ...(assignedTo ? { assignedTo } : {}),
    timeline: [
      {
        action: "reserved",
        at: new Date().toISOString(),
        actor: actor.sub,
        role: actor.role,
      },
    ],
    kind: "reservation",
    supplyId,
    shelterId,
    quantity,
    volunteer: volunteer.trim(),
    item: supply.item,
    collection: supply.name,
    destination: shelter.name,
    status: "reserved",
    createdAt: new Date().toISOString(),
  };
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: TABLE,
              Key: { id: supplyId },
              UpdateExpression: "SET available = available - :q",
              ConditionExpression: "available >= :q",
              ExpressionAttributeValues: { ":q": quantity },
            },
          },
          {
            Update: {
              TableName: TABLE,
              Key: { id: shelterId },
              UpdateExpression:
                "SET needed = needed - :q, reserved = reserved + :q",
              ConditionExpression: "needed >= :q",
              ExpressionAttributeValues: { ":q": quantity },
            },
          },
          {
            Put: {
              TableName: TABLE,
              Item: reservation,
              ConditionExpression: "attribute_not_exists(id)",
            },
          },
        ],
      }),
    );
  } catch (e) {
    if (e.name === "TransactionCanceledException") {
      if (requestId) {
        const prior = (
          await db.send(
            new GetCommand({
              TableName: TABLE,
              Key: { id },
              ConsistentRead: true,
            }),
          )
        ).Item;
        if (prior?.fingerprint === fingerprint) return prior;
      }
      throw problem(
        "Stock or shelter needs changed. Refresh and try a smaller quantity.",
        409,
      );
    }
    throw e;
  }
  return reservation;
}
export async function transition(id, action, actor) {
  const { assignment } = await import("./operations.mjs");
  return assignment(id, action, actor);
}
