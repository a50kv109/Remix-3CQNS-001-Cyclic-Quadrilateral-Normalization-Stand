# CQNS-001 — Этап 2.0: Проектирование слоя математической верификации

**Документ:** `MATHEMATICAL_VERIFICATION_DESIGN.md`  
**Режим:** `STRICT READ-ONLY DESIGN` (код и тесты не изменялись)  
**Контрольная база:** Этап 1.2 завершён (`AGENT_OBSERVATION_IMPLEMENTATION_COMPLETE`, `VERIFIED BY TEST` — см. оговорки ниже)  
**Ограничение среды:** каталог `.git` в контейнере отсутствует (`VERIFIED BY CODE` — проверка `find . -maxdepth 4 -name ".git"` вернула пустой вывод), поэтому `git diff` / хэши коммитов здесь не проверяемы.

> **Важное методологическое ограничение:** численная проверка (`PASS` в пределах допуска) **не является** формальным математическим доказательством теоремы. Она подтверждает лишь численную согласованность текущих координат с утверждением для конкретной конфигурации.

---

## 1. Текущее состояние кода

Ниже зафиксировано фактическое состояние репозитория после завершения Этапа 1.2:

- **Отсутствие выделенного слоя математической верификации.** В коде нет чистого headless-модуля, который независимо проверяет математические утверждения по фактическим декартовым координатам (`VERIFIED BY CODE`).
- **Существующий `TopologyGuard` (`remix2/src/kernel/topology/topologyGuard.ts`)** выполняет только *структурную* валидацию (`VALID`, `DEGENERATE`, `DUPLICATE_VERTEX`, `ORDER_INVALID`, `SELF_INTERSECTION`, `INVALID_REFERENCE_CIRCLE`, `INVALID_ANGLE_SEQUENCE`), а не проверку теорем (`VERIFIED BY CODE`). В `remix2/src/research/agentInterface.ts:57-61` это прямо отмечено комментарием: `NOT a result of mathematical theorem verification (Stage 2)` (`VERIFIED BY CODE`).
- **Указанный в `VERIFICATION_CONTRACTS.md:77` файл `src/engines/invariants.ts` отсутствует** в рабочей копии (`VERIFIED BY CODE` — `find . -maxdepth 4 -name "invariants.ts"` вернул пустой вывод). Следовательно, спецификация `VERIFICATION_CONTRACTS.md` имеет статус `DOCUMENTED ONLY`.
- **Вычисления углов и Птолемея сейчас живут только в UI-проекции (`remix2/src/ui/projection/presentationModel.ts`) и содержат существенные дефекты** (`VERIFIED BY CODE`):
  1. **Тавтология вписанных углов (`presentationModel.ts:266-284`):** углы `∠A, ∠B, ∠C, ∠D` считаются не по декартовым векторам `∠(BA, BC)`, а по дуговым зазорам `(arcBC + arcCD) / 2`. Из-за этого `∠A + ∠C = 180°` и `∠B + ∠D = 180°` выполняются **алгебраически тождественно**, даже для невписанного `CARTESIAN`-четырёхугольника.
  2. **Фиктивный круг и формула хорды для `CARTESIAN` (`presentationModel.ts:125-126, 160-218`):** для `CARTESIAN` сохраняются `center = { id: 'O', x: 0, y: 0 }`, `radius = 160.0`, а длины сторон вычисляются через `2 * radius * Math.sin(gapRad / 2)` (строка `202`) вместо евклидова расстояния.
  3. **Подстановка `180` при `N !== 4` (`presentationModel.ts:286-289`):** `acSumDeg` и `bdSumDeg` жёстко возвращают `180`, когда `inscribedAngles.length !== 4`.
  4. **Жёсткий абсолютный допуск Птолемея `0.01` (`presentationModel.ts:311`):** `Math.abs(diagProd - oppProd) < 0.01` не масштабируется с размером фигуры (гарантирует ложный `PASS` при малых масштабах вроде `R = 0.01` и деградирует при очень больших координатах/смещениях).
  5. **Безусловные подписи в UI (`EducationPanel.tsx:105-106, 155`):** `EducationPanel.tsx` жёстко дописывает `= 180.0°` и безусловно рендерит `{t.theoremPtolemyMatches}` без проверки `ptolemy.matches`. В `SummaryTablePanel.tsx:226-260` `180.0°` также захардкожено, а для Птолемея отображается булево `ptolemy.matches ? t.ptolemyHolds : t.ptolemyDeviation` без невязки и допуска.
- **Остаточный жёсткий `160` в прочих модулях (`VERIFIED BY CODE`):**
  - `remix2/src/ui/state/commandDispatcher.ts:1410, 1512` — `radius: 160` только в `CYCLIC`-ветках `SET/SHIFT_CANONICAL_VERTEX_ANGLE`.
  - `remix2/src/kernel/pgs/pgsGateway.ts:89, 457` — локальный fallback `let radius = 160.0;`, строка `291` — жёстко экспортируемое поле `inscribedOppositeAngleSumDeg: 180.0`, строка `487` — жёсткий допуск `eps = 1.0` (1 мм) для проверки concyclicity при импорте.
- **Положительная база Этапа 1.2 (`VERIFIED BY CODE`):** `StructuralPassport` (`remix2/src/research/structuralPassport.ts:24-29, 100-183`) и `agentInterface.ts` уже умеют честно передавать `referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE'`, `topologyReport?: TopologyReport` и оригинальные идентификаторы вершин для `CARTESIAN`.

---

## 2. Существующие вычисления и их местоположение

