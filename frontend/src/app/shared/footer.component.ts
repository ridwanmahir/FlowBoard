import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <footer class="fb-footer" aria-label="Site footer">
      <div class="container py-4 py-md-5">
        <div class="row g-4">
          <div class="col-md-4">
            <a class="fb-logo" [routerLink]="authService.isLoggedIn() ? '/boards' : '/login'" aria-label="FlowBoard home">
              <span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard
            </a>
            <p class="fb-footer-tagline mt-2 mb-3">
              Plan work together in real time — boards, live progress tracking
              and team chat, all in one place.
            </p>
            <a class="fb-footer-github" href="https://github.com/ridwanmahir/FlowBoard"
               target="_blank" rel="noopener noreferrer">
              View the source on GitHub
              <span aria-hidden="true">↗</span>
            </a>
          </div>
          <nav class="col-6 col-md-2" aria-label="Product">
            <h2 class="fb-footer-heading">Product</h2>
            <ul class="fb-footer-links">
              <ng-container *ngIf="authService.isLoggedIn()">
                <li><a routerLink="/dashboard">Dashboard</a></li>
                <li><a routerLink="/boards">My Boards</a></li>
                <li><a routerLink="/profile">My Profile</a></li>
              </ng-container>
              <ng-container *ngIf="!authService.isLoggedIn()">
                <li><a routerLink="/login">Log in</a></li>
                <li><a routerLink="/register">Create account</a></li>
              </ng-container>
            </ul>
          </nav>
          <nav class="col-6 col-md-3" aria-label="Company">
            <h2 class="fb-footer-heading">Company</h2>
            <ul class="fb-footer-links">
              <li><a routerLink="/about">About FlowBoard</a></li>
              <li><a routerLink="/contact">Contact us</a></li>
              <li><a href="mailto:demo@gmail.com">demo&#64;gmail.com</a></li>
            </ul>
          </nav>
          <nav class="col-6 col-md-3" aria-label="Legal">
            <h2 class="fb-footer-heading">Legal</h2>
            <ul class="fb-footer-links">
              <li><a routerLink="/privacy">Privacy Policy</a></li>
              <li><a routerLink="/terms">Terms of Service</a></li>
              <li><a routerLink="/cookies">Cookie Policy</a></li>
            </ul>
          </nav>
        </div>
        <div class="fb-footer-bottom">
          <span>© {{ year }} FlowBoard. Built with ASP.NET Core, Angular and SignalR.</span>
          <span>Demo project — please do not store sensitive personal data.</span>
        </div>
      </div>
    </footer>
  `
})
export class FooterComponent {
  year = new Date().getFullYear();
  constructor(public authService: AuthService) {}
}
