import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { SampleModelId } from '../types/sculpture';

const toriGateStlUrl = new URL('../../tori_gate.stl', import.meta.url).href;

export interface SampleModelOption {
  id: SampleModelId;
  name: string;
  description: string;
}

export const SAMPLE_MODELS: SampleModelOption[] = [
  {
    id: 'torus-knot',
    name: 'Organic Torus Knot',
    description: 'Interlocking sculptural loops with multi-island slices',
  },
  {
    id: 'twisted-tower',
    name: 'Helical Twisted Monolith',
    description: 'Architectural twisted column with flowing stepped contours',
  },
  {
    id: 'sculptural-vase',
    name: 'Hollow Ribbed Vessel',
    description: 'Thick-walled vessel demonstrating outer contours & inner holes',
  },
  {
    id: 'abstract-figure',
    name: 'Abstract Organic Bust',
    description: 'Smooth double-lobed biomorphic sculpture ideal for plywood layers',
  },
  {
    id: 'tori-gate',
    name: 'Torii Gate',
    description: 'Traditional Japanese Shinto gate with dual columns and curved lintel',
  },
];

let cachedToriGateGeometry: THREE.BufferGeometry | null = null;

export async function loadToriGateGeometry(): Promise<THREE.BufferGeometry> {
  if (cachedToriGateGeometry) {
    return cachedToriGateGeometry.clone();
  }
  const response = await fetch(toriGateStlUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch tori_gate.stl: ${response.statusText}`);
  }
  const buffer = await response.arrayBuffer();
  const loader = new STLLoader();
  const geom = loader.parse(buffer);
  // Rotate from Z-up STL space into Three.js Y-up space to match built-in sample models
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  cachedToriGateGeometry = geom;
  return geom.clone();
}

export function createSampleGeometry(id: SampleModelId): THREE.BufferGeometry {
  switch (id) {
    case 'torus-knot': {
      const geom = new THREE.TorusKnotGeometry(36, 12.5, 140, 28, 2, 3);
      geom.rotateX(Math.PI / 2);
      geom.computeVertexNormals();
      return geom;
    }

    case 'twisted-tower': {
      // Start with a high-segment box or cylinder and twist its vertices along Y
      const geom = new THREE.BoxGeometry(55, 140, 55, 16, 48, 16);
      const pos = geom.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const normY = (v.y + 70) / 140; // 0 to 1
        const angle = normY * Math.PI * 1.15;
        const scale = 1.0 - 0.32 * Math.sin(normY * Math.PI * 0.85) + 0.12 * Math.cos(normY * Math.PI * 3);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const nx = (v.x * cosA - v.z * sinA) * scale;
        const nz = (v.x * sinA + v.z * cosA) * scale;
        pos.setXYZ(i, nx, v.y, nz);
      }
      geom.computeVertexNormals();
      return geom;
    }

    case 'sculptural-vase': {
      // Closed thick-walled lathe geometry (outer wall + inner cavity)
      const points: THREE.Vector2[] = [];
      const steps = 40;
      const height = 130;
      const wallThickness = 11;

      // Outer profile (bottom to top)
      points.push(new THREE.Vector2(0.001, 0));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = t * height;
        const r =
          32 +
          16 * Math.sin(t * Math.PI * 1.35) -
          10 * Math.cos(t * Math.PI * 2.5);
        points.push(new THREE.Vector2(r, y));
      }

      // Inner profile (top down to base floor)
      const floorThickness = 14;
      for (let i = steps; i >= 4; i--) {
        const t = i / steps;
        const y = t * height;
        const rOuter =
          32 +
          16 * Math.sin(t * Math.PI * 1.35) -
          10 * Math.cos(t * Math.PI * 2.5);
        const rInner = Math.max(8, rOuter - wallThickness);
        points.push(new THREE.Vector2(rInner, y));
      }
      points.push(new THREE.Vector2(0.001, floorThickness));

      const geom = new THREE.LatheGeometry(points, 48);
      // Add subtle organic wave around circumference
      const pos = geom.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const theta = Math.atan2(v.z, v.x);
        const rad = Math.hypot(v.x, v.z);
        if (rad > 1) {
          const wave = 1 + 0.08 * Math.sin(theta * 5 + (v.y / height) * Math.PI * 2);
          pos.setXYZ(i, v.x * wave, v.y, v.z * wave);
        }
      }
      geom.computeVertexNormals();
      return geom;
    }

    case 'abstract-figure':
    default: {
      // Biomorphic sculpture modified from an icosahedron/sphere
      const geom = new THREE.IcosahedronGeometry(55, 5);
      const pos = geom.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const ny = v.y / 55;
        const theta = Math.atan2(v.z, v.x);
        // Stretch vertically and sculpt waist/shoulders/head
        const yStretched = v.y * 1.5;
        const pinch =
          0.85 +
          0.35 * Math.cos(ny * Math.PI * 1.7) +
          0.18 * Math.sin(theta * 2 + ny * 3);
        const asym = 1 + 0.12 * Math.sin(ny * 4) * Math.cos(theta);
        pos.setXYZ(i, v.x * pinch * asym, yStretched, v.z * pinch * 0.85);
      }
      geom.computeVertexNormals();
      return geom;
    }
  }
}
