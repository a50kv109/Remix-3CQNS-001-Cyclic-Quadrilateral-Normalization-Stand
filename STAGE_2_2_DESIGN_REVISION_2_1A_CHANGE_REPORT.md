# STAGE 2.2 — Design Revision 2.1a Change Report

**Date:** 2026-12-21  
**Mode:** `STRICT READ-ONLY DESIGN REVISION` (documentation only; zero source, test, or `package.json` edits)  
**Modified Documents:**
1. `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` (Revision 2 → Revision 2.1a)
2. `STAGE_2_2_DESIGN_REVISION_SUMMARY.md` (updated for Revision 2.1a)
3. `STAGE_2_2_DESIGN_REVISION_2_1A_CHANGE_REPORT.md` (this report)

---

## 1. Exact Sections Changed

- **`STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md`:**
  - Document Header & **Section 1 (Executive Summary)**
  - **Section 3.2 (Authoritative Validation and Execution Sequence)**
  - **Section 4.3 (Response Contract)**
  - **Section 6 (PlaneGuard and Read-Only Execution Considerations)** & **Section 7.1 (Exhaustive Closed Code Table)**
  - **Section 8.1 (`IT-01..IT-21` Integration Test Matrix)** & **Final Status**
- **`STAGE_2_2_DESIGN_REVISION_SUMMARY.md`:**
  - Updated Title/Header, **Section 2**, **Section 3**, **Section 4**, **Section 6**, and **Final Status**.

---

## 2. Before / After Contract Differences & Resolutions of the 4 Corrections

### Correction 1: `policy` field on rejected requests
- **Before (Revision 2):**
  ```ts
  readonly policy: AgentVerificationPolicy;
  ```
  Even on `INVALID_VERIFICATION_REQUEST` caused by an unknown/invalid caller `policy`, the rejected result type forced `AgentVerificationPolicy`.
- **After (Revision 2.1a):**
  - `AgentEvaluatedVerificationResult` (`requestOutcome: 'EVALUATED'`): `readonly policy: AgentVerificationPolicy;` (the exact validated policy used).
  - `AgentRejectedVerificationResult` (`requestOutcome: 'REJECTED'`): `readonly policy: AgentVerificationPolicy | null;`
    - Returns `null` when `policy` is invalid/unknown or when rejection happens prior to establishing a valid policy (Step 1 `INVALID_SESSION`, invalid/non-object `request`). Never substitutes default `'REQUIRE_CONCYCLIC'` for an invalid caller-supplied policy.
    - Returns the validated `AgentVerificationPolicy` when established in Step 2 prior to a later rejection (Steps 2–6b).

### Correction 2: `evidenceKind` distinction between `EVALUATED` and `REJECTED`
- **Before (Revision 2):**
  ```ts
  readonly evidenceKind: 'NUMERIC_CHECK';
  ```
  Unconditionally declared on every `AgentVerificationResult`, including `REJECTED` (`results: []`) where math verification never executed.
- **After (Revision 2.1a):**
  - Type-safe **discriminated union** (`AgentVerificationResult = AgentEvaluatedVerificationResult | AgentRejectedVerificationResult`):
    - On `'EVALUATED'`: `readonly evidenceKind: 'NUMERIC_CHECK';` (required).
    - On `'REJECTED'`: `readonly evidenceKind?: never;` (absent / omitted at runtime; compile-time impossible to emit `'NUMERIC_CHECK'`).
  - Stage 2.1 `VerificationCheckResult` objects inside `results` preserve `evidenceKind: 'NUMERIC_CHECK'`.
  - Section 4.3 includes concrete JSON examples of `EVALUATED`, invalid-policy `REJECTED` (`policy: null`, no `evidenceKind`), and post-policy `REJECTED` (`policy: 'REQUIRE_CONCYCLIC'`, no `evidenceKind`). Section 7.1 and Section 8.1 (`IT-01..IT-21`) enforce this across all rejection codes.

### Correction 3: Strengthen `IT-01` target-plane & non-target-plane non-mutation verification
- **Before (Revision 2):**
  IT-01 example assertions referenced `after.plane1.geoState === before.plane1.geoState` and `after.plane1.auxState === before.plane1.auxState`, leaving `PLANE_2` implicit.
