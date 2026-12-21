import assert from 'node:assert';
import { UniversalGeometryState } from '../src/kernel/state/geometryState';
import { createEmptyAuxiliaryState } from '../src/ui/state/auxiliaryEngine';
import { createGeometryStateSnapshot } from '../src/research/index';
import {
  MathematicalVerificationInput,
  verifyOppositeAngles,
  verifyPtolemy,
  verifyInscribedAngles,
  verificationInputFromState,
  verificationInputFromSnapshot
} from '../src/research/mathematicalVerification';

console.log('=== RUNNING STAGE 2.1 MATHEMATICAL VERIFICATION TESTS (GT-01..GT-28) ===');

const DEG = Math.PI / 180;

function cyclicInputFromDeg(
  anglesDeg: readonly number[],
  radius = 160,
  center = { id: 'O', x: 0, y: 0 }
): MathematicalVerificationInput {
  const rads = anglesDeg.map((d) => d * DEG);
  const state = UniversalGeometryState.createCyclic(center, radius, rads, 'TEST_CYCLIC');
  return verificationInputFromState(state, createEmptyAuxiliaryState());
}

function cartesianRhombus(side: number, acuteDeg = 60): MathematicalVerificationInput {
  const half = (acuteDeg * DEG) / 2;
  const dx = side * Math.cos(half);
  const dy = side * Math.sin(half);
  return {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'v1', x: -dx, y: 0 },
      { id: 'v2', x: 0, y: dy },
      { id: 'v3', x: dx, y: 0 },
      { id: 'v4', x: 0, y: -dy }
    ]
  };
}

let passedCount = 0;
function test(name: string, fn: () => void): void {
  fn();
  passedCount++;
  console.log(`  [PASS] ${name}`);
}

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      deepFreeze(val);
    }
  }
  return obj;
}

// GT-01: MV-01 — CYCLIC square (0, 90, 180, 270), R = 160
test('GT-01: MV-01 CYCLIC square PASS', () => {
  const input = cyclicInputFromDeg([0, 90, 180, 270], 160);
  const [ac, bd] = verifyOppositeAngles(input);
  assert.strictEqual(ac.checkId, 'MV-01');
  assert.strictEqual(ac.status, 'PASS');
  assert.strictEqual(bd.status, 'PASS');
  assert.strictEqual(ac.policy, 'REQUIRE_CONCYCLIC');
  assert.strictEqual(ac.evaluationKind, 'THEOREM_INSTANCE_NUMERIC_CHECK');
  assert.strictEqual(ac.evidenceKind, 'NUMERIC_CHECK');
  assert.strictEqual(ac.applicability.theoremPreconditionsSatisfied, true);
  assert.strictEqual(ac.applicability.observedConcyclicity, 'CONCYCLIC_ON_DECLARED_CIRCLE');
  assert.ok((ac.residual ?? Infinity) < 1e-12);
  assert.ok((bd.residual ?? Infinity) < 1e-12);
  assert.strictEqual(ac.tolerance?.unit, 'rad');
});

// GT-02: MV-01 — CYCLIC rectangle, both CCW and CW order
test('GT-02: MV-01 CYCLIC rectangle CCW and CW PASS', () => {
  const ccw = cyclicInputFromDeg([20, 160, 200, 340], 160);
  const cw = cyclicInputFromDeg([340, 200, 160, 20], 160);

  for (const input of [ccw, cw]) {
    const [ac, bd] = verifyOppositeAngles(input);
    assert.strictEqual(ac.status, 'PASS');
    assert.strictEqual(bd.status, 'PASS');
    assert.strictEqual(ac.applicability.theoremPreconditionsSatisfied, true);
    assert.ok((ac.residual ?? Infinity) < 1e-12);
    assert.ok((bd.residual ?? Infinity) < 1e-12);
  }
});

