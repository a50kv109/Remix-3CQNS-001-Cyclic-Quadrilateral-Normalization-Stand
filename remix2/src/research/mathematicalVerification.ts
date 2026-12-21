/**
 * CQNS-001 — Stage 2.1: Headless Mathematical Verification Layer
 *
 * Pure, deterministic, read-only numeric verification of three geometric claims:
 * - MV-01: Opposite interior angles of a convex cyclic quadrilateral (A + C = π, B + D = π)
 * - MV-02: Ptolemy's metric equality (AC · BD = AB · CD + BC · DA)
 * - MV-03: Equal inscribed angles subtending the same chord on the same arc (∠PV₁Q = ∠PV₂Q)
 *
 * IMPORTANT:
 * - PASS indicates numeric agreement within a dimensionally consistent, scale-aware tolerance.
 * - PASS is NOT a formal mathematical proof of a theorem.
 * - Never mutates input states, arrays, or objects.
 * - Zero dependency on UI projection, PGS, TopologyGuard, or AgentInterface.
 */

import { GeometryCore } from '../kernel/dag/geometryCore';
import { UniversalGeometryState } from '../kernel/state/geometryState';
import { AuxiliaryState } from '../ui/types/auxiliaryTypes';
import { DomainProfile, Point, ReferenceCircle } from '../types/geometry';
import { GeometryStateSnapshot } from '../types/snapshot';

export type MathematicalCheckId = 'MV-01' | 'MV-02' | 'MV-03';

export type MathematicalCheckStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT_APPLICABLE'
  | 'INCONCLUSIVE';

export type MathematicalApplicabilityPolicy =
  | 'REQUIRE_CONCYCLIC'
  | 'EVALUATE_DIRECT_CLAIM';

export type MathematicalEvaluationKind =
  | 'THEOREM_INSTANCE_NUMERIC_CHECK'
  | 'DIRECT_CLAIM_NUMERIC_CHECK';

export type ObservedConcyclicity =
  | 'CONCYCLIC_ON_DECLARED_CIRCLE'
  | 'CONCYCLIC_ON_ESTIMATED_CIRCLE'
  | 'NOT_CONCYCLIC'
  | 'INDETERMINATE';

export type ApplicabilityReasonCode =
  | 'INVALID_VERTEX_COUNT'
  | 'NON_FINITE_COORDINATE'
  | 'COINCIDENT_VERTICES'
  | 'DEGENERATE_OR_COLLINEAR'
  | 'SELF_INTERSECTING_OR_NON_CONVEX'
  | 'INVALID_DECLARED_CIRCLE'
  | 'NOT_CONCYCLIC'
  | 'OPPOSITE_ARCS'
  | 'OPPOSITE_HALF_PLANES'
  | 'COLLINEAR_WITH_CHORD'
  | 'MISSING_ENTITY_IDS'
  | 'AMBIGUOUS_VERTEX_SELECTION'
  | 'ILL_CONDITIONED_NUMERICS';

export interface MathematicalApplicability {
  /** Whether ALL structural and geometric preconditions of the theorem hold. */
  readonly theoremPreconditionsSatisfied: boolean;
  /** Whether evaluating PASS/FAIL is allowed under the selected policy. */
  readonly evaluationAllowed: boolean;
  readonly domainProfileDeclared: DomainProfile;
  readonly observedConcyclicity: ObservedConcyclicity;
  readonly reasonCode?: ApplicabilityReasonCode;
  readonly details?: string;
}

export interface VerificationToleranceInfo {
  readonly unit: 'rad' | 'length_sq' | 'dimensionless';
  readonly absolute: number;
  readonly relative: number;
  readonly scale: number;
  readonly conditionRatio: number;
}

export interface VerificationCheckResult<TInputs = Record<string, unknown>> {
  readonly checkId: MathematicalCheckId;
  readonly claimLabel: string;
  readonly status: MathematicalCheckStatus;
  readonly policy: MathematicalApplicabilityPolicy;
  readonly evaluationKind: MathematicalEvaluationKind;
  readonly applicability: MathematicalApplicability;
  readonly inputs: TInputs;
  readonly computedLeft?: number;
  readonly computedRight?: number;
  readonly residual?: number;
  readonly tolerance?: VerificationToleranceInfo;
  /** Explicit marker: numeric check is NOT a formal proof. */
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly diagnosticMessage: string;
}

export type CircleSource =
  | 'DECLARED_REFERENCE_CIRCLE'
  | 'ESTIMATED_FROM_VERTICES'
  | 'NONE';

export interface OppositeAnglesInputs {
  readonly pair: 'A_C' | 'B_D';
  readonly vertexOrderIds: readonly [string, string, string, string];
  readonly vertexAngle1Rad?: number;
  readonly vertexAngle2Rad?: number;
  readonly vertexAngle1Deg?: number;
  readonly vertexAngle2Deg?: number;
  readonly concyclicityResidualRatio?: number;
  readonly circleSource?: CircleSource;
}

export interface PtolemyInputs {
  readonly vertexOrderIds: readonly [string, string, string, string];
  readonly lengths?: {
    readonly AB: number;
    readonly BC: number;
    readonly CD: number;
    readonly DA: number;
    readonly AC: number;
    readonly BD: number;
  };
  /** Construction lineage metadata ONLY — never required for PASS or NOT_APPLICABLE. */
  readonly diagonalsConstructed?: {
    readonly AC: boolean;
    readonly BD: boolean;
  };
  readonly concyclicityResidualRatio?: number;
  readonly circleSource?: CircleSource;
}

export type ChordArcRelation =
  | 'SAME_ARC'
  | 'OPPOSITE_ARCS'
  | 'SAME_HALF_PLANE_NON_CONCYCLIC'
  | 'OPPOSITE_HALF_PLANES_NON_CONCYCLIC'
  | 'COLLINEAR_WITH_CHORD';

export interface InscribedAnglesInputs {
  readonly chordIds: readonly [string, string];
  readonly vertexIds: readonly [string, string];
  readonly orientationSign1?: -1 | 0 | 1;
  readonly orientationSign2?: -1 | 0 | 1;
  readonly normalizedSin1?: number;
  readonly normalizedSin2?: number;
  readonly arcRelation?: ChordArcRelation;
  readonly arcClass?: 'MAJOR_ARC' | 'MINOR_ARC' | 'SEMICIRCLE';
  readonly angle1Rad?: number;
  readonly angle2Rad?: number;
  readonly angle1Deg?: number;
  readonly angle2Deg?: number;
  readonly concyclicityResidualRatio?: number;
  readonly circleSource?: CircleSource;
}

export interface MathematicalVerificationInput {
  readonly domainProfile: DomainProfile;
  readonly vertices: readonly Point[];
  readonly referenceCircle?: ReferenceCircle;
  /** Optional construction lineage metadata ONLY — never a precondition for PASS. */
  readonly diagonalsConstructed?: {
    readonly AC: boolean;
    readonly BD: boolean;
  };
}

// Dimensionless numerical tolerances (Revision 2, Section 6.1)
const REL_COINCIDENT_TOL = 1e-9;
const TAU_SIN = 1e-7;
const TAU_CIRC_DET = 1e-7;
const BASE_REL_TOL_CIRC = 1e-8;
const BASE_REL_TOL_PTOLEMY = 1e-9;
const BASE_TOL_RAD = 1e-6;
const COORD_COND_LIMIT = 1e-6;
const ANGLE_COND_LIMIT = 1e-5;
const COND_SAFETY_FACTOR = 1e3;

const CANONICAL_CYCLIC_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
const LEGACY_CYCLIC_ALIAS_TO_CANONICAL: Readonly<Record<string, string>> = {
  P0: 'A',
  P1: 'B',
  P2: 'C',
  P3: 'D'
};

