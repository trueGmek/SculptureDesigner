import { create } from 'zustand';
import * as THREE from 'three';
import {
  ActiveTab,
  BeamCutProfile2D,
  BeamSystemConfig,
  ConnectorBeam,
  ExportSheetConfig,
  LightingSettings,
  MaterialPreset,
  ModelTransform,
  PartPlacementOverride,
  Point2D,
  SampleModelId,
  SculptureProjectFile,
  SliceLayer,
} from '../types/sculpture';
import { SHEET_SIZE_PRESETS } from '../engine/exporters/sheetPacker';
import { createSampleGeometry, loadToriGateGeometry } from '../engine/sampleModels';
import { sliceGeometry } from '../engine/slicer';
import {
  applyBeamsToLayers,
  autoGenerateBeams,
  generateBeamCutProfiles,
} from '../engine/beamEngine';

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
  projectName: string;
  humanReadableSave: boolean;
  pendingCustomStlFileName: string | null;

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

  beamConfig: BeamSystemConfig;
  beams: ConnectorBeam[];
  beamCutProfiles: BeamCutProfile2D[];
  selectedBeamId: string | null;

  layers: SliceLayer[];
  selectedLayerIndex: number; // 1-based index for 2D inspector & 3D highlight
  showGhostLayer2D: boolean;

  lighting: LightingSettings;

  exportConfig: ExportSheetConfig;
  partOverrides: Record<string, PartPlacementOverride>;
  labelOverrides: Record<string, Point2D>;
  activeExportSheetIndex: number;
  selectedExportPartId: string | null;

  // Actions
  setProjectName: (name: string) => void;
  setHumanReadableSave: (flag: boolean) => void;
  dismissPendingCustomStl: () => void;
  loadProjectData: (project: SculptureProjectFile) => void;
  setActiveTab: (tab: ActiveTab) => void;
  loadSampleModel: (id: SampleModelId) => void;
  loadCustomStlGeometry: (
    geometry: THREE.BufferGeometry,
    fileName: string,
    preserveProjectState?: boolean
  ) => void;
  updateTransform: (partial: Partial<ModelTransform>) => void;
  selectMaterialPreset: (presetId: string) => void;
  setLayerThicknessMm: (thickness: number) => void;
  setCustomColors: (faceColor: string, edgeColor: string) => void;
  setSelectedLayerIndex: (index: number) => void;
  setShowGhostLayer2D: (show: boolean) => void;
  updateLighting: (partial: Partial<LightingSettings>) => void;
  updateBeamConfig: (partial: Partial<BeamSystemConfig>) => void;
  setSelectedBeamId: (id: string | null) => void;
  autoPlaceBeams: () => void;
  addBeam: () => void;
  updateBeam: (id: string, partial: Partial<ConnectorBeam>) => void;
  removeBeam: (id: string) => void;
  updateExportConfig: (partial: Partial<ExportSheetConfig>) => void;
  selectExportSheetPreset: (presetId: string) => void;
  setPartOverride: (partId: string, override: PartPlacementOverride) => void;
  resetPartOverrides: () => void;
  setLabelOverride: (partId: string, pos: Point2D) => void;
  resetLabelOverride: (partId: string) => void;
  resetLabelOverrides: () => void;
  setActiveExportSheetIndex: (sheetIndex: number) => void;
  setSelectedExportPartId: (partId: string | null) => void;
  reslice: (recomputeBeams?: boolean) => void;
}

const initialTransform: ModelTransform = {
  targetHeightMm: 180,
  rotateXDeg: 0,
  rotateYDeg: 0,
  rotateZDeg: 0,
  slicingAxis: 'Y',
  sliceOffsetRatio: 0.5,
};

const initialBeamConfig: BeamSystemConfig = {
  enabled: true,
  beamWidthMm: 10.0,
  clearanceMm: 0.05,
  minWallMarginMm: 2.5,
  showBeamsIn3D: true,
};

const initialExportConfig: ExportSheetConfig = {
  presetId: '600x400',
  sheetWidthMm: 600,
  sheetHeightMm: 400,
  marginMm: 5,
  partSpacingMm: 4,
  allowRotation90: true,
  includeBeams: true,
  includeLayerNumbers: true,
  includeAlignmentGhost: true,
  labelFontSizeMm: 4.0,
  outerCutColor: '#FF0000',
  innerCutColor: '#0066FF',
  engraveLabelColor: '#000000',
  engraveAlignColor: '#00AA44',
};

