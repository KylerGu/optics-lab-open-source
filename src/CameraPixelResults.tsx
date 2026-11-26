import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import type {SceneState} from './sceneRuntime';
import {cameraOptics} from './cameraModel';
import {CAMERA_PIXEL_QUANTITIES} from './cameraPixelQuantities';
import {CameraQuantityLabel} from './CameraRayPresentation';
import SceneValue from './SceneValue';

export function CameraPixelResults({state,onInspectFormula}:{state:SceneState;onInspectFormula?:(key:string)=>void}){
  const o=cameraOptics(state.parameters),qa=CAMERA_PIXEL_QUANTITIES.airyDiameter;
  const values:Record<string,number|null>={diffractionCutoff:o.cutoff,nyquist:o.nyquist};
  return <section className="gs-readouts os-microscope-readouts" aria-label="实时结果">
    <div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':qa.color} as CSSProperties}>
      <div className="gs-hero-result-head">
        {o.airy===null?<span>{qa.label}</span>:<CameraQuantityLabel quantity="airyDiameter" label={qa.label}/>}
        {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${qa.label}的计算公式与实时代入`} aria-label={`查看${qa.label}的计算公式`} onClick={()=>onInspectFormula('airyDiameter')}><Sigma size={12}/></button>}
      </div>
      <strong className="gs-hero-result-value" data-testid="camera-metric-airyDiameter"><SceneValue value={o.airy} unit="μm"/></strong>
    </div>
    <dl>{Object.entries(values).map(([key,value])=>{const q=CAMERA_PIXEL_QUANTITIES[key];return <div key={key} style={{'--quantity-color':q.color} as CSSProperties}>
      <dt>{value===null?q.label:<CameraQuantityLabel quantity={key} label={q.label}/>}</dt>
      <dd data-testid={`camera-metric-${key}`}><SceneValue value={value} unit="lp/mm"/></dd>
      {onInspectFormula&&<button type="button" className="sf-why-btn" title={`查看${q.label}的计算公式与实时代入`} aria-label={`查看${q.label}的计算公式`} onClick={()=>onInspectFormula(key)}><Sigma size={12}/></button>}
    </div>;})}</dl>
    {o.airy===null&&<p className="os-camera-field-status">当前物距无有限实像</p>}
  </section>;
}
