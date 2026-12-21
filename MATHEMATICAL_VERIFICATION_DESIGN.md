# CQNS-001 — Этап 2.0: Проектирование слоя математической верификации (Revision 2)

**Документ:** `MATHEMATICAL_VERIFICATION_DESIGN.md` (Revision 2 — согласованные решения)  
**Режим:** `STRICT READ-ONLY DESIGN` (исходный код и тесты не изменялись)  
**Контрольная база:** Этап 1.2 завершён (`AGENT_OBSERVATION_IMPLEMENTATION_COMPLETE`, `VERIFIED BY CODE` / результаты прогонов Этапа 1.2 — из отчёта Этапа 1.2, в настоящем шаге не перезапускались)  
**Ограничение среды:** каталог `.git` в контейнере отсутствует (`VERIFIED BY CODE` — `find . -maxdepth 4 -name ".git"` вернул пустой вывод), поэтому `git diff` и хэши коммитов здесь не проверяемы.

> **Принципиальное ограничение (численная проверка ≠ формальное доказательство):** статус `PASS` означает лишь численную согласованность текущих координат с проверяемым утверждением в пределах масштабозависимого допуска (`evidenceKind: 'NUMERIC_CHECK'`). Ни режим `REQUIRE_CONCYCLIC`, ни режим `EVALUATE_DIRECT_CLAIM` **не** являются формальным доказательством теоремы.

---

## 0. Зафиксированные решения Revision 2

| Решение | Содержание | Влияние на контракт |
| :--- | :--- | :--- |
| **Решение 1 — Политика применимости** | По умолчанию для `MV-01`, `MV-02`, `MV-03` действует `REQUIRE_CONCYCLIC`. `profile === 'CYCLIC'` само по себе **недостаточно**: проверяются фактические координаты. Нарушение условий → `NOT_APPLICABLE`; нехватка данных / численная неопределённость → `INCONCLUSIVE`. Дополнительно поддерживается `EVALUATE_DIRECT_CLAIM` (прямая численная проверка соотношения на произвольном четырёхугольнике, включая `CARTESIAN`), с раздельным отражением `applicability` и `evidenceKind: 'NUMERIC_CHECK'`. | Обязательные поля `policy`, `applicability.theoremPreconditionsSatisfied`, `applicability.reasonCode`, `evaluationKind`, `evidenceKind`. |
| **Решение 2 — Диагонали** | Предварительное построение диагоналей `AC` и `BD` как DAG-сущностей **не требуется**. Их длины вычисляются непосредственно по координатам вершин (`GeometryCore.distance`). Поле `diagonalsConstructed` — только метаданные происхождения построений, а не условие `PASS`. | Отсутствие построенных диагоналей никогда не переводит `MV-02` в `NOT_APPLICABLE`. |
| **Решение 3 — UI и PGS** | `presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx` и `pgsGateway.ts` остаются **вне** минимального Этапа 2.1. Все обнаруженные дефекты зафиксированы в разделе `LEGACY_MATHEMATICAL_PRESENTATION_RISKS` для отдельного пакета синхронизации после реализации математического слоя. | Ноль правок UI/PGS в Этапе 2.1; минимальный headless-объём из 3 файлов. |

---

## 1. Текущее состояние кода

Фактическое состояние репозитория после завершения Этапа 1.2 (`VERIFIED BY CODE`):

- **Нет выделенного headless-слоя математической верификации.** В кодовой базе отсутствует модуль, независимо проверяющий теоремы по фактическим декартовым координатам.
- **`TopologyGuard` (`remix2/src/kernel/topology/topologyGuard.ts`)** выполняет только *структурную* валидацию (`VALID`, `DEGENERATE`, `DUPLICATE_VERTEX`, `ORDER_INVALID`, `SELF_INTERSECTION`, `INVALID_REFERENCE_CIRCLE`, `INVALID_ANGLE_SEQUENCE`). В `remix2/src/research/agentInterface.ts:57-61` прямо зафиксировано: `NOT a result of mathematical theorem verification (Stage 2)`.
- **Файл `src/engines/invariants.ts`, упомянутый в `VERIFICATION_CONTRACTS.md:77`, отсутствует** (`VERIFIED BY CODE` — `find . -maxdepth 4 -name "invariants.ts"` вернул пустой вывод). Спецификация `VERIFICATION_CONTRACTS.md` имеет статус `DOCUMENTED ONLY`.
- **Вычисления углов и Птолемея сосредоточены в UI-проекции и PGS** и содержат системные дефекты (сведены в раздел **8. `LEGACY_MATHEMATICAL_PRESENTATION_RISKS`**).
- **Положительная база Этапа 1.2 (`VERIFIED BY CODE`):** `StructuralPassport` (`remix2/src/research/structuralPassport.ts:24-29, 100-183`) и `agentInterface.ts` уже передают честный признак `referenceCircleStatus: 'APPLICABLE' | 'NOT_APPLICABLE'`, полный `topologyReport?: TopologyReport` и сохраняют оригинальные `v.id` для `CARTESIAN`.

---

## 2. Существующие вычисления и их местоположение

| Компонент / Вычисление | Файл и строки | Статус / Поведение | Надёжность |
| :--- | :--- | :--- | :--- |
| `GeometryCore.distance(p1, p2)` | `remix2/src/kernel/dag/geometryCore.ts:22-24` | `Math.hypot(p2.x - p1.x, p2.y - p1.y)` — переиспользуется в `MV-01..03` | `VERIFIED BY CODE` |
| `GeometryCore.lineFromPoints` | `remix2/src/kernel/dag/geometryCore.ts:40-51` | Нормализованная прямая, порог `len < 1e-12` | `VERIFIED BY CODE` |
| `GeometryCore.lineIntersection` | `remix2/src/kernel/dag/geometryCore.ts:56-64` | Пересечение прямых, порог `|det| < 1e-11` | `VERIFIED BY CODE` |
| `GeometryCore.segmentIntersection` | `remix2/src/kernel/dag/geometryCore.ts:69-90` | Проверка принадлежности bounding box с `eps = 1e-6` | `VERIFIED BY CODE` |
| `GeometryCore.angleBisector` | `remix2/src/kernel/dag/geometryCore.ts:121-134` | Биссектриса через `atan2`; отдельной функции `angleAtVertex` **нет** | `VERIFIED BY CODE` |
| `GeometryCore.calculateSignedArea` | `remix2/src/kernel/dag/geometryCore.ts:140-148` | Площадь со знаком (формула шнурков) | `VERIFIED BY CODE` |
| `TopologyGuard.validate` | `remix2/src/kernel/topology/topologyGuard.ts:61-170` | `COINCIDENT_VERTEX_TOLERANCE = 1e-9`, `DEGENERATE_AREA_TOLERANCE = 1e-10`, `DEFAULT_MIN_VERTEX_ANGLE_GAP_RAD = 0.005` | `VERIFIED BY CODE` |
| `projectStructuralPassport` | `remix2/src/research/structuralPassport.ts:100-183` | `referenceCircleStatus`, длины сторон/диагоналей без фиктивного круга | `VERIFIED BY CODE` |
| `normalizeCyclicVertexAliases` | `remix2/src/research/agentInterface.ts:227` | `P0..P3 → A..D` строго для `CYCLIC` с защитой от коллизий | `VERIFIED BY CODE` |
| `projectGeometryState` — круг/хорды `CARTESIAN` | `remix2/src/ui/projection/presentationModel.ts:125-126, 160-218` | Подставляет `O=(0,0), R=160.0` и `2 * radius * Math.sin(gapRad / 2)` (строка `202`) | `VERIFIED BY CODE` |
| `projectGeometryState` — углы и `oppositeAngleSums` | `remix2/src/ui/projection/presentationModel.ts:266-289` | Тавтология `(arcBC + arcCD) / 2` и fallback `180` при `N !== 4` | `VERIFIED BY CODE` |
| `projectGeometryState` — Птолемей | `remix2/src/ui/projection/presentationModel.ts:292-313` | `Math.abs(diagProd - oppProd) < 0.01` (строка `311`) | `VERIFIED BY CODE` |
| `EducationPanel` — карточки теорем | `remix2/src/ui/panels/EducationPanel.tsx:104-107, 151-156` | Жёсткое `= 180.0°` и безусловный `{t.theoremPtolemyMatches}` | `VERIFIED BY CODE` |
| `SummaryTablePanel` — строки теорем | `remix2/src/ui/panels/SummaryTablePanel.tsx:226-260` | Жёсткое `180.0°`, булево `ptolemy.matches` без `residual`/`tolerance` | `VERIFIED BY CODE` |
| `pgsGateway` — метаданные и проверка окружности | `remix2/src/kernel/pgs/pgsGateway.ts:89, 291, 457, 487-491` | `inscribedOppositeAngleSumDeg: 180.0`, `eps = 1.0`, локальный fallback `radius = 160.0` | `VERIFIED BY CODE` |
| `VERIFICATION_CONTRACTS.md` (`VC-01..VC-14`) | `VERIFICATION_CONTRACTS.md:76-85, 156-340` | Документированы контракты и формула `VC-14`; реализация отсутствует | `DOCUMENTED ONLY` |
| `commandDispatcher.ts` остаточный `radius: 160` | `remix2/src/ui/state/commandDispatcher.ts:1410, 1512` | Только в `CYCLIC`-ветках `SET/SHIFT_CANONICAL_VERTEX_ANGLE` | `VERIFIED BY CODE` |

