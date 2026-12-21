# CQNS-001 — Этап 1.1: Agent Observation Contract — Design Specification (Revision 2)

**Статус:** `AGENT_OBSERVATION_DESIGN_V2_READY`  
**Режим:** `STRICT READ-ONLY DESIGN` (исходный код и тесты не изменялись; реализация Этапа 1.2, Этапы 2–4, Batch B2 и Batch C не начаты; commit/push не выполнялись).  
**Основание:** `AGENT_READINESS_AUDIT.md`, Revision 1 данного документа и утверждённые решения `Design Decisions — Revision 2`.  
**Ограничение среды:** `.git` в контейнере отсутствует.  
**Метки достоверности:** `VERIFIED BY CODE`, `VERIFIED BY TEST`, `DOCUMENTED ONLY`, `INFERRED`, `NOT VERIFIED`.

---

## 1. Принятые проектные решения (Revision 2)

| # | Решение | Статус | Ключевой инвариант |
| --- | --- | --- | --- |
| 1 | **Vertex IDs — Вариант A + legacy-алиасы** | Утверждено | `CYCLIC`: канонические ID `A, B, C, D` (входные `P0→A, P1→B, P2→C, P3→D` только в `CYCLIC` при отсутствии коллизии). `CARTESIAN`: исходные `v.id` без каких-либо преобразований. |
| 2 | **`verificationStatus` + полный `TopologyReport`** | Утверждено | `VALID \| DEGENERATE \| INVALID \| NOT_VERIFIED` — строго **структурный** статус (`TopologyGuard`), не смешивается с математическими доказательствами (Этап 2). Полный `TopologyReport` передаётся без потерь. |
| 3 | **`structuralPassport.ts` включён в Этап 1.2** | Подтверждено кодом (`lines 101–104`) | Реальный fallback `radius = 160` и `center = { id: 'O', x: 0, y: 0 }` подтверждён. Для `CARTESIAN` фиктивные круговые значения устраняются. |
| 4 | **Запрет фиктивного `radiusVal = 160` для `CARTESIAN`** | Доказана необходимость минимального optional `circumcircle` | Искусственная окружность не создаётся. Команды, реально требующие окружность (`on_circle`, `CONSTRUCT_TANGENT`, `RESTORE_CHECKPOINT` с `on_circle`), завершаются контролируемым отказом без переписывания `CommandDispatcher`. |

---

## 2. Неизменяемые границы (Invariants)

- `remix2/src/kernel/dag/geometryCore.ts` — формулы **не изменяются**.
- `remix2/src/kernel/topology/topologyGuard.ts` — алгоритмы и типы `StructuralStatus` / `TopologyReport` **не изменяются**.
- `remix2/src/kernel/state/geometryState.ts` и `validatedCommit.ts` (Batch A) — **не изменяются**.
- `remix2/src/research/planeGuard.ts` (Batch B1) — **не изменяется**.
- `remix2/src/kernel/pgs/pgsGateway.ts` и корневые `.pgs.json` — **не изменяются** (полная байтовая совместимость PGS-2D).
- Предметная область CQNS-001 не расширяется; математические Verification Contracts (Этап 2), Experiment Loop (Этап 3) и внешний интерфейс (Этап 4) не затрагиваются.
- Все отсутствующие геометрические величины представляются как отсутствие (`undefined`) или явный признак неприменимости (`'NOT_APPLICABLE'`), **никогда** как фиктивные числа (`160`, `0`, `null`).

---

## 3. Окончательные контракты данных

### 3.1 `AgentExecutionResult` (`remix2/src/research/agentInterface.ts`)

Текущее поле `observation?: PlaneObservation` сохраняется без переименования и изменения семантики. Добавляются только поля, имеющие прямой источник в `CommandExecutionResult` (`remix2/src/ui/state/commandDispatcher.ts:93–126`, `VERIFIED BY CODE`):

```ts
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

  // Прямой проброс из CommandExecutionResult (без повторных вычислений)
  readonly createdEntityIds?: readonly string[];
  readonly affectedEntityIds?: readonly string[];
  readonly commandObservation?: CommandMeasurementObservation;
  readonly entityMeasurement?: EntityMeasurementResult;
  readonly checkpointInfo?: CheckpointSlotInfo | readonly CheckpointSlotInfo[];
}
```

**Источники полей (`VERIFIED BY CODE`):**

