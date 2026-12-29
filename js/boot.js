/* Crying Veggies Kitchen v5.0.0-final (Phase 11 final polish).
   WebGL2-ONLY renderer (user request: WebGPU caused freezes/jank on
   their phone). Classic Three.js 0.188.0 WebGLRenderer, vendored
   locally, no CDN, no WebGPU/TSL anywhere.
   Post chain (EffectComposer, HalfFloat HDR):
     RenderPass -> SSAO (High, custom depth-based) -> UnrealBloom
     (Medium/High) -> saturation grade -> OutputPass (ACES + sRGB).
   Low tier renders direct (still ACES). PCFSoft shadows, PMREM room
   environment, planar Reflector discs (High), fog + light shafts.
   Quality Low/Medium/High/Auto with FPS guard, persisted settings.
   Synchronous rendering only — no async render stalls possible. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const params = new URLSearchParams(location.search);
const SETTINGS_KEY = 'cvk-settings-v3';
let settings = { quality: 'auto' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) {}
if (params.get('q')) settings.quality = params.get('q');

const TIERS = {
  low:    { pixelRatio: 1.0, shadow: 512,  bloom: 0,    ssao: false, reflection: false, fog: 0.004, env: 0.18, shafts: false, samples: 0 },
  // v4.2.1 Medium-lite on touch: direct render (no HDR HalfFloat + MSAA
  // composer + bloom at phone DPR — that chain was the fridge lag).
  // Desktop Medium keeps bloom, still no MSAA render target.
  medium: { pixelRatio: IS_TOUCH ? 1.3 : 1.35, shadow: 1024, bloom: IS_TOUCH ? 0 : 0.32, ssao: false, reflection: false, fog: 0.007, env: 0.32, shafts: !IS_TOUCH, samples: 0 },
  high:   { pixelRatio: 1.75, shadow: 2048, bloom: 0.42, ssao: true,  reflection: true,  fog: 0.006, env: 0.27, shafts: true,  samples: 2 }
};
const TIER_ORDER = ['low', 'medium', 'high'];

function detectTier() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  // v4.2.1: phones Auto-start LOW (direct render, DPR 1.15, 512 shadow).
  // The FPS guard steps up to Medium-lite only after sustained >50fps,
  // and the stepped-down tier persists across visits (settings.autoTier).
  if (IS_TOUCH) return 'low';
  if (mem <= 3 || cores <= 4) return 'low';
  if (mem >= 6 && cores >= 8) return 'high';
  return 'medium';
}

const state = {
  mode: TIERS[settings.quality] ? settings.quality : 'auto',
  tier: 'medium',
  ultra: false, // v4.2.2 ultra-lite: DPR 0.85 + shadows off (<20fps)
  backend: 'WebGL2',
  fps: 0,
  postError: null
};
state.tier = state.mode === 'auto' ? detectTier() : state.mode;
if (state.mode === 'auto' && IS_TOUCH) {
  // v4.2.2 mobile-first: phones START ultra-lite (DPR 0.85, shadows
  // off, direct render). Works on PC but not mobile = mobile GPU/perf,
  // so start at the floor and let the FPS guard step UP only after
  // sustained >50fps. Manual Graphics choice still overrides.
  state.tier = 'low'; state.ultra = true;
} else if (state.mode === 'auto' && settings.autoTier === 'ultra') {
  state.tier = 'low'; state.ultra = true; // past slow session stays lite
} else if (state.mode === 'auto' && TIERS[settings.autoTier] &&
    TIER_ORDER.indexOf(settings.autoTier) < TIER_ORDER.indexOf(state.tier))
  state.tier = settings.autoTier; // a past slow session stays stepped down

let renderer = null, composer = null, bloomPass = null, ssaoPass = null;
let sceneRef = null, cameraRef = null;
let reflectionMeshes = [], shaftMeshes = [], sunLight = null, dustMesh = null, envTex = null;
let framesRendered = 0, lastFrameAt = performance.now();
let frameMsAvg = 0;

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(
    { quality: settings.quality, autoTier: settings.autoTier })); } catch (e) {}
}

/* Depth-based SSAO (High tier): reconstructs view position from the
   composer's depth texture, estimates the surface normal from depth
   derivatives, and occludes by nearby depth samples. Replaces the old
   GTAO node with a classic WebGL2 shader pass. */
const SSAOShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 60 },
    projectionMatrixInverse: { value: new THREE.Matrix4() },
    resolution: { value: new THREE.Vector2(1, 1) },
    radius: { value: 0.55 },
    intensity: { value: 0.85 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform mat4 projectionMatrixInverse;
    uniform vec2 resolution;
    uniform float radius;
    uniform float intensity;
    varying vec2 vUv;

    float readDepth(vec2 uv) {
      return texture2D(tDepth, uv).x;
    }
    vec3 viewPos(vec2 uv) {
      float d = readDepth(uv);
      vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec4 view = projectionMatrixInverse * clip;
      return view.xyz / view.w;
    }
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float depth = readDepth(vUv);
      if (depth >= 0.9999) { gl_FragColor = col; return; }
      vec3 pos = viewPos(vUv);
      vec2 texel = 1.0 / resolution;
      vec3 dx = viewPos(vUv + vec2(texel.x, 0.0)) - pos;
      vec3 dy = viewPos(vUv + vec2(0.0, texel.y)) - pos;
      vec3 normal = normalize(cross(dx, dy));
      if (normal.z < 0.0) normal = -normal;
      float ao = 0.0;
      float rot = hash(vUv * resolution) * 6.28318;
      const int SAMPLES = 12;
      for (int i = 0; i < SAMPLES; i++) {
        float fi = float(i);
        float ang = rot + fi * 2.39996; // golden angle spiral
        float r = radius * sqrt((fi + 0.5) / float(SAMPLES));
        // screen-space radius shrinks with distance
        vec2 offset = vec2(cos(ang), sin(ang)) * r / max(1.0, -pos.z) * 0.35;
        vec3 sp = viewPos(vUv + offset);
        vec3 diff = sp - pos;
        float dist = length(diff);
        float rangeCheck = smoothstep(0.0, 1.0, radius * 2.2 / max(dist, 0.0001));
        float occl = max(dot(normal, diff / max(dist, 0.0001)) - 0.08, 0.0);
        ao += occl * rangeCheck;
      }
      ao = 1.0 - clamp(ao / float(SAMPLES) * intensity * 2.4, 0.0, 0.82);
      gl_FragColor = vec4(col.rgb * ao, col.a);
    }`
};

/* Cinematic grade: gentle saturation lift (matches old 1.04), applied
   in linear HDR before OutputPass tone mapping. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.04 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float saturation;
    varying vec2 vUv;
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float luma = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      col.rgb = mix(vec3(luma), col.rgb, saturation);
      gl_FragColor = col;
    }`
};

function disposeComposer() {
  if (composer) {
    composer.passes.forEach(p => { if (p.dispose) p.dispose(); });
    if (composer.renderTarget1) composer.renderTarget1.dispose();
    if (composer.renderTarget2) composer.renderTarget2.dispose();
  }
  composer = null; bloomPass = null; ssaoPass = null;
}

function buildComposer() {
  disposeComposer();
  if (!sceneRef || !cameraRef || !renderer) return;
  const t = TIERS[state.tier];
  if (!t.bloom && !t.ssao) return; // Low: direct render, still ACES
  try {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: t.samples,
      depthTexture: t.ssao ? new THREE.DepthTexture(size.x, size.y) : null
    });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(sceneRef, cameraRef));
    if (t.ssao) {
      ssaoPass = new ShaderPass(SSAOShader);
      ssaoPass.uniforms.tDepth.value = rt.depthTexture;
      ssaoPass.uniforms.cameraNear.value = cameraRef.near;
      ssaoPass.uniforms.cameraFar.value = cameraRef.far;
      ssaoPass.uniforms.projectionMatrixInverse.value.copy(cameraRef.projectionMatrixInverse);
      ssaoPass.uniforms.resolution.value.copy(size);
      composer.addPass(ssaoPass);
    }
    if (t.bloom) {
      bloomPass = new UnrealBloomPass(size.clone(), t.bloom, 0.35, 0.85);
      composer.addPass(bloomPass);
    }
    composer.addPass(new ShaderPass(GradeShader));
    composer.addPass(new OutputPass());
  } catch (e) {
    state.postError = String(e && e.message || e);
    disposeComposer();
  }
}

