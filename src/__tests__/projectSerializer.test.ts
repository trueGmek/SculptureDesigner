import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import {
  serializeProject,
  deserializeProject,
  SerializableStoreSnapshot,
} from '../engine/projectSerializer';
import { useSculptureStore } from '../store/useSculptureStore';
import { ConnectorBeam } from '../types/sculpture';

function createMockSnapshot(): SerializableStoreSnapshot {
  const state = useSculptureStore.getState();
  return {
    projectName: 'test-sculpture',
    activeTab: 'slices2d',
    sampleId: 'twisted-tower',
    customFileName: null,
    boundingSize: new THREE.Vector3(75.1234, 78.9876, 180.0),
    transform: {
      targetHeightMm: 220,
      rotateXDeg: 15,
      rotateYDeg: -30,
      rotateZDeg: 90,
      slicingAxis: 'Y',
      sliceOffsetRatio: 0.5,
    },
    selectedPresetId: 'plywood-3mm',
    layerThicknessMm: 4.0,
    faceColor: '#e8cfa6',
    edgeColor: '#4a2e18',
    materialRoughness: 0.62,
    beamConfig: {
      enabled: true,
      beamWidthMm: 12,
      clearanceMm: 0.1,
      minWallMarginMm: 2.5,
      showBeamsIn3D: true,
    },
    beams: [
      {
        id: 'B',
        x: 12.3456,
        y: -8.999,
        angleDeg: 90,
        widthMm: 12,
        startLayer: 2,
        endLayer: 18,
        validLayers: [2, 3, 4, 5],
      },
      {
        id: 'A',
        x: 0.111,
        y: 2.222,
        angleDeg: 0,
        widthMm: 12,
        startLayer: 1,
        endLayer: 20,
        validLayers: [1, 2, 3, 4, 5],
      },
    ],
    layers: state.layers.slice(0, 5),
    selectedLayerIndex: 3,
    showGhostLayer2D: false,
    lighting: {
      ...state.lighting,
      azimuth: 120,
      explodeFactor: 1.25,
    },
    exportConfig: {
      ...state.exportConfig,
      sheetWidthMm: 900,
      sheetHeightMm: 600,
    },
    partOverrides: {
      'layer-2-isl-0': { sheetIndex: 1, x: 100.556, y: 200.112, rotated90: true },
      'beam-A': { sheetIndex: 0, x: 15.0, y: 25.0, rotated90: false },
    },
    labelOverrides: {
      'layer-2-isl-0': { x: 45.678, y: 12.345 },
      'layer-1-isl-0': { x: 10.0, y: 20.0 },
    },
  };
}