| Компонент / Вычисление | Файл и строки | Статус / Поведение | Надёжность |
| :--- | :--- | :--- | :--- |
| `GeometryCore.distance(p1, p2)` | `remix2/src/kernel/dag/geometryCore.ts:22-24` | `Math.hypot(p2.x - p1.x, p2.y - p1.y)` | `VERIFIED BY CODE` |
| `GeometryCore.lineFromPoints` | `remix2/src/kernel/dag/geometryCore.ts:40-51` | Нормализованная прямая, порог `len < 1e-12` | `VERIFIED BY CODE` |
| `GeometryCore.lineIntersection` | `remix2/src/kernel/dag/geometryCore.ts:56-64` | Пересечение прямых, порог `|det| < 1e-11` | `VERIFIED BY CODE` |
| `GeometryCore.segmentIntersection` | `remix2/src/kernel/dag/geometryCore.ts:69-90` | Проверка принадлежности bounding box с `eps = 1e-6` | `VERIFIED BY CODE` |
| `GeometryCore.angleBisector` | `remix2/src/kernel/dag/geometryCore.ts:121-134` | Биссектриса через `atan2`, отдельного `angleAtVertex` **нет** | `VERIFIED BY CODE` |
| `GeometryCore.calculateSignedArea` | `remix2/src/kernel/dag/geometryCore.ts:140-148` | Площадь со знаком (формула шнурков) | `VERIFIED BY CODE` |
| `TopologyGuard.validate` | `remix2/src/kernel/topology/topologyGuard.ts:61-170` | `COINCIDENT_VERTEX_TOLERANCE = 1e-9`, `DEGENERATE_AREA_TOLERANCE = 1e-10`, `DEFAULT_MIN_VERTEX_ANGLE_GAP_RAD = 0.005` | `VERIFIED BY CODE` |
| `projectStructuralPassport` | `remix2/src/research/structuralPassport.ts:100-183` | `referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE'`, длины сторон/диагоналей без поддельного круга | `VERIFIED BY CODE` |
| `projectGeometryState` — `CARTESIAN` круг/хорды | `remix2/src/ui/projection/presentationModel.ts:125-126, 160-218` | Подставляет `O=(0,0), R=160.0` и `2*R*sin(gap/2)` | `VERIFIED BY CODE` |
| `projectGeometryState` — вписанные углы и сумма противоположных | `remix2/src/ui/projection/presentationModel.ts:266-289` | Тавтология `(arcBC + arcCD) / 2` + fallback `180` при `N !== 4` | `VERIFIED BY CODE` |
| `projectGeometryState` — Птолемей | `remix2/src/ui/projection/presentationModel.ts:292-313` | `Math.abs(diagProd - oppProd) < 0.01` | `VERIFIED BY CODE` |
| `EducationPanel` карточки теорем | `remix2/src/ui/panels/EducationPanel.tsx:104-107, 151-156` | Жёсткое `= 180.0°` и безусловный `{t.theoremPtolemyMatches}` | `VERIFIED BY CODE` |
| `SummaryTablePanel` строки теорем | `remix2/src/ui/panels/SummaryTablePanel.tsx:226-260` | Жёсткое `180.0°`, нет `residual`/`tolerance` | `VERIFIED BY CODE` |
| `pgsGateway` метаданные и проверка окружности | `remix2/src/kernel/pgs/pgsGateway.ts:89, 291, 457, 487-491` | `inscribedOppositeAngleSumDeg: 180.0`, `eps = 1.0` | `VERIFIED BY CODE` |
| `VERIFICATION_CONTRACTS.md` (`VC-01..VC-14`) | `VERIFICATION_CONTRACTS.md:76-85, 156-340` | Контракты описаны (`VC-03`, `VC-07..VC-14`), реализация `src/engines/invariants.ts` отсутствует | `DOCUMENTED ONLY` |
| Отсутствие `circumcenter` / `cross` / `dot` / `angleAtVertex` | `remix2/src/kernel/dag/geometryCore.ts` | В `GeometryCore` отсутствуют утилиты вычисления угла в вершине и центра описанной окружности | `VERIFIED BY CODE` |

---

## 3. Три математических контракта и общий формат результата

Слой проектируется как минимальный, чистый, **headless** набор функций без побочных эффектов, без мутации `UniversalGeometryState` и без зависимости от UI. Он **не** является универсальным прувером теорем: реализованы строго три проверки (`MV-01`, `MV-02`, `MV-03`).

### 3.1 Общий контракт результата

```ts
export type MathematicalCheckId = 'MV-01' | 'MV-02' | 'MV-03';

export type MathematicalCheckStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT_APPLICABLE'
  | 'INCONCLUSIVE';

export type MathematicalApplicabilityPolicy =
  | 'REQUIRE_CONCYCLIC'      // строгий режим теорем (аналог VC-11 / VC-14 / VC-10)
  | 'EVALUATE_DIRECT_CLAIM'; // прямая проверка числового равенства на корректной фигуре

export type ObservedConcyclicity =
  | 'CONCYCLIC_ON_DECLARED_CIRCLE'
  | 'CONCYCLIC_ON_ESTIMATED_CIRCLE'
  | 'NOT_CONCYCLIC'
  | 'INDETERMINATE';

export interface MathematicalApplicability {
  readonly isApplicable: boolean;
  readonly domainProfileDeclared: 'CYCLIC' | 'CARTESIAN';
  readonly observedConcyclicity: ObservedConcyclicity;
  readonly reasonCode?:
    | 'INVALID_VERTEX_COUNT'
    | 'NON_FINITE_COORDINATE'
    | 'COINCIDENT_VERTICES'
    | 'DEGENERATE_OR_COLLINEAR'
    | 'SELF_INTERSECTING_OR_NON_CONVEX'
    | 'NOT_CONCYCLIC'
    | 'OPPOSITE_ARCS'
    | 'MISSING_ENTITY_IDS'
    | 'AMBIGUOUS_VERTEX_SELECTION'
    | 'ILL_CONDITIONED_NUMERICS';
  readonly details?: string;
}

export interface VerificationToleranceInfo {
  readonly unit: 'rad' | 'length_sq' | 'length';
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
  readonly applicability: MathematicalApplicability;
  readonly inputs: TInputs;
  /** Числовая левая часть равенства (undefined, если вычисление неприменимо/невозможно). */
  readonly computedLeft?: number;
  /** Числовая правая часть равенства (undefined, если вычисление неприменимо/невозможно). */
  readonly computedRight?: number;
  /** |computedLeft - computedRight| (в единицах tolerance.unit). */
  readonly residual?: number;
  /** Применённый масштабозависимый допуск. */
  readonly tolerance?: VerificationToleranceInfo;
  /** Явный маркер: численная проверка не равна формальному доказательству. */
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly diagnosticMessage: string;
}
```

