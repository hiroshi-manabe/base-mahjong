import { compileStory } from '../../scripts/story-compiler.mjs';
import { storyMode } from '../../src/games/story-runner.js';
import { copyData } from '../../src/games/mode-session.js';

// Load the real compiled mix-ins without importing the browser's DOM renderer.
export async function program(source, {module='rail.story',entries=['start'],matches}={}, players) {
  const code = compileStory(source,module,entries,players,matches && Object.keys(matches))
    .replace('"/src/games/story.js"', '"data:text/javascript,export function defineStory(p){return p}"');
  return (await import('data:text/javascript,' + encodeURIComponent(code))).default;
}

export function reader(script, options = {}) {
  const state = {saved:{},writes:0,plays:[],frames:[]};
  function save(next) {
    state.saved = copyData(next);
    state.writes++;
    return true;
  }
  const run = storyMode(script,{
    render(ctx,frame) { state.frames.push({...frame,view:copyData(ctx.view),signal:ctx.signal}); },
    ...options,
  });
  state.mount = async ({params={},matches={},applyResult}={})=>{
    state.controller?.abort();
    state.controller = new AbortController();
    await run({entry:'start',params,signal:state.controller.signal,
      progress:{read:()=>copyData(state.saved),save,applyResult},
      matches:{play(spec,next) { state.plays.push(spec); return save(next); },...matches},
      navigation:{canOpen:id=>id==='notebook',open(...args) { state.child = args; return true; },
        close() { state.closed = true; }},
    });
    return state.frames.at(-1);
  };
  // Supply just the player's rank to a declarative story at a match pause.
  // Scoring, opponents' placements and the browser are outside this test.
  state.finish = (mode,rank)=>{
    const player = {id:0,rank};
    const result = {matchId:mode.id+'-'+state.plays.length,player,standings:[player]};
    return state.mount({matches:{definitions:mode.matches,result},applyResult(id,next) {
      if (id !== result.matchId) throw Error('Unexpected result '+id);
      return save(next);
    }});
  };
  return state;
}
