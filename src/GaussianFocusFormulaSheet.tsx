import { useMemo, useState } from 'react';
import { gaussianFocus, type FocusParameters } from './gaussianFocus';
import SceneFormulaDock, { type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formatChipNumber, formatLiveNumber, formatSmartQuantity } from './sceneLiveFormula';

export default function GaussianFocusFormulaSheet({
  parameters,
  onClose,
  selectedTopicId,
  onSelectTopicId,
}: {
  parameters: FocusParameters;
  onClose: () => void;
  selectedTopicId?: string | null;
  onSelectTopicId?: (id: string) => void;
}) {
  const [localSelected, setLocalSelected] = useState('transform');
  const selected = selectedTopicId ?? localSelected;
  const setSelected = (id: string) => {
    setLocalSelected(id);
    onSelectTopicId?.(id);
  };
  const openPalette = useOpenFormulaPalette();
  const b = useMemo(() => gaussianFocus(parameters), [parameters]);

  const topics: LiveFormulaTopic[] = useMemo(() => {
    const dIn = parameters.lensPositionMm - parameters.waistPositionMm;
    const f = parameters.focalLengthMm;
    const zRIn = b.input.rayleighMm;
    const zROut = b.outputRayleighMm;
    const z0Out = b.outputWaistPositionMm;
    const w0Out = b.outputWaistMm;
    const wObs = b.observationRadiusMm;

    return [
      {
        id: 'transform',
        title: '薄透镜的光束变换',
        shortSymbol: 'q · f · zᵣ',
        question: '透镜怎样同时改变光束宽度和波前？',
        meaning: '复光束参数 q 同时记录光斑粗细与波前弯曲。薄透镜改变 1/q，透镜两侧光斑半径连续，束腰距透镜通常不等于焦距 f。',
        relationsLatex: [
          String.raw`q_- = z_L - z_0 + i z_R,\qquad \frac{1}{q_+} = \frac{1}{q_-} - \frac{1}{f}`,
        ],
        liveLatex: String.raw`q_- = ${formatLiveNumber(dIn)} + ${formatLiveNumber(zRIn)}i \;\xrightarrow{f=${formatLiveNumber(f)}\ \text{mm}}\; q_+ = ${formatLiveNumber(b.qRealMm)} + ${formatLiveNumber(zROut)}i\ \text{mm}`,
        liveNote: b.virtual
          ? `出射束腰在透镜前（虚束腰），透镜后实际最细在透镜处（${formatChipNumber(b.minimumForwardMm)} mm）。`
          : `出射束腰位于透镜后 ${formatChipNumber(b.waistDistanceMm)} mm 处（f = ${formatChipNumber(f)} mm）。`,
        quantities: [
          { key: 'z0', symbolLatex: 'z_0', symbolText: 'z₀', label: '入射束腰位置', ...formatSmartQuantity(parameters.waistPositionMm, 'mm'), meaning: '未放透镜时入射高斯光束的最细位置。', color: '#c16b37' },
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '入射束腰半径', ...formatSmartQuantity(parameters.waistMm, 'mm'), meaning: '入射光束在束腰处的 1/e² 半径。', color: '#c16b37' },
          { key: 'zL', symbolLatex: 'z_L', symbolText: 'z_L', label: '透镜位置', ...formatSmartQuantity(parameters.lensPositionMm, 'mm'), meaning: '薄透镜所在的轴向位置，入射面光斑半径为 ' + formatChipNumber(b.lensRadiusMm) + ' mm。', color: '#357fc6' },
          { key: 'f', symbolLatex: 'f', symbolText: 'f', label: '透镜焦距', ...formatSmartQuantity(f, 'mm'), meaning: '薄透镜焦距，决定波前曲率 1/R 的跳变量 −1/f。', color: '#357fc6' },
          { key: 'zROut', symbolLatex: "z'_R", symbolText: "z'ᵣ", label: '出射瑞利长度', ...formatSmartQuantity(zROut, 'mm'), meaning: 'q₊ 的虚部即出射光束的瑞利长度，决定焦深长短。', color: '#8a5eac', isOutput: true },
        ],
      },
      {
        id: 'waist',
        title: '出射束腰与观察光斑',
        shortSymbol: "z'₀ · w'₀ · w(z)",
        question: '聚焦后最细处在哪里，观察面光斑多大？',
        meaning: "由出射复参数 q₊ 的实部与虚部直接给出新束腰位置 z'₀ 和束腰半径 w'₀，再按自由传播公式算出任意观察面光斑 w(z)。",
        relationsLatex: [
          String.raw`z'_0 = z_L - \operatorname{Re}(q_+),\quad w'_0 = \sqrt{\frac{\lambda z'_R}{\pi}},\quad w(z) = w'_0\sqrt{1+\left(\frac{z-z'_0}{z'_R}\right)^2}`,
        ],
        liveLatex: String.raw`z'_0 = \mathbf{${formatLiveNumber(z0Out)}}\ \text{mm},\quad w'_0 = \mathbf{${formatLiveNumber(w0Out)}}\ \text{mm},\quad w(${formatLiveNumber(parameters.observationMm)}) = \mathbf{${formatLiveNumber(wObs)}}\ \text{mm}`,
        liveNote: b.observationBeforeLens
          ? '观察面当前在透镜前方，读数采用入射光束的自由传播公式。'
          : b.nearlyParallel
            ? '透镜后 100 mm 内半径变化小于 1%，出射接近准直。'
            : undefined,
        quantities: [
          { key: 'z0Out', symbolLatex: "z'_0", symbolText: "z'₀", label: '出射束腰位置', ...formatSmartQuantity(z0Out, 'mm'), meaning: '出射高斯光束最细处的轴向坐标（相对固定原点）。', color: '#8a5eac', isOutput: true },
          { key: 'w0Out', symbolLatex: "w'_0", symbolText: "w'₀", label: '出射束腰半径', ...formatSmartQuantity(w0Out, 'mm'), meaning: '聚焦后的最小 1/e² 光斑半径。', color: '#8a5eac', isOutput: true },
          { key: 'zObs', symbolLatex: 'z', symbolText: 'z', label: '观察位置', ...formatSmartQuantity(parameters.observationMm, 'mm'), meaning: '当前观察平面的轴向位置。', color: '#26836a' },
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察光斑半径', ...formatSmartQuantity(wObs, 'mm'), meaning: '当前观察平面 z 处的光斑半径。', color: '#26836a', isOutput: true },
        ],
      },
    ];
  }, [parameters, b]);

  return (
    <SceneFormulaDock
      ariaLabel="高斯光束透镜聚焦实时公式"
      topics={topics}
      selectedId={selected}
      onSelect={setSelected}
      onClose={onClose}
      onOpenQuickPalette={openPalette ? () => openPalette({ formulaId: 'radius' }) : undefined}
      quickPaletteLabel="打开公式速查 ↗"
    />
  );
}
