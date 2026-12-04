import React from 'react';
import { Layers, Palette, Ruler } from 'lucide-react';
import {
  MATERIAL_PRESETS,
  useSculptureStore,
} from '../../store/useSculptureStore';

export const SliceControls: React.FC<{ showSurfaceFinish?: boolean }> = ({
  showSurfaceFinish = true,
}) => {
  const selectedPresetId = useSculptureStore((s) => s.selectedPresetId);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const faceColor = useSculptureStore((s) => s.faceColor);
  const edgeColor = useSculptureStore((s) => s.edgeColor);
  const layers = useSculptureStore((s) => s.layers);
  const selectMaterialPreset = useSculptureStore((s) => s.selectMaterialPreset);
  const setLayerThicknessMm = useSculptureStore((s) => s.setLayerThicknessMm);
  const setCustomColors = useSculptureStore((s) => s.setCustomColors);

  const totalAreaCm2 = layers.reduce((acc, l) => acc + l.totalAreaMm2 / 100, 0);

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
        <Layers className="w-3.5 h-3.5 text-amber-400" />
        2. Sheet Material & Slicing
      </h3>

      {/* Material Preset Selector */}
      <div>
        <label className="block text-[11px] text-zinc-400 mb-1.5">
          Material Stock Preset:
        </label>
        <div className="space-y-1.5">
          {MATERIAL_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => selectMaterialPreset(preset.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-amber-200 font-medium'
                    : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-4 rounded-full border border-zinc-600 shadow-inner shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${preset.faceColor} 55%, ${preset.edgeColor} 55%)`,
                    }}
                  />
                  <span>{preset.name}</span>
                </div>
                <span className="font-mono text-[11px] text-zinc-400">
                  {preset.defaultThicknessMm}mm
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Sheet Thickness Slider */}
      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300 font-medium flex items-center gap-1.5">
            <Ruler className="w-3.5 h-3.5 text-amber-400" />
            Sheet Thickness
          </span>
          <span className="font-mono font-bold text-amber-300">
            {layerThicknessMm.toFixed(1)} mm
          </span>
        </div>
        <input
          type="range"
          min={1.5}
          max={20}
          step={0.5}
          value={layerThicknessMm}
          onChange={(e) => setLayerThicknessMm(Number(e.target.value))}
          className="w-full accent-amber-500 cursor-pointer"
        />

        {/* Quick Stats Summary */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800 text-xs">
          <div className="bg-zinc-950/80 rounded p-2 border border-zinc-800/80">
            <div className="text-[10px] uppercase text-zinc-500">Total Layers</div>
            <div className="font-mono text-sm font-bold text-white mt-0.5">
              {layers.length} slices
            </div>
          </div>
          <div className="bg-zinc-950/80 rounded p-2 border border-zinc-800/80">
            <div className="text-[10px] uppercase text-zinc-500">Material Area</div>
            <div className="font-mono text-sm font-bold text-sky-300 mt-0.5">
              {(totalAreaCm2 / 10000).toFixed(2)} m²
            </div>
          </div>
        </div>
      </div>

      {/* Surface & Laser-Cut Edge Color Pickers (relevant in 3D Physical Studio) */}
      {showSurfaceFinish && (
        <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2">
          <div className="text-xs text-zinc-300 font-medium flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            Surface & Cut-Edge Finish
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs cursor-pointer">
              <input
                type="color"
                value={faceColor}
                onChange={(e) => setCustomColors(e.target.value, edgeColor)}
                className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
              />
              <span className="text-zinc-300 text-[11px]">Top Face</span>
            </label>
            <label className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs cursor-pointer">
              <input
                type="color"
                value={edgeColor}
                onChange={(e) => setCustomColors(faceColor, e.target.value)}
                className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
              />
              <span className="text-zinc-300 text-[11px]">Cut Edge</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