| Поле `AgentExecutionResult` | Источник в `commandDispatcher.ts` | Команды-источники |
| --- | --- | --- |
| `createdEntityIds` | `dispatchResult.createdEntityIds` | Все команды |
| `affectedEntityIds` | `dispatchResult.affectedEntityIds` | Все команды |
| `commandObservation.distanceMm` | `observation.distanceMm` | `CONSTRUCT_SEGMENT` (503), `MEASURE_DISTANCE` (551), `QUERY_DISTANCE` (587), `CONSTRUCT_DIAGONAL` (1093), `GET_ENTITY_MEASUREMENT` (1812, 1836) |
| `commandObservation.intersectionPoint` | `observation.intersectionPoint` | `CONSTRUCT_INTERSECTION` (1251) |
| `commandObservation.radius` | `observation.radius` | `CONSTRUCT_COMPASS` (670), `CONSTRUCT_CIRCLE` (802), `GET_ENTITY_MEASUREMENT` (1860) |
| `entityMeasurement` | `dispatchResult.entityMeasurement` | `QUERY_DISTANCE` (588), `GET_ENTITY_MEASUREMENT` (1813, 1837, 1861, 1884, 1907, 1926) |
| `checkpointInfo` | `dispatchResult.checkpointInfo` | `SAVE_CHECKPOINT` (1550), `RESTORE_CHECKPOINT` (1659), `CLEAR_CHECKPOINT` (1703, 1733), `GET_CHECKPOINT_INFO` (1745) |
| *(не дублируется)* | `dispatchResult.snapshot` | `GET_ACTIVE_SNAPSHOT` (1765) — уже доступно через `observation.snapshot` |

**Семантика отсутствия:**
- Отказы **до** `dispatchSemanticCommand` (`INVALID_PLANE`, `INVALID_COMMAND`, `UNKNOWN_COMMAND`, `PLANE_FIXED_READ_ONLY`, `CONCURRENCY_STATE_MISMATCH`): `createdEntityIds: []`, `affectedEntityIds: []`; `commandObservation`, `entityMeasurement`, `checkpointInfo` **опускаются** (`undefined`).
- Выполнение `dispatchSemanticCommand` (успех или отказ): `createdEntityIds` и `affectedEntityIds` копируются напрямую; `commandObservation`, `entityMeasurement`, `checkpointInfo` добавляются только если соответствующее значение `!== undefined` (никаких `0`/`null`/пустых объектов).
- При отказе `GET_ENTITY_MEASUREMENT` (`ENTITY_NOT_FOUND`) поле `entityMeasurement` **пробрасывается**, чтобы агент получил структурированный статус `ENTITY_NOT_FOUND`.
- Поле `commandObservation` намеренно отделено от `observation: PlaneObservation`.

### 3.2 `PlaneObservation` и `TopologyReport` (`remix2/src/research/agentInterface.ts`)

```ts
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
   * Краткий статус СТРУКТУРНОЙ проверки геометрии (TopologyGuard).
   * НЕ является результатом математического доказательства теорем (Stage 2).
   */
  readonly verificationStatus: StructuralVerificationStatus;
  /**
   * Полный немодифицированный отчёт TopologyGuard.validate().
   * Сохраняет исходный StructuralStatus, issues[], normalizedAngles, arcGaps, orientation.
   * Опускается (undefined), только когда verificationStatus === 'NOT_VERIFIED'.
   */
  readonly topologyReport?: TopologyReport;
}
```

**Полная таблица маппинга `TopologyGuard.validate()` → `verificationStatus`:**

| `TopologyReport.status` (`topologyGuard.ts:13–20`) | `verificationStatus` | `topologyReport` |
| --- | --- | --- |
| `'VALID'` | `'VALID'` | Передаётся целиком без изменений |
| `'DEGENERATE'` | `'DEGENERATE'` | Передаётся целиком без изменений |
| `'DUPLICATE_VERTEX'` | `'INVALID'` | Передаётся целиком без изменений |
| `'ORDER_INVALID'` | `'INVALID'` | Передаётся целиком без изменений |
| `'SELF_INTERSECTION'` | `'INVALID'` | Передаётся целиком без изменений |
| `'INVALID_REFERENCE_CIRCLE'` | `'INVALID'` | Передаётся целиком без изменений |
| `'INVALID_ANGLE_SEQUENCE'` | `'INVALID'` | Передаётся целиком без изменений |
| Проверка не выполнялась / недоступна / исключение | `'NOT_VERIFIED'` | `undefined` (отчёт не фабрикуется) |

**Разграничение структурной проверки и математического доказательства:**
- `verificationStatus` и `topologyReport` отражают **только** результат структурной валидации `TopologyGuard` (`DUPLICATE_VERTEX`, `ORDER_INVALID`, `SELF_INTERSECTION`, `INVALID_REFERENCE_CIRCLE`, `INVALID_ANGLE_SEQUENCE`, `DEGENERATE`, `VALID`).
- Математическая проверка теорем (сумма противоположных углов, Птолемей, вписанные/центральные углы, `VERIFICATION_CONTRACTS`) в Этап 1.2 **не входит** и на Этапе 2 должна передаваться отдельным полем/отчётом, никогда не перезаписывая `verificationStatus`.
- Отдельное поле `reasonCode` не вводится, чтобы не дублировать `topologyReport.status`.

