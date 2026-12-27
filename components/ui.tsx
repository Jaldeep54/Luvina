"use client";
import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import {
  CATEGORIES,
  SHADES,
  SIZES,
  imageOf,
  fabricOf,
  fullPrice,
  pairOffer,
  productById,
  type Offer,
  type Product,
  type Shade,
  type Size,
} from "@/lib/catalog";
import { rupees, site } from "@/lib/site";
import { MEASURES, findSize, type FitResult, type Measure } from "@/lib/sizes";
import { useBag } from "./bag";

const altFor = (p: Product, s: Shade) => `${p.name} in ${SHADES[s].name}`;

export function ShadePicker({
  shades,
  value,
  onChange,
  label,
}: {
  shades: Shade[];
  value: Shade;
  onChange: (s: Shade) => void;
  label: string;
}) {
  const name = useId();
  return (
    <fieldset className="shades">
      <legend className="sr">{label}</legend>
      {shades.map((s) => (
        <label key={s} style={{ "--shade": SHADES[s].hex } as React.CSSProperties} title={SHADES[s].name}>
          <input type="radio" name={name} checked={s === value} onChange={() => onChange(s)} />
          <span className="sr">{SHADES[s].name}</span>
        </label>
      ))}
    </fieldset>
  );
}

/* ---------- Hero: choosing a shade re-dresses the whole screen ---------- */
const HERO: Shade[] = ["mulberry", "cocoa", "clay", "blush", "ivory", "kajal"];
export function Hero() {
  const [shade, setShade] = useState<Shade>("mulberry");
  const [seen, setSeen] = useState<Shade[]>(["mulberry"]);
  const pick = (s: Shade) => {
    setSeen((x) => (x.includes(s) ? x : [...x, s]));
    setShade(s);
  };
  return (
    <section className={`hero ${SHADES[shade].dark ? "on-dark" : "on-light"}`}>
      {seen.map((s) => (
        <Image
          key={s}
          src={`/images/satin-${s}.webp`}
          alt=""
          fill
          sizes="(max-aspect-ratio: 3/2) 160vh, 100vw"
          priority={s === "mulberry"}
          className={s === shade ? "drape show" : "drape"}
        />
      ))}
      <h1>
        Own your <em>grace.</em>
      </h1>
      <div className="hero-foot">
        <div>
          <p className="hero-line">{site.description}</p>
          <div className="row">
            <Link href="/shop" className="btn hero-btn">
              Shop all pieces
            </Link>
            <Link href="/combos" className="link">
              Two for ₹1,699
            </Link>
          </div>
        </div>
        <div className="hero-shades">
          <p>
            Try it in <strong>{SHADES[shade].name}</strong>
          </p>
          <ShadePicker shades={HERO} value={shade} onChange={pick} label="Change the satin shade" />
        </div>
      </div>
    </section>
  );
}

/* ---------- Product card ---------- */
export function ProductCard({ product: p, priority }: { product: Product; priority?: boolean }) {
  const [shade, setShade] = useState(p.shades[0]);
  const pair = pairOffer(p.id);
  return (
    <article className="card">
      <Link href={`/product/${p.slug}?shade=${shade}`} className="card-img">
        <Image src={imageOf(p, shade)} alt={altFor(p, shade)} fill sizes="(min-width: 900px) 34vw, 50vw" priority={priority} />
      </Link>
      <div className="card-text">
        <h3>
          <Link href={`/product/${p.slug}?shade=${shade}`}>{p.name}</Link>
        </h3>
        <p className="price">
          {rupees(p.price)}
          {pair && <span className="quiet"> or {rupees(pair.price)} for two</span>}
        </p>
        <ShadePicker shades={p.shades} value={shade} onChange={setShade} label={`Shade for ${p.name}`} />
      </div>
    </article>
  );
}