const RAD_TO_DEG = 180 / Math.PI;

/**
 * Pure adapter: builds verification input from UniversalGeometryState without mutating it.
 * For CYCLIC states, assigns canonical IDs A..F (matching snapshot conventions).
 * For CARTESIAN states, preserves original vertex IDs and NEVER fabricates a referenceCircle.
 */
export function verificationInputFromState(
  state: UniversalGeometryState,
  auxiliaryState?: AuxiliaryState
): MathematicalVerificationInput {
  const derived = state.getDerivedCartesianVertices();
  const isCyclic = state.domainProfile === 'CYCLIC';

  const vertices: readonly Point[] = derived.map((v, idx) => ({
    id: isCyclic ? (CANONICAL_CYCLIC_LABELS[idx] ?? v.id) : v.id,
    x: v.x,
    y: v.y
  }));

  let referenceCircle: ReferenceCircle | undefined;
  if (isCyclic && state.canonicalInputs.domainProfile === 'CYCLIC') {
    const rc = state.canonicalInputs.referenceCircle;
    referenceCircle = {
      center: { id: rc.center.id, x: rc.center.x, y: rc.center.y },
      radius: rc.radius
    };
  }

  let diagonalsConstructed: { readonly AC: boolean; readonly BD: boolean } | undefined;
  if (auxiliaryState && vertices.length === 4) {
    const id0 = vertices[0].id;
    const id1 = vertices[1].id;
    const id2 = vertices[2].id;
    const id3 = vertices[3].id;
    const hasEdge = (a: string, b: string) =>
      auxiliaryState.segments.some(
        (seg) =>
          (seg.p1Id === a && seg.p2Id === b) ||
          (seg.p1Id === b && seg.p2Id === a)
      );
    diagonalsConstructed = {
      AC: hasEdge(id0, id2),
      BD: hasEdge(id1, id3)
    };
  }

  return {
    domainProfile: state.domainProfile,
    vertices,
    ...(referenceCircle !== undefined ? { referenceCircle } : {}),
    ...(diagonalsConstructed !== undefined ? { diagonalsConstructed } : {})
  };
}

/**
 * Pure adapter: builds verification input from GeometryStateSnapshot without mutating it.
 */
export function verificationInputFromSnapshot(
  snapshot: GeometryStateSnapshot
): MathematicalVerificationInput {
  const canonicalPoints = snapshot.points.filter((p) => p.type === 'canonical');
  const vertices: readonly Point[] = canonicalPoints.map((p) => ({
    id: p.id,
    x: p.x,
    y: p.y
  }));

  const refCircle = snapshot.parameters.referenceCircle;
  const referenceCircle: ReferenceCircle | undefined = refCircle
    ? {
        center: { id: refCircle.center.id, x: refCircle.center.x, y: refCircle.center.y },
        radius: refCircle.radius
      }
    : undefined;

  let diagonalsConstructed: { readonly AC: boolean; readonly BD: boolean } | undefined;
  if (vertices.length === 4) {
    const id0 = vertices[0].id;
    const id1 = vertices[1].id;
    const id2 = vertices[2].id;
    const id3 = vertices[3].id;
    const hasConstruction = (a: string, b: string) =>
      snapshot.constructions.some((c) => {
        if (!c.parentIds || c.parentIds.length < 2) return false;
        return (
          (c.type === 'segment' || c.type === 'diagonal') &&
          ((c.parentIds[0] === a && c.parentIds[1] === b) ||
            (c.parentIds[0] === b && c.parentIds[1] === a))
        );
      });
    diagonalsConstructed = {
      AC: hasConstruction(id0, id2),
      BD: hasConstruction(id1, id3)
    };
  }

  return {
    domainProfile: snapshot.metadata.domainProfile,
    vertices,
    ...(referenceCircle !== undefined ? { referenceCircle } : {}),
    ...(diagonalsConstructed !== undefined ? { diagonalsConstructed } : {})
  };
}

// ---------------------------------------------------------------------------
// Internal Pure Geometric & Numerical Helpers
// ---------------------------------------------------------------------------

function evalKindFor(policy: MathematicalApplicabilityPolicy): MathematicalEvaluationKind {
  return policy === 'REQUIRE_CONCYCLIC'
    ? 'THEOREM_INSTANCE_NUMERIC_CHECK'
    : 'DIRECT_CLAIM_NUMERIC_CHECK';
}

function cross(ux: number, uy: number, vx: number, vy: number): number {
  return ux * vy - uy * vx;
}

function dot(ux: number, uy: number, vx: number, vy: number): number {
  return ux * vx + uy * vy;
}

/**
 * Numerically stable interior angle at vertex V between rays V→P and V→Q in [0, π].
 * Never uses arc gaps or acos clamping.
 */
function interiorAngleRad(p: Point, vertex: Point, q: Point): number {
  const ux = p.x - vertex.x;
  const uy = p.y - vertex.y;
  const vx = q.x - vertex.x;
  const vy = q.y - vertex.y;
  return Math.atan2(Math.abs(cross(ux, uy, vx, vy)), dot(ux, uy, vx, vy));
}

function areAllPointsFinite(pts: readonly Point[]): boolean {
  return pts.every(
    (p) =>
      p !== null &&
      p !== undefined &&
      typeof p.x === 'number' &&
      typeof p.y === 'number' &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.y)
  );
}

interface PairwiseMetrics {
  readonly minEdge: number;
  readonly maxEdge: number;
  readonly coordScale: number;
  readonly conditionRatio: number;
}

function computePairwiseMetrics(pts: readonly Point[]): PairwiseMetrics | null {
  let minEdge = Infinity;
  let maxEdge = 0;
  let maxCoord = 0;

  for (let i = 0; i < pts.length; i++) {
    const ax = Math.abs(pts[i].x);
    const ay = Math.abs(pts[i].y);
    if (ax > maxCoord) maxCoord = ax;
    if (ay > maxCoord) maxCoord = ay;

    for (let j = i + 1; j < pts.length; j++) {
      const d = GeometryCore.distance(pts[i], pts[j]);
      if (!Number.isFinite(d)) return null;
      if (d < minEdge) minEdge = d;
      if (d > maxEdge) maxEdge = d;
    }
  }

  const coordScale = Math.max(maxCoord, maxEdge);
  const conditionRatio = maxEdge > 0 ? coordScale / maxEdge : Infinity;

  return { minEdge, maxEdge, coordScale, conditionRatio };
}

function isDeclaredCircleValid(rc: ReferenceCircle): boolean {
  return Boolean(
    rc &&
    rc.center &&
    typeof rc.center.x === 'number' &&
    Number.isFinite(rc.center.x) &&
    typeof rc.center.y === 'number' &&
    Number.isFinite(rc.center.y) &&
    typeof rc.radius === 'number' &&
    Number.isFinite(rc.radius) &&
    rc.radius > 0
  );
}

type QuadOrderCheck =
  | { readonly valid: true; readonly orientation: 'CCW' | 'CW' }
  | {
      readonly valid: false;
      readonly reasonCode: 'DEGENERATE_OR_COLLINEAR' | 'SELF_INTERSECTING_OR_NON_CONVEX';
      readonly details: string;
    };

/**
 * For N = 4, identical strict turn signs (with |sin| > TAU_SIN) are BOTH necessary and
 * sufficient for a simple strictly convex quadrilateral (CW or CCW).
 */
