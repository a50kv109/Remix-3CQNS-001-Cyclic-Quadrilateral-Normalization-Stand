/**
 * validatedCommit — Atomic Kernel Transaction Gateway for UniversalGeometryState
 * M1 Batch A: Single validated mutation & replacement boundary.
 *
 * Guarantees:
 * 1. Pre-mutation stale-version check (expectedStateVersion -> STALE_STATE before mutatorFn runs).
 * 2. Draft isolation delegated to UniversalGeometryState.commitMutation (deep clone + Object.freeze).
 * 3. Mandatory structural validation AND TopologyGuard.validate() before committing any state.
 * 4. Atomic rejection: on ANY error (NO_STATE, STALE_STATE, DOMAIN_MISMATCH, MUTATION_THROW,
 *    STRUCTURAL_INVALID, TOPOLOGY_INVALID), the original state is untouched and stateVersion does not advance.
 * 5. Honest Evidence semantics:
 *    - 'VALIDATED'     -> technical validation by the named validator passed (NOT a mathematical theorem proof).
 *    - 'REJECTED'      -> technical validation ran and failed.
 *    - 'NOT_EVALUATED' -> technical validation was not reached/executed.
 *
 * stateVersion policy (CQNS-001 M1):
 * - Increments stateVersion (+1): canonical geometry mutations committed via validatedCommit
 *   (e.g., vertex angles, circle center/radius, Cartesian vertex coordinates, checkpoint restore onto state)
 *   AND full replacements committed via validatedReplace (e.g., preset load, reset, PGS import,
 *   CYCLIC -> CARTESIAN profile transition), relative to currentState.stateVersion.
 * - Does NOT increment stateVersion: read-only queries (QUERY_DISTANCE, GET_*) and auxiliary-only
 *   changes (auxiliaryState.points/segments/lines/circles/measurements, UI selection).
 */

import { DomainProfile, MutationDraft } from '../../types/geometry';
import { UniversalGeometryState } from './geometryState';
import { TopologyGuard, TopologyGuardConfig, TopologyReport } from '../topology/topologyGuard';

export type CommitMode = 'COMMIT' | 'DRY_RUN';

export type CommitRejectionCode =
  | 'NO_STATE'
  | 'STALE_STATE'
  | 'DOMAIN_MISMATCH'
  | 'MUTATION_THROW'
  | 'STRUCTURAL_INVALID'
  | 'TOPOLOGY_INVALID';

export type CommitEvidenceStatus = 'VALIDATED' | 'REJECTED' | 'NOT_EVALUATED';

export interface CommitEvidence {
  /**
   * 'VALIDATED' strictly means internal TopologyGuard passed its configured structural/topological checks.
   * 'REJECTED' means TopologyGuard ran and detected a structural/topological violation.
   * 'NOT_EVALUATED' means TopologyGuard was not executed (or threw before producing a report).
   * This MUST NOT be interpreted as an independent mathematical oracle or formal theorem proof.
   */
  readonly status: CommitEvidenceStatus;
  readonly validator: 'TopologyGuard';
  readonly checkScope: 'INTERNAL_STRUCTURAL_AND_TOPOLOGY';
  readonly topologyStatus?: TopologyReport['status'];
  readonly checkedStateVersion: number;
  readonly dryRun: boolean;
}

export interface ValidatedCommitOptions {
  /** Rejects the transaction before running mutatorFn if currentState.stateVersion !== expectedStateVersion. */
  readonly expectedStateVersion?: number;
  /** Enforces that both current and resulting states match this domain profile. */
  readonly expectedProfile?: DomainProfile;
  /** Optional TopologyGuard configuration (e.g., explicit angleUnit or tolerance). */
  readonly guardConfig?: TopologyGuardConfig;
  /** 'COMMIT' returns the new frozen state on success; 'DRY_RUN' validates without advancing state. */
  readonly mode?: CommitMode;
}

