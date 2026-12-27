import postcss from 'postcss';

// Only this build-time adapter knows the markup. Seat predicates apply to
// the owner, even when a work styles a child such as the name or the meter.
const badge = {
  badge:'', portrait:' .portrait', identity:' .seat-text', role:' .seat-role',
  relation:' .seat-role span:not(.wind)', wind:' .wind', name:' .seat-name',
  style:' .seat-style', declaration:' :is(.riichi-pin,.seat-declaration)',
  meter:' .badge-meter', track:' .badge-meter i', fill:' .badge-meter i b',
  meterLabel:' .badge-meter small', meterValue:' .badge-meter strong',
};
const scores = {
  score:'', points:' .table-score', scoreIdentity:' .seat-identity',
  scoreName:' .seat-label', scoreWind:' .wind',
};
const seats = {
  self:'.seat-0', right:'.seat-1', far:'.seat-2', left:'.seat-3',
  sides:':is(.seat-1,.seat-3)', opponents:':not(.seat-0)', active:'.current',
};
const controls = {
  menu:'[data-cmd="table-menu"]', scenario:'[data-cmd="scenario"]',
  suspend:'[data-cmd="suspend"]', autoWin:'[data-pref="autoWin"]',
};
const rail = {
  rail:'', brand:' .rail-name', format:' .table-type', notice:' .rail-notice',
  tools:' .rail-tools', preferences:' .rail-prefs', tool:' .rail-tool',
  control:' [data-control] button', railButton:' button', preference:' .rail-prefs button',
  switchMark:' .rail-prefs button i', switchValue:' .rail-prefs button small',
  menu:' .rail-tools .rail-tool[data-cmd="table-menu"]', menuIcon:' [data-cmd="table-menu"] .icon',
  menuGlyph:' [data-cmd="table-menu"] .icon svg', scenario:' [data-cmd="scenario"]',
  scenarioIcon:' [data-cmd="scenario"] .icon', scenarioValue:' [data-cmd="scenario"] b',
  scenarioLabel:' [data-cmd="scenario"] span', menuLabel:' [data-cmd="table-menu"] span:last-child',
  roundReadout:' [data-readout="round"]', credit:' [data-readout="credit"]', peek:' [data-readout="seats"]',
};
const rack = {
  rack:'', tray:' .rack-pieces', heading:' .rack-header', prompt:' .turn-message',
  footer:' .rack-foot', actionGroup:' .call-actions', action:' .call-btn', confirm:' [data-confirm-discard]',
  handStatus:' .hand-state', waits:' .hand-state .waits', preview:' .wait-preview',
  safety:' .safe-winds', choice:' .hand-tile', selectedTile:' .hand-tile[aria-pressed=true] .mj-tile',
};
const board = {
  surface:'.table-surface', felt:'#felt', frame:'.inner-frame',
  indicatorPanel:'.dora', indicators:'.dora .dora-line', indicator:'.dora .dora-line .mj-tile',
  slot:'.dora .dora-slot', inspect:'.dora .board-label', inspectIcon:'.dora .board-label svg',
  inspectButton:'.dora .dora-inspect', inspectLabel:'.dora .dora-inspect span',
  counters:'.table-counters', counter:'.table-counters span', stick:'.table-counters .stick',
  honba:'.table-counters .honba', deposit:'.table-counters .bet', depositCount:'.table-counters span:has(.bet)',
  remaining:'.display-remaining', remainingLabel:'.display-remaining small', remainingValue:'.display-remaining b',
  hub:'.compass-face', dial:'.compass-ring', round:'.round-display',
  roundName:'.round-display b', countPanel:'.round-display div', count:'.round-display strong',
  dice:'.hub-dice', die:'.hub-dice i', pip:'.hub-dice i b',
  latestFace:'.river .latest-tile .mj-tile__face:not(.winning-source)',
};
const common = {
  focus:':focus-visible', hover:':hover', disabled:':disabled',
  checked:'[aria-checked=true]', pressed:'[aria-pressed=true]',
};
const states = {
  wind:{dealer:'.dealer'}, scoreWind:{dealer:'.dealer'}, points:{long:'.long-score'},
  tool:{secondary:':not([data-cmd="table-menu"])'}, control:controls, preference:{autoWin:controls.autoWin},
  tray:{empty:':not(:has(.own-melds:not(:empty)))', melds:':has(.own-melds:not(:empty))'},
  footer:{actions:':has(.call-btn)', riichiOnly:':has(.call-btn[data-cmd=riichi]:only-child)'},
  handStatus:{warning:':has(.warning)', waiting:':has(.waits)',
    simple:':has(>span:nth-child(2):last-child:not(.warning)):not(:has(button,.mj-tile))'},
  action:{win:'.win', ordinary:':not(.win)', pass:'.pass', primary:'.primary', riichi:'[data-cmd=riichi]', solo:':only-child'},
  actionGroup:{right:'[data-placement=right]', many:':has(:nth-child(5))'},
  choice:{preview:'[data-ready]'}, die:{last:':last-child'},
};
const contexts = {
  three:':has(#felt[data-sanma])', four:':has(#felt:not([data-sanma]))',
  winning:':has(.call-btn.win)', revealed:':is([data-show-seats],:has(.seat-declaration))',
  exhausted:':has([data-wall-empty])', rightMeld:':has(.opponent-hand.seat-1 .meld-piece)',
};

