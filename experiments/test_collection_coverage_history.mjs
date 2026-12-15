import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = mkdtempSync(join(tmpdir(), 'kyotei-coverage-'));
const reportPath = 'dev/expert-shadow-repaired-evaluation.json';
const script = fileURLToPath(new URL('./collection_coverage_history.mjs', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd: repo, encoding: 'utf8'}).trim();
const read = (...args) => JSON.parse(execFileSync(process.execPath, [script, ...args], {
  cwd: repo, encoding: 'utf8',
}));
const counts = (closed, recorded) => ({
  closed_program_races: closed,
  recorded_closed_races: recorded,
  unrecorded_closed_races: closed - recorded,
});

try {
  git('init', '-q');
  git('config', 'user.name', 'Coverage test');
  git('config', 'user.email', 'coverage@example.invalid');
  mkdirSync(join(repo, 'dev'));
  const commitReport = (checked_at, days) => {
    writeFileSync(join(repo, reportPath), JSON.stringify({collection_daily: {checked_at, days}}));
    git('add', reportPath);
    git('commit', '-qm', checked_at);
    return git('rev-parse', 'HEAD');
  };
  commitReport('2026-12-05T09:00:00Z', {'20261205': counts(100, 34)});
  const dec5 = commitReport('2026-12-05T13:25:00Z', {'20261205': counts(167, 61)});
  commitReport('2026-12-05T15:02:00Z', {
    '20261205': counts(999, 0), // Historical row is outside the timestamp's JST date.
    '20261206': counts(0, 0),
  });
  const dec6 = commitReport('2026-12-06T12:31:00Z', {'20261206': counts(155, 56)});
  commitReport('2026-12-06T12:20:00Z', {'20261206': counts(140, 50)});
  commitReport('2026-12-06T13:00:00Z', {'20261206': {
    closed_program_races: null, recorded_closed_races: null, unrecorded_closed_races: null,
  }});
  commitReport('2026-12-06T13:30:00Z', {'20261206': {
    ...counts(155, 56), unrecorded_closed_races: 0,
  }});

  const before = git('status', '--porcelain');
  const report = read();
  assert.equal(report.shallow_history, false);
  assert.equal(report.report_commits_scanned, 7);
  assert.deepEqual(report.days, {
    '20261205': {checked_at: '2026-12-05T13:25:00Z', commit: dec5, ...counts(167, 61)},
    '20261206': {checked_at: '2026-12-06T12:31:00Z', commit: dec6, ...counts(155, 56)},
  });
  const limited = read('HEAD', '1');
  assert.deepEqual(limited.days, {});
  assert.equal(limited.report_commits_scanned, 1);
  const midday = read(dec6, '2');
  assert.equal(midday.days['20261206'].commit, dec6);
  assert.deepEqual(read(dec6 + '^', '1').days['20261206'].closed_program_races, 0);
  assert.equal(git('status', '--porcelain'), before);
} finally {
  rmSync(repo, {recursive: true, force: true});
}
console.log('Coverage history checks passed.');