function applyTier() {
  const t = TIERS[state.tier];
  if (!renderer) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,
    state.ultra ? 0.85 : t.pixelRatio));
  // ultra-lite: shadows fully off (material refresh once on toggle)
  const wantShadows = !state.ultra;
  if (renderer.shadowMap.enabled !== wantShadows) {
    renderer.shadowMap.enabled = wantShadows;
    if (sceneRef) sceneRef.traverse(o => {
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material])
        .forEach(m => { m.needsUpdate = true; });
    });
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (sceneRef) {
    // Low: no IBL sampling at all (per-fragment cost on phone GPUs)
    sceneRef.environment = state.tier === 'low' ? null : envTex;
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
  if (dustMesh) dustMesh.visible = state.tier !== 'low';
  buildComposer();
  updateLabel();
  if (window.__cvk && window.__cvk.onQualityChanged) window.__cvk.onQualityChanged(qualityInfo());
}

function qualityInfo() {
  return {
    mode: state.mode, tier: state.tier, backend: state.backend,
    fps: Math.round(state.fps), post: !!composer, frames: framesRendered,
    lastFrameAgeMs: Math.round(performance.now() - lastFrameAt),
    frameMs: Math.round(frameMsAvg * 10) / 10,
    gtao: TIERS[state.tier].ssao, ssao: TIERS[state.tier].ssao,
    bloom: TIERS[state.tier].bloom,
    pixelRatio: renderer ? renderer.getPixelRatio() : 0,
    calls: renderer ? renderer.info.render.calls : 0,
    tris: renderer ? renderer.info.render.triangles : 0,
    reflection: TIERS[state.tier].reflection, postError: state.postError,
    ultra: state.ultra, version: '5.0.0-final'
  };
}

function setQuality(mode) {
  if (mode !== 'auto' && !TIERS[mode]) return qualityInfo();
  state.mode = mode;
  state.ultra = mode === 'auto' && IS_TOUCH; // touch Auto = ultra-lite floor
  settings.quality = mode;
  saveSettings();
  state.tier = mode === 'auto' ? detectTier() : mode;
  applyTier();
  return qualityInfo();
}

function updateLabel() {
  // v5.0.0: player-facing label only (no fps/backend diagnostics in UI;
  // those stay in qualityInfo() for tests). Menu footer shows version.
  const label = state.mode === 'auto'
    ? 'Auto · ' + state.tier[0].toUpperCase() + state.tier.slice(1) +
      (state.ultra ? ' (lite)' : '')
    : state.tier[0].toUpperCase() + state.tier.slice(1);
  const el = document.getElementById('gfx-label');
  if (el) el.textContent = label;
  const btn = document.getElementById('menu-graphics');
  if (btn) btn.textContent = 'Graphics: ' +
    (state.mode === 'auto' ? 'Auto' : state.mode[0].toUpperCase() + state.mode.slice(1));
}

/* FPS guard: only in Auto. v4.2.1: 500ms windows, step down within ~1s
   under 24fps and PERSIST it; step up slowly (touch caps at Medium). */
let fpsFrames = 0, fpsWindowStart = performance.now(), goodWindows = 0, lastStep = 0;
function fpsTick(now) {
  fpsFrames++;
  if (now - fpsWindowStart < 500) return;
  const fps = fpsFrames * 1000 / (now - fpsWindowStart);
  state.fps = fps;
  fpsFrames = 0; fpsWindowStart = now;
  updateLabel();
  if (state.mode !== 'auto' || now - lastStep < 1000) return;
  const idx = TIER_ORDER.indexOf(state.tier);
  const cap = IS_TOUCH ? 1 : TIER_ORDER.length - 1;
  if (fps < 20 && idx === 0 && !state.ultra) {
    // v4.2.2 ultra-lite floor: DPR 0.85, shadows off, persisted
    state.ultra = true; lastStep = now; goodWindows = 0;
    settings.autoTier = 'ultra'; saveSettings(); applyTier();
  } else if (fps < 24 && idx > 0) {
    state.tier = TIER_ORDER[idx - 1]; lastStep = now; goodWindows = 0;
    settings.autoTier = state.tier; saveSettings(); applyTier();
  } else if (fps > 50 && state.ultra) {
    // phone proving itself: leave ultra-lite first, then tier up later
    if (++goodWindows >= 10) { state.ultra = false; lastStep = now; goodWindows = 0;
      settings.autoTier = 'low'; saveSettings(); applyTier(); }
  } else if (fps > 50 && idx < cap) {
    if (++goodWindows >= 10) { state.tier = TIER_ORDER[idx + 1]; lastStep = now; goodWindows = 0; applyTier(); }
  } else goodWindows = 0;
}

