import React, { useRef } from 'react';
import {
  Upload,
  Box,
  RotateCw,
  RotateCcw,
  Maximize,
  Axis3d,
  FlipVertical,
  Compass,
} from 'lucide-react';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { useSculptureStore } from '../../store/useSculptureStore';
import { SAMPLE_MODELS } from '../../engine/sampleModels';
import { SlicingAxis } from '../../types/sculpture';

function wrapAngle180(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return Math.round(a);
}

export const ModelControls: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sampleId = useSculptureStore((s) => s.sampleId);
  const customFileName = useSculptureStore((s) => s.customFileName);
  const transform = useSculptureStore((s) => s.transform);
  const boundingSize = useSculptureStore((s) => s.boundingSize);
  const loadSampleModel = useSculptureStore((s) => s.loadSampleModel);
  const loadCustomStlGeometry = useSculptureStore((s) => s.loadCustomStlGeometry);
  const updateTransform = useSculptureStore((s) => s.updateTransform);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const buffer = event.target?.result;
      if (buffer instanceof ArrayBuffer) {
        try {
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          loadCustomStlGeometry(geometry, file.name);
        } catch (err) {
          console.error('Failed to parse STL file:', err);
          alert('Could not parse STL file. Please check that it is a valid binary or ASCII STL.');
        }
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const rotateBy = (axis: 'rotateXDeg' | 'rotateYDeg' | 'rotateZDeg', delta: number) => {
    updateTransform({
      [axis]: wrapAngle180(transform[axis] + delta),
    });
  };

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Box className="w-3.5 h-3.5 text-amber-400" />
          1. 3D Model & Orientation
        </h3>
      </div>

      {/* STL Upload Dropzone / Button */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".stl"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-dashed border-zinc-700 hover:border-amber-500/70 bg-zinc-900/70 hover:bg-zinc-900 text-xs font-medium text-zinc-200 transition cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-amber-400" />
          {customFileName ? `Loaded: ${customFileName}` : 'Upload Custom .STL File'}
        </button>
      </div>

      {/* Built-in Sample Sculptures */}
      <div>
        <label className="block text-[11px] text-zinc-400 mb-1.5">
          Or Choose a Built-In Sample Sculpture:
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {SAMPLE_MODELS.map((sample) => {
            const active = sampleId === sample.id;
            return (
              <button
                key={sample.id}
                onClick={() => loadSampleModel(sample.id)}
                title={sample.description}
                className={`px-2.5 py-2 rounded-md text-xs text-left border transition cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 border-amber-500/70 text-amber-200 font-medium'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                <div className="truncate">{sample.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Target Height (mm) */}
      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300 flex items-center gap-1.5 font-medium">
            <Maximize className="w-3.5 h-3.5 text-sky-400" />
            Sculpture Height
          </span>
          <span className="font-mono text-amber-300 font-semibold">
            {transform.targetHeightMm} mm
          </span>
        </div>
        <input
          type="range"
          min={50}
          max={600}
          step={5}
          value={transform.targetHeightMm}
          onChange={(e) =>
            updateTransform({ targetHeightMm: Number(e.target.value) })
          }
          className="w-full accent-amber-500 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-zinc-500 font-mono">
          <span>W: {boundingSize.x.toFixed(0)}mm</span>
          <span>D: {boundingSize.y.toFixed(0)}mm</span>
          <span>H: {boundingSize.z.toFixed(0)}mm</span>
        </div>
      </div>

      {/* Model Orientation & Slicing Rotation */}
      <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300 font-medium flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-amber-400" />
            Model Orientation & Rotation
          </span>
          {(transform.rotateXDeg !== 0 ||
            transform.rotateYDeg !== 0 ||
            transform.rotateZDeg !== 0) && (
            <button
              onClick={() =>
                updateTransform({
                  rotateXDeg: 0,
                  rotateYDeg: 0,
                  rotateZDeg: 0,
                })
              }
              className="text-[11px] text-amber-400 hover:underline cursor-pointer"
            >
              Reset 0°
            </button>
          )}
        </div>

        {/* Quick STL Orientation Presets (Z-up vs Y-up, Upside down, Side) */}
        <div>
          <div className="text-[11px] text-zinc-400 mb-1.5">
            Quick Orientation Fix (CAD Up-Axis):
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() =>
                updateTransform({
                  slicingAxis: 'Z',
                  rotateXDeg: 0,
                  rotateYDeg: 0,
                  rotateZDeg: 0,
                })
              }
              className={`px-2 py-1.5 rounded border text-[11px] font-medium transition cursor-pointer ${
                transform.slicingAxis === 'Z' && transform.rotateXDeg === 0
                  ? 'bg-amber-500/20 border-amber-500/70 text-amber-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              Z-Up (Standard STL)
            </button>

            <button
              onClick={() =>
                updateTransform({
                  slicingAxis: 'Y',
                  rotateXDeg: 0,
                  rotateYDeg: 0,
                  rotateZDeg: 0,
                })
              }
              className={`px-2 py-1.5 rounded border text-[11px] font-medium transition cursor-pointer ${
                transform.slicingAxis === 'Y' && transform.rotateXDeg === 0
                  ? 'bg-amber-500/20 border-amber-500/70 text-amber-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              Y-Up (3D Mesh)
            </button>

            <button
              onClick={() =>
                updateTransform({
                  slicingAxis: 'X',
                  rotateXDeg: 0,
                  rotateYDeg: 0,
                  rotateZDeg: 0,
                })
              }
              className={`px-2 py-1.5 rounded border text-[11px] font-medium transition cursor-pointer ${
                transform.slicingAxis === 'X' && transform.rotateXDeg === 0
                  ? 'bg-amber-500/20 border-amber-500/70 text-amber-200'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              X-Up (Side Slice)
            </button>

            <button
              onClick={() => rotateBy('rotateXDeg', 180)}
              className="px-2 py-1.5 rounded border bg-zinc-950 border-zinc-800 hover:border-zinc-700 text-[11px] font-medium text-zinc-300 flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <FlipVertical className="w-3 h-3 text-amber-400" />
              Flip Upside-Down
            </button>
          </div>
        </div>

        {/* 90-Degree Step Rotation Buttons + Full -180 to +180 Sliders */}
        <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
          <div className="text-[11px] text-zinc-400">
            Rotate Model Around X / Y / Z (-180° to +180°):
          </div>

          {(
            [
              { label: 'X (Pitch)', key: 'rotateXDeg' as const, color: 'text-red-400' },
              { label: 'Y (Yaw)', key: 'rotateYDeg' as const, color: 'text-emerald-400' },
              { label: 'Z (Roll)', key: 'rotateZDeg' as const, color: 'text-sky-400' },
            ]
          ).map(({ label, key, color }) => (
            <div key={key} className="space-y-1 bg-zinc-950/70 p-2 rounded-md border border-zinc-800/70">
              <div className="flex items-center justify-between text-xs">
                <span className={`font-medium text-[11px] ${color}`}>{label}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => rotateBy(key, -90)}
                    className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-mono text-zinc-200 flex items-center gap-0.5 cursor-pointer"
                    title="Rotate -90°"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    90°
                  </button>
                  <button
                    onClick={() => rotateBy(key, 90)}
                    className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-mono text-zinc-200 flex items-center gap-0.5 cursor-pointer"
                    title="Rotate +90°"
                  >
                    <RotateCw className="w-2.5 h-2.5" />
                    90°
                  </button>
                  <input
                    type="number"
                    min={-180}
                    max={180}
                    value={transform[key]}
                    onChange={(e) =>
                      updateTransform({
                        [key]: Math.max(-180, Math.min(180, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-12 bg-zinc-900 border border-zinc-700 rounded px-1 py-0.5 text-right font-mono text-[11px] text-amber-300"
                  />
                </div>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={transform[key]}
                onChange={(e) =>
                  updateTransform({ [key]: Number(e.target.value) })
                }
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

