import unittest

import pandas as pd

from motor_rating_backtest import motor_features


class MotorRatingTest(unittest.TestCase):
    def test_previous_days_only_and_same_racer_excluded(self):
        rows = [
            ("20260601", 1, 10, 1001, 40, 0.55),
            ("20260601", 1, 10, 1002, 40, -0.2),
            ("20260602", 1, 10, 1001, 40, 0.7),
            ("20260602", 2, 10, 1001, 40, 0.8),
            ("20260717", 1, 10, 1003, 40, 0.4),
        ]
        ratings, counts, resets = motor_features(self.frame(rows))
        self.assertEqual(counts.tolist(), [0, 0, 1, 0, 1])
        self.assertAlmostEqual(ratings[2], -0.2 / 11)
        self.assertAlmostEqual(ratings[4], 0.7 / 11)
        self.assertEqual(resets, 0)

    def test_zero_rate_transition_clears_number_reuse_before_scoring(self):
        rows = [
            ("20260601", 1, 10, 1001, 40, 0.55),
            ("20260602", 1, 10, 1002, 0, -0.2),
            ("20260603", 1, 10, 1003, 0, 0.7),
        ]
        ratings, counts, resets = motor_features(self.frame(rows))
        self.assertEqual(counts.tolist(), [0, 0, 1])
        self.assertEqual(resets, 1)
        self.assertAlmostEqual(ratings[2], -0.2 / 11)

    @staticmethod
    def frame(rows):
        return pd.DataFrame(rows, columns=["date", "stadium", "motor", "racer", "motor_top2", "residual"])


if __name__ == "__main__":
    unittest.main()
