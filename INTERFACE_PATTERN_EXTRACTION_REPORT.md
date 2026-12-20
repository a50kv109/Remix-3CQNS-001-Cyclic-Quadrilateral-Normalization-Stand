# INTERFACE PATTERN EXTRACTION REPORT
**Project:** CQNS-001 Cyclic Quadrilateral Normalization Stand (Remix 3)  
**Applet ID:** `c657539d-2003-4b3d-9886-d19a2a6f5bed`  
**Document Version:** 1.0.0-ATLAS-EXTRACT  
**Target Repository:** Atlas Engineering Patterns (Educational, Research & Laboratory Stand Interfaces)  
**Status:** COMPLETE AUDIT & EXTRACTION (GROUNDED IN SOURCE CODE)  
**Date of Audit:** October 2026  

---

## SECTION A. Project Identification & Audit Boundary

### 1. Project Identification
* **Project Name:** CQNS-001 Cyclic Quadrilateral Normalization Stand (Remix 3 / `/remix2/`).
* **Project Purpose:** Deterministic Euclidean geometric reasoning, interactive and automated parametric exploration, invariant analysis, straightedge-and-compass dynamic construction, and cross-stand portable geometric state interchange (PGS-2D).
* **Project Type:** Interactive Hybrid Human-AI Research & Educational Stand (2D Euclidean Plane / Inscribed Cyclic Geometry $N=4$ on Reference Circumcircle $S^1$).
* **Available Source Materials:**
  - Full TypeScript & React source code in `/remix2/src/` (UI shell, canvas, projection, kernel, research, state, dialogs, types, i18n).
  - 27 automated headless regression test suites in `/remix2/tests/` (executed via `tsx`).
  - Architectural contracts, forensic reports, and design specs (`docs/ARCHITECTURE.md`, `docs/VERIFICATION.md`, `docs/PGS_INTEGRATION_SPEC.md`, `UI_REUSE_AUDIT.md`, `GEOMETRY_GRAPH_KNOWLEDGE_BASE.md`).
  - Standardized PGS-2D test fixtures (`TEST_01_BASIC_CYCLIC_QUADRILATERAL.pgs.json`, `TEST_02_ASYMMETRIC_CYCLIC_QUADRILATERAL.pgs.json`, etc.).
* **Inspected Files & Components:**
  - `remix2/src/ui/App.tsx` (Root application shell & state synchronization).
  - `remix2/src/ui/layout/WorkspaceSplitter.tsx` (Draggable workspace proportional splitter).
  - `remix2/src/ui/canvas/GeometryCanvas.tsx` (Interactive SVG canvas with multi-step tool state machine).
  - `remix2/src/ui/canvas/SchoolToolbar.tsx` (12 canonical geometry tools floating toolbar).
  - `remix2/src/ui/canvas/CanvasControlRibbon.tsx` (Top metric badges, angle mode selectors, layer toggles).
  - `remix2/src/ui/canvas/CanvasRotationBar.tsx` (Bottom view rotation slider and step buttons).
  - `remix2/src/ui/canvas/pointResolution.ts` (Point-First resolution & confirmation layer).
  - `remix2/src/ui/components/header/HeaderBar.tsx` (Identity, mode switcher, language preference, presets, project menu).
  - `remix2/src/ui/components/ResearchPlaneControls.tsx` (Multi-plane segmented controls & lifecycle lock).
  - `remix2/src/ui/panels/InformationPanel.tsx` (Tab navigation host).
  - `remix2/src/ui/panels/SummaryTablePanel.tsx` (Two-way comparison matrix & selected entity inspector).
  - `remix2/src/ui/panels/GeometryResearchTable.tsx` (Read-only historical snapshot observation table).
  - `remix2/src/ui/panels/PassportPanel.tsx` (Dual-view CQNS State vs PGS-2D Portable Passport).
  - `remix2/src/ui/panels/EducationPanel.tsx` (Theorems, proofs, and Deterministic Reasoning Anchor heuristics).
  - `remix2/src/ui/panels/AAMGatewayPanel.tsx` (Transaction stream and AI Agent pipeline).
  - `remix2/src/ui/dialogs/NumericAnglesModal.tsx` (Dry-run validated angle mutation modal).
  - `remix2/src/ui/dialogs/PGSGatewayModal.tsx` (Cross-stand JSON export/import/inspection modal).
  - `remix2/src/ui/projection/presentationModel.ts` (Pure non-mutating view projection engine).
  - `remix2/src/ui/state/commandDispatcher.ts` (Unified semantic command execution pipeline).
  - `remix2/src/ui/state/auxiliaryEngine.ts` (DAG recomputation & proximity candidate scanner).
  - `remix2/src/research/checkpointBuffer.ts` (3-slot operational return memory).
  - `remix2/src/research/planeClone.ts` (Topological ID-remapping same-stand cloning).
* **Inspected Screens & Views:**
  - Primary Workspace: Left Interactive Geometry Canvas + Right Multi-Tab Information Panel.
  - Modes: School Mode (educational compass/ruler exploration) vs Research Mode (multi-plane comparative research).
  - Dialogs: Numeric Angles Editor, PGS-2D Gateway Dialog.
* **Analysis Limitations:**
  - Mobile physical touch interactions are documented in code (`touch-manipulation`, pointer events), but marked as `NOT TESTED` on real physical devices.
  - Multi-display detachment is not supported (single-window responsive layout).

---

## SECTION B. Interface Inventory

The CQNS-001 Stand is structured into five cohesive visual and operational zones:

1. **Header Zone (`HeaderBar.tsx`):**
   - **Identity & Status:** Stand badge ("CQNS-001"), operational title, subtitle.
   - **Operational Mode Switcher:** Toggle between `SCHOOL` (guided canonical geometry) and `RESEARCH` (unconstrained multi-plane research).
   - **Tri-Lingual Switcher:** Independent toggles for `RU`, `UA`, and `EN` backed by local dictionary and persistent browser storage.
   - **Canonical Preset Selectors:** One-click canonical quadrilateral configurations (`SQUARE`, `RECTANGLE`, `TRAPEZOID`, `GENERAL`).
   - **Project Menu:** Dropdown providing `Export JSON State`, `Export SVG Drawing`, and `Export PGS-2D Passport (.pgs.json)`.
   - **Global State Actions:** `Reset` (returns to initial square) and `Undo` (LIFO state rollback with disabled state when empty).

2. **Left Workspace: Interactive Geometry Stage (`GeometryCanvas.tsx` + Controls):**
   - **Top Canvas Control Ribbon (`CanvasControlRibbon.tsx`):** Metric chips ($R$, $D=2R$), circumference center position badge (`INSIDE`, `ON CHORD`, `OUTSIDE`), angle unit format toggles (`DEGREES`, `RADIANS`, `FRACTIONS`), scale and radii visibility switches, and zoom preset multipliers ($0.5\times, 1.0\times, 2.0\times$).
   - **Research Multi-Plane Ribbon (`ResearchPlaneControls.tsx` — visible in Research Mode):** Segmented control switching active plane (`PLANE 1` vs `PLANE 2`), status badge (`BUILDING` vs `FIXED`), and one-way clone button (`CLONE TO PLANE 2`).
   - **Floating Dockable Tool Palette (`SchoolToolbar.tsx`):** Floating overlay hosting 12 canonical tools + intersection mode toggle. Includes dock position cycle (`LEFT`, `RIGHT`, `BOTTOM`), active tool ring highlight, tangent quantity sub-selector ($1$ or $2$), and animated pulse indicators.
   - **Interactive SVG Canvas (`GeometryCanvas.tsx`):** Multi-layer rendering engine with background Euclidean grid, circular degree dial ticks, circumcircle $S^1$, cyclic polygon vertices $A, B, C, D$, dynamic auxiliary straightedge/compass DAG entities, cursor proximity snap indicators, and non-blocking toast notifications.
   - **Bottom View Rotation Bar (`CanvasRotationBar.tsx`):** Continuous rotation slider ($-180^\circ \dots +180^\circ$), quick-step buttons ($-15^\circ, +15^\circ$), and zero-reset button ($0^\circ$).

3. **Workspace Boundary: Proportional Divider (`WorkspaceSplitter.tsx`):**
   - Central draggable divider supporting continuous pointer drag, safe boundary clamping (minimum 360px left, 320px right), and double-click to reset (50/50 balance).

