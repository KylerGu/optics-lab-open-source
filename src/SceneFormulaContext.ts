import { createContext, useContext } from 'react';
import type { FormulaPresetRequest } from './researchFormulaLinks';

export type OpenFormulaPaletteFn = (preset?: Omit<FormulaPresetRequest, 'id'>) => void;

export const SceneFormulaContext = createContext<OpenFormulaPaletteFn | null>(null);

export function useOpenFormulaPalette(): OpenFormulaPaletteFn | null {
  return useContext(SceneFormulaContext);
}