- **After (Revision 2.1a):**
  - `IT-01` explicitly mandates running `MV-01`, `MV-02`, and `MV-03` targeting **both `PLANE_1` and `PLANE_2` (`BUILDING` and `FIXED`)**, and verifying for **every** invocation:
    - the **actual target plane's** `geoState` ref (`===`), `auxState` ref (`===`), deep contents, `stateVersion`, and zero `diffGeometrySnapshots` delta;
    - the **non-target plane's** `geoState` ref (`===`), `auxState` ref (`===`), deep contents, and `stateVersion`;
    - deep-freeze safety without `TypeError`, zero checkpoint/measurement mutation, and absence of `updatedSession`/`updatedGeometryState`/`updatedAuxiliaryState` fields.

### Correction 4: Unambiguous validation and `PlaneGuard` authorization sequence
- **Before (Revision 2):**
  Section 3.2 diagram listed Step 1 Request shape → Step 2 PlaneGuard → Step 3 Session validation, with an inline prose note underneath advising checking `session` first before reading `session.plane2Lifecycle`.
- **After (Revision 2.1a):**
  Section 3.2 defines one canonical, unambiguous 6-step fail-closed sequence synchronized with Section 6 and Section 7.1:
  1. Validate `session` is a non-null, non-array object (never read `session.plane1Lifecycle`, `session.plane2Lifecycle`, or nested fields beforehand).
  2. Validate `request` basic shape, `policy` (`null` on error without default substitution), `checkId`, and `MV-03` tuple shapes (deferring `planeId` authorization to PlaneGuard).
  3. Safely resolve requested plane target and lifecycle via pure lookup.
  4. Execute `authorizePlaneOperation(planeTarget, 'READ_ONLY')` (never bypassed).
  5. After authorization succeeds: run target plane context check (`PlaneSession`/`geoState`/`auxState`), `expectedStateVersion` concurrency check, `verificationInputFromState`, canonical vertex ID hygiene (`INVALID_VERTEX_IDS`, `DUPLICATE_VERTEX_IDS`), and `MV-03` `CYCLIC`-only alias collision guard (`ALIAS_COLLISION`, `MISSING_VERTEX_IDS`).
  6. Execute `TopologyGuard.validate` (`structuralVerificationStatus`) and Stage 2.1 functions only after all guards pass.

---

## 3. Confirmation of Intact Grok Audit & Approved Architectural Decisions

All prior accepted decisions and Grok corrections remain 100% intact:
- Option B (`verifyPlaneMathematics(session, request)` in `remix2/src/research/agentInterface.ts`); no 24th `SemanticCommandType` (23-command invariant preserved).
- Stage 2.1 (`remix2/src/research/mathematicalVerification.ts`) remains frozen and unmodified.
- Pure read-only non-mutation invariant preserved; `updated*` state fields excluded from return type.
- Exact closed set of 10 `AgentVerificationErrorCode` values unchanged; `AMBIGUOUS_VERTEX_SELECTION` remains a delegated Stage 2.1 `ApplicabilityReasonCode` (`EVALUATED / NOT_APPLICABLE`).
- `structuralVerificationStatus` remains the outer structural field name; `isFormalProof: false` remains a non-configurable literal on both outer result and every `AgentCheckInterpretation`.
- `ALIAS_COLLISION` rejection, `CARTESIAN` non-aliasing, explicit `MV-03` `chordIds`/`vertexIds`, `N > 4` non-selection, live `ResearchSession` only, `IT-01..IT-21` matrix, and bounded `package.json` `test:r2` scope (only `mathematicalVerification.test.ts` + `agentMathematicalVerification.test.ts`, excluding the 4 orphan tests) are all preserved.

---

## 4. Unresolved Issues

- **None.** All 9 documentation consistency checks passed cleanly with zero architectural conflicts.
- **Environment disclosure:** `.git` is absent in this container (`[VERIFIED IN REPO]`); zero `.ts`, `.tsx`, `.js`, `.json`, test files, or `package.json` were modified, and no commit or push was executed.

**Final Status:** `STAGE_2_2_DESIGN_REVISION_2_1A_COMPLETE`
