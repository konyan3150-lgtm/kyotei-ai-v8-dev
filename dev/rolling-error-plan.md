# Rolling error diagnostics (ChatGPT, 2026-12-04 JST)

Owner: ChatGPT. Base: 08ed948f51889cd9805e2293b4f883c65745b3ad. Scope: DEV historical diagnostics. Implementation and independent execution pending.

- Include all eligible settled records in the supplied archive snapshot and record its earliest/latest eligible JST dates and record count. Reuse `errorStreams` eligibility and ordering by `date`, `closed_at`, numeric `stadium`, then numeric `race`. Require an unambiguous `date_stadium_race` key and fail on duplicates or missing identifiers.
- Fix trailing windows at 100, 300 and 500 races. Emit one observation per race in JSON and a date-end view ending at each JST date's final eligible race. Report actual window start/end keys and denominators. Incomplete windows have null metrics.
- Reuse `raceMetrics` for multiclass Brier (sum across 120 combinations) and log loss `-log(max(p_actual, 1e-15))`. The ADWIN-specific cap at 8 does not apply to these descriptive windows.
- Use the existing adaptive temperature schedule fitted per date from up to 300 earlier-date races after the 300-prior-race warm-up. Identify each date and fitted temperature covered by a window. Report raw-only races separately, and report adaptive means and adaptive-minus-raw differences only for full windows with matched keys for every race.
- Close-time sorting reconstructs historical order. Establish result availability separately before interpreting the reconstruction as performance attainable at the time. Frozen forward-test dates may appear in descriptive output. Window sizes and calibrator policy are fixed before inspecting these results. Overlapping windows do not support per-window significance tests or window-size selection.
- Verify constant and step streams, exact bounds and date-end rows, missing and duplicate keys, adaptive warm-up and complete matching, per-window temperatures, no mutation, and equality within floating-point tolerance with `errorStreams` means over the same cohort.

This diagnostic produces a report. Existing alarms, training, predictions, frozen evaluations and production actions are outside its scope.