> **Принцип честности данных:** при `status === 'NOT_APPLICABLE'` или `'INCONCLUSIVE'` поля `computedLeft`, `computedRight`, `residual`, `tolerance` либо честно содержат реально измеренные величины (например, реальную длину/угол), либо остаются `undefined`. Фиктивные `0`, `180`, `R = 160` или `(0, 0)` **запрещены**.

### 3.2 `MV-01` — Противоположные углы вписанного четырёхугольника (`A + C = 180°`, `B + D = 180°`)

Возвращает **две независимые** записи `VerificationCheckResult<OppositeAnglesInputs>` (пару `(A, C)` и пару `(B, D)`), а при невыполнении общих предпосылок — обе со статусом `NOT_APPLICABLE` / `INCONCLUSIVE` с общей причиной:

```ts
export interface OppositeAnglesInputs {
  readonly pair: 'A_C' | 'B_D';
  readonly vertexOrderIds: readonly [string, string, string, string];
  readonly vertexAngle1Rad?: number;
  readonly vertexAngle2Rad?: number;
  readonly vertexAngle1Deg?: number;
  readonly vertexAngle2Deg?: number;
  readonly concyclicityResidualRatio?: number; // max|‖V-O‖-R| / R
}
```

- `claimLabel`: `'OPPOSITE_ANGLES_AC'` / `'OPPOSITE_ANGLES_BD'`.
- `computedLeft`: $\theta_1 + \theta_2$ (в радианах; градусные значения дублируются только как справочные поля в `inputs`).
- `computedRight`: $\pi$ (рад).
- `residual`: $|(\theta_1 + \theta_2) - \pi|$.

### 3.3 `MV-02` — Равенство Птолемея (`AC · BD = AB · CD + BC · DA`)

```ts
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
  readonly diagonalsConstructed?: {
    readonly AC: boolean;
    readonly BD: boolean;
  };
  readonly concyclicityResidualRatio?: number;
}
```

- `claimLabel`: `'PTOLEMY_EQUALITY'`.
- `computedLeft`: $|AC| \cdot |BD|$.
- `computedRight`: $|AB| \cdot |CD| + |BC| \cdot |DA|$.
- `residual`: $\bigl| |AC| \cdot |BD| - (|AB| \cdot |CD| + |BC| \cdot |DA|) \bigr|$.
- Замечание по `VC-06` / `VC-14` (`DOCUMENTED ONLY`): в `VERIFICATION_CONTRACTS.md:288` указано требование явного построения диагоналей `AC`, `BD`. В `MV-02` длины диагоналей вычисляются напрямую по координатам `GeometryCore.distance`, а флаг `diagonalsConstructed` передаётся честно (если диагонали не зарегистрированы, это не скрывается, но не мешает исследовательской проверке гипотезы). Строгую блокировку при отсутствии диагоналей оставляем открытым вопросом для утверждения (раздел 10).

### 3.4 `MV-03` — Равенство вписанных углов, опирающихся на одну хорду (`∠PV₁Q = ∠PV₂Q`)

```ts
export interface InscribedAnglesInputs {
  readonly chordIds: readonly [string, string];   // [P, Q]
  readonly vertexIds: readonly [string, string];  // [V1, V2]
  readonly orientationSign1?: -1 | 0 | 1;
  readonly orientationSign2?: -1 | 0 | 1;
  readonly arcRelation?: 'SAME_ARC' | 'OPPOSITE_ARCS' | 'COLLINEAR_WITH_CHORD';
  readonly arcClass?: 'MAJOR_ARC' | 'MINOR_ARC' | 'SEMICIRCLE';
  readonly angle1Rad?: number;
  readonly angle2Rad?: number;
  readonly angle1Deg?: number;
  readonly angle2Deg?: number;
  readonly concyclicityResidualRatio?: number;
}
```

- `claimLabel`: `'EQUAL_INSCRIBED_ANGLES_ON_CHORD'`.
- `computedLeft`: $\angle P V_1 Q$ (в радианах, строго в $(0, \pi)$).
- `computedRight`: $\angle P V_2 Q$ (в радианах, строго в $(0, \pi)$).
- `residual`: $|\angle P V_1 Q - \angle P V_2 Q|$.
- **Входные аргументы:** `(state, chord: [pId, qId], v1Id, v2Id, policy)`. Идентификаторы `CYCLIC` должны использовать канонические `A, B, C, D` (с возможным алиасингом `P0..P3` только при наличии существующей утилиты `normalizeCyclicVertexAliases`, `agentInterface.ts:227`), а `CARTESIAN` — исходные `v.id` без неоднозначного переименования.

---

## 4. Формулы, область применимости и поведение для `CYCLIC` / `CARTESIAN`

### 4.1 Базовые декартовы примитивы (без тавтологий и без зависимости от дуговых параметров)

1. **Векторное и скалярное произведения:**
   $$u \times v = u_x v_y - u_y v_x, \qquad u \cdot v = u_x v_x + u_y v_y$$
2. **Внутренний неориентированный угол при вершине `V` между лучами `u = P - V` и `v = Q - V`:**
   $$\theta(P, V, Q) = \operatorname{atan2}\bigl(|u \times v|,\; u \cdot v\bigr) \in [0, \pi]$$
   *Почему `atan2`, а не `acos` (указанный в `VC-13`, `VERIFICATION_CONTRACTS.md:278`):* `acos(dot / (|u||v|))` теряет точность вблизи `0` и `π` и даёт `NaN` при `1 + 1e-16` без ручного clamping. `atan2(|u × v|, u · v)` численно устойчив на всём диапазоне `[0, π]`.
