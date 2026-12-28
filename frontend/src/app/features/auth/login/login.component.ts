import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  styleUrl: '../auth.scss',
  template: `
    <main class="auth-shell">
      <section class="auth-card" aria-labelledby="login-title">
        <div class="text-center mb-4">
          <span class="fb-logo"><span class="fb-logo-mark" aria-hidden="true"><i></i><i></i><i></i></span>FlowBoard</span>
          <h1 id="login-title" class="h5 fw-bold mt-3 mb-1">Welcome back</h1>
          <p class="text-muted mb-0">Log in to continue to your boards.</p>
        </div>
        <div *ngIf="errorMessage" class="alert alert-danger py-2" role="alert">{{ errorMessage }}</div>
        <form (ngSubmit)="onLogin()" #loginForm="ngForm" novalidate>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="login-email">Email address</label>
            <input id="login-email" type="email" class="form-control" [(ngModel)]="email" name="email"
                   required email autocomplete="email" placeholder="you@gmail.com"
                   [class.is-invalid]="loginForm.submitted && !email.trim()">
            <div class="invalid-feedback">Enter the email address you registered with.</div>
          </div>
          <div class="mb-3">
            <label class="form-label fw-semibold" for="login-password">Password</label>
            <div class="input-group">
              <input id="login-password" [type]="showPassword ? 'text' : 'password'" class="form-control"
                     [(ngModel)]="password" name="password" required autocomplete="current-password"
                     placeholder="Your password">
              <button type="button" class="btn btn-outline-secondary" (click)="showPassword = !showPassword"
                      [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'"
                      [attr.aria-pressed]="showPassword">{{ showPassword ? 'Hide' : 'Show' }}</button>
            </div>
          </div>
          <button type="submit" class="btn btn-primary w-100 py-2 mb-3" [disabled]="loading">
            <span *ngIf="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            {{ loading ? 'Logging in…' : 'Log in' }}
          </button>
        </form>
        <div class="demo-box mb-3">
          <div class="fw-bold mb-1">Try the demo — no sign-up needed</div>
          <div class="small text-muted">Email: <strong class="text-dark">demo&#64;gmail.com</strong><br>Password: <strong class="text-dark">Password123!</strong></div>
          <button class="btn btn-outline-primary btn-sm mt-2 w-100" type="button" (click)="fillDemo()">
            Fill demo login (demo&#64;gmail.com)
          </button>
        </div>
        <p class="text-center mb-0"><small class="text-muted">New to FlowBoard? <a routerLink="/register" class="fw-semibold text-decoration-none">Create an account</a></small></p>
      </section>
    </main>
  `
})
export class LoginComponent {
  email = '';
  password = '';
  showPassword = false;
  errorMessage = '';
  loading = false;
  constructor(private authService: AuthService, private router: Router) {}
  fillDemo() { this.email = 'demo@gmail.com'; this.password = 'Password123!'; this.errorMessage = ''; }
  onLogin() {
    if (!this.email.trim() || !this.password) { this.errorMessage = 'Enter your email address and password.'; return; }
    this.loading = true; this.errorMessage = '';
    this.authService.login(this.email.trim(), this.password).subscribe({
      next: () => { this.loading = false; this.router.navigate(['/boards']); },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.status === 0
          ? 'Cannot reach the FlowBoard server. Check your connection and that the backend is running, then try again.'
          : (err.error?.message || 'Login failed. Check your email and password, then try again.');
      }
    });
  }
}
