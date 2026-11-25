import { useMemo, useState } from 'react';
import { resonator, type ResonatorParameters } from './resonator';
import SceneFormulaDock, { type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formatChipNumber, formatLiveNumber, formatSmartQuantity } from './sceneLiveFormula';

export default function ResonatorFormulaSheet({
  parameters,
  onClose,
  selectedTopicId,
  onSelectTopicId,
}: {
  parameters: ResonatorParameters;
  onClose: () => void;
  selectedTopicId?: string | null;
  onSelectTopicId?: (id: string) => void;
}) {
  const [localSelected, setLocalSelected] = useState('stability');
  const selected = selectedTopicId ?? localSelected;
  const setSelected = (id: string) => {
    setLocalSelected(id);
    onSelectTopicId?.(id);
  };
  const openPalette = useOpenFormulaPalette();
  const b = useMemo(() => resonator(parameters), [parameters]);

  const topics: LiveFormulaTopic[] = useMemo(() => {
    const r1Text = parameters.firstKind === 0 ? '∞' : formatChipNumber(parameters.firstKind * parameters.firstRadiusMm);
    const r2Text = parameters.secondKind === 0 ? '∞' : formatChipNumber(parameters.secondKind * parameters.secondRadiusMm);
    const r1Tex = parameters.firstKind === 0 ? String.raw`\infty` : formatLiveNumber(parameters.firstKind * parameters.firstRadiusMm);
    const r2Tex = parameters.secondKind === 0 ? String.raw`\infty` : formatLiveNumber(parameters.secondKind * parameters.secondRadiusMm);

    return [
      {
        id: 'stability',
        title: '两镜腔稳定条件',
        shortSymbol: 'g₁ · g₂',
        question: '光线往返多次后会被腔约束还是逸出？',
        meaning: '由腔长 L 与两面腔镜曲率半径 R₁、R₂ 计算稳定因子 g₁、g₂；当且仅当 0 < g₁g₂ < 1 时谐振腔严格稳定。',
        relationsLatex: [
          String.raw`g_1 = 1 - \frac{L}{R_1},\quad g_2 = 1 - \frac{L}{R_2},\qquad 0 < g_1 g_2 < 1`,
        ],
        liveLatex: String.raw`g_1 = 1 - \frac{${formatLiveNumber(parameters.lengthMm)}}{${r1Tex}} = ${formatLiveNumber(b.g1)},\quad g_2 = 1 - \frac{${formatLiveNumber(parameters.lengthMm)}}{${r2Tex}} = ${formatLiveNumber(b.g2)} \;\Longrightarrow\; g_1g_2 = \mathbf{${formatLiveNumber(b.product)}}`,
        liveNote: `当前腔状态：${b.status}${b.stable ? '（满足 0 < g₁g₂ < 1，支持有限基模）' : b.confocal ? '（g₁ = g₂ = 0，取对称共焦解）' : '（不满足稳定条件，无自再现高斯束）'}。`,
        quantities: [
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '腔长', valueText: formatChipNumber(parameters.lengthMm), unit: 'mm', meaning: '两腔镜之间的轴向间距。', color: '#62748a' },
          { key: 'R1', symbolLatex: 'R_1', symbolText: 'R₁', label: '第一镜曲率半径', valueText: r1Text, unit: parameters.firstKind === 0 ? '' : 'mm', meaning: '凹面镜取正，凸面镜取负，平面镜为 ∞。', color: '#357fc6' },
          { key: 'R2', symbolLatex: 'R_2', symbolText: 'R₂', label: '第二镜曲率半径', valueText: r2Text, unit: parameters.secondKind === 0 ? '' : 'mm', meaning: '第二面腔镜的有向曲率半径。', color: '#8a5eac' },
          { key: 'g1', symbolLatex: 'g_1', symbolText: 'g₁', label: '第一镜稳定因子', valueText: formatChipNumber(b.g1), unit: '', meaning: 'g₁ = 1 − L / R₁。', color: '#357fc6', isOutput: true },
          { key: 'g2', symbolLatex: 'g_2', symbolText: 'g₂', label: '第二镜稳定因子', valueText: formatChipNumber(b.g2), unit: '', meaning: 'g₂ = 1 − L / R₂。', color: '#8a5eac', isOutput: true },
          { key: 'prod', symbolLatex: 'g_1 g_2', symbolText: 'g₁g₂', label: '稳定乘积', valueText: formatChipNumber(b.product), unit: '', meaning: '位于 (0, 1) 内为稳定腔，等于 0 或 1 为边界。', color: '#26836a', isOutput: true },
        ],
      },
      {
        id: 'mode',
        title: '腔内高斯基模',
        shortSymbol: 'z₀ · zᵣ · w₀',
        question: '稳定腔自再现的高斯束腰在哪里、有多细？',
        meaning: '稳定腔内基模的束腰位置 z₀ 和瑞利长度 z_R 完全由几何结构决定，不能独立拖动，光束在两镜面上波前曲率恰好贴合镜面。',
        relationsLatex: [
          String.raw`z_0 = \frac{Lg_2(1-g_1)}{g_1+g_2-2g_1g_2},\qquad w_0 = \sqrt{\frac{\lambda z_R}{\pi}}`,
        ],
        liveLatex: b.mode
          ? String.raw`z_0 = \mathbf{${formatLiveNumber(b.mode.waistPositionMm)}}\ \text{mm},\quad z_R = \mathbf{${formatLiveNumber(b.mode.rayleighMm)}}\ \text{mm},\quad w_0 = \mathbf{${formatLiveNumber(b.mode.waistMm)}}\ \text{mm}`
          : String.raw`\text{当前腔不稳定（}g_1g_2 = ${formatLiveNumber(b.product)}\text{），无有限高斯基模}`,
        liveNote: b.mode
          ? `两镜处光斑半径：w₁ = ${formatChipNumber(b.mode.firstSpotMm)} mm，w₂ = ${formatChipNumber(b.mode.secondSpotMm)} mm。`
          : '可点击左侧「调到稳定」或调节镜距 L 回到稳定区。',
        quantities: [
          { key: 'z0', symbolLatex: 'z_0', symbolText: 'z₀', label: '腔内束腰位置', ...formatSmartQuantity(b.mode?.waistPositionMm, 'mm'), meaning: '相对第一面镜（z = 0）的束腰坐标。', color: '#c16b37', isOutput: true },
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '基模束腰半径', ...formatSmartQuantity(b.mode?.waistMm, 'mm'), meaning: '腔内高斯基模最细处的 1/e² 半径。', color: '#c16b37', isOutput: true },
          { key: 'zR', symbolLatex: 'z_R', symbolText: 'z_R', label: '瑞利长度', ...formatSmartQuantity(b.mode?.rayleighMm, 'mm'), meaning: '基模瑞利长度，由腔几何唯一确定。', color: '#357fc6', isOutput: true },
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察面光斑半径', ...formatSmartQuantity(b.observationRadiusMm, 'mm'), meaning: '当前观察位置 z 处的腔内光斑半径。', color: '#26836a', isOutput: true },
        ],
      },
    ];
  }, [parameters, b]);

  return (
    <SceneFormulaDock
      ariaLabel="两镜谐振腔实时公式"
      topics={topics}
      selectedId={selected}
      onSelect={setSelected}
      onClose={onClose}
      onOpenQuickPalette={openPalette ? () => openPalette({ formulaId: 'rayleigh' }) : undefined}
      quickPaletteLabel="打开公式速查 ↗"
    />
  );
}
