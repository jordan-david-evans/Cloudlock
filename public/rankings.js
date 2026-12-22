// Progressive enhancement: the server sends a complete table in its default order.
const table = document.getElementById('ranking');
const body = table.tBodies[0];
const rows = [...body.rows];
const headings = [...table.tHead.rows[0].cells];
const primary = headings.find((heading) => heading.hasAttribute('aria-sort'));
const initial = primary?.getAttribute('aria-sort');
const orderButtons = [...document.querySelectorAll('[data-order]')];
const filter = document.getElementById('sheet-filter');
const count = document.getElementById('sheet-count');

function cellValue(row, index, numeric) {
  const cell = row.cells[index];
  if (!numeric) return cell.textContent.trim();
  return cell.dataset.value === undefined ? null : Number(cell.dataset.value);
}

function sortBy(heading, direction) {
  const index = headings.indexOf(heading);
  const numeric = heading.dataset.type === 'number';
  const sign = direction === 'ascending' ? 1 : -1;
  rows.sort((a, b) => {
    const left = cellValue(a, index, numeric);
    const right = cellValue(b, index, numeric);
    // Rows without a value stay at the bottom in both directions.
    if (left === null || right === null) return (left === null) - (right === null);
    return sign * (numeric ? left - right : left.localeCompare(right));
  });
  body.append(...rows);
  for (const other of headings) other.removeAttribute('aria-sort');
  heading.setAttribute('aria-sort', direction);
  for (const button of orderButtons) {
    button.setAttribute('aria-pressed', String(heading === primary && (button.dataset.order === 'default') === (direction === initial)));
  }
}

for (const heading of headings.filter((entry) => entry.dataset.type)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.append(...heading.childNodes);
  heading.append(button);
  button.addEventListener('click', () => {
    const current = heading.getAttribute('aria-sort');
    const first = heading.dataset.type === 'number' ? 'descending' : 'ascending';
    sortBy(heading, current ? (current === 'ascending' ? 'descending' : 'ascending') : first);
  });
}

for (const button of orderButtons) {
  button.addEventListener('click', () => {
    const reversed = initial === 'ascending' ? 'descending' : 'ascending';
    sortBy(primary, button.dataset.order === 'default' ? initial : reversed);
  });
}

function applyFilter() {
  const query = filter.value.trim().toLowerCase();
  let shown = 0;
  for (const row of rows) {
    const text = [...row.querySelectorAll('.name-cell, .text-cell')].map((cell) => cell.textContent).join(' ').toLowerCase();
    row.hidden = !text.includes(query);
    if (!row.hidden) shown += 1;
  }
  count.textContent = query ? `${shown} of ${rows.length} shown` : '';
}

filter.addEventListener('input', applyFilter);
document.getElementById('sheet-tools').hidden = false;
applyFilter();
