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
  const [localSelected, setLocalSelected] = useState('ideal');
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

    return [
      {
        id: 'ideal',
        title: '扩束倍率与无焦镜距',
        shortSymbol: 'M · f₁ · f₂',
        question: '两镜焦距与间距怎样决定扩束倍率？',
        meaning: '无焦扩束时镜距 d ≈ f₁ + f₂，名义倍率 |f₂/f₁|；有限高斯光束的实际倍率按第二镜与第一镜处的光斑半径之比计算。',
        relationsLatex: [
          String.raw`d = z_2 - z_1 = f_1 + f_2,\qquad M = \left|\frac{f_2}{f_1}\right|,\quad \theta' \approx \frac{\theta}{M}`,
        ],
        liveLatex: String.raw`M_{\rm 实际} = \frac{w_2}{w_1} = \frac{${formatLiveNumber(b.secondRadiusMm)}}{${formatLiveNumber(b.firstRadiusMm)}} = \mathbf{${formatLiveNumber(b.expansion)}\times}\quad (\text{名义 } ${formatLiveNumber(b.nominalExpansion)}\times)`,
        liveNote: `当前镜距 d = ${formatChipNumber(b.spacingMm)} mm（无焦参考 f₁ + f₂ = ${formatChipNumber(idealSpacing)} mm）· 状态：${b.status}。`,
        quantities: [
          { key: 'f1', symbolLatex: 'f_1', symbolText: 'f₁', label: '第一镜焦距', ...formatSmartQuantity(f1Signed, 'mm'), meaning: parameters.firstKind < 0 ? '伽利略式采用负焦距发散镜。' : '开普勒式采用正焦距会聚镜，两镜间会形成中间焦斑。', color: '#357fc6' },
          { key: 'f2', symbolLatex: 'f_2', symbolText: 'f₂', label: '第二镜焦距', ...formatSmartQuantity(f2, 'mm'), meaning: '第二片正焦距准直/扩束透镜。', color: '#8a5eac' },
          { key: 'd', symbolLatex: 'd', symbolText: 'd', label: '两镜间距', ...formatSmartQuantity(b.spacingMm, 'mm'), meaning: '第二镜与第一镜之间的轴向距离 z₂ − z₁。', color: '#62748a' },
          { key: 'M', symbolLatex: 'M', symbolText: 'M', label: '实际扩束倍率', valueText: formatChipNumber(b.expansion), unit: '×', meaning: '第二镜处光斑半径除以第一镜处光斑半径 w₂ / w₁。', color: '#26836a', isOutput: true },
          { key: 'thetaOut', symbolLatex: "\\theta'", symbolText: "θ'", label: '出射发散半角', ...formatSmartQuantity(b.divergenceMrad, 'mrad'), meaning: '扩束后光束远场发散半角（入射为 ' + formatChipNumber(b.input.divergenceMrad) + ' mrad）。', color: '#8a5eac', isOutput: true },
        ],
      },
      {
        id: 'gaussian',
        title: '双透镜复参数变换',
        shortSymbol: 'q₁ · q₂ · w(z)',
        question: '任意镜距下，两镜如何连续变换光束？',
        meaning: '自由传播给复参数 q 加上传播距离，经过薄透镜时 1/q 减去 1/f；依次传播两镜即可得到各段真实包络与观察光斑。',
        relationsLatex: [
          String.raw`\frac{1}{q_{1+}} = \frac{1}{q_{1-}} - \frac{1}{f_1},\quad q_{2-} = q_{1+} + d,\quad \frac{1}{q_{2+}} = \frac{1}{q_{2-}} - \frac{1}{f_2}`,
        ],
        liveLatex: String.raw`w(z=${formatLiveNumber(parameters.observationMm)}\ \text{mm}) = \mathbf{${formatLiveNumber(b.observationRadiusMm)}}\ \text{mm},\qquad w'_0 = \mathbf{${formatLiveNumber(b.output.waistMm)}}\ \text{mm}`,
        liveNote: b.observationRegion || `出射束腰位于 z′₀ = ${formatChipNumber(b.output.waistPositionMm)} mm。`,
        quantities: [
          { key: 'w1', symbolLatex: 'w_1', symbolText: 'w₁', label: '第一镜处半径', ...formatSmartQuantity(b.firstRadiusMm, 'mm'), meaning: '光束到达第一镜时的 1/e² 半径。', color: '#357fc6' },
          { key: 'w2', symbolLatex: 'w_2', symbolText: 'w₂', label: '第二镜处半径', ...formatSmartQuantity(b.secondRadiusMm, 'mm'), meaning: '光束到达第二镜时的 1/e² 半径。', color: '#8a5eac' },
          { key: 'wOut', symbolLatex: "w'_0", symbolText: "w'₀", label: '出射束腰半径', ...formatSmartQuantity(b.output.waistMm, 'mm'), meaning: '出射段高斯光束的最细半径。', color: '#26836a', isOutput: true },
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察面光斑半径', ...formatSmartQuantity(b.observationRadiusMm, 'mm'), meaning: '当前观察位置 z 处的光斑半径。', color: '#26836a', isOutput: true },
        ],
      },
      {
        id: 'collimate',
        title: '准直镜距条件',
        shortSymbol: 'd · R → ∞',
        question: '第二镜放在哪，才能使出射波前最平直？',
        meaning: '令第二镜出射面波前曲率 Re(1/q₂₊) = 0，解二次方程 x² − f₂x + b² = 0，取较大出射束腰解即可实现准直。',
        relationsLatex: [
          String.raw`\operatorname{Re}(1/q_{2+}) = 0 \;\Longrightarrow\; d_{\rm 准直} = \frac{f_2 + \sqrt{f_2^2 - 4b^2}}{2} - a`,
        ],
        liveLatex:
          col.positionMm !== null
            ? String.raw`z_{2,\rm 准直} = \mathbf{${formatLiveNumber(col.positionMm)}}\ \text{mm}\quad (\text{当前 } z_2 = ${formatLiveNumber(parameters.secondPositionMm)}\ \text{mm})`
            : String.raw`\text{当前参数下无可用准直镜位}`,
        liveNote: col.positionMm === null ? col.reason : `与当前第二镜位置相差 ${formatChipNumber(col.positionMm - parameters.secondPositionMm)} mm。`,
        quantities: [
          { key: 'z2', symbolLatex: 'z_2', symbolText: 'z₂', label: '当前第二镜位置', ...formatSmartQuantity(parameters.secondPositionMm, 'mm'), meaning: '当前场景中第二片透镜的位置。', color: '#8a5eac' },
          { key: 'z2Col', symbolLatex: 'z_{2,\\rm col}', symbolText: 'z₂准直', label: '准直第二镜位置', ...formatSmartQuantity(col.positionMm, 'mm'), meaning: '使第二镜后波前恰好变平（R → ∞）的位置。', color: '#26836a', isOutput: true },
          { key: 'status', symbolText: '状态', label: '当前出射状态', valueText: b.status, meaning: '近准直指第二镜后 100 mm 内光斑半径变化小于 1%。', color: '#357fc6' },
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