/* ---------- Shop with category filter ---------- */
export function ShopGrid({ products, initial }: { products: Product[]; initial: string }) {
  const [cat, setCat] = useState(initial);
  const shown = products.filter((p) => cat === "All" || p.category === cat);
  const pick = (c: string) => {
    setCat(c);
    window.history.replaceState(null, "", c === "All" ? "/shop" : `/shop?category=${c}`);
  };
  return (
    <>
      <div className="filters" role="group" aria-label="Filter by category">
        {["All", ...CATEGORIES].map((c) => (
          <button key={c} aria-pressed={c === cat} onClick={() => pick(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="grid-shop">
        {shown.map((p, i) => (
          <ProductCard key={p.id} product={p} priority={i < 2} />
        ))}
      </div>
    </>
  );
}

/* ---------- Product page ---------- */
export function ProductView({ product: p, initialShade }: { product: Product; initialShade: Shade }) {
  const { add } = useBag();
  const [shade, setShade] = useState(initialShade);
  const [size, setSize] = useState<Size | null>(null);
  const [error, setError] = useState("");
  const pair = pairOffer(p.id);
  const name = useId();

  const put = (qty: number) => {
    if (!size) {
      setError("Choose a size first.");
      document.getElementById("sizes")?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setError(add([{ productId: p.id, shade, size, qty }]) ? "" : `An order can hold up to ${site.maxItems} pieces.`);
  };

  return (
    <div className="pdp">
      <div className="pdp-img">
        <div className="frame">
          <Image src={imageOf(p, shade)} alt={altFor(p, shade)} fill sizes="(min-width: 900px) 55vw, 100vw" priority />
        </div>
        <div className="frame swatch">
          <Image src={fabricOf(p, shade)} alt={`Close view of the ${SHADES[shade].name} fabric`} fill sizes="(min-width: 900px) 55vw, 100vw" />
        </div>
        {site.imagesAreRenderings && <p className="quiet small">Digital renderings. The finished piece may differ slightly in tone.</p>}
      </div>
      <div className="pdp-buy">
        <h1>{p.name.replaceAll("-", "\u2011")}</h1>
        <p className="lead">{p.line}</p>
        <p className="pdp-price">
          {rupees(p.price)} <span className="quiet small">inclusive of all taxes</span>
        </p>

        <div className="field">
          <p>
            Shade: <strong>{SHADES[shade].name}</strong>
          </p>
          <ShadePicker shades={p.shades} value={shade} onChange={setShade} label="Shade" />
        </div>

        <div className="field" id="sizes">
          <p className="split">
            <span>Size{size && <>: <strong>{size}</strong></>}</span>
            <a href="#fit" className="link" onClick={() => document.getElementById("fit")?.setAttribute("open", "")}>
              Find my size
            </a>
          </p>
          <fieldset className="sizes">
            <legend className="sr">Size</legend>
            {SIZES.map((s) => (
              <label key={s}>
                <input
                  type="radio"
                  name={name}
                  checked={size === s}
                  onChange={() => {
                    setSize(s);
                    setError("");
                  }}
                />
                <span>{s}</span>
              </label>
            ))}
          </fieldset>
        </div>

        <p className="error" role="alert">
          {error}
        </p>
        <button className="btn wide" onClick={() => put(1)}>
          Add to bag
        </button>
        {pair && (
          <button className="btn wide line" onClick={() => put(2)}>
            Add two for {rupees(pair.price)}
          </button>
        )}

        <p className="pdp-desc">{p.description}</p>
        <ul className="plain-list">
          {p.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <details id="fit">
          <summary>Find my size</summary>
          <FitFinder fit={p.fit} onUse={(s) => setSize(s)} />
        </details>
        <details>
          <summary>Shipping and exchange</summary>
          <p>
            Arrives in {site.deliveryEstimate}, in a plain box with no product names on it. Free over{" "}
            {rupees(site.freeShippingFrom)}, otherwise {rupees(site.shippingFee)}.
          </p>
          <p>Wrong size? Exchange unworn pieces free within {site.exchangeDays} days.</p>
        </details>
      </div>
    </div>
  );
}

/* ---------- Combo ---------- */
export function ComboCard({ offer }: { offer: Offer }) {
  const { add } = useBag();
  const [picks, setPicks] = useState(() =>
    offer.items.map((id, i) => {
      const p = productById(id)!;
      return { productId: id, shade: p.shades[offer.items.indexOf(id) === i ? 0 : 1], size: "" as Size | "" };
    }),
  );
  const [error, setError] = useState("");
  const set = (i: number, change: Partial<(typeof picks)[number]>) => {
    setError("");
    setPicks((all) => all.map((x, j) => (j === i ? { ...x, ...change } : x)));
  };
  const submit = () => {
    if (picks.some((x) => !x.size)) return setError("Choose a size for each piece.");
    if (!add(picks as { productId: string; shade: Shade; size: Size }[]))
      setError(`An order can hold up to ${site.maxItems} pieces.`);
  };
  return (
    <section className="combo" id={offer.id}>
      <div className="combo-imgs">
        {picks.map((x, i) => {
          const p = productById(x.productId)!;
          return (
            <div key={i}>
              <Image src={imageOf(p, x.shade)} alt={altFor(p, x.shade)} fill sizes="(min-width: 900px) 28vw, 50vw" />
            </div>
          );
        })}
      </div>
      <div className="combo-form">
        <h2>{offer.name}</h2>
        <p>{offer.line}</p>
        <p className="pdp-price">
          {rupees(offer.price)} <s className="quiet">{rupees(fullPrice(offer))}</s>
        </p>
        {picks.map((x, i) => {
          const p = productById(x.productId)!;
          return (
            <div className="combo-piece" key={i}>
              <p>{p.name}</p>
              <ShadePicker shades={p.shades} value={x.shade} onChange={(shade) => set(i, { shade })} label={`Shade for piece ${i + 1}, ${p.name}`} />
              <select value={x.size} onChange={(e) => set(i, { size: e.target.value as Size })} aria-label={`Size for piece ${i + 1}, ${p.name}`}>
                <option value="">Size</option>
                {SIZES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          );
        })}
        <p className="error" role="alert">
          {error}
        </p>
        <button className="btn wide" onClick={submit}>
          Add both to bag
        </button>
      </div>
    </section>
  );
}

/* ---------- Fit finder ---------- */
const NEEDS: Record<Product["fit"], Measure[]> = {
  top: ["underbust", "bust"],
  bottom: ["waist", "hip"],
  set: ["underbust", "bust", "waist", "hip"],
};
export function FitFinder({ fit = "set", onUse }: { fit?: Product["fit"]; onUse?: (s: Size) => void }) {
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const [raw, setRaw] = useState<Partial<Record<Measure, string>>>({});
  const keys = NEEDS[fit];
  const id = useId();
  const inches = Object.fromEntries(
    keys.map((k) => [k, (parseFloat(raw[k] ?? "") || 0) / (unit === "cm" ? 2.54 : 1)]),
  ) as Record<Measure, number>;

  const say = (r: FitResult) => (r.kind === "size" ? r.size : r.kind === "above" ? "Above XL" : "–");
  const result = findSize(inches, keys);
  const top = findSize(inches, NEEDS.top);
  const bottom = findSize(inches, NEEDS.bottom);

  return (
    <div className="fit">
      <div className="fit-units" role="group" aria-label="Units">
        {(["in", "cm"] as const).map((u) => (
          <button key={u} aria-pressed={u === unit} onClick={() => setUnit(u)}>
            {u === "in" ? "Inches" : "Centimetres"}
          </button>
        ))}
      </div>
      <div className="fit-inputs">
        {MEASURES.filter((m) => keys.includes(m.key)).map((m) => (
          <div key={m.key}>
            <label htmlFor={id + m.key}>{m.label}</label>
            <input
              id={id + m.key}
              inputMode="decimal"
              autoComplete="off"
              placeholder={unit}
              value={raw[m.key] ?? ""}
              onChange={(e) => setRaw({ ...raw, [m.key]: e.target.value.replace(/[^\d.]/g, "") })}
              aria-describedby={id + m.key + "h"}
            />
            <p className="quiet small" id={id + m.key + "h"}>
              {m.how}
            </p>
          </div>
        ))}
      </div>
      <div className="fit-out" aria-live="polite">
        {fit === "set" && !onUse ? (
          <>
            <p>
              Bra <strong>{say(top)}</strong>
            </p>
            <p>
              Brief <strong>{say(bottom)}</strong>
            </p>
            <p>
              Sets <strong>{say(result)}</strong>
            </p>
          </>
        ) : (
          <>
            <p>
              Your size <strong>{say(result)}</strong>
            </p>
            {result.kind === "size" && onUse && (
              <button className="btn line" onClick={() => onUse(result.size)}>
                Use {result.size}
              </button>
            )}
          </>
        )}
      </div>
      {result.kind === "size" && result.between && (
        <p className="quiet small">Your measurements fall across two sizes, so we suggest the roomier one.</p>
      )}
      {[result, top, bottom].some((r) => r.kind === "above") && (
        <p className="quiet small">One of these measurements is beyond our current XL, so it is unlikely to fit comfortably.</p>
      )}
    </div>
  );
}
