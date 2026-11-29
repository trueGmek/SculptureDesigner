import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Eye,
  Maximize2,
  Grid as GridIcon,
} from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';
import { Point2D, SliceLayer } from '../../types/sculpture';

function contourToSvgPath(points: Point2D[]): string {
  if (points.length < 2) return '';
  const cmds: string[] = [];
  for (let i = 0; i < points.length; i++) {
    // Invert Y so +Y in 2D slice plane points up on screen
    cmds.push(
      `${i === 0 ? 'M' : 'L'} ${points[i].x.toFixed(2)} ${(-points[i].y).toFixed(2)}`
    );
  }
  cmds.push('Z');
  return cmds.join(' ');
}

const LayerThumbnailSvg: React.FC<{
  layer: SliceLayer;
  viewBoxSize: number;
  isSelected: boolean;
}> = ({ layer, viewBoxSize, isSelected }) => {
  const half = viewBoxSize / 2;
  return (
    <svg
      viewBox={`${-half} ${-half} ${viewBoxSize} ${viewBoxSize}`}
      className="w-full h-20"
    >
      {layer.islands.map((isl, idx) => {
        const dParts = [contourToSvgPath(isl.outer.points)];
        for (const h of isl.holes) {
          dParts.push(contourToSvgPath(h.points));
        }
        return (
          <path
            key={idx}
            d={dParts.join(' ')}
            fillRule="evenodd"
            fill={isSelected ? 'rgba(245, 158, 11, 0.28)' : 'rgba(56, 189, 248, 0.16)'}
            stroke={isSelected ? '#f59e0b' : '#38bdf8'}
            strokeWidth={viewBoxSize * 0.014}
          />
        );
      })}
    </svg>
  );
};

