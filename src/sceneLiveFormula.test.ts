import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'katex';
import { DEFAULT_FORMULA_VALUES, FORMULA_TOPICS } from './formulaCatalog';
import { OPTICS_FORMULAS, opticsValues } from './opticsKnowledgeModel';
import {
  buildGaussianLiveSubstitution,
  buildOpticsLiveSubstitution,
  formatSmartQuantity,
  formulaFieldToSceneQuantity,
  quantityToFormulaId,
} from './sceneLiveFormula';
import {
  SPLIT_FORMULA_SIBLINGS,
  expandFormulaIdsWithSplits,
  expandFormulaToTopics,
} from './sceneFormulaTopics';
import { SCENE_DEFINITIONS, defaultScene } from './sceneRuntime';

test('all Gaussian formulas produce valid KaTeX live substitutions', () => {
  for (const topic of FORMULA_TOPICS) {
    const sub = buildGaussianLiveSubstitution(topic.id, DEFAULT_FORMULA_VALUES);
    assert.ok(sub.latex.length > 0, `expected non-empty latex for ${topic.id}`);
    const html = renderToString(sub.latex, { displayMode: true, throwOnError: true, trust: false });
    assert.ok(html.includes('katex'), `expected KaTeX output for ${topic.id}`);
  }
  const atWaist = buildGaussianLiveSubstitution('curvature', { ...DEFAULT_FORMULA_VALUES, distanceMm: 0 });
  assert.ok(atWaist.latex.includes('\\infty'));
  renderToString(atWaist.latex, { displayMode: true, throwOnError: true, trust: false });
});

test('all OPTICS_FORMULAS produce valid KaTeX live substitutions at default values', () => {
  for (const formula of OPTICS_FORMULAS) {
    const values = opticsValues(formula);
    const sub = buildOpticsLiveSubstitution(formula, values);
    assert.ok(sub && sub.latex.length > 0, `expected live substitution for ${formula.id}`);
    renderToString(sub.latex, { displayMode: true, throwOnError: true, trust: false });
  }
});

test('handles physical edge cases gracefully without throwing KaTeX errors', () => {
  const thinLens = OPTICS_FORMULAS.find(f => f.id === 'thin-lens')!;
  const atFocus = buildOpticsLiveSubstitution(thinLens, { f: 80, u: 80, v: NaN });
  assert.ok(atFocus && atFocus.latex.includes('\\infty'));
  renderToString(atFocus.latex, { displayMode: true, throwOnError: true, trust: false });

  const snell = OPTICS_FORMULAS.find(f => f.id === 'snell-law')!;
  const tir = buildOpticsLiveSubstitution(snell, { n1: 1.5, n2: 1.0, i: 60, t: NaN });
  assert.ok(tir && tir.note?.includes('全反射'));
  renderToString(tir.latex, { displayMode: true, throwOnError: true, trust: false });

  const critical = OPTICS_FORMULAS.find(f => f.id === 'critical-angle')!;
  const noCritical = buildOpticsLiveSubstitution(critical, { n1: 1.0, n2: 1.5, c: NaN });
  assert.ok(noCritical && noCritical.note?.includes('n₁ > n₂'));
  renderToString(noCritical.latex, { displayMode: true, throwOnError: true, trust: false });
});

