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
