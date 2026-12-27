import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLines, quote } from '../shop/pricing.js';
import { OFFERS, STORE, fullPrice } from '../shop/catalog.js';

const l = (id, qty = 1, size = 'M') => ({ id, qty, size });

test('one bra pays full price plus delivery', () => assert.equal(quote([l('p1')]).total, 999 + STORE.shippingFee));
test('two bras cost 1,699 in any sizes and ship free', () => assert.equal(quote([l('p1', 1, 'S'), l('p1', 1, 'L')]).total, 1699));
test('three bras get one pair price', () => assert.equal(quote([l('p1', 3)]).total, 1699 + 999));
test('every offer is charged at its price', () => {
  for (const o of OFFERS) assert.equal(quote(o.items.map((id) => l(id))).total, o.price, o.name);
});
test('the page shows the same combo prices and savings', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const o of OFFERS.filter((x) => x.id.startsWith('combo'))) {
    const at = html.indexOf(`addComboToCart('${o.id}'`);
    const card = html.slice(html.lastIndexOf('<!-- Combo', at), at);
    assert.ok(card.includes(`₹${o.price.toLocaleString('en-IN')}`) && card.includes(`Save ₹${fullPrice(o) - o.price}`), o.name);
  }
});
test('the best mix of offers wins', () => {
  assert.equal(quote([l('p2', 2), l('p3')]).total, 1999 + 899);
  assert.equal(quote([l('p1', 2), l('p4', 2)]).total, 2199 * 2);
});
test('UPI takes off 100 once and keeps free delivery', () => assert.equal(quote([l('p4')], true).total, 1399));
test('an empty bag costs nothing', () => assert.equal(quote([], true).total, 0));
test('tampered bags are refused', () => {
  assert.ok(parseLines([l('p1')]));
  for (const bad of [{ qty: 0 }, { qty: -1 }, { qty: 1.5 }, { qty: 99 }, { id: 'x' }, { size: 'XXL' }]) assert.equal(parseLines([{ ...l('p1'), ...bad }]), null);
  assert.equal(parseLines([]), null);
  assert.equal(parseLines([null]), null);
});
