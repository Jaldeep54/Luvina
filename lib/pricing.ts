import { OFFERS, SHADES, SIZES, fullPrice, productById, type Shade, type Size } from "./catalog.ts";
import { site } from "./site.ts";

export type Line = { productId: string; shade: Shade; size: Size; qty: number };
export type PaymentMethod = "upi" | "card" | "netbanking";
export type AppliedOffer = { id: string; name: string; times: number; saving: number };
export type Quote = {
  itemCount: number;
  subtotal: number;
  offers: AppliedOffer[];
  offerSaving: number;
  shipping: number;
  upiDiscount: number;
  total: number;
};

export const lineKey = (l: Omit<Line, "qty">) => `${l.productId}|${l.shade}|${l.size}`;

/** Returns clean lines, or null if anything is not something we sell. */
export function parseLines(input: unknown): Line[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > site.maxItems) return null;
  const merged = new Map<string, Line>();
  for (const raw of input) {
    if (!raw || typeof raw !== "object") return null;
    const { productId, shade, size, qty } = raw as Record<string, unknown>;
    const product = typeof productId === "string" ? productById(productId) : undefined;
    if (!product) return null;
    if (typeof shade !== "string" || !Object.hasOwn(SHADES, shade)) return null;
    if (!product.shades.includes(shade as Shade)) return null;
    if (!SIZES.includes(size as Size)) return null;
    if (!Number.isInteger(qty) || (qty as number) < 1) return null;
    const line = { productId: product.id, shade: shade as Shade, size: size as Size, qty: qty as number };
    const seen = merged.get(lineKey(line));
    if (seen) seen.qty += line.qty;
    else merged.set(lineKey(line), line);
  }
  const lines = [...merged.values()];
  return lines.reduce((n, l) => n + l.qty, 0) <= site.maxItems ? lines : null;
}

/** Finds the mix of offers that saves the customer the most. */
function bestOffers(counts: Record<string, number>): AppliedOffer[] {
  let best = { saving: 0, times: OFFERS.map(() => 0) };
  const times = OFFERS.map(() => 0);
  const left = { ...counts };

  const walk = (i: number, saving: number) => {
    if (i === OFFERS.length) {
      if (saving > best.saving) best = { saving, times: [...times] };
      return;
    }
    const offer = OFFERS[i];
    const each = fullPrice(offer) - offer.price;
    let used = 0;
    for (;;) {
      times[i] = used;
      walk(i + 1, saving + used * each);
      for (const id of offer.items) left[id] = (left[id] ?? 0) - 1;
      used++;
      if (offer.items.some((id) => left[id] < 0)) break;
    }
    for (const id of offer.items) left[id] += used;
    times[i] = 0;
  };
  walk(0, 0);

  return OFFERS.flatMap((o, i) =>
    best.times[i]
      ? [{ id: o.id, name: o.name, times: best.times[i], saving: best.times[i] * (fullPrice(o) - o.price) }]
      : [],
  );
}

/** The one place prices are worked out. Used by the bag and again by the server. */
export function quote(lines: Line[], method?: PaymentMethod): Quote {
  const counts: Record<string, number> = {};
  let subtotal = 0;
  let itemCount = 0;
  for (const l of lines) {
    counts[l.productId] = (counts[l.productId] ?? 0) + l.qty;
    subtotal += (productById(l.productId)?.price ?? 0) * l.qty;
    itemCount += l.qty;
  }
  const offers = bestOffers(counts);
  const offerSaving = offers.reduce((n, o) => n + o.saving, 0);
  const goods = subtotal - offerSaving;
  const shipping = itemCount === 0 || goods >= site.freeShippingFrom ? 0 : site.shippingFee;
  const upiDiscount = itemCount > 0 && method === "upi" ? site.upiDiscount : 0;
  return { itemCount, subtotal, offers, offerSaving, shipping, upiDiscount, total: goods + shipping - upiDiscount };
}
