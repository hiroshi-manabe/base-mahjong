import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { entries } from './entries.mjs';

const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
const book = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/></svg>';
const play = id => './play/?game='+id;
const create = `<a class="create" href="https://github.com/hiroshi-manabe/base-mahjong/blob/v1.7.1/docs/first-game.md">麻雀ゲームを作る ${arrow}</a>`;

function shell(body, guide=false) {
  const title = guide?'実装ノート':'デモギャラリー';
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | ベース麻雀</title>
  <meta name="description" content="物語と課題対局、山牌、実況、和了演出、画像で作るタイトル。ベース麻雀を使った5つの実例をブラウザで遊べます。">
  <link rel="icon" href="./play/base.svg">
  <link rel="stylesheet" href="./style.css">
</head>
<body>
  <header><nav aria-label="サイト">
    <a class="brand" href="./"><img src="./play/base.svg" width="29" height="33" alt="">ベース麻雀</a>
    <h1>${title}</h1>
    ${guide?'':create}
    <a class="nav-link" href="${guide?'./':'./guide.html'}">${guide?'デモ一覧':book+'実装ノート'}</a>
    <a class="home" href="../">本編へ ${arrow}</a>
  </nav></header>
  <main>${body}</main>
  <footer><p>デモの設定・中断局・成績は、このブラウザに本編と分けて保存されます。</p>
    <div><a href="https://github.com/hiroshi-manabe/base-mahjong">GitHub</a><a href="./LICENSE">ライセンス</a><a href="./third_party/notices.md">素材とクレジット</a></div>
  </footer>
</body>
</html>`;
}

export function renderGallery({games,files}) {
  const ids = Object.keys(entries);
  const title = id => escape(games[id].title);
  function card(id) {
    const e = entries[id];
    const size = games[id].table.resolution?.landscape;
    return `<article class="sample" id="${id}">
      <a class="open" href="${play(id)}">
        <div class="screen"><img src="./${id}.webp" alt=""></div>
        <div class="caption"><span class="kind">${e.kind}</span><h3>${title(id)}${arrow}</h3>
        <p>${e.about}</p></div>
      </a>
      <div class="meta"><span>${size?'横画面固定　'+size.join(' × '):'縦・横画面対応'}</span>
        <a href="./guide.html#${id}" aria-label="${title(id)}の実装を見る">${book} 実装を見る</a></div>
    </article>`;
  }
  const main = `<section id="journey" class="feature">
      <div class="sky"></div>
      <div class="copy">
        <div class="eyebrow">物語 全二章　／　課題対局 全五問</div>
        <h2>${title('journey')}</h2>
        <p>${entries.journey.about}</p>
        <div class="links"><a class="board" href="${play('journey')}">星待麻雀を遊ぶ ${arrow}</a>
        <a class="notes" href="./guide.html#journey">${book} 実装を見る</a></div>
      </div>
    </section>
    <section class="catalog"><h2>卓と演出のデモ</h2>
      <div class="grid">${ids.slice(1).map(card).join('')}</div>
    </section>`;
  function note(id) {
    const e = entries[id];
    const source = JSON.parse(readFileSync(join(dirname(files[id]),e.file),'utf8'));
    const snippet = JSON.stringify(e.sample(source),null,2);
    const modules = games[id].modes?.some(m=>m.module) || games[id].extensions?.length;
    return `<section class="note" id="${id}">
      <span class="kind">${modules?'設定 ＋ スクリプト':'設定と素材のみ'}</span>
      <h2>${title(id)}</h2><p>${e.hint}</p><p>${e.note}</p>
      <details><summary>設定の抜粋を見る</summary>
        <p class="path">tests/games/${id}/${e.file}</p>
        <pre tabindex="0"><code>${escape(snippet)}</code></pre>
      </details>
      <div class="links"><a class="board" href="${play(id)}">${title(id)}を遊ぶ ${arrow}</a>
      <a href="./#${id}">デモ一覧へ</a>
      ${create}</div>
    </section>`;
  }
  const guide = `<div class="guide"><nav aria-label="作品別の実装">${ids.map(id=>`<a href="#${id}">${title(id)}</a>`).join('')}</nav>
    <div>${ids.map(note).join('')}</div></div>`;
  return {'index.html':shell(main),'guide.html':shell(guide,true)};
}
