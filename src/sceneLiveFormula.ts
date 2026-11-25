import { type FormulaId, type FormulaValues } from './formulaCatalog';
import { type OpticsFormula } from './opticsKnowledgeModel';

export interface LiveSubstitution {
  latex: string;
  note?: string;
  outputKey?: string;
}

export function isFiniteNum(v: number | undefined | null): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Format a live numeric readout concisely for inline KaTeX substitution. */
export function formatLiveNumber(value: number | undefined | null, digits = 4): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return value > 0 ? String.raw`\infty` : String.raw`-\infty`;
  if (Object.is(value, -0) || Math.abs(value) < 1e-12) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e5 || abs < 1e-3) {
    const [mantissa, exp] = value.toExponential(2).split('e');
    return `${Number(mantissa)}\\times 10^{${Number(exp)}}`;
  }
  const rounded = Number(value.toPrecision(digits));
  if (Math.abs(rounded) >= 1000) return String(Math.round(rounded * 10) / 10);
  return String(rounded);
}

/** Plain text formatter for UI chips and tooltips (no LaTeX escapes). */
export function formatChipNumber(value: number | undefined | null, digits = 4): string {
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
 * Auto-scale physical units for chip previews & tooltips across all scenes so
 * bottom formula dock readouts match the smart units shown in right result panels.
 */
export function formatSmartQuantity(
  value: number | undefined | null,
  rawUnit: string,
  digits = 4,
): { valueText: string; unit: string } {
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
  }

  return { valueText: formatChipNumber(scaled, digits), unit };
}

function parenIfNeg(value: number, digits = 4): string {
  const s = formatLiveNumber(value, digits);
  return value < 0 ? `(${s})` : s;
}

function unitTex(unit: string): string {
  if (!unit || unit === '无量纲') return '';
  if (unit === '°') return String.raw`^\circ`;
  if (unit === '%') return String.raw`\%`;
  if (unit === 'μm') return String.raw`\ \mu\text{m}`;
  if (unit === 'm⁻¹') return String.raw`\ \text{m}^{-1}`;
  if (unit === 'lp/mm') return String.raw`\ \text{lp/mm}`;
  if (unit === '×') return String.raw`\times`;
  return String.raw`\ \text{${unit}}`;
}

function formatGaussianLengthResultTex(mm: number): string {
  if (!Number.isFinite(mm)) return String.raw`\mathbf{\infty}`;
  const abs = Math.abs(mm);
  if (abs === 0) return String.raw`\mathbf{0}\ \text{mm}`;
  if (abs < 0.1) {
    const um = Number((mm * 1000).toFixed(abs < 0.01 ? 2 : 1));
    return String.raw`${formatLiveNumber(mm, 3)}\ \text{mm}\ (\mathbf{${um}\ \mu\text{m}})`;
  }
  if (abs < 1000) {
    const digits = abs < 1 ? 3 : abs < 100 ? 2 : 1;
    return String.raw`\mathbf{${Number(mm.toFixed(digits))}}\ \text{mm}`;
  }
  if (abs < 1e6) {
    const m = mm / 1000;
    const digits = Math.abs(m) < 100 ? 2 : 1;
    return String.raw`${Math.round(mm)}\ \text{mm}\ (\mathbf{${Number(m.toFixed(digits))}\ \text{m}})`;
  }
  const km = mm / 1e6;
  return String.raw`\mathbf{${Number(km.toFixed(Math.abs(km) < 10 ? 2 : 1))}}\ \text{km}`;
}

function formatGaussianAngleResultTex(mrad: number): string {
  const abs = Math.abs(mrad);
  if (abs < 0.01) return String.raw`\mathbf{${Number((mrad * 1000).toFixed(2))}}\ \mu\text{rad}`;
  if (abs >= 1000) return String.raw`\mathbf{${Number((mrad / 1000).toFixed(2))}}\ \text{rad}`;
  const digits = abs < 1 ? 3 : abs < 10 ? 2 : 1;
  return String.raw`\mathbf{${Number(mrad.toFixed(digits))}}\ \text{mrad}`;
}

