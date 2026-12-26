// Runs in the trial iframe. Measure the painted bodies, not the reserved slots.
// Timestamps for the observer and Chrome's screencast share Unix milliseconds.
export function observeTrial() {
  const $ = q => document.querySelector(q)
  const bounds = (selector, first = false, text = false) => {
    const nodes = [...document.querySelectorAll(selector)]
    const physical = !!$('.ground[data-physical]')
    const rects = nodes
      // In physical mode these are the transparent registration targets
      // for visible canvas pixels. Still exclude consumed and hidden slots.
      .filter(n => physical && n.matches('.tiles-wall [data-run] i:not([hidden]), #rack .tile-solid, .opponent-hand .tile-solid')
        ? n.checkVisibility() : n.checkVisibility({visibilityProperty: true, opacityProperty: true}))
      .map(n => {
        if (!text || n.querySelector('img')) return n.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(n)
        return range.getBoundingClientRect()
      }).filter(b => b.width && b.height)
    if (first && rects.length>1) rects.length = 1
    if (!rects.length) return null
    const x = Math.max(0, Math.min(...rects.map(b => b.left)))
    const y = Math.max(0, Math.min(...rects.map(b => b.top)))
    const w = Math.min(innerWidth, Math.max(...rects.map(b => b.right))) - x
    const h = Math.min(innerHeight, Math.max(...rects.map(b => b.bottom))) - y
    if (w > 0 && h > 0) return [x, y, w, h].map(v => Math.round(v * 10) / 10)
  }
  function geometry() {
    const result = {}
    const measure = (key, selector, first) => {
      const rect = bounds(selector, first, key === 'effect' && !selector.includes('draw'))
      if (rect) result[key] = rect
    }
    if ($('#dialog[open][data-score-view=win]')) {
      measure('result', '#dialog')
      measure('effect', '.score-scene[data-opening] [data-ink]')
      measure('reading', '.score-win[data-show=reading]:not([data-opening]) [data-ink]')
      measure('winningHand', '.win-hand .mj-tile')
      measure('points', '.score-pay')
      measure('yaku', '.score-yaku')
      measure('banner', '[data-extension=supernova] strong')
      return result
    }
    measure('own', '#rack .hand .hand-tile .mj-tile, #rack .laid-hand .tile-solid')
    measure('tile', '#rack .hand .hand-tile .mj-tile', true)
    measure('hub', '.compass-face')
    measure('rail', '#game-rail')
    measure('rules', '.table-summary')
    measure('counters', '.hub-counters,.table-counters')
    measure('prefs', '.rail-prefs')
    measure('tools', '.rail-tools')
    measure('state', '.hand-state')
    measure('prompt', '.turn-message')
    measure('dora', '.dora-line')
    measure('indicator', '[data-run] [data-indicator]', true)
    measure('actions', '#rack .call-btn')
    if ($('#dialog[open][data-board-draw]')) {
      measure('effect', '.score-draw-title')
      delete result.hub
    }
    for (const [seat, label] of ['own','right','far','left'].entries()) {
      if (seat) {
        const rack = '.opponent-hand.seat-' + seat + ' .concealed'
        measure(label, $(rack)?.closest('[data-physical-rack]') ? rack+' > * > .tile-solid' :
          rack+' .tile-solid, '+rack+'.laid-hand.turning .meld-piece')
      }
      measure('name' + seat, '.nameplate.seat-' + seat)
      measure('scores' + seat, '.center-seat.seat-' + seat + ' .table-score')
      measure('meld' + seat, (seat ? '.opponent-hand.seat-' + seat : '.own-melds') + ' .meld .meld-piece > .tile-solid')
      measure('river' + seat, '.river-anchor.seat-' + seat + ' .mj-tile')
      measure('wall' + seat, '[data-run="' + seat + '"] i')
    }
    measure('discard', '.river-anchor.seat-0 .mj-tile:not(.mj-tile--sideways)', true)
    measure('target', '.winning-source, .hand-tile.selected .mj-tile, .hand-tile:hover .mj-tile')
    measure('waits', '#wait-preview:not([hidden])')
    measure('effect', '.voltage-racer strong, .seat-announcement .call-stroke')
    measure('band', '.voltage-sweep')
    return result
  }
  window.study = { geometry }
  window.study.start = function(key) {
    const markers = {
      riichi: '[data-target="table.riichi"] strong, .riichi-sweep .call-stroke',
      pon: '.call-seal .call-stroke', kan: '.call-seal .call-stroke',
      draw: '.seat-2 .laid-hand.turning', contact: '.winning-source',
      win: '.table-win .call-stroke',
    }
    const selector = markers[key]
    const log = window.study.log = { samples: [] }
    let done = false
    function sample() {
      if (done) return
      const now = performance.timeOrigin + performance.now()
      const seen = !!$(selector)
      if (seen) log.start ??= now
      if (!seen && log.start) log.end ??= now
      if ($('.winning-source')) log.contact ??= now
      if (log.start || log.contact) log.samples.push({time:now, boxes:geometry()})
      requestAnimationFrame(sample)
    }
    window.study.stop = () => { done = true; return log }
    sample()
  }
}
