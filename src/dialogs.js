import { t, locale, number } from './i18n/index.js';
import { waitOptions } from './games/wait-panel.js';
import { displaySettings } from './display.js';
import { nameButton } from './games/player-name-editor.js';
import { discardModes } from './games/assist-options.js';
import { game } from './games/catalog.js';
import { notation } from './games/current-notation.js';
import { capabilities, cpuFor } from './games/formats.js';
import { musicChoices, supportsSanma, supportsYonma, themeButtons } from './games/current.js';
import { icon } from './icons.js';
import { guideHTML } from './guide.js';
import { finalHTML, resultHTML } from './win-show.js';
import { escape, lengths, switchRow, tableRuleLabels } from './table.js';
import { rulesForMatch, coreRuleOptions } from './engine/rules.js';
import { LEVELS, SCORE_PAIRS, UMA, PRESETS, TARGETS, bonuses } from './engine/scoring.js';

const hasSpeech = Boolean(game.speech?.voices);
const japaneseCalls = game.languageAudio?.japanese ?? true;
const announcementHelp = japaneseCalls ? '鳴き・立直・和了・流局時の発声と、成立役の読み上げ'
  : game.languageAudio.calls ? '鳴き・立直・和了・流局時の発声' : '他家のセリフを音声で再生';
const hasScenes = [game.music?.loops, game.music?.clips].some(group => group && Object.keys(group).length);
const ruleText = text => escape(notation.text(text));
const labelText = (key,args) => escape(t(key,args));

const ruleFields = [
  ['redFives', '赤ドラ', '萬子・筒子・索子に各1枚'],
  ['openTanyao', '喰いタン', '鳴いた手でも断么九が成立'],
  ['doubleRon', 'ダブロン', 'ありは三家和で流局、なしは頭ハネ'],
  ['ippatsu', '一発', '立直後、鳴きのない一巡以内の和了で1翻'],
  ['uraDora', '裏ドラ', '立直で和了したときに表示'],
  ['kiriage', '切り上げ満貫', '30符4翻・60符3翻を満貫にする'],
  ['bustEnd', '飛び終了', '局終了時に持ち点が0点未満なら終局。なしの場合は1,000点未満でも立直可'],
  ['agariYame', 'アガリ止め・聴牌止め', 'オーラスの親が連荘条件を満たし、終局点以上の首位なら終局。聴牌止めはテンパイ連荘のときのみ'],
];

function sharedFields(rules) {
  return ruleFields.filter(([key]) => rules.length !== 'single' || key !== 'agariYame');
}

export const dialogTitles = {
  yaku: t('役一覧'),
  help: t('遊び方'),
  settings: t('環境設定'),
  picker: t('対局者を選ぶ'),
  'custom-rules': t('卓のルール'),
  replace: t('進行中の対局'),
  rules: t('卓のルール'),
  result: t('局の結果'),
  final: t('対局結果'),
  credits: t('クレジット'),
  error: t('対局を再開'),
};

const pointsLabel = n => t('{n}点',{n:number(n)});
const pairLabel = key => SCORE_PAIRS[key].map(pointsLabel).join(' / ');
const umaLabel = key => key === 'none' ? 'なし' : key.replace('-', '・');
const presetIndex = rules => PRESETS.findIndex(([,p,u]) => rules.points === p && rules.uma === u);

function placementLabel(rules) {
  const core = coreRuleOptions(rules);
  const oka = 4 * (core['返し点'] - core['配給原点']) / 1000;
  const signed = bonuses(core).map(n => n > 0 ? '+' + n : String(n));
  return t('オカ {oka}　1位から {values}', {oka,values:signed.join(' / ')});
}

function ruleRows(rows) {
  return `<dl class="rule-table">${rows.map(([k, v]) => `<div><dt>${ruleText(k)}</dt><dd>${ruleText(v)}</dd></div>`).join('')}</dl>`;
}

function seatCPUs(cpu, sanma) {
  const seats = sanma ? ['下家','上家'] : ['下家','対面','上家'];
  return cpu.map(({engine,strength,fallback}, i) => {
    const level = capabilities(game,engine).strengthSelection && LEVELS[strength];
    const label = fallback === 'tsumogiri' ? 'ツモ切り' : engine === 'stock' ? 'majiang-ai'
      : engine === 'sanma-default' ? '三人打ち標準' : engine === 'default' ? level || '標準'
      : t('作品専用') + (level ? '・' + t(level) : '');
    return [t('{seat}のCPU',{seat:t(seats[i])}), t(label) + (fallback ? t('（代替）') : '')];
  });
}