function render(scene, camera) {
  const nowMs = performance.now();
  fpsTick(nowMs);
  // Keep SSAO uniforms in sync with the live camera.
  if (ssaoPass && camera) {
    ssaoPass.uniforms.cameraNear.value = camera.near;
    ssaoPass.uniforms.cameraFar.value = camera.far;
    ssaoPass.uniforms.projectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
  }
  // Shadow map refresh: every frame on High, alternate frames below
  // (moving pieces still track; halves shadow-pass cost on phones).
  if (renderer.shadowMap) {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate =
      state.tier === 'high' || (framesRendered % 2 === 0);
  }
  if (composer) composer.render();
  else renderer.render(scene, camera);
  const dt = performance.now() - nowMs;
  frameMsAvg = frameMsAvg ? frameMsAvg * 0.92 + dt * 0.08 : dt;
  framesRendered++; lastFrameAt = performance.now();
}

function resize() {
  if (!renderer) return;
  const t = TIERS[state.tier];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,
    state.ultra ? 0.85 : t.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    composer.setSize(size.x, size.y);
    if (ssaoPass) ssaoPass.uniforms.resolution.value.copy(size);
    // Depth texture follows render target size in three r188; rebind.
    if (ssaoPass && composer.renderTarget1.depthTexture)
      ssaoPass.uniforms.tDepth.value = composer.renderTarget1.depthTexture;
  }
}

function addReflectionDisc(parent, x, y, z, radius) {
  const disc = new Reflector(new THREE.CircleGeometry(radius, 44), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x4a4a4a // dimmed mirror = glossy counter sheen, not chrome
  });
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(x, y, z);
  disc.name = 'fx-reflection';
  disc.visible = TIERS[state.tier].reflection;
  parent.add(disc);
  reflectionMeshes.push(disc);
  return disc;
}

function applyScene(scene, camera) {
  sceneRef = scene; cameraRef = camera;
  // Image-based lighting from a procedural room (no HDR file needed)
  try {
    if (IS_TOUCH) throw new Error('skip PMREM on touch (boot cost)');
    const pmrem = new THREE.PMREMGenerator(renderer);
    envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();
  } catch (e) { if (!IS_TOUCH) state.postError = 'env: ' + String(e && e.message || e); }
  scene.fog = new THREE.FogExp2(0x0d1218, TIERS[state.tier].fog); // night kitchen haze
  scene.traverse(o => {
    if (o.isDirectionalLight && o.castShadow) sunLight = o;
    // One shadow-casting light only: the pendant spot's 1024 shadow map
    // doubled shadow cost for almost no visible gain in the fridge.
    if (o.isSpotLight) o.castShadow = false;
    if (o.name === 'dust-motes') dustMesh = o;
    if (o.name === 'fx-shaft') {
      // Additive shafts read far stronger through the HDR composer;
      // dim them so Medium/High don't wash the fridge out.
      if (o.material && o.material.opacity !== undefined)
        o.material.opacity *= 0.2;
      shaftMeshes.push(o);
    }
  });
  // True planar reflections (High): glossy counter sheen by the board,
  // stove-top sheen beside the pot. Discs sit on existing surfaces.
  const cut = scene.getObjectByName('cutting-scene');
  const cook = scene.getObjectByName('cooking-scene');
  try {
    if (cut) addReflectionDisc(cut, 0, 0.012, 3.05, 1.55);
    if (cook) addReflectionDisc(cook, 0, 0.058, 1.62, 1.15);
  } catch (e) { state.postError = 'reflection: ' + String(e && e.message || e); }
  applyTier();
}

