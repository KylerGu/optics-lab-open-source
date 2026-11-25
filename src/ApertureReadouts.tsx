import SceneValue from './SceneValue';
import type {CSSProperties} from 'react';
import {Sigma} from 'lucide-react';
import {ApertureQuantityLabel} from './ApertureAnnotations';
import type {ApertureQuantity} from './apertureQuantities';
import {quantityColor} from './scenePresentation';
import type {SceneResult} from './sceneRuntime';

const rows=[['apertureStop','限制孔径'],['entrancePosition','入瞳位置'],['entranceDiameter','入瞳直径'],['exitPosition','出瞳位置'],['exitDiameter','出瞳直径'],['throughput','通光面积比例'],['v','像距'],['acceptedWidth','可通光宽度']] as const;
export default function ApertureReadouts({result,selected,onToggle,onInspectFormula}:{result:SceneResult;selected:ReadonlySet<ApertureQuantity>;onToggle:(key:ApertureQuantity)=>void;onInspectFormula?:(key:string)=>void}){
  return <dl className="os-lens-readouts" data-testid="aperture-main-readouts">{rows.map(([key,label])=>{
    const m=result.metrics.find(m=>m.key===key);if(!m)return null;
    return <div key={key} style={{'--quantity-color':quantityColor(key,'aperture')} as CSSProperties}>
      <dt><ApertureQuantityLabel label={label} quantity={key} selected={selected} onToggle={onToggle}/></dt>
      <dd data-testid={`scene-metric-${key}`}>{key==='apertureStop'?(m.value===1?'外置光阑':'透镜口径'):m.value===null&&(key.endsWith('Position')||key==='v')?'无穷远':<SceneValue value={m.value} unit={m.unit}/>}</dd>
      {onInspectFormula&&key!=='apertureStop'&&<button type="button" className="sf-why-btn" title={`查看${label}的计算公式与实时代入`} aria-label={`查看${label}的计算公式`} onClick={()=>onInspectFormula(key)}><Sigma size={12}/></button>}
    </div>;
  })}</dl>;
}
