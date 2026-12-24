type Rgb = [number, number, number];
const parse = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const print = (rgb: Rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(parse(a)), luminance(parse(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Moves a colour towards black or white until it is readable as text on `background`. */
function readable(hex: string, background: string, towards: 0 | 255): string {
  let rgb = parse(hex);
  while (contrast(print(rgb), background) < 4.6) rgb = rgb.map((c) => c + (towards - c) * 0.08) as Rgb;
  return print(rgb);
}

/** CSS that applies a workspace accent. Any colour works, because text shades are derived from it. */
export function accentCss(accent: string | null): string | null {
  if (!accent || !/^#[0-9a-f]{6}$/i.test(accent)) return null;
  const foreground = contrast(accent, "#ffffff") >= contrast(accent, "#0f172a") ? "#ffffff" : "#0f172a";
  return `:root:root{--brand:${accent};--brand-foreground:${foreground};--brand-on-light:${readable(accent, "#eceef2", 0)};--brand-on-dark:${readable(accent, "#2e3033", 255)}}`;
}