---

## 3. Три математических контракта и общий формат результата

Слой проектируется как чистый **headless**-модуль без побочных эффектов, без мутации `UniversalGeometryState` и без зависимости от UI/PGS. Он **не** является универсальным прувером теорем: реализованы строго три проверки (`MV-01`, `MV-02`, `MV-03`).

### 3.1 Общий контракт результата

```ts
export type MathematicalCheckId = 'MV-01' | 'MV-02' | 'MV-03';

export type MathematicalCheckStatus =
  | 'PASS'
  | 'FAIL'
  | 'NOT_APPLICABLE'
  | 'INCONCLUSIVE';

export type MathematicalApplicabilityPolicy =
  | 'REQUIRE_CONCYCLIC'      // по умолчанию: строгая проверка условий теоремы
  | 'EVALUATE_DIRECT_CLAIM'; // прямая численная проверка соотношения

export type MathematicalEvaluationKind =
  | 'THEOREM_INSTANCE_NUMERIC_CHECK'
  | 'DIRECT_CLAIM_NUMERIC_CHECK';

export type ObservedConcyclicity =
  | 'CONCYCLIC_ON_DECLARED_CIRCLE'
  | 'CONCYCLIC_ON_ESTIMATED_CIRCLE'
  | 'NOT_CONCYCLIC'
  | 'INDETERMINATE';

export type ApplicabilityReasonCode =
  | 'INVALID_VERTEX_COUNT'
  | 'NON_FINITE_COORDINATE'
  | 'COINCIDENT_VERTICES'
  | 'DEGENERATE_OR_COLLINEAR'
  | 'SELF_INTERSECTING_OR_NON_CONVEX'
  | 'INVALID_DECLARED_CIRCLE'
  | 'NOT_CONCYCLIC'
  | 'OPPOSITE_ARCS'
  | 'OPPOSITE_HALF_PLANES'
  | 'COLLINEAR_WITH_CHORD'
  | 'MISSING_ENTITY_IDS'
  | 'AMBIGUOUS_VERTEX_SELECTION'
  | 'ILL_CONDITIONED_NUMERICS';

export interface MathematicalApplicability {
  /** Выполняются ли ВСЕ структурные и геометрические условия применимости выбранной теоремы. */
  readonly theoremPreconditionsSatisfied: boolean;
  /** Разрешено ли вычислять и выносить PASS/FAIL в рамках текущей политики `policy`. */
  readonly evaluationAllowed: boolean;
  readonly domainProfileDeclared: 'CYCLIC' | 'CARTESIAN';
  readonly observedConcyclicity: ObservedConcyclicity;
  readonly reasonCode?: ApplicabilityReasonCode;
  readonly details?: string;
}

export interface VerificationToleranceInfo {
  readonly unit: 'rad' | 'length_sq' | 'dimensionless';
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
  readonly evaluationKind: MathematicalEvaluationKind;
  readonly applicability: MathematicalApplicability;
  readonly inputs: TInputs;
  /** Числовая левая часть равенства (undefined, если вычисление невозможно/некорректно). */
  readonly computedLeft?: number;
  /** Числовая правая часть равенства (undefined, если вычисление невозможно/некорректно). */
  readonly computedRight?: number;
  /** |computedLeft - computedRight| в единицах tolerance.unit. */
  readonly residual?: number;
  /** Согласованный по размерности масштабозависимый допуск. */
  readonly tolerance?: VerificationToleranceInfo;
  /** Явный маркер: численная проверка не равна формальному доказательству. */
  readonly evidenceKind: 'NUMERIC_CHECK';
  readonly diagnosticMessage: string;
}
```

**Правила разделения понятий:**
- `policy === 'REQUIRE_CONCYCLIC'` → `evaluationKind: 'THEOREM_INSTANCE_NUMERIC_CHECK'`. `PASS` возможен **только** при `theoremPreconditionsSatisfied === true`.
- `policy === 'EVALUATE_DIRECT_CLAIM'` → `evaluationKind: 'DIRECT_CLAIM_NUMERIC_CHECK'`. Даже при `status === 'PASS'` поле `applicability.theoremPreconditionsSatisfied` может быть `false` (например, если в `MV-01`/`MV-02` вписанность не проверялась или не подтверждена), и `diagnosticMessage` прямо указывает, что проверено лишь числовое соотношение, а не теорема.
- Никогда не подставляются фиктивные `0`, `180`, `R = 160` или `(0, 0)`.

### 3.2 `MV-01` — Противоположные углы (`∠A + ∠C = 180°`, `∠B + ∠D = 180°`)

Возвращает две независимые записи `VerificationCheckResult<OppositeAnglesInputs>` (`A_C` и `B_D`):

```ts
export interface OppositeAnglesInputs {
  readonly pair: 'A_C' | 'B_D';
  readonly vertexOrderIds: readonly [string, string, string, string];
  readonly vertexAngle1Rad?: number;
  readonly vertexAngle2Rad?: number;
  readonly vertexAngle1Deg?: number;
  readonly vertexAngle2Deg?: number;
  readonly concyclicityResidualRatio?: number; // max|‖V - O‖ - R| / R
  readonly circleSource?: 'DECLARED_REFERENCE_CIRCLE' | 'ESTIMATED_FROM_VERTICES' | 'NONE';
}
```