function sanmaRules(rules, cpu) {
  const { length, level } = rules;
  const { tanyao, reds } = tableRuleLabels(rules);
  const east = length === 'east';
  return ruleRows([
    ['対局形式', t('三人打ち・{length}',{length:lengths[length]})],
    ...(cpu ? seatCPUs(cpu,true) : level && cpuFor(game,true).strengthSelection ? [['CPUの強さ', LEVELS[level]]] : []),
    ['使用牌', t('二〜八萬を除く108枚。{reds}（赤五筒・赤五索が各1枚）',{reds})],
    ['鳴き', t('チーなし。ポン・カン・{tanyao}',{tanyao})],
    ['北抜き', 'ツモのあとに任意で1枚ずつ。抜いた北にロン可。手に残すと客風'],
    ['抜きドラ', '1枚1翻。西の表示でさらに1翻。北抜きは門前を保ち、全員の一発を消す'],
    ['補充牌', '北抜き・カンの補充でツモ和了すると嶺上開花'],
    ['ドラ', '一萬表示は九萬、九萬表示は一萬。裏ドラ・槓ドラあり'],
    ['立直', '門前・聴牌・1,000点以上・残りツモ3枚以上。立直後は引いた北だけ抜ける'],
    ['ツモ損あり', '他家二人が四人打ちと同じ額を支払う。子の満貫ツモは計6,000点'],
    ['本場', 'ロンは1本200点、ツモは各100点'],
    ['ダブロン', 'あり。本場分と供託は放銃者の次から手番の早い和了者へ'],
    ['ノーテン罰符', '場に2,000点。流し満貫あり'],
    ['途中流局', '九種九牌・四槓散了'],
    ['配給原点 / 返し点', '35,000点 / 40,000点'],
    ['順位ウマ', '+20 / 0 / −20（首位に別途オカ15）'],
    ['飛び終了', '0点で続行、負点で終了'],
    ...(length === 'single' ? [['連荘・延長', 'なし。和了・流局で終了']] : [
      ['連荘', '親の和了・荒牌時の親聴牌・途中流局'],
      ['オーラス', t('{wind}三局。親が首位で40,000点以上なら和了止め・聴牌止め',{wind:t(east ? '東' : '南')})],
      ['延長', t('親が流れて首位が40,000点未満なら{wind}入。40,000点到達か延長の三局で親が流れると終了',{wind:t(east ? '南' : '西')})],
    ]),
    ['役満', '複合・ダブル役満・数え役満あり'],
    ['包（責任払い）', '大三元・大四喜の該当役満分のみ'],
  ]);
}

function rulesTable(settings, legacyCPU, cpu) {
  const rules = rulesForMatch(settings);
  const wind = rules.length === 'east' ? '南' : '西';
  const ending = {
    bustEnd: rules.bustEnd ? 'あり（0点未満で終了）' : 'なし（マイナスでも続行・立直可）',
    agariYame: rules.agariYame ? t('あり（{target}以上の首位親）',{target:pointsLabel(rules.target)}) : 'なし',
  };
  const rows = [
    ['対局形式', lengths[rules.length]],
    ...(cpu ? seatCPUs(cpu,false)
      : cpuFor(game).strengthSelection || legacyCPU ? [['CPUの強さ', legacyCPU ? '旧版（中断局）' : LEVELS[rules.level]]] : []),
    ['連荘', rules.length === 'single' ? 'なし（一局で終了）' : rules.tenpaiRenchan
      ? 'テンパイ連荘（親の和了または荒牌流局時の聴牌）' : 'アガリ連荘（荒牌流局は親聴牌でも親流れ）'],
    ['延長', rules.extension ? t('オーラスで親が流れ、首位が{target}未満なら{wind}入。終局点に達した局で終了、最長{wind}四局まで',{target:pointsLabel(rules.target),wind:t(wind)}) : 'なし'],
    ['途中流局', rules.length === 'single' ? '終了' : '連荘'],
    ['配給原点 / 返し点', pairLabel(rules.points)],
    ['順位ウマ', umaLabel(rules.uma)],
    ['順位点合計', placementLabel(rules)],
    ['食い替え', '現物・筋ともに禁止'],
    ...sharedFields(rules).map(([key, label]) => [
      key === 'agariYame' && !rules.tenpaiRenchan ? 'アガリ止め' : label,
      ending[key] ?? (rules[key] ? 'あり' : 'なし'),
    ]),
    ['二翻縛り', 'なし（五本場以降も役が1翻あれば和了可。ドラは役に含めない）'],
    ['カンドラ', 'あり（明槓は後乗せ）'],
    ['立直後の暗槓', 'ツモ牌を使い、待ちが変わらないときに可'],
    ['槍槓', '加槓に対して可'],
    ['役満', '複合・ダブル役満・数え役満あり'],
    ['包（責任払い）', '大三元・大四喜に適用。複合時は該当する役満分のみ'],
  ];
  return ruleRows(rows);
}

