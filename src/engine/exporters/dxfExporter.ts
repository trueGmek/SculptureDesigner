import {
  ExportSheetConfig,
  PackedPartItem,
  Point2D,
  SliceLayer,
} from '../../types/sculpture';
import {
  packPartsOntoSheets,
  partPointToSheetPoint,
} from './sheetPacker';
import { VectorExportOptions } from './svgExporter';

/**
 * Maps a hex color string to the closest standard AutoCAD Color Index (ACI 1..7)
 * AND emits the 24-bit TrueColor group code (420) so modern laser software (LightBurn/RDWorks)
 * reads the exact custom RGB color.
 */
function hexToDxfColorCodes(hex: string): { aci: number; trueColor: number } {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean.length === 6 ? clean : 'ff0000', 16) || 0;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;

  const palette: Array<{ aci: number; r: number; g: number; b: number }> = [
    { aci: 1, r: 255, g: 0, b: 0 }, // Red
    { aci: 2, r: 255, g: 255, b: 0 }, // Yellow
    { aci: 3, r: 0, g: 255, b: 0 }, // Green
    { aci: 4, r: 0, g: 255, b: 255 }, // Cyan
    { aci: 5, r: 0, g: 0, b: 255 }, // Blue
    { aci: 6, r: 255, g: 0, b: 255 }, // Magenta
    { aci: 7, r: 0, g: 0, b: 0 }, // Black/White
  ];

  let bestAci = 7;
  let bestDist = Infinity;
  for (const p of palette) {
    const d = (r - p.r) ** 2 + (g - p.g) ** 2 + (b - p.b) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestAci = p.aci;
    }
  }

  return { aci: bestAci, trueColor: num };
}

function dxfPackedPolyline(
  points: Point2D[],
  part: PackedPartItem,
  sheetHeightMm: number,
  sheetOffsetY: number,
  layerName: string,
  hexColor: string
): string {
  if (points.length < 2) return '';
  const { aci, trueColor } = hexToDxfColorCodes(hexColor);
  const lines: string[] = [];

  for (let i = 0; i < points.length; i++) {
    const p1 = partPointToSheetPoint(points[i], part);
    const p2 = partPointToSheetPoint(points[(i + 1) % points.length], part);

    // Flip Y for CAD bottom-left origin while keeping the sheet layout upright
    const y1 = sheetHeightMm - p1.y - sheetOffsetY;
    const y2 = sheetHeightMm - p2.y - sheetOffsetY;

    lines.push(
      '0',
      'LINE',
      '8',
      layerName,
      '62',
      String(aci),
      '420',
      String(trueColor),
      '10',
      p1.x.toFixed(4),
      '20',
      y1.toFixed(4),
      '30',
      '0.0',
      '11',
      p2.x.toFixed(4),
      '21',
      y2.toFixed(4),
      '31',
      '0.0'
    );
  }
  return lines.join('\n');
}

function dxfText(
  text: string,
  x: number,
  y: number,
  height: number,
  layerName: string,
  hexColor: string
): string {
  const { aci, trueColor } = hexToDxfColorCodes(hexColor);
  return [
    '0',
    'TEXT',
    '8',
    layerName,
    '62',
    String(aci),
    '420',
    String(trueColor),
    '10',
    x.toFixed(4),
    '20',
    y.toFixed(4),
    '30',
    '0.0',
    '40',
    height.toFixed(2),
    '1',
    text,
  ].join('\n');
}

/**
 * Generates an AutoCAD / Laser-cutter compatible DXF file in 1:1 millimeter units
 * from the packed multi-sheet layout and custom Cutting vs. Engraving colors.
 */
export function generatePackedSheetDxf(
  packedParts: PackedPartItem[],
  config: ExportSheetConfig,
  targetSheetIndex?: number
): string {
  const sheetCount = Math.max(
    1,
    packedParts.reduce((m, p) => Math.max(m, p.sheetIndex + 1), 1)
  );
  const sheetIndices =
    targetSheetIndex !== undefined
      ? [targetSheetIndex]
      : Array.from({ length: sheetCount }, (_, i) => i);

  const sheetGapMm = 20;
  const entities: string[] = [];

  sheetIndices.forEach((sIdx, renderIdx) => {
    const offsetY = renderIdx * (config.sheetHeightMm + sheetGapMm);
    const partsOnSheet = packedParts.filter((p) => p.sheetIndex === sIdx);

    for (const part of partsOnSheet) {
      // 1. Optional Next-Layer Alignment Ghost
      if (config.includeAlignmentGhost && part.ghostPaths.length > 0) {
        for (const ghostPts of part.ghostPaths) {
          const poly = dxfPackedPolyline(
            ghostPts,
            part,
            config.sheetHeightMm,
            offsetY,
            'ENGRAVE_ALIGNMENT_GUIDE',
            config.engraveAlignColor
          );
          if (poly) entities.push(poly);
        }
      }

      // 2. Outer Cut Boundary (Slice Island or Connector Beam)
      const outerLayer =
        part.kind === 'beam' ? 'CUT_CONNECTOR_BEAMS' : 'CUT_OUTER';
      const outerPoly = dxfPackedPolyline(
        part.outerPoints,
        part,
        config.sheetHeightMm,
        offsetY,
        outerLayer,
        config.outerCutColor
      );
      if (outerPoly) entities.push(outerPoly);

      // 3. Inner Holes & Rectangular Beam Slots
      for (const hole of part.holes) {
        const layerTag = hole.isBeamSlot ? 'CUT_BEAM_SLOTS' : 'CUT_HOLES';
        const holePoly = dxfPackedPolyline(
          hole.points,
          part,
          config.sheetHeightMm,
          offsetY,
          layerTag,
          config.innerCutColor
        );
        if (holePoly) entities.push(holePoly);
      }

      // 4. Engraved Layer / Beam Numbers
      if (config.includeLayerNumbers) {
        const lp = partPointToSheetPoint(part.labelPos, part);
        const cadY = config.sheetHeightMm - lp.y - offsetY;
        const textVal = part.kind === 'beam' ? part.label : part.shortLabel;
        entities.push(
          dxfText(
            textVal,
            lp.x - 1.5,
            cadY - 1.5,
            config.labelFontSizeMm,
            'ENGRAVE_LABELS',
            config.engraveLabelColor
          )
        );
      }
    }
  });

  return [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$INSUNITS',
    '70',
    '4', // 4 = Millimeters
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
    entities.join('\n'),
    '0',
    'ENDSEC',
    '0',
    'EOF',
  ].join('\n');
}

export function generateDxfExport(
  layers: SliceLayer[],
  _modelBounds: { width: number; depth: number },
  options: VectorExportOptions
): string {
  const defaultConfig: ExportSheetConfig = {
    presetId: '600x400',
    sheetWidthMm: 600,
    sheetHeightMm: 400,
    marginMm: options.paddingMm,
    partSpacingMm: 4,
    allowRotation90: true,
    includeBeams: Boolean(
      options.beamProfiles && options.beamProfiles.length > 0
    ),
    includeLayerNumbers: options.includeLayerNumbers,
    includeAlignmentGhost: options.includeAlignmentGhost,
    labelFontSizeMm: 4.0,
    outerCutColor: '#FF0000',
    innerCutColor: '#0066FF',
    engraveLabelColor: '#000000',
    engraveAlignColor: '#00AA44',
  };
  const { packedParts } = packPartsOntoSheets(
    layers,
    options.beamProfiles || [],
    defaultConfig
  );
  return generatePackedSheetDxf(packedParts, defaultConfig);
}
