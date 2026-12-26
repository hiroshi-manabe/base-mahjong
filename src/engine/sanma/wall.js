// The first 39 tiles are the three 13-tile hands (East, South, West).
// Normal draws continue forwards. Replacements and indicator pairs are
// indexed from the other end so moving the live boundary never moves them.
export const kinds = Object.freeze(['m1', 'm9', ...['p', 's', 'z'].flatMap(s =>
  Array.from({ length: s === 'z' ? 7 : 9 }, (_, i) => s + (i + 1)))])

export function tileSet() {
  return kinds.flatMap(p => [p, p, p, p === 'p5' || p === 's5' ? p[0] + '0' : p])
}

export function shuffleWall(random = Math.random) {
  const tiles = tileSet()
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const tmp = tiles[i]
    tiles[i] = tiles[j]
    tiles[j] = tmp
  }
  return tiles
}

const inventory = tileSet().sort().join(',')
export class SanmaWall {
  #tiles
  #front = 0
  #used = 0
  #kans = 0
  #shown = 1

  constructor(tiles = shuffleWall()) {
    if (!Array.isArray(tiles) || tiles.length !== 108 ||
        tiles.some(p => typeof p !== 'string') || [...tiles].sort().join(',') !== inventory)
      throw new Error('Invalid sanma wall')
    this.#tiles = [...tiles]
  }

  get remaining() { return 108 - this.#front - 14 - this.#used }
  get replacements() { return this.#used }
  get kans() { return this.#kans }
  get canReplace() { return this.remaining > 0 && this.#used < 8 }
  get indicators() { return Array.from({ length: this.#shown }, (_, i) => this.#tiles.at(-9 - i * 2)) }
  get ura() { return Array.from({ length: this.#shown }, (_, i) => this.#tiles.at(-10 - i * 2)) }

  draw() {
    if (!this.remaining) throw new Error('Live wall exhausted')
    return this.#tiles[this.#front++]
  }

  revealKanDora() { this.#shown = this.#kans + 1 }

  // Called only AFTER the ron window. The previous open-kan indicator
  // becomes visible here if there was no intervening discard.
  replace(kind) {
    if (!this.canReplace || !['nuki', 'ankan', 'kakan', 'daiminkan'].includes(kind) ||
        (kind === 'nuki' ? this.#used - this.#kans : this.#kans) >= 4)
      throw new Error('Invalid sanma replacement')
    this.revealKanDora()
    if (kind !== 'nuki') this.#kans++
    if (kind === 'ankan') this.revealKanDora()
    return this.#tiles.at(-(++this.#used))
  }
}
