// Use the same game suite inventory on a workstation and on the Pages runner.
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { coverage, localPlan } from './test-plan.mjs';

const [mode, ...args] = process.argv.slice(2);
const pages = mode === '--pages';
const full = mode === '--browser';
if (!pages && !full && mode !== '--changed') throw Error('Choose --browser, --changed or --pages');

function run(command, args, browsers) {
  const env = { ...process.env };
  if (browsers) env.BROWSERS = browsers.join(',');
  // A stale live URL would bypass checks of the artifact being released.
  if (!full) delete env.SMOKE_URL;
  const child = spawnSync(command, args, { env, stdio: 'inherit' });
  if (child.error) throw child.error;
  if (child.status !== 0) throw Error(args.join(' ') + ' failed: ' + (child.signal || child.status));
}

function report(line) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}

const plan = pages ? { checks: JSON.parse(process.env.GAME_CHECKS) }
  : full ? { checks: Object.keys(coverage) } : localPlan(args);
if (!pages) {
  if (!full) run('npm', ['test']);
  run('npm', ['run', 'build']);
}
if (plan.checks.length) report('| Game suite | Browsers | Seconds | Result |\n|---|---|---:|---|');
for (const name of plan.checks) {
  if (full && name === 'tsukikage-media' && process.env.BROWSERS &&
      !process.env.BROWSERS.split(',').some(b => b.trim() === 'chromium')) continue;
  if (!Object.hasOwn(coverage, name)) throw Error('Unknown game suite: ' + name);
  const start = performance.now();
  const browsers = full ? null : coverage[name];
  let passed = false;
  console.log('Starting ' + name);
  try {
    run(process.execPath, ['tests/' + name + '.mjs'], browsers);
    passed = true;
  } finally {
    report('| ' + name + ' | ' + (browsers?.join(', ') || 'local') + ' | ' +
      ((performance.now() - start) / 1000).toFixed(1) + ' | ' + (passed ? 'passed' : 'failed') + ' |');
  }
}
if (full) {
  // Preserve local browser filters and serial execution on smaller machines.
  const { groups } = await import('./check-layout.mjs');
  for (const suite of Object.values(groups).flat()) run(process.execPath, ['tests/' + suite + '.mjs']);
} else if (!pages) {
  for (const job of plan.matrix) {
    if (job.layout) run(process.execPath, ['scripts/check-layout.mjs', job.suite]);
  }
}
