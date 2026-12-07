import * as THREE from 'three';
import { Engine } from './engine/Engine.js';
import { Input } from './engine/Input.js';
import { Player } from './engine/Player.js';
import { AudioSystem } from './engine/AudioSystem.js';
import { ModelLoader } from './engine/ModelLoader.js';
import { buildLiminalDemo } from './scenes/LiminalDemo.js';

const canvas = document.getElementById('viewport');
const startOverlay = document.getElementById('start-overlay');
const settingsPanel = document.getElementById('settings-panel');
const hudDebug = document.getElementById('hud-debug');
const hudPrompt = document.getElementById('hud-prompt');
const hudToast = document.getElementById('hud-toast');
const hudLevel = document.getElementById('hud-level');

// Panel controls
const resButtons = document.querySelectorAll('[data-res]');
const sliderJitter = document.getElementById('slider-jitter');
const sliderColorBits = document.getElementById('slider-bits');
const sliderDither = document.getElementById('slider-dither');
const sliderScanlines = document.getElementById('slider-scanlines');
const sliderNoise = document.getElementById('slider-noise');
const toggleAudioReact = document.getElementById('toggle-audio');
const sliderAudioGain = document.getElementById('slider-gain');
const devLevelButtons = document.querySelectorAll('[data-level]');
const breathModeButtons = document.querySelectorAll('[data-breath-mode]');
const sliderBreathDepth = document.getElementById('slider-breath-depth');
const sliderBreathSpeed = document.getElementById('slider-breath-speed');
const sliderBreathSmooth = document.getElementById('slider-breath-smooth');
const sliderBreathFov = document.getElementById('slider-breath-fov');
const sliderBreathShake = document.getElementById('slider-breath-shake');
const sliderBreathFlash = document.getElementById('slider-breath-flash');
const sliderBreathDistort = document.getElementById('slider-breath-distort');
const inputAudioFile = document.getElementById('input-audio');
const inputModelFile = document.getElementById('input-model');
const audioTrackLabel = document.getElementById('audio-track-name');

const engine = new Engine(canvas);
const audio = new AudioSystem();
const modelLoader = new ModelLoader(engine.scene);
const demo = buildLiminalDemo(engine.scene, (msg) => showToast(msg, 2.8));
const player = new Player(engine.camera, engine.scene, new THREE.Vector3(0, 0.05, -6.2));

const BREATH_MODES = ['auto', 'bass', 'mid', 'high', 'lfo'];
const breathConfig = {
  mode: 'auto',
  depth: parseFloat(sliderBreathDepth.value),
  speed: parseFloat(sliderBreathSpeed.value),
  smooth: parseFloat(sliderBreathSmooth.value),
  fovAmount: parseFloat(sliderBreathFov.value),
  shakeAmount: parseFloat(sliderBreathShake.value),
  flashAmount: parseFloat(sliderBreathFlash.value),
  distortAmount: parseFloat(sliderBreathDistort.value),
};

let baseJitter = parseFloat(sliderJitter.value);
engine.setPostParam('jitter', baseJitter);
let panelOpen = false;
let devMode = new URLSearchParams(window.location.search).has('dev');
let toastTimer = 0;
let currentLevel = 1;
let stage = 1;
let roomLockedIn = false;
let waitingForRoomEntry = false;
let gateState = { soundLocked: false, eyesLocked: true, backLocked: true };
let progressionStarted = false;
let levelLoading = false;
let customUserTrack = false;

const LEVEL_TRACKS = [
  {
    level: 1,
    url: './assets/audio/level1_tmc.mp3',
    name: 'LVL 1 · 50 TMC [OPEN]',
    unlockMsg: 'LVL 1/3: HLAVNÍ SÁL + JBL ROOM',
  },
  {
    level: 2,
    url: './assets/audio/level2_bass_house.mp3',
    name: 'LVL 2 · 66 BASS HOUSE',
    unlockMsg: 'LVL 2 ODEMČEN: MÍSTNOST OČÍ!',
  },
  {
    level: 3,
    url: './assets/audio/level3_brassy_bass.mp3',
    name: 'LVL 3 · 94 BRASSY BASS',
    unlockMsg: 'LVL 3 ODEMČEN: HLAVA + ZELENÉ BLESKY!',
  },
];