3. **Проверка простого строго выпуклого порядка `(V₀, V₁, V₂, V₃)`:**
   Для каждого $i \in \{0,1,2,3\}$ вычисляется нормализованный поворот:
   $$s_i = \frac{(V_{i+1} - V_i) \times (V_{i+2} - V_{i+1})}{\|V_{i+1} - V_i\| \cdot \|V_{i+2} - V_{i+1}\|}$$
   - Если хотя бы одно $|s_i| \le \tau_{\sin}$ → `DEGENERATE_OR_COLLINEAR` (`NOT_APPLICABLE`).
   - Если знаки `s_i` не все одинаковы (часть `> 0`, часть `< 0`) → `SELF_INTERSECTING_OR_NON_CONVEX` (`NOT_APPLICABLE`). Это одновременно отсекает как самопересекающийся «бант» (`bowtie`), так и вогнутый четырёхугольник (у которого внутренний угол у вогнутой вершины равен $2\pi - \operatorname{atan2}(\dots) > \pi$, и он не может быть вписанным).
   - Проверка работает **одинаково** для `CW` и `CCW` обхода: ориентация не вызывает ложного `FAIL`.
4. **Оценка описанной окружности по трём точкам `(A, B, C)` в сдвинутых координатах:**
   Для избежания катастрофической потери точности при больших координатах центра сдвигаем начало в `A`: $b = B - A$, $c = C - A$, $D = 2 (b_x c_y - b_y c_x)$.
   - Если $|D| / (\|b\| \cdot \|c\|) \le \tau_{\text{circDet}}$ → точки почти коллинеарны, радиус численно не определён (`INCONCLUSIVE`).
   - Иначе:
     $$o_x = \frac{c_y \|b\|^2 - b_y \|c\|^2}{D}, \quad o_y = \frac{b_x \|c\|^2 - c_x \|b\|^2}{D}, \quad O = A + (o_x, o_y), \quad R = \|o\|$$
   - Относительная невязка вписанности для набора вершин $S$:
     $$\rho_{\text{circ}}(S; O, R) = \max_{P \in S} \frac{\bigl|\|P - O\| - R\bigr|}{R}$$
   - Если переданный состоянием `referenceCircle` существует и валиден (`R > 0`, конечные координаты), **в первую очередь** проверяем $\rho_{\text{circ}}(S; O_{\text{ref}}, R_{\text{ref}})$ — так мы ловим подменённое или повреждённое состояние с меткой `domainProfile === 'CYCLIC'`, где вершины фактически сошли с окружности!
   - Если `referenceCircle` отсутствует (`CARTESIAN`), оцениваем `(O_est, R_est)` по трём точкам и проверяем $\rho_{\text{circ}}(S; O_{\text{est}}, R_{\text{est}})$ — **никакого поддельного `O=(0,0), R=160`**.

### 4.2 Особая логика ориентации и дуг для `MV-03`

Для ориентированной хорды $\overrightarrow{PQ}$ и вершин $V_1, V_2$:
$$s_1 = \frac{(Q - P) \times (V_1 - P)}{\|Q - P\| \cdot \|V_1 - P\|}, \qquad s_2 = \frac{(Q - P) \times (V_2 - P)}{\|Q - P\| \cdot \|V_2 - P\|}$$

1. Если $|s_1| \le \tau_{\sin}$ или $|s_2| \le \tau_{\sin}$ → `COLLINEAR_WITH_CHORD`, статус `NOT_APPLICABLE`.
2. Если $\operatorname{sign}(s_1) \neq \operatorname{sign}(s_2)$ → **`OPPOSITE_ARCS`**, статус **`NOT_APPLICABLE`** (даже если `PQ` — диаметр и оба угла случайно равны `90°`!). Причина: для противоположных дуг действует теорема о сумме `∠PV₁Q + ∠PV₂Q = 180°`, а не о равенстве углов; нельзя выдавать ложный `PASS` за «равные углы на одной дуге». В `diagnosticMessage` явно указывается, что вершины лежат по разные стороны от хорды `PQ`.
3. Если $\operatorname{sign}(s_1) = \operatorname{sign}(s_2)$ → **`SAME_ARC`**. Вычисляются оба внутренних угла $\theta_1 = \theta(P, V_1, Q)$ и $\theta_2 = \theta(P, V_2, Q)$ строго по декартовым векторам.
   - Если $V_1, V_2$ на **большой дуге**, оба угла $< \pi/2$ (`MAJOR_ARC`).
   - Если $V_1, V_2$ на **малой дуге**, оба угла $> \pi/2$ (`MINOR_ARC`).
   - Если `PQ` — **диаметр** (с точностью углового допуска около $\pi/2$), `SEMICIRCLE`.
   - Классификация `arcClass` вычисляется честно по углу/положению центра, не влияя на сам критерий $|\theta_1 - \theta_2| \le \tau_{\text{angle}}$ (за счёт этого углы на малой дуге, например `120° = 120°`, и на большой, например `60° = 60°`, обрабатываются корректно и без перепутывания с дополнительным углом `180° - θ`).

### 4.3 Матрица поведения: `CYCLIC` vs `CARTESIAN` vs повреждённый `CYCLIC`

> **Золотое правило:** флаг `domainProfile === 'CYCLIC'` **никогда** не даёт права на автоматический `PASS`. Во всех режимах проверяются реальные декартовы координаты.

