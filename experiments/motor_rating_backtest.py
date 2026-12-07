"""Offline comparison of published motor rates with a prior-start residual feature."""

import argparse
from collections import Counter, defaultdict, deque
import csv
import gzip
from itertools import permutations
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier

SOURCE_FIELDS = {
    "class": "racer_class_number",
    "national": "racer_national_top_1_percent",
    "national_top2": "racer_national_top_2_percent",
    "local": "racer_local_top_1_percent",
    "local_top2": "racer_local_top_2_percent",
    "st": "racer_average_start_timing",
    "motor_top2": "racer_assigned_motor_top_2_percent",
    "motor_top3": "racer_assigned_motor_top_3_percent",
    "boat_top2": "racer_assigned_boat_top_2_percent",
}
BASE = ["stadium", "lane", "race", *SOURCE_FIELDS, "relative_national"]
EXPECTED = ["stadium", "course", "class", "national", "national_top2", "relative_national"]
COMBOS = np.asarray(list(permutations(range(6), 3)))
HISTORY_DAYS = 45
SHRINK_STARTS = 10


def load_races(program_dir, starts_path, pairs_path):
    starts = {}
    with gzip.open(starts_path, "rt", newline="") as source:
        for r in csv.DictReader(source):
            if "20260401" <= r["date"] <= "20261001":
                key = (r["date"], int(r["stadium"]), int(r["race"]), int(r["lane"]))
                starts[key] = (int(r["racer_id"]), int(r["course"]), int(r["finish"] or 0))

    coverage = Counter()
    programs = {}
    program_dates = set()
    for path in sorted(program_dir.glob("*.json")):
        date = path.stem
        if not "20260401" <= date <= "20261001":
            continue
        program_dates.add(date)
        for race in json.loads(path.read_text(encoding="utf-8"))["programs"]:
            if race["date"].replace("-", "") != date:
                raise ValueError(f"Program date mismatch: {path}")
            key = (date, int(race["stadium_number"]), int(race["number"]))
            if key in programs:
                raise ValueError(f"Duplicate program: {key}")
            programs[key] = race["boats"]

    rows = []
    with gzip.open(pairs_path, "rt") as source:
        for line in source:
            result = json.loads(line)
            key = (result["date"], result["stadium"], result["race"])
            if not "20260401" <= key[0] <= "20261001":
                continue
            coverage["verified_races"] += 1
            boats = programs.get(key)
            if not boats or sorted(int(b["racer_boat_number"]) for b in boats) != list(range(1, 7)):
                coverage["program_missing_or_incomplete"] += 1
                continue
            race_rows = []
            for b in boats:
                lane = int(b["racer_boat_number"])
                observed = starts.get((*key, lane))
                if not observed or int(b["racer_number"]) != observed[0]:
                    break
                racer, course, finish = observed
                motor = int(b["racer_assigned_motor_number"] or 0)
                if motor <= 0 or not 1 <= course <= 6 or not 1 <= finish <= 6:
                    break
                race_rows.append(dict(zip(("date", "stadium", "race"), key),
                    lane=lane, racer=racer, course=course, finish=finish, motor=motor,
                    payout=result["payout"],
                    **{name: b.get(field) for name, field in SOURCE_FIELDS.items()}))
            if len(race_rows) != 6 or sorted(r["finish"] for r in race_rows) != list(range(1, 7)):
                coverage["identity_or_result_mismatch"] += 1
                continue
            order = "-".join(str(r["lane"]) for r in sorted(race_rows, key=lambda r: r["finish"])[:3])
            if order != result["result"]:
                raise ValueError(f"Conflicting official trifecta: {key}")
            rows.extend(race_rows)
    frame = pd.DataFrame(rows).sort_values(["date", "stadium", "race", "lane"], ignore_index=True)
    frame[list(SOURCE_FIELDS)] = frame[list(SOURCE_FIELDS)].apply(pd.to_numeric, errors="coerce")
    race_keys = ["date", "stadium", "race"]
    if frame.duplicated(race_keys + ["lane"]).any():
        raise ValueError("Duplicate verified starts")
    frame["relative_national"] = frame["national"] - frame.groupby(race_keys)["national"].transform("mean")
    return frame, {"program_dates": len(program_dates), **coverage}


def motor_features(frame):
    """Use earlier dates only. Prefer recent starts with other drivers."""
    history = defaultdict(deque)
    last_positive = set()
    ratings = {}
    counts = {}
    resets = 0
    for date, day in frame.groupby("date", sort=True):
        ordinal = pd.Timestamp(date).toordinal()
        motors = defaultdict(list)
        for row in day.itertuples():
            motors[row.stadium, row.motor].append(row)
        for key, motor in motors.items():
            past = history[key]
            rates = [row.motor_top2 for row in motor if pd.notna(row.motor_top2)]
            if rates and all(rate == 0 for rate in rates) and key in last_positive:
                past.clear()
                last_positive.remove(key)
                resets += 1
            if any(rate > 0 for rate in rates):
                last_positive.add(key)
            while past and past[0][0] < ordinal - HISTORY_DAYS:
                past.popleft()
            for row in motor:
                eligible = [residual for _, racer, residual in past if racer != row.racer]
                counts[row.Index] = len(eligible)
                ratings[row.Index] = sum(eligible) / (len(eligible) + SHRINK_STARTS)
            past.extend((ordinal, row.racer, row.residual) for row in motor)
    return (pd.Series(ratings, index=frame.index, dtype=float),
            pd.Series(counts, index=frame.index, dtype=int), resets)


