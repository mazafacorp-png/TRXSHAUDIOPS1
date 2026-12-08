import * as THREE from 'three';

export const ps1Uniforms = {
  uJitter: { value: 0.55 },
  uSnapX: { value: 160.0 },
  uSnapY: { value: 120.0 },
  uSubDistort: { value: 0.0 },
  uDistortTime: { value: 0.0 },
};

export const meltingUniforms = {
  uMeltTime: { value: 0.0 },
  uMeltAmount: { value: 1.0 },
  uMeltBass: { value: 0.0 },
  uMeltPunch: { value: 0.0 },
};

export const breathingUniforms = {
  uBreathTime: { value: 0.0 },
  uBreathPhase: { value: 0.0 },
  uBreathDepth: { value: 1.15 },
  uAudioDrive: { value: 0.0 },
  uAudioMid: { value: 0.0 },
  uAudioHigh: { value: 0.0 },
  uAudioPunch: { value: 0.0 },
};

export const danceUniforms = {
  uDanceTime: { value: 0.0 },
  uDancePhase: { value: 0.0 },
  uDanceSub: { value: 0.0 },
  uDanceBass: { value: 0.0 },
  uDanceKick: { value: 0.0 },
  uDanceHigh: { value: 0.0 },
  uDanceGate: { value: 0.0 },
};

export const komiUniforms = {
  uKomiTime: { value: 0.0 },
  uKomiSub: { value: 0.0 },
};

/**
 * Generates a gritty, nearest-neighbor procedural PS1 texture on an offscreen canvas.
 * @param {'concrete'|'tiles'|'rust'|'carpet'|'toxic'|'void'|'organic'} type
 * @param {{ size?: number, repeatX?: number, repeatY?: number }} [options]
 * @returns {THREE.CanvasTexture}
 */