function bootProgress(pct, msg) {
  if (window.__cvkBootProgress) window.__cvkBootProgress(pct, msg);
}
async function boot() {
  bootProgress(8, 'Warming up the dark kitchen…');
  const canvas = document.getElementById('game-canvas');
  // Friendly fallback: no WebGL2 = clear message, not a black screen.
  let gl2 = null;
  try { gl2 = document.createElement('canvas').getContext('webgl2'); }
  catch (e) { gl2 = null; }
  if (!gl2) throw new Error('WEBGL2_UNAVAILABLE');
  const lose = gl2.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext(); // free the probe context immediately
  bootProgress(20, 'Lighting the stove…');
  renderer = new THREE.WebGLRenderer({
    canvas, antialias: !IS_TOUCH, // v4.2.2: MSAA off on phones (perf)
    stencil: false, depth: true,
    failIfMajorPerformanceCaveat: false, // weak Android GPUs still boot
    powerPreference: IS_TOUCH ? 'default' : 'high-performance'
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    const el = document.getElementById('menu-version');
    if (el) el.textContent = 'Graphics reset — please reload the page';
  });
  state.backend = 'WebGL2';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  window.THREE = THREE;
  window.CVK_RENDERER = renderer;
  window.CVK_POST = {
    backend: state.backend,
    qualityInfo, setQuality, render, resize
  };
  updateLabel();
  const gfxBtn = document.getElementById('menu-graphics');
  if (gfxBtn) gfxBtn.addEventListener('click', () => {
    const order = ['auto', 'high', 'medium', 'low'];
    setQuality(order[(order.indexOf(state.mode) + 1) % order.length]);
  });
  window.addEventListener('resize', resize);
  // Yield once: in the single-file build, window.__CVK_INLINE_SCRIPTS is
  // assigned by the bundle entry AFTER this module evaluates (imports
  // hoist). WebGPU init used to mask this with its await; the sync
  // WebGLRenderer boot must yield so the assignment lands first.
  bootProgress(38, 'Waking the vegetables…');
  await null;
  // Load the classic game scripts now that THREE + renderer exist.
  if (window.__CVK_INLINE_SCRIPTS) {
    // single-file tap-to-play build: game code embedded, no file loads
    for (const code of window.__CVK_INLINE_SCRIPTS)
      (0, eval)(code);
  } else {
    let loaded = 0;
    for (const src of ['js/audio-data-1.js','js/audio-data-2.js','js/audio-data-3.js','js/audio-data-4.js','js/audio-data-5.js','js/audio-data-6.js','js/audio-data-7.js','js/audio-data-8.js','js/audio.js', 'js/game.js']) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src; s.onload = resolve;
        s.onerror = () => reject(new Error('LOAD_FAILED:' + src));
        document.body.appendChild(s);
      });
      loaded++;
      bootProgress(38 + loaded * 24,
        loaded === 1 ? 'Teaching them to scream…' : 'Sharpening the knife…');
    }
  }
  bootProgress(88, 'Opening the fridge…');
  if (window.__cvk) {
    applyScene(window.__cvk.scene, window.__cvk.camera);
    // v4.2.1: NO full-scene compile/double-render warmup — on a phone
    // that blocked boot for seconds. The menu already shows the fridge
    // scene, so its shaders/textures compile on the first menu frames;
    // cut/cook materials compile behind the transition fade.
  }
  bootProgress(100, 'Dinner is ready.');
  const loading = document.getElementById('boot-loading');
  if (loading) {
    loading.classList.add('boot-done');
    setTimeout(() => loading.remove(), 450);
  }
  updateLabel();
}

boot().catch(e => {
  const msg = String(e && e.message || e);
  const friendly = msg === 'WEBGL2_UNAVAILABLE'
    ? 'Sorry — this kitchen needs WebGL2 graphics,<br>' +
      'which this browser could not provide.<br>' +
      'Please try a recent version of Chrome.'
    : 'Sorry — the kitchen could not start.<br>' +
      'Check your connection, then reload.<br>' +
      'A recent version of Chrome works best.';
  if (window.__cvkBootFail) window.__cvkBootFail(friendly);
  else {
    const loading = document.getElementById('boot-loading');
    if (loading) loading.textContent = friendly.replace(/<br>/g, ' ');
  }
});
