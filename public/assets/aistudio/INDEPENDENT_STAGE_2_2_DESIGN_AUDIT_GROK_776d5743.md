# INDEPENDENT STAGE 2.2 DESIGN AUDIT
**CQNS-001 — Agent Mathematical Verification Integration**  
**Auditor role:** Independent senior software architect / TypeScript & mathematical-verification systems auditor  
**Date:** 2026-12-21  
**Mode:** Strict read-only design audit  
**Target revision examined:** workspace files corresponding to commit `879e448065dd7ccd7fb137fcf4ddd7b12f54e60f` (verified via prior clone + current zip extract)  
**Stage 2.1 status accepted:** `IMPLEMENTATION_COMPLETE / INDEPENDENT_REVIEW_PASSED` (frozen dependency)

---

## 1. Executive Verdict

**PASS_WITH_REQUIRED_DESIGN_CORRECTIONS**

The proposed **Option B** architecture (`verifyPlaneMathematics(session, request)` as a dedicated read-only entry point in `agentInterface.ts`) is technically sound, safer than adding a 24th `SemanticCommandType`, and sufficiently aligned with the existing PlaneGuard / Stage 2.1 contracts.

However, several design points must be tightened or explicitly confirmed before implementation begins. These are not architectural show-stoppers; they are specification gaps that, if left ambiguous, could produce misleading agent-facing results or incomplete non-mutation guarantees.

No implementation was performed. No repository files were modified.

---

## 2. Repository Identity and Examined Revision

| Item | Value |
|------|-------|
| Repository | https://github.com/a50kv109/Remix-3CQNS-001-Cyclic-Quadrilateral-Normalization-Stand |
| Examined files | Current workspace extract of the (13) zip + prior verified clone at `879e448` |
| Key design document | `STAGE_2_2_AGENT_MATHEMATICAL_VERIFICATION_INTEGRATION_DESIGN.md` |
| Stage 2.1 module | `remix2/src/research/mathematicalVerification.ts` (frozen) |
| Agent surface | `remix2/src/research/agentInterface.ts` (510 lines) |
| Plane guard | `remix2/src/research/planeGuard.ts` |

---

## 3. Verified Architectural Facts

Confirmed by direct source inspection (not by Gemini claims alone):

1. **`authorizePlaneOperation(target, category)`** exists at `planeGuard.ts:187` and is explicitly documented as safe for non-command operations. It accepts `'READ_ONLY'` and permits it on both `BUILDING` and `FIXED` planes. PLANE_2 / FIXED rejects any non-`READ_ONLY` category with `PLANE_FIXED_READ_ONLY`.

2. **`SemanticCommandType` count is 23.** The design document’s claim matches the existing test assertion in `planeGuardAndQueryDistance.test.ts`. Adding a 24th command would break that invariant; Option B correctly avoids it.

3. **`geoState.stateVersion`** is a real, immutable, monotonically increasing field on `UniversalGeometryState`. `dispatchAgentCommand` already implements an `expectedStateVersion` concurrency check. The proposed reuse is therefore feasible.

4. **`verificationInputFromState`** and the three Stage 2.1 functions are pure and already re-exported. Calling them does not require any change to `mathematicalVerification.ts`.

5. **`mapCyclicVertexAlias` / `normalizeCyclicVertexAliases`** already exist in `agentInterface.ts` and contain collision awareness for auxiliary points. Reusing them for MV-03 ID normalization is correct.

6. **`package.json` `test:r2`** lists **29** tests; **34** `*.test.ts` files exist on disk. The five missing files are exactly:
   - `mathematicalVerification.test.ts`
   - `agentParametricControl.test.ts`
   - `notebookLmReplay.test.ts`
   - `parametricExplorationRegression.test.ts`
   - `twoPlaneScenario.test.ts`

7. **`PlaneObservation.verificationStatus`** is already documented in source comments as structural (TopologyGuard), not mathematical. The design’s insistence on renaming the outer field to `structuralVerificationStatus` is therefore consistent with existing intent.

---

## 4. Option B Architecture Assessment

**Option B is the correct choice.**

