import test from 'node:test';
import assert from 'node:assert/strict';
import { assertScreens } from '../src/games/screens.js';
import { screens } from './fixtures/setup-layout.js';

test('free-play geometry is optional and each layout stands alone',()=>{
  assertScreens({screens});
  assertScreens({screens:{setup:screens.setup}});
  assertScreens({screens:{book:screens.book}});
  const {roster,columns,rows,portrait,...layout} = screens.setup.layout;
  assertScreens({screens:{setup:{layout}}});
  assertScreens({screens:{setup:{layout:{...layout,accent:'#aA33cF',slant:true}}}});
});

test('setup Back artwork is optional per orientation and step',()=>{
  const copy = structuredClone(screens);
  const {layout} = copy.setup;
  delete layout.backPaint;
  assertScreens({screens:copy});
  layout.portrait.backPaint = [40,820,50,50];
  layout.conditions.back = [20,470,100,60];
  layout.conditions.backPaint = [20,470,50,50];
  layout.portrait.conditions.back = [24,720,150,54];
  assertScreens({screens:copy});
});

test('free-play geometry keeps the stand-alone controls in bounds and disjoint',()=>{
  const bad = (name,edit)=>{
    const copy = structuredClone(screens);
    edit(copy[name].layout);
    assert.throws(()=>assertScreens({id:'trial',screens:copy}),new RegExp('trial.screens.'+name+'.layout'));
  };
  bad('setup',l=>{ l.portrait = null; });
  bad('setup',l=>{ l.header[1] = -1; });
  bad('setup',l=>{ l.backPaint = [19,510,50,52]; });
  bad('setup',l=>{ l.backPaint = [54,510,50,54]; });
  bad('setup',l=>{ l.backPaint = [64,515,0,44]; });
  bad('setup',l=>{ l.backPaint = [64,515,Infinity,44]; });
  bad('setup',l=>{ l.portrait.backPaint = [54,510,50,52]; });
  bad('setup',l=>{ l.conditions.backPaint = [25,501,50,52]; });
  bad('setup',l=>{ l.conditions.options[0] = -2; });
  bad('setup',l=>{ l.conditions.options[1] = 70; });
  bad('setup',l=>{ l.conditions.create = l.back; });
  bad('setup',l=>{ delete l.portrait.conditions; });
  bad('setup',l=>{ l.conditions.onStart = 'foo'; });
  bad('setup',l=>{ l.roster[2] = 0; });
  bad('setup',l=>{ l.lengths = l.seats; });
  bad('setup',l=>{ l.seatColumns = 5; });
  bad('setup',l=>{ l.seatGap = '3'; });
  bad('setup',l=>{ l.seatGap = -1; });
  bad('setup',l=>{ l.conditions.back = [16,479,180,54]; });
  bad('setup',l=>{ l.canvas[1] = Infinity; });
  bad('setup',l=>{ l.portrait.roster[3] = 1000; });
  bad('setup',l=>{ delete l.start; });
  bad('setup',l=>{ l.tint = 'url(bad.png)'; });
  bad('setup',l=>{ l.verticalLengths = 'yes'; });
  bad('setup',l=>{ l.portrait.action = 'sit'; });
  bad('book',l=>{ l.grid[1] = 0; });
  bad('book',l=>{ l.portrait.backPaint = [54,510,50,52]; });
  bad('book',l=>{ l.columns = 1.5; });
  bad('book',l=>{ l.portrait.confirm = l.portrait.detail; });
  bad('book',l=>{ delete l.portrait.confirm; });
});
