/**
 * CQNS-001 M1 Batch B1 — Plane Guard, Mandatory Plane Context & QUERY_DISTANCE Tests
 * Pure in-memory tests: zero filesystem writes.
 *
 * Note: RULER routing tests cover the pure resolveRulerCommandType helper and
 * commandDispatcher semantics; interactive React DOM/pointer events in
 * GeometryCanvas require separate browser verification.
 */

import assert from 'node:assert';
import { createDefaultQuadrilateralState } from '../src/ui/state/defaultState';
import { createEmptyAuxiliaryState } from '../src/ui/state/auxiliaryEngine';
import {
  dispatchSemanticCommand,
  CommandExecutionContext
} from '../src/ui/state/commandDispatcher';
import {
  COMMAND_OPERATION_CATEGORY,
  PlaneGuardTarget,
  PlaneOperationCategory,
  authorizePlaneCommand,
  authorizePlaneOperation,
  getCommandOperationCategory,
  resolveRulerCommandType
} from '../src/research/planeGuard';
import { dispatchAgentCommand } from '../src/research/agentInterface';
import { clonePlane1ToPlane2 } from '../src/research/planeClone';
import { runParametricExploration } from '../src/research/index';
import { ResearchSession } from '../src/ui/types/researchSession';
import { SemanticCommand, SemanticCommandType } from '../src/ui/types/semanticCommands';
import { UniversalGeometryState } from '../src/kernel/state/geometryState';
import { AuxiliaryState } from '../src/ui/types/auxiliaryTypes';

function buildContext(
  geoState: UniversalGeometryState,
  auxState: AuxiliaryState,
  plane: PlaneGuardTarget
): CommandExecutionContext {
  const derived = geoState.getDerivedCartesianVertices();
  const canonicalVertices = derived.map((v, i) => {
    const id = ['A', 'B', 'C', 'D'][i];
    return { id, cartesian: v, label: id };
  });
  const baseChords = [
    { id: 'chord_AB', p1: derived[0], p2: derived[1], label: 'AB' },
    { id: 'chord_BC', p1: derived[1], p2: derived[2], label: 'BC' },
    { id: 'chord_CD', p1: derived[2], p2: derived[3], label: 'CD' },
    { id: 'chord_DA', p1: derived[3], p2: derived[0], label: 'DA' }
  ];
  return {
    canonicalVertices,
    circumcircle: { center: { id: 'O', x: 0, y: 0 }, radius: 160 },
    baseChords,
    auxiliaryState: auxState,
    bounds: 240,
    geometryState: geoState,
    plane
  };
}

function makeSession(plane2Lifecycle: 'BUILDING' | 'FIXED'): ResearchSession {
  return {
    plane1: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    plane2: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    activePlane: 'PLANE_1',
    plane2Lifecycle
  };
}

console.log('Running M1 Batch B1 Plane Guard & QUERY_DISTANCE Tests...');

// 1. Full permission matrix across all 4 categories and all valid targets
{
  const categories: PlaneOperationCategory[] = [
    'READ_ONLY',
    'AUXILIARY_MUTATION',
    'CANONICAL_GEOMETRY_MUTATION',
    'CHECKPOINT_MUTATION'
  ];

  for (const cat of categories) {
    const p1 = authorizePlaneOperation({ planeId: 'PLANE_1', lifecycle: 'BUILDING' }, cat);
    assert.strictEqual(p1.allowed, true, `PLANE_1/BUILDING must allow ${cat}`);
    assert.strictEqual(p1.category, cat);

    const p2b = authorizePlaneOperation({ planeId: 'PLANE_2', lifecycle: 'BUILDING' }, cat);
    assert.strictEqual(p2b.allowed, true, `PLANE_2/BUILDING must allow ${cat}`);
    assert.strictEqual(p2b.category, cat);

    const p2f = authorizePlaneOperation({ planeId: 'PLANE_2', lifecycle: 'FIXED' }, cat);
    if (cat === 'READ_ONLY') {
      assert.strictEqual(p2f.allowed, true, 'PLANE_2/FIXED must allow READ_ONLY');
    } else {
      assert.strictEqual(p2f.allowed, false, `PLANE_2/FIXED must deny ${cat}`);
      assert.strictEqual(p2f.errorCode, 'PLANE_FIXED_READ_ONLY');
    }
  }
  console.log('✓ 1. Full permission matrix verified.');
}

