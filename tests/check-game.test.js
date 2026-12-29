import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import test from 'node:test';
import { readDefinitions, root } from '../scripts/game-files.mjs';
import { checkPolicies, checkSource } from '../scripts/check-game.mjs';

test('CPU checks preserve the first failure across reload and mark untested policies',()=>{
  const idle = {player:1,engine:'coach',calls:0,invalid:0,failure:null};
  const used = {...idle,calls:2};
  assert.deepEqual(checkPolicies(['coach','extra'],[used,idle,{...idle,player:2}]),[
    'CPU coach (player 1) checked','CPU coach (player 2) unverified (no decisions)',
    'CPU extra unverified (not seated)',
  ]);
  for (const [failure,reason] of Object.entries({
    load:'load the module',export:'function export',exception:'exception',timeout:'timed out',worker:'communication',
  })) assert.throws(()=>checkPolicies(['coach'],[{...used,failure},idle]),new RegExp('coach .*fell back: .*'+reason));
  assert.throws(()=>checkPolicies(['coach'],[{...used,invalid:1},idle]),/fallback action.*legal action ID/);
});

test('the author check compiles the edited copy and reports its filename, line and bad match', async t=>{
  const dir = await mkdtemp(join(tmpdir(),'mahjong-author-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await cp('examples/first-game/lantern',join(dir,'lantern'),{recursive:true});
  const registry = ()=>readDefinitions([relative(root,dir)],{ids:['lantern']});
  assert.equal(await checkSource(registry()),1);
  const story = join(dir,'lantern/evening.story');
  const original = await readFile(story,'utf8');
  await writeFile(story,original.replace('match festival','match festivl'));
  await assert.rejects(checkSource(registry()),/lantern\/evening\.story:6: Unknown match festivl/);

  // Shared modules must expose every registered entry and match definition.
  const file = join(dir,'lantern/game.json');
  const game = JSON.parse(await readFile(file,'utf8'));
  game.modes.push({id:'another',apiVersion:1,label:'もう一局',module:'./evening.story',entries:['other'],
    matches:{festivl:game.modes[0].matches.festival}});
  await writeFile(file,JSON.stringify(game));
  await assert.rejects(checkSource(registry()),/Unknown label \*other/);
  await writeFile(story,original.replace('match festival','match festivl')+'\n*other\nend\n');
  assert.equal(await checkSource(registry()),1);
  await writeFile(file,JSON.stringify({...game,mark:'./missing.svg'}));
  assert.throws(registry,/lantern: missing asset .\/missing\.svg/);
});