- `computedLeft = θ₁ + θ₂` (рад), `computedRight = π` (рад), `residual = |(θ₁ + θ₂) - π|`.
- Углы `θ₁, θ₂` вычисляются **только** по декартовым координатам вершин (раздел 4.1).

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
  /** Метаданные происхождения построений; НЕ является условием PASS или NOT_APPLICABLE. */
  readonly diagonalsConstructed?: {
    readonly AC: boolean;
    readonly BD: boolean;
  };
  readonly concyclicityResidualRatio?: number;
  readonly circleSource?: 'DECLARED_REFERENCE_CIRCLE' | 'ESTIMATED_FROM_VERTICES' | 'NONE';
}
```

- `computedLeft = |AC| · |BD|`, `computedRight = |AB| · |CD| + |BC| · |DA|`, `residual = |computedLeft - computedRight|` (размерность `length_sq`, `[L²]`).
- Все 6 длин вычисляются непосредственно из координат через `GeometryCore.distance`. Наличие или отсутствие DAG-объектов диагоналей **не блокирует** проверку (Решение 2).

### 3.4 `MV-03` — Равенство вписанных углов на одной хорде (`∠PV₁Q = ∠PV₂Q`)

```ts
export type ChordArcRelation =
  | 'SAME_ARC'
  | 'OPPOSITE_ARCS'
  | 'SAME_HALF_PLANE_NON_CONCYCLIC'
  | 'OPPOSITE_HALF_PLANES_NON_CONCYCLIC'
  | 'COLLINEAR_WITH_CHORD';

