import SceneAssistantToggle from './SceneAssistantToggle';
import { useCallback, useEffect, useId, useReducer, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Sigma, ChevronLeft, Copy, Maximize, Minus, PanelLeftClose, PanelLeftOpen, Plus, Redo2, RotateCcw, ScanLine, Settings2, Undo2, X } from 'lucide-react';
import { DEFAULT_EXPANDER, EXPANDER_DRAFT_KEY, EXPANDER_FIELDS, expanderBuilderCopy, expanderHistory, gaussianExpander, parseExpander, type ExpanderHistory, type ExpanderParameters, expanderFields, collimatedPosition } from './gaussianExpander';
import AssistantPanel from './AssistantPanel';
import type { SceneState } from './sceneRuntime';
import GaussianExpanderFormulaSheet from './GaussianExpanderFormulaSheet';
import GaussianExpanderAnnotations, { DEFAULT_EXPANDER_ANNOTATIONS, QuantityLabel, readExpanderAnnotations, saveExpanderAnnotations, isExpanderAnnotation, type ExpanderAnnotation } from './GaussianExpanderAnnotations';
import { useScenePanelWidth } from './useScenePanelWidth';
import { formatSmartUnit, snapLogValue } from './smartUnit';
import type { Experiment } from './model';
import './gaussian-scene.css';
import './gaussian-focus.css';
import './gaussian-expander.css';

const fmt = (v: number, digits = 4) => !Number.isFinite(v) ? '∞' : (Math.abs(v) >= 1e6 || Math.abs(v) > 0 && Math.abs(v) < .0001) ? v.toExponential(3) : Math.abs(v) > 0 && Math.abs(v) < .01 ? Number(v.toPrecision(4)).toString() : Number(v.toFixed(digits)).toString();
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
type Field = keyof ExpanderParameters;
type View = { startMm: number; spanMm: number; radiusMm: number; centerRadiusMm: number };
function fitView(p: ExpanderParameters): View {
  const b = gaussianExpander(p);
  const positions = [0, 600, p.firstPositionMm, p.secondPositionMm, p.observationMm, p.waistPositionMm];
  const min = Math.min(...positions), max = Math.max(...positions), span = Math.max(600, max - min) * 1.15;
  const startMm = (min + max - span) / 2;
  return { startMm, spanMm: span, radiusMm: Math.max(b.radiusAt(startMm), b.radiusAt(startMm + span), b.firstRadiusMm, b.secondRadiusMm) * 1.2, centerRadiusMm: 0 };
}
function readExpander() {
  try { const stored = localStorage.getItem(EXPANDER_DRAFT_KEY); if (stored) return parseExpander(JSON.parse(stored)); } catch { /* Preserve malformed saved data until a valid edit. */ }
  return { ...DEFAULT_EXPANDER };
}

function Parameter({ field, value, start, finish, change, marked, toggle }: { field: typeof EXPANDER_FIELDS[number]; value: number; start: () => void; finish: () => void; change: (value: number) => void; marked: boolean; toggle?: () => void }) {
  const [draft, setDraft] = useState(String(value)), [error, setError] = useState(false);
  useEffect(() => { setDraft(String(value)); setError(false); }, [value]);
  const submit = () => {
    const n = Number(draft);
    if (!draft.trim() || !Number.isFinite(n) || n < field.min || n > field.max) { setError(true); return; }
    setError(false); start(); change(n); finish();
  };
  const logarithmic = field.key === 'waistMm' || field.key === 'firstFocalMm' || field.key === 'secondFocalMm';
  const fraction = logarithmic ? Math.log(value / field.min) / Math.log(field.max / field.min) : (value - field.min) / (field.max - field.min);
  return <div className={`gs-parameter gs-tone-${field.tone}`}>
    <div className="gexpander-parameter-line">{toggle ? <QuantityLabel label={field.label} active={marked} onClick={toggle}>{field.label}<i className="gs-quantity-symbol">{field.symbol}</i></QuantityLabel> : <span className="gexpander-quantity-text">{field.label}<i className="gs-quantity-symbol">{field.symbol}</i></span>}<div className="gs-number"><input aria-label={field.label} aria-invalid={error} type="number" min={field.min} max={field.max} step={field.step} value={draft} onChange={e => { setDraft(e.target.value); setError(false); }} onBlur={submit} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /><span>{field.unit}</span></div></div>
    <input type="range" aria-label={`${field.label}滑杆`} min={logarithmic ? 0 : field.min} max={logarithmic ? 1000 : field.max} step={logarithmic ? 1 : field.step} value={logarithmic ? fraction * 1000 : value}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); start(); }} onChange={e => { start(); const n = Number(e.target.value); change(logarithmic ? snapLogValue(field.min * (field.max / field.min) ** (n / 1000), field.min, field.max) : n); }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onBlur={finish} onKeyDown={e => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) start(); }} onKeyUp={finish}
      style={{ '--range-fill': `${fraction * 100}%` } as CSSProperties} />
    {error && <small className="gs-error" role="alert">请输入 {field.min}–{field.max} {field.unit}。</small>}
  </div>;
}

