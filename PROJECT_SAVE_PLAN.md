# Feature Plan: Project Save & Load, Human-Readable LLM Serialization, and Beam Transform Controls

> **Parent Plan**: [`PLAN.md`](./PLAN.md)
> **Related Sub-Plans**: [`plans/features/connector-beams.md`](plans/features/connector-beams.md), [`plans/features/export-studio-and-modes.md`](plans/features/export-studio-and-modes.md)

---

## 1. Overview & Goals

Enable users to save their work on a sculpture project to a text-based file (`.sculp.json` / `.json`), diff changes cleanly in version control (`git diff`), reload projects back into the web application across multiple sessions, and allow humans or LLMs to inspect and edit project parameters directly—including explicit **Beam Transform (Position & Rotation)** controls in the UI panel.

---

## 2. Project File Format & Schema (`.sculp.json` / `.json`)

We define a deterministic, versioned JSON schema (`SculptureProjectFile`) in `src/types/sculpture.ts` and a dedicated serializer module `src/engine/projectSerializer.ts`.

### 2.1 Canonical Key Ordering & Numeric Rounding for Clean Diffs
* **Deterministic Key Order**: Keys and nested records (`partOverrides`, `labelOverrides`, `beams`) are always sorted alphabetically / by ID before serialization so `git diff` only reflects actual parameter edits.
* **Numeric Precision Normalization**: Floating-point coordinates (e.g., beam `x`/`y`, override `x`/`y`, layer metrics) are rounded to `0.01 mm` (2 decimal places) to eliminate noisy floating-point drift across saves.

### 2.2 The `humanReadable` Flag (`boolean`)
* **When `humanReadable: true` (Default)**:
  1. Formatted with 2-space indentation (`JSON.stringify(..., null, 2)`) and a trailing newline for line-by-line git diffs.
  2. Includes a top-level `_llmContext` summary object describing the coordinate system, valid parameter ranges, current computed physical dimensions, total layer count, and a compact per-layer bounding summary (layer index, `zHeight`, island count, 2D bounds, and which beams pass through it). This gives a human or LLM immediate spatial awareness to reposition beams, adjust thickness/rotations, or tweak sheet layout without bloating the file with raw polygon vertices.
* **When `humanReadable: false`**:
  1. Omits the `_llmContext` block (saving only the pure state payload).
  2. Serializes as compact/minified single-line JSON (`JSON.stringify(...)`).

### 2.3 Custom `.STL` by Filename Reference
* The `model` section stores:
  ```json
  "model": {
    "sampleId": "custom-stl",
    "customFileName": "my_sculpture.stl",
    "transform": {
      "targetHeightMm": 180,
      "rotateXDeg": 0,
      "rotateYDeg": 0,
      "rotateZDeg": 0,
      "slicingAxis": "Z",
      "sliceOffsetRatio": 0.5
    }
  }
  ```
* **Loading behavior for `custom-stl`**:
  * If the same custom STL (`customFileName`) is already loaded in the current session, it reuses the in-memory `sourceGeometry` and immediately applies all loaded settings, beams, and overrides.
  * If a different model is currently loaded, the project settings (transform, material, beams, export config, part/label overrides, lighting) are staged into the store and a **banner/modal prompt** asks the user to select `"my_sculpture.stl"` from disk—preserving all loaded beams and manual sheet overrides once the STL is attached (instead of wiping them as a normal fresh STL upload would).

---

## 3. Full State Coverage

The serialized file captures every editable aspect of a project:
1. **`schemaVersion`**: `"1.0"` + `projectName` & `savedAt` ISO timestamp.
2. **`_llmContext`** *(included when `humanReadable: true`)*:
   * Human/LLM guide to units (`mm`, degrees `-180..180`, 1-based layer indices) and current sculpture metrics (`boundingSizeMm`, `totalLayers`, `sheetCount`, and compact layer & beam validity overview).
3. **`model`**: `sampleId`, `customFileName`, and `transform` (`targetHeightMm`, `rotateXDeg`, `rotateYDeg`, `rotateZDeg`, `slicingAxis`, `sliceOffsetRatio`).
4. **`material`**: `selectedPresetId`, `layerThicknessMm`, `faceColor`, `edgeColor`, `materialRoughness`.
5. **`beamSystem`**:
   * `config`: `enabled`, `beamWidthMm`, `clearanceMm`, `minWallMarginMm`, `showBeamsIn3D`.
   * `beams`: Array of `ConnectorBeam` (`id`, `x`, `y`, `angleDeg`, `widthMm`, `startLayer`, `endLayer`).
6. **`exportStudio`**:
   * `config`: `ExportSheetConfig` (sheet dimensions, margins, spacing, laser cut/engrave colors, toggles).
   * `partOverrides`: `Record<string, PartPlacementOverride>` (manual sheet nesting positions & 90° rotations).
   * `labelOverrides`: `Record<string, Point2D>` (manual engraved label positions).
7. **`workspace`**: `activeTab`, `selectedLayerIndex`, `showGhostLayer2D`, and `lighting` settings.

