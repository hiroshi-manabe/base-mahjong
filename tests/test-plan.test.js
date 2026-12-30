import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { groups } from '../scripts/check-layout.mjs';
import { changedFiles, coverage, select } from '../scripts/test-plan.mjs';

const full = ['site', 'formats', 'controls', 'flow', 'kans', 'rivers', 'table'];
const jobs = plan => plan.matrix.map(row => row.suite);
const checks = files => select(files).checks;
const allBrowsers = ['chromium','firefox','webkit'];

function checkAssignments({ matrix, checks }) {
  const games = matrix.filter(row => !row.layout);
  assert.equal(games[0].suite, 'site');
  assert.equal(new Set(matrix.map(row => row.suite)).size, matrix.length);
  assert.deepEqual(games.flatMap(row => row.checks), checks);
  for (const { suite, browsers, checks } of games) {
    assert.ok(suite === 'site' || checks.length);
    assert.deepEqual(browsers, allBrowsers.filter(b => checks.some(name => coverage[name].includes(b))), suite);
  }
}

test('the full run includes every browser entry point and preserves release coverage', () => {
  const scripts = readdirSync(new URL('./', import.meta.url))
    .filter(s => s.endsWith('.mjs') && !['framework-server.mjs', 'journey-scenes.mjs', 'touch-viewport.mjs', 'kan-dora.mjs', 'seat-reveals.mjs'].includes(s));
  const suites = [...Object.keys(coverage), ...Object.values(groups).flat()];
  assert.deepEqual(suites.map(name => name + '.mjs').sort(), scripts.sort());
  for (const suite of suites) {
    const p = select(['tests/' + suite + '.mjs']);
    checkAssignments(p);
    assert(p.checks.includes('game-smoke'));
    assert([...p.checks, ...p.matrix.filter(row => row.layout).flatMap(row => groups[row.suite])].includes(suite));
  }
  for (const name of ['music', 'cpu-browser']) assert.deepEqual(coverage[name], ['chromium', 'firefox', 'webkit']);
  for (const name of ['dialogue', 'orientation', 'base-story', 'player-name']) assert.deepEqual(coverage[name], ['chromium', 'webkit']);
  assert.deepEqual(coverage['tsukikage-media'], ['chromium']);
  assert.deepEqual(jobs(select(['tests/kan-layout.mjs'])), ['site', 'kans']);
});

test('full plans partition the game inventory once and keep built-site consumers together', () => {
  const p = select(['.github/workflows/pages.yml']);
  assert.deepEqual(jobs(p), full);
  checkAssignments(p);
  const [site, formats, controls, flow] = p.matrix;
  for (const name of ['game-smoke','replay','gallery','references','loading','player-name','sanma-ui',
    'orientation','browser-smoke','presentation','statistics','table-pacing','tsukikage','tsukikage-media'])
    assert.ok(site.checks.includes(name), name + ' requires dist/');
  assert.ok(formats.checks.includes('sanma-wall-layout'));
  assert.deepEqual(controls.checks.slice(0,2), ['discard-origin','game-controls']);
  assert.equal(flow.checks[0], 'game-transitions');
  assert.deepEqual(flow.browsers, ['chromium','webkit']);
});

test('small selections stay together, larger ones skip empty jobs and unrelated browsers', () => {
  const files = ['game-modes','game-controls','game-rack','game-viewport','game-results',
    'game-readouts','game-geometry','game-table','setup-layout'].map(name => 'tests/'+name+'.mjs');
  const small = select(files);
  assert.equal(small.checks.length, 10); // Includes the smoke check.
  assert.deepEqual(jobs(small), ['site']);
  checkAssignments(small);
  const mixed = select([...files, 'tests/game-effects.mjs', 'tests/river-motion.mjs']);
  assert.deepEqual(jobs(mixed), ['site','formats','controls','flow','rivers']);
  checkAssignments(mixed);
  assert.deepEqual(mixed.matrix[0].browsers, ['chromium']);
  assert.deepEqual(mixed.matrix[1].browsers, ['chromium','webkit']);
  assert.deepEqual(mixed.matrix.at(-1).browsers, allBrowsers);
  const level2 = select(['tests/level2-layers.mjs']);
  assert.deepEqual(jobs(level2), ['site','controls','flow']);
  checkAssignments(level2);
});

