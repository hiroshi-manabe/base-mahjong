import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const local = file => new URL(file, import.meta.url)
export const out = file => fileURLToPath(local('../../output/level2-study/' + file))
export const games = {tenhou:'slate', mj:'voltage'}
export const titles = {table:'対局',riichi:'立直',pon:'ポン',kan:'カン',ron:'ロン',win:'ツモ',yakuman:'役満',draw:'流局',settlement:'点棒移動',score:'和了精算',final:'最終順位'}
export const all = Object.keys(games).flatMap(ref => {
  const samples = JSON.parse(readFileSync(local(ref + '.json')))
  return samples.map(e => {
    const {scene} = e
    const game = games[ref]
    const scale = e.width < 190 ? 8 : e.width < 400 ? 4 : e.width < 800 ? 2 : 1
    const width = e.width * scale
    const height = e.height * scale
    const kind = e.kind ?? scene
    const fixture = {draw:'draw',settlement:'draw',final:'ron',score:'ron',limit:'yakuman',paidWin:'ron'}[kind] || scene
    const id = [game,scene,kind,width,height].join('-')
    return {ref,game,scene,kind,id,width,height,fixture,source:e}
  })
})
