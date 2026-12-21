# CQNS-001 — Repository Handoff & Pause Checkpoint

**Checkpoint Date:** 2026-12-21  
**Workspace Root / Source Directory:** `/` (`remix2/src/`, `remix2/tests/`, `docs/`)  
**Checkpoint Purpose:** Freeze active development cleanly and provide an accurate, source-verified handoff for incoming AI agents without implying that designed features are already implemented.

**Epistemic Status Tags Used Throughout This Document:**
- **`IMPLEMENTED`** — Confirmed present in executable source code (`remix2/src/`).
- **`TESTED`** — Confirmed by passing automated tests actually executed at this checkpoint (or explicitly scoped prior runs).
- **`DESIGNED`** — Specified in Markdown design documents, **NOT** implemented in source code.
- **`NOT VERIFIED`** — Could not be executed or confirmed in the current environment/session.

---

## A. Project Identity

### Purpose of CQNS-001
**CQNS-001 Cyclic Quadrilateral Normalization Stand (Remix 3)** is a deterministic, headless-capable geometry kernel, research workspace, and React/SVG interactive stand built for studying quadrilateral geometry—primarily cyclic quadrilaterals ($N=4$) inscribed in a reference circumcircle $S^1$, alongside general planar `CARTESIAN` vertex configurations.

> **Directory Naming Note:** Although the project stage is referred to as **Remix 3 / CQNS-001**, all authoritative source code and tests reside under `remix2/src/` and `remix2/tests/`. `remix2/` is the active codebase, not an obsolete folder.

### Geometric Problems Addressed
- Construction and angular manipulation of inscribed $N=4$ cyclic quadrilaterals (`CYCLIC` profile) with canonical vertices $A, B, C, D$ on a reference circle (default $O(0,0), R = 160\text{ mm}$).
- Representation of arbitrary planar polygons (`CARTESIAN` profile) preserving explicit caller vertex IDs.
- Straightedge-and-compass auxiliary DAG constructions: free/constrained points, segments, diagonals, lines, parallels, perpendiculars, angle bisectors, tangents, circles/compass arcs, distances, and dynamic 2-parent line/segment intersections.
- Structural polygon validation (`TopologyGuard`) and metric projections (signed/unsigned area, circumcircle fill/gap ratios, diameter chord detection).
- Dual-plane research comparison (**Plane 1** mutable workspace vs. **Plane 2** `BUILDING` or `FIXED` lockable reference plane) and 3-slot checkpoints.
- Standalone numerical verification checks (`Stage 2.1`): opposite interior angles summing to $\pi$ (`MV-01`), Ptolemy's theorem (`MV-02`), and equality of inscribed angles subtending the same chord on the same arc (`MV-03`).
- Portable semantic state import/export via **PGS-2D Schema v0.1 (`EXACT_STATE`)** `.pgs.json` files.

### In Scope
- Immutable state management (`UniversalGeometryState`), pure geometry calculations (`GeometryCore`), and structural validation (`TopologyGuard`).
- Headless multi-plane semantic command execution (`dispatchAgentCommand`) and pure DTO snapshots (`GeometryStateSnapshot`, `AgentObservation`).
- Fail-closed plane authorization (`PlaneGuard`) and read-only structural/research projections.
- Interactive desktop React/SVG UI (`remix2/src/ui/`), RU/UA/EN localization, and `.pgs.json` gateway (`pgsGateway.ts`).
- Standalone Stage 2.1 verification functions in `remix2/src/research/mathematicalVerification.ts`.

### Intentionally Out of Scope
- **Formal symbolic theorem proving:** Stage 2.1 performs numerical coordinate checks within floating-point tolerances, not formal deductive proofs.
- **Constructive DAG replay in PGS-2D:** Schema v0.1 supports `EXACT_STATE` mode only; `CONSTRUCTIVE_STATE` history replay is not implemented.
- **Automatic 4-vertex subset selection for $N > 4$:** Stage 2.1 returns `NOT_APPLICABLE` (`AMBIGUOUS_VERTEX_SELECTION`).
- **Line×Circle / Circle×Circle UI candidate snapping:** Algebraic helpers exist in the kernel, while UI hover candidate snapping targets line/segment intersections.
- **Backend / Database / AI API runtime:** Despite template dependencies (`express`, `dotenv`, `@google/genai`) in `package.json`, there is no server entrypoint (`server.ts`) and zero Gemini API runtime calls inside `remix2/src/`.
- **Stage 2.2 Agent Mathematical Verification Integration:** Designed (`DESIGNED`), explicitly paused and **not implemented**.

