import { OFFERS, SIZES, STORE, fullPrice, productById } from './catalog.js';

/** Returns clean bag lines, or null if anything in them is not something we sell. */
export function parseLines(input) {
  if (!Array.isArray(input) || !input.length || input.length > STORE.maxItems) return null;
  const merged = new Map();
  for (const raw of input) {
    const { id, size, qty } = raw ?? {};
    if (typeof id !== 'string' || !productById(id) || !SIZES.includes(size)) return null;
    if (!Number.isInteger(qty) || qty < 1) return null;
    const key = `${id}-${size}`;
    merged.set(key, { id, size, qty: (merged.get(key)?.qty ?? 0) + qty });
  }
  const lines = [...merged.values()];
  return lines.reduce((n, l) => n + l.qty, 0) <= STORE.maxItems ? lines : null;
}

/** Tries every mix of offers and keeps the one that saves the customer most. */
function bestOffers(counts) {
  let best = { saving: 0, times: OFFERS.map(() => 0) };
  const left = { ...counts };
  const walk = (i, saving, times) => {
    if (i === OFFERS.length) {
      if (saving > best.saving) best = { saving, times };
      return;
    }
    const offer = OFFERS[i];
    let used = 0;
    while (offer.items.every((id) => left[id] >= 0)) {
      walk(i + 1, saving + used * (fullPrice(offer) - offer.price), [...times, used]);
      for (const id of offer.items) left[id] = (left[id] ?? 0) - 1;
      used++;
    }
    for (const id of offer.items) left[id] += used;
  };
  for (const o of OFFERS) for (const id of o.items) left[id] ??= 0;
  walk(0, 0, []);
  return OFFERS.map((o, i) => ({ name: o.name, times: best.times[i], saving: best.times[i] * (fullPrice(o) - o.price) }))
    .filter((o) => o.times > 0);
}

/** The only place totals are worked out. The bag shows it; the server recalculates it before charging. */
export function quote(lines, upi) {
  const counts = {};
  let count = 0;
  let subtotal = 0;
  for (const l of lines) {
    counts[l.id] = (counts[l.id] ?? 0) + l.qty;
    count += l.qty;
    subtotal += productById(l.id).price * l.qty;
  }
  const offers = bestOffers(counts);
  const offerSaving = offers.reduce((n, o) => n + o.saving, 0);
  const goods = subtotal - offerSaving;
  const shipping = !count || goods >= STORE.freeShippingFrom ? 0 : STORE.shippingFee;
  const upiDiscount = count && upi ? STORE.upiDiscount : 0;
  return { count, subtotal, offers, offerSaving, goods, shipping, upiDiscount, total: goods + shipping - upiDiscount };
}
