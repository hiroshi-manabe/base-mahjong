import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {games, sources, scenes, clips, subjectCodes} from '../scripts/reference-atlas/catalog.mjs';
import {plates} from '../scripts/reference-atlas/plates.mjs';
import {palette, state} from '../scripts/reference-atlas/model.mjs';
import {diagram} from '../scripts/reference-atlas/diagram.mjs';

const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');
const research = 'docs/research';
const docs = ['README.md', ...readdirSync('docs',{recursive:true})
  .filter(name=>/\.(md|csv)$/.test(name)).map(name=>'docs/'+name)];
const gameCodes = new Set(games.map(g=>g.id));
const references = new Map(sources.map(r=>[r.id,r]));
const sourceIDs = text => [...text.matchAll(/sources\.md#(s\d+)/g)].map(m=>m[1].toUpperCase());

test('the archive separates similar game codes and indexes unnamed source links',()=>{
  assert.deepEqual(subjectCodes('ゲームAAの対局、Game AA'),['AA']);
  assert.deepEqual(subjectCodes('Game D, [資料](../research/sources.md#s172)、ゲームD'),['A','D']);
  assert.deepEqual(subjectCodes('麻雀ゲームAIと試作の案A'),[]);
});

test('the upstream name, its libraries and old searches resolve to the permanent subject',()=>{
  for (const name of ['電脳麻将','電脳麻將','Majiang','@kobalab/majiang-core','majiang-ai','Game M','ゲームM'])
    assert.deepEqual(subjectCodes(name),['M'],name);
  const upstream=games.find(g=>g.id==='M');
  assert.equal(upstream.label,'電脳麻将');
  assert.equal(upstream.original,'https://github.com/kobalab/Majiang');
  assert.equal(references.get('S001').original,upstream.original);
  assert.equal(references.get('S003').original,'https://kobalab.net/majiang/rule.html');
  for (const game of games.filter(g=>g.id!=='M')) {
    assert.equal(game.label,'ゲーム'+game.id);
    assert.equal(game.original,undefined);
  }
  for (const source of sources) {
    if (source.games.includes('M')) {
      assert.deepEqual(source.games,['M']);
      assert.ok(source.original,source.id);
    } else assert.equal(source.original,undefined,source.id);
  }
});

test('subjects, source numbers and article backlinks resolve in both directions',()=>{
  assert.equal(gameCodes.size,games.length);
  assert.equal(references.size,sources.length);
  const citations=new Set();
  for (const file of docs) {
    const body=read(file).replaceAll('麻雀ゲームAI','');
    assert.doesNotMatch(body,/(?:ゲーム|\bGame )M(?![A-Za-z])/,file);
    for (const [,code] of body.matchAll(/(?:ゲーム|\bGame )([A-Z]+)(?![A-Za-z])/g))
      assert.ok(gameCodes.has(code),file+' refers to unknown game '+code);
    for (const id of sourceIDs(body)) {
      assert.ok(references.has(id),file+' uses '+id);
      citations.add(id);
    }
    for (const [,label,id] of body.matchAll(/\[([^\[\]\n]+)\]\([^\s)]*sources\.md#(s\d+)\)/g)) {
      const r=references.get(id.toUpperCase());
      for (const code of subjectCodes(label))
        assert.ok(r.games.includes(code),file+' attributes '+r.id+' to '+code);
    }
  }
  for (const game of games) {
    assert.match(game.id,/^[A-Z]+$/);
    assert.ok(game.kind && game.summary && game.links.length,game.id);
  }
  for (const r of sources) {
    assert.match(r.id,/^S\d{3,}$/);
    assert.ok(r.label && r.links.length && citations.has(r.id),r.id);
    for (const code of r.games) assert.ok(gameCodes.has(code),r.id);
  }
  for (const row of [...games,...sources]) {
    for (const [,path] of row.links) {
      const [file,hash]=path.split('#');
      const full=join(research,file);
      assert.ok(!relative('.',full).startsWith('..') && existsSync(full),path);
      const content=read(full);
      if (hash) assert.ok(content.includes('name="'+hash+'"'),path);
      if (references.has(row.id) && file!=='diagrams.md') {
        const part=hash?content.split('name="'+hash+'"')[1].split('<a name="turn-')[0]:content;
        assert.ok(sourceIDs(part).includes(row.id),row.id+' → '+path);
      }
    }
  }
});

// Product URLs are private for comparison-only subjects. An upstream author's
// other articles can concern these games too. Don't allow entire blogging sites.
const upstreamLinks = new Set(sources.filter(s=>s.games.includes('M')).map(s=>s.original));
function upstreamCitation(href) {
  if (!upstreamLinks.has(href)) return false;
  return /^https:\/\/github\.com\/kobalab\/Majiang(?:$|[#/])/.test(href) ||
    /^https:\/\/kobalab\.net\/majiang(?:$|\/(?:about|rule)\.html$)/.test(href) ||
    /^https:\/\/blog\.kobalab\.net(?:$|\/entry\/\d{4}\/\d{2}\/\d{2}\/\d{6}$)/.test(href) ||
    href==='https://qiita.com/kobalab/items/defd326e5d1d2ccf482a';
}
const publicHosts = new Set(`hiroshi-manabe.github.io www.w3.org fonts.example.org
  m-league.jp npm2001.com saikouisen.com www.worldriichi.org www.mahjong.co.jp
  shop.taiyo-chemicals.co.jp shopping.c.yimg.jp makeshop-multi-images.akamaized.net
  arxiv.org www.st.nanzan-u.ac.jp www.jpf.go.jp www.hanmoto.com
  webkit.org support.apple.com developer.mozilla.org bugs.webkit.org developer.android.com
  web3dsurvey.com fullscreen.spec.whatwg.org mui.com docs.gravatar.com docs.github.com
  huggingface.co freesound.org voicevox.hiroshiba.jp peritune.com opengoldbergvariations.org
  lucide.dev incompetech.com icons.getbootstrap.com 127.0.0.1`.split(/\s+/));
const publicRepos = new Set(`hiroshi-manabe/base-mahjong hiroshi-manabe/tsukikage-mahjong
  hiroshi-manabe/mahjong-tiles hiroshi-manabe/riichi-voice-lexicon
  kobalab/majiang-core kobalab/majiang-ai kobalab/majiang-ui kobalab/majiang-server kobalab/majiang-analog
  Equim-chan/Mortal critter-mj/akochan gimite/mjai-manue smly/RiichiEnv
  FluffyStuff/riichi-mahjong-tiles Kinutafontfactory/Yuji VOICEVOX/voicevox_nemo_engine
  chromium/chromium google/fonts mdn/browser-compat-data`.split(/\s+/));

test('comparison material uses local records and reviewed upstream citations',()=>{
  for (const file of [...docs,'scripts/level2-study/README.md','scripts/reference-atlas/README.md']) {
    const text=read(file);
    for (const [href] of text.matchAll(/https?:\/\/[^\s")\]<>]+/g)) {
      const url=new URL(href);
      const ok=url.hostname==='github.com' ? publicRepos.has(url.pathname.split('/').slice(1,3).join('/')) :
        publicHosts.has(url.hostname);
      assert.ok(ok || upstreamCitation(href),`Review external citation in ${file}`);
    }
    assert.doesNotMatch(text,/!\[[^\]]*\]\((?:https?:|data:)|<img[^>]*src="(?:https?:|data:)|file:\/\/\/|\/Users\/[^/\s]+\//i,file);
    for (const [,path] of text.matchAll(/\]\(([^)\s]*(?:games|sources|diagrams)\.md(?:#[^)\s]*)?)\)/g)) {
      const [name,id]=path.split('#');
      const linked=join(dirname(file),name);
      if (id) assert.ok(read(linked).includes('name="'+id+'"'),file+' → '+path);
      else assert.ok(existsSync(linked),file+' → '+path);
    }
  }
});

test('motion records contain only known shapes and valid indices on their measured time axis',()=>{
  const sequences=scenes.filter(s=>s.rate);
  assert.equal(sequences.length,Object.keys(clips).length);
  for (const s of sequences) {
    const {shapes,groups,keys}=clips[s.source];
    assert.equal(keys.length,s.length);
    assert.ok(s.rate.every(rate=>Number.isInteger(rate) && rate>0));
    for (const [f,label] of s.steps)
      assert.ok(label && Number.isInteger(f) && f>=s.first && f<s.first+s.length);
    for (const id of keys) assert.ok(groups[id]);
    for (const row of groups) for (const i of row) assert.ok(shapes[i]);
    for (const [role,alpha,...points] of shapes) {
      assert.ok(Object.hasOwn(palette,role) && alpha>=0 && alpha<=1);
      assert.ok(points.length===5 || points.length>=6 && points.length%2===0);
      assert.ok(points.every(Number.isFinite));
    }
  }
});

test('each diagram has a registered source, semantic labels and separate shape and annotation layers',()=>{
  const diagramKeys=new Set(scenes.map(s=>s.key));
  assert.equal(diagramKeys.size,scenes.length);
  assert.doesNotMatch(JSON.stringify({scenes,clips}),/https?:|(?:media)?url"|data:|file:|[<>]|\/Users\//i);
  for (const scene of scenes) {
    assert.ok(scene.size.every(value=>value>0));
    for (const source of [scene.source,scene.mediaSource].filter(Boolean))
      assert.ok(references.get(source).games.includes(scene.game),source);
    const view=state(scene,-1,clips);
    const annotated=diagram(scene,view);
    assert.ok(view.labels.length,scene.key);
    assert.equal(annotated.match(/<circle /g)?.length,view.labels.length,scene.key);
    for (const {text,box} of view.labels) assert.ok(text && box.length===4 && box.every(Number.isFinite));
    assert.doesNotMatch(annotated,/<(?:image|script|foreignObject)|NaN|undefined|href=/i);
    const plain=diagram(scene,view,'plain'),outline=diagram(scene,view,'outline');
    assert.doesNotMatch(plain+outline,/<text|<circle/);
    assert.match(outline,/fill="none"/);
    for (const [i,frame] of (scene.frames || []).entries()) {
      assert.ok(i ? scene.frames[i-1].at<frame.at : frame.at===0);
      const snapshot=state(scene,i,clips);
      assert.equal(snapshot.labels.length,Object.keys(frame.boxes).length);
    }
  }
});

test('a score card covering a rack does not take the marker for the rack',()=>{
  const scene=scenes.find(s=>s.key==='d-seat-transfer');
  const view=state(scene,-1,clips);
  const svg=diagram(scene,view);
  const labels=new Map(view.labels.map(({text,box})=>[text,box]));
  const points=new Map([...svg.matchAll(/translate\(([\d.]+) ([\d.]+)\)"><title>([^<]+)<\/title>/g)]
    .map(([,x,y,caption])=>[caption,[+x,+y]]));
  const inside=([x,y],[left,top,width,height])=>
    x>=left && x<=left+width && y>=top && y<=top+height;
  for (const seat of ['上家','下家']) {
    const rack=seat+'の手牌',card=seat+'の精算';
    assert.ok(inside(points.get(rack),labels.get(rack)),rack);
    assert.ok(!inside(points.get(rack),labels.get(card)),card);
  }
  assert.deepEqual(view.labels.map(l=>l.box),state(scene,-1,clips).labels.map(l=>l.box));
});

test('published SVGs and Markdown are regenerated from the same anonymized records',()=>{
  const files=new Set();
  for (const [path,contents] of plates()) {
    files.add(path);
    assert.ok(read(join(research,path))===contents,'Run node scripts/reference-atlas/plates.mjs for '+path);
  }
  for (const name of readdirSync(research+'/figures'))
    if (name.endsWith('.svg')) assert.ok(files.has('figures/'+name),name);
});
