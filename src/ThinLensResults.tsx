import SceneValue from './SceneValue';
import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import {SceneCurve} from './SceneDiagram';
import SceneImagePreview from './SceneImagePreview';
import SceneQuantityLabel from './SceneQuantityLabel';
import {THIN_LENS_SYMBOLS,type ThinLensQuantity} from './thinLensQuantities';
import {quantityColor} from './scenePresentation';
import {type SceneResult} from './sceneRuntime';

export default function ThinLensResults({result,selected,onToggle,onInspectFormula}:{result:SceneResult;selected:ReadonlySet<ThinLensQuantity>;onToggle:(key:ThinLensQuantity)=>void;onInspectFormula?:(key:string)=>void}){
  const primary=result.metrics.find(m=>m.key==='v');
  return <div className="os-system-results os-lens-results">
    <section className="gs-readouts os-system-readouts" aria-label="实时结果">
      {primary&&<div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':quantityColor('v')} as CSSProperties}>
        <div className="gs-hero-result-head">
          <button className="os-quantity-toggle" type="button" aria-label="查看像距图示" aria-pressed={selected.has('v')} aria-controls="thin-lens-ray-diagram" onClick={()=>onToggle('v')}><SceneQuantityLabel label={primary.label} quantity="v"/></button>
          {onInspectFormula&&<button type="button" className="sf-why-btn" title="查看像距的计算公式与实时代入" aria-label="查看像距的计算公式" onClick={()=>onInspectFormula('v')}><Sigma size={12}/></button>}
        </div>
        <strong className="gs-hero-result-value" data-testid="scene-metric-v">{primary.value===null?'无穷远':<SceneValue value={primary.value} unit={primary.unit}/>}</strong>
      </div>}
      <dl className="os-lens-readouts">{result.metrics.filter(m=>!['f','v'].includes(m.key)).map(m=>{
        const key=m.key as ThinLensQuantity,drawable=key in THIN_LENS_SYMBOLS;
        return <div key={m.key} style={{'--quantity-color':quantityColor(m.key)} as CSSProperties}>
          <dt>{drawable?<button className="os-quantity-toggle" type="button" aria-label={`查看${m.label.replace(/ [A-Za-z].*$/,'')}图示`} aria-pressed={selected.has(key)} aria-controls="thin-lens-ray-diagram" onClick={()=>onToggle(key)}><SceneQuantityLabel label={m.label} quantity={m.key}/></button>:<SceneQuantityLabel label={m.label} quantity={m.key}/>}</dt>
          <dd data-testid={`scene-metric-${m.key}`}><SceneValue value={m.value} unit={m.unit}/></dd>
          {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${m.label.replace(/ [A-Za-z].*$/,'')}的计算公式与实时代入`} aria-label={`查看${m.label.replace(/ [A-Za-z].*$/,'')}的计算公式`} onClick={()=>onInspectFormula(m.key)}><Sigma size={12}/></button>}
        </div>;
      })}</dl>
    </section>
    <section className="os-lens-trend os-system-trend" aria-label="参数趋势"><h3>参数趋势</h3><SceneCurve result={result}/>{result.imagePreview&&<SceneImagePreview preview={result.imagePreview}/>}</section>
    {result.warnings.filter(w=>w!=='图中光线用于说明理想成像；物体高度相对距离较大时，真实透镜的近轴近似可能失效。').map(w=><p className="os-warning" key={w}>{w}</p>)}
  </div>;
}
