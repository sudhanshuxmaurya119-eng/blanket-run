# Validation — Blanket Run 2.0

December 19, 2026. [Detailed phase delivery and boundaries](2.0-DELIVERY.md).

| Check | Result |
| --- | --- |
| `npm run build` | Passed: syntax, UTF-8, unique IDs, referenced local assets |
| `npm test` | 10 passed, 0 failed, including eight preserved baseline tests |
| `npm audit` | No known vulnerabilities at implementation time |
| `cfn-lint template.yaml --regions ap-south-1` | Passed |
| CloudFormation update | Completed with Cognito and existing API/Lambda/table preserved |
| Real Cognito API smoke | Passed: roles, shelter scope, denied mutations, deduplicated intake/reservation, full receipt lifecycle, stock conservation |
| QA cleanup | Exact synthetic records, users and temporary group removed |
| Browser workflows | Dashboard, map/filter/search, alternatives, intake, profile, dispatch, acceptance, pickup, coordinator delivery, demand report, analytics and JSON download exercised |
| Responsive | Desktop and 390×844 phone, mobile navigation and no document horizontal overflow checked |
| Themes | Light and dark visually checked |
| Console | No captured errors after correcting OSM referrer policy |
| Empty state | Nonmatching inventory search displayed an explicit empty state |
| Unavailable service | With local server stopped, refresh displayed a fetch error and re-enabled its button; existing records stayed visible |
| Recovery | Restarted local server and reloaded successfully with existing inventory/history intact |
| Access feedback | Deployed invalid-key check returned an expected rejection and displayed the message inside the access dialog; sign-out cleared the field |

Database integration tests cover competing reservations, concurrent identical request IDs, single application of cancellation/delivery, all-or-nothing multi-stop dispatch, changed-plan rejection, stale report forms and protected held quantities. Platform tests verify assignment ownership and that volunteer handoff alone does not count as delivery.

The cloud role smoke uses actual Cognito tokens and the deployed HTTPS API. Its disposable collection begins with five items; retrying a two-item intake yields seven accounted items, and a one-item receipt leaves six available plus one delivered. Repeating receipt returns 409. No real delivery occurred. Evidence is sanitized; passwords/tokens are never logged.

Reproduce cloud checks only against the authorized fictional demo:

```powershell
node scripts/cloud-smoke.mjs https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/
node scripts/cloud-role-smoke.mjs https://iw1rpxjq9b.execute-api.ap-south-1.amazonaws.com/
```

The first restores quantities by cancelling its own pickups. The second uses the named AWS CLI profile to create and remove exact synthetic identities and rows. Generated evidence is under ignored `artifacts/`; published sanitized evidence is in `CLOUD-EVIDENCE.json` and `CLOUD-ROLES.json`.

Not verified: real inbox email signup/confirmation, password recovery, exhaustive browser/device compatibility, independent shelter/beneficiary outcomes, production load, and road travel accuracy. The UI has no reliable forecast until sufficient independently observed history exists. YouTube upload and final submission are pending.