---

## B. Architecture Overview

### Directory & Module Map (`IMPLEMENTED`)

| Path | Role | Key Files |
| :--- | :--- | :--- |
| `remix2/src/types/` | Core domain & snapshot TypeScript contracts | `geometry.ts` (`DomainProfile`, `CyclicInput`, `CartesianInput`), `snapshot.ts` (`GeometryStateSnapshot`) |
| `remix2/src/kernel/state/` | Immutable canonical geometry state & commit guards | `geometryState.ts` (`UniversalGeometryState`), `validatedCommit.ts` (`validatedCommit`, `validatedReplace`) |
| `remix2/src/kernel/dag/` | Pure geometric computations & tolerances | `geometryCore.ts` (`GeometryCore`) |
| `remix2/src/kernel/topology/` | Structural polygon & cyclic order validator | `topologyGuard.ts` (`TopologyGuard`, `TopologyReport`, `StructuralStatus`) |
| `remix2/src/kernel/` | Normalization & PGS-2D exchange adapter | `arcChordNormalizer.ts`, `pgsAdapter.ts`, `pgs/` (`pgsGateway.ts`, `pgsValidator.ts`, `pgsJsonCodec.ts`, `pgsTypes.ts`) |
| `remix2/src/research/` | Headless agent interface, guards, projections & math checks | `index.ts`, `agentInterface.ts`, `planeGuard.ts`, `planeClone.ts`, `checkpointBuffer.ts`, `snapshotDiff.ts`, `structuralPassport.ts`, `researchGuide.ts`, `mathematicalVerification.ts` |
| `remix2/src/ui/types/` | Semantic command union, auxiliary DAG & dual-plane types | `semanticCommands.ts` (23 `SemanticCommandType`), `researchSession.ts` (`ResearchSession`, `PlaneSession`), `auxiliaryTypes.ts`, `uiTypes.ts` |
| `remix2/src/ui/state/` | Semantic command dispatcher, auxiliary DAG engine & initial state | `commandDispatcher.ts` (`dispatchSemanticCommand`), `auxiliaryEngine.ts`, `defaultState.ts` |
| `remix2/src/ui/` | React/SVG UI shell, canvas, panels, dialogs & RU/UA/EN i18n | `App.tsx`, `canvas/`, `components/`, `panels/`, `dialogs/`, `layout/`, `projection/`, `i18n/translations.ts` |
| `remix2/tests/` | Automated TypeScript verification suites (`tsx`) | 34 `*.test.ts` files (29 in `test:r2`, 1 standalone Stage 2.1 suite, 4 pre-existing unlinked suites) |
| `/` & `docs/` | Architecture, audit, design docs & `.pgs.json` fixtures | `README.md`, `REPOSITORY_HANDOFF.md`, `MATHEMATICAL_VERIFICATION_DESIGN.md`, `STAGE_2_2_*.md`, `TEST_01..03*.pgs.json`, `docs/*.md` |

### Component Data Flow (`IMPLEMENTED`)

```text
  [External Caller / AI Agent (in-process TS)]        [Browser User via React/SVG UI]
                      │                                              │
                      ▼                                              ▼
        remix2/src/research/agentInterface.ts          remix2/src/ui/App.tsx
     (getResearchSessionObservation, dispatchAgentCommand)           │
                      │                                              │
                      ├────► PlaneGuard (planeGuard.ts) ◄────────────┤
                      │      authorizePlaneCommand / Operation       │
                      ▼                                              ▼
        normalizeCyclicVertexAliases (CYCLIC only)     commandDispatcher.ts
                      │                                (dispatchSemanticCommand)
                      └──────────────────┬───────────────────────────┘
                                         ▼
              GeometryCore + AuxiliaryEngine + CheckpointBuffer
                                         │
                                         ▼
            UniversalGeometryState (immutable, stateVersion++) + AuxiliaryState
               │                  │                  │                   │
               ▼                  ▼                  ▼                   ▼
        TopologyGuard    createGeometryState-   pgsGateway.ts     mathematicalVerification.ts
       (structural only)     Snapshot()        (.pgs.json I/O)    (Stage 2.1: direct TS call ONLY;
                             │        │                            NOT wired to agentInterface yet)
                             ▼        ▼
                   snapshotDiff   structuralPassport
```

