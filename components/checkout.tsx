"use client";
import Link from "next/link";
import { useState } from "react";
import { SHADES, productById } from "@/lib/catalog";
import { lineKey, quote, type PaymentMethod } from "@/lib/pricing";
import { rupees, site } from "@/lib/site";
import { STATES } from "@/lib/states";
import { Totals, useBag } from "./bag";

type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (o: Record<string, unknown>) => {
      open(): void;
      on(e: "payment.failed", cb: () => void): void;
    };
  }
}

const METHODS: { id: PaymentMethod; label: string; note: string }[] = [
  { id: "upi", label: "UPI", note: `GPay, PhonePe, Paytm. ${rupees(site.upiDiscount)} off` },
  { id: "card", label: "Card", note: "Credit or debit" },
  { id: "netbanking", label: "Netbanking", note: "All major banks" },
];

function loadRazorpay() {
  return new Promise<void>((ok, fail) => {
    if (window.Razorpay) return ok();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => ok();
    s.onerror = () => fail(new Error("The payment window could not load. Check your connection and try again."));
    document.body.append(s);
  });
}
async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data;
}

export function Checkout({ open }: { open: boolean }) {
  const { lines, ready, clear } = useBag();
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ orderNumber: string; total: number } | null>(null);
  const q = quote(lines, method);

  if (done)
    return (
      <div className="narrow">
        <h1>Thank you. It’s on its way to being yours.</h1>
        <p className="lead">
          Order <strong>{done.orderNumber}</strong> is paid: {rupees(done.total)}. Keep this number for any question or
          size exchange. Your pieces arrive in {site.deliveryEstimate}, in a plain box.
        </p>
        <Link href="/shop" className="btn">
          Continue shopping
        </Link>
      </div>
    );
  if (!ready) return <div className="narrow" aria-busy />;
  if (!lines.length)
    return (
      <div className="narrow">
        <h1>Your bag is empty.</h1>
        <Link href="/shop" className="btn">
          Shop all pieces
        </Link>
      </div>
    );

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!open || busy) return;
    setBusy(true);
    setError("");
    try {
      const customer = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      await loadRazorpay();
      const order = await post<{ orderNumber: string; razorpayOrderId: string; keyId: string; amount: number }>("/api/orders", {
        lines,
        method,
        customer,
        expectedTotal: q.total,
      });
      const pay = new window.Razorpay!({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amount * 100,
        currency: "INR",
        name: site.name,
        description: `Order ${order.orderNumber}`,
        prefill: { name: customer.name, email: customer.email, contact: `+91${customer.phone}` },
        method: { upi: method === "upi", card: method === "card", netbanking: method === "netbanking", wallet: false, emi: false, paylater: false },
        theme: { color: "#6E2039" },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (res: RazorpayResult) => {
          try {
            await post("/api/orders/verify", res);
            clear();
            setDone({ orderNumber: order.orderNumber, total: order.amount });
            window.scrollTo(0, 0);
          } catch {
            setError(
              `We are still confirming your payment for order ${order.orderNumber}. Please don’t pay again. Keep the order number and contact us if you don’t hear back.`,
            );
          }
          setBusy(false);
        },
      });
      pay.on("payment.failed", () => setError("That payment didn’t go through. You can try again or use another method."));
      pay.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className="checkout" onSubmit={submit}>
      <div>
        <h1>Checkout</h1>
        <fieldset className="form" disabled={busy}>
          <legend>Where should it go?</legend>
          <Field name="name" label="Full name" autoComplete="name" wide />
          <Field name="phone" label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" maxLength={10} />
          <Field name="email" label="Email" type="email" autoComplete="email" />
          <Field name="address" label="Flat, building, street" autoComplete="street-address" wide />
          <Field name="pincode" label="PIN code" inputMode="numeric" autoComplete="postal-code" pattern="[1-9][0-9]{5}" title="6-digit PIN code" maxLength={6} />
          <Field name="city" label="City" autoComplete="address-level2" />
          <label className="wide">
            State
            <select name="state" required defaultValue="" autoComplete="address-level1">
              <option value="" disabled>
                Choose a state
              </option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </fieldset>
        <fieldset className="methods" disabled={busy}>
          <legend>How would you like to pay?</legend>
          {METHODS.map((m) => (
            <label key={m.id}>
              <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
              <span>{m.label}</span>
              <span className="quiet small">{m.note}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <aside className="summary">
        <h2>Your order</h2>
        <ul>
          {lines.map((l) => {
            const p = productById(l.productId)!;
            return (
              <li key={lineKey(l)}>
                <span>
                  {p.name}
                  <span className="quiet small">
                    {SHADES[l.shade].name}, size {l.size}, quantity {l.qty}
                  </span>
                </span>
                <span className="num">{rupees(p.price * l.qty)}</span>
              </li>
            );
          })}
        </ul>
        <Totals q={q} />
        <p className="error" role="alert">
          {error}
        </p>
        {open ? (
          <button className="btn wide" disabled={busy}>
            {busy ? "Opening payment…" : `Pay ${rupees(q.total)}`}
          </button>
        ) : (
          <p className="notice">Online ordering opens soon. Your bag will be saved on this device.</p>
        )}
      </aside>
    </form>
  );
}

function Field({ label, wide, ...input }: { label: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={wide ? "wide" : undefined}>
      {label}
      <input required maxLength={200} {...input} />
    </label>
  );
}
