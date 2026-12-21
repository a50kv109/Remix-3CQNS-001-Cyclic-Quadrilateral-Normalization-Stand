# CQNS-001 — Этап 1.2: Agent Observation Implementation Report

**Статус:** `AGENT_OBSERVATION_IMPLEMENTATION_COMPLETE`  
**Основание:** `AGENT_OBSERVATION_CONTRACT_DESIGN.md` (Revision 2, `AGENT_OBSERVATION_DESIGN_V2_READY`) + разрешение `LIMITED TEST-ONLY SCOPE EXTENSION` для `remix2/tests/sequentialIntersection.test.ts`.  
**Ограничение среды:** `.git` в контейнере отсутствует (`git diff` и проверка коммитов недоступны).  
**Запреты соблюдены:** Batch A (`geometryState.ts`, `validatedCommit.ts`), `geometryCore.ts`, `topologyGuard.ts`, `planeGuard.ts`, `pgsGateway.ts`, UI-компоненты, корневые `.pgs.json`, Verification Contracts (Этап 2), MCP/API (Этап 4), Batch B2/C, 4 orphaned-теста и FS-тесты не изменялись. Commit/push не выполнялись.

---

## 1. Точный список изменённых файлов

### Production-файлы (ровно 7/7 из утверждённого списка)
1. `remix2/src/research/agentInterface.ts`
   - Добавлены `CommandMeasurementObservation`, `extractCommandObservation()` и аддитивные поля `createdEntityIds?`, `affectedEntityIds?`, `commandObservation?`, `entityMeasurement?`, `checkpointInfo?` в `AgentExecutionResult` (`dispatchResult.snapshot` не дублируется).
   - Добавлены `StructuralVerificationStatus` (`'VALID' | 'DEGENERATE' | 'INVALID' | 'NOT_VERIFIED'`), `mapStructuralStatusToVerificationStatus()` (исчерпывающий `switch` по всем 7 `StructuralStatus`) и полный `topologyReport?: TopologyReport` в `PlaneObservation` (`try/catch` вокруг `TopologyGuard.validate()` → `'NOT_VERIFIED'` без фабрикации отчёта).
   - В `buildExecutionContext()` и `normalizeCyclicVertexAliases()` стандартизованы `CYCLIC` ID (`A..D`, хорды `chord_AB..chord_DA`) и legacy-алиасы `P0→A..P3→D` строго для `CYCLIC` с проверкой коллизий по `auxState.points` и без мутации входной команды; для `CARTESIAN` сохраняются исходные `v.id`.
   - Удалены фиктивные `centerPt = { id: 'O', x: 0, y: 0 }` и `radiusVal = 160`: `circumcircle` передаётся только при наличии валидного реального `referenceCircle` в `CYCLIC`, иначе опускается (`undefined`).
2. `remix2/src/types/snapshot.ts`
   - Добавлены `CircleMetricsStatus = 'APPLICABLE' | 'NOT_APPLICABLE'` и `SnapshotArea` с optional `referenceValue?`, `gapValue?`, `fillRatio?`, `gapRatio?`.
3. `remix2/src/research/index.ts`
   - В `createGeometryStateSnapshot()`: для `CARTESIAN` убран фиктивный `referenceCircle.radius = 160.0`, убран `let radius = 160`, сохраняются исходные `v.id`/`label`, выставляется `circleMetricsStatus: 'NOT_APPLICABLE'`. Для `CYCLIC` используется реальный `referenceCircle.radius` (явная ошибка при отсутствии/невалидности) и `circleMetricsStatus: 'APPLICABLE'`.
   - В `buildExecutionContext()` (`runParametricExploration`, `CYCLIC` only): убран `?? 160` — явная ошибка при отсутствии валидного `referenceCircle`.
   - В `mapSnapshotsToResearchRows()`: добавлена проверка `circleMetricsStatus === 'APPLICABLE'` и конечности всех 4 круговых метрик.
4. `remix2/src/research/snapshotDiff.ts`
   - Добавлена проверка `!== undefined` для обоих операндов при вычислении `sGapDelta`, `referenceValueDelta`, `fillRatioDelta`, `gapRatioDelta`.
5. `remix2/src/research/structuralPassport.ts`
   - Удалены fallback `center = { id: 'O', x: 0, y: 0 }` и `radius = 160`.
   - Добавлены `referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE'`, optional `centerPositionRelative?` и optional `isDiameter?`. Реальная `length` сторон и диагоналей сохраняется в обоих профилях.
