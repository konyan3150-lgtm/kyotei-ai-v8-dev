import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

export async function waitForArtifact({name, id, listArtifacts, wait = sleep}) {
  if (!name || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Missing or invalid Pages artifact name or upload ID');
  }
  const maxAttempts = 16;
  const intervalMs = 4000;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const {artifacts} = await listArtifacts();
    const matches = artifacts.filter(artifact => artifact.name === name);
    if (matches.length > 1) {
      throw new Error(`Multiple artifacts named ${name} are visible`);
    }
    if (matches[0]?.id === id) return attempt;
    if (attempt < maxAttempts) await wait(intervalMs);
  }
  throw new Error(`Uploaded artifact ${name} (ID ${id}) did not appear in ${maxAttempts} listings`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Use the Actions artifact service that deploy-pages reads.
  const {DefaultArtifactClient} = await import('@actions/artifact');
  const client = new DefaultArtifactClient();
  const name = process.env.INPUT_NAME;
  const id = Number(process.env.INPUT_ID);
  const attempts = await waitForArtifact({name, id, listArtifacts: () => client.listArtifacts()});
  console.log(`Pages artifact ${name} (ID ${id}) visible on listing ${attempts}`);
}