export const SliceInspector2D: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const boundingSize = useSculptureStore((s) => s.boundingSize);
  const selectedLayerIndex = useSculptureStore((s) => s.selectedLayerIndex);
  const setSelectedLayerIndex = useSculptureStore((s) => s.setSelectedLayerIndex);
  const showGhostLayer2D = useSculptureStore((s) => s.showGhostLayer2D);
  const setShowGhostLayer2D = useSculptureStore((s) => s.setShowGhostLayer2D);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);

  const currentLayer =
    layers.find((l) => l.index === selectedLayerIndex) || layers[0];
  const previousLayer =
    layers.find((l) => l.index === selectedLayerIndex - 1) || null;

  const maxSpan = Math.max(120, boundingSize.x, boundingSize.y) * 1.25;
  const halfSpan = maxSpan / 2;
  const gridStep = 10; // 10mm grid lines

  if (!currentLayer) {
    return (
      <div className="flex items-center justify-center h-full text-zinc-400">
        No slices generated. Try reducing layer thickness or increasing sculpture height.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-zinc-100 select-none">
      {/* Top Blueprint Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 bg-zinc-900/90 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSelectedLayerIndex(selectedLayerIndex - 1)}
            disabled={selectedLayerIndex <= 1}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
            title="Previous Layer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
              Layer
            </span>
            <span className="text-base font-mono font-bold text-amber-400">
              #{currentLayer.index}
            </span>
            <span className="text-xs text-zinc-500">of {layers.length}</span>
          </div>

          <button
            onClick={() => setSelectedLayerIndex(selectedLayerIndex + 1)}
            disabled={selectedLayerIndex >= layers.length}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
            title="Next Layer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <input
            type="range"
            min={1}
            max={layers.length}
            value={currentLayer.index}
            onChange={(e) => setSelectedLayerIndex(Number(e.target.value))}
            className="w-44 accent-amber-500 cursor-pointer ml-2"
          />
        </div>

        {/* Layer Metadata Badges */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Elevation Z:</span>{' '}
            <span className="font-mono text-zinc-100">
              {currentLayer.zHeight.toFixed(1)} mm
            </span>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Part Bounds:</span>{' '}
            <span className="font-mono text-amber-300">
              {currentLayer.bounds.width.toFixed(1)} ×{' '}
              {currentLayer.bounds.height.toFixed(1)} mm
            </span>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Area:</span>{' '}
            <span className="font-mono text-sky-300">
              {(currentLayer.totalAreaMm2 / 100).toFixed(1)} cm²
            </span>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Islands:</span>{' '}
            <span className="font-mono text-zinc-100">
              {currentLayer.islands.length}
            </span>
          </div>

          <button
            onClick={() => setShowGhostLayer2D(!showGhostLayer2D)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition cursor-pointer ${
              showGhostLayer2D
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Below-Layer Alignment Ghost
          </button>
        </div>
      </div>

      {/* Main Content Split: Large 2D CAD Blueprint + Right All-Slices Gallery */}
      <div className="flex-1 flex min-h-0">
        {/* 2D Vector SVG Blueprint Canvas */}
        <div className="flex-1 relative flex items-center justify-center p-6 bg-[#0b1017] overflow-hidden">
          <svg
            viewBox={`${-halfSpan} ${-halfSpan} ${maxSpan} ${maxSpan}`}
            className="w-full h-full max-w-[680px] max-h-[680px] drop-shadow-xl"
          >
            {/* 10mm Minor Grid & 50mm Major Grid */}
            <defs>
              <pattern
                id="minorGrid"
                width={gridStep}
                height={gridStep}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
                  fill="none"
                  stroke="#172030"
                  strokeWidth="0.3"
                />
              </pattern>
              <pattern
                id="majorGrid"
                width={gridStep * 5}
                height={gridStep * 5}
                patternUnits="userSpaceOnUse"
              >
                <rect width={gridStep * 5} height={gridStep * 5} fill="url(#minorGrid)" />
                <path
                  d={`M ${gridStep * 5} 0 L 0 0 0 ${gridStep * 5}`}
                  fill="none"
                  stroke="#223047"
                  strokeWidth="0.6"
                />
              </pattern>
            </defs>

            <rect
              x={-halfSpan}
              y={-halfSpan}
              width={maxSpan}
              height={maxSpan}
              fill="url(#majorGrid)"
            />

            {/* Center Origin Crosshairs */}
            <line
              x1={-halfSpan}
              y1={0}
              x2={halfSpan}
              y2={0}
              stroke="#2d3f5e"
              strokeWidth="0.45"
              strokeDasharray="2,2"
            />
            <line
              x1={0}
              y1={-halfSpan}
              x2={0}
              y2={halfSpan}
              stroke="#2d3f5e"
              strokeWidth="0.45"
              strokeDasharray="2,2"
            />

            {/* Previous Layer (N-1) Ghost Outline for Assembly Alignment */}
            {showGhostLayer2D &&
              previousLayer &&
              previousLayer.islands.map((isl, idx) => (
                <g key={`ghost-${idx}`}>
                  <path
                    d={contourToSvgPath(isl.outer.points)}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="0.55"
                    strokeDasharray="2,1.6"
                    opacity={0.7}
                  />
                  {isl.holes.map((h, hIdx) => (
                    <path
                      key={`ghost-h-${hIdx}`}
                      d={contourToSvgPath(h.points)}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="0.45"
                      strokeDasharray="1.5,1.5"
                      opacity={0.5}
                    />
                  ))}
                </g>
              ))}

            {/* Active Layer Filled Material Shape + Outer Cut & Inner Hole Paths */}
            {currentLayer.islands.map((isl, idx) => {
              const compoundPath = [
                contourToSvgPath(isl.outer.points),
                ...isl.holes.map((h) => contourToSvgPath(h.points)),
              ].join(' ');

              const label =
                currentLayer.islands.length > 1
                  ? `${currentLayer.index}.${idx + 1}`
                  : `${currentLayer.index}`;

              return (
                <g key={`isl-${idx}`}>
                  {/* Material Fill with evenodd hole subtraction */}
                  <path
                    d={compoundPath}
                    fillRule="evenodd"
                    fill="rgba(245, 158, 11, 0.18)"
                  />

                  {/* Outer Laser Cut Boundary */}
                  <path
                    d={contourToSvgPath(isl.outer.points)}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="0.85"
                  />

                  {/* Inner Hole Laser Cut Boundaries & Rectangular Beam Slots */}
                  {isl.holes.map((hole, hIdx) => {
                    const isSlot = Boolean(hole.isBeamSlot);
                    const slotCx =
                      (hole.bounds.minX + hole.bounds.maxX) * 0.5;
                    const slotCy =
                      (hole.bounds.minY + hole.bounds.maxY) * 0.5;

                    return (
                      <g key={`hole-${hIdx}`}>
                        <path
                          d={contourToSvgPath(hole.points)}
                          fill="none"
                          stroke={isSlot ? '#e879f9' : '#38bdf8'}
                          strokeWidth={isSlot ? '0.95' : '0.75'}
                        />
                        {isSlot && hole.beamId && (
                          <text
                            x={slotCx}
                            y={-slotCy}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#f0abfc"
                            fontSize={Math.max(2.6, maxSpan * 0.018)}
                            fontFamily="monospace"
                            fontWeight="bold"
                          >
                            {hole.beamId}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Etched Part Number at Island Centroid */}
                  <circle
                    cx={isl.centroid.x}
                    cy={-isl.centroid.y}
                    r={0.9}
                    fill="#fbbf24"
                  />
                  <text
                    x={isl.centroid.x}
                    y={-isl.centroid.y - 2}
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize={Math.max(3.5, maxSpan * 0.025)}
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    #{label}
                  </text>
                </g>
              );
            })}

            {/* Bounding Box Dimension Lines */}
            {currentLayer.bounds.width > 0 && (
              <g opacity={0.75}>
                <rect
                  x={currentLayer.bounds.minX}
                  y={-currentLayer.bounds.maxY}
                  width={currentLayer.bounds.width}
                  height={currentLayer.bounds.height}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="0.35"
                  strokeDasharray="1.5,1.5"
                />
              </g>
            )}
          </svg>

          {/* Legend in Bottom-Left */}
          <div className="absolute bottom-4 left-4 bg-zinc-900/90 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-xs space-y-1.5 shadow-lg">
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-amber-500 inline-block" />
              <span className="text-zinc-300">Outer Cut Path (Red in SVG/DXF)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-sky-400 inline-block" />
              <span className="text-zinc-300">Inner Cavity Hole Cut (Blue)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-fuchsia-400 inline-block" />
              <span className="text-zinc-300">
                Rectangular Beam Spine Slot (W×T)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 border-b border-dashed border-emerald-400 inline-block" />
              <span className="text-zinc-300">
                Layer #{Math.max(1, currentLayer.index - 1)} Alignment Ghost
              </span>
            </div>
            <div className="text-[11px] text-zinc-500 pt-0.5">
              Grid: 10mm minor / 50mm major
            </div>
          </div>

          {/* Top-Right 2D Laser-Cut Connector Beam Profile Card */}
          {beamConfig.enabled && beamCutProfiles.length > 0 && (
            <div className="absolute top-4 right-4 bg-zinc-900/95 border border-zinc-800 rounded-lg p-3 w-80 shadow-xl space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-fuchsia-300">
                  Same-Sheet Laser-Cut Beams ({beamCutProfiles.length})
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  Included in SVG/DXF
                </span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {beamCutProfiles.map((prof) => {
                  const pad = 4;
                  const vw = prof.bounds.width + pad * 2;
                  const vh = prof.bounds.height + pad * 2;
                  return (
                    <div
                      key={prof.beamId}
                      className="bg-zinc-950 border border-zinc-800/90 rounded p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-bold text-amber-300">
                          BEAM {prof.beamId}
                        </span>
                        <span className="font-mono text-zinc-400 text-[10px]">
                          L{prof.startLayer}–L{prof.endLayer} •{' '}
                          {prof.totalLengthMm.toFixed(0)}×{prof.widthMm}mm
                        </span>
                      </div>
                      <svg
                        viewBox={`${-pad} ${-vh / 2} ${vw} ${vh}`}
                        className="w-full h-10"
                      >
                        <path
                          d={contourToSvgPath(prof.outlinePoints)}
                          fill="rgba(232, 121, 249, 0.16)"
                          stroke="#e879f9"
                          strokeWidth="0.7"
                        />
                        <text
                          x={prof.totalLengthMm * 0.42}
                          y={0.8}
                          textAnchor="middle"
                          fill="#f5d0fe"
                          fontSize={Math.min(3.4, prof.widthMm * 0.45)}
                          fontFamily="monospace"
                        >
                          {prof.label}
                        </text>
                      </svg>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Thumbnail Grid of All Slices */}
        <div className="w-72 border-l border-zinc-800 bg-zinc-900/60 flex flex-col">
          <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <GridIcon className="w-3.5 h-3.5 text-amber-400" />
              All Slices ({layers.length})
            </span>
            <span className="text-[11px] text-zinc-500">Click to inspect</span>
          </div>
          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-2.5">
            {layers.map((layer) => {
              const isSel = layer.index === selectedLayerIndex;
              return (
                <button
                  key={layer.index}
                  onClick={() => setSelectedLayerIndex(layer.index)}
                  className={`flex flex-col items-center p-2 rounded-lg border text-left transition cursor-pointer ${
                    isSel
                      ? 'bg-amber-500/15 border-amber-500/70 shadow-sm'
                      : 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="w-full flex items-center justify-between text-[11px] mb-1">
                    <span
                      className={`font-mono font-bold ${
                        isSel ? 'text-amber-300' : 'text-zinc-400'
                      }`}
                    >
                      #{layer.index}
                    </span>
                    <span className="text-zinc-500 font-mono">
                      {layer.zHeight.toFixed(0)}mm
                    </span>
                  </div>
                  <LayerThumbnailSvg
                    layer={layer}
                    viewBoxSize={maxSpan}
                    isSelected={isSel}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
