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
    const w0Q = formatSmartQuantity(b.mode?.waistMm, 'mm');
    const z0Q = formatSmartQuantity(b.mode?.waistPositionMm, 'mm');
    const zRQ = formatSmartQuantity(b.mode?.rayleighMm, 'mm');
    const w1Q = formatSmartQuantity(b.mode?.firstSpotMm, 'mm');
    const w2Q = formatSmartQuantity(b.mode?.secondSpotMm, 'mm');
    const wObsQ = formatSmartQuantity(b.observationRadiusMm, 'mm');

    return [
      {
        id: 'stability',
        title: '稳定乘积',
        shortSymbol: 'g₁g₂',
        question: '光线往返多次后会被腔约束还是逸出？',
        meaning: '由腔长 L 与两面腔镜曲率半径 R₁、R₂ 计算稳定因子 g₁、g₂；当且仅当 0 < g₁g₂ < 1 时谐振腔严格稳定。',
        relationsLatex: [
          String.raw`g_1 = 1 - \frac{L}{R_1},\quad g_2 = 1 - \frac{L}{R_2},\qquad 0 < g_1 g_2 < 1`,
        ],
        liveLatex: String.raw`g_1 = 1 - \frac{${formatLiveNumber(parameters.lengthMm)}}{${r1Tex}} = ${formatLiveNumber(b.g1)},\quad g_2 = 1 - \frac{${formatLiveNumber(parameters.lengthMm)}}{${r2Tex}} = ${formatLiveNumber(b.g2)} \;\Longrightarrow\; g_1g_2 = \mathbf{${formatLiveNumber(b.product)}}`,
        liveNote: `当前腔状态：${b.status}${b.stable ? '（满足 0 < g₁g₂ < 1，支持有限基模）' : b.confocal ? '（g₁ = g₂ = 0，取对称共焦解）' : '（不满足稳定条件，无自再现高斯束）'}。`,
        quantities: [
          { key: 'prod', symbolLatex: 'g_1 g_2', symbolText: 'g₁g₂', label: '稳定乘积', valueText: formatChipNumber(b.product), unit: '', meaning: '位于 (0, 1) 内为稳定腔，等于 0 或 1 为边界。', color: '#26836a', isOutput: true },
          { key: 'g1', symbolLatex: 'g_1', symbolText: 'g₁', label: '第一镜稳定因子', valueText: formatChipNumber(b.g1), unit: '', meaning: 'g₁ = 1 − L / R₁。', color: '#357fc6' },
          { key: 'g2', symbolLatex: 'g_2', symbolText: 'g₂', label: '第二镜稳定因子', valueText: formatChipNumber(b.g2), unit: '', meaning: 'g₂ = 1 − L / R₂。', color: '#8a5eac' },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '腔长', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '两腔镜之间的轴向间距。', color: '#62748a' },
          { key: 'R1', symbolLatex: 'R_1', symbolText: 'R₁', label: '第一镜曲率半径', valueText: r1Text, unit: parameters.firstKind === 0 ? '' : 'mm', meaning: '凹面镜取正，凸面镜取负，平面镜为 ∞。', color: '#357fc6' },
          { key: 'R2', symbolLatex: 'R_2', symbolText: 'R₂', label: '第二镜曲率半径', valueText: r2Text, unit: parameters.secondKind === 0 ? '' : 'mm', meaning: '第二面腔镜的有向曲率半径。', color: '#8a5eac' },
        ],
      },
      {
        id: 'waistRadius',
        title: '基模束腰半径',
        shortSymbol: 'w₀',
        question: '稳定腔自再现的高斯束腰有多细？',
        meaning: '稳定腔内基模的瑞利长度 z_R 与束腰半径 w₀ 完全由腔几何结构与波长唯一决定。',
        relationsLatex: [
          String.raw`w_0 = \sqrt{\frac{\lambda z_R}{\pi}},\qquad z_R = \frac{L\sqrt{g_1 g_2(1 - g_1 g_2)}}{|g_1 + g_2 - 2g_1 g_2|}`,
        ],
        liveLatex: b.mode
          ? String.raw`z_R = ${zRQ.valueText}\ \text{${zRQ.unit}} \;\Longrightarrow\; w_0 = \mathbf{${w0Q.valueText}\ \text{${w0Q.unit}}}`
          : String.raw`\text{当前腔不稳定（}g_1g_2 = ${formatLiveNumber(b.product)}\text{），无有限基模}`,
        liveNote: b.mode ? '光束在两镜面处的波前曲率恰好贴合镜面曲率。' : '可点击左侧「调到稳定」回到稳定区。',
        quantities: [
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '束腰半径', ...w0Q, meaning: '腔内高斯基模最细处的 1/e² 半径。', color: '#8a5eac', isOutput: true },
          { key: 'zR', symbolLatex: 'z_R', symbolText: 'zᵣ', label: '瑞利长度', ...zRQ, meaning: '基模瑞利长度，由腔长和 g 因子确定。', color: '#357fc6' },
          { key: 'lambda', symbolLatex: String.raw`\lambda`, symbolText: 'λ', label: '波长', ...formatSmartQuantity(parameters.wavelengthNm, 'nm'), meaning: '腔内激光波长。', color: '#357fc6' },
        ],
      },
      {
        id: 'waistPosition',
        title: '腔内束腰位置',
        shortSymbol: 'z₀',
        question: '稳定腔基模的束腰落在腔内什么位置？',
        meaning: '束腰坐标 z₀ 相对第一面腔镜（z = 0）量测，完全由腔长 L 与 g₁、g₂ 的比值决定，不能独立拖动。',
        relationsLatex: [
          String.raw`z_0 = \frac{L\,g_2(1 - g_1)}{g_1 + g_2 - 2g_1 g_2}`,
        ],
        liveLatex: b.mode
          ? String.raw`z_0 = \mathbf{${z0Q.valueText}\ \text{${z0Q.unit}}}`
          : String.raw`\text{当前腔不稳定，无自再现束腰位置}`,
        liveNote: b.mode
          ? (b.mode.waistInside ? `束腰位于腔内，距第一镜 ${z0Q.valueText} ${z0Q.unit}。` : '束腰位于腔外延拓位置。')
          : '可调节腔长 L 或镜面曲率回到稳定区。',
        quantities: [
          { key: 'z0', symbolLatex: 'z_0', symbolText: 'z₀', label: '束腰位置', ...z0Q, meaning: '相对第一面镜（z = 0）的束腰轴向坐标。', color: '#8a5eac', isOutput: true },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '腔长', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '两腔镜间距。', color: '#62748a' },
          { key: 'g1', symbolLatex: 'g_1', symbolText: 'g₁', label: '第一镜稳定因子', valueText: formatChipNumber(b.g1), unit: '', meaning: 'g₁ = 1 − L / R₁。', color: '#357fc6' },
          { key: 'g2', symbolLatex: 'g_2', symbolText: 'g₂', label: '第二镜稳定因子', valueText: formatChipNumber(b.g2), unit: '', meaning: 'g₂ = 1 − L / R₂。', color: '#8a5eac' },
        ],
      },
      {
        id: 'firstSpot',
        title: '第一镜处半径',
        shortSymbol: 'w₁',
        question: '基模在第一面腔镜上的光斑有多大？',
        meaning: '将第一镜位置 z = 0 代入腔内基模包络，可等价写作由腔长 L 与稳定因子 g₁、g₂ 直接表达的镜面光斑公式。',
        relationsLatex: [
          String.raw`w_1 = \sqrt{\frac{\lambda L}{\pi}\sqrt{\frac{g_2}{g_1(1 - g_1 g_2)}}}`,
        ],
        liveLatex: b.mode
          ? String.raw`w_1 = \mathbf{${w1Q.valueText}\ \text{${w1Q.unit}}}`
          : String.raw`\text{当前腔不稳定，无有限镜面光斑}`,
        liveNote: b.mode ? `同时满足 w₁ = w₀ √[1 + (z₀ / z_R)²]。` : undefined,
        quantities: [
          { key: 'w1', symbolLatex: 'w_1', symbolText: 'w₁', label: '第一镜处半径', ...w1Q, meaning: '基模打在第一面腔镜（z = 0）上的 1/e² 半径。', color: '#357fc6', isOutput: true },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '腔长', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '两腔镜轴向间距。', color: '#62748a' },
          { key: 'g1', symbolLatex: 'g_1', symbolText: 'g₁', label: '第一镜稳定因子', valueText: formatChipNumber(b.g1), unit: '', meaning: 'g₁ = 1 − L / R₁。', color: '#357fc6' },
          { key: 'g2', symbolLatex: 'g_2', symbolText: 'g₂', label: '第二镜稳定因子', valueText: formatChipNumber(b.g2), unit: '', meaning: 'g₂ = 1 − L / R₂。', color: '#8a5eac' },
        ],
      },
      {
        id: 'secondSpot',
        title: '第二镜处半径',
        shortSymbol: 'w₂',
        question: '基模在第二面腔镜上的光斑有多大？',
        meaning: '由对称性交换 g₁ 与 g₂，即得第二面腔镜（z = L）上的基模光斑半径 w₂。',
        relationsLatex: [
          String.raw`w_2 = \sqrt{\frac{\lambda L}{\pi}\sqrt{\frac{g_1}{g_2(1 - g_1 g_2)}}}`,
        ],
        liveLatex: b.mode
          ? String.raw`w_2 = \mathbf{${w2Q.valueText}\ \text{${w2Q.unit}}}`
          : String.raw`\text{当前腔不稳定，无有限镜面光斑}`,
        liveNote: b.mode ? `同时满足 w₂ = w₀ √[1 + ((L − z₀) / z_R)²]。` : undefined,
        quantities: [
          { key: 'w2', symbolLatex: 'w_2', symbolText: 'w₂', label: '第二镜处半径', ...w2Q, meaning: '基模打在第二面腔镜（z = L）上的 1/e² 半径。', color: '#8a5eac', isOutput: true },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '腔长', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '两腔镜轴向间距。', color: '#62748a' },
          { key: 'g1', symbolLatex: 'g_1', symbolText: 'g₁', label: '第一镜稳定因子', valueText: formatChipNumber(b.g1), unit: '', meaning: 'g₁ = 1 − L / R₁。', color: '#357fc6' },
          { key: 'g2', symbolLatex: 'g_2', symbolText: 'g₂', label: '第二镜稳定因子', valueText: formatChipNumber(b.g2), unit: '', meaning: 'g₂ = 1 − L / R₂。', color: '#8a5eac' },
        ],
      },
      {
        id: 'observationRadius',
        title: '观察光斑半径',
        shortSymbol: 'w(z)',
        question: '腔内任意观察面 z 处的光斑有多大？',
        meaning: '在两镜之间（0 ≤ z ≤ L），腔内基模按束腰 w₀ 与瑞利长度 z_R 的双曲线规律展开。',
        relationsLatex: [
          String.raw`w(z) = w_0\sqrt{1 + \left(\frac{z - z_0}{z_R}\right)^2}`,
        ],
        liveLatex: b.observationRadiusMm !== null
          ? String.raw`w(z=${formatLiveNumber(parameters.observationMm)}\ \text{mm}) = \mathbf{${wObsQ.valueText}\ \text{${wObsQ.unit}}}`
          : String.raw`\text{${!b.observationInside ? '观察面在腔外，无腔内光斑' : '当前无稳定腔内光斑'}}`,
        liveNote: b.observationRadiusMm !== null && b.mode ? `观察面距束腰 |z − z₀| = ${formatChipNumber(Math.abs(parameters.observationMm - b.mode.waistPositionMm))} mm。` : undefined,
        quantities: [
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察光斑半径', ...wObsQ, meaning: '当前观察位置 z 处的腔内基模光斑半径。', color: '#26836a', isOutput: true },
          { key: 'zObs', symbolLatex: 'z', symbolText: 'z', label: '观察位置', ...formatSmartQuantity(parameters.observationMm, 'mm'), meaning: '观察平面轴向位置。', color: '#26836a' },
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '束腰半径', ...w0Q, meaning: '基模束腰半径。', color: '#8a5eac' },
          { key: 'z0', symbolLatex: 'z_0', symbolText: 'z₀', label: '束腰位置', ...z0Q, meaning: '基模束腰坐标。', color: '#8a5eac' },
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