// GT-03: MV-01 — CYCLIC asymmetric cyclic quad (angles != 90°)
test('GT-03: MV-01 CYCLIC asymmetric quad PASS (non-90° angles)', () => {
  const input = cyclicInputFromDeg([10, 70, 195, 310], 160);
  const [ac, bd] = verifyOppositeAngles(input);
  assert.strictEqual(ac.status, 'PASS');
  assert.strictEqual(bd.status, 'PASS');
  assert.ok(Math.abs((ac.inputs.vertexAngle1Deg ?? 0) - 90) > 1);
  assert.ok(Math.abs((ac.inputs.vertexAngle2Deg ?? 0) - 90) > 1);
  assert.ok(Math.abs(((ac.computedLeft ?? 0) * 180) / Math.PI - 180) < 1e-9);
  assert.ok(Math.abs(((bd.computedLeft ?? 0) * 180) / Math.PI - 180) < 1e-9);
});

// GT-04: MV-01 — CARTESIAN rhombus 60/120 under REQUIRE_CONCYCLIC -> NOT_APPLICABLE
test('GT-04: MV-01 CARTESIAN rhombus REQUIRE_CONCYCLIC -> NOT_APPLICABLE', () => {
  const [ac, bd] = verifyOppositeAngles(cartesianRhombus(100, 60));
  assert.strictEqual(ac.status, 'NOT_APPLICABLE');
  assert.strictEqual(bd.status, 'NOT_APPLICABLE');
  assert.strictEqual(ac.applicability.theoremPreconditionsSatisfied, false);
  assert.strictEqual(ac.applicability.evaluationAllowed, false);
  assert.strictEqual(ac.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
  assert.strictEqual(ac.applicability.reasonCode, 'NOT_CONCYCLIC');
  assert.strictEqual(ac.computedLeft, undefined);
});

// GT-05: MV-01 — CARTESIAN rhombus 60/120 under EVALUATE_DIRECT_CLAIM -> FAIL
test('GT-05: MV-01 CARTESIAN rhombus EVALUATE_DIRECT_CLAIM -> FAIL', () => {
  const [ac, bd] = verifyOppositeAngles(cartesianRhombus(100, 60), 'EVALUATE_DIRECT_CLAIM');
  assert.strictEqual(ac.status, 'FAIL');
  assert.strictEqual(bd.status, 'FAIL');
  assert.strictEqual(ac.evaluationKind, 'DIRECT_CLAIM_NUMERIC_CHECK');
  assert.strictEqual(ac.applicability.theoremPreconditionsSatisfied, false);
  assert.strictEqual(ac.applicability.evaluationAllowed, true);
  assert.strictEqual(ac.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
  assert.ok(Math.abs(((ac.computedLeft ?? 0) * 180) / Math.PI - 120) < 1e-9);
  assert.ok(Math.abs(((bd.computedLeft ?? 0) * 180) / Math.PI - 240) < 1e-9);
  assert.ok(Math.abs(((ac.residual ?? 0) * 180) / Math.PI - 60) < 1e-9);
  assert.ok(Math.abs(((bd.residual ?? 0) * 180) / Math.PI - 60) < 1e-9);
  assert.ok(ac.diagnosticMessage.includes('NOT satisfied'));
});

// GT-06: MV-01 — CARTESIAN square without referenceCircle -> PASS via estimated circle
test('GT-06: MV-01 CARTESIAN square (no referenceCircle) -> PASS', () => {
  const input: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'u1', x: -50, y: -50 },
      { id: 'u2', x: 50, y: -50 },
      { id: 'u3', x: 50, y: 50 },
      { id: 'u4', x: -50, y: 50 }
    ]
  };
  const [ac, bd] = verifyOppositeAngles(input);
  assert.strictEqual(ac.status, 'PASS');
  assert.strictEqual(bd.status, 'PASS');
  assert.strictEqual(ac.applicability.observedConcyclicity, 'CONCYCLIC_ON_ESTIMATED_CIRCLE');
  assert.strictEqual(ac.inputs.circleSource, 'ESTIMATED_FROM_VERTICES');
  assert.deepStrictEqual(ac.inputs.vertexOrderIds, ['u1', 'u2', 'u3', 'u4']);
});

