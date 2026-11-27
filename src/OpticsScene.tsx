import {CameraPixelResults} from './CameraPixelResults';
import {CameraDepthResults} from './CameraDepthResults';
import {CameraFieldResults} from './CameraFieldView';
import GeometricalAnswerProvider from './GeometricalAnswerProvider';
import {supportsGeometricalInteraction} from './geometricalAnswerQuantities';
import {telescopeParameterChange} from './telescopeFieldPresentation';
import {TelescopeEyeProvider} from './TelescopeEyeView';
import {TelescopeResolutionProvider} from './TelescopeResolutionView';
import { resetSceneParameters } from './sceneReset';
import {TelescopeFieldProvider} from './TelescopeFieldView';
import {CameraRayProvider,CameraPresentationSwitch,CameraQuantityLabel,CameraRayResults} from './CameraRayPresentation';
import {TelescopeRayProvider,TelescopePresentationSwitch,TelescopeQuantityLabel,TelescopeRayResults} from './TelescopeRayPresentation';
import RefractionResults from './RefractionResults';
import {refractionDrawable,type RefractionQuantity} from './refractionQuantities';
import {apertureDrawable,type ApertureQuantity} from './apertureQuantities';
import MirrorResults from './MirrorResults';
import {MirrorQuantityLabel} from './MirrorAnnotations';
import {MIRROR_QUANTITIES,type MirrorQuantity} from './mirrorQuantities';
import SceneAssistantToggle from './SceneAssistantToggle';
import {patchSceneParameters} from './microscopeFocus';
import MicroscopeDetails from './MicroscopeDetails';
import { emptySceneInteraction, recordSceneChange, inspectSceneComparison, restoreSceneComparison, type SceneChangeSource } from './sceneInteraction';
import {MicroscopeAnnotationProvider,MicroscopeQuantityLabel} from './MicroscopeAnnotations';
import SceneValue from './SceneValue';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, Copy, Maximize, Minus, PanelLeftClose, PanelLeftOpen, Plus, Redo2, RotateCcw, PanelRightClose, PanelRightOpen, Settings2, Sigma, Undo2, X } from 'lucide-react';
import AssistantPanel from './AssistantPanel';
import SceneDiagram, { SceneCurve, initialSceneView, type SceneView } from './SceneDiagram';
import SceneImagePreview from './SceneImagePreview';
import type {AberrationQuantity} from './aberrationQuantities';
import SceneFormulaSheet, { getEffectiveFormulaId, getSceneFormulaTopicIds } from './SceneFormulaSheet';
import { quantityToFormulaId } from './sceneLiveFormula';
import SceneQuantityLabel from './SceneQuantityLabel';
import OpticalSystemResults from './OpticalSystemResults';
import DoubleLensResults from './DoubleLensResults';
import ThinLensResults from './ThinLensResults';
import {THIN_LENS_SYMBOLS,type ThinLensQuantity} from './thinLensQuantities';
import {DOUBLE_LENS_SYMBOLS,type DoubleLensQuantity} from './doubleLensQuantities';
import { MicroscopeStudyTabs, MicroscopeStudyDiagram, MicroscopePerformanceResults } from './MicroscopeStudy';
import { MicroscopeControls, MicroscopeObservation, MicroscopeEyeResults, MicroscopeCameraResults, MicroscopeFieldResults } from './MicroscopeScene';
import { TelescopeStudyTabs, TelescopeControls, TelescopeStudyDiagram, TelescopeResults, TelescopeTrends } from './TelescopeStudy';
import { CameraStudyTabs, CameraControls, CameraStudyDiagram } from './CameraStudy';
import { immediateScene } from './sceneImmediate';
import { quantityColor } from './scenePresentation';
import { useScenePanelWidth } from './useScenePanelWidth';
import { sceneBuilderCopy } from './sceneBuilderCopy';
import { symmetricPrismAngle } from './prismAnnotations';
import type { SpatialExperiment } from './builderModel';
import { draftKey, numberText, parseScene, readScene, SCENE_DEFINITIONS, sceneCalculation, sceneKey, type SceneParameter, type SceneResult, type SceneState } from './sceneRuntime';
import './optics-scene.css';
import './aberration-scene.css';

function readPanelOpen(sceneId:string,side:'parameters'|'results'){
  try{return localStorage.getItem(`optics-scene-panel-open:v1:${sceneId}:${side}`)!=='false';}catch{return true;}
}

