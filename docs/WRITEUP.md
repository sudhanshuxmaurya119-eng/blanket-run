# Blanket Run

Winter clothing drives need coordination as much as donations. If two volunteers claim the same stock, both may promise it to shelters. Blanket Run lets a volunteer match supplies to shelter demand, reserve a quantity, then deliver or cancel the pickup.

The working prototype includes a collection selector, compatible shelter matching, stock and demand totals, a shared pickup board, and reservation/delivery/cancellation workflows. It uses fictional examples so judges can explore it without contacting real shelters.

AWS DynamoDB Local is the actual database, accessed through AWS SDK for JavaScript v3. Reservation runs one conditional transaction that holds collection stock, holds shelter demand and creates a pickup. Concurrent claims cannot exceed available stock or outstanding need. Cancellation restores stock and need together; delivery increments delivered counts. A conditional status transition blocks duplicate actions. The integration test races requests and checks these invariants.

The Node server and browser interface run locally. There is no cloud deployment, identity management, live shelter information or routing integration. A real pilot would need authenticated roles and validation with a volunteer organisation.

Built during Winter Hacks on December 19, 2026. OpenAI Codex assisted with code, design, documentation and verification. The AWS SDK dependency is credited in the README. Public repo, YouTube link and final validation results must be added before submission.