6. `remix2/src/ui/state/commandDispatcher.ts`
   - `CommandExecutionContext.circumcircle` сделан optional (`circumcircle?: ...`).
   - В `validateExecutionContextShape()`: при `!== undefined` объект проверяется строго (как и прежде); при `undefined` отклоняется только для `CYCLIC`.
   - Защищены `resolvePoint()`, `resolvePointLabel()` и `GET_ENTITY_MEASUREMENT` для `ctx.circumcircle === undefined`.
   - Добавлены контролируемые отказы (`INVALID_GEOMETRY`) без мутации состояния для `CONSTRUCT_POINT(pointType: 'on_circle')` и `CONSTRUCT_TANGENT` при отсутствии `ctx.circumcircle`.
   - В `RESTORE_CHECKPOINT`: до вызова `commitMutation()` проверяется валидность `referenceCircle` (для `CYCLIC` и для любого снимка с точками `on_circle`); удалены подстановка `pointsMap.set('O', { x: 0, y: 0 })` и `?? 160`.
   - **По требованию E оставлены без изменений** жёсткие `radius: 160` в `CYCLIC`-командах `SET_CANONICAL_VERTEX_ANGLE` и `SHIFT_CANONICAL_VERTEX_ANGLE` (текущие строки `1410` и `1512`).
7. `remix2/src/ui/state/auxiliaryEngine.ts`
   - Параметр `circumcircle` в `recomputeAuxiliaryGeometry()` сделан optional; ветка `pt.type === 'on_circle'` выполняется только при наличии `circumcircle`.

### Тестовые файлы (7 из Revision 2 + 1 по `LIMITED TEST-ONLY SCOPE EXTENSION`)
1. `remix2/tests/agentInterface.test.ts` (добавлены Tests N, O, P, Q; поправлен fixture `collinearGeo` на 3 коллинеарные точки, т.к. 4 коллинеарные точки классифицируются существующим `TopologyGuard` как `SELF_INTERSECTION`).
2. `remix2/tests/planeGuardAndQueryDistance.test.ts` (проверка legacy `P0/P2` + канонических `A/C`, `circumcircle: undefined` для `CYCLIC` vs `CARTESIAN`).
3. `remix2/tests/structuralPassport.test.ts` (проверки `referenceCircleStatus` в Tests A–E + Test J на `CARTESIAN` без `R=160` с диагональю длиной ровно `320`).
4. `remix2/tests/agentObservationUtilities.test.ts` (сужение типов в Test I + Test M на `CARTESIAN` snapshot, сохранение `v.id`, и diff `CARTESIAN↔CARTESIAN` / `CYCLIC↔CARTESIAN` без `NaN`).
5. `remix2/tests/areaMeasurementRegression.test.ts` (проверки `circleMetricsStatus === 'APPLICABLE'` и сужение optional типов).
6. `remix2/tests/checkpointBufferRegression.test.ts` (сужение `fillRatio` в Test H + Test I на атомарный `RESTORE_CHECKPOINT` для `CARTESIAN`).
7. `remix2/tests/geometryResearchRowMapperRegression.test.ts` (`circleMetricsStatus: 'APPLICABLE'` в mock + Test O на отказ при `NOT_APPLICABLE`).
8. `remix2/tests/sequentialIntersection.test.ts` *(разрешённое расширение: добавлены 2 явные проверки `assert.ok(ctx.circumcircle, 'CYCLIC test context must provide a real circumcircle')` после `harness.getCtx()` в `TEST A & B` и `TEST C`, устранившие TS2345 на строках 96, 133, 168, 207 без `!`, `as any` и без фиктивной окружности).*

---

## 2. Результаты проверок и тестов

