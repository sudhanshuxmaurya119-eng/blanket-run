# Blanket Run 2.0 — recording plan, target 2:50

Use the deployed app and fictional data. Keep keys, passwords, email addresses and reward codes out of recordings. Check the event's current video limit before upload.

Before recording: confirm fixture freshness, create/confirm a volunteer account, save a fictional alias/capacity, and have the administrator assign the appropriate shelter role to a separate account. Pre-sign-in separate tabs for coordinator, volunteer and destination shelter; keep access dialogs closed. Use a 10-item, one-stop run so the handoff chain fits the time limit. Do not expose the AWS account console or personal identifiers unnecessarily.

| Time | Show | Explain |
| --- | --- | --- |
| 0:00–0:20 | Dashboard KPIs, inventory and urgent demand | A donation pile needs a feasible allocation; all displayed data is fictional. Accounted stock is not measured human impact. |
| 0:20–0:40 | Map search, shelter marker and collection brief | Stock, demand and timestamps are in one shared network view. |
| 0:40–1:10 | Capacity 10, time 60, max stops 1; compare alternatives | Priority-weighted allocation respects declared constraints; distance/time are straight-line estimates. Show coverage and utilization. |
| 1:10–1:30 | Assign the registered volunteer and reserve | Actual DynamoDB transaction holds stock and shelter allocation together; retries cannot double-book. |
| 1:30–2:05 | Volunteer accepts and confirms pickup; reports handoff | Each action checks identity and ownership. Reporting a handoff leaves items held. |
| 2:05–2:20 | Destination shelter confirms received | Only the destination role or coordinator can close receipt; delivered totals now change. |
| 2:20–2:40 | Updated inventory, analytics, activity and export | The audit trail and quantities reconcile. Highlight surplus/shortfall and honest forecast readiness. |
| 2:40–2:50 | Architecture and passing checks | API Gateway → Lambda → DynamoDB, Cognito roles, EventBridge fictional heartbeat, CloudWatch. Ten local tests and real cloud role/lifecycle checks passed. |

If only coordinator access is ready, demonstrate the coordinator confirmation path and explicitly call it a coordinator override. Do not impersonate separate volunteer/shelter users. Real Cognito role tests are documented separately; a configured login form alone is not evidence of real participant onboarding.

Finish: “Next we need partner-verified reports and observed delivery outcomes for a real pilot.” Upload the finished video as public/unlisted, verify signed-out viewing and duration, then complete the hackathon submission with the live URL and public source. Those publishing steps are still pending.
