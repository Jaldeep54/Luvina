"use client";
import Image from "next/image";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SHADES, imageOf, productById, OFFERS } from "@/lib/catalog";
import { lineKey, parseLines, quote, type Line } from "@/lib/pricing";
import { rupees, site } from "@/lib/site";

type NewLine = Omit<Line, "qty"> & { qty?: number };
type Bag = {
  ready: boolean;
  lines: Line[];
  /** Returns false when the bag would go over the order limit. */
  add: (items: NewLine[]) => boolean;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
  open: () => void;
};
const Ctx = createContext<Bag | null>(null);
export const useBag = () => {
  const bag = useContext(Ctx);
  if (!bag) throw new Error("useBag needs BagProvider");
  return bag;
};
const KEY = "luvina-bag";
const count = (lines: Line[]) => lines.reduce((n, l) => n + l.qty, 0);

export function BagProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [ready, setReady] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      setLines(parseLines(JSON.parse(localStorage.getItem(KEY) ?? "[]")) ?? []);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }, [lines, ready]);

  const open = useCallback(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const close = useCallback(() => dialog.current?.close(), []);
  const add = useCallback(
    (items: NewLine[]) => {
      const next = [...lines, ...items.map((i) => ({ ...i, qty: i.qty ?? 1 }))];
      const clean = parseLines(next);
      if (!clean) return false;
      setLines(clean);
      open();
      return true;
    },
    [lines, open],
  );
  const setQty = useCallback(
    (key: string, qty: number) =>
      setLines((now) => {
        const next = now.map((l) => (lineKey(l) === key ? { ...l, qty } : l)).filter((l) => l.qty > 0);
        return count(next) > site.maxItems ? now : next;
      }),
    [],
  );
  const clear = useCallback(() => setLines([]), []);
  const value = useMemo(() => ({ ready, lines, add, setQty, clear, open }), [ready, lines, add, setQty, clear, open]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <dialog
        ref={dialog}
        className="bag"
        aria-labelledby="bag-title"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="bag-inner">
          <header className="bag-head">
            <h2 id="bag-title">Your bag</h2>
            <button className="text-btn" onClick={close}>
              Close
            </button>
          </header>
          <BagContents close={close} />
        </div>
      </dialog>
    </Ctx.Provider>
  );
}

export function BagButton() {
  const { lines, open } = useBag();
  const n = count(lines);
  return (
    <button className="bag-btn" onClick={open} aria-label={`Open bag, ${n} ${n === 1 ? "piece" : "pieces"}`}>
      Bag <span className="bag-count">{n}</span>
    </button>
  );
}

function BagContents({ close }: { close: () => void }) {
  const { lines, setQty } = useBag();
  const q = quote(lines);
  if (!lines.length)
    return (
      <div className="bag-empty">
        <p className="display-s">Nothing here yet.</p>
        <Link href="/shop" className="btn" onClick={close}>
          Shop all pieces
        </Link>
      </div>
    );
  const goods = q.subtotal - q.offerSaving;
  const away = site.freeShippingFrom - goods;
  const hint = nextOffer(lines);
  return (
    <>
      <div className="bag-ship">
        <p>{away > 0 ? `Add ${rupees(away)} more for free shipping.` : "Your order ships free."}</p>
        <div className="meter" aria-hidden>
          <span style={{ transform: `scaleX(${Math.min(1, goods / site.freeShippingFrom)})` }} />
        </div>
      </div>
      <ul className="bag-lines">
        {lines.map((l) => {
          const p = productById(l.productId)!;
          const key = lineKey(l);
          return (
            <li key={key}>
              <Image src={imageOf(p, l.shade)} alt="" width={84} height={105} />
              <div>
                <Link href={`/product/${p.slug}`} onClick={close}>
                  {p.name}
                </Link>
                <p className="quiet">
                  {SHADES[l.shade].name}, size {l.size}
                </p>
                <div className="qty">
                  <button onClick={() => setQty(key, l.qty - 1)} aria-label={`Remove one ${p.name}`}>
                    −
                  </button>
                  <span aria-live="polite">{l.qty}</span>
                  <button
                    onClick={() => setQty(key, l.qty + 1)}
                    disabled={q.itemCount >= site.maxItems}
                    aria-label={`Add one more ${p.name}`}
                  >
                    +
                  </button>
                </div>
              </div>
              <p className="num">{rupees(p.price * l.qty)}</p>
            </li>
          );
        })}
      </ul>
      <footer className="bag-foot">
        {hint && (
          <p className="hint">
            {hint} <Link href="/combos" onClick={close}>See combos</Link>
          </p>
        )}
        <Totals q={q} />
        <Link href="/checkout" className="btn wide" onClick={close}>
          Check out
        </Link>
        <p className="quiet small">Pay by UPI at checkout and take off another {rupees(site.upiDiscount)}.</p>
      </footer>
    </>
  );
}

/** Suggests the single piece that would complete the biggest saving. */
function nextOffer(lines: Line[]) {
  const now = quote(lines);
  if (now.itemCount >= site.maxItems) return null;
  let best: { gain: number; name: string } | null = null;
  for (const id of new Set(OFFERS.flatMap((o) => o.items))) {
    const p = productById(id)!;
    const gain = quote([...lines, { productId: id, shade: p.shades[0], size: "M", qty: 1 }]).offerSaving - now.offerSaving;
    if (gain > 0 && (!best || gain > best.gain)) best = { gain, name: p.name };
  }
  return best && `Add a ${best.name} and save ${rupees(best.gain)}.`;
}

export function Totals({ q }: { q: ReturnType<typeof quote> }) {
  return (
    <dl className="totals">
      <div>
        <dt>Subtotal</dt>
        <dd>{rupees(q.subtotal)}</dd>
      </div>
      {q.offers.map((o) => (
        <div key={o.id} className="saving">
          <dt>
            {o.name}
            {o.times > 1 && ` × ${o.times}`}
          </dt>
          <dd>−{rupees(o.saving)}</dd>
        </div>
      ))}
      {q.upiDiscount > 0 && (
        <div className="saving">
          <dt>UPI discount</dt>
          <dd>−{rupees(q.upiDiscount)}</dd>
        </div>
      )}
      <div>
        <dt>Shipping</dt>
        <dd>{q.shipping ? rupees(q.shipping) : "Free"}</dd>
      </div>
      <div className="grand">
        <dt>Total</dt>
        <dd>{rupees(q.total)}</dd>
      </div>
    </dl>
  );
}