function checkConvexQuadOrder(pts: readonly [Point, Point, Point, Point]): QuadOrderCheck {
  let commonSign: 1 | -1 | 0 = 0;

  for (let i = 0; i < 4; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % 4];
    const p2 = pts[(i + 2) % 4];
    const e1x = p1.x - p0.x;
    const e1y = p1.y - p0.y;
    const e2x = p2.x - p1.x;
    const e2y = p2.y - p1.y;
    const l1 = GeometryCore.distance(p0, p1);
    const l2 = GeometryCore.distance(p1, p2);
    if (!Number.isFinite(l1) || !Number.isFinite(l2) || l1 <= 0 || l2 <= 0) {
      return {
        valid: false,
        reasonCode: 'DEGENERATE_OR_COLLINEAR',
        details: `Degenerate edge at vertex index ${i}.`
      };
    }
    const normSin = cross(e1x, e1y, e2x, e2y) / (l1 * l2);
    if (!Number.isFinite(normSin) || Math.abs(normSin) <= TAU_SIN) {
      return {
        valid: false,
        reasonCode: 'DEGENERATE_OR_COLLINEAR',
        details: `Near-collinear turn at vertex ${p1.id} (|sin| = ${Math.abs(normSin).toExponential(3)} <= ${TAU_SIN}).`
      };
    }
    const turnSign: 1 | -1 = normSin > 0 ? 1 : -1;
    if (commonSign === 0) {
      commonSign = turnSign;
    } else if (turnSign !== commonSign) {
      return {
        valid: false,
        reasonCode: 'SELF_INTERSECTING_OR_NON_CONVEX',
        details: 'Turn signs alternate around quadrilateral boundary (self-intersecting or concave).'
      };
    }
  }

  return { valid: true, orientation: commonSign > 0 ? 'CCW' : 'CW' };
}

interface ConcyclicityAssessment {
  readonly observed: ObservedConcyclicity;
  readonly circleSource: CircleSource;
  readonly residualRatio?: number;
  readonly relTolCirc?: number;
  readonly reasonCode?: 'INVALID_DECLARED_CIRCLE' | 'ILL_CONDITIONED_NUMERICS' | 'NOT_CONCYCLIC';
  readonly details?: string;
}

/**
 * Independent coordinate-based concyclicity check.
 * NEVER trusts domainProfile === 'CYCLIC' without checking actual vertex distances.
 */
function assessConcyclicity(
  pts: readonly [Point, Point, Point, Point],
  referenceCircle: ReferenceCircle | undefined,
  metrics: PairwiseMetrics
): ConcyclicityAssessment {
  if (referenceCircle !== undefined) {
    if (!isDeclaredCircleValid(referenceCircle)) {
      return {
        observed: 'INDETERMINATE',
        circleSource: 'DECLARED_REFERENCE_CIRCLE',
        reasonCode: 'INVALID_DECLARED_CIRCLE',
        details: 'Declared referenceCircle has non-finite center/radius or radius <= 0.'
      };
    }

    const { center, radius } = referenceCircle;
    let maxRelDev = 0;
    for (const p of pts) {
      const dist = GeometryCore.distance(p, center);
      const relDev = Math.abs(dist - radius) / radius;
      if (!Number.isFinite(relDev)) {
        return {
          observed: 'INDETERMINATE',
          circleSource: 'DECLARED_REFERENCE_CIRCLE',
          reasonCode: 'ILL_CONDITIONED_NUMERICS',
          details: 'Non-finite radial deviation relative to declared referenceCircle.'
        };
      }
      if (relDev > maxRelDev) maxRelDev = relDev;
    }

    // Account for possible offset between declared circle center and vertex set
    const centerCoordScale = Math.max(
      metrics.coordScale,
      Math.abs(center.x),
      Math.abs(center.y),
      radius
    );
    const circleCond = centerCoordScale / Math.max(metrics.maxEdge, radius);
    if (!Number.isFinite(circleCond) || circleCond * Number.EPSILON >= COORD_COND_LIMIT) {
      return {
        observed: 'INDETERMINATE',
        circleSource: 'DECLARED_REFERENCE_CIRCLE',
        reasonCode: 'ILL_CONDITIONED_NUMERICS',
        details: 'Declared circle coordinates are too ill-conditioned for double precision.'
      };
    }

    const relTolCirc = Math.max(BASE_REL_TOL_CIRC, COND_SAFETY_FACTOR * circleCond * Number.EPSILON);
    if (maxRelDev <= relTolCirc) {
      return {
        observed: 'CONCYCLIC_ON_DECLARED_CIRCLE',
        circleSource: 'DECLARED_REFERENCE_CIRCLE',
        residualRatio: maxRelDev,
        relTolCirc
      };
    }

    return {
      observed: 'NOT_CONCYCLIC',
      circleSource: 'DECLARED_REFERENCE_CIRCLE',
      residualRatio: maxRelDev,
      relTolCirc,
      reasonCode: 'NOT_CONCYCLIC',
      details: `Max radial deviation ratio ${maxRelDev.toExponential(3)} exceeds tolerance ${relTolCirc.toExponential(3)} on declared referenceCircle.`
    };
  }

  // No declared referenceCircle (e.g. CARTESIAN): estimate circumcircle from best-conditioned triple
  // in shifted coordinates relative to triple origin P0 to avoid cancellation.
  const triples: readonly (readonly [number, number, number])[] = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3]
  ];

  let bestTriple: readonly [number, number, number] | null = null;
  let bestQuality = 0;

  for (const t of triples) {
    const p0 = pts[t[0]];
    const p1 = pts[t[1]];
    const p2 = pts[t[2]];
    const bx = p1.x - p0.x;
    const by = p1.y - p0.y;
    const cx = p2.x - p0.x;
    const cy = p2.y - p0.y;
    const lb = Math.hypot(bx, by);
    const lc = Math.hypot(cx, cy);
    if (!Number.isFinite(lb) || !Number.isFinite(lc) || lb <= 0 || lc <= 0) continue;
    const quality = (2 * Math.abs(cross(bx, by, cx, cy))) / (lb * lc);
    if (Number.isFinite(quality) && quality > bestQuality) {
      bestQuality = quality;
      bestTriple = t;
    }
  }

  if (!bestTriple || bestQuality <= TAU_CIRC_DET) {
    return {
      observed: 'INDETERMINATE',
      circleSource: 'NONE',
      reasonCode: 'ILL_CONDITIONED_NUMERICS',
      details: 'No well-conditioned vertex triple available to determine an estimated circumcircle.'
    };
  }

  const p0 = pts[bestTriple[0]];
  const p1 = pts[bestTriple[1]];
  const p2 = pts[bestTriple[2]];
  const bx = p1.x - p0.x;
  const by = p1.y - p0.y;
  const cx = p2.x - p0.x;
  const cy = p2.y - p0.y;
  const det = 2 * cross(bx, by, cx, cy);
  const bSq = bx * bx + by * by;
  const cSq = cx * cx + cy * cy;
  const ox = (cy * bSq - by * cSq) / det;
  const oy = (bx * cSq - cx * bSq) / det;
  const estRadius = Math.hypot(ox, oy);
  const estCenter: Point = { id: '__est_O', x: p0.x + ox, y: p0.y + oy };

  if (
    !Number.isFinite(estCenter.x) ||
    !Number.isFinite(estCenter.y) ||
    !Number.isFinite(estRadius) ||
    estRadius <= 0
  ) {
    return {
      observed: 'INDETERMINATE',
      circleSource: 'NONE',
      reasonCode: 'ILL_CONDITIONED_NUMERICS',
      details: 'Estimated circumcenter or radius is non-finite or non-positive.'
    };
  }

  const radiusCond = Math.max(metrics.conditionRatio, estRadius / metrics.maxEdge);
  if (!Number.isFinite(radiusCond) || radiusCond * Number.EPSILON >= COORD_COND_LIMIT) {
    return {
      observed: 'INDETERMINATE',
      circleSource: 'ESTIMATED_FROM_VERTICES',
      reasonCode: 'ILL_CONDITIONED_NUMERICS',
      details: 'Estimated circumcircle radius conditioning exceeds double-precision reliability limit.'
    };
  }

  let maxRelDev = 0;
  for (const p of pts) {
    const dist = GeometryCore.distance(p, estCenter);
    const relDev = Math.abs(dist - estRadius) / estRadius;
    if (!Number.isFinite(relDev)) {
      return {
        observed: 'INDETERMINATE',
        circleSource: 'ESTIMATED_FROM_VERTICES',
        reasonCode: 'ILL_CONDITIONED_NUMERICS',
        details: 'Non-finite radial deviation on estimated circumcircle.'
      };
    }
    if (relDev > maxRelDev) maxRelDev = relDev;
  }

  const relTolCirc = Math.max(BASE_REL_TOL_CIRC, COND_SAFETY_FACTOR * radiusCond * Number.EPSILON);
  if (maxRelDev <= relTolCirc) {
    return {
      observed: 'CONCYCLIC_ON_ESTIMATED_CIRCLE',
      circleSource: 'ESTIMATED_FROM_VERTICES',
      residualRatio: maxRelDev,
      relTolCirc
    };
  }

  return {
    observed: 'NOT_CONCYCLIC',
    circleSource: 'ESTIMATED_FROM_VERTICES',
    residualRatio: maxRelDev,
    relTolCirc,
    reasonCode: 'NOT_CONCYCLIC',
    details: `Estimated circumcircle residual ratio ${maxRelDev.toExponential(3)} exceeds tolerance ${relTolCirc.toExponential(3)}.`
  };
}

