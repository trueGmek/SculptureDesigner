import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SliceLayer } from '../../types/sculpture';

interface ExtrudedSliceMeshProps {
  layer: SliceLayer;
  faceMaterial: THREE.Material;
  edgeMaterial: THREE.Material;
  highlightMaterial: THREE.Material;
  isSelected: boolean;
  explodeFactor: number;
  showWireframeEdges: boolean;
  onSelect?: (index: number) => void;
}

export const ExtrudedSliceMesh: React.FC<ExtrudedSliceMeshProps> = React.memo(
  ({
    layer,
    faceMaterial,
    edgeMaterial,
    highlightMaterial,
    isSelected,
    explodeFactor,
    showWireframeEdges,
    onSelect,
  }) => {
    const { extrudeGeo, edgeLineGeo } = useMemo(() => {
      const shapes: THREE.Shape[] = [];

      for (const island of layer.islands) {
        if (island.outer.points.length < 3) continue;
        const shape = new THREE.Shape();
        const pts = island.outer.points;
        shape.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          shape.lineTo(pts[i].x, pts[i].y);
        }
        shape.closePath();

        for (const hole of island.holes) {
          if (hole.points.length < 3) continue;
          const holePath = new THREE.Path();
          const hPts = hole.points;
          holePath.moveTo(hPts[0].x, hPts[0].y);
          for (let i = 1; i < hPts.length; i++) {
            holePath.lineTo(hPts[i].x, hPts[i].y);
          }
          holePath.closePath();
          shape.holes.push(holePath);
        }

        shapes.push(shape);
      }

      if (shapes.length === 0) {
        return { extrudeGeo: null, edgeLineGeo: null };
      }

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: layer.thickness * 0.985, // tiny 1.5% gap so layer seams catch light naturally
        bevelEnabled: false,
        curveSegments: 1,
      });

      // Center the extrusion around Z=0 locally, then we'll position at layer.zHeight
      geo.translate(0, 0, -layer.thickness * 0.4925);
      geo.computeVertexNormals();

      const edges = new THREE.EdgesGeometry(geo, 28);
      return { extrudeGeo: geo, edgeLineGeo: edges };
    }, [layer]);

    useEffect(() => {
      return () => {
        extrudeGeo?.dispose();
        edgeLineGeo?.dispose();
      };
    }, [extrudeGeo, edgeLineGeo]);

    if (!extrudeGeo) return null;

    // In Three.js world space, Y is vertical up, whereas our 2D slice is in XY and stacked along Z.
    // So we rotate the parent group -90 deg around X, or position along Z inside a rotated group.
    const zPos =
      layer.zHeight + (layer.index - 1) * layer.thickness * explodeFactor;

    const materials = isSelected
      ? [highlightMaterial, edgeMaterial]
      : [faceMaterial, edgeMaterial];

    return (
      <group position={[0, 0, zPos]}>
        <mesh
          geometry={extrudeGeo}
          material={materials}
          castShadow
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(layer.index);
          }}
        />
        {(showWireframeEdges || isSelected) && edgeLineGeo && (
          <lineSegments geometry={edgeLineGeo}>
            <lineBasicMaterial
              color={isSelected ? '#f59e0b' : '#2a1a0e'}
              transparent
              opacity={isSelected ? 0.95 : 0.38}
            />
          </lineSegments>
        )}
      </group>
    );
  }
);
