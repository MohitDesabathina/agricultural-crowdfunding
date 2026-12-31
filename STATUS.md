> **Historical development log.** Checkpoints, pending tasks and artifact paths refer to the local builds described below. Files mentioned here may be absent from this checkout. See the [README](README.md) for usage instructions and notes on reconstructed dates.

# 08 · Building

Read the portfolio and approval row, confirmed absence of an existing directory and completed the initial specification self-review. Reuse pinned tooling and local launcher patterns from 05. No inherited test results.

## Escrow and persistence

npm ci --offline --ignore-scripts --no-audit --no-fund installed 154 packages. npm audit --json exited 0 with zero findings. First npm test started before installation finished and exited 1 because hardhat was unavailable. After installation npm test exited 0 with four contract tests. Added SQLite replay, HTTP and restart scripts. npm test exited 0 with six tests. Coverage includes exact deadline, duplicate vote, late vote, two majority releases, unauthorized weather, partial refunds, tie, underfunding, credit conservation, repeated request, racing deposits, stale writer, injected SQLite abort and HTTP isolation.

## Local checks

node scripts/benchmark.mjs exited 0 for 100 projects and 753 transactions. node scripts/recovery.mjs exited 0 with interrupted transaction, lock and damaged journal checks. verify.bat full exited 0 with TypeScript, React, six Hardhat tests, recovery and Chrome. Inspected browser-5yvgAe screenshots of the portfolio vote, weather refund and mobile post-withdrawal view.

## Next action

Run pwsh -NoProfile -File scripts/release.ps1 -Online. Verify the ZIP manifest and clean results. Queue independent audit only on successful verification.