### 3.3 `SnapshotArea` и `GeometryStateSnapshot` (`remix2/src/types/snapshot.ts`)

```ts
export type CircleMetricsStatus = 'APPLICABLE' | 'NOT_APPLICABLE';

export interface SnapshotArea {
  readonly value: number;          // |signedArea|, mm² (CYCLIC и CARTESIAN)
  readonly units: 'mm²';
  readonly signedValue: number;    // signed shoelace area (CYCLIC и CARTESIAN)
  readonly circleMetricsStatus: CircleMetricsStatus;
  // Заполняются ТОЛЬКО при circleMetricsStatus === 'APPLICABLE' (CYCLIC):
  readonly referenceValue?: number; // S_circle = πR²
  readonly gapValue?: number;       // S_circle - S_quad
  readonly fillRatio?: number;      // S_quad / S_circle
  readonly gapRatio?: number;       // 1 - fillRatio
}
```

- `SnapshotParameters.referenceCircle` **уже** optional (`snapshot.ts:13`). Для `CARTESIAN` в `createGeometryStateSnapshot()` (`research/index.ts:66–74`) он оставляется `undefined` — блок с фиктивным `radius: 160.0` удаляется.
- В `createGeometryStateSnapshot()` (`research/index.ts:161–190`) переменная `let radius = 160` удаляется: для `CYCLIC` используется реальный `referenceCircle.radius` (при отсутствии — явная ошибка, а не `160`); для `CARTESIAN` вычисляются только `signedValue`, `value`, `units: 'mm²'` и `circleMetricsStatus: 'NOT_APPLICABLE'`.
- `snapshotDiff.ts:127,131,135,139`: дельты `sGapDelta`, `referenceValueDelta`, `fillRatioDelta`, `gapRatioDelta` вычисляются только когда оба операнда `!== undefined`; иначе `undefined` (без `NaN`).
- `mapSnapshotsToResearchRows` (`research/index.ts:384–410`): проверяет `area.circleMetricsStatus === 'APPLICABLE'`, конечность `referenceValue`, `gapValue`, `fillRatio`, `gapRatio` и существующую проверку `referenceCircle.radius` (сохраняется совместимость с `geometryResearchRowMapperRegression.test.ts:213`).

### 3.4 `StructuralPassport` (`remix2/src/research/structuralPassport.ts`)

Подтверждён реальный fallback (`structuralPassport.ts:101–104`, `VERIFIED BY CODE`):
```ts
const refCircle = snapshot.parameters.referenceCircle;
const center = refCircle?.center ?? { id: 'O', x: 0, y: 0 };
const radius = refCircle?.radius ?? 160;
const diameter = 2 * radius;
```

**Окончательный контракт:**

```ts
export interface DiameterChordInfo {
  readonly entityId: string;
  readonly entityType: ChordEntityType;
  readonly label: string;
  readonly p1Id: string;
  readonly p2Id: string;
  readonly length: number;       // Валидна и для CYCLIC, и для CARTESIAN
  readonly isDiameter?: boolean; // ТОЛЬКО при referenceCircleStatus === 'APPLICABLE'
}

export interface StructuralPassport {
  readonly referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE';
  readonly centerPositionRelative?: CenterPositionRelative; // ТОЛЬКО при 'APPLICABLE'
  readonly diameterChords: readonly DiameterChordInfo[];
}
```

- При наличии валидного `snapshot.parameters.referenceCircle` (конечные `center.x`, `center.y`, `radius > 0`): поведение для `CYCLIC` полностью совпадает с текущим (`referenceCircleStatus: 'APPLICABLE'`, `centerPositionRelative` и `isDiameter` вычисляются по реальному `referenceCircle`).
- При отсутствии `referenceCircle` (`CARTESIAN` или неполный снимок): **никакого fallback на `(0, 0)` и `radius = 160`**. Возвращается `referenceCircleStatus: 'NOT_APPLICABLE'`, `centerPositionRelative: undefined`, у каждой хорды/диагонали сохраняется реальная `length`, а `isDiameter` опускается (`undefined`).
- `entityId` / `label` строятся из `p1.label` и `p2.label`, `p1Id` и `p2Id` сохраняют реальные `p1.id` / `p2.id` (для `CARTESIAN` не перезаписываются буквами `A..D`).

### 3.5 `CommandExecutionContext` и `circumcircle` (`commandDispatcher.ts`, `agentInterface.ts`, `auxiliaryEngine.ts`)

**Анализ зависимости `AgentInterface` ↔ `CommandDispatcher` (`VERIFIED BY CODE`):**

Проверены **все** обращения к `ctx.circumcircle` в `remix2/src/ui/state/commandDispatcher.ts`:

