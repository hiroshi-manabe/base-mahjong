import { locale, roundName, t } from '../i18n/index.js';
// Read-only table information and a disclosure button for the existing nameplates.
export function validateReadouts(value, fields, fail) {
  const path = 'table.readouts';
  fields(value,path,['round','credit','seats']);
  for (const key of ['round','seats']) {
    if (key in value && typeof value[key] !== 'boolean') fail(path+'.'+key);
  }
  if ('credit' in value && !['score','points'].includes(value.credit)) fail(path+'.credit');
}

export function creditValue(source, match, score) {
  const points = match?.data?.points;
  return source === 'points' && Number.isSafeInteger(points)
    ? {value:points,unit:'pt'} : {value:score,unit:'点'};
}

export function mountReadouts(table, options, match, signal) {
  if (!options || signal.aborted) return;
  const rail = table.querySelector('#game-rail');
  const nodes = [];
  function add(tag, key) {
    const node = document.createElement(tag);
    node.dataset.readout = key;
    nodes.push(node);
    rail.append(node);
    return node;
  }
  const round = options.round && add('strong','round');
  const credit = options.credit && add('div','credit');
  const seats = options.seats && add('button','seats');
  function reveal(show) {
    table.toggleAttribute('data-show-seats',show);
    seats.setAttribute('aria-pressed',String(show));
  }
  if (seats) {
    seats.type = 'button';
    seats.textContent = t('雀士');
    seats.title = t('各席の雀士と捨て牌を確認');
    seats.setAttribute('aria-label',t('各席の雀士を表示'));
    table.setAttribute('data-seat-peek','');
    reveal(false);
    seats.addEventListener('click',()=>reveal(!table.hasAttribute('data-show-seats')),{signal});
    document.addEventListener('keydown',e=>{ if (e.key === 'Escape') reveal(false); },{signal});
  }
  signal.addEventListener('abort',()=>{
    for (const node of nodes) node.remove();
    if (seats) {
      table.removeAttribute('data-seat-peek');
      table.removeAttribute('data-show-seats');
    }
  },{once:true});

  return ({roundWind,handNumber,remaining,players})=>{
    if (round) round.textContent = locale === 'ja' ? roundWind+handNumber+'局' : roundName({roundWind,handNumber});
    if (credit) {
      const {value,unit} = creditValue(options.credit,match,players[0].score);
      credit.textContent = value.toLocaleString('ja-JP');
      credit.dataset.unit = unit;
      credit.setAttribute('aria-label',credit.textContent+unit);
    }
    if (seats && remaining === 0) reveal(false);
  };
}
