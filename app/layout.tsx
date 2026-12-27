import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "@fontsource-variable/anek-latin/wght.css";
import "./globals.css";
import { BagButton, BagProvider } from "@/components/bag";
import { MobileMenu } from "@/components/menu";
import { rupees, site, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "LUVINA | Innerwear, shapewear and athleisure", template: "%s | LUVINA" },
  description: site.description,
  openGraph: { siteName: "LUVINA", type: "website", locale: "en_IN", images: ["/images/satin-mulberry.webp"] },
};
export const viewport: Viewport = { themeColor: "#FAF7F2" };

const Logo = () => (
  <Link href="/" className="logo" aria-label="LUVINA home">
    <svg viewBox="0 0 36 32" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M18 4c-4 6-5 12 0 19 5-7 4-13 0-19Z" />
      <path d="M18 23C12 20 8 14 10 8c3 3 5 7 8 15ZM18 23c6-3 10-9 8-15-3 3-5 7-8 15Z" />
      <path d="M9 27h18" strokeLinecap="round" />
    </svg>
    LUVINA
  </Link>
);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const c = site.contact;
  return (
    <html lang="en-IN">
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <BagProvider>
          <p className="announce">
            Free shipping over {rupees(site.freeShippingFrom)}
            <span>{rupees(site.upiDiscount)} off when you pay by UPI</span>
          </p>
          <header className="top">
            <nav aria-label="Main">
              <MobileMenu />
              <Link href="/shop">Shop</Link>
              <Link href="/combos">Combos</Link>
              <Link href="/size-guide">Size guide</Link>
            </nav>
            <Logo />
            <BagButton />
          </header>
          <main id="main">{children}</main>
          <footer className="foot">
            <p className="foot-line">
              Own your <em>grace.</em>
            </p>
            <div className="foot-cols">
              <nav aria-label="Shop">
                <h2>Shop</h2>
                <Link href="/shop?category=Innerwear">Innerwear</Link>
                <Link href="/shop?category=Shapewear">Shapewear</Link>
                <Link href="/shop?category=Athleisure">Athleisure</Link>
                <Link href="/combos">Combos</Link>
              </nav>
              <nav aria-label="Help">
                <h2>Help</h2>
                <Link href="/size-guide">Size guide</Link>
                <Link href="/policies/shipping">Shipping</Link>
                <Link href="/policies/exchange">Size exchange</Link>
                <Link href="/policies/privacy">Privacy</Link>
                <Link href="/policies/terms">Terms</Link>
              </nav>
              {(c.email || c.phone || c.whatsapp || c.business) && (
                <div>
                  <h2>Contact</h2>
                  {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                  {c.phone && <a href={`tel:${c.phone}`}>{c.phone}</a>}
                  {c.whatsapp && <a href={`https://wa.me/${c.whatsapp}`}>WhatsApp</a>}
                  {c.business && <p>{c.business}</p>}
                </div>
              )}
            </div>
            <p className="small">© {new Date().getFullYear()} LUVINA. Pay by UPI, card or netbanking.</p>
          </footer>
        </BagProvider>
      </body>
    </html>
  );
}