test('the live discard capture runs with the river motion checks', () => {
  const plan = select(['tests/fixtures/discard-paint.mjs']);
  assert.deepEqual(jobs(plan), ['site', 'rivers']);
  assert.deepEqual(plan.matrix, select(['tests/river-motion.mjs']).matrix);
});

test('author checks use the standalone deployment and its custom CPU fixture',()=>{
  for (const path of ['scripts/check-game.mjs','tests/check-game.test.js']) {
    const plan = select([path]);
    assert.deepEqual(plan.checks,['game-smoke','game-deployment']);
    assert.deepEqual(jobs(plan),['site']);
    assert.deepEqual(plan.matrix[0].browsers,['chromium']);
  }
  for (const path of ['tests/games/journey/practice.js','tests/framework-server.mjs','src/engine/cpu/policy-client.js'])
    assert(checks([path]).includes('game-deployment'),path);
  assert.deepEqual(jobs(select(['scripts/check-game.mjs','src/engine/match.js'])),full);
});

test('framework builds exercise game folders, new hooks and screen checks outside the release catalogue', () => {
  for (const path of ['tests/games/journey/journey.story','src/games/mode-host.js','tests/games/yako/game.json', 'tests/framework-server.mjs','src/games/current.js',
    'src/games/registry.js','scripts/game-plugin.mjs','src/games/extension-host.js','src/games/screens.js']) {
    for (const name of ['game-registration','game-modes','game-screens','game-effects','game-table'])
      assert(checks([path]).includes(name),path+' -> '+name);
  }
  for (const id of ['plain-table','yako']) assert(checks(['tests/games/'+id+'/game.json']).includes('music'));
  for (const file of ['tests/framework-server.mjs','tests/games/plain-table/hand.svg','tests/games/plain-table/hand.js'])
    assert(checks([file]).includes('discard-hands'));
  for (const id of ['senpu','plain-table','plain-plus','atelier'])
    assert(checks(['tests/games/'+id+'/game.json']).includes('game-display'));
  assert(checks(['tests/table-layout.mjs']).includes('game-table'));
  for (const suite of ['level1-assists','level1-effects','stage-effects'])
    assert(checks(['tests/games/atelier/game.json']).includes(suite));
  for (const suite of ['level1-assists','game-controls'])
    assert(checks(['tests/games/triad/buttons/nuki.svg']).includes(suite));
  for (const path of ['tests/level2.html','tests/level2-viewer.frame.js','tests/games/voltage/stage.js','tests/games/slate/porcelain.svg'])
    for (const name of ['level2-trials','level2-layers','level2-balance','level2-phases','game-transitions','result-tempo','game-results','score-art','game-viewport','physical-rivers','tile-materials','ui-art','ui-fonts'])
      assert(checks([path]).includes(name));
});

test('reader changes check the linked offline archive and research pages', () => {
  for (const file of [
    'docs/conversations/040-cpu.md', 'docs/conversations/images/compact-end.png',
    'docs/research/games.md', 'docs/research/cpu-decisions.md', 'docs/research-commercial.md',
    'docs/research-other.md', 'docs/call-controls.md', 'docs/tiles-and-table.md',
    'docs/table-presentation.md', 'docs/design/table.jpg', 'docs/base-play.webp',
    'scripts/reference-atlas/reader.mjs', 'scripts/build-conversations.mjs', 'scripts/conversations.html',
    'tests/references.mjs', 'tests/references.test.js', 'tests/conversations.test.js',
  ]) {
    const p = select([file]);
    assert.deepEqual(jobs(p), ['site'], file);
    assert.deepEqual(p.checks, ['game-smoke', 'references'], file);
    assert.deepEqual(p.matrix[0].browsers, ['chromium', 'webkit'], file);
  }
});

