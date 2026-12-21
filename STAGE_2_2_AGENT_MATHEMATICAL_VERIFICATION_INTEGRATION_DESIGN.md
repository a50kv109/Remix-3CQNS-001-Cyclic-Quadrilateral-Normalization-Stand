# CQNS-001 — STAGE 2.2: Agent Mathematical Verification Integration Design (Revision 2.1a)

**Document:** `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` (Revision 2.1a — Targeted Contract Corrections)  
**Mode:** `STRICT READ-ONLY DESIGN REVISION` (zero source, test, or `package.json` edits)  
**Target Dependency:** Stage 2.1 (`remix2/src/research/mathematicalVerification.ts` — frozen, accepted checkpoint `IMPLEMENTATION_COMPLETE / INDEPENDENT_REVIEW_PASSED`)  
**Target Revision Note:** Prompt references GitHub commit `879e448065dd7ccd7fb137fcf4ddd7b12f54e60f`. Catalog `.git` is absent in this container (`[VERIFIED IN REPO]`), so that commit hash was not verified via `git` here; all code facts below were verified directly against workspace files (consistent with Grok's independent audit in `public/assets/aistudio/INDEPENDENT_STAGE_2_2_DESIGN_AUDIT_GROK_776d5743.md`).  
**Independent Audit Verdict Addressed:** `PASS_WITH_REQUIRED_DESIGN_CORRECTIONS` + Revision 2.1a targeted contract fixes

**Epistemic labels used throughout:**
- `[VERIFIED IN REPO]` — directly confirmed in current workspace files.
- `[DECISION — ACCEPTED]` — architectural decision accepted from the independent Grok audit and user instruction.
- `[ARCHITECTURAL CONTRACT]` — mandatory design specification for future Stage 2.2 implementation.

---

## 1. Executive Summary

- **`[DECISION — ACCEPTED]` Option B is locked as the Stage 2.2 architecture:** expose `MV-01`, `MV-02`, and `MV-03` via a dedicated, strictly read-only entry point `verifyPlaneMathematics(session, request)` in `remix2/src/research/agentInterface.ts` (automatically re-exported via `remix2/src/research/index.ts:26`). Do **not** add a 24th `SemanticCommandType`.
- **Stage 2.1 remains a frozen dependency:** `verifyPlaneMathematics` delegates unchanged to `verificationInputFromState`, `verifyOppositeAngles`, `verifyPtolemy`, and `verifyInscribedAngles` (`remix2/src/research/mathematicalVerification.ts`).
- **Revision 2 + Revision 2.1a incorporate all Grok audit corrections and targeted contract fixes:**
  1. Explicit **pure read-only non-mutation invariant** plus mandatory **deep-freeze + reference/deep-equality + repeatability** integration test explicitly verifying **every target plane (`PLANE_1` and `PLANE_2`) as well as the non-target plane** (`IT-01`, `IT-02`).
  2. Explicit **closed error-code contract** (`AgentVerificationErrorCode`, 10 deterministic codes) cleanly separated from Stage 2.1 delegated `ApplicabilityReasonCode` values (notably `AMBIGUOUS_VERTEX_SELECTION` for `N > 4`), executed after an unambiguous **6-step session → request → PlaneGuard → state/boundary → math** sequence.
  3. Type-safe **discriminated union** for `AgentVerificationResult`: `policy` is `AgentVerificationPolicy` on `EVALUATED` and `AgentVerificationPolicy | null` on `REJECTED` (never substituting a default for an invalid policy); `evidenceKind: 'NUMERIC_CHECK'` is present **only** on `EVALUATED` and **omitted** on `REJECTED`.
  4. Unambiguous outer structural status field named **`structuralVerificationStatus`** (never `verificationStatus`), strictly separated from mathematical `status`.
  5. Non-configurable literal **`isFormalProof: false`** on both `AgentVerificationResult` and every `AgentCheckInterpretation`, with explicit contract statement that `PASS` is numeric agreement within tolerance, not formal proof.
  6. Future `package.json` `test:r2` edit strictly bounded to appending **`mathematicalVerification.test.ts`** and **`agentMathematicalVerification.test.ts`** only (excluding the 4 pre-existing orphan tests).

---

## 2. Actual Current Architecture and Verified Integration Points

### 2.1 Verified Repository Inventory (`[VERIFIED IN REPO]`)

| Component | Path & Lines | Verified Facts |
| :--- | :--- | :--- |
| Stage 2.1 verifier | `remix2/src/research/mathematicalVerification.ts` (1597 lines) | Exports `verificationInputFromState` (line `191`), `verificationInputFromSnapshot` (line `242`), `verifyOppositeAngles` (line `701`), `verifyPtolemy` (line `1009`), `verifyInscribedAngles` (line `1249`), and result/applicability types (`MathematicalCheckId`, `MathematicalCheckStatus`, `MathematicalApplicabilityPolicy`, `MathematicalEvaluationKind`, `ObservedConcyclicity`, `ApplicabilityReasonCode`, `MathematicalApplicability`, `VerificationToleranceInfo`, `VerificationCheckResult`). Frozen dependency. |
| Research barrel | `remix2/src/research/index.ts:24-30` | Already re-exports `./agentInterface` (line `26`), `./planeGuard` (line `27`), `./mathematicalVerification` (line `30`). No change needed to expose `verifyPlaneMathematics`. |
| Agent interface | `remix2/src/research/agentInterface.ts:27-511` | Contains `PlaneAddress`, `AgentCommand`, `StructuralVerificationStatus` (`'VALID' \| 'DEGENERATE' \| 'INVALID' \| 'NOT_VERIFIED'`), `PlaneObservation` (lines `51-68`; line `59` documents `verificationStatus` as structural TopologyGuard status, not Stage 2 math), `AgentExecutionResult` (lines `91-104`), `createPlaneObservation` (line `147`), `mapCyclicVertexAlias` (lines `206-214`, collision guard against `auxState.points`), `dispatchAgentCommand` (line `367`, `expectedStateVersion` concurrency check at lines `433-449`). |
| Plane Guard | `remix2/src/research/planeGuard.ts:18-299` | Exhaustive `COMMAND_OPERATION_CATEGORY` (23 entries, lines `58-90`). Runtime fail-closed `authorizePlaneOperation(target, category)` (line `187`, comment line `185`: *"Safe for both semantic commands and non-command operations"*). Rejects missing/invalid `planeId` (`INVALID_PLANE`), invalid `lifecycle` and `PLANE_1 / FIXED` (`INVALID_LIFECYCLE`), unknown category (`UNKNOWN_CATEGORY`), and non-`READ_ONLY` on `PLANE_2 / FIXED` (`PLANE_FIXED_READ_ONLY`). Permits `READ_ONLY` on `PLANE_1/BUILDING`, `PLANE_2/BUILDING`, and `PLANE_2/FIXED`. |
| Semantic commands | `remix2/src/ui/types/semanticCommands.ts:14-221` | Exactly **23** `SemanticCommandType` values. Enforced by `planeGuardAndQueryDistance.test.ts:134-135` (`allTypes.length === 23`, `allSampleCommands.length === 23`). |
| Command dispatcher | `remix2/src/ui/state/commandDispatcher.ts:58-82, 270-376` | UI-owned command execution layer. Untouched by Option B. |
| Session container | `remix2/src/ui/types/researchSession.ts:9-23` | `ResearchSession = { plane1, plane2, activePlane, plane2Lifecycle }`; `PlaneSession = { geoState, auxState }`. `plane1` lifecycle is always `'BUILDING'` (`agentInterface.ts:189, 412`). |
| Canonical state | `remix2/src/kernel/state/geometryState.ts:22-391` | `UniversalGeometryState` is frozen (`Object.freeze`), exposes immutable `stateVersion` and `getDerivedCartesianVertices()` (lines `367-389`: `v.id` for `CARTESIAN`, synthetic `P0, P1, ...` for `CYCLIC`). `createCartesian` validates finite coordinates but does not reject duplicate `v.id`. |
| `TopologyGuard` | `remix2/src/kernel/topology/topologyGuard.ts:61-170` | Structural validator only. For `CARTESIAN`, records duplicate IDs in `issues[]` (lines `94-102`) without early return if geometry is otherwise valid. |
| Snapshot diff | `remix2/src/research/snapshotDiff.ts:74-211` | Pure DTO comparison utility. Used in integration tests to confirm zero snapshot delta before/after verification; not used to execute math checks. |
| `package.json` `test:r2` | `package.json:16` | Lists **29** tests; **34** `*.test.ts` files exist in `remix2/tests/`. Missing 5 files: `mathematicalVerification.test.ts` (Stage 2.1), plus 4 pre-existing orphan tests (`agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`). |

### 2.2 Verified Stage 2.1 ID-Resolution Gap (Closed at Stage 2.2 Boundary)

`[VERIFIED IN REPO]` In `remix2/src/research/mathematicalVerification.ts`:
- `verifyOppositeAngles` (line `701`) and `verifyPtolemy` (line `1009`) do not check for duplicate `v.id` values inside `input.vertices`.
- `resolveVertexById` (lines `676-689`) uses `vertices.find(...)`, so duplicate `CARTESIAN` IDs could silently match the first vertex.
- `[ARCHITECTURAL CONTRACT]` Stage 2.1 remains untouched. The Stage 2.2 boundary (`verifyPlaneMathematics`) explicitly rejects empty/whitespace/non-string canonical IDs (`INVALID_VERTEX_IDS`), duplicate canonical IDs (`DUPLICATE_VERTEX_IDS`), `CYCLIC` alias collisions with `auxState.points` (`ALIAS_COLLISION`), and unresolved `MV-03` vertex IDs (`MISSING_VERTEX_IDS`) **before** delegating to Stage 2.1.

### 2.3 Accepted Architecture Decision: Option B (`[DECISION — ACCEPTED]`)

Option B (`verifyPlaneMathematics(session, request)` in `agentInterface.ts`) is adopted over Option A (adding a 24th `SemanticCommandType`). Accepted decisions from the independent audit:
1. Separate read-only entry point in `agentInterface.ts` (preserves 23 `SemanticCommandType` invariant and keeps math verification out of the UI command path).
2. Add **only** `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts` to `package.json` `test:r2` during the later authorized implementation.
3. Reject `CYCLIC` alias collisions with auxiliary points named `P0`–`P3` using `ALIAS_COLLISION` (fail-closed).
4. Initially support **live `ResearchSession` only** (no detached-snapshot entry point in this increment).
5. Keep `N > 4` as `AMBIGUOUS_VERTEX_SELECTION` (`EVALUATED` / `NOT_APPLICABLE`, passed through from Stage 2.1).
6. Do **not** automatically select a subset of four vertices.
7. `CARTESIAN` must **never** apply `CYCLIC` alias normalization.
8. `MV-03` requires explicit `chordIds` and `vertexIds` (zero defaulting).
9. Stage 2.1 remains a frozen dependency.

---

## 3. Formal Non-Mutation Invariant and Proposed Integration Flow

### 3.1 Formal Non-Mutation Invariant (`[ARCHITECTURAL CONTRACT]`)

`verifyPlaneMathematics(session, request)` must perform **pure reads only**. It must **not**:
- mutate `geoState` (or any nested coordinates, circle, angles, lineage, or version fields);
- mutate `auxState` (or any points, segments, lines, circles, measurements, or selection fields);
- mutate `session` (including `activePlane` and `plane2Lifecycle`);
- create or commit a replacement `UniversalGeometryState` (must never call `commitMutation` or `createCartesian`/`createCyclic`);
- modify checkpoints or checkpoint buffers;
- modify or persist measurements;
- produce hidden state changes through helper functions (all helpers invoked — `authorizePlaneOperation`, `TopologyGuard.validate`, `verificationInputFromState`, `mapCyclicVertexAlias`, and Stage 2.1 `verify*` — must be strictly read-only).

**Type-level enforcement:** `AgentVerificationResult` must **not** contain `updatedSession`, `updatedGeometryState`, or `updatedAuxiliaryState`.  
**Explicit caveat:** the absence of `updatedSession` alone does **not** prove runtime non-mutation. Future implementation MUST pass the mandatory deep-freeze + reference equality + deep content equality + repeatability test (`IT-01` / Section 8.1).

**Pure lookup rule:** target plane session is obtained strictly via pure property lookup (`planeId === 'PLANE_1' ? session.plane1 : session.plane2`), never via `session.activePlane` and never via any mutating accessor.

### 3.2 Authoritative Validation and Execution Sequence (`[ARCHITECTURAL CONTRACT]`)

Every invocation of `verifyPlaneMathematics(session, request)` **must** follow this exact, unambiguous 6-step fail-closed sequence:

```
verifyPlaneMathematics(session, request)          [pure read-only; returns AgentVerificationResult]
    │
    ├─ STEP 1. Incoming `session` object guard (BEFORE accessing ANY nested session fields)
    │     - Validate `session` is a non-null, non-array object (never read `session.plane1`,
    │       `session.plane2`, `session.plane1Lifecycle`, or `session.plane2Lifecycle` prior to this check).
    │     - If invalid → REJECTED / INVALID_SESSION (policy: null, evidenceKind: omitted)
    │
    ├─ STEP 2. Request basic shape, `policy`, and `checkId` validation
    │     - Validate `request` is a non-null, non-array object; if invalid →
    │       REJECTED / INVALID_VERIFICATION_REQUEST (policy: null, evidenceKind: omitted).
    │     - Safely read top-level fields; validate `policy`:
    │         • omitted (`undefined`) → validatedPolicy = 'REQUIRE_CONCYCLIC'
    │         • 'REQUIRE_CONCYCLIC' | 'EVALUATE_DIRECT_CLAIM' → validatedPolicy = request.policy
    │         • any other value → REJECTED / INVALID_VERIFICATION_REQUEST (policy: null, evidenceKind: omitted;
    │           NEVER substitute a default policy for an invalid caller-supplied policy)
    │     - Validate `checkId` is 'MV-01' | 'MV-02' | 'MV-03'
    │         • otherwise → REJECTED / INVALID_VERIFICATION_REQUEST (policy: validatedPolicy, evidenceKind: omitted)
    │     - For 'MV-03', validate `chordIds` and `vertexIds` are 2-element arrays before reading indices:
    │         • missing or length !== 2 → REJECTED / INVALID_VERIFICATION_REQUEST (policy: validatedPolicy, evidenceKind: omitted)
    │         • non-string or empty/whitespace element → REJECTED / INVALID_VERTEX_IDS (policy: validatedPolicy, evidenceKind: omitted)
    │     - Do NOT reject `request.planeId` here — defer plane target & lifecycle enforcement to PlaneGuard (Step 4).
    │
    ├─ STEP 3. Safely resolve requested plane target and lifecycle (pure lookup, fail-closed)
    │     - Safely extract `rawPlaneId = (request as { planeId?: unknown }).planeId`.
    │     - Safely derive lifecycle WITHOUT assuming valid `planeId` or trusting unvalidated fields:
    │         • if rawPlaneId === 'PLANE_1': read `(session as { plane1Lifecycle?: unknown }).plane1Lifecycle ?? 'BUILDING'`
    │         • if rawPlaneId === 'PLANE_2': read `session.plane2Lifecycle`
    │         • otherwise: `lifecycle = session.plane2Lifecycle` (or undefined; PlaneGuard rejects invalid planeId first)
    │     - Build `planeTarget = { planeId: rawPlaneId, lifecycle } as PlaneGuardTarget`.
    │
    ├─ STEP 4. PlaneGuard Authorization (READ_ONLY — NEVER bypassed)
    │     - Run `authorizePlaneOperation(planeTarget, 'READ_ONLY')` (`planeGuard.ts:187`).
    │     - If `!decision.allowed`:
    │         • INVALID_PLANE | INVALID_LIFECYCLE → REJECTED / INVALID_PLANE_TARGET
    │           (planeGuardErrorCode preserved, policy: validatedPolicy, evidenceKind: omitted)
    │         • PLANE_FIXED_READ_ONLY | UNKNOWN_CATEGORY | UNKNOWN_COMMAND → REJECTED / PLANE_ACCESS_DENIED
    │           (planeGuardErrorCode preserved, policy: validatedPolicy, evidenceKind: omitted)
    │     - If authorized (`PLANE_1/BUILDING`, `PLANE_2/BUILDING`, or `PLANE_2/FIXED`), proceed to Step 5.
    │
    ├─ STEP 5. Expected state-version check & remaining verification-boundary validations
    │     - 5a. Target plane session & state shape check (pure lookup `planeId === 'PLANE_1' ? session.plane1 : session.plane2`):
    │           validate `PlaneSession`, `geoState` (`domainProfile` in {'CYCLIC','CARTESIAN'}, finite `stateVersion`,
    │           function `getDerivedCartesianVertices`), and `auxState` (`Array.isArray(auxState.points)`, `Array.isArray(auxState.segments)`)
    │           → REJECTED / INVALID_SESSION (policy: validatedPolicy, evidenceKind: omitted)
    │     - 5b. Optimistic concurrency check:
    │           if `request.expectedStateVersion !== undefined && request.expectedStateVersion !== geoState.stateVersion`
    │           → REJECTED / CONCURRENCY_STATE_MISMATCH (policy: validatedPolicy, stateVersion: geoState.stateVersion, evidenceKind: omitted)
    │     - 5c. Build read-only Stage 2.1 input via `verificationInputFromState(geoState, auxState)`:
    │           • CYCLIC: canonical A..F, real referenceCircle, diagonalsConstructed lineage metadata
    │           • CARTESIAN: original v.id, NO referenceCircle fabricated
    │     - 5d. Canonical vertex ID hygiene (closes Stage 2.1 `.find()` gap without modifying Stage 2.1):
    │           • any canonical ID non-string or empty/whitespace → REJECTED / INVALID_VERTEX_IDS (policy: validatedPolicy, evidenceKind: omitted)
    │           • any duplicate canonical ID → REJECTED / DUPLICATE_VERTEX_IDS (policy: validatedPolicy, evidenceKind: omitted)
    │     - 5e. MV-03 explicit ID & alias resolution (only for `checkId === 'MV-03'`):
    │           • CYCLIC: if caller passed legacy alias 'P0'..'P3' AND `auxState.points` contains an item with that exact id
    │             → REJECTED / ALIAS_COLLISION (policy: validatedPolicy, evidenceKind: omitted);
    │             otherwise resolve via existing `mapCyclicVertexAlias(id, auxState)`
    │           • CARTESIAN: NO alias normalization (literal 'P0' stays 'P0')
    │           • check every resolved ID exists in `input.vertices` → if missing: REJECTED / MISSING_VERTEX_IDS
    │
    └─ STEP 6. Structural observation & Stage 2.1 mathematical verification (ONLY after ALL guards pass)
          - 6a. Structural observation: `TopologyGuard.validate(geoState)` inside `try/catch`
                → `structuralVerificationStatus` + `topologyReport?` (fallback `'NOT_VERIFIED'`, report omitted).
                Strictly separate from mathematical verification; `VALID` never overrides math outcome.
          - 6b. Delegate to frozen Stage 2.1 verifier inside `try/catch`:
                • 'MV-01' → `verifyOppositeAngles(input, validatedPolicy)` (2 results)
                • 'MV-02' → `verifyPtolemy(input, validatedPolicy)` (1 result)
                • 'MV-03' → `verifyInscribedAngles(input, resolvedChordIds, resolvedVertexIds, validatedPolicy)` (1 result)
                • Unexpected exception → REJECTED / VERIFICATION_RUNTIME_ERROR (policy: validatedPolicy, evidenceKind: omitted)
          - 6c. Return immutable `AgentEvaluatedVerificationResult`:
                • `requestOutcome: 'EVALUATED'`
                • `policy: validatedPolicy`
                • `evidenceKind: 'NUMERIC_CHECK'`
                • `isFormalProof: false`
                • `structuralVerificationStatus` + `topologyReport?`
                • `results`: unmodified Stage 2.1 `VerificationCheckResult[]`
                • `interpretations`: 1:1 `AgentCheckInterpretation[]` (each with `evidenceKind: 'NUMERIC_CHECK'`, `isFormalProof: false`)
                • NO `updatedSession`, `updatedGeometryState`, or `updatedAuxiliaryState`
```

*Invariant check:* No nested property of `session` is ever accessed before Step 1; `PlaneGuard` is never bypassed; Stage 2.1 mathematical functions are never executed if any guard in Steps 1–5 rejects.

---

## 4. Proposed Agent-Facing Request and Response Contracts

All additions are **strictly additive**; `AgentCommand`, `AgentExecutionResult`, `PlaneObservation`, `AgentObservation`, and Stage 2.1 `VerificationCheckResult` remain **unchanged**.

### 4.1 Request Contract

```ts
export type AgentVerificationPolicy = MathematicalApplicabilityPolicy;
// 'REQUIRE_CONCYCLIC' (default) | 'EVALUATE_DIRECT_CLAIM'

export interface AgentVerificationMetadata {
  readonly agentId: string;
  readonly intent?: string;
  readonly timestamp?: string;
}

export interface AgentVerificationRequestBase {
  readonly planeId: PlaneAddress;
  /** Default: 'REQUIRE_CONCYCLIC'. */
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

### 4.2 Closed Error-Code Union (`[ARCHITECTURAL CONTRACT]`)

```ts
export type AgentVerificationErrorCode =
  | 'INVALID_SESSION'
  | 'INVALID_PLANE_TARGET'
  | 'PLANE_ACCESS_DENIED'
  | 'CONCURRENCY_STATE_MISMATCH'
  | 'INVALID_VERTEX_IDS'
  | 'DUPLICATE_VERTEX_IDS'
  | 'ALIAS_COLLISION'
  | 'MISSING_VERTEX_IDS'
  | 'INVALID_VERIFICATION_REQUEST'
  | 'VERIFICATION_RUNTIME_ERROR';
```

*Why `VERIFICATION_RUNTIME_ERROR` is included:* if a corrupted runtime object causes Stage 2.1 to throw unexpectedly despite shape checks, returning a deterministic closed code is safer than crashing or emitting an unguarded error. *Why `INVALID_EXECUTION_CONTEXT` from Revision 1 was removed:* it overlapped with `INVALID_SESSION`; unifying malformed session / `geoState` / `auxState` under `INVALID_SESSION` keeps the closed union tighter and unambiguous. *Why `AMBIGUOUS_VERTEX_SELECTION` is NOT in `AgentVerificationErrorCode`:* it is an **evaluated** Stage 2.1 `ApplicabilityReasonCode` (`requestOutcome: 'EVALUATED'`, `status: 'NOT_APPLICABLE'`, see Section 7.2) so there is zero double-classification between request rejections and mathematical applicability outcomes.

### 4.3 Response Contract (`[ARCHITECTURAL CONTRACT]`)

A type-safe **discriminated union** (`requestOutcome: 'EVALUATED' | 'REJECTED'`) ensures at compile time that:
- `policy` is a validated `AgentVerificationPolicy` on `EVALUATED`, and `AgentVerificationPolicy | null` on `REJECTED` (returning `null` whenever `policy` is invalid/unknown or not yet established — never silently substituting a default for an invalid caller-supplied policy);
- `evidenceKind: 'NUMERIC_CHECK'` is present **only** on `EVALUATED` results and **absent** (`evidenceKind?: never`, omitted at runtime) on `REJECTED` results, so a rejected request can never imply that mathematical evaluation occurred.

```ts
export type AgentVerificationRequestOutcome = 'EVALUATED' | 'REJECTED';

export type AgentEpistemicOutcome =
  | 'THEOREM_INSTANCE_NUMERICALLY_CHECKED'
  | 'DIRECT_CLAIM_NUMERICALLY_MATCHED'
  | 'FAILED_NUMERIC_CHECK'
  | 'THEOREM_NOT_APPLICABLE'
  | 'INCONCLUSIVE_NUMERIC_RESULT';

export interface AgentCheckInterpretation {
  readonly checkId: MathematicalCheckId;
  readonly claimLabel: string;
  readonly status: MathematicalCheckStatus;
  readonly epistemicOutcome: AgentEpistemicOutcome;
  /** Literal constant — NEVER configurable, NEVER true. */
  readonly isFormalProof: false;
  readonly theoremPreconditionsSatisfied: boolean;
  readonly evaluationKind: MathematicalEvaluationKind;
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly reasonCode?: ApplicabilityReasonCode;
  readonly summary: string;
}

export interface AgentEvaluatedVerificationResult {
  readonly requestOutcome: 'EVALUATED';
  readonly planeId: PlaneAddress;
  readonly lifecycle: 'BUILDING' | 'FIXED';
  readonly checkId: MathematicalCheckId;
  /** Actual validated policy used for mathematical verification (never null). */
  readonly policy: AgentVerificationPolicy;
  readonly stateVersion: number;
  readonly domainProfile: 'CYCLIC' | 'CARTESIAN';
  readonly errorCode?: undefined;
  readonly planeGuardErrorCode?: undefined;
  readonly message: string;
  /** Structural validation from TopologyGuard ONLY — NEVER named `verificationStatus`. */
  readonly structuralVerificationStatus: StructuralVerificationStatus;
  readonly topologyReport?: TopologyReport;
  /** Unmodified Stage 2.1 results (each preserves evidenceKind: 'NUMERIC_CHECK'). */
  readonly results: readonly VerificationCheckResult<any>[];
  /** 1:1 epistemic interpretation aligned with `results`. */
  readonly interpretations: readonly AgentCheckInterpretation[];
  /** Present ONLY when mathematical verification actually executed. */
  readonly evidenceKind: 'NUMERIC_CHECK';
  /** Literal constant — NEVER configurable, NEVER true. */
  readonly isFormalProof: false;
}

export interface AgentRejectedVerificationResult {
  readonly requestOutcome: 'REJECTED';
  readonly planeId: PlaneAddress | null;
  readonly lifecycle?: 'BUILDING' | 'FIXED';
  readonly checkId: MathematicalCheckId | null;
  /** Validated policy ONLY if established prior to rejection; null if invalid/unknown/unestablished. */
  readonly policy: AgentVerificationPolicy | null;
  readonly stateVersion?: number;
  readonly domainProfile?: 'CYCLIC' | 'CARTESIAN';
  /** Closed deterministic rejection code. */
  readonly errorCode: AgentVerificationErrorCode;
  /** Optional underlying PlaneGuard code when errorCode is INVALID_PLANE_TARGET or PLANE_ACCESS_DENIED. */
  readonly planeGuardErrorCode?: PlaneGuardErrorCode;
  readonly message: string;
  /** Omitted on REJECTED (structural observation runs only in Step 6 after all guards pass). */
  readonly structuralVerificationStatus?: StructuralVerificationStatus;
  readonly topologyReport?: TopologyReport;
  readonly results: readonly [];
  readonly interpretations: readonly [];
  /** Explicitly absent on REJECTED — mathematical verification was NOT completed. */
  readonly evidenceKind?: never;
  /** Literal constant — NEVER configurable, NEVER true. */
  readonly isFormalProof: false;
}

export type AgentVerificationResult =
  | AgentEvaluatedVerificationResult
  | AgentRejectedVerificationResult;
```

**Exact `policy` and `evidenceKind` rules:**
1. **`requestOutcome: 'EVALUATED'`:** `policy` is the exact validated `AgentVerificationPolicy` used; `evidenceKind` is `'NUMERIC_CHECK'` on the outer result, and every item inside `results` and `interpretations` retains `evidenceKind: 'NUMERIC_CHECK'`.
2. **`requestOutcome: 'REJECTED'` due to invalid/unknown `policy` (or prior to establishing a valid policy, e.g., Step 1 `INVALID_SESSION`):** `policy` is `null` (never substitute `'REQUIRE_CONCYCLIC'` for an invalid caller-supplied policy!); `evidenceKind` property is omitted from the returned object (`!('evidenceKind' in result)`).
3. **`requestOutcome: 'REJECTED'` after a valid `policy` was established in Step 2:** `policy` is that validated `AgentVerificationPolicy`; `evidenceKind` property is still omitted from the returned object (`results: []`, `interpretations: []`).

**Illustrative contract examples:**

*Evaluated result (e.g., `MV-02` `PASS`):*
```json
{
  "requestOutcome": "EVALUATED",
  "planeId": "PLANE_1",
  "lifecycle": "BUILDING",
  "checkId": "MV-02",
  "policy": "REQUIRE_CONCYCLIC",
  "stateVersion": 3,
  "domainProfile": "CYCLIC",
  "structuralVerificationStatus": "VALID",
  "results": [ { "checkId": "MV-02", "status": "PASS", "evidenceKind": "NUMERIC_CHECK" } ],
  "interpretations": [ { "epistemicOutcome": "THEOREM_INSTANCE_NUMERICALLY_CHECKED", "isFormalProof": false, "evidenceKind": "NUMERIC_CHECK" } ],
  "evidenceKind": "NUMERIC_CHECK",
  "isFormalProof": false
}
```

*Rejected due to invalid policy (note `policy: null` and NO `evidenceKind`):*
```json
{
  "requestOutcome": "REJECTED",
  "planeId": "PLANE_1",
  "checkId": "MV-01",
  "policy": null,
  "errorCode": "INVALID_VERIFICATION_REQUEST",
  "message": "Invalid verification policy: expected 'REQUIRE_CONCYCLIC' or 'EVALUATE_DIRECT_CLAIM'.",
  "results": [],
  "interpretations": [],
  "isFormalProof": false
}
```

*Rejected due to `DUPLICATE_VERTEX_IDS` after valid policy (note `policy: "REQUIRE_CONCYCLIC"` and NO `evidenceKind`):*
```json
{
  "requestOutcome": "REJECTED",
  "planeId": "PLANE_1",
  "lifecycle": "BUILDING",
  "checkId": "MV-02",
  "policy": "REQUIRE_CONCYCLIC",
  "stateVersion": 1,
  "domainProfile": "CARTESIAN",
  "errorCode": "DUPLICATE_VERTEX_IDS",
  "message": "Canonical vertices contain duplicate vertex ID 'v1'.",
  "results": [],
  "interpretations": [],
  "isFormalProof": false
}
```

**Mandatory epistemic contract:** `PASS` means **numerical agreement within the documented scale-aware tolerance**, **NOT** a formal mathematical proof. `isFormalProof: false` is a non-configurable TypeScript literal on both `AgentVerificationResult` and every `AgentCheckInterpretation`.

---

## 5. Mapping of `MV-01`, `MV-02`, and `MV-03`

| `checkId` | Required Request Fields | Boundary Guards Before Stage 2.1 | Stage 2.1 Call (Unchanged) | `results.length` | Preserved Stage 2.1 Fields |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `'MV-01'` | `planeId` (opt: `policy`, `expectedStateVersion`, `metadata`) | Session shape, PlaneGuard `READ_ONLY`, `stateVersion`, unique non-empty canonical IDs | `verifyOppositeAngles(input, policy)` | `2` (`OPPOSITE_ANGLES_AC`, `OPPOSITE_ANGLES_BD`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `computedLeft`, `computedRight`, `residual`, `tolerance`, `inputs.vertexAngle{1,2}{Rad,Deg}`, `diagnosticMessage` |
| `'MV-02'` | `planeId` (opt: `policy`, `expectedStateVersion`, `metadata`) | Session shape, PlaneGuard `READ_ONLY`, `stateVersion`, unique non-empty canonical IDs | `verifyPtolemy(input, policy)` | `1` (`PTOLEMY_EQUALITY`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `computedLeft`, `computedRight`, `residual`, `tolerance` (`length_sq`), `inputs.lengths`, `inputs.diagonalsConstructed` (lineage metadata only), `diagnosticMessage` |
| `'MV-03'` | `planeId`, `chordIds: [p, q]`, `vertexIds: [v1, v2]` (opt: `policy`, `expectedStateVersion`, `metadata`) | All above + 2-tuple string validation + `CYCLIC`-only alias resolution with `auxState.points` `ALIAS_COLLISION` rejection + canonical membership check (`MISSING_VERTEX_IDS`) | `verifyInscribedAngles(input, resolvedChordIds, resolvedVertexIds, policy)` | `1` (`EQUAL_INSCRIBED_ANGLES_ON_CHORD`) | `status`, `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind`, `reasonCode`, `inputs.arcRelation`, `inputs.arcClass`, `inputs.orientationSign{1,2}`, `inputs.angle{1,2}{Rad,Deg}`, `computedLeft`, `computedRight`, `residual`, `tolerance` (`rad`), `diagnosticMessage` |

**Vertex count policy:** For `MV-01`/`MV-02`, if `vertices.length < 4` or `vertices.length > 4`, Stage 2.1 handles it unchanged (`INVALID_VERTEX_COUNT` or `AMBIGUOUS_VERTEX_SELECTION` with `status: 'NOT_APPLICABLE'`). No automatic 4-vertex subset selection is performed.

**`CARTESIAN` vs. `CYCLIC`:** `CYCLIC` passes real `referenceCircle` and canonical IDs `A..D` (with collision-guarded legacy `P0..P3 → A..D` on `MV-03` input only). `CARTESIAN` omits `referenceCircle` (no fake circle), keeps original `v.id`, and performs **zero** alias conversion (literal `'P0'` stays `'P0'`).

---

## 6. PlaneGuard and Read-Only Execution Considerations

- `[VERIFIED IN REPO]` `authorizePlaneOperation(target, 'READ_ONLY')` (`planeGuard.ts:187`) explicitly supports non-command operations and runs at **Step 4** (strictly **after** validating `session` is a non-null object in Step 1, basic `request` shape/`policy`/`checkId` in Step 2, and safely resolving `planeTarget` in Step 3, and strictly **before** Step 5 state/ID checks and Step 6 structural/mathematical execution).
  - `PLANE_1 / BUILDING` → **ALLOWED**
  - `PLANE_2 / BUILDING` → **ALLOWED**
  - `PLANE_2 / FIXED` → **ALLOWED**
  - `PLANE_1 / FIXED` → **REJECTED** (`INVALID_PLANE_TARGET`, `planeGuardErrorCode: 'INVALID_LIFECYCLE'`)
  - Missing/invalid `planeId` or `lifecycle` → **REJECTED** (`INVALID_PLANE_TARGET`, `planeGuardErrorCode: 'INVALID_PLANE' | 'INVALID_LIFECYCLE'`)
  - Policy denial (`PLANE_FIXED_READ_ONLY`, `UNKNOWN_CATEGORY`, `UNKNOWN_COMMAND`) → **REJECTED** (`PLANE_ACCESS_DENIED`, `planeGuardErrorCode`)
- Zero edits to `planeGuard.ts` are required.
- Structural `TopologyGuard.validate(geoState)` runs at Step 6a inside `try/catch` (matching `createPlaneObservation` at `agentInterface.ts:160-167`), setting `structuralVerificationStatus = 'NOT_VERIFIED'` and omitting `topologyReport` if it throws. A structural `VALID` status **never** overrides a mathematical `NOT_APPLICABLE`, `FAIL`, or `INCONCLUSIVE`.

---

## 7. Complete Closed Error-Code and Epistemic-State Specification

### 7.1 Exhaustive Closed Code Table (All Requested Codes + Safeguard)

| Code | Step | Triggering Condition | Math Executed? | Agent-Facing Outcome (`policy`, `evidenceKind`) | Retryable? |
| :--- | :---: | :--- | :---: | :--- | :--- |
| `INVALID_SESSION` | 1 or 5a | `session` missing/non-object (Step 1), OR target `PlaneSession`/`geoState`/`auxState` malformed (Step 5a). | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `interpretations: []`, `evidenceKind` **omitted**; `policy: null` at Step 1 (or validated `policy` at Step 5a) | No (repair session/context first) |
| `INVALID_VERIFICATION_REQUEST` | 2 | `request` missing/non-object, invalid/unknown `policy`, unknown `checkId`, or missing/wrong-length `chordIds`/`vertexIds` tuple on `MV-03`. | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `interpretations: []`, `evidenceKind` **omitted**; `policy: null` when `request` or `policy` invalid (else validated `policy`) | No (fix request payload) |
| `INVALID_VERTEX_IDS` | 2 or 5d | Non-string/empty/whitespace ID in `MV-03` tuples (Step 2) OR in canonical vertices (Step 5d). | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No (fix IDs / state) |
| `INVALID_PLANE_TARGET` | 4 | `PlaneGuard` returns `INVALID_PLANE` or `INVALID_LIFECYCLE` (missing/bad `planeId`, bad `lifecycle`, or forbidden `PLANE_1 / FIXED`). | **No** | `requestOutcome: 'REJECTED'`, `planeGuardErrorCode` set, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No (fix plane target) |
| `PLANE_ACCESS_DENIED` | 4 | `PlaneGuard` denies authorization (`PLANE_FIXED_READ_ONLY`, `UNKNOWN_CATEGORY`, `UNKNOWN_COMMAND`). Fail-closed guard for future policy changes. | **No** | `requestOutcome: 'REJECTED'`, `planeGuardErrorCode` set, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No (under same policy) |
| `CONCURRENCY_STATE_MISMATCH` | 5b | `request.expectedStateVersion !== undefined` and differs from `geoState.stateVersion`. | **No** | `requestOutcome: 'REJECTED'`, current `stateVersion` populated, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | **Yes** (re-read observation and retry with current version) |
| `DUPLICATE_VERTEX_IDS` | 5d | Two or more canonical vertices share the same `id` (closes Stage 2.1 `.find()` ambiguity). | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No (fix canonical vertex IDs) |
| `ALIAS_COLLISION` | 5e | On `CYCLIC` `MV-03`, caller passes legacy alias `P0`–`P3` while `auxState.points` contains an auxiliary point literally owning that ID. | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No with same alias (retry with canonical `A`–`D`) |
| `MISSING_VERTEX_IDS` | 5e | On `MV-03`, one or more requested (post-alias) IDs are not present in canonical vertices. *(Stage 2.1 `'MISSING_ENTITY_IDS'` stays untouched for direct Stage 2.1 callers.)* | **No** | `requestOutcome: 'REJECTED'`, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | No with same ID (retry with existing canonical ID) |
| `VERIFICATION_RUNTIME_ERROR` | 6b | Unexpected exception thrown inside Stage 2.1 call despite validated inputs. | **Aborted** | `requestOutcome: 'REJECTED'`, `results: []`, `evidenceKind` **omitted**, `policy`: validated `policy` | Conditional (inspect diagnostic/state integrity) |
| `AMBIGUOUS_VERTEX_SELECTION` *(delegated)* | 6b | `results[i].applicability.reasonCode`: `MV-01` or `MV-02` invoked when canonical vertex count `N > 4` (no automatic subset selection). | **Stage 2.1 precondition gate only** (equality skipped) | `requestOutcome: 'EVALUATED'`, `evidenceKind: 'NUMERIC_CHECK'`, `policy`: validated `policy`, `results[i].status: 'NOT_APPLICABLE'`, `epistemicOutcome: 'THEOREM_NOT_APPLICABLE'` | No on same geometry (requires explicit 4-vertex configuration) |

*Other Stage 2.1 `ApplicabilityReasonCode` values passed through unchanged inside `requestOutcome: 'EVALUATED'` (`results[i].applicability.reasonCode`):* `INVALID_VERTEX_COUNT`, `NON_FINITE_COORDINATE`, `COINCIDENT_VERTICES`, `DEGENERATE_OR_COLLINEAR`, `SELF_INTERSECTING_OR_NON_CONVEX`, `INVALID_DECLARED_CIRCLE`, `NOT_CONCYCLIC`, `OPPOSITE_ARCS`, `OPPOSITE_HALF_PLANES`, `COLLINEAR_WITH_CHORD`, `ILL_CONDITIONED_NUMERICS` (plus `MISSING_ENTITY_IDS` if Stage 2.1 is invoked directly).

### 7.2 Mandatory 5-Way Epistemic Mapping (`AgentEpistemicOutcome`)

| Stage 2.1 `status` | `policy` | `theoremPreconditionsSatisfied` | → `epistemicOutcome` | `isFormalProof` |
| :--- | :--- | :---: | :--- | :---: |
| `'PASS'` | `'REQUIRE_CONCYCLIC'` | `true` | `THEOREM_INSTANCE_NUMERICALLY_CHECKED` | `false` |
| `'PASS'` | `'EVALUATE_DIRECT_CLAIM'` | `true` or `false` | `DIRECT_CLAIM_NUMERICALLY_MATCHED` | `false` |
| `'FAIL'` | either | `true` or `false` | `FAILED_NUMERIC_CHECK` | `false` |
| `'NOT_APPLICABLE'` | either | `false` | `THEOREM_NOT_APPLICABLE` | `false` |
| `'INCONCLUSIVE'` | either | `false` | `INCONCLUSIVE_NUMERIC_RESULT` | `false` |

---

## 8. Updated Integration Test Matrix (`remix2/tests/agentMathematicalVerification.test.ts`)

### 8.1 Mandatory Integration Tests (`IT-01..IT-21`)

| ID | Scenario | Expected Outcome | Invariant Tested |
| :--- | :--- | :--- | :--- |
| IT-01 | **Target-plane & non-target-plane deep-freeze non-mutation test** (deep-freeze `session`, `plane1.geoState`, `plane1.auxState`, `plane2.geoState`, `plane2.auxState` where safe, plus any attached measurements/checkpoints; for **both** `PLANE_1` and `PLANE_2` (`BUILDING` and `FIXED`) calls running `MV-01`, `MV-02`, `MV-03`: capture **the actual target plane's** AND **the non-target plane's** `geoState` ref, `auxState` ref, deep contents, `stateVersion`, and `GeometryStateSnapshot` before & after) | Every call completes without `TypeError`; on **every** target plane (`PLANE_1` and `PLANE_2`) AND non-target plane: `after.geoState === before.geoState`, `after.auxState === before.auxState`, deep content equal, `stateVersion` unchanged, `diffGeometrySnapshots` reports zero deltas, no checkpoint/measurement mutation, no `updatedSession`/`updatedGeometryState`/`updatedAuxiliaryState` fields in result, `evidenceKind === 'NUMERIC_CHECK'` | Formal pure read-only non-mutation invariant across target and non-target planes |
| IT-02 | **Repeated identical requests determinism** (call twice for `MV-01`, `MV-02`, `MV-03`) | `assert.deepStrictEqual(res1, res2)` with zero hidden caching side effects | Deterministic, side-effect-free execution |
| IT-03 | **`PLANE_1 / BUILDING`** authorization (`MV-01` on asymmetric `CYCLIC`) | `requestOutcome='EVALUATED'`, `policy='REQUIRE_CONCYCLIC'`, `evidenceKind='NUMERIC_CHECK'`, 2 results (`A_C`, `B_D`) `PASS`, `THEOREM_INSTANCE_NUMERICALLY_CHECKED`, `isFormalProof=false` | `PLANE_1 / BUILDING` allowed + full Stage 2.1 epistemic preservation |
| IT-04 | **`PLANE_2 / BUILDING`** authorization (`MV-02` on `CYCLIC`) | `requestOutcome='EVALUATED'`, `policy='REQUIRE_CONCYCLIC'`, `evidenceKind='NUMERIC_CHECK'`, `PASS`, `diagonalsConstructed` metadata preserved, `isFormalProof=false` | `PLANE_2 / BUILDING` allowed + coordinate diagonals without DAG requirement |
| IT-05 | **`PLANE_2 / FIXED`** authorization (`MV-02` on frozen reference plane without constructed diagonals) | Allowed by `PlaneGuard` `READ_ONLY`; `requestOutcome='EVALUATED'`, `evidenceKind='NUMERIC_CHECK'`, `PASS`, `diagonalsConstructed={AC:false, BD:false}` | `PLANE_2 / FIXED` permits pure read-only math verification |
| IT-06 | **Invalid plane target** (invalid `planeId`, missing `planeId`, `PLANE_1 / FIXED` lifecycle) | `requestOutcome='REJECTED'`, `errorCode='INVALID_PLANE_TARGET'`, `planeGuardErrorCode` set (`INVALID_PLANE` / `INVALID_LIFECYCLE`), `policy` validated (never invalid), `evidenceKind` absent (`!('evidenceKind' in res)`), `results=[]` | Fail-closed `PlaneGuard` target validation after Step 1–3 |
| IT-07 | **State-version mismatch vs. match** (`expectedStateVersion` stale vs. current, alongside structural observation) | Stale → `REJECTED`, `errorCode='CONCURRENCY_STATE_MISMATCH'`, current `stateVersion` reported, `evidenceKind` absent, `results=[]`. Match → `EVALUATED`, `evidenceKind='NUMERIC_CHECK'` | Optimistic concurrency guard (retryable mismatch) |
| IT-08 | **Invalid/incomplete session or request** (`null` session at Step 1; missing `auxState` at Step 5a; unknown `checkId`; invalid `policy`) | `null` session → `REJECTED / INVALID_SESSION`, `policy=null`, `evidenceKind` absent; missing `auxState` → `REJECTED / INVALID_SESSION`, `evidenceKind` absent; invalid `policy` → `REJECTED / INVALID_VERIFICATION_REQUEST`, **`policy=null`** (no silent default), **`evidenceKind` absent**; unknown `checkId` → `REJECTED / INVALID_VERIFICATION_REQUEST`, `evidenceKind` absent. Never throws or accesses nested fields on `null` | Unambiguous Step 1→2→4→5 safety + honest `policy`/`evidenceKind` on rejections |
| IT-09 | **Duplicate `CARTESIAN` canonical vertex IDs** | `REJECTED`, `errorCode='DUPLICATE_VERTEX_IDS'`, `evidenceKind` absent, `results=[]` (Stage 2.1 `.find()` not called) | Boundary protection against silent duplicate ID resolution |
| IT-10 | **Empty / whitespace canonical vertex IDs** | `REJECTED`, `errorCode='INVALID_VERTEX_IDS'`, `evidenceKind` absent, `results=[]` | Boundary hygiene for vertex IDs |
| IT-11 | **`CYCLIC` alias collision** (auxiliary point literally named `'P0'`..`'P3'`, caller passes `'P0'` in `MV-03`) | `REJECTED`, `errorCode='ALIAS_COLLISION'`, `evidenceKind` absent, `results=[]` | Fail-closed alias collision guard (no silent misdirection) |
| IT-12 | **`CARTESIAN` literal `'P0'` identifier** (canonical vertex literally named `'P0'`, no alias conversion) | `MV-03` with `chordIds: ['P0', ...]` succeeds (`EVALUATED`, `PASS`, `evidenceKind='NUMERIC_CHECK'`) using literal `'P0'`, while requesting `'A'` when only `'P0'` exists yields `REJECTED / MISSING_VERTEX_IDS` with `evidenceKind` absent | `CARTESIAN` never applies `CYCLIC` alias normalization |
| IT-13 | **Explicit `MV-03` identifier validation** (missing `chordIds`, non-2-tuple `vertexIds`, empty string ID, unresolved ID) | Missing/wrong-length → `INVALID_VERIFICATION_REQUEST`; empty string → `INVALID_VERTEX_IDS`; unresolved → `MISSING_VERTEX_IDS` (`REJECTED`, `evidenceKind` absent, `results=[]`) | Explicit ID contract with zero defaulting |
| IT-14 | **`CYCLIC` `MV-03` valid major arc + safe legacy aliases** (`['A','B']`/`['C','D']` and `['P0','P1']`/`['P2','P3']` with no aux collision) | `EVALUATED`, `PASS`, `evidenceKind='NUMERIC_CHECK'`, `SAME_ARC`, `MAJOR_ARC`, canonical IDs returned, `isFormalProof=false` | Safe `CYCLIC` alias normalization & Stage 2.1 pass-through |
| IT-15 | **`MV-03` opposite arcs / diameter** (`['A','C']`, `['B','D']` under **both** policies) | `EVALUATED`, `evidenceKind='NUMERIC_CHECK'`, `status='NOT_APPLICABLE'`, `reasonCode='OPPOSITE_ARCS'`, `THEOREM_NOT_APPLICABLE` (no false `PASS`) | Opposite-arc rejection preserved |
| IT-16 | **`N > 4` ambiguity** (5-vertex pentagon on `MV-01` and `MV-02`) | `EVALUATED`, `evidenceKind='NUMERIC_CHECK'`, `status='NOT_APPLICABLE'`, `reasonCode='AMBIGUOUS_VERTEX_SELECTION'`, `THEOREM_NOT_APPLICABLE` | No automatic 4-vertex subset selection |
| IT-17 | **Structural `VALID` with mathematical `NOT_APPLICABLE`** (convex non-cyclic `CARTESIAN` rhombus under `REQUIRE_CONCYCLIC`) | `structuralVerificationStatus='VALID'` AND `results[i].status='NOT_APPLICABLE'`, `reasonCode='NOT_CONCYCLIC'`, `THEOREM_NOT_APPLICABLE` | Strict separation of `TopologyGuard` vs. mathematical verification |
| IT-18 | **Non-cyclic `CARTESIAN` under `EVALUATE_DIRECT_CLAIM`** (rhombus `60°/120°`) | `EVALUATED`, `policy='EVALUATE_DIRECT_CLAIM'`, `evidenceKind='NUMERIC_CHECK'`, `status='FAIL'`, `FAILED_NUMERIC_CHECK`, `theoremPreconditionsSatisfied=false`, real `residual` & `tolerance`, `isFormalProof=false` | Direct claim failure separated from theorem applicability |
| IT-19 | **Direct claim matching numerically** (`CARTESIAN` square without `referenceCircle`, `EVALUATE_DIRECT_CLAIM`) | `EVALUATED`, `policy='EVALUATE_DIRECT_CLAIM'`, `evidenceKind='NUMERIC_CHECK'`, `status='PASS'`, `DIRECT_CLAIM_NUMERIC_MATCHED`, `isFormalProof=false` | Direct match never presented as formal proof |
| IT-20 | **Ill-conditioned geometry** (high-offset `(1e12, 1e12)` square) | `EVALUATED`, `evidenceKind='NUMERIC_CHECK'`, `status='INCONCLUSIVE'`, `reasonCode='ILL_CONDITIONED_NUMERICS'`, `INCONCLUSIVE_NUMERIC_RESULT`, `isFormalProof=false` | Numerical uncertainty surfaced honestly |
| IT-21 | **Preservation of all Stage 2.1 epistemic fields & regression check** | Assert `theoremPreconditionsSatisfied`, `evaluationKind`, `evidenceKind: 'NUMERIC_CHECK'`, `reasonCode`, `residual`, `tolerance`, `diagnosticMessage`, and literal `isFormalProof: false` on both outer and inner objects; verify `evidenceKind` absent on all `REJECTED` cases; existing `agentInterface.test.ts` & `planeGuardAndQueryDistance.test.ts` (23 commands) pass unchanged | Full epistemic fidelity & zero regression |

### 8.2 `test:r2` Aggregation Scope (`[VERIFIED IN REPO]` / `[DECISION — ACCEPTED]`)

- Current `package.json:16` `scripts["test:r2"]`: **29** tests listed, **34** files on disk.
- During the **later authorized implementation**, `package.json` may be modified **solely** to append:
  1. `&& tsx remix2/tests/mathematicalVerification.test.ts`
  2. `&& tsx remix2/tests/agentMathematicalVerification.test.ts`
- The 4 pre-existing orphan tests (`agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`) MUST **not** be added without a separate audit.
- `package.json` is **NOT** modified during this design revision.

---

## 9. Exact List of Proposed Files for Future Stage 2.2 Implementation

| Category | File | Proposed Action | Why Necessary | Existing Behavior Preserved |
| :--- | :--- | :--- | :--- | :--- |
| **Production** | `remix2/src/research/agentInterface.ts` | Modify (strictly additive) | Add closed `AgentVerificationErrorCode`, `AgentVerificationRequest`, `AgentVerificationResult`, `AgentEpistemicOutcome`, `AgentCheckInterpretation`, and `verifyPlaneMathematics(session, request)`. Automatically re-exported by `remix2/src/research/index.ts:26`. | All existing exports (`AgentCommand`, `AgentExecutionResult`, `PlaneObservation`, `dispatchAgentCommand`, `createPlaneObservation`, `getResearchSessionObservation`, `normalizeCyclicVertexAliases`) untouched. |
| **Test** | `remix2/tests/agentMathematicalVerification.test.ts` | New file | Implement `IT-01..IT-21` covering non-mutation, determinism, PlaneGuard matrix, closed error codes, alias/duplicate/empty/literal-`P0` IDs, `N > 4`, structural vs. math separation, ill-conditioning, and epistemic preservation. | Existing tests untouched. |
| **Config** | `package.json` | Modify line 16 only | Append **only** `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts` to `scripts["test:r2"]`. | All other scripts, deps, and 4 orphan tests untouched. |

**Explicitly NOT modified:** `remix2/src/research/mathematicalVerification.ts` (Stage 2.1 frozen), `research/index.ts`, `planeGuard.ts`, `semanticCommands.ts`, `commandDispatcher.ts`, `snapshotDiff.ts`, `structuralPassport.ts`, `geometryCore.ts`, `topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, UI modules, PGS gateway modules, and the 4 orphan tests.

---

## 10. Risks, Remaining Questions, and Out-of-Scope Items

### 10.1 Risks & Mitigations
- **Careless consumer ignores `isFormalProof: false`:** mitigated by removing any `success` boolean, requiring `requestOutcome` + `epistemicOutcome`, and checking all fields in `IT-21`.
- **Structural vs. mathematical status confusion:** mitigated by naming the outer structural field `structuralVerificationStatus` (never `verificationStatus`) and testing `VALID` + `NOT_APPLICABLE` coexistence in `IT-17`.
- **Silent duplicate ID match inside Stage 2.1 `.find()`:** mitigated by `DUPLICATE_VERTEX_IDS` / `INVALID_VERTEX_IDS` boundary checks before delegating to Stage 2.1 (`IT-09`, `IT-10`).
- **Hidden mutation through helpers:** mitigated by pure lookup, type-level omission of `updated*` fields, and mandatory deep-freeze + ref/deep equality test (`IT-01`).
- **Legacy UI/PGS divergence:** documented separately under `LEGACY_MATHEMATICAL_PRESENTATION_RISKS` in `MATHEMATICAL_VERIFICATION_DESIGN.md`; out of scope for Stage 2.2.

### 10.2 Remaining Unresolved Questions
**None blocking.** All 5 open questions from Revision 1 have been resolved and accepted via the independent Grok audit and user instruction (Section 2.3). One minor implementation detail to keep consistent during coding: confirm exact field `planeGuardErrorCode?: PlaneGuardErrorCode` on `AgentVerificationResult` (keeps exact PlaneGuard traceability while keeping the top-level `errorCode` union closed to 10 codes).

### 10.3 Out of Scope
- Modifying Stage 2.1 algorithms (`mathematicalVerification.ts`).
- Detached-snapshot verification entry point.
- Automatic subset selection for `N > 4`.
- Adding a 24th `SemanticCommandType`.
- Connecting the 4 pre-existing orphan tests.
- UI/PGS synchronization, Stage 2.3, Stage 3, Batch B2, Batch C, MCP/API transport, or commit/push.

---

## 11. Explicit Implementation Sequence (Awaiting User Authorization)

1. Add closed Stage 2.2 contracts and `verifyPlaneMathematics` to `remix2/src/research/agentInterface.ts`. Verify `tsc -p remix2/tsconfig.json --noEmit`.
2. Create `remix2/tests/agentMathematicalVerification.test.ts` implementing `IT-01..IT-21`. Verify `npx tsx remix2/tests/agentMathematicalVerification.test.ts`.
3. Update `package.json` line 16 `scripts["test:r2"]` to append **only** `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts`.
4. Run full verification gate (`lint_applet`, `compile_applet`, `npm run build:r2`, and safe in-memory suite including `agentInterface.test.ts`, `planeGuardAndQueryDistance.test.ts`, `mathematicalVerification.test.ts`, `agentMathematicalVerification.test.ts`). Explicitly report FS tests and 4 orphan tests if not run.
5. Stop for independent review before committing or advancing stages.

---

**Final Status:** `STAGE_2_2_DESIGN_REVISION_2_1A_COMPLETE`