### External Agent Entry Points & Interaction Modes (`IMPLEMENTED`)
There is **no** running HTTP, WebSocket, CLI, or MCP server in this repository. External agents interact with the stand in one of three ways:
1. **In-Process Headless TypeScript / Node.js API** (`remix2/src/research/index.ts`, executed via `tsx` or TypeScript compilation):
   - Session observation: `getResearchSessionObservation(session, sessionId?)`, `createPlaneObservation(planeId, planeSession, lifecycle)` (`agentInterface.ts`)
   - Command execution: `dispatchAgentCommand(session, agentCommand)` (`agentInterface.ts`)
   - Dual-plane cloning: `clonePlane1ToPlane2(session)` (`planeClone.ts`)
   - Pure snapshots & diffs: `createGeometryStateSnapshot(geoState, auxState)` (`research/index.ts`), `diffGeometrySnapshots(snapA, snapB)` (`snapshotDiff.ts`), `projectStructuralPassport(snapshot, eps?)` (`structuralPassport.ts`)
   - Parameter sweeps (CYCLIC): `runParametricExploration(config)`, `mapSnapshotsToResearchRows(snapshots, steps)` (`research/index.ts`)
   - Stage 2.1 standalone math verification: `verificationInputFromState`, `verificationInputFromSnapshot`, `verifyOppositeAngles`, `verifyPtolemy`, `verifyInscribedAngles` (`mathematicalVerification.ts`, re-exported from `research/index.ts`)
   - PGS-2D Exact State exchange: `exportToPGS`, `importFromPGS`, `inspectPGS`, `exportToPGSJson`, `validatePGSPassport`, `encodePGSJson`, `decodePGSJson` (`kernel/pgsAdapter.ts`)
2. **Interactive Browser UI:** Vite SPA (`npm run dev` / `npm run dev:r2` on port `3000`, mounted from `remix2/src/index.ts`).
3. **Portable File Exchange:** `.pgs.json` files conforming to PGS-2D Schema `0.1` (`EXACT_STATE`).

---

## C. Agent Capabilities

### Capability Matrix