test('the reader credit update and its follow-up select the union since the last successful push', () => {
  // Representative inputs from e07f7ba..4a8bc88. Pages build jobs have a shallow checkout.
  const update = ['AGENTS.md', 'README.md', 'docs/base-cpu.md', 'docs/conversations/README.md',
    'docs/research/sources.md', 'scripts/build-conversations.mjs', 'scripts/conversations.html',
    'scripts/reference-atlas/catalog.mjs', 'tests/references.mjs', 'tests/references.test.js'];
  assert.deepEqual(select(update), select(['tests/references.mjs']));
  const followUp = select([...update, 'tests/game-controls.mjs', 'tests/game-transitions.mjs']);
  assert.deepEqual(jobs(followUp), ['site']);
  assert.deepEqual(followUp.checks, ['game-smoke', 'references', 'game-controls', 'game-transitions']);
  for (const path of ['tests/new-reader.test.js', 'src/table.js', 'scripts/test-plan.mjs']) {
    const p = select([...update, path]);
    assert.deepEqual(jobs(p), full);
    assert.deepEqual(p.checks, Object.keys(coverage));
    assert.ok(p.reason.includes(path));
  }
});

test('ordinary documentation still builds and runs Node tests without installing Playwright', () => {
  const p = select(['AGENTS.md', 'README.md', 'docs/mahjong-game-design.md', 'docs/base-cpu.md']);
  assert.deepEqual(jobs(p), ['site']);
  assert.deepEqual(p.checks, []);
  assert.deepEqual(p.matrix[0].browsers, []);
});

test('only the three offline walkthrough files use the Node-only sample checks', () => {
  const dir = 'examples/first-game/';
  const p = select(['lantern.json','lantern/game.json','lantern/evening.story'].map(name => dir+name));
  assert.deepEqual(jobs(p), ['site']);
  assert.deepEqual(p.checks, []);
  assert.deepEqual(jobs(select([dir+'lantern/new.js'])),full);
  assert.deepEqual(jobs(select(['src/games/lantern/game.json'])),full);
});

test('CPU changes replay both casts across engines and keep the real worker smoke', () => {
  const p = select(['README.md','src/engine/cpu/search.js','tests/cpu-search.test.js']);
  assert.deepEqual(jobs(p), ['site']);
  assert.deepEqual(p.checks, ['game-smoke', 'cpu-browser', 'free-play', 'tsukikage']);
  assert.deepEqual(p.matrix[0].browsers, ['chromium','firefox','webkit']);
  for (const name of ['presentation','win-show','cpu-browser','browser-smoke'])
    assert(checks(['src/engine/scoring.js']).includes(name));
});

test('changes combine across games and cover shared media consumers', () => {
  const p = select(['public/audio/base/table-preview.mp3', 'src/games/tsukikage/dialogue.json']);
  assert.deepEqual(jobs(p), ['site']);
  assert.equal(p.checks.length, new Set(p.checks).size);
  for (const test of ['music','free-play','loading','tsukikage','tsukikage-media','dialogue','browser-smoke']) assert(p.checks.includes(test));
  for (const path of ['public/audio/tsukikage/voice/fox.mp3','public/art/tsukikage/fox-win.webp',
    'src/games/tsukikage/players.json','src/games/tsukikage/cues.json']) {
    assert(checks([path]).includes('tsukikage-media'), path);
  }
  for (const path of ['src/games/numbered.js','src/games/base/players.json']) {
    assert.deepEqual(jobs(select([path])), ['site', 'table']);
    assert(checks([path]).includes('dialogue'));
    assert(checks([path]).includes('base-story'));
  }
  assert(checks(['src/games/base/players.json']).includes('statistics'));
  assert.deepEqual(checks(['src/games/base/number-17.story']), ['game-smoke','base-story']);
  assert(checks(['src/engine/personality.js']).includes('presentation'));
  for (const path of ['src/games/tsukikage/screens.json', 'src/games/base/screens.json']) {
    const plan = select([path]);
    assert(plan.checks.includes('tsukikage') && plan.checks.includes('free-play'));
    assert.deepEqual(jobs(plan), ['site']);
    assert(!plan.checks.includes('tsukikage-media'));
  }
});

