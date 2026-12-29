/* Crying Veggies Kitchen v4.0.0 realistic-dark (rendering from v3.0.0 — Phase 2 rendering (unlimited redo).
   Modern Three.js 0.188.0 (vendored locally, no CDN):
   WebGPURenderer where supported, automatic WebGL2 fallback
   (forceWebGL via ?gl=1 or saved preference). RenderPipeline post chain:
   GTAO (High) + emissive bloom (Medium/High) + saturation grade.
   Quality Low/Medium/High/Auto with FPS guard, persisted settings. */
import * as THREE from 'three/webgpu';
import { pass, mrt, normalView, screenUV, builtinAOContext, saturation, vec4, reflector } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const params = new URLSearchParams(location.search);
const SETTINGS_KEY = 'cvk-settings-v3';
let settings = { quality: 'auto', backend: 'auto' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) {}
if (params.get('q')) settings.quality = params.get('q');
const forceWebGL = params.get('gl') === '1' || settings.backend === 'webgl';

const TIERS = {
  low:    { pixelRatio: 1.0,  shadow: 512,  bloom: 0,    gtao: false, reflection: false, fog: 0.004, env: 0.18, shafts: false },
  medium: { pixelRatio: 1.5,  shadow: 1024, bloom: 0.18, gtao: false, reflection: false, fog: 0.007, env: 0.32, shafts: true },
  high:   { pixelRatio: 2.0,  shadow: 2048, bloom: 0.24, gtao: true,  reflection: true,  fog: 0.006, env: 0.27, shafts: true }
};
const TIER_ORDER = ['low', 'medium', 'high'];

function detectTier() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (mem <= 2 || cores <= 3) return 'low';
  if (mem >= 6 && cores >= 8) return 'high';
  return 'medium';
}

const state = {
  mode: TIERS[settings.quality] ? settings.quality : 'auto',
  tier: 'medium',
  backend: '…',
  fps: 0,
  postError: null
};
state.tier = state.mode === 'auto' ? detectTier() : state.mode;

let renderer = null, pipeline = null, sceneRef = null, cameraRef = null;
let reflectionMeshes = [], shaftMeshes = [], sunLight = null;
let renderBusy = false, postDisabled = false;

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

function buildPipeline() {
  pipeline = null;
  if (!sceneRef || !cameraRef || postDisabled) return;
  const t = TIERS[state.tier];
  if (!t.bloom && !t.gtao) return; // Low: direct render, still ACES + grade via tone mapping
  try {
    const scenePass = pass(sceneRef, cameraRef);
    if (t.gtao) {
      const prePass = pass(sceneRef, cameraRef);
      prePass.transparent = false;
      prePass.setMRT(mrt({ output: normalView }));
      const aoPass = ao(prePass.getTextureNode('depth'), prePass.getTextureNode(), cameraRef);
      aoPass.radius.value = 0.35;
      aoPass.thickness.value = 0.6;
      scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
    }
    const col = scenePass.getTextureNode('output');
    let out = col;
    if (t.bloom) out = col.add(bloom(col, t.bloom, 0.35, 1.15));
    const graded = saturation(out, 1.04); // cinematic, not cartoon
    pipeline = new THREE.RenderPipeline(renderer);
    pipeline.outputNode = vec4(graded.rgb, out.a);
  } catch (e) {
    state.postError = String(e && e.message || e);
    pipeline = null;
    postDisabled = true;
  }
}

function applyTier() {
  const t = TIERS[state.tier];
  if (!renderer) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixelRatio));
  if (sceneRef) {
    sceneRef.environmentIntensity = t.env;
    if (sceneRef.fog) sceneRef.fog.density = t.fog;
  }
  if (sunLight) {
    if (sunLight.shadow.mapSize.x !== t.shadow) {
      sunLight.shadow.mapSize.set(t.shadow, t.shadow);
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
    }
    sunLight.shadow.radius = state.tier === 'low' ? 2 : 5;
  }
  reflectionMeshes.forEach(m => { m.visible = t.reflection; });
  shaftMeshes.forEach(m => { m.visible = t.shafts; });
  buildPipeline();
  updateLabel();
  if (window.__cvk && window.__cvk.onQualityChanged) window.__cvk.onQualityChanged(qualityInfo());
}

function qualityInfo() {
  return {
    mode: state.mode, tier: state.tier, backend: state.backend,
    fps: Math.round(state.fps), post: !!pipeline,
    gtao: TIERS[state.tier].gtao, bloom: TIERS[state.tier].bloom,
    reflection: TIERS[state.tier].reflection, postError: state.postError
  };
}

function setQuality(mode) {
  if (mode !== 'auto' && !TIERS[mode]) return qualityInfo();
  state.mode = mode;
  settings.quality = mode;
  saveSettings();
  state.tier = mode === 'auto' ? detectTier() : mode;
  applyTier();
  return qualityInfo();
}