export function createProceduralTexture(type, options = {}) {
  const size = options.size ?? 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic pseudo-random helper so textures stay consistent on reload
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = (rand() - 0.5) * 40;
      let r = 60;
      let g = 60;
      let b = 60;

      if (type === 'concrete') {
        const stain = Math.sin(x * 0.18) * Math.cos(y * 0.18) * 14;
        const base = 58 + stain + n;
        r = base;
        g = base * 0.98;
        b = base * 1.02;
      } else if (type === 'tiles') {
        const tileSize = Math.max(8, Math.floor(size / 4));
        const isGrout = x % tileSize === 0 || y % tileSize === 0;
        if (isGrout) {
          r = 14 + n * 0.3;
          g = 16 + n * 0.3;
          b = 18 + n * 0.3;
        } else {
          const grime = ((x + y) % (tileSize * 2) < tileSize ? 8 : 0) + n * 0.6;
          r = 68 + grime;
          g = 76 + grime;
          b = 72 + grime;
        }
      } else if (type === 'rust') {
        const streak = Math.sin(x * 0.35 + rand() * 0.4) * 18;
        r = 72 + streak + n;
        g = 34 + streak * 0.4 + n * 0.5;
        b = 26 + n * 0.4;
      } else if (type === 'carpet') {
        const weave = ((x ^ y) & 3) * 5;
        r = 34 + weave + n * 0.5;
        g = 24 + weave * 0.6 + n * 0.4;
        b = 44 + weave + n * 0.6;
      } else if (type === 'toxic') {
        const border = x < 3 || y < 3 || x > size - 4 || y > size - 4;
        const diag = ((x + y) % 16) < 4;
        if (border || diag) {
          r = 45 + n * 0.4;
          g = 225 + n * 0.5;
          b = 20 + n * 0.3;
        } else {
          r = 12 + n * 0.3;
          g = 18 + n * 0.3;
          b = 14 + n * 0.3;
        }
      } else if (type === 'void') {
        const wave = Math.sin(x * 0.25) * Math.cos(y * 0.25) * 24;
        r = 30 + wave + n * 0.7;
        g = 8 + n * 0.3;
        b = 56 + wave * 1.4 + n * 0.8;
      } else if (type === 'organic') {
        const warp = Math.sin(x * 0.22) * 1.4 + Math.cos(y * 0.19) * 1.4;
        const veinA = Math.abs(Math.sin(x * 0.16 + y * 0.11 + warp * 0.45));
        const veinB = Math.abs(Math.cos(x * 0.12 - y * 0.18 - warp * 0.35));
        const ridge = Math.pow(Math.max(0, 1.0 - Math.min(veinA, veinB) * 2.1), 2.0);
        const pore = x % 11 === 0 && y % 9 === 0 ? -12 : 0;
        r = 26 + ridge * 32 + pore + n * 0.45;
        g = 16 + ridge * 13 + pore * 0.6 + n * 0.3;
        b = 34 + ridge * 46 + pore + n * 0.55;
      }

      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function injectPS1VertexSnap(shader) {
  shader.uniforms.uJitter = ps1Uniforms.uJitter;
  shader.uniforms.uSnapX = ps1Uniforms.uSnapX;
  shader.uniforms.uSnapY = ps1Uniforms.uSnapY;
  shader.uniforms.uSubDistort = ps1Uniforms.uSubDistort;
  shader.uniforms.uDistortTime = ps1Uniforms.uDistortTime;

  if (shader.vertexShader.includes('uniform float uJitter;')) {
    return;
  }

  shader.vertexShader =
    `uniform float uJitter;\nuniform float uSnapX;\nuniform float uSnapY;\nuniform float uSubDistort;\nuniform float uDistortTime;\n` +
    shader.vertexShader;

  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    `
    #include <project_vertex>
    if (uSubDistort > 0.001 && gl_Position.w > 0.0001) {
      float wScale = max(gl_Position.w * 0.20, 0.16);
      float waveX = sin(mvPosition.y * 2.2 + uDistortTime * 10.0 + mvPosition.z * 0.6) * 0.06;
      float waveY = cos(mvPosition.x * 2.0 - uDistortTime * 8.5 + mvPosition.z * 0.5) * 0.045;
      float waveZ = sin((mvPosition.x + mvPosition.y) * 1.6 + uDistortTime * 12.0) * 0.03;
      gl_Position.x += (waveX + waveZ) * uSubDistort * wScale;
      gl_Position.y += waveY * uSubDistort * wScale;
    }
    if (uJitter > 0.001 && gl_Position.w > 0.0001) {
      vec2 grid = vec2(uSnapX, uSnapY) / max(uJitter, 0.001);
      vec4 snapped = gl_Position;
      snapped.xyz = gl_Position.xyz / gl_Position.w;
      snapped.x = floor(grid.x * snapped.x + 0.5) / grid.x;
      snapped.y = floor(grid.y * snapped.y + 0.5) / grid.y;
      snapped.xyz *= gl_Position.w;
      gl_Position = mix(gl_Position, snapped, clamp(uJitter, 0.0, 1.0));
    }
    `
  );
}

/**
 * Injects PS1 clip-space vertex snapping into any Three.js material using onBeforeCompile.
 * Guarded against duplicate application on shared materials.
 * @param {THREE.Material} material
 */
export function applyPS1VertexSnap(material) {
  if (!material) return material;
  material.userData = material.userData || {};
  if (material.userData.ps1SnapApplied) {
    return material;
  }
  material.userData.ps1SnapApplied = true;

  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer);
    }
    injectPS1VertexSnap(shader);
  };
  const prevCacheKey =
    typeof material.customProgramCacheKey === 'function'
      ? material.customProgramCacheKey.bind(material)
      : null;
  material.customProgramCacheKey = () =>
    `${prevCacheKey ? `${prevCacheKey()}_` : ''}ps1_vertex_snap_v2`;
  material.needsUpdate = true;
  return material;
}

/**
 * Creates a lightweight PS1-style MeshLambertMaterial with optional procedural texture and vertex jitter.
 * @param {{
 *   color?: number,
 *   map?: THREE.Texture | null,
 *   emissive?: number,
 *   emissiveIntensity?: number,
 *   side?: THREE.Side,
 *   wireframe?: boolean
 * }} [options]
 * @returns {THREE.MeshLambertMaterial}
 */
