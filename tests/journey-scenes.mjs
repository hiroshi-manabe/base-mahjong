import assert from 'node:assert/strict';

// Force the placements that a live match cannot guarantee. Use the compiled
// story and ticket renderer with detached DOM and in-memory host operations.
export async function checkJourneyScenes(page) {
  const events = await page.evaluate(async () => {
    const {loadGame} = await import('/src/games/registry.js');
    const {modeRoster,modeKey,freeRoster} = await import('/src/games/roster.js');
    const game = await loadGame('journey');
    const {default:story} = await game.modes.find(m=>m.id==='story').load();
    const layer = document.createElement('div');
    const events = {};
    let state = {}, spec, applied = 0, owner, members, savedRoster;
    const storage = {getItem:key=>key===modeKey(game,'story') ?
      JSON.stringify({version:1,roster:savedRoster}) : null};
    const progress = {
      read:()=>structuredClone(state),
      save(next) {
        state = structuredClone(next);
        savedRoster = structuredClone(members.snapshot());
      },
      applyResult(id,next) {
        if (id !== String(++applied)) throw Error('Duplicate or mismatched result');
        progress.save(next);
        return true;
      },
    };
    async function mount(rank,characterId,suspended=false) {
      owner?.abort();
      owner = new AbortController();
      const result = rank && {status:'finished',matchId:String(applied+1),player:{rank,score:25700},
        standings:[{id:0,rank,score:25700},{id:2,characterId,rank:3}],hands:[{}]};
      members = modeRoster(game,storage,'story',savedRoster,!savedRoster && !!state.chapter);
      await story({layer,progress,roster:members.roster,players:game.players,signal:owner.signal,
        entry:characterId?'challenge':'start',params:characterId?{characterId}:{},
        matches:{result,suspended,play(options,next) {
          spec = options;
          progress.save(next);
          owner.abort();
          return true;
        }}});
      return layer.firstElementChild.dataset.scene;
    }
    async function click(action) {
      spec = null;
      const old = layer.firstElementChild;
      layer.querySelector('[data-journey='+action+']').click();
      for (let i=0;i<100;i++) {
        if (spec || old!==layer.firstElementChild) return spec;
        await Promise.resolve();
      }
      throw Error('No response to '+action);
    }

    function checkAccess(stage,guest,unlocked) {
      const access = freeRoster(game,storage);
      for (const id of ['rin','gaku']) {
        const {visibility,playable,opponent} = access(id);
        const expected = guest || unlocked ? 'visible' : id==='rin' ? 'silhouette' : 'hidden';
        if (visibility!==expected || playable!==unlocked || opponent!==unlocked)
          throw Error(stage+' incorrect free-play access for '+id);
      }
      if (savedRoster.party.join() !== (guest ? 'rin' : '')) throw Error(stage+' incorrect party');
    }
    async function challenge(id) {
      const before = state.scene;
      await mount(null,id);
      const {player,opponents} = await click('play');
      if (opponents[1] !== id || new Set([player,...opponents]).size !== 4) throw Error('Invalid seats for '+id);
      const access = freeRoster(game,storage);
      if (!access(player).playable || opponents.some(rival=>!access(rival).opponent))
        throw Error('Challenge used a locked seat for '+id);
      await mount(2,id);
      if (state.scene !== before || state.challenges[id].rivalRank !== 3 || state.challenges[id].rank !== 2)
        throw Error('Challenge overwrote chapter or lost result for '+id);
    }
    const player = () => layer.querySelector('[data-player]').dataset.player;
    events.start = await mount();
    checkAccess('night',false,false);
    for (const action of ['continue','talk']) {
      await click('talk');
      await click(action);
      await click('continue');
    }
    events.night = [(await click('play')).theme,await mount(2),(await click('retry')).theme,await mount(1)];
    checkAccess('cleared',false,false);
    for (const {id} of game.players) if (members.roster.get(id).opponent) await challenge(id);
    events.cleared = [await mount(),Object.keys(state.challenges).length];
    await click('next');
    checkAccess('dawn',true,false);
    events.dawn = [state.chapter,player()];
    const dawn = structuredClone(state);
    await click('talk');
    await click('continue');
    events.dawn.push(player(),(await click('play')).theme,await mount(3));
    checkAccess('retry',true,false);
    await click('talk');
    await click('swap');
    await challenge('minato');
    events.swap = [await mount(),player()];
    await click('talk');
    await click('swap');
    events.swap.push(player());
    await click('talk');
    await click('swap');
    const match = await click('retry');
    events.seats = [match.player,...match.opponents];
    events.suspended = [await mount(null,null,true),player()];
    checkAccess('suspended',true,false);
    events.win = [await mount(1),state.handsPlayed];
    checkAccess('ending',true,true);
    const ending = structuredClone(state);
    for (const id of ['rin','gaku']) await challenge(id);
    await mount();
    await click('restart');
    events.restart = [state.chapter,await mount(),player(),Object.keys(state.challenges).length];
    if ('player' in state || 'seats' in state) throw Error('Restart kept the previous seats');
    checkAccess('restart',false,true);
    // Bookmarks written before roster support resume directly at a pause.
    for (const old of [dawn,ending]) {
      state = old;
      savedRoster = undefined;
      await mount();
      checkAccess('old '+old.scene,true,old.scene==='ending');
    }
    // Progress and in-flight games written by the pre-scripted trial.
    state = {chapter:2,scene:'retry',seats:['minato','rin','gaku','mio']};
    savedRoster = undefined;
    events.legacy = [await mount(null,null,true),!!layer.querySelector('[data-journey=resume]'),await mount(1)];
    checkAccess('old match',true,true);
    state = {chapter:1,scene:'cleared'};
    savedRoster = undefined;
    events.legacy.push(await mount());
    checkAccess('old cleared',false,false);
    owner.abort();
    return events;
  });
  assert.deepEqual(events,{
    start:'station',night:['night','retry','night','cleared'],cleared:['cleared',4],
    dawn:[2,'minato','minato','dawn','retry'],swap:['retry','rin','minato'],
    seats:['rin','minato','gaku','mio'],suspended:['station','rin'],win:['ending',4],
    restart:[1,'station','minato',6],legacy:['station',true,'ending','cleared'],
  });
}