function syncGates(next) {
  gateState = {
    soundLocked: Boolean(next.soundLocked),
    eyesLocked: Boolean(next.eyesLocked),
    backLocked: Boolean(next.backLocked),
  };
  if (typeof demo.setGateStates === 'function') {
    demo.setGateStates(gateState);
  } else if (typeof demo.setUnlockedLevel === 'function') {
    demo.setUnlockedLevel(gateState.backLocked ? (gateState.eyesLocked ? 1 : 2) : 3);
  }
}
syncGates(gateState);

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

async function startLevel(level, notify = true, forceLoop = null) {
  if (levelLoading) return;
  const clamped = Math.max(1, Math.min(3, level));
  const spec = LEVEL_TRACKS[clamped - 1];
  if (!spec) return;

  levelLoading = true;
  try {
    currentLevel = clamped;
    progressionStarted = true;
    devLevelButtons.forEach((btn) => {
      btn.classList.toggle('active', parseInt(btn.dataset.level, 10) === clamped);
    });
    const shouldLoop = forceLoop !== null ? forceLoop : false;
    await audio.loadUrl(spec.url, spec.name, shouldLoop);
    audioTrackLabel.textContent = spec.name;
    if (notify) {
      showToast(spec.unlockMsg, 3.8);
    }
  } catch (err) {
    console.error('Chyba při načítání levelu:', err);
    showToast('CHYBA: CHYBÍ AUDIO SOUBOR (NAHRAJ SLOŽKU assets/)', 4.0);
  } finally {
    levelLoading = false;
  }
}

function devJumpToLevel(lvl) {
  customUserTrack = false;
  stage = lvl;
  roomLockedIn = false;
  waitingForRoomEntry = false;
  syncGates({
    soundLocked: false,
    eyesLocked: lvl < 2,
    backLocked: lvl < 3,
  });
  startLevel(lvl, true, lvl >= 3);
}

audio.onTrackEnded = () => {
  if (customUserTrack) return;
  if (stage === 1) {
    stage = 2;
    roomLockedIn = false;
    waitingForRoomEntry = true;
    syncGates({ soundLocked: false, eyesLocked: false, backLocked: true });
    showToast('TRACK 1 DOHRÁN · VEJDI DO MÍSTNOSTI OČÍ (VLEVO)!', 4.5);
  } else if (stage === 2) {
    stage = 3;
    roomLockedIn = false;
    waitingForRoomEntry = true;
    syncGates({ soundLocked: false, eyesLocked: false, backLocked: false });
    showToast('TRACK 2 DOHRÁN · VEJDI DO ZADNÍ KOMORY S HLAVOU!', 4.5);
  } else if (stage === 3) {
    stage = 4;
    roomLockedIn = false;
    waitingForRoomEntry = false;
    syncGates({ soundLocked: false, eyesLocked: false, backLocked: false });
    showToast('VŠECHNY 3 TRACKY DOHRÁNY — VOLNÝ POHYB!', 4.5);
    startLevel(3, false, true);
  }
};

async function ensureProgressionAudio() {
  await audio.start(false);
  if (!customUserTrack && !progressionStarted) {
    stage = 1;
    roomLockedIn = false;
    waitingForRoomEntry = false;
    syncGates({ soundLocked: false, eyesLocked: true, backLocked: true });
    await startLevel(1, false, false);
  }
}

function showToast(text, seconds = 2.8) {
  hudToast.textContent = text;
  hudToast.classList.add('visible');
  toastTimer = seconds;
}

if (
  typeof audio.getTrackProgress !== 'function' ||
  typeof demo.setUnlockedLevel !== 'function'
) {
  showToast('CHYBA UPLOADU: CHYBÍ PODSLOŽKY engine/ A scenes/', 8.0);
}

function setPanelOpen(open) {
  if (open && !devMode) return;
  panelOpen = open;
  settingsPanel.classList.toggle('open', open);
  if (open && input.isLocked) {
    input.exitPointerLock();
  }
}

function applyDevMode(enabled, notify = false) {
  devMode = enabled;
  document.body.classList.toggle('dev-mode', devMode);
  if (!devMode && panelOpen) {
    setPanelOpen(false);
  }
  if (notify) {
    showToast(devMode ? 'DEV MODE: ON [TAB]' : 'DEV MODE: OFF', 2.0);
  }
}

applyDevMode(devMode, false);

function setBreathMode(mode, notify = false) {
  breathConfig.mode = mode;
  breathModeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.breathMode === mode);
  });
  if (notify) {
    showToast(`AUTOMATIZACE ZDÍ: ${mode.toUpperCase()}`, 2.0);
  }
}