export function createPS1Material(options = {}) {
  const mat = new THREE.MeshLambertMaterial({
    color: options.color ?? 0xffffff,
    map: options.map ?? null,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 1.0,
    side: options.side ?? THREE.FrontSide,
    wireframe: options.wireframe ?? false,
  });

  if (mat.map) {
    mat.map.magFilter = THREE.NearestFilter;
    mat.map.minFilter = THREE.NearestFilter;
    mat.map.generateMipmaps = false;
  }

  return applyPS1VertexSnap(mat);
}

/**
 * Creates a PS1-style audio-reactive breathing wall material with vertex displacement,
 * finite-difference normal perturbation, and purple/toxic-green emissive pulse.
 * @param {{
 *   color?: number,
 *   map?: THREE.Texture | null,
 *   emissive?: number,
 *   emissiveIntensity?: number,
 *   side?: THREE.Side
 * }} [options]
 * @returns {THREE.MeshLambertMaterial}
 */
export function createBreathingWallMaterial(options = {}) {
  const map =
    options.map !== undefined
      ? options.map
      : createProceduralTexture('organic', { size: 64, repeatX: 4, repeatY: 2 });

  const mat = new THREE.MeshLambertMaterial({
    color: options.color ?? 0xd8cce6,
    map,
    emissive: options.emissive ?? 0x0b0214,
    emissiveIntensity: options.emissiveIntensity ?? 1.0,
    side: options.side ?? THREE.FrontSide,
  });

  if (mat.map) {
    mat.map.magFilter = THREE.NearestFilter;
    mat.map.minFilter = THREE.NearestFilter;
    mat.map.generateMipmaps = false;
  }

  mat.onBeforeCompile = (shader) => {
    for (const key of Object.keys(breathingUniforms)) {
      shader.uniforms[key] = breathingUniforms[key];
    }

    shader.vertexShader =
      `
      uniform float uBreathTime;
      uniform float uBreathPhase;
      uniform float uBreathDepth;
      uniform float uAudioDrive;
      uniform float uAudioMid;
      uniform float uAudioHigh;
      uniform float uAudioPunch;
      varying float vBreathGlow;

      float calcBreathDisp(vec2 uvCoord) {
        vec2 c = clamp(uvCoord, 0.0, 1.0);
        float edge = sin(c.x * 3.14159265) * sin(c.y * 3.14159265);
        float mask = pow(max(edge, 0.0), 0.72);
        float lung = 0.5 + 0.5 * sin(uBreathPhase);
        float ripple = 0.5 + 0.5 * sin(c.x * 9.42477 + uBreathTime * 1.45) * cos(c.y * 6.28318 - uBreathTime * 1.15);
        float tremor = sin(c.x * 28.0 + uBreathTime * 9.0) * sin(c.y * 22.0 - uBreathTime * 7.5) * uAudioHigh * 0.08;
        float mainBulge = 0.06 + lung * 0.16 + uAudioDrive * 0.52 + uAudioPunch * 0.68;
        float waveBulge = ripple * (0.06 + uAudioMid * 0.28 + uAudioPunch * 0.45);
        return max(0.0, (mainBulge + waveBulge + tremor) * uBreathDepth * mask);
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #ifdef USE_UV
        vec2 breathUv = uv;
      #else
        vec2 breathUv = vec2(0.5);
      #endif
      float breathEps = 0.02;
      float breathD0 = calcBreathDisp(breathUv);
      float breathDx = calcBreathDisp(breathUv + vec2(breathEps, 0.0));
      float breathDy = calcBreathDisp(breathUv + vec2(0.0, breathEps));
      vec3 objectNormal = normalize(vec3(-(breathDx - breathD0) * 6.5, -(breathDy - breathD0) * 6.5, 1.0));
      vBreathGlow = clamp(breathD0 / max(uBreathDepth, 0.15), 0.0, 1.4);
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed += normal * breathD0;
      `
    );

    injectPS1VertexSnap(shader);

    shader.fragmentShader =
      `
      uniform float uAudioDrive;
      uniform float uAudioPunch;
      varying float vBreathGlow;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 breathTint = mix(vec3(0.48, 0.0, 0.88), vec3(0.18, 1.0, 0.08), clamp(uAudioDrive * 0.85 + uAudioPunch * 0.5, 0.0, 1.0));
      totalEmissiveRadiance += breathTint * vBreathGlow * (0.28 + uAudioDrive * 0.85 + uAudioPunch * 0.55);
      `
    );
  };

  mat.customProgramCacheKey = () => 'ps1_breathing_wall_v2';
  mat.needsUpdate = true;
  return mat;
}

