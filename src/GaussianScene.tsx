import SceneAssistantToggle from './SceneAssistantToggle';
import { useCallback, useEffect, useId, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent, type CSSProperties } from 'react';
import { ChevronLeft, Copy, Maximize, Minus, PanelLeftClose, PanelLeftOpen, PanelRightOpen, Plus, Redo2, RotateCcw, Settings2, Sigma, Sparkles, Undo2, X } from 'lucide-react';
import SceneAssistant from './SceneAssistant';
import { FormulaSheet, type GaussianAnnotationKey } from './FormulaKnowledge';
import type { FormulaId } from './formulaCatalog';
import { historyReducer, parseExperiment, type Experiment, type History } from './model';
import { GAUSSIAN_DRAFT_KEY, experimentFromGaussianScene, gaussianBeam, gaussianElements, gaussianSceneState, makeGaussianScene } from './gaussianBeam';
import { experimentKey } from './simulation';
import { useScenePanelWidth } from './useScenePanelWidth';
import './gaussian-clean.css';

const display = (value: number, digits = 3) => Number(value.toFixed(digits)).toString();
function formatLength(mm: number): { value: string; unit: string } {
  if (!Number.isFinite(mm)) return { value: '∞', unit: '' };
  const abs = Math.abs(mm);
  if (abs === 0) return { value: '0', unit: 'mm' };
  if (abs < 0.1) {
    const um = mm * 1000;
    return { value: Number(um.toFixed(abs < 0.01 ? 2 : 1)).toString(), unit: 'μm' };
  }
  if (abs < 1000) {
    const digits = abs < 1 ? 3 : abs < 100 ? 2 : 1;
    return { value: Number(mm.toFixed(digits)).toString(), unit: 'mm' };
  }
  if (abs < 1e6) {
    const m = mm / 1000;
    const digits = Math.abs(m) < 100 ? 2 : 1;
    return { value: Number(m.toFixed(digits)).toString(), unit: 'm' };
  }
  const km = mm / 1e6;
  return { value: Number(km.toFixed(Math.abs(km) < 10 ? 2 : 1)).toString(), unit: 'km' };
}
function formatAngle(mrad: number): { value: string; unit: string } {
  if (!Number.isFinite(mrad)) return { value: '∞', unit: '' };
  const abs = Math.abs(mrad);
  if (abs === 0) return { value: '0', unit: 'mrad' };
  if (abs < 0.01) return { value: Number((mrad * 1000).toFixed(2)).toString(), unit: 'μrad' };
  if (abs >= 1000) return { value: Number((mrad / 1000).toFixed(2)).toString(), unit: 'rad' };
  const digits = abs < 1 ? 3 : abs < 10 ? 2 : 1;
  return { value: Number(mrad.toFixed(digits)).toString(), unit: 'mrad' };
}
function snapWaistMm(mm: number): number {
  if (mm < 0.1) return Number((Math.round(mm * 1000) / 1000).toFixed(3));
  if (mm < 1) return Number((Math.round(mm * 100) / 100).toFixed(2));
  if (mm < 5) return Number((Math.round(mm * 20) / 20).toFixed(2));
  return Number((Math.round(mm * 10) / 10).toFixed(1));
}
const beamRegions = {
  near: { title: '近场束腰区', condition: <>d ≤ z<sub>R</sub></>, meaning: '光束接近平行，能量集中在较小光斑内' },
  transition: { title: '过渡区', condition: <>z<sub>R</sub> &lt; d &lt; 3z<sub>R</sub></>, meaning: '光束开始显著展开，中心光强逐步下降' },
  far: { title: '远场近似区', condition: <>d ≥ 3z<sub>R</sub></>, meaning: '光束近似按固定发散角线性展开' },
};
type Field = 'wavelengthNm' | 'waistMm' | 'sourcePosition' | 'screenPosition';
type BeamView = { startMm: number; spanMm: number; radiusMm: number };

function frameBeam(experiment: Experiment): BeamView {
  const { laser, screen } = gaussianElements(experiment);
  const beam = gaussianBeam(laser, screen);
  const endMm = Math.max(600 * 1.05, laser.positionMm + beam.rayleighMm * 1.25, screen.positionMm * 1.08);
  const startMm = -Math.max(600 * .48, beam.rayleighMm * 1.2);
  return { startMm, spanMm: endMm - startMm, radiusMm: Math.max(beam.radiusAt(startMm), beam.radiusAt(endMm)) * 1.18 };
}

function readScene() {
  try {
    const saved = localStorage.getItem(GAUSSIAN_DRAFT_KEY);
    if (saved) { const experiment = parseExperiment(JSON.parse(saved)); gaussianElements(experiment); return experiment; }
  } catch { /* A malformed scene never replaces the separate optical-bench draft. */ }
  return makeGaussianScene();
}

