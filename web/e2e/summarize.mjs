import { appendFile, readdir, readFile } from 'node:fs/promises';

const resultsDir = new URL('../test-results/allure-results/', import.meta.url);
const files = await readdir(resultsDir).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const results = await Promise.all(
  files.filter((name) => name.endsWith('-result.json')).map(async (name) => {
    return JSON.parse(await readFile(new URL(name, resultsDir), 'utf8'));
  }),
);

const { TEST_ARCH, TEST_OUTCOME, ALLURE_ARTIFACT_URL, GITHUB_STEP_SUMMARY } = process.env;
const lines = [`### Browser tests · ${TEST_ARCH}`, ''];

if (results.length === 0) {
  lines.push('No browser test results were recorded. See the job logs for details.');
} else {
  const counts = { passed: 0, failed: 0, broken: 0, skipped: 0, unknown: 0 };
  const failures = [];
  let duration = 0;
  for (const result of results) {
    const status = Object.hasOwn(counts, result.status) ? result.status : 'unknown';
    counts[status]++;
    if (status === 'failed' || status === 'broken') failures.push(result.fullName || result.name);
    if (Number.isFinite(result.start) && Number.isFinite(result.stop)) {
      duration += Math.max(0, result.stop - result.start);
    }
  }

  lines.push(
    '| Total | Passed | Failed | Broken | Skipped | Unknown | Test time |',
    '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    `| ${results.length} | ${Object.values(counts).join(' | ')} | ${(duration / 1000).toFixed(2)} s |`,
  );
  if (failures.length) {
    lines.push('', '**Failed or broken tests**', '');
    for (const name of failures.sort()) {
      const title = String(name ?? 'Unnamed test').replace(/\s+/g, ' ').replace(/[&<>`*_~\[\]\\]/g, (character) => {
        return `&#${character.charCodeAt(0)};`;
      });
      lines.push(`- ${title}`);
    }
  }
  if (TEST_OUTCOME === 'failure') {
    lines.push('', 'The browser test step failed. See the job logs for details.');
  }
}

if (ALLURE_ARTIFACT_URL) {
  lines.push('', `[Download the Allure report](${ALLURE_ARTIFACT_URL})`);
}

await appendFile(GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n\n`);
