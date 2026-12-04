# SculptureDesigner - Architectural & Implementation Plan

A web-based CAD/visualization application for designing stacked layer sculptures out of cardboard or wood plywood from 3D `.stl` models, featuring real-time slicing, 2D slice inspection, a 3D lighting & material inspection studio, and 1:1 millimeter vector export (`SVG` & `DXF`).

---

## 0. High-Level Design & Requirements

### Vision & Goal
Enable artists, makers, and designers to take any 3D `.stl` model, slice it into flat stackable layers of real-world sheet material (cardboard or plywood), preview how the physical stepped sculpture will look under realistic lighting before cutting any material, and export ready-to-cut 2D vector files.

### System Architecture (High-Level Pipeline)
```text
[ 3D Input (.STL / Sample) ]
         │
         ▼
[ Transform & Scale Stage ] ──► Target physical size (mm) & Slicing angle/axis
         │
         ▼
[ 3D Mesh Slicing Engine ]  ──► Intersects triangles at intervals of Material Thickness (mm)
         │                      Stitches segments into closed 2D outer contours, inner holes & beam slots
         ├───────────────────────────┬─────────────────────────────┬────────────────────────────┐
         ▼                           ▼                             ▼                            ▼
[ Mode 1: Slicer Setup ]    [ Mode 2: 2D Slice Blueprints ] [ Mode 3: 3D Inspection ]  [ Mode 4: Export Studio ]
Translucent mesh + glowing  2D vector blueprint per layer   Extrudes 2D contours into  Multi-sheet 2D bin packing
slice contours + 3D beams   with previous-layer ghost guide 3D stack with lighting     (slices + beams), manual drag
                                                                                       & custom cut/engrave colors
                                                                                                │
                                                                                                ▼
                                                                                       [ 2D Vector Exporter ]
                                                                                       1:1 mm SVG & DXF cut sheets
```

### Functional Requirements
1. **Model Ingestion & Sizing**
   * **REQ-1.1**: Users must be able to import custom binary or ASCII `.stl` files via drag-and-drop or file picker, or select from built-in sample sculptures.
   * **REQ-1.2**: Users must be able to define the real-world target dimensions of the sculpture in millimeters (`mm`) with uniform scaling.
   * **REQ-1.3**: Users must be able to orient and rotate the uploaded model for slicing—including one-click `±90°` / `180°` axis flips (to fix Z-up vs. Y-up CAD coordinate mismatches or upside-down STL files), preset face orientations (*Stand Upright*, *Lay Flat*, *Flip Upside-Down*), and full `-180°` to `+180°` rotation controls (or an interactive 3D gizmo) across X, Y, and Z axes.
2. **Material & Slicing Configuration**
   * **REQ-2.1**: Users must be able to select material presets (e.g., Corrugated Cardboard, Birch Plywood, Custom) and define exact sheet thickness in `mm` (e.g., `1.5mm` to `25mm`).
   * **REQ-2.2**: The slicer must compute closed 2D polygons for every layer, accurately distinguishing outer boundaries from internal holes and handling multiple disconnected islands per layer.
   * **REQ-2.3**: The UI must display real-time sculpture metrics: total layer count, physical height, and estimated material area.
3. **2D Slice Visualization**
   * **REQ-3.1**: Users must be able to scrub through individual layers (`1..N`) in a 2D orthographic blueprint view.
   * **REQ-3.2**: Each layer view should optionally show the outline of the adjacent layer (`N-1`) as a dashed alignment guide to show how layers stack and glue together.
4. **3D Inspection & Lighting Studio**
   * **REQ-4.1**: The inspection tab must render the actual stepped 3D sculpture formed by extruding each 2D slice to the chosen sheet thickness.
   * **REQ-4.2**: The 3D view must support material appearance presets (Cardboard face/fluted edge, Plywood face/laser-charred edge, Custom painted colors).
   * **REQ-4.3**: Users must be able to control studio lighting (light angle/azimuth, elevation, intensity, color warmth, and environment presets) with real-time shadow casting across the stepped layers.
   * **REQ-4.4**: Users must be able to inspect assembly via an **Explode slider** (separating layers vertically) and a **Layer Peeler / Stepper** (building up from Layer 1 to Layer N).
