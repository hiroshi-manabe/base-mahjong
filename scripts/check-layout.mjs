// Run each stateful suite intact. Give long WebKit runs a head start while
// the second worker checks the other engines and the smaller suites.
import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const groups = {
  kans: ['kan-layout', 'meld-layout', 'tile-art'],
  rivers: ['river-stability', 'river-motion', 'river-shadows'],
  table: ['table-layout', 'desktop-layout', 'seat-positions', 'meld-shadows'],
};

export function plan(group) {
  if (!Object.hasOwn(groups, group)) throw Error('Unknown layout group: ' + group);
  const [heavy, ...others] = groups[group];
  return [
    { suite: heavy, browsers: 'webkit' },
    { suite: heavy, browsers: 'chromium,firefox' },
    ...others.map(suite => ({ suite, browsers: 'chromium,firefox,webkit' })),
  ];
}

export async function check(group, run) {
  const pending = plan(group);
  const failed = [];
  async function worker(id) {
    while (pending.length) {
      const task = pending.shift();
      try { await run(task, id); }
      catch (error) { failed.push(error); }
    }
  }
  await Promise.all([worker(1), worker(2)]);
  if (failed.length) throw new AggregateError(failed, 'Layout checks failed');
}

function report(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}

async function run({ suite, browsers }, id) {
  const start = performance.now();
  const label = suite + ' (' + browsers + ')';
  console.log('Starting ' + label);
  const result = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['tests/' + suite + '.mjs'], {
      env: { ...process.env, BROWSERS: browsers, LAYOUT_WORKER: String(id) },
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('close', (code, signal) => resolve(signal || code));
  });
  report('| ' + suite + ' | ' + browsers + ' | ' + ((performance.now() - start) / 1000).toFixed(1) +
    ' | ' + (result === 0 ? 'passed' : 'failed') + ' |');
  if (result !== 0) throw Error(label + ' exited with ' + result);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  report('| Suite | Browsers | Seconds | Result |\n|---|---|---:|---|');
  await check(process.argv[2], run);
}
