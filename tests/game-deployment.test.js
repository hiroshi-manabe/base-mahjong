import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readDeployment, deploymentHTML } from '../scripts/game-deployment.mjs';
import { validateGame } from '../scripts/game-files.mjs';

test('a release includes only selected production games and their declared media', () => {
  const base = readDeployment({games:['base']});
  assert.deepEqual(Object.keys(base.games),['base']);
  assert.equal(base.deployment.switcher,false);
  assert(base.assets.has('audio/music/lounge.mp3'));
  assert(base.assets.has('art/base/01-standing.webp'));
  assert(![...base.assets.keys()].some(path=>/tsukikage\/|moon\.svg/.test(path)));
  const example = JSON.parse(readFileSync('deployments/tsukikage.json','utf8'));
  const moon = readDeployment({...example,switcher:true});
  assert.equal(moon.deployment.switcher,false);
  assert.equal(moon.deployment.title,'月影麻雀');
  assert(moon.assets.has('audio/tsukikage/voice/fox.mp3'));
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
