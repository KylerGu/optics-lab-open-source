import { useEffect, useMemo, useState } from 'react';
import { OPTICS_FORMULAS, opticsValues, type OpticsFormula } from './opticsKnowledgeModel';
import { SCENE_DEFINITIONS, type SceneResult, type SceneState } from './sceneRuntime';
import { quantityColor } from './scenePresentation';
import SceneFormulaDock, { type LiveFormulaQuantity, type LiveFormulaTopic } from './SceneFormulaDock';
import { useOpenFormulaPalette } from './SceneFormulaContext';
import {
  buildOpticsLiveSubstitution,
  formatSmartQuantity,
  formulaFieldToSceneQuantity,
} from './sceneLiveFormula';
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

function splitFormulaRelations(latex: string): string[] {
  return latex.split(/,\s*\\(?:qquad|quad)\s*|,\s*\\ |\\quad\s*/).filter(Boolean);
}

function fieldDisplayName(label: string): string {
  return label.replace(/\s+[^\s\p{Script=Han}]+$/u, '').trim() || label;
}

function fieldSymbolText(field: OpticsFormula['fields'][number]): string {
  const trailing = field.label.match(/\s+([^\s\p{Script=Han}]+)$/u)?.[1];
  return trailing ?? (field.key === 'lambda' ? 'λ' : field.key);
}

function fieldMeaningText(
  formula: OpticsFormula,
  field: OpticsFormula['fields'][number],
  isOutput: boolean,
): string {
  const name = fieldDisplayName(field.label);
  const unitNote = field.unit && field.unit !== '无量纲' ? `（单位 ${field.unit}）` : '';
  const roleNote = isOutput ? '本公式直接求出的结果物理量。' : '参与当前计算的条件/输入物理量。';
  return `${name}${unitNote}；${roleNote}${formula.conditions ? ` 适用：${formula.conditions}` : ''}`;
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

  const [internalSelected, setInternalSelected] = useState(() => selectedFormulaId ?? formulas[0]?.id ?? '');
  const selected =
    selectedFormulaId && formulas.some(f => f.id === selectedFormulaId)
      ? selectedFormulaId
      : formulas.some(f => f.id === internalSelected)
        ? internalSelected
        : formulas[0]?.id ?? '';

  useEffect(() => {
    if (selectedFormulaId && formulas.some(f => f.id === selectedFormulaId)) {
      setInternalSelected(selectedFormulaId);
    }
  }, [selectedFormulaId, formulas]);

  const handleSelect = (id: string) => {
    setInternalSelected(id);
    onSelectFormulaId?.(id);
  };

  const valuesByFormula = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    for (const formula of formulas) {
      map[formula.id] = opticsValues(formula, state, result);
    }
    return map;
  }, [formulas, state, result]);

  const dockTopics: LiveFormulaTopic[] = useMemo(
    () =>
      formulas.map(formula => {
        const vals = valuesByFormula[formula.id] ?? {};
        const sub = buildOpticsLiveSubstitution(formula, vals);
        const outputKey = sub?.outputKey ?? formula.targets?.[0] ?? formula.fields.at(-1)?.key;
        const resolveDiagramKey = (fieldKey: string) =>
          fieldToQuantity ? fieldToQuantity(fieldKey) : formulaFieldToSceneQuantity(definition.model, fieldKey);

        const quantities: LiveFormulaQuantity[] = formula.fields.map(field => {
          const raw = vals[field.key];
          const optionLabel = field.options?.find(o => o.value === raw)?.label;
          const smart = optionLabel ? { valueText: optionLabel, unit: '' } : formatSmartQuantity(raw, field.unit);
          const diagramKey = resolveDiagramKey(field.key);
          const diagramLinked = !!(onToggleQuantity && diagramKey);
          const diagramActive = diagramLinked && !!activeQuantities?.has(diagramKey);
          const isOutput = field.key === outputKey;

          return {
            key: field.key,
            symbolLatex: field.symbol,
            symbolText: field.symbol ? undefined : fieldSymbolText(field),
            label: fieldDisplayName(field.label),
            valueText: smart.valueText,
            unit: smart.unit,
            meaning: fieldMeaningText(formula, field, isOutput),
            color: quantityColor(diagramKey ?? field.key, definition.model),
            isOutput,
            diagramLinked,
            diagramActive,
            onToggleDiagram: diagramLinked ? () => onToggleQuantity(diagramKey) : undefined,
          };
        });

        const shortSym = formula.fields
          .slice(0, 3)
          .map(f => fieldSymbolText(f))
          .join(' · ');

        return {
          id: formula.id,
          title: formula.title,
          shortSymbol: shortSym,
          question: formula.question,
          meaning: formula.meaning,
          relationsLatex: splitFormulaRelations(formula.latex),
          liveLatex: sub?.latex,
          liveNote: sub?.note,
          quantities,
          extraContent: state.sceneId === 'aberrations-1' ? <AberrationSymbolDefinitions /> : undefined,
        };
      }),
    [formulas, valuesByFormula, definition.model, activeQuantities, onToggleQuantity, fieldToQuantity, state.sceneId],
  );

  // Map focused scene quantity key to matching field key in active formula
  const activeFormula = formulas.find(f => f.id === selected) ?? formulas[0];
  const focusedFieldKey = useMemo(() => {
    if (!focusedQuantityKey || !activeFormula) return null;
    if (activeFormula.fields.some(f => f.key === focusedQuantityKey)) return focusedQuantityKey;
    const resolve = (fieldKey: string) =>
      fieldToQuantity ? fieldToQuantity(fieldKey) : formulaFieldToSceneQuantity(definition.model, fieldKey);
    const matched = activeFormula.fields.find(f => resolve(f.key) === focusedQuantityKey);
    return matched?.key ?? null;
  }, [focusedQuantityKey, activeFormula, fieldToQuantity, definition.model]);

  return (
    <SceneFormulaDock
      ariaLabel={`${definition.title}实时公式`}
      topics={dockTopics}
      selectedId={selected}
      onSelect={handleSelect}
      focusedQuantityKey={focusedFieldKey}
      onClose={onClose}
      onOpenQuickPalette={
        openPalette && activeFormula
          ? () =>
              openPalette({
                knowledgeId: activeFormula.id,
                state,
                result,
                opticsValues: valuesByFormula[activeFormula.id],
              })
          : undefined
      }
    />
  );
}
