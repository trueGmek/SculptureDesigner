import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  OrbitControls,
  ContactShadows,
  GizmoHelper,
  GizmoViewport,
} from '@react-three/drei';
import * as THREE from 'three';
import { useSculptureStore } from '../../store/useSculptureStore';
import { LightingSettings } from '../../types/sculpture';
import { ExtrudedSliceMesh } from './ExtrudedSliceMesh';
import {
  ConnectorBeamMesh3D,
  BeamWorldTransformGizmo,
} from './ConnectorBeamMesh3D';

/**
 * Generates procedural wood-grain / cardboard fiber texture on an HTML5 canvas
 */
function createProceduralSurfaceTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wood/paper grain lines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 2) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.04 + y * 0.1) * 1.8);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.03, 0.03);
  return tex;
}

export const InspectionStudioCanvas: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const boundingSize = useSculptureStore((s) => s.boundingSize);
  const faceColor = useSculptureStore((s) => s.faceColor);
  const edgeColor = useSculptureStore((s) => s.edgeColor);
  const materialRoughness = useSculptureStore((s) => s.materialRoughness);
  const selectedLayerIndex = useSculptureStore((s) => s.selectedLayerIndex);
  const setSelectedLayerIndex = useSculptureStore((s) => s.setSelectedLayerIndex);
  const lighting = useSculptureStore((s) => s.lighting);
  const updateLighting = useSculptureStore((s) => s.updateLighting);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beams = useSculptureStore((s) => s.beams);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);
  const selectedBeamId = useSculptureStore((s) => s.selectedBeamId);
  const setSelectedBeamId = useSculptureStore((s) => s.setSelectedBeamId);
  const updateBeam = useSculptureStore((s) => s.updateBeam);

  const handleMoveBeam = (
    beamId: string,
    newX: number,
    newY: number,
    newStartLayer?: number,
    newEndLayer?: number
  ) => {
    const patch: Record<string, number> = { x: newX, y: newY };
    if (newStartLayer !== undefined) patch.startLayer = newStartLayer;
    if (newEndLayer !== undefined) patch.endLayer = newEndLayer;
    updateBeam(beamId, patch);
  };

  // Compute key light 3D coordinates from spherical azimuth & elevation
  const lightPosition = useMemo<[number, number, number]>(() => {
    const r = 340;
    const azRad = THREE.MathUtils.degToRad(lighting.azimuth);
    const elRad = THREE.MathUtils.degToRad(lighting.elevation);
    const x = r * Math.cos(elRad) * Math.cos(azRad);
    const y = r * Math.sin(elRad);
    const z = r * Math.cos(elRad) * Math.sin(azRad);
    return [x, y, z];
  }, [lighting.azimuth, lighting.elevation]);

  const { faceMaterial, edgeMaterial, highlightMaterial } = useMemo(() => {
    const surfaceTex = createProceduralSurfaceTexture(faceColor);

    const faceMat = new THREE.MeshStandardMaterial({
      color: faceColor,
      map: surfaceTex,
      roughness: materialRoughness,
      metalness: 0.03,
    });

    const edgeMat = new THREE.MeshStandardMaterial({
      color: edgeColor,
      roughness: Math.min(1, materialRoughness + 0.12),
      metalness: 0.02,
    });

    const highMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#78350f',
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });

    return {
      faceMaterial: faceMat,
      edgeMaterial: edgeMat,
      highlightMaterial: highMat,
    };
  }, [faceColor, edgeColor, materialRoughness]);

  const bgColors: Record<LightingSettings['environmentPreset'], string> = {
    studio: '#131418',
    'warm-gallery': '#171311',
    dramatic: '#070709',
    daylight: '#1e242b',
  };

  const visibleLayers = useMemo(
    () => layers.filter((l) => l.index <= lighting.maxVisibleLayer),
    [layers, lighting.maxVisibleLayer]
  );

  return (
    <div className="relative w-full h-full bg-zinc-950">
      <Canvas
        shadows
        camera={{ position: [210, 175, 220], fov: 38, near: 1, far: 3000 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color
          attach="background"
          args={[bgColors[lighting.environmentPreset] || '#121215']}
        />

        {/* Studio / Gallery Lighting Setup */}
        <ambientLight
          intensity={lighting.ambientIntensity}
          color={
            lighting.environmentPreset === 'warm-gallery'
              ? '#ffedd5'
              : lighting.environmentPreset === 'daylight'
              ? '#e0f2fe'
              : '#ffffff'
          }
        />

        <hemisphereLight
          args={[
            lighting.environmentPreset === 'warm-gallery' ? '#fef3c7' : '#e2e8f0',
            '#1c1917',
            lighting.ambientIntensity * 0.65,
          ]}
        />

        {/* Controllable Key Spotlight / Directional Light with High-Res Shadows */}
        <directionalLight
          position={lightPosition}
          intensity={lighting.intensity}
          color={lighting.lightColor}
          castShadow={lighting.showShadows}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={20}
          shadow-camera-far={900}
          shadow-camera-left={-220}
          shadow-camera-right={220}
          shadow-camera-top={260}
          shadow-camera-bottom={-60}
          shadow-bias={-0.0005}
        />

        {/* Rim / Back Fill Light for depth separation */}
        <directionalLight
          position={[-lightPosition[0] * 0.7, 110, -lightPosition[2] * 0.7]}
          intensity={lighting.intensity * 0.25}
          color={
            lighting.environmentPreset === 'dramatic' ? '#38bdf8' : '#cbd5e1'
          }
        />

        {/* Visual Light Source Orb Indicator */}
        <mesh position={lightPosition}>
          <sphereGeometry args={[4, 16, 16]} />
          <meshBasicMaterial color={lighting.lightColor} />
        </mesh>

        {/* Stacked Physical Extruded Sculpture + Connector Beam Spines */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          {beamConfig.enabled &&
            beamConfig.showBeamsIn3D &&
            beams.map((beam, idx) => {
              const profile = beamCutProfiles[idx];
              if (!profile) return null;
              return (
                <ConnectorBeamMesh3D
                  key={`beam-${beam.id}`}
                  beam={beam}
                  profile={profile}
                  layers={layers}
                  layerThicknessMm={layerThicknessMm}
                  faceMaterial={faceMaterial}
                  edgeMaterial={edgeMaterial}
                  isSelected={beam.id === selectedBeamId}
                  onSelect={setSelectedBeamId}
                  onMoveBeam={handleMoveBeam}
                />
              );
            })}

          {visibleLayers.map((layer) => (
            <ExtrudedSliceMesh
              key={layer.index}
              layer={layer}
              faceMaterial={faceMaterial}
              edgeMaterial={edgeMaterial}
              highlightMaterial={highlightMaterial}
              isSelected={layer.index === selectedLayerIndex}
              explodeFactor={lighting.explodeFactor}
              showWireframeEdges={lighting.showWireframeEdges}
              onSelect={setSelectedLayerIndex}
            />
          ))}
        </group>

        {/* Top-Level World-Space Transform Gizmo for the Selected Beam */}
        {beamConfig.enabled &&
          beamConfig.showBeamsIn3D &&
          (() => {
            const selIdx = beams.findIndex((b) => b.id === selectedBeamId);
            if (selIdx === -1 || !beamCutProfiles[selIdx]) return null;
            return (
              <BeamWorldTransformGizmo
                beam={beams[selIdx]}
                profile={beamCutProfiles[selIdx]}
                layers={layers}
                layerThicknessMm={layerThicknessMm}
                boundingSize={boundingSize}
                onMoveBeam={handleMoveBeam}
              />
            );
          })()}

        {/* Studio Pedestal / Shadow Receiver Plane */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.3, 0]}
          receiveShadow={lighting.showShadows}
        >
          <circleGeometry args={[280, 64]} />
          <meshStandardMaterial
            color={
              lighting.environmentPreset === 'warm-gallery'
                ? '#1c1816'
                : '#16171b'
            }
            roughness={0.9}
            metalness={0.05}
          />
        </mesh>

        {lighting.showShadows && (
          <ContactShadows
            position={[0, -0.15, 0]}
            opacity={0.55}
            scale={360}
            blur={1.8}
            far={120}
          />
        )}

        <OrbitControls
          makeDefault
          target={[0, boundingSize.z * 0.45, 0]}
          autoRotate={lighting.autoRotate}
          autoRotateSpeed={1.2}
          maxDistance={900}
          minDistance={40}
        />

        <GizmoHelper alignment="bottom-right" margin={[70, 70]}>
          <GizmoViewport
            axisColors={['#ef4444', '#22c55e', '#3b82f6']}
            labelColor="white"
          />
        </GizmoHelper>
      </Canvas>

      {/* Top Overlay Inspection Bar */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-lg px-3.5 py-2 text-xs text-zinc-300 shadow-lg flex items-center gap-4">
          <div>
            <div className="font-semibold text-amber-400 flex items-center gap-1.5">
              3D Physical Sculpture Studio
            </div>
            <div className="text-zinc-400 text-[11px]">
              Click any slice layer in 3D to highlight & inspect it
            </div>
          </div>
          <div className="h-7 w-px bg-zinc-800" />
          <div className="text-xs">
            <span className="text-zinc-400">Selected:</span>{' '}
            <span className="font-mono font-semibold text-white">
              Layer #{selectedLayerIndex}
            </span>{' '}
            <span className="text-zinc-500">of {layers.length}</span>
          </div>
        </div>

        {/* Quick bottom/top assembly peeler floating control */}
        <div className="pointer-events-auto bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-lg px-3.5 py-2 text-xs text-zinc-200 shadow-lg flex items-center gap-3">
          <span className="text-zinc-400 font-medium">Assembly Build:</span>
          <input
            type="range"
            min={1}
            max={Math.max(1, layers.length)}
            value={lighting.maxVisibleLayer}
            onChange={(e) =>
              updateLighting({ maxVisibleLayer: Number(e.target.value) })
            }
            className="w-28 accent-amber-500 cursor-pointer"
          />
          <span className="font-mono text-amber-300 w-14 text-right">
            {lighting.maxVisibleLayer}/{layers.length}
          </span>
        </div>
      </div>
    </div>
  );
};