export function buildGaussianLiveSubstitution(id: FormulaId, values: FormulaValues): LiveSubstitution {
  const lambdaMm = values.wavelengthNm * 1e-6;
  const w0 = values.waistMm;
  const d = values.distanceMm;
  const zR = (Math.PI * w0 * w0) / lambdaMm;
  const w = w0 * Math.sqrt(1 + (d / zR) ** 2);
  const thetaMrad = (lambdaMm / (Math.PI * w0)) * 1000;

  switch (id) {
    case 'radius': {
      const farTerm = (lambdaMm * d) / (Math.PI * w0);
      return {
        outputKey: 'w',
        latex: String.raw`w(z) = \sqrt{${formatLiveNumber(w0, 3)}^2 + ${formatLiveNumber(farTerm, 3)}^2} = ${formatGaussianLengthResultTex(w)}`,
        note: `其中衍射项 λd/(πw₀) = ${formatChipNumber(farTerm, 3)} mm（λ = ${formatChipNumber(values.wavelengthNm)} nm，d = ${formatChipNumber(d, 3)} mm，z_R = ${zR >= 1000 ? `${Number((zR / 1000).toFixed(2))} m` : `${formatChipNumber(zR, 3)} mm`}）。`,
      };
    }
    case 'rayleigh':
      return {
        outputKey: 'zR',
        latex: String.raw`z_R = \frac{\pi \times ${formatLiveNumber(w0, 3)}^2}{${formatLiveNumber(values.wavelengthNm)}\times 10^{-6}} = ${formatGaussianLengthResultTex(zR)}`,
        note: `传播一个瑞利长度后，光斑半径增至 √2 w₀ ≈ ${formatChipNumber(w0 * Math.SQRT2, 3)} mm。`,
      };
    case 'divergence': {
      const slope = lambdaMm / (Math.PI * w0);
      const exactAtanMrad = Math.atan(slope) * 1000;
      const relErrPct = Math.abs(thetaMrad - exactAtanMrad) / Math.max(exactAtanMrad, 1e-12) * 100;
      return {
        outputKey: 'theta',
        latex: String.raw`\theta = \arctan\!\left(\frac{${formatLiveNumber(values.wavelengthNm)}\times 10^{-6}}{\pi \times ${formatLiveNumber(w0, 3)}}\right) \approx ${formatGaussianAngleResultTex(thetaMrad)}`,
        note: relErrPct > 0.5
          ? `当前发散角较大（tan θ = ${formatChipNumber(slope, 3)}），小角度近似与 arctan 相差约 ${formatChipNumber(relErrPct, 2)}%。`
          : undefined,
      };
    }
    case 'curvature': {
      if (Math.abs(d) < 1e-9) {
        return {
          outputKey: 'R',
          latex: String.raw`d = 0 \;\Longrightarrow\; R(z_0) \to \mathbf{\infty}\ (\text{平面波前})`,
          note: '观察面恰好在束腰处，波前为平面，曲率半径趋于无穷大。',
        };
      }
      const R = d + (zR * zR) / d;
      return {
        outputKey: 'R',
        latex: String.raw`R(z) = ${formatLiveNumber(d, 3)} + \frac{${formatLiveNumber(zR, 3)}^2}{${formatLiveNumber(d, 3)}} = ${formatGaussianLengthResultTex(R)}`,
        note: Math.abs(d - zR) / zR < 0.08 ? '当前接近 d = z_R，波前弯曲程度达到最弯（R ≈ 2z_R）。' : undefined,
      };
    }
    case 'intensity': {
      const r = values.offsetMm;
      const wPlane = values.radiusMm;
      const pct = Math.exp((-2 * r * r) / (wPlane * wPlane)) * 100;
      return {
        outputKey: 'I',
        latex: String.raw`\frac{I(${formatLiveNumber(r, 3)})}{I(0)} = \exp\!\left(-\frac{2\times ${formatLiveNumber(r, 3)}^2}{${formatLiveNumber(wPlane, 3)}^2}\right) = \mathbf{${formatLiveNumber(pct, 3)}}\%`,
        note: Math.abs(r - wPlane) / Math.max(wPlane, 1e-9) < 0.02 ? '此处 r = w(z)，光强恰好降为中心峰值的 1/e² ≈ 13.5%。' : undefined,
      };
    }
  }
}

