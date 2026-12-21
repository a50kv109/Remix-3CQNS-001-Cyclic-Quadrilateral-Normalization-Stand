# CQNS-001 — STAGE 2.2: Agent Mathematical Verification Integration Design

**Document:** `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md`  
**Mode:** `STRICT READ-ONLY DESIGN` (zero source, test, or `package.json` edits)  
**Target Dependency:** Stage 2.1 (`remix2/src/research/mathematicalVerification.ts` — treated as frozen, accepted checkpoint)  
**Environment Limitation:** `.git` directory is absent in this container (`[VERIFIED IN REPO]`), so GitHub commit hash `879e448065dd7ccd7fb137fcf4ddd7b12f54e60f` could not be verified via `git`; all code claims below were verified directly against the current workspace files.

**Epistemic labels used in this report:**
- `[VERIFIED IN REPO]` — directly confirmed in the current workspace files during this investigation.
- `[RECOMMENDATION]` — proposed Stage 2.2 design decision.
- `[ASSUMPTION / CONFIRM]` — assumption or policy choice requiring explicit user confirmation before implementation.

---

## 1. Executive Summary

- **`[RECOMMENDATION]` Expose `MV-01`, `MV-02`, and `MV-03` through a dedicated, strictly read-only agent verification entry point (`verifyPlaneMathematics(session, request)`) in `remix2/src/research/agentInterface.ts`** — automatically re-exported through `remix2/src/research/index.ts` — rather than adding a new `SemanticCommandType` inside `CommandDispatcher`.
- **Why this is the smallest, safest architecture:**
  - Keeps `SemanticCommandType` at **23** commands (`[VERIFIED IN REPO]`: `planeGuardAndQueryDistance.test.ts:134-135` asserts `allTypes.length === 23` and `allSampleCommands.length === 23`).
  - Avoids coupling the headless research verifier (`remix2/src/research/mathematicalVerification.ts`) into UI-owned layers (`remix2/src/ui/types/semanticCommands.ts`, `remix2/src/ui/state/commandDispatcher.ts`).
  - Reuses the existing `authorizePlaneOperation(target, 'READ_ONLY')` API (`planeGuard.ts:187`), whose own contract explicitly covers non-command operations (`planeGuard.ts:185`).
  - Uses Stage 2.1's existing `verificationInputFromState(geoState, auxState)` adapter and calls `verifyOppositeAngles`, `verifyPtolemy`, and `verifyInscribedAngles` unchanged — **zero duplication** of mathematical algorithms.
  - Preserves a dedicated `AgentVerificationResult` that never collapses `PASS | FAIL | NOT_APPLICABLE | INCONCLUSIVE` into `AgentExecutionResult.success: boolean` and never conflates structural `TopologyGuard` status (`PlaneObservation.verificationStatus`) with mathematical verification results.
  - Makes mutation structurally impossible in the return type (does **not** return `updatedSession`, `updatedGeometryState`, or `updatedAuxiliaryState`).
- **Pre-existing non-blocking gap documented (`[VERIFIED IN REPO]`):** root `package.json:16` `scripts["test:r2"]` lists **29** tests, while **34** `*.test.ts` files exist on disk in `remix2/tests/`. `mathematicalVerification.test.ts` is missing from `test:r2` (along with 4 pre-existing orphaned tests). Section 8.2 documents the smallest isolated fix (`package.json` NOT modified in this task).

---

## 2. Actual Current Architecture and Verified Integration Points

### 2.1 Verified Repository Inventory

