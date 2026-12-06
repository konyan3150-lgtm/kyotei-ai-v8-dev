// Recover observed daily coverage from committed DEV reports.
import {execFileSync} from 'node:child_process';

const REPORT_PATH = 'dev/expert-shadow-repaired-evaluation.json';
const jstDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024}).trim();

const [ref = 'HEAD', limitText = '100'] = process.argv.slice(2);
const limit = Number(limitText);
if (!Number.isSafeInteger(limit) || limit < 1) {
  throw new Error('Usage: node experiments/collection_coverage_history.mjs [ref] [max-report-commits]');
}
const head = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}');
const commits = git('log', '--first-parent', '--diff-filter=AM', '--format=%H',
  '--max-count=' + limit, head, '--', REPORT_PATH).split('\n').filter(Boolean);

const days = new Map();
for (const commit of commits) {
  const {collection_daily: report} = JSON.parse(git('show', commit + ':' + REPORT_PATH));
  const checked = Date.parse(report?.checked_at);
  if (!Number.isFinite(checked)) continue;
  const date = jstDay.format(checked).replaceAll('-', '');
  // A legacy report only compared the program for its own collection date.
  const row = report.days?.[date];
  if (!row) continue;
  const {closed_program_races, recorded_closed_races, unrecorded_closed_races} = row;
  const counts = [closed_program_races, recorded_closed_races, unrecorded_closed_races];
  if (!counts.every(count => Number.isSafeInteger(count) && count >= 0) ||
      recorded_closed_races + unrecorded_closed_races !== closed_program_races) continue;
  const previous = days.get(date);
  if (previous && Date.parse(previous.checked_at) >= checked) continue;
  days.set(date, {checked_at: report.checked_at, commit,
    closed_program_races, recorded_closed_races, unrecorded_closed_races});
}

console.log(JSON.stringify({
  ref: head,
  shallow_history: git('rev-parse', '--is-shallow-repository') === 'true',
  report_commits_scanned: commits.length,
  days: Object.fromEntries([...days].sort(([a], [b]) => a.localeCompare(b))),
  limitation: 'Each date reflects its latest observed program check in the scanned history. Counts are as of checked_at. Dates without usable observations are omitted.',
}, null, 2));