function makeNonEvalResult<TInputs>(
  checkId: MathematicalCheckId,
  claimLabel: string,
  status: 'NOT_APPLICABLE' | 'INCONCLUSIVE',
  policy: MathematicalApplicabilityPolicy,
  domainProfileDeclared: DomainProfile,
  observedConcyclicity: ObservedConcyclicity,
  reasonCode: ApplicabilityReasonCode,
  diagnosticMessage: string,
  inputs: TInputs,
  details?: string
): VerificationCheckResult<TInputs> {
  return {
    checkId,
    claimLabel,
    status,
    policy,
    evaluationKind: evalKindFor(policy),
    applicability: {
      theoremPreconditionsSatisfied: false,
      evaluationAllowed: false,
      domainProfileDeclared,
      observedConcyclicity,
      reasonCode,
      ...(details !== undefined ? { details } : {})
    },
    inputs,
    evidenceKind: 'NUMERIC_CHECK',
    diagnosticMessage
  };
}

function vertexTupleIds(pts: readonly [Point, Point, Point, Point]): readonly [string, string, string, string] {
  return [pts[0].id, pts[1].id, pts[2].id, pts[3].id];
}

function safePlaceholderIds(vertices: readonly Point[]): readonly [string, string, string, string] {
  return [
    vertices[0]?.id ?? 'MISSING_0',
    vertices[1]?.id ?? 'MISSING_1',
    vertices[2]?.id ?? 'MISSING_2',
    vertices[3]?.id ?? 'MISSING_3'
  ];
}

/**
 * Safely resolves a vertex ID:
 * - CYCLIC: accepts canonical IDs (A..F) and legacy aliases P0..P3 (only if no collision with an existing ID).
 * - CARTESIAN: exact match against original v.id ONLY (no aliasing).
 */
