/**
 * Color analysis utilities — K-means clustering with intelligent textile naming.
 * Pure functions, no React. Used by ChannelsPanel.
 */

export interface DetectedColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  coverage: number; // 0..1
  pixelCount: number;
  name: string;
}

export type RGB = [number, number, number];

/* ---------------- Image loading ---------------- */

const _imgCache = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(url: string): Promise<HTMLImageElement> {
  if (_imgCache.has(url)) return _imgCache.get(url)!;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
  _imgCache.set(url, p);
  return p;
}

export function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}

/* ---------------- Quantization & clustering ---------------- */

/**
 * K-means-lite: bucket pixels with `step`, then merge buckets within `threshold`.
 * Threshold is approximate Delta E in plain RGB distance space.
 */
export async function detectColors(
  url: string,
  threshold = 20,
  maxColors = 16,
): Promise<DetectedColor[]> {
  const img = await loadImage(url);
  const W = 240;
  const H = Math.max(1, Math.round(W / (img.width / img.height)));
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;

  // Coarse histogram bucket
  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  const STEP = 12;
  let total = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const key = `${(r / STEP) | 0}-${(g / STEP) | 0}-${(b / STEP) | 0}`;
    const cur = buckets.get(key);
    if (cur) { cur.r += r; cur.g += g; cur.b += b; cur.count++; }
    else buckets.set(key, { r, g, b, count: 1 });
    total++;
  }

  // Sorted candidate centroids (most populated first)
  const candidates = [...buckets.values()]
    .map((c) => ({ r: c.r / c.count, g: c.g / c.count, b: c.b / c.count, count: c.count }))
    .sort((a, b) => b.count - a.count);

  // Greedy merge within threshold
  const clusters: { r: number; g: number; b: number; count: number }[] = [];
  for (const c of candidates) {
    let merged = false;
    for (const cl of clusters) {
      const d = Math.sqrt((cl.r - c.r) ** 2 + (cl.g - c.g) ** 2 + (cl.b - c.b) ** 2);
      if (d <= threshold) {
        const w = cl.count + c.count;
        cl.r = (cl.r * cl.count + c.r * c.count) / w;
        cl.g = (cl.g * cl.count + c.g * c.count) / w;
        cl.b = (cl.b * cl.count + c.b * c.count) / w;
        cl.count = w;
        merged = true;
        break;
      }
    }
    if (!merged) clusters.push({ ...c });
    if (clusters.length >= 64) break; // hard ceiling pre-filter
  }

  // Sort by coverage, drop noise
  const filtered = clusters
    .map((c) => ({
      r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b),
      pixelCount: c.count, coverage: c.count / Math.max(1, total),
    }))
    .filter((c) => c.coverage >= 0.001)
    .sort((a, b) => b.coverage - a.coverage)
    .slice(0, maxColors);

  // Name them
  const named = assignNames(filtered);

  return named.map((c) => ({
    hex: rgbToHex(c.r, c.g, c.b),
    r: c.r, g: c.g, b: c.b,
    coverage: c.coverage,
    pixelCount: c.pixelCount,
    name: c.name,
  }));
}

/* ---------------- Intelligent naming ---------------- */

interface NamedCandidate {
  r: number; g: number; b: number;
  coverage: number; pixelCount: number;
  name: string;
}

/** Reference base colors (textile-friendly). */
const BASE_COLORS: { name: string; rgb: RGB }[] = [
  { name: "RED",     rgb: [200, 30, 30] },
  { name: "ORANGE",  rgb: [230, 130, 30] },
  { name: "YELLOW",  rgb: [230, 210, 40] },
  { name: "OLIVE",   rgb: [120, 130, 60] },
  { name: "GREEN",   rgb: [60, 160, 70] },
  { name: "TEAL",    rgb: [40, 150, 150] },
  { name: "BLUE",    rgb: [50, 90, 200] },
  { name: "NAVY",    rgb: [25, 35, 80] },
  { name: "PURPLE",  rgb: [130, 60, 170] },
  { name: "MAGENTA", rgb: [210, 60, 160] },
  { name: "PINK",    rgb: [240, 160, 180] },
  { name: "BROWN",   rgb: [120, 80, 50] },
  { name: "BEIGE",   rgb: [220, 200, 170] },
  { name: "CREAM",   rgb: [240, 230, 210] },
];