export interface InscribedAnglesInputs {
  readonly chordIds: readonly [string, string];   // [P, Q]
  readonly vertexIds: readonly [string, string];  // [V1, V2]
  readonly orientationSign1?: -1 | 0 | 1;
  readonly orientationSign2?: -1 | 0 | 1;
  readonly normalizedSin1?: number;
  readonly normalizedSin2?: number;
  readonly arcRelation?: ChordArcRelation;
  readonly arcClass?: 'MAJOR_ARC' | 'MINOR_ARC' | 'SEMICIRCLE';
  readonly angle1Rad?: number;
  readonly angle2Rad?: number;
  readonly angle1Deg?: number;
  readonly angle2Deg?: number;
  readonly concyclicityResidualRatio?: number;
  readonly circleSource?: 'DECLARED_REFERENCE_CIRCLE' | 'ESTIMATED_FROM_VERTICES' | 'NONE';
}
```

- `computedLeft = ∠PV₁Q` (рад, строго в `(0, π)`), `computedRight = ∠PV₂Q` (рад, строго в `(0, π)`), `residual = |∠PV₁Q - ∠PV₂Q|`.
- Идентификаторы: `CYCLIC` использует канонические `A, B, C, D` (допускается существующий безопасный алиасинг `P0..P3 → A..D` из `normalizeCyclicVertexAliases`, `agentInterface.ts:227`), `CARTESIAN` — исходные `v.id` без неоднозначного переименования.

---

## 4. Точные математические формулы и область применимости

### 4.1 Базовые декартовы примитивы (без тавтологий)

1. **Векторное и скалярное произведения для $u, v \in \mathbb{R}^2$:**
   $$u \times v = u_x v_y - u_y v_x, \qquad u \cdot v = u_x v_x + u_y v_y$$

2. **Внутренний неориентированный угол при вершине `V` между лучами $u = P - V$ и $v = Q - V$:**
   $$\theta(P, V, Q) = \operatorname{atan2}\bigl(|u \times v|,\; u \cdot v\bigr) \in [0, \pi]$$
   *Обоснование:* в отличие от `arccos` из `VC-13` (`VERIFICATION_CONTRACTS.md:278`), формула через `atan2` не теряет значащие цифры вблизи $0$ и $\pi$ и не порождает `NaN` при $1 + 10^{-16}$. Дуговые зазоры `arcGap` **не используются**.

3. **Простота и строгая выпуклость упорядоченного четырёхугольника $(V_0, V_1, V_2, V_3)$:**
   Для каждого $i \in \{0, 1, 2, 3\}$ (индексы по модулю 4):
   $$e_i = V_{i+1} - V_i, \qquad s_i = \frac{e_i \times e_{i+1}}{\|e_i\| \cdot \|e_{i+1}\|}$$
   - Если $\|e_i\| \le \tau_{\text{coinc}} \cdot L_{\max}$ для любого $i$ (или для любой пары вершин $V_i, V_j, i \neq j$) → `COINCIDENT_VERTICES`.
   - Если $|s_i| \le \tau_{\sin}$ для любого $i$ → `DEGENERATE_OR_COLLINEAR` (три последовательные вершины почти коллинеарны или угол почти $0^\circ / 180^\circ$).
   - Если не все $\operatorname{sign}(s_i)$ совпадают → `SELF_INTERSECTING_OR_NON_CONVEX`.
   - *Математическая корректность для $N = 4$:* сумма четырёх внешних углов поворота замкнутой 4-звенной ломаной при $|s_i| > 0$ и одном знаке каждого поворота строго лежит в интервале $(0, 4\pi)$ и кратна $2\pi$, следовательно, **обязательно равна $2\pi$**. Значит, совпадение строгих знаков всех четырёх $s_i$ для $N = 4$ является **необходимым и достаточным** условием простого строго выпуклого четырёхугольника (одинаково для `CW` и `CCW`). Это отсекает и самопересекающийся «бант», и вогнутый четырёхугольник (где внутренний угол в вогнутой вершине $> \pi$ и не равен $\operatorname{atan2}(|u \times v|, u \cdot v)$).

4. **Независимая проверка вписанности (concyclicity) по реальным координатам:**
   - **Случай A — состояние содержит объявленную окружность `referenceCircle = (O_ref, R_ref)`:**
     - Если координаты центра или радиус неконечны или $R_{\text{ref}} \le 0$ → `INVALID_DECLARED_CIRCLE` (`INCONCLUSIVE`).
     - Вычисляется $\rho_{\text{circ}} = \max_{P \in S} \frac{\bigl|\|P - O_{\text{ref}}\| - R_{\text{ref}}\bigr|}{R_{\text{ref}}}$.
     - Если $\rho_{\text{circ}} \le \tau_{\text{circ}}$ → `CONCYCLIC_ON_DECLARED_CIRCLE`.
     - Если $\rho_{\text{circ}} > \tau_{\text{circ}}$ → `NOT_CONCYCLIC` (так перехватывается повреждённый `CYCLIC`, даже если `domainProfile === 'CYCLIC'`).
   - **Случай B — `referenceCircle` отсутствует (`CARTESIAN`):**
     - Среди четырёх троек вершин выбирается тройка $(P_0, P_1, P_2)$ с **максимальным** нормализованным определителем
       $$q = \frac{2 \cdot |(P_1 - P_0) \times (P_2 - P_0)|}{\|P_1 - P_0\| \cdot \|P_2 - P_0\|}$$
     - Если $q \le \tau_{\text{circDet}}$ → `ILL_CONDITIONED_NUMERICS` (`INCONCLUSIVE`, описанная окружность численно не определена).
     - Вычисляем центр в **сдвинутых координатах** $b = P_1 - P_0$, $c = P_2 - P_0$, $D = 2(b_x c_y - b_y c_x)$:
       $$o_x = \frac{c_y \|b\|^2 - b_y \|c\|^2}{D}, \quad o_y = \frac{b_x \|c\|^2 - c_x \|b\|^2}{D}, \quad O_{\text{est}} = P_0 + (o_x, o_y), \quad R_{\text{est}} = \|o\|$$
     - Проверяем четвёртую точку $P_3$ (и контрольно все точки $S$): $\rho_{\text{circ}} = \max_{P \in S} \frac{\bigl|\|P - O_{\text{est}}\| - R_{\text{est}}\bigr|}{R_{\text{est}}}$.
     - Если $\rho_{\text{circ}} \le \tau_{\text{circ}}$ → `CONCYCLIC_ON_ESTIMATED_CIRCLE`, иначе → `NOT_CONCYCLIC`.

### 4.2 Проверка полуплоскостей и дуг для `MV-03`

Для ориентированной хорды $\overrightarrow{PQ}$ и двух различных вершин $V_1, V_2$ (отличных от $P, Q$):
$$s_1 = \frac{(Q - P) \times (V_1 - P)}{\|Q - P\| \cdot \|V_1 - P\|}, \qquad s_2 = \frac{(Q - P) \times (V_2 - P)}{\|Q - P\| \cdot \|V_2 - P\|}$$

**Математическая корректность проверки полуплоскостей:** бесконечная прямая $PQ$ пересекает невырожденную окружность ровно в двух точках ($P$ и $Q$) и делит $\mathcal{C} \setminus \{P, Q\}$ на ровно две непересекающиеся открытые дуги. Следовательно, для любых четырёх попарно различных точек на окружности условия:
1. $|s_1| > \tau_{\sin}$ и $|s_2| > \tau_{\sin}$, и
2. $\operatorname{sign}(s_1) = \operatorname{sign}(s_2)$

являются **необходимыми и достаточными** для того, чтобы $V_1$ и $V_2$ лежали на **одной** открытой дуге хорды $PQ$ (соответствует `VC-09`, `VERIFICATION_CONTRACTS.md:240`).

- Если $|s_1| \le \tau_{\sin}$ или $|s_2| \le \tau_{\sin}$ → `COLLINEAR_WITH_CHORD` (`NOT_APPLICABLE`).
- Если $\operatorname{sign}(s_1) \neq \operatorname{sign}(s_2)$:
  - при подтверждённой вписанности → `OPPOSITE_ARCS` (**`NOT_APPLICABLE`**, даже когда $PQ$ — диаметр и оба угла равны $90^\circ$! Вместо равенства там действует дополнительность $\angle PV_1Q + \angle PV_2Q = 180^\circ$);
  - при невписанной конфигурации → `OPPOSITE_HALF_PLANES_NON_CONCYCLIC` (`NOT_APPLICABLE`).
- Если $\operatorname{sign}(s_1) = \operatorname{sign}(s_2)$:
  - при подтверждённой вписанности → `SAME_ARC`, классификация `arcClass`:
    - если $|\theta_1 - \pi/2| \le \tau_{\text{rad}}$ и $|\theta_2 - \pi/2| \le \tau_{\text{rad}}$ → `'SEMICIRCLE'`;
    - если $\theta_1 < \pi/2$ → `'MAJOR_ARC'` (острый угол опирается на меньшую дугу, вершина на большей дуге);
    - если $\theta_1 > \pi/2$ → `'MINOR_ARC'` (тупой угол опирается на большую дугу, вершина на меньшей дуге).
  - при невписанной конфигурации → `SAME_HALF_PLANE_NON_CONCYCLIC`: в `REQUIRE_CONCYCLIC` → `NOT_APPLICABLE` (`NOT_CONCYCLIC`); в `EVALUATE_DIRECT_CLAIM` → прямое сравнение $\theta_1$ и $\theta_2$ с флагом `theoremPreconditionsSatisfied: false`.

---

## 5. Правила различения `PASS` / `FAIL` / `NOT_APPLICABLE` / `INCONCLUSIVE`

Проверка выполняется строго сверху вниз (первое сработавшее правило определяет статус):

| Шаг | Условие | Статус | `reasonCode` |
| :---: | :--- | :--- | :--- |
| 1 | Не найдены требуемые `vertexIds` / `chordIds` или `N !== 4` (без явного выбора 4 вершин) | `NOT_APPLICABLE` | `MISSING_ENTITY_IDS` / `INVALID_VERTEX_COUNT` / `AMBIGUOUS_VERTEX_SELECTION` |
| 2 | Неконечная координата (`NaN` / `±Infinity`) | `INCONCLUSIVE` | `NON_FINITE_COORDINATE` |
| 3 | Некорректная объявленная `referenceCircle` (`R <= 0` или `NaN`/`Infinity`) | `INCONCLUSIVE` | `INVALID_DECLARED_CIRCLE` |
| 4 | Попарно совпадающие вершины (`minEdge <= 1e-9 * maxEdge`) | `NOT_APPLICABLE` | `COINCIDENT_VERTICES` |
| 5 | Плохая численная обусловленность (`conditionRatio * Number.EPSILON >= 1e-6`, либо вырожденный определитель круга при оценке) | `INCONCLUSIVE` | `ILL_CONDITIONED_NUMERICS` |
| 6 | Коллинеарность (`|s_i| <= tau_sin`) | `NOT_APPLICABLE` | `DEGENERATE_OR_COLLINEAR` / `COLLINEAR_WITH_CHORD` |
| 7 | `MV-01` / `MV-02`: самопересечение или вогнутость | `NOT_APPLICABLE` | `SELF_INTERSECTING_OR_NON_CONVEX` |
| 8 | `MV-03`: вершины `V₁, V₂` по разные стороны от прямой хорды `PQ` | `NOT_APPLICABLE` | `OPPOSITE_ARCS` / `OPPOSITE_HALF_PLANES` |
| 9 | Проверка вписанности вернула `INDETERMINATE` (например, близко к порогу неопределённости при потере точности) | `INCONCLUSIVE` | `ILL_CONDITIONED_NUMERICS` |
| 10 | `policy === 'REQUIRE_CONCYCLIC'` И `observedConcyclicity === 'NOT_CONCYCLIC'` | `NOT_APPLICABLE` | `NOT_CONCYCLIC` |
| 11 | Вычисление целевой величины и невязки даёт `NaN` / `Infinity` или специфичный угловой `conditionRatio * armAspect * EPS >= 1e-5` | `INCONCLUSIVE` | `ILL_CONDITIONED_NUMERICS` |
| 12 | `residual <= tolerance` | **`PASS`** | — |
| 13 | `residual > tolerance` | **`FAIL`** | — |

### 5.1 Окончательная матрица применимости

| Конфигурация | `REQUIRE_CONCYCLIC` (default) | `EVALUATE_DIRECT_CLAIM` |
| :--- | :--- | :--- |
| Валидный `CYCLIC` (реально на окружности, выпуклый) | `PASS` / `FAIL` (`theoremPreconditionsSatisfied: true`) | `PASS` / `FAIL` (`theoremPreconditionsSatisfied: true`) |
| Повреждённый `CYCLIC` (метка `CYCLIC`, но вершина сошла с `referenceCircle`) | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) | `FAIL` (или `PASS` при случайном совпадении в `MV-03`), но **`theoremPreconditionsSatisfied: false`** |
| `CARTESIAN`, фактически вписанный (квадрат, прямоугольник, равнобедренная трапеция) | `PASS` (`CONCYCLIC_ON_ESTIMATED_CIRCLE`, без фиктивного круга) | `PASS` (`theoremPreconditionsSatisfied: true`) |
| `CARTESIAN`, невписанный выпуклый (ромб `60°/120°`) | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) | `FAIL` (реальная невязка, `theoremPreconditionsSatisfied: false`) |
| `CARTESIAN` / `CYCLIC` коллинеарный (4 точки на одной прямой) | `NOT_APPLICABLE` (`DEGENERATE_OR_COLLINEAR`) | `NOT_APPLICABLE` (`DEGENERATE_OR_COLLINEAR`) |
| `CARTESIAN` / `CYCLIC` «бант» или вогнутый четырёхугольник | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) |
| `MV-03`: противоположные дуги / полуплоскости (включая диаметр!) | `NOT_APPLICABLE` (`OPPOSITE_ARCS`) | `NOT_APPLICABLE` (`OPPOSITE_ARCS` / `OPPOSITE_HALF_PLANES`) |
| `N < 4` или `N > 4` без явного выбора 4 вершин | `NOT_APPLICABLE` (`INVALID_VERTEX_COUNT` / `AMBIGUOUS_VERTEX_SELECTION`) | `NOT_APPLICABLE` |
| `NaN` / `Infinity` / плохой `referenceCircle` / сильное смещение `(1e12, 1e12)` | `INCONCLUSIVE` | `INCONCLUSIVE` |

*Принципиальная гарантия:* `EVALUATE_DIRECT_CLAIM` **не** обходит проверки вырожденности, коллинеарности, выпуклости (`MV-01`/`MV-02`) и полуплоскостей (`MV-03`). Он снимает исключительно барьер `NOT_CONCYCLIC` (шаг 10), чтобы агент мог проверять численные гипотезы на невписанных фигурах без смешивания их с доказательством теорем.

---

## 6. Размерностный анализ и обоснование численных допусков

Обозначения: $\varepsilon = \text{Number.EPSILON} \approx 2.2204 \times 10^{-16}$ (IEEE 754 `double`);  
$L_{\max} = \max_{i \neq j} \|P_i - P_j\|$ (`[L]`); $L_{\min} = \min_{i \neq j} \|P_i - P_j\|$ (`[L]`);  
$C_{\text{coord}} = \max\bigl(\max_i |P_{i,x}|, \max_i |P_{i,y}|, L_{\max}\bigr)$ (`[L]`);  
$\kappa = C_{\text{coord}} / L_{\max} \ge 1$ (**безразмерный** `[1]`, коэффициент потери значащих цифр при вычитании координат).

### 6.1 Таблица размерностей всех допусков

| Величина / Проверка | Размерность невязки | Формула допуска | Размерность допуска | Инвариантность к масштабу $P \mapsto \alpha P$ |
| :--- | :---: | :--- | :---: | :--- |
| Совпадение вершин | `[L]` | $L_{\min} \le 10^{-9} \cdot L_{\max}$ (экв. $L_{\min}/L_{\max} \le 10^{-9}$) | `[L]` / `[1]` | Полная |
| Коллинеарность / полуплоскость ($s_i$) | `[1]` | $\tau_{\sin} = 10^{-7}$ | `[1]` | Полная |
| Обусловленность координат | `[1]` | Порог `INCONCLUSIVE`: $\kappa \cdot \varepsilon \ge 10^{-6}$ | `[1]` | Полная |
| Определитель описанной окружности ($q$) | `[1]` | $\tau_{\text{circDet}} = 10^{-7}$ | `[1]` | Полная |
| Вписанность ($\| \|P-O\| - R \|$) | `[L]` | $\tau_{\text{circ}} = \max(10^{-8},\; 10^3 \cdot \kappa \cdot \varepsilon) \cdot R$ (или $\rho_{\text{circ}} \le \max(10^{-8},\; 10^3 \cdot \kappa \cdot \varepsilon)$) | `[L]` / `[1]` | Полная (линейно по $R$) |
| `MV-01` (сумма углов vs $\pi$) | `[rad]` (`[1]`) | $\tau_{\text{rad}} = \max\bigl(10^{-6},\; 10^3 \cdot \kappa \cdot (L_{\max}/L_{\text{arm,min}}) \cdot \varepsilon\bigr)$, где `INCONCLUSIVE` при $\kappa \cdot (L_{\max}/L_{\text{arm,min}}) \cdot \varepsilon \ge 10^{-5}$ | `[rad]` (`[1]`) | Полная |
| `MV-02` (Птолемей) | **`[L²]`** | $S = \max(AC \cdot BD,\; AB \cdot CD + BC \cdot DA)$<br>$\tau_{L^2} = \max(10^{-9},\; 10^3 \cdot \kappa \cdot \varepsilon) \cdot S$ | **`[L²]`** | Полная (квадратично по $L$, как сам остаток) |
| `MV-03` (разность углов) | `[rad]` (`[1]`) | Как у `MV-01`, с $L_{\text{arm,min}} = \min(\|P-V_1\|, \|Q-V_1\|, \|P-V_2\|, \|Q-V_2\|)$ | `[rad]` (`[1]`) | Полная |

### 6.2 Почему формула `VC-14` (`ε_dist × 4R`) размерностно несогласована

В `VERIFICATION_CONTRACTS.md:291` предложено условие:
$$\bigl| (\|AC\| \cdot \|BD\|) - (\|AB\| \cdot \|CD\| + \|BC\| \cdot \|AD\|) \bigr| \le \epsilon_{\text{dist}} \cdot 4R$$
Здесь левая часть имеет размерность **$[L^2]$**. При фиксированном $\epsilon_{\text{dist}} = 10^{-6}$ (`VERIFICATION_CONTRACTS.md:78`):
- если считать $\epsilon_{\text{dist}}$ безразмерным, правая часть имеет размерность $[L] \neq [L^2]$ (прямая ошибка размерностей);
- если считать $\epsilon_{\text{dist}}$ линейным допуском с размерностью $[L]$ (в мм/м), правая часть формально $[L^2]$, но при равномерном масштабировании фигуры $P \mapsto \alpha P$ левая часть растёт как **$\alpha^2$**, а правая — лишь как **$\alpha$**, поэтому относительная строгость допуска меняется на порядки в зависимости от выбранных единиц измерения (мм vs м vs км).

Предложенная в Revision 2 формула $\tau_{L^2} = \text{relTol}_P \cdot \max(AC \cdot BD,\; AB \cdot CD + BC \cdot DA)$ устраняет оба дефекта: $\text{relTol}_P$ строго безразмерен, $S$ имеет размерность $[L^2]$, а допуск корректно масштабируется как $\alpha^2$.

### 6.3 Числовые примеры для малого, обычного и большого масштабов

Расчёт для квадрата, вписанного в окружность радиуса $R$ с центром в $(0, 0)$ (где $L_{\max} = 2R$, $\kappa = 1$, $L_{\min} = \sqrt{2}R$, $S = 4R^2$, $\text{relTol}_{\text{circ}} = 10^{-8}$, $\text{relTol}_P = 10^{-9}$, $\tau_{\text{rad}} = 10^{-6}\text{ rad}$):

| Масштаб | $R$ | $S = AC \cdot BD$ (`[L²]`) | Линейный допуск круга `MV-01/02/03` (`[L]`) | Угловой допуск `MV-01/03` (`[rad]`) | Новый допуск Птолемея $\tau_{L^2}$ (`[L²]`) | Старый UI `0.01` (`presentationModel.ts:311`) | `VC-14` `1e-6 * 4R` (`VERIFICATION_CONTRACTS.md:291`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **Малый** | `0.01` | `4 × 10⁻⁴` | `1 × 10⁻¹⁰` | `1 × 10⁻⁶` (`5.73×10⁻⁵°`) | **`4 × 10⁻¹³`** | `0.01` (**в 25× больше самого `S`!**) | `4 × 10⁻⁸` (в `10⁵×` грубее нового) |
| **Обычный** | `160` | `102 400` | `1.6 × 10⁻⁶` | `1 × 10⁻⁶` (`5.73×10⁻⁵°`) | **`1.024 × 10⁻⁴`** | `0.01` (в `98×` грубее нового) | `6.4 × 10⁻⁴` (в `6.25×` грубее нового) |
| **Большой** | `10⁵` | `4 × 10¹⁰` | `1 × 10⁻³` | `1 × 10⁻⁶` (`5.73×10⁻⁵°`) | **`40`** | `0.01` (в `4000×` жёстче; хрупко к округлению) | `0.4` (в `100×` жёстче; хрупко при смещении центра) |
| **Плохой сдвиг** | `1`, центр `(10¹², 10¹²)` | `4` | — | — | **`INCONCLUSIVE`** ($\kappa \approx 5\times 10^{11}$, $\kappa\varepsilon \approx 1.11\times 10^{-4} \ge 10^{-6}$) | ложный `PASS`/`FAIL` | ложный `PASS`/`FAIL` |

**Показательный контрпример (малый ромб `60°/120°`, сторона `s = 0.01`):**  
`AC = 0.01`, `BD = √3 · 0.01 ≈ 0.0173205`, `AC·BD ≈ 1.73205×10⁻⁴`, `AB·CD + BC·DA = 2×10⁻⁴`, невязка `|residual| ≈ 2.6795×10⁻⁵`.
- Старый допуск `0.01`: `2.6795×10⁻⁵ < 0.01` → **ложный `PASS`** (почти в `373×` ниже порога!).
- Новый `MV-02` (`EVALUATE_DIRECT_CLAIM`): `scale = 2×10⁻⁴`, `tol = 2×10⁻¹³` → **`FAIL`** (превышение допуска в `1.34×10⁸×`).
- Новый `MV-02` (`REQUIRE_CONCYCLIC`): **`NOT_APPLICABLE`** (`NOT_CONCYCLIC`).

---

## 7. Примеры результатов (проверка теоремы vs прямая проверка)

### 7.1 Проверка теоремы (`REQUIRE_CONCYCLIC`) — `PASS` (`MV-02`, `R = 160`, диагонали НЕ построены)

```json
{
  "checkId": "MV-02",
  "claimLabel": "PTOLEMY_EQUALITY",
  "status": "PASS",
  "policy": "REQUIRE_CONCYCLIC",
  "evaluationKind": "THEOREM_INSTANCE_NUMERIC_CHECK",
  "applicability": {
    "theoremPreconditionsSatisfied": true,
    "evaluationAllowed": true,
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
    "concyclicityResidualRatio": 1.7763568394002505e-16,
    "circleSource": "DECLARED_REFERENCE_CIRCLE"
  },
  "computedLeft": 102400,
  "computedRight": 102400,
  "residual": 0,
  "tolerance": {
    "unit": "length_sq",
    "absolute": 0.0001024,
    "relative": 1e-9,
    "scale": 102400,
    "conditionRatio": 1
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Ptolemy equality holds numerically within scale-aware tolerance (numeric check, not a formal proof). Diagonals computed directly from vertex coordinates."
}
```

### 7.2 Проверка теоремы (`REQUIRE_CONCYCLIC`) — `NOT_APPLICABLE` (`MV-01`, `CARTESIAN` ромб `60°/120°`)

```json
{
  "checkId": "MV-01",
  "claimLabel": "OPPOSITE_ANGLES_AC",
  "status": "NOT_APPLICABLE",
  "policy": "REQUIRE_CONCYCLIC",
  "evaluationKind": "THEOREM_INSTANCE_NUMERIC_CHECK",
  "applicability": {
    "theoremPreconditionsSatisfied": false,
    "evaluationAllowed": false,
    "domainProfileDeclared": "CARTESIAN",
    "observedConcyclicity": "NOT_CONCYCLIC",
    "reasonCode": "NOT_CONCYCLIC",
    "details": "Estimated circumcircle residual ratio 0.732 exceeds tolerance 1e-8."
  },
  "inputs": {
    "pair": "A_C",
    "vertexOrderIds": ["v1", "v2", "v3", "v4"],
    "concyclicityResidualRatio": 0.7320508075688772,
    "circleSource": "ESTIMATED_FROM_VERTICES"
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Opposite-angle theorem check is not applicable: vertices are not concyclic."
}
```

### 7.3 Прямая проверка (`EVALUATE_DIRECT_CLAIM`) — `FAIL` (`MV-01`, тот же `CARTESIAN` ромб `60°/120°`)

```json
{
  "checkId": "MV-01",
  "claimLabel": "OPPOSITE_ANGLES_AC",
  "status": "FAIL",
  "policy": "EVALUATE_DIRECT_CLAIM",
  "evaluationKind": "DIRECT_CLAIM_NUMERIC_CHECK",
  "applicability": {
    "theoremPreconditionsSatisfied": false,
    "evaluationAllowed": true,
    "domainProfileDeclared": "CARTESIAN",
    "observedConcyclicity": "NOT_CONCYCLIC",
    "reasonCode": "NOT_CONCYCLIC"
  },
  "inputs": {
    "pair": "A_C",
    "vertexOrderIds": ["v1", "v2", "v3", "v4"],
    "vertexAngle1Rad": 1.0471975511965976,
    "vertexAngle2Rad": 1.0471975511965976,
    "vertexAngle1Deg": 60,
    "vertexAngle2Deg": 60,
    "concyclicityResidualRatio": 0.7320508075688772,
    "circleSource": "ESTIMATED_FROM_VERTICES"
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
  "diagnosticMessage": "Direct numeric claim failed: ∠v1 + ∠v3 = 120.000° differs from 180.000° by 60.000°. Theorem preconditions are NOT satisfied (not concyclic)."
}
```

### 7.4 `NOT_APPLICABLE` (`MV-03`, противоположные дуги на диаметре)

```json
{
  "checkId": "MV-03",
  "claimLabel": "EQUAL_INSCRIBED_ANGLES_ON_CHORD",
  "status": "NOT_APPLICABLE",
  "policy": "REQUIRE_CONCYCLIC",
  "evaluationKind": "THEOREM_INSTANCE_NUMERIC_CHECK",
  "applicability": {
    "theoremPreconditionsSatisfied": false,
    "evaluationAllowed": false,
    "domainProfileDeclared": "CYCLIC",
    "observedConcyclicity": "CONCYCLIC_ON_DECLARED_CIRCLE",
    "reasonCode": "OPPOSITE_ARCS",
    "details": "Vertices B and D lie on opposite open half-planes of chord line AC."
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
    "angle2Deg": 90,
    "circleSource": "DECLARED_REFERENCE_CIRCLE"
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Same-arc inscribed angle equality is not applicable: vertices lie on opposite arcs of chord AC."
}
```

### 7.5 `INCONCLUSIVE` (`MV-02`, катастрофический сдвиг координат)

```json
{
  "checkId": "MV-02",
  "claimLabel": "PTOLEMY_EQUALITY",
  "status": "INCONCLUSIVE",
  "policy": "REQUIRE_CONCYCLIC",
  "evaluationKind": "THEOREM_INSTANCE_NUMERIC_CHECK",
  "applicability": {
    "theoremPreconditionsSatisfied": false,
    "evaluationAllowed": false,
    "domainProfileDeclared": "CARTESIAN",
    "observedConcyclicity": "INDETERMINATE",
    "reasonCode": "ILL_CONDITIONED_NUMERICS",
    "details": "conditionRatio * Number.EPSILON >= 1e-6."
  },
  "inputs": {
    "vertexOrderIds": ["A", "B", "C", "D"],
    "circleSource": "NONE"
  },
  "evidenceKind": "NUMERIC_CHECK",
  "diagnosticMessage": "Numeric conditioning is too poor for reliable Ptolemy verification."
}
```

---

## 8. `LEGACY_MATHEMATICAL_PRESENTATION_RISKS`

Следующие унаследованные дефекты **намеренно не исправляются** в минимальном Этапе 2.1 (Решение 3), но зафиксированы как обязательный перечень рисков и целей последующей синхронизации:

| # | Риск / Дефект | Файл и строки | Статус | Последствия |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **Тавтологическое вычисление вписанных углов** через `(arcBC + arcCD) / 2` вместо декартовых векторов `atan2(\|u × v\|, u · v)` | `remix2/src/ui/projection/presentationModel.ts:266-284` | `VERIFIED BY CODE` | `∠A + ∠C = 180°` и `∠B + ∠D = 180°` выполняются тождественно даже для невписанного `CARTESIAN`-четырёхугольника. |
| 2 | **Фиктивная окружность `CARTESIAN`** (`center = { id: 'O', x: 0, y: 0 }`, `radius = 160.0`) и вычисление длин сторон через `2 * radius * Math.sin(gapRad / 2)` | `remix2/src/ui/projection/presentationModel.ts:125-126, 160-218` (строка `202`) | `VERIFIED BY CODE` | Искажённые длины сторон и псевдо-радиус в UI для `CARTESIAN`. |
| 3 | **Жёстко заданные `180°`** (`fallback 180` при `N !== 4`, статический текст `= 180.0°`, экспортируемое поле `inscribedOppositeAngleSumDeg: 180.0`) | `presentationModel.ts:286-289`, `EducationPanel.tsx:105-106`, `SummaryTablePanel.tsx:232, 242`, `pgsGateway.ts:291` | `VERIFIED BY CODE` | Ложное утверждение `= 180.0°` даже для треугольника, невписанного `CARTESIAN` или повреждённой фигуры. |
| 4 | **Безусловный вывод `theoremPtolemyMatches`** без проверки `ptolemy.matches` | `remix2/src/ui/panels/EducationPanel.tsx:155` | `VERIFIED BY CODE` | UI всегда показывает «✓ Совпадает / ✓ Matches», даже когда `ptolemy.matches === false`. |
| 5 | **Жёсткий абсолютный допуск `0.01`** для равенства Птолемея | `remix2/src/ui/projection/presentationModel.ts:311` | `VERIFIED BY CODE` | Ложный `PASS` на малых масштабах (`R = 0.01`, см. раздел 6.3) и хрупкость на больших. |
| 6 | **Жёсткий `eps = 1.0` мм в PGS** (и локальный fallback `let radius = 160.0`) при классификации `isConcyclic` во время импорта | `remix2/src/kernel/pgs/pgsGateway.ts:89, 457, 487-491` | `VERIFIED BY CODE` | При малых радиусах (`R = 10` мм) допускается отклонение 10% радиуса; не совпадает с масштабозависимой политикой `MV-01..03`. |
| 7 | **Несогласованность старых показателей с будущим независимым Verification Layer** (`SummaryTablePanel.tsx:257-259` не показывает `residual`/`tolerance` и не различает `NOT_APPLICABLE` / `INCONCLUSIVE`) | `presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx`, `pgsGateway.ts` | `VERIFIED BY CODE` | Пока UI/PGS не синхронизированы, пользователь на экране и импортёр PGS могут видеть противоречивые вердикты относительно headless-слоя `mathematicalVerification.ts`. |

**Компоненты для отдельного последующего пакета синхронизации UI/PGS (после Этапа 2.1):**
1. `remix2/src/ui/projection/presentationModel.ts` — убрать `O=(0,0), R=160` и `2*R*sin(gap/2)` для `CARTESIAN`, убрать fallback `180`, заменить тавтологию и `0.01` результатами `mathematicalVerification.ts`.
2. `remix2/src/ui/panels/EducationPanel.tsx` — убрать жёсткое `= 180.0°` и безусловный `{t.theoremPtolemyMatches}`; отображать все 4 статуса (`PASS / FAIL / NOT_APPLICABLE / INCONCLUSIVE`).
3. `remix2/src/ui/panels/SummaryTablePanel.tsx` — показывать реальные `residual`, `tolerance`, статус и `theoremPreconditionsSatisfied`.
4. `remix2/src/kernel/pgs/pgsGateway.ts` — убрать безусловное `inscribedOppositeAngleSumDeg: 180.0`, заменить фиксированный `eps = 1.0` масштабозависимой проверкой (с учётом обратной совместимости схем паспортов PGS).

---

## 9. Golden Tests (минимальный набор для Этапа 2.1)

| ID | Проверка | Конфигурация | Политика | Ожидаемый результат |
| :--- | :--- | :--- | :--- | :--- |
| GT-01 | `MV-01` | `CYCLIC` квадрат (`0°, 90°, 180°, 270°`, `R = 160`) | `REQUIRE_CONCYCLIC` | Обе пары `PASS`, `residual < 1e-12 rad`, `theoremPreconditionsSatisfied: true` |
| GT-02 | `MV-01` | `CYCLIC` прямоугольник (`20°, 160°, 200°, 340°`, CW и CCW) | `REQUIRE_CONCYCLIC` | Обе пары `PASS` (независимо от ориентации) |
| GT-03 | `MV-01` | `CYCLIC` несимметричный (`10°, 70°, 195°, 310°`) | `REQUIRE_CONCYCLIC` | Обе пары `PASS`, углы ≠ 90° |
| GT-04 | `MV-01` | `CARTESIAN` ромб `60°/120°` | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) |
| GT-05 | `MV-01` | `CARTESIAN` ромб `60°/120°` | `EVALUATE_DIRECT_CLAIM` | `FAIL`, `computedLeft = 120°/240°`, `residual = 60°`, `theoremPreconditionsSatisfied: false` |
| GT-06 | `MV-01` | `CARTESIAN` квадрат (без `referenceCircle`) | `REQUIRE_CONCYCLIC` | `PASS` (`CONCYCLIC_ON_ESTIMATED_CIRCLE`) |
| GT-07 | `MV-01` | Повреждённый `CYCLIC` (вершина D сдвинута off-circle) | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`), без ложного `PASS` |
| GT-08 | `MV-01` | Повреждённый `CYCLIC` (вершина D сдвинута off-circle) | `EVALUATE_DIRECT_CLAIM` | `FAIL` с `theoremPreconditionsSatisfied: false` |
| GT-09 | `MV-02` | `CYCLIC` несимметричный, `R = 160`, диагонали не построены | `REQUIRE_CONCYCLIC` | `PASS`, `diagonalsConstructed: { AC: false, BD: false }` (не блокирует!) |
| GT-10 | `MV-02` | Малый `CARTESIAN` ромб `60°/120°`, сторона `0.01` | `EVALUATE_DIRECT_CLAIM` | **`FAIL`** (регрессия против старого `eps = 0.01`) |
| GT-11 | `MV-02` | Малый `CYCLIC` квадрат, `R = 0.01` | `REQUIRE_CONCYCLIC` | `PASS`, `tolerance.absolute ≈ 4e-13`, `unit: 'length_sq'` |
| GT-12 | `MV-02` | Большой `CYCLIC` прямоугольник, `R = 1e5` | `REQUIRE_CONCYCLIC` | `PASS` с масштабированным допуском `[L²]` |
| GT-13 | `MV-02` | Коллинеарные 4 точки `A–B–C–D` на оси X | обе | `NOT_APPLICABLE` (`DEGENERATE_OR_COLLINEAR`) |
| GT-14 | `MV-02` | Самопересекающийся «бант» `A–C–B–D` на окружности | обе | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) |
| GT-15 | `MV-02` | Вогнутый `CARTESIAN` четырёхугольник | обе | `NOT_APPLICABLE` (`SELF_INTERSECTING_OR_NON_CONVEX`) |
| GT-16 | `MV-02` | Квадрат со стороной `1` в `(1e12, 1e12)` | обе | `INCONCLUSIVE` (`ILL_CONDITIONED_NUMERICS`) |
| GT-17 | `MV-02` | Неконечная координата (`NaN` / `Infinity`) | обе | `INCONCLUSIVE` (`NON_FINITE_COORDINATE`) |
| GT-18 | `MV-02` | `CYCLIC` с некорректным `referenceCircle` (`R = 0` или `R = -5`) | обе | `INCONCLUSIVE` (`INVALID_DECLARED_CIRCLE`) |
| GT-19 | `MV-03` | Две точки на **большой дуге** (`< 90°`) одной хорды | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `MAJOR_ARC`) |
| GT-20 | `MV-03` | Две точки на **малой дуге** (`> 90°`) одной хорды | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `MINOR_ARC`) |
| GT-21 | `MV-03` | Диаметр, `V₁` и `V₂` на **одной** полуокружности | `REQUIRE_CONCYCLIC` | `PASS` (`SAME_ARC`, `SEMICIRCLE`, `90° = 90°`) |
| GT-22 | `MV-03` | Диаметр, `V₁` и `V₂` на **противоположных** полуокружностях | обе | **`NOT_APPLICABLE` (`OPPOSITE_ARCS`)**, без ложного `PASS` |
| GT-23 | `MV-03` | Не-диаметр, `V₁` и `V₂` на противоположных дугах | обе | `NOT_APPLICABLE` (`OPPOSITE_ARCS`) |
| GT-24 | `MV-03` | `CARTESIAN`, `V₂` вне окружности `(P, Q, V₁)`, та же полуплоскость | `REQUIRE_CONCYCLIC` | `NOT_APPLICABLE` (`NOT_CONCYCLIC`) |
| GT-25 | `MV-03` | `CARTESIAN`, `V₂` вне окружности с иным углом, та же полуплоскость | `EVALUATE_DIRECT_CLAIM` | `FAIL`, `arcRelation: 'SAME_HALF_PLANE_NON_CONCYCLIC'`, `theoremPreconditionsSatisfied: false` |
| GT-26 | `MV-03` | `V₁` коллинеарна хорде `PQ` | обе | `NOT_APPLICABLE` (`COLLINEAR_WITH_CHORD`) |
| GT-27 | `MV-01..03` | `N = 3` или `N = 5` без явного выбора 4 вершин | обе | `NOT_APPLICABLE` (`INVALID_VERTEX_COUNT`) |
| GT-28 | `MV-03` | `CYCLIC` алиасы `P0..P3` vs `A..D`; `CARTESIAN` исходные `v.id`; несуществующий ID | `REQUIRE_CONCYCLIC` | Однозначное разрешение; невалидный ID → `NOT_APPLICABLE` (`MISSING_ENTITY_IDS`) |

