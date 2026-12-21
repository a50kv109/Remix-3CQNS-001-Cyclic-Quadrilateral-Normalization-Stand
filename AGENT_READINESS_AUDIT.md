# CQNS-001 — AGENT READINESS AUDIT (Этап 0)

**Статус:** `AGENT_READINESS_AUDIT_COMPLETE`  
**Режим:** `STRICT READ-ONLY AUDIT` (исходный код не изменялся, Batch B2/C и Этап 1+ не начаты, commit/push не выполнялись).  
**Контрольное состояние рабочей копии:** после `B1_FINAL_MICRO_FIX_COMPLETE` (`agentInterface.ts`, `planeGuard.ts`, `commandDispatcher.ts`, `GeometryCanvas.tsx`, Batch A — без изменений).  
**Ограничение среды:** каталог `.git` в контейнере отсутствует — привязка к конкретному GitHub-коммиту и `git diff` из этой среды недоступны.

---

## 0. Шкала достоверности

Во всём документе используются следующие отметки:

- **VERIFIED BY CODE** — подтверждено чтением актуального исходного кода в `remix2/src/`.
- **VERIFIED BY TEST** — подтверждено выполненным in-memory тестом в данной сессии (с указанием факта запуска).
- **DOCUMENTED ONLY** — присутствует только в спецификациях (`*.md`), в `remix2/src/` реализация отсутствует.
- **INFERRED** — логический вывод из структуры/типов без отдельного runtime-теста.
- **NOT VERIFIED** — не проверялось (например, браузерное поведение DOM/SVG или FS-тесты).

> **Примечание о прогоне тестов:** в рамках самого Этапа 0 (read-only аудит) тесты повторно не запускались. Ссылки `VERIFIED BY TEST` относятся к фактическим прогонам этой же рабочей копии в предыдущих шагах сессии: 27/27 in-memory тестов после `B1_FINAL_ACCEPTANCE_READY`, а также `agentInterface.test.ts` (Tests A–M) и `planeGuardAndQueryDistance.test.ts` (12/12) после `B1_FINAL_MICRO_FIX_COMPLETE`. Файловые тесты `pgsPassportIntegration.test.ts` и `e2ePgsExperiment.test.ts` исключены (`NOT VERIFIED`).

---

## 1. Сводная таблица готовности компонентов

