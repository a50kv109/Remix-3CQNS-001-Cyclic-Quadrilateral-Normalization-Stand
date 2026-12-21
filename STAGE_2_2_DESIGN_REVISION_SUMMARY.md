# STAGE 2.2 — Design Revision Summary (Revision 2.1a)

**Date:** 2026-12-21  
**Mode:** `STRICT READ-ONLY DESIGN REVISION` (only Markdown design docs updated)  
**Primary Document:** `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` (Revision 2.1a)  
**Change Report:** `STAGE_2_2_DESIGN_REVISION_2_1A_CHANGE_REPORT.md`  
**Audit Addressed:** `INDEPENDENT_STAGE_2_2_DESIGN_AUDIT_GROK_776d5743.md` (`PASS_WITH_REQUIRED_DESIGN_CORRECTIONS`) + Revision 2.1a Targeted Contract Corrections  
**Environment Note:** `.git` is absent in this container (`[VERIFIED IN REPO]`), so commit `879e448065dd7ccd7fb137fcf4ddd7b12f54e60f` was not verified via `git` here; source facts were verified directly against workspace files.

---

## 1. Original Gemini & Accepted Grok Audit Decisions Retained (`[DECISION — ACCEPTED]`)

- **Option B architecture:** dedicated read-only entry point `verifyPlaneMathematics(session, request)` in `remix2/src/research/agentInterface.ts` (automatically re-exported through `remix2/src/research/index.ts:26`).
- **Preserves existing 23-command invariant:** no 24th `SemanticCommandType` (`planeGuardAndQueryDistance.test.ts:134-135` `[VERIFIED IN REPO]`).
- **Reuses existing primitives unchanged:** `authorizePlaneOperation(target, 'READ_ONLY')` (`planeGuard.ts:187`), `verificationInputFromState` (`mathematicalVerification.ts:191`), `TopologyGuard.validate` (`topologyGuard.ts:61`), `mapCyclicVertexAlias` (`agentInterface.ts:206`), and Stage 2.1 `verifyOppositeAngles` / `verifyPtolemy` / `verifyInscribedAngles`.
- **Stage 2.1 remains a frozen dependency** (no algorithm, signature, or `evidenceKind` changes).
- **Live `ResearchSession` only** in this increment; **`N > 4` stays `AMBIGUOUS_VERTEX_SELECTION`** (delegated Stage 2.1 `ApplicabilityReasonCode`, no automatic 4-vertex subset selection).
- **`CARTESIAN` never uses `CYCLIC` alias normalization**; `MV-03` requires explicit `chordIds` and `vertexIds`.
- **Closed 10-code `AgentVerificationErrorCode`** + **`structuralVerificationStatus`** naming + literal **`isFormalProof: false`** on both outer result and every interpretation.

---

## 2. Grok Corrections & Revision 2.1a Targeted Corrections Incorporated (`[ARCHITECTURAL CONTRACT]`)

1. **Formal non-mutation invariant + strengthened IT-01 (Revision 2 + 2.1a):** explicitly forbids mutating `geoState`, `auxState`, `session`, checkpoints, or measurements. IT-01 explicitly requires deep-freezing and asserting object reference equality (`===`), deep content equality, unchanged `stateVersion`, and zero `diffGeometrySnapshots` delta on **every actual target plane (`PLANE_1` and `PLANE_2`, including `PLANE_2 / FIXED`) AND the non-target plane**, plus repeated-request determinism (`IT-02`).
2. **Discriminated-union `AgentVerificationResult` fixing `policy` and `evidenceKind` (Revision 2.1a):**
   - `AgentEvaluatedVerificationResult` (`requestOutcome: 'EVALUATED'`): `policy: AgentVerificationPolicy`, `evidenceKind: 'NUMERIC_CHECK'`.
   - `AgentRejectedVerificationResult` (`requestOutcome: 'REJECTED'`): `policy: AgentVerificationPolicy | null` (`null` on invalid/unknown policy or prior to establishing policy — never substitutes a default), `evidenceKind?: never` (omitted at runtime — a rejected request never implies mathematical evaluation occurred).
   - Stage 2.1 `VerificationCheckResult` objects inside `results` continue to carry `evidenceKind: 'NUMERIC_CHECK'`.