const initialPreset = MATERIAL_PRESETS[2];
const defaultSampleGeom = createSampleGeometry('twisted-tower');
const initialSliceResult = sliceGeometry(
  defaultSampleGeom,
  initialTransform,
  5.0
);
const initialAutoBeams = autoGenerateBeams(
  initialSliceResult.layers,
  5.0,
  initialBeamConfig
);
const initialBeamApplied = applyBeamsToLayers(
  initialSliceResult.layers,
  initialAutoBeams,
  5.0,
  initialBeamConfig
);
const initialBeamProfiles = generateBeamCutProfiles(
  initialBeamApplied.updatedBeams,
  5.0,
  initialBeamConfig
);

export const useSculptureStore = create<SculptureState>((set, get) => ({
  projectName: 'twisted-tower',
  humanReadableSave: true,
  pendingCustomStlFileName: null,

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

  beamConfig: initialBeamConfig,
  beams: initialBeamApplied.updatedBeams,
  beamCutProfiles: initialBeamProfiles,
  selectedBeamId: initialBeamApplied.updatedBeams[0]?.id || null,

  layers: initialBeamApplied.updatedLayers,
  selectedLayerIndex: Math.max(
    1,
    Math.floor(initialSliceResult.layers.length / 2)
  ),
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

  exportConfig: initialExportConfig,
  partOverrides: {},
  labelOverrides: {},
  activeExportSheetIndex: 0,
  selectedExportPartId: null,

  setProjectName: (name) => set({ projectName: name }),
  setHumanReadableSave: (flag) => set({ humanReadableSave: flag }),
  dismissPendingCustomStl: () => set({ pendingCustomStlFileName: null }),

  loadProjectData: (project) => {
    const applyLoadedStateWithGeometry = (
      geom: THREE.BufferGeometry,
      missingStlFile: string | null
    ) => {
      const { transform } = project.model;
      const { layerThicknessMm } = project.material;
      const { config: beamConfig, beams: savedBeams } = project.beamSystem;

      const sliceRes = sliceGeometry(geom, transform, layerThicknessMm);
      const totalLayers = sliceRes.layers.length;

      const clampedBeams: ConnectorBeam[] = savedBeams.map((b) => {
        const start = Math.max(1, Math.min(Math.max(1, totalLayers), b.startLayer));
        const end = Math.max(start, Math.min(Math.max(1, totalLayers), b.endLayer));
        return {
          id: b.id,
          x: b.x,
          y: b.y,
          angleDeg: b.angleDeg,
          widthMm: b.widthMm,
          startLayer: start,
          endLayer: end,
          validLayers: [],
        };
      });

      const { updatedLayers, updatedBeams } = applyBeamsToLayers(
        sliceRes.layers,
        clampedBeams,
        layerThicknessMm,
        beamConfig
      );
      const profiles = generateBeamCutProfiles(
        updatedBeams,
        layerThicknessMm,
        beamConfig
      );

      set({
        projectName: project.projectName,
        humanReadableSave: project.humanReadable,
        pendingCustomStlFileName: missingStlFile,
        activeTab: project.workspace.activeTab,
        sampleId: project.model.sampleId,
        customFileName: project.model.customFileName,
        sourceGeometry: geom,
        preparedGeometry: sliceRes.preparedGeometry,
        boundingSize: sliceRes.boundingSize,
        transform,
        selectedPresetId: project.material.selectedPresetId,
        layerThicknessMm,
        faceColor: project.material.faceColor,
        edgeColor: project.material.edgeColor,
        materialRoughness: project.material.materialRoughness,
        beamConfig,
        beams: updatedBeams,
        beamCutProfiles: profiles,
        selectedBeamId: updatedBeams[0]?.id || null,
        layers: updatedLayers,
        selectedLayerIndex: Math.max(
          1,
          Math.min(Math.max(1, totalLayers), project.workspace.selectedLayerIndex)
        ),
        showGhostLayer2D: project.workspace.showGhostLayer2D,
        lighting: {
          ...project.workspace.lighting,
          maxVisibleLayer: Math.max(
            1,
            Math.min(
              Math.max(1, totalLayers),
              project.workspace.lighting.maxVisibleLayer || totalLayers
            )
          ),
        },
        exportConfig: project.exportStudio.config,
        partOverrides: project.exportStudio.partOverrides,
        labelOverrides: project.exportStudio.labelOverrides,
        activeExportSheetIndex: 0,
        selectedExportPartId: null,
      });
    };

    const targetSampleId = project.model.sampleId;

    if (targetSampleId === 'tori-gate') {
      loadToriGateGeometry()
        .then((geom) => {
          applyLoadedStateWithGeometry(geom, null);
        })
        .catch((err) => {
          console.error('Failed to load Torii Gate model for project:', err);
        });
      return;
    }

    if (targetSampleId === 'custom-stl') {
      const currentState = get();
      const targetFile = project.model.customFileName || 'custom_model.stl';
      // If this exact custom STL is already loaded in memory, reuse it immediately
      const isAlreadyLoaded =
        currentState.sampleId === 'custom-stl' &&
        currentState.customFileName === project.model.customFileName;

      applyLoadedStateWithGeometry(
        currentState.sourceGeometry,
        isAlreadyLoaded ? null : targetFile
      );
      return;
    }

    const sampleGeom = createSampleGeometry(targetSampleId);
    applyLoadedStateWithGeometry(sampleGeom, null);
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  loadSampleModel: (id) => {
    if (id === 'tori-gate') {
      loadToriGateGeometry()
        .then((geom) => {
          set((state) => ({
            projectName: id,
            pendingCustomStlFileName: null,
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
          get().reslice(true);
        })
        .catch((err) => {
          console.error('Failed to load Torii Gate model:', err);
        });
      return;
    }

    const geom = createSampleGeometry(id);
    set((state) => ({
      projectName: id,
      pendingCustomStlFileName: null,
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
    get().reslice(true);
  },

  loadCustomStlGeometry: (geometry, fileName, preserveProjectState = false) => {
    geometry.computeVertexNormals();

    if (preserveProjectState) {
      const state = get();
      const sliceRes = sliceGeometry(
        geometry,
        state.transform,
        state.layerThicknessMm
      );
      const totalLayers = sliceRes.layers.length;
      const clampedBeams = state.beams.map((b) => {
        const start = Math.max(1, Math.min(Math.max(1, totalLayers), b.startLayer));
        const end = Math.max(start, Math.min(Math.max(1, totalLayers), b.endLayer));
        return {
          ...b,
          startLayer: start,
          endLayer: end,
        };
      });
      const { updatedLayers, updatedBeams } = applyBeamsToLayers(
        sliceRes.layers,
        clampedBeams,
        state.layerThicknessMm,
        state.beamConfig
      );
      const profiles = generateBeamCutProfiles(
        updatedBeams,
        state.layerThicknessMm,
        state.beamConfig
      );

      set({
        sampleId: 'custom-stl',
        customFileName: fileName,
        pendingCustomStlFileName: null,
        sourceGeometry: geometry,
        preparedGeometry: sliceRes.preparedGeometry,
        boundingSize: sliceRes.boundingSize,
        layers: updatedLayers,
        beams: updatedBeams,
        beamCutProfiles: profiles,
        selectedLayerIndex: Math.min(
          state.selectedLayerIndex,
          Math.max(1, totalLayers)
        ),
        lighting: {
          ...state.lighting,
          maxVisibleLayer: totalLayers,
        },
      });
      return;
    }

    const cleanName = fileName.replace(/\.stl$/i, '') || 'custom-sculpture';
    set((state) => ({
      projectName: cleanName,
      pendingCustomStlFileName: null,
      sampleId: 'custom-stl',
      customFileName: fileName,
      sourceGeometry: geometry,
      transform: {
        ...state.transform,
        slicingAxis: 'Z',
        rotateXDeg: 0,
        rotateYDeg: 0,
        rotateZDeg: 0,
      },
    }));
    get().reslice(true);
  },

  updateTransform: (partial) => {
    set((state) => ({
      transform: { ...state.transform, ...partial },
    }));
    get().reslice(true);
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
    get().reslice(true);
  },

  setLayerThicknessMm: (thickness) => {
    const clamped = Math.max(1.0, Math.min(30.0, thickness));
    set({ layerThicknessMm: clamped });
    get().reslice(true);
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

  updateBeamConfig: (partial) => {
    const nextConfig = { ...get().beamConfig, ...partial };
    const updatedBeamsWidth =
      partial.beamWidthMm !== undefined
        ? get().beams.map((b) => ({ ...b, widthMm: partial.beamWidthMm! }))
        : get().beams;

    const { layers, layerThicknessMm } = get();
    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      layers,
      updatedBeamsWidth,
      layerThicknessMm,
      nextConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      nextConfig
    );

    set({
      beamConfig: nextConfig,
      beams: updatedBeams,
      layers: updatedLayers,
      beamCutProfiles: profiles,
    });
  },

  setSelectedBeamId: (id) => set({ selectedBeamId: id }),

  autoPlaceBeams: () => {
    const { layers, layerThicknessMm, beamConfig } = get();
    const autoBeams = autoGenerateBeams(layers, layerThicknessMm, beamConfig);
    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      layers,
      autoBeams,
      layerThicknessMm,
      beamConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      beamConfig
    );
    set({
      beams: updatedBeams,
      layers: updatedLayers,
      beamCutProfiles: profiles,
      selectedBeamId: updatedBeams[0]?.id || null,
    });
  },

  addBeam: () => {
    const { beams, layers, layerThicknessMm, beamConfig } = get();
    const usedIds = new Set(beams.map((b) => b.id));
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let nextId = 'A';
    for (const ch of alphabet) {
      if (!usedIds.has(ch)) {
        nextId = ch;
        break;
      }
    }

    const midLayer = layers[Math.floor(layers.length / 2)];
    const centroid = midLayer?.islands[0]?.centroid || { x: 0, y: 0 };
    const offset = beams.length * 8;

    const newBeam: ConnectorBeam = {
      id: nextId,
      x: Math.round(centroid.x + offset),
      y: Math.round(centroid.y),
      angleDeg: 0,
      widthMm: beamConfig.beamWidthMm,
      startLayer: 1,
      endLayer: Math.max(1, layers.length),
      validLayers: [],
    };

    const nextBeams = [...beams, newBeam];
    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      layers,
      nextBeams,
      layerThicknessMm,
      beamConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      beamConfig
    );

    set({
      beams: updatedBeams,
      layers: updatedLayers,
      beamCutProfiles: profiles,
      selectedBeamId: nextId,
    });
  },

  updateBeam: (id, partial) => {
    const { beams, layers, layerThicknessMm, beamConfig } = get();
    const nextBeams = beams.map((b) => {
      if (b.id !== id) return b;
      const merged = { ...b, ...partial };
      merged.startLayer = Math.max(
        1,
        Math.min(layers.length, merged.startLayer)
      );
      merged.endLayer = Math.max(
        merged.startLayer,
        Math.min(layers.length, merged.endLayer)
      );
      return merged;
    });

    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      layers,
      nextBeams,
      layerThicknessMm,
      beamConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      beamConfig
    );

    set({
      beams: updatedBeams,
      layers: updatedLayers,
      beamCutProfiles: profiles,
    });
  },

  removeBeam: (id) => {
    const { beams, layers, layerThicknessMm, beamConfig, selectedBeamId } = get();
    const nextBeams = beams.filter((b) => b.id !== id);
    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      layers,
      nextBeams,
      layerThicknessMm,
      beamConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      beamConfig
    );

    set({
      beams: updatedBeams,
      layers: updatedLayers,
      beamCutProfiles: profiles,
      selectedBeamId:
        selectedBeamId === id
          ? updatedBeams[0]?.id || null
          : selectedBeamId,
    });
  },

  updateExportConfig: (partial) => {
    set((state) => {
      const next = { ...state.exportConfig, ...partial };
      // If user manually changes sheetWidthMm or sheetHeightMm, mark presetId as custom unless presetId was also explicitly provided
      if (
        (partial.sheetWidthMm !== undefined ||
          partial.sheetHeightMm !== undefined) &&
        partial.presetId === undefined
      ) {
        const match = SHEET_SIZE_PRESETS.find(
          (p) =>
            p.widthMm === next.sheetWidthMm && p.heightMm === next.sheetHeightMm
        );
        next.presetId = match ? match.id : 'custom';
      }
      // If sheet dimensions, margin, spacing, or rotation setting changed, clear manual overrides so parts re-compact cleanly
      const layoutChanged =
        partial.sheetWidthMm !== undefined ||
        partial.sheetHeightMm !== undefined ||
        partial.marginMm !== undefined ||
        partial.partSpacingMm !== undefined ||
        partial.allowRotation90 !== undefined;

      return {
        exportConfig: next,
        ...(layoutChanged
          ? { partOverrides: {}, activeExportSheetIndex: 0 }
          : {}),
      };
    });
  },

  selectExportSheetPreset: (presetId) => {
    const preset = SHEET_SIZE_PRESETS.find((p) => p.id === presetId);
    if (!preset) {
      set((state) => ({
        exportConfig: { ...state.exportConfig, presetId: 'custom' },
      }));
      return;
    }
    set((state) => ({
      exportConfig: {
        ...state.exportConfig,
        presetId: preset.id,
        sheetWidthMm: preset.widthMm,
        sheetHeightMm: preset.heightMm,
      },
      partOverrides: {},
      activeExportSheetIndex: 0,
    }));
  },

  setPartOverride: (partId, override) => {
    set((state) => ({
      partOverrides: {
        ...state.partOverrides,
        [partId]: override,
      },
    }));
  },

  resetPartOverrides: () => {
    set({
      partOverrides: {},
      activeExportSheetIndex: 0,
    });
  },

  setLabelOverride: (partId, pos) => {
    set((state) => ({
      labelOverrides: {
        ...state.labelOverrides,
        [partId]: { x: pos.x, y: pos.y },
      },
    }));
  },

  resetLabelOverride: (partId) => {
    set((state) => {
      if (!state.labelOverrides[partId]) return state;
      const next = { ...state.labelOverrides };
      delete next[partId];
      return { labelOverrides: next };
    });
  },

  resetLabelOverrides: () => {
    set({ labelOverrides: {} });
  },

  setActiveExportSheetIndex: (sheetIndex) => {
    set({ activeExportSheetIndex: Math.max(0, sheetIndex) });
  },

  setSelectedExportPartId: (partId) => {
    set({ selectedExportPartId: partId });
  },

  reslice: (recomputeBeams = false) => {
    const {
      sourceGeometry,
      transform,
      layerThicknessMm,
      selectedLayerIndex,
      beamConfig,
      beams,
    } = get();
    const res = sliceGeometry(sourceGeometry, transform, layerThicknessMm);
    const newCount = res.layers.length;

    const candidateBeams =
      recomputeBeams || beams.length === 0
        ? autoGenerateBeams(res.layers, layerThicknessMm, beamConfig)
        : beams.map((b) => ({
            ...b,
            startLayer: Math.min(b.startLayer, Math.max(1, newCount)),
            endLayer: Math.min(b.endLayer, Math.max(1, newCount)),
          }));

    const { updatedLayers, updatedBeams } = applyBeamsToLayers(
      res.layers,
      candidateBeams,
      layerThicknessMm,
      beamConfig
    );
    const profiles = generateBeamCutProfiles(
      updatedBeams,
      layerThicknessMm,
      beamConfig
    );

    set((state) => ({
      layers: updatedLayers,
      beams: updatedBeams,
      beamCutProfiles: profiles,
      selectedBeamId:
        state.selectedBeamId &&
        updatedBeams.some((b) => b.id === state.selectedBeamId)
          ? state.selectedBeamId
          : updatedBeams[0]?.id || null,
      preparedGeometry: res.preparedGeometry,
      boundingSize: res.boundingSize,
      selectedLayerIndex: Math.min(selectedLayerIndex, Math.max(1, newCount)),
      partOverrides: {},
      labelOverrides: {},
      activeExportSheetIndex: 0,
      lighting: {
        ...state.lighting,
        maxVisibleLayer: newCount,
      },
    }));
  },
}));
