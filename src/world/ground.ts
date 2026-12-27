/** The ground: survey heights, coloured by the cover map with scanned grass, mulch and gravel close by. */
import * as THREE from 'three';
import { GROUND_DETAIL_GLSL, GROUND_LAYERS, groundDetailUniforms, loadGroundDetail } from '../engine/groundDetail';
import { coverImage, gridHeight, world } from './campus';

/** Cells along the side of one drawn tile. */
const TILE = 41;

export function createGround(anisotropy: number): THREE.Group {
  void loadGroundDetail();
  const cover = new THREE.Texture(coverImage);
  cover.flipY = false; cover.anisotropy = Math.min(8, anisotropy); cover.colorSpace = THREE.NoColorSpace; cover.needsUpdate = true;
  // The pixels live on the GPU after the first upload.
  cover.onUpdate = () => { coverImage.close(); cover.onUpdate = null!; };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.94 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, groundDetailUniforms, { uCover: { value: cover }, uWindow: { value: new THREE.Vector4(world.x0, world.z0, world.x1 - world.x0, world.z1 - world.z0) } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vAt;
        uniform sampler2D uCover;
        uniform vec4 uWindow;
        ${GROUND_DETAIL_GLSL}
        vec2 relief = vec2(0.0);
        float gloss = 0.94;
        float joint(vec2 p, float size, float wide) {
          vec2 q = abs(fract(p / size + 0.5) - 0.5) * size, w = fwidth(p) + 1e-4;
          vec2 l = 1.0 - smoothstep(vec2(wide), vec2(wide) + w, q);
          return max(l.x, l.y) * (1.0 - smoothstep(0.15, 0.6, max(w.x, w.y)));
        }`)
      .replace('#include <map_fragment>', `
        vec2 p = vAt.xz, dx = dFdx(p), dy = dFdy(p);
        // A little noise frays the edges of lawns and beds, not those of paving.
        float fray = (gdNoise(p * 3.1) + gdNoise(p * 9.7) - 1.0);
        vec3 c = texture2D(uCover, (p - uWindow.xy) / uWindow.zw).rgb;
        vec4 s = vec4(c.r + fray * 0.10 * (1.0 - smoothstep(0.02, 0.2, c.g)), c.g, c.b + fray * 0.12, 1.0 - c.r - c.g - c.b);
        // The heaviest kind wins, with a seam one pixel wide.
        float most = max(max(s.x, s.y), max(s.z, s.w)), soft = clamp(length(dx) + length(dy), 0.02, 0.5) * 1.5;
        s = clamp((s - most) / soft + 1.0, 0.0, 1.0);
        s /= s.x + s.y + s.z + s.w;
        vec3 ground = vec3(0.0);
        if (s.x > 0.0) {
          vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.lawn}.0, 1.35);
          ground += s.x * gdLawnTint(p, 0.55) * mix(1.0, d.x, 0.75) * vec3(0.95, 1.04, 0.8);
          relief += s.x * d.yz * 0.8;
        }
        if (s.y > 0.0) {
          float stain = gdFbm(p * 0.35), grain = gdNoise(p * 41.0);
          vec3 col = gdLinear(vec3(0.70, 0.675, 0.63)) * (0.80 + 0.30 * stain) * (0.95 + 0.10 * grain * (1.0 - smoothstep(0.01, 0.05, length(dx))));
          // Slabs differ a little from their neighbours.
          col *= 0.96 + 0.08 * gdHash(floor(p / 1.8));
          ground += s.y * col * (1.0 - 0.42 * joint(p, 1.8, 0.012));
          gloss = mix(gloss, 0.86, s.y);
        }
        if (s.z > 0.0) {
          vec4 d = gdSample(p, dx, dy, ${GROUND_LAYERS.mulch}.0, 1.55), g = gdSample(p, dx, dy, ${GROUND_LAYERS.gravel}.0, 1.1);
          float bed = smoothstep(0.42, 0.58, gdFbm(p * 0.11 + 9.0));
          ground += s.z * mix(gdLinear(vec3(0.58, 0.47, 0.35)) * mix(1.0, g.x, 0.6), gdLinear(vec3(0.42, 0.32, 0.24)) * mix(1.0, d.x, 0.8), bed);
          relief += s.z * mix(g.yz, d.yz, bed);
        }
        if (s.w > 0.0) {
          vec4 g = gdSample(p, dx, dy, ${GROUND_LAYERS.gravel}.0, 0.62);
          float patchy = gdFbm(p * 0.12 + 3.0);
          ground += s.w * gdLinear(vec3(0.315, 0.315, 0.32)) * (0.82 + 0.36 * patchy) * mix(1.0, g.x, 0.35);
          relief += s.w * g.yz * 0.25;
          gloss = mix(gloss, 0.9, s.w);
        }
        diffuseColor.rgb = ground;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(relief.x, 0.0, relief.y, 0.0)).xyz * 0.55);');
  };
  const group = new THREE.Group();
  group.name = 'terrain';
  const { step, nx, nz, x0, z0 } = world;
  for (let J = 0; J < nz - 1; J += TILE) for (let I = 0; I < nx - 1; I += TILE) {
    const w = Math.min(TILE, nx - 1 - I) + 1, h = Math.min(TILE, nz - 1 - J) + 1;
    const position = new Float32Array(w * h * 3), normal = new Float32Array(w * h * 3), index: number[] = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 3, a = I + i, b = J + j;
      position.set([x0 + a * step, gridHeight(a, b), z0 + b * step], k);
      const gx = (gridHeight(a + 1, b) - gridHeight(a - 1, b)) / (2 * step), gz = (gridHeight(a, b + 1) - gridHeight(a, b - 1)) / (2 * step), l = Math.hypot(gx, 1, gz);
      normal.set([-gx / l, 1 / l, -gz / l], k);
      // The same split as `groundAt`.
      if (i < w - 1 && j < h - 1) { const n = j * w + i; index.push(n, n + w, n + 1, n + 1, n + w, n + w + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  // Beyond the survey the valley floor runs on under the haze.
  const far = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x6f6d5c, roughness: 1 }));
  const p: number[] = [], out = 3200, edge = (x: number, z: number, y: number): number => p.push(x, y, z);
  const corner = [[world.x0, world.z0, 0, 0], [world.x1, world.z0, nx - 1, 0], [world.x1, world.z1, nx - 1, nz - 1], [world.x0, world.z1, 0, nz - 1]];
  corner.forEach(([x, z, i, j], k) => {
    const [X, Z, I, J] = corner[(k + 1) % 4], y = gridHeight(i, j) - 0.4, Y = gridHeight(I, J) - 0.4;
    const ox = x < 0 ? -out : out, oz = z < -600 ? -out - 1000 : out, OX = X < 0 ? -out : out, OZ = Z < -600 ? -out - 1000 : out;
    edge(x, z, y); edge(X, Z, Y); edge(OX, OZ, Y); edge(x, z, y); edge(OX, OZ, Y); edge(ox, oz, y);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  far.geometry = g; (far.material as THREE.Material).side = THREE.DoubleSide;
  group.add(far);
  // After what stands on it, so the scans are not worked out where nobody sees them.
  // At the same depth, what stands on it wins.
  for (const part of group.children as THREE.Mesh[]) { part.renderOrder = 50; (part.material as THREE.Material).depthFunc = THREE.LessDepth; }
  return group;
}

/** The Santa Susana Mountains along the north and low hills elsewhere, faded into the haze by hand because the fog would hide them. */
export function createMountains(): { mesh: THREE.Mesh; update(tint: THREE.Color, night: number): void } {
  const n = 240, R = 2450, p: number[] = [], shade: number[] = [], index: number[] = [];
  const ridge = (a: number): number => {
    const north = Math.max(0, Math.cos(a)), west = Math.max(0, Math.cos(a - 1.25)), south = Math.max(0, -Math.cos(a));
    const rough = Math.sin(a * 11) * 0.12 + Math.sin(a * 23 + 1) * 0.08 + Math.sin(a * 47 + 2) * 0.05 + Math.sin(a * 91) * 0.03;
    return (70 + 250 * north ** 1.4 + 110 * west ** 2 + 45 * south) * (1 + rough * 1.6);
  };
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, x = -Math.sin(a) * R, z = -Math.cos(a) * R, h = ridge(a);
    for (let k = 0; k < 5; k++) {
      const t = k / 4, fold = Math.sin(a * 60 + k * 2.1) * 0.5 + Math.sin(a * 133 + k) * 0.5;
      p.push(x * (1 - 0.06 * (1 - t) * (1 + fold * 0.3)), -20 + (h + 20) * t ** 0.9 * (1 + (k > 0 && k < 4 ? fold * 0.1 : 0)), z * (1 - 0.06 * (1 - t)));
      shade.push(0.5 + 0.5 * fold * (k < 4 ? 1 : 0.4));
      if (i < n && k < 4) { const v = i * 5 + k; index.push(v, v + 1, v + 5, v + 1, v + 6, v + 5); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1));
  g.setIndex(index);
  const uniforms = { uHaze: { value: new THREE.Color() }, uNight: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'attribute float shade; varying float vShade; varying float vUp; void main() { vShade = shade; vUp = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uHaze; uniform float uNight; varying float vShade; varying float vUp;
      void main() {
        vec3 rock = mix(vec3(0.17, 0.155, 0.10), vec3(0.30, 0.25, 0.16), vShade) * mix(1.0, 0.03, uNight);
        gl_FragColor = vec4(mix(uHaze, rock, 0.42 * smoothstep(10.0, 190.0, vUp)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 91; mesh.frustumCulled = false;
  return { mesh, update(tint, night) { uniforms.uHaze.value.copy(tint); uniforms.uNight.value = night; } };
}