function roundOptions(rules) {
  if (rules.length === 'single') return `<p class="form-note">${ruleText('一局戦は和了・流局で終了します。連荘・延長はありません。')}</p>`;
  const wind = rules.length === 'east' ? '南' : '西';
  function choice(key, title, labels, note) {
    return `<fieldset><legend>${labelText('{length}の{item}',{length:lengths[rules.length],item:t(title)})}</legend>
      <div class="length-options">${labels.map((label, i) => `<label>
        <input type="radio" name="${key}" value="${Boolean(i)}" ${rules[key] === Boolean(i) ? 'checked' : ''}>
        <span>${ruleText(label)}</span></label>`).join('')}</div>
      <small class="form-note">${ruleText(note)}</small></fieldset>`;
  }
  return choice('tenpaiRenchan', '連荘', ['アガリ連荘', 'テンパイ連荘'],
    '親の和了と途中流局はどちらも連荘。荒牌流局で親が聴牌したときは、テンパイ連荘のみ親が続きます。')
    + choice('extension', '延長', ['延長なし', wind + '入あり'],
      t('延長ありで首位が終局点未満の場合、オーラスの親が流れると{wind}入。終局点に達した局で終了し、最長{wind}四局まで続きます。',{wind:t(wind)}));
}

function scoreOptions(rules) {
  function select(key, label, choices, selected) {
    return `<label>${labelText(label)}<select name="${key}">${choices.map(([v, text]) =>
      `<option value="${v}" ${v === selected ? 'selected' : ''} ${v === -1 ? 'disabled' : ''}>${labelText(text)}</option>`
    ).join('')}</select></label>`;
  }
  return `<fieldset class="score-options"><legend>${labelText('{length}の点数設定',{length:lengths[rules.length]})}</legend>
    ${select('preset', '精算の組み合わせ', [...PRESETS.map(([label], i) => [i,label]), [-1,'カスタム']], presetIndex(rules))}
    ${select('points', '配給原点 / 返し点', Object.keys(SCORE_PAIRS).map(k => [k,pairLabel(k)]), rules.points)}
    ${select('uma', '順位ウマ', Object.keys(UMA).map(k => [k,umaLabel(k)]), rules.uma)}
    <output aria-live="polite">${escape(placementLabel(rules))}</output>
    <small class="form-note">${labelText('持ち点と返し点の差からオカを計算し、1位に加算します。組み合わせで変わるのは配給原点・返し点・ウマだけです。')}</small>
    ${rules.length === 'single' ? '' : select('target', '終局点', TARGETS.map(n => [n,pointsLabel(n)]), rules.target) +
      `<small class="form-note">${labelText('延長とオーラスの親の終局判定に使います。返し点とは独立です。')}</small>`}
  </fieldset>`;
}

export function syncScoring(form, usePreset) {
  const { preset, points, uma } = form.elements;
  if (usePreset) {
    const [,p,u] = PRESETS[preset.value];
    points.value = p;
    uma.value = u;
  }
  const settings = { points: points.value, uma: uma.value };
  preset.value = presetIndex(settings);
  form.querySelector('output').value = placementLabel(settings);
}

function ruleEditor(rules) {
  return `<form id="rule-editor" class="salon-form"><div class="rule-groups">
    ${roundOptions(rules)}${scoreOptions(rules)}<fieldset><legend>${labelText('共通ルール')}</legend>
    ${sharedFields(rules).map(([key, label, desc]) => `<label class="switch-row"><span>${ruleText(label)}<small>${ruleText(desc)}</small></span><input name="${key}" type="checkbox" class="rule-check" ${rules[key] ? 'checked' : ''}></label>`).join('')}
    </fieldset></div><button type="submit" data-cmd="apply-rules" class="btn gold-btn">${labelText('このルールを使う')}</button></form>`;
}

