# AWS deployment — live in Mumbai

Live demo: https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/

The `blanket-run` CloudFormation stack is deployed in ap-south-1. The AWS project is on the Free plan with initial $100 credits; no plan upgrade was performed. The organizer's separate $100 credit request is submitted, not redeemed.

## Architecture

| Service | Responsibility |
| --- | --- |
| API Gateway HTTP API | Public demo interface and routes; throttle 10 requests/second, burst 30 to support module loading |
| Lambda, Node.js 22 | Serve the app, calculate routes, validate reports and run transactions |
| DynamoDB | Inventory, shelter demand, assignment timelines, volunteers, intake movements, dispatch deduplication and report history |
| Cognito Lite | Individual accounts and verified access tokens; administrator-managed coordinator/shelter groups |
| EventBridge | Hourly synthetic-feed heartbeat for the six marked fictional fixtures |
| CloudWatch Logs | Application diagnostics with seven-day retention |
| IAM | Data access scoped to the inventory table; service permissions for invocation |
| S3 | Private deployment artifacts; all four bucket public-access blocks enabled |

The new project has a Lambda concurrency quota of 10. The template omits reserved concurrency because reserving two would conflict with the required unreserved pool on that quota. API throttling remains enabled. These throughput controls are not a spending cap.

## Verification

See `docs/CLOUD-EVIDENCE.json` and `docs/VALIDATION.md`. The smoke check used the real HTTPS endpoint and restored all stock/need quantities after cancelling its own fictional pickups. A direct invocation of the scheduled-feed handler refreshed six fixture timestamps without changing inventory. The rule is configured hourly; an actual timed invocation is not yet claimed.

The public site supports read-only exploration and planning. The coordinator key is stored locally in ignored `.local/cloud-dispatch-token.txt`. Enter it through Sign in / access → Coordinator access key to manage demo data. Never place it in a public document, screenshot or video. It remains shared demo access; Cognito supplies individual roles. Tokens and the key stay in current-tab memory.

## Individual roles

The stack outputs `UserPoolId` and `UserClientId`. These are public configuration identifiers, not secrets. The SPA uses Cognito signup/email confirmation and USER_PASSWORD_AUTH; Lambda verifies access tokens against that pool/client. New users receive volunteer permissions. A volunteer saves a public alias and carrying capacity before a coordinator assigns a run.

Use the Cognito console to assign an existing, confirmed user's group after validating their role. `Coordinators` grants coordinator actions; `Shelter_shelter-night`, `Shelter_shelter-family`, and `Shelter_shelter-outreach` restrict shelter actions to that fixture ID. Clients cannot self-assign groups or choose a role in request bodies. Human users enter their own passwords. No real participant account was provisioned by QA.

`scripts/cloud-role-smoke.mjs` creates synthetic `example.invalid` accounts with messages suppressed, tests real token verification and role-scoped operations, then deletes its exact users/group/rows. Test credentials are generated in memory and never logged. Run only with the authorized named profile; it requires administrator test access beyond the Lambda runtime role.

## Rebuild and update

Use the named CLI profile `blanket-run` and selected Region ap-south-1. Credentials come from browser-based AWS CLI login; no access keys are in this repository.

1. `npm ci`, `npm run build` and `npm test` with the local database running.
2. Validate `template.yaml` with cfn-lint or SAM.
3. `python scripts/package-lambda.py` builds an allowlisted archive under ignored `artifacts/`. It includes root JavaScript modules, public assets and dependencies; no local database, credentials, Git metadata or test datasets.
4. Write a package-template copy under artifacts with `CodeUri: blanket-run-lambda.zip`, then use `aws cloudformation package` to upload it to the private deployment bucket.
5. Use CloudFormation update-stack with the packaged template, CAPABILITY_IAM and CAPABILITY_AUTO_EXPAND, keeping DispatchToken's previous value. Wait for UPDATE_COMPLETE.
6. Run `node scripts/cloud-smoke.mjs <DemoUrl>`, `node scripts/cloud-role-smoke.mjs <DemoUrl>` and inspect the browser. Do not mark a deployment verified merely because the stack completed.

The first seed is a direct IAM-authorized Lambda invocation with `{"action":"seed-demo"}`. HTTP callers cannot trigger seeding. Existing records are preserved. Report updates and scheduled synthetic timestamps preserve inventory quantities.

## Demo feed and limits

All entities are fictional. The EventBridge worker only updates records with `demoSeed=true`, using known fixture IDs. It simulates feed freshness; it does not assert real stock was checked. Non-fixture records are untouched. Planner exclusions for old timestamps remain tested. A real pilot needs validated role assignments, partner-verified intake, observed travel times and a real source feed.

The table uses Retain on stack deletion. Cleanup therefore includes the retained table and private artifact bucket separately, after preserving any desired evidence. The project is intentionally kept running for the hackathon and demo; deleting it now would break the submission link.
