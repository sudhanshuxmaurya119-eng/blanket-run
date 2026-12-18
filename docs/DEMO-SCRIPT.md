# Demo recording plan — target 2:50, strictly under 3 minutes

Show the actual app, DynamoDB runtime and test output. Keep identity details, access keys and reward codes out of the recording. All demo entities and activity are fictional.

**0:00–0:20 — A specific volunteer decision.** “A winter donation drive has blankets, several shelters need them, and a volunteer has limited carrying capacity. Blanket Run turns fresh reports into a feasible dispatch and prevents overlapping claims.” Show the compact network-readiness dashboard and totals.

**0:20–0:50 — Plan with constraints.** Set Blankets, capacity 40, time 60. Generate the route. Show two shelter allocations and the disclosed travel estimate. Explain that urgent demand receives more weight; item counts are not a measure of people helped.

**0:50–1:20 — Demand changes.** At Coordinator, change an urgent shelter's outstanding need and confirm using a demo alias. Show history and the invalidated old plan. Generate again and show the allocation adapt. Do not describe a fictional report as a real stock check.

**1:20–1:50 — Hold and close the run.** Reserve the entire run. Show active pickups and inventory totals. Cancel one stop; show only that quantity restored. Mark the remaining stop delivered. Explain that a demand report cannot erase reserved items without cancelling the affected pickup.

**1:50–2:30 — AWS and failure behavior.** Show the live AWS endpoint, the Lambda/DynamoDB console, `dispatch.mjs` and `reports.mjs`. “These execute actual DynamoDB transactions, not an in-memory mock. All shelter allocations and stock commit together. A changed plan is rejected; retrying one request cannot create another booking.” Run `npm test` and show eight checks passing, including concurrent claims and report preservation.

**2:30–2:50 — Deployment truth and next step.** Show the SAM architecture: API Gateway → Lambda → DynamoDB, with CloudWatch and scoped IAM. If still local, say so clearly. The app is deployed in Mumbai. Show the live cloud smoke-test output and explain EventBridge's hourly fictional-feed refresh. End on the app: “Our next step is partner-verified reports and individual volunteer access before a real pilot.”

Before recording, ensure reports are fresh through the coordinator desk. The local QA database retains labelled fictional history. Upload the finished recording to YouTube as public or unlisted; check signed-out access and duration before submission.
