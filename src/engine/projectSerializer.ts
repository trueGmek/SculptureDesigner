import * as THREE from 'three';
import {
  ActiveTab,
  BeamSystemConfig,
  ConnectorBeam,
  ExportSheetConfig,
  LightingSettings,
  ModelTransform,
  PartPlacementOverride,
  Point2D,
  ProjectLlmContext,
  SampleModelId,
  SculptureProjectFile,
  SliceLayer,
  SlicingAxis,
} from '../types/sculpture';

export interface SerializableStoreSnapshot {
  projectName: string;
  activeTab: ActiveTab;
  sampleId: SampleModelId;
  customFileName: string | null;
  boundingSize: THREE.Vector3;
  transform: ModelTransform;
  selectedPresetId: string;
  layerThicknessMm: number;
  faceColor: string;
  edgeColor: string;
  materialRoughness: number;
  beamConfig: BeamSystemConfig;
  beams: ConnectorBeam[];
  layers: SliceLayer[];
  selectedLayerIndex: number;
  showGhostLayer2D: boolean;
  lighting: LightingSettings;
  exportConfig: ExportSheetConfig;
  partOverrides: Record<string, PartPlacementOverride>;
  labelOverrides: Record<string, Point2D>;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function buildLlmContext(state: SerializableStoreSnapshot): ProjectLlmContext {
  const layerSummary = state.layers.map((layer) => {
    const connectedBeams = state.beams
      .filter((b) => b.validLayers.includes(layer.index))
      .map((b) => b.id)
      .sort();

    return {
      index: layer.index,
      zHeightMm: round2(layer.zHeight),
      islandCount: layer.islands.length,
      boundsMm: {
        minX: round2(layer.bounds.minX),
        maxX: round2(layer.bounds.maxX),
        minY: round2(layer.bounds.minY),
        maxY: round2(layer.bounds.maxY),
      },
      connectedBeams,
    };
  });

  return {
    description:
      'SculptureDesigner project file. Edit model.transform, material, beamSystem.beams, or exportStudio to modify the sculpture. _llmContext is read-only reference metadata generated on save.',
    unitsAndCoordinates: {
      linearUnit: 'mm',
      rotationUnit: 'degrees (-180 to 180)',
      layerIndexing: '1-based (1 to totalLayers)',
      beamAngleDeg: '0 (slot width along X) | 90 (slot width along Y)',
    },
    computedMetrics: {
      boundingSizeMm: {
        x: round2(state.boundingSize.x),
        y: round2(state.boundingSize.y),
        z: round2(state.boundingSize.z),
      },
      totalLayers: state.layers.length,
      layerSummary,
    },
  };
}

/**
 * Serializes the current project state to a deterministic text string (JSON).
 * - Sorted keys and 0.01mm coordinate rounding ensure clean `git diff` output.
 * - When `humanReadable` is true, formats with 2-space indentation and embeds `_llmContext`.
 * - When `humanReadable` is false, outputs compact single-line JSON without `_llmContext`.
 */
export function serializeProject(
  state: SerializableStoreSnapshot,
  options: { humanReadable: boolean; projectName?: string }
): string {
  const { humanReadable } = options;
  const projectName = (options.projectName || state.projectName || 'sculpture-project').trim();

  // Sort beams by ID for deterministic diffing
  const sortedBeams = [...state.beams]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((b) => ({
      id: b.id,
      x: round2(b.x),
      y: round2(b.y),
      angleDeg: (b.angleDeg === 90 ? 90 : 0) as 0 | 90,
      widthMm: round2(b.widthMm),
      startLayer: b.startLayer,
      endLayer: b.endLayer,
      ...(humanReadable ? { validLayers: [...b.validLayers].sort((x, y) => x - y) } : {}),
    }));

  // Sort partOverrides keys alphabetically
  const sortedPartOverrides: Record<string, PartPlacementOverride> = {};
  for (const key of Object.keys(state.partOverrides).sort()) {
    const ov = state.partOverrides[key];
    sortedPartOverrides[key] = {
      sheetIndex: ov.sheetIndex,
      x: round2(ov.x),
      y: round2(ov.y),
      rotated90: Boolean(ov.rotated90),
    };
  }

  // Sort labelOverrides keys alphabetically
  const sortedLabelOverrides: Record<string, Point2D> = {};
  for (const key of Object.keys(state.labelOverrides).sort()) {
    const pos = state.labelOverrides[key];
    sortedLabelOverrides[key] = {
      x: round2(pos.x),
      y: round2(pos.y),
    };
  }

  const projectData: SculptureProjectFile = {
    schemaVersion: '1.0',
    projectName,
    savedAt: new Date().toISOString(),
    humanReadable,
    ...(humanReadable ? { _llmContext: buildLlmContext(state) } : {}),
    model: {
      sampleId: state.sampleId,
      customFileName: state.sampleId === 'custom-stl' ? state.customFileName : null,
      transform: {
        targetHeightMm: round2(state.transform.targetHeightMm),
        rotateXDeg: round2(state.transform.rotateXDeg),
        rotateYDeg: round2(state.transform.rotateYDeg),
        rotateZDeg: round2(state.transform.rotateZDeg),
        slicingAxis: state.transform.slicingAxis,
        sliceOffsetRatio: round2(state.transform.sliceOffsetRatio),
      },
    },
    material: {
      selectedPresetId: state.selectedPresetId,
      layerThicknessMm: round2(state.layerThicknessMm),
      faceColor: state.faceColor,
      edgeColor: state.edgeColor,
      materialRoughness: round2(state.materialRoughness),
    },
    beamSystem: {
      config: {
        enabled: Boolean(state.beamConfig.enabled),
        beamWidthMm: round2(state.beamConfig.beamWidthMm),
        clearanceMm: round2(state.beamConfig.clearanceMm),
        minWallMarginMm: round2(state.beamConfig.minWallMarginMm),
        showBeamsIn3D: Boolean(state.beamConfig.showBeamsIn3D),
      },
      beams: sortedBeams,
    },
    exportStudio: {
      config: {
        presetId: state.exportConfig.presetId,
        sheetWidthMm: round2(state.exportConfig.sheetWidthMm),
        sheetHeightMm: round2(state.exportConfig.sheetHeightMm),
        marginMm: round2(state.exportConfig.marginMm),
        partSpacingMm: round2(state.exportConfig.partSpacingMm),
        allowRotation90: Boolean(state.exportConfig.allowRotation90),
        includeBeams: Boolean(state.exportConfig.includeBeams),
        includeLayerNumbers: Boolean(state.exportConfig.includeLayerNumbers),
        includeAlignmentGhost: Boolean(state.exportConfig.includeAlignmentGhost),
        labelFontSizeMm: round2(state.exportConfig.labelFontSizeMm),
        outerCutColor: state.exportConfig.outerCutColor,
        innerCutColor: state.exportConfig.innerCutColor,
        engraveLabelColor: state.exportConfig.engraveLabelColor,
        engraveAlignColor: state.exportConfig.engraveAlignColor,
      },
      partOverrides: sortedPartOverrides,
      labelOverrides: sortedLabelOverrides,
    },
    workspace: {
      activeTab: state.activeTab,
      selectedLayerIndex: state.selectedLayerIndex,
      showGhostLayer2D: Boolean(state.showGhostLayer2D),
      lighting: {
        azimuth: round2(state.lighting.azimuth),
        elevation: round2(state.lighting.elevation),
        intensity: round2(state.lighting.intensity),
        ambientIntensity: round2(state.lighting.ambientIntensity),
        lightColor: state.lighting.lightColor,
        environmentPreset: state.lighting.environmentPreset,
        showShadows: Boolean(state.lighting.showShadows),
        explodeFactor: round2(state.lighting.explodeFactor),
        maxVisibleLayer: state.lighting.maxVisibleLayer,
        autoRotate: Boolean(state.lighting.autoRotate),
        showWireframeEdges: Boolean(state.lighting.showWireframeEdges),
      },
    },
  };

  if (humanReadable) {
    return JSON.stringify(projectData, null, 2) + '\n';
  }
  return JSON.stringify(projectData);
}

const VALID_SAMPLE_IDS: SampleModelId[] = [
  'torus-knot',
  'twisted-tower',
  'sculptural-vase',
  'abstract-figure',
  'tori-gate',
  'custom-stl',
];

const VALID_AXES: SlicingAxis[] = ['X', 'Y', 'Z'];
const VALID_TABS: ActiveTab[] = ['setup', 'slices2d', 'inspection', 'export'];

/**
 * Parses and validates a serialized project JSON string, filling in safe defaults
 * so hand-edited or LLM-modified files load reliably.
 */
export function deserializeProject(rawText: string): SculptureProjectFile {
  let raw: Record<string, any>;
  try {
    raw = JSON.parse(rawText);
  } catch (err) {
    throw new Error(
      `Invalid JSON syntax in project file: ${(err as Error).message}`
    );
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('Project file must contain a JSON object.');
  }

  if (!raw.model && !raw.material && !raw.beamSystem) {
    throw new Error(
      'Unrecognized project file format: missing model, material, or beamSystem sections.'
    );
  }

  const rawModel = raw.model || {};
  const rawTransform = rawModel.transform || {};
  const sampleId: SampleModelId = VALID_SAMPLE_IDS.includes(rawModel.sampleId)
    ? rawModel.sampleId
    : 'twisted-tower';

  const slicingAxis: SlicingAxis = VALID_AXES.includes(rawTransform.slicingAxis)
    ? rawTransform.slicingAxis
    : sampleId === 'custom-stl'
      ? 'Z'
      : 'Y';

  const rawMaterial = raw.material || {};
  const rawBeamSys = raw.beamSystem || {};
  const rawBeamCfg = rawBeamSys.config || {};
  const rawBeams: any[] = Array.isArray(rawBeamSys.beams) ? rawBeamSys.beams : [];

  const beamWidthDefault =
    typeof rawBeamCfg.beamWidthMm === 'number'
      ? Math.max(3, Math.min(50, rawBeamCfg.beamWidthMm))
      : 10.0;

  const parsedBeams = rawBeams.map((b, idx) => ({
    id: typeof b?.id === 'string' && b.id.trim() ? b.id.trim() : String.fromCharCode(65 + idx),
    x: typeof b?.x === 'number' ? b.x : 0,
    y: typeof b?.y === 'number' ? b.y : 0,
    angleDeg: (b?.angleDeg === 90 ? 90 : 0) as 0 | 90,
    widthMm: typeof b?.widthMm === 'number' ? Math.max(3, Math.min(50, b.widthMm)) : beamWidthDefault,
    startLayer: typeof b?.startLayer === 'number' ? Math.max(1, Math.round(b.startLayer)) : 1,
    endLayer: typeof b?.endLayer === 'number' ? Math.max(1, Math.round(b.endLayer)) : 999,
  }));

  const rawExport = raw.exportStudio || {};
  const rawExportCfg = rawExport.config || {};

  const parsedPartOverrides: Record<string, PartPlacementOverride> = {};
  if (rawExport.partOverrides && typeof rawExport.partOverrides === 'object') {
    for (const [k, v] of Object.entries<any>(rawExport.partOverrides)) {
      if (v && typeof v === 'object') {
        parsedPartOverrides[k] = {
          sheetIndex: Math.max(0, Number(v.sheetIndex) || 0),
          x: Number(v.x) || 0,
          y: Number(v.y) || 0,
          rotated90: Boolean(v.rotated90),
        };
      }
    }
  }

  const parsedLabelOverrides: Record<string, Point2D> = {};
  if (rawExport.labelOverrides && typeof rawExport.labelOverrides === 'object') {
    for (const [k, v] of Object.entries<any>(rawExport.labelOverrides)) {
      if (v && typeof v === 'object') {
        parsedLabelOverrides[k] = {
          x: Number(v.x) || 0,
          y: Number(v.y) || 0,
        };
      }
    }
  }

  const rawWorkspace = raw.workspace || {};
  const rawLighting = rawWorkspace.lighting || {};
  const activeTab: ActiveTab = VALID_TABS.includes(rawWorkspace.activeTab)
    ? rawWorkspace.activeTab
    : 'setup';

  const validEnvPresets = ['studio', 'warm-gallery', 'dramatic', 'daylight'] as const;
  const environmentPreset = validEnvPresets.includes(rawLighting.environmentPreset)
    ? rawLighting.environmentPreset
    : 'warm-gallery';

  return {
    schemaVersion: '1.0',
    projectName:
      typeof raw.projectName === 'string' && raw.projectName.trim()
        ? raw.projectName.trim()
        : sampleId,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    humanReadable: raw.humanReadable !== undefined ? Boolean(raw.humanReadable) : true,
    model: {
      sampleId,
      customFileName:
        typeof rawModel.customFileName === 'string' ? rawModel.customFileName : null,
      transform: {
        targetHeightMm:
          typeof rawTransform.targetHeightMm === 'number'
            ? Math.max(20, Math.min(2000, rawTransform.targetHeightMm))
            : 180,
        rotateXDeg: Number(rawTransform.rotateXDeg) || 0,
        rotateYDeg: Number(rawTransform.rotateYDeg) || 0,
        rotateZDeg: Number(rawTransform.rotateZDeg) || 0,
        slicingAxis,
        sliceOffsetRatio:
          typeof rawTransform.sliceOffsetRatio === 'number'
            ? Math.max(0.05, Math.min(0.95, rawTransform.sliceOffsetRatio))
            : 0.5,
      },
    },
    material: {
      selectedPresetId:
        typeof rawMaterial.selectedPresetId === 'string'
          ? rawMaterial.selectedPresetId
          : 'plywood-6mm',
      layerThicknessMm:
        typeof rawMaterial.layerThicknessMm === 'number'
          ? Math.max(1.0, Math.min(30.0, rawMaterial.layerThicknessMm))
          : 5.0,
      faceColor:
        typeof rawMaterial.faceColor === 'string' ? rawMaterial.faceColor : '#e8cfa6',
      edgeColor:
        typeof rawMaterial.edgeColor === 'string' ? rawMaterial.edgeColor : '#4a2e18',
      materialRoughness:
        typeof rawMaterial.materialRoughness === 'number'
          ? rawMaterial.materialRoughness
          : 0.62,
    },
    beamSystem: {
      config: {
        enabled: rawBeamCfg.enabled !== undefined ? Boolean(rawBeamCfg.enabled) : true,
        beamWidthMm: beamWidthDefault,
        clearanceMm:
          typeof rawBeamCfg.clearanceMm === 'number' ? rawBeamCfg.clearanceMm : 0.05,
        minWallMarginMm:
          typeof rawBeamCfg.minWallMarginMm === 'number' ? rawBeamCfg.minWallMarginMm : 2.5,
        showBeamsIn3D:
          rawBeamCfg.showBeamsIn3D !== undefined ? Boolean(rawBeamCfg.showBeamsIn3D) : true,
      },
      beams: parsedBeams,
    },
    exportStudio: {
      config: {
        presetId:
          typeof rawExportCfg.presetId === 'string' ? rawExportCfg.presetId : '600x400',
        sheetWidthMm:
          typeof rawExportCfg.sheetWidthMm === 'number'
            ? Math.max(50, rawExportCfg.sheetWidthMm)
            : 600,
        sheetHeightMm:
          typeof rawExportCfg.sheetHeightMm === 'number'
            ? Math.max(50, rawExportCfg.sheetHeightMm)
            : 400,
        marginMm: typeof rawExportCfg.marginMm === 'number' ? rawExportCfg.marginMm : 5,
        partSpacingMm:
          typeof rawExportCfg.partSpacingMm === 'number' ? rawExportCfg.partSpacingMm : 4,
        allowRotation90:
          rawExportCfg.allowRotation90 !== undefined
            ? Boolean(rawExportCfg.allowRotation90)
            : true,
        includeBeams:
          rawExportCfg.includeBeams !== undefined
            ? Boolean(rawExportCfg.includeBeams)
            : true,
        includeLayerNumbers:
          rawExportCfg.includeLayerNumbers !== undefined
            ? Boolean(rawExportCfg.includeLayerNumbers)
            : true,
        includeAlignmentGhost:
          rawExportCfg.includeAlignmentGhost !== undefined
            ? Boolean(rawExportCfg.includeAlignmentGhost)
            : true,
        labelFontSizeMm:
          typeof rawExportCfg.labelFontSizeMm === 'number'
            ? rawExportCfg.labelFontSizeMm
            : 4.0,
        outerCutColor:
          typeof rawExportCfg.outerCutColor === 'string'
            ? rawExportCfg.outerCutColor
            : '#FF0000',
        innerCutColor:
          typeof rawExportCfg.innerCutColor === 'string'
            ? rawExportCfg.innerCutColor
            : '#0066FF',
        engraveLabelColor:
          typeof rawExportCfg.engraveLabelColor === 'string'
            ? rawExportCfg.engraveLabelColor
            : '#000000',
        engraveAlignColor:
          typeof rawExportCfg.engraveAlignColor === 'string'
            ? rawExportCfg.engraveAlignColor
            : '#00AA44',
      },
      partOverrides: parsedPartOverrides,
      labelOverrides: parsedLabelOverrides,
    },
    workspace: {
      activeTab,
      selectedLayerIndex:
        typeof rawWorkspace.selectedLayerIndex === 'number'
          ? Math.max(1, Math.round(rawWorkspace.selectedLayerIndex))
          : 1,
      showGhostLayer2D:
        rawWorkspace.showGhostLayer2D !== undefined
          ? Boolean(rawWorkspace.showGhostLayer2D)
          : true,
      lighting: {
        azimuth: typeof rawLighting.azimuth === 'number' ? rawLighting.azimuth : 45,
        elevation: typeof rawLighting.elevation === 'number' ? rawLighting.elevation : 52,
        intensity: typeof rawLighting.intensity === 'number' ? rawLighting.intensity : 2.4,
        ambientIntensity:
          typeof rawLighting.ambientIntensity === 'number'
            ? rawLighting.ambientIntensity
            : 0.55,
        lightColor:
          typeof rawLighting.lightColor === 'string' ? rawLighting.lightColor : '#fff5e4',
        environmentPreset,
        showShadows:
          rawLighting.showShadows !== undefined ? Boolean(rawLighting.showShadows) : true,
        explodeFactor:
          typeof rawLighting.explodeFactor === 'number' ? rawLighting.explodeFactor : 0,
        maxVisibleLayer:
          typeof rawLighting.maxVisibleLayer === 'number'
            ? rawLighting.maxVisibleLayer
            : 999,
        autoRotate: Boolean(rawLighting.autoRotate),
        showWireframeEdges: Boolean(rawLighting.showWireframeEdges),
      },
    },
  };
}