// 2. All 23 SemanticCommandType entries classified & enforced on PLANE_2 / FIXED
{
  const allSampleCommands: SemanticCommand[] = [
    // READ_ONLY (4)
    { type: 'GET_ACTIVE_SNAPSHOT' },
    { type: 'GET_ENTITY_MEASUREMENT', entityId: 'A' },
    { type: 'GET_CHECKPOINT_INFO' },
    { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' },
    // AUXILIARY_MUTATION (14)
    { type: 'SELECT', targetId: 'A', targetType: 'vertex' },
    { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' },
    { type: 'CONSTRUCT_POINT', x: 10, y: 10, pointType: 'free' },
    { type: 'CONSTRUCT_SEGMENT', p1Id: 'A', p2Id: 'B' },
    { type: 'CONSTRUCT_COMPASS', centerId: 'O', radius: 50 },
    { type: 'CONSTRUCT_LINE', p1Id: 'A', p2Id: 'C' },
    { type: 'CONSTRUCT_CIRCLE', centerId: 'O', radius: 50 },
    { type: 'CONSTRUCT_PARALLEL', referenceSegmentId: 'chord_AB', throughPointId: 'C' },
    { type: 'CONSTRUCT_PERPENDICULAR', referenceSegmentId: 'chord_AB', throughPointId: 'C' },
    { type: 'CONSTRUCT_ANGLE_BISECTOR', arm1PointId: 'A', vertexPointId: 'B', arm2PointId: 'C' },
    { type: 'CONSTRUCT_DIAGONAL', vertex1Id: 'A', vertex2Id: 'C' },
    { type: 'CONSTRUCT_TANGENT', pointId: 'A' },
    { type: 'CONSTRUCT_INTERSECTION', entity1Id: 'chord_AB', entity2Id: 'chord_BC' },
    { type: 'ERASE_ENTITY', entityId: 'nonexistent' },
    // CANONICAL_GEOMETRY_MUTATION (3)
    { type: 'SET_CANONICAL_VERTEX_ANGLE', vertexId: 'A', angle: 50 },
    { type: 'SHIFT_CANONICAL_VERTEX_ANGLE', vertexId: 'A', deltaAngle: 5 },
    { type: 'RESTORE_CHECKPOINT', slot: 1 },
    // CHECKPOINT_MUTATION (2)
    { type: 'SAVE_CHECKPOINT', slot: 1 },
    { type: 'CLEAR_CHECKPOINT', slot: 1 }
  ];

  const allTypes = Object.keys(COMMAND_OPERATION_CATEGORY) as SemanticCommandType[];
  assert.strictEqual(allTypes.length, 23, 'Expected exactly 23 classified SemanticCommandType entries');
  assert.strictEqual(allSampleCommands.length, 23, 'Expected sample command for every SemanticCommandType');

  const sampleTypeSet = new Set(allSampleCommands.map((c) => c.type));
  for (const t of allTypes) {
    assert.ok(sampleTypeSet.has(t), `Missing sample command test for ${t}`);
  }

  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const fixedCtx = buildContext(geo, aux, { planeId: 'PLANE_2', lifecycle: 'FIXED' });

  for (const cmd of allSampleCommands) {
    const category = getCommandOperationCategory(cmd.type);
    assert.ok(category, `Command ${cmd.type} must have a category`);
    const decision = authorizePlaneCommand(fixedCtx.plane, cmd.type);

    const res = dispatchSemanticCommand(cmd, fixedCtx);
    if (category === 'READ_ONLY') {
      assert.strictEqual(decision.allowed, true, `FIXED must allow ${cmd.type}`);
      assert.strictEqual(res.status, 'SUCCESS', `FIXED execution of ${cmd.type} must succeed`);
      assert.strictEqual(res.updatedAuxiliaryState, aux, `${cmd.type} must not mutate auxState`);
      assert.strictEqual(res.updatedGeometryState, geo, `${cmd.type} must not mutate geoState`);
    } else {
      assert.strictEqual(decision.allowed, false, `FIXED must deny ${cmd.type}`);
      assert.strictEqual(decision.errorCode, 'PLANE_FIXED_READ_ONLY');
      assert.strictEqual(res.status, 'FORBIDDEN', `FIXED dispatcher must forbid ${cmd.type}`);
      assert.strictEqual(res.success, false);
      assert.strictEqual(res.errorCode, 'PLANE_FIXED_READ_ONLY');
      assert.strictEqual(res.updatedAuxiliaryState, aux, `Rejected ${cmd.type} must preserve auxState ref`);
      assert.strictEqual(res.updatedGeometryState, geo, `Rejected ${cmd.type} must preserve geoState ref`);
    }
  }
  console.log('✓ 2. All 23 commands classified and enforced on PLANE_2 / FIXED.');
}

// 3. Runtime fail-closed validation for unknown category in authorizePlaneOperation
{
  const validTarget: PlaneGuardTarget = { planeId: 'PLANE_1', lifecycle: 'BUILDING' };
  const badCategories: unknown[] = ['UNKNOWN', 'ADMIN', '', undefined, null, 42, {}];
  for (const badCat of badCategories) {
    const decision = authorizePlaneOperation(validTarget, badCat);
    assert.strictEqual(decision.allowed, false, `Category ${String(badCat)} must be denied`);
    assert.strictEqual(decision.errorCode, 'UNKNOWN_CATEGORY');
  }
  console.log('✓ 3. Unknown/invalid categories rejected with UNKNOWN_CATEGORY.');
}

// 4. Runtime & compile-time fail-closed validation for plane target & unknown command
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const validCtx = buildContext(geo, aux, { planeId: 'PLANE_1', lifecycle: 'BUILDING' });
  const cmd: SemanticCommand = { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' };

  // Compile-time check: omitting plane MUST fail tsc --noEmit
  // @ts-expect-error plane is mandatory on CommandExecutionContext
  const missingPlaneCtx: CommandExecutionContext = {
    canonicalVertices: validCtx.canonicalVertices,
    circumcircle: validCtx.circumcircle,
    baseChords: validCtx.baseChords,
    auxiliaryState: aux,
    geometryState: geo
  };
  const missingRes = dispatchSemanticCommand(cmd, missingPlaneCtx);
  assert.strictEqual(missingRes.status, 'FORBIDDEN');
  assert.strictEqual(missingRes.errorCode, 'INVALID_PLANE');

  // undefined & null plane
  for (const badPlane of [undefined, null]) {
    const r = dispatchSemanticCommand(cmd, { ...validCtx, plane: badPlane as unknown as PlaneGuardTarget });
    assert.strictEqual(r.status, 'FORBIDDEN');
    assert.strictEqual(r.success, false);
    assert.strictEqual(r.errorCode, 'INVALID_PLANE');
    assert.strictEqual(r.updatedAuxiliaryState, aux);
    assert.strictEqual(r.updatedGeometryState, geo);
  }

  // unknown planeId
  const badPlaneId = dispatchSemanticCommand(cmd, {
    ...validCtx,
    plane: { planeId: 'PLANE_3' as unknown as PlaneGuardTarget['planeId'], lifecycle: 'BUILDING' }
  });
  assert.strictEqual(badPlaneId.status, 'FORBIDDEN');
  assert.strictEqual(badPlaneId.errorCode, 'INVALID_PLANE');

  // unknown lifecycle
  const badLifecycle = dispatchSemanticCommand(cmd, {
    ...validCtx,
    plane: { planeId: 'PLANE_2', lifecycle: 'LOCKED' as unknown as PlaneGuardTarget['lifecycle'] }
  });
  assert.strictEqual(badLifecycle.status, 'FORBIDDEN');
  assert.strictEqual(badLifecycle.errorCode, 'INVALID_LIFECYCLE');

  // forbidden combination PLANE_1 / FIXED
  const p1Fixed = dispatchSemanticCommand(cmd, {
    ...validCtx,
    plane: { planeId: 'PLANE_1', lifecycle: 'FIXED' }
  });
  assert.strictEqual(p1Fixed.status, 'FORBIDDEN');
  assert.strictEqual(p1Fixed.errorCode, 'INVALID_LIFECYCLE');

  // unknown command
  const unknownCmd = dispatchSemanticCommand(
    { type: 'NON_EXISTENT_COMMAND' } as unknown as SemanticCommand,
    validCtx
  );
  assert.strictEqual(unknownCmd.status, 'FORBIDDEN');
  assert.strictEqual(unknownCmd.errorCode, 'UNKNOWN_COMMAND');
  assert.strictEqual(unknownCmd.updatedAuxiliaryState, aux);
  assert.strictEqual(unknownCmd.updatedGeometryState, geo);

  console.log('✓ 4. Fail-closed runtime & compile-time plane/command checks verified.');
}

// 5. QUERY_DISTANCE pure read-only semantics (BUILDING & FIXED) + MISSING_ENTITY
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const prevGeoSnap = JSON.stringify(geo.canonicalInputs);
  const prevAuxSnap = JSON.stringify(aux);

  for (const target of [
    { planeId: 'PLANE_1', lifecycle: 'BUILDING' } as PlaneGuardTarget,
    { planeId: 'PLANE_2', lifecycle: 'BUILDING' } as PlaneGuardTarget,
    { planeId: 'PLANE_2', lifecycle: 'FIXED' } as PlaneGuardTarget
  ]) {
    const ctx = buildContext(geo, aux, target);
    const res = dispatchSemanticCommand({ type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' }, ctx);
    assert.strictEqual(res.status, 'SUCCESS');
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.commandType, 'QUERY_DISTANCE');
    assert.deepStrictEqual(res.createdEntityIds, []);
    assert.deepStrictEqual(res.affectedEntityIds, []);
    assert.strictEqual(res.updatedGeometryState, geo, 'QUERY_DISTANCE must preserve geometryState ref');
    assert.strictEqual(res.updatedAuxiliaryState, aux, 'QUERY_DISTANCE must preserve auxiliaryState ref');
    assert.strictEqual(res.updatedGeometryState?.stateVersion, geo.stateVersion);
    assert.strictEqual(res.updatedAuxiliaryState?.measurements.length, 0);
    assert.strictEqual(typeof res.observation?.distanceMm, 'number');
    assert.ok((res.observation?.distanceMm ?? 0) > 0);
    assert.strictEqual(res.entityMeasurement?.entityType, 'distance_query');
    assert.strictEqual(res.entityMeasurement?.value, res.observation?.distanceMm);
    assert.strictEqual(res.entityMeasurement?.stateVersion, geo.stateVersion);
    assert.strictEqual(JSON.stringify(geo.canonicalInputs), prevGeoSnap);
    assert.strictEqual(JSON.stringify(aux), prevAuxSnap);
  }

  // Missing entity keeps refs unchanged
  const missing = dispatchSemanticCommand(
    { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'Z_MISSING' },
    buildContext(geo, aux, { planeId: 'PLANE_2', lifecycle: 'FIXED' })
  );
  assert.strictEqual(missing.status, 'MISSING_ENTITY');
  assert.strictEqual(missing.success, false);
  assert.strictEqual(missing.updatedGeometryState, geo);
  assert.strictEqual(missing.updatedAuxiliaryState, aux);

  console.log('✓ 5. QUERY_DISTANCE strict read-only identity & MISSING_ENTITY verified.');
}

// 6. MEASURE_DISTANCE allowed on BUILDING (creates record) & denied on FIXED (both paths)
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();

  const b1 = dispatchSemanticCommand(
    { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' },
    buildContext(geo, aux, { planeId: 'PLANE_1', lifecycle: 'BUILDING' })
  );
  assert.strictEqual(b1.success, true);
  assert.strictEqual(b1.updatedAuxiliaryState?.measurements.length, 1);
  assert.strictEqual(b1.createdEntityIds.length, 1);

  const b2 = dispatchSemanticCommand(
    { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' },
    buildContext(geo, aux, { planeId: 'PLANE_2', lifecycle: 'BUILDING' })
  );
  assert.strictEqual(b2.success, true);
  assert.strictEqual(b2.updatedAuxiliaryState?.measurements.length, 1);

  // Direct dispatcher on FIXED Plane 2
  const fDirect = dispatchSemanticCommand(
    { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' },
    buildContext(geo, aux, { planeId: 'PLANE_2', lifecycle: 'FIXED' })
  );
  assert.strictEqual(fDirect.status, 'FORBIDDEN');
  assert.strictEqual(fDirect.success, false);
  assert.strictEqual(fDirect.errorCode, 'PLANE_FIXED_READ_ONLY');
  assert.strictEqual(fDirect.updatedAuxiliaryState, aux);
  assert.strictEqual(fDirect.updatedAuxiliaryState?.measurements.length, 0);

  // Agent interface on FIXED Plane 2
  const fixedSession = makeSession('FIXED');
  const { updatedSession, result: fAgent } = dispatchAgentCommand(fixedSession, {
    planeId: 'PLANE_2',
    command: { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' }
  });
  assert.strictEqual(fAgent.success, false);
  assert.strictEqual(fAgent.errorCode, 'PLANE_FIXED_READ_ONLY');
  assert.strictEqual(updatedSession.plane2.auxState.measurements.length, 0);

  // Agent interface allows QUERY_DISTANCE on FIXED Plane 2 with legacy P0..P3 aliases (normalized to A..D) AND canonical A..D
  const { updatedSession: qSession, result: qAgent } = dispatchAgentCommand(fixedSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'P0', p2Id: 'P2' }
  });
  assert.strictEqual(qAgent.success, true);
  assert.strictEqual(qSession.plane2.auxState, fixedSession.plane2.auxState);
  assert.strictEqual(qSession.plane2.geoState, fixedSession.plane2.geoState);
  assert.strictEqual(qSession.plane2.auxState.measurements.length, 0);

  const { updatedSession: qCanonicalSession, result: qCanonical } = dispatchAgentCommand(fixedSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' }
  });
  assert.strictEqual(qCanonical.success, true);
  assert.strictEqual(qCanonical.commandObservation?.distanceMm, qAgent.commandObservation?.distanceMm);
  assert.strictEqual(qCanonicalSession.plane2.auxState, fixedSession.plane2.auxState);

  console.log('✓ 6. MEASURE_DISTANCE vs QUERY_DISTANCE enforced across Dispatcher and AgentInterface.');
}

// 7. SELECT denied on FIXED Plane 2
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const selRes = dispatchSemanticCommand(
    { type: 'SELECT', targetId: 'A', targetType: 'vertex' },
    buildContext(geo, aux, { planeId: 'PLANE_2', lifecycle: 'FIXED' })
  );
  assert.strictEqual(selRes.status, 'FORBIDDEN');
  assert.strictEqual(selRes.errorCode, 'PLANE_FIXED_READ_ONLY');
  assert.strictEqual(selRes.updatedAuxiliaryState, aux);
  assert.strictEqual(selRes.updatedAuxiliaryState?.selectedEntityId, null);
  console.log('✓ 7. SELECT rejected on PLANE_2 / FIXED.');
}

// 8. planeClone uses centralized authorizePlaneOperation with exact preserved message
{
  const fixedSession = makeSession('FIXED');
  const fixedClone = clonePlane1ToPlane2(fixedSession);
  assert.strictEqual(fixedClone.success, false);
  assert.strictEqual(fixedClone.errorCode, 'PLANE_FIXED_READ_ONLY');
  assert.strictEqual(fixedClone.message, 'PLANE 2 IS FIXED — CLONE REJECTED');
  assert.strictEqual(fixedClone.session, fixedSession);

  const invalidLifecycleSession: ResearchSession = {
    ...fixedSession,
    plane2Lifecycle: 'INVALID' as unknown as ResearchSession['plane2Lifecycle']
  };
  const invalidClone = clonePlane1ToPlane2(invalidLifecycleSession);
  assert.strictEqual(invalidClone.success, false);
  assert.strictEqual(invalidClone.errorCode, 'INVALID_LIFECYCLE');

  const buildingSession = makeSession('BUILDING');
  const okClone = clonePlane1ToPlane2(buildingSession);
  assert.strictEqual(okClone.success, true);

  console.log('✓ 8. planeClone centralized Plane Guard verified.');
}

// 9. runParametricExploration requires valid PlaneGuardTarget (zero fallback)
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();

  assert.throws(
    () => runParametricExploration({
      initialGeometryState: geo,
      initialAuxiliaryState: aux,
      targetVertexId: 'A',
      startAngleDegrees: 40,
      endAngleDegrees: 60,
      stepDegrees: 10,
      plane: undefined as unknown as PlaneGuardTarget
    }),
    /INVALID_PLANE/
  );

  assert.throws(
    () => runParametricExploration({
      initialGeometryState: geo,
      initialAuxiliaryState: aux,
      targetVertexId: 'A',
      startAngleDegrees: 40,
      endAngleDegrees: 60,
      stepDegrees: 10,
      plane: { planeId: 'PLANE_2', lifecycle: 'FIXED' }
    }),
    /PLANE_FIXED_READ_ONLY/
  );

  const snaps = runParametricExploration({
    initialGeometryState: geo,
    initialAuxiliaryState: aux,
    targetVertexId: 'A',
    startAngleDegrees: 40,
    endAngleDegrees: 60,
    stepDegrees: 10,
    plane: { planeId: 'PLANE_1', lifecycle: 'BUILDING' }
  });
  assert.strictEqual(snaps.length, 3);

  console.log('✓ 9. runParametricExploration mandatory Plane Context verified.');
}

