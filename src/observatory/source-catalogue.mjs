export const augerPaper = 'https://arxiv.org/abs/2206.13492';
export const atnfPaper = 'https://arxiv.org/abs/astro-ph/0412641';
export const atnfCatalogue = 'https://www.atnf.csiro.au/research/pulsar/psrcat/';
export const hillasPaper = 'https://doi.org/10.1146/annurev.aa.22.090184.002233';

const starburst = 'Starburst galaxy|Галактика со вспышкой звездообразования';
const radio = 'Radio galaxy · active nucleus|Радиогалактика · активное ядро';
const pulsar = 'Pulsar|Пульсар';
const superwind =
  'Shocks in the galactic wind are a candidate acceleration site.|Ударные волны галактического ветра рассматриваются как возможная область ускорения.';
const jet =
  'Shocks or shear in an active galactic jet are candidate acceleration sites.|Ударные волны или сдвиг потока в активной струе рассматриваются как возможные области ускорения.';
const pulsarWind =
  'Acceleration by a rotating magnetosphere or pulsar wind is a hypothesis for charged nuclei.|Ускорение ядер во вращающейся магнитосфере или ветре пульсара рассматривается как гипотеза.';

// Galaxy positions and luminosity distances retain the precision of the published tables.
// Pulsar positions are rounded ATNF RAJ/DECJ and distances are the adopted DIST_A.
export const sources = {
  m82: {
    name: 'M82',
    type: starburst,
    ra: 148.97,
    dec: 69.68,
    distanceKpc: 3610,
    observed:
      'Identified counterpart in the Auger starburst sample. Flux density at 1.4 GHz: 7.29 Jy.|Объект выборки галактик со вспышкой звездообразования Оже. Плотность потока на 1,4 ГГц: 7,29 Ян.',
    hypothesis: superwind,
    reference: augerPaper,
    catalogue: 'Auger 2022 · Table 5|Оже, 2022 · таблица 5',
    ned: 'M82',
  },
  cena: {
    name: 'Centaurus A',
    type: radio,
    ra: 201.37,
    dec: -43.02,
    distanceKpc: 3680,
    observed:
      'Gamma-ray radio galaxy in the 3FHL sample used by Auger.|Радиогалактика с гамма-излучением в выборке 3FHL, использованной Оже.',
    hypothesis: jet,
    reference: augerPaper,
    catalogue: 'Auger 2022 · Table 7|Оже, 2022 · таблица 7',
    ned: 'NGC5128',
  },
  m87: {
    name: 'M87',
    type: radio,
    ra: 187.71,
    dec: 12.39,
    distanceKpc: 16700,
    observed:
      'Radio galaxy in Virgo, included in the 3FHL gamma-ray sample used by Auger.|Радиогалактика в Деве, входящая в выборку гамма-источников 3FHL в анализе Оже.',
    hypothesis: jet,
    reference: augerPaper,
    catalogue: 'Auger 2022 · Table 7|Оже, 2022 · таблица 7',
    ned: 'M87',
  },
  ngc253: {
    name: 'NGC 253',
    type: starburst,
    ra: 11.89,
    dec: -25.29,
    distanceKpc: 3700,
    observed:
      'Identified counterpart in the Auger starburst sample. Flux density at 1.4 GHz: 6.00 Jy.|Объект выборки галактик со вспышкой звездообразования Оже. Плотность потока на 1,4 ГГц: 6,00 Ян.',
    hypothesis: superwind,
    reference: augerPaper,
    catalogue: 'Auger 2022 · Table 5|Оже, 2022 · таблица 5',
    ned: 'NGC253',
  },
  crab: {
    name: 'Crab · J0534+2200',
    type: pulsar,
    ra: 83.6331,
    dec: 22.0145,
    distanceKpc: 2,
    observed:
      'Pulsar associated with the Crab Nebula. Rotation period ≈ 33.4 ms.|Пульсар в Крабовидной туманности. Период вращения ≈ 33,4 мс.',
    hypothesis: pulsarWind,
    reference: atnfCatalogue,
    catalogue: 'ATNF 2.9.0',
  },
  vela: {
    name: 'Vela · J0835−4510',
    type: pulsar,
    ra: 128.8359,
    dec: -45.1764,
    distanceKpc: 0.28,
    observed:
      'Radio and gamma-ray pulsar associated with the Vela supernova remnant. Period ≈ 89.3 ms.|Радио- и гамма-пульсар, связанный с остатком сверхновой Vela. Период ≈ 89,3 мс.',
    hypothesis: pulsarWind,
    reference: atnfCatalogue,
    catalogue: 'ATNF 2.9.0',
  },
  geminga: {
    name: 'Geminga · J0633+1746',
    type: pulsar,
    ra: 98.4756,
    dec: 17.7703,
    distanceKpc: 0.19,
    observed:
      'High-energy pulsar detected by Fermi-LAT. Rotation period ≈ 237 ms.|Пульсар высоких энергий, зарегистрированный Fermi-LAT. Период вращения ≈ 237 мс.',
    hypothesis: pulsarWind,
    reference: atnfCatalogue,
    catalogue: 'ATNF 2.9.0',
  },
};
