/**
 * M1 Batch A — Kernel Transaction Tests (validatedCommit & validatedReplace)
 * Pure in-memory tests: zero filesystem writes, zero UI/agent dependencies.
 */

import assert from 'node:assert';
import { UniversalGeometryState } from '../src/kernel/state/geometryState';
import { validatedCommit, validatedReplace } from '../src/kernel/state/validatedCommit';
import {
  CartesianInput,
  CartesianMutationDraft,
  CyclicInput,
  CyclicMutationDraft
} from '../src/types/geometry';

function snapshotState(state: UniversalGeometryState): string {
  return JSON.stringify({
    vertexCount: state.vertexCount,
    domainProfile: state.domainProfile,
    canonicalInputs: state.canonicalInputs,
    stateVersion: state.stateVersion,
    provenance: state.provenance,
    constructionLineage: state.constructionLineage
  });
}

function makeCyclicSquare(): UniversalGeometryState {
  return UniversalGeometryState.createCyclic(
    { id: 'O', x: 0, y: 0 },
    160,
    [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4],
    'TEST_SQUARE',
    ['INIT']
  );
}

function makeCartesianSquare(): UniversalGeometryState {
  return UniversalGeometryState.createCartesian(
    [
      { id: 'A', x: -100, y: -100 },
      { id: 'B', x: 100, y: -100 },
      { id: 'C', x: 100, y: 100 },
      { id: 'D', x: -100, y: 100 }
    ],
    'TEST_CART_SQUARE',
    ['INIT']
  );
}

console.log('Running M1 Batch A validatedCommit Tests...');

// 1. Valid CYCLIC mutation + no shared mutable references with draft or previous state
{
  const prev = makeCyclicSquare();
  const prevSnap = snapshotState(prev);
  let capturedDraft: CyclicMutationDraft | undefined;

  const res = validatedCommit(prev, (draft) => {
    const cd = draft as CyclicMutationDraft;
    capturedDraft = cd;
    cd.canonicalInputs.angles[0] = (50 * Math.PI) / 180;
    cd.canonicalInputs.referenceCircle.center = { id: 'O', x: 10, y: 20 };
    cd.constructionLineage.push('STEP_1');
  }, 'SHIFT_A_50');

  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.mode, 'COMMIT');
  assert.notStrictEqual(res.state, prev);
  assert.strictEqual(res.state.stateVersion, prev.stateVersion + 1);
  assert.strictEqual(res.state.provenance, 'SHIFT_A_50');
  assert.strictEqual(res.evidence.status, 'VALIDATED');
  assert.strictEqual(res.evidence.validator, 'TopologyGuard');
  assert.strictEqual(res.evidence.topologyStatus, 'VALID');
  assert.strictEqual(res.evidence.checkedStateVersion, res.state.stateVersion);
  assert.strictEqual(res.evidence.dryRun, false);
  assert.strictEqual(snapshotState(prev), prevSnap, 'Previous state must remain identical');

  // Verify draft has zero shared mutable references with prev or committed state
  if (!capturedDraft) throw new Error('capturedDraft was not assigned');
  const d: CyclicMutationDraft = capturedDraft;
  const prevInputs = prev.canonicalInputs as CyclicInput;
  const nextInputs = res.state.canonicalInputs as CyclicInput;

  assert.notStrictEqual(d.canonicalInputs.angles, prevInputs.angles);
  assert.notStrictEqual(d.canonicalInputs.angles, nextInputs.angles);
  assert.notStrictEqual(d.canonicalInputs.referenceCircle, prevInputs.referenceCircle);
  assert.notStrictEqual(d.canonicalInputs.referenceCircle, nextInputs.referenceCircle);
  assert.notStrictEqual(d.canonicalInputs.referenceCircle.center, prevInputs.referenceCircle.center);
  assert.notStrictEqual(d.canonicalInputs.referenceCircle.center, nextInputs.referenceCircle.center);
  assert.notStrictEqual(d.constructionLineage, prev.constructionLineage);
  assert.notStrictEqual(d.constructionLineage, res.state.constructionLineage);

  // Mutating the retained draft reference after commit must NOT affect prev or committed state
  const nextSnap = snapshotState(res.state);
  d.canonicalInputs.angles[0] = 999;
  d.canonicalInputs.referenceCircle.radius = 999;
  d.constructionLineage.push('POISONED');
  assert.strictEqual(snapshotState(prev), prevSnap);
  assert.strictEqual(snapshotState(res.state), nextSnap);

  console.log('✓ 1. Valid CYCLIC mutation & strict draft/state reference isolation verified.');
}

