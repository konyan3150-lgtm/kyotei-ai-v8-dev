# Binned Brier diagnostic (2026-12-04)

Descriptive analysis of existing walk-forward report, blob ffa98511139c6736fee66740b73cf0576a4f023e. No new fitting or forward-test changes. 1310 races, 20261007–20261022.

All-combination bins pooled as binary events, scaled by 120 to match summed multiclass Brier. REL=sum(w*(p-y)^2), RES=sum(w*(y-base)^2), UNC=base*(1-base). Binned decomposition is exact for bin-mean forecasts only; residual = original Brier - (REL-RES+UNC). Not a classwise decomposition.

| Method | Brier | LL | REL | RES | UNC | Residual |
|---|---:|---:|---:|---:|---:|---:|
| raw | 0.967297781 | 4.018160911 | 0.000864408 | 0.022985670 | 0.991666667 | -0.002247624 |
| temperature | 0.967386144 | 4.018037902 | 0.000661351 | 0.022296160 | 0.991666667 | -0.002645713 |
| temperature_recent | 0.967711630 | 4.019787916 | 0.000979875 | 0.022679358 | 0.991666667 | -0.002255554 |
| platt | 0.967369129 | 4.018055444 | 0.000662676 | 0.022349608 | 0.991666667 | -0.002610606 |
| isotonic | 0.966348402 | 4.008805562 | 0.000151937 | 0.023819029 | 0.991666667 | -0.001651173 |

Isotonic has lower grouped reliability error and higher grouped resolution than raw on this exploratory cohort. No statistical significance or prospective superiority established. No adoption recommendation. Existing frozen tests unchanged. Selected-ticket exact Brier cannot be reconstructed from bin means alone.
