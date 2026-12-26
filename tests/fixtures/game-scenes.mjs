// Legal v2 checkpoints. Two casts use the same CPU styles so
// replaying the same numbered wall makes every presentation comparable.
import { checkpoint } from './pacing.mjs'
import { playersFor } from '../../src/games/players.js'

const casts = {base:['01','03','06','04'],tsukikage:['fox','traveler','crane','owl']}
const definitions = {
  riichi: ['m123456789p34s22',41,'z1',[12,12,12,12,2,12,1]],
  ron: ['m123456789p34s22',41,'z1',[12,12,12,12,2,12]],
  win: ['m123456789p34s22',41,'p2',[12,12,12,12,2,12,12,1]],
  yakuman: ['m119p19s19z123456',42,'z7',[12,12,1,12,1,12,12,12]],
  pon: ['m123467p789s46z11',41,'z1',[12,12,12,1,12,12,12,12,1,12,12,12,1,12,3,12]],
  draw: ['m12345p4678s56z24',50,null,[13,13,13,13,13,13,13,1,13,13,13,1,13,13,2,13,13,1,13,13,2,13,13]],
}
export const scenes = ['table','riichi','pon','win','yakuman','last','draw','final']
// Fix the whole deal for previews that depend on another CPU deciding
// to declare or promote a pon. Each entry stops at the real win button.
const specialWins = {
  smallTsumo: {
    hands: ['m123456p34s678z22','m234p456s34567z11','m138p4678s3479z24','m678p3789s1289z37'],
    draws: ['z7','z5','z4','z6','p2'], decisions: [12,1],
  },
  yakumanRon: {
    hands: ['m119p19s19z134567','m234p456s34567z11','m138p4678s3479z24','m678p3789s1289z37'],
    draws: ['z7','z2'], decisions: [12],
  },
  declaration: {
    hands: ['m123406789p34s22','m234p456s34567z11','m138p4678s3479z24','m678p3789s1289z37'],
    draws: ['z7','p2'], decisions: [12],
  },
  chankan: {
    hands: ['m123456789p34s22','m678p3789s1289z37','m234p678s35668z11','m234p22s3466z4555'],
    // Pass the first p2, let seat 3 pon, draw and discard z3 to clear
    // temporary furiten. Seat 3 draws the fourth p2 and adds it to the pon.
    draws: ['z7','z6','p2','z3','z4','z7','p2'], decisions: [12,1,12],
  },
}
export function scenario(gameId, name) {
  const special = Object.hasOwn(specialWins, name) && specialWins[name]
  if ((!scenes.includes(name) && name!=='ron' && !special) || !Object.hasOwn(casts,gameId)) throw Error('Unknown game or scene')
  const key = ['table','final','last'].includes(name) ? 'draw' : name
  const lineup = [...casts[gameId]]
  const names = lineup.map((id,i) => i ? playersFor(gameId).find(person=>person.id===id).name : 'あなた')
  const cast = {version:2,gameId,lineup,names,record:{id:'lab-'+gameId+'-'+key,partial:false,hands:[]}}
  if (special) return {...checkpoint(special.hands,special.draws),...cast,decisions:[...special.decisions]}
  const [tiles, seed, target, history] = definitions[key]
  const resume = checkpoint([],[])
  const wall = resume.round.wall
  const take = code => {
    const i = wall.indexOf(code)
    if (i < 0) throw Error('Unavailable tile '+code)
    return wall.splice(i,1)[0]
  }
  const hand = [...tiles.matchAll(/([mpsz])(\d+)/g)].flatMap(([,s,ds])=>[...ds].map(d=>take(s+d)))
  const reserved = target ? take(target) : null
  let random = seed
  for (let i=wall.length-1; i>0; i--) {
    random = (Math.imul(random,1664525)+1013904223)>>>0
    const j = random % (i+1)
    ;[wall[i],wall[j]] = [wall[j],wall[i]]
  }
  wall.push(...hand.reverse())
  if (reserved) wall.splice(136-53-24-(key==='pon'?1:0),0,reserved)
  const decisions = name==='table' ? history.slice(0,12) : name==='last' ? history.slice(0,-1)
    : name==='final' ? [...history,0] : [...history]
  return {...resume,...cast,decisions}
}
