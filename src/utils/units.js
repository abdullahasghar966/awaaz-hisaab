// Unit conversion for stock and price arithmetic. Units are the canonical names from nlp/lexicon.js UNIT_WORDS.
const GROUPS = {
  mass: { kg: 1, gram: 0.001, maund: 40, ton: 1000 },
  count: { piece: 1, dozen: 12 },
  volume: { litre: 1, ml: 0.001 },
};

function groupOf(unit) {
  for (const [name, table] of Object.entries(GROUPS)) if (unit in table) return { name, table };
  return null;
}

export const round3 = (n) => Math.round(n * 1000) / 1000;

// True when a quantity in `from` can be expressed in `to` (same unit, a missing unit, or the same group).
export function compatibleUnits(from, to) {
  if (!from || !to || from === to) return true;
  const a = groupOf(from);
  const b = groupOf(to);
  return Boolean(a && b && a.name === b.name);
}

// Converts qty from one unit to another; returns null when they are not compatible. A missing unit is taken as-is.
export function convertQty(qty, from, to) {
  if (qty === null || qty === undefined) return null;
  if (!from || !to || from === to) return round3(qty);
  const a = groupOf(from);
  const b = groupOf(to);
  if (!a || !b || a.name !== b.name) return null;
  return round3((qty * a.table[from]) / b.table[to]);
}

// Price per `to` unit given a price per `from` unit (e.g. Rs 180/kg -> Rs 7200/maund).
export function convertPrice(price, from, to) {
  const perOne = convertQty(1, to, from); // how many `from` units are in one `to`
  return perOne === null ? null : Math.round(price * perOne * 100) / 100;
}
