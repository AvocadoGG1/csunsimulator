import * as THREE from 'three';

interface Board { x: number; y: number; z: number; yaw: number; /** Height of the letters in metres. */ height: number; ink?: string; glow?: boolean; /** Radius of a round wall. Below zero the letters stand inside the curve. */ bend?: number }
/** Letters on a wall. +z faces the reader at yaw 0. */
export function signBoard(text: string, { x, y, z, yaw, height, ink = '#2a2622', glow = false, bend }: Board): THREE.Mesh {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, font = '700 96px "Radio Canada Big", Arial, sans-serif';
  c.font = font;
  canvas.width = Math.ceil(c.measureText(text).width + 24); canvas.height = 128;
  c.font = font; c.fillStyle = ink; c.textBaseline = 'middle'; c.fillText(text, 12, 68);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const h = height * 128 / 70, material = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 } : {}) });
  const plane = new THREE.PlaneGeometry(h * canvas.width / 128, h, bend ? 40 : 1, 1);
  if (bend) { const p = plane.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = p.getX(i) / bend; p.setX(i, Math.sin(a) * bend); p.setZ(i, (Math.cos(a) - 1) * bend); } plane.computeVertexNormals(); }
  const mesh = new THREE.Mesh(plane, material);
  mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
  return mesh;
}
