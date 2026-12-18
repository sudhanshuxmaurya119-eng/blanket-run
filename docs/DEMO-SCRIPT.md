# Demo recording plan — target 2:45, under 3 minutes

Use the actual running app and outputs. All entities are fictional. Never show cloud access keys, email or identity documents.

**0:00–0:20 — The decision.** Show the dispatch desk. “A winter drive has blankets, two shelters need them, and I can carry forty items. A stock list doesn't tell me which run I can make. Blanket Run matches my capacity and time to fresh shelter demand.”

**0:20–0:55 — Plan a run.** Set Blankets, capacity 40, time 60. Generate the plan. Show allocation to two shelters, estimated route order and confirmed timestamps. Explain priority-weighted allocation and the estimates: straight-line travel, no live traffic. Change capacity to 10 to show the plan adapt, then return to 40. Report quantities depend on current demo stock.

**0:55–1:25 — Hold the whole run.** Enter an alias and reserve. Show stock and demand drop together, and two pickups appear. Cancel one stop to show exactly its quantity restored. Mark the other delivered and show its status/counters. Do not describe a simulated status change as a real delivery.

**1:25–2:10 — Show AWS doing the work.** Show the Java DynamoDB Local terminal, `dispatch.mjs` and `TransactWriteCommand`. “This is the actual AWS DynamoDB Local runtime, not an in-memory mock. Collection stock, every shelter allocation and every pickup commit together.” Run `npm test`; show the multi-stop retry test and competing-claim test passing.

**2:10–2:30 — Show the honest cloud path.** Briefly show `template.yaml`: API Gateway, Lambda, DynamoDB, CloudWatch and scoped IAM. Say “Cloud deployment is prepared and statically validated, but this demonstration runs locally. I currently have Builder Center only.” Do not imply the template is a deployed service.

**2:30–2:45 — End with a clear limit and next step.** “We have a working dispatch flow with explicit allocation rules and transactional stock protection. The next step toward a volunteer pilot is partner-verified reports and individual access control.”

Before recording: start the database/app, seed if needed, and explicitly reconfirm fictional report timestamps using `node scripts/confirm-demo-reports.mjs`. Existing QA pickups are labelled with test aliases. No real partner, delivery or measured impact is claimed.

Upload the recording to YouTube as public or unlisted and test signed-out access. Keep the final runtime strictly under three minutes.
