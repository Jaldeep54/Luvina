"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function MobileMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const close = () => ref.current?.removeAttribute("open");
  useEffect(close, [path]);
  return (
    <details
      className="menu"
      ref={ref}
      onKeyDown={(e) => e.key === "Escape" && close()}
      onClick={(e) => (e.target as HTMLElement).tagName === "A" && close()}
    >
      <summary>Menu</summary>
      <div>
        <Link href="/shop">Shop all</Link>
        <Link href="/shop?category=Innerwear">Innerwear</Link>
        <Link href="/shop?category=Shapewear">Shapewear</Link>
        <Link href="/shop?category=Athleisure">Athleisure</Link>
        <Link href="/combos">Combos</Link>
        <Link href="/size-guide">Size guide</Link>
      </div>
    </details>
  );
}
