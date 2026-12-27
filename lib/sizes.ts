import { SIZES, type Size } from "./catalog.ts";

/** CHECK BEFORE LAUNCH: body measurements in inches. Match these to your factory's size chart. */
export const CHART: Record<Size, { underbust: [number, number]; bust: [number, number]; waist: [number, number]; hip: [number, number] }> = {
  XS: { underbust: [26, 28], bust: [30, 32], waist: [24, 26], hip: [34, 36] },
  S: { underbust: [28, 30], bust: [32, 34], waist: [26, 28], hip: [36, 38] },
  M: { underbust: [30, 32], bust: [34, 36], waist: [28, 30], hip: [38, 40] },
  L: { underbust: [32, 34], bust: [36, 38], waist: [30, 32], hip: [40, 42] },
  XL: { underbust: [34, 36], bust: [38, 40], waist: [32, 34], hip: [42, 44] },
};
export type Measure = keyof (typeof CHART)["M"];
export const MEASURES: { key: Measure; label: string; how: string }[] = [
  { key: "underbust", label: "Underbust", how: "Snug, directly under the bust, tape level all round." },
  { key: "bust", label: "Bust", how: "Around the fullest part, tape relaxed." },
  { key: "waist", label: "Waist", how: "The narrowest point, usually just above the navel." },
  { key: "hip", label: "Hip", how: "Around the fullest part, feet together." },
];

export type FitResult =
  | { kind: "size"; size: Size; between: boolean }
  | { kind: "above" }
  | { kind: "empty" };

/** Takes measurements in inches. When two point to different sizes, the larger one wins. */
export function findSize(values: Partial<Record<Measure, number>>, keys: Measure[]): FitResult {
  const found: number[] = [];
  for (const key of keys) {
    const v = values[key];
    if (!v || !Number.isFinite(v) || v <= 0) return { kind: "empty" };
    const i = SIZES.findIndex((s) => v <= CHART[s][key][1]);
    if (i === -1) return { kind: "above" };
    found.push(i);
  }
  const top = Math.max(...found);
  return { kind: "size", size: SIZES[top], between: Math.min(...found) !== top };
}