4. **Right Workspace: Multi-Tab Information & Inspection Host (`InformationPanel.tsx`):**
   - **Tab Bar:** Navigation across five specialized analytical panels: `Summary`, `Research`, `Passport`, `Gateway`, `Education`.
   - **Tab 1: Summary Table & Entity Inspector (`SummaryTablePanel.tsx`):** Synchronized representation matrix comparing trigonometric angles, cycle fractions, and subtended arcs. Contextual entity inspector card triggered by clicking any canvas element.
   - **Tab 2: Geometry Research Table (`GeometryResearchTable.tsx`):** Read-only tabular sequence of state versions, sweep parameters, and Ptolemy/area metrics, with clickable row snapshot restoration.
   - **Tab 3: Geometry Passport (`PassportPanel.tsx`):** Dual-view toggle between internal stand-specific diagnostic passport (`CQNS State`) and portable interchange passport (`PGS-2D Portable Passport`).
   - **Tab 4: AI Agent Gateway (`AAMGatewayPanel.tsx`):** Architecture pipeline flow and simulated transaction log stream.
   - **Tab 5: Education & DRA Guide (`EducationPanel.tsx`):** Interactive proof cards for opposite angle sums and Ptolemy's theorem, accompanied by the 12-step Agent Research Checklist and Deterministic Reasoning Anchor (DRA) boundary cards.

5. **Modal Overlays (`NumericAnglesModal.tsx`, `PGSGatewayModal.tsx`):**
   - **Numeric Angles Modal:** Form-based exact angular editing with dry-run `TopologyGuard` pre-validation.
   - **PGS Gateway Modal:** Three-tab dialog (`EXPORT`, `IMPORT`, `INSPECT`) supporting raw JSON copying, file uploading, and receiver-side `GeometryCore` topological verification.

---

## SECTION C. Candidate Pattern Records

### Candidate: EXT-PAT-001 — Proportional Split Workspace with Safe Boundary Clamping & Default Reset

* **Candidate type:** Pattern
* **Canonical concept:** Proportional Split Workspace
* **Problem:** In scientific and laboratory applications, operators require simultaneous access to a large graphical manipulation canvas and dense tabular/analytical data panels. Static layouts either starve the diagram of screen real estate or truncate wide telemetry tables.
* **Observed implementation:** In `WorkspaceSplitter.tsx` and `App.tsx`, a vertical splitter sits between the canvas (left) and information panel (right). Pointer capture (`setPointerCapture`) tracks movement smoothly even if the cursor leaves the splitter bounds. Left and right widths are clamped to `minLeft = 360 / windowWidth` and `maxLeft = (windowWidth - 320) / windowWidth`. Double-clicking resets the ratio to `0.5` (50/50 balance).
* **Reusable principle:** Combine pointer-captured splitters with minimum physical pixel safety bounds on both panes and a double-click gesture to return to a standard balanced ratio.
* **Context:** Scientific software, simulation environments, CAD benches, and telemetry monitors.
* **Applicability conditions:** Suitable when an application features a primary graphical workspace paired with a high-density tabular or textual inspector.
* **Constraints:** Requires window dimension awareness (`window.innerWidth`) and responsive layout recalculation.
* **Trade-offs:** Adds slight layout state management overhead; on narrow mobile viewports (<680px), side-by-side splitting becomes unusable and requires stacked layout.
* **Interactions and states:** `isDragging: boolean`, `pointerDown` $\to$ capture, `pointerMove` $\to$ clamped percentage calculation, `pointerUp` $\to$ release, `doubleClick` $\to$ reset to 50%.
* **Related components:** `WorkspaceSplitter.tsx`, `App.tsx` (lines 546-644).
* **Evidence references:** `remix2/src/ui/layout/WorkspaceSplitter.tsx`, `remix2/src/ui/App.tsx`.
* **Evidence strength:** Directly observed in code & UI.
* **Known limitations:** Does not persist ratio to `localStorage` (resets on full page reload).
* **Potential reuse:** Oscilloscope / spectrum analyzer software, physics lab benches, flight simulator telemetry panels.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-002 — Pure Non-Mutating Presentation Projection (Zero Epistemic Authority in View)

* **Candidate type:** Architectural / Interface Pattern
* **Canonical concept:** Presentation Projection Model
* **Problem:** Direct rendering from raw mathematical or simulation state often introduces accidental state mutations, circular re-render loops, and inconsistencies between graphical shapes and numerical displays.
* **Observed implementation:** In `remix2/src/ui/projection/presentationModel.ts`, the function `projectGeometryState(geometryState, uiState)` takes the immutable kernel state and transforms it into a completely read-only `GeometryPresentationData` object. It computes vertex labels, chord lengths, formatted degrees, cycle fractions, and Ptolemy invariants. The UI components (`GeometryCanvas`, `CanvasControlRibbon`, `SummaryTablePanel`) receive this projection as props and possess zero authority to recalculate or modify mathematical truths.
* **Reusable principle:** Separate the computational kernel from presentation by routing all view data through a pure projection transformer that prepares formatted strings, colors, and coordinates without write access to the simulation kernel.
* **Context:** Interactive simulation stands, automated test benches, educational math software.
* **Applicability conditions:** State is immutable, versioned, or managed by a formal kernel.
* **Constraints:** Must be idempotent and fast enough to execute on every 60 FPS interactive frame or memoized appropriately.
* **Trade-offs:** Introduces an intermediate projection DTO layer.
* **Interactions and states:** State change $\to$ `projectGeometryState()` $\to$ downstream React props propagation.
* **Related components:** `remix2/src/ui/projection/presentationModel.ts`, `remix2/src/ui/App.tsx` (line 173).
* **Evidence references:** `remix2/src/ui/projection/presentationModel.ts` (lines 1-92).
* **Evidence strength:** Supported by code & regression tests (`remix2/tests/uiShell.test.ts`).
* **Known limitations:** Projection re-runs on UI state toggles (e.g., angle format change) even if geometry did not move.
* **Potential reuse:** Digital signal processing UI, finite element modeling viewers, chemical reaction monitors.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-003 — Point-First Semantic Construction with Deferred Confirmation & Atomic Rollback

* **Candidate type:** Pattern
* **Canonical concept:** Point-First Construction Protocol
* **Problem:** In multi-step geometry or CAD drafting tools (e.g. creating a line segment between two arbitrary locations), clicking in empty space or on an existing entity creates an ambiguous dependency: should a new standalone point be created, or should the line attach to an existing vertex? If the user cancels the second click, orphan points often remain, corrupting the dependency graph.
* **Observed implementation:** In `pointResolution.ts` and `GeometryCanvas.tsx`, when a tool requiring point inputs is active (Segment, Compass, Ruler, Bisector), every click passes through `resolveOrCreatePoint()`. If snapping to an existing vertex, it reuses the entity ID. If clicking on an empty canvas or on an edge, it materializes an auxiliary point tagged as `isDynamic: true`. If the user cancels the operation (via Escape or invalid second point), `rollbackDynamicPoint()` is invoked, atomically pruning the transient point from the DAG.
* **Reusable principle:** Treat multi-point entity creation as a staged transaction: dynamically materialize intermediate points with a `dynamic` flag and provide an automatic rollback routine that prunes intermediate entities if the composite transaction is aborted.
* **Context:** CAD tools, circuit schematics editors, vector drawing applications, dynamic geometry stands.
* **Applicability conditions:** Constructions require sequential references to spatial coordinates or existing elements.
* **Constraints:** Requires a clear distinction between persistent user-committed points and transient multi-step staging points.
* **Trade-offs:** Requires tracking transaction state and intermediate entity IDs across mouse events.
* **Interactions and states:** Step 0 (Idle) $\to$ Click 1 (`resolveOrCreatePoint`) $\to$ Step 1 (First point resolved, rubberband active) $\to$ Click 2 (`resolveOrCreatePoint` + Commit Command) $\to$ Return to Idle. On Escape or error $\to$ `rollbackDynamicPoint` $\to$ Return to Idle.
* **Related components:** `remix2/src/ui/canvas/pointResolution.ts`, `remix2/src/ui/canvas/GeometryCanvas.tsx` (lines 175-245).
* **Evidence references:** `remix2/src/ui/canvas/pointResolution.ts` (lines 40-234), `remix2/tests/segmentCommitRegression.test.ts`.
* **Evidence strength:** Supported by code and automated regression tests.
* **Known limitations:** Only rolls back one level of dynamic point creation.
* **Potential reuse:** Circuit wiring tools (placing junctions), robotic trajectory waypoint editors.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-004 — On-Demand Spatial Proximity Candidate Discovery vs Persistent Materialization

