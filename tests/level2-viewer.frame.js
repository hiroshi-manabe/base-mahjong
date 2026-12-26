// Loaded before the game boots, only on the framework server. Each trial
// gets its own in-memory checkpoint, preferences and result history.
(() => {
  const frame = window.frameElement
  const data = frame?.level2Storage
  if (!data) return
  // The study owns the logical canvas, including measurements at other
  // resolutions. Normal embeds still honor the game's viewport policy.
  document.documentElement.dataset.viewport = 'embedded'
  // The parent already offers both trial games. Do not navigate out to a
  // persistent save through the framework's full catalogue.
  const css = document.createElement('style')
  css.textContent = '.work-switch { visibility: hidden !important }'
  document.head.append(css)
  Object.defineProperties(window, {
    localStorage: { value: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: key => data.delete(key),
    } },
    indexedDB: { value: undefined }, // use the game's temporary records
  })
  for (const type of ['game-ready', 'game-load-error']) {
    window.addEventListener(type, () => frame.dispatchEvent(new Event(type)), { once: true })
  }
})()