test('unknown or shared changes, including a second commit, require all checks', () => {
  for (const path of ['src/new-module.js','src/table.js','src/games/views/illustrated-table.css','src/games/base/game.json','scripts/game-files.mjs','src/games/shared.css',
    'src/river-layout.js','src/tiles.js','public/tiles/faces.svg','tests/fixtures/presentation.mjs',
    'package-lock.json','vite.config.js','scripts/test-plan.mjs','.github/workflows/pages.yml']) {
    const p = select(['src/engine/cpu/search.js',path]);
    assert.deepEqual(jobs(p), full, path);
    assert.deepEqual(p.checks, Object.keys(coverage));
    assert.deepEqual(p.skipped, []);
  }
  assert.deepEqual(jobs(select([])), full);
});

test('audit shows the proposed skips while enforcing the complete matrix', () => {
  const docs = ['README.md'];
  for (const reason of ['audit','schedule','workflow_dispatch','engraved tile candidate']) {
    const p = select(docs, reason);
    assert.deepEqual(p.skipped, select(docs).skipped);
    assert.deepEqual(jobs(p), full);
    assert.deepEqual(p.checks, Object.keys(coverage));
    assert.deepEqual(p.matrix[0].browsers, ['chromium','firefox','webkit']);
  }
});

test('diff from a verified ancestor covers renames, missed pushes and local changes', t => {
  const dir = mkdtempSync(join(tmpdir(), 'mahjong-plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c','user.name=Test','-c','user.email=test@example.invalid',
    '-c','commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' }).trim();
  const save = () => {
    git('add', '-A');
    git('commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  git('init','-q');
  writeFileSync(join(dir, 'unclassified.js'), 'before');
  const base = save();
  renameSync(join(dir, 'unclassified.js'), join(dir, 'README.md'));
  const missed = save();
  writeFileSync(join(dir, 'AGENTS.md'), 'docs');
  const head = save();
  assert.deepEqual(jobs(select(changedFiles(missed, head, dir))), ['site']);
  assert.deepEqual(jobs(select(changedFiles(base, head, dir))), full);
  for (const invalid of ['no-such-revision', '', head]) assert.deepEqual(changedFiles(invalid, base, dir), []);
  writeFileSync(join(dir, 'README.md'), 'staged');
  git('add','README.md');
  writeFileSync(join(dir, 'AGENTS.md'), 'unstaged');
  writeFileSync(join(dir, 'new\nname.js'), 'new');
  assert.deepEqual(changedFiles(head, undefined, dir).sort(), ['AGENTS.md','README.md','new\nname.js']);
  assert.deepEqual(changedFiles(missed, head, dir), ['AGENTS.md']);

  const script = fileURLToPath(new URL('../scripts/test-plan.mjs', import.meta.url));
  const plan = (BASE_SHA, FULL_REASON = '') => {
    const output = join(dir, 'output');
    writeFileSync(output, '');
    execFileSync(process.execPath, [script, '--pages'], { cwd: dir, env: {
      ...process.env, BASE_SHA, GITHUB_SHA: head, FULL_REASON, GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: '',
    } });
    return Object.fromEntries(readFileSync(output,'utf8').trim().split('\n').map(row => row.split('=')));
  };
  assert.deepEqual(JSON.parse(plan(missed).matrix), [
    { suite:'site', layout:false, checks:'', browsers:'' },
  ]);
  for (const actual of [plan(base), plan(missed, 'audit'), plan('')]) {
    const rows = JSON.parse(actual.matrix);
    assert.deepEqual(rows.map(row => row.suite), full);
    assert.deepEqual(rows.filter(row => row.layout).map(row => row.suite), Object.keys(groups));
    const assigned = rows.flatMap(row => {
      if (row.layout) {
        assert.equal(row.checks, '');
        assert.equal(row.browsers, allBrowsers.join(' '));
        return [];
      }
      const names = JSON.parse(row.checks);
      assert.ok(names.length);
      assert.equal(row.browsers, allBrowsers.filter(b => names.some(n => coverage[n].includes(b))).join(' '));
      return names;
    });
    assert.deepEqual(assigned, Object.keys(coverage));
  }
});

test('changes to CPU worker policy or story examples exercise the playable challenge', () => {
  for (const file of ['src/engine/cpu/policy.js','src/engine/cpu/policy-worker.js','src/engine/cpu-options.js',
    'tests/games/journey/stations.json','src/engine/scenario.js']) {
    for (const check of ['cpu-policy','challenge-play']) assert(checks([file]).includes(check),file+' -> '+check);
  }
});