function waitSettings(p) {
  const { markers, preview, current, details, scores, condition } = waitOptions(game.table?.waitPanel);
  const label = details ? '向聴数・待ち牌を表示' : markers ? '向聴数・聴牌候補を表示' : '向聴数を表示';
  const help = [
    (markers || details) && condition,
    markers && '聴牌できる打牌候補に印を表示。',
    preview && '打牌候補にカーソルを合わせるか選択すると待ちを表示。タッチで即打牌する設定では長押し。',
    current && '聴牌後は「待ち」から確認できます。',
  ].filter(Boolean).map(ruleText).join(locale === 'ja' || locale.startsWith('zh') ? '' : ' ');
  const hints = switchRow('showHints', ruleText(label), p.showHints, help);
  if (!scores) return hints;
  return hints + switchRow('showWaitScores', labelText('待ち牌ごとの点数を表示'), p.showWaitScores,
    ruleText('待ち牌の表示にロンとツモの点数を追加。リーチを選ぶと立直込み。本場・供託・一発・裏ドラなどは除きます。'));
}

function settings(p) {
  return `<div class="settings-list">
    ${nameButton(p.playerName)}
    ${displaySettings()}${game.themes ? `<strong>${labelText('卓のテーマ')}</strong>`+themeButtons(p, true) : ''}
    ${game.dialogue ? switchRow('dialogue', labelText('他家のセリフ'), p.dialogue, ruleText('対局中と和了時に他家のセリフを文字で表示')) : ''}
    ${game.dialogue && game.speech?.recording ? switchRow('dialogueVoice', labelText('セリフの音声'), p.dialogueVoice, ruleText(japaneseCalls ? '「他家のセリフ」と「日本語の発声」が両方オンのときに再生。鳴きや立直の発声を優先します。' : '「他家のセリフ」と「対局音声」が両方オンのときに再生。')) : ''}
    ${hasSpeech ? switchRow('voice', labelText(japaneseCalls ? '日本語の発声' : '対局音声'), p.voice, ruleText(announcementHelp)) : ''}
    ${switchRow('effects', labelText('打牌音・卓上音'), p.effects)}
    <label class="volume-label"><span>${labelText('全体音量')}</span><input aria-label="${labelText('全体音量')}" type="range" data-volume min="0" max="100" value="${Math.round(p.volume * 100)}"><output>${Math.round(p.volume * 100)}%</output></label>
    ${game.music ? `${switchRow('music', labelText('対局BGM'), p.music, labelText('選んだ曲を読み込んでから開局します。'))}
    ${hasScenes ? switchRow('sceneMusic', labelText('場面に合わせてBGMを変更'), p.sceneMusic, labelText('場面ごとの選曲に従います。オフにすると対局中は選んだ曲だけが流れます。')) : ''}
    ${musicChoices(p)}
    <label class="volume-label"><span>${labelText('BGM音量')}</span><input aria-label="${labelText('BGM音量')}" type="range" data-music-volume min="0" max="100" value="${Math.round(p.musicVolume * 100)}"><output>${Math.round(p.musicVolume * 100)}%</output></label>` : ''}
    ${switchRow('concise', labelText('演出を短くする'), p.concise, ruleText('開局・鳴き・立直・和了・流局の演出を短縮。対局速度は変わりません。'))}
    <label class="music-choice">${labelText('打牌方法')}<select data-discard-mode>
      ${Object.entries(discardModes).map(([key, label]) => `<option value="${key}"${p.discard === key ? ' selected' : ''}>${labelText(label)}</option>`).join('')}
    </select></label>
    ${waitSettings(p)}
    ${switchRow('shadeDiscards', labelText('ツモ切りを暗く表示'), p.shadeDiscards, labelText('手出しとツモ切りを河で見分ける'))}
    ${switchRow('showCalledDiscards', labelText('鳴かれた牌を河に残す'), p.showCalledDiscards, labelText('元の位置に水色で残し、角に青い三角を付けます。「ツモ切りを暗く表示」と併用できます。'))}
    </div><p class="form-note">${labelText('設定と進行中の対局は、このブラウザに自動保存されます。')}</p>`;
}

function musicCredits() {
  const link = (label, url) => url
    ? `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(label)}</a>`
    : escape(label);
  const groups = new Map();
  for (const credit of game.music?.credits || []) {
    const { category, artist, license, licenseUrl, note } = credit;
    const key = JSON.stringify([category, artist, license, licenseUrl, note]);
    if (!groups.has(key)) groups.set(key, { category, artist, license, licenseUrl, note, songs: [] });
    groups.get(key).songs.push(link(credit.title, credit.url));
  }
  return Array.from(groups.values(), ({ category, artist, songs, note, license, licenseUrl }) =>
    `<p>${escape(category)}　${escape(artist)}<br>${songs.join('・')}${note ? '（' + escape(note) + '）' : ''} · ${link(license, licenseUrl)}</p>`
  ).join('');
}

