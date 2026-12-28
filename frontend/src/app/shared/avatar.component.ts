import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { initials } from './format';
import { fallbackAvatarColor, isHexColor } from './palette';

/**
 * The one avatar used everywhere: uploaded photo if there is one,
 * otherwise coloured initials. The legacy DiceBear `avatarUrl` is
 * accepted for compatibility but intentionally not rendered, so the
 * colour a user picks in their profile is what teammates see.
 *
 * Decorative by itself (aria-hidden): parents provide the accessible
 * name via a button label, title, or adjacent text.
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span class="fb-avatar" aria-hidden="true"
          [style.width.px]="size" [style.height.px]="size"
          [style.background]="avatarImage ? 'transparent' : background"
          [style.font-size.px]="fontSize">
      <img *ngIf="avatarImage" [src]="avatarImage" alt="" draggable="false">
      <span *ngIf="!avatarImage">{{ initialsText }}</span>
      <span *ngIf="online !== null && online !== undefined"
            class="fb-presence" [class.online]="online"
            [style.width.px]="dotSize" [style.height.px]="dotSize"></span>
    </span>
  `,
  styles: [`
    :host { display: inline-flex; flex: none; line-height: 0; }
    .fb-avatar {
      position: relative; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 50%; color: #fff; font-weight: 800; letter-spacing: .01em;
      border: 2px solid var(--fb-surface, #fff);
      box-shadow: 0 2px 6px rgba(2, 6, 23, .25); user-select: none;
    }
    .fb-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .fb-presence {
      position: absolute; right: -1px; bottom: -1px; border-radius: 50%;
      background: #94a3b8; border: 2px solid var(--fb-surface, #fff);
    }
    .fb-presence.online { background: #22c55e; }
  `]
})
export class AvatarComponent {
  @Input() name = '';
  @Input() avatarImage?: string | null;
  /** Legacy external avatar URL; kept for API compatibility, not rendered. */
  @Input() avatarUrl?: string | null;
  @Input() color?: string | null;
  @Input() size = 32;
  /** Show a presence dot when set (true = online, false = offline). */
  @Input() online?: boolean | null;

  get initialsText(): string { return initials(this.name || '?'); }
  get background(): string {
    return isHexColor(this.color) ? this.color : fallbackAvatarColor(this.name);
  }
  get fontSize(): number { return Math.max(9, Math.round(this.size * 0.38)); }
  get dotSize(): number { return Math.max(8, Math.round(this.size * 0.32)); }
}