| Возможность | Реализована | Доступна агенту | Проверена тестом | Статус достоверности | Ограничения |
| --- | --- | --- | --- | --- | --- |
| Единое состояние `UniversalGeometryState` (`CYCLIC` / `CARTESIAN`) | Да (`kernel/state/geometryState.ts`) | Косвенно (через `AgentObservation.snapshot` и `dispatchAgentCommand`) | Да (`geometryState.test.ts`, `domainProfiles.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | `commitMutation` и `commitReplacement` остаются публичными (риск Batch A). |
| Атомарный `validatedCommit` / `validatedReplace` + `expectedStateVersion` | Да (`kernel/state/validatedCommit.ts`) | Нет (не используется в `commandDispatcher.ts`) | Да (`validatedCommit.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | `SET_CANONICAL_VERTEX_ANGLE`, `SHIFT_CANONICAL_VERTEX_ANGLE`, `RESTORE_CHECKPOINT` в `commandDispatcher.ts:1361,1463,1611` всё ещё вызывают `commitMutation` напрямую (Batch B2). |
| `GeometryCore` (евклидова арифметика) | Да (`kernel/dag/geometryCore.ts`) | Косвенно (через команды и snapshot) | Да (`foundation.test.ts`, `commandDispatcher.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | Нет функций проверки углов/Птолемея/вписанных углов. |
| `TopologyGuard` (структурная валидация, 7 статусов) | Да (`kernel/topology/topologyGuard.ts`) | **Частично** — только как `'VALID' \| 'DEGENERATE'` | Да (`topologyGuard.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | `createPlaneObservation` (`agentInterface.ts:86–95`) сжимает 7 статусов в бинарный флаг и теряет `issues`, `normalizedAngles`, `arcGaps`, `orientation`. |
| `PlaneGuard` (единая матрица для 23 команд и категорий) | Да (`research/planeGuard.ts`) | Да (вызывается в `agentInterface.ts` и `commandDispatcher.ts`) | Да (`planeGuardAndQueryDistance.test.ts` 12/12) | VERIFIED BY CODE / VERIFIED BY TEST | Не защищает прямые UI-мутации в `App.tsx`, `NumericAnglesModal.tsx` и non-dispatcher callbacks в `GeometryCanvas.tsx` (Batch C). |
| `CommandDispatcher` (23 семантические команды, runtime-проверка `ctx`) | Да (`ui/state/commandDispatcher.ts`) | Да (через `dispatchAgentCommand`) | Да (`commandDispatcher.test.ts`, `planeGuardAndQueryDistance.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | Проверка обязательных полей `ctx` есть (`validateExecutionContextShape`), но нет проверки `validatedCommit` для канонических мутаций. |
| Headless `AgentInterface` (`dispatchAgentCommand`, `getResearchSessionObservation`) | Да (`research/agentInterface.ts`) | Да (in-process TypeScript API) | Да (`agentInterface.test.ts` Tests A–M) | VERIFIED BY CODE / VERIFIED BY TEST | **Несовпадение ID вершин:** `buildExecutionContext` использует `'P0'..'P3'`, тогда как snapshot/index — `'A'..'D'`. Нет внешнего транспорта (MCP/HTTP/CLI). |
| `GeometryStateSnapshot` (`createGeometryStateSnapshot`) | Да (`research/index.ts:37–192`, `types/snapshot.ts`) | Да (`GET_ACTIVE_SNAPSHOT`, `PlaneObservation.snapshot`) | Да (`geometryStateSnapshotRegression.test.ts`, `agentObservationUtilities.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | **Критический дефект для `CARTESIAN`:** подставляет фиктивный `referenceCircle.radius = 160.0` и вычисляет круговые метрики (`S_circle`, `S_gap`, `K_fill`, `K_gap`). |
| `diffGeometrySnapshots` (чистое сравнение DTO) | Да (`research/snapshotDiff.ts`) | Только прямым TS-импортом (нет `SemanticCommand`) | Да (`agentObservationUtilities.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | Недоступна через `dispatchAgentCommand`. Ожидает круговые поля в `area`. |
| `StructuralPassport` (положение `O`, диаметральные хорды) | Да (`research/structuralPassport.ts`) | Только прямым TS-импортом (нет `SemanticCommand`) | Да (`structuralPassport.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | При отсутствии `referenceCircle` подставляет `{ id: 'O', x: 0, y: 0 }, radius: 160` (`structuralPassport.ts:102–103`). |
| `CheckpointBuffer` (3 слота памяти) | Да (`research/checkpointBuffer.ts`) | Да (`SAVE_CHECKPOINT`, `RESTORE_CHECKPOINT`, `CLEAR_CHECKPOINT`, `GET_CHECKPOINT_INFO`) | Да (`checkpointBufferRegression.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | Без `ctx.checkpointBuffer` используется глобальный singleton `getDefaultCheckpointBuffer()` (`commandDispatcher.ts:1538,1594`); `agentInterface.buildExecutionContext` session-буфер не передаёт (риск утечки между сессиями, Batch B2). |
| `clonePlane1ToPlane2` (клонирование между плоскостями) | Да (`research/planeClone.ts`) | Нет (только UI `App.tsx:107` / прямой TS-импорт) | Да (`tangentAndPlaneClone.test.ts`) | VERIFIED BY CODE / VERIFIED BY TEST | Не оформлена как `SemanticCommand`. |
| `runParametricExploration` (серия угловых экспериментов) | Да (`research/index.ts:247–342`) | Нет (только прямой TS-импорт) | Частично (`areaMeasurementRegression.test.ts`; `parametricExplorationRegression.test.ts` — вне `test:r2`) | VERIFIED BY CODE / VERIFIED BY TEST | Только профиль `CYCLIC`, только 1 изменяемый угол (`start`, `end`, `step`). Нет математических проверок шагов. |
| PGS-2D (`exportToPGS`, `importFromPGS`, `inspectPGS`, `validatePGSPassport`) | Да (`kernel/pgs/*`) | Нет (только UI `PGSGatewayModal.tsx` / прямой TS-импорт) | Частично (`pgsGateway.test.ts` PASS; FS-тесты `pgsPassportIntegration.test.ts`, `e2ePgsExperiment.test.ts` — `NOT VERIFIED`) | VERIFIED BY CODE / PARTIAL TEST | Недоступен через `AgentInterface` / `SemanticCommand`. |
| `AAMGatewayPanel` (UI-панель шлюза агента) | **Макет** (`ui/panels/AAMGatewayPanel.tsx`) | Нет | Нет | VERIFIED BY CODE | Статический макет: бейдж `READY FOR R2-12`, захардкоженный лог транзакций, с `agentInterface.ts` не связан. |
| Canonical Relation Graph (`RelationNode`, `EntityRef`) | **Нет** | Нет | Нет | DOCUMENTED ONLY | Описан в `CANONICAL_RELATION_GRAPH.md` (`[DESIGNED]`), в `remix2/src/` отсутствует. |
| Verification Contracts `VC-01 … VC-14` | **Нет** | Нет | Нет | DOCUMENTED ONLY | Описаны в `VERIFICATION_CONTRACTS.md` (`[DESIGNED]`); ссылка на `src/engines/invariants.ts` указывает на несуществующий файл. |
| 6-уровневая эпистемическая таксономия (`GIVEN`/`HYPOTHESIS`/`VERIFIED`/`DERIVED`/`INVALID`/`VANISHED`) | **Нет** | Нет (только текстовый чеклист `researchGuide.ts`) | Только тест текста (`researchGuide.test.ts`) | DOCUMENTED ONLY | Описана в `EPISTEMIC_PROVENANCE_CONTRACTS.md` (`[DESIGNED]`). |
| Команды проверки теорем (`VERIFY_PTOLEMY`, `VERIFY_OPPOSITE_ANGLES`, `VERIFY_INSCRIBED_ANGLE_EQUALITY`, и др.) | **Нет** | Нет | Нет | DOCUMENTED ONLY / ABSENT | Формулы Птолемея и сумм противоположных углов есть **только в UI-проекции** `ui/projection/presentationModel.ts:265–313` (и при `inscribedAngles.length !== 4` подставляется `180`). |
| Внешний транспорт для ИИ (MCP / HTTP JSON API / CLI) | **Нет** | Нет | Нет | ABSENT | Существует только in-process TypeScript API. |

---

## 2. Какие операции агент действительно может выполнять

Через `dispatchAgentCommand(session, agentCommand)` агенту доступны **ровно 23 `SemanticCommandType`** (`VERIFIED BY CODE`, `ui/types/semanticCommands.ts` + `research/planeGuard.ts`):

- **READ_ONLY (4)** — разрешены на `PLANE_1/BUILDING`, `PLANE_2/BUILDING`, `PLANE_2/FIXED`:
  1. `GET_ACTIVE_SNAPSHOT`
  2. `GET_ENTITY_MEASUREMENT`
  3. `GET_CHECKPOINT_INFO`
  4. `QUERY_DISTANCE`
- **AUXILIARY_MUTATION (14)** — запрещены на `PLANE_2/FIXED`:
  5. `SELECT`
  6. `MEASURE_DISTANCE`
  7. `CONSTRUCT_POINT` (`free`, `on_circle`, `on_segment`)
  8. `CONSTRUCT_SEGMENT`
  9. `CONSTRUCT_COMPASS`
  10. `CONSTRUCT_LINE`
  11. `CONSTRUCT_CIRCLE`
  12. `CONSTRUCT_PARALLEL`
  13. `CONSTRUCT_PERPENDICULAR`
  14. `CONSTRUCT_ANGLE_BISECTOR`
  15. `CONSTRUCT_DIAGONAL`
  16. `CONSTRUCT_TANGENT`
  17. `CONSTRUCT_INTERSECTION`
  18. `ERASE_ENTITY`
- **CANONICAL_GEOMETRY_MUTATION (3)** — запрещены на `PLANE_2/FIXED`:
  19. `SET_CANONICAL_VERTEX_ANGLE` *(только `CYCLIC`)*
  20. `SHIFT_CANONICAL_VERTEX_ANGLE` *(только `CYCLIC`)*
  21. `RESTORE_CHECKPOINT`
- **CHECKPOINT_MUTATION (2)** — запрещены на `PLANE_2/FIXED`:
  22. `SAVE_CHECKPOINT`
  23. `CLEAR_CHECKPOINT`

**Порядок проверок в `dispatchAgentCommand` (`VERIFIED BY CODE` / `VERIFIED BY TEST`):**
1. допустимость `planeId`;
2. наличие объекта команды и `type`;
3. `authorizePlaneCommand()` (классификация и матрица `PlaneGuard`; неизвестная команда → `UNKNOWN_COMMAND`, `commandType: null`);
4. `expectedStateVersion` (конфликт → `CONCURRENCY_STATE_MISMATCH`, реальный `commandType`);
5. выполнение через `dispatchSemanticCommand()`.

---

## 3. Какие результаты агент действительно получает

1. **`AgentExecutionResult` (`agentInterface.ts:62–70`):**
   - `success`, `planeId`, `commandType` (`SemanticCommandType | null`), `errorCode?`, `message?`, `updatedStateVersion?`, `observation?: PlaneObservation`.
   - **Потеря данных на границе:** `AgentExecutionResult` **не пробрасывает** `dispatchResult.observation` (`distanceMm`, `intersectionPoint`, `radius`), `dispatchResult.entityMeasurement`, `dispatchResult.checkpointInfo`, `dispatchResult.createdEntityIds` и `dispatchResult.affectedEntityIds`! Агент получает их только если сам вызывает `dispatchSemanticCommand` напрямую, либо через повторное чтение `observation.snapshot`.
2. **`PlaneObservation` (`agentInterface.ts:38–45`):**
   - `planeId`, `lifecycle`, `stateVersion`, `domainProfile`, `snapshot: GeometryStateSnapshot`, `verificationStatus: 'VALID' | 'DEGENERATE'`.
   - **Потеря диагностики:** исходный `TopologyReport` (`status` из 7 значений, `issues[]`, `normalizedAngles`, `arcGaps`, `orientation`) отбрасывается.
3. **`GeometryStateSnapshot` (`types/snapshot.ts:43–58`):**
   - `metadata` (`stateVersion`, `domainProfile`, `vertexCount`, `provenance`);
   - `parameters` (`cyclicAngles` в радианах, `referenceCircle`);
   - `points` (канонические вершины с `id: 'A'..'D'` + вспомогательные);
   - `constructions` (сегменты/диагонали, прямые с `equation`/`anchorPoint`/`direction`, окружности);
   - `measurements` (только сохранённые `distance` в `mm`);
   - `area` (`value`, `units`, `signedValue`, `referenceValue`, `gapValue`, `fillRatio`, `gapRatio`).
   - **Отсутствуют в snapshot:** длины сторон $AB, BC, CD, DA$ и диагоналей $AC, BD$ (если не построены вручную), вписанные и центральные углы, порядок вершин (явный список обхода / `CW`/`CCW`), статус `TopologyGuard`.

---

## 4. Какие проверки выполняются автоматически

- **В `PlaneGuard` (`VERIFIED BY CODE` / `VERIFIED BY TEST`):** допустимость `planeId`, `lifecycle`, запрет `PLANE_1/FIXED`, классификация команды, запрет мутаций на `PLANE_2/FIXED`, fail-closed маршрутизация `RULER`.
- **В `commandDispatcher.ts` (`VERIFIED BY CODE` / `VERIFIED BY TEST`):** защита от `null`/`undefined`/частичного `CommandExecutionContext`, защита канонических сущностей `A, B, C, D, O, circle_main` от `ERASE_ENTITY`, защита от нулевого радиуса/вырожденных пересечений/самосоединения сегментов/смежных диагоналей, проверка конечности углов.
- **В `UniversalGeometryState.commitMutation` (`VERIFIED BY CODE`, `geometryState.ts`):** проверка топологии через `TopologyGuard` (используется командами `SET_CANONICAL_VERTEX_ANGLE`, `SHIFT_CANONICAL_VERTEX_ANGLE`, `RESTORE_CHECKPOINT`, но без обёртки `validatedCommit`).
- **В `AgentInterface` (`VERIFIED BY CODE` / `VERIFIED BY TEST`):** оптимистичная проверка версии `expectedStateVersion`, пересчёт `TopologyGuard.validate()` при формировании `PlaneObservation` (с усечением результата).
- **В `PGSGateway.importFromPGS` (`VERIFIED BY CODE` / `VERIFIED BY TEST`):** независимая проверка принимающей стороной (`receiverVerification`), отделённая от `sourceClaim`.

---

## 5. Какие результаты агент сейчас должен проверять самостоятельно

- Вычисление длин сторон и диагоналей (если они не построены отдельными командами).
- Вычисление вписанных углов, центральных углов и сумм противоположных углов.
- Проверку теоремы Птолемея ($AC \cdot BD = AB \cdot CD + BC \cdot DA$).
- Проверку равенства вписанных углов, опирающихся на одну хорду.
- Проверку соотношения центрального и вписанного углов.
- Проверку того, применима ли опорная окружность и круговые метрики в `snapshot` (для `CARTESIAN` текущие числа в `snapshot.area` математически считаются от **фиктивного** $R=160$).
- Интерпретацию реальной причины отказа `verificationStatus === 'DEGENERATE'` (список `issues` не передаётся).
- Разделение «сырое измерение», «вычисленное следствие», «гипотеза», «численная проверка» и «формальное доказательство» — в коде такого поля нет.

---

## 6. Расхождения между документацией и фактическим кодом

| Утверждение в документации | Источник | Факт в `remix2/src/` | Классификация |
| --- | --- | --- | --- |
| Canonical Relation Graph (пассивный граф связей и зависимостей) | `CANONICAL_RELATION_GRAPH.md` | Модулей и типов графа в `remix2/src/` нет | DOCUMENTED ONLY |
| Verification Contracts `VC-01 … VC-14` и инкапсуляция $\epsilon$ | `VERIFICATION_CONTRACTS.md` | Контракты отсутствуют; `src/engines/invariants.ts` не найден | DOCUMENTED ONLY |
| 6 эпистемических статусов и provenance-жизненный цикл | `EPISTEMIC_PROVENANCE_CONTRACTS.md` | Есть только строка `provenance` в `UniversalGeometryState` и текстовый чеклист в `researchGuide.ts` | DOCUMENTED ONLY |
| Панель `AAMGatewayPanel` как активный шлюз транзакций ИИ | `ui/panels/AAMGatewayPanel.tsx` | Захардкоженный статический макет (`READY FOR R2-12`) | VERIFIED BY CODE (MOCK) |
| Теорема Птолемея и суммы углов как верифицируемые инварианты | `EducationPanel.tsx`, `SummaryTablePanel.tsx` | Считаются в UI-проекции `presentationModel.ts:265–313`; в `EducationPanel.tsx:155` подпись `theoremPtolemyMatches` выводится **без проверки** `ptolemy.matches` | VERIFIED BY CODE |
| Фиктивная опорная окружность $R=160$ в `CARTESIAN` | `research/index.ts:67–74,161–190` | Подставляется безусловно для `CARTESIAN`, искажая `referenceValue`, `gapValue`, `fillRatio`, `gapRatio` | VERIFIED BY CODE |
| Несогласованность ID вершин в `agentInterface` vs `snapshot` | `agentInterface.ts:147`, `research/index.ts:81` | `agentInterface` требует `'P0'..'P3'`, тогда как `snapshot` возвращает `'A'..'D'` | VERIFIED BY CODE |

---

## 7. Разделение возможностей: только UI vs Headless `AgentInterface`

### Доступно ТОЛЬКО через UI (или прямой TS-импорт мимо `AgentInterface`)
- `handleClonePlane1ToPlane2` (`App.tsx:92` → `planeClone.ts`)
- Экспорт/импорт/инспекция PGS-2D (`PGSGatewayModal.tsx`, `App.tsx:408,683` → `pgsGateway.ts`)
- Пресеты, Reset, Undo, выбор строки таблицы снимков (`App.tsx:340,353,369,516`)
- Модальное окно численных углов (`NumericAnglesModal.tsx`)
- Перетаскивание вершин (`handleDragVertexSchool`, `handleDragVertexResearch` в `App.tsx:273,292`)
- Вычисления `presentationModel.ts`: углы, суммы противоположных углов, Птолемей, тики шкалы, положение центра `O`
- Переключение режимов `SCHOOL`/`RESEARCH`, `activePlane`, фиксация `PLANE_2` (`FIXED`)

### Доступно через headless `AgentInterface` (`dispatchAgentCommand` / `getResearchSessionObservation`)
- Все 23 `SemanticCommand` (при условии соблюдения `PlaneGuard` и `expectedStateVersion`)
- Чтение состояния обеих плоскостей (`PLANE_1`, `PLANE_2`) через `getResearchSessionObservation`
- Независимая маршрутизация по `planeId` (не зависит от UI `activePlane`)

### Доступно только прямым TS-импортом (нет ни в UI-кнопке агента, ни в `AgentInterface`)
- `runParametricExploration` (`research/index.ts:247`)
- `mapSnapshotsToResearchRows` (`research/index.ts:370`)
- `diffGeometrySnapshots` (`research/snapshotDiff.ts:74`)
- `projectStructuralPassport` (`research/structuralPassport.ts:97`)
- `validatePGSPassport` / `inspectPGS` / `exportToPGS` / `importFromPGS`

---

## 8. Архитектурные дефекты, влияющие на готовность к агентам

1. **Потеря результатов команд в `AgentExecutionResult`:** `dispatchAgentCommand` возвращает только `observation: PlaneObservation` (полный snapshot), но **отбрасывает** `distanceMm`, `intersectionPoint`, `radius`, `entityMeasurement`, `checkpointInfo`, `createdEntityIds`, `affectedEntityIds` из `CommandExecutionResult`.
2. **Усечение `TopologyReport` в `PlaneObservation`:** `verificationStatus: 'VALID' | 'DEGENERATE'` скрывает конкретный `StructuralStatus` и массив `issues`.
3. **Несогласованность ID вершин (`'P0'..'P3'` vs `'A'..'D'`):** ломает цикл «прочитал snapshot → передал `entityId` в команду».
4. **Фиктивная окружность `R=160` в `CARTESIAN`:** `createGeometryStateSnapshot` (`research/index.ts:67–74,161–190`) и `structuralPassport.ts:102–103` выдают искусственные круговые метрики. *(Аналогичный fallback `?? 160` есть в `agentInterface.ts:133` и `commandDispatcher.ts:1646`, и жёсткий `{ radius: 160 }` в `commandDispatcher.ts:1380,1482`.)*
5. **Отсутствие явных headless-проверок математических отношений:** Птолемей и противоположные углы заперты внутри UI-слоя `presentationModel.ts`, а `EducationPanel.tsx:155` выводит «✓ Совпадает» безусловно.
6. **Незавершённые этапы M1 (вне рамок Этапа 0):**
   - `Batch B2`: `validatedCommit`/`validatedReplace` внутри `commandDispatcher.ts` и session-scoped `CheckpointBuffer`.
   - `Batch C`: закрытие прямых мутаций в `App.tsx`, `NumericAnglesModal.tsx`, `GeometryCanvas.tsx`.
7. **Отсутствие внешнего инструментального адаптера (MCP / JSON API / CLI).**
8. **Незакрытый статус FS-тестов и 4 orphaned-теста:** `pgsPassportIntegration.test.ts`, `e2ePgsExperiment.test.ts` (`NOT VERIFIED`); `agentParametricControl.test.ts` (известное расхождение `R=100` vs `160`), `notebookLmReplay.test.ts`, `parametricExplorationRegression.test.ts`, `twoPlaneScenario.test.ts`.

---

## 9. Рекомендуемый порядок следующих шагов (без автоматического запуска)

1. Принять решение по **Batch B2 / Batch C** vs **Этапу 1 (AGENT OBSERVATION)**.
2. Для **Этапа 1 (AGENT OBSERVATION)** (только после отдельного разрешения):
   - сохранить полный `TopologyReport` в `PlaneObservation` (без ломки `verificationStatus`);
   - устранить фиктивную окружность `R=160` и круговые метрики для `CARTESIAN` в `createGeometryStateSnapshot` (и проверить потребителей: `mapSnapshotsToResearchRows`, `snapshotDiff`, `structuralPassport`, тесты);
   - пробросить структурированный payload результата команды (`entityMeasurement`, `distanceMm`, `createdEntityIds` и т.д.) в `AgentExecutionResult`;
   - согласовать ID вершин между `agentInterface.buildExecutionContext` и `snapshot`.
3. Для **Этапа 2 (MATHEMATICAL VERIFICATION)**: компактный headless-контракт с 4 проверками (`PASS / FAIL / NOT_APPLICABLE / INCONCLUSIVE` + остаток + допуск + независимый расчёт), без универсального theorem prover.
4. Для **Этапа 3 (AGENT EXPERIMENT LOOP)**: минимальная обёртка над `runParametricExploration` + верификация шагов + отчёт об ошибках/вырождениях.
5. Для **Этапа 4 (EXTERNAL AGENT INTERFACE)**: сравнительное техпредложение (MCP vs лёгкий JSON API vs TS-адаптер) без реализации до одобрения.

---

**Итоговый статус:** `AGENT_READINESS_AUDIT_COMPLETE`
