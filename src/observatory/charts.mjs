import { t, num, esc } from './controls.mjs';
export function bars(title, labels, values, second = null) {
  const width = 580,
    h = 210,
    dx = 500 / labels.length,
    m = Math.max(...values, ...(second || []), 1e-12);
  return `<article class="card"><h2>${t(title)}</h2><svg class="chart" role="img" aria-label="${esc(t(title))}" viewBox="0 0 ${width} ${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#091322" rx="8"/><g fill="#ccdeef" font-size="14" font-family="system-ui"><text x="8" y="24">${num(m, 3)}</text><text x="14" y="167">0</text><path d="M56 16V165H565" stroke="#69849e" fill="none"/>${labels
    .map((v, i) => {
      const x = 58 + (i + 0.5) * dx;
      return (
        `<text x="${x}" y="190" text-anchor="middle">${esc(v)}</text>` +
        [values, second]
          .filter(Boolean)
          .map((arr, j) => {
            const y = arr[i] === null ? 0 : (142 * arr[i]) / m;
            return `<rect x="${x + dx * (j ? 0.01 : -0.36)}" y="${165 - y}" width="${dx * (second ? 0.34 : 0.72)}" height="${y}" fill="${j ? '#ffbf74' : '#5ee3d1'}"><title>${esc(v)} · ${num(arr[i], 5)}</title></rect>`;
          })
          .join('')
      );
    })
    .join('')}</g></svg></article>`;
}