| Component | Path & Lines | Key Verified Facts | Label |
| :--- | :--- | :--- | :--- |
| Stage 2.1 verifier | `remix2/src/research/mathematicalVerification.ts:22-1597` | Exports `verifyOppositeAngles` (line `701`), `verifyPtolemy` (line `1009`), `verifyInscribedAngles` (line `1249`), `verificationInputFromState` (line `191`), `verificationInputFromSnapshot` (line `242`), and all result/applicability types (`MathematicalCheckId`, `MathematicalCheckStatus`, `MathematicalApplicabilityPolicy`, `MathematicalEvaluationKind`, `ObservedConcyclicity`, `ApplicabilityReasonCode`, `MathematicalApplicability`, `VerificationToleranceInfo`, `VerificationCheckResult`). | `[VERIFIED IN REPO]` |
| Research barrel | `remix2/src/research/index.ts:24-30` | Already re-exports `checkpointBuffer`, `snapshotDiff`, `agentInterface`, `planeGuard`, `structuralPassport`, `researchGuide`, and `mathematicalVerification` (line `30`). | `[VERIFIED IN REPO]` |
| Agent interface | `remix2/src/research/agentInterface.ts:27-511` | Defines `PlaneAddress`, `AgentCommand`, `StructuralVerificationStatus`, `PlaneObservation` (lines `51-68`; note line `59`: `NOT a result of mathematical theorem verification (Stage 2)`), `AgentObservation`, `AgentErrorCode`, `CommandMeasurementObservation`, `AgentExecutionResult` (lines `91-104`), `createPlaneObservation` (line `147`), `getResearchSessionObservation` (line `183`), `mapCyclicVertexAlias` / `normalizeCyclicVertexAliases` (lines `206-296`), `buildExecutionContext` (line `301`), `dispatchAgentCommand` (line `367`). | `[VERIFIED IN REPO]` |
| Plane Guard | `remix2/src/research/planeGuard.ts:18-299` | Exhaustive `COMMAND_OPERATION_CATEGORY` (23 entries, lines `58-90`). Runtime fail-closed `authorizePlaneOperation(target, category)` (line `187`, comment line `185`: *"Safe for both semantic commands and non-command operations"*). Rejects `PLANE_1 / FIXED` (`INVALID_LIFECYCLE`), missing/invalid targets (`INVALID_PLANE` / `INVALID_LIFECYCLE`), and any non-`READ_ONLY` op on `PLANE_2 / FIXED` (`PLANE_FIXED_READ_ONLY`). Allows `READ_ONLY` on both `BUILDING` and `FIXED` planes. | `[VERIFIED IN REPO]` |
| Semantic commands | `remix2/src/ui/types/semanticCommands.ts:14-221` | `SemanticCommandType` union has **23** members (4 `READ_ONLY`: `GET_ACTIVE_SNAPSHOT`, `GET_ENTITY_MEASUREMENT`, `GET_CHECKPOINT_INFO`, `QUERY_DISTANCE`; 14 `AUXILIARY_MUTATION`; 3 `CANONICAL_GEOMETRY_MUTATION`; 2 `CHECKPOINT_MUTATION`). Exhaustive check enforced by `planeGuardAndQueryDistance.test.ts:133-140`. | `[VERIFIED IN REPO]` |
| Command dispatcher | `remix2/src/ui/state/commandDispatcher.ts:58-127, 270-376, 1826-1875` | `CommandExecutionContext` (lines `58-82`) has optional `circumcircle?` and mandatory `plane: PlaneGuardTarget`. Validates context object before dereferencing (line `331`), runs `authorizePlaneCommand` (line `348`), validates shape via `validateExecutionContextShape` (lines `270-311`), and requires `circumcircle` for `CYCLIC` (lines `298-303`). Read-only cases (`GET_ACTIVE_SNAPSHOT`, `GET_ENTITY_MEASUREMENT`, `QUERY_DISTANCE`) preserve `updatedAuxiliaryState === currentAux` and `updatedGeometryState === ctx.geometryState`. | `[VERIFIED IN REPO]` |
| Session container | `remix2/src/ui/types/researchSession.ts:9-23` | `ResearchSession = { plane1, plane2, activePlane, plane2Lifecycle }`; `PlaneSession = { geoState, auxState }`. `plane1` lifecycle is implicitly `'BUILDING'` (see `agentInterface.ts:189, 412`). | `[VERIFIED IN REPO]` |
| Snapshot diff | `remix2/src/research/snapshotDiff.ts:74-211` | `diffGeometrySnapshots(snapA, snapB)` is a pure DTO diff utility (parameters, area, constructions) with *"Zero geometry calculations, zero formula duplication, zero theorem proving"* (line `8`). **Not** an integration point for executing math verification, though useful in tests to confirm snapshots before/after verification have zero changes. | `[VERIFIED IN REPO]` |
| Canonical state | `remix2/src/kernel/state/geometryState.ts:22-391` | `UniversalGeometryState` is deeply frozen (`Object.freeze`). `getDerivedCartesianVertices()` (lines `367-389`) returns `v.id` as-is for `CARTESIAN`, and synthetic `P0, P1, ...` for `CYCLIC`. | `[VERIFIED IN REPO]` |
| `TopologyGuard` | `remix2/src/kernel/topology/topologyGuard.ts:61-170` | Independent structural validator. For `CARTESIAN`, detects duplicate vertex IDs by pushing to `issues[]` (lines `94-102`) — note it does **not** return early solely on duplicate IDs if geometry is otherwise valid. | `[VERIFIED IN REPO]` |
| Test script | `package.json:16` | `test:r2` lists **29** test files; **34** `*.test.ts` files exist in `remix2/tests/`. Missing from `test:r2`: `mathematicalVerification.test.ts` (Stage 2.1), plus 4 pre-existing orphaned files (`agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`). | `[VERIFIED IN REPO]` |

### 2.2 Important Subtle Gap Discovered in Stage 2.1 (Handled at Integration Boundary)

`[VERIFIED IN REPO]` Inspection of `remix2/src/research/mathematicalVerification.ts`:
- `verifyInscribedAngles` (lines `1308-1309`) rejects duplicate **requested** IDs (`uniqueIds.size < 4`), and resolves IDs via `vertices.find(...)` (lines `681, 687`).
- `verifyOppositeAngles` and `verifyPtolemy` do **not** currently check for duplicate `v.id` entries inside `input.vertices`.
- If a `CARTESIAN` `UniversalGeometryState` ever contained two canonical vertices sharing the same `id` (which `UniversalGeometryState.createCartesian` permits, since it checks finite coordinates at lines `50-75`, while `TopologyGuard` only records it in `issues[]` at lines `94-102`), `vertices.find(...)` in Stage 2.1 would silently resolve the first matching point.
- `[RECOMMENDATION]` Because Stage 2.1 is frozen, the **Stage 2.2 integration layer** should explicitly check for duplicate/empty canonical vertex IDs (and `CYCLIC` alias collisions against `auxState.points`, reusing `mapCyclicVertexAlias` at `agentInterface.ts:206-214`) **before** invoking Stage 2.1 — without modifying `mathematicalVerification.ts`!

### 2.3 Architecture Choice: Separate Read-Only Interface vs. New Semantic Command

| Criterion | **Option B (Recommended): `verifyPlaneMathematics` in `agentInterface.ts`** | Option A (Rejected): New `SemanticCommandType` in `CommandDispatcher` |
| :--- | :--- | :--- |
| Touches `semanticCommands.ts` / `commandDispatcher.ts` / `planeGuard.ts` | **No** (0 edits in UI command layer) | Yes (3 production files + 1 test asserting `=== 23` at `planeGuardAndQueryDistance.test.ts:134`) |
| Couples research verifier into `remix2/src/ui/` | **No** | Yes |
| Preserves `AgentExecutionResult` & `PlaneObservation` unchanged | **Yes** | Risks overloading `success: boolean` with `PASS / FAIL / NOT_APPLICABLE / INCONCLUSIVE` |
| Reuses `PlaneGuard` fail-closed authorization | **Yes** (`authorizePlaneOperation(target, 'READ_ONLY')`) | Yes (`authorizePlaneCommand`) |
| Structurally guarantees zero state mutation | **Yes** (does not return `updatedSession`) | Weak (still returns `updatedAuxiliaryState` / `updatedGeometryState`) |
| Future MCP / single-router compatibility | High — a thin command wrapper can delegate to `verifyPlaneMathematics` later if ever needed | Couples wire format to UI layer immediately |

