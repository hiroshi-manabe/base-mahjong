// Verify the two result extensions using only their public input, including
// a tie and multiple winners. tests/game-results.mjs covers the live dialog.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { settlementData, standingsData } from '../src/games/results.js';
import { withGames } from './framework-server.mjs';

const players = [...'東南西北'].map((wind,id) => ({id,wind,name:'<b>'+id+'</b>'}));
const standings = (order, scores) => standingsData({players, standings:order.map((id,i)=>({
  id, rank:i+1, score:scores[i], points:[42.3,4.2,-16.5,-30][i],
}))});
const paid = settlementData({
  players: players.map(p=>({...p,score:[16000,34000,25000,25000][p.id]})),
  result: {kind:'ron',winner:3,loser:0,points:3200,deltas:[-3200,0,0,3200],yaku:[],
    previousWins:[{kind:'ron',winner:1,loser:0,points:8000,deltas:[-8000,9000,0,0],yaku:[]}]},
});

async function render({game,data}) {
  const {default:present} = await import('/tests/games/'+game+'/result.js');
  const layer = document.createElement('div');
  const marker = document.createElement('div');
  present({layer,data,renderDefault:()=>marker});
  const text = selector=>layer.querySelector(selector)?.textContent;
  return {
    rank:text('header b'), gap:text('footer b'), to:text('footer span'),
    value:text('.surge-change b'), shared:layer.contains(marker),
    names:[...layer.querySelectorAll('tbody tr td:nth-child(2)')].map(c=>c.textContent),
  };
}

await withGames(async url=>{
  for (const name of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const browser = await ({chromium,webkit})[name].launch();
    try {
      const page = await browser.newPage();
      await page.route(url+'balance',route=>route.fulfill({contentType:'text/html',body:'<!doctype html>'}));
      await page.goto(url+'balance');
      for (const [order,scores,target,gap] of [
        [[0,3,1,2],[36500,24000,21500,18000],2,'12,500 点'],
        [[3,1,0,2],[33000,25500,25500,16000],2,'0 点'],
        [[2,1,3,0],[38100,24500,19400,18000],3,'1,400 点'],
      ]) {
        const data = standings(order,scores);
        const slate = await page.evaluate(render,{game:'slate',data});
        assert.equal(slate.rank,(order.indexOf(0)+1)+' 位');
        assert.equal(slate.to,target+'位との点差');
        assert.equal(slate.gap,gap);
        assert.deepEqual(slate.names,order.map(id=>players[id].name));
        const voltage = await page.evaluate(render,{game:'voltage',data});
        assert.equal(voltage.value,['+42.3 pt','+4.2 pt','-16.5 pt','-30.0 pt'][order.indexOf(0)]);
        assert(voltage.shared);
      }
      const loss = await page.evaluate(render,{game:'voltage',data:paid});
      assert(loss.shared);
      assert.equal(loss.value,'-11,200 点');
      console.log(name,'adjacent scores, ranked ties, literal names and combined ron payments passed');
    } finally { await browser.close(); }
  }
});
