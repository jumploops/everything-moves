import { STAGES } from './config.js';

export function fmtYears(y) {
  const abs = Math.abs(y);
  if (abs < 1 / 365.25 / 1.8) return `${(y * 365.25 * 24).toFixed(1)} hours`;
  if (abs < 70 / 365.25) return `${(y * 365.25).toFixed(1)} days`;
  if (abs < 2) return `${(y * 12).toFixed(1)} months`;
  if (abs < 10000) return `${y.toFixed(abs < 100 ? 1 : 0)} years`;
  if (abs < 1e6) return `${(y / 1000).toFixed(1)} thousand years`;
  if (abs < 1e9) return `${(y / 1e6).toFixed(2)} million years`;
  return `${(y / 1e9).toFixed(2)} billion years`;
}

export function fmtMyr(m) {
  return fmtYears(m * 1e6);
}

export function sliderToValue(stage, x) {
  const { min, max } = STAGES[stage].time;
  return min * Math.pow(max / min, x);
}

export function valueToSlider(stage, v) {
  const { min, max } = STAGES[stage].time;
  return Math.log(v / min) / Math.log(max / min);
}

export function initUI(cb) {
  const $ = (s) => document.querySelector(s);
  const info = $('#info');
  const stepper = $('#stepper');
  const speed = $('#speed');
  const speedReadout = $('#speedReadout');
  const clockT = $('#clock .t');
  const pauseBtn = $('#pauseBtn');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');

  STAGES.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'step';
    b.dataset.i = i;
    b.innerHTML = `<span class="dot"></span><span class="lbl">${s.short}</span>`;
    b.addEventListener('click', () => cb.onStage(i));
    stepper.appendChild(b);
  });

  prevBtn.addEventListener('click', () => cb.onStep(-1));
  nextBtn.addEventListener('click', () => cb.onStep(1));
  pauseBtn.addEventListener('click', cb.onPause);
  $('#resetBtn').addEventListener('click', cb.onReset);
  speed.addEventListener('input', () => cb.onSlider(speed.value / 1000));

  $('#beginBtn').addEventListener('click', () => {
    $('#intro').classList.add('hidden');
    cb.onBegin();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      cb.onPause();
    } else if (e.code === 'ArrowRight') cb.onStep(1);
    else if (e.code === 'ArrowLeft') cb.onStep(-1);
  });

  let infoTimer = null;

  return {
    setStage(i, sliderX) {
      const s = STAGES[i];
      stepper.querySelectorAll('.step').forEach((b, j) => b.classList.toggle('active', j === i));
      prevBtn.disabled = i === 0;
      nextBtn.disabled = i === STAGES.length - 1;

      info.classList.add('swap');
      clearTimeout(infoTimer);
      infoTimer = setTimeout(() => {
        info.querySelector('.kicker').textContent = s.kicker;
        info.querySelector('h1').textContent = s.title;
        info.querySelector('.body').textContent = s.body;
        info.querySelector('ul').innerHTML = s.facts.map((f) => `<li>${f}</li>`).join('');
        info.querySelector('.caveat').textContent = s.caveat;
        info.classList.remove('swap');
      }, 360);

      speed.value = Math.round(sliderX * 1000);
    },
    setSpeed(stage, value) {
      const label = STAGES[stage].clock === 'myr' ? fmtMyr(value) : fmtYears(value);
      speedReadout.textContent = `${label} / sec`;
    },
    setClock(stage, tYears, tMyr) {
      clockT.textContent = `T + ${STAGES[stage].clock === 'myr' ? fmtMyr(tMyr) : fmtYears(tYears)}`;
    },
    setPaused(p) {
      pauseBtn.textContent = p ? '▶' : '⏸';
    },
  };
}