| Место в `commandDispatcher.ts` | Характер использования | Реально ли требует окружность? |
| --- | --- | --- |
| Строки `64–67` | Тип `readonly circumcircle: { center; radius }` | Искусственно обязателен для всех профилей |
| Строки `280–296` | `validateExecutionContextShape()` | Безусловно отклоняет отсутствие `circumcircle` даже для `CARTESIAN` |
| Строки `132–133`, `195`, `1897` | `resolvePoint('O')`, `resolvePointLabel('O')`, `GET_ENTITY_MEASUREMENT('O')` | Только при запросе точки `'O'` |
| Строки `399–405` | `CONSTRUCT_POINT` с `pointType === 'on_circle'` | **Да** |
| Строки `1114–1145` | `CONSTRUCT_TANGENT` | **Да** |
| Строка `1646` | `RESTORE_CHECKPOINT` → `recomputeAuxiliaryGeometry()` (`auxiliaryEngine.ts:541,679–689`) | Только если в `record.auxState.points` есть точка `type === 'on_circle'` |

**Вывод:** без минимальной правки контракта `circumcircle` запретить `radiusVal = 160` для `CARTESIAN` **невозможно** (все `CARTESIAN`-команды, включая `QUERY_DISTANCE` и `SELECT`, падали бы на строке `294`). Поэтому принимается **минимальная точечная правка без переписывания `CommandDispatcher`**:

```ts
// commandDispatcher.ts
export interface CommandExecutionContext {
  // ...
  readonly circumcircle?: {
    readonly center: Point;
    readonly radius: number;
  };
  // ...
}
```

**Правила валидации в `commandDispatcher.ts` (fail-closed):**
1. Если `ctx.circumcircle !== undefined`, проверяется валидность объекта (`center.x`, `center.y`, `radius` конечны; при ошибке — `status: 'ERROR'`, совместимо с `planeGuardAndQueryDistance.test.ts:610`).
2. Если `ctx.circumcircle === undefined`:
   - при `ctx.geometryState?.domainProfile === 'CYCLIC'` → отказ `status: 'ERROR'`, `'Command rejected: CommandExecutionContext is missing valid circumcircle data.'`;
   - при `ctx.geometryState?.domainProfile === 'CARTESIAN'` (или не-cyclic) → выполнение допускается.
3. Команды, реально требующие окружность при `ctx.circumcircle === undefined`:
   - `CONSTRUCT_POINT` (`pointType === 'on_circle'`) → `status: 'INVALID_GEOMETRY'`, `'Cannot construct point on circumcircle: active geometry has no reference circle.'`;
   - `CONSTRUCT_TANGENT` → `status: 'INVALID_GEOMETRY'`, `'Cannot construct tangent to circumcircle: active geometry has no reference circle.'`;
   - `RESTORE_CHECKPOINT` для `CARTESIAN`, если в `record.auxState.points` есть точка `type === 'on_circle'` → `status: 'INVALID_GEOMETRY'`, `'Cannot restore checkpoint with on_circle point: geometry has no reference circle.'`; если таких точек нет, в `recomputeAuxiliaryGeometry(..., undefined)` не передаётся фиктивный `radius: 160`;
   - любое обращение к `'O'` при отсутствии `circumcircle` → `resolvePoint('O')` возвращает `null` → контролируемый `MISSING_ENTITY` (или `ENTITY_NOT_FOUND` в `GET_ENTITY_MEASUREMENT`).
4. `agentInterface.buildExecutionContext()`:
   - для `CYCLIC`: берёт реальный `cyclicInputs.referenceCircle`; при его отсутствии — **не** подставляет `160`, а оставляет `circumcircle: undefined` (диспетчер вернёт контролируемый `ERROR`);
   - для `CARTESIAN`: **всегда** передаёт `circumcircle: undefined` (никакого `radiusVal = 160` и `{ id: 'O', x: 0, y: 0 }`).
5. `research/index.ts:233` (`buildExecutionContext` для `runParametricExploration`, `CYCLIC` only): заменить `?? 160` на явный `throw` при отсутствии `referenceCircle`.
6. **Отдельное замечание (вне Этапа 1.2, зафиксировано):** строки `commandDispatcher.ts:1380` и `1482` (`SET/SHIFT_CANONICAL_VERTEX_ANGLE`, только `CYCLIC`) передают жёсткий `radius: 160` в `recomputeAuxiliaryGeometry`. Рекомендуется заменить на реальный `nextState.canonicalInputs.referenceCircle` отдельной микро-правкой или одновременно с `commandDispatcher.ts` только при подтверждении.

---

## 4. Таблица соответствия идентификаторов вершин (Решение 1)

