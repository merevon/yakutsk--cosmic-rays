import { simulateAtObservatory } from '../particle/model.mjs';
import { randomGenerator } from '../random.mjs';
import { arrays, accepts, localAt, celestial } from './geometry.mjs';
import { gaussian } from './ensemble.mjs';
import { fitFront } from './reconstruction.mjs';

// WLS and min χ² describe the same plane estimator for fixed variances.
export const estimators = ['ls', 'wls', 'sphere', 'grid'];
const streams = { yakutsk: 0, auger: 0x5ca197ea, ta: 0xba871f25 };

// One celestial arrival, independent hypothetical showers. The selected site
// anchors local coordinates but must never restrict the search for receivers.
export function observe(config, space, arrival) {
  return arrays(config.sample).map((site) => {
    const dir = arrival && localAt(site, config.utc, arrival.ra, arrival.dec);
    const seed = (config.seed ^ streams[site.id]) >>> 0;
    const base = { site, dir, space, seed, accessible: false, hits: 0 };
    if (!dir || !accepts(site, dir.theta)) return base;
    const event = simulateAtObservatory(
      { config: { ...config, seed, az: dir.az ?? 0 }, space },
      site,
      dir.theta
    );
    const { stations } = event.detector;
    const rng = randomGenerator(seed ^ 0x1362c0fa);
    // Keep the curved shower delays and count threshold from the animation.
    // Draw the clock error only once per station, shared across every estimator.
    const times = stations
      .filter((p) => p.triggered)
      .map((p) => {
        const sigma = config.noise / Math.sqrt(p.total);
        const time = p.delay * 1000 + sigma * gaussian(rng);
        return { id: p.id, x: p.x * 1000, y: p.y * 1000, on: true, sigma, time };
      });
    return { ...base, ...event, accessible: true, hits: times.length, times };
  });
}

export function reconstruct(network, config, choice) {
  const methods = choice === 'all' ? estimators : [choice];
  return network.map((e) => {
    if (!e.accessible || e.hits < config.minimum) return { ...e, fits: [] };
    const { core } = e.detector;
    const params = {
      minimum: config.minimum,
      noise: config.noise,
      height: config.height,
      coreX: core.x * 1000,
      coreY: core.y * 1000,
      angle: e.dir.theta,
      az: e.dir.az ?? 0,
    };
    const fits = methods.map((method) => {
      const fit = fitFront(e.times, params, method);
      const sky = fit && celestial(e.site, config.utc, fit.theta, fit.az);
      return { method, fit, sky };
    });
    return { ...e, fits };
  });
}

export function receiver(network, preferred, minimum) {
  const solved = network.filter((e) => e.fits?.some((f) => f.fit));
  const usable = network.filter((e) => e.accessible && e.hits >= minimum);
  const visible = network.filter((e) => e.accessible);
  const pool = [solved, usable, visible, network].find((a) => a.length);
  return pool.find((e) => e.site.id === preferred) ?? pool.reduce((a, b) => (a.hits >= b.hits ? a : b));
}