function rgbDist([r1, g1, b1]: RGB, [r2, g2, b2]: RGB) {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function luminance(r: number, g: number, b: number) {
  return (0.299 * r + 0.587 * g + 0.114 * b);
}

function saturation(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function shadePrefix(lum: number): "L " | "M " | "D " | "" {
  if (lum > 200) return "L ";
  if (lum < 70)  return "D ";
  if (lum < 130) return "M ";
  return "";
}

function assignNames(cs: { r: number; g: number; b: number; coverage: number; pixelCount: number }[]): NamedCandidate[] {
  // First pass: raw base name + special detection
  const raw = cs.map((c, idx) => {
    const lum = luminance(c.r, c.g, c.b);
    const sat = saturation(c.r, c.g, c.b);

    // Special cases
    if (lum <= 26)  return { ...c, base: "BLACK",  shade: "" as const };
    if (lum >= 240) return { ...c, base: "WHITE",  shade: "" as const };

    // Gold: warm + medium-high luminance + saturated
    const goldDist = rgbDist([c.r, c.g, c.b], [200, 165, 50]);
    if (goldDist < 35 && sat > 0.45) return { ...c, base: "GOLD", shade: "" as const };

    // Silver / gray (low saturation)
    if (sat < 0.08) {
      if (lum > 180) return { ...c, base: "SILVER", shade: "" as const };
      return { ...c, base: "GRAY", shade: shadePrefix(lum) };
    }

    // Closest base
    let best = BASE_COLORS[0]; let bestD = Infinity;
    for (const b of BASE_COLORS) {
      const d = rgbDist([c.r, c.g, c.b], b.rgb);
      if (d < bestD) { bestD = d; best = b; }
    }
    // Most dominant non-special color often acts as the GROUND
    const isMostDominant = idx === 0;
    if (isMostDominant && sat < 0.35) {
      return { ...c, base: "GROUND", shade: "" as const };
    }
    return { ...c, base: best.name, shade: shadePrefix(lum) };
  });

  // Second pass: handle duplicates by forcing shade prefixes
  const groups = new Map<string, typeof raw>();
  for (const r of raw) {
    const k = r.base;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }

  const out: NamedCandidate[] = [];
  for (const r of raw) {
    const group = groups.get(r.base)!;
    let name: string;
    if (group.length === 1 || r.base === "BLACK" || r.base === "WHITE" || r.base === "GROUND" || r.base === "SILVER" || r.base === "GOLD") {
      name = (r.shade || "") + r.base;
    } else {
      // Multiple in same family: rank by luminance and apply L/M/D
      const sorted = [...group].sort((a, b) => luminance(b.r, b.g, b.b) - luminance(a.r, a.g, a.b));
      const idx = sorted.indexOf(r);
      const total = sorted.length;
      let prefix: string;
      if (total === 2) prefix = idx === 0 ? "L " : "D ";
      else if (total === 3) prefix = ["L ", "M ", "D "][idx];
      else {
        // Spread L/M/D across many
        const t = idx / (total - 1);
        prefix = t < 0.34 ? "L " : t < 0.67 ? "M " : "D ";
      }
      name = prefix + r.base;
    }
    out.push({ r: r.r, g: r.g, b: r.b, coverage: r.coverage, pixelCount: r.pixelCount, name });
  }

  // De-dup identical names by appending index
  const seen = new Map<string, number>();
  for (const o of out) {
    const c = seen.get(o.name) ?? 0;
    if (c > 0) o.name = `${o.name} ${c + 1}`;
    seen.set(o.name, c + 1);
  }

  return out;
}
