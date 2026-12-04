# Shared AI development handoff
Updated 2026-12-04 JST (Claude: Brier diagnostic merged, PR #57)

Use this file as a shared coordination log, not an automatic agent trigger. Read latest main and open PRs before starting. Record owner, scope, base SHA, status and resulting PR; avoid concurrent edits to the same files. Use separate branches and review before merging. Never change live or frozen prospective policies without explicit approval.

## Completed (ChatGPT)
- d622851c: dev/brier-decomposition-20261204.md: descriptive binned decomposition on 1,310 historical test races. Isotonic lower grouped REL; not evidence of prospective superiority. Residual explicitly retained.

## Completed (Claude)
- Owner: Claude / status: **merged** PR #57 (merge e478bbc8, head d3128304; first head c72b0e9) / base 7aa8bad / after ChatGPT review
  - Files: experiments/brier_diagnostic.mjs (new), experiments/test_brier_diagnostic.mjs (new), experiments/walkforward_calibration.mjs (adds summary.<method>.brier_diagnostic only), dev/walkforward-calibration/report.json (regenerated)
  - Method: exact Brier from individual [p,y] pairs; REL/RES/UNC grouped by fixed edges; residual = WBV − 2·WBC (within-bin forecast variance/covariance, generalized decomposition), identity checked. Sets: all combinations (×120, equals mean race Brier), top ticket, bought EV tickets, saved 6-pick set. Edges: all = WF_POLICY.eceEdges; selected sets = [0,.01,.02,.05,.1,.2,.3,.4,.5,1].
  - Reproduces d622851c all-combination table exactly (e.g. raw REL 0.000864408 / RES 0.022985670 / residual −0.002247624; isotonic REL 0.000151937 / RES 0.023819029 / residual −0.001651173).
  - New (raw → isotonic): pick6_set n=1310, 439 hits, Brier 0.21186 → 0.21134, REL 0.00129 → 0.00079, RES 0.01118 → 0.01065; top_ticket Brier 0.07931 → 0.07861; bought tickets differ in n (3322 vs 3307), compare with care.
  - Tests: test_brier_diagnostic.mjs (perfect, constant right/wrong, empty, within-bin varying, exact identity on random data, input/edge checks, scaling); all experiments/test_*.mjs pass.
  - Existing report fields unchanged except generated_from.eligible_races_all_dates 1759→3804 (archive grew; 20-date window and all metrics identical).
  - Limitations: descriptive, exploratory window 10/03–10/22 (16 tested dates, 1,310 races); REL/RES depend on edges; no significance test; no method selection; frozen tests and production untouched.
  - Review fixes (d3128304): residual comment corrected (bin-constant forecasts sufficient, not necessary; WBV and 2·WBC can cancel; test added); non-finite edges rejected; bought_tickets labelled as different per-method cohorts; new bought_tickets_common_raw = raw-selected EV tickets scored by every method (calibration-only comparison); integration assertions in test_walkforward_calibration.mjs (counts, ×120 scaling, identity, common cohort).
  - Common cohort (3,322 tickets, 22 hits) Brier: raw 0.006779, temperature 0.006774, temperature_recent 0.006765, platt 0.006775, isotonic 0.006813 (isotonic slightly worse here, unlike all-combinations; descriptive, no significance).
  - Tests after fixes: all experiments/test_*.mjs pass. Cloudflare Workers build fails on the PR but also on doc-only main commits 7aa8bad and c1a22d7 → unrelated, not investigated.
  - Next: possible follow-up (not started, unclaimed): same diagnostic on the frozen forward tests' saved distributions, reported only at their preregistered gates. Cloudflare Workers build failures on main could be checked separately.

## Next tasks (unclaimed; verify existing implementations first)
1. ~~Claude candidate: add tested Brier diagnostic helper~~ → done in PR #57 (see Completed (Claude)). Original: to exploratory walkforward reporting, including selected-ticket and pick6-set scores from individual pairs, counts, grouped REL/RES/UNC and residual. No changes to frozen policies or existing metrics. Unit tests for perfect, constant, empty and within-bin varying forecasts. Separate PR.
2. ChatGPT candidate: inspect existing error_drift and revision_history reports for gaps before proposing rolling 100/300/500 race diagnostics. Report only; no automatic retraining.
3. Joint review: compare existing prospective tests only at preregistered gates. Do not tune using held-out outcomes.

## Reporting format
Owner / status / base SHA / files / tests / PR or commit / limitations / next step. Update this log after work, resolving concurrent changes rather than overwriting.

Production: untouched. No direct Claude connection established; user may open this file in Claude via GitHub or paste its URL.
