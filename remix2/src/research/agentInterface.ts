/**
 * R3-02 — Headless Agent Interface Adapter
 * Unified, headless Agent Interface for multi-plane ResearchSession operations.
 */

import { UniversalGeometryState } from '../kernel/state/geometryState';
import { TopologyGuard, TopologyReport, StructuralStatus } from '../kernel/topology/topologyGuard';
import { AuxiliaryState } from '../ui/types/auxiliaryTypes';
import { SemanticCommand, SemanticCommandType } from '../ui/types/semanticCommands';
import { ResearchSession, PlaneSession } from '../ui/types/researchSession';
import { Point } from '../types/geometry';
import { GeometryStateSnapshot } from '../types/snapshot';
import { createGeometryStateSnapshot } from './index';
import {
  dispatchSemanticCommand,
  CommandExecutionContext,
  EntityMeasurementResult
} from '../ui/state/commandDispatcher';
import { CheckpointSlotInfo } from './checkpointBuffer';
import {
  authorizePlaneCommand,
  getCommandOperationCategory,
  PlaneGuardErrorCode,
  PlaneGuardTarget
} from './planeGuard';

export type PlaneAddress = 'PLANE_1' | 'PLANE_2';

export interface ObjectAddress {
  readonly planeId: PlaneAddress;
  readonly localId: string;
}

export interface AgentCommand<TCommand extends SemanticCommand = SemanticCommand> {
  readonly planeId: PlaneAddress;
  readonly command: TCommand;
  readonly expectedStateVersion?: number;
  readonly metadata?: {
    readonly agentId: string;
    readonly intent?: string;
    readonly timestamp?: string;
  };
}

export type StructuralVerificationStatus =
  | 'VALID'
  | 'DEGENERATE'
  | 'INVALID'
  | 'NOT_VERIFIED';

export interface PlaneObservation {
  readonly planeId: PlaneAddress;
  readonly lifecycle: 'BUILDING' | 'FIXED';
  readonly stateVersion: number;
  readonly domainProfile: 'CYCLIC' | 'CARTESIAN';
  readonly snapshot: GeometryStateSnapshot;
  /**
   * Short status of STRUCTURAL topology validation (TopologyGuard).
   * NOT a result of mathematical theorem verification (Stage 2).
   */
  readonly verificationStatus: StructuralVerificationStatus;
  /**
   * Full unmodified report returned by TopologyGuard.validate().
   * Preserves status, issues[], normalizedAngles, arcGaps, and orientation.
   * Omitted (undefined) only when verificationStatus === 'NOT_VERIFIED'.
   */
  readonly topologyReport?: TopologyReport;
}

export interface AgentObservation {
  readonly sessionId: string;
  readonly plane1: PlaneObservation;
  readonly plane2: PlaneObservation;
  readonly uiMetadata?: {
    readonly activePlaneUI: PlaneAddress;
  };
}

export type AgentErrorCode =
  | PlaneGuardErrorCode
  | 'CONCURRENCY_STATE_MISMATCH'
  | 'INVALID_COMMAND'
  | 'COMMAND_REJECTED';

export interface CommandMeasurementObservation {
  readonly distanceMm?: number;
  readonly intersectionPoint?: Point;
  readonly radius?: number;
}

export interface AgentExecutionResult {
  readonly success: boolean;
  readonly planeId: PlaneAddress;
  readonly commandType: SemanticCommandType | null;
  readonly errorCode?: AgentErrorCode;
  readonly message?: string;
  readonly updatedStateVersion?: number;
  readonly observation?: PlaneObservation;
  readonly createdEntityIds?: readonly string[];
  readonly affectedEntityIds?: readonly string[];
  readonly commandObservation?: CommandMeasurementObservation;
  readonly entityMeasurement?: EntityMeasurementResult;
  readonly checkpointInfo?: CheckpointSlotInfo | readonly CheckpointSlotInfo[];
}

function extractCommandObservation(
  obs?: {
    readonly distanceMm?: number;
    readonly intersectionPoint?: Point;
    readonly radius?: number;
  }
): CommandMeasurementObservation | undefined {
  if (!obs) return undefined;
  const hasDistance = obs.distanceMm !== undefined;
  const hasIntersection = obs.intersectionPoint !== undefined;
  const hasRadius = obs.radius !== undefined;
  if (!hasDistance && !hasIntersection && !hasRadius) {
    return undefined;
  }
  return {
    ...(hasDistance ? { distanceMm: obs.distanceMm } : {}),
    ...(hasIntersection ? { intersectionPoint: obs.intersectionPoint } : {}),
    ...(hasRadius ? { radius: obs.radius } : {})
  };
}

