# Poise & Plush

The Poise & Plush online store.

- **Shop:** https://poiseandplush.vercel.app
- **Admin panel:** https://poiseandplush.vercel.app/admin/

Every change pushed to `main` goes live on Vercel by itself. Products, stock, orders, inquiries, offers and settings are kept in Supabase and managed in the admin panel, so everyday changes need no code.

## Create the admin login (once)

1. Open the Supabase project and go to **Authentication > Users**.
2. Press **Add user > Create new user**.
3. Use the email `poiseandplush@gmail.com`, choose a strong password, and keep **Auto Confirm User** ticked.
4. Sign in at `/admin/`.

Only emails in the `admins` table can manage the store. To add someone, create their user as above, then run this in the **SQL Editor**: `insert into admins (email) values ('name@example.com');`

It is also wise to turn off new sign-ups in the Supabase authentication settings.

## Customer accounts

Every order needs an account. At checkout, a new customer registers with their delivery details and a password, then pays. A returning customer signs in and goes straight to payment. Mobile numbers are not verified by SMS, so an account only ever shows orders placed while signed in to it.

If a customer forgets their password, open **Customers** in the admin panel, call them on their number to be sure it is them, and set a new one.

Customers follow their orders under **My account > Orders**. The status and tracking number there come straight from the order in the admin panel.

## Home page banner

Change it under **Settings > Home page banner**: a picture, or an MP4 or WebM video of up to 50 MB. Keep videos short and small, because every visitor downloads them.

## Payments

Until Razorpay keys are added, checkout uses a dummy payment screen. It is labelled as a test, takes no money, and its orders are marked **Test** in the admin panel.

To connect Razorpay:

1. In Razorpay, create **Test mode** API keys.
2. In Supabase, open **Edge Functions > Secrets** and add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. In Razorpay, open **Webhooks** and add `https://poiseandplush.vercel.app/api/webhook` with the events `payment.authorized` and `payment.captured`. Make up a long secret, and save the same one in Supabase as `RAZORPAY_WEBHOOK_SECRET`.
4. Place a test order. When Razorpay approves the account, replace the test keys with the live ones (`rzp_live_...`). Real orders start then.

Never put keys in this repository. It is public.

## Where things are

| What | Where |
| --- | --- |
| Shop page | `index.html` |
| Prices, offers and bag rules | `shop/pricing.js` |
| States and cities, phone number lengths | `shop/cities.js`, `shop/phones.js` |
| Admin panel | `admin/` |
| Orders, payments, inquiries on the server | `supabase/functions/store/` |
| Database setup | `supabase/migrations/` |

`pricing.js` and `phones.js` exist in both `shop/` and `supabase/functions/store/` and must stay identical. `npm test` checks this. After changing anything in `supabase/functions/store`, deploy the `store` function again.

An early design is kept on the `claude-version` branch.

City names: indian-cities-json (MIT) and [GeoNames](https://www.geonames.org) (CC BY 4.0). Phone lengths: libphonenumber (Apache 2.0).