* **Candidate type:** Pattern
* **Canonical concept:** On-Demand Intersection Discovery
* **Problem:** In complex diagrams or network graphs with numerous intersecting lines, pre-computing and permanently rendering all theoretical intersection points causes combinatorial visual clutter, degraded rendering performance, and accidental DAG bloat.
* **Observed implementation:** In `auxiliaryEngine.ts` (`findSnapTarget`) and `GeometryCanvas.tsx`, when Intersection Mode is active, intersections are **not** pre-generated. As the pointer moves, `findSnapTarget` scans entity pairs within a tight proximity threshold ($\le 12\text{ mm}$ in world coordinates, adjusted by zoom). When detected, a transient diamond indicator (`◇ intersection candidate`) is displayed in the hover overlay. Only upon explicit operator click is `CONSTRUCT_INTERSECTION` dispatched to the kernel, creating a permanent, two-parent `AuxiliaryPoint` in the DAG.
* **Reusable principle:** Separate discovery from materialization: use transient proximity scanning for candidate visualization without mutating state, and only persist the entity upon explicit operator confirmation.
* **Context:** Geometric drafting, PCB trace routing, structural engineering graphs.
* **Applicability conditions:** Multiple potential intersection/connection points exist, but only a subset is meaningful to the user.
* **Constraints:** Requires efficient spatial scanning algorithms on `pointermove` to avoid frame drops.
* **Trade-offs:** Scanning line pairs naively is $O(N^2)$; acceptable for typical stand entity counts ($N < 50$), but would require spatial indexing (e.g. BVH, R-tree) for massive graphs.
* **Interactions and states:** Pointer hover $\to$ within snap radius $\to$ show transient candidate; Pointer leave $\to$ discard candidate; Click candidate $\to$ materialize persistent entity with explicit DAG parent IDs.
* **Related components:** `remix2/src/ui/state/auxiliaryEngine.ts` (lines 190-220), `remix2/src/ui/canvas/GeometryCanvas.tsx`, `remix2/tests/sequentialIntersection.test.ts`.
* **Evidence references:** `docs/ARCHITECTURE.md` (Section 3), `remix2/tests/sequentialIntersection.test.ts`.
* **Evidence strength:** Fully verified by code and regression tests (Tests A–F).
* **Known limitations:** Currently supports line-line and segment-segment intersections; line-circle intersection snapping is partially implemented in kernel arithmetic but not fully hooked to UI snap.
* **Potential reuse:** CAD line snapping, schematic wire junction placement, vector path boolean operations.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-005 — Multi-Plane Research Workspace with Lifecycle Locking (`BUILDING` vs `FIXED`) & Topological Clone

* **Candidate type:** Pattern
* **Canonical concept:** Multi-Plane Comparative Workspace with Lifecycle Guard
* **Problem:** In scientific research and educational experimentation, an operator needs to compare a modified hypothesis against a static reference standard. If both are mutable or if modifying one silently mutates the other, comparative validity is compromised.
* **Observed implementation:** In `ResearchPlaneControls.tsx`, `App.tsx`, and `planeClone.ts`, the stand maintains two distinct planes (`PLANE_1` and `PLANE_2`). Plane 1 is always mutable. Plane 2 has a lifecycle state: `BUILDING` (accepts mutations and clones) or `FIXED` (read-only reference). When Plane 2 is `FIXED`, all mutation attempts via UI drag or commands are rejected with `PLANE_FIXED_READ_ONLY`. The operator can clone Plane 1 to Plane 2 (`clonePlane1ToPlane2`), which performs a deep copy and topologically remaps all DAG parent IDs to plane-specific IDs (`p2_pt_...`), preventing memory aliasing.
* **Reusable principle:** Provide side-by-side or toggled comparative workspaces where a reference workspace can be immutably locked against modification, supported by an explicit topological cloning mechanism that decouples dependency identifiers.
* **Context:** Comparative research stands, scientific benchmark validation, before/after experiment comparisons.
* **Applicability conditions:** Users need to explore variations while preserving an immutable baseline.
* **Constraints:** Requires complete isolation of state stores and explicit translation of dependency graphs.
* **Trade-offs:** Doubles memory consumption for geometric state and auxiliary graphs.
* **Interactions and states:** `PLANE_1` $\leftrightarrow$ `PLANE_2` toggle; `FIX PLANE 2` $\to$ lifecycle switches from `BUILDING` to `FIXED`; `CLONE P1 -> P2` $\to$ deep clone with ID remapping (disabled if P2 is `FIXED`).
* **Related components:** `ResearchPlaneControls.tsx`, `remix2/src/research/planeClone.ts`, `remix2/src/ui/App.tsx`.
* **Evidence references:** `remix2/src/ui/components/ResearchPlaneControls.tsx`, `remix2/tests/tangentAndPlaneClone.test.ts` (Test 2A, 2B, 2C).
* **Evidence strength:** Supported by code and automated regression tests.
* **Known limitations:** Supports exactly two planes (Plane 1 and Plane 2); does not support arbitrary $N$-plane collections.
* **Potential reuse:** Material science testing (comparing stressed vs unstressed samples), optical bench configuration comparison.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-006 — Pre-Commit Dry-Run Invariant Validation for Explicit Parameter Modals

* **Candidate type:** Pattern
* **Canonical concept:** Pre-Commit Dry-Run Invariant Validation
* **Problem:** Direct numerical input of parameters (e.g. angle degrees) can violate fundamental physical or mathematical invariants (such as point ordering, winding, or self-intersection), leading to corrupted simulation state or UI crashes.
* **Observed implementation:** In `NumericAnglesModal.tsx`, when the user edits vertex angles and clicks "Apply", the system does not immediately commit to the application state. It executes a dry-run mutation on a temporary draft state (`state.commitMutation(...)`), passes the resulting state to `TopologyGuard.validate(draftState)`, and checks the topological report. If the state is degenerate or self-intersecting, the commit is aborted, and a descriptive inline error message is displayed (`Ошибка топологии: ...`). The dialog remains open for correction.
* **Reusable principle:** When accepting explicit parameter inputs that could break system invariants, run a dry-run validation against the invariant guard on a draft state before mutating the authoritative application state.
* **Context:** Parameter entry dialogs, calibration panels, configuration wizards.
* **Applicability conditions:** Parameter changes can trigger non-linear topological failure or invalid states.
* **Constraints:** Requires a fast, non-mutating validation routine that can evaluate draft state objects.
* **Trade-offs:** Requires constructing an intermediate draft state object for validation.
* **Interactions and states:** User inputs numbers $\to$ click Apply $\to$ dry-run validation $\to$ if INVALID: show error banner; if VALID: commit to main state and close modal.
* **Related components:** `NumericAnglesModal.tsx`, `remix2/src/kernel/topology/topologyGuard.ts`.
* **Evidence references:** `remix2/src/ui/dialogs/NumericAnglesModal.tsx` (lines 64-83), `remix2/tests/machineAngleControlRegression.test.ts`.
* **Evidence strength:** Supported by code and unit tests.
* **Known limitations:** Only evaluates cyclic quadrilaterals in the current modal; Cartesian coordinate free entry uses canvas dragging.
* **Potential reuse:** Robot arm joint limit validation, chemical reactor formula input validators, antenna tuning parameters.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-007 — Dual-View State Passport: Internal Diagnostic vs Standardized Portable Interchange

* **Candidate type:** Pattern
* **Canonical concept:** Dual-View State Passport
* **Problem:** An engineering stand has two conflicting presentation needs for state inspection: (1) internal researchers need deep diagnostic access to proprietary variables, memory IDs, and local heuristics; (2) external systems, AI agents, and other stands need a standardized, portable, and vendor-neutral data contract without stand-specific implementation quirks.
* **Observed implementation:** In `PassportPanel.tsx`, the passport view provides a prominent top toggle: `[ CQNS State Passport ]` vs `[ PGS-2D Portable Passport ]`. The CQNS view renders local topology status, cyclic profile details, preset origins, and internal invariants. The PGS-2D view renders the standardized Schema 0.1 document (`.pgs.json`) featuring stable portable IDs (`pt_A`, `poly_1`), transfer mode (`EXACT_STATE`), boundary topological relations, source claims, and one-click JSON copy and download buttons.
* **Reusable principle:** Expose state inspection through a dual-tab passport: one view for internal diagnostic inspection and one view for standardized portable semantic export.
* **Context:** Research stands participating in distributed workflows or autonomous agent loops.
* **Applicability conditions:** The stand produces data that must be both inspected locally and exchanged externally.
* **Constraints:** Both views must be derived simultaneously from the same single source of truth (`UniversalGeometryState`) so they never desynchronize.
* **Trade-offs:** Requires maintaining mapping codecs between internal representation and the portable interchange schema.
* **Interactions and states:** Tab toggle switches between internal metrics and portable JSON inspection; live geometry updates immediately recompute both views via `useMemo`.
* **Related components:** `remix2/src/ui/panels/PassportPanel.tsx`, `remix2/src/kernel/pgsAdapter.ts`.
* **Evidence references:** `remix2/src/ui/panels/PassportPanel.tsx` (lines 42-120), `remix2/tests/pgsPassportIntegration.test.ts`.
* **Evidence strength:** Directly observed in UI and verified by automated tests (Tests 1–10).
* **Known limitations:** Currently operates in `EXACT_STATE` mode only; full `CONSTRUCTIVE_STATE` history replay is deferred.
* **Potential reuse:** Medical imaging stands (DICOM vs local processing state), hardware test benches (IEEE-488/SCPI export vs internal register map).
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-008 — Dockable Floating Toolbar with Multi-Position Docking & Dynamic Sub-Selectors

