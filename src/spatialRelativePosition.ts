import type { SpatialElement, SpatialExperiment, Vec3 } from './builderModel';
import { add3, sub3, mul3, dot3, unit3 } from './spatialGeometry';
import { closestAxis, opticalDirection, type OpticalAxis } from './spatialAlignment';
import { isPhysicalLens, physicalFocalLengths } from './physicalLensGeometry';

export interface RelativeReferenceChoice {
  referenceId: string;
  source: 'axis' | 'previous' | 'nearest';
}

export interface RelativeGeometry {
  referenceId: string;
  direction: Vec3;
  directionKind: 'optical-axis' | 'line-of-sight' | 'reference-normal';
  axialDistanceMm: number;
  directDistanceMm: number;
  lateralOffsetMm: number;
  coaxial: boolean;
  delta: Vec3;
  lateralVec: Vec3;
  axialMinMm: number;
  axialMaxMm: number;
}

export interface RelativePreset {
  label: string;
  distanceMm: number;
  title: string;
}

const FOLDING_OR_PRISM_KINDS = new Set<SpatialElement['kind']>([
  'mirror',
  'splitter',
  'polarizing-splitter',
  'right-prism',
  'dispersion-prism',
]);

function round1(value: number): number {
  const clamped = Math.min(1000, Math.max(-1000, value));
  const rounded = Math.round(clamped * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function pickBestAxis(axes: OpticalAxis[], delta: Vec3, preferPositiveProj: boolean): OpticalAxis | null {
  let best: { axis: OpticalAxis; perp: number; proj: number } | null = null;
  for (const axis of axes) {
    const dir = unit3(axis.direction);
    const proj = dot3(delta, dir);
    const perp = norm3(sub3(delta, mul3(dir, proj)));
    const scoreProj = preferPositiveProj ? proj : -proj;
    if (
      !best ||
      perp < best.perp - 1e-6 ||
      (Math.abs(perp - best.perp) <= 1e-6 && scoreProj > best.proj)
    ) {
      best = { axis, perp, proj: scoreProj };
    }
  }
  return best?.axis ?? null;
}

export function defaultRelativeReference(
  experiment: SpatialExperiment,
  selectedId: string,
  axes: OpticalAxis[],
): RelativeReferenceChoice | null {
  if (experiment.elements.length < 2) return null;
  const selectedIndex = experiment.elements.findIndex(e => e.id === selectedId);
  if (selectedIndex < 0) return null;
  const selected = experiment.elements[selectedIndex];

  if (selected.kind !== 'laser') {
    const nearest = closestAxis(selected.position, axes);
    if (
      nearest &&
      nearest.axis.previousId !== selected.id &&
      experiment.elements.some(e => e.id === nearest.axis.previousId)
    ) {
      return { referenceId: nearest.axis.previousId, source: 'axis' };
    }
  }

  if (selectedIndex > 0) {
    return { referenceId: experiment.elements[selectedIndex - 1].id, source: 'previous' };
  }

  let closest: SpatialElement | null = null;
  let closestDist = Infinity;
  for (const element of experiment.elements) {
    if (element.id === selected.id) continue;
    const dist = norm3(sub3(element.position, selected.position));
    if (dist < closestDist - 1e-9) {
      closestDist = dist;
      closest = element;
    }
  }
  return closest ? { referenceId: closest.id, source: 'nearest' } : null;
}

export function computeRelativeGeometry(
  experiment: SpatialExperiment,
  selectedId: string,
  referenceId: string,
  axes: OpticalAxis[],
): RelativeGeometry | null {
  const selected = experiment.elements.find(e => e.id === selectedId);
  const reference = experiment.elements.find(e => e.id === referenceId);
  if (!selected || !reference || selected.id === reference.id) return null;

  const delta = sub3(selected.position, reference.position);
  const directDistanceMm = norm3(delta);

  let direction: Vec3 | null = null;
  let directionKind: RelativeGeometry['directionKind'] = 'line-of-sight';

  const outgoingFromRef = axes.filter(a => a.previousId === reference.id);
  const bestFromRef = pickBestAxis(outgoingFromRef, delta, true);
  if (bestFromRef && (directDistanceMm <= 1e-6 || dot3(delta, unit3(bestFromRef.direction)) >= -1e-6)) {
    direction = unit3(bestFromRef.direction);
    directionKind = 'optical-axis';
  }

  if (!direction) {
    const outgoingFromSel = axes.filter(a => a.previousId === selected.id);
    const bestFromSel = pickBestAxis(outgoingFromSel, delta, false);
    if (bestFromSel && dot3(delta, unit3(bestFromSel.direction)) <= 1e-6) {
      direction = unit3(mul3(bestFromSel.direction, -1));
      directionKind = 'optical-axis';
    }
  }

  if (!direction) {
    if (directDistanceMm > 1e-6) {
      const refNormal = unit3(opticalDirection(reference));
      if (!FOLDING_OR_PRISM_KINDS.has(reference.kind) && Math.abs(dot3(unit3(delta), refNormal)) > 0.5) {
        direction = unit3(dot3(delta, refNormal) >= 0 ? refNormal : mul3(refNormal, -1));
        directionKind = 'optical-axis';
      } else {
        direction = unit3(delta);
        directionKind = 'line-of-sight';
      }
    } else {
      direction = unit3(opticalDirection(reference));
      directionKind = 'reference-normal';
    }
  }

  const axialDistanceMm = dot3(delta, direction);
  const lateralVec = sub3(delta, mul3(direction, axialDistanceMm));
  const lateralOffsetMm = norm3(lateralVec);
  const coaxial = lateralOffsetMm <= 0.1;

  const base = add3(reference.position, lateralVec);
  let lo = -2000;
  let hi = 2000;
  for (let i = 0; i < 3; i++) {
    const dir = direction[i];
    if (Math.abs(dir) <= 1e-9) continue;
    const t1 = (-1000 - base[i]) / dir;
    const t2 = (1000 - base[i]) / dir;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
  }
  let axialMinMm = Math.ceil(lo * 10) / 10;
  let axialMaxMm = Math.floor(hi * 10) / 10;
  if (Object.is(axialMinMm, -0)) axialMinMm = 0;
  if (Object.is(axialMaxMm, -0)) axialMaxMm = 0;
  if (axialMinMm > axialMaxMm) {
    const fallback = Math.round(axialDistanceMm * 10) / 10;
    axialMinMm = Object.is(fallback, -0) ? 0 : fallback;
    axialMaxMm = axialMinMm;
  }

  return {
    referenceId: reference.id,
    direction,
    directionKind,
    axialDistanceMm,
    directDistanceMm,
    lateralOffsetMm,
    coaxial,
    delta,
    lateralVec,
    axialMinMm,
    axialMaxMm,
  };
}

export function positionAtAxialDistance(
  geo: RelativeGeometry,
  referencePosition: Vec3,
  axialDistanceMm: number,
): Vec3 {
  const base = add3(referencePosition, geo.lateralVec);
  const raw = add3(base, mul3(geo.direction, axialDistanceMm));
  return [round1(raw[0]), round1(raw[1]), round1(raw[2])];
}

export function positionAtRelativeDelta(referencePosition: Vec3, delta: Vec3): Vec3 {
  const raw = add3(referencePosition, delta);
  return [round1(raw[0]), round1(raw[1]), round1(raw[2])];
}

export function effectiveFocalLengthMm(element: SpatialElement, wavelengthNm = 587.56): number | null {
  if (element.kind === 'lens' || element.kind === 'cylindrical-lens') {
    return Number.isFinite(element.focalLengthMm) && Math.abs(element.focalLengthMm) >= 1
      ? element.focalLengthMm
      : null;
  }
  if (isPhysicalLens(element.kind)) {
    const f = physicalFocalLengths(element, wavelengthNm).effective;
    return f !== null && Number.isFinite(f) && Math.abs(f) >= 1 ? f : null;
  }
  return null;
}

export function relativeFocalPresets(
  selected: SpatialElement,
  reference: SpatialElement,
  geo: RelativeGeometry,
  wavelengthNm = 587.56,
): RelativePreset[] {
  const fSel = effectiveFocalLengthMm(selected, wavelengthNm);
  const fRef = effectiveFocalLengthMm(reference, wavelengthNm);
  const candidates: RelativePreset[] = [];

  if (fSel !== null && fRef !== null) {
    const sum = fSel + fRef;
    if (sum >= 1) {
      candidates.push({ label: 'f₁+f₂', distanceMm: sum, title: '共焦间距 f₁ + f₂' });
    }
    candidates.push({ label: '1f', distanceMm: Math.abs(fRef), title: '参照透镜焦距 |f|' });
  } else if (fRef !== null || fSel !== null) {
    const f = Math.abs((fRef ?? fSel)!);
    candidates.push({ label: '1f', distanceMm: f, title: '一倍焦距 1f' });
    candidates.push({ label: '2f', distanceMm: 2 * f, title: '两倍焦距 2f' });
  } else {
    return [];
  }

  const minAllowed = Math.max(1, geo.axialMinMm);
  const maxAllowed = geo.axialMaxMm;
  const seen = new Set<number>();
  const result: RelativePreset[] = [];
  for (const item of candidates) {
    const d = Math.round(item.distanceMm * 10) / 10;
    if (d < minAllowed || d > maxAllowed || seen.has(d)) continue;
    seen.add(d);
    result.push({ ...item, distanceMm: d });
  }
  return result;
}