| Контекст / Слой | `CYCLIC` (канонический) | `CYCLIC` (legacy-вход агента) | `CARTESIAN` |
| --- | --- | --- | --- |
| `UniversalGeometryState.getDerivedCartesianVertices()` *(не меняется)* | `'P0'..'P3'` | — | Исходные `v.id` из `inputs.vertices` |
| `createGeometryStateSnapshot()` (`research/index.ts`) | `id: 'A'..'D'`, `label: 'A'..'D'` | — | **`id: v.id`, `label: v.id`** (устраняется перезапись на `'A'..'D'`) |
| `agentInterface.buildExecutionContext()` `canonicalVertices` | `id: 'A'..'D'`, `label: 'A'..'D'` | — | **`id: v.id`, `label: v.id`** |
| `agentInterface.buildExecutionContext()` `baseChords` | `chord_AB`, `chord_BC`, `chord_CD`, `chord_DA` *(совпадает с `research/index.ts:222–227` и `auxiliaryEngine.ts:548`)* | — | `chord_${v1.id}_${v2.id}` (без переименования) |
| Входные команды агента (`dispatchAgentCommand`) | `'A'`, `'B'`, `'C'`, `'D'` | `'P0'→'A'`, `'P1'→'B'`, `'P2'→'C'`, `'P3'→'D'` | **Без преобразований** (`'P0'` остаётся `'P0'`) |
| `pgsGateway.ts` *(не меняется)* | `pt_A..pt_D`, `vertexOrder: ['A','B','C','D']` | — | `v.id \|\| vertexLabels[i]` |
| `SET/SHIFT_CANONICAL_VERTEX_ANGLE` (`commandDispatcher.ts:1333,1430`) | `A, B, C, D` | Нормализуется агентом до вызова dispatcher | Отклоняется (`CYCLIC` only) |
| `CONSTRUCT_DIAGONAL` (`commandDispatcher.ts:1006–1040`) | `A..D` (`oppositeMap`) | Нормализуется агентом до вызова dispatcher (`P0/P2 → A/C`) | По переданным `v.id` (если применимо) |

**Точные правила нормализации legacy-алиасов в `agentInterface.ts`:**
1. Выполняется **только** при `targetPlaneSession.geoState.domainProfile === 'CYCLIC'`.
2. Выполняется **только** для полей идентификаторов вершин/точек в известных командах:
   - `CONSTRUCT_SEGMENT`, `MEASURE_DISTANCE`, `QUERY_DISTANCE`, `CONSTRUCT_LINE`: `p1Id`, `p2Id`
   - `CONSTRUCT_COMPASS`, `CONSTRUCT_CIRCLE`: `centerId`, `radiusPointId?`
   - `CONSTRUCT_PARALLEL`, `CONSTRUCT_PERPENDICULAR`: `throughPointId`
   - `CONSTRUCT_ANGLE_BISECTOR`: `arm1PointId`, `vertexPointId`, `arm2PointId`
   - `CONSTRUCT_DIAGONAL`: `sourceVertexId?`, `vertex1Id?`, `vertex2Id?`
   - `CONSTRUCT_TANGENT`: `pointId`
   - `SET_CANONICAL_VERTEX_ANGLE`, `SHIFT_CANONICAL_VERTEX_ANGLE`: `vertexId`
   - `GET_ENTITY_MEASUREMENT`: `entityId`
   - `SELECT`: `targetId`
3. Карта соответствия строго фиксирована: `{ P0: 'A', P1: 'B', P2: 'C', P3: 'D' }` (точное совпадение строки).
4. **Защита от неоднозначности и коллизий:**
   - В `CARTESIAN` нормализатор **не вызывается вообще** (даже при наличии вершин с реальными ID `'P0'..'P3'`).
   - В `CYCLIC`, если в `targetPlaneSession.auxState.points` уже существует вспомогательная сущность с точным `id === value`, замена не выполняется.
   - `referenceSegmentId`, `parentId`, `entityId` в `ERASE_ENTITY`, `entity1Id`/`entity2Id` в `CONSTRUCT_INTERSECTION` и строковые идентификаторы хорд не переписываются без явного запроса.
   - Команда в `AgentExecutionResult.commandType` не изменяется; входной объект `agentCommand.command` не мутируется (создаётся поверхностная копия только для нормализованной передачи в dispatcher).

---

## 5. Таблица применимости метрик `CYCLIC` / `CARTESIAN`

