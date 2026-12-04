import {
  BeamCutProfile2D,
  ExportSheetConfig,
  ExportSheetPreset,
  PackedPartItem,
  PartPlacementOverride,
  Point2D,
  SliceLayer,
} from '../../types/sculpture';

export const SHEET_SIZE_PRESETS: ExportSheetPreset[] = [
  {
    id: '600x400',
    name: 'Standard CO2 Laser Bed (600 × 400 mm)',
    widthMm: 600,
    heightMm: 400,
  },
  {
    id: '900x600',
    name: 'Shop Laser Bed (900 × 600 mm)',
    widthMm: 900,
    heightMm: 600,
  },
  {
    id: '1220x610',
    name: 'Half Sheet 4×2 ft (1220 × 610 mm)',
    widthMm: 1220,
    heightMm: 610,
  },
  {
    id: '400x400',
    name: 'Desktop Diode Laser (400 × 400 mm)',
    widthMm: 400,
    heightMm: 400,
  },
  {
    id: '300x200',
    name: 'Compact K40 Laser (300 × 200 mm)',
    widthMm: 300,
    heightMm: 200,
  },
];

interface RawExtractPart {
  partId: string;
  kind: 'island' | 'beam';
  label: string;
  shortLabel: string;
  layerIndex?: number;
  islandIndex?: number;
  beamId?: string;
  unrotatedWidthMm: number;
  unrotatedHeightMm: number;
  areaMm2: number;
  outerPoints: Point2D[];
  holes: Array<{
    points: Point2D[];
    isBeamSlot?: boolean;
    beamId?: string;
  }>;
  ghostPaths: Point2D[][];
  labelPos: Point2D;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Transforms a point from a part's unrotated local space `[0..unrotatedW] x [0..unrotatedH]`
 * to its sheet position `(part.x, part.y)`, applying a 90° clockwise rotation if `part.rotated90` is true.
 */
export function partPointToSheetPoint(p: Point2D, part: PackedPartItem): Point2D {
  if (!part.rotated90) {
    return {
      x: part.x + p.x,
      y: part.y + p.y,
    };
  }
  // When rotated 90 deg CW:
  // Original unrotated height becomes effective widthMm.
  // (x_orig, y_orig) -> (unrotatedH - y_orig, x_orig) = (part.widthMm - p.y, p.x)
  return {
    x: part.x + (part.widthMm - p.y),
    y: part.y + p.x,
  };
}

/**
 * Extracts all cuttable slice islands and connector beams in a top-down 2D coordinate system
 * shifted so each part's local bounding box starts at (0, 0).
 */
function extractCutParts(
  layers: SliceLayer[],
  beams: BeamCutProfile2D[],
  config: ExportSheetConfig
): RawExtractPart[] {
  const parts: RawExtractPart[] = [];

  // 1. Slice Islands
  for (let lIdx = 0; lIdx < layers.length; lIdx++) {
    const layer = layers[lIdx];
    const nextLayer =
      config.includeAlignmentGhost && lIdx + 1 < layers.length
        ? layers[lIdx + 1]
        : null;

    for (let iIdx = 0; iIdx < layer.islands.length; iIdx++) {
      const isl = layer.islands[iIdx];
      const partId = `layer-${layer.index}-isl-${iIdx}`;
      const shortLabel =
        layer.islands.length > 1
          ? `${layer.index}.${iIdx + 1}`
          : `${layer.index}`;

      // Convert island outer points to top-down screen coords (x = p.x, y = -p.y)
      const topDownOuter = isl.outer.points.map((p) => ({
        x: p.x,
        y: -p.y,
      }));
      const topDownHoles = isl.holes.map((h) => ({
        points: h.points.map((p) => ({ x: p.x, y: -p.y })),
        isBeamSlot: h.isBeamSlot,
        beamId: h.beamId,
      }));

      // Optional next-layer alignment ghost contours that overlap/relate to this layer
      const rawGhostContours: Point2D[][] = [];
      if (nextLayer) {
        for (const nextIsl of nextLayer.islands) {
          rawGhostContours.push(
            nextIsl.outer.points.map((p) => ({ x: p.x, y: -p.y }))
          );
        }
      }

      // Compute tight local bounding box (based on the physical cut outer contour,
      // or outer + ghost if ghost is enabled and close)
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const p of topDownOuter) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      if (!Number.isFinite(minX)) continue;

      const w = Math.max(1, maxX - minX);
      const h = Math.max(1, maxY - minY);

      const shiftedOuter = topDownOuter.map((p) => ({
        x: p.x - minX,
        y: p.y - minY,
      }));
      const shiftedHoles = topDownHoles.map((hole) => ({
        ...hole,
        points: hole.points.map((p) => ({
          x: p.x - minX,
          y: p.y - minY,
        })),
      }));
      const shiftedGhosts = rawGhostContours.map((g) =>
        g.map((p) => ({
          x: p.x - minX,
          y: p.y - minY,
        }))
      );

      const shiftedLabelPos: Point2D = {
        x: isl.centroid.x - minX,
        y: -isl.centroid.y - minY,
      };

      parts.push({
        partId,
        kind: 'island',
        label: `Layer #${shortLabel}`,
        shortLabel,
        layerIndex: layer.index,
        islandIndex: iIdx,
        unrotatedWidthMm: w,
        unrotatedHeightMm: h,
        areaMm2: Math.abs(isl.outer.area),
        outerPoints: shiftedOuter,
        holes: shiftedHoles,
        ghostPaths: shiftedGhosts,
        labelPos: shiftedLabelPos,
      });
    }
  }