**`[RECOMMENDATION]`** Adopt **Option B** for Stage 2.2. Keep `SemanticCommandType` and `CommandDispatcher` untouched.

---

## 3. Proposed Integration Flow

```
[AI Agent]
    │  AgentVerificationRequest
    │  { planeId, checkId: 'MV-01' | 'MV-02' | 'MV-03', policy?, expectedStateVersion?, chordIds?, vertexIds?, metadata? }
    ▼
verifyPlaneMathematics(session, request)          ← in remix2/src/research/agentInterface.ts
    │
    ├─ 1. Request & Session Shape Validation (fail-closed)
    │     - session, session.plane1/plane2, request, request.checkId valid?
    │     - If invalid → status: 'REJECTED', errorCode: 'INVALID_SESSION' | 'INVALID_VERIFICATION_REQUEST'
    │
    ├─ 2. PlaneGuard Authorization (READ_ONLY)
    │     - planeTarget = { planeId, lifecycle: planeId === 'PLANE_1' ? 'BUILDING' : session.plane2Lifecycle }
    │     - authorizePlaneOperation(planeTarget, 'READ_ONLY')   (reuses planeGuard.ts:187)
    │     - Rejects invalid planeId / lifecycle / PLANE_1+FIXED → status: 'REJECTED', errorCode: PlaneGuardErrorCode
    │
    ├─ 3. Concurrency Check (optional expectedStateVersion)
    │     - Matches dispatchAgentCommand (agentInterface.ts:433-449)
    │     - If mismatch → status: 'REJECTED', errorCode: 'CONCURRENCY_STATE_MISMATCH'
    │
    ├─ 4. Context & Structural Pre-Flight (read-only)
    │     - Validate targetPlaneSession.geoState & auxState present and structurally valid
    │     - Build verification input via existing verificationInputFromState(geoState, auxState)
    │       (Stage 2.1 adapter: CYCLIC → A..F + real referenceCircle; CARTESIAN → original v.id, NO fake circle;
    │        diagonalsConstructed populated purely as lineage metadata)
    │     - Run TopologyGuard.validate(geoState) in try/catch → structuralStatus + topologyReport?
    │       (kept strictly SEPARATE from mathematical verification result!)
    │     - Check canonical vertex IDs are non-empty and pairwise unique (prevents silent .find() ambiguity)
    │       → if duplicate/empty IDs: status: 'REJECTED', errorCode: 'DUPLICATE_VERTEX_IDS' (or 'INVALID_VERTEX_IDS')
    │
    ├─ 5. Safe ID Normalization for MV-03 (CYCLIC only)
    │     - If domainProfile === 'CYCLIC': apply existing mapCyclicVertexAlias(id, auxState)
    │       (collision guard: if auxState.points literally owns 'P0'..'P3', do NOT rewrite;
    │        reject ambiguous collision with aux point if caller asked for canonical vertex via alias)
    │     - If domainProfile === 'CARTESIAN': pass exact caller IDs untouched (NO aliasing)
    │
    ├─ 6. Delegate to Frozen Stage 2.1 Verifier (zero algorithm duplication)
    │     - 'MV-01' → verifyOppositeAngles(input, effectivePolicy)   → 2 results (A_C, B_D)
    │     - 'MV-02' → verifyPtolemy(input, effectivePolicy)          → 1 result
    │     - 'MV-03' → verifyInscribedAngles(input, chordIds, vertexIds, effectivePolicy) → 1 result
    │
    └─ 7. Package Immutable AgentVerificationResult
          - requestOutcome: 'EVALUATED' (NEVER collapsed into boolean `success`!)
          - checkResults: readonly VerificationCheckResult<...>[] (unmodified Stage 2.1 DTOs!)
          - interpretation: AgentVerificationInterpretation[] (explicit epistemic category per check)
          - stateVersion, domainProfile, planeId, lifecycle
          - structuralVerificationStatus + topologyReport? (distinct from mathematical checks!)
          - NEVER returns updatedSession, updatedGeoState, or updatedAuxState
```

**Answer to Architecture Question A.3 (State vs. Snapshot Adapter):**  
`[RECOMMENDATION]` Use `verificationInputFromState(targetPlaneSession.geoState, targetPlaneSession.auxState)` (`mathematicalVerification.ts:191`) because `verifyPlaneMathematics` operates directly on `ResearchSession` / `PlaneSession` without needing the overhead of creating a full `GeometryStateSnapshot`. `[VERIFIED IN REPO]` Both adapters produce the same canonical vertex ID mapping (`A..F` for `CYCLIC`, original `v.id` for `CARTESIAN`) and the same `diagonalsConstructed` lineage metadata. A snapshot-based convenience helper (using `verificationInputFromSnapshot`) is **not** needed unless an agent submits a detached external `GeometryStateSnapshot` (`[ASSUMPTION / CONFIRM]`).

**Answer to Architecture Question A.4 (Obtaining the 4 Vertices and IDs):**
- For `MV-01` and `MV-02`: `verificationInputFromState` reads `geoState.getDerivedCartesianVertices()` directly (`CYCLIC` → `A, B, C, D` in canonical angle order; `CARTESIAN` → original `v.id` in state order). If `vertices.length !== 4`, Stage 2.1 itself returns `NOT_APPLICABLE` (`INVALID_VERTEX_COUNT` for `< 4`, `AMBIGUOUS_VERTEX_SELECTION` for `> 4`).
- For `MV-03`: the caller **must** explicitly specify `chordIds: [pId, qId]` and `vertexIds: [v1Id, v2Id]`. No guessing or defaulting to `['A','B']` / `['C','D']`!
- **`[ASSUMPTION / CONFIRM]`** For `N > 4` in `MV-01`/`MV-02`, Stage 2.2 keeps Stage 2.1's conservative `AMBIGUOUS_VERTEX_SELECTION` (`NOT_APPLICABLE`) rather than adding a 4-vertex subset selector in this stage.

