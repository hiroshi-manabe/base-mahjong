import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { marked } from 'marked';
import { readDeployment, deploymentHTML } from '../scripts/game-deployment.mjs';
import { validateGame } from '../scripts/game-files.mjs';

test('the authoring guides point to source and instructions from the same release', () => {
  const read = path => readFileSync(path,'utf8');
  const {version} = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  const repo = 'https://github.com/hiroshi-manabe/base-mahjong';
  for (const file of ['README.md','docs/game-customization.md','docs/framework-release.md','docs/first-game.md']) {
    const text = read(file);
    assert(text.includes(repo+'/archive/refs/tags/v'+version+'.zip'),file);
    if (file !== 'docs/first-game.md') assert(text.includes(repo+'/blob/v'+version+'/docs/first-game.md'),file);
  }
});

test('bundled notices link to files available in a standalone subdirectory', () => {
  // The postbuild step copies these notices, but not the source tree.
  const root = new URL('https://example.org/play/');
  const files = ['LICENSE', ...readdirSync('third_party', {recursive:true}).map(name => 'third_party/'+name)];
  const published = new Set(files.map(file => new URL(file, root).pathname));
  for (const file of files.filter(name => name.endsWith('.md'))) {
    marked.walkTokens(marked.lexer(readFileSync(file,'utf8')), token => {
      if (token.type !== 'link' && token.type !== 'image') return;
      const target = new URL(token.href, new URL(file, root));
      if (target.origin === root.origin) assert(published.has(target.pathname), file+' → '+token.href);
    });
  }
});

test('tile credits and deployment guides link to the bundled artwork license', () => {
  const root = new URL('https://example.org/play/');
  const path = 'third_party/mahjong-tiles-LICENSE.txt';
  const notice = readFileSync(path,'utf8');
  assert.match(notice,/^MIT License\s+Copyright \(c\) 2026 Hiroshi Manabe/);
  assert.match(notice,/The above copyright notice and this permission notice shall be included/);
  for (const file of ['third_party/tiles.md','README.md','docs/game-deployment.md']) {
    const links = [];
    marked.walkTokens(marked.lexer(readFileSync(file,'utf8')), token => {
      if (token.type === 'link') links.push(new URL(token.href, new URL(file,root)).href);
    });
    assert(links.includes(new URL(path,root).href), file+' must link to '+path);
  }
});

test('a release includes only selected production games and their declared media', () => {
  const base = readDeployment({games:['base']});
  assert.deepEqual(Object.keys(base.games),['base']);
  assert.equal(base.deployment.switcher,false);
  assert(base.assets.has('audio/music/lounge.mp3'));
  for (const voice of ['female-1','male-1','female-2','male-2'])
    assert(base.assets.has('audio/calls/'+voice+'.mp3'));
  assert(base.assets.has('art/base/01-standing.webp'));
  assert(![...base.assets.keys()].some(path=>/tsukikage\/|moon\.svg/.test(path)));
  const example = JSON.parse(readFileSync('deployments/tsukikage.json','utf8'));
  const moon = readDeployment({...example,switcher:true});
  assert.equal(moon.deployment.switcher,false);
  assert.equal(moon.deployment.title,'月影麻雀');
  assert(moon.assets.has('audio/tsukikage/voice/fox.mp3'));
  assert(![...moon.assets.keys()].some(path=>path.startsWith('audio/calls/')));
  assert(!moon.assets.has('audio/music/lounge.mp3'));
  assert(!moon.assets.has('art/base/01-standing.webp'));
  assert(moon.assets.has('audio/base/table-preview.mp3')); // also used by Tsukikage
  assert(!moon.assets.has('base.svg'));
  const both = readDeployment({games:['tsukikage','base']});
  assert.equal(both.deployment.switcher,true);
  assert.equal(both.deployment.defaultGame,'tsukikage');
});

test('installation metadata and initial HTML come from the same escaped site definition', () => {
  const title = '牌と卓 <試作> "1" & $&';
  const registry = readDeployment({games:['base'],site:{
    title,shortName:'牌と卓',description:title,themeColor:'#aabbcc',icon:'moon.svg',loadingTitle:'読み込み中',
  }});
  const page = deploymentHTML(readFileSync('index.html','utf8'),registry);
  assert(page.includes('<title>牌と卓 &lt;試作&gt; &quot;1&quot; &amp; $&amp;</title>'));
  assert(page.includes('<h1 id="boot-title">読み込み中</h1>'));
  assert(page.includes('href="./moon.svg"'));
  assert(registry.assets.has('moon.svg'));
  assert(!page.includes('<試作>'));
  const manifest = JSON.parse(registry.generated.get('manifest.webmanifest'));
  assert.equal(manifest.name,title);
  assert.equal(manifest.short_name,'牌と卓');
  assert.equal(manifest.theme_color,'#aabbcc');
  for (const {src,sizes} of [...manifest.icons,{src:'./icons/apple-touch-icon.png',sizes:'180x180'}]) {
    const png = Buffer.from(registry.generated.get(src.slice(2)));
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),sizes);
  }
});

test('deployment rejects typos, trial games, ambiguous defaults and unsafe asset names', () => {
  for (const change of [{games:[]},{games:['plain-table']},{games:['../base']},{games:['base','base']},
    {defaultGame:'tsukikage'},{switcher:1},{site:null},{unknown:true},{site:{themeColor:'red'}},
    {site:{loadingLogo:'../icons/a.png'}},{site:{icon:'missing.svg'}},{site:{title:' '}}]) {
    assert.throws(()=>readDeployment({games:['base'],...change}),/game|deployment/i);
  }
  const game = {formatVersion:1,id:'example',title:'試作',players:['1','2','3'].map(id=>({id,name:id}))};
  validateGame({...game,switcher:false});
  assert.throws(()=>validateGame({...game,switcher:'off'}),/switcher/);
});
