import assert from 'node:assert/strict';
import {test} from 'node:test';
import {waitForArtifact} from './wait-for-artifact.mjs';

const pages = {name: 'github-pages-1', id: 16124620556};
const screenshot = {name: 'validation-ui-check-1', id: 27};
const config = {name: pages.name, id: pages.id};

test('waits for the uploaded Pages artifact when only the screenshot is initially visible', async () => {
  const listings = [[screenshot], [screenshot], [screenshot, pages]];
  const waits = [];
  const attempt = await waitForArtifact({
    ...config,
    listArtifacts: async () => ({artifacts: listings.shift()}),
    wait: async ms => { waits.push(ms); },
  });
  assert.equal(attempt, 3);
  assert.deepEqual(waits, [4000, 4000]);
});

test('continues without delay when the uploaded artifact is already visible', async () => {
  const attempt = await waitForArtifact({
    ...config,
    listArtifacts: async () => ({artifacts: [pages]}),
    wait: async () => assert.fail('Unexpected wait'),
  });
  assert.equal(attempt, 1);
});

test('stops after the last listing when only an artifact with the wrong ID is visible', async () => {
  let listings = 0;
  let waited = 0;
  await assert.rejects(waitForArtifact({
    ...config,
    listArtifacts: async () => {
      listings++;
      return {artifacts: [{...pages, id: 42}]};
    },
    wait: async ms => { waited += ms; },
  }), /did not appear in 16 listings/);
  assert.equal(listings, 16);
  assert.equal(waited, 60000);
});

test('rejects ambiguous names, missing upload IDs, and unsuccessful API requests', async () => {
  const wait = async () => assert.fail('Unexpected wait');
  await assert.rejects(waitForArtifact({
    ...config, wait,
    listArtifacts: async () => ({artifacts: [pages, {...pages, id: 42}]}),
  }), /Multiple artifacts/);
  await assert.rejects(waitForArtifact({
    ...config, id: 0, wait,
    listArtifacts: async () => assert.fail('Unexpected listing'),
  }), /invalid Pages artifact/);
  await assert.rejects(waitForArtifact({
    ...config, wait,
    listArtifacts: async () => { throw new Error('Artifact API unavailable'); },
  }), /Artifact API unavailable/);
});