| Поле / Метрика | `CYCLIC` | `CARTESIAN` | Поведение при отсутствии данных |
| --- | --- | --- | --- |
| `parameters.cyclicAngles` | `APPLICABLE` (rad) | `NOT_APPLICABLE` (`undefined`) | Опускается |
| `parameters.referenceCircle` | `APPLICABLE` (реальный объект) | `NOT_APPLICABLE` (`undefined`) | Опускается (нет `R=160`) |
| `area.value`, `area.signedValue`, `area.units` | `APPLICABLE` | `APPLICABLE` | Всегда вычисляются через `GeometryCore.calculateSignedArea` |
| `area.circleMetricsStatus` | `'APPLICABLE'` | `'NOT_APPLICABLE'` | Явный дискриминатор |
| `area.referenceValue` (`πR²`) | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается |
| `area.gapValue` (`S_circle - S_quad`) | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается |
| `area.fillRatio` (`S_quad / S_circle`) | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается |
| `area.gapRatio` (`1 - fillRatio`) | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается |
| `snapshotDiff`: `sQuadDelta` | `APPLICABLE` | `APPLICABLE` | Вычисляется при наличии обоих `area` |
| `snapshotDiff`: круговые дельты | `APPLICABLE` (если оба `CYCLIC`) | `NOT_APPLICABLE` (`undefined`) | `undefined` (без `NaN`), в т.ч. для пары `CYCLIC`↔`CARTESIAN` |
| `mapSnapshotsToResearchRows` | `APPLICABLE` | `NOT_APPLICABLE` | Детерминированный `Error` |
| `StructuralPassport.referenceCircleStatus` | `'APPLICABLE'` | `'NOT_APPLICABLE'` | Явный дискриминатор |
| `StructuralPassport.centerPositionRelative` | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается (нет центра `O`) |
| `StructuralPassport.diameterChords[i].length` | `APPLICABLE` | `APPLICABLE` | Всегда вычисляется |
| `StructuralPassport.diameterChords[i].isDiameter` | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Опускается (нет `2R`) |
| `PlaneObservation.verificationStatus` | Структурный статус (`TopologyGuard`) | Структурный статус (`TopologyGuard`) | `'NOT_VERIFIED'` при невыполненной проверке |
| `PlaneObservation.topologyReport.normalizedAngles` / `arcGaps` | `APPLICABLE` | `NOT_APPLICABLE` (`undefined`) | Передаётся как вернул `TopologyGuard` |
| `PlaneObservation.topologyReport.orientation` | `NOT_APPLICABLE` (`undefined`) | `APPLICABLE` | Передаётся как вернул `TopologyGuard` |
| `CommandExecutionContext.circumcircle` | `APPLICABLE` (обязателен) | `NOT_APPLICABLE` (`undefined`) | Контролируемый отказ для `on_circle` / `CONSTRUCT_TANGENT` / `RESTORE_CHECKPOINT` с `on_circle` |

---

## 6. Проверка UI-потребителей изменяемых структур (`VERIFIED BY CODE`)

| UI / Внешний потребитель | Что использует | Влияние изменений Этапа 1.2 |
| --- | --- | --- |
| `remix2/src/ui/App.tsx:132,223` | `createGeometryStateSnapshot` → `mapSnapshotsToResearchRows` (внутри `try/catch`) | **Безопасно.** Дефолтный и рабочий UI-профиль — `CYCLIC` (`circleMetricsStatus: 'APPLICABLE'`). Если попадёт `CARTESIAN`, `mapSnapshotsToResearchRows` выбросит ошибку, перехватываемую `try/catch` без падения UI и без фиктивной строки. |
| `remix2/src/ui/panels/GeometryResearchTable.tsx` | Только `GeometryResearchRow[]` | **Не затронут.** Прямых ссылок на `GeometryStateSnapshot`, `StructuralPassport`, `AgentExecutionResult` нет. |
| `remix2/src/ui/canvas/GeometryCanvas.tsx:282–310` | Создаёт `CommandExecutionContext` с реальными `{ center, radius }`, читает `result.success`, `result.createdEntityIds`, `result.message` | **Совместим.** Передача `circumcircle: { center, radius }` остаётся валидной при optional типе. |
| `presentationModel.ts`, `EducationPanel.tsx`, `AAMGatewayPanel.tsx` | Собственные модели / статический mock | **Не затронуты.** |
| `pgsGateway.ts` | Собственный PGS-2D сериализатор (`pt_A..pt_D`, `identityMap`) | **Не затронут** (байтовая совместимость сохраняется). |
| Внешние потребители `AgentExecutionResult` / `StructuralPassport` в `remix2/src/` | Отсутствуют (`VERIFIED BY CODE` по grep) | Нулевой риск поломок внутри `remix2/src/`. |

---

## 7. Перечень изменяемых файлов (для будущего Этапа 1.2)

### Production-файлы (7 файлов, минимально необходимые)
1. `remix2/src/research/agentInterface.ts`
   - Расширение `AgentExecutionResult` (`createdEntityIds?`, `affectedEntityIds?`, `commandObservation?`, `entityMeasurement?`, `checkpointInfo?`).
   - `StructuralVerificationStatus` (`VALID | DEGENERATE | INVALID | NOT_VERIFIED`) и полный `topologyReport?: TopologyReport` в `PlaneObservation` (с `try/catch` вокруг `TopologyGuard.validate()` → `NOT_VERIFIED`).
   - Канонические ID `A..D` и `chord_AB..chord_DA` для `CYCLIC`, исходные `v.id` для `CARTESIAN`.
   - Изолированный helper нормализации legacy-алиасов `P0→A..P3→D` строго для `CYCLIC` с проверкой коллизий в `auxState.points`.
   - Удаление `radiusVal = 160` и фиктивного `centerPt = { id: 'O', x: 0, y: 0 }`: передача `circumcircle: undefined` при отсутствии реального `referenceCircle`.
