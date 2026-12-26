import { station } from './station.js';

const cast = {
  1:['minato','mio','saku','hotaru'],
  2:['minato','rin','gaku','mio'],
};

function lineup({progress,params,entry,roster}) {
  // Start challenges with the original four. Challenging Minato in chapter
  // two would otherwise put Gaku in the player's seat before his unlock.
  const seats = [...cast[entry==='challenge' ? 1 : progress.chapter]];
  if (entry === 'challenge') {
    // If the chosen opponent normally plays as the traveller, swap them too.
    const index = seats.indexOf(params.characterId);
    if (index >= 0) seats[index] = seats[2];
    seats[2] = params.characterId;
  } else if (progress.chapter === 2 && progress.player === 'rin' && roster.has('rin')) {
    [seats[0],seats[1]] = [seats[1],seats[0]];
  }
  return seats;
}

function match(ctx) {
  const [player,...opponents] = ctx.progress.seats = lineup(ctx);
  return {player,opponents,format:'single',strength:'normal',statistics:'separate',
    theme:ctx.progress.chapter === 1 ? 'night' : 'dawn'};
}

export default {
  matches:{ train:match, rival:match },
  // Recover an unfinished table from the earlier hand-written JS version.
  legacyMatch:({entry})=>entry==='challenge' ? 'versus' : 'duel',
  // Restored pages skip the commands leading to their saved position.
  migrateRoster({progress,roster}) {
    if (progress.chapter !== 2) return;
    roster.recruit('rin');
    for (const id of ['rin','gaku']) {
      if (progress.scene === 'ending') roster.unlock(id);
      else roster.reveal(id);
    }
  },
  commands:{
    ticket({view,progress},scene,title) {
      Object.assign(view,{scene,title,stamp:'',goal:''});
      if (['cleared','retry','ending'].includes(scene)) progress.scene = scene;
    },
    goal({view},text) { view.goal = text; },
    stamp({view},text) { view.stamp = text; },
  },
  render(ctx,{text,choices,resume}) {
    const {view,progress,params,entry,players,signal,statistics,navigation} = ctx;
    const {chapter} = progress;
    const rival = entry==='challenge' && players.find(p=>p.id===params.characterId);
    const last = rival ? progress.challenges?.[rival.id] : progress;
    if (![1,2].includes(chapter) || last?.rank && (!Number.isInteger(last.rank) ||
        !Number.isInteger(last.score) || rival && !Number.isInteger(last.rivalRank)))
      throw Error('Invalid journey progress');
    const scene = resume ? 'station' : view.scene ?? 'station';
    const title = rival ? rival.name+'に挑戦' : view.title ?? '対局を再開';
    const story = document.createDocumentFragment();
    function line(tag,value,className) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      el.textContent = value;
      story.append(el);
    }
    if (text) line('p',text);
    if (last?.rank && !resume && (rival || scene!=='talk' && scene!=='station')) {
      line('strong',rival ? `${last.rank < last.rivalRank ? '勝利' : '敗北'}　あなた ${last.rank}位　${rival.name} ${last.rivalRank}位`
        : `最終順位　${last.rank}位　${last.score.toLocaleString('ja-JP')}点`);
    }
    if (view.stamp) {
      if (scene==='ending') line('div','フリー対局で凛と岳を選べます。','j-goal');
      line('div',view.stamp,'j-stamp');
    } else if (scene!=='talk') {
      const seats = resume ? progress.seats : lineup(ctx);
      const swap = chapter===2 && choices.length>1 && ctx.roster.has('rin');
      let goal = rival ? '一局戦で'+rival.name+'より上の順位を目指す' : view.goal;
      if (swap && !ctx.roster.get('rin').playable) goal = '１位ならフリー対局で凛と岳を選べます。';
      if (goal) line('div',goal,'j-goal');
      const list = document.createElement('dl');
      list.className = 'j-seats';
      for (const [i,id] of seats.entries()) {
        const item = document.createElement('div');
        const seat = document.createElement('dt'), name = document.createElement('dd');
        if (i===0) item.dataset.player = id;
        seat.textContent = ['あなた','下家','対面','上家'][i];
        name.textContent = players.find(p=>p.id===id).name;
        item.append(seat,name);
        list.append(item);
      }
      story.append(list);
      if (swap) line('div','「話す」から'+(seats[0]==='rin' ? '湊' : '凛')+'と交代できます。','j-hint');
    }
    const notebook = async () => {
      const {matches,temporary} = await statistics.read();
      if (signal.aborted) return;
      const wins = matches.filter(m=>m.standings[0].id===0).length;
      navigation.open('notebook','start',{chapter,played:matches.length,wins,temporary});
    };
    const primary = resume ? 'resume' : ({retry:'retry',cleared:'next',ending:'restart',talk:'continue'})[scene] ?? 'play';
    const secondary = scene==='talk' && chapter===2 ? 'swap' : 'talk';
    const buttons = choices.map((choice,i)=>[i===0 ? primary : secondary,choice.text,choice.choose]);
    if (scene!=='talk') buttons.push(['notebook','旅の手帳',notebook]);
    station(ctx,{scene,chapter,title,detail:story,buttons});
  },
};