| Конфигурация | `REQUIRE_CONCYCLIC` (рекомендуется по умолчанию) | `EVALUATE_DIRECT_CLAIM` (исследовательский тест гипотезы) |
| :--- | :--- | :--- |
| Валидный `CYCLIC` (4 точки реально на окружности, выпуклый порядок) | `PASS` (если в пределах допуска) / `FAIL` | `PASS` / `FAIL` |
| Повреждённый `CYCLIC` (метка `CYCLIC`, но вершина смещена с `referenceCircle` или задан невыпуклый порядок) | `NOT_APPLICABLE` (`NOT_CONCYCLIC` или `SELF_INTERSECTING_OR_NON_CONVEX`) | `FAIL` (или `NOT_APPLICABLE` при невыпуклости/коллинеарности) |
| `CARTESIAN`, фактически **вписанный** (ромб→квадрат, прямоугольник, равнобедренная трапеция) | `PASS` (`CONCYCLIC_ON_ESTIMATED_CIRCLE`, без фиктивного круга!) | `PASS` |
| `CARTESIAN`, фактически **невписанный** выпуклый (ромб `60°/120°`, произвольная трапеция) | `NOT_APPLICABLE` (`NOT_CONCYCLIC`, с указанием реальной $\rho_{\text{circ}}$) | `FAIL` (реальные углы/произведения и реальная невязка!) |
| `CARTESIAN` или `CYCLIC` с `N < 4` (или `N > 4` без явного выбора 4 вершин) | `NOT_APPLICABLE` (`INVALID_VERTEX_COUNT` / `AMBIGUOUS_VERTEX_SELECTION`) | `NOT_APPLICABLE` |
| Коллинеарные / почти коллинеарные / совпадающие вершины | `NOT_APPLICABLE` (`DEGENERATE_OR_COLLINEAR` / `COINCIDENT_VERTICES`) | `NOT_APPLICABLE` |
| Самопересекающийся («бант») или вогнутый четырёхугольник | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) | `NOT_APPLICABLE` |
| `MV-03`: вершины `V₁, V₂` на противоположных дугах хорды `PQ` (включая диаметр) | `NOT_APPLICABLE` (`OPPOSITE_ARCS`) | `NOT_APPLICABLE` (`OPPOSITE_ARCS`) |
| `NaN` / `Infinity` / отсутствующий ID / неразрешимый круг / катастрофическая потеря точности (`conditionRatio * Number.EPSILON >= 1e-6`) | `INCONCLUSIVE` (`NON_FINITE_COORDINATE` / `ILL_CONDITIONED_NUMERICS`) | `INCONCLUSIVE` |

*Замечание по Птолемею на коллинеарных точках:* если `A–B–C–D` лежат на одной прямой в этом порядке, равенство `AC·BD = AB·CD + BC·DA` алгебраически выполняется, но предварительная проверка `DEGENERATE_OR_COLLINEAR` перехватывает этот случай и возвращает `NOT_APPLICABLE`, не выдавая вводящий в заблуждение `PASS`.

---

## 5. Численные допуски и их обоснование

Единый жёсткий абсолютный `epsilon` (вроде `0.01` в `presentationModel.ts:311` или `1.0` в `pgsGateway.ts:487`) **недопустим**, так как нарушает масштабную инвариантность.

### 5.1 Оценка обусловленности (conditioning guard)

Для набора точек $S$ вычисляются:
- `maxEdge`: максимальное расстояние между точками из $S$;
- `minEdge`: минимальное расстояние между различными точками из $S$;
- `coordScale`: $\max_{P \in S} \max(|P.x|, |P.y|, \text{maxEdge})$;
- `conditionRatio = coordScale / maxEdge`.

Для арифметики IEEE 754 `double` ($\varepsilon_{\text{mach}} = \text{Number.EPSILON} \approx 2.22 \times 10^{-16}$):
- Если `maxEdge <= 0` или `!Number.isFinite(conditionRatio)` или `conditionRatio * Number.EPSILON >= 1e-6` → результат **`INCONCLUSIVE`** (`ILL_CONDITIONED_NUMERICS`). Пример: квадрат со стороной `1` в точке `(1e12, 1e12)` имеет `conditionRatio = 1e12`, ошибка координат достигает `~2.2e-4` — честно сигнализируем `INCONCLUSIVE` вместо ложного `FAIL` или ложного `PASS`.
- Проверка совпадения вершин (масштабно-инвариантная): `minEdge <= 1e-9 * maxEdge` → `COINCIDENT_VERTICES` (`NOT_APPLICABLE`). (Замечание: существующая в `TopologyGuard` константа `COINCIDENT_VERTEX_TOLERANCE = 1e-9` — абсолютная; в новом модуле используется относительный критерий, не изменяя сам `TopologyGuard`.)

### 5.2 Допуски по проверкам

| Проверка / Величина | Размерность | Формула допуска | Обоснование |
| :--- | :--- | :--- | :--- |
| Concyclicity ($\rho_{\text{circ}}$) | безразмерная ($L/L$) | `relTol_circ = max(1e-8, 1e3 * conditionRatio * EPS)` | Оценка `O, R` по 3 точкам + тригонометрия `cos/sin`; ~3–4 порядка запаса над шумом `double`, на 6+ порядков строже реального смещения (ср. `pgsGateway.ts:487` `eps = 1.0` мм). |
| `MV-01` (сумма противоположных углов) | `rad` (безразмерная) | `tolRad = max(1e-6, 1e3 * conditionRatio * (maxEdge / minEdge) * EPS)` | Если `conditionRatio * (maxEdge / minEdge) * EPS >= 1e-5` → `INCONCLUSIVE`. `1e-6 rad ≈ 5.7e-5°` строже `VERIFICATION_CONTRACTS.md:79` (`1e-4 rad`), при этом с запасом перекрывает ошибку `atan2` после `cos/sin`. |
| `MV-02` (Птолемей) | `length_sq` ($L^2$) | `scale = max(AC*BD, AB*CD + BC*DA)`, `relTol = max(1e-9, 1e3 * conditionRatio * EPS)`, `tol = relTol * scale` | Строго размерность $L^2$. При `R = 0.01`: `scale ≈ 2e-4`, `tol ≈ 2e-13`. При `R = 160`: `scale ≈ 1.024e5`, `tol ≈ 1.024e-4`. При `R = 1e5`: `scale ≈ 4e10`, `tol ≈ 40`. Без абсолютного «магического» пола. |
| `MV-03` (равенство вписанных углов) | `rad` (безразмерная) | Как у `MV-01`: `tolRad = max(1e-6, 1e3 * conditionRatio * (maxEdge / minEdge) * EPS)` | Безразмерное равенство углов, учитывает отношение длин плеч (чем короче плечо хорды к вершине, тем чувствительнее угол к шуму координат). |
| Порог коллинеарности / полуплоскости ($\tau_{\sin}$) | безразмерный ($\sin\theta$) | `tau_sin = 1e-7` | Соответствует порядку `1e-7` из `VERIFICATION_CONTRACTS.md:80`, но приведён к безразмерному $\sin\theta$, не зависящему от масштаба $L$. |

