import React from 'react';
import {
  Wand2,
  Plus,
  Trash2,
  RotateCw,
  GitCommitVertical,
  Eye,
  Move3d,
} from 'lucide-react';
import { useSculptureStore } from '../../store/useSculptureStore';

export const BeamControls: React.FC = () => {
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beams = useSculptureStore((s) => s.beams);
  const layers = useSculptureStore((s) => s.layers);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const selectedBeamId = useSculptureStore((s) => s.selectedBeamId);

  const updateBeamConfig = useSculptureStore((s) => s.updateBeamConfig);
  const setSelectedBeamId = useSculptureStore((s) => s.setSelectedBeamId);
  const autoPlaceBeams = useSculptureStore((s) => s.autoPlaceBeams);
  const addBeam = useSculptureStore((s) => s.addBeam);
  const updateBeam = useSculptureStore((s) => s.updateBeam);
  const removeBeam = useSculptureStore((s) => s.removeBeam);

  const selectedBeam =
    beams.find((b) => b.id === selectedBeamId) || beams[0] || null;

  // Compute selected beam's vertical 3D World Y position (mm) to match the 3D TransformControls gizmo
  const selectedBeamWorldY = (() => {
    if (!selectedBeam) return 0;
    const startLayerObj =
      layers.find((l) => l.index === selectedBeam.startLayer) || layers[0];
    const zStartBottom = startLayerObj
      ? startLayerObj.zHeight - layerThicknessMm * 0.5
      : 0;
    const spanCount = Math.max(
      2,
      selectedBeam.endLayer - selectedBeam.startLayer + 1
    );
    const totalLen = spanCount * layerThicknessMm;
    return Math.round(zStartBottom + totalLen * 0.5);
  })();

  const handleWorldYChange = (newWorldY: number) => {
    if (!selectedBeam || layers.length === 0) return;
    const spanLen = selectedBeam.endLayer - selectedBeam.startLayer;
    const dy = newWorldY - selectedBeamWorldY;
    const dLayers = Math.round(dy / layerThicknessMm);
    if (dLayers === 0) return;
    const clampedStart = Math.max(
      1,
      Math.min(layers.length - spanLen, selectedBeam.startLayer + dLayers)
    );
    const clampedEnd = Math.min(layers.length, clampedStart + spanLen);
    updateBeam(selectedBeam.id, {
      startLayer: clampedStart,
      endLayer: clampedEnd,
    });
  };

  return (
    <div className="space-y-3">
      {/* Header & Enable Toggle */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <GitCommitVertical className="w-3.5 h-3.5 text-amber-400" />
          3. Connector Beams (Spines)
        </h3>
        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={beamConfig.enabled}
            onChange={(e) => updateBeamConfig({ enabled: e.target.checked })}
            className="accent-amber-500 rounded cursor-pointer"
          />
          <span className="text-[11px] text-zinc-300 font-medium">Enable</span>
        </label>
      </div>

      {beamConfig.enabled && (
        <div className="bg-zinc-900/70 border border-zinc-800/80 rounded-lg p-3 space-y-3">
          <div className="flex items-start gap-2 bg-zinc-950/80 border border-zinc-800/80 rounded-md p-2 text-[11px] text-zinc-300">
            <Move3d className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Click any <strong>Beam</strong> in the 3D viewport and drag its{' '}
              <strong>3D arrows</strong> to move it inside the sculpture.
            </span>
          </div>

          {/* Auto-Place & Add Beam Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={autoPlaceBeams}
              className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 text-xs font-medium transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              Auto-Route
            </button>
            <button
              onClick={addBeam}
              className="flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Add Beam
            </button>
          </div>

          {/* Global Beam Width & 3D Visibility */}
          <div className="space-y-2 pt-1 border-t border-zinc-800/80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400 text-[11px]">
                Beam Width (W × {layerThicknessMm}mm)
              </span>
              <span className="font-mono text-amber-300 text-[11px]">
                {beamConfig.beamWidthMm.toFixed(1)} mm
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={25}
              step={1}
              value={beamConfig.beamWidthMm}
              onChange={(e) =>
                updateBeamConfig({ beamWidthMm: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />

            <div className="flex items-center justify-between text-xs pt-0.5">
              <span className="text-zinc-400 text-[11px]">
                Slot Kerf / Clearance
              </span>
              <span className="font-mono text-zinc-300 text-[11px]">
                +{beamConfig.clearanceMm.toFixed(2)} mm
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.4}
              step={0.05}
              value={beamConfig.clearanceMm}
              onChange={(e) =>
                updateBeamConfig({ clearanceMm: Number(e.target.value) })
              }
              className="w-full accent-amber-500 cursor-pointer"
            />

            <button
              onClick={() =>
                updateBeamConfig({ showBeamsIn3D: !beamConfig.showBeamsIn3D })
              }
              className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded border text-[11px] font-medium transition cursor-pointer ${
                beamConfig.showBeamsIn3D
                  ? 'bg-emerald-950/60 border-emerald-700/80 text-emerald-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {beamConfig.showBeamsIn3D
                ? 'Showing 3D Connector Beams in Viewport'
                : '3D Connector Beams Hidden'}
            </button>
          </div>

          {/* Compact Selectable Beam Pills */}
          {beams.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-800/80">
              <div className="text-[11px] text-zinc-400 flex items-center justify-between">
                <span>Select Beam to Move in 3D:</span>
                <span className="font-mono text-zinc-500">
                  {beams.length} active
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {beams.map((beam) => {
                  const isSel = selectedBeam?.id === beam.id;
                  return (
                    <button
                      key={beam.id}
                      onClick={() => setSelectedBeamId(beam.id)}
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                        isSel
                          ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-sm'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <span>Beam {beam.id}</span>
                      <span
                        className={`text-[10px] font-normal ${
                          isSel ? 'text-zinc-900' : 'text-zinc-500'
                        }`}
                      >
                        ({beam.validLayers.length}L)
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Inspector for the Selected Beam Only */}
              {selectedBeam && (
                <div className="bg-zinc-950/90 border border-amber-500/40 rounded-md p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono flex items-center gap-1.5">
                      <Move3d className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-bold text-amber-300">
                        BEAM {selectedBeam.id}
                      </span>
                      <span className="text-zinc-500 text-[10px]">
                        ({selectedBeam.validLayers.length} valid layers)
                      </span>
                    </div>

                    <button
                      onClick={() => removeBeam(selectedBeam.id)}
                      className="p-1 rounded hover:bg-red-950/60 text-zinc-400 hover:text-red-400 transition cursor-pointer"
                      title="Delete Selected Beam"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Unity-Style Compact Transform Inspector (World X, Y=Up, Z=Slice Plane Depth) */}
                  <div className="space-y-1.5 pt-1.5 border-t border-zinc-900">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Transform
                    </div>

                    {/* Position Row: X | Y | Z */}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-zinc-300 w-14 shrink-0">
                        Position
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 flex-1 font-mono">
                        <label
                          className="flex items-center gap-1"
                          title="X Position (mm)"
                        >
                          <span className="text-red-400 font-semibold text-[10px]">
                            X
                          </span>
                          <input
                            type="number"
                            step={1}
                            value={selectedBeam.x}
                            onChange={(e) =>
                              updateBeam(selectedBeam.id, {
                                x: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full min-w-0 bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded px-1 py-0.5 text-right text-[11px] text-zinc-100 focus:outline-none"
                          />
                        </label>

                        <label
                          className="flex items-center gap-1"
                          title="Y Vertical Height Position (mm) — shifts beam layer span up/down"
                        >
                          <span className="text-emerald-400 font-semibold text-[10px]">
                            Y
                          </span>
                          <input
                            type="number"
                            step={layerThicknessMm}
                            value={selectedBeamWorldY}
                            onChange={(e) =>
                              handleWorldYChange(Number(e.target.value) || 0)
                            }
                            className="w-full min-w-0 bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded px-1 py-0.5 text-right text-[11px] text-zinc-100 focus:outline-none"
                          />
                        </label>

                        <label
                          className="flex items-center gap-1"
                          title="Z Horizontal Slice-Plane Position (mm)"
                        >
                          <span className="text-sky-400 font-semibold text-[10px]">
                            Z
                          </span>
                          <input
                            type="number"
                            step={1}
                            value={selectedBeam.y}
                            onChange={(e) =>
                              updateBeam(selectedBeam.id, {
                                y: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full min-w-0 bg-zinc-900 border border-zinc-700 focus:border-amber-500 rounded px-1 py-0.5 text-right text-[11px] text-zinc-100 focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Rotation Row: X | Y | Z */}
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-zinc-300 w-14 shrink-0">
                        Rotation
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 flex-1 font-mono">
                        <label
                          className="flex items-center gap-1 opacity-55"
                          title="Beam is vertical (X rotation locked to 0°)"
                        >
                          <span className="text-red-400 font-semibold text-[10px]">
                            X
                          </span>
                          <input
                            type="number"
                            value={0}
                            disabled
                            className="w-full min-w-0 bg-zinc-900/60 border border-zinc-800 rounded px-1 py-0.5 text-right text-[11px] text-zinc-500 cursor-not-allowed"
                          />
                        </label>

                        <label
                          className="flex items-center gap-1"
                          title="Y Rotation around vertical spine axis (0° or 90° slot orientation)"
                        >
                          <span className="text-emerald-400 font-semibold text-[10px]">
                            Y
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateBeam(selectedBeam.id, {
                                angleDeg: selectedBeam.angleDeg === 0 ? 90 : 0,
                              })
                            }
                            className="w-full min-w-0 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-amber-500/70 rounded px-1 py-0.5 text-right text-[11px] text-amber-300 font-semibold transition cursor-pointer flex items-center justify-between"
                          >
                            <RotateCw className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <span>{selectedBeam.angleDeg}°</span>
                          </button>
                        </label>

                        <label
                          className="flex items-center gap-1 opacity-55"
                          title="Beam is vertical (Z rotation locked to 0°)"
                        >
                          <span className="text-sky-400 font-semibold text-[10px]">
                            Z
                          </span>
                          <input
                            type="number"
                            value={0}
                            disabled
                            className="w-full min-w-0 bg-zinc-900/60 border border-zinc-800 rounded px-1 py-0.5 text-right text-[11px] text-zinc-500 cursor-not-allowed"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Layer Span */}
                  <div className="flex items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-zinc-900">
                    <span className="text-zinc-400">Layer Span:</span>
                    <div className="flex items-center gap-1 font-mono">
                      <input
                        type="number"
                        min={1}
                        max={selectedBeam.endLayer}
                        value={selectedBeam.startLayer}
                        onChange={(e) =>
                          updateBeam(selectedBeam.id, {
                            startLayer: Number(e.target.value) || 1,
                          })
                        }
                        className="w-12 bg-zinc-900 border border-zinc-800 rounded px-1 py-0.5 text-center text-zinc-200"
                      />
                      <span className="text-zinc-500">→</span>
                      <input
                        type="number"
                        min={selectedBeam.startLayer}
                        max={layers.length}
                        value={selectedBeam.endLayer}
                        onChange={(e) =>
                          updateBeam(selectedBeam.id, {
                            endLayer: Number(e.target.value) || layers.length,
                          })
                        }
                        className="w-12 bg-zinc-900 border border-zinc-800 rounded px-1 py-0.5 text-center text-zinc-200"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
