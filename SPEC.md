# 08 · Fieldwork

A local simulator for synthetic farm projects. No wallet, external RPC, real weather or investment advice. Use pinned Solidity, Hardhat, TypeScript and React. Deploy to a fresh local chain at startup. Replay the ordered, integrity-checked SQLite command journal with deterministic times and compare receipts before accepting requests.

## Workflow and invariants

* A grower opens a farm with an even target in demo units and a two-minute simulated funding window. Contributions are even, capped at the target and restricted to backers. A failed campaign offers full refunds after the deadline.
* The fully funded campaign locks its contribution weights at the deadline. A strict majority of contributed units must vote for each of two milestones. One vote per backer per round. The grower and simulated oracle cannot vote or back a project. Votes are final. Each round has a fixed deadline anchored to funding close. Anyone can settle after the voting window. Ties, abstention without a majority and missed milestones fail.
* Each approved milestone credits the grower half the target. A simulated weather oracle can halt an active campaign before its final release. Failure exposes only unspent contributions to individual claims. Pull payments prevent one failing recipient from blocking other users. The portfolio lists per-project contributions, vote state, refund eligibility and pending credits.

## Verification

1. Hardhat tests cover authority, invalid amounts, deadline equality, vote duplication, minority and majority, weather failure after release, no double refund or withdrawal, and conservation. Benchmark populated campaigns with raw gas and latency observations and host metadata.
2. Test serialized concurrent commands, repeat identifiers, forced write failure, crash recovery, stale stores and corrupt data. Reject malformed input and other origins. Bind HTTP to loopback. Role selection is local simulation. Do not log requests.
3. Verify keyboard operation, browser flows, both themes and narrow layout. Supply hashed local Node and npm dependencies, clean online and offline installs, Windows and macOS launchers, dependency audit and deterministic package. Fast gate under 60 seconds.
4. Hold for independent review after the release checks.

## Design self-review

A vote threshold based on turnout permits capture by one small participant. Use fixed total weight. Even deposits make partial refunds exact. A weather failure takes effect only if recorded before settlement. An approved first round does not authorize the second. Expired stages cannot be revived by delaying settlement.