### 5.3 Сравнение с существующими константами в репозитории

- **`presentationModel.ts:311` (`0.01` абсолютный):** при `R = 0.01` допуск `0.01` в **~50 раз больше** самого произведения `AC·BD` (гарантирует ложный `PASS` даже для невыпуклых/невписанных фигур). В новом контракте допуск при `R = 0.01` равен `~2e-13`.
- **`VERIFICATION_CONTRACTS.md:291` (`ε_dist * 4R`):** линейно зависит от `R` (размерность $L$), а не от $R^2$ (размерность $L^2$). При очень малом `R` (`1e-6`) такой допуск становится сопоставим с самим `AC·BD`, а при очень большом — занижен относительно шума `double`. Новый контракт `relTol * max(AC*BD, AB*CD + BC*DA)` размерностно корректен.
- **`pgsGateway.ts:487` (`1.0` мм):** грубый порог импорта (при `R = 10` мм допускает отклонение 10% радиуса). Новый модуль его не использует и не меняет `pgsGateway.ts`.

---

## 6. Примеры структур результатов

### 6.1 `PASS` — `MV-02` (единичный/малый квадрат, `R = 160`)

```json
{
  "checkId": "MV-02",
  "claimLabel": "PTOLEMY_EQUALITY",
  "status": "PASS",
  "policy": "REQUIRE_CONCYCLIC",
  "applicability": {
    "isApplicable": true,
    "domainProfileDeclared": "CYCLIC",
    "observedConcyclicity": "CONCYCLIC_ON_DECLARED_CIRCLE"
  },
  "inputs": {
    "vertexOrderIds": ["A", "B", "C", "D"],
    "lengths": {
      "AB": 226.2741699796952,
      "BC": 226.2741699796952,
      "CD": 226.2741699796952,
      "DA": 226.2741699796952,
      "AC": 320,
      "BD": 320
    },
    "diagonalsConstructed": { "AC": false, "BD": false },
    "concyclicityResidualRatio": 1.7763568394002505e-16
  },
  "computedLeft": 102400,
  "computedRight": 102400,
  "residual": 0,
  "tolerance": {
    "unit": "length_sq",
    "absolute": 0.0001024,
    "relative": 1e-9,
    "scale": 102400,
    "conditionRatio": 2
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Ptolemy equality holds within scale-aware tolerance (numeric check, not a formal proof)."
}
```

### 6.2 `FAIL` — `MV-01` (`CARTESIAN` ромб `60° / 120°`, режим `EVALUATE_DIRECT_CLAIM`)

```json
{
  "checkId": "MV-01",
  "claimLabel": "OPPOSITE_ANGLES_AC",
  "status": "FAIL",
  "policy": "EVALUATE_DIRECT_CLAIM",
  "applicability": {
    "isApplicable": true,
    "domainProfileDeclared": "CARTESIAN",
    "observedConcyclicity": "NOT_CONCYCLIC"
  },
  "inputs": {
    "pair": "A_C",
    "vertexOrderIds": ["v1", "v2", "v3", "v4"],
    "vertexAngle1Rad": 1.0471975511965976,
    "vertexAngle2Rad": 1.0471975511965976,
    "vertexAngle1Deg": 60,
    "vertexAngle2Deg": 60,
    "concyclicityResidualRatio": 0.7320508075688772
  },
  "computedLeft": 2.0943951023931953,
  "computedRight": 3.141592653589793,
  "residual": 1.0471975511965976,
  "tolerance": {
    "unit": "rad",
    "absolute": 1e-6,
    "relative": 0,
    "scale": 3.141592653589793,
    "conditionRatio": 1
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Opposite angle sum ∠v1 + ∠v3 = 120.000° deviates from 180.000° by 60.000°."
}
```

### 6.3 `NOT_APPLICABLE` — `MV-03` (противоположные дуги на диаметре)

```json
{
  "checkId": "MV-03",
  "claimLabel": "EQUAL_INSCRIBED_ANGLES_ON_CHORD",
  "status": "NOT_APPLICABLE",
  "policy": "REQUIRE_CONCYCLIC",
  "applicability": {
    "isApplicable": false,
    "domainProfileDeclared": "CYCLIC",
    "observedConcyclicity": "CONCYCLIC_ON_DECLARED_CIRCLE",
    "reasonCode": "OPPOSITE_ARCS",
    "details": "Vertices B and D lie on opposite sides of chord AC."
  },
  "inputs": {
    "chordIds": ["A", "C"],
    "vertexIds": ["B", "D"],
    "orientationSign1": 1,
    "orientationSign2": -1,
    "arcRelation": "OPPOSITE_ARCS",
    "angle1Rad": 1.5707963267948966,
    "angle2Rad": 1.5707963267948966,
    "angle1Deg": 90,
    "angle2Deg": 90
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Inscribed angle equality check is not applicable: vertices lie on opposite arcs of chord AC (supplementary relation applies instead)."
}
```

### 6.4 `INCONCLUSIVE` — `MV-02` (катастрофическое смещение координат)

```json
{
  "checkId": "MV-02",
  "claimLabel": "PTOLEMY_EQUALITY",
  "status": "INCONCLUSIVE",
  "policy": "REQUIRE_CONCYCLIC",
  "applicability": {
    "isApplicable": false,
    "domainProfileDeclared": "CARTESIAN",
    "observedConcyclicity": "INDETERMINATE",
    "reasonCode": "ILL_CONDITIONED_NUMERICS",
    "details": "conditionRatio * Number.EPSILON >= 1e-6; double-precision rounding prevents reliable verification."
  },
  "inputs": {
    "vertexOrderIds": ["A", "B", "C", "D"]
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Numeric conditioning too poor for reliable Ptolemy verification."
}
```