function mapStructuralStatusToVerificationStatus(
  status: StructuralStatus
): Exclude<StructuralVerificationStatus, 'NOT_VERIFIED'> {
  switch (status) {
    case 'VALID':
      return 'VALID';
    case 'DEGENERATE':
      return 'DEGENERATE';
    case 'DUPLICATE_VERTEX':
    case 'ORDER_INVALID':
    case 'SELF_INTERSECTION':
    case 'INVALID_REFERENCE_CIRCLE':
    case 'INVALID_ANGLE_SEQUENCE':
      return 'INVALID';
  }
}

/**
 * Creates a PlaneObservation DTO for a given plane session.
 */
export function createPlaneObservation(
  planeId: PlaneAddress,
  planeSession: PlaneSession,
  lifecycle: 'BUILDING' | 'FIXED'
): PlaneObservation {
  const snapshot = createGeometryStateSnapshot(
    planeSession.geoState,
    planeSession.auxState
  );

  let verificationStatus: StructuralVerificationStatus = 'NOT_VERIFIED';
  let topologyReport: TopologyReport | undefined = undefined;

  try {
    const report = TopologyGuard.validate(planeSession.geoState);
    verificationStatus = mapStructuralStatusToVerificationStatus(report.status);
    topologyReport = report;
  } catch {
    verificationStatus = 'NOT_VERIFIED';
    topologyReport = undefined;
  }

  return {
    planeId,
    lifecycle,
    stateVersion: planeSession.geoState.stateVersion,
    domainProfile: planeSession.geoState.domainProfile,
    snapshot,
    verificationStatus,
    ...(topologyReport !== undefined ? { topologyReport } : {})
  };
}

/**
 * Produces a full ResearchSessionObservation DTO.
 */
export function getResearchSessionObservation(
  session: ResearchSession,
  sessionId: string = 'research-session-1'
): AgentObservation {
  return {
    sessionId,
    plane1: createPlaneObservation('PLANE_1', session.plane1, 'BUILDING'),
    plane2: createPlaneObservation('PLANE_2', session.plane2, session.plane2Lifecycle),
    uiMetadata: {
      activePlaneUI: session.activePlane
    }
  };
}

const CYCLIC_CANONICAL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

const CYCLIC_LEGACY_VERTEX_ALIASES: Readonly<Record<string, string>> = {
  P0: 'A',
  P1: 'B',
  P2: 'C',
  P3: 'D'
};

function mapCyclicVertexAlias(id: string, auxState: AuxiliaryState): string {
  const alias = CYCLIC_LEGACY_VERTEX_ALIASES[id];
  if (!alias) return id;
  // Collision guard: never rewrite if an auxiliary point literally owns this ID
  if (auxState.points.some((p) => p.id === id)) {
    return id;
  }
  return alias;
}

function normalizeOptionalVertexField(
  id: string | undefined,
  auxState: AuxiliaryState
): string | undefined {
  return id === undefined ? undefined : mapCyclicVertexAlias(id, auxState);
}

/**
 * Normalizes legacy P0..P3 vertex IDs to canonical A..D strictly for CYCLIC commands.
 * Never mutates the caller's command object; never invoked for CARTESIAN planes.
 */
function normalizeCyclicVertexAliases(
  command: SemanticCommand,
  auxState: AuxiliaryState
): SemanticCommand {
  switch (command.type) {
    case 'SELECT':
      if (command.targetId === null) return command;
      return { ...command, targetId: mapCyclicVertexAlias(command.targetId, auxState) };
    case 'CONSTRUCT_SEGMENT':
    case 'MEASURE_DISTANCE':
    case 'QUERY_DISTANCE':
    case 'CONSTRUCT_LINE':
      return {
        ...command,
        p1Id: mapCyclicVertexAlias(command.p1Id, auxState),
        p2Id: mapCyclicVertexAlias(command.p2Id, auxState)
      };
    case 'CONSTRUCT_COMPASS':
    case 'CONSTRUCT_CIRCLE':
      return {
        ...command,
        centerId: mapCyclicVertexAlias(command.centerId, auxState),
        ...(command.radiusPointId !== undefined
          ? { radiusPointId: mapCyclicVertexAlias(command.radiusPointId, auxState) }
          : {})
      };
    case 'CONSTRUCT_PARALLEL':
    case 'CONSTRUCT_PERPENDICULAR':
      return {
        ...command,
        throughPointId: mapCyclicVertexAlias(command.throughPointId, auxState)
      };
    case 'CONSTRUCT_ANGLE_BISECTOR':
      return {
        ...command,
        arm1PointId: mapCyclicVertexAlias(command.arm1PointId, auxState),
        vertexPointId: mapCyclicVertexAlias(command.vertexPointId, auxState),
        arm2PointId: mapCyclicVertexAlias(command.arm2PointId, auxState)
      };
    case 'CONSTRUCT_DIAGONAL': {
      const sourceVertexId = normalizeOptionalVertexField(command.sourceVertexId, auxState);
      const vertex1Id = normalizeOptionalVertexField(command.vertex1Id, auxState);
      const vertex2Id = normalizeOptionalVertexField(command.vertex2Id, auxState);
      return {
        ...command,
        ...(sourceVertexId !== undefined ? { sourceVertexId } : {}),
        ...(vertex1Id !== undefined ? { vertex1Id } : {}),
        ...(vertex2Id !== undefined ? { vertex2Id } : {})
      };
    }
    case 'CONSTRUCT_TANGENT':
      return {
        ...command,
        pointId: mapCyclicVertexAlias(command.pointId, auxState)
      };
    case 'SET_CANONICAL_VERTEX_ANGLE':
    case 'SHIFT_CANONICAL_VERTEX_ANGLE':
      return {
        ...command,
        vertexId: mapCyclicVertexAlias(command.vertexId, auxState)
      };
    case 'GET_ENTITY_MEASUREMENT':
      return {
        ...command,
        entityId: mapCyclicVertexAlias(command.entityId, auxState)
      };
    default:
      return command;
  }
}