export function buildOpticsLiveSubstitution(
  formula: OpticsFormula,
  values: Record<string, number>,
): LiveSubstitution | null {
  const n = (k: string) => values[k];
  const f = (k: string, d = 4) => formatLiveNumber(values[k], d);
  const p = (k: string, d = 4) => (isFiniteNum(values[k]) ? parenIfNeg(values[k], d) : '—');

  switch (formula.id) {
    case 'reflection-law':
      return {
        outputKey: 'r',
        latex: String.raw`\theta_r = \theta_i = \mathbf{${f('i')}^\circ}`,
      };
    case 'snell-law': {
      const n1 = n('n1'), n2 = n('n2'), iDeg = n('i'), tDeg = n('t');
      if (!isFiniteNum(n1) || !isFiniteNum(n2) || !isFiniteNum(iDeg)) return null;
      const lhs = n1 * Math.sin((iDeg * Math.PI) / 180);
      if (!isFiniteNum(tDeg)) {
        return {
          outputKey: 't',
          latex: String.raw`${f('n1')}\sin(${f('i')}^\circ) = ${formatLiveNumber(lhs)} > n_2 = ${f('n2')}`,
          note: '所需 sin θ_t 超过 1，当前发生全反射，无向远处传播的折射光。',
        };
      }
      return {
        outputKey: 't',
        latex: String.raw`${f('n1')}\sin(${f('i')}^\circ) = ${f('n2')}\sin(\mathbf{${f('t')}^\circ}) \approx ${formatLiveNumber(lhs)}`,
      };
    }
    case 'critical-angle': {
      const n1 = n('n1'), n2 = n('n2'), c = n('c');
      if (!isFiniteNum(n1) || !isFiniteNum(n2)) return null;
      if (n1 <= n2 || !isFiniteNum(c)) {
        return {
          outputKey: 'c',
          latex: String.raw`n_1 = ${f('n1')} \le n_2 = ${f('n2')} \;\Longrightarrow\; \text{无全反射临界角}`,
          note: '只有光从高折射率进入低折射率介质（n₁ > n₂）时才存在全反射临界角。',
        };
      }
      return {
        outputKey: 'c',
        latex: String.raw`\theta_c = \arcsin\!\left(\frac{${f('n2')}}{${f('n1')}}\right) = \mathbf{${f('c')}^\circ}`,
      };
    }
    case 'fresnel-power': {
      const R = n('R');
      if (!isFiniteNum(R)) return null;
      const T = Math.max(0, 100 - R);
      return {
        outputKey: 'R',
        latex: String.raw`R = \mathbf{${f('R')}\%},\qquad T = 1 - R = \mathbf{${formatLiveNumber(T)}\%}`,
        note: R >= 99.99 ? '当前处于全反射状态，入射能量几乎全部反射。' : undefined,
      };
    }
    case 'prism-deviation': {
      const nVal = n('n'), n0 = n('n0'), A = n('A'), delta = n('delta');
      if (!isFiniteNum(nVal) || !isFiniteNum(n0) || !isFiniteNum(A)) return null;
      if (!isFiniteNum(delta)) {
        return {
          outputKey: 'delta',
          latex: String.raw`\frac{n}{n_0}\sin\frac{${f('A')}^\circ}{2} > 1 \;\Longrightarrow\; \text{无对称出射光路}`,
          note: '当前顶角或折射率使对称光路在第二面发生全反射。',
        };
      }
      return {
        outputKey: 'delta',
        latex: String.raw`\delta_s = 2\arcsin\!\left(\frac{${f('n')}}{${f('n0')}}\sin\frac{${f('A')}^\circ}{2}\right) - ${f('A')}^\circ = \mathbf{${f('delta')}^\circ}`,
      };
    }
    case 'thin-lens': {
      const fv = n('f'), uv = n('u'), vv = n('v');
      if (!isFiniteNum(fv) || !isFiniteNum(uv)) return null;
      if (!isFiniteNum(vv)) {
        return {
          outputKey: 'v',
          latex: String.raw`\frac{1}{${f('u')}} + \frac{1}{v} = \frac{1}{${f('f')}} \;\Longrightarrow\; v \to \mathbf{\infty}`,
          note: '物体位于焦点处（u = f），出射光平行，像在无穷远。',
        };
      }
      return {
        outputKey: 'v',
        latex: String.raw`\frac{1}{${f('u')}} + \frac{1}{${p('v')}} = \frac{1}{${p('f')}} \;\Longrightarrow\; v = \mathbf{${f('v')}}\ \text{mm}`,
        note: vv > 0 ? 'v > 0：在透镜另一侧成实像。' : 'v < 0：在物体同侧成虚像。',
      };
    }
    case 'magnification': {
      const uv = n('u'), vv = n('v'), mv = n('m');
      if (!isFiniteNum(uv) || !isFiniteNum(vv) || !isFiniteNum(mv)) {
        return {
          outputKey: 'm',
          latex: String.raw`v \to \infty \;\Longrightarrow\; m = -\frac{v}{u}\ \text{发散}`,
          note: '像在无穷远时，横向放大率无有限值。',
        };
      }
      return {
        outputKey: 'm',
        latex: String.raw`m = -\frac{${p('v')}}{${f('u')}} = \mathbf{${f('m')}\times}`,
        note: `${mv < 0 ? '倒立' : '正立'} · ${Math.abs(mv) > 1.001 ? '放大' : Math.abs(mv) < 0.999 ? '缩小' : '等大'}`,
      };
    }
    case 'mirror-focal':
      return {
        outputKey: 'f',
        latex: String.raw`f = \frac{${p('R')}}{2} = \mathbf{${f('f')}}\ \text{mm}`,
        note: isFiniteNum(n('f')) ? (n('f') > 0 ? '凹面镜（f > 0）对平行光有会聚作用。' : '凸面镜（f < 0）对平行光有发散作用。') : undefined,
      };
    case 'system-focal': {
      const F = n('F');
      if (!isFiniteNum(F)) {
        return {
          outputKey: 'F',
          latex: String.raw`\frac{1}{${p('f1')}} + \frac{1}{${p('f2')}} - \frac{${f('d')}}{${p('f1')}\times ${p('f2')}} = 0 \;\Longrightarrow\; F \to \mathbf{\infty}`,
          note: '当前满足 d = f₁ + f₂，为无焦系统（平行入射、平行出射）。',
        };
      }
      return {
        outputKey: 'F',
        latex: String.raw`\frac{1}{F} = \frac{1}{${p('f1')}} + \frac{1}{${p('f2')}} - \frac{${f('d')}}{${p('f1')}\cdot ${p('f2')}} \;\Longrightarrow\; F = \mathbf{${f('F')}}\ \text{mm}`,
      };
    }
    case 'matrix-imaging': {
      const v = n('v');
      if (!isFiniteNum(n('B')) || !isFiniteNum(n('D'))) return null;
      if (!isFiniteNum(v)) {
        return {
          outputKey: 'v',
          latex: String.raw`D = ${f('D')} \approx 0 \;\Longrightarrow\; v = -\frac{B}{D} \to \mathbf{\infty}`,
          note: '出射光线近似平行，最终像在无穷远。',
        };
      }
      return {
        outputKey: 'v',
        latex: String.raw`v = -\frac{${p('B')}}{${p('D')}} = \mathbf{${f('v')}}\ \text{mm}`,
      };
    }
    case 'microscope-angular':
      return {
        outputKey: 'M',
        latex: String.raw`M = ${p('mo')} \times \frac{${f('near')}}{${f('fe')}} = \mathbf{${f('M')}\times}`,
      };
    case 'microscope-camera-magnification':
      return {
        outputKey: 'M',
        latex: String.raw`M = \frac{${f('ft')}}{${f('fo')}} \times ${f('a')} = \mathbf{${f('M')}\times}`,
      };
    case 'microscope-camera-field':
      return {
        outputKey: 'L',
        latex: String.raw`L = \frac{${f('S')}}{${f('M')}} = \mathbf{${f('L')}}\ \text{mm}`,
      };
    case 'microscope-eye-field':
      return {
        outputKey: 'L',
        latex: String.raw`L = \frac{${f('S')}}{${f('M')}} = \mathbf{${f('L')}}\ \text{mm}`,
      };
    case 'microscope-resolution':
      return {
        outputKey: 'r',
        latex: String.raw`r = 0.61\times\frac{${f('lambda')}}{${f('NA')}} = \mathbf{${f('r')}}\ \mu\text{m}`,
      };
    case 'microscope-depth':
      return {
        outputKey: 'D',
        latex: String.raw`D = \frac{${f('n')}\times ${f('lambda')}}{${f('NA')}^2} + \frac{${f('n')}\times ${f('e')}}{${f('M')}\times ${f('NA')}} = \mathbf{${f('D')}}\ \mu\text{m}`,
      };
    case 'telescope-angular':
      return {
        outputKey: 'M',
        latex: String.raw`M = -\frac{${f('fo')}}{${p('fe')}} = \mathbf{${f('M')}\times}`,
      };
    case 'telescope-resolution':
      return {
        outputKey: 'r',
        latex: String.raw`\theta_{\rm arcsec} = 1.22\frac{${f('lambda')}}{10^6 \times ${f('D')}}\cdot\frac{180\times 3600}{\pi} = \mathbf{${f('r')}}''`,
      };
    case 'telescope-pupil-position':
      return isFiniteNum(n('q'))
        ? {
            outputKey: 'q',
            latex: String.raw`q = \frac{${p('fe')}\times ${f('d')}}{${f('d')} - ${p('fe')}} = \mathbf{${f('q')}}\ \text{mm}`,
          }
        : null;
    case 'telescope-pupil-diameter':
      return isFiniteNum(n('Dp'))
        ? {
            outputKey: 'Dp',
            latex: String.raw`D_p = \frac{${f('D')}}{|${f('M')}|} = \mathbf{${f('Dp')}}\ \text{mm}`,
          }
        : null;
    case 'camera-defocus':
      return isFiniteNum(n('v')) && isFiniteNum(n('c'))
        ? {
            outputKey: 'c',
            latex: String.raw`c = ${f('a')}\left|1 - \frac{${f('s')}}{${f('v')}}\right| = \mathbf{${f('c')}}\ \text{mm}`,
          }
        : null;
    case 'camera-field':
      return {
        outputKey: 'W',
        latex: String.raw`W = \frac{${f('S')}\times ${f('u')}}{${f('s')}} = \mathbf{${f('W')}}\ \text{mm}`,
      };
    case 'camera-depth':
      return {
        outputKey: 'un',
        latex: String.raw`u_n = \mathbf{${f('un')}}\ \text{mm},\qquad u_f = \mathbf{${isFiniteNum(n('uf')) ? f('uf') + String.raw`\ \text{mm}` : String.raw`\infty`}}`,
        note: !isFiniteNum(n('uf')) ? '当前已达超焦距条件，远景深延伸至无穷远。' : undefined,
      };
    case 'camera-diffraction':
      return isFiniteNum(n('dA'))
        ? {
            outputKey: 'dA',
            latex: String.raw`d_A = 2.44 \times ${f('lambda')}\times\frac{${f('v')}}{${f('a')}} = \mathbf{${f('dA')}}\ \mu\text{m}`,
          }
        : null;
    case 'camera-sampling':
      return {
        outputKey: 'nu',
        latex: String.raw`\nu_N = \frac{500}{${f('p')}} = \mathbf{${f('nu')}}\ \text{lp/mm},\qquad e = \frac{${f('p')}\times ${f('u')}}{${f('s')}} = \mathbf{${f('e')}}\ \mu\text{m}`,
      };
    case 'pupil-imaging':
      return isFiniteNum(n('Dp'))
        ? {
            outputKey: 'Dp',
            latex: String.raw`D_p = \left|\frac{${f('f')}}{${f('up')} - ${f('f')}}\right|\times ${f('Ds')} = \mathbf{${f('Dp')}}\ \text{mm}`,
          }
        : null;
    case 'aperture-effective':
      return isFiniteNum(n('Dl'))
        ? {
            outputKey: 'Dl',
            latex: String.raw`D_l = \frac{${f('Ds')}}{\left|1 + \frac{${p('z')}}{${f('u')}} - \frac{${p('z')}}{${f('f')}}\right|} = \mathbf{${f('Dl')}}\ \text{mm}`,
          }
        : null;
    case 'lensmaker-thick':
      return isFiniteNum(n('F'))
        ? {
            outputKey: 'F',
            latex: String.raw`\frac{1}{F} = (${f('n')}-1)\left[\frac{2}{${f('R')}} - \frac{(${f('n')}-1)\cdot ${f('t')}}{${f('n')}\cdot ${f('R')}^2}\right] \;\Longrightarrow\; F = \mathbf{${f('F')}}\ \text{mm}`,
          }
        : null;
    case 'back-focal':
      return isFiniteNum(n('bfl'))
        ? {
            outputKey: 'bfl',
            latex: String.raw`\mathrm{BFL} = ${f('F')}\left[1 - \frac{(${f('n')}-1)\cdot ${f('t')}}{${f('n')}\cdot ${f('R')}}\right] = \mathbf{${f('bfl')}}\ \text{mm}`,
          }
        : null;
    case 'cauchy-index':
      return isFiniteNum(n('n'))
        ? {
            outputKey: 'n',
            latex: String.raw`n(${f('wavelength')}\ \text{nm}) = ${f('A')} + \frac{${f('B')}}{(${f('wavelength')}/1000)^2} = \mathbf{${f('n')}}`,
          }
        : null;
    case 'wave-field-sum':
      return {
        outputKey: 'E',
        latex: String.raw`E(z=${f('z')}\ \mu\text{m}) = E_1 + E_2 = \mathbf{${f('E')}}`,
      };
    case 'wave-resultant-amplitude':
      return {
        outputKey: 'A',
        latex: String.raw`A = \sqrt{${f('A1')}^2 + ${f('A2')}^2 + 2(${f('A1')})(${f('A2')})\cos(${f('phi')}^\circ)} = \mathbf{${f('A')}}`,
      };
    case 'wave-average-intensity':
      return {
        outputKey: 'I',
        latex: String.raw`I_{\rm rel} = ${f('A1')}^2 + ${f('A2')}^2 + 2(${f('A1')})(${f('A2')})\cos(${f('phi')}^\circ) = \mathbf{${f('I')}}`,
      };
    case 'young-path-difference':
      return {
        outputKey: 'delta',
        latex: String.raw`\delta = r_2 - r_1 \approx \frac{${f('d')}\times ${p('y')}}{${f('L')}} = \mathbf{${f('delta')}}\ \mu\text{m}`,
      };
    case 'young-fringe-spacing':
      return {
        outputKey: 's',
        latex: String.raw`\Delta y \approx \frac{${f('lambda')}\ \text{nm}\times ${f('L')}\ \text{m}}{${f('d')}\ \text{mm}} = \mathbf{${f('s')}}\ \text{mm}`,
      };
    case 'young-intensity':
      return {
        outputKey: 'J',
        latex: String.raw`\frac{I}{I_{\max}} = \cos^2\!\left(\frac{\pi \times ${p('delta')}\ \mu\text{m}}{${formatLiveNumber(n('lambda') / 1000)}\ \mu\text{m}}\right) = \mathbf{${f('J')}}`,
      };
    case 'michelson-path':
      return {
        outputKey: 'delta',
        latex: String.raw`\Delta L = ${f('D')} + ${p('s')}\ \mu\text{m} \;\Longrightarrow\; \delta(r=${f('r')}\ \text{mm}) = \mathbf{${f('delta')}}\ \mu\text{m}`,
      };
    case 'michelson-intensity':
      return {
        outputKey: 'J',
        latex: String.raw`\frac{I}{I_{\max}} = \cos^2\!\left(\frac{\pi \times ${p('delta')}\ \mu\text{m}}{${formatLiveNumber(n('lambda') / 1000)}\ \mu\text{m}}\right) = \mathbf{${f('J')}}`,
      };
    case 'michelson-displacement':
      return {
        outputKey: 'N',
        latex: String.raw`N = \frac{2 \times ${p('s')}\ \mu\text{m}}{${formatLiveNumber(n('lambda') / 1000)}\ \mu\text{m}} = \mathbf{${f('N')}}`,
      };
    case 'single-slit-intensity':
      return {
        outputKey: 'J',
        latex: String.raw`\frac{I(y=${f('y')}\ \text{mm})}{I_0} = \left(\frac{\sin\beta}{\beta}\right)^2 = \mathbf{${f('J')}}`,
      };
    case 'single-slit-width':
      return {
        outputKey: 'w',
        latex: String.raw`w \approx \frac{2 \times ${f('lambda')}\ \text{nm}\times ${f('L')}\ \text{m}}{${f('a')}\ \text{mm}} = \mathbf{${f('w')}}\ \text{mm}`,
      };
    case 'single-slit-angle':
      return {
        outputKey: 'theta',
        latex: String.raw`\theta = \arctan\!\left(\frac{${f('y')}\ \text{mm}}{${f('L')}\ \text{m}}\right) = \mathbf{${f('theta')}^\circ}`,
      };
    case 'circular-intensity':
      return {
        outputKey: 'J',
        latex: String.raw`\frac{I(r=${f('r')}\ \mu\text{m})}{I_0} = \left[\frac{2J_1(u)}{u}\right]^2 = \mathbf{${f('J')}}`,
      };
    case 'circular-diameter':
      return {
        outputKey: 'dA',
        latex: String.raw`d_{\mathrm A} \approx 2.44 \times \frac{${f('lambda')}\ \text{nm}\times ${f('f')}\ \text{mm}}{${f('D')}\ \text{mm}} = \mathbf{${f('dA')}}\ \mu\text{m}`,
      };
    case 'circular-angle':
      return {
        outputKey: 'theta',
        latex: String.raw`\theta = \arctan\!\left(\frac{${f('r')}\ \mu\text{m}}{${f('f')}\ \text{mm}}\right) = \mathbf{${f('theta')}^\circ}`,
      };
    case 'fourier-position':
      return {
        outputKey: 'x1',
        latex: String.raw`x_1 = \frac{${f('lambda')}\ \text{nm}\times ${f('f')}\ \text{mm}}{${f('d')}\ \text{mm}} = \mathbf{${f('x1')}}\ \mu\text{m}`,
      };
    case 'fourier-width':
      return {
        outputKey: 'wF',
        latex: String.raw`w_F = \frac{${f('lambda')}\ \text{nm}\times ${f('f')}\ \text{mm}}{\pi \times ${f('w')}\ \text{mm}} = \mathbf{${f('wF')}}\ \mu\text{m}`,
      };
    case 'fourier-intensity':
      return {
        outputKey: 'J',
        latex: String.raw`\frac{I(x_F=${f('xF')}\ \mu\text{m})}{I_0} = \mathbf{${f('J')}}`,
      };
    case 'four-f-length':
      return {
        outputKey: 'L',
        latex: String.raw`L = 4 \times ${f('f')} = \mathbf{${f('L')}}\ \text{mm},\qquad d_{12} = 2f = ${formatLiveNumber(n('f') * 2)}\ \text{mm}`,
      };
    case 'four-f-bandwidth':
      return {
        outputKey: 'nu',
        latex: String.raw`\nu_c = \frac{${f('a')}\ \mu\text{m}}{2 \times ${f('lambda')}\ \text{nm}\times ${f('f')}\ \text{mm}} = \mathbf{${f('nu')}}\ \text{mm}^{-1}`,
      };
    case 'four-f-output':
      return {
        outputKey: 'J',
        latex: String.raw`I_{\rm out}(x'=${f('x')}\ \text{mm}) = \mathbf{${f('J')}}`,
      };
    case 'point-source-illuminance':
      return {
        outputKey: 'E',
        latex: String.raw`E = \frac{${f('I')}\ \text{cd}}{(${f('r')}\ \text{m})^2} = \mathbf{${f('E')}}\ \text{lx}`,
      };
    case 'directional-illuminance':
      return {
        outputKey: 'E',
        latex: String.raw`E(\alpha=${f('alpha')}^\circ,\ \gamma=${f('gamma')}^\circ,\ r=${f('r')}\ \text{m}) = \mathbf{${f('E')}}\ \text{lx}`,
      };
    case 'fiber-na':
      return isFiniteNum(n('NA'))
        ? {
            outputKey: 'NA',
            latex: String.raw`\mathrm{NA} = \sqrt{${f('n1')}^2 - ${f('n2')}^2} = \mathbf{${f('NA')}}`,
          }
        : {
            outputKey: 'NA',
            latex: String.raw`n_1 = ${f('n1')} \le n_2 = ${f('n2')} \;\Longrightarrow\; \text{无法全反射导光}`,
            note: '纤芯折射率必须大于包层折射率（n₁ > n₂）。',
          };
    case 'fiber-v':
      return isFiniteNum(n('V'))
        ? {
            outputKey: 'V',
            latex: String.raw`V = \frac{2\pi \times ${f('a')}\ \mu\text{m}}{${formatLiveNumber(n('lambda') / 1000)}\ \mu\text{m}} \times ${f('NA')} = \mathbf{${f('V')}}`,
            note: n('V') < 2.405 ? 'V < 2.405：当前处于单模工作区。' : 'V ≥ 2.405：当前支持多模传输。',
          }
        : null;
    case 'fiber-cutoff':
      return isFiniteNum(n('lambdaC'))
        ? {
            outputKey: 'lambdaC',
            latex: String.raw`\lambda_c \approx \frac{2\pi \times ${f('a')}\ \mu\text{m}\times ${f('NA')}}{2.405} = \mathbf{${f('lambdaC')}}\ \text{nm}`,
          }
        : null;
    case 'fiber-coupling-efficiency':
      return {
        outputKey: 'eta',
        latex: String.raw`\eta(w=${f('w')},\ w_f=${f('wf')},\ d=${f('d')},\ \theta=${f('theta')}^\circ) = \mathbf{${f('eta')}\%}`,
      };
    case 'fiber-coupled-power':
      return {
        outputKey: 'Pout',
        latex: String.raw`P_{\mathrm{out}} = ${f('eta')}\% \times ${f('Pin')}\ \text{mW} = \mathbf{${f('Pout')}}\ \text{mW}`,
      };
    case 'malus-power':
      return {
        outputKey: 'Pout',
        latex: String.raw`P_{\mathrm{out}} = ${f('Pin')} \times \cos^2(${f('theta')}^\circ) = \mathbf{${f('Pout')}}\ \text{mW}`,
      };
    case 'waveplate-s3':
      return {
        outputKey: 'S3',
        latex: String.raw`S_3 = -\sin\!\left[2(${f('alpha')}^\circ - ${f('beta')}^\circ)\right]\sin(${f('delta')}^\circ) = \mathbf{${f('S3')}}`,
      };
    case 'brewster-angle':
      return {
        outputKey: 'thetaB',
        latex: String.raw`\theta_{\mathrm B} = \arctan\!\left(\frac{${f('n2')}}{${f('n1')}}\right) = \mathbf{${f('thetaB')}^\circ}`,
      };
    case 'crystal-separation':
      return {
        outputKey: 'd',
        latex: String.raw`d(L=${f('L')}\ \text{mm},\ \gamma=${f('gamma')}^\circ) = \mathbf{${f('d')}}\ \text{mm}`,
      };
    case 'film-path':
      return {
        outputKey: 'delta',
        latex: String.raw`\delta = 2 \times ${f('n')} \times ${f('t')}\ \text{nm} \times \cos(${f('theta')}^\circ) = \mathbf{${f('delta')}}\ \text{nm}`,
      };
    case 'film-reflection':
      return {
        outputKey: 'reflectance',
        latex: String.raw`\mathcal R(t=${f('t')}\ \text{nm},\ \lambda=${f('lambda')}\ \text{nm}) = \mathbf{${f('reflectance')}\%}`,
      };
    case 'newton-thickness':
      return {
        outputKey: 't',
        latex: String.raw`t(r=${f('r')}\ \text{mm}) \approx ${f('t0')} + \frac{${f('r')}^2}{2\times ${f('R')}} = \mathbf{${f('t')}}\ \text{nm}`,
      };
    case 'newton-dark-radius':
      return isFiniteNum(n('r1'))
        ? {
            outputKey: 'r1',
            latex: String.raw`r_1 \approx \sqrt{${f('R')}\left(\frac{${f('lambda')}}{${f('n')}} - 2\times ${f('t0')}\right)} = \mathbf{${f('r1')}}\ \text{mm}`,
          }
        : {
            outputKey: 'r1',
            latex: String.raw`2nt_0 \ge \lambda \;\Longrightarrow\; \text{当前中心间隙已越过第一暗环条件}`,
          };
    default: {
      // Fallback: show compact substituted readout of fields
      const parts = formula.fields
        .filter(field => isFiniteNum(values[field.key]))
        .map(field => `${field.symbol ?? field.key} = ${formatLiveNumber(values[field.key])}${unitTex(field.unit)}`);
      if (!parts.length) return null;
      return { latex: parts.join(String.raw`,\quad `) };
    }
  }
}

