import type * as THREE from 'three';

/** Texture packs for phones are not built for this campus yet, so every device takes the original pictures. */
export const phoneTexture = (_name: string): THREE.CompressedTexture | undefined => undefined;
export const loadPhoneTextures = (): Promise<void> => Promise.resolve();
