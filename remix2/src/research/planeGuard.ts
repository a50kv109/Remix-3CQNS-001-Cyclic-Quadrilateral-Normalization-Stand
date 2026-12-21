/**
 * Plane Guard — Single Centralized Authorization Module for Multi-Plane Operations
 * CQNS-001 M1 Batch B1
 *
 * Fail-closed rules (runtime-validated even when TypeScript types are bypassed):
 * 1. Missing/null/undefined target or invalid planeId -> INVALID_PLANE
 * 2. Invalid lifecycle or forbidden PLANE_1 / FIXED -> INVALID_LIFECYCLE
 * 3. Unknown/missing commandType -> UNKNOWN_COMMAND
 * 4. Unknown/non-string category -> UNKNOWN_CATEGORY
 * 5. PLANE_2 / FIXED with any category !== 'READ_ONLY' -> PLANE_FIXED_READ_ONLY
 */

import { PlaneId, Plane2Lifecycle } from '../ui/types/researchSession';
import { SemanticCommandType } from '../ui/types/semanticCommands';

export type PlaneLifecycle = Plane2Lifecycle;

export type PlaneOperationCategory =
  | 'READ_ONLY'
  | 'AUXILIARY_MUTATION'
  | 'CANONICAL_GEOMETRY_MUTATION'
  | 'CHECKPOINT_MUTATION';

export type PlaneGuardErrorCode =
  | 'INVALID_PLANE'
  | 'INVALID_LIFECYCLE'
  | 'UNKNOWN_COMMAND'
  | 'UNKNOWN_CATEGORY'
  | 'PLANE_FIXED_READ_ONLY';

export interface PlaneGuardTarget {
  readonly planeId: PlaneId;
  readonly lifecycle: PlaneLifecycle;
}

export interface PlaneGuardDecision {
  readonly allowed: boolean;
  readonly planeId: PlaneId;
  readonly lifecycle: PlaneLifecycle;
  readonly category?: PlaneOperationCategory;
  readonly errorCode?: PlaneGuardErrorCode;
  readonly reason?: string;
}

const VALID_PLANES: ReadonlySet<string> = new Set<string>(['PLANE_1', 'PLANE_2']);
const VALID_LIFECYCLES: ReadonlySet<string> = new Set<string>(['BUILDING', 'FIXED']);
const VALID_OPERATION_CATEGORIES: ReadonlySet<string> = new Set<string>([
  'READ_ONLY',
  'AUXILIARY_MUTATION',
  'CANONICAL_GEOMETRY_MUTATION',
  'CHECKPOINT_MUTATION'
]);

/**
 * Exhaustive classification of all SemanticCommandType values.
 * TypeScript enforces that any newly added command MUST be classified here.
 */
export const COMMAND_OPERATION_CATEGORY: Readonly<Record<SemanticCommandType, PlaneOperationCategory>> =
  Object.freeze({
    // READ_ONLY (4)
    GET_ACTIVE_SNAPSHOT: 'READ_ONLY',
    GET_ENTITY_MEASUREMENT: 'READ_ONLY',
    GET_CHECKPOINT_INFO: 'READ_ONLY',
    QUERY_DISTANCE: 'READ_ONLY',

    // AUXILIARY_MUTATION (14)
    SELECT: 'AUXILIARY_MUTATION',
    MEASURE_DISTANCE: 'AUXILIARY_MUTATION',
    CONSTRUCT_POINT: 'AUXILIARY_MUTATION',
    CONSTRUCT_SEGMENT: 'AUXILIARY_MUTATION',
    CONSTRUCT_COMPASS: 'AUXILIARY_MUTATION',
    CONSTRUCT_LINE: 'AUXILIARY_MUTATION',
    CONSTRUCT_CIRCLE: 'AUXILIARY_MUTATION',
    CONSTRUCT_PARALLEL: 'AUXILIARY_MUTATION',
    CONSTRUCT_PERPENDICULAR: 'AUXILIARY_MUTATION',
    CONSTRUCT_ANGLE_BISECTOR: 'AUXILIARY_MUTATION',
    CONSTRUCT_DIAGONAL: 'AUXILIARY_MUTATION',
    CONSTRUCT_TANGENT: 'AUXILIARY_MUTATION',
    CONSTRUCT_INTERSECTION: 'AUXILIARY_MUTATION',
    ERASE_ENTITY: 'AUXILIARY_MUTATION',

    // CANONICAL_GEOMETRY_MUTATION (3)
    SET_CANONICAL_VERTEX_ANGLE: 'CANONICAL_GEOMETRY_MUTATION',
    SHIFT_CANONICAL_VERTEX_ANGLE: 'CANONICAL_GEOMETRY_MUTATION',
    RESTORE_CHECKPOINT: 'CANONICAL_GEOMETRY_MUTATION',

    // CHECKPOINT_MUTATION (2)
    SAVE_CHECKPOINT: 'CHECKPOINT_MUTATION',
    CLEAR_CHECKPOINT: 'CHECKPOINT_MUTATION'
  });

/**
 * Validates PlaneGuardTarget at runtime (fail-closed).
 */
