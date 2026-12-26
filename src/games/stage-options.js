import { isImage } from './screens.js';
import { validAudience, matchesAudience, validThreshold, meetsThreshold } from './win-effect-options.js';

const layouts = ['none','seat','banner','full'];
const events = ['riichi','call','win','large','yakuman'];

export function validateStageEffects(effects, fields, fail) {
  function image(spec,key) {
    if ('image' in spec && (!isImage(spec.image) || !spec.image.startsWith('./'))) fail(key+'.image');
  }
  if ('cutins' in effects) {
    const group = effects.cutins, key = 'table.effects.cutins';
    fields(group,key,[...events,'threshold','audience']);
    if ('threshold' in group && !validThreshold(group.threshold)) fail(key+'.threshold');
    if ('audience' in group && !validAudience(group.audience)) fail(key+'.audience');
    for (const event of events) {
      if (!(event in group)) continue;
      const spec = group[event];
      if (typeof spec === 'string') {
        if (!layouts.includes(spec)) fail(key+'.'+event);
        continue;
      }
      const path = key+'.'+event;
      fields(spec,path,['layout','image','audience']);
      if (!layouts.includes(spec.layout)) fail(path+'.layout');
      if ('audience' in spec && !validAudience(spec.audience)) fail(path+'.audience');
      image(spec,path);
    }
  }
  if ('stick' in effects) {
    const spec = effects.stick, key = 'table.effects.stick';
    fields(spec,key,['image','glow','motion']);
    image(spec,key);
    if ('glow' in spec && (typeof spec.glow !== 'string' || !/^#[a-f\d]{6}$/i.test(spec.glow))) fail(key+'.glow');
    if ('motion' in spec && !['slide','stamp','none'].includes(spec.motion)) fail(key+'.motion');
  }
  if ('dora' in effects) {
    const spec = effects.dora, key = 'table.effects.dora';
    fields(spec,key,['reveal','gold']);
    if ('reveal' in spec && !['flip','zoom','still'].includes(spec.reveal)) fail(key+'.reveal');
    if ('gold' in spec && typeof spec.gold !== 'boolean') fail(key+'.gold');
  }
}

// Missing call settings retain the original presentation. An explicit
// 'none' keeps the declaration legible without displaying a portrait.
export function cutinFor(group, event, seat, result, limit) {
  if (!group) return;
  let value = group[event], pose = event;
  if (event === 'win') {
    if (group.large && meetsThreshold(group.threshold ?? 'mangan',result,limit)) value = group.large;
    if (result.yakuman || result.han >= 13) {
      value = group.yakuman ?? value;
      pose = 'yakuman';
    }
  }
  if (!value) return;
  const spec = typeof value === 'string' ? { layout:value } : value;
  return matchesAudience(spec.audience ?? group.audience,seat)
    ? { layout:spec.layout, image:spec.image, pose }
    : { layout:'none', pose };
}
