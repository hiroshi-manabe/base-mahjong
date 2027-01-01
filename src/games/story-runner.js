import { storyText, t } from '../i18n/index.js';
import { matchFormats, restoreModeResult } from './mode-session.js';

// Scenario files are compiled into ordinary ES modules. Only the host
// supplies executable code. The saved cursor contains JSON and label names.
function lookup(obj,key) {
  return obj != null && Object.hasOwn(obj,key) ? obj[key] : undefined;
}

// Substitutions are data even if a player name resembles another tag.
function expand(text,ctx) {
  return text.replace(/\{\{([\p{L}\p{M}\p{N}_.-]+)\}\}/gu,(_,path)=>{
    const value = path.split('.').reduce(lookup,ctx);
    return ['string','number','boolean'].includes(typeof value) ? String(value) : '';
  });
}

function condition(ctx,{path,operator,value}) {
  const actual = path.split('.').reduce(lookup,ctx);
  switch (operator) {
    case '==': return actual === value;
    case '!=': return actual !== value;
    case '>': return actual > value;
    case '<': return actual < value;
    case '>=': return actual >= value;
    case '<=': return actual <= value;
    default: throw Error('Unknown comparison');
  }
}

// Number pauses within their label. Inserting dialogue in an earlier
// scene or commands before a pause leaves the continuation intact.
function bookmarks({labels,ops}) {
  const points = new Map(), stops = new Map();
  const names = new Map(Object.entries(labels).map(([name,pc])=>[pc,name]));
  let label, step;
  for (const [pc,op] of ops.entries()) {
    if (names.has(pc)) { label = names.get(pc); step = 0; }
    if (!['say','select','match'].includes(op.op) && !(op.op==='command' && op.name==='mode')) continue;
    const kind = op.op==='match' ? 'match '+op.id : op.op==='command' ? 'mode '+op.args.join(' ') : op.op;
    const key = label+'/'+step+++'/'+kind;
    points.set(pc,key);
    stops.set(key,pc);
  }
  return {points,stops};
}

const builtins = {
  chapter({view},number,title,goal='') { view.chapter = {number,title,goal}; },
  reveal({roster},id) { roster.reveal(id); },
  unlock({roster},id,role) { roster.unlock(id,role); },
  recruit({roster},id) { roster.recruit(id); },
  dismiss({roster},id) { roster.dismiss(id); },
  bg({view},id) { view.bg = id; },
  show({view},id,position='center') {
    if (!['left','center','right'].includes(position)) throw Error('Invalid position '+position);
    view.actors[id] = {position,face:'normal'};
  },
  hide({view},id) { delete view.actors[id]; },
  face({view},id,face) {
    if (!lookup(view.actors,id)) throw Error('Unplaced actor '+id);
    view.actors[id].face = face;
  },
  bgm({view,effects},id) { view.bgm = id; effects?.music(id); },
  se({effects},id) { effects?.sound(id); },
};

