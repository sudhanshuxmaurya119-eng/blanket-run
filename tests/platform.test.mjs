import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.TABLE_NAME = `BlanketRunPlatform-${randomUUID()}`;
const { db, raw, TABLE, state, reserve } = await import("../db.mjs");
const { intake, assignment } = await import("../operations.mjs");
const { actorFromClaims } = await import("../auth.mjs");
const { planDispatch } = await import("../planner.mjs");
const { CreateTableCommand, DeleteTableCommand, waitUntilTableExists } =
  await import("@aws-sdk/client-dynamodb");
const { PutCommand } = await import("@aws-sdk/lib-dynamodb");
const coordinator = { role: "coordinator", sub: "c", shelterIds: [] };
const volunteer = { role: "volunteer", sub: "v", shelterIds: [] };
const stranger = { role: "volunteer", sub: "other", shelterIds: [] };
const shelter = { role: "shelter", sub: "shelter-user", shelterIds: ["t"] };
test("owned pickup to shelter receipt conserves inventory and blocks role escalation", async () => {
  await raw.send(
    new CreateTableCommand({
      TableName: TABLE,
      KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
      AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
      BillingMode: "PAY_PER_REQUEST",
    }),
  );
  try {
    await waitUntilTableExists(
      { client: raw, maxWaitTime: 30, minDelay: 1 },
      { TableName: TABLE },
    );
    const common = {
      item: "Blankets",
      confirmedAt: new Date().toISOString(),
      lat: 28.68,
      lon: 77.21,
    };
    for (const Item of [
      { ...common, id: "s", kind: "supply", name: "S", available: 20 },
      {
        ...common,
        id: "t",
        kind: "shelter",
        name: "T",
        needed: 30,
        reserved: 0,
        delivered: 0,
        priority: "Urgent",
      },
    ])
      await db.send(new PutCommand({ TableName: TABLE, Item }));
    const request = {
      supplyId: "s",
      quantity: 10,
      reference: "Demo receipt",
      requestId: randomUUID(),
    };
    await assert.rejects(() => intake(request, volunteer), { status: 403 });
    await intake(request, coordinator);
    await intake(request, coordinator);
    assert.equal((await state()).supplies[0].available, 30);
    assert.equal((await state()).movements.length, 1);
    const duplicate = {
      supplyId: "s",
      shelterId: "t",
      quantity: 2,
      volunteer: "Retry race",
      requestId: randomUUID(),
    };
    const retries = await Promise.all([
      reserve(duplicate, coordinator),
      reserve(duplicate, coordinator),
    ]);
    assert.equal(retries[0].id, retries[1].id);
    assert.equal((await state()).supplies[0].available, 28);
    await assignment(retries[0].id, "cancel", coordinator);
    const r = await reserve(
      {
        supplyId: "s",
        shelterId: "t",
        quantity: 7,
        volunteer: "Test",
        assignedTo: "v",
        requestId: randomUUID(),
      },
      coordinator,
    );
    await assert.rejects(() => assignment(r.id, "accept", stranger), {
      status: 403,
    });
    await assert.rejects(() => assignment(r.id, "pickup", volunteer), {
      status: 409,
    });
    await assignment(r.id, "accept", volunteer);
    await assignment(r.id, "pickup", volunteer);
    await assert.rejects(() => assignment(r.id, "cancel", volunteer), {
      status: 409,
    });
    await assignment(r.id, "deliver", volunteer);
    assert.equal((await state()).shelters[0].delivered, 0);
    await assert.rejects(() => assignment(r.id, "receive", stranger), {
      status: 403,
    });
    await assignment(r.id, "receive", shelter);
    const end = await state();
    assert.equal(end.supplies[0].available, 23);
    assert.equal(end.shelters[0].reserved, 0);
    assert.equal(end.shelters[0].delivered, 7);
    assert.equal(end.analytics.pendingDeliveries, 0);
    assert.equal(end.analytics.totalAccounted, 30);
    assert.equal(end.reservations[0].timeline.length, 5);
    await assert.rejects(() => assignment(r.id, "receive", shelter), {
      status: 409,
    });
  } finally {
    await raw.send(new DeleteTableCommand({ TableName: TABLE }));
  }
});
test("roles come from trusted group claims and route alternatives obey stop limits", () => {
  assert.equal(
    actorFromClaims({ sub: "v", "cognito:groups": [] }).role,
    "volunteer",
  );
  assert.deepEqual(
    actorFromClaims({ sub: "s", "cognito:groups": ["Shelter_shelter-night"] })
      .shelterIds,
    ["shelter-night"],
  );
  assert.equal(
    actorFromClaims({ sub: "c", "cognito:groups": ["Coordinators"] }).role,
    "coordinator",
  );
  const common = {
    item: "Blankets",
    confirmedAt: new Date().toISOString(),
    lat: 28.68,
    lon: 77.21,
  };
  const result = planDispatch(
    {
      supplies: [{ ...common, id: "s", name: "S", available: 20 }],
      shelters: [
        { ...common, id: "a", name: "A", priority: "Urgent", needed: 8 },
        { ...common, id: "b", name: "B", priority: "High", needed: 20 },
      ],
    },
    { capacity: 15, minutes: 60, maxStops: 1 },
  );
  assert.equal(result.plan.stops.length, 1);
  assert.ok(result.alternatives.length);
  assert.ok(result.alternatives.every((p) => p.stops.length <= 1));
});
