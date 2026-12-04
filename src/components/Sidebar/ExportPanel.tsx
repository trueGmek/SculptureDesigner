import React, { useMemo } from 'react';
import {
  Download,
  FileCode,
  Hash,
  Compass,
  Maximize,
  Palette,
  Sparkles,
  GitCommitVertical,
  RotateCw,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';
import {
  SHEET_SIZE_PRESETS,
  packPartsOntoSheets,
} from '../../engine/exporters/sheetPacker';
import { generatePackedSheetSvg } from '../../engine/exporters/svgExporter';
import { generatePackedSheetDxf } from '../../engine/exporters/dxfExporter';

export const ExportPanel: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const sampleId = useSculptureStore((s) => s.sampleId);
  const customFileName = useSculptureStore((s) => s.customFileName);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);
  const exportConfig = useSculptureStore((s) => s.exportConfig);
  const partOverrides = useSculptureStore((s) => s.partOverrides);
  const labelOverrides = useSculptureStore((s) => s.labelOverrides);
  const activeExportSheetIndex = useSculptureStore(
    (s) => s.activeExportSheetIndex
  );

  const updateExportConfig = useSculptureStore((s) => s.updateExportConfig);
  const selectExportSheetPreset = useSculptureStore(
    (s) => s.selectExportSheetPreset
  );
  const resetPartOverrides = useSculptureStore((s) => s.resetPartOverrides);
  const resetLabelOverrides = useSculptureStore((s) => s.resetLabelOverrides);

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

  const baseName =
    (customFileName?.replace(/\.stl$/i, '') || sampleId) +
    `_${layers.length}layers_${layerThicknessMm}mm_${exportConfig.sheetWidthMm}x${exportConfig.sheetHeightMm}mm`;

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSvg = (onlyCurrentSheet: boolean) => {
    const svg = generatePackedSheetSvg(
      packingResult.packedParts,
      exportConfig,
      onlyCurrentSheet ? currentSheetIndex : undefined
    );
    const suffix = onlyCurrentSheet
      ? `_sheet${currentSheetIndex + 1}of${packingResult.sheetCount}`
      : `_all_${packingResult.sheetCount}sheets`;
    triggerDownload(svg, `${baseName}${suffix}.svg`, 'image/svg+xml');
  };

  const handleExportDxf = (onlyCurrentSheet: boolean) => {
    const dxf = generatePackedSheetDxf(
      packingResult.packedParts,
      exportConfig,
      onlyCurrentSheet ? currentSheetIndex : undefined
    );
    const suffix = onlyCurrentSheet
      ? `_sheet${currentSheetIndex + 1}of${packingResult.sheetCount}`
      : `_all_${packingResult.sheetCount}sheets`;
    triggerDownload(dxf, `${baseName}${suffix}.dxf`, 'application/dxf');
  };

  const overrideCount = Object.keys(partOverrides).length;
  const labelOverrideCount = Object.keys(labelOverrides).length;

  return (
    <div className="space-y-4">
      {/* Section 1: Sheet Dimensions & Compaction */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Maximize className="w-3.5 h-3.5 text-amber-400" />
            1. Sheet Size & Compaction
          </h3>
          <span className="text-[11px] font-mono text-amber-300 font-semibold">
            {packingResult.sheetCount}{' '}
            {packingResult.sheetCount === 1 ? 'Sheet' : 'Sheets'}
          </span>
        </div>

        <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-3">
          {/* Preset Sheet Sizes */}
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1.5">
              Laser Bed / Material Sheet Preset:
            </label>
            <div className="space-y-1">
              {SHEET_SIZE_PRESETS.map((preset) => {
                const isActive = exportConfig.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => selectExportSheetPreset(preset.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs transition cursor-pointer ${
                      isActive
                        ? 'bg-amber-500/15 border-amber-500/70 text-amber-200 font-medium'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span className="truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Sheet Width & Height (mm) */}
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="text-[11px] text-zinc-400">
              Custom Sheet Dimensions (mm):
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-zinc-950 border border-zinc-800 rounded-md p-2">
                <label className="block text-[10px] uppercase text-zinc-500">
                  Width (X mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={3000}
                  step={10}
                  value={exportConfig.sheetWidthMm}
                  onChange={(e) =>
                    updateExportConfig({
                      sheetWidthMm: Math.max(50, Number(e.target.value) || 100),
                    })
                  }
                  className="w-full bg-transparent font-mono text-sm font-bold text-amber-300 focus:outline-none mt-0.5"
                />
              </div>
              <div className="bg-zinc-950 border border-zinc-800 rounded-md p-2">
                <label className="block text-[10px] uppercase text-zinc-500">
                  Height (Y mm)
                </label>
                <input
                  type="number"
                  min={50}
                  max={3000}
                  step={10}
                  value={exportConfig.sheetHeightMm}
                  onChange={(e) =>
                    updateExportConfig({
                      sheetHeightMm: Math.max(50, Number(e.target.value) || 100),
                    })
                  }
                  className="w-full bg-transparent font-mono text-sm font-bold text-amber-300 focus:outline-none mt-0.5"
                />
              </div>
            </div>
          </div>

          {/* Sheet Edge Margin & Part Spacing */}
          <div className="pt-2 border-t border-zinc-800 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400 text-[11px]">
                Part Gap / Spacing
              </span>
              <span className="font-mono text-amber-300 text-[11px]">
                {exportConfig.partSpacingMm} mm
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={exportConfig.partSpacingMm}
              onChange={(e) =>
                updateExportConfig({ partSpacingMm: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-zinc-400 text-[11px]">
                Sheet Border Margin
              </span>
              <span className="font-mono text-zinc-300 text-[11px]">
                {exportConfig.marginMm} mm
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={exportConfig.marginMm}
              onChange={(e) =>
                updateExportConfig({ marginMm: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Auto-Rotate 90° Optimization & Include Connector Beams */}
          <div className="pt-2 border-t border-zinc-800 space-y-2 text-xs">
            <label className="flex items-center justify-between text-zinc-300 cursor-pointer">
              <span className="flex items-center gap-1.5 text-[11px]">
                <RotateCw className="w-3.5 h-3.5 text-amber-400" />
                Auto-Rotate 90° to Compact Area
              </span>
              <input
                type="checkbox"
                checked={exportConfig.allowRotation90}
                onChange={(e) =>
                  updateExportConfig({ allowRotation90: e.target.checked })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between text-zinc-300 cursor-pointer">
              <span className="flex items-center gap-1.5 text-[11px]">
                <GitCommitVertical className="w-3.5 h-3.5 text-fuchsia-400" />
                Include Connector Beams ({beamCutProfiles.length})
              </span>
              <input
                type="checkbox"
                checked={exportConfig.includeBeams}
                onChange={(e) =>
                  updateExportConfig({ includeBeams: e.target.checked })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
            </label>

            <button
              onClick={resetPartOverrides}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer mt-1"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              {overrideCount > 0
                ? `Re-Optimize & Reset (${overrideCount} moved)`
                : 'Auto-Compact All Shapes'}
            </button>
          </div>
        </div>
      </div>

      <div className="h-px bg-zinc-800/80" />

      {/* Section 2: Cutting vs. Engraving & Laser Colors */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-amber-400" />
          2. Cutting vs. Engraving Colors
        </h3>

        <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-3">
          {/* Cutting Colors */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-300 flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-red-400" />
              Laser Cutting Paths:
            </div>

            <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs">
              <span className="text-zinc-300 text-[11px]">
                Outer Cut & Connector Beams
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-zinc-500">
                  {exportConfig.outerCutColor.toUpperCase()}
                </span>
                <input
                  type="color"
                  value={exportConfig.outerCutColor}
                  onChange={(e) =>
                    updateExportConfig({ outerCutColor: e.target.value })
                  }
                  className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs">
              <span className="text-zinc-300 text-[11px]">
                Inner Holes & Beam Slots Cut
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-zinc-500">
                  {exportConfig.innerCutColor.toUpperCase()}
                </span>
                <input
                  type="color"
                  value={exportConfig.innerCutColor}
                  onChange={(e) =>
                    updateExportConfig({ innerCutColor: e.target.value })
                  }
                  className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Engraving Toggles & Colors */}
          <div className="pt-2 border-t border-zinc-800 space-y-2.5">
            <div className="text-[11px] font-medium text-zinc-300">
              Laser Engraving / Scoring Options:
            </div>

            {/* Engrave Layer & Beam Numbers */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-md p-2 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportConfig.includeLayerNumbers}
                    onChange={(e) =>
                      updateExportConfig({
                        includeLayerNumbers: e.target.checked,
                      })
                    }
                    className="accent-amber-500 rounded cursor-pointer"
                  />
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    <Hash className="w-3 h-3 text-amber-400" />
                    Engrave Layer & Beam IDs
                  </span>
                </label>

                {exportConfig.includeLayerNumbers && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {exportConfig.engraveLabelColor.toUpperCase()}
                    </span>
                    <input
                      type="color"
                      value={exportConfig.engraveLabelColor}
                      onChange={(e) =>
                        updateExportConfig({
                          engraveLabelColor: e.target.value,
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                      title="Engrave Label Color"
                    />
                  </div>
                )}
              </div>

              {exportConfig.includeLayerNumbers && (
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-zinc-900">
                  <span className="text-zinc-400">Label Text Size:</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={2}
                      max={10}
                      step={0.5}
                      value={exportConfig.labelFontSizeMm}
                      onChange={(e) =>
                        updateExportConfig({
                          labelFontSizeMm: Number(e.target.value),
                        })
                      }
                      className="w-24 accent-amber-500 cursor-pointer"
                    />
                    <span className="font-mono text-amber-300 w-10 text-right">
                      {exportConfig.labelFontSizeMm.toFixed(1)}mm
                    </span>
                  </div>
                </div>
              )}

              {exportConfig.includeLayerNumbers && (
                <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-zinc-900">
                  <span className="flex items-center gap-1 text-zinc-500">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    Auto-placed clear of holes
                  </span>
                  {labelOverrideCount > 0 && (
                    <button
                      onClick={resetLabelOverrides}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
                      title="Return all labels to their auto-placed positions clear of holes"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset {labelOverrideCount}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Engrave Next-Layer Glue Alignment Ghost */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-md p-2">
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportConfig.includeAlignmentGhost}
                    onChange={(e) =>
                      updateExportConfig({
                        includeAlignmentGhost: e.target.checked,
                      })
                    }
                    className="accent-amber-500 rounded cursor-pointer"
                  />
                  <span className="flex items-center gap-1 text-[11px] font-medium">
                    <Compass className="w-3 h-3 text-emerald-400" />
                    Engrave Glue Alignment Marks
                  </span>
                </label>

                {exportConfig.includeAlignmentGhost && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-zinc-500">
                      {exportConfig.engraveAlignColor.toUpperCase()}
                    </span>
                    <input
                      type="color"
                      value={exportConfig.engraveAlignColor}
                      onChange={(e) =>
                        updateExportConfig({
                          engraveAlignColor: e.target.value,
                        })
                      }
                      className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                      title="Alignment Ghost Engrave Color"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="h-px bg-zinc-800/80" />

      {/* Section 3: Download 1:1 mm Vector Files */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5 text-amber-400" />
          3. Export 1:1 mm Cut Files
        </h3>

        <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
          <div className="text-[11px] text-zinc-400">
            Export All Sheets ({packingResult.sheetCount}{' '}
            {packingResult.sheetCount === 1 ? 'sheet' : 'sheets'}):
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleExportSvg(false)}
              disabled={layers.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs shadow transition disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export All .SVG
            </button>

            <button
              onClick={() => handleExportDxf(false)}
              disabled={layers.length === 0}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 font-semibold text-xs transition disabled:opacity-40 cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5 text-sky-400" />
              Export All .DXF
            </button>
          </div>

          {packingResult.sheetCount > 1 && (
            <div className="pt-2 border-t border-zinc-800 space-y-1.5">
              <div className="text-[11px] text-zinc-400">
                Or Export Current Sheet Only (Sheet #{currentSheetIndex + 1}):
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleExportSvg(true)}
                  className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-amber-300 text-xs font-medium transition cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Sheet #{currentSheetIndex + 1} .SVG
                </button>
                <button
                  onClick={() => handleExportDxf(true)}
                  className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-zinc-950 hover:bg-zinc-800 border border-zinc-700 text-sky-300 text-xs font-medium transition cursor-pointer"
                >
                  <FileCode className="w-3 h-3" />
                  Sheet #{currentSheetIndex + 1} .DXF
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
