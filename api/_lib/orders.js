import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export const env = (k) => process.env[k]?.trim() || '';
/** Checkout opens only when payments and order storage are both set up. */
export const checkoutReady = () =>
  ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY'].every(env);

export const db = () =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

export function newOrderNumber() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return 'LV-' + Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
}

async function razorpay(path, body) {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      authorization: 'Basic ' + Buffer.from(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`).toString('base64'),
      'content-type': 'application/json',
    },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Razorpay ${path} failed: ${r.status}`);
  return r.json();
}
export const createPayment = (rupees, receipt) => razorpay('/orders', { amount: rupees * 100, currency: 'INR', receipt });

export function signatureMatches(body, signature, secretName) {
  const secret = env(secretName);
  if (!secret) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(body).digest('hex'));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Marks an order paid after checking with Razorpay itself. Safe to call more than once. */
export async function settle(paymentId, razorpayOrderId) {
  const { data: order, error } = await db()
    .from('orders')
    .select('id, total, status, payment_method')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();
  if (error) throw error;
  if (!order) return false;
  if (order.status !== 'pending') return order.status !== 'cancelled';

  const path = `/payments/${encodeURIComponent(paymentId)}`;
  let p = await razorpay(path);
  if (p.order_id !== razorpayOrderId || p.amount !== order.total * 100 || p.currency !== 'INR') return false;
  if (p.status === 'authorized') p = await razorpay(`${path}/capture`, { amount: p.amount, currency: 'INR' });
  if (p.status !== 'captured') return false;

  const { error: saveError } = await db()
    .from('orders')
    .update({
      status: 'paid',
      razorpay_payment_id: p.id,
      paid_at: new Date().toISOString(),
      note: order.payment_method === 'upi' && p.method !== 'upi' ? `UPI discount given but paid by ${p.method}` : null,
    })
    .eq('id', order.id)
    .eq('status', 'pending');
  if (saveError) throw saveError;
  return true;
}