// GT-07: MV-01 — Tampered CYCLIC (vertex D moved off-circle) under REQUIRE_CONCYCLIC -> NOT_APPLICABLE
test('GT-07: MV-01 tampered CYCLIC REQUIRE_CONCYCLIC -> NOT_APPLICABLE', () => {
  const base = cyclicInputFromDeg([0, 90, 180, 270], 160);
  const tampered: MathematicalVerificationInput = {
    ...base,
    vertices: [
      base.vertices[0],
      base.vertices[1],
      base.vertices[2],
      { id: 'D', x: 0, y: -220 } // moved far off circle R=160
    ]
  };
  const [ac, bd] = verifyOppositeAngles(tampered, 'REQUIRE_CONCYCLIC');
  assert.strictEqual(ac.status, 'NOT_APPLICABLE');
  assert.strictEqual(bd.status, 'NOT_APPLICABLE');
  assert.strictEqual(ac.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
  assert.strictEqual(ac.applicability.reasonCode, 'NOT_CONCYCLIC');
});

// GT-08: MV-01 — Tampered CYCLIC under EVALUATE_DIRECT_CLAIM -> FAIL with theoremPreconditionsSatisfied=false
test('GT-08: MV-01 tampered CYCLIC EVALUATE_DIRECT_CLAIM -> FAIL', () => {
  const base = cyclicInputFromDeg([0, 90, 180, 270], 160);
  const tampered: MathematicalVerificationInput = {
    ...base,
    vertices: [
      base.vertices[0],
      base.vertices[1],
      base.vertices[2],
      { id: 'D', x: 0, y: -220 }
    ]
  };
  const [ac, bd] = verifyOppositeAngles(tampered, 'EVALUATE_DIRECT_CLAIM');
  assert.strictEqual(ac.status, 'FAIL');
  assert.strictEqual(bd.status, 'FAIL');
  assert.strictEqual(ac.applicability.theoremPreconditionsSatisfied, false);
  assert.strictEqual(ac.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
});

// GT-09: MV-02 — CYCLIC asymmetric, R = 160, diagonals NOT constructed -> PASS
test('GT-09: MV-02 CYCLIC asymmetric without constructed diagonals -> PASS', () => {
  const input = cyclicInputFromDeg([10, 70, 195, 310], 160);
  const res = verifyPtolemy(input);
  assert.strictEqual(res.checkId, 'MV-02');
  assert.strictEqual(res.status, 'PASS');
  assert.deepStrictEqual(res.inputs.diagonalsConstructed, { AC: false, BD: false });
  assert.strictEqual(res.applicability.theoremPreconditionsSatisfied, true);
  assert.strictEqual(res.tolerance?.unit, 'length_sq');
  assert.strictEqual(res.tolerance?.relative, 1e-9);
  assert.ok((res.residual ?? Infinity) <= (res.tolerance?.absolute ?? 0));
});

// GT-10: MV-02 — Small CARTESIAN rhombus side 0.01 (regression against legacy eps = 0.01!)
test('GT-10: MV-02 small rhombus side 0.01 EVALUATE_DIRECT_CLAIM -> FAIL (no false PASS)', () => {
  const res = verifyPtolemy(cartesianRhombus(0.01, 60), 'EVALUATE_DIRECT_CLAIM');
  assert.strictEqual(res.status, 'FAIL');
  assert.strictEqual(res.applicability.theoremPreconditionsSatisfied, false);
  assert.strictEqual(res.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
  // residual ≈ (2 - sqrt(3)) * 1e-4 ≈ 2.6795e-5, which legacy 0.01 would falsely PASS!
  assert.ok((res.residual ?? 0) > 2e-5 && (res.residual ?? 0) < 3e-5);
  assert.ok((res.residual ?? 0) < 0.01); // proves legacy 0.01 would have falsely passed
  assert.ok((res.tolerance?.absolute ?? Infinity) < 1e-12);
});

// GT-11: MV-02 — Small CYCLIC square R = 0.01 -> PASS with scaled [L²] tolerance ≈ 4e-13
test('GT-11: MV-02 small CYCLIC square R=0.01 -> PASS with tol ≈ 4e-13', () => {
  const res = verifyPtolemy(cyclicInputFromDeg([0, 90, 180, 270], 0.01));
  assert.strictEqual(res.status, 'PASS');
  assert.strictEqual(res.tolerance?.unit, 'length_sq');
  assert.ok(Math.abs((res.tolerance?.absolute ?? 0) - 4e-13) < 1e-15);
  assert.ok((res.residual ?? Infinity) <= (res.tolerance?.absolute ?? 0));
});

// GT-12: MV-02 — Large CYCLIC rectangle R = 1e5 -> PASS with scaled [L²] tolerance
test('GT-12: MV-02 large CYCLIC rectangle R=1e5 -> PASS with scaled tol', () => {
  const res = verifyPtolemy(cyclicInputFromDeg([20, 160, 200, 340], 1e5));
  assert.strictEqual(res.status, 'PASS');
  assert.strictEqual(res.tolerance?.unit, 'length_sq');
  assert.ok(Math.abs((res.tolerance?.scale ?? 0) - 4e10) < 1e5);
  assert.ok(Math.abs((res.tolerance?.absolute ?? 0) - 40) < 1e-3);
});

// GT-13: MV-02 — Collinear 4 points A-B-C-D -> NOT_APPLICABLE (both policies)
test('GT-13: MV-02 collinear 4 points -> NOT_APPLICABLE in both policies', () => {
  const collinear: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 10, y: 0 },
      { id: 'C', x: 30, y: 0 },
      { id: 'D', x: 60, y: 0 }
    ]
  };
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyPtolemy(collinear, policy);
    assert.strictEqual(res.status, 'NOT_APPLICABLE');
    assert.strictEqual(res.applicability.reasonCode, 'DEGENERATE_OR_COLLINEAR');
  }
});