function isGateClosed(item) {
  if (item.gateKey) {
    return Boolean(gateState[`${item.gateKey}Locked`]);
  }
  return Boolean(item.requiredLevel && currentLevel < item.requiredLevel);
}

function tryInteract() {
  for (const item of demo.interactables) {
    if ((item.gateKey || item.requiredLevel) && !isGateClosed(item)) {
      continue;
    }
    const dist = player.position.distanceTo(item.position);
    if (dist <= item.radius) {
      item.onInteract({
        setStatusMessage: (msg) => showToast(msg, 3.0),
        onToggleMusic: async () => {
          if (!progressionStarted && !customUserTrack) {
            await ensureProgressionAudio();
            return;
          }
          const playing = audio.togglePlayPause();
          showToast(playing ? 'HUDBA: PLAY' : 'HUDBA: PAUSE', 1.8);
        },
        onCycleBreathMode: () => {
          const idx = BREATH_MODES.indexOf(breathConfig.mode);
          const next = BREATH_MODES[(idx + 1) % BREATH_MODES.length];
          setBreathMode(next, true);
        },
        onGateInteract: (reqLevel) => {
          const p = audio.getTrackProgress();
          const verb = roomLockedIn ? 'BRÁNA ZAVŘENA' : 'ZAMČENO';
          const base =
            p.duration > 0 && !waitingForRoomEntry
              ? `${verb} — DOHRÁT TRACK (${formatClock(p.remaining)})`
              : `${verb} — VYŽADUJE LVL ${reqLevel}`;
          showToast(devMode ? `${base} | DEV SKIP: [N]` : base, 2.8);
        },
      });
      return;
    }
  }
}

const input = new Input(canvas, {
  onToggleFlashlight: () => {
    player.toggleFlashlight();
    showToast(player.flashlightOn ? 'BATERKA: ON' : 'BATERKA: OFF', 1.2);
  },
  onInteract: tryInteract,
  onTogglePanel: () => {
    if (!devMode) return;
    setPanelOpen(!panelOpen);
  },
  onPointerLockChange: (locked) => {
    startOverlay.classList.toggle('hidden', locked || panelOpen);
  },
});

// Clicking overlay or canvas enters pointer lock + starts audio
startOverlay.addEventListener('click', async () => {
  await ensureProgressionAudio();
  setPanelOpen(false);
  input.requestPointerLock();
});

canvas.addEventListener('click', async () => {
  if (!panelOpen && !input.isLocked) {
    await ensureProgressionAudio();
    input.requestPointerLock();
  }
});

// Resolution buttons (240p / 360p / 480p)
resButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    resButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    engine.setResolution(parseInt(btn.dataset.res, 10));
  });
});

// PS1 Post-process & jitter sliders
sliderJitter.addEventListener('input', () => {
  baseJitter = parseFloat(sliderJitter.value);
  document.getElementById('val-jitter').textContent = baseJitter.toFixed(2);
});

sliderColorBits.addEventListener('input', () => {
  const bits = parseInt(sliderColorBits.value, 10);
  engine.setPostParam('colorBits', bits);
  document.getElementById('val-bits').textContent = `${bits}-bit`;
});

sliderDither.addEventListener('input', () => {
  const v = parseFloat(sliderDither.value);
  engine.setPostParam('dither', v);
  document.getElementById('val-dither').textContent = v.toFixed(2);
});

sliderScanlines.addEventListener('input', () => {
  const v = parseFloat(sliderScanlines.value);
  engine.setPostParam('scanlines', v);
  document.getElementById('val-scanlines').textContent = v.toFixed(2);
});

sliderNoise.addEventListener('input', () => {
  const v = parseFloat(sliderNoise.value);
  engine.setPostParam('noise', v);
  document.getElementById('val-noise').textContent = v.toFixed(2);
});

toggleAudioReact.addEventListener('change', () => {
  audio.enabled = toggleAudioReact.checked;
});

sliderAudioGain.addEventListener('input', () => {
  const v = parseFloat(sliderAudioGain.value);
  audio.reactivityGain = v;
  document.getElementById('val-gain').textContent = `${v.toFixed(1)}x`;
});

devLevelButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!devMode) return;
    devJumpToLevel(parseInt(btn.dataset.level, 10));
  });
});

breathModeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    setBreathMode(btn.dataset.breathMode, true);
  });
});

