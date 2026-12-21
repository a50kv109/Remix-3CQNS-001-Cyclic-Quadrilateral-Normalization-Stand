# STAGE 2.2 — Design Revision Summary (Post-Grok Audit)

**Date:** 2026-12-21  
**Mode:** `STRICT READ-ONLY DESIGN REVISION` (only Markdown design docs updated)  
**Primary Document:** `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` (Revision 2)  
**Audit Addressed:** `INDEPENDENT_STAGE_2_2_DESIGN_AUDIT_GROK_776d5743.md` (`PASS_WITH_REQUIRED_DESIGN_CORRECTIONS`)  
**Environment Note:** `.git` is absent in this container (`[VERIFIED IN REPO]`), so commit `879e448065dd7ccd7fb137fcf4ddd7b12f54e60f` was not verified via `git` here; source facts were verified directly against workspace files.

---

## 1. Original Gemini Design Decisions Retained (`[DECISION — ACCEPTED]`)

- **Option B architecture:** dedicated read-only entry point `verifyPlaneMathematics(session, request)` in `remix2/src/research/agentInterface.ts` (automatically re-exported through `remix2/src/research/index.ts:26`).
- **Preserves existing 23-command invariant:** no 24th `SemanticCommandType` (`planeGuardAndQueryDistance.test.ts:134-135` `[VERIFIED IN REPO]`).
- **Reuses existing primitives unchanged:** `authorizePlaneOperation(target, 'READ_ONLY')` (`planeGuard.ts:187`), `verificationInputFromState` (`mathematicalVerification.ts:191`), `TopologyGuard.validate` (`topologyGuard.ts:61`), `mapCyclicVertexAlias` (`agentInterface.ts:206`), and Stage 2.1 `verifyOppositeAngles` / `verifyPtolemy` / `verifyInscribedAngles`.
- **Stage 2.1 stays a frozen dependency** (no algorithm or signature changes).
- **Live `ResearchSession` only** in this increment (no detached-snapshot entry point).
- **`N > 4` stays `AMBIGUOUS_VERTEX_SELECTION`** (no automatic 4-vertex subset selection).
- **`CARTESIAN` never uses `CYCLIC` alias normalization**; `MV-03` requires explicit `chordIds` and `vertexIds`.
- **Dedicated `AgentVerificationResult`** with 5-way `AgentEpistemicOutcome` (never collapsed into `AgentExecutionResult.success: boolean`).

---

## 2. Grok Corrections Incorporated (`[ARCHITECTURAL CONTRACT]`)

1. **Formal non-mutation invariant + deep-freeze test (Section 3.1, `IT-01`):** explicitly forbids mutating `geoState`, `auxState`, `session`, checkpoints, or measurements, creating replacement states, or side-effecting via helpers. States explicitly that omitting `updatedSession` alone does not prove non-mutation; mandates deep-freeze, reference equality (`===`), deep snapshot equality (`diffGeometrySnapshots` zero delta), and repeated-request determinism (`IT-02`).
2. **Closed error-code set (Section 4.2, Section 7.1):** defines exact closed union `AgentVerificationErrorCode` (10 codes: `INVALID_SESSION`, `INVALID_PLANE_TARGET`, `PLANE_ACCESS_DENIED`, `CONCURRENCY_STATE_MISMATCH`, `INVALID_VERTEX_IDS`, `DUPLICATE_VERTEX_IDS`, `ALIAS_COLLISION`, `MISSING_VERTEX_IDS`, `INVALID_VERIFICATION_REQUEST`, `VERIFICATION_RUNTIME_ERROR`), removes overlapping `INVALID_EXECUTION_CONTEXT`, preserves `planeGuardErrorCode?` for PlaneGuard traceability, and cleanly separates `AMBIGUOUS_VERTEX_SELECTION` as a delegated Stage 2.1 `ApplicabilityReasonCode` (`EVALUATED / NOT_APPLICABLE`) — with trigger, math-executed flag, outcome, and retryability documented for every code.
3. **Structural status naming (Section 4.3, Section 6, `IT-17`):** locks outer field name `structuralVerificationStatus` (never `verificationStatus`) and guarantees structural `VALID` never overrides mathematical `NOT_APPLICABLE`, `FAIL`, or `INCONCLUSIVE`.
4. **Non-configurable formal-proof marker (Section 4.3, Section 7.2):** locks `readonly isFormalProof: false` as a TypeScript literal on both `AgentVerificationResult` and every `AgentCheckInterpretation`, stating `PASS` is numeric agreement within tolerance, not a formal proof.
5. **Bounded `package.json` `test:r2` scope (Section 8.2, Section 9):** future edit limited strictly to appending `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts` only; the 4 pre-existing orphan tests stay excluded.
6. **Expanded IT matrix (`IT-01..IT-21`, Section 8.1):** adds explicit rows for deep-freeze non-mutation, determinism, `PLANE_1/BUILDING`, `PLANE_2/BUILDING`, `PLANE_2/FIXED`, invalid plane target, state-version mismatch, duplicate `CARTESIAN` IDs, empty canonical IDs, `CYCLIC` alias collision, `CARTESIAN` literal `'P0'` without aliasing, `N > 4` ambiguity, explicit `MV-03` ID validation, structural `VALID` + math `NOT_APPLICABLE`, ill-conditioned geometry, and Stage 2.1 epistemic field preservation.