| Проверка | Команда / инструмент | Результат |
| --- | --- | --- |
| **Сборка AI Studio** | `compile_applet` | **PASS** (`Build succeeded - the applet is compiled`) |
| **Сборка Remix 2** | `npm run build:r2` | **PASS** (`✓ 1698 modules transformed.`, `dist/remix2/assets/index-BkDdtvyo.js 739.83 kB │ gzip: 198.49 kB`, `✓ built in 673ms`; предсуществующие предупреждения Vite по `__dirname` и chunk > 500 kB) |
| **TypeScript (`tsc --noEmit`)** | `lint_applet` | **PASS** (`Linting completed successfully`, `$ tsc -p remix2/tsconfig.json --noEmit`, 0 ошибок) |
| **Безопасные in-memory тесты** | `npx tsx ...` (27 файлов) | **PASS=27, FAIL=0, SKIPPED=0 (внутри безопасного набора)** (`foundation`, `geometryState`, `domainProfiles`, `topologyGuard`, `validatedCommit`, `planeGuardAndQueryDistance`, `arcChordNormalizer`, `uiShell`, `toolsAndAuxiliary`, `commandDispatcher`, `normalizationStep1`, `machineAngleControlRegression`, `geometryStateSnapshotRegression`, `areaMeasurementRegression`, `geometryResearchRowMapperRegression`, `geometryResearchTableRegression`, `checkpointBufferRegression`, `agentObservationUtilities`, `researchPlaneControls`, `agentInterface`, `structuralPassport`, `researchGuide`, `runtimeCrashFix`, `segmentCommitRegression`, `tangentAndPlaneClone`, `sequentialIntersection`, `pgsGateway`) |
| **FS-тесты (2 файла)** | `pgsPassportIntegration.test.ts`, `e2ePgsExperiment.test.ts` | **NOT VERIFIED / SKIPPED** (не запускались согласно ограничениям) |
| **Orphaned-тесты (4 файла)** | `agentParametricControl`, `notebookLmReplay`, `parametricExplorationRegression`, `twoPlaneScenario` | **NOT VERIFIED / SKIPPED** (не подключались и не изменялись) |

*(Ранее в первом прогоне `agentInterface.test.ts` падал на Test O из-за 4-точечной коллинеарной фикстуры; исправлено на 3 точки и подтверждено полным финальным прогоном 27/27 PASS.)*

---

## 3. Раздельные результаты `CYCLIC` и `CARTESIAN`

### `CYCLIC` — `VERIFIED BY TEST`
- Канонические ID вершин: `A, B, C, D` (подтверждено в `snapshot.points`, `QUERY_DISTANCE`, `CONSTRUCT_DIAGONAL`, `structuralPassport`).
- Обратная совместимость входных команд: `P0→A, P1→B, P2→C, P3→D` подтверждена для `QUERY_DISTANCE`, `CONSTRUCT_DIAGONAL`, `SET_CANONICAL_VERTEX_ANGLE`; входной объект команды не мутируется; коллизия с aux-точкой `'P0'` не переписывается.
- `parameters.referenceCircle` реален, `area.circleMetricsStatus === 'APPLICABLE'`, все круговые метрики вычисляются как прежде.
- `StructuralPassport`: `referenceCircleStatus === 'APPLICABLE'`, `centerPositionRelative` и `isDiameter` совпадают с эталоном (Tests A–I).
- `CommandExecutionContext.circumcircle: undefined` для `CYCLIC` по-прежнему отклоняется (`ERROR`).
- `PlaneObservation`: `verificationStatus: 'VALID'`, полный `topologyReport` с `normalizedAngles`, `arcGaps`, `issues: []`.

### `CARTESIAN` — `VERIFIED BY TEST`
- Исходные ID вершин (`V1..V4` и буквальные `P0..P3`) сохраняются без преобразований в `snapshot.points`, `agentInterface`, `StructuralPassport` и командах (`QUERY_DISTANCE('A','C')` на `P0..P3` отклоняется).
- `parameters.referenceCircle === undefined`; `area.circleMetricsStatus === 'NOT_APPLICABLE'`; ключи `referenceValue`, `gapValue`, `fillRatio`, `gapRatio` отсутствуют (`in area === false`).
- `diffGeometrySnapshots`: `sQuadDelta` корректен; круговые дельты `undefined` (без `NaN`) и для `CARTESIAN↔CARTESIAN`, и для `CYCLIC↔CARTESIAN`.
- `mapSnapshotsToResearchRows`: детерминированный отказ для `NOT_APPLICABLE`.
- `StructuralPassport`: `referenceCircleStatus === 'NOT_APPLICABLE'`, `centerPositionRelative` и `isDiameter` отсутствуют даже при диагонали длиной ровно `320` (`= 2 * 160`); реальная `length` сохранена.
- Выполнение команд без `circumcircle`: `QUERY_DISTANCE`, `CONSTRUCT_SEGMENT` и `RESTORE_CHECKPOINT` (без `on_circle`) выполняются успешно; `CONSTRUCT_POINT(on_circle)`, `CONSTRUCT_TANGENT`, `QUERY_DISTANCE('O', ...)` и `RESTORE_CHECKPOINT` (с `on_circle`) возвращают контролируемый отказ.
- `PlaneObservation`: `SELF_INTERSECTION` → `verificationStatus: 'INVALID'` + полный `topologyReport` с `issues[]`; 3-точечный коллинеарный треугольник → `DEGENERATE` + `orientation: 'COLLINEAR'`; исключение `TopologyGuard.validate()` → `'NOT_VERIFIED'` без `topologyReport`.

