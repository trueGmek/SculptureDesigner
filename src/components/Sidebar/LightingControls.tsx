import React from 'react';
import { Sun, Sparkles, Layers, RotateCw, Eye } from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';
import { LightingSettings } from '../../types/sculpture';

export const LightingControls: React.FC = () => {
  const lighting = useSculptureStore((s) => s.lighting);
  const layers = useSculptureStore((s) => s.layers);
  const updateLighting = useSculptureStore((s) => s.updateLighting);

  const presets: Array<{
    id: LightingSettings['environmentPreset'];
    label: string;
    color: string;
    intensity: number;
    ambient: number;
  }> = [
    {
      id: 'warm-gallery',
      label: 'Warm Gallery',
      color: '#fff3db',
      intensity: 2.5,
      ambient: 0.55,
    },
    {
      id: 'studio',
      label: 'Neutral Studio',
      color: '#ffffff',
      intensity: 2.2,
      ambient: 0.7,
    },
    {
      id: 'dramatic',
      label: 'Dramatic Spot',
      color: '#ffdfa8',
      intensity: 3.4,
      ambient: 0.2,
    },
    {
      id: 'daylight',
      label: 'Daylight Loft',
      color: '#f8fafc',
      intensity: 2.3,
      ambient: 0.85,
    },
  ];

  return (
    <div className="space-y-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
        <Sun className="w-3.5 h-3.5 text-amber-400" />
        4. Studio Lighting & Inspection
      </h3>

      {/* Lighting Environment Presets */}
      <div>
        <label className="block text-[11px] text-zinc-400 mb-1.5">
          Lighting Atmosphere:
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((p) => {
            const active = lighting.environmentPreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() =>
                  updateLighting({
                    environmentPreset: p.id,
                    lightColor: p.color,
                    intensity: p.intensity,
                    ambientIntensity: p.ambient,
                  })
                }
                className={`px-2.5 py-2 rounded-md border text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Key Light Direction & Shadows */}
      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
        <div className="text-xs font-medium text-zinc-300 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Key Spotlight Position
          </span>
          <input
            type="color"
            value={lighting.lightColor}
            onChange={(e) => updateLighting({ lightColor: e.target.value })}
            className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
            title="Spotlight Color Temperature"
          />
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400 text-[11px]">Orbit Angle</span>
            <span className="font-mono text-zinc-300 text-[11px]">
              {lighting.azimuth}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            value={lighting.azimuth}
            onChange={(e) =>
              updateLighting({ azimuth: Number(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />

          <div className="flex items-center justify-between">
            <span className="text-zinc-400 text-[11px]">Elevation Height</span>
            <span className="font-mono text-zinc-300 text-[11px]">
              {lighting.elevation}°
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={88}
            value={lighting.elevation}
            onChange={(e) =>
              updateLighting({ elevation: Number(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />

          <div className="flex items-center justify-between">
            <span className="text-zinc-400 text-[11px]">Light Intensity</span>
            <span className="font-mono text-zinc-300 text-[11px]">
              {lighting.intensity.toFixed(1)}x
            </span>
          </div>
          <input
            type="range"
            min={0.4}
            max={4.5}
            step={0.1}
            value={lighting.intensity}
            onChange={(e) =>
              updateLighting({ intensity: Number(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Physical Assembly Inspection: Explode & Peeler */}
      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
        <div className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          Sculpture Assembly Inspection
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400 text-[11px]">Explode Layers</span>
            <span className="font-mono text-amber-300 text-[11px]">
              {(lighting.explodeFactor * 100).toFixed(0)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={2.0}
            step={0.05}
            value={lighting.explodeFactor}
            onChange={(e) =>
              updateLighting({ explodeFactor: Number(e.target.value) })
            }
            className="w-full accent-amber-500 cursor-pointer"
          />

          <div className="flex items-center justify-between pt-1">
            <span className="text-zinc-400 text-[11px]">Stack Build Step</span>
            <span className="font-mono text-sky-300 text-[11px]">
              Layer 1 → {lighting.maxVisibleLayer}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={Math.max(1, layers.length)}
            value={lighting.maxVisibleLayer}
            onChange={(e) =>
              updateLighting({ maxVisibleLayer: Number(e.target.value) })
            }
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>

        {/* Toggle Buttons */}
        <div className="grid grid-cols-2 gap-1.5 pt-2">
          <button
            onClick={() =>
              updateLighting({ autoRotate: !lighting.autoRotate })
            }
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border text-[11px] font-medium transition cursor-pointer ${
              lighting.autoRotate
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            Turntable
          </button>

          <button
            onClick={() =>
              updateLighting({
                showWireframeEdges: !lighting.showWireframeEdges,
              })
            }
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border text-[11px] font-medium transition cursor-pointer ${
              lighting.showWireframeEdges
                ? 'bg-sky-500/20 border-sky-500/60 text-sky-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Eye className="w-3 h-3" />
            Cut Seams
          </button>
        </div>
      </div>
    </div>
  );
};
