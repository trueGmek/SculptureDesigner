import { create } from 'zustand';
import * as THREE from 'three';
import {
  ActiveTab,
  LightingSettings,
  MaterialPreset,
  ModelTransform,
  SampleModelId,
  SliceLayer,
} from '../types/sculpture';
import { createSampleGeometry } from '../engine/sampleModels';
import { sliceGeometry } from '../engine/slicer';

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: 'cardboard-4mm',
    name: 'Corrugated Cardboard (4mm)',
    type: 'cardboard',
    defaultThicknessMm: 4.0,
    faceColor: '#c89d6c',
    edgeColor: '#7d5630',
    roughness: 0.88,
  },
  {
    id: 'cardboard-6mm',
    name: 'Heavy Double-Wall Cardboard (6mm)',
    type: 'cardboard',
    defaultThicknessMm: 6.0,
    faceColor: '#be9160',
    edgeColor: '#6b4826',
    roughness: 0.9,
  },
  {
    id: 'plywood-3mm',
    name: 'Laser Birch Plywood (3mm)',
    type: 'plywood',
    defaultThicknessMm: 3.0,
    faceColor: '#e8cfa6',
    edgeColor: '#4a2e18',
    roughness: 0.62,
  },
  {
    id: 'plywood-6mm',
    name: 'Baltic Birch Plywood (6mm)',
    type: 'plywood',
    defaultThicknessMm: 6.0,
    faceColor: '#e3c598',
    edgeColor: '#52341c',
    roughness: 0.65,
  },
  {
    id: 'plywood-12mm',
    name: 'Architectural Plywood (12mm)',
    type: 'plywood',
    defaultThicknessMm: 12.0,
    faceColor: '#deb887',
    edgeColor: '#5e3c20',
    roughness: 0.68,
  },
  {
    id: 'painted-gallery',
    name: 'Matte Gallery White (5mm)',
    type: 'painted',
    defaultThicknessMm: 5.0,
    faceColor: '#f2efe9',
    edgeColor: '#d8d2c7',
    roughness: 0.45,
  },
];

interface SculptureState {
  activeTab: ActiveTab;
  sampleId: SampleModelId;
  customFileName: string | null;
  sourceGeometry: THREE.BufferGeometry;
  preparedGeometry: THREE.BufferGeometry;
  boundingSize: THREE.Vector3;

  transform: ModelTransform;

  selectedPresetId: string;
  layerThicknessMm: number;
  faceColor: string;
  edgeColor: string;
  materialRoughness: number;

  layers: SliceLayer[];
  selectedLayerIndex: number; // 1-based index for 2D inspector & 3D highlight
  showGhostLayer2D: boolean;

  lighting: LightingSettings;

  // Actions
  setActiveTab: (tab: ActiveTab) => void;
  loadSampleModel: (id: SampleModelId) => void;
  loadCustomStlGeometry: (geometry: THREE.BufferGeometry, fileName: string) => void;
  updateTransform: (partial: Partial<ModelTransform>) => void;
  selectMaterialPreset: (presetId: string) => void;
  setLayerThicknessMm: (thickness: number) => void;
  setCustomColors: (faceColor: string, edgeColor: string) => void;
  setSelectedLayerIndex: (index: number) => void;
  setShowGhostLayer2D: (show: boolean) => void;
  updateLighting: (partial: Partial<LightingSettings>) => void;
  reslice: () => void;
}

const initialTransform: ModelTransform = {
  targetHeightMm: 180,
  rotateXDeg: 0,
  rotateYDeg: 0,
  rotateZDeg: 0,
  slicingAxis: 'Y',
  sliceOffsetRatio: 0.5,
};

const initialPreset = MATERIAL_PRESETS[2]; // 3mm Laser Birch Plywood or 4mm Cardboard -> let's use 4mm Cardboard or 5mm Plywood
const defaultSampleGeom = createSampleGeometry('twisted-tower');
const initialSliceResult = sliceGeometry(
  defaultSampleGeom,
  initialTransform,
  5.0
);

