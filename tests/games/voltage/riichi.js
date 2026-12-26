import './voltage.css'

export default function overdrive({ layer, data, durationMs }) {
  layer.style.setProperty('--sweep', durationMs + 'ms')
  layer.innerHTML = `<div class="voltage-sweep">
      <div class="voltage-flare"></div>
      <div class="voltage-racer">
        <b>RIICHI</b><strong>立直</strong><small></small>
      </div>
      <svg viewBox="0 0 300 140" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <path fill="#170931" d="M0 0H300V140H0Z"/>
        <path fill="#ff237a" d="M0 0H290L170 42 205 40 151 78 16 46 129 59Z"/>
        <path fill="#fff983" d="M48 43 143 65 124 92 89 79ZM157 65 271 34 221 80 174 92Z"/>
        <path fill="#fff" d="M72 52 135 67 124 83 101 76ZM163 66 249 44 216 68 178 84Z"/>
        <path fill="#100b29" d="M105 58 118 63 115 78ZM190 57 204 53 196 75Z"/>
        <path fill="#5d36df" d="M0 35 59 48 93 95 139 106 151 140H0ZM300 17 257 48 228 91 168 106 151 140H300Z"/>
        <path fill="#5bfaff" d="M288 0 175 43 182 32 153 45 203 0ZM0 16 92 27 126 51Z M300 60 230 101 300 83Z M132 0 172 0 144 48Z"/>
      </svg>
    </div>`
  layer.querySelector('small').textContent = data.wind + (data.compact ? '家 ' : '家　') + data.name
}