// GT-14: MV-02 — Self-intersecting bowtie A-C-B-D on circle -> NOT_APPLICABLE
test('GT-14: MV-02 self-intersecting bowtie -> NOT_APPLICABLE in both policies', () => {
  const base = cyclicInputFromDeg([0, 90, 180, 270], 160);
  const bowtie: MathematicalVerificationInput = {
    ...base,
    vertices: [base.vertices[0], base.vertices[2], base.vertices[1], base.vertices[3]]
  };
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyPtolemy(bowtie, policy);
    assert.strictEqual(res.status, 'NOT_APPLICABLE');
    assert.strictEqual(res.applicability.reasonCode, 'SELF_INTERSECTING_OR_NON_CONVEX');
  }
});

// GT-15: MV-02 — Concave CARTESIAN quadrilateral -> NOT_APPLICABLE
test('GT-15: MV-02 concave CARTESIAN quad -> NOT_APPLICABLE in both policies', () => {
  const concave: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 100, y: 0 },
      { id: 'C', x: 30, y: 20 },
      { id: 'D', x: 0, y: 100 }
    ]
  };
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyPtolemy(concave, policy);
    assert.strictEqual(res.status, 'NOT_APPLICABLE');
    assert.strictEqual(res.applicability.reasonCode, 'SELF_INTERSECTING_OR_NON_CONVEX');
  }
});

