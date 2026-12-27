import type { Metadata } from "next";
import { FitFinder } from "@/components/ui";
import { SIZES } from "@/lib/catalog";
import { site } from "@/lib/site";
import { CHART, MEASURES } from "@/lib/sizes";

export const metadata: Metadata = {
  title: "Size guide",
  description: "Find your LUVINA size in inches or centimetres.",
  alternates: { canonical: "/size-guide" },
};

export default function SizeGuide() {
  return (
    <div className="page">
      <h1>Find your size</h1>
      <p className="lead">Measure over bare skin or a thin layer. Keep the tape flat and don’t pull it tight.</p>
      <FitFinder />
      <h2 className="mt">Size chart, in inches</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Size</th>
              {MEASURES.map((m) => (
                <th scope="col" key={m.key}>
                  {m.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SIZES.map((s) => (
              <tr key={s}>
                <th scope="row">{s}</th>
                {MEASURES.map((m) => (
                  <td key={m.key}>{CHART[s][m.key].join("–")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="quiet">Not right when it arrives? Exchange unworn pieces free within {site.exchangeDays} days.</p>
    </div>
  );
}