export function dialogBody(name, { state, rules, prefs, group, quick, guideSanma }) {
  if (name === 'yaku' || name === 'help') return guideHTML(name, group, {
    sanma: state ? !!state.rules?.sanma : guideSanma ?? !supportsYonma, title: supportsSanma && supportsYonma && !state,
  });
  if ((name === 'rules' || name === 'custom-rules') && rules.sanma) return sanmaRules(rules,state?.cpu);
  if (name === 'rules') return rulesTable(rules, state?.legacyCPU, state?.cpu);
  if (name === 'custom-rules') return ruleEditor(rules);
  if (name === 'replace')
    return `<p>${labelText('この卓に着くと、中断中の対局は終了します。')}</p><div class="result-choices">
      <button class="btn" data-cmd="close" autofocus>${labelText(quick ? 'タイトルに戻る' : '卓選びに戻る')}</button>
      <button class="btn gold-btn" data-cmd="replace">${labelText('中断中の対局を終了して着席')}</button></div>`;
  if (name === 'settings') return settings(prefs);
  if (name === 'result') return resultHTML(state, rules);
  if (name === 'final') return finalHTML(state);
  if (name === 'error')
    return `<p>${labelText('対局データを読み込めませんでした。ページを再読み込みして再開するか、新しい対局を開始してください。')}</p><button data-cmd="reload" class="btn">${labelText('再読み込み')}</button> <button data-cmd="choose" class="btn gold-btn">${labelText('卓を選ぶ')}</button>`;
  const credits = (game.credits || []).map(({label,text,url}) => {
    const credit = url ? `<a href="${escape(url)}" target="_blank" rel="noreferrer">${escape(text)}</a>` : escape(text);
    return `<br>${escape(label)}　${credit}`;
  }).join('');
  const cpu = cpuFor(game);
  const training = supportsYonma && cpu.engine === 'default' && (cpu.strengthSelection || cpu.strength === 'strong');
  return `<p class="credit-brand">${locale === 'ja' ? 'ベース麻雀 ' : ''}<span lang="en">Base Mahjong</span></p>
    <p>${labelText('作品')}　${escape(game.creditsTitle || game.title)}${credits}</p>
    <p>${labelText('共通基盤・同梱素材')}<br>${labelText('対局エンジン・思考ルーチンの基盤')}　@kobalab/majiang-core・@kobalab/majiang-ai / Satoshi Kobayashi
    ${supportsYonma ? `<br>${labelText('打牌探索・順位評価　ベース麻雀')}` : ''}
    ${training ? `<br>${labelText('「強い」の学習用対戦相手')}　<a href="https://huggingface.co/haor/Mortal-S42" target="_blank" rel="noreferrer">haor/Mortal-S42</a>` : ''}
    <br>${labelText('牌画')}　<a href="https://github.com/hiroshi-manabe/mahjong-tiles" target="_blank" rel="noreferrer">${labelText('麻雀牌 SVG / Hiroshi Manabe（MIT）')}</a><br>${labelText('アイコン')}　Lucide
    <br>${labelText('書体')}　<span lang="en">Kaisei Tokumin · Barlow<br>Noto Serif SC/TC/KR · Yuji Syuku<br>Source Sans 3 · Ma Shan Zheng</span>
    <br>${labelText('音声合成')}　<a href="https://voicevox.hiroshiba.jp/nemo/" target="_blank" rel="noreferrer">VOICEVOX Nemo</a></p>
    ${musicCredits()}
    <div class="credit-links"><a href="https://github.com/hiroshi-manabe/base-mahjong" target="_blank" rel="noreferrer">${labelText('GitHubでソースを見る')}</a><a href="https://github.com/hiroshi-manabe/base-mahjong/tree/main/third_party" target="_blank" rel="noreferrer">${labelText('ライセンス・素材の詳細')}</a></div>`;
}

export function readRules(form) {
  const data = new FormData(form);
  return {
    ...Object.fromEntries(ruleFields.filter(([key]) => form.elements.namedItem(key)).map(([key]) => [key, data.has(key)])),
    tenpaiRenchan: data.get('tenpaiRenchan') === 'true',
    extension: data.get('extension') === 'true',
    points: data.get('points'),
    uma: data.get('uma'),
    target: +(data.get('target') ?? 30000),
  };
}
