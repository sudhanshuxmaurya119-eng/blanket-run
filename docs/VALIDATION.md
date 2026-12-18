# Validation — December 19, 2026

## Current checks

`npm test`: **7 passed, 0 failed**, against the actual official DynamoDB Local runtime where applicable.

- Planner: carrying capacity, urgency-weighted distribution across stops, exclusion of stale/missing reports, missing coordinates, incompatible items and infeasible time budgets.
- Existing reservation integration: two concurrent 7-item claims against 10 stock yield one success; cancellation, delivery and repeated transitions conserve quantities.
- Multi-stop integration: allocation to two shelters commits together; identical request retry does not reserve twice; changed recommendations and reused request IDs with different payloads are rejected; cancelling stops restores their quantities. Uses an isolated disposable table.
- Lambda adapter: serves the same interface; cloud mutations reject missing/wrong keys before database access, malformed authenticated requests and foreign origins.

`cfn-lint template.yaml --regions ap-south-1`: passed static validation. AWS deployment and real cloud behavior are **not verified**.

`npm pack --dry-run --json`: confirmed local database binaries/data, Git files and local configuration are excluded from the package.

## Browser evidence

The dispatch desk recommended 40 blankets across two shelters, estimated at 23 minutes over a 3.11 km straight-line route. Allocation: 25 urgent-demand blankets and 15 high-priority-demand blankets.

Starting local totals: stock 85, unfilled need 70, reserved 0, delivered 10 (earlier fictional QA).

- Reserve whole run → stock 45, unfilled need 30, reserved 40, delivered 10. Two pickup records appear.
- Cancel 25-item stop → stock 70, need 55, reserved 15.
- Cancel remaining 15-item stop → stock 85, need 70, reserved 0.

No real deliveries occurred. The local database retains cancelled QA pickups and an earlier fictional delivered record. Screens were inspected at a narrow responsive width; dedicated device/browser compatibility testing is not complete.

Public repository is published. Student verification is unconfirmed after a SheerID limit error. YouTube recording, cloud deployment and final hackathon submission remain pending.

## Coordinator and dashboard upgrade

Eight automated checks now pass. Added integration coverage for stale coordinator forms, preservation of reserved quantities, and retry-safe report history. The coordinator update and audit entry are written atomically.

Browser verification: changed the fictional urgent shelter outstanding need from 25 to 30. The total unallocated count changed from 70 to 75; report history showed 25 → 30 under alias Desk QA. The current plan was invalidated. Regenerating a 40-item route allocated 30 urgent blankets and 10 high-priority blankets, replacing the earlier 25/15 allocation. The travel estimate remained 23 minutes. No real report or delivery is represented.

Student verification is now confirmed on the correct college-linked AWS Builder Center account. The earlier SheerID error belonged to another account. The $100 organizer credit request was submitted successfully and the page displayed Your response is in. Credit delivery/redemption and application cloud deployment remain pending.
