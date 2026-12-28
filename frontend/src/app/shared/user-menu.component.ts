import { Component, ElementRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { AvatarComponent } from './avatar.component';

/**
 * Header account menu: avatar + name button opening a dropdown with
 * Profile / Dashboard / My Boards / Settings / Log out. Custom-built
 * (no Bootstrap JS dependency); closes on outside click, Escape, or
 * choosing an item.
 */
@Component({
  selector: 'app-user-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, AvatarComponent],
  template: `
    <div class="user-menu" *ngIf="authService.currentUser() as user">
      <button type="button" class="user-menu-btn" (click)="toggle()" (keydown.arrowdown)="openAndFocus($any($event))"
              aria-haspopup="menu" [attr.aria-expanded]="open"
              [attr.aria-label]="'Account menu for ' + user.fullName">
        <app-avatar [name]="user.fullName" [avatarImage]="user.avatarImage"
                    [avatarUrl]="user.avatarUrl" [color]="user.avatarColor" [size]="32"></app-avatar>
        <span class="user-menu-name d-none d-md-inline">{{ user.fullName }}</span>
        <span class="user-menu-caret" aria-hidden="true">▾</span>
      </button>

      <div class="user-menu-panel" *ngIf="open" role="menu" [attr.aria-label]="'Account menu for ' + user.fullName">
        <div class="user-menu-head">
          <app-avatar [name]="user.fullName" [avatarImage]="user.avatarImage"
                      [avatarUrl]="user.avatarUrl" [color]="user.avatarColor" [size]="44"></app-avatar>
          <span class="user-menu-id">
            <strong>{{ user.fullName }}</strong>
            <small>{{ user.email }}</small>
            <small *ngIf="user.jobTitle" class="user-menu-title">{{ user.jobTitle }}</small>
          </span>
        </div>
        <a role="menuitem" routerLink="/profile" (click)="close()">My profile</a>
        <a role="menuitem" routerLink="/dashboard" (click)="close()">Dashboard</a>
        <a role="menuitem" routerLink="/boards" (click)="close()">My Boards</a>
        <a role="menuitem" routerLink="/profile" fragment="preferences" (click)="close()">Settings</a>
        <div class="user-menu-divider" role="separator"></div>
        <button type="button" role="menuitem" class="user-menu-logout" (click)="logout()">Log out</button>
      </div>
    </div>
  `,
  styles: [`
    :host { display: inline-flex; }
    .user-menu { position: relative; }
    .user-menu-btn {
      display: inline-flex; align-items: center; gap: .5rem;
      background: rgba(255, 255, 255, .16); color: #fff;
      border: 1px solid rgba(255, 255, 255, .55); border-radius: 999px;
      padding: .2rem .7rem .2rem .25rem; font-weight: 700; min-height: 40px;
    }
    .user-menu-btn:hover, .user-menu-btn:focus-visible { background: rgba(255, 255, 255, .30); }
    .user-menu-name { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .user-menu-caret { font-size: .8rem; opacity: .9; }
    .user-menu-panel {
      position: absolute; right: 0; top: calc(100% + .5rem); z-index: 1070;
      width: min(280px, calc(100vw - 1.5rem));
      background: var(--fb-surface); color: var(--fb-ink);
      border: 1px solid var(--fb-border); border-radius: 16px;
      box-shadow: var(--fb-shadow); padding: .5rem;
    }
    .user-menu-head {
      display: flex; align-items: center; gap: .7rem;
      padding: .55rem .6rem .7rem; margin-bottom: .35rem;
      border-bottom: 1px solid var(--fb-border);
    }
    .user-menu-id { display: grid; min-width: 0; line-height: 1.3; }
    .user-menu-id strong, .user-menu-id small {
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .user-menu-id small { color: var(--fb-muted); }
    .user-menu-panel a, .user-menu-logout {
      display: block; width: 100%; text-align: left;
      padding: .55rem .6rem; border: 0; border-radius: 10px;
      background: none; color: var(--fb-ink); font-weight: 600;
      text-decoration: none; cursor: pointer;
    }
    .user-menu-panel a:hover, .user-menu-panel a:focus-visible,
    .user-menu-logout:hover, .user-menu-logout:focus-visible {
      background: var(--fb-surface-2); color: var(--fb-accent-text, var(--fb-accent));
    }
    .user-menu-divider { border-top: 1px solid var(--fb-border); margin: .35rem 0; }
    .user-menu-logout { color: #dc2626; }
    @media (max-width: 575.98px) { .user-menu-name { max-width: 90px; } }
  `]
})
export class UserMenuComponent {
  open = false;

  constructor(
    public authService: AuthService,
    private router: Router,
    private host: ElementRef<HTMLElement>
  ) {}

  toggle(): void { this.open = !this.open; }

  openAndFocus(event: KeyboardEvent): void {
    event.preventDefault();
    this.open = true;
    setTimeout(() => this.host.nativeElement
      .querySelector<HTMLElement>('.user-menu-panel a, .user-menu-panel button')?.focus());
  }
  close(): void { this.open = false; }

  logout(): void {
    this.close();
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.close();
      this.host.nativeElement.querySelector<HTMLButtonElement>('.user-menu-btn')?.focus();
    }
  }
}