* **Candidate type:** Primitive / Pattern
* **Canonical concept:** Dockable Overlay Toolbar
* **Problem:** Fixed toolbars on one side of a visualization canvas frequently obstruct critical geometry during zoom and pan operations, especially when switching between landscape desktop displays and vertical tablet displays.
* **Observed implementation:** In `SchoolToolbar.tsx`, the tool palette is an absolute overlay floating above the SVG canvas with `backdrop-blur-sm`. It features a dedicated position cycle button at the top that moves the entire toolbar between `LEFT`, `RIGHT`, and `BOTTOM` without altering the canvas coordinate space or viewport sizing. Active tools display a purple halo ring. Tools with sub-modes (e.g. Tangent) display a small numerical badge on the tool icon and expand a horizontal sub-selector pill on click to choose options (1 vs 2 tangents).
* **Reusable principle:** Use a floating backdrop-blurred overlay toolbar with user-controlled docking anchor points (`LEFT`, `RIGHT`, `BOTTOM`) and inline pop-out sub-selectors for multi-mode tools.
* **Context:** Interactive canvases, measurement workbenches, visual modeling tools.
* **Applicability conditions:** Canvas requires maximum unobstructed area and user needs fast single-click tool switching.
* **Constraints:** Tooltips and sub-menus must detect screen edge boundaries to avoid clipping.
* **Trade-offs:** May temporarily occlude geometry directly underneath the floating pill.
* **Interactions and states:** Click position toggle $\to$ cycle `LEFT` $\to$ `RIGHT` $\to$ `BOTTOM`; Click tool $\to$ activate tool; Click active tool sub-selector $\to$ toggle sub-parameters.
* **Related components:** `remix2/src/ui/canvas/SchoolToolbar.tsx`, `remix2/src/ui/App.tsx`.
* **Evidence references:** `remix2/src/ui/canvas/SchoolToolbar.tsx` (lines 142-205).
* **Evidence strength:** Directly observed in code & UI.
* **Known limitations:** Toolbar position is stored in UI state but not persisted across browser refreshes.
* **Potential reuse:** Digital audio workstation waveform editors, map annotation tools, microscope inspection interfaces.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-009 — Monotonic Step-Indexed Research Log with Clickable Historical Snapshot Replay

* **Candidate type:** Pattern
* **Canonical concept:** Monotonic Observation Log with Snapshot Replay
* **Problem:** When conducting parameter sweeps or iterative experiments, researchers need to see a progressive historical record of measurements and be able to inspect previous states without losing the chronological sequence.
* **Observed implementation:** In `GeometryResearchTable.tsx` and `App.tsx`, every significant state change or drag movement appends a row to `researchRows`. The table displays monotonically increasing step numbers ($0, 1, 2, \dots$), active parameter values ($\theta_A = 45.0^\circ$), radius, and area metrics. Each row stores the corresponding `stateVersion`. Clicking any row in the table calls `onSelectRowSnapshot(stateVersion)`, which retrieves the historical snapshot from the `stateHistory` buffer and renders that exact configuration on the canvas for inspection.
* **Reusable principle:** Maintain an append-only tabular log of experimental steps with parameter values and calculated metrics, allowing the operator to click any row to restore and visually inspect that historical state.
* **Context:** Laboratory measurement tools, automated calibration benches, parametric optimization studies.
* **Applicability conditions:** Experiments consist of discrete or sampled continuous states with associated quantitative metrics.
* **Constraints:** Requires snapshot memory management so long sessions do not exhaust browser memory.
* **Trade-offs:** Can accumulate a large history array if unthrottled during continuous dragging.
* **Interactions and states:** State change $\to$ append row to log; Click row $\to$ highlight row and restore historical state in canvas; Current active row is styled with a distinct purple left border.
* **Related components:** `remix2/src/ui/panels/GeometryResearchTable.tsx`, `remix2/src/ui/App.tsx` (lines 516-523).
* **Evidence references:** `remix2/src/ui/panels/GeometryResearchTable.tsx` (lines 62-120), `remix2/tests/geometryResearchTableRegression.test.ts`.
* **Evidence strength:** Supported by code and automated tests.
* **Known limitations:** Table does not have a "Clear History" button in the UI (cleared on full stand Reset).
* **Potential reuse:** Materials tensile testing machines, chromatography data stations, aerodynamic wind tunnel telemetry logs.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-010 — Deterministic Reasoning Anchor (DRA) & Explicit Epistemic Boundary Cards

* **Candidate type:** Pattern
* **Canonical concept:** Epistemic Boundary Disclosure Card
* **Problem:** In AI-assisted or complex computer-aided research, human operators and AI agents frequently conflate empirical observations, model hypotheses, and mathematically proven truths, leading to false confidence and unverified assertions.
* **Observed implementation:** In `EducationPanel.tsx` and `researchGuide.ts`, the stand embeds the **Deterministic Reasoning Anchor (DRA)** directly into the user interface. It visually divides knowledge into three strict pill badges: `TOOL-VERIFIED FACT` (blue), `AGENT INTERPRETATION` (yellow), and `AGENT HYPOTHESIS` (amber), accompanied by an explicit reminder: *"The Verification Layer remains the sole authority for VERIFIED mathematical facts."* It also presents a 12-step heuristic checklist ("rails, not tracks") guiding structured investigation.
* **Reusable principle:** Explicitly expose epistemic status boundaries in the interface to differentiate between what the computational tool has formally verified versus what remains an unverified operator or AI interpretation.
* **Context:** AI-assisted engineering tools, educational proof assistants, scientific discovery platforms.
* **Applicability conditions:** The software produces deductions, classifications, or guidance that may be interpreted as ground truth.
* **Constraints:** Must be paired with a verifiable underlying engine rather than being mere cosmetic text.
* **Trade-offs:** Occupies vertical panel space; requires user discipline to observe.
* **Interactions and states:** Static guidance card and checklist steps displayed alongside live theorem invariant calculations.
* **Related components:** `EducationPanel.tsx`, `remix2/src/research/researchGuide.ts`.
* **Evidence references:** `remix2/src/ui/panels/EducationPanel.tsx` (lines 41-87), `remix2/tests/researchGuide.test.ts`.
* **Evidence strength:** Supported by code, documentation contracts (`EPISTEMIC_PROVENANCE_CONTRACTS.md`), and unit tests.
* **Known limitations:** Guidance is passive in the UI; does not actively intercept or block human textual notes.
* **Potential reuse:** Medical diagnostic support systems, AI code audit workstations, legal reasoning analyzers.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-011 — Synchronized Two-Way Representation Matrix & Contextual Entity Inspector

* **Candidate type:** Pattern
* **Canonical concept:** Representation Matrix with Contextual Inspector
* **Problem:** Complex geometric or technical models have multiple dual representations (e.g. Cartesian coordinates, polar angles, cycle fractions, arc lengths, parent line equations). Viewing them in separate screens disconnects the mental model, and clicking an object on the canvas often fails to show its analytical equations.
* **Observed implementation:** In `SummaryTablePanel.tsx`, the interface displays a unified representation matrix comparing each vertex and chord across classical trigonometry, relational fractions, and system relations. Furthermore, when an operator clicks any point, segment, line, circle, or measurement on the canvas, an **Entity Inspector card** instantly appears above the table, showing exact coordinates, lengths, subtended angles, and the exact DAG parentage IDs (e.g. `parentIds: seg_AB, line_perp_1`). Clicking the close icon clears the selection.
* **Reusable principle:** Pair an overarching multi-representation matrix with a contextual inspector card that reveals internal mathematical parameters and DAG dependency lineage when an element is selected on the canvas.
* **Context:** CAD entity property inspection, network topology viewers, circuit component analyzers.
* **Applicability conditions:** Visual elements have deep relational parameters and dependency lineage.
* **Constraints:** Requires a selection state shared between canvas and information panel.
* **Trade-offs:** Can push the comparison table downward when an entity is selected.
* **Interactions and states:** Canvas click entity $\to$ `onSelectEntity(id, type)` $\to$ Inspector renders with live parameters; Click close or click canvas background $\to$ Inspector unmounts.
* **Related components:** `SummaryTablePanel.tsx`, `GeometryCanvas.tsx`, `auxiliaryEngine.ts`.
* **Evidence references:** `remix2/src/ui/panels/SummaryTablePanel.tsx` (lines 31-150).
* **Evidence strength:** Directly observed in code & UI.
* **Known limitations:** Does not allow direct text editing of coordinates inside the inspector card (read-only; edits occur via drag or angle modal).
* **Potential reuse:** Finite element mesh node inspector, optical ray-tracing component inspector, PLC ladder logic block inspector.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-012 — Decoupled Viewport Rotation Dial with Step Increments & Continuous Slider