/**
 * Creates a PS1-style melting/dripping material that sags downward and glows on bass drops.
 * @param {{
 *   color?: number,
 *   map?: THREE.Texture | null,
 *   emissive?: number,
 *   emissiveIntensity?: number,
 *   meltScale?: number,
 *   side?: THREE.Side
 * }} [options]
 * @returns {THREE.MeshLambertMaterial}
 */
export function createMeltingMaterial(options = {}) {
  const mat = new THREE.MeshLambertMaterial({
    color: options.color ?? 0xffffff,
    map: options.map ?? null,
    emissive: options.emissive ?? 0x160422,
    emissiveIntensity: options.emissiveIntensity ?? 0.9,
    side: options.side ?? THREE.FrontSide,
  });

  if (mat.map) {
    mat.map.magFilter = THREE.NearestFilter;
    mat.map.minFilter = THREE.NearestFilter;
    mat.map.generateMipmaps = false;
  }

  const localMeltScale = { value: options.meltScale ?? 1.0 };

  mat.onBeforeCompile = (shader) => {
    for (const key of Object.keys(meltingUniforms)) {
      shader.uniforms[key] = meltingUniforms[key];
    }
    shader.uniforms.uLocalMeltScale = localMeltScale;

    shader.vertexShader =
      `
      uniform float uMeltTime;
      uniform float uMeltAmount;
      uniform float uMeltBass;
      uniform float uMeltPunch;
      uniform float uLocalMeltScale;
      varying float vMeltDrip;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float mDrive = (uMeltAmount + uMeltBass * 0.95 + uMeltPunch * 1.15) * uLocalMeltScale;
      float dripMask = clamp((0.55 - transformed.y) * 0.85, 0.0, 1.5);
      float dripWave = 0.5 + 0.5 * sin(transformed.x * 9.0 + transformed.z * 7.5 + uMeltTime * 2.4);
      float dripSpike = pow(dripWave, 2.2) * dripMask;
      float sag = (0.14 * dripMask + 0.34 * dripSpike) * mDrive;
      transformed.y -= sag;
      transformed.xz *= 1.0 + (sin(transformed.y * 5.0 - uMeltTime * 3.0) * 0.045 + uMeltBass * 0.08 + uMeltPunch * 0.12) * uLocalMeltScale;
      transformed.z += max(0.0, transformed.z) * dripSpike * 0.14 * mDrive;
      vMeltDrip = clamp(dripSpike * 1.2 + uMeltPunch * 0.45, 0.0, 1.4);
      `
    );

    injectPS1VertexSnap(shader);

    shader.fragmentShader =
      `
      uniform float uMeltBass;
      uniform float uMeltPunch;
      varying float vMeltDrip;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 oozeGlow = mix(vec3(0.18, 0.95, 0.08), vec3(0.75, 0.02, 0.95), 0.35 + 0.35 * sin(uMeltBass * 3.14159));
      totalEmissiveRadiance += oozeGlow * vMeltDrip * (0.22 + uMeltBass * 0.65 + uMeltPunch * 0.55);
      `
    );
  };

  mat.customProgramCacheKey = () => 'ps1_melting_v1';
  mat.needsUpdate = true;
  return mat;
}