sliderBreathDepth.addEventListener('input', () => {
  const v = parseFloat(sliderBreathDepth.value);
  breathConfig.depth = v;
  document.getElementById('val-breath-depth').textContent = v.toFixed(2);
});

sliderBreathSpeed.addEventListener('input', () => {
  const v = parseFloat(sliderBreathSpeed.value);
  breathConfig.speed = v;
  document.getElementById('val-breath-speed').textContent = v.toFixed(2);
});

sliderBreathSmooth.addEventListener('input', () => {
  const v = parseFloat(sliderBreathSmooth.value);
  breathConfig.smooth = v;
  document.getElementById('val-breath-smooth').textContent = v.toFixed(2);
});

sliderBreathFov.addEventListener('input', () => {
  const v = parseFloat(sliderBreathFov.value);
  breathConfig.fovAmount = v;
  document.getElementById('val-breath-fov').textContent = v.toFixed(2);
});

sliderBreathShake.addEventListener('input', () => {
  const v = parseFloat(sliderBreathShake.value);
  breathConfig.shakeAmount = v;
  document.getElementById('val-breath-shake').textContent = v.toFixed(2);
});

sliderBreathFlash.addEventListener('input', () => {
  const v = parseFloat(sliderBreathFlash.value);
  breathConfig.flashAmount = v;
  document.getElementById('val-breath-flash').textContent = v.toFixed(2);
});

sliderBreathDistort.addEventListener('input', () => {
  const v = parseFloat(sliderBreathDistort.value);
  breathConfig.distortAmount = v;
  document.getElementById('val-breath-distort').textContent = v.toFixed(2);
});

async function handleAudioFile(file) {
  try {
    customUserTrack = true;
    await audio.loadFile(file);
    audioTrackLabel.textContent = file.name;
    showToast(`AUDIO NAČTENO: ${file.name}`, 2.5);
  } catch (err) {
    console.error(err);
    showToast('CHYBA PŘI NAČÍTÁNÍ AUDIA', 2.5);
  }
}

function handleModelFile(file) {
  const spawnPos = player.position
    .clone()
    .add(player.getForwardXZ().multiplyScalar(3.0));
  spawnPos.y = Math.max(0, player.position.y);

  modelLoader.loadFromFile(file, spawnPos, (_, name) => {
    showToast(`MODEL SPAWNUT: ${name}`, 2.5);
  });
}

inputAudioFile.addEventListener('change', () => {
  if (inputAudioFile.files[0]) {
    handleAudioFile(inputAudioFile.files[0]);
  }
});

inputModelFile.addEventListener('change', () => {
  if (inputModelFile.files[0]) {
    handleModelFile(inputModelFile.files[0]);
  }
});

// Secret Dev Mode toggle: Alt + Shift + D, and Dev level skip: N
window.addEventListener('keydown', (e) => {
  if (e.altKey && e.shiftKey && e.code === 'KeyD' && !e.repeat) {
    e.preventDefault();
    applyDevMode(!devMode, true);
    return;
  }
  if (
    devMode &&
    e.code === 'KeyN' &&
    !e.repeat &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    const next = currentLevel < 3 ? currentLevel + 1 : 1;
    devJumpToLevel(next);
  }
});

// Drag & Drop support for .glb/.gltf and audio files (Dev Mode only)
window.addEventListener('dragover', (e) => {
  if (!devMode) return;
  e.preventDefault();
});

window.addEventListener('drop', (e) => {
  if (!devMode) return;
  e.preventDefault();
  const files = e.dataTransfer?.files;
  if (!files || files.length === 0) return;

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
      handleModelFile(file);
    } else if (
      lower.endsWith('.mp3') ||
      lower.endsWith('.wav') ||
      lower.endsWith('.ogg') ||
      lower.endsWith('.flac')
    ) {
      handleAudioFile(file);
    }
  }
});

// FPS tracking
let fpsFrames = 0;
let fpsAccum = 0;
let currentFps = 60;