// GT-16: MV-02 — Huge coordinate offset (1e12, 1e12), side 1 -> INCONCLUSIVE
test('GT-16: MV-02 high offset (1e12, 1e12) -> INCONCLUSIVE', () => {
  const offset: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 1e12, y: 1e12 },
      { id: 'B', x: 1e12 + 1, y: 1e12 },
      { id: 'C', x: 1e12 + 1, y: 1e12 + 1 },
      { id: 'D', x: 1e12, y: 1e12 + 1 }
    ]
  };
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyPtolemy(offset, policy);
    assert.strictEqual(res.status, 'INCONCLUSIVE');
    assert.strictEqual(res.applicability.reasonCode, 'ILL_CONDITIONED_NUMERICS');
  }
});

// GT-17: MV-02 — Non-finite coordinates (NaN / Infinity) -> INCONCLUSIVE
test('GT-17: MV-02 NaN / Infinity coordinates -> INCONCLUSIVE', () => {
  const nanInput: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: NaN, y: 0 },
      { id: 'C', x: 10, y: 10 },
      { id: 'D', x: 0, y: 10 }
    ]
  };
  const infInput: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 10, y: Infinity },
      { id: 'C', x: 10, y: 10 },
      { id: 'D', x: 0, y: 10 }
    ]
  };
  for (const inp of [nanInput, infInput]) {
    const res = verifyPtolemy(inp);
    assert.strictEqual(res.status, 'INCONCLUSIVE');
    assert.strictEqual(res.applicability.reasonCode, 'NON_FINITE_COORDINATE');
  }
});

// GT-18: MV-02 — Invalid declared referenceCircle (R = 0 or R = -5) -> INCONCLUSIVE
test('GT-18: MV-02 invalid declared referenceCircle -> INCONCLUSIVE', () => {
  const base = cyclicInputFromDeg([0, 90, 180, 270], 160);
  for (const badRadius of [0, -5, NaN]) {
    const res = verifyPtolemy({
      ...base,
      referenceCircle: { center: { id: 'O', x: 0, y: 0 }, radius: badRadius }
    });
    assert.strictEqual(res.status, 'INCONCLUSIVE');
    assert.strictEqual(res.applicability.reasonCode, 'INVALID_DECLARED_CIRCLE');
  }
});

// GT-19: MV-03 — Same MAJOR arc (< 90°) -> PASS
test('GT-19: MV-03 same MAJOR arc (< 90°) -> PASS', () => {
  const input = cyclicInputFromDeg([0, 80, 150, 270], 160); // chord AB, vertices C & D on major arc
  const res = verifyInscribedAngles(input, ['A', 'B'], ['C', 'D']);
  assert.strictEqual(res.checkId, 'MV-03');
  assert.strictEqual(res.status, 'PASS');
  assert.strictEqual(res.inputs.arcRelation, 'SAME_ARC');
  assert.strictEqual(res.inputs.arcClass, 'MAJOR_ARC');
  assert.ok((res.inputs.angle1Deg ?? 0) < 90);
  assert.ok(Math.abs((res.inputs.angle1Deg ?? 0) - 40) < 1e-9);
  assert.ok(Math.abs((res.inputs.angle2Deg ?? 0) - 40) < 1e-9);
});

// GT-20: MV-03 — Same MINOR arc (> 90°) -> PASS
test('GT-20: MV-03 same MINOR arc (> 90°) -> PASS', () => {
  const input = cyclicInputFromDeg([0, 30, 70, 120], 160); // chord AD, vertices B & C on minor arc
  const res = verifyInscribedAngles(input, ['A', 'D'], ['B', 'C']);
  assert.strictEqual(res.status, 'PASS');
  assert.strictEqual(res.inputs.arcRelation, 'SAME_ARC');
  assert.strictEqual(res.inputs.arcClass, 'MINOR_ARC');
  assert.ok(Math.abs((res.inputs.angle1Deg ?? 0) - 120) < 1e-9);
  assert.ok(Math.abs((res.inputs.angle2Deg ?? 0) - 120) < 1e-9);
});

