# Milestone escrow

Run node scripts/benchmark.mjs after bootstrap. See docs/raw.json for CPU, logical processor count, platform, Node and individual gas and duration observations. Each of 100 simulated projects received 60 and 40 units. Fifty returned the second half to backers after an oracle halt, fifty completed both milestones. The test checked all three expected credit balances and escrow after every campaign and zero contract balance after three withdrawals.

| Metric across 753 local transactions | p50 | p95 | p99 |
|---|---:|---:|---:|
| Submission through receipt, ms | 2.541 | 4.488 | 7.393 |
| Gas units | 65915 | 99815 | 99815 |

Compilation, deployment, time control RPCs, SQLite, HTTP and browser rendering are excluded. Timings describe the local Hardhat machine only.

The committed JSON is a snapshot. A new run writes `.runtime/bench-*/raw.json` in a separate directory.