| Criterion | Option B (dedicated `verifyPlaneMathematics`) | Option A (new SemanticCommandType) |
|-----------|-----------------------------------------------|------------------------------------|
| Preserves 23-command invariant | Yes | No |
| Keeps mathematical verifier out of UI command path | Yes | No |
| Natural read-only contract | Yes (no `updatedSession` in return type) | Requires discipline |
| Reuses existing PlaneGuard READ_ONLY path | Yes | Yes |
| Epistemic richness (4-way status + interpretation) | Easy to preserve | Risk of collapse into `success: boolean` |

The proposed call graph (authorize → optional version check → TopologyGuard structural status → unique-ID / alias guards → Stage 2.1 pure call → immutable result packaging) is coherent and minimal.

---

## 5. Read-only and PlaneGuard Analysis

- `authorizePlaneOperation(..., 'READ_ONLY')` is **sufficient** for the new operation. The function already treats the category as a first-class authorization dimension independent of `SemanticCommandType`.
- Because the proposed function signature returns only `AgentVerificationResult` (no `updatedSession`, no `updatedGeometryState`, no `updatedAuxiliaryState`), mutation is structurally prevented at the type level. This is stronger than a runtime “we promise not to write” comment.
- `PLANE_1/BUILDING`, `PLANE_2/BUILDING` and `PLANE_2/FIXED` are all correctly allowed for pure observation. Invalid plane targets and missing sessions are already rejected by `validateTarget`.

**Required clarification before implementation:**  
Document that the function must obtain the plane session by pure lookup and must never call any method that returns a new `UniversalGeometryState` or mutates auxiliary state. The current design implies this; it should be stated as an explicit invariant.

---

## 6. Mathematical and Epistemic Safety Analysis

Strengths of the design:

- Stage 2.1 results are passed through unmodified (`checkResults` retains full residual, tolerance, applicability, `evidenceKind`).
- `isFormalProof: false` is a literal constant on the outer and inner interpretation objects.
- Five-way `AgentEpistemicOutcome` classification cleanly separates:
  - theorem numerically checked,
  - direct claim matched,
  - theorem not applicable,
  - failed numeric check,
  - inconclusive / rejected.

Risks that still need tightening:

1. **`isFormalProof: false` alone is not sufficient.** Downstream agents can ignore a Boolean. The design already mitigates this by requiring inspection of `epistemicOutcome` and by never naming the outer field `success`. This must be enforced in the integration tests (IT matrix) and in any future agent-facing documentation.

2. **Structural vs mathematical status separation** is correctly proposed (`structuralVerificationStatus` vs mathematical `status`). The design must guarantee that a `TopologyGuard` `VALID` result never overrides or is replaced by a mathematical `NOT_APPLICABLE`.

3. **Ill-conditioned geometry** is already handled inside Stage 2.1 (`INCONCLUSIVE` + `ILL_CONDITIONED_NUMERICS`). Stage 2.2 should simply surface it; no additional policy is required.

No path was identified that would allow a mathematical `PASS` to be returned when Stage 2.1 itself would have returned `NOT_APPLICABLE` or `FAIL` under the same policy.

---

## 7. Alias and Identifier Analysis

- CYCLIC → canonical `A..D` mapping with collision guard against auxiliary points named `P0`–`P3` is already present in spirit. The design’s proposal to reject such collisions with a dedicated `ALIAS_COLLISION` error code is **safer** than silently falling through to `MISSING_ENTITY_IDS`.
- CARTESIAN must never apply aliasing; the design correctly states this.
- Duplicate or empty canonical IDs in CARTESIAN must be rejected at the Stage 2.2 boundary (`DUPLICATE_VERTEX_IDS` / `INVALID_VERTEX_IDS`) before Stage 2.1 is called. This closes a real gap: Stage 2.1’s own ID resolution can be non-deterministic or silent when IDs collide.
- For MV-03 the caller **must** supply explicit `chordIds` and `vertexIds`. No defaulting. This is correctly required by the design.

---

## 8. Test Matrix Assessment (IT-01 … IT-18)

The matrix is strong on the happy path, opposite-arc rejection, policy differences, and basic rejection cases.

**Missing or under-specified critical tests:**

