import Image from "next/image";
import Link from "next/link";
import { FitFinder, Hero, ProductCard } from "@/components/ui";
import { OFFERS, PRODUCTS, fullPrice, imageOf, productById } from "@/lib/catalog";
import { rupees, site } from "@/lib/site";

export default function Home() {
  return (
    <>
      <Hero />

      <section className="four">
        <div className="four-head">
          <h2>
            The first <em>four.</em>
          </h2>
          <p>Four pieces to start with, each built to be worn every day. Tap a shade to see it.</p>
          <Link href="/shop" className="link">
            Shop all pieces
          </Link>
        </div>
        <div className="four-grid">
          {PRODUCTS.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <section className="pairs">
        <div className="pairs-head">
          <h2>
            Two is the <em>new one.</em>
          </h2>
          <p>Put the right two pieces in your bag and the lower price applies by itself. Mix any sizes and shades.</p>
        </div>
        <ul>
          {OFFERS.filter((o) => o.featured).map((o) => (
            <li key={o.id}>
              <Link href={`/combos#${o.id}`}>
                <span className="pair-imgs" aria-hidden>
                  {o.items.map((id, i) => {
                    const p = productById(id)!;
                    return <Image key={i} src={imageOf(p, p.shades[o.items.indexOf(id) === i ? 0 : 1])} alt="" width={132} height={165} />;
                  })}
                </span>
                <span className="pair-text">
                  <strong>{o.name}</strong>
                  <span>{o.line}</span>
                </span>
                <span className="pair-price">
                  <span>{rupees(o.price)}</span>
                  <span className="small">You save {rupees(fullPrice(o) - o.price)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="fit-home">
        <div>
          <h2>
            Know your size <em>before</em> you order.
          </h2>
          <p>
            Four measurements and a soft tape. If it still isn’t right, we exchange unworn pieces free within{" "}
            {site.exchangeDays} days.
          </p>
          <Link href="/size-guide" className="link">
            See the full size chart
          </Link>
        </div>
        <FitFinder />
      </section>

      <section className="box">
        <div className="label" role="img" aria-label="A plain shipping label. The contents line is blank.">
          <div>
            <span>To</span>
            <b>You</b>
          </div>
          <div>
            <span>Contents</span>
            <b className="blank" />
          </div>
          <div className="bars" />
        </div>
        <div>
          <h2>
            Nobody else <em>needs to know.</em>
          </h2>
          <p>
            Your order arrives in a plain outer box with no product names on it. Inside is a frosted pouch you can keep
            and use again.
          </p>
          <Link href="/policies/shipping" className="link">
            How we ship
          </Link>
        </div>
      </section>
    </>
  );
}