/**
 * Build CommandExecutionContext for a target plane session with mandatory Plane Context.
 */
function buildExecutionContext(
  planeSession: PlaneSession,
  plane: PlaneGuardTarget
): CommandExecutionContext {
  const geoState = planeSession.geoState;
  const isCyclic = geoState.domainProfile === 'CYCLIC';
  const derivedVertices = geoState.getDerivedCartesianVertices();
  const cyclicInputs = geoState.canonicalInputs as any;

  const rawCircle = isCyclic ? cyclicInputs?.referenceCircle : undefined;
  const circumcircle =
    rawCircle &&
    rawCircle.center &&
    typeof rawCircle.center.x === 'number' &&
    Number.isFinite(rawCircle.center.x) &&
    typeof rawCircle.center.y === 'number' &&
    Number.isFinite(rawCircle.center.y) &&
    typeof rawCircle.radius === 'number' &&
    Number.isFinite(rawCircle.radius) &&
    rawCircle.radius > 0
      ? {
          center: {
            id: rawCircle.center.id || 'O',
            x: rawCircle.center.x,
            y: rawCircle.center.y
          },
          radius: rawCircle.radius
        }
      : undefined;

  const canonicalVertices = derivedVertices.map((v, idx) => {
    const id = isCyclic ? (CYCLIC_CANONICAL_LABELS[idx] || v.id) : v.id;
    return {
      id,
      cartesian: { id, x: v.x, y: v.y },
      label: id
    };
  });

  const baseChords = canonicalVertices.map((v, idx) => {
    const nextV = canonicalVertices[(idx + 1) % canonicalVertices.length];
    const chordId = isCyclic
      ? `chord_${v.id}${nextV.id}`
      : `chord_${v.id}_${nextV.id}`;
    return {
      id: chordId,
      p1: v.cartesian,
      p2: nextV.cartesian,
      label: isCyclic ? `${v.id}${nextV.id}` : chordId
    };
  });

  return {
    canonicalVertices,
    ...(circumcircle !== undefined ? { circumcircle } : {}),
    baseChords,
    auxiliaryState: planeSession.auxState,
    geometryState: geoState,
    plane
  };
}

/**
 * Dispatches an AgentCommand to the explicitly addressed plane.
 * NEVER uses activePlane as routing target.
 */
