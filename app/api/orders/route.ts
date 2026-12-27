import { checkoutReady, createPayment, db, newOrderNumber, razorpayKeyId } from "@/lib/orders";
import { parseLines, quote, type PaymentMethod } from "@/lib/pricing";
import { STATES } from "@/lib/states";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

function parseCustomer(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const get = (k: string) => {
    const v = (input as Record<string, unknown>)[k];
    return typeof v === "string" ? v.trim().slice(0, 200) : "";
  };
  const c = {
    name: get("name"),
    phone: get("phone"),
    email: get("email"),
    address: get("address"),
    pincode: get("pincode"),
    city: get("city"),
    state: get("state"),
  };
  const ok =
    c.name &&
    c.address &&
    c.city &&
    /^[6-9]\d{9}$/.test(c.phone) &&
    /^[1-9]\d{5}$/.test(c.pincode) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) &&
    STATES.includes(c.state);
  return ok ? c : null;
}

export async function POST(req: Request) {
  if (!checkoutReady()) return fail("Online ordering is not open yet.", 503);
  const body = await req.json().catch(() => null);
  const lines = parseLines(body?.lines);
  if (!lines) return fail("Something in your bag has changed. Please remove it and add it again.");
  const customer = parseCustomer(body?.customer);
  if (!customer) return fail("Please check your delivery details.");
  const method = body?.method as PaymentMethod;
  if (!["upi", "card", "netbanking"].includes(method)) return fail("Choose a payment method.");

  // Prices always come from our own catalogue, never from the browser.
  const q = quote(lines, method);
  if (body?.expectedTotal !== q.total) return fail("Prices have been updated. Refresh the page to see the new total.", 409);

  try {
    const orderNumber = newOrderNumber();
    const payment = await createPayment(q.total, orderNumber);
    const { error } = await db().from("orders").insert({
      order_number: orderNumber,
      ...customer,
      items: lines,
      subtotal: q.subtotal,
      offer_saving: q.offerSaving,
      upi_discount: q.upiDiscount,
      shipping: q.shipping,
      total: q.total,
      payment_method: method,
      razorpay_order_id: payment.id,
    });
    if (error) throw error;
    return Response.json({ orderNumber, razorpayOrderId: payment.id, keyId: razorpayKeyId(), amount: q.total });
  } catch (e) {
    console.error("Could not start order", e);
    return fail("We could not start your payment. Nothing has been charged. Please try again.", 502);
  }
}
