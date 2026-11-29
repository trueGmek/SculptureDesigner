import * as THREE from 'three';
import {
  Contour2D,
  ModelTransform,
  Point2D,
  SliceIsland,
  SliceLayer,
  SlicingAxis,
} from '../types/sculpture';

/**
 * Prepares a normalized clone of the input geometry transformed into the slicing coordinate space
 * where the slicing axis is always Z (so each slice is an XY plane at height Z).
 */
export function prepareGeometryForSlicing(
  sourceGeometry: THREE.BufferGeometry,
  transform: ModelTransform
): {
  geometry: THREE.BufferGeometry;
  minZ: number;
  maxZ: number;
  boundingSize: THREE.Vector3;
} {
  const geom = sourceGeometry.clone();

  // Apply user rotations
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(transform.rotateXDeg),
    THREE.MathUtils.degToRad(transform.rotateYDeg),
    THREE.MathUtils.degToRad(transform.rotateZDeg),
    'XYZ'
  );
  const rotMatrix = new THREE.Matrix4().makeRotationFromEuler(euler);
  geom.applyMatrix4(rotMatrix);

  // Rotate coordinate space so chosen slicingAxis becomes Z
  if (transform.slicingAxis === 'Y') {
    // Default Three.js up is Y -> rotate X by -90 deg so Y becomes +Z
    geom.rotateX(-Math.PI / 2);
  } else if (transform.slicingAxis === 'X') {
    // Rotate Y by -90 deg so X becomes +Z
    geom.rotateY(-Math.PI / 2);
  }

  geom.computeBoundingBox();
  const box = geom.boundingBox!;
  const center = new THREE.Vector3();
  box.getCenter(center);

  // Center X and Y at 0, and put bottom Z at 0
  geom.translate(-center.x, -center.y, -box.min.z);
  geom.computeBoundingBox();

  const currentHeight = Math.max(0.001, geom.boundingBox!.max.z - geom.boundingBox!.min.z);
  const scaleFactor = transform.targetHeightMm / currentHeight;
  geom.scale(scaleFactor, scaleFactor, scaleFactor);
  geom.computeBoundingBox();

  const finalBox = geom.boundingBox!;
  const boundingSize = new THREE.Vector3();
  finalBox.getSize(boundingSize);

  return {
    geometry: geom,
    minZ: finalBox.min.z,
    maxZ: finalBox.max.z,
    boundingSize,
  };
}

/**
 * Computes signed area of a 2D polygon (+ for Counter-Clockwise, - for Clockwise)
 */
function computeSignedArea(pts: Point2D[]): number {
  let area = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  return area * 0.5;
}

/**
 * Ray-casting point-in-polygon check
 */
function isPointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Simplifies collinear / near-duplicate points along a closed contour
 */
function cleanContourPoints(points: Point2D[], minDistance = 0.15): Point2D[] {
  if (points.length < 3) return points;
  const filtered: Point2D[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = filtered[filtered.length - 1];
    const curr = points[i];
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= minDistance) {
      filtered.push(curr);
    }
  }
  if (
    filtered.length > 2 &&
    Math.hypot(
      filtered[0].x - filtered[filtered.length - 1].x,
      filtered[0].y - filtered[filtered.length - 1].y
    ) < minDistance
  ) {
    filtered.pop();
  }
  return filtered;
}

/**
 * Stitches unordered 2D line segments into closed loops
 */