5. **Fabrication Export & Multi-Sheet Compaction Studio (Mode 4)** *(Detailed in [`plans/features/export-studio-and-modes.md`](plans/features/export-studio-and-modes.md))*
   * **REQ-5.1**: Users must be able to export all slices and same-sheet connector beams in 1:1 millimeter scale as `.svg` and `.dxf` files in a dedicated **`4. Export`** mode.
   * **REQ-5.2**: Users must be able to specify the physical sheet dimensions (`Width × Height mm` via laser bed presets or custom dimensions), margin, and part spacing; if a single sheet is too small, the system must automatically nest parts across multiple sheets (`Sheet 1..M`) while optimizing sheet area utilization.
   * **REQ-5.3**: Users must be able to interactively modify the automatically compacted sheet layout (drag/reposition or rotate individual slice islands and connector beams on the sheet, or reset to auto-compacted layout).
   * **REQ-5.4**: Exported files and the live sheet preview must support optional layer/beam number engraving and alignment contour marks, with user-selectable stroke/layer colors for **Cutting vs. Engraving** operations.
6. **Same-Sheet Laser-Cut Connector Beams / Spines** *(Detailed in [`plans/features/connector-beams.md`](plans/features/connector-beams.md))*
   * **REQ-6.1**: The system must generate flat connector beams (spines/skewers) cut from the **exact same sheet material** (thickness $T$, width $W$) with a T-stopper head and split-fork friction lock tail.
   * **REQ-6.2**: Every slice spanned by a connector beam must automatically receive a matching rectangular registration slot ($W \times T$) that locks both $(X, Y)$ alignment and rotational twist without requiring external dowels or glue.
   * **REQ-6.3**: The connector beams must be previewed in 2D and 3D (acting as the skeleton when exploding or stepping through layers) and automatically included in the compacted multi-sheet `.svg` and `.dxf` cut sheets alongside the slices.
7. **Mode-Sensitive Sidebar Navigation** *(Detailed in [`plans/features/export-studio-and-modes.md`](plans/features/export-studio-and-modes.md))*
   * **REQ-7.1**: The top navigation switches between 4 distinct modes (`1. Slicer & Mesh Setup`, `2. 2D Slice Blueprints`, `3. 3D Sculpture Inspection Studio`, `4. Export`), and the left sidebar must display only the settings relevant to the active mode.

### Feature Sub-Plans (`plans/`)
Detailed specifications for modular subsystems live in the `plans/` folder:
* [`plans/features/connector-beams.md`](plans/features/connector-beams.md) — **Laser-Cut Connector Beam / Spine System** (Cartonic-style same-sheet rectangular registration skewers, auto-routing, 3D skeleton assembly visualization, and 2D beam cut generation).
* [`plans/features/export-studio-and-modes.md`](plans/features/export-studio-and-modes.md) — **Mode-Sensitive UI & Interactive Multi-Sheet Export Studio (Mode 4)** (Context-aware sidebar per mode, sheet dimension presets & custom sizes, multi-sheet 2D bin-packing compaction for slices & beams, interactive drag/rotate overrides, and customizable cutting vs. engraving colors).

### Non-Functional Requirements
* **NFR-1 (Client-Side Privacy & Speed)**: All 3D parsing, slicing, rendering, and vector generation must run locally in the browser with no external server dependency.
* **NFR-2 (Interactive Responsiveness)**: Camera controls in the 3D viewport must maintain 60 FPS; geometry slicing and extrusion updates should be memoized or debounced so slider adjustments feel smooth.
* **NFR-3 (Dimensional Accuracy)**: 1 unit in the slicer and vector export must equal exactly `1.0 mm` in physical fabrication tools (LightBurn, Illustrator, AutoCAD, Fusion 360).

---

## 1. Tech Stack & Architecture
Everything runs 100% client-side in the browser for zero-latency 3D interaction:

