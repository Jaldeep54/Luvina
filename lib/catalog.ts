/**
 * Everything LUVINA sells. Edit names, prices, shades and combos here.
 * Images are looked up as public/images/<image>-<shade>.webp
 */
export const SHADES = {
  ivory: { name: "Ivory", hex: "#E6DACA", dark: false },
  blush: { name: "Blush", hex: "#D8AA9B", dark: false },
  clay: { name: "Clay", hex: "#A8674E", dark: true },
  cocoa: { name: "Cocoa", hex: "#613A2C", dark: true },
  mulberry: { name: "Mulberry", hex: "#6E2039", dark: true },
  kajal: { name: "Kajal", hex: "#2A2327", dark: true },
} as const;
export type Shade = keyof typeof SHADES;

export const SIZES = ["XS", "S", "M", "L", "XL"] as const;
export type Size = (typeof SIZES)[number];

export const CATEGORIES = ["Innerwear", "Shapewear", "Athleisure"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: Category;
  price: number;
  image: string;
  shades: Shade[];
  line: string;
  description: string;
  details: string[];
  /** Which measurements decide the size. */
  fit: "top" | "bottom" | "set";
};

export const PRODUCTS: Product[] = [
  {
    id: "bra",
    slug: "seamless-wire-free-bra",
    name: "Seamless Wire-Free Bra",
    category: "Innerwear",
    price: 999,
    image: "bra",
    shades: ["clay", "blush", "cocoa", "ivory", "kajal"],
    line: "Second-skin modal blend that disappears under kurtas and tees.",
    description:
      "No wires, no ridges, nothing to adjust at four in the afternoon. A soft modal blend with a ribbed underband that holds without digging in.",
    details: ["Wire-free", "Modal blend", "Ribbed underband", "Seamless under fitted tops"],
    fit: "top",
  },
  {
    id: "brief",
    slug: "high-waist-sculpting-brief",
    name: "High-Waist Sculpting Brief",
    category: "Shapewear",
    price: 899,
    image: "brief",
    shades: ["blush", "clay", "cocoa", "kajal"],
    line: "Quiet smoothing with an anti-roll silicone waistband.",
    description:
      "Light, even hold from waist to hip, for sarees, fitted kurtas and dresses. The silicone-lined waistband is there to stop it rolling when you sit.",
    details: ["High waist", "Anti-roll silicone waistband", "Light everyday hold", "Smooth front panel"],
    fit: "bottom",
  },
  {
    id: "yoga",
    slug: "buttery-stretch-yoga-set",
    name: "Buttery Stretch Yoga Set",
    category: "Athleisure",
    price: 1899,
    image: "yoga",
    shades: ["mulberry", "clay", "kajal"],
    line: "Four-way stretch for the studio and for summer heat.",
    description:
      "A scoop-neck bra and full-length leggings in one breathable fabric that stretches four ways and springs back. Squat-proof, with a wide waistband that stays up.",
    details: ["Bra and leggings", "Four-way stretch", "Squat-proof", "Wide high waistband"],
    fit: "set",
  },
  {
    id: "cami",
    slug: "lace-trim-satin-camisole-set",
    name: "Lace-Trim Satin Camisole Set",
    category: "Innerwear",
    price: 1499,
    image: "cami",
    shades: ["mulberry", "blush", "ivory", "kajal"],
    line: "A cool, fluid drape for lounging and sleep.",
    description:
      "A satin camisole and matching shorts, both edged in scalloped lace. Cut loose so it moves with you and stays cool through warm nights.",
    details: ["Camisole and shorts", "Fluid satin", "Scalloped lace trim", "Fine shoulder straps"],
    fit: "set",
  },
];

/** Offers apply by themselves whenever the right pieces are in the bag. */
export type Offer = {
  id: string;
  name: string;
  line: string;
  items: string[];
  price: number;
  /** Shown on the Combos page. Others still apply in the bag. */
  featured: boolean;
};

export const OFFERS: Offer[] = [
  {
    id: "everyday-comfort-duo",
    name: "Everyday Comfort Duo",
    line: "Two wire-free bras, in whichever shades and sizes you like.",
    items: ["bra", "bra"],
    price: 1699,
    featured: true,
  },
  {
    id: "sculpt-and-move",
    name: "Sculpt & Move Combo",
    line: "The sculpting brief with the full yoga set.",
    items: ["brief", "yoga"],
    price: 1999,
    featured: true,
  },
  {
    id: "sleep-and-lounge",
    name: "Sleep & Lounge Pair",
    line: "The satin camisole set with a wire-free bra.",
    items: ["cami", "bra"],
    price: 2199,
    featured: true,
  },
  {
    id: "sculpting-brief-pair",
    name: "Sculpting Brief Pair",
    line: "Two high-waist sculpting briefs.",
    items: ["brief", "brief"],
    price: 1699,
    featured: false,
  },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);
export const productBySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const imageOf = (p: Product, shade: Shade) => `/images/${p.image}-${shade}.webp`;
export const fabricOf = (p: Product, shade: Shade) => `/images/fabric-${p.image}-${shade}.webp`;
export const fullPrice = (o: Offer) =>
  o.items.reduce((sum, id) => sum + (productById(id)?.price ?? 0), 0);
/** The two-of-the-same offer for a product, if there is one. */
export const pairOffer = (id: string) =>
  OFFERS.find((o) => o.items.length === 2 && o.items.every((i) => i === id));
