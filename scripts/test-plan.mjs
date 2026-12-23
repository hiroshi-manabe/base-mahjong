// No npm dependencies. Pages determines the job matrix before installing browsers.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { groups } from './check-layout.mjs';

const all = ['chromium', 'firefox', 'webkit'];
// Browser coverage in Pages. The standalone tests keep their own local defaults.
export const coverage = {
  'game-smoke': ['chromium'],
  'cpu-browser': all,
  music: all,
  loading: ['chromium'],
  statistics: ['chromium', 'webkit'],
  orientation: ['chromium', 'webkit'],
  'browser-smoke': ['chromium'],
  'free-play': ['chromium'],
  dialogue: ['chromium', 'webkit'],
  tsukikage: ['chromium'],
  'tsukikage-media': ['chromium'],
  presentation: ['chromium'],
  'table-pacing': ['chromium'],
  'win-source': ['chromium'],
  'win-show': ['chromium'],
};

const game = Object.keys(coverage);
const layouts = Object.keys(groups);
const cpu = ['cpu-browser', 'free-play', 'tsukikage'];
const playback = ['music', 'browser-smoke', 'loading', 'free-play', 'tsukikage', 'presentation', 'table-pacing'];
const results = ['statistics', 'browser-smoke', 'presentation', 'table-pacing', 'win-source', 'win-show'];
const guest = ['tsukikage', 'tsukikage-media'];

// Opt in to narrower coverage only for known inputs. Shared table code, styles,
// dependencies, build infrastructure and new files default to all four jobs.
function affected(file) {
  if (/^(docs\/|(?:README|AGENTS)\.md$|third_party\/.*\.md$|LICENSE$)/.test(file)) return [];
  if (/^src\/engine\/cpu\/[\w-]+\.(?:js|json)$/.test(file) ||
      /^scripts\/cpu-(lab\/|league\.mjs$)/.test(file)) return cpu;
  if (/^src\/engine\/(rules|scoring|personality)\.js$/.test(file)) return [...cpu, ...results];
  if (/^src\/(?:scene-music|music|games\/(?:score-music|music|music-settings|(?:base|tsukikage)\/music))\.js$/.test(file)
      || /^public\/audio\/(?:base|music|scenes)\//.test(file)
      || /^public\/audio\/tsukikage\/[^/]+\.mp3$/.test(file)) return playback;
  if (/^public\/audio\/yaku[/-]/.test(file) || file === 'src/yaku-voice.js')
    return [...results, 'loading', 'tsukikage'];
  if (/^public\/audio\/tsukikage\/voice\//.test(file) || file === 'scripts/render-tsukikage-voice.mjs' ||
      /^src\/games\/tsukikage\/(?:dialogue-lines|speech|cues)\.js$/.test(file))
    return [...guest, 'dialogue', 'loading', 'table-pacing'];
  if (file === 'src/games/base/dialogue-lines.js') return ['dialogue', 'free-play'];
  if (file === 'src/games/base/roster.js') return [...cpu, 'dialogue', 'browser-smoke', 'win-show', 'table'];
  if (file === 'src/games/tsukikage/roster.js')
    return [...cpu, 'dialogue', 'tsukikage-media', 'browser-smoke', 'win-show'];
  if (file === 'src/games/base/art.js') return ['free-play', 'loading', 'presentation', 'win-show', 'dialogue', 'table'];
  if (file.startsWith('src/games/base/art/'))
    return ['free-play', 'loading', 'presentation', 'win-show'];
  if (/^public\/art\/tsukikage\//.test(file) || file === 'src/games/tsukikage/art.js')
    return [...guest, 'loading', 'presentation', 'win-show'];
  if (/^src\/games\/(?:base|tsukikage)\/(?:themes\.js|foyer\.(?:css|js))$/.test(file))
    return ['free-play', 'tsukikage', 'browser-smoke', 'loading', 'orientation', 'statistics'];

  if (/^tests\/cpu-[\w-]+\.test\.js$/.test(file) || file === 'tests/base-cpu.test.js') return cpu;
  const spec = /^tests\/([\w-]+)\.mjs$/.exec(file)?.[1];
  if (spec && Object.hasOwn(coverage, spec)) return [spec];
  for (const group of layouts) if (groups[group].includes(spec)) return [group];
  return null;
}

export function select(files, force = '') {
  const selected = new Set();
  let reason = files.length ? '' : 'No reliable change set';
  for (const path of files) {
    const jobs = affected(path);
    if (!jobs) {
      reason = 'Shared or unclassified input: ' + path;
      break;
    }
    for (const job of jobs) {
      if (!game.includes(job) && !layouts.includes(job)) throw Error('Unknown test in plan: ' + job);
      selected.add(job);
    }
  }
  if (selected.size) selected.add('game-smoke');
  const candidates = reason ? [...game, ...layouts] : [...selected];
  const run = name => Boolean(force) || candidates.includes(name);
  const checks = game.filter(run);
  const matrix = ['game', ...layouts.filter(run)];
  const browsers = all.filter(b => checks.some(name => coverage[name].includes(b)));
  return { reason: reason || 'Known inputs', force, matrix, checks, browsers,
    skipped: [...game, ...layouts].filter(name => !candidates.includes(name)) };
}

export function changedFiles(base, head, cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] });
  const commit = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  if (!base) return [];
  try {
    const from = commit(base);
    const to = commit(head || 'HEAD');
    git('merge-base', '--is-ancestor', from, to);
    // Both sides of a rename matter. Include staged, unstaged and new files locally.
    const diff = git('diff', '--name-only', '-z', '--no-renames', from, ...(head ? [to] : []), '--');
    const extra = head ? '' : git('ls-files', '-z', '--others', '--exclude-standard');
    return (diff + extra).split('\0').filter(Boolean);
  } catch {
    return []; // Missing history, a rewritten branch or a failed Git command.
  }
}

export function report(plan, count) {
  const { reason, force, matrix, checks, skipped } = plan;
  const message = [
    '### Verification plan',
    'Changed paths: ' + count + '. ' + reason.replace(/[^\w ./:-]/g, '?'),
    'Always run Node tests and the production build including the archive.',
    'Jobs: ' + matrix.join(', '),
    'Game browser checks: ' + (checks.join(', ') || 'none'),
    (force ? 'Full run (' + force + '). Would skip: ' : 'Skipped: ') + (skipped.join(', ') || 'none'),
  ].join('\n\n') + '\n';
  console.log(message);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, message);
}

export function localPlan(args, preview = false) {
  const { values } = parseArgs({ args, options: {
    base: { type: 'string', default: 'origin/main' }, head: { type: 'string' }, audit: { type: 'boolean' },
  } });
  if (values.head && !preview) throw Error('Use test:plan for historical comparisons');
  const files = changedFiles(values.base, values.head);
  const plan = select(files, values.audit ? 'audit' : '');
  report(plan, files.length);
  return plan;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--pages') {
    const { BASE_SHA, GITHUB_SHA, FULL_REASON, GITHUB_OUTPUT } = process.env;
    const files = changedFiles(BASE_SHA, GITHUB_SHA);
    const plan = select(files, FULL_REASON);
    report(plan, files.length);
    // Only emit names from the fixed suite inventory, never paths from Git.
    appendFileSync(GITHUB_OUTPUT, 'matrix=' + JSON.stringify(plan.matrix) +
      '\nchecks=' + JSON.stringify(plan.checks) + '\nbrowsers=' + plan.browsers.join(' ') + '\n');
  } else localPlan(process.argv.slice(2), true);
}
