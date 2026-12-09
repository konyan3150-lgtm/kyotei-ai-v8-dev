import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reportTiming} from './report.mjs';

const first = {
  id: 48207869918,
  event: 'schedule',
  run_attempt: 1,
  status: 'completed',
  conclusion: 'success',
  created_at: '2026-12-09T01:48:10Z',
  run_started_at: '2026-12-09T01:48:10Z',
};
const rerun = {...first, run_attempt: 12, run_started_at: '2026-12-09T13:19:49Z'};
const row = (run, ...details) => reportTiming({workflow_runs: [run]}, details)[0];

test('does not treat a retry as the first start when first-attempt details are missing', () => {
  const result = row(rerun);
  assert.equal(result.first_attempt_start_delay_seconds, null);
  assert.equal(result.first_attempt_started_at, null);
  assert.equal(result.latest_attempt, 12);
  assert.equal(result.latest_attempt_started_at, rerun.run_started_at);
});

test('uses the actual first attempt for a rerun and measures a normal first-attempt delay', () => {
  const result = row(rerun, first);
  assert.equal(result.first_attempt_start_delay_seconds, 0);
  assert.equal(result.first_attempt_started_at, first.run_started_at);
  assert.equal(row({...first, run_started_at: '2026-12-09T01:48:17Z'}).first_attempt_start_delay_seconds, 7);
  assert.equal(row(rerun, {...first, id: 123}).first_attempt_start_delay_seconds, null);
});

test('leaves queued, cancelled, invalid and reversed first-attempt delays unknown', () => {
  for (const change of [
    {status: 'queued', conclusion: null},
    {conclusion: 'cancelled'},
    {run_started_at: null},
    {run_started_at: '2026-12-09T01:48:08Z'},
  ]) {
    const result = row({...first, ...change});
    assert.equal(result.first_attempt_start_delay_seconds, null);
    assert.equal(result.first_attempt_started_at, null);
  }
});

test('rejects malformed inputs and ambiguous or noninitial attempt details', () => {
  assert.throws(() => reportTiming({}), /workflow-runs list/);
  assert.throws(() => row(rerun, rerun), /first-attempt detail/);
  assert.throws(() => row(rerun, first, first), /first-attempt detail/);
});
