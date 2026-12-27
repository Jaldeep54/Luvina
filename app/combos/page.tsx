import type { Metadata } from "next";
import { ComboCard } from "@/components/ui";
import { OFFERS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Combos",
  description: "Two pieces, one lower price. Choose any size and shade for each.",
  alternates: { canonical: "/combos" },
};

export default function Combos() {
  return (
    <div className="page">
      <h1>
        Two is the <em>new one.</em>
      </h1>
      <p className="lead">Choose a shade and size for each piece. They don’t have to match.</p>
      {OFFERS.filter((o) => o.featured).map((o) => (
        <ComboCard key={o.id} offer={o} />
      ))}
    </div>
  );
}
