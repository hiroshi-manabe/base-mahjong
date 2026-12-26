// The only moving parts belong to the overlay. Map the host's target to
// a 100 × 150 opening. The final clip cuts out the tile, including the
// glow, and lets the tips enter only the narrow gaps around the draw.
const jaw = `<g class="voltage-jaw" stroke="#090c39" stroke-width="3">
  <path fill="#39498d" d="M20-148H47L81-118 68-79 63 12 55 25 54-85 61-111 12-125Z"/>
  <path fill="currentColor" d="M10-155H46L80-124 53-111 36-127H14Z"/>
  <path fill="#fcffdf" stroke="none" d="M25-151H44L72-126 59-130 42-143Z"/>
  <path fill="currentColor" d="M56-112H83L66-75V-22L55 12V-84Z"/>
  <path fill="#fff" stroke="none" d="M59-87 66-103 61-77 59-21Z"/>
  <circle cx="69" cy="-111" r="15" fill="#829ade"/>
  <circle cx="69" cy="-111" r="9" fill="currentColor"/>
</g>`

export function pincer({ layer, target }, { tier, durationMs }) {
  const { x, y, width, height } = target
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('voltage-pincer')
  svg.setAttribute('width', '100%')
  svg.setAttribute('height', '100%')
  Object.assign(svg.dataset, { x, y, width, height, tier })
  svg.style.setProperty('--grip', durationMs + 'ms')
  svg.innerHTML = `<defs>
    <clipPath id="voltage-clear">
      <path clip-rule="evenodd" d="M-240-340H240V-77H68V86H-68V-77H-240Z M-51-76H51V76H-51Z"/>
    </clipPath>
  </defs>
  <g transform="translate(${x} ${y}) scale(${width / 100} ${height / 150})" clip-path="url(#voltage-clear)">
    <g class="voltage-aura" stroke="currentColor" fill="none">
      <rect x="-55" y="-80" width="110" height="160" rx="10" stroke-width="8"/>
      <rect x="-54" y="-79" width="108" height="158" rx="10" stroke="white" stroke-width="3"/>
      <g class="voltage-wave">
        <circle cy="-80" r="97" stroke-width="3"/>
        <circle cy="-80" r="108" stroke-dasharray="24 7 4 6" stroke-width="6"/>
        <circle cy="-80" r="132" stroke-dasharray="3 32" stroke-width="27" stroke="white"/>
      </g>
    </g>
    <g class="voltage-claw">
      <g class="voltage-cell">
        <path fill="#141c5a" stroke="currentColor" stroke-width="4" d="M-23-204H23V-140H-23Z"/>
        <path fill="none" stroke="#fff" stroke-width="6" d="M-14-193H14M-14-182H14"/>
      </g>
      ${jaw}<g transform="scale(-1 1)">${jaw}</g>
      <path fill="#112051" stroke="#c6f6ff" stroke-width="5" d="M-21-170H21L39-151V-124L18-103H-18L-39-124V-151Z"/>
      <path fill="currentColor" d="M-6-159H22L3-141H17L-15-112-5-133H-20Z"/>
    </g>
  </g>`
  layer.append(svg)
}