// GT-21: MV-03 — Diameter, V1 and V2 on SAME semicircle -> PASS (90° = 90°)
test('GT-21: MV-03 diameter, same semicircle -> PASS', () => {
  const input = cyclicInputFromDeg([0, 40, 130, 180], 160); // chord AD is diameter, B & C on upper semicircle
  const res = verifyInscribedAngles(input, ['A', 'D'], ['B', 'C']);
  assert.strictEqual(res.status, 'PASS');
  assert.strictEqual(res.inputs.arcRelation, 'SAME_ARC');
  assert.strictEqual(res.inputs.arcClass, 'SEMICIRCLE');
  assert.ok(Math.abs((res.inputs.angle1Deg ?? 0) - 90) < 1e-9);
  assert.ok(Math.abs((res.inputs.angle2Deg ?? 0) - 90) < 1e-9);
});

// GT-22: MV-03 — Diameter, V1 and V2 on OPPOSITE semicircles -> NOT_APPLICABLE (NO false PASS!)
test('GT-22: MV-03 diameter, opposite semicircles -> NOT_APPLICABLE in both policies', () => {
  const input = cyclicInputFromDeg([0, 90, 180, 270], 160); // chord AC is diameter, B & D opposite
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyInscribedAngles(input, ['A', 'C'], ['B', 'D'], policy);
    assert.strictEqual(res.status, 'NOT_APPLICABLE');
    assert.strictEqual(res.applicability.reasonCode, 'OPPOSITE_ARCS');
    assert.strictEqual(res.inputs.arcRelation, 'OPPOSITE_ARCS');
    assert.strictEqual(res.inputs.orientationSign1, -res.inputs.orientationSign2!);
    assert.ok(Math.abs((res.inputs.angle1Deg ?? 0) - 90) < 1e-9);
    assert.ok(Math.abs((res.inputs.angle2Deg ?? 0) - 90) < 1e-9);
  }
});

// GT-23: MV-03 — Non-diameter, V1 (acute) and V2 (obtuse) on opposite arcs -> NOT_APPLICABLE
test('GT-23: MV-03 non-diameter opposite arcs -> NOT_APPLICABLE in both policies', () => {
  const input = cyclicInputFromDeg([0, 50, 100, 230], 160); // chord AC, B on minor (130°), D on major (50°)
  for (const policy of ['REQUIRE_CONCYCLIC', 'EVALUATE_DIRECT_CLAIM'] as const) {
    const res = verifyInscribedAngles(input, ['A', 'C'], ['B', 'D'], policy);
    assert.strictEqual(res.status, 'NOT_APPLICABLE');
    assert.strictEqual(res.applicability.reasonCode, 'OPPOSITE_ARCS');
    assert.ok(Math.abs((res.inputs.angle1Deg ?? 0) + (res.inputs.angle2Deg ?? 0) - 180) < 1e-9);
  }
});

// GT-24: MV-03 — CARTESIAN non-concyclic V2, same half-plane, REQUIRE_CONCYCLIC -> NOT_APPLICABLE
test('GT-24: MV-03 CARTESIAN non-concyclic same half-plane REQUIRE_CONCYCLIC -> NOT_APPLICABLE', () => {
  const input: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'P', x: -100, y: 0 },
      { id: 'Q', x: 100, y: 0 },
      { id: 'V1', x: 0, y: 100 },
      { id: 'V2', x: 40, y: 180 } // pushed outside circle R=100 centered at (0,0)
    ]
  };
  const res = verifyInscribedAngles(input, ['P', 'Q'], ['V1', 'V2'], 'REQUIRE_CONCYCLIC');
  assert.strictEqual(res.status, 'NOT_APPLICABLE');
  assert.strictEqual(res.applicability.observedConcyclicity, 'NOT_CONCYCLIC');
  assert.strictEqual(res.applicability.reasonCode, 'NOT_CONCYCLIC');
  assert.strictEqual(res.inputs.arcRelation, 'SAME_HALF_PLANE_NON_CONCYCLIC');
});