test('maps scene quantities to formulas and back to 2D diagram toggles', () => {
  assert.equal(quantityToFormulaId('paraxial-0', 'm', ['thin-lens', 'magnification']), 'magnification');
  assert.equal(quantityToFormulaId('paraxial-0', 'v', ['thin-lens', 'magnification']), 'thin-lens');
  assert.equal(quantityToFormulaId('reflection-refraction-0', 'R', ['reflection-law', 'snell-law', 'fresnel-power']), 'fresnel-power');
  assert.equal(quantityToFormulaId('interference-0', 'spacing', ['young-path-difference', 'young-fringe-spacing', 'young-intensity']), 'young-fringe-spacing');
  assert.equal(quantityToFormulaId('aberrations-0', 'entranceDiameter', ['pupil-imaging', 'aperture-effective']), 'pupil-imaging');
  assert.equal(quantityToFormulaId('aberrations-0', 'throughput', ['pupil-imaging', 'aperture-effective']), 'aperture-effective');
  assert.equal(quantityToFormulaId('instruments-0', 'resolution', ['microscope-angular', 'microscope-resolution', 'microscope-depth']), 'microscope-resolution');
  assert.equal(quantityToFormulaId('instruments-0', 'depth', ['microscope-angular', 'microscope-resolution', 'microscope-depth']), 'microscope-depth');
  assert.equal(quantityToFormulaId('instruments-1', 'pupilPosition', ['telescope-angular', 'telescope-pupil-position', 'telescope-pupil-diameter']), 'telescope-pupil-position');
  assert.equal(quantityToFormulaId('instruments-2', 'nyquist', ['camera-defocus', 'camera-diffraction', 'camera-sampling']), 'camera-sampling');
  assert.equal(quantityToFormulaId('diffraction-0', 'width', ['single-slit-intensity', 'single-slit-width', 'single-slit-angle']), 'single-slit-width');
  assert.equal(quantityToFormulaId('fiber-modes-0', 'V', ['fiber-na', 'fiber-v', 'fiber-cutoff']), 'fiber-v');
  assert.equal(quantityToFormulaId('polarization-2', 'separation', ['brewster-angle', 'crystal-separation']), 'crystal-separation');

  assert.equal(formulaFieldToSceneQuantity('lens', 'v'), 'v');
  assert.equal(formulaFieldToSceneQuantity('interface', 't'), 'transmittedAngle');
  assert.equal(formulaFieldToSceneQuantity('double-lens', 'F'), 'equivalentFocal');
});

test('formatSmartQuantity auto-scales physical units consistently across all scenes', () => {
  assert.deepEqual(formatSmartQuantity(159361, 'mm'), { valueText: '159.4', unit: 'm' });
  assert.deepEqual(formatSmartQuantity(0.03382, 'mm'), { valueText: '33.82', unit: 'μm' });
  assert.deepEqual(formatSmartQuantity(0.83875, 'μm'), { valueText: '838.8', unit: 'nm' });
  assert.deepEqual(formatSmartQuantity(532, 'nm'), { valueText: '532', unit: 'nm' });
  assert.deepEqual(formatSmartQuantity(0.0042, 'mrad'), { valueText: '4.2', unit: 'μrad' });
  assert.deepEqual(formatSmartQuantity(1500, 'mrad'), { valueText: '1.5', unit: 'rad' });
  assert.deepEqual(formatSmartQuantity(Infinity, 'mm'), { valueText: '∞', unit: '' });
  assert.deepEqual(formatSmartQuantity(-0.5, '无量纲'), { valueText: '-0.5', unit: '' });
});

test('all expanded scene formula topics have single-symbol tabs, single output, and valid KaTeX', () => {
  let totalTopics = 0;
  for (const formula of OPTICS_FORMULAS) {
    const state = defaultScene(formula.sceneId);
    const model = SCENE_DEFINITIONS[formula.sceneId].model;
    const vals = opticsValues(formula, state);
    const topics = expandFormulaToTopics(formula, vals, { model, state });
    const expectedCount = 1 + (SPLIT_FORMULA_SIBLINGS[formula.id]?.length ?? 0);
    assert.equal(topics.length, expectedCount, `expected ${expectedCount} topic(s) for ${formula.id}`);

    for (const topic of topics) {
      totalTopics++;
      assert.equal(topic.knowledgeId, formula.id);
      assert.ok(topic.shortSymbol && !topic.shortSymbol.includes('·'), `shortSymbol must be single-quantity for ${topic.id}, got "${topic.shortSymbol}"`);
      const outputs = topic.quantities.filter(q => q.isOutput);
      assert.equal(outputs.length, 1, `expected exactly 1 output quantity for ${topic.id}`);
      assert.ok(topic.relationsLatex.length > 0, `expected relationsLatex for ${topic.id}`);
      for (const rel of topic.relationsLatex) {
        renderToString(rel, { displayMode: true, throwOnError: true, trust: false });
      }
      if (topic.liveLatex) {
        renderToString(topic.liveLatex, { displayMode: true, throwOnError: true, trust: false });
      }
    }
  }
  assert.equal(totalTopics, OPTICS_FORMULAS.length + Object.keys(SPLIT_FORMULA_SIBLINGS).length);
});