* **Candidate type:** Primitive / Pattern
* **Canonical concept:** Decoupled Viewport Rotation Control
* **Problem:** In orientation-sensitive 2D diagrams (such as cyclic polygons or mechanical drawings), an operator often needs to rotate the view to verify symmetry or alignment without rotating the underlying physical/mathematical coordinate system.
* **Observed implementation:** In `CanvasRotationBar.tsx` and `GeometryCanvas.tsx`, a dedicated 40px bar at the bottom of the canvas provides view rotation. It features a continuous range slider ($-180^\circ \dots +180^\circ$), quick-step buttons ($-15^\circ, +15^\circ$), and a zero-reset button ($0^\circ$). The rotation is applied purely as an SVG `transform="rotate(deg, cx, cy)"` on the presentation layer. The mathematical coordinates ($x, y$) of vertices and entities remain completely unchanged.
* **Reusable principle:** Decouple view camera rotation from coordinate state, exposing both continuous slider adjustments and discrete rotational step buttons with an instant zero-reset.
* **Context:** Microscopic imaging, satellite imagery review, architectural blueprints, crystallographic viewers.
* **Applicability conditions:** Orientation matters for human visual inspection, but coordinate integrity must not be tainted.
* **Constraints:** Center of rotation must match the diagram's physical or geometric center ($O(0,0)$).
* **Trade-offs:** Consumes vertical screen height (40px) at the bottom of the canvas container.
* **Interactions and states:** Slider drag $\to$ continuous rotation; Button click $\to \pm 15^\circ$ step with $-180^\circ \dots +180^\circ$ wrap-around; Button `0°` $\to$ instant reset.
* **Related components:** `CanvasRotationBar.tsx`, `GeometryCanvas.tsx`.
* **Evidence references:** `remix2/src/ui/canvas/CanvasRotationBar.tsx` (lines 1-89).
* **Evidence strength:** Directly observed in code & UI.
* **Known limitations:** Fixed step size ($15^\circ$); does not allow typing an arbitrary degree number directly into an input box.
* **Potential reuse:** Medical pathology slide viewers, astronomical plate comparators, PCB inspection viewers.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

### Candidate: EXT-PAT-013 — Robust SVG Matrix Inversion Guard Against Singular Determinants

* **Candidate type:** Implementation Pattern / Reliability Primitive
* **Canonical concept:** Guarded SVG Screen-to-World Transform
* **Problem:** In SVG-based interactive canvases, converting browser mouse events (`clientX`, `clientY`) to world coordinates requires inverting the SVG Screen Coordinate Transformation Matrix (`getScreenCTM().inverse()`). During rapid zoom, zero-scale states, browser tab hiding, or DOM detachments, the matrix determinant becomes zero, causing `ctm.inverse()` to throw an unhandled `DOMException` that crashes the entire React application.
* **Observed implementation:** In `GeometryCanvas.tsx` (`getPointerWorldCoord`), the transformation logic is wrapped in a defensive `try / catch` block. Additionally, it explicitly validates `Number.isFinite(worldPt.x) && Number.isFinite(worldPt.y)`. If any matrix inversion fails or emits non-finite coordinates, it gracefully returns `{ x: 0, y: 0 }` instead of throwing an unhandled runtime error.
* **Reusable principle:** Always encapsulate SVG CTM inversion inside a defensive guard that verifies finite coordinates and catches singular matrix exceptions, returning a safe default coordinate.
* **Context:** Any SVG/HTML5 interactive drawing or graphing canvas with pan, zoom, and rotation transforms.
* **Applicability conditions:** Canvas relies on native SVG matrix transformations.
* **Constraints:** None.
* **Trade-offs:** Returns `{x: 0, y: 0}` on failure, which could register a click at origin if not checked by callers.
* **Interactions and states:** Pointer event $\to$ CTM inversion $\to$ finite coordinate check $\to$ valid world coordinate.
* **Related components:** `GeometryCanvas.tsx` (lines 148-167), `remix2/tests/runtimeCrashFix.test.ts`.
* **Evidence references:** `remix2/src/ui/canvas/GeometryCanvas.tsx` (lines 151-166), `remix2/tests/runtimeCrashFix.test.ts`.
* **Evidence strength:** Supported by code and automated regression test.
* **Known limitations:** Specific to browser SVG DOM environments.
* **Potential reuse:** All SVG-based interactive engineering, graphing, and schematic applications.
* **Duplicate risk:** None.
* **Extraction confidence:** High.

---

## SECTION D. Primitive and Dependency Relationships

Below is the dependency and composition graph of the extracted interface patterns:

```text
EXT-PAT-001 (Proportional Split Workspace)
  ├── composes with ──> EXT-PAT-002 (Presentation Projection Model)
  └── composes with ──> EXT-PAT-011 (Representation Matrix & Inspector)

EXT-PAT-002 (Presentation Projection Model)
  ├── requires ──> Immutable Universal State Kernel
  ├── implemented in ──> presentationModel.ts
  └── verified by ──> remix2/tests/uiShell.test.ts

EXT-PAT-003 (Point-First Construction Protocol)
  ├── uses ──> EXT-PAT-004 (On-Demand Intersection Discovery)
  ├── uses ──> EXT-PAT-013 (Guarded SVG Transform)
  └── verified by ──> remix2/tests/segmentCommitRegression.test.ts

EXT-PAT-004 (On-Demand Intersection Discovery)
  ├── requires ──> Auxiliary Engine Proximity Scanner
  └── verified by ──> remix2/tests/sequentialIntersection.test.ts

EXT-PAT-005 (Multi-Plane Comparative Workspace)
  ├── uses ──> Topological ID-Remapping Clone Engine
  └── verified by ──> remix2/tests/tangentAndPlaneClone.test.ts

EXT-PAT-006 (Dry-Run Invariant Validation)
  ├── requires ──> Standalone TopologyGuard Validator
  └── verified by ──> remix2/tests/machineAngleControlRegression.test.ts

EXT-PAT-007 (Dual-View State Passport)
  ├── uses ──> EXT-PAT-002 (Presentation Projection Model)
  ├── uses ──> PGS-2D Serializer & Validator
  └── verified by ──> remix2/tests/pgsPassportIntegration.test.ts

EXT-PAT-008 (Dockable Overlay Toolbar)
  ├── composes with ──> EXT-PAT-003 (Point-First Construction Protocol)
  └── composes with ──> EXT-PAT-012 (Viewport Rotation Control)

EXT-PAT-009 (Monotonic Observation Log)
  ├── uses ──> GeometryStateSnapshot DTO
  └── verified by ──> remix2/tests/geometryResearchTableRegression.test.ts

EXT-PAT-010 (Epistemic Boundary Disclosure Card)
  └── specializes ──> Cognitive Scaffolding & Agent Verification Contract
```

---

## SECTION E. Reusable Interface Configurations

### Configuration 1: Comparative Scientific Workbench Configuration
* **Intended Task:** Rigorous comparative exploration between an experimental system and an immutable reference standard.
* **Participating Patterns:**
  - `EXT-PAT-001` (Proportional Split Workspace)
  - `EXT-PAT-005` (Multi-Plane Research Workspace with Lifecycle Locking)
  - `EXT-PAT-009` (Monotonic Observation Log with Historical Snapshot Replay)
  - `EXT-PAT-010` (Epistemic Boundary Disclosure Card)
* **Arrangement:** Left pane hosts the primary interactive visualization canvas with Plane 1 / Plane 2 segmented tabs and clone/lock buttons directly in the upper ribbon. Right pane hosts the multi-tab inspection panel displaying the monotonic research table and epistemic status cards.
* **Appropriateness:** Ideal for experimental biology, material deformation testing, signal filtering analysis, and mathematical invariant exploration.
* **Limitations:** Requires operator familiarity with lifecycle locking semantics (`BUILDING` vs `FIXED`).

### Configuration 2: High-Integrity Geometric Drafting & Verification Configuration
* **Intended Task:** Constructing complex straightedge-and-compass diagrams without DAG corruption, clutter, or invalid states.
* **Participating Patterns:**
  - `EXT-PAT-003` (Point-First Construction Protocol with Atomic Rollback)
  - `EXT-PAT-004` (On-Demand Spatial Proximity Intersection Discovery)
  - `EXT-PAT-006` (Pre-Commit Dry-Run Invariant Validation)
  - `EXT-PAT-008` (Dockable Floating Overlay Toolbar)
  - `EXT-PAT-013` (Guarded SVG Transform)
