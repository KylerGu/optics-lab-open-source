import type { ReactNode } from 'react';
import { type OpticsFormula, opticsValues } from './opticsKnowledgeModel';
import { quantityColor } from './scenePresentation';
import type { SceneResult, SceneState } from './sceneRuntime';
import type { LiveFormulaQuantity, LiveFormulaTopic } from './SceneFormulaDock';
import {
  buildOpticsLiveSubstitution,
  formatLiveNumber,
  formatSmartQuantity,
  formulaFieldToSceneQuantity,
  isFiniteNum,
} from './sceneLiveFormula';

export interface BuiltSceneFormulaTopic extends LiveFormulaTopic {
  knowledgeId: string;
}

/** Ordered list of sibling topic IDs emitted for multi-quantity formulas in the live formula dock. */
export const SPLIT_FORMULA_SIBLINGS: Record<string, string[]> = {
  'fresnel-power': ['fresnel-transmittance'],
  'prism-deviation': ['prism-min-deviation'],
  'matrix-imaging': ['matrix-magnification'],
  'pupil-imaging': ['pupil-position'],
  'telescope-angular': ['telescope-afocal-length'],
  'camera-defocus': ['camera-fnumber'],
  'camera-depth': ['camera-depth-far'],
  'camera-sampling': ['camera-pixel-pitch'],
  'single-slit-width': ['single-slit-minimum'],
  'circular-diameter': ['circular-first-dark'],
  'fourier-position': ['fourier-frequency'],
  'crystal-separation': ['crystal-walkoff'],
};

const CLEAN_SYMBOL_MAP: Record<string, string> = {
  lambda: 'λ',
  delta: 'δ',
  reflectance: 'R',
  r1: 'r₁',
  d_A: 'dₐ',
  dA: 'dₐ',
  'ν_N': 'νₙ',
  nu: 'νₙ',
  P_out: 'Pₒᵤₜ',
  Pout: 'Pₒᵤₜ',
  Irel: 'I',
  'I/Imax': 'I/Iₘₐₓ',
  wF: 'wꜰ',
  u_f: 'uᶠ',
  uf: 'uᶠ',
  un: 'uₙ',
  'δs': 'δₛ',
  thetaB: 'θB',
  'θB': 'θB',
};

export function splitFormulaRelations(latex: string): string[] {
  return latex.split(/,\s*\\(?:qquad|quad)\s*|,\s*\\ |\\quad\s*/).filter(Boolean);
}

export function fieldDisplayName(label: string): string {
  return label.replace(/\s+[^\s\p{Script=Han}]+$/u, '').trim() || label;
}

export function fieldSymbolText(field: { key: string; label: string }): string {
  const trailing = field.label.match(/\s+([^\s\p{Script=Han}]+)$/u)?.[1];
  const raw = trailing ?? field.key;
  return CLEAN_SYMBOL_MAP[raw] ?? CLEAN_SYMBOL_MAP[field.key] ?? raw;
}

function fieldMeaningText(
  conditions: string,
  label: string,
  unit: string,
  isOutput: boolean,
): string {
  const name = fieldDisplayName(label);
  const unitNote = unit && unit !== '无量纲' ? `（单位 ${unit}）` : '';
  const roleNote = isOutput ? '本公式直接求出的结果物理量。' : '参与当前计算的条件/输入物理量。';
  return `${name}${unitNote}；${roleNote}${conditions ? ` 适用：${conditions}` : ''}`;
}

function parenIfNeg(value: number, digits = 4): string {
  const s = formatLiveNumber(value, digits);
  return value < 0 ? `(${s})` : s;
}

function refractDeg(n1: number, n2: number, angleDeg: number): number | null {
  let s = (n1 / n2) * Math.sin((angleDeg * Math.PI) / 180);
  if (s > 1 + 1e-12) return null;
  if (Math.abs(Math.abs(s) - 1) < 1e-12) s = Math.sign(s);
  return (Math.asin(Math.max(-1, Math.min(1, s))) * 180) / Math.PI;
}

function metricValue(result: SceneResult | undefined, key: string): number | null {
  const found = result?.metrics.find(m => m.key === key);
  return found ? found.value : null;
}

interface TopicBuildOptions {
  model: string;
  state: SceneState;
  result?: SceneResult;
  activeQuantities?: ReadonlySet<string>;
  onToggleQuantity?: (key: string) => void;
  fieldToQuantity?: (fieldKey: string) => string | null;
  extraContent?: ReactNode;
}

interface RawQuantitySpec {
  key: string;
  label: string;
  symbolLatex?: string;
  symbolText?: string;
  unit: string;
  value: number | undefined;
  isOutput?: boolean;
  optionLabel?: string;
}

function buildQuantityChip(
  spec: RawQuantitySpec,
  conditions: string,
  opts: TopicBuildOptions,
): LiveFormulaQuantity {
  const resolveDiagramKey = (fieldKey: string) =>
    opts.fieldToQuantity ? opts.fieldToQuantity(fieldKey) : formulaFieldToSceneQuantity(opts.model, fieldKey);

  const smart = spec.optionLabel
    ? { valueText: spec.optionLabel, unit: '' }
    : formatSmartQuantity(spec.value, spec.unit);
  const diagramKey = resolveDiagramKey(spec.key);
  const diagramLinked = !!(opts.onToggleQuantity && diagramKey);
  const diagramActive = diagramLinked && !!opts.activeQuantities?.has(diagramKey);
  const isOutput = !!spec.isOutput;

  return {
    key: spec.key,
    symbolLatex: spec.symbolLatex,
    symbolText: spec.symbolLatex ? undefined : spec.symbolText ?? fieldSymbolText(spec),
    label: fieldDisplayName(spec.label),
    valueText: smart.valueText,
    unit: smart.unit,
    meaning: fieldMeaningText(conditions, spec.label, spec.unit, isOutput),
    color: quantityColor(diagramKey ?? spec.key, opts.model),
    isOutput,
    diagramLinked,
    diagramActive,
    onToggleDiagram: diagramLinked ? () => opts.onToggleQuantity!(diagramKey) : undefined,
  };
}

