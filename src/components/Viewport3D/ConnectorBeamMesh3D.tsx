import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TransformControls, Html } from '@react-three/drei';
import {
  BeamCutProfile2D,
  ConnectorBeam,
  SliceLayer,
} from '../../types/sculpture';

interface ConnectorBeamMesh3DProps {
  beam: ConnectorBeam;
  profile: BeamCutProfile2D;
  layers: SliceLayer[];
  layerThicknessMm: number;
  faceMaterial: THREE.Material;
  edgeMaterial: THREE.Material;
  isWireframePreview?: boolean;
  isSelected?: boolean;
  onSelect?: (beamId: string) => void;
  onMoveBeam?: (
    beamId: string,
    newX: number,
    newY: number,
    newStartLayer?: number,
    newEndLayer?: number
  ) => void;
}

/**
 * Renders the 3D laser-cut connector beam (with T-stopper head and split-fork locking tail)
 * oriented vertically along the Z-stacking axis at the beam's (x, y) coordinate.
 */
export const ConnectorBeamMesh3D: React.FC<ConnectorBeamMesh3DProps> = React.memo(
  ({
    beam,
    profile,
    layers,
    layerThicknessMm,
    faceMaterial,
    edgeMaterial,
    isWireframePreview = false,
    isSelected = false,
    onSelect,
    onMoveBeam,
  }) => {
    const startLayerObj =
      layers.find((l) => l.index === beam.startLayer) || layers[0];

    // Bottom Z of the first spanned layer
    const zStartBottom = startLayerObj
      ? startLayerObj.zHeight - layerThicknessMm * 0.5
      : 0;

    // Center Z of the beam so the 3D gizmo sits right at the vertical middle of the beam
    const midHeightZ = profile ? profile.totalLengthMm * 0.5 : 0;
    const zGroupCenter = zStartBottom + midHeightZ;

    const { geometry, edgesGeometry } = useMemo(() => {
      if (!profile || profile.outlinePoints.length < 3) {
        return { geometry: null, edgesGeometry: null };
      }

      const shape = new THREE.Shape();
      const pts = profile.outlinePoints;
      shape.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        shape.lineTo(pts[i].x, pts[i].y);
      }
      shape.closePath();

      // Extrude by sheet thickness T
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: layerThicknessMm * 0.96,
        bevelEnabled: false,
        curveSegments: 1,
      });

      // Center thickness around local Z=0, and center length around local X=0 (-midHeightZ to +midHeightZ)
      geo.translate(-profile.totalLengthMm * 0.5, 0, -layerThicknessMm * 0.48);

      // Rotate so profile +X (-L/2..+L/2) becomes +Z, profile Y (width W) becomes +X, and profile Z (thickness T) becomes +Y
      const basisMatrix = new THREE.Matrix4().set(
        0, 1, 0, 0,
        0, 0, 1, 0,
        1, 0, 0, 0,
        0, 0, 0, 1
      );
      geo.applyMatrix4(basisMatrix);

      if (beam.angleDeg === 90) {
        geo.rotateZ(Math.PI / 2);
      }

      geo.computeVertexNormals();
      const edges = new THREE.EdgesGeometry(geo, 25);
      return { geometry: geo, edgesGeometry: edges };
    }, [profile, layerThicknessMm, beam.angleDeg]);

    useEffect(() => {
      return () => {
        geometry?.dispose();
        edgesGeometry?.dispose();
      };
    }, [geometry, edgesGeometry]);

    if (!geometry) return null;

    return (
      <group
        position={[beam.x, beam.y, zGroupCenter]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(beam.id);
        }}
      >
        {isWireframePreview ? (
          <>
            <mesh geometry={geometry}>
              <meshStandardMaterial
                color={isSelected ? '#f59e0b' : '#10b981'}
                transparent
                opacity={isSelected ? 0.72 : 0.45}
                roughness={0.35}
              />
            </mesh>
            {edgesGeometry && (
              <lineSegments geometry={edgesGeometry}>
                <lineBasicMaterial
                  color={isSelected ? '#fde047' : '#34d399'}
                />
              </lineSegments>
            )}
          </>
        ) : (
          <>
            <mesh
              geometry={geometry}
              material={[faceMaterial, edgeMaterial]}
              castShadow
              receiveShadow
            />
            {edgesGeometry && (
              <lineSegments geometry={edgesGeometry}>
                <lineBasicMaterial
                  color={isSelected ? '#fde047' : '#f59e0b'}
                  transparent
                  opacity={isSelected ? 0.95 : 0.45}
                />
              </lineSegments>
            )}
          </>
        )}

        {/* Floating 3D Badge at the top of the Beam */}
        <Html
          position={[0, 0, midHeightZ + 6]}
          center
          distanceFactor={260}
          zIndexRange={[10, 0]}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(beam.id);
            }}
            className={`px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shadow-lg border transition cursor-pointer whitespace-nowrap ${
              isSelected
                ? 'bg-amber-500 text-zinc-950 border-amber-300 scale-110'
                : 'bg-zinc-900/90 text-emerald-300 border-emerald-500/50 hover:border-amber-400'
            }`}
          >
            Beam {beam.id}
          </button>
        </Html>
      </group>
    );
  }
);