/** Map a scene parameter or result key to the formula ID that best explains how it is computed. */
export function quantityToFormulaId(
  sceneId: string,
  quantityKey: string,
  availableIds: string[],
): string | null {
  if (!availableIds.length) return null;
  const pick = (...candidates: string[]) => candidates.find(id => availableIds.includes(id)) ?? null;

  switch (sceneId) {
    case 'reflection-refraction-0':
    case 'reflection-refraction-1':
      if (['reflectedAngle', 'r'].includes(quantityKey)) return pick('reflection-law');
      if (['criticalAngle', 'c'].includes(quantityKey)) return pick('critical-angle', 'snell-law');
      if (['R', 'T'].includes(quantityKey)) return pick('fresnel-power');
      if (['transmittedAngle', 't', 'n1', 'n2', 'angle', 'i'].includes(quantityKey)) return pick('snell-law', 'reflection-law');
      return pick(availableIds[0]);
    case 'reflection-refraction-2':
      return pick('prism-deviation', 'snell-law');
    case 'paraxial-0':
      if (['m', 'h', 'imageHeight'].includes(quantityKey)) return pick('magnification', 'thin-lens');
      return pick('thin-lens', 'magnification');
    case 'paraxial-1':
      if (['R', 'f'].includes(quantityKey)) return pick('mirror-focal', 'thin-lens');
      if (['m', 'h', 'imageHeight'].includes(quantityKey)) return pick('magnification', 'thin-lens');
      return pick('thin-lens', 'mirror-focal');
    case 'paraxial-2':
      if (['equivalentFocal', 'F', 'f1', 'f2', 'd'].includes(quantityKey)) return pick('system-focal', 'matrix-imaging');
      if (['matrixB', 'matrixD', 'v', 'm', 'u', 'v1'].includes(quantityKey)) return pick('matrix-imaging', 'system-focal');
      return pick(availableIds[0]);
    case 'aberrations-0':
      if (['pupilDiameter', 'pupilPosition', 'entrancePosition', 'entranceDiameter', 'exitPosition', 'exitDiameter', 'Dp', 'up'].includes(quantityKey)) return pick('pupil-imaging', 'aperture-effective');
      if (['acceptedLight', 'acceptedWidth', 'throughput', 'apertureStop', 'Dl', 'z', 'u', 'stopD', 'Ds'].includes(quantityKey)) return pick('aperture-effective', 'pupil-imaging');
      return pick(availableIds[0]);
    case 'aberrations-1':
      if (['index', 'n', 'A', 'B', 'wavelength', 'chromaticShift'].includes(quantityKey)) return pick('cauchy-index', 'lensmaker-thick');
      if (['backFocal', 'bfl', 'backFocal450', 'backFocal550', 'backFocal650', 'marginalFocus', 'longitudinalSA', 'rmsRadius'].includes(quantityKey)) return pick('back-focal', 'lensmaker-thick');
      return pick('lensmaker-thick', 'back-focal');
    case 'instruments-0':
      if (['cameraM', 'objectiveM', 'displayM', 'focusOffset'].includes(quantityKey)) return pick('microscope-camera-magnification', 'microscope-angular');
      if (['fieldWidth', 'fieldHeight', 'fieldDiagonal'].includes(quantityKey)) return pick('microscope-camera-field', 'microscope-eye-field');
      if (['fieldDiameter'].includes(quantityKey)) return pick('microscope-eye-field', 'microscope-camera-field');
      if (['resolution', 'separation'].includes(quantityKey)) return pick('microscope-resolution');
      if (['depth', 'halfDepth', 'defocus', 'diffractionDepth', 'geometricDepth'].includes(quantityKey)) return pick('microscope-depth');
      if (['angularM', 'm', 'v', 'v1', 'equivalentFocal', 'matrixB', 'matrixD'].includes(quantityKey)) return pick('microscope-angular', 'microscope-camera-magnification');
      return pick(availableIds[0]);
    case 'instruments-1':
      if (['resolution', 'starSeparation'].includes(quantityKey)) return pick('telescope-resolution');
      if (['pupilPosition'].includes(quantityKey)) return pick('telescope-pupil-position', 'telescope-pupil-diameter');
      if (['pupilDiameter', 'acceptedLight', 'visibleField'].includes(quantityKey)) return pick('telescope-pupil-diameter', 'telescope-pupil-position');
      if (['angularM', 'centralAngle', 'afocalLength', 'angularSpread', 'skyAngle'].includes(quantityKey)) return pick('telescope-angular');
      return pick(availableIds[0]);
    case 'instruments-2':
      if (['fieldWidth', 'fieldHeight'].includes(quantityKey)) return pick('camera-field');
      if (['focusDistance', 'nearDepth', 'farDepth', 'depth'].includes(quantityKey)) return pick('camera-depth');
      if (['airyDiameter', 'diffractionCutoff'].includes(quantityKey)) return pick('camera-diffraction', 'camera-sampling');
      if (['nyquist'].includes(quantityKey)) return pick('camera-sampling', 'camera-diffraction');
      if (['blurDiameter', 'v', 'sensor', 'fNumber', 'm'].includes(quantityKey)) return pick('camera-defocus');
      return pick(availableIds[0]);
    case 'wave-fields-1':
      if (['amplitude', 'A'].includes(quantityKey)) return pick('wave-resultant-amplitude');
      if (['intensity', 'I'].includes(quantityKey)) return pick('wave-average-intensity');
      return pick('wave-field-sum', 'wave-resultant-amplitude');
    case 'interference-0':
      if (['spacing', 's'].includes(quantityKey)) return pick('young-fringe-spacing');
      if (['intensity', 'J'].includes(quantityKey)) return pick('young-intensity');
      if (['delta', 'r1', 'r2', 'observationMm', 'y', 'slitDistanceMm', 'd', 'screenDistanceM', 'L'].includes(quantityKey)) return pick('young-path-difference', 'young-fringe-spacing');
      return pick(availableIds[0]);
    case 'interference-1':
      if (['reflectance', 'R'].includes(quantityKey)) return pick('film-reflection');
      if (['thickness', 't'].includes(quantityKey)) return pick('newton-thickness', 'film-path');
      if (['r1', 'darkRadius'].includes(quantityKey)) return pick('newton-dark-radius', 'newton-thickness');
      return pick('film-path', 'film-reflection');
    case 'interference-2':
      if (['intensity', 'J'].includes(quantityKey)) return pick('michelson-intensity');
      if (['fringes', 'N', 'displacement'].includes(quantityKey)) return pick('michelson-displacement');
      return pick('michelson-path', 'michelson-intensity');
    case 'diffraction-0':
      if (['width', 'w'].includes(quantityKey)) return pick('single-slit-width');
      if (['angle', 'theta'].includes(quantityKey)) return pick('single-slit-angle');
      return pick('single-slit-intensity', 'single-slit-width');
    case 'diffraction-1':
      if (['diameter', 'dA', 'airy'].includes(quantityKey)) return pick('circular-diameter');
      if (['angle', 'theta'].includes(quantityKey)) return pick('circular-angle');
      return pick('circular-intensity', 'circular-diameter');
    case 'spatial-spectrum-0':
      if (['width', 'wF'].includes(quantityKey)) return pick('fourier-width');
      if (['intensity', 'J'].includes(quantityKey)) return pick('fourier-intensity');
      return pick('fourier-position', 'fourier-width');
    case 'spatial-spectrum-1':
      if (['bandwidth', 'nu'].includes(quantityKey)) return pick('four-f-bandwidth');
      if (['output', 'intensity', 'J'].includes(quantityKey)) return pick('four-f-output');
      return pick('four-f-length', 'four-f-bandwidth');
    case 'polarization-0':
      return pick('malus-power');
    case 'polarization-1':
      return pick('waveplate-s3');
    case 'polarization-2':
      if (['separation', 'd', 'walkoff'].includes(quantityKey)) return pick('crystal-separation', 'brewster-angle');
      return pick('brewster-angle', 'crystal-separation');
    case 'fiber-modes-0':
      if (['V', 'modes', 'vNumber'].includes(quantityKey)) return pick('fiber-v');
      if (['cutoff', 'lambdaC'].includes(quantityKey)) return pick('fiber-cutoff');
      return pick('fiber-na', 'fiber-v');
    case 'fiber-modes-1':
      if (['power', 'Pout'].includes(quantityKey)) return pick('fiber-coupled-power');
      return pick('fiber-coupling-efficiency', 'fiber-coupled-power');
    case 'radiometric-quantities-0':
      return pick('point-source-illuminance');
    case 'photometric-quantities-0':
      return pick('directional-illuminance');
    default: {
      // Generic fallback: match formula containing that field key
      return pick(availableIds[0]);
    }
  }
}

