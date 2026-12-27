# LUVINA

Online store for LUVINA innerwear, shapewear and athleisure. Built with Next.js, with Razorpay for payments and Supabase for orders.

## Put it online

1. In Vercel, choose **Add New > Project**, pick this repository and press **Deploy**. No settings need changing.
2. The whole store can be browsed straight away. Checkout says "Online ordering opens soon" until the next section is done.

## Turn on ordering

1. **Supabase:** create a project. Open **SQL Editor**, paste in `supabase/migrations/0001_orders.sql` and press **Run**.
2. **Razorpay:** create an account and complete KYC. Start with **Test mode** keys.
3. **Vercel > Settings > Environment Variables:** add the names listed in `.env.example` with your own values.
4. **Razorpay > Webhooks:** add `https://YOUR-DOMAIN/api/razorpay/webhook`. Select `payment.authorized` and `payment.captured`, and use the same secret as `RAZORPAY_WEBHOOK_SECRET`.
5. Redeploy in Vercel and place a test order. Check that it shows as `paid` in the Supabase `orders` table, then switch to live keys.

Never put keys in this repository. It is public.

New orders appear in Supabase under **Table Editor > orders**. Pack the ones marked `paid`. A `pending` order has not been paid for. If `note` is filled in, review that order before sending it.

## Before you launch

- [ ] Replace the renderings in `public/images` with real photographs, keeping the same file names. Then set `imagesAreRenderings` to `false` in `lib/site.ts`.
- [ ] Fill in contact details and the business name and address in `lib/site.ts`.
- [ ] Confirm the delivery charge (`shippingFee`, now ₹79) in `lib/site.ts`.
- [ ] Match the size chart in `lib/sizes.ts` to your factory's measurements.
- [ ] Confirm shades, fabrics and descriptions in `lib/catalog.ts`.
- [ ] Have the policies in `app/policies/[slug]/page.tsx` reviewed, and add refund and cancellation terms.
- [ ] Add the product declarations Indian online sellers must show, such as country of origin and manufacturer details.

## Where to change things

| What | File |
| --- | --- |
| Products, prices, shades, combos | `lib/catalog.ts` |
| Shipping, UPI discount, contact details | `lib/site.ts` |
| Size chart | `lib/sizes.ts` |
| Colours, type, layout | `app/globals.css` |

## For developers

Needs Node 22.18 or newer.

```
npm install
npm run dev
npm test
npm run build
```

Prices are worked out only in `lib/pricing.ts`. The bag uses it for display and the server runs it again before charging, so a price changed in the browser is refused.