// 10. RULER pure command routing helper (valid + fail-closed invalid contexts)
{
  const p1Route = resolveRulerCommandType({ planeId: 'PLANE_1', lifecycle: 'BUILDING' });
  assert.strictEqual(p1Route.ok, true);
  assert.strictEqual(p1Route.commandType, 'MEASURE_DISTANCE');
  assert.strictEqual(p1Route.planeId, 'PLANE_1');
  assert.strictEqual(p1Route.lifecycle, 'BUILDING');

  const p2bRoute = resolveRulerCommandType({ planeId: 'PLANE_2', lifecycle: 'BUILDING' });
  assert.strictEqual(p2bRoute.ok, true);
  assert.strictEqual(p2bRoute.commandType, 'MEASURE_DISTANCE');
  assert.strictEqual(p2bRoute.planeId, 'PLANE_2');
  assert.strictEqual(p2bRoute.lifecycle, 'BUILDING');

  const p2fRoute = resolveRulerCommandType({ planeId: 'PLANE_2', lifecycle: 'FIXED' });
  assert.strictEqual(p2fRoute.ok, true);
  assert.strictEqual(p2fRoute.commandType, 'QUERY_DISTANCE');
  assert.strictEqual(p2fRoute.planeId, 'PLANE_2');
  assert.strictEqual(p2fRoute.lifecycle, 'FIXED');

  // Unknown planeId
  const badPlaneRoute = resolveRulerCommandType({
    planeId: 'PLANE_3' as unknown as PlaneGuardTarget['planeId'],
    lifecycle: 'BUILDING'
  });
  assert.strictEqual(badPlaneRoute.ok, false);
  assert.strictEqual(badPlaneRoute.errorCode, 'INVALID_PLANE');
  assert.strictEqual(badPlaneRoute.planeId, null);
  assert.strictEqual(badPlaneRoute.lifecycle, 'BUILDING');
  assert.strictEqual('commandType' in badPlaneRoute, false);

  // Unknown lifecycle
  const badLifecycleRoute = resolveRulerCommandType({
    planeId: 'PLANE_2',
    lifecycle: 'LOCKED' as unknown as PlaneGuardTarget['lifecycle']
  });
  assert.strictEqual(badLifecycleRoute.ok, false);
  assert.strictEqual(badLifecycleRoute.errorCode, 'INVALID_LIFECYCLE');
  assert.strictEqual(badLifecycleRoute.planeId, 'PLANE_2');
  assert.strictEqual(badLifecycleRoute.lifecycle, null);
  assert.strictEqual('commandType' in badLifecycleRoute, false);

  // Forbidden combination PLANE_1 / FIXED
  const p1FixedRoute = resolveRulerCommandType({ planeId: 'PLANE_1', lifecycle: 'FIXED' });
  assert.strictEqual(p1FixedRoute.ok, false);
  assert.strictEqual(p1FixedRoute.errorCode, 'INVALID_LIFECYCLE');
  assert.strictEqual(p1FixedRoute.planeId, 'PLANE_1');
  assert.strictEqual(p1FixedRoute.lifecycle, 'FIXED');
  assert.strictEqual('commandType' in p1FixedRoute, false);

  // Missing target (null / undefined)
  for (const missingTarget of [null, undefined]) {
    const missingRoute = resolveRulerCommandType(missingTarget);
    assert.strictEqual(missingRoute.ok, false);
    assert.strictEqual(missingRoute.errorCode, 'INVALID_PLANE');
    assert.strictEqual(missingRoute.planeId, null);
    assert.strictEqual(missingRoute.lifecycle, null);
    assert.strictEqual('commandType' in missingRoute, false);
  }

  console.log('✓ 10. RULER command routing helper verified (valid + fail-closed invalid contexts).');
}

