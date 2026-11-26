import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import type {SceneState} from './sceneRuntime';
import {cameraOptics} from './cameraModel';
import {CAMERA_DEPTH_QUANTITIES} from './cameraDepthQuantities';
import {CameraQuantityLabel} from './CameraRayPresentation';
import SceneValue from './SceneValue';

export function CameraDepthResults({state,onInspectFormula}:{state:SceneState;onInspectFormula?:(key:string)=>void}){
  const o=cameraOptics(state.parameters);
  const depthVal=o.near!==null&&o.far!==null?o.far-o.near:null,qd=CAMERA_DEPTH_QUANTITIES.depth;
  const values:Record<string,number|null>={focusDistance:o.focus,nearDepth:o.near,farDepth:o.far,blurDiameter:o.blur};
  return <section className="gs-readouts os-microscope-readouts" aria-label="实时结果">
    <div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':qd.color} as CSSProperties}>
      <div className="gs-hero-result-head">
        <CameraQuantityLabel quantity="depth" label={qd.label}/>
        {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${qd.label}的计算公式与实时代入`} aria-label={`查看${qd.label}的计算公式`} onClick={()=>onInspectFormula('depth')}><Sigma size={12}/></button>}
      </div>
      <strong className="gs-hero-result-value" data-testid="camera-metric-depth">{o.focus!==null&&depthVal===null?'∞':<SceneValue value={depthVal} unit="mm"/>}</strong>
      <div className="gs-hero-sub" data-testid="camera-focus-status"><span>{o.focus===null?'当前设置无有限对焦物距':o.acceptable?'当前样品在容许清晰范围内':'当前样品超出容许清晰范围'}</span></div>
    </div>
    <dl>{Object.entries(values).map(([key,value])=>{const q=CAMERA_DEPTH_QUANTITIES[key];return <div key={key} style={{'--quantity-color':q.color} as CSSProperties}>
      <dt><CameraQuantityLabel quantity={key} label={q.label}/></dt>
      <dd data-testid={`camera-metric-${key}`}>{o.focus!==null&&value===null&&key==='farDepth'?'∞':<SceneValue value={value} unit="mm"/>}</dd>
      {onInspectFormula&&['nearDepth','farDepth','blurDiameter'].includes(key)&&<button type="button" className="sf-why-btn" title={`查看${q.label}的计算公式与实时代入`} aria-label={`查看${q.label}的计算公式`} onClick={()=>onInspectFormula(key)}><Sigma size={12}/></button>}
    </div>;})}</dl>
  </section>;
}