| Capability | Status | Entry Point (Verified in Source) | Limitations / Conditions |
| :--- | :--- | :--- | :--- |
| **Session & plane state observation** | `IMPLEMENTED`, `TESTED` | `getResearchSessionObservation`, `createPlaneObservation` (`agentInterface.ts`) | Requires live in-memory `ResearchSession`; returns `GeometryStateSnapshot` + `TopologyReport` (`verificationStatus` is structural only). |
| **Snapshot projection & diffing** | `IMPLEMENTED`, `TESTED` | `createGeometryStateSnapshot` (`research/index.ts`), `diffGeometrySnapshots` (`snapshotDiff.ts`), `projectStructuralPassport` (`structuralPassport.ts`) | Pure DTO comparison only; `CARTESIAN` omits `referenceCircle` and marks circle metrics `NOT_APPLICABLE`. |
| **Headless semantic command dispatch (23 commands)** | `IMPLEMENTED`, `TESTED` | `dispatchAgentCommand(session, agentCommand)` (`agentInterface.ts`) | In-process TS API only; enforces `PlaneGuard` + optional `expectedStateVersion`; returns `{ updatedSession, result }` without mutating input objects. |
| **Multi-plane isolation & P1 → P2 clone** | `IMPLEMENTED`, `TESTED` | `clonePlane1ToPlane2(session)` (`planeClone.ts`), `authorizePlaneOperation` (`planeGuard.ts`) | Rejects clone when `plane2Lifecycle === 'FIXED'` (`PLANE_FIXED_READ_ONLY`) or Plane 1 topology is `DEGENERATE`. |
| **3-slot operational checkpoints** | `IMPLEMENTED`, `TESTED` | `SAVE_CHECKPOINT`, `RESTORE_CHECKPOINT`, `CLEAR_CHECKPOINT`, `GET_CHECKPOINT_INFO` via `dispatchAgentCommand` / `CheckpointBuffer` | Maximum 3 slots (`1 \| 2 \| 3`); stored in process memory (`CheckpointBuffer`), not persisted to disk/DB. |
| **Parametric angle sweeps** | `IMPLEMENTED`, `TESTED` | `runParametricExploration(config)`, `mapSnapshotsToResearchRows` (`research/index.ts`) | Supports `CYCLIC` profile only (`CARTESIAN` throws); requires explicit `PlaneGuardTarget`; capped by `maxIterations` (default `1000`). |
| **Structural topology validation** | `IMPLEMENTED`, `TESTED` | `TopologyGuard.validate(state, config?)` (`topologyGuard.ts`) | Structural check only (degenerate, duplicate/coincident, order, self-intersection, circle validity); never proves mathematical theorems. |
| **PGS-2D Exact State import/export** | `IMPLEMENTED`, `TESTED` | `exportToPGS`, `importFromPGS`, `validatePGSPassport`, `encodePGSJson`, `decodePGSJson` (`pgsAdapter.ts`) | Schema `0.1`, `EXACT_STATE` transfer mode only; `CONSTRUCTIVE_STATE` DAG replay is not implemented. |
| **Stage 2.1 numerical theorem checks (`MV-01`, `MV-02`, `MV-03`)** | `IMPLEMENTED`, `TESTED` | Direct TS calls: `verificationInputFromState`, `verificationInputFromSnapshot`, `verifyOppositeAngles`, `verifyPtolemy`, `verifyInscribedAngles` (`mathematicalVerification.ts`) | Numerical tolerance checks (`isFormalProof` is not part of Stage 2.1 output; `evidenceKind: 'NUMERIC_CHECK'`). **Not** exposed through `dispatchAgentCommand` or `verifyPlaneMathematics`. Duplicate `CARTESIAN` IDs are not deduplicated by `.find()` in Stage 2.1 directly. |
| **Stage 2.2 integrated agent verifier (`verifyPlaneMathematics`)** | `DESIGNED` (Paused) | None in source (`verifyPlaneMathematics` does **not** exist in `agentInterface.ts`) | Design only (`STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` Rev 2.1a). Not implemented, not tested, temporarily paused. |
| **Server API / HTTP / MCP / Gemini AI runtime** | Not present | None (`server.ts` absent; zero `@google/genai` or `GEMINI_API_KEY` usage in `remix2/src/`) | Cannot call stand remotely over HTTP/MCP; external agent must execute in Node/TypeScript (`tsx`) or via browser UI. |

### Exact Command Inventory (`IMPLEMENTED` — `remix2/src/ui/types/semanticCommands.ts` & `planeGuard.ts`)
There are **exactly 23** `SemanticCommandType` values, classified by `COMMAND_OPERATION_CATEGORY` (enforced exhaustively by TypeScript and `planeGuardAndQueryDistance.test.ts`):
- **Read-Only (`READ_ONLY`, 4 commands — permitted on `PLANE_1/BUILDING`, `PLANE_2/BUILDING`, `PLANE_2/FIXED`):**
  - `GET_ACTIVE_SNAPSHOT`, `GET_ENTITY_MEASUREMENT`, `GET_CHECKPOINT_INFO`, `QUERY_DISTANCE`
- **Geometry & Construction Mutation (`AUXILIARY_MUTATION`, 14 commands — blocked on `PLANE_2/FIXED`):**
  - `SELECT`, `MEASURE_DISTANCE`, `CONSTRUCT_POINT`, `CONSTRUCT_SEGMENT`, `CONSTRUCT_COMPASS`, `CONSTRUCT_LINE`, `CONSTRUCT_CIRCLE`, `CONSTRUCT_PARALLEL`, `CONSTRUCT_PERPENDICULAR`, `CONSTRUCT_ANGLE_BISECTOR`, `CONSTRUCT_DIAGONAL`, `CONSTRUCT_TANGENT`, `CONSTRUCT_INTERSECTION`, `ERASE_ENTITY`