engine.start((dt, elapsed) => {
  if (typeof audio.checkTrackEnded === 'function') {
    audio.checkTrackEnded();
  }

  if (!customUserTrack && progressionStarted) {
    const room =
      typeof demo.getPlayerRoom === 'function'
        ? demo.getPlayerRoom(player.position)
        : 'hall';

    if (stage === 1 && !roomLockedIn && room === 'sound') {
      roomLockedIn = true;
      syncGates({ soundLocked: true, eyesLocked: true, backLocked: true });
      showToast('BRÁNA SE ZAVŘELA — DOHRÁT TRACK 1!', 3.6);
    } else if (stage === 2 && waitingForRoomEntry && room === 'eyes') {
      waitingForRoomEntry = false;
      roomLockedIn = true;
      syncGates({ soundLocked: false, eyesLocked: true, backLocked: true });
      startLevel(2, false, false);
      showToast('BRÁNA SE ZAVŘELA — TRACK 2: 66 BASS HOUSE!', 3.8);
    } else if (stage === 3 && waitingForRoomEntry && room === 'back') {
      waitingForRoomEntry = false;
      roomLockedIn = true;
      syncGates({ soundLocked: false, eyesLocked: false, backLocked: true });
      startLevel(3, false, false);
      showToast('BRÁNA SE ZAVŘELA — TRACK 3: 94 BRASSY BASS!', 3.8);
    }
  }

  const origins = demo.soundOrigins ?? [demo.soundOrigin];
  let minDist = Infinity;
  for (const origin of origins) {
    const d = player.position.distanceTo(origin);
    if (d < minDist) minDist = d;
  }
  audio.setSpatialProximity(minDist);

  const bands = audio.getAudioBands();
  engine.setPostParam('bass', bands.bass);

  const cameraFx = demo.update(
    elapsed,
    dt,
    bands,
    engine,
    baseJitter,
    breathConfig,
    player.position
  );
  player.update(dt, elapsed, input, demo.colliders, cameraFx);

  const progress =
    typeof audio.getTrackProgress === 'function'
      ? audio.getTrackProgress()
      : { currentTime: 0, duration: 0, remaining: 0 };

  // Check nearest interactable prompt
  let activePrompt = '';
  for (const item of demo.interactables) {
    if ((item.gateKey || item.requiredLevel) && !isGateClosed(item)) {
      continue;
    }
    if (player.position.distanceTo(item.position) <= item.radius) {
      if ((item.gateKey || item.requiredLevel) && progress.duration > 0 && !waitingForRoomEntry) {
        const prefix = roomLockedIn ? 'BRÁNA ZAVŘENA' : 'ZAMČENO';
        activePrompt = `${prefix} — ODEMKNE SE ZA ${formatClock(progress.remaining)}`;
      } else {
        activePrompt = item.prompt;
      }
      break;
    }
  }
  hudPrompt.textContent = activePrompt;

  if (!progressionStarted) {
    hudLevel.textContent = 'LVL 1/3 · KLIKNI PRO START';
  } else if (customUserTrack) {
    hudLevel.textContent = `CUSTOM TRACK · ${audio.trackName}`;
  } else if (stage >= 4) {
    hudLevel.textContent = 'FREE ROAM · VŠECHNY MÍSTNOSTI ODEMČENY';
  } else if (waitingForRoomEntry && stage === 2) {
    hudLevel.textContent = 'LVL 2 ODEMČEN · VEJDI DO MÍSTNOSTI OČÍ (VLEVO)';
  } else if (waitingForRoomEntry && stage === 3) {
    hudLevel.textContent = 'LVL 3 ODEMČEN · VEJDI DO ZADNÍ KOMORY';
  } else if (roomLockedIn) {
    hudLevel.textContent = `LVL ${stage}/3 · BRÁNA ZAVŘENA · ZBÝVÁ ${formatClock(progress.remaining)}`;
  } else {
    const nextRoomHint =
      stage === 1
        ? 'VEJDI DO JBL ROOMU'
        : stage === 2
          ? 'VEJDI DO MÍSTNOSTI OČÍ'
          : 'VEJDI DO ZADNÍ KOMORY';
    hudLevel.textContent = `LVL ${stage}/3 · ${nextRoomHint} · ZBÝVÁ ${formatClock(progress.remaining)}`;
  }

  // Toast timer
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      hudToast.classList.remove('visible');
    }
  }

  // Update FPS & debug HUD
  fpsFrames += 1;
  fpsAccum += dt;
  if (fpsAccum >= 0.25) {
    currentFps = Math.round(fpsFrames / fpsAccum);
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if (devMode) {
    const p = player.position;
    const bassPct = Math.round(bands.bass * 100);
    hudDebug.textContent =
      `TRXSH PS1 ENGINE v2 | LVL ${currentLevel}/3 | ${currentFps} FPS\n` +
      `XYZ: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\n` +
      `BASS: ${bassPct}% | ZDI: ${breathConfig.mode.toUpperCase()} | TAB: PANEL | N: NEXT LVL`;
  }
});
