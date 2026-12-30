// No npm dependencies. Pages determines the job matrix before installing browsers.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { groups } from './check-layout.mjs';

const all = ['chromium', 'firefox', 'webkit'];
// Keep the browser list and Pages job for each suite together. Only site
// builds dist/. The other three groups must run from a clean checkout.
// Order within each group is the run order, including early failure checks.
const gameJobs = {
  site: {
    'game-smoke': ['chromium'],
    replay: ['chromium','webkit'],
    'game-deployment': ['chromium'],
    'sanma-ui': ['chromium', 'webkit'],
    gallery: ['chromium', 'webkit'],
    references: ['chromium', 'webkit'],
    'player-name': ['chromium', 'webkit'],
    'game-registration': ['chromium', 'webkit'],
    'score-art': ['chromium', 'webkit'],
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
  },
  formats: {
    'game-formats': ['chromium', 'webkit'],
    'sanma-layout': all,
    'sanma-wall-layout': all,
    'challenge-play': ['chromium', 'webkit'],
    'cpu-policy': ['chromium', 'webkit'],
    'base-story': ['chromium', 'webkit'],
    'game-modes': ['chromium', 'webkit'],
  },
  controls: {
    'discard-origin': ['chromium', 'webkit'],
    'game-controls': ['chromium', 'webkit'],
    'discard-hands': ['chromium', 'webkit'],
    'game-effects': ['chromium', 'webkit'],
    'game-table': ['chromium', 'webkit'],
    'game-screens': ['chromium', 'webkit'],
    'setup-layout': ['chromium', 'webkit'],
    'game-viewport': ['chromium', 'webkit'],
    'game-readouts': ['chromium', 'webkit'],
    'game-rack': ['chromium', 'webkit'],
    'game-display': ['chromium', 'webkit'],
    'game-geometry': ['chromium', 'webkit'],
    'hand-controls': ['chromium', 'webkit'],
    'physical-paint': all,
    'physical-rivers': ['chromium', 'webkit'],
    'tile-materials': ['chromium', 'webkit'],
    'ui-art': ['chromium', 'webkit'],
    'ui-fonts': ['chromium', 'webkit'],
  },
  flow: {
    'game-transitions': ['chromium', 'webkit'],
    'result-tempo': ['chromium', 'webkit'],
    'game-results': ['chromium', 'webkit'],
    'level1-assists': ['chromium', 'webkit'],
    'level1-effects': ['chromium', 'webkit'],
    'stage-effects': ['chromium', 'webkit'],
    'level2-layers': ['chromium', 'webkit'],
    'level2-balance': ['chromium', 'webkit'],
    'level2-phases': ['chromium', 'webkit'],
    'level2-trials': ['chromium', 'webkit'],
  },
};

export const coverage = Object.assign({}, ...Object.values(gameJobs));
const game = Object.keys(coverage);
const layouts = Object.keys(groups);
const cpu = ['cpu-browser', 'free-play', 'tsukikage'];
const playback = ['music', 'browser-smoke', 'loading', 'free-play', 'tsukikage', 'presentation', 'table-pacing'];
const results = ['score-art', 'result-tempo', 'statistics', 'browser-smoke', 'presentation', 'table-pacing', 'win-source', 'win-show'];
const guest = ['tsukikage', 'tsukikage-media'];