function LiveParameter({ label, symbol, tone, value, unit, unitScale = 1, onToggleUnit, min, max, step, sliderStep, logarithmic = false, snapSlider, onChange, onStart, onFinish, hint, diagramActive = false, onToggleDiagram, children }: {
  label: string; symbol: string; value: number; unit: string; unitScale?: number; onToggleUnit?: () => void; min: number; max: number; step: number; sliderStep?: number; logarithmic?: boolean; snapSlider?: (v: number) => number;
  tone?: string;
  onChange: (value: number) => void; onStart: () => void; onFinish: () => void; hint?: string;
  diagramActive?: boolean; onToggleDiagram?: () => void;
  children?: React.ReactNode;
}) {
  const shownValue = Number((value * unitScale).toPrecision(5));
  const [draft, setDraft] = useState(String(shownValue));
  const [error, setError] = useState(false);
  useEffect(() => { setDraft(String(shownValue)); setError(false); }, [shownValue]);
  const submit = () => {
    const parsed = Number(draft);
    const base = parsed / unitScale;
    if (!draft.trim() || !Number.isFinite(parsed) || base < min || base > max) { setError(true); setDraft(String(shownValue)); return; }
    setError(false); onStart(); onChange(base); onFinish();
  };
  const rangeValue = logarithmic ? Math.log(value / min) / Math.log(max / min) * 1000 : value;
  const labelText = <>{label}<i className="gs-quantity-symbol">{symbol}</i></>;
  return <div className={`gs-parameter gs-param-card ${tone ? `gs-tone-${tone}` : ''}`}>
    <label title={hint}>
      <span>{onToggleDiagram ? <button type="button" className="gs-quantity-toggle" aria-label={`在图中切换显示${label}`} aria-pressed={diagramActive} title={diagramActive ? `点击隐藏图中的${label}标注` : `点击在图中显示${label}标注`} onClick={e => { e.preventDefault(); onToggleDiagram(); }}>{labelText}</button> : labelText}</span>
      <div className="gs-number">
        <input aria-label={label} type="number" min={min * unitScale} max={max * unitScale} step="any" value={draft} aria-invalid={error} onChange={event => { setDraft(event.target.value); setError(false); }} onBlur={submit} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
        {onToggleUnit ? <button type="button" className="gs-unit-toggle" title="点击切换单位 (mm / μm)" onClick={e => { e.preventDefault(); onToggleUnit(); }}>{unit}</button> : <span>{unit}</span>}
      </div>
    </label>
    <input aria-label={`${label}滑杆`} type="range" min={logarithmic ? 0 : min} max={logarithmic ? 1000 : max} step={logarithmic ? 1 : (sliderStep ?? step)} value={rangeValue}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); onStart(); }}
      onChange={event => {
        onStart();
        const raw = Number(event.target.value);
        const mapped = logarithmic ? min * (max / min) ** (raw / 1000) : raw;
        onChange(snapSlider ? snapSlider(mapped) : Number(mapped.toPrecision(5)));
      }}
      onPointerUp={onFinish} onPointerCancel={onFinish} onLostPointerCapture={onFinish} onBlur={onFinish}
      onKeyDown={event => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) onStart(); }} onKeyUp={onFinish}
      style={{ '--range-fill': `${Math.min(100, Math.max(0, logarithmic ? rangeValue / 10 : (value - min) / (max - min) * 100))}%` } as CSSProperties} />
    {children}
    {error && <small className="gs-error" role="alert">请输入 {Number((min * unitScale).toPrecision(4))}–{Number((max * unitScale).toPrecision(4))} {unit} 范围内的数值。</small>}
  </div>;
}

