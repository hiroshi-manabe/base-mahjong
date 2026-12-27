// Measurements contain only semantic roles, dimensions, polygons and sampling times.
// The renderer is shared by the Markdown plates and the offline reader.
export const palette = {
  felt: ['卓面', '#254954'], rail: ['卓枠・操作帯', '#476879'], panel: ['パネル', '#426375'],
  info: ['案内・状態', '#83a8c0'], name: ['名前・席の表示', '#c2a1ee'],
  portrait: ['人物', '#dbb8ef'], score: ['持ち点・得点', '#ffce78'], hub: ['中央表示', '#cb854b'],
  hand: ['手牌', '#f7f1d9'], rack: ['他家の手牌', '#a9cfe3'], river: ['捨て牌', '#f2ead2'],
  meld: ['副露', '#e3bb92'], down: ['伏せた牌', '#819ebb'], wall: ['山牌', '#6395b8'],
  indicator: ['表示牌', '#98e3a6'], button: ['操作', '#5ad1c2'], control: ['操作枠', '#5ad1c2'],
  action: ['発声・演出', '#ff886d'], pointer: ['ポインター', '#f6b8a6'], hide: ['対象外', '#0b1d29'],
};

const fields = {
  info: {logo:'タイトル表記', notice:'お知らせ', profile:'プロフィール', header:'見出し', heading:'見出し',
    footer:'下端の案内', round:'局・本場', ad:'広告枠', news:'お知らせ', yaku:'役', rank:'順位',
    rules:'ルール', name:'席札', waits:'待ち牌'},
  button: {start:'対局開始', login:'ログイン', primary:'主メニュー 1', secondary:'主メニュー 2',
    single:'一人用', personal:'個人設定', guide:'遊び方', grid:'選択肢', change:'変更', shortcuts:'ショートカット',
    tabs:'切り替え', back:'戻る', next:'次へ', finish:'終了操作', friends:'友人戦', create:'作成', join:'参加',
    options:'条件の選択', offline:'オフライン', account:'アカウント', free:'フリー対局', event:'イベント',
    shortTop:'上段の操作', shortBottom:'下段の操作', private:'個室', training:'練習', cpu:'CPU戦',
    special:'特殊対局', rematch:'再戦', skipAll:'一括スキップ', skip:'スキップ', row1:'項目 1', row2:'項目 2',
    row4:'項目 4', record:'記録', settings:'設定', details:'詳細', stats:'成績', shop:'ショップ', extra:'その他',
    random:'ランダム', controls:'牌譜の操作', chi:'チー', pass:'見送り', auto:'自動和了', calls:'鳴きの切替',
    opponent:'対戦相手の確認', show:'開示の操作', confirm:'精算の確認', replay:'やり直し'},
  portrait: {figureLeft:'左の人物', figureRight:'右の人物', figure:'人物', portrait:'人物', winner:'勝者の人物',
    roster:'人物の一覧', selected:'選択中の人物'},
  panel: {canvas:'表示領域', panel:'パネル', overlay:'重ねる領域', popup:'ダイアログ', result:'結果の全体'},
  score: {points:'点棒・得点', first:'1位の札', second:'2位の札', third:'3位の札', fourth:'4位の札',
    bonus:'ボーナス', balances:'所持数', balance:'所持数', score4:'4位の得点'},
  hand: {hand:'手牌', own:'手前の手牌', tile:'手牌 1枚', winningHand:'和了形'},
  rack: {far:'対面の手牌', left:'上家の手牌', right:'下家の手牌'},
  indicator: {dora:'ドラ表示欄', ura:'裏ドラ表示欄', indicator:'山の表示牌'},
  action: {effect:'演出の主表示', target:'対象牌・位置', marker:'強調', flash:'発光',
    effectFar:'対面の表示', targetFar:'対面の対象'},
  hub: {hub:'中央表示'}, meld: {meld:'副露'}, river: {discard:'捨て牌 1枚'},
};
const tags = Object.fromEntries(Object.entries(fields).flatMap(([role,names]) =>
  Object.entries(names).map(([key,text]) => [key, [role,text]])));
