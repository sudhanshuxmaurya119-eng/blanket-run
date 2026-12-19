// Creates only synthetic QA identities/fixtures and removes those exact records.
// Credentials and test passwords are never logged or written to repository files.
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const base = process.argv[2];
if (
  !/^https:\/\/[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com\/$/.test(
    base || "",
  )
)
  throw new Error("Pass the deployed Mumbai API URL.");
const aws =
  process.env.AWS_CLI_PATH ||
  join(process.env.LOCALAPPDATA, "Programs/Amazon/AWSCLIV2/aws.exe");
const config = await (await fetch(new URL("api/auth/config", base))).json();
assert.equal(config.enabled, true);
const run = randomUUID(),
  supplyId = `qa-supply-${run}`,
  shelterId = `qa-shelter-${run}`,
  group = `Shelter_${shelterId}`;
const volunteerEmail = `qa-volunteer-${run}@example.invalid`,
  shelterEmail = `qa-shelter-${run}@example.invalid`;
const password = `Qatest!9${randomBytes(24).toString("hex")}`,
  key = (
    await readFile(
      new URL("../.local/cloud-dispatch-token.txt", import.meta.url),
      "utf8",
    )
  ).trim();
await mkdir(new URL("../.local/", import.meta.url), { recursive: true });
const inputPath = new URL(`../.local/qa-input-${run}.json`, import.meta.url);
async function cli(service, action, input) {
  await writeFile(inputPath, JSON.stringify(input));
  try {
    return JSON.parse(
      execFileSync(
        aws,
        [
          service,
          action,
          "--cli-input-json",
          `file://${fileURLToPath(inputPath)}`,
          "--profile",
          "blanket-run",
          "--region",
          "ap-south-1",
          "--output",
          "json",
          "--no-cli-pager",
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      ) || "{}",
    );
  } finally {
    await unlink(inputPath).catch(() => {});
  }
}
const outputs = await cli("cloudformation", "describe-stacks", {
    StackName: "blanket-run",
  }),
  table = outputs.Stacks[0].Outputs.find(
    (x) => x.OutputKey === "TableName",
  ).OutputValue;
const item = (value) =>
  Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k,
      typeof v === "number" ? { N: String(v) } : { S: v },
    ]),
  );
const records = new Set(),
  users = [];
let createdGroup = false,
  volunteerToken,
  shelterToken;
