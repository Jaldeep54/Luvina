import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { rupees, site } from "@/lib/site";

/** DRAFTS: have these reviewed before launch, and add your refund and cancellation terms. */
const POLICIES: Record<string, { title: string; body: string[] }> = {
  shipping: {
    title: "Shipping",
    body: [
      `We deliver across India. Orders usually arrive in ${site.deliveryEstimate}.`,
      `Shipping is free on orders of ${rupees(site.freeShippingFrom)} or more after combo savings. Below that it costs ${rupees(site.shippingFee)}.`,
      "Every order goes out in a plain outer box with no product names on it. Inside, your pieces come in a frosted, reusable pouch.",
    ],
  },
  exchange: {
    title: "Size exchange",
    body: [
      `If the size isn’t right, you can exchange it free within ${site.exchangeDays} days of delivery.`,
      "Pieces need to be unworn and unwashed. Please try them on over your own innerwear.",
      "Keep your order number ready when you contact us, and tell us the size you’d like instead.",
    ],
  },
  privacy: {
    title: "Privacy",
    body: [
      "When you place an order we keep your name, phone number, email, delivery address and what you bought. We use them to deliver your order and to help you afterwards.",
      "Your payment is handled by Razorpay. We never see or store your card number, UPI PIN or bank password.",
      "What you put in your bag is saved only on your own device until you check out. Measurements typed into the size finder are not sent to us.",
    ],
  },
  terms: {
    title: "Terms",
    body: [
      "Prices are in Indian rupees and include all taxes. Combo savings are applied in your bag before you pay.",
      `The ${rupees(site.upiDiscount)} UPI discount applies once per order when the payment is made by UPI.`,
      "Colours can look slightly different from one screen to another.",
      "An order is accepted once payment has been confirmed.",
    ],
  },
};
type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(POLICIES).map((slug) => ({ slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: POLICIES[(await params).slug]?.title };
}

export default async function Policy({ params }: Props) {
  const p = POLICIES[(await params).slug];
  if (!p) notFound();
  return (
    <div className="narrow">
      <h1>{p.title}</h1>
      {p.body.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  );
}