// Opt in to narrower coverage only for known inputs. Shared table code, styles,
// dependencies, build infrastructure and new files default to all jobs.
function affected(file) {
  // The readers publish selected Markdown and can embed images from anywhere in docs/.
  // Check these inputs before the general documentation rule below.
  if (/^docs\/(?:conversations|research)\//.test(file) ||
      /^docs\/(?:research-commercial|research-other|call-controls|tiles-and-table|table-presentation)\.md$/.test(file) ||
      /^docs\/.*\.(?:png|webp|jpe?g)$/i.test(file) ||
      /^scripts\/(?:reference-atlas\/|build-conversations\.mjs$|conversations\.html$)/.test(file) ||
      file === 'tests/references.test.js' || file === 'tests/conversations.test.js')
    return ['references'];
  if (/^gallery\/|^scripts\/(?:build|capture)-gallery\.mjs$/.test(file)) return ['gallery'];
  // The standalone author check is exercised by game-deployment. Its
  // source and diagnostic unit tests also run in the mandatory Node job.
  if (file === 'scripts/check-game.mjs' || file === 'tests/check-game.test.js') return ['game-deployment'];
  // Copied by the author, never discovered by the published game or gallery.
  // The Node story-runner test reads the definition, script and deployment together.
  if (/^examples\/first-game\/lantern(?:\.json|\/(?:game\.json|evening\.story))$/.test(file)) return [];
  if (/^(docs\/|(?:README|AGENTS)\.md$|third_party\/.*\.md$|LICENSE$)/.test(file)) return [];
  if (file === 'tests/table-layout.mjs') return ['table','game-table','game-geometry','sanma-layout','sanma-wall-layout'];
  if (file === 'tests/fixtures/setup-layout.js' || file === 'tests/setup-layout.test.js') return ['setup-layout'];
  if (file === 'tests/fixtures/discard-paint.mjs') return ['rivers'];
  if (file === 'tests/journey-scenes.mjs') return ['game-modes'];
  if (/^tests\/transitions[.-]/.test(file)) return ['game-transitions'];
  if (/^tests\/level2[.-]/.test(file)) return ['level1-effects','level2-trials','level2-layers','level2-balance','level2-phases','game-transitions','result-tempo','game-results','score-art','game-viewport','physical-rivers','tile-materials','ui-art','ui-fonts'];
  if (file === 'tests/framework-server.mjs' || file.startsWith('tests/games/'))
    return ['game-formats','game-registration','base-story','player-name','game-modes','challenge-play','cpu-policy','game-effects','game-table','game-screens','gallery',
      ...(file === 'tests/framework-server.mjs' || file.startsWith('tests/games/journey/') ? ['game-deployment'] : []),
      ...(/^tests\/games\/(plain-table|plain-plus)\//.test(file) || file === 'tests/framework-server.mjs' ? ['sanma-wall-layout','game-controls','game-readouts','discard-origin','setup-layout'] : []),
      ...(file.startsWith('tests/games/plain-table/') || file === 'tests/framework-server.mjs' ? ['discard-hands'] : []),
      ...(file.startsWith('tests/games/senpu/') || file === 'tests/framework-server.mjs' ? ['hand-controls','game-rack'] : []),
      ...(/^tests\/games\/(senpu|plain-table|plain-plus|atelier)\//.test(file) || file === 'tests/framework-server.mjs' ? ['game-display'] : []),
      ...(/^tests\/games\/(atelier|slate|voltage)\//.test(file) || file === 'tests/framework-server.mjs' ? ['game-geometry'] : []),
      ...(/^tests\/games\/atelier\//.test(file) || file === 'tests/framework-server.mjs' ? ['level1-assists','level1-effects','stage-effects','game-rack'] : []),
      ...(file.startsWith('tests/games/triad/') ? ['level1-assists','game-controls'] : []),
      ...(/^tests\/games\/(slate|voltage)\//.test(file) || file === 'tests/framework-server.mjs' ? ['level2-trials','level2-layers','level2-balance','level2-phases','game-transitions','result-tempo','game-results','score-art','game-viewport','physical-rivers','tile-materials','ui-art','ui-fonts'] : []),
      ...(/^tests\/games\/(plain-table|yako)\//.test(file) ? ['music'] : [])];
  if (/^src\/games\/(?:base|tsukikage)\/music\.json$/.test(file)) return playback;
  if (/^src\/engine\/cpu(?:-options|\/policy[\w-]*)\.js$/.test(file))
    return [...cpu,'cpu-policy','challenge-play','game-deployment'];
  if (/^src\/engine\/cpu\/[\w-]+\.(?:js|json)$/.test(file) ||
      /^scripts\/cpu-(lab\/|league\.mjs$)/.test(file)) return cpu;
  if (/^src\/engine\/(rules|scoring|personality)\.js$/.test(file)) return [...cpu, ...results];
  if (/^src\/(?:scene-music|music|games\/(?:score-music|music|music-settings))\.js$/.test(file)
      || /^public\/audio\/(?:base|music|scenes)\//.test(file)
      || /^public\/audio\/tsukikage\/[^/]+\.mp3$/.test(file)) return playback;
  if (/^public\/audio\/yaku[/-]/.test(file) || file === 'src/yaku-voice.js')
    return [...results, 'loading', 'tsukikage'];
  if (/^public\/audio\/tsukikage\/voice\//.test(file) || file === 'scripts/render-tsukikage-voice.mjs' ||
      /^src\/games\/tsukikage\/(?:dialogue|cues)\.json$/.test(file))
    return [...guest, 'dialogue', 'loading', 'table-pacing'];
  if (file === 'src/player-name.js' || file === 'src/games/name-keyboard.js' || /^src\/games\/player-name-editor\.(js|css)$/.test(file))
    return ['player-name','base-story','free-play','tsukikage','statistics','browser-smoke','ui-art','win-show','table'];
  if (file === 'src/games/base/number-17.story') return ['base-story'];
  if (file === 'src/games/base/dialogue.json') return ['dialogue', 'free-play'];
  if (file === 'src/games/base/players.json') return [...cpu, 'base-story', 'dialogue', 'statistics', 'browser-smoke', 'win-show', 'table'];
  if (file === 'src/games/tsukikage/players.json')
    return [...cpu, 'dialogue', 'tsukikage-media', 'browser-smoke', 'win-show'];
  if (file === 'src/games/numbered.js') return ['base-story', 'free-play', 'loading', 'presentation', 'win-show', 'dialogue', 'table'];
  if (file.startsWith('src/games/base/art/'))
    return ['free-play', 'loading', 'presentation', 'win-show'];
  if (/^public\/art\/tsukikage\//.test(file))
    return [...guest, 'loading', 'presentation', 'win-show'];
  if (/^src\/games\/(?:base|tsukikage)\/screens\.json$/.test(file))
    return ['free-play', 'tsukikage', 'browser-smoke', 'loading', 'orientation', 'statistics'];

  if (/^tests\/cpu-[\w-]+\.test\.js$/.test(file) || file === 'tests/base-cpu.test.js') return cpu;
  const spec = /^tests\/([\w-]+)\.mjs$/.exec(file)?.[1];
  if (spec && Object.hasOwn(coverage, spec)) return [spec];
  for (const group of layouts) if (groups[group].includes(spec)) return [group];
  return null;
}

// On small selections an extra checkout and browser install can take longer
// than the checks. Layout groups always keep their own two-worker runners.
function jobMatrix(checks, selectedLayouts) {
  const entries = checks.length <= 10
    ? [['site', checks]]
    : Object.entries(gameJobs).map(([suite, inventory]) =>
      [suite, checks.filter(name => Object.hasOwn(inventory, name))]);
  const matrix = [];
  for (const [suite, assigned] of entries) {
    if (!assigned.length && suite !== 'site') continue;
    const browsers = all.filter(b => assigned.some(name => coverage[name].includes(b)));
    matrix.push({ suite, browsers, checks: assigned });
  }
  for (const suite of selectedLayouts) matrix.push({ suite, browsers: all, layout: true });
  return matrix;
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
  const matrix = jobMatrix(checks, layouts.filter(run));
  return { reason: reason || 'Known inputs', force, matrix, checks,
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
  const { reason, force, matrix, skipped } = plan;
  const message = [
    '### Verification plan',
    'Changed paths: ' + count + '. ' + reason.replace(/[^\w ./:-]/g, '?'),
    'Always run Node tests and the production build including the archive.',
    ...matrix.map(({ suite, browsers, layout, checks }) =>
      '**' + suite + '** (' + (browsers.join(', ') || 'no browsers') + ') — ' +
      ((layout ? groups[suite] : checks).join(', ') || 'Node tests and build only')),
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
    const rows = plan.matrix.map(({ suite, browsers, checks, layout }) => ({
      suite, layout: Boolean(layout), browsers: browsers.join(' '),
      checks: checks?.length ? JSON.stringify(checks) : '',
    }));
    appendFileSync(GITHUB_OUTPUT, 'matrix=' + JSON.stringify(rows) + '\n');
  } else localPlan(process.argv.slice(2), true);
}
