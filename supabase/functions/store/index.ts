// Orders, payments and inquiries for poiseandplush. The website reaches it through /api/...
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createPricing } from './pricing.js';
import { checkPhone, loginName } from './phones.js';

const env = (k: string) => Deno.env.get(k)?.trim() ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const fail = (error: string, status = 400) => json({ error }, status);

// demo: no Razorpay keys yet, uses a dummy payment screen. test: Razorpay test keys. live: real money.
const mode = () =>
  !env('RAZORPAY_KEY_ID') || !env('RAZORPAY_KEY_SECRET') ? 'demo' : env('RAZORPAY_KEY_ID').startsWith('rzp_live_') ? 'live' : 'test';

const STATES = ('Andaman and Nicobar Islands|Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chandigarh|Chhattisgarh|' +
  'Dadra and Nagar Haveli and Daman and Diu|Delhi|Goa|Gujarat|Haryana|Himachal Pradesh|Jammu and Kashmir|Jharkhand|' +
  'Karnataka|Kerala|Ladakh|Lakshadweep|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Puducherry|' +
  'Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal').split('|');
const PHONE = /^[6-9]\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function run(query: PromiseLike<{ data: any; error: any }>) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
async function tooMany(table: string, phone: string, max: number) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error } = await db.from(table).select('id', { count: 'exact', head: true }).eq('phone', phone).gte('created_at', since);
  if (error) throw error;
  return (count ?? 0) >= max;
}

/** The signed-in person, or null. */
async function whoIs(req: Request) {
  const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data?.user ?? null;
}
const customerOf = async (req: Request) => {
  const user = await whoIs(req);
  return user && run(db.from('customers').select('*').eq('id', user.id).maybeSingle());
};
const badPassword = (p: unknown) => typeof p !== 'string' || p.length < 8 || new TextEncoder().encode(p).length > 72;

async function razorpay(path: string, body?: unknown) {
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Basic ' + btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`Razorpay ${path} failed: ${r.status}`);
  return r.json();
}
async function signatureMatches(body: string, signature: string, secret: string) {
  if (!secret || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, Uint8Array.from(signature.match(/../g)!, (h) => parseInt(h, 16)), enc.encode(body));
}

/** Marks an order paid after checking with Razorpay itself. Safe to call more than once. */
async function settle(paymentId: string, paymentOrderId: string) {
  const order = await run(db.from('orders').select('id, total, status').eq('payment_order_id', paymentOrderId).maybeSingle());
  if (!order) return false;
  if (order.status !== 'pending') return order.status !== 'cancelled';
  const path = `/payments/${encodeURIComponent(paymentId)}`;
  let p = await razorpay(path);
  if (p.order_id !== paymentOrderId || p.amount !== order.total * 100 || p.currency !== 'INR') return false;
  if (p.status === 'authorized') p = await razorpay(`${path}/capture`, { amount: p.amount, currency: 'INR' });
  if (p.status !== 'captured') return false;
  await run(db.rpc('mark_order_paid', { p_order: order.id, p_payment: p.id, p_method: p.method }));
  return true;
}

/** Cleans and checks the delivery details used at registration and checkout. */
function readDelivery(c: any) {
  const phone = checkPhone(c?.country ?? 'IN', c?.phone) as any;
  if (phone.error) return { error: phone.error as string };
  const details = {
    name: text(c?.name, 100), phone: phone.number, country_code: phone.dial, email: text(c?.email, 200), address: text(c?.address, 300),
    pincode: text(c?.pincode, 6), city: text(c?.city, 100), state: text(c?.state, 60),
  };
  if (!details.name || !details.address || !details.city || !STATES.includes(details.state) ||
    !/^[1-9]\d{5}$/.test(details.pincode) || (details.email && !EMAIL.test(details.email))) return { error: 'Please check your delivery details.' };
  return { details };
}

