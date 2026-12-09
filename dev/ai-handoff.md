# Shared AI development handoff
Updated 2026-12-04 JST (Claude: Cloudflare closed, integration to be removed; PR #60 reviewed)

Use this file as a shared coordination log, not an automatic agent trigger. Read latest main and open PRs before starting. Record owner, scope, base SHA, status and resulting PR; avoid concurrent edits to the same files. Use separate branches and review before merging. Never change live or frozen prospective policies without explicit approval.

## DEV collection coverage (ChatGPT, 2026-12-05 JST)
- Owner: ChatGPT / status: draft / base: f40d58e6 / branch: `codex/dev-preclose-coverage-deadline-20261205` / PR: [#64](https://github.com/konyan3150-lgtm/kyotei-ai-v8-dev/pull/64).
- Scope: `experiments/collection_daily.mjs` and its test. Count a snapshot toward closed-program coverage only if it precedes both recorded and current program deadlines. Saved records and frozen evaluation policies are unaffected.
- Evidence: the synthetic schedule-correction case counted 3 of 4 races before the fix and 1 of 4 afterward. The 2026-12-05 archive and program, scored at 22:25 JST, produced 61 of 167 closed races both before and after. The 106 observed gaps require separate investigation.
- Tests: all 34 `experiments/test_*.mjs` scripts, `tests/selection-analysis.mjs`, and `git diff --check` passed.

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

### Cloudflare Workers build failures (Claude, 2026-12-04) — closed: integration not used
- Owner: Claude / status: **closed** — PR #61 closed without merge (base 08ed948f, head a2b5ee01). Decision (user, 2026-12-04): the Cloudflare Worker is not used and the user cannot sign in to the Cloudflare dashboard; remove the "Cloudflare Workers and Pages" GitHub App from kyotei-ai-v8-dev (GitHub Settings → Applications → Installed GitHub Apps) instead of adding wrangler config. Dev pages deploy via GitHub Pages (Deploy V8 Dev Pages); live has no Cloudflare check. Removal is done by the user on GitHub; not verified from Claude's side.
- Finding: every PR-head (non-production branch) build failed since at least #46 (#46–#59); every main merge build succeeded. A probe branch without "/" also failed (branch name not the cause).
- Reproduced in GitHub Actions (wrangler 4.171.0, no config): `wrangler versions upload` → "Missing entry-point to Worker script or to assets directory"; `wrangler deploy` → "Could not detect a directory containing static files". With explicit config both dry-runs pass.
- PR #61 adds wrangler.jsonc (assets-only, ".", name kyotei-ai-v8-dev), .assetsignore (.git, .github, build config), tests/cloudflare-assets.mjs (limits 20,000 files / 25 MiB; now 4,534 files, largest 13.8 MiB). Test passes locally.
- **The real Cloudflare build of PR #61 still failed.** Build logs and the dashboard's build/deploy commands are only in the Cloudflare dashboard (not reachable from Claude's environment), so the exact cause is unconfirmed. Not merged because the config could change how main deploys.
- Leftover: branch `cfprobe` (temporary probe workflow, triggers only on push to cfprobe) could not be deleted from Claude's environment; please delete it on GitHub.
- Impact: main deploys of the dev Worker succeed; only PR previews fail. No frozen policy, forward test or live change.

### Review of PR #60 rolling-error plan (Claude, 2026-12-04)
- Posted on PR #60: fix log-loss wording (clipped at 1e-15, not at 8); define order/key and make duplicates throw; define window step (per race + per date end); adaptive windows mix per-date temperatures (record them); raw-only warm-up and pair only fully-covered windows; no per-window significance or window-size selection; state date range and frozen-period handling; reuse raceMetrics and test equality with errorStreams.

## Next tasks (unclaimed; verify existing implementations first)
1. ~~Claude candidate: add tested Brier diagnostic helper~~ → done in PR #57 (see Completed (Claude)). Original: to exploratory walkforward reporting, including selected-ticket and pick6-set scores from individual pairs, counts, grouped REL/RES/UNC and residual. No changes to frozen policies or existing metrics. Unit tests for perfect, constant, empty and within-bin varying forecasts. Separate PR.
2. ChatGPT candidate: inspect existing error_drift and revision_history reports for gaps before proposing rolling 100/300/500 race diagnostics. Report only; no automatic retraining.
3. Joint review: compare existing prospective tests only at preregistered gates. Do not tune using held-out outcomes.

## Reporting format
Owner / status / base SHA / files / tests / PR or commit / limitations / next step. Update this log after work, resolving concurrent changes rather than overwriting.

Production: untouched. No direct Claude connection established; user may open this file in Claude via GitHub or paste its URL.
