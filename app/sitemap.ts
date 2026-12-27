import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/catalog";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/shop", "/combos", "/size-guide", "/policies/shipping", "/policies/exchange", ...PRODUCTS.map((p) => `/product/${p.slug}`)].map(
    (path) => ({ url: siteUrl + path }),
  );
}
