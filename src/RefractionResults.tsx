import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import SceneValue from './SceneValue';
import {SceneCurve} from './SceneDiagram';
import {RefractionQuantityLabel} from './RefractionAnnotations';
import {quantityColor} from './scenePresentation';
import type {RefractionQuantity} from './refractionQuantities';
import type {SceneResult} from './sceneRuntime';
import './refraction-results.css';

const labels:Record<string,string>={reflectedAngle:'反射角',transmittedAngle:'折射角',criticalAngle:'临界角',R:'反射功率比例',T:'透射功率比例',r1:'第一面折射角',r2:'第二面入射角',exitAngle:'第二面出射角',deviation:'有向偏折角',minimumDeviation:'对称光路偏折'};
export default function RefractionResults({result,selected,onToggle,onInspectFormula}:{result:SceneResult;selected:ReadonlySet<RefractionQuantity>;onToggle:(key:RefractionQuantity)=>void;onInspectFormula?:(key:string)=>void}){
  const trend={...result,chart:{...result.chart,xLabel:result.model==='prism'?'第一面入射角 i / °':'入射角 θᵢ / °',yLabel:result.model==='prism'?'有向偏折角 δ / °':result.chart.yLabel}};
  const primaryKey=result.model==='prism'?'deviation':'transmittedAngle';
  const primary=result.metrics.find(m=>m.key===primaryKey);
  return <div className="os-system-results os-lens-results os-refraction-results">
    <section className="gs-readouts os-system-readouts" aria-label="实时结果">
      {primary&&<div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':quantityColor(primary.key,result.model)} as CSSProperties}>
        <div className="gs-hero-result-head">
          <RefractionQuantityLabel label={labels[primary.key]??primary.label} quantity={primary.key} result={result} selected={selected} onToggle={onToggle}/>
          {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${labels[primary.key]??primary.label}的计算公式与实时代入`} aria-label={`查看${labels[primary.key]??primary.label}的计算公式`} onClick={()=>onInspectFormula(primary.key)}><Sigma size={12}/></button>}
        </div>
        <strong className="gs-hero-result-value" data-testid={`scene-metric-${primary.key}`}><SceneValue value={primary.value} unit={primary.unit}/></strong>
      </div>}
      <dl className="os-lens-readouts">{result.metrics.filter(m=>m.key!==primaryKey).map(m=><div key={m.key} style={{'--quantity-color':quantityColor(m.key,result.model)} as CSSProperties}>
        <dt><RefractionQuantityLabel label={labels[m.key]??m.label} quantity={m.key} result={result} selected={selected} onToggle={onToggle}/></dt>
        <dd data-testid={`scene-metric-${m.key}`}><SceneValue value={m.value} unit={m.unit}/></dd>
        {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${labels[m.key]??m.label}的计算公式与实时代入`} aria-label={`查看${labels[m.key]??m.label}的计算公式`} onClick={()=>onInspectFormula(m.key)}><Sigma size={12}/></button>}
      </div>)}</dl>
    </section>
    <section className="os-system-trend os-refraction-trend" aria-label="参数趋势"><h3>参数趋势</h3><SceneCurve result={trend}/></section>
    {result.warnings.map(w=><p className="os-warning" key={w}>{w}</p>)}
  </div>;
}
