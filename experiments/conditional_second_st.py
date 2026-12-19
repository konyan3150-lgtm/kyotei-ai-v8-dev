"""Compare an average-ST adjustment with an offline reconstruction of V8.

Pass the extracted V8 src directory and its training CSV. The source modules
provide the original features, training model and trifecta construction.
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar
from scipy.special import expit
from sklearn.isotonic import IsotonicRegression


def st_gap(frame):
    st2 = frame["ST_AVG2"].to_numpy(dtype=float)
    st3 = frame["ST_AVG3"].to_numpy(dtype=float)
    valid = np.isfinite(st2) & np.isfinite(st3) & (st2 > 0) & (st3 > 0)
    return np.where(valid, (st2 - st3) / 0.01, 0.0)


def fit_coefficient(rank2, gap, outcomes):
    selected = (np.char.startswith(outcomes, "1-2-") | np.char.startswith(outcomes, "1-3-")) & (gap != 0)
    log_odds = np.log(rank2[selected, 2] / rank2[selected, 1])
    target = np.char.startswith(outcomes[selected], "1-3-")
    if not target.any() or target.all():
        raise ValueError("The fitting period must contain both second-place outcomes")

    def loss(coefficient):
        logits = log_odds + coefficient * gap[selected]
        return np.mean(np.logaddexp(0, logits) - target * logits)

    fit = minimize_scalar(loss, bounds=(-1, 1), method="bounded")
    if not fit.success:
        raise RuntimeError("The ST coefficient did not converge")
    return float(fit.x), int(selected.sum())


def adjust(combinations, gap, coefficient):
    if gap == 0 or coefficient == 0:
        return combinations
    prob2 = sum(p for ticket, p in combinations if ticket.startswith("1-2-"))
    prob3 = sum(p for ticket, p in combinations if ticket.startswith("1-3-"))
    share3 = expit(np.log(prob3 / prob2) + coefficient * gap)
    total = prob2 + prob3
    weights = {"1-2-": total * (1 - share3) / prob2, "1-3-": total * share3 / prob3}
    updated = [(ticket, p * weights.get(ticket[:4], 1)) for ticket, p in combinations]
    return sorted(updated, key=lambda entry: (-entry[1], entry[0]))


def compare(test, probabilities, coefficient, combo_probabilities):
    rows = {"baseline": [], "st_adjusted": []}
    changed = 0
    for i, (gap, outcome, payout) in enumerate(zip(
        st_gap(test), test["RENTAN3"].str.replace(">", "-"), test["RENTAN3K"]
    )):
        combos = combo_probabilities(range(1, 7), *probabilities[i])
        candidate = adjust(combos, gap, coefficient)
        changed += {t for t, _ in combos[:6]} != {t for t, _ in candidate[:6]}
        for name, distribution in zip(rows, (combos, candidate)):
            hit = outcome in {ticket for ticket, _ in distribution[:6]}
            rows[name].append((hit, float(payout) if hit else 0, -np.log(dict(distribution)[outcome])))

    metrics = {}
    for name, values in rows.items():
        hits, payouts, loss = np.asarray(values).T
        cost = len(test) * 600
        metrics[name] = {
            "hits": int(hits.sum()), "hit_rate": float(hits.mean()),
            "payout_yen": int(payouts.sum()), "roi": float(payouts.sum() / cost),
            "roi_without_top_payout": float((payouts.sum() - payouts.max()) / cost),
            "log_loss": float(loss.mean()),
        }
    a = np.asarray(rows["baseline"])[:, 0].astype(bool)
    b = np.asarray(rows["st_adjusted"])[:, 0].astype(bool)
    return {"races": len(test), "changed_pick6": changed, "only_baseline_hits": int((a & ~b).sum()),
            "only_adjusted_hits": int((b & ~a).sum()), "metrics": metrics}


def run(csv_path, source_dir):
    sys.path.insert(0, str(source_dir.resolve()))
    from common import FEATURES, combo_probabilities, wide_to_long
    from train import make_model

    raw = pd.read_csv(csv_path)
    dates = pd.to_datetime(raw["RACEDATE"], format="%Y-%m-%d", errors="raise")
    validation_dates = sorted(dates[raw["split"].eq("validate")].unique())
    if len(validation_dates) < 2:
        raise ValueError("Two or more validation dates are required")
    boundary = validation_dates[len(validation_dates) // 2]
    parts = {
        "train": raw[raw["split"].eq("train")],
        "calibrate": raw[raw["split"].eq("validate") & (dates < boundary)],
        "fit_st": raw[raw["split"].eq("validate") & (dates >= boundary)],
        "test": raw[raw["split"].eq("test")],
    }
    periods = {name: (part["RACEDATE"].min(), part["RACEDATE"].max()) for name, part in parts.items()}
    if (sum(map(len, parts.values())) != len(raw) or any(part.empty for part in parts.values())
        or any(a[1] >= b[0] for a, b in zip(periods.values(), list(periods.values())[1:]))):
        raise ValueError("Training, calibration, ST fitting and test dates must be disjoint and ordered")
    long = wide_to_long(raw)
    train = long[long["race_row"].isin(parts["train"].index)]
    calibration = long[long["race_row"].isin(parts["calibrate"].index)]
    predicted = {}
    for rank in (1, 2, 3):
        model = make_model().fit(train[FEATURES], train[f"y{rank}"])
        cal = IsotonicRegression(y_min=1e-6, y_max=1 - 1e-6, out_of_bounds="clip")
        cal.fit(model.predict_proba(calibration[FEATURES])[:, 1], calibration[f"y{rank}"])
        for name in ("fit_st", "test"):
            subset = long[long["race_row"].isin(parts[name].index)]
            p = cal.predict(model.predict_proba(subset[FEATURES])[:, 1])
            matrix = subset.assign(p=p).pivot(index="race_row", columns="LANE", values="p")
            predicted[name, rank] = matrix.reindex(parts[name].index).to_numpy()
    fit = parts["fit_st"]
    coefficient, n_fit = fit_coefficient(predicted["fit_st", 2], st_gap(fit),
                                         fit["RENTAN3"].str.replace(">", "-").to_numpy(dtype=str))
    test_probs = np.stack([predicted["test", rank] for rank in (1, 2, 3)], axis=1)
    return {"periods": periods, "fit_races": n_fit, "log_odds_shift_per_0_01s": coefficient,
            **compare(parts["test"], test_probs, coefficient, combo_probabilities)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("source_dir", type=Path)
    args = parser.parse_args()
    print(json.dumps(run(args.csv, args.source_dir), indent=2, allow_nan=False))