export interface ValidatedCommitSuccess {
  readonly ok: true;
  readonly mode: CommitMode;
  /**
   * On mode === 'COMMIT': the newly committed frozen UniversalGeometryState.
   * On mode === 'DRY_RUN': the exact original currentState reference.
   */
  readonly state: UniversalGeometryState;
  readonly topologyReport: TopologyReport;
  readonly evidence: CommitEvidence;
  readonly message: string;
}

export interface ValidatedCommitFailure {
  readonly ok: false;
  readonly mode: CommitMode;
  /** The exact original currentState reference, or null if no currentState was provided. */
  readonly state: UniversalGeometryState | null;
  readonly topologyReport?: TopologyReport;
  readonly evidence: CommitEvidence;
  readonly rejectionCode: CommitRejectionCode;
  readonly message: string;
}

export type ValidatedCommitResult = ValidatedCommitSuccess | ValidatedCommitFailure;

function makeNotEvaluatedEvidence(
  checkedStateVersion: number,
  dryRun: boolean
): CommitEvidence {
  return Object.freeze({
    status: 'NOT_EVALUATED',
    validator: 'TopologyGuard',
    checkScope: 'INTERNAL_STRUCTURAL_AND_TOPOLOGY',
    checkedStateVersion,
    dryRun
  });
}

function makeTopologyEvidence(
  report: TopologyReport,
  dryRun: boolean
): CommitEvidence {
  return Object.freeze({
    status: report.status === 'VALID' ? 'VALIDATED' : 'REJECTED',
    validator: 'TopologyGuard',
    checkScope: 'INTERNAL_STRUCTURAL_AND_TOPOLOGY',
    topologyStatus: report.status,
    checkedStateVersion: report.stateVersion,
    dryRun
  });
}

/**
 * Classifies errors raised by UniversalGeometryState.commitMutation().
 * commitMutation wraps exceptions thrown inside mutatorFn with prefix "Mutation failed: ".
 */
function classifyCommitError(err: unknown): {
  code: 'MUTATION_THROW' | 'STRUCTURAL_INVALID';
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.startsWith('Mutation failed:')) {
    return {
      code: 'MUTATION_THROW',
      message: rawMessage
    };
  }
  return {
    code: 'STRUCTURAL_INVALID',
    message: rawMessage
  };
}

function evaluateCandidate(
  currentState: UniversalGeometryState,
  candidateState: UniversalGeometryState,
  mode: CommitMode,
  options: ValidatedCommitOptions
): ValidatedCommitResult {
  const dryRun = mode === 'DRY_RUN';

  if (options.expectedProfile && candidateState.domainProfile !== options.expectedProfile) {
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'DOMAIN_MISMATCH',
      message: `Domain profile mismatch: expected ${options.expectedProfile}, received ${candidateState.domainProfile}.`
    });
  }

  let report: TopologyReport;
  try {
    report = TopologyGuard.validate(candidateState, options.guardConfig);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'TOPOLOGY_INVALID',
      message: `TopologyGuard threw an exception: ${errMsg}`
    });
  }

  const evidence = makeTopologyEvidence(report, dryRun);

  if (report.status !== 'VALID') {
    const details = report.issues.length > 0 ? `: ${report.issues.join(' ')}` : '';
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      topologyReport: report,
      evidence,
      rejectionCode: 'TOPOLOGY_INVALID',
      message: `Rejected by TopologyGuard (${report.status})${details}`
    });
  }

  return Object.freeze({
    ok: true,
    mode,
    state: dryRun ? currentState : candidateState,
    topologyReport: report,
    evidence,
    message: dryRun
      ? `Dry-run validated by TopologyGuard (stateVersion remains ${currentState.stateVersion}).`
      : `Committed stateVersion ${candidateState.stateVersion} (validated by TopologyGuard).`
  });
}

/**
 * Performs an atomic, topology-validated mutation on UniversalGeometryState.
 * Pipeline: pre-checks (state, expectedStateVersion, expectedProfile)
 *           -> isolated draft mutation -> structural check -> TopologyGuard.validate
 *           -> commit (+ CommitEvidence) or atomic rejection (original state unchanged).
 */