for (const [i,seat] of ['手前','下家','対面','上家'].entries()) {
  for (const [key,role,noun] of [['name','name','席札'],['river','river','河'],['meld','meld','副露'],
    ['wall','wall','山'],['rank','score','精算'],['portrait','portrait','肖像']]) tags[key+i] = [role, seat+'の'+noun];
  tags['seat'+i] = ['name','対局者枠 '+(i+1)];
}

function field(scene,key) {
  if (key === 'right' && scene.id === 'menu') return ['button','右の操作列'];
  if (key === 'next' && scene.id === 'menu') return ['button','選択項目'];
  if (key === 'start' && scene.id === 'title') return ['button','開始の案内'];
  if (key === 'rank' && scene.id === 'title') return ['info','段位'];
  if (scene.id === 'transfer' && key.startsWith('seat')) return tags['rank'+key.slice(-1)];
  if (scene.id === 'title' && key === 'free') return ['button','フリー対局'];
  if (!tags[key]) throw new Error('Unknown reference region '+key);
  return tags[key];
}

export function bounds(shape) {
  if (shape.length === 7) return shape.slice(2,6);
  const xs=[], ys=[];
  for (let p=2; p<shape.length; p+=2) { xs.push(shape[p]); ys.push(shape[p+1]); }
  const x=Math.min(...xs), y=Math.min(...ys);
  return [x,y,Math.max(...xs)-x,Math.max(...ys)-y];
}

function regional(scene,parts,polygons={}) {
  const items=[...new Set([...Object.keys(polygons),...Object.keys(parts)])].map(key => {
    const [role,text]=field(scene,key);
    const shape = polygons[key] ? [role,1,...polygons[key].flat()] : [role,1,...parts[key],0];
    const box = parts[key] || bounds(shape);
    return {shape,box,text};
  });
  // Draw containing boxes before their contents. Markers use declaration order.
  const area = item => item.box[2]*item.box[3];
  const shapes=items.slice().sort((a,b)=>area(b)-area(a)).map(x=>x.shape);
  return {shapes, labels:items.map(({shape,box,text})=>({role:shape[0],text,box,index:shapes.indexOf(shape)}))};
}

function byRole(shapes) {
  const roles = new Set(shapes.filter(s=>s[1]>0 && s[0]!=='hide').map(s=>s[0]));
  return [...roles].map(role => {
    const group=shapes.filter(s=>s[0]===role && s[1]>0);
    const [box]=group.map(bounds).sort((a,b)=>b[2]*b[3]-a[2]*a[3]);
    return {role,text:palette[role][0],box,count:group.length};
  });
}

export function state(scene,frame=-1,clips={}) {
  if (scene.rate) {
    const {shapes,groups,keys}=clips[scene.source];
    const rows=groups[keys[frame<0 ? scene.poster : frame]].map(i=>shapes[i]);
    return {shapes:rows,labels:byRole(rows)};
  }
  if (scene.shapes) {
    const shapes=scene.shapes.map(([role,...poly])=>[role,1,...poly]);
    const labels=Object.entries(scene.parts).map(([text,box])=>({
      text,box,role:/肖像/.test(text)?'portrait':/点数|ゲージ/.test(text)?'score':/名札/.test(text)?'name':
        /表示牌/.test(text)?'indicator':/さいころ/.test(text)?'info':'button',
    }));
    labels.push(...byRole(shapes).filter(l=>['hand','rack','river','meld'].includes(l.role)));
    return {shapes,labels};
  }
  if (frame>=0 && scene.frames) return regional(scene,scene.frames[frame].boxes);
  return regional(scene,scene.parts,scene.polygons);
}

export function makeScenes({screens,tables,details,motion}) {
  const scenes = [...tables,...screens];
  for (const [game,items] of Object.entries(details)) {
    for (const [index,record] of items.entries()) {
      const {width,height,boxes,scene, ...meta}=record;
      scenes.push({...meta,game,id:'detail-'+String(index+1).padStart(2,'0'),size:[width,height],parts:boxes});
    }
  }
  for (const clip of motion) {
    const poster = {S172:982,S440:270,S614:757,S120:396}[clip.source] ?? clip.first;
    scenes.push({...clip,game:'A',id:'clip-'+clip.id,poster:poster-clip.first});
  }
  return scenes.map(scene=>({...scene,key:scene.game.toLowerCase()+'-'+scene.id}))
    .sort((a,b)=>a.game.localeCompare(b.game));
}
