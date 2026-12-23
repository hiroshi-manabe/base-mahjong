const key = 'base-mahjong.game';
export const games = {
  base: { label: 'ベース', rosterTitle: '雀士一覧', title: 'ベース麻雀', mark: 'base', prefix: 'tsukikage.v1.' },
  tsukikage: { label: '月影', rosterTitle: '雀士帖', title: '月影麻雀', mark: 'moon', prefix: 'base-mahjong.tsukikage.v1.' },
};

const host = typeof window === 'undefined' ? null : window.frameElement?.id === 'play-viewport' ? parent : window;
// index.html resolves direct links and the last game before first paint.
const selection = host?.document.documentElement.dataset.game;
export const gameId = Object.hasOwn(games, selection) ? selection : 'base';
export const game = games[gameId];
export const moon = gameId === 'tsukikage';

export function activateGame() {
  document.body.dataset.game = gameId;
  if (host !== window) {
    document.title = host.document.title;
    window.frameElement.title = game.title;
  }
  try { host.localStorage.setItem(key, gameId); } catch { /* Browser storage may be blocked. */ }
}

export function gameLinks() {
  return '<nav class="work-switch" aria-label="作品"><span>作品</span>' +
    Object.entries(games).map(([id, {label, mark}]) => {
      const current = gameId === id;
      const target = current ? 'aria-current="page"' : 'href="./?game=' + id + '" target="_top"';
      return `<a ${target}><img alt="" src="${import.meta.env.BASE_URL}${mark}.svg">${label}</a>`;
    }).join('') + '</nav>';
}
