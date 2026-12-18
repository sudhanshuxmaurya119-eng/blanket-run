# Demo recording plan (target 2 minutes 40 seconds)

0:00–0:20 — Show the app. “Blanket Run helps volunteer groups coordinate winter essentials. When two people promise the same bundle, a shelter can be left waiting. This prototype prevents overlapping claims.” Point out the fictional-data label.

0:20–0:55 — Choose a collection point, a matching shelter, quantity 10 and an alias. Reserve the pickup. Show stock dropping, reserved demand increasing and the pickup appearing.

0:55–1:20 — Cancel the pickup. Show stock and need restored. Create another pickup and mark it delivered. Show delivered count and completed status.

1:20–2:10 — Show the Java DynamoDB Local terminal, `db.mjs` and its `TransactWriteCommand`. Explain the three writes. Run `npm test` and show the concurrency integration test passing: two simultaneous 7-item requests against 10 stock yield one success. Explain that the test records are isolated and removed afterward.

2:10–2:40 — Return to the board. “This runs locally on the official DynamoDB runtime with the AWS SDK. It is a working prototype with fictional data, not a live shelter network. Next steps are volunteer authentication and partner validation.”

Record the actual running application and test output. Upload to YouTube public or unlisted, under 3 minutes; check signed-out access. Do not claim production use or cloud hosting.
