import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WaveAudioEngine } from './audio.js';
import { renderTelemetry } from './ui.js';
import { Mechanical1DModule } from './modules/mechanical1d.js';
import { SuperpositionModule } from './modules/superposition.js';
import { Ripple3DModule } from './modules/ripple3d.js';
import { FourierModule } from './modules/fourier.js';
import { DopplerModule } from './modules/doppler.js';
import { EMWaveModule } from './modules/emwave.js';
import { QuizManager } from './modules/quiz.js';

const container = document.getElementById('canvasContainer');
const controlsContainer = document.getElementById('controlsContainer');
const telemetryGrid = document.getElementById('telemetryGrid');
const moduleTitleBadge = document.getElementById('moduleTitleBadge');
const liveFormulaEl = document.getElementById('liveFormula');
const conceptNoteEl = document.getElementById('conceptNote');
const miniGraphCard = document.getElementById('miniGraphCard');
const miniGraphCanvas = document.getElementById('miniGraphCanvas');
const miniGraphTitle = document.getElementById('miniGraphTitle');
const miniGraphSub = document.getElementById('miniGraphSub');
const timeValEl = document.getElementById('timeVal');

// Three.js Core Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090d1a);

let width = container.clientWidth || window.innerWidth - 340;
let height = container.clientHeight || window.innerHeight - 58;

const perspCam = new THREE.PerspectiveCamera(45, width / height, 0.1, 200);
perspCam.position.set(0, 4.5, 13.5);

const orthoFrustum = 10;
const orthoCam = new THREE.OrthographicCamera(
  (-orthoFrustum * width) / height,
  (orthoFrustum * width) / height,
  orthoFrustum,
  -orthoFrustum,
  0.1,
  200
);
orthoCam.position.set(0, 0, 15);

let activeCam = perspCam;
let isOrtho = false;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(width, height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(activeCam, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;

// Lighting
const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.75);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
dirLight.position.set(8, 14, 10);
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
rimLight.position.set(-10, -5, -8);
scene.add(rimLight);

// Grid & Axes Helpers
const helperGroup = new THREE.Group();
const gridHelper = new THREE.GridHelper(24, 24, 0x334155, 0x1e293b);
gridHelper.position.y = -3.2;
const axesHelper = new THREE.AxesHelper(3.5);
helperGroup.add(gridHelper, axesHelper);
scene.add(helperGroup);

// Module Root
const moduleRoot = new THREE.Group();
scene.add(moduleRoot);

const audio = new WaveAudioEngine();

const modules = {
  mechanical1d: new Mechanical1DModule(),
  superposition: new SuperpositionModule(),
  ripple3d: new Ripple3DModule(),
  fourier: new FourierModule(),
  doppler: new DopplerModule(),
  emwave: new EMWaveModule()
};

let currentModuleKey = 'mechanical1d';
let currentModule = null;
let simTime = 0;
let isPlaying = true;
let simSpeed = 1.0;

const ctx = {
  audio,
  miniGraphCard,
  miniGraphCanvas,
  miniGraphTitle,
  miniGraphSub,
  setHUD(badge, formula, note) {
    moduleTitleBadge.textContent = badge;
    liveFormulaEl.textContent = formula;
    conceptNoteEl.textContent = note;
  },
  setTelemetry(items) {
    renderTelemetry(telemetryGrid, items);
  },
  showMiniGraph(show, title = '', sub = '') {
    miniGraphCard.classList.toggle('hidden', !show);
    if (title) miniGraphTitle.textContent = title;
    if (sub) miniGraphSub.textContent = sub;
  }
};

function applyCameraPreset(preset) {
  if (!preset) return;
  const [px, py, pz] = preset.pos;
  const [tx, ty, tz] = preset.target || [0, 0, 0];
  perspCam.position.set(px, py, pz);
  orthoCam.position.set(px, py, pz);
  controls.target.set(tx, ty, tz);
  controls.update();
}

function switchModule(key) {
  if (!modules[key]) return;
  if (currentModule && currentModule.dispose) {
    currentModule.dispose();
  }
  while (moduleRoot.children.length > 0) {
    moduleRoot.remove(moduleRoot.children[0]);
  }
  audio.silence();
  ctx.showMiniGraph(false);
  controlsContainer.innerHTML = '';

  currentModuleKey = key;
  currentModule = modules[key];
  simTime = 0;

  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.module === key);
  });

  currentModule.init(moduleRoot, controlsContainer, ctx);
  applyCameraPreset(currentModule.getCameraPreset?.());
}