* **Arrangement:** Central SVG viewport with a floating dockable toolbar that can be shifted to avoid covering active drawings. Cursor proximity dynamically highlights intersection candidates with zero DAG mutation until clicked. Parametric inputs are dry-run validated against invariant guards before committing.
* **Appropriateness:** CAD software, optical layout engines, dynamic geometry teaching tools.
* **Limitations:** Line-circle proximity snapping requires manual algebraic solvers rather than generic canvas ray-casting.

---

## SECTION F. Evidence and Verification Inventory

| Artifact / Test File | Type | What It Demonstrates | What It Does Not Prove |
| :--- | :--- | :--- | :--- |
| `remix2/tests/e2ePgsExperiment.test.ts` | Automated E2E Test | Proves 100% round-trip fidelity (`CQNS` $\to$ `PGS JSON` $\to$ `Reset` $\to$ `Import` $\to$ `Verify`) for symmetric, asymmetric, and rich states. | Does not test UI mouse pointer drag ergonomics. |
| `remix2/tests/sequentialIntersection.test.ts` | Automated Regression Test | Proves sequential intersections ($I_1 \to I_2 \to I_3$), zero candidate pollution when OFF, provenance distinction, dynamic deformation tracking, and LIFO rollback. | Does not test GPU rendering performance under thousands of lines. |
| `remix2/tests/tangentAndPlaneClone.test.ts` | Automated Regression Test | Proves Plane 1 to Plane 2 cloning, DAG ID remapping, `FIXED` lifecycle mutation blocking, and Plane 1 mutability preservation. | Does not prove network sync across multiple physical client machines. |
| `remix2/tests/pgsPassportIntegration.test.ts` | Automated Integration Test | Proves dual passport UI synchronization, `.pgs.json` export generation, and live state reflection. | Does not evaluate human aesthetic preference for typography. |
| `remix2/tests/runtimeCrashFix.test.ts` | Automated Unit Test | Proves SVG CTM inversion failure recovery and zero crash when determinant is zero. | Does not prove WebGL shader stability. |
| `remix2/tests/machineAngleControlRegression.test.ts`| Automated Regression Test | Proves `TopologyGuard` rejection of crossing quadrilaterals during numerical angular mutations. | Does not prove touch keyboard input behavior on iOS/Android. |
| `remix2/src/ui/layout/WorkspaceSplitter.tsx` | Source Code | Shows pointer capture, double-click reset, and minimum boundary constraints. | Does not establish cross-browser performance on legacy Internet Explorer. |
| `UI_REUSE_AUDIT.md` | Audit Specification | Detailed categorization of generic vs domain-specific components. | Does not replace automated test verification. |

---

## SECTION G. Knowledge Gaps

1. **Touch Gesture Ergonomics on Physical Devices:**
   - Code contains `touch-none` and `touch-manipulation` CSS classes and unified pointer events (`onPointerDown`), but physical multi-touch gestures (e.g. pinch-to-zoom) are handled via mouse wheel and slider buttons rather than native two-finger touch gestures. Real-device mobile validation remains unverified.
2. **Persistent Layout Preference Storage:**
   - Language preferences are stored in `localStorage` (`cqns_language_preference`), but the workspace splitter ratio (`splitterRatio`) and floating toolbar position (`toolbarPosition`) reset to defaults on page refresh.
3. **Line $\times$ Circle Intersection Interactive Candidate Snapping:**
   - Kernel arithmetic supports line-circle intersections (`geometryCore.ts`), but dynamic visual proximity snapping in `findSnapTarget` is currently specialized for straight segments and chords.
4. **Autonomous Closed-Loop Multi-Turn Agent Evaluation:**
   - The headless agent interface (`agentInterface.ts`) exists and passes unit tests, but real-time multi-agent negotiation across the PGS Gateway has only been tested via script simulation, not live external agents.

---

## SECTION H. Prioritized Extraction Summary

### 1. Strong Candidates for Immediate Inclusion in Atlas Engineering Patterns
* **`EXT-PAT-001` (Proportional Split Workspace):** Universally applicable to any engineering stand combining graphics and tables.
* **`EXT-PAT-002` (Presentation Projection Model):** Fundamental architectural pattern for ensuring non-mutating view safety over immutable kernels.
* **`EXT-PAT-003` (Point-First Construction Protocol):** Essential for CAD, schematics, and geometric tools to prevent orphaned entities and manage transaction rollbacks.
* **`EXT-PAT-004` (On-Demand Intersection Discovery):** Critical solution for eliminating combinatorial clutter in dense relational drawings.
* **`EXT-PAT-005` (Multi-Plane Comparative Workspace with Lifecycle Locking):** Benchmark pattern for laboratory before/after and experimental vs reference comparisons.
* **`EXT-PAT-006` (Pre-Commit Dry-Run Invariant Validation):** Standard error prevention pattern for parametric engineering dialogs.
* **`EXT-PAT-007` (Dual-View State Passport):** Foundational for cyber-physical and AI-assisted stands requiring both human diagnostics and standardized machine interchange.
* **`EXT-PAT-013` (Guarded SVG Transform):** Critical reliability primitive for web-based interactive canvases.

### 2. Candidates Requiring Clarification or Domain Adaptation
* **`EXT-PAT-008` (Dockable Overlay Toolbar):** Highly effective in single-viewport canvases, but needs edge-detection collision refinement on small screens.
* **`EXT-PAT-009` (Monotonic Observation Log with Historical Snapshot Replay):** Excellent for parametric sweeps, but needs pagination or virtual scrolling for sessions exceeding 1,000 steps.
* **`EXT-PAT-011` (Representation Matrix & Contextual Inspector):** Strong for mathematical domains, but requires adaptation for non-geometric telemetry.
* **`EXT-PAT-012` (Decoupled Viewport Rotation Control):** Useful for directional inspection, but less relevant for orientation-invariant scalar data.

### 3. Elements Not Promoted to General Patterns (Excluded / Project-Specific)
* **Ptolemy Theorem Verification Formula:** Strictly domain-specific to cyclic quadrilaterals.
* **Circumcircle Reference Diameter Display ($D=2R$ chip):** Educational domain artifact for middle-school geometry; not a reusable interface pattern.
* **4-Vertex Cyclic Presets (Square, Rectangle, Trapezoid buttons):** Specific to the CQNS mathematical substrate.

---

## SECTION I. Terminology & Normalization

| Canonical English Term | Definition | Russian Equivalent | Ukrainian Equivalent | Project Aliases Observed |
| :--- | :--- | :--- | :--- | :--- |
| **Proportional Split Workspace** | A layout divided by a draggable divider with minimum safety bounds and quick-reset capability. | Пропорциональное разделение рабочей области | Пропорційний поділ робочої області | `WorkspaceSplitter`, `Resizable Split View` |
| **Presentation Projection Model** | A pure, non-mutating transformation of raw kernel state into view-ready models with zero computational authority. | Модель проекции представления | Модель проєкції представлення | `projectGeometryState`, `Presentation Data` |
| **Point-First Construction** | A drafting protocol where points are materialized as dynamic staging entities that can be rolled back if the compound action aborts. | Протокол построения от точки | Протокол побудови від точки | `resolveOrCreatePoint`, `Point-First Universal Protocol` |
| **On-Demand Discovery** | Spatial detection of connection or intersection candidates only within cursor proximity, without mutating state. | Обнаружение по требованию | Виявлення за вимогою | `findSnapTarget`, `Intersection Candidate Scanner` |
| **Lifecycle Locking** | Protecting a reference state workspace from accidental modification via an immutable lock state. | Блокировка жизненного цикла | Блокування життєвого циклу | `PLANE_FIXED_READ_ONLY`, `Plane 2 FIXED` |
| **Dry-Run Validation** | Pre-evaluating a draft state against system invariant guards before committing changes to persistent memory. | Предварительная валидация (Dry-run) | Попередня валідація (Dry-run) | `TopologyGuard.validate(draftState)` |
| **Dual-View State Passport** | Providing parallel internal diagnostic and portable standardized interchange representations of the same state. | Двойной паспорт состояния | Подвійний паспорт стану | `PassportPanel`, `CQNS State vs PGS-2D` |
| **Epistemic Boundary** | Explicit visual and logical demarcation between verified facts, system interpretations, and unverified hypotheses. | Эпистемическая граница | Епістемічна межа | `DRA (Deterministic Reasoning Anchor)`, `Epistemic Status` |

---

## SECTION J. Machine-Readable Export (JSON)