function stitchSegmentsIntoContours(
  segments: Array<[Point2D, Point2D]>,
  tolerance = 0.08
): Contour2D[] {
  if (segments.length === 0) return [];

  const used = new Uint8Array(segments.length);
  const contours: Contour2D[] = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;

    const chain: Point2D[] = [segments[i][0], segments[i][1]];

    let extended = true;
    while (extended) {
      extended = false;
      const tail = chain[chain.length - 1];
      const head = chain[0];

      // Check if already closed
      if (
        chain.length >= 4 &&
        Math.hypot(tail.x - head.x, tail.y - head.y) <= tolerance
      ) {
        chain.pop();
        break;
      }

      let bestIdx = -1;
      let bestEnd = 0; // 0 = match seg[0], 1 = match seg[1], 2 = match head with seg[1], 3 = match head with seg[0]
      let bestDist = tolerance;

      for (let j = 0; j < segments.length; j++) {
        if (used[j]) continue;
        const [p0, p1] = segments[j];

        const dTail0 = Math.hypot(tail.x - p0.x, tail.y - p0.y);
        if (dTail0 <= bestDist) {
          bestDist = dTail0;
          bestIdx = j;
          bestEnd = 0;
        }

        const dTail1 = Math.hypot(tail.x - p1.x, tail.y - p1.y);
        if (dTail1 <= bestDist) {
          bestDist = dTail1;
          bestIdx = j;
          bestEnd = 1;
        }

        const dHead1 = Math.hypot(head.x - p1.x, head.y - p1.y);
        if (dHead1 <= bestDist) {
          bestDist = dHead1;
          bestIdx = j;
          bestEnd = 2;
        }

        const dHead0 = Math.hypot(head.x - p0.x, head.y - p0.y);
        if (dHead0 <= bestDist) {
          bestDist = dHead0;
          bestIdx = j;
          bestEnd = 3;
        }
      }

      if (bestIdx !== -1) {
        used[bestIdx] = 1;
        const [p0, p1] = segments[bestIdx];
        if (bestEnd === 0) {
          chain.push(p1);
        } else if (bestEnd === 1) {
          chain.push(p0);
        } else if (bestEnd === 2) {
          chain.unshift(p0);
        } else {
          chain.unshift(p1);
        }
        extended = true;
      }
    }

    // Fallback broader search if loop is nearly closed
    const cleaned = cleanContourPoints(chain, 0.12);
    if (cleaned.length >= 3) {
      const signedArea = computeSignedArea(cleaned);
      if (Math.abs(signedArea) > 1.0) {
        let minX = Infinity,
          maxX = -Infinity,
          minY = Infinity,
          maxY = -Infinity;
        for (const p of cleaned) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
        contours.push({
          points: cleaned,
          area: signedArea,
          isHole: false,
          bounds: { minX, maxX, minY, maxY },
        });
      }
    }
  }

  return contours;
}

/**
 * Organizes closed contours into outer islands and inner holes using even-odd containment depth
 */
function organizeContoursIntoIslands(contours: Contour2D[]): SliceIsland[] {
  if (contours.length === 0) return [];

  // Sort by absolute area descending so larger polygons come first
  const sorted = [...contours].sort(
    (a, b) => Math.abs(b.area) - Math.abs(a.area)
  );

  const parents: number[] = new Array(sorted.length).fill(-1);
  const depths: number[] = new Array(sorted.length).fill(0);

  for (let i = 0; i < sorted.length; i++) {
    const samplePt = sorted[i].points[0];
    for (let j = i - 1; j >= 0; j--) {
      // Quick AABB check
      const bInner = sorted[i].bounds;
      const bOuter = sorted[j].bounds;
      if (
        bInner.minX >= bOuter.minX &&
        bInner.maxX <= bOuter.maxX &&
        bInner.minY >= bOuter.minY &&
        bInner.maxY <= bOuter.maxY
      ) {
        if (isPointInPolygon(samplePt, sorted[j].points)) {
          parents[i] = j;
          depths[i] = depths[j] + 1;
          break;
        }
      }
    }
  }

  const islandMap = new Map<number, SliceIsland>();

  // First pass: even depths are outer boundaries
  for (let i = 0; i < sorted.length; i++) {
    if (depths[i] % 2 === 0) {
      const c = sorted[i];
      // Ensure outer contour has positive CCW area for Three.js Shape
      const pts = c.area < 0 ? [...c.points].reverse() : c.points;
      const absArea = Math.abs(c.area);

      let cx = 0,
        cy = 0;
      for (const p of pts) {
        cx += p.x;
        cy += p.y;
      }
      cx /= pts.length;
      cy /= pts.length;

      islandMap.set(i, {
        outer: { ...c, points: pts, area: absArea, isHole: false },
        holes: [],
        centroid: { x: cx, y: cy },
      });
    }
  }

  // Second pass: odd depths are holes belonging to their parent outer contour
  for (let i = 0; i < sorted.length; i++) {
    if (depths[i] % 2 === 1) {
      const parentIdx = parents[i];
      const island = islandMap.get(parentIdx);
      if (island) {
        const c = sorted[i];
        // Ensure hole has negative CW area for Three.js Path
        const pts = c.area > 0 ? [...c.points].reverse() : c.points;
        island.holes.push({
          ...c,
          points: pts,
          area: -Math.abs(c.area),
          isHole: true,
        });
      }
    }
  }

  return Array.from(islandMap.values());
}

/**
 * Intersects a triangle with a horizontal plane at height zPlane.
 * Slightly perturbs vertex Z coordinates if they lie exactly on zPlane to prevent degenerate cases.
 */