function buildDefaultTopic(
  formula: OpticsFormula,
  vals: Record<string, number>,
  opts: TopicBuildOptions,
): BuiltSceneFormulaTopic {
  const sub = buildOpticsLiveSubstitution(formula, vals);
  const outputKey = sub?.outputKey ?? formula.targets?.[0] ?? formula.fields.at(-1)?.key;
  const outputField = formula.fields.find(f => f.key === outputKey) ?? formula.fields.at(-1);
  const shortSymbol = outputField ? fieldSymbolText(outputField) : undefined;

  const quantities = formula.fields.map(field => {
    const raw = vals[field.key];
    const optionLabel = field.options?.find(o => o.value === raw)?.label;
    return buildQuantityChip(
      {
        key: field.key,
        label: field.label,
        symbolLatex: field.symbol,
        unit: field.unit,
        value: raw,
        isOutput: field.key === outputKey,
        optionLabel,
      },
      formula.conditions,
      opts,
    );
  });

  return {
    id: formula.id,
    knowledgeId: formula.id,
    title: formula.title,
    shortSymbol,
    question: formula.question,
    meaning: formula.meaning,
    relationsLatex: splitFormulaRelations(formula.latex),
    liveLatex: sub?.latex,
    liveNote: sub?.note,
    quantities,
    extraContent: opts.extraContent,
  };
}

