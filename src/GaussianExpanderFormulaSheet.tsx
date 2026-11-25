import { useMemo, useState } from 'react';
import { collimatedPosition, gaussianExpander, type ExpanderParameters } from './gaussianExpander';
import SceneFormulaDock, { type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formatChipNumber, formatLiveNumber, formatSmartQuantity } from './sceneLiveFormula';

export default function GaussianExpanderFormulaSheet({
  parameters,
  onClose,
  selectedTopicId,
  onSelectTopicId,
}: {
  parameters: ExpanderParameters;
  onClose: () => void;
  selectedTopicId?: string | null;
  onSelectTopicId?: (id: string) => void;
}) {
  const [localSelected, setLocalSelected] = useState('magnification');
  const selected = selectedTopicId ?? localSelected;
  const setSelected = (id: string) => {
    setLocalSelected(id);
    onSelectTopicId?.(id);
  };
  const openPalette = useOpenFormulaPalette();
  const b = useMemo(() => gaussianExpander(parameters), [parameters]);
  const col = useMemo(() => collimatedPosition(parameters), [parameters]);

  const topics: LiveFormulaTopic[] = useMemo(() => {
    const f1Signed = parameters.firstKind * parameters.firstFocalMm;
    const f2 = parameters.secondFocalMm;
    const idealSpacing = f1Signed + f2;
    const w1Q = formatSmartQuantity(b.firstRadiusMm, 'mm');
    const w2Q = formatSmartQuantity(b.secondRadiusMm, 'mm');
    const divOutQ = formatSmartQuantity(b.divergenceMrad, 'mrad');
    const divInQ = formatSmartQuantity(b.input.divergenceMrad, 'mrad');
    const obsQ = formatSmartQuantity(b.observationRadiusMm, 'mm');
    const wOutQ = formatSmartQuantity(b.output.waistMm, 'mm');

    return [
      {
        id: 'magnification',
        title: '实际扩束倍率',
        shortSymbol: 'M',
        question: '两片透镜实际把光斑放大了多少倍？',
        meaning: '有限高斯光束的实际扩束倍率按第二镜与第一镜处的光斑半径之比 w₂ / w₁ 计算；严格无焦共焦（d = f₁ + f₂）且忽略衍射时趋近名义倍率 |f₂ / f₁|。',
        relationsLatex: [
          String.raw`M = \frac{w_2}{w_1}\qquad \left(\text{无焦理想参照 } M_0 = \left|\frac{f_2}{f_1}\right|\right)`,
        ],
        liveLatex: String.raw`M = \frac{${formatLiveNumber(b.secondRadiusMm)}}{${formatLiveNumber(b.firstRadiusMm)}} = \mathbf{${formatLiveNumber(b.expansion)}\times}\quad \left(\left|\frac{f_2}{f_1}\right| = ${formatLiveNumber(b.nominalExpansion)}\times\right)`,
        liveNote: `当前镜距 d = ${formatChipNumber(b.spacingMm)} mm（无焦参考 f₁ + f₂ = ${formatChipNumber(idealSpacing)} mm）· 状态：${b.status}。`,
        quantities: [
          { key: 'M', symbolLatex: 'M', symbolText: 'M', label: '实际扩束倍率', valueText: formatChipNumber(b.expansion), unit: '×', meaning: '第二镜处光斑半径除以第一镜处光斑半径 w₂ / w₁。', color: '#8a5eac', isOutput: true },
          { key: 'w1', symbolLatex: 'w_1', symbolText: 'w₁', label: '第一镜处半径', ...w1Q, meaning: '高斯光束到达第一镜时的 1/e² 光斑半径。', color: '#357fc6' },
          { key: 'w2', symbolLatex: 'w_2', symbolText: 'w₂', label: '第二镜处半径', ...w2Q, meaning: '高斯光束到达第二镜时的 1/e² 光斑半径。', color: '#8a5eac' },
          { key: 'f1', symbolLatex: 'f_1', symbolText: 'f₁', label: '第一镜焦距', ...formatSmartQuantity(f1Signed, 'mm'), meaning: parameters.firstKind < 0 ? '伽利略式采用负焦距发散镜。' : '开普勒式采用正焦距会聚镜。', color: '#357fc6' },
          { key: 'f2', symbolLatex: 'f_2', symbolText: 'f₂', label: '第二镜焦距', ...formatSmartQuantity(f2, 'mm'), meaning: '第二片正焦距准直/扩束透镜。', color: '#8a5eac' },
        ],
      },
      {
        id: 'divergenceOut',
        title: '出射发散半角',
        shortSymbol: "θ'",
        question: '扩束后光束远场发散角压小了多少？',
        meaning: '出射段远场发散半角由出射束腰半径 w′₀ 决定；扩束把束腰放大 M 倍时，发散半角相应压缩到约 θ / M。',
        relationsLatex: [
          String.raw`\theta' = \frac{\lambda}{\pi w'_0} \approx \frac{\theta}{M}`,
        ],
        liveLatex: String.raw`\theta' = \frac{${formatLiveNumber(parameters.wavelengthNm)}\times 10^{-6}}{\pi \times ${formatLiveNumber(b.output.waistMm)}} = \mathbf{${divOutQ.valueText}\ \text{${divOutQ.unit}}}`,
        liveNote: `相比入射发散半角 θ = ${divInQ.valueText} ${divInQ.unit}，发散压缩比 θ / θ′ = ${formatChipNumber(b.input.divergenceMrad / b.divergenceMrad)}×。`,
        quantities: [
          { key: 'thetaOut', symbolLatex: "\\theta'", symbolText: "θ'", label: '出射发散半角', ...divOutQ, meaning: '出射高斯光束的远场半发散角。', color: '#8a5eac', isOutput: true },
          { key: 'wOut', symbolLatex: "w'_0", symbolText: "w'₀", label: '出射束腰半径', ...wOutQ, meaning: '出射段高斯光束最细处的 1/e² 半径。', color: '#8a5eac' },
          { key: 'lambda', symbolLatex: String.raw`\lambda`, symbolText: 'λ', label: '波长', ...formatSmartQuantity(parameters.wavelengthNm, 'nm'), meaning: '激光波长。', color: '#357fc6' },
        ],
      },
      {
        id: 'divergenceIn',
        title: '入射发散半角',
        shortSymbol: 'θ',
        question: '未扩束前入射光束的发散半角是多少？',
        meaning: '入射高斯光束在远场的发散半角由波长 λ 与入射束腰半径 w₀ 决定，束腰越细发散角越大。',
        relationsLatex: [
          String.raw`\theta = \frac{\lambda}{\pi w_0}`,
        ],
        liveLatex: String.raw`\theta = \frac{${formatLiveNumber(parameters.wavelengthNm)}\times 10^{-6}}{\pi \times ${formatLiveNumber(parameters.waistMm)}} = \mathbf{${divInQ.valueText}\ \text{${divInQ.unit}}}`,
        liveNote: `入射瑞利长度 z_R = ${formatChipNumber(b.input.rayleighMm)} mm。`,
        quantities: [
          { key: 'thetaIn', symbolLatex: String.raw`\theta`, symbolText: 'θ', label: '入射发散半角', ...divInQ, meaning: '入射高斯光束的远场半发散角。', color: '#62748a', isOutput: true },
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '入射束腰半径', ...formatSmartQuantity(parameters.waistMm, 'mm'), meaning: '入射高斯光束的束腰半径。', color: '#c16b37' },
          { key: 'lambda', symbolLatex: String.raw`\lambda`, symbolText: 'λ', label: '波长', ...formatSmartQuantity(parameters.wavelengthNm, 'nm'), meaning: '入射激光波长。', color: '#357fc6' },
        ],
      },
      {
        id: 'observationRadius',
        title: '观察光斑半径',
        shortSymbol: 'w(z)',
        question: '观察面 z 处的光斑有多大？',
        meaning: '通过双透镜复光束参数 q 连续变换得到各段高斯包络，再按观察面所在区段计算 w(z)。',
        relationsLatex: [
          String.raw`w(z) = w'_0\sqrt{1 + \left(\frac{z - z'_0}{z'_R}\right)^2}`,
        ],
        liveLatex: String.raw`w(z=${formatLiveNumber(parameters.observationMm)}\ \text{mm}) = \mathbf{${obsQ.valueText}\ \text{${obsQ.unit}}}`,
        liveNote: b.observationRegion || `出射束腰位于 z′₀ = ${formatChipNumber(b.output.waistPositionMm)} mm，半径 w′₀ = ${wOutQ.valueText} ${wOutQ.unit}。`,
        quantities: [
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察光斑半径', ...obsQ, meaning: '当前观察位置 z 处的 1/e² 光斑半径。', color: '#26836a', isOutput: true },
          { key: 'zObs', symbolLatex: 'z', symbolText: 'z', label: '观察位置', ...formatSmartQuantity(parameters.observationMm, 'mm'), meaning: '当前观察平面的轴向位置。', color: '#26836a' },
          { key: 'wOut', symbolLatex: "w'_0", symbolText: "w'₀", label: '出射束腰半径', ...wOutQ, meaning: '出射段高斯光束的最细半径。', color: '#8a5eac' },
        ],
      },
      {
        id: 'collimate',
        title: '准直镜位',
        shortSymbol: 'z₂',
        question: '第二镜放在哪，才能使出射波前最平直？',
        meaning: '令第二镜出射面波前曲率 Re(1/q₂₊) = 0，解二次方程并取较大出射束腰解即可得到最佳准直镜位。',
        relationsLatex: [
          String.raw`\operatorname{Re}(1/q_{2+}) = 0 \;\Longrightarrow\; d_{\rm 准直} = \frac{f_2 + \sqrt{f_2^2 - 4b^2}}{2} - a`,
        ],
        liveLatex:
          col.positionMm !== null
            ? String.raw`z_{2,\rm 准直} = \mathbf{${formatLiveNumber(col.positionMm)}}\ \text{mm}\quad (\text{当前 } z_2 = ${formatLiveNumber(parameters.secondPositionMm)}\ \text{mm})`
            : String.raw`\text{当前参数下无可用准直镜位}`,
        liveNote: col.positionMm === null ? col.reason : `与当前第二镜位置相差 ${formatChipNumber(col.positionMm - parameters.secondPositionMm)} mm。`,
        quantities: [
          { key: 'z2Col', symbolLatex: 'z_{2,\\rm col}', symbolText: 'z₂准直', label: '准直第二镜位置', ...formatSmartQuantity(col.positionMm, 'mm'), meaning: '使第二镜后波前恰好变平（R → ∞）的位置。', color: '#26836a', isOutput: true },
          { key: 'z2', symbolLatex: 'z_2', symbolText: 'z₂', label: '当前第二镜位置', ...formatSmartQuantity(parameters.secondPositionMm, 'mm'), meaning: '当前场景中第二片透镜的位置。', color: '#8a5eac' },
          { key: 'd', symbolLatex: 'd', symbolText: 'd', label: '当前镜间距', ...formatSmartQuantity(b.spacingMm, 'mm'), meaning: '两镜轴向距离 z₂ − z₁。', color: '#62748a' },
        ],
      },
    ];
  }, [parameters, b, col]);

  return (
    <SceneFormulaDock
      ariaLabel="激光扩束与准直实时公式"
      topics={topics}
      selectedId={selected}
      onSelect={setSelected}
      onClose={onClose}
      onOpenQuickPalette={openPalette ? () => openPalette({ formulaId: 'divergence' }) : undefined}
      quickPaletteLabel="打开公式速查 ↗"
    />
  );
}
