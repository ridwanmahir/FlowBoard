import { Injectable, signal } from '@angular/core';
import { ThemePreference } from '../models/models';
const DEFAULT_ACCENT = '#4f46e5';
const isHexColor = (v: string | null | undefined): v is string =>
  !!v && /^#[0-9a-fA-F]{6}$/.test(v);

const THEME_KEY = 'fb-theme';
const ACCENT_KEY = 'fb-accent';

/**
 * Applies the user's theme (light / dark / system) and accent colour.
 *
 * The resolved theme is written to <html> as both `data-bs-theme`
 * (Bootstrap 5.3 colour modes) and `data-theme` (FlowBoard variables),
 * and the accent as the `--fb-accent` CSS variable. Preferences persist
 * in localStorage so the inline script in index.html can apply them
 * before first paint (no flash of the wrong theme).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly preference = signal<ThemePreference>(this.storedPreference());
  readonly accent = signal<string>(this.storedAccent());
  readonly resolved = signal<'light' | 'dark'>('light');

  private media = window.matchMedia('(prefers-color-scheme: dark)');

  constructor() {
    this.render();
    // Follow the OS while the preference is "system".
    this.media.addEventListener('change', () => {
      if (this.preference() === 'system') this.render();
    });
  }

  /**
   * Apply a theme/accent pair. With persist=false this is a live preview
   * (profile page): localStorage keeps the saved values until the user
   * actually saves.
   */
  apply(preference: ThemePreference | null | undefined,
        accent: string | null | undefined,
        persist = true): void {
    if (preference === 'light' || preference === 'dark' || preference === 'system') {
      this.preference.set(preference);
    }
    if (isHexColor(accent)) {
      this.accent.set(accent.toLowerCase());
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, this.preference());
        localStorage.setItem(ACCENT_KEY, this.accent());
      } catch {
        // Storage unavailable (private mode): theme still applies live.
      }
    }
    this.render();
  }

  private storedPreference(): ThemePreference {
    try {
      const value = localStorage.getItem(THEME_KEY);
      return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
    } catch {
      return 'system';
    }
  }

  private storedAccent(): string {
    try {
      const value = localStorage.getItem(ACCENT_KEY);
      return isHexColor(value) ? value.toLowerCase() : DEFAULT_ACCENT;
    } catch {
      return DEFAULT_ACCENT;
    }
  }

  private render(): void {
    const preference = this.preference();
    const resolved: 'light' | 'dark' = preference === 'system'
      ? (this.media.matches ? 'dark' : 'light')
      : preference;
    this.resolved.set(resolved);

    const root = document.documentElement;
    root.dataset['bsTheme'] = resolved;
    root.dataset['theme'] = resolved;
    root.dataset['themePreference'] = preference;
    root.style.colorScheme = resolved;
    root.style.backgroundColor = resolved === 'dark' ? '#0b1220' : '#eef1f6';
    root.style.setProperty('--fb-accent', this.accent());
    root.style.setProperty('--fb-on-accent', readableTextOn(this.accent()));

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.accent());
  }
}

/** White or near-black text, whichever reads better on the given hex. */
function readableTextOn(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.62 ? '#17233b' : '#ffffff';
}