test('routes split physical quantities 1-to-1 to their dedicated formula tabs', () => {
  const withSplits = (...ids: string[]) => expandFormulaIdsWithSplits(ids);

  assert.equal(quantityToFormulaId('reflection-refraction-0', 'R', withSplits('reflection-law', 'snell-law', 'fresnel-power')), 'fresnel-power');
  assert.equal(quantityToFormulaId('reflection-refraction-0', 'T', withSplits('reflection-law', 'snell-law', 'fresnel-power')), 'fresnel-transmittance');
  assert.equal(quantityToFormulaId('reflection-refraction-2', 'deviation', withSplits('prism-deviation')), 'prism-deviation');
  assert.equal(quantityToFormulaId('reflection-refraction-2', 'minimumDeviation', withSplits('prism-deviation')), 'prism-min-deviation');
  assert.equal(quantityToFormulaId('paraxial-2', 'v', withSplits('system-focal', 'matrix-imaging')), 'matrix-imaging');
  assert.equal(quantityToFormulaId('paraxial-2', 'm', withSplits('system-focal', 'matrix-imaging')), 'matrix-magnification');
  assert.equal(quantityToFormulaId('aberrations-0', 'entranceDiameter', withSplits('pupil-imaging', 'aperture-effective')), 'pupil-imaging');
  assert.equal(quantityToFormulaId('aberrations-0', 'entrancePosition', withSplits('pupil-imaging', 'aperture-effective')), 'pupil-position');
  assert.equal(quantityToFormulaId('instruments-1', 'angularM', withSplits('telescope-angular', 'system-focal')), 'telescope-angular');
  assert.equal(quantityToFormulaId('instruments-1', 'afocalLength', withSplits('telescope-angular', 'system-focal')), 'telescope-afocal-length');
  assert.equal(quantityToFormulaId('instruments-2', 'blurDiameter', withSplits('thin-lens', 'camera-defocus')), 'camera-defocus');
  assert.equal(quantityToFormulaId('instruments-2', 'fNumber', withSplits('thin-lens', 'camera-defocus')), 'camera-fnumber');
  assert.equal(quantityToFormulaId('instruments-2', 'nearDepth', withSplits('camera-depth', 'camera-defocus')), 'camera-depth');
  assert.equal(quantityToFormulaId('instruments-2', 'farDepth', withSplits('camera-depth', 'camera-defocus')), 'camera-depth-far');
  assert.equal(quantityToFormulaId('instruments-2', 'nyquist', withSplits('camera-diffraction', 'camera-sampling')), 'camera-sampling');
  assert.equal(quantityToFormulaId('instruments-2', 'pixelPitch', withSplits('camera-diffraction', 'camera-sampling')), 'camera-pixel-pitch');
  assert.equal(quantityToFormulaId('diffraction-0', 'width', withSplits('single-slit-intensity', 'single-slit-width', 'single-slit-angle')), 'single-slit-width');
  assert.equal(quantityToFormulaId('diffraction-0', 'firstMinimum', withSplits('single-slit-intensity', 'single-slit-width', 'single-slit-angle')), 'single-slit-minimum');
  assert.equal(quantityToFormulaId('diffraction-1', 'diameter', withSplits('circular-intensity', 'circular-diameter', 'circular-angle')), 'circular-diameter');
  assert.equal(quantityToFormulaId('diffraction-1', 'firstDark', withSplits('circular-intensity', 'circular-diameter', 'circular-angle')), 'circular-first-dark');
  assert.equal(quantityToFormulaId('spatial-spectrum-0', 'orderPosition', withSplits('fourier-position', 'fourier-width', 'fourier-intensity')), 'fourier-position');
  assert.equal(quantityToFormulaId('spatial-spectrum-0', 'spatialFrequency', withSplits('fourier-position', 'fourier-width', 'fourier-intensity')), 'fourier-frequency');
  assert.equal(quantityToFormulaId('polarization-2', 'separation', withSplits('brewster-angle', 'crystal-separation')), 'crystal-separation');
  assert.equal(quantityToFormulaId('polarization-2', 'walkoffDeg', withSplits('brewster-angle', 'crystal-separation')), 'crystal-walkoff');
});
