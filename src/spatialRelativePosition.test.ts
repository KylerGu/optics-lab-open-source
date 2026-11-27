import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSpatialElement, spatialTemplate, type SpatialExperiment } from './builderModel';
import { alignmentAxes } from './spatialAlignment';
import {
  computeRelativeGeometry,
  defaultRelativeReference,
  effectiveFocalLengthMm,
  positionAtAxialDistance,
  positionAtRelativeDelta,
  relativeFocalPresets,
} from './spatialRelativePosition';

test('defaultRelativeReference follows optical path upstream, list order, and nearest fallback', () => {
  const focus = spatialTemplate('focus');
  const [laser, lens, screen] = focus.elements;
  assert.deepEqual(
    defaultRelativeReference(focus, screen.id, alignmentAxes(focus, screen.id)),
    { referenceId: lens.id, source: 'axis' },
  );
  assert.deepEqual(
    defaultRelativeReference(focus, lens.id, alignmentAxes(focus, lens.id)),
    { referenceId: laser.id, source: 'axis' },
  );
  assert.deepEqual(
    defaultRelativeReference(focus, laser.id, alignmentAxes(focus, laser.id)),
    { referenceId: lens.id, source: 'nearest' },
  );

  const fold = spatialTemplate('fold');
  const [, mirror1, mirror2, foldScreen] = fold.elements;
  assert.deepEqual(
    defaultRelativeReference(fold, foldScreen.id, alignmentAxes(fold, foldScreen.id)),
    { referenceId: mirror2.id, source: 'axis' },
  );
  assert.deepEqual(
    defaultRelativeReference(fold, mirror2.id, alignmentAxes(fold, mirror2.id)),
    { referenceId: mirror1.id, source: 'axis' },
  );

  const split = spatialTemplate('split');
  const [, splitter, transScreen, reflScreen] = split.elements;
  assert.deepEqual(
    defaultRelativeReference(split, transScreen.id, alignmentAxes(split, transScreen.id)),
    { referenceId: splitter.id, source: 'axis' },
  );
  assert.deepEqual(
    defaultRelativeReference(split, reflScreen.id, alignmentAxes(split, reflScreen.id)),
    { referenceId: splitter.id, source: 'axis' },
  );

  const imaging = spatialTemplate('imaging');
  const [obj, imgLens, imgScreen] = imaging.elements;
  assert.deepEqual(
    defaultRelativeReference(imaging, imgLens.id, alignmentAxes(imaging, imgLens.id)),
    { referenceId: obj.id, source: 'previous' },
  );
  assert.deepEqual(
    defaultRelativeReference(imaging, imgScreen.id, alignmentAxes(imaging, imgScreen.id)),
    { referenceId: imgLens.id, source: 'previous' },
  );

  const single: SpatialExperiment = {
    schemaVersion: 2,
    name: 'single',
    elements: [makeSpatialElement('laser', [0, 60, 0])],
  };
  assert.equal(defaultRelativeReference(single, single.elements[0].id, []), null);
});

test('computeRelativeGeometry & positionAtAxialDistance handle straight, folded, off-axis, and upstream elements', () => {
  const focus = spatialTemplate('focus');
  const [laser, lens, screen] = focus.elements;

  const straightGeo = computeRelativeGeometry(
    focus,
    screen.id,
    lens.id,
    alignmentAxes(focus, screen.id),
  )!;
  assert.equal(straightGeo.directionKind, 'optical-axis');
  assert.ok(Math.abs(straightGeo.axialDistanceMm - 100) < 1e-6);
  assert.ok(straightGeo.coaxial);
  assert.deepEqual(positionAtAxialDistance(straightGeo, lens.position, 150), [430, 60, 0]);

  const fold = spatialTemplate('fold');
  const [, mirror1, mirror2, foldScreen] = fold.elements;
  // Horizontal 90-degree branch: mirror1 (280,60,-70) -> mirror2 (280,60,90) along +Z
  const horizGeo = computeRelativeGeometry(
    fold,
    mirror2.id,
    mirror1.id,
    alignmentAxes(fold, mirror2.id),
  )!;
  assert.equal(horizGeo.directionKind, 'optical-axis');
  assert.ok(Math.abs(horizGeo.axialDistanceMm - 160) < 1e-6);
  assert.ok(horizGeo.coaxial);
  assert.deepEqual(positionAtAxialDistance(horizGeo, mirror1.position, 200), [280, 60, 130]);

  // Vertical 90-degree branch: mirror2 (280,60,90) -> foldScreen (280,235,90) along +Y
  const vertGeo = computeRelativeGeometry(
    fold,
    foldScreen.id,
    mirror2.id,
    alignmentAxes(fold, foldScreen.id),
  )!;
  assert.equal(vertGeo.directionKind, 'optical-axis');
  assert.ok(Math.abs(vertGeo.axialDistanceMm - 175) < 1e-6);
  assert.ok(vertGeo.coaxial);
  assert.deepEqual(positionAtAxialDistance(vertGeo, mirror2.position, 100), [280, 160, 90]);

  // Off-axis element preserves lateral offset while moving along axis
  const offAxisExp: SpatialExperiment = {
    schemaVersion: 2,
    name: 'off-axis',
    elements: [
      makeSpatialElement('laser', [70, 60, 0]),
      makeSpatialElement('screen', [270, 65, 3]),
    ],
  };
  const offGeo = computeRelativeGeometry(
    offAxisExp,
    offAxisExp.elements[1].id,
    offAxisExp.elements[0].id,
    alignmentAxes(offAxisExp, offAxisExp.elements[1].id),
  )!;
  assert.equal(offGeo.directionKind, 'optical-axis');
  assert.ok(Math.abs(offGeo.axialDistanceMm - 200) < 1e-6);
  assert.ok(Math.abs(offGeo.lateralOffsetMm - Math.hypot(5, 3)) < 1e-6);
  assert.equal(offGeo.coaxial, false);
  assert.deepEqual(positionAtAxialDistance(offGeo, offAxisExp.elements[0].position, 150), [220, 65, 3]);

  // Selecting upstream laser relative to lens keeps positive axial distance moving laser upstream
  const upstreamGeo = computeRelativeGeometry(
    focus,
    laser.id,
    lens.id,
    alignmentAxes(focus, laser.id),
  )!;
  assert.equal(upstreamGeo.directionKind, 'optical-axis');
  assert.ok(Math.abs(upstreamGeo.axialDistanceMm - 210) < 1e-6);
  assert.deepEqual(positionAtAxialDistance(upstreamGeo, lens.position, 100), [180, 60, 0]);
});

