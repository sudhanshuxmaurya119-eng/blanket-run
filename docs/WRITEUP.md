# Blanket Run

Winter donation drives need to decide where a limited volunteer trip can do useful work. Available stock alone does not answer which shelters to serve, and overlapping volunteer claims can promise the same blanket twice.

Blanket Run turns carrying capacity, a time budget and fresh shelter reports into an explained multi-stop dispatch. It searches a small network, allocates quantities using coordinator-set urgency weights, and finds an estimated route that fits the volunteer's time. The interface shows stop order, quantities, timestamps and assumptions. Reports older than four hours or without usable coordinates are excluded.

A volunteer reserves the entire run in one AWS DynamoDB transaction. Collection stock, multiple shelter allocations and individual pickup records all succeed or all fail. A stable request ID prevents duplicate bookings when a request is retried. If the recommended allocation changes before reservation, the volunteer must review a fresh plan. Each shelter stop can then be cancelled or marked delivered; conditional transactions preserve inventory and block repeated transitions. Coordinators can update unreserved stock and outstanding shelter need with a transaction-backed report history. Stale count snapshots are rejected, and reductions below reserved quantities require pickup cancellation first. A demand change prompts a fresh route allocation.

The working application uses official AWS DynamoDB Local with AWS SDK for JavaScript v3 and a Node/browser interface. Eight automated checks and a browser walkthrough verify the core behavior. A statically validated SAM template prepares API Gateway, Lambda, DynamoDB, CloudWatch logs and scoped IAM permissions. Cloud deployment has not occurred: the owner currently has Builder Center only.

All shelters, reports, routes and quantities are fictional. Distances are straight-line estimates, not road navigation. Priority-weighted item counts are not measured human impact. The coordinator forms demonstrate report intake with fictional data; a real pilot needs partner validation and individual volunteer authentication. The project does not claim actual deliveries or a live shelter network.

Built during Winter Hacks, beginning December 19, 2026. OpenAI Codex assisted with code, design, documentation and verification. Dependencies and licences are credited in the README. Public source: https://github.com/sudhanshuxmaurya119-eng/blanket-run. YouTube video and submission are pending.