// 2. Valid CARTESIAN mutation + draft vertex isolation
{
  const prev = makeCartesianSquare();
  const prevSnap = snapshotState(prev);
  let capturedDraft: CartesianMutationDraft | undefined;

  const res = validatedCommit(prev, (draft) => {
    const cd = draft as CartesianMutationDraft;
    capturedDraft = cd;
    cd.canonicalInputs.vertices[0] = { id: 'A', x: -120, y: -110 };
  }, 'MOVE_A');

  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.stateVersion, prev.stateVersion + 1);
  assert.strictEqual(res.evidence.status, 'VALIDATED');
  assert.strictEqual(snapshotState(prev), prevSnap);

  if (!capturedDraft) throw new Error('capturedDraft was not assigned');
  const d: CartesianMutationDraft = capturedDraft;
  const prevInputs = prev.canonicalInputs as CartesianInput;
  const nextInputs = res.state.canonicalInputs as CartesianInput;
  assert.notStrictEqual(d.canonicalInputs.vertices, prevInputs.vertices);
  assert.notStrictEqual(d.canonicalInputs.vertices, nextInputs.vertices);
  assert.notStrictEqual(d.canonicalInputs.vertices[1], prevInputs.vertices[1]);
  assert.notStrictEqual(d.canonicalInputs.vertices[1], nextInputs.vertices[1]);

  console.log('✓ 2. Valid CARTESIAN mutation & vertex isolation verified.');
}

