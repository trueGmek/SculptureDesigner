import * as THREE from 'three';

export type ActiveTab = 'setup' | 'slices2d' | 'inspection' | 'export';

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
  isBeamSlot?: boolean;
  beamId?: string;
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

export type SampleModelId = 'torus-knot' | 'twisted-tower' | 'sculptural-vase' | 'abstract-figure' | 'tori-gate' | 'custom-stl';

export interface ModelTransform {
  targetHeightMm: number; // Target physical height in mm
  rotateXDeg: number;
  rotateYDeg: number;
  rotateZDeg: number;
  slicingAxis: SlicingAxis;
  sliceOffsetRatio: number; // 0.05 to 0.95
}

export interface ConnectorBeam {
  id: string; // e.g. "A", "B", "C"
  x: number; // X position in slice plane (mm)
  y: number; // Y position in slice plane (mm)
  angleDeg: 0 | 90; // 0 = width W along X, 90 = width W along Y
  widthMm: number; // Beam width W (mm); thickness is always layerThicknessMm (T)
  startLayer: number; // 1-based start layer index
  endLayer: number; // 1-based end layer index
  validLayers: number[]; // Layers where the slot fits safely inside a solid island
}

export interface BeamSystemConfig {
  enabled: boolean;
  beamWidthMm: number; // Default 10mm
  clearanceMm: number; // Default 0.05mm
  minWallMarginMm: number; // Default 2.5mm
  showBeamsIn3D: boolean;
}

export interface BeamCutProfile2D {
  beamId: string;
  label: string;
  totalLengthMm: number;
  shaftLengthMm: number;
  widthMm: number;
  thicknessMm: number;
  startLayer: number;
  endLayer: number;
  layerCount: number;
  outlinePoints: Point2D[]; // Centered around Y=0, starting at X=0 to X=totalLengthMm
  bounds: {
    width: number;
    height: number;
  };
}

export interface ExportSheetPreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
}

export interface ExportSheetConfig {
  presetId: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  marginMm: number;
  partSpacingMm: number;
  allowRotation90: boolean;
  includeBeams: boolean;
  includeLayerNumbers: boolean;
  includeAlignmentGhost: boolean;
  labelFontSizeMm: number;
  outerCutColor: string;
  innerCutColor: string;
  engraveLabelColor: string;
  engraveAlignColor: string;
}

export interface PartPlacementOverride {
  sheetIndex: number;
  x: number; // Top-left of placed part bounding box on sheet (mm)
  y: number; // Top-left of placed part bounding box on sheet (mm)
  rotated90: boolean;
}

export interface PackedPartItem {
  partId: string; // e.g. "layer-1-isl-0" or "beam-A"
  kind: 'island' | 'beam';
  label: string;
  shortLabel: string;
  layerIndex?: number;
  islandIndex?: number;
  beamId?: string;
  sheetIndex: number; // 0-based sheet index
  x: number; // Top-left X on sheet (mm)
  y: number; // Top-left Y on sheet (mm)
  widthMm: number; // Effective width on sheet (after rotation)
  heightMm: number; // Effective height on sheet (after rotation)
  rotated90: boolean;
  oversized: boolean;
  areaMm2: number;
  // Local geometry shifted so its local bounding box starts at (0, 0) in unrotated top-down coords (+Y down)
  outerPoints: Point2D[];
  holes: Array<{
    points: Point2D[];
    isBeamSlot?: boolean;
    beamId?: string;
  }>;
  ghostPaths: Point2D[][];
  labelPos: Point2D;
}

export interface ProjectLlmLayerSummary {
  index: number;
  zHeightMm: number;
  islandCount: number;
  boundsMm: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  connectedBeams: string[];
}

export interface ProjectLlmContext {
  description: string;
  unitsAndCoordinates: {
    linearUnit: 'mm';
    rotationUnit: 'degrees (-180 to 180)';
    layerIndexing: '1-based (1 to totalLayers)';
    beamAngleDeg: '0 (slot width along X) | 90 (slot width along Y)';
  };
  computedMetrics: {
    boundingSizeMm: { x: number; y: number; z: number };
    totalLayers: number;
    layerSummary: ProjectLlmLayerSummary[];
  };
}

export interface SculptureProjectFile {
  schemaVersion: '1.0';
  projectName: string;
  savedAt: string;
  humanReadable: boolean;
  _llmContext?: ProjectLlmContext;
  model: {
    sampleId: SampleModelId;
    customFileName: string | null;
    transform: ModelTransform;
  };
  material: {
    selectedPresetId: string;
    layerThicknessMm: number;
    faceColor: string;
    edgeColor: string;
    materialRoughness: number;
  };
  beamSystem: {
    config: BeamSystemConfig;
    beams: Array<Omit<ConnectorBeam, 'validLayers'> & { validLayers?: number[] }>;
  };
  exportStudio: {
    config: ExportSheetConfig;
    partOverrides: Record<string, PartPlacementOverride>;
    labelOverrides: Record<string, Point2D>;
  };
  workspace: {
    activeTab: ActiveTab;
    selectedLayerIndex: number;
    showGhostLayer2D: boolean;
    lighting: LightingSettings;
  };
}
