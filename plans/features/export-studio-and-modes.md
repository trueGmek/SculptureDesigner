# Feature Sub-Plan: Mode-Sensitive UI & Interactive Multi-Sheet Export Studio (Mode 4)

> **Parent Plan**: [`../PLAN.md`](../PLAN.md)
> **Related Sub-Plans**: [`connector-beams.md`](connector-beams.md)

---

## 1. Problem Statement & Core Goals

1. **Cluttered Global Sidebar**:
   - Currently, the left sidebar displays all 5 configuration sections simultaneously (`1. 3D Model & Orientation`, `2. Sheet Material & Slicing`, `3. Connector Beams`, `4. Studio Lighting & Inspection`, `5. Fabrication Export`) regardless of which top-bar mode is active.
   - Users want the top navigation bar items to act as distinct **Modes** (`1. Slicer & Mesh Setup`, `2. 2D Slice Blueprints`, `3. 3D Sculpture Inspection Studio`, `4. Export`), where the **left sidebar only displays the settings relevant to the active mode** (repeating shared settings across modes where appropriate).
2. **Dedicated `4. Export` Mode with Sheet Dimensions, Multi-Sheet Compaction, Manual Overrides & Laser Color Control**:
   - Real laser cutters and CNC routers operate on fixed physical sheet sizes (e.g., `600 × 400 mm`, `900 × 600 mm`, `1220 × 610 mm`, or custom `W × H mm`).
   - Naive uniform grid export wastes material and ignores sheet boundaries.
   - We need an **area-optimizing 2D nesting/compaction engine** that packs all slice islands **and same-sheet connector beams** into the specified sheet dimensions, automatically spilling over into **multiple sheets (`Sheet 1`, `Sheet 2`, ...)** when a single sheet is too small.
   - Users must be able to **interactively modify the layout** (drag/reposition parts on a sheet, rotate parts, or re-run auto-compaction) before exporting.
   - Users must be able to **configure engraving vs. cutting options and customize exact laser stroke/layer colors** for cutting outer contours, cutting inner holes/slots, engraving layer/beam labels, and engraving alignment guides.

---

## 2. Mode-by-Mode Sidebar & Viewport Architecture

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ Top Navigation Modes:                                                                  │
│ [ 1. Slicer & Mesh Setup ] [ 2. 2D Slice Blueprints ] [ 3. 3D Inspection ] [ 4. Export ]│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Mode 1: `1. Slicer & Mesh Setup` (`activeTab === 'setup'`)
* **Main Viewport**: `SlicerPreviewCanvas` (translucent 3D mesh, glowing slice contour lines, interactive 3D connector beams with drag gizmos).
* **Left Sidebar**:
  * **3D Model & Orientation** (`ModelControls`): Upload `.STL`, sample sculpture selector, target sculpture height (`mm`), CAD up-axis quick fixes (`Z-Up`, `Y-Up`, `X-Up`, `Flip Upside-Down`), and X/Y/Z rotation sliders (`-180°` to `+180°`).
  * **Sheet Material & Slicing** (`SliceControls`): Material stock preset selector, sheet thickness slider (`mm`), total layers & material area summary.
  * **Connector Beams / Spines** (`BeamControls`): Enable toggle, Auto-Route, Add Beam, Beam Width (`W`), Slot Kerf/Clearance, 3D visibility toggle, and active beam selector/layer span.

### Mode 2: `2. 2D Slice Blueprints` (`activeTab === 'slices2d'`)
* **Main Viewport**: `SliceInspector2D` (single-layer 2D orthographic CAD blueprint + right-hand all-slices thumbnail grid).
* **Left Sidebar**:
  * **2D Layer Navigation & Display**: Layer selector/slider (`#1 .. #N`), Below-Layer (`N-1`) Alignment Ghost toggle, current layer dimension & area readout.
  * **Sheet Thickness & Slicing** (`SliceControls` subset): Material preset & sheet thickness slider so users can immediately adjust thickness if a 2D slice looks fragile.
  * **Connector Beams / Spines** (`BeamControls`): Adjust beam width, slot clearance, orientation (`0°` / `90°`), or coordinates while inspecting the 2D rectangular registration slots live.

### Mode 3: `3. 3D Sculpture Inspection Studio` (`activeTab === 'inspection'`)
* **Main Viewport**: `InspectionStudioCanvas` (extruded 3D physical layers, wood/cardboard procedural texture, studio lighting & shadows, turntable).
* **Left Sidebar**:
  * **Studio Lighting & Assembly Inspection** (`LightingControls`): Atmosphere presets (*Warm Gallery*, *Neutral Studio*, *Dramatic Spot*, *Daylight Loft*), key spotlight orbit/elevation/intensity/color, **Explode Layers** slider, **Stack Build Step** peeler slider, Turntable toggle, and Cut Seams toggle.
  * **Material Appearance & Finish**: Material stock preset selector + custom **Top Face** & **Cut Edge** color pickers.
  * **3D Beam Visibility**: Quick toggle to show/hide the 3D connector beam skeleton inside the exploded/peeled sculpture.

