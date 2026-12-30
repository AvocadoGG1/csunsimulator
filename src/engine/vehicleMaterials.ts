import * as THREE from 'three';
import { handheld } from './device';

export interface VehicleTextures {
  envMap: THREE.Texture;
}

export interface VehicleMaterialLibrary {
  vehicleTextures: VehicleTextures;
  chromeMat: THREE.MeshStandardMaterial;
  headlightEmissiveMat: THREE.MeshStandardMaterial;
  taillightEmissiveMat: THREE.MeshStandardMaterial;
}

function createCanvas2D(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function createEnvTexture(): THREE.Texture {
  const created = createCanvas2D(256, 256)!;
  const { canvas, ctx } = created;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0068d6');
  grad.addColorStop(0.42, '#86c4f5');
  grad.addColorStop(0.52, '#ffe9a6');
  grad.addColorStop(0.58, '#26201c');
  grad.addColorStop(1, '#2f3238');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

function smaller(img: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  const made = createCanvas2D(img.naturalWidth / 2, img.naturalHeight / 2);
  if (!made) return img;
  made.ctx.imageSmoothingQuality = 'high';
  made.ctx.drawImage(img, 0, 0, made.canvas.width, made.canvas.height);
  return made.canvas;
}

function hydrateTextureAsync(
  target: THREE.Texture,
  url: string,
  settled: () => void = () => {}
): void {
  target.colorSpace = THREE.SRGBColorSpace;
  target.mapping = THREE.EquirectangularReflectionMapping;
  target.generateMipmaps = false;
  target.minFilter = THREE.LinearFilter;
  target.magFilter = THREE.LinearFilter;

  try {
    const imgLoader = new THREE.ImageLoader();
    imgLoader.load(
      url,
      (img) => {
        // Dispose any existing WebGL2 immutable texStorage2D allocation first so
        // the 1024x1024 generated texture uploads cleanly instead of failing texSubImage2D.
        target.dispose();
        // The reflections of a phone are a quarter of the size, which its small screen does not show.
        target.image = handheld ? smaller(img) : img;
        target.needsUpdate = true;
        settled();
      },
      undefined,
      (err) => {
        console.warn(`[vehicleMaterials] Failed to load texture ${url}:`, err);
        settled();
      }
    );
  } catch {
    // Headless environment without browser image loader: keep procedural fallback
    settled();
  }
}

let cachedVehicleTextures: VehicleTextures | null = null;
let envReady: Promise<void> | undefined;

/** Waits for the picture of the sky. Shaders depend on its size, so whatever is built before it arrives is built twice. */
export async function preloadVehicleTextures(): Promise<void> {
  loadVehicleTextures();
  // The drawn sky stands in for a picture that never comes.
  await Promise.race([envReady, new Promise((resolve) => setTimeout(resolve, 10000))]);
}
let cachedMaterialLib: VehicleMaterialLibrary | null = null;

/**
 * The sky that glass and paint reflect.
 */
export function loadVehicleTextures(): VehicleTextures {
  if (cachedVehicleTextures) return cachedVehicleTextures;

  const envMap = createEnvTexture();

  envReady = new Promise((resolve) => hydrateTextureAsync(envMap, '/textures/vehicle_env.jpg', resolve));

  cachedVehicleTextures = { envMap };
  return cachedVehicleTextures;
}

/**
 * Creates a highly reflective chrome material for bumpers, grilles, and trim.
 */
export function createChromeMaterial(envMap: THREE.Texture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    metalness: 0.92,
    roughness: 0.14,
    envMap,
    envMapIntensity: 1.7,
  });
}

/**
 * Returns the cached vehicle material and texture library.
 */
export function getVehicleMaterialLibrary(): VehicleMaterialLibrary {
  if (cachedMaterialLib) return cachedMaterialLib;

  const vehicleTextures = loadVehicleTextures();

  const chromeMat = createChromeMaterial(vehicleTextures.envMap);

  const headlightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfff1b0,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const taillightEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xb81d1d,
    emissive: 0xff2820,
    emissiveIntensity: 1.3,
    roughness: 0.28,
  });

  cachedMaterialLib = {
    vehicleTextures,
    chromeMat,
    headlightEmissiveMat,
    taillightEmissiveMat,
  };

  return cachedMaterialLib;
}
