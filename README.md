# Blanket Run — Small runs. Warmer nights.

A new Winter Hacks project, started December 19, 2026. A volunteer reserves winter essentials at a collection point for a shelter, then records delivery or cancels the pickup. Three fictional collection points and three fictional shelters make the whole workflow reproducible.

## Why this exists

Two volunteers can see the same stack of donated blankets and promise it to different shelters. Blanket Run holds stock and shelter demand together so the second reservation cannot overbook either. Cancellation restores both. Delivery closes the pickup without releasing the stock again.

## Run on Windows

Requires Node.js 22+, Java 17+ and internet for the first install. No AWS account or payment is required for this local demo.

```powershell
npm ci
powershell -ExecutionPolicy Bypass -File scripts/start-dynamodb.ps1
```

Leave the database terminal open. In a second terminal:

```powershell
npm run seed
npm start
```

Open http://127.0.0.1:3000. The seed command preserves an existing table. Local data persists in the ignored `.local/dynamodb` folder. Stop the application and database with Ctrl+C in their terminals.

```powershell
npm test
```

The integration test requires the running database and seeded table. It creates isolated test records, races two 7-blanket claims against 10 blankets, checks exactly one succeeds, and checks cancellation, delivery and repeated transitions preserve inventory. It cleans up only its own test records.

## Where AWS fits

This app uses the **official AWS DynamoDB Local** runtime and the **AWS SDK for JavaScript v3**. Every reservation executes `TransactWriteItems` with three conditional writes: decrement collection stock, decrement unfilled shelter need and increment reserved demand, and create the reservation. All succeed or all fail. Delivery/cancellation are also conditional transactions, allowing only a `reserved` pickup to transition once.

Architecture: Browser → Node HTTP API → AWS SDK v3 → DynamoDB Local (Java). There is no in-memory fallback. If DynamoDB is stopped, the app reports a database error. See `db.mjs`, `server.mjs`, and `tests/reservations.test.mjs`.

This is a local AWS-tooling demonstration, **not an AWS cloud deployment**. The event overview permits local tooling, but final eligibility is determined by the organisers. Cloud deployment would need authentication, roles, abuse protection and a deployment configuration; those are outside this prototype.

## Boundaries

- All entities and counts are fictional; no actual shelter is represented or contacted.
- No accounts or authorization: anyone using this local app can update a pickup. Use aliases only. It binds to loopback and must not be exposed publicly as a real coordination service.
- Refresh the board to see another tab's changes. Server transactions enforce correctness even with stale screens.
- A successful reservation holds stock until delivery or manual cancellation; there is no automatic expiration.
- No maps, route optimization, notifications, verified delivery, live stock feeds or personal data collection.

## Submission

Public repository: https://github.com/sudhanshuxmaurya119-eng/blanket-run. YouTube demo is pending. This README does not claim submission, real-world impact or cloud deployment. Demo and writeup drafts are in `docs/`. Student verification is completed separately on AWS Builder Center.

AI tool used: OpenAI Codex for implementation, interface design, documentation and checks. Dependencies: AWS SDK for JavaScript v3 (Apache-2.0). DynamoDB Local is downloaded separately from AWS and is subject to AWS's terms; it is not redistributed in this repository. UI uses system fonts and original CSS; no external image assets.

References: [Event rules](https://www.wemakedevs.org/aws/winter/rules), [DynamoDB Local setup](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html), [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html).
