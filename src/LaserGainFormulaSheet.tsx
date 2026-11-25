import { useMemo, useState } from 'react';
import { laserGain, type LaserGainParameters } from './laserGain';
import SceneFormulaDock, { type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formatChipNumber, formatLiveNumber, formatSmartQuantity } from './sceneLiveFormula';

export default function LaserGainFormulaSheet({
  parameters,
  onClose,
  selectedTopicId,
  onSelectTopicId,
}: {
  parameters: LaserGainParameters;
  onClose: () => void;
  selectedTopicId?: string | null;
  onSelectTopicId?: (id: string) => void;
}) {
  const [localSelected, setLocalSelected] = useState('outputIntensity');
  const selected = selectedTopicId ?? localSelected;
  const setSelected = (id: string) => {
    setLocalSelected(id);
    onSelectTopicId?.(id);
  };
  const openPalette = useOpenFormulaPalette();
  const b = useMemo(() => laserGain(parameters), [parameters]);

  const topics: LiveFormulaTopic[] = useMemo(() => {
    const r1 = parameters.firstReflectivityPct / 100;
    const r2 = parameters.secondReflectivityPct / 100;

    return [
      {
        id: 'outputIntensity',
        title: '相对出射光强',
        shortSymbol: 'Iₒᵤₜ/Iₛ',
        question: '透过输出镜耦合出去的激光光强有多大？',
        meaning: '稳态腔内光强乘以输出镜透射率 (1 − R₂) 即得相对出射光强；R₂ 过高会锁死输出，过低又会抬高阈值，存在最佳输出耦合。',
        relationsLatex: [
          String.raw`\frac{I_{\rm out}}{I_s} = (1 - R_2)\max\!\left(0,\ \frac{g_0}{g_{\rm th}} - 1\right)`,
        ],
        liveLatex:
          b.outputIntensity !== null
            ? String.raw`\frac{I_{\rm out}}{I_s} = (1 - ${formatLiveNumber(r2)}) \times ${formatLiveNumber(b.steadyIntensity)} = \mathbf{${formatLiveNumber(b.outputIntensity)}}`
            : String.raw`\text{理想无损腔（}g_{\rm th}=0\text{），无有限稳态输出}`,
        liveNote: b.lossless
          ? '理想无损且双镜全反时阈值增益为 0，不存在有限稳态解。'
          : b.above
            ? `输出镜透射率 T₂ = ${formatChipNumber(100 - parameters.secondReflectivityPct)}%。`
            : '当前未超过阈值，稳态受激输出光强为 0。',
        quantities: [
          { key: 'Iout', symbolLatex: 'I_{\\rm out}/I_s', symbolText: 'Iₒᵤₜ/Iₛ', label: '相对出射光强', valueText: formatChipNumber(b.outputIntensity), unit: '', meaning: '以饱和光强 I_s 归一化的稳态出射光强。', color: '#26836a', isOutput: true },
          { key: 'R2', symbolLatex: 'R_2', symbolText: 'R₂', label: '输出镜反射率', valueText: formatChipNumber(parameters.secondReflectivityPct), unit: '%', meaning: '透射率 1 − R₂ 决定腔内光强有多少耦合输出。', color: '#8a5eac' },
          { key: 'Iss', symbolLatex: 'I/I_s', symbolText: 'I/Iₛ', label: '稳态相对光强', valueText: formatChipNumber(b.steadyIntensity), unit: '', meaning: '腔内稳态循环相对光强。', color: '#357fc6' },
        ],
      },
      {
        id: 'thresholdGain',
        title: '阈值增益',
        shortSymbol: 'gₜₕ',
        question: '增益多大才能刚好抵消腔内与镜面损耗？',
        meaning: '令小信号往返倍率 Q₀ = 1 即可得到起振所需的最小增益 g_th，它等于内部损耗 α 加上双镜透射等效损耗。',
        relationsLatex: [
          String.raw`g_{\rm th} = \alpha + \frac{\ln\!\left(1 / (R_1 R_2)\right)}{2L}`,
        ],
        liveLatex: String.raw`g_{\rm th} = ${formatLiveNumber(parameters.lossPerM)} + \frac{\ln(1/(${formatLiveNumber(r1)}\cdot ${formatLiveNumber(r2)}))}{2\times ${formatLiveNumber(b.lengthM)}} = \mathbf{${formatLiveNumber(b.thresholdGain)}}\ \text{m}^{-1}`,
        liveNote: `当前状态：${b.status}（小信号增益 g₀ = ${formatChipNumber(parameters.smallSignalGain)} m⁻¹）。`,
        quantities: [
          { key: 'gth', symbolLatex: 'g_{\\rm th}', symbolText: 'gₜₕ', label: '阈值增益', valueText: formatChipNumber(b.thresholdGain), unit: 'm⁻¹', meaning: '维持往返净增益为 1 所需的最小增益系数。', color: '#c16b37', isOutput: true },
          { key: 'alpha', symbolLatex: String.raw`\alpha`, symbolText: 'α', label: '内部损耗', valueText: formatChipNumber(parameters.lossPerM), unit: 'm⁻¹', meaning: '介质吸收与散射导致的单位长度损耗。', color: '#c16b37' },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '增益长度', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '单程穿过增益介质的长度（往返计 2L）。', color: '#62748a' },
          { key: 'R1', symbolLatex: 'R_1', symbolText: 'R₁', label: '第一镜反射率', valueText: formatChipNumber(parameters.firstReflectivityPct), unit: '%', meaning: '高反镜反射率。', color: '#357fc6' },
          { key: 'R2', symbolLatex: 'R_2', symbolText: 'R₂', label: '第二镜反射率', valueText: formatChipNumber(parameters.secondReflectivityPct), unit: '%', meaning: '输出耦合镜反射率。', color: '#8a5eac' },
        ],
      },
      {
        id: 'roundTrip',
        title: '小信号往返倍率',
        shortSymbol: 'Q₀',
        question: '微弱自发辐射在腔内往返一圈会被放大还是衰减？',
        meaning: '小信号光场往返经过两次长度 L 的介质与两次腔镜反射后的总光强倍率；仅当 Q₀ > 1 时激光才能起振。',
        relationsLatex: [
          String.raw`Q_0 = R_1 R_2 \exp\!\left[2(g_0 - \alpha)L\right]`,
        ],
        liveLatex: String.raw`Q_0 = ${formatLiveNumber(r1)}\times ${formatLiveNumber(r2)}\times e^{2(${formatLiveNumber(parameters.smallSignalGain)}-${formatLiveNumber(parameters.lossPerM)})\times ${formatLiveNumber(b.lengthM)}} = \mathbf{${formatLiveNumber(b.roundTrip)}\times}`,
        liveNote: b.roundTrip > 1 ? 'Q₀ > 1，腔内微弱光场每往返一圈都会指数放大。' : 'Q₀ ≤ 1，往返损耗大于或等于小信号增益，无法起振。',
        quantities: [
          { key: 'Q0', symbolLatex: 'Q_0', symbolText: 'Q₀', label: '小信号往返倍率', valueText: formatChipNumber(b.roundTrip), unit: '×', meaning: '微弱光强往返一周后的净倍率。', color: '#357fc6', isOutput: true },
          { key: 'g0', symbolLatex: 'g_0', symbolText: 'g₀', label: '小信号增益', valueText: formatChipNumber(parameters.smallSignalGain), unit: 'm⁻¹', meaning: '微弱光强下的单位长度放大系数。', color: '#357fc6' },
          { key: 'alpha', symbolLatex: String.raw`\alpha`, symbolText: 'α', label: '内部损耗', valueText: formatChipNumber(parameters.lossPerM), unit: 'm⁻¹', meaning: '介质单位长度内部损耗。', color: '#c16b37' },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '增益长度', ...formatSmartQuantity(parameters.lengthMm, 'mm'), meaning: '增益介质长度。', color: '#62748a' },
        ],
      },
      {
        id: 'steadyIntensity',
        title: '稳态相对光强',
        shortSymbol: 'I/Iₛ',
        question: '腔内光强最终会稳定在多少倍饱和光强？',
        meaning: '光强上升消耗粒子数反转，使增益下降；当饱和增益恰好降到阈值增益 g_th 时，腔内光强停止增长并达到稳态。',
        relationsLatex: [
          String.raw`\frac{I_{\rm ss}}{I_s} = \max\!\left(0,\ \frac{g_0}{g_{\rm th}} - 1\right)`,
        ],
        liveLatex:
          b.steadyIntensity !== null
            ? String.raw`\frac{I_{\rm ss}}{I_s} = \max\!\left(0,\ \frac{${formatLiveNumber(parameters.smallSignalGain)}}{${formatLiveNumber(b.thresholdGain)}} - 1\right) = \mathbf{${formatLiveNumber(b.steadyIntensity)}}`
            : String.raw`\text{无损腔（}g_{\rm th}=0\text{），无有限稳态光强}`,
        liveNote: b.above ? '超过阈值后，稳态腔内光强随 g₀ / g_th 线性增长。' : '未超过阈值，稳态受激腔内光强为 0。',
        quantities: [
          { key: 'Iss', symbolLatex: 'I/I_s', symbolText: 'I/Iₛ', label: '稳态相对光强', valueText: formatChipNumber(b.steadyIntensity), unit: '', meaning: '腔内稳态光强与饱和光强 I_s 的比值。', color: '#26836a', isOutput: true },
          { key: 'g0', symbolLatex: 'g_0', symbolText: 'g₀', label: '小信号增益', valueText: formatChipNumber(parameters.smallSignalGain), unit: 'm⁻¹', meaning: '未饱和时的增益系数。', color: '#357fc6' },
          { key: 'gth', symbolLatex: 'g_{\\rm th}', symbolText: 'gₜₕ', label: '阈值增益', valueText: formatChipNumber(b.thresholdGain), unit: 'm⁻¹', meaning: '起振所需最小增益。', color: '#c16b37' },
        ],
      },
      {
        id: 'steadyGain',
        title: '增益饱和与稳态增益',
        shortSymbol: 'g',
        question: '增益如何随腔内光强饱和并被钳制？',
        meaning: '均匀加宽介质的增益按 g(s) = g₀ / (1 + s) 随相对光强 s = I / I_s 下降；超过阈值时稳态增益被钳制在 g_th。',
        relationsLatex: [
          String.raw`g(s) = \frac{g_0}{1 + s},\qquad g_{\rm ss} = \min(g_0,\, g_{\rm th})`,
        ],
        liveLatex:
          b.steadyGain !== null
            ? String.raw`g_{\rm ss} = \mathbf{${formatLiveNumber(b.steadyGain)}}\ \text{m}^{-1},\qquad g(${formatLiveNumber(parameters.probeIntensity)}) = ${formatLiveNumber(b.probeGain)}\ \text{m}^{-1}`
            : String.raw`g(${formatLiveNumber(parameters.probeIntensity)}) = \mathbf{${formatLiveNumber(b.probeGain)}}\ \text{m}^{-1}`,
        liveNote: b.above ? '阈值以上出现增益钳制：继续增大泵浦 g₀ 只会提高光强，稳态增益仍等于 g_th。' : '阈值以下腔内几乎无受激辐射，增益保持小信号值 g₀。',
        quantities: [
          { key: 'gss', symbolLatex: 'g_{\\rm ss}', symbolText: 'g', label: '稳态增益', valueText: formatChipNumber(b.steadyGain), unit: 'm⁻¹', meaning: '稳态运转时介质实际的饱和增益。', color: '#357fc6', isOutput: true },
          { key: 'probeG', symbolLatex: 'g(I)', symbolText: 'g(I)', label: '试算增益', valueText: formatChipNumber(b.probeGain), unit: 'm⁻¹', meaning: `相对光强 s = ${formatChipNumber(parameters.probeIntensity)} 处的饱和增益。`, color: '#8a5eac' },
          { key: 'g0', symbolLatex: 'g_0', symbolText: 'g₀', label: '小信号增益', valueText: formatChipNumber(parameters.smallSignalGain), unit: 'm⁻¹', meaning: '光强趋近于 0 时的增益。', color: '#357fc6' },
        ],
      },
      {
        id: 'margin',
        title: '增益余量',
        shortSymbol: 'g₀−gₜₕ',
        question: '当前小信号增益超出阈值多少？',
        meaning: '小信号增益与阈值增益之差 g₀ − g_th 为正表示超过起振阈值，为负表示仍低于阈值。',
        relationsLatex: [
          String.raw`\Delta g = g_0 - g_{\rm th}`,
        ],
        liveLatex: String.raw`g_0 - g_{\rm th} = ${formatLiveNumber(parameters.smallSignalGain)} - ${formatLiveNumber(b.thresholdGain)} = \mathbf{${formatLiveNumber(b.margin)}}\ \text{m}^{-1}`,
        liveNote: b.margin > 0 ? '正余量表示当前处于阈值以上。' : '余量不大于 0，尚未超过起振阈值。',
        quantities: [
          { key: 'margin', symbolLatex: 'g_0 - g_{\\rm th}', symbolText: 'g₀−gₜₕ', label: '增益余量', valueText: formatChipNumber(b.margin), unit: 'm⁻¹', meaning: '小信号增益超出阈值增益的量。', color: '#62748a', isOutput: true },
          { key: 'g0', symbolLatex: 'g_0', symbolText: 'g₀', label: '小信号增益', valueText: formatChipNumber(parameters.smallSignalGain), unit: 'm⁻¹', meaning: '微弱光强下介质的增益系数。', color: '#357fc6' },
          { key: 'gth', symbolLatex: 'g_{\\rm th}', symbolText: 'gₜₕ', label: '阈值增益', valueText: formatChipNumber(b.thresholdGain), unit: 'm⁻¹', meaning: '起振阈值增益系数。', color: '#c16b37' },
        ],
      },
    ];
  }, [parameters, b]);

  return (
    <SceneFormulaDock
      ariaLabel="激光阈值与增益实时公式"
      topics={topics}
      selectedId={selected}
      onSelect={setSelected}
      onClose={onClose}
      onOpenQuickPalette={openPalette ? () => openPalette() : undefined}
      quickPaletteLabel="打开公式速查 ↗"
    />
  );
}