### Mode 4: `4. Export` (`activeTab === 'export'`)
* **Main Viewport**: `ExportSheetStudio2D` (Interactive 2D multi-sheet nesting & laser preview canvas).
* **Left Sidebar**: `ExportPanel` (Dedicated export settings: sheet size & margins, compaction/packing controls, cutting vs. engraving toggles & custom colors, and SVG/DXF download actions).

---

## 3. Detailed Requirements for Mode 4 (`4. Export`)

### 3.1 Physical Sheet Dimensions & Multi-Sheet Pagination
* **REQ-EXP-1 (Sheet Size Configuration)**:
  * Users must be able to select from common laser cutter / CNC bed presets:
    * `600 × 400 mm` (Standard CO2 Laser Bed)
    * `900 × 600 mm` (Medium Shop Laser)
    * `1220 × 610 mm` (`4 × 2 ft` Plywood / Cardboard Sheet)
    * `400 × 400 mm` (Desktop Diode Laser)
    * `300 × 200 mm` (Compact K40 Laser)
    * `Custom Dimensions` (User-entered `Width (mm)` × `Height (mm)`)
  * Users must be able to configure:
    * **Sheet Edge Margin (`mm`)**: Safe un-cut border around the sheet perimeter (default `5 mm`).
    * **Part Spacing / Kerf Gap (`mm`)**: Minimum clearance between adjacent nested shapes (default `4 mm`).
* **REQ-EXP-2 (Automatic Multi-Sheet Spillover)**:
  * When the compacted parts (slice islands + connector beams) exceed the usable area of a single sheet, the nesting engine must automatically allocate additional sheets (`Sheet 1`, `Sheet 2`, ..., `Sheet M`).
  * If an individual part is larger than the chosen sheet's usable area, the UI must display a clear warning badge highlighting the oversized part and suggesting the minimum required sheet dimensions.

### 3.2 Area-Optimizing Compaction (2D Bin Packing) + Connector Beams
* **REQ-EXP-3 (Compacted Nesting of Slices & Connector Beams)**:
  * Every distinct cuttable part must be packed by its tight 2D bounding box (or tight rotated bounding box, testing `0°` and `90°` rotations to minimize wasted sheet area):
    1. **All Slice Islands** (`Layer 1..N`, including multi-island layers like `12.1`, `12.2`), keeping each island's internal holes, rectangular beam slots, etched label, and optional next-layer alignment ghost rigidly attached to that island.
    2. **All Same-Sheet Connector Beams** (`Beam A`, `Beam B`, ...) when Connector Beams are enabled (`beamConfig.enabled`).
  * The packing algorithm (e.g., Maximal Rectangles / Skyline Guillotine bin-packer sorted by descending part area/longest edge with `0°`/`90°` orientation optimization) must minimize the number of sheets and compact parts toward the top-left origin of each sheet, reporting **Sheet Utilization %** and total sheets required.

### 3.3 Interactive User Modification of Packed Layout
* **REQ-EXP-4 (Manual Part Repositioning & Rotation on Sheet)**:
  * After automatic compaction, users must be able to **click and drag any part** (slice island or connector beam) directly on the 2D sheet preview canvas to tweak its position.
  * Users must be able to **rotate a selected part (`90°`)** or move it between sheets, and click **"Re-Pack / Auto-Compact All"** at any time to reset manual overrides and re-optimize the layout.

### 3.4 Cutting vs. Engraving Operations & Custom Laser Colors
* **REQ-EXP-5 (Customizable Operation Toggles & Stroke Colors)**:
  * Laser cutting workflows (LightBurn, RDWorks, Epilog, Trotec, Illustrator) assign laser power/speed by **stroke color**.
  * Users must be able to toggle operations and customize the exact hex colors used in both the live 2D sheet preview and the exported `.SVG` / `.DXF` files:
    1. **Outer Cut Contours ( Slices & Connector Beams )**:
       * Always enabled (Cut operation) + **Cut Color Picker** (default `#FF0000` Red).
    2. **Inner Holes & Rectangular Beam Slots (Cut)**:
       * Option to use a distinct inner-cut color (so laser software cuts inner holes before outer perimeters) or match the outer cut color + **Inner Cut Color Picker** (default `#0066FF` Blue).
    3. **Engrave Layer & Beam Labels (`#1`, `#2`, `BEAM A...`)**:
       * Enable/Disable checkbox + **Engrave Label Color Picker** (default `#000000` Black / `#F59E0B` preview contrast) + Label Font Size (`mm`).
    4. **Engrave Next-Layer Glue Alignment Marks (`Layer N+1` Ghost)**:
       * Enable/Disable checkbox + **Engrave Alignment Color Picker** (default `#00AA44` Green).