---

## 4. Beam Transform (Position & Rotation) Controls in Sidebar Panel

In `src/components/Sidebar/BeamControls.tsx`, inside the **Selected Beam Inspector** card (`BEAM A`, `BEAM B`, etc.), we expose explicit transform controls that stay in two-way sync with the 3D viewport gizmo and the serialized project data:

1. **Position (`X` & `Y` in `mm`)**:
   * **Numeric Inputs + Range Sliders**:
     * **X Position (`mm`)**: Number input (`step={1}`) and a compact range slider bounded dynamically to the sculpture's horizontal X bounds (`±Math.ceil(boundingSize.x / 2)`).
     * **Y Position (`mm`)**: Number input (`step={1}`) and a compact range slider bounded dynamically to the sculpture's horizontal Y bounds (`±Math.ceil(boundingSize.y / 2)`).
   * Updating `X` or `Y` immediately calls `updateBeam(selectedBeam.id, { x, y })`, recalculating slot containment (`validLayers`) and updating the 3D beam and 2D slice blueprints live.
2. **Rotation (`angleDeg`)**:
   * **Explicit Orientation Selector / Toggle (`0°` vs `90°`)**:
     * Segmented buttons for **`0° (X-Axis)`** and **`90° (Y-Axis)`** alongside the quick rotate button so the user can clearly see and toggle the rectangular slot's orientation axis.
3. **Layer Span (`startLayer` → `endLayer`)**:
   * Retains the `startLayer` and `endLayer` numeric inputs (vertical Z span) alongside a readout of valid connected layers (`validLayers.length` / span count).

---

## 5. Store & Engine Architecture

1. **`src/engine/projectSerializer.ts`** *(New)*:
   * `serializeProject(state, options: { humanReadable: boolean, projectName?: string }): string`
     * Builds the canonical object, optionally attaches `_llmContext`, sorts keys deterministically, and outputs formatted or compact JSON text.
   * `deserializeProject(rawText: string): SculptureProjectFile`
     * Parses and validates the JSON structure, provides safe defaults for any omitted optional fields (helpful when an LLM hand-edits only part of the file), and returns a clean typed state payload or throws a clear validation error message.
2. **`src/store/useSculptureStore.ts`** *(Update)*:
   * Add state fields:
     * `projectName: string` (default derived from sample or custom STL name)
     * `humanReadableSave: boolean` (default `true`)
     * `pendingCustomStlFileName: string | null` (set when a loaded project references an external `.STL` that isn't currently loaded in memory)
   * Add actions:
     * `setProjectName(name: string)`
     * `setHumanReadableSave(flag: boolean)`
     * `loadProjectData(project: SculptureProjectFile)` — loads built-in sample geometry (including async `tori-gate`), runs `sliceGeometry` with the saved `transform` and `layerThicknessMm`, applies the saved `beams` (without overwriting them with `autoGenerateBeams`), and restores `partOverrides` and `labelOverrides` (without clearing them).
     * Update `loadCustomStlGeometry(geometry, fileName, preserveProjectState?)` so fulfilling a `pendingCustomStlFileName` prompt slices the mesh while keeping the loaded project's transform, beams, and export overrides intact.

---

## 6. UI & Workflow Integration (`src/App.tsx`)

Add a **Project Toolbar** in the top studio header (`src/App.tsx`) so saving and loading are accessible from any of the 4 modes:
* **Project Name Input / Pill**: Editable project title.
* **Human-Readable Toggle**: Compact checkbox/pill (`[✓] Human-Readable`) with a tooltip explaining that it formats the file for git diffs and includes LLM context metadata.
* **Save Project Button**: Downloads `<projectName>.sculp.json`.
* **Load Project Button**: Opens a file picker accepting `.json,.sculp.json`, parses via `deserializeProject`, and loads it into the store.
* **Missing Custom STL Prompt Banner**: If a loaded project requires a custom `.STL` file (`pendingCustomStlFileName`), a prominent banner appears at the top of the viewport with a one-click **"Attach `<customFileName>` (.STL)"** button to complete loading.

---

## 7. Implementation Checklist
- [ ] Extend `src/types/sculpture.ts` with `SculptureProjectFile` and `ProjectLlmContext` interfaces.
- [ ] Create `src/engine/projectSerializer.ts` with deterministic key sorting, numeric rounding, `_llmContext` generation, `serializeProject`, and `deserializeProject`.
- [ ] Update `src/store/useSculptureStore.ts` to add `projectName`, `humanReadableSave`, `pendingCustomStlFileName`, `loadProjectData`, and project-preserving custom `.STL` re-attachment.
- [ ] Update `src/components/Sidebar/BeamControls.tsx` to add **Beam Transform (Position X/Y mm & Rotation 0°/90°)** controls to the selected beam inspector.
- [ ] Update `src/App.tsx` to add the header Project Save / Load toolbar, Human-Readable toggle, and custom `.STL` re-attachment banner.