  // 2. Connector Beams (Spines)
  if (config.includeBeams) {
    for (const beam of beams) {
      const topDownPts = beam.outlinePoints.map((p) => ({
        x: p.x,
        y: -p.y,
      }));
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of topDownPts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      if (!Number.isFinite(minX)) continue;

      const w = Math.max(1, maxX - minX);
      const h = Math.max(1, maxY - minY);

      const shiftedOuter = topDownPts.map((p) => ({
        x: p.x - minX,
        y: p.y - minY,
      }));

      parts.push({
        partId: `beam-${beam.beamId}`,
        kind: 'beam',
        label: beam.label,
        shortLabel: `BEAM ${beam.beamId}`,
        beamId: beam.beamId,
        unrotatedWidthMm: w,
        unrotatedHeightMm: h,
        areaMm2: w * h * 0.75,
        outerPoints: shiftedOuter,
        holes: [],
        ghostPaths: [],
        labelPos: {
          x: w * 0.44,
          y: h * 0.5,
        },
      });
    }
  }

  return parts;
}

/**
 * Splits free rectangles inside a sheet using the Maximal Rectangles (MaxRects) method
 * when a rectangle `placed` is occupied.
 */
function splitFreeRects(freeRects: FreeRect[], placed: FreeRect): FreeRect[] {
  const next: FreeRect[] = [];

  for (const r of freeRects) {
    // Check if placed intersects r
    if (
      placed.x >= r.x + r.w ||
      placed.x + placed.w <= r.x ||
      placed.y >= r.y + r.h ||
      placed.y + placed.h <= r.y
    ) {
      next.push(r);
      continue;
    }

    // Left piece
    if (placed.x > r.x) {
      next.push({
        x: r.x,
        y: r.y,
        w: placed.x - r.x,
        h: r.h,
      });
    }
    // Right piece
    if (placed.x + placed.w < r.x + r.w) {
      next.push({
        x: placed.x + placed.w,
        y: r.y,
        w: r.x + r.w - (placed.x + placed.w),
        h: r.h,
      });
    }
    // Top piece
    if (placed.y > r.y) {
      next.push({
        x: r.x,
        y: r.y,
        w: r.w,
        h: placed.y - r.y,
      });
    }
    // Bottom piece
    if (placed.y + placed.h < r.y + r.h) {
      next.push({
        x: r.x,
        y: placed.y + placed.h,
        w: r.w,
        h: r.y + r.h - (placed.y + placed.h),
      });
    }
  }

  // Prune redundant rectangles completely contained inside another free rectangle
  const pruned: FreeRect[] = [];
  for (let i = 0; i < next.length; i++) {
    const a = next[i];
    if (a.w <= 0.5 || a.h <= 0.5) continue;
    let contained = false;
    for (let j = 0; j < next.length; j++) {
      if (i === j) continue;
      const b = next[j];
      if (
        a.x >= b.x - 1e-4 &&
        a.y >= b.y - 1e-4 &&
        a.x + a.w <= b.x + b.w + 1e-4 &&
        a.y + a.h <= b.y + b.h + 1e-4
      ) {
        if (
          Math.abs(a.x - b.x) < 1e-4 &&
          Math.abs(a.y - b.y) < 1e-4 &&
          Math.abs(a.w - b.w) < 1e-4 &&
          Math.abs(a.h - b.h) < 1e-4 &&
          i < j
        ) {
          continue;
        }
        contained = true;
        break;
      }
    }
    if (!contained) pruned.push(a);
  }

  return pruned;
}

