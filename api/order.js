import { checkoutReady, createPayment, db, env, newOrderNumber } from './_lib/orders.js';
import { parseLines, quote } from '../shop/pricing.js';
import { STATES } from '../shop/catalog.js';

const fail = (error, status = 400) => Response.json({ error }, { status });

function parseCustomer(input) {
  const c = {};
  for (const k of ['name', 'phone', 'email', 'address', 'pincode', 'city', 'state'])
    c[k] = typeof input?.[k] === 'string' ? input[k].trim().slice(0, 200) : '';
  const ok = c.name && c.address && c.city && STATES.includes(c.state) &&
    /^[6-9]\d{9}$/.test(c.phone) && /^[1-9]\d{5}$/.test(c.pincode) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email);
  return ok ? c : null;
}

export async function POST(req) {
  if (!checkoutReady()) return fail('Online ordering is not open yet.', 503);
  const body = await req.json().catch(() => null);
  const lines = parseLines(body?.lines);
  if (!lines) return fail('Something in your bag has changed. Please remove it and add it again.');
  const customer = parseCustomer(body.customer);
  if (!customer) return fail('Please check your delivery details.');

  // Prices always come from our own catalogue, never from the browser.
  const upi = body.upi === true;
  const q = quote(lines, upi);
  if (body.expectedTotal !== q.total) return fail('Prices have been updated. Refresh the page to see the new total.', 409);

  try {
    const orderNumber = newOrderNumber();
    const payment = await createPayment(q.total, orderNumber);
    const { error } = await db().from('orders').insert({
      order_number: orderNumber,
      ...customer,
      items: lines,
      subtotal: q.subtotal,
      offer_saving: q.offerSaving,
      upi_discount: q.upiDiscount,
      shipping: q.shipping,
      total: q.total,
      payment_method: upi ? 'upi' : 'card_or_netbanking',
      razorpay_order_id: payment.id,
    });
    if (error) throw error;
    return Response.json({ orderNumber, razorpayOrderId: payment.id, keyId: env('RAZORPAY_KEY_ID'), total: q.total });
  } catch (e) {
    console.error('Could not start order', e);
    return fail('We could not start your payment. Nothing has been charged. Please try again.', 502);
  }
}
