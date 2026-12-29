import { readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { normalizePath, parseSync } from 'vite';
import { matchFormats } from '../src/games/mode-session.js';

const namePattern = /^[\p{L}\p{M}\p{N}_-]+$/u;
const nameOK = name => namePattern.test(name) && !Object.hasOwn(Object.prototype,name);
const arities = {bg:1, bgm:1, se:1, face:2, hide:1, fade:1, match:1, mode:2, end:0,
  reveal:1, recruit:1, dismiss:1};
const bindings = 'progress,result,rank,params,players,roster,entry,signal,view,statistics,layer';

// A script can serve several entries or modes. Use the same declarations
// and source locations in the author's check and Vite's module loader.
export function registeredStories({games,files}, root) {
  const scripts = new Map();
  for (const [id,game] of Object.entries(games)) {
    for (const mode of game.modes ?? []) {
      if (!mode.module?.endsWith('.story')) continue;
      const file = normalizePath(join(dirname(files[id]),mode.module));
      if (!scripts.has(file)) {
        const name = normalizePath(relative(root,file));
        const entries = [], matches = [];
        scripts.set(file,{entries,matches,compile:async ()=>
          compileStory(await readFile(file,'utf8'),name,entries,game.players,matches)});
      }
      const script = scripts.get(file);
      script.entries.push(...mode.entries);
      script.matches.push(...Object.keys(mode.matches ?? {}));
    }
  }
  return scripts;
}

// Parse each possible closing line with the build's JS parser. A } inside
// an object, regular expression, template string or comment cannot end a mix-in.
function mixin(lines, start, fail) {
  let code = 'async function run(ctx){const {' + bindings + '}=ctx;' +
    lines[start].slice(lines[start].indexOf('{')+1);
  let diagnostic;
  for (let i=start; i<lines.length; i++) {
    if (i>start) code += '\n' + lines[i];
    if (!lines[i].includes('}')) continue;
    const {program,errors} = parseSync('story.js', code, {showSemanticErrors:true});
    if (!errors.length) {
      const [fn,...extra] = program.body;
      if (extra.length) fail(i+1,'Unexpected code after js block');
      return {run:code.slice(0,fn.end), end:i};
    }
    // A complete inner block can still need a following catch, initializer,
    // etc. Keep its first real diagnostic only if no later close parses.
    const error = errors.find(e=>!e.message.includes('EOF'));
    if (error && (!diagnostic || diagnostic.message.startsWith('Unterminated'))) {
      const offset = error.labels.at(-1)?.start ?? 0;
      diagnostic = {line:start + code.slice(0,offset).split('\n').length, message:error.message};
    }
  }
  if (diagnostic) fail(diagnostic.line,'JavaScript: ' + diagnostic.message);
  fail(start+1,'Unclosed js block');
}

// Double-quoted strings use JSON escapes. Keep punctuation separate for
// select, so a comma inside a choice or a command argument stays literal.
function tokens(source, invalid) {
  const result = [];
  const term = /\s*(,|(?:"(?:\\.|[^"\\])*"|[^\s",]+)(?=\s|,|$))/y;
  while (term.lastIndex < source.length) {
    const match = term.exec(source);
    if (!match) invalid('Invalid argument or quoted string');
    result.push(match[1]);
  }
  return result;
}