export function dispatchAgentCommand(
  session: ResearchSession,
  agentCommand: AgentCommand
): { updatedSession: ResearchSession; result: AgentExecutionResult } {
  const rawCommandType =
    agentCommand?.command && typeof agentCommand.command === 'object'
      ? (agentCommand.command as { type?: unknown }).type
      : undefined;
  const reportedCommandType: SemanticCommandType | null =
    typeof rawCommandType === 'string' && getCommandOperationCategory(rawCommandType)
      ? (rawCommandType as SemanticCommandType)
      : null;

  const planeId = agentCommand.planeId;
  if (planeId !== 'PLANE_1' && planeId !== 'PLANE_2') {
    return {
      updatedSession: session,
      result: {
        success: false,
        planeId,
        commandType: reportedCommandType,
        errorCode: 'INVALID_PLANE',
        message: `Invalid planeId: ${planeId}`,
        createdEntityIds: [],
        affectedEntityIds: []
      }
    };
  }

  if (!agentCommand.command || typeof agentCommand.command !== 'object' || !agentCommand.command.type) {
    return {
      updatedSession: session,
      result: {
        success: false,
        planeId,
        commandType: null,
        errorCode: 'INVALID_COMMAND',
        message: 'Command payload is invalid or missing type',
        createdEntityIds: [],
        affectedEntityIds: []
      }
    };
  }

  const targetPlaneSession = planeId === 'PLANE_1' ? session.plane1 : session.plane2;
  const targetLifecycle = planeId === 'PLANE_1' ? 'BUILDING' : session.plane2Lifecycle;
  const planeTarget: PlaneGuardTarget = { planeId, lifecycle: targetLifecycle };

  // 1. Centralized Plane Guard Authorization (classification & permission check BEFORE concurrency check)
  const decision = authorizePlaneCommand(planeTarget, agentCommand.command.type);
  if (!decision.allowed) {
    return {
      updatedSession: session,
      result: {
        success: false,
        planeId,
        commandType: reportedCommandType,
        errorCode: decision.errorCode ?? 'PLANE_FIXED_READ_ONLY',
        message: decision.reason ?? `Command ${String(agentCommand.command.type)} rejected by Plane Guard`,
        createdEntityIds: [],
        affectedEntityIds: []
      }
    };
  }

  // 2. Concurrency Check (only for known, authorized commands)
  if (
    agentCommand.expectedStateVersion !== undefined &&
    agentCommand.expectedStateVersion !== targetPlaneSession.geoState.stateVersion
  ) {
    return {
      updatedSession: session,
      result: {
        success: false,
        planeId,
        commandType: reportedCommandType,
        errorCode: 'CONCURRENCY_STATE_MISMATCH',
        message: `State version mismatch on ${planeId}: expected ${agentCommand.expectedStateVersion}, found ${targetPlaneSession.geoState.stateVersion}`,
        createdEntityIds: [],
        affectedEntityIds: []
      }
    };
  }

  // 3. Dispatch to CommandDispatcher (with mandatory plane context)
  const effectiveCommand =
    targetPlaneSession.geoState.domainProfile === 'CYCLIC'
      ? normalizeCyclicVertexAliases(agentCommand.command, targetPlaneSession.auxState)
      : agentCommand.command;
  const execContext = buildExecutionContext(targetPlaneSession, planeTarget);
  const dispatchResult = dispatchSemanticCommand(effectiveCommand, execContext);
  const commandObservation = extractCommandObservation(dispatchResult.observation);

  if (dispatchResult.status !== 'SUCCESS' || !dispatchResult.success) {
    return {
      updatedSession: session,
      result: {
        success: false,
        planeId,
        commandType: reportedCommandType,
        errorCode: dispatchResult.errorCode ?? 'COMMAND_REJECTED',
        message: dispatchResult.message || `Command ${String(agentCommand.command.type)} rejected by dispatcher`,
        createdEntityIds: dispatchResult.createdEntityIds,
        affectedEntityIds: dispatchResult.affectedEntityIds,
        ...(commandObservation !== undefined ? { commandObservation } : {}),
        ...(dispatchResult.entityMeasurement !== undefined ? { entityMeasurement: dispatchResult.entityMeasurement } : {}),
        ...(dispatchResult.checkpointInfo !== undefined ? { checkpointInfo: dispatchResult.checkpointInfo } : {})
      }
    };
  }

  // 4. Update Target Plane Session
  const nextGeoState = dispatchResult.updatedGeometryState || targetPlaneSession.geoState;
  const nextAuxState = dispatchResult.updatedAuxiliaryState || targetPlaneSession.auxState;

  const updatedPlaneSession: PlaneSession = {
    geoState: nextGeoState,
    auxState: nextAuxState
  };

  const updatedSession: ResearchSession = {
    ...session,
    plane1: planeId === 'PLANE_1' ? updatedPlaneSession : session.plane1,
    plane2: planeId === 'PLANE_2' ? updatedPlaneSession : session.plane2
  };

  const updatedObservation = createPlaneObservation(planeId, updatedPlaneSession, targetLifecycle);

  return {
    updatedSession,
    result: {
      success: true,
      planeId,
      commandType: agentCommand.command.type,
      updatedStateVersion: nextGeoState.stateVersion,
      observation: updatedObservation,
      createdEntityIds: dispatchResult.createdEntityIds,
      affectedEntityIds: dispatchResult.affectedEntityIds,
      ...(commandObservation !== undefined ? { commandObservation } : {}),
      ...(dispatchResult.entityMeasurement !== undefined ? { entityMeasurement: dispatchResult.entityMeasurement } : {}),
      ...(dispatchResult.checkpointInfo !== undefined ? { checkpointInfo: dispatchResult.checkpointInfo } : {})
    }
  };
}
