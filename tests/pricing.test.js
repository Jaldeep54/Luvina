import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPricing } from '../shop/pricing.js';
import { COUNTRIES, checkPhone } from '../shop/phones.js';
import { STATES, citiesOf } from '../shop/cities.js';

const sizes = [{ size: 'M', stock: null }, { size: 'L', stock: 2 }, { size: 'XL', stock: 0 }];
const products = [['bra', 999], ['brief', 899], ['yoga', 1899], ['cami', 1499]].map(([id, price]) => ({ id, name: id, price, sizes }));
const offers = [
  ['duo', 'bra', 'bra', 1699], ['move', 'yoga', 'brief', 1999], ['sleep', 'cami', 'bra', 2199], ['briefs', 'brief', 'brief', 1699],
].map(([id, product_a, product_b, price]) => ({ id, name: id, product_a, product_b, price }));
const shop = createPricing(products, offers);
const l = (id, qty = 1, size = 'M') => ({ id, qty, size });
const total = (...lines) => shop.quote(lines).total;

test('single pieces cost their price', () => assert.equal(total(l('bra')), 999));
test('two bras cost 1,699 in any sizes', () => assert.equal(total(l('bra'), l('bra', 1, 'L')), 1699));
test('three bras get one pair price', () => assert.equal(total(l('bra', 3)), 1699 + 999));
test('every offer is charged at its price', () => {
  for (const o of offers) assert.equal(total(l(o.product_a), l(o.product_b)), o.price, o.name);
});
test('the best mix of offers wins', () => {
  assert.equal(total(l('brief', 2), l('yoga')), 1999 + 899);
  assert.equal(total(l('bra', 2), l('cami', 2)), 2199 * 2);
});
test('offers that save nothing or use hidden products are ignored', () => {
  const s = createPricing(products, [{ id: 'x', name: 'x', product_a: 'bra', product_b: 'bra', price: 5000 }, { id: 'y', name: 'y', product_a: 'bra', product_b: 'gone', price: 1 }]);
  assert.equal(s.quote([l('bra', 2)]).total, 1998);
  assert.equal(s.hasOffers, false);
});
test('stock is respected, also across repeated lines', () => {
  assert.ok(shop.check([l('bra', 2, 'L')]).lines);
  assert.match(shop.check([l('bra', 2, 'L'), l('bra', 1, 'L')]).error, /Only 2 left/);
  assert.match(shop.check([l('bra', 1, 'XL')]).error, /sold out/);
});
test('tampered bags are refused', () => {
  for (const bad of [{ qty: 0 }, { qty: -1 }, { qty: 1.5 }, { qty: 99 }, { id: 'x' }, { size: 'XXL' }]) assert.ok(shop.check([{ ...l('bra'), ...bad }]).error);
  for (const bad of [[], null, 'x', [null]]) assert.ok(shop.check(bad).error);
});
test('price notes', () => {
  assert.equal(shop.offerText('bra'), 'or ₹1,699 for 2');
  assert.equal(shop.offerText('cami'), 'or ₹2,199 with bra');
});
test('ten offers on a full bag are still quick', () => {
  const many = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, name: `${i}`, product_a: products[i % 4].id, product_b: products[(i * 3) % 4].id, price: 1000 + i }));
  const t = performance.now();
  createPricing(products, many).quote(products.map((p) => l(p.id, 5)));
  assert.ok(performance.now() - t < 1500, `${performance.now() - t}ms`);
});
test('the server uses the same shared files as the website', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  for (const f of ['pricing.js', 'phones.js']) assert.equal(read(`../supabase/functions/store/${f}`), read(`../shop/${f}`), f);
});
test('mobile numbers must fit their country', () => {
  assert.deepEqual(checkPhone('IN', '98765 43210'), { dial: '91', number: '9876543210' });
  assert.deepEqual(checkPhone('AE', '0501234567'), { dial: '971', number: '501234567' });
  for (const [iso, n] of [['IN', '987654321'], ['IN', '1234567890'], ['AE', '9876543210'], ['SG', '9876543210'], ['ZZ', '9876543210'], ['IN', undefined]])
    assert.ok(checkPhone(iso, n).error, `${iso} ${n}`);
  assert.equal(COUNTRIES.get('IN').dial, '91');
});
test('every state has cities, and the server knows the same states', () => {
  const server = readFileSync(new URL('../supabase/functions/store/index.ts', import.meta.url), 'utf8');
  for (const s of STATES) {
    assert.ok(citiesOf(s).length > 0, s);
    assert.ok(server.includes(s), s);
  }
  assert.ok(citiesOf('Gujarat').includes('Surat'));
  assert.deepEqual(citiesOf('Nowhere'), []);
});
