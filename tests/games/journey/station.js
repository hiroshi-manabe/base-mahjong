import './journey.css';

// Keep these helpers local to the example. Screens, prose and navigation
// within a chapter are the responsibility of this game.
export function station({layer, signal, navigation}, {scene, chapter, title, detail, buttons}) {
  const dawn = chapter === 2;
  const section = document.createElement('section');
  section.className = 'journey-ticket';
  section.dataset.scene = scene;
  section.dataset.chapter = chapter;
  section.innerHTML = `
    <div class="j-frame">
      <div class="j-window" aria-hidden="true">
        <div class="j-route"><span>星待</span><i></i><span>朝凪</span></div>
        <div class="j-time">${dawn ? '05:12' : '23:48'} <small>${dawn ? '到着' : '発車'}</small></div>
      </div>
      <div class="j-page">
        <header><span>星待線</span><b>${scene === 'notebook' ? '乗車記録' : dawn ? '第二章' : '第一章'}</b></header>
        <h1 tabindex="-1"></h1>
        <footer></footer>
      </div>
    </div>`;
  const footer = section.querySelector('footer');
  section.querySelector('h1').textContent = title;
  if (typeof detail==='string') footer.insertAdjacentHTML('beforebegin',detail);
  else footer.before(detail);
  for (const [action, label, handler] of [...buttons, ['back','戻る',()=>navigation.close()]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.journey = action;
    button.textContent = label;
    button.addEventListener('click',handler,{signal});
    footer.append(button);
  }
  layer.replaceChildren(section);
  section.querySelector('h1').focus({preventScroll:true});
}
