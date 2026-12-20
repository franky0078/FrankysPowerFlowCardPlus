# FrankysPowerFlowCardPlus development and upstream sync

This fork extends flixlix's MIT-licensed Power Flow Card Plus. The upstream source is
[flixlix/flixlix-cards](https://github.com/flixlix/flixlix-cards); keep its history, license and attribution.

## Enable the updater once

1. Merge the foundation PR into `main` using **Create a merge commit**.
2. In the repository's Actions tab, enable workflows if the fork has them disabled.
3. In Settings → Actions → General, allow GitHub Actions to create pull requests.
   The updater requests only the repository permissions needed for its jobs.
4. Open Actions → Franky - upstream update → Run workflow, on `main`.
   Confirm that the run reports either "Already up to date" or a tested update PR.

The workflow checks upstream daily at 05:17 UTC (06:17 CET / 07:17 CEST),
and can be run manually. It merges the upstream main commit into a temporary
candidate, using a read-only token, and checks formatting, types, builds,
unit/browser tests and visual tests. Only if the candidate passes does a
separate job reproduce the tested tree and open a PR on the fork.
The test workflow itself is the evidence: GitHub-token-created pull requests
may not trigger other workflows automatically.

Use **Create a merge commit**, not squash or rebase, to merge upstream PRs,
otherwise Git loses the upstream ancestry and later syncs may repeat changes.
Review workflow changes as well as application code. Do not automatically
merge or publish upstream updates. A conflict or failed check stops the run;
inspect its logs in Actions, fix the candidate manually and re-run checks.
If the repository's permissions prevent pushing workflow changes or opening
a PR, resolve that update manually rather than using a token with broad access.

The inherited upstream release workflow is disabled for this fork by its
repository guard. Our own HACS release process is a separate task, and must
publish only to this repository. Do not supply the upstream DIST_REPO_TOKEN.

## First feature milestone

- Add independent battery nodes, with a legacy single-battery config still supported.
- Handle charging, discharging, simultaneous opposing flows, zero and unavailable readings.
- Reserve a distinct custom element and editor name so that the original card can coexist.
- Expose per-battery SOC and optional rated capacity, including a capacity-weighted aggregate.
- Add editor controls, documentation, tests, and visual baselines for mobile and desktop.
- Publish a separate HACS-compatible JavaScript bundle after functional validation.

No battery UI changes or HACS release are included in the foundation PR.
