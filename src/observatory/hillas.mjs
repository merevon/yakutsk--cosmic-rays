const c = 299792458;
const kpcInMetres = 3.0856775814913673e19;
// B in μG (10⁻¹⁰ T), R in kpc. Converting joules to EeV cancels the elementary charge.
export const eeVPerMicrogaussKpc = (c * 1e-10 * kpcInMetres) / 1e18;

export function hillas({ field, radius, charge, beta, energy }) {
  const confinement = eeVPerMicrogaussKpc * field * radius * charge;
  const estimate = beta * confinement;
  const gyroradius = energy / (eeVPerMicrogaussKpc * field * charge);
  return {
    confinement,
    estimate,
    gyroradius,
    confined: energy <= confinement,
    withinEstimate: energy <= estimate,
  };
}

// Intersection of log10(B/μG) = intercept − log10(R/kpc) with the plot.
export function diagonal(intercept, xmin, xmax, ymin, ymax) {
  const start = Math.max(xmin, intercept - ymax);
  const end = Math.min(xmax, intercept - ymin);
  return start <= end
    ? [
        [start, intercept - start],
        [end, intercept - end],
      ]
    : [];
}