// GT-25: MV-03 — CARTESIAN non-concyclic V2, same half-plane, EVALUATE_DIRECT_CLAIM -> FAIL
test('GT-25: MV-03 CARTESIAN non-concyclic same half-plane EVALUATE_DIRECT_CLAIM -> FAIL', () => {
  const input: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'P', x: -100, y: 0 },
      { id: 'Q', x: 100, y: 0 },
      { id: 'V1', x: 0, y: 100 },
      { id: 'V2', x: 40, y: 180 }
    ]
  };
  const res = verifyInscribedAngles(input, ['P', 'Q'], ['V1', 'V2'], 'EVALUATE_DIRECT_CLAIM');
  assert.strictEqual(res.status, 'FAIL');
  assert.strictEqual(res.inputs.arcRelation, 'SAME_HALF_PLANE_NON_CONCYCLIC');
  assert.strictEqual(res.applicability.theoremPreconditionsSatisfied, false);
  assert.ok((res.residual ?? 0) > 0.1);
});

// GT-26: MV-03 — V1 collinear with chord PQ -> NOT_APPLICABLE
test('GT-26: MV-03 vertex collinear with chord -> NOT_APPLICABLE', () => {
  const input: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'P', x: 0, y: 0 },
      { id: 'Q', x: 100, y: 0 },
      { id: 'V1', x: 200, y: 0 }, // collinear with PQ
      { id: 'V2', x: 50, y: 80 }
    ]
  };
  const res = verifyInscribedAngles(input, ['P', 'Q'], ['V1', 'V2']);
  assert.strictEqual(res.status, 'NOT_APPLICABLE');
  assert.strictEqual(res.applicability.reasonCode, 'COLLINEAR_WITH_CHORD');
  assert.strictEqual(res.inputs.arcRelation, 'COLLINEAR_WITH_CHORD');
});

// GT-27: MV-01..03 — N = 3 or N = 5 without explicit 4-vertex selection -> NOT_APPLICABLE
test('GT-27: MV-01 & MV-02 vertex count N=3 and N=5 -> NOT_APPLICABLE', () => {
  const tri: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 10, y: 0 },
      { id: 'C', x: 5, y: 10 }
    ]
  };
  const pent: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 10, y: 0 },
      { id: 'B', x: 3, y: 9 },
      { id: 'C', x: -8, y: 6 },
      { id: 'D', x: -8, y: -6 },
      { id: 'E', x: 3, y: -9 }
    ]
  };
  const [ac3] = verifyOppositeAngles(tri);
  assert.strictEqual(ac3.status, 'NOT_APPLICABLE');
  assert.strictEqual(ac3.applicability.reasonCode, 'INVALID_VERTEX_COUNT');

  const pt3 = verifyPtolemy(tri);
  assert.strictEqual(pt3.status, 'NOT_APPLICABLE');
  assert.strictEqual(pt3.applicability.reasonCode, 'INVALID_VERTEX_COUNT');

  const [ac5] = verifyOppositeAngles(pent);
  assert.strictEqual(ac5.status, 'NOT_APPLICABLE');
  assert.strictEqual(ac5.applicability.reasonCode, 'AMBIGUOUS_VERTEX_SELECTION');

  const pt5 = verifyPtolemy(pent);
  assert.strictEqual(pt5.status, 'NOT_APPLICABLE');
  assert.strictEqual(pt5.applicability.reasonCode, 'AMBIGUOUS_VERTEX_SELECTION');
});

