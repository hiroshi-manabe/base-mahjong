import { validateReadouts } from './table-readouts.js';
import { actionTypes, validateActionLayout } from './action-layout.js';
import { validateRack } from './rack-options.js';
import { validateWaitPanel } from './wait-panel.js';
import { validateDisplay } from './display-options.js';
import { validateControls } from './control-layout.js';
import { validateGeometry } from './geometry-options.js';
import { validAnnouncements } from './announcement-policy.js';
import { validateRendering } from './render-options.js';
import { isImage } from './screens.js';
import { validateWinEffects } from './win-effect-options.js';
import { validateStageEffects } from './stage-options.js';
import { handEffectKeys, validateDiscardHand } from './discard-hand-options.js';
import { validateAssists } from './assist-options.js';

export { actionTypes };

// A priority list only changes order. Even a partial author list can never
// suppress a legal decision (including pass), or create a new one.
export function actionOrder(priority = []) {
  return [...priority, ...actionTypes.filter(type => !priority.includes(type))];
}

const presets = {
  projection: ['auto','parallel','perspective'],
  orientation: ['auto','landscape','portrait'],
  wall: ['off','count','tiles'],
  opponentTedashi: ['random','actual','center'],
  callSelection: ['buttons','hand','both'],
  controls: ['top','sides','bottom','corners'],
  payments: ['seats','list'],
  standings: ['seats','list'],
};
const bounded = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const pair = v => Array.isArray(v) && v.length === 2;