- **Canonical Geometry Mutation (`CANONICAL_GEOMETRY_MUTATION`, 3 commands — blocked on `PLANE_2/FIXED`):**
  - `SET_CANONICAL_VERTEX_ANGLE`, `SHIFT_CANONICAL_VERTEX_ANGLE`, `RESTORE_CHECKPOINT`
- **Checkpoint Mutation (`CHECKPOINT_MUTATION`, 2 commands — blocked on `PLANE_2/FIXED`):**
  - `SAVE_CHECKPOINT`, `CLEAR_CHECKPOINT`

### Guard Constraints & Profile Rules (`IMPLEMENTED`)
- **PlaneGuard (`remix2/src/research/planeGuard.ts`):**
  - `PLANE_1` is always `BUILDING`; `PLANE_1 / FIXED` is rejected with `INVALID_LIFECYCLE`.
  - `PLANE_2 / FIXED` allows **only** `READ_ONLY`; any `AUXILIARY_MUTATION`, `CANONICAL_GEOMETRY_MUTATION`, or `CHECKPOINT_MUTATION` fails closed with `PLANE_FIXED_READ_ONLY`.
  - Invalid/missing plane ID -> `INVALID_PLANE`; unknown command -> `UNKNOWN_COMMAND`; unknown category -> `UNKNOWN_CATEGORY`.
  - `resolveRulerCommandType(target)` deterministically selects `QUERY_DISTANCE` on `PLANE_2 / FIXED` and `MEASURE_DISTANCE` on `BUILDING` planes.
- **TopologyGuard (`remix2/src/kernel/topology/topologyGuard.ts`):**
  - Evaluates structural validity (`VALID`, `DEGENERATE`, `DUPLICATE_VERTEX`, `ORDER_INVALID`, `SELF_INTERSECTION`, `INVALID_REFERENCE_CIRCLE`, `INVALID_ANGLE_SEQUENCE`).
  - Does **not** verify mathematical theorems or concyclicity beyond declared circle structural consistency (`CYCLIC`) and boundary/coincidence checks (`CARTESIAN`).
  - Note: on `CARTESIAN`, `UniversalGeometryState.createCartesian` does not pre-reject duplicate `v.id`s, and `TopologyGuard.validate` records duplicate IDs in `issues[]` without returning early unless vertices are also spatially coincident.
- **Domain Profiles (`CYCLIC` vs. `CARTESIAN`):**
  - **`CYCLIC`:** Canonical vertices project as `A, B, C, D` (up to `F`), with a positive finite `referenceCircle`. Inside `dispatchAgentCommand`, legacy vertex IDs `P0..P3` are mapped to `A..D` via `normalizeCyclicVertexAliases`, guarded against collisions with literal auxiliary points named `P0..P3`.
  - **`CARTESIAN`:** Preserves caller-supplied `v.id` values untouched, omits `referenceCircle`, reports `circleMetricsStatus: 'NOT_APPLICABLE'` in snapshots, and **never** applies `P0..P3` alias normalization.
- **Internal Helpers (NOT External Agent Entry Points):**
  - `normalizeCyclicVertexAliases`, `mapCyclicVertexAlias`, and `buildExecutionContext` in `agentInterface.ts` are non-exported internal helpers. Calling `dispatchSemanticCommand` directly from `commandDispatcher.ts` bypasses `ResearchSession` concurrency checking and `AgentObservation` wrapping and is intended for UI/internal callers.

---

## D. Verification Status

### Existing Test Suites on Disk (`remix2/tests/` — 34 `*.test.ts` files total)

