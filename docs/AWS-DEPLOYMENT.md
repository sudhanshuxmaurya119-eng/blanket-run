# AWS deployment draft — not deployed

Builder Center and an AWS cloud account are separate. The project owner has a college-linked, student-verified Builder Center account. The organizer's $100 AWS-credit request was submitted and the page confirmed receipt; the credit code has not yet been received or redeemed. An AWS cloud account with billing setup is still needed. No application cloud resources have been deployed, no credentials are embedded, and the running demo uses DynamoDB Local. A free AWS Step Functions workshop sandbox was requested under an earlier Builder account. After the owner switched to the verified college account, Your workshops displayed zero environments. No workshop environment has been used to run the app.

## Service responsibilities

| Service | Job |
| --- | --- |
| API Gateway HTTP API | Serve browser requests to the Lambda adapter; route throttle 2 requests/second, burst 4 |
| Lambda (Node.js 22) | Serve the interface, search feasible allocations, validate requests and execute transactions; reserved concurrency 2 |
| DynamoDB | Preserve collection stock, shelter need, per-stop pickups and retry-safe dispatch records |
| CloudWatch Logs | Runtime diagnostics; seven-day retention; request bodies and coordinator keys are not logged by application code |
| IAM | Scope the function's data permissions to the single inventory table |

`template.yaml` is a SAM/CloudFormation definition, statically validated with cfn-lint for ap-south-1. It has not been deployment-tested. Throttles and concurrency reduce throughput; they are not a spending cap. Review current pricing and account budgets before deployment. The table has a Retain deletion policy; deleting the stack will leave the table until it is separately removed.

## Deployment when a cloud account or workshop sandbox is available

1. Use official AWS CLI and SAM CLI installations and sign in to the intended account. Check the account/region before creating resources.
2. Run `sam validate --lint` and `sam build` from the project directory. `.npmignore` excludes local DynamoDB binaries/data, test records, Git metadata and local configuration from the Node package. Verify build contents before deployment.
3. Run `sam deploy --guided`, choose ap-south-1, and provide a randomly generated coordinator access key of at least 32 characters for `DispatchToken`. Do not save the parameter into Git, screen recordings or shared command logs. `samconfig.toml` is ignored.
4. From the Lambda console, invoke the output function with the test event `{"action":"seed-demo"}`. Direct invocation uses your IAM permissions. HTTP callers cannot invoke this seed action. Existing records are preserved.
5. Open `DemoUrl`. Read-only fictional state is public. Mutations require the coordinator key entered in the interface; it is sent in the Authorization header and held only in the current page's memory. This shared-key demo is not a production volunteer identity system.
6. Verify route planning and an entire dispatch on the deployed endpoint, then inspect DynamoDB records and CloudWatch. Only after that should the README and video claim cloud deployment.

Reports older than four hours are excluded by the planner. In a fresh cloud demo, seed shortly before recording. Re-running the seed will not overwrite or reconfirm existing reports. The coordinator desk can now reconfirm fictional counts and demand with transaction-backed report history. Independent partner verification, individual role-based authentication, real report intake and partner onboarding still need work before an actual shelter pilot.

## Local workflow remains available

Run DynamoDB Local, `npm run seed`, and `npm start`. If the local fictional reports are missing metadata or older than four hours, explicitly run `node scripts/confirm-demo-reports.mjs`. This reconfirms the six fictional reports without changing stock or demand. It refuses cloud mode. Never describe that command as confirmation of real inventory.

References: [SAM HTTP API](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-property-function-httpapi.html), [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html).
