/**
 * Shared smart unit scaling & clean logarithmic slider stepping across optics scenes.
 * Keeps large dynamic ranges readable (nm ↔ μm ↔ mm ↔ m ↔ km, μrad ↔ mrad ↔ rad,
 * nW ↔ μW ↔ mW ↔ W) and avoids noisy 5-decimal values when dragging log sliders.
 */

export interface SmartQuantity {
  valueText: string;
  unit: string;
}

/** Compact plain-text number formatting without trailing zeros or LaTeX escapes. */
export function formatCompactNumber(value: number | undefined | null, digits = 4): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '-∞';
  if (Object.is(value, -0) || Math.abs(value) < 1e-12) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e5 || abs < 1e-3) return value.toExponential(2);
  const rounded = Number(value.toPrecision(digits));
  if (Math.abs(rounded) >= 1000) return String(Math.round(rounded * 10) / 10);
  return String(rounded);
}

/**
 * Auto-scale physical units for length, angle, and optical power readouts.
 * Preserves wavelengths in `nm`, dimensionless values, percentages, and degrees.
 */
export function formatSmartUnit(
  value: number | undefined | null,
  rawUnit: string,
  digits = 4,
): SmartQuantity {
  const cleanUnit = rawUnit === '无量纲' ? '' : rawUnit;
  if (value === undefined || value === null || Number.isNaN(value)) {
    return { valueText: '—', unit: '' };
  }
  if (!Number.isFinite(value)) {
    return { valueText: value > 0 ? '∞' : '-∞', unit: '' };
  }
  if (Object.is(value, -0) || Math.abs(value) < 1e-12) {
    return { valueText: '0', unit: cleanUnit };
  }

  let scaled = value;
  let unit = cleanUnit;
  const abs = Math.abs(value);

  if (unit === 'mm') {
    if (abs < 0.0001) {
      scaled = value * 1e6;
      unit = 'nm';
    } else if (abs < 0.1) {
      scaled = value * 1000;
      unit = 'μm';
    } else if (abs >= 1e6) {
      scaled = value / 1e6;
      unit = 'km';
    } else if (abs >= 1000) {
      scaled = value / 1000;
      unit = 'm';
    }
  } else if (unit === 'μm' || unit === 'µm') {
    if (abs < 1) {
      scaled = value * 1000;
      unit = 'nm';
    } else if (abs >= 1e6) {
      scaled = value / 1e6;
      unit = 'm';
    } else if (abs >= 1000) {
      scaled = value / 1000;
      unit = 'mm';
    } else {
      unit = 'μm';
    }
  } else if (unit === 'm') {
    if (abs < 0.001) {
      scaled = value * 1e6;
      unit = 'μm';
    } else if (abs < 1) {
      scaled = value * 1000;
      unit = 'mm';
    } else if (abs >= 1000) {
      scaled = value / 1000;
      unit = 'km';
    }
  } else if (unit === 'mrad') {
    if (abs < 0.01) {
      scaled = value * 1000;
      unit = 'μrad';
    } else if (abs >= 1000) {
      scaled = value / 1000;
      unit = 'rad';
    }
  } else if (unit === 'mW') {
    if (abs < 0.001) {
      scaled = value * 1e6;
      unit = 'nW';
    } else if (abs < 1) {
      scaled = value * 1000;
      unit = 'μW';
    } else if (abs >= 1000) {
      scaled = value / 1000;
      unit = 'W';
    }
  } else if (unit === 'W') {
    if (abs < 0.001) {
      scaled = value * 1e6;
      unit = 'μW';
    } else if (abs < 1) {
      scaled = value * 1000;
      unit = 'mW';
    }
  }

  return { valueText: formatCompactNumber(scaled, digits), unit };
}

/**
 * Snap a logarithmic slider value to clean magnitude-aware increments so users
 * never get noisy 5-decimal readings while dragging across wide parameter ranges.
 */
export function snapLogValue(value: number, min: number, max: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  if (clamped <= min || clamped >= max) return clamped;
  const abs = Math.abs(clamped);
  let step: number;
  let decimals: number;
  if (abs < 0.1) {
    step = 0.001;
    decimals = 3;
  } else if (abs < 1) {
    step = 0.01;
    decimals = 2;
  } else if (abs < 5) {
    step = 0.05;
    decimals = 2;
  } else if (abs < 20) {
    step = 0.1;
    decimals = 1;
  } else if (abs < 100) {
    step = 0.5;
    decimals = 1;
  } else if (abs < 500) {
    step = 1;
    decimals = 0;
  } else {
    step = 5;
    decimals = 0;
  }
  const snapped = Number((Math.round(clamped / step) * step).toFixed(decimals));
  return Math.min(max, Math.max(min, snapped));
}