### 3.5 Export Output (`.SVG` & `.DXF`)
* **REQ-EXP-6 (Multi-Sheet & Current-Sheet 1:1 mm Export)**:
  * Users can export:
    * **Current Sheet (`.SVG` / `.DXF`)** — outputs the active sheet (`Sheet k of M`) with exact `width="{sheetWidthMm}mm" height="{sheetHeightMm}mm"` and user-selected colors/layers.
    * **All Sheets (`.SVG` / `.DXF`)** — downloads individual sheet files (or a multi-sheet layout) preserving all manual part positions, rotations, connector beams, and custom cut/engrave colors.

---

## 4. Technical Design & Data Models

### 4.1 Extended Types (`src/types/sculpture.ts`)
```ts
export type ActiveTab = 'setup' | 'slices2d' | 'inspection' | 'export';

export interface ExportSheetConfig {
  presetId: string;                 // e.g. '600x400', '900x600', '1220x610', 'custom'
  sheetWidthMm: number;             // Default 600
  sheetHeightMm: number;            // Default 400
  marginMm: number;                 // Default 5
  partSpacingMm: number;            // Default 4
  allowRotation90: boolean;         // Allow packer to rotate parts 90° for tighter nesting
  includeBeams: boolean;            // Include connector beams on the cut sheets
  includeLayerNumbers: boolean;     // Engrave layer & beam IDs
  includeAlignmentGhost: boolean;   // Engrave next-layer (N+1) alignment contour
  labelFontSizeMm: number;          // Default 4.0mm

  // Laser Colors (Cutting vs Engraving)
  outerCutColor: string;            // Default '#FF0000'
  innerCutColor: string;            // Default '#0066FF'
  engraveLabelColor: string;        // Default '#000000'
  engraveAlignColor: string;        // Default '#00AA44'
}

export interface PackedPartPlacement {
  partId: string;                   // e.g. "layer-1-isl-0" or "beam-A"
  kind: 'island' | 'beam';
  label: string;                    // e.g. "1", "12.1", or "BEAM A (L1-L36)"
  layerIndex?: number;
  islandIndex?: number;
  beamId?: string;
  sheetIndex: number;               // 0-based sheet index
  x: number;                        // Placed center or top-left X on sheet (mm)
  y: number;                        // Placed center or top-left Y on sheet (mm)
  widthMm: number;                  // Effective local width (after rotation)
  heightMm: number;                 // Effective local height (after rotation)
  rotated90: boolean;               // Whether rotated 90 degrees
  oversized?: boolean;              // True if part exceeds usable sheet dimensions
}
```

### 4.2 2D Nesting & Compaction Engine (`src/engine/exporters/sheetPacker.ts`)
1. **Part Extraction**:
   - Extracts each `SliceIsland` from every `SliceLayer` along with its tight local bounding box (`minX, maxX, minY, maxY`) — expanded to include its `N+1` alignment ghost contour if `includeAlignmentGhost` is active so alignment marks never clip outside the part's allocated box.
   - Extracts each `BeamCutProfile2D` from `beamCutProfiles` when `beamConfig.enabled && exportConfig.includeBeams`.
2. **MaxRects / Guillotine Multi-Sheet Bin Packing**:
   - Sorts parts by descending area / max dimension (keeping long connector beams and largest base slices prioritized so small islands fill the remaining cavities around them).
   - Places each part into the first sheet with a free rectangle that fits `(w + spacing, h + spacing)` (evaluating both `0°` and `90°` if `allowRotation90` is enabled and picking the orientation with the best short-side/area fit).
   - Opens a new sheet (`sheetIndex++`) whenever no existing sheet has room.
3. **Manual Override Layer**:
   - Stores a dictionary of user manual overrides (`Record<partId, { sheetIndex, x, y, rotated90 }>`).
   - Dragging or rotating a part in the `4. Export` viewport updates its placement immediately without losing other parts' positions; clicking **Re-Compact** clears manual overrides.

---

## 5. Implementation Checklist
- [ ] Update `ActiveTab` in `src/types/sculpture.ts` to include `'export'` and add `ExportSheetConfig` + `PackedPartPlacement` types.
- [ ] Update `src/App.tsx` to:
  - Add the 4th top-bar mode button (`4. Export`).
  - Conditionally render left-sidebar control sections based on `activeTab` so each mode shows only its relevant controls.
- [ ] Create `src/engine/exporters/sheetPacker.ts` implementing multi-sheet 2D bin packing for slice islands and connector beams with manual override support.
- [ ] Create `src/components/ExportStudio/ExportSheetStudio2D.tsx` for Mode 4's main viewport (multi-sheet switcher, zoomable/pannable sheet preview, draggable/rotatable parts, utilization stats, and live laser cut/engrave color preview).
- [ ] Update `src/components/Sidebar/ExportPanel.tsx` with sheet size presets, custom `W × H mm` inputs, margin/spacing controls, auto-compact reset button, cutting vs. engraving toggles & color pickers, and single/multi-sheet `.SVG` & `.DXF` export.
- [ ] Update `src/engine/exporters/svgExporter.ts` and `src/engine/exporters/dxfExporter.ts` to generate 1:1 mm output directly from the compacted `PackedPartPlacement[]` sheets and custom cut/engrave colors.