def classifier():
    return HistGradientBoostingClassifier(max_iter=120, max_leaf_nodes=15,
                                          l2_regularization=2, random_state=42)


def predict(train, test, features):
    rank = np.stack([
        classifier().fit(train[features], train["finish"].eq(position))
        .predict_proba(test[features])[:, 1].reshape(-1, 6)
        for position in (1, 2, 3)
    ], axis=1)
    a, b, c = COMBOS.T
    scores = rank[:, 0, a] * rank[:, 1, b] * rank[:, 2, c]
    scores /= scores.sum(axis=1, keepdims=True)
    return scores


def evaluate(scores, actual_indices, payouts):
    picks = np.argsort(-scores, axis=1, kind="stable")[:, :6]
    hit = (picks == actual_indices[:, None]).any(axis=1)
    pay = hit * payouts
    metrics = {
        "hits": int(hit.sum()), "hit_rate": float(hit.mean()),
        "payout_yen": int(pay.sum()), "roi": float(pay.mean() / 600),
        "roi_without_top_payout": float((pay.sum() - pay.max()) / (600 * len(pay))),
        "log_loss": float(-np.log(scores[np.arange(len(hit)), actual_indices]).mean()),
    }
    return metrics, picks, hit, pay


def report(frame, coverage):
    expected_train = frame[frame["date"] < "20260601"]
    history = frame[frame["date"] >= "20260601"].copy()
    for label, part in (("expected training", expected_train), ("history", history)):
        if part.empty:
            raise ValueError(f"No matched races in {label}")
    expect = classifier().fit(expected_train[EXPECTED], expected_train["finish"].le(2))
    history["residual"] = history["finish"].le(2) - expect.predict_proba(history[EXPECTED])[:, 1]
    history["motor_rating"], starts, resets = motor_features(history)
    train = history[history["date"].between("20260701", "20260831")]
    test = history[history["date"].between("20260901", "20261001")]
    if train["date"].nunique() < 30 or test["date"].nunique() < 20:
        raise ValueError("Insufficient date coverage in train or test")
    outcomes = np.argsort(test["finish"].to_numpy().reshape(-1, 6), axis=1)[:, :3]
    combo_index = {tuple(c): i for i, c in enumerate(COMBOS)}
    actual = np.array([combo_index[tuple(c)] for c in outcomes])
    payouts = test["payout"].to_numpy()[::6]
    base, a, hit_a, pay_a = evaluate(predict(train, test, BASE), actual, payouts)
    new, b, hit_b, pay_b = evaluate(predict(train, test, BASE + ["motor_rating"]), actual, payouts)
    n = len(actual)
    paired = pd.DataFrame({
        "date": test["date"].to_numpy()[::6],
        "hits": hit_b.astype(int) - hit_a,
        "pay": pay_b - pay_a,
    }).groupby("date").agg(races=("hits", "size"), hits=("hits", "sum"), pay=("pay", "sum"))
    draw = np.random.default_rng(20261207).integers(0, len(paired), (5000, len(paired)))
    sampled = paired.to_numpy()[draw].sum(axis=1)
    return {
        "coverage": coverage, "expected_train_races": len(expected_train) // 6,
        "model_train_races": len(train) // 6, "model_train_days": train["date"].nunique(),
        "test_races": n, "test_days": len(paired), "test_motor_feature_coverage": float((starts[test.index] > 0).mean()),
        "test_median_prior_starts": float(starts[test.index].median()), "detected_resets": resets,
        "changed_pick6": int((np.sort(a, axis=1) != np.sort(b, axis=1)).any(axis=1).sum()),
        "only_baseline_hits": int((hit_a & ~hit_b).sum()), "only_adjusted_hits": int((hit_b & ~hit_a).sum()),
        "baseline": base, "with_motor_rating": new,
        "hit_rate_delta_95": np.quantile(sampled[:, 1] / sampled[:, 0], [0.025, 0.975]).tolist(),
        "roi_delta_95": np.quantile(sampled[:, 2] / (600 * sampled[:, 0]), [0.025, 0.975]).tolist(),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("program_dir", type=Path)
    parser.add_argument("--starts", type=Path, default=Path("dev/racer-starts-official.csv.gz"))
    parser.add_argument("--pairs", type=Path, default=Path("dev/aptitude-history-comparison-pairs.jsonl.gz"))
    args = parser.parse_args()
    print(json.dumps(report(*load_races(args.program_dir, args.starts, args.pairs)), indent=2, allow_nan=False))
