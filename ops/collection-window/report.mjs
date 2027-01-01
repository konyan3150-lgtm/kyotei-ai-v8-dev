import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// The current DEV collector considers races during the 20 minutes before closing.
const captureWindowMs = 20 * 60_000;

export function collectionWindowReport({date, report, program, checkpoints}) {
  const gaps = report?.collection_daily?.days?.[date]?.unrecorded;
  const observedAt = Date.parse(report?.collection_daily?.checked_at);
  const stadiums = program?.programs?.stadiums;
  if (!Array.isArray(gaps) || !stadiums || !Number.isFinite(observedAt) ||
      report.input_observations?.date !== date) {
    throw new Error('Expected the same day’s DEV program coverage, observation time and program');
  }

  const intervals = new Map();
  for (const checkpoint of checkpoints) {
    if (checkpoint?.schema !== 'kyotei-shadow-collection-run-v1' || !Array.isArray(checkpoint.attempts)) {
      throw new Error('Invalid DEV collection checkpoint');
    }
    for (const attempt of checkpoint.attempts) {
      const start = Date.parse(attempt.started_at);
      const end = Date.parse(attempt.finished_at);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
        throw new Error('Invalid collection attempt interval');
      }
      if (start <= observedAt) intervals.set(start, {start, end: Math.min(end, observedAt)});
    }
  }
  if (!intervals.size) throw new Error('No logged attempt intervals at the coverage observation time');

  const deadlines = new Map();
  for (const [stadium, programStadium] of Object.entries(stadiums)) {
    for (const [number, race] of Object.entries(programStadium.races ?? {})) {
      if (String(race.date).replaceAll('-', '') !== date) continue;
      const close = Date.parse(String(race.closed_at).replace(' ', 'T') + '+09:00');
      if (Number.isFinite(close) && close <= observedAt) {
        deadlines.set(`${Number(stadium)}_${Number(number)}`, close);
      }
    }
  }

  const counts = {no_logged_overlap: 0, logged_overlap: 0, deadline_unavailable: 0};
  const races = gaps.map(({stadium, race}) => {
    const close = deadlines.get(`${stadium}_${race}`);
    const overlaps = [...intervals.values()].filter(({start, end}) =>
      start < close && end >= close - captureWindowMs);
    const status = close === undefined ? 'deadline_unavailable' :
      overlaps.length ? 'logged_overlap' : 'no_logged_overlap';
    counts[status]++;
    return {stadium, race, status, overlapping_attempts: overlaps.map(({start}) => new Date(start).toISOString()).sort()};
  });
  return {
    date,
    observed_at: new Date(observedAt).toISOString(),
    logged_attempts: intervals.size,
    counts,
    races,
    limitation: 'Uses supplied checkpoints and program deadlines. Overlap does not establish a race was observed. Missing logs and changed deadlines can alter the classification.',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [date, report, program, ...checkpoints] = process.argv.slice(2);
  if (!date || !report || !program || !checkpoints.length) {
    throw new Error('Usage: node ops/collection-window/report.mjs YYYYMMDD report.json program.json checkpoint.json [...]');
  }
  const read = file => JSON.parse(readFileSync(file, 'utf8'));
  console.log(JSON.stringify(collectionWindowReport({date, report: read(report), program: read(program), checkpoints: checkpoints.map(read)}), null, 2));
}