1. **Included in `package.json` `scripts["test:r2"]` (29 suites):**
   - `foundation.test.ts`
   - `geometryState.test.ts`
   - `domainProfiles.test.ts`
   - `topologyGuard.test.ts`
   - `validatedCommit.test.ts`
   - `planeGuardAndQueryDistance.test.ts`
   - `arcChordNormalizer.test.ts`
   - `uiShell.test.ts`
   - `toolsAndAuxiliary.test.ts`
   - `commandDispatcher.test.ts`
   - `normalizationStep1.test.ts`
   - `machineAngleControlRegression.test.ts`
   - `geometryStateSnapshotRegression.test.ts`
   - `areaMeasurementRegression.test.ts`
   - `geometryResearchRowMapperRegression.test.ts`
   - `geometryResearchTableRegression.test.ts`
   - `checkpointBufferRegression.test.ts`
   - `agentObservationUtilities.test.ts`
   - `researchPlaneControls.test.ts`
   - `agentInterface.test.ts`
   - `structuralPassport.test.ts`
   - `researchGuide.test.ts`
   - `runtimeCrashFix.test.ts`
   - `segmentCommitRegression.test.ts`
   - `tangentAndPlaneClone.test.ts`
   - `sequentialIntersection.test.ts`
   - `pgsGateway.test.ts` (reads `.ts` files via `node:fs`; does not write)
   - `pgsPassportIntegration.test.ts` *(writes `cqns-001-pgs-passport.pgs.json` in workspace root)*
   - `e2ePgsExperiment.test.ts` *(writes `TEST_01..03*.pgs.json` and transient `TEST_04_CORRUPTED_PASSPORT.pgs.json` in workspace root)*

2. **Present on Disk in `remix2/tests/`, Excluded from `package.json` `test:r2` (5 files):**
   - `mathematicalVerification.test.ts` — **Stage 2.1 suite** (31 tests: `GT-01..GT-28` + `Extra A..C`; `TESTED` via direct `npx tsx`).
   - `agentParametricControl.test.ts` — pre-existing unlinked suite (`NOT VERIFIED` at this checkpoint).
   - `notebookLmReplay.test.ts` — pre-existing unlinked suite (`NOT VERIFIED` at this checkpoint).
   - `parametricExplorationRegression.test.ts` — pre-existing unlinked suite (`NOT VERIFIED` at this checkpoint).
   - `twoPlaneScenario.test.ts` — pre-existing unlinked suite (`NOT VERIFIED` at this checkpoint).

*(Note: `README.md` historically referenced "27 regression suites" from before `validatedCommit.test.ts` and `planeGuardAndQueryDistance.test.ts` were added to `package.json`; `test:r2` currently lists **29** suites.)*

### Verification Commands
```bash
npm run lint                                        # tsc -p remix2/tsconfig.json --noEmit
npm test                                            # runs npm run test:r2 (29 suites; 2 write root .pgs.json files)
npx tsx remix2/tests/mathematicalVerification.test.ts  # runs Stage 2.1 suite (31 tests)
npx tsx remix2/tests/<suite>.test.ts                # run any single in-memory suite
npm run build:r2                                    # vite build --config remix2/vite.config.ts -> dist/remix2/
npm run dev:r2                                      # vite dev server on port 3000
```

### Latest Confirmed Results (2026-12-21 Checkpoint Inspection)
- **TypeScript Strict Check (`npm run lint`):** `PASSED` (`tsc -p remix2/tsconfig.json --noEmit`, exit code `0`).
- **Automated In-Memory / Read-Only Test Run (`28` suites via `npx tsx`):** `PASS=28 FAIL=0 TOTAL=28` (the 27 non-writing suites from `test:r2` plus `mathematicalVerification.test.ts`).
- **Unverified / Not Executed in This Read-Only Checkpoint (`NOT VERIFIED`):**
  - `pgsPassportIntegration.test.ts` and `e2ePgsExperiment.test.ts` (skipped intentionally at this handoff checkpoint because both invoke `fs.writeFileSync` against root `.pgs.json` files; both were reported passing in prior historical docs, not re-run in this session).
  - The 4 pre-existing suites excluded from `test:r2` (`agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`).
  - Live desktop browser interaction and mobile/touch ergonomics (not runnable in a headless shell session).
  - Stage 2.2 (`verifyPlaneMathematics`, `agentMathematicalVerification.test.ts` does not exist yet).

---

## E. Environment Compatibility