function resolveVertexById(
  vertices: readonly Point[],
  domainProfile: DomainProfile,
  requestedId: string
): Point | undefined {
  const exact = vertices.find((v) => v.id === requestedId);
  if (exact) return exact;

  if (domainProfile === 'CYCLIC') {
    const mapped = LEGACY_CYCLIC_ALIAS_TO_CANONICAL[requestedId];
    if (mapped) {
      return vertices.find((v) => v.id === mapped);
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// MV-01: Opposite Angles (∠A + ∠C = π, ∠B + ∠D = π)
// ---------------------------------------------------------------------------

/**
 * Verifies both pairs of opposite interior angles ((V0, V2) and (V1, V3))
 * strictly from Cartesian vertex coordinates (never from arc gaps).
 */
export function verifyOppositeAngles(
  input: MathematicalVerificationInput,
  policy: MathematicalApplicabilityPolicy = 'REQUIRE_CONCYCLIC'
): readonly [
  VerificationCheckResult<OppositeAnglesInputs>,
  VerificationCheckResult<OppositeAnglesInputs>
] {
  const { domainProfile, vertices, referenceCircle } = input;
  const pairs: readonly { readonly pair: 'A_C' | 'B_D'; readonly claimLabel: string; readonly i1: number; readonly i2: number }[] = [
    { pair: 'A_C', claimLabel: 'OPPOSITE_ANGLES_AC', i1: 0, i2: 2 },
    { pair: 'B_D', claimLabel: 'OPPOSITE_ANGLES_BD', i1: 1, i2: 3 }
  ];

  const emitBothNonEval = (
    status: 'NOT_APPLICABLE' | 'INCONCLUSIVE',
    observed: ObservedConcyclicity,
    reasonCode: ApplicabilityReasonCode,
    message: string,
    extra?: { readonly concyclicityResidualRatio?: number; readonly circleSource?: CircleSource; readonly details?: string }
  ): readonly [VerificationCheckResult<OppositeAnglesInputs>, VerificationCheckResult<OppositeAnglesInputs>] => {
    const ids = vertices.length === 4
      ? vertexTupleIds([vertices[0], vertices[1], vertices[2], vertices[3]])
      : safePlaceholderIds(vertices);
    return [
      makeNonEvalResult(
        'MV-01',
        pairs[0].claimLabel,
        status,
        policy,
        domainProfile,
        observed,
        reasonCode,
        message,
        {
          pair: pairs[0].pair,
          vertexOrderIds: ids,
          ...(extra?.concyclicityResidualRatio !== undefined ? { concyclicityResidualRatio: extra.concyclicityResidualRatio } : {}),
          ...(extra?.circleSource !== undefined ? { circleSource: extra.circleSource } : {})
        },
        extra?.details
      ),
      makeNonEvalResult(
        'MV-01',
        pairs[1].claimLabel,
        status,
        policy,
        domainProfile,
        observed,
        reasonCode,
        message,
        {
          pair: pairs[1].pair,
          vertexOrderIds: ids,
          ...(extra?.concyclicityResidualRatio !== undefined ? { concyclicityResidualRatio: extra.concyclicityResidualRatio } : {}),
          ...(extra?.circleSource !== undefined ? { circleSource: extra.circleSource } : {})
        },
        extra?.details
      )
    ];
  };

  // Step 1: Vertex count
  if (vertices.length < 4) {
    return emitBothNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'INVALID_VERTEX_COUNT',
      `Opposite-angle check requires 4 vertices, received ${vertices.length}.`
    );
  }
  if (vertices.length > 4) {
    return emitBothNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'AMBIGUOUS_VERTEX_SELECTION',
      `Opposite-angle check requires exactly 4 vertices, received ${vertices.length}.`
    );
  }

  const quad: readonly [Point, Point, Point, Point] = [vertices[0], vertices[1], vertices[2], vertices[3]];

  // Step 2: Finite coordinates
  if (!areAllPointsFinite(quad)) {
    return emitBothNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'NON_FINITE_COORDINATE',
      'One or more vertices contain non-finite coordinates.'
    );
  }

  // Step 3: Valid declared referenceCircle (if provided)
  if (referenceCircle !== undefined && !isDeclaredCircleValid(referenceCircle)) {
    return emitBothNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'INVALID_DECLARED_CIRCLE',
      'Declared referenceCircle is invalid (non-finite or non-positive radius).',
      { circleSource: 'DECLARED_REFERENCE_CIRCLE' }
    );
  }

  // Step 4 & 5: Pairwise distances, coincidence & conditioning
  const metrics = computePairwiseMetrics(quad);
  if (!metrics) {
    return emitBothNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Non-finite pairwise distance encountered.'
    );
  }
  if (metrics.maxEdge <= 0 || metrics.minEdge <= REL_COINCIDENT_TOL * metrics.maxEdge) {
    return emitBothNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'COINCIDENT_VERTICES',
      'Two or more vertices are coincident within scale-aware tolerance.'
    );
  }
  if (!Number.isFinite(metrics.conditionRatio) || metrics.conditionRatio * Number.EPSILON >= COORD_COND_LIMIT) {
    return emitBothNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Coordinate offset/scale ratio is too poor for reliable double-precision verification.',
      { details: `conditionRatio * Number.EPSILON = ${(metrics.conditionRatio * Number.EPSILON).toExponential(3)} >= ${COORD_COND_LIMIT}.` }
    );
  }

  // Step 6 & 7: Collinearity, simplicity & convexity
  const orderCheck = checkConvexQuadOrder(quad);
  if (!orderCheck.valid) {
    return emitBothNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      orderCheck.reasonCode,
      orderCheck.reasonCode === 'DEGENERATE_OR_COLLINEAR'
        ? 'Opposite-angle check is not applicable: quadrilateral is degenerate or collinear.'
        : 'Opposite-angle check is not applicable: quadrilateral is self-intersecting or concave.',
      { details: orderCheck.details }
    );
  }

  // Step 8 & 9: Independent concyclicity verification
  const concyc = assessConcyclicity(quad, referenceCircle, metrics);
  if (concyc.observed === 'INDETERMINATE') {
    return emitBothNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      concyc.reasonCode ?? 'ILL_CONDITIONED_NUMERICS',
      'Concyclicity could not be determined reliably from current coordinates.',
      {
        concyclicityResidualRatio: concyc.residualRatio,
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  const isConcyclic =
    concyc.observed === 'CONCYCLIC_ON_DECLARED_CIRCLE' ||
    concyc.observed === 'CONCYCLIC_ON_ESTIMATED_CIRCLE';

  // Step 10: Policy gate
  if (policy === 'REQUIRE_CONCYCLIC' && !isConcyclic) {
    return emitBothNonEval(
      'NOT_APPLICABLE',
      concyc.observed,
      'NOT_CONCYCLIC',
      'Opposite-angle theorem check is not applicable: vertices are not concyclic.',
      {
        concyclicityResidualRatio: concyc.residualRatio,
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  // Step 11–13: Evaluate each opposite angle pair purely from coordinates
  const ids = vertexTupleIds(quad);
  const evaluatePair = (spec: {
    readonly pair: 'A_C' | 'B_D';
    readonly claimLabel: string;
    readonly i1: number;
    readonly i2: number;
  }): VerificationCheckResult<OppositeAnglesInputs> => {
    const v1 = quad[spec.i1];
    const v1Prev = quad[(spec.i1 + 3) % 4];
    const v1Next = quad[(spec.i1 + 1) % 4];
    const v2 = quad[spec.i2];
    const v2Prev = quad[(spec.i2 + 3) % 4];
    const v2Next = quad[(spec.i2 + 1) % 4];

    const minArm = Math.min(
      GeometryCore.distance(v1Prev, v1),
      GeometryCore.distance(v1Next, v1),
      GeometryCore.distance(v2Prev, v2),
      GeometryCore.distance(v2Next, v2)
    );
    const armAspect = minArm > 0 ? metrics.maxEdge / minArm : Infinity;
    const angleNoise = metrics.conditionRatio * armAspect * Number.EPSILON;

    if (!Number.isFinite(angleNoise) || angleNoise >= ANGLE_COND_LIMIT) {
      return makeNonEvalResult(
        'MV-01',
        spec.claimLabel,
        'INCONCLUSIVE',
        policy,
        domainProfile,
        concyc.observed,
        'ILL_CONDITIONED_NUMERICS',
        'Angular conditioning is too poor for reliable opposite-angle verification.',
        {
          pair: spec.pair,
          vertexOrderIds: ids,
          ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
          circleSource: concyc.circleSource
        },
        `conditionRatio * armAspect * Number.EPSILON = ${angleNoise.toExponential(3)} >= ${ANGLE_COND_LIMIT}.`
      );
    }

    const angle1Rad = interiorAngleRad(v1Prev, v1, v1Next);
    const angle2Rad = interiorAngleRad(v2Prev, v2, v2Next);
    const computedLeft = angle1Rad + angle2Rad;
    const computedRight = Math.PI;
    const residual = Math.abs(computedLeft - computedRight);

    if (!Number.isFinite(angle1Rad) || !Number.isFinite(angle2Rad) || !Number.isFinite(residual)) {
      return makeNonEvalResult(
        'MV-01',
        spec.claimLabel,
        'INCONCLUSIVE',
        policy,
        domainProfile,
        concyc.observed,
        'ILL_CONDITIONED_NUMERICS',
        'Non-finite interior angle computation.',
        {
          pair: spec.pair,
          vertexOrderIds: ids,
          ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
          circleSource: concyc.circleSource
        }
      );
    }

    const tolRad = Math.max(BASE_TOL_RAD, COND_SAFETY_FACTOR * angleNoise);
    const passed = residual <= tolRad;
    const sumDeg = computedLeft * RAD_TO_DEG;
    const resDeg = residual * RAD_TO_DEG;

    const theoremNote = isConcyclic
      ? 'numeric check, not a formal proof.'
      : 'Theorem preconditions are NOT satisfied (not concyclic).';

    return {
      checkId: 'MV-01',
      claimLabel: spec.claimLabel,
      status: passed ? 'PASS' : 'FAIL',
      policy,
      evaluationKind: evalKindFor(policy),
      applicability: {
        theoremPreconditionsSatisfied: isConcyclic,
        evaluationAllowed: true,
        domainProfileDeclared: domainProfile,
        observedConcyclicity: concyc.observed,
        ...(!isConcyclic ? { reasonCode: 'NOT_CONCYCLIC' as const } : {})
      },
      inputs: {
        pair: spec.pair,
        vertexOrderIds: ids,
        vertexAngle1Rad: angle1Rad,
        vertexAngle2Rad: angle2Rad,
        vertexAngle1Deg: angle1Rad * RAD_TO_DEG,
        vertexAngle2Deg: angle2Rad * RAD_TO_DEG,
        ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
        circleSource: concyc.circleSource
      },
      computedLeft,
      computedRight,
      residual,
      tolerance: {
        unit: 'rad',
        absolute: tolRad,
        relative: 0,
        scale: Math.PI,
        conditionRatio: metrics.conditionRatio
      },
      evidenceKind: 'NUMERIC_CHECK',
      diagnosticMessage: passed
        ? `${policy === 'REQUIRE_CONCYCLIC' ? 'Opposite angle sum' : 'Direct numeric claim'} holds: ∠${v1.id} + ∠${v2.id} = ${sumDeg.toFixed(6)}° (residual ${resDeg.toExponential(3)}°; ${theoremNote})`
        : `${policy === 'REQUIRE_CONCYCLIC' ? 'Opposite angle sum' : 'Direct numeric claim'} failed: ∠${v1.id} + ∠${v2.id} = ${sumDeg.toFixed(6)}° differs from 180.000000° by ${resDeg.toFixed(6)}°. ${theoremNote}`
    };
  };

  return [evaluatePair(pairs[0]), evaluatePair(pairs[1])];
}

// ---------------------------------------------------------------------------
// MV-02: Ptolemy's Equality (AC · BD = AB · CD + BC · DA)
// ---------------------------------------------------------------------------

/**
 * Verifies Ptolemy's metric equality directly from vertex coordinates.
 * Pre-constructed DAG diagonals AC/BD are NOT required.
 */
export function verifyPtolemy(
  input: MathematicalVerificationInput,
  policy: MathematicalApplicabilityPolicy = 'REQUIRE_CONCYCLIC'
): VerificationCheckResult<PtolemyInputs> {
  const { domainProfile, vertices, referenceCircle, diagonalsConstructed } = input;
  const claimLabel = 'PTOLEMY_EQUALITY';

  const makeNonEval = (
    status: 'NOT_APPLICABLE' | 'INCONCLUSIVE',
    observed: ObservedConcyclicity,
    reasonCode: ApplicabilityReasonCode,
    message: string,
    extra?: { readonly concyclicityResidualRatio?: number; readonly circleSource?: CircleSource; readonly details?: string }
  ): VerificationCheckResult<PtolemyInputs> => {
    const ids = vertices.length === 4
      ? vertexTupleIds([vertices[0], vertices[1], vertices[2], vertices[3]])
      : safePlaceholderIds(vertices);
    return makeNonEvalResult(
      'MV-02',
      claimLabel,
      status,
      policy,
      domainProfile,
      observed,
      reasonCode,
      message,
      {
        vertexOrderIds: ids,
        ...(diagonalsConstructed !== undefined ? { diagonalsConstructed: { ...diagonalsConstructed } } : {}),
        ...(extra?.concyclicityResidualRatio !== undefined ? { concyclicityResidualRatio: extra.concyclicityResidualRatio } : {}),
        ...(extra?.circleSource !== undefined ? { circleSource: extra.circleSource } : {})
      },
      extra?.details
    );
  };

  // Step 1: Vertex count
  if (vertices.length < 4) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'INVALID_VERTEX_COUNT',
      `Ptolemy check requires 4 vertices, received ${vertices.length}.`
    );
  }
  if (vertices.length > 4) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'AMBIGUOUS_VERTEX_SELECTION',
      `Ptolemy check requires exactly 4 vertices, received ${vertices.length}.`
    );
  }

  const quad: readonly [Point, Point, Point, Point] = [vertices[0], vertices[1], vertices[2], vertices[3]];

  // Step 2: Finite coordinates
  if (!areAllPointsFinite(quad)) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'NON_FINITE_COORDINATE',
      'One or more vertices contain non-finite coordinates.'
    );
  }

  // Step 3: Valid declared referenceCircle (if provided)
  if (referenceCircle !== undefined && !isDeclaredCircleValid(referenceCircle)) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'INVALID_DECLARED_CIRCLE',
      'Declared referenceCircle is invalid (non-finite or non-positive radius).',
      { circleSource: 'DECLARED_REFERENCE_CIRCLE' }
    );
  }

  // Step 4 & 5: Pairwise distances, coincidence & conditioning
  const metrics = computePairwiseMetrics(quad);
  if (!metrics) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Non-finite pairwise distance encountered.'
    );
  }
  if (metrics.maxEdge <= 0 || metrics.minEdge <= REL_COINCIDENT_TOL * metrics.maxEdge) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'COINCIDENT_VERTICES',
      'Two or more vertices are coincident within scale-aware tolerance.'
    );
  }
  if (!Number.isFinite(metrics.conditionRatio) || metrics.conditionRatio * Number.EPSILON >= COORD_COND_LIMIT) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Numeric conditioning is too poor for reliable Ptolemy verification.',
      { details: `conditionRatio * Number.EPSILON = ${(metrics.conditionRatio * Number.EPSILON).toExponential(3)} >= ${COORD_COND_LIMIT}.` }
    );
  }

  // Step 6 & 7: Collinearity, simplicity & convexity
  const orderCheck = checkConvexQuadOrder(quad);
  if (!orderCheck.valid) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      orderCheck.reasonCode,
      orderCheck.reasonCode === 'DEGENERATE_OR_COLLINEAR'
        ? 'Ptolemy check is not applicable: quadrilateral is degenerate or collinear.'
        : 'Ptolemy check is not applicable: quadrilateral is self-intersecting or concave.',
      { details: orderCheck.details }
    );
  }

  // Step 8 & 9: Independent concyclicity verification
  const concyc = assessConcyclicity(quad, referenceCircle, metrics);
  if (concyc.observed === 'INDETERMINATE') {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      concyc.reasonCode ?? 'ILL_CONDITIONED_NUMERICS',
      'Concyclicity could not be determined reliably from current coordinates.',
      {
        concyclicityResidualRatio: concyc.residualRatio,
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  const isConcyclic =
    concyc.observed === 'CONCYCLIC_ON_DECLARED_CIRCLE' ||
    concyc.observed === 'CONCYCLIC_ON_ESTIMATED_CIRCLE';

  // Step 10: Policy gate
  if (policy === 'REQUIRE_CONCYCLIC' && !isConcyclic) {
    return makeNonEval(
      'NOT_APPLICABLE',
      concyc.observed,
      'NOT_CONCYCLIC',
      'Ptolemy theorem check is not applicable: vertices are not concyclic.',
      {
        concyclicityResidualRatio: concyc.residualRatio,
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  // Step 11–13: Direct Euclidean calculation of all 4 sides + 2 diagonals (dimension [L²])
  const AB = GeometryCore.distance(quad[0], quad[1]);
  const BC = GeometryCore.distance(quad[1], quad[2]);
  const CD = GeometryCore.distance(quad[2], quad[3]);
  const DA = GeometryCore.distance(quad[3], quad[0]);
  const AC = GeometryCore.distance(quad[0], quad[2]);
  const BD = GeometryCore.distance(quad[1], quad[3]);

  const computedLeft = AC * BD;
  const computedRight = AB * CD + BC * DA;
  const scale = Math.max(computedLeft, computedRight);
  const residual = Math.abs(computedLeft - computedRight);

  if (
    !Number.isFinite(computedLeft) ||
    !Number.isFinite(computedRight) ||
    !Number.isFinite(scale) ||
    !Number.isFinite(residual) ||
    scale <= 0
  ) {
    return makeNonEval(
      'INCONCLUSIVE',
      concyc.observed,
      'ILL_CONDITIONED_NUMERICS',
      'Non-finite or zero-scale Ptolemy metric product.',
      {
        concyclicityResidualRatio: concyc.residualRatio,
        circleSource: concyc.circleSource
      }
    );
  }

  const relTol = Math.max(BASE_REL_TOL_PTOLEMY, COND_SAFETY_FACTOR * metrics.conditionRatio * Number.EPSILON);
  const absTol = relTol * scale;
  const passed = residual <= absTol;

  const theoremNote = isConcyclic
    ? 'numeric check, not a formal proof.'
    : 'Theorem preconditions are NOT satisfied (not concyclic).';

  return {
    checkId: 'MV-02',
    claimLabel,
    status: passed ? 'PASS' : 'FAIL',
    policy,
    evaluationKind: evalKindFor(policy),
    applicability: {
      theoremPreconditionsSatisfied: isConcyclic,
      evaluationAllowed: true,
      domainProfileDeclared: domainProfile,
      observedConcyclicity: concyc.observed,
      ...(!isConcyclic ? { reasonCode: 'NOT_CONCYCLIC' as const } : {})
    },
    inputs: {
      vertexOrderIds: vertexTupleIds(quad),
      lengths: { AB, BC, CD, DA, AC, BD },
      ...(diagonalsConstructed !== undefined ? { diagonalsConstructed: { ...diagonalsConstructed } } : {}),
      ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
      circleSource: concyc.circleSource
    },
    computedLeft,
    computedRight,
    residual,
    tolerance: {
      unit: 'length_sq',
      absolute: absTol,
      relative: relTol,
      scale,
      conditionRatio: metrics.conditionRatio
    },
    evidenceKind: 'NUMERIC_CHECK',
    diagnosticMessage: passed
      ? `Ptolemy equality holds numerically within scale-aware tolerance (${theoremNote}) Diagonals computed directly from vertex coordinates.`
      : `Ptolemy equality failed: residual ${residual.toExponential(3)} exceeds tolerance ${absTol.toExponential(3)}. ${theoremNote}`
  };
}

// ---------------------------------------------------------------------------
// MV-03: Equal Inscribed Angles on the Same Chord (∠PV₁Q = ∠PV₂Q)
// ---------------------------------------------------------------------------

/**
 * Verifies equality of two inscribed angles subtending the same chord PQ.
 * Uses the open half-plane orientation test across infinite line PQ so opposite arcs
 * (including opposite semicircles of a diameter) NEVER yield a false PASS.
 */
export function verifyInscribedAngles(
  input: MathematicalVerificationInput,
  chordIds: readonly [string, string],
  vertexIds: readonly [string, string],
  policy: MathematicalApplicabilityPolicy = 'REQUIRE_CONCYCLIC'
): VerificationCheckResult<InscribedAnglesInputs> {
  const { domainProfile, vertices, referenceCircle } = input;
  const claimLabel = 'EQUAL_INSCRIBED_ANGLES_ON_CHORD';

  const makeNonEval = (
    status: 'NOT_APPLICABLE' | 'INCONCLUSIVE',
    observed: ObservedConcyclicity,
    reasonCode: ApplicabilityReasonCode,
    message: string,
    extra?: Partial<InscribedAnglesInputs> & { readonly details?: string }
  ): VerificationCheckResult<InscribedAnglesInputs> => {
    const { details, ...inputExtra } = extra ?? {};
    return makeNonEvalResult(
      'MV-03',
      claimLabel,
      status,
      policy,
      domainProfile,
      observed,
      reasonCode,
      message,
      {
        chordIds: [chordIds[0], chordIds[1]],
        vertexIds: [vertexIds[0], vertexIds[1]],
        ...inputExtra
      },
      details
    );
  };

  // Step 1: Resolve IDs safely (CYCLIC allows P0..P3 -> A..D aliases; CARTESIAN exact only)
  const p = resolveVertexById(vertices, domainProfile, chordIds[0]);
  const q = resolveVertexById(vertices, domainProfile, chordIds[1]);
  const v1 = resolveVertexById(vertices, domainProfile, vertexIds[0]);
  const v2 = resolveVertexById(vertices, domainProfile, vertexIds[1]);

  if (!p || !q || !v1 || !v2) {
    const missing: string[] = [];
    if (!p) missing.push(chordIds[0]);
    if (!q) missing.push(chordIds[1]);
    if (!v1) missing.push(vertexIds[0]);
    if (!v2) missing.push(vertexIds[1]);
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'MISSING_ENTITY_IDS',
      `Could not resolve required vertex IDs: ${missing.join(', ')}.`
    );
  }

  const resolvedChordIds: readonly [string, string] = [p.id, q.id];
  const resolvedVertexIds: readonly [string, string] = [v1.id, v2.id];

  // Ensure all 4 requested roles refer to distinct points
  const uniqueIds = new Set([p.id, q.id, v1.id, v2.id]);
  if (uniqueIds.size < 4) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'COINCIDENT_VERTICES',
      'Chord endpoints (P, Q) and angle vertices (V1, V2) must be 4 distinct vertices.',
      { chordIds: resolvedChordIds, vertexIds: resolvedVertexIds }
    );
  }

  const quad: readonly [Point, Point, Point, Point] = [p, q, v1, v2];

  // Step 2: Finite coordinates
  if (!areAllPointsFinite(quad)) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'NON_FINITE_COORDINATE',
      'One or more points contain non-finite coordinates.',
      { chordIds: resolvedChordIds, vertexIds: resolvedVertexIds }
    );
  }

  // Step 3: Valid declared referenceCircle (if provided)
  if (referenceCircle !== undefined && !isDeclaredCircleValid(referenceCircle)) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'INVALID_DECLARED_CIRCLE',
      'Declared referenceCircle is invalid (non-finite or non-positive radius).',
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        circleSource: 'DECLARED_REFERENCE_CIRCLE'
      }
    );
  }

  // Step 4 & 5: Pairwise distances, coincidence & conditioning
  const metrics = computePairwiseMetrics(quad);
  if (!metrics) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Non-finite pairwise distance encountered.',
      { chordIds: resolvedChordIds, vertexIds: resolvedVertexIds }
    );
  }
  if (metrics.maxEdge <= 0 || metrics.minEdge <= REL_COINCIDENT_TOL * metrics.maxEdge) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'COINCIDENT_VERTICES',
      'Two or more points are coincident within scale-aware tolerance.',
      { chordIds: resolvedChordIds, vertexIds: resolvedVertexIds }
    );
  }
  if (!Number.isFinite(metrics.conditionRatio) || metrics.conditionRatio * Number.EPSILON >= COORD_COND_LIMIT) {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      'ILL_CONDITIONED_NUMERICS',
      'Coordinate offset/scale ratio is too poor for reliable inscribed-angle verification.',
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        details: `conditionRatio * Number.EPSILON = ${(metrics.conditionRatio * Number.EPSILON).toExponential(3)} >= ${COORD_COND_LIMIT}.`
      }
    );
  }

  // Step 6: Half-plane orientation test relative to infinite chord line PQ
  const pqx = q.x - p.x;
  const pqy = q.y - p.y;
  const lenPQ = GeometryCore.distance(p, q);
  const lenPV1 = GeometryCore.distance(p, v1);
  const lenPV2 = GeometryCore.distance(p, v2);
  const s1 = cross(pqx, pqy, v1.x - p.x, v1.y - p.y) / (lenPQ * lenPV1);
  const s2 = cross(pqx, pqy, v2.x - p.x, v2.y - p.y) / (lenPQ * lenPV2);

  const sign1: -1 | 0 | 1 = !Number.isFinite(s1) || Math.abs(s1) <= TAU_SIN ? 0 : s1 > 0 ? 1 : -1;
  const sign2: -1 | 0 | 1 = !Number.isFinite(s2) || Math.abs(s2) <= TAU_SIN ? 0 : s2 > 0 ? 1 : -1;

  if (sign1 === 0 || sign2 === 0) {
    return makeNonEval(
      'NOT_APPLICABLE',
      'INDETERMINATE',
      'COLLINEAR_WITH_CHORD',
      `Inscribed angle check is not applicable: vertex ${sign1 === 0 ? v1.id : v2.id} is collinear with chord ${p.id}${q.id}.`,
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        orientationSign1: sign1,
        orientationSign2: sign2,
        normalizedSin1: s1,
        normalizedSin2: s2,
        arcRelation: 'COLLINEAR_WITH_CHORD'
      }
    );
  }

  // Step 7: Independent concyclicity verification
  const concyc = assessConcyclicity(quad, referenceCircle, metrics);
  const isConcyclic =
    concyc.observed === 'CONCYCLIC_ON_DECLARED_CIRCLE' ||
    concyc.observed === 'CONCYCLIC_ON_ESTIMATED_CIRCLE';

  // Compute angles from coordinates for honest diagnostics
  const angle1Rad = interiorAngleRad(p, v1, q);
  const angle2Rad = interiorAngleRad(p, v2, q);

  // Step 8: Opposite arcs / opposite half-planes ALWAYS return NOT_APPLICABLE
  // (prevents false PASS on opposite semicircles of a diameter!).
  if (sign1 !== sign2) {
    const reasonCode: ApplicabilityReasonCode = isConcyclic ? 'OPPOSITE_ARCS' : 'OPPOSITE_HALF_PLANES';
    const arcRelation: ChordArcRelation = isConcyclic ? 'OPPOSITE_ARCS' : 'OPPOSITE_HALF_PLANES_NON_CONCYCLIC';
    return makeNonEval(
      'NOT_APPLICABLE',
      concyc.observed,
      reasonCode,
      isConcyclic
        ? `Same-arc inscribed angle equality is not applicable: vertices ${v1.id} and ${v2.id} lie on opposite arcs of chord ${p.id}${q.id}.`
        : `Inscribed angle equality is not applicable: vertices ${v1.id} and ${v2.id} lie in opposite open half-planes of line ${p.id}${q.id}.`,
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        orientationSign1: sign1,
        orientationSign2: sign2,
        normalizedSin1: s1,
        normalizedSin2: s2,
        arcRelation,
        ...(Number.isFinite(angle1Rad) ? { angle1Rad, angle1Deg: angle1Rad * RAD_TO_DEG } : {}),
        ...(Number.isFinite(angle2Rad) ? { angle2Rad, angle2Deg: angle2Rad * RAD_TO_DEG } : {}),
        ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
        circleSource: concyc.circleSource,
        details: `Vertices ${v1.id} and ${v2.id} lie on opposite open half-planes of chord line ${p.id}${q.id}.`
      }
    );
  }

  // Step 9: Indeterminate concyclicity
  if (concyc.observed === 'INDETERMINATE') {
    return makeNonEval(
      'INCONCLUSIVE',
      'INDETERMINATE',
      concyc.reasonCode ?? 'ILL_CONDITIONED_NUMERICS',
      'Concyclicity could not be determined reliably from current coordinates.',
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        orientationSign1: sign1,
        orientationSign2: sign2,
        normalizedSin1: s1,
        normalizedSin2: s2,
        ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  const arcRelation: ChordArcRelation = isConcyclic ? 'SAME_ARC' : 'SAME_HALF_PLANE_NON_CONCYCLIC';

  // Step 10: Policy gate
  if (policy === 'REQUIRE_CONCYCLIC' && !isConcyclic) {
    return makeNonEval(
      'NOT_APPLICABLE',
      concyc.observed,
      'NOT_CONCYCLIC',
      'Inscribed-angle theorem check is not applicable: points are not concyclic.',
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        orientationSign1: sign1,
        orientationSign2: sign2,
        normalizedSin1: s1,
        normalizedSin2: s2,
        arcRelation,
        ...(Number.isFinite(angle1Rad) ? { angle1Rad, angle1Deg: angle1Rad * RAD_TO_DEG } : {}),
        ...(Number.isFinite(angle2Rad) ? { angle2Rad, angle2Deg: angle2Rad * RAD_TO_DEG } : {}),
        ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
        circleSource: concyc.circleSource,
        details: concyc.details
      }
    );
  }

  // Step 11–13: Angular conditioning, arc classification & comparison
  const minArm = Math.min(
    lenPV1,
    GeometryCore.distance(q, v1),
    lenPV2,
    GeometryCore.distance(q, v2)
  );
  const armAspect = minArm > 0 ? metrics.maxEdge / minArm : Infinity;
  const angleNoise = metrics.conditionRatio * armAspect * Number.EPSILON;

  if (
    !Number.isFinite(angleNoise) ||
    angleNoise >= ANGLE_COND_LIMIT ||
    !Number.isFinite(angle1Rad) ||
    !Number.isFinite(angle2Rad)
  ) {
    return makeNonEval(
      'INCONCLUSIVE',
      concyc.observed,
      'ILL_CONDITIONED_NUMERICS',
      'Angular conditioning is too poor for reliable inscribed-angle verification.',
      {
        chordIds: resolvedChordIds,
        vertexIds: resolvedVertexIds,
        orientationSign1: sign1,
        orientationSign2: sign2,
        normalizedSin1: s1,
        normalizedSin2: s2,
        arcRelation,
        ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
        circleSource: concyc.circleSource,
        details: `conditionRatio * armAspect * Number.EPSILON = ${angleNoise.toExponential(3)} >= ${ANGLE_COND_LIMIT}.`
      }
    );
  }

  const tolRad = Math.max(BASE_TOL_RAD, COND_SAFETY_FACTOR * angleNoise);
  const residual = Math.abs(angle1Rad - angle2Rad);
  const passed = residual <= tolRad;

  let arcClass: 'MAJOR_ARC' | 'MINOR_ARC' | 'SEMICIRCLE' | undefined;
  if (isConcyclic) {
    const halfPi = Math.PI / 2;
    if (Math.abs(angle1Rad - halfPi) <= tolRad && Math.abs(angle2Rad - halfPi) <= tolRad) {
      arcClass = 'SEMICIRCLE';
    } else if (angle1Rad < halfPi) {
      arcClass = 'MAJOR_ARC';
    } else {
      arcClass = 'MINOR_ARC';
    }
  }

  const theoremNote = isConcyclic
    ? 'numeric check, not a formal proof.'
    : 'Theorem preconditions are NOT satisfied (not concyclic).';

  return {
    checkId: 'MV-03',
    claimLabel,
    status: passed ? 'PASS' : 'FAIL',
    policy,
    evaluationKind: evalKindFor(policy),
    applicability: {
      theoremPreconditionsSatisfied: isConcyclic,
      evaluationAllowed: true,
      domainProfileDeclared: domainProfile,
      observedConcyclicity: concyc.observed,
      ...(!isConcyclic ? { reasonCode: 'NOT_CONCYCLIC' as const } : {})
    },
    inputs: {
      chordIds: resolvedChordIds,
      vertexIds: resolvedVertexIds,
      orientationSign1: sign1,
      orientationSign2: sign2,
      normalizedSin1: s1,
      normalizedSin2: s2,
      arcRelation,
      ...(arcClass !== undefined ? { arcClass } : {}),
      angle1Rad,
      angle2Rad,
      angle1Deg: angle1Rad * RAD_TO_DEG,
      angle2Deg: angle2Rad * RAD_TO_DEG,
      ...(concyc.residualRatio !== undefined ? { concyclicityResidualRatio: concyc.residualRatio } : {}),
      circleSource: concyc.circleSource
    },
    computedLeft: angle1Rad,
    computedRight: angle2Rad,
    residual,
    tolerance: {
      unit: 'rad',
      absolute: tolRad,
      relative: 0,
      scale: Math.max(angle1Rad, angle2Rad),
      conditionRatio: metrics.conditionRatio
    },
    evidenceKind: 'NUMERIC_CHECK',
    diagnosticMessage: passed
      ? `Inscribed angles subtending chord ${p.id}${q.id} match numerically: ∠${p.id}${v1.id}${q.id} = ${(angle1Rad * RAD_TO_DEG).toFixed(6)}°, ∠${p.id}${v2.id}${q.id} = ${(angle2Rad * RAD_TO_DEG).toFixed(6)}° (residual ${(residual * RAD_TO_DEG).toExponential(3)}°; ${theoremNote})`
      : `Inscribed angles subtending chord ${p.id}${q.id} differ: ∠${p.id}${v1.id}${q.id} = ${(angle1Rad * RAD_TO_DEG).toFixed(6)}°, ∠${p.id}${v2.id}${q.id} = ${(angle2Rad * RAD_TO_DEG).toFixed(6)}° (residual ${(residual * RAD_TO_DEG).toFixed(6)}°). ${theoremNote}`
  };
}
