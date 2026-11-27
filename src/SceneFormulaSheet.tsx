import { useEffect, useMemo, useState } from 'react';
import { OPTICS_FORMULAS, opticsValues, type OpticsFormula } from './opticsKnowledgeModel';
import { SCENE_DEFINITIONS, type SceneResult, type SceneState } from './sceneRuntime';
import SceneFormulaDock from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import { formulaFieldToSceneQuantity } from './sceneLiveFormula';
import {
  buildAllSceneTopics,
  expandFormulaIdsWithSplits,
  type BuiltSceneFormulaTopic,
} from './sceneFormulaTopics';
import AberrationSymbolDefinitions from './AberrationSymbolDefinitions';

export interface SceneFormulaSheetProps {
  state: SceneState;
  result?: SceneResult;
  onClose: () => void;
  selectedFormulaId?: string | null;
  onSelectFormulaId?: (id: string) => void;
  focusedQuantityKey?: string | null;
  activeQuantities?: ReadonlySet<string>;
  onToggleQuantity?: (key: string) => void;
  fieldToQuantity?: (fieldKey: string) => string | null;
}

export function getSceneFormulas(state: SceneState): OpticsFormula[] {
  const study = state.parameters.study ?? 0;
  const telescopeTopics =
    study === 2
      ? ['telescope-resolution']
      : study === 3
        ? ['telescope-pupil-position', 'telescope-pupil-diameter', 'telescope-angular']
        : ['telescope-angular', 'system-focal'];
  const cameraTopics =
    study === 0
      ? ['thin-lens', 'camera-defocus']
      : study === 1
        ? ['camera-field']
        : study === 2
          ? ['camera-depth', 'camera-defocus']
          : ['camera-diffraction', 'camera-sampling'];
  const topics = OPTICS_FORMULAS.filter(
    f =>
      (state.sceneId !== 'interference-1' ||
        f.diagram === (state.parameters.mode === 0 ? 'thin-film' : 'newton-rings')) &&
      (state.sceneId !== 'instruments-2' || cameraTopics.includes(f.id)) &&
      (state.sceneId !== 'instruments-1' || telescopeTopics.includes(f.id)) &&
      SCENE_DEFINITIONS[state.sceneId].formulas.includes(f.id) &&
      (state.sceneId !== 'instruments-0' ||
        (study === 1
          ? f.id === 'microscope-resolution'
          : study === 3
            ? f.id === 'microscope-depth'
            : study === 2 && state.parameters.mode === 0
              ? f.id === 'microscope-eye-field'
              : !['microscope-resolution', 'microscope-depth'].includes(f.id) &&
                (state.parameters.mode === 1
                  ? f.diagram === 'microscope-camera'
                  : f.diagram !== 'microscope-camera'))),
  );
  if (state.sceneId === 'instruments-1') {
    topics.sort((a, b) => telescopeTopics.indexOf(a.id) - telescopeTopics.indexOf(b.id));
  }
  return topics;
}

export function getSceneFormulaTopicIds(state: SceneState): string[] {
  return expandFormulaIdsWithSplits(getSceneFormulas(state).map(f => f.id));
}

export function getEffectiveFormulaId(state: SceneState, activeFormulaId: string | null): string | null {
  const ids = getSceneFormulaTopicIds(state);
  if (activeFormulaId && ids.includes(activeFormulaId)) return activeFormulaId;
  return ids[0] ?? null;
}

export default function SceneFormulaSheet({
  state,
  result,
  onClose,
  selectedFormulaId,
  onSelectFormulaId,
  focusedQuantityKey,
  activeQuantities,
  onToggleQuantity,
  fieldToQuantity,
}: SceneFormulaSheetProps) {
  const definition = SCENE_DEFINITIONS[state.sceneId];
  const openPalette = useOpenFormulaPalette();
  const formulas = useMemo(() => getSceneFormulas(state), [state.sceneId, state.parameters.mode, state.parameters.study]);

  const valuesByFormula = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const formula of formulas) {
      map[formula.id] = opticsValues(formula, state, result);
    }
    return map;
  }, [formulas, state, result]);

  const dockTopics: BuiltSceneFormulaTopic[] = useMemo(
    () =>
      buildAllSceneTopics(formulas, valuesByFormula, {
        model: definition.model,
        state,
        result,
        activeQuantities,
        onToggleQuantity,
        fieldToQuantity,
        extraContent: state.sceneId === 'aberrations-1' ? <AberrationSymbolDefinitions /> : undefined,
      }),
    [formulas, valuesByFormula, definition.model, state, result, activeQuantities, onToggleQuantity, fieldToQuantity],
  );

  const [internalSelected, setInternalSelected] = useState(() => selectedFormulaId ?? dockTopics[0]?.id ?? '');
  const selected =
    selectedFormulaId && dockTopics.some(t => t.id === selectedFormulaId)
      ? selectedFormulaId
      : dockTopics.some(t => t.id === internalSelected)
        ? internalSelected
        : dockTopics[0]?.id ?? '';

  useEffect(() => {
    if (selectedFormulaId && dockTopics.some(t => t.id === selectedFormulaId)) {
      setInternalSelected(selectedFormulaId);
    }
  }, [selectedFormulaId, dockTopics]);

  const handleSelect = (id: string) => {
    setInternalSelected(id);
    onSelectFormulaId?.(id);
  };

  // Map focused scene quantity key to matching field key in active topic
  const activeTopic = dockTopics.find(t => t.id === selected) ?? dockTopics[0];
  const focusedFieldKey = useMemo(() => {
    if (!focusedQuantityKey || !activeTopic) return null;
    if (activeTopic.quantities.some(q => q.key === focusedQuantityKey)) return focusedQuantityKey;
    const resolve = (fieldKey: string) =>
      fieldToQuantity ? fieldToQuantity(fieldKey) : formulaFieldToSceneQuantity(definition.model, fieldKey);
    const matched = activeTopic.quantities.find(q => resolve(q.key) === focusedQuantityKey);
    return matched?.key ?? null;
  }, [focusedQuantityKey, activeTopic, fieldToQuantity, definition.model]);

  return (
    <SceneFormulaDock
      ariaLabel={`${definition.title}实时公式`}
      topics={dockTopics}
      selectedId={selected}
      onSelect={handleSelect}
      focusedQuantityKey={focusedFieldKey}
      onClose={onClose}
      onOpenQuickPalette={
        openPalette && activeTopic
          ? () =>
              openPalette({
                knowledgeId: activeTopic.knowledgeId,
                state,
                result,
                opticsValues: valuesByFormula[activeTopic.knowledgeId],
              })
          : undefined
      }
    />
  );
}