| Dependency / Factor | Confirmed Requirement / State |
| :--- | :--- |
| **Node.js & npm** | Container verified with **Node.js `v22.24.0`** and **npm `10.9.9`**. `package.json` uses `"type": "module"`. |
| **TypeScript & Runner** | **TypeScript `7.1.2`** (`"typescript": "^7.0.2"`) and **`tsx` `^4.21.0`** (`@types/node` `^22.14.0`). Tests execute directly via `tsx`. |
| **Frontend / Browser** | **React `^19.0.1`**, **Vite `^8.3.0`**, **Tailwind CSS `^4.3.3`**, `lucide-react`, `motion`. Browser required only for interactive UI (`npm run dev:r2` on port `3000`), not for headless kernel/research execution. Browser `localStorage` is accessed optionally inside `try/catch` (`translations.ts`). |
| **Environment Variables** | `.env.example` lists `GEMINI_API_KEY` and `APP_URL`, and `metadata.json` lists `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, **but** `remix2/src/` makes zero `GEMINI_API_KEY`, `@google/genai`, or server API calls. **No API keys or secrets are needed** to typecheck, test, build, or run the stand. |
| **Git Availability** | Works **without Git**. In this container, `.git` is absent (`NO_GIT`); git history, diff, commit, and push are unavailable. |
| **AI Studio / Restricted Shell** | Core geometry, snapshots, Stage 2.1 math checks, and 28/34 test suites run completely offline and in-memory. Running `npm test` (`test:r2`) requires writable workspace root because `pgsPassportIntegration.test.ts` and `e2ePgsExperiment.test.ts` overwrite `.pgs.json` files. Without terminal access, an agent cannot execute `tsc` or `tsx` and can only read source files. |

---

## F. Agent Onboarding (Step-by-Step)

1. **Read First:**
   - Read this file (`REPOSITORY_HANDOFF.md`), `README.md`, and `package.json` (`scripts`).
   - Treat `STAGE_2_2_*.md` and other `*_DESIGN.md` / `PHASE_*.md` files as design history/proposals—**not** proof of implemented code.
2. **Check Available Tools:**
   - Determine whether you have file inspection only, or also a Node/bash terminal and browser preview.
   - Check whether `.git` exists (`test -d .git`) before assuming version control works.
3. **Verify the Environment:**
   - Run `node -v && npm -v` and inspect `node_modules/` presence (if missing, `npm install` is needed).
   - Confirm TypeScript compiles cleanly: `npm run lint`.
4. **Run the Project (Interactive UI, if browser needed):**
   - Start Vite on port `3000` with `npm run dev:r2` (or compile bundle with `npm run build:r2`).
5. **Run Available Tests Safely:**
   - For read-only verification without modifying root `.pgs.json` files, run individual suites via `npx tsx remix2/tests/<file>.test.ts` (including `mathematicalVerification.test.ts`).
   - Run `npm test` only when root `.pgs.json` fixture writes (`pgsPassportIntegration.test.ts`, `e2ePgsExperiment.test.ts`) are acceptable.
6. **Use Geometric Operations Safely:**
   - For headless multi-plane workflows, call `getResearchSessionObservation` first to obtain current `stateVersion` and `verificationStatus` (structural only), then pass `expectedStateVersion` into `dispatchAgentCommand`.
   - Never mutate `Plane 2` while `plane2Lifecycle === 'FIXED'` (`PlaneGuard` will reject mutations).
   - Treat `CYCLIC` aliases (`P0..P3 -> A..D`) strictly for `CYCLIC` planes; never alias `CARTESIAN` IDs.
   - For Stage 2.1 checks (`verifyOppositeAngles`, `verifyPtolemy`, `verifyInscribedAngles`), verify canonical vertex ID uniqueness if working with arbitrary `CARTESIAN` inputs before interpreting results, and treat `PASS` strictly as numerical tolerance agreement (`NUMERIC_CHECK`), not formal proof.
7. **Recognize Unavailable Operations:**
   - If you look for `verifyPlaneMathematics` in `remix2/src/research/agentInterface.ts` and it is absent, Stage 2.2 has **not** been implemented yet—do not synthesize calls to it.
   - If there is no terminal/FS, report static-only inspection honestly instead of guessing test outcomes.
8. **Report Results Accurately:**
   - Always separate `IMPLEMENTED`, `TESTED` (naming the exact commands executed), `DESIGNED`, and `NOT VERIFIED`. Never report unrun suites or `npm test` as passed unless actually executed cleanly.

---

## G. Known Limitations

- **Stage 2.1 not integrated into `agentInterface`:** `MV-01`, `MV-02`, `MV-03` exist only as direct headless functions in `remix2/src/research/mathematicalVerification.ts`; `dispatchAgentCommand` has no math-verification command, and `verifyPlaneMathematics` is `DESIGNED` only.
- **Numerical checks, not formal proofs:** Stage 2.1 outputs `evidenceKind: 'NUMERIC_CHECK'` and scale-aware tolerance residuals; extreme coordinate offsets (e.g., `1e12`) honestly yield `INCONCLUSIVE` (`ILL_CONDITIONED_NUMERICS`).
- **Stage 2.1 duplicate `CARTESIAN` ID assumption:** `UniversalGeometryState.createCartesian` does not block duplicate `v.id`, and Stage 2.1's `resolveVertexById` uses `.find()`; callers using Stage 2.1 directly must supply unique canonical IDs.
- **Incomplete `test:r2` coverage:** `package.json` `test:r2` lists 29 of 34 `*.test.ts` files (`mathematicalVerification.test.ts` and 4 older suites are excluded).
- **Root-directory side effects in 2 tests:** `pgsPassportIntegration.test.ts` and `e2ePgsExperiment.test.ts` write `.pgs.json` files directly to the repository root.
- **PGS-2D Exact State only:** `CONSTRUCTIVE_STATE` DAG replay is unimplemented in Schema v0.1 (`EXACT_STATE` only).
- **Geometric UI gaps:** Line×Circle and Circle×Circle UI candidate snapping is not implemented; touch/mobile dragging is `NOT TESTED`.
- **No backend / RPC / Git in container:** No server process or database exists, unused template packages (`@google/genai`, `express`, `dotenv`) sit idle in `package.json`, and `.git` is absent in this environment.

---

## H. Project Status & Deferred Development

### Current State Summary
- **Implemented (`IMPLEMENTED`):**
  - Core `CYCLIC` and `CARTESIAN` geometry kernel (`UniversalGeometryState`, `GeometryCore`, `TopologyGuard`, `validatedCommit`, `ArcChordNormalizer`).
  - Dual-plane `ResearchSession` (`PLANE_1` / `PLANE_2`), `PlaneGuard` (23-command classification + `READ_ONLY` checks), `clonePlane1ToPlane2`, `CheckpointBuffer`, `GeometryStateSnapshot`, `diffGeometrySnapshots`, `projectStructuralPassport`, `runParametricExploration`.
  - PGS-2D `EXACT_STATE` codec, validator, and gateway.
  - React/SVG UI workspace with RU/UA/EN localization and Passport dual-view panel.
  - Standalone Stage 2.1 mathematical verification module (`MV-01`, `MV-02`, `MV-03` + adapters `verificationInputFromState` / `verificationInputFromSnapshot`).
- **Tested (`TESTED`):**
  - Strict TypeScript check (`npm run lint`) passed on 2026-12-21.
  - 28 in-memory/read-only test suites (27 from `test:r2` + `mathematicalVerification.test.ts`) passed via `npx tsx` on 2026-12-21.
- **Designed Only (`DESIGNED`):**
  - Stage 2.2 Agent Mathematical Verification Integration (`verifyPlaneMathematics` in `agentInterface.ts` + `IT-01..IT-21`).
- **Paused & Excluded (`NOT VERIFIED` at this checkpoint):**
  - Two file-writing `test:r2` PGS suites, 4 unlinked `remix2/tests/*.test.ts` files, interactive browser/mobile runs, and all Stage 2.2 code.

### Deferred Development

- **Stage 2.2 design Revision 2.1a is prepared** (`STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md`, `STAGE_2_2_DESIGN_REVISION_SUMMARY.md`, `STAGE_2_2_DESIGN_REVISION_2_1A_CHANGE_REPORT.md`).
- **Architectural approach Option B is proposed:** adding a dedicated read-only `verifyPlaneMathematics(session, request)` entry point in `remix2/src/research/agentInterface.ts` rather than adding a 24th `SemanticCommandType`.
- **Implementation of `verifyPlaneMathematics` MUST NOT be treated as completed without inspecting `remix2/src/research/agentInterface.ts` directly** — as of this checkpoint, it does **not** exist in source code or tests.
- **Stage 2.2 development is temporarily paused** at this checkpoint.
- **Resumption is permitted only by an explicit decision from the user.**
