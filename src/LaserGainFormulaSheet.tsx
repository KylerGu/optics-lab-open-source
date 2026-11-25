import { useMemo, useState } from 'react';
import { laserGain, type LaserGainParameters } from './laserGain';
import SceneFormulaDock, { type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formatChipNumber, formatLiveNumber } from './sceneLiveFormula';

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
  const [localSelected, setLocalSelected] = useState('threshold');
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
        id: 'threshold',
        title: '激光阈值条件',
        shortSymbol: 'Q₀ · g_th',
        question: '增益多大才能抵消腔内损耗与透射，实现起振？',
        meaning: '小信号往返倍率 Q₀ 大于 1 时微弱光场才能指数放大；令 Q₀ = 1 得到阈值增益 g_th，由内部损耗 α 与两镜反射损耗共同决定。',
        relationsLatex: [
          String.raw`Q_0 = R_1 R_2 \exp\!\left[2(g_0 - \alpha)L\right],\qquad g_{\rm th} = \alpha + \frac{\ln(1/(R_1 R_2))}{2L}`,
        ],
        liveLatex: String.raw`g_{\rm th} = ${formatLiveNumber(parameters.lossPerM)} + \frac{\ln(1/(${formatLiveNumber(r1)}\cdot ${formatLiveNumber(r2)}))}{2\times ${formatLiveNumber(b.lengthM)}} = \mathbf{${formatLiveNumber(b.thresholdGain)}}\ \text{m}^{-1},\quad Q_0 = \mathbf{${formatLiveNumber(b.roundTrip)}\times}`,
        liveNote: `当前状态：${b.status}（g₀ = ${formatChipNumber(parameters.smallSignalGain)} m⁻¹ vs. g_th = ${formatChipNumber(b.thresholdGain)} m⁻¹）。`,
        quantities: [
          { key: 'g0', symbolLatex: 'g_0', symbolText: 'g₀', label: '小信号增益', valueText: formatChipNumber(parameters.smallSignalGain), unit: 'm⁻¹', meaning: '微弱光强下介质单位长度的放大系数。', color: '#357fc6' },
          { key: 'alpha', symbolLatex: String.raw`\alpha`, symbolText: 'α', label: '内部损耗', valueText: formatChipNumber(parameters.lossPerM), unit: 'm⁻¹', meaning: '介质吸收与散射导致的单位长度损耗系数。', color: '#c16b37' },
          { key: 'L', symbolLatex: 'L', symbolText: 'L', label: '增益长度', valueText: formatChipNumber(parameters.lengthMm), unit: 'mm', meaning: '单程穿过增益介质的长度（往返计 2L）。', color: '#62748a' },
          { key: 'gth', symbolLatex: 'g_{\\rm th}', symbolText: 'g_th', label: '阈值增益', valueText: formatChipNumber(b.thresholdGain), unit: 'm⁻¹', meaning: '恰好维持往返倍率 Q₀ = 1 所需的最小增益。', color: '#8a5eac', isOutput: true },
          { key: 'Q0', symbolLatex: 'Q_0', symbolText: 'Q₀', label: '小信号往返倍率', valueText: formatChipNumber(b.roundTrip), unit: '×', meaning: '微弱光往返一周后的强度倍率；> 1 时具备起振条件。', color: '#26836a', isOutput: true },
        ],
      },
      {
        id: 'saturation',
        title: '增益饱和与稳态输出',
        shortSymbol: 'g(s) · I_out',
        question: '光强为什么不会无限放大，最终稳定在哪里？',
        meaning: '光强增大消耗激发态粒子使增益下降，直到饱和增益恰好被钳制在阈值增益 g_th，从而确定稳态腔内光强与出射光强。',
        relationsLatex: [
          String.raw`g(s) = \frac{g_0}{1+s},\qquad \frac{I_{\rm out}}{I_s} = (1 - R_2)\max\!\left(0,\ \frac{g_0}{g_{\rm th}} - 1\right)`,
        ],
        liveLatex:
          b.outputIntensity !== null
            ? String.raw`\frac{I_{\rm ss}}{I_s} = \mathbf{${formatLiveNumber(b.steadyIntensity)}},\qquad \frac{I_{\rm out}}{I_s} = (1-${formatLiveNumber(r2)})\times ${formatLiveNumber(b.steadyIntensity)} = \mathbf{${formatLiveNumber(b.outputIntensity)}}`
            : String.raw`\text{理想无损腔（}g_{\rm th}=0\text{），无有限稳态输出}`,
        liveNote: b.above
          ? `阈值以上：稳态增益被钳制在 g_ss = g_th = ${formatChipNumber(b.steadyGain)} m⁻¹。`
          : '当前未超过阈值，稳态受激输出光强为 0。',
        quantities: [
          { key: 'R2', symbolLatex: 'R_2', symbolText: 'R₂', label: '输出镜反射率', valueText: formatChipNumber(parameters.secondReflectivityPct), unit: '%', meaning: '透射率 1 − R₂ 决定有多少腔内光能耦合输出。', color: '#8a5eac' },
          { key: 'Iss', symbolLatex: 'I_{\\rm ss}/I_s', symbolText: 'I_ss/I_s', label: '稳态腔内光强', valueText: formatChipNumber(b.steadyIntensity), unit: '', meaning: '以饱和光强 I_s 为基准的稳态腔内光强。', color: '#357fc6', isOutput: true },
          { key: 'Iout', symbolLatex: 'I_{\\rm out}/I_s', symbolText: 'I_out/I_s', label: '相对出射光强', valueText: formatChipNumber(b.outputIntensity), unit: '', meaning: '透过输出镜后的相对激光输出光强。', color: '#26836a', isOutput: true },
          { key: 'probeG', symbolLatex: 'g(s)', symbolText: 'g(s)', label: '试算饱和增益', valueText: formatChipNumber(b.probeGain), unit: 'm⁻¹', meaning: `在试算光强 s = ${formatChipNumber(parameters.probeIntensity)} 处的饱和增益。`, color: '#c16b37' },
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