async function request(path, body, token = key) {
  const response = await fetch(new URL(path, base), {
    ...(body === undefined
      ? {}
      : { method: "POST", body: JSON.stringify(body) }),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return { status: response.status, data: await response.json() };
}
async function user(email) {
  await cli("cognito-idp", "admin-create-user", {
    UserPoolId: config.userPoolId,
    Username: email,
    MessageAction: "SUPPRESS",
    TemporaryPassword: password,
    UserAttributes: [
      { Name: "email", Value: email },
      { Name: "email_verified", Value: "true" },
    ],
  });
  users.push(email);
  await cli("cognito-idp", "admin-set-user-password", {
    UserPoolId: config.userPoolId,
    Username: email,
    Password: password,
    Permanent: true,
  });
}
async function token(email) {
  return (
    await cli("cognito-idp", "initiate-auth", {
      ClientId: config.clientId,
      AuthFlow: "USER_PASSWORD_AUTH",
      AuthParameters: { USERNAME: email, PASSWORD: password },
    })
  ).AuthenticationResult.AccessToken;
}
try {
  await user(volunteerEmail);
  await user(shelterEmail);
  await cli("cognito-idp", "create-group", {
    UserPoolId: config.userPoolId,
    GroupName: group,
  });
  createdGroup = true;
  await cli("cognito-idp", "admin-add-user-to-group", {
    UserPoolId: config.userPoolId,
    Username: shelterEmail,
    GroupName: group,
  });
  volunteerToken = await token(volunteerEmail);
  shelterToken = await token(shelterEmail);
  const volunteer = await request("api/me", undefined, volunteerToken),
    shelter = await request("api/me", undefined, shelterToken);
  assert.equal(volunteer.status, 200);
  assert.equal(volunteer.data.role, "volunteer");
  assert.equal(shelter.data.role, "shelter");
  assert.deepEqual(shelter.data.shelterIds, [shelterId]);
  const common = {
    item: "Blankets",
    confirmedAt: new Date().toISOString(),
    lat: 28.68,
    lon: 77.21,
    area: "Fictional QA",
    hours: "QA only",
  };
  for (const record of [
    {
      ...common,
      id: supplyId,
      kind: "supply",
      name: "Disposable QA collection",
      available: 5,
    },
    {
      ...common,
      id: shelterId,
      kind: "shelter",
      name: "Disposable QA shelter",
      needed: 5,
      reserved: 0,
      delivered: 0,
      priority: "Urgent",
    },
  ]) {
    await cli("dynamodb", "put-item", { TableName: table, Item: item(record) });
    records.add(record.id);
  }
  const profile = await request(
    "api/profile",
    { alias: "Disposable QA volunteer", capacity: 2 },
    volunteerToken,
  );
  assert.equal(profile.status, 200);
  records.add(profile.data.id);
  assert.equal(
    (
      await request(
        "api/inventory/intake",
        {
          supplyId,
          quantity: 1,
          reference: "QA denied",
          requestId: randomUUID(),
        },
        volunteerToken,
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("api/reports", { entityId: "shelter-night" }, shelterToken))
      .status,
    403,
  );
  const intake = {
    supplyId,
    quantity: 2,
    reference: "Disposable QA receipt",
    requestId: randomUUID(),
  };
  records.add(`intake-${intake.requestId}`);
  assert.equal((await request("api/inventory/intake", intake)).status, 201);
  assert.equal((await request("api/inventory/intake", intake)).status, 201);
  const reservation = {
    supplyId,
    shelterId,
    quantity: 1,
    volunteer: "Disposable QA volunteer",
    assignedTo: volunteer.data.sub,
    requestId: randomUUID(),
  };
  records.add(`reservation-${reservation.requestId}`);
  assert.equal(
    (await request("api/reserve", reservation, volunteerToken)).status,
    403,
  );
  const saved = await request("api/reserve", reservation);
  assert.equal(saved.status, 201);
  assert.equal(
    (await request("api/reserve", reservation)).data.id,
    saved.data.id,
  );
  for (const action of ["accept", "pickup", "deliver"])
    assert.equal(
      (
        await request(
          `api/reservations/${saved.data.id}/${action}`,
          {},
          volunteerToken,
        )
      ).status,
      200,
    );
  assert.equal(
    (
      await request(
        `api/reservations/${saved.data.id}/receive`,
        {},
        volunteerToken,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `api/reservations/${saved.data.id}/receive`,
        {},
        shelterToken,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `api/reservations/${saved.data.id}/receive`,
        {},
        shelterToken,
      )
    ).status,
    409,
  );
  const end = (await request("api/state")).data,
    source = end.supplies.find((s) => s.id === supplyId),
    destination = end.shelters.find((s) => s.id === shelterId),
    assignment = end.reservations.find((r) => r.id === saved.data.id);
  assert.equal(source.available, 6);
  assert.equal(destination.needed, 4);
  assert.equal(destination.reserved, 0);
  assert.equal(destination.delivered, 1);
  assert.equal(assignment.timeline.length, 5);
  const evidence = {
    checkedAt: new Date().toISOString(),
    realCognitoTokens: true,
    volunteerRole: true,
    shelterScope: true,
    roleEscalationBlocked: true,
    retrySafeIntake: true,
    retrySafeReservation: true,
    fullReceiptLifecycle: true,
    conservedQuantity: 7,
  };
  await writeFile(
    new URL("../artifacts/cloud-role-smoke.json", import.meta.url),
    JSON.stringify(evidence, null, 2),
  );
  console.log(JSON.stringify(evidence));
} finally {
  for (const id of records)
    await cli("dynamodb", "delete-item", {
      TableName: table,
      Key: { id: { S: id } },
    });
  for (const Username of users)
    await cli("cognito-idp", "admin-delete-user", {
      UserPoolId: config.userPoolId,
      Username,
    });
  if (createdGroup)
    await cli("cognito-idp", "delete-group", {
      UserPoolId: config.userPoolId,
      GroupName: group,
    });
  console.log("Removed this run’s synthetic identities and exact QA records.");
}
