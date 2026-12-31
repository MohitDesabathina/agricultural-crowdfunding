# Development notes

GitHub records December 30, 2026 (UTC) as the creation date of this repository. Earlier commit dates include reconstructed milestones and cannot establish the original development timeline.

OpenAI Codex assisted with documentation and CI configuration. See the [workflow](.github/workflows/ci.yml) for the checks it runs and [GitHub Actions](https://github.com/MohitDesabathina/agricultural-crowdfunding/actions/workflows/ci.yml) for results by commit. The [benchmark notes](BENCHMARK.md) describe the available measurements.

## Historical log

The entries below retain the original build notes. Pending tasks, local paths and packaging results reflect those runs. Some referenced files are outside this repository. Follow the [README](README.md) for current instructions.

# 08 · Building

Read the portfolio and approval row, confirmed absence of an existing directory and completed the initial specification self-review. Reuse pinned tooling and local launcher patterns from 05. No inherited test results.

## Escrow and persistence

npm ci --offline --ignore-scripts --no-audit --no-fund installed 154 packages. npm audit --json exited 0 with zero findings. First npm test started before installation finished and exited 1 because hardhat was unavailable. After installation npm test exited 0 with four contract tests. Added SQLite replay, HTTP and restart scripts. npm test exited 0 with six tests. Coverage includes exact deadline, duplicate vote, late vote, two majority releases, unauthorized weather, partial refunds, tie, underfunding, credit conservation, repeated request, racing deposits, stale writer, injected SQLite abort and HTTP isolation.

## Local checks

node scripts/benchmark.mjs exited 0 for 100 projects and 753 transactions. node scripts/recovery.mjs exited 0 with interrupted transaction, lock and damaged journal checks. verify.bat full exited 0 with TypeScript, React, six Hardhat tests, recovery and Chrome. Inspected browser-5yvgAe screenshots of the portfolio vote, weather refund and mobile post-withdrawal view.

## Next action

Run pwsh -NoProfile -File scripts/release.ps1 -Online. Verify the ZIP manifest and clean results. Queue independent audit only on successful verification.
