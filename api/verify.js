import { checkoutReady, settle, signatureMatches } from './_lib/orders.js';

export async function POST(req) {
  if (!checkoutReady()) return Response.json({ error: 'Not available' }, { status: 503 });
  const b = await req.json().catch(() => null);
  const [order, payment, signature] = [b?.razorpay_order_id, b?.razorpay_payment_id, b?.razorpay_signature];
  if (![order, payment, signature].every((v) => typeof v === 'string') ||
      !signatureMatches(`${order}|${payment}`, signature, 'RAZORPAY_KEY_SECRET'))
    return Response.json({ error: 'Payment could not be verified' }, { status: 400 });
  try {
    const paid = await settle(payment, order);
    return Response.json({ paid }, { status: paid ? 200 : 409 });
  } catch (e) {
    console.error('Could not confirm payment', e);
    return Response.json({ error: 'Could not confirm payment' }, { status: 502 });
  }
}