/** Map a formula field key to the corresponding 2D diagram toggle key in OpticsScene. */
export function formulaFieldToSceneQuantity(model: string, fieldKey: string): string | null {
  if (model === 'lens') {
    const map: Record<string, string> = { u: 'u', v: 'v', f: 'f', m: 'm' };
    return map[fieldKey] ?? null;
  }
  if (model === 'mirror') {
    const map: Record<string, string> = { u: 'u', v: 'v', f: 'f', R: 'R', m: 'm' };
    return map[fieldKey] ?? null;
  }
  if (model === 'double-lens') {
    const map: Record<string, string> = { f1: 'f1', f2: 'f2', d: 'd', u: 'u', v: 'v', F: 'equivalentFocal', m: 'm' };
    return map[fieldKey] ?? null;
  }
  if (model === 'interface') {
    const map: Record<string, string> = { i: 'angle', r: 'reflectedAngle', t: 'transmittedAngle', c: 'criticalAngle', n1: 'n1', n2: 'n2' };
    return map[fieldKey] ?? null;
  }
  if (model === 'prism') {
    const map: Record<string, string> = { A: 'apex', delta: 'deviation', n: 'n', n0: 'outside' };
    return map[fieldKey] ?? null;
  }
  if (model === 'aperture') {
    const map: Record<string, string> = { f: 'f', u: 'u', z: 'z', Ds: 'stopD', Dp: 'pupilDiameter', Dl: 'lensD' };
    return map[fieldKey] ?? null;
  }
  if (model === 'aberration') {
    const map: Record<string, string> = { F: 'effectiveFocal', bfl: 'backFocal', R: 'R', t: 'thickness' };
    return map[fieldKey] ?? null;
  }
  return null;
}
