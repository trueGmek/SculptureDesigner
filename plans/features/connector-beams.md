# Feature Sub-Plan: Laser-Cut Connector Beam / Spine System

> **Parent Plan**: [`../PLAN.md`](../PLAN.md)
> **Reference Inspiration**: Cartonic 3D layered sculpture spine/skewer connection system (flat laser-cut beams from the same sheet stock that thread through rectangular registration slots in the slices).

---

## 1. Problem Statement & Core Concept

When assembling a layered sculpture out of 30–100+ slices of cardboard or plywood:
1. **Alignment Problem**: Gluing flat slices by hand without a physical registration spine leads to drift, rotation errors, and messy assembly.
2. **Same-Machine Fabrication**: Using external hardware (like wooden dowels or metal rods) requires buying separate stock of a specific diameter. Instead, we want the **connecting beams (spines/skewers) to be cut on the exact same laser cutter / CNC device from the exact same flat sheet material** of thickness $T$.

### How the Same-Sheet Beam Mechanism Works
```text
   T-Stopper Shoulder                 Main Beam Shaft (Width W, Thickness T)            Split-Fork Friction Lock Tail
 ┌───┐                                                                                ┌─────────────────────────┐
 │   └────────────────────────────────────────────────────────────────────────────────┤  ═══════════════════════╪═══ (V-Slot)
 │    [ ENGRAVED: "BEAM A  •  LAYERS 1–36  •  180mm" ]                                ├─────────────────────────┘
 │   ┌────────────────────────────────────────────────────────────────────────────────┘   ▲ Serrated friction barbs
 └───┘
   │◄─────────────────────── Spans N Layers (Length L = N × T) ──────────────────────►│
```

1. **Rectangular Anti-Rotation Slot ($W \times T$)**:
   - Because the beam is cut from flat sheet material of thickness $T$ and has a width $W$ (e.g., `10mm`), its cross-section is a **rectangle of $W \times T$**.
   - Every slice that the beam passes through gets a matching **rectangular internal hole of size $(W + \text{clearance}) \times (T + \text{clearance})$**.
   - Unlike a round dowel hole, a **rectangular slot locks both $(X, Y)$ translation and rotational twist** around the beam axis with even a single beam!
2. **T-Stopper Head**:
   - One end of the beam features a wider shoulder ($W + 2 \cdot \text{shoulderMm}$) that stops against the outer face of the starting layer (`startLayer`), anchoring the stack.
3. **Split-Fork Snap / Friction Lock Tail**:
   - The insertion end of the beam has a central relief slot (tuning-fork geometry) and subtle outer friction teeth/barbs so it compresses slightly as slices slide over it and locks the final layer (`endLayer`) snugly in place without requiring glue.
4. **Multi-Beam Support for Complex / Branching Sculptures**:
   - Sculptures often curve, overhang, or split into branches (e.g., legs, torso, head, or secondary figures).
   - The system supports **multiple parallel beams (`Beam A`, `Beam B`, `Beam C`...)**, each spanning either the full height or a specific layer range (`startLayer..endLayer`) at its own `(x, y)` coordinates and `0°` or `90°` slot orientation.

---

## 2. Requirements

* **REQ-BEAM-1 (Auto-Placement & Multi-Beam Routing)**:
  * The engine must be able to automatically compute optimal `(x, y)` beam positions and layer spans (`startLayer..endLayer`) that stay safely inside the solid 2D polygon interior of each spanned slice (respecting a minimum wall margin from the outer cut boundary and existing cavities).
* **REQ-BEAM-2 (Interactive 3D Beam Selection & Gizmo Manipulation)**:
  * Instead of cluttered X/Y sliders in the sidebar, users must be able to **click any connector beam directly in the 3D viewport** (or click its pill in the sidebar) to select it.
  * When a beam is selected in the 3D viewport, an **interactive 3D Transform Gizmo** appears on the beam allowing the user to **drag it smoothly in the horizontal $(X, Y)$ slice plane** (and drag or adjust its vertical layer span), while OrbitControls automatically yield during gizmo dragging.
  * Users can also rotate the selected beam's slot orientation (`0°` vs `90°`) or delete it right from the selection controls.
* **REQ-BEAM-3 (Automatic Rectangular Slot Subtraction & Flush Floor Alignment)**:
  * For every slice layer within a beam's active range `[startLayer, endLayer]`, if the beam's rectangular cross-section fits inside a solid slice island, a rectangular hole contour (`CW` winding) must be subtracted from that island.
  * **Flush Floor & Top Layer Connection**: The beam **must** include `Layer 1` (and `Layer N`) so the bottom and top layers are mechanically connected to the spine, but the T-stopper head (`headLen = 1 × layerThicknessMm`) sits **flush inside** `Layer 1`'s counterbore slot (`zStartBottom`) rather than protruding below `Layer 1` into the floor.
