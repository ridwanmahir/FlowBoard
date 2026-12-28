import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrl: '../auth.scss',
  template: `
    <main class="auth-shell">
      <section class="auth-card" aria-labelledby="register-title">
        <div class="text-center mb-4">
          <span class="fb-logo"><span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard</span>
          <h1 id="register-title" class="h5 fw-bold mt-3 mb-1">Create your account</h1>
          <p class="text-muted mb-0">Start organising your team's work in minutes.</p>
        </div>
        <div *ngIf="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
        <form (ngSubmit)="onRegister()" novalidate>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="reg-name">Full name</label>
            <input id="reg-name" type="text" class="form-control" [(ngModel)]="fullName" name="fullName"
                   required autocomplete="name" placeholder="e.g. Alex Rahman">
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="reg-email">Email address</label>
            <input id="reg-email" type="email" class="form-control" [(ngModel)]="email" name="email"
                   required email autocomplete="email" placeholder="you@gmail.com">
            <div class="form-text">Teammates invite you to boards using this email.</div>
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="reg-password">Password</label>
            <div class="input-group">
              <input id="reg-password" [type]="showPassword ? 'text' : 'password'" class="form-control"
                     [(ngModel)]="password" name="password" required minlength="6"
                     autocomplete="new-password" placeholder="At least 6 characters">
              <button type="button" class="btn btn-outline-secondary" (click)="showPassword = !showPassword"
                      [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'"
                      [attr.aria-pressed]="showPassword">{{ showPassword ? 'Hide' : 'Show' }}</button>
            </div>
          </div>
          <button type="submit" class="btn btn-primary w-100 py-2 mb-3" [disabled]="loading">
            <span *ngIf="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            {{ loading ? 'Creating account…' : 'Create account' }}
          </button>
        </form>
        <p class="text-center mb-0"><small class="text-muted">Already have an account? <a routerLink="/login" class="fw-semibold text-decoration-none">Log in</a></small></p>
      </section>
    </main>
  `
})
export class RegisterComponent {
  fullName = ''; email = ''; password = '';
  showPassword = false; errorMessage = ''; loading = false;
  constructor(private authService: AuthService, private router: Router) {}
  onRegister() {
    if (!this.fullName.trim() || !this.email.trim() || this.password.length < 6) {
      this.errorMessage = 'Enter your full name, a valid email, and a password of at least 6 characters.'; return;
    }
    this.loading = true; this.errorMessage = '';
    this.authService.register(this.fullName.trim(), this.email.trim(), this.password).subscribe({
      next: () => { this.loading = false; this.router.navigate(['/boards']); },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then try again.'
          : (err.error?.message || 'Registration failed. That email may already be registered — try logging in instead.');
      }
    });
  }
}
