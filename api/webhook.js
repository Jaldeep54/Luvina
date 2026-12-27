import { checkoutReady, settle, signatureMatches } from './_lib/orders.js';

/** Razorpay calls this, so an order is still marked paid if the customer closes the page early. */
export async function POST(req) {
  if (!checkoutReady()) return new Response('Not available', { status: 503 });
  const body = await req.text();
  if (!signatureMatches(body, req.headers.get('x-razorpay-signature') ?? '', 'RAZORPAY_WEBHOOK_SECRET'))
    return new Response('Bad signature', { status: 400 });
  const event = JSON.parse(body);
  const p = event?.payload?.payment?.entity;
  if (['payment.captured', 'payment.authorized'].includes(event?.event) && p?.id && p?.order_id) {
    try {
      await settle(p.id, p.order_id);
    } catch (e) {
      console.error('Webhook failed', e);
      return new Response('Retry', { status: 500 });
    }
  }
  return new Response('ok');
}
