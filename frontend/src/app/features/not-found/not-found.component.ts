import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserMenuComponent } from '../../shared/user-menu.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [CommonModule, RouterLink, UserMenuComponent],
  template: `
    <header class="app-header">
      <nav class="navbar px-3 px-md-4 py-2" aria-label="Main">
        <div class="container-fluid p-0">
          <a class="fb-logo" [routerLink]="authService.isLoggedIn() ? '/boards' : '/login'" aria-label="FlowBoard home">
            <span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard
          </a>
          <div class="d-flex align-items-center gap-2">
            <a *ngIf="authService.isLoggedIn()" routerLink="/dashboard" class="btn btn-ghost-light btn-sm">Dashboard</a>
            <a *ngIf="authService.isLoggedIn()" routerLink="/boards" class="btn btn-glass btn-sm">My Boards</a>
            <app-user-menu *ngIf="authService.isLoggedIn()"></app-user-menu>
            <a *ngIf="!authService.isLoggedIn()" routerLink="/login" class="btn btn-glass btn-sm">Log in</a>
          </div>
        </div>
      </nav>
    </header>
    <main class="container my-5 text-center" style="flex:1">
      <p class="display-4 fw-bold mb-2" aria-hidden="true">404</p>
      <h1 class="h3 fw-bold">This page does not exist</h1>
      <p class="text-muted mx-auto" style="max-width: 480px;">
        The link may be mistyped, or the page may have moved.
        Check the address, or head back to your boards.
      </p>
      <div class="d-flex flex-wrap justify-content-center gap-2 mt-3">
        <a *ngIf="authService.isLoggedIn()" routerLink="/boards" class="btn btn-primary">Go to My Boards</a>
        <a *ngIf="authService.isLoggedIn()" routerLink="/dashboard" class="btn btn-outline-primary">Open Dashboard</a>
        <a *ngIf="!authService.isLoggedIn()" routerLink="/login" class="btn btn-primary">Log in</a>
        <a routerLink="/about" class="btn btn-outline-secondary">About FlowBoard</a>
      </div>
    </main>
  `
})
export class NotFoundComponent {
  constructor(public authService: AuthService) {}
}
