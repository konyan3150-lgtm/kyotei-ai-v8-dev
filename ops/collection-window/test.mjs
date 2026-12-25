import assert from 'node:assert/strict';
import {test} from 'node:test';
import {collectionWindowReport} from './report.mjs';

const date = '20261211';
const makeRace = (time, raceDate = '2026-12-11') => ({date: raceDate, closed_at: `${raceDate} ${time}`});
const program = {programs: {stadiums: {'03': {races: {
  '01': makeRace('10:20:00'),
  '02': makeRace('10:00:00'),
  '03': makeRace('10:20:00', '2026-12-12'),
  '05': makeRace('10:20:01'),
  '06': makeRace('10:45:00'),
}}}}};
const report = {
  input_observations: {date},
  collection_daily: {
    checked_at: '2026-12-11T01:40:00Z',
    days: {[date]: {unrecorded: [1, 2, 3, 4, 5, 6].map(race => ({stadium: 3, race}))}},
  },
};
const attempt = {started_at: '2026-12-11T01:00:00Z', finished_at: '2026-12-11T01:00:01Z'};
const future = {started_at: '2026-12-11T01:41:00Z', finished_at: '2026-12-11T01:41:10Z'};
const checkpoint = (...attempts) => ({schema: 'kyotei-shadow-collection-run-v1', attempts});
const run = (overrides = {}) => collectionWindowReport({date, program, report, checkpoints: [checkpoint(attempt)], ...overrides});

test('joins race IDs and the pre-close window without claiming the race was observed', () => {
  const before = structuredClone({report, program});
  const result = run();
  assert.deepEqual(result.counts, {no_logged_overlap: 1, logged_overlap: 2, deadline_unavailable: 3});
  assert.deepEqual(result.races.map(r => r.status), [
    'logged_overlap', 'no_logged_overlap', 'deadline_unavailable', 'deadline_unavailable',
    'logged_overlap', 'deadline_unavailable',
  ]);
  assert.deepEqual(result.races[0].overlapping_attempts, ['2026-12-11T01:00:00.000Z']);
  assert.deepEqual({report, program}, before);
});

test('counts copies of the same interval once and ignores attempts started after observation', () => {
  const result = run({checkpoints: [checkpoint(attempt), checkpoint(attempt, future)]});
  assert.equal(result.logged_attempts, 1);
  assert.equal(result.races[0].overlapping_attempts.length, 1);
});

test('rejects a report for another day, missing logs and invalid intervals', () => {
  assert.throws(() => run({date: '20261212'}), /same day/);
  assert.throws(() => run({checkpoints: []}), /No logged attempt/);
  assert.throws(() => run({checkpoints: [checkpoint({...attempt, finished_at: 'invalid'})]}), /Invalid collection attempt/);
});
