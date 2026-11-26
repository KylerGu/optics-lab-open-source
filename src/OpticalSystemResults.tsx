import './aberration-results.css';
import type {ApertureQuantity} from './apertureQuantities';
import { useEffect, useRef, type CSSProperties } from 'react';
import { Sigma } from 'lucide-react';
import ApertureReadouts from './ApertureReadouts';
import AberrationReadouts, { AberrationResultLabel } from './AberrationReadouts';
import { AberrationFocalReadouts } from './AberrationAnnotations';
import { ABERRATION_SYMBOLS, type AberrationQuantity } from './aberrationQuantities';
import SceneImagePreview from './SceneImagePreview';
import SceneValue from './SceneValue';
import type { SceneResult, SceneState } from './sceneRuntime';

export default function OpticalSystemResults({state,result,selected,onSelect,apertureSelected,onApertureToggle,onInspectFormula}:{apertureSelected:ReadonlySet<ApertureQuantity>;onApertureToggle:(key:ApertureQuantity)=>void;state:SceneState;result:SceneResult;selected:AberrationQuantity|null;onSelect:(key:AberrationQuantity|null)=>void;onInspectFormula?:(key:string)=>void}) {
  const aperture=result.model==='aperture',spot=useRef<HTMLDivElement>(null);
  const rms=result.metrics.find(m=>m.key==='rmsRadius');
  useEffect(()=>{if(selected==='rmsRadius')spot.current?.scrollIntoView({block:'nearest'});},[selected]);
  return <div className={`os-system-results${aperture?' os-lens-results':' os-aberration-results'}`}>
    <section className="gs-readouts os-system-readouts" aria-label="实时结果">
      {aperture?<ApertureReadouts result={result} selected={apertureSelected} onToggle={onApertureToggle} onInspectFormula={onInspectFormula}/>:<>
        {rms&&<div className="gs-hero-result-card os-hero-card" style={{'--quantity-color':ABERRATION_SYMBOLS.rmsRadius.color} as CSSProperties}>
          <div className="gs-hero-result-head">
            <AberrationResultLabel label="均方根半径" fullLabel={rms.label} quantity="rmsRadius" selected={selected} onSelect={onSelect}/>
            {onInspectFormula&&<button type="button" className="sf-why-btn" title="查看均方根半径的计算公式与实时代入" aria-label="查看均方根半径的计算公式" onClick={()=>onInspectFormula('rmsRadius')}><Sigma size={12}/></button>}
          </div>
          <strong className="gs-hero-result-value" data-testid="scene-metric-rmsRadius"><SceneValue value={rms.value} unit={rms.unit}/></strong>
        </div>}
        <div className="os-aberration-main"><AberrationReadouts result={result} selected={selected} onSelect={onSelect} onInspectFormula={onInspectFormula} keys={['longitudinalSA','chromaticShift']}/></div>
        <details className="os-microscope-details os-system-extra"><summary>更多结果</summary>
          <AberrationReadouts result={result} selected={selected} onSelect={onSelect} onInspectFormula={onInspectFormula} keys={['index','thickness','effectiveFocal','backFocal','marginalFocus']}/>
          <AberrationFocalReadouts state={state} selected={selected} onSelect={onSelect}/>
        </details>
      </>}
    </section>
    {!aperture&&result.imagePreview&&<div ref={spot}><SceneImagePreview preview={result.imagePreview} showNote={false} selectedRadius={selected==='rmsRadius'?rms?.value??null:null}/></div>}
    {aperture&&result.warnings.map(w=><p className="os-warning" key={w}>{w}</p>)}
  </div>;
}
