import { t, number as pointsLabel, authored } from '../i18n/index.js';
import { cpuFor, profileFor } from './formats.js';
import './challenge.css';
import { game } from './catalog.js';
import { notation } from './current-notation.js';
import { LEVELS } from '../engine/scoring.js';
import { clearLabel, challengeProgress, objectiveLabel, stageAvailable, unlocks } from './challenges.js';
import { scenarioDescription } from './scenario-info.js';

const formats = { single:'一局戦', east:'東風戦', south:'半荘戦' };
const number = n => String(n).padStart(2,'0');

function node(tag,css,text) {
  const el = document.createElement(tag);
  if (css) el.className = css;
  if (text !== undefined) el.textContent = text;
  return el;
}

function button(text,action,command,primary = false) {
  const b = node('button',primary ? 'challenge-primary' : '',text);
  b.type = 'button';
  b.setAttribute('data-challenge-'+command,'');
  b.onclick = action;
  return b;
}

function starRow(stage,marks) {
  const stars = node('span','challenge-stars',stage.objectives.map((_,i)=>marks?.[i]?'★':'☆').join(''));
  stars.setAttribute('role','img');
  stars.setAttribute('aria-label',t('星 {earned} / {total}',{earned:stage.objectives.filter((_,i)=>marks?.[i]).length,total:stage.objectives.length}));
  return stars;
}

