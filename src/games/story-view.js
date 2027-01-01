import { storyText } from '../i18n/index.js';
import { avatar, standing } from './content.js';
import './story-view.css';

function asset(group, id) {
  return id && group && Object.hasOwn(group,id) ? group[id] : null;
}

function actor(ctx, id, {position = 'center', face = 'normal'}) {
  const person = document.createElement('div');
  person.dataset.storyActor = id;
  person.dataset.position = position;
  person.dataset.face = face;
  const name = ctx.players.find(p=>p.id === id)?.name || id;
  const faces = asset(ctx.assets?.portraits,id);
  const showName = () => { person.textContent = name; };
  if (ctx.view.chapter && !faces) {
    // A chapter can use the game's cast without a second portrait manifest.
    // Keep the standing pose stable when the speaker's expression changes.
    person.innerHTML = standing(id);
    const image = person.querySelector('img');
    if (image) {
      image.alt = name;
      image.addEventListener('error',showName,{once:true,signal:ctx.signal});
      return person;
    }
  }
  function portrait(key) {
    const src = asset(faces,key);
    if (!src) return key === 'normal' ? showName() : portrait('normal');
    const image = new Image();
    image.alt = name;
    image.addEventListener('error',()=>key === 'normal' ? showName() : portrait('normal'),
      {once:true,signal:ctx.signal});
    image.src = src;
    person.replaceChildren(image);
  }
  portrait(face);
  return person;
}

// Story copy (including interpolated progress) always goes into text nodes.
export function renderStory(ctx, {text = '', choices, resume}) {
  const {layer, signal, view} = ctx;
  if (signal.aborted) return;
  const stage = document.createElement('section');
  stage.className = 'story-stage';
  stage.toggleAttribute('data-story-resume',!!resume);
  stage.innerHTML = `
    <div class="story-scenery"></div>
    <div class="story-scroll">
      <div class="story-window">
        <div id="story-caption" tabindex="-1" aria-live="polite" aria-atomic="true">
          <strong data-story-speaker></strong>
          <p></p>
        </div>
        <div class="story-choices"></div>
      </div>
    </div>`;
  const scenery = stage.querySelector('.story-scenery');
  if (view.chapter) {
    const style = ctx.chapterStyle ?? {};
    stage.dataset.chapter = '';
    stage.toggleAttribute('data-dark',style.tone === 'dark');
    stage.toggleAttribute('data-heading-panel',style.headingPanel === true);
    stage.toggleAttribute('data-no-circle',style.circle === false);
    const heading = document.createElement('div');
    heading.className = 'story-intro';
    heading.innerHTML = '<div class="story-heading"><strong></strong><h2></h2><p></p></div>';
    heading.querySelector('strong').textContent = storyText(view.chapter.number);
    heading.querySelector('h2').textContent = storyText(view.chapter.title);
    heading.querySelector('p').textContent = storyText(view.chapter.goal);
    stage.querySelector('.story-scroll').prepend(heading);
  }
  const background = asset(ctx.assets?.backgrounds,view.bg);
  if (background) {
    const image = new Image();
    image.alt = '';
    image.addEventListener('error',()=>image.remove(),{signal,once:true});
    image.src = background;
    scenery.append(image);
  }
  for (const [id,pose] of Object.entries(view.actors || {})) scenery.append(actor(ctx,id,pose));

  const dialogue = /^([^「」“”\n]+)「([\s\S]*)」$/.exec(text) || /^([^“”\n]+?)\s*“([\s\S]*)”$/.exec(text);
  if (dialogue) {
    const name = dialogue[1].trim();
    stage.querySelector('[data-story-speaker]').textContent = name;
    const speaker = view.chapter && ctx.players.find(p=>p.name===name && Object.hasOwn(view.actors,p.id));
    if (speaker && !asset(ctx.assets?.portraits,speaker.id)) {
      const badge = document.createElement('div');
      badge.className = 'story-reaction';
      badge.innerHTML = avatar(speaker.id,'story-avatar',view.actors[speaker.id].face);
      if (badge.firstElementChild) stage.querySelector('.story-window').prepend(badge);
    }
  }
  stage.querySelector('#story-caption p').textContent = dialogue ? dialogue[2] : text;
  const actions = stage.querySelector('.story-choices');
  for (const [i,choice] of choices.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.storyChoice = i;
    button.textContent = choice.text;
    if (text) button.setAttribute('aria-describedby','story-caption');
    button.addEventListener('click',()=>choice.choose(),{signal});
    actions.append(button);
  }
  layer.replaceChildren(stage);
  // Long passages start at their first line. Avoid focusing an action
  // below the fold where pressing Enter could skip unread text.
  const scroll = stage.querySelector('.story-scroll');
  const focus = scroll.scrollHeight > scroll.clientHeight ? stage.querySelector('#story-caption') : actions.firstElementChild;
  focus?.focus({preventScroll:true});
}

// Music survives individual lines. Releasing the media element also cancels
// pending playback when leaving a mode before an audio download completes.
export function storyEffects({layer, signal, assets = {}, prefs = {}}) {
  let track, animation;
  const sounds = new Set();
  const volume = prefs.muted ? 0 : prefs.volume ?? .74;
  function release(audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  function stopSounds() {
    for (const sound of sounds) release(sound);
    sounds.clear();
  }
  function resume() {
    if (!signal.aborted && track?.paused && !document.hidden) track.play().catch(()=>{});
  }
  // A restored scene may need a fresh gesture for browser autoplay policies.
  layer.addEventListener('click',resume,{signal});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {
      track?.pause();
      stopSounds();
    } else resume();
  },{signal});
  signal.addEventListener('abort',()=>{
    if (track) release(track);
    stopSounds();
    animation?.cancel();
  },{once:true});
  return {
    music(id) {
      if (signal.aborted) return;
      const src = id !== 'off' && asset(assets.music,id);
      if (track) {
        if (src && track.getAttribute('src') === String(src)) return;
        release(track);
        track = null;
      }
      const gain = volume * (prefs.musicVolume ?? .36);
      if (!src || prefs.music === false || !gain) return;
      track = new Audio(src);
      track.volume = gain;
      track.loop = true;
      resume();
    },
    sound(id) {
      const src = asset(assets.sounds,id);
      if (signal.aborted || document.hidden || !src || !volume || prefs.effects === false) return;
      const sound = new Audio(src);
      sounds.add(sound);
      sound.volume = volume;
      sound.onended = () => sounds.delete(sound);
      sound.play().catch(()=>sounds.delete(sound));
    },
    fade(durationMs) {
      animation?.cancel();
      if (signal.aborted || !durationMs || prefs.concise || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      animation = layer.animate({opacity:[0,1]},{duration:durationMs,easing:'ease-out'});
    },
  };
}
