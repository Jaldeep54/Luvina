# Poise & Plush

The Poise & Plush online store: one page (`index.html`), with offer pricing, Razorpay payments and orders saved in Supabase.

## Put it online

In Vercel choose **Add New > Project**, pick this repository and press **Deploy**. Leave the settings as they are. The bag and offers work straight away. Checkout says "Opening soon" until ordering is turned on.

## Turn on ordering

1. **Supabase:** create a project, open **SQL Editor**, paste in `supabase/migrations/0001_orders.sql` and press **Run**.
2. **Razorpay:** create an account, complete KYC and copy the **Test mode** keys.
3. **Vercel > Settings > Environment Variables:** add the names listed in `.env.example` with your own values, then redeploy.
4. **Razorpay > Webhooks:** add `https://YOUR-DOMAIN/api/webhook`. Select `payment.authorized` and `payment.captured`, and use the same secret as `RAZORPAY_WEBHOOK_SECRET`.
5. Place a test order and check that it shows as `paid` in the Supabase `orders` table. Then switch to live keys.

Never put keys in this repository. It is public.

Pack only orders marked `paid`. `pending` means not paid. If `note` is filled in, review that order first.
In `items`, p1 is the bra, p2 the brief, p3 the yoga set and p4 the camisole set.

## Before launch

- [ ] Replace the stock photos with photos of your own products.
- [ ] Replace the three cards marked "Sample review" with real reviews.
- [ ] Confirm the delivery charge below ₹1,499 (`shippingFee`, now ₹79) in `shop/catalog.js`.
- [ ] Add contact details, a size chart, full policies and refund terms.

## Where to change things

| What | File |
| --- | --- |
| Prices, products, offers, delivery charge | `shop/catalog.js` |
| Logo files | `assets/` |
| Page text, layout, colours, photos | `index.html` |

If you change a combo price, change it in both files. `npm test` checks that they match.
