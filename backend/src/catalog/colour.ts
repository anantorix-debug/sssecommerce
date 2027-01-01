/** Colour family of a swatch, so 19 shade names collapse into a few colour circles. */
export const FAMILIES: Record<string, string> = {
  Black: '#2a2a2a', Grey: '#8e8e8e', White: '#f2efe8', Beige: '#d8cbb3', Brown: '#8a5a3b',
  Red: '#b3392c', Orange: '#d2772e', Yellow: '#d1a532', Green: '#4f6b43', Blue: '#2e4f8e', Pink: '#d98ca0', Purple: '#6b4a7e',
};
export function colourFamily(hex: string | null): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (l < 0.16) return 'Black';
  if (l > 0.88) return 'White';
  if (sat < 0.12) return 'Grey';
  if (h >= 15 && h < 50 && l > 0.62) return 'Beige';
  if (h >= 15 && h < 45 && (sat < 0.45 || l < 0.42)) return 'Brown';
  if (h < 15 || h >= 340) return l > 0.65 ? 'Pink' : 'Red';
  if (h < 38) return 'Orange';
  if (h < 66) return 'Yellow';
  if (h < 170) return 'Green';
  if (h < 255) return 'Blue';
  if (h < 300) return 'Purple';
  return 'Pink';
}