```json
[
  {
    "pattern_id": "EXT-PAT-001",
    "name": "Proportional Split Workspace with Safe Boundary Clamping",
    "category": "G1. Universal Interface Patterns",
    "rule": "Always clamp splitter ratios to minimum physical pixel safety bounds and provide a double-click return to default balance.",
    "purpose": "Provide simultaneous flexible visibility of graphical canvas and dense inspection tables without clipping.",
    "observed_behavior": "User drags divider to rebalance canvas and table widths; double-click returns instantly to 50/50.",
    "implementation": "WorkspaceSplitter.tsx with pointer capture and clamped window width ratio calculations.",
    "evidence": "remix2/src/ui/layout/WorkspaceSplitter.tsx",
    "applicability": "2D, 3D, and laboratory stand interfaces combining visualization with data tables.",
    "dependencies": ["PointerEvent API", "React ref"],
    "verification": "Drag splitter to window edge; verify canvas never shrinks below 360px and inspector below 320px; double click to reset.",
    "limitations": "Does not persist ratio across browser page reloads in current stand.",
    "confidence": "High",
    "status": "CODE_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-002",
    "name": "Pure Non-Mutating Presentation Projection Model",
    "category": "G2. Architectural Patterns",
    "rule": "UI views must consume a read-only projection DTO and must possess zero authority to mutate or recalculate ground truth.",
    "purpose": "Prevent UI re-renders from polluting kernel state and eliminate desynchronization between graphics and numbers.",
    "observed_behavior": "All components render metrics derived from projectGeometryState(); state version increments only on kernel commit.",
    "implementation": "projectGeometryState in presentationModel.ts computing PresentationData from immutable UniversalGeometryState.",
    "evidence": "remix2/src/ui/projection/presentationModel.ts, remix2/tests/uiShell.test.ts",
    "applicability": "Universal across all simulation, CAD, and laboratory stands.",
    "dependencies": ["Immutable kernel state model"],
    "verification": "Assert that modifying projection props produces zero mutation in kernel state version.",
    "limitations": "Re-projection overhead if projection is unmemoized on very complex graphs.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-003",
    "name": "Point-First Semantic Construction Protocol with Atomic Rollback",
    "category": "G1. Universal Interface Patterns",
    "rule": "Materialize multi-step staging points with dynamic tags and automatically prune them if the multi-step action is aborted.",
    "purpose": "Allow seamless drafting between existing and new coordinates without leaving orphan points upon cancellation.",
    "observed_behavior": "Clicking empty space while using Segment tool creates staging point P1; pressing Escape removes P1 cleanly.",
    "implementation": "resolveOrCreatePoint and rollbackDynamicPoint in pointResolution.ts.",
    "evidence": "remix2/src/ui/canvas/pointResolution.ts, remix2/tests/segmentCommitRegression.test.ts",
    "applicability": "Interactive CAD, circuit design, and spatial geometry stands.",
    "dependencies": ["CommandDispatcher", "AuxiliaryState DAG"],
    "verification": "Trigger click 1 with Segment tool, trigger Escape, verify auxiliaryState.points length is unchanged.",
    "limitations": "Single-level rollback depth.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-004",
    "name": "On-Demand Spatial Proximity Candidate Discovery",
    "category": "G1. Universal Interface Patterns",
    "rule": "Scan and display connection candidates dynamically only within cursor proximity; never pre-pollute state with unselected intersections.",
    "purpose": "Eliminate combinatorial visual clutter and memory overhead in multi-line relational diagrams.",
    "observed_behavior": "Diamond indicator appears only when cursor hovers within 12mm of an intersection; moving away removes indicator.",
    "implementation": "findSnapTarget in auxiliaryEngine.ts with proximity threshold 14/zoom; materialization on click via CONSTRUCT_INTERSECTION.",
    "evidence": "remix2/src/ui/state/auxiliaryEngine.ts, remix2/tests/sequentialIntersection.test.ts",
    "applicability": "Diagramming tools, schematic editors, geometric reasoning stands.",
    "dependencies": ["Spatial proximity calculator", "Interactive pointer move listener"],
    "verification": "Hover over line crossing, verify candidate diamond renders; verify geometryState and DAG remain unmutated until click.",
    "limitations": "Requires spatial indexing for large graphs (N > 100 entities).",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-005",
    "name": "Multi-Plane Comparative Workspace with Lifecycle Locking",
    "category": "G2. Architectural Patterns",
    "rule": "Provide decoupled parallel workspaces with an immutable lifecycle lock on the reference standard and topological ID-remapping clones.",
    "purpose": "Allow unconstrained experimentation while preserving a pristine comparative baseline against accidental modification.",
    "observed_behavior": "Operator locks Plane 2 as FIXED; subsequent drag mutations on Plane 2 are rejected with console warnings; Plane 1 remains mutable.",
    "implementation": "ResearchPlaneControls.tsx, clonePlane1ToPlane2 in planeClone.ts, and activePlane checking in App.tsx.",
    "evidence": "remix2/src/ui/components/ResearchPlaneControls.tsx, remix2/tests/tangentAndPlaneClone.test.ts",
    "applicability": "Comparative research, laboratory testing, before/after signal analysis.",
    "dependencies": ["Isolated multi-plane state store", "Topological ID remapper"],
    "verification": "Set Plane 2 to FIXED, attempt command dispatch targeting Plane 2, assert result error is PLANE_FIXED_READ_ONLY.",
    "limitations": "Fixed to two planes in current implementation.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-006",
    "name": "Pre-Commit Dry-Run Invariant Validation",
    "category": "G2. Architectural Patterns",
    "rule": "Evaluate parameter input against invariant guards on an isolated draft state prior to committing to persistent application state.",
    "purpose": "Prevent operator numeric input from corrupting system invariants or crashing simulation solvers.",
    "observed_behavior": "Entering crossing vertex angles in modal shows inline error banner; modal remains open and main canvas is untouched.",
    "implementation": "TopologyGuard.validate(draftState) inside handleApply in NumericAnglesModal.tsx.",
    "evidence": "remix2/src/ui/dialogs/NumericAnglesModal.tsx, remix2/tests/machineAngleControlRegression.test.ts",
    "applicability": "Parametric control panels, calibration dialogs, hardware configuration benches.",
    "dependencies": ["Standalone invariant validator", "Draft mutation support"],
    "verification": "Input invalid angle sequence in modal, click Apply, assert stateVersion does not increment and error text is shown.",
    "limitations": "Requires synchronous validator execution.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-007",
    "name": "Dual-View State Passport (Internal Diagnostic vs Portable Interchange)",
    "category": "G1. Universal Interface Patterns",
    "rule": "Derive both a stand-specific diagnostic view and a vendor-neutral standardized exchange document from the same underlying state.",
    "purpose": "Satisfy local researcher diagnostic needs while enabling lossless cross-stand and AI-agent data transfer.",
    "observed_behavior": "Operator toggles between CQNS State view (local metrics) and PGS-2D view (standardized JSON with copy/download buttons).",
    "implementation": "PassportPanel.tsx with exportToPGS and inspectPGS integration from pgsAdapter.ts.",
    "evidence": "remix2/src/ui/panels/PassportPanel.tsx, remix2/tests/pgsPassportIntegration.test.ts",
    "applicability": "Cyber-physical systems, multi-agent laboratory stands, data acquisition systems.",
    "dependencies": ["Standardized serialization codec", "Shared immutable state"],
    "verification": "Mutate canvas geometry, verify both CQNS passport table and PGS-2D JSON payload reflect new coordinates simultaneously.",
    "limitations": "Current portable schema is v0.1 EXACT_STATE.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-008",
    "name": "Dockable Floating Overlay Toolbar with Dynamic Sub-Selectors",
    "category": "G1. Universal Interface Patterns",
    "rule": "Provide a floating overlay toolbar with user-selectable docking anchors and contextual sub-selector badges for multi-mode tools.",
    "purpose": "Maximize graphical viewport area while allowing fast single-click tool switching without blocking drawings.",
    "observed_behavior": "Toolbar cycles between LEFT, RIGHT, and BOTTOM; active Tangent tool reveals 1 vs 2 quantity sub-selector.",
    "implementation": "SchoolToolbar.tsx with absolute positioning, backdrop blur, and inline sub-button expansion.",
    "evidence": "remix2/src/ui/canvas/SchoolToolbar.tsx",
    "applicability": "Interactive drawing canvases, waveform analyzers, spatial simulation tools.",
    "dependencies": ["CSS absolute positioning", "Tailwind flexbox"],
    "verification": "Click position toggle, assert toolbar position class changes from left-3 to right-3 to bottom-3.",
    "limitations": "Toolbar position resets on browser reload.",
    "confidence": "High",
    "status": "CODE_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-009",
    "name": "Monotonic Observation Log with Historical Snapshot Replay",
    "category": "G1. Universal Interface Patterns",
    "rule": "Log sequential parametric steps in an append-only table and allow clicking any row to restore that historical state into the view.",
    "purpose": "Provide clear auditability of experimental sweeps with instantaneous visual time-travel verification.",
    "observed_behavior": "Each vertex drag adds a row to Research Table; clicking row #2 renders that specific geometric state on canvas.",
    "implementation": "GeometryResearchTable.tsx with onSelectRowSnapshot callback retrieving state from stateHistory buffer.",
    "evidence": "remix2/src/ui/panels/GeometryResearchTable.tsx, remix2/tests/geometryResearchTableRegression.test.ts",
    "applicability": "Laboratory test benches, parametric exploration, quality assurance logging.",
    "dependencies": ["Snapshot buffer", "State history array"],
    "verification": "Perform 3 state mutations, click row 1 in research table, assert canvas coordinates match step 1 coordinates.",
    "limitations": "Unbounded memory growth if sessions run for tens of thousands of steps without pagination.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-010",
    "name": "Epistemic Boundary Disclosure Card (Deterministic Reasoning Anchor)",
    "category": "G1. Universal Interface Patterns",
    "rule": "Expose explicit UI tags distinguishing tool-verified mathematical facts from human or AI hypotheses and interpretations.",
    "purpose": "Prevent operators and AI agents from treating unverified hypotheses as computational ground truth.",
    "observed_behavior": "Education panel renders DRA cards highlighting TOOL-VERIFIED FACT vs AGENT INTERPRETATION vs AGENT HYPOTHESIS.",
    "implementation": "EducationPanel.tsx consuming AGENT_RESEARCH_CHECKLIST and DRA_REMINDER from researchGuide.ts.",
    "evidence": "remix2/src/ui/panels/EducationPanel.tsx, remix2/src/research/researchGuide.ts",
    "applicability": "AI-assisted reasoning systems, educational problem-solving stands, clinical decision support.",
    "dependencies": ["Epistemic provenance definitions"],
    "verification": "Verify Education panel renders all 3 epistemic category badges and 12-step heuristic checklist.",
    "limitations": "Passive cognitive guidance; does not enforce constraint checking in free-form text areas.",
    "confidence": "High",
    "status": "CODE_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-011",
    "name": "Two-Way Representation Matrix & Contextual Entity Inspector",
    "category": "G1. Universal Interface Patterns",
    "rule": "Display unified multi-representation tables and expand an in-place inspector displaying exact coordinates and DAG lineage on click.",
    "purpose": "Connect disparate representations of elements and expose structural dependency lineage upon demand.",
    "observed_behavior": "Clicking an auxiliary line on canvas expands inspector showing through-point and reference segment IDs.",
    "implementation": "SummaryTablePanel.tsx with selectedId/selectedType resolution across auxiliaryState entities.",
    "evidence": "remix2/src/ui/panels/SummaryTablePanel.tsx",
    "applicability": "Relational data tools, graph inspection tools, electronic CAD schematics.",
    "dependencies": ["Shared selection state", "DAG entity registry"],
    "verification": "Select constructed segment, verify inspector shows exact length, endpoint IDs, and parent IDs.",
    "limitations": "Inspector parameters are read-only; mutations must be initiated through canvas or modal.",
    "confidence": "High",
    "status": "CODE_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-012",
    "name": "Decoupled Viewport Rotation Control",
    "category": "G1. Universal Interface Patterns",
    "rule": "Allow continuous and discrete camera rotation of the viewing frame without modifying mathematical coordinates.",
    "purpose": "Enable human visual symmetry verification from arbitrary angles while preserving coordinate integrity.",
    "observed_behavior": "Adjusting rotation slider to 45° rotates visual SVG stage; vertex numerical coordinates in table remain unchanged.",
    "implementation": "CanvasRotationBar.tsx controlling uiState.viewport.viewRotationDeg applied to SVG transform group.",
    "evidence": "remix2/src/ui/canvas/CanvasRotationBar.tsx, remix2/src/ui/canvas/GeometryCanvas.tsx",
    "applicability": "Microscopy, CAD, 2D/3D inspection benches.",
    "dependencies": ["SVG transform matrix support"],
    "verification": "Set view rotation to 90°, inspect presentation.vertices[0].cartesian, verify coordinates are identical to 0°.",
    "limitations": "Rotation is centered at canvas world origin (0, 0).",
    "confidence": "High",
    "status": "CODE_VERIFIED"
  },
  {
    "pattern_id": "EXT-PAT-013",
    "name": "Guarded SVG Screen-to-World Coordinate Inversion",
    "category": "G2. Architectural Patterns",
    "rule": "Wrap screen-to-world CTM inversions in exception guards and validate numerical finiteness to prevent zero-determinant crashes.",
    "purpose": "Ensure absolute UI resilience against singular matrix transforms during rapid pan, zoom, or window resizing.",
    "observed_behavior": "Zero-determinant CTM during rapid window resize or tab switching catches exception and falls back to safe origin.",
    "implementation": "try/catch around worldGroupRef.current.getScreenCTM().inverse() in GeometryCanvas.tsx with isFinite check.",
    "evidence": "remix2/src/ui/canvas/GeometryCanvas.tsx (lines 151-166), remix2/tests/runtimeCrashFix.test.ts",
    "applicability": "All SVG/HTML5 interactive graphical canvases.",
    "dependencies": ["SVG DOM API"],
    "verification": "Mock getScreenCTM returning zero determinant or throwing DOMException, assert pointermove event does not throw.",
    "limitations": "Falls back to {x: 0, y: 0} on failure.",
    "confidence": "High",
    "status": "TEST_VERIFIED"
  }
]
```