/** Expand a single OpticsFormula into 1 (or 2 for multi-quantity formulas) clean single-quantity topics. */
export function expandFormulaToTopics(
  formula: OpticsFormula,
  vals: Record<string, number>,
  opts: TopicBuildOptions,
): BuiltSceneFormulaTopic[] {
  const p = opts.state.parameters;
  const chip = (spec: RawQuantitySpec) => buildQuantityChip(spec, formula.conditions, opts);
  const f = (v: number | undefined | null, d = 4) => formatLiveNumber(v, d);
  const pn = (v: number | undefined | null, d = 4) => (isFiniteNum(v) ? parenIfNeg(v, d) : '—');

  switch (formula.id) {
    case 'fresnel-power': {
      const n1 = vals.n1;
      const n2 = vals.n2;
      const i = vals.i;
      const R = vals.R;
      const T = isFiniteNum(R) ? Math.max(0, 100 - R) : NaN;
      return [
        {
          id: 'fresnel-power',
          knowledgeId: formula.id,
          title: '界面反射率',
          shortSymbol: 'R',
          question: formula.question,
          meaning: '菲涅耳公式分别给出 s、p 偏振的反射功率比例，未偏振光取二者平均；全反射区 R = 100%。',
          relationsLatex: [
            String.raw`R_s=\left(\frac{n_1\cos i-n_2\cos t}{n_1\cos i+n_2\cos t}\right)^2`,
            String.raw`R_p=\left(\frac{n_2\cos i-n_1\cos t}{n_2\cos i+n_1\cos t}\right)^2`,
            String.raw`R=\frac{R_s+R_p}{2}`,
          ],
          liveLatex: isFiniteNum(R)
            ? String.raw`R = \frac{R_s + R_p}{2} = \mathbf{${f(R)}\%}`
            : null,
          liveNote: isFiniteNum(R) && R >= 99.99 ? '当前处于全反射状态，入射能量几乎全部反射。' : undefined,
          quantities: [
            chip({ key: 'n1', label: '入射折射率 n₁', unit: '无量纲', value: n1 }),
            chip({ key: 'n2', label: '透射折射率 n₂', unit: '无量纲', value: n2 }),
            chip({ key: 'i', label: '入射角 i', unit: '°', value: i }),
            chip({ key: 'R', label: '反射功率 R', unit: '%', value: R, isOutput: true }),
          ],
        },
        {
          id: 'fresnel-transmittance',
          knowledgeId: formula.id,
          title: '界面透射率',
          shortSymbol: 'T',
          question: '有多少比例的入射光功率透射进入第二介质？',
          meaning: '无吸收介质界面满足能量守恒，入射功率中未反射的部分全部透射；全反射区 T = 0%。',
          relationsLatex: [String.raw`T = 1 - R`],
          liveLatex: isFiniteNum(R)
            ? String.raw`T = 100\% - ${f(R)}\% = \mathbf{${f(T)}\%}`
            : null,
          liveNote: isFiniteNum(R) && R >= 99.99 ? '当前发生全反射，无向远处传播的透射能量。' : undefined,
          quantities: [
            chip({ key: 'R', label: '反射功率 R', unit: '%', value: R }),
            chip({ key: 'T', label: '透射功率 T', unit: '%', value: T, isOutput: true }),
          ],
        },
      ];
    }

    case 'prism-deviation': {
      const nVal = vals.n;
      const n0 = vals.n0;
      const A = vals.A;
      const deltaMin = vals.delta;
      const i = isFiniteNum(p.angle) ? p.angle : 45;
      let e = metricValue(opts.result, 'exitAngle');
      let deviation = metricValue(opts.result, 'deviation');
      if (e === null && deviation === null && isFiniteNum(nVal) && isFiniteNum(n0) && isFiniteNum(A)) {
        const r1 = refractDeg(n0, nVal, i);
        if (r1 !== null) {
          const r2 = A - r1;
          const exit = refractDeg(nVal, n0, r2);
          if (exit !== null) {
            e = Math.abs(exit);
            deviation = i + exit - A;
          }
        }
      }
      return [
        {
          id: 'prism-deviation',
          knowledgeId: formula.id,
          title: '棱镜偏向角',
          shortSymbol: 'δ',
          question: '光线先后穿过棱镜两斜面后总共偏折了多少度？',
          meaning: '光线经两斜面两次折射，内部折射角满足 r₁ + r₂ = A，总偏向角由入射角、出射角与顶角共同决定。',
          relationsLatex: [String.raw`\delta = i + e - A`, String.raw`r_1 + r_2 = A`],
          liveLatex:
            isFiniteNum(e) && isFiniteNum(deviation)
              ? String.raw`\delta = ${f(i)}^\circ + ${f(e)}^\circ - ${f(A)}^\circ = \mathbf{${f(deviation)}^\circ}`
              : String.raw`\text{当前光路未从第二斜面出射，无有限偏向角 }\delta`,
          liveNote:
            isFiniteNum(e) && isFiniteNum(deviation)
              ? undefined
              : '第一面或第二面发生全反射，或光线打到棱镜底面。',
          quantities: [
            chip({ key: 'i', label: '入射角 i', unit: '°', value: i }),
            chip({ key: 'e', label: '出射角 e', unit: '°', value: e ?? NaN }),
            chip({ key: 'A', label: '顶角 A', unit: '°', value: A }),
            chip({ key: 'deviation', label: '偏向角 δ', unit: '°', value: deviation ?? NaN, isOutput: true }),
          ],
        },
        {
          id: 'prism-min-deviation',
          knowledgeId: formula.id,
          title: '最小偏向角',
          shortSymbol: 'δₛ',
          question: formula.question,
          meaning: '光路左右对称（r₁ = r₂ = A/2）时的偏向角；当 n > n₀ 时即为棱镜的最小偏向角。',
          relationsLatex: [String.raw`\delta_s = 2\arcsin\!\left(\frac{n}{n_0}\sin\frac{A}{2}\right) - A`],
          liveLatex: isFiniteNum(deltaMin)
            ? String.raw`\delta_s = 2\arcsin\!\left(\frac{${f(nVal)}}{${f(n0)}}\sin\frac{${f(A)}^\circ}{2}\right) - ${f(A)}^\circ = \mathbf{${f(deltaMin)}^\circ}`
            : String.raw`\frac{n}{n_0}\sin\frac{${f(A)}^\circ}{2} > 1 \;\Longrightarrow\; \text{无对称出射光路}`,
          liveNote: isFiniteNum(deltaMin)
            ? undefined
            : '当前顶角或折射率使对称光路在第二面发生全反射。',
          quantities: [
            chip({ key: 'n', label: '棱镜折射率 n', unit: '无量纲', value: nVal }),
            chip({ key: 'n0', label: '外介质折射率 n₀', unit: '无量纲', value: n0 }),
            chip({ key: 'A', label: '顶角 A', unit: '°', value: A }),
            chip({ key: 'delta', label: '最小偏向角 δₛ', unit: '°', value: deltaMin, isOutput: true }),
          ],
        },
      ];
    }

    case 'matrix-imaging': {
      const B = vals.B;
      const D = vals.D;
      const v = vals.v;
      const f1 = isFiniteNum(p.f1) ? p.f1 * (p.k1 ?? 1) : 100;
      const f2 = isFiniteNum(p.f2) ? p.f2 * (p.k2 ?? 1) : 100;
      const d = isFiniteNum(p.d) ? p.d : 350;
      const A = 1 - d / f1;
      const C = -1 / f1 - A / f2;
      const mFromResult = metricValue(opts.result, 'm');
      const m = mFromResult ?? (isFiniteNum(v) ? A + v * C : NaN);

      return [
        {
          id: 'matrix-imaging',
          knowledgeId: formula.id,
          title: '系统像距',
          shortSymbol: 'v',
          question: formula.question,
          meaning: '由物平面到末片透镜后的传递矩阵继续传播 v 后需满足 B + vD = 0，由此直接求出最终像面位置。',
          relationsLatex: [
            String.raw`\begin{pmatrix}y_2\\\theta_2\end{pmatrix}=\begin{pmatrix}A&B\\C&D\end{pmatrix}\begin{pmatrix}y_0\\\theta_0\end{pmatrix}`,
            String.raw`v = -\frac{B}{D}`,
          ],
          liveLatex: isFiniteNum(v)
            ? String.raw`v = -\frac{${pn(B)}}{${pn(D)}} = \mathbf{${f(v)}}\ \text{mm}`
            : String.raw`D = ${f(D)} \approx 0 \;\Longrightarrow\; v = -\frac{B}{D} \to \mathbf{\infty}`,
          liveNote: isFiniteNum(v) ? undefined : '出射光线近似平行，最终像在无穷远。',
          quantities: [
            chip({ key: 'B', label: '矩阵系数 B', unit: 'mm', value: B }),
            chip({ key: 'D', label: '矩阵系数 D', unit: '无量纲', value: D }),
            chip({ key: 'v', label: '距末片的像距 v', unit: 'mm', value: v, isOutput: true }),
          ],
        },
        {
          id: 'matrix-magnification',
          knowledgeId: formula.id,
          title: '系统放大率',
          shortSymbol: 'm',
          question: '组合系统的最终像相对物体放大或缩小了多少倍？',
          meaning: '总横向放大率由矩阵元 A、C 与末片像距 v 共同决定；负值表示倒立像，正值表示正立像。',
          relationsLatex: [String.raw`m = A + vC`],
          liveLatex:
            isFiniteNum(v) && isFiniteNum(m)
              ? String.raw`m = ${f(A)} + ${pn(v)}\times ${pn(C)} = \mathbf{${f(m)}\times}`
              : String.raw`v \to \infty \;\Longrightarrow\; \text{最终像在无穷远，无有限横向放大率}`,
          liveNote: isFiniteNum(m)
            ? `${m < 0 ? '倒立' : '正立'} · ${Math.abs(m) > 1.001 ? '放大' : Math.abs(m) < 0.999 ? '缩小' : '等大'}`
            : undefined,
          quantities: [
            chip({ key: 'A', label: '矩阵系数 A', unit: '无量纲', value: A }),
            chip({ key: 'C', label: '矩阵系数 C', unit: 'mm⁻¹', value: C }),
            chip({ key: 'v', label: '距末片的像距 v', unit: 'mm', value: v }),
            chip({ key: 'm', label: '总放大率 m', unit: '无量纲', value: m, isOutput: true }),
          ],
        },
      ];
    }

    case 'pupil-imaging': {
      const focal = vals.f;
      const up = vals.up;
      const Ds = vals.Ds;
      const Dp = vals.Dp;
      const atLens = isFiniteNum(up) && Math.abs(up) < 1e-12;
      const atFocus = isFiniteNum(up) && isFiniteNum(focal) && Math.abs(up - focal) < 1e-12;
      const vp = atLens ? 0 : atFocus ? NaN : (focal * up) / (up - focal);

      return [
        {
          id: 'pupil-imaging',
          knowledgeId: formula.id,
          title: '光瞳直径',
          shortSymbol: 'Dₚ',
          question: '外置光阑经透镜成像后，光瞳像有多大？',
          meaning: '外置光阑经透镜所成的孔径像（入瞳或出瞳）按薄透镜横向放大率缩放；光阑在焦平面时光瞳在无穷远。',
          relationsLatex: [String.raw`D_p = \left|\frac{f}{u_p - f}\right| D_s`],
          liveLatex: atLens
            ? String.raw`u_p = 0 \;\Longrightarrow\; D_p = D_s = \mathbf{${f(Ds)}}\ \text{mm}`
            : atFocus || !isFiniteNum(Dp)
              ? String.raw`u_p = f = ${f(focal)}\ \text{mm} \;\Longrightarrow\; \text{光瞳像位于无穷远}`
              : String.raw`D_p = \left|\frac{${f(focal)}}{${f(up)} - ${f(focal)}}\right|\times ${f(Ds)} = \mathbf{${f(Dp)}}\ \text{mm}`,
          quantities: [
            chip({ key: 'f', label: '焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'up', label: '光阑距透镜 uₚ', unit: 'mm', value: up }),
            chip({ key: 'Ds', label: '外置光阑直径 Dₛ', unit: 'mm', value: Ds }),
            chip({ key: 'Dp', label: '光瞳直径 Dₚ', unit: 'mm', value: atFocus ? NaN : Dp, isOutput: true }),
          ],
        },
        {
          id: 'pupil-position',
          knowledgeId: formula.id,
          title: '光瞳位置',
          shortSymbol: 'vₚ',
          question: formula.question,
          meaning: '外置光阑经透镜所成孔径像的位置；uₚ < f 时成虚像在同侧，uₚ = f 时光瞳像位于无穷远。',
          relationsLatex: [String.raw`v_p = \frac{f u_p}{u_p - f}`],
          liveLatex: atLens
            ? String.raw`u_p = 0 \;\Longrightarrow\; v_p = \mathbf{0}\ \text{mm}`
            : isFiniteNum(vp)
              ? String.raw`v_p = \frac{${f(focal)}\times ${f(up)}}{${f(up)} - ${f(focal)}} = \mathbf{${f(vp)}}\ \text{mm}`
              : String.raw`u_p = f = ${f(focal)}\ \text{mm} \;\Longrightarrow\; v_p \to \mathbf{\infty}`,
          liveNote: atFocus ? '光阑恰位于焦平面，孔径像位于无穷远。' : undefined,
          quantities: [
            chip({ key: 'f', label: '焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'up', label: '光阑距透镜 uₚ', unit: 'mm', value: up }),
            chip({ key: 'vp', label: '光瞳像距 vₚ', unit: 'mm', value: vp, isOutput: true }),
          ],
        },
      ];
    }

    case 'telescope-angular': {
      const fo = vals.fo;
      const fe = vals.fe;
      const M = vals.M;
      const afocalM = isFiniteNum(fo) && isFiniteNum(fe) && Math.abs(fe) > 1e-12 ? -fo / fe : NaN;
      const d0 = isFiniteNum(fo) && isFiniteNum(fe) ? fo + fe : NaN;
      const isAfocal = isFiniteNum(M);
      const shownM = isAfocal ? M : afocalM;

      return [
        {
          id: 'telescope-angular',
          knowledgeId: formula.id,
          title: '无焦角放大率',
          shortSymbol: 'M',
          question: formula.question,
          meaning: '无焦配置下角放大率由物镜与目镜焦距之比决定；会聚目镜给出负值（倒像），发散目镜给出正值（正像）。',
          relationsLatex: [String.raw`M = -\frac{f_o}{f_e}`],
          liveLatex: isFiniteNum(shownM)
            ? String.raw`M = -\frac{${f(fo)}}{${pn(fe)}} = \mathbf{${f(shownM)}\times}`
            : null,
          liveNote: !isAfocal ? '当前两镜间距偏离 d₀ = fₒ + fₑ，此值为对焦（无焦）时的理论角放大率。' : undefined,
          quantities: [
            chip({ key: 'fo', label: '物镜焦距 fₒ', unit: 'mm', value: fo }),
            chip({ key: 'fe', label: '目镜有向焦距 fₑ', unit: 'mm', value: fe }),
            chip({ key: 'M', label: '角放大率 M', unit: '倍', value: shownM, isOutput: true }),
          ],
        },
        {
          id: 'telescope-afocal-length',
          knowledgeId: formula.id,
          title: '平行出射镜距',
          shortSymbol: 'd₀',
          question: '两镜间距设为多少时，远物平行入射光仍平行出射？',
          meaning: '物镜后焦点与目镜前焦点重合时满足无焦条件，所需镜距等于两镜有向焦距之和。',
          relationsLatex: [String.raw`d_0 = f_o + f_e`],
          liveLatex: isFiniteNum(d0)
            ? String.raw`d_0 = ${f(fo)} + ${pn(fe)} = \mathbf{${f(d0)}}\ \text{mm}`
            : null,
          quantities: [
            chip({ key: 'fo', label: '物镜焦距 fₒ', unit: 'mm', value: fo }),
            chip({ key: 'fe', label: '目镜有向焦距 fₑ', unit: 'mm', value: fe }),
            chip({ key: 'd0', label: '平行出射镜距 d₀', unit: 'mm', value: d0, isOutput: true }),
          ],
        },
      ];
    }

    case 'camera-defocus': {
      const a = vals.a;
      const s = vals.s;
      const v = vals.v;
      const c = vals.c;
      const focal = isFiniteNum(p.f) ? p.f : 50;
      const N = isFiniteNum(a) && a > 1e-12 ? focal / a : NaN;

      return [
        {
          id: 'camera-defocus',
          knowledgeId: formula.id,
          title: '离焦弥散圆',
          shortSymbol: 'c',
          question: formula.question,
          meaning: '感光面偏离理想像面时，孔径边缘光线在感光面截出的圆形弥散斑直径；缩小光圈可线性减小几何离焦。',
          relationsLatex: [String.raw`c = a\left|1 - \frac{s}{v}\right|`],
          liveLatex:
            isFiniteNum(v) && isFiniteNum(c)
              ? String.raw`c = ${f(a)}\left|1 - \frac{${f(s)}}{${f(v)}}\right| = \mathbf{${f(c)}}\ \text{mm}`
              : String.raw`\text{当前无有限实像，几何弥散圆未定义}`,
          quantities: [
            chip({ key: 'a', label: '光圈直径 a', unit: 'mm', value: a }),
            chip({ key: 's', label: '感光面距离 s', unit: 'mm', value: s }),
            chip({ key: 'v', label: '有向像距 v', unit: 'mm', value: v }),
            chip({ key: 'c', label: '弥散圆直径 c', unit: 'mm', value: c, isOutput: true }),
          ],
        },
        {
          id: 'camera-fnumber',
          knowledgeId: formula.id,
          title: '光圈数',
          shortSymbol: 'N',
          question: '光圈数（F 数）如何反映镜头焦距与通光孔径的比例？',
          meaning: '光圈数是镜头焦距与光圈直径之比；N 越大，通光孔径相对越小，几何离焦越小但衍射效应越明显。',
          relationsLatex: [String.raw`N = \frac{f}{a}`],
          liveLatex: isFiniteNum(N)
            ? String.raw`N = \frac{${f(focal)}}{${f(a)}} = \mathbf{${f(N)}}`
            : null,
          quantities: [
            chip({ key: 'f', label: '镜头焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'a', label: '光圈直径 a', unit: 'mm', value: a }),
            chip({ key: 'N', label: '光圈数 N', unit: '无量纲', value: N, isOutput: true }),
          ],
        },
      ];
    }

    case 'camera-depth': {
      const focal = vals.f;
      const s = vals.s;
      const a = vals.a;
      const c0 = vals.c0;
      const un = vals.un;
      const uf = vals.uf;

      return [
        {
          id: 'camera-depth',
          knowledgeId: formula.id,
          title: '景深近界',
          shortSymbol: 'uₙ',
          question: '在允许弥散圆内，画面前景最近能清晰到多近？',
          meaning: '像面位于感光面后方且弥散圆恰等于 c₀ 对应的最近清晰物距。',
          relationsLatex: [String.raw`\frac{1}{u_n} = \frac{1}{f} - \frac{1}{s} + \frac{c_0}{a s}`],
          liveLatex: isFiniteNum(un)
            ? String.raw`\frac{1}{u_n} = \frac{1}{${f(focal)}} - \frac{1}{${f(s)}} + \frac{${f(c0)}}{${f(a)}\times ${f(s)}} \;\Longrightarrow\; u_n = \mathbf{${f(un)}}\ \text{mm}`
            : String.raw`\text{当前配置无有限景深近界}`,
          quantities: [
            chip({ key: 'f', label: '镜头焦距 f', unit: 'mm', value: focal }),
            chip({ key: 's', label: '感光面距离 s', unit: 'mm', value: s }),
            chip({ key: 'a', label: '光圈直径 a', unit: 'mm', value: a }),
            chip({ key: 'c0', label: '允许光斑直径 c₀', unit: 'mm', value: c0 }),
            chip({ key: 'un', label: '景深近界 uₙ', unit: 'mm', value: un, isOutput: true }),
          ],
        },
        {
          id: 'camera-depth-far',
          knowledgeId: formula.id,
          title: '景深远界',
          shortSymbol: 'uᶠ',
          question: '在允许弥散圆内，画面背景最远能清晰到多远？',
          meaning: '像面位于感光面前方且弥散圆恰等于 c₀ 对应的最远清晰物距；右端 ≤ 0 时达到超焦距，远界延至无穷远。',
          relationsLatex: [String.raw`\frac{1}{u_f} = \frac{1}{f} - \frac{1}{s} - \frac{c_0}{a s}`],
          liveLatex: isFiniteNum(uf)
            ? String.raw`\frac{1}{u_f} = \frac{1}{${f(focal)}} - \frac{1}{${f(s)}} - \frac{${f(c0)}}{${f(a)}\times ${f(s)}} \;\Longrightarrow\; u_f = \mathbf{${f(uf)}}\ \text{mm}`
            : String.raw`\frac{1}{f} - \frac{1}{s} - \frac{c_0}{a s} \le 0 \;\Longrightarrow\; u_f \to \mathbf{\infty}`,
          liveNote: isFiniteNum(uf) ? undefined : '当前已达超焦距条件，远景深延伸至无穷远。',
          quantities: [
            chip({ key: 'f', label: '镜头焦距 f', unit: 'mm', value: focal }),
            chip({ key: 's', label: '感光面距离 s', unit: 'mm', value: s }),
            chip({ key: 'a', label: '光圈直径 a', unit: 'mm', value: a }),
            chip({ key: 'c0', label: '允许光斑直径 c₀', unit: 'mm', value: c0 }),
            chip({
              key: 'uf',
              label: '景深远界 uᶠ',
              symbolLatex: 'u_f',
              unit: 'mm',
              value: isFiniteNum(uf) ? uf : Infinity,
              isOutput: true,
            }),
          ],
        },
      ];
    }

    case 'camera-sampling': {
      const pixel = vals.p;
      const u = vals.u;
      const s = vals.s;
      const nu = vals.nu;
      const e = vals.e;

      return [
        {
          id: 'camera-sampling',
          knowledgeId: formula.id,
          title: '奈奎斯特频率',
          shortSymbol: 'νₙ',
          question: '传感器像素尺寸决定的空间采样上限是多少？',
          meaning: '两个像素构成一个线对周期，因此采样上限 ν_N = 1/(2p) = 500/p（p 单位 μm）；高于此频率将产生混叠。',
          relationsLatex: [String.raw`\nu_N = \frac{500}{p}`],
          liveLatex: isFiniteNum(nu)
            ? String.raw`\nu_N = \frac{500}{${f(pixel)}} = \mathbf{${f(nu)}}\ \text{lp/mm}`
            : null,
          quantities: [
            chip({ key: 'p', label: '像素尺寸 p', unit: 'μm', value: pixel }),
            chip({ key: 'nu', label: '采样上限 νₙ', symbolLatex: String.raw`\nu_N`, unit: 'lp/mm', value: nu, isOutput: true }),
          ],
        },
        {
          id: 'camera-pixel-pitch',
          knowledgeId: formula.id,
          title: '物方像素尺寸',
          shortSymbol: 'e',
          question: '单个像素投影到物体表面对应多大的物理尺寸？',
          meaning: '由相似三角形比例 u/s 将感光面单像素宽度折算到物方，衡量数字采样在物体上的空间粒度。',
          relationsLatex: [String.raw`e = \frac{p u}{s}`],
          liveLatex: isFiniteNum(e)
            ? String.raw`e = \frac{${f(pixel)}\times ${f(u)}}{${f(s)}} = \mathbf{${f(e)}}\ \mu\text{m}`
            : null,
          quantities: [
            chip({ key: 'p', label: '像素尺寸 p', unit: 'μm', value: pixel }),
            chip({ key: 'u', label: '物距 u', unit: 'mm', value: u }),
            chip({ key: 's', label: '感光面距离 s', unit: 'mm', value: s }),
            chip({ key: 'e', label: '物方像素尺寸 e', unit: 'μm', value: e, isOutput: true }),
          ],
        },
      ];
    }

    case 'single-slit-width': {
      const lambda = vals.lambda;
      const a = vals.a;
      const L = vals.L;
      const w = vals.w;
      const y1 = isFiniteNum(w) ? w / 2 : NaN;

      return [
        {
          id: 'single-slit-width',
          knowledgeId: formula.id,
          title: '中央亮纹宽度',
          shortSymbol: 'w',
          question: formula.question,
          meaning: '中央主极大位于两侧第一级暗纹之间，总宽度为第一暗纹位置的二倍；缝越窄，中央亮纹越宽。',
          relationsLatex: [String.raw`w = 2L\tan\theta_1 \approx \frac{2\lambda L}{a}`],
          liveLatex: isFiniteNum(w)
            ? String.raw`w \approx \frac{2 \times ${f(lambda)}\ \text{nm}\times ${f(L)}\ \text{m}}{${f(a)}\ \text{mm}} = \mathbf{${f(w)}}\ \text{mm}`
            : null,
          quantities: [
            chip({ key: 'lambda', label: '波长 λ', unit: 'nm', value: lambda }),
            chip({ key: 'a', label: '缝宽 a', unit: 'mm', value: a }),
            chip({ key: 'L', label: '屏幕距离 L', unit: 'm', value: L }),
            chip({ key: 'w', label: '中央亮纹宽度 w', unit: 'mm', value: w, isOutput: true }),
          ],
        },
        {
          id: 'single-slit-minimum',
          knowledgeId: formula.id,
          title: '第一暗纹位置',
          shortSymbol: 'y₁',
          question: '中央亮纹边界处的第一级暗纹落在屏上什么位置？',
          meaning: '上下半缝子波光程差恰为半波长时完全相消，满足 a sin θ₁ = λ，在屏上对称落在 ±y₁ 处。',
          relationsLatex: [String.raw`a\sin\theta_1 = \lambda`, String.raw`y_1 = L\tan\theta_1 \approx \frac{\lambda L}{a}`],
          liveLatex: isFiniteNum(y1)
            ? String.raw`y_1 \approx \frac{${f(lambda)}\ \text{nm}\times ${f(L)}\ \text{m}}{${f(a)}\ \text{mm}} = \mathbf{${f(y1)}}\ \text{mm}`
            : null,
          quantities: [
            chip({ key: 'lambda', label: '波长 λ', unit: 'nm', value: lambda }),
            chip({ key: 'a', label: '缝宽 a', unit: 'mm', value: a }),
            chip({ key: 'L', label: '屏幕距离 L', unit: 'm', value: L }),
            chip({ key: 'y1', label: '第一暗纹位置 y₁', unit: 'mm', value: y1, isOutput: true }),
          ],
        },
      ];
    }

    case 'circular-diameter': {
      const lambda = vals.lambda;
      const D = vals.D;
      const focal = vals.f;
      const dA = vals.dA;
      const r1 = isFiniteNum(dA) ? dA / 2 : NaN;

      return [
        {
          id: 'circular-diameter',
          knowledgeId: formula.id,
          title: '艾里斑直径',
          shortSymbol: 'dₐ',
          question: formula.question,
          meaning: '圆孔衍射中央亮斑（第一暗环所围区域）的直径，集中约 84% 能量，圆孔越小艾里斑越大。',
          relationsLatex: [String.raw`d_{\mathrm A} = 2r_1 \approx 2.44\frac{\lambda f}{D}`],
          liveLatex: isFiniteNum(dA)
            ? String.raw`d_{\mathrm A} \approx 2.44 \times \frac{${f(lambda)}\ \text{nm}\times ${f(focal)}\ \text{mm}}{${f(D)}\ \text{mm}} = \mathbf{${f(dA)}}\ \mu\text{m}`
            : null,
          quantities: [
            chip({ key: 'lambda', label: '波长 λ', unit: 'nm', value: lambda }),
            chip({ key: 'D', label: '圆孔直径 D', unit: 'mm', value: D }),
            chip({ key: 'f', label: '透镜焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'dA', label: '艾里斑直径 dₐ', unit: 'μm', value: dA, isOutput: true }),
          ],
        },
        {
          id: 'circular-first-dark',
          knowledgeId: formula.id,
          title: '第一暗环半径',
          shortSymbol: 'r₁',
          question: '围绕中央亮斑的第一级暗环半径有多大？',
          meaning: '对应一阶贝塞尔函数 J₁(u) 的首个正零点 u₁ ≈ 3.8317，系数 3.8317/π ≈ 1.22，也是瑞利分辨判据基准。',
          relationsLatex: [String.raw`r_1 \approx 1.22\frac{\lambda f}{D}`],
          liveLatex: isFiniteNum(r1)
            ? String.raw`r_1 \approx 1.22 \times \frac{${f(lambda)}\ \text{nm}\times ${f(focal)}\ \text{mm}}{${f(D)}\ \text{mm}} = \mathbf{${f(r1)}}\ \mu\text{m}`
            : null,
          quantities: [
            chip({ key: 'lambda', label: '波长 λ', unit: 'nm', value: lambda }),
            chip({ key: 'D', label: '圆孔直径 D', unit: 'mm', value: D }),
            chip({ key: 'f', label: '透镜焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'r1', label: '第一暗环半径 r₁', unit: 'μm', value: r1, isOutput: true }),
          ],
        },
      ];
    }

    case 'fourier-position': {
      const lambda = vals.lambda;
      const d = vals.d;
      const focal = vals.f;
      const x1 = vals.x1;
      const nu0 = isFiniteNum(d) && d > 1e-12 ? 1 / d : NaN;

      return [
        {
          id: 'fourier-position',
          knowledgeId: formula.id,
          title: '一级频谱位置',
          shortSymbol: 'x₁',
          question: formula.question,
          meaning: '周期为 d 的条纹经傅里叶透镜变换后，±1 级频谱点落在后焦面 ±x₁ 处；周期越小，一级频谱越远离中心。',
          relationsLatex: [String.raw`x_1 = \frac{\lambda f}{d}`],
          liveLatex: isFiniteNum(x1)
            ? String.raw`x_1 = \frac{${f(lambda)}\ \text{nm}\times ${f(focal)}\ \text{mm}}{${f(d)}\ \text{mm}} = \mathbf{${f(x1)}}\ \mu\text{m}`
            : null,
          quantities: [
            chip({ key: 'lambda', label: '波长 λ', unit: 'nm', value: lambda }),
            chip({ key: 'd', label: '周期 d', unit: 'mm', value: d }),
            chip({ key: 'f', label: '焦距 f', unit: 'mm', value: focal }),
            chip({ key: 'x1', label: '一级位置 x₁', unit: 'μm', value: x1, isOutput: true }),
          ],
        },
        {
          id: 'fourier-frequency',
          knowledgeId: formula.id,
          title: '条纹空间频率',
          shortSymbol: 'ν₀',
          question: '输入条纹每毫米包含多少个空间周期？',
          meaning: '空间频率是条纹周期的倒数，表征输入光场的疏密程度；一级频谱位置与空间频率成正比。',
          relationsLatex: [String.raw`\nu_0 = \frac{1}{d}`],
          liveLatex: isFiniteNum(nu0)
            ? String.raw`\nu_0 = \frac{1}{${f(d)}\ \text{mm}} = \mathbf{${f(nu0)}}\ \text{mm}^{-1}`
            : null,
          quantities: [
            chip({ key: 'd', label: '周期 d', unit: 'mm', value: d }),
            chip({ key: 'nu0', label: '空间频率 ν₀', unit: 'mm⁻¹', value: nu0, isOutput: true }),
          ],
        },
      ];
    }

    case 'crystal-separation': {
      const no = vals.no;
      const ne = vals.ne;
      const gamma = vals.gamma;
      const L = vals.L;
      const d = vals.d;
      const rad = isFiniteNum(gamma) ? (gamma * Math.PI) / 180 : 0;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const no2 = no * no;
      const ne2 = ne * ne;
      const rawTan = isFiniteNum(no) && isFiniteNum(ne) ? ((ne2 - no2) * s * c) / (ne2 * c * c + no2 * s * s) : NaN;
      const tanRho = isFiniteNum(rawTan) && Math.abs(rawTan) < 1e-12 ? 0 : rawTan;
      const rhoDeg = isFiniteNum(tanRho) ? (Math.atan(tanRho) * 180) / Math.PI : NaN;

      return [
        {
          id: 'crystal-separation',
          knowledgeId: formula.id,
          title: '分束间距',
          shortSymbol: 'd',
          question: formula.question,
          meaning: '正入射单轴晶体后 o 光直行、e 光按走离角偏移，穿过厚度 L 后两束平行出射光的横向距离为 d。',
          relationsLatex: [String.raw`d = L|\tan\rho|`],
          liveLatex:
            isFiniteNum(d) && isFiniteNum(rhoDeg)
              ? String.raw`d = ${f(L)}\ \text{mm}\times |\tan(${f(rhoDeg)}^\circ)| = \mathbf{${f(d)}}\ \text{mm}`
              : null,
          quantities: [
            chip({ key: 'L', label: '晶体厚度 L', unit: 'mm', value: L }),
            chip({ key: 'rho', label: '走离角 ρ', unit: '°', value: rhoDeg }),
            chip({ key: 'd', label: '出射间距 d', unit: 'mm', value: d, isOutput: true }),
          ],
        },
        {
          id: 'crystal-walkoff',
          knowledgeId: formula.id,
          title: '走离角',
          shortSymbol: 'ρ',
          question: 'e 光能量传播方向在晶体内相对波矢偏折了多大角度？',
          meaning: '由 o、e 主折射率与光轴角共同决定；当光轴平行或垂直于入射面（γ = 0° 或 90°）时走离角为零。',
          relationsLatex: [String.raw`\tan\rho = \frac{(n_e^2 - n_o^2)\sin\gamma\cos\gamma}{n_e^2\cos^2\gamma + n_o^2\sin^2\gamma}`],
          liveLatex:
            isFiniteNum(tanRho) && isFiniteNum(rhoDeg)
              ? String.raw`\tan\rho = ${f(tanRho)} \;\Longrightarrow\; \rho = \mathbf{${f(rhoDeg)}^\circ}`
              : null,
          quantities: [
            chip({ key: 'no', label: 'o 光折射率 nₒ', unit: '无量纲', value: no }),
            chip({ key: 'ne', label: 'e 主折射率 nₑ', unit: '无量纲', value: ne }),
            chip({ key: 'gamma', label: '光轴角 γ', unit: '°', value: gamma }),
            chip({ key: 'rho', label: '走离角 ρ', unit: '°', value: rhoDeg, isOutput: true }),
          ],
        },
      ];
    }

    default:
      return [buildDefaultTopic(formula, vals, opts)];
  }
}

export function buildAllSceneTopics(
  formulas: OpticsFormula[],
  valuesByFormula: Record<string, Record<string, number>>,
  opts: TopicBuildOptions,
): BuiltSceneFormulaTopic[] {
  const topics: BuiltSceneFormulaTopic[] = [];
  for (const formula of formulas) {
    const vals = valuesByFormula[formula.id] ?? opticsValues(formula, opts.state, opts.result);
    topics.push(...expandFormulaToTopics(formula, vals, opts));
  }
  return topics;
}

export function expandFormulaIdsWithSplits(formulaIds: string[]): string[] {
  const out: string[] = [];
  for (const id of formulaIds) {
    out.push(id);
    const siblings = SPLIT_FORMULA_SIBLINGS[id];
    if (siblings) out.push(...siblings);
  }
  return out;
}
