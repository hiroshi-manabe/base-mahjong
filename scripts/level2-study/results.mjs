// The rack containers reserve space for the next draw. Measure the laid
// bodies instead, including their rims but excluding the shadow on the felt.
const hands = {
  own: '#rack .laid-hand .tile-solid',
  far: '.opponent-hand.seat-2 .laid-hand .tile-solid',
  left: '.opponent-hand.seat-3 .laid-hand .tile-solid',
  right: '.opponent-hand.seat-1 .laid-hand .tile-solid',
}

const scenes = {
  draw: {
    parts: { effect: '.score-draw-title', ...hands },
    note: '北家の宣言で四家が牌を倒し終えた時点。中央の流局表示と宣言文を一枠で測った。手牌は側面を含み、影を除く。中央の持ち点は隠れている。',
  },
  settlement: {
    parts: { effect: '.draw-reason', points: '.draw-account', ...hands },
    note: '流局後の点棒移動。四家の精算欄を囲む長方形には、中央の流局理由と隅の操作欄も入る。手牌は卓上に残る。',
  },
  score: {
    parts: { effect: '.score-verdict', winningHand: '.score-win .win-hand .mj-tile', yaku: '.score-yaku', points: '.score-pay' },
    note: 'ロンの役読み終了後。上段は和了者と和了点、中段は和了牌を含む14枚。点棒移動欄には放銃者と供託の注記を含む。',
  },
  final: {
    parts: { effect: '.score-final-title', rank: '.standings' },
    note: 'ロンで一局戦を終えた後の最終順位。碧岸では対局結果の見出しと順位表、雷閃では自分の順位と四家の座席別表示を測った。',
  },
}

export async function resultScene(frame, scene, shot, level1 = false) {
  const { parts, note } = scenes[scene]
  const draw = scene === 'draw' || scene === 'settlement'
  const dialog = frame.locator(draw ? '#dialog[open][data-board-draw]' : '#dialog[open][data-score-view=win]')
  await dialog.waitFor()
  if (scene === 'draw') {
    // Before the ledger opens, catch the last declaration after contact.
    await frame.waitForFunction(() => document.querySelector('.score-draw[data-show=reading]') &&
      document.querySelectorAll('.laid-hand:not(.turning)').length === 4)
  } else {
    const skip = dialog.locator('[data-score=skip]')
    if (await skip.isVisible()) await skip.click()
    await dialog.locator('[data-show=settled] .score-controls:not([inert])').waitFor()
    if (scene === 'final') {
      await dialog.locator('.score-primary').click()
      await frame.locator('#dialog[open][data-score-view=final] .standings').waitFor()
    }
    const target = scene === 'final' ? 'final' : draw ? 'settlement' : 'win'
    if (!level1) await frame.locator('[data-target="result.'+target+'"]').waitFor({state:'attached'})
    await frame.locator('.score-scene').evaluate(async panel => {
      const entering = panel.getAnimations({ subtree: true }).filter(a => Number.isFinite(a.effect.getComputedTiming().endTime))
      await Promise.all(entering.map(a => a.finished))
    })
  }
  const boxes = await frame.evaluate(selectors => {
    const bounds = ([key, selector]) => {
      const rects = [...document.querySelectorAll(selector)].map(el => el.getBoundingClientRect())
        .filter(r => r.width && r.height)
      if (!rects.length) throw Error('Missing result area ' + key)
      const x = Math.min(...rects.map(r => r.left)), y = Math.min(...rects.map(r => r.top))
      return [key, [x, y, Math.max(...rects.map(r => r.right)) - x, Math.max(...rects.map(r => r.bottom)) - y]]
    }
    return Object.fromEntries(Object.entries(selectors).map(bounds))
  }, { result: '#dialog', ...parts })
  await shot(boxes)
  return note
}
