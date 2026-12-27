import type { Metadata } from "next";
import { ShopGrid } from "@/components/ui";
import { CATEGORIES, PRODUCTS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Wire-free bras, sculpting briefs, yoga sets and satin sleepwear from LUVINA.",
  alternates: { canonical: "/shop" },
};

export default async function Shop({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const initial = CATEGORIES.find((c) => c === category) ?? "All";
  return (
    <div className="page">
      <h1>Every piece</h1>
      <ShopGrid key={initial} products={PRODUCTS} initial={initial} />
    </div>
  );
}