---

## 7. Golden Tests (минимальный набор для Этапа 2.1)

| ID | Проверка | Конфигурация | Политика | Ожидаемый результат |
| :--- | :--- | :--- | :--- | :--- |
| GT-01 | `MV-01` | `CYCLIC` квадрат (`0°, 90°, 180°, 270°`, `R = 160`) | `REQUIRE_CONCYCLIC` | Обе пары `PASS`, `residual < 1e-12 rad` |
| GT-02 | `MV-01` | `CYCLIC` прямоугольник (`20°, 160°, 200°, 340°`, CW и CCW порядок) | `REQUIRE_CONCYCLIC` | Обе пары `PASS` (независимо от ориентации) |
| GT-03 | `MV-01` | `CYCLIC` несимметричный вписанный (`10°, 70°, 195°, 310°`) | `REQUIRE_CONCYCLIC` | Обе пары `PASS`, углы НЕ равны 90° |
| GT-04 | `MV-01` | `CARTESIAN` ромб `60°/120°` | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) |
| GT-05 | `MV-01` | `CARTESIAN` ромб `60°/120°` | `EVALUATE_DIRECT_CLAIM` | `FAIL`, `computedLeft = 120° / 240°`, `residual = 60°` |
| GT-06 | `MV-01` | `CARTESIAN` квадрат (без `referenceCircle`) | `REQUIRE_CONCYCLIC` | `PASS` (`CONCYCLIC_ON_ESTIMATED_CIRCLE`) |
| GT-07 | `MV-01` | Повреждённый `CYCLIC` (вершина D сдвинута off-circle) | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`), без ложного `PASS` |
| GT-08 | `MV-02` | `CYCLIC` несимметричный вписанный, `R = 160` | `REQUIRE_CONCYCLIC` | `PASS`, `tolerance.relative = 1e-9` |
| GT-09 | `MV-02` | Малый масштаб `R = 0.01`, **невписанный** ромб `60°/120°` | `EVALUATE_DIRECT_CLAIM` | **`FAIL`** (регрессия против старого `eps = 0.01`, который дал бы ложный `PASS`) |
| GT-10 | `MV-02` | Большой масштаб `R = 1e5`, `CYCLIC` прямоугольник | `REQUIRE_CONCYCLIC` | `PASS` с масштабированным допуском `length_sq` |
| GT-11 | `MV-02` | Коллинеарные 4 точки `A-B-C-D` на оси X | обе | `NOT_APPLICABLE` (`DEGENERATE_OR_COLLINEAR`), без ложного `PASS` |
| GT-12 | `MV-02` | Самопересекающийся «бант» `A-C-B-D` на окружности | обе | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) |
| GT-13 | `MV-02` | Вогнутый четырёхугольник (`CARTESIAN`) | обе | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) |
| GT-14 | `MV-02` | Квадрат со стороной `1` в `(1e12, 1e12)` | обе | `INCONCLUSIVE` (`ILL_CONDITIONED_NUMERICS`) |
| GT-15 | `MV-02` | Неконечная координата (`NaN` / `Infinity`) | обе | `INCONCLUSIVE` (`NON_FINITE_COORDINATE`) |
| GT-16 | `MV-03` | Две точки на **большой дуге** (`< 90°`) одной хорды | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `MAJOR_ARC`) |
| GT-17 | `MV-03` | Две точки на **малой дуге** (`> 90°`) одной хорды | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `MINOR_ARC`) |
| GT-18 | `MV-03` | Диаметр, `V₁` и `V₂` на **одной** полуокружности | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `SEMICIRCLE`, `90° = 90°`) |
| GT-19 | `MV-03` | Диаметр, `V₁` и `V₂` на **противоположных** полуокружностях | обе | **`NOT_APPLICABLE` (`OPPOSITE_ARCS`)**, без ложного `PASS` |
| GT-20 | `MV-03` | Не-диаметр, `V₁` (острый) и `V₂` (тупой) на противоположных дугах | обе | `NOT_APPLICABLE` (`OPPOSITE_ARCS`) |
| GT-21 | `MV-03` | `CARTESIAN`, `V₂` вне окружности `(P, Q, V₁)`, но на той же полуплоскости | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) |
| GT-22 | `MV-03` | `CARTESIAN`, `V₂` вне окружности с иным углом | `EVALUATE_DIRECT_CLAIM` | `FAIL` с реальной угловой невязкой |
| GT-23 | `MV-03` | `V₁` коллинеарна хорде `PQ` | обе | `NOT_APPLICABLE` (`COLLINEAR_WITH_CHORD`) |
| GT-24 | `MV-01..03` | `N = 3` (треугольник) или `N = 5` без явного выбора 4 вершин | обе | `NOT_APPLICABLE` (`INVALID_VERTEX_COUNT`) |
| GT-25 | `MV-03` | `CYCLIC` алиасы `P0..P3` vs `A..D` и `CARTESIAN` исходные `v.id` | `REQUIRE_CONCYCLIC` | Однозначное разрешение; невалидный ID → `NOT_APPLICABLE` (`MISSING_ENTITY_IDS`) |

---

## 8. Список файлов для будущего Этапа 2.1

### 8.1 Минимальный headless-объём (рекомендуется для Этапа 2.1)

| Файл | Тип изменения | Назначение |
| :--- | :--- | :--- |
| `remix2/src/research/mathematicalVerification.ts` | **новый файл** | Чистый модуль с `verifyOppositeAngles` (`MV-01`), `verifyPtolemy` (`MV-02`), `verifyInscribedAngles` (`MV-03`), общими типами и масштабозависимыми допусками |
| `remix2/src/research/index.ts` | минимальный реэкспорт | Реэкспорт публичных типов/функций (без изменения существующих функций и `buildExecutionContext`) |
| `remix2/tests/mathematicalVerification.test.ts` | **новый файл** | Все Golden Tests `GT-01..GT-25` в памяти (без FS) |

### 8.2 Отдельно и опционально (НЕ включать в минимальный Этап 2.1 без отдельного разрешения)

- `remix2/src/research/agentInterface.ts` — добавление read-only метода/команды вызова проверок для ИИ-агента (с опциональным полем результата, не ломающим `AgentExecutionResult` и `PlaneObservation`).
- `remix2/src/ui/projection/presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx` — исправление тавтологии, фиктивного `R=160` для `CARTESIAN`, порога `0.01`, жёсткого `= 180.0°` и безусловного `{t.theoremPtolemyMatches}` (перенесено в отдельный шаг UI-синхронизации, чтобы не смешивать headless-ядро и вёрстку).
- `remix2/src/kernel/pgs/pgsGateway.ts` — удаление жёсткого `inscribedOppositeAngleSumDeg: 180.0` и пересмотр `eps = 1.0`.
- `remix2/src/kernel/dag/geometryCore.ts`, `remix2/src/kernel/topology/topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, `commandDispatcher.ts` — **не изменяются** в Этапе 2.1.

