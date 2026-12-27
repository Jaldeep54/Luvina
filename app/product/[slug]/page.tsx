import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/ui";
import { OFFERS, fullPrice, imageOf, productById, productBySlug, type Shade } from "@/lib/catalog";
import { rupees, siteUrl } from "@/lib/site";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ shade?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = productBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.line,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: p.name, description: p.line, images: [imageOf(p, p.shades[0])] },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const p = productBySlug((await params).slug);
  if (!p) notFound();
  const wanted = (await searchParams).shade;
  const shade: Shade = p.shades.find((s) => s === wanted) ?? p.shades[0];
  const combos = OFFERS.filter((o) => o.featured && o.items.includes(p.id));
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    image: p.shades.map((s) => siteUrl + imageOf(p, s)),
    brand: { "@type": "Brand", name: "LUVINA" },
    offers: { "@type": "Offer", price: p.price, priceCurrency: "INR", url: `${siteUrl}/product/${p.slug}` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <ProductView product={p} initialShade={shade} />
      {combos.length > 0 && (
        <section className="with">
          <h2>Costs less together</h2>
          <div>
            {combos.map((o) => {
              const other = productById(o.items.find((id) => id !== p.id) ?? p.id)!;
              return (
                <Link key={o.id} href={`/combos#${o.id}`}>
                  <Image src={imageOf(other, other.shades[1])} alt="" width={120} height={150} />
                  <span>
                    <strong>{o.name}</strong>
                    <span>{o.line}</span>
                    <span>
                      {rupees(o.price)} <s className="quiet">{rupees(fullPrice(o))}</s>
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
