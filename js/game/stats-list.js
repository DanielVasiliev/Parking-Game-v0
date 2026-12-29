// The numbers of a drive as they stand on the result card. What they mean: drive-stats.js.

const MOST_ITEMS = 4; // of the city's bill, the dearest ones

const distanceText = (metres) =>
  metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(2)} km`;

function billText(items) {
  const shown = items.slice(0, MOST_ITEMS).map(({ text }) => text);
  return items.length > MOST_ITEMS ? `${shown.join(', ')} and more` : shown.join(', ');
}

function statsHtml({ carDamage, city, distance, fps, scared, struck, topSpeed }) {
  const entry = (id, name, value) =>
    `<div data-stat="${id}"><dt>${name}</dt><dd>${value}</dd></div>`;
  return `
    <dl class="stats">
      ${entry('distance', 'Distance', distanceText(distance))}
      ${entry('scared', 'Pedestrians scared', scared)}
      ${entry('topSpeed', 'Top speed', `${Math.round(topSpeed)} km/h`)}
      ${entry('struck', 'Pedestrians hit', struck)}
      ${entry('fps', 'Average FPS', fps ?? '–')}
      ${entry('carDamage', 'Car damage', `${carDamage}%`)}
      ${entry('city', 'City damage', `${city.total.toLocaleString('en-US')} lire`)}
    </dl>
    ${city.items.length ? `<p class="note bill">${billText(city.items)}</p>` : ''}`;
}

export { statsHtml };