---

## 3. Exact Changed Design Sections

- **Section 1:** updated executive summary reflecting accepted Option B and all 5 Grok corrections.
- **Section 2.2 / 2.3:** explicitly recorded accepted audit decisions and `MISSING_VERTEX_IDS` / `DUPLICATE_VERTEX_IDS` / `INVALID_VERTEX_IDS` / `ALIAS_COLLISION` boundary guards.
- **Section 3:** added formal Section `3.1 Formal Non-Mutation Invariant`, pure lookup rule, and updated 9-step flow.
- **Section 4:** tightened closed `AgentVerificationErrorCode` (10 codes, dropped `INVALID_EXECUTION_CONTEXT`, added `planeGuardErrorCode?`, `INVALID_PLANE_TARGET`, `PLANE_ACCESS_DENIED`, `MISSING_VERTEX_IDS`), locked `structuralVerificationStatus` and literal `isFormalProof: false`.
- **Section 5 & 6:** aligned `MV-03` boundary resolution and `PlaneGuard` error mapping with Section 4.2.
- **Section 7:** replaced summary table with full exhaustive code specification table (`7.1`) covering trigger, math execution, outcome, and retryability.
- **Section 8:** expanded `IT-01..IT-18` → `IT-01..IT-21` with explicit invariants tested; tightened `test:r2` rule.
- **Section 9, 10, 11:** updated file scope, closed out resolved questions, aligned implementation sequence.

---

## 4. Remaining Unresolved Questions

- **No blocking questions remain.** All 5 Revision 1 questions are closed by the accepted Grok audit recommendations.
- One minor coding detail noted for confirmation during implementation review: preserving `planeGuardErrorCode?: PlaneGuardErrorCode` alongside top-level closed `errorCode` (`INVALID_PLANE_TARGET` / `PLANE_ACCESS_DENIED`).

---

## 5. Exact Future Implementation Scope

- **Production files (1):**
  - `remix2/src/research/agentInterface.ts` (strictly additive: new contracts + `verifyPlaneMathematics`)
- **Test files (1):**
  - `remix2/tests/agentMathematicalVerification.test.ts` (new file: `IT-01..IT-21`)
- **`package.json` change (1 line, line 16 only):**
  - Append **only** `&& tsx remix2/tests/mathematicalVerification.test.ts && tsx remix2/tests/agentMathematicalVerification.test.ts` to `scripts["test:r2"]`.
- **Unchanged (explicitly frozen / out of scope):** `mathematicalVerification.ts`, `research/index.ts`, `planeGuard.ts`, `semanticCommands.ts`, `commandDispatcher.ts`, `snapshotDiff.ts`, `structuralPassport.ts`, `geometryCore.ts`, `topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, UI modules, PGS gateway modules, and the 4 pre-existing orphan tests.

---

## 6. Verified Facts vs. Architectural Decisions

- **`[VERIFIED IN REPO]`:** 23 `SemanticCommandType` invariant (`planeGuardAndQueryDistance.test.ts:134-135`), `authorizePlaneOperation(target, 'READ_ONLY')` (`planeGuard.ts:187`), `geoState.stateVersion` & `expectedStateVersion` check (`agentInterface.ts:433-449`), Stage 2.1 exports & `.find()` behavior (`mathematicalVerification.ts:191,242,676-689,701,1009,1249`), `mapCyclicVertexAlias` (`agentInterface.ts:206`), `TopologyGuard` duplicate-ID `issues[]` behavior (`topologyGuard.ts:94-102`), `test:r2` 29/34 count (`package.json:16`), absence of `.git`.
- **`[DECISION — ACCEPTED]` / `[ARCHITECTURAL CONTRACT]`:** Option B, formal non-mutation invariant + deep-freeze test, closed 10-code `AgentVerificationErrorCode` + delegated `AMBIGUOUS_VERTEX_SELECTION`, `structuralVerificationStatus` naming, literal `isFormalProof: false`, `ALIAS_COLLISION` fail-closed rejection, live `ResearchSession` only, bounded 2-test `package.json` update.

---

**Final Status:** `STAGE_2_2_DESIGN_REVISION_COMPLETE`
