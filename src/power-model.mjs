/** Read the table produced by scripts/generate_data.py. */
export function validateData(data) {
  function checkAxis(values, label) {
    if (!Array.isArray(values) || values.length < 2) throw new Error('Пустая ось: ' + label);
    values.forEach((value, i) => {
      if (!Number.isInteger(value) || (i > 0 && value <= values[i - 1])) {
        throw new Error('Неверные значения оси: ' + label);
      }
    });
  }

  checkAxis(data.sizes, 'число событий');
  checkAxis(data.amplitudes, 'амплитуда');
  if (data.sizes[0] <= 0 || data.amplitudes[0] < 0 || data.amplitudes.at(-1) > 100) {
    throw new Error('Значения осей выходят за допустимые пределы.');
  }
  if (!Number.isInteger(data.trials) || data.trials < 1 || !Number.isInteger(data.seed)) {
    throw new Error('Не указаны параметры моделирования.');
  }
  for (const table of [data.power, data.standard_error]) {
    if (!Array.isArray(table) || table.length !== data.sizes.length) {
      throw new Error('Размер таблицы не соответствует числу строк.');
    }
    for (const row of table) {
      if (!Array.isArray(row) || row.length !== data.amplitudes.length
        || row.some(value => !Number.isFinite(value) || value < 0 || value > 1)) {
        throw new Error('В таблице есть недопустимые значения.');
      }
    }
  }
  return data;
}

export function nearestIndex(values, target) {
  let nearest = 0;
  for (let i = 1; i < values.length; i++) {
    if (Math.abs(values[i] - target) < Math.abs(values[nearest] - target)) nearest = i;
  }
  return nearest;
}

export function selectCell(data, row, column) {
  return {
    size: data.sizes[row],
    amplitude: data.amplitudes[column],
    power: data.power[row][column],
    error: data.standard_error[row][column],
  };
}

/** First crossing of the target level, linearly interpolated in amplitude. */
export function amplitudeAtPower(amplitudes, probabilities, target = 0.8) {
  const high = probabilities.findIndex(probability => probability >= target);
  if (high < 0) return null;
  if (high === 0) return amplitudes[0];
  const low = high - 1;
  const fraction = (target - probabilities[low]) / (probabilities[high] - probabilities[low]);
  return amplitudes[low] + fraction * (amplitudes[high] - amplitudes[low]);
}

export function csvResults(data) {
  const rows = ['n_events,amplitude_percent,detection_probability,mc_standard_error'];
  data.sizes.forEach((size, row) => {
    data.amplitudes.forEach((amplitude, column) => {
      rows.push([size, amplitude, data.power[row][column], data.standard_error[row][column]].join(','));
    });
  });
  return rows.join('\n') + '\n';
}
