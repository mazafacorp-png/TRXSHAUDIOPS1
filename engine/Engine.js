import * as THREE from 'three';
import { ps1Uniforms } from './PS1Material.js';

const POST_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAGMENT_SHADER = `
uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uTime;
uniform float uColorLevels;
uniform float uDither;
uniform float uScanlines;
uniform float uNoise;
uniform float uBass;
uniform float uSubDistort;
uniform float uFlash;
uniform vec3 uFlashColor;

varying vec2 vUv;

float bayer4x4(vec2 pos) {
  int x = int(mod(pos.x, 4.0));
  int y = int(mod(pos.y, 4.0));
  int index = x + y * 4;
  float m = 0.0;
  if (index == 0) m = 0.0;
  else if (index == 1) m = 8.0;
  else if (index == 2) m = 2.0;
  else if (index == 3) m = 10.0;
  else if (index == 4) m = 12.0;
  else if (index == 5) m = 4.0;
  else if (index == 6) m = 14.0;
  else if (index == 7) m = 6.0;
  else if (index == 8) m = 3.0;
  else if (index == 9) m = 11.0;
  else if (index == 10) m = 1.0;
  else if (index == 11) m = 9.0;
  else if (index == 12) m = 15.0;
  else if (index == 13) m = 7.0;
  else if (index == 14) m = 13.0;
  else m = 5.0;
  return (m / 16.0) - 0.5;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 pixelCoord = floor(vUv * uResolution);
  vec2 snappedUv = (pixelCoord + 0.5) / uResolution;

  vec2 distUv = snappedUv;
  if (uSubDistort > 0.005) {
    vec2 c = snappedUv - 0.5;
    float dist = length(c);
    float ripple = sin(dist * 12.0 - uTime * 10.0) * 0.006 * uSubDistort;
    float rowHash = hash12(vec2(floor(pixelCoord.y * 0.25), floor(uTime * 16.0)));
    float tearGate = smoothstep(0.45, 1.0, uSubDistort);
    float hTear = sin(pixelCoord.y * 0.35 + uTime * 34.0) * step(0.68, rowHash) * 0.010 * tearGate;
    distUv += normalize(c + 0.0001) * ripple + vec2(hTear, 0.0);
    distUv = clamp(distUv, 0.001, 0.999);
  }

  // True bass-reactive radial motion blur (zero red/blue chromatic aberration)
  float motionStrength = 0.006 + uSubDistort * 0.065 + uFlash * 0.055 + max(0.0, uBass - 0.30) * 0.032;
  vec2 radialDir = distUv - 0.5;
  vec3 col = texture2D(tDiffuse, distUv).rgb * 0.28;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 0.25), 0.0, 1.0)).rgb * 0.20;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 0.50), 0.0, 1.0)).rgb * 0.16;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 0.75), 0.0, 1.0)).rgb * 0.13;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 1.00), 0.0, 1.0)).rgb * 0.10;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 1.30), 0.0, 1.0)).rgb * 0.07;
  col += texture2D(tDiffuse, clamp(distUv - radialDir * (motionStrength * 1.65), 0.0, 1.0)).rgb * 0.06;

  if (uFlash > 0.001) {
    col = mix(col, uFlashColor, clamp(uFlash * 0.62, 0.0, 0.85)) + uFlashColor * (uFlash * 0.30);
  }

  // Ordered Bayer 4x4 dithering + PS1 color quantization
  float ditherOffset = bayer4x4(pixelCoord) * (uDither / max(uColorLevels, 2.0));
  col = clamp(col + ditherOffset, 0.0, 1.0);
  col = floor(col * uColorLevels + 0.5) / uColorLevels;

  // CRT scanlines (exact even/odd pixel rows, zero rolling moire wave)
  if (uScanlines > 0.001) {
    float scan = mod(pixelCoord.y, 2.0);
    col *= 1.0 - uScanlines * 0.28 * (1.0 - scan);
  }

  // Analog grain
  float grain = (hash12(pixelCoord + fract(uTime * 17.3) * 100.0) - 0.5) * uNoise * 0.09;
  col += grain;

  // Clean dark vignette (no colored edge tint)
  vec2 centered = vUv * 2.0 - 1.0;
  float vig = dot(centered, centered);
  col *= clamp(1.0 - vig * 0.24, 0.45, 1.0);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class Engine {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.targetHeight = 360;
    this.running = false;
    this.lastTime = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050208);
    this.scene.fog = new THREE.FogExp2(0x090310, 0.048);

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.1,
      60
    );

    const { width, height } = this._computeRenderDimensions();
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    this.renderTarget.texture.generateMipmaps = false;

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uTime: { value: 0 },
        uColorLevels: { value: 16.0 },
        uDither: { value: 0.50 },
        uScanlines: { value: 0.80 },
        uNoise: { value: 1.00 },
        uBass: { value: 0.0 },
        uSubDistort: { value: 0.0 },
        uFlash: { value: 0.0 },
        uFlashColor: { value: new THREE.Color(0xf2f2f2) },
      },
      vertexShader: POST_VERTEX_SHADER,
      fragmentShader: POST_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    this.postScene.add(quad);

    this._syncSnapUniforms(width, height);
    window.addEventListener('resize', () => this.onResize());
  }

  _computeRenderDimensions() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    const height = this.targetHeight;
    const width = Math.max(160, Math.round(height * aspect));
    return { width, height };
  }

  _syncSnapUniforms(width, height) {
    ps1Uniforms.uSnapX.value = Math.max(64, width * 0.5);
    ps1Uniforms.uSnapY.value = Math.max(48, height * 0.5);
  }

  /**
   * Changes the offscreen PS1 render resolution height (e.g. 240, 360, 480).
   * @param {number} height
   */
  setResolution(height) {
    this.targetHeight = height;
    const dims = this._computeRenderDimensions();
    this.renderTarget.setSize(dims.width, dims.height);
    this.postMaterial.uniforms.uResolution.value.set(dims.width, dims.height);
    this._syncSnapUniforms(dims.width, dims.height);
  }

  /**
   * Updates post-processing or jitter uniforms by key.
   * @param {'jitter'|'colorBits'|'dither'|'scanlines'|'noise'|'bass'|'subDistort'|'flash'|'flashColor'} name
   * @param {number|string|THREE.Color} value
   */
  setPostParam(name, value) {
    if (name === 'jitter') {
      ps1Uniforms.uJitter.value = value;
    } else if (name === 'colorBits') {
      this.postMaterial.uniforms.uColorLevels.value = Math.pow(2, value);
    } else if (name === 'dither') {
      this.postMaterial.uniforms.uDither.value = value;
    } else if (name === 'scanlines') {
      this.postMaterial.uniforms.uScanlines.value = value;
    } else if (name === 'noise') {
      this.postMaterial.uniforms.uNoise.value = value;
    } else if (name === 'bass') {
      this.postMaterial.uniforms.uBass.value = value;
    } else if (name === 'subDistort') {
      this.postMaterial.uniforms.uSubDistort.value = value;
      ps1Uniforms.uSubDistort.value = value;
    } else if (name === 'flash') {
      this.postMaterial.uniforms.uFlash.value = value;
    } else if (name === 'flashColor') {
      this.postMaterial.uniforms.uFlashColor.value.set(value);
    }
  }

  onResize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);

    const dims = this._computeRenderDimensions();
    this.renderTarget.setSize(dims.width, dims.height);
    this.postMaterial.uniforms.uResolution.value.set(dims.width, dims.height);
    this._syncSnapUniforms(dims.width, dims.height);
  }

  /**
   * Starts the fixed-clamped render loop.
   * @param {(dt: number, elapsed: number) => void} updateCallback
   */
  start(updateCallback) {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();

    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);

      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
      const elapsed = now / 1000;

      this.postMaterial.uniforms.uTime.value = elapsed;
      ps1Uniforms.uDistortTime.value = elapsed;

      if (updateCallback) {
        updateCallback(dt, elapsed);
      }

      // Pass 1: Render 3D scene to low-res nearest-neighbor target
      this.renderer.setRenderTarget(this.renderTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);

      // Pass 2: Render post-processed PS1 frame to screen
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    };

    requestAnimationFrame(loop);
  }
}
