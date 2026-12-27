import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLines, quote, type Line } from "../lib/pricing.ts";
import { findSize } from "../lib/sizes.ts";
import { PRODUCTS, OFFERS, fullPrice, imageOf, fabricOf } from "../lib/catalog.ts";
import { site } from "../lib/site.ts";
import { existsSync } from "node:fs";

const l = (productId: string, qty = 1, size: Line["size"] = "M"): Line => ({ productId, qty, size, shade: "kajal" });

test("one bra pays full price plus delivery", () => {
  assert.equal(quote([l("bra")]).total, 999 + site.shippingFee);
});
test("two bras cost 1,699 even in different sizes, and ship free", () => {
  const q = quote([l("bra", 1, "S"), l("bra", 1, "L")]);
  assert.equal(q.total, 1699);
  assert.equal(q.shipping, 0);
});
test("three bras get one pair price", () => assert.equal(quote([l("bra", 3)]).total, 1699 + 999));
test("each combo is charged at its advertised price", () => {
  for (const o of OFFERS) {
    assert.equal(quote(o.items.map((id) => l(id))).total, o.price, o.name);
    assert.ok(o.price < fullPrice(o));
  }
});
test("the bag picks the mix that saves the most", () => {
  // Brief + yoga saves 799, so it must win over a brief pair (99).
  assert.equal(quote([l("brief", 2), l("yoga")]).total, 1999 + 899);
  // Two sleep pairs (598) beat one bra duo (299).
  assert.equal(quote([l("bra", 2), l("cami", 2)]).total, 2199 * 2);
});
test("UPI takes off 100 once, and does not remove free delivery", () => {
  assert.equal(quote([l("cami")], "upi").total, 1399);
  assert.equal(quote([l("cami")], "card").total, 1499);
});
test("an empty bag costs nothing", () => assert.equal(quote([], "upi").total, 0));
test("a full bag is still quick to price", () => {
  const t = performance.now();
  quote([l("bra", 5), l("brief", 5), l("yoga", 5), l("cami", 5)]);
  assert.ok(performance.now() - t < 100);
});
test("tampered bags are rejected", () => {
  const ok = { productId: "bra", shade: "clay", size: "M", qty: 1 };
  assert.ok(parseLines([ok]));
  for (const bad of [{ qty: 0 }, { qty: -1 }, { qty: 1.5 }, { qty: 999 }, { productId: "x" }, { shade: "mulberry" }, { shade: "toString" }, { size: "XXL" }])
    assert.equal(parseLines([{ ...ok, ...bad }]), null, JSON.stringify(bad));
  assert.equal(parseLines([]), null);
  assert.equal(parseLines("x"), null);
});
test("fit finder takes the larger size when measurements disagree", () => {
  assert.deepEqual(findSize({ underbust: 31, bust: 37 }, ["underbust", "bust"]), { kind: "size", size: "L", between: true });
  assert.equal(findSize({ waist: 40, hip: 40 }, ["waist", "hip"]).kind, "above");
  assert.equal(findSize({ waist: 30 }, ["waist", "hip"]).kind, "empty");
});
test("every shade has its images", () => {
  for (const p of PRODUCTS) for (const s of p.shades) for (const f of [imageOf(p, s), fabricOf(p, s)]) assert.ok(existsSync(`public${f}`), f);
});
