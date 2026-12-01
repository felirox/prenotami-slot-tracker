// Remembering which services you picked, in a way that survives the portal
// switching language (it shows "Visti" one visit and "Visas" the next).
//
// A picked service is found again, in this order, by:
//  1. its booking number (/Services/Booking/1234), which doesn't change with language;
//  2. any wording it has been seen with before (both languages get learned);
//  3. its position in the table, if the table has the same number of rows and
//     the numbers in its text match (e.g. "91" and "365" in "91 to 365 days").

const textKey = (row) => `${row.cat}|${row.name}|${row.desc}`.toLowerCase();
const digitsOf = (row) => (`${row.name} ${row.desc}`.match(/\d+/g) || []).join(",");
const newKey = () => "s" + Math.random().toString(36).slice(2, 10);

function findRowIndex(item, rows, taken) {
  const free = (i) => i >= 0 && !taken.has(i);
  let i = item.id ? rows.findIndex((r) => r.id === item.id) : -1;
  if (free(i)) return i;
  i = rows.findIndex((r, idx) => !taken.has(idx) && item.texts.includes(textKey(r)));
  if (free(i)) return i;
  if (rows.length === item.total && rows[item.idx] && digitsOf(rows[item.idx]) === item.digits && free(item.idx)) {
    return item.idx;
  }
  return -1;
}

function itemFromRow(row, idx, total, base) {
  const texts = base ? base.texts : [];
  return {
    key: base ? base.key : newKey(),
    id: row.id || (base && base.id) || null,
    idx,
    total,
    digits: digitsOf(row),
    texts: texts.includes(textKey(row)) ? texts : [...texts, textKey(row)].slice(-6),
    label: row.name,
    sub: row.desc,
    url: row.url,
    missing: false
  };
}

// Matches the saved selection against a freshly read table.
// Returns the updated selection, and the rows tagged with `sel` (the key of
// the picked service each row belongs to, or null).
export function resolve(selection, rows) {
  const taken = new Set();
  const tagged = rows.map((r) => ({ ...r, sel: null }));
  const updated = selection.map((item) => {
    const i = findRowIndex(item, rows, taken);
    if (i < 0) return { ...item, missing: true };
    taken.add(i);
    tagged[i].sel = item.key;
    return itemFromRow(rows[i], i, rows.length, item);
  });
  return { selection: updated, rows: tagged };
}

// Builds a new selection from the table rows ticked in the UI (indexes),
// keeping what was already learned about services that stay picked.
export function pick(selection, rows, indexes) {
  const { rows: tagged } = resolve(selection, rows);
  const next = indexes
    .filter((i) => rows[i])
    .map((i) => {
      const existing = tagged[i].sel ? selection.find((s) => s.key === tagged[i].sel) : null;
      return itemFromRow(rows[i], i, rows.length, existing);
    });
  return resolve(next, rows);
}
