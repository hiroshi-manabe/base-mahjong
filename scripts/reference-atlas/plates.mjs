import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {clips,games,scenes} from './catalog.mjs';
import {plate} from './diagram.mjs';
import {state} from './model.mjs';

const records = games.filter(g=>scenes.some(s=>s.game===g.id));
const jumps=records.map(g=>`[${g.label}](#game-${g.id.toLowerCase()})`).join('　·　');
const source = id => `[${id}](sources.md#${id.toLowerCase()})`;

export function* plates() {
  let text=`# 画面の計測図

[比較調査](README.md)　·　[作品と特徴](games.md)　·　[資料番号](sources.md)

${jumps}

元の画面で測った領域と時刻から作図した。図の番号は下の凡例に対応し、文章は当時の状況と動きを補う。人やボタンは外形または占有域、文字は表示領域を示す。線は計測した範囲で、操作の判定領域や絵柄の輪郭を保証しない。空白は未計測の部分も含む。色は役割の分類用で、元の作品の配色とは無関係。

静止画しかない場合は途中の動きや時間を補っていない。異なる機種や資料から得た例を一続きの遷移として扱わない。時系列での「コマ」は図を作るためのサンプル番号。個々の領域は手作業の近似を含む。解説図を実際の対局映像と区別し、資料番号と計測条件を併記した。

[閲覧方法とデータ形式](../../scripts/reference-atlas/README.md)　·　[基準画面の選び方](../game-viewport.md#基準画面を先に決める)

`;
  for (const game of records) {
    const group=scenes.filter(s=>s.game===game.id);
    const key='game-'+game.id.toLowerCase();
    text+=`<a name="${key}"></a>\n## [${game.label}](games.md#${key})　${game.kind}\n\n${game.summary}\n\n`;
    text+=group.map(s=>`[${s.label}](#${s.key})`).join(' · ')+'\n\n';
    for (const s of group) {
      const view=state(s,-1,clips);
      const file=`figures/${s.key}.svg`;
      yield [file,plate(s,view,game.label)];
      const info=[source(s.source),s.mediaSource && source(s.mediaSource),s.size.join(' × '),s.platform,s.time,
        s.shapes ? '卓上の輪郭' : s.rate ? '時系列の代表コマ' : '計測領域'];
      text+=`<a name="${s.key}"></a>\n### ${s.label}\n\n${info.filter(Boolean).join('　·　')}\n\n${s.note}\n\n`;
      if (s.rate) {
        const last=s.first+s.length-1;
        text+=`F${s.first}〜${last}、${s.rate.join('/')} fps。図は F${s.first+s.poster}。`;
        text+=`各場面の代表コマ　${s.steps.map(([f,label])=>`${label} F${f}`).join('、')}。\n\n`;
      }
      if (s.frames) text+=`経過時間の標本（ms）　${s.frames.map(f=>f.at).join('、')}。図は比較に用いた静止状態。\n\n`;
      text+=`![${game.label}の${s.label}。${view.labels.map(l=>l.text).join('、')}。](${file})\n\n`;
    }
  }
  yield ['diagrams.md',text.trimEnd()+'\n'];
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const dir=new URL('../../docs/research/',import.meta.url);
  mkdirSync(new URL('figures/',dir),{recursive:true});
  for (const [name,contents] of plates()) writeFileSync(new URL(name,dir),contents);
  console.log('Annotated diagrams:',scenes.length);
}
