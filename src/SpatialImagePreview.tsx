import {useId,useRef,useState} from 'react';
import {defocusSpots,nearViewBox,type ImageView} from './spatialImageView';

export default function SpatialImagePreview({view,steady=false}:{view:ImageView;steady?:boolean}){
  const [near,setNear]=useState(true),id=useId().replace(/:/g,'');
  const initial=useRef({id:view.elementId,box:nearViewBox(view)});
  if(initial.current.id!==view.elementId)initial.current={id:view.elementId,box:nearViewBox(view)};
  const box=near?(steady?initial.current.box:nearViewBox(view)):[-view.width/2,-view.height/2,view.width,view.height];
  const stroke=Math.max(box[2],box[3])/65;
  const spots=view.paths.length?[]:defocusSpots(view.hits);
  const baseR=stroke*.55;
  const maxSpotR=spots.reduce((m,s)=>Math.max(m,s.r),0);
  const blurSigma=maxSpotR>baseR?Math.min(maxSpotR*.25,Math.max(box[2],box[3])*.06):0;
  return <div className="sb-image-preview">
    <button onClick={()=>setNear(v=>!v)} title="切换完整视野与局部放大">{view.kind==='eye'?'目视':'成像'} · {near?'近看':'全幅'}</button>
    <svg viewBox={box.join(' ')} role="img" aria-label={view.focused?'合焦图案':'离焦模糊图案'}>
      <defs>
        <clipPath id={id}>{view.kind==='sensor'?<rect x={-view.width/2} y={-view.height/2} width={view.width} height={view.height}/>:<circle r={view.width/2}/>}</clipPath>
        {blurSigma>0&&<filter id={`${id}-blur`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation={blurSigma}/></filter>}
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect x={-view.width/2} y={-view.height/2} width={view.width} height={view.height} fill="#142d3b"/>
        {view.paths.length?view.paths.map((path,i)=><path key={i} d={path.map(([x,y],j)=>`${j?'L':'M'}${x},${-y}`).join(' ')} fill="none" stroke="#f1cf8a" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"/>):<g filter={blurSigma>0?`url(#${id}-blur)`:undefined}>{spots.map((s,i)=>{const r=Math.max(baseR,s.r);const opacity=Math.max(.03,Math.min(.35,.35/Math.max(1,(r/baseR)*.7)));return <circle key={i} cx={s.x} cy={-s.y} r={r} fill="#f1cf8a" opacity={opacity}/>;})}</g>}
      </g>
    </svg>
    <span>{view.caption??(view.kind==='eye'?'目视示意':view.focused?'已对焦':'未对焦')}</span>
  </div>;
}
