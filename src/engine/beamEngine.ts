import {
  BeamCutProfile2D,
  BeamSystemConfig,
  ConnectorBeam,
  Contour2D,
  Point2D,
  SliceIsland,
  SliceLayer,
} from '../types/sculpture';

/**
 * Ray-casting point-in-polygon check
 */
export function isPointInPolygon(pt: Point2D, polygon: Point2D[]): boolean {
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
 * Shortest distance from a point to a closed 2D polygon boundary
 */
function distanceToPolygonBoundary(pt: Point2D, polygon: Point2D[]): number {
  let minDistSq = Infinity;
  const n = polygon.length;
  for (let i = 0; i < n; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-10) {
      t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
    }
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    const dSq = (pt.x - projX) ** 2 + (pt.y - projY) ** 2;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  return Math.sqrt(minDistSq);
}

/**
 * Checks if a point is inside the solid material of an island (inside outer contour and outside all non-beam holes)
 */
function isPointInSolidIsland(
  pt: Point2D,
  island: SliceIsland,
  minMarginMm: number
): boolean {
  const b = island.outer.bounds;
  if (
    pt.x < b.minX + minMarginMm ||
    pt.x > b.maxX - minMarginMm ||
    pt.y < b.minY + minMarginMm ||
    pt.y > b.maxY - minMarginMm
  ) {
    return false;
  }

  if (!isPointInPolygon(pt, island.outer.points)) {
    return false;
  }

  for (const hole of island.holes) {
    if (hole.isBeamSlot) continue;
    if (isPointInPolygon(pt, hole.points)) {
      return false;
    }
    if (minMarginMm > 0 && distanceToPolygonBoundary(pt, hole.points) < minMarginMm) {
      return false;
    }
  }

  if (minMarginMm > 0 && distanceToPolygonBoundary(pt, island.outer.points) < minMarginMm) {
    return false;
  }

  return true;
}

/**
 * Checks whether a rectangular beam slot centered at (cx, cy) with dimensions (slotW x slotH)
 * fits completely inside the solid material of a given island.
 */
export function doesBeamSlotFitIsland(
  cx: number,
  cy: number,
  slotW: number,
  slotH: number,
  island: SliceIsland,
  minWallMarginMm: number
): boolean {
  const hw = slotW / 2;
  const hh = slotH / 2;

  // Test center, 4 corners, and 4 edge midpoints
  const testPoints: Point2D[] = [
    { x: cx, y: cy },
    { x: cx - hw, y: cy - hh },
    { x: cx + hw, y: cy - hh },
    { x: cx + hw, y: cy + hh },
    { x: cx - hw, y: cy + hh },
    { x: cx, y: cy - hh },
    { x: cx, y: cy + hh },
    { x: cx - hw, y: cy },
    { x: cx + hw, y: cy },
  ];

  for (const pt of testPoints) {
    if (!isPointInSolidIsland(pt, island, minWallMarginMm)) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the island index in `layer` that can hold the beam slot, or -1 if none fits.
 */
export function findIslandForBeam(
  layer: SliceLayer,
  beam: ConnectorBeam,
  layerThicknessMm: number,
  config: BeamSystemConfig
): number {
  const w = beam.widthMm + config.clearanceMm;
  const t = layerThicknessMm + config.clearanceMm;
  const slotW = beam.angleDeg === 0 ? w : t;
  const slotH = beam.angleDeg === 0 ? t : w;

  for (let i = 0; i < layer.islands.length; i++) {
    if (
      doesBeamSlotFitIsland(
        beam.x,
        beam.y,
        slotW,
        slotH,
        layer.islands[i],
        config.minWallMarginMm
      )
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Automatically finds 1 to 3 optimal connector beams that connect the sculpture layers.
 */
export function autoGenerateBeams(
  layers: SliceLayer[],
  layerThicknessMm: number,
  config: BeamSystemConfig
): ConnectorBeam[] {
  if (layers.length < 2) return [];

  // Strip any existing beam slots first
  const cleanLayers: SliceLayer[] = layers.map((l) => ({
    ...l,
    islands: l.islands.map((isl) => ({
      ...isl,
      holes: isl.holes.filter((h) => !h.isBeamSlot),
    })),
  }));

  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;

  for (const l of cleanLayers) {
    if (l.bounds.minX < minX) minX = l.bounds.minX;
    if (l.bounds.maxX > maxX) maxX = l.bounds.maxX;
    if (l.bounds.minY < minY) minY = l.bounds.minY;
    if (l.bounds.maxY > maxY) maxY = l.bounds.maxY;
  }

  // Generate candidate (x, y, angleDeg) positions from grid + island centroids
  const candidates: Array<{ x: number; y: number; angleDeg: 0 | 90 }> = [];
  const gridSteps = 9;
  for (let gx = 1; gx < gridSteps; gx++) {
    for (let gy = 1; gy < gridSteps; gy++) {
      const x = Math.round(minX + ((maxX - minX) * gx) / gridSteps);
      const y = Math.round(minY + ((maxY - minY) * gy) / gridSteps);
      candidates.push({ x, y, angleDeg: 0 });
      candidates.push({ x, y, angleDeg: 90 });
    }
  }

  // Also add exact (0,0) and sample island centroids
  candidates.unshift({ x: 0, y: 0, angleDeg: 0 }, { x: 0, y: 0, angleDeg: 90 });
  const stepLayer = Math.max(1, Math.floor(cleanLayers.length / 6));
  for (let i = 0; i < cleanLayers.length; i += stepLayer) {
    for (const isl of cleanLayers[i].islands) {
      const cx = Math.round(isl.centroid.x);
      const cy = Math.round(isl.centroid.y);
      candidates.push({ x: cx, y: cy, angleDeg: 0 });
      candidates.push({ x: cx, y: cy, angleDeg: 90 });
    }
  }

  const anchoredLayerIsland = new Set<string>(); // "layerIndex:islandIdx"
  const generatedBeams: ConnectorBeam[] = [];
  const beamIds = ['A', 'B', 'C', 'D'];

  // The beam MUST connect all the way down to Layer 1 (and up to Layer N) so that the bottom/top layers
  // are physically anchored onto the beam too! It sits flush inside Layer 1's slot without protruding below Z=0.
  const minAllowedStartLayer = 1;
  const maxAllowedEndLayer = cleanLayers.length;

  for (let bIdx = 0; bIdx < 3; bIdx++) {
    let bestScore = -1;
    let bestBeam: ConnectorBeam | null = null;
    let bestCoveredKeys: string[] = [];

    for (const cand of candidates) {
      // Avoid placing a beam too close to an already selected beam
      const tooClose = generatedBeams.some(
        (eb) => Math.hypot(eb.x - cand.x, eb.y - cand.y) < config.beamWidthMm * 1.4
      );
      if (tooClose) continue;

      const dummyBeam: ConnectorBeam = {
        id: beamIds[bIdx],
        x: cand.x,
        y: cand.y,
        angleDeg: cand.angleDeg,
        widthMm: config.beamWidthMm,
        startLayer: minAllowedStartLayer,
        endLayer: maxAllowedEndLayer,
        validLayers: [],
      };

      // Find longest contiguous run of layers where this beam fits (excluding solid floor Layer 1 & top cap)
      let curStart = -1;
      let curRun: Array<{ layerIndex: number; islandIdx: number }> = [];
      let longestRun: Array<{ layerIndex: number; islandIdx: number }> = [];

      for (const layer of cleanLayers) {
        if (
          layer.index < minAllowedStartLayer ||
          layer.index > maxAllowedEndLayer
        ) {
          continue;
        }
        const islIdx = findIslandForBeam(
          layer,
          dummyBeam,
          layerThicknessMm,
          config
        );
        if (islIdx !== -1) {
          if (curStart === -1) curStart = layer.index;
          curRun.push({ layerIndex: layer.index, islandIdx: islIdx });
          if (curRun.length > longestRun.length) {
            longestRun = [...curRun];
          }
        } else {
          curStart = -1;
          curRun = [];
        }
      }

      if (longestRun.length < 3) continue;

      // Score by how many *unanchored* layer-islands this contiguous run connects
      let newlyAnchored = 0;
      const coveredKeys: string[] = [];
      for (const item of longestRun) {
        const key = `${item.layerIndex}:${item.islandIdx}`;
        coveredKeys.push(key);
        if (!anchoredLayerIsland.has(key)) {
          newlyAnchored++;
        }
      }

      // Bonus for centrality & run length
      const distPenalty = Math.hypot(cand.x, cand.y) * 0.02;
      const score = newlyAnchored * 10 + longestRun.length * 2 - distPenalty;

      if (newlyAnchored >= 3 && score > bestScore) {
        bestScore = score;
        bestCoveredKeys = coveredKeys;
        bestBeam = {
          id: beamIds[bIdx],
          x: cand.x,
          y: cand.y,
          angleDeg: cand.angleDeg,
          widthMm: config.beamWidthMm,
          startLayer: longestRun[0].layerIndex,
          endLayer: longestRun[longestRun.length - 1].layerIndex,
          validLayers: longestRun.map((r) => r.layerIndex),
        };
      }
    }

    if (bestBeam) {
      generatedBeams.push(bestBeam);
      for (const k of bestCoveredKeys) {
        anchoredLayerIsland.add(k);
      }
      // If we already anchored > 85% of layers with 1 beam (e.g. Twisted Tower), 1 or 2 beams is enough
      if (
        generatedBeams.length === 1 &&
        bestBeam.validLayers.length >= cleanLayers.length * 0.85
      ) {
        break;
      }
    } else {
      break;
    }
  }

  // Fallback if no beam met strict margin: place a single central beam A with relaxed margin
  if (generatedBeams.length === 0 && cleanLayers.length > 0) {
    const midLayer = cleanLayers[Math.floor(cleanLayers.length / 2)];
    const c = midLayer.islands[0]?.centroid || { x: 0, y: 0 };
    generatedBeams.push({
      id: 'A',
      x: Math.round(c.x),
      y: Math.round(c.y),
      angleDeg: 0,
      widthMm: config.beamWidthMm,
      startLayer: minAllowedStartLayer,
      endLayer: maxAllowedEndLayer,
      validLayers: cleanLayers
        .filter(
          (l) =>
            l.index >= minAllowedStartLayer && l.index <= maxAllowedEndLayer
        )
        .map((l) => l.index),
    });
  }

  return generatedBeams;
}

/**
 * Injects rectangular beam slot cutouts into every layer spanned by enabled ConnectorBeams,
 * and updates each beam's `validLayers` array.
 */
export function applyBeamsToLayers(
  layers: SliceLayer[],
  beams: ConnectorBeam[],
  layerThicknessMm: number,
  config: BeamSystemConfig
): {
  updatedLayers: SliceLayer[];
  updatedBeams: ConnectorBeam[];
} {
  // First strip any prior beam slots
  const cleanLayers: SliceLayer[] = layers.map((layer) => ({
    ...layer,
    islands: layer.islands.map((isl) => ({
      ...isl,
      holes: isl.holes.filter((h) => !h.isBeamSlot),
    })),
  }));

  if (!config.enabled || beams.length === 0) {
    return {
      updatedLayers: cleanLayers,
      updatedBeams: beams.map((b) => ({ ...b, validLayers: [] })),
    };
  }

  const updatedBeams: ConnectorBeam[] = beams.map((b) => ({
    ...b,
    validLayers: [],
  }));

  for (const layer of cleanLayers) {
    for (const beam of updatedBeams) {
      if (layer.index < beam.startLayer || layer.index > beam.endLayer) {
        continue;
      }

      // First layer of the beam receives a slightly wider slot (W + 4.4mm) to recess the T-stopper head flush inside the layer!
      const tHeadShoulderExtra = layer.index === beam.startLayer ? 4.4 : 0;
      const w = beam.widthMm + tHeadShoulderExtra + config.clearanceMm;
      const t = layerThicknessMm + config.clearanceMm;
      const slotW = beam.angleDeg === 0 ? w : t;
      const slotH = beam.angleDeg === 0 ? t : w;

      const hw = slotW / 2;
      const hh = slotH / 2;

      // Find which island contains the beam center (or fits the slot)
      let targetIslandIdx = findIslandForBeam(
        layer,
        beam,
        layerThicknessMm,
        config
      );

      // If the user manually dragged the beam slightly closer to the edge than minWallMargin,
      // still cut the slot if the center is inside the island polygon
      if (targetIslandIdx === -1) {
        for (let i = 0; i < layer.islands.length; i++) {
          if (
            isPointInPolygon(
              { x: beam.x, y: beam.y },
              layer.islands[i].outer.points
            )
          ) {
            targetIslandIdx = i;
            break;
          }
        }
      }

      if (targetIslandIdx !== -1) {
        beam.validLayers.push(layer.index);

        // Clockwise (CW) rectangle for Three.js hole subtraction
        const rectPoints: Point2D[] = [
          { x: beam.x - hw, y: beam.y - hh },
          { x: beam.x - hw, y: beam.y + hh },
          { x: beam.x + hw, y: beam.y + hh },
          { x: beam.x + hw, y: beam.y - hh },
        ];

        const slotHole: Contour2D = {
          points: rectPoints,
          area: -(slotW * slotH),
          isHole: true,
          isBeamSlot: true,
          beamId: beam.id,
          bounds: {
            minX: beam.x - hw,
            maxX: beam.x + hw,
            minY: beam.y - hh,
            maxY: beam.y + hh,
          },
        };

        layer.islands[targetIslandIdx].holes.push(slotHole);
      }
    }
  }

  return {
    updatedLayers: cleanLayers,
    updatedBeams,
  };
}

/**
 * Generates the 2D laser-cut profile for each ConnectorBeam (Cartonic-style T-stopper head + shaft + split-fork friction lock tail)
 * so the beams can be cut on the exact same device from the same sheet material!
 */
export function generateBeamCutProfiles(
  beams: ConnectorBeam[],
  layerThicknessMm: number,
  config: BeamSystemConfig
): BeamCutProfile2D[] {
  if (!config.enabled) return [];

  return beams.map((beam) => {
    const spanCount = Math.max(2, beam.endLayer - beam.startLayer + 1);
    const totalLen = spanCount * layerThicknessMm;
    const W = beam.widthMm;
    const hW = W / 2;

    // T-stopper shoulder sits entirely inside the first spanned layer (beam.startLayer),
    // so it NEVER protrudes below startLayer!
    const headLen = layerThicknessMm;
    const shoulder = 2.2; // protrudes 2.2mm on top & bottom inside startLayer's counterbore slot

    // Split-fork friction lock tail sits inside the top 2 spanned layers (so it doesn't poke out the top either!)
    const tailLen = Math.min(
      totalLen - headLen - layerThicknessMm * 0.5,
      Math.max(layerThicknessMm * 1.5, Math.min(14, layerThicknessMm * 2.5))
    );
    const shaftLen = Math.max(layerThicknessMm * 0.5, totalLen - headLen - tailLen);
    const barbBump = 0.45; // 0.45mm friction retention barb
    const forkSlotHalfW = Math.min(1.0, W * 0.14);
    const forkDepth = tailLen * 0.82;

    const x0 = 0;
    const x1 = headLen; // End of recessed T-head, start of main shaft
    const x2 = headLen + shaftLen; // End of main shaft, start of locking fork tail
    const xBarbPeak = x2 + tailLen * 0.45;
    const x3 = x2 + tailLen; // Exact top of beam.endLayer (totalLen)
    const xForkStart = x3 - forkDepth;

    // Trace closed CCW polygon starting from bottom-left of T-head
    const pts: Point2D[] = [
      // Bottom of T-stopper head
      { x: x0, y: -(hW + shoulder) },
      { x: x1, y: -(hW + shoulder) },
      // Step up to bottom of main shaft
      { x: x1, y: -hW },
      { x: x2, y: -hW },
      // Bottom friction barb on locking tail
      { x: xBarbPeak, y: -(hW + barbBump) },
      { x: x3, y: -(hW * 0.88) },
      // Bottom prong tip into central tuning-fork V-slot
      { x: x3, y: -forkSlotHalfW },
      { x: xForkStart, y: -forkSlotHalfW * 0.6 },
      { x: xForkStart, y: forkSlotHalfW * 0.6 },
      { x: x3, y: forkSlotHalfW },
      // Top prong tip & top friction barb
      { x: x3, y: hW * 0.88 },
      { x: xBarbPeak, y: hW + barbBump },
      { x: x2, y: hW },
      // Top of main shaft back to T-stopper head
      { x: x1, y: hW },
      { x: x1, y: hW + shoulder },
      { x: x0, y: hW + shoulder },
    ];

    const totalHeight = W + shoulder * 2;

    return {
      beamId: beam.id,
      label: `BEAM ${beam.id} (L${beam.startLayer}-${beam.endLayer} • ${totalLen.toFixed(0)}mm)`,
      totalLengthMm: totalLen,
      shaftLengthMm: shaftLen,
      widthMm: W,
      thicknessMm: layerThicknessMm,
      startLayer: beam.startLayer,
      endLayer: beam.endLayer,
      layerCount: spanCount,
      outlinePoints: pts,
      bounds: {
        width: totalLen,
        height: totalHeight,
      },
    };
  });
}
