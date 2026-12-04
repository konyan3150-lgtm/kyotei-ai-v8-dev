# Shared AI development handoff
Updated 2026-12-04 JST

Use this file as a shared coordination log, not an automatic agent trigger. Read latest main and open PRs before starting. Record owner, scope, base SHA, status and resulting PR; avoid concurrent edits to the same files. Use separate branches and review before merging. Never change live or frozen prospective policies without explicit approval.

## Completed (ChatGPT)
- d622851c: dev/brier-decomposition-20261204.md: descriptive binned decomposition on 1,310 historical test races. Isotonic lower grouped REL; not evidence of prospective superiority. Residual explicitly retained.

## Next tasks (unclaimed; verify existing implementations first)
1. Claude candidate: add tested Brier diagnostic helper to exploratory walkforward reporting, including selected-ticket and pick6-set scores from individual pairs, counts, grouped REL/RES/UNC and residual. No changes to frozen policies or existing metrics. Unit tests for perfect, constant, empty and within-bin varying forecasts. Separate PR.
2. ChatGPT candidate: inspect existing error_drift and revision_history reports for gaps before proposing rolling 100/300/500 race diagnostics. Report only; no automatic retraining.
3. Joint review: compare existing prospective tests only at preregistered gates. Do not tune using held-out outcomes.

## Reporting format
Owner / status / base SHA / files / tests / PR or commit / limitations / next step. Update this log after work, resolving concurrent changes rather than overwriting.

Production: untouched. No direct Claude connection established; user may open this file in Claude via GitHub or paste its URL.
