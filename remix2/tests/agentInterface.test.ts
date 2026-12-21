import assert from 'node:assert';
import { createDefaultQuadrilateralState } from '../src/ui/state/defaultState';
import { createEmptyAuxiliaryState } from '../src/ui/state/auxiliaryEngine';
import { UniversalGeometryState } from '../src/kernel/state/geometryState';
import { TopologyGuard } from '../src/kernel/topology/topologyGuard';
import { ResearchSession } from '../src/ui/types/researchSession';
import {
  dispatchAgentCommand,
  getResearchSessionObservation,
  AgentCommand
} from '../src/research/agentInterface';

console.log("=== RUNNING REMIX 3 AGENT INTERFACE TESTS (R3-02) ===");

try {
  // Setup initial ResearchSession
  const initSession: ResearchSession = {
    plane1: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    plane2: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    activePlane: 'PLANE_1',
    plane2Lifecycle: 'BUILDING'
  };

  // Test A: Command explicitly addressed to PLANE_1 executes on Plane 1
  const cmdP1: AgentCommand = {
    planeId: 'PLANE_1',
    command: {
      type: 'CONSTRUCT_POINT',
      x: 50,
      y: 50,
      pointType: 'free'
    }
  };

  const { updatedSession: sessionAfterA, result: resultA } = dispatchAgentCommand(initSession, cmdP1);
  assert.strictEqual(resultA.success, true, 'Test A failed: dispatchAgentCommand should succeed for PLANE_1');
  assert.strictEqual(resultA.planeId, 'PLANE_1', 'Test A failed: result planeId should be PLANE_1');
  assert.strictEqual(
    sessionAfterA.plane1.auxState.points.length,
    initSession.plane1.auxState.points.length + 1,
    'Test A failed: Plane 1 should receive new constructed point'
  );
  assert.strictEqual(
    sessionAfterA.plane2.auxState.points.length,
    initSession.plane2.auxState.points.length,
    'Test A failed: Plane 2 should remain unaffected'
  );
  console.log("✓ Test A: Command explicitly addressed to PLANE_1 executes on Plane 1.");

  // Test B: Command explicitly addressed to PLANE_2 executes on Plane 2
  const cmdP2: AgentCommand = {
    planeId: 'PLANE_2',
    command: {
      type: 'CONSTRUCT_POINT',
      x: -80,
      y: 80,
      pointType: 'free'
    }
  };

  const { updatedSession: sessionAfterB, result: resultB } = dispatchAgentCommand(sessionAfterA, cmdP2);
  assert.strictEqual(resultB.success, true, 'Test B failed: dispatchAgentCommand should succeed for PLANE_2');
  assert.strictEqual(resultB.planeId, 'PLANE_2', 'Test B failed: result planeId should be PLANE_2');
  assert.strictEqual(
    sessionAfterB.plane2.auxState.points.length,
    sessionAfterA.plane2.auxState.points.length + 1,
    'Test B failed: Plane 2 should receive new constructed point'
  );
  console.log("✓ Test B: Command explicitly addressed to PLANE_2 executes on Plane 2.");

  // Test C: activePlane does NOT affect agent routing
  // Set UI focus (activePlane) to PLANE_2, but send agent command addressed to PLANE_1
  const sessionWithUiFocusP2: ResearchSession = {
    ...sessionAfterB,
    activePlane: 'PLANE_2'
  };

  const cmdP1_explicit: AgentCommand = {
    planeId: 'PLANE_1',
    command: {
      type: 'CONSTRUCT_POINT',
      x: 100,
      y: 100,
      pointType: 'free'
    }
  };

  const { updatedSession: sessionAfterC, result: resultC } = dispatchAgentCommand(sessionWithUiFocusP2, cmdP1_explicit);
  assert.strictEqual(resultC.success, true);
  assert.strictEqual(resultC.planeId, 'PLANE_1');
  assert.strictEqual(
    sessionAfterC.plane1.auxState.points.length,
    sessionAfterB.plane1.auxState.points.length + 1,
    'Test C failed: Command routed to PLANE_1 despite activePlane === PLANE_2'
  );
  console.log("✓ Test C: activePlane does NOT affect agent command routing.");

  // Test D: Plane 1 and Plane 2 remain strictly state-isolated
  assert.notStrictEqual(sessionAfterC.plane1.auxState.points.length, sessionAfterC.plane2.auxState.points.length);
  console.log("✓ Test D: Plane 1 and Plane 2 remain strictly state-isolated.");

  // Test E: Plane 2 FIXED rejects canonical mutation
  const sessionFixedP2: ResearchSession = {
    ...sessionAfterC,
    plane2Lifecycle: 'FIXED'
  };

  const cmdMutateFixedP2: AgentCommand = {
    planeId: 'PLANE_2',
    command: {
      type: 'SET_CANONICAL_VERTEX_ANGLE',
      vertexId: 'A',
      angle: 60
    }
  };

  const { updatedSession: sessionAfterE, result: resultE } = dispatchAgentCommand(sessionFixedP2, cmdMutateFixedP2);
  assert.strictEqual(resultE.success, false, 'Test E failed: FIXED Plane 2 mutation should be rejected');
  assert.strictEqual(resultE.errorCode, 'PLANE_FIXED_READ_ONLY', 'Test E failed: errorCode should be PLANE_FIXED_READ_ONLY');
  assert.strictEqual(
    sessionAfterE.plane2.geoState.stateVersion,
    sessionFixedP2.plane2.geoState.stateVersion,
    'Test E failed: Plane 2 stateVersion must not change when FIXED'
  );
  console.log("✓ Test E: Plane 2 FIXED rejects canonical mutation with PLANE_FIXED_READ_ONLY error.");

  // Test F: Plane 1 remains mutable after Plane 2 FIXED
  const cmdMutateP1_AfterFixedP2: AgentCommand = {
    planeId: 'PLANE_1',
    command: {
      type: 'SET_CANONICAL_VERTEX_ANGLE',
      vertexId: 'A',
      angle: 45
    }
  };

  const { updatedSession: sessionAfterF, result: resultF } = dispatchAgentCommand(sessionFixedP2, cmdMutateP1_AfterFixedP2);
  assert.strictEqual(resultF.success, true, 'Test F failed: Plane 1 should remain mutable');
  assert.strictEqual(
    sessionAfterF.plane1.geoState.stateVersion,
    sessionFixedP2.plane1.geoState.stateVersion + 1,
    'Test F failed: Plane 1 stateVersion should increment'
  );
  console.log("✓ Test F: Plane 1 remains fully mutable after Plane 2 is FIXED.");

  // Test G: expectedStateVersion omitted -> command executes normally
  const cmdOmittedVersion: AgentCommand = {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_POINT', x: 10, y: 10, pointType: 'free' }
  };
  const { result: resultG } = dispatchAgentCommand(sessionAfterF, cmdOmittedVersion);
  assert.strictEqual(resultG.success, true, 'Test G failed: Omitted expectedStateVersion should execute');
  console.log("✓ Test G: expectedStateVersion omitted -> command executes normally.");

  // Test H: Matching expectedStateVersion -> command executes normally
  const currentP1Version = sessionAfterF.plane1.geoState.stateVersion;
  const cmdMatchingVersion: AgentCommand = {
    planeId: 'PLANE_1',
    expectedStateVersion: currentP1Version,
    command: { type: 'CONSTRUCT_POINT', x: 20, y: 20, pointType: 'free' }
  };
  const { result: resultH } = dispatchAgentCommand(sessionAfterF, cmdMatchingVersion);
  assert.strictEqual(resultH.success, true, 'Test H failed: Matching expectedStateVersion should execute');
  console.log("✓ Test H: Matching expectedStateVersion -> command executes normally.");

  // Test I: Mismatching expectedStateVersion -> CONCURRENCY_STATE_MISMATCH
  const cmdMismatchVersion: AgentCommand = {
    planeId: 'PLANE_1',
    expectedStateVersion: currentP1Version + 999, // Intentional mismatch
    command: { type: 'CONSTRUCT_POINT', x: 30, y: 30, pointType: 'free' }
  };
  const { result: resultI } = dispatchAgentCommand(sessionAfterF, cmdMismatchVersion);
  assert.strictEqual(resultI.success, false, 'Test I failed: Mismatching expectedStateVersion should be rejected');
  assert.strictEqual(resultI.errorCode, 'CONCURRENCY_STATE_MISMATCH', 'Test I failed: errorCode should be CONCURRENCY_STATE_MISMATCH');
  console.log("✓ Test I: Mismatching expectedStateVersion -> CONCURRENCY_STATE_MISMATCH.");

  // Test J, K, L: Observation contains both planes, correct lifecycles, and NO correspondence fields
  const obs = getResearchSessionObservation(sessionFixedP2, 'session-test-100');
  assert.strictEqual(obs.sessionId, 'session-test-100');
  assert.strictEqual(obs.plane1.planeId, 'PLANE_1');
  assert.strictEqual(obs.plane1.lifecycle, 'BUILDING');
  assert.strictEqual(obs.plane2.planeId, 'PLANE_2');
  assert.strictEqual(obs.plane2.lifecycle, 'FIXED');
  assert.strictEqual(obs.plane1.snapshot.metadata.vertexCount, 4);
  assert.strictEqual(obs.plane2.snapshot.metadata.vertexCount, 4);
  assert.strictEqual((obs as any).activeCorrespondences, undefined, 'Test L failed: activeCorrespondences must not exist');
  assert.strictEqual((obs as any).correspondence, undefined, 'Test L failed: correspondence must not exist');
  console.log("✓ Test J, K, L: Observation contains both planes, correct lifecycle/stateVersion, and NO correspondence fields.");

  // Test M: Invalid/rejected commands return deterministic AgentExecutionResult errors
  const invalidPlaneCmd: any = {
    planeId: 'PLANE_INVALID_999',
    command: { type: 'CONSTRUCT_POINT', x: 0, y: 0, pointType: 'free' }
  };
  const { result: resultM1 } = dispatchAgentCommand(sessionAfterF, invalidPlaneCmd);
  assert.strictEqual(resultM1.success, false);
  assert.strictEqual(resultM1.errorCode, 'INVALID_PLANE');
  assert.strictEqual(resultM1.commandType, 'CONSTRUCT_POINT');

  const invalidPlaneMissingCmd: any = {
    planeId: 'PLANE_INVALID_999',
    command: null
  };
  const { result: resultM1b } = dispatchAgentCommand(sessionAfterF, invalidPlaneMissingCmd);
  assert.strictEqual(resultM1b.success, false);
  assert.strictEqual(resultM1b.errorCode, 'INVALID_PLANE');
  assert.strictEqual(resultM1b.commandType, null);

  const invalidCmdPayload: AgentCommand = {
    planeId: 'PLANE_1',
    command: null as any
  };
  const { result: resultM2 } = dispatchAgentCommand(sessionAfterF, invalidCmdPayload);
  assert.strictEqual(resultM2.success, false);
  assert.strictEqual(resultM2.errorCode, 'INVALID_COMMAND');
  assert.strictEqual(resultM2.commandType, null);

  const unknownCmdPayload: any = {
    planeId: 'PLANE_1',
    command: { type: 'NON_EXISTENT_AGENT_COMMAND' }
  };
  const { updatedSession: sessionM3, result: resultM3 } = dispatchAgentCommand(sessionAfterF, unknownCmdPayload);
  assert.strictEqual(resultM3.success, false);
  assert.strictEqual(resultM3.errorCode, 'UNKNOWN_COMMAND');
  assert.strictEqual(resultM3.commandType, null);
  assert.notStrictEqual(resultM3.commandType, 'NON_EXISTENT_AGENT_COMMAND');
  assert.strictEqual(sessionM3, sessionAfterF);

  // Unknown command + mismatched expectedStateVersion -> UNKNOWN_COMMAND & commandType: null (NOT CONCURRENCY_STATE_MISMATCH)
  const unknownCmdStaleVersion: any = {
    planeId: 'PLANE_1',
    expectedStateVersion: sessionAfterF.plane1.geoState.stateVersion + 999,
    command: { type: 'NOT_A_REAL_COMMAND' }
  };
  const { updatedSession: sessionM4, result: resultM4 } = dispatchAgentCommand(sessionAfterF, unknownCmdStaleVersion);
  assert.strictEqual(resultM4.success, false);
  assert.strictEqual(resultM4.errorCode, 'UNKNOWN_COMMAND');
  assert.strictEqual(resultM4.commandType, null);
  assert.notStrictEqual(resultM4.commandType, 'NOT_A_REAL_COMMAND');
  assert.strictEqual(sessionM4, sessionAfterF);

  // Known allowed command + mismatched expectedStateVersion -> CONCURRENCY_STATE_MISMATCH & real commandType
  const knownCmdStaleVersion: AgentCommand = {
    planeId: 'PLANE_1',
    expectedStateVersion: sessionAfterF.plane1.geoState.stateVersion + 999,
    command: { type: 'CONSTRUCT_POINT', x: 10, y: 10, pointType: 'free' }
  };
  const { updatedSession: sessionM5, result: resultM5 } = dispatchAgentCommand(sessionAfterF, knownCmdStaleVersion);
  assert.strictEqual(resultM5.success, false);
  assert.strictEqual(resultM5.errorCode, 'CONCURRENCY_STATE_MISMATCH');
  assert.strictEqual(resultM5.commandType, 'CONSTRUCT_POINT');
  assert.strictEqual(sessionM5, sessionAfterF);

  console.log("✓ Test M: Invalid, unknown, and stale-version commands return deterministic AgentExecutionResult errors with honest commandType and unchanged session.");

  // Test N: Payload forwarding (commandObservation, entityMeasurement, checkpointInfo, created/affected IDs)
  const preDispatchRefusal = resultM5;
  assert.deepStrictEqual(preDispatchRefusal.createdEntityIds, []);
  assert.deepStrictEqual(preDispatchRefusal.affectedEntityIds, []);
  assert.strictEqual('commandObservation' in preDispatchRefusal, false);
  assert.strictEqual('entityMeasurement' in preDispatchRefusal, false);
  assert.strictEqual('checkpointInfo' in preDispatchRefusal, false);

  const cleanCyclicSession: ResearchSession = {
    plane1: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    plane2: { geoState: createDefaultQuadrilateralState(), auxState: createEmptyAuxiliaryState() },
    activePlane: 'PLANE_1',
    plane2Lifecycle: 'FIXED'
  };

  // QUERY_DISTANCE on FIXED plane forwards distanceMm & entityMeasurement
  const { result: qDistRes } = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' }
  });
  assert.strictEqual(qDistRes.success, true);
  assert.deepStrictEqual(qDistRes.createdEntityIds, []);
  assert.deepStrictEqual(qDistRes.affectedEntityIds, []);
  assert(qDistRes.commandObservation?.distanceMm !== undefined && Math.abs(qDistRes.commandObservation.distanceMm - 320) < 1e-6);
  assert.strictEqual(qDistRes.entityMeasurement?.status, 'SUCCESS');
  assert(qDistRes.entityMeasurement?.value !== undefined && Math.abs(qDistRes.entityMeasurement.value - 320) < 1e-6);

  // MEASURE_DISTANCE forwards createdEntityIds & distanceMm
  const { result: mDistRes } = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'MEASURE_DISTANCE', p1Id: 'A', p2Id: 'C' }
  });
  assert.strictEqual(mDistRes.success, true);
  assert.strictEqual(mDistRes.createdEntityIds?.length, 1);
  assert(mDistRes.commandObservation?.distanceMm !== undefined && Math.abs(mDistRes.commandObservation.distanceMm - 320) < 1e-6);

  // CONSTRUCT_CIRCLE forwards radius
  const { result: circRes } = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_CIRCLE', centerId: 'O', radius: 75 }
  });
  assert.strictEqual(circRes.success, true);
  assert.strictEqual(circRes.commandObservation?.radius, 75);
  assert.strictEqual(circRes.createdEntityIds?.length, 1);

  // CONSTRUCT_DIAGONAL + CONSTRUCT_INTERSECTION forwards intersectionPoint
  const d1 = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_DIAGONAL', vertex1Id: 'A', vertex2Id: 'C' }
  });
  assert.strictEqual(d1.result.success, true);
  const d2 = dispatchAgentCommand(d1.updatedSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_DIAGONAL', vertex1Id: 'B', vertex2Id: 'D' }
  });
  assert.strictEqual(d2.result.success, true);
  const interRes = dispatchAgentCommand(d2.updatedSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_INTERSECTION', entity1Id: 'diag_A_C', entity2Id: 'diag_B_D' }
  });
  assert.strictEqual(interRes.result.success, true);
  assert(interRes.result.commandObservation?.intersectionPoint !== undefined);
  assert.strictEqual(interRes.result.createdEntityIds?.length, 1);

  // GET_ENTITY_MEASUREMENT (existing + ENTITY_NOT_FOUND)
  const measOk = dispatchAgentCommand(d2.updatedSession, {
    planeId: 'PLANE_1',
    command: { type: 'GET_ENTITY_MEASUREMENT', entityId: 'diag_A_C' }
  });
  assert.strictEqual(measOk.result.success, true);
  assert.strictEqual(measOk.result.entityMeasurement?.status, 'SUCCESS');
  assert(measOk.result.commandObservation?.distanceMm !== undefined);

  const measMissing = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'GET_ENTITY_MEASUREMENT', entityId: 'does_not_exist' }
  });
  assert.strictEqual(measMissing.result.success, false);
  assert.strictEqual(measMissing.result.entityMeasurement?.status, 'ENTITY_NOT_FOUND');

  // Checkpoint commands forward checkpointInfo
  const cpSave = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'SAVE_CHECKPOINT', slot: 3, label: 'test_cp' }
  });
  assert.strictEqual(cpSave.result.success, true);
  assert(cpSave.result.checkpointInfo !== undefined);
  const cpInfo = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'GET_CHECKPOINT_INFO', slot: 3 }
  });
  assert.strictEqual(cpInfo.result.success, true);
  assert(cpInfo.result.checkpointInfo !== undefined);
  const cpClear = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'CLEAR_CHECKPOINT', slot: 3 }
  });
  assert.strictEqual(cpClear.result.success, true);
  assert(cpClear.result.checkpointInfo !== undefined);

  console.log("✓ Test N: AgentExecutionResult forwards real command payloads and omits them on pre-dispatcher refusals.");

  // Test O: Full TopologyReport & verificationStatus (VALID / DEGENERATE / INVALID / NOT_VERIFIED)
  const validObs = getResearchSessionObservation(cleanCyclicSession, 'topo-test');
  assert.strictEqual(validObs.plane1.verificationStatus, 'VALID');
  assert.strictEqual(validObs.plane1.topologyReport?.status, 'VALID');
  assert.deepStrictEqual(validObs.plane1.topologyReport?.issues, []);
  assert(Array.isArray(validObs.plane1.topologyReport?.normalizedAngles));
  assert(Array.isArray(validObs.plane1.topologyReport?.arcGaps));

  const bowtieGeo = UniversalGeometryState.createCartesian([
    { id: 'V1', x: 0, y: 0 },
    { id: 'V2', x: 100, y: 100 },
    { id: 'V3', x: 100, y: 0 },
    { id: 'V4', x: 0, y: 100 }
  ], 'BOWTIE');
  const collinearGeo = UniversalGeometryState.createCartesian([
    { id: 'V1', x: 0, y: 0 },
    { id: 'V2', x: 50, y: 0 },
    { id: 'V3', x: 100, y: 0 }
  ], 'COLLINEAR');
  const invalidSession: ResearchSession = {
    plane1: { geoState: bowtieGeo, auxState: createEmptyAuxiliaryState() },
    plane2: { geoState: collinearGeo, auxState: createEmptyAuxiliaryState() },
    activePlane: 'PLANE_1',
    plane2Lifecycle: 'FIXED'
  };
  const invalidObs = getResearchSessionObservation(invalidSession, 'topo-invalid');
  assert.strictEqual(invalidObs.plane1.verificationStatus, 'INVALID');
  assert.strictEqual(invalidObs.plane1.topologyReport?.status, 'SELF_INTERSECTION');
  assert((invalidObs.plane1.topologyReport?.issues.length ?? 0) > 0);
  assert.strictEqual(invalidObs.plane2.verificationStatus, 'DEGENERATE');
  assert.strictEqual(invalidObs.plane2.topologyReport?.status, 'DEGENERATE');
  assert.strictEqual(invalidObs.plane2.topologyReport?.orientation, 'COLLINEAR');

  // NOT_VERIFIED when TopologyGuard.validate throws unexpectedly
  const origValidate = TopologyGuard.validate;
  try {
    (TopologyGuard as any).validate = () => { throw new Error('Simulated validator failure'); };
    const nvObs = getResearchSessionObservation(cleanCyclicSession, 'topo-nv');
    assert.strictEqual(nvObs.plane1.verificationStatus, 'NOT_VERIFIED');
    assert.strictEqual(nvObs.plane1.topologyReport, undefined);
    assert.strictEqual('topologyReport' in nvObs.plane1, false);
  } finally {
    (TopologyGuard as any).validate = origValidate;
  }

  console.log("✓ Test O: Full TopologyReport preserved and verificationStatus covers VALID / DEGENERATE / INVALID / NOT_VERIFIED.");

  // Test P: Vertex IDs (CYCLIC canonical A..D + legacy P0..P3 aliases + collision guard; CARTESIAN literal P0..P3 verbatim)
  assert.deepStrictEqual(validObs.plane1.snapshot.points.map((p) => p.id), ['A', 'B', 'C', 'D']);

  const legacyQueryCmd: AgentCommand = {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'P0', p2Id: 'P2' }
  };
  const legacyQueryRes = dispatchAgentCommand(cleanCyclicSession, legacyQueryCmd);
  assert.strictEqual(legacyQueryRes.result.success, true);
  assert.strictEqual((legacyQueryCmd.command as any).p1Id, 'P0', 'Caller command object must not be mutated');
  assert(legacyQueryRes.result.commandObservation?.distanceMm !== undefined && Math.abs(legacyQueryRes.result.commandObservation.distanceMm - 320) < 1e-6);

  const legacyDiagRes = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_DIAGONAL', vertex1Id: 'P0', vertex2Id: 'P2' }
  });
  assert.strictEqual(legacyDiagRes.result.success, true);

  const legacyAngleRes = dispatchAgentCommand(cleanCyclicSession, {
    planeId: 'PLANE_1',
    command: { type: 'SET_CANONICAL_VERTEX_ANGLE', vertexId: 'P0', angle: 50 }
  });
  assert.strictEqual(legacyAngleRes.result.success, true);

  // Collision guard: auxiliary point literally named P0 must NOT be rewritten to A in CYCLIC
  const auxWithP0 = {
    ...createEmptyAuxiliaryState(),
    points: [{ id: 'P0', label: 'P0', x: 12, y: 34, type: 'free' as const, color: '#fff' }]
  };
  const collisionSession: ResearchSession = {
    ...cleanCyclicSession,
    plane1: { geoState: createDefaultQuadrilateralState(), auxState: auxWithP0 }
  };
  const collisionMeas = dispatchAgentCommand(collisionSession, {
    planeId: 'PLANE_1',
    command: { type: 'GET_ENTITY_MEASUREMENT', entityId: 'P0' }
  });
  assert.strictEqual(collisionMeas.result.success, true);
  assert.strictEqual(collisionMeas.result.entityMeasurement?.entityId, 'P0');

  // CARTESIAN with literal vertex IDs P0..P3 must NEVER be rewritten
  const cartP0Geo = UniversalGeometryState.createCartesian([
    { id: 'P0', x: 0, y: 0 },
    { id: 'P1', x: 30, y: 0 },
    { id: 'P2', x: 30, y: 40 },
    { id: 'P3', x: 0, y: 40 }
  ], 'CART_LITERAL_P0');
  const cartSession: ResearchSession = {
    plane1: { geoState: cartP0Geo, auxState: createEmptyAuxiliaryState() },
    plane2: { geoState: cartP0Geo, auxState: createEmptyAuxiliaryState() },
    activePlane: 'PLANE_1',
    plane2Lifecycle: 'FIXED'
  };
  const cartObs = getResearchSessionObservation(cartSession, 'cart-ids');
  assert.deepStrictEqual(cartObs.plane1.snapshot.points.map((p) => p.id), ['P0', 'P1', 'P2', 'P3']);
  const cartQuery = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'P0', p2Id: 'P2' }
  });
  assert.strictEqual(cartQuery.result.success, true);
  assert.strictEqual(cartQuery.result.commandObservation?.distanceMm, 50);

  const cartQueryA = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'A', p2Id: 'C' }
  });
  assert.strictEqual(cartQueryA.result.success, false, 'CARTESIAN must NOT alias A/C or fabricate vertices');

  console.log("✓ Test P: Vertex IDs standardized (CYCLIC A..D + P0..P3 legacy alias + collision guard; CARTESIAN literal v.id preserved).");

  // Test Q: CARTESIAN without circumcircle allows non-circle commands and refuses circle-requiring commands cleanly
  const cartSeg = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_SEGMENT', p1Id: 'P0', p2Id: 'P2' }
  });
  assert.strictEqual(cartSeg.result.success, true);
  assert.strictEqual(cartSeg.result.commandObservation?.distanceMm, 50);

  const cartOnCircle = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_POINT', x: 10, y: 10, pointType: 'on_circle' }
  });
  assert.strictEqual(cartOnCircle.result.success, false);
  assert.strictEqual(cartOnCircle.updatedSession, cartSession);

  const cartTangent = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_1',
    command: { type: 'CONSTRUCT_TANGENT', pointId: 'P0' }
  });
  assert.strictEqual(cartTangent.result.success, false);
  assert.strictEqual(cartTangent.updatedSession, cartSession);

  const cartCenterQuery = dispatchAgentCommand(cartSession, {
    planeId: 'PLANE_2',
    command: { type: 'QUERY_DISTANCE', p1Id: 'O', p2Id: 'P0' }
  });
  assert.strictEqual(cartCenterQuery.result.success, false);
  assert.strictEqual(cartCenterQuery.updatedSession, cartSession);

  console.log("✓ Test Q: CARTESIAN runs without circumcircle and refuses on_circle/tangent/center-O cleanly with unchanged session.");

  console.log("\n🎉 ALL REMIX 3 AGENT INTERFACE TESTS PASSED SUCCESSFULLY! 🎉\n");
} catch (error) {
  console.error("❌ REMIX 3 AGENT INTERFACE TEST FAILED!");
  console.error(error);
  process.exit(1);
}
