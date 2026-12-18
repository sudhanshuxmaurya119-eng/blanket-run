# Validation — December 19, 2026

## Current checks

`npm test`: **7 passed, 0 failed**, against the actual official DynamoDB Local runtime where applicable.

- Planner: carrying capacity, urgency-weighted distribution across stops, exclusion of stale/missing reports, missing coordinates, incompatible items and infeasible time budgets.
- Existing reservation integration: two concurrent 7-item claims against 10 stock yield one success; cancellation, delivery and repeated transitions conserve quantities.
- Multi-stop integration: allocation to two shelters commits together; identical request retry does not reserve twice; changed recommendations and reused request IDs with different payloads are rejected; cancelling stops restores their quantities. Uses an isolated disposable table.
- Lambda adapter: serves the same interface; cloud mutations reject missing/wrong keys before database access, malformed authenticated requests and foreign origins.

`cfn-lint template.yaml --regions ap-south-1`: passed static validation. At the initial validation stage, cloud behavior was not verified; the live deployment checks below supersede that status.

`npm pack --dry-run --json`: confirmed local database binaries/data, Git files and local configuration are excluded from the package.

## Browser evidence

The dispatch desk recommended 40 blankets across two shelters, estimated at 23 minutes over a 3.11 km straight-line route. Allocation: 25 urgent-demand blankets and 15 high-priority-demand blankets.

Starting local totals: stock 85, unfilled need 70, reserved 0, delivered 10 (earlier fictional QA).

- Reserve whole run → stock 45, unfilled need 30, reserved 40, delivered 10. Two pickup records appear.
- Cancel 25-item stop → stock 70, need 55, reserved 15.
- Cancel remaining 15-item stop → stock 85, need 70, reserved 0.

No real deliveries occurred. The local database retains cancelled QA pickups and an earlier fictional delivered record. Screens were inspected at a narrow responsive width; dedicated device/browser compatibility testing is not complete.

Public repository is published. Student verification is unconfirmed after a SheerID limit error. At that stage YouTube recording, cloud deployment and submission were pending; see the later cloud deployment section.

## Coordinator and dashboard upgrade

Eight automated checks now pass. Added integration coverage for stale coordinator forms, preservation of reserved quantities, and retry-safe report history. The coordinator update and audit entry are written atomically.

Browser verification: changed the fictional urgent shelter outstanding need from 25 to 30. The total unallocated count changed from 70 to 75; report history showed 25 → 30 under alias Desk QA. The current plan was invalidated. Regenerating a 40-item route allocated 30 urgent blankets and 10 high-priority blankets, replacing the earlier 25/15 allocation. The travel estimate remained 23 minutes. No real report or delivery is represented.

Student verification is now confirmed on the correct college-linked AWS Builder Center account. The earlier SheerID error belonged to another account. The $100 organizer credit request was submitted successfully and the page displayed Your response is in. Credit delivery/redemption and application cloud deployment remain pending.

## Live AWS deployment — December 19

The application is now deployed on API Gateway, Lambda and DynamoDB in ap-south-1. The CloudFormation stack completed successfully. CloudWatch logs have seven-day retention; the private deployment bucket blocks public access.

Live endpoint: https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/

Real HTTPS smoke checks passed: unauthenticated mutation 401; 40 items reserved across two shelters; identical request retry returned the same dispatch; no duplicate pickups; all quantities restored after cancelling the QA pickups. Sanitized evidence is committed in CLOUD-EVIDENCE.json; credentials and the coordinator key remain ignored.

EventBridge's hourly synthetic-feed rule is configured. The handler was directly invoked for verification and refreshed the six marked fixtures without changing counts. Actual timed invocation is not yet claimed. This feed is explicitly fictional, not independent stock confirmation.

The owner now has an active Free-plan AWS project with $100 initial credits. Student verification is confirmed. The organizer credit request is submitted but separate credit delivery/redemption remains pending. YouTube recording and final hackathon submission are still pending.

Browser verification of the final HTTPS app confirmed AWS cloud inventory connected, the public-preview access notice, six fresh fictional reports, and a 40-item, two-stop route (35 urgent / 5 high-priority items). Desktop layout was visually inspected. The live app is left running for the hackathon; coordinator write access remains protected.

