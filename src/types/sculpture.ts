import * as THREE from 'three';

export type ActiveTab = 'setup' | 'slices2d' | 'inspection';

export type MaterialType = 'cardboard' | 'plywood' | 'painted';

export type SlicingAxis = 'Y' | 'Z' | 'X';

export interface Point2D {
  x: number;
  y: number;
}

export interface Contour2D {
  points: Point2D[];
  area: number; // Signed area (+ for CCW, - for CW)
  isHole: boolean;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
}

export interface SliceIsland {
  outer: Contour2D;
  holes: Contour2D[];
  centroid: Point2D;
}

export interface SliceLayer {
  index: number; // 1-based layer number
  zHeight: number; // Center height of this layer along the slicing axis (mm)
  thickness: number; // Layer thickness (mm)
  islands: SliceIsland[];
  rawSegments: Array<[Point2D, Point2D]>;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
  totalAreaMm2: number;
}

export interface LightingSettings {
  azimuth: number; // 0 to 360 deg
  elevation: number; // 10 to 85 deg
  intensity: number; // 0.5 to 4
  ambientIntensity: number; // 0.1 to 1.5
  lightColor: string;
  environmentPreset: 'studio' | 'warm-gallery' | 'dramatic' | 'daylight';
  showShadows: boolean;
  explodeFactor: number; // 0 to 3
  maxVisibleLayer: number; // 1 to totalLayers
  autoRotate: boolean;
  showWireframeEdges: boolean;
}

export interface MaterialPreset {
  id: string;
  name: string;
  type: MaterialType;
  defaultThicknessMm: number;
  faceColor: string;
  edgeColor: string;
  roughness: number;
}

export type SampleModelId = 'torus-knot' | 'twisted-tower' | 'sculptural-vase' | 'abstract-figure' | 'custom-stl';

export interface ModelTransform {
  targetHeightMm: number; // Target physical height in mm
  rotateXDeg: number;
  rotateYDeg: number;
  rotateZDeg: number;
  slicingAxis: SlicingAxis;
  sliceOffsetRatio: number; // 0.05 to 0.95
}
