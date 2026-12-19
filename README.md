# Blanket Run 2.0 — One trip. More warmth.

A Winter Hacks humanitarian logistics demo: **fresh shelter reports + available stock + volunteer constraints → explained route alternatives → atomic allocation → recorded receipt**.

[Live AWS app](https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/) · [Source](https://github.com/sudhanshuxmaurya119-eng/blanket-run) · [Demo script](docs/DEMO-SCRIPT.md) · [Validation](docs/VALIDATION.md) · [Delivery and limitations](docs/2.0-DELIVERY.md) · [AWS setup](docs/AWS-DEPLOYMENT.md)

All locations, stock, shelter requirements and activity are **fictional demo records**. Item totals and receipt events are not measured beneficiary impact.

The interface uses a shared cream/navy design system, compact operational metrics, readable ledgers and grouped navigation. [Design audit and validation](docs/DESIGN-AUDIT.md).

## What works

- Eight responsive views with navy/ice/orange styling, light/dark mode, live data refresh and accessible chart selection.
- Leaflet network with collection/shelter markers, search, item/type filters, location briefs, selected-location highlighting, zoom/reset and straight-line route overlays.
- Urgency-weighted dispatch with carrying capacity, time budget, maximum stops, ranked alternatives, coverage and capacity utilization. Registered assignment checks the volunteer's declared carrying capacity.
- DynamoDB transactions prevent overlapping stock claims. Stable request IDs make intake, reports and reservations retry-safe.
- Inventory intake, low-stock labels, collection tables and movement history. Report updates preserve existing reservations and reject stale forms.
- Cognito volunteer accounts; administrator-managed coordinator and shelter groups. Owned lifecycle: reserve → accept → pickup → report handoff → destination receipt. Cancellation/confirmed return restores stock and demand. Legacy coordinator delivery override remains available and audited.
- Server-derived dashboard and analytics: accounted stock, availability, held stock, recorded delivery, pending assignments, shelter gaps, volunteer activity, surplus/shortfall and item-matched coverage. JSON impact report export includes methodology. Forecasts remain unavailable without independent history.

## Run locally on Windows

Node.js 22+, Java 17+, internet for installation. Local development needs no AWS account.

```powershell
npm ci
powershell -ExecutionPolicy Bypass -File scripts/start-dynamodb.ps1
```

Keep the database terminal open. In another terminal:

```powershell
npm run seed
npm start
```

Open http://127.0.0.1:3000. Local development uses a clearly labelled coordinator context. Seeding adds missing fictional fixtures and preserves quantities. Reconfirm old fixture timestamps with `node scripts/confirm-demo-reports.mjs`; this does not reset stock.

```powershell
npm run build
npm test
```

Build validates JavaScript, UTF-8, HTML IDs and local assets. Ten tests cover planner constraints, transactional concurrency/deduplication, safe report updates, ownership/roles and receipt-based stock conservation. Database tests require DynamoDB Local and a seeded table. Tests use disposable fixtures/tables and clean up their own records.

## AWS architecture

```mermaid
flowchart LR
  Browser -->|HTTPS| API[API Gateway HTTP API]
  API --> App[Lambda: UI / API / planner]
  App --> DB[(DynamoDB ledger)]
  Browser -->|Individual sign in| Cognito[Amazon Cognito]
  Cognito -. verified access token .-> App
  Timer[EventBridge hourly demo heartbeat] --> App
  App --> Logs[CloudWatch: 7 day logs]
```

Deployed in Mumbai, ap-south-1, using the existing `blanket-run` SAM stack. The Lambda role is scoped to its inventory table; deployment artifacts stay in a private S3 bucket. No AWS credential or coordinator secret is included in frontend code or Git.

Public preview and planning require no login. **Workspace access** supports individual Cognito accounts or the existing coordinator demo key. Tokens and the key stay in current-tab memory. New signups have volunteer access; admins grant shelter/coordinator groups. See the deployment guide for role setup. Real Cognito role/lifecycle API checks passed using synthetic accounts that were subsequently removed. Real email signup delivery has not been verified.

EventBridge refreshes timestamps only for the six marked fictional fixtures. It never changes quantities or verifies real conditions. DynamoDB Local uses the same router, planner and transactional operations. There is no in-memory fallback.

## Rules and practical limits

The planner searches at most six matching shelters and one source per run. It maximizes urgency-weighted item counts (Urgent ×3, High ×2, Normal ×1), then prefers lower estimated time. Reports older than four hours or missing coordinates are excluded. Routes use straight-line distance at 15 km/h plus five minutes per stop, starting at collection. They exclude travel to collection and the return trip. Opening hours, roads, traffic and conditions need independent checks.

Accounted stock means available + held + marked delivered; it is not a historical collection counter. Manual pickups retain the original behavior and do not apply the planner freshness filter. The small demo scans the table for aggregates; production scale needs indexed queries, pagination, operational monitoring and partner privacy safeguards. There is no automatic reservation expiry or push synchronization. Sessions require signing in again after expiry; password recovery UI is not implemented.

No real NGO partnerships, verified deliveries, observed travel, weather intelligence or beneficiary outcomes are claimed. A pilot needs validated partners and measured outcomes. The app is deployed; demo video upload and final hackathon submission remain pending.

## Attribution

Project code: MIT. AWS SDK for JavaScript v3: Apache-2.0. `aws-jwt-verify`: Apache-2.0. Leaflet: BSD-2-Clause, licence included in `public/vendor/LICENSE`. Map data/tiles: © OpenStreetMap contributors, attribution retained. System fonts; no external hero images. DynamoDB Local is downloaded separately from AWS and is not redistributed. OpenAI Codex assisted with implementation, design, documentation and verification. Started December 19, 2026 during Winter Hacks.

[Event rules](https://www.wemakedevs.org/aws/winter/rules) · [DynamoDB transactions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transactions.html) · [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/)