describe('projectSerializer - serializeProject & deserializeProject', () => {
  it('serializes with humanReadable=true as formatted 2-space JSON including _llmContext', () => {
    const snapshot = createMockSnapshot();
    const json = serializeProject(snapshot, {
      humanReadable: true,
      projectName: 'My Tower Project',
    });

    // Should be multi-line with 2-space indentation and trailing newline
    expect(json.endsWith('\n')).toBe(true);
    expect(json.split('\n').length).toBeGreaterThan(20);
    expect(json).toContain('"_llmContext": {');

    const parsedRaw = JSON.parse(json);
    expect(parsedRaw.projectName).toBe('My Tower Project');
    expect(parsedRaw.humanReadable).toBe(true);
    expect(parsedRaw._llmContext).toBeDefined();
    expect(parsedRaw._llmContext.computedMetrics.totalLayers).toBe(5);
    expect(parsedRaw._llmContext.computedMetrics.boundingSizeMm).toEqual({
      x: 75.12,
      y: 78.99,
      z: 180,
    });
  });

  it('serializes with humanReadable=false as compact 1-line JSON without _llmContext', () => {
    const snapshot = createMockSnapshot();
    const json = serializeProject(snapshot, {
      humanReadable: false,
      projectName: 'Compact Project',
    });

    expect(json.includes('\n')).toBe(false);
    expect(json).not.toContain('_llmContext');

    const parsedRaw = JSON.parse(json);
    expect(parsedRaw.humanReadable).toBe(false);
    expect(parsedRaw._llmContext).toBeUndefined();
    expect(parsedRaw.beamSystem.beams[0].validLayers).toBeUndefined();
  });

  it('sorts beams, partOverrides, and labelOverrides deterministically and rounds numbers to 2 decimals for clean diffs', () => {
    const snapshot = createMockSnapshot();
    const json = serializeProject(snapshot, { humanReadable: true });
    const parsedRaw = JSON.parse(json);

    // Beams were provided as ['B', 'A'], should be serialized as ['A', 'B']
    expect(parsedRaw.beamSystem.beams.map((b: any) => b.id)).toEqual(['A', 'B']);
    expect(parsedRaw.beamSystem.beams[0].x).toBe(0.11);
    expect(parsedRaw.beamSystem.beams[0].y).toBe(2.22);
    expect(parsedRaw.beamSystem.beams[1].x).toBe(12.35);
    expect(parsedRaw.beamSystem.beams[1].y).toBe(-9);

    // partOverrides keys should be sorted alphabetically: ['beam-A', 'layer-2-isl-0']
    expect(Object.keys(parsedRaw.exportStudio.partOverrides)).toEqual([
      'beam-A',
      'layer-2-isl-0',
    ]);
    expect(parsedRaw.exportStudio.partOverrides['layer-2-isl-0'].x).toBe(100.56);

    // labelOverrides keys should be sorted alphabetically: ['layer-1-isl-0', 'layer-2-isl-0']
    expect(Object.keys(parsedRaw.exportStudio.labelOverrides)).toEqual([
      'layer-1-isl-0',
      'layer-2-isl-0',
    ]);
    expect(parsedRaw.exportStudio.labelOverrides['layer-2-isl-0'].x).toBe(45.68);
  });

  it('round-trips through serializeProject and deserializeProject accurately', () => {
    const snapshot = createMockSnapshot();
    const json = serializeProject(snapshot, {
      humanReadable: true,
      projectName: 'Roundtrip Sculpture',
    });
    const deserialized = deserializeProject(json);

    expect(deserialized.projectName).toBe('Roundtrip Sculpture');
    expect(deserialized.model.sampleId).toBe('twisted-tower');
    expect(deserialized.model.transform).toEqual({
      targetHeightMm: 220,
      rotateXDeg: 15,
      rotateYDeg: -30,
      rotateZDeg: 90,
      slicingAxis: 'Y',
      sliceOffsetRatio: 0.5,
    });
    expect(deserialized.material.layerThicknessMm).toBe(4.0);
    expect(deserialized.beamSystem.beams).toHaveLength(2);
    expect(deserialized.beamSystem.beams[1]).toMatchObject({
      id: 'B',
      x: 12.35,
      y: -9,
      angleDeg: 90,
      widthMm: 12,
      startLayer: 2,
      endLayer: 18,
    });
    expect(deserialized.exportStudio.partOverrides['layer-2-isl-0']).toEqual({
      sheetIndex: 1,
      x: 100.56,
      y: 200.11,
      rotated90: true,
    });
    expect(deserialized.workspace.activeTab).toBe('slices2d');
  });

  it('tolerates partial / LLM-hand-edited project JSON by filling safe defaults', () => {
    const handEditedJson = JSON.stringify({
      projectName: 'LLM Modified Project',
      model: {
        sampleId: 'sculptural-vase',
        transform: {
          targetHeightMm: 250,
        },
      },
      beamSystem: {
        beams: [
          { id: 'A', x: 15, y: -10, angleDeg: 90 },
        ],
      },
    });

    const parsed = deserializeProject(handEditedJson);
    expect(parsed.projectName).toBe('LLM Modified Project');
    expect(parsed.model.sampleId).toBe('sculptural-vase');
    expect(parsed.model.transform.targetHeightMm).toBe(250);
    expect(parsed.model.transform.slicingAxis).toBe('Y');
    expect(parsed.material.layerThicknessMm).toBe(5.0);
    expect(parsed.beamSystem.beams[0]).toEqual({
      id: 'A',
      x: 15,
      y: -10,
      angleDeg: 90,
      widthMm: 10,
      startLayer: 1,
      endLayer: 999,
    });
  });

  it('throws clear errors on invalid JSON or non-project objects', () => {
    expect(() => deserializeProject('{ invalid json ')).toThrow(
      /Invalid JSON syntax/
    );
    expect(() => deserializeProject('{"hello": "world"}')).toThrow(
      /Unrecognized project file format/
    );
  });
});