async function placeOrder(req: Request, body: any) {
  const account = await customerOf(req);
  if (!account) return fail('Please register or sign in to place your order.', 401);
  const [products, offers, settings] = await Promise.all([
    run(db.from('products').select('id, name, price, sizes, images').eq('active', true)),
    run(db.from('offers').select('id, name, product_a, product_b, price').eq('active', true)),
    run(db.from('settings').select('checkout_open').single()),
  ]);
  if (!settings.checkout_open) return fail('Online ordering is paused right now. Please check back soon.', 503);

  const shop = createPricing(products, offers);
  const { lines, error } = shop.check(body?.lines) as any;
  if (error) return fail(error, 409);
  const checked = readDelivery(body.customer);
  if (!checked.details) return fail(checked.error);
  const customer = checked.details;

  // Prices always come from the database, never from the browser.
  const q = shop.quote(lines);
  if (body.expectedTotal !== q.total) return fail('Prices have been updated. Refresh the page to see the new total.', 409);
  if (await tooMany('orders', customer.phone, 10)) return fail('Too many attempts. Please try again in an hour.', 429);

  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const orderNumber = 'PP-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => letters[n % letters.length]).join('');
  const m = mode();
  const paymentOrderId = m === 'demo'
    ? `demo_${crypto.randomUUID()}`
    : (await razorpay('/orders', { amount: q.total * 100, currency: 'INR', receipt: orderNumber })).id;
  await run(db.from('orders').insert({
    order_number: orderNumber, customer_id: account.id, is_test: m !== 'live', ...customer,
    items: lines.map((l: any) => {
      const p: any = shop.productById(l.id);
      return { ...l, name: p.name, price: p.price, image: p.images[0] ?? '' };
    }),
    subtotal: q.subtotal, offer_saving: q.offerSaving, total: q.total, payment_order_id: paymentOrderId,
  }));
  const { address, city, state, pincode, email } = customer;
  await run(db.from('customers').update({ address, city, state, pincode, email: email || account.email }).eq('id', account.id));
  return json({ orderNumber, paymentOrderId, total: q.total, mode: m, keyId: m === 'demo' ? null : env('RAZORPAY_KEY_ID') });
}

async function signUp(body: any) {
  if (text(body?.website, 10)) return json({ ok: true });
  const name = text(body?.name, 100);
  const phone = checkPhone(body?.country, body?.phone) as any;
  if (!name) return fail('Please enter your name.');
  if (phone.error) return fail(phone.error);
  if (badPassword(body?.password)) return fail('Choose a password of at least 8 characters.');
  // Registering at checkout also sends the delivery address. Signing up from the top of the page does not.
  let delivery = {};
  if (body.address !== undefined) {
    const checked = readDelivery(body);
    if (!checked.details) return fail(checked.error);
    const { email, address, city, state, pincode } = checked.details;
    delivery = { email, address, city, state, pincode };
  }
  const taken = () => fail('This mobile number already has an account. Please sign in.', 409);
  if (await run(db.from('customers').select('id').eq('country_code', phone.dial).eq('phone', phone.number).maybeSingle())) return taken();
  const { data, error } = await db.auth.admin.createUser({ email: loginName(phone), password: body.password, email_confirm: true });
  if (error) {
    if (error.code === 'email_exists') return taken();
    if (error.code === 'weak_password') return fail('That password is too easy to guess. Please choose another.');
    throw error;
  }
  const saved = await db.from('customers').insert({ id: data.user.id, name, country: body.country, country_code: phone.dial, phone: phone.number, ...delivery });
  if (saved.error) {
    await db.auth.admin.deleteUser(data.user.id);
    throw saved.error;
  }
  return json({ ok: true });
}

async function myAccount(req: Request) {
  const c = await customerOf(req);
  if (!c) return fail('Please sign in again.', 401);
  // Only what the customer may see. Private notes stay in the admin panel.
  const orders = await run(db.from('orders').select('order_number, created_at, status, status_times, is_test, items, total, tracking')
    .eq('customer_id', c.id).neq('status', 'pending').order('created_at', { ascending: false }).limit(50));
  return json({ profile: c, orders });
}

