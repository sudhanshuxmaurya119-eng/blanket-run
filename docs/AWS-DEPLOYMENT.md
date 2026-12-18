# AWS deployment — live in Mumbai

Live demo: https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/

The `blanket-run` CloudFormation stack is deployed in ap-south-1. The AWS project is on the Free plan with initial $100 credits; no plan upgrade was performed. The organizer's separate $100 credit request is submitted, not redeemed.

## Architecture

| Service | Responsibility |
| --- | --- |
| API Gateway HTTP API | Public demo interface and routes; throttle 2 requests/second, burst 4 |
| Lambda, Node.js 22 | Serve the app, calculate routes, validate reports and run transactions |
| DynamoDB | Inventory, shelter demand, per-stop pickups, dispatch deduplication and report history |
| EventBridge | Hourly synthetic-feed heartbeat for the six marked fictional fixtures |
| CloudWatch Logs | Application diagnostics with seven-day retention |
| IAM | Data access scoped to the inventory table; service permissions for invocation |
| S3 | Private deployment artifacts; all four bucket public-access blocks enabled |

The new project has a Lambda concurrency quota of 10. The template omits reserved concurrency because reserving two would conflict with the required unreserved pool on that quota. API throttling remains enabled. These throughput controls are not a spending cap.

## Verification

See `docs/CLOUD-EVIDENCE.json` and `docs/VALIDATION.md`. The smoke check used the real HTTPS endpoint and restored all stock/need quantities after cancelling its own fictional pickups. A direct invocation of the scheduled-feed handler refreshed six fixture timestamps without changing inventory. The rule is configured hourly; an actual timed invocation is not yet claimed.

The public site supports read-only exploration and planning. The coordinator key is stored locally in ignored `.local/cloud-dispatch-token.txt`. Enter it using Coordinator access in the app to reserve or update demo data. Never place the key in a public README, writeup, screenshot or video. The frontend holds it only in current-page memory. This shared key is not a production identity system.

## Rebuild and update

Use the named CLI profile `blanket-run` and selected Region ap-south-1. Credentials come from browser-based AWS CLI login; no access keys are in this repository.

1. `npm ci` and `npm test` with the local database running.
2. Validate `template.yaml` with cfn-lint or SAM.
3. `python scripts/package-lambda.py` builds an allowlisted archive under ignored `artifacts/`. It includes root JavaScript modules, public assets and dependencies; no local database, credentials, Git metadata or test datasets.
4. Write a package-template copy under artifacts with `CodeUri: blanket-run-lambda.zip`, then use `aws cloudformation package` to upload it to the private deployment bucket.
5. Use CloudFormation update-stack with the packaged template, CAPABILITY_IAM and CAPABILITY_AUTO_EXPAND, keeping DispatchToken's previous value. Wait for UPDATE_COMPLETE.
6. Run `node scripts/cloud-smoke.mjs <DemoUrl>` and inspect the browser. Do not mark a deployment verified merely because the stack completed.

The first seed is a direct IAM-authorized Lambda invocation with `{"action":"seed-demo"}`. HTTP callers cannot trigger seeding. Existing records are preserved. Report updates and scheduled synthetic timestamps preserve inventory quantities.

## Demo feed and limits

All entities are fictional. The EventBridge worker only updates records with `demoSeed=true`, using known fixture IDs. It simulates feed freshness; it does not assert real stock was checked. Non-fixture records are untouched. Planner exclusions for old timestamps remain tested. A real pilot needs authenticated roles, partner-verified intake, observed travel times and a real source feed.

The table uses Retain on stack deletion. Cleanup therefore includes the retained table and private artifact bucket separately, after preserving any desired evidence. The project is intentionally kept running for the hackathon and demo; deleting it now would break the submission link.
