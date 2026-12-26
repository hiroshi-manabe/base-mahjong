// Keep the five working tabs and backup controls. This heading and shortcut
// follow the selected filter without access to individual saved matches.
export default function stats({ layer, subscribe, renderDefault, actions }) {
  const heading = document.createElement('strong')
  const button = document.createElement('button')
  button.textContent = '直近10戦の推移'
  button.onclick = () => {
    actions.setFilter('recent', '10')
    actions.showTab(2)
  }
  layer.append(heading, button, renderDefault())
  subscribe(({ title, avgRank }) => {
    heading.textContent = title + '　平均順位 ' + (avgRank?.toFixed(2) ?? '—') + '　'
  })
}
