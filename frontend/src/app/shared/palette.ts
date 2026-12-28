/** Colour palettes for avatar initials and the accent colour. */

export interface PaletteColor { value: string; name: string; }

export const AVATAR_COLORS: PaletteColor[] = [
  { value: '#4f46e5', name: 'Indigo' },
  { value: '#0079bf', name: 'Blue' },
  { value: '#0f766e', name: 'Teal' },
  { value: '#15803d', name: 'Green' },
  { value: '#b45309', name: 'Amber' },
  { value: '#be123c', name: 'Rose' },
  { value: '#7c3aed', name: 'Violet' },
  { value: '#c026d3', name: 'Fuchsia' },
  { value: '#0369a1', name: 'Sky' },
  { value: '#334155', name: 'Slate' }
];

export const ACCENT_COLORS: PaletteColor[] = [
  { value: '#4f46e5', name: 'Indigo' },
  { value: '#2563eb', name: 'Blue' },
  { value: '#0891b2', name: 'Cyan' },
  { value: '#0f766e', name: 'Teal' },
  { value: '#15803d', name: 'Green' },
  { value: '#b45309', name: 'Amber' },
  { value: '#be123c', name: 'Rose' },
  { value: '#7c3aed', name: 'Violet' }
];

export const DEFAULT_ACCENT = '#4f46e5';

/** Stable initials colour for a name (fallback when the API sends none). */
export function fallbackAvatarColor(name: string): string {
  let hash = 2166136261;
  const seed = (name || '?').trim().toLowerCase();
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length].value;
}

export function isHexColor(value: string | null | undefined): value is string {
  return !!value && /^#[0-9a-fA-F]{6}$/.test(value);
}