---

## 9. Риски обратной совместимости

- **Нулевой риск для ядра и тестов Этапа 1.2** при реализации минимального объёма (раздел 8.1): существующие контракты `AgentExecutionResult`, `PlaneObservation`, `TopologyReport`, `StructuralPassport`, `GeometryStateSnapshot` и `CommandExecutionContext` не меняются.
- **Риск смешения понятий (`verificationStatus` vs `MV-01..03`):** в `PlaneObservation` поле `verificationStatus` уже означает *структурную* валидацию `TopologyGuard` (`agentInterface.ts:58-61`). Новый слой обязан использовать отдельные имена (`MathematicalCheckResult`, `status: PASS | FAIL | NOT_APPLICABLE | INCONCLUSIVE`), не перезаписывая `verificationStatus`.
- **Риск расхождения UI и headless-слоя:** пока `presentationModel.ts` / `EducationPanel.tsx` / `SummaryTablePanel.tsx` не исправлены отдельным шагом, UI продолжит показывать тавтологический `= 180.0°` и безусловный `theoremPtolemyMatches` для `CARTESIAN` и малых масштабов. Это нужно явно задокументировать и закрыть отдельным разрешённым UI-пакетом после Этапа 2.1.
- **Риск интерпретации `MV-02` по `VC-14`:** в `VERIFICATION_CONTRACTS.md:288` написано, что диагонали `AC` и `BD` должны быть построены явно (`VC-06`). В исследовательском режиме вычисление расстояний по координатам удобно, но нужно утвердить политику (см. раздел 10).
- **Риск алиасов `P0..P3`:** если разрешить `P0..P3` без проверки `domainProfile === 'CYCLIC'`, можно неоднозначно переименовать пользовательские вершины в `CARTESIAN`. Алиасинг разрешён **строго** для `CYCLIC` (с защитой от коллизий с `auxState.points`, как в `agentInterface.ts:227`).
- **Риск интерпретации `PASS` как доказательства:** поле `evidenceKind: 'NUMERIC_CHECK'` и формулировки `diagnosticMessage` должны сохраняться во всех ответах, включая будущую интеграцию с агентом.

---

## 10. Порядок будущей реализации (Этап 2.1) и вопросы на утверждение

### 10.1 Предлагаемый порядок шагов

1. **Шаг 2.1a:** Создать `remix2/src/research/mathematicalVerification.ts` с чистыми внутренними хелперами (`cross`, `dot`, `interiorAngleRad`, `assessConditioning`, `estimateCircumcircleShifted`, `checkConvexOrder`, `checkConcyclicity`) и тремя экспортами `verifyOppositeAngles`, `verifyPtolemy`, `verifyInscribedAngles`.
2. **Шаг 2.1b:** Добавить минимальный реэкспорт из `remix2/src/research/index.ts`.
3. **Шаг 2.1c:** Создать `remix2/tests/mathematicalVerification.test.ts` со всеми golden-тестами `GT-01..GT-25`.
4. **Шаг 2.1d:** Прогнать `lint_applet` (`tsc -p remix2/tsconfig.json --noEmit`), `compile_applet`, `npm run build:r2` и safe in-memory suite (FS-тесты и 4 orphan-теста не запускать без отдельного разрешения).
5. **Отдельные последующие шаги (только по новому разрешению):** экспонирование проверок в `agentInterface.ts` → исправление тавтологии и `0.01` в `presentationModel.ts` / `EducationPanel.tsx` / `SummaryTablePanel.tsx`.

### 10.2 Открытые вопросы для утверждения перед Этапом 2.1

1. **Политика по умолчанию (`policy`):** утвердить `REQUIRE_CONCYCLIC` как значение по умолчанию (невписанный `CARTESIAN` → `NOT_APPLICABLE`), с возможностью явной передачи `EVALUATE_DIRECT_CLAIM` (невписанный `CARTESIAN` → `FAIL`)?
2. **Требование построенных диагоналей в `MV-02`:** считать ли непостроенные диагонали `AC`/`BD` блокирующим `NOT_APPLICABLE` (буквально `VC-14`), или вычислять расстояния напрямую с честным флагом `diagonalsConstructed: { AC, BD }`?
3. **Источник вершин для `MV-01..03`:** принимать `UniversalGeometryState` (или `GeometryStateSnapshot` + опциональный `referenceCircle`)? Для чистой изоляции и совместимости с `structuralPassport.ts` рекомендуется перегруженный/единый вход на базе `readonly Point[]` + `domainProfile` + `referenceCircle?` + тонкая обёртка для `GeometryStateSnapshot`.
4. **Поддержка `UI`-исправлений:** подтвердить, что `presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx` и `pgsGateway.ts` остаются **вне** Этапа 2.1 и выносятся в отдельный пакет.

---

**Статус проверок текущего этапа:** `STRICT READ-ONLY DESIGN` — исходный код, тесты и сборки не запускались и не изменялись (`NOT VERIFIED` для runtime-поведения новых контрактов, так как реализация ещё не начата).

**Итоговый статус:** `MATHEMATICAL_VERIFICATION_DESIGN_READY`
