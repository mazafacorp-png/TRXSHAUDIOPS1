import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { preparePS1Model } from '../engine/ModelLoader.js';
import {
  applyPS1DanceDeform,
  applyPS1KomiShyIdle,
  breathingUniforms,
  createBreathingWallMaterial,
  createMeltingMaterial,
  createPS1Material,
  createProceduralTexture,
  danceUniforms,
  komiUniforms,
  meltingUniforms,
} from '../engine/PS1Material.js';

/**
 * Builds the playable PS1 liminal horror demo level.
 * @param {THREE.Scene} scene
 * @param {(msg: string) => void} [onNotify]
 */
export function buildLiminalDemo(scene, onNotify = null) {
  const colliders = [];
  const interactables = [];

  const concreteMat = createPS1Material({
    map: createProceduralTexture('concrete', { size: 64, repeatX: 4, repeatY: 2 }),
  });
  const floorTileMat = createPS1Material({
    map: createProceduralTexture('tiles', { size: 64, repeatX: 12, repeatY: 16 }),
  });
  const corridorTileMat = createPS1Material({
    map: createProceduralTexture('tiles', { size: 64, repeatX: 3, repeatY: 6 }),
  });
  const rustMat = createPS1Material({
    map: createProceduralTexture('rust', { size: 64, repeatX: 2, repeatY: 2 }),
  });
  const carpetMat = createPS1Material({
    map: createProceduralTexture('carpet', { size: 64, repeatX: 4, repeatY: 4 }),
  });
  const toxicMat = createPS1Material({
    map: createProceduralTexture('toxic', { size: 64, repeatX: 1, repeatY: 1 }),
    emissive: 0x39ff14,
    emissiveIntensity: 0.45,
  });
  const voidMat = createPS1Material({
    map: createProceduralTexture('void', { size: 64, repeatX: 2, repeatY: 2 }),
    emissive: 0x440077,
    emissiveIntensity: 0.35,
  });

  /**
   * Adds a box mesh and optionally registers its world-space AABB collider.
   */
  function addBox(x, y, z, w, h, d, material, solid = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    scene.add(mesh);

    if (solid) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  }

  // Base ambient + hemisphere fill light so models & rooms read clearly
  const ambient = new THREE.AmbientLight(0x4a3d60, 2.65);
  scene.add(ambient);
  const hemiLight = new THREE.HemisphereLight(0x756394, 0x261f33, 1.15);
  scene.add(hemiLight);

  const texLoader = new THREE.TextureLoader();
  const loadPS1Tex = (url, repeatX = 1, repeatY = 1) => {
    const tex = texLoader.load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  };
  const objLoader = new OBJLoader();
  const gltfLoader = new GLTFLoader();

  // =========================================================
  // 1 & 2. SHARED CHAMBER ENCLOSURE WALLS (Main Hall removed — Warp Room is sole hub)
  // =========================================================
  // Front wall of Breathing Chamber (z = -24.25) with sealed doorway
  addBox(-7.375, 4.25, -24.25, 9.75, 9.0, 0.5, concreteMat);
  addBox(7.375, 4.25, -24.25, 9.75, 9.0, 0.5, concreteMat);
  addBox(0, 6.175, -24.25, 5.0, 5.15, 0.5, concreteMat);

  const breathDoorStripMat = createPS1Material({
    color: 0x9b00ff,
    emissive: 0x9b00ff,
    emissiveIntensity: 0.95,
  });
  addBox(0, 3.52, -23.95, 4.6, 0.16, 0.16, breathDoorStripMat, false);

  // West wall of Sound Room (x = 12.25) with doorway gap (z = -11 to -17)
  addBox(12.25, 4.25, -7.5, 0.5, 9.0, 7, concreteMat);
  addBox(12.25, 4.25, -20.5, 0.5, 9.0, 7, concreteMat);
  addBox(12.25, 5.95, -14, 0.5, 5.6, 6, concreteMat);

  // East wall of Bleeding Eyes Room (x = -12.25) with doorway gap (z = -11 to -17)
  addBox(-12.25, 4.25, -7.5, 0.5, 9.0, 7, concreteMat);
  addBox(-12.25, 4.25, -20.5, 0.5, 9.0, 7, concreteMat);
  addBox(-12.25, 5.95, -14, 0.5, 5.6, 6, concreteMat);

  // =========================================================
  // 3. BLEEDING SUB-BASS EYES ROOM (x = -12 to -24, z = -10 to -18)
  // =========================================================
  const eyeWallMat = createPS1Material({
    map: loadPS1Tex('./assets/textures/void_eyes_wall.png', 3, 2),
    emissive: 0x1a0208,
    emissiveIntensity: 0.45,
  });

  addBox(-18, -0.25, -14, 12, 0.5, 8, carpetMat); // Floor
  addBox(-18, 6.25, -14, 12, 0.5, 8, eyeWallMat); // High ceiling
  addBox(-24.25, 3.0, -14, 0.5, 6.5, 8.5, eyeWallMat); // Far wall
  addBox(-18, 3.0, -9.75, 12.5, 6.5, 0.5, eyeWallMat); // North wall
  addBox(-18, 3.0, -18.25, 12.5, 6.5, 0.5, eyeWallMat); // South wall

  // Glowing crimson strip above Bleeding Eyes entrance
  addBox(
    -12.25,
    3.2,
    -14,
    0.6,
    0.16,
    5.2,
    createPS1Material({
      color: 0xff1133,
      emissive: 0xcc0022,
      emissiveIntensity: 0.95,
    }),
    false
  );

  const eyeRoomRedLight = new THREE.PointLight(0xff1133, 5.8, 24, 1.1);
  eyeRoomRedLight.position.set(-18.5, 4.0, -14.0);
  scene.add(eyeRoomRedLight);

  const eyeRoomPurpleLight = new THREE.PointLight(0x9b00ff, 4.8, 22, 1.15);
  eyeRoomPurpleLight.position.set(-15.0, 3.8, -14.0);
  scene.add(eyeRoomPurpleLight);

  // 20 Animated Sub-Bass-Opening Bleeding Eyes + Blood Streams & Drops
  const lidMat = createPS1Material({
    color: 0x260610,
    emissive: 0x180008,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide,
  });
  const bloodMat = createMeltingMaterial({
    color: 0xd80018,
    emissive: 0x660008,
    emissiveIntensity: 0.9,
    meltScale: 1.5,
  });
  const bloodPoolMat = createPS1Material({
    color: 0x990012,
    emissive: 0x440006,
    emissiveIntensity: 0.65,
  });
  const eyeballFallbackMat = createPS1Material({
    color: 0xf4ecec,
    emissive: 0x220408,
  });
  const upperLidGeo = new THREE.SphereGeometry(
    0.4,
    10,
    6,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.52
  );
  const lowerLidGeo = new THREE.SphereGeometry(
    0.4,
    10,
    6,
    0,
    Math.PI * 2,
    Math.PI * 0.48,
    Math.PI * 0.52
  );
  const fallbackEyeGeo = new THREE.SphereGeometry(0.35, 10, 8);
  const bloodStreamGeo = new THREE.CylinderGeometry(0.075, 0.018, 0.9, 6, 5);
  bloodStreamGeo.translate(0, -0.45, 0);
  const bloodPoolGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.03, 8);
  const bloodDropGeo = new THREE.OctahedronGeometry(0.05, 0);

  const eyeSpecs = [
    // Far wall (x = -23.9, offset inward in front of speaker wall)
    { x: -23.42, y: 1.65, z: -11.4, rx: 0, ry: Math.PI / 2, s: 1.05 },
    { x: -23.42, y: 3.55, z: -11.4, rx: 0, ry: Math.PI / 2, s: 0.95 },
    { x: -23.42, y: 2.55, z: -14.0, rx: 0, ry: Math.PI / 2, s: 1.35 },
    { x: -23.42, y: 1.65, z: -16.6, rx: 0, ry: Math.PI / 2, s: 1.05 },
    { x: -23.42, y: 3.55, z: -16.6, rx: 0, ry: Math.PI / 2, s: 0.95 },
    // North wall (z = -10.05, offset inward in front of speaker wall)
    { x: -14.6, y: 1.85, z: -10.53, rx: 0, ry: 0, s: 0.95 },
    { x: -17.3, y: 3.4, z: -10.53, rx: 0, ry: 0, s: 1.1 },
    { x: -20.2, y: 1.85, z: -10.53, rx: 0, ry: 0, s: 1.0 },
    { x: -22.3, y: 3.4, z: -10.53, rx: 0, ry: 0, s: 0.9 },
    // South wall (z = -17.95, offset inward in front of speaker wall)
    { x: -14.6, y: 3.35, z: -17.47, rx: 0, ry: Math.PI, s: 0.95 },
    { x: -17.3, y: 1.85, z: -17.47, rx: 0, ry: Math.PI, s: 1.1 },
    { x: -20.2, y: 3.35, z: -17.47, rx: 0, ry: Math.PI, s: 1.0 },
    { x: -22.3, y: 1.85, z: -17.47, rx: 0, ry: Math.PI, s: 0.9 },
    // Entry flank walls (x = -12.55, offset inward in front of speaker wall)
    { x: -13.03, y: 2.4, z: -10.6, rx: 0, ry: -Math.PI / 2, s: 0.85 },
    { x: -13.03, y: 2.4, z: -17.4, rx: 0, ry: -Math.PI / 2, s: 0.85 },
    // Ceiling staring straight down (y = 5.95)
    { x: -15.5, y: 5.95, z: -12.2, rx: Math.PI / 2, ry: 0, s: 1.15 },
    { x: -15.5, y: 5.95, z: -15.8, rx: Math.PI / 2, ry: 0, s: 1.15 },
    { x: -20.5, y: 5.95, z: -12.2, rx: Math.PI / 2, ry: 0, s: 1.15 },
    { x: -20.5, y: 5.95, z: -15.8, rx: Math.PI / 2, ry: 0, s: 1.15 },
    { x: -18.0, y: 5.95, z: -14.0, rx: Math.PI / 2, ry: 0, s: 1.3 },
  ];

  const bleedingEyes = [];
  const bloodStreams = [];
  const bloodDrops = [];

  eyeSpecs.forEach((spec, idx) => {
    const unit = new THREE.Group();
    unit.position.set(spec.x, spec.y, spec.z);
    unit.rotation.set(spec.rx, spec.ry, 0);
    unit.scale.setScalar(spec.s);
    scene.add(unit);

    const eyeballHolder = new THREE.Group();
    const fallbackBall = new THREE.Mesh(fallbackEyeGeo, eyeballFallbackMat);
    eyeballHolder.add(fallbackBall);
    unit.add(eyeballHolder);

    const upperLid = new THREE.Mesh(upperLidGeo, lidMat);
    const lowerLid = new THREE.Mesh(lowerLidGeo, lidMat);
    unit.add(upperLid, lowerLid);

    bleedingEyes.push({ unit, eyeballHolder, upperLid, lowerLid, phase: idx * 0.45 });

    // World-vertical blood stream dripping from underneath each eye
    const stream = new THREE.Mesh(bloodStreamGeo, bloodMat);
    stream.position.set(spec.x, spec.y - 0.25 * spec.s, spec.z);
    scene.add(stream);
    bloodStreams.push(stream);

    if (spec.rx === 0) {
      const pool = new THREE.Mesh(bloodPoolGeo, bloodPoolMat);
      pool.position.set(spec.x, 0.02, spec.z);
      pool.scale.setScalar(spec.s * 0.85);
      scene.add(pool);
    }

    const drop = new THREE.Mesh(bloodDropGeo, bloodMat);
    drop.scale.set(0.65, 2.2, 0.65);
    scene.add(drop);
    bloodDrops.push({
      mesh: drop,
      x: spec.x,
      topY: spec.y - 0.35 * spec.s,
      z: spec.z,
      y: 0.1 + ((idx * 0.37) % Math.max(0.5, spec.y - 0.4)),
      vy: 0.6 + (idx % 4) * 0.25,
    });
  });

  // =========================================================
  // 4. SOUND ROOM (x = 12 to 24, z = -10 to -18)
  // =========================================================
  addBox(18, -0.25, -14, 12, 0.5, 8, floorTileMat); // Floor
  addBox(18, 6.25, -14, 12, 0.5, 8, concreteMat); // High ceiling
  addBox(24.25, 3.0, -14, 0.5, 6.5, 8.5, rustMat); // Far wall
  addBox(18, 3.0, -9.75, 12.5, 6.5, 0.5, concreteMat); // North wall
  addBox(18, 3.0, -18.25, 12.5, 6.5, 0.5, concreteMat); // South wall

  // Glowing toxic strip above Sound Room entrance
  addBox(12.25, 3.25, -14, 0.6, 0.16, 5.2, toxicMat, false);

  // Solid collider along front speaker wall
  colliders.push({
    minX: 22.8,
    maxX: 24.0,
    minY: 0,
    maxY: 6.0,
    minZ: -18.0,
    maxZ: -10.0,
  });

  // Widened plinth for Twin Animated Kizuna Avatars
  addBox(19.2, 0.25, -14, 1.45, 0.5, 2.9, rustMat);

  const soundRoomGreenLight = new THREE.PointLight(0x39ff14, 5.5, 24, 1.1);
  soundRoomGreenLight.position.set(17.5, 4.6, -12.0);
  scene.add(soundRoomGreenLight);

  const soundRoomPurpleLight = new THREE.PointLight(0x9b00ff, 5.5, 24, 1.1);
  soundRoomPurpleLight.position.set(17.5, 4.6, -16.0);
  scene.add(soundRoomPurpleLight);

  const soundRoomWallLight = new THREE.PointLight(0xebd8ff, 5.8, 22, 1.1);
  soundRoomWallLight.position.set(21.2, 3.2, -14.0);
  scene.add(soundRoomWallLight);

  // Real 3D Speaker Wall + Eyeballs for Bleeding Eyes Room
  gltfLoader.load(
    './assets/models/eyeball.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);

      // Populate all 20 eyes in the Bleeding Eyes Room
      bleedingEyes.forEach((entry) => {
        entry.eyeballHolder.clear();
        const eyeClone = gltf.scene.clone(true);
        eyeClone.scale.setScalar(0.36);
        entry.eyeballHolder.add(eyeClone);
      });
    },
    undefined,
    (err) => console.error('Chyba při načítání eyeball.glb:', err)
  );
  const speakerWallAnim = new THREE.Group();
  speakerWallAnim.position.set(23.95, 2.0, -14.0);
  scene.add(speakerWallAnim);
  const roomSpeakerWalls = [];

  let soundAssetsReady = 0;
  const markSoundAssetReady = () => {
    soundAssetsReady += 1;
    if (soundAssetsReady === 1 && onNotify) {
      onNotify('SOUND ROOM: DÝCHAJÍCÍ REPRÁKY + AVATAR');
    }
  };

  gltfLoader.load(
    './assets/models/speaker_wall.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);

      // 1. Sound Room main far-wall speaker stack (preserved)
      const soundPanel = gltf.scene.clone(true);
      const holder = new THREE.Group();
      soundPanel.rotation.y = -Math.PI / 2;
      holder.add(soundPanel);
      holder.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(holder);
      const size = new THREE.Vector3();
      rawBox.getSize(size);
      holder.scale.set(
        0.68 / Math.max(size.x, 0.001),
        5.75 / Math.max(size.y, 0.001),
        7.85 / Math.max(size.z, 0.001)
      );
      holder.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(holder);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      holder.position.set(
        -scaledBox.max.x,
        -2.0 - scaledBox.min.y,
        -center.z
      );

      speakerWallAnim.add(holder);

      // 2. Helper to mount inward-facing (+Z local) sub-bass speaker panels around Room 2 & Room 3
      const mountSpeakerPanel = ({ x, y, z, rotY, width, height, depth, phase }) => {
        const panelMesh = gltf.scene.clone(true);
        panelMesh.updateMatrixWorld(true);
        const pRawBox = new THREE.Box3().setFromObject(panelMesh);
        const pSize = new THREE.Vector3();
        pRawBox.getSize(pSize);
        panelMesh.scale.set(
          width / Math.max(pSize.x, 0.001),
          height / Math.max(pSize.y, 0.001),
          depth / Math.max(pSize.z, 0.001)
        );
        panelMesh.updateMatrixWorld(true);

        const pScaled = new THREE.Box3().setFromObject(panelMesh);
        const pCenter = new THREE.Vector3();
        pScaled.getCenter(pCenter);
        panelMesh.position.set(
          -pCenter.x,
          -pScaled.min.y,
          -pScaled.min.z
        );

        const wrapper = new THREE.Group();
        wrapper.position.set(x, y, z);
        wrapper.rotation.y = rotY;
        wrapper.add(panelMesh);
        scene.add(wrapper);
        roomSpeakerWalls.push({ group: wrapper, phase });
      };

      // Room 1 (Sound Room: x = 12.25..24.0, z = -10..-18) — wrap remaining 3 walls
      const ROOM1_SPEAKER_PANELS = [
        { x: 18.25, y: 0, z: -10.05, rotY: Math.PI, width: 11.2, height: 5.75, depth: 0.42, phase: 0.5 },   // North wall
        { x: 18.25, y: 0, z: -17.95, rotY: 0, width: 11.2, height: 5.75, depth: 0.42, phase: 1.2 },         // South wall
        { x: 12.55, y: 0, z: -14.0, rotY: Math.PI / 2, width: 7.85, height: 5.75, depth: 0.40, phase: 1.9 }, // West wall
      ];
      for (const spec of ROOM1_SPEAKER_PANELS) {
        mountSpeakerPanel(spec);
      }

      // Room 2 (Bleeding Eyes Room: x = -12..-24, z = -10..-18) — all 4 walls around doorway
      const ROOM2_SPEAKER_PANELS = [
        { x: -23.95, y: 0, z: -14.0, rotY: Math.PI / 2, width: 7.85, height: 5.75, depth: 0.42, phase: 0.0 },   // West wall
        { x: -18.25, y: 0, z: -10.05, rotY: Math.PI, width: 11.2, height: 5.75, depth: 0.42, phase: 0.7 },     // North wall
        { x: -18.25, y: 0, z: -17.95, rotY: 0, width: 11.2, height: 5.75, depth: 0.42, phase: 1.4 },           // South wall
        { x: -12.55, y: 0, z: -10.52, rotY: -Math.PI / 2, width: 0.96, height: 5.75, depth: 0.36, phase: 2.1 },  // East N flank
        { x: -12.55, y: 0, z: -17.48, rotY: -Math.PI / 2, width: 0.96, height: 5.75, depth: 0.36, phase: 2.8 },  // East S flank
        { x: -12.55, y: 3.35, z: -14.0, rotY: -Math.PI / 2, width: 6.0, height: 2.45, depth: 0.36, phase: 3.5 }, // East lintel
      ];
      for (const spec of ROOM2_SPEAKER_PANELS) {
        mountSpeakerPanel(spec);
      }

      // Room 3 (Breathing Chamber: x = -6.5..6.5, z = -27.5..-40.5) — all 4 walls around 3 doorways
      const ROOM3_SPEAKER_PANELS = [
        { x: 0.0, y: 0, z: -40.35, rotY: 0, width: 12.6, height: 7.2, depth: 0.45, phase: 0.4 },                 // Back wall
        { x: -6.38, y: 0, z: -29.65, rotY: Math.PI / 2, width: 4.1, height: 7.2, depth: 0.42, phase: 1.1 },      // Left front flank
        { x: -6.38, y: 0, z: -38.35, rotY: Math.PI / 2, width: 4.1, height: 7.2, depth: 0.42, phase: 1.8 },      // Left back flank
        { x: -6.38, y: 3.55, z: -34.0, rotY: Math.PI / 2, width: 4.4, height: 3.65, depth: 0.42, phase: 2.5 },   // Left lintel
        { x: 6.38, y: 0, z: -29.65, rotY: -Math.PI / 2, width: 4.1, height: 7.2, depth: 0.42, phase: 3.2 },      // Right front flank
        { x: 6.38, y: 0, z: -38.35, rotY: -Math.PI / 2, width: 4.1, height: 7.2, depth: 0.42, phase: 3.9 },      // Right back flank
        { x: 6.38, y: 3.55, z: -34.0, rotY: -Math.PI / 2, width: 4.4, height: 3.65, depth: 0.42, phase: 4.6 },   // Right lintel
        { x: -4.5, y: 0, z: -27.62, rotY: Math.PI, width: 3.8, height: 7.2, depth: 0.42, phase: 5.3 },           // Front L flank
        { x: 4.5, y: 0, z: -27.62, rotY: Math.PI, width: 3.8, height: 7.2, depth: 0.42, phase: 6.0 },            // Front R flank
        { x: 0.0, y: 3.7, z: -27.62, rotY: Math.PI, width: 5.0, height: 3.5, depth: 0.42, phase: 0.9 },          // Front lintel
      ];
      for (const spec of ROOM3_SPEAKER_PANELS) {
        mountSpeakerPanel(spec);
      }

      markSoundAssetReady();
    },
    undefined,
    (err) => console.error('Chyba při načítání speaker_wall.glb:', err)
  );

  const soundOrigin = new THREE.Vector3(21.5, 1.5, -14);

  // =========================================================
  // 5. BREATHING CHAMBER (x = -6.5 to 6.5, z = -27.5 to -40.5)
  // =========================================================
  // Throat corridor connecting Main Ritual Chamber to Breathing Chamber (z = -24.0 to -27.5)
  addBox(0, -0.25, -25.75, 5.0, 0.5, 3.5, carpetMat);
  addBox(0, 4.65, -25.75, 5.0, 0.5, 3.5, concreteMat);
  addBox(-2.75, 2.2, -25.75, 0.5, 4.9, 3.5, rustMat);
  addBox(2.75, 2.2, -25.75, 0.5, 4.9, 3.5, rustMat);

  const throatLight = new THREE.PointLight(0xb680ff, 4.2, 14, 1.2);
  throatLight.position.set(0, 3.8, -25.75);
  scene.add(throatLight);

  const darkBackingMat = createPS1Material({
    color: 0x100816,
    map: createProceduralTexture('void', { size: 64, repeatX: 2, repeatY: 2 }),
  });

  // Solid outer chamber shell & floor so no void ever leaks through (with side doorways to Ophanim & Baile rooms)
  addBox(0, -0.25, -34.0, 13.5, 0.5, 13.5, carpetMat);
  addBox(0, 7.95, -34.0, 13.5, 0.5, 13.5, darkBackingMat);
  addBox(0, 3.85, -40.8, 13.6, 8.2, 0.5, darkBackingMat);
  // Left wall (x = -6.8) split around doorway (z = -31.8 to -36.2, y = 0 to 3.4)
  addBox(-6.8, 3.85, -29.525, 0.5, 8.2, 4.55, darkBackingMat);
  addBox(-6.8, 3.85, -38.5, 0.5, 8.2, 4.6, darkBackingMat);
  addBox(-6.8, 5.675, -34.0, 0.5, 4.55, 4.4, darkBackingMat);
  // Right wall (x = 6.8) split around doorway (z = -31.8 to -36.2, y = 0 to 3.4)
  addBox(6.8, 3.85, -29.525, 0.5, 8.2, 4.55, darkBackingMat);
  addBox(6.8, 3.85, -38.5, 0.5, 8.2, 4.6, darkBackingMat);
  addBox(6.8, 5.675, -34.0, 0.5, 4.55, 4.4, darkBackingMat);
  addBox(-4.625, 3.85, -27.25, 4.25, 8.2, 0.5, darkBackingMat);
  addBox(4.625, 3.85, -27.25, 4.25, 8.2, 0.5, darkBackingMat);
  addBox(0, 5.775, -27.25, 5.0, 4.35, 0.5, darkBackingMat);

  // Subdivided audio-reactive breathing wall & ceiling membranes
  const breathingWallMat = createBreathingWallMaterial();
  function addBreathingPanel(w, h, segW, segH, x, y, z, rx, ry, rz) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h, segW, segH),
      breathingWallMat
    );
    panel.position.set(x, y, z);
    panel.rotation.set(rx, ry, rz);
    scene.add(panel);
    return panel;
  }

  addBreathingPanel(13.0, 7.6, 22, 16, 0, 3.8, -40.5, 0, 0, 0); // Back wall
  // Left & Right breathing panels split cleanly around the Level 4 / Level 5 doorways
  addBreathingPanel(4.3, 7.6, 8, 16, -6.5, 3.8, -29.65, 0, Math.PI / 2, 0);
  addBreathingPanel(4.3, 7.6, 8, 16, -6.5, 3.8, -38.35, 0, Math.PI / 2, 0);
  addBreathingPanel(4.4, 4.2, 8, 8, -6.5, 5.5, -34.0, 0, Math.PI / 2, 0);
  addBreathingPanel(4.3, 7.6, 8, 16, 6.5, 3.8, -29.65, 0, -Math.PI / 2, 0);
  addBreathingPanel(4.3, 7.6, 8, 16, 6.5, 3.8, -38.35, 0, -Math.PI / 2, 0);
  addBreathingPanel(4.4, 4.2, 8, 8, 6.5, 5.5, -34.0, 0, -Math.PI / 2, 0);
  addBreathingPanel(13.0, 13.0, 20, 20, 0, 7.6, -34.0, Math.PI / 2, 0, 0); // Extra-high ceiling
  addBreathingPanel(4.0, 7.6, 10, 16, -4.5, 3.8, -27.52, 0, Math.PI, 0); // Front-Left
  addBreathingPanel(4.0, 7.6, 10, 16, 4.5, 3.8, -27.52, 0, Math.PI, 0); // Front-Right
  addBreathingPanel(5.0, 4.0, 10, 8, 0, 5.6, -27.52, 0, Math.PI, 0); // Front-Top

  // Organic rib pillars framing the side doorways
  const breathRibs = [];
  for (const rz of [-29.8, -38.2]) {
    breathRibs.push(addBox(-6.32, 3.8, rz, 0.35, 7.6, 0.45, voidMat, false));
    breathRibs.push(addBox(6.32, 3.8, rz, 0.35, 7.6, 0.45, voidMat, false));
  }

  // =========================================================
  // 5B. LEVEL 4: OPHANIM OBSIDIAN CRYPT (x = -6.8..-20.8, z = -28..-40)
  // =========================================================
  addBox(-13.8, -0.25, -34.0, 14.0, 0.5, 12.0, carpetMat);
  addBox(-13.8, 6.75, -34.0, 14.0, 0.5, 12.0, voidMat);
  addBox(-21.05, 3.25, -34.0, 0.5, 7.0, 12.5, voidMat);
  addBox(-13.8, 3.25, -27.75, 14.5, 7.0, 0.5, concreteMat);
  addBox(-13.8, 3.25, -40.25, 14.5, 7.0, 0.5, concreteMat);
  addBox(-6.8, 3.45, -34.0, 0.6, 0.16, 4.4, createPS1Material({
    color: 0x9b00ff,
    emissive: 0x7700dd,
    emissiveIntensity: 0.95,
  }), false);

  const ophanimMat = createPS1Material({
    map: createProceduralTexture('void', { size: 32 }),
    color: 0xd8b8ff,
    emissive: 0x5d00c9,
    emissiveIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const ophanimGroup = new THREE.Group();
  ophanimGroup.position.set(-13.8, 2.9, -34.0);
  scene.add(ophanimGroup);
  colliders.push({ minX: -14.8, maxX: -12.8, minY: 0, maxY: 2.2, minZ: -35.0, maxZ: -33.0 });

  objLoader.load(
    './assets/models/ophanim_rings.obj',
    (obj) => {
      obj.traverse((c) => {
        if (!c.isMesh) return;
        if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals();
        c.material = ophanimMat;
      });
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj);
      const sz = new THREE.Vector3();
      b.getSize(sz);
      obj.scale.setScalar(2.85 / Math.max(sz.x, sz.y, sz.z, 0.001));
      obj.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(obj);
      const ct = new THREE.Vector3();
      sb.getCenter(ct);
      obj.position.set(-ct.x, -ct.y, -ct.z);
      ophanimGroup.add(obj);
    },
    undefined,
    (err) => console.error('Chyba při načítání ophanim_rings.obj:', err)
  );

  const ophanimPurpleLight = new THREE.PointLight(0x9b00ff, 6.5, 24, 1.1);
  ophanimPurpleLight.position.set(-13.8, 4.2, -34.0);
  scene.add(ophanimPurpleLight);
  const ophanimGreenLight = new THREE.PointLight(0x39ff14, 4.2, 20, 1.15);
  ophanimGreenLight.position.set(-18.2, 2.8, -34.0);
  scene.add(ophanimGreenLight);

  // =========================================================
  // 5C. LEVEL 5: BAILE ABYSSAL CASH VAULT (x = 6.8..20.8, z = -28..-40)
  // =========================================================
  addBox(13.8, -0.25, -34.0, 14.0, 0.5, 12.0, floorTileMat);
  addBox(13.8, 6.75, -34.0, 14.0, 0.5, 12.0, concreteMat);
  addBox(21.05, 3.25, -34.0, 0.5, 7.0, 12.5, rustMat);
  addBox(13.8, 3.25, -27.75, 14.5, 7.0, 0.5, concreteMat);
  addBox(13.8, 3.25, -40.25, 14.5, 7.0, 0.5, concreteMat);
  addBox(6.8, 3.45, -34.0, 0.6, 0.16, 4.4, toxicMat, false);

  const baileMat = createPS1Material({
    map: createProceduralTexture('toxic', { size: 32 }),
    color: 0xaaff99,
    emissive: 0x1ee610,
    emissiveIntensity: 0.9,
    side: THREE.DoubleSide,
  });
  const baileKnotGroup = new THREE.Group();
  baileKnotGroup.position.set(13.8, 2.75, -34.0);
  scene.add(baileKnotGroup);
  colliders.push({ minX: 12.8, maxX: 14.8, minY: 0, maxY: 2.2, minZ: -35.0, maxZ: -33.0 });

  objLoader.load(
    './assets/models/alien_knot.obj',
    (obj) => {
      obj.traverse((c) => {
        if (!c.isMesh) return;
        if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals();
        c.material = baileMat;
      });
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj);
      const sz = new THREE.Vector3();
      b.getSize(sz);
      obj.scale.setScalar(2.6 / Math.max(sz.x, sz.y, sz.z, 0.001));
      obj.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(obj);
      const ct = new THREE.Vector3();
      sb.getCenter(ct);
      obj.position.set(-ct.x, -ct.y, -ct.z);
      baileKnotGroup.add(obj);
    },
    undefined,
    (err) => console.error('Chyba při načítání alien_knot.obj:', err)
  );

  const baileGreenLight = new THREE.PointLight(0x39ff14, 6.5, 24, 1.1);
  baileGreenLight.position.set(13.8, 4.2, -34.0);
  scene.add(baileGreenLight);
  const baileMagentaLight = new THREE.PointLight(0xc400ff, 4.5, 20, 1.15);
  baileMagentaLight.position.set(18.2, 2.8, -34.0);
  scene.add(baileMagentaLight);

  // Center Speaker + Distorted Ugly Melting Head in Back Breathing Chamber (0, y, -34.0)
  const centerSpeakerGroup = new THREE.Group();
  centerSpeakerGroup.position.set(0, 0, -34.0);
  scene.add(centerSpeakerGroup);

  colliders.push({
    minX: -0.7,
    maxX: 0.7,
    minY: 0,
    maxY: 1.65,
    minZ: -34.7,
    maxZ: -33.3,
  });

  gltfLoader.load(
    './assets/models/center_speaker.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      rawBox.getSize(size);
      const scale = 1.55 / Math.max(size.y, 0.001);
      gltf.scene.scale.setScalar(scale);
      gltf.scene.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(gltf.scene);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      gltf.scene.position.set(-center.x, -scaledBox.min.y, -center.z);
      centerSpeakerGroup.add(gltf.scene);
    },
    undefined,
    (err) => console.error('Chyba při načítání center_speaker.glb:', err)
  );

  const puddleMat = createPS1Material({
    color: 0xd80015,
    emissive: 0x88000e,
    emissiveIntensity: 1.05,
    map: loadPS1Tex('./assets/textures/tex_blood_ichor.png'),
  });
  const altarPuddle = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.65, 0.04, 12),
    puddleMat
  );
  altarPuddle.position.set(0, 0.03, -34.0);
  scene.add(altarPuddle);

  const slimeMat = createMeltingMaterial({
    map: createProceduralTexture('organic', { size: 32 }),
    color: 0xd80015,
    emissive: 0x88000e,
    emissiveIntensity: 1.05,
    meltScale: 1.35,
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.75, -34.0);
  scene.add(headGroup);

  gltfLoader.load(
    './assets/models/komi_head_ps1.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.traverse((child) => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          m.side = THREE.DoubleSide;
          if (m.name === 'KomiBlush') {
            m.transparent = true;
            m.depthWrite = false;
          }
          m.needsUpdate = true;
        });
      });
      headGroup.add(gltf.scene);
    },
    undefined,
    (err) => console.error('Chyba při načítání komi_head_ps1.glb:', err)
  );

  // Crimson under-eye blood beads + curved streams directly under Komi's eyes (+Z front)
  const komiBloodBeadGeo = new THREE.SphereGeometry(0.055, 7, 6);
  const eyeStreams = [];
  const KOMI_EYE_COORDS = [
    [-0.219, 0.155, 0.34],
    [0.232, 0.155, 0.34],
  ];
  for (const [ex, ey, ez] of KOMI_EYE_COORDS) {
    const sideSign = ex < 0 ? -1 : 1;
    const bead = new THREE.Mesh(komiBloodBeadGeo, slimeMat);
    bead.position.set(ex, ey, ez);
    bead.scale.set(1.45, 0.85, 0.9);
    headGroup.add(bead);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex, ey, ez),
      new THREE.Vector3(ex + sideSign * 0.01, ey - 0.18, ez + 0.03),
      new THREE.Vector3(ex - sideSign * 0.01, ey - 0.45, ez - 0.02),
      new THREE.Vector3(ex - sideSign * 0.03, ey - 0.82, ez - 0.10),
    ]);
    const stream = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 12, 0.034, 6, false),
      slimeMat
    );
    headGroup.add(stream);
    eyeStreams.push(stream);
  }

  // Falling crimson blood drops from Komi's left & right eyes onto the altar blood puddle
  const dropGeo = new THREE.OctahedronGeometry(0.052, 0);
  const fallingDrops = [];
  const dropSources = [
    { x: -0.219, y: 0.155, z: 0.34 },
    { x: 0.232, y: 0.155, z: 0.34 },
  ];
  for (let i = 0; i < 15; i++) {
    const src = dropSources[i % dropSources.length];
    const dropMesh = new THREE.Mesh(dropGeo, slimeMat);
    dropMesh.scale.set(0.65, 2.0, 0.65);
    scene.add(dropMesh);
    fallingDrops.push({
      mesh: dropMesh,
      src,
      y: 0.15 + (i / 15) * 2.5,
      vy: 0.55 + (i % 4) * 0.25,
    });
  }

  const breathingCoreLight = new THREE.PointLight(0x9b00ff, 6.2, 28, 1.1);
  breathingCoreLight.position.set(0, 3.0, -34.0);
  scene.add(breathingCoreLight);

  const breathingRimLight = new THREE.PointLight(0x39ff14, 4.6, 26, 1.1);
  breathingRimLight.position.set(0, 6.2, -38.5);
  scene.add(breathingRimLight);

  // Dark green lightning bolts crackling everywhere around the distorted head & walls
  const BOLT_ANCHORS = [
    [0, 2.75, -34.0, -6.1, 4.8, -31.0],
    [0, 2.75, -34.0, 6.1, 5.0, -32.2],
    [0, 2.75, -34.0, -5.8, 1.5, -37.2],
    [0, 2.75, -34.0, 5.9, 1.7, -36.8],
    [0, 2.75, -34.0, -2.8, 6.8, -40.0],
    [0, 2.75, -34.0, 3.0, 6.7, -40.0],
    [-4.2, 6.8, -30.5, -5.9, 0.4, -38.5],
    [4.2, 6.8, -30.5, 5.9, 0.4, -38.5],
  ];
  const boltSegs = 8;
  const darkBoltMatA = new THREE.LineBasicMaterial({
    color: 0x0b7a14,
    transparent: true,
    opacity: 0.0,
  });
  const darkBoltMatB = new THREE.LineBasicMaterial({
    color: 0x15a824,
    transparent: true,
    opacity: 0.0,
  });
  const darkGreenBolts = BOLT_ANCHORS.map((anchors, idx) => {
    const positions = new Float32Array(boltSegs * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = idx % 2 === 0 ? darkBoltMatA : darkBoltMatB;
    const line = new THREE.LineSegments(geo, mat);
    scene.add(line);
    return { line, anchors, positions };
  });

  function regenerateDarkBolts() {
    for (const bolt of darkGreenBolts) {
      const [x0, y0, z0, x1, y1, z1] = bolt.anchors;
      let px = x0;
      let py = y0;
      let pz = z0;
      for (let s = 1; s <= boltSegs; s++) {
        const t = s / boltSegs;
        const jit = s === boltSegs ? 0 : 0.75 * Math.sin(t * Math.PI);
        const nx = x0 + (x1 - x0) * t + (Math.random() - 0.5) * jit;
        const ny = y0 + (y1 - y0) * t + (Math.random() - 0.5) * jit;
        const nz = z0 + (z1 - z0) * t + (Math.random() - 0.5) * jit;
        const off = (s - 1) * 6;
        bolt.positions[off] = px;
        bolt.positions[off + 1] = py;
        bolt.positions[off + 2] = pz;
        bolt.positions[off + 3] = nx;
        bolt.positions[off + 4] = ny;
        bolt.positions[off + 5] = nz;
        px = nx;
        py = ny;
        pz = nz;
      }
      bolt.line.geometry.attributes.position.needsUpdate = true;
    }
  }
  regenerateDarkBolts();

  const darkGreenLightningLight = new THREE.PointLight(0x0b7a14, 0.0, 30, 1.0);
  darkGreenLightningLight.position.set(0, 5.6, -35.5);
  scene.add(darkGreenLightningLight);

  // =========================================================
  // 6. 5-LEVEL PROGRESSIVE & LOCK-IN DOOR GATES
  // =========================================================
  const gateSoundMat = new THREE.MeshBasicMaterial({
    color: 0x39ff14,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const gateSoundMesh = addBox(12.25, 1.6, -14.0, 0.16, 3.2, 6.0, gateSoundMat, false);
  const gateSoundCollider = {
    minX: 12.0,
    maxX: 12.5,
    minY: -99,
    maxY: -99,
    minZ: -17.0,
    maxZ: -11.0,
  };
  colliders.push(gateSoundCollider);

  const gateEyesMat = new THREE.MeshBasicMaterial({
    color: 0xff1144,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const gateEyesMesh = addBox(-12.25, 1.6, -14.0, 0.16, 3.2, 6.0, gateEyesMat, false);
  const gateEyesCollider = {
    minX: -12.5,
    maxX: -12.0,
    minY: 0,
    maxY: 3.3,
    minZ: -17.0,
    maxZ: -11.0,
  };
  colliders.push(gateEyesCollider);

  const gateBackMat = new THREE.MeshBasicMaterial({
    color: 0x0fa820,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const gateBackMesh = addBox(0, 1.8, -24.25, 5.0, 3.6, 0.16, gateBackMat, false);
  const gateBackCollider = {
    minX: -2.6,
    maxX: 2.6,
    minY: 0,
    maxY: 3.6,
    minZ: -24.5,
    maxZ: -24.0,
  };
  colliders.push(gateBackCollider);

  const gateOphanimMat = new THREE.MeshBasicMaterial({
    color: 0x9b00ff,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const gateOphanimMesh = addBox(-6.8, 1.7, -34.0, 0.16, 3.4, 4.4, gateOphanimMat, false);
  const gateOphanimCollider = {
    minX: -7.05,
    maxX: -6.55,
    minY: 0,
    maxY: 3.5,
    minZ: -36.2,
    maxZ: -31.8,
  };
  colliders.push(gateOphanimCollider);

  const gateBaileMat = new THREE.MeshBasicMaterial({
    color: 0x39ff14,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const gateBaileMesh = addBox(6.8, 1.7, -34.0, 0.16, 3.4, 4.4, gateBaileMat, false);
  const gateBaileCollider = {
    minX: 6.55,
    maxX: 7.05,
    minY: 0,
    maxY: 3.5,
    minZ: -36.2,
    maxZ: -31.8,
  };
  colliders.push(gateBaileCollider);

  const gateStates = {
    soundLocked: false,
    eyesLocked: true,
    backLocked: true,
    ophanimLocked: true,
    baileLocked: true,
  };

  function setGateStates(next = {}) {
    const soundLocked = Boolean(next.soundLocked);
    const eyesLocked = next.eyesLocked !== undefined ? Boolean(next.eyesLocked) : true;
    const backLocked = next.backLocked !== undefined ? Boolean(next.backLocked) : true;
    const ophanimLocked = next.ophanimLocked !== undefined ? Boolean(next.ophanimLocked) : true;
    const baileLocked = next.baileLocked !== undefined ? Boolean(next.baileLocked) : true;

    gateStates.soundLocked = soundLocked;
    gateStates.eyesLocked = eyesLocked;
    gateStates.backLocked = backLocked;
    gateStates.ophanimLocked = ophanimLocked;
    gateStates.baileLocked = baileLocked;

    gateSoundMesh.visible = soundLocked;
    gateSoundCollider.minY = soundLocked ? 0 : -99;
    gateSoundCollider.maxY = soundLocked ? 3.3 : -99;

    gateEyesMesh.visible = eyesLocked;
    gateEyesCollider.minY = eyesLocked ? 0 : -99;
    gateEyesCollider.maxY = eyesLocked ? 3.3 : -99;

    gateBackMesh.visible = backLocked;
    gateBackCollider.minY = backLocked ? 0 : -99;
    gateBackCollider.maxY = backLocked ? 3.6 : -99;

    gateOphanimMesh.visible = ophanimLocked;
    gateOphanimCollider.minY = ophanimLocked ? 0 : -99;
    gateOphanimCollider.maxY = ophanimLocked ? 3.5 : -99;

    gateBaileMesh.visible = baileLocked;
    gateBaileCollider.minY = baileLocked ? 0 : -99;
    gateBaileCollider.maxY = baileLocked ? 3.5 : -99;
  }

  function setUnlockedLevel(level) {
    setGateStates({
      soundLocked: true,
      eyesLocked: level < 2,
      backLocked: level < 3,
      ophanimLocked: level < 4,
      baileLocked: level < 5,
    });
  }
  setGateStates({
    soundLocked: true,
    eyesLocked: true,
    backLocked: true,
    ophanimLocked: true,
    baileLocked: true,
  });

  function getPlayerRoom(pos) {
    if (!pos) return 'hall';
    if (pos.z > 80) return 'warp';
    if (pos.z < -260) return 'city';
    if (pos.z < -85) return 'winter';
    if (pos.x > 13.3 && pos.z < -9.5 && pos.z > -18.5) return 'sound';
    if (pos.x < -13.3 && pos.z < -9.5 && pos.z > -18.5) return 'eyes';
    if (pos.x < -7.8 && pos.z < -27.5 && pos.z > -40.5) return 'ophanim';
    if (pos.x > 7.8 && pos.z < -27.5 && pos.z > -40.5) return 'baile';
    if (pos.z < -27.6 && Math.abs(pos.x) < 6.4) return 'back';
    return 'hall';
  }

  // =========================================================
  // 7. 1 DANCING BLEEDING-EYE KIZUNA AVATAR (LVL 1 SOUND ROOM ONLY)
  // =========================================================
  const KIZUNA_PLACEMENTS = [
    // LVL 1 (Sound Room): 1x centered on plinth (no Kizuna in any other room)
    { x: 19.2, y: 0.5, z: -14.0, rotY: -Math.PI / 2, style: 1, phase: 0.0 },
  ];
  const kizunaAvatars = [];
  const kizunaPuddles = [];
  const kizunaDrops = [];
  const kizunaPuddleMat = createPS1Material({
    color: 0xa80014,
    emissive: 0x4d0008,
    emissiveIntensity: 0.75,
  });
  const kizunaPuddleGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.025, 8);
  const kizunaDropGeo = new THREE.OctahedronGeometry(0.032, 0);
  const kizunaDropMat = new THREE.MeshLambertMaterial({
    color: 0xd80015,
    emissive: 0x82000e,
    emissiveIntensity: 1.0,
  });

  function buildEyeBloodStreamGeo(sideSign, xOff, yPeak, zEnd, radius) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sideSign * xOff, -0.226 - yPeak, 3.605),
      new THREE.Vector3(sideSign * (xOff + 0.003), -0.232 - yPeak, 3.555),
      new THREE.Vector3(sideSign * (xOff - 0.002), -0.222 - yPeak * 0.5, 3.495),
      new THREE.Vector3(sideSign * (xOff - 0.006), -0.200, 3.435),
      new THREE.Vector3(sideSign * (xOff - 0.008), -0.206, 3.25),
      new THREE.Vector3(sideSign * (xOff - 0.010), -0.220, zEnd),
    ]);
    return new THREE.TubeGeometry(curve, 14, radius, 5, false);
  }

  for (let i = 0; i < KIZUNA_PLACEMENTS.length; i++) {
    const spec = KIZUNA_PLACEMENTS[i];
    const baseY = spec.y || 0;
    const puddle = new THREE.Mesh(kizunaPuddleGeo, kizunaPuddleMat);
    puddle.position.set(spec.x, baseY + 0.015, spec.z);
    scene.add(puddle);
    kizunaPuddles.push(puddle);

    for (const sideSign of [-1, 1]) {
      const drop = new THREE.Mesh(kizunaDropGeo, kizunaDropMat);
      drop.scale.set(0.65, 2.2, 0.65);
      scene.add(drop);
      const fwdZ = Math.cos(spec.rotY) * 0.1;
      const sideX = Math.cos(spec.rotY) * (sideSign * 0.04) + Math.sin(spec.rotY) * 0.1;
      const sideZ = -Math.sin(spec.rotY) * (sideSign * 0.04) + fwdZ;
      kizunaDrops.push({
        mesh: drop,
        avatarIdx: i,
        baseY,
        x: spec.x + sideX,
        z: spec.z + sideZ,
        y: baseY + 0.2 + ((i * 2 + (sideSign > 0 ? 1 : 0)) * 0.19) % 1.55,
        vy: 0.48 + (i % 3) * 0.16,
      });
    }
  }

  gltfLoader.load(
    './assets/models/kizuna_ai.glb',
    (gltf) => {
      for (const spec of KIZUNA_PLACEMENTS) {
        const clone = gltf.scene.clone(true);
        const cloneMatMap = new Map();

        clone.traverse((child) => {
          if (!child.isMesh) return;
          const srcMats = Array.isArray(child.material) ? child.material : [child.material];
          const nextMats = srcMats.map((m) => {
            if (!m) return m;
            if (cloneMatMap.has(m)) return cloneMatMap.get(m);
            const cm = m.clone();
            cm.userData = { ...cm.userData, ps1SnapApplied: false, ps1DanceApplied: false };
            cm.doubleSided = true;
            cm.side = THREE.DoubleSide;
            if (cm.map) {
              cm.map.magFilter = THREE.NearestFilter;
              cm.map.minFilter = THREE.NearestFilter;
              cm.map.generateMipmaps = false;
              cm.map.needsUpdate = true;
            }
            if (typeof cm.metalness === 'number') {
              cm.metalness = Math.min(cm.metalness, 0.2);
            }
            if (typeof cm.roughness === 'number') {
              cm.roughness = Math.max(cm.roughness, 0.72);
            }
            applyPS1DanceDeform(cm, spec.style, spec.phase);
            cloneMatMap.set(m, cm);
            return cm;
          });
          child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
        });

        // Attach 3D crimson eye-blood directly inside KizunaRoot so it dances with her head
        const kizunaRoot = clone.getObjectByName('KizunaRoot') || clone;
        const eyeBloodMat = new THREE.MeshLambertMaterial({
          color: 0xe60018,
          emissive: 0x990010,
          emissiveIntensity: 1.15,
        });
        applyPS1DanceDeform(eyeBloodMat, spec.style, spec.phase);

        const beadGeo = new THREE.SphereGeometry(0.022, 6, 5);
        for (const sideSign of [-1, 1]) {
          // Under-eye blood welling bead
          const bead = new THREE.Mesh(beadGeo, eyeBloodMat);
          bead.position.set(sideSign * 0.093, -0.224, 3.602);
          bead.scale.set(1.5, 0.85, 0.9);
          kizunaRoot.add(bead);

          // Main + inner + outer blood streams hugging cheeks down onto chest
          kizunaRoot.add(
            new THREE.Mesh(buildEyeBloodStreamGeo(sideSign, 0.093, 0.004, 2.82, 0.014), eyeBloodMat),
            new THREE.Mesh(buildEyeBloodStreamGeo(sideSign, 0.070, 0.0, 3.28, 0.0085), eyeBloodMat),
            new THREE.Mesh(buildEyeBloodStreamGeo(sideSign, 0.115, -0.002, 3.22, 0.0085), eyeBloodMat)
          );
        }

        const baseY = spec.y || 0;
        clone.position.set(spec.x, baseY, spec.z);
        clone.rotation.y = spec.rotY;
        const baseScale = 1.18;
        clone.scale.setScalar(baseScale);
        scene.add(clone);
        kizunaAvatars.push({
          group: clone,
          baseScale,
          smoothScale: baseScale,
          phase: spec.phase,
        });
      }
    },
    undefined,
    (err) => console.error('Chyba při načítání kizuna_ai.glb:', err)
  );

  // =========================================================
  // 7B. SHY CORNER KOMI SHOUKO INSTANCES (ALL 4 CORNERS PER ROOM)
  // =========================================================
  const KOMI_CORNER_PLACEMENTS = [
    // Sound Room (center: 18, -14)
    { x: 13.6, y: 0.0, z: -11.0, cx: 18, cz: -14, phase: 0.5 },
    { x: 13.6, y: 0.0, z: -17.0, cx: 18, cz: -14, phase: 1.6 },
    { x: 21.1, y: 0.0, z: -11.0, cx: 18, cz: -14, phase: 2.7 },
    { x: 21.1, y: 0.0, z: -17.0, cx: 18, cz: -14, phase: 3.8 },
    // Room 2: Bleeding Eyes Room (center: -18, -14)
    { x: -13.9, y: 0.0, z: -11.55, cx: -18, cz: -14, phase: 0.9 },
    { x: -13.9, y: 0.0, z: -16.45, cx: -18, cz: -14, phase: 2.0 },
    { x: -22.2, y: 0.0, z: -11.55, cx: -18, cz: -14, phase: 3.1 },
    { x: -22.2, y: 0.0, z: -16.45, cx: -18, cz: -14, phase: 4.2 },
    // Room 3: Breathing Chamber (center: 0, -34)
    { x: -4.95, y: 0.0, z: -29.05, cx: 0, cz: -34, phase: 1.4 },
    { x: 4.95, y: 0.0, z: -29.05, cx: 0, cz: -34, phase: 2.5 },
    { x: -4.95, y: 0.0, z: -38.95, cx: 0, cz: -34, phase: 3.6 },
    { x: 4.95, y: 0.0, z: -38.95, cx: 0, cz: -34, phase: 4.7 },
    // LVL 4: Ophanim Crypt (purple/pink room) — crying Komi facing player
    { x: -19.0, y: 0.0, z: -34.0, cx: -9.2, cz: -34.0, phase: 2.8, crying: true },
  ];

  gltfLoader.load(
    './assets/models/komi_shouko_ps1.glb',
    (gltf) => {
      KOMI_CORNER_PLACEMENTS.forEach((spec) => {
        const clone = gltf.scene.clone(true);
        const cloneMatMap = new Map();

        clone.traverse((child) => {
          if (!child.isMesh) return;
          const srcMats = Array.isArray(child.material) ? child.material : [child.material];
          const nextMats = srcMats.map((m) => {
            if (!m) return m;
            if (cloneMatMap.has(m)) return cloneMatMap.get(m);
            const cm = m.clone();
            cm.userData = { ...cm.userData, ps1SnapApplied: false, ps1KomiApplied: false };
            cm.side = THREE.DoubleSide;
            if (cm.map) {
              cm.map.magFilter = THREE.NearestFilter;
              cm.map.minFilter = THREE.NearestFilter;
              cm.map.generateMipmaps = false;
              cm.map.needsUpdate = true;
            }
            if (typeof cm.metalness === 'number') cm.metalness = 0.0;
            if (typeof cm.roughness === 'number') cm.roughness = Math.max(cm.roughness, 0.78);
            if (cm.name === 'KomiBlush') {
              cm.transparent = true;
              cm.depthWrite = false;
              cm.polygonOffset = true;
              cm.polygonOffsetFactor = -1;
            }
            applyPS1KomiShyIdle(cm, spec.phase);
            cloneMatMap.set(m, cm);
            return cm;
          });
          child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
        });

        clone.position.set(spec.x, spec.y, spec.z);
        clone.rotation.y = Math.atan2(spec.cx - spec.x, spec.cz - spec.z);

        if (spec.crying) {
          const komiCryMat = createPS1Material({
            color: 0xd80015,
            emissive: 0x88000e,
            emissiveIntensity: 1.1,
          });
          applyPS1KomiShyIdle(komiCryMat, spec.phase);
          const cryBeadGeo = new THREE.SphereGeometry(0.011, 6, 5);
          for (const sideSign of [-1, 1]) {
            const ex = sideSign * 0.036;
            const bead = new THREE.Mesh(cryBeadGeo, komiCryMat);
            bead.position.set(ex, 1.872, 0.052);
            bead.scale.set(1.3, 0.85, 0.9);
            clone.add(bead);

            const tearCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(ex, 1.872, 0.052),
              new THREE.Vector3(ex + sideSign * 0.002, 1.835, 0.056),
              new THREE.Vector3(ex - sideSign * 0.002, 1.78, 0.052),
              new THREE.Vector3(ex - sideSign * 0.004, 1.72, 0.044),
            ]);
            const stream = new THREE.Mesh(
              new THREE.TubeGeometry(tearCurve, 10, 0.0065, 5, false),
              komiCryMat
            );
            clone.add(stream);
          }
        }

        scene.add(clone);
      });
    },
    undefined,
    (err) => console.error('Chyba při načítání komi_shouko_ps1.glb:', err)
  );

  const WARP_SPAWN = new THREE.Vector3(0, 0.05, 140.0);
  const HALL_SPAWN = new THREE.Vector3(0, 0.05, -6.2);
  const WINTER_SPAWN = new THREE.Vector3(0, 0.25, -132.0);
  const CITY_SPAWN = new THREE.Vector3(0, 0.15, -380.0);

  const warpSoundOrigin = new THREE.Vector3(0, 2.5, 140.0);
  const eyesSoundOrigin = new THREE.Vector3(-18.0, 2.0, -14.0);
  const breathingSoundOrigin = new THREE.Vector3(0, 2.0, -34.0);
  const ophanimSoundOrigin = new THREE.Vector3(-13.8, 2.5, -34.0);
  const baileSoundOrigin = new THREE.Vector3(13.8, 2.5, -34.0);
  const winterSoundOrigin = new THREE.Vector3(0, 2.0, -140.0);
  const citySoundOrigin = new THREE.Vector3(0, 3.0, -385.0);

  // =========================================================
  // 7C. INWARD-FACING BREATHING SPEAKER WALLS + SINGLE JBLs
  // =========================================================
  const extraSpeakers = [];
  function mountBreathingWallFromGLB(url, panels) {
    gltfLoader.load(
      url,
      (gltf) => {
        preparePS1Model(gltf.scene);
        for (const spec of panels) {
          const cols = spec.cols || 1;
          const rows = spec.rows || 1;
          const tileW = spec.width / cols;
          const tileH = spec.height / rows;
          const wrapper = new THREE.Group();
          wrapper.position.set(spec.x, spec.y || 0, spec.z);
          wrapper.rotation.y = spec.rotY || 0;

          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const tile = gltf.scene.clone(true);
              tile.updateMatrixWorld(true);
              const pRawBox = new THREE.Box3().setFromObject(tile);
              const pSize = new THREE.Vector3();
              pRawBox.getSize(pSize);
              tile.scale.set(
                tileW / Math.max(pSize.x, 0.001),
                tileH / Math.max(pSize.y, 0.001),
                spec.depth / Math.max(pSize.z, 0.001)
              );
              tile.updateMatrixWorld(true);

              const pScaled = new THREE.Box3().setFromObject(tile);
              const pCenter = new THREE.Vector3();
              pScaled.getCenter(pCenter);
              const offX = (c - (cols - 1) * 0.5) * tileW;
              const offY = r * tileH;
              tile.position.set(
                offX - pCenter.x,
                offY - pScaled.min.y,
                -pScaled.min.z
              );
              wrapper.add(tile);
            }
          }

          scene.add(wrapper);
          roomSpeakerWalls.push({ group: wrapper, phase: spec.phase || 0 });
        }
      },
      undefined,
      (err) => console.error(`Chyba při načítání ${url}:`, err)
    );
  }

  function loadSingleSpeakers(url, placements) {
    gltfLoader.load(
      url,
      (gltf) => {
        preparePS1Model(gltf.scene);
        gltf.scene.updateMatrixWorld(true);
        const rawBox = new THREE.Box3().setFromObject(gltf.scene);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const normScale = 1.0 / Math.max(rawSize.y, 0.001);
        gltf.scene.scale.setScalar(normScale);
        gltf.scene.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(gltf.scene);
        const ct = new THREE.Vector3();
        sb.getCenter(ct);
        gltf.scene.position.set(-ct.x, -sb.min.y, -ct.z);

        for (const spec of placements) {
          const wrap = new THREE.Group();
          wrap.add(gltf.scene.clone(true));
          wrap.position.set(spec.x, spec.y || 0, spec.z);
          wrap.rotation.y = spec.rotY || 0;
          const h = spec.height || 1.1;
          wrap.scale.setScalar(h);
          scene.add(wrap);
          extraSpeakers.push({ group: wrap, baseScale: h, phase: spec.phase || 0 });
        }
      },
      undefined,
      (err) => console.error(`Chyba při načítání ${url}:`, err)
    );
  }

  mountBreathingWallFromGLB('./assets/models/sat_central_speaker.glb', [
    // LVL 4 Ophanim Crypt — all 4 inward-facing breathing speaker walls
    { x: -20.72, y: 0, z: -34.0, rotY: Math.PI / 2, width: 11.8, height: 6.4, depth: 0.45, cols: 3, rows: 3, phase: 0.2 },
    { x: -13.8, y: 0, z: -28.08, rotY: Math.PI, width: 13.6, height: 6.4, depth: 0.45, cols: 3, rows: 3, phase: 0.9 },
    { x: -13.8, y: 0, z: -39.92, rotY: 0, width: 13.6, height: 6.4, depth: 0.45, cols: 3, rows: 3, phase: 1.6 },
    { x: -7.08, y: 0, z: -34.0, rotY: -Math.PI / 2, width: 11.8, height: 6.4, depth: 0.45, cols: 3, rows: 3, phase: 2.3 },
    // Crash Warp Room — 3 perimeter inward-facing segments between portal arches
    { x: 0.0, y: 0, z: 118.5, rotY: 0.0, width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 0.4 },
    { x: 18.6, y: 0, z: 150.8, rotY: Math.atan2(-18.6, -10.8), width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 1.4 },
    { x: -18.6, y: 0, z: 150.8, rotY: Math.atan2(18.6, -10.8), width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 2.4 },
  ]);

  mountBreathingWallFromGLB('./assets/models/speaker_tower.glb', [
    // LVL 5 Baile Cash Vault — all 4 inward-facing breathing speaker walls
    { x: 20.72, y: 0, z: -34.0, rotY: -Math.PI / 2, width: 11.8, height: 6.4, depth: 0.48, cols: 4, rows: 2, phase: 0.3 },
    { x: 13.8, y: 0, z: -28.08, rotY: Math.PI, width: 13.6, height: 6.4, depth: 0.48, cols: 4, rows: 2, phase: 1.0 },
    { x: 13.8, y: 0, z: -39.92, rotY: 0, width: 13.6, height: 6.4, depth: 0.48, cols: 4, rows: 2, phase: 1.7 },
    { x: 7.08, y: 0, z: -34.0, rotY: Math.PI / 2, width: 11.8, height: 6.4, depth: 0.48, cols: 4, rows: 2, phase: 2.4 },
    // Crash Warp Room — 3 alternating perimeter inward-facing segments
    { x: -18.6, y: 0, z: 129.2, rotY: Math.atan2(18.6, 10.8), width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 0.8 },
    { x: 18.6, y: 0, z: 129.2, rotY: Math.atan2(-18.6, 10.8), width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 1.8 },
    { x: 0.0, y: 0, z: 161.5, rotY: Math.PI, width: 6.0, height: 4.5, depth: 0.55, cols: 3, rows: 2, phase: 2.8 },
    // LVL 6 Empty Rainy City — long highway flanking breathing speaker walls
    { x: -7.6, y: 0, z: -382.0, rotY: Math.PI / 2, width: 24.0, height: 4.5, depth: 0.65, cols: 6, rows: 2, phase: 0.4 },
    { x: 7.6, y: 0, z: -382.0, rotY: -Math.PI / 2, width: 24.0, height: 4.5, depth: 0.65, cols: 6, rows: 2, phase: 1.5 },
  ]);

  mountBreathingWallFromGLB('./assets/models/center_speaker.glb', [
    // LVL 7 Winter Forest — 3 inward-facing clearing speaker walls
    { x: -10.5, y: 0, z: -136.0, rotY: Math.PI / 2, width: 14.0, height: 4.2, depth: 0.55, cols: 4, rows: 2, phase: 0.5 },
    { x: 10.5, y: 0, z: -136.0, rotY: -Math.PI / 2, width: 14.0, height: 4.2, depth: 0.55, cols: 4, rows: 2, phase: 1.4 },
    { x: 0.0, y: 0, z: -146.5, rotY: 0.0, width: 14.0, height: 4.2, depth: 0.55, cols: 4, rows: 2, phase: 2.3 },
  ]);

  loadSingleSpeakers('./assets/models/jbl_speaker.glb', [
    // Crash Warp Room (1x)
    { x: 0.0, y: 0, z: 146.2, rotY: Math.PI, height: 1.05, phase: 0.4 },
    // LVL 4 Ophanim Crypt (purple/pink room, 1x)
    { x: -13.8, y: 0, z: -29.2, rotY: Math.PI, height: 1.15, phase: 2.1 },
  ]);

  // =========================================================
  // 8. SCATTERED 3D MONEY STACKS (money.glb ACROSS ALL ROOMS)
  // =========================================================
  const cashStacks = [];
  const CASH_SPOTS = [
    [-4.2, -9.8], [4.4, -10.5], [-2.8, -15.6], [3.5, -16.2], [7.8, -12.4], [-8.2, -16.8], [1.6, -21.0], [-1.9, -20.6],
    [15.4, -11.4], [16.8, -16.5], [18.4, -12.2], [20.5, -16.8], [14.8, -14.4],
    [-15.0, -11.6], [-17.5, -16.8], [-20.4, -11.2], [-19.5, -16.4],
    [-3.8, -30.5], [4.1, -30.8], [-4.5, -37.2], [4.6, -37.4],
    [-10.4, -30.2], [-16.6, -30.8], [-11.2, -37.8], [-17.4, -37.5],
    [9.8, -30.0], [11.5, -37.6], [16.4, -30.2], [17.2, -37.8], [13.8, -31.0], [13.8, -37.2], [10.8, -33.2], [16.8, -35.4],
  ];

  gltfLoader.load(
    './assets/models/money.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const rawB = new THREE.Box3().setFromObject(gltf.scene);
      const rawSz = new THREE.Vector3();
      rawB.getSize(rawSz);
      const normScale = 0.58 / Math.max(rawSz.x, rawSz.y, rawSz.z, 0.001);
      gltf.scene.scale.setScalar(normScale);
      gltf.scene.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(gltf.scene);
      const ct = new THREE.Vector3();
      sb.getCenter(ct);
      gltf.scene.position.set(-ct.x, -sb.min.y, -ct.z);

      CASH_SPOTS.forEach(([cx, cz], idx) => {
        const wrap = new THREE.Group();
        wrap.add(gltf.scene.clone(true));
        const baseScale = 0.78 + ((idx * 37) % 10) * 0.075;
        const floating = idx % 3 === 0;
        const baseY = floating ? 0.65 + ((idx * 17) % 10) * 0.14 : 0.02;
        wrap.position.set(cx, baseY, cz);
        wrap.rotation.y = ((idx * 131) % 360) * (Math.PI / 180);
        wrap.scale.setScalar(baseScale);
        scene.add(wrap);
        cashStacks.push({ group: wrap, baseScale, baseY, floating, phase: idx * 0.73 });
      });
    },
    undefined,
    (err) => console.error('Chyba při načítání money.glb:', err)
  );

  // =========================================================
  // 9. OUTDOOR LOW-POLY WINTER FOREST FINALE (0, 0, -140)
  // =========================================================
  const snowGroundMat = createPS1Material({
    color: 0xc8d8ee,
    emissive: 0x182540,
    emissiveIntensity: 0.45,
  });
  addBox(0, -0.25, -140.0, 92, 0.5, 92, snowGroundMat);
  colliders.push({ minX: -45, maxX: -43, minY: 0, maxY: 12, minZ: -186, maxZ: -94 });
  colliders.push({ minX: 43, maxX: 45, minY: 0, maxY: 12, minZ: -186, maxZ: -94 });
  colliders.push({ minX: -45, maxX: 45, minY: 0, maxY: 12, minZ: -97, maxZ: -95 });
  colliders.push({ minX: -45, maxX: 45, minY: 0, maxY: 12, minZ: -185, maxZ: -183 });

  const winterGroup = new THREE.Group();
  winterGroup.position.set(0, 0, -140.0);
  scene.add(winterGroup);

  gltfLoader.load(
    './assets/models/winter_forest.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const rawB = new THREE.Box3().setFromObject(gltf.scene);
      const rawSz = new THREE.Vector3();
      rawB.getSize(rawSz);
      const uniScale = 68.0 / Math.max(rawSz.x, rawSz.z, 0.001);
      gltf.scene.scale.setScalar(uniScale);
      gltf.scene.updateMatrixWorld(true);

      const snowNode = gltf.scene.getObjectByName('Snow');
      const groundB = new THREE.Box3().setFromObject(snowNode || gltf.scene);
      const fullB = new THREE.Box3().setFromObject(gltf.scene);
      const ct = new THREE.Vector3();
      fullB.getCenter(ct);
      gltf.scene.position.set(-ct.x, -(groundB.max.y - 0.12), -ct.z);
      winterGroup.add(gltf.scene);
    },
    undefined,
    (err) => console.error('Chyba při načítání winter_forest.glb:', err)
  );

  const winterMoonLight = new THREE.PointLight(0xaad2ff, 8.5, 95, 0.8);
  winterMoonLight.position.set(-14, 24, -124);
  scene.add(winterMoonLight);
  const winterAuroraLight = new THREE.PointLight(0x9b00ff, 6.5, 80, 0.9);
  winterAuroraLight.position.set(16, 18, -155);
  scene.add(winterAuroraLight);

  const winterPortalMat = createPS1Material({
    color: 0xd8f8ff,
    emissive: 0x39ff14,
    emissiveIntensity: 0.95,
  });
  const winterPortalMesh = addBox(0, 1.6, -124.0, 1.2, 3.2, 0.45, winterPortalMat);

  const snowCount = 360;
  const snowPositions = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (((i * 73) % 1000) / 1000 - 0.5) * 72.0;
    snowPositions[i * 3 + 1] = (((i * 211) % 1000) / 1000) * 18.0;
    snowPositions[i * 3 + 2] = -140.0 + (((i * 397) % 1000) / 1000 - 0.5) * 72.0;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xeaf6ff, size: 0.24, sizeAttenuation: true })
  );
  scene.add(snowPoints);

  // =========================================================
  // 10. LEVEL 6: EMPTY RAINY NIGHT CITY (0, 0, -400)
  // =========================================================
  // Flat road collider & boulevard perimeter boundaries along the empty city avenue
  colliders.push({ minX: -12.5, maxX: 12.5, minY: -0.5, maxY: 0.0, minZ: -490, maxZ: -310 });
  colliders.push({ minX: -13.0, maxX: -12.5, minY: 0, maxY: 20, minZ: -490, maxZ: -310 });
  colliders.push({ minX: 12.5, maxX: 13.0, minY: 0, maxY: 20, minZ: -490, maxZ: -310 });
  colliders.push({ minX: -12.5, maxX: 12.5, minY: 0, maxY: 20, minZ: -310.5, maxZ: -309.5 });
  colliders.push({ minX: -12.5, maxX: 12.5, minY: 0, maxY: 20, minZ: -490.5, maxZ: -489.5 });

  gltfLoader.load(
    './assets/models/empty_city.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.traverse((child) => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!m) continue;
          m.side = THREE.DoubleSide;
          m.needsUpdate = true;
        }
      });
      gltf.scene.scale.setScalar(0.55);
      gltf.scene.position.set(22.33, -0.836, -430.25);
      scene.add(gltf.scene);
    },
    undefined,
    (err) => console.error('Chyba při načítání empty_city.glb:', err)
  );

  const cityLights = [
    { light: new THREE.PointLight(0x7aa8ff, 11.0, 65, 0.9), base: 11.0, z: -345 },
    { light: new THREE.PointLight(0x9b00ff, 9.5, 65, 0.9), base: 9.5, z: -380 },
    { light: new THREE.PointLight(0x39ff14, 7.5, 65, 0.9), base: 7.5, z: -415 },
    { light: new THREE.PointLight(0x7aa8ff, 11.0, 65, 0.9), base: 11.0, z: -450 },
  ];
  for (const cl of cityLights) {
    cl.light.position.set(0, 9.5, cl.z);
    scene.add(cl.light);
  }

  const cityRainCount = 420;
  const cityRainPos = new Float32Array(cityRainCount * 3);
  for (let i = 0; i < cityRainCount; i++) {
    cityRainPos[i * 3] = (((i * 97) % 1000) / 1000 - 0.5) * 48.0;
    cityRainPos[i * 3 + 1] = (((i * 233) % 1000) / 1000) * 22.0;
    cityRainPos[i * 3 + 2] = -470.0 + (((i * 419) % 1000) / 1000) * 150.0;
  }
  const cityRainGeo = new THREE.BufferGeometry();
  cityRainGeo.setAttribute('position', new THREE.BufferAttribute(cityRainPos, 3));
  const cityRainPoints = new THREE.Points(
    cityRainGeo,
    new THREE.PointsMaterial({ color: 0xaad4ff, size: 0.20, sizeAttenuation: true })
  );
  scene.add(cityRainPoints);

  // =========================================================
  // 11. CRASH 3 TIME TWISTER WARP ROOM HUB (0, 0, 140)
  // =========================================================
  // Continuous walkable floor + perimeter safety walls around all 5 radiating corridors
  colliders.push({ minX: -38, maxX: 38, minY: -0.5, maxY: 0.0, minZ: 102, maxZ: 178 });
  colliders.push({ minX: -38.5, maxX: -37.5, minY: 0, maxY: 16, minZ: 102, maxZ: 178 });
  colliders.push({ minX: 37.5, maxX: 38.5, minY: 0, maxY: 16, minZ: 102, maxZ: 178 });
  colliders.push({ minX: -38, maxX: 38, minY: 0, maxY: 16, minZ: 101.5, maxZ: 102.5 });
  colliders.push({ minX: -38, maxX: 38, minY: 0, maxY: 16, minZ: 177.5, maxZ: 178.5 });

  gltfLoader.load(
    './assets/models/crash_warp_room.glb',
    (gltf) => {
      preparePS1Model(gltf.scene);
      gltf.scene.traverse((child) => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!m) continue;
          m.side = THREE.DoubleSide;
          m.needsUpdate = true;
        }
      });
      gltf.scene.scale.setScalar(3.5);
      gltf.scene.position.set(0, 0.04, 140.0);
      scene.add(gltf.scene);
    },
    undefined,
    (err) => console.error('Chyba při načítání crash_warp_room.glb:', err)
  );

  const warpCoreLight = new THREE.PointLight(0xd4a8ff, 9.5, 42, 0.9);
  warpCoreLight.position.set(0, 4.6, 140.0);
  scene.add(warpCoreLight);

  const warpGreenLight = new THREE.PointLight(0x39ff14, 5.5, 34, 1.0);
  warpGreenLight.position.set(0, 2.4, 140.0);
  scene.add(warpGreenLight);

  const warpPortalRings = [];
  function createWarpPad({ x, y = 0.04, z, color, label, prompt, radius = 3.4, onTrigger }) {
    const padMat = createPS1Material({
      color,
      emissive: color,
      emissiveIntensity: 0.95,
    });
    const padMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.5, 0.08, 12),
      padMat
    );
    padMesh.position.set(x, y, z);
    scene.add(padMesh);

    const ringMat = createPS1Material({
      color,
      emissive: color,
      emissiveIntensity: 1.25,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.11, 6, 16),
      ringMat
    );
    ring.position.set(x, y + 1.45, z);
    scene.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 3.6, 10, 1, true),
      beamMat
    );
    beam.position.set(x, y + 1.8, z);
    scene.add(beam);

    warpPortalRings.push({ ring, beam, baseY: y + 1.45 });

    const interactable = {
      position: new THREE.Vector3(x, y + 1.0, z),
      radius,
      prompt: prompt || `[E] PORTÁL: ${label}`,
      onInteract: onTrigger,
    };
    interactables.push(interactable);
    return { padMat, ringMat, beamMat, beam, interactable };
  }

  const WARP_DESTINATIONS = [
    // 5 Outer Chambers of Crash 3 Time Twister Warp Room (Levels 1-5)
    { x: -27.1, z: 140.0, color: 0x39ff14, label: 'LVL 1 · SOUND ROOM', targetLevel: 1, spawnPos: new THREE.Vector3(14.6, 0.05, -14.0), spawnYaw: -Math.PI / 2, chamberLight: true },
    { x: -13.3, z: 117.0, color: 0xff1144, label: 'LVL 2 · MÍSTNOST OČÍ', targetLevel: 2, spawnPos: new THREE.Vector3(-14.8, 0.05, -14.0), spawnYaw: Math.PI / 2, chamberLight: true },
    { x: 13.6, z: 116.4, color: 0x15d628, label: 'LVL 3 · KOMORA S KOMI', targetLevel: 3, spawnPos: new THREE.Vector3(0.0, 0.05, -29.2), spawnYaw: 0, chamberLight: true },
    { x: 27.8, z: 140.0, color: 0x9b00ff, label: 'LVL 4 · OPHANIM KRYPTA', targetLevel: 4, spawnPos: new THREE.Vector3(-9.2, 0.05, -34.0), spawnYaw: Math.PI / 2, chamberLight: true },
    { x: 13.5, z: 162.9, color: 0x39ff14, label: 'LVL 5 · BAILE CASH VAULT', targetLevel: 5, spawnPos: new THREE.Vector3(9.2, 0.05, -34.0), spawnYaw: -Math.PI / 2, chamberLight: true },
  ];

  const warpPads = [];
  for (const spec of WARP_DESTINATIONS) {
    let chLight = null;
    if (spec.chamberLight) {
      chLight = new THREE.PointLight(spec.color, 6.5, 24, 1.0);
      chLight.position.set(spec.x, 3.6, spec.z);
      scene.add(chLight);
    }
    const padObj = createWarpPad({
      x: spec.x,
      z: spec.z,
      color: spec.color,
      label: spec.label,
      onTrigger: ({ onWarpToLevel }) => {
        if (onWarpToLevel) {
          onWarpToLevel(spec);
        }
      },
    });
    warpPads.push({ spec, chLight, ...padObj });
  }

  function setWarpUnlockedLevel(maxUnlockedLevel, completedSet) {
    for (const pad of warpPads) {
      const { spec, padMat, ringMat, beamMat, beam, chLight, interactable } = pad;
      const isCompleted = !spec.isMainHall && completedSet && completedSet.has(spec.targetLevel);
      const isUnlocked = spec.targetLevel <= maxUnlockedLevel;
      if (!isUnlocked) {
        padMat.color.setHex(0x2a141a);
        padMat.emissive.setHex(0x2a141a);
        padMat.emissiveIntensity = 0.22;
        ringMat.color.setHex(0x2a141a);
        ringMat.emissive.setHex(0x2a141a);
        ringMat.emissiveIntensity = 0.30;
        beam.visible = false;
        if (chLight) chLight.intensity = 1.0;
        interactable.prompt = `[ZAMČENO] DOKONČI NEJDŘÍV LVL ${spec.targetLevel - 1}`;
      } else if (isCompleted) {
        padMat.color.setHex(0x44aa77);
        padMat.emissive.setHex(0x44aa77);
        padMat.emissiveIntensity = 0.55;
        ringMat.color.setHex(0x44aa77);
        ringMat.emissive.setHex(0x44aa77);
        ringMat.emissiveIntensity = 0.55;
        beam.visible = true;
        beamMat.opacity = 0.12;
        beamMat.color.setHex(0x44aa77);
        if (chLight) chLight.intensity = 3.2;
        interactable.prompt = `[E] ZNOVU: ${spec.label} [HOTOVO]`;
      } else {
        padMat.color.setHex(spec.color);
        padMat.emissive.setHex(spec.color);
        padMat.emissiveIntensity = 0.95;
        ringMat.color.setHex(spec.color);
        ringMat.emissive.setHex(spec.color);
        ringMat.emissiveIntensity = 1.25;
        beam.visible = true;
        beamMat.opacity = 0.22;
        beamMat.color.setHex(spec.color);
        if (chLight) chLight.intensity = 6.5;
        interactable.prompt = `[E] PORTÁL: ${spec.label}`;
      }
    }
  }
  setWarpUnlockedLevel(1, new Set());

  // Return-to-Warp-Room portal from Empty Rainy City
  createWarpPad({
    x: 0.0,
    z: -365.0,
    color: 0xd4a8ff,
    label: 'CRASH 3 WARP ROOM',
    prompt: '[E] NÁVRAT DO CRASH WARP ROOMU',
    radius: 3.2,
    onTrigger: ({ onTeleportWarpRoom }) => {
      if (onTeleportWarpRoom) {
        onTeleportWarpRoom();
      }
    },
  });

  // =========================================================
  // INTERACTABLES & RITUAL STATE
  // =========================================================
  let ritualMode = 0; // 0 = toxic green, 1 = deep purple void
  let jitterBoostTimer = 0;

  interactables.push({
    position: new THREE.Vector3(19.2, 1.2, -14),
    radius: 3.2,
    prompt: '[E] PLAY / PAUSE HUDBA',
    onInteract: ({ onToggleMusic }) => {
      if (onToggleMusic) {
        onToggleMusic();
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(0, 1.4, -34.0),
    radius: 3.2,
    prompt: '[E] PŘEPNOUT AUDIO AUTOMATIZACI ZDÍ',
    onInteract: ({ onCycleBreathMode }) => {
      if (onCycleBreathMode) {
        onCycleBreathMode();
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(12.25, 1.6, -14.0),
    radius: 3.1,
    gateKey: 'sound',
    requiredLevel: 1,
    prompt: '[E] BRÁNA ZAVŘENA — DOHRÁT TRACK 1',
    onInteract: ({ onGateInteract }) => {
      if (onGateInteract) {
        onGateInteract(1, 'sound');
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(-12.25, 1.6, -14.0),
    radius: 3.1,
    gateKey: 'eyes',
    requiredLevel: 2,
    prompt: '[E] ZAMČENO — DOHRÁT TRACK 1',
    onInteract: ({ onGateInteract }) => {
      if (onGateInteract) {
        onGateInteract(2, 'eyes');
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(0, 1.8, -24.25),
    radius: 3.1,
    gateKey: 'back',
    requiredLevel: 3,
    prompt: '[E] ZAMČENO — DOHRÁT TRACK 2',
    onInteract: ({ onGateInteract }) => {
      if (onGateInteract) {
        onGateInteract(3, 'back');
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(-6.8, 1.7, -34.0),
    radius: 3.1,
    gateKey: 'ophanim',
    requiredLevel: 4,
    prompt: '[E] ZAMČENO — DOHRÁT TRACK 3',
    onInteract: ({ onGateInteract }) => {
      if (onGateInteract) {
        onGateInteract(4, 'ophanim');
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(6.8, 1.7, -34.0),
    radius: 3.1,
    gateKey: 'baile',
    requiredLevel: 5,
    prompt: '[E] ZAMČENO — DOHRÁT TRACK 4',
    onInteract: ({ onGateInteract }) => {
      if (onGateInteract) {
        onGateInteract(5, 'baile');
      }
    },
  });

  interactables.push({
    position: new THREE.Vector3(0, 1.6, -124.0),
    radius: 3.5,
    prompt: '[E] PORTÁL ZPĚT DO CRASH WARP ROOMU',
    onInteract: ({ onTeleportWarpRoom, onTeleportHall }) => {
      if (onTeleportWarpRoom) {
        onTeleportWarpRoom();
      } else if (onTeleportHall) {
        onTeleportHall();
      }
    },
  });

  let breathClock = 0;
  let breathPhase = 0;
  let dancePhase = 0;
  let danceTime = 0;
  let smoothDanceGate = 0;
  let smoothDanceSub = 0;
  let smoothDanceBass = 0;
  let smoothDanceKick = 0;
  let smoothWallSub = 0;
  let smoothDrive = 0;
  let smoothMid = 0;
  let smoothHigh = 0;
  let smoothPunch = 0;

  let currentFov = 75;
  let roomBlend = 0.55;
  let flashLevel = 0;
  let flashCooldown = 0;
  let darkBoltFlash = 0;
  let bassAvg = 0.25;
  let energyAvg = 0.2;
  let smoothSubDistort = 0;
  let smoothCitySub = 0;
  let smoothHeadScale = 1.0;
  let flashColorIdx = 0;
  let prevLfoCrest = false;
  let lfoCrestCount = 0;

  const FLASH_COLORS = [0xf2f2f2, 0x39ff14, 0x9b00ff];
  const DARK_GREEN_FLASH_COLORS = [0x065c0e, 0x0e8c18, 0x14b824, 0x044009];
  const purpleCol = new THREE.Color(0x9b00ff);
  const greenCol = new THREE.Color(0x39ff14);

  /**
   * Per-frame scene animation & audio-reactive lighting.
   */
  function update(
    time,
    dt,
    audioInput,
    engine,
    baseJitter,
    breathConfig = {
      mode: 'auto',
      depth: 1.55,
      speed: 1.0,
      smooth: 0.7,
      fovAmount: 1.35,
      shakeAmount: 1.65,
      flashAmount: 1.0,
      distortAmount: 0.70,
    },
    playerPos = null
  ) {
    const bands =
      typeof audioInput === 'number'
        ? {
            bass: audioInput,
            mid: audioInput * 0.5,
            high: 0,
            energy: audioInput,
            punch: 0,
          }
        : audioInput || { bass: 0, mid: 0, high: 0, energy: 0, punch: 0 };

    const bass = bands.bass ?? 0;
    const energy = bands.energy ?? bass;
    const sub = bands.sub ?? bass;
    const kickHit = bands.kickTransient ?? 0;
    const dropTransient = Math.max(bands.transient ?? 0, bands.punch ?? 0, kickHit);

    energyAvg += (energy - energyAvg) * (1.0 - Math.exp(-dt * 0.8));
    const isDropSurge = energy > Math.max(0.34, energyAvg * 1.06);
    const isSubDrop = isDropSurge && (sub > 0.24 || dropTransient > 0.28);

    // Kizuna avatar beat-synced dance strictly gated on 20-60 Hz sub-bass hits (frozen otherwise)
    const rawSubGate = Math.max(0, Math.min(1, (sub - 0.18) / 0.22));
    const gateRate = rawSubGate > smoothDanceGate ? 28.0 : 14.0;
    smoothDanceGate += (rawSubGate - smoothDanceGate) * (1.0 - Math.exp(-dt * gateRate));
    if (smoothDanceGate < 0.005) smoothDanceGate = 0;

    dancePhase += dt * 0.5 * smoothDanceGate * (5.0 + sub * 7.5);
    danceTime += dt * 0.5 * smoothDanceGate;
    smoothDanceSub += (sub - smoothDanceSub) * (1.0 - Math.exp(-dt * 24.0));
    smoothDanceBass += (bass - smoothDanceBass) * (1.0 - Math.exp(-dt * 20.0));
    smoothDanceKick = Math.max(kickHit, smoothDanceKick * Math.exp(-dt * 10.5));
    danceUniforms.uDanceTime.value = danceTime;
    danceUniforms.uDancePhase.value = dancePhase;
    danceUniforms.uDanceSub.value = smoothDanceSub * smoothDanceGate;
    danceUniforms.uDanceBass.value = smoothDanceSub * smoothDanceGate;
    danceUniforms.uDanceKick.value = 0;
    danceUniforms.uDanceHigh.value = bands.high ?? 0;
    danceUniforms.uDanceGate.value = smoothDanceGate;

    for (const av of kizunaAvatars) {
      const targetKizScale = av.baseScale + smoothDanceGate * (sub * 0.52);
      const kRate = targetKizScale > av.smoothScale ? 26.0 : 8.5;
      av.smoothScale +=
        (targetKizScale - av.smoothScale) * (1.0 - Math.exp(-dt * kRate));
      const xzStretch = av.smoothScale * (1.0 + smoothDanceGate * sub * 0.08);
      av.group.scale.set(xzStretch, av.smoothScale, xzStretch);
    }

    const kizPuddleScale = 1.0 + sub * 0.35 + dropTransient * 0.32;
    for (const puddle of kizunaPuddles) {
      puddle.scale.set(kizPuddleScale, 1.0, kizPuddleScale);
    }
    const kizFallBoost = 1.0 + sub * 2.2 + dropTransient * 2.0;
    for (const kd of kizunaDrops) {
      kd.vy += 2.6 * kizFallBoost * dt;
      kd.y -= kd.vy * dt;
      if (kd.y <= (kd.baseY || 0) + 0.03) {
        const sc = kizunaAvatars[kd.avatarIdx]?.smoothScale ?? 1.18;
        kd.y = (kd.baseY || 0) + 1.48 * sc;
        kd.vy = 0.45 + Math.random() * 0.35;
      }
      kd.mesh.position.set(kd.x, kd.y, kd.z);
    }

    // Left Bleeding Eyes Room: Eyelids snap open to 20-80 Hz sub-bass & bleed underneath
    eyeRoomRedLight.intensity = 4.8 + sub * 9.5 + dropTransient * 4.0;
    eyeRoomPurpleLight.intensity = 4.0 + sub * 6.5;
    for (const entry of bleedingEyes) {
      const openAmt = THREE.MathUtils.clamp(
        0.08 + sub * 1.15 + dropTransient * 0.45,
        0.05,
        1.0
      );
      entry.upperLid.rotation.x = THREE.MathUtils.lerp(0.68, -0.58, openAmt);
      entry.lowerLid.rotation.x = THREE.MathUtils.lerp(-0.68, 0.58, openAmt);
      const eyeScale = 1.0 + sub * 0.22 + dropTransient * 0.16;
      entry.eyeballHolder.scale.setScalar(eyeScale);
      entry.eyeballHolder.rotation.y =
        Math.sin(time * 5.5 + entry.phase) * 0.18 * (0.3 + sub);
      entry.eyeballHolder.rotation.x =
        Math.cos(time * 4.2 + entry.phase) * 0.12 * (0.3 + sub);
    }
    for (const stream of bloodStreams) {
      stream.scale.set(
        1.0 + sub * 0.25,
        0.85 + sub * 0.85 + dropTransient * 0.7,
        1.0 + sub * 0.25
      );
    }
    const bloodFallSpeed = 1.0 + sub * 2.4 + dropTransient * 2.0;
    for (const bd of bloodDrops) {
      bd.vy += 2.8 * bloodFallSpeed * dt;
      bd.y -= bd.vy * dt;
      if (bd.y <= 0.03) {
        bd.y = bd.topY;
        bd.vy = 0.45 + Math.random() * 0.45;
      }
      bd.mesh.position.set(bd.x, bd.y, bd.z);
    }

    // Back Chamber Centerpiece: Bass Speaker + Distorted Ugly Melting Head
    meltingUniforms.uMeltTime.value = time;
    meltingUniforms.uMeltAmount.value = 0.95 + sub * 0.65;
    meltingUniforms.uMeltBass.value = Math.max(sub, bass * 0.85);
    meltingUniforms.uMeltPunch.value = dropTransient;

    const spkScaleXZ = 1.0 + sub * 0.34 + dropTransient * 0.32;
    const spkScaleY = 1.0 + sub * 0.24 + dropTransient * 0.24;
    centerSpeakerGroup.scale.set(spkScaleXZ, spkScaleY, spkScaleXZ);
    centerSpeakerGroup.rotation.y = Math.sin(time * 0.9) * 0.12 * (0.4 + sub);

    const targetHeadScale =
      1.0 +
      sub * 0.28 +
      (isDropSurge ? sub * 0.5 + dropTransient * 0.6 : dropTransient * 0.25);
    const headRate = targetHeadScale > smoothHeadScale ? 24.0 : 9.0;
    smoothHeadScale +=
      (targetHeadScale - smoothHeadScale) * (1.0 - Math.exp(-dt * headRate));

    headGroup.scale.set(
      smoothHeadScale * (1.0 + Math.sin(time * 9.0) * 0.06 * sub),
      smoothHeadScale * (1.0 + Math.cos(time * 7.5) * 0.05 * sub),
      smoothHeadScale
    );
    headGroup.rotation.y = Math.sin(time * 0.75) * 0.36;
    headGroup.rotation.x = Math.sin(time * 1.25) * 0.12;
    headGroup.rotation.z = Math.cos(time * 5.0) * 0.09 * sub;
    headGroup.position.y =
      2.75 + Math.sin(time * 1.8) * 0.1 + sub * 0.24;

    for (const stream of eyeStreams) {
      stream.scale.set(
        1.0 + sub * 0.18,
        1.0 + sub * 0.55 + dropTransient * 0.9,
        1.0 + sub * 0.18
      );
    }

    const puddleScale = 1.0 + sub * 0.28 + dropTransient * 0.35;
    altarPuddle.scale.set(puddleScale, 1.0, puddleScale);

    const dropSpeedBoost = 1.0 + sub * 2.0 + dropTransient * 2.5;
    const headY = headGroup.position.y;
    const cosY = Math.cos(headGroup.rotation.y);
    const sinY = Math.sin(headGroup.rotation.y);
    for (const d of fallingDrops) {
      d.vy += 2.6 * dropSpeedBoost * dt;
      d.y -= d.vy * dt;
      if (d.y <= 0.05) {
        d.y = headY + d.src.y * smoothHeadScale;
        d.vy = 0.45 + Math.random() * 0.35;
      }
      const lx = d.src.x * smoothHeadScale;
      const lz = d.src.z * smoothHeadScale;
      d.mesh.position.set(
        lx * cosY + lz * sinY,
        d.y,
        -34.0 + (-lx * sinY + lz * cosY)
      );
    }

    // Sound Room + Room 2 & Room 3 4-Wall Speaker Arrays breathing strictly to 20-60 Hz sub-bass
    const wallSubRate = sub > smoothWallSub ? 22.0 : 7.5;
    smoothWallSub += (sub - smoothWallSub) * (1.0 - Math.exp(-dt * wallSubRate));
    komiUniforms.uKomiTime.value = time;
    komiUniforms.uKomiSub.value = smoothWallSub;

    soundRoomGreenLight.intensity = 4.8 + sub * 7.5 + kickHit * 3.0;
    soundRoomPurpleLight.intensity = 4.8 + sub * 7.5 + kickHit * 3.0;

    const wallBreath = 0.30 * (0.5 + 0.5 * Math.sin(breathPhase));
    speakerWallAnim.scale.x =
      1.0 + wallBreath + sub * 1.45 + kickHit * 0.85;
    speakerWallAnim.scale.z = 1.0 + sub * 0.06;
    soundRoomWallLight.intensity = 5.0 + sub * 8.0 + kickHit * 6.0;

    for (const panel of roomSpeakerWalls) {
      const pBreath = 0.22 * (0.5 + 0.5 * Math.sin(breathPhase + panel.phase));
      panel.group.scale.z = 1.0 + pBreath + smoothWallSub * 1.45 + kickHit * 0.65;
      panel.group.scale.x = 1.0 + smoothWallSub * 0.03;
    }

    for (const sp of extraSpeakers) {
      const spBreath = 1.0 + smoothWallSub * 0.26 + kickHit * 0.14 + Math.max(0, Math.sin(breathPhase + sp.phase)) * 0.05;
      sp.group.scale.set(
        sp.baseScale * (1.0 + smoothWallSub * 0.16 + kickHit * 0.08),
        sp.baseScale * spBreath,
        sp.baseScale * (1.0 + smoothWallSub * 0.16 + kickHit * 0.08)
      );
    }

    // Breathing Chamber audio automation (surge gated on drop transients)

    const mode = breathConfig.mode || 'auto';
    let targetDrive = bass;
    let targetMid = bands.mid ?? 0;
    let targetHigh = bands.high ?? 0;
    let targetPunch = bands.punch ?? 0;

    if (mode === 'auto') {
      targetDrive = Math.min(1.0, bass * 0.7 + energy * 0.3);
    } else if (mode === 'bass') {
      targetDrive = bass;
      targetMid = (bands.mid ?? 0) * 0.35;
      targetHigh = (bands.high ?? 0) * 0.25;
    } else if (mode === 'mid') {
      targetDrive = bands.mid ?? 0;
      targetMid = bands.mid ?? 0;
    } else if (mode === 'high') {
      targetDrive = Math.min(1.0, (bands.high ?? 0) * 1.25);
      targetHigh = Math.min(1.0, (bands.high ?? 0) * 1.4);
      targetMid = (bands.mid ?? 0) * 0.5;
    } else if (mode === 'lfo') {
      const lfoWave = 0.5 + 0.5 * Math.sin(breathClock * 1.4);
      targetDrive = 0.2 + lfoWave * 0.6;
      targetMid = 0.25 + (0.5 + 0.5 * Math.cos(breathClock * 0.9)) * 0.4;
      targetHigh = 0.15;
      targetPunch = Math.pow(lfoWave, 4.0) * 0.5;
    }

    if (mode !== 'lfo') {
      targetPunch = Math.min(
        1.4,
        dropTransient * (isDropSurge ? 1.65 : 0.85)
      );
    }

    const alpha = 1.0 - Math.exp(-dt * (2.5 + (1.0 - breathConfig.smooth) * 26.0));
    smoothDrive += (targetDrive - smoothDrive) * alpha;
    smoothMid += (targetMid - smoothMid) * alpha;
    smoothHigh += (targetHigh - smoothHigh) * alpha;
    smoothPunch += (targetPunch - smoothPunch) * alpha;

    breathClock += dt * breathConfig.speed;
    breathPhase += dt * breathConfig.speed * (1.15 + smoothDrive * 1.6);

    breathingUniforms.uBreathTime.value = breathClock;
    breathingUniforms.uBreathPhase.value = breathPhase;
    breathingUniforms.uBreathDepth.value = breathConfig.depth;
    breathingUniforms.uAudioDrive.value = smoothDrive;
    breathingUniforms.uAudioMid.value = smoothMid;
    breathingUniforms.uAudioHigh.value = smoothHigh;
    breathingUniforms.uAudioPunch.value = smoothPunch;

    // Pulse chamber lights with breathing walls
    const coreMix = Math.min(1.0, smoothDrive * 0.85 + smoothPunch * 0.5);
    for (const rib of breathRibs) {
      rib.scale.x = 1.0 + smoothDrive * 0.95 + smoothPunch * 0.55;
    }

    breathingCoreLight.color.lerpColors(purpleCol, greenCol, coreMix * 0.8);
    breathingCoreLight.intensity = 5.4 + smoothDrive * 8.0 + smoothPunch * 4.5;
    breathingRimLight.intensity = 3.8 + smoothMid * 6.0 + smoothDrive * 4.0;

    // Audio-reactive Camera FOV, Bass Shake, Drop-Transient Flash & Sub-Bass Distortion
    const inBreathingRoom =
      playerPos && playerPos.z < -26.5 && Math.abs(playerPos.x) < 7.5;
    const targetRoom = inBreathingRoom ? 1.0 : 0.88;
    roomBlend += (targetRoom - roomBlend) * (1.0 - Math.exp(-dt * 4.5));

    const fovAmount = breathConfig.fovAmount ?? 0.90;
    const shakeAmount = breathConfig.shakeAmount ?? 0.50;
    const flashAmount = breathConfig.flashAmount ?? 1.0;
    const distortAmount = breathConfig.distortAmount ?? 0.70;

    // 20-60 Hz true sub-bass gate (0 below 42% so tracks never shake from the start)
    const subGate = Math.max(0, sub - 0.42) / 0.58;

    // Camera FOV breathing + gentler bass rush
    const targetFov = THREE.MathUtils.clamp(
      75 +
        (Math.sin(breathPhase) * 1.6 + smoothDrive * 6.5 + subGate * 8.5) *
          fovAmount *
          roomBlend,
      58,
      108
    );
    currentFov += (targetFov - currentFov) * (1.0 - Math.exp(-dt * 14.0));

    // Strictly 20-60 Hz sub-bass camera shake (gated off below threshold)
    let shakeSource = 0;
    if (mode === 'lfo') {
      shakeSource = Math.max(0, smoothDrive - 0.55) * 0.9;
    } else {
      shakeSource = subGate * subGate * 1.05;
    }
    let shake = Math.min(2.2, shakeSource * shakeAmount * roomBlend);
    let cityFovBoost = 0;

    // Kick-transient-only strobe flash + Dark Green Lightning in Back Head Chamber
    bassAvg += (bass - bassAvg) * (1.0 - Math.exp(-dt * 1.2));
    flashCooldown = Math.max(0, flashCooldown - dt);

    let triggerFlash = false;
    if (mode === 'lfo') {
      const isCrest = Math.sin(breathPhase) > 0.94;
      if (isCrest && !prevLfoCrest) {
        lfoCrestCount += 1;
        if (lfoCrestCount % 2 === 0 && flashCooldown <= 0 && flashAmount > 0.01) {
          triggerFlash = true;
        }
      }
      prevLfoCrest = isCrest;
    } else {
      prevLfoCrest = false;
      const kickEnergy = bands.kick ?? bass;
      const hit =
        kickHit > 0.42 && kickEnergy > Math.max(0.45, bassAvg * 1.08);
      triggerFlash = hit && flashCooldown <= 0 && flashAmount > 0.01;
    }

    if (triggerFlash) {
      flashLevel = Math.min(
        1.0,
        (0.58 + kickHit * 0.55) * flashAmount * roomBlend
      );
      const palette = inBreathingRoom ? DARK_GREEN_FLASH_COLORS : FLASH_COLORS;
      engine.setPostParam(
        'flashColor',
        palette[flashColorIdx % palette.length]
      );
      flashColorIdx += 1;
      flashCooldown = 0.24 + Math.random() * 0.22;
      jitterBoostTimer = Math.max(jitterBoostTimer, 0.14);

      regenerateDarkBolts();
      darkBoltFlash = 1.0;
    } else if (inBreathingRoom && kickHit > 0.5 && darkBoltFlash < 0.25) {
      regenerateDarkBolts();
      darkBoltFlash = 0.85;
    }

    darkBoltFlash *= Math.exp(-dt * 15.0);
    if (darkBoltFlash < 0.01) darkBoltFlash = 0;
    darkBoltMatA.opacity = darkBoltFlash;
    darkBoltMatB.opacity = darkBoltFlash * 0.9;
    darkGreenLightningLight.intensity = darkBoltFlash * 18.0;

    if (gateSoundMesh.visible) {
      gateSoundMat.opacity = 0.35 + 0.22 * Math.sin(time * 6.5) + sub * 0.22;
    }
    if (gateEyesMesh.visible) {
      gateEyesMat.opacity = 0.35 + 0.2 * Math.sin(time * 6.0) + sub * 0.2;
    }
    if (gateBackMesh.visible) {
      gateBackMat.opacity = 0.35 + 0.2 * Math.cos(time * 6.0) + sub * 0.2;
    }
    if (gateOphanimMesh.visible) {
      gateOphanimMat.opacity = 0.35 + 0.22 * Math.sin(time * 6.2) + sub * 0.22;
    }
    if (gateBaileMesh.visible) {
      gateBaileMat.opacity = 0.35 + 0.22 * Math.cos(time * 6.8) + sub * 0.22;
    }

    // Room 4 Ophanim Rings & Room 5 Baile Knot bass animation
    ophanimGroup.rotation.y += dt * (0.45 + sub * 2.4 + kickHit * 1.6);
    ophanimGroup.rotation.x = Math.sin(time * 0.9) * (0.25 + sub * 0.3);
    ophanimGroup.scale.setScalar(1.0 + sub * 0.34 + kickHit * 0.25);
    ophanimPurpleLight.intensity = 5.5 + sub * 10.0 + kickHit * 5.0;
    ophanimGreenLight.intensity = 3.8 + sub * 7.5;

    baileKnotGroup.rotation.y -= dt * (0.65 + sub * 3.0 + kickHit * 1.8);
    baileKnotGroup.rotation.z = Math.cos(time * 1.2) * (0.22 + bass * 0.25);
    baileKnotGroup.scale.setScalar(1.0 + sub * 0.38 + kickHit * 0.28);
    baileGreenLight.intensity = 5.5 + sub * 10.5 + kickHit * 5.5;
    baileMagentaLight.intensity = 4.0 + bass * 7.5;

    // Scattered 3D cash stacks bounce to sub-bass
    for (const cs of cashStacks) {
      if (cs.floating) {
        cs.group.rotation.y += dt * (1.2 + sub * 3.5);
        cs.group.position.y =
          cs.baseY + Math.sin(time * 2.2 + cs.phase) * 0.14 + sub * 0.28;
      }
      cs.group.scale.setScalar(cs.baseScale * (1.0 + sub * 0.22 + kickHit * 0.18));
    }

    // Outdoor Low-Poly Winter Forest, Empty Rainy City & Crash 3 Warp Room atmospheres
    const inWarpRoom = Boolean(playerPos && playerPos.z > 80);
    const inCity = Boolean(playerPos && playerPos.z < -260);
    const inWinter = Boolean(playerPos && playerPos.z < -85 && !inCity);
    for (let i = 0; i < warpPortalRings.length; i++) {
      const wp = warpPortalRings[i];
      wp.ring.rotation.y += dt * (1.2 + sub * 3.5);
      wp.ring.position.y = wp.baseY + Math.sin(time * 2.2 + i) * 0.12 + sub * 0.22;
      const wScale = 1.0 + sub * 0.25 + kickHit * 0.18;
      wp.ring.scale.setScalar(wScale);
      wp.beam.scale.set(1.0 + sub * 0.18, 1.0 + sub * 0.22, 1.0 + sub * 0.18);
    }
    warpCoreLight.intensity = 9.5 + sub * 7.5 + kickHit * 3.5;
    warpGreenLight.intensity = 5.5 + sub * 6.5;

    if (inWarpRoom) {
      scene.background.setHex(0x090414);
      scene.fog.color.setHex(0x160a2a);
      scene.fog.density = 0.018;
    } else if (inCity) {
      const rawCitySub = bands.spitSub ?? sub;
      const cityGate = Math.max(0, rawCitySub - 0.30) / 0.70;
      smoothCitySub += (cityGate - smoothCitySub) * (1.0 - Math.exp(-dt * 4.5));

      scene.background.setHex(0x060914);
      scene.fog.color.setHex(0x0e1428);
      scene.fog.density = 0.015;

      const rainAttr = cityRainGeo.attributes.position;
      const rainRate = 11.5 + sub * 9.0 + kickHit * 6.0;
      for (let i = 0; i < cityRainCount; i++) {
        let ry = rainAttr.getY(i) - rainRate * dt;
        let rx = rainAttr.getX(i) + dt * 0.85;
        if (ry < 0.05) {
          ry = 22.0;
          rx = (((i * 97) % 1000) / 1000 - 0.5) * 48.0;
        }
        rainAttr.setXY(i, rx, ry);
      }
      rainAttr.needsUpdate = true;

      for (let i = 0; i < cityLights.length; i++) {
        const cl = cityLights[i];
        cl.light.intensity = cl.base + sub * 9.0 + kickHit * 5.0 + Math.sin(time * 2.5 + i) * 1.2;
      }

      shake = Math.min(1.6, shake * 0.35 + smoothCitySub * smoothCitySub * 0.90 * shakeAmount);
      cityFovBoost = smoothCitySub * 5.5;
    } else if (inWinter) {
      scene.background.setHex(0x162234);
      scene.fog.color.setHex(0x22324a);
      scene.fog.density = Math.max(0.048, 0.072 - sub * 0.014);
      winterAuroraLight.color.lerpColors(purpleCol, greenCol, 0.5 + 0.5 * Math.sin(time * 1.6 + sub * 2.0));
      winterAuroraLight.intensity = 6.5 + sub * 9.5 + kickHit * 5.0;
      winterPortalMesh.rotation.y += dt * (1.0 + sub * 3.0);
    } else {
      scene.background.setHex(ritualMode === 1 ? 0x0c0114 : 0x050208);
      scene.fog.color.setHex(ritualMode === 1 ? 0x160224 : 0x090310);
      scene.fog.density = 0.048;
    }

    const posAttr = snowGeo.attributes.position;
    const snowFallRate = 1.6 + sub * 4.2 + kickHit * 2.2;
    for (let i = 0; i < snowCount; i++) {
      let sy = posAttr.getY(i) - snowFallRate * dt;
      let sx = posAttr.getX(i) + Math.sin(time * 1.4 + i) * dt * (0.4 + bass * 1.4);
      if (sy < 0.05) {
        sy = 18.0;
        sx = (((i * 73) % 1000) / 1000 - 0.5) * 72.0;
      }
      posAttr.setXY(i, sx, sy);
    }
    posAttr.needsUpdate = true;

    flashLevel *= Math.exp(-dt * 18.0);
    if (flashLevel < 0.005) flashLevel = 0;
    engine.setPostParam('flash', flashLevel);

    // Global sub-bass environment & post distortion (strictly gated on heavy drops; off at 0)
    let targetSubDistort = 0;
    if (distortAmount > 0.005) {
      if (mode === 'lfo') {
        targetSubDistort = Math.max(0, smoothDrive - 0.55) * 0.9 * distortAmount;
      } else if (isDropSurge && (sub > 0.42 || dropTransient > 0.32)) {
        const subOver = Math.max(0, sub - 0.42) / 0.58;
        targetSubDistort = Math.min(
          1.2,
          (subOver * subOver * 0.85 + dropTransient * 0.5) * distortAmount
        );
      }
    }
    const distortRate = targetSubDistort > smoothSubDistort ? 22.0 : 6.5;
    smoothSubDistort +=
      (targetSubDistort - smoothSubDistort) * (1.0 - Math.exp(-dt * distortRate));
    engine.setPostParam('subDistort', smoothSubDistort);

    // Temporary ritual / drop glitch jitter burst + sub-bass vertex wobble (respects 0 jitter)
    let finalJitter = baseJitter > 0.01 ? baseJitter + smoothSubDistort * 0.55 : 0;
    if (jitterBoostTimer > 0) {
      jitterBoostTimer = Math.max(0, jitterBoostTimer - dt);
      if (baseJitter > 0.01) {
        finalJitter += jitterBoostTimer * 1.2;
      }
    }
    engine.setPostParam('jitter', Math.min(2.5, finalJitter));

    return {
      fov: Math.min(108, currentFov + cityFovBoost),
      shake,
      flash: flashLevel,
      shakeFreq: inCity ? 0.32 : 1.0,
    };
  }

  return {
    colliders,
    interactables,
    WARP_SPAWN,
    WARP_DESTINATIONS,
    HALL_SPAWN: WARP_SPAWN,
    WINTER_SPAWN,
    CITY_SPAWN,
    SPITFIRE_SPAWN: CITY_SPAWN,
    soundOrigin,
    soundOrigins: [
      warpSoundOrigin,
      soundOrigin,
      breathingSoundOrigin,
      eyesSoundOrigin,
      ophanimSoundOrigin,
      baileSoundOrigin,
      winterSoundOrigin,
      citySoundOrigin,
    ],
    setUnlockedLevel,
    setWarpUnlockedLevel,
    setGateStates,
    getGateStates: () => ({ ...gateStates }),
    getPlayerRoom,
    update,
  };
}