// 11. B1 Remediation: null/undefined ctx & command, zero placeholder diagnostics
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const prevGeoSnap = JSON.stringify(geo.canonicalInputs);
  const prevAuxSnap = JSON.stringify(aux);
  const validCtx = buildContext(geo, aux, { planeId: 'PLANE_1', lifecycle: 'BUILDING' });
  const validCmd: SemanticCommand = { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' };

  // null / undefined ctx must NOT throw TypeError and must NOT fabricate state
  for (const badCtx of [null, undefined]) {
    const res = dispatchSemanticCommand(
      validCmd,
      badCtx as unknown as CommandExecutionContext
    );
    assert.strictEqual(res.status, 'FORBIDDEN');
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.errorCode, 'INVALID_PLANE');
    assert.strictEqual(res.commandType, 'MEASURE_DISTANCE');
    assert.strictEqual('updatedAuxiliaryState' in res, false, 'Missing ctx must not include updatedAuxiliaryState');
    assert.strictEqual('updatedGeometryState' in res, false, 'Missing ctx must not include updatedGeometryState');
    assert.deepStrictEqual(res.createdEntityIds, []);
    assert.deepStrictEqual(res.affectedEntityIds, []);
  }

  // null / undefined command must NOT report placeholder SELECT
  for (const badCmd of [null, undefined]) {
    const res = dispatchSemanticCommand(
      badCmd as unknown as SemanticCommand,
      validCtx
    );
    assert.strictEqual(res.status, 'FORBIDDEN');
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.errorCode, 'UNKNOWN_COMMAND');
    assert.strictEqual(res.commandType, null, 'Missing command must not fabricate commandType SELECT');
    assert.notStrictEqual(res.commandType, 'SELECT');
    assert.strictEqual(res.updatedAuxiliaryState, aux);
    assert.strictEqual(res.updatedGeometryState, geo);
  }

  // Unknown command string must NOT report placeholder SELECT
  const unknownCmdRes = dispatchSemanticCommand(
    { type: 'DEFINITELY_NOT_A_COMMAND' } as unknown as SemanticCommand,
    validCtx
  );
  assert.strictEqual(unknownCmdRes.status, 'FORBIDDEN');
  assert.strictEqual(unknownCmdRes.errorCode, 'UNKNOWN_COMMAND');
  assert.strictEqual(unknownCmdRes.commandType, null);
  assert.notStrictEqual(unknownCmdRes.commandType, 'SELECT');
  assert.strictEqual(unknownCmdRes.updatedAuxiliaryState, aux);
  assert.strictEqual(unknownCmdRes.updatedGeometryState, geo);

  // Both command and ctx missing
  const bothNull = dispatchSemanticCommand(
    null as unknown as SemanticCommand,
    null as unknown as CommandExecutionContext
  );
  assert.strictEqual(bothNull.status, 'FORBIDDEN');
  assert.strictEqual(bothNull.errorCode, 'INVALID_PLANE');
  assert.strictEqual(bothNull.commandType, null);
  assert.strictEqual('updatedAuxiliaryState' in bothNull, false);
  assert.strictEqual('updatedGeometryState' in bothNull, false);

  // Plane Guard missing target must NOT report placeholder PLANE_1 / BUILDING
  for (const missingTarget of [null, undefined]) {
    const opDecision = authorizePlaneOperation(missingTarget, 'READ_ONLY');
    assert.strictEqual(opDecision.allowed, false);
    assert.strictEqual(opDecision.errorCode, 'INVALID_PLANE');
    assert.strictEqual(opDecision.planeId, null);
    assert.strictEqual(opDecision.lifecycle, null);

    const cmdDecision = authorizePlaneCommand(missingTarget, 'QUERY_DISTANCE');
    assert.strictEqual(cmdDecision.allowed, false);
    assert.strictEqual(cmdDecision.errorCode, 'INVALID_PLANE');
    assert.strictEqual(cmdDecision.planeId, null);
    assert.strictEqual(cmdDecision.lifecycle, null);
  }

  // State immutability across all rejections
  assert.strictEqual(JSON.stringify(geo.canonicalInputs), prevGeoSnap);
  assert.strictEqual(JSON.stringify(aux), prevAuxSnap);

  console.log('✓ 11. B1 Remediation: null/undefined ctx & command + honest diagnostics verified.');
}

