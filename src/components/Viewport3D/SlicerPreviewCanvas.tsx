import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, GizmoHelper, GizmoViewport } from '@react-three/drei';
import * as THREE from 'three';
import { useSculptureStore } from '../../store/useSculptureStore';
import {
  ConnectorBeamMesh3D,
  BeamWorldTransformGizmo,
} from './ConnectorBeamMesh3D';

const SliceContourLines: React.FC = () => {
  const layers = useSculptureStore((s) => s.layers);
  const selectedLayerIndex = useSculptureStore((s) => s.selectedLayerIndex);

  const { allPositions, selectedPositions } = useMemo(() => {
    const allCoords: number[] = [];
    const selCoords: number[] = [];

    for (const layer of layers) {
      const isSel = layer.index === selectedLayerIndex;
      const target = isSel ? selCoords : allCoords;

      if (layer.islands.length > 0) {
        for (const island of layer.islands) {
          const pts = island.outer.points;
          for (let i = 0; i < pts.length; i++) {
            const p1 = pts[i];
            const p2 = pts[(i + 1) % pts.length];
            target.push(p1.x, p1.y, layer.zHeight, p2.x, p2.y, layer.zHeight);
          }
          for (const hole of island.holes) {
            const hPts = hole.points;
            for (let i = 0; i < hPts.length; i++) {
              const p1 = hPts[i];
              const p2 = hPts[(i + 1) % hPts.length];
              target.push(p1.x, p1.y, layer.zHeight, p2.x, p2.y, layer.zHeight);
            }
          }
        }
      } else {
        for (const [p1, p2] of layer.rawSegments) {
          target.push(p1.x, p1.y, layer.zHeight, p2.x, p2.y, layer.zHeight);
        }
      }
    }

    return {
      allPositions: new Float32Array(allCoords),
      selectedPositions: new Float32Array(selCoords),
    };
  }, [layers, selectedLayerIndex]);

  return (
    <group>
      {allPositions.length > 0 && (
        <lineSegments key={`all-${allPositions.length}`}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[allPositions, 3]}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#38bdf8" transparent opacity={0.82} />
        </lineSegments>
      )}
      {selectedPositions.length > 0 && (
        <lineSegments key={`sel-${selectedPositions.length}-${selectedLayerIndex}`}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[selectedPositions, 3]}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#f59e0b" linewidth={2} />
        </lineSegments>
      )}
    </group>
  );
};

export const SlicerPreviewCanvas: React.FC = () => {
  const preparedGeometry = useSculptureStore((s) => s.preparedGeometry);
  const boundingSize = useSculptureStore((s) => s.boundingSize);
  const layers = useSculptureStore((s) => s.layers);
  const selectedLayerIndex = useSculptureStore((s) => s.selectedLayerIndex);
  const layerThicknessMm = useSculptureStore((s) => s.layerThicknessMm);
  const beamConfig = useSculptureStore((s) => s.beamConfig);
  const beams = useSculptureStore((s) => s.beams);
  const beamCutProfiles = useSculptureStore((s) => s.beamCutProfiles);
  const selectedBeamId = useSculptureStore((s) => s.selectedBeamId);
  const setSelectedBeamId = useSculptureStore((s) => s.setSelectedBeamId);
  const updateBeam = useSculptureStore((s) => s.updateBeam);

  const selectedLayer = layers.find((l) => l.index === selectedLayerIndex);

  const dummyMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#10b981' }),
    []
  );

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

  return (
    <div className="relative w-full h-full bg-zinc-950">
      <Canvas
        camera={{ position: [190, 165, 210], fov: 42, near: 1, far: 3000 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#09090b']} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[150, 250, 150]} intensity={1.3} />
        <directionalLight position={[-150, -100, -120]} intensity={0.4} color="#60a5fa" />

        {/* Rotate -90 deg on X so our slicer Z-axis points vertically along Three.js +Y */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          {/* Translucent original STL mesh */}
          <mesh geometry={preparedGeometry}>
            <meshPhysicalMaterial
              color="#94a3b8"
              transparent
              opacity={0.22}
              roughness={0.3}
              metalness={0.1}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Subtle wireframe overlay */}
          <mesh geometry={preparedGeometry}>
            <meshBasicMaterial
              color="#475569"
              wireframe
              transparent
              opacity={0.07}
            />
          </mesh>

          {/* Glowing 2D slice contour lines */}
          <SliceContourLines />

          {/* 3D Connector Beams Preview (Click to Select & Drag with 3D Gizmo) */}
          {beamConfig.enabled &&
            beamConfig.showBeamsIn3D &&
            beams.map((beam, idx) => {
              const profile = beamCutProfiles[idx];
              if (!profile) return null;
              return (
                <ConnectorBeamMesh3D
                  key={beam.id}
                  beam={beam}
                  profile={profile}
                  layers={layers}
                  layerThicknessMm={layerThicknessMm}
                  faceMaterial={dummyMat}
                  edgeMaterial={dummyMat}
                  isWireframePreview
                  isSelected={beam.id === selectedBeamId}
                  onSelect={setSelectedBeamId}
                  onMoveBeam={handleMoveBeam}
                />
              );
            })}

          {/* Active slice laser plane indicator */}
          {selectedLayer && (
            <mesh position={[0, 0, selectedLayer.zHeight]}>
              <planeGeometry
                args={[
                  Math.max(120, boundingSize.x * 1.3),
                  Math.max(120, boundingSize.y * 1.3),
                ]}
              />
              <meshBasicMaterial
                color="#f59e0b"
                transparent
                opacity={0.11}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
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

        <Grid
          position={[0, -0.2, 0]}
          args={[400, 400]}
          cellSize={10}
          cellThickness={0.6}
          cellColor="#27272a"
          sectionSize={50}
          sectionThickness={1.2}
          sectionColor="#3f3f46"
          fadeDistance={450}
          fadeStrength={1}
        />

        <OrbitControls
          makeDefault
          target={[0, boundingSize.z * 0.45, 0]}
          maxDistance={900}
          minDistance={30}
        />

        <GizmoHelper alignment="bottom-right" margin={[70, 70]}>
          <GizmoViewport
            axisColors={['#ef4444', '#22c55e', '#3b82f6']}
            labelColor="white"
          />
        </GizmoHelper>
      </Canvas>

      {/* Top-Left HUD Badge */}
      <div className="pointer-events-none absolute top-4 left-4 flex flex-wrap items-center gap-2">
        <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-300 shadow-lg">
          <div className="font-semibold text-white flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
            Slicer Contour Preview
          </div>
          <div className="text-zinc-400 mt-0.5">
            {layers.length} layers @ {layerThicknessMm.toFixed(1)}mm thickness
          </div>
        </div>

        <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-300 shadow-lg">
          <span className="text-zinc-400">Dimensions:</span>{' '}
          <span className="font-mono text-amber-300">
            {boundingSize.x.toFixed(0)} × {boundingSize.y.toFixed(0)} ×{' '}
            {boundingSize.z.toFixed(0)} mm
          </span>
        </div>
      </div>
    </div>
  );
};