export default function GaussianExpanderScene({ onDirectory, onExplore, assistantOpen, onCloseAssistant }: { onDirectory: () => void; onExplore: (e: Experiment) => void; assistantOpen: boolean; onCloseAssistant: () => void }) {
  const [initial] = useState(readExpander);
  const [history, dispatch] = useReducer(expanderHistory, { past: [], present: initial, future: [] } as ExpanderHistory);
  const [preview, setPreview] = useState<ExpanderParameters | null>(null);
  const p = preview ?? history.present;
  const latest = useRef(p); latest.current = p;
  const pending = useRef<ExpanderParameters | null>(null), gesture = useRef(false), raf = useRef<number | null>(null);
  const [panelOpen, setPanelOpen] = useState(true), [resultsOpen, setResultsOpen] = useState(true), [formulaOpen, setFormulaOpen] = useState(false), [formulaTopic, setFormulaTopic] = useState<string>('magnification');
  const openFormulaTopic = (topicId: string) => { finish(); setFormulaTopic(topicId); setFormulaOpen(true); };
  const [annotations, setAnnotations] = useState(readExpanderAnnotations);
  const annotated = (key: ExpanderAnnotation) => annotations.includes(key);
  const toggleAnnotation = (key: ExpanderAnnotation) => setAnnotations(layers => layers.includes(key) ? layers.filter(k => k !== key) : [...layers, key]);
  const quantityLabel = (key: ExpanderAnnotation, label: string, symbol?: string) => <QuantityLabel label={label} active={annotated(key)} onClick={() => toggleAnnotation(key)}>{label}{symbol && <i className="gs-quantity-symbol">{symbol}</i>}</QuantityLabel>;
  useEffect(() => saveExpanderAnnotations(annotations), [annotations]);
  const [view, setView] = useState(() => fitView(initial)), [zoom, setZoom] = useState(1);
  const [notice, setNotice] = useState(''), [saveFailed, setSaveFailed] = useState(false);
  const root = useRef<HTMLElement>(null), workspace = useRef<HTMLDivElement>(null), plot = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const layout = useScenePanelWidth(workspace, resultsOpen, panelOpen,{onLeftClose:()=>setPanelOpen(false),onRightClose:()=>setResultsOpen(false)});
  const [size, setSize] = useState({ width: 800, height: 550 });
  const uid = useId().replace(/:/g, '');
  const start = useCallback(() => { gesture.current = true; }, []);
  const change = useCallback((field: Field, value: number) => {
    const next = { ...latest.current, [field]: value };
    latest.current = next; pending.current = next;
    if (raf.current === null) raf.current = requestAnimationFrame(() => { raf.current = null; setPreview(pending.current); });
  }, []);
  const finish = useCallback(() => {
    if (!gesture.current) return;
    gesture.current = false;
    if (raf.current !== null) { cancelAnimationFrame(raf.current); raf.current = null; }
    if (pending.current) dispatch({ type: 'commit', parameters: pending.current });
    pending.current = null; setPreview(null);
  }, []);
  useEffect(() => () => { if (raf.current !== null) cancelAnimationFrame(raf.current); }, []);
  useEffect(() => { try { localStorage.setItem(EXPANDER_DRAFT_KEY, JSON.stringify(history.present)); setSaveFailed(false); } catch { setSaveFailed(true); } }, [history.present]);
  useEffect(() => {
    const el = plot.current; if (!el) return;
    const observer = new ResizeObserver(entries => { const { width, height } = entries[0].contentRect; if (width > 0 && height > 0) setSize({ width, height }); });
    observer.observe(el); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element)?.closest('input,textarea,select,[contenteditable=true]') || document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) { e.preventDefault(); finish(); dispatch({ type: e.key.toLowerCase() === 'y' || e.shiftKey ? 'redo' : 'undo' }); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [finish]);
  const beam = gaussianExpander(p), copy = expanderBuilderCopy(p), collimation = collimatedPosition(p);
  const width = Math.max(240, size.width), height = Math.max(240, size.height);
  const margin = { left: 52, right: 26, top: 96, bottom: 64 };
  const pw = width - margin.left - margin.right, ph = height - margin.top - margin.bottom;
  const endMm = view.startMm + view.spanMm;
  const x = (z: number) => margin.left + (z - view.startMm) / view.spanMm * pw;
  const y = (r: number) => margin.top + ph / 2 - (r - view.centerRadiusMm) / view.radiusMm * ph / 2;
  const axisY = y(0), observationX = x(p.observationMm);
  const visible = (z: number) => z >= view.startMm && z <= endMm;
  const labelX = (z: number, halfWidth = 35) => clamp(x(z), margin.left + halfWidth, width - margin.right - halfWidth);
  const polyline = (low: number, high: number, radius: (z: number) => number, extras: number[] = []) => {
    if (low > high) return null;
    const positions = [...Array.from({ length: 241 }, (_, i) => low + (high - low) * i / 240), ...extras.filter(z => z >= low && z <= high)].sort((a, b) => a - b);
    const upper = positions.map(z => `${x(z)},${y(radius(z))}`).join(' '), lower = [...positions].reverse().map(z => `${x(z)},${y(-radius(z))}`).join(' ');
    return { upper, lower };
  };
  const inputPath = polyline(view.startMm, Math.min(endMm, p.firstPositionMm), beam.input.radiusAt, [p.waistPositionMm]);
  const middlePath = polyline(Math.max(view.startMm, p.firstPositionMm), Math.min(endMm, p.secondPositionMm), beam.middle.radiusAt, [beam.middle.waistPositionMm]);
  const outputPath = polyline(Math.max(view.startMm, p.secondPositionMm), endMm, beam.output.radiusAt, [beam.output.waistPositionMm]);
  const drag = useRef<{ id: number; field: Field | 'pan'; clientX: number; clientY: number; value: number; view: View; pw: number; ph: number } | null>(null);
  const startDrag = (e: ReactPointerEvent<SVGElement>, field: Field) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation(); e.currentTarget.focus(); start();
    drag.current = { id: e.pointerId, field, clientX: e.clientX, clientY: e.clientY, value: latest.current[field], view, pw, ph };
    svg.current?.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.clientX, dy = e.clientY - d.clientY;
    if (d.field === 'pan') { setView({ ...d.view, startMm: d.view.startMm - dx / d.pw * d.view.spanMm, centerRadiusMm: d.view.centerRadiusMm + dy / d.ph * d.view.radiusMm * 2 }); return; }
    const f = expanderFields(latest.current).find(f => f.key === d.field)!;
    change(d.field, Number(clamp(d.value + dx / d.pw * d.view.spanMm, f.min, f.max).toFixed(1)));
  };
  const endDrag = () => { if (drag.current?.field !== 'pan') finish(); drag.current = null; };
  const adjustZoom = (factor: number, rx = .5, ry = .5) => {
    const nextZoom = clamp(zoom * factor, .25, 16), scale = zoom / nextZoom;
    const spanMm = view.spanMm * scale, radiusMm = view.radiusMm * scale;
    const anchorZ = view.startMm + rx * view.spanMm, anchorR = view.centerRadiusMm + (1 - 2 * ry) * view.radiusMm;
    setView({ startMm: anchorZ - rx * spanMm, spanMm, radiusMm, centerRadiusMm: anchorR - (1 - 2 * ry) * radiusMm }); setZoom(nextZoom);
  };
  const wheelHandler = useRef<(e: WheelEvent) => void>(() => {});
  wheelHandler.current = e => {
    e.preventDefault(); const box = plot.current!.getBoundingClientRect();
    adjustZoom(Math.exp(-e.deltaY * .0015), clamp((e.clientX - box.left - margin.left) / pw, 0, 1), clamp((e.clientY - box.top - margin.top) / ph, 0, 1));
  };
  useEffect(() => { const el = plot.current; if (!el) return; const onWheel = (e: WheelEvent) => wheelHandler.current(e); el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); }, []);
  const keyboardMove = (e: React.KeyboardEvent<SVGGElement>, field: Field) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault(); const f = expanderFields(latest.current).find(f => f.key === field)!; start();
    change(field, Number(clamp(latest.current[field] + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 10 : .1), f.min, f.max).toFixed(1))); finish();
  };
  const handleProps = (field: Field, label: string) => ({ role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuemin': expanderFields(p).find(f => f.key === field)!.min, 'aria-valuemax': expanderFields(p).find(f => f.key === field)!.max, 'aria-valuenow': p[field], onPointerDown: (e: ReactPointerEvent<SVGGElement>) => startDrag(e, field), onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => keyboardMove(e, field) });
  const applyAssistant = (state: SceneState) => {
    if (state.sceneId !== 'beam-transformation-1' || gesture.current || document.activeElement?.matches('.gaussian-expander-scene .gs-parameter input')) return false;
    try { const parameters = parseExpander(state.parameters); dispatch({ type: 'commit', parameters }); return true; } catch { return false; }
  };
  const restoreAssistant = (before: SceneState, after: SceneState) => {
    if (gesture.current || JSON.stringify(parseExpander(after.parameters)) !== JSON.stringify(latest.current)) return false;
    const previous = history.past.at(-1);
    if (previous && EXPANDER_FIELDS.every(f => previous[f.key] === before.parameters[f.key])) {
      dispatch({ type: 'undo' }); return true;
    }
    return applyAssistant(before);
  };
  const focusAt = (z: number) => setView(v => ({ ...v, startMm: z - v.spanMm / 2, centerRadiusMm: 0 }));
  const divOut = formatSmartUnit(beam.divergenceMrad, 'mrad');
  const divIn = formatSmartUnit(beam.input.divergenceMrad, 'mrad');
  const obsOut = formatSmartUnit(beam.observationRadiusMm, 'mm');
  const firstRadOut = formatSmartUnit(beam.firstRadiusMm, 'mm');
  const secondRadOut = formatSmartUnit(beam.secondRadiusMm, 'mm');
  return <section ref={root} className={`gaussian-scene gaussian-focus-scene gaussian-expander-scene ${layout.resizing ? 'gs-panel-resizing' : ''}`} aria-label="激光扩束与准直场景">
    <div className="gs-heading"><div className="gs-title"><button className="icon-button" aria-label="返回仿真场景库" onClick={onDirectory}><ChevronLeft size={20}/></button><h1>激光扩束与准直</h1></div><div className="gs-heading-actions"><SceneAssistantToggle/><button className="gs-copy-button" disabled={!copy.experiment} title={copy.reason} onClick={() => { finish(); const result = expanderBuilderCopy(latest.current); if (result.experiment) onExplore(result.experiment); }}><Copy size={16}/>复制到光路搭建</button><button className={`outline-button${formulaOpen ? " is-formula-open" : ""}`} aria-expanded={formulaOpen} onClick={() => { finish(); setFormulaOpen(open => !open); }}><Sigma size={15}/>实时公式</button><button className="icon-button" aria-label="全屏查看场景" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => setNotice('浏览器未开启全屏。'))}><Maximize size={18}/></button></div></div>
    <div className="gs-workspace" ref={workspace}>
      {panelOpen && <><aside className="gs-sidebar" style={{ width: layout.width }} aria-label="扩束参数"><div className="gs-sidebar-title"><h2><Settings2 size={16}/>参数调节</h2><button className="icon-button" aria-label="收起左侧参数" onClick={() => setPanelOpen(false)}><PanelLeftClose size={17}/></button></div><div className="gs-sidebar-scroll">
        <div className="gexpander-type"><label>装置类型<select aria-label="选择扩束装置类型" value={p.firstKind} onChange={e => { finish(); dispatch({ type: 'commit', parameters: { ...latest.current, firstKind: Number(e.target.value) } }); }}><option value={-1}>伽利略式</option><option value={1}>开普勒式</option></select></label></div>
        {[{ title: '入射光束', keys: ['wavelengthNm', 'waistMm', 'waistPositionMm'] }, { title: p.firstKind < 0 ? '第一镜 · 发散' : '第一镜 · 会聚', keys: ['firstFocalMm', 'firstPositionMm'] }, { title: '第二镜 · 会聚', keys: ['secondFocalMm', 'secondPositionMm'] }, { title: '观察平面', keys: ['observationMm'] }].map(section => <section key={section.title}><h3>{section.title}</h3>{expanderFields(p).filter(f => section.keys.includes(f.key)).map(f => <Parameter key={f.key} field={f} value={p[f.key]} start={start} finish={finish} change={value => change(f.key, value)} marked={isExpanderAnnotation(f.key) && annotated(f.key)} toggle={isExpanderAnnotation(f.key) && (!(f.key === 'waistMm' || f.key === 'waistPositionMm') || p.waistPositionMm <= p.firstPositionMm) ? () => toggleAnnotation(f.key as ExpanderAnnotation) : undefined}/>)}{section.keys.includes('firstPositionMm') && <p className="gexpander-lens-radius gs-tone-lens">{quantityLabel('firstRadius', '第一镜处光束半径', 'w₁')}<span>{firstRadOut.valueText} {firstRadOut.unit}</span></p>}{section.keys.includes('secondPositionMm') && <p className="gexpander-lens-radius gs-tone-output">{quantityLabel('secondRadius', '第二镜处光束半径', 'w₂')}<span>{secondRadOut.valueText} {secondRadOut.unit}</span></p>}{section.keys.includes('secondPositionMm') && <div className="gexpander-collimate"><span>{quantityLabel('spacing', '镜间距')} {fmt(beam.spacingMm, 3)} mm</span><button className="text-button" disabled={collimation.positionMm === null} title={collimation.reason} onClick={() => { finish(); const result = collimatedPosition(latest.current); if (result.positionMm !== null) dispatch({ type: 'commit', parameters: { ...latest.current, secondPositionMm: result.positionMm } }); }}>调到准直</button></div>}</section>)}
      </div><div className="gs-sidebar-footer"><button className="text-button" onClick={() => { finish(); dispatch({ type: 'commit', parameters: DEFAULT_EXPANDER }); setView(fitView(DEFAULT_EXPANDER)); setZoom(1); setAnnotations([...DEFAULT_EXPANDER_ANNOTATIONS]); }}><RotateCcw size={14}/>恢复默认</button><span>{saveFailed ? '本机保存不可用' : '已自动保存'}</span></div></aside><div className="gs-panel-resizer" {...layout.separator}/></>}
      <main className="gs-visual"><div className="gs-toolbar"><div className="gs-toolbar-left">{!panelOpen && <button className="icon-button" aria-label="展开左侧参数" onClick={() => setPanelOpen(true)}><PanelLeftOpen size={17}/></button>}<span className="gfocus-view-title">传播包络</span></div><div className="gs-toolbar-right"><button className="icon-button" aria-label="撤销扩束参数" disabled={!history.past.length} onClick={() => { finish(); dispatch({ type: 'undo' }); }}><Undo2 size={16}/></button><button className="icon-button" aria-label="重做扩束参数" disabled={!history.future.length} onClick={() => { finish(); dispatch({ type: 'redo' }); }}><Redo2 size={16}/></button>{!resultsOpen && <button className="gs-spot-toggle" aria-label="展开扩束结果" onClick={() => setResultsOpen(true)}><ScanLine size={15}/>结果</button>}</div></div>
        <div className="gs-plot" ref={plot}>
          <div className="gfocus-outside">{[['第一镜', p.firstPositionMm], ['第二镜', p.secondPositionMm], ['观察面', p.observationMm]].map(([name, position]) => !visible(Number(position)) && <button key={name} onClick={() => focusAt(Number(position))}>{name}在视野外 · 定位</button>)}</div>
          <svg ref={svg} viewBox={`0 0 ${width} ${height}`} aria-label="双透镜扩束传播包络，可拖动两镜、入射束腰和观察位置" data-testid="expander-plot" data-start-mm={view.startMm} data-span-mm={view.spanMm} data-radius-mm={view.radiusMm} data-center-radius-mm={view.centerRadiusMm} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onPointerDown={e => { if (e.button !== 0) return; drag.current = { id: e.pointerId, field: 'pan', clientX: e.clientX, clientY: e.clientY, value: 0, view, pw, ph }; e.currentTarget.setPointerCapture(e.pointerId); }}>
            <defs><clipPath id={`${uid}-clip`}><rect x={margin.left} y={margin.top} width={pw} height={ph}/></clipPath><linearGradient id={`${uid}-beam`}><stop stopColor="#9dc3ea" stopOpacity=".16"/><stop offset="1" stopColor="#78a9db" stopOpacity=".3"/></linearGradient></defs>
            {Array.from({ length: 6 }, (_, i) => { const z = view.startMm + view.spanMm * i / 5; return <g key={i}><line className="gs-grid" x1={x(z)} x2={x(z)} y1={margin.top} y2={height - margin.bottom}/><text x={x(z)} y={height - margin.bottom + 21} textAnchor="middle">{fmt(z, 1)}</text></g>; })}
            {[-1, -.5, 0, .5, 1].map(t => { const r = view.centerRadiusMm + t * view.radiusMm; return <g key={t}><line className="gs-grid" x1={margin.left} x2={width - margin.right} y1={y(r)} y2={y(r)}/><text x={margin.left - 8} y={y(r) + 4} textAnchor="end">{fmt(r, 3)}</text></g>; })}
            <text className="gs-axis-label" x={margin.left} y={margin.top - 70}>横向 / mm</text><text className="gs-axis-label" x={width - margin.right} y={height - 15} textAnchor="end">位置 z / mm →</text>
            <g clipPath={`url(#${uid}-clip)`}>
              <line className="gs-axis" x1={margin.left} x2={width - margin.right} y1={axisY} y2={axisY}/>
              {[inputPath, middlePath, outputPath].map((path, i) => path && <g key={i} data-testid={['expander-input-envelope', 'expander-middle-envelope', 'expander-output-envelope'][i]}><polygon points={`${path.upper} ${path.lower}`} fill={`url(#${uid}-beam)`}/><polyline points={path.upper} fill="none" stroke="#607fa7" strokeWidth={2.6}/><polyline points={path.lower} fill="none" stroke="#607fa7" strokeWidth={2.6}/></g>)}
              {beam.intermediateWaist && visible(beam.middle.waistPositionMm) && <g data-testid="expander-intermediate-waist" data-position-mm={beam.middle.waistPositionMm}><line x1={x(beam.middle.waistPositionMm)} x2={x(beam.middle.waistPositionMm)} y1={margin.top} y2={height - margin.bottom} stroke="#8a5eac" strokeDasharray="4 5"/><circle cx={x(beam.middle.waistPositionMm)} cy={axisY} r={4} fill="#8a5eac" stroke="#fff" strokeWidth={2}/></g>}
              {p.waistPositionMm <= p.firstPositionMm && visible(p.waistPositionMm) && <g className="gs-drag-handle" data-testid="expander-input-waist" {...handleProps('waistPositionMm', '图中入射束腰位置')}><rect x={x(p.waistPositionMm) - 12} y={margin.top} width={24} height={ph} fill="transparent"/><line x1={x(p.waistPositionMm)} x2={x(p.waistPositionMm)} y1={margin.top} y2={height - margin.bottom} stroke="#c16b37" strokeDasharray="3 5" visibility={annotated('waistPositionMm') ? 'visible' : 'hidden'}/><circle cx={x(p.waistPositionMm)} cy={axisY} r={5} fill="#c16b37" stroke="#fff" strokeWidth={2}/></g>}
              {[{ field: 'firstPositionMm' as const, label: '第一镜', positive: p.firstKind > 0, color: '#357fc6' }, { field: 'secondPositionMm' as const, label: '第二镜', positive: true, color: '#8a5eac' }].map(({ field, label, positive, color }) => { const sx = x(p[field]); return visible(p[field]) && <g key={field} className="gs-drag-handle" data-testid={field === 'firstPositionMm' ? 'expander-first-lens' : 'expander-second-lens'} {...handleProps(field, '图中' + label + '位置')}><rect x={sx - 14} y={margin.top} width={28} height={ph} fill="transparent"/><path d={positive ? `M${sx} ${margin.top + 12} Q${sx + 19} ${margin.top + ph / 2} ${sx} ${height - margin.bottom - 12} Q${sx - 19} ${margin.top + ph / 2} ${sx} ${margin.top + 12}Z` : `M${sx - 14} ${margin.top + 12} H${sx + 14} Q${sx - 8} ${margin.top + ph / 2} ${sx + 14} ${height - margin.bottom - 12} H${sx - 14} Q${sx + 8} ${margin.top + ph / 2} ${sx - 14} ${margin.top + 12}Z`} fill="#c4dcf3" fillOpacity=".38" stroke={color} strokeWidth={1.8}/><circle cx={sx} cy={axisY} r={5} fill={color} stroke="#fff" strokeWidth={2}/></g>; })}
              {visible(p.observationMm) && <g className="gs-drag-handle" data-testid="expander-observation" {...handleProps('observationMm', '图中观察位置')}><rect x={observationX - 12} y={margin.top} width={24} height={ph} fill="transparent"/><line x1={observationX} x2={observationX} y1={margin.top} y2={height - margin.bottom} stroke="#26836a" strokeWidth={1.8}/><circle cx={observationX} cy={axisY} r={5} fill="#fff" stroke="#26836a" strokeWidth={2}/></g>}
            </g>
            {p.waistPositionMm <= p.firstPositionMm && annotated('waistPositionMm') && visible(p.waistPositionMm) && <g data-testid="expander-annotation-waistPositionMm" className="gs-drag-handle" {...handleProps('waistPositionMm', '入射束腰位置顶部把手')}><rect x={labelX(p.waistPositionMm) - 14} y={margin.top - 65} width={28} height={18} fill="transparent"/><text className="gs-annotation-symbol" x={labelX(p.waistPositionMm)} y={margin.top - 50} textAnchor="middle" style={{ fill: '#c16b37' }}>z₀</text></g>}
            {[{ field: 'firstPositionMm' as const, symbol: 'z₁', dy: 18, color: '#357fc6' }, { field: 'secondPositionMm' as const, symbol: 'z₂', dy: 34, color: '#8a5eac' }, { field: 'observationMm' as const, symbol: 'z', dy: 66, color: '#26836a' }].map(({ field, symbol, dy, color }) => annotated(field) && visible(p[field]) && <g key={field} data-testid={`expander-annotation-${field}`} className="gs-drag-handle" {...handleProps(field, symbol + '顶部把手')}><rect x={labelX(p[field]) - 14} y={margin.top - dy - 15} width={28} height={18} fill="transparent"/><text className="gs-annotation-symbol" x={labelX(p[field])} y={margin.top - dy} textAnchor="middle" style={{ fill: color }}>{symbol}</text></g>)}
            {beam.intermediateWaist && visible(beam.middle.waistPositionMm) && <text className="gs-annotation-symbol" x={labelX(beam.middle.waistPositionMm)} y={height - 23} textAnchor="middle" style={{ fill: '#8a5eac' }}>中间束腰</text>}
            <GaussianExpanderAnnotations parameters={p} beam={beam} layers={annotations} width={width} height={height} margin={margin} x={x} y={y} clipId={`${uid}-clip`}/>
          </svg>
        </div><div className="gs-visual-footer"><div className="gs-plot-controls"><button className="icon-button" aria-label="缩小传播图" disabled={zoom <= .25} onClick={() => adjustZoom(1 / 1.35)}><Minus size={16}/></button><span>{fmt(zoom, 2)}×</span><button className="icon-button" aria-label="放大传播图" disabled={zoom >= 16} onClick={() => adjustZoom(1.35)}><Plus size={16}/></button></div></div>
      </main>
      {resultsOpen && <><div className="gs-panel-resizer" {...layout.results.separator}/><aside className="gs-clean-results" style={{ width: layout.results.width }} aria-label="扩束结果"><div className="gs-sidebar-title"><h2>实时结果</h2><button className="icon-button" aria-label="收起扩束结果" onClick={() => setResultsOpen(false)}><X size={17}/></button></div><div className="gs-clean-results-body">
        <div className="gs-hero-result-card gs-tone-output">
          <div className="gs-hero-result-head"><span>实际扩束倍率 <i className="gs-quantity-symbol">M</i></span><button type="button" className="sf-why-btn" title="查看扩束倍率的计算公式与实时代入" aria-label="查看扩束倍率的计算公式" onClick={() => openFormulaTopic('magnification')}><Sigma size={12}/></button></div>
          <strong className="gs-hero-result-value" data-testid="expander-magnification">{fmt(beam.expansion, 4)}<span>×</span></strong>
          <div className="gs-hero-sub"><span>理想 |f₂/f₁| = {fmt(beam.nominalExpansion, 3)}×</span></div>
        </div>
        <section className="gs-metrics-card" aria-label="扩束特征量">
          <h3>扩束特征量</h3>
          <dl className="gs-metrics-list">
            <div className="gs-tone-output">
              <dt><span>出射发散半角 <i className="gs-quantity-symbol">θ′</i></span></dt>
              <dd data-testid="expander-divergence">{divOut.valueText}<span>{divOut.unit}</span></dd>
              <button type="button" className="sf-why-btn" title="查看出射发散半角的计算公式与实时代入" aria-label="查看出射发散半角的计算公式" onClick={() => openFormulaTopic('divergenceOut')}><Sigma size={12}/></button>
            </div>
            <div className="gs-tone-distance">
              <dt><span>入射发散半角 <i className="gs-quantity-symbol">θ</i></span></dt>
              <dd>{divIn.valueText}<span>{divIn.unit}</span></dd>
              <button type="button" className="sf-why-btn" title="查看入射发散半角的计算公式" aria-label="查看入射发散半角的计算公式" onClick={() => openFormulaTopic('divergenceIn')}><Sigma size={12}/></button>
            </div>
            <div className="gs-tone-screen">
              <dt>{quantityLabel('observationRadius', '观察光斑半径', 'w(z)')}</dt>
              <dd data-testid="expander-observation-radius">{obsOut.valueText}<span>{obsOut.unit}</span></dd>
              <button type="button" className="sf-why-btn" title="查看观察光斑半径的计算公式与实时代入" aria-label="查看观察光斑半径的计算公式" onClick={() => openFormulaTopic('observationRadius')}><Sigma size={12}/></button>
            </div>
          </dl>
        </section>
        <div className="gs-status-row">
          <span className="gs-status-pill" data-testid="expander-status">{beam.status}</span>
          {beam.observationRegion && <span className="gs-status-pill">{beam.observationRegion}</span>}
          {!beam.paraxial && <span className="gs-status-pill is-error">超出小角度范围</span>}
        </div>
      </div></aside></>}
    </div><div className="gs-model-strip"><span>横纵比例不同</span></div>
    {formulaOpen && <GaussianExpanderFormulaSheet parameters={p} selectedTopicId={formulaTopic} onSelectTopicId={setFormulaTopic} onClose={() => setFormulaOpen(false)}/>}
    {assistantOpen && <aside className="gs-drawer gs-assistant" aria-label="场景AI助手"><button className="gs-assistant-close icon-button" aria-label="关闭场景AI助手" onClick={onCloseAssistant}><X size={18}/></button><AssistantPanel sceneState={{ version: 1, sceneId: 'beam-transformation-1', parameters: { ...p } }} editing={gesture.current || preview !== null} onApplyScene={applyAssistant} onRestoreScene={restoreAssistant}/></aside>}
    {notice && <div className="gs-notice" role="status">{notice}<button className="icon-button" aria-label="关闭提示" onClick={() => setNotice('')}><X size={15}/></button></div>}
  </section>;
}
