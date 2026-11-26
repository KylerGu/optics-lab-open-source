import {createContext,useContext,useState,type CSSProperties,type ReactNode} from 'react';
import {Sigma} from 'lucide-react';
import type {SceneState} from './sceneRuntime';
import {telescopeOptics} from './telescopeModel';
import SceneValue,{displayNumber} from './SceneValue';
import SceneQuantityLabel from './SceneQuantityLabel';
import {quantityColor} from './scenePresentation';

type Selection={selected:ReadonlySet<string>;toggle:(key:string)=>void;canMark:(key:string)=>boolean};
const Context=createContext<Selection|null>(null);
export const useTelescopeResolution=()=>useContext(Context);
export function TelescopeResolutionProvider({state,children}:{state:SceneState;children:ReactNode}){
  const [selected,setSelected]=useState<ReadonlySet<string>>(new Set());
  const p=state.parameters,r=telescopeOptics(p).resolution,extent=Math.max(r*4,p.starSeparation*.8);
  const canMark=(key:string)=>telescopeOptics(p).afocal&&['resolution','starSeparation'].includes(key)&&140*(key==='resolution'?r:p.starSeparation)/extent>=18;
  const toggle=(key:string)=>setSelected(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  return <Context.Provider value={p.study===2?{selected,toggle,canMark}:null}>{children}</Context.Provider>;
}
export function TelescopeResolutionLabel({quantity,label}:{quantity:string;label:string}){
  const c=useTelescopeResolution(),content=<SceneQuantityLabel quantity={quantity} label={label} model="telescope"/>;
  if(!c||!['resolution','starSeparation'].includes(quantity))return content;
  return <button type="button" className="os-quantity-toggle" aria-label={`查看${quantity==='resolution'?'物镜角分辨率':'双星角间距'}图示`} aria-controls="telescope-resolution-diagram" aria-pressed={c.canMark(quantity)&&c.selected.has(quantity)} disabled={!c.canMark(quantity)} onClick={()=>c.toggle(quantity)}>{content}</button>;
}
export function TelescopeResolutionResults({state,onInspectFormula}:{state:SceneState;onInspectFormula?:(key:string)=>void}){
  const p=state.parameters,r=telescopeOptics(p).resolution,focused=telescopeOptics(p).afocal,resolved=p.starSeparation>=r;
  const style=(color:string)=>({'--quantity-color':color} as CSSProperties);
  return <section className="gs-readouts os-microscope-readouts" aria-label="实时结果">
    <div className="gs-hero-result-card os-hero-card" style={style(quantityColor('resolution','telescope'))}>
      <div className="gs-hero-result-head">
        <TelescopeResolutionLabel quantity="resolution" label="物镜角分辨率"/>
        {onInspectFormula&&<button type="button" className="sf-why-btn" title="查看物镜角分辨率的计算公式与实时代入" aria-label="查看物镜角分辨率的计算公式" onClick={()=>onInspectFormula('resolution')}><Sigma size={12}/></button>}
      </div>
      <strong className="gs-hero-result-value" data-testid="telescope-primary"><SceneValue value={r} unit="角秒"/></strong>
    </div>
    <dl>
      <div style={style(quantityColor('starSeparation','telescope'))}><dt><TelescopeResolutionLabel quantity="starSeparation" label="双星角间距"/></dt><dd data-testid="telescope-resolution-separation"><SceneValue value={p.starSeparation} unit="角秒"/></dd></div>
      <div style={style(resolved?'#1f7a61':'#b45309')}><dt>分辨状态</dt><dd data-testid="telescope-resolution-status">{!focused?'未对焦':resolved?'达到分辨条件':'未达到分辨条件'}</dd></div>
    </dl>
  </section>;
}
export function TelescopeResolutionAnnotations({state}:{state:SceneState}){
  const c=useTelescopeResolution(),p=state.parameters,r=telescopeOptics(p).resolution,extent=Math.max(r*4,p.starSeparation*.8),left=400-70*p.starSeparation/extent;
  return <g pointerEvents="none">{(['resolution','starSeparation'] as const).filter(key=>c?.selected.has(key)&&c.canMark(key)).map(key=>{
    const value=key==='resolution'?r:p.starSeparation,a=left,b=a+140*value/extent,lane=key==='resolution'?410:385,color=quantityColor(key,'telescope'),symbol=key==='resolution'?'θᵣ':'Δθ';
    return <g key={key} data-testid={`telescope-resolution-annotation-${key}`} data-value={value}>
      <title>{symbol} = {displayNumber(value)} 角秒</title>
      <path d={`M${a} 225V${lane} M${b} 225V${lane}`} stroke={color} strokeOpacity={.45} strokeDasharray="3 4"/>
      <path d={`M${a} ${lane-4}V${lane+4} M${a} ${lane}H${b} M${b} ${lane-4}V${lane+4}`} stroke={color} strokeWidth={1.5}/>
      <text x={(a+b)/2} y={lane-7} textAnchor="middle" style={{fill:color,fontSize:13}}>{symbol}</text>
    </g>;
  })}</g>;
}
