# Blanket Run — One trip. More warmth.

A Winter Hacks project started December 19, 2026. Blanket Run helps a winter donation coordinator turn available essentials into a feasible volunteer run: **carrying capacity + time budget + fresh shelter reports → an explained allocation → atomic reservations → per-stop delivery tracking**.

[Public source](https://github.com/sudhanshuxmaurya119-eng/blanket-run) · [Demo script](docs/DEMO-SCRIPT.md) · [Validation](docs/VALIDATION.md) · [AWS deployment draft](docs/AWS-DEPLOYMENT.md)

## The problem and the working feature

A collection drive has blankets, several shelters still need them, and a volunteer can carry only so much. A list of stock does not say which run is useful. Two volunteers can also promise the same bundle.

The dispatch desk searches a small network for one collection point and multiple shelter stops. It allocates carrying capacity to coordinator priorities, fits an estimated travel-time budget and excludes reports older than four hours. Each recommendation shows the quantities, route order, report timestamps and allocation rules. A volunteer can reserve the entire run; collection stock, all shelter allocations and all pickup records commit together in DynamoDB. If stock changes, the whole reservation fails. Retrying the same request cannot create duplicate pickups.

The pickup board tracks each stop separately and filters active pickups from history. Cancellation restores stock and demand; delivery closes the stop. Coordinators can update a shelter's outstanding need or unreserved collection stock. Each update preserves held reservations, rejects outdated count/timestamp snapshots, and writes an audit entry in the same transaction. A report change invalidates the displayed plan so the volunteer can replan. A manual single-pickup workflow is also available.

## Run on Windows

Requires Node.js 22+, Java 17+ and internet for the first installation. No AWS account or payment is needed for the local demo.

```powershell
npm ci
powershell -ExecutionPolicy Bypass -File scripts/start-dynamodb.ps1
```

Leave that database terminal running. In another terminal:

```powershell
npm run seed
npm start
```

Open http://127.0.0.1:3000. Seeding adds missing fictional records and preserves existing quantities. For an older local database, or reports that have aged out, explicitly reconfirm the six fictional reports:

```powershell
node scripts/confirm-demo-reports.mjs
```

That command changes only demo location/report metadata; it does not restore stock. Stop the app and database with Ctrl+C in their terminals. Local data persists in ignored `.local/dynamodb`.

```powershell
npm test
```

Eight checks cover capacity allocation, stale reports, infeasible routes, competing claims, multi-stop transactions, repeated requests, changed recommendations, delivery/cancellation, the Lambda adapter cloud write authentication, and safe coordinator report updates. Database tests require a running DynamoDB Local instance and seeded table. Multi-stop tests use a separate disposable table; reservation tests remove only their own records.

## Where AWS fits

**Running and tested:** official AWS DynamoDB Local, accessed with AWS SDK for JavaScript v3. Transactions drive the primary workflow; there is no in-memory fallback. The Node server is bound to loopback.

**Prepared, not deployed:** a SAM template for API Gateway HTTP API → Lambda → DynamoDB, with CloudWatch logs and table-scoped IAM permissions. The same router serves the local app and Lambda. Cloud mutations require a coordinator access key; public read access is intended only for fictional demo data. See [deployment instructions and limits](docs/AWS-DEPLOYMENT.md).

Student status is confirmed on the owner's college-linked Builder Center account. The $100 Winter Hacks credit request has been submitted; a credit code and AWS cloud account setup are still pending. No application cloud deployment, endpoint or cloud validation is claimed. A sandbox was requested under an earlier Builder account; the current verified account lists no requested workshop environments. No sandbox deployment is claimed. The template passed cfn-lint static validation; deployment still needs an account or suitable workshop sandbox and a deployed smoke test.

## Allocation rules and limits

- Exhaustively examines subsets and route orders for at most six matching shelters and one collection point per run.
- Maximizes allocated items weighted by coordinator priority: Urgent ×3, High ×2, other ×1. Equal scores prefer lower estimated time, then more items. This score is **not people helped** or a health assessment.
- Uses straight-line distance at 15 km/h plus five minutes per stop. Time starts at collection and excludes arrival there and a return trip. This is **not live road navigation**; opening hours, traffic and conditions must be checked separately.
- Reports must have a timestamp no more than four hours old and valid coordinates. Missing information is excluded, not invented. The coordinator desk accepts fictional report updates and records an audit entry. It does not independently verify real stock.
- The original manual reservation workflow does not use the planner's report-freshness filter.
- All entities, quantities and coordinates are fictional. There are no live shelter integrations, weather feeds, messages, verified deliveries or measured community outcomes.
- Local access is shared. The optional cloud key is demo access control, not individual volunteer authentication. A real pilot needs partner validation, authenticated roles and report/stock intake.
- A reservation holds stock until delivery or cancellation; there is no expiry worker.

## Submission status

Public source is published. YouTube demo and hackathon submission are pending. Student verification was confirmed on the correct college-linked Builder Center account. The earlier attempt-limit error concerned a different account. The organizer's $100 credit request is submitted; credits are not yet received or redeemed.

AI tool used: OpenAI Codex for implementation, original CSS design, documentation and verification. AWS SDK for JavaScript v3 is Apache-2.0. DynamoDB Local is separately downloaded from AWS, subject to AWS terms, and is not redistributed. System fonts; no external images. Project code is MIT licensed.

References: [event rules](https://www.wemakedevs.org/aws/winter/rules), [DynamoDB Local](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html), [transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html).