// 3. Invalid topology rejections (DUPLICATE_VERTEX, ORDER_INVALID, SELF_INTERSECTION, DEGENERATE)
{
  const cyclic = makeCyclicSquare();
  const cyclicSnap = snapshotState(cyclic);

  // Duplicate vertex: A = B = 135°
  const dupRes = validatedCommit(cyclic, (draft) => {
    (draft as CyclicMutationDraft).canonicalInputs.angles[0] = (135 * Math.PI) / 180;
  }, 'DUP_A_B');
  assert.strictEqual(dupRes.ok, false);
  assert.strictEqual(dupRes.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(dupRes.topologyReport?.status, 'DUPLICATE_VERTEX');
  assert.strictEqual(dupRes.evidence.status, 'REJECTED');
  assert.strictEqual(dupRes.state, cyclic);
  assert.strictEqual(dupRes.state.stateVersion, cyclic.stateVersion);
  assert.strictEqual(snapshotState(cyclic), cyclicSnap);
  assert.ok(dupRes.message?.includes('DUPLICATE_VERTEX'));

  // Order invalid: A = 180° (crosses B = 135°)
  const ordRes = validatedCommit(cyclic, (draft) => {
    (draft as CyclicMutationDraft).canonicalInputs.angles[0] = Math.PI;
  }, 'ORDER_BREAK');
  assert.strictEqual(ordRes.ok, false);
  assert.strictEqual(ordRes.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(ordRes.topologyReport?.status, 'ORDER_INVALID');
  assert.strictEqual(ordRes.evidence.status, 'REJECTED');
  assert.strictEqual(ordRes.state, cyclic);
  assert.strictEqual(snapshotState(cyclic), cyclicSnap);

  const cart = makeCartesianSquare();
  const cartSnap = snapshotState(cart);

  // Self-intersection (bowtie)
  const bowRes = validatedCommit(cart, (draft) => {
    const cd = draft as CartesianMutationDraft;
    cd.canonicalInputs.vertices[2] = { id: 'C', x: 100, y: -100 };
    cd.canonicalInputs.vertices[1] = { id: 'B', x: 100, y: 100 };
  }, 'BOWTIE');
  assert.strictEqual(bowRes.ok, false);
  assert.strictEqual(bowRes.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(bowRes.topologyReport?.status, 'SELF_INTERSECTION');
  assert.strictEqual(bowRes.evidence.status, 'REJECTED');
  assert.strictEqual(bowRes.state, cart);
  assert.strictEqual(snapshotState(cart), cartSnap);

  // Degenerate (collinear triangle — no non-adjacent edges to trigger SELF_INTERSECTION first)
  const tri = UniversalGeometryState.createCartesian([
    { id: 'A', x: 0, y: 0 },
    { id: 'B', x: 10, y: 0 },
    { id: 'C', x: 20, y: 5 }
  ]);
  const triSnap = snapshotState(tri);
  const degRes = validatedCommit(tri, (draft) => {
    const cd = draft as CartesianMutationDraft;
    cd.canonicalInputs.vertices = [
      { id: 'A', x: 0, y: 0 },
      { id: 'B', x: 10, y: 0 },
      { id: 'C', x: 20, y: 0 }
    ];
  }, 'COLLINEAR');
  assert.strictEqual(degRes.ok, false);
  assert.strictEqual(degRes.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(degRes.topologyReport?.status, 'DEGENERATE');
  assert.strictEqual(degRes.evidence.status, 'REJECTED');
  assert.strictEqual(degRes.state, tri);
  assert.strictEqual(snapshotState(tri), triSnap);

  console.log('✓ 3. All invalid topology cases atomically rejected.');
}

// 4. mutatorFn exception after partial draft mutation leaves original state untouched
{
  const prev = makeCyclicSquare();
  const prevSnap = snapshotState(prev);

  const res = validatedCommit(prev, (draft) => {
    const cd = draft as CyclicMutationDraft;
    cd.canonicalInputs.angles[0] = 0.1;
    cd.canonicalInputs.referenceCircle.radius = 500;
    cd.constructionLineage.push('PARTIAL');
    throw new Error('BOOM_MID_MUTATION');
  }, 'THROWING_MUTATOR');

  assert.strictEqual(res.ok, false);
  assert.strictEqual(res.rejectionCode, 'MUTATION_THROW');
  assert.strictEqual(res.evidence.status, 'NOT_EVALUATED');
  assert.strictEqual(res.state, prev);
  assert.strictEqual(res.state.stateVersion, prev.stateVersion);
  assert.strictEqual(snapshotState(prev), prevSnap);
  assert.ok(res.message?.includes('BOOM_MID_MUTATION'));

  console.log('✓ 4. mutatorFn throw after partial mutation leaves original state untouched.');
}

// 5. Structural validation failures (vertexCount < 3, radius <= 0, NaN angle, length mismatch)
{
  const prev = makeCyclicSquare();
  const prevSnap = snapshotState(prev);

  const cases: Array<{ name: string; fn: (d: CyclicMutationDraft) => void }> = [
    { name: 'vertexCount<3', fn: (d) => { d.vertexCount = 2; } },
    { name: 'radius<=0', fn: (d) => { d.canonicalInputs.referenceCircle.radius = -10; } },
    { name: 'NaN angle', fn: (d) => { d.canonicalInputs.angles[1] = Number.NaN; } },
    { name: 'angles length mismatch', fn: (d) => { d.canonicalInputs.angles.pop(); } }
  ];

  for (const tc of cases) {
    const res = validatedCommit(prev, (draft) => tc.fn(draft as CyclicMutationDraft), `STRUCT_${tc.name}`);
    assert.strictEqual(res.ok, false, `${tc.name} must fail`);
    assert.strictEqual(res.rejectionCode, 'STRUCTURAL_INVALID', `${tc.name} must be STRUCTURAL_INVALID`);
    assert.strictEqual(res.evidence.status, 'NOT_EVALUATED');
    assert.strictEqual(res.state, prev);
    assert.strictEqual(res.state.stateVersion, prev.stateVersion);
    assert.strictEqual(snapshotState(prev), prevSnap);
  }

  console.log('✓ 5. All structural failures rejected with STRUCTURAL_INVALID.');
}

// 6. DRY_RUN mode (valid & invalid) never advances state or mutates source
{
  const prev = makeCyclicSquare();
  const prevSnap = snapshotState(prev);

  const validDry = validatedCommit(prev, (draft) => {
    (draft as CyclicMutationDraft).canonicalInputs.angles[0] = (55 * Math.PI) / 180;
  }, 'DRY_VALID', { mode: 'DRY_RUN' });

  assert.strictEqual(validDry.ok, true);
  assert.strictEqual(validDry.mode, 'DRY_RUN');
  assert.strictEqual(validDry.state, prev, 'DRY_RUN must return original state reference');
  assert.strictEqual(validDry.state.stateVersion, prev.stateVersion);
  assert.strictEqual(validDry.evidence.status, 'VALIDATED');
  assert.strictEqual(validDry.evidence.dryRun, true);
  assert.strictEqual(validDry.topologyReport?.status, 'VALID');
  assert.strictEqual(snapshotState(prev), prevSnap);

  const invalidDry = validatedCommit(prev, (draft) => {
    (draft as CyclicMutationDraft).canonicalInputs.angles[0] = (135 * Math.PI) / 180;
  }, 'DRY_INVALID', { mode: 'DRY_RUN' });

  assert.strictEqual(invalidDry.ok, false);
  assert.strictEqual(invalidDry.mode, 'DRY_RUN');
  assert.strictEqual(invalidDry.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(invalidDry.evidence.status, 'REJECTED');
  assert.strictEqual(invalidDry.evidence.dryRun, true);
  assert.strictEqual(invalidDry.state, prev);
  assert.strictEqual(snapshotState(prev), prevSnap);

  console.log('✓ 6. DRY_RUN valid & invalid verified without advancing state.');
}

// 7. STALE_STATE check runs BEFORE mutatorFn
{
  const prev = makeCyclicSquare();
  const prevSnap = snapshotState(prev);
  let mutatorCalled = 0;

  const res = validatedCommit(prev, () => {
    mutatorCalled += 1;
  }, 'STALE_ATTEMPT', { expectedStateVersion: prev.stateVersion + 5 });

  assert.strictEqual(res.ok, false);
  assert.strictEqual(res.rejectionCode, 'STALE_STATE');
  assert.strictEqual(res.evidence.status, 'NOT_EVALUATED');
  assert.strictEqual(mutatorCalled, 0, 'mutatorFn MUST NOT run when stateVersion is stale');
  assert.strictEqual(res.state, prev);
  assert.strictEqual(snapshotState(prev), prevSnap);

  console.log('✓ 7. STALE_STATE rejected before mutatorFn execution.');
}

// 8. DOMAIN_MISMATCH & NO_STATE & validatedReplace
{
  const cyclic = makeCyclicSquare();
  const cart = makeCartesianSquare();
  const bowtie = UniversalGeometryState.createCartesian([
    { id: 'A', x: 0, y: 0 },
    { id: 'B', x: 100, y: 100 },
    { id: 'C', x: 100, y: 0 },
    { id: 'D', x: 0, y: 100 }
  ]);

  let mutatorCalled = 0;
  const mismatchCommit = validatedCommit(cyclic, () => { mutatorCalled++; }, 'MISMATCH', { expectedProfile: 'CARTESIAN' });
  assert.strictEqual(mismatchCommit.ok, false);
  assert.strictEqual(mismatchCommit.rejectionCode, 'DOMAIN_MISMATCH');
  assert.strictEqual(mutatorCalled, 0);

  const noStateCommit = validatedCommit(null, () => { mutatorCalled++; }, 'NO_STATE');
  assert.strictEqual(noStateCommit.ok, false);
  assert.strictEqual(noStateCommit.rejectionCode, 'NO_STATE');
  assert.strictEqual(mutatorCalled, 0);

  // validatedReplace valid
  const repOk = validatedReplace(cyclic, cart);
  assert.strictEqual(repOk.ok, true);
  assert.strictEqual(repOk.state, cart);
  assert.strictEqual(repOk.evidence.status, 'VALIDATED');

  // validatedReplace invalid topology
  const repBad = validatedReplace(cyclic, bowtie);
  assert.strictEqual(repBad.ok, false);
  assert.strictEqual(repBad.rejectionCode, 'TOPOLOGY_INVALID');
  assert.strictEqual(repBad.topologyReport?.status, 'SELF_INTERSECTION');
  assert.strictEqual(repBad.evidence.status, 'REJECTED');
  assert.strictEqual(repBad.state, cyclic);

  // validatedReplace stale version
  const repStale = validatedReplace(cyclic, cart, { expectedStateVersion: 99 });
  assert.strictEqual(repStale.ok, false);
  assert.strictEqual(repStale.rejectionCode, 'STALE_STATE');
  assert.strictEqual(repStale.state, cyclic);

  // validatedReplace domain mismatch
  const repMismatch = validatedReplace(cyclic, cart, { expectedProfile: 'CYCLIC' });
  assert.strictEqual(repMismatch.ok, false);
  assert.strictEqual(repMismatch.rejectionCode, 'DOMAIN_MISMATCH');
  assert.strictEqual(repMismatch.state, cyclic);

  // validatedReplace missing candidate
  const repMissing = validatedReplace(cyclic, null);
  assert.strictEqual(repMissing.ok, false);
  assert.strictEqual(repMissing.rejectionCode, 'NO_STATE');
  assert.strictEqual(repMissing.state, cyclic);

  // validatedReplace DRY_RUN
  const repDry = validatedReplace(cyclic, cart, { mode: 'DRY_RUN' });
  assert.strictEqual(repDry.ok, true);
  assert.strictEqual(repDry.state, cyclic);
  assert.strictEqual(repDry.evidence.dryRun, true);
  assert.strictEqual(repDry.evidence.status, 'VALIDATED');

  console.log('✓ 8. DOMAIN_MISMATCH, NO_STATE, and validatedReplace verified.');
}

console.log('ALL M1 BATCH A TESTS PASSED (8/8).');
