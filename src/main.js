import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import {
  STAGES, FADES, LABEL_FADES, SOLAR_SCALE, MESH_COMP, SUN_COMP,
  MOON, MOON_SCALE, MOON_RATE, TWO_PI,
} from './config.js';
import { Universe } from './universe.js';
import { initUI, sliderToValue, valueToSlider } from './ui.js';

// ---------- renderers ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer({ element: document.getElementById('labels') });
labelRenderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.05,
  3.5e6
);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});

const uni = new Universe(scene);

// ---------- state ----------
const START_STAGE = 3; // Sun ⟲ Galaxy

const state = {
  stage: START_STAGE,
  tYears: 0,
  tMyr: 0,
  paused: true, // starts paused behind the intro overlay
  sliderX: STAGES.map((s, i) => valueToSlider(i, s.time.def)),
  fades: {},
  labelFades: {},
  solarScale: SOLAR_SCALE[START_STAGE],
  meshComp: MESH_COMP[START_STAGE],
  sunComp: SUN_COMP[START_STAGE],
  moonScale: MOON_SCALE[START_STAGE],
  moonRate: MOON_RATE[START_STAGE],
  moonPhase: 0, // accumulated so stage-dependent rate changes stay continuous
  planetVis: 1, // stage-4 speed-based fade of planets/helix
  transition: null,
};
let prevTYears = 0;
for (const k in FADES) state.fades[k] = FADES[k][START_STAGE];
for (const k in LABEL_FADES) state.labelFades[k] = LABEL_FADES[k][START_STAGE];

const anchorObj = (i) => uni.anchors[STAGES[i].anchor];
const speedValue = () => sliderToValue(state.stage, state.sliderX[state.stage]);

function stageOffset(i) {
  const c = STAGES[i].camera;
  return new THREE.Vector3().setFromSphericalCoords(
    c.dist,
    THREE.MathUtils.degToRad(c.polar),
    THREE.MathUtils.degToRad(c.azim)
  );
}

function applyControlLimits(i) {
  controls.minDistance = STAGES[i].camera.min;
  controls.maxDistance = STAGES[i].camera.max;
}

// ---------- camera transitions ----------
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const prevAnchorPos = new THREE.Vector3();

function setStage(i, instant = false) {
  i = THREE.MathUtils.clamp(i, 0, STAGES.length - 1);
  if (i === state.stage && !instant) return;

  const toObj = anchorObj(i);
  const toOffset = stageOffset(i);

  if (instant) {
    state.stage = i;
    toObj.getWorldPosition(controls.target);
    camera.position.copy(controls.target).add(toOffset);
    prevAnchorPos.copy(controls.target);
    applyControlLimits(i);
  } else {
    const fromTarget = controls.target.clone();
    const fromOffset = camera.position.clone().sub(fromTarget);
    // bigger zoom jumps get more time so the scene doesn't whip past
    const zoomSpan = Math.abs(Math.log(toOffset.length() / Math.max(fromOffset.length(), 0.01)));
    state.transition = {
      t: 0,
      dur: THREE.MathUtils.clamp(2.6 + 0.4 * zoomSpan, 2.8, 5),
      fromTarget,
      fromDir: fromOffset.clone().normalize(),
      fromDist: Math.max(fromOffset.length(), 0.01),
      toObj,
      toDir: toOffset.clone().normalize(),
      toDist: toOffset.length(),
    };
    controls.enabled = false;
    state.stage = i;
  }

  ui.setStage(i, state.sliderX[i]);
  ui.setSpeed(i, speedValue());
}

// ---------- UI ----------
const ui = initUI({
  onStage: (i) => setStage(i),
  onStep: (d) => setStage(state.stage + d),
  onSlider: (x) => {
    state.sliderX[state.stage] = x;
    ui.setSpeed(state.stage, speedValue());
  },
  onPause: () => {
    state.paused = !state.paused;
    ui.setPaused(state.paused);
  },
  onReset: () => {
    if (STAGES[state.stage].clock === 'myr') state.tMyr = 0;
    else {
      state.tYears = 0;
      state.moonPhase = 0;
      prevTYears = 0;
    }
  },
  onBegin: () => {
    state.paused = false;
    ui.setPaused(false);
  },
});

// ---------- main loop ----------
const clock = new THREE.Clock();
const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _anchor = new THREE.Vector3();
const _spread = new THREE.Vector3();