---

## 10. Точный минимальный список файлов Этапа 2.1 и порядок реализации

### 10.1 Минимальный headless-объём Этапа 2.1 (ровно 3 файла)

| Файл | Действие | Назначение |
| :--- | :--- | :--- |
| `remix2/src/research/mathematicalVerification.ts` | **новый файл** | Чистые функции `verifyOppositeAngles` (`MV-01`), `verifyPtolemy` (`MV-02`), `verifyInscribedAngles` (`MV-03`), типы, проверка обусловленности и согласованные допуски |
| `remix2/src/research/index.ts` | минимальный реэкспорт | Только реэкспорт публичных типов/функций из `mathematicalVerification.ts` (существующий код не менять) |
| `remix2/tests/mathematicalVerification.test.ts` | **новый файл** | Golden Tests `GT-01..GT-28` в памяти (без FS) |

### 10.2 Не изменяются в Этапе 2.1

- `remix2/src/kernel/dag/geometryCore.ts`, `remix2/src/kernel/topology/topologyGuard.ts`, `geometryState.ts`, `validatedCommit.ts`, `commandDispatcher.ts`.
- `remix2/src/research/agentInterface.ts` (экспонирование проверок агенту — отдельный последующий шаг).
- UI и PGS (`presentationModel.ts`, `EducationPanel.tsx`, `SummaryTablePanel.tsx`, `pgsGateway.ts`) — вынесены в отдельный пакет синхронизации (раздел 8).