/**
 * Injects procedural beat-synced humanoid dance deformation + PS1 vertex snapping
 * for static T/A-pose Z-up humanoid models (e.g. kizuna_ai.glb) and attached eye-blood meshes.
 * Styles: 0 = Trap Bounce/Headbang, 1 = Club Sway/Alt Arm Pump,
 *         2 = Hypnotic S-Wave/Twitch, 3 = Hard Rave Hands-Up Pump.
 * @param {THREE.Material} material
 * @param {number} [styleIndex=0]
 * @param {number} [phaseOffset=0]
 */
export function applyPS1DanceDeform(material, styleIndex = 0, phaseOffset = 0.0) {
  if (!material) return material;
  material.userData = material.userData || {};
  if (material.userData.ps1DanceApplied) {
    return material;
  }
  material.userData.ps1DanceApplied = true;
  material.userData.ps1SnapApplied = true;

  const uDanceStyle = { value: styleIndex };
  const uDanceOffset = { value: phaseOffset };

  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer);
    }
    for (const key of Object.keys(danceUniforms)) {
      shader.uniforms[key] = danceUniforms[key];
    }
    shader.uniforms.uDanceStyle = uDanceStyle;
    shader.uniforms.uDanceOffset = uDanceOffset;

    if (!shader.vertexShader.includes('uniform float uDanceStyle;')) {
      shader.vertexShader =
        `
        uniform float uDanceTime;
        uniform float uDancePhase;
        uniform float uDanceSub;
        uniform float uDanceBass;
        uniform float uDanceKick;
        uniform float uDanceHigh;
        uniform float uDanceGate;
        uniform float uDanceStyle;
        uniform float uDanceOffset;

        vec2 kizRot(vec2 v, float a) {
          float c = cos(a);
          float s = sin(a);
          return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
        }
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 kp0 = transformed;
        float kSide = kp0.x >= 0.0 ? 1.0 : -1.0;
        float kPh = uDancePhase + uDanceOffset;
        float kT = uDanceTime + uDanceOffset;
        float kBeat = sin(kPh);
        float kBeat2 = sin(kPh * 2.0);
        float kCos = cos(kPh);

        // Anatomical masks in raw Z-up model space (feet=0.03, hips=1.95, shoulders=3.02, eyes=3.64)
        float kArmSide = smoothstep(0.30, 0.46, abs(kp0.x));
        float kArmZ = smoothstep(2.05, 2.34, kp0.z) * (1.0 - smoothstep(3.08, 3.30, kp0.z));
        float kArmY = 1.0 - smoothstep(0.18, 0.28, kp0.y);
        float kArmMask = kArmSide * kArmZ * kArmY;
        float kElbowMask = smoothstep(0.68, 0.94, abs(kp0.x)) * kArmMask;
        float kHeadMask = smoothstep(3.16, 3.38, kp0.z) * (1.0 - kArmMask);
        float kHairMask = smoothstep(0.14, 0.26, kp0.y) * smoothstep(2.65, 3.15, kp0.z) * (1.0 - kArmMask);
        float kUpperMask = smoothstep(1.90, 2.65, kp0.z);
        float kHipMask = smoothstep(0.35, 1.85, kp0.z);
        float kFootAnchor = smoothstep(0.10, 0.85, kp0.z);

        // Per-style dance parameters (4 completely distinct choreographies)
        float armDown = 0.75;
        float armFwd = 0.30;
        float elbowUp = 0.35;
        float elbowFwd = 0.35;
        float headPitch = 0.0;
        float headRoll = 0.0;
        float torsoTwist = 0.0;
        float torsoLean = 0.0;
        float hipSwayX = 0.0;
        float bounceZ = 0.0;
        float waveAmp = 0.0;

        if (uDanceStyle < 0.5) {
          // STYLE 0 (Main Hall): Heavy Hybrid Trap Bounce & Aggressive Headbang
          float pump = sin(kPh * 1.5) * (0.28 + uDanceSub * 0.36) + uDanceKick * 0.42;
          armDown = 0.76 - pump * 0.65;
          armFwd = 0.46 + uDanceBass * 0.34;
          elbowUp = -0.68 - uDanceKick * 0.58 - uDanceSub * 0.34;
          elbowFwd = 0.54;
          headPitch = 0.16 + uDanceKick * 0.56 + uDanceSub * 0.30 + sin(kPh * 2.0) * 0.14;
          headRoll = kBeat * 0.11;
          torsoTwist = kBeat * (0.18 + uDanceBass * 0.24);
          torsoLean = 0.09 + uDanceKick * 0.20 + uDanceSub * 0.14;
          hipSwayX = kBeat * (0.09 + uDanceSub * 0.09);
          bounceZ = -(abs(kBeat) * 0.18 + uDanceSub * 0.24 + uDanceKick * 0.18);
        } else if (uDanceStyle < 1.5) {
          // STYLE 1 (JBL Sound Room): Bass House Club Sway & Alternating Rave Arm Pump
          float alt = sin(kPh * 1.15) * kSide;
          armDown = 0.32 + alt * (0.72 + uDanceSub * 0.34) - uDanceKick * 0.24;
          armFwd = 0.28 + cos(kPh * 1.15) * kSide * 0.30;
          elbowUp = -0.36 - max(0.0, -alt) * 0.58 - uDanceKick * 0.30;
          elbowFwd = 0.42;
          headPitch = 0.07 + uDanceKick * 0.28;
          headRoll = sin(kPh * 1.15) * (0.30 + uDanceBass * 0.22);
          torsoTwist = cos(kPh * 1.15) * (0.34 + uDanceBass * 0.34);
          torsoLean = sin(kPh * 2.3) * 0.10;
          hipSwayX = sin(kPh * 1.15) * (0.20 + uDanceSub * 0.18);
          bounceZ = -(abs(sin(kPh * 1.15)) * 0.16 + uDanceSub * 0.19);
        } else if (uDanceStyle < 2.5) {
          // STYLE 2 (Bleeding Eyes Room): Hypnotic Surreal S-Wave & Creepy Twitch
          float armRipple = sin(abs(kp0.x) * 3.6 - kPh * 1.8) * (0.42 + uDanceSub * 0.36);
          armDown = 0.54 + armRipple;
          armFwd = 0.24 + cos(abs(kp0.x) * 2.8 - kPh * 1.3) * 0.30;
          elbowUp = sin(kPh * 1.8 + kSide * 1.2) * 0.52;
          elbowFwd = 0.32;
          float twitch = sin(kT * 27.0) * uDanceKick * 0.34;
          headPitch = sin(kPh * 0.7) * 0.20 + uDanceKick * 0.24;
          headRoll = sin(kPh * 0.55) * 0.42 + twitch;
          torsoTwist = sin(kPh * 0.8) * (0.28 + uDanceBass * 0.26);
          torsoLean = cos(kPh * 0.8) * 0.13;
          hipSwayX = sin(kPh * 0.8) * 0.15;
          bounceZ = -uDanceSub * 0.16;
          waveAmp = 0.14 + uDanceSub * 0.18 + uDanceHigh * 0.08;
        } else {
          // STYLE 3 (Back Head Chamber): Hard Rave Double-Hand Sky Pump & Energetic Jump
          float skyPump = abs(sin(kPh * 1.6)) * (0.38 + uDanceSub * 0.40) + uDanceKick * 0.44;
          armDown = -0.54 - skyPump;
          armFwd = 0.30 + sin(kPh * 1.6) * kSide * 0.26;
          elbowUp = 0.24 + uDanceKick * 0.32;
          elbowFwd = 0.38;
          headPitch = 0.12 + uDanceKick * 0.46 + sin(kPh * 3.2) * 0.15;
          headRoll = sin(kPh * 1.6) * 0.22;
          torsoTwist = sin(kPh * 1.6) * (0.38 + uDanceBass * 0.36);
          torsoLean = -0.06 + uDanceKick * 0.16;
          hipSwayX = sin(kPh * 1.6) * (0.16 + uDanceSub * 0.14);
          bounceZ = abs(sin(kPh * 1.6)) * (0.20 + uDanceSub * 0.28 + uDanceKick * 0.18);
        }

        // Freeze completely into a natural lowered-arms pose unless 20-60 Hz sub-bass hits
        armDown = mix(0.78, armDown, uDanceGate);
        armFwd = mix(0.14, armFwd, uDanceGate);
        elbowUp = mix(-0.18, elbowUp, uDanceGate);
        elbowFwd = mix(0.16, elbowFwd, uDanceGate);
        headPitch *= uDanceGate;
        headRoll *= uDanceGate;
        torsoTwist *= uDanceGate;
        torsoLean *= uDanceGate;
        hipSwayX *= uDanceGate;
        bounceZ *= uDanceGate;
        waveAmp *= uDanceGate;

        vec3 kPos = kp0;

        // 1. Elbow bend (forearm around elbow pivot)
        if (kElbowMask > 0.001) {
          vec3 ePiv = vec3(kSide * 0.78, 0.0, 2.74);
          vec3 kRel = kPos - ePiv;
          kRel.xz = kizRot(kRel.xz, -kSide * elbowUp * kElbowMask);
          kRel.xy = kizRot(kRel.xy, -kSide * elbowFwd * kElbowMask);
          kPos = ePiv + kRel;
        }

        // 2. Shoulder rotation (kills T-pose and pumps arms to the beat)
        if (kArmMask > 0.001) {
          vec3 sPiv = vec3(kSide * 0.32, 0.0, 3.00);
          vec3 kRel = kPos - sPiv;
          kRel.xz = kizRot(kRel.xz, -kSide * armDown * kArmMask);
          kRel.xy = kizRot(kRel.xy, -kSide * armFwd * kArmMask);
          kPos = sPiv + kRel;
        }

        // 3. Head bob, nod & tilt around neck pivot (also moves eye-blood meshes identically!)
        if (kHeadMask > 0.001) {
          vec3 nPiv = vec3(0.0, 0.0, 3.22);
          vec3 kRel = kPos - nPiv;
          kRel.yz = kizRot(kRel.yz, headPitch * kHeadMask);
          kRel.xz = kizRot(kRel.xz, headRoll * kHeadMask);
          kPos = nPiv + kRel;
        }

        // 4. Flowing hair whip behind the beat (gated on 20-60 Hz)
        if (kHairMask > 0.001) {
          kPos.x += sin(kPh * 1.5 - kp0.z * 2.0) * (0.06 + uDanceBass * 0.08) * kHairMask * uDanceGate;
          kPos.y += (0.04 + uDanceSub * 0.09 + uDanceKick * 0.06) * kHairMask * uDanceGate;
        }

        // 5. Torso twist & forward/back groove lean around waist
        if (kUpperMask > 0.001) {
          vec3 wPiv = vec3(0.0, 0.0, 2.15);
          vec3 kRel = kPos - wPiv;
          kRel.xy = kizRot(kRel.xy, torsoTwist * kUpperMask);
          kRel.yz = kizRot(kRel.yz, torsoLean * kUpperMask);
          kPos = wPiv + kRel;
        }

        // 6. Surreal full-body S-wave (Style 2)
        if (waveAmp > 0.001) {
          kPos.x += sin(kp0.z * 2.1 - kPh * 1.4) * waveAmp * kFootAnchor;
          kPos.y += cos(kp0.z * 1.8 - kPh * 1.2) * waveAmp * 0.55 * kFootAnchor;
        }

        // 7. Hip sway & beat bounce (feet anchored to ground!)
        kPos.x += hipSwayX * kHipMask;
        kPos.z += bounceZ * kFootAnchor;
        // Slight knee-forward flex when dropping down on bounce
        float kneeMask = sin(clamp(kp0.z / 2.0, 0.0, 1.0) * 3.14159265);
        kPos.y -= max(0.0, -bounceZ) * 0.65 * kneeMask;

        transformed = kPos;
        `
      );
    }

    injectPS1VertexSnap(shader);
  };

  const prevCacheKey =
    typeof material.customProgramCacheKey === 'function'
      ? material.customProgramCacheKey.bind(material)
      : null;
  material.customProgramCacheKey = () =>
    `${prevCacheKey ? `${prevCacheKey()}_` : ''}ps1_dance_v1`;
  material.needsUpdate = true;
  return material;
}