**Answer to Architecture Question A.5 (`CYCLIC` vs. `CARTESIAN`):**
- `CYCLIC`: real `referenceCircle` passed from `geoState.canonicalInputs.referenceCircle`; canonical labels `A..D` (with collision-guarded legacy alias `P0..P3 → A..D` on `MV-03` input only). Still independently checked against actual coordinates by Stage 2.1 (never trusted from `domainProfile === 'CYCLIC'` alone!).
- `CARTESIAN`: `referenceCircle` is **omitted** (`undefined`, zero fake circle); original `v.id` preserved verbatim with zero aliasing. Under default `REQUIRE_CONCYCLIC`, non-concyclic quads yield `NOT_APPLICABLE` (`NOT_CONCYCLIC`); under explicit `EVALUATE_DIRECT_CLAIM`, they yield `FAIL` (or `PASS` if coincidentally matching) with `theoremPreconditionsSatisfied: false`.

---

## 4. Proposed Agent-Facing Request and Response Contracts

All Stage 2.2 contracts are **strictly additive** — `AgentCommand`, `AgentExecutionResult`, `PlaneObservation`, `AgentObservation`, and `VerificationCheckResult` remain **unchanged**.

### 4.1 Request Contract

```ts
export type AgentVerificationPolicy = MathematicalApplicabilityPolicy;
// 'REQUIRE_CONCYCLIC' | 'EVALUATE_DIRECT_CLAIM'

export interface AgentVerificationMetadata {
  readonly agentId: string;
  readonly intent?: string;
  readonly timestamp?: string;
}

export interface AgentVerificationRequestBase {
  readonly planeId: PlaneAddress;
  /** Default: 'REQUIRE_CONCYCLIC' (strict theorem precondition check). */
  readonly policy?: AgentVerificationPolicy;
  readonly expectedStateVersion?: number;
  readonly metadata?: AgentVerificationMetadata;
}

export interface AgentOppositeAnglesRequest extends AgentVerificationRequestBase {
  readonly checkId: 'MV-01';
}

export interface AgentPtolemyRequest extends AgentVerificationRequestBase {
  readonly checkId: 'MV-02';
}

export interface AgentInscribedAnglesRequest extends AgentVerificationRequestBase {
  readonly checkId: 'MV-03';
  readonly chordIds: readonly [string, string];
  readonly vertexIds: readonly [string, string];
}

export type AgentVerificationRequest =
  | AgentOppositeAnglesRequest
  | AgentPtolemyRequest
  | AgentInscribedAnglesRequest;
```

### 4.2 Response Contract

```ts
export type AgentVerificationRequestOutcome = 'EVALUATED' | 'REJECTED';

export type AgentVerificationErrorCode =
  | PlaneGuardErrorCode             // INVALID_PLANE | INVALID_LIFECYCLE | UNKNOWN_COMMAND | UNKNOWN_CATEGORY | PLANE_FIXED_READ_ONLY
  | 'CONCURRENCY_STATE_MISMATCH'
  | 'INVALID_SESSION'
  | 'INVALID_VERIFICATION_REQUEST'
  | 'INVALID_EXECUTION_CONTEXT'
  | 'DUPLICATE_VERTEX_IDS'
  | 'ALIAS_COLLISION'
  | 'VERIFICATION_RUNTIME_ERROR';

/**
 * Explicit epistemic classification preventing an agent from collapsing
 * 5 distinct outcomes into PASS/FAIL or confusing numeric checks with proofs.
 */
export type AgentEpistemicOutcome =
  | 'THEOREM_INSTANCE_NUMERICALLY_CHECKED' // status=PASS, policy=REQUIRE_CONCYCLIC, theoremPreconditionsSatisfied=true
  | 'DIRECT_CLAIM_NUMERICALLY_MATCHED'     // status=PASS, policy=EVALUATE_DIRECT_CLAIM (NOT a theorem proof!)
  | 'FAILED_NUMERIC_CHECK'                 // status=FAIL (either mode; inspect theoremPreconditionsSatisfied)
  | 'THEOREM_NOT_APPLICABLE'               // status=NOT_APPLICABLE (known precondition violated)
  | 'INCONCLUSIVE_NUMERIC_RESULT';         // status=INCONCLUSIVE (missing/non-finite/ill-conditioned data)

export interface AgentCheckInterpretation {
  readonly checkId: MathematicalCheckId;
  readonly claimLabel: string;
  readonly status: MathematicalCheckStatus;
  readonly epistemicOutcome: AgentEpistemicOutcome;
  readonly isFormalProof: false; // literal constant — never true
  readonly theoremPreconditionsSatisfied: boolean;
  readonly evaluationKind: MathematicalEvaluationKind;
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly reasonCode?: ApplicabilityReasonCode;
  readonly summary: string;
}

export interface AgentVerificationResult {
  /** Whether the verifier executed ('EVALUATED') or the request itself was blocked ('REJECTED'). */
  readonly requestOutcome: AgentVerificationRequestOutcome;
  readonly planeId: PlaneAddress | null;
  readonly lifecycle?: 'BUILDING' | 'FIXED';
  readonly checkId: MathematicalCheckId | null;
  readonly policy: AgentVerificationPolicy;
  readonly stateVersion?: number;
  readonly domainProfile?: 'CYCLIC' | 'CARTESIAN';
  /** Present ONLY when requestOutcome === 'REJECTED'. */
  readonly errorCode?: AgentVerificationErrorCode;
  readonly message: string;
  /** Structural topology validation from TopologyGuard — strictly distinct from MV-01..03! */
  readonly structuralVerificationStatus?: StructuralVerificationStatus;
  readonly topologyReport?: TopologyReport;
  /** Unmodified Stage 2.1 verification results (empty when requestOutcome === 'REJECTED'). */
  readonly results: readonly VerificationCheckResult<any>[];
  /** Explicit epistemic interpretation aligned 1:1 with `results`. */
  readonly interpretations: readonly AgentCheckInterpretation[];
  /** Explicit constant reaffirming non-proof nature at the envelope level. */
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly isFormalProof: false;
}
```