### 10.3 Порядок реализации Этапа 2.1 (после отдельного разрешения пользователя)

1. Создать `remix2/src/research/mathematicalVerification.ts` (базовые примитивы → оценка обусловленности → проверка выпуклости/вписанности → `MV-01`, `MV-02`, `MV-03`).
2. Добавить минимальный реэкспорт в `remix2/src/research/index.ts`.
3. Создать `remix2/tests/mathematicalVerification.test.ts` с полным набором `GT-01..GT-28`.
4. Выполнить `lint_applet` (`tsc -p remix2/tsconfig.json --noEmit`), `compile_applet`, `npm run build:r2` и safe in-memory suite (FS-тесты и 4 orphan-теста не запускать без отдельного разрешения).

### 10.4 Риски обратной совместимости

- Для существующих контрактов Этапа 1.2 (`AgentExecutionResult`, `PlaneObservation`, `TopologyReport`, `StructuralPassport`, `GeometryStateSnapshot`, `CommandExecutionContext`) риск **нулевой**, так как они не модифицируются.
- Сохраняется чёткое терминологическое разделение: `PlaneObservation.verificationStatus` — структурный статус `TopologyGuard`, а `VerificationCheckResult.status` (`PASS | FAIL | NOT_APPLICABLE | INCONCLUSIVE`) — результат математической численной проверки.
- Временное расхождение между headless-слоем и унаследованными UI/PGS-отображениями зафиксировано в разделе 8 (`LEGACY_MATHEMATICAL_PRESENTATION_RISKS`) и закрывается отдельным разрешённым пакетом.

---

**Статус проверок текущего этапа:** `STRICT READ-ONLY DESIGN` — исходный код и тесты не изменялись, сборка и тесты не запускались (`NOT VERIFIED` для runtime-поведения проектируемого модуля).

**Итоговый статус:** `MATHEMATICAL_VERIFICATION_DESIGN_V2_READY`
