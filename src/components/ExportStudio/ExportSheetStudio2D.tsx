import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCw,
  RotateCcw,
  Move,
  Sparkles,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';
import {
  estimateLabelBoxMm,
  packPartsOntoSheets,
  partPointToSheetPoint,
} from '../../engine/exporters/sheetPacker';
import { sheetPointsToSvgPath } from '../../engine/exporters/svgExporter';
import { PackedPartItem } from '../../types/sculpture';

export const ExportSheetStudio2D: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);
  const exportConfig = useSculptureStore((s) => s.exportConfig);
  const partOverrides = useSculptureStore((s) => s.partOverrides);
  const labelOverrides = useSculptureStore((s) => s.labelOverrides);
  const activeExportSheetIndex = useSculptureStore(
    (s) => s.activeExportSheetIndex
  );
  const selectedExportPartId = useSculptureStore((s) => s.selectedExportPartId);

  const setPartOverride = useSculptureStore((s) => s.setPartOverride);
  const resetPartOverrides = useSculptureStore((s) => s.resetPartOverrides);
  const setLabelOverride = useSculptureStore((s) => s.setLabelOverride);
  const resetLabelOverride = useSculptureStore((s) => s.resetLabelOverride);
  const setActiveExportSheetIndex = useSculptureStore(
    (s) => s.setActiveExportSheetIndex
  );
  const setSelectedExportPartId = useSculptureStore(
    (s) => s.setSelectedExportPartId
  );

  const [zoom, setZoom] = useState(1.0);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  // Ctrl/Cmd + wheel zooms the sheet canvas without hijacking normal scrolling.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setZoom((z) => {
        const next = z * (e.deltaY < 0 ? 1.12 : 1 / 1.12);
        return Math.min(3, Math.max(0.5, +next.toFixed(2)));
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const [draggingState, setDraggingState] = useState<{
    partId: string;
    startClientX: number;
    startClientY: number;
    initialPartX: number;
    initialPartY: number;
    rotated90: boolean;
    sheetIndex: number;
  } | null>(null);

  const [labelDraggingState, setLabelDraggingState] = useState<{
    partId: string;
    startClientX: number;
    startClientY: number;
    initialLocalX: number;
    initialLocalY: number;
    rotated90: boolean;
    localWidthMm: number;
    localHeightMm: number;
    labelWidthMm: number;
    labelHeightMm: number;
  } | null>(null);

  const packingResult = useMemo(() => {
    const activeBeams =
      beamConfig.enabled && exportConfig.includeBeams ? beamCutProfiles : [];
    return packPartsOntoSheets(
      layers,
      activeBeams,
      exportConfig,
      partOverrides,
      labelOverrides
    );
  }, [
    layers,
    beamConfig.enabled,
    exportConfig,
    beamCutProfiles,
    partOverrides,
    labelOverrides,
  ]);

  const currentSheetIndex = Math.min(
    activeExportSheetIndex,
    Math.max(0, packingResult.sheetCount - 1)
  );

  const partsOnCurrentSheet = useMemo(
    () =>
      packingResult.packedParts.filter(
        (p) => p.sheetIndex === currentSheetIndex
      ),
    [packingResult.packedParts, currentSheetIndex]
  );

  const selectedPart = useMemo(
    () =>
      packingResult.packedParts.find(
        (p) => p.partId === selectedExportPartId
      ) || null,
    [packingResult.packedParts, selectedExportPartId]
  );

  const overrideCount = Object.keys(partOverrides).length;

  // Convert screen pixel delta into SVG millimeter delta
  const clientDeltaToMm = (dxPx: number, dyPx: number) => {
    const svg = svgRef.current;
    if (!svg) return { dxMm: 0, dyMm: 0 };
    const rect = svg.getBoundingClientRect();
    const pad = 24;
    const vbW = exportConfig.sheetWidthMm + pad * 2;
    const vbH = exportConfig.sheetHeightMm + pad * 2;
    const scaleX = vbW / Math.max(1, rect.width);
    const scaleY = vbH / Math.max(1, rect.height);
    const scale = Math.max(scaleX, scaleY);
    return {
      dxMm: dxPx * scale,
      dyMm: dyPx * scale,
    };
  };

  const getPartLabelText = (part: PackedPartItem) =>
    part.kind === 'beam' ? part.label : `#${part.shortLabel}`;

  const getPartLabelFontSize = (part: PackedPartItem) =>
    part.kind === 'beam'
      ? Math.min(exportConfig.labelFontSizeMm, 3.4)
      : exportConfig.labelFontSizeMm;

  const handleLabelPointerDown = (
    e: React.PointerEvent,
    part: PackedPartItem
  ) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setSelectedExportPartId(part.partId);

    const localWidthMm = part.rotated90 ? part.heightMm : part.widthMm;
    const localHeightMm = part.rotated90 ? part.widthMm : part.heightMm;
    const box = estimateLabelBoxMm(
      getPartLabelText(part),
      getPartLabelFontSize(part)
    );

    setLabelDraggingState({
      partId: part.partId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialLocalX: part.labelPos.x,
      initialLocalY: part.labelPos.y,
      rotated90: part.rotated90,
      localWidthMm,
      localHeightMm,
      labelWidthMm: box.widthMm,
      labelHeightMm: box.heightMm,
    });
  };

  const handlePartPointerDown = (
    e: React.PointerEvent,
    part: PackedPartItem
  ) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setSelectedExportPartId(part.partId);
    setDraggingState({
      partId: part.partId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPartX: part.x,
      initialPartY: part.y,
      rotated90: part.rotated90,
      sheetIndex: part.sheetIndex,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (labelDraggingState) {
      const dxPx = e.clientX - labelDraggingState.startClientX;
      const dyPx = e.clientY - labelDraggingState.startClientY;
      // Ignore the tiny jitter of a plain click so it doesn't create an override.
      if (Math.hypot(dxPx, dyPx) < 2) return;

      const { dxMm, dyMm } = clientDeltaToMm(dxPx, dyPx);

      // Convert sheet-space movement into the part's unrotated local space.
      const localDX = labelDraggingState.rotated90 ? dyMm : dxMm;
      const localDY = labelDraggingState.rotated90 ? -dxMm : dyMm;

      const insetX = Math.min(
        labelDraggingState.localWidthMm / 2,
        labelDraggingState.labelWidthMm / 2 + 0.5
      );
      const insetY = Math.min(
        labelDraggingState.localHeightMm / 2,
        labelDraggingState.labelHeightMm / 2 + 0.5
      );
      const minX = insetX;
      const maxX = Math.max(minX, labelDraggingState.localWidthMm - insetX);
      const minY = insetY;
      const maxY = Math.max(minY, labelDraggingState.localHeightMm - insetY);

      const nextX =
        Math.round(
          Math.max(
            minX,
            Math.min(maxX, labelDraggingState.initialLocalX + localDX)
          ) * 2
        ) / 2;
      const nextY =
        Math.round(
          Math.max(
            minY,
            Math.min(maxY, labelDraggingState.initialLocalY + localDY)
          ) * 2
        ) / 2;

      setLabelOverride(labelDraggingState.partId, { x: nextX, y: nextY });
      return;
    }

    if (!draggingState) return;
    const { dxMm, dyMm } = clientDeltaToMm(
      e.clientX - draggingState.startClientX,
      e.clientY - draggingState.startClientY
    );
    const nextX = Math.round((draggingState.initialPartX + dxMm) * 2) / 2;
    const nextY = Math.round((draggingState.initialPartY + dyMm) * 2) / 2;

    setPartOverride(draggingState.partId, {
      sheetIndex: draggingState.sheetIndex,
      x: nextX,
      y: nextY,
      rotated90: draggingState.rotated90,
    });
  };

  const handlePointerUp = () => {
    if (draggingState) setDraggingState(null);
    if (labelDraggingState) setLabelDraggingState(null);
  };

  const handleRotateSelectedPart = () => {
    if (!selectedPart) return;
    setPartOverride(selectedPart.partId, {
      sheetIndex: selectedPart.sheetIndex,
      x: selectedPart.x,
      y: selectedPart.y,
      rotated90: !selectedPart.rotated90,
    });
  };

  const handleMoveSelectedPartToSheet = (targetSheetIdx: number) => {
    if (!selectedPart) return;
    const clampedSheet = Math.max(0, targetSheetIdx);
    setPartOverride(selectedPart.partId, {
      sheetIndex: clampedSheet,
      x: exportConfig.marginMm,
      y: exportConfig.marginMm,
      rotated90: selectedPart.rotated90,
    });
    setActiveExportSheetIndex(clampedSheet);
  };

  const pad = 24;
  const vbW = exportConfig.sheetWidthMm + pad * 2;
  const vbH = exportConfig.sheetHeightMm + pad * 2;
  const currentUtilPct = (
    (packingResult.sheetUtilizations[currentSheetIndex] || 0) * 100
  ).toFixed(1);

  return (
    <div
      className="flex flex-col h-full bg-zinc-950 text-zinc-100 select-none"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Top Sheet Compaction & Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-zinc-900/90 border-b border-zinc-800">
        {/* Sheet Tabs / Pagination */}
        <div className="flex items-center gap-2">
          <button
            onClick={() =>
              setActiveExportSheetIndex(Math.max(0, currentSheetIndex - 1))
            }
            disabled={currentSheetIndex <= 0}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
            title="Previous Sheet"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 flex-wrap">
            {Array.from({ length: packingResult.sheetCount }, (_, idx) => {
              const isActive = idx === currentSheetIndex;
              const sheetPartsCount = packingResult.packedParts.filter(
                (p) => p.sheetIndex === idx
              ).length;
              return (
                <button
                  key={idx}
                  onClick={() => setActiveExportSheetIndex(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold shadow-sm'
                      : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Sheet {idx + 1}</span>
                  <span
                    className={`text-[10px] font-mono ${
                      isActive ? 'text-zinc-900' : 'text-zinc-500'
                    }`}
                  >
                    ({sheetPartsCount})
                  </span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() =>
              setActiveExportSheetIndex(
                Math.min(packingResult.sheetCount - 1, currentSheetIndex + 1)
              )
            }
            disabled={currentSheetIndex >= packingResult.sheetCount - 1}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
            title="Next Sheet"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Sheet Metrics & Interactive Override Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Sheet Size:</span>{' '}
            <span className="font-mono text-amber-300 font-semibold">
              {exportConfig.sheetWidthMm} × {exportConfig.sheetHeightMm} mm
            </span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Total Sheets:</span>{' '}
            <span className="font-mono text-white font-semibold">
              {packingResult.sheetCount}
            </span>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 px-3 py-1.5 rounded-md">
            <span className="text-zinc-400">Compaction Area:</span>{' '}
            <span className="font-mono text-sky-300 font-semibold">
              {currentUtilPct}%
            </span>
          </div>

          {overrideCount > 0 && (
            <button
              onClick={resetPartOverrides}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-medium transition cursor-pointer"
              title="Reset manual drag/rotation adjustments and re-run automatic area compaction"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Re-Compact All ({overrideCount} custom)
            </button>
          )}

          {/* Zoom Controls */}
          <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-md p-0.5">
            <button
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.2).toFixed(2)))}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] px-1.5 text-zinc-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1.0)}
              className="p-1 rounded hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              title="Reset Fit"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Warning Banner if any part is oversized for the chosen sheet dimensions */}
      {packingResult.hasOversizedParts && (
        <div className="px-5 py-2 bg-red-950/70 border-b border-red-800/70 text-red-200 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              One or more parts exceed the current usable sheet area (
              {exportConfig.sheetWidthMm - exportConfig.marginMm * 2} ×{' '}
              {exportConfig.sheetHeightMm - exportConfig.marginMm * 2} mm) or
              extend outside the margin. Increase the sheet dimensions or drag
              the highlighted red part back inside the sheet.
            </span>
          </div>
        </div>
      )}

      {/* Main Interactive Sheet Canvas */}
      <div
        ref={canvasRef}
        className="flex-1 relative overflow-auto flex p-6 bg-[#0a0e14]"
        onPointerDown={() => setSelectedExportPartId(null)}
      >
        <div
          style={{
            width: `${Math.round(100 * zoom)}%`,
            height: `${Math.round(100 * zoom)}%`,
          }}
          className="m-auto shrink-0 flex items-center justify-center"
        >
          <svg
            ref={svgRef}
            viewBox={`${-pad} ${-pad} ${vbW} ${vbH}`}
            className="w-full h-full drop-shadow-2xl"
          >
            <defs>
              <pattern
                id="sheetMinorGrid"
                width={10}
                height={10}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 10 0 L 0 0 0 10"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.3"
                />
              </pattern>
              <pattern
                id="sheetMajorGrid"
                width={50}
                height={50}
                patternUnits="userSpaceOnUse"
              >
                <rect width={50} height={50} fill="url(#sheetMinorGrid)" />
                <path
                  d="M 50 0 L 0 0 0 50"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="0.6"
                />
              </pattern>
            </defs>

            {/* Physical Sheet Background */}
            <rect
              x={0}
              y={0}
              width={exportConfig.sheetWidthMm}
              height={exportConfig.sheetHeightMm}
              fill="#111827"
              stroke="#64748b"
              strokeWidth={1.2}
            />
            <rect
              x={0}
              y={0}
              width={exportConfig.sheetWidthMm}
              height={exportConfig.sheetHeightMm}
              fill="url(#sheetMajorGrid)"
            />

            {/* Safe Margin Dashed Perimeter */}
            {exportConfig.marginMm > 0 && (
              <rect
                x={exportConfig.marginMm}
                y={exportConfig.marginMm}
                width={Math.max(
                  1,
                  exportConfig.sheetWidthMm - exportConfig.marginMm * 2
                )}
                height={Math.max(
                  1,
                  exportConfig.sheetHeightMm - exportConfig.marginMm * 2
                )}
                fill="none"
                stroke="#475569"
                strokeWidth={0.5}
                strokeDasharray="3,3"
              />
            )}

            {/* Sheet Dimension Ruler Labels */}
            <text
              x={exportConfig.sheetWidthMm / 2}
              y={-6}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={Math.max(7, exportConfig.sheetWidthMm * 0.015)}
              fontFamily="monospace"
            >
              {exportConfig.sheetWidthMm} mm (Sheet {currentSheetIndex + 1} of{' '}
              {packingResult.sheetCount})
            </text>
            <text
              x={-8}
              y={exportConfig.sheetHeightMm / 2}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={Math.max(7, exportConfig.sheetWidthMm * 0.015)}
              fontFamily="monospace"
              transform={`rotate(-90 -8 ${exportConfig.sheetHeightMm / 2})`}
            >
              {exportConfig.sheetHeightMm} mm
            </text>

            {/* Render All Compacted Parts on Current Sheet */}
            {partsOnCurrentSheet.map((part) => {
              const isSelected = part.partId === selectedExportPartId;
              const outerD = sheetPointsToSvgPath(part.outerPoints, part);
              const holeDs = part.holes.map((h) => ({
                d: sheetPointsToSvgPath(h.points, part),
                isBeamSlot: h.isBeamSlot,
              }));
              const compoundFillPath = [
                outerD,
                ...holeDs.map((h) => h.d),
              ].join(' ');

              return (
                <g
                  key={part.partId}
                  onPointerDown={(e) => handlePartPointerDown(e, part)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {/* Selected or Oversized Bounding Box Highlight */}
                  {(isSelected || part.oversized) && (
                    <rect
                      x={part.x - 1.5}
                      y={part.y - 1.5}
                      width={part.widthMm + 3}
                      height={part.heightMm + 3}
                      fill={
                        part.oversized
                          ? 'rgba(239, 68, 68, 0.14)'
                          : 'rgba(245, 158, 11, 0.12)'
                      }
                      stroke={part.oversized ? '#ef4444' : '#f59e0b'}
                      strokeWidth={0.8}
                      strokeDasharray="2.5,2"
                      rx={1.5}
                    />
                  )}

                  {/* Subtle Material Fill */}
                  <path
                    d={compoundFillPath}
                    fillRule="evenodd"
                    fill={
                      isSelected
                        ? 'rgba(245, 158, 11, 0.22)'
                        : part.kind === 'beam'
                        ? 'rgba(232, 121, 249, 0.14)'
                        : 'rgba(255, 255, 255, 0.06)'
                    }
                  />

                  {/* Optional Next-Layer Alignment Ghost (Engrave) */}
                  {exportConfig.includeAlignmentGhost &&
                    part.ghostPaths.map((gPts, gIdx) => (
                      <path
                        key={`ghost-${gIdx}`}
                        d={sheetPointsToSvgPath(gPts, part)}
                        fill="none"
                        stroke={exportConfig.engraveAlignColor}
                        strokeWidth={0.5}
                        strokeDasharray="1.8,1.8"
                        opacity={0.85}
                      />
                    ))}

                  {/* Outer Cut Path */}
                  <path
                    d={outerD}
                    fill="none"
                    stroke={exportConfig.outerCutColor}
                    strokeWidth={isSelected ? 1.15 : 0.85}
                  />

                  {/* Inner Holes & Rectangular Beam Slots Cut Paths */}
                  {holeDs.map((h, hIdx) => (
                    <path
                      key={`hole-${hIdx}`}
                      d={h.d}
                      fill="none"
                      stroke={exportConfig.innerCutColor}
                      strokeWidth={0.8}
                    />
                  ))}

                </g>
              );
            })}

            {/* Engraved Layer / Beam Numbers (separate draggable layer, drawn on top) */}
            {exportConfig.includeLayerNumbers &&
              partsOnCurrentSheet.map((part) => {
                const isSelected = part.partId === selectedExportPartId;
                const lp = partPointToSheetPoint(part.labelPos, part);
                const labelText = getPartLabelText(part);
                const fontSize = getPartLabelFontSize(part);
                const box = estimateLabelBoxMm(labelText, fontSize);
                const displayLabelColor =
                  exportConfig.engraveLabelColor.toLowerCase() === '#000000'
                    ? '#f8fafc'
                    : exportConfig.engraveLabelColor;

                return (
                  <g
                    key={`label-${part.partId}`}
                    transform={
                      part.rotated90 && part.kind === 'beam'
                        ? `rotate(90 ${lp.x} ${lp.y})`
                        : undefined
                    }
                    onPointerDown={(e) => handleLabelPointerDown(e, part)}
                    className="cursor-move"
                  >
                    {/* Generous invisible hit area so the tiny number is easy to grab */}
                    <rect
                      x={lp.x - box.widthMm / 2 - 0.9}
                      y={lp.y - box.heightMm / 2 - 0.9}
                      width={box.widthMm + 1.8}
                      height={box.heightMm + 1.8}
                      fill="transparent"
                      stroke="none"
                      style={{ pointerEvents: 'all' }}
                    />
                    {isSelected && (
                      <rect
                        x={lp.x - box.widthMm / 2 - 1}
                        y={lp.y - box.heightMm / 2 - 1}
                        width={box.widthMm + 2}
                        height={box.heightMm + 2}
                        fill="rgba(56, 189, 248, 0.12)"
                        stroke="#38bdf8"
                        strokeWidth={0.4}
                        strokeDasharray="1.5,1"
                        rx={1}
                        style={{ pointerEvents: 'none' }}
                      />
                    )}
                    <text
                      x={lp.x}
                      y={lp.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={displayLabelColor}
                      fontSize={fontSize}
                      fontFamily="monospace"
                      fontWeight="bold"
                      style={{ pointerEvents: 'none' }}
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}
          </svg>
        </div>

        {/* Floating Bottom-Left Legend (Live Custom Cut & Engrave Colors) */}
        <div
          className="absolute bottom-4 left-4 bg-zinc-900/95 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-xs space-y-1.5 shadow-xl"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 pb-0.5">
            Laser Operations & Colors
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-3.5 h-1 rounded-full inline-block"
              style={{ backgroundColor: exportConfig.outerCutColor }}
            />
            <span className="text-zinc-200">
              Outer Cut (Slices & Connector Beams)
            </span>
            <span className="font-mono text-[10px] text-zinc-500">
              {exportConfig.outerCutColor.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-3.5 h-1 rounded-full inline-block"
              style={{ backgroundColor: exportConfig.innerCutColor }}
            />
            <span className="text-zinc-200">
              Inner Holes & Beam Registration Slots (Cut)
            </span>
            <span className="font-mono text-[10px] text-zinc-500">
              {exportConfig.innerCutColor.toUpperCase()}
            </span>
          </div>
          {exportConfig.includeLayerNumbers && (
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-1 rounded-full inline-block border border-zinc-600"
                style={{ backgroundColor: exportConfig.engraveLabelColor }}
              />
              <span className="text-zinc-200">
                Layer & Beam Labels (Engrave)
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {exportConfig.engraveLabelColor.toUpperCase()}
              </span>
            </div>
          )}
          {exportConfig.includeAlignmentGhost && (
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-0.5 border-b-2 border-dashed inline-block"
                style={{ borderColor: exportConfig.engraveAlignColor }}
              />
              <span className="text-zinc-200">
                Next-Layer Glue Alignment Marks (Engrave)
              </span>
              <span className="font-mono text-[10px] text-zinc-500">
                {exportConfig.engraveAlignColor.toUpperCase()}
              </span>
            </div>
          )}
          <div className="text-[11px] text-zinc-400 pt-1 border-t border-zinc-800 flex items-start gap-1.5">
            <Move className="w-3 h-3 mt-0.5 shrink-0 text-amber-400" />
            <span>
              Drag a part to move it · drag its engraved number to reposition it
              off holes
            </span>
          </div>
        </div>

        {/* Floating Top-Right Selected Part Inspector (Rotate 90°, Move Sheet, Coords) */}
        {selectedPart && (
          <div
            className="absolute top-4 right-4 bg-zinc-900/95 border border-amber-500/60 rounded-lg p-3 w-72 shadow-xl space-y-2.5 text-xs"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-amber-300">
                {selectedPart.kind === 'beam'
                  ? `CONNECTOR BEAM ${selectedPart.beamId}`
                  : selectedPart.label}
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                {selectedPart.widthMm.toFixed(1)} ×{' '}
                {selectedPart.heightMm.toFixed(1)} mm
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono text-zinc-400 bg-zinc-950 p-2 rounded border border-zinc-800">
              <div>X: {selectedPart.x.toFixed(1)} mm</div>
              <div>Y: {selectedPart.y.toFixed(1)} mm</div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleRotateSelectedPart}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium transition cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                Rotate 90° ({selectedPart.rotated90 ? '90°' : '0°'})
              </button>

              {partOverrides[selectedPart.partId] && (
                <button
                  onClick={() => {
                    const next = { ...partOverrides };
                    delete next[selectedPart.partId];
                    useSculptureStore.setState({ partOverrides: next });
                  }}
                  className="py-1.5 px-2.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
                  title="Reset this part to auto-packed position"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-800">
              <span className="text-[11px] text-zinc-400">Engraved label</span>
              {labelOverrides[selectedPart.partId] ? (
                <button
                  onClick={() => resetLabelOverride(selectedPart.partId)}
                  className="flex items-center gap-1 py-1 px-2 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] transition cursor-pointer"
                  title="Return this label to its auto-placed position clear of holes"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset position
                </button>
              ) : (
                <span className="text-[10px] text-zinc-500">
                  Drag the number to move it
                </span>
              )}
            </div>

            {packingResult.sheetCount > 1 && (
              <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
                <span className="text-[11px] text-zinc-400">Move to Sheet:</span>
                <div className="flex items-center gap-1">
                  {Array.from(
                    { length: packingResult.sheetCount },
                    (_, sIdx) => (
                      <button
                        key={sIdx}
                        onClick={() => handleMoveSelectedPartToSheet(sIdx)}
                        className={`px-2 py-0.5 rounded font-mono text-[11px] cursor-pointer ${
                          selectedPart.sheetIndex === sIdx
                            ? 'bg-amber-500 text-zinc-950 font-bold'
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                      >
                        #{sIdx + 1}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
