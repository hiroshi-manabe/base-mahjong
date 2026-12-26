import './reading.css';

// The sun rises once per spoken name. A double wind is a single step,
// even though the host illuminates both rows on the score sheet.
export default function sunrise({ layer, data }) {
  layer.className = 'inlet-reading';
  layer.style.setProperty('--start', data.index / data.total);
  layer.style.setProperty('--rise', (data.index + 1) / data.total);
  layer.innerHTML = `
    <div class="inlet-dawn">
      <div class="inlet-sun"></div>
      <svg class="inlet-gulls" viewBox="0 0 140 90" fill="#123d4b">
        <path d="M2 43Q16 38 29 48Q40 31 59 29Q41 37 30 55Q17 44 2 43M75 42Q85 40 92 45Q98 37 109 36Q100 39 92 50Q85 44 75 42M91 64Q102 61 112 68Q121 56 137 54Q122 59 113 73Q102 66 91 64"/>
      </svg>
      <svg class="inlet-shore" viewBox="0 0 1000 180" preserveAspectRatio="none">
        <path fill="#2f707d" d="M0 180V1L195 76 265 56 332 104 380 81 405 93 440 92 558 135 587 132 630 152 703 172 739 171 788 151 839 144 865 130 887 132 986 79 1000 80V180Z"/>
        <path fill="#1b5264" d="M0 180V67L230 101 264 92 277 96 300 90 399 133 426 128 473 143 494 141 543 157 607 170 633 180Z M770 180L848 158 885 148 910 128 944 124 1000 99V180Z"/>
        <path fill="#103744" d="M0 180V122L318 114 358 143 402 145 489 173 526 180Z M836 180L872 170 913 159 930 145 946 145 981 120 1000 114V180Z"/>
      </svg>
      <svg class="inlet-glint" viewBox="0 0 240 110" preserveAspectRatio="none" fill="currentColor">
        <path d="M34 0H215L142 3 206 4 152 6 167 8 54 10 79 7 50 5 97 4Z M11 14L151 12 184 15 121 16 135 18 76 19 97 16Z M23 24L105 22 99 24 153 25 73 27Z M99 31L226 29 165 33 190 34 114 35Z M62 42L146 40 118 44Z M26 52L127 50 96 54Z M128 63L214 60 179 64Z M62 71L145 69 134 73Z M107 87L175 84 151 88Z M35 101L106 98 67 102Z"/>
      </svg>
    </div>`;
}