function Parameter({field,value,model,onPreview,onCommit,onQuantityToggle,quantityActive=false}:{field:SceneParameter;value:number;model:string;onPreview:(v:number)=>void;onCommit:(v:number)=>void;onQuantityToggle?:()=>void;quantityActive?:boolean}){
  const oneDecimal=model==='prism'&&field.key==='angle',displayValue=oneDecimal?value.toFixed(1):numberText(value);
  const [draft,setDraft]=useState(displayValue);const [invalid,setInvalid]=useState(false);
  const dirty=useRef(false),rangeDirty=useRef(false),rangeValue=useRef(value);
  useEffect(()=>{setDraft(displayValue);dirty.current=false;},[value,displayValue]);
  const commit=()=>{if(!dirty.current)return;const n=Number(draft);if(!draft.trim()||!Number.isFinite(n)||n<field.min||n>field.max){setInvalid(true);setDraft(displayValue);dirty.current=false;return;}setInvalid(false);dirty.current=false;if(oneDecimal)setDraft(n.toFixed(1));onCommit(n);};
  const commitRange=()=>{if(!rangeDirty.current)return;rangeDirty.current=false;onCommit(rangeValue.current);};
  return <div className="gs-parameter os-parameter" style={{'--quantity-color':quantityColor(field.key,model),'--range-fill':`${(value-field.min)/(field.max-field.min)*100}%`} as CSSProperties}><label><span>{model==='microscope'?<MicroscopeQuantityLabel label={field.label} quantity={field.key}/>:model==='camera'?<CameraQuantityLabel label={field.label} quantity={field.key}/>:model==='telescope'?<TelescopeQuantityLabel label={field.label} quantity={field.key}/>:onQuantityToggle?<button className="os-quantity-toggle" type="button" aria-label={`查看${field.label.replace(/ [|A-Za-z].*$/,'')}图示`} aria-pressed={quantityActive} aria-controls={['interface','prism'].includes(model)?'refraction-ray-diagram':model==='aperture'?'aperture-ray-diagram':model==='mirror'?'mirror-ray-diagram':model==='lens'?'thin-lens-ray-diagram':'double-lens-ray-diagram'} onClick={onQuantityToggle}><SceneQuantityLabel label={field.label} quantity={field.key} model={model}/></button>:<SceneQuantityLabel label={field.label} quantity={field.key} model={model}/>}</span>{field.options?<select aria-label={field.label} value={value} onChange={e=>onCommit(Number(e.target.value))}>{field.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<div className="gs-number"><input aria-label={field.label} type="number" min={field.min} max={field.max} step="any" value={draft} onChange={e=>{dirty.current=true;setDraft(e.target.value);}} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}} aria-invalid={invalid}/><span>{field.unit}</span></div>}</label>{!field.options&&<><input aria-label={field.label+'滑块'} type="range" min={field.min} max={field.max} step={field.step} value={value} onChange={e=>{rangeDirty.current=true;rangeValue.current=Number(e.target.value);setInvalid(false);onPreview(rangeValue.current);}} onPointerUp={commitRange} onPointerCancel={commitRange} onKeyUp={commitRange} onBlur={commitRange}/><div className="gs-range-caption"><span>{field.min} {field.unit}</span><span>{field.max} {field.unit}</span></div></>}{invalid&&<p role="alert">请输入有效范围内的数值。</p>}</div>;
}
export default function OpticsScene({sceneId,assistantOpen,onCloseAssistant,onDirectory,onCopy}:{sceneId:string;assistantOpen:boolean;onCloseAssistant:()=>void;onDirectory:()=>void;onCopy:(experiment:SpatialExperiment)=>void}){
  const definition=SCENE_DEFINITIONS[sceneId];
  const [selectedQuantity,setSelectedQuantity]=useState<AberrationQuantity|null>(null);
  const [microscopePresentation,setMicroscopePresentation]=useState<'principle'|'apparatus'>(()=>{try{return localStorage.getItem('optics-microscope-presentation-v1')==='apparatus'?'apparatus':'principle';}catch{return 'principle';}});
  useEffect(()=>{if(sceneId!=='instruments-0')return;try{localStorage.setItem('optics-microscope-presentation-v1',microscopePresentation);}catch{/* Keep the current view in memory. */}},[sceneId,microscopePresentation]);
  const [doubleQuantities,setDoubleQuantities]=useState<ReadonlySet<DoubleLensQuantity>>(()=>new Set());
  const toggleDoubleQuantity=(key:DoubleLensQuantity)=>setDoubleQuantities(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const [thinQuantities,setThinQuantities]=useState<ReadonlySet<ThinLensQuantity>>(()=>new Set());
  const toggleThinQuantity=(key:ThinLensQuantity)=>setThinQuantities(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const [mirrorQuantities,setMirrorQuantities]=useState<ReadonlySet<MirrorQuantity>>(()=>new Set());
  const toggleMirrorQuantity=(key:MirrorQuantity)=>setMirrorQuantities(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const [apertureQuantities,setApertureQuantities]=useState<ReadonlySet<ApertureQuantity>>(()=>new Set());
  const toggleApertureQuantity=(key:ApertureQuantity)=>setApertureQuantities(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const [refractionQuantities,setRefractionQuantities]=useState<ReadonlySet<RefractionQuantity>>(()=>new Set());
  const toggleRefractionQuantity=(key:RefractionQuantity)=>setRefractionQuantities(previous=>{const next=new Set(previous);if(next.has(key))next.delete(key);else next.add(key);return next;});
  const [current,setCurrent]=useState(()=>readScene(sceneId));const [preview,setPreview]=useState<SceneState|null>(null);
  const past=useRef<{state:SceneState;view?:SceneView}[]>([]),future=useRef<{state:SceneState;view?:SceneView}[]>([]);const latest=useRef(current),frame=useRef<number|null>(null),deviceView=useRef<SceneView|null>(null);
  const [interaction,setInteraction]=useState(emptySceneInteraction);
  const interactionRef=useRef(interaction);interactionRef.current=interaction;
  const comparisonView=useRef<SceneView|null>(null);
  const updateInteraction=(next:typeof interaction)=>{interactionRef.current=next;setInteraction(next);};
  const state=preview??interaction.comparison?.shown??current;
  useEffect(()=>{if(definition.model==='aberration'&&state.parameters.mode!==1)setSelectedQuantity(selected=>['chromaticShift','backFocal450','backFocal550','backFocal650'].includes(selected??'')?null:selected);},[definition.model,state.parameters.mode]);
  const linked=supportsGeometricalInteraction(sceneId);
  const microscope=definition.model==='microscope',telescope=definition.model==='telescope',camera=definition.model==='camera',modular=microscope||telescope||camera,study=modular?state.parameters.study:0,performance=microscope&&(study===1||study===3)||telescope&&study!==0||camera&&study!==0;
  const microscopeEye=microscope&&study===0&&state.parameters.mode===0;
  const microscopeCamera=microscope&&study===0&&state.parameters.mode===1;
  const microscopeReadouts=microscopeEye||microscopeCamera;
  const resultsTitle=microscope||telescope||camera||['aperture','aberration'].includes(definition.model)?'实时结果':'结果与趋势';
  const sideReadouts=['aperture','aberration','double-lens','lens','mirror','interface','prism'].includes(definition.model);
  const symmetricAngle=definition.model==='prism'?symmetricPrismAngle(state):null;
  const canSetSymmetric=symmetricAngle!==null&&symmetricAngle<=definition.parameters.find(p=>p.key==='angle')!.max;
  const [serverResult,setServerResult]=useState<SceneResult|null>(null),[error,setError]=useState('');const [retry,setRetry]=useState(0);
  const [notice,setNotice]=useState('');const [storageError,setStorageError]=useState(false);
  const [view,setView]=useState(initialSceneView),[formulasOpen,setFormulasOpen]=useState(false),[activeFormulaId,setActiveFormulaId]=useState<string|null>(null),[focusedFormulaQty,setFocusedFormulaQty]=useState<string|null>(null),[panelOpen,setPanelOpen]=useState(()=>readPanelOpen(sceneId,'parameters')),[resultsOpen,setResultsOpen]=useState(()=>readPanelOpen(sceneId,'results'));
  const instant=useMemo(()=>immediateScene(state),[state]);
  const result=instant??(serverResult?.revision===sceneKey(state)?serverResult:null),diagramResult=result??serverResult;
  const workspace=useRef<HTMLDivElement>(null);
  const panel=useScenePanelWidth(workspace,resultsOpen,panelOpen,{onLeftClose:()=>setPanelOpen(false),onRightClose:()=>setResultsOpen(false)});
  const supportsBuilderCopy=!['interface','prism'].includes(definition.model);
  const copyPlan=useMemo(()=>result&&(!performance||telescope)&&supportsBuilderCopy?sceneBuilderCopy(state,result):null,[state,result,performance,supportsBuilderCopy]);
  const clearFrame=()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;};
  useEffect(()=>()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);},[]);
  const changeZoom=(zoom:number)=>setView(v=>{const next=Math.max(1,Math.min(16,zoom));return {...v,zoom:next,dx:v.dx*next/v.zoom,dy:v.dy*next/v.zoom};});
  const root=useRef<HTMLElement>(null);
  const commit=(next:SceneState,source:SceneChangeSource='user')=>{const safe=parseScene(next,sceneId);clearFrame();if(linked){updateInteraction(recordSceneChange(interactionRef.current,interactionRef.current.comparison?.shown??current,safe,source));comparisonView.current=null;}if(sceneKey(safe)!==sceneKey(current)){past.current=[...past.current,{state:current,view:deviceView.current??undefined}].slice(-100);future.current=[];setCurrent(safe);}deviceView.current=null;setPreview(null);latest.current=safe;return true;};
  const restoreComparison=()=>{const active=interactionRef.current.comparison;if(!active||preview)return false;clearFrame();latest.current=active.baseline;updateInteraction(restoreSceneComparison(interactionRef.current));if(comparisonView.current)setView(comparisonView.current);comparisonView.current=null;return true;};
  const showComparison=(target:SceneState,id:string)=>{if(preview||document.activeElement?.matches('.os-parameter input'))return false;const next=inspectSceneComparison(interactionRef.current,current,target,id);if(!interactionRef.current.comparison)comparisonView.current=view;clearFrame();latest.current=next.comparison!.shown;updateInteraction(next);setView(initialSceneView);return true;};
  const update=(key:string,value:number,temporary=false)=>{const next=patchSceneParameters(latest.current,{[key]:value});if(temporary){latest.current=next;if(frame.current===null)frame.current=requestAnimationFrame(()=>{frame.current=null;setPreview(latest.current);});}else commit(next);};
  const previewParameters=(parameters:Record<string,number>)=>{latest.current=patchSceneParameters(latest.current,parameters);if(frame.current===null)frame.current=requestAnimationFrame(()=>{frame.current=null;setPreview(latest.current);});};
  const telescopeUpdate=(key:string,value:number,temporary=false)=>{
    const parameters=telescopeParameterChange(latest.current.parameters,key,value);
    if(temporary)previewParameters(parameters);else commit({...latest.current,parameters});
  };
  const cameraUpdate=(key:string,value:number,temporary=false)=>{
    const p=latest.current.parameters,parameters={...p,[key]:value};
    if(p.study===1&&['f','u'].includes(key)&&Math.abs(1-p.sensor*(1/p.f-1/p.u))<1e-8){
      const den=1/parameters.f-1/parameters.u,v=den>1e-12?1/den:null;
      if(v!==null&&v>=10&&v<=300)parameters.sensor=v;
    }
    if(temporary)previewParameters(parameters);else commit({...latest.current,parameters});
  };
  const undo=()=>{clearFrame();const shown=interactionRef.current.comparison?.shown??current;if(sceneKey(latest.current)!==sceneKey(shown)){setPreview(null);latest.current=shown;if(deviceView.current)setView(deviceView.current);deviceView.current=null;return;}if(interactionRef.current.comparison){restoreComparison();return;}const next=past.current.pop();if(next){future.current.push({state:current,view:next.view?view:undefined});if(linked)updateInteraction(recordSceneChange(interactionRef.current,current,next.state,'undo'));latest.current=next.state;setCurrent(next.state);if(next.view)setView(next.view);}};
  const redo=()=>{if(interactionRef.current.comparison)return;const next=future.current.pop();if(next){past.current.push({state:current,view:next.view?view:undefined});if(linked)updateInteraction(recordSceneChange(interactionRef.current,current,next.state,'redo'));latest.current=next.state;setCurrent(next.state);if(next.view)setView(next.view);}};
  const actions=useRef({undo,redo});actions.current={undo,redo};
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();actions.current[e.shiftKey?'redo':'undo']();}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
  useEffect(()=>{try{localStorage.setItem(draftKey(sceneId),JSON.stringify(current));setStorageError(false);}catch{setStorageError(true);}},[current,sceneId]);
  useEffect(()=>{try{localStorage.setItem(`optics-scene-panel-open:v1:${sceneId}:parameters`,String(panelOpen));localStorage.setItem(`optics-scene-panel-open:v1:${sceneId}:results`,String(resultsOpen));}catch{/* Optional view preferences. */}},[sceneId,panelOpen,resultsOpen]);
  useEffect(()=>{if(instant&&preview)return;const controller=new AbortController();setError('');const timer=setTimeout(()=>{void sceneCalculation(state,controller.signal).then(r=>{if(!controller.signal.aborted)setServerResult(r);}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'计算服务暂不可用。');});},instant?0:30);return()=>{clearTimeout(timer);controller.abort();};},[state,retry,instant,preview]);
  const answerSelection=definition.model==='lens'?{selected:thinQuantities,toggle:(key:string)=>toggleThinQuantity(key as ThinLensQuantity)}
    :definition.model==='mirror'?{selected:mirrorQuantities,toggle:(key:string)=>toggleMirrorQuantity(key as MirrorQuantity)}
    :definition.model==='double-lens'?{selected:doubleQuantities,toggle:(key:string)=>toggleDoubleQuantity(key as DoubleLensQuantity)}
    :definition.model==='aperture'?{selected:apertureQuantities,toggle:(key:string)=>toggleApertureQuantity(key as ApertureQuantity)}
    :['interface','prism'].includes(definition.model)?{selected:refractionQuantities,toggle:(key:string)=>toggleRefractionQuantity(key as RefractionQuantity)}
    :definition.model==='aberration'?{selected:new Set(selectedQuantity?[selectedQuantity]:[]),toggle:(key:string)=>{setSelectedQuantity(previous=>previous===key?null:key as AberrationQuantity);if(key==='rmsRadius')setResultsOpen(true);}}:null;
  const syncFormulaFocus=(quantityKey:string)=>{
    const ids=getSceneFormulaTopicIds(state);
    const matched=quantityToFormulaId(sceneId,quantityKey,ids);
    if(matched)setActiveFormulaId(matched);
    setFocusedFormulaQty(quantityKey);
  };
  const inspectQuantityFormula=(quantityKey:string)=>{
    const ids=getSceneFormulaTopicIds(state);
    const matched=quantityToFormulaId(sceneId,quantityKey,ids);
    const currentId=getEffectiveFormulaId(state,activeFormulaId);
    if(formulasOpen&&(!matched||currentId===matched)){
      setFormulasOpen(false);
      return;
    }
    if(matched)setActiveFormulaId(matched);
    setFocusedFormulaQty(quantityKey);
    setFormulasOpen(true);
    if(answerSelection&&!answerSelection.selected.has(quantityKey as never)){
      const canToggle=(definition.model==='lens'&&quantityKey in THIN_LENS_SYMBOLS)
        ||(definition.model==='mirror'&&quantityKey in MIRROR_QUANTITIES)
        ||(definition.model==='double-lens'&&quantityKey in DOUBLE_LENS_SYMBOLS)
        ||(definition.model==='aperture'&&apertureDrawable(quantityKey))
        ||(['interface','prism'].includes(definition.model)&&refractionDrawable(definition.model,quantityKey));
      if(canToggle)answerSelection.toggle(quantityKey);
    }
  };
  const toggleQuantityWithSync=<T extends string>(toggleFn:(k:T)=>void)=>(key:T)=>{
    toggleFn(key);
    if(formulasOpen)syncFormulaFocus(key);
  };
  return <TelescopeEyeProvider state={state}><TelescopeResolutionProvider state={state}><TelescopeFieldProvider><CameraRayProvider enabled={camera} study={study}><TelescopeRayProvider enabled={telescope&&study===0}><MicroscopeAnnotationProvider state={state} result={result}><GeometricalAnswerProvider state={state} result={result} selection={answerSelection}><section ref={root} className={`gaussian-scene optics-scene ${panel.resizing?'os-panel-resizing':''}`} aria-label={definition.title+'仿真场景'}>
    <header className="gs-heading"><div className="gs-title"><button className="icon-button" aria-label="返回仿真场景库" onClick={onDirectory}><ChevronLeft size={20}/></button><h1>{definition.title}</h1></div><div className="gs-heading-actions"><SceneAssistantToggle/>{supportsBuilderCopy&&<button className="gs-copy-button" disabled={!copyPlan?.experiment} title={copyPlan?.experiment?'复制当前器件和参数并打开光路搭建':copyPlan?.note??'当前内容暂不支持复制'} onClick={()=>{if(!copyPlan?.experiment)return;commit(latest.current);onCopy(copyPlan.experiment);}}><Copy size={16}/>复制到光路搭建</button>}<button className={`outline-button${formulasOpen?' is-formula-open':''}`} aria-expanded={formulasOpen} onClick={()=>setFormulasOpen(open=>!open)}><Sigma size={15}/>实时公式</button><button className="icon-button" aria-label="全屏查看场景" onClick={()=>void (document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen())?.catch(()=>setNotice('当前浏览器不支持全屏。'))}><Maximize size={17}/></button></div></header>
    <div className="gs-workspace" ref={workspace}>
      {panelOpen&&<><aside className="gs-sidebar" style={{width:panel.width}} aria-label={sideReadouts||microscopeReadouts?'场景参数':'场景参数与结果'}><div className="gs-sidebar-title"><h2><Settings2 size={16}/>参数调节</h2><button className="icon-button" aria-label="收起左侧参数" onClick={()=>setPanelOpen(false)}><PanelLeftClose size={17}/></button></div>
        <div className="gs-sidebar-scroll"><section><h3>场景参数</h3>{microscope?<MicroscopeControls key={study} state={state} onCommit={parameters=>{commit(patchSceneParameters(latest.current,parameters));setView(initialSceneView);}} renderField={p=><Parameter key={p.key} field={p} model={definition.model} value={state.parameters[p.key]} onPreview={v=>update(p.key,v,true)} onCommit={v=>update(p.key,v)}/>}/>:telescope?<TelescopeControls key={study} state={state} onCommit={parameters=>{commit(patchSceneParameters(latest.current,parameters));setView(initialSceneView);}} renderField={p=><Parameter key={p.key} field={p} model={definition.model} value={state.parameters[p.key]} onPreview={v=>telescopeUpdate(p.key,v,true)} onCommit={v=>telescopeUpdate(p.key,v)}/>}/>:camera?<CameraControls key={study} state={state} onCommit={parameters=>{commit(patchSceneParameters(latest.current,parameters));setView(initialSceneView);}} renderField={p=><Parameter key={p.key} field={p} model={definition.model} value={state.parameters[p.key]} onPreview={v=>cameraUpdate(p.key,v,true)} onCommit={v=>cameraUpdate(p.key,v)}/>}/>:definition.parameters.map(p=><Parameter key={p.key} field={p} model={definition.model} onQuantityToggle={refractionDrawable(definition.model,p.key)?()=>toggleQuantityWithSync(toggleRefractionQuantity)(p.key as RefractionQuantity):definition.model==='aperture'&&apertureDrawable(p.key)?()=>toggleQuantityWithSync(toggleApertureQuantity)(p.key as ApertureQuantity):definition.model==='mirror'&&p.key in MIRROR_QUANTITIES?()=>toggleQuantityWithSync(toggleMirrorQuantity)(p.key as MirrorQuantity):definition.model==='lens'&&p.key in THIN_LENS_SYMBOLS?()=>toggleQuantityWithSync(toggleThinQuantity)(p.key as ThinLensQuantity):definition.model==='double-lens'&&p.key in DOUBLE_LENS_SYMBOLS?()=>toggleQuantityWithSync(toggleDoubleQuantity)(p.key as DoubleLensQuantity):undefined} quantityActive={['interface','prism'].includes(definition.model)?refractionQuantities.has(p.key as RefractionQuantity):definition.model==='aperture'?apertureQuantities.has(p.key as ApertureQuantity):definition.model==='mirror'?mirrorQuantities.has(p.key as MirrorQuantity):definition.model==='lens'?thinQuantities.has(p.key as ThinLensQuantity):doubleQuantities.has(p.key as DoubleLensQuantity)} value={state.parameters[p.key]} onPreview={v=>update(p.key,v,true)} onCommit={v=>update(p.key,v)}/>)}{!modular&&<div className="os-presets">{definition.presets.map(p=><button key={p.label} className="text-button" onClick={()=>commit({...latest.current,parameters:{...latest.current.parameters,...p.values}})}>{p.label}</button>)}{definition.model==='prism'&&<button className="text-button" disabled={!canSetSymmetric} title={canSetSymmetric?'令入射角与出射角相等':'当前参数没有可设置的对称入射角'} onClick={()=>{if(canSetSymmetric)commit({...latest.current,parameters:{...latest.current.parameters,angle:symmetricAngle!}});}}>对称光路</button>}</div>}</section>
          {!sideReadouts&&!microscopeReadouts&&!camera&&!telescope&&(!microscope||study===0)&&<section className="gs-readouts"><h3>实时结果</h3>{!result&&<p className="os-calculating" role="status">{error||'正在更新当前参数结果…'}</p>}<dl>{result?.metrics.filter(m=>!microscope||(state.parameters.mode===1?['objectiveM','v','focusOffset']:['v1','v','objectiveM']).includes(m.key)).map(m=><div key={m.key} style={{'--quantity-color':quantityColor(m.key,definition.model)} as CSSProperties}><dt>{definition.model==='mirror'?<MirrorQuantityLabel label={m.label} quantity={m.key} selected={mirrorQuantities} onToggle={toggleMirrorQuantity}/>:microscope?<MicroscopeQuantityLabel label={m.label} quantity={m.key}/>:<SceneQuantityLabel label={m.label} quantity={m.key}/>}</dt><dd data-testid={'scene-metric-'+m.key}><SceneValue value={m.value} unit={m.unit}/></dd>{m.note&&definition.model!=='aberration'&&<p className="os-metric-note">{m.note}</p>}</div>)}</dl>{microscope&&result&&state.parameters.mode===0&&<details className="os-microscope-details"><summary>详细计算结果</summary><dl>{result.metrics.filter(m=>['m','equivalentFocal','matrixB','matrixD'].includes(m.key)).map(m=><div key={m.key} style={{'--quantity-color':quantityColor(m.key,definition.model)} as CSSProperties}><dt>{definition.model==='mirror'?<MirrorQuantityLabel label={m.label} quantity={m.key} selected={mirrorQuantities} onToggle={toggleMirrorQuantity}/>:microscope?<MicroscopeQuantityLabel label={m.label} quantity={m.key}/>:<SceneQuantityLabel label={m.label} quantity={m.key}/>}</dt><dd><SceneValue value={m.value} unit={m.unit}/></dd></div>)}</dl></details>}</section>}
        </div><div className="gs-sidebar-footer"><button className="text-button" onClick={()=>{commit(resetSceneParameters(latest.current));setView(initialSceneView);setThinQuantities(new Set());setDoubleQuantities(new Set());setMirrorQuantities(new Set());setApertureQuantities(new Set());setRefractionQuantities(new Set());setSelectedQuantity(null);}}><RotateCcw size={14}/>恢复默认</button><span>{storageError?'自动保存暂不可用':'已自动保存'}</span></div>
      </aside><div className="os-panel-resizer" {...panel.separator}/></>}
      <main className="gs-visual" aria-label={definition.title+'可视化'}><div className="gs-toolbar"><div className="gs-toolbar-left">{definition.model==='aberration'&&<div className="os-aberration-controls" aria-label="像差模式选择">{[[0,'单色球差'],[1,'三色色差']].map(([mode,label])=><button key={mode} aria-pressed={state.parameters.mode===mode} onClick={()=>update('mode',Number(mode))}>{label}</button>)}</div>}{!panelOpen&&<button className="icon-button" aria-label="展开左侧参数" onClick={()=>setPanelOpen(true)}><PanelLeftOpen size={18}/></button>}{microscope&&<MicroscopeStudyTabs value={study} onChange={n=>{if(study!==n){commit({...latest.current,parameters:{...latest.current.parameters,study:n}});setView(initialSceneView);}}}/>} {telescope&&<TelescopeStudyTabs value={study} onChange={n=>{if(study!==n){commit({...latest.current,parameters:{...latest.current.parameters,study:n}});setView(initialSceneView);}}}/>}{camera&&<CameraStudyTabs value={study} onChange={n=>{if(study!==n){commit({...latest.current,parameters:{...latest.current.parameters,study:n}});setView(initialSceneView);}}}/>}</div>{microscope&&study===0&&<div className="os-microscope-presentation" role="group" aria-label="光路显示方式">{([['principle','原理光路'],['apparatus','装置示意']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={microscopePresentation===value} onClick={()=>setMicroscopePresentation(value)}>{label}</button>)}</div>}{telescope&&study===0&&<TelescopePresentationSwitch/>}{camera&&study===0&&<CameraPresentationSwitch/>}<div className="gs-toolbar-right">{interaction.comparison&&<button type="button" className="text-button" disabled={!!preview} onClick={restoreComparison}>返回原状态</button>}<button className="icon-button" aria-label="撤销场景调参" disabled={!past.current.length&&!preview&&!interaction.comparison} onClick={undo}><Undo2 size={16}/></button><button className="icon-button" aria-label="重做场景调参" disabled={!future.current.length||!!interaction.comparison} onClick={redo}><Redo2 size={16}/></button>{!resultsOpen&&<button className="icon-button gs-panel-toggle-right" aria-label="展开实时结果" onClick={()=>setResultsOpen(true)} title="展开实时结果"><PanelRightOpen size={15}/></button>}</div></div>
        <div className="gs-visual-body"><div className="gs-plot os-plot" id={microscope?'microscope-study-panel':telescope?'telescope-study-panel':camera?'camera-study-panel':undefined} role={modular?'tabpanel':undefined} aria-labelledby={modular?`${microscope?'microscope':telescope?'telescope':'camera'}-tab-${study}`:undefined}>{!result&&<div className="gs-region os-status" role="status">{error?'计算待检查':'正在更新参数…'}</div>}
          {camera&&study!==0?<CameraStudyDiagram state={state} view={view} onView={setView} onPreview={previewParameters} onStart={()=>{deviceView.current=view;}} onCommit={()=>commit(latest.current)}/>:telescope&&study!==0?<TelescopeStudyDiagram state={state} view={view} onView={setView} onPreview={previewParameters} onStart={()=>{deviceView.current=view;}} onCommit={()=>commit(latest.current)}/>:performance?<MicroscopeStudyDiagram state={state} view={view} onView={setView} onPreview={previewParameters} onStart={()=>{deviceView.current=view;}} onCommit={()=>commit(latest.current)}/>:microscope&&study===2&&result?<MicroscopeStudyDiagram state={state} view={view} onView={setView} onPreview={previewParameters} onStart={()=>{deviceView.current=view;}} onCommit={()=>commit(latest.current)} field={<MicroscopeObservation state={state} result={result} variant="field"/>}/>:diagramResult?<SceneDiagram refractionQuantities={refractionQuantities} apertureQuantities={apertureQuantities} mirrorQuantities={mirrorQuantities} microscopePresentation={microscopePresentation} thinQuantities={thinQuantities} doubleQuantities={doubleQuantities} aberrationQuantity={selectedQuantity} result={diagramResult} state={diagramResult.input} view={view} onView={setView} onAnglePreview={v=>update('angle',v,true)} onParametersPreview={previewParameters} onDeviceStart={()=>{deviceView.current=view;}} onAngleCommit={()=>commit(latest.current)}/>:<div className="os-empty">{error||'正在根据当前参数计算光路…'}</div>}
          {error&&<button className="gs-frame-button os-retry" onClick={()=>setRetry(v=>v+1)}>重新计算</button>}
          {(view.zoom>1.01||Math.abs(view.dx)>1||Math.abs(view.dy)>1)&&<button type="button" className="gs-float-view-reset" aria-label="恢复图形大小与位置" onClick={()=>setView(initialSceneView)}><RotateCcw size={13}/>复位 1×</button>}
        </div></div>
      </main>
      {resultsOpen&&<><div className="os-panel-resizer os-result-resizer" {...panel.results.separator}/><aside className={`gs-sidebar gs-spot os-result${definition.model==='aberration'?' os-aberration-result-panel':''}`} style={{width:panel.results.width}} aria-label={resultsTitle}><div className="gs-sidebar-title"><h2>{resultsTitle}</h2><button className="icon-button" aria-label={`关闭${resultsTitle}`} onClick={()=>setResultsOpen(false)} title="收起实时结果"><PanelRightClose size={16}/></button></div><div className="gs-sidebar-scroll os-result-scroll">{microscopeReadouts&&!result&&<p className="os-calculating" role="status">{error||'正在更新当前参数结果…'}</p>}{result&&(microscopeEye?<MicroscopeEyeResults result={result} onInspectFormula={inspectQuantityFormula}/>:microscopeCamera?<><MicroscopeCameraResults result={result} onInspectFormula={inspectQuantityFormula}/><MicroscopeDetails id="camera-ray-trend" title="参数趋势" className="os-microscope-trend"><SceneCurve result={result}/><p>圆点表示当前参数。</p></MicroscopeDetails></>:sideReadouts?['interface','prism'].includes(definition.model)?<RefractionResults result={result} selected={refractionQuantities} onToggle={toggleQuantityWithSync(toggleRefractionQuantity)} onInspectFormula={inspectQuantityFormula}/>:definition.model==='mirror'?<MirrorResults result={result} selected={mirrorQuantities} onToggle={toggleQuantityWithSync(toggleMirrorQuantity)} onInspectFormula={inspectQuantityFormula}/>:definition.model==='lens'?<ThinLensResults result={result} selected={thinQuantities} onToggle={toggleQuantityWithSync(toggleThinQuantity)} onInspectFormula={inspectQuantityFormula}/>:definition.model==='double-lens'?<DoubleLensResults result={result} selected={doubleQuantities} onToggle={toggleQuantityWithSync(toggleDoubleQuantity)} onInspectFormula={inspectQuantityFormula}/>:<OpticalSystemResults apertureSelected={apertureQuantities} onApertureToggle={toggleQuantityWithSync(toggleApertureQuantity)} key={sceneId} state={state} result={result} selected={selectedQuantity} onSelect={key=>{setSelectedQuantity(key);if(key&&formulasOpen)syncFormulaFocus(key);}} onInspectFormula={inspectQuantityFormula}/>:<>{camera?study===0?<CameraRayResults result={result} onInspectFormula={inspectQuantityFormula}/>:study===1?<CameraFieldResults state={state} onInspectFormula={inspectQuantityFormula}/>:study===2?<CameraDepthResults state={state} onInspectFormula={inspectQuantityFormula}/>:<CameraPixelResults state={state} onInspectFormula={inspectQuantityFormula}/>:telescope?<>{study===0?<TelescopeRayResults result={result} onInspectFormula={inspectQuantityFormula}/>:<TelescopeResults state={state} result={result} onInspectFormula={inspectQuantityFormula}/>}<TelescopeTrends key={study} result={result}/></>:microscope?<>{performance?<MicroscopePerformanceResults state={state} result={result} onInspectFormula={inspectQuantityFormula}/>:study===2?<MicroscopeFieldResults key={state.parameters.mode} result={result} onInspectFormula={inspectQuantityFormula}/>:<MicroscopeObservation state={state} result={result} variant="summary"/>}<MicroscopeDetails id={`trend-${study}-${study===2?state.parameters.mode:0}`} title="参数趋势" className="os-microscope-trend"><SceneCurve result={result}/><p>圆点表示当前参数。</p></MicroscopeDetails></>:<SceneCurve result={result}/>} {result.imagePreview&&<SceneImagePreview preview={result.imagePreview} showNote={definition.model!=='aberration'} selectedRadius={definition.model==='aberration'&&selectedQuantity==='rmsRadius'?result.metrics.find(m=>m.key==='rmsRadius')?.value??null:null}/>}{!modular&&definition.model!=='aberration'&&definition.model!=='interface'&&definition.model!=='mirror'&&<p>{result.model==='prism'?(canSetSymmetric?'圆点：当前 δ；菱形：对称光路 δₛ。':'当前参数没有可显示的对称光路参考点。'):'圆点表示当前参数。空白区段表示此配置没有相应的有限结果。'}</p>}{definition.model!=='aberration'&&!(microscope&&study===2)&&!telescope&&!(camera&&(study===0||study===3))&&definition.model!=='mirror'&&result.warnings.map(w=><p className="os-warning" key={w}>{w}</p>)}</>)}</div></aside></>}
    </div>
    {formulasOpen&&<SceneFormulaSheet state={state} result={result??undefined} selectedFormulaId={activeFormulaId} onSelectFormulaId={setActiveFormulaId} focusedQuantityKey={focusedFormulaQty} activeQuantities={answerSelection?.selected as ReadonlySet<string>|undefined} onToggleQuantity={answerSelection?.toggle} onClose={()=>setFormulasOpen(false)}/>}
    {assistantOpen&&<div className="gs-drawer gs-assistant"><button className="icon-button gs-assistant-close" aria-label="关闭AI助手" onClick={onCloseAssistant}><X size={18}/></button><AssistantPanel sceneState={state} editing={!!preview} interaction={linked?{recentChange:interaction.recentChange,selectedComparisonId:interaction.comparison?.id??null,showComparison,restoreComparison}:undefined} onApplyScene={next=>commit(next,'assistant')} onRestoreScene={(before,after)=>{if(preview||sceneKey(latest.current)!==sceneKey(after))return false;commit(before,'undo');return true;}}/></div>}
    {notice&&<div className="gs-notice" role="status">{notice}<button className="icon-button" aria-label="关闭通知" onClick={()=>setNotice('')}><X size={15}/></button></div>}
  </section></GeometricalAnswerProvider></MicroscopeAnnotationProvider></TelescopeRayProvider></CameraRayProvider></TelescopeFieldProvider></TelescopeResolutionProvider></TelescopeEyeProvider>;
}
