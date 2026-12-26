import './reading.css';

// The host owns the caption, points and timing. Give each cue a new
// electrical trail, getting hotter with the value of the individual yaku.
export default function charge({ data, layer }) {
  layer.className = 'surge-reading';
  layer.dataset.charge = data.yakuman ? 'max' : data.han > 1 ? 'high' : 'low';
  layer.style.setProperty('--spark-y', [0, -6, 4][data.index % 3] + '%');
  layer.innerHTML = `
    <svg class="surge-trails" viewBox="0 0 1200 480" preserveAspectRatio="none">
      <g fill="currentColor">
        <path d="M445 175L980 0H1200V15L475 160 820 65Z M633 144L1200 28V40Z"/>
        <path d="M451 342L1200 433V480H1050Z M580 341L1200 394V402Z"/>
      </g>
      <g fill="#fe287c">
        <path d="M854 110L1200 57V88Z M925 366L1200 359V385Z M314 345L879 480H693Z"/>
      </g>
      <g fill="#fff">
        <path d="M1005 36L1150 0H1200V6Z M882 408L1200 454V480Z"/>
      </g>
    </svg>
    <svg class="surge-bolt" viewBox="0 0 440 400" preserveAspectRatio="none">
      <path d="M382 -8L222 141 267 132 90 276 210 229 64 412H24L130 276 2 320 219 155 179 160 358 -8Z"/>
      <path d="M220 142L125 185 146 162 0 204 169 148 150 167ZM139 317L240 266 211 309 336 285 191 320 222 283Z"/>
    </svg>`;
}
