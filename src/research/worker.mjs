import {calibrateCatalogue, catalogueStudy} from './statistics.mjs';
import {simulateHarmonic, simulateSystematics} from './simulations.mjs';

self.addEventListener('message', ({data}) => {
  const progress = fraction => self.postMessage({fraction});
  try {
    let result;
    if (data.kind === 'catalogue') {
      const {study, indices} = catalogueStudy(data.events, data.settings);
      self.postMessage({study});
      result = calibrateCatalogue(study, indices, data.settings.trials, data.settings.seed, progress);
    } else if (data.kind === 'monte-carlo') {
      result = simulateHarmonic(data.settings, progress);
    } else if (data.kind === 'systematics') {
      result = simulateSystematics(data.settings, progress);
    } else {
      throw new Error('invalid-job');
    }
    self.postMessage({result});
  } catch (error) {
    self.postMessage({error: error.message});
  }
});