---

## 4. Проверка отсутствия частичных изменений при отказах (`VERIFIED BY TEST`)

- Отказы до dispatcher (`INVALID_PLANE`, `INVALID_COMMAND`, `UNKNOWN_COMMAND`, `PLANE_FIXED_READ_ONLY`, `CONCURRENCY_STATE_MISMATCH`): `session` остаётся по ссылке тем же, `createdEntityIds: []`, `affectedEntityIds: []`, поля `commandObservation` / `entityMeasurement` / `checkpointInfo` отсутствуют.
- Отказы `CARTESIAN` без `circumcircle` (`CONSTRUCT_POINT(on_circle)`, `CONSTRUCT_TANGENT`, `QUERY_DISTANCE('O', ...)`): `updatedSession === cartSession` (ссылка и состояние не изменены).
- Атомарный `RESTORE_CHECKPOINT` (`checkpointBufferRegression.test.ts` Test I): при попытке восстановить `CARTESIAN`-слот с точкой `on_circle` без `referenceCircle` отказ (`INVALID_GEOMETRY`) возвращается **до** `commitMutation()`; `updatedGeometryState === mutatedCart`, `stateVersion` не инкрементируется, `updatedAuxiliaryState === mutatedAux`.

---

## 5. Разрешение lint-блокировки (`remix2/tests/sequentialIntersection.test.ts`)

- Проверено фактическое окружение теста: `createHarness()` инициализирует `createDefaultQuadrilateralState()` (`CYCLIC`) и в `getCtx()` всегда формирует `circumcircle: { center: pres.center, radius: pres.radius }` через `projectGeometryState()`.
- В `TEST A & B` (строка 80, закрывает вызовы `findSnapTarget` на исходных строках `96, 133, 168`) и `TEST C` (строка 197, закрывает строку `207`) добавлена явная runtime-проверка `assert.ok(ctx.circumcircle, 'CYCLIC test context must provide a real circumcircle')`.
- Фиктивные окружность/радиус, `!`, `as any` и `@ts-expect-error` не использовались; production-код и остальные тесты не изменялись.
- Повторные `lint_applet`, `compile_applet`, `npm run build:r2` и все 27/27 безопасных in-memory тестов завершились успешно.

---

## 6. Оставшиеся ограничения для последующего аудита

1. **Жёсткий `radius: 160` в `CYCLIC`-командах (`VERIFIED BY CODE`):** grep по `remix2/src/research` и `remix2/src/ui/state/commandDispatcher.ts` подтверждает, что единственные оставшиеся вхождения — `commandDispatcher.ts:1410` (`SET_CANONICAL_VERTEX_ANGLE`) и `commandDispatcher.ts:1512` (`SHIFT_CANONICAL_VERTEX_ANGLE`). Оставлены вне Этапа 1.2 согласно требованию E.
2. **Вне области Этапа 1.2:** `Batch B2` (`commitMutation` vs `validatedCommit`, singleton `CheckpointBuffer`), `Batch C` (прямые UI-мутации), `Verification Contracts` (Этап 2), `Experiment Loop` (Этап 3), внешний интерфейс `MCP/API` (Этап 4).
3. **Совместимость `notebookLmReplay.test.ts` (вне `test:r2`, `NOT VERIFIED`):** обращается к `passport.centerPositionRelative` и `c.isDiameter` — при прогоне под `tsc` может потребовать сужения по `referenceCircleStatus === 'APPLICABLE'`.
4. **Непроверенные FS-тесты и отсутствие `.git`:** `pgsPassportIntegration.test.ts` и `e2ePgsExperiment.test.ts` не запускались; полноценный `git diff` недоступен внутри контейнера.

---

**Итоговый статус:** `AGENT_OBSERVATION_IMPLEMENTATION_COMPLETE`