export function challengeMode(stages) {
  return host => {
    const { layer, players, matches, signal } = host;
    const { records = {}, pending, recent, points } = challengeProgress(stages,host);
    const totals = {records,...(points && {points})};
    const byId = id => stages.find(s=>s.id===id);
    const player = id => players.find(p=>p.id===id)?.name ?? t('おまかせ');
    const stageNo = s => number(stages.indexOf(s)+1);
    const count = stages.filter(s=>records[s.id]?.clear).length;
    const available = s => stageAvailable(s,records);
    const sanma = s => s.match?.table ? s.match.table === 'sanma' : !host.formats.includes('yonma');
    const format = s => (sanma(s) ? t('三人打ち')+'・' : '') +
      t(formats[s.match?.format ?? (sanma(s) ? 'east' : game.rules?.length ?? 'east')]);
    function opponents(s) {
      const spec = s.match ?? {};
      const three = sanma(s);
      const cpu = cpuFor(game,three);
      const seats = spec.opponents ?? Array(three ? 2 : 3).fill(null);
      function label(person,override) {
        const profile = profileFor(game,person,three)?.cpu;
        const engine = override?.engine ?? profile?.engine ?? cpu.engine;
        if (engine === 'stock') return 'majiang-ai';
        if (engine === 'sanma-default') return t('共通');
        if (engine !== 'default') return t('作品専用');
        return t(LEVELS[override?.strength ?? profile?.strength ?? spec.strength ?? cpu.strength]);
      }
      const labels = seats.map((id,i)=>{
        const candidates = game.players.filter(p=>id ? p.id===id :
          !seats.includes(p.id) && host.roster.get(p.id).opponent);
        const options = new Set(candidates.map(p=>label(p,spec.cpu?.[i])));
        return options.size === 1 ? [...options][0] : t('抽選');
      });
      if (new Set(labels).size === 1) {
        const who = spec.opponents ? seats.map(player).join('・') : t('おまかせ');
        return format(s)+'　CPU '+labels[0]+'　'+who;
      }
      return format(s)+'　'+seats.map((id,i)=>player(id)+'（'+labels[i]+'）').join('・');
    }
    const challenge = node('section','challenge');
    layer.replaceChildren(challenge);

    function show(content) {
      challenge.replaceChildren(content);
      layer.scrollTop = 0;
      const title = content.querySelector('h2');
      title.tabIndex = -1;
      title.focus({preventScroll:true});
    }
    function launch(s) {
      if (!signal.aborted && !matches.suspended && available(s))
        matches.play(s.match ?? {},{...totals,pending:s.id});
    }
    function list(focus) {
      const content = node('div','challenge-menu');
      const top = node('div','challenge-header');
      top.append(node('h2','',t('課題を選択')),node('span','',t('{n} / {total} クリア',{n:count,total:stages.length})+(points ? '　'+points+' pt' : '')));
      const meter = node('progress');
      meter.max = stages.length;
      meter.value = count;
      meter.setAttribute('aria-label',t('クリア数'));
      const grid = node('div','challenge-grid');
      let selected;
      for (const s of stages) {
        const locked = !available(s);
        const record = records[s.id];
        const card = button('',()=>detail(s),'id');
        if (focus === s) selected = card;
        card.dataset.challengeId = s.id;
        card.disabled = locked;
        card.className = 'challenge-stage';
        const tag = node('span','challenge-stage-tag',stageNo(s));
        const title = node('span','challenge-stage-title');
        title.append(node('strong','',authored(s.title)));
        if (locked) {
          const needs = s.requires.filter(id=>!records[id]?.clear).map(id=>stageNo(byId(id)));
          title.append(node('small','',t('{stages} クリアで解放',{stages:needs.join('・')})));
        } else {
          const text = [format(s),s.match?.scenario && t('特殊対局'),record?.clear && t('クリア済み')].filter(Boolean);
          title.append(node('small','',text.join('　')));
        }
        card.append(tag,title);
        if (!locked) card.append(starRow(s,record?.stars));
        grid.append(card);
      }
      content.append(top,meter,grid);
      show(content);
      if (selected) selected.focus();
    }

    function detail(s,report) {
      const record = records[s.id];
      const spec = s.match ?? {};
      const panel = node('div','challenge-detail');
      const meta = node('div','challenge-meta');
      const goals = node('div','challenge-checklist');
      panel.append(meta,goals);
      const heading = node('div','challenge-header');
      const stars = starRow(s,record?.stars);
      if (record) stars.prepend(node('small','',t('獲得')+' '));
      heading.append(node('span','challenge-kicker',t('課題 {n}',{n:stageNo(s)})),stars);
      meta.append(heading,node('h2','',authored(s.title)));
      if (report) {
        panel.dataset.challengeResult = report.clear ? 'clear' : 'miss';
        const result = node('div','challenge-summary');
        result.append(node('strong','',t(report.clear ? report.first ? '初クリア' : 'クリア' : '未達成')),
          node('span','',t('{n}位',{n:report.rank})+'　'+t('{n}点',{n:pointsLabel(report.score)})));
        meta.append(result);
      } else {
        meta.append(node('p','challenge-subtitle',opponents(s)));
        if (s.description) meta.append(node('p','challenge-intro',authored(s.description)));
      }
      if (spec.scenario) {
        const special = node('aside','challenge-scenario');
        special.append(node('strong','',t('特殊対局')),node('span','',notation.text(scenarioDescription(spec.scenario))));
        meta.append(special);
      }
      const hint = clearLabel(s);
      goals.append(node('h3','',report ? t('今回の目標　{hint}',{hint}) : hint));
      const objectives = node('ol','challenge-goals');
      s.objectives.forEach((o,i)=>{
        const met = (report ?? record)?.stars[i];
        const row = node('li');
        const mark = node('span','',met?'★':'☆');
        mark.setAttribute('aria-hidden','true');
        row.append(mark,node('span','',objectiveLabel(o,players,sanma(s),notation)));
        if (met || report) row.append(node('small','',t(met ? report ? '達成' : '獲得済み' : '未達成')));
        if (met) row.className = 'earned';
        objectives.append(row);
      });
      goals.append(objectives);
      const prizes = [];
      const ids = unlocks(s.reward);
      if (ids.length) prizes.push(record?.clear
        ? t(report?.first ? '{who} を解放しました' : '{who} 解放済み',{who:ids.map(player).join('・')})
        : t('初クリアで雀士を解放'));
      if (report) {
        if (report.earned || s.reward?.points || s.repeatReward)
          prizes.push(t('今回 {earned} pt　累計 {total} pt',{earned:report.earned ? '＋'+report.earned : '0',total:points ?? 0}));
      } else {
        if (!record?.clear && s.reward?.points) prizes.push(t('初クリア時 {n} pt',{n:s.reward.points}));
        if (s.repeatReward) prizes.push(t('再クリア時 {n} pt',{n:s.repeatReward.points}));
      }
      if (prizes.length) goals.append(node('p','challenge-reward',prizes.join('　')));
      const buttons = node('div','challenge-buttons');
      if (matches.suspended) {
        const prompt = node('dialog','challenge-abandon');
        prompt.setAttribute('aria-labelledby','challenge-abandon-title');
        const title = node('h3','',t('中断した対局を破棄しますか？'));
        title.id = 'challenge-abandon-title';
        const choices = node('div','challenge-buttons');
        choices.append(button(t('キャンセル'),()=>prompt.close(),'cancel'),
          button(t('破棄して一覧へ'),()=>{
            prompt.close();
            if (matches.abandon(totals)) list(s);
          },'confirm-abandon'));
        prompt.append(title,node('p','',t('「{title}」の今回の対局は再開できなくなります。獲得済みの星や解放した雀士は残ります。',{title:authored(s.title)})),choices);
        // Let the dialog handle Escape before the mode's Back shortcut.
        prompt.onkeydown = event=>{ if (event.key === 'Escape') event.stopPropagation(); };
        panel.append(prompt);
        buttons.append(button(t('対局を破棄'),()=>prompt.showModal(),'abandon'),
          button(t('対局を再開'),matches.resume,'resume',true));
      } else {
        function leaveReport(next) {
          if (!report || host.progress.save(totals)) next();
        }
        buttons.append(button(t('課題一覧'),()=>leaveReport(()=>list(s)),'list'));
        const next = report?.clear && stages.find(t=>t!==s && available(t) && !records[t.id]?.clear);
        if (report) buttons.append(button(t('再挑戦'),()=>launch(s),'retry',!next));
        else buttons.append(button(t('対局開始'),()=>launch(s),'play',true));
        if (next) buttons.append(button(t('次の課題'),()=>leaveReport(()=>detail(next)),'next',true));
      }
      panel.append(buttons);
      show(panel);
    }

    if (matches.suspended) detail(byId(pending));
    else if (recent && byId(recent.id)) detail(byId(recent.id),recent);
    else list();
  };
}
