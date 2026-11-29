import { Point2D, SliceLayer } from '../../types/sculpture';
import { VectorExportOptions } from './svgExporter';

function dxfPolyline(
  points: Point2D[],
  offsetX: number,
  offsetY: number,
  layerName: string,
  colorCode: number
): string {
  if (points.length < 2) return '';
  const lines: string[] = [];
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    lines.push(
      '0',
      'LINE',
      '8',
      layerName,
      '62',
      String(colorCode),
      '10',
      (p1.x + offsetX).toFixed(4),
      '20',
      (p1.y + offsetY).toFixed(4),
      '30',
      '0.0',
      '11',
      (p2.x + offsetX).toFixed(4),
      '21',
      (p2.y + offsetY).toFixed(4),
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
  colorCode: number
): string {
  return [
    '0',
    'TEXT',
    '8',
    layerName,
    '62',
    String(colorCode),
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
 * Generates an AutoCAD R12 / Laser-cutter compatible DXF file in 1:1 millimeter units
 */
export function generateDxfExport(
  layers: SliceLayer[],
  modelBounds: { width: number; depth: number },
  options: VectorExportOptions
): string {
  const cols = Math.max(1, options.columns);
  const rows = Math.ceil(layers.length / cols);
  const cellW = Math.ceil(modelBounds.width + options.paddingMm * 2);
  const cellH = Math.ceil(modelBounds.depth + options.paddingMm * 2);

  const entities: string[] = [];

  layers.forEach((layer, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    const cx = col * cellW + cellW / 2;
    const cy = row * cellH + cellH / 2;

    if (options.includeAlignmentGhost && idx + 1 < layers.length) {
      const nextLayer = layers[idx + 1];
      for (const isl of nextLayer.islands) {
        const poly = dxfPolyline(
          isl.outer.points,
          cx,
          cy,
          'ALIGNMENT_GUIDE',
          3
        ); // 3 = Green
        if (poly) entities.push(poly);
      }
    }

    for (let i = 0; i < layer.islands.length; i++) {
      const isl = layer.islands[i];
      const outer = dxfPolyline(isl.outer.points, cx, cy, 'CUT_OUTER', 1); // 1 = Red
      if (outer) entities.push(outer);

      for (const hole of isl.holes) {
        const layerTag = hole.isBeamSlot ? 'CUT_BEAM_SLOTS' : 'CUT_HOLES';
        const inner = dxfPolyline(hole.points, cx, cy, layerTag, 5); // 5 = Blue
        if (inner) entities.push(inner);
      }

      if (options.includeLayerNumbers) {
        const label =
          layer.islands.length > 1
            ? `${layer.index}.${i + 1}`
            : `${layer.index}`;
        entities.push(
          dxfText(
            label,
            isl.centroid.x + cx - 1.5,
            isl.centroid.y + cy - 1.5,
            4.0,
            'ENGRAVE_LABELS',
            7 // 7 = White/Black
          )
        );
      }
    }
  });

  // Append Same-Sheet Laser-Cut Connector Beams below the slice grid
  const beams = options.beamProfiles || [];
  let currentBeamY = rows * cellH + options.paddingMm;
  for (const beamProf of beams) {
    const bx = options.paddingMm;
    const by = currentBeamY + beamProf.bounds.height / 2;

    const beamPoly = dxfPolyline(
      beamProf.outlinePoints,
      bx,
      by,
      'CUT_CONNECTOR_BEAMS',
      1 // 1 = Red (Cut)
    );
    if (beamPoly) entities.push(beamPoly);

    if (options.includeLayerNumbers) {
      entities.push(
        dxfText(
          beamProf.label,
          bx + beamProf.totalLengthMm * 0.2,
          by - 1.5,
          3.2,
          'ENGRAVE_LABELS',
          7
        )
      );
    }

    currentBeamY += beamProf.bounds.height + options.paddingMm;
  }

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