function intersectTriangleWithZPlane(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  zPlane: number
): [Point2D, Point2D] | null {
  const eps = 1e-6;
  const daz = Math.abs(az - zPlane) < eps ? az - zPlane + eps : az - zPlane;
  const dbz = Math.abs(bz - zPlane) < eps ? bz - zPlane + eps : bz - zPlane;
  const dcz = Math.abs(cz - zPlane) < eps ? cz - zPlane + eps : cz - zPlane;

  if (
    (daz > 0 && dbz > 0 && dcz > 0) ||
    (daz < 0 && dbz < 0 && dcz < 0)
  ) {
    return null;
  }

  const pts: Point2D[] = [];

  if ((daz > 0 && dbz < 0) || (daz < 0 && dbz > 0)) {
    const t = daz / (daz - dbz);
    pts.push({ x: ax + t * (bx - ax), y: ay + t * (by - ay) });
  }
  if ((dbz > 0 && dcz < 0) || (dbz < 0 && dcz > 0)) {
    const t = dbz / (dbz - dcz);
    pts.push({ x: bx + t * (cx - bx), y: by + t * (cy - by) });
  }
  if ((dcz > 0 && daz < 0) || (dcz < 0 && daz > 0)) {
    const t = dcz / (dcz - daz);
    pts.push({ x: cx + t * (ax - cx), y: cy + t * (ay - cy) });
  }

  if (pts.length === 2) {
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (dist > 1e-5) {
      return [pts[0], pts[1]];
    }
  }
  return null;
}

/**
 * Slices a 3D BufferGeometry into stacked 2D layers of thickness `layerThicknessMm`.
 */
export function sliceGeometry(
  sourceGeometry: THREE.BufferGeometry,
  transform: ModelTransform,
  layerThicknessMm: number
): {
  layers: SliceLayer[];
  preparedGeometry: THREE.BufferGeometry;
  boundingSize: THREE.Vector3;
} {
  const { geometry, minZ, maxZ, boundingSize } = prepareGeometryForSlicing(
    sourceGeometry,
    transform
  );

  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const posAttr = nonIndexed.attributes.position;
  const triCount = Math.floor(posAttr.count / 3);

  const totalHeight = maxZ - minZ;
  const safeThickness = Math.max(0.5, layerThicknessMm);
  const startZ = minZ + safeThickness * transform.sliceOffsetRatio;

  const layers: SliceLayer[] = [];
  let layerIndex = 1;

  for (let z = startZ; z < maxZ - 0.05; z += safeThickness) {
    const segments: Array<[Point2D, Point2D]> = [];

    for (let t = 0; t < triCount; t++) {
      const i0 = t * 3;
      const i1 = i0 + 1;
      const i2 = i0 + 2;

      const az = posAttr.getZ(i0);
      const bz = posAttr.getZ(i1);
      const cz = posAttr.getZ(i2);

      // Fast reject before reading X,Y
      if ((az > z && bz > z && cz > z) || (az < z && bz < z && cz < z)) {
        continue;
      }

      const seg = intersectTriangleWithZPlane(
        posAttr.getX(i0),
        posAttr.getY(i0),
        az,
        posAttr.getX(i1),
        posAttr.getY(i1),
        bz,
        posAttr.getX(i2),
        posAttr.getY(i2),
        cz,
        z
      );

      if (seg) {
        segments.push(seg);
      }
    }

    if (segments.length === 0) continue;

    const contours = stitchSegmentsIntoContours(segments);
    const islands = organizeContoursIntoIslands(contours);

    if (islands.length === 0 && segments.length === 0) continue;

    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    let totalAreaMm2 = 0;

    if (islands.length > 0) {
      for (const isl of islands) {
        if (isl.outer.bounds.minX < minX) minX = isl.outer.bounds.minX;
        if (isl.outer.bounds.maxX > maxX) maxX = isl.outer.bounds.maxX;
        if (isl.outer.bounds.minY < minY) minY = isl.outer.bounds.minY;
        if (isl.outer.bounds.maxY > maxY) maxY = isl.outer.bounds.maxY;

        let islArea = Math.abs(isl.outer.area);
        for (const h of isl.holes) {
          islArea -= Math.abs(h.area);
        }
        totalAreaMm2 += Math.max(0, islArea);
      }
    } else {
      for (const [p0, p1] of segments) {
        minX = Math.min(minX, p0.x, p1.x);
        maxX = Math.max(maxX, p0.x, p1.x);
        minY = Math.min(minY, p0.y, p1.y);
        maxY = Math.max(maxY, p0.y, p1.y);
      }
    }

    layers.push({
      index: layerIndex++,
      zHeight: z,
      thickness: safeThickness,
      islands,
      rawSegments: segments,
      bounds: {
        minX,
        maxX,
        minY,
        maxY,
        width: Math.max(0, maxX - minX),
        height: Math.max(0, maxY - minY),
      },
      totalAreaMm2,
    });
  }

  return {
    layers,
    preparedGeometry: geometry,
    boundingSize,
  };
}
