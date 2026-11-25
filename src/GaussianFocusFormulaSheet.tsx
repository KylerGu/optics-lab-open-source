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
  const [localSelected, setLocalSelected] = useState('waistRadius');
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
    const w0OutQ = formatSmartQuantity(w0Out, 'mm');
    const z0OutQ = formatSmartQuantity(z0Out, 'mm');
    const wObsQ = formatSmartQuantity(wObs, 'mm');
    const zROutQ = formatSmartQuantity(zROut, 'mm');

    return [
      {
        id: 'waistRadius',
        title: b.virtual ? '延拓束腰半径' : '最小光斑半径',
        shortSymbol: "w'₀",
        question: '聚焦后光束最细能缩到多大？',
        meaning: '透镜变换后的复参数虚部 z′_R 唯一决定出射束腰半径 w′₀；焦距越短或透镜处光斑越大，聚焦束腰越细。',
        relationsLatex: [
          String.raw`w'_0 = \sqrt{\frac{\lambda z'_R}{\pi}}`,
        ],
        liveLatex: String.raw`w'_0 = \sqrt{\frac{${formatLiveNumber(parameters.wavelengthNm)}\times 10^{-6} \times ${formatLiveNumber(zROut)}}{\pi}} = \mathbf{${w0OutQ.valueText}\ \text{${w0OutQ.unit}}}`,
        liveNote: b.virtual
          ? `当前为虚束腰（延拓在透镜前），透镜后实际最细在透镜平面（${formatChipNumber(b.minimumForwardMm)} mm）。`
          : `出射瑞利长度 z′_R = ${zROutQ.valueText} ${zROutQ.unit}。`,
        quantities: [
          { key: 'w0Out', symbolLatex: "w'_0", symbolText: "w'₀", label: b.virtual ? '延拓束腰半径' : '最小光斑半径', ...w0OutQ, meaning: '出射高斯光束最细处的 1/e² 半径。', color: '#8a5eac', isOutput: true },
          { key: 'lambda', symbolLatex: String.raw`\lambda`, symbolText: 'λ', label: '波长', ...formatSmartQuantity(parameters.wavelengthNm, 'nm'), meaning: '入射激光波长，波长越短衍射极限越小。', color: '#357fc6' },
          { key: 'zROut', symbolLatex: "z'_R", symbolText: "z'ᵣ", label: '出射瑞利长度', ...zROutQ, meaning: '出射光束复参数 q₊ 的虚部，决定焦深长短。', color: '#8a5eac' },
        ],
      },
      {
        id: 'waistPosition',
        title: '出射束腰位置',
        shortSymbol: "z'₀",
        question: '聚焦后的最细位置落在光轴何处？',
        meaning: '由透镜出射面复参数 q₊ 的实部给出新束腰位置 z′₀；高斯光束束腰通常不严格重合于几何焦点 z_L + f。',
        relationsLatex: [
          String.raw`z'_0 = z_L - \operatorname{Re}(q_+)`,
        ],
        liveLatex: String.raw`z'_0 = ${formatLiveNumber(parameters.lensPositionMm)} - (${formatLiveNumber(b.qRealMm)}) = \mathbf{${z0OutQ.valueText}\ \text{${z0OutQ.unit}}}`,
        liveNote: b.virtual
          ? 'Re(q₊) > 0，新束腰位于透镜前方（虚束腰延拓）。'
          : `位于透镜后 ${formatChipNumber(b.waistDistanceMm)} mm 处（几何焦点在透镜后 ${formatChipNumber(f)} mm）。`,
        quantities: [
          { key: 'z0Out', symbolLatex: "z'_0", symbolText: "z'₀", label: '出射束腰位置', ...z0OutQ, meaning: '出射高斯光束最细处的轴向坐标。', color: '#8a5eac', isOutput: true },
          { key: 'zL', symbolLatex: 'z_L', symbolText: 'z_L', label: '透镜位置', ...formatSmartQuantity(parameters.lensPositionMm, 'mm'), meaning: '理想薄透镜所在的轴向坐标。', color: '#357fc6' },
          { key: 'qReal', symbolLatex: String.raw`\operatorname{Re}(q_+)`, symbolText: 'Re(q₊)', label: '出射 q 实部', ...formatSmartQuantity(b.qRealMm, 'mm'), meaning: '表示透镜平面相对出射束腰的轴向坐标差 z_L − z′₀。', color: '#62748a' },
          { key: 'f', symbolLatex: 'f', symbolText: 'f', label: '透镜焦距', ...formatSmartQuantity(f, 'mm'), meaning: '薄透镜焦距，用于与实际束腰距透镜位置对比。', color: '#357fc6' },
        ],
      },
      {
        id: 'observationRadius',
        title: '观察光斑半径',
        shortSymbol: 'w(z)',
        question: '观察面在任意位置 z 时光斑有多大？',
        meaning: '观察面在透镜后时按出射光束自由传播计算 w(z)；在透镜前时直接采用入射光束包络公式。',
        relationsLatex: [
          String.raw`w(z) = w'_0\sqrt{1+\left(\frac{z-z'_0}{z'_R}\right)^2}`,
        ],
        liveLatex: String.raw`w(${formatLiveNumber(parameters.observationMm)}\ \text{mm}) = \mathbf{${wObsQ.valueText}\ \text{${wObsQ.unit}}}`,
        liveNote: b.observationBeforeLens
          ? '观察面当前在透镜前方，读数采用入射光束自由传播公式。'
          : b.nearlyParallel
            ? '透镜后 100 mm 内半径变化小于 1%，出射接近准直。'
            : `观察面距出射束腰 |z − z′₀| = ${formatChipNumber(Math.abs(parameters.observationMm - z0Out))} mm。`,
        quantities: [
          { key: 'wObs', symbolLatex: 'w(z)', symbolText: 'w(z)', label: '观察光斑半径', ...wObsQ, meaning: '当前观察平面 z 处的 1/e² 光斑半径。', color: '#26836a', isOutput: true },
          { key: 'zObs', symbolLatex: 'z', symbolText: 'z', label: '观察位置', ...formatSmartQuantity(parameters.observationMm, 'mm'), meaning: '当前观察平面的轴向位置。', color: '#26836a' },
          { key: 'z0Out', symbolLatex: "z'_0", symbolText: "z'₀", label: '出射束腰位置', ...z0OutQ, meaning: '出射高斯光束束腰所在的轴向位置。', color: '#8a5eac' },
          { key: 'w0Out', symbolLatex: "w'_0", symbolText: "w'₀", label: '出射束腰半径', ...w0OutQ, meaning: '出射高斯光束在束腰处的最小半径。', color: '#8a5eac' },
        ],
      },
      {
        id: 'transform',
        title: '薄透镜复参数变换',
        shortSymbol: 'q₊',
        question: '薄透镜如何同时改变光束宽度和波前曲率？',
        meaning: '复光束参数 q 同时记录光斑粗细与波前弯曲。薄透镜使 1/q 跳变 −1/f，透镜两侧光斑半径保持连续。',
        relationsLatex: [
          String.raw`q_- = z_L - z_0 + i z_R,\qquad \frac{1}{q_+} = \frac{1}{q_-} - \frac{1}{f}`,
        ],
        liveLatex: String.raw`q_- = ${formatLiveNumber(dIn)} + ${formatLiveNumber(zRIn)}i \;\xrightarrow{f=${formatLiveNumber(f)}\ \text{mm}}\; q_+ = ${formatLiveNumber(b.qRealMm)} + ${formatLiveNumber(zROut)}i\ \text{mm}`,
        liveNote: `透镜平面处光斑半径 w(z_L) = ${formatChipNumber(b.lensRadiusMm)} mm，经过薄透镜前后连续不变。`,
        quantities: [
          { key: 'zROut', symbolLatex: "z'_R", symbolText: "z'ᵣ", label: '出射瑞利长度', ...zROutQ, meaning: 'q₊ 的虚部即出射光束的瑞利长度。', color: '#8a5eac', isOutput: true },
          { key: 'z0', symbolLatex: 'z_0', symbolText: 'z₀', label: '入射束腰位置', ...formatSmartQuantity(parameters.waistPositionMm, 'mm'), meaning: '未放透镜时入射高斯光束的最细位置。', color: '#c16b37' },
          { key: 'w0', symbolLatex: 'w_0', symbolText: 'w₀', label: '入射束腰半径', ...formatSmartQuantity(parameters.waistMm, 'mm'), meaning: '入射光束在束腰处的 1/e² 半径。', color: '#c16b37' },
          { key: 'f', symbolLatex: 'f', symbolText: 'f', label: '透镜焦距', ...formatSmartQuantity(f, 'mm'), meaning: '薄透镜焦距，决定波前曲率 1/R 的跳变量 −1/f。', color: '#357fc6' },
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