function instruction(raw, line, fail) {
  const invalid = message => fail(line,message);
  const literal = term => {
    let value;
    try { value = JSON.parse(term); } catch { invalid('Invalid literal ' + term); }
    if (!(value === null || Number.isFinite(value) || typeof value==='string' || typeof value==='boolean'))
      invalid('Expected a string, number, boolean or null');
    return value;
  };
  const quoted = term => {
    if (!term?.startsWith('"')) invalid('Expected double-quoted text');
    return literal(term);
  };
  const target = term => {
    if (!term?.startsWith('*') || !nameOK(term.slice(1))) invalid('Expected *label');
    return term.slice(1);
  };
  if (raw.endsWith('@')) return {op:'say', text:raw.slice(0,-1)};
  const [name,...args] = tokens(raw,invalid);
  if (name==='select') {
    const choices = [];
    if (args.length % 4 !== 3) invalid('Expected select "text", *label, ...');
    for (let i=0; i<args.length; i+=4) {
      if (args[i+1]!==',' || i>0 && args[i-1]!==',') invalid('Missing comma in select');
      choices.push({text:quoted(args[i]),target:target(args[i+2])});
    }
    return {op:'select',choices};
  }
  if (name==='if') {
    const [path,operator,rhs,jump,to] = args;
    if (args.length!==5 || !path.split('.').every(nameOK) || jump!=='goto' ||
        !['==','!=','<','<=','>','>='].includes(operator))
      invalid('Expected if path == value goto *label');
    return {op:'if',path,operator,value:literal(rhs),target:target(to)};
  }
  if (name==='set') {
    const [key,value] = args;
    if (args.length!==2 || !nameOK(key) || key==='_story') invalid('Expected set key literal');
    return {op:'set',key,value:literal(value)};
  }
  if (name==='chapter') {
    if (![2,3].includes(args.length)) invalid('Expected chapter "number" "title" ["goal"]');
    return {op:'command',name,args:args.map(quoted)};
  }
  if (!nameOK(name) || name==='js' || args.includes(',')) invalid('Invalid command ' + name);
  if (name==='goto' || name==='say') {
    if (args.length!==1) invalid('Expected one argument to ' + name);
    return name==='goto' ? {op:name,target:target(args[0])} : {op:name,text:quoted(args[0])};
  }
  if (Object.hasOwn(arities,name) && args.length!==arities[name] ||
      ['show','unlock'].includes(name) && ![1,2].includes(args.length)) invalid('Wrong argument count for ' + name);
  if (name==='end') return {op:name};
  const values = args.map(arg=>arg.startsWith('"') ? quoted(arg) : arg);
  if (name==='unlock' && values.length===2 && !['playable','opponent','both'].includes(values[1]))
    invalid('Expected playable, opponent or both');
  if (name==='match') {
    if (!nameOK(values[0])) invalid('Expected a match ID');
    return {op:name,id:values[0]};
  }
  if (name==='fade' && (!/^\d+$/.test(values[0]) || !Number.isSafeInteger(Number(values[0]))))
    invalid('Expected fade duration in milliseconds');
  return {op:'command',name,args:values};
}

export function compileStory(source, filename, entries=[], players, matchIds) {
  const fail = (line,message) => { throw new Error(filename + ':' + line + ': ' + message); };
  const lines = source.split(/\r\n?|\n/);
  const labels = Object.create(null);
  const ops = [];
  let options, lastLabel;
  for (let i=0; i<lines.length; i++) {
    const raw = lines[i].trim();
    const line = i+1;
    if (!raw || raw.startsWith(';')) continue;
    if (raw.startsWith('*')) {
      const name = raw.slice(1);
      if (!nameOK(name)) fail(line,'Invalid label ' + raw);
      if (Object.hasOwn(labels,name)) fail(line,'Duplicate label ' + raw);
      labels[name] = ops.length;
      lastLabel = line;
    } else if (/^use(?:\s|$)/.test(raw)) {
      const path = /^use\s+"(\.\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.m?js)"$/.exec(raw);
      if (!path || options || lastLabel) fail(line,'Expected one use "./options.js" before the first label');
      options = path[1];
    } else {
      if (!lastLabel) fail(line,'Expected *label before the first instruction');
      if (/^js\s*\{/.test(raw)) {
        const {run,end} = mixin(lines,i,fail);
        ops.push({op:'js',line,run});
        i = end;
      } else ops.push({line,...instruction(raw,line,fail)});
    }
  }
  if (!ops.length || ops.at(-1).line < lastLabel) fail(lastLabel ?? 1,'Expected an instruction after *label');
  function checkTarget(name,line) {
    if (!Object.hasOwn(labels,name)) fail(line,'Unknown label *' + name);
  }
  for (const entry of entries) checkTarget(entry,1);
  for (const op of ops) {
    // A use module can provide additional match factories at run time.
    if (op.op==='match' && !options && matchIds && !matchFormats.includes(op.id) && !matchIds.includes(op.id))
      fail(op.line,'Unknown match '+op.id);
    if (players && ['reveal','unlock','recruit','dismiss'].includes(op.name) &&
        !players.some(p=>p.id===op.args[0])) fail(op.line,'Unknown character '+op.args[0]);
    if (op.target) checkTarget(op.target,op.line);
    for (const choice of op.choices ?? []) checkTarget(choice.target,op.line);
  }
  const code = ops.map(op=>op.op==='js'
    ? '{op:"js",line:' + op.line + ',run:' + op.run + '}'
    : JSON.stringify(op)).join(',\n');
  return 'import { defineStory } from "/src/games/story.js";\n' +
    (options ? 'import options from ' + JSON.stringify(options) + ';\n' : '') +
    'export default defineStory({file:' + JSON.stringify(filename) + ',labels:' + JSON.stringify(labels) +
    ',ops:[\n' + code + '\n]}' + (options ? ', options' : '') + ');\n';
}
