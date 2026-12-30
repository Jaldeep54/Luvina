import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

async function read(path) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY } });
  if (!r.ok) throw new Error(`Could not load ${path}`);
  return r.json();
}

/** Products, offers and settings, as saved in the admin panel. */
export async function loadShop() {
  const [products, offers, [settings]] = await Promise.all([
    read('products?select=*&active=is.true&order=sort,created_at'),
    read('offers?select=id,name,product_a,product_b,price&active=is.true'),
    read('settings?select=*'),
  ]);
  return { products, offers, settings };
}
