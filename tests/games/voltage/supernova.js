import './voltage.css'

export default function supernova({ layer, data, durationMs }) {
  layer.style.setProperty('--sweep', durationMs + 'ms')
  const label = document.createElement('strong')
  label.textContent = data.counted ? '数え役満' : (data.yakuman > 1 ? data.yakuman + '倍役満' : '役満')
  const corona = document.createElement('i')
  layer.append(corona, label)
}