- **True non-mutation.** IT matrix must include a test that deep-freezes (or snapshots) both `geoState` and `auxState` before the call and asserts reference equality / deep equality afterwards. Checking only that the result object lacks an `updatedSession` field is necessary but not sufficient.
- **Concurrent version mismatch** under simultaneous structural observation (already partially covered by IT-12; should be explicit).
- **N > 4 vertices** explicitly asserting `AMBIGUOUS_VERTEX_SELECTION` (design currently relies on Stage 2.1 behaviour; a Stage 2.2-level assertion is still valuable).
- **Repeated identical requests** (determinism + no hidden caching side-effects).
- **PLANE_1 vs PLANE_2 lifecycle combinations** for the new entry point (authorization matrix).

Redundant tests are minimal; the matrix is not bloated.

Incorrect expected outcomes: none identified that would make an unsafe integration appear green.

---

## 9. package.json Assessment

Confirmed independently:

- 29 entries in `test:r2`
- 34 `*.test.ts` files on disk
- Exactly the five files listed in the design document are missing from the script.

**Recommendation:**  
When Stage 2.2 implementation is authorised, append **only**:

- `mathematicalVerification.test.ts` (Stage 2.1)
- `agentMathematicalVerification.test.ts` (new)

Do **not** automatically wire the four pre-existing orphan tests. They require a separate, focused audit.

---

## 10. Answers to the Five Unresolved Questions

1. **Option B vs 24th SemanticCommandType**  
   **Recommend Option B.** It is strictly superior on isolation, type-level non-mutation, and preservation of the existing 23-command invariant. Adding a SemanticCommandType would be a regression in architectural clarity.

2. **`test:r2` inclusion of both mathematical verification test files**  
   **Recommend yes** for the two files named above. Do not include the four orphans without separate review.

3. **CYCLIC alias collisions → `ALIAS_COLLISION`**  
   **Recommend reject with `ALIAS_COLLISION`.** Fail-closed is the correct epistemic posture. Silently resolving to an auxiliary point would be a serious agent-facing foot-gun.

4. **Stage 2.2 initially live ResearchSession only**  
   **Recommend yes.** Detached-snapshot verification can be added later if needed; it is not required for the core agent integration. Keeping the first increment small reduces risk.

5. **N > 4 remains `AMBIGUOUS_VERTEX_SELECTION`**  
   **Recommend keep the conservative Stage 2.1 behaviour.** Introducing subset selection in Stage 2.2 would expand scope and create new ambiguity about *which* four vertices are intended. Explicit caller-side selection (or a future Stage) is cleaner.

---

## 11. Risks by Criticality

**Critical**  
None that would make the current design fundamentally unsafe.

**High**  
- Missing explicit non-mutation test (deep freeze / reference equality).  
- Ambiguous handling of CARTESIAN duplicate IDs if the boundary check is implemented loosely.

**Medium**  
- `isFormalProof: false` being ignored by a careless agent consumer (mitigated by field naming and required interpretation objects, but still a documentation/education issue).  
- `test:r2` gap left unaddressed after implementation.

**Low**  
- Four orphan tests remaining outside the default suite.  
- Future desire for detached-snapshot verification (out of scope for 2.2).

---

## 12. Required Design Corrections Before Implementation

1. Explicitly state the non-mutation invariant: the function performs only pure reads and returns a result that cannot carry state updates.
2. Mandate a deep-freeze / snapshot non-mutation test in the IT matrix.
3. Confirm and document the exact error codes (`DUPLICATE_VERTEX_IDS`, `ALIAS_COLLISION`, `CONCURRENCY_STATE_MISMATCH`, etc.) as a closed set.
4. Rename any outer structural field that could be confused with mathematical status to `structuralVerificationStatus`.
5. Keep `isFormalProof` as a literal `false` on both outer result and every interpretation object; never make it configurable.
6. Limit the first `package.json` change to the two mathematical verification test files only.

Once these points are accepted (or consciously overridden with recorded rationale), the design is ready for a bounded implementation.

---

## 13. Final Recommendation

**Proceed with Option B after the required design corrections above are acknowledged.**

The architecture is the right size, reuses the correct existing primitives, preserves Stage 2.1 as a frozen pure dependency, and gives agents a clean epistemic surface. The remaining work is specification hygiene and a small number of high-value integration tests, not a redesign.

No code was written. No files in the repository were changed. Awaiting further instructions.

---
*End of independent Stage 2.2 design audit.*
