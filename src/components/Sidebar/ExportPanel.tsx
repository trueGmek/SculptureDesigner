import React, { useState } from 'react';
import { Download, FileCode, Hash, Compass } from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';
import { generateSvgExport } from '../../engine/exporters/svgExporter';
import { generateDxfExport } from '../../engine/exporters/dxfExporter';

export const ExportPanel: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const boundingSize = useSculptureStore((s) => s.boundingSize);
  const sampleId = useSculptureStore((s) => s.sampleId);
  const customFileName = useSculptureStore((s) => s.customFileName);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);

  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeGhost, setIncludeGhost] = useState(true);
  const [columns, setColumns] = useState(6);

  const baseName = (customFileName?.replace(/\.stl$/i, '') || sampleId) +
    `_${layers.length}layers_${layerThicknessMm}mm`;

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSvg = () => {
    const svg = generateSvgExport(
      layers,
      { width: boundingSize.x, depth: boundingSize.y },
      {
        includeLayerNumbers: includeNumbers,
        includeAlignmentGhost: includeGhost,
        columns,
        paddingMm: 8,
        beamProfiles: beamConfig.enabled ? beamCutProfiles : [],
      }
    );
    triggerDownload(svg, `${baseName}.svg`, 'image/svg+xml');
  };

  const handleExportDxf = () => {
    const dxf = generateDxfExport(
      layers,
      { width: boundingSize.x, depth: boundingSize.y },
      {
        includeLayerNumbers: includeNumbers,
        includeAlignmentGhost: includeGhost,
        columns,
        paddingMm: 8,
        beamProfiles: beamConfig.enabled ? beamCutProfiles : [],
      }
    );
    triggerDownload(dxf, `${baseName}.dxf`, 'application/dxf');
  };

  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
        <Download className="w-3.5 h-3.5 text-amber-400" />
        5. Fabrication Export (1:1 mm)
      </h3>

      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeNumbers}
              onChange={(e) => setIncludeNumbers(e.target.checked)}
              className="accent-amber-500 rounded cursor-pointer"
            />
            <span className="flex items-center gap-1 text-[11px]">
              <Hash className="w-3 h-3 text-amber-400" />
              Engrave Layer Numbers
            </span>
          </label>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeGhost}
              onChange={(e) => setIncludeGhost(e.target.checked)}
              className="accent-amber-500 rounded cursor-pointer"
            />
            <span className="flex items-center gap-1 text-[11px]">
              <Compass className="w-3 h-3 text-emerald-400" />
              Next-Layer Glue Alignment Marks
            </span>
          </label>
        </div>

        <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800">
          <span className="text-zinc-400 text-[11px]">Sheet Grid Columns</span>
          <input
            type="number"
            min={1}
            max={20}
            value={columns}
            onChange={(e) => setColumns(Math.max(1, Number(e.target.value)))}
            className="w-14 bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-right font-mono text-xs text-zinc-200"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            onClick={handleExportSvg}
            disabled={layers.length === 0}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs shadow transition disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .SVG
          </button>

          <button
            onClick={handleExportDxf}
            disabled={layers.length === 0}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-100 font-semibold text-xs transition disabled:opacity-40 cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-sky-400" />
            Export .DXF
          </button>
        </div>
      </div>
    </div>
  );
};
