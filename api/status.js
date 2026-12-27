import { checkoutReady } from './_lib/orders.js';

export const GET = () => Response.json({ open: checkoutReady() }, { headers: { 'cache-control': 'no-store' } });