2. `remix2/src/types/snapshot.ts`
   - Добавление `CircleMetricsStatus` и optional круговых полей в `SnapshotArea`.
3. `remix2/src/research/index.ts`
   - `createGeometryStateSnapshot()`: удаление фиктивного `referenceCircle.radius = 160.0` для `CARTESIAN`, удаление `let radius = 160`, сохранение `v.id` в `points` для `CARTESIAN`, явный `circleMetricsStatus`.
   - `buildExecutionContext()`: замена `?? 160` на явную ошибку при отсутствии `referenceCircle`.
   - `mapSnapshotsToResearchRows()`: явная проверка `circleMetricsStatus === 'APPLICABLE'` и конечности круговых полей.
4. `remix2/src/research/snapshotDiff.ts`
   - Защита `!== undefined` при вычислении `sGapDelta`, `referenceValueDelta`, `fillRatioDelta`, `gapRatioDelta`.
5. `remix2/src/research/structuralPassport.ts`
   - Удаление fallback `center = { id: 'O', x: 0, y: 0 }` и `radius = 160`.
   - Добавление `referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE'`, optional `centerPositionRelative?` и optional `isDiameter?`.
6. `remix2/src/ui/state/commandDispatcher.ts` *(минимальная точечная правка, доказана необходимостью — Решение 4)*
   - Сделать `CommandExecutionContext.circumcircle` optional (`circumcircle?: ...`).
   - В `validateExecutionContextShape()`: валидировать форму при `!== undefined`; отклонять отсутствие только для `CYCLIC`.
   - Безопасные `ctx.circumcircle?.` проверки в `resolvePoint`, `resolvePointLabel`, `GET_ENTITY_MEASUREMENT`.
   - Явные контролируемые отказы (`INVALID_GEOMETRY`) при отсутствии `circumcircle` в `CONSTRUCT_POINT` (`on_circle`), `CONSTRUCT_TANGENT` и `RESTORE_CHECKPOINT` (при наличии `on_circle` точки).
   - Удалить `?? 160` в `RESTORE_CHECKPOINT` (`line 1646`).
7. `remix2/src/ui/state/auxiliaryEngine.ts` *(1-строчная сигнатура + guard)*
   - Сделать параметр `circumcircle` в `recomputeAuxiliaryGeometry()` (`line 541`) optional и пропустить пересчёт `on_circle` (`lines 679–689`) только когда `circumcircle` отсутствует (защищает `RESTORE_CHECKPOINT` для `CARTESIAN` без подстановки `160`).

