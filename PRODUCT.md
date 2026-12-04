# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Makers, sculptors, and fab-lab operators working at a desktop. They own or have access to a CO2 or diode laser cutter, or a small shop CNC, and they cut flat sheet stock (corrugated cardboard, birch/baltic plywood, painted board). Their job: take a 3D model they already have — a `.stl` or a built-in sample — and turn it into a stackable, physically assemblable layered sculpture they can actually cut and build. Secondary audiences such as industrial designers and architects building contour/topographic models are plausible but unconfirmed.

## Product Purpose

SculptureDesigner converts a 3D mesh into a set of flat, stackable layers of real sheet material, previews the physical result, and exports ready-to-cut 1:1 mm vector files. It exists so a maker can go from STL to a real object without a separate CAD pipeline or a nesting tool. Success means the maker cuts the sheets, stacks them, and gets the sculpture the preview promised — with no wasted stock and no assembly drift.

## Positioning

The mechanism a neighboring slicer could not truthfully copy: connector beams (spines) are **laser-cut from the exact same flat sheet stock as the slices**, with a T-stopper head and split-fork friction tail, threading through matching rectangular registration slots in every slice. No external dowels, rods, or glue-dependent alignment. This is paired with a real 3D lighting/material studio for previewing the physical stack, and a multi-sheet 1:1 mm export that the maker can re-arrange by hand.

## Operating Context

- Desktop browser, dark CAD-like workspace, keyboard/mouse.
- Materials are real sheet goods with a fixed thickness (3–12 mm typical), so thickness drives layer count and every downstream dimension.
- Laser workflows assign cut vs. engrave operations by stroke color, so exported colors must map to the maker's laser software (LightBurn, RDWorks, Epilog, Trotec).
- Sheet stock is bought in standard sizes (600×400, 900×600, 1220×610 mm, etc.), so sheet bounds and multi-sheet spillover are real constraints, not abstractions.
- Assembly happens by hand, layer by layer, with an exploded/peeled view used to check the order and the beam skeleton.

## Capabilities and Constraints

- Client-side only: all STL parsing, slicing, 3D rendering, and vector generation run in the browser with no server.
- 1 unit in the slicer and in export equals exactly 1.0 mm (dimensional accuracy is non-negotiable for fabrication tools).
- Four modes: Slicer & Mesh Setup, 2D Slice Blueprints, 3D Sculpture Inspection Studio, Export. The left sidebar shows only settings relevant to the active mode.
- Export mode owns sheet dimensions (presets or custom W×H), margin and part spacing, automatic area-optimizing multi-sheet compaction of slices **and** connector beams, manual drag/rotate overrides with re-compact, and custom cut/engrave colors.
- Export formats: `.svg` and `.dxf`, 1:1 mm, all sheets or a single sheet.
- Explicitly undecided: pricing, accounts, cloud storage, collaboration, and any hosted/shared-library feature.

## Brand Commitments

Existing name: **SculptureDesigner**, with the in-product badge "Cardboard & Plywood Studio". The incumbent dark, amber-accented CAD-studio identity is established in code and is binding for refinements. No logo asset, typeface commitment, or voice guideline has been confirmed.

## Evidence on Hand

- `PLAN.md` — architectural and requirements plan.
- `plans/features/connector-beams.md` — connector beam / spine specification.
- `plans/features/export-studio-and-modes.md` — mode-sensitive UI and multi-sheet export studio specification.
- Working implementation under `src/` (slicer, beam engine, exporters, 3D and 2D views).
- No real customer testimonials, benchmarks, press, or usage data exist. Future work must not fabricate them.

## Product Principles

1. **The physical object is the source of truth.** Every number on screen must survive the trip to the laser bed and the glue-up.
2. **One pipeline, no handoff.** Slicing, inspection, and nesting live in the same tool; the maker never exports into a second program to lay out parts.
3. **Waste is a design failure.** Compaction and multi-sheet packing are first-class features, not an afterthought.
4. **Automatic by default, adjustable on demand.** Every automated decision (beam routing, nesting, orientation) must be overridable without losing the automation.
5. **Show the object, not the data.** The 3D studio exists so the maker trusts the result before spending material.

## Accessibility & Inclusion

No product-specific accessibility standard has been confirmed. Baseline expectations apply: readable contrast in the dark UI, keyboard-reachable controls, and no color-only encoding where a cut/engrave distinction matters.