// GT-28: MV-03 — CYCLIC aliases P0..P3 vs A..D; CARTESIAN exact IDs; missing IDs
test('GT-28: MV-03 CYCLIC aliases, CARTESIAN exact IDs (no alias leak), missing IDs', () => {
  const cyclic = cyclicInputFromDeg([0, 80, 150, 270], 160);
  const aliasRes = verifyInscribedAngles(cyclic, ['P0', 'P1'], ['P2', 'P3']);
  assert.strictEqual(aliasRes.status, 'PASS');
  assert.deepStrictEqual(aliasRes.inputs.chordIds, ['A', 'B']);
  assert.deepStrictEqual(aliasRes.inputs.vertexIds, ['C', 'D']);

  const missingRes = verifyInscribedAngles(cyclic, ['A', 'B'], ['C', 'NO_SUCH_VERTEX']);
  assert.strictEqual(missingRes.status, 'NOT_APPLICABLE');
  assert.strictEqual(missingRes.applicability.reasonCode, 'MISSING_ENTITY_IDS');

  // In CARTESIAN, 'P0' must NOT alias to 'A'
  const cartNoAlias: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 100, y: 0 },
      { id: 'C', x: 100, y: 100 },
      { id: 'D', x: 0, y: 100 }
    ]
  };
  const cartFail = verifyInscribedAngles(cartNoAlias, ['P0', 'B'], ['C', 'D']);
  assert.strictEqual(cartFail.status, 'NOT_APPLICABLE');
  assert.strictEqual(cartFail.applicability.reasonCode, 'MISSING_ENTITY_IDS');
});

// Extra checks: near-degenerate almost-collinear, immutability, determinism, snapshot adapter
test('Extra A: near-degenerate almost-collinear quad -> NOT_APPLICABLE', () => {
  const nearCollinear: MathematicalVerificationInput = {
    domainProfile: 'CARTESIAN',
    vertices: [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 100, y: 1e-8 }, // |sin| ≈ 1e-10 <= TAU_SIN (1e-7)
      { id: 'C', x: 200, y: 0 },
      { id: 'D', x: 100, y: 50 }
    ]
  };
  const [ac] = verifyOppositeAngles(nearCollinear);
  assert.strictEqual(ac.status, 'NOT_APPLICABLE');
  assert.strictEqual(ac.applicability.reasonCode, 'DEGENERATE_OR_COLLINEAR');
  const pt = verifyPtolemy(nearCollinear);
  assert.strictEqual(pt.status, 'NOT_APPLICABLE');
  assert.strictEqual(pt.applicability.reasonCode, 'DEGENERATE_OR_COLLINEAR');
});

test('Extra B: immutability (deep-frozen input) & deterministic repeatability', () => {
  const frozen = deepFreeze(cyclicInputFromDeg([15, 85, 200, 315], 160));
  const before = JSON.stringify(frozen);

  const r1 = {
    mv01: verifyOppositeAngles(frozen),
    mv02: verifyPtolemy(frozen),
    mv03: verifyInscribedAngles(frozen, ['A', 'B'], ['C', 'D'])
  };
  const r2 = {
    mv01: verifyOppositeAngles(frozen),
    mv02: verifyPtolemy(frozen),
    mv03: verifyInscribedAngles(frozen, ['A', 'B'], ['C', 'D'])
  };

  assert.strictEqual(JSON.stringify(frozen), before);
  assert.deepStrictEqual(r1, r2);
});

test('Extra C: UniversalGeometryState & GeometryStateSnapshot adapters', () => {
  const geo = UniversalGeometryState.createCyclic(
    { id: 'O', x: 0, y: 0 },
    160,
    [0, 80 * DEG, 150 * DEG, 270 * DEG],
    'ADAPTER_TEST'
  );
  const aux = createEmptyAuxiliaryState();
  const snap = createGeometryStateSnapshot(geo, aux);
  const fromSnap = verificationInputFromSnapshot(snap);
  const fromState = verificationInputFromState(geo, aux);

  assert.strictEqual(verifyPtolemy(fromSnap).status, 'PASS');
  assert.strictEqual(verifyPtolemy(fromState).status, 'PASS');
  assert.deepStrictEqual(verifyPtolemy(fromSnap).inputs.diagonalsConstructed, { AC: false, BD: false });
});

console.log(`SUMMARY: PASS=${passedCount} FAIL=0 TOTAL=${passedCount}`);