interface BeamWorldTransformGizmoProps {
  beam: ConnectorBeam;
  profile: BeamCutProfile2D;
  layers: SliceLayer[];
  layerThicknessMm: number;
  boundingSize: THREE.Vector3;
  onMoveBeam: (
    beamId: string,
    newX: number,
    newY: number,
    newStartLayer?: number,
    newEndLayer?: number
  ) => void;
}

/**
 * Renders the TransformControls gizmo at the TOP LEVEL of the Three.js scene (unrotated World Space!)
 * so Three.js TransformControls raycasting never suffers from parent group -90° rotation bugs.
 *
 * Coordinate mapping between rotated Slicer Group (rotation=[-PI/2, 0, 0]) and World Space:
 *   World X = Slicer X (beam.x)
 *   World Y = Slicer Z (zGroupCenter)
 *   World Z = -Slicer Y (-beam.y)
 */
export const BeamWorldTransformGizmo: React.FC<BeamWorldTransformGizmoProps> = ({
  beam,
  profile,
  layers,
  layerThicknessMm,
  boundingSize,
  onMoveBeam,
}) => {
  const proxyRef = useRef<THREE.Object3D>(null!);
  const isDraggingRef = useRef(false);

  const startLayerObj =
    layers.find((l) => l.index === beam.startLayer) || layers[0];

  const zStartBottom = startLayerObj
    ? startLayerObj.zHeight - layerThicknessMm * 0.5
    : 0;
  const midHeightZ = profile ? profile.totalLengthMm * 0.5 : 0;
  const worldY = zStartBottom + midHeightZ;

  // Max allowed XY radius so a shallow camera angle can never shoot the beam to infinity
  const maxAllowedRadius = Math.max(80, boundingSize.x, boundingSize.y) * 0.85;

  useEffect(() => {
    if (proxyRef.current && !isDraggingRef.current) {
      proxyRef.current.position.set(beam.x, worldY, -beam.y);
    }
  }, [beam.x, beam.y, worldY]);

  const syncProxyToBeam = () => {
    if (!proxyRef.current) return;
    const pos = proxyRef.current.position;

    // Clamp to reasonable sculpture bounds
    const clampedWorldX = Math.max(
      -maxAllowedRadius,
      Math.min(maxAllowedRadius, pos.x)
    );
    const clampedWorldZ = Math.max(
      -maxAllowedRadius,
      Math.min(maxAllowedRadius, pos.z)
    );

    pos.x = clampedWorldX;
    pos.z = clampedWorldZ;

    const nx = Math.round(clampedWorldX);
    const ny = Math.round(-clampedWorldZ); // Slicer Y = -World Z

    // Vertical shift (World Y = Slicer Z)
    const spanLen = beam.endLayer - beam.startLayer;
    const dy = pos.y - worldY;
    const dLayers = Math.round(dy / layerThicknessMm);

    if (dLayers !== 0 && layers.length > 0) {
      const clampedStart = Math.max(
        1,
        Math.min(layers.length - spanLen, beam.startLayer + dLayers)
      );
      const clampedEnd = Math.min(layers.length, clampedStart + spanLen);
      onMoveBeam(beam.id, nx, ny, clampedStart, clampedEnd);
    } else if (nx !== beam.x || ny !== beam.y) {
      onMoveBeam(beam.id, nx, ny);
    }
  };

  return (
    <>
      <object3D ref={proxyRef} position={[beam.x, worldY, -beam.y]} />
      <TransformControls
        object={proxyRef}
        mode="translate"
        space="world"
        size={0.75}
        onMouseDown={() => {
          isDraggingRef.current = true;
        }}
        onMouseUp={() => {
          isDraggingRef.current = false;
          syncProxyToBeam();
          if (proxyRef.current) {
            proxyRef.current.position.set(beam.x, worldY, -beam.y);
          }
        }}
        onObjectChange={() => {
          if (isDraggingRef.current) {
            syncProxyToBeam();
          }
        }}
      />
    </>
  );
};
