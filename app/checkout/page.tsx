import type { Metadata } from "next";
import { Checkout } from "@/components/checkout";
import { checkoutReady } from "@/lib/orders";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  return <Checkout open={checkoutReady()} />;
}