const expLerp = (cur, target, k) => cur + (target - cur) * k;
const logLerp = (cur, target, k) => Math.exp(expLerp(Math.log(cur), Math.log(target), k));

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const s = state.stage;
  const stage = STAGES[s];
  const v = speedValue();

  // advance the active clock
  if (!state.paused) {
    if (stage.clock === 'myr') state.tMyr += v * dt;
    else state.tYears += v * dt;
  }

  // stage 4: fade planets/helix into the Sun's point of light at high speed
  const planetVisTarget =
    s === 3 && stage.clock === 'years'
      ? 1 - THREE.MathUtils.smoothstep(v, 150, 320)
      : 1;
  state.planetVis = expLerp(state.planetVis, planetVisTarget, Math.min(1, dt * 3));

  // smooth scale + fade targets toward the current stage
  const k = Math.min(1, dt * 1.7);
  state.solarScale = logLerp(state.solarScale, SOLAR_SCALE[s], k);
  state.meshComp = logLerp(state.meshComp, MESH_COMP[s], k);
  state.sunComp = logLerp(state.sunComp, SUN_COMP[s], k);
  state.moonScale = logLerp(state.moonScale, MOON_SCALE[s], k);
  state.moonRate = logLerp(state.moonRate, MOON_RATE[s], k);

  // advance the moon's accumulated phase by however much tYears moved
  const dTY = Math.max(state.tYears - prevTYears, 0);
  state.moonPhase += ((TWO_PI * dTY) / MOON.period) * state.moonRate;
  prevTYears = state.tYears;
  for (const key in FADES) state.fades[key] = expLerp(state.fades[key], FADES[key][s], k);
  for (const key in LABEL_FADES)
    state.labelFades[key] = expLerp(state.labelFades[key], LABEL_FADES[key][s], k);

  // world update
  uni.update({
    tYears: state.tYears,
    tMyr: state.tMyr,
    solarScale: state.solarScale,
    meshComp: state.meshComp,
    sunComp: state.sunComp,
    helixVisible: state.fades.helix > 0.01,
    moonPhase: state.moonPhase,
    moonScale: state.moonScale,
    moonRate: state.moonRate,
    moonPathVisible: state.fades.moonPath > 0.01,
  });

  // apply fades (planet/helix additionally modulated by speed in stage 4)
  for (const key in FADES) {
    let f = state.fades[key];
    if (key === 'planets' || key === 'helix') f *= state.planetVis;
    uni.setFade(key, f);
  }
  for (const key in LABEL_FADES) uni.setLabelFade(key, state.labelFades[key]);

  // camera
  const tr = state.transition;
  if (tr) {
    tr.t += dt;
    const p = easeInOut(Math.min(tr.t / tr.dur, 1));
    tr.toObj.getWorldPosition(_anchor);
    _target.lerpVectors(tr.fromTarget, _anchor, p);
    _dir.lerpVectors(tr.fromDir, tr.toDir, p).normalize();
    let dist = Math.exp(THREE.MathUtils.lerp(Math.log(tr.fromDist), Math.log(tr.toDist), p));
    // Keep both anchors framed: the target sits on the line between them, so
    // pulling back far enough that the farther one fits in the vertical FOV
    // guarantees neither drops off screen. The sin bump is 0 at the endpoints,
    // so start/end framing is untouched.
    const rFrom = _spread.subVectors(tr.fromTarget, _target).length();
    const rTo = _spread.subVectors(_anchor, _target).length();
    const required =
      (Math.max(rFrom, rTo) * 1.3) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    dist = Math.max(dist, required * Math.pow(Math.sin(Math.PI * p), 0.7));
    camera.position.copy(_target).addScaledVector(_dir, dist);
    camera.lookAt(_target); // controls are disabled mid-transition, so aim explicitly
    controls.target.copy(_target);
    if (tr.t >= tr.dur) {
      state.transition = null;
      controls.enabled = true;
      applyControlLimits(s);
      prevAnchorPos.copy(_anchor);
    }
  } else {
    // follow the stage anchor: shift camera + target by its motion
    anchorObj(s).getWorldPosition(_anchor);
    _dir.subVectors(_anchor, prevAnchorPos);
    camera.position.add(_dir);
    controls.target.add(_dir);
    prevAnchorPos.copy(_anchor);
    controls.update();
  }

  // starfield rides along so it never parallaxes or gets left behind
  uni.starfield.position.copy(camera.position);

  ui.setClock(s, state.tYears, state.tMyr);
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

// ---------- boot ----------
uni.update({
  tYears: 0,
  tMyr: 0,
  solarScale: state.solarScale,
  meshComp: state.meshComp,
  sunComp: state.sunComp,
  helixVisible: state.fades.helix > 0.01,
  moonPhase: 0,
  moonScale: state.moonScale,
  moonRate: state.moonRate,
  moonPathVisible: false,
});
setStage(START_STAGE, true);
ui.setPaused(true);
frame();

window.__app = { uni, scene, camera, controls, state, setStage };