test('bounds and relative delta clamping keep coordinates within [-1000, 1000]', () => {
  const exp: SpatialExperiment = {
    schemaVersion: 2,
    name: 'bounds',
    elements: [
      makeSpatialElement('laser', [700, 60, 0]),
      makeSpatialElement('screen', [900, 60, 0]),
    ],
  };
  const [laser, screen] = exp.elements;
  const geo = computeRelativeGeometry(exp, screen.id, laser.id, alignmentAxes(exp, screen.id))!;
  assert.equal(geo.axialMinMm, -1700);
  assert.equal(geo.axialMaxMm, 300);
  assert.deepEqual(positionAtAxialDistance(geo, laser.position, 500), [1000, 60, 0]);
  assert.deepEqual(positionAtRelativeDelta(laser.position, [450, 20.44, -10.26]), [1000, 80.4, -10.3]);
});

test('relativeFocalPresets computes presets for thin, physical, double, and non-lens pairs', () => {
  const laser = makeSpatialElement('laser', [70, 60, 0]);
  const thinLens = makeSpatialElement('lens', [270, 60, 0], { focalLengthMm: 100 });
  const thinLens2 = makeSpatialElement('lens', [470, 60, 0], { focalLengthMm: 150 });
  const physLens = makeSpatialElement('plano-convex-lens', [270, 60, 0]);
  const screen = makeSpatialElement('screen', [370, 60, 0]);

  const singleLensExp: SpatialExperiment = { schemaVersion: 2, name: 'single-lens', elements: [laser, thinLens, screen] };
  const geoThin = computeRelativeGeometry(singleLensExp, screen.id, thinLens.id, alignmentAxes(singleLensExp, screen.id))!;
  assert.deepEqual(
    relativeFocalPresets(screen, thinLens, geoThin).map(p => [p.label, p.distanceMm]),
    [['1f', 100], ['2f', 200]],
  );

  const physExp: SpatialExperiment = { schemaVersion: 2, name: 'phys', elements: [laser, physLens, screen] };
  const expectedPhysF = effectiveFocalLengthMm(physLens)!;
  assert.ok(expectedPhysF > 10);
  const geoPhys = computeRelativeGeometry(physExp, screen.id, physLens.id, alignmentAxes(physExp, screen.id))!;
  const physPresets = relativeFocalPresets(screen, physLens, geoPhys);
  assert.equal(physPresets[0].label, '1f');
  assert.equal(physPresets[0].distanceMm, Math.round(expectedPhysF * 10) / 10);

  const doubleExp: SpatialExperiment = { schemaVersion: 2, name: 'double', elements: [laser, thinLens, thinLens2] };
  const geoDouble = computeRelativeGeometry(doubleExp, thinLens2.id, thinLens.id, alignmentAxes(doubleExp, thinLens2.id))!;
  assert.deepEqual(
    relativeFocalPresets(thinLens2, thinLens, geoDouble).map(p => [p.label, p.distanceMm]),
    [['f₁+f₂', 250], ['1f', 100]],
  );

  const nonLensExp: SpatialExperiment = { schemaVersion: 2, name: 'non-lens', elements: [laser, screen] };
  const geoNon = computeRelativeGeometry(nonLensExp, screen.id, laser.id, alignmentAxes(nonLensExp, screen.id))!;
  assert.deepEqual(relativeFocalPresets(screen, laser, geoNon), []);
});