/** Lets the shop owner set a new password for a customer who has forgotten theirs. */
async function resetPassword(req: Request, body: any) {
  const user = await whoIs(req);
  const admin = user?.email && user.email_confirmed_at &&
    await run(db.from('admins').select('email').eq('email', user.email.toLowerCase()).maybeSingle());
  if (!admin) return fail('Not allowed', 403);
  if (badPassword(body?.password)) return fail('Use at least 8 characters.');
  const customer = await run(db.from('customers').select('id').eq('id', text(body?.id, 40)).maybeSingle());
  if (!customer) return fail('Customer not found', 404);
  const { error } = await db.auth.admin.updateUserById(customer.id, { password: body.password });
  if (error) return fail(error.code === 'weak_password' ? 'That password is too easy to guess.' : 'Could not change the password.');
  return json({ ok: true });
}

async function handle(req: Request, route: string) {
  if (req.method === 'GET' && route === 'status') {
    const s = await run(db.from('settings').select('checkout_open').single());
    return json({ open: s.checkout_open, mode: mode() });
  }
  if (req.method === 'GET' && route === 'account') return myAccount(req);
  if (req.method !== 'POST') return fail('Not found', 404);

  if (route === 'webhook') {
    const raw = await req.text();
    if (!(await signatureMatches(raw, req.headers.get('x-razorpay-signature') ?? '', env('RAZORPAY_WEBHOOK_SECRET')))) return fail('Bad signature');
    const event = JSON.parse(raw);
    const p = event?.payload?.payment?.entity;
    if (['payment.captured', 'payment.authorized'].includes(event?.event) && p?.id && p?.order_id) await settle(p.id, p.order_id);
    return json({ ok: true });
  }

  const body = await req.json().catch(() => null);
  if (route === 'order') return placeOrder(req, body);
  if (route === 'signup') return signUp(body);
  if (route === 'customer-password') return resetPassword(req, body);
  if (route === 'verify') {
    const [order, payment, signature] = [text(body?.razorpay_order_id, 80), text(body?.razorpay_payment_id, 80), text(body?.razorpay_signature, 80)];
    if (!(await signatureMatches(`${order}|${payment}`, signature, env('RAZORPAY_KEY_SECRET')))) return fail('Payment could not be verified');
    const paid = await settle(payment, order);
    return json({ paid }, paid ? 200 : 409);
  }
  if (route === 'demo-pay') {
    const id = text(body?.paymentOrderId, 80);
    if (mode() !== 'demo' || !id.startsWith('demo_')) return fail('Not available', 404);
    const order = await run(db.from('orders').select('id').eq('payment_order_id', id).eq('is_test', true).maybeSingle());
    if (!order) return fail('Order not found', 404);
    await run(db.rpc('mark_order_paid', { p_order: order.id, p_payment: `demo_pay_${order.id}`, p_method: 'dummy' }));
    return json({ paid: true });
  }
  if (route === 'inquiry') {
    if (text(body?.website, 10)) return json({ ok: true }); // hidden field that only bots fill in
    const row = {
      name: text(body?.name, 100), phone: text(body?.phone, 10), email: text(body?.email, 200),
      product_name: text(body?.product, 120), message: text(body?.message, 2000),
    };
    if (!row.name || !row.message || !PHONE.test(row.phone) || (row.email && !EMAIL.test(row.email))) return fail('Please check your name, mobile number and message.');
    if (await tooMany('inquiries', row.phone, 5)) return fail('We already have your messages and will get back to you.', 429);
    await run(db.from('inquiries').insert(row));
    return json({ ok: true });
  }
  return fail('Not found', 404);
}

Deno.serve(async (req) => {
  const route = new URL(req.url).pathname.split('/').pop() ?? '';
  try {
    return await handle(req, route);
  } catch (e) {
    console.error(route, e);
    return fail('Something went wrong on our side. Nothing has been charged. Please try again.', 502);
  }
});