function validateTarget(target: PlaneGuardTarget | null | undefined):
  | { readonly ok: true; readonly planeId: PlaneId; readonly lifecycle: PlaneLifecycle }
  | { readonly ok: false; readonly decision: PlaneGuardDecision } {
  if (!target || typeof target !== 'object') {
    return {
      ok: false,
      decision: Object.freeze({
        allowed: false,
        planeId: 'PLANE_1' as PlaneId,
        lifecycle: 'BUILDING' as PlaneLifecycle,
        errorCode: 'INVALID_PLANE',
        reason: 'Plane Guard rejected operation: missing or invalid PlaneGuardTarget.'
      })
    };
  }

  const rawPlaneId = (target as { planeId?: unknown }).planeId;
  const rawLifecycle = (target as { lifecycle?: unknown }).lifecycle;

  if (typeof rawPlaneId !== 'string' || !VALID_PLANES.has(rawPlaneId)) {
    return {
      ok: false,
      decision: Object.freeze({
        allowed: false,
        planeId: String(rawPlaneId) as PlaneId,
        lifecycle: String(rawLifecycle) as PlaneLifecycle,
        errorCode: 'INVALID_PLANE',
        reason: `Plane Guard rejected operation: invalid planeId (${String(rawPlaneId)}).`
      })
    };
  }

  if (typeof rawLifecycle !== 'string' || !VALID_LIFECYCLES.has(rawLifecycle)) {
    return {
      ok: false,
      decision: Object.freeze({
        allowed: false,
        planeId: rawPlaneId as PlaneId,
        lifecycle: String(rawLifecycle) as PlaneLifecycle,
        errorCode: 'INVALID_LIFECYCLE',
        reason: `Plane Guard rejected operation: invalid lifecycle (${String(rawLifecycle)}).`
      })
    };
  }

  if (rawPlaneId === 'PLANE_1' && rawLifecycle === 'FIXED') {
    return {
      ok: false,
      decision: Object.freeze({
        allowed: false,
        planeId: 'PLANE_1',
        lifecycle: 'FIXED',
        errorCode: 'INVALID_LIFECYCLE',
        reason: 'Plane Guard rejected operation: PLANE_1 cannot have lifecycle FIXED.'
      })
    };
  }

  return {
    ok: true,
    planeId: rawPlaneId as PlaneId,
    lifecycle: rawLifecycle as PlaneLifecycle
  };
}

/**
 * Classifies a command type into a PlaneOperationCategory.
 * Returns undefined for unknown or non-string command types.
 */
export function getCommandOperationCategory(commandType: unknown): PlaneOperationCategory | undefined {
  if (typeof commandType !== 'string') {
    return undefined;
  }
  if (!Object.prototype.hasOwnProperty.call(COMMAND_OPERATION_CATEGORY, commandType)) {
    return undefined;
  }
  return COMMAND_OPERATION_CATEGORY[commandType as SemanticCommandType];
}

/**
 * Central authorization check for a plane target and operation category.
 * Safe for both semantic commands and non-command operations (e.g. clonePlane1ToPlane2).
 */
export function authorizePlaneOperation(
  target: PlaneGuardTarget | null | undefined,
  category: PlaneOperationCategory | unknown
): PlaneGuardDecision {
  const validated = validateTarget(target);
  if (!validated.ok) {
    return validated.decision;
  }

  if (typeof category !== 'string' || !VALID_OPERATION_CATEGORIES.has(category)) {
    return Object.freeze({
      allowed: false,
      planeId: validated.planeId,
      lifecycle: validated.lifecycle,
      errorCode: 'UNKNOWN_CATEGORY',
      reason: `Plane Guard rejected operation: unknown category (${String(category)}).`
    });
  }

  const validCategory = category as PlaneOperationCategory;

  if (validated.planeId === 'PLANE_2' && validated.lifecycle === 'FIXED' && validCategory !== 'READ_ONLY') {
    return Object.freeze({
      allowed: false,
      planeId: validated.planeId,
      lifecycle: validated.lifecycle,
      category: validCategory,
      errorCode: 'PLANE_FIXED_READ_ONLY',
      reason: `Plane 2 is FIXED and protected against ${validCategory} operations.`
    });
  }

  return Object.freeze({
    allowed: true,
    planeId: validated.planeId,
    lifecycle: validated.lifecycle,
    category: validCategory
  });
}

/**
 * Central authorization check for a plane target and semantic command type.
 */
export function authorizePlaneCommand(
  target: PlaneGuardTarget | null | undefined,
  commandType: unknown
): PlaneGuardDecision {
  const validated = validateTarget(target);
  if (!validated.ok) {
    return validated.decision;
  }

  const category = getCommandOperationCategory(commandType);
  if (!category) {
    return Object.freeze({
      allowed: false,
      planeId: validated.planeId,
      lifecycle: validated.lifecycle,
      errorCode: 'UNKNOWN_COMMAND',
      reason: `Plane Guard rejected operation: unknown command type (${String(commandType)}).`
    });
  }

  return authorizePlaneOperation(validated, category);
}

/**
 * Pure helper selecting the RULER semantic command for a given plane target.
 * - FIXED Plane 2 -> QUERY_DISTANCE (strictly read-only, zero auxiliary mutation)
 * - BUILDING (PLANE_1 or PLANE_2) -> MEASURE_DISTANCE (persists measurement)
 */
export function resolveRulerCommandType(
  target: PlaneGuardTarget
): 'QUERY_DISTANCE' | 'MEASURE_DISTANCE' {
  return target.planeId === 'PLANE_2' && target.lifecycle === 'FIXED'
    ? 'QUERY_DISTANCE'
    : 'MEASURE_DISTANCE';
}
