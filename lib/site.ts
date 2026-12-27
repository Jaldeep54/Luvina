/**
 * Store-wide settings. Most day-to-day changes happen here or in catalog.ts.
 */
export const site = {
  name: "LUVINA",
  tagline: "Own your grace.",
  description:
    "Wire-free comfort, quiet sculpting and buttery stretch, cut for Indian bodies and made for Indian summers.",

  /** Orders at or above this subtotal ship free (rupees). */
  freeShippingFrom: 1499,
  /** CHECK BEFORE LAUNCH: delivery charge below the free-shipping amount. */
  shippingFee: 79,
  /** Taken off when the customer pays by UPI. */
  upiDiscount: 100,
  /** Most pieces allowed in one order. */
  maxItems: 20,

  deliveryEstimate: "2–4 days",
  exchangeDays: 7,

  /** FILL IN BEFORE LAUNCH. Empty values are hidden on the site. */
  contact: {
    email: "",
    phone: "",
    /** Digits only with country code, e.g. 919876543210 */
    whatsapp: "",
    /** Registered business name and address, shown in the footer. */
    business: "",
  },

  /** Set to false once real product photographs are in public/images. */
  imagesAreRenderings: true,
};

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