export function validateTable(table, fields, fail, people) {
  fields(table, 'table', [...Object.keys(presets), 'resolution', 'announcements', 'actionOrder', 'actionImages', 'announcementImages', 'layout', 'wallOptions', 'rendering', 'skin', 'parts', 'readouts', 'effects', 'assists', 'display', 'waitPanel', 'rack', 'actionLayout', 'controlLayout', 'geometry']);
  if ('parts' in table && (typeof table.parts !== 'string' || !/^\.\/(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.css$/.test(table.parts))) fail('table.parts');
  if ('readouts' in table) validateReadouts(table.readouts, fields, fail);
  if ('waitPanel' in table) validateWaitPanel(table.waitPanel, fields, fail);
  if ('rack' in table) validateRack(table.rack, fields, fail);
  if ('actionLayout' in table) validateActionLayout(table.actionLayout, fields, fail);
  if ('display' in table) validateDisplay(table.display, fields, fail);
  if ('controlLayout' in table) validateControls(table.controlLayout, fail);
  if ('geometry' in table) validateGeometry(table.geometry, fail);
  if ('assists' in table) validateAssists(table.assists, fields, fail);
  if ('effects' in table) {
    const effects = table.effects;
    fields(effects,'table.effects',['win','available','cutins','stick','dora','drawWaits','transfer','detail',...handEffectKeys]);
    validateWinEffects(effects,fields,fail);
    validateStageEffects(effects,fields,fail);
    for (const key of handEffectKeys)
      if (key in effects) validateDiscardHand(effects[key],fields,fail,people,key);
    if ('drawWaits' in effects && !['off','active','replace','all'].includes(effects.drawWaits)) fail('table.effects.drawWaits');
    if ('transfer' in effects && !['static','count','flow'].includes(effects.transfer)) fail('table.effects.transfer');
    if ('detail' in effects && !['full','self','reduced'].includes(effects.detail)) fail('table.effects.detail');
  }
  if ('skin' in table) {
    const colors = ['panel','text','muted','edge','accent','hub','ink','turn','emphasis'];
    const skin = table.skin;
    fields(skin,'table.skin',[...colors,'images','frame']);
    if ('frame' in skin && !['glass','bevel'].includes(skin.frame)) fail('table.skin.frame');
    for (const key of colors)
      if (key in skin && (typeof skin[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(skin[key]))) fail('table.skin.'+key);
    if ('images' in skin) {
      fields(skin.images,'table.skin.images',['rail','rack','hub','seat','texture']);
      for (const [key,path] of Object.entries(skin.images))
        if (!isImage(path)) fail('table.skin.images.'+key);
    }
  }
  for (const key of ['actionImages', 'announcementImages']) {
    if (!(key in table)) continue;
    const types = key === 'actionImages' ? actionTypes : ['chi','pon','kan','riichi','ron','tsumo'];
    fields(table[key], 'table.' + key, types);
    for (const [type, path] of Object.entries(table[key])) {
      if (!isImage(path)) fail('table.' + key + '.' + type);
      if (key === 'announcementImages') {
        const mode = ['ron','tsumo'].includes(type) ? 'win' : type === 'riichi' ? type : 'call';
        if (!table.announcements?.[mode]) fail('table.announcements.' + mode);
      }
    }
  }
  if ('rendering' in table) validateRendering(table.rendering, fields, fail);
  for (const [key, values] of Object.entries(presets)) {
    if (key in table && !values.includes(table[key])) fail('table.' + key);
  }
  if ('resolution' in table) {
    fields(table.resolution, 'table.resolution', ['landscape','portrait']);
    if (!Object.keys(table.resolution).length) fail('table.resolution');
    for (const [key, size] of Object.entries(table.resolution)) {
      if (!pair(size) || !bounded(size[0],320,4096) || !bounded(size[1],285,4096) ||
          (key === 'landscape' ? size[0] <= size[1] : size[1] <= size[0])) fail('table.resolution.' + key);
    }
  }
  if ('announcements' in table && !validAnnouncements(table.announcements)) fail('table.announcements');
  if ('actionOrder' in table) {
    const order = table.actionOrder;
    if (!Array.isArray(order) || new Set(order).size !== order.length ||
        order.some(t => !actionTypes.includes(t))) fail('table.actionOrder');
  }
  if ('layout' in table) {
    const layout = table.layout;
    fields(layout,'table.layout',['toolbar','hand','hub','edge','actions','scores','surface','labels','callFocus']);
    if ('surface' in layout && !['panels','continuous'].includes(layout.surface)) fail('table.layout.surface');
    if ('labels' in layout && !['seats','hub'].includes(layout.labels)) fail('table.layout.labels');
    if ('callFocus' in layout && typeof layout.callFocus !== 'boolean') fail('table.layout.callFocus');
    for (const [k, [min,max]] of Object.entries({toolbar:[38,70],hand:[30,96],edge:[4,24]}))
      if (k in layout && !bounded(layout[k],min,max)) fail('table.layout.'+k);
    if ('hub' in layout && (!pair(layout.hub) || !bounded(layout.hub[0],170,320) ||
        !bounded(layout.hub[1],70,180))) fail('table.layout.hub');
    if ('scores' in layout && !['seat','front'].includes(layout.scores)) fail('table.layout.scores');
    if ('actions' in layout && !['rack','floating'].includes(layout.actions)) fail('table.layout.actions');
  }
  if ('wallOptions' in table) {
    const wall = table.wallOptions;
    fields(wall,'table.wallOptions',['start','direction','unit','insets','perspective','actionOverlap','markNext']);
    if ('markNext' in wall && typeof wall.markNext !== 'boolean') fail('table.wallOptions.markNext');
    if (table.wall !== 'tiles') fail('table.wallOptions requires wall: tiles');
    if ('start' in wall && !bounded(wall.start,0,67)) fail('table.wallOptions.start');
    if ('direction' in wall && !['clockwise','counterclockwise'].includes(wall.direction)) fail('table.wallOptions.direction');
    if ('unit' in wall && !bounded(wall.unit,8,44)) fail('table.wallOptions.unit');
    if ('perspective' in wall && !['standard','deep'].includes(wall.perspective)) fail('table.wallOptions.perspective');
    if ('actionOverlap' in wall && !bounded(wall.actionOverlap,0,32)) fail('table.wallOptions.actionOverlap');
    if ('insets' in wall && (!Array.isArray(wall.insets) || wall.insets.length !== 3 ||
        !wall.insets.every(n => bounded(n,4,400)))) fail('table.wallOptions.insets');
  }
}
