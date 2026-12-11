import {calibrateRayleigh} from './rayleigh.mjs';

self.addEventListener('message', event => {
  try {
    self.postMessage({result: calibrateRayleigh(event.data)});
  } catch (error) {
    self.postMessage({error: error.message});
  }
});