### Не изменяются
`geometryCore.ts`, `topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, `planeGuard.ts`, `pgsGateway.ts`, `App.tsx`, `GeometryCanvas.tsx`, `GeometryResearchTable.tsx`, `NumericAnglesModal.tsx`, `presentationModel.ts`, `EducationPanel.tsx`, `AAMGatewayPanel.tsx`, корневые `.pgs.json`.

---

## 8. Перечень тестов (обновление + новые проверки)

| Тестовый файл | Необходимые правки / новые проверки |
| --- | --- |
| `remix2/tests/agentInterface.test.ts` | Проброс `createdEntityIds`, `affectedEntityIds`, `commandObservation` (`distanceMm`, `intersectionPoint`, `radius`), `entityMeasurement` (успех и `ENTITY_NOT_FOUND`), `checkpointInfo`; отсутствие payload при отказах до dispatcher; `topologyReport` без потерь и все 4 значения `verificationStatus` (`VALID`, `DEGENERATE`, `INVALID`, `NOT_VERIFIED`); канонические ID `A..D` и legacy-алиасы `P0→A..P3→D` в `CYCLIC`; сохранение исходных `v.id` (включая буквальные `'P0'..'P3'`) в `CARTESIAN`; работа `QUERY_DISTANCE` / `CONSTRUCT_SEGMENT` в `CARTESIAN` без `circumcircle` и контролируемый отказ для `CONSTRUCT_POINT(on_circle)` и `CONSTRUCT_TANGENT`. |
| `remix2/tests/planeGuardAndQueryDistance.test.ts` | Проверка строки `338`: legacy `P0/P2` продолжает проходить на `CYCLIC` благодаря алиас-нормализации + отдельный тест на канонические `A/C`; сохранение проверки невалидного `circumcircle` с `NaN` (`line 610`) и новая проверка `circumcircle: undefined` для `CARTESIAN` vs `CYCLIC`. |
| `remix2/tests/structuralPassport.test.ts` | Сужение типов для `CYCLIC` (Tests A–I с проверкой `referenceCircleStatus === 'APPLICABLE'`, `centerPositionRelative`, `isDiameter`) + новый тест на `CARTESIAN` снимок без `referenceCircle`: `referenceCircleStatus === 'NOT_APPLICABLE'`, `centerPositionRelative === undefined`, `isDiameter === undefined`, реальная `length` сохранена, нет следов `R = 160`. |
| `remix2/tests/agentObservationUtilities.test.ts` | Сужение optional типов в `CYCLIC` + новый тест `CARTESIAN` snapshot и `diffGeometrySnapshots` (для пары `CARTESIAN`↔`CARTESIAN` и `CYCLIC`↔`CARTESIAN` круговые дельты `=== undefined`, без `NaN`). |
| `remix2/tests/areaMeasurementRegression.test.ts` | Проверка `circleMetricsStatus === 'APPLICABLE'` и сужение optional типов для `CYCLIC`. |
| `remix2/tests/checkpointBufferRegression.test.ts` | Сужение optional типа `fillRatio` + проверка `RESTORE_CHECKPOINT` для `CARTESIAN` (без `on_circle` — успех без `R=160`; с `on_circle` и без окружности — контролируемый отказ). |
| `remix2/tests/geometryResearchRowMapperRegression.test.ts` | Дополнительный тест на детерминированный отказ для `CARTESIAN` снимка (`circleMetricsStatus === 'NOT_APPLICABLE'`). |

*Примечание:* после реализации прогнать `lint_applet`, `compile_applet`, `npm run build:r2` и все 27 безопасных in-memory тестов (FS-тесты `pgsPassportIntegration.test.ts` и `e2ePgsExperiment.test.ts` запускать только с отдельного разрешения; 4 orphaned-теста `agentParametricControl.test.ts`, `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts` не подключать автоматически).

---

## 9. Риски обратной совместимости

1. **Переход `StructuralPassport` к optional `centerPositionRelative` / `isDiameter` (`INFERRED`):** внешние/orphaned-скрипты (в частности `notebookLmReplay.test.ts:129–131`, `NOT VERIFIED`) ожидают эти поля на `CYCLIC`-снимках — значения для `CYCLIC` сохраняются, но в TypeScript `strict` потребуется сужение типа по `referenceCircleStatus === 'APPLICABLE'` или optional chaining.
2. **Переход круговых полей `SnapshotArea` к optional (`INFERRED`):** существующие `CYCLIC`-тесты (`areaMeasurementRegression.test.ts`, `checkpointBufferRegression.test.ts`, `agentObservationUtilities.test.ts`) потребуют проверки `circleMetricsStatus === 'APPLICABLE'` / `!== undefined` для прохождения `tsc`.
3. **Уточнение `verificationStatus` с `'DEGENERATE'` на `'INVALID'` (`INFERRED`):** код, проверявший `verificationStatus === 'DEGENERATE'` для структурных ошибок вроде `SELF_INTERSECTION` или `DUPLICATE_VERTEX`, теперь должен различать `'DEGENERATE'` и `'INVALID'` (либо читать точный `topologyReport.status`).
4. **Алиас-нормализация `P0..P3 → A..D` (`VERIFIED BY CODE`):** ограничена только `CYCLIC` и только полями ID вершин/точек, с проверкой отсутствия коллизии в `auxState.points`. Для `CARTESIAN` отключена полностью. Остаётся граничный случай: `chord_P0_P1` в строковых ID хорд не алиасируется (при необходимости может быть добавлено отдельно).
5. **Разрешение `circumcircle: undefined` в `CommandDispatcher` (`VERIFIED BY CODE`):** старые `CYCLIC`-вызовы, случайно опустившие `circumcircle`, по-прежнему отклоняются (`domainProfile === 'CYCLIC'`). Искажённый объект (`NaN`, нечисловой радиус) по-прежнему отклоняется для обоих профилей.
6. **Ограниченный охват `commandDispatcher.ts:1380,1482` (`VERIFIED BY CODE`):** там остаётся жёсткий `radius: 160` в `CYCLIC`-командах `SET/SHIFT_CANONICAL_VERTEX_ANGLE`. Он не затрагивает `CARTESIAN`, но при нестандартном `R ≠ 160` должен быть заменён на реальный `referenceCircle` отдельной задачей.
7. **Независимость от Batch B2 / C:** Этап 1.2 не закрывает `commitMutation` vs `validatedCommit`, глобальный `CheckpointBuffer` singleton и прямые UI-мутации в `App.tsx` / `NumericAnglesModal.tsx` / `GeometryCanvas.tsx`.

---

**Итоговый статус:** `AGENT_OBSERVATION_DESIGN_V2_READY`
