import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { applyPS1VertexSnap } from './PS1Material.js';

/**
 * Converts model textures to nearest-neighbor, tunes PBR materials so they stay visible
 * without an HDRI environment map, and applies PS1 vertex snapping.
 * @param {THREE.Object3D} root
 */
export function preparePS1Model(root) {
  const seenMaterials = new Set();
  root.traverse((child) => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (!mat || seenMaterials.has(mat)) continue;
      seenMaterials.add(mat);
      if (mat.map) {
        mat.map.magFilter = THREE.NearestFilter;
        mat.map.minFilter = THREE.NearestFilter;
        mat.map.generateMipmaps = false;
        mat.map.needsUpdate = true;
      }
      if (typeof mat.metalness === 'number') {
        mat.metalness = Math.min(mat.metalness, 0.25);
      }
      if (typeof mat.roughness === 'number') {
        mat.roughness = Math.max(mat.roughness, 0.72);
      }
      applyPS1VertexSnap(mat);
    }
  });
  return root;
}

export class ModelLoader {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.loader = new GLTFLoader();
    this.spawnedModels = [];
  }

  /**
   * Loads a local .glb / .gltf file, converts textures to nearest-neighbor,
   * injects PS1 vertex snapping, normalizes scale, and places it in the scene.
   * @param {File} file
   * @param {THREE.Vector3} position
   * @param {(model: THREE.Object3D, name: string) => void} [onLoaded]
   */
  loadFromFile(file, position, onLoaded) {
    const url = URL.createObjectURL(file);
    this.loader.load(
      url,
      (gltf) => {
        URL.revokeObjectURL(url);
        const root = gltf.scene;

        // Normalize bounding height to ~1.8 units so tiny/huge models fit cleanly
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = 1.8 / maxDim;
        root.scale.setScalar(scaleFactor);

        // Recompute bounds after scaling so base sits cleanly at target Y
        const scaledBox = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        scaledBox.getCenter(center);

        root.position.set(
          position.x - center.x,
          position.y - scaledBox.min.y,
          position.z - center.z
        );

        preparePS1Model(root);

        this.scene.add(root);
        this.spawnedModels.push(root);
        if (onLoaded) {
          onLoaded(root, file.name);
        }
      },
      undefined,
      (err) => {
        URL.revokeObjectURL(url);
        console.error('Chyba při načítání GLB modelu:', err);
      }
    );
  }
}