// Tab Listeners
document.getElementById('moduleTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (btn) switchModule(btn.dataset.module);
});

// Playback Controls
const btnPlayPause = document.getElementById('btnPlayPause');
btnPlayPause.addEventListener('click', () => {
  isPlaying = !isPlaying;
  btnPlayPause.textContent = isPlaying ? '⏸ หยุดชั่วคราว' : '▶ เล่นต่อ';
});

document.getElementById('btnStep').addEventListener('click', () => {
  isPlaying = false;
  btnPlayPause.textContent = '▶ เล่นต่อ';
  simTime += 0.05;
  if (currentModule) currentModule.update(simTime, 0.05, ctx);
  timeValEl.textContent = simTime.toFixed(2);
});

document.getElementById('btnResetTime').addEventListener('click', () => {
  simTime = 0;
  if (currentModule) currentModule.update(0, 0, ctx);
  timeValEl.textContent = '0.00';
});

const simSpeedInput = document.getElementById('simSpeed');
const simSpeedVal = document.getElementById('simSpeedVal');
simSpeedInput.addEventListener('input', () => {
  simSpeed = parseFloat(simSpeedInput.value);
  simSpeedVal.textContent = `${simSpeed.toFixed(1)}x`;
});

// Camera & Helper Buttons
document.getElementById('btnResetCam').addEventListener('click', () => {
  if (currentModule) applyCameraPreset(currentModule.getCameraPreset?.());
});

const btnToggleOrtho = document.getElementById('btnToggleOrtho');
btnToggleOrtho.addEventListener('click', () => {
  isOrtho = !isOrtho;
  activeCam = isOrtho ? orthoCam : perspCam;
  controls.object = activeCam;
  if (isOrtho) {
    orthoCam.position.set(0, 0, 16);
    controls.target.set(0, 0, 0);
  } else if (currentModule) {
    applyCameraPreset(currentModule.getCameraPreset?.());
  }
  controls.update();
  btnToggleOrtho.textContent = isOrtho ? '📐 มุมมอง 2D' : '📐 มุมมอง 3D';
  btnToggleOrtho.classList.toggle('active', isOrtho);
});

const btnToggleGrid = document.getElementById('btnToggleGrid');
btnToggleGrid.addEventListener('click', () => {
  helperGroup.visible = !helperGroup.visible;
  btnToggleGrid.classList.toggle('active', helperGroup.visible);
});

// Audio Toggle
const btnAudio = document.getElementById('btnAudio');
const audioIcon = document.getElementById('audioIcon');
const audioLabel = document.getElementById('audioLabel');
btnAudio.addEventListener('click', () => {
  const on = audio.toggle();
  audioIcon.textContent = on ? '🔊' : '🔇';
  audioLabel.textContent = on ? 'เสียง: เปิด' : 'เสียง: ปิด';
  btnAudio.classList.toggle('active', on);
  if (!on) audio.silence();
});

// Formula Modal
const formulaModal = document.getElementById('formulaModal');
document.getElementById('btnFormulas').addEventListener('click', () => formulaModal.classList.remove('hidden'));
document.getElementById('btnCloseModal').addEventListener('click', () => formulaModal.classList.add('hidden'));
formulaModal.addEventListener('click', (e) => {
  if (e.target === formulaModal) formulaModal.classList.add('hidden');
});

// Quiz Manager
const quizManager = new QuizManager({
  switchModule,
  getModuleState: () => ({ key: currentModuleKey, state: currentModule?.getState?.() || {} })
});
document.getElementById('btnQuiz').addEventListener('click', () => quizManager.open());

// Resize Handling
function onResize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (!w || !h) return;
  perspCam.aspect = w / h;
  perspCam.updateProjectionMatrix();

  const aspect = w / h;
  orthoCam.left = -orthoFrustum * aspect;
  orthoCam.right = orthoFrustum * aspect;
  orthoCam.top = orthoFrustum;
  orthoCam.bottom = -orthoFrustum;
  orthoCam.updateProjectionMatrix();

  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);

// Animation Loop
let lastNow = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  const dt = isPlaying ? rawDt * simSpeed : 0;
  simTime += dt;
  timeValEl.textContent = simTime.toFixed(2);

  if (currentModule) {
    currentModule.update(simTime, dt, ctx);
  }

  controls.update();
  renderer.render(scene, activeCam);
}

// Start
switchModule('mechanical1d');
requestAnimationFrame(animate);