export default function GaussianScene({ assistantOpen, onCloseAssistant, onExplore, onDirectory, formulaId, onFormula }: {
  assistantOpen: boolean; onCloseAssistant: () => void; onExplore: (experiment: Experiment) => void; onDirectory: () => void; formulaId: FormulaId | null; onFormula: (id: FormulaId | null) => void;
}) {
  const [initial] = useState(readScene);
  const [history, dispatch] = useReducer(historyReducer, { past: [], present: initial, future: [] } as History);
  const [preview, setPreview] = useState<Experiment | null>(null);
  const experiment = preview ?? history.present;
  const latest = useRef(experiment); latest.current = experiment;
  const gesture = useRef(false);
  const pending = useRef<Experiment | null>(null);
  const frame = useRef<number | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [resultsOpen, setResultsOpen] = useState(true);
  const [waistUnit, setWaistUnit] = useState<'mm' | 'μm'>('mm');
  const [zoom, setZoom] = useState(1);
  const [viewOffset, setViewOffset] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const root = useRef<HTMLElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const panelLayout = useScenePanelWidth(workspace, resultsOpen, panelOpen, { leftKey: 'optics-gaussian-panel-width:v1', onLeftClose: () => setPanelOpen(false), onRightClose: () => setResultsOpen(false) });
  const plot = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 550 });
  const svgId = useId().replace(/:/g, '');

  const start = useCallback(() => { gesture.current = true; }, []);
  const queue = useCallback((next: Experiment) => {
    latest.current = next; pending.current = next;
    if (frame.current === null) frame.current = requestAnimationFrame(() => { frame.current = null; setPreview(pending.current); });
  }, []);
  const finish = useCallback(() => {
    if (!gesture.current) return;
    gesture.current = false;
    if (frame.current !== null) { cancelAnimationFrame(frame.current); frame.current = null; }
    const committed = pending.current; pending.current = null; setPreview(null);
    if (committed) dispatch({ type: 'commit', experiment: committed });
  }, []);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);
  useEffect(() => {
    try { localStorage.setItem(GAUSSIAN_DRAFT_KEY, JSON.stringify(history.present)); setSaveFailed(false); }
    catch { setSaveFailed(true); }
  }, [history.present]);
  useEffect(() => {
    const el = plot.current; if (!el) return;
    const update = () => { const rect = el.getBoundingClientRect(); if (rect.width > 0 && rect.height > 0) setSize({ width: rect.width, height: rect.height }); };
    update(); const observer = new ResizeObserver(update); observer.observe(el); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable=true]') || document.querySelector('dialog[open]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); finish(); dispatch({ type: event.shiftKey ? 'redo' : 'undo' }); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [finish]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(null), 4000); return () => clearTimeout(timer); }, [notice]);

  const { laser, screen } = gaussianElements(experiment);
  const beam = gaussianBeam(laser, screen);
  const region = beamRegions[beam.region];
  const [baseView, setBaseView] = useState<BeamView>(() => frameBeam(initial));
  const lastViewKey = useRef('');
  useEffect(() => {
    const viewKey = `${laser.wavelengthNm}:${laser.waistMm}`;
    if (!lastViewKey.current) { lastViewKey.current = viewKey; return; }
    if (lastViewKey.current === viewKey) return;
    lastViewKey.current = viewKey;
    setBaseView(frameBeam(experiment));
  }, [experiment, laser.wavelengthNm, laser.waistMm]);

  const viewSpan = baseView.spanMm / zoom;
  const maxOffset = Math.max(0, baseView.spanMm - viewSpan);
  const startMm = baseView.startMm + Math.min(maxOffset, Math.max(0, viewOffset));
  const endMm = startMm + viewSpan;
  const maxRadius = Math.max(baseView.radiusMm / Math.sqrt(zoom), beam.radiusAt(startMm) * 1.15, beam.radiusAt(endMm) * 1.15);
  const width = Math.max(360, size.width), height = Math.max(260, size.height);
  const margin = { top: 72, right: 28, bottom: 44, left: 28 };
  const pw = Math.max(120, width - margin.left - margin.right), ph = Math.max(120, height - margin.top - margin.bottom);
  const x = (positionMm: number) => margin.left + (positionMm - startMm) / viewSpan * pw;
  const y = (radiusMm: number) => margin.top + ph / 2 - radiusMm / maxRadius * (ph / 2);
  const axisY = y(0);
  const points = Array.from({ length: 181 }, (_, index) => {
    const position = startMm + index / 180 * viewSpan;
    const radius = beam.radiusAt(position);
    return { position, radius };
  });
  const upper = points.map(point => `${x(point.position)},${y(point.radius)}`).join(' ');
  const lower = [...points].reverse().map(point => `${x(point.position)},${y(-point.radius)}`).join(' ');

  const sourceX = x(laser.positionMm), screenX = x(screen.positionMm);
  const rayleighPosition = laser.positionMm + beam.rayleighMm;
  const sourceInView = laser.positionMm >= startMm && laser.positionMm <= endMm;
  const screenInView = screen.positionMm >= startMm && screen.positionMm <= endMm;
  const rayleighClipped = rayleighPosition > endMm;
  const rayleighEndX = Math.min(width - margin.right, x(rayleighPosition));
  const screenSeparation = Math.abs(screenX - sourceX);
  const waistDimensionX = Math.max(margin.left + 14, Math.min(width - margin.right - 14, sourceX + (sourceX - margin.left > 72 ? -22 : 22)));
  const screenDimensionX = Math.max(margin.left + 14, Math.min(width - margin.right - 14, screenX + (width - margin.right - screenX > 84 ? 22 : -22)));
  const waistPixels = Math.abs(axisY - y(laser.waistMm));
  const slope = beam.divergenceMrad * 1e-3;
  const visualAngle = Math.atan(slope * (ph / 2 / maxRadius) / (pw / viewSpan));
  const shownAngle = Math.max(.08, Math.min(1.15, visualAngle));
  const angleRadius = Math.max(36, Math.min(92, (width - margin.right - sourceX) * .36));
  const angleEnd = { x: sourceX + angleRadius * Math.cos(shownAngle), y: axisY - angleRadius * Math.sin(shownAngle) };

  const change = (field: Field, value: number) => {
    const current = latest.current;
    const { laser: currentLaser, screen: currentScreen } = gaussianElements(current);
    const next = structuredClone(current);
    const nextLaser = next.elements.find(item => item.id === currentLaser.id)!;
    const nextScreen = next.elements.find(item => item.id === currentScreen.id)!;
    if (field === 'wavelengthNm' && nextLaser.kind === 'laser') nextLaser.wavelengthNm = Math.min(1100, Math.max(380, Math.round(value)));
    if (field === 'waistMm' && nextLaser.kind === 'laser') nextLaser.waistMm = Number(Math.min(20, Math.max(0.01, value)).toFixed(5));
    if (field === 'sourcePosition') nextLaser.positionMm = Number(Math.min(nextScreen.positionMm - 1, Math.max(0, value)).toFixed(1));
    if (field === 'screenPosition') nextScreen.positionMm = Number(Math.min(600, Math.max(nextLaser.positionMm + 1, value)).toFixed(1));
    queue(next);
  };

  const positionFor = (clientX: number) => {
    const rect = svg.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return startMm + viewSpan / 2;
    const ratio = (clientX - rect.left - margin.left) / pw;
    return startMm + ratio * viewSpan;
  };
  const changeZoom = (nextZoom: number, anchorMm = startMm + viewSpan / 2) => {
    const clamped = Math.min(16, Math.max(1, nextZoom));
    const nextSpan = baseView.spanMm / clamped;
    const fraction = (anchorMm - startMm) / viewSpan;
    const nextStart = anchorMm - fraction * nextSpan;
    setZoom(clamped);
    setViewOffset(Math.min(Math.max(0, baseView.spanMm - nextSpan), Math.max(0, nextStart - baseView.startMm)));
  };

  const drag = useRef<{ pointerId: number; field: 'sourcePosition' | 'screenPosition' | 'pan'; initialX: number; initialStart: number; offset: number; spanMm: number; startMm: number } | null>(null);
  const startDrag = (event: ReactPointerEvent, field: 'sourcePosition' | 'screenPosition') => {
    if (event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    const anchor = field === 'sourcePosition' ? laser.positionMm : screen.positionMm;
    drag.current = { pointerId: event.pointerId, field, initialX: event.clientX, initialStart: viewOffset, offset: anchor - positionFor(event.clientX), spanMm: viewSpan, startMm };
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    start();
  };
  const onMove = (event: ReactPointerEvent) => {
    const active = drag.current; if (!active || active.pointerId !== event.pointerId) return;
    if (active.field === 'pan') {
      const deltaMm = (event.clientX - active.initialX) / pw * active.spanMm;
      setViewOffset(Math.min(maxOffset, Math.max(0, active.initialStart - deltaMm)));
      return;
    }
    const rect = svg.current?.getBoundingClientRect(); if (!rect) return;
    const pointerMm = active.startMm + (event.clientX - rect.left - margin.left) / pw * active.spanMm;
    change(active.field, pointerMm + active.offset);
  };
  const endDrag = () => { if (drag.current?.field !== 'pan') finish(); drag.current = null; };

  const applyAssistant = (next: Experiment) => {
    try { gaussianElements(next); finish(); dispatch({ type: 'commit', experiment: next }); return true; }
    catch (error) { setNotice(error instanceof Error ? error.message : '这个方案不适用于自由传播场景。'); return false; }
  };
  const restoreAssistant = (before: Experiment, after: Experiment) => {
    if (gesture.current || preview !== null || experimentKey(latest.current) !== experimentKey(after)) return false;
    try {
      gaussianElements(before);
      if (history.past.length && experimentKey(history.past.at(-1)!) === experimentKey(before)) dispatch({ type: 'undo' });
      else dispatch({ type: 'commit', experiment: before });
      return true;
    } catch { return false; }
  };
  const fullScreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await root.current?.requestFullscreen(); }
    catch { setNotice('浏览器未开启全屏，可以使用缩放按钮放大查看。'); }
  };

  // On-demand diagram annotations (default ALL OFF)
  const [shownAnnotations, setShownAnnotations] = useState<ReadonlySet<GaussianAnnotationKey>>(() => new Set());
  const toggleAnnotation = (key: GaussianAnnotationKey) => {
    setShownAnnotations(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const openQuantityFormula = (id: FormulaId, annotation?: GaussianAnnotationKey) => {
    finish();
    onFormula(id);
    if (annotation) {
      setShownAnnotations(prev => (prev.has(annotation) ? prev : new Set(prev).add(annotation)));
    }
  };
  const show = (key: GaussianAnnotationKey) => shownAnnotations.has(key);
  const radiusOut = formatLength(beam.screenRadiusMm);
  const rayleighOut = formatLength(beam.rayleighMm);
  const divergenceOut = formatAngle(beam.divergenceMrad);
  const distanceOut = formatLength(beam.distanceMm);
  const curvatureOut = formatLength(beam.screenWavefrontRadiusMm);

  return <section ref={root} className={`gaussian-scene gs-clean-gaussian ${panelOpen ? '' : 'gs-panel-collapsed'} ${panelLayout.resizing ? 'gs-panel-resizing' : ''}`} aria-label="高斯光束仿真场景">
    <div className="gs-heading">
      <div className="gs-title">
        <button className="icon-button" aria-label="返回仿真场景库" onClick={onDirectory}><ChevronLeft size={20} /></button>
        <h1>高斯光束</h1>
      </div>
      <div className="gs-heading-actions">
        <SceneAssistantToggle />
        <button className="gs-copy-button" onClick={() => { finish(); onExplore(latest.current); }}><Copy size={16} />复制到光路搭建</button>
        <button className={`outline-button${formulaId ? ' is-formula-open' : ''}`} onClick={() => { finish(); onFormula(formulaId ? null : 'radius'); }} aria-expanded={formulaId !== null}><Sigma size={15} />实时公式</button>
        <button className="icon-button" aria-label="全屏查看场景" onClick={() => void fullScreen()}><Maximize size={18} /></button>
      </div>
    </div>

    <div className="gs-workspace" ref={workspace}>
      {/* Left Sidebar: Pure Inputs */}
      {panelOpen && <><aside className="gs-sidebar" style={{ width: panelLayout.width }} aria-label="高斯光束参数调节">
        <div className="gs-sidebar-title">
          <h2><Settings2 size={16} />参数调节</h2>
          <button className="icon-button" aria-label="收起左侧参数" onClick={() => setPanelOpen(false)}><PanelLeftClose size={17} /></button>
        </div>
        <div className="gs-sidebar-scroll">
          <section className="gs-param-group">
            <h3>光源参数</h3>
            <LiveParameter label="波长" symbol="λ" tone="wavelength" value={laser.wavelengthNm} unit="nm" min={380} max={1100} step={1} onStart={start} onFinish={finish} onChange={value => change('wavelengthNm', value)}>
              <div className="gs-presets">{[405, 532, 633, 1064].map(value => <button key={value} type="button" className={laser.wavelengthNm === value ? 'selected' : ''} onClick={() => { start(); change('wavelengthNm', value); finish(); }}>{value}</button>)}</div>
            </LiveParameter>
            <LiveParameter label="束腰半径" symbol="w₀" tone="waist" value={laser.waistMm} unit={waistUnit} unitScale={waistUnit === 'μm' ? 1000 : 1} onToggleUnit={() => setWaistUnit(u => (u === 'mm' ? 'μm' : 'mm'))} min={0.01} max={20} step={0.001} logarithmic snapSlider={snapWaistMm} onStart={start} onFinish={finish} onChange={value => change('waistMm', value)} diagramActive={show('waist')} onToggleDiagram={() => toggleAnnotation('waist')} hint="点击文字开关图中束腰半径 w₀ 标注；点击单位可切换 mm / μm" />
          </section>
          <section className="gs-param-group is-prop">
            <h3>传播与观察</h3>
            <LiveParameter label="束腰位置" symbol="z₀" tone="waist" value={laser.positionMm} unit="mm" min={0} max={Math.max(0, Math.floor(screen.positionMm - 1))} step={0.1} sliderStep={1} onStart={start} onFinish={finish} onChange={value => change('sourcePosition', value)} diagramActive={show('waistPos')} onToggleDiagram={() => toggleAnnotation('waistPos')} hint="点击文字开关图中束腰位置 z₀ 标注" />
            <LiveParameter label="观察位置" symbol="z" tone="screen" value={screen.positionMm} unit="mm" min={Math.min(600, Math.ceil(laser.positionMm + 1))} max={600} step={0.1} sliderStep={1} onStart={start} onFinish={finish} onChange={value => change('screenPosition', value)} diagramActive={show('screenPos')} onToggleDiagram={() => toggleAnnotation('screenPos')} hint="点击文字开关图中观察位置 z 标注" />
          </section>
        </div>
        <div className="gs-sidebar-footer">
          <button className="text-button" onClick={() => { finish(); const next = makeGaussianScene(); dispatch({ type: 'commit', experiment: next }); setZoom(1); setViewOffset(0); setShownAnnotations(new Set()); }}><RotateCcw size={14} />恢复默认</button>
          <span>{saveFailed ? '本机保存不可用' : '已自动保存'}</span>
        </div>
      </aside><div className="gs-panel-resizer" {...panelLayout.separator} /></>}

      {/* Center Canvas: Maximized Airy 2D Propagation View */}
      <main className="gs-visual" aria-label="高斯光束可视化">
        <div className="gs-visual-body">
          <div className="gs-plot" ref={plot} onWheel={event => { if (!drag.current) changeZoom(zoom * (event.deltaY < 0 ? 1.12 : 1 / 1.12), positionFor(event.clientX)); }}>
            {!panelOpen && (
              <div className="gs-clean-floating-left">
                <button className="icon-button" aria-label="展开左侧参数" title="展开参数调节" onClick={() => setPanelOpen(true)}><PanelLeftOpen size={17} /></button>
              </div>
            )}

            <div className={`gs-region gs-region-${beam.region}`} role="note" aria-label="传播区域提示" data-testid="gaussian-region" data-region={beam.region}>
              <strong>{region.title}（{region.condition}）</strong>
              <span>{region.meaning}</span>
            </div>

            <div className="gs-clean-floating-right">
              <button className="icon-button" aria-label="撤销场景调参" title="撤销 (Ctrl+Z)" disabled={!history.past.length} onClick={() => { finish(); dispatch({ type: 'undo' }); }}><Undo2 size={15} /></button>
              <button className="icon-button" aria-label="重做场景调参" title="重做 (Ctrl+Shift+Z)" disabled={!history.future.length} onClick={() => { finish(); dispatch({ type: 'redo' }); }}><Redo2 size={15} /></button>
              {!resultsOpen && <button className="icon-button" aria-label="展开实时结果" title="展开实时结果" onClick={() => setResultsOpen(true)}><PanelRightOpen size={15} /></button>}
            </div>

            <div className="gs-clean-floating-zoom">
              <button className="icon-button" aria-label="缩小传播图" disabled={zoom <= 1} onClick={() => changeZoom(zoom / 1.35)}><Minus size={15} /></button>
              <span>{display(zoom, 2)}×</span>
              <button className="icon-button" aria-label="放大传播图" disabled={zoom >= 16} onClick={() => changeZoom(zoom * 1.35)}><Plus size={15} /></button>
            </div>

            <svg ref={svg} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="高斯光束传播图，束腰中心和观察平面可拖动" data-view-start-mm={startMm} data-view-span-mm={viewSpan} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
              onPointerDown={event => { if (event.button === 0 && zoom > 1) { drag.current = { pointerId: event.pointerId, field: 'pan', initialX: event.clientX, initialStart: viewOffset, offset: 0, spanMm: viewSpan, startMm }; event.currentTarget.setPointerCapture(event.pointerId); } }}>
              <defs>
                <pattern id={`${svgId}-grid`} width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#edf2f7" strokeWidth="1" />
                </pattern>
                <linearGradient id={`${svgId}-beam`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#3b82f6" stopOpacity=".04" />
                  <stop offset=".5" stopColor="#3b82f6" stopOpacity=".14" />
                  <stop offset="1" stopColor="#3b82f6" stopOpacity=".04" />
                </linearGradient>
                <clipPath id={`${svgId}-clip`}><rect x={margin.left} y={margin.top} width={pw} height={ph} /></clipPath>
                <marker id={`${svgId}-dimension`} markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0 L6 3 L0 6" fill="context-stroke" /></marker>
              </defs>

              <rect x={margin.left} y={margin.top} width={pw} height={ph} fill={`url(#${svgId}-grid)`} rx="8" />
              <line className="gs-axis" x1={margin.left} x2={width - margin.right} y1={axisY} y2={axisY} />

              <g clipPath={`url(#${svgId}-clip)`}>
                {show('rayleigh') && <rect x={sourceX} y={margin.top} width={Math.max(0, x(Math.min(endMm, rayleighPosition)) - sourceX)} height={ph} fill="#dbeafe" opacity=".4" />}
                <polygon data-testid="gaussian-envelope" points={`${upper} ${lower}`} fill={`url(#${svgId}-beam)`} />
                <polyline points={upper} fill="none" stroke="#2563eb" strokeWidth="2.3" />
                <polyline points={lower} fill="none" stroke="#2563eb" strokeWidth="2.3" />
                {show('rayleigh') && rayleighPosition <= endMm && <line x1={x(rayleighPosition)} x2={x(rayleighPosition)} y1={margin.top} y2={height - margin.bottom} stroke="#2563eb" strokeDasharray="5 5" strokeWidth="1.4" />}
              </g>

              {sourceInView && <g className="gs-drag-handle" data-testid="gaussian-source" role="slider" tabIndex={0} aria-label="图中束腰位置" aria-valuemin={0} aria-valuemax={screen.positionMm - 1} aria-valuenow={laser.positionMm} onPointerDown={event => startDrag(event, 'sourcePosition')} onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); start(); change('sourcePosition', Math.max(0, Math.min(screen.positionMm - 1, laser.positionMm + (event.key === 'ArrowRight' ? 1 : -1)))); finish(); } }}>
                <rect x={sourceX - 14} y={margin.top} width={28} height={ph} fill="transparent" />
                {show('waistPos') && <>
                  <line x1={sourceX} x2={sourceX} y1={margin.top} y2={height - margin.bottom} stroke="#c16b37" strokeOpacity=".78" strokeDasharray="4 4" strokeWidth="1.5" />
                  <text x={sourceX - (screenSeparation < 48 ? 14 : 0)} y={margin.top - 10} textAnchor={screenSeparation < 48 ? 'end' : 'middle'} className="gs-annotation-symbol gs-waist-symbol">z₀</text>
                </>}
                <circle data-testid="gaussian-waist-point" cx={sourceX} cy={axisY} r={5.5} fill="#c16b37" stroke="#fff" strokeWidth="2" />
              </g>}

              {screenInView && <g className="gs-drag-handle" data-testid="gaussian-screen" role="slider" tabIndex={0} aria-label="图中观察位置" aria-valuemin={laser.positionMm + 1} aria-valuemax={600} aria-valuenow={screen.positionMm} onPointerDown={event => startDrag(event, 'screenPosition')} onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); start(); change('screenPosition', Math.max(laser.positionMm + 1, Math.min(600, screen.positionMm + (event.key === 'ArrowRight' ? 1 : -1)))); finish(); } }}>
                <rect x={screenX - 15} y={margin.top} width={30} height={ph} fill="transparent" />
                <line x1={screenX} x2={screenX} y1={margin.top} y2={height - margin.bottom} stroke="#1f7a61" strokeWidth="1.8" />
                <circle cx={screenX} cy={axisY} r={5.5} fill="#fff" stroke="#1f7a61" strokeWidth="2.2" />
                {show('screenPos') && <text className="gs-annotation-symbol gs-screen-symbol" x={screenX + (screenSeparation < 48 ? 14 : 0)} y={margin.top - 10} textAnchor={screenSeparation < 48 ? 'start' : 'middle'}>z</text>}
              </g>}

              <g className="gs-annotations" data-testid="gaussian-annotations" pointerEvents="none" clipPath={`url(#${svgId}-clip)`}>
                {show('divergence') && sourceInView && width - margin.right - sourceX > 48 && <g className="gs-tone-angle" data-testid="annotation-divergence" data-theta-mrad={beam.divergenceMrad}>
                  <line className="gs-asymptote" x1={sourceX} y1={axisY} x2={x(endMm)} y2={y(slope * (endMm - laser.positionMm))} />
                  <path className="gs-angle-arc" d={`M${sourceX + angleRadius} ${axisY} A${angleRadius} ${angleRadius} 0 0 0 ${angleEnd.x} ${angleEnd.y}`} />
                  <text className="gs-annotation-symbol" x={Math.min(width - margin.right - 14, sourceX + (angleRadius + 20) * Math.cos(shownAngle / 2))} y={axisY - (angleRadius + 20) * Math.sin(shownAngle / 2) - 7}>θ</text>
                </g>}
                {show('rayleigh') && sourceInView && <g className="gs-tone-rayleigh" data-testid="annotation-rayleigh" data-length-mm={beam.rayleighMm}>
                  <line className="gs-dimension" x1={sourceX} x2={rayleighEndX} y1={margin.top + 26} y2={margin.top + 26} markerStart={rayleighEndX - sourceX >= 12 ? `url(#${svgId}-dimension)` : undefined} markerEnd={!rayleighClipped && rayleighEndX - sourceX >= 12 ? `url(#${svgId}-dimension)` : undefined} />
                  <line className="gs-dimension" x1={sourceX} x2={sourceX} y1={margin.top + 18} y2={margin.top + 34} />
                  {!rayleighClipped ? <line className="gs-dimension" x1={rayleighEndX} x2={rayleighEndX} y1={margin.top + 18} y2={margin.top + 34} /> : <path className="gs-dimension" d={`M${rayleighEndX - 8} ${margin.top + 22} l8 4 l-8 4`} fill="none" />}
                  <text className="gs-annotation-symbol" x={(sourceX + rayleighEndX) / 2} y={margin.top + 17} textAnchor="middle">z<tspan baselineShift="sub" fontSize="10">R</tspan>{rayleighClipped ? ' …' : ''}</text>
                </g>}
                {show('waist') && sourceInView && <g className="gs-tone-waist" data-testid="annotation-waist" data-radius-mm={laser.waistMm}>
                  <line className="gs-dimension" x1={sourceX} x2={waistDimensionX + (waistDimensionX > sourceX ? -4 : 4)} y1={y(laser.waistMm)} y2={y(laser.waistMm)} />
                  <line className="gs-dimension" x1={waistDimensionX} x2={waistDimensionX} y1={axisY} y2={y(laser.waistMm)} markerStart={waistPixels >= 12 ? `url(#${svgId}-dimension)` : undefined} markerEnd={waistPixels >= 12 ? `url(#${svgId}-dimension)` : undefined} />
                  <text className="gs-annotation-symbol" x={waistDimensionX + (waistDimensionX > sourceX ? 8 : -8)} y={(axisY + y(laser.waistMm)) / 2 + (waistPixels < 16 ? -14 : 5)} textAnchor={waistDimensionX > sourceX ? 'start' : 'end'}>w₀</text>
                </g>}
                {show('screen-radius') && screenInView && <g className="gs-tone-screen" data-testid="annotation-screen-radius" data-radius-mm={beam.screenRadiusMm}>
                  <line className="gs-dimension gs-screen-dimension" x1={screenX} x2={screenDimensionX} y1={y(beam.screenRadiusMm)} y2={y(beam.screenRadiusMm)} />
                  <line className="gs-dimension gs-screen-dimension" x1={screenDimensionX} x2={screenDimensionX} y1={axisY} y2={y(beam.screenRadiusMm)} markerStart={`url(#${svgId}-dimension)`} markerEnd={`url(#${svgId}-dimension)`} />
                  <text className="gs-annotation-symbol gs-screen-symbol" x={screenDimensionX + (screenDimensionX > screenX ? 9 : -9)} y={(axisY + y(beam.screenRadiusMm)) / 2 - (Math.abs(y(beam.screenRadiusMm) - axisY) < 20 ? 14 : -5)} textAnchor={screenDimensionX > screenX ? 'start' : 'end'}>w(z)</text>
                </g>}
                {show('distance') && sourceInView && screenInView && <g className="gs-tone-distance" data-testid="annotation-distance" data-length-mm={beam.distanceMm}>
                  <line className="gs-dimension" x1={sourceX} x2={screenX} y1={margin.top + ph - 18} y2={margin.top + ph - 18} markerStart={screenSeparation >= 12 ? `url(#${svgId}-dimension)` : undefined} markerEnd={screenSeparation >= 12 ? `url(#${svgId}-dimension)` : undefined} />
                  <text className="gs-annotation-symbol" x={(sourceX + screenX) / 2} y={margin.top + ph - 25} textAnchor="middle">d</text>
                </g>}
              </g>
            </svg>
          </div>
        </div>
      </main>

      {/* Right Sidebar: Pure Real-Time Results (Zero Scrolling) */}
      {resultsOpen && <><div className="gs-panel-resizer" {...panelLayout.results.separator} /><aside className="gs-clean-results" style={{ width: panelLayout.results.width }} aria-label="高斯光束实时结果">
        <div className="gs-sidebar-title">
          <h2>实时结果</h2>
          <button className="icon-button" aria-label="收起实时结果" onClick={() => setResultsOpen(false)}><X size={16} /></button>
        </div>
        <div className="gs-clean-results-body">
          <div className="gs-hero-result-card">
            <div className="gs-hero-result-head">
              <button type="button" className="gs-quantity-toggle" aria-label="在图中切换显示光斑半径" aria-pressed={show('screen-radius')} title={show('screen-radius') ? '点击隐藏图中 w(z) 标注' : '点击在图中显示 w(z) 标注'} onClick={() => toggleAnnotation('screen-radius')}>
                光斑半径 <i className="gs-quantity-symbol">w(z)</i>
              </button>
              <button type="button" className={`sf-why-btn${formulaId === 'radius' ? ' active' : ''}`} title="查看光斑半径计算公式" aria-label="查看光斑半径计算公式" onClick={() => openQuantityFormula('radius', 'screen-radius')}><Sigma size={12} /></button>
            </div>
            <strong className="gs-hero-result-value" data-testid="gaussian-screen-radius">{radiusOut.value}{radiusOut.unit && <span>{radiusOut.unit}</span>}</strong>
          </div>

          <section className="gs-metrics-card" aria-label="传播特征量">
            <h3>传播特征量</h3>
            <dl className="gs-metrics-list">
              <div className="gs-tone-rayleigh">
                <dt><button type="button" className="gs-quantity-toggle" aria-label="在图中切换显示瑞利长度" aria-pressed={show('rayleigh')} title={show('rayleigh') ? '点击隐藏图中 z_R 标注' : '点击在图中显示 z_R 标注'} onClick={() => toggleAnnotation('rayleigh')}>瑞利长度 <i className="gs-quantity-symbol">z<sub>R</sub></i></button></dt>
                <dd data-testid="gaussian-rayleigh">{rayleighOut.value}{rayleighOut.unit && <span>{rayleighOut.unit}</span>}</dd>
                <button type="button" className={`sf-why-btn${formulaId === 'rayleigh' ? ' active' : ''}`} title="查看瑞利长度计算公式" aria-label="查看瑞利长度计算公式" onClick={() => openQuantityFormula('rayleigh', 'rayleigh')}><Sigma size={12} /></button>
              </div>
              <div className="gs-tone-angle">
                <dt title="θ 是远处光束扩展方向与光轴的夹角"><button type="button" className="gs-quantity-toggle" aria-label="在图中切换显示发散半角" aria-pressed={show('divergence')} title={show('divergence') ? '点击隐藏图中 θ 标注' : '点击在图中显示 θ 标注'} onClick={() => toggleAnnotation('divergence')}>发散半角 <i className="gs-quantity-symbol">θ</i></button></dt>
                <dd data-testid="gaussian-divergence">{divergenceOut.value}{divergenceOut.unit && <span>{divergenceOut.unit}</span>}</dd>
                <button type="button" className={`sf-why-btn${formulaId === 'divergence' ? ' active' : ''}`} title="查看发散半角计算公式" aria-label="查看发散半角计算公式" onClick={() => openQuantityFormula('divergence', 'divergence')}><Sigma size={12} /></button>
              </div>
              <div className="gs-tone-distance">
                <dt><button type="button" className="gs-quantity-toggle" aria-label="在图中切换显示距束腰距离" aria-pressed={show('distance')} title={show('distance') ? '点击隐藏图中 d 标注' : '点击在图中显示 d 标注'} onClick={() => toggleAnnotation('distance')}>距束腰 <i className="gs-quantity-symbol">d</i></button></dt>
                <dd>{distanceOut.value}{distanceOut.unit && <span>{distanceOut.unit}</span>}</dd>
                <button type="button" className={`sf-why-btn${formulaId === 'radius' && show('distance') ? ' active' : ''}`} title="查看传播半径公式" aria-label="查看距束腰相关公式" onClick={() => openQuantityFormula('radius', 'distance')}><Sigma size={12} /></button>
              </div>
              <div className="gs-curvature">
                <dt title="波前曲率半径描述等相面弯曲程度，不绘制在包络图上"><span>波前曲率半径 <i className="gs-quantity-symbol">R(z)</i></span></dt>
                <dd data-testid="gaussian-wavefront-radius">{curvatureOut.value}{curvatureOut.unit && <span>{curvatureOut.unit}</span>}</dd>
                <button type="button" className={`sf-why-btn${formulaId === 'curvature' ? ' active' : ''}`} title="查看波前曲率半径计算公式" aria-label="查看波前曲率半径计算公式" onClick={() => openQuantityFormula('curvature')}><Sigma size={12} /></button>
              </div>
            </dl>
          </section>
        </div>
      </aside></>}
    </div>

    {formulaId && <FormulaSheet initialId={formulaId} onSelect={onFormula} values={{ wavelengthNm: laser.wavelengthNm, waistMm: laser.waistMm, distanceMm: beam.distanceMm, radiusMm: beam.screenRadiusMm, offsetMm: beam.screenRadiusMm }} shownAnnotations={shownAnnotations} onToggleAnnotation={toggleAnnotation} onClose={() => onFormula(null)} />}
    <aside hidden={!assistantOpen} className="gs-drawer gs-assistant" aria-label="场景AI助手"><button className="gs-assistant-close icon-button" aria-label="关闭场景AI助手" onClick={onCloseAssistant}><X size={18} /></button><SceneAssistant sceneState={gaussianSceneState(experiment)} editing={preview !== null} onApplyScene={state => applyAssistant(experimentFromGaussianScene(state, latest.current))} onRestoreScene={(before, after) => restoreAssistant(experimentFromGaussianScene(before, latest.current), experimentFromGaussianScene(after, latest.current))} /></aside>
    {notice && <div className="gs-notice" role="status"><Sparkles size={16} /><span>{notice}</span><button className="icon-button" aria-label="关闭场景提示" onClick={() => setNotice(null)}><X size={15} /></button></div>}
  </section>;
}