// 12. B1 Final Diagnostic Consistency: partial CommandExecutionContext + agentInterface commandType: null
{
  const geo = createDefaultQuadrilateralState();
  const aux = createEmptyAuxiliaryState();
  const prevGeoSnap = JSON.stringify(geo.canonicalInputs);
  const prevAuxSnap = JSON.stringify(aux);
  const validCtx = buildContext(geo, aux, { planeId: 'PLANE_1', lifecycle: 'BUILDING' });
  const validCmd: SemanticCommand = { type: 'SELECT', targetId: 'A', targetType: 'vertex' };

  // Valid plane, missing canonicalVertices and auxiliaryState
  const planeOnly = dispatchSemanticCommand(
    validCmd,
    { plane: { planeId: 'PLANE_1', lifecycle: 'BUILDING' } } as unknown as CommandExecutionContext
  );
  assert.strictEqual(planeOnly.status, 'ERROR');
  assert.strictEqual(planeOnly.success, false);
  assert.strictEqual(planeOnly.commandType, 'SELECT');
  assert.strictEqual('updatedAuxiliaryState' in planeOnly, false);
  assert.strictEqual('updatedGeometryState' in planeOnly, false);

  // Valid plane & aux, missing canonicalVertices
  const noVertices = dispatchSemanticCommand(
    validCmd,
    { ...validCtx, canonicalVertices: undefined } as unknown as CommandExecutionContext
  );
  assert.strictEqual(noVertices.status, 'ERROR');
  assert.strictEqual(noVertices.success, false);
  assert.strictEqual(noVertices.updatedAuxiliaryState, aux);
  assert.strictEqual(noVertices.updatedGeometryState, geo);

  // Valid plane & vertices & aux, invalid circumcircle
  const badCircle = dispatchSemanticCommand(
    validCmd,
    { ...validCtx, circumcircle: { center: { id: 'O', x: NaN, y: 0 }, radius: 160 } } as unknown as CommandExecutionContext
  );
  assert.strictEqual(badCircle.status, 'ERROR');
  assert.strictEqual(badCircle.success, false);
  assert.strictEqual(badCircle.updatedAuxiliaryState, aux);

  // CYCLIC requires circumcircle (undefined must be rejected)
  const cyclicNoCircle = dispatchSemanticCommand(
    validCmd,
    { ...validCtx, circumcircle: undefined }
  );
  assert.strictEqual(cyclicNoCircle.status, 'ERROR');
  assert.strictEqual(cyclicNoCircle.success, false);

  // CARTESIAN allows circumcircle: undefined for non-circle commands
  const cartGeo = UniversalGeometryState.createCartesian([
    { id: 'V1', x: 0, y: 0 },
    { id: 'V2', x: 30, y: 0 },
    { id: 'V3', x: 30, y: 40 },
    { id: 'V4', x: 0, y: 40 }
  ], 'PG_CART');
  const cartNoCircle = dispatchSemanticCommand(
    { type: 'QUERY_DISTANCE', p1Id: 'V1', p2Id: 'V3' },
    {
      canonicalVertices: [
        { id: 'V1', cartesian: { id: 'V1', x: 0, y: 0 }, label: 'V1' },
        { id: 'V2', cartesian: { id: 'V2', x: 30, y: 0 }, label: 'V2' },
        { id: 'V3', cartesian: { id: 'V3', x: 30, y: 40 }, label: 'V3' },
        { id: 'V4', cartesian: { id: 'V4', x: 0, y: 40 }, label: 'V4' }
      ],
      circumcircle: undefined,
      auxiliaryState: aux,
      geometryState: cartGeo,
      plane: { planeId: 'PLANE_2', lifecycle: 'FIXED' }
    }
  );
  assert.strictEqual(cartNoCircle.status, 'SUCCESS');
  assert.strictEqual(cartNoCircle.observation?.distanceMm, 50);

  // Valid plane & vertices & circle, missing/malformed auxiliaryState
  for (const badAux of [undefined, null, { points: [] }]) {
    const res = dispatchSemanticCommand(
      validCmd,
      { ...validCtx, auxiliaryState: badAux } as unknown as CommandExecutionContext
    );
    assert.strictEqual(res.status, 'ERROR');
    assert.strictEqual(res.success, false);
    assert.strictEqual('updatedAuxiliaryState' in res, false);
    assert.strictEqual(res.updatedGeometryState, geo);
  }

  // agentInterface: missing/unknown commandType must be null (never SELECT)
  const session = makeSession('BUILDING');
  const badPlaneNoCmd = dispatchAgentCommand(session, {
    planeId: 'PLANE_X' as unknown as 'PLANE_1',
    command: null as unknown as SemanticCommand
  });
  assert.strictEqual(badPlaneNoCmd.result.success, false);
  assert.strictEqual(badPlaneNoCmd.result.errorCode, 'INVALID_PLANE');
  assert.strictEqual(badPlaneNoCmd.result.commandType, null);

  const missingCmd = dispatchAgentCommand(session, {
    planeId: 'PLANE_1',
    command: undefined as unknown as SemanticCommand
  });
  assert.strictEqual(missingCmd.result.success, false);
  assert.strictEqual(missingCmd.result.errorCode, 'INVALID_COMMAND');
  assert.strictEqual(missingCmd.result.commandType, null);

  const unknownCmd = dispatchAgentCommand(session, {
    planeId: 'PLANE_1',
    command: { type: 'NOT_A_REAL_COMMAND' } as unknown as SemanticCommand
  });
  assert.strictEqual(unknownCmd.result.success, false);
  assert.strictEqual(unknownCmd.result.errorCode, 'UNKNOWN_COMMAND');
  assert.strictEqual(unknownCmd.result.commandType, null);

  assert.strictEqual(JSON.stringify(geo.canonicalInputs), prevGeoSnap);
  assert.strictEqual(JSON.stringify(aux), prevAuxSnap);

  console.log('✓ 12. B1 Final Diagnostic Consistency verified (partial context + agentInterface null commandType).');
}

console.log('ALL M1 BATCH B1 TESTS PASSED (12/12).');