function updateLabel() {
  const label = state.backend + ' · ' +
    (state.mode === 'auto' ? 'Auto (' + state.tier + ')' : state.tier);
  const el = document.getElementById('gfx-label');
  if (el) el.textContent = label;
  const foot = document.getElementById('menu-gfx-label');
  if (foot) foot.textContent = label.toUpperCase();
  const btn = document.getElementById('menu-graphics');
  if (btn) btn.textContent = 'Graphics: ' +
    (state.mode === 'auto' ? 'Auto' : state.mode[0].toUpperCase() + state.mode.slice(1));
}

/* FPS guard: only in Auto. Step down fast, step up slowly. */
let fpsAccum = 0, fpsFrames = 0, fpsWindowStart = performance.now(), goodWindows = 0, lastStep = 0;
function fpsTick(now) {
  fpsFrames++;
  if (now - fpsWindowStart < 2000) return;
  const fps = fpsFrames * 1000 / (now - fpsWindowStart);
  state.fps = fps;
  fpsFrames = 0; fpsWindowStart = now;
  if (state.mode !== 'auto' || now - lastStep < 4000) return;
  const idx = TIER_ORDER.indexOf(state.tier);
  if (fps < 24 && idx > 0) {
    state.tier = TIER_ORDER[idx - 1]; lastStep = now; goodWindows = 0; applyTier();
  } else if (fps > 50 && idx < TIER_ORDER.length - 1) {
    if (++goodWindows >= 3) { state.tier = TIER_ORDER[idx + 1]; lastStep = now; goodWindows = 0; applyTier(); }
  } else goodWindows = 0;
}

function render(scene, camera) {
  fpsTick(performance.now());
  if (pipeline && !renderBusy) {
    renderBusy = true;
    pipeline.renderAsync()
      .catch(e => { state.postError = String(e && e.message || e); postDisabled = true; pipeline = null; })
      .finally(() => { renderBusy = false; });
  } else if (!pipeline) {
    renderer.render(scene, camera);
  }
}

function addReflectionDisc(parent, x, y, z, radius, color) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 44),
    new THREE.MeshStandardNodeMaterial({ color, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.55 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, y, z);
  disc.name = 'fx-reflection';
  const refl = reflector({ target: disc, resolutionScale: 0.5 });
  disc.material.colorNode = refl;
  disc.visible = TIERS[state.tier].reflection;
  parent.add(disc);
  reflectionMeshes.push(disc);
  return disc;
}

function applyScene(scene, camera) {
  sceneRef = scene; cameraRef = camera;
  // Image-based lighting from a procedural room (no HDR file needed)
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  } catch (e) { state.postError = 'env: ' + String(e && e.message || e); }
  scene.fog = new THREE.FogExp2(0x0d1218, TIERS[state.tier].fog); // night kitchen haze
  scene.traverse(o => {
    if (o.isDirectionalLight && o.castShadow) sunLight = o;
    if (o.name === 'fx-shaft') shaftMeshes.push(o);
  });
  // True planar reflections (High): glossy counter sheen by the board,
  // stove-top sheen beside the pot. Discs sit on existing surfaces.
  const cut = scene.getObjectByName('cutting-scene');
  const cook = scene.getObjectByName('cooking-scene');
  try {
    if (cut) addReflectionDisc(cut, 0, 0.012, 3.05, 1.55, 0x8a6a4a);
    if (cook) addReflectionDisc(cook, 0, 0.058, 1.62, 1.15, 0x4a5a68);
  } catch (e) { state.postError = 'reflection: ' + String(e && e.message || e); }
  applyTier();
}

async function boot() {
  const canvas = document.getElementById('game-canvas');
  renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
  try { await renderer.init(); }
  catch (e) { // WebGPU init failed: automatic WebGL2 fallback retry
    if (forceWebGL) throw e;
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: true });
    await renderer.init();
  }
  state.backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  window.THREE = THREE;
  window.CVK_RENDERER = renderer;
  window.CVK_POST = {
    backend: state.backend,
    qualityInfo, setQuality, render,
    resize() { /* pipeline targets follow renderer size automatically */ }
  };
  updateLabel();
  const gfxBtn = document.getElementById('menu-graphics');
  if (gfxBtn) gfxBtn.addEventListener('click', () => {
    const order = ['auto', 'high', 'medium', 'low'];
    setQuality(order[(order.indexOf(state.mode) + 1) % order.length]);
  });
  // Load the classic game scripts now that THREE + renderer exist.
  for (const src of ['js/audio.js', 'js/game.js']) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.body.appendChild(s);
    });
  }
  if (window.__cvk) applyScene(window.__cvk.scene, window.__cvk.camera);
  const loading = document.getElementById('boot-loading');
  if (loading) loading.remove();
  updateLabel();
}

boot().catch(e => {
  const loading = document.getElementById('boot-loading');
  if (loading) loading.textContent = 'Could not start the kitchen: ' + (e && e.message || e);
  console.error(e);
});