---

## SECTION K. Synthesis & Final Review

### 1. The Five Most Significant Patterns in this Stand
1. **`EXT-PAT-002` (Presentation Projection Model):** Complete non-mutating decoupling between the mathematical state engine and the UI rendering components.
2. **`EXT-PAT-003` (Point-First Semantic Construction with Atomic Rollback):** Staged transaction handling for geometric construction that eliminates orphan points upon cancellation.
3. **`EXT-PAT-004` (On-Demand Spatial Proximity Candidate Discovery):** Non-polluting spatial candidate detection that prevents combinatorial clutter in dense relational drawings.
4. **`EXT-PAT-005` (Multi-Plane Comparative Workspace with Lifecycle Locking):** Benchmark pattern for side-by-side comparative research with immutable reference standards.
5. **`EXT-PAT-007` (Dual-View State Passport):** Unified derivation of internal diagnostic data alongside standardized portable interchange artifacts (`.pgs.json`).

### 2. Universal vs Domain-Specific Patterns
* **Universal Patterns:** `EXT-PAT-001` (Proportional Split Workspace), `EXT-PAT-002` (Presentation Projection), `EXT-PAT-005` (Multi-Plane Lifecycle Locking), `EXT-PAT-006` (Pre-Commit Dry-Run Validation), `EXT-PAT-007` (Dual-View Passport), `EXT-PAT-009` (Monotonic Observation Log), `EXT-PAT-010` (Epistemic Boundary Disclosure), and `EXT-PAT-013` (Guarded CTM Inversion). These can be transferred verbatim to any scientific, engineering, medical, or laboratory workstation.
* **Domain-Specific Patterns:** `EXT-PAT-003` (Point-First Construction) and `EXT-PAT-004` (On-Demand Intersection Discovery) are specific to spatial CAD, vector graphics, and geometric construction graphs. `EXT-PAT-012` (Viewport Rotation) is specific to spatial visual media.

### 3. Most Valuable Architectural Solutions for Reuse
* **Strict Decoupling of Verification Authority:** The UI never computes or validates truth; it only renders projections and submits semantic commands to a headless dispatcher.
* **Topological Re-Indexing Clone Pipeline:** Cloning research planes creates deep, immutable snapshots with remapped dependency IDs, preventing memory leaks and reference aliasing.
* **Dual Passport Co-Derivation:** Both internal diagnostics and portable interchange formats are calculated from a single source of truth, ensuring external exports never drift from what the operator sees on screen.

### 4. Confirmed Patterns vs Patterns Requiring Further Verification
* **Confirmed (`TEST_VERIFIED` / `CODE_VERIFIED`):** All 13 patterns are confirmed by explicit lines of source code and backed by 27 passing automated test suites (`npm test`).
* **Requiring Further Verification:** Touch-screen ergonomic comfort on real mobile hardware, long-running memory usage of the observation log (>10,000 steps), and multi-agent live synchronization over WebSockets.

### 5. Three Key Takeaways for Designing the Next Engineering Stand
1. **Never Allow the UI to Calculate Ground Truth:** The UI must be an interaction and visualization layer over an immutable state engine. Bypassing the kernel to calculate coordinates directly in React components leads to synchronization drift and untestable logic.
2. **Distinguish Epistemic States in the Interface:** Educational and AI-assisted stands must explicitly disclose whether a displayed number is a formally verified invariant, an empirical observation, or an unverified hypothesis.
3. **Separate Discovery from Materialization:** In dynamic interactive canvases, never permanently register intersection points or auxiliary dependencies until the user explicitly commits them; use transient proximity scanning to keep the dependency graph clean.
