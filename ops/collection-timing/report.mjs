import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

function initialDelaySeconds(attempt) {
  if (attempt?.status !== 'in_progress' &&
      !(attempt?.status === 'completed' && ['success', 'failure', 'timed_out'].includes(attempt.conclusion))) {
    return null;
  }
  const delay = Date.parse(attempt.run_started_at) - Date.parse(attempt.created_at);
  return Number.isFinite(delay) && delay >= 0 ? delay / 1000 : null;
}

export function reportTiming(runList, attemptDetails = []) {
  if (!Array.isArray(runList?.workflow_runs)) throw new Error('Expected a GitHub workflow-runs list');
  const firstAttempts = new Map();
  for (const detail of attemptDetails) {
    if (!Number.isSafeInteger(detail?.id) || detail.run_attempt !== 1 || firstAttempts.has(detail.id)) {
      throw new Error('Expected one first-attempt detail per run ID');
    }
    firstAttempts.set(detail.id, detail);
  }
  return runList.workflow_runs.map(run => {
    const first = run.run_attempt === 1 ? run : firstAttempts.get(run.id);
    const firstDelay = initialDelaySeconds(first);
    return {
      run_id: run.id,
      url: run.html_url,
      event: run.event,
      run_created_at: run.created_at,
      first_attempt_started_at: firstDelay === null ? null : first.run_started_at,
      first_attempt_start_delay_seconds: firstDelay,
      latest_attempt: run.run_attempt,
      latest_attempt_started_at: run.run_started_at ?? null,
      latest_attempt_status: run.status,
    };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [runsPath, ...details] = process.argv.slice(2);
  if (!runsPath) throw new Error('Usage: node ops/collection-timing/report.mjs runs.json [first-attempt.json ...]');
  const read = file => JSON.parse(readFileSync(file, 'utf8'));
  console.log(JSON.stringify(reportTiming(read(runsPath), details.map(read)), null, 2));
}
