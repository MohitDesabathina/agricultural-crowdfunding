# Fieldwork · Agricultural Crowdfunding

A Solidity escrow simulation lets backers vote on two funding milestones. A strict majority releases half the target. If a storm ends the campaign after the first release, each backer can reclaim only half of their stake.

[Implementation](contracts/Fieldwork.sol) · [Tests](test/fieldwork.ts) · [Specification](SPEC.md) · [Screenshot](docs/portfolio.png) · [CI runs](https://github.com/MohitDesabathina/agricultural-crowdfunding/actions/workflows/ci.yml)

[Regression test](https://github.com/MohitDesabathina/agricultural-crowdfunding/blob/d3e87808a4a3747580682858d1402da2fd493d58/test/fieldwork.ts#L44) · A tied vote fails, and a vote submitted after the deadline cannot change the result.

> **Project history.** Published on GitHub in December 2026. The commit history includes reconstructed milestones. [Development notes](STATUS.md) explain the dates and the scope of the tests.

Select a backer and choose **Needs action** for outstanding votes, settlements and refunds.
The approval gap is the first even total strictly above half the target minus recorded support.
The unvoted total is an upper bound. The next action consumes one second. After a simulated stop,
claim unreleased units to move them to credit, then withdraw that credit separately. When a response
is lost, retry in the same tab to reuse the saved request ID. Keep the same journal open until confirmed.

Agricultural crowdfunding on a local Hardhat chain. Synthetic projects and simulated weather only. No real funds or external providers.

## Local setup

On Windows x64 use setup.bat online in a fresh copy. Start run.bat and open http://127.0.0.1:8781/. Stop with Ctrl+C. Run verify.bat fast or verify.bat full with Chrome installed. On macOS the counterparts are sh setup.sh online, sh run.sh, sh verify.sh fast and sh verify.sh full. macOS both architectures remain unverified. For a fresh offline installation transfer the platform-specific Node 24.22.3 archive in .tools and .tools/npm/_cacache from a verified online copy to matching paths. Pass offline to setup. No external wallet is required.

## Try a project

Open a farm, back it for 100, advance 120 seconds, approve, advance 90 seconds and settle. Simulate a storm and confirm to release the remaining 50 to the claims process. Claim and withdraw as the backer. The grower can separately collect the approved 50. For a successful project repeat voting and settlement in round two. Actions consume one second each and time jumps affect every farm. Vote deadlines are anchored to funding close. Waiting too long to settle can exhaust the next voting period.

Local users control all simulated roles. The SQLite journal in .runtime/fieldwork.sqlite replays each confirmed command into the local chain. Keep a backup while stopped. If a request fails, refresh before trying another deposit. A stale process needs a restart. The hash chain detects accidental damage and cannot prevent deliberate local replacement. No live oracle or weather feed.

## Evidence

Contract tests are in test/fieldwork.ts and journal and HTTP tests in test/storage.ts. Full mode adds scripts/recovery.mjs and scripts/browser.mjs. See docs for screenshots, audit output and raw benchmark observations. On Windows PowerShell 7 run scripts/release.ps1 -Online for reproducibility and clean copies.
