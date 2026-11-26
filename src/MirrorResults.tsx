import './mirror-results.css';
import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import {SceneCurve} from './SceneDiagram';
import SceneValue from './SceneValue';
import {MirrorQuantityLabel} from './MirrorAnnotations';
import type {MirrorQuantity} from './mirrorQuantities';
import {quantityColor} from './scenePresentation';
import type {SceneResult} from './sceneRuntime';

export default function MirrorResults({result,selected,onToggle,onInspectFormula}:{result:SceneResult;selected:ReadonlySet<MirrorQuantity>;onToggle:(key:MirrorQuantity)=>void;onInspectFormula?:(key:string)=>void}){
  const trend={...result,chart:{...result.chart,xLabel:'物距 u / mm',yLabel:'像距 v / mm'}};
  const primary=result.metrics.find(m=>m.key==='v');
  return <div className="os-system-results os-lens-results os-mirror-results">
    <section className="gs-readouts os-system-readouts" aria-label="实时结果">
      {primary&&<div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':quantityColor('v','mirror')} as CSSProperties}>
        <div className="gs-hero-result-head">
          <MirrorQuantityLabel label={primary.label} quantity="v" selected={selected} onToggle={onToggle}/>
          {onInspectFormula&&<button type="button" className="sf-why-btn" title="查看像距的计算公式与实时代入" aria-label="查看像距的计算公式" onClick={()=>onInspectFormula('v')}><Sigma size={12}/></button>}
        </div>
        <strong className="gs-hero-result-value" data-testid="scene-metric-v">{primary.value===null?'无穷远':<SceneValue value={primary.value} unit={primary.unit}/>}</strong>
      </div>}
      <dl className="os-lens-readouts">{result.metrics.filter(m=>m.key!=='v').map(m=><div key={m.key} style={{'--quantity-color':quantityColor(m.key,'mirror')} as CSSProperties}>
        <dt><MirrorQuantityLabel label={m.label} quantity={m.key} selected={selected} onToggle={onToggle}/></dt>
        <dd data-testid={`scene-metric-${m.key}`}><SceneValue value={m.value} unit={m.unit}/></dd>
        {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${m.label.replace(/ [A-Za-z].*$/,'')}的计算公式与实时代入`} aria-label={`查看${m.label.replace(/ [A-Za-z].*$/,'')}的计算公式`} onClick={()=>onInspectFormula(m.key)}><Sigma size={12}/></button>}
      </div>)}</dl>
    </section>
    <section className="os-system-trend" aria-label="参数趋势"><h3>参数趋势</h3><SceneCurve result={trend}/></section>
    {result.warnings.filter(w=>w!=='本图采用近轴球面镜模型；大孔径或大角度的球差未包含。').map(w=><p className="os-warning" key={w}>{w}</p>)}
  </div>;
}