3. **Unambiguous 6-step validation and `PlaneGuard` sequence (Revision 2.1a, Section 3.2):**
   `(1) validate session object` → `(2) validate request basic shape, policy, checkId` → `(3) safely resolve plane target & lifecycle` → `(4) authorizePlaneOperation(target, 'READ_ONLY')` → `(5) state/aux shape, stateVersion, and boundary ID/alias guards` → `(6) TopologyGuard observation & Stage 2.1 math execution`.
4. **Closed 10-code `AgentVerificationErrorCode` + 5-way `AgentEpistemicOutcome`:** untouched set (`INVALID_SESSION`, `INVALID_PLANE_TARGET`, `PLANE_ACCESS_DENIED`, `CONCURRENCY_STATE_MISMATCH`, `INVALID_VERTEX_IDS`, `DUPLICATE_VERTEX_IDS`, `ALIAS_COLLISION`, `MISSING_VERTEX_IDS`, `INVALID_VERIFICATION_REQUEST`, `VERIFICATION_RUNTIME_ERROR`) aligned step-by-step with `policy` and omitted `evidenceKind`.
5. **Bounded `package.json` `test:r2` scope:** future edit appends **only** `mathematicalVerification.test.ts` and `agentMathematicalVerification.test.ts`; the 4 pre-existing orphan tests stay excluded.

---

## 3. Exact Changed Design Sections (Revision 2 → Revision 2.1a)

- **Section 1:** summarized discriminated-union `policy`/`evidenceKind` contract, target/non-target plane `IT-01`, and 6-step sequence.
- **Section 3.2:** replaced flow with the authoritative 6-step validation and `PlaneGuard` authorization sequence (`session` object validated first before any nested property access).
- **Section 4.3:** replaced flat `AgentVerificationResult` interface with type-safe discriminated union `AgentEvaluatedVerificationResult | AgentRejectedVerificationResult`, added exact `policy`/`evidenceKind` rules and 3 illustrative JSON examples.
- **Section 6 & 7.1:** aligned `PlaneGuard` step reference (Step 4) and added explicit Step, `policy`, and omitted `evidenceKind` columns to all 10 error codes + delegated `AMBIGUOUS_VERTEX_SELECTION`.
- **Section 8.1 (`IT-01..IT-21`):** strengthened `IT-01` to cover both `PLANE_1` and `PLANE_2` as target and non-target planes; added `policy` and absent `evidenceKind` assertions to `IT-03..IT-21`.
- **Final Status:** updated to `STAGE_2_2_DESIGN_REVISION_2_1A_COMPLETE`.

---

## 4. Remaining Unresolved Questions

- **None blocking.** All 4 Revision 2.1a contract corrections and all earlier Grok audit items are resolved cleanly without altering the Option B architecture or error-code set.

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
- **`[DECISION — ACCEPTED]` / `[ARCHITECTURAL CONTRACT]`:** Option B, formal non-mutation invariant + target/non-target plane `IT-01`, discriminated-union `AgentVerificationResult` (`policy: AgentVerificationPolicy | null` on `REJECTED`, `evidenceKind: 'NUMERIC_CHECK'` exclusively on `EVALUATED`), unambiguous 6-step `session → request → PlaneGuard → boundary → math` sequence, closed 10-code `AgentVerificationErrorCode`, `structuralVerificationStatus` naming, literal `isFormalProof: false`, `ALIAS_COLLISION`, live `ResearchSession` only, bounded 2-test `package.json` update.

---

**Final Status:** `STAGE_2_2_DESIGN_REVISION_2_1A_COMPLETE`