* **Framework**: **React 19 + TypeScript + Vite**
* **3D Rendering & Lighting**: **Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei`** (for studio environments, contact shadows, orbit controls, and PBR materials) + **`@react-three/postprocessing`** (for ambient occlusion / SSAO so the depth between stacked layers pops visually).
* **State Management**: **Zustand** (reactive store connecting UI controls, slicer output, and 3D/2D views).
* **Geometry & Slicing Engine**:
  * `three/examples/jsm/loaders/STLLoader` for parsing binary & ASCII `.stl` files.
  * Custom **Mesh-Plane Intersection Algorithm** (with optional Web Worker offloading) + **`clipper2-js`** (or 2D winding/nesting logic) for robust 2D polygon cleaning and hole detection (outer contour vs. inner cavities).
* **Styling & UI**: **Tailwind CSS** + **Lucide Icons** for a clean CAD-like dark studio interface.

---

## 2. Core User Workflow & Modes

The app is structured around a mode-sensitive left configuration sidebar (which shows only the controls relevant to the active mode) and a main workspace with **4 primary view modes**:

### Mode 1: Slicer & Mesh Setup (`1. Slicer & Mesh Setup`)
* **STL Import & Transform**:
  * Drag-and-drop `.stl` file loader (plus built-in procedural sample models like a Torus Knot, Abstract Wave Sculpture, and Geometric Bust for immediate testing).
  * **Dimensions & Scaling**: Set target sculpture height/width/depth in `mm` (uniform scaling).
  * **Slicing Axis / Rotation**: Slice along **Z (Horizontal layers)**, **X**, **Y**, or custom X/Y/Z rotation angles to find the most aesthetic layer flow.
* **Material & Layer Parameters**:
  * **Material Preset**: Cardboard (e.g., 3mm, 4mm, 6mm corrugated) or Plywood (e.g., 3mm, 5mm, 6mm, 12mm birch/oak).
  * **Layer Thickness (`mm`)**: Dynamically determines the number of slices based on model height.
  * **Connector Beams**: Configure and drag 3D structural spine beams directly inside the mesh.
* **Live Slice Plane Overlay**:
  * Displays the translucent original STL mesh overlaid with glowing 2D intersection contour lines at every slice height.

### Mode 2: 2D Slice Blueprints (`2. 2D Slice Blueprints`)
* **Interactive Layer Scrubbing**:
  * A slider and grid gallery allowing inspection of any individual layer (`Layer 1` to `Layer N`).
* **2D Vector Preview**:
  * Crisp 2D SVG canvas showing the active slice's outer cut boundary (solid line), inner holes (distinct color), rectangular connector beam slots, and the ghost outline of the previous layer below it (`Layer N-1`) for glue/assembly alignment reference.
  * Displays layer metadata: Layer index, Z-height (`mm`), bounding dimensions (`mm`), area, and island count.

### Mode 3: 3D Sculpture Inspection Studio (`3. 3D Sculpture Inspection Studio`)
Converts every 2D slice polygon into a 3D extruded solid (`THREE.ExtrudeGeometry`) of thickness $T$ and stacks them into the final physical sculpture:
* **Realistic Materials**:
  * **Plywood Material**: Warm birch/wood top face material with a darker laser-burnt edge color on the extruded sides.
  * **Cardboard Material**: Matte craft-brown paper surface with subtle darker fluted side edges.
  * **Custom Painted Color**: Option to pick custom paint colors or a height gradient.
* **Interactive Lighting Studio**:
  * **Environment Presets**: Studio Softbox, Warm Gallery Spotlights, Sunset, and Dramatic High-Contrast.
  * **Controllable Key Light**: Adjust light azimuth (angle around sculpture), elevation, intensity, and color warmth with real-time **soft shadow casting** across the stepped layers.
  * **Ambient Occlusion / Contact Shadows**: Realistic crevice shadowing between layers.
* **Inspection Tools**:
  * **Explode View Slider**: Smoothly spreads the layers apart vertically to inspect internal structure and assembly order.
  * **Layer Peeler / Assembly Stepper**: Slider to animate stacking from Layer 1 up to the top layer step-by-step.
  * **Highlight Selected Layer**: Click or hover a layer to highlight it in the 3D stack.

### Mode 4: Multi-Sheet Compaction & Export Studio (`4. Export`)
Dedicated mode for preparing and previewing physical laser-cutter / CNC cut sheets (see [`plans/features/export-studio-and-modes.md`](plans/features/export-studio-and-modes.md)):
* **Physical Sheet Dimensions & Multi-Sheet Spillover**:
  * Choose preset sheet sizes (e.g., `600 × 400 mm`, `900 × 600 mm`, `1220 × 610 mm`) or custom `Width × Height mm`, plus edge margin and part spacing.
  * If all shapes don't fit on one sheet, automatically allocates multiple sheets (`Sheet 1`, `Sheet 2`, ...).
* **Area-Optimizing 2D Compaction (Slices + Connector Beams)**:
  * Packs all slice islands and same-sheet **Connector Beams** tightly by their bounding boxes (with optional `90°` rotation optimization) to minimize wasted material area.
* **Interactive Layout Modification**:
  * Users can drag/reposition or rotate individual parts on the sheet preview if they want to customize the layout, or click **Re-Compact** to re-optimize automatically.
* **Cutting vs. Engraving Color Selection**:
  * Select custom colors for **Outer Cut Paths**, **Inner Hole / Slot Cuts**, **Engraved Layer & Beam Labels**, and **Engraved Alignment Ghosts**, previewed live and exported to 1:1 mm `.SVG` and `.DXF`.

---

## 3. 2D Vector Export (`SVG` & `DXF`)
* **Multi-slice Layout Grid**: Arranges all sliced layers in a clean, non-overlapping grid in real-world millimeter (`mm`) units.
* **Layer Numbering**: Optional etched layer numbers (`1`, `2`, `3`...) placed inside each slice island (on a separate color/layer in the SVG/DXF so laser software like LightBurn can set them to *Engrave* while cutting the outlines).
* **Alignment Ghost Marks**: Optional faint trace of the adjacent layer's position for physical gluing alignment.
* **Export Formats**:
  * **`.svg`** (1:1 millimeter scale, distinct stroke colors for cut vs. label vs. alignment guide).
  * **`.dxf`** (AutoCAD/Laser-compatible `LWPOLYLINE` / `LINE` / `TEXT` entities in `mm`).

---

## 4. Directory Structure

```text
/home/gmek/Dev/SculptureDesigner
├── PLAN.md                          # Main high-level architectural plan & requirements
├── plans/
│   └── features/
│       ├── connector-beams.md       # Sub-plan: Same-sheet laser-cut connector beams / spines
│       └── export-studio-and-modes.md # Sub-plan: Mode-sensitive sidebar & Mode 4 multi-sheet export studio
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── store/
    │   └── useSculptureStore.ts     # Zustand store for model, slice params, lighting, active tab
    ├── types/
    │   └── sculpture.ts             # TypeScript interfaces for Slices, Contours, Material, Lighting
    ├── engine/
    │   ├── slicer.ts                # Mesh-plane triangle intersection & contour chaining + hole nesting
    │   ├── sampleModels.ts          # Procedural sample geometries (Torus Knot, Sculptural Wave, etc.)
    │   └── exporters/
    │       ├── svgExporter.ts       # 1:1 mm SVG generator with grid layout & layer labels
    │       └── dxfExporter.ts       # DXF generator for CNC / Laser cutters
    └── components/
        ├── Sidebar/
        │   ├── ModelControls.tsx    # Upload STL, scale (mm), rotation, sample picker
        │   ├── SliceControls.tsx    # Material preset, thickness (mm), layer count stats
        │   ├── LightingControls.tsx # Light direction, intensity, environment, explode & peeler sliders
        │   └── ExportPanel.tsx      # SVG / DXF download buttons & layout options
        ├── Viewport3D/
        │   ├── SlicerPreviewCanvas.tsx    # Tab 1: Original mesh + glowing slice contour planes
        │   ├── InspectionStudioCanvas.tsx # Tab 3: Extruded physical stack + lighting + shadows
        │   └── ExtrudedSliceMesh.tsx      # Builds Three.js ExtrudeGeometry for each slice with wood/cardboard materials
        └── SliceExplorer2D/
            └── SliceInspector2D.tsx       # Tab 2: 2D SVG blueprint viewer with layer scrubber & grid
```

---

## 5. Verification & Testing Plan
1. **Slicing Accuracy**: Test with closed manifold meshes (including meshes with internal holes and multiple disconnected islands per layer, such as a torus knot) to ensure contour stitching produces closed loops and proper hole subtraction in `THREE.Shape`.
2. **Real-Time Performance**: Verify that changing thickness or rotation updates the 3D slice stack smoothly via memoized `ExtrudeGeometry` generation.
3. **Export Validation**: Verify exported `.svg` and `.dxf` files use exact `mm` dimensions and separate cut paths from layer number labels.
