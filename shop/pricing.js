// Used by the website's bag and, as an exact copy, by the server in supabase/functions/store.
export const MAX_ITEMS = 20;
export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

/**
 * products: [{ id, name, price, sizes: [{ size, stock }] }]   (stock null = not counted)
 * offers:   [{ id, name, product_a, product_b, price }]
 */
export function createPricing(products, offers) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const full = (o) => byId.get(o.product_a).price + byId.get(o.product_b).price;
  const live = offers
    .filter((o) => byId.has(o.product_a) && byId.has(o.product_b) && o.price < full(o))
    .sort((a, b) => full(b) - b.price - (full(a) - a.price))
    .slice(0, 10)
    .map((o) => ({ ...o, items: [o.product_a, o.product_b], saving: full(o) - o.price }));

  /** Cleans bag lines. Returns { lines } or { error } with a message for the customer. */
  function check(input) {
    const changed = { error: 'Something in your bag is no longer available. Please remove it and try again.' };
    if (!Array.isArray(input) || !input.length || input.length > MAX_ITEMS) return changed;
    const merged = new Map();
    for (const raw of input) {
      const { id, size, qty } = raw ?? {};
      const option = byId.get(id)?.sizes.find((s) => s.size === size);
      if (!option || !Number.isInteger(qty) || qty < 1) return changed;
      const key = JSON.stringify([id, size]);
      const line = { id, size, qty: (merged.get(key)?.qty ?? 0) + qty };
      if (option.stock !== null && line.qty > option.stock) {
        const name = `${byId.get(id).name}, size ${size}`;
        return { error: option.stock > 0 ? `Only ${option.stock} left of ${name}.` : `${name} is sold out.` };
      }
      merged.set(key, line);
    }
    const lines = [...merged.values()];
    if (lines.reduce((n, l) => n + l.qty, 0) > MAX_ITEMS) return { error: `An order can hold up to ${MAX_ITEMS} pieces.` };
    return { lines };
  }

  /** Tries every mix of offers and keeps the one that saves the customer most. */
  function bestOffers(counts) {
    let best = { saving: 0, times: live.map(() => 0) };
    const left = { ...counts };
    const walk = (i, saving, times) => {
      if (saving > best.saving) best = { saving, times: live.map((_, n) => times[n] ?? 0) };
      if (i === live.length) return;
      const { items, saving: each } = live[i];
      let used = 0;
      while (items.every((id) => (left[id] ?? 0) >= 0)) {
        walk(i + 1, saving + used * each, [...times, used]);
        for (const id of items) left[id] = (left[id] ?? 0) - 1;
        used++;
      }
      for (const id of items) left[id] += used;
    };
    walk(0, 0, []);
    return live.map((o, i) => ({ name: o.name, times: best.times[i], saving: best.times[i] * o.saving })).filter((o) => o.times);
  }

  /** The only place totals are worked out. The bag shows it; the server works it out again before charging. */
  function quote(lines) {
    const counts = {};
    let count = 0;
    let subtotal = 0;
    for (const l of lines) {
      counts[l.id] = (counts[l.id] ?? 0) + l.qty;
      count += l.qty;
      subtotal += byId.get(l.id).price * l.qty;
    }
    const applied = bestOffers(counts);
    const offerSaving = applied.reduce((n, o) => n + o.saving, 0);
    return { count, subtotal, offers: applied, offerSaving, total: subtotal - offerSaving };
  }

  /** The small note beside a price, such as "or ₹1,699 for 2". */
  function offerText(id) {
    const pair = live.find((o) => o.items.every((x) => x === id));
    if (pair) return `or ${rupees(pair.price)} for 2`;
    const other = live.find((o) => o.product_a === id);
    return other ? `or ${rupees(other.price)} with ${byId.get(other.product_b).name}` : '';
  }

  return { productById: (id) => byId.get(id), check, quote, offerText, hasOffers: live.length > 0 };
}