export interface SheetPackingResult {
  packedParts: PackedPartItem[];
  sheetCount: number;
  sheetUtilizations: number[]; // 0..1 ratio per sheet
  hasOversizedParts: boolean;
}

/**
 * Packs all slice islands and connector beams into 1 or more sheets of size
 * `config.sheetWidthMm x config.sheetHeightMm` using Maximal Rectangles 2D bin packing,
 * while applying any manual user drag/rotation overrides.
 */
export function packPartsOntoSheets(
  layers: SliceLayer[],
  beams: BeamCutProfile2D[],
  config: ExportSheetConfig,
  overrides: Record<string, PartPlacementOverride> = {}
): SheetPackingResult {
  const rawParts = extractCutParts(layers, beams, config);
  if (rawParts.length === 0) {
    return {
      packedParts: [],
      sheetCount: 1,
      sheetUtilizations: [0],
      hasOversizedParts: false,
    };
  }

  const margin = Math.max(0, config.marginMm);
  const gap = Math.max(0, config.partSpacingMm);
  const usableW = Math.max(20, config.sheetWidthMm - margin * 2);
  const usableH = Math.max(20, config.sheetHeightMm - margin * 2);

  // Sort parts for optimal compaction: largest bounding box area / longest side first
  const sortedForPacking = [...rawParts].sort((a, b) => {
    const scoreA =
      Math.max(a.unrotatedWidthMm, a.unrotatedHeightMm) * 4 +
      a.unrotatedWidthMm * a.unrotatedHeightMm;
    const scoreB =
      Math.max(b.unrotatedWidthMm, b.unrotatedHeightMm) * 4 +
      b.unrotatedWidthMm * b.unrotatedHeightMm;
    return scoreB - scoreA;
  });

  // Maintain list of sheets and their free rectangles
  // Each free rectangle stores available space including one trailing `gap`
  const sheetFreeRects: FreeRect[][] = [
    [{ x: margin, y: margin, w: usableW + gap, h: usableH + gap }],
  ];

  const placementMap = new Map<string, PackedPartItem>();
  let hasOversizedParts = false;

  // First reserve space for any user manual overrides so auto-packed parts don't collide with them
  for (const part of sortedForPacking) {
    const ov = overrides[part.partId];
    if (!ov) continue;

    while (sheetFreeRects.length <= ov.sheetIndex) {
      sheetFreeRects.push([
        { x: margin, y: margin, w: usableW + gap, h: usableH + gap },
      ]);
    }

    const effW = ov.rotated90 ? part.unrotatedHeightMm : part.unrotatedWidthMm;
    const effH = ov.rotated90 ? part.unrotatedWidthMm : part.unrotatedHeightMm;
    const oversized =
      ov.x < margin - 0.5 ||
      ov.y < margin - 0.5 ||
      ov.x + effW > config.sheetWidthMm - margin + 0.5 ||
      ov.y + effH > config.sheetHeightMm - margin + 0.5;

    if (oversized) hasOversizedParts = true;

    sheetFreeRects[ov.sheetIndex] = splitFreeRects(
      sheetFreeRects[ov.sheetIndex],
      {
        x: ov.x,
        y: ov.y,
        w: effW + gap,
        h: effH + gap,
      }
    );

    placementMap.set(part.partId, {
      partId: part.partId,
      kind: part.kind,
      label: part.label,
      shortLabel: part.shortLabel,
      layerIndex: part.layerIndex,
      islandIndex: part.islandIndex,
      beamId: part.beamId,
      sheetIndex: ov.sheetIndex,
      x: ov.x,
      y: ov.y,
      widthMm: effW,
      heightMm: effH,
      rotated90: ov.rotated90,
      oversized,
      areaMm2: part.areaMm2,
      outerPoints: part.outerPoints,
      holes: part.holes,
      ghostPaths: part.ghostPaths,
      labelPos: part.labelPos,
    });
  }

  // Now pack all non-overridden parts using Maximal Rectangles (Top-Left + Best Area/Short-Side Fit)
  for (const part of sortedForPacking) {
    if (placementMap.has(part.partId)) continue;

    const w0 = part.unrotatedWidthMm;
    const h0 = part.unrotatedHeightMm;

    const fitsUnrotated = w0 <= usableW && h0 <= usableH;
    const fitsRotated =
      config.allowRotation90 && h0 <= usableW && w0 <= usableH;

    // If part is larger than the entire sheet even on a blank sheet:
    if (!fitsUnrotated && !fitsRotated) {
      hasOversizedParts = true;
      // Pick orientation that overflows the least
      const overflow0 = Math.max(0, w0 - usableW) + Math.max(0, h0 - usableH);
      const overflow90 = Math.max(0, h0 - usableW) + Math.max(0, w0 - usableH);
      const rot = config.allowRotation90 && overflow90 < overflow0;
      const effW = rot ? h0 : w0;
      const effH = rot ? w0 : h0;

      // Put oversized part on its own sheet (or sheet 0 if empty)
      let targetSheet = sheetFreeRects.length - 1;
      if (placementMap.size > 0) {
        sheetFreeRects.push([]);
        targetSheet = sheetFreeRects.length - 1;
      } else {
        sheetFreeRects[0] = [];
      }

      placementMap.set(part.partId, {
        partId: part.partId,
        kind: part.kind,
        label: part.label,
        shortLabel: part.shortLabel,
        layerIndex: part.layerIndex,
        islandIndex: part.islandIndex,
        beamId: part.beamId,
        sheetIndex: targetSheet,
        x: margin,
        y: margin,
        widthMm: effW,
        heightMm: effH,
        rotated90: rot,
        oversized: true,
        areaMm2: part.areaMm2,
        outerPoints: part.outerPoints,
        holes: part.holes,
        ghostPaths: part.ghostPaths,
        labelPos: part.labelPos,
      });
      continue;
    }

    // Try to fit into existing sheets in order (First-Fit Sheet + Top-Left/Short-Side score)
    let placedSheet = -1;
    let bestRect: FreeRect | null = null;
    let bestRotated = false;
    let bestScorePrimary = Infinity;
    let bestScoreSecondary = Infinity;

    const orientations: Array<{ rot: boolean; w: number; h: number }> = [
      { rot: false, w: w0, h: h0 },
    ];
    if (config.allowRotation90 && Math.abs(w0 - h0) > 0.5) {
      orientations.push({ rot: true, w: h0, h: w0 });
    }

    for (let sIdx = 0; sIdx < sheetFreeRects.length; sIdx++) {
      const freeList = sheetFreeRects[sIdx];
      for (const rect of freeList) {
        for (const cand of orientations) {
          const reqW = cand.w + gap;
          const reqH = cand.h + gap;
          if (reqW <= rect.w + 1e-4 && reqH <= rect.h + 1e-4) {
            // Compact toward top-left while favoring tight short-side fit
            const leftoverShort = Math.min(rect.w - reqW, rect.h - reqH);
            const primary = rect.y * 2.5 + rect.x + leftoverShort * 0.35;
            const secondary = rect.w * rect.h - reqW * reqH;
            if (
              primary < bestScorePrimary ||
              (Math.abs(primary - bestScorePrimary) < 1e-3 &&
                secondary < bestScoreSecondary)
            ) {
              placedSheet = sIdx;
              bestRect = rect;
              bestRotated = cand.rot;
              bestScorePrimary = primary;
              bestScoreSecondary = secondary;
            }
          }
        }
      }
      if (placedSheet !== -1) break;
    }

    // If no existing sheet had space, open a new sheet
    if (placedSheet === -1 || !bestRect) {
      const newSheetIdx = sheetFreeRects.length;
      const initialRect: FreeRect = {
        x: margin,
        y: margin,
        w: usableW + gap,
        h: usableH + gap,
      };
      sheetFreeRects.push([initialRect]);
      placedSheet = newSheetIdx;
      bestRect = initialRect;
      // Pick orientation that fits the new sheet best
      if (!fitsUnrotated && fitsRotated) {
        bestRotated = true;
      } else if (
        fitsRotated &&
        fitsUnrotated &&
        (h0 > w0) === (usableW > usableH)
      ) {
        bestRotated = true;
      } else {
        bestRotated = false;
      }
    }

    const effW = bestRotated ? h0 : w0;
    const effH = bestRotated ? w0 : h0;

    sheetFreeRects[placedSheet] = splitFreeRects(sheetFreeRects[placedSheet], {
      x: bestRect.x,
      y: bestRect.y,
      w: effW + gap,
      h: effH + gap,
    });

    placementMap.set(part.partId, {
      partId: part.partId,
      kind: part.kind,
      label: part.label,
      shortLabel: part.shortLabel,
      layerIndex: part.layerIndex,
      islandIndex: part.islandIndex,
      beamId: part.beamId,
      sheetIndex: placedSheet,
      x: bestRect.x,
      y: bestRect.y,
      widthMm: effW,
      heightMm: effH,
      rotated90: bestRotated,
      oversized: false,
      areaMm2: part.areaMm2,
      outerPoints: part.outerPoints,
      holes: part.holes,
      ghostPaths: part.ghostPaths,
      labelPos: part.labelPos,
    });
  }

  // Return parts in their logical order (Layer 1..N, then Beams)
  const packedParts = rawParts
    .map((p) => placementMap.get(p.partId)!)
    .filter(Boolean);

  const sheetCount = Math.max(
    1,
    packedParts.reduce((m, p) => Math.max(m, p.sheetIndex + 1), 1)
  );

  const totalSheetArea = Math.max(1, config.sheetWidthMm * config.sheetHeightMm);
  const sheetUtilizations: number[] = [];
  for (let s = 0; s < sheetCount; s++) {
    const partsOnSheet = packedParts.filter((p) => p.sheetIndex === s);
    const bboxAreaSum = partsOnSheet.reduce(
      (acc, p) => acc + p.widthMm * p.heightMm,
      0
    );
    sheetUtilizations.push(Math.min(1, bboxAreaSum / totalSheetArea));
  }

  return {
    packedParts,
    sheetCount,
    sheetUtilizations,
    hasOversizedParts,
  };
}