export const useSculptureStore = create<SculptureState>((set, get) => ({
  activeTab: 'setup',
  sampleId: 'twisted-tower',
  customFileName: null,
  sourceGeometry: defaultSampleGeom,
  preparedGeometry: initialSliceResult.preparedGeometry,
  boundingSize: initialSliceResult.boundingSize,

  transform: initialTransform,

  selectedPresetId: 'plywood-6mm',
  layerThicknessMm: 5.0,
  faceColor: initialPreset.faceColor,
  edgeColor: initialPreset.edgeColor,
  materialRoughness: initialPreset.roughness,

  layers: initialSliceResult.layers,
  selectedLayerIndex: Math.max(1, Math.floor(initialSliceResult.layers.length / 2)),
  showGhostLayer2D: true,

  lighting: {
    azimuth: 45,
    elevation: 52,
    intensity: 2.4,
    ambientIntensity: 0.55,
    lightColor: '#fff5e4',
    environmentPreset: 'warm-gallery',
    showShadows: true,
    explodeFactor: 0,
    maxVisibleLayer: initialSliceResult.layers.length,
    autoRotate: false,
    showWireframeEdges: false,
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  loadSampleModel: (id) => {
    const geom = createSampleGeometry(id);
    set((state) => ({
      sampleId: id,
      customFileName: null,
      sourceGeometry: geom,
      transform: {
        ...state.transform,
        slicingAxis: 'Y',
        rotateXDeg: 0,
        rotateYDeg: 0,
        rotateZDeg: 0,
      },
    }));
    get().reslice();
  },

  loadCustomStlGeometry: (geometry, fileName) => {
    geometry.computeVertexNormals();
    set((state) => ({
      sampleId: 'custom-stl',
      customFileName: fileName,
      sourceGeometry: geometry,
      // Most exported CAD/3D-printing STL files use Z as their vertical Up axis
      transform: {
        ...state.transform,
        slicingAxis: 'Z',
        rotateXDeg: 0,
        rotateYDeg: 0,
        rotateZDeg: 0,
      },
    }));
    get().reslice();
  },

  updateTransform: (partial) => {
    set((state) => ({
      transform: { ...state.transform, ...partial },
    }));
    get().reslice();
  },

  selectMaterialPreset: (presetId) => {
    const preset = MATERIAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    set({
      selectedPresetId: preset.id,
      layerThicknessMm: preset.defaultThicknessMm,
      faceColor: preset.faceColor,
      edgeColor: preset.edgeColor,
      materialRoughness: preset.roughness,
    });
    get().reslice();
  },

  setLayerThicknessMm: (thickness) => {
    const clamped = Math.max(1.0, Math.min(30.0, thickness));
    set({ layerThicknessMm: clamped });
    get().reslice();
  },

  setCustomColors: (faceColor, edgeColor) => {
    set({ faceColor, edgeColor });
  },

  setSelectedLayerIndex: (index) => {
    const total = get().layers.length;
    set({
      selectedLayerIndex: Math.max(1, Math.min(total || 1, index)),
    });
  },

  setShowGhostLayer2D: (show) => set({ showGhostLayer2D: show }),

  updateLighting: (partial) =>
    set((state) => ({
      lighting: { ...state.lighting, ...partial },
    })),

  reslice: () => {
    const { sourceGeometry, transform, layerThicknessMm, selectedLayerIndex } = get();
    const res = sliceGeometry(sourceGeometry, transform, layerThicknessMm);
    const newCount = res.layers.length;
    set((state) => ({
      layers: res.layers,
      preparedGeometry: res.preparedGeometry,
      boundingSize: res.boundingSize,
      selectedLayerIndex: Math.min(selectedLayerIndex, Math.max(1, newCount)),
      lighting: {
        ...state.lighting,
        maxVisibleLayer: newCount,
      },
    }));
  },
}));
