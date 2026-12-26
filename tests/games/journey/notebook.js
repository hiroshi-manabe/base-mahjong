import { station } from './station.js';

// This second mode takes only the story's summary, leaving its own save
// and match history independent of the calling mode.
export default function notebook(ctx) {
  const {chapter,played,wins,temporary} = ctx.params;
  if (![1,2].includes(chapter) || !Number.isInteger(played) || !Number.isInteger(wins))
    throw Error('Invalid journey summary');
  station(ctx,{
    scene:'notebook', chapter, title:'旅の手帳',
    detail:`
      <p>${chapter === 1 ? '星待駅の待合室。壁に掛かった古時計は、さっきから一分も進んでいない。'
        : '朝凪行きの食堂車。珈琲の香りに混じって、かすかに潮の匂いがする。'}</p>
      <div class="j-goal">物語での対局${temporary ? '（未保存分あり）' : ''}</div>
      <dl>
        <div><dt>対局数</dt><dd>${played}</dd></div>
        <div><dt>１位</dt><dd>${wins}</dd></div>
        <div><dt>１位率</dt><dd>${played ? Math.round(wins*100/played)+'%' : '―'}</dd></div>
      </dl>`,
    buttons:[],
  });
}