* **REQ-BEAM-4 (2D & 3D Visualization)**:
  * **Tab 1 (Slicer Setup)**: Show 3D preview pillars/axes of all active connector beams inside the translucent mesh.
  * **Tab 2 (2D Slice Blueprints)**: Highlight the rectangular beam slots (`Beam A`, `Beam B`) inside each slice blueprint AND provide a **2D Beam Cut Sheet Preview** showing the flat T-head + split-fork beams that will be cut.
  * **Tab 3 (3D Sculpture Inspection Studio)**: Render the actual 3D extruded connector beams passing through the sculpture's slots. When using the **Explode Layers** or **Assembly Build Step** sliders, the beams remain visible as the structural skeleton onto which the slices slide (matching the Cartonic assembly animation).
* **REQ-BEAM-5 (Same-Sheet Vector Export in `.SVG` & `.DXF`)**:
  * The exported `.SVG` and `.DXF` files must automatically include:
    1. The rectangular beam slots inside each slice's `INNER_HOLES_CUT` layer.
    2. The generated 2D cut outlines of every **Connector Beam** (T-stopper head, shaft, split-fork locking tail, and engraved Beam ID / Layer span text) nested on the cut sheet alongside the slices.

---

## 3. Technical Design & Data Models

### 3.1 New Types (`src/types/sculpture.ts`)
```ts
export interface ConnectorBeam {
  id: string;             // e.g. "A", "B", "C"
  x: number;              // X position in slice plane (mm)
  y: number;              // Y position in slice plane (mm)
  angleDeg: 0 | 90;       // 0 = slot width along X, 90 = slot width along Y
  widthMm: number;        // Beam width W (e.g. 10mm); thickness is always layerThicknessMm (T)
  startLayer: number;     // 1-based start layer index
  endLayer: number;       // 1-based end layer index
  validLayers: number[];  // Layers where the slot fits safely inside an island
}

export interface BeamSystemConfig {
  enabled: boolean;
  beamWidthMm: number;       // Default 10mm
  clearanceMm: number;       // Default 0.05mm (kerf/fit tolerance)
  minWallMarginMm: number;   // Minimum distance from slice outer edge (default 3.0mm)
}
```

### 3.2 Beam Auto-Placement & Slot Injection (`src/engine/beamEngine.ts`)
1. **Candidate Grid Search**:
   - Samples candidate `(x, y)` points across the sculpture's XY bounding box.
   - For each candidate point and layer $L_i$, checks if the entire rectangular footprint of the beam slot plus `minWallMarginMm` lies strictly inside an island's outer polygon and outside any natural holes.
   - Greedily selects 1–3 longest continuous vertical runs (`[startLayer..endLayer]`) that anchor the primary volume and any disconnected upper/lower branches.
2. **Slot Contour Injection**:
   - Injects a 4-vertex clockwise rectangular `Contour2D` hole (`isHole: true`, `isBeamSlot: true`, `beamId: beam.id`) into each valid island.
3. **2D Beam Profile Generator**:
   - Generates the closed 2D polygon for each beam of length $L = (\text{endLayer} - \text{startLayer} + 1) \times T$:
     - **Left T-Head**: Length `T * 1.5`, width `W + 4mm`
     - **Main Shaft**: Length $L$, width $W$
     - **Right Split-Fork Tail**: Length `max(12mm, T * 3)`, central V-notch cutout (`1.4mm` wide), and `0.4mm` retention barb bump.

---

## 4. Implementation Checklist
- [ ] Extend `src/types/sculpture.ts` with `ConnectorBeam` and `BeamSystemConfig`.
- [ ] Create `src/engine/beamEngine.ts` for auto-routing beams, validating rectangular slot containment, injecting rectangular holes into `SliceLayer` islands, and generating the 2D T-head/split-fork beam cut polygons.
- [ ] Add `BeamControls.tsx` to the sidebar (or integrate into `SliceControls.tsx`) for toggling beams, auto-placing beams, adding/editing individual beams, and adjusting width/clearance.
- [ ] Update `SlicerPreviewCanvas.tsx` (Tab 1), `SliceInspector2D.tsx` (Tab 2), and `InspectionStudioCanvas.tsx` (Tab 3) to render the 3D beams and 2D beam slots/cut-profiles.
- [ ] Update `svgExporter.ts` and `dxfExporter.ts` to output the connector beams alongside the slice layers on the 1:1 mm cut sheet.