function selector(input, node) {
  const invalid = () => { throw node.error('Invalid table.parts selector ' + input); };
  const [base, pseudo, ...rest] = input.split('::');
  if (rest.length || (pseudo !== undefined && !['before','after'].includes(pseudo))) invalid();
  const [part, ...flags] = base.split(':');
  if (new Set(flags).size !== flags.length) invalid();
  const take = (options) => flags.filter(f => Object.hasOwn(options,f)).map(f => {
    flags.splice(flags.indexOf(f),1);
    return options[f];
  }).join('');
  const has = key => take({[key]:'yes'});
  let root = 'body[data-game] #match-screen #table[data-parts]' + take(contexts);
  let target = '';
  if (part === 'table') {
    const avatar = flags.find(f => /^avatar\([a-z0-9_-]+\)$/.test(f));
    if (avatar && has(avatar)) root += ':has(.nameplate.seat-0[data-avatar="'+avatar.slice(7,-1)+'"])';
  } else if (Object.hasOwn(badge,part)) {
    target = ':is(#felt,#rack) .nameplate' + take(seats) + take({
      powered:':has(.badge-meter i)', plain:':not(:has(.badge-meter i))', placed:'[data-badge-placement]',
    }) + badge[part];
  } else if (Object.hasOwn(scores,part)) {
    target = '#felt .compass-face .center-seat' + take(seats) + scores[part];
  } else if (Object.hasOwn(rail,part)) {
    target = '#game-rail' + rail[part];
    if (part === 'control' && has('topRight')) target = '#game-rail [data-control][data-edge=topRight] button';
  } else if (Object.hasOwn(rack,part)) {
    target = '#rack';
    if (part === 'handStatus' && flags.includes('simple')) target += ':not(:has(.call-btn,.wait-preview:not([hidden])))';
    if (part === 'action') target += take({
      riichiOnly:' .rack-foot:has(.call-btn[data-cmd=riichi]:only-child)',
      many:' .call-actions:has(:nth-child(5))', right:' .call-actions[data-placement=right]',
      winChoice:' .call-actions:not([data-placement]):has(.win):has([data-cmd=riichi])',
    });
    if (part === 'safety' && has('preview')) target += ' .hand-tile[data-ready]:has(.safe-winds)';
    target += rack[part];
  } else if (Object.hasOwn(board,part)) {
    target = board[part];
    if (part === 'pip' && has('last')) target = '.hub-dice i:last-child b';
    if (part === 'remainingValue' && has('late')) target = '.display-remaining.late b';
    if (!['surface','felt'].includes(part)) target = '#felt '+target;
  } else invalid();
  target += take(states[part] ?? {}) + take(common);
  if (flags.length) invalid();
  return root + (target ? ' '+target : '') + (pseudo ? '::'+pseudo : '');
}

const names = {
  '--tile-width':'--tile-w', '--hand-width':'--work-hand', '--rail-height':'--toolbar-height',
  '--cloth':'--cloth', '--back':'--back', '--serif':'--serif',
  '--name-length':'--letters', '--power':'--charge', '--power-step':'--unit',
};
const properties = /^(?:align|aspect-ratio|background|border|bottom|box|clip-path|color|column-gap|content|display|filter|flex|font|gap|grid|height|inset|isolation|justify|left|letter-spacing|line-height|margin|mask|max-height|max-width|min-height|min-width|object|opacity|order|outline|overflow|padding|place|pointer-events|position|right|rotate|row-gap|scale|text|top|transform|translate|vertical-align|visibility|white-space|width|word|writing-mode|z-index)(?:-[a-z]+)*$/;
function declaration(node, asset) {
  const {prop, value, important} = node;
  const custom = /^--part-[\w-]+$/.test(prop);
  if (!custom && !properties.test(prop) && !['--tile-width','--hand-width','--rail-height'].includes(prop))
    throw node.error('Invalid table.parts property '+prop);
  if (value === 'creditUnit()' && prop === 'content') return 'content:attr(data-unit)'+(important?' !important':'')+';';
  if (/[{};@\\<>]|\/\*|(?:image-set|image|src|paint|attr|element)\s*\(/i.test(value))
    throw node.error('Invalid table.parts value');
  const image = /url\(\s*(['"]?)(\.\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(?:svg|png|webp|jpe?g|avif))\1\s*\)/gi;
  if (/url\s*\(/i.test(value.replace(image,''))) throw node.error('Expected a local table.parts image');
  const resolved = value.replace(/var\(\s*(--[\w-]+)/gi, (_,name) => {
    if (name.startsWith('--part-') || Object.hasOwn(names,name)) return 'var('+(names[name] ?? name);
    throw node.error('Unknown table.parts variable '+name);
  }).replace(image, (_, quote, file) => 'url("'+asset(file)+'")');
  return (names[prop] ?? prop)+':'+resolved+(important?' !important':'')+';';
}

// Parse once at build time and emit only the supported subset. Do not
// interpolate author selectors, at-rules or raw PostCSS formatting.
export function compileParts(css, asset) {
  const emit = (parent, media = false) => parent.nodes.map(node => {
    if (node.type === 'comment') return '';
    if (!media && node.type === 'atrule' && node.name === 'media' && node.nodes) {
      if (node.params.split(/ +and +/).every(term =>
        /^\((?:orientation: *(?:portrait|landscape)|(?:(?:min|max)-)?(?:width|height): *\d{1,5}px)\)$/.test(term)))
        return '@media '+node.params+'{'+emit(node,true)+'}';
    }
    if (node.type !== 'rule') throw node.error('Expected a flat table.parts rule');
    const targets = node.selectors.map(s => selector(s,node));
    const body = node.nodes.map(child => {
      if (child.type === 'comment') return '';
      if (child.type !== 'decl') throw child.error('Expected a table.parts declaration');
      return declaration(child,asset);
    });
    return targets.join(',')+'{'+body.join('')+'}';
  }).join('\n');
  return emit(postcss.parse(css));
}