export function storyMode(program, options) {
  const {labels,ops,file} = program;
  const starts = new Set(Object.values(labels));
  const {points,stops} = bookmarks(program);
  const version = options.version ?? 1;
  return async function run(host) {
    const {i18n,entry,params,signal,matches,navigation,statistics,layer,players,roster,prefs} = host;
    const { _story = {}, ...progress } = host.progress.read();
    // One mode shares flags across chapters. A rival's current page,
    // however, belongs only to the route that selected that rival.
    const route = JSON.stringify([entry,params]);
    const saved = lookup(_story,route);
    const view = saved?.view ?? {actors:{}};
    const art = host.art;
    const chapterStyle = {...host.chapterStyle,...options.chapterStyle};
    const custom = typeof options.assets === 'function' ? options.assets({art}) : options.assets;
    const assets = host.backgrounds
      ? {...custom,backgrounds:{...host.backgrounds,...custom?.backgrounds}} : custom ?? {};
    const effects = options.effects?.({layer,signal,assets,prefs});
    let pending = matches.result;
    const result = pending ?? (saved?.result ? restoreModeResult(saved.result) : null);
    const ctx = {i18n, entry,params,signal,layer,players,roster,prefs,navigation,statistics,progress,view,assets,formats:host.formats,
      helpers:options.helpers ?? {},art,chapterStyle,
      result,rank:result?.player.rank ?? null,effects };
    let pc = saved ? stops.get(saved.point) : lookup(labels,entry);
    let page, fade, text = saved?.text ?? '';
    signal.addEventListener('abort',()=>page?.abort(),{once:true});

    function snapshot(stop = true) {
      const slots = {..._story};
      if (stop) slots[route] = {version,point:points.get(pc),view,text,result};
      else delete slots[route];
      return {...progress,_story:slots};
    }

    // Advance the story and acknowledge a confirmed match in one write
    // at the first durable pause, even after a reload or a failed write.
    function commit(next) {
      if (signal.aborted) return false;
      const ok = pending ? host.progress.applyResult(pending.matchId,next) : host.progress.save(next);
      if (ok === false) return false;
      pending = null;
      return true;
    }

    async function show(choices, resume = false) {
      const current = page = new AbortController();
      const buttons = choices.map(({text,action})=>({text:expand(t(storyText(text)),ctx),choose() {
        if (signal.aborted || current.signal.aborted) return;
        current.abort();
        return execute(action);
      }}));
      await options.render({...ctx,signal:current.signal},{text,choices:buttons,resume});
      if (!current.signal.aborted && fade) effects?.fade(fade);
      fade = 0;
    }

    async function launch(id) {
      let spec = lookup(matches.definitions,id) ?? lookup(options.matches,id);
      if (spec == null && matchFormats.includes(id)) spec = {format:id};
      if (typeof spec === 'function') spec = await spec(ctx);
      if (!spec) throw Error('Unknown match '+id);
      if (signal.aborted) return;
      if (matches.play(spec,snapshot()) === false) throw Error('Match unavailable');
    }

    async function advance(restoring = false) {
      for (let count = 0; !signal.aborted; count++) {
        if (count >= 1000) throw Error('No story pause within 1000 instructions');
        const inst = ops[pc];
        switch (inst?.op) {
          case 'end':
          case undefined:
            if (commit(snapshot(false))) navigation.close();
            return;
          case 'goto': pc = labels[inst.target]; break;
          case 'if': pc = condition(ctx,inst) ? labels[inst.target] : pc+1; break;
          case 'set': progress[inst.key] = inst.value; pc++; break;
          case 'js': await inst.run(ctx); pc++; break;
          case 'command': {
            const {name,args} = inst;
            const custom = lookup(options.commands,name);
            if (!custom && name==='mode') {
              // Do not replace the last good page with a return address
              // if the target is missing or is already on the stack.
              if (!navigation.canOpen(...args)) throw Error('Mode unavailable');
              if (commit(snapshot()) && !navigation.open(...args)) throw Error('Mode unavailable');
              return;
            }
            if (!custom && name==='fade') fade = Number(args[0]);
            else {
              const run = custom ?? lookup(builtins,name);
              if (typeof run !== 'function') throw Error('Unknown command '+name);
              await run(ctx,...args);
            }
            pc++;
            break;
          }
          case 'match': {
            // A fresh call starts immediately. An interrupted call and a
            // second consecutive match require an explicit player action.
            if (!restoring && !pending) return launch(inst.id);
            if (!restoring && !commit(snapshot())) return;
            const resume = matches.suspended;
            return show([{text:resume?'対局を再開':'対局開始',
              action:()=>resume ? matches.resume() : launch(inst.id)}],resume);
          }
          case 'say':
          case 'select': {
            const say = inst.op==='say';
            text = say ? expand(storyText(inst.text),ctx) : '';
            const selection = say ? (!starts.has(pc+1) && ops[pc+1]) : inst;
            const choices = selection?.op==='select'
              ? selection.choices.map(c=>({text:c.text,action:()=>{ pc=labels[c.target]; return advance(); }}))
              : [{text:'次へ',action:()=>{ pc++; return advance(); }}];
            if (!restoring && !commit(snapshot())) return;
            return show(choices);
          }
          default: throw Error('Unknown instruction');
        }
      }
    }

    async function execute(action) {
      try { await action(); }
      catch (cause) {
        if (signal.aborted) return;
        const at = file+':'+(ops[pc]?.line ?? 1);
        const error = Error(at+' '+cause.message,{cause});
        if (!host.onError) throw error;
        host.onError(error);
      }
    }

    return execute(async ()=>{
      for (const id of Object.keys(matches.definitions ?? {})) {
        if (options.matches && Object.hasOwn(options.matches,id)) throw Error('Duplicate match '+id);
      }
      if (saved && (saved.version!==version || pc===undefined)) throw Error('Unknown story checkpoint');
      if (!saved && (pending || matches.suspended)) pc = lookup(labels,options.legacyMatch?.(ctx));
      if (pc===undefined || (pending || matches.suspended) && ops[pc]?.op!=='match')
        throw Error('Missing story entry or match continuation');
      if (roster?.legacy && options.migrateRoster) {
        await options.migrateRoster(ctx);
        // A restored page normally skips all commands before its bookmark.
        // Preserve a legacy table without a bookmark until it is confirmed.
        if (signal.aborted || saved && !pending && !commit(snapshot())) return;
      }
      if (view.bgm) effects?.music(view.bgm);
      if (pending || saved && ops[pc].op==='command') { pc++; return advance(); }
      return advance(!!saved || matches.suspended);
    });
  };
}