/**
 * Injects a subtle, looping shy idle animation + PS1 vertex snapping for
 * baked Y-up Komi models (feet at y=0, head top at y=2.05, facing +Z).
 * @param {THREE.Material} material
 * @param {number} [phaseOffset=0]
 */
export function applyPS1KomiShyIdle(material, phaseOffset = 0.0) {
  if (!material) return material;
  material.userData = material.userData || {};
  if (material.userData.ps1KomiApplied) {
    return material;
  }
  material.userData.ps1KomiApplied = true;
  material.userData.ps1SnapApplied = true;

  const uKomiOffset = { value: phaseOffset };

  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer);
    }
    for (const key of Object.keys(komiUniforms)) {
      shader.uniforms[key] = komiUniforms[key];
    }
    shader.uniforms.uKomiOffset = uKomiOffset;

    if (!shader.vertexShader.includes('uniform float uKomiOffset;')) {
      shader.vertexShader =
        `
        uniform float uKomiTime;
        uniform float uKomiSub;
        uniform float uKomiOffset;

        vec2 komiRot(vec2 v, float a) {
          float c = cos(a);
          float s = sin(a);
          return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
        }
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 km0 = transformed;
        float kmT = uKomiTime + uKomiOffset;

        // Anatomical masks in Y-up baked Komi space (feet=0.0, waist=1.05, neck=1.64, top=2.05)
        float kmFoot = smoothstep(0.12, 0.55, km0.y);
        float kmChest = smoothstep(0.95, 1.55, km0.y) * (1.0 - smoothstep(1.62, 1.78, km0.y));
        float kmHead = smoothstep(1.60, 1.72, km0.y);
        float kmHair = smoothstep(-0.04, -0.14, km0.z) * smoothstep(1.00, 1.45, km0.y);

        float breathWave = sin(kmT * 1.65);
        float shySway = sin(kmT * 0.78);
        float headTilt = sin(kmT * 0.68);
        float headNod = sin(kmT * 1.36 + 0.6);
        float headYaw = sin(kmT * 0.52);

        vec3 kmPos = km0;

        // 1. Bashful head tilt, soft nod & shy glance around neck pivot
        if (kmHead > 0.001) {
          vec3 nPiv = vec3(0.0, 1.64, 0.0);
          vec3 hRel = kmPos - nPiv;
          hRel.xy = komiRot(hRel.xy, headTilt * 0.065 * kmHead);
          hRel.yz = komiRot(hRel.yz, (headNod * 0.040 + uKomiSub * 0.032) * kmHead);
          hRel.xz = komiRot(hRel.xz, headYaw * 0.075 * kmHead);
          kmPos = nPiv + hRel;
        }

        // 2. Gentle breathing lift, chest expand & shy lateral weight shift (feet anchored)
        kmPos.y += (breathWave * 0.012 + uKomiSub * 0.022) * kmFoot;
        kmPos.z += breathWave * 0.008 * kmChest;
        kmPos.x += shySway * 0.024 * kmFoot;

        // 3. Soft long back-hair sway
        if (kmHair > 0.001) {
          kmPos.x += sin(kmT * 1.35 - km0.y * 2.4) * (0.015 + uKomiSub * 0.020) * kmHair;
        }

        transformed = kmPos;
        `
      );
    }

    injectPS1VertexSnap(shader);
  };

  const prevCacheKey =
    typeof material.customProgramCacheKey === 'function'
      ? material.customProgramCacheKey.bind(material)
      : null;
  material.customProgramCacheKey = () =>
    `${prevCacheKey ? `${prevCacheKey()}_` : ''}ps1_komi_shy_v1`;
  material.needsUpdate = true;
  return material;
}