describe('useSculptureStore - project loading, beam transforms & custom STL reference', () => {
  beforeEach(() => {
    // Reset to default sample model before each test
    useSculptureStore.getState().loadSampleModel('twisted-tower');
  });

  it('loads a saved project into the store and preserves custom beam transforms and sheet overrides', () => {
    const snapshot = createMockSnapshot();
    snapshot.sampleId = 'sculptural-vase';
    const json = serializeProject(snapshot, {
      humanReadable: true,
      projectName: 'Vase Project',
    });
    const project = deserializeProject(json);

    useSculptureStore.getState().loadProjectData(project);

    const state = useSculptureStore.getState();
    expect(state.projectName).toBe('Vase Project');
    expect(state.sampleId).toBe('sculptural-vase');
    expect(state.transform.targetHeightMm).toBe(220);
    expect(state.layerThicknessMm).toBe(4.0);
    expect(state.beams.map((b) => b.id)).toEqual(['A', 'B']);
    expect(state.beams[1].x).toBe(12.35);
    expect(state.beams[1].y).toBe(-9);
    expect(state.beams[1].angleDeg).toBe(90);
    expect(state.partOverrides['layer-2-isl-0']).toEqual({
      sheetIndex: 1,
      x: 100.56,
      y: 200.11,
      rotated90: true,
    });
  });

  it('updates beam position (x, y) and rotation (angleDeg) via updateBeam', () => {
    const store = useSculptureStore.getState();
    const firstBeam: ConnectorBeam | undefined = store.beams[0];
    expect(firstBeam).toBeDefined();

    store.updateBeam(firstBeam.id, {
      x: 14,
      y: -6,
      angleDeg: 90,
      startLayer: 3,
      endLayer: 15,
    });

    const updated = useSculptureStore
      .getState()
      .beams.find((b) => b.id === firstBeam.id)!;
    expect(updated.x).toBe(14);
    expect(updated.y).toBe(-6);
    expect(updated.angleDeg).toBe(90);
    expect(updated.startLayer).toBe(3);
    expect(updated.endLayer).toBe(15);
  });

  it('stages pendingCustomStlFileName when loading a project referencing an unloaded custom STL, and preserves project state when attached', () => {
    const snapshot = createMockSnapshot();
    snapshot.sampleId = 'custom-stl';
    snapshot.customFileName = 'dragon_statue.stl';

    const project = deserializeProject(
      serializeProject(snapshot, { humanReadable: true })
    );

    useSculptureStore.getState().loadProjectData(project);

    const stagedState = useSculptureStore.getState();
    expect(stagedState.sampleId).toBe('custom-stl');
    expect(stagedState.customFileName).toBe('dragon_statue.stl');
    expect(stagedState.pendingCustomStlFileName).toBe('dragon_statue.stl');

    // Now simulate attaching the custom STL with preserveProjectState = true
    const boxGeom = new THREE.BoxGeometry(60, 60, 120);
    useSculptureStore
      .getState()
      .loadCustomStlGeometry(boxGeom, 'dragon_statue.stl', true);

    const finalState = useSculptureStore.getState();
    expect(finalState.pendingCustomStlFileName).toBeNull();
    expect(finalState.customFileName).toBe('dragon_statue.stl');
    // Saved project transform and overrides should still be intact
    expect(finalState.transform.targetHeightMm).toBe(220);
    expect(finalState.beams.map((b) => b.id)).toEqual(['A', 'B']);
    expect(finalState.partOverrides['layer-2-isl-0'].sheetIndex).toBe(1);
  });

  it('loads a saved project fixture file (.sculp.json) from disk into the store', () => {
    const fixturePath = resolve(
      __dirname,
      'fixtures/sampleProject.sculp.json'
    );
    const rawFileText = readFileSync(fixturePath, 'utf-8');

    const project = deserializeProject(rawFileText);
    useSculptureStore.getState().loadProjectData(project);

    const state = useSculptureStore.getState();
    expect(state.projectName).toBe('gallery-twisted-tower');
    expect(state.sampleId).toBe('twisted-tower');
    expect(state.activeTab).toBe('inspection');
    expect(state.transform.targetHeightMm).toBe(160);
    expect(state.transform.rotateYDeg).toBe(25);
    expect(state.layerThicknessMm).toBe(8);
    expect(state.layers.length).toBe(20);

    // Verify loaded beam transforms from the file
    expect(state.beams).toHaveLength(2);
    expect(state.beams[0]).toMatchObject({
      id: 'A',
      x: -4.5,
      y: 3.25,
      angleDeg: 90,
      widthMm: 11,
      startLayer: 1,
      endLayer: 20,
    });
    expect(state.beams[1]).toMatchObject({
      id: 'B',
      x: 8,
      y: -5,
      angleDeg: 0,
      widthMm: 11,
      startLayer: 2,
      endLayer: 18,
    });

    // Verify loaded export sheet config and overrides from the file
    expect(state.exportConfig.presetId).toBe('900x600');
    expect(state.partOverrides['beam-A']).toEqual({
      sheetIndex: 0,
      x: 24.5,
      y: 18.25,
      rotated90: true,
    });
    expect(state.labelOverrides['layer-1-isl-0']).toEqual({
      x: 15.5,
      y: 22.75,
    });
  });

  it('loads a real .STL file (tori_gate.stl) from disk to fulfill a custom-stl project file', () => {
    const fixturePath = resolve(
      __dirname,
      'fixtures/sampleProject.sculp.json'
    );
    const rawProject = JSON.parse(readFileSync(fixturePath, 'utf-8'));
    rawProject.model.sampleId = 'custom-stl';
    rawProject.model.customFileName = 'tori_gate.stl';
    rawProject.model.transform.slicingAxis = 'Z';

    const project = deserializeProject(JSON.stringify(rawProject));
    useSculptureStore.getState().loadProjectData(project);

    expect(useSculptureStore.getState().pendingCustomStlFileName).toBe(
      'tori_gate.stl'
    );

    // Load the actual tori_gate.stl binary file from the repository root
    const stlPath = resolve(__dirname, '../../tori_gate.stl');
    const stlBuffer = readFileSync(stlPath);
    const arrayBuffer = stlBuffer.buffer.slice(
      stlBuffer.byteOffset,
      stlBuffer.byteOffset + stlBuffer.byteLength
    );
    const loader = new STLLoader();
    const geometry = loader.parse(arrayBuffer);

    useSculptureStore
      .getState()
      .loadCustomStlGeometry(geometry, 'tori_gate.stl', true);

    const state = useSculptureStore.getState();
    expect(state.pendingCustomStlFileName).toBeNull();
    expect(state.sampleId).toBe('custom-stl');
    expect(state.customFileName).toBe('tori_gate.stl');
    expect(state.layers.length).toBeGreaterThan(10);
    expect(state.beams.map((b) => b.id)).toEqual(['A', 'B']);
  });
});
