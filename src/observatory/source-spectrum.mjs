const log10 = Math.log(10);
const logRatio = (low, high) => Math.log1p((high - low) / low);
const nodes = [0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363];
const weights = [0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];

function logPowerIntegral(low, high, index) {
  const span = logRatio(low, high);
  const exponent = 1 - index;
  const integral = exponent === 0 ? span : Math.expm1(exponent * span) / exponent;
  return exponent * Math.log(low) + Math.log(integral);
}

function logCutoffIntegral(low, high, index, cutoff) {
  // For a nonnegative index, truncating 50 e-foldings above the lower bound
  // removes at most exp(-50) of the integral. Recenter the exponent to keep a
  // finite normalization even when low / cutoff is large.
  const span = logRatio(low, Math.min(high, low + 50 * cutoff));
  const integrand = (x) => Math.exp((1 - index) * x - (low / cutoff) * Math.expm1(x));
  const panels = 32;
  const halfWidth = span / (2 * panels);
  let sum = 0;
  for (let panel = 0; panel < panels; panel++) {
    const center = (2 * panel + 1) * halfWidth;
    for (let i = 0; i < nodes.length; i++) {
      const offset = nodes[i] * halfWidth;
      sum += weights[i] * (integrand(center - offset) + integrand(center + offset));
    }
  }
  return (1 - index) * Math.log(low) - low / cutoff + Math.log(sum * halfWidth);
}

export const spectrumThresholds = [8, 50];

export function sourceSpectrum({ min, max, index, cutoff }) {
  if (![min, max, index, cutoff].every(Number.isFinite) || min <= 0 || max <= min || index < 0 || cutoff <= 0)
    return null;

  const powerNorm = logPowerIntegral(min, max, index);
  const cutoffNorm = logCutoffIntegral(min, max, index, cutoff);
  const logDensities = (energy) => {
    const base = -index * Math.log(energy);
    return [(base - powerNorm) / log10, (base - energy / cutoff - cutoffNorm) / log10];
  };
  const above = (threshold) => {
    if (threshold <= min) return [1, 1];
    if (threshold >= max) return [0, 0];
    return [
      Math.min(1, Math.exp(logPowerIntegral(threshold, max, index) - powerNorm)),
      Math.min(1, Math.exp(logCutoffIntegral(threshold, max, index, cutoff) - cutoffNorm)),
    ];
  };

  const span = logRatio(min, max);
  const points = Array.from({ length: 121 }, (_, i) => {
    const fraction = i / 120;
    const energy = i === 120 ? max : min * Math.exp(fraction * span);
    return [energy, ...logDensities(energy)];
  });

  return { points, fractions: spectrumThresholds.map(above) };
}
