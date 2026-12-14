import { simulatePopulation } from './ensemble.mjs';
self.onmessage = ({ data }) => {
  try {
    self.postMessage(simulatePopulation(data));
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