export function validatedCommit(
  currentState: UniversalGeometryState | null | undefined,
  mutatorFn: (draft: MutationDraft) => void,
  nextProvenance: string,
  options: ValidatedCommitOptions = {}
): ValidatedCommitResult {
  const mode: CommitMode = options.mode ?? 'COMMIT';
  const dryRun = mode === 'DRY_RUN';

  if (!currentState) {
    return Object.freeze({
      ok: false,
      mode,
      state: null,
      evidence: makeNotEvaluatedEvidence(-1, dryRun),
      rejectionCode: 'NO_STATE',
      message: 'Cannot commit mutation: current UniversalGeometryState is missing.'
    });
  }

  if (
    options.expectedStateVersion !== undefined &&
    currentState.stateVersion !== options.expectedStateVersion
  ) {
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'STALE_STATE',
      message: `Stale state rejected before mutation: expected stateVersion ${options.expectedStateVersion}, found ${currentState.stateVersion}.`
    });
  }

  if (options.expectedProfile && currentState.domainProfile !== options.expectedProfile) {
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'DOMAIN_MISMATCH',
      message: `Domain profile mismatch before mutation: expected ${options.expectedProfile}, found ${currentState.domainProfile}.`
    });
  }

  let candidateState: UniversalGeometryState;
  try {
    candidateState = currentState.commitMutation(mutatorFn, nextProvenance);
  } catch (err) {
    const classified = classifyCommitError(err);
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: classified.code,
      message: classified.message
    });
  }

  return evaluateCandidate(currentState, candidateState, mode, options);
}

/**
 * Validates and commits a full state replacement (e.g., preset load, reset,
 * PGS import, or CYCLIC -> CARTESIAN profile transition).
 * Strictly preserves stateVersion monotonicity: on success, returns a new
 * immutable state with candidate's geometry/metadata and
 * stateVersion = currentState.stateVersion + 1.
 * On failure, returns the exact original currentState reference unchanged
 * and never mutates either currentState or candidateState.
 */
export function validatedReplace(
  currentState: UniversalGeometryState | null | undefined,
  candidateState: UniversalGeometryState | null | undefined,
  options: ValidatedCommitOptions = {}
): ValidatedCommitResult {
  const mode: CommitMode = options.mode ?? 'COMMIT';
  const dryRun = mode === 'DRY_RUN';

  if (!currentState || !candidateState) {
    const version = currentState ? currentState.stateVersion : -1;
    return Object.freeze({
      ok: false,
      mode,
      state: currentState ?? null,
      evidence: makeNotEvaluatedEvidence(version, dryRun),
      rejectionCode: 'NO_STATE',
      message: !currentState
        ? 'Cannot replace state: current UniversalGeometryState is missing.'
        : 'Cannot replace state: candidate UniversalGeometryState is missing.'
    });
  }

  if (
    options.expectedStateVersion !== undefined &&
    currentState.stateVersion !== options.expectedStateVersion
  ) {
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'STALE_STATE',
      message: `Stale state rejected before replace: expected stateVersion ${options.expectedStateVersion}, found ${currentState.stateVersion}.`
    });
  }

  if (options.expectedProfile && candidateState.domainProfile !== options.expectedProfile) {
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: 'DOMAIN_MISMATCH',
      message: `Domain profile mismatch: expected ${options.expectedProfile}, received ${candidateState.domainProfile}.`
    });
  }

  let versionedCandidate: UniversalGeometryState;
  try {
    versionedCandidate = currentState.commitReplacement(candidateState);
  } catch (err) {
    const classified = classifyCommitError(err);
    return Object.freeze({
      ok: false,
      mode,
      state: currentState,
      evidence: makeNotEvaluatedEvidence(currentState.stateVersion, dryRun),
      rejectionCode: classified.code,
      message: classified.message
    });
  }

  return evaluateCandidate(currentState, versionedCandidate, mode, options);
}