> **Note on generic typing:** Stage 2.2 may expose typed discriminated return overloads (or narrow `results` via `checkId`) so TypeScript callers get `OppositeAnglesInputs`, `PtolemyInputs`, or `InscribedAnglesInputs` without manual casts.

---

## 5. Mapping of `MV-01`, `MV-02`, and `MV-03` to the Interface

| Request `checkId` | Required Request Fields | Pre-check at Boundary | Stage 2.1 Call (unchanged) | `results.length` | Key Fields Preserved |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `'MV-01'` | `planeId` (optional `policy`, `expectedStateVersion`, `metadata`) | PlaneGuard `READ_ONLY`, stateVersion, context shape, unique canonical IDs | `verifyOppositeAngles(input, policy)` | `2` (`OPPOSITE_ANGLES_AC`, `OPPOSITE_ANGLES_BD`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `computedLeft` (rad), `computedRight` (`π`), `residual`, `tolerance`, `inputs.vertexAngle{1,2}{Rad,Deg}`, `diagnosticMessage` |
| `'MV-02'` | `planeId` (optional `policy`, `expectedStateVersion`, `metadata`) | PlaneGuard `READ_ONLY`, stateVersion, context shape, unique canonical IDs | `verifyPtolemy(input, policy)` | `1` (`PTOLEMY_EQUALITY`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `computedLeft` (`AC·BD`), `computedRight` (`AB·CD+BC·DA`), `residual`, `tolerance` (`length_sq`), `inputs.lengths`, `inputs.diagonalsConstructed` (metadata only!), `diagnosticMessage` |
| `'MV-03'` | `planeId`, `chordIds: [p, q]`, `vertexIds: [v1, v2]` (optional `policy`, `expectedStateVersion`, `metadata`) | PlaneGuard `READ_ONLY`, stateVersion, context shape, unique canonical IDs, validate 2-element string tuples, `CYCLIC`-only alias resolution with `auxState.points` collision guard | `verifyInscribedAngles(input, resolvedChordIds, resolvedVertexIds, policy)` | `1` (`EQUAL_INSCRIBED_ANGLES_ON_CHORD`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `inputs.arcRelation`, `inputs.arcClass`, `inputs.orientationSign{1,2}`, `inputs.angle{1,2}{Rad,Deg}`, `computedLeft`, `computedRight`, `residual`, `tolerance` (`rad`), `diagnosticMessage` |

**Note on `MV-03` alias collision with `auxState.points`:**  
Suppose a `CYCLIC` plane has an auxiliary point literally named `P0`. If the agent calls `MV-03` with `chordIds: ['P0', 'B']`:
- Reusing `mapCyclicVertexAlias` (`agentInterface.ts:206-214`) returns `'P0'` (does NOT rewrite `'P0'` to `'A'`).
- Since canonical vertices are `A..D`, `'P0'` is **not** a canonical vertex — the integration layer should return `requestOutcome: 'REJECTED', errorCode: 'ALIAS_COLLISION'` (explicit, fail-closed, zero silent misdirection) rather than silently testing an unintended point or passing a confusing `MISSING_ENTITY_IDS`. **`[ASSUMPTION / CONFIRM]`** Confirm whether `ALIAS_COLLISION` rejection is preferred over delegating `'P0'` as a missing canonical ID.

---

## 6. PlaneGuard and Read-Only Execution Considerations

### 6.1 Interaction with `PlaneGuard`
- `[VERIFIED IN REPO]` `planeGuard.ts:187` defines `authorizePlaneOperation(target, category)` with runtime fail-closed validation of `planeId`, `lifecycle`, forbidden `PLANE_1 / FIXED`, and `category`.
- `verifyPlaneMathematics` **always** invokes `authorizePlaneOperation(planeTarget, 'READ_ONLY')`.
  - `PLANE_1 / BUILDING` → **ALLOWED**
  - `PLANE_2 / BUILDING` → **ALLOWED**
  - `PLANE_2 / FIXED` → **ALLOWED** (read-only verification of a frozen reference plane is explicitly desirable for comparative research!)
  - `PLANE_1 / FIXED` → **REJECTED** (`INVALID_LIFECYCLE`)
  - Missing / invalid `planeId` or `lifecycle` → **REJECTED** (`INVALID_PLANE` / `INVALID_LIFECYCLE`)
- Zero changes to `planeGuard.ts` are required!

### 6.2 Strict Read-Only & Context Integrity Guarantees
1. **Type-level immutability:** `verifyPlaneMathematics` returns `AgentVerificationResult`, NOT `{ updatedSession, result }`. Callers cannot accidentally overwrite `session`.
2. **Runtime immutability:** Stage 2.1 operates strictly on copied point coordinates (`verificationInputFromState` copies `x, y, id` and `referenceCircle.center/radius`) and never mutates `geoState`, `auxState`, `session`, or `request`.
3. **Invalid / incomplete context rejection (before dereferencing):**
   - Check `session && typeof session === 'object'` and target `PlaneSession` contains `geoState` (with `domainProfile` in `{'CYCLIC', 'CARTESIAN'}`, finite `stateVersion`, function `getDerivedCartesianVertices`) and valid `auxState` shape (check `Array.isArray(auxState.points)` and `Array.isArray(auxState.segments)`).
   - If invalid → return `requestOutcome: 'REJECTED', errorCode: 'INVALID_SESSION'` or `'INVALID_EXECUTION_CONTEXT'`.
   - Note: unlike `dispatchSemanticCommand`, `verifyPlaneMathematics` **must NOT** throw on missing `referenceCircle` for `CARTESIAN` and **must NOT** fabricate a default circle! If a `CYCLIC` state somehow has a malformed/missing `referenceCircle`, pass it through so Stage 2.1 reports `INCONCLUSIVE / INVALID_DECLARED_CIRCLE` (or guard at adapter level — wait: check `verificationInputFromState`! At `mathematicalVerification.ts:207-214`, if `canonicalInputs.domainProfile === 'CYCLIC'`, it copies `rc` directly, so Stage 2.1 validates `rc` cleanly!).
4. **No duplicate mathematical implementation:** all geometry math (distances, interior angles, turn-sign convexity, shifted circumcenter, half-plane orientation, tolerances, conditioning) lives exclusively in `remix2/src/research/mathematicalVerification.ts`.
5. **Reusing `TopologyGuard` honestly:** wrapped in `try/catch` (identical to `createPlaneObservation` at `agentInterface.ts:160-167`), setting `structuralVerificationStatus = 'NOT_VERIFIED'` and omitting `topologyReport` if it throws — never fabricating a report.

---

## 7. Error and Epistemic-State Handling

### 7.1 Distinction: Request Rejection vs. Mathematical Result

| Layer | Field | Values | Meaning |
| :--- | :--- | :--- | :--- |
| **Transport / Guard / Request** | `requestOutcome` | `'REJECTED'` | Invalid session, invalid request payload, `PlaneGuard` denial, `expectedStateVersion` mismatch, duplicate canonical IDs, alias collision, or unexpected runtime error. `results` is `[]`. |
| **Transport / Guard / Request** | `requestOutcome` | `'EVALUATED'` | Verifier ran cleanly on the plane snapshot. Caller **must** inspect `results[i].status` and `interpretations[i].epistemicOutcome`. |
| **Structural Topology** | `structuralVerificationStatus` | `'VALID' \| 'DEGENERATE' \| 'INVALID' \| 'NOT_VERIFIED'` | Output of `TopologyGuard.validate()` ONLY. Separate from `MV-01..03`. |
| **Mathematical Check** | `results[i].status` | `'PASS' \| 'FAIL' \| 'NOT_APPLICABLE' \| 'INCONCLUSIVE'` | Output of Stage 2.1 numeric verifier (unmodified). |

### 7.2 Mandatory 5-Way Epistemic Mapping (`AgentEpistemicOutcome`)

| Stage 2.1 `status` | Stage 2.1 `policy` | `theoremPreconditionsSatisfied` | → `epistemicOutcome` | Required Agent Interpretation |
| :--- | :--- | :---: | :--- | :--- |
| `'PASS'` | `'REQUIRE_CONCYCLIC'` | `true` | `THEOREM_INSTANCE_NUMERICALLY_CHECKED` | Preconditions held and equality matched within tolerance for this configuration. **NOT a formal proof.** |
| `'PASS'` | `'EVALUATE_DIRECT_CLAIM'` | `true` or `false` | `DIRECT_CLAIM_NUMERICALLY_MATCHED` | Numeric equality happened to match under direct claim mode; inspect `theoremPreconditionsSatisfied` before drawing any theorem conclusion. **NOT a formal proof.** |
| `'FAIL'` | either | `true` or `false` | `FAILED_NUMERIC_CHECK` | Residual exceeded scale-aware tolerance. Check `residual`, `tolerance`, and `theoremPreconditionsSatisfied` (a direct-claim `FAIL` on non-cyclic `CARTESIAN` does not contradict the cyclic theorem!). |
| `'NOT_APPLICABLE'` | either | `false` | `THEOREM_NOT_APPLICABLE` | Known precondition violated (inspect `reasonCode`: e.g., `NOT_CONCYCLIC`, `OPPOSITE_ARCS`, `DEGENERATE_OR_COLLINEAR`, `SELF_INTERSECTING_OR_NON_CONVEX`, `INVALID_VERTEX_COUNT`, `MISSING_ENTITY_IDS`). |
| `'INCONCLUSIVE'` | either | `false` | `INCONCLUSIVE_NUMERIC_RESULT` | Missing/non-finite data or numerical ill-conditioning (inspect `reasonCode`: `NON_FINITE_COORDINATE`, `INVALID_DECLARED_CIRCLE`, `ILL_CONDITIONED_NUMERICS`). Neither pass nor fail. |

**Deterministic rule for `isFormalProof`:** literally typed as `readonly isFormalProof: false` on both `AgentVerificationResult` and every `AgentCheckInterpretation`.

**Unexpected exception guard:** wrapping the Stage 2.1 call in `try/catch` ensures a corrupted runtime object returns `requestOutcome: 'REJECTED', errorCode: 'VERIFICATION_RUNTIME_ERROR'` with `results: []` — never a false `PASS`, never an unhandled crash.

---

## 8. Integration Test Strategy & `test:r2` Discovery Gap

### 8.1 Focused Integration Test Matrix (for new `remix2/tests/agentMathematicalVerification.test.ts`)

| ID | Scenario | Expected Verification |
| :--- | :--- | :--- |
| IT-01 | `MV-01` on `PLANE_1` (`BUILDING`, `CYCLIC` asymmetric) | `requestOutcome='EVALUATED'`, 2 results (`A_C`, `B_D`), both `PASS`, `THEOREM_INSTANCE_NUMERICALLY_CHECKED`, `isFormalProof=false`, `evidenceKind='NUMERIC_CHECK'`. |
| IT-02 | `MV-02` on `PLANE_2` (`FIXED`, `CYCLIC` without built diagonals) | Allowed by `PlaneGuard` (`READ_ONLY`); `PASS`, `diagonalsConstructed={AC:false, BD:false}`, `residual`/`tolerance` (`length_sq`) preserved. |
| IT-03 | `MV-03` on `CYCLIC` major arc (`['A','B']`, `['C','D']`) and legacy aliases (`['P0','P1']`, `['P2','P3']`) | `PASS`, `SAME_ARC`, `MAJOR_ARC`, canonical IDs resolved; `isFormalProof=false`. |
| IT-04 | `MV-03` on diameter opposite semicircles (`['A','C']`, `['B','D']`) in **both** policies | `requestOutcome='EVALUATED'`, `status='NOT_APPLICABLE'`, `reasonCode='OPPOSITE_ARCS'`, `epistemicOutcome='THEOREM_NOT_APPLICABLE'` (no false `PASS`). |
| IT-05 | Non-cyclic `CARTESIAN` rhombus `60°/120°` under `REQUIRE_CONCYCLIC` (default) | `MV-01` & `MV-02` → `NOT_APPLICABLE`, `reasonCode='NOT_CONCYCLIC'`, `THEOREM_NOT_APPLICABLE`. |
| IT-06 | Non-cyclic `CARTESIAN` rhombus `60°/120°` under `EVALUATE_DIRECT_CLAIM` | `MV-01` & `MV-02` → `FAIL`, `FAILED_NUMERIC_CHECK`, `theoremPreconditionsSatisfied=false`, real `residual` and `tolerance`. |
| IT-07 | `CARTESIAN` coincidentally matching direct claim (e.g., square without `referenceCircle`) | `EVALUATE_DIRECT_CLAIM` → `PASS`, `DIRECT_CLAIM_NUMERIC_MATCHED`, `isFormalProof=false`. |
| IT-08 | `MV-03` missing vertex ID & `CARTESIAN` `'P0'` non-aliasing | `requestOutcome='EVALUATED'`, `status='NOT_APPLICABLE'`, `reasonCode='MISSING_ENTITY_IDS'`. |
| IT-09 | Duplicate canonical vertex IDs in `CARTESIAN` state | `requestOutcome='REJECTED'`, `errorCode='DUPLICATE_VERTEX_IDS'`, `results=[]`. |
| IT-10 | `CYCLIC` alias collision (aux point literally named `'P0'`) | `requestOutcome='REJECTED'`, `errorCode='ALIAS_COLLISION'`, `results=[]`. |
| IT-11 | Invalid `planeId`, `PLANE_1 / FIXED`, unknown `checkId`, missing `chordIds`/`vertexIds` on `MV-03` | `requestOutcome='REJECTED'`, exact `errorCode` (`INVALID_PLANE`, `INVALID_LIFECYCLE`, `INVALID_VERIFICATION_REQUEST`), `results=[]`. |
| IT-12 | `expectedStateVersion` match vs mismatch | Match → `EVALUATED`; mismatch → `REJECTED` (`CONCURRENCY_STATE_MISMATCH`). |
| IT-13 | Invalid/incomplete `session` or `geoState`/`auxState` | `requestOutcome='REJECTED'` (`INVALID_SESSION` / `INVALID_EXECUTION_CONTEXT`), never throws. |
| IT-14 | Ill-conditioned / high-offset geometry (e.g. `(1e12, 1e12)`) | `status='INCONCLUSIVE'`, `reasonCode='ILL_CONDITIONED_NUMERICS'`, `epistemicOutcome='INCONCLUSIVE_NUMERIC_RESULT'`. |
| IT-15 | Zero mutation of canonical & auxiliary state (deep-frozen `ResearchSession` + `diffGeometrySnapshots` before/after) | Zero mutations; snapshot diff has zero parameter/area/construction changes; `stateVersion` unchanged. |
| IT-16 | Determinism / repeatability (two identical calls) | `assert.deepStrictEqual(res1, res2)`. |
| IT-17 | Distinctness from `TopologyGuard` (`structuralVerificationStatus` vs `results[i].status`) | On non-cyclic valid `CARTESIAN` rhombus: `structuralVerificationStatus='VALID'` **while** `MV-01` `status='NOT_APPLICABLE'` (default policy). |
| IT-18 | Existing `agentInterface.test.ts` & `planeGuardAndQueryDistance.test.ts` regression | `dispatchAgentCommand`, `PlaneObservation`, `AgentExecutionResult`, and 23-command `COMMAND_OPERATION_CATEGORY` remain 100% intact. |

### 8.2 Documented `test:r2` Discovery Gap (`[VERIFIED IN REPO]`)

- **Current state:** `package.json:16` `scripts["test:r2"]` lists **29** tests. There are **34** `*.test.ts` files on disk in `remix2/tests/`.
- **5 files NOT listed in `test:r2`:**
  1. `mathematicalVerification.test.ts` — **Stage 2.1 gap** (flagged by Grok independent review).
  2. `agentParametricControl.test.ts` — pre-existing orphaned test (out of scope).
  3. `notebookLmReplay.test.ts` — pre-existing orphaned test (out of scope).
  4. `parametricExplorationRegression.test.ts` — pre-existing orphaned test (out of scope).
  5. `twoPlaneScenario.test.ts` — pre-existing orphaned test (out of scope).
- **Smallest possible correction (for a future explicitly authorized edit — NOT performed now):**
  - Append `&& tsx remix2/tests/mathematicalVerification.test.ts` (and, when Stage 2.2 is implemented, `&& tsx remix2/tests/agentMathematicalVerification.test.ts`) to `scripts["test:r2"]` in root `package.json:16`.
  - Leave the 4 pre-existing orphaned tests untouched until separately audited.

---

## 9. Exact List of Files Proposed for Future Stage 2.2 Implementation

| File | Proposed Action | Why Necessary | Existing Behavior That Must Remain Unchanged |
| :--- | :--- | :--- | :--- |
| `remix2/src/research/agentInterface.ts` | **Modify (strictly additive)** | Add `AgentVerificationRequest`, `AgentVerificationResult`, `AgentEpistemicOutcome`, `AgentCheckInterpretation`, `AgentVerificationErrorCode`, and `verifyPlaneMathematics(session, request)` reusing `authorizePlaneOperation`, `verificationInputFromState`, `TopologyGuard.validate`, `mapCyclicVertexAlias`, and Stage 2.1 functions. Automatically re-exported by `remix2/src/research/index.ts:26`. | `AgentCommand`, `AgentExecutionResult`, `PlaneObservation`, `AgentObservation`, `createPlaneObservation`, `getResearchSessionObservation`, `dispatchAgentCommand`, and `normalizeCyclicVertexAliases` remain untouched. |
| `remix2/tests/agentMathematicalVerification.test.ts` | **New file** | Implement integration test matrix `IT-01..IT-18` verifying safety, epistemic flags, PlaneGuard, non-mutation, determinism, and alias/duplicate guards. | Existing tests untouched. |
| `package.json` *(optional, requires explicit approval)* | **Modify line 16 only** | Close the Grok-flagged `test:r2` gap by appending `mathematicalVerification.test.ts` (and new `agentMathematicalVerification.test.ts`) to `scripts["test:r2"]`. | All other scripts, dependencies, and the 4 orphaned tests untouched. |

**Explicitly NOT modified:** `mathematicalVerification.ts`, `research/index.ts` (already has `export * from './agentInterface'`), `planeGuard.ts`, `semanticCommands.ts`, `commandDispatcher.ts`, `snapshotDiff.ts`, `structuralPassport.ts`, `geometryCore.ts`, `topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, UI components, and PGS gateway modules.

---

## 10. Risks, Unresolved Questions, and Out-of-Scope Items

### 10.1 Risks & Mitigations
1. **Risk: Agent treats `requestOutcome === 'EVALUATED'` as `"PASS"`.**  
   *Mitigation:* Never name this field `success`; always require inspecting `results[i].status` and `interpretations[i].epistemicOutcome`, and emit `isFormalProof: false` on both outer and inner DTOs.
2. **Risk: Agent conflates `structuralVerificationStatus` (`TopologyGuard`) with `MV-01..03`.**  
   *Mitigation:* Rename the outer structural field `structuralVerificationStatus` (not `verificationStatus`) in `AgentVerificationResult`, and verify in `IT-17` that `VALID` + `NOT_APPLICABLE` coexist cleanly.
3. **Risk: Duplicate `CARTESIAN` vertex IDs silently resolved by Stage 2.1 `.find()`.**  
   *Mitigation:* Enforce unique non-empty canonical vertex IDs at the Stage 2.2 boundary before calling Stage 2.1 (`DUPLICATE_VERTEX_IDS`).
4. **Risk: `CYCLIC` alias collision with auxiliary point named `P0..P3`.**  
   *Mitigation:* Reuse `mapCyclicVertexAlias` collision check and reject with `ALIAS_COLLISION` when an alias collides with an auxiliary point instead of silently pointing at a different object.
5. **Risk: Legacy UI/PGS still show tautological angles / `0.01` Ptolemy epsilon / hardcoded `180°`.**  
   *Mitigation:* Already documented under `LEGACY_MATHEMATICAL_PRESENTATION_RISKS` in `MATHEMATICAL_VERIFICATION_DESIGN.md`; remains out of scope until a separate UI/PGS sync stage.

### 10.2 Unresolved Questions Requiring Confirmation (`[ASSUMPTION / CONFIRM]`)
1. **Separate entry point approval:** Confirm Option B (`verifyPlaneMathematics` in `agentInterface.ts`, keeping `SemanticCommandType` at 23 commands) over adding a 24th `SemanticCommandType`.
2. **`package.json` `test:r2` approval:** Confirm whether the future Stage 2.2 implementation authorization includes appending `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts` to `scripts["test:r2"]`.
3. **`ALIAS_COLLISION` behavior on `MV-03`:** Confirm rejecting `CYCLIC` alias collisions with `auxState.points` as `errorCode: 'ALIAS_COLLISION'` (fail-closed) rather than passing the unaliased ID to Stage 2.1 (`MISSING_ENTITY_IDS`).
4. **Detached snapshot verification:** Confirm Stage 2.2 only verifies live `ResearchSession` planes (via `verificationInputFromState`) and does not yet add a detached-snapshot entry point.
5. **`N > 4` vertex selection:** Confirm keeping Stage 2.1's conservative `AMBIGUOUS_VERTEX_SELECTION` (`NOT_APPLICABLE`) in Stage 2.2 rather than adding subset selection.

### 10.3 Explicitly Out of Scope
- Modifying Stage 2.1 mathematical algorithms (`mathematicalVerification.ts`).
- Adding a general theorem prover or CAS/CAD features.
- Changing `presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx`, or `pgsGateway.ts`.
- Connecting or modifying the 4 orphaned tests (`agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`).
- Starting Stage 2.3, Stage 3, Batch B2, Batch C, MCP/API transport, or modifying Batch A / B1.

---

## 11. Explicit Implementation Sequence & Verification Checkpoints (Future Stage 2.2 Implementation)

1. **Checkpoint 1 — Add types & `verifyPlaneMathematics` to `remix2/src/research/agentInterface.ts`:**
   - Implement request/session validation, `authorizePlaneOperation(planeTarget, 'READ_ONLY')`, optional `expectedStateVersion` check, context shape & duplicate canonical ID validation, `TopologyGuard` structural report (`try/catch`), `CYCLIC` alias collision guard, delegation to Stage 2.1, and 5-way `AgentCheckInterpretation` builder.
   - *Verify:* `tsc -p remix2/tsconfig.json --noEmit` passes (0 errors).
2. **Checkpoint 2 — Create `remix2/tests/agentMathematicalVerification.test.ts` (`IT-01..IT-18`):**
   - Cover all 3 checks, both policies, `PLANE_1`/`PLANE_2` (`BUILDING` & `FIXED`), `CYCLIC`/`CARTESIAN`, missing/duplicate/colliding IDs, opposite arcs, ill-conditioning, deep-frozen non-mutation + `diffGeometrySnapshots` check, determinism, and `TopologyGuard` distinction.
   - *Verify:* `npx tsx remix2/tests/agentMathematicalVerification.test.ts` passes 100%.
3. **Checkpoint 3 — Optionally update `package.json` `scripts["test:r2"]` (only if approved):**
   - Append `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts`.
4. **Checkpoint 4 — Final Verification Gate:**
   - `lint_applet` (`tsc -p remix2/tsconfig.json --noEmit`) — PASS.
   - `compile_applet` and `npm run build:r2` — PASS (confirm UI bundle does not unexpectedly pull in verification code).
   - Run all safe in-memory tests (including `agentInterface.test.ts`, `planeGuardAndQueryDistance.test.ts`, `mathematicalVerification.test.ts`, `agentMathematicalVerification.test.ts`); explicitly mark FS/orphaned tests as `NOT RUN` unless authorized.
   - Stop for independent review before committing or advancing stages.

---

**Final Status:** `STAGE_2_2_DESIGN_COMPLETE`
