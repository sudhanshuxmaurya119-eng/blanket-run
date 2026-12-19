# Blanket Run 2.0 — One trip. More warmth.

Winter collection drives face a coordination problem: stock exists in several places, shelters have different gaps, and volunteers have limited time and carrying capacity. A stock list cannot choose a useful trip, and overlapping promises can allocate the same blanket twice.

Blanket Run connects the decision to a recorded handoff. Coordinators inspect stock and fresh shelter demand on a searchable map, compare urgency-weighted route alternatives, and reserve a run in one DynamoDB transaction. Capacity, maximum stops and estimated travel time constrain the recommendation. Changed stock or reports cause the whole allocation to fail safely; stable request IDs prevent duplicate bookings.

Cognito identities connect the physical workflow to application permissions. A coordinator assigns a registered volunteer, who accepts, confirms pickup and reports a handoff. The destination shelter then confirms receipt. Reporting arrival alone does not count as delivered. Conditional transitions and audit events keep stock, held allocations and receipt history consistent. Inventory intake and demand reports use the same transactional, retry-safe approach.

The eight-view interface includes responsive navigation, light/dark themes, interactive charts, inventory history, assignment progress and downloadable impact reports. Server-derived analytics identify urgent gaps and item-matched surplus/shortfall. Accounted stock, recorded completion and estimated travel are explicitly distinguished. Demand forecasting stays unavailable without sufficient independently observed history.

The deployed AWS architecture preserves API Gateway, Lambda, DynamoDB, EventBridge and CloudWatch, adding Cognito role verification. The hourly feed refreshes only six fictional fixture timestamps; it does not invent donations or verify real conditions. Ten local tests cover planning, concurrent claims, deduplication, reports, roles and receipt conservation. A separate real AWS integration check used Cognito volunteer/shelter tokens to complete the lifecycle and reject unauthorized mutations; exact synthetic users and data were removed afterward.

All entities, coordinates and counts are fictional. Routes are straight-line estimates, not road navigation, and item totals are not measured beneficiary impact. A real pilot needs partner validation, privacy safeguards, observed delivery data and stronger operational monitoring. The planner is intentionally bounded to a small network; current aggregate scans are suitable for the demo rather than production scale.

Built during Winter Hacks starting December 19, 2026. OpenAI Codex assisted with code, design, documentation and verification. [Live application](https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/) · [Public source](https://github.com/sudhanshuxmaurya119-eng/blanket-run). Video upload and final submission remain pending.
